import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {PerspectiveCamera,OrthographicCamera,Vector3} from 'three'
import {Museum} from '../src/museum.js'
import {benches,loadBench} from '../src/free-catalog.js'
import {dispose} from '../src/primitives.js'

const {lab}=await loadBench('rheostat')
const values=lab.presets[0].values
const instrument=lab.create(values)
const {stops,root}=instrument
root.updateMatrixWorld()
const [yaw,pitch]=benches.rheostat.pose
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(10000)
 const q=s=>page.locator(s),canvas=q('.freeFrame canvas')
 const tick=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const check=async i=>{
  const v=values.slice()
  v[2]=i
  assert.deepEqual(await q('[data-slot]').evaluateAll(els=>els.map(e=>+e.value)),v)
  assert.deepEqual(await q('.freeMeters strong').allTextContents(),lab.solve(v).readings.map(r=>r[1]))
 }
 await page.goto(new URL('../dist/index.html#experiments/free/rheostat',import.meta.url).href)
 await q('.freeStudio[data-ready="rheostat"]').waitFor()
 for(const width of [1360,320]){
  await page.setViewportSize({width,height:910})
  for(const twin of [false,true]){
   if(twin)await q('#freeTwin').click()
   for(const front of [true,false]){
    await q(front?'#freeFront':'#freeReset').click()
    await canvas.scrollIntoViewIfNeeded()
    await tick()
    let r=await canvas.boundingBox()
    const stack=twin&&r.width<=620
    const w=twin&&!stack?Math.floor(r.width/2):r.width
    const h=(stack?Math.floor(r.height/2):r.height)-(twin?28:0)
    const camera=front?new OrthographicCamera(-1,1,1,-1,.04,98):new PerspectiveCamera(30,w/h,.04,98)
    Museum.prototype.aim.call({camera,dimensions:[w,h],yaw:front?0:yaw,pitch:front?0:pitch,
     config:{width:9.3,height:5.7},distance:16,lab:true,scale:1,focus:new Vector3()})
    const screen=i=>{
     const p=stops[i].clone().applyMatrix4(root.matrixWorld).project(camera)
     return [r.x+r.width-w+(1+p.x)*w/2,r.y+r.height-h+(1-p.y)*h/2]
    }
    const move=async(from,to)=>{
     r=await canvas.boundingBox()
     await page.mouse.move(...screen(from))
     await page.mouse.down()
     await page.mouse.move(...screen(to),{steps:7})
     await page.mouse.up()
     await tick()
     assert.equal(await q('#freeFront').getAttribute('aria-pressed'),String(front),'滑片拖动不应旋转镜头')
     await check(to)
    }
    await check(2)
    await move(2,0)
    await move(0,4)
    if(process.env.REVIEW_STUDIO&&front)await q('.freeStage').screenshot({path:'.cache/slider-'+width+'-'+twin+'.png'})
    if(twin)assert((await q('.freeCaptions span').first().innerText()).includes('50%'))
    await q('#freeUndo').click()
    await check(0)
    await q('#freeUndo').click()
    await check(2)
    assert(await q('#freeUndo').isDisabled())
    if(front&&!twin){
     await canvas.scrollIntoViewIfNeeded()
     // Re-read the page offset after the offscreen undo button scrolled
     // the narrow layout. The panel dimensions and projection stay fixed.
     r=await canvas.boundingBox()
     await page.mouse.move(...screen(2))
     await page.mouse.down()
     await page.mouse.move(...screen(1),{steps:3})
     await check(1)
     await page.mouse.move(...screen(2),{steps:3})
     await page.mouse.up()
     await check(2)
     assert(await q('#freeUndo').isDisabled(),'移回原刻度不应产生撤销项')
    }
   }
   if(twin){
    await q('#freeTwin').click()
    await q('#freePin').click()
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  console.log(width,'单屏和同屏，正面和斜视拖动滑片、读数联动及逐次撤销通过')
 }
 assert.deepEqual(errors,[])
}finally{
 dispose(root)
 await browser.close()
}
