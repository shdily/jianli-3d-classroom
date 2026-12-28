import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab,gasState} from '../src/free/gasbench.js'
import {investigations} from '../src/free/gasbench-lessons.js'
import {tour} from '../src/free/tours/gasbench.js'

const cases={
 sign:'22304 22300',
 lock:'32304 32324',
 zero:'22221 22225',
 gauge:'22211 22214',
 stretch:'22116 22516',
 half:'32214 32216',
 spring:'22511 22513',
 stroke:'21204 21404',
 particles:'13116 43116',
 mixture:'22313 42313',
 molar:'32221 42221',
 precision:'10125 10425',
 route:'22300 22310',
 bath:'22410 22416',
 adiabatic:'22204 22214',
 entropy:'21216 23216',
 capacity:'22323 22326',
 sound:'22401 22411',
 series:'22411 22413',
 twochambers:'42210 42220',
}
const R=8.314,seen=new Set(),pairs=new Set(),labels=new Set()
const close=(a,b,t=1e-7)=>assert(Math.abs(a-b)<=t,a+' ≠ '+b+' 误差上限 '+t)
const differing=(a,b)=>a.filter((n,i)=>b[i]!==n).length
const numberText=s=>s.replaceAll('−','-').match(/-?\d+(?:\.\d+)?/g).map(Number)
const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
function source(s){
 assert(s.length===2&&s[0].trim().length>5)
 assert.equal(new URL(s[1]).protocol,'https:')
}

// 直接从控件标签取物理量。由三条状态关系求坐标，沿 V 用复合辛普森法复核图下面积。
function compute(values,progress){
 assert.equal(values.length,5)
 const fields=values.map((v,i)=>{
  assert(Number.isInteger(v)&&lab.slots[i].options[v])
  return lab.slots[i].options[v]
 })
 const [n,T0,V0,,factor]=fields.map(s=>parseFloat(s))
 const mode=fields[3]
 assert(n>0&&T0>0&&V0>0&&factor>0&&factor!==1)
 assert(['等容','等温','等压'].includes(mode))
 const finish=mode==='等容'?V0:V0*factor
 const V=V0+(finish-V0)*progress
 const T=mode==='等温'?T0:mode==='等压'?T0*V/V0:T0+(factor*T0-T0)*progress
 const p=n*R*T/V,p0=n*R*T0/V0
 const samples=512,dx=(V-V0)/samples
 let W=0
 for(let i=0;i<=samples;i++){
  const local=mode==='等温'?n*R*T0/(V0+dx*i):p0
  const weight=i===0||i===samples?1:i%2===1?4:2
  W+=weight*local*dx/3
 }
 return {n,T0,V0,T,V,p0,p,W,vector:[p,V,T,W]}
}

let frames=0
const names=['终态压强','终态体积','终态温度','气体做功'],units=['kPa','L','K','J']
function inspect(values){
 const end=compute(values,1)
 const {readings,detail,headline}=lab.solve(values)
 assert(detail&&headline)
 assert.deepEqual(readings.map(r=>r[0]),names)
 const digits=readings.map(([,field],i)=>{
  const [x,unit]=field.split(' ')
  assert.equal(unit,units[i])
  assert.match(x,/^-?\d+(?:\.\d{1,3})?$/)
  close(Number(x),end.vector[i],.000500001)
  return x
 })
 const {root,duration,update}=lab.create(values)
 try{
  assert(Number.isFinite(duration)&&duration>0)
  const node=name=>root.getObjectByName(name)
  const dot=node('状态点'),ring=node('初态环'),panel=node('实时数显')
  const [maxV,maxP]=node('p-V 图').userData.range
  const trace=[]
  for(const f of [0,.25,Math.SQRT2-1,.5,1,.25,0,1]){
   update(f*duration)
   const q=compute(values,f),model=gasState(values,f)
   for(const key of ['p','T','V','W','n','T0','V0','p0'])close(model[key],q[key])
   const displayed=panel.userData.text
   displayed.forEach((text,i)=>close(Number(text),q.vector[i],.000500001))
   if(f===1)assert.deepEqual(displayed,digits)
   close(node('容积指针').position.y,.4*q.V)
   close(node('活塞').position.y,.4*q.V)
   close(dot.position.x-ring.position.x,1.965*(q.V-q.V0)/maxV)
   close(dot.position.y-ring.position.y,1.299*(q.p-q.p0)/maxP)
   assert.equal(node('体积功面积').visible,Math.abs(q.W)>1e-9)
   trace.push([dot.position.x,dot.position.y,node('压强指针').rotation.z,...displayed])
   frames++
  }
  assert.notDeepEqual(trace[0],trace[4])
  assert.deepEqual(trace[0],trace[6])
  assert.deepEqual(trace[1],trace[5])
  assert.deepEqual(trace[4],trace[7])
 }finally{dispose(root)}
 return {...end,digits:digits.map(Number)}
}

