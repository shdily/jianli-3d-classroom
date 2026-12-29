// node tests/inspection-touch.mjs [path/to/lesson.html]
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

const url=process.argv[2]?pathToFileURL(process.argv[2]):new URL('../dist/lesson.html',import.meta.url)
url.hash='watch'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:1000,height:840}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(15000)
 const cdp=await page.context().newCDPSession(page)
 const q=selector=>page.locator(selector)
 // The isolated part uses one camera unit per CSS pixel. Observe the
 // submitted transform so a gesture that merely updates the zoom label
 // or drops both fingers' translation also fails the test.
 await page.addInitScript(()=>{
  const gl=WebGL2RenderingContext.prototype
  const lookup=gl.getUniformLocation,submit=gl.uniformMatrix4fv,locations=new WeakSet()
  gl.getUniformLocation=function(program,name){
   const location=lookup.call(this,program,name)
   if(location&&name==='modelViewMatrix')locations.add(location)
   return location
  }
  gl.uniformMatrix4fv=function(location,transpose,matrix){
   if(locations.has(location)&&this.canvas.parentElement?.id==='viewport'){
    window.lastPartMatrix=Array.from(matrix)
   }
   return submit.apply(this,arguments)
  }
 })
 const rendered=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(window.lastPartMatrix)))))
 const scale=()=>q('#scale').textContent()
 const near=(x,y)=>assert(Math.abs(x-y)<.05,`${x} vs ${y}`)
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 await page.goto(url.href)
 await q('#viewport[data-ready="watch"]').waitFor()
 await q('#reset').tap()
 await rendered()
 const original=await scale()
 await q('#disassemble').tap()
 const button=q('[data-piece="0"]')
 const name=await button.textContent()
 await button.tap()
 await q('.stage.singlePiece').waitFor()
 const check=async expected=>{
  assert.equal(await scale(),expected)
  assert.equal(await q('#partTitle').textContent(),name)
  assert.equal(await q('#disassemble').getAttribute('aria-pressed'),'true')
  assert(await q('#allPieces').isVisible())
 }
 const initial=await rendered()
 assert.equal(initial?.length,16)
 await check('100%')
 await q('#reset').evaluate(button=>{
  window.resetClicks=0
  button.addEventListener('click',()=>window.resetClicks++)
 })
 const area=await q('#partShelf').boundingBox()
 const x=Math.round(area.x+area.width/2),y=Math.round(area.y+area.height/2)
 const half=Math.floor(Math.min(45,area.width/12))
 const fingers=(spread,dx=0,dy=0)=>[-1,1].map((side,id)=>({id:id+1,x:x+side*spread+dx,y:y+dy}))
 const canvas=q('#viewport canvas')
 await send('touchStart',fingers(half))
 await page.waitForSelector('#viewport canvas.moving')
 for(let n=1;n<=8;n++)await send('touchMove',fingers(Math.round(half*(1+3*n/8))))
 const zoomed=await rendered()
 await check('400%')
 const size=m=>Math.hypot(m[0],m[1],m[2])
 near(size(zoomed)/size(initial),4)
 for(let n=1;n<=4;n++)await send('touchMove',fingers(4*half,n*9,n*6))
 const moved=await rendered()
 await check('400%')
 near(moved[12]-zoomed[12],36)
 near(moved[13]-zoomed[13],-24)
 await send('touchEnd',[])
 await page.waitForSelector('#viewport canvas.moving',{state:'detached'})
 const released=await rendered()
 await check('400%')
 released.forEach((v,i)=>near(v,moved[i]))
 await q('#reset').tap()
 // A touch-generated click can arrive after the next animation frame.
 await page.waitForFunction(()=>document.querySelector('#scale').textContent==='100%')
 const reset=await rendered()
 await check('100%')
 reset.forEach((v,i)=>near(v,initial[i]))
 assert.equal(await page.evaluate(()=>window.resetClicks),1)
 // Leaving the reset button during a drag must not trigger a second click.
 const r=await q('#reset').boundingBox()
 const point={id:1,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}
 await send('touchStart',[point])
 await send('touchMove',[{...point,x:point.x-58}])
 await send('touchEnd',[])
 await rendered()
 assert.equal(await page.evaluate(()=>window.resetClicks),1)
 await q('#disassemble').tap()
 await q('#partShelf').waitFor({state:'hidden'})
 await rendered()
 assert.equal(await q('#disassemble').getAttribute('aria-pressed'),'false')
 assert(await q('#partShelf').isHidden())
 assert.equal(await scale(),original)
 assert(!await canvas.evaluate(el=>el.classList.contains('moving')))
 assert.deepEqual(errors,[])
 console.log('watch 双指触控通过', {name,zoom:'400%',pan:[36,24],reset:'100%',restored:original})
}finally{await browser.close()}
