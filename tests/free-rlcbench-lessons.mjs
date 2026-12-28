import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab,measure} from '../src/free/rlcbench.js'
import {investigations} from '../src/free/rlcbench-lessons.js'
import {tour} from '../src/free/tours/rlcbench.js'

const axis={tune:4,turns:4,rms:3,delay:2,mirror:4,inverse:4,choice:1,vector:1,
 apparent:2,reverse:1,cycle:4,match:0,stress:0,energy:3,band:0,reject:0,
 capacitor:4,window:4,damped:0,off:3}
const pi=Math.PI,tau=2*pi,deg=180/pi,span=tau/250,sqrt2=Math.SQRT2
const rounded=(n,k=3)=>Math.round(n*10**k)/10**k
const near=(x,y,label='')=>assert(Math.abs(x-y)<1e-8,label+' '+x+' ≠ '+y)
const clean=t=>t.normalize('NFKC').toLowerCase().replace(/\d+(?:\.\d+)?/g,'#').replace(/[\s\p{P}]/gu,'')
const changed=(a,b)=>a.flatMap((n,j)=>b[j]===n?[]:[j])
const numbers=s=>(s.match(/[−-]?\d+(?:\.\d+)?/g)||[]).map(n=>Number(n.replace('−','-')))
const checkSource=s=>assert(s.length===2&&s[0].length>8&&new URL(s[1]).protocol==='https:')
const states=new Map()
let frames=0

// Read the actual dial labels. Take the source as reference and solve for
// the in-phase and quadrature components of current before changing basis.
function solve(v){
 assert.equal(v.length,5)
 const [R,mH,uF,U,omega]=v.map((n,j)=>{
  const option=lab.slots[j].options[n]
  assert(Number.isInteger(n)&&option)
  return option==='断电'?0:parseFloat(option)
 })
 assert(R>0&&mH>0&&uF>0&&U>=0&&omega>0)
 const L=mH/1000,C=uF/1e6,f=omega/tau
 const XL=omega*L,XC=1/(omega*C),X=XL-XC,den=R**2+X**2
 const re=R/den,im=-X/den,Y=Math.hypot(re,im),Z=1/Y
 const phi=-Math.atan2(im,re),I=U*Y,P=U**2*re
 const omega0=1/Math.sqrt(L*C),bw=R/L,Q=omega0/bw
 const peak=U**2/R,frac=(R*Y)**2,UC=I*XC,UL=I*XL,UR=I*R
 const {readings,detail}=lab.solve(v)
 assert.deepEqual(readings,[
  ['阻抗模',rounded(Z)+' Ω'],['电流有效值',rounded(I)+' A'],
  ['相位差',U?rounded(phi*deg)+'°':'—'],['有功功率',rounded(P)+' W']
 ],v.join())
 assert.deepEqual(numbers(detail).slice(0,5),[f,omega0/tau,Q,XL,XC].map(x=>rounded(x)))
 const instant=p=>{
  const t=span*p,theta=omega*t
  const u=sqrt2*U*Math.cos(theta+phi)
  const i=sqrt2*U*(re*Math.cos(theta+phi)-im*Math.sin(theta+phi))
  return {t,theta,u,i}
 }
 return {v,R,L,C,U,omega,f,XL,XC,X,phi,Z,I,P,Q,UL,UC,UR,bw,omega0,peak,frac,instant,readings}
}

