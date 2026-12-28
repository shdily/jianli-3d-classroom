import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {activities} from '../src/activities.js'

// Use actual font metrics and the real transport panel. Resize the same page
// to exercise the cached widths when crossing the mobile CSS breakpoint.
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 page.setDefaultTimeout(12000)
 let frames=0
 for(const course of ['panpipes','xylophone','guitar','watch','clock','lens','mean','pinhole','pointdistance','eclipse','circuit','carbon','displacement','beats']){
  const x=activities.find(item=>item.course===course)
  await page.goto(new URL('../dist/lesson.html?activity='+x.id+'#'+course,import.meta.url).href)
  await page.locator('#viewport[data-ready="'+course+'"]').waitFor()
  await page.locator('[data-trial="0"][aria-pressed=true]').waitFor()
  for(const width of [320,390,1200]){
   await page.setViewportSize({width,height:840})
   await page.waitForFunction(()=>{
    const canvas=document.querySelector('#viewport canvas')
    return canvas.width===canvas.clientWidth&&canvas.height===canvas.clientHeight
   })
   for(const trial of [0,1]){
    await page.locator('[data-trial="'+trial+'"]').evaluate(el=>el.click())
    for(const t of [0,487,999]){
     const time=x.step*1000+t
     const issues=await page.evaluate(async time=>{
      const slider=document.querySelector('#timeline')
      slider.value=time;slider.dispatchEvent(new Event('input'))
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      const rect=el=>el.getBoundingClientRect()
      const view=rect(document.querySelector('#viewport'))
      const tags=[...document.querySelectorAll('.tag:not([hidden]) b')].filter(el=>el.offsetWidth)
      const tools=[...document.querySelectorAll('.status,.viewtools,.dock')].filter(el=>el.offsetWidth)
      const issues=[]
      if(!tags.length)issues.push('无可见标注')
      for(const el of tags){
       const box=rect(el),name=el.textContent
       if(box.left<view.left||box.right>view.right||box.top<view.top||box.bottom>view.bottom)issues.push(name+' 越界')
       for(const other of [...tags,...tools]){
        const o=rect(other)
        if(el!==other&&box.left<o.right&&box.right>o.left&&box.top<o.bottom&&box.bottom>o.top)issues.push(name+' 与 '+(other.className||other.textContent)+' 重叠')
       }
       for(const tag of tags){
        const {x,y}=rect(tag.parentElement)
        if(x>box.left-3&&x<box.right+3&&y>box.top-3&&y<box.bottom+3)issues.push(name+' 挡住 '+tag.textContent+' 的锚点')
       }
      }
      return issues
     },time)
     assert.deepEqual(issues,[],course+' 宽 '+width+' 条件 '+'AB'[trial]+' 时刻 '+time+' '+issues.join('，'))
     if(process.env.REVIEW_LABELS&&['displacement','beats'].includes(course)&&trial===1&&t===487){
      await page.locator('#viewport').screenshot({path:'.cache/labels-'+course+'-'+width+'.png'})
     }
     frames++
    }
   }
  }
 }
 console.log('探究标注 · 双条件、窄屏和桌面 · '+frames+' 帧无标注重叠、越界或锚点遮挡')
}finally{await browser.close()}
