// End-to-end acceptance of the static classroom, with networking disabled.
// No mocks of the renderer, the study guide, the quiz or the part index.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {catalog,stageOf} from '../src/library.js'
import {exhibits} from '../src/showcase.js'
import {domains} from '../src/subjects.js'
import {verifyCourse,registered} from '../scripts/quality.mjs'
import {nextModel} from '../src/rotation.js'
const base=new URL('../dist/',import.meta.url).href
const evidence=await registered('evidence','evidence'),guides=await registered('guides','guides')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const issues=[]
const context=await browser.newContext({reducedMotion:'reduce',deviceScaleFactor:1,viewport:{width:1360,height:824},offline:true})
const page=await context.newPage()
page.setDefaultTimeout(12000)
page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
page.on('requestfailed',r=>issues.push([r.url(),r.failure()]))
page.on('pageerror',e=>issues.push([page.url().split('#').pop(),e.message]))
page.on('console',m=>{if(m.type()==='error')issues.push([page.url().split('#').pop(),m.text().slice(0,200)])})
const q=s=>page.locator(s)
const tick=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
async function fits(){
 const [doc,screen]=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth])
 assert(doc<=screen+1,'横向溢出 '+doc+'/'+screen+' '+page.url().split('/').pop())
}
function rotation(){
 const ids=exhibits.map(e=>e.id)
 let state,seen=new Set()
 for(let i=0;i<ids.length*100;i++){
  const prev=state?.id
  state=nextModel(ids,state,undefined,()=>.435)
  assert(!seen.has(state.id));assert.notEqual(state.id,prev);seen.add(state.id)
  if(seen.size===ids.length)seen.clear()
 }
}
async function landing(){
 rotation()
 const order=[]
 for(let i=0;i<exhibits.length;i++){
  if(i===0)await page.goto(base+'index.html')
  else await page.reload()
  await q('#heroViewport canvas').waitFor()
  order.push(await q('#exhibit').getAttribute('data-scene'))
  assert.equal(await q('.heroFallback').isVisible(),false)
 }
 assert.equal(new Set(order).size,exhibits.length)
 const pictures=()=>q('.fieldCard img').evaluateAll(list=>list.map(el=>el.getAttribute('src')))
 const before=await pictures()
 await q('#newArt').click()
 const after=await pictures()
 assert.equal(after.length,domains.length)
 assert.equal(new Set([...before,...after]).size,domains.length*2)
 await q('.fieldCard img').evaluateAll(list=>Promise.all(list.map(o=>o.decode())))
 for(const [i,model] of exhibits.entries()){
  await q('#selectScene').click()
  await q('[data-pick="'+i+'"]').click()
  await q('#exhibit[data-scene="'+model.id+'"] #heroViewport:not([aria-busy]) canvas').waitFor()
  assert.equal(await q('.intro h1').textContent(),model.name)
  if(model.id==='watch')assert.equal(await q('[data-mode="cut"]').getAttribute('aria-pressed'),'true')
  assert((await q('.feature b').textContent()).startsWith(stageOf(catalog.find(c=>c.id===model.id).grade)))
  assert.equal(await q('.partsLink').getAttribute('href'),'./lab.html#'+model.id)
  for(const mode of ['shell','flow','cut']){
   await q('[data-mode="'+mode+'"]').click()
   await tick()
  }
  await q('.separate').click()
  assert.equal(await q('.separate').getAttribute('aria-pressed'),'true')
  await q('.heroReset').click()
 }
 for(const width of [320,390,768,1024,1590]){
  await page.setViewportSize({width,height:812})
  await tick();await fits()
 }
 await page.goto(base+'index.html#labs')
 await q('.labVisual').first().waitFor()
 assert.equal(await q('.labVisual').count(),exhibits.length)
 await fits()
 console.log('首页通过 · '+order.join(' / ')+' 和 '+after.length*2+' 张学科封面')
}
async function lesson(c,i){
 const id=c.id
 if(!i)await page.goto(base+'lesson.html#'+id)
 else await page.evaluate(id=>{location.hash=id},id)
 await q('#viewport[data-ready="'+id+'"]').waitFor()
 if(i%20===0)await fits()
 const guide=guides[id]
 const spec={id,title:c.title,steps:c.build().steps,terms:guide.terms.length,claim:guide.check[1],
  test:verifyCourse(c).example,answer:c.quiz[2],tech:!!evidence[id]}
 await page.evaluate(async spec=>{
  const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
  const check=(ok,s)=>{if(!ok)throw Error(spec.id+' · '+s)}
  const next=()=>new Promise(r=>requestAnimationFrame(()=>r()))
  const wait=async fn=>{
   const start=performance.now()
   while(!fn()){check(performance.now()-start<8600,'等待超时 '+fn.toString());await next()}
  }
  const click=s=>{check($(s),'找不到 '+s);$(s).click()}
  const input=(s,x)=>{const el=$(s);el.value=x;el.dispatchEvent(new Event('input',{bubbles:true}))}
  check($('h1').textContent===spec.title,'课名')
  check(all('#viewport canvas').length===1&&$('#fallback').hidden,'上下文或渲染器')
  for(const [j,step] of spec.steps.entries()){
   input('#timeline',j*1000+531)
   await next()
   check($('.caption').textContent===step.body,'讲解 '+j)
   check($('.formula').textContent===step.formula,'算式 '+j)
  }
  input('#timeline',4000)
  click('#guide')
  await wait(()=>$('.termCard'))
  check(all('.termCard').length===spec.terms,'图鉴术语')
  click('[data-guide="1"]')
  await wait(()=>all('.capture img').length===2)
  const frames=all('.capture img')
  await Promise.all(frames.map(x=>x.decode()))
  check(frames.every(x=>x.naturalWidth===640&&x.naturalHeight>0),'对照视图')
  input('.both input',36)
  await next()
  check($('.both output').textContent==='36%','同步对照')
  click('[data-guide="2"]')
  click('[data-verdict="'+(spec.claim?0:1)+'"]')
  check($('.reason').textContent.includes('判断正确'),'判断误区')
  click('[data-guide="3"]')
  input('#guideNotes','用另一组参数再验证一次。')
  click('#endStudy')
  click('#source')
  check(all('.derivation li').length===4,'核对记录')
  if(spec.tech)await wait(()=>$('#technical .evidence a'))
  click('#close')
  click('[data-tab="3"]')
  for(const [n,x] of spec.test.entries())input('[data-idx="'+n+'"]',x)
  await next();await next()
  click('.next')
  check($('.challenge strong')?.textContent.includes('挑战成功'),'挑战输入 '+spec.test)
  click('[data-tab="1"]')
  click('[data-answer="'+spec.answer+'"]')
  check($('.choice.correct')&&$('.explain').textContent.includes('答对了'),'练习判分')
  const log=JSON.parse(localStorage.getItem('jl3.history'))[spec.id]
  check(log.correct&&log.finished&&log.mission&&log.judged&&log.transfer,'学习记录')
  check(!/(?:NaN|undefined|Infinity|\[object Object\])/.test(document.body.innerText),'非数字')
 },spec)
 if(issues.length)assert.deepEqual(issues,[])
}
try{
 await landing()
 await page.setViewportSize({width:1320,height:855})
 const selected=new Set(process.argv.slice(2))
 const target=catalog.filter(c=>!selected.size||selected.has(c.id))
 for(const [i,c] of target.entries()){
  await lesson(c,i)
  if((i+1)%20===0)console.log('离线互动课堂 '+(i+1)+'/'+target.length)
 }
 for(const [i,width] of [320,390,768,1024,1600].entries()){
  await page.setViewportSize({width,height:826})
  await page.evaluate(id=>{location.hash=id},['drone','firing','grid','binarystars','piston'][i])
  await q('#viewport[data-ready="'+['drone','firing','grid','binarystars','piston'][i]+'"]').waitFor()
  await tick();await fits()
  await q('#guide').click();await q('[data-guide="1"]').click();await q('.capture img').first().waitFor()
  assert(await q('dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'图鉴宽度 '+width)
  await q('#close').click()
 }
 assert.deepEqual(issues,[])
 console.log('PASS · '+target.length+' 节课程的分步讲解、图鉴、对比、判断、挑战、练习与本机记录')
}finally{await browser.close()}
