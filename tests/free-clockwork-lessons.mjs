import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/clockwork.js'
import {investigations} from '../src/free/clockwork-lessons.js'

const variable={hour:1,gate:2,line:0,tick:3,hidden:0,back:1,bells:1,playback:4,fraction:3,notch:3,sweep:3,catch:0}
const tau=2*Math.PI
const near=(x,y,label)=>assert(Math.abs(x-y)<1e-7,label+' · '+x+' ≠ '+y)
const round=x=>Number(x.toFixed(7))
const dial=x=>(round(x)%60+60)%60
const numeral=x=>dial(x)/5||12
const hm=frame=>frame.time.slice(0,-3)
const two=n=>String(n).padStart(2,'0')
function clock(seconds){
 const t=Math.floor(seconds)
 return [Math.floor(t/3600)%12||12,two(Math.floor(t/60)%60),two(t%60)].join(':')
}
const seen=new Set(),results={}
let frames=0

// Read the settings a pupil sees, independently of the model's option tables.
function settings(values,label){
 assert.equal(values.length,lab.slots.length,label)
 const [hour,minute,second,span,speed]=values.map((v,i)=>{
  assert(Number.isInteger(v)&&lab.slots[i].options[v],label)
  return lab.slots[i].options[v]
 })
 seen.add(values.join())
 const start=parseInt(hour)%12*3600+parseInt(minute)*60+parseInt(second)
 const elapsed=parseInt(span)*(span.endsWith('小时')?3600:span.endsWith('分钟')?60:1)
 const end=start+elapsed
 const {readings}=lab.solve(values)
 assert.deepEqual(readings,[['开始',clock(start)],['结束',clock(end)],['经过',span],['合计秒数',elapsed+' 秒']],label)
 return {label,values,start,elapsed,end,duration:Math.max(6,elapsed/60)/(speed==='快看'?2:1)}
}

// Project each actual pointer tip onto the dial. Keep the unwrapped rotation
// too, so a full turn is distinguishable from a hand that did not move.
function pointer(root,name){
 const hand=root.getObjectByName(name),body=hand.getObjectByName(name+'针身')
 const tip=new Vector3(),p=body.geometry.attributes.position
 for(let i=0;i<p.count;i++)if(p.getY(i)>tip.y)tip.fromBufferAttribute(p,i)
 return (ticks,label)=>{
  const n=-hand.rotation.z*60/tau
  near(n,ticks,label+name)
  const v=body.localToWorld(tip.clone()).sub(hand.getWorldPosition(new Vector3()))
  const angle=tau*dial(ticks)/60,r=Math.hypot(v.x,v.y)
  near(v.x/r,Math.sin(angle),label+name)
  near(v.y/r,Math.cos(angle),label+name)
  return n
 }
}

function inspect(config,shared){
 const {label,values,start,elapsed,end}=config
 const {root,duration,update}=lab.create(values)
 try{
  near(duration,config.duration,label)
  const [hour,minute,second]=['时针','分针','秒针'].map(name=>pointer(root,name))
  const display=name=>root.getObjectByName(name).userData.time
  assert.equal(display('开始'),clock(start),label)
  assert.equal(display('结束'),clock(end),label)
  function sample(delta){
   update(duration*(delta/elapsed))
   const t=start+delta,time=display('现在')
   assert.equal(time,clock(t),label+' @ '+delta)
   frames++
   return {t,time,h:hour(t/720,label),m:minute(t/60,label),s:second(t,label)}
  }
  const first=sample(0),mid=sample(elapsed/2),last=sample(elapsed)
  const together=[.25,.5,.75,1].map(f=>sample(elapsed*Math.min(1,f*shared/duration)))
  const marks=[]
  for(let t=start;t<=end;t+=300)marks.push(sample(t-start))
  const at80=sample(elapsed*.8)
  assert.deepEqual(sample(0),first,label+' 重播')
  return {...config,first,mid,last,together,marks,at80}
 }finally{dispose(root)}
}

