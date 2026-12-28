import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {benches,loadBench} from '../src/free-catalog.js'
import {topics} from '../src/bench-topics.js'
import {readFile} from 'node:fs/promises'

const url=new URL('../dist/index.html',import.meta.url)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1360,height:865}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 const q=s=>page.locator(s)
 page.setDefaultTimeout(9000)
 await page.goto(url+'#experiments')
 await q('.studioLink').click()
 const subset=process.argv.slice(2)
 for(const [i,key] of (subset.length?subset:Object.keys(benches)).entries()){
  const {lab}=await loadBench(key)
  const {level}=benches[key]
  const ready='.freeStudio[data-ready="'+key+'"]'
  if(i||key!=='p'){
   await q('.freeLevels a[href$="/'+level+'"]').click()
   await q('.freeStudio[data-ready="'+level+'"]').waitFor()
   if(level!==key){
    if(await q('#freeBench').isVisible())await q('#freeBench').selectOption(key)
    else await q('.freeBenches a[href$="/'+key+'"]').click()
   }
  }
  await q(ready).waitFor()
  const assertState=async values=>{
   assert.deepEqual(await q('[data-slot]').evaluateAll(els=>els.map(e=>+e.value)),values)
   const solution=lab.solve(values)
   assert.equal(await q('.freeData b').textContent(),solution.headline)
   assert.deepEqual(await q('.freeMeters strong').allTextContents(),solution.readings.map(([,v])=>String(v)))
   const links=await q('.freeAfter a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')))
   const course=topics[key][2]
   assert.deepEqual(links,course?[lab.source[1],'./lesson.html#'+course]:[lab.source[1]])
  }
  await assertState(lab.presets[0].values)
  assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'true')
  for(const width of [1360,320,768,390]){
   await page.setViewportSize({width,height:860})
   assert.equal(await q('#freeBench').isVisible(),width<=950)
   assert.equal(await q('#freeBench').inputValue(),key)
   await page.waitForFunction(()=>{const c=document.querySelector('.freeStage canvas');return c.width===c.clientWidth&&c.height===c.clientHeight&&c.width>210})
   const result=await page.evaluate(()=>({
    overflow:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth,
    labels:[...document.querySelectorAll('.freeStudio button,.freeStudio label,.freeMeters strong')].filter(e=>e.offsetWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>e.textContent),
    lost:document.querySelector('.freeStage canvas').getContext('webgl2').isContextLost()
   }))
   assert.deepEqual(result,{overflow:0,labels:[],lost:false},JSON.stringify({key,width,result}))
   if(process.env.REVIEW_STUDIO&&[1360,320].includes(width))await page.screenshot({path:'.cache/free-'+key+'-'+width+'.png',fullPage:true})
  }
  if(['p','hoist'].includes(key)){
   await q('#freePlay:text-is("重播")').waitFor({timeout:22000})
   assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'false')
   assert(await q('#freeReplay').isHidden())
   await q('#freePlay').click()
   assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'true')
  }
  // The viewport checks may have outlasted a short, finite animation.
  if(await q('#freePlay').getAttribute('aria-pressed')==='true')await q('#freePlay').click()
  assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'false')
  const canvas=q('.freeStage canvas')
  const before=await canvas.screenshot()
  await q('#freeTop').click()
  assert(!before.equals(await canvas.screenshot()),key+' 俯视图未更新')
  await q('#freeReset').click()
  if(await q('#freeReplay').isVisible())await q('#freeReplay').click()
  else await q('#freePlay').click()
  assert.equal(await q('#freePlay').getAttribute('aria-pressed'),'true')
  await q('#freeClear').click()
  const empty=lab.empty||lab.slots.map(()=>0)
  await assertState(empty)
  if(['p','float','hoist','shadow','geartrain','rheostat','ramp','michelson','clockwork','hydraulic','plates','selector','fractionbar','reflectionbench','induction','wheatstone','cuboids','mixing','turntable','beatsbench','trigbench','tileyard','raingauge','odometer','bending','echolab','footprint','gasbench','wavebench','rlcbench','basketarc','orbitbench','inertiabench'].includes(key)){
   assert(await q('#freePlay').isDisabled())
   assert.equal(await q('#freePlay').textContent(),'静止')
  }
  await q('#freeUndo').click()
  await assertState(lab.presets[0].values)
  for(const b of await q('[data-example]').all()){
   await b.click()
   await assertState(lab.presets[+await b.getAttribute('data-example')].values)
  }
  const values=[]
  for(const [j,slot] of lab.slots.entries()){
   values.push(slot.options.length-1)
   // A displayed quantity (e.g. dielectric constant 3) can match another option's index.
   await q('[data-slot="'+j+'"]').selectOption({value:String(values.at(-1))})
  }
  await assertState(values)
  await q('#freeRecord').click()
  await q('[data-note="0"]').fill(key+' <实测>')
  await q('#freeClear').click()
  await page.reload()
  await q(ready).waitFor()
  await assertState(empty)
  await q('.freeEntry summary').click()
  assert.equal(await q('[data-note="0"]').inputValue(),key+' <实测>')
  await q('[data-recall="0"]').click()
  await assertState(values)
  const [file]=await Promise.all([page.waitForEvent('download'),q('#freeExport').click()])
  const data=JSON.parse(await readFile(await file.path(),'utf8'))
  assert.deepEqual(data.records[0].result,lab.solve(values))
  assert.equal(data.records[0].note,key+' <实测>')
  page.once('dialog',dialog=>dialog.accept())
  await q('[data-remove="0"]').click()
  await q('#freeExport:disabled').waitFor()
  assert.deepEqual(errors,[])
  console.log(lab.title,'各槽位、范例、读数、撤销、镜头、本机恢复、笔记及导出通过')
 }
 await q('.bread a').first().click()
 await q('.studioLink').waitFor()
 assert.equal(await q('.freeStudio').count(),0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
