import assert from 'node:assert/strict'
import {lab,measure} from '../src/free/induction.js'
import {investigations} from '../src/free/induction-lessons.js'
import {dispose} from '../src/primitives.js'

const variable={crest:4,open:5,current:1,balance:3,branches:3,budget:0,heat:2,cycles:4,reversal:1,sampling:4,lenz:4,average:1,area:4,transfer:4,precision:3,cascade:1}
const near=(x,y,label)=>assert(Math.abs(x-y)<1e-8,label+' · '+x+' ≠ '+y)
const round=(x,p=3)=>Math.round(x*10**p)/10**p||0
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const rms=xs=>Math.sqrt(mean(xs.map(x=>x*x)))
const seen=new Set(),results={}
let frames=0

function inspect(values,series,label){
 const {root,duration,update}=lab.create(values)
 const m=series[0],node=name=>root.getObjectByName(name)
 try{
  near(duration*lab.clockScale,m.live ? .08 : 0,label)
  assert.equal(node('闸刀').rotation.z===0,m.live,label)
  assert.equal(!!node('负载电阻体'),isFinite(m.R),label)
  for(const [name,n] of [['原线圈',m.n1],['副线圈',m.n2]]){
   const winding=node(name)
   assert.equal(winding.userData.turns,n,label)
   assert.equal(winding.geometry.parameters.path.count*25,n,label)
  }
  const full=Math.SQRT2*Math.max(m.U1,m.U2)
  // Cover all integer-ms positions used in the lessons, then rewind.
  for(const ms of m.live?[0,5,6,7,10,15,20,25,30,40,50,80,0]:[0]){
   update(ms*.001/lab.clockScale)
   const q=series[ms],where=label+' @ '+ms+' ms'
   for(const [name,value,scale] of [['原边电压',q.u1,full],['副边电压',q.u2,full],['磁通',q.flux,m.peakFlux]]){
    const dot=node(name+'点'),line=node(name+'游标')
    assert.equal(dot.visible,m.live,where)
    assert.equal(line.visible,m.live,where)
    near(dot.position.x,2.22*(ms/80-.5),where)
    near(dot.position.x,line.position.x,where)
    near(dot.position.y,scale ? .303*value/scale : 0,where)
   }
   for(const [name,value] of [['原边上电流',q.i1],['副边上电流',q.i2],['上磁通',q.flux]]){
    const arrow=node(name+'箭头')
    assert.equal(arrow.visible,!!value,where)
    if(value)near(Math.cos(arrow.rotation.z),Math.sign(value),where)
   }
   frames++
  }
 }finally{dispose(root)}
}

// Reconstruct the output from slot labels, completing a full 80 ms window.
// The 80 distinct 1 ms samples cover whole cycles at every frequency.
function trial(label,values){
 assert.equal(values.length,lab.slots.length,label)
 const [primary,secondary,input,load,frequency,switchState]=values.map((n,i)=>{
  assert(Number.isInteger(n)&&lab.slots[i].options[n],label)
  return lab.slots[i].options[n]
 })
 seen.add(values.join())
 const [n1,n2,f]=[primary,secondary,frequency].map(parseFloat)
 const R=load==='空载'?Infinity:parseFloat(load)
 const live=switchState==='接通',U1=live?parseFloat(input):0
 const U2=U1*(n2/n1),I2=U2/R,power=I2*U2,I1=U1?power/U1:0
 const {headline,detail,readings}=lab.solve(values)
 assert(headline.trim()&&detail.trim(),label)
 assert.deepEqual(readings,[
  ['副边电压',round(U2)+' V'],['原边电流',round(I1)+' A'],
  ['副边电流',round(I2)+' A'],['输出功率',round(power)+' W']
 ],label)
 const peak=Math.SQRT2*U2/(n2*2*Math.PI*f)
 if(live)assert(detail.includes(round(peak*1000)+' mWb'),label)
 const at=Array.from({length:81},(_,ms)=>{
  const q=measure(values,ms/1000),angle=2*Math.PI*f*ms/1000
  const u1=U1*Math.SQRT2*Math.sin(angle+Math.PI/2)
  const where=label+' @ '+ms+' ms'
  assert.deepEqual([q.n1,q.n2,q.R,q.f,q.live],[n1,n2,R,f,live],where)
  near(q.peakFlux,peak,where)
  near(q.flux*1e3,1e3*peak*Math.sin(angle),where)
  near(q.u1,u1,where)
  near(q.u2,u1*n2/n1,where)
  near(q.i2,q.u2/R,where)
  near(q.i1*n1,q.i2*n2,where)
  near(q.i1*q.u1,q.i2*q.u2,where)
  return q
 })
 const cycle=at.slice(0,-1),m=at[0]
 for(const field of ['U1','U2','I1','I2'])near(rms(cycle.map(q=>q[field.toLowerCase()])),m[field],label)
 near(mean(cycle.map(q=>q.u2*q.i2)),m.power,label)
 near(m.power,power,label)
 inspect(values,at,label)
 return {...m,at}
}

