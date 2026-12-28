// Check a rail that projects to less than the drag threshold on a phone.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {OrthographicCamera,PerspectiveCamera,Vector3} from 'three'
import {benches,loadBench} from '../src/free-catalog.js'
import {benchFrame} from '../src/free-framing.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,viewport:{width:320,height:860},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 const q=s=>page.locator(s)
 const inputs=()=>q('[data-slot]').evaluateAll(els=>els.map(e=>+e.value))
 for(const [key,slot] of [['hydraulic',3],['reflectionbench',2]]){
  const {lab}=await loadBench(key)
  const values=lab.presets[0].values
  const model=lab.create(values.slice())
  try{
   await page.goto(new URL('../dist/index.html#experiments/free/'+key,import.meta.url).href)
   await q('.freeStudio[data-ready="'+key+'"]').waitFor()
   assert.deepEqual(await inputs(),values)
   await q('#freeTop').click()
   const canvas=q('.freeStage canvas')
   await canvas.scrollIntoViewIfNeeded()
   const {x,y,width:w,height:h}=await canvas.boundingBox()
   const camera=lab.setupTour?new OrthographicCamera(-1,1,1,-1,.04,98):new PerspectiveCamera(30,Math.round(w)/Math.round(h),.04,98)
   Museum.prototype.aim.call({camera,lab:true,yaw:0,pitch:lab.setupTour?Math.PI/2:1.56,scale:1,
    distance:16,focus:new Vector3(),config:benchFrame(key,benches[key].pose),dimensions:[Math.round(w),Math.round(h)]})
   model.update(0);model.root.updateMatrixWorld(true)
   const p=model.stops[values[slot]].clone().applyMatrix4(model.root.matrixWorld).project(camera)
   const left=x+w*(1+p.x)/2,top=y+h*(1-p.y)/2
   const target=values.slice()
   target[slot]--
   await page.mouse.move(left,top)
   await page.mouse.down()
   await page.mouse.move(left,top-12,{steps:3})
   await page.mouse.up()
   assert.deepEqual(await inputs(),target,key+' 俯视拖动')
   assert.equal(await q('#freeTop').getAttribute('aria-pressed'),'true')
   await q('#freeUndo').click()
   assert.deepEqual(await inputs(),values)
   assert(await q('#freeUndo').isDisabled())
   console.log(key,'俯视手柄单档拖动和撤销通过',Math.round(w))
  }finally{dispose(model.root)}
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
