import {chromium} from 'playwright-core'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {benches,loadBench} from '../src/free-catalog.js'

const base=new URL('../dist/index.html',import.meta.url)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('requestfailed',r=>errors.push(r.url()))
 p.setDefaultTimeout(10000)
 const q=s=>p.locator(s)
 const values=()=>q('[data-slot]').evaluateAll(els=>els.map(e=>Number(e.value)))
 for(const key of Object.keys(benches)){
  const {lab,investigations}=await loadBench(key)
  // Exercise a meter label change when the instrument has one.
  const names=v=>lab.solve(v).readings.map(([n])=>n).join('|')
  const x=investigations.find(x=>names(x.a)!==names(x.b))||investigations[0]
  await p.setViewportSize({width:1280,height:848})
  await p.goto(base+'#experiments/free/'+key+'?task='+x.id)
  await q('.freeStudio[data-ready="'+key+'"]').waitFor()
  assert(await q('#freeResults').isHidden())
  const prediction=key+' <假设>\n变化量 > 0 & 其余条件相同'
  await q('#freePrediction').fill(prediction)
  await q('#freeTask').selectOption(investigations.find(o=>o!==x).id)
  assert.equal(await q('#freePrediction').inputValue(),'')
  await q('#freeTask').selectOption(x.id)
  assert.equal(await q('#freePrediction').inputValue(),prediction)
  await q('#freeRecord').click()
  await q('#freePrediction').fill('新的想法')
  assert.equal(await q('.freeGuess').textContent(),'我的预测 · '+prediction)
  await q('#freePin').click()
  assert(await q('#freeRestore').isDisabled())
  await q('[data-setup=b]').click()
  assert.deepEqual(await values(),x.b)
  const slot=x.a.findIndex((v,i)=>v!==x.b[i])
  assert((await q('#freeHint').textContent()).includes(lab.slots[slot].name))
  const a=lab.solve(x.a),b=lab.solve(x.b)
  const fixed=new Map(a.readings),current=new Map(b.readings)
  const rows=await q('#freeResults tbody tr').evaluateAll(els=>els.map(e=>Array.from(e.cells,c=>c.textContent)))
  assert.deepEqual(rows[0],[lab.slots[slot].name,...[x.a,x.b].map(v=>lab.slots[slot].options[v[slot]])])
  for(const n of new Set([...fixed.keys(),...current.keys()])){
   assert.deepEqual(rows.find(row=>row[0]===n),[n,String(fixed.get(n)??'—'),String(current.get(n)??'—')])
  }
  assert.deepEqual(rows.at(-1),['现象',a.headline,b.headline])
  await q('#freePair summary').click()
  await q('#freePair tbody').waitFor()
  assert.deepEqual(await q('#freePair tbody tr').evaluateAll(els=>els.map(e=>Array.from(e.cells,c=>c.textContent))),rows)
  if(process.env.REVIEW_STUDIO&&['p','transient'].includes(key))await q('.freeReference').screenshot({path:'.cache/comparison-'+key+'.png'})
  await q('#freeRestore').click()
  assert.deepEqual(await values(),x.a)
  await q('#freeUndo').click()
  assert.deepEqual(await values(),x.b)
  await q('#freePin').click()
  assert(await q('#freeResults').isHidden())
  await q('[data-pin="0"]').click()
  assert.deepEqual(await values(),x.b)
  await p.setViewportSize({width:320,height:768})
  const i=(slot+1)%lab.slots.length
  await q('[data-slot="'+i+'"]').selectOption({value:String((x.b[i]+1)%lab.slots[i].options.length)})
  assert.match(await q('#freeHint').textContent(),/2 (处|个条件)/)
  assert.equal(await q('#freePair tbody tr').count(),rows.length)
  if(process.env.REVIEW_STUDIO&&['p','transient'].includes(key))await q('#freeCompare').screenshot({path:'.cache/pair-'+key+'-320.png'})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  if(process.env.REVIEW_STUDIO&&['p','transient'].includes(key))await q('.freeReference').screenshot({path:'.cache/comparison-'+key+'-320.png'})
  const [file]=await Promise.all([p.waitForEvent('download'),q('#freeExport').click()])
  const {records,comparison}=JSON.parse(await readFile(await file.path(),'utf8'))
  assert.equal(records.length,1)
  assert.equal(records[0].prediction,prediction)
  assert.deepEqual(comparison.reference.values,x.a)
  assert.deepEqual(comparison.current.values,await values())
  assert.deepEqual(comparison.current.result,lab.solve(await values()))
  await p.reload()
  await q('.freeStudio[data-ready="'+key+'"]').waitFor()
  await q('.freeEntry summary').click()
  assert.equal(await q('.freeGuess').textContent(),'我的预测 · '+prediction)
  assert.equal(await q('#freePrediction').inputValue(),'')
  assert.deepEqual(errors,[])
  console.log(key,x.id,'固定读数、对照、还原、撤销、历史记录及导出通过')
 }
}finally{await browser.close()}
