import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {buildDrone} from '../src/aerial-models.js'

const near=(a,b,e=3e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const k=makeKit(),art=buildDrone(k,[1,0],0,true)
const pieces=new Map()
let meshes=0,triangles=0,verticesStored=0
k.root.traverseVisible(o=>{
 const key=o.userData.part
 if(key){
  if(!pieces.has(key))pieces.set(key,[])
  pieces.get(key).push(o)
 }
 if(!o.isMesh)return
 meshes++
 const n=o.geometry.attributes.position.count
 verticesStored+=n
 triangles+=(o.geometry.index?.count??n)*(o.count??1)/3
})
const all=name=>pieces.get(name),part=(name,i=0)=>all(name)[i]
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const pose=(t,spread)=>{
 art.split(spread);art.advanceAt(t);k.root.updateMatrixWorld(true)
}
const state=()=>{
 const values=[]
 k.root.traverse(o=>values.push(...o.matrixWorld.elements))
 assert(values.every(Number.isFinite))
 return values
}
function vertices(node,space,fn){
 const base=space.matrixWorld.clone().invert(),m=new T.Matrix4(),inst=m.clone(),p=new T.Vector3()
 node.traverse(o=>{
  if(!o.isMesh)return
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   m.multiplyMatrices(base,o.matrixWorld)
   if(o.isInstancedMesh){o.getMatrixAt(i,inst);m.multiply(inst)}
   const pos=o.geometry.attributes.position
   for(let j=0;j<pos.count;j++)fn(p.fromBufferAttribute(pos,j).applyMatrix4(m),o)
  }
 })
}
function extrema(node,space,measure){
 let min=Infinity,max=-Infinity
 vertices(node,space,(p,mesh)=>{
  const n=measure(p,mesh)
  if(n===null)return
  min=Math.min(min,n);max=Math.max(max,n)
 })
 assert(min<=max)
 return {min,max}
}
pose(0,0)
const before=state()
assert.equal(all('三叶旋翼').length,4)
const rotors=all('三叶旋翼').map(b=>b.parent.parent)
const arms=all('机臂')
const angleStarts=rotors.map((o,i)=>part('三叶旋翼',i).parent.rotation.y)
const radii=({x,z})=>Math.hypot(x,z)
let tipGap=Infinity,stayGap=Infinity,motorGap=Infinity,pinGap=Infinity
for(const [i,rotor] of rotors.entries()){
 const blade=part('三叶旋翼',i),fixed=part('电机固定部分',i),runner=part('电机转动部分',i)
 const ring=part('旋翼防护外环',i)
 const handed=-Math.sign(rotor.position.x*rotor.position.z)
 const sets=blade.children.filter(o=>o.isInstancedMesh)
 assert.equal(sets.length,3)
 for(const component of sets){
  assert.equal(component.count,3)
  const pos=component.geometry.attributes.position
  const matrix=new T.Matrix4()
  for(let j=0;j<3;j++){
   component.getMatrixAt(j,matrix)
   const direction=new T.Vector3(1,0,0).applyMatrix4(matrix)
   near(direction.x,Math.cos(j*Math.PI*2/3))
   near(direction.z,-Math.sin(j*Math.PI*2/3))
  }
  // At equal radius, the higher edge of each chord leads the rotation.
  for(let j=0;j<pos.count;j+=14){
   const high=new T.Vector3().fromBufferAttribute(pos,j)
   const low=new T.Vector3().fromBufferAttribute(pos,j+7)
   assert(high.y>low.y)
   assert(Math.sign(low.cross(high).y)===handed)
  }
 }
 // Cylindrical bounds cover a continuous revolution, independently of
 // animation frame rate. Allow for the faceted inside of the ring.
 const tip=extrema(blade,rotor,radii).max
 const inner=extrema(ring,rotor,radii).min*Math.cos(Math.PI/76)
 near(tip,.927)
 tipGap=Math.min(tipGap,inner-tip)
 const low=extrema(blade,rotor,(p,o)=>o.isInstancedMesh?p.y:null).min
 const stays=all('防护环支条').slice(4*i,4*i+4)
 for(const stay of stays){
  const top=extrema(stay,rotor,p=>p.y).max
  stayGap=Math.min(stayGap,low-top)
 }
 const motor=part('电机支座',i),stator=extrema(fixed,rotor,p=>p.y)
 const bell=extrema(runner,rotor,p=>p.y)
 motorGap=Math.min(motorGap,bell.min-stator.max)
 near(bell.max,bounds(blade).min.y-world(rotor).y)
 const pin=extrema(motor,rotor,p=>p.y>bell.min?radii(p):null)
 const bore=extrema(runner,rotor,radii).min*Math.cos(Math.PI/30)
 pinGap=Math.min(pinGap,bore-pin.max)
 assert(extrema(motor,rotor,p=>p.y).max>bell.min)
 const winding=fixed.children.find(o=>o.isInstancedMesh)
 assert.equal(winding.count,12)
 assert(extrema(winding,rotor,radii).max<.22)
 for(const other of rotors)if(other!==rotor){
  assert(world(rotor).distanceTo(world(other))>2*extrema(ring,rotor,radii).max)
 }
}
assert(tipGap>.057&&stayGap>.01&&motorGap>.01&&pinGap>.005)

