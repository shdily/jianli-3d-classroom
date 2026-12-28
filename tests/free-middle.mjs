import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/middle.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const numeric=reading=>reading.startsWith('—')?null:parseFloat(reading)
const read=values=>lab.solve(values).readings.map(([,value])=>numeric(value))
const series=[2,2,2,2,0],parallel=[2,2,1,2,2],bypass=[2,2,2,2,1]
const short=[2,2,1,2,1],open=[3,1,2,4,3],twoWires=[2,2,2,1,1]
assert.deepEqual(read(series),[.15,.15,0,.45])
assert.deepEqual(read(parallel),[.6,.3,.3,1.8])
assert.deepEqual(read(bypass),[.3,0,.3,.9])
assert.deepEqual(read(short),[0,0,0,0])
assert.deepEqual(read(twoWires),[.3,null,null,.9])
assert.match(lab.solve(bypass).headline,/支路 A 被短接/)
assert.match(lab.solve(short).headline,/电源短路/)
assert.match(lab.solve([2,1,1,2,1]).detail,/闭合会使电源短路/)
assert.match(lab.solve([2,2,2,0,0]).detail,/3 V/)

// Independently solve at the junction using current balance. Compare all
// readings at the precision shown to the student, including unpowered cases.
const resistance=[Infinity,0,10,20,10,20]
let combinations=0
function verify(values){
 const [cells,key,main,a,b]=values
 const {headline,detail,readings}=lab.solve(values)
 assert(headline&&detail)
 assert(!/NaN|Infinity|undefined/.test(JSON.stringify(readings)+headline+detail))
 const [total,aCurrent,bCurrent,power]=readings.map(([,value])=>numeric(value))
 const u=1.5*cells,r=resistance[main]
 const shorted=main===1&&(a===1||b===1)
 const off=!cells||key!==2||!main||(!a&&!b)||shorted
 if(off){
  assert.deepEqual([total,aCurrent,bCurrent,power],[0,0,0,0])
  return
 }
 if(a===1&&b===1){
  assert.equal(aCurrent,null)
  assert.equal(bCurrent,null)
  near(total,u/r)
  near(power,u*u/r)
  return
 }
 const v=r===0?u:u/(1+r/resistance[a]+r/resistance[b])
 const iA=a===1?u/r:v/resistance[a],iB=b===1?u/r:v/resistance[b]
 near(aCurrent,iA,.000501)
 near(bCurrent,iB,.000501)
 near(total,iA+iB,.000501)
 near(power,(iA+iB)**2*r+v*(iA+iB),.000501)
}
function enumerate(values){
 if(values.length===lab.slots.length){
  verify(values)
  combinations++
 }else for(const part of lab.slots[values.length].options.keys())enumerate([...values,part])
}
enumerate([])
assert.equal(combinations,2592)

