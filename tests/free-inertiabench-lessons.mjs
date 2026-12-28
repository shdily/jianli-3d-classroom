import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/inertiabench.js'
import {investigations} from '../src/free/inertiabench-lessons.js'
import {tour} from '../src/free/tours/inertiabench.js'

const slot={race:0,identify:0,grip:3,transfer:2,torque:1,momentum:1,scale:3,power:4,gate:4,sensitivity:3,
 rim:1,laps:1,recoil:2,ascent:0,brake:2,rpm:3,delay:4,rollingloss:3,drag:2,crest:0}
const g=9.8,rad=Math.PI/180
const round=(x,n=3)=>Number(x.toFixed(n))
const near=(x,y,label)=>assert(Math.abs(x-y)<1e-8,label+' '+x+' ≠ '+y)
const changed=(a,b)=>a.map((n,i)=>n===b[i]?-1:i).filter(i=>i>=0)
const unique=(seen,item)=>{assert(!seen.has(item),item);seen.add(item)}
const textCheck=(s,min,max=300)=>assert(s.length>=min&&s.length<=max&&!/[：:；;]/u.test(s),s)
const sourceCheck=([title,url])=>{assert(title.length>8);assert.equal(new URL(url).protocol,'https:')}
const readingNames=['滚落时间','末速度','末角速度','转动动能']
const units=[' s',' m/s',' rad/s',' J']
const factors={'实心圆柱':1/2,'薄圆环':1,'实心球':2/5,'薄球壳':2/3}

// Derive terminal values by energy, then infer net force, friction and travel time.
function theory(values){
 assert.equal(values.length,5)
 const [name,cm,m,deg,l]=values.map((n,i)=>{
  const label=lab.slots[i].options[n]
  assert(Number.isInteger(n)&&label)
  return i?parseFloat(label):label
 })
 const k=factors[name],r=cm/100,h=deg*rad,I=k*m*r*r
 const E=m*g*l*Math.sin(h),X=E/(1+k),Y=E-X,v=Math.sqrt(2*X/m),w=v/r,t=2*l/v
 const a=v/t,F=m*(g*Math.sin(h)-a),N=m*g*Math.cos(h),u=F/N,phi=l/r
 assert(k>0&&[m,r,l,I,E,X,Y,v,w,t,a,F,N,u,phi].every(x=>x>0&&Number.isFinite(x)))
 near(I*w*w/2,Y,'转动能')
 near(F*r*t,I*w,'角冲量')
 return {values,name,k,r,m,h,l,I,E,X,Y,v,w,t,a,F,N,u,phi}
}

let frames=0
function verify(values,id){
 const p=theory(values)
 const {name,I,X,Y,E,t,v,w,a,u,F,phi,h,r,l}=p
 const s=lab.solve(values)
 assert.deepEqual(s.readings,[t,v,w,Y].map((z,i)=>[readingNames[i],round(z)+units[i]]),id)
 assert(s.headline.startsWith(name)&&s.headline.includes(round(I,6)+' kg·m²'),id)
 for(const token of [round(a)+' m/s²',round(F)+' N',round(u,4)+'。',round(phi)+' rad',round(X)+' J',round(E)+' J'])
  assert(s.detail.includes(token),id+' 缺 '+token)
 const demo=lab.create(values)
 try{
  near(demo.duration,6*t,id)
  const obj=n=>demo.root.getObjectByName(n)
  const body=obj('滚动物体'),needle=obj('转角指针'),screen=obj('动能与运动读数')
  const start=body.getWorldPosition(new Vector3())
  const scale=body.scale.x/r
  const checkpoints=[0,.25,1,.5,1.05,.25]
  if(id==='raceB')checkpoints.push(Math.sqrt(3/4))
  if(id.startsWith('gate'))checkpoints.push(Math.sqrt((l-.5)/l))
  if(id.startsWith('rim'))checkpoints.push(Math.sqrt(.5/phi))
  if(id.startsWith('laps'))checkpoints.push(Math.sqrt(2*Math.PI/phi),Math.sqrt(4*Math.PI/phi))
  for(const frac of checkpoints){
   demo.update(frac*demo.duration)
   const q=Math.min(frac,1),path=l*q*q,angle=path/r
   const target={seconds:t*q,distance:path,angle,speed:v*q,omega:w*q,linear:X*q*q,rotational:Y*q*q}
   for(const [key,value] of Object.entries(target))near(screen.userData.reading[key],value,id+' '+key)
   near(-body.rotation.z,angle,id+' 自转')
   near(-needle.rotation.z,angle,id+' 转角表')
   const offset=body.getWorldPosition(new Vector3()).sub(start).divideScalar(scale)
   near(offset.x,path*Math.cos(h),id+' 水平位移')
   near(offset.y,-path*Math.sin(h),id+' 高度')
   near(offset.z,0,id+' 横移')
   frames++
  }
 }finally{dispose(demo.root)}
 return {...p,readings:s.readings}
}

