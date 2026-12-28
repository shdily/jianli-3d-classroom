import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studioModels} from '../src/studio-models.js'

const tau=2*Math.PI
const near=(a,b=0,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const bounds=node=>new T.Box3().setFromObject(node,true)
const part=(root,name)=>root.children.find(o=>o.userData.assembly?.name===name)
const point=o=>o.getWorldPosition(new T.Vector3())
const cost={}
let frames=0
function lesson(id,v,step){
 const k=makeKit()
 studioModels[id](k,v,step)
 const frame=t=>{
  for(const tick of k.ticks)tick(t)
  k.root.updateMatrixWorld(true)
  frames++
 }
 frame(0)
 let meshes=0,triangles=0
 k.root.traverse(o=>{
  if(!o.isMesh)return
  meshes++
  triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 })
 if(!cost[id]||cost[id].triangles<triangles)cost[id]={meshes,triangles}
 return {root:k.root,controls:k.controls,frame}
}

for(let step=0;step<4;step++)for(const [h,m] of [[12,0],[3,25],[8,30],[11,55]]){
 const {root,controls,frame}=lesson('clock',[h,m],step)
 const body=part(root,'钟壳与支脚'),dial=part(root,'钟面与数字'),back=part(root,'后盖与调时钮')
 const marks=part(root,'分钟刻度'),hour=part(root,'时针'),minute=part(root,'分针'),second=part(root,'秒针')
 const ticks=marks.children.filter(o=>o.name==='minute-tick')
 assert.equal(ticks.length,60)
 const face=bounds(dial.children[0]).max.z
 for(const [i,tick] of ticks.entries()){
  near(tick.position.x*Math.cos(tau*i/60)-tick.position.y*Math.sin(tau*i/60))
  near(Math.hypot(tick.position.x,tick.position.y),i%5?1.528:1.4885)
  near(bounds(tick).min.z,face)
 }
 const digits=dial.children.find(o=>o.geometry.type==='BufferGeometry').geometry.attributes.position
 for(let j=0;j<digits.count;j++){
  const r=Math.hypot(digits.getX(j),digits.getY(j))
  assert.ok(r>1.035+.008&&r<1.404,'数字碰到内圈或刻度')
 }
 const feet=body.children.filter(o=>o.isGroup)
 assert.equal(feet.length,2)
 for(const leg of feet){
  const pad=leg.children.find(o=>o.isGroup)
  near(pad.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion()))
  near(bounds(pad.children[0]).min.y,bounds(pad.children[1]).max.y)
 }
 near(bounds(feet[0]).min.y,bounds(feet[1]).min.y)
 const plate=back.children.find(o=>o.geometry.type==='ExtrudeGeometry')
 for(let j=-3;j<=3;j++){
  const ray=new T.Raycaster(new T.Vector3(.177*j,-.628,-1),new T.Vector3(0,0,1))
  assert.equal(ray.intersectObject(plate).length,0)
  assert.ok(ray.intersectObject(back.children[0]).length)
  ray.ray.origin.x+=.06
  assert.ok(ray.intersectObject(plate).length)
 }
 const visible=group=>{
  const b=new T.Box3()
  for(const o of group.children)if(o.layers.isEnabled(0))b.expandByObject(o,true)
  return b
 }
 for(const t of [0,.25,.5,.75,1]){
  frame(t)
  near(second.rotation.z,-tau*(step+t))
  near(hour.rotation.z,-tau*(h%12+m/60)/12)
  near(minute.rotation.z,-tau*m/60)
  const layers=[marks,hour,minute,second].map(visible)
  for(let i=0;i<3;i++)assert.ok(layers[i+1].min.z-layers[i].max.z>.009,'指针间隙不足')
  for(const [i,hand] of [hour,minute].entries()){
   const a=-hand.rotation.z
   assert.equal(controls.get(hand).project(Math.sin(a),Math.cos(a))[i],[h,m][i])
  }
 }
 dispose(root)
}

for(let step=0;step<4;step++)for(let d=1;d<=8;d++){
 const f=1000*(1+(d+step)%5)
 const {root,controls,frame}=lesson('scale',[d,f],step)
 const grass=root.children.filter(o=>o.userData.assembly?.name==='校园沙盘')[1]
 const ground=bounds(grass).max.y,road=part(root,'校园道路'),bus=part(root,'校园巴士')
 const track=bounds(road.children[0]),pins=root.getObjectByName('map-ruler').children.filter(o=>o.name==='mark')
 const tracer=part(root,'量距小球'),wheels=bus.children.filter(o=>o.isGroup)
 near(track.min.y,ground)
 near(bounds(road.children[1]).min.y,track.max.y)
 assert.equal(wheels.length,4)
 assert.equal(pins.length,d+1)
 const buildings=root.children.filter(o=>o.name==='building')
 assert.ok(bounds(buildings[0]).max.x<bounds(buildings[1]).min.x)
 for(const [i,building] of buildings.entries()){
  const pin=point(pins[i*d]),pole=building.children.at(-1)
  const stack=building.children.filter(o=>!o.isInstancedMesh&&o.position.x===0&&Math.abs(o.position.z)<.01)
  near(bounds(stack[0]).min.y,ground)
  for(let j=1;j<stack.length;j++)near(bounds(stack[j-1]).max.y,bounds(stack[j]).min.y)
  near(point(pole).x,pin.x)
  near(point(pole).z,pin.z)
  near(bounds(pole).max.y,pin.y-.089)
  assert.equal(controls.get(building).value,i?d%8+1:(d+6)%8+1)
 }
 const start=point(pins[0]),end=point(pins[step===1?1:d])
 near(start.distanceTo(point(pins[d]))/.714*f/100,d*f/100)
 for(let i=0;i<=24;i++){
  const t=i/24,q=t*t*(3-2*t)
  frame(t)
  near(point(tracer).x,start.x+(end.x-start.x)*q)
  for(const pin of pins)assert.ok(point(tracer).distanceTo(point(pin))>.066+pin.geometry.parameters.radius)
  near(bus.position.x,-3.14+6.28*q)
  for(const wheel of wheels){
   const tyre=wheel.children[0],r=tyre.geometry.parameters.radiusTop
   near(point(wheel).y-r,track.max.y)
   near(-wheel.rotation.z*r,bus.position.x+3.14)
   const b=bounds(tyre)
   assert.ok(b.min.x>track.min.x&&b.max.x<track.max.x&&b.min.z>bounds(road.children[1]).max.z&&b.max.z<track.max.z)
  }
 }
 dispose(root)
}
console.log('clock / scale',frames,'frames',cost)
