import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {activities} from '../src/activities.js'

// Paused lessons need to react to caption changes without a clock tick,
// including when a different step wraps onto more lines.
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.setDefaultTimeout(12000)
 const q=sel=>page.locator(sel)
 let frames=0
 for(const id of ['p-mean-next-door','u-watch-drift','p-bar-octave','m-pipe-overblow','m-route-shortcut']){
  const {course,step}=activities.find(x=>x.id===id)
  for(const width of [320,390,1024,1440]){
   await page.setViewportSize({width,height:840})
   await page.goto(new URL('../dist/lesson.html?activity='+id+'#'+course,import.meta.url).href)
   await q('#viewport[data-ready="'+course+'"]').waitFor()
   await q('[data-trial="0"][aria-pressed=true]').waitFor()
   for(const [index,at] of [step,step,(step+1)%4,step,step].entries()){
    if(index===1||index===4)await q('#cc').evaluate(el=>el.click())
    if(index!==1&&index!==4)await q('#timeline').evaluate((slider,at)=>{
     slider.value=at*1000+500
     slider.dispatchEvent(new Event('input'))
    },at)
    const state=await page.evaluate(async()=>{
     for(let n=0;n<5;n++)await new Promise(r=>requestAnimationFrame(r))
     const rect=el=>el.getBoundingClientRect()
     const all=sel=>[...document.querySelectorAll(sel)].filter(el=>el.offsetWidth)
     const frame=rect(document.querySelector('#viewport'))
     const labels=all('.tag b')
     const caption=document.querySelector('.caption')
     const issues=[]
     for(const box of all('.dock,.caption')){
      const b=rect(box)
      for(const tag of [...labels,...all('.gizmo,.zooming')]){
       const r=rect(tag)
       if(r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)issues.push(tag.textContent+' × '+box.className)
      }
     }
     for(const el of labels){
      const r=rect(el),a=rect(el.parentElement)
      const reach=Math.hypot(Math.max(0,a.x-r.right,r.left-a.x),Math.max(0,a.y-r.bottom,r.top-a.y))
      if(reach>(frame.width<530?72:90)+.1)issues.push(el.textContent+' 引线过长')
      if(a.y>=rect(document.querySelector('.dock')).top)issues.push(el.textContent+' 锚点被挡')
     }
     return {issues,visible:!!caption.offsetHeight,tags:labels.map(el=>el.textContent),overflow:document.documentElement.scrollWidth>innerWidth+1}
    })
    const key=[id,width,index].join(' ')
    assert.equal(state.visible,index>0&&index<4,key)
    assert.equal(state.overflow,false,key)
    assert.deepEqual(state.issues,[],key+' '+state.issues.join('，'))
    if(at===step){
     assert(state.tags.length,key+' 没有可见标签')
     if(course==='mean')assert.equal(state.tags.length,4,key)
    }
    if(index===1&&process.env.REVIEW_CAPTIONS)await q('#viewport').screenshot({path:'.cache/cc-'+course+'-'+width+'.png'})
    frames++
   }
  }
  console.log(course,'字幕开关、换行和锚点检查通过')
 }
 assert.deepEqual(errors,[])
 console.log('字幕避让 · '+frames+' 个画面')
}finally{await browser.close()}
