// Isolated tones for comparing a measured pitch. The oscillator always uses
// the same frequency as the model, regardless of the animation's slow motion.
import {instruments} from './music.js'
import {$,icon,toast} from './ui.js'

const setup={
 xylophone:['敲一下','音条','点音条试听'],
 panpipes:['吹一下','音管','点音管试听'],
 guitar:['拨一下','品位','点指板或第五弦试听']
}
export function soundTone(ctx,id,values){
 return measuredTone(ctx,id,instruments[id](...values))
}
export function measuredTone(ctx,id,{frequency,force,closed=true}){
 const pipe=id==='panpipes',bar=id==='xylophone'
 const spectrum=pipe?(closed?[[1,1],[3,.055],[5,.015]]:[[1,1],[2,.12],[3,.036],[4,.018]]):
  bar?[[1,1],[2.756,.23],[5.404,.075]]:[[1,1],[2,.47],[3,.26],[4,.09],[6,.043]]
 const t=ctx.currentTime,volume=ctx.createGain()
 volume.gain.value=bar?.044*force:pipe?.086:.103
 volume.connect(ctx.destination)
 const attack=pipe?.062:bar?.002:.006
 const duration=pipe?1.04:bar?.97:1.86
 for(const [ratio,amplitude] of spectrum){
  if(frequency*ratio>=ctx.sampleRate*.48)continue
  const oscillator=ctx.createOscillator(),envelope=ctx.createGain()
  oscillator.frequency.value=frequency*ratio
  const end=t+duration/(pipe?1:Math.sqrt(ratio))
  const g=envelope.gain
  g.setValueAtTime(0,t)
  g.linearRampToValueAtTime(amplitude,t+attack)
  if(pipe)g.linearRampToValueAtTime(.88*amplitude,end-.24)
  g.exponentialRampToValueAtTime(.0001,end)
  oscillator.connect(envelope)
  envelope.connect(volume)
  oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();if(ratio===1)volume.disconnect()}
  oscillator.start(t);oscillator.stop(end+.01)
 }
 return ()=>{
  const now=ctx.currentTime
  // While the device is suspended, its clock is frozen. A fade would
  // otherwise let the old attack through on the next lesson's first note.
  if(ctx.state!=='running'){volume.disconnect();return}
  volume.gain.cancelScheduledValues(now)
  volume.gain.setTargetAtTime(0,now,.008)
 }
}
export function createPlayer(choose){
 const strip=$('#toneStrip'),keys=$('#toneKeys'),listen=$('#listen'),mute=$('#muteInstrument')
 let ctx,release,watchdog,muted=false,id,token=0
 function silence(){
  token++
  clearTimeout(watchdog)
  release?.();release=null
 }
 function closeAudio(){
  const old=ctx
  ctx=null
  if(old&&old.state!=='closed')old.close()?.catch(()=>{})
 }
 function toggle(off){
  muted=off
  mute.innerHTML=icon(off?'VolumeX':'Volume2')
  mute.title=off?'打开乐器声':'关闭乐器声'
  mute.setAttribute('aria-label',mute.title)
  mute.setAttribute('aria-pressed',off)
  if(off)silence()
 }
 function load(course){
  silence()
  id=course.id
  strip.hidden=!setup[id]
  keys.replaceChildren()
  if(strip.hidden)return
  const [verb,noun]=setup[id]
  listen.innerHTML=icon('Play')+verb
  const {min,max}=course.params[0]
  for(let i=min;i<=max;i++){
   const b=document.createElement('button')
   b.textContent=id==='guitar'?i:instruments[id](i,1).note
   b.dataset.tone=i
   b.setAttribute('aria-label',noun+' '+i+(id==='guitar'?'':' · '+b.textContent))
   b.onclick=()=>choose({0:i})
   keys.append(b)
  }
  toggle(muted)
 }
 function refresh(values){
  if(strip.hidden)return
  for(const b of keys.children)b.setAttribute('aria-pressed',+b.dataset.tone===values[0])
  const {frequency,note,cents,harmonic}=instruments[id](...values)
  const label=id==='panpipes'&&harmonic>1?harmonic+' 次谐波':note+(cents?' '+(cents>0?'+':'')+cents+' 音分':'')
  $('#pitch').textContent=label+' · '+frequency.toFixed(1)+' Hz'
 }
 function play(values){
  if(muted||strip.hidden||document.hidden)return
  silence()
  const order=token
  function failed(){
   // A delayed rejection from a previous note must not mute its successor.
   if(order!==token)return
   silence()
   closeAudio()
   toast('乐器声音未启动。请检查浏览器声音权限，再点“'+setup[id][0]+'”试听。')
  }
  try{
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!ctx||ctx.state==='closed')ctx=new Audio()
   if(ctx.state!=='running'){
    // Start the source in this same gesture. Some browsers defer resume()
    // until a source starts, and a denied request can stay pending.
    const device=ctx
    watchdog=setTimeout(()=>{if(device.state!=='running')failed()},1800)
    device.resume()?.then(()=>{
     if(order===token&&device.state==='running')clearTimeout(watchdog)
    },failed)
   }
   release=soundTone(ctx,id,values)
  }catch{failed()}
 }
 mute.onclick=()=>{toggle(!muted);if(!muted)choose({})}
 listen.onclick=()=>{toggle(false);choose({})}
 window.addEventListener('pagehide',e=>{silence();if(!e.persisted)closeAudio()})
 return {play,refresh,load,silence,get hint(){return setup[id]?.[2]}}
}
