import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/swing.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,e=2e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const position=o=>o.getWorldPosition(new T.Vector3())
let frames=0,minimum=Infinity,triangles=0
for(let length=1;length<=6;length++){
 const {root,duration,update}=lab.create([length,length,4,9,2,2,0])
 root.updateMatrixWorld(true)
 const get=s=>root.getObjectByName(s)
 const deck=bounds(get('台面')).max.y
 let cost=0
 root.traverseVisible(o=>{
  if(o.isMesh)cost+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.count||1)
 })
 triangles=Math.max(triangles,cost)
 const lanes=['左','右'].map((side,i)=>{
  const arm=get(side+'摆'),dial=get(side+'弧尺'),ball=get(side+'球'),wire=get(side+'摆线')
  const rail=root.children.find(o=>o.userData.slot===i&&o.position.y===arm.position.y&&o.position.z===0)
  const hub=arm.children.find(o=>o.geometry?.type==='LatheGeometry')
  const shaft=rail.children.find(o=>o.geometry?.type==='CylinderGeometry'&&o.position.z>.34)
  const bearing=rail.children.find(o=>o.geometry?.type==='CylinderGeometry'&&o.position.z<.34)
  const footprint=rail.children.find(o=>o.isMesh&&Math.abs(bounds(o).min.y-deck)<1e-6)
  const boreRadius=Math.min(...hub.geometry.parameters.points.map(p=>p.x))
  near(boreRadius-shaft.geometry.parameters.radiusTop,.003)
  near(bounds(hub).min.z-bounds(bearing).max.z,.005)
  assert(bounds(shaft).max.z>bounds(hub).min.z)
  assert(bounds(shaft).max.z<bounds(hub).max.z)
  // Only test surfaces that share depth. The central zero tick sits in
  // front of the foot, while the lower curved strip extends further back.
  const base=bounds(footprint)
  for(const piece of dial.children){
   const part=bounds(piece)
   if(part.min.z>=base.max.z)continue
   const clearance=part.min.y-base.max.y
   assert(clearance>.008)
   minimum=Math.min(minimum,clearance)
  }
  const belt=ball.children.find(o=>o.geometry?.type==='LatheGeometry')
  const edge=belt.geometry.parameters.points[0]
  near(Math.hypot(edge.x,edge.y),.245)
  const half=wire.geometry.parameters.height/2
  near(wire.position.y+half,-Math.max(...hub.geometry.parameters.points.map(p=>p.x)))
  near(wire.position.y-half,ball.position.y+.305)
  // Recover the actual polygon of the neck even after material batching.
  const rim=new T.Vector3()
  let inner=Infinity
  for(const mesh of ball.children){
   const pos=mesh.geometry.attributes.position
   for(let j=0;j<pos.count;j++){
    rim.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrix)
    if(Math.abs(rim.y-.35)<1e-6)inner=Math.min(inner,Math.hypot(rim.x,rim.z))
   }
  }
  near(inner*Math.cos(Math.PI/24)-wire.geometry.parameters.radiusTop,.0001)
  return {arm,ball,dial:bounds(dial),pivot:position(arm),radius:-ball.position.y}
 })
 let previous
 for(const t of [...Array.from({length:65},(_,i)=>i/64),.25,0]){
  update(t*duration)
  root.updateMatrixWorld(true)
  const pair=[]
  for(const {arm,ball,dial,pivot,radius} of lanes){
   const center=position(ball),body=bounds(ball)
   near(center.distanceTo(pivot),radius)
   near(center.z,pivot.z)
   assert(body.min.y>deck&&body.min.z>dial.max.z)
   if(t===.25||t===.75)near(arm.rotation.z,0)
   if(t===0||t===.5||t===1)near(Math.abs(arm.rotation.z),35*Math.PI/180)
   pair.push(center)
  }
  assert(pair[1].x-pair[0].x>.538)
  if(t===.25){
   if(previous)assert.deepEqual(pair,previous)
   previous=pair
  }
  frames++
 }
 dispose(root)
}
assert(triangles<42000)
console.log({frames,minimum,triangles})
