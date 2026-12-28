import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {activities} from '../src/activities.js'
import {lab} from '../src/free/reflectionbench.js'
import {investigations} from '../src/free/reflectionbench-lessons.js'
import {dispose} from '../src/primitives.js'

const variables={
 turn:2,source:1,return:2,course:1,baseline:1,bisect:2,side:1,dark:0,
 adjust:3,width:4,overlap:3,detent:2,wobble:2,progress:1,flat:1,arc:4
}
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-6,label+' · '+a+' ≠ '+b)
const rad=Math.PI/180
const angle=v=>Math.atan2(v.x,v.y)/rad
const round=n=>Number(n.toFixed(2))
const bearing=s=>Number(s.replace('左偏 ','-').replace('右偏 ','').replace('°',''))
const direction=n=>(n<0?'左偏 ':n>0?'右偏 ':'')+Math.abs(n)+'°'
const signed=n=>(n>0?'+':'')+n+'°'
const setups=new Set(),tasks={},results={}
let checks=0

function measure(label,values){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 setups.add(values.join())
 const [s,m,t,h]=values.slice(1).map((n,i)=>bearing(lab.slots[i+1].options[n]))
 const {readings,headline,detail}=lab.solve(values)
 const {root,duration,update}=lab.create(values)
 try{
  function position(name){
   const obj=root.getObjectByName(name)
   assert(obj,label+' · 找不到'+name)
   return obj.getWorldPosition(new Vector3())
  }
  const center=position('入射点')
  const ray=name=>position(name).sub(center)
  const src=ray('光源点'),normal=ray('法线端').normalize(),target=ray('靶心')
  const left=t-h,right=t+h
  for(const [name,expected] of [['光源点',s],['法线端',m],['靶心',t],['靶左边',left],['靶右边',right]]){
   near(angle(ray(name)),expected,label+' · '+name)
  }
  near(src.length()/target.length(),2/3,label+' · 两段长度比')
  if(!values[0]){
   assert.equal(duration,0,label)
   assert.equal(headline,'光源已关',label)
   assert(readings.length===4&&readings.every(([,v])=>v==='—'),label)
   for(const name of ['光点','落点','反射光','入射光'])assert(!root.getObjectByName(name),label)
   return {s,m,t,h,headline}
  }
  // Infer the ray by reflecting the incoming vector about the actual
  // mirror normal. This avoids using the scalar rotation formula in solve.
  const incoming=src.clone().normalize().negate()
  const reflected=incoming.clone().reflect(normal)
  const end=ray('落点')
  near(end.distanceTo(reflected.clone().multiplyScalar(target.length())),0,label+' · 落点')
  const i=Math.round(src.angleTo(normal)/rad),b=Math.round(angle(reflected))
  const bend=Math.round(incoming.angleTo(end)/rad),open=Math.round(src.angleTo(end)/rad)
  const error=b-t
  near(angle(ray('角刻'+(-i))),s,label+' · 入射刻度')
  near(angle(ray('角刻'+i)),b,label+' · 反射刻度')
  near(angle(ray('方位刻'+b)),b,label+' · 方位刻度')
  near(open,2*i,label+' · 夹角')
  near(open+bend,180,label+' · 转向')
  assert.deepEqual(readings,[
   ['入射角',i+'°'],['反射角',i+'°'],['反射方位',b?direction(b):'竖直向上'],['偏离靶心',direction(error)]
  ],label)
  assert.equal(headline,b===t?'正中靶心':b===left||b===right?'命中靶边':
   b>left&&b<right?'命中靶面':'没有命中',label)
  assert(detail.includes(signed(left)+' 到 '+signed(right)),label)
  assert(detail.includes(i?'夹角为 '+open+'°':'沿原路返回'),label)
  assert(duration>0&&!lab.clockScale,label)
  const at={}
  for(const p of [0,20,40,70,80,100,40,0]){
   update(duration*p/100)
   const spot=ray('光点')
   const expected=p<=40?src.clone().multiplyScalar((40-p)/40):end.clone().multiplyScalar((p-40)/60)
   near(spot.distanceTo(expected),0,label+' · 进度 '+p+'%')
   at[p]=spot
   checks++
  }
  return {s,m,t,h,left,right,i,b,bend,open,error,headline,at,src,end}
 }finally{dispose(root)}
}

