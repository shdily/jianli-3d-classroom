import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {cosmosModels} from '../src/cosmos-models.js'

const vec=()=>new T.Vector3()
const world=o=>o.getWorldPosition(vec())
const bounds=o=>new T.Box3().setFromObject(o)
const close=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const objects=(root,fn)=>{
 const items=[]
 root.traverse(o=>{if(fn(o))items.push(o)})
 return items
}
const part=(k,name)=>objects(k.root,o=>o.userData.assembly?.name===name)
const cost={transit:0,binarystars:0},extent={transit:0,binarystars:0}
let scenes=0,frames=0
function measure(k,id){
 const meshes=objects(k.root,o=>o.isMesh)
 const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)
 cost[id]=Math.max(cost[id],triangles)
 assert.equal(k.controls.size,3)
 for(const {index,value} of k.controls.values())assert([0,1].includes(index)&&Number.isFinite(value))
 const [yaw,pitch,zoom]=k.pose,r=14.7
 const camera=new T.PerspectiveCamera(2*Math.atan(4.92/zoom/(2*r))*180/Math.PI,8.5/4.92,.1,65)
 camera.position.set(Math.sin(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r,Math.cos(yaw)*Math.cos(pitch)*r)
 camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const p=vec(),m=new T.Matrix4()
 return ()=>{
  for(const mesh of meshes){
   const pos=mesh.geometry.attributes.position
   m.multiplyMatrices(view,mesh.matrixWorld)
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(m)
    extent[id]=Math.max(extent[id],Math.abs(p.x),Math.abs(p.y))
   }
  }
 }
}

// Independent area estimate by integrating vertical chords of both disks.
function covered(r,d){
 if(d>=1+r)return 0
 if(d<=1-r)return r*r
 const dx=(1+r-d)/4096
 let area=0
 for(let i=0;i<4096;i++){
  const x=d-r+(i+.5)*dx
  area+=2*dx*Math.sqrt(Math.min(1-x*x,r*r-(x-d)**2))
 }
 return area/Math.PI
}
function transit(k,[ratio,offset]){
 const r=ratio/100,b=offset/100,R=1.39
 const field=k.root.getObjectByName('star-disk'),planet=k.root.getObjectByName('planet')
 assert(field.material.isMeshBasicMaterial&&!field.material.vertexColors&&!field.material.map)
 close(field.geometry.parameters.radiusTop,R);close(planet.geometry.parameters.radius,R*r)
 assert(planet.material.vertexColors&&!planet.material.transparent)
 const markZ=Math.max(...part(k,'星心与偏移量').map(o=>bounds(o).max.z))
 assert(bounds(planet).min.z-markZ>.012)
 const marks=part(k,'凌星时间轴').filter(o=>o.geometry?.parameters.width===.024)
 assert.equal(marks.length,4)
 for(const m of marks){
  const u=(m.position.x-.54)/2.84
  close(Math.hypot(2.64*(u-.5),b),1+(m.geometry.parameters.height>.11?1:-1)*r)
 }
 const [cursor,scan,index]=part(k,'光度读数游标')
 const grid=part(k,'相对光度刻度')
 const board=part(k,'测光记录屏')[0],surface=bounds(board.children[1]).max.z
 for(const line of grid)assert(bounds(line).min.z<=surface&&bounds(line).max.z>surface)
 assert(bounds(scan).min.z>bounds(grid[0]).max.z)
 assert(bounds(scan).max.z<bounds(k.root.getObjectByName('curve')).min.z)
 return u=>{
  const chord=2.64*(u-.5)
  close(planet.position.x,field.parent.position.x+R*chord)
  close(planet.position.y,R*b);close(cursor.position.x,.54+2.84*u)
  close(cursor.position.y,.72-33*covered(r,Math.hypot(chord,b)),.00001)
  close(index.position.x,cursor.position.x);close(scan.position.x,cursor.position.x)
 }
}

