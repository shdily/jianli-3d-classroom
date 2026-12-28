// Run after building. Examples:
// node scripts/measure-motion.mjs
// node scripts/measure-motion.mjs .cache/baseline dist --id=watch
import {chromium} from 'playwright-core'
import {access} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {exhibits} from '../src/showcase.js'

const {positionals,values}=parseArgs({allowPositionals:true,options:{id:{type:'string'}}})
const builds=positionals.length?positionals:['dist']
const ids=exhibits.map(x=>x.id).filter(id=>values.id===undefined||id===values.id)
if(!ids.length||builds.length>2)throw Error('用法：node scripts/measure-motion.mjs [基线目录] [当前目录] [--id=watch]')
for(const dir of builds)await access(resolve(dir,'lab.html'))

// One synchronous Three.js render submits one batch of draw calls. Record
// the first draw of each batch, ignoring offscreen passes and skipped RAFs.
// No GPU readback in the hot path: these are submission, not present times.
function sample(canvas){
 const gl=canvas.getContext('webgl2')
 if(!gl||gl.isContextLost()||document.hidden)throw Error('画布不可用')
 const mode=document.querySelector('#modes [aria-pressed=true]')?.dataset.mode
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const renderer=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
 const size=gl.drawingBufferWidth+'×'+gl.drawingBufferHeight
 let target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
 const bind=gl.bindFramebuffer
 gl.bindFramebuffer=function(type,buffer){
  bind.call(this,type,buffer)
  if(type!==gl.READ_FRAMEBUFFER)target=buffer
 }
 return new Promise((resolve,reject)=>{
  const frames=[],warm=performance.now()+400
  const timeout=setTimeout(()=>reject(Error('绘制批次不足，请检查模型是否自动播放')),15000)
  let row
  function finishBatch(){
   const end=performance.now()
   if(row.start>=warm){
    row.submit=end-row.start
    frames.push(row)
    if(frames.length>=15&&row.start-frames[0].start>=1800){
     clearTimeout(timeout)
     if(document.hidden||gl.isContextLost())reject(Error('测量过程中画布不可用'))
     else resolve({renderer,size,mode,frames})
    }
   }
   row=null
  }
  for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   const draw=gl[method],index=method.startsWith('drawElements')?1:2
   const instance=method.endsWith('Instanced')
   gl[method]=function(...args){
    if(!target){
     if(!row){
      row={start:performance.now(),calls:0,triangles:0}
      queueMicrotask(finishBatch)
     }
     row.calls++
     const n=args[index],m=instance?args[args.length-1]:1
     if(args[0]===gl.TRIANGLES)row.triangles+=Math.floor(n/3)*m
     if(args[0]===gl.TRIANGLE_FAN||args[0]===gl.TRIANGLE_STRIP)row.triangles+=Math.max(0,n-2)*m
    }
    return draw.apply(this,args)
   }
  }
 })
}

async function measure(browser,dir,id){
 const context=await browser.newContext({viewport:{width:1360,height:824},offline:true,deviceScaleFactor:1,reducedMotion:'no-preference'})
 try{
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText))
  await page.goto(pathToFileURL(resolve(dir,'lab.html')).href+'#'+id)
  const canvas=page.locator('#labVisual[data-ready="'+id+'"] canvas')
  await canvas.waitFor({state:'visible',timeout:15000})
  const data=await canvas.evaluate(sample)
  if(errors.length)throw Error(errors.join(' / '))
  return data
 }catch(e){
  throw Error(dir+' '+id+' 测量失败，'+e.message,{cause:e})
 }finally{await context.close()}
}
const round=x=>+x.toFixed(1)
function quantile(xs,p=.5){
 const sorted=[...xs].sort((a,b)=>a-b),i=(sorted.length-1)*p,l=Math.floor(i)
 return round(sorted[l]+(sorted[Math.ceil(i)]-sorted[l])*(i-l))
}
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
 console.log('Chromium '+browser.version()+' · 离线 · 1360×824 @1x · 每台预热 400 ms，继续测量至少 1.8 秒、15 批')
 console.log('间隔按画布实际绘制批次的首个调用时间计算。提交耗时从首个调用到本批结束，包含探针开销，不含 GPU 呈现等待。单位为毫秒。')
 const rows=[]
 for(const id of ids)for(const dir of builds){
  const {renderer,size,mode,frames}=await measure(browser,dir,id)
  if(!rows.length)console.log(renderer)
  const intervals=frames.slice(1).map((f,i)=>f.start-frames[i].start)
  const fps=round(1000*intervals.length/(frames.at(-1).start-frames[0].start))
  rows.push({模型:id,目录:dir,视图:mode,画布:size,批次:frames.length,每秒绘制:fps,
   间隔P50:quantile(intervals),间隔P95:quantile(intervals,.95),'超过50ms':intervals.filter(x=>x>50).length,
   提交P50:quantile(frames.map(f=>f.submit)),调用P50:quantile(frames.map(f=>f.calls)),三角形P50:quantile(frames.map(f=>f.triangles))})
 }
 console.table(rows)
}finally{await browser.close()}
