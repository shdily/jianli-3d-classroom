// Dragging a stopped model only changes the camera. Timeline edits and
// step rebuilds must still populate the correct geometry and instance data.
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {dispose} from '../src/primitives.js'
import {createFootprint} from '../src/studio-light.js'
import {geometryCanvas} from '../scripts/parts.mjs'

globalThis.matchMedia=()=>({matches:true})
const {Stage}=await import('../src/stage.js')
const restore=geometryCanvas()
let draws=0,steps=0,repeats=0,updates=0
try{
 for(const course of catalog){
  const view=Object.assign(Object.create(Stage.prototype),{
   models,scene:new T.Scene(),camera:new T.PerspectiveCamera(30,1,.1,65),pose:[0,.3,1],target:[0,.3,1],
   w:740,h:460,dock:114,labels:{},showLabels:false,
   renderer:{render(){draws++}},ask(){},showMarkers(){},updateGizmo(){},footprint(){}
  })
  try{
   for(let step=0;step<4;step++){
    view.load(course,course.params.map(p=>p.value),step)
    const sampled=[]
    view.k.ticks.push(u=>sampled.push(u))
    view.setTime(.26);view.draw(100)
    assert.equal(sampled.at(-1),.26,course.id+' 重建后初始位置')
    const initial=sampled.length
    for(let i=0;i<8;i++){
     view.change([i*.61,.41,i===0?1:1.21],true)
     view.draw(116+16*i)
    }
    repeats+=sampled.length-initial
    sampled.length=0
    for(const u of [1,.57,0,.26]){view.setTime(u);view.draw(300+u)}
    assert.deepEqual(sampled,[1,.57,0,.26],course.id+' 时间轴回看')
    updates+=sampled.length
    steps++
   }
  }finally{if(view.k)dispose(view.k.root)}
 }
}finally{restore()}
console.log({steps,draws,repeats,updates})
assert.equal(draws,13*steps)
assert.equal(repeats,0)

// If a scrub stops within the shadow throttle interval, request the last
// pose once. An ordinary orbit at that same time needs no extra passes.
const scene=new T.Scene(),kit={root:new T.Group(),ticks:[()=>{}]}
const renderer={setRenderTarget(){},render(){passes++}}
let passes=0,redraws=0
const shade=createFootprint(scene,renderer,()=>redraws++)
shade(kit,0,0,.3,'amber')
assert.equal(passes,3)
shade(kit,10,.4,.3,'amber')
shade(kit,22,.5,.3,'amber')
assert.equal(passes,3)
await new Promise(resolve=>setTimeout(resolve,120))
assert.equal(redraws,1)
shade(kit,145,.5,.3,'amber')
shade(kit,162,.5,.7,'amber')
assert.equal(passes,6)
console.log({redraws,passes})
