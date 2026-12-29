// Check real WebGL output. A part's bounds can fill the viewport while
// every visible triangle, stroke or sample lies outside the magnified crop.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader/i.test(m.text()))errors.push(m.text())})
 page.setDefaultTimeout(15000)
 const q=s=>page.locator(s)
 let frames=0
 const cases=[
  ['watch','表圈'],['watch','表耳'],['guitar','卷弦柱与绕弦'],['piston','火花塞'],
  ['mirror','翅背印纹'],['moon','月相小窗'],['crystal','顶点原子切面',3],
  ['braking','停止位置线'],['wave','绳上各质点'],['field','球面采样点',1],
  ['field','场向光标'],['surface','膜面积采样点']
 ]
 for(const [id,name,step=0] of cases){
  await page.goto(new URL('../dist/lesson.html#'+id,import.meta.url).href)
  await q('#viewport[data-ready="'+id+'"]').waitFor()
  await q('#timeline').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},step*1000+347)
  await q('#disassemble').click()
  await q('[data-piece]').first().waitFor()
  const found=await page.evaluate(name=>{
   for(let i=0;i<40;i++){
    const part=Array.from(document.querySelectorAll('[data-piece]')).find(b=>b.textContent===name)
    if(part){part.click();return true}
    document.querySelector('#nextPiece').click()
   }
   return false
  },name)
  assert(found,id+' missing '+name)
  await q('.stage.singlePiece').waitFor()
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  for(const action of ['start','zoom','turn','reset']){
   const result=await page.evaluate(action=>{
    const canvas=document.querySelector('#viewport canvas')
    const key=key=>canvas.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
    if(action==='zoom')for(let i=0;i<12;i++)key('+')
    else if(action==='turn'){key('ArrowRight');key('ArrowDown')}
    else key('Home')
    // Read before the WebGL drawing buffer is discarded.
    return new Promise(resolve=>requestAnimationFrame(()=>{
     const image=document.createElement('canvas'),ctx=image.getContext('2d')
     image.width=canvas.width;image.height=canvas.height
     ctx.drawImage(canvas,0,0)
     const rgba=ctx.getImageData(0,0,image.width,image.height).data
     let pixels=0
     for(let i=3;i<rgba.length;i+=4)if(rgba[i]>8)pixels++
     resolve({pixels,scale:document.querySelector('#scale').textContent})
    }))
   },action)
   const label=id+' '+name+' '+action
   assert.equal(await q('#partTitle').textContent(),name,label)
   const normal=action==='start'||action==='reset'
   assert.equal(result.scale,normal?'100%':'500%',label)
   const min=normal&&id==='moon'?4000:normal&&['wave','field','surface'].includes(id)?100:8
   assert(result.pixels>min,label+' visible pixels '+result.pixels)
   frames++
  }
  await q('#disassemble').click()
  assert.equal(await q('#timeline').inputValue(),String(step*1000+347))
 }
 assert.deepEqual(errors,[])
 console.log({parts:cases.length,frames})
}finally{await browser.close()}
