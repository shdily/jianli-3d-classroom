import assert from 'node:assert/strict'
import {Box3} from 'three'
import {lab,measure} from '../src/free/plates.js'
import {investigations} from '../src/free/plates-lessons.js'
import {dispose} from '../src/primitives.js'

const variable={switch:4,zero:2,electrons:2,density:0,potential:1,current:0,material:3,polarization:3,force:1,energy:4,recovery:1,peak:0}
const near=(actual,want,label)=>assert(Math.abs(actual-want)<1e-7,label+' · '+actual+' ≠ '+want)
const round=(x,p=3)=>Math.round(x*10**p)/10**p
const seen=new Set(),results={}
let samples=0,drawn=0

// Read back the geometry used by the guided tasks, including a rewind.
function inspect(label,values,frames){
 const {root,duration,update}=lab.create(values)
 try{
  near(duration*lab.clockScale,6,label)
  const node=name=>root.getObjectByName(name)
  let reference
  for(const time of [2,4,6,1,0]){
   update(time/lab.clockScale)
   root.updateMatrixWorld(true)
   const state=frames[time],where=label+' @ '+time+' s'
   for(const name of ['正极闸刀','负极闸刀'])assert.equal(node(name).rotation.z>0,state.isolated,where)
   for(const name of ['正电荷','负电荷'])assert.equal(node(name).visible,state.charge>0,where)
   assert.equal(node('电场').visible,state.field>0,where)
   assert.equal(node('电介质').visible,state.epsilon>1,where)
   near(6*(1-node('场强指针').rotation.z/1.08),state.field,where)
   const [left,right]=['左极板','右极板'].map(name=>new Box3().setFromObject(node(name)))
   const gap=right.min.x-left.max.x,area=(left.max.y-left.min.y)*(left.max.z-left.min.z)
   const width=node('场线3').scale.x
   if(time===2)reference={gap,area,width}
   near(gap/reference.gap,state.gap/frames[2].gap,where)
   near(area/reference.area,state.area/frames[2].area,where)
   if(state.field)assert.equal(Math.sign(width-reference.width),Math.sign(state.field-frames[2].field),where)
   drawn++
  }
 }finally{dispose(root)}
}

// Derive from slot labels in SI units. Use the field from the surface charge
// for an isolated pair and the voltage gradient for a connected pair.
function run(label,values){
 assert.equal(values.length,lab.slots.length,label)
 const [area,gap,volts,medium,power]=values.map((n,i)=>{
  const option=lab.slots[i].options[n]
  assert(Number.isInteger(n)&&option,label)
  return option
 })
 assert.match(power,/^(充后断开|保持连接)$/)
 seen.add(values.join())
 const epsilon0=8.85e-12,initial=epsilon0*.02/.002
 function sample(time){
  const progress=Math.max(0,time-2)/4
  const change=(start,end)=>start*(1-progress)+parseFloat(end)*progress
  const S=change(200,area)*1e-4,d=change(2,gap)*1e-3,k=change(1,medium)
  const U=parseFloat(volts)*Math.min(time,1)
  const isolated=power==='充后断开'&&time>1
  const E=isolated?initial*U/(epsilon0*k*S):U/d
  const state=measure(values,time),where=label+' @ '+time+' s'
  assert.equal(state.duration,6,where)
  assert.equal(state.isolated,isolated,where)
  near(state.area,S*1e4,where)
  near(state.gap,d*1e3,where)
  near(state.epsilon,k,where)
  near(state.field,E*1e-3,where)
  near(state.voltage,E*d,where)
  near(state.charge,epsilon0*k*E*S*1e12,where)
  near(state.capacitance,epsilon0*k*S/d*1e12,where)
  samples++
  return state
 }
 const frames=Object.fromEntries([0,.5,1,1.5,2,3,4,5,6].map(t=>[t,sample(t)]))
 const {capacitance,charge,voltage,field}=frames[6]
 const {readings,headline,detail}=lab.solve(values)
 assert(headline.trim()&&detail.trim(),label)
 assert.deepEqual(readings,[
  ['电容',round(capacitance)+' pF'],['带电量',round(charge)+' pC'],
  ['板间电压',round(voltage)+' V'],['电场强度',round(field)+' kV/m']
 ],label)
 inspect(label,values,frames)
 return frames
}

