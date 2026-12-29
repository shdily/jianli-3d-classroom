// node tests/rig25-wheatstone.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/wheatstone.js'
import {dispose} from '../src/primitives.js'
import {Museum} from '../src/museum.js'
import {benchFrame} from '../src/free-framing.js'
import {benches} from '../src/free-catalog.js'

const context={fillText(){},clearRect(){}},ray=new T.Raycaster()
globalThis.document={createElement:()=>({getContext:()=>context})}
ray.layers.enable(1)
let peak=0,error=0,contacts=0,compared=0
const occluded=[]
function verifyBatches(root){
 const sources=new Set(),m=new T.Matrix4(),p=new T.Vector3(),q=new T.Vector3()
 let draws=0
 root.traverseVisible(o=>{
  if(o.userData.batchSource)sources.add(o)
  if(o.isMesh&&o.layers.isEnabled(0))draws++
 })
 peak=Math.max(peak,draws)
 assert(sources.size>150)
 for(const batch of root.children.filter(o=>o.isInstancedMesh)){
  const pos=batch.geometry.attributes.position
  for(let i=0;i<batch.count;i++){
   batch.getMatrixAt(i,m);m.premultiply(batch.matrixWorld)
   const src=[...sources].find(o=>o.material===batch.material&&o.geometry.attributes.position.count===pos.count&&
    p.setFromMatrixPosition(m).distanceTo(q.setFromMatrixPosition(o.matrixWorld))<1e-6)
   assert(src,'instance lost its picking mesh')
   assert(!src.layers.isEnabled(0)&&src.layers.isEnabled(1))
   sources.delete(src)
   assert.deepEqual(batch.geometry.index?.array,src.geometry.index?.array)
   for(let j=0;j<pos.count;j++){
    p.fromBufferAttribute(pos,j).applyMatrix4(m)
    q.fromBufferAttribute(src.geometry.attributes.position,j).applyMatrix4(src.matrixWorld)
    error=Math.max(error,p.distanceTo(q));compared++
   }
  }
 }
 assert.equal(sources.size,0)
 assert(error<1e-6)
 assert(peak<150)
}
// Every vertex of the contacting rim must meet the real surface. An
// overlap of AABBs alone misses an overhanging foot or a rounded lip.
function fits(cylinder,top,receiver){
 const {parameters,attributes}=cylinder.geometry,n=parameters.radialSegments+1
 const direction=new T.Vector3(0,top?1:-1,0).transformDirection(cylinder.matrixWorld)
 for(let i=0;i<n-1;i++){
  const p=new T.Vector3().fromBufferAttribute(attributes.position,i+(top?0:n)).applyMatrix4(cylinder.matrixWorld)
  ray.set(p.addScaledVector(direction,-.005),direction)
  const hit=ray.intersectObject(receiver,false)[0]
  assert(hit&&Math.abs(hit.distance-.005)<1e-6,cylinder.name+' → '+receiver.name)
  contacts++
 }
}
function visible(root,leads,yaw,pitch){
 const camera=new T.PerspectiveCamera(30,930/570,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[930,570],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:benchFrame('wheatstone',benches.wheatstone.pose)})
 let covered=0
 for(const wire of leads){
  let hidden=0
  for(let i=0;i<30;i++){
   const p=new T.Vector3(0,wire.geometry.parameters.height*((i+.5)/30-.5),0)
   ray.setFromCamera(wire.localToWorld(p).project(camera),camera)
   if(ray.intersectObject(root,true)[0]?.object!==wire)hidden++
  }
  assert(hidden<18,wire.name+' is obscured')
  covered+=hidden
 }
 return covered
}
for(const [index,preset] of lab.presets.entries()){
 const {root,update,duration}=lab.create(preset.values)
 update(duration*.347);root.updateMatrixWorld(true)
 verifyBatches(root)
 const get=n=>root.getObjectByName(n),lug=n=>get(n).getObjectByName('接线块')
 const shell=get('检流计壳')
 const leads=[
  ['正引线',lug('正端'),lug('电源开关座0')],['正接线',lug('电源开关座1'),lug('正左')],
  ['负引线',lug('负端'),lug('负左')],['正母线',lug('正左'),lug('正右')],['负母线',lug('负左'),lug('负右')],
  ['检流正线',lug('A'),shell],['检流负线',shell,lug('检流开关座0')],['检流回线',lug('检流开关座1'),lug('B')],
  ['正短线',get('正极').getObjectByName('插座'),lug('正端')],['负短线',lug('负端'),get('负极').getObjectByName('插座')]
 ].map(([name,lo,hi])=>{
  const wire=get(name)
  fits(wire,false,lo);fits(wire,true,hi)
  return wire
 })
 for(const name of ['电源开关','检流开关']){
  const arm=get(name),blade=arm.getObjectByName('刀片')
  fits(arm.getObjectByName('手钮'),false,blade)
  fits(arm.children[1],false,blade)
 }
 if(!index){
  for(const angles of [benches.wheatstone.pose,[-.52,.31],[.52,.31]])occluded.push(visible(root,leads,...angles))
  assert(occluded[0]<=12)
 }
 dispose(root)
}
delete globalThis.document
console.log({peak,compared,error,contacts,occluded})