const camera=new T.PerspectiveCamera(30,1.6,.1,60)
camera.position.set(5,4,11)
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
const powers=new Map()
// The mounting disc is parallel to the panel but the screw shell is
// inclined. Test the annular seats on both sides in their own frames.
function checkLampMount(slot,bulb){
 const socket=bulb.parent
 const disc=slot.children.find(o=>o.geometry?.parameters?.radiusTop===.284)
 const shoulder=socket.children.find(o=>o.geometry?.parameters?.radiusTop===.191)
 const shell=socket.children.find(o=>o.geometry?.parameters?.radiusTop===.182)
 const p=new T.Vector3(),pos=shoulder.geometry.attributes.position
 const top=disc.position.z+disc.geometry.parameters.height/2
 const bottom=shell.position.y-shell.geometry.parameters.height/2
 for(let i=0;i<pos.count;i++){
  p.fromBufferAttribute(pos,i).applyMatrix4(shoulder.matrix)
  assert(p.y<=bottom+1e-6)
  assert(p.applyMatrix4(socket.matrix).z>=top-1e-6)
 }
 const direction=new T.Vector3(0,0,1).transformDirection(slot.matrixWorld)
 const axis=new T.Vector3(0,1,0).transformDirection(socket.matrixWorld)
 const seat=(node,point,normal)=>{
  const ray=new T.Raycaster(point.clone().add(normal),normal.clone().negate())
  near(ray.intersectObject(node)[0]?.distance,1,1e-6)
 }
 for(let j=0;j<32;j++){
  const a=2*Math.PI*(j+.213)/32,x=Math.sin(a),z=Math.cos(a)
  const base=slot.localToWorld(new T.Vector3(.24*x,disc.position.y-.24*z,top))
  const rim=socket.localToWorld(new T.Vector3(.188*x,bottom,.188*z))
  seat(disc,base,direction)
  seat(shoulder,base,direction.clone().negate())
  seat(shoulder,rim,axis)
  seat(shell,rim,axis.clone().negate())
 }
}
const cases=[...lab.presets.map(p=>p.values),open,short,twoWires,[1,2,5,4,5],[3,2,1,2,2]]
for(const values of cases){
 const {root,update}=lab.create(values)
 const [total,ia,ib]=read(values)
 root.updateMatrixWorld(true)
 const slots=[],pins=[],dots=[],wires=[]
 root.traverse(o=>{
  if(Number.isInteger(o.userData.slot))slots.push(o)
  if(['接线柱','分支接点'].includes(o.name))pins.push(o)
  if(['绝缘导线','跨接导线'].includes(o.name))wires.push(o)
  if(o.name==='电流方向')dots.push(o)
  assert(o.matrixWorld.elements.every(Number.isFinite))
 })
 assert.equal(pins.length,12)
 assert.equal(slots.length,5)
 assert.equal(!!dots.length,!!total)
 const size=new T.Box3().setFromObject(root)
 for(const end of [size.min,size.max]){
  assert(Math.abs(end.x)<4&&Math.abs(end.y)<2.45&&Math.abs(end.z)<2.1)
 }
 // A ray aimed at the middle of each tile must pick the right slot,
 // including when an empty socket is all that remains.
 for(const [id,g] of slots.entries()){
  const target=g.localToWorld(new T.Vector3(0,0,.15)).project(camera)
  assert(Math.abs(target.x)<1&&Math.abs(target.y)<1)
  const ray=new T.Raycaster()
  ray.setFromCamera(target,camera)
  const hit=ray.intersectObjects(slots,true)[0]
  let node=hit.object
  while(node&&node.userData.slot===undefined)node=node.parent
  assert.equal(node.userData.slot,id)
  const bulb=g.getObjectByName('灯泡')
  if(!bulb)continue
  checkLampMount(g,bulb)
  const amps=[total,ia,ib][id-2]
  near(bulb.userData.watts,amps**2*resistance[values[id]],.004)
  powers.set(bulb.userData.watts,bulb.material.emissiveIntensity)
 }
 // Each endpoint sits inside a single post. Each path clears the panel
 // and all unrelated contacts all the way round the curved corners.
 for(const wire of wires){
  const {path,radius}=wire.geometry.parameters
  const contacts=pins.map(post=>wire.worldToLocal(post.getWorldPosition(new T.Vector3())))
  const joined=[]
  for(const t of [0,1]){
   const p=path.getPoint(t)
   const matches=contacts.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)<.134&&Math.abs(q.z-p.z)<.12)
   assert.equal(matches.length,1)
   joined.push(matches[0])
  }
  assert.notEqual(...joined)
  for(let i=0;i<=60;i++){
   const p=path.getPointAt(i/60)
   assert(p.z-radius>.141)
   for(const q of contacts)if(!joined.includes(q))assert(p.distanceTo(q)>.133+radius)
  }
 }
 const pose=t=>{update(t);return dots.flatMap(dot=>dot.position.toArray())}
 const initial=pose(0),running=pose(.37)
 if(total)assert.notDeepEqual(initial,running)
 assert(pose(1e5).every(Number.isFinite))
 assert.deepEqual(pose(.37),running)
 assert.deepEqual(pose(0),initial)
 dispose(root)
}
let last=-1
for(const [power,level] of [...powers.entries()].sort((a,b)=>a[0]-b[0])){
 assert(level>last)
 if(!power)assert.equal(level,0)
 last=level
}
console.log('自由电路通过 · '+combinations+' 种接法 · '+cases.length+' 组实物接线、拾取和动画检查')
