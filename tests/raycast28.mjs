// Compare the complete hit list with Three's recursive picker. Count
// narrow-phase calls independently of machine speed or renderer timing.
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {Museum,modes,visibleLineage} from '../src/museum.js'
import {exhibits,getExhibit} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'

function viewer(){
 const ray=new T.Raycaster()
 ray.layers.enable(1)
 return Object.assign(Object.create(Museum.prototype),{
  camera:new T.PerspectiveCamera(30,1.5,.04,98),dimensions:[960,640],ray,
  distance:16,scene:new T.Scene(),lab:true,focus:new T.Vector3(),
  plane:{position:new T.Vector3()},draw(){}
 })
}
function reference({camera,ray,k},x,y){
 ray.setFromCamera({x:x*2-1,y:1-2*y},camera)
 return ray.intersectObjects(k.root.children,true).filter(i=>visibleLineage(i.object)&&!i.object.isSprite)
}
function compare(baseline,actual){
 assert.equal(actual.length,baseline.length)
 actual.forEach((hit,i)=>{
  const ref=baseline[i]
  assert(hit.object===ref.object,'hit identity or ordering changed')
  for(const key of ['distance','instanceId','faceIndex','index'])assert.equal(hit[key],ref[key],key)
  assert.deepEqual(hit.point.toArray(),ref.point.toArray())
 })
}
function custom(){
 const view=viewer(),root=new T.Group(),container=new T.Group()
 container.add(root)
 view.k={root}
 view.camera.position.z=4
 view.camera.updateMatrixWorld(true)
 const mesh=()=>new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial())
 const hidden=new T.Group(),gate=new T.Group(),masked=new T.Group(),forward=new T.Group()
 const child=mesh(),proxy=mesh(),peer=mesh(),miss=mesh()
 hidden.add(child);hidden.visible=false
 gate.add(miss);gate.raycast=()=>false
 masked.layers.set(2);masked.raycast=()=>false
 proxy.layers.set(1);proxy.material.visible=false
 masked.add(proxy)
 forward.raycast=(ray,hits)=>child.raycast(ray,hits)
 root.add(hidden,gate,masked,peer,forward,new T.Sprite())
 container.updateMatrixWorld(true)
 const previous=view.hit(.5,.5)
 compare(reference(view,.5,.5),previous)
 assert.equal(previous.length,4)
 assert(previous[0].object===proxy&&previous.at(-1).object===peer)
 view.ray.layers.disable(1)
 hidden.visible=true
 compare(reference(view,.5,.5),view.hit(.5,.5))
 container.visible=false
 assert.equal(view.hit(.5,.5).length,0)
 assert.equal(previous.length,4)
 dispose(root)
}

const probes=Array.from({length:20},(_,i)=>[.22+.14*(i%5),.25+.145*(i%4)])
const rows=[]
function sample(view,row){
 const wrappers=[]
 let calls=0
 view.k.root.traverse(node=>{
  if(!node.isMesh&&!node.isLine&&!node.isPoints)return
  const cast=node.raycast
  node.raycast=function(ray,hits){calls++;return cast.call(this,ray,hits)}
  wrappers.push(()=>{node.raycast=cast})
 })
 try{
  for(const [x,y] of probes){
   calls=0
   const before=reference(view,x,y)
   row.oldCalls+=calls
   calls=0
   const after=view.hit(x,y)
   row.newCalls+=calls
   compare(before,after)
   row.hits+=after.length
   row.instances+=after.filter(o=>o.instanceId!==undefined).length
  }
 }finally{for(const restore of wrappers)restore()}
 const queries=[(x,y)=>reference(view,x,y),(x,y)=>view.hit(x,y)]
 // Alternate first position to reduce warm-cache bias. Timings are
 // descriptive; correctness and the reduced work count are the gates.
 for(const order of [[0,1],[1,0]])for(const i of order){
  const start=performance.now()
  for(const p of probes)queries[i](...p)
  row[i?'newMs':'oldMs']+=performance.now()-start
 }
}
const restore=geometryCanvas()
try{
 custom()
 for(const e of exhibits){
  const view=viewer(),row={id:e.id,hits:0,instances:0,oldCalls:0,newCalls:0,oldMs:0,newMs:0}
  view.load(await getExhibit(e),'cut')
  try{
   for(const [i,mode] of modes.entries()){
    view.setMode(mode)
    view.update(e.start+.31*i,i===1?.43:0)
    view.k.flush?.()
    view.k.root.updateMatrixWorld(true)
    view.aim()
    sample(view,row)
   }
   assert(row.hits>0&&row.newCalls<=row.oldCalls,e.id)
   rows.push(row)
  }finally{dispose(view.k.root)}
 }
}finally{restore()}
const sum=key=>rows.reduce((n,row)=>n+row[key],0)
assert(sum('newCalls')<sum('oldCalls')&&sum('instances')>0)
console.table(rows.map(r=>({...r,oldMs:r.oldMs.toFixed(1),newMs:r.newMs.toFixed(1)})))
console.log({rays:rows.length*modes.length*probes.length,hits:sum('hits'),instances:sum('instances'),
 oldCalls:sum('oldCalls'),newCalls:sum('newCalls'),oldMs:sum('oldMs'),newMs:sum('newMs')})