const normalize=s=>s.normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
assert.equal(investigations.length,16)
for(const field of ['id','title','question']){
 const known=new Set(activities.filter(x=>x.id.startsWith('m-')).map(x=>normalize(x[field])))
 for(const task of investigations){
  const k=normalize(task[field])
  assert(k&&!known.has(k),task.id+' · '+field+' 重复')
  known.add(k)
 }
}
for(const task of investigations){
 const {id,a,b,source}=task
 assert.match(id,/^m-reflectionbench-[a-z]+$/)
 const key=id.slice('m-reflectionbench-'.length)
 assert(Object.hasOwn(variables,key),id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[variables[key]],id)
 for(const field of ['observe','expected','explain','limit'])assert(task[field].trim(),id)
 assert(source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 tasks[key]=task
 results[key]=[measure(key+' A',a),measure(key+' B',b)]
}
assert.equal(setups.size,32)

function answer(key,...values){
 const printed=tasks[key].expected.match(/−?\d+(?:\.\d+)?/g).map(n=>Number(n.replace('−','-')))
 assert.deepEqual(printed,values.map(round),key)
}
{
 const [a,b]=results.turn
 assert.equal(b.b-a.b,2*(b.m-a.m))
 assert.equal(a.headline,'正中靶心')
 assert.equal(b.headline,'没有命中')
 answer('turn',b.m-a.m,a.i,b.i,a.b,b.b,b.b-a.b,(b.b-a.b)/5)
}
{
 const [a,b]=results.source
 assert.equal(a.s-b.s,b.b-a.b)
 answer('source',a.s-b.s,a.m,a.i,b.i,a.b,b.b,b.b-a.b)
}
{
 const [a,b]=results.return
 near(a.at[80].distanceTo(a.src),0,'原路返回')
 assert(b.at[80].distanceTo(b.src)>0&&b.b===0)
 answer('return',a.i,80,-a.b,b.i,b.b)
}
answer('course',...results.course.flatMap(s=>[s.i,s.open,s.bend]))
{
 const [a,b]=results.baseline
 assert.equal(90-b.i,b.i)
 answer('baseline',90-a.i,a.i,90-2*a.i,b.i,(90-b.i)+b.i)
}
answer('bisect',...results.bisect.flatMap(s=>{
 const midpoint=(s.s+s.b)/2
 assert.equal(midpoint,s.m)
 return [s.open,s.open/2,Math.abs(midpoint),midpoint]
}))
answer('side',...results.side.flatMap(s=>{
 assert(s.s<s.m&&s.m<s.b)
 return [-s.s,-s.m,Math.abs(s.b),s.i]
}))
{
 const [a,b]=results.dark
 assert.equal(a.headline,'光源已关')
 assert.equal(b.headline,'正中靶心')
 answer('dark',b.i,b.b,b.error)
}

// Try each available detent to check claims about attainable positions.
function scan(values,slot,predicate){
 return lab.slots[slot].options.flatMap((option,index)=>{
  const v=values.slice()
  v[slot]=index
  return predicate(lab.solve(v).headline)?[bearing(option)]:[]
 })
}
const hit=s=>s!=='没有命中'&&s!=='光源已关'
const bullseye=s=>s==='正中靶心'
{
 const [a,b]=results.adjust
 assert.equal(a.b,b.b)
 assert.equal(a.error,-b.error)
 const fixes=[a,b].flatMap((s,j)=>{
  const correction=-s.error/2
  const setting=s.m+correction
  assert.deepEqual(scan(j?tasks.adjust.b:tasks.adjust.a,2,bullseye),[setting])
  return [s.error,Math.abs(correction),setting]
 })
 answer('adjust',a.b,...fixes)
}
{
 const [a,b]=results.width
 assert.equal(a.error,b.error)
 assert(!hit(a.headline)&&hit(b.headline))
 const min=Math.min(...scan(tasks.width.a,4,hit))
 assert.equal(min,Math.abs(a.error))
 answer('width',a.b,a.error,a.left,a.right,a.b-a.right,b.left,b.right,b.right-b.b,min)
}
{
 const [a,b]=results.overlap
 const left=Math.max(a.left,b.left),right=Math.min(a.right,b.right)
 const first=scan(tasks.overlap.a,1,hit),second=scan(tasks.overlap.b,1,hit)
 const valid=first.filter(n=>second.includes(n)).map(Math.abs)
 assert.deepEqual(valid,[left,(left+right)/2,right])
 assert(hit(a.headline)&&hit(b.headline))
 answer('overlap',a.left,a.right,b.left,b.right,a.b,left,right,...valid)
}
{
 const [a,b]=results.detent
 assert.equal(a.b,a.left)
 assert.equal(b.b,b.right)
 assert.deepEqual(scan(tasks.detent.a,2,bullseye),[])
 const ideal=(a.t+a.s)/2
 assert(a.m<ideal&&ideal<b.m)
 answer('detent',a.b,b.b,Math.abs(a.error),ideal)
}
{
 const [a,b]=results.wobble
 assert(hit(a.headline)&&!hit(b.headline))
 const max=a.h/(a.error/a.m)
 const available=scan(tasks.wobble.a,2,hit)
 const turns=lab.slots[2].options.map(bearing)
 assert.deepEqual(available,turns.filter(n=>Math.abs(n)<=max))
 answer('wobble',a.b,a.error,a.right-a.b,b.b,b.error,b.b-b.right,max,Math.max(...available))
}
{
 const [a,b]=results.progress
 const total=s=>s.src.length()+s.end.length()
 near(total(a),total(b),'折线总长相同')
 assert(Math.abs(a.src.distanceTo(a.end)-b.src.distanceTo(b.end))>1e-6)
 const points=s=>[s.src.length()/2,s.src.length(),s.src.length()+s.end.length()/2,total(s)]
  .map(d=>100*d/total(s))
 points(a).forEach((p,i)=>near(p,points(b)[i],'两组白点进度相同'))
 answer('progress',a.i,b.i,...points(a))
}
{
 const [a,b]=results.flat
 const ruler=s=>6*s.end.x/s.end.y
 near(ruler(a),6/Math.sqrt(3),'短边')
 near(ruler(b),6*Math.sqrt(3),'长边')
 answer('flat',a.b,ruler(a),b.b,ruler(b),b.b/a.b,ruler(b)/ruler(a))
}
{
 const [a,b]=results.arc
 assert(bullseye(a.headline)&&bullseye(b.headline))
 const span=s=>s.right-s.left
 const length=s=>18*span(s)*rad
 near(length(b),3*length(a),'纸条长度比')
 answer('arc',a.b,a.left,a.right,span(a),length(a),b.left,b.right,span(b),b.right-90,length(b))
}
console.log('平面镜反射台通过 · 16 项单变量探究 · 32 组装配与答案复算 · '+checks+' 次光点位置核验')
