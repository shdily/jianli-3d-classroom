import assert from 'node:assert/strict'
import {catalog,normalize,sources} from '../src/courses.js'
import {ignition,strokeAt,pistonState} from '../src/motor.js'
import {crankState,timingState} from '../src/combustion.js'
import {combustionMissions} from '../src/combustion-missions.js'
import {guides} from '../src/guides/combustion.js'
import {evidence} from '../src/evidence/combustion.js'

const near=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const {PI,sin,cos,hypot,sqrt}=Math
assert.deepEqual(ignition,[1,3,4,2])
const result={},answers={crank:[45,150],valves:[2700,4],firing:[3000,2]}
let total=0,steps=0,states=0
for(const [id,mission] of Object.entries(combustionMissions)){
 const d=catalog.find(c=>c.id===id),guide=guides[id],proof=evidence[id]
 const domain=d.params.reduce((list,p)=>list.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>[...v,p.min+i*p.step])),[[]])
 assert.deepEqual(domain.filter(mission.test),[answers[id]])
 assert(!mission.test(d.params.map(p=>p.value)))
 const [first,last]=guide.compare
 assert.deepEqual(normalize(d,first),first)
 assert.deepEqual(normalize(d,last),last)
 assert.equal(first.filter((n,i)=>n!==last[i]).length,1)
 assert(guide.terms.length>=3&&guide.terms.every(([name,text,i])=>name&&text&&i>=0&&i<4))
 assert(guide.why.length>=60&&guide.why.length<=140,id+' '+guide.why.length)
 assert(proof.scope&&proof.assembly.length>=3)
 assert(proof.sources.some(([,url])=>url===sources[d.ref][1]))
 for(const [title,url,why] of proof.sources)assert(title&&new URL(url).protocol==='https:'&&why)
 for(const v of domain){
  const [a,b]=v,lesson=d.build(v)
  total++;steps+=lesson.steps.length
  assert.deepEqual(normalize(d,v),v)
  assert.equal(lesson.steps.length,4)
  assert(lesson.steps.every(s=>s.body&&s.formula&&s.title))
  assert(!/NaN|undefined|Infinity/.test(JSON.stringify(lesson)))
  if(id==='crank'){
   assert(a>0&&a<b)
   const top=crankState(a,b,0),bottom=crankState(a,b,PI),q=crankState(a,b,PI/2),back=crankState(a,b,PI*1.5)
   near(top.pin,b+a);near(bottom.pin,b-a)
   near(top.pin-bottom.pin,2*a);near(q.pin,sqrt(b*b-a*a));near(q.pin,back.pin)
   assert(q.descent>a)
   let distance=0,prev=top.pin
   for(let i=0;i<=720;i++){
    const theta=PI*i/360,{pin,y,z,descent}=crankState(a,b,theta)
    near(hypot(z,pin-y),b)
    near(hypot(z,y),a)
    near(descent,a*(1-cos(theta))+b-sqrt(b*b-a*a*sin(theta)**2))
    assert(i<=360?pin<=prev+1e-8:pin>=prev-1e-8)
    distance+=Math.abs(pin-prev);prev=pin;states++
   }
   near(distance,4*a)
  }else{
   const {order,cam,cycle,frequency,total,strokeMs,cycleMs}=timingState(a,b)
   assert.equal(order[0],b)
   assert.equal(new Set(order).size,4)
   near(cam,a/2);near(cycle*1000,cycleMs);near(strokeMs*4,cycleMs)
   near(cycleMs*frequency,1000);near(total,4*frequency);near(total*strokeMs,1000)
   const first=ignition.indexOf(b)
   for(let step=0;step<4;step++){
    const spark=order[step]
    assert.equal(spark,ignition[(first+step)%4])
    if(id==='firing')assert(lesson.steps[step].title.includes(spark+' 号缸'))
    for(let j=0;j<90;j++){
     const theta=(first+step+(j+.5)/90)*PI
     assert.equal(strokeAt(theta,b).stroke,step)
     assert.equal(strokeAt(theta+2*PI,spark).stroke,2)
     assert.equal(strokeAt(theta+2*PI,order[(step+2)%4]).stroke,0)
     assert.deepEqual(ignition.map(c=>strokeAt(theta,c).stroke).sort(),[0,1,2,3])
     near(pistonState(theta).pin,pistonState(theta+2*PI).pin)
     states++
    }
   }
  }
 }
 result[id]=domain.length
}
assert.deepEqual(result,{crank:35,valves:52,firing:52})
near(crankState(40,140,PI/2).descent,45.84,.005)
near(crankState(40,160,PI/2).descent,45.08,.005)
console.log('combustion passed',{result,total,steps,states,answers})

