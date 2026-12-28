import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {lab} from '../src/free/hydraulic.js'
import {investigations} from '../src/free/hydraulic-lessons.js'
import {dispose} from '../src/primitives.js'

const variable={
 arrival:0,increment:2,gauge:2,range:1,balance:3,identify:1,
 rate:4,rounding:3,energy:2,power:4,checkpoint:0,choice:1
}
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' · '+a+' ≠ '+b)
const round=(n,d=3)=>Number(n.toFixed(d))
const numbers=s=>s.match(/\d+(?:\.\d+)?/g).map(Number)
const setups=new Set(),results={},tasks={}
let frames=0

function measure(label,values){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 setups.add(values.join())
 const [input,output,load,stroke,speed]=values.map((n,i)=>{
  const option=lab.slots[i].options[n]
  return option==='空载'?0:parseFloat(option)
 })
 assert([input,output,stroke,speed].every(n=>n>0),label)
 // Calculate in SI from the slot labels, using output work to recover the input force.
 const left=input/1e4,right=output/1e4,distance=stroke/100
 const volume=distance*left,displacement=volume/right,time=distance/(speed/100)
 const p=load/right/1000,work=load*displacement,force=work/distance,power=work/time
 const h=displacement*100,V=volume*1e6
 const {readings,detail}=lab.solve(values)
 assert.deepEqual(readings,[
  ['液体压强',round(p)+' kPa'],['下压力',round(force)+' N'],
  ['上升高度',round(h)+' cm'],['提升用时',round(time)+' s']
 ],label)
 for(const s of ['排液体积 '+round(V)+' cm³',round(h/time)+' cm/s','托力为 '+load+' N',
  '输入功 '+round(work)+' J','输出功 '+round(work)+' J','功率 '+round(power)+' W']){
  assert(detail.includes(s),label+' · '+s)
 }
 const {root,update,duration}=lab.create(values)
 try{
  near(duration*lab.clockScale,time,label)
  function y(name){
   const obj=root.getObjectByName(name)
   assert(obj,label+' · 找不到'+name)
   return obj.getWorldPosition(new Vector3()).y
  }
  function ruler(side,count){
   const zero=y(side+'刻0'),step=y(side+'刻1')-zero
   assert(side==='左'?step<0:step>0,label)
   for(let i=2;i<=count;i++)near(y(side+'刻'+i),zero+i*step,label)
   return ()=>(y(side+'针')-zero)/step
  }
  const readLeft=ruler('左',8),readRight=ruler('右',12)
  const at={}
  // The dual view holds a finished run at its endpoint. Also seek backwards.
  for(const t of [0,time/2,2,3,4,8,time,0]){
   update(Math.min(duration,t/lab.clockScale))
   const x=readLeft(),z=readRight()
   near(x,Math.min(t*speed,stroke),label+' 左针 @ '+t)
   near(z*output,x*input,label+' 两缸体积 @ '+t)
   at[t]={x,z}
   frames++
  }
  near(at[time].z,h,label)
  return {input,output,load,stroke,speed,p,force,time,work,power,at,...at[time]}
 }finally{dispose(root)}
}

assert.equal(investigations.length,12)
for(const field of ['id','title','question']){
 assert.equal(new Set(investigations.map(x=>x[field])).size,12,field)
}
for(const task of investigations){
 const {id,a,b,source}=task
 assert.match(id,/^m-hydraulic-[a-z]+$/)
 const key=id.slice('m-hydraulic-'.length)
 assert(Object.hasOwn(variable,key),id)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(task[field].trim(),id)
 assert(source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[variable[key]],id)
 results[key]=[measure(key+' A',a),measure(key+' B',b)]
 tasks[key]=task
}
assert.equal(setups.size,24)

