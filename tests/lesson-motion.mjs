import assert from 'node:assert/strict'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'

// The texture painters need a canvas, but this check only reads Three geometry.
// The offline browser tests exercise the real textures and camera separately.
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]||Math.abs(x-b[i])<1e-6)
let frames=0,steps=0
for(const c of catalog)for(let step=0;step<4;step++){
 const id=c.id+' 第 '+(step+1)+' 步'
 const k=makeKit()
 try{
  models[c.id](k,c.params.map(p=>p.value),step)
  assert.ok(k.ticks.length,id+' 没有动画')
  const base=new Map()
  function sample(t,first=false){
   k.ticks.forEach(f=>f(t));k.flush?.();k.root.updateMatrixWorld(true)
   const pose=[]
   let changed=false
   k.root.traverseVisible(o=>{
    if(!o.geometry||!o.layers.isEnabled(0)||!o.geometry.drawRange.count)return
    if(![].concat(o.material).some(m=>m?.visible&&m.opacity>.005))return
    const {position}=o.geometry.attributes,range=o.geometry.drawRange
    pose.push(o.id,...o.matrixWorld.elements,range.start,Math.min(range.count,o.geometry.index?.count??position.count))
    if(o.isInstancedMesh){
     pose.push(o.count)
     for(let i=0;i<16*o.count;i++)pose.push(o.instanceMatrix.array[i])
    }
    // A vertex shader upload or a color change alone does not prove motion.
    // Compare the actual coordinates when an attribute has been rewritten.
    const key=o.id,prev=base.get(key)
    if(first)base.set(key,{position,version:position.version,values:position.array.slice()})
    else if(prev&&(prev.position!==position||prev.version!==position.version)){
     assert.ok(position.array.every(Number.isFinite),id+' 无效顶点')
     if(!same(prev.values,position.array))changed=true
    }
   })
   assert.ok(pose.length&&pose.every(Number.isFinite),id+' 无可见模型或变换无效')
   frames++
   return {pose,changed}
  }
  const initial=sample(0,true)
  let moved=false
  for(const t of [.0932,.291,.437,.677,.879,1]){
   const {pose,changed}=sample(t)
   moved ||= changed||!same(initial.pose,pose)
  }
  const reset=sample(0)
  assert.ok(moved,id+' 只有颜色变化或完全静止')
  assert.ok(!reset.changed&&same(initial.pose,reset.pose),id+' 倒回起点后几何漂移')
  steps++
 }finally{dispose(k.root)}
}
console.log('默认参数运动和复位通过 · '+catalog.length+' 课 · '+steps+' 步 · '+frames+' 帧')
