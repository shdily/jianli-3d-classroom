import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {buildDrone} from '../src/aerial-models.js'
import {enumerate} from '../src/parts.js'

const k=makeKit(),drone=buildDrone(k,[1,0],0,true)
const V=T.Vector3,near=(a,b,e=2e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new V()),box=o=>new T.Box3().setFromObject(o,true)
function pose(time,spread,mode='shell'){
 drone.setMode(mode);drone.split(spread);drone.advanceAt(time)
 k.root.updateMatrixWorld(true)
 const state=[]
 k.root.traverse(o=>{
  assert(o.matrixWorld.elements.every(Number.isFinite))
  state.push(...o.matrixWorld.elements,o.visible)
 })
 return state
}
const start=pose(0,0)
const pieces=enumerate(k.root).list
const all=name=>pieces.filter(p=>p.name===name).map(p=>p.node),first=name=>all(name)[0]
const ledger=readFileSync(new URL('../docs/零件核对表.csv',import.meta.url),'utf8')
 .split(/\r?\n/).filter(s=>s.startsWith('"drone",')).map(s=>s.split('","').slice(3,5))
assert.equal(pieces.length,113)
assert.deepEqual(pieces.map(p=>[p.code,p.name]),ledger)
let triangles=0
k.root.traverseVisible(o=>{
 if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
})
assert(triangles<170000)

// Each of the 48 coil faces must sit on its own flat of the stator.
let coils=0
for(const stator of all('电机固定部分')){
 const w=stator.children.find(o=>o.isInstancedMesh)
 assert.equal(w.count,12)
 const m=new T.Matrix4(),p=new V(),vertices=w.geometry.attributes.position
 for(let j=0;j<w.count;j++){
  w.getMatrixAt(j,m)
  const axis=new V(1,0,0).transformDirection(m)
  let inner=Infinity
  for(let i=0;i<vertices.count;i++)
   inner=Math.min(inner,p.fromBufferAttribute(vertices,i).applyMatrix4(m).dot(axis))
  near(inner,.1375)
  const direction=axis.clone().transformDirection(stator.matrixWorld).negate()
  for(const offset of [-.015,0,.015]){
   const origin=new V(-.012,0,offset).applyMatrix4(m)
   const radius=origin.dot(axis)
   const ray=new T.Raycaster(stator.localToWorld(origin),direction)
   const seat=ray.intersectObject(stator,true).find(h=>h.object!==w)
   near(radius-seat.distance,inner)
  }
  coils++
 }
}
assert.equal(coils,48)

// Sample annular foot rims instead of the empty screw bore.
const pcb=first('电子模块基板'),packs=all('能源模块')
function postClearances(spread){
 for(const s of [-1,1])for(const z of [-.491,.491]){
  const at=pcb.localToWorld(new V(s*.314+.029,0,z))
  const up=new T.Raycaster(at.clone().setY(-1),new V(0,1,0))
  const down=new T.Raycaster(at.clone().setY(1),new V(0,-1,0))
  const gap=up.intersectObject(pcb,true)[0].point.y-down.intersectObjects(packs,true)[0].point.y
  if(!spread)near(gap,0)
  else assert(gap>=.28*spread-.021&&gap<=.28*spread+2e-6)
 }
}

const tube=first('镜筒'),head=first('成像单元外壳'),optic=first('镜头光学件'),eye=tube.parent
let sightlines=0
function opticalAxis(t){
 near(eye.rotation.x,-.093+.117*Math.sin(.917*t))
 for(let i=0;i<=16;i++){
  // Avoid launching a ray exactly along the lathe's longitudinal seam.
  const a=Math.PI*i/8+.023,r=i?.16:.0001
  const origin=eye.localToWorld(new V(r*Math.cos(a),r*Math.sin(a),1))
  const ray=new T.Raycaster(origin,new V(0,0,-1).transformDirection(eye.matrixWorld))
  assert.equal(ray.intersectObject(tube,true).length,0)
  const depth=1-ray.intersectObject(optic,true)[0].distance
  if(i===0)near(depth,.438,1e-5)
  assert(depth>.38&&depth<.44)
  assert(ray.intersectObject(head,true)[0].distance>1)
  sightlines++
 }
}

