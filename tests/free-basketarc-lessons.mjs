import assert from 'node:assert/strict'
import {Matrix4} from 'three'
import {lab} from '../src/free/basketarc.js'
import {investigations} from '../src/free/basketarc-lessons.js'
import {tour} from '../src/free/tours/basketarc.js'
import {dispose} from '../src/primitives.js'

const g=9.8,r=.12,opening=.225,tol=opening-r,degree=Math.PI/180
const near=(a,b,label,epsilon=1e-8)=>assert.ok(Math.abs(a-b)<epsilon,label+' · '+a+' ≠ '+b)
const unique=items=>assert.equal(new Set(items).size,items.length)
const changes=(a,b)=>a.flatMap((v,i)=>v!==b[i]?[i]:[])
const changedSlots={
 overshoot:0,tangent:4,upward:3,negative:2,energy:1,impulse:4,recover:1,gravity:2,
 twoangles:1,minimum:0,speedband:0,rounding:1,lip:1,side:1,moving:3,camera:1,
 floor:1,ceiling:1,progress:1,aim:1
}
let frames=0,claims=0

// Start from the visible captions and the vertex of the trajectory. No use
// of the apparatus solver's discriminant, times or success flags as inputs.
function check(values,label){
 assert.equal(values.length,lab.slots.length,label)
 const [v,angle,h,d,H]=values.map((k,i)=>{
  assert.ok(Number.isInteger(k)&&k>=0&&k<lab.slots[i].options.length,label)
  return parseFloat(lab.slots[i].options[k])
 })
 assert.ok([v,angle,h,d,H].every(n=>n>0&&Number.isFinite(n)),label)
 const u=v*Math.cos(angle*degree),w=v*Math.sin(angle*degree)
 const T=w/g,Y=h+w*T/2,fall=level=>Math.sqrt(2*(Y-level)/g)
 const L=T+fall(r),t=Y-H>1e-12?T+fall(H):null
 const up=t===null?null:2*T-t,x=t===null?null:u*t
 const e=x===null?null:Math.abs(x-d)<1e-12?0:x-d
 const hit=t!==null&&Math.abs(e)<=tol
 const height=time=>Y-g*(time-T)**2/2
 const show=(n,unit='m')=>n===null?'—':n.toFixed(3)+' '+unit
 const signed=e===null?'—':(e<0?'−':e>0?'+':'')+Math.abs(e).toFixed(5)+' m'
 const expected=[['最高点高度',show(Y)],['下降穿越时刻',show(t,'s')],['穿越横距',show(x)],['水平偏差',signed]]
 const {readings,headline,detail}=lab.solve(values)
 assert.deepEqual(readings,expected,label)
 assert.equal(headline,t===null?(Y<H-1e-12?'未达到篮心高度':'最高点与篮心等高，未下降穿越'):
  hit?e===0?'命中 · 正中篮心':'命中 · 在容差内':e<0?'未命中 · 偏短':'未命中 · 偏远',label)
 for(const n of [u,w,T,L])assert.ok(detail.includes(n.toFixed(3)+' '),label)
 if(t!==null){
  assert.ok(t>T&&t<L,label)
  near(height(t),H,label)
 }
 const result={values,label,v,angle,h,d,H,u,w,T,Y,L,t,up,x,e,hit,height,fall,readings}
 inspect(result)
 return result
}

function inspect({values,label,u,w,h,T,Y,L,t,x,H,height}){
 const {root,duration,update}=lab.create(values)
 try{
  assert.ok(Number.isFinite(duration)&&duration>0,label)
  const find=name=>root.getObjectByName(name)
  const ball=find('篮球'),clock=find('飞行计时表'),dots=find('等时白点')
  const top=find('最高点'),pass=find('下降穿越点')
  assert.ok(ball&&clock&&dots&&top,label)
  assert.equal(Boolean(pass),t!==null,label)
  update(0)
  const origin=ball.position.clone(),unit=(top.position.x-origin.x)/(u*T)
  assert.ok(unit>0,label)
  near((top.position.y-origin.y)/unit,Y-h,label)
  if(pass){
   near((pass.position.x-origin.x)/unit,x,label)
   near((pass.position.y-origin.y)/unit,H-h,label)
  }
  const matrix=new Matrix4()
  for(const moment of [0,T,L,.43*L,...(pass?[t,t-.001]:[]),T-.001,L,0]){
   update(duration*moment/L)
   const s=ball.userData.state
   near(s.t,moment,label)
   near(s.x,u*moment,label)
   near(s.y,height(moment),label)
   near(s.vx,u,label)
   near(s.vy,w-g*moment,label)
   near((ball.position.x-origin.x)/unit,s.x,label)
   near((ball.position.y-origin.y)/unit,s.y-h,label)
   assert.equal(clock.userData.ticks,Math.round(100*moment),label)
   assert.equal(top.visible,moment>=T,label)
   if(pass)assert.equal(pass.visible,moment>=t,label)
   assert.equal(dots.count,1+Math.floor(moment*10+1e-10),label)
   for(let i=0;i<dots.count;i++){
    dots.getMatrixAt(i,matrix)
    near((matrix.elements[12]-origin.x)/unit,u*i/10,label,1e-6)
    near((matrix.elements[13]-origin.y)/unit,height(i/10)-h,label,1e-6)
   }
   frames++
  }
 }finally{dispose(root)}
}

