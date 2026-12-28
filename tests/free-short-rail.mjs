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
 // Tiny but legible graduations on the interferometer. For a side-on
 // horizontal rail the marks overlap, so use the front reading order.
 for(const [key,slot,side,twin] of [
  ['michelson',1,false,false],['michelson',1,false,true],
  ['rheostat',2,true,false],['clockwork',3,true,false]
 ]){
  const {lab}=await loadBench(key),values=lab.presets[0].values
  const model=lab.create(values.slice())
  try{
   await page.goto(new URL('../dist/index.html#experiments/free/'+key,import.meta.url).href)
   await q('.freeStudio[data-ready="'+key+'"]').waitFor()
   if(twin)await q('#freeTwin').click()
   await q('#freeFront').click()
   const canvas=q('.freeStage canvas')
   await canvas.scrollIntoViewIfNeeded()
   const {x,y,width:w,height}=await canvas.boundingBox()
   const h=twin?Math.floor(height/2)-28:height
   if(side){
    await page.mouse.move(x+235,y+37)
    await page.mouse.down()
    await page.mouse.move(x+39,y+37,{steps:4})
    await page.mouse.up()
   }
   const camera=side?new PerspectiveCamera(30,w/h,.04,98):new OrthographicCamera(-1,1,1,-1,.04,98)
   Museum.prototype.aim.call({camera,lab:true,yaw:side?196*.008:0,pitch:0,scale:1,
    distance:16,focus:new Vector3(),config:benchFrame(key,benches[key].pose),dimensions:[Math.round(w),Math.round(h)]})
   model.update(Number.isFinite(model.duration)?model.duration:0)
   model.root.updateMatrixWorld(true)
   const stops=model.stops.map(s=>s.clone().applyMatrix4(model.root.matrixWorld).project(camera))
   const i=values[slot],p=stops[i]
   const left=x+w*(1+p.x)/2,top=y+height-h+h*(1-p.y)/2
   const dx=side?12*Math.sign(model.stops[i-1].x-model.stops[i].x):w*(stops[i-1].x-p.x)/2
   if(!side)assert(Math.abs(dx)<7)
   const next=values.slice()
   next[slot]--
   await page.mouse.move(left,top)
   await page.mouse.down()
   await page.mouse.move(left+dx,top,{steps:3})
   await page.mouse.up()
   assert.deepEqual(await inputs(),next,key+' 单档拖动')
   assert.equal(await q('#freeFront').getAttribute('aria-pressed'),String(!side))
   assert.notEqual(await page.evaluate(()=>document.activeElement?.dataset.slot),String(slot),'拖动不应触发点选')
   await q('#freeUndo').click()
   assert.deepEqual(await inputs(),values)
   assert(await q('#freeUndo').isDisabled())
   console.log(key,side?'侧面':'正面',twin?'同屏':'单屏','单档拖动和撤销通过')
  }finally{dispose(model.root)}
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