function binary(k,[a,t],step){
 const [A,B,arm]=['primary','companion','arms'].map(name=>k.root.getObjectByName(name))
 const [plate]=part(k,'公转方位盘'),[bearing]=part(k,'双星质心')
 const shell=plate.children.filter(o=>o.geometry.type==='LatheGeometry')
 const floor=(r,sign=1)=>{
  const ray=new T.Raycaster(new T.Vector3(r,sign,0),new T.Vector3(0,-sign,0))
  return ray.intersectObjects(shell,false)[0].point.y
 }
 const [post,cap,ring,foot,back]=bearing.children
 assert(bounds(post).min.y<bounds(foot).max.y)
 assert(bounds(foot).min.y<floor(.28)&&bounds(back).max.y>floor(.28,-1))
 assert(bounds(ring).min.y<floor(.28)&&bounds(ring).max.y>floor(.28))
 const ruler=part(k,'星间距标尺')
 if(step){
  close(ruler[0].geometry.parameters.height,.817*a)
  close(ruler[0].position.x,(A.position.x+B.position.x)/2)
  close(ruler.at(-2).position.x,0);close(ruler.at(-1).position.x,-A.position.x)
 }else assert.equal(ruler.length,0)
 for(const [star,name] of [[A,'主星轨道'],[B,'伴星轨道']]){
  const [orbit]=part(k,name),r=Math.abs(star.position.x)
  const core=star.children[0],s=core.geometry.parameters.radius
  close(orbit.geometry.parameters.radius,r)
  assert.equal(orbit.parent,arm)
  assert(core.material.vertexColors&&core.geometry.attributes.color.count===core.geometry.attributes.position.count)
  assert(-floor(r)>s*1.17)
  assert(Math.hypot(r,cap.position.y)>s*1.045+cap.geometry.parameters.radius)
  const {tubularSegments:n,radialSegments:m}=orbit.geometry.parameters
  const pos=orbit.geometry.attributes.position
  // Both cut ends are hidden under the opaque surface at every angle.
  for(let j=0;j<=m;j++)for(const i of [0,n]){
   const p=vec().fromBufferAttribute(pos,j*(n+1)+i).applyMatrix4(orbit.matrix)
   assert(p.distanceTo(star.position)<s)
  }
  const loops=star.children.filter(o=>o.geometry?.type==='TorusGeometry')
  assert.equal(loops.length,4)
  for(const loop of loops){
   const {radius,arc}=loop.geometry.parameters
   const distance=angle=>new T.Vector3(radius*Math.cos(angle),radius*Math.sin(angle),0).applyMatrix4(loop.matrix).length()
   assert(distance(0)<s&&distance(arc)<s&&distance(arc/2)>s)
  }
 }
 return u=>{
  const p=world(A),q=world(B)
  close(p.distanceTo(q),.817*a);close(p.multiplyScalar(2).add(q).length(),0)
  close(arm.rotation.y,-.195+2*Math.PI*u/t)
  close(world(part(k,'双星中心连线')[2]).distanceTo(q.multiplyScalar(.5)),0)
 }
}

for(const id of ['transit','binarystars']){
 const [xs,ys]=id==='transit'?[[5,10,15,20],[0,20,40,60]]:[[2,3,4,5],[1,2,3,4]]
 for(const x of xs)for(const y of ys)for(let step=0;step<4;step++){
  const k=makeKit(),values=[x,y]
  cosmosModels[id](k,values,step)
  const tick=u=>{k.ticks.forEach(f=>f(u));k.root.updateMatrixWorld(true)}
  tick(0)
  const start=objects(k.root,o=>o.isMesh).map(o=>o.matrixWorld.clone())
  const check=id==='transit'?transit(k,values):binary(k,values,step)
  const frame=measure(k,id)
  for(let i=0;i<=64;i++){
   tick(i/64);check(i/64);frames++
   if(i%32===0||id==='binarystars'&&y===1&&step===2&&i%4===0)frame()
  }
  tick(0)
  assert.deepEqual(objects(k.root,o=>o.isMesh).map(o=>o.matrixWorld),start)
  dispose(k.root);scenes++
 }
 assert(extent[id]<1)
}
assert(cost.transit<=32368&&cost.binarystars<=49872)
console.log({scenes,frames,extent,cost})
