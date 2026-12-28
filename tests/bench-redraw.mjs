// Freeze the requested pose even when the user opens the parts grid
// between a camera click and the next animation frame.
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {experiments} from '../scripts/workshops.mjs'
import {BenchView} from '../src/bench-view.js'
import {defaults} from '../src/experiment-data.js'
import {dispose} from '../src/primitives.js'

const ctx=new Proxy({measureText:t=>({width:String(t).length*12})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
let views=0,requests=0,updates=0
const stale=[]
function snapshot(view){
 view.separate()
 const frame=view.sheet.list.map(part=>[part.name,part.diameter,...part.body.position.toArray(),
  ...part.body.children.map(node=>[...node.matrix.elements,...(node.isInstancedMesh?node.instanceMatrix.array.subarray(0,16*node.count):[])])])
 view.sample(10)
 assert.equal(view.frameTime,1.27)
 view.assemble()
 return frame
}
for(const exp of experiments){
 const view=Object.assign(Object.create(BenchView.prototype),{focus:new Vector3(),frameTime:1.27,scene:new Scene()})
 view.present(exp,defaults(exp))
 try{
  view.k.ticks.push(()=>updates++)
  for(let i=0;i<exp.views.length;i++){
   view.look(i)
   const immediate=snapshot(view)
   view.look(i,true)
   view.sample(1.27)
   const normal=snapshot(view)
   try{assert.deepEqual(immediate,normal)}catch{stale.push(exp.id+' / '+i)}
   for(let j=0;j<20;j++){view.yaw+=.07;view.sample(1.27);requests++}
   views++
  }
  view.sample(2);view.sample(1.27)
  const other=exp.presets.at(-1).values
  view.present(exp,other,view.frame,true)
  const changed=snapshot(view)
  view.look(view.frame,true);view.sample(1.27)
  assert.deepEqual(changed,snapshot(view),exp.id+' 参数重建')
 }finally{view.model.dispose?.();dispose(view.k.root)}
}
console.log({views,requests,updates,stale})
assert.deepEqual(stale,[])
assert.equal(updates,2*views+2*experiments.length)
