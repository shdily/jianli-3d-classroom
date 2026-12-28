import assert from 'node:assert/strict'
import {synthesize} from '../src/free/beat-listening.js'
import {beats,lab,tones} from '../src/free/beatsbench.js'

const [standard,,,quarter,cancel,empty]=lab.presets.map(p=>p.values)
const [a,b]=tones(standard)
const [,lead]=tones(quarter)
const shifted=beats(quarter)
assert.deepEqual([a.frequency,b.frequency,lead.phase],[100,104,Math.PI/2])

for(const rate of [44100,48000,96000]){
 const render=channels=>{
  const samples=new Float32Array(3*rate).fill(NaN)
  synthesize(samples,rate,channels)
  return samples
 }
 const first=render([a]),second=render([b]),ahead=render([lead])
 // Count complete cycles in an interior second, away from the fades.
 for(const [samples,hz] of [[first,100],[second,104]]){
  let crossings=0
  for(let i=rate+2;i<=2*rate+1;i++)if(samples[i-1]<=0&&samples[i]>0)crossings++
  assert.equal(crossings,hz,rate+' Hz 采样下的正向过零次数')
 }
 // Quadrature gives the gain independently of the carrier's zero crossings.
 const cosine=render([{...a,phase:Math.PI/2}])
 const sum=render([a,b]),offset=render([a,lead]),half=render([{...b,amplitude:.5},a])
 const inPhase=render([a,a]),nullPair=render(tones(cancel)),silent=render(tones(empty))
 let fadeError=0,mixError=0
 for(let i=0;i<sum.length;i++){
  const t=i/rate,edge=Math.min(i,sum.length-1-i)/rate
  const gain=.07*Math.min(1,edge/.015)
  fadeError=Math.max(fadeError,Math.abs(Math.hypot(first[i],cosine[i])-gain))
  mixError=Math.max(mixError,
   Math.abs(sum[i]-2*gain*Math.cos(4*Math.PI*t)*Math.sin(204*Math.PI*t)),
   Math.abs(offset[i]-first[i]-ahead[i]),Math.abs(half[i]-first[i]-.5*second[i]),
   Math.abs(inPhase[i]-2*first[i]))
 }
 assert.ok(fadeError<1e-8,rate+' Hz · 首尾各 15 ms 淡变误差 '+fadeError)
 assert.ok(mixError<2e-8,rate+' Hz · 逐采样叠加误差 '+mixError)
 for(let i=rate;i<2*rate;i+=97)
  assert.ok(Math.abs(offset[i]-.07*shifted.sample(i/rate).sum)<1e-8,'乙超前 90° 时试听与示波读数一致')
 assert.ok(nullPair.every(x=>Math.abs(x)<1e-10),'等幅同频反相应全程相消')
 assert.ok(silent.every(x=>x===0),'空台应全程为零')
}
console.log('拍频试听数学验证通过 · 44.1 / 48 / 96 kHz，频率、相位、振幅、相消及淡入淡出')

if(!process.argv.includes('--math-only'))await checkBrowser()

