import assert from 'node:assert/strict'
import {lab} from '../src/free/rheostat.js'
import {investigations} from '../src/free/rheostat-lessons.js'
import {dispose} from '../src/primitives.js'

// The two panels' readings as recorded in a lab notebook, in Ω, A, V and W.
// Also pin the variable under test and the terminals used in each drawing.
const answers={
 start:[0,'BC BC',[20,0,0,0],[20,.1,1,.2]],
 upper:[1,'AC AD',[5,.2,2,.2],[5,.2,2,.2]],
 lower:[1,'AC BC',[5,.3,3,.45],[15,.18,1.8,.486]],
 bypass:[1,'AB CD',[20,.05,.5,.05],[0,.15,1.5,0]],
 midpoint:[2,'AD AD',[10,.075,.75,.056],[5,.1,1,.05]],
 range:[5,'AC AC',[10,.15,1.5,.225],[40,.06,.6,.144]],
 fixed:[2,'BD BD',[10,.2,1,.4],[2.5,.4,2,.4]],
 control:[4,'AC AC',[2.5,.4,2,.4],[2.5,.24,2.4,.144]],
 rounding:[2,'AD AD',[20,.086,1.286,.147],[15,.1,1.5,.15]],
 rating:[2,'BC BC',[10,.4,2,1.6],[5,.6,3,1.8]],
 supply:[3,'BD BD',[10,.1,2,.1],[10,.2,4,.4]],
 'equal-power':[2,'AC AC',[20,.2,2,.8],[5,.4,4,.8]]
}
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-8,label+' · '+a+' ≠ '+b)
const display=n=>Number(n.toFixed(3))
const seen=new Set(),results={}

function inspect(label,values,pair,expected){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 seen.add(values.join())
 const [state,wiring,mark,u,r,m]=values.map((n,i)=>lab.slots[i].options[n])
 assert.equal(wiring,pair,label)
 const closed=state==='闭合'
 const [position,source,load,range]=[mark,u,r,m].map(parseFloat)
 // Trace the two leads on a 0–100 scale independently of the model.
 const [left,right]={
  AC:[0,position],AD:[0,position],BC:[position,100],BD:[position,100],AB:[0,100],CD:[0,0]
 }[pair]
 const resistance=range*(right-left)/100
 const voltage=closed?source*load/(load+resistance):0
 const current=voltage/load
 const drop=closed?source-voltage:0
 const power=drop*current
 assert.deepEqual([resistance,current,voltage,power].map(display),expected,label)
 const [ohms,amps,volts,watts]=expected
 const {readings,detail,headline}=lab.solve(values)
 assert.deepEqual(readings,[
  ['接入电阻',ohms+' Ω'],['电路电流',amps+' A'],['负载电压',volts+' V'],['变阻器功率',watts+' W']
 ],label)
 assert(current<=.6,label)
 if(closed){
  assert(detail.includes('变阻器两端电压为 '+display(drop)+' V'),label)
  assert(detail.includes('定值电阻的功率为 '+display(voltage*current)+' W'),label)
 }else assert(detail.includes('断开的开关'),label)

 const {root,stops,update}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 try{
  for(const post of 'ABCD')assert.equal(!!get('外接线'+post),pair.includes(post),label)
  const x=p=>stops[0].x+(stops.at(-1).x-stops[0].x)*p/100
  near(get('滑片').position.x,x(position),label)
  const path=get('接入绕线')?.geometry.parameters.path
  assert.equal(!!path,resistance>0,label)
  if(path){
   near(path.getPoint(0).x,x(left),label)
   near(path.getPoint(1).x,x(right),label)
  }
  assert.equal(get('闸刀').rotation.z===0,closed,label)
  near(get('电流指针').rotation.z,1.02*(1-current/.6),label)
  const dot=get('电流光点')
  assert.equal(!!dot,closed,label)
  if(dot){
   const initial=dot.position.clone()
   update(.25)
   assert(dot.position.distanceTo(initial)>0,label)
  }
 }finally{dispose(root)}
 return {values,position,source,load,range,resistance,current,voltage,power,amps,volts,headline}
}

