import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,trace} from '../src/free/selector.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=3e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const round=x=>Math.round(x*1000)/1000
const {slots}=lab
assert.deepEqual(slots[0].options,['关闭','正电荷','负电荷'])
assert.deepEqual(slots.slice(1).map(s=>s.options.map(parseFloat)),[
 [20,30,40,50,60,70,80,90,100],[0,100,200,300,400,500,600],[0,2,4,6,8,10],[1,3,6,10]
])

// Independent reference in SI. Integrate the Lorentz equation by RK4
// and refine the first contact time within the last 4 ns step.
function reference(q,v,E,B){
 const field=.001*B,chargeMass=q*1e8
 function rate([,,vx,vy]){
  return [vx,vy,-chargeMass*vy*field,chargeMass*(vx*field-E)]
 }
 const add=(p,a,t)=>p.map((n,i)=>n+t*a[i])
 function step(p,dt){
  const a=rate(p),b=rate(add(p,a,dt/2)),c=rate(add(p,b,dt/2)),d=rate(add(p,c,dt))
  return p.map((n,i)=>n+dt*(a[i]+2*b[i]+2*c[i]+d[i])/6)
 }
 const ended=([x,y])=>x>=.12||Math.abs(y)>=.03
 const dt=4e-9,path=[[0,0,v*1000,0]]
 let p=path[0]
 while(!ended(step(p,dt))){
  p=step(p,dt)
  assert(p[0]>=0&&path.length<5000)
  path.push(p)
 }
 let lo=0,hi=dt
 for(let i=0;i<42;i++){
  const t=(hi+lo)/2
  if(ended(step(p,t)))hi=t
  else lo=t
 }
 const total=(path.length-1)*dt+hi
 function at(u){
  const t=u*total,i=Math.min(path.length-1,Math.floor(t/dt))
  const [x,y,vx,vy]=step(path[i],t-i*dt)
  return {x:x*1e3,y:y*1e3,vx:vx/1e3,vy:vy/1e3}
 }
 return {at,time:total*1e6}
}

const counts={off:0,pass:0,screen:0,upper:0,lower:0}
const heads={off:'粒子源已关闭',screen:'被出射挡板截住',upper:'撞到上极板',lower:'撞到下极板'}
const layouts=new Map()
const remember=values=>layouts.set(values.join(),values)
for(const {values} of lab.presets)remember(values)
for(let i=0;i<3;i++)for(let j=0;j<9;j++)for(let e=0;e<7;e++)for(let b=0;b<6;b++){
 const q=[0,1,-1][i],v=20+10*j,E=100*e,B=2*b
 const ref=q&&reference(q,v,E,B)
 for(let s=0;s<4;s++){
  const h=[1,3,6,10][s],values=[i,j,e,b,s],r=trace(values)
  const {headline,detail,readings}=lab.solve(values)
  assert.deepEqual([r.q,r.v,r.E,r.B,r.h,r.selected],[q,v,E,B,h,B?E/B:null])
  const {x,y}=ref?ref.at(1):{x:0,y:0}
  const outcome=!q?'off':x<120-1e-7?(y>0?'upper':'lower'):Math.abs(y)<h?'pass':'screen'
  counts[outcome]++
  assert.equal(r.outcome,outcome,values.join())
  assert.equal(headline,heads[outcome]||(!E&&!B?'无场直行穿窗':v*B===E?'沿中线直行穿窗':'偏转后穿窗'))
  assert.deepEqual(readings,[
   ['直行速率',E&&B?round(E/B)+' km/s':'—'],['终点横坐标',q?round(x)+' mm':'—'],
   ['终点偏移',q?round(y)+' mm':'—'],['飞行用时',q?round(ref.time)+' μs':'—']
  ],values.join())
  near(r.time,q?ref.time:0)
  near(r.x,x);near(r.y,y)
  if(!q||s)continue
  if(v*B!==E)assert(detail.includes(q*(v*B-E)>0?'向上':'向下'))
  for(const u of [0,.17,.5,.78,1]){
   const actual=trace(values,u),expected=ref.at(u)
   for(const key of ['x','y','vx','vy'])near(actual[key],expected[key])
   // Magnetic acceleration does no work.
   near(actual.vx**2+actual.vy**2,v**2-.2*q*E*actual.y)
  }
 }
}
assert.deepEqual(counts,{off:1512,pass:298,screen:886,upper:920,lower:920})

// Cover all detents, closure, a cycloid cusp, a reversing vx and close
// passes/stops on both sides of the slit.
remember([0,0,0,0,0]);remember([0,8,6,5,3])
remember([1,0,1,5,0]);remember([2,0,0,5,1]);remember([2,8,0,0,0])
remember([1,6,3,2,0]);remember([1,6,3,2,1]);remember([2,5,4,3,1])
for(let i=0;i<9;i++)remember([1+i%2,i,(i+4)%7,i%6,i%4])

