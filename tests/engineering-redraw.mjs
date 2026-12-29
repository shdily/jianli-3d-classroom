// A stopped exhibit may change projection many times without advancing
// its assemblies or uploading their instance data. Exercise the real lab.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {exhibits} from '../src/showcase.js'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1260,height:840}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>{
 const gl=WebGL2RenderingContext.prototype
 const metrics=window.traffic={draws:0,uploads:0}
 for(const method of ['bufferSubData','drawArrays','drawElements','drawElementsInstanced','drawArraysInstanced']){
  const native=gl[method]
  gl[method]=function(){
   if(this.canvas.parentElement?.id==='labVisual')metrics[method==='bufferSubData'?'uploads':'draws']++
   return native.apply(this,arguments)
  }
 }
})
try{
 let projections=0,uploads=0
 for(const {id} of exhibits){
  await page.goto(new URL('../dist/lab.html#'+id,import.meta.url).href)
  await page.locator('#labVisual[data-ready="'+id+'"]').waitFor()
  const sample=await page.evaluate(async()=>{
   const host=document.querySelector('#labVisual')
   const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   const turn=key=>host.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
   await wait()
   turn('ArrowRight')
   await wait()
   const first={...window.traffic}
   let before=first.draws,frames=0
   for(const key of ['ArrowLeft','ArrowUp','+','ArrowRight','ArrowDown','-']){
    turn(key)
    await wait()
    if(window.traffic.draws>before)frames++
    before=window.traffic.draws
   }
   const after={...window.traffic}
   // The orbit request must not consume a pending disassembly update.
   document.querySelector('#explode').click()
   turn('ArrowLeft')
   await wait()
   const pct=document.querySelector('#percent').textContent
   const spread={...window.traffic}
   document.querySelector('#explode').click()
   await wait()
   return {frames,uploads:after.uploads-first.uploads,spread:spread.draws-after.draws,
    restored:window.traffic.draws-spread.draws,pct,final:document.querySelector('#percent').textContent}
  })
  assert.equal(sample.frames,6,id+' missing redraw')
  assert.equal(sample.uploads,0,id+' redundant uploads')
  assert(sample.spread>0&&sample.restored>0,id+' failed to redraw the changed model')
  assert.equal(sample.pct,'100%')
  assert.equal(sample.final,'0%')
  projections+=sample.frames
  uploads+=sample.uploads
 }
 assert.deepEqual(errors,[])
 console.log({projections,uploads})
}finally{await browser.close()}