assert.equal(investigations.length,16)
assert.equal(lab.clockScale,.01)
for(const field of ['id','title','question']){
 const normalized=investigations.map(x=>x[field].normalize('NFKC').toLowerCase()
  .replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,''))
 assert.equal(new Set(normalized).size,16,field)
}
for(const task of investigations){
 const {id,a,b,source}=task
 assert.match(id,/^h-induction-[a-z]+$/)
 const key=id.slice('h-induction-'.length)
 assert(Object.hasOwn(variable,key),id)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(task[field].trim(),id)
 assert(source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[variable[key]],id)
 results[key]=[trial(id+' A',a),trial(id+' B',b)]
}
assert.equal(seen.size,32)
function answer(key,numbers){
 const {expected}=investigations.find(x=>x.id==='h-induction-'+key)
 const printed=expected.match(/−?\d+(?:\.\d+)?/g).map(x=>Number(x.replace('−','-')))
 assert.deepEqual(printed,numbers.map(n=>round(n)),key)
}
const {crest,open,current,balance,branches,budget,heat,cycles,reversal,sampling,lenz,average,area,transfer,precision,cascade}=results
const [slow,fast]=crest.map(m=>m.at[10])
near(slow.flux,slow.peakFlux,'磁通正峰')
near(fast.u2,-Math.SQRT2*fast.U2,'电压负峰')
near(slow.U2,fast.U2,'有效值不变')
answer('crest',[slow.flux*1000,slow.u2,fast.flux*1000,fast.u2,slow.U2])
assert(open.every(m=>!m.I1&&!m.I2&&!m.power))
const [off,idle]=open
assert(!off.live&&idle.live&&idle.U2>0)
answer('open',[idle.I1,idle.power,off.U2,idle.U2,5,idle.at[5].u2,idle.at[5].flux*1000])
const [equal,up]=current
near(equal.I1,equal.I2,'等匝电流')
assert(up.I1>up.I2&&up.I2>equal.I2)
answer('current',[equal.U2,equal.I2,up.U2,up.I2,up.I1,up.I2/equal.I2,up.I1/equal.I1])
const both=(pair,field)=>pair.map(m=>m[field])
for(let t=0;t<=80;t++)near(balance[0].at[t].flux,balance[1].at[t].flux,'负载变化时磁通不变')
answer('balance',[...both(balance,'I2'),...both(balance,'I1'),...balance.map(m=>m.n1*m.I1),balance[0].at[5].flux*1000])

const [single,double]=branches
near(single.R,2*double.R,'并联两只相同电阻')
near(double.I2/2,single.I2,'每支路电流')
near(single.power,(double.I1-single.I1)*single.U1,'新增支路功率')
answer('branches',[double.R,double.U2,single.I2,double.I2,single.I1,double.I1,double.power-single.power])
const [above,fit]=budget
const options=lab.slots[0].options.slice(1).map(parseFloat)
const watts=n=>(fit.U1*fit.n2/n)**2/fit.R
assert.deepEqual(options.filter(n=>watts(n)>=10&&watts(n)/fit.U1<=2),[fit.n1])
near(watts(50),108,'最小匝数')
near(watts(200),6.75,'最大匝数')
answer('budget',[10,fit.U1*2,above.power,above.I1,fit.power,fit.I1,fit.n1])
const count=m=>m.duration*lab.clockScale*m.f
const joules=m=>m.at.slice(0,-1).reduce((E,q)=>E+q.i2*q.i2*q.R/1000,0)
const rise=m=>joules(m)/.24
for(const m of heat)near(joules(m),m.power*.08,'电热与电功')
answer('heat',[count(heat[0]),...heat.flatMap(m=>[m.power,joules(m),20+rise(m)]),rise(heat[1])/rise(heat[0])])
near(cycles[0].power,cycles[1].power,'平均功率')
near(joules(cycles[0]),joules(cycles[1]),'全时段能量')
answer('cycles',[cycles[0].power,...cycles.flatMap(m=>{
 const next=m.at.findIndex((q,t)=>t>0&&q.u2===m.at[0].u2)
 near(1000/m.f,next,'相邻正峰间隔')
 return [next,m.power*next/1000,count(m)]
}),joules(cycles[0])])