const results={}
assert.equal(lab.title,'气体状态台')
assert.equal(investigations.length,20)
assert.deepEqual(investigations[0].a,lab.presets[0].values)
assert.deepEqual(investigations[0].b,lab.presets[1].values)
for(const item of investigations){
 const {id,title,a,b,question,observe,explain,expected,limit}=item
 const key=id.slice('h-gasbench-'.length)
 assert.match(id,/^h-gasbench-[a-z]+$/)
 assert(!seen.has(id));seen.add(id)
 assert.equal(a.join('')+' '+b.join(''),cases[key])
 assert.equal(differing(a,b),1)
 const pair=[a.join(),b.join()].sort().join('|')
 assert(!pairs.has(pair));pairs.add(pair)
 source(item.source)
 for(const s of [title,question,observe,explain,expected,limit])assert(s.trim()&&!/[；：]/.test(s),id)
 for(const s of [title,question]){
  assert(!labels.has(normalized(s)),id)
  labels.add(normalized(s))
 }
 const A=inspect(a),B=inspect(b)
 assert.notDeepEqual(A.digits,B.digits)
 const numbers=numberText(expected)
 for(const row of [A,B])assert(row.digits.some((x,i)=>x!==0&&A.digits[i]!==B.digits[i]&&numbers.includes(x)),id)
 results[key]=[A,B]
}

