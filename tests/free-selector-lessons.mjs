import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {lab,trace} from '../src/free/selector.js'
import {investigations} from '../src/free/selector-lessons.js'
import {dispose} from '../src/primitives.js'

const variable={balance:1,mirror:0,bracket:2,aperture:4,parabola:1,impact:1,radius:3,energy:3,asymmetry:1,approximation:1,drift:3,cusp:1}
const seen=new Set(),results={}
const round=(n,d=3)=>Number(n.toFixed(d))
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' · '+a+' ≠ '+b)
let frames=0

// Integrate drift-frame velocities with Simpson's rule in mm and μs.
// Stop at the first contact independently of the scene's analytic endpoint.
function flight(values,label){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 seen.add(values.join())
 const [source,...options]=values.map((n,i)=>lab.slots[i].options[n])
 const [v,E,B,h]=options.map(parseFloat)
 const q={'正电荷':1,'负电荷':-1}[source]
 assert(q,label)
 const w=q*B/10,d=B?E/B:0
 const velocity=t=>B?[d+(v-d)*Math.cos(w*t),(v-d)*Math.sin(w*t)]:[v,-q*E*t/10]
 function advance(p,time){
  const [vx,vy]=velocity(time),[mx,my]=velocity((time+p.time)/2)
  const k=(time-p.time)/6
  return {time,x:p.x+k*(p.vx+4*mx+vx),y:p.y+k*(p.vy+4*my+vy),vx,vy}
 }
 const step=.005,points=[{time:0,x:0,y:0,vx:v,vy:0}]
 const inside=p=>p.x<120&&Math.abs(p.y)<30
 while(inside(points.at(-1))){
  assert(points.length*step<=20,label+' · 未到边界')
  points.push(advance(points.at(-1),points.length*step))
 }
 let end=points.pop(),lo=points.at(-1)
 for(let i=0;i<32;i++){
  const mid=advance(lo,(lo.time+end.time)/2)
  if(inside(mid))lo=mid
  else end=mid
 }
 const at=t=>advance(points[Math.min(points.length-1,Math.floor(t/step))],t)
 const outcome=end.y>=30?'upper':end.y<=-30?'lower':Math.abs(end.y)<h?'pass':'screen'
 return {values,q,v,E,B,h,d,w,at,outcome,...end}
}

function check(s,label,span){
 const {values,v,E,B,d,outcome,x,y,time}=s
 const {readings,headline}=lab.solve(values)
 assert.deepEqual(readings,[
  ['直行速率',E&&B?round(d)+' km/s':'—'],['终点横坐标',round(x)+' mm'],
  ['终点偏移',round(y)+' mm'],['飞行用时',round(time)+' μs']
 ],label)
 assert.match(headline,{pass:/穿窗/,upper:/上极板/,lower:/下极板/,screen:/挡板/}[outcome],label)
 assert.equal(trace(values).outcome,outcome,label)
 near(trace(values).time,time,label)
 const {root,update,duration}=lab.create(values)
 const pos=name=>root.getObjectByName(name).getWorldPosition(new Vector3())
 try{
  near(duration,2*time,label)
  const zero=pos('纵刻0').y,mm=(pos('纵刻30').y-zero)/30,exit=pos('出射窗').x
  // Match the shared A/B timeline, including the shorter run's frozen end
  // and a reverse seek to the midpoint.
  for(const f of [0,.26,.5,.87,1,.5,0]){
   const t=Math.min(time,f*span),p=s.at(t),actual=trace(values,t/time)
   for(const key of ['x','y','vx','vy'])near(p[key],actual[key],label+' · '+key)
   update(Math.min(duration,2*f*span))
   const point=pos('粒子')
   near(120+(point.x-exit)/mm,p.x,label+' · x')
   near((point.y-zero)/mm,p.y,label+' · y')
   near((pos('偏移指针').y-zero)/mm,p.y,label+' · 指针')
   near(p.vx**2+p.vy**2,v**2-.2*s.q*E*p.y,label+' · 动能')
   frames++
  }
 }finally{dispose(root)}
}

