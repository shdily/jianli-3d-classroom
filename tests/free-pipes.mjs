import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/pipes.js'
import {investigations} from '../src/free/pipes-lessons.js'
import {dispose} from '../src/primitives.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const cm=[0,20,25,30,35,40,45,50]
assert.equal(lab.slots.length,7)
for(const slot of lab.slots.slice(0,5))assert.deepEqual(slot.options,cm.map(n=>n?n+' 厘米':'空'))
assert.deepEqual(lab.slots[5].options,['两端开放','底端封闭'])
assert.deepEqual(lab.slots[6].options,['停吹','1 号管','2 号管','3 号管','4 号管','5 号管'])
const valid=v=>assert.ok(v.length===7&&v.every((id,i)=>lab.slots[i].options[id]!==undefined))
for(const {values} of lab.presets)valid(values)
assert.ok(lab.solve(lab.presets[0].values).frequency>0)
assert.equal(investigations.length,8)
assert.equal(new Set(investigations.map(x=>x.id)).size,8)
for(const {a,b,id,expected} of investigations){
 valid(a)
 valid(b)
 assert.match(id,/^p-pipes-/)
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
 for(const values of [a,b]){
  const {frequency,readings}=lab.solve(values)
  assert.ok(frequency>0)
  assert.ok(readings.slice(2).some(([,reading])=>expected.includes(reading)),id+' '+values)
 }
}

// Check that neighbours, order and unoccupied positions never add a tone.
let count=0
for(let n=0;n<8**5;n++){
 const pipes=Array.from({length:5},(_,i)=>(n>>3*i)&7)
 for(let choice=0;choice<=5;choice++){
  const length=choice?cm[pipes[choice-1]]:0
  for(const closed of [0,1]){
   const {frequency,readings}=lab.solve([...pipes,closed,choice])
   const f=length?343/(length*.01)/(closed?4:2):0
   near(frequency,f)
   assert.equal(readings[1][1],length?length+' 厘米':'—')
   assert.equal(readings[2][1],length?length*(closed?4:2)+' 厘米':'—')
   assert.equal(readings[3][1],f?frequency.toFixed(1)+' Hz':'—')
   count++
  }
 }
}

const camera=new T.Vector3(5,4,11)
function pick(root,parent,p){
 const target=parent.localToWorld(new T.Vector3(...p))
 const ray=new T.Raycaster(camera,target.sub(camera).normalize())
 ray.layers.enable(1)
 let hit=ray.intersectObject(root)[0]?.object
 while(hit&&hit.userData.slot===undefined)hit=hit.parent
 return hit?.userData
}
const limits=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
const cases=[...lab.presets.map(p=>p.values),[7,7,7,7,7,1,0],[5,4,3,0,1,0,4]]
for(let id=1;id<cm.length;id++)for(const closed of [0,1]){
 cases.push([id,id,id,id,id,closed,1+(id-1)%5])
}
for(const values of cases){
 const {frequency}=lab.solve(values)
 const {root,update,duration}=lab.create(values)
 root.updateMatrixWorld(true)
 const closed=values[5],choice=values[6]
 const air=root.getObjectByName('air')
 const active=root.getObjectByName('slot-'+(choice-1))
 assert.equal(Boolean(air),Boolean(frequency))
 assert.equal(duration,frequency?Infinity:0)
 let last
 for(let i=0;i<5;i++){
  const slot=root.getObjectByName('slot-'+i)
  const bounds=new T.Box3().setFromObject(slot)
  if(last)assert.ok(last.max.x<bounds.min.x)
  last=bounds
  const L=cm[values[i]]*.07
  assert.deepEqual(pick(root,slot,[0,-3.99,1.019]),{slot:i})
  assert.deepEqual(pick(root,slot,L?[0,-.57,.4]:[0,-.78,-.198]),{slot:i})
  const pipe=slot.getObjectByName('pipe-'+i)
  assert.equal(Boolean(pipe),Boolean(L))
  if(!L)continue
  // Check the actual load path on the rear half, including cutaway pipes.
  // Coincident cylindrical walls alone cannot seat a pipe vertically.
  const support=slot.children.filter(c=>c!==pipe)
  for(const angle of [-Math.PI/4,0,Math.PI/4]){
   const x=.442*Math.sin(angle),z=-.442*Math.cos(angle)
   const ray=(y,dy)=>new T.Raycaster(slot.localToWorld(new T.Vector3(x,y,z)),new T.Vector3(0,dy,0))
   const seat=ray(-.5,-1).intersectObjects(support)[0]
   const shoulder=ray(-.78,1).intersectObject(pipe)[0]
   assert.ok(seat&&shoulder,'管托上方应有能承重的管肩')
   near(shoulder.point.y,seat.point.y)
   near(shoulder.face.normal.y,-1)
   near(seat.face.normal.y,1)
  }
  assert.deepEqual(pick(root,slot,[0,0,0]),{slot:6,value:i+1})
  assert.deepEqual(pick(root,slot,[0,-L+.055,.43]),{slot:5,value:1-closed})
  const foot=slot.getObjectByName('foot-'+i)
  near(foot.position.y,-L)
  assert.equal(Boolean(foot.getObjectByName('stop')),Boolean(closed))
  // Trace a line through the air, away from the central marker rows.
  // Layer 0 contains all visible surfaces, but excludes the tap proxy.
  const start=slot.localToWorld(new T.Vector3(.24,.5,0))
  const ray=new T.Raycaster(start,new T.Vector3(0,-1,0))
  const hit=ray.intersectObject(slot)[0]
  if(closed){
   assert.equal(hit.object.name,'stop')
   near(hit.distance,L+.5)
  }else assert.equal(hit,undefined)
  assert.ok(new T.Box3().setFromObject(foot).min.y>root.position.y-1.96)
 }
 // Over a full slowed cycle the open ends oscillate in opposition,
 // and the stopped tube's amplitude goes to zero at the cap.
 const L=frequency?cm[values[choice-1]]*.07:0
 const n=Math.round(L/.175)
 const period=frequency?400/frequency:1
 if(air)assert.equal(air.children.length,n+1-closed)
 for(const fraction of [0,.125,.25,.375,.5,.625,.75,.875,.999,1,99.5,0]){
  update(period*fraction)
  root.updateMatrixWorld(true)
  assert.ok(limits.containsBox(new T.Box3().setFromObject(root)))
  let prev=Infinity
  for(const [j,row] of (air?.children||[]).entries()){
   const u=j/n
   const mode=closed?Math.sin((1-u)*Math.PI/2):Math.sin((.5-u)*Math.PI)
   near(row.position.y,-u*L+.14*mode*Math.cos(2*Math.PI*fraction))
   assert.ok(prev-row.position.y>2*.043)
   if(closed)assert.ok(row.position.y-.043>-L)
   else assert.ok(1.8+row.position.y-.043>-1.96)
   // Check the actual front view, ignoring the tap-only layer. Both
   // extremes and the midpoint must expose all three dots of every row.
   if(fraction===0||fraction===.25||fraction===.5)for(const x of [-.145,0,.145]){
    const start=row.localToWorld(new T.Vector3(x,0,2))
    const ray=new T.Raycaster(start,new T.Vector3(0,0,-1))
    const hit=ray.intersectObject(active)[0]?.object
    assert.ok(hit?.parent===row,`挡住空气标记 ${values} 第 ${j} 排 x=${x} 周期 ${fraction}`)
   }
   prev=row.position.y
  }
 }
 dispose(root)
}
console.log('自制管乐器通过 '+count+' 种搭配、'+cases.length+' 组管腔与点选、空气振动和 '+investigations.length+' 项对照探究。')