async function checkBrowser(){
 const {chromium}=await import('playwright-core')
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
 try{
  const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1360,height:865}})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  // Observe native Web Audio calls. Keep only statistics of generated buffers.
  await page.addInitScript(()=>{
   const audio=window.beatAudio={sources:[],contexts:new Set()}
   const create=AudioContext.prototype.createBufferSource
   AudioContext.prototype.createBufferSource=function(...args){
    const node=create.apply(this,args),event={}
    audio.contexts.add(this)
    audio.sources.push(event)
    node.addEventListener('ended',()=>{event.ended=true})
    for(const method of ['start','connect','stop','disconnect']){
     const native=node[method].bind(node)
     node[method]=(...args)=>{
      if(method==='start'){
       const buffer=node.buffer,rate=buffer.sampleRate,samples=buffer.getChannelData(0)
       event.valid=this.state==='running'&&rate===this.sampleRate&&buffer.length===3*rate&&buffer.numberOfChannels===1
       event.peak=samples.reduce((max,x)=>Math.max(max,Math.abs(x)),0)
       // Resolve both sine and cosine components over one unfaded second.
       event.bins=[100,104].flatMap(hz=>{
        let sin=0,cos=0
        for(let i=rate;i<2*rate;i++){
         const angle=2*Math.PI*hz*i/rate
         sin+=samples[i]*Math.sin(angle)
         cos+=samples[i]*Math.cos(angle)
        }
        return [2*sin/rate,2*cos/rate]
       })
      }
      const result=native(...args)
      event[method]=method!=='connect'||args[0]===this.destination
      return result
     }
    }
    return node
   }
  })
  const q=s=>page.locator(s)
  const listen=q('.beatKeys [data-listen]'),stop=q('.beatKeys [data-stop]'),hint=q('.beatHint[role=status]')
  const state=async(active=-1,disabled=[false,false,false])=>{
   assert.deepEqual(await listen.evaluateAll(keys=>keys.map(k=>[k.getAttribute('aria-pressed'),k.disabled])),
    disabled.map((off,i)=>[String(active===i),off]))
   assert.equal(await stop.isDisabled(),active===-1)
  }
  let count=0
  const released=async()=>{
   const sources=await page.evaluate(()=>window.beatAudio.sources)
   assert.equal(sources.length,count,'切换配置不应自行发声')
   assert.ok(sources.every(s=>s.disconnect&&(s.stop||s.ended)),'所有旧音源均应停止并断开')
  }
  const play=async(index,bins,disabled)=>{
   await listen.nth(index).click()
   await page.waitForFunction(i=>window.beatAudio.sources[i]?.start,count)
   const sources=await page.evaluate(()=>window.beatAudio.sources)
   assert.equal(sources.length,++count,'每次点击只启动一个音源')
   const current=sources.pop()
   assert.ok(sources.every(s=>s.stop&&s.disconnect),'换路试听应释放旧音源')
   assert.ok(current.connect&&current.valid&&!current.stop,'应按设备采样率播放 3 秒单声道纯音')
   assert.ok(bins.every((x,i)=>Math.abs(current.bins[i]-x)<1e-7),'试听频率、相位或振幅错误 '+current.bins)
   if(bins.every(x=>x===0))assert.ok(current.peak<1e-10,'反相相消时缓冲区应无声')
   await state(index,disabled)
  }
  await page.goto(new URL('../dist/index.html#experiments/free/beatsbench',import.meta.url).href)
  await q('.freeStudio[data-ready="beatsbench"]').waitFor()
  await state()
  await released()
  await play(0,[.07,0,0,0])
  await play(1,[0,0,.07,0])
  await stop.click()
  await released()
  await state()
  await play(2,[.07,0,.07,0])
  await q('[data-slot="5"]').selectOption('2')
  await released()
  await state()
  await play(2,[.07,0,0,.07])
  await q('[data-slot="2"]').selectOption('0')
  await released()
  await play(2,[0,0,0,.07],[true,false,false])
  await q('#freeClear').click()
  await released()
  await state(-1,[true,true,true])
  assert.match(await hint.innerText(),/振幅/)
  await q('[data-example="4"]').click()
  assert.match(await hint.innerText(),/相消|反相/)
  await play(2,[0,0,0,0])
  await page.waitForFunction(()=>window.beatAudio.sources.at(-1).ended)
  await state()
  await released()
  await play(1,[-.07,0,0,0])
  const other=q('.freeBenches a[aria-current="false"]').first()
  const next=(await other.getAttribute('href')).split('/').pop()
  await other.click()
  await q('.freeStudio[data-ready="'+next+'"]').waitFor()
  await page.waitForFunction(()=>[...window.beatAudio.contexts].every(ctx=>ctx.state==='closed'))
  await released()
  assert.equal(await listen.count(),0)
  assert.deepEqual(errors,[])
  console.log('离线 Chrome 拍频试听通过 · 换路、停止、调相、静音、空台、自然结束及切换装置释放')
 }finally{await browser.close()}
}
