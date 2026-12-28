import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true})
 const q=s=>page.locator(s),seek=q('#freeSeek')
 page.setDefaultTimeout(12000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 async function setTime(n){
  const frame=await seek.evaluate((input,t)=>{
   input.value=String(t)
   input.dispatchEvent(new Event('input'))
   // Read before compositing. Scrolling a fractional CSS pixel can change
   // the edge of a screenshot without moving either piece of equipment.
   const gl=document.querySelector('.freeFrame canvas').getContext('webgl2')
   const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
   const rgba=new Uint8Array(w*h*4)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
   const base=window.firstFrame??=rgba
   let sum=0,delta=0,peak=0
   for(let i=0;i<rgba.length;i++){
    const d=Math.abs(rgba[i]-base[i])
    sum+=rgba[i];delta+=d;peak=Math.max(peak,d)
   }
   return {w,h,sum,delta:delta/rgba.length,peak}
  },n)
  assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'false')
  assert(frame.sum>0,'装置画面为空')
  return frame
 }
 const slug=k=>new URL('../dist/index.html#experiments/free/'+k,import.meta.url).href
 const checks=[['pour',500,'50%'],['swing',1234,'1.234 s'],['launch',400,'0.400 s'],['hoist',250,'0.250 s'],['geartrain',250,'25%'],['ramp',300,'0.300 s'],['michelson',250,'25%'],['clockwork',500,'50%'],['hydraulic',500,'0.500 s'],['plates',3500,'3.500 s'],['selector',250,'25%'],['fractionbar',500,'50%'],['reflectionbench',550,'55%'],['induction',3,'0.003 s'],['wheatstone',500,'50%'],['cuboids',500,'50%'],['mixing',500,'50%'],['turntable',500,'0.500 s'],['beatsbench',124,'0.124 s'],['trigbench',500,'50%'],['tileyard',500,'50%'],['raingauge',500,'50%'],['odometer',500,'50%'],['bending',500,'50%'],['echolab',500,'50%'],['footprint',500,'50%'],['gasbench',500,'50%'],['wavebench',500,'50%'],['rlcbench',500,'50%'],['basketarc',500,'50%'],['orbitbench',500,'50%'],['inertiabench',500,'50%']]
 const selected=process.argv.slice(2)
 for(const key of selected)assert(checks.some(([id])=>id===key),'无时间轴测试 '+key)
 for(const [key,t,reading] of checks){
  if(selected.length&&!selected.includes(key))continue
  await page.setViewportSize({width:key==='swing'||key==='pour'?320:1320,height:880})
  await page.goto(slug(key))
  await q('.freeStudio[data-ready="'+key+'"]').waitFor()
  await q('#freeTwin').click()
  await page.waitForFunction(()=>{
   const c=document.querySelector('.freeFrame canvas')
   return c.width===c.clientWidth&&c.height===c.clientHeight
  })
  await page.evaluate(()=>{delete window.firstFrame})
  const totals=await q('.freeMeters strong').allTextContents()
  assert(await q('.freeSummary').isVisible(),key+' 未说明演示和计算结果的区别')
  const sample=await setTime(t)
  assert.equal(await q('#freeClock').textContent(),reading)
  if(process.env.REVIEW_STUDIO)await q('.freeStage').screenshot({path:'.cache/seek-'+key+'.png'})
  assert((await setTime(0)).delta>.05,key+' 拖动时间轴后装置未动')
  const replay=await setTime(t)
  assert.deepEqual(await q('.freeMeters strong').allTextContents(),totals,key+' 回看不应改变计算结果')
  assert.deepEqual([replay.w,replay.h],[sample.w,sample.h])
  // The transparent liquid produces small variations between identical
  // frames under MSAA. free-pour checks the exact geometry independently.
  assert(replay.delta<.03&&replay.peak<32,key+' 回看误差 '+JSON.stringify(replay))
  await seek.press('End')
  assert.equal(await q('#freePlay').innerText(),'重播')
  await seek.press('Home')
  assert.equal(await seek.inputValue(),'0')
  await q('#freePlay').click()
  await page.waitForFunction(()=>+document.querySelector('#freeSeek').value>0)
  await q('#freeClear').click()
  assert(await seek.isVisible(),key+' 固定组仍有运动')
  await q('#freeTwin').click()
  assert(await seek.isHidden())
  assert(await q('#freePlay').isDisabled())
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(errors,[])
  console.log(key,reading,'同屏暂停、回看、重播与静止条件通过')
 }
 await page.goto(slug('string'))
 await q('.freeStudio[data-ready="string"]').waitFor()
 assert(await seek.isHidden(),'未标定的周期演示不应显示时间轴')
}finally{await browser.close()}
