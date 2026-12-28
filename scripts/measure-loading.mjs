// From the classroom directory:
// node scripts/measure-loading.mjs [.cache/baseline] [dist] [--rounds=4]
// A single path measures just that build. Each sample gets a new context,
// but Chromium, its graphics process and the OS file cache are shared.
import {chromium} from 'playwright-core'
import {access} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'

const {positionals,values}=parseArgs({allowPositionals:true,options:{rounds:{type:'string',default:'4'}}})
const rounds=Number(values.rounds)
if(![3,4,5].includes(rounds)||positionals.length>2){
 throw Error('用法：node scripts/measure-loading.mjs [基线目录] [当前目录] [--rounds=3|4|5]')
}
const builds=positionals.length?positionals:['.cache/baseline','dist']
const cases=['lesson.html#watch','lesson.html#sine','lab.html#watch','lab.html#piston']
for(const dir of builds)for(const file of ['lesson.html','lab.html'])await access(resolve(dir,file))

// Time zero is performance.timeOrigin (navigation start), not goto() return.
// Wait for a draw to the visible framebuffer AFTER the model declares ready.
// Three.js submits a render pass synchronously. The first microtask following
// that batch reads one pixel to fence the GPU before the buffer is discarded.
// This includes readback overhead and does not measure compositor presentation.
function installProbe({selector,id}){
 let ready=null,waiting=false
 const readyObserver=new MutationObserver(changes=>{
  if(!changes.some(c=>c.target.matches(selector)&&c.target.dataset.ready===id))return
  ready=performance.now()
  readyObserver.disconnect()
 })
 readyObserver.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
 const proto=WebGL2RenderingContext.prototype
 for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
  const draw=proto[method]
  proto[method]=function(...args){
   const result=draw.apply(this,args)
   if(ready===null||waiting||!this.canvas.parentElement?.matches(selector))return result
   if(this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)!==null)return result
   waiting=true
   queueMicrotask(()=>{
    if(this.getParameter(this.READ_FRAMEBUFFER_BINDING)!==null){
     waiting=false
     return
    }
    const px=new Uint8Array(4)
    this.readPixels(this.drawingBufferWidth>>1,this.drawingBufferHeight>>1,1,1,this.RGBA,this.UNSIGNED_BYTE,px)
    const frame=performance.now()
    const error=this.getError()
    window.firstModelFrame=error||this.isContextLost()?{error:'WebGL readPixels '+error}:{ready,frame}
   })
   return result
  }
 }
}
async function measure(browser,dir,route){
 const [file,id]=route.split('#')
 const selector=file==='lab.html'?'#labVisual':'#viewport'
 const context=await browser.newContext({viewport:{width:1360,height:824},offline:true,deviceScaleFactor:1,reducedMotion:'no-preference'})
 try{
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText))
  await page.addInitScript(installProbe,{selector,id})
  await page.goto(pathToFileURL(resolve(dir,file)).href+'#'+id,{waitUntil:'domcontentloaded'})
  const handle=await page.waitForFunction(()=>window.firstModelFrame,undefined,{timeout:45000})
  const sample=await handle.jsonValue()
  if(sample.error)errors.push(sample.error)
  if(errors.length)throw Error(errors.join(' / '))
  return sample
 }catch(e){
  throw Error(dir+' '+route+' 测量失败，'+e.message,{cause:e})
 }finally{await context.close()}
}
function median(xs){
 const sorted=[...xs].sort((a,b)=>a-b)
 return (sorted[Math.floor((xs.length-1)/2)]+sorted[Math.floor(xs.length/2)])/2
}
const channel=process.env.CHROME_CHANNEL||'chrome'
const browser=await chromium.launch({channel})
const records=cases.map(()=>builds.map(()=>[]))
try{
 console.log(channel+' '+browser.version()+' · file:// · 1360×824 @1x · '+rounds+' 轮，新上下文，浏览器与系统缓存共享')
 console.log('计时从导航开始，到模型 data-ready 后首批默认帧缓冲绘制并完成中心 1 像素回读。含同步开销，未计屏幕合成。单位为毫秒。')
 for(let round=0;round<rounds;round++){
  // Counterbalance the first build on successive rounds, one page at a time.
  const order=builds.map((_,i)=>i)
  if(round%2)order.reverse()
  for(const [i,route] of cases.entries()){
   const results=[]
   for(const j of order){
    const sample=await measure(browser,builds[j],route)
    records[i][j].push(sample)
    results.push(builds[j]+' '+sample.frame.toFixed(1))
   }
   console.log('第 '+(round+1)+' 轮 · '+route+' · '+results.join(' / '))
  }
 }
 const summary=cases.flatMap((route,i)=>builds.map((dir,j)=>{
  const rows=records[i][j]
  const mid=f=>+median(rows.map(f)).toFixed(1)
  return {场景:route,目录:dir,就绪中位数:mid(r=>r.ready),首帧中位数:mid(r=>r.frame),就绪至首帧中位数:mid(r=>r.frame-r.ready)}
 }))
 console.table(summary)
}finally{await browser.close()}
