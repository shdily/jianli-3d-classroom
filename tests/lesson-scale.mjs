// Exercise real step rebuilds while a user rotates or zooms the model.
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {dispose} from '../src/primitives.js'

globalThis.matchMedia=()=>({matches:false})
const {Stage}=await import('../src/stage.js')
const ctx=new Proxy({measureText:t=>({width:String(t).length*12})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
let steps=0,changes=0
for(const course of catalog){
 const view=Object.assign(Object.create(Stage.prototype),{
  models,scene:new T.Scene(),camera:new T.PerspectiveCamera(30,1,.1,65),
  w:304,h:380,dock:151,pose:[0,.3,1],target:[0,.3,1],labels:{},showLabels:false,
  renderer:{render(){}},ask(){},showMarkers(){},updateGizmo(){},footprint(){},zoomLabel:{}
 })
 const load=(step,fit)=>view.load(course,course.params.map(p=>p.value),step,{fit})
 try{
  load(0,true)
  for(let step=1;step<4;step++){
   const z=view.k.pose[2]
   view.change([-.32,.21,z],true)
   const orientation=view.pose.slice(0,2)
   view.pan=[5,4]
   load(step,false)
   if(view.k.pose[2]!==z)changes++
   view.draw(step*16)
   assert.equal(view.zoomLabel.textContent,'100%',course.id+' '+step)
   assert.deepEqual(view.pan,[5,4])
   assert.deepEqual(view.pose.slice(0,2),orientation)
   steps++
  }
  if(course.id==='watch'){
   // A zoom gesture may still be easing in when the next step starts.
   view.zoom(1.5)
   view.draw(64)
   const ratio=view.pose[2]/view.k.pose[2]
   assert(ratio>1&&ratio<1.5)
   load(1,false)
   assert(Math.abs(view.pose[2]/view.k.pose[2]-ratio)<1e-10)
   assert(Math.abs(view.target[2]/view.k.pose[2]-1.5)<1e-10)
   load(0,true)
   view.draw(80)
   assert.equal(view.zoomLabel.textContent,'100%')
   assert.deepEqual(view.pan,[0,0])
  }
 }finally{dispose(view.k.root)}
}
assert(changes>0)
console.log({courses:catalog.length,steps,changes})
