import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {catalog,gradeOf,stageOf} from '../src/library.js'
import {groupCatalog} from '../src/subjects.js'
import {cards} from '../scripts/workshops.mjs'
import {availableExhibits} from '../src/showcase.js'
import {activities} from '../src/activities.js'
import {benches,levels,loadBench} from '../src/free-catalog.js'
import {createIndex,purpose,searchIndex,stages} from '../src/discovery.js'

// Use the current source catalogue as the oracle. Include aliases, guide
// terms and investigate/experiment prompts, even for non-lesson matches.
const terms={},words={},courses=new Map(catalog.map(c=>[c.id,c]))
for(const file of readdirSync(new URL('../src/guides/',import.meta.url)).filter(f=>f.endsWith('.js'))){
 const {guides}=await import('../src/guides/'+file)
 for(const [id,guide] of Object.entries(guides))terms[id]=guide.terms.map(([name])=>name)
}
const lessons=catalog.map(({id,title,subject,grade,params,build})=>{
 const {question,steps}=build()
 words[id]={terms:terms[id]||[],words:[...params.map(x=>x.label),...steps.flatMap(x=>[x.title,x.formula])].join(' ')}
 return {id,title,subject,grade,stage:stageOf(grade),gradeLabel:gradeOf(grade),question}
})
const axis=x=>x.a.findIndex((n,i)=>n!==x.b[i])
const inquiry=activities.map(x=>[x.id,x.course,x.title,x.question,courses.get(x.course).params[axis(x)].label])
const studio=[]
for(const [key,{level}] of Object.entries(benches)){
 const {lab,investigations}=await loadBench(key)
 studio.push([key,levels[level],lab.title,lab.slots.map(s=>s.name),investigations.map(x=>[x.id,x.title,x.question,axis(x)])])
}
const domains=groupCatalog(lessons)
const index=createIndex(domains,cards,availableExhibits(lessons),words,{inquiry,studio})
const facets={stage:['gradeFacet',stages],kind:['types',Object.keys(purpose)],domain:['discipline',domains.map(d=>d.id)]}
const primary={stage:'小学',domain:'math',kind:'lesson'}
const biology={stage:'初中',query:'光合作用'}
const base=new URL('../dist/index.html#home',import.meta.url).href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:320,height:860}})
 const errors=[],q=s=>page.locator(s),form=q('form#studyStart'),input=q('#query')
 page.setDefaultTimeout(15000)
 page.on('pageerror',error=>errors.push(error.message))
 page.on('requestfailed',r=>{if(['document','script','stylesheet'].includes(r.resourceType()))errors.push(r.url())})
 const field=name=>form.locator('[name="'+name+'"]')
 const button=(name,value)=>q('#'+facets[name][0]+' [data-option="'+value+'"]')
 async function layout(home){
  const problems=await page.evaluate(home=>{
   const errors=[]
   if(document.documentElement.scrollWidth>innerWidth+1)errors.push('横向滚动')
   const selector=home?'#studyStart select,#studyStart input,#studyStart button':
    '#query,.facet button,.extraFacets select,#finderClear,.finderStatus,.finderResults'
   const elements=[...document.querySelectorAll(selector)]
   const rects=elements.map(e=>e.getBoundingClientRect())
   for(const [i,r] of rects.entries()){
    if(!r.width||!r.height||r.left< -1||r.right>innerWidth+1)errors.push(elements[i].outerHTML.slice(0,110))
    if(home&&rects.slice(i+1).some(s=>s.left<r.right-1&&s.right>r.left+1&&s.top<r.bottom-1&&s.bottom>r.top+1))errors.push('检索控件重叠')
   }
   return errors
  },home)
  assert.deepEqual(problems,[])
 }
 async function start({stage='',domain='',kind='',query=''},enter=false){
  for(const [name,value] of Object.entries({stage,domain,kind}))await field(name).selectOption(value)
  await field('q').fill(query)
  await layout(true)
  if(enter)await field('q').press('Enter')
  else await form.locator('button[type=submit]').click()
  await input.waitFor()
 }
 async function check(state){
  const {query='',stage='',kind='',domain='',topic=''}=state
  // replaceState runs in the input event. Playwright's cached page.url()
  // can still be one change behind when fill() returns.
  const hash=await page.evaluate(()=>location.hash)
  assert.match(hash,/^#discover\?/)
  const params=new URLSearchParams(hash.split('?')[1])
  for(const [key,value] of Object.entries({stage,domain,kind,topic,q:query}))assert.equal(params.get(key)||'',value,key)
  assert.equal(await input.inputValue(),query)
  assert.equal(await q('#topicSelect').inputValue(),topic)
  const rows=searchIndex(index,state)
  assert.equal(await q('.finderStatus h2').textContent(),'找到 '+rows.length+' 项',hash)
  const links=await q('.finderResults [data-found]').evaluateAll(a=>a.map(e=>[e.dataset.found,e.getAttribute('href')]))
  assert.deepEqual(links,rows.slice(0,24).map(r=>[r.id,r.url]),hash)
  // A main facet clears grade/topic and replaces just its own dimension.
  // Recompute what every possible click would return for this keyword.
  for(const [key,[id,choices]] of Object.entries(facets)){
   const options=await q('#'+id+' [data-option]').evaluateAll(buttons=>buttons.map(b=>({
    value:b.dataset.option,count:Number(b.querySelector('small').textContent),active:b.getAttribute('aria-pressed')==='true',
    disabled:b.disabled,label:b.getAttribute('aria-label')
   })))
   assert.deepEqual(options.map(b=>b.value).sort(),['',...choices].sort(),id)
   for(const b of options){
    const expected=searchIndex(index,{query,stage,kind,domain,[key]:b.value}).length
    assert.equal(b.count,expected,hash+' '+key+' '+b.value)
    assert.equal(b.active,b.value===(state[key]||''))
    assert.equal(b.disabled,!!b.value&&!b.active&&expected===0)
    assert(b.label?.includes(expected+' 项'),b.label)
   }
  }
  await layout(false)
  assert.deepEqual(errors,[])
 }
 await page.goto(base)
 await form.waitFor()
 for(const width of [320,390,768,1360]){
  await page.setViewportSize({width,height:860})
  const fractions={...primary,query:'分数'}
  await start(fractions)
  await check(fractions)
  assert.equal(await q('[data-found="fraction"]').count(),1)
  await page.goBack()
  await form.waitFor()
  assert.deepEqual(await form.evaluate(f=>Object.fromEntries(new FormData(f))),{...primary,q:'分数'})
  assert.equal(await q('#levelBar [aria-pressed=true]').getAttribute('data-level'),'小学')

  await start({stage:'初中',query:'电路'},true)
  await check({stage:'初中',query:'电路'})
  await input.fill(biology.query)
  await check(biology)
  await button('stage','高中').click()
  await check({...biology,stage:'高中'})
  await q('#finderClear').click()
  await check({query:biology.query})
  await q('#emptyQuery').click()
  await check({})
  for(const [key,value] of Object.entries(primary))await button(key,value).click()
  for(const topic of ['arithmetic','partsproof']){
   await q('#topicSelect').selectOption(topic)
   await check({...primary,topic})
  }
  await q('#finderClear').click()
  await check({})
  await page.goBack()
  await form.waitFor()
  assert.deepEqual(errors,[])
  console.log(width,'首页检索、回退、改词分面计数、清除与专题切换通过')
 }
}finally{await browser.close()}
