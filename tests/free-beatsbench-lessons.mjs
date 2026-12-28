import assert from 'node:assert/strict'
import {lab,beats} from '../src/free/beatsbench.js'
import {investigations} from '../src/free/beatsbench-lessons.js'
import {dispose} from '../src/primitives.js'

// Variable under test, then both rows of expected meter readings.
// A dash in the UI means there is no beat and hence no beat period.
const answers={
 tune:[0,[2,.5,2,0],[1,1,2,0]],
 polarity:[3,[0,null,.5,.5],[0,null,.5,.5]],
 quadrature:[5,[0,null,1.4142,1.4142],[0,null,1.4142,1.4142]],
 release:[1,[0,null,0,0],[1,1,2,0]],
 recover:[2,[4,.25,.75,.25],[4,.25,1.25,.25]],
 level:[2,[3,.3333,.75,.25],[3,.3333,1.25,.75]],
 phase:[5,[2,.5,2,0],[2,.5,2,0]],
 rate:[3,[12,.0833,1.5,.5],[12,.0833,1.75,.25]],
 alias:[1,[2,.5,1.5,0],[6,.1667,1.5,0]],
 area:[1,[4,.25,1,0],[12,.0833,1,0]],
 comb:[1,[2,.5,1.25,.25],[4,.25,1.25,.25]],
 product:[5,[4,.25,1.5,.5],[4,.25,1.5,.5]],
 cubic:[3,[3,.3333,1.25,.75],[3,.3333,1.5,.5]],
 winding:[2,[8,.125,1.25,.25],[8,.125,1.75,.25]],
 contact:[5,[4,.25,2,0],[4,.25,2,0]],
 attain:[0,[4,.25,2,0],[2,.5,2,0]]
}
const tau=2*Math.PI
const near=(a,b,label,tol=1e-8)=>assert(Math.abs(a-b)<tol,label+' · '+a+' ≠ '+b)
const rounded=(n,d=4)=>Number(n.toFixed(d))||0
const setups=new Set(),cases={}
let frames=0

function inspect(label,values,expected){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 setups.add(values.join())
 const [f,g,a,b,p,q]=values.map((v,i)=>parseFloat(lab.slots[i].options[v]))
 // Construct each rotating vector directly from the front panel. The
 // vertical projection is the trace. Vector length gives the envelope.
 function reference(t){
  const u=tau*(f*t+p/360),v=tau*(g*t+q/360)
  const x=a*Math.cos(u)+b*Math.cos(v)
  const y=a*Math.sin(u),z=b*Math.sin(v)
  return {a:y,b:z,sum:y+z,envelope:Math.hypot(x,y+z),angle:Math.atan2(y+z,x)}
 }
 const diff=a*b?Math.abs(g-f):0
 const high=diff?a+b:reference(0).envelope
 const low=diff?Math.abs(a-b):high
 assert.deepEqual([diff,diff?rounded(1/diff):null,rounded(high),rounded(low)],expected,label)
 const [hz,seconds,max,min]=expected
 const {readings}=lab.solve(values)
 assert.deepEqual(readings,[
  ['拍频',hz?hz+' Hz':'—'],['拍周期',seconds?seconds+' s':'—'],
  ['包络峰值',String(max)],['包络谷值',String(min)]
 ],label)
 const model=beats(values)
 assert.equal(model.beat,diff,label)
 assert.equal(model.period,diff?1/diff:null,label)
 near(model.high,high,label)
 near(model.low,low,label)
 const {root,duration,update}=lab.create(values)
 try{
  near(duration*lab.clockScale,1,label)
  const scope=root.getObjectByName('波形显示')
  const get=name=>scope.getObjectByName(name)
  const sum=get('叠加波形').geometry.attributes.position
  const upper=get('上包络').geometry.attributes.position
  const lower=get('下包络').geometry.attributes.position
  const overview=get('一秒包络').geometry.attributes.position
  const midY=(band,i)=>(band.getY(i*2)+band.getY(i*2+1))/2
  const gain=.245,baseline=-1.492
  for(let j=0;j<=800;j++){
   near(midY(overview,j),baseline+gain*reference(j/800).envelope,label,1e-6)
  }
  for(const t of [0,.05,.124,.125,.126,.249,.25,.251,.375,.5,.75,1,0]){
   update(t/lab.clockScale)
   near(scope.userData.time,t,label)
   const truth=reference(t)
   for(const k of ['a','b','sum','envelope'])near(scope.userData.sample[k],truth[k],label)
   // The scope shows 50 ms after the cursor, including at the 1 s stop.
   for(const i of [0,8,16,24,160,320]){
    const point=reference(t+i*.05/320)
    near((midY(upper,i)-midY(lower,i))/(2*gain),point.envelope,label,1e-6)
    const center=(midY(upper,i)+midY(lower,i))/2
    near((midY(sum,i)-center)/gain,point.sum,label,1e-6)
   }
   near(get('叠加波形游标').position.y,midY(sum,0),label,1e-6)
   near(get('包络游标').position.y,baseline+gain*truth.envelope,label,1e-6)
   frames++
  }
 }finally{dispose(root)}
 return {...model,reference,values}
}