function reference(source){
 assert.equal(source.length,2)
 assert.ok(source[0].length>8)
 assert.equal(new URL(source[1]).protocol,'https:')
}

// Check every number actually printed in the answer, including its sign
// and the last displayed digit. Keep nominal precision in the prose.
function numbers(label,prose,values){
 const tokens=prose.match(/[＋−+-]?\d+(?:\.\d+)?/g)??[]
 assert.equal(tokens.length,values.length,label)
 tokens.forEach((token,i)=>{
  const n=token.replace('−','-').replace('＋','+')
  const decimals=n.split('.')[1]?.length??0
  assert.equal(Number(n),Number(values[i].toFixed(decimals)),label+' · '+token)
  claims++
 })
}

const pairs={}
assert.equal(investigations.length,20)
assert.deepEqual(investigations[0].a,lab.presets[0].values)
assert.deepEqual(investigations[0].b,lab.presets[1].values)
unique(investigations.flatMap(({a,b})=>[a.join(),b.join()]))
unique(investigations.map(({a,b})=>[a.join(),b.join()].sort().join('|')))
for(const field of ['id','title','question','observe','explain','expected','limit']){
 unique(investigations.map(item=>{
  assert.ok(item[field].trim().length>=6,item.id)
  return item[field].normalize('NFKC').replace(/\d+(?:\.\d+)?/g,'_').replace(/[\s\p{P}]/gu,'')
 }))
}
for(const item of investigations){
 const {id,a,b,expected,source}=item
 assert.match(id,/^h-basketarc-[a-z]+$/)
 const key=id.slice('h-basketarc-'.length)
 assert.deepEqual(changes(a,b),[changedSlots[key]],id)
 reference(source)
 const A=check(a,id+' A'),B=check(b,id+' B')
 assert.notDeepEqual(A.readings,B.readings,id)
 pairs[key]={A,B,answer:(...values)=>numbers(id,expected,values)}
}

