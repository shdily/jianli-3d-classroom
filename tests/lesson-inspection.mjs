import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {lessonSheet} from '../src/lesson-parts.js'
import {chromium} from 'playwright-core'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
let cases=0,groups=0
for(const c of catalog)for(let step=0;step<4;step++){
 const k=makeKit()
 const id=c.id+' / '+step
 models[c.id](k,c.params.map(p=>p.value),step)
 k.ticks.forEach(f=>f(.347));k.flush?.()
 k.root.updateMatrixWorld(true)
 const before=[]
 k.root.traverse(o=>before.push(o.matrixWorld.clone()))
 const sheet=lessonSheet(k,c)
 const all=sheet.list
 assert.ok(all.length>=2,id+' 分组不足')
 for(let i=0;i<all.length;i+=4){
  sheet.list=all.slice(i,i+4)
  sheet.width=0
  for(const [yaw,pitch] of [[.26,.38],[2.53,-1.4]]){
   sheet.arrange([300,205],yaw,pitch,1)
   sheet.layer.updateMatrixWorld(true)
   const boxes=[]
   for(const p of sheet.list){
    const b=new T.Box3().setFromObject(p.pivot)
    assert.ok(p.name&&Number.isFinite(p.diameter)&&!b.isEmpty(),id+' 边界 '+p.name)
    assert.ok(!boxes.some(other=>b.intersectsBox(other)),id+' 展示区域相交 '+p.name)
    boxes.push(b)
   }
  }
 }
 groups+=all.length;cases++
 sheet.dispose()
 k.root.updateMatrixWorld(true)
 let i=0
 k.root.traverse(o=>assert.ok(before[i++].equals(o.matrixWorld),id+' 复位偏移'))
 dispose(k.root)
}
delete globalThis.document
console.log('原理课拆分与复位 · '+cases+' 步 · '+groups+' 次分组展示')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(10000)
 const q=s=>page.locator(s)
 for(const [id,width] of [['piston',1360],['fraction',320],['earth',390],['sine',950]]){
  await page.setViewportSize({width,height:830})
  await page.goto(new URL('../dist/lesson.html#'+id,import.meta.url).href)
  await q('#viewport[data-ready="'+id+'"]').waitFor()
  await q('#timeline').evaluate(el=>{el.value=724;el.dispatchEvent(new Event('input'))})
  await q('#disassemble').click()
  await q('[data-piece="0"]').click()
  const first=await q('#partTitle').textContent()
  await q('#nextPiece').click()
  assert.notEqual(first,await q('#partTitle').textContent())
  await q('#prevPiece').click()
  assert.equal(first,await q('#partTitle').textContent())
  await q('#viewport canvas').press('ArrowLeft')
  await q('#viewport canvas').press('+')
  await q('#allPieces').click()
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' 横向溢出')
  await q('#disassemble').click()
  assert.equal(await q('#timeline').inputValue(),'724')
  assert.equal(await q('#play').getAttribute('data-state'),'paused')
  await q('#disassemble').click()
  await q('.next').click()
  assert.equal(await q('#disassemble').getAttribute('aria-pressed'),'false')
 }
 // These two assemblies have very different lenses before and after the cut.
 await page.setViewportSize({width:1370,height:834})
 for(const id of ['watch','doubletriangle']){
  await page.goto(new URL('../dist/lesson.html#'+id,import.meta.url).href)
  await q('#viewport[data-ready="'+id+'"]').waitFor()
  await q('#timeline').evaluate(el=>{el.value=990;el.dispatchEvent(new Event('input'))})
  await q('#cam').click()
  const rendered=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await rendered()
  assert.equal(await q('#scale').textContent(),'100%',id+' 正视图')
  await q('#reset').click()
  await q('#viewport canvas').press('ArrowRight')
  await q('#in').click()
  await rendered()
  assert.equal(await q('#scale').textContent(),'116%')
  await q('#play').click()
  await page.waitForFunction(()=>Number(document.querySelector('#timeline').value)>1000)
  await q('#play').click()
  await rendered()
  assert.equal(await q('#scale').textContent(),'116%',id+' 跨步倍率')
 }
 assert.deepEqual(errors,[])
 console.log('课堂分件桌面与手机 · 停帧、选择、键盘、合拢和跨步通过')
}finally{await browser.close()}
