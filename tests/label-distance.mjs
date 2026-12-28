// Measure the visible space between the projected dot and the closest
// text edge. Measuring to the text centre would penalize long names.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {catalog} from '../src/library.js'
import {exhibits} from '../src/showcase.js'
import {cards} from '../scripts/workshops.mjs'

function inspect(kind){
 const rect=e=>e.getBoundingClientRect(),all=s=>[...document.querySelectorAll(s)]
 const measure=(el,dot)=>{
  const r=rect(el),a=rect(dot),x=a.x+a.width/2,y=a.y+a.height/2
  const gap=Math.hypot(Math.max(0,x-r.right,r.left-x),Math.max(0,y-r.bottom,r.top-y))
  return {r,x,y,gap,text:el.textContent}
 }
 const [host,labels,dots,tools]={
  lab:['#labVisual','#callouts button','#callouts circle','.benchTop,.lens,.benchHint'],
  lesson:['#viewport','.tag b',null,'.zooming,.gizmo,.dock,.viewtools,.status'],
  experiment:['#benchCanvas','.benchTags span','.benchTags circle']
 }[kind]
 const frame=rect(document.querySelector(host)),anchors=dots&&all(dots)
 const items=all(labels).flatMap((el,i)=>el.offsetWidth?[measure(el,dots?anchors[i]:el.parentElement)]:[])
 const controls=tools?all(tools).filter(e=>e.offsetWidth).map(rect):[]
 const issues=[]
 for(const item of items){
  const {r,gap,text}=item
  if(r.left<frame.left-1||r.top<frame.top-1||r.right>frame.right+1||r.bottom>frame.bottom+1)issues.push(text+' 越界')
  if(gap<4.8)issues.push(text+' 盖住标记')
  for(const other of items){
   if(other===item)continue
   if(other.x>r.left-3&&other.x<r.right+3&&other.y>r.top-3&&other.y<r.bottom+3)issues.push(text+' 遮挡 '+other.text)
  }
  for(const box of [...controls,...items.map(t=>t.r)])if(box!==r&&r.left<box.right&&r.right>box.left&&r.top<box.bottom&&r.bottom>box.top)
   issues.push(text+' 遮挡控件或其他标注')
 }
 return {gaps:items.map(x=>Math.round(x.gap)),issues}
}
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(12000)
 for(const [kind,ready,models] of [['lab','#labVisual',exhibits],['experiment','#bench',cards],['lesson','#viewport',catalog]]){
  const gaps=[],long=[]
  let frames=0
  for(const width of [1440,375]){
   await page.setViewportSize({width,height:840})
   for(const {id} of models){
    await page.goto(new URL('../dist/'+kind+'.html#'+id,import.meta.url).href)
    await page.locator(ready+'[data-ready="'+id+'"]').waitFor()
    if(kind==='experiment')await page.locator('#benchTags').evaluate(b=>{if(b.getAttribute('aria-pressed')!=='true')b.click()})
    const check=async()=>{
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
     const result=await page.evaluate(inspect,kind)
     errors.push(...result.issues.map(s=>[kind,id,width,s]))
     if(kind==='lab'&&!result.gaps.length)errors.push([id,width,'无标注'])
     gaps.push(...result.gaps)
     if(Math.max(...result.gaps)>72)long.push([id,width,Math.max(...result.gaps)])
     frames++
    }
    await check()
    if(kind==='lab'){
     await page.locator(ready).press('ArrowRight')
     await page.locator('#near').evaluate(b=>b.click())
     await check()
     for(const mode of ['flow','shell','cut']){
      await page.locator('[data-mode="'+mode+'"]').evaluate(b=>b.click())
      await check()
     }
    }
   }
  }
  gaps.sort((a,b)=>a-b)
  const percentile=n=>gaps[Math.floor(n*gaps.length)]
  console.log(kind,models.length,'个场景',frames,'个画面',gaps.length,'个标签，距离中位数、95 分位、最远值（px）',percentile(.5),percentile(.95),gaps.at(-1),long)
  assert(gaps.length>=models.length)
  assert(percentile(.5)<=24&&percentile(.95)<=46,'标签整体距离过大')
  assert(gaps.at(-1)<=90,'存在超长引线 '+JSON.stringify(long))
  assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
