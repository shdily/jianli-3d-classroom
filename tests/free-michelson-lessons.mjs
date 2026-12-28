import assert from 'node:assert/strict'
import {lab,trace} from '../src/free/michelson.js'
import {investigations} from '../src/free/michelson-lessons.js'
import {dispose} from '../src/primitives.js'

// Changed slot, then the two sets of final readings in the notebook.
// Columns are optical path difference (nm), fringes, contrast (%) and intensity (%).
const answers={
 roundtrip:[1,[0,0,100,100],[250,.5,100,0]],
 wavelength:[1,[450,1,100,100],[1800,4,100,100]],
 fraction:[0,[2000,4,100,100],[2000,3.333,100,25]],
 slope:[1,[150,.25,100,50],[450,.75,100,50]],
 missed:[1,[1000,2,100,100],[3000,6,100,100]],
 synthetic:[0,[1500,3,100,100],[1500,2.5,100,0]],
 alias:[1,[1200,2,100,100],[2400,4,100,100]],
 residual:[2,[325,.5,100,0],[325,.5,80,6.25]],
 ratio:[1,[0,0,80,56.25],[300,.5,80,6.25]],
 balance:[3,[900,2,80,56.25],[900,2,100,25]],
 hidden:[3,[150,null,0,25],[150,.333,100,25]],
 dark:[2,[1000,null,0,6.25],[1000,null,null,0]]
}
const seen=new Set(),results={}
const round=n=>Number(n.toFixed(3))
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-8,label+' · '+a+' ≠ '+b)
const show=(n,unit)=>n===null?'—':n+unit
let frames=0

function inspect(label,values,answer){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 seen.add(values.join())
 const [light,travel,moving,fixed]=values.map((n,i)=>lab.slots[i].options[n])
 const lambda=Number(light.match(/(\d+) nm/)[1]),d=parseFloat(travel)
 const amplitude={'全振幅':1,'半振幅':.5,'遮挡':0}
 const a=amplitude[moving],b=amplitude[fixed]
 // Reconstruct the field as two phasors and obtain contrast from extrema.
 const high=((a+b)/2)**2,low=((a-b)/2)**2
 const contrast=high+low?(high-low)/(high+low):null
 const cycles=a*b?2*d/lambda:null
 const intensity=p=>{
  const phase=4*Math.PI*p*d/lambda
  return (Math.hypot(b+a*Math.cos(phase),a*Math.sin(phase))/2)**2
 }
 assert.deepEqual([2*d,cycles===null?null:round(cycles),contrast===null?null:round(100*contrast),round(100*intensity(1))],answer,label)
 const [opd,n,v,i]=answer
 const {readings}=lab.solve(values)
 assert.deepEqual(readings,[
  ['光程差',opd+' nm'],['条纹移动',show(n,' 条')],['可见度',show(v,'%')],['中心光强',i+'%']
 ],label)
 const {root,update,duration}=lab.create(values)
 try{
  const screen=root.getObjectByName('干涉屏').material.map.image
  const curve=root.getObjectByName('中心光强曲线')?.geometry.parameters.path
  assert.equal(!!curve,d>0,label)
  const dot=root.getObjectByName('中心光强点')
  for(const p of [0,.125,.25,.5,.75,1,0]){
   update(duration*p)
   const t=trace(values,p)
   assert.deepEqual([t.lambda,t.a,t.b,t.V],[lambda,a,b,contrast],label)
   near(t.d,d*p,label)
   near(t.opd,2*d*p,label)
   if(cycles===null)assert.equal(t.N,null,label)
   else near(t.N,cycles*p,label)
   near(t.I,intensity(p),label)
   const pixel=screen.data[4*Math.floor(screen.width/2)]
   assert(Math.abs(pixel-255*intensity(p))<=.500001,label)
   if(curve)near(curve.getPoint(p).y,dot.position.y,label)
   frames++
  }
 }finally{dispose(root)}
 return {...trace(values),values,readings,low,high}
}

