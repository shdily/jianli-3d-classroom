import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {catalog,stageOf} from '../src/library.js'
import {comparisonFor,principleGuide} from '../src/principle-guide.js'

// Exercise the published scripts offline, including a tiny device and
// restoration after the live model has rebuilt with one changed parameter.
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[],requests=[]
 p.setDefaultTimeout(14000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>requests.push(r.url()))
 const sel=s=>p.locator(s)
 const params=()=>sel('.param input').evaluateAll(list=>list.map(el=>+el.value))
 const base=new URL('../dist/lesson.html',import.meta.url).href
 const entries=[['xylophone',320],['panpipes',390],['guitar',1024],['derivative',1420],['fraction',768],['piston',360],['chloroplast',390],['methane',1024]]
 for(const [id,width] of entries){
  await p.setViewportSize({width,height:850})
  await p.goto(base+'#'+id)
  await p.waitForSelector('#viewport[data-ready="'+id+'"]')
  const c=catalog.find(x=>x.id===id)
  const level=stageOf(c.grade)
  assert.equal(await sel('#app').getAttribute('data-level'),level)
  assert.equal(await sel('#whyStep').getAttribute('aria-expanded'),'false')
  if(id==='xylophone')assert(!requests.some(x=>x.includes('principle-guide.')))
  const a=await params(),{b}=comparisonFor(c,a)
  const guide=principleGuide(c,a,0)
  await sel('#whyStep').click()
  await sel('#switchReading[data-sample="A"]').waitFor()
  for(const text of Object.values(guide))assert((await sel('#stepReading').textContent()).includes(text),id)
  assert.equal(await sel('.readingPair div').count(),c.grade>9?2:0)
  if(id==='guitar'){
   const readings=await sel('.readingPair span').allTextContents()
   assert.notEqual(readings[0],readings[1])
   assert.match(await sel('.readingAction small').textContent(),/对照第 . 步/)
  }
  if(id==='chloroplast')assert.deepEqual(await sel('.readingPair span').allTextContents(),[a,b].map(v=>c.build(v).steps[v[0]-1].formula))
  if(id==='methane'){
   assert.match(await sel('.readingAction small').textContent(),/键角保持不变/)
   assert.deepEqual(await sel('.readingPair span').allTextContents(),[a,b].map(v=>c.build(v).steps[3].formula))
  }
  if(level==='大学'){
   await sel('#stepReading summary').click()
   assert.equal(await sel('#stepReading details p').innerText(),c.limit)
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),id+' 溢出')
  await sel('#switchReading').click()
  await sel('#switchReading[data-sample="B"]').waitFor()
  assert.deepEqual(await params(),b,id)
  if(level==='大学')assert(await sel('#stepReading details p').isVisible())
  assert.equal(await sel('.formula').textContent(),c.build(b).steps[0].formula)
  await sel('#switchReading').click()
  await sel('#switchReading[data-sample="A"]').waitFor()
  assert.deepEqual(await params(),a,id)
  assert.equal(await sel('.formula').textContent(),c.build(a).steps[0].formula)
  await sel('.next').click()
  assert.equal(await sel('#whyStep').getAttribute('aria-expanded'),'false')
  await sel('#whyStep').click()
  await sel('#switchReading').waitFor()
  assert((await sel('.readingCue').textContent()).includes(principleGuide(c,a,1).observe),id)
  await sel('[data-tab="2"]').click()
  assert(await sel('#clip').isVisible(),id)
  await sel('[data-tab="0"]').click()
  assert(!await sel('#stepReading').isVisible(),id)
 }
 assert.deepEqual(errors,[])
 assert(!requests.some(x=>/^https?:/.test(x)))
 console.log('分学段原理卡 · 四学段、六尺寸、按需加载、单变量对照与恢复、切步及笔记通过')
}finally{await browser.close()}
