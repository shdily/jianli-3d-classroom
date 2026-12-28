import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {exhibits} from '../src/showcase.js'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const errors=[]
 for(const width of [1440,375,320]){
  const page=await browser.newPage({viewport:{width,height:860},offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  const q=s=>page.locator(s)
  const tick=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  function near(box,x,y){
   const d=Math.hypot(Math.max(0,x-box.x-box.width,box.x-x),Math.max(0,y-box.y-box.height,box.y-y))
   assert(d>=5&&d<=34,'选中后的名称离落点 '+d+' px')
  }
  await page.goto(new URL('../dist/index.html',import.meta.url).href)
  const canvas=q('#heroViewport:not([aria-busy]) canvas'),title=q('.heroAnchor b')
  for(let i=0;i<exhibits.length;i++){
   await canvas.waitFor()
   await tick()
   const id=await q('#exhibit').getAttribute('data-scene')
   const rect=await canvas.boundingBox()
   let x,y
   for(const [u,v] of [[.5,.5],[.55,.53],[.45,.52],[.5,.6],[.5,.4],[.3,.48],[.65,.43]]){
    x=rect.x+u*rect.width;y=rect.y+v*rect.height
    await page.mouse.click(x,y)
    if(await title.isVisible())break
   }
   assert(await title.isVisible(),id+' 未显示名称')
   const name=await title.textContent()
   assert(name&&name===await q('.demoReadout strong').textContent())
   const anchor=await q('.heroAnchor').boundingBox()
   assert(Math.hypot(x-anchor.x,y-anchor.y)<2,id+' 落点偏离点击位置')
   near(await title.boundingBox(),x,y)
   if(width<741){
    const note=await q('.demoReadout').boundingBox(),nav=await q('.mobileCovers').boundingBox()
    assert(note.y+note.height<=nav.y+1,'说明遮挡切换按钮')
   }
   await q('#heroViewport').press('=')
   await tick()
   const zoomed=await q('.heroAnchor').boundingBox()
   near(await title.boundingBox(),zoomed.x,zoomed.y)
   await q('.demoReadout button').click()
   assert(await title.isHidden())
   await q('[data-delta="1"]').click()
   await q('#exhibit:not([data-scene="'+id+'"])').waitFor()
  }
  for(const {id} of exhibits){
   await page.goto(new URL('../dist/lab.html#'+id,import.meta.url).href)
   await q('#labVisual[data-ready="'+id+'"]').waitFor()
   await tick()
   const button=q('#callouts button:visible').first()
   await button.scrollIntoViewIfNeeded()
   const [x,y]=await button.evaluate(b=>{
    const i=[...b.parentNode.querySelectorAll('button')].indexOf(b)
    const r=b.parentNode.querySelectorAll('circle')[i].getBoundingClientRect()
    return [r.x+r.width/2,r.y+r.height/2]
   })
   await button.click()
   const tag=q('#atPoint')
   await tag.waitFor()
   const [mx,my]=await tag.evaluate(e=>{
    const r=e.getBoundingClientRect(),s=e.querySelector('i').style
    return [r.x+1+parseFloat(s.left),r.y+2+parseFloat(s.top)]
   })
   assert(Math.hypot(mx-x,my-y)<2,id+' 选中后标记跳动')
   near(await tag.boundingBox(),x,y)
  }
  await page.close()
  console.log(width+' px · 七台首页点选、缩放和拆件台标记通过')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