const ray=new T.Raycaster(),pos=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const cameras=[new T.PerspectiveCamera(30,1.6,.04,98),new T.OrthographicCamera(-1,1,1,-1,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,yaw:i?0:.1,pitch:i?0:.11,lab:true,distance:16,
  focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7},dimensions:[960,600]})
}
function visible(o){
 while(o){if(!o.visible)return false;o=o.parent}
 return true
}
let picks=0,frames=0
function pick(root,point,test){
 for(const camera of cameras){
  const ndc=point.clone().project(camera)
  assert(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))<1)
  ray.setFromCamera(ndc,camera)
  const first=ray.intersectObjects(root.children,true).find(hit=>visible(hit.object))
  assert(first,'射线未命中装置')
  test(first.object)
  picks++
 }
}
for(const values of layouts.values()){
 const {root,stops,duration,update}=lab.create(values),get=name=>root.getObjectByName(name)
 const r=trace(values)
 near(duration,r.time*2)
 root.updateMatrixWorld(true)
 const model=bounds(root)
 for(const camera of cameras)for(const x of [model.min.x,model.max.x]){
  for(const y of [model.min.y,model.max.y])for(const z of [model.min.z,model.max.z]){
   const corner=new T.Vector3(x,y,z).project(camera)
   assert(Math.max(Math.abs(corner.x),Math.abs(corner.y))<1)
  }
 }
 function control(name,slot,value,slide=false){
  pick(root,pos(get(name)),o=>{
   while(o&&o.userData.slot===undefined)o=o.parent
   assert.equal(o?.userData.slot,slot,name+' 槽位')
   if(value!==undefined)assert.equal(o.userData.value,value,name+' 档位')
   if(slide)assert(o.userData.slide)
  })
 }
 for(const [i,slot] of slots.entries())control(slot.name,i)
 for(const j of [1,2])control('电荷键'+j,0,j)
 for(const j of [2,3])for(let i=0;i<slots[j].options.length;i++)control(slots[j].name+i,j,i)
 control('速率手柄',1,undefined,true)
 // Shoot out of the solid collar towards its support, then out of the
 // support towards the collar. Opposing faces must meet along the flanks.
 const emitter=get('粒子源')
 for(const x of [.236,.35])for(const dx of [-.018,0,.018]){
  for(const y of [-.086,-.06,-.03,0,.03,.06,.086]){
   const point=pos(emitter).add(new T.Vector3(x+dx,y,0))
   const surface=(z,dir)=>{
    const start=point.clone().add(new T.Vector3(0,0,z))
    const hit=new T.Raycaster(start,new T.Vector3(0,0,dir),0,.16).intersectObject(emitter)[0]
    assert(hit,'粒子源支架缺少接触面')
    return hit.point.z
   }
   near(surface(-.4,1),surface(-.25,-1))
  }
 }
 assert.equal(stops.length,9)
 near(stops[values[1]].distanceTo(pos(get('速率手柄'))),0)
 for(let j=1;j<stops.length;j++)near(stops[j].x-stops[j-1].x,.41)
 const top=bounds(get('上极板')),bottom=bounds(get('下极板'))
 const upper=bounds(get('上挡板')),lower=bounds(get('下挡板'))
 const zero=pos(get('纵刻0')).y,mm=(pos(get('纵刻30')).y-zero)/30
 near((top.min.y-zero)/mm,30,1e-6);near((zero-bottom.max.y)/mm,30,1e-6)
 near((upper.min.y-zero)/mm,r.h,1e-6);near((zero-lower.max.y)/mm,r.h,1e-6)
 near(upper.max.y,top.min.y);near(lower.min.y,bottom.max.y)
 near((upper.min.x-top.min.x)/mm,120);near(upper.min.x,lower.min.x)
 near(top.max.x,upper.min.x);near(bottom.max.x,lower.min.x)
 for(let i=-30;i<=30;i+=2)near((pos(get('纵刻'+i)).y-zero)/mm,i)
 assert.equal(!!get('磁场区'),!!r.B)
 const path=get('粒子轨迹'),core=get('粒子亮点')
 assert.equal(!!path,!!r.q);assert.equal(!!core,!!r.q)
 assert.equal(get('偏移指针').visible,!!r.q)
 if(!r.q){update(99);dispose(root);continue}
 const ref=reference(r.q,r.v,r.E,r.B)
 const tube=bounds(path)
 assert(tube.min.x>=top.min.x-1e-6&&tube.max.x<=upper.min.x+1e-6)
 assert(tube.max.y<=top.min.y+1e-6&&tube.min.y>=bottom.max.y-1e-6)
 let snapshot
 for(const u of [-1,0,.013,.318,.687,.953,.998,1,2,.318,0]){
  update(u*duration);root.updateMatrixWorld(true)
  const t=Math.max(0,Math.min(u,1)),expected=ref.at(t),tip=pos(get('粒子'))
  near((tip.x-top.min.x)/mm,expected.x);near((tip.y-zero)/mm,expected.y)
  near(pos(get('偏移指针')).y,tip.y)
  const ball=bounds(core)
  assert(ball.max.x<=upper.min.x+1e-6&&ball.min.y>=bottom.max.y-1e-6&&ball.max.y<=top.min.y+1e-6)
  assert(bounds(get('示踪环')).min.z>Math.max(upper.max.z,top.max.z))
  const {drawRange,attributes}=path.geometry
  assert.equal(drawRange.count>0,t>0)
  assert.equal(path.visible,t>0)
  if(t===.318){
   if(snapshot)assert.deepEqual(attributes.position.array,snapshot)
   else snapshot=attributes.position.array.slice()
  }
  // Aim just inside the particle when its centre lies exactly on metal.
  tip.x=Math.min(tip.x,upper.min.x-.024)
  tip.y=T.MathUtils.clamp(tip.y,bottom.max.y+.024,top.min.y-.024)
  pick(root,tip,o=>assert.equal(o.name,'粒子亮点','粒子受遮挡 '+values+' '+t+' '+o.name))
  frames++
 }
 dispose(root)
}
console.log('速度选择器通过',counts,layouts.size,'套装置、',frames,'帧、',picks,'次射线检查。')
