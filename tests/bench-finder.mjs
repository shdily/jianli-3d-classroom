import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {benches,loadBench,levels} from '../src/free-catalog.js'
import {topics} from '../src/bench-topics.js'
import {apparatus} from '../src/bench-terms.js'
import {mkdirSync} from 'node:fs'

const base=new URL('../dist/index.html',import.meta.url).href
const route=base+'#experiments/benches'
const ids=Object.keys(benches)
assert.deepEqual(Object.keys(topics).sort(),ids.slice().sort())
assert.deepEqual(Object.keys(apparatus).sort(),ids.slice().sort())
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({offline:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(15000)
 const q=s=>p.locator(s),errors=[],files=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('requestfailed',r=>errors.push(r.url()))
 p.on('request',r=>{if(r.resourceType()==='script')files.push(r.url().split('/').at(-1))})
 const full='[data-bench]',search='.benchDirectory input'
 await p.goto(route)
 await q(full).first().waitFor()
 assert.equal(await q(full).count(),ids.length)
 assert(!files.some(f=>/^(webgl|free-|inquiry|search-index|exhibit\.|finder\.)/.test(f)),files.join(','))
 const cards=await q(full).evaluateAll(nodes=>nodes.map(n=>[n.dataset.bench,n.querySelector('h3').textContent,n.querySelector('p').textContent,...Array.from(n.querySelectorAll('a'),a=>a.getAttribute('href')),parseInt(n.querySelector('.benchTrials').textContent,10)]))
 for(const id of ids){
  const {lab,investigations}=await loadBench(id)
  const stage=levels[benches[id].level]
  assert.deepEqual(cards.find(x=>x[0]===id),[id,lab.title,topics[id][1],'#experiments/free/'+id,'#experiments/free/'+id+'?walk=1','#discover?kind=studio&stage='+stage+'&topic=bench-'+id,investigations.length])
 }
 for(const width of [1360,768,390,320]){
  await p.setViewportSize({width,height:870})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' 横向溢出')
  assert(await q(full).evaluateAll(nodes=>nodes.every(n=>{
   const a=n.querySelector('strong').getBoundingClientRect(),b=n.querySelector('.benchTrials').getBoundingClientRect()
   const c=n.querySelector('.benchTour').getBoundingClientRect()
   return a.right<=c.left&&c.right<=b.left&&a.y>=b.top-2&&a.bottom<=b.bottom+2&&n.querySelector('p').getBoundingClientRect().bottom<=b.top+1
  })),width+' 入口重叠')
  if(process.env.REVIEW_STUDIO){mkdirSync('.cache',{recursive:true});await p.screenshot({path:'.cache/bench-finder-'+width+'.png'})}
 }
 for(const [key,stage] of Object.entries(levels)){
  await q('#benchStage [data-choice="'+stage+'"]').click()
  assert.equal(await q(full).count(),ids.filter(i=>benches[i].level===key).length)
 }
 await q('.benchDirectory .finderStatus button').click()
 // Everyday terms, formulas and textbook names should reach the same
 // apparatus without loading its model or its investigation bundle.
 for(const [words,key] of [
  ['内院 周长','tileyard'],['降雨量 水桶','raingauge'],['圆周率 车轮','odometer'],
  ['斯涅尔定律','bending'],['声呐 回波','echolab'],['P=F/S','footprint'],
  ['投篮 斜抛','basketarc'],['PV=nRT','gasbench'],['波的叠加 固定端','wavebench'],
  ['rlc 谐振频率','rlcbench'],['开普勒第二定律','orbitbench'],['刚体 滚动动能','inertiabench']
 ]){
  await q(search).fill(words)
  assert.deepEqual(await q(full).evaluateAll(nodes=>nodes.map(n=>n.dataset.bench)),[key],words)
 }
 assert(!files.some(f=>/^(webgl|free-|inquiry|search-index|exhibit\.|finder\.)/.test(f)),files.join(','))
 await q(search).fill('惠斯登电桥')
 assert.equal(await q(full).getAttribute('data-bench'),'wheatstone')
 await q(search).fill('不存在的装置')
 assert.equal(await q(full).count(),0)
 await q('.benchEmpty button').click()
 await q('#benchStage [data-choice="小学"]').click()
 await q(search).fill('正弦函数')
 assert.equal(await q(full).count(),0)
 await q('.benchEmpty button').click()
 assert.equal(await q(search).inputValue(),'正弦函数')
 assert.equal(await q(full).getAttribute('data-bench'),'trigbench')
 await q('#benchStage [data-choice="高中"]').click()
 await q('#benchTopic [data-choice="数学"]').click()
 await q(search).fill('正弦函数 振幅')
 assert.equal(await q(full).getAttribute('data-bench'),'trigbench')
 await p.reload()
 await q('[data-bench=trigbench]').waitFor()
 assert.equal(await q(search).inputValue(),'正弦函数 振幅')
 await q('.benchTrials').click()
 const {investigations}=await loadBench('trigbench')
 await q('[data-found]').first().waitFor()
 assert.equal(await q('.finderStatus h2').textContent(),'找到 '+investigations.length+' 项')
 await p.goBack()
 await q('.benchStart').click()
 await q('.freeStudio[data-ready=trigbench]').waitFor()
 await q('.benchLesson').click()
 await q('#viewport[data-ready=sine]').waitFor()
 await q('#guide').click()
 await q('.guideBench').click()
 await q('.freeStudio[data-ready=trigbench]').waitFor()
 await q('.bread a[href*="benches"]').click()
 await q('#benchStage [data-choice="高中"][aria-pressed=true]').waitFor()
 await q('.bread a[href="#experiments"]').click()
 await q('.directoryLink').click()
 await q(search).waitFor()
 await q('.benchDirectory .finderStatus button').click()
 await q(search).fill('一块抵几块')
 await q('.benchTour').click()
 await q('.freeStudio[data-ready=p] [data-walk="0"][aria-pressed=true]').waitFor()
 await q('.walkNext').click()
 await q('.walkAnswers button').first().click()
 await q('.walkResult output').waitFor()
 await p.goBack()
 await q('.benchTour').waitFor()
 assert.equal(await q(search).inputValue(),'一块抵几块')
 await q(search).fill('从螺旋到正弦')
 await q('.benchTour').click()
 await q('.freeStudio[data-ready=trigbench] [data-chapter="0"][aria-pressed=true]').waitFor()
 await p.goto(route+'?stage=小学&topic=unknown')
 await q('#benchStage [data-choice="小学"][aria-pressed=true]').waitFor()
 assert.equal(await q(full).count(),ids.filter(i=>benches[i].level==='p').length)
 assert.deepEqual(errors,[])
 console.log('装置目录 · '+ids.length+' 台装置，四档宽度，关键词与学段，多条件返回，双向课程链接和探究跳转通过')
}finally{await browser.close()}
