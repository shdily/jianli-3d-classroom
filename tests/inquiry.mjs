import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {activities} from '../src/activities.js'
import {catalog} from '../src/library.js'

const base=new URL('../dist/',import.meta.url)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const widths=[360,1340,940,320],ids=['p-half-hour','m-pipe-overblow','h-complementary-launches','u-watch-drift']
try{
 const page=await browser.newPage({viewport:{width:1340,height:860},offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.setDefaultTimeout(10000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 const q=s=>page.locator(s)
 const tick=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const check=async()=>{
  await tick()
  const diff=await page.evaluate(()=>Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth)
  assert(diff<=1,page.url()+' overflow by '+diff)
 }
 const shot=async name=>{if(process.env.REVIEW_INQUIRY)await page.screenshot({path:'.cache/inquiry-'+name+'.png',fullPage:true})}
 for(const [i,id] of ids.entries()){
  const x=activities.find(entry=>entry.id===id)
  const course=catalog.find(c=>c.id===x.course)
  await page.setViewportSize({width:widths[i],height:835})
  await page.goto(new URL('index.html#experiments',base).href)
  await q('.inquiryLink').click()
  await q('.inquiryFilters a[href$="/'+id[0]+'"]').click()
  const group=activities.filter(entry=>entry.id[0]===id[0])
  // Another grade can already have the same first page length during a hash change.
  await q('[data-inquiry="'+group[0].id+'"]').waitFor()
  assert.equal(await q('[data-inquiry]').count(),Math.min(16,group.length))
  while(await q('#inquiryMore').isVisible())await q('#inquiryMore').click()
  assert.deepEqual(await q('[data-inquiry]').evaluateAll(list=>list.map(e=>e.dataset.inquiry)),group.map(e=>e.id))
  await check()
  await q('#inquirySearch').fill(x.title)
  await q('[data-inquiry="'+id+'"]').click()
  await q('#viewport[data-ready="'+x.course+'"]').waitFor()
  await q('[data-trial="0"][aria-pressed=true]').waitFor()
  await check()
  assert.equal(await q('#question').innerText(),x.question)
  assert.equal(await q('#play').getAttribute('data-state'),'paused')
  for(const a of [1,0]){
   const v=a?x.b:x.a
   await q('[data-trial="'+a+'"]').click()
   await q('[data-trial="'+a+'"][aria-pressed=true]').waitFor()
   assert.deepEqual(await q('[data-idx]').evaluateAll(nodes=>nodes.map(e=>+e.value)),v)
   assert((await q('.trialBoard .formula').textContent()).endsWith(course.build(v).steps[x.step].formula))
   await check()
  }
  await shot(id)
  await q('#inquiryGuide').click()
  const details=await q('.inquiryGuide').innerText()
  for(const text of [x.explain,x.expected,x.limit,x.source[0]])assert(details.includes(text),x.id+' '+text)
  assert.equal(await q('.inquiryGuide a').getAttribute('href'),x.source[1])
  await q('#inquiryNote').fill(x.id+' 记录')
  await check()
  await shot(id+'-guide')
  await q('#close').click()
  await q('[data-tab="0"]').click()
  assert(await q('.talk').isVisible())
  await q('#inquiryTab').click()
  await q('#inquiryGuide').click()
  assert.equal(await q('#inquiryNote').inputValue(),id+' 记录')
  await q('#close').click()
  await q('.inquiryControls a').click()
  await q('.inquiryFilters [aria-current="page"][href$="/'+id[0]+'"]').waitFor()
 }
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.goto(new URL('lesson.html?activity=p-half-hour#clock',base).href)
 await q('#viewport[data-ready="clock"]').waitFor()
 await q('#play[data-state="preview"]').waitFor()
 await page.waitForFunction(()=>+document.querySelector('#timeline').value>3000)
 await q('[data-trial="1"]').click()
 await q('[data-trial="1"][aria-pressed=true]').waitFor()
 await page.waitForFunction(()=>document.querySelector('#play').dataset.state==='paused',null,{timeout:35000})
 assert.equal(await q('#timeline').inputValue(),'4000')
 assert.equal(await q('#inquiryTab').getAttribute('aria-pressed'),'true')
 await q('#play').click()
 await page.waitForFunction(()=>+document.querySelector('#timeline').value<3900)
 await q('#play').click()
 await q('[data-tab="0"]').click()
 assert.equal(await q('#question').textContent(),catalog.find(c=>c.id==='clock').build(activities.find(t=>t.id==='p-half-hour').b).question)
 assert.deepEqual(errors,[])
 console.log('四学段探究入口、分批浏览、条件切换、讲解、笔记和出处通过')
}finally{await browser.close()}