const titles=new Set(),pairs=new Set(),answers={},cases={}
assert.equal(investigations.length,20)
for(const [i,item] of investigations.entries()){
 const {id,title,a,b,question,observe,explain,expected,limit,source}=item
 const key=id.replace(/^u-inertiabench-/,'')
 assert.equal(id,'u-inertiabench-'+key)
 assert(Object.hasOwn(slot,key)&&!cases[key],key)
 sourceCheck(source)
 for(const s of [title,question,observe,explain,expected,limit]){
  textCheck(s,s===title?8:s===question?24:30)
  unique(titles,s.normalize('NFKC').replace(/[\s\p{P}\d]/gu,''))
 }
 assert.deepEqual(changed(a,b),[slot[key]],key)
 unique(pairs,[a.join(','),b.join(',')].sort().join('/'))
 if(i===0)assert.deepEqual([a,b],lab.presets.slice(0,2).map(p=>p.values))
 const A=verify(a,key+'A'),B=verify(b,key+'B')
 assert.notDeepEqual(A.readings,B.readings)
 cases[key]=[A,B]
 answers[key]={expected,limit}
}

const seenSteps=new Set(),stepNames=new Set(),steps=[]
textCheck(tour.title,4,12)
textCheck(tour.question,24,55)
sourceCheck(tour.source)
assert.equal(tour.steps.length,6)
for(const [i,[title,values,index,question,explain,quiz]] of tour.steps.entries()){
 unique(stepNames,title)
 unique(seenSteps,values.join(','))
 textCheck(title,2,4)
 textCheck(question,12,45)
 textCheck(explain,50,100)
 if(i===0)assert.deepEqual(values,lab.presets[0].values)
 else assert.equal(changed(steps.at(-1).values,values).length,1)
 const p=verify(values,'讲解'+(i+1))
 const selected=p.readings[index]?.[1]
 assert(selected&&explain.includes(selected),title+' '+selected)
 if([1,4].includes(i)){
  assert.equal(quiz.length,3)
  for(const s of quiz.slice(0,2))textCheck(s,1,15)
  assert.notEqual(quiz[0],quiz[1])
  assert.equal(quiz[2],i===1?1:0)
 }else assert.equal(quiz,undefined)
 steps.push(p)
}
const [base,ring,small,heavy,short,final]=steps
near(base.Y/base.E,1/3,'原圆柱')
near(ring.X,ring.Y,'薄环平分')
near(small.w/ring.w,1.5,'半径')
near(heavy.Y,2*small.Y,'加重')
near(short.w,heavy.w/Math.SQRT2,'半程')
assert(short.w<base.w&&final.w>base.w)
near(final.E,base.E,'总动能')
near(final.X,final.Y,'分配')
near(final.l,base.l/2,'短坡')
near(2*round(final.Y)-round(final.E),.001,'分项舍入')

// Each expected result below is computed independently from the decoded setup.
const numbers=s=>s.match(/[−-]?\d+(?:\.\d+)?/g).map(n=>Number(n.replace('−','-')))
const checked=new Set()
function answer(id,...data){
 const listed=numbers(answers[id].expected)
 for(const x of data.flat()){
  const j=listed.indexOf(x)
  assert(j>=0,id+' 预期缺少 '+x+'（剩余 '+listed+'）')
  listed.splice(j,1)
 }
 unique(checked,id)
}
const both=(id,fn)=>cases[id].flatMap(fn)
const times=id=>both(id,p=>round(p.t))
const speeds=id=>both(id,p=>round(p.v))
const spins=id=>both(id,p=>round(p.w))
const energies=id=>both(id,p=>round(p.E))
const rotational=id=>both(id,p=>round(p.Y))

const [first,last]=cases.race
const covered=last.a*first.t**2/2
answer('race',times('race'),round(covered),round(last.l-covered))
near((last.l-covered)*10,5,'差五格')
answer('identify',times('identify'),both('identify',p=>[
 round(g*Math.sin(p.h)*round(p.t)**2/(2*p.l)-1,4),round(p.I,6)
]))
const [gentle,steep]=cases.grip
assert(gentle.u<.16&&steep.u>.16)
answer('grip',speeds('grip'),both('grip',p=>round(p.u,4)),round(Math.atan(.16*(1+gentle.k)/gentle.k)/rad,2))
const [light,dense]=cases.transfer
near(light.v,dense.v,'运动相同')
answer('transfer',round(light.v),round(dense.phi),both('transfer',p=>[round(p.F),round(p.F*p.r*p.phi)]),
 round(dense.Y-light.Y),energies('transfer'))
answer('torque',round(cases.torque[0].F),round(cases.torque[0].t),spins('torque'),
 both('torque',p=>[round(p.F*p.r),round(p.F*p.r/p.I,2)]))
