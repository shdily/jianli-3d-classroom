import assert from 'node:assert/strict'
import {Box3,Color,Matrix4,Raycaster,Vector3} from 'three'
import {lab} from '../src/free/odometer.js'
import {dispose} from '../src/primitives.js'

const stats={builds:0,frames:0,colors:0,maxGap:0,maxJoint:0,maxIndex:0,minGuideGap:Infinity}
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new Vector3())
function match(batch,sources,positions){
 assert(batch.isInstancedMesh)
 assert.equal(batch.count,sources.length)
 const color=new Color(),m=new Matrix4()
 sources.forEach((o,i)=>{
  assert(o.layers.isEnabled(1)&&!o.layers.isEnabled(0))
  batch.getColorAt(i,color)
  assert.equal(color.getHex(),o.material.color.getHex())
  stats.colors++
  if(!positions)return
  batch.getMatrixAt(i,m)
  const a=bounds(o),b=new Box3().setFromBufferAttribute(batch.geometry.attributes.position).applyMatrix4(m.premultiply(batch.matrixWorld))
  near(a.min.distanceTo(b.min),0);near(a.max.distanceTo(b.max),0)
 })
}
function checkGuide(get){
 const pointer=get('读尺针'),rail=bounds(get('指针导轨')),center=rail.getCenter(new Vector3())
 const shoe=pointer.children.find(o=>o.geometry?.parameters?.shapes?.holes?.length)
 const box=bounds(shoe)
 assert(box.min.z<rail.min.z&&box.max.z>rail.max.z)
 // The rail enters a through-hole. Sample the inner faces behind the rail,
 // in front of it, and at the two chamfers that rest on its upper corners.
 const ray=new Raycaster()
 for(const dx of [-.09,0,.09]){
  const x=pos(pointer).x+dx
  const inner=(z,dy,dz)=>{
   ray.set(new Vector3(x,center.y,z),new Vector3(0,dy,dz))
   return ray.intersectObject(shoe,false)[0].point
  }
  for(const gap of [rail.min.z-inner(center.z,0,-1).z,inner(center.z,0,1).z-rail.max.z,rail.min.y-inner(center.z,-1,0).y]){
   near(gap,.001)
   stats.minGuideGap=Math.min(stats.minGuideGap,gap)
  }
  for(const z of [rail.min.z,rail.max.z])near(inner(z,1,0).y,rail.max.y)
 }
}
function inspect(wheel,tire){
 const ray=new Raycaster()
 const rubber=wheel.children.filter(o=>o.material===tire.material)
 const orange=wheel.children.filter(o=>o.material?.color.getHex()===0xff7726)
 function hit(meshes,x,y,side){
  ray.set(wheel.localToWorld(new Vector3(x,y,side)),new Vector3(0,0,-side))
  const [hit]=ray.intersectObjects(meshes,false)
  assert(hit,'胎肩或标记断开')
  return wheel.worldToLocal(hit.point).z
 }
 // Cast through the strip from inside the tyre and through the shoulder
 // from outside. Both hit positions must lie on the same sloping face.
 for(const x of [-.029,-.011,.004,.022])for(const y of [-.962,-.978,-.988,-.997]){
  const z=hit(rubber,x,y,1),cover=hit(orange,x,y,-1)
  stats.maxIndex=Math.max(stats.maxIndex,Math.abs(z-cover))
 }
 const rim=wheel.children.filter(o=>o.material?.color.getHex()===0x126b80)
 for(const a of [.013,.049,.147,.389]){
  const d=new Vector3(Math.cos(a),Math.sin(a),0)
  ray.set(pos(wheel),d.clone().transformDirection(wheel.matrixWorld))
  const bore=ray.intersectObjects(rubber,false)[0].point
  ray.set(wheel.localToWorld(d.clone().multiplyScalar(.9)),ray.ray.direction.clone().negate())
  const edge=ray.intersectObjects(rim,false)[0].point
  stats.maxJoint=Math.max(stats.maxJoint,bore.distanceTo(edge))
 }
}
for(let d=0;d<=4;d++)for(let direction=0;direction<2;direction++)for(let step=0;step<4;step++){
 const {root,update,duration}=lab.create([d,7,step?d:2,direction,step])
 try{
  stats.builds++
  const get=name=>root.getObjectByName(name)
  const road=get('路面分格'),ticks=road.children.filter(o=>o.name.startsWith('尺刻'))
  const marks=road.children.filter(o=>o.name.startsWith('标线')).flatMap(o=>o.children)
  const digits=['里程计','计线器'].map(name=>[get(name+'灯段'),get(name).children.filter(o=>o.isGroup).flatMap(o=>o.children)])
  for(const t of [0,1/384,1/768,.235,.5,.931,1,.235,0]){
   update(duration*t);root.updateMatrixWorld(true)
   stats.frames++
   if(!t)match(get('路尺长刻度'),ticks,true)
   match(get('路面与侧边标线'),marks,!t)
   for(const [batch,bars] of digits)match(batch,bars,!t)
   if(!d)continue
   const wheel=get('滚轮'),tire=get('车轮轮胎'),r=wheel.scale.x
   const gap=bounds(tire).min.y-bounds(get('路面')).max.y
   assert(gap>-1e-7)
   stats.maxGap=Math.max(stats.maxGap,gap)
   if(step===0){inspect(wheel,tire);checkGuide(get)}
   near(wheel.rotation.z,get('放大轮').rotation.z)
   near(pos(get('轮心')).x-pos(get('出发线')).x,-r*wheel.rotation.z)
  }
 }finally{dispose(root)}
}
console.log('odometer',stats)
assert(stats.maxGap<.000073&&stats.maxJoint<1e-6&&stats.maxIndex<1e-6)
