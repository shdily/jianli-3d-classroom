import assert from 'node:assert/strict'
import {Matrix4,Vector2,Vector3} from 'three'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/turntable.js'
import {investigations} from '../src/free/turntable-lessons.js'

const variable={
 work:2,load:0,radius:1,rest:2,mean:3,sweep:3,rpm:2,separation:1,
 design:1,component:3,balance:0,carriage:2,count:4,reverse:4,estimate:4,gate:4
}
const tau=2*Math.PI,deg=360/tau
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-6,label+' · '+a+' ≠ '+b)
const round=(x,k=3)=>Math.round(x*10**k)/10**k
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/\d+(?:\.\d+)?/g,'□').replace(/[\s\p{P}]/gu,'')
const seen=new Set(),setups=new Set(),results={}
let frames=0

// Decode the learner's option labels. Calculate the orbit from the fraction
// of one circumference covered, without using the bench's measurement code.
function settings(values,label){
 assert.equal(values.length,lab.slots.length,label)
 const [grams,r,v,angle,dt]=values.map((n,i)=>{
  const caption=lab.slots[i].options[n]
  assert(Number.isInteger(n)&&caption,label)
  return caption==='关'?0:parseFloat(caption)
 })
 assert(grams>0&&r>0&&v>=0&&angle>0&&dt>=0,label)
 const m=grams/1000,period=v?tau*r/v:0,arc=tau*r*angle/360,time=angle*period/360
 const omega=period?tau/period:0,acc=r*omega**2,force=m*acc
 const points=[]
 if(dt&&time)for(let i=0;i*dt<=time;i++)points.push(i*dt)
 const {headline,readings,detail}=lab.solve(values)
 assert.deepEqual(readings,[
  ['向心加速度',round(acc)+' m/s²'],['绳拉力',round(force)+' N'],
  ['周期',period?round(period)+' s':'—'],['运动用时',time?round(time)+' s':'—']
 ],label)
 if(v){
  assert.equal(headline,'逆时针转过 '+angle+'°',label)
  assert.equal(detail,'角速度 '+round(omega)+' rad/s，弧长 '+round(arc)+' m。'+
   (dt?'每闪转过 '+round(omega*dt*deg)+'°，含起点共 '+points.length+' 个闪点。':'频闪已关闭。'),label)
 }else assert.match(headline,/静止/,label)
 return {values,label,m,r,v,angle,dt,period,time,omega,acc,force,points,readings}
}

// Check both renderings of the pupil's experiment. The tabletop uses XZ
// coordinates. The upright dial maps the same motion onto the XY plane.
function inspect(s,shared,extra=[]){
 const {values,label,r,v,time,points,omega}=s
 const {root,duration,update}=lab.create(values)
 try{
  near(duration,5*time,label)
  const node=name=>root.getObjectByName(name)
  const world=obj=>obj.getWorldPosition(new Vector3())
  function observer(prefix,unit){
   const get=name=>node(prefix+name),arm=get('转臂'),origin=world(arm)
   const planar=v=>new Vector2(v.x,prefix?v.y:-v.z)
   const pos=obj=>planar(world(obj).sub(origin)).divideScalar(unit)
   const direction=key=>planar(world(get(key+'尖')).sub(world(get(key)))).normalize()
   if(!v)for(const name of ['速度箭头','拉力箭头'])assert(!get(name),label)
   const dots=get('光迹')
   assert.equal(!!dots,points.length>0,label)
   const marks=points.map((t,i)=>{
    const marker=get('频闪点'+i),matrix=new Matrix4()
    dots.getMatrixAt(i,matrix)
    const p=pos(marker),actual=planar(dots.localToWorld(new Vector3().setFromMatrixPosition(matrix)).sub(origin)).divideScalar(unit)
    near(actual.distanceTo(p),0,label+' 光迹位置')
    near(p.distanceTo(new Vector2(r*Math.cos(omega*t),r*Math.sin(omega*t))),0,label+' 闪点')
    return {marker,p,t}
   })
   assert(!get('频闪点'+marks.length),label)
   return t=>{
    const angle=omega*t,position=pos(get('滑块')),normal=new Vector2(Math.cos(angle),Math.sin(angle))
    near(arm.rotation.y,angle,label+' 累计弧度')
    near(position.distanceTo(normal.clone().multiplyScalar(r)),0,label+' 位置')
    const cord=pos(get('细绳'))
    near(cord.cross(position),0,label+' 绳方向')
    assert(cord.dot(position)>0&&cord.length()<r,label)
    let speed,force
    if(v){
     speed=direction('速度箭头')
     force=direction('拉力箭头')
     near(speed.cross(normal),-1,label+' 切向')
     near(force.dot(normal),-1,label+' 径向')
     near(speed.dot(force),0,label+' 正交')
    }
    const lit=[]
    for(const m of marks){
     assert.equal(m.marker.visible,m.t<=t+1e-10,label+' 闪点显隐')
     if(m.marker.visible)lit.push(m.p)
    }
    assert.equal(dots?.count??0,lit.length,label)
    return {t,angle,position,speed,force,lit}
   }
  }
  const table=observer('',2.5),dial=observer('俯视',2.5*.518)
  function sample(t){
   t=Math.min(time,t)
   update(t/lab.clockScale)
   const frame=table(t)
   dial(t)
   near(node('累计转角').userData.degrees,Math.round(frame.angle*deg),label+' 转角显示')
   frames++
   return frame
  }
  const first=sample(0)
  const checkpoints=[.25,.5,.75,1].map(f=>sample(time*f))
  const together=[.25,.5,.75,1].map(f=>sample(shared*f))
  const events=extra.map(sample)
  for(const t of points.slice(1)){
   sample(t-.001)
   sample(t)
  }
  const last=sample(time)
  assert.deepEqual(sample(time/2),checkpoints[1],label+' 回拖')
  assert.deepEqual(sample(0),first,label+' 重播')
  return {...s,first,last,checkpoints,together,events}
 }finally{dispose(root)}
}

