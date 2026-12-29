import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/rlcbench.js'
import {dispose} from '../src/primitives.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const ray=new T.Raycaster(),box=o=>new T.Box3().setFromObject(o,true)
const point=new T.Vector3()
let calls=0,triangles=0,contactError=0,contacts=0,frames=0
const visible={initial:77,front:77}
function flush(a,b){
 contactError=Math.max(contactError,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,a+' vs '+b)
}

// Compare every submitted triangle corner with the fixed source meshes
// grouped by finish, including all key instances and their bevels.
function checkDraws(root){
 let count=0,faces=0
 const sums=new Map()
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const {index,attributes:{position}}=o.geometry,n=index?.count??position.count
  const copies=o.isInstancedMesh?o.count:1,source=o.userData.batchSource
  if(o.layers.isEnabled(0)){
   const passes=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
   count+=passes;faces+=n/3*copies*passes
  }
  if(!source&&!o.userData.helper)return
  assert.equal(o.layers.isEnabled(0),!source)
  if(!sums.has(o.material))sums.set(o.material,[0,0,0,0,0])
  const totals=sums.get(o.material),sign=source?-1:1
  for(let j=0;j<copies;j++){
   const m=new T.Matrix4()
   if(o.isInstancedMesh)o.getMatrixAt(j,m)
   m.premultiply(o.matrixWorld)
   for(let i=0;i<n;i++){
    point.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(m)
    totals[0]+=sign;totals[1]+=point.x*sign;totals[2]+=point.y*sign
    totals[3]+=point.z*sign;totals[4]+=point.lengthSq()*sign
   }
  }
 })
 assert(sums.size>5)
 for(const sumsByFinish of sums.values()){
  assert.equal(sumsByFinish[0],0)
  assert(sumsByFinish.every(x=>Math.abs(x)<.01),sumsByFinish.join(','))
 }
 calls=Math.max(calls,count)
 triangles=Math.max(triangles,faces)
}

// Probe the rendered terminal faces, bypassing the switch-picking
// delegates on the merged batches. An endpoint must meet solid copper.
function ends(lead,faces){
 const {parameters:p,attributes:{position}}=lead.geometry
 const tubular=p.tubularSegments!==undefined
 const sides=p.radialSegments
 for(const [end,flat] of faces.entries()){
  const start=tubular?end*p.tubularSegments*(sides+1):(1-end)*(sides+1)
  const d=tubular?p.path.getTangentAt(end):new T.Vector3(0,1,0)
  d.transformDirection(lead.matrixWorld).multiplyScalar(end?1:-1)
  for(let j=0;j<sides;j++){
   const here=lead.localToWorld(point.fromBufferAttribute(position,start+j))
   ray.set(here.clone().addScaledVector(d,-.015),d)
   const hits=[]
   T.Mesh.prototype.raycast.call(flat,ray,hits)
   assert(hits.length,lead.name+' 未接触铜件')
   flush(Math.min(...hits.map(h=>h.distance)),.015)
   contacts++
  }
 }
}

for(const values of [[2,2,3,2,5],[4,4,4,4,8],[1,1,1,0,0],[0,0,0,0,0]]){
 const {root,update}=lab.create(values)
 root.updateMatrixWorld(true)
 const get=name=>root.getObjectByName(name)
 const copper=get('端子0-1').getObjectByName('铜座').material
 const metal=root.children.find(o=>o.userData.helper&&o.material===copper)
 assert(metal&&!metal.isInstancedMesh)
 for(const sx of [-1,1])for(const sy of [-1,1])ends(get('弯导线'+sx+','+sy),[metal,metal])
 if(values[1])ends(get('电感绕组'),[metal,metal])
 for(const slot of [2,3]){
  const lead=get('引线'+slot+'-2')
  ends(lead,[metal,metal])
  const block=box(get('标牌接头'+slot)),arm=box(get('标牌横臂'+slot)),post=box(get('标牌支柱'+slot))
  flush(slot===2?block.max.x:block.min.x,slot===2?arm.min.x:arm.max.x)
  flush(arm.max.z,post.min.z)
  const plaque=get(lab.slots[slot].name).children.find(o=>o.geometry?.constructor.name==='RoundedBoxGeometry')
  flush(post.max.z,box(plaque).min.z)
  assert(!box(plaque).intersectsBox(box(lead)))
  // Both the initial oblique view and a front view must show the lead.
  for(const [view,angle] of [['initial',.13],['front',0]]){
   const eye=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-angle,angle)
   let seen=0
   for(let i=0;i<77;i++){
    const p=lead.localToWorld(new T.Vector3(0,lead.geometry.parameters.height*((i+.5)/77-.5),0))
    ray.set(eye,p.sub(eye).normalize())
    const [h]=ray.intersectObject(root,true)
    if(h?.object===lead)seen++
   }
   visible[view]=Math.min(visible[view],seen)
  }
 }
 for(const t of [0,1.17,4,8,0]){
  update(t);root.updateMatrixWorld(true)
  checkDraws(root)
  frames++
 }
 dispose(root)
}
console.log({frames,calls,triangles,contacts,contactError,visible})
assert(calls<=110&&triangles>=64000,'固定件合批后仍须保留台面细节')
assert(visible.initial>=48&&visible.front>=48,'标牌挡住下引线')
