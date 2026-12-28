import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as orbit,trace as satellite} from '../src/free/orbitbench.js'
import {lab as wave,trace as pulse} from '../src/free/wavebench.js'
import {lab as trig,measure} from '../src/free/trigbench.js'

const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
let scenes=0,frames=0
function sweep(lab,values,prepare){
 const {root,update,duration}=lab.create(values)
 const tick=u=>{update(duration*u);root.updateMatrixWorld(true)}
 const snapshot=()=>{
  const a=[]
  root.traverse(o=>{if(o.isMesh)a.push(...o.matrixWorld.elements,o.visible,o.geometry.drawRange.start,o.geometry.drawRange.count)})
  return a
 }
 tick(0)
 const check=prepare(name=>root.getObjectByName(name)),start=snapshot()
 for(let i=0;i<=96;i++){tick(i/96);check(i/96);frames++}
 tick(0);assert.deepEqual(snapshot(),start)
 dispose(root);scenes++
}

for(const body of [1,2,3])for(const axis of [0,4]){
 const v=[body,axis,6,0,6]
 sweep(orbit,v,get=>{
  const sat=get('卫星标记'),origin=world(get('引力焦点')),path=bounds(get('椭圆轨道'))
  const support=sat.children.filter(o=>o.isMesh)
  const arrow=bounds(get('速度箭杆'))
  near(Math.max(...support.map(o=>bounds(o).max.z)),arrow.min.z)
  const R=bounds(get('中心天体球面')).getSize(new T.Vector3()).x/2
  return u=>{
   const point=satellite(v,u),delta=world(sat).sub(origin)
   near(delta.x,.000045*point.x);near(delta.y,.000045*point.y)
   assert(bounds(sat).min.z-path.max.z>.004)
   // The nearest tangent is at periapsis. Include both fins of the arrow.
   assert((delta.x*point.vy-delta.y*point.vx)/point.v>R+.068)
  }
 })
}

for(const end of [1,2,3])for(const width of [0,3]){
 const v=[end,5,width,4,8]
 sweep(wave,v,get=>{
  const joint=get('右端标记'),mount=get('边界组件')
  if(end===1){
   const plate=mount.children.find(o=>o.isMesh&&o.geometry.type==='BoxGeometry')
   const jaw=joint.children.find(o=>o.geometry.type==='BoxGeometry')
   near(bounds(plate).max.z,bounds(jaw).min.z)
  }
  let upper,lower
  if(end===2){
   const pads=mount.children.find(o=>o.isMesh&&o.material.color.getHex()===0x0d1a26)
   const pos=pads.geometry.attributes.position,ys=[]
   for(let i=0;i<pos.count;i++)ys.push(pos.getY(i))
   upper=world(mount).y+Math.min(...ys.filter(y=>y>0))
   lower=world(mount).y+Math.max(...ys.filter(y=>y<0))
   near(world(get('滑环')).x,world(mount).x+.187)
  }
  return u=>{
   near(world(joint).y,1.14+.072*pulse(v,u).y)
   if(end===2){
    const shell=bounds(joint)
    assert(upper-shell.max.y>.019&&shell.min.y-lower>.019)
    if(u===.5)near(upper-shell.max.y,.02)
   }
   assert(bounds(joint).max.z<bounds(get('测点')).min.z)
  }
 })
}

for(const a of [1,3])for(const mode of [0,1,2,3,4]){
 const v=[a,2,0,2,mode,mode%2?0:10],state=measure(v)
 sweep(trig,v,get=>{
  const base=bounds(get('台架')),scale=bounds(get('圆周'))
  assert(bounds(get(trig.slots[5].name)).min.y>base.min.y+.04)
  const wheel=get('圆上点'),origin=world(get('圆心'))
  const paths=['正弦线','余弦线'].filter(n=>get(n))
  return u=>{
   const dot=world(wheel).sub(origin),phase=u*state.end*state.omega
   near(dot.y,.418*a*Math.sin(phase));near(dot.z,-.418*a*Math.cos(phase))
   assert(bounds(wheel).min.x>scale.max.x+.013)
   for(const name of paths){
    const line=get(name).geometry,guide=get(name+'底稿').geometry
    assert.equal(line.drawRange.count,guide.drawRange.start)
    assert.equal(line.drawRange.count+guide.drawRange.count,line.index.count)
    assert.equal(line.attributes.position,guide.attributes.position)
   }
  }
 })
}
console.log('orbitbench / wavebench / trigbench', {scenes,frames})
