// Build the offline classroom first. The lesson and the workbench have
// separate renderers, camera controls and marker layouts.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const samples=[
 ['watch','表扣'],['piston','进气歧管'],['station','太阳翼'],['edrive','电机主壳'],
 ['drone','机身下壳'],['submarine','耐压舱'],['turbofan','尾喷管']
]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const q=s=>page.locator(s)
 const canvas=q('#viewport canvas')
 const paint=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const markers=()=>q('#viewport .tag:not([hidden]) b').allTextContents()
 const seek=async t=>{
  await q('#timeline').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t)
  await paint()
 }
 const turn=async()=>{
  await canvas.evaluate(el=>{
   for(let i=0;i<21;i++)el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))
  })
  await paint()
 }
 for(const width of [1310,390]){
  await page.setViewportSize({width,height:864})
  for(const [id,label] of samples){
   await page.goto(new URL('../dist/lesson.html#'+id,import.meta.url).href)
   await q('#viewport[data-ready="'+id+'"]').waitFor()
   await seek(370)
   const front=await markers()
   assert(front.length,id+' 正面无标注')
   await turn()
   const back=await markers()
   assert(back.includes(label)&&back.length>=2,[id,width,back].join(' '))
   if(process.env.REVIEW_STUDIO)await q('#viewport').screenshot({path:'.cache/lesson-back-'+id+'-'+width+'.png'})
   if(id==='watch'){
    assert(!back.some(s=>s.endsWith('针')))
    await q('#disassemble').click()
    await q('[data-piece="0"]').waitFor()
    await q('#disassemble').click()
    await paint()
    assert.deepEqual(await markers(),back)
   }
   await canvas.press('Home')
   await paint()
   assert.deepEqual(await markers(),front,id+' 复位')
   if(id==='watch'||id==='station'){
    await seek(id==='watch'?1310:2310)
    await turn()
    const close=await markers()
    assert(!close.includes(label)&&close.some(x=>id==='watch'?x.includes('齿'):x==='转轴'),[id,width,close].join(' '))
   }
   console.log(id,width,'背面标注和复位通过')
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