// Compare every number in each answer to readings or calculations from them.
function answer(key,...values){
 assert.deepEqual(numbers(tasks[key].expected),values.map(n=>round(n)),key)
}
{
 const [a,b]=results.arrival
 near(a.at[2].x,b.at[2].x,'同步下压')
 near(a.at[3].z,6,'A 到目标')
 near(b.at[2].z,6,'B 到目标')
 near(a.time,b.time,'整程时间')
 answer('arrival',2,a.at[2].x,a.at[2].z,b.at[2].z,3,a.time,a.z,b.z)
}
{
 const [a,b]=results.increment
 const df=b.force-a.force,dg=b.load-a.load
 near(df/a.input,dg/a.output,'两端压强增量')
 near(10*df/a.input,b.p-a.p,'压强增量换算')
 answer('increment',a.force,b.force,df,dg,dg/df,df/a.input,a.p,b.p,b.p-a.p)
}
{
 const [a,b]=results.gauge
 near(a.force,0,'空载')
 near(a.z,b.z,'空载也能排液')
 answer('gauge',a.p,100+a.p,b.p,100+b.p,a.z)
}
const outputs=lab.slots[1].options.slice(1).map(parseFloat)
{
 const [a,b]=results.range
 const minimum=a.load/(200/10),fit=outputs.filter(n=>n>=minimum)
 assert(a.p>200&&b.p<=200)
 assert.equal(Math.min(...fit),b.output)
 answer('range',a.p,b.p,minimum,b.output)
}
{
 const [a,b]=results.balance
 near(a.at[2].z,b.at[2].z,'相同起步')
 near(a.at[8].z,a.z,'短行程停在终点')
 const dx=b.x-a.x,dv=dx*a.input,received=(b.z-a.z)*a.output
 near(dv,received,'额外排液体积')
 const short=b.z-1
 answer('balance',dx,dv,a.z,b.z,received,short,dv-(short-a.z)*a.output)
}
{
 const [a,b]=results.identify
 const volume=a.x*a.input
 near(volume,b.x*b.input,'输入体积相等')
 for(const s of [a,b]){
  near(volume/s.z,s.output,'位移反推输出面积')
  near(10*s.load/s.p,s.output,'表压反推输出面积')
 }
 answer('identify',a.x,volume,a.z,volume/a.z,a.p,b.z,volume/b.z,b.p)
}
{
 const [a,b]=results.rate
 const first=s=>s.at[2].x*s.input,total=s=>s.at[8].z*s.output
 near(b.at[2].z,b.at[8].z,'快档停在终点')
 near(a.at[8].z,b.at[8].z,'终点等高')
 answer('rate',2,first(a),first(b),first(a)/2,first(b)/2,8,a.at[8].z,total(a),
  1,first(b)/first(a),1,total(b)/total(a))
}
{
 const [a,b]=results.rounding
 const n=b.x/a.x,short=Math.round(a.z),long=Math.round(b.z)
 near(n,3,'行程倍数')
 near(long/n,a.z,'先合并再平均')
 assert(Math.abs(short-a.z)>Math.abs(long/n-a.z))
 answer('rounding',short,long,long/n,n*short,b.z-n*short)
}
{
 const [a,b]=results.energy
 for(const t of [2,4])near(a.at[t].z,b.at[t].z,'两组等高 @ '+t)
 const increase=(b.force-a.force)*a.x/100
 near(increase,b.work-a.work,'输入功的增加量')
 near(increase,(b.load-a.load)*a.z/100,'重力势能增加量之差')
 answer('energy',2,a.at[2].z,4,a.at[4].z,a.work,b.work,a.force,b.force,increase)
}
{
 const [a,b]=results.power
 const cap=3,minTime=a.work/cap
 near(a.work,b.work,'两档总功')
 near(a.time,2*b.time,'时间减半')
 assert(b.time<minTime&&minTime<=a.time)
 near(minTime,1.92,'最短用时')
 answer('power',a.force,a.x,a.work,a.time,a.power,b.time,b.power,b.power-cap)
}
{
 const [a,b]=results.checkpoint
 const xA=a.at[8].x,xB=b.at[4].x
 near(a.at[8].z,4,'A 举到第四格')
 near(b.at[4].z,4,'B 举到第四格')
 const work=a.force*xA/100
 near(work,b.force*xB/100,'举到同一高度的输入功')
 near(work,a.load*4/100,'同一高度的有用功')
 answer('checkpoint',a.force,xA,b.force,xB,work,b.work,b.work-work)
}
{
 const [a,b]=results.choice
 // Use the specified stroke for this exact boundary. World-coordinate
 // subtraction can put the 4 cm pointer a few ulps below its mark.
 near(b.z,4,'B 恰好达到目标')
 const choices=outputs.map(output=>({
  output,force:a.load*a.input/output,rise:a.stroke*a.input/output
 }))
 const feasible=choices.filter(s=>s.force<=50&&s.rise>=4)
 assert.deepEqual(feasible.map(s=>s.output),[b.output])
 assert(a.force>50&&a.z>=4)
 near(choices.find(s=>s.output===4).force,96,'等面积选项的力')
 assert.equal(round(choices.find(s=>s.output===12).rise,2),2.67)
 answer('choice',a.output,a.force,a.z,b.output,b.force,b.z)
}
console.log('液压升降台通过 · 12 项单变量探究 · 24 组面板与答案复算 · '+frames+' 次双尺读数核验')