assert.equal(investigations.length,12)
for(const field of ['id','title','question'])assert.equal(new Set(investigations.map(x=>x[field])).size,12,field)
for(const item of investigations){
 const {id,a,b,source}=item
 assert.match(id,/^u-selector-[a-z]+$/)
 const key=id.slice('u-selector-'.length)
 assert(Object.hasOwn(variable,key),id)
 assert.deepEqual(a.flatMap((n,i)=>n===b[i]?[]:[i]),[variable[key]],id)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(item[field].trim(),id)
 assert(source.length===2&&source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 const pair=[flight(a,id+' A'),flight(b,id+' B')]
 const span=Math.max(...pair.map(s=>s.time))
 pair.forEach((s,i)=>check(s,id+(i?' B':' A'),span))
 results[key]=pair
}
assert.equal(seen.size,24)

// Each numeric result in the learner's answer must agree with the simulated
// measurements or with the requested calculation on the rounded readings.
function answer(key,numbers){
 const item=investigations.find(task=>task.id==='u-selector-'+key)
 const printed=item.expected.replaceAll('−','-').replaceAll('×10⁸','e8').match(/-?\d+(?:\.\d+)?(?:e8)?/g).map(Number)
 assert.deepEqual(printed,numbers.map(n=>round(n)),key)
}
const {balance,mirror,bracket,aperture,parabola,impact,radius,energy,asymmetry,approximation,drift,cusp}=results
const [fast,center]=balance
assert.deepEqual(balance.map(s=>s.values),lab.presets.slice(0,2).map(p=>p.values))
assert(fast.outcome==='screen'&&center.outcome==='pass'&&fast.time<center.time)
near(center.v,center.d,'中线')
answer('balance',[fast.time,fast.y,center.time,center.y])
const [positive,negative]=mirror
near(positive.at(positive.time/2).x,negative.at(negative.time/2).x,'半程横坐标')
near(positive.time,negative.time,'撞板时间')
near(positive.x,negative.x,'撞板位置')
assert(positive.outcome==='lower'&&negative.outcome==='upper')
answer('mirror',[positive.y,negative.y,positive.time,positive.x])
const [up,down]=bracket
assert(up.at(.01).y>0&&down.at(.01).y<0)
const possible=lab.slots[3].options.map(parseFloat).filter(b=>up.E/up.v<b&&b<down.E/down.v)
assert.deepEqual(possible,[up.B])
near(up.E/up.v,10/3,'磁场下界')
answer('bracket',[up.y,down.y,10,3,down.E/down.v,...possible])
const [narrow,wide]=aperture
near(narrow.time,wide.time,'到窗时间')
near(narrow.y,wide.y,'偏移')
assert(narrow.outcome==='screen'&&wide.outcome==='pass')
answer('aperture',[narrow.time,narrow.y,narrow.y-narrow.h,wide.h-wide.y])
const [slowArc,fastArc]=parabola
assert(slowArc.outcome==='screen'&&fastArc.outcome==='pass')
near(fastArc.time/slowArc.time,2/3,'电场中的时间比')
near(fastArc.y/slowArc.y,4/9,'同一横坐标的偏移比')
answer('parabola',[slowArc.time,-slowArc.y,fastArc.time,-fastArc.y,fastArc.h,2,3,4,9])
const [left,right]=impact
near(left.time,right.time,'同步撞板')
near(left.at(left.time/2).y,right.at(right.time/2).y,'撞板前的高度')
assert(impact.every(s=>s.outcome==='upper'))
answer('impact',[left.time,left.y,2*left.y/left.time**2,left.x,right.x,left.at(left.time/2).y])
const circles=radius.map(s=>{
 const x=round(s.x),y=round(s.y),r=Math.round((x*x+y*y)/(2*y))
 const ratio=(s.v*1000)/(s.B*.001*r*.001)
 near(ratio,1e8,'圆弧反推荷质比')
 return [x,y,r]
})
assert(radius[0].outcome==='screen'&&radius[1].outcome==='upper')
answer('radius',[...circles.flat(),1e8])
answer('energy',energy.flatMap(s=>{
 const y=round(s.y),work=-s.E*y/1000,speed=Math.sqrt(s.v**2+200*work)
 assert.equal(round(speed,2),round(Math.hypot(s.vx,s.vy),2))
 return [y,round(Math.abs(work),2),round(speed,2)]
}))
const [late,early]=asymmetry
near(late.d-late.v,early.v-early.d,'等量速差')
near(late.at(early.time).y,-early.y,'同一时刻的上下偏移')
assert(late.time>early.time&&late.outcome==='screen'&&early.outcome==='pass')
answer('asymmetry',[late.time,late.y,early.time,early.y,round(Math.abs(late.y)-Math.abs(early.y),2)])
answer('approximation',approximation.flatMap(s=>{
 const t=round(s.time),y=round(s.y),a=s.q*(s.v*s.B-s.E)/10
 const predicted=a*t*t/2,error=(predicted-y)/y
 assert(error>0)
 return [a,t,round(predicted,2),y,Math.round(100*error)]
}))
const [short,long]=drift
const period=s=>2*Math.PI/Math.abs(s.w)
assert(period(short)>short.time&&period(long)<long.time)
near(long.at(period(long)).y,0,'首次回到中线')
near(long.at(period(long)).x,long.d*period(long),'漂移距离')
assert.equal(Math.round(100*period(long)/long.time),87)
answer('drift',[...drift.flatMap(s=>[period(s),round(s.d*period(s),2)]),long.y])
const [point,vertical]=cusp
const tip=point.at(period(point)/2)
assert.equal(Math.round(100*tip.time/point.time),26)
near(tip.vx,0,'尖点水平速度')
near(tip.vy,0,'尖点竖直速度')
near(vertical.vx,0,'垂直撞板')
assert(point.at(tip.time+.01).vy<0&&vertical.vy>0)
assert(point.outcome==='pass'&&vertical.outcome==='upper')
answer('cusp',[vertical.time,vertical.y,round(vertical.vy,2),tip.time,tip.y,Math.hypot(tip.vx,tip.vy),point.y])
console.log('速度选择器通过 · 12 项单变量探究 · 24 组轨迹积分与题解复算 · '+frames+' 次同屏粒子和偏移指针核验')