function inspect(v){
 const s=solve(v)
 const {U,omega,phi,frac,instant}=s
 const {root,duration,update}=lab.create(v)
 try{
  assert.equal(duration,U?8:0)
  const find=name=>root.getObjectByName(name)
  const dot=find('当前功率点')
  assert.equal(!!dot,!!U)
  if(U){
   near(dot.position.x,1.854*(omega/1600-.5))
   near(dot.position.y,-.388+.753*frac)
  }
  for(const p of [0,.05,.125,.25,.5,.625,.75,.875,1,.125,0]){
   const point=U?p:0
   update(duration*point)
   const actual=measure(v,point),expected=instant(point)
   for(const k of ['I','P','Z','Q','UL','UC','UR','omega0','phi'])near(actual[k],s[k],k)
   for(const k of ['i','u','theta','t'])near(actual[k],expected[k],k)
   for(const [name,angle] of [['电流',expected.theta],['电压',expected.theta+phi]]){
    const arrow=find(name+'相量'),marker=find(name+'光点')
    assert.equal(arrow.visible,!!U)
    assert.equal(marker.visible,!!U)
    if(!U)continue
    near(arrow.rotation.z,angle)
    near(marker.position.x,2.63*(p-.5))
    near(marker.position.y,.246*Math.cos(angle))
   }
   const flow=find('电流方向1,1')
   assert.equal(flow.visible,Math.abs(expected.i)>1e-10)
   if(flow.visible)near(Math.cos(flow.rotation.z),Math.sign(expected.i))
   frames++
  }
  return s
 }finally{dispose(root)}
}

assert.equal(investigations.length,20)
for(const k of ['title','id','question','expected','explain','limit','observe']){
 const texts=investigations.map(x=>x[k])
 assert(texts.every(t=>t.trim()&&!/[：；;]/.test(t)))
 assert.equal(new Set(texts.map(clean)).size,20,k)
}
const setup=new Set(),pairs=new Set()
for(const item of investigations){
 const {id,a,b,source}=item
 assert.match(id,/^u-rlcbench-[a-z]+$/)
 const key=id.slice('u-rlcbench-'.length)
 assert.deepEqual(changed(a,b),[axis[key]],id)
 checkSource(source)
 for(const v of [a,b])setup.add(v.join())
 pairs.add([a.join(),b.join()].sort().join('|'))
 const group=[a,b].map(inspect)
 assert.notDeepEqual(group[0].readings,group[1].readings)
 states.set(key,group)
}
assert.equal(setup.size,40)
assert.equal(pairs.size,20)
assert.deepEqual(states.get('tune').map(s=>s.v),lab.presets.slice(0,2).map(x=>x.values))

// Match every signed number in each printed answer to a derived quantity.
function answer(key,...values){
 const printed=investigations.find(t=>t.id==='u-rlcbench-'+key).expected
 assert.deepEqual(numbers(printed),values.map(x=>rounded(x)),key)
}
const {tune,turns,rms,delay,mirror,inverse,choice,vector,apparent,reverse,
 cycle,match,stress,energy,band,reject,capacitor,window,damped,off}=Object.fromEntries(states)
const angle=s=>s.phi*deg
answer('tune',...tune.flatMap(s=>[s.Z,s.I,angle(s)]))
assert(tune[0].I>tune[1].I&&tune[1].phi<0)
near(tune[0].XL,tune[0].XC)
for(const s of turns)near(s.instant(1).i,-sqrt2*s.I)
answer('turns',...turns.flatMap(s=>[s.instant(1).theta/tau,s.f]),...turns.map(s=>s.I))
answer('rms',...rms.flatMap(s=>[s.instant(0).i,s.I]),rms[1].I/rms[0].I,sqrt2)
for(const s of rms)near(s.instant(.125).i,0)
const gaps=delay.map(s=>-s.phi/s.omega)
assert(gaps[0]>0&&gaps[1]<0)
for(const [j,s] of delay.entries()){
 near(s.instant(.5).i,sqrt2*s.I)
 near(s.instant(.5+gaps[j]/span).u,sqrt2*s.U)
}
answer('delay',...delay.flatMap((s,j)=>[angle(s),1000*Math.abs(gaps[j])]))
near(mirror[0].P,mirror[1].P)
near(mirror[0].X,-mirror[1].X)
const middle=Math.sqrt(mirror[0].omega*mirror[1].omega)
near(middle,mirror[0].omega0)
answer('mirror',mirror[0].I,mirror[0].P,...mirror.map(angle),middle,(mirror[0].omega+mirror[1].omega)/2)

