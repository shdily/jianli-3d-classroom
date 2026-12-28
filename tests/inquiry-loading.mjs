import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {activities} from '../src/activities.js'

const base=new URL('../dist/',import.meta.url)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const files=[],errors=[]
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 page.on('request',r=>{
  const name=r.url().split('/').pop()
  if(name.startsWith('inquiry-'))files.push(name)
 })
 const q=s=>page.locator(s)
 for(const id of ['p-bar-case-clearance','m-mixture-blind-pair','h-tree-preorder-range','u-field-cancel']){
  const phase=id[0],x=activities.find(a=>a.id===id)
  files.length=0
  await page.goto(new URL('lesson.html?activity='+id+'#'+x.course,base).href)
  await q('#viewport[data-ready="'+x.course+'"]').waitFor()
  await q('[data-trial="0"][aria-pressed=true]').waitFor()
  assert.equal(await q('#question').innerText(),x.question)
  await q('#inquiryGuide').click()
  assert((await q('.inquiryGuide').innerText()).includes(x.explain))
  assert.equal(await q('.inquiryGuide a').getAttribute('href'),x.source[1])
  assert.equal(files.length,1,files.join(', '))
  const unit=files[0]
  assert(unit.startsWith('inquiry-unit-'+phase+'-'),unit)
  const size=statSync(new URL('assets/'+unit,base)).size
  assert(size<34*1024,unit+' '+size)

  files.length=0
  await page.goto(new URL('index.html#experiments/inquiry/'+phase,base).href)
  await q('[data-inquiry]').first().waitFor()
  assert.equal(files.length,1,files.join(', '))
  assert(files[0].startsWith('inquiry-list-'+phase+'.'),files[0])
  const initial=await q('.inquiryTotal').innerText()
  // Change the query while the first full-text index is being loaded.
  await q('#inquirySearch').evaluate((input,query)=>{
   for(const text of ['__no_such_entry__',query]){
    input.value=text
    input.dispatchEvent(new Event('input',{bubbles:true}))
   }
  },x.explain.slice(0,16))
  await q('[data-inquiry="'+id+'"]').waitFor()
  assert(files.includes(unit),unit)
  assert(files.slice(1).every(f=>f.startsWith('inquiry-unit-'+phase+'-')),files.join(', '))
  await q('#inquirySearch').fill('')
  assert.equal(await q('.inquiryTotal').innerText(),initial)
  console.log(id+' 直达正文 '+size+' 字节，学段目录与全文检索通过')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
