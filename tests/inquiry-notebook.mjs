import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {activities} from '../src/activities.js'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[],q=s=>p.locator(s)
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>errors.push(e.message))
 const check=async()=>{
  const resized=await p.evaluate(()=>[...document.querySelectorAll('dialog[open],.popbody,.trialBook,.trialField,.trialActions,.inquiryControls')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className))
  assert.deepEqual(resized,[])
 }
 for(const [id,width,title] of [['p-circuit-filament-ends',375,'观察单'],['m-pipe-overblow',1280,'实验记录'],['h-carbon-angle-projection',960,'实验记录'],['u-watch-drift',320,'实验手记']]){
  const x=activities.find(x=>x.id===id)
  assert(x,id)
  await p.setViewportSize({width,height:845})
  await p.goto(new URL('../dist/lesson.html?activity='+id+'#'+x.course,import.meta.url).href)
  await q('[data-trial="0"][aria-pressed=true]').waitFor()
  const open=async()=>{
   await q('#inquiryBook').click()
   assert((await q('dialog h2').textContent()).startsWith(title))
   assert(!(await q('dialog').innerText()).includes(x.expected))
   await check()
  }
  await open()
  const field=name=>q('.trialBook textarea[name="'+name+'"]')
  const values={prediction:'我的推测 <em>'+id+'</em>',a:'记录甲',b:'记录乙\n第二行',result:'两次对照后的结论'}
  for(const name in values)assert.equal(await field(name).inputValue(),'')
  await field('prediction').fill(values.prediction)
  await field('a').fill(values.a)
  assert.equal(await q('.trialField[aria-current]').getAttribute('data-field'),'a')
  if(process.env.REVIEW_BOOK)await p.screenshot({path:'.cache/book-'+id+'.png'})
  await q('#trialBack').click()
  await q('[data-trial="1"]').click()
  await open()
  assert.equal(await q('.trialField[aria-current]').getAttribute('data-field'),'b')
  await field('b').fill(values.b)
  await field('result').fill(values.result)
  await q('#trialBack').click()
  await q('#inquiryGuide').click()
  for(const value of Object.values(values))assert((await q('.trialNotes').textContent()).includes(value))
  assert.equal(await q('.trialNotes em').count(),0)
  assert((await q('.inquiryGuide').innerText()).includes(x.explain))
  await q('#inquiryNote').fill('我的核对笔记')
  await p.reload()
  await q('[data-trial="0"][aria-pressed=true]').waitFor()
  await open()
  for(const [key,value] of Object.entries(values))assert.equal(await field(key).inputValue(),value)
  const [file]=await Promise.all([p.waitForEvent('download'),q('#trialDownload').click()])
  assert.equal(file.suggestedFilename(),id+'.txt')
  const text=await readFile(await file.path(),'utf8')
  for(const value of [...Object.values(values),x.title,x.source[1],x.observe,'我的核对笔记'])assert(text.includes(value))
  console.log(id,width,'分学段记录、条件切换、本机恢复和导出通过')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
