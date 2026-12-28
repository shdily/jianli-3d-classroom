// Run after the production build. The first pass uses the real Three scenes
// and browser canvas textures, the second exercises the offline classroom UI.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {experiments} from '../scripts/workshops.mjs'
import {observation,comparisonValues} from '../src/bench-study.js'
import {defaults,validValues} from '../src/experiment-data.js'

const ids=process.argv.slice(2)
const chosen=experiments.filter(x=>!ids.length||ids.includes(x.id))
assert.ok(chosen.length)
const base=new URL('../dist/experiment.html',import.meta.url)
const program=await build({bundle:true,write:false,minify:true,stdin:{
 resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
 contents:`
 import {Box3} from 'three'
 import {BenchView} from './bench-view.js'
 import {defaults} from './experiment-data.js'
 import {experimentPacks} from './experiment-packs.js'
 const experiments=Promise.all(Object.values(experimentPacks).map(f=>f())).then(packs=>packs.flatMap(p=>p.experiments))
 const bench=new BenchView(document.createElement('canvas'))
 const image=document.createElement('canvas')
 const w=image.width=520,h=image.height=336
 const ctx=image.getContext('2d',{willReadFrequently:true})
 function frame(){
  bench.draw()
  ctx.clearRect(0,0,w,h)
  ctx.drawImage(bench.canvas,0,0)
  return ctx.getImageData(0,0,w,h).data
 }
 window.verifyBench=async id=>{
  const exp=(await experiments).find(x=>x.id===id)
  const check=(ok,text)=>{if(!ok)throw Error(id+' · '+text)}
  bench.resize(w,h)
  bench.frameTime=0
  bench.present(exp,defaults(exp))
  const start=frame()
  let moving=0,groups=0
  for(const time of [.43,1.27]){
   bench.sample(time)
   const next=frame()
   for(let n=0;n<next.length;n+=4){
    if(Math.abs(start[n]-next[n])+Math.abs(start[n+1]-next[n+1])+Math.abs(start[n+2]-next[n+2])>12)moving++
   }
  }
  check(moving>2,'默认镜头没有可见动画')
  for(let i=0;i<exp.views.length;i++){
   bench.look(i,true);bench.sample(1.27)
   const origin=[bench.yaw,bench.pitch,bench.scale]
   bench.separate()
   const sheet=bench.sheet
   check(sheet.list.length>=2,'镜头 '+i+' 未分成多组')
   groups+=sheet.list.length
   for(const part of sheet.list)check(part.name&&part.note?.length>5&&Number.isFinite(part.diameter),'组件说明或边界')
   if(i===0){
    const pixels=frame()
    for(const [j,c] of sheet.cells.entries()){
     let count=0
     for(let x=Math.ceil(c.x-c.w/2);x<c.x+c.w/2;x++)for(let y=Math.ceil(c.y-c.h/2);y<c.y+c.h/2-c.foot;y++){
      if(pixels[4*(x+w*y)+3]>2)count++
     }
     check(count>0,'分件后空白 · '+sheet.list[j].name)
    }
   }
   for(const [width,height,yaw,pitch] of [[290,330,-1.2,1.03],[820,480,.58,-.31],[960,246,3.2,-1.28]]){
    sheet.arrange([width,height],yaw,pitch,1)
    sheet.layer.updateMatrixWorld(true)
    for(const [j,p] of sheet.list.entries()){
     const cell=sheet.cells[j],box=new Box3().setFromObject(p.pivot)
     check(sheet.pick(cell.x/width,cell.y/height)===j,'点选 '+p.name)
     check(box.min.x>=cell.x-width/2-cell.w/2&&box.max.x<=cell.x-width/2+cell.w/2&&
      box.min.y>=height/2-cell.y-cell.h/2+cell.foot&&box.max.y<=height/2-cell.y+cell.h/2,'分件越界 '+p.name)
    }
   }
   sheet.index=1
   bench.yaw+=.65;bench.pitch=-.44;bench.scale=1.75
   bench.sample(4)
   check(bench.frameTime===1.27,'拆件时实验时钟变化')
   sheet.arrange([w,h],bench.yaw,bench.pitch,bench.scale)
   check(sheet.list.filter(p=>p.pivot.visible).length===1&&sheet.selected.pivot.visible,'单独观察')
   bench.assemble()
   check(!sheet.layer.parent&&bench.k.root.visible&&[bench.yaw,bench.pitch,bench.scale].every((v,j)=>v===origin[j]),'合拢后相机偏移')
  }
  return {views:exp.views.length,groups,moving}
 }
 `
}})

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const issues=[]
try{
 const context=await browser.newContext({offline:true,reducedMotion:'no-preference',viewport:{width:1280,height:820}})
 const page=await context.newPage()
 page.setDefaultTimeout(15000)
 page.on('pageerror',e=>{console.error(e.message);issues.push(e.message)})
 page.on('console',e=>{if(e.type()==='error')issues.push(e.text().slice(0,200))})
 await page.addScriptTag({content:program.outputFiles[0].text})
 let total=0
 for(const exp of chosen){
  const task=observation(exp),initial=defaults(exp)
  assert.ok(task.title&&task.note&&exp.params[task.index])
  for(const values of [initial,...exp.presets.map(p=>p.values)])for(const [axis] of exp.params.entries()){
   const other=comparisonValues(exp,values,axis)
   assert.ok(validValues(exp,other))
   assert.deepEqual(other.flatMap((v,i)=>v===values[i]?[]:[i]),[axis],exp.id)
   assert.ok(exp.measure(other).every(item=>Number.isFinite(item.value)))
  }
  const {views,groups,moving}=await page.evaluate(id=>window.verifyBench(id),exp.id)
  total+=views
  console.log(exp.id,views+' 个镜头',groups+' 组组件展示',moving+' 次像素变化')
 }
 const q=s=>page.locator(s)
 const tick=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const fits=async()=>{
  await tick()
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'横向溢出 '+page.url())
 }
 const opens=['instrument-balance','apparatus-spring','gas-piston','machine-planetary','thermal-calorimeter']
 const open=async id=>{
  await page.goto(base.href+'#'+id)
  await q('#bench[data-ready="'+id+'"]').waitFor()
 }
 for(const [i,id] of opens.entries()){
  if(ids.length&&!ids.includes(id))continue
  await page.setViewportSize({width:[320,390,1280,1520,360][i],height:824})
  console.log('交互检查',id); await open(id)
  const exp=experiments.find(x=>x.id===id)
  assert.equal(await q('#bench').getAttribute('data-stage'),exp.stage)
  assert.equal(await q('#run').getAttribute('aria-label'),'暂停动画')
  assert.equal(await q('#still').isVisible(),false)
  await q('#splitBench').click()
  await q('[data-part="1"]').waitFor()
  await fits()
  const name=await q('[data-part="1"]').textContent()
  await q('[data-part="1"]').click()
  assert.equal(await q('#viewNote strong').textContent(),name)
  await q('#benchCanvas').press('ArrowRight')
  assert.equal(await q('#run').getAttribute('aria-label'),'转动组件')
  await q('#zoomUp').click()
  await q('#partNext').click()
  assert.notEqual(await q('#viewNote strong').textContent(),name)
  await q('#partPrev').click()
  await q('[data-start="1"]').click()
  await fits()
  await q('#expand').click()
  await fits()
  await page.keyboard.press('Escape')
  await q('#partLabels').waitFor()
  await page.keyboard.press('Escape')
  assert.equal(await q('#splitBench').getAttribute('aria-pressed'),'false')
  assert.equal(await q('#run').getAttribute('aria-label'),'暂停动画')
  await page.keyboard.press('Escape')
  await q('#seePair').click()
  await fits()
  const before=await q('#comparison tbody tr:first-child td').allTextContents()
  assert.notEqual(before[0],before[1])
  await q('#saveProbe').click()
  assert.equal(await q('#count').textContent(),'2')
  await q('#testProbe').click()
  assert.equal(await q('#comparison tbody tr:first-child td').first().textContent(),before[1])
  await q('[data-mode=record]').click()
  assert.equal(await q('[data-recall]').count(),2)
  await q('[data-recall="0"]').click()
  await q('#splitBench').click()
  await q('[data-view="1"]').click()
  assert.equal(await q('#splitBench').getAttribute('aria-pressed'),'false')
  await fits()
 }
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.goto('about:blank')
 await open(chosen[0].id)
 assert.equal(await q('#run').getAttribute('aria-label'),'播放动画')
 await q('#splitBench').click()
 assert.equal(await q('#run').getAttribute('aria-label'),'转动组件')
 assert.deepEqual(issues,[])
 console.log('定量实验分件验证通过 · '+chosen.length+' 项实验 · '+total+' 个镜头')
}finally{await browser.close()}