assert.equal(investigations.length,12)
assert.equal(lab.clockScale,1)
for(const field of ['id','title','question']){
 const topics=investigations.map(x=>x[field].replace(/\d+(?:\.\d+)?/g,'□'))
 assert.equal(new Set(topics).size,12,field)
}
for(const task of investigations){
 const {id,a,b,source}=task
 assert.match(id,/^h-plates-[a-z]+$/)
 const key=id.slice('h-plates-'.length)
 assert(Object.hasOwn(variable,key),id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[variable[key]],id)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(task[field].trim(),id)
 assert(source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 results[key]=[run(id+' A',a),run(id+' B',b)]
}
assert.equal(seen.size,24)

// Compare every number printed in the answers, including derived values.
function answer(key,numbers){
 const {expected}=investigations.find(x=>x.id==='h-plates-'+key)
 const printed=expected.match(/−?\d+(?:\.\d+)?/g).map(x=>Number(x.replace('−','-')))
 assert.deepEqual(printed,numbers.map(n=>round(n)),key)
}
const {switch:pair,zero,electrons,density,potential,current,material,polarization,force,energy,recovery,peak}=results
const [on,off]=pair
for(const t of [2,3,4,5,6]){
 near(on[t].capacitance,off[t].capacitance,'开关不影响电容')
 near(on[t].voltage,on[2].voltage,'保持连接时恒压')
 near(off[t].charge,off[2].charge,'断开后电荷守恒')
 near(off[t].field,off[2].field,'断开后拉开极板')
}
answer('switch',[on[2].voltage,on[2].field,...pair.flatMap(f=>[f[6].voltage,f[6].field]),on[6].capacitance])
const [empty,charged]=zero.map(f=>f[6])
const slope=(charged.charge-empty.charge)/(charged.voltage-empty.voltage)
near(slope,empty.capacitance,'零伏时的电容')
near(slope,charged.capacitance,'带电时的电容')
answer('zero',[empty.voltage,empty.charge,charged.voltage,charged.charge,1,slope,empty.capacitance])
answer('electrons',[...electrons.flatMap(f=>{
 const Q=f[1].charge
 near(Q,2*f[.5].charge,'匀速升压')
 near(Q,f[6].charge,'保持带电量')
 return [-Q,round(Q*1e-12/1.602e-19/1e8,2)]
}),0])
const [small,large]=density.map(f=>f[6])
near(small.charge,large.charge,'带电量相等')
const densityRatio=(small.charge/small.area)/(large.charge/large.area)
near(densityRatio,small.field/large.field,'场强比等于面电荷密度之比')
answer('density',[small.charge,...density.flatMap(f=>[f[6].charge/f[6].area,f[6].field]),densityRatio])

const [short,long]=potential.map(f=>f[6])
const phi=(s,x)=>s.voltage*x/s.gap
const mid=s=>phi(s,s.gap/2)
near(mid(short),mid(long),'两板中点电势')
assert(phi(short,1)>phi(long,1))
answer('potential',[short.field,long.field,1,phi(short,1),phi(long,1),mid(short),long.gap/2])
const average=f=>(f[6].charge-f[2].charge)/4
assert(average(current[0])<0&&average(current[1])>0)
for(const f of current){
 near(f[2].voltage,f[6].voltage,'调节面积时保持恒压')
 near(average(f),f[2].voltage*(f[6].capacitance-f[2].capacitance)/4,'ΔQ＝UΔC')
}
answer('current',[current[0][2].charge,...current.flatMap(f=>[f[6].charge,average(f)])])
answer('material',[material[0][2].voltage,...material.flatMap(f=>{
 const k=f[2].voltage/f[6].voltage
 near(k,f[6].epsilon,'从电压反推介电常数')
 near(k,f[6].capacitance/f[2].capacitance,'电容增大的倍数')
 return [f[6].voltage,k]
}),material[0][2].capacitance,...material.map(f=>f[6].capacitance)])
const [vacuum,filled]=polarization.map(f=>f[6])
near(vacuum.charge,filled.charge,'自由电荷相同')
const induced=filled.field-vacuum.field
assert(induced<0)
near(induced,(1/filled.epsilon-1)*vacuum.field,'极化电场')
answer('polarization',[vacuum.charge,vacuum.field,filled.field,induced])

const attraction=s=>s.charge*s.field/2
answer('force',[...force.flatMap(f=>{
 const s=f[6]
 const pressure=8.85e-12*(s.field*1000)**2/2
 near(pressure*s.area*1e-4*1e9,attraction(s),'真空中极板所受吸力')
 return [s.charge*s.field,attraction(s)]
}),attraction(force[1][6])/attraction(force[0][6]),2])
const stored=s=>s.charge*s.voltage/2
const [connected,isolated]=energy
near(stored(connected[2]),stored(isolated[2]),'初始储能')
near(connected[6].capacitance,isolated[6].capacitance,'两组终态电容')
near(stored(connected[6])/stored(connected[2]),connected[6].epsilon,'恒压填充')
near(stored(isolated[2])/stored(isolated[6]),isolated[6].epsilon,'断电填充')
answer('energy',[stored(connected[2]),connected[6].capacitance,...energy.map(f=>stored(f[6])),stored(connected[6])/stored(isolated[6])])
answer('recovery',recovery.flatMap(f=>{
 const returned=f[2].charge-f[6].charge
 const received=f[2].voltage*returned,loss=stored(f[2])-stored(f[6])
 near(received-loss,loss,'电源收回的另一半能量来自外力做功')
 return [returned,received,loss,received-loss]
}))
const [turn,rise]=peak
for(const t of [2,3,4,5,6]){
 const x=(t-2)/4
 near(turn[t].charge/turn[2].charge,9/8-(x-.5)**2/2,'调节中途的极大值')
 near(rise[t].charge/rise[2].charge,1+x,'只增加介电常数')
}
near(turn[2].charge,turn[6].charge,'终值与初值相同')
near(turn[3].charge,turn[5].charge,'峰值两侧对称')
assert(turn[3].charge<turn[4].charge)
answer('peak',[2,6,turn[2].charge,3,5,turn[3].charge,4,turn[4].charge,rise[2].charge,rise[6].charge])
console.log('平行板电容器通过 · 12 项单变量探究 · 24 组终值和答案复算 · '+samples+' 次物理取样 · '+drawn+' 帧装置核验')