// 逐组验算题中额外的推断。常量取题设，保留末位读数的舍入误差。
const checks={
 sign(a,b){
  close(a.W,124.71);close(b.W,-a.W);close(a.V-a.V0,b.V0-b.V)
 },
 lock(a,b){
  close(a.T,b.T);close(a.W,187.065);close(b.W,0);close(b.p,187.065)
 },
 zero(a,b){
  const slope=(b.p-a.p)/(b.T-a.T)
  close(slope,.33256);close(a.T-273.15-a.p/slope,-273.15)
 },
 gauge(a,b){
  close(a.p*a.V,b.p*b.V);close((a.p-100)*a.V,61.92);close((b.p-100)*b.V,-125.58)
 },
 stretch(a,b){
  close(a.W,b.W);close(a.p,2*b.p);close(2*a.V,b.V)
 },
 half(a,b){
  const split=Math.sqrt(b.V0*b.V)
  close(a.V,(b.V0+b.V)/2);assert(a.W>b.W/2)
  close(split,3.536,.0005);close((split-b.V0)/(b.V-b.V0),.4142,.00005)
  close(b.n*R*b.T*Math.log(split/b.V0),b.W/2)
 },
 spring(a,b){
  close(10*(a.p-a.p0),207.85);close(10*(b.p0-b.p),124.71)
 },
 stroke(a,b){
  close((4.75*b.p-3.25*a.p)/(a.p-b.p),.5)
  close(a.V-3.25,b.V-4.75)
 },
 particles(a,b){
  const kB=1.380649e-23
  close(1.5*kB*a.T,7.25e-21,5e-24)
  close(1.5*a.p*a.V,218.24,.005);close(1.5*b.p*b.V,872.97)
  close(b.n,4*a.n);close(a.T,b.T)
 },
 mixture(a,b){
  close(a.p+b.p,199.536);close((a.n+b.n)*R*a.T/(a.V+b.V),99.768)
 },
 molar(a,b){
  for(const [i,x] of [a,b].entries()){
   const n=x.p*x.V/(R*x.T)
   close((5.4/n-20)/20,[.8,.35][i])
  }
 },
 precision(a,b){
  for(const [i,x] of [a,b].entries()){
   const scale=x.V/(x.n*x.T)
   close(x.digits[0]*scale,[8.314057,8.314][i],.0000005)
   close(.0005*scale,[.0000571,.0001][i],5e-8)
  }
 },
 route(a,b){
  close(a.V,b.V);close(a.p*b.T/a.T,b.p);close(a.W-b.W,48.175,.0005)
 },
 bath(a,b){
  close(-a.W/(.1*4186),.413,.0005);close(b.W,-a.W)
 },
 adiabatic(a,b){
  const p=a.p0*(a.V0/a.V)**(5/3)
  close(p,50.758,.0005);close(p*a.V/(a.n*R),228.94,.005)
  assert(p<b.p&&b.p<a.p)
 },
 entropy(a,b){
  close(a.W/a.T,b.W/b.T);close(a.W/a.T,.5763,.00005);close(b.W/a.W,1.4)
 },
 capacity(a,b){
  const C=(384.13-103.5325)/(b.T-a.T)
  close(C/a.n,12.471);close(103.5325-C*(a.T-a.T0),10)
 },
 sound(a,b){
  const times=[a,b].map(x=>{
   const distance=x.V*.001/.01
   close(distance,.2625)
   return 1000*distance/Math.sqrt(1.4*R*x.T/.028)
  })
  close(times[0],.858,.0005);close(times[1],.743,.0005);close(times[0]-times[1],.115,.0005)
 },
 series(a,b){
  const V=a.V*b.V/b.V0
  close(V,3.28125);close(a.n*R*a.T/V,76.014,.0005)
  close(a.W+b.W,-16.097,.0005);close(a.W+b.W,a.n*R*a.T*Math.log(V/a.V0))
 },
 twochambers(a,b){
  close(2*a.p,798.144);close(2*a.p,8*b.p)
  close(2*(a.p-90)-8*(b.p-90),540)
 }
}
assert.deepEqual(Object.keys(checks),Object.keys(results))
for(const [key,fn] of Object.entries(checks))fn(...results[key])

source(tour.source)
assert(tour.title.length>=4&&tour.title.length<=12)
assert(tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
assert.equal(new Set(tour.steps.map(s=>s[1].join())).size,6)
assert.equal(new Set(tour.steps.map(s=>s[0])).size,6)
const selected=[124.71,101.131,41.57,0,249.42,124.71]
const guided=tour.steps.map(([name,values,ix,question,explain,quiz],i)=>{
 assert(name.length>=2&&name.length<=4)
 assert(question.length>=12&&question.length<=45,question)
 assert(explain.length>=50&&explain.length<=100,explain)
 assert(!/[；：]/.test(question+explain))
 if(i)assert.equal(differing(tour.steps[i-1][1],values),1)
 const x=inspect(values)
 assert.equal(x.digits[ix],selected[i])
 assert(numberText(explain).includes(selected[i]))
 if(i===1||i===4){
  assert.equal(quiz.length,3)
  assert.equal(quiz[2],i===1?0:1)
  assert(quiz.slice(0,2).every(s=>s.length<=15))
 }
 return x
})
const [initial,cool,long,locked,tall,light]=guided
close(cool.V,initial.V);assert(cool.W<initial.W)
close(long.p,long.p0/2);close(locked.V,locked.V0)
close(tall.W,2*initial.W);close(light.W,initial.W)
console.log('气体状态台通过 20 道独立探究、40 组装配、6 步讲解、2 道预测和 '+frames+' 帧读数及回拖检查。')