assert.equal(investigations.length,16)
for(const field of ['id','title','question']){
 const stripped=investigations.map(x=>x[field].normalize('NFKC').replace(/[0-9.]+/g,'#'))
 assert.equal(new Set(stripped).size,16,field)
}
for(const x of investigations){
 assert.match(x.id,/^u-beatsbench-[a-z][a-z0-9-]*$/)
 for(const field of ['title','question','observe','explain','expected','limit'])assert(x[field].trim(),x.id)
 assert(x.source.length===2&&x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 const key=x.id.slice('u-beatsbench-'.length)
 assert(Object.hasOwn(answers,key),x.id)
 const [variable,a,b]=answers[key]
 assert.deepEqual(x.a.flatMap((v,i)=>v===x.b[i]?[]:[i]),[variable],x.id)
 for(const [hz,period,high,low] of [a,b]){
  const parts=hz?[hz+' Hz',period+' s']:['—']
  for(const part of [...parts,high,low])assert(x.expected.includes(part),x.id+' · '+part)
 }
 cases[key]=[inspect(x.id+' A',x.a,a),inspect(x.id+' B',x.b,b)]
}
assert.equal(setups.size,32)

// Check conclusions beyond the four meters, using the waveform samples.
const [before,after]=cases.tune
const candidates=[-1,1].map(sign=>before.a.frequency+sign*before.beat)
assert.deepEqual(candidates,[98,102])
assert.deepEqual(candidates.map(f=>Math.abs(f-after.a.frequency)),[3,1])
assert.deepEqual(candidates.filter(f=>Math.abs(f-after.a.frequency)===after.beat),[after.b.frequency])

assert.deepEqual(cases.polarity.map(s=>s.sample(.0025).sum),[.5,-.5])
for(let i=0;i<50;i++){
 const [a,b]=cases.polarity.map(s=>s.sample(i/1000))
 near(a.sum,-b.sum,'polarity')
}
for(const [i,s] of cases.quadrature.entries()){
 const peak=[.00125,.00375][i]
 near(s.sample(0).sum,[1,-1][i],'quadrature')
 near(s.sample(peak).sum,Math.SQRT2,'quadrature')
 for(const dt of [-.0001,.0001])assert(s.sample(peak+dt).sum<s.sample(peak).sum)
}
const [silent,released]=cases.release
for(const t of [.05,.5,1])near(silent.envelope(t),0,'release')
assert.deepEqual([.05,.5,1].map(t=>rounded(released.envelope(t))),[.3129,2,0])
assert.equal(rounded(released.envelope(.05),2),.31)
near(released.sample(.5).sum,0,'release')

const inferred=cases.recover.map(({high,low})=>[(high+low)/2,(high-low)/2])
assert.deepEqual(inferred,[[.5,.25],[.75,.5]])
assert.deepEqual(inferred[0].filter(x=>inferred[1].includes(x)),[.5])
assert.deepEqual(cases.level.map(s=>s.high-s.low),[.5,.5])
assert.deepEqual(cases.level.map(s=>rounded(20*Math.log10(s.high/s.low),2)),[9.54,4.44])
for(const [i,s] of cases.phase.entries()){
 const values=[s.envelope(0),s.envelope(.125)]
 assert.deepEqual(values.map(n=>rounded(n)),[1.8478,[.7654,1.8478][i]])
 assert.deepEqual(values.map(n=>rounded(n,2)),[1.85,[.77,1.85][i]])
 const [cos,negSin]=values.map(n=>(n*n-2)/2)
 near(Math.atan2(-negSin,cos)*360/tau,[45,-45][i],'phase')
}
for(const [i,s] of cases.rate.entries()){
 const dt=1e-7
 const slope=(s.sample(dt).sum-s.sample(0).sum)/dt
 near(slope/(tau*s.low),[84,60][i],'rate',1e-5)
}

for(const [i,s] of cases.alias.entries()){
 assert.deepEqual([0,1,2,3,4].map(k=>rounded(s.envelope(k/8),2)),[1.5,1.06,0,1.06,1.5])
 assert.equal(rounded(s.envelope(.05),2),[1.43,.88][i])
}
for(const [i,s] of cases.area.entries()){
 const n=24000
 let oneBeat=0,full=0
 for(let j=0;j<n;j++){
  const area=s.sample((j+.5)/n).envelope/n
  full+=area
  if(j<n*s.period)oneBeat+=area
 }
 assert.equal(rounded(oneBeat),[.1592,.0531][i])
 near(full,2/Math.PI,'area',1e-6)
 assert.equal(rounded(full),.6366)
}
for(const [i,s] of cases.comb.entries()){
 const add=t=>s.sample(t).sum+s.sample(t+.25).sum
 near(add(0),[1,2.5][i],'comb')
 for(let j=0;j<=750;j++){
  const {a,sum}=s.sample(j/1000)
  near(add(j/1000),2*(i?sum:a),'comb')
 }
}

// Independently project the one-second record on sine and cosine. The
// sample rate exceeds twice the largest frequency in the cubic output.
function coefficient(signal,hz,transform){
 const n=2000
 let c=0,s=0
 for(let j=0;j<n;j++){
  const angle=tau*hz*j/n,value=transform(signal.sample(j/n))
  c+=value*Math.cos(angle)
  s+=value*Math.sin(angle)
 }
 near(2*s/n,0,'sine component at '+hz)
 return 2*c/n
}
for(const [i,s] of cases.product.entries()){
 near(coefficient(s,4,p=>p.sum),0,'product')
 for(const f of [4,202]){
  const sign=(i?-1:1)*(f===4?1:-1)
  near(coefficient(s,f,p=>p.a*p.b),sign*.25,'product')
 }
}
for(const [i,s] of cases.cubic.entries()){
 const output=({sum:x})=>x+.1*x**3
 near(coefficient(s,97,output),[.01875,.0375][i],'cubic')
 near(coefficient(s,106,output),[.0046875,.01875][i],'cubic')
}
for(const [i,s] of cases.winding.entries()){
 let prior=s.reference(0).angle,turns=0
 for(let j=1;j<=8000;j++){
  const next=s.reference(j/8000).angle,delta=next-prior
  turns+=Math.atan2(Math.sin(delta),Math.cos(delta))/tau
  prior=next
 }
 near(turns,[106,98][i],'winding')
}
for(const [i,s] of cases.contact.entries()){
 const t=[.125,.25][i],p=s.sample(t)
 near(p.envelope,0,'contact')
 near(p.a,i?0:1,'contact')
 near(p.b,i?0:-1,'contact')
 const sides=[-.001,.001].map(dt=>rounded(s.sample(t+dt).sum,2))
 assert.deepEqual(sides,i?[-.02,.02]:[.01,.01])
}
for(const [i,s] of cases.attain.entries()){
 const sums=[]
 for(let k=0;k<=s.beat;k++){
  const p=s.sample(k*s.period)
  near(p.envelope,2,'attain')
  sums.push(rounded(p.sum))
 }
 assert.deepEqual(sums,i?[0,0,0]:[0,-2,0,2,0])
}
console.log('双音拍频台通过 · 16 项单变量探究 · '+setups.size+' 组读数 · '+frames+' 次游标检查')
