import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {lab} from '../src/free/rheostat.js'
import {dispose} from '../src/primitives.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<5e-7,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const cast=(o,p,d)=>new Raycaster(new Vector3(...p),new Vector3(...d)).intersectObject(o,true)[0]
const front=[0,0,1],rear=[0,0,-1]
const restore=geometryCanvas()
let gap=Infinity,contacts=0
try{
 for(let i=0;i<5;i++){
  const {root,stops}=lab.create([1,0,i,1,1,1])
  root.updateMatrixWorld(true)
  const get=name=>root.getObjectByName(name),x=stops[i].x
  const shoe=box(get('电刷')),arm=get('刷臂'),sleeve=box(get('滑套'))
  near(shoe.max.y,box(arm).min.y)
  near(box(arm).max.y,sleeve.min.y)
  near(cast(get('电刷'),[x,0,.15],[0,1,0]).point.y,shoe.min.y)
  // Verify the open slot and the two metal webs on the actual moving arm.
  const y=shoe.max.y+.1
  assert.equal(cast(arm,[x,y,1],rear),undefined)
  for(const sign of [-1,1]){
   near(cast(arm,[x+sign*.04,y,1],rear).point.z,.189)
   near(cast(arm,[x+sign*.04,y,-1],front).point.z,.111)
   const rod=get('上导杆')
   const seat=cast(rod,[sign*2.70,1.33,1],rear)
   assert.ok(seat.point.z>box(get('金属杆')).max.z)
   const bounds=box(seat.object)
   near(bounds.max.x,box(get('铜座D')).min.x)
   near(bounds.min.x,box(get('铜座C')).max.x)
   const verts=seat.object.geometry.attributes.position
   for(let j=0;j<verts.count;j++){
    const p=seat.object.localToWorld(new Vector3().fromBufferAttribute(verts,j))
    if(Math.sign(p.x)!==sign)continue
    gap=Math.min(gap,sign*(p.x-(sign<0?sleeve.min.x:sleeve.max.x)))
   }
   const journal=cast(get('变阻器'),[sign*2.75,.42,1],rear)
   near(journal.point.z,.15+.205)
  }
  if(!i)for(const n of 'ABCD'){
   const lug=get('接线柱'+n),pad=get('铜座'+n),cap=get('端帽'+n)
   const {x,y}=lug.position
   const washer=lug.children.find(o=>o.geometry?.type==='CylinderGeometry')
   const verts=washer.geometry.attributes.position
   near(box(washer).max.z,box(cap).min.z)
   for(let j=0;j<verts.count;j++){
    const p=washer.localToWorld(new Vector3().fromBufferAttribute(verts,j))
    if(p.z>.471||Math.hypot(p.x-x,p.y-y)<.1)continue
    near(cast(pad,[p.x,p.y,1],rear).point.z,p.z)
    contacts++
   }
   // The terminal axis passes through a fastener on the reverse side.
   near(cast(root,[x,y,-1],front).point.z,-.981)
  }
  dispose(root)
 }
}finally{restore()}
assert.ok(contacts>=4*48)
near(gap,.139)
console.log('滑动变阻器 5 档，端座与滑套最小净空 '+gap.toFixed(3)+'，垫圈边缘贴合 '+contacts+' 点')