const head=part('成像单元外壳'),eye=head.parent,frame=part('镜头支架')
const housing=part('相机吊座'),center=world(eye),caseTop=world(housing).y
const ceiling=new T.Raycaster(center,new T.Vector3(0,1,0)).intersectObject(frame,true)[0]
assert(ceiling)
near(caseTop+.042,bounds(housing).max.y)
const roofDistance=ceiling.distance
const armsAt=side=>new T.Raycaster(center.clone().add(new T.Vector3(0,.229,0)),
 new T.Vector3(side,0,0)).intersectObject(frame,true)[0].distance
const sides=Math.min(armsAt(-1),armsAt(1))
const outer=extrema(head,eye,p=>Math.abs(p.x)).max
assert(sides>outer)
for(const p of all('相机支架枢轴')){
 const pivot=world(p)
 near(pivot.y,center.y);near(pivot.z,center.z)
 near(Math.abs(pivot.x)-p.geometry.parameters.height/2,outer)
}
let roofGap=Infinity,floorGap=Infinity,armGap=Infinity
const timings=[...Array.from({length:33},(_,i)=>i/32),.25,.75]
for(const [j,t] of timings.entries()){
 const spread=j>32?0:1-Math.abs(t*2-1)
 const time=t*2*Math.PI/.917
 pose(time,spread)
 state()
 const ground=Math.min(...all('着陆滑橇').map(o=>bounds(o).min.y))
 const camera=bounds(eye),pivot=world(eye)
 floorGap=Math.min(floorGap,camera.min.y-ground)
 roofGap=Math.min(roofGap,pivot.y+roofDistance-camera.max.y)
 for(const [i,rotor] of rotors.entries()){
  const q=world(rotor),ring=world(part('旋翼防护外环',i)),motor=world(part('电机支座',i))
  near(q.x,ring.x);near(q.z,ring.z);near(q.x,motor.x);near(q.z,motor.z)
  assert(q.y-ring.y>=.251-1e-6&&q.y-motor.y>=.251-1e-6)
  const step=part('三叶旋翼',i).parent.rotation.y-angleStarts[i]
  if(time>0)assert(step*q.x*q.z<0)
  // With the stays raised, vertical separation alone suffices. At
  // smaller spread, project the inboard ends across the arm centreline.
  const axis=rotor.position.clone().setY(0).normalize()
  const origin=part('电机支座',i).parent
  const cross=p=>Math.abs(axis.x*p.z-axis.z*p.x)
  const half=extrema(arms[i],origin,p=>radii(p)<.61?cross(p):null)
  for(const stay of all('防护环支条').slice(4*i,4*i+4)){
   const side=extrema(stay,origin,cross)
   const above=bounds(stay).min.y-bounds(arms[i]).max.y
   armGap=Math.min(armGap,Math.max(side.min-half.max,above))
  }
 }
}
assert(roofGap>.022&&floorGap>.101&&armGap>.005)
pose(0,0)
assert.deepEqual(state(),before)
assert(meshes<=265&&triangles<187000&&verticesStored<250000)
dispose(k.root)
const gaps={tipGap,stayGap,pinGap,motorGap,armGap,roofGap,floorGap}
console.log('aerial',meshes,triangles,verticesStored,Object.fromEntries(Object.entries(gaps).map(([k,v])=>[k,+v.toFixed(5)])))
