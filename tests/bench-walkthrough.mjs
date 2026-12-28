import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {loadBench,benches} from '../src/free-catalog.js'

const selected=process.argv.slice(2)
const keys=selected.length?selected:Object.keys(benches).filter(k=>k!=='trigbench')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({offline:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(15000)
 const errors=[],q=s=>p.locator(s)
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('requestfailed',r=>errors.push(r.url()))
 const values=()=>q('[data-slot]').evaluateAll(els=>els.map(e=>+e.value))
 const act=sel=>q(sel).evaluate(b=>{if(!b.offsetWidth||b.disabled)throw Error(b.outerHTML);b.click()})
 const fit=async key=>{
  assert.deepEqual(await p.evaluate(()=>{
   const buttons=[...document.querySelectorAll('.benchWalk button')]
   return [Math.max(0,document.documentElement.scrollWidth-innerWidth),buttons.filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)]
  }),[0,[]],key)
 }
 let total=0,answers=0
 for(const [idx,key] of keys.entries()){
  const {guide,lab,investigations}=await loadBench(key)
  const width=[320,1360,390,768][idx%4]
  const task=investigations[0]
  await p.setViewportSize({width,height:875})
  await p.goto(new URL('../dist/index.html#experiments/free/'+key+'?task='+task.id,import.meta.url).href)
  await q('.freeStudio[data-ready="'+key+'"]').waitFor()
  await q('#freePrediction').fill('预测 '+key)
  await q('.walkStart').click()
  assert.equal(await q('#freeTask').inputValue(),'')
  assert.equal(await q('[data-walk]').count(),guide.steps.length)
  assert.equal(await q('.walkSource').getAttribute('href'),guide.source[1])
  await q(width>980?'.freeTools .benchWalk':'.freeMain .benchWalk').waitFor()
  for(const [i,[,v,meter,prompt,why,quiz]] of guide.steps.entries()){
   if(i)await act('.walkNext')
   assert.equal(await q('.walkPrompt').textContent(),prompt)
   assert.equal(await q('[data-walk="'+i+'"]').getAttribute('aria-pressed'),'true')
   if(quiz){
    assert.deepEqual(await values(),guide.steps[i-1][1])
    assert.equal(await q('.walkResult output').count(),0)
    assert(await q('.walkCompare').isHidden())
    assert.equal(await q('.walkCompare button').count(),0)
    assert(await q('.walkNext').isDisabled())
    const guess=i===1?1-quiz[2]:quiz[2]
    await act('.walkAnswers button:nth-child('+(guess+1)+')')
    assert.equal(await q('.walkAnswers .walkCorrect').textContent(),quiz[quiz[2]])
    assert.equal(await q('.walkFeedback').textContent(),guess===quiz[2]?'预测正确':'再看一次，答案是「'+quiz[quiz[2]]+'」')
    assert.equal(await q('.walkAnswers button:disabled').count(),2)
    answers++
   }
   assert.deepEqual(await values(),v,key+' '+i)
   assert.equal(await q('.walkResult output').textContent(),lab.solve(v).readings[meter].slice(0,2).join(' · '))
   assert.equal(await q('.walkResult p').textContent(),why)
   if(i){
    const previous=guide.steps[i-1][1],axis=v.findIndex((n,j)=>n!==previous[j])
    const {name,options}=lab.slots[axis]
    const [label]=lab.solve(v).readings[meter]
    const before=new Map(lab.solve(previous).readings).get(label)??'上一步无此读数'
    assert.deepEqual(await q('.walkCompare strong').allTextContents(),[options[previous[axis]],options[v[axis]]])
    assert((await q('.walkCompare span').textContent()).includes(name))
    await act('.walkCompare button:first-of-type')
    assert.deepEqual(await values(),previous)
    assert.equal(await q('.walkResult output').textContent(),label+' · '+before)
    assert.equal(await q('.walkCompare button:first-of-type').getAttribute('aria-pressed'),'true')
    await act('.walkCompare button:last-of-type')
    assert.deepEqual(await values(),v)
    assert.equal(await q('.walkResult output').textContent(),lab.solve(v).readings[meter].slice(0,2).join(' · '))
    assert.equal(await q('.walkResult p').textContent(),why)
   }else assert(await q('.walkCompare').isHidden())
   await fit(key+' '+i)
   if(process.env.REVIEW_STUDIO&&i===1&&(selected.length||['p','m','plates','beatsbench','clockwork','pipes','sampling','fringe'].includes(key))){
    mkdirSync('.cache',{recursive:true})
    await q('.benchWalk').screenshot({path:'.cache/walk-'+key+'-'+width+'.png'})
   }
   total++
  }
  await act('[data-walk="1"]')
  assert.deepEqual(await values(),guide.steps[0][1])
  assert.equal(await q('.walkResult output').count(),0)
  await act('.walkPrev')
  await act('.walkExit')
  assert.equal(await q('#freeTask').inputValue(),task.id)
  assert.equal(await q('#freePrediction').inputValue(),'预测 '+key)
  assert.deepEqual(await values(),task.a)
  await act('.walkStart')
  await act('[data-walk="5"]')
  await act('.walkNext')
  assert.deepEqual(await values(),guide.steps[5][1])
  assert(await q('.walkBody').isHidden())
  await act('.walkStart')
  await q('[data-slot="0"]').selectOption(String((guide.steps[0][1][0]+1)%lab.slots[0].options.length))
  assert(await q('.walkBody').isHidden())
  assert.deepEqual(errors,[],key)
  console.log(key,width,'逐步预测、复现、回到原探究与手动接管通过')
 }
 console.log(keys.length+' 台 · '+total+' 步 · '+answers+' 次作答')
}finally{await browser.close()}
