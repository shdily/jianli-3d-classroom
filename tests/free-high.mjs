import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/high.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=1e-6)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' ≠ '+b)
const read=v=>Object.fromEntries(lab.solve(v).readings)
const image=v=>read(v)['推算像位置']
const spot=v=>read(v)['屏面光斑直径']
assert.equal(lab.slots.length,7)
assert.equal(lab.solve([0,0,6,3,4,5,6]).headline,'等待光源')
assert.equal(image([1,0,0,4,0,0,6]),'60 cm')
assert.equal(spot([1,0,0,4,0,0,6]),'0 cm')
assert.equal(spot([1,0,0,4,0,6,0]),'1.1 cm')
assert.equal(image([1,3,0,0,0,0,6]),'无穷远')
assert.equal(image([1,3,0,0,3,6,0]),'50 cm')
assert.equal(image([1,4,0,0,0,0,6]),'-20 cm')
assert.equal(image([2,0,0,5,0,6,0]),'20 cm')
assert.match(lab.solve([2,0,0,5,0,6,0]).detail,/超出屏面/)
assert.equal(image([2,3,3,0,0,0,6]),'20 cm') // focus in last lens plane
assert.equal(image([1,0,0,0,0,0,3]),'72 cm') // beyond the bench
assert.equal(spot([1,0,0,0,0,3,6]),'0.72 cm') // 1.8 cm aperture radius
assert.equal(image([1,6,3,0,3,0,6]),'无') // first screen stops the beam
assert.equal(image([1,6,1,0,3,0,6]),'无') // first illuminated screen wins
assert.equal(image([1,0,1,0,3,0,6]),'60 cm')
assert.equal(spot([6,1,0,0,3,0,0]),'—')

// Independent check with the Gaussian lens equation. Include every choice
// of zero to five lenses between the endpoint source and the screen.
let cases=0
const fs={3:10,4:15,5:-10}
for(const source of [1,2])for(let id=0;id<4**5;id++){
 const v=[source,...Array.from({length:5},(_,i)=>[0,3,4,5][(id>>2*i)&3]),6]
 let x=source===1?0:Infinity
 for(let i=1;i<6;i++){
  if(!v[i])continue
  const d=i*10-x
  if(Math.abs(d)<1e-9)continue
  const inv=1/fs[v[i]]-1/d
  x=Math.abs(inv)<1e-9?Infinity:i*10+1/inv
 }
 const observed=image(v)
 if(!id)assert.equal(observed,'无')
 else if(x===Infinity)assert.equal(observed,'无穷远')
 else near(parseFloat(observed),x,.00501)
 assert.equal(lab.solve(v).headline==='光屏上成实像',id>0&&Math.abs(x-60)<1e-9)
 cases++
}

const layout=[
 ...lab.presets.map(p=>p.values),
 [2,1,2,5,3,5,6],[6,6,6,6,6,6,6],[1,1,1,1,1,1,1],
 [2,5,5,5,5,5,5],[1,6,2,3,6,1,6],[1,0,3,0,3,0,6],[1,4,0,0,0,0,6]
]
// Probe each side of the saddle from inside the barrel and from below.
// A flat seat can meet the cylinder at z=0 and leave both flanks unsupported.
function checkSaddle(station,bounds){
 const seat=station.getObjectByName('镜架鞍座')
 const base=bounds(seat),post=bounds(station.getObjectByName('升降杆'))
 near(base.min.y,post.max.y)
 for(const axis of ['x','z']){
  assert.ok(base.min[axis]<post.min[axis]&&base.max[axis]>post.max[axis])
 }
 const centre=post.getCenter(new T.Vector3())
 for(const dx of [-.027,.027])for(const dz of [-.109,-.06,-.018,.018,.06,.109]){
  const point=new T.Vector3(centre.x+dx,base.max.y,centre.z+dz)
  const probe=sign=>{
   const up=new T.Vector3(0,sign,0)
   return new T.Raycaster(point.clone().addScaledVector(up,-.04),up,0,.08)
    .intersectObject(station).find(hit=>(hit.object.material===seat.material)===(sign<0))
  }
  const barrel=probe(1),cheek=probe(-1)
  assert.ok(barrel&&cheek,station.name+' 鞍座未承托两侧')
  near(cheek.point.y,barrel.point.y)
 }
}
for(const values of layout){
 const {root,update}=lab.create(values)
 root.updateMatrixWorld(true)
 const bounds=o=>new T.Box3().setFromObject(o,true)
 const extents=bounds(root)
 assert.ok(extents.min.x>=-4&&extents.max.x<=4)
 assert.ok(extents.min.y>=-2.45&&extents.max.y<=2.45)
 assert.ok(extents.min.z>=-2.1&&extents.max.z<=2.1)
 let previous
 for(const [i,p] of values.entries()){
  const station=root.getObjectByName('station-'+i)
  assert.equal(station.userData.slot,i)
  const box=bounds(station)
  if(previous)assert.ok(previous.max.x<box.min.x)
  previous=box
  if(p)checkSaddle(station,bounds)
  if(![1,2].includes(p))continue
  const rays=root.getObjectByName('rays-'+i)
  const stop=values.findIndex((q,j)=>j>i&&[1,2,6].includes(q))
  const stopX=stop===-1?34*.114:values[stop]===6?(stop-3)*1.14:
   bounds(root.getObjectByName('station-'+stop).getObjectByName('lamp-housing')).min.x
  let end=-Infinity
  rays.traverse(o=>{
   if(o.name!=='ray')return
   const h=o.geometry.parameters.height
   const right=o.localToWorld(new T.Vector3(0,h/2,0))
   const left=o.localToWorld(new T.Vector3(0,-h/2,0))
   assert.ok(right.x>left.x)
   end=Math.max(end,right.x)
   if(Math.abs(stopX-right.x)<1e-6&&stop!==-1){
    const radius={1:.335,2:.59,6:.85}[values[stop]]
    assert.ok(Math.hypot(right.y-.48,right.z)<=radius+1e-6)
   }
  })
  near(end,stopX)
 }
 const pulses=()=>{
  const points=[]
  root.traverse(o=>{
   assert.ok(o.matrixWorld.elements.every(Number.isFinite))
   if(o.name==='pulse')points.push(o.position.toArray())
  })
  return points
 }
 const initial=pulses()
 for(const t of [.2,9.5,1e5,0]){
  update(t)
  root.updateMatrixWorld(true)
  const positions=pulses()
  if(!t)assert.deepEqual(positions,initial)
  else if(positions.length)assert.notDeepEqual(positions,initial)
 }
 dispose(root)
}
console.log('光学导轨通过 '+cases+' 组镜片组合、'+layout.length+' 组三维布局与回放检查。')
