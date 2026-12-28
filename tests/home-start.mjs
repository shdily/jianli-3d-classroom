import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {exhibits} from '../src/showcase.js'

const url=new URL('../dist/index.html',import.meta.url).href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[]
mkdirSync('.cache',{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:1360,height:824},offline:true})
 page.setDefaultTimeout(15000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 const q=s=>page.locator(s),canvas=q('#heroViewport canvas')
 const tick=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const shot=async name=>{if(process.env.REVIEW_HOME)await page.screenshot({path:'.cache/home-'+name+'.png'})}
 let release
 const held=new Promise(done=>release=done)
 await page.route('**/webgl.*.js',async route=>{await held;await route.continue()},{times:1})
 await page.goto(url,{waitUntil:'domcontentloaded'})
 await q('.heroFallback').waitFor()
 await q('.heroFallback').evaluate(img=>img.decode())
 assert.equal(await q('#exhibit').getAttribute('data-scene'),'watch')
 assert.match(await q('.heroFallback').getAttribute('src'),/motion-watch\.webp$/)
 assert.equal(await canvas.count(),0)
 assert.equal(await q('.hudRing').count(),0)
 assert.equal(await q('.hero').evaluate(el=>getComputedStyle(el,'::after').content),'none')
 await shot('preview')
 release()
 await canvas.waitFor()
 assert(await q('.heroFallback').isHidden())
 await shot('watch')
 const a=await canvas.screenshot()
 await page.waitForTimeout(180)
 assert(!a.equals(await canvas.screenshot()),'腕表未开动')
 await q('.heroSpin').click()
 await tick()
 for(const [i,m] of exhibits.entries()){
  if(m.id!=='watch'||await q('#exhibit').getAttribute('data-scene')!=='watch'){
   await q('#selectScene').click()
   await q('[data-pick="'+i+'"]').click()
  }
  await q('#exhibit[data-scene="'+m.id+'"] #heroViewport:not([aria-busy]) canvas').waitFor()
  await tick()
  const rect=await canvas.boundingBox()
  // Clip away the buttons and animated hover styles over the canvas.
  const photo=()=>page.screenshot({clip:{x:Math.ceil(rect.x+90),y:Math.ceil(rect.y+20),width:Math.floor(rect.width-180),height:Math.floor(rect.height-115)}})
  const before=await photo()
  // Fractional CSS positions can change the rounded background by one
  // channel unit after scrolling. Compare decoded pixels, not PNG bytes.
  const changed=async next=>page.evaluate(async urls=>{
   const arrays=await Promise.all(urls.map(async src=>{
    const img=new Image();img.src=src;await img.decode()
    const c=document.createElement('canvas')
    c.width=img.width;c.height=img.height
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0)
    return ctx.getImageData(0,0,c.width,c.height).data
   }))
   return arrays[0].some((v,i)=>Math.abs(v-arrays[1][i])>3)
  },[before,next].map(bytes=>'data:image/png;base64,'+bytes.toString('base64')))
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2
  await page.mouse.move(x,y)
  await page.mouse.wheel(0,140)
  await page.waitForFunction(()=>scrollY>100)
  await page.mouse.wheel(0,-140)
  await page.waitForFunction(()=>scrollY===0)
  await tick()
  const after=await photo()
  const zoomed=await changed(after)
  if(zoomed){
   console.log(m.id,rect,await canvas.boundingBox(),await q('.heroSpin').getAttribute('aria-label'))
   writeFileSync('.cache/wheel-a.png',before)
   writeFileSync('.cache/wheel-b.png',after)
  }
  assert(!zoomed,m.id+' 滚轮改变了模型')
  if(m.id==='watch'||m.id==='station'){
   await shot(m.id+'-scroll')
   await page.mouse.down();await page.mouse.move(x+71,y+24,{steps:6});await page.mouse.up()
   await tick()
   assert(await changed(await photo()),m.id+' 拖动未改变角度')
   await q('.heroReset').click()
  }
 }
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.setViewportSize({width:360,height:800})
 await page.reload()
 await canvas.waitFor()
 await tick()
 assert.equal(await q('.heroSpin').getAttribute('aria-label'),'继续演示')
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await shot('mobile')
 await page.goto(url+'#discover')
 await page.reload()
 await q('#query').waitFor()
 assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').filter(x=>/\/(motion-|webgl\.|exhibit\.)/.test(x.name)).length),0)
 await page.goto(new URL('../dist/lab.html#watch',import.meta.url).href)
 const lab=q('#labVisual[data-ready="watch"] canvas')
 await lab.waitFor()
 await tick()
 const base=await lab.screenshot()
 await lab.hover()
 await page.mouse.wheel(0,-210)
 await tick()
 assert(!base.equals(await lab.screenshot()),'拆件台滚轮缩放失效')
 assert.deepEqual(errors,[])
 console.log('首页延迟加载动画、七台模型双向滚轮、旋转、窄屏、目录按需加载和拆件台缩放通过')
}finally{await browser.close()}