assert.equal(lab.clockScale,.2)
assert.equal(investigations.length,16)
for(const field of ['id','title','question'])assert.equal(new Set(investigations.map(t=>clean(t[field]))).size,16,field)
const checkpoints={load:[.5,.56],separation:[.4*Math.PI],design:[1.7],gate:[.4,.6,.8]}
for(const item of investigations){
 const {id,a,b,source}=item,key=id.slice('h-turntable-'.length)
 assert.match(id,/^h-turntable-[a-z]+$/)
 assert(Object.hasOwn(variable,key),id)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(item[field].trim(),id)
 assert(source.length===2&&source[0].trim()&&new URL(source[1]).protocol==='https:',id)
 assert.deepEqual(a.flatMap((v,i)=>v===b[i]?[]:[i]),[variable[key]],id)
 const pair=[a,b].map((values,i)=>{
  assert(!seen.has(values.join()),id+' 重用条件')
  seen.add(values.join())
  return settings(values,id+(i?' B':' A'))
 })
 const setup=[a.join(),b.join()].sort().join('|')
 assert(!setups.has(setup),id+' 交换条件重复')
 setups.add(setup)
 const shared=Math.max(...pair.map(s=>s.time))
 results[key]=pair.map(s=>inspect(s,shared,checkpoints[key]))
}
assert.equal(seen.size,32)

// Recompute the numbers printed in each answer, including the derived
// quantities that the instrument itself does not display.
function answer(key,...values){
 const task=investigations.find(t=>t.id==='h-turntable-'+key)
 const printed=task.expected.match(/\d+(?:\.\d+)?/g).map(Number)
 assert.deepEqual(printed,values.map(v=>round(v)),key)
}
const {work,load,radius,rest,mean,sweep,rpm,separation,design,component,balance,carriage,count,reverse,estimate,gate}=results
assert.deepEqual(work.map(s=>s.values),lab.presets.slice(0,2).map(p=>p.values))
const kinetic=s=>s.m*s.v**2/2
for(const s of work)for(const p of s.checkpoints)near(p.speed.dot(p.force)*s.v*s.force,0,'瞬时功率')
answer('work',...work.flatMap(s=>[s.force,kinetic(s)]),0,kinetic(work[1])-kinetic(work[0]))

const [light,heavy]=load
assert.deepEqual(light.events[0].lit,heavy.events[0].lit)
for(const {events:[paused,clear]} of load){
 assert.deepEqual(clear.lit,paused.lit)
 assert(clear.position.distanceTo(clear.lit.at(-1))>(.17+.042)/2.5)
}
near(light.time,heavy.time,'半圈用时')
near(heavy.force/light.force,4,'质量比')
assert(light.force<.6&&heavy.force>.6)
answer('load',light.events[0].lit.length,light.time,light.acc,light.force,heavy.force,heavy.force-.6)

const inferred=radius.map(s=>{
 const a=parseFloat(s.readings[0][1]),T=parseFloat(s.readings[2][1])
 const r=a*(T/tau)**2
 assert.equal(round(r,1),s.r)
 return [T,a,round(r,1)]
})
assert(radius.every(s=>s.v===radius[0].v&&s.time===.75*s.period))
answer('radius',...inferred.flat(),radius[0].v)

const [still,moving]=rest
assert.deepEqual(still.first,still.last)
assert.equal(moving.angle,90)
answer('rest',still.acc,still.force,moving.v,moving.period,moving.time)

const displacements=mean.map(s=>s.last.position.clone().sub(s.first.position))
const [u,w]=displacements
assert(u.x<0&&u.y>0&&w.x<0&&w.y<0)
near(u.length(),w.length(),'等长弦')
near(mean[0].last.speed.dot(mean[1].last.speed),-1,'末速度')
answer('mean',u.angleTo(w)*deg,u.length(),...mean.flatMap((s,i)=>[s.time,displacements[i].length()/s.time]))

