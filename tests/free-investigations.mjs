import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {benches,loadBench} from '../src/free-catalog.js'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const base=new URL('../dist/index.html',import.meta.url)
const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
const q=selector=>page.locator(selector)
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('requestfailed',request=>errors.push(request.url()))
page.setDefaultTimeout(8000)
try{
 for(const slug of process.argv.length>2?process.argv.slice(2):Object.keys(benches)){
  const {lab,investigations}=await loadBench(slug)
  await page.goto(base+'#experiments/free/'+slug+'?task='+investigations[0].id)
  await q('.freeStudio[data-ready="'+slug+'"]').waitFor()
  assert.equal(await q('#freeTask').inputValue(),investigations[0].id)
  assert.equal(await q('#freeTask option').count(),investigations.length+1)
  for(const [i,x] of investigations.entries()){
   await page.setViewportSize({width:i%2?320:1280,height:860})
   if(i)await q('#freeTask').selectOption(x.id)
   assert.equal(await q('#freeCompare strong').textContent(),x.question)
   assert.equal(await q('#freeCompare p').textContent(),x.observe)
   assert.equal(new URLSearchParams(page.url().split('?')[1]).get('task'),x.id)
   for(const key of ['a','b']){
    if(key==='b')await q('[data-setup=b]').click()
    const actual=await page.evaluate(()=>({
     values:[...document.querySelectorAll('[data-slot]')].map(e=>+e.value),
     selected:document.querySelector('[data-setup][aria-pressed=true]')?.dataset.setup,
     readings:[...document.querySelectorAll('.freeMeters strong')].map(e=>e.textContent),
     headline:document.querySelector('.freeData b').textContent,
     lost:document.querySelector('.freeStage canvas').getContext('webgl2').isContextLost()
    }))
    const {headline,readings}=lab.solve(x[key])
    assert.deepEqual(actual,{values:x[key],selected:key,readings:readings.map(([,v])=>String(v)),headline,lost:false},x.id+' '+key)
   }
   await q('#freeReason summary').click()
   const detail=await q('#freeReason').innerText()
   for(const text of [x.explain,x.expected,x.limit])assert(detail.includes(text),x.id)
   assert.equal(await q('#freeReason a').getAttribute('href'),x.source[1])
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),x.id+' 超宽')
   if(i<2&&process.env.REVIEW_STUDIO)await page.screenshot({path:'.cache/free-task-'+slug+i+'.png',fullPage:true})
  }
  await q('#freeRecord').click()
  const last=investigations.at(-1)
  await q('#freeTask').selectOption('')
  await q('#freeClear').click()
  await q('[data-recall="0"]').click()
  assert.equal(await q('#freeTask').inputValue(),last.id)
  assert.equal(await q('[data-setup=b]').getAttribute('aria-pressed'),'true')
  assert.deepEqual(errors,[])
  console.log(lab.title,investigations.length+' 项探究、双条件、结果与参考、记录恢复通过')
 }
}finally{await browser.close()}
