import assert from 'node:assert/strict'
import * as T from 'three'
import {buildDrive,parts} from '../src/drive-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {enumerate} from '../src/parts.js'

const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const tau=2*Math.PI,box=o=>new T.Box3().setFromObject(o,true)
const named=(o,name)=>o.getObjectByName(name)

// Include instance offsets and the parent transforms of details attached to
// a removable plate or shaft. Radii refer to the specified assembly axis.
function radial(node,axis=node){
 const inverse=axis.matrixWorld.clone().invert(),instance=new T.Matrix4(),v=new T.Vector3()
 let min=Infinity,max=0
 node.traverse(o=>{
  if(!o.isMesh)return
  const local=inverse.clone().multiply(o.matrixWorld),p=o.geometry.attributes.position
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh)o.getMatrixAt(j,instance)
   const matrix=o.isInstancedMesh?local.clone().multiply(instance):local
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(matrix)
    const r=Math.hypot(v.y,v.z)
    min=Math.min(min,r);max=Math.max(max,r)
   }
  }
 })
 return {min,max}
}

function windings(root){
 const coil=named(root,'连续定子绕组'),ends=named(root,'绕组端头')
 const {position:p}=coil.geometry.attributes
 assert.equal(coil.count,10);assert.equal(ends.count,20)
 // In the indexed tube every consecutive pair of cross-sections must be
 // joined all the way around. Only the two leads may have open ends.
 const joins=new Map(),idx=coil.geometry.index.array
 for(let j=0;j<idx.length;j+=3)for(let i=0;i<3;i++){
  const a=idx[j+i],b=idx[j+(i+1)%3],key=Math.min(a,b)*p.count+Math.max(a,b)
  joins.set(key,(joins.get(key)||0)+1)
 }
 const edge=[...joins].filter(([,n])=>n!==2)
 assert.equal(edge.length,18)
 assert(edge.every(([k,n])=>n===1&&(k/p.count<9||k/p.count>p.count-10)))
 const r=radial(coil)
 assert(r.min>.748&&r.max<1.054*Math.cos(tau/144),'wire against tooth shoe or stator yoke')
 const legs=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=Math.abs(p.getZ(i))
  assert(z<y*Math.tan(Math.PI/18),'neighboring slots')
  if(x>=-2.31&&x<=-.111)assert(z>y*Math.tan(.092),'slot liner')
  if(i%9===0&&i&&Math.abs(x-p.getX(i-9))>2)legs.push([y,p.getZ(i)])
 }
 for(const sign of [-1,1]){
  const side=legs.filter(([,z])=>z*sign>0)
  assert.equal(side.length,8)
  for(let i=1;i<side.length;i++)assert(side[i][0]-side[i-1][0]>2*.0148)
 }
 near(box(coil).max.x,box(ends).min.x)
 return r
}

// Collect actual transverse tooth edges from the extruded side faces, then
// test vertices on each wheel against the moving profile of its mate.
function rim(gear){
 const mesh=named(gear,'tooth-profile'),p=mesh.geometry.attributes.position,edges=[]
 for(let j=0;j<p.count;j+=3){
  if(p.getX(j)===p.getX(j+1)&&p.getX(j)===p.getX(j+2))continue
  for(let i=0;i<3;i++){
   const a=j+i,b=j+(i+1)%3,x=p.getY(a),y=p.getZ(a)
   if(!p.getX(a)&&!p.getX(b)&&Math.hypot(x,y)>.84*mesh.userData.pitchRadius)
    edges.push([x,y,p.getY(b),p.getZ(b)])
  }
 }
 assert(edges.length>=mesh.userData.teeth*12)
 return {edges,tip:Math.max(...edges.map(([x,y])=>Math.hypot(x,y)))}
}
function clearance(first,second,a,b,d){
 const c=Math.cos(a-b),s=Math.sin(a-b),dx=d*Math.cos(b),dy=d*Math.sin(b)
 let low=Infinity
 for(const [u,v] of first.edges){
  const x=u*c-v*s-dx,y=v*c+u*s+dy
  if(Math.hypot(x,y)>second.tip+.01)continue
  let inside=false
  for(const [x0,y0,x1,y1] of second.edges){
   const X=x1-x0,Y=y1-y0
   if((y0>y)!==(y1>y)&&x<x0+(y-y0)*X/Y)inside=!inside
   if(Math.abs(x-x0)>.08||Math.abs(y-y0)>.08)continue
   const t=Math.max(0,Math.min(1,((x-x0)*X+(y-y0)*Y)/(X*X+Y*Y)))
   low=Math.min(low,Math.hypot(x-x0-t*X,y-y0-t*Y))
  }
  assert(!inside,'tooth flank inside opposing tooth')
 }
 return low
}

function splines(root,label){
 const male=named(root,label+'外花键'),female=named(root,label+'内花键')
 const outer=radial(male),inner=radial(female)
 assert(outer.min<inner.min&&inner.min<outer.max&&outer.max<inner.max)
 const profile=(node,limit)=>{
  const p=node.geometry.attributes.position,points=new Map()
  for(let i=0;i<p.count;i++){
   const y=p.getY(i),z=p.getZ(i),r=Math.hypot(y,z)
   if(Math.abs(r-limit)<1e-5)continue
   const angle=Math.atan2(z,y)
   points.set(angle,r)
  }
  return [...points].sort(([a],[b])=>a-b)
 }
 const a=profile(male,outer.min),b=profile(female,inner.max)
 assert.equal(a.length,60);assert.equal(b.length,60)
 for(let i=0;i<a.length;i++){near(a[i][0],b[i][0]);near(b[i][1]-a[i][1],.0015)}
 return u=>{
  const ax=box(male),bx=box(female)
  const overlap=Math.min(ax.max.x,bx.max.x)-Math.max(ax.min.x,bx.min.x)
  if(!u)assert(overlap>.15,label+' engaged')
  if(u===1)assert(overlap<0,label+' released')
  const relative=male.matrixWorld.clone().invert().multiply(female.matrixWorld)
  near(relative.elements[5],1);near(relative.elements[6],0)
  near(relative.elements[13],0);near(relative.elements[14],0)
 }
}

