import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as basketarc,measure} from '../src/free/basketarc.js'
import {lab as launch} from '../src/free/launch.js'
import {lab as collision,collision as solve} from '../src/free/collision.js'
import {lab as turntable} from '../src/free/turntable.js'

const near=(a,b,t=4e-7)=>assert.ok(Math.abs(a-b)<t,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster()
const axis=new T.Vector3()
function radius(o){
 const p=o.geometry.attributes.position
 let min=Infinity
 for(let j=0;j<p.count;j++){
  axis.fromBufferAttribute(p,j)
  min=Math.min(min,Math.hypot(axis.y,axis.z))
 }
 return min
}
let setups=0,frames=0
function test(lab,values,setup){
 const {root,duration,update}=lab.create(values)
 function frame(t){
  update(t)
  root.updateMatrixWorld(true)
  const snapshot=[]
  root.traverse(o=>{
   assert.ok(o.matrixWorld.elements.every(Number.isFinite))
   snapshot.push(...o.matrixWorld.elements,o.visible,o.geometry?.drawRange.count,o.count)
  })
  return snapshot
 }
 try{
  const initial=frame(0)
  const check=setup(name=>root.getObjectByName(name),root)
  for(const f of [-.5,0,.011,.023,.051,.20,.33,.57,.91,1,1.2,.31]){
   frame(duration*f)
   check(duration*Math.max(0,Math.min(f,1)))
   frames++
  }
  assert.deepEqual(frame(0),initial)
  setups++
 }finally{dispose(root)}
}

// Check the moving foot at all stops and sight through the tail index.
for(let i=0;i<9;i++){
 const v=[i%2?1:6,i%8,i%5,i,i%4],ref=measure(v)
 test(basketarc,v,(get,root)=>{
  const guide=get('篮架滑轨'),foot=get('篮架升降柱')
  const rails=box(guide)
  const pad=box(foot)
  near(pad.min.y,rails.min.y)
  assert.ok(pad.min.x>rails.min.x+.068&&pad.max.x<rails.max.x-.068)
  assert.ok(pad.min.z>rails.min.z+.022&&pad.max.z<rails.max.z-.022)
  const index=get('仰角指针')
  const tip=index.localToWorld(new T.Vector3(-.669,0,0))
  const direction=tip.clone().sub(pos(get('抛射臂')))
  near(Math.atan2(-direction.y,-direction.x)*180/Math.PI,ref.angle)
  ray.set(new T.Vector3(tip.x,tip.y,5),new T.Vector3(0,0,-1))
  assert.equal(ray.intersectObject(root).find(h=>h.object.visible)?.object.uuid,index.uuid)
  return seconds=>{
   const t=seconds/ref.duration*ref.time
   const ball=get('篮球')
   near(pos(ball).x,-3.32+.756*ref.u*t)
   near(pos(ball).y,-1.7+.756*(ref.h+ref.w*t-4.9*t*t))
   assert.ok(pos(ball).z-ball.geometry.parameters.radius>box(get('移动篮架')).max.z)
   assert.equal(get('最高点').visible,t>=ref.peakTime-1e-12)
  }
 })
}

// A retracting plunger moves into a real bore, never changing its length.
for(const d of [0,1,2,3])for(const h of [1,5])test(launch,[h,h===1?1:6,d,7,1],get=>{
 const track=box(get('时标轨'))
 return t=>{
  const cursor=box(get('时标'))
  near(cursor.min.z,track.max.z)
  for(const [side,head,guide] of [[1,'推头','推头导套'],[-1,'吸头','吸头导套']]){
   const rod=get(head)
   if(side===-1&&!d){assert.ok(!rod);continue}
   const body=get(guide),outer=box(body),inner=box(rod)
   const delayed=side<0?(d-1)*.1:0
   const extension=.1105-.086*Math.min(1,Math.max(0,t/10-delayed)/.04)
   near(inner.max.x-inner.min.x,.1535)
   near(side===1?inner.max.x-outer.max.x:outer.min.x-inner.min.x,extension)
   assert.ok(side===1?inner.min.x>outer.min.x:inner.max.x<outer.max.x)
   assert.ok(radius(body)*Math.cos(Math.PI/32)>rod.geometry.parameters.radiusTop)
  }
  near(pos(get('落点指针')).x,pos(get('平抛球')).x)
 }
})

for(let i=0;i<9;i++){
 const v=[i%4,(i+1)%4,Math.floor(i/3),i%3,3,i%2?1:6],motion=solve(v)
 test(collision,v,get=>{
  const runway=box(get('轮轨1'))
  near(runway.max.x,box(get('端挡1')).min.x)
  near(runway.min.x,box(get('端挡-1')).max.x)
  for(const n of [0,1]){
   const cart=get('cart-'+n),frame=box(cart.getObjectByName('车底架'))
   const ribs=cart.getObjectsByProperty('name','缓冲环肋')
   assert.equal(ribs.length,v[2+n]===1?4:0)
   for(const rib of ribs)near(radius(rib),.14)
   const shafts=cart.getObjectsByProperty('name','轮轴'),seats=cart.getObjectsByProperty('name','轮轴座')
   assert.equal(shafts.length,2);assert.equal(seats.length,4)
   for(const shaft of shafts)assert.ok(box(shaft).max.y<frame.min.y)
   for(const seat of seats){
    near(box(seat).max.y,frame.min.y)
    for(let j=0;j<16;j++){
     const p=pos(seat),angle=j*Math.PI/8
     ray.set(p.add(new T.Vector3(.041*Math.cos(angle),.041*Math.sin(angle),1)),new T.Vector3(0,0,-1))
     assert.equal(ray.intersectObject(seat).length,0)
    }
   }
  }
  return t=>{
   const {center,x}=motion.at(t)
   near(pos(get('质心滑座')).x,center)
   near(box(get('质心滑座')).min.z,box(get('质心导轨')).max.z)
   for(const n of [0,1])for(const wheel of get('cart-'+n).getObjectsByProperty('name','wheel')){
    const r=wheel.getObjectByName('滚轮外圈').geometry.parameters.radiusTop
    near(pos(wheel).y-r,runway.max.y)
    near(-wheel.rotation.z*r,x[n])
   }
   near(box(get('bumper-1')).min.x-box(get('bumper-0')).max.x,x[1]-x[0]-1.92)
  }
 })
}

for(let i=0;i<5;i++)for(const fast of [true,false]){
 const v=[fast?4:1,i,fast?6:1,4,1]
 test(turntable,v,get=>{
  const wire=get('细绳'),start=get('轴端绳眼'),end=get('滑块绳眼')
  for(const eye of [start,end])assert.ok(radius(eye)*Math.cos(Math.PI/24)>wire.geometry.parameters.radiusTop)
  const scopeZ=pos(get('俯视轨道刻度')).z
  return ()=>{
   const a=pos(get('转臂')),b=pos(get('滑块')),line=b.clone().sub(a).normalize()
   near(pos(start).distanceTo(a.clone().addScaledVector(line,.155)),0)
   near(pos(end).distanceTo(b.clone().addScaledVector(line,-.206)),0)
   near(pos(wire).distanceTo(a)+wire.geometry.parameters.height/2,b.distanceTo(a)-.17)
   for(const which of ['俯视速度箭头尖','俯视拉力箭头尖'])assert.ok(box(get(which)).min.z>scopeZ+.025)
  }
 })
}
console.log('basketarc launch collision turntable',setups,'组',frames,'帧，含复位和极值')