{
 const {A,B,answer}=pairs.overshoot
 near(A.e,0,A.label)
 const estimate=B.u*A.t
 answer(A.Y,A.t,A.x,estimate,B.Y,B.t,B.x,B.e,B.u*(B.t-A.t))
 near(estimate-A.x,.25,A.label)
}
{
 const {A,B,answer}=pairs.tangent
 near(A.Y,A.H,A.label)
 near(A.u*A.T,A.d,A.label)
 assert.equal(A.t,null)
 answer(A.Y,B.Y-B.H,B.t,B.x,B.e)
}
{
 const {A,B,answer}=pairs.upward
 assert.ok(A.up>0&&Math.abs(A.u*A.up-A.d)<tol&&!A.hit)
 assert.equal(B.e,0)
 answer(A.T,A.t,A.x,A.up,A.u*A.up,A.u*A.up-A.d,A.e)
}
{
 const {A,B,answer}=pairs.negative
 assert.ok(A.up>0&&B.up<0)
 for(const p of [A,B])near(p.up*p.t,2*(p.H-p.h)/g,p.label)
 answer(A.Y,A.up,A.t,B.Y,B.up,B.t,A.x,B.x)
}
{
 const {A,B,answer}=pairs.energy
 const downward=p=>g*p.t-p.w,speed=p=>Math.hypot(p.u,downward(p))
 assert.ok(A.hit&&B.hit&&downward(A)<downward(B))
 near(speed(A),speed(B),A.label)
 near(speed(A)**2,31.1,A.label)
 answer(A.t,A.u,downward(A),B.t,B.u,downward(B),speed(A))
}
{
 const {A,B,answer}=pairs.impulse
 const momentum=p=>.60*(g*p.t-p.w)
 near(A.Y,B.Y,A.label)
 assert.ok(momentum(A)>momentum(B))
 answer(A.Y,A.T,A.t,A.t-A.T,momentum(A),B.t,B.t-B.T,momentum(B))
}
// These two exercises deliberately start with the rounded screen values.
const screen=p=>[p.Y,p.t,p.x].map(n=>Number(n.toFixed(3)))
{
 const {A,B,answer}=pairs.recover
 function recover(p){
  const [Y,t,x]=screen(p),u=x/t,w=Math.sqrt(2*g*(Y-p.h))
  const a=Math.atan2(w,u)/degree
  near(a,p.angle,p.label,.03)
  near(Math.hypot(u,w),p.v,p.label,.01)
  return [Y,t,x,u,w,a]
 }
 answer(...recover(A),...recover(B),A.angle,B.angle)
}
{
 const {A,B,answer}=pairs.gravity
 function estimate(p){
  const [Y,t]=screen(p),value=2*((Math.sqrt(Y-p.h)+Math.sqrt(Y-p.H))/t)**2
  near(value,g,p.label,.02)
  return [Y,t,value]
 }
 answer(...estimate(A),...estimate(B),B.h-A.h)
}
{
 const {A,B,answer}=pairs.twoangles
 const k=g*A.d**2/(2*A.v**2),q=A.H-A.h+k,delta=Math.sqrt(A.d**2-4*k*q)
 const angles=[-1,1].map(sign=>Math.atan((A.d+sign*delta)/(2*k)))
 for(const angle of angles){
  const t=A.d/(A.v*Math.cos(angle)),w=A.v*Math.sin(angle)
  assert.ok(g*t>w)
  near(A.h+w*t-g*t*t/2,A.H,A.label)
 }
 assert.ok(A.e===0&&B.hit&&B.e>0)
 answer(A.Y,A.t,B.Y,B.t,B.e,...angles.map(a=>a/degree))
}
{
 const {A,B,answer}=pairs.minimum
 const min=x=>{
  const y=A.H-A.h,t=Math.sqrt(2*Math.hypot(x,y)/g)
  assert.ok(y/t-g*t/2<0)
  return Math.hypot(x/t,y/t+g*t/2)
 }
 assert.ok(A.v<min(A.d-tol)&&B.hit)
 answer(A.x,-A.e,A.d-tol,min(A.d-tol),A.v,A.d,min(A.d),B.x,B.e)
}
{
 const {A,B,answer}=pairs.speedband
 const at=x=>{
  const t=Math.sqrt(2*(x-A.H+A.h)/g),u=x/t
  assert.ok(u<g*t)
  return Math.SQRT2*u
 }
 const lo=at(A.d-tol),hi=at(A.d+tol)
 assert.ok(A.v<lo&&lo<hi&&hi<B.v)
 for(const option of lab.slots[0].options)assert.ok(!(parseFloat(option)>=lo&&parseFloat(option)<=hi))
 answer(-A.e,B.e,lo,hi,hi-lo)
}
{
 const {A,B,answer}=pairs.rounding
 const middle=p=>screen(p)[2]-p.d
 assert.ok(!A.hit&&Math.abs(middle(A)-tol)<.0005)
 assert.ok(B.hit&&Math.abs(middle(B))+.0005<tol)
 answer(A.x,middle(A),A.e,A.e-tol,B.x,B.e)
}
{
 const {A,B,answer}=pairs.lip
 const time=p=>(p.d-opening)/p.u,above=p=>p.height(time(p))-p.H
 assert.ok(A.hit&&B.hit&&above(A)>0&&above(A)<r&&above(B)>r)
 answer(A.e,B.e,time(A),time(B),above(A),r-above(A),above(B),above(B)-r)
}
{
 const {A,B,answer}=pairs.side
 const distance=p=>Math.hypot(p.e,.06),cm=p=>100*Math.sqrt(tol**2-p.e**2)
 assert.ok(A.hit&&B.hit&&distance(A)<tol&&distance(B)>tol)
 answer(A.e,B.e,distance(A),distance(B),tol,cm(A),cm(B))
}
{
 const {A,B,answer}=pairs.moving
 const difference=p=>p.x-(p.d+.4*p.t)
 assert.ok(!A.hit&&B.hit&&Math.abs(difference(A))<tol&&difference(B)<-tol)
 answer(A.t,A.x,A.e,-B.e,.4*A.t,-difference(A),-difference(B))
}
{
 const {A,B,answer}=pairs.camera
 const frame=p=>Math.round(p.t*25),estimate=p=>p.u*frame(p)/25-p.d
 assert.ok(A.hit&&B.hit&&estimate(A)<-tol)
 near(estimate(B),0,B.label)
 for(const p of [A,B]){
  assert.equal(Math.round(screen(p)[1]*25),frame(p))
  assert.ok(Math.abs(estimate(p)-p.e)<=p.u/50)
 }
 answer(A.t,A.e,frame(A),frame(A)/25,estimate(A),B.t,B.e,frame(B),frame(B)/25)
}
{
 const {A,B,answer}=pairs.floor
 const floor=p=>p.u*p.L,point=p=>p.u*(p.T+p.fall(0))
 assert.ok(point(A)-floor(A)>point(B)-floor(B))
 answer(A.x,B.x,floor(A),floor(B),A.L,B.L,point(A),point(B),point(A)-floor(A),point(B)-floor(B))
}
{
 const {A,B,answer}=pairs.ceiling
 const ceiling=5.25,t=B.T-B.fall(ceiling-r)
 near(B.height(t)+r,ceiling,B.label)
 assert.ok(A.hit&&B.hit&&A.Y+r<ceiling&&B.Y<ceiling&&B.Y+r>ceiling&&t<B.T)
 answer(A.Y,A.Y+r,B.Y,B.Y+r,B.Y+r-ceiling,t,t*B.u)
}
{
 const {A,B,answer}=pairs.progress
 const pct=p=>100*p.T/p.L,velocity=p=>p.w-.43*g*p.L
 near(velocity(A),-.17,A.label,.005)
 near(velocity(B),.12,B.label,.005)
 answer(A.T,A.L,pct(A),B.T,B.L,pct(B),43,.43*A.L,.43*B.L)
}
{
 const {A,B,answer}=pairs.aim
 const rise=p=>p.d*p.w/p.u,drop=p=>g*(p.d/p.u)**2/2,short=p=>p.H-p.height(p.d/p.u)
 assert.ok(A.t===null&&B.hit)
 near(Math.atan2(A.H-A.h,A.d)/degree,33,A.label,.05)
 answer(rise(A),drop(A),short(A),A.Y,rise(B),drop(B),short(B),B.x,-B.e)
}