assert.equal(investigations.length,12)
for(const field of ['id','title','question']){
 assert.equal(new Set(investigations.map(x=>x[field])).size,investigations.length,field)
}
for(const x of investigations){
 for(const field of ['title','question','observe','expected','explain','limit'])assert(x[field].trim(),x.id)
 assert(x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 assert.match(x.id,/^m-rheostat-[a-z][a-z0-9-]*$/)
 const key=x.id.slice('m-rheostat-'.length)
 assert(Object.hasOwn(answers,key),x.id)
 const [variable,pairs,a,b]=answers[key]
 assert.deepEqual(x.a.flatMap((v,i)=>v===x.b[i]?[]:[i]),[variable],x.id)
 results[key]=[x.a,x.b].map((v,i)=>inspect(x.id+' '+(i?'B':'A'),v,pairs.split(' ')[i],[a,b][i]))
}
assert.equal(seen.size,24)

// Predictions in the explanations are additional settings, separate from
// the two displayed panels. Keep all controls except the slider unchanged.
function at(setup,position){
 const values=setup.values.slice()
 values[2]=lab.slots[2].options.indexOf(position+'%')
 assert(values[2]>=0)
 const {readings,headline}=lab.solve(values)
 const [resistance,current,voltage,power]=readings.map(([,value])=>parseFloat(value))
 return {resistance,current,voltage,power,headline}
}
const {start,upper,lower,bypass,midpoint,range,fixed,control,rounding,rating,supply}=results
assert.deepEqual(start.map(s=>[s.position,s.resistance,s.current]),[[0,20,0],[0,20,.1]])
assert.deepEqual(upper.map(s=>[s.position,s.resistance/s.range]),[[25,.25],[25,.25]])
const halves=lower.map(s=>s.source/s.current-s.load)
assert.deepEqual(halves,[5,15])
assert.equal(halves[0]+halves[1],lower[0].range)
for(const s of bypass){
 for(const mark of [0,25,75,100]){
  assert.equal(at(s,mark).resistance,s.resistance)
  assert.equal(at(s,mark).current,s.current)
 }
}
const ends=[0,100].map(p=>at(midpoint[0],p).current)
assert.deepEqual(ends,[.15,.05])
assert.equal((ends[0]+ends[1])/2,midpoint[1].current)
assert.deepEqual(midpoint.map(s=>s.position),[50,25])
assert.deepEqual(range.map(s=>s.source/.1-s.load),[20,20])
assert.deepEqual(range.map(s=>at(s,50).current),[.2,.1])
assert.deepEqual(fixed.map(s=>s.voltage/s.current),[5,5])
assert.equal(fixed[1].voltage,2*fixed[0].voltage)
const restored=at(control[1],50)
assert.equal(restored.resistance,5)
assert.equal(restored.voltage,control[0].voltage)
assert.equal(restored.current,control[0].current/2)
assert.deepEqual(rounding.map(s=>Number((s.volts/s.amps).toFixed(2))),[14.95,15])
for(const s of rounding)near(s.voltage/s.current,15,'舍入前的伏安法结果')
assert.match(rating[1].headline,/达到 0.6 A/)
const excess=at(rating[1],75)
assert.equal(excess.resistance,2.5)
assert.equal(excess.current,.8)
assert.match(excess.headline,/超过 0.6 A/)
assert.deepEqual(supply.map(s=>s.source-s.voltage),[1,2])
assert.deepEqual(supply.map(s=>10*s.power),[1,4])
const equal=results['equal-power']
assert.equal(equal[0].power,equal[1].power)
assert.equal(equal[1].current,2*equal[0].current)
assert.equal(equal[0].resistance,4*equal[1].resistance)
const middle=at(equal[0],50)
assert.deepEqual([middle.resistance,middle.current,middle.power],[10,.3,.9])

// Compare the printed answers to the checked panel quantities and to the
// off-panel predictions. A typo in the prose should also fail this test.
const extra={
 lower:[halves[0]+halves[1]+' Ω'],
 midpoint:midpoint.map(s=>s.resistance+s.load+' Ω'),
 range:['50%',at(range[1],50).resistance+' Ω'],
 control:['50%',restored.current+' A'],
 rounding:[(rounding[0].volts/rounding[0].amps).toFixed(2)+' Ω'],
 rating:[excess.current+' A'],
 supply:supply.map(s=>10*s.power+' J'),
 'equal-power':[middle.power+' W']
}
for(const x of investigations){
 const key=x.id.slice('m-rheostat-'.length)
 const quantities=new Set(x.expected.match(/\d+(?:\.\d+)?(?: [ΩAVWJ]|%)/g))
 const allowed=new Set(extra[key])
 for(const s of results[key]){
  for(const [i,n] of s.values.entries())allowed.add(lab.slots[i].options[n])
  for(const [,reading] of lab.solve(s.values).readings)allowed.add(reading)
  assert(quantities.has(s.amps+' A'),x.id+' 电流')
 }
 for(const q of quantities)assert(allowed.has(q),x.id+' '+q)
 for(const q of extra[key]||[])assert(quantities.has(q),x.id+' '+q)
}
console.log('滑动变阻器通过 · 12 项单变量探究 · 24 组读数、接线、滑片、绕线、指针和电流光点 · 延伸计算与额定电流提示')