const clean=s=>s.normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
assert.equal(investigations.length,12)
for(const field of ['id','title','question']){
 assert.equal(new Set(investigations.map(x=>clean(x[field]))).size,12,field)
}
for(const x of investigations){
 assert.match(x.id,/^p-clockwork-[a-z]+$/)
 const key=x.id.slice('p-clockwork-'.length)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(x[field].trim(),x.id)
 assert(x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 assert.deepEqual(x.a.flatMap((v,i)=>v===x.b[i]?[]:[i]),[variable[key]],x.id)
 const pair=[settings(x.a,key+' A'),settings(x.b,key+' B')]
 const shared=Math.max(...pair.map(s=>s.duration))
 results[key]=pair.map(s=>inspect(s,shared))
}
assert.equal(seen.size,24)

// Compare every printed clock reading and numerical answer with the measured
// frames, including intermediate positions and counts inferred from them.
function answer(key,...tokens){
 const item=investigations.find(x=>x.id==='p-clockwork-'+key)
 const printed=item.expected.match(/\d+:\d\d(?::\d\d)?|\d+(?:\.\d+)?/g)
 assert.deepEqual(printed,tokens.map(String),key)
}
const {hour,gate,line,tick,hidden,back,bells,playback,fraction,notch,sweep,catch:chase}=results
const [a,b]=hour
assert.deepEqual(hour.map(s=>numeral(s.together[1].m)),[12,6])
assert(a.first.h<45&&a.last.h>45&&b.last.h<45)
for(const s of hour)near(s.last.m-s.first.m,10,s.label)
answer('hour',...hour.map(s=>hm(s.together[1])),...hour.map(s=>hm(s.last)),numeral(a.mid.h),a.elapsed/60)

assert.deepEqual(gate.map(s=>[numeral(s.first.s),numeral(s.last.s)]),[[8,10],[11,1]])
assert.equal(dial(gate[1].mid.s),0)
for(const s of gate)near(s.last.s-s.first.s,10,s.label)
answer('gate',gate[0].last.time,gate[1].mid.t-gate[1].start,gate[1].mid.time,gate[1].last.time,round((gate[0].last.s-gate[0].first.s)/5),gate[0].elapsed)

assert.deepEqual(line.map(({last})=>[last.h,last.m,last.s].map(numeral)),[[6,12,12],[12,12,12]])
for(const s of line)assert.equal(s.end-s.start,1)
answer('line',...line.flatMap(s=>[s.first.time,s.last.time]))

const travel=s=>round(s.last.m-s.first.m)
assert.deepEqual(tick.map(travel),[.5,1])
answer('tick',...tick.flatMap(s=>[s.last.time,numeral(s.last.s)]),travel(tick[1]))

const [early,late]=hidden
for(let i=0;i<4;i++){
 const [x,y]=hidden.map(s=>s.together[i])
 near(dial(y.m),dial(x.m),'分针对齐')
 near(dial(y.s),dial(x.s),'秒针对齐')
 near(y.h-x.h,25,'时针间距')
}
answer('hidden',Math.floor(dial(early.last.m)),dial(early.last.s),early.last.time,late.last.time,round((late.last.h-early.last.h)/5))

const curtain=(3*60+10)*60
assert.equal(back[0].start,curtain-45*60)
assert.equal(back[0].end,curtain)
assert.equal(numeral(back[0].first.m),5)
answer('back',...back.flatMap(s=>[hm(s.first),hm(s.last)]),(back[1].end-curtain)/60)

answer('bells',...bells.flatMap(s=>{
 const hits=s.marks.filter(p=>dial(p.m)%15===0)
 const times=[]
 for(let t=Math.ceil(s.start/900)*900;t<=s.end;t+=900)times.push(t)
 assert.deepEqual(hits.map(p=>p.t),times)
 return [hm(s.first),hm(s.last),...hits.map(hm),hits.length]
}))

const [slow,fast]=playback
assert.equal(slow.duration,fast.duration*2)
assert.deepEqual(fast.together.slice(1),[fast.last,fast.last,fast.last])
assert.deepEqual(slow.together[1],slow.mid)
assert.deepEqual(slow.last,fast.last)
answer('playback',slow.mid.time,fast.last.time,(fast.end-slow.mid.t)/60,slow.last.time,slow.elapsed)

const [short,long]=fraction
assert.equal(short.mid.time,short.first.time)
assert.equal(numeral(long.mid.s),3)
answer('fraction',...fraction.flatMap(s=>[round(s.together[1].s-s.first.s),s.mid.time]),short.last.time,long.last.time)

const [before,after]=notch
const target=after.first.h+1
assert(before.last.h<target&&after.last.h>target)
near(after.at80.h,target,'时针走到下一小格')
answer('notch',hm(before.last),hm(after.last),hm(after.at80),(after.at80.t-after.start)/60)

answer('sweep',...sweep.flatMap(s=>{
 const quarters=s.marks.filter((_,i)=>i%3===0).map(f=>numeral(f.m))
 assert.deepEqual(quarters,[1,4,7,10,1].slice(0,s.elapsed/900+1))
 return [hm(s.last),numeral(s.last.m),quarters.length-1,travel(s)*6]
}))

const [caught,missed]=chase
// Neither hand wraps here. Their relative position changes linearly.
const lead=p=>dial(p.m)-dial(p.h)
assert(lead(caught.first)<0&&lead(caught.together[1])>0)
assert(lead(missed.first)<0&&lead(missed.last)<0)
assert.equal(dial(caught.mid.m),17.5)
answer('catch',caught.mid.time,hm(caught.last),hm(missed.last))
console.log('机械钟表通过 · 12 项单变量探究 · 24 组读数和答案复算 · '+frames+' 次数字屏与三针位置核验')
