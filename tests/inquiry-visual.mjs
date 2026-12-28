// Some observations change an angle, a marker or material transparency
// without changing a formula. Compare just the rendered pixels at the same
// playback time. HTML labels, text and selected buttons cannot cause a pass.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {activities} from '../src/activities.js'
import {catalog} from '../src/library.js'

const select=process.argv.slice(2),courses=new Map(catalog.map(c=>[c.id,c]))
const rows=activities.filter(x=>{
 if(select.length)return select.includes(x.id)||select.includes(x.course)
 const formula=v=>courses.get(x.course).build(v).steps[x.step].formula
 return formula(x.a)===formula(x.b)
})
assert(rows.length)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const errors=[],page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:850}})
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>errors.push(e.message))
 for(const x of rows){
  await page.goto(new URL('../dist/lesson.html?activity='+x.id+'#'+x.course,import.meta.url).href)
  await page.locator('[data-trial="0"][aria-pressed=true]').waitFor()
  const results=await page.evaluate(async step=>{
   const frame=()=>new Promise(done=>requestAnimationFrame(done))
   const gl=document.querySelector('#viewport canvas').getContext('webgl2')
   await frame()
   const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
   async function capture(trial){
    document.querySelector('[data-trial="'+trial+'"]').click()
    await frame()
    const s=document.querySelector('#timeline')
    s.value=step*1000+570
    s.dispatchEvent(new Event('input'))
    await frame()
    const rgba=new Uint8Array(4*w*h)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    return rgba
   }
   const a=await capture(0),b=await capture(1),again=await capture(0)
   let seen=0,diff=0,noise=0
   for(let i=0;i<a.length;i+=4){
    if(a[i+3])seen++
    for(let j=i;j<i+4;j++){
     if(Math.abs(a[j]-b[j])>3){diff++;break}
    }
    for(let j=i;j<i+4;j++){
     if(Math.abs(a[j]-again[j])>3){noise++;break}
    }
   }
   return {seen,diff,noise}
  },x.step)
  if(!results.seen||results.diff<=results.noise)errors.push([x.id,results])
 }
 assert.deepEqual(errors,[])
 console.log(rows.length+' 项探究的 A/B 画面差异均大于同条件重绘差异')
}finally{await browser.close()}
