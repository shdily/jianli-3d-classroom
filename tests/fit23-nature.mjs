import assert from 'node:assert/strict'
import * as T from 'three'
import {natureModels} from '../src/nature-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const error={},epsilon=2e-6
const box=o=>new T.Box3().setFromObject(o,true)
const vec=(...p)=>new T.Vector3(...p)
function record(name,value){
 error[name]=Math.max(error[name]??0,Math.abs(value))
}
// Transform individual vertices, including each fastener and stripe in a batch.
function vertices(mesh,i=0){
 const m=new T.Matrix4(),p=mesh.geometry.attributes.position
 if(mesh.isInstancedMesh)mesh.getMatrixAt(i,m)
 m.premultiply(mesh.matrixWorld)
 return Array.from({length:p.count},(_,j)=>vec().fromBufferAttribute(p,j).applyMatrix4(m))
}
function seat(name,points,on){
 const y=Math.min(...points.map(p=>p.y))
 const base=points.filter(p=>p.y-y<epsilon)
 for(const point of base){
  const ray=new T.Raycaster(vec(point.x,1,point.z),vec(0,-1,0))
  const [hit]=ray.intersectObjects(on,false)
  assert(hit,name+' 缺少支承')
  record(name,point.y-hit.point.y)
 }
 const size=new T.Box3().setFromPoints(base).getSize(vec())
 record(name+'LineContact',Math.max(0,.001-Math.min(size.x,size.z)))
}
function lens(get){
 const [,frame,...trim]=get('凸透镜和镜框').children
 assert.equal(trim.length,2)
 for(const ring of trim){
  const sign=Math.sign(ring.position.x),points=vertices(ring)
  const back=Math.min(...points.map(p=>p.x*sign))
  // Both edges of the trim must land on the actual flat annulus.
  for(const p of points.filter(p=>p.x*sign-back<epsilon)){
   // Sample just inside a facet to avoid the lathe's seam at zero azimuth.
   const ray=new T.Raycaster(vec(sign,p.y+p.z*1e-6,p.z-p.y*1e-6),vec(-sign,0,0))
   const [hit]=ray.intersectObject(frame,false)
   assert(hit,'饰圈脱离镜框')
   record('trim',hit.point.x-p.x)
  }
 }
 const bench=get('带刻度的光具座').children
 const pointers=bench.filter(o=>o.geometry?.type==='ExtrudeGeometry')
 assert.equal(pointers.length,4)
 for(const p of pointers)seat('pointer',vertices(p),[bench[0]])
}
function magnets(get){
 const stand=get('磁棒支架').children
 const rails=stand.filter(o=>o.geometry?.type==='CylinderGeometry'&&!o.isInstancedMesh)
 assert.equal(rails.length,2)
 for(const rail of rails)seat('rail',vertices(rail),[stand[0]])
 const tray=stand.filter(o=>o.userData.assembly?.name==='磁棒托槽')
 const heads=tray.find(o=>o.isInstancedMesh)
 assert.equal(heads.count,8)
 for(let i=0;i<heads.count;i++)seat('screw',vertices(heads,i),tray.filter(o=>!o.isInstancedMesh))
}
function pressure(get,[,area]){
 const [plate,cap,lines]=get('压板').children
 const lower=box(plate),upper=box(cap),n=area/10
 assert.equal(lines.count,3*(n+1)+(n%2===0?1:0))
 const edges=new T.Box3()
 for(let i=0;i<lines.count;i++){
  const stripe=new T.Box3().setFromPoints(vertices(lines,i))
  edges.union(stripe)
  record('overhang',Math.max(0,lower.min.x-stripe.min.x,stripe.max.x-lower.max.x))
  if(stripe.min.y>lower.max.y)record('cap',stripe.min.y-upper.max.y)
  else{
   record('face',stripe.min.z>0?stripe.min.z-lower.max.z:stripe.max.z-lower.min.z)
   record('bottom',stripe.min.y-lower.min.y)
   record('top',stripe.max.y-upper.max.y)
  }
 }
 for(const limit of ['min','max'])record('end',edges[limit].x-upper[limit].x)
}
const restore=geometryCanvas()
let scenes=0
function inspect(id,args,step,check){
 const k=makeKit()
 try{
  natureModels[id](k,args,step)
  k.root.updateMatrixWorld(true)
  check(name=>k.root.children.find(o=>o.userData.assembly?.name===name),args)
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(let step=0;step<4;step++){
  for(let u=15;u<=30;u++)inspect('lens',[u],step,lens)
  for(const a of [1,2])for(const b of [1,2])inspect('magnets',[a,b],step,magnets)
  for(let f=2;f<=10;f++)for(const area of [10,20,30,40])inspect('pressure',[f,area],step,pressure)
 }
 console.log({scenes,error})
 for(const [name,value] of Object.entries(error))assert(value<epsilon,name+' 接合偏差 '+value)
}finally{restore()}
