// Start both channels at the same sample. Two independently started players
// would introduce a phase error, especially visible at the cancellation null.
export function synthesize(samples,rate,tones){
 const fade=.015*rate
 for(let i=0;i<samples.length;i++){
  let y=0
  for(const {frequency,amplitude,phase} of tones)
   y+=amplitude*Math.sin(2*Math.PI*frequency*i/rate+phase)
  samples[i]=.07*y*Math.min(1,i/fade,(samples.length-1-i)/fade)
 }
}
export function setupListening(stage,tones,toast){
 stage.insertAdjacentHTML('afterend',
  '<div class="freeKeys beatKeys" role="group" aria-label="试听当前搭配">'+
  ['只听甲','只听乙','听叠加'].map((s,i)=>'<button data-listen="'+i+'" aria-pressed="false">'+s+'</button>').join('')+
  '<button data-stop disabled>停止</button></div><p class="beatHint" role="status"></p>')
 const row=stage.nextElementSibling,hint=row.nextElementSibling
 const buttons=[...row.querySelectorAll('[data-listen]')],stop=row.lastElementChild
 let ctx,source,revision=0,available
 function silence(){
  revision++
  if(source){source.onended=null;source.stop();source.disconnect();source=null}
  stop.disabled=true
  for(const b of buttons)b.setAttribute('aria-pressed','false')
 }
 async function play(index){
  silence()
  const token=revision
  stop.disabled=false
  buttons[index].setAttribute('aria-pressed','true')
  try{
   ctx??=new AudioContext()
   if(ctx.state!=='running')await ctx.resume()
   if(token!==revision)return
   const buffer=ctx.createBuffer(1,3*ctx.sampleRate,ctx.sampleRate)
   synthesize(buffer.getChannelData(0),ctx.sampleRate,index===2?available:[available[index]])
   source=ctx.createBufferSource()
   source.buffer=buffer
   source.connect(ctx.destination)
   source.onended=()=>{if(token===revision)silence()}
   source.start()
  }catch{
   if(token===revision){silence();toast('当前浏览器无法试听，仍可比较波形。')}
  }
 }
 buttons.forEach((b,i)=>b.onclick=()=>play(i))
 stop.onclick=silence
 window.addEventListener('pagehide',silence)
 document.addEventListener('visibilitychange',silence)
 return {
  update(values){
   silence()
   available=tones(values)
   const [a,b]=available
   buttons[0].disabled=!a.amplitude
   buttons[1].disabled=!b.amplitude
   buttons[2].disabled=!a.amplitude&&!b.amplitude
   const nullPair=a.frequency===b.frequency&&a.amplitude===b.amplitude&&Math.abs(Math.abs(a.phase-b.phase)-Math.PI)<1e-9
   hint.textContent=buttons[2].disabled?'调高任一振幅后试听。':
    nullPair?'两路等幅、同频、反相，叠加后无声。可分别试听。':
    '试听当前搭配的前 3 秒，声音按实际频率播放，画面为慢放。'
  },
  close(){
   window.removeEventListener('pagehide',silence)
   document.removeEventListener('visibilitychange',silence)
   silence()
   ctx?.close()
  }
 }
}