reference(tour.source)
assert.ok(tour.title.length>=4&&tour.title.length<=12)
assert.ok(tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
unique(tour.steps.map(([name])=>name))
unique(tour.steps.map(([,values])=>values.join()))
const results=tour.steps.map(([name,values,i,question,explain,quiz],step)=>{
 assert.ok(name.length>=2&&name.length<=4,name)
 assert.ok(question.length>=12&&question.length<=45,name)
 assert.ok(explain.length>=50&&explain.length<=100,name)
 if(step)assert.deepEqual(changes(tour.steps[step-1][1],values),[[3],[0],[1],[1],[1]][step-1])
 const result=check(values,name)
 const [caption,reading]=result.readings[i]
 assert.notEqual(reading,'—',caption)
 assert.ok(explain.includes(reading.replace('+','＋')),name)
 if(step===1||step===4){
  assert.ok(quiz[0]!==quiz[1]&&quiz.slice(0,2).every(option=>option.length>0&&option.length<=15))
  assert.ok([0,1].includes(quiz[2]))
 }else assert.equal(quiz,undefined)
 return result
})
const [a,b,c,d,e,f]=results
assert.ok(a.e===0&&b.e<0&&c.e>tol&&d.x>c.x&&e.hit&&f.e < -tol)
assert.ok(d.u<c.u&&d.t>c.t&&f.Y>e.Y)
near(a.t,b.t,b.label)
const first=tour.steps[1][5],second=tour.steps[4][5]
assert.equal(first[first[2]],'时刻不变')
assert.equal(second[second[2]],'可以命中')
assert.notEqual(first[2],second[2])
const stepNumbers=[
 [a.H,a.x],[b.H,b.t,b.x,b.e],[c.u,c.t-b.t,c.t,c.x,c.e],
 [d.u,d.t,d.x,c.angle],[e.u*screen(e)[1],e.e,tol],[f.Y,f.t,f.u,f.x,e.angle]
]
tour.steps.forEach(([name,,,,prose],step)=>numbers(name,prose,stepNumbers[step]))
numbers(e.label,tour.steps[4][3],[e.angle,e.u,e.t])
assert.ok(Math.abs(screen(e)[1]*e.u-e.d)<tol)
console.log('篮球抛射台已核对 20 项探究、40 组条件、6 步讲解、2 道预测题、'+claims+' 处数值和 '+frames+' 帧动画')
