import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/wavebench.js'
import {investigations} from '../src/free/wavebench-lessons.js'
import {tour} from '../src/free/tours/wavebench.js'

function near(actual,wanted,epsilon=1e-7){
 assert.ok(Math.abs(actual-wanted)<=epsilon,actual+' ≠ '+wanted)
}
const difference=(a,b)=>a.filter((n,i)=>b[i]!==n).length
const round=(n,unit)=>Math.round(n*1000)/1000+' '+unit
const source=([name,url])=>{
 assert.ok(name.length>8)
 assert.equal(new URL(url).protocol,'https:')
}

// Start at the instant the centre reaches the end, then offset each
// pulse in time by the one-way transit between the probe and that end.
function reference(values){
 assert.equal(values.length,5)
 const [end,v,w,a,x]=values.map((n,i)=>{
  const choice=lab.slots[i].options[n]
  assert.ok(Number.isInteger(n)&&choice)
  return i?parseFloat(choice):choice
 })
 const sign=({'固定端':-1,'自由端':1,'无反射':0})[end]
 assert.ok(Number.isFinite(sign))
 const hit=8/v,ti=hit-(10-x)/v,tr=hit+(10-x)/v,tau=w/v
 const pulse=dt=>Math.abs(dt)>=tau/2?0:a/2*(1+Math.cos(2*Math.PI*dt/tau))
 const at=(t,pos=x)=>pulse(t-hit+(10-pos)/v)+sign*pulse(t-hit-(10-pos)/v)
 const readings=[
  ['入射中心到时',round(ti,'s')],
  ['反射中心到时',sign?round(tr,'s'):'—'],
  ['单脉冲时宽',round(tau,'s')],
  ['反射中心到时位移',sign?round(at(tr),'cm'):'—']
 ]
 assert.deepEqual(lab.solve(values).readings,readings)
 return {ti,tr,tau,hit,v,w,x,at,readings}
}

// Exercise the actual lesson frames, including backward seeks and
// opposite vertices on the swept cross sections of each curve.
function checkFrames(values){
 const r=reference(values)
 const {ti,tr,tau,hit,at,x}=r
 const {root,duration,update}=lab.create(values)
 const node=name=>root.getObjectByName(name)
 const world=name=>node(name).getWorldPosition(new Vector3())
 function midline(name,i){
  const points=node(name).geometry.getAttribute('position')
  return (points.getY(8*i)+points.getY(8*i+4))/2
 }
 try{
  near(duration,4*hit)
  for(const t of [0,ti-tau/2,ti,hit,tr,tr+tau/4,2*hit,hit,ti+tau/4]){
   update(2*t)
   root.updateMatrixWorld(true)
   const probe=world('测点'),pen=world('记录点')
   near(probe.x,-3.48+.5*x)
   near(probe.y,1.14+.072*at(t))
   near(world('右端标记').y,1.14+.072*at(t,10))
   near(pen.x,-3.48+5*t/(2*hit))
   near(pen.y,-.78+.06*at(t))
   for(let i=0;i<=300;i+=3)near(midline('绳形',i),1.14+.072*at(t,i/30),1e-6)
   for(let i=0;i<=480;i+=3)near(midline('位移记录',i),-.78+.06*at(Math.min(t,i*hit/240)),1e-6)
  }
 }finally{
  dispose(root)
 }
 return r
}