const disk=s=>Math.PI*s.r**2,exposed=s=>disk(s)*s.last.angle/tau
near(exposed(sweep[1]),2*exposed(sweep[0]),'累计扫过面积')
near(sweep[0].together[1].position.distanceTo(sweep[1].together[1].position),0,'一圈结束时')
answer('sweep',...sweep.map(s=>s.time),disk(sweep[0]),...sweep.map(exposed),exposed(sweep[1])/sweep[1].time)

const limit=25,threshold=60/limit/4
assert(rpm[0].time>threshold&&rpm[1].time<threshold)
answer('rpm',limit,threshold,...rpm.flatMap(s=>[s.time,round(60/s.period,2)]))

const initial=separation[0].first.position.distanceTo(separation[1].first.position)
const [inner,outer]=separation.map(s=>s.events[0])
const gap=inner.position.distanceTo(outer.position)
near(inner.angle*separation[0].r,outer.angle*separation[1].r,'相同弧长')
answer('separation',initial,inner.t,inner.angle*deg,outer.angle*deg,gap,gap-initial)

// Check the intermediate detent, even though it is not a third A/B input.
const choices=lab.slots[1].options.map((_,i)=>{
 const v=design[0].values.slice()
 v[1]=i
 return settings(v,'设计半径 '+i)
}).filter(s=>s.time<=1.7&&s.force<=1.7)
assert.equal(choices.length,1)
const [fit]=choices
assert(design[0].events[0].angle===tau&&design[1].events[0].angle<tau)
answer('design',...design.flatMap(s=>[s.time,s.force]),fit.r,fit.time,fit.force)

const [quarter,full]=component
assert(quarter.checkpoints.every(p=>p.force.x<.5)&&full.checkpoints[1].force.x>.5)
const start=Math.acos(-.5),end=tau-start
answer('component',full.force,Math.max(0,quarter.time-start/quarter.omega),start*deg,end*deg,(end-start)/full.omega)

const counter=.1*balance[0].acc
const axial=balance.map(s=>s.force-counter)
assert(axial[0]<0&&axial[1]>0)
const balanced=settings([2,...balance[0].values.slice(1)],'配平')
answer('balance',counter,...balance.flatMap((s,i)=>[s.force,Math.abs(axial[i])]),balanced.m*1000,balanced.force-counter)

const right=carriage.map(s=>2+s.checkpoints[0].speed.x*s.v)
assert(right[0]>0&&right[1]<0)
const edge=Math.asin(2/carriage[1].v)
answer('carriage',...right.map(Math.abs),round(edge*deg,2),round(180-edge*deg,2),(Math.PI-2*edge)/carriage[1].omega)

for(const s of count)assert(s.time>s.points.at(-1)&&s.time<s.points.at(-1)+s.dt)
answer('count',count[0].time,...count.flatMap(s=>[s.last.lit.length,s.points.at(-1),s.time-s.points.at(-1)]),
 count[1].last.lit.length-count[0].last.lit.length)

const [sparse,dense]=reverse
const shortArc=s=>{
 const [a,b]=s.last.lit
 return Math.atan2(a.cross(b),a.dot(b))*deg
}
assert(shortArc(sparse)<0&&shortArc(dense)>0)
answer('reverse',sparse.omega*sparse.dt*deg,-shortArc(sparse),shortArc(dense),sparse.period/2)

const measured=estimate.map(s=>{
 const [p,q,r]=s.last.lit
 const sag=q.distanceTo(p.clone().lerp(r,.5))
 const a=r.clone().sub(q).sub(q.clone().sub(p)).divideScalar(s.dt**2)
 near(a.length(),2*sag/s.dt**2,'三点估算')
 assert(a.dot(q)<0&&a.length()<s.acc)
 return [p.angleTo(q)*deg,1000*sag,a.length()]
})
assert(measured[1][2]>measured[0][2])
answer('estimate',...measured.flat(),estimate[0].acc)

const [early,late]=gate
const hits=s=>s.last.lit.flatMap((p,i)=>Math.abs(p.angle()*deg-90)<=10?[s.points[i]]:[])
assert.deepEqual(hits(late),[])
const times=hits(early)
assert.equal(times.length,1)
near(times[0],early.events[1].t,'拍到检测区')
near(early.events[1].angle,late.events[1].angle,'相同角位置')
answer('gate',80/deg/early.omega,100/deg/early.omega,...times,early.events[1].angle*deg,
 late.points[1],late.points[2])
console.log('圆周运动台通过 · 16 项单变量探究 · 32 组读数与答案复算 · '+frames+' 次双盘位置、箭头与频闪核验')
