import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const base=new URL('../dist/lesson.html',import.meta.url).href
const errors=[]
try{
 const page=await browser.newPage({offline:true,viewport:{width:1340,height:856},reducedMotion:'reduce'})
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>errors.push(e.message))
 // Observe the real audio feeding the output. Leave the synthesis graph,
 // context, oscillator clocks and speaker connection intact.
 await page.addInitScript(()=>{
  window.tones=[]
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(target,...ports){
   const result=connect.call(this,target,...ports)
   if(target!==this.context.destination)return result
   const ctx=this.context,analyse=ctx.createAnalyser()
   analyse.fftSize=8192
   analyse.smoothingTimeConstant=0
   connect.call(this,analyse)
   const spectrum=new Float32Array(analyse.frequencyBinCount)
   const record={hz:0,peak:-Infinity,current:-Infinity,age:0}
   window.tones.push(record)
   const start=ctx.currentTime
   const sample=()=>{
    analyse.getFloatFrequencyData(spectrum)
    let at=0
    for(let i=1;i<spectrum.length;i++)if(spectrum[i]>spectrum[at])at=i
    record.current=spectrum[at]
    record.age=ctx.currentTime-start
    if(record.current>record.peak&&record.age>.07&&at>0){
     // Refine the FFT peak between neighboring bins in log amplitude.
     const l=spectrum[at-1],r=spectrum[at+1]
     const delta=.5*(l-r)/(l+r-2*spectrum[at])
     record.hz=(at+(Number.isFinite(delta)?delta:0))*ctx.sampleRate/analyse.fftSize
     record.peak=record.current
    }
    if(record.age<2.2)requestAnimationFrame(sample)
   }
   requestAnimationFrame(sample)
   return result
  }
 })
 const open=async id=>{
  await page.goto(base+'#'+id)
  await page.locator('#viewport[data-ready="'+id+'"]').waitFor()
 }
 const count=()=>page.evaluate(()=>window.tones.length)
 const check=async (frequency,trigger,studio=false)=>{
  const before=await count()
  await trigger()
  await page.waitForFunction(i=>window.tones[i]?.hz>0&&window.tones[i].age>.17,before)
  const sample=await page.evaluate(i=>window.tones[i],before)
  assert.ok(Math.abs(sample.hz-frequency)<3,'实测 '+sample.hz+' Hz，期望 '+frequency)
  assert.ok(sample.peak>-90,'应有音频信号')
  assert.ok((await page.textContent(studio?'.freeMeters':'#pitch')).includes(frequency.toFixed(1)+' Hz'))
  assert.equal(await page.locator(studio?'[data-pipe][aria-pressed=true]':'#toneKeys [aria-pressed=true]').count(),1)
  return sample
 }
 const press=n=>()=>page.click('[data-tone="'+n+'"]')
 const audition=async hz=>{
  await check(hz,()=>page.click('#play'))
  await page.click('#play')
  await check(hz,()=>page.click('#chapters [data-step="1"]'))
  await check(hz,()=>page.locator('#timeline').press('ArrowRight'))
  await page.click('#muteInstrument')
  const before=await count()
  await page.click('#chapters [data-step="0"]')
  assert.equal(await count(),before,'静音后切换步骤不发声')
  await check(hz,()=>page.click('#muteInstrument'))
 }
 const slide=v=>()=>page.locator('[data-idx="1"]').evaluate((e,v)=>{
  e.value=v
  e.dispatchEvent(new Event('input',{bubbles:true}))
 },v)
 const fit=async()=>{
  for(const width of [320,390,540,768,960,1340]){
   await page.setViewportSize({width,height:855})
   const issues=await page.evaluate(()=>{
    const strip=document.querySelector('#toneStrip'),bounds=strip.getBoundingClientRect()
    const boxes=[...strip.querySelectorAll('button,output')].map(e=>e.getBoundingClientRect())
    const failed=[]
    if(document.documentElement.scrollWidth>innerWidth+1)failed.push('横向溢出')
    for(const [i,r] of boxes.entries()){
     if(r.x<bounds.x-1||r.right>bounds.right+1||r.width<22)failed.push('不可点击 '+i)
     for(const p of boxes.slice(i+1)){
      if(r.right>p.x+.5&&p.right>r.x+.5&&r.bottom>p.y+.5&&p.bottom>r.y+.5)failed.push('重叠 '+i)
     }
    }
    const read=document.querySelector('#pitch')
    if(read.scrollWidth>read.clientWidth+1)failed.push('频率溢出')
    return failed
   })
   assert.deepEqual(issues,[],width+'px · '+issues.join('，'))
  }
 }
 await open('xylophone')
 assert.equal(await count(),0,'进课前不自行发声')
 assert.equal(await page.locator('[data-tone]').count(),8)
 await audition(523.2511)
 await check(523.2511,()=>page.click('#listen'))
 await check(1046.5023,press(8))
 await check(1046.5023,press(8))
 await check(1046.5023,slide(1))
 await check(1046.5023,slide(3))
 await fit()
 await open('panpipes')
 assert.equal(await page.locator('[data-tone]').count(),8)
 await audition(261.6256)
 await check(261.6256,press(1))
 await check(784.8767,slide(2))
 await check(1308.1278,slide(3))
 await fit()
 await open('guitar')
 assert.equal(await page.locator('[data-tone]').count(),13)
 await audition(110)
 await check(110,press(0))
 await check(220,press(12))
 await check(220*Math.sqrt(48/64),slide(48))
 await page.click('#muteInstrument')
 await page.waitForFunction(()=>window.tones.at(-1).current < -100)
 const n=await count()
 await press(5)()
 assert.equal(await page.locator('[data-tone="5"]').getAttribute('aria-pressed'),'true')
 assert.equal(await count(),n,'静音时选品只能更新模型')
 await check(110*2**(5/12)*Math.sqrt(.75),()=>page.click('#listen'))
 await fit()
 await open('cylinder')
 assert.equal(await page.locator('#toneStrip').isVisible(),false)
 await page.goto(new URL('../dist/index.html#experiments/free/pipes',import.meta.url).href)
 await page.locator('.freeStudio[data-ready=pipes]').waitFor()
 assert.equal(await count(),0,'进实验室前不自行发声')
 const key=n=>()=>page.click('[data-pipe="'+n+'"]')
 await check(343/(4*.5),key(1),true)
 await check(343/(4*.5),key(1),true)
 await check(343/(2*.5),()=>page.selectOption('[data-slot="5"]','0'),true)
 await check(343/(2*.2),key(5),true)
 await page.click('#freeMute')
 await page.waitForFunction(()=>window.tones.at(-1).current < -100)
 const muted=await count()
 await key(2)()
 assert.equal(await count(),muted)
 await check(343/(2*.45),()=>page.click('#freeMute'),true)
 await page.click('#freeClear')
 assert.equal(await page.locator('[data-pipe]:disabled').count(),5)
 await page.waitForFunction(()=>window.tones.at(-1).current < -100)
 await page.click('.freeBenches a[href$="/p"]')
 await page.locator('.freeStudio[data-ready=p]').waitFor()
 assert.deepEqual(errors,[])
 console.log('试听通过 · 木琴、排箫、吉他、自制管乐器的频谱、读数、重奏、开闭管、静音和切换')
}finally{await browser.close()}