const net=inverse.map(s=>s.R*Math.tan(parseFloat(s.readings[2][1])/deg))
const [wa,wb]=inverse.map(s=>s.omega)
const recoveredL=(wb*net[1]-wa*net[0])/(wb**2-wa**2)
const recoveredC=1/(wa**2*recoveredL-wa*net[0])
near(rounded(recoveredL,4),inverse[0].L)
near(rounded(recoveredC,8),inverse[0].C)
answer('inverse',...inverse.flatMap((s,j)=>[angle(s),rounded(net[j],1)]),
 rounded(recoveredL*1000,1),rounded(recoveredC*1e6,1))
near(choice[1].instant(.125).u,0)
assert(choice[0].instant(.125).u>0)
answer('choice',choice[0].XC,...choice.flatMap(s=>[angle(s),s.I]),1000*choice[0].XC/choice[0].omega)
for(const s of vector)near(Math.hypot(s.UR,s.UL-s.UC),s.U)
assert(vector[0].UL<vector[0].UC&&vector[1].UL>vector[1].UC)
answer('vector',...vector.flatMap(s=>[s.UR,s.UL,s.UC]),vector[0].U)
for(const s of apparent)near(s.P,s.U*s.I*Math.cos(s.phi))
answer('apparent',...apparent.flatMap(s=>[s.U*s.I,s.P,Math.cos(s.phi)]),
 apparent[1].U*apparent[1].I-apparent[1].P)
const partial=reverse.map(s=>s.instant(.05))
assert(partial[0].u>0&&partial[1].u<0&&partial.every(x=>x.i>0))
answer('reverse',5,...partial.flatMap(({u,i})=>[u,i,u*i]),reverse[1].P)

// Numerical time averages provide a second check without using the sine
// integral or the power factor formula.
const average=(s,width,fn,n=2048)=>{
 let total=0
 for(let j=0;j<n;j++)total+=fn(s.instant(width*(j+.5)/(n*span)))
 return total/n
}
for(const s of [...reverse,...cycle]){
 near(average(s,1/s.f,({i,u})=>i*u),s.P)
 near(average(s,1/s.f,({i})=>i*i*s.R),s.P)
}
assert(cycle[0].P<cycle[1].P&&cycle[0].P/cycle[0].f>cycle[1].P/cycle[1].f)
answer('cycle',...cycle.flatMap(s=>[s.P,1000/s.f,1000*s.P/s.f]))
const best=lab.slots[0].options.slice(1).map((_,j)=>solve([j+1,...match[0].v.slice(1)]))
 .sort((a,b)=>b.P-a.P)[0]
const optimum=Math.abs(match[0].X)
assert(match[0].P<match[1].P&&match[0].I>match[1].I&&best.P>match[1].P)
answer('match',...match.flatMap(s=>[s.I,s.P]),optimum,match[0].U**2/(2*optimum),best.R,best.P)
for(const s of stress)near(s.UC/s.U,s.Q)
assert(stress[0].UC>10&&stress[1].UC<10)
answer('stress',...stress.flatMap(s=>[s.I,s.UC,s.Q]),10)
for(const s of energy)for(const p of [0,.05,.125,.2,.25]){
 const {theta,i}=s.instant(p)
 const uc=sqrt2*s.UC*Math.sin(theta)
 near((s.L*i**2+s.C*uc**2)/2,s.L*s.I**2)
}
const stored=s=>s.L*s.I**2
answer('energy',...energy.flatMap(s=>[s.instant(0).i,1000*stored(s)]),
 energy[1].U/energy[0].U,stored(energy[1])/stored(energy[0]))
