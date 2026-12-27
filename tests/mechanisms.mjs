import assert from 'node:assert/strict'
import * as T from 'three'
import {resolvePart} from '../src/part-route.js'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'
import {Workbench,bounds} from '../src/parts.js'
import {strokeAt} from '../src/motor.js'
import {orbitalCampus} from '../src/orbital-models.js'
import {makeKit} from '../src/primitives.js'

const pi=Math.PI,v=(x,y,z)=>new T.Vector3(x,y,z)
const near=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const center=p=>bounds(p).getCenter(new T.Vector3())
const restore=geometryCanvas()
const groups=[]
let hardware=0,parts=0,angleChecks=0,meshChecks=0
function motor(engine,k){
 const {drive,power,head}=engine
 const offsets=[0,3,1,2],origin=-1.097,length=1.043,throwR=.431
 assert.equal(drive.cycles.length,4)
 assert.equal(head.fittings.length,16)
 assert.equal(head.keepers.length,16)
 for(let halfDegree=0;halfDegree<=1440;halfDegree++){
  const theta=halfDegree*pi/360
  engine.driveAt(theta)
  near(drive.shaft.rotation.x,theta);near(power.rear.rotation.x,theta)
  for(const cam of head.cams)near(cam.rotation.x,theta/2)
  for(const [i,[wheel,ratio]] of power.spin.entries()){
   near(wheel.rotation.x,ratio*theta)
   if(i===0||i===1||i===3){
    near(ratio,i===3?1:.5)
    assert.equal(wheel.children.find(o=>o.isInstancedMesh).count,i===3?16:32)
   }
  }
  // Derive endpoints from the mesh transform hierarchy, independently of
  // pistonState. Position, radius, rod length and pin axis must all agree.
  for(const [i,{rod,piston,pair,gas}] of drive.cycles.entries()){
   const x=(i-1.5)*1.019
   const angle=theta-offsets[i]*pi
   const a=v(0,throwR,0).applyQuaternion(pair.quaternion).add(pair.position)
    .applyQuaternion(drive.shaft.quaternion).add(drive.shaft.position)
   const b=v(0,length,0).applyQuaternion(rod.quaternion).add(rod.position)
   near(a.distanceTo(rod.position),0)
   near(piston.position.distanceTo(b),0)
   near(b.distanceTo(a),length)
   near(piston.position.z,0);near(piston.position.x,x)
   near(Math.hypot(a.y-origin,a.z),throwR)
   if(halfDegree%360===0)near(piston.position.y,origin+length+throwR*Math.cos(angle))
   near(gas.position.y-gas.scale.y,piston.position.y+.2795)
   const stroke=strokeAt(theta,i+1).stroke
   assert.equal(gas.children.find(o=>o.isSprite).visible,stroke===2)
   angleChecks++
  }
  for(const [j,f] of head.fittings.entries()){
   const lift=-f.g.position.y
   const phase=((halfDegree-360*offsets[f.cylinder-1])%1440+1440)%1440
   const active=f.intake?phase>0&&phase<360:phase>1080&&phase<1440
   assert.equal(lift>1e-12,active)
   assert(lift>=0&&lift<=.081000001)
   near(head.keepers[j].scale.y+lift,.215)
   // The bottom of the valve head cannot pass through the piston crown.
   assert(.72-lift>drive.cycles[f.cylinder-1].piston.position.y+.2795)
  }
 }
 for(const mode of ['cut','flow','shell']){
  engine.setMode(mode)
  for(const spread of [0,.24,1]){
   engine.split(spread);engine.driveAt(1.22+spread);k.flush()
   const sources=[],copies=[]
   const key=(o,m)=>o.geometry.uuid+o.material.uuid+' '+m.elements.map(v=>Math.round(v*10000)).join(',')
   k.root.traverseVisible(o=>{
    if(o.userData.batchSource)sources.push(key(o,o.matrixWorld))
    if(o.name==='画面合批')for(let i=0;i<o.count;i++){
     const q=new T.Matrix4();o.getMatrixAt(i,q)
     copies.push(key(o,q.premultiply(o.matrixWorld)))
    }
   })
   assert(sources.length>30)
   assert.equal(copies.length,sources.length)
   // Float32 instance buffers can round the last decimal in either direction.
   const simplify=key=>key.split(' ')[0]
   assert.deepEqual(copies.map(simplify).sort(),sources.map(simplify).sort())
   const sorted=a=>a.sort((x,y)=>x.split(' ')[0].localeCompare(y.split(' ')[0]))
   sorted(sources);sorted(copies)
   for(const [i,key] of sources.entries()){
    const src=key.split(' ')[1].split(',').map(Number)
    const out=copies[i].split(' ')[1].split(',').map(Number)
    src.forEach((x,j)=>near(x,out[j],1.1));meshChecks++
   }
  }
 }
 engine.setMode('cut');engine.split(0);engine.driveAt(.91);k.flush()
}
function turbine(engine,list){
 const blades=list.filter(p=>p.name==='大风扇叶片')
 assert.equal(blades.length,22)
 assert.equal(new Set(blades.map(p=>p.index)).size,22)
 for(let j=0;j<80;j++){
  engine.advanceAt(j/8)
  near(engine.low.rotation.x,engine.lowTurbine.rotation.x)
  near(engine.high.rotation.x,engine.highTurbine.rotation.x)
  near(engine.low.rotation.x,engine.lowComp.rotation.x)
  if(j)assert(Math.abs(engine.high.rotation.x)>Math.abs(engine.low.rotation.x))
 }
}
try{
 for(const e of exhibits)for(const full of e.id==='turbofan'?[false,true]:[false]){
  const s=await inspectScene(e,full?'shell':e.alt||'cut')
  const {engine,k,list}=s
  if(e.id==='piston')motor(engine,k)
  if(e.id==='turbofan')turbine(engine,list)
  const table=new Workbench(s)
  assert.equal(list.length,table.list.length)
  for(const part of table.list){
   assert.equal(resolvePart(table.list,decodeURIComponent(encodeURIComponent(part.code))),part)
   const anchor=center(part)
   assert(Number.isFinite(anchor.length()),part.name)
   // Direct pick, isolate, translate in the parent frame, restore without drift.
   const picked=table.find([{object:part.node,instanceId:part.index>=0?part.index:undefined}])
   assert.equal(picked?.key,part.key)
   table.choose(part,true)
   assert.equal(k.root.visible,false)
   assert(table.overlay.copy.visible&&table.overlay.copy.layers.isEnabled(0))
   table.choose(part,false);table.moves.set(part,.812)
   table.apply()
   const shift=center(part).distanceTo(anchor)
   assert(shift>.01&&Number.isFinite(shift),part.name)
   assert(table.path.visible,part.name)
   table.restore();table.moves.clear()
   near(center(part).distanceTo(anchor),0,2e-6)
   if(!full&&part.kind!=='piece')hardware++
   parts++
  }
  groups.push([e.id,full?'shell':'default',list.length])
  table.clear();dispose(k.root)
 }
 for(const rpm of [1,1.5,2,2.5,3,3.5,4])for(let r=60;r<=140;r+=10){
  const k=makeKit(),space=orbitalCampus(k,[r,rpm],3)
  space.advanceAt(60/rpm);near(space.low.rotation.z-.048,pi*2)
  near(space.actual.acceleration,(pi*rpm/30)**2*r);dispose(k.root)
 }
 console.log('三维机构几何复核通过',{groups,hardware,angleChecks,meshChecks,parts})
}finally{restore()}
