import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {micrometer} from '../src/instrument-micrometer.js'

const near=(x,y,tol=2e-6)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const TAU=2*Math.PI,P=.167,axis=.639,anvil=-2.387
const margins={}
let builds=0,frames=0,probes=0,maxFaces=0
function clearance(key,value,limit){
 assert(Number.isFinite(value)&&value>limit,key+' '+value)
 margins[key]=Math.min(margins[key]??Infinity,value)
}
function ray(objects,point,direction,limit=Infinity){
 const test=new T.Raycaster(point,direction,0,limit)
 return test.intersectObjects(objects,true)[0]?.distance??Infinity
}
const xdir=new T.Vector3(1,0,0)
function inspectLock(frame){
 // Probe opposite sides of the brass foot along the inclined pin. A flat
 // foot would lift off at the rear and cut into the bearing at the front.
 const center=new T.Vector3(-.568,.989,.015)
 const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.328)
 const up=new T.Vector3(0,1,0).applyQuaternion(tilt),down=up.clone().negate()
 for(const r of [.088,.105,.118])for(let j=0;j<24;j++){
  const a=TAU*(j+.17)/24
  const p=new T.Vector3(r*Math.cos(a),0,r*Math.sin(a)).applyQuaternion(tilt).add(center)
  const outer=new T.Raycaster(p.clone().addScaledVector(up,.065),down,0,.2)
  const inner=new T.Raycaster(p.clone().addScaledVector(up,-.14),up,0,.23)
  const [top,housing]=outer.intersectObjects(frame,true)
  assert(top&&housing&&top.object!==housing.object)
  const foot=inner.intersectObject(top.object,false)[0]
  assert(foot)
  near(foot.point.distanceTo(housing.point),0,2e-7)
  clearance('lockSeat',top.point.distanceTo(foot.point),.018)
  const grip=new T.Raycaster(p.clone().addScaledVector(up,.065),up,0,.05).intersectObjects(frame,true)[0]
  assert(grip)
  clearance('lockGrip',grip.point.distanceTo(top.point),.05)
 }
}
function inspect(turns,div){
 const settings=[turns,div],kit=makeKit(),app=micrometer.build(kit,settings)
 const get=n=>kit.root.getObjectByName(n)
 const shaft=get('spindle'),block=get('gauge-block'),male=get('micrometer-thread'),female=get('fixed-nut')
 const sleeve=get('micrometer-sleeve'),drum=get('micrometer-thimble')
 const length=P*(turns+div/50)
 const frameParts=['弓形尺架','隔热护板','固定测砧','螺杆导套','锁紧旋钮']
 const frame=kit.root.children.filter(o=>frameParts.includes(o.userData.assembly?.name))
 assert.deepEqual(new Set(frame.map(o=>o.userData.assembly.name)),new Set(frameParts))
 const groups=new Set()
 let faces=0
 kit.root.updateMatrixWorld(true)
 kit.root.traverse(o=>{
  if(!o.isMesh)return
  let owner=o
  while(!owner.userData.assembly&&owner.parent)owner=owner.parent
  assert(owner.userData.assembly?.note)
  groups.add(owner.userData.assembly.name)
  const g=o.geometry
  faces+=(g.index?.count??g.attributes.position.count)/3
  assert(g.attributes.position.array.every(Number.isFinite))
 })
 assert.equal(groups.size,length?12:11)
 maxFaces=Math.max(maxFaces,faces)
 near(shaft.position.x,anvil+length)
 near(drum.position.x-sleeve.position.x,length)
 near(shaft.rotation.x,TAU*length/P)
 near(get('aligned-division').getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion()),0)
 assert.equal(kit.controls.size,10)
 for(const [mark,{index,value}] of kit.controls){
  assert.equal(index,1)
  const p=mark.getWorldPosition(new T.Vector3())
  near(p.y-axis,-.476*Math.sin(TAU*(div-value)/50))
  near(p.z,.476*Math.cos(TAU*(div-value)/50))
 }
 // The fixed index, every numeral and both rows of ticks must clear the
 // moving edge even if the last graduation is at the carry boundary.
 let radius=0
 const p=new T.Vector3()
 sleeve.traverse(o=>{
  if(!o.isMesh)return
  const a=o.geometry.attributes.position
  for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
   const r=Math.hypot(p.z,p.y-axis)
   if(o.material.map){
    near(r,.273)
    assert(p.x<drum.position.x)
   }
   radius=Math.max(radius,r)
  }
 })
 const throat=new T.Vector3(drum.position.x+.012,axis,0)
 // Avoid the duplicated vertex seam of a revolved surface at azimuth zero.
 const radial=new T.Vector3(0,.013,1).normalize()
 const inner=ray([drum],throat,radial)
 clearance('scale',inner-radius,.005)
 // No frame material is allowed to cross the shaft passage, including
 // the narrow guide at the maximum opening.
 for(let i=0;i<16;i++){
  const a=TAU*i/16
  const path=new T.Vector3(-.88,axis+.155*Math.sin(a),.155*Math.cos(a))
  assert.equal(ray(frame,path,xdir,.77),Infinity)
 }
 const guide=ray(frame,new T.Vector3(-.824,axis,0),radial)
 clearance('bearing',guide-.151,.01)
 if((div===0&&(turns===0||turns===6))||(div===49&&(turns===5||turns===8)))inspectLock(frame)
 const tip=new T.Vector3(anvil+length+.027,axis+.18,0)
 clearance('shoulder',ray(frame,tip,xdir),.024)
 const from=new T.Vector3(-2.37,axis,0)
 near(from.x-ray(frame,from,xdir.clone().negate()),anvil)
 const box=new T.Box3().setFromObject(shaft,true)
 near(box.min.x,anvil+length)
 for(const sign of [-1,1])for(const x of [-2.481,-.931]){
  const hit=ray(frame,new T.Vector3(x,-1.156,sign*.5),new T.Vector3(0,0,-sign))
  near(.5-hit,.3465)
 }
 // Sweep real triangle intersections at multiple angles across the back
 // half of the nut. The same axial phases must mesh after translation.
 app.setView(3)
 const angles=div%5===0||div===49?[.27,.367,.5,.642,.73]:[.371,.5]
 for(const angle of angles){
  const direction=new T.Vector3(0,-Math.sin(angle*TAU),Math.cos(angle*TAU))
  for(let j=0;j<=20;j++){
   const station=new T.Vector3(female.position.x+P*(1+angle+j/20),axis,0)
   const nut=ray([female],station,direction)
   const far=station.clone().addScaledVector(direction,.253)
   const screw=.253-ray([male],far,direction.clone().negate())
   clearance('thread',nut-screw,.006)
   if(j===0||j===20){near(screw,.217,.001);near(nut,.225,.001)}
   if(j===10){near(screw,.149,.001);near(nut,.165,.001)}
   probes++
  }
 }
 const engage=Math.PI/1.625
 for(const index of [0,1,2,3,0]){
  app.setView(index)
  for(const t of [0,.365,engage,2*engage,.365,0]){
   app.update(t)
   kit.root.updateMatrixWorld(true)
   assert.equal(sleeve.visible,index!==3)
   assert.equal(drum.visible,index!==3)
   assert.equal(male.visible,index===3)
   assert.equal(female.visible,index===3)
   assert.equal(block.visible,length>0)
   near(block.position.z,index<2?.386*(1+Math.cos(1.625*t)):0)
   if(length){
    const slab=new T.Box3().setFromObject(block.children[0],true)
    near(slab.min.x,anvil)
    near(slab.max.x,box.min.x)
    near(slab.getCenter(p).z,block.position.z)
    if(t===engage)assert(slab.min.z<-.154&&slab.max.z>.154)
   }
   frames++
  }
 }
 dispose(kit.root)
 builds++
}
const restore=geometryCanvas()
try{
 for(let t=0;t<=8;t++)for(let d=0;d<50;d++){
  const [gap,major,minor]=micrometer.measure([t,d]).map(m=>m.value)
  near(gap,.5*t+.01*d)
  near(gap,major+minor)
  if(t===5||[0,1,25,49].includes(d))inspect(t,d)
 }
}finally{restore()}
console.log('instrument-micrometer', {builds,frames,probes,maxFaces,margins})
