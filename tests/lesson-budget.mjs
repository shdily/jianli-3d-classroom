// Geometry submission estimates for the classroom, without WebGL or frustum
// culling. For measured on-screen batches use scripts/measure-motion.mjs.
import assert from 'node:assert/strict'
import {DoubleSide} from 'three'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'

const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}

function estimate(root){
 let calls=0,triangles=0,bytes=0,instances=0
 const seen=new Set()
 root.traverseVisible(o=>{
  if(!o.geometry||!o.layers.isEnabled(0))return
  const g=o.geometry,n=g.index?.count??g.attributes.position.count
  if(!seen.has(g)){
   seen.add(g)
   bytes+=Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0)+(g.index?.array.byteLength??0)
  }
  const repeat=o.isInstancedMesh?o.count:1
  if(o.isInstancedMesh)instances+=o.instanceMatrix.array.byteLength+(o.instanceColor?.array.byteLength??0)
  if(!repeat)return
  const grouped=Array.isArray(o.material)
  for(const part of grouped?g.groups:[{start:0,count:n}]){
   const m=grouped?o.material[part.materialIndex]:o.material
   const end=Math.min(n,part.start+part.count,g.drawRange.start+g.drawRange.count)
   const count=end-Math.max(part.start,g.drawRange.start)
   if(!m?.visible||count<=0)continue
   const passes=m.transparent&&m.side===DoubleSide&&!m.forceSinglePass?2:1
   calls+=passes
   if(o.isMesh)triangles+=Math.floor(count/3)*repeat*passes
  }
 })
 return {calls,triangles,bytes,instances}
}

const ids=process.argv.slice(2)
const peaks=[]
for(const c of catalog){
 if(ids.length&&!ids.includes(c.id))continue
 const peak={id:c.id,calls:0,bytes:0,triangles:0,instances:0}
 for(let step=0;step<4;step++){
  const k=makeKit()
  try{
   models[c.id](k,c.params.map(p=>p.value),step)
   for(const t of [.11,.5,.901]){
    k.ticks.forEach(fn=>fn(t));k.flush?.()
    const row=estimate(k.root)
    assert(row.calls&&row.triangles&&row.bytes,c.id+' has no drawable geometry')
    for(const key of Object.keys(row))peak[key]=Math.max(peak[key],row[key])
   }
  }finally{dispose(k.root)}
 }
 peaks.push(peak)
}
assert(peaks.length)
const total=key=>peaks.reduce((sum,p)=>sum+p[key],0)
console.table(peaks.sort((a,b)=>b.calls-a.calls).slice(0,ids.length||12))
console.log({courses:peaks.length,calls:total('calls'),triangles:total('triangles'),geometryBytes:total('bytes'),instanceBytes:total('instances')})
for(const p of peaks){
 assert(p.calls<=350,p.id+' exceeds the per-frame draw budget')
 assert(p.bytes<=8000000,p.id+' exceeds the geometry buffer budget')
}
if(!ids.length){
 // Per-course means let the library grow. Do not count instanced transforms
 // as a second copy of the underlying vertex and index buffers.
 assert(total('calls')/peaks.length<=63,'mean peak draws per course')
 assert(total('bytes')/peaks.length<=560000,'mean peak geometry bytes per course')
}
