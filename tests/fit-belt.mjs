import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/belt.js'

const near=(x,y)=>assert(Math.abs(x-y)<5e-7,x+' ≠ '+y)
const box=o=>new T.Box3().setFromObject(o,true),axis=new T.Vector3(0,0,1)
let clearance=Infinity,frames=0,faces=0,count=0
function inspect(root,i){
 const name=i?'从轮':'主轮',get=n=>root.getObjectByName(n)
 const wheel=get(name+'轮盘'),post=get(name+'轴距指针').parent,shaft=get('轮轴'+i)
 const liner=post.children.find(o=>o.geometry?.type==='LatheGeometry')
 const center=wheel.position,rs=shaft.geometry.parameters.radiusTop
 const limits=box(liner)
 assert(box(shaft).min.z<limits.min.z&&box(shaft).max.z>limits.max.z)
 near(box(get(name+'轴肩')).min.z-limits.max.z,.0425)
 // Ray through the complete pedestal, including both end flanges.
 const probe=(r,a)=>new T.Raycaster(new T.Vector3(center.x+r*Math.cos(a),center.y+r*Math.sin(a),-1),axis)
 for(let j=0;j<96;j++){
  const a=j*Math.PI/48
  assert.equal(probe(rs+.0007,a).intersectObject(post,true).length,0)
  const bearing=probe(rs+.0012,a).intersectObject(post,true)[0]
  assert.equal(bearing.object,liner)
  near(bearing.point.z,limits.min.z)
 }
 // The polygon's inradius bounds the running clearance at every
 // relative shaft angle, including phases between animation samples.
 const position=liner.geometry.attributes.position
 const edge=[0,liner.geometry.parameters.points.length].map(j=>new T.Vector3().fromBufferAttribute(position,j).applyMatrix4(liner.matrixWorld))
 const margin=edge[0].lerp(edge[1],.5).setZ(center.z).distanceTo(center)-rs
 assert(margin>.0008&&margin<.001);clearance=Math.min(clearance,margin)
 let rear=-Infinity,end=null
 for(const mesh of wheel.children){
  if(!mesh.isMesh||mesh===shaft)continue
  const pos=mesh.geometry.attributes.position,p=new T.Vector3()
  for(let j=0;j<pos.count;j++){
   p.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld)
   if(p.z<limits.min.z)rear=Math.max(rear,p.z)
   if(!end||p.z<end.p.z)end={mesh,j,p:p.clone()}
  }
 }
 near(limits.min.z-rear,.020)
 assert(end.p.z<box(shaft).min.z)
 return angle=>{
  const p=new T.Vector3().fromBufferAttribute(end.mesh.geometry.attributes.position,end.j).applyMatrix4(end.mesh.matrixWorld)
  near(p.distanceTo(end.p.clone().sub(center).applyAxisAngle(axis,angle).add(center)),0)
 }
}
const reset=geometryCanvas()
try{
 for(const gap of [0,1,2])for(const [a,b] of [[0,3],[3,0],[3,3]])for(const on of [0,1]){
  const d=Number(a>b),{root,update}=lab.create([a,b,4,d,gap,on])
  root.updateMatrixWorld(true)
  const test=[inspect(root,0),inspect(root,1)]
  let n=0,triangles=0
  root.traverse(o=>{if(o.isMesh){n++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3}})
  faces=Math.max(faces,triangles);count=Math.max(count,n)
  for(let j=0;j<=96;j++){
   const t=j/24,angle=(d?1:-1)*Math.PI*t
   update(t);root.updateMatrixWorld(true)
   test[0](angle);test[1](on*angle*(2+a)/(2+b));frames++
  }
  dispose(root)
 }
}finally{reset()}
assert(faces<34240)
console.log('belt',{frames,clearance,faces,count})
