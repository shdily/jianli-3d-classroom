// Same-time redraws should move the camera without stepping the assembly.
import {benches,loadBench} from '../src/free-catalog.js'
import {Scene} from 'three'
import {dispose} from '../src/primitives.js'
import {dualView} from '../src/free-dual.js'
import assert from 'node:assert/strict'

const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const renderer={clear(){},setScissorTest(){},setScissor(){},setViewport(){}}
const host={querySelector:()=>({}),classList:{add(){},remove(){}}}
let draws=0,updates=0,expected=0,expectedDraws=0
for(const key of Object.keys(benches)){
 const {lab}=await loadBench(key)
 function create(values){
  const k=lab.create(values.slice())
  const update=k.update.bind(k)
  k.checkTimes=[]
  k.update=t=>{k.checkTimes.push(t);updates++;update(t)}
  return k
 }
 const k=create(lab.presets[0].values)
 let fixed
 const view={k,renderer,scene:new Scene(),dimensions:[930,360,1],camera:{},draw(){draws++;this.k.flush?.()}}
 const dual=dualView(view,host,{create:values=>fixed=create(values)})
 view.scene.add(k.root)
 dual.open(lab.presets.at(-1).values)
 const times=[0,0,.1,.2,...Array(20).fill(.2),20,21,22,.1,0]
 for(const time of times)dual.draw(time)
 expectedDraws+=times.length*2+3
 for(const item of [k,fixed]){
  const clamped=times.map(t=>Math.min(item.duration??Infinity,t))
  const unique=clamped.filter((t,i)=>t!==clamped[i-1])
  expected+=unique.length
  assert.deepEqual(item.checkTimes,unique,key)
 }
 const next=create(lab.presets[0].values)
 view.k=next
 dual.draw(0)
 expected++
 assert.deepEqual(next.checkTimes,[0])
 dual.close()
 dual.draw(0)
 assert.deepEqual(next.checkTimes,[0])
 dispose(k.root)
 dispose(next.root)
}
assert.equal(updates,expected)
assert.equal(draws,expectedDraws)
console.log({benches:Object.keys(benches).length,draws,updates,expected})
