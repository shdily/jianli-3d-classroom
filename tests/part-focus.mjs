// At the standard zoom, isolated parts must be centred and legible even
// when a live path has reserved vertices it hasn't drawn yet. Compare with
// the full transformed vertex set, independently of the renderer’s bins.
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet} from '../src/lesson-parts.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const ctx=new Proxy({measureText:t=>({width:String(t).length*12})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>ctx})}

function drawnBounds(item){
 const box=new T.Box3(),m=new T.Matrix4(),v=new T.Vector3()
 item.pivot.updateMatrixWorld(true)
 for(const node of item.body.children){
  const g=node.geometry,p=g.attributes.position,idx=g.index,{start,count}=g.drawRange
  const end=Math.min(idx?.count??p.count,start+count)
  for(let j=0;j<(node.isInstancedMesh?node.count:1);j++){
   if(node.isInstancedMesh){node.getMatrixAt(j,m);m.premultiply(node.matrixWorld)}
   else m.copy(node.matrixWorld)
   for(let i=start;i<end;i++)box.expandByPoint(v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(m))
  }
 }
 return box
}

function partialRange(instanced){
 const root=new T.Group(),g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-100,0,0,1,0,0,2,0,0,1,1,0,99,0,0],3))
 g.setIndex([0,1,2,3,1,2,2,3,4])
 g.setDrawRange(3,3)
 const o=instanced?new T.InstancedMesh(g,undefined,2):new T.Mesh(g)
 if(instanced)o.setMatrixAt(1,new T.Matrix4().makeTranslation(2,0,0))
 root.add(o)
 g.computeBoundingBox()
 const original=g.boundingBox.clone()
 const sheet=new AssemblySheet(root,()=>({name:'部分轨迹'}))
 try{
  const item=sheet.list[0]
  assert.equal(item.diameter,Math.hypot(instanced?3:1,1))
  sheet.arrange([300,205],0,0,1)
  assert(Math.abs(drawnBounds(item).getCenter(new T.Vector3()).x)<1e-9)
  assert(original.equals(g.boundingBox))
  assert.deepEqual(g.drawRange,{start:3,count:3})
 }finally{sheet.dispose();dispose(root)}
}
partialRange(false);partialRange(true)

const ids=process.argv.slice(2)
const selected=catalog.filter(c=>!ids.length||ids.includes(c.id))
assert(selected.length)
const spans=[]
let groups=0
for(const c of selected)for(let step=0;step<4;step++){
 const k=makeKit()
 let sheet
 try{
  models[c.id](k,c.params.map(p=>p.value),step)
  k.ticks.forEach(fn=>fn(.347));k.flush?.()
  sheet=lessonSheet(k,c)
  const [a,b]=k.pose
  for(let index=0;index<sheet.list.length;index++){
   sheet.index=index
   const item=sheet.selected,key=c.id+' / '+step+' / '+item.name
   groups++
   for(const [w,h,yaw,pitch] of [[965,346,a,b],[326,252,a,b],[326,252,-1.2,-.43]]){
    sheet.arrange([w,h],yaw,pitch,1)
    const box=drawnBounds(item)
    const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
    const span=Math.max(size.x/w,size.y/h)
    assert(span>.35,key+' too small '+span)
    assert(Math.abs(center.x)/w<.035&&Math.abs(center.y)/h<.035,key+' off centre')
    assert(box.max.x<w/2&&box.min.x>-w/2&&box.max.y<h/2&&box.min.y>-h/2,key+' outside')
    spans.push(span)
   }
   const before=item.pivot.scale.x
   sheet.arrange([326,252],-1.2,-.43,5)
   assert(Math.abs(item.pivot.scale.x/before-5)<1e-6,key+' manual zoom')
   assert(item.pivot.scale.x*item.diameter/2<sheet.camera.position.z-.1,key+' depth')
  }
 }finally{sheet?.dispose();dispose(k.root)}
}
spans.sort((a,b)=>a-b)
console.log({courses:selected.length,groups,poses:spans.length,min:spans[0],median:spans[Math.floor(spans.length/2)]})
