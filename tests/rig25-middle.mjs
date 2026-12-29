import assert from 'node:assert/strict'
import * as T from 'three'
import {lab as middle} from '../src/free/middle.js'
import {lab as rheostat} from '../src/free/rheostat.js'
import {dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const V=(...p)=>new T.Vector3(...p)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const nodes=(root,name)=>root.getObjectsByProperty('name',name)
let rings=0,points=0,picks=0,copies=0,smallest=Infinity

// A wire with a buried or oblique end can have a plausible centreline.
// Probe the actual tube rim against the milled face of the adjoining post.
function seats(board,posts){
 for(const kind of ['绝缘导线','跨接导线','电阻引线'])for(const wire of nodes(board,kind)){
  const {attributes:{position},parameters:{path,radialSegments:n}}=wire.geometry
  for(const end of kind==='电阻引线'?[1]:[0,1]){
   const out=path.getTangentAt(end).transformDirection(wire.matrixWorld).multiplyScalar(end?-1:1)
   const start=end?position.count-n-1:0
   let post
   for(let j=0;j<n;j++){
    const p=V().fromBufferAttribute(position,start+j).applyMatrix4(wire.matrixWorld)
    const ray=new T.Raycaster(p.addScaledVector(out,.035),out.clone().negate(),0,.06)
    const hit=ray.intersectObjects(posts,false)[0]
    assert(hit,kind+' 端面没有落在接点上')
    near(hit.distance,.035)
    post??=hit.object
    assert.equal(hit.object.uuid,post.uuid)
   }
   rings++
  }
 }
}
function fixed(root){
 const source=[]
 root.traverse(o=>{if(o.userData.batchSource)source.push(o)})
 for(const batch of nodes(root,'同型固定件')){
  const group=source.filter(o=>o.material===batch.material&&o.geometry===batch.geometry)
  assert.equal(group.length,batch.count)
  group.forEach((o,i)=>{
   assert(o.layers.isEnabled(1)&&!o.layers.isEnabled(0))
   const m=new T.Matrix4()
   batch.getMatrixAt(i,m)
   m.premultiply(batch.matrixWorld)
   for(let j=0;j<16;j++)near(m.elements[j],o.matrixWorld.elements[j])
   copies++
  })
 }
}
function motion({root,update},posts,kind){
 const dots=nodes(root,kind),batch=root.getObjectByName('电流光点组')
 if(!dots.length){assert(!batch);return}
 assert(batch.isInstancedMesh&&batch.count===dots.length)
 const frame=batch.parent.matrixWorld.clone().invert()
 const pads=posts.map(o=>new T.Box3().setFromBufferAttribute(o.geometry.attributes.position)
  .applyMatrix4(new T.Matrix4().multiplyMatrices(frame,o.matrixWorld)))
 const sample=t=>{
  update(t)
  const m=new T.Matrix4(),p=V()
  dots.forEach((dot,i)=>{
   batch.getMatrixAt(i,m)
   p.setFromMatrixPosition(m)
   near(p.distanceTo(dot.position),0)
   for(const pad of pads)smallest=Math.min(smallest,pad.distanceToPoint(p)-batch.geometry.parameters.radius)
   points++
  })
  return batch.instanceMatrix.array.slice()
 }
 const first=sample(0)
 for(let frame=1;frame<=80;frame++)sample(frame*.081)
 assert.notDeepEqual(first,sample(.47))
 assert.deepEqual(first,sample(0))
}
function drag(root,x){
 const ray=new T.Raycaster()
 ray.layers.enable(1)
 for(const [dx,y] of [[0,1.33],[0,1.58],[.04,1.06],[0,.943]]){
  ray.set(V(x+dx,y,4),V(0,0,-1))
  let o=ray.intersectObject(root,true)[0]?.object
  while(o&&!o.userData.slide)o=o.parent
  assert(o&&o.userData.slot===2,'滑片被遮挡 '+x+' '+y)
  picks++
 }
}
const restore=geometryCanvas()
try{
 for(const v of [[2,2,1,1,1],[2,2,2,1,1],[1,2,4,5,4],[3,2,2,2,3],[2,2,1,2,2],[3,1,3,4,5]]){
  const model=middle.create(v),{root}=model
  root.updateMatrixWorld(true)
  const posts=[...nodes(root,'接线柱'),...nodes(root,'分支接点')]
  assert.equal(posts.length,12)
  seats(root,posts)
  fixed(root)
  motion(model,posts,'电流方向')
  dispose(root)
 }
 for(let pair=0;pair<6;pair++){
  const model=rheostat.create([1,pair,pair%5,3,0,0]),{root,stops}=model
  root.updateMatrixWorld(true)
  const pads=[...'ABCD'].map(id=>root.getObjectByName('铜座'+id))
  const posts=[...pads,...nodes(root,'左接点'),...nodes(root,'右接点')]
  fixed(root)
  motion(model,posts,'电流光点')
  drag(root,stops[pair%5].x)
  dispose(root)
 }
}finally{restore()}
assert(rings>=108&&points>10000&&copies>100)
assert(smallest>.005,smallest)
console.log({rings,points,picks,copies,smallest})
