import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {PerspectiveCamera,OrthographicCamera,Vector3} from 'three'
import {Museum} from '../src/museum.js'
import {benches,loadBench} from '../src/free-catalog.js'
import {dispose} from '../src/primitives.js'

// The interferometer has non-uniform stops. Pick a return point far enough
// from the starting position to count as a drag even on a 320 px screen.
const cases=[
 ['basketarc',3,6],
 ['orbitbench',2,1],
 ['inertiabench',3,1],
 ['tileyard',1,4],
 ['raingauge',1,3],
 ['odometer',1,2],
 ['bending',2,6],
 ['echolab',1,6],
 ['footprint',3,5],
 ['gasbench',4,1],
 ['wavebench',4,2],
 ['rlcbench',4,3],
 ['rheostat',2,1],
 ['ramp',3,1],
 ['michelson',1,12],
 ['clockwork',3,3],
 ['hydraulic',3,1],
 ['plates',1,1],
 ['selector',1,2],
 ['fractionbar',1,1],
 ['reflectionbench',2,1],
 ['induction',2,2],
 ['wheatstone',4,6],
 ['cuboids',2,1],
 ['mixing',4,2],
 ['turntable',1,4],
 ['beatsbench',1,2],
 ['trigbench',5,5]
]
async function testSlider(page,key,slot,turn){
 const {lab}=await loadBench(key)
 const prefix=key==='rheostat'?'slider-':'slider-'+key+'-'
 const values=lab.presets[0].values
 const {stops,root}=lab.create(values)
 root.updateMatrixWorld()
 const [yaw,pitch]=benches[key].pose
 const {options,name}=lab.slots[slot]
 const start=values[slot],last=options.length-1
 // Both gestures must leave the pinned position. The Wheatstone bridge
 // starts at zero, so drag to the far end and back to its balance point.
 const [first,target]=start===0?[last,turn]:[0,start===last?last-1:last]
 const fixed=lab.solve(values)
 try{
  assert.equal(stops?.length,options.length,lab.title+' · '+name+'的每个选项都应有对应的拖动位置')
  const q=s=>page.locator(s),canvas=q('.freeFrame canvas')
  const tick=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const check=async(i,twin)=>{
   const v=values.slice()
   v[slot]=i
   const solution=lab.solve(v)
   const state=await page.evaluate(()=>({
    values:[...document.querySelectorAll('[data-slot]')].map(e=>+e.value),
    readings:[...document.querySelectorAll('.freeMeters strong')].map(e=>e.textContent),
    headline:document.querySelector('.freeData b').textContent,
    summary:document.querySelector('.freeData p').textContent,
    captions:[...document.querySelectorAll('.freeCaptions span')].map(e=>e.textContent),
    rows:[...document.querySelectorAll('#freeResults tbody tr')].map(tr=>[...tr.cells].map(c=>c.textContent))
   }))
   assert.deepEqual(state.values,v,lab.title+' · '+options[i])
   assert.deepEqual(state.readings,solution.readings.map(r=>r[1]))
   assert.equal(state.headline,solution.headline)
   // The mixing explanation tracks pouring order even when the final readings agree.
   assert.equal(state.summary,solution.headline+solution.detail)
   if(twin){
    if(i!==start){
     assert(state.captions[0].endsWith(name+' · '+options[start]))
     assert(state.captions[1].endsWith(name+' · '+options[i]))
    }
    const changes=i===start?[]:[[name,options[start],options[i]]]
    const meters=solution.readings.map(([label,value],j)=>[label,fixed.readings[j][1],value])
    assert.deepEqual(state.rows,[...changes,...meters,['现象',fixed.headline,solution.headline]])
   }
  }
  await page.goto(new URL('../dist/index.html#experiments/free/'+key,import.meta.url).href)
  await q('.freeStudio[data-ready="'+key+'"]').waitFor()
  for(const width of [1360,320]){
   await page.setViewportSize({width,height:910})
   for(const twin of [false,true]){
    if(twin)await q('#freeTwin').click()
    for(const front of [true,false]){
     await q(front?'#freeFront':'#freeReset').click()
     await canvas.scrollIntoViewIfNeeded()
     await tick()
     let r=await canvas.boundingBox()
     const stack=twin&&r.width<=620
     const w=twin&&!stack?Math.floor(r.width/2):r.width
     const h=(stack?Math.floor(r.height/2):r.height)-(twin?28:0)
     const camera=front?new OrthographicCamera(-1,1,1,-1,.04,98):new PerspectiveCamera(30,w/h,.04,98)
     Museum.prototype.aim.call({camera,dimensions:[w,h],yaw:front?0:yaw,pitch:front?0:pitch,
      config:{width:9.3,height:5.7},distance:16,lab:true,scale:1,focus:new Vector3()})
     const screen=i=>{
      const p=stops[i].clone().applyMatrix4(root.matrixWorld).project(camera)
      return [r.x+r.width-w+(1+p.x)*w/2,r.y+r.height-h+(1-p.y)*h/2]
     }
     const move=async(from,to)=>{
      r=await canvas.boundingBox()
      await page.mouse.move(...screen(from))
      await page.mouse.down()
      await page.mouse.move(...screen(to),{steps:7})
      await page.mouse.up()
      await tick()
      assert.equal(await q('#freeFront').getAttribute('aria-pressed'),String(front),name+'拖动不应旋转镜头')
      await check(to,twin)
     }
     await check(start,twin)
     await move(start,first)
     await move(first,target)
     if(process.env.REVIEW_STUDIO&&front)await q('.freeStage').screenshot({path:'.cache/'+prefix+width+'-'+twin+'.png'})
     await q('#freeUndo').click()
     await check(first,twin)
     await q('#freeUndo').click()
     await check(start,twin)
     assert(await q('#freeUndo').isDisabled())
     if(front){
      await canvas.scrollIntoViewIfNeeded()
      // Re-read the page offset after the offscreen undo button scrolled
      // the narrow layout. The panel dimensions and projection stay fixed.
      r=await canvas.boundingBox()
      await page.mouse.move(...screen(start))
      await page.mouse.down()
      await page.mouse.move(...screen(turn),{steps:3})
      await check(turn,twin)
      await page.mouse.move(...screen(start),{steps:3})
      await page.mouse.up()
      await check(start,twin)
      assert(await q('#freeUndo').isDisabled(),'移回原刻度不应产生撤销项')
     }
    }
    if(twin){
     await q('#freeTwin').click()
     await q('#freePin').click()
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   }
   console.log(lab.title,width,'单屏和同屏，正面和斜视拖动、读数联动及逐次撤销通过')
  }
 }finally{
  dispose(root)
 }
}
const selected=new Set(process.argv.slice(2))
for(const key of selected)assert(cases.some(([id])=>id===key),'未知的滑块装置 '+key)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 for(const args of cases){
  if(selected.size&&!selected.has(args[0]))continue
  const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  page.setDefaultTimeout(10000)
  await testSlider(page,...args)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