const bounds=band.map(s=>{
 const [lo,hi]=[-1,1].map(sign=>{
  let a=0,b=1600
  for(let j=0;j<60;j++){
   const w=(a+b)/2
   if(w*s.L-1/(s.C*w)>sign*s.R)b=w
   else a=w
  }
  return (a+b)/2
 })
 near(hi-lo,s.omega0/s.Q)
 near(lo*hi,s.omega0**2)
 return [s.peak/2,lo,hi,hi-lo]
})
answer('band',...bounds.flat())
assert(reject[0].I>reject[1].I&&reject[0].frac<.5&&reject[1].frac>.5)
answer('reject',...reject.flatMap(s=>[s.I,100*s.P/s.peak]))
const cap=capacitor[0],wmax=Math.sqrt(cap.omega0**2-cap.bw**2/2)
const voltage=w=>cap.U/Math.hypot(1-cap.L*cap.C*w*w,cap.R*cap.C*w)
for(const s of capacitor)near(voltage(s.omega),s.UC)
assert(voltage(wmax)>voltage(wmax-1)&&voltage(wmax)>voltage(wmax+1))
assert(capacitor[0].I<capacitor[1].I&&capacitor[0].UC>capacitor[1].UC)
answer('capacitor',...capacitor.flatMap(s=>[s.I,s.UC]),cap.omega0,wmax)
const sampled=window.map(s=>Math.sqrt(average(s,span,({i})=>i*i,8192)))
near(sampled[1],window[1].I)
assert(sampled[0]<window[0].I)
answer('window',...window.flatMap((s,j)=>[s.omega*span/tau,sampled[j],...(j?[]:[s.I])]))
const rates=damped.map(s=>s.R/(2*s.L))
assert(damped.every(s=>s.X===0)&&rates[0]<damped[0].omega0&&rates[1]>damped[1].omega0)
answer('damped',damped[0].omega0,rates[0],Math.sqrt(damped[0].omega0**2-rates[0]**2),rates[1])
near(off[0].Z,off[1].Z)
assert.equal(off[0].readings[2][1],'—')
answer('off',off[0].Z,...off.flatMap(s=>[s.I,s.P]),angle(off[1]))

checkSource(tour.source)
assert(tour.title.length>=4&&tour.title.length<=12&&tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
assert.equal(new Set(tour.steps.map(s=>s[0])).size,6)
assert.equal(new Set(tour.steps.map(s=>s[1].join())).size,6)
const walk=tour.steps.map(([name,v,k,q,d,quiz],j)=>{
 assert(name.length>=2&&name.length<=4&&q.length>=12&&q.length<=45&&d.length>=50&&d.length<=100)
 if(j)assert.equal(changed(tour.steps[j-1][1],v).length,1)
 if(j===1||j===4){
  assert(quiz&&quiz.length===3&&quiz.slice(0,2).every(x=>x.length>0&&x.length<=15))
  assert.equal(quiz[2],j===1?0:1)
 }
 const s=inspect(v)
 assert(s.U&&s.readings[k]&&s.readings[k][1]!=='—')
 const display=parseFloat(s.readings[k][1])
 assert(numbers(d).includes(display),name)
 return s
})
const [start,left,narrow,center,right,wide]=walk
near(start.Z,start.R)
near(start.P,1.8)
near(left.peak/2,.9)
assert(left.frac<.5&&tour.steps[1][5][0]==='低于半高线')
assert(narrow.I>left.I&&narrow.frac<left.frac)
near(rounded(100*narrow.frac,1),16.5)
near(center.I,.6)
near(center.P,3.6)
assert(right.phi>0&&tour.steps[4][5][1]==='电压超前')
near(right.X,-narrow.X)
near(right.P,narrow.P)
assert(right.P<center.P/2&&wide.P<right.P&&wide.frac>.5)
near(wide.peak,.45)
const passes=lab.slots[0].options.slice(1).map((_,j)=>{
 const [s1,s2]=[4,6].map(w=>solve([j+1,...right.v.slice(1,4),w]))
 return s1.frac<.5&&s2.frac<.5?s1.R:null
}).filter(Boolean)
assert.deepEqual(passes,[10,20])
console.log('串联谐振台通过 · 20 项独立探究 · 40 组读数及答案复算 · 6 步讲解 · '+frames+' 帧相量、光点和电流方向核对')
