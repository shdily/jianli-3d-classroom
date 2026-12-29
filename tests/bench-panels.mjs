// Text on these removable covers is mounted facing the rear of the
// assembled instrument. It must face the reader when first taken off.
import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../scripts/workshops.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {defaults} from '../src/experiment-data.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const ctx=new Proxy({measureText:t=>({width:12*String(t).length})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
let checks=0
for(const [id,name] of [['instrument-scope','后盖与散热窗'],['element-shells','背面电荷核算窗'],['element-atlas','背面周期对照图']]){
 const exp=experiments.find(e=>e.id===id),kit=makeKit(),model=exp.build(kit,defaults(exp))
 model?.setView?.(0)
 kit.ticks.forEach(fn=>fn(.8));model?.update?.(.8)
 kit.root.updateMatrixWorld(true)
 const matrices=[]
 kit.root.traverse(o=>matrices.push([o,o.matrixWorld.clone()]))
 for(const yaw of [0,Math.PI]){
  const sheet=new AssemblySheet(kit.root)
  const i=sheet.list.findIndex(item=>item.name===name)
  assert(i>=0,name)
  const panel=sheet.list[i],prints=panel.body.children.filter(o=>o.material.map)
  assert(prints.length,name)
  for(const [index,turn,direction] of [[-1,0,1],[i,0,1],[i,Math.PI,-1],[i,0,1],[-1,0,1]]){
   sheet.index=index
   sheet.arrange([360,320],yaw+turn,0,1)
   sheet.layer.updateMatrixWorld(true)
   for(const mesh of prints){
    const {attributes,index}=mesh.geometry
    const [a,b,c]=[0,1,2].map(n=>new T.Vector3().fromBufferAttribute(attributes.position,index?index.getX(n):n))
    const normal=T.Triangle.getNormal(a,b,c,new T.Vector3()).transformDirection(mesh.matrixWorld)
    assert(normal.z*direction>.99,id+' / '+name+' facing '+normal.z)
    checks++
   }
  }
  sheet.dispose()
 }
 kit.root.updateMatrixWorld(true)
 for(const [obj,world] of matrices)assert(world.equals(obj.matrixWorld))
 model?.dispose?.();dispose(kit.root)
}
console.log({covers:3,checks})