const instant=q=>q.u2*q.i2
for(const m of reversal){
 assert(m.at.every(q=>instant(q)>=0))
 for(let t=0;t<=70;t++)near(instant(m.at[t]),instant(m.at[t+10]),'半周期后功率重复')
 near(instant(m.at[0]),2*m.power,'功率峰')
}
answer('reversal',[...reversal.flatMap(m=>[0,5,10].map(t=>instant(m.at[t]))),500/reversal[0].f,instant(reversal[1])/reversal[1].power])
const samples=sampling.map(m=>[0,10,20,30].map(t=>m.at[t].u2))
near(rms(samples[0]),sampling[0].U2,'四相采样')
assert([5,15,25,35].every(t=>sampling[1].at[t].u2===0))
answer('sampling',[...samples.flatMap(xs=>[...xs,rms(xs)]),round(100*(rms(samples[1])/sampling[1].U2-1),1)])
for(const m of lenz){
 const delta=m.at[7].flux-m.at[5].flux
 assert(m.at[6].flux>0&&m.at[6].i2*delta>0)
}
assert(lenz[0].at[6].i2>0&&lenz[1].at[6].i2<0)
answer('lenz',[...lenz.map(m=>m.at[6].flux*1000),...lenz.map(m=>m.at[6].u2)])

// Integrate the actual wave independently of the flux-difference argument.
function integral(key,index,field,from,to){
 const task=investigations.find(x=>x.id==='h-induction-'+key)
 const values=index?task.b:task.a,steps=256,dt=(to-from)/1000/steps
 let total=0
 for(let j=0;j<=steps;j++){
  const weight=j===0||j===steps?1:j%2?4:2
  total+=weight*measure(values,from/1000+j*dt)[field]
 }
 return total*dt/3
}
answer('average',[average[0].at[5].flux*1000,average[0].at[15].flux*1000,10,...average.flatMap((m,i)=>{
 assert(m.at[5].u2===0&&m.at[15].u2===0)
 const avg=integral('average',i,'u2',5,15)/.01
 near(avg,m.n2*(m.at[15].flux-m.at[5].flux)/.01,'半周平均端电压')
 return [m.n2,round(avg,1)]
})])

near(area[0].U2,area[1].U2,'两次空载电压相同')
const field=m=>m.peakFlux/(6e-4)
assert(field(area[0])>1.2&&field(area[1])<1.2)
answer('area',[area[0].U2,...area.flatMap(m=>[
 m.peakFlux*1000,round(field(m),2),round(m.peakFlux/1.2*1e4,2)
])])
near(transfer[0].I2,transfer[1].I2,'电流有效值相同')
answer('transfer',[transfer[0].I2,...transfer.flatMap((m,i)=>{
 const T=1000/m.f,from=.75*T,to=1.25*T
 const fluxChange=m.at[to].flux-m.at[from].flux
 const Q=integral('transfer',i,'i2',from,to)
 assert(m.at.slice(from+1,to).every(q=>q.i2>0))
 near(Q,m.n2*fluxChange/m.R,'正半周电荷量')
 near(integral('transfer',i,'i2',from,to+T/2),0,'一周期净通过量')
 assert(Q<m.I2*T/2000)
 return [round(1000*fluxChange,2),round(1000*Q,2)]
}),0])
const [light,heavy]=precision
assert(round(light.I1)<light.I1&&round(heavy.I1)>heavy.I1)
near(light.I1,.03125,'舍入前的原边电流 A')
near(heavy.I1,.0625,'舍入前的原边电流 B')
answer('precision',[...precision.flatMap(m=>{
 const exact=m.n2*m.I2/m.n1,shown=round(m.I1),apparent=m.U1*shown
 near(m.power/(m.U1*exact),1,'保留中间精度的效率')
 return [shown,apparent,round(100*m.power/apparent,2)]
}),100])
const downstream=m=>m.U2/2
assert(downstream(cascade[0])!==cascade[0].U1&&downstream(cascade[1])===cascade[1].U1)
answer('cascade',[...cascade.flatMap(m=>{
 const V=downstream(m),I=V/6
 near(I,2*m.I2,'第二级电流')
 near(V*I,m.power,'第二级功率')
 near(m.U2/m.I2,6*2**2,'第二级折算电阻')
 return [m.U2,V,I,V*I]
}),cascade[0].R])
console.log('理想变压器通过 · 16 项单变量探究 · 32 组读数与答案复算 · '+seen.size*81+' 次波形取样 · '+frames+' 帧装置核验')
