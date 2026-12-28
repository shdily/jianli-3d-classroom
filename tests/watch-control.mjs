// Exercise the built, offline watch. Geometry and gear ratios are tested
// separately in horology.mjs. Here we check the clock the learner can set.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1340,height:820}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 const q=s=>page.locator(s)
 const ready=id=>q('#labVisual[data-ready="'+id+'"]').waitFor()
 const paint=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const dial=q('#watchDial')
 const reading=async(h,m,s)=>{
  const values=[h,m,s]
  const actual=await q('.watchDigits select').evaluateAll(els=>els.map(x=>+x.value))
  assert.deepEqual(actual,values)
  assert.equal(+(await dial.inputValue()),h%12*3600+m*60+s)
  assert.equal(await dial.getAttribute('aria-valuetext'),values.map(n=>String(n).padStart(2,'0')).join(':'))
 }
 const checkPaused=async()=>assert.equal(await q('#demo').getAttribute('aria-label'),'播放运动')
 const set=async(h,m,s)=>{
  for(const [name,v] of [['Hour',h],['Minute',m],['Second',s]])await q('#watch'+name).selectOption(String(v))
  await paint()
  await checkPaused()
  await reading(h,m,s)
 }
 await page.goto(new URL('../dist/lab.html#watch',import.meta.url).href)
 await ready('watch')
 await reading(10,10,32)
 await checkPaused()
 const mode=async m=>assert.equal(await q('#modes [aria-pressed=true]').getAttribute('data-mode'),m)
 await mode('shell')
 await paint()
 const labels=()=>q('#callouts button:visible').allTextContents()
 assert.deepEqual(await labels(),['表链','分针','时针','秒针','表冠'])
 const findPart=async(name,view)=>{
  await q('#searchPart').fill(name)
  await q('.itemRow').getByText(name,{exact:true}).first().click()
  await mode(view)
  await q('#cancelPart').click()
  await q('#searchPart').fill('')
  await paint()
  await reading(10,10,32)
 }
 await findPart('擒纵轮','cut')
 assert((await labels()).includes('发条盒'))
 await findPart('珐琅表盘','shell')
 const initial=await q('#labVisual canvas').screenshot()
 // The second label follows the minute hand, so its screen position
 // provides an independent check of input -> controller -> world transform.
 const path=[]
 for(const m of [0,15,30,45]){
  await set(3,m,0)
  path.push(await q('#callouts circle').nth(1).evaluate(dot=>[dot.cx.baseVal.value,dot.cy.baseVal.value]))
 }
 const [top,right,bottom,left]=path
 assert(top[1]<Math.min(right[1],left[1])&&bottom[1]>Math.max(right[1],left[1]))
 assert(right[0]>Math.max(top[0],bottom[0])&&left[0]<Math.min(top[0],bottom[0]))
 await set(3,30,45)
 assert(!initial.equals(await q('#labVisual canvas').screenshot()),'setting the watch should redraw the hands')
 for(const m of ['cut','flow','shell']){
  await q('[data-mode="'+m+'"]').click()
  await mode(m)
  await reading(3,30,45)
 }
 await q('#explode').click()
 await q('#watchPlusMinute').click()
 await reading(3,31,45)
 assert.equal(await q('#spread').inputValue(),'100')
 await q('#restore').click()
 await mode('shell')
 await reading(3,31,45)
 await set(11,59,59)
 await q('#watchPlusMinute').click()
 await reading(12,0,59)
 await q('#watchPlusHour').click()
 await reading(1,0,59)
 await dial.press('ArrowRight')
 await reading(1,1,0)
 await dial.press('Home')
 await reading(12,0,0)
 await dial.press('End')
 await reading(11,59,59)
 await q('#demo').click()
 await page.waitForFunction(()=>Number(document.getElementById('watchDial').value)<10)
 await q('#demo').click()
 await checkPaused()
 const t=Number(await dial.inputValue())
 assert(t>=0&&t<10)
 await reading(12,0,t)
 await q('#speed').click()
 assert.equal(await q('#speed').textContent(),'6×')
 await q('#demo').click()
 await page.waitForFunction(t=>Number(document.getElementById('watchDial').value)>=t+3,t)
 await dial.press('Home')
 await checkPaused()
 await reading(12,0,0)
 for(const [width,height] of [[880,620],[490,800],[390,844],[320,720]]){
  await page.setViewportSize({width,height})
  await paint()
  const fits=await q('#watchMotion').evaluate(row=>{
   const {left,right}=row.getBoundingClientRect()
   const fields=[...row.querySelectorAll('select,input,button')]
   return left>=0&&right<=innerWidth&&fields.every(e=>{
    const r=e.getBoundingClientRect()
    return r.left>=left-1&&r.right<=right+1&&r.width>=30&&r.height>=28
   })
  })
  assert(fits,'clipped watch control at '+width)
  await set(4,20,20)
  const clear=await q('.lens').evaluate(el=>{
   const lens=el.getBoundingClientRect()
   return [...document.querySelectorAll('#callouts button')].every(b=>{
    const r=b.getBoundingClientRect()
    return r.right<=lens.left||r.bottom<=lens.top||r.left>=lens.right||r.top>=lens.bottom
   })
  })
  assert(clear,'watch labels overlap zoom controls at '+width)
  await set(10,10,32)
  await q('#watchPlusHour').click()
  await reading(11,10,32)
 }
 await q('#machine').selectOption('piston')
 await ready('piston')
 assert(await q('#watchMotion').isHidden())
 assert(await q('.engineMotion').isVisible())
 await q('#machine').selectOption('watch')
 await ready('watch')
 assert(await q('#watchMotion').isVisible())
 assert.equal(await q('#speed').textContent(),'1×')
 await reading(10,10,32)
 assert.deepEqual(errors,[])
 console.log('Watch controls passed · settings, playback across noon, reassembly, 5 viewports, exhibit switching')
}finally{await browser.close()}