answer('momentum',round(cases.momentum[0].v),spins('momentum'),both('momentum',p=>{
 const spin=p.I*p.w,contact=spin+p.r*p.m*p.v
 near(contact,3*spin,'角动量比')
 return [round(spin),round(contact)]
}))
answer('scale',both('scale',p=>[round(p.a),round(p.F*Math.sin(p.h)+p.N*Math.cos(p.h))]),
 round(cases.scale[0].m*g),round(cases.scale[1].N))
answer('power',speeds('power'),both('power',p=>{
 const peak=p.v*p.m*g*Math.sin(p.h)
 near(peak,2*p.E/p.t,'功率')
 return [round(peak,2),round(p.E/p.t,2)]
}),50)
answer('gate',speeds('gate'),both('gate',p=>{
 const entryTime=Math.sqrt(2*(p.l-.5)/p.a)
 const mean=.5/(p.t-entryTime)
 near(mean,(p.v+p.a*entryTime)/2,'区间速度')
 return [round(entryTime),round(mean),round(100*(1-mean/p.v),2)]
}))
answer('sensitivity',times('sensitivity'),both('sensitivity',p=>{
 const shifted=Math.sqrt(2*(1+p.k)*p.l/(g*Math.sin(p.h+rad/2)))
 return [round(25*rad/Math.tan(p.h),2),round(100*(1-shifted/p.t),2)]
}))
answer('rim',spins('rim'),both('rim',p=>{
 const time=Math.sqrt(p.r/p.a)
 near((p.a*time)**2/p.r,p.a,'径切相等')
 return [round(time),round(p.a*time*time/2),round(p.w**2*p.r/p.a)]
}))
answer('laps',both('laps',p=>{
 const first=p.t*Math.sqrt(2*Math.PI/p.phi),second=p.t*Math.sqrt(4*Math.PI/p.phi)-first
 assert(p.t>first+second)
 near(second/first,Math.SQRT2-1,'两圈时间比')
 return [round(p.phi),round(first),round(second),round(first-second)]
}),round(100*(Math.SQRT2-1),2))

const [slow,fast]=cases.recoil
near(slow.v,fast.v,'等速')
answer('recoil',round(slow.v,2),rotational('recoil'),round(slow.l*Math.cos(slow.h)),
 both('recoil',p=>round(p.m*p.l*Math.cos(p.h)/(8+p.m))))
answer('ascent',round(cases.ascent[0].E),both('ascent',p=>[round(p.X),round(p.v**2/(2*g)),round(p.Y)]))
answer('brake',round(cases.brake[0].v),energies('brake'),round(.45/cases.brake[0].r),both('brake',p=>{
 const decel=.45*p.r/(p.I+p.m*p.r**2)
 assert(numbers(answers.brake.limit).includes(round(decel/g)))
 return round(p.v**2/(2*decel))
}))
const [low,high]=cases.rpm
const fits=lab.slots[3].options.flatMap((label,i)=>{
 const v=low.values.slice()
 v[3]=i
 return theory(v).w*30/Math.PI<=360?[parseInt(label,10)]:[]
})
assert.equal(fits.at(-1),25)
answer('rpm',spins('rpm'),both('rpm',p=>round(p.w*30/Math.PI,2)),round(high.l*(12*Math.PI/high.w)**2),
 round(Math.asin(Math.sin(high.h)*(12*Math.PI/high.w)**2)/rad,2),fits.at(-1))
const [dA,dB]=cases.delay
const [tA,tB]=times('delay').map(n=>round(n+.05))
const slope=(tB-tA)/(Math.sqrt(dB.l)-Math.sqrt(dA.l))
answer('delay',times('delay'),tA,tB,round(tA-slope*Math.sqrt(dA.l)),round(slope,4),round(2/slope**2))
answer('rollingloss',energies('rollingloss'),speeds('rollingloss'),both('rollingloss',p=>{
 const lost=.02*p.N*p.l
 return [round(lost),round(100*lost/p.E,2),round(Math.sqrt(2*(p.E-lost)/(p.m+p.I/p.r**2)))]
}))

// Integrate the force law in time for an independent check of the distance to 3 m/s.
const [weak,strong]=cases.drag
const asymptote=p=>p.m*g*Math.sin(p.h)/3
assert(asymptote(weak)<3&&asymptote(strong)>3)
const dt=1e-5
let v=0,s=0
while(v<3&&s<strong.l){
 const dv=(strong.m*g*Math.sin(strong.h)-3*v)*dt/(strong.m+strong.I/strong.r**2)
 s+=dt*(v+dv/2)
 v+=dv
}
assert(v>=3&&s<strong.l)
answer('drag',round(weak.v),rotational('drag'),both('drag',p=>round(asymptote(p))),round(s))
answer('crest',round(cases.crest[0].E),speeds('crest'),both('crest',p=>round(p.m*g-2*p.X/.95,2)))
for(const p of cases.crest)assert(numbers(investigations.at(-1).explain).includes(round(p.v**2/g)))
assert.equal(checked.size,investigations.length)
console.log('转动惯量滚落实验通过 · 20 项探究与 6 步讲解 · 46 组读数 · '+frames+' 帧位置、转角与动能核验')