assert.equal(investigations.length,12)
for(const field of ['id','title','question']){
 const items=investigations.map(x=>x[field].replace(/[\d.]+/g,'#'))
 assert.equal(new Set(items).size,investigations.length,field)
}
for(const x of investigations){
 for(const field of ['title','question','observe','expected','explain','limit'])assert(x[field].trim(),x.id)
 assert.match(x.id,/^u-michelson-[a-z][a-z0-9-]*$/)
 assert.equal(x.source.length,2,x.id)
 assert(x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 const key=x.id.slice('u-michelson-'.length)
 assert(Object.hasOwn(answers,key),x.id)
 const [axis,a,b]=answers[key]
 assert.deepEqual(x.a.flatMap((v,i)=>v===x.b[i]?[]:[i]),[axis],x.id)
 results[key]=[inspect(x.id+' A',x.a,a),inspect(x.id+' B',x.b,b)]
}
assert.equal(seen.size,24)

// Check the extra measurements and the calculations proposed in each lesson.
function at(setup,d){
 const values=setup.values.slice()
 values[1]=lab.slots[1].options.indexOf(d+' nm')
 assert(values[1]>=0,'缺少镜位 '+d)
 return trace(values)
}
const {roundtrip,wavelength,fraction,slope,missed,synthetic,alias,residual,ratio,balance,hidden,dark}=results
assert.equal(roundtrip[1].d,roundtrip[1].lambda/4)
near(trace(roundtrip[1].values,.5).I,.5,'从亮到暗的中点')
const distance=wavelength[1].d-wavelength[0].d
assert.equal(distance,675)
assert.equal(2*distance/(wavelength[1].N-wavelength[0].N),450)

const last=fraction[1]
assert(trace(last.values,.99).I>last.I)
const f=Math.acos(2*last.I-1)/(2*Math.PI)
near(f,1/3,'余下的周期')
const whole=Math.floor(last.N)*last.lambda/2
assert.equal(whole,900)
near(last.d-whole,f*last.lambda/2,'余下的镜位移')
near(trace(last.values,.8).I,last.I,'上升段也经过 25%')
assert(trace(last.values,.81).I>last.I)

// Take a small backward step on each curve to estimate percentage points per nm.
const gradients=slope.map(s=>round(100*(s.I-trace(s.values,1-.001/s.d).I)/.001))
assert.deepEqual(gradients,[-1.047,1.047])
assert.deepEqual([at(slope[0],150).I,at(slope[1],300).I],[0,1])
const over=missed.map(s=>{
 const estimate=s.opd/(s.N-1)
 return [estimate,100*(estimate-s.lambda)/s.lambda]
})
assert.deepEqual(over,[[1000,100],[600,20]])
const [short,long]=synthetic.map(s=>s.lambda)
const beat=short*long/(long-short)
assert.equal(beat,3000)
assert.equal(synthetic[0].N-synthetic[1].N,.5)
assert.deepEqual(synthetic.map(s=>at(s,beat/2)).map(s=>[s.N,s.I]),[[6,1],[5,1]])

const samples=alias.map(s=>[0,.25,.5,.75,1].map(p=>100*trace(s.values,p).I))
assert.deepEqual(samples,[[100,0,100,0,100],[100,100,100,100,100]])
const dip=trace(alias[1].values,.125)
assert.deepEqual([dip.d,dip.I],[150,0])
assert.deepEqual(residual.map(s=>[s.a,s.b,s.low,s.high]),[[1,1,0,1],[.5,1,.0625,.5625]])
const [max,min]=ratio.map(s=>Math.sqrt(s.I))
const strength=(max+min)/(max-min)
assert.deepEqual([max,min,strength,strength**2],[.75,.25,2,4])
for(const {values:[l,d,a,b],I} of ratio)near(trace([l,d,b,a]).I,I,'交换两臂')
const spans=balance.map(s=>100*(s.high-trace(s.values,.25).I))
assert.deepEqual(spans,[50,25])
assert.deepEqual(balance.map(s=>s.V),[.8,1])
for(let i=0;i<100;i++){
 const [a,b]=hidden.map(s=>trace(s.values,i/100).I)
 assert.equal(a,.25)
 assert(b>a)
}
near(hidden[1].I,hidden[0].I,'两曲线终点相交')
assert.deepEqual(dark.map(s=>[s.high+s.low,s.V]),[[.125,0],[0,null]])

// Reject a typo in a printed measurement, even when the simulation itself passes.
const extra={
 wavelength:[distance+' nm'],
 fraction:[whole+' nm',last.lambda/2+' nm',last.d-whole+' nm'],
 slope:[gradients[1]+' 个百分点','150 nm','300 nm','0%','100%'],
 missed:over.flatMap(([estimate,bias])=>[estimate+' nm',bias+'%']),
 synthetic:[beat/2+' nm','6 条','5 条'],
 alias:[dip.d+' nm','0%'],
 residual:[100*residual[1].high+'%'],
 ratio:[strength+'∶1',strength**2+'∶1'],
 balance:['6.25%','0%',...spans.map(n=>n+' 个百分点')]
}
for(const x of investigations){
 const key=x.id.slice('u-michelson-'.length)
 const printed=new Set(x.expected.match(/\d+(?:\.\d+)?(?: nm| 条|%| 个百分点|∶1)|—/g))
 const allowed=new Set(extra[key])
 for(const s of results[key]){
  allowed.add(s.d+' nm')
  allowed.add(s.lambda+' nm')
  for(const [,value] of s.readings)allowed.add(value)
  for(const i of [1,3])assert(printed.has(s.readings[i][1]),x.id+' '+s.readings[i][0])
 }
 for(const q of printed)assert(allowed.has(q),x.id+' '+q)
 for(const q of extra[key]||[])assert(printed.has(q),x.id+' '+q)
}
console.log('迈克耳孙干涉仪通过 · 12 项单变量探究 · '+seen.size+' 组读数 · '+frames+' 次光屏中心核验 · 曲线、推导和题解数值')