function sumTrace(r,absoluteMotion){
 const dt=2*r.hit/1600
 let total=0
 for(let i=1;i<=1600;i++){
  const prev=r.at((i-1)*dt),next=r.at(i*dt)
  total+=absoluteMotion?Math.abs(next-prev):(prev+next)*dt/2
 }
 return total
}
function gradientEnergy(r){
 // Same tension and speed. Before reflection each pulse has equal
 // kinetic and elastic energy, so a ratio of integrals suffices.
 const dx=.001
 let sum=0
 for(let i=0;i<10000;i++)sum+=(r.at(1,(i+1)*dx)-r.at(1,i*dx))**2/dx
 return sum
}
function verifyGoal(id,a,b){
 switch(id){
  case 'residual':
   near(a.ti,2.5)
   near(b.tr,17/6)
   near(a.at(a.tr),-2)
   near(b.at(b.tr),6)
   break
  case 'first-effect':
   near(b.tr-b.tau/2,5.5)
   for(let i=0;i<=550;i++)near(a.at(i/100),b.at(i/100))
   assert.ok(b.at(5.51)<a.at(5.51))
   near(b.at(6),-3)
   break
  case 'particle-direction':
   near(a.at(2),2)
   near(b.at(2),2)
   assert.ok(a.at(2.01)<a.at(1.99)&&b.at(2.01)>b.at(1.99))
   break
  case 'time-scale':
   near(a.at(1,4),5)
   near(b.at(1,6),5)
   for(const r of [a,b])near(r.at(.5*r.hit,6),5)
   break
  case 'two-probes':
   near((b.x-a.x)/(b.ti-a.ti),2.5)
   near((b.x-a.x)/(b.tr-a.tr),-2.5)
   break
  case 'half-maximum':
   for(const [r,t1,t2] of [[a,2.875,3.125],[b,2.5,3.5]]){
    near(r.at(t1),2)
    near(r.at(t2),2)
    near(t2-t1,r.tau/2)
   }
   break
  case 'sample-blind':
   near(a.at(.5),3)
   near(b.at(.75),3)
   for(let i=0;i<=8;i++)near(b.at(i/2),0)
   break
  case 'level-gate':
   for(const [r,dt] of [[a,.5],[b,2/3]]){
    near(r.at(r.ti-dt/2),1)
    near(r.at(r.ti+dt/2),1)
    for(let i=-50;i<=50;i++)assert.ok(r.at(r.tr+i/100)<1)
   }
   break
  case 'overlap-window':
   near(a.tr-a.ti-a.tau,.5)
   near(b.tr-b.ti-b.tau,-.5)
   near(a.at(3.9),0)
   near(b.at(4),0)
   assert.ok(b.at(3.9)>0&&b.at(4.1)<0)
   break
  case 'flat-top':
   for(let i=350;i<=450;i++)near(a.at(i/100),3)
   near(b.at(4.25),4.5)
   near(b.at(4),5.121,.0005)
   break
  case 'shifted-trough':
   near(b.at(b.tr),-2)
   for(const [r,t,min] of [[a,4.25,-4],[b,4.5,-2*Math.SQRT2]]){
    near(r.at(t),min)
    for(let i=0;i<=8000;i++)assert.ok(r.at(i/1000)>=min-1e-8)
   }
   break
  case 'separate':
   for(const [t,incoming,returning] of [[4.25,1,4],[4,3,3]]){
    near((a.at(t)+b.at(t))/2,incoming)
    near((b.at(t)-a.at(t))/2,returning)
   }
   break
  case 'signed-area':
   near(sumTrace(a,false),0)
   near(sumTrace(b,false),3)
   break
  case 'travel':
   near(sumTrace(a,true),10)
   near(sumTrace(b,true),20)
   for(const r of [a,b])near(r.at(0),r.at(2*r.hit))
   break
  case 'energy-store':
   for(let x=0;x<=10;x+=.125){
    near(a.at(4,x),0)
    near(b.at(4.001,x),b.at(3.999,x))
   }
   assert.ok(a.at(4.001)<a.at(3.999))
   near(b.at(4),4)
   near(b.at(4,10),8)
   break
  case 'support':
   for(const [r,dt,peak] of [[a,.125,.126],[b,.25,.063]]){
    const force=t=>2*.01*(r.at(t,10)-r.at(t,10-1e-5))/1e-5
    near(force(2),0)
    for(const t of [2-dt,2+dt]){
     near(r.at(t),0)
     near(Math.abs(force(t)),peak,.0005)
    }
    for(let i=100;i<=300;i++)assert.ok(Math.abs(force(i/100))<=peak)
   }
   break
  case 'tension':
   for(const [r,T] of [[a,.09],[b,.36]]){
    near((r.x-2)/r.ti,r.w/r.tau)
    near(.04*(r.w/r.tau)**2,T)
   }
   break
  case 'pulse-energy': {
   const ratio=gradientEnergy(b)/gradientEnergy(a)
   near(ratio,.5,1e-6)
   near(ratio*a.tau/b.tau,.25,1e-6)
   break
  }
  case 'range-bias':
   for(const [r,outer] of [[a,3.5],[b,4.5]]){
    near((r.tr-r.ti)*r.v/2,3)
    near((r.tr-r.ti+r.tau)*r.v/2,outer)
   }
   break
  case 'crest-acceleration':
   for(const [r,accel] of [[a,-.444],[b,-1.777]]){
    const h=1e-4
    near(r.at(2),4)
    near(.01*(r.at(2+h)-2*r.at(2)+r.at(2-h))/h**2,accel,.0005)
   }
   break
  default: assert.fail(id)
 }
}

