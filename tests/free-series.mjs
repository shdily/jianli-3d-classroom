import {chromium} from 'playwright-core'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {benches,loadBench} from '../src/free-catalog.js'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 page.setDefaultTimeout(10000)
 const q=s=>page.locator(s)
 const settings=()=>q('[data-slot]').evaluateAll(items=>items.map(e=>+e.value))
 const choices=q('#freeSeries select'),rows=q('.seriesRows button')
 const subset=process.argv.slice(2)
 for(const key of subset.length?subset:Object.keys(benches)){
  const {lab,investigations}=await loadBench(key)
  const {slots}=lab
  const task=investigations[0],axis=task.a.findIndex((v,i)=>task.b[i]!==v)
  await page.setViewportSize({width:1280,height:850})
  await page.goto(new URL('../dist/index.html#experiments/free/'+key+'?task='+task.id,import.meta.url).href)
  await q('.freeStudio[data-ready="'+key+'"]').waitFor()
  assert.equal(await rows.count(),0)
  await q('#freePin').click()
  await q('#freeSeries summary').click()
  await rows.first().waitFor()
  assert.equal(await choices.first().inputValue(),String(axis))
  assert.equal(await rows.count(),slots[axis].options.length)
  if(process.env.REVIEW_STUDIO)await q('#freeSeries').screenshot({path:'.cache/series-'+key+'.png'})
  await rows.nth(task.b[axis]).click()
  assert.deepEqual(await settings(),task.b)
  assert.deepEqual(await q('.freeMeters strong').allTextContents(),lab.solve(task.b).readings.map(([,v])=>String(v)))
  assert.equal(await q('.seriesRows [aria-pressed=true]').getAttribute('data-series'),String(task.b[axis]))
  assert.equal(await q('#freePin').getAttribute('aria-pressed'),'true')
  await q('#freeUndo').click()
  assert.deepEqual(await settings(),task.a)
  await page.setViewportSize({width:320,height:790})
  const index=(axis+1)%slots.length
  await choices.first().selectOption(String(index))
  await q('[data-setup=b]').click()
  const expected=slots[index].options.map((option,i)=>{
   const values=task.b.slice()
   values[index]=i
   const {headline,readings}=lab.solve(values)
   return {option,values,headline,readings}
  })
  const labels=[...new Set(expected.flatMap(r=>r.readings.map(([name])=>name)))]
  assert.deepEqual(await choices.last().locator('option').allTextContents(),labels)
  for(const [i,label] of labels.entries()){
   await choices.last().selectOption(String(i))
   assert.deepEqual(await q('.seriesRows strong').allTextContents(),expected.map(r=>String(new Map(r.readings).get(label)??'—')))
   assert.deepEqual(await q('#freeSeries button,#freeSeries label').evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.innerText)),[],key)
  }
  if(process.env.REVIEW_STUDIO)await q('#freeSeries').screenshot({path:'.cache/series-'+key+'-320.png'})
  const [file]=await Promise.all([page.waitForEvent('download'),q('.seriesControls button').click()])
  const data=JSON.parse(await readFile(await file.path(),'utf8'))
  assert.deepEqual(data.series,expected)
  assert.equal(data.selected,task.b[index])
  assert.equal(data.observe,labels.at(-1))
  assert.deepEqual(data.fixed,slots.flatMap((s,i)=>i===index?[]:[[s.name,s.options[task.b[i]]]]))
  assert.deepEqual(data.source,lab.source)
  assert.equal(await q('#freeExport').isDisabled(),true)
  await q('#freeTask').selectOption('')
  assert.equal(await choices.first().inputValue(),'0')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(errors,[])
  console.log(key,'逐档读数、切换、固定、撤销、窄屏和导出通过')
 }
}finally{await browser.close()}
