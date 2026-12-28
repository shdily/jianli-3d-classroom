// The generated index must match the same published tasks as the player.
// Exercise every result link without opening hundreds of WebGL contexts.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {activities} from '../src/activities.js'
import {benches,loadBench,levels} from '../src/free-catalog.js'

const byStage=new Map(Object.entries(levels).map(([level,label])=>[level,{label,inquiry:[],studio:[]}]))
for(const x of activities)byStage.get(x.id[0]).inquiry.push([x.id,x.title,'./lesson.html?activity='+x.id+'#'+x.course])
for(const [bench,{level}] of Object.entries(benches)){
 const {investigations}=await loadBench(bench)
 for(const x of investigations)byStage.get(level).studio.push([x.id,x.title,'#experiments/free/'+bench+'?task='+x.id])
}
const base=new URL('../dist/index.html',import.meta.url).href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 page.setDefaultTimeout(14000)
 const q=s=>page.locator(s)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 const items='[data-found]'
 const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 for(const [i,{label,inquiry,studio}] of [...byStage.values()].entries()){
  for(const [kind,expected] of Object.entries({studio,inquiry})){
   await page.setViewportSize({width:[360,1340,320,1200][i],height:830})
   await page.goto(base+'#discover?kind='+kind+'&stage='+label)
   await q('#types [data-option="'+kind+'"][aria-pressed=true]').waitFor()
   await q('#gradeFacet [data-option="'+label+'"][aria-pressed=true]').waitFor()
   assert.equal(await q('.finderStatus h2').textContent(),'找到 '+expected.length+' 项')
   assert(await q('.finderPanel').evaluate(p=>[...p.querySelectorAll('.facet>div')].every(el=>el.scrollWidth<=el.clientWidth+1)))
   if(kind==='studio'){
    const benchCount=Object.values(benches).filter(b=>levels[b.level]===label).length
    const first=await q(items).evaluateAll((rows,n)=>rows.slice(0,n).map(a=>a.getAttribute('href').split('?')[0]),benchCount)
    assert.equal(new Set(first).size,benchCount)
   }
   if(process.env.REVIEW_FINDER){
    await page.screenshot({path:'.cache/finder-'+kind+'-'+i+'.jpg',quality:84})
   }
   // No GPU code, detailed lessons or instrument geometry on a directory-only visit.
   const heavy=await page.evaluate(()=>performance.getEntriesByType('resource').filter(x=>/\/(webgl\.|inquiry-|free-|model-)/.test(x.name)).map(x=>x.name))
   assert.deepEqual(heavy,[])
   while(await q('#moreResults').isVisible())await q('#moreResults').click()
   const actual=await q(items).evaluateAll(a=>a.map(b=>[b.dataset.found,b.querySelector('strong').textContent,b.getAttribute('href')]))
   assert.deepEqual(actual.sort(),expected.slice().sort())
   assert(await overflow()<=1,label+kind+' 超宽')
   if(kind==='studio')await page.evaluate(async()=>{
    const images=[...new Set([...document.querySelectorAll('[data-found] img')].map(e=>e.src))]
    await Promise.all(images.map(src=>{const image=new Image();image.src=src;return image.decode()}))
   })
   const [id,title]=expected.at(-1)
   await q('#query').fill(title)
   assert.equal(await q(items).first().getAttribute('data-found'),id)
   await q('.listMode').click()
   assert(await overflow()<=1,label+' 列表超宽')
   await q('.listMode').click()
   await q('#emptyQuery').click()
   await q('#finderClear').click()
   assert.equal(await q('#types [aria-pressed=true]').getAttribute('data-option'),'')
   assert.deepEqual(errors,[])
   console.log(label,kind,expected.length,'项链接和学段筛选通过')
  }
 }
 for(const {inquiry,studio} of byStage.values()){
  for(const [id,title,href] of [inquiry.at(-1),studio.at(-1)]){
   await page.goto(base+'#discover?stage=&q='+encodeURIComponent(title))
   await q('[data-found="'+id+'"]').first().click()
   if(href.startsWith('#')){
    await q('.freeStudio[data-ready]').waitFor()
    assert.equal(await q('#freeTask').inputValue(),id)
   }else{
    await q('[data-trial="0"][aria-pressed=true]').waitFor()
    assert.equal(new URL(page.url()).searchParams.get('activity'),id)
   }
   assert.deepEqual(errors,[])
  }
 }
 console.log('四学段实机跳转与题目载入通过')
}finally{await browser.close()}