const items=new Set()
function unique(key){
 assert.ok(!items.has(key),'重复 '+key)
 items.add(key)
}
assert.equal(investigations.length,20)
assert.deepEqual(investigations[0].a,lab.presets[0].values)
assert.deepEqual(investigations[0].b,lab.presets[1].values)
for(const item of investigations){
 const {id,a,b}=item
 assert.match(id,/^h-wavebench-[a-z-]+$/)
 for(const key of ['id','title','question','observe','explain','expected','limit']){
  assert.ok(item[key].trim())
  unique(item[key].replace(/[\d.\s]/g,''))
 }
 source(item.source)
 assert.equal(difference(a,b),1)
 unique([a.join(','),b.join(',')].sort().join('/'))
 const first=checkFrames(a),second=checkFrames(b)
 assert.notDeepEqual(first.readings,second.readings)
 verifyGoal(id.slice('h-wavebench-'.length),first,second)
}

source(tour.source)
assert.ok(tour.title.length>=4&&tour.title.length<=12)
assert.ok(tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
const focus=['-2 cm','6 cm','8 cm','1.333 s','0.667 s','3.333 s']
const frames=tour.steps.map(([name,values,index,question,explain,predict],i)=>{
 assert.ok(name.length>=2&&name.length<=4)
 assert.ok(question.length>=12&&question.length<=45)
 assert.ok(explain.length>=50&&explain.length<=100)
 if(i)assert.equal(difference(tour.steps[i-1][1],values),1)
 unique(values.join(','))
 const r=checkFrames(values)
 assert.equal(r.readings[index][1],focus[i])
 if(i===1||i===4){
  assert.equal(predict.length,3)
  assert.ok(predict.slice(0,2).every(t=>t.length>0&&t.length<=15))
  assert.equal(predict[2],i===1?0:1)
  assert.equal(predict[predict[2]],i===1?'6 cm':'只在一瞬相接')
 }else assert.equal(predict,undefined)
 return r
})
const [fixed,free,end,flat,touch,separate]=frames
near(fixed.tr/(2*fixed.hit),.53125)
assert.ok(free.at(free.hit)>free.at(free.tr))
near(end.ti,end.tr)
near(end.at(end.hit),8)
for(let i=0;i<=100;i++)near(flat.at(flat.ti+(flat.tr-flat.ti)*i/100),4)
near(touch.tr-touch.ti,touch.tau)
near(touch.at(touch.hit),0)
assert.ok(touch.at(touch.hit-.01)>0&&touch.at(touch.hit+.01)>0)
near(separate.tr-separate.ti-separate.tau,2/3)
console.log('wavebench: 20 lesson pairs, 6 tour steps, 184 readings, 414 model frames passed')
