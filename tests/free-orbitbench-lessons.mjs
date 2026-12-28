import assert from 'node:assert/strict'
import {dispose} from '../src/primitives.js'
import {lab,trace} from '../src/free/orbitbench.js'
import {investigations} from '../src/free/orbitbench-lessons.js'
import {tour} from '../src/free/tours/orbitbench.js'

const tau=2*Math.PI,deg=360/tau
const round=(x,n=3)=>Math.round(x*10**n)/10**n
const near=(x,y,tolerance=1e-6)=>assert(Math.abs(x-y)<tolerance,x+' ≠ '+y)
const oneChange=(a,b)=>assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
const source=([title,url])=>assert(title.length>5&&new URL(url).protocol==='https:')
const fractions={'T/16':1/16,'T/8':1/8,'T/4':1/4,'T/2':1/2,'3T/4':3/4,T:1}
const bodies={地球:[398600,6371,1.8],月球:[4902.8,1737.4,.2],火星:[42828.4,3389.5,.6]}
const results={},unique=new Set()
let frames=0

// Independent Cartesian propagation in units a and sqrt(a^3 / mu).
// Integrate the central force, swept area, polar angle and potential directly,
// without solving Kepler's equation or using trace to initialise the orbit.
function rates([x,y,u,v]){
 const r=Math.hypot(x,y),h=x*v-y*u
 return [u,v,-x/r**3,-y/r**3,h/2,h/r**2,-1/r]
}
function advance(z,k,dt){return z.map((x,i)=>x+dt*k[i])}
function propagate(params,progress){
 const {a,e,nu0,mu,T,f}=params,s=nu0/deg,c=Math.cos(s),d=Math.sin(s)
 const p=1-e*e,r0=p/(1+e*c),time=T*f*progress
 let z=[r0*c,r0*d,-d/Math.sqrt(p),(e+c)/Math.sqrt(p),0,0,0]
 const n=Math.ceil(16384*f*progress),dt=n?tau*f*progress/n:0
 for(let j=0;j<n;j++){
  const k1=rates(z),k2=rates(advance(z,k1,dt/2))
  const k3=rates(advance(z,k2,dt/2)),k4=rates(advance(z,k3,dt))
  z=z.map((value,i)=>value+dt*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6)
 }
 const [X,Y,U,V,S,turn,potential]=z
 const x=a*X,y=a*Y,vx=U*Math.sqrt(mu/a),vy=V*Math.sqrt(mu/a)
 const r=Math.hypot(x,y),v=Math.hypot(vx,vy),h=x*vy-y*vx
 return {...params,x,y,vx,vy,r,v,time,h,area:S*a*a,turn:turn*deg,
  nu:((nu0+turn*deg)%360+360)%360,radial:(vx*x+vy*y)/r,
  mean:time?potential*mu/(a*dt*n):-mu/r}
}

function check(values){
 assert.equal(values.length,lab.slots.length)
 const [body,axis,shape,start,span]=values.map((index,i)=>{
  assert(Number.isInteger(index)&&lab.slots[i].options[index])
  return lab.slots[i].options[index]
 })
 const [mu,R,scale]=bodies[body],a=parseFloat(axis),e=Number(shape),nu0=parseFloat(start)
 const T=tau*Math.sqrt(a**3/mu),f=fractions[span]
 assert(a*(1-e)>R&&f>0)
 const params={a,e,mu,R,T,nu0,f}
 const model=lab.create(values),find=name=>model.root.getObjectByName(name)
 const satellite=find('卫星标记'),focus=find('引力焦点'),tip=find('速度箭尖')
 const points={}
 try{
  assert.equal(model.duration,32*f)
  for(const u of [0,1,.5,.8,1]){
   const s=points[u]??=propagate(params,u)
   const actual=trace(values,u)
   for(const key of ['x','y','vx','vy','r','v','time'])near(actual[key],s[key],2e-5)
   near(actual.area,s.area,.005)
   near(Math.sin((actual.nu-s.nu)/deg/2),0,1e-8)
   model.update(model.duration*u)
   const labels=find('实时读数').userData.labels
   assert.deepEqual(labels,[(s.time/3600).toFixed(3),(round(s.nu,1)%360).toFixed(1),
    s.r.toFixed(1),s.v.toFixed(3)])
   near((satellite.position.x-focus.position.x)*5000/.225,s.x,2e-5)
   near((satellite.position.y-focus.position.y)*5000/.225,s.y,2e-5)
   near(Math.cos(satellite.rotation.z)*tip.position.x*scale/.225,s.vx)
   near(Math.sin(satellite.rotation.z)*tip.position.x*scale/.225,s.vy)
   frames++
  }
 }finally{dispose(model.root)}
 const end=points[1],{readings,detail}=lab.solve(values)
 assert.deepEqual(readings,[['轨道周期',round(T/3600)+' h'],['终点矢径',round(end.r)+' km'],
  ['终点速率',round(end.v)+' km/s'],['扫过面积',round(end.area/1e6)+' Mm²']])
 assert(detail.includes(round(end.nu)%360+'°')&&detail.includes(round(end.time/3600)+' h'))
 return {...end,readings,start:points[0],mid:points[.5],later:points[.8]}
}