const legs=all('着陆支柱'),skis=all('着陆滑橇'),hull=first('机身下壳')
function runnerFit(shoe,leg,z){
 const pipe=shoe.children.find(o=>o.geometry.type==='TubeGeometry')
 const {path,radialSegments:n,tubularSegments:m}=pipe.geometry.parameters
 // Probe near the middle of each bore facet and at both clamp edges.
 // Testing circumradii alone misses gaps between polygons of different pitch.
 for(const dz of [-.078,0,.078])for(let j=0;j<24;j++){
  const a=(j+.5)*Math.PI/12
  const center=shoe.localToWorld(new V(0,0,z+dz))
  const u=new V(Math.cos(a),Math.sin(a),0).transformDirection(shoe.matrixWorld)
  const bore=new T.Raycaster(center,u,0,.055).intersectObject(leg,true)[0]
  const skin=new T.Raycaster(center.clone().addScaledVector(u,.07),u.clone().negate(),0,.04).intersectObject(pipe)[0]
  assert(bore&&skin)
  near(bore.distance+skin.distance,.07)
 }
 const end=Number(z>0),origin=pipe.localToWorld(path.getPoint(end))
 const axis=pipe.geometry.tangents[end*m].clone().transformDirection(pipe.matrixWorld)
 if(!end)axis.negate()
 // The rounded plug must cover the opening and share the full rim,
 // even when the landing gear detaches from the fuselage.
 for(const x of [-.036,-.017,.005,.017,.036]){
  const start=origin.clone().addScaledVector(axis,.12).add(new V(x,0,0))
  const hit=new T.Raycaster(start,axis.clone().negate(),0,.12).intersectObject(shoe,true)[0]
  assert(hit&&hit.distance>.10&&hit.distance<.115,'滑橇端口没有封闭')
 }
 const p=new V(),q=new V()
 for(let j=0;j<n;j++){
  p.fromBufferAttribute(pipe.geometry.attributes.position,end*m*(n+1)+j).applyMatrix4(pipe.matrixWorld)
  assert(shoe.children.some(o=>{
   if(o===pipe)return false
   const pos=o.geometry.attributes.position
   for(let i=0;i<pos.count;i++)if(q.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).distanceToSquared(p)<1e-12)return true
   return false
  }),'滑橇管端与封头轮廓不匹配')
 }
}
function landingGear(spread){
 for(const [i,leg] of legs.entries()){
  const shoe=skis[Math.floor(i/2)],z=i%2?.704:-.704
  runnerFit(shoe,leg,z)
  const seat=shoe.localToWorld(new V(0,0,z))
  near(box(leg).min.y,seat.y-.067)
  near(box(shoe).min.y,seat.y-.094)
  // Probe around the flange as well as the axis. The inboard edge of
  // the rear sockets must not collide with the removable belly plate.
  const top=box(leg).max.y
  for(let j=0;j<20;j++){
   const a=j*Math.PI/10
   const probe=new V(Math.sign(seat.x)*.547+.086*Math.cos(a),-1,z*.716-.098+.086*Math.sin(a))
   const lug=new T.Raycaster(probe,new V(0,1,0)).intersectObject(hull,true)[0]
   probe.z-=.069*spread
   const contact=new T.Raycaster(probe.setY(0),new V(0,-1,0)).intersectObject(leg,true)[0]
   near(contact.point.y,top)
   near(lug.point.y-top,(.386-.095)*spread)
  }
  // The runner is straight and coaxial with both ends of the clamp.
  const path=shoe.children.find(o=>o.geometry.type==='TubeGeometry').geometry.attributes.position
  let samples=0
  for(let j=0;j<path.count;j++)if(Math.abs(path.getZ(j)-z)<.096){
   near(Math.hypot(path.getX(j),path.getY(j)),.048)
   samples++
  }
  assert(samples>=18)
  for(let j=0;j<16;j++){
   const a=j*Math.PI/8
   const through=r=>new T.Raycaster(seat.clone().add(new V(r*Math.cos(a),r*Math.sin(a),.105)),
    new V(0,0,-1),0,.21).intersectObject(leg,true)
   assert.equal(through(.047).length,0)
   assert(through(.049).length>0)
  }
 }
}
// Check each removable guard against the fixed motor in its own radial frame.
const feet=all('电机支座'),rings=all('旋翼防护外环'),stays=all('防护环支条')
assert.equal(stays.length,16)
const mounts=stays.map((stay,i)=>{
 const corner=Math.floor(i/4),foot=feet[corner],ring=rings[corner],p=world(foot)
 const a=Math.atan2(p.z,-p.x)+Math.PI/2*(i%4+.5)
 return {foot,ring,stay,a}
})
function guardJoints(spread){
 for(const {foot,ring,stay,a} of mounts){
  const base=world(foot),center=world(ring)
  const point=(angle,r,t)=>new V(r*Math.cos(angle)+t*Math.sin(angle),0,
   -r*Math.sin(angle)+t*Math.cos(angle)).add(center)
  const surface=(node,p,dy)=>{
   const ray=new T.Raycaster(p.clone().setY(p.y-dy*.5),new V(0,dy,0))
   const hit=ray.intersectObject(node,true)[0]
   assert(hit)
   return hit.point.y
  }
  // The outer shoe remains flush with the narrow flat of the guard at
  // both ends and in the middle, including when lifted off the motor.
  for(const t of [-.055,0,.055])for(const r of [1.009,1.017]){
   const at=point(a+.182,r,t),underside=surface(ring,at,1)
   near(underside,center.y+.131)
   near(surface(stay,at,-1),underside)
  }
  const bounds=box(stay)
  near(bounds.max.y,center.y+.131)
  for(const t of [-.034,.034]){
   const at=point(a,.306,t),lug=surface(foot,at,-1),ferrule=surface(stay,at,1)
   near(lug,base.y-.113)
   near(ferrule,bounds.min.y)
   near(ferrule-lug,.162*spread)
  }
  // A lower bound on the projection of every triangle clears the
  // motor's outer bead even between the sampled disassembly positions.
  const axis=new V(Math.cos(a),0,-Math.sin(a)),p=new V()
  stay.traverse(o=>{
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).sub(center)
    assert(p.dot(axis)>.2629)
    if(p.y>.125)assert(Math.hypot(p.x,p.z)<1.021)
   }
  })
 }
}
for(const [t,spread,mode] of [[0,0,'cut'],[Math.PI/(2*.917),.25,'flow'],[3*Math.PI/(2*.917),.5,'shell'],
 [4.25,.75,'cut'],[5.8,1,'flow']]){
 pose(t,spread,mode)
 postClearances(spread);opticalAxis(t);landingGear(spread)
 guardJoints(spread)
}
assert.deepEqual(pose(0,0),start)
console.log('drone', {parts:pieces.length,triangles,coils,sightlines,clamps:legs.length})
dispose(k.root)