// During withdrawal the end cover passes underneath the cable ferrules.
// Sweep the full cover radius over the bolts and ribs as a conservative bound.
function checkLeads(root){
 const motor=named(root,'motor-shell'),rear=named(root,'rear-cover')
 const v=new T.Vector3(),paths=[]
 named(root,'高压接线座').traverse(o=>{
  if(!o.isMesh||!o.parent.userData.part?.endsWith('相线组件'))return
  if(o.geometry.type==='TubeGeometry')paths.push(o.geometry.parameters.path.getPoints(80))
  const p=o.geometry.attributes.position
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld)
   const r=Math.hypot(v.y-motor.position.y,v.z-motor.position.z)
   if(v.x>=rear.position.x-2.876&&v.x<=rear.position.x-2.589)assert(r>1.3,'rear cover against cable')
   if(v.x>=motor.position.x-2.588)assert(r>(v.x<motor.position.x-2.439?1.347:1.319),'lead against fins')
  }
 })
 assert.equal(paths.length,3)
 if(motor.position.x===0)for(let i=1;i<3;i++){
  for(const a of paths[i])for(const b of paths[i-1])assert(a.distanceTo(b)>.11)
 }
}

for(const ratio of [2,3,4]){
 const k=makeKit(),drive=buildDrive(k,[3000,ratio],0,true),root=k.root
 const get=name=>named(root,name),{list}=enumerate(root,parts)
 const part=name=>list.find(p=>p.name===name).node
 assert.equal(list.length,252)
 for(const [index,name] of [[61,'定子绕组'],[97,'转子轴'],[135,'输入小齿轮'],[170,'差速器壳'],[189,'左半轴组件'],[195,'右半轴组件'],[252,'输入轴盖帽']])
  assert.equal(list[index-1].name,name)
 const pin=get('pinion'),wheel=get('driven'),rotor=get('rotor'),diff=get('differential')
 const input=rim(pin),output=rim(wheel),phase=pin.rotation.x,d=pin.position.distanceTo(wheel.position)
 let closest=Infinity,widest=0
 for(let i=0;i<90;i++){
  drive.advanceAt(i/(90*9))
  const a=pin.rotation.x-phase,b=wheel.rotation.x-phase
  const gap=Math.min(clearance(input,output,a,b,d),clearance(output,input,b,a,-d))
  closest=Math.min(closest,gap);widest=Math.max(widest,gap)
 }
 assert(closest>0&&widest<.0005)
 drive.advanceAt(0);root.updateMatrixWorld(true)
 const coils=windings(root),air=radial(get('定子铁芯')).min-radial(rotor).max
 assert(air>.028,'rotor air gap')
 assert.equal(root.getObjectsByProperty('name','端板加强筋').length,2)
 const couplings=['输入轴','左半轴','右半轴'].map(label=>splines(root,label))
 const bearing=radial(get('支承轴承')).max
 assert(radial(get('输入端轴承座')).min*Math.cos(Math.PI/48)>bearing)
 assert(radial(get('左半轴孔衬套')).min*Math.cos(Math.PI/36)>radial(get('左半轴外花键')).max)
 const right=part('右半轴组件'),left=part('左半轴组件')
 const nose=get('gear-cover').children.find(o=>o.isGroup&&o.position.y<0)
 const lip=nose.children.filter(o=>box(o).max.x>1.65)
 assert.equal(lip.length,2)
 for(const o of lip)assert(radial(o,nose).min*Math.cos(Math.PI/36)>radial(right).max)
 const matrices=()=>{const result=[];root.traverse(o=>result.push(...o.matrixWorld.elements));return result}
 const start=matrices()
 for(let j=0;j<=64;j++){
  const u=1-Math.abs(1-j/32),t=j*.153
  drive.split(u);drive.advanceAt(t);root.updateMatrixWorld(true)
  near(pin.rotation.x-phase,rotor.rotation.x)
  near(rotor.rotation.x,-ratio*diff.rotation.x)
  near(wheel.rotation.x-phase-Math.PI-Math.PI/(18*ratio),diff.rotation.x)
  for(const check of couplings)check(u)
  checkLeads(root)
  assert(box(lip[0]).min.x>box(part('差速器壳盖螺栓')).max.x)
  assert(box(get('右半轴内花键')).max.x<box(right.children.find(o=>o.userData.part==='内侧万向节壳体')).min.x)
  assert(box(left.children.find(o=>o.userData.part==='半轴防尘套')).max.x<get('motor-shell').position.x+.145)
  assert(box(get('绕组端头')).max.x<get('motor-shell').position.x+.154)
 }
 drive.advanceAt(0);root.updateMatrixWorld(true);assert.deepEqual(matrices(),start)
 let triangles=0
 root.traverseVisible(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3})
 assert(triangles<295760)
 console.log('edrive',ratio,'齿面顶点间隙',closest.toFixed(7),widest.toFixed(7),'气隙',air.toFixed(4),'绕组径向',coils.min.toFixed(4),coils.max.toFixed(4),'剖切三角面',triangles)
 dispose(root)
}
