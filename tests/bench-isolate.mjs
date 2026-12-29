// Count real scene-graph visits in the live view, the grid and every
// isolated component. Changing the focus must not touch the model's pose.
import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../scripts/workshops.mjs'
import {BenchView} from '../src/bench-view.js'
import {defaults} from '../src/experiment-data.js'
import {dispose} from '../src/primitives.js'

const context=new Proxy({measureText:s=>({width:12*s.length})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>context})}
let parts=0,frames=0,visits=0,full=0,buffers=0,released=0,rest=0
const ids=process.argv.slice(2)
for(const exp of experiments.filter(e=>!ids.length||ids.includes(e.id))){
 const view=Object.assign(Object.create(BenchView.prototype),{
  scene:new T.Scene(),focus:new T.Vector3(),frameTime:1.27,dimensions:[328,350,1],
  renderer:{render(scene){scene.updateMatrixWorld(true)}}
 })
 view.present(exp,defaults(exp))
 try{
  const {root}=view.k
  let changes=0,total=0
  const count=node=>{
   const old=node.updateMatrixWorld
   node.updateMatrixWorld=function(force){changes++;return old.call(this,force)}
   total++
  }
  root.traverse(count)
  const live=total
  view.separate()
  const {sheet}=view
  for(const part of sheet.list)part.pivot.traverse(o=>{
   count(o)
   if(o.isInstancedMesh){
    buffers++
    o.addEventListener('dispose',()=>released++)
   }
  })
  parts+=sheet.list.length
  function draw(index){
   const item=sheet.list[index]
   sheet.index=index
   const expected=item?item.body.children.length+2:total-live
   for(const angle of [0,1.3]){
    view.yaw=angle;changes=0
    view.draw()
    visits+=changes;full+=total;frames++
    assert.equal(changes,expected,exp.id+' / '+(item?.name||'总览'))
    assert.equal(sheet.layer.children.length,item?1:sheet.list.length)
    if(item)assert.equal(sheet.layer.children[0],item.pivot)
    assert.equal(view.frameTime,1.27)
   }
  }
  draw(-1)
  sheet.list.forEach((_,i)=>draw(i))
  draw(-1)
  draw(0)
  view.assemble()
  changes=0;view.scene.updateMatrixWorld(true)
  assert.equal(changes,live)
  assert.equal(root.parent,view.scene)
  assert.equal(view.scene.children.length,1)
  assert.equal(released,buffers)
  rest++
 }finally{view.assemble();view.model.dispose?.();dispose(view.k.root)}
}
assert(rest&&parts)
console.log({benches:rest,parts,frames,full,visits,buffers,released})
