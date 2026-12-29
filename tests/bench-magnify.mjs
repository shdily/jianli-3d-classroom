// Run against the production build. Previously the view through the
// centre of a ring, through two clamps or between floats was empty at 4.6x.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(12000)
 const q=s=>p.locator(s)
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 let frames=0,labels=0
 for(const [id,name] of [['machine-planetary','内齿圈'],['apparatus-resonance','管夹与支臂'],['landscape-lock','水位浮标']]){
  await p.goto(new URL('../dist/experiment.html#'+id,import.meta.url).href)
  await q('#bench[data-ready="'+id+'"]').waitFor()
  await q('#splitBench').click()
  await q('[data-part="1"]').waitFor()
  for(const width of [320,960,390]){
   await p.setViewportSize({width,height:844})
   await wait()
   const sizes=await q('#partLabels button').evaluateAll(buttons=>buttons.map(b=>[
    b.textContent,b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight
   ]))
   assert(sizes.length>=10)
   labels+=sizes.length
   for(const [label,x,y] of sizes)assert(x<=1&&y<=1,id+' '+width+' '+label+' clipped')
  }
  await p.getByRole('button',{name:'单独观察'+name,exact:true}).click()
  await wait()
  for(const step of ['zoom','ArrowRight','ArrowDown','Home']){
   // Read in the same frame as paint, before the buffer is discarded.
   const count=await p.evaluate(step=>{
    const canvas=document.querySelector('#benchCanvas')
    if(step==='zoom')for(let i=0;i<9;i++)document.querySelector('#zoomUp').click()
    else canvas.dispatchEvent(new KeyboardEvent('keydown',{key:step,bubbles:true}))
    return new Promise(resolve=>requestAnimationFrame(()=>{
     const image=document.createElement('canvas'),ctx=image.getContext('2d')
     image.width=canvas.width;image.height=canvas.height
     ctx.drawImage(canvas,0,0)
     const rgba=ctx.getImageData(0,0,image.width,image.height).data
     let pixels=0
     for(let i=3;i<rgba.length;i+=4)if(rgba[i]>8)pixels++
     resolve(pixels)
    }))
   },step)
   assert(count>80,id+' '+step+' '+count+' visible pixels')
   frames++
  }
  await q('#partAll').click()
  await q('#splitBench').click()
  assert.equal(await q('#bench').getAttribute('data-inspect'),'whole')
 }
 assert.deepEqual(errors,[])
 console.log({frames,labels})
}finally{await browser.close()}
