import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {chapters} from '../src/free/trig-tour.js'
import {lab} from '../src/free/trigbench.js'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('requestfailed',r=>errors.push(r.url()))
 const q=selector=>page.locator(selector)
 const values=()=>q('[data-slot]').evaluateAll(fields=>fields.map(s=>Number(s.value)))
 const run=q('[data-run]'),chapter=i=>q('[data-chapter="'+i+'"]')
 const base=new URL('../dist/index.html#experiments/free/trigbench',import.meta.url)
 await page.goto(new URL('../dist/index.html#discover?stage=高中&q=正弦函数',import.meta.url).href)
 await q('.foundBenches a[href$="/trigbench"]').click()
 assert.equal(await page.evaluate(()=>location.href),base.href)
 await q('.freeStudio[data-ready=trigbench]').waitFor()
 assert.equal(await q('[data-chapter]').count(),8)
 for(const width of [1360,320]){
  await page.setViewportSize({width,height:888})
  await q(width>980?'.freeTools .trigTour':'.freeMain .trigTour').waitFor()
  for(const [i,[,preset,question]] of chapters.entries()){
   await chapter(i).click()
   assert.deepEqual(await values(),preset)
   assert.equal(await q('.tourProof b').textContent(),question)
   assert.equal(await chapter(i).getAttribute('aria-pressed'),'true')
   assert((await q('.trigTour output').textContent()).includes(lab.solve(preset).headline))
   assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'true')
   await q('#freeSeek').press('End')
   if(i===1){
    await q('#freeSeek').evaluate(el=>{el.value='250';el.dispatchEvent(new Event('input'))})
    assert.equal(await q('.tourPoint').textContent(),'动点　x ≈ 1.571　f(x) ≈ 1')
    await q('#freeFront').click()
    const frame=await q('.freeFrame').screenshot()
    await q('#freeTop').click()
    assert(!frame.equals(await q('.freeFrame').screenshot()))
    assert.equal(await q('#freeFront').getAttribute('aria-pressed'),'false')
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   assert.deepEqual(await q('.trigTour button').evaluateAll(bs=>bs.filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)),[])
  }
  for(const [cut,count] of [[5,1],[7,2],[8,2],[9,1],[10,0]]){
   await q('[data-cut="'+cut+'"]').click()
   assert.equal((await values())[5],cut)
   assert((await q('.trigTour output').textContent()).includes(count+' 个交点'))
   assert.equal(await q('.freeMeters strong').last().textContent(),count+' 个')
  }
  await q('[data-cut="8"]').click()
  await q('#freeSeek').press('End')
  if(process.env.REVIEW_STUDIO)await q('.freeGrid').screenshot({path:'.cache/tour-'+width+'.png'})
  await run.click()
  assert.equal(await run.getAttribute('aria-pressed'),'true')
  await q('#freePlay').click()
  assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'false')
  await q('#freeSeek').evaluate(el=>{
   el.value=String(+el.max-1)
   el.dispatchEvent(new Event('input'))
  })
  await q('#freePlay').click()
  await q('[data-chapter="1"][aria-pressed=true]').waitFor({timeout:10000})
  assert.deepEqual(await values(),chapters[1][1])
  await q('[data-slot="0"]').selectOption('3')
  assert.equal(await run.getAttribute('aria-pressed'),'false')
  assert.equal(await q('.tourProof b').textContent(),'自由搭配')
  await q('#freeTask').selectOption({index:1})
  await q('#freeTwin').click()
  await chapter(4).click()
  assert.equal(await q('#freeTwin').getAttribute('aria-pressed'),'false')
  assert.equal(await q('#freeTask').inputValue(),'')
  assert.deepEqual(await values(),chapters[4][1])
  console.log(width,'八步、正俯投影、截面边界、暂停续讲和自由调参通过')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