assert.equal(investigations.length,20)
for(const item of investigations){
 const {id,a,b,expected}=item
 assert.match(id,/^u-orbitbench-[a-z]+$/)
 source(item.source)
 oneChange(a,b)
 for(const key of ['title','question','observe','explain','expected','limit']){
  assert(item[key].length>10,id)
  const signature=item[key].replace(/[0-9.\s，。、]/g,'')
  assert(!unique.has(signature),id)
  unique.add(signature)
 }
 const pair=[a.join(),b.join()].sort().join('|')
 assert(!unique.has(pair)&&!unique.has(id),id)
 unique.add(pair)
 unique.add(id)
 const A=check(a),B=check(b)
 assert(A.readings.some(([,value],j)=>value!==B.readings[j][1]&&
  expected.includes(value.split(' ')[0])&&expected.includes(B.readings[j][1].split(' ')[0])),id)
 results[id.slice('u-orbitbench-'.length)]=[A,B]
}
assert.deepEqual(investigations[0].a,lab.presets[0].values)
assert.deepEqual(investigations[0].b,lab.presets[1].values)

// Each worksheet has a different inference beyond the four terminal readings.
const each=(name,fn,answers,precision=3)=>{
 assert.deepEqual(results[name].map(q=>round(fn(q),precision)),answers,name)
}
const distance=q=>Math.hypot(q.x-q.start.x,q.y-q.start.y)
each('quarter',q=>q.turn,[131.828,68.512])
each('opposition',q=>q.nu,[180,193.804])
near(propagate(results.opposition[1],.80449889/.5).turn,180,.001)
each('resolve',q=>q.h/q.r,[1.495,.886])
each('resolve',q=>q.radial,[.822,-.259])
each('wrap',q=>q.turn,[48.576,122.753])
near(propagate(results.wrap[1],.782).turn,90,.01)
each('invert',q=>q.area/(Math.PI*q.a),[30000,25981],0)
const [low,high]=results.slope
near((round(low.v)**2-round(high.v)**2)/(2/round(low.r)-2/round(high.r)),398732,.5)
each('origin',q=>(q.area+q.a*q.e*q.y/2)/1e6,[645.91,319.79],2)
each('chord',q=>distance(q)/q.time,[4.48,1.49],2)
each('similarity',q=>q.v*q.T/q.a,[6.4,6.4],2)
each('mirror',q=>{
 const dx=-2*q.a*q.e-q.x,L=Math.hypot(dx,q.y)
 near(q.r+L,2*q.a)
 near(q.radial,(q.vx*dx-q.vy*q.y)/L)
 assert(q.vx<0&&q.vy<0)
 return L
},[28830.548,21047.839])
each('turn',q=>1000*Math.hypot(q.vx-q.start.vx,q.vy-q.start.vy)/q.time,[.0964,.0682],4)
each('dissipation',q=>q.h**2/q.mu,[28800,19200],0)
each('dissipation',q=>q.mu*(q.mu/q.h**2-1/q.a)/2,[.277,3.737])
const [left,right]=results.polar
near((right.r-left.r)/(left.x-right.x),.3)
near(left.r+.3*left.x,31850)
each('interpolation',q=>Math.hypot(q.mid.x-(q.x+q.start.x)/2,q.mid.y-(q.y+q.start.y)/2),[480,1903],0)
each('sight',q=>{
 const t=q.start.x*(q.start.x-q.x)/distance(q)**2
 assert(t>0&&t<1)
 return Math.hypot(q.start.x+t*(q.x-q.start.x),t*q.y)
},[7644,4774],0)
each('field',q=>2*deg*Math.asin(q.R/q.r),[21.98,11.64],2)
each('burn',q=>((q.vx+.4*q.x/q.r)**2+(q.vy+.4*q.y/q.r)**2)/2-q.mu/q.r,[.031,-.116])
each('repeat',q=>360*(1-2*q.T/(23.9345*3600)),[31.3,-72.1],1)
each('summit',q=>Math.sign(q.later.vy),[1,-1])
each('summit',q=>{
 const peak=propagate(q,1-2*q.e/Math.PI)
 near(peak.vy,0)
 return peak.time/3600
},[7.804,5.151])
each('potential',q=>q.mean,[-1.534,-1.707])
each('potential',q=>-q.mu*(1/q.r+1/q.start.r)/2,[-1.665,-1.792])

source(tour.source)
assert(tour.title.length>=4&&tour.title.length<=12)
assert(tour.question.length>=24&&tour.question.length<=55)
assert.equal(tour.steps.length,6)
assert.deepEqual(tour.steps[0][1],lab.presets[0].values)
const names=new Set(),configs=new Set(),steps=[]
for(const [i,[name,values,j,prompt,explain,quiz]] of tour.steps.entries()){
 assert(name.length>=2&&name.length<=4&&!names.has(name))
 names.add(name)
 assert(!configs.has(values.join()))
 configs.add(values.join())
 if(i)oneChange(tour.steps[i-1][1],values)
 assert(prompt.length>=12&&prompt.length<=45&&explain.length>=50&&explain.length<=100,name)
 const point=check(values)
 assert(explain.includes(point.readings[j][1]),name)
 if(i===1||i===4){
  assert(quiz[0]!==quiz[1]&&quiz[0].length<=15&&quiz[1].length<=15)
  assert.equal(quiz[2],i===1?0:1)
 }else assert.equal(quiz,undefined)
 steps.push(point)
}
near(steps[0].area,steps[1].area,.005)
assert(steps[0].turn>90&&steps[1].turn<90)
assert(steps[2].nu>180&&steps[2].v>Math.sqrt(steps[2].mu*.6/(30000*1.4)))
near(steps[3].turn,180)
assert(steps[4].area>steps[0].area)
near(steps[4].area,steps[5].area,.005)
near(steps[5].time/3600,32.38,.0005)
console.log('orbitbench lessons: 20 A/B pairs, 6 tour steps, '+frames+' scene frames checked')
