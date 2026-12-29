import assert from 'node:assert/strict'
import {createPlayer} from '../src/instrument-sound.js'
import {catalog} from '../src/library.js'

// Simulate device and browser state changes independently of OS audio.
// tests/music-sound.mjs separately measures real Web Audio output.
const el=()=>({
 children:[],dataset:{},attrs:{},appendChild(){},
 append(node){this.children.push(node)},replaceChildren(){this.children=[]},
 setAttribute(k,v){this.attrs[k]=String(v)}
})
const ui=Object.fromEntries(['toneStrip','toneKeys','listen','muteInstrument','pitch','toast'].map(id=>['#'+id,el()]))
const handlers={},timers=new Set()
globalThis.document={querySelector:s=>ui[s],createElement:el,createElementNS:el,hidden:false}
globalThis.window=globalThis
window.addEventListener=(type,fn)=>{handlers[type]=fn}
window.setTimeout=fn=>{timers.add(fn);return fn}
window.clearTimeout=fn=>timers.delete(fn)
const contexts=[]
let behavior='unlock'
class Audio{
 state='suspended'
 destination={}
 sampleRate=48000
 currentTime=0
 voices=[]
 outputs=[]
 constructor(){contexts.push(this)}
 resume(){
  this.mode=behavior
  if(behavior==='running'){this.state='running';return Promise.resolve()}
  return new Promise((resolve,reject)=>{
   this.unlock=()=>{this.state='running';resolve()}
   this.fail=reject
  })
 }
 close(){this.state='closed';return Promise.resolve()}
 createGain(){
  const gain={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},
   cancelScheduledValues(){},setTargetAtTime(v){gain.value=v}}
  const node={gain,connect:to=>{if(to===this.destination)this.outputs.push(node);return to},
   disconnect(){node.off=true}}
  return node
 }
 createOscillator(){
  const frequency={}
  return {frequency,connect:to=>to,disconnect(){},stop(){},start:()=>{
   this.voices.push(frequency.value)
   // A suspended context may only start once a source is started directly
   // in the user's gesture, while resume() itself is still pending.
   if(this.mode==='unlock'&&this.state==='suspended')this.unlock()
  }}
 }
}
window.AudioContext=Audio
let values
const player=createPlayer(change=>player.play(Object.assign(values,change)))
function load(id){
 const course=catalog.find(c=>c.id===id)
 values=course.params.map(p=>p.value)
 player.load(course)
 player.refresh(values)
}
const key=()=>ui['#toneKeys'].children[0].onclick()
const mute=ui['#muteInstrument']
const current=()=>contexts.at(-1)
const check=(hz,n)=>{
 assert.equal(current().state,'running')
 assert.equal(current().voices.length,n)
 assert(Math.abs(current().voices.at(-n)-hz)<.001)
 assert(current().outputs.at(-1).gain.value>0)
 assert.equal(mute.attrs['aria-pressed'],'false')
}
load('xylophone')
assert.equal(contexts.length,0)
key()
check(523.25113,3)
await Promise.resolve()
assert.equal(timers.size,0)
current().close()
behavior='running'
load('panpipes')
key()
check(261.62556,3)
assert.equal(contexts.length,2)

// A delayed refusal from the previous course cannot mute the new one.
behavior='pending'
current().state='suspended'
key()
const fail=current().fail,old=current().outputs.at(-1)
load('guitar')
assert(old.off||!old.gain.value)
behavior='running'
key()
const active=current().outputs.at(-1)
fail(new Error('previous course'))
await Promise.resolve()
assert.equal(mute.attrs['aria-pressed'],'false')
assert(!active.off&&active.gain.value>0)
assert.equal(current().voices.at(-5),110)
assert.equal(ui['#toast'].textContent,undefined)

// A failed or indefinitely suspended attempt must stay retryable.
for(const reason of ['rejected','timeout']){
 behavior='pending'
 current().state='suspended'
 key()
 const stalled=current()
 if(reason==='rejected'){stalled.fail(new Error(reason));await Promise.resolve()}
 else for(const fn of [...timers])fn()
 assert.equal(stalled.state,'closed')
 assert.equal(mute.attrs['aria-pressed'],'false')
 behavior='running'
 key()
 check(110,5)
}
mute.onclick()
key()
assert.equal(current().voices.length,5)
mute.onclick()
assert.equal(current().voices.length,10)
handlers.pagehide({persisted:false})
assert.equal(current().state,'closed')
window.webkitAudioContext=Audio
delete window.AudioContext
load('xylophone')
document.hidden=true
const before=contexts.length
key()
assert.equal(contexts.length,before)
document.hidden=false
ui['#listen'].onclick()
check(523.25113,3)
console.log('乐器解锁、切课、拒绝与超时恢复、静音、后台及兼容上下文通过')
