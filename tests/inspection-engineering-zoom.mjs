// Run against the built engineering viewer. Use a real pixel count since
// a centred but hollow ring can still leave nothing on screen at 500%.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const errors=[]
 const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}})
 page.setDefaultTimeout(20000)
 page.on('pageerror',e=>errors.push(e.message))
 const q=s=>page.locator(s)
 const cases=[['watch','P002'],['watch','P119'],['edrive','P100'],['drone','P030'],
  ['submarine','P004'],['submarine','P143'],['piston','P002'],['turbofan','P001']]
 let checks=0
 for(const [id,code] of cases){
  await page.goto(new URL('../dist/lab.html#'+id+'/'+code,import.meta.url).href)
  await q('#labVisual[data-ready="'+id+'"]').waitFor()
  await q('#pieceSummary').waitFor()
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const name=await q('#pieceSummary').textContent()
  assert(name.includes(code),name)
  for(const action of ['start','zoom','turn','fit']){
   const frame=await page.evaluate(async action=>{
    const host=document.querySelector('#labVisual'),canvas=host.querySelector('canvas')
    const key=key=>host.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
    if(action==='zoom')for(let i=0;i<8;i++)document.querySelector('#near').click()
    else if(action==='turn'){key('ArrowLeft');key('ArrowDown')}
    else if(action==='fit')document.querySelector('#fit').click()
    else document.querySelector('#resetView').click()
    await new Promise(resolve=>requestAnimationFrame(resolve))
    const image=document.createElement('canvas')
    image.width=canvas.width;image.height=canvas.height
    const ctx=image.getContext('2d')
    ctx.drawImage(canvas,0,0)
    const data=ctx.getImageData(0,0,image.width,image.height).data
    let pixels=0
    for(let i=3;i<data.length;i+=4)if(data[i]>8)pixels++
    return {pixels,scale:document.querySelector('#fit').textContent}
   },action)
   const label=id+' '+code+' '+action
   assert.equal(frame.scale,['start','fit'].includes(action)?'100%':'500%',label)
   assert(frame.pixels>80,label+' visible pixels '+frame.pixels)
   checks++
  }
  await q('#backAssembly').click()
  assert(await q('#pieceSummary').isHidden())
 }
 assert.deepEqual(errors,[])
 console.log({parts:cases.length,checks})
}finally{await browser.close()}
