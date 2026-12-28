import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {lab} from '../src/free/ramp.js'
import {investigations} from '../src/free/ramp-lessons.js'
import {dispose} from '../src/primitives.js'

const variable={release:1,capacity:1,reserve:2,bracket:0,edge:0,slope:0,identify:1,energy:2,finish:3,power:3,flashes:4,midpoint:4}
const near=(x,y,label)=>assert(Math.abs(x-y)<1e-7,label+' · '+x+' ≠ '+y)
const round=(x,digits=3)=>Number(x.toFixed(digits))
const seen=new Set()
let frames=0

function measure(label,values){
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 seen.add(values.join())
 const [angle,surface,mass,distance,flash]=values.map((n,i)=>lab.slots[i].options[n])
 const [degrees,m,L,dt]=[angle,mass,distance,flash==='关'?'0':flash].map(parseFloat)
 const [muS,muK]=surface.match(/\d+(?:\.\d+)?/g).map(Number)
 const theta=degrees*Math.PI/180
 const normal=10*m*Math.cos(theta),drive=10*m*Math.sin(theta),max=muS*normal
 // Classify from the friction angle, then find the final speed from net work.
 const moves=theta>Math.atan(muS)
 const friction=moves?muK*normal:drive
 const speed=Math.sqrt(2*(drive-friction)*L/m)
 const time=moves?2*L/speed:0,a=moves?speed/time:0
 const {readings,detail,headline}=lab.solve(values)
 assert.deepEqual(readings,[
  ['沿坡分力',round(drive)+' N'],[moves?'滑动摩擦力':'静摩擦力',round(friction)+' N'],
  ['加速度',round(a)+' m/s²'],['到线用时',moves?round(time)+' s':'—']
 ],label)
 assert(detail.includes('支持力为 '+round(normal)+' N'),label)
 assert(detail.includes('最大静摩擦力为 '+round(max)+' N'),label)
 if(moves)assert(detail.includes('到线速率为 '+round(speed)+' m/s'),label)
 const {root,update,duration}=lab.create(values)
 const position=name=>root.getObjectByName(name).getWorldPosition(new Vector3())
 try{
  near(duration*lab.clockScale,time,label)
  const origin=position('斜尺0'),axis=position('斜尺20').sub(origin)
  near(Math.atan2(-axis.y,axis.x),theta,label)
  const read=name=>2*position(name).sub(origin).dot(axis)/axis.lengthSq()
  near(read('终点手柄'),L,label)
  for(const [j,force] of [drive,max,friction].entries()){
   const bar=root.getObjectByName('示力条'+j),scale=root.getObjectByName('量程'+j)
   near(20*(bar?.geometry.parameters.width??0)/scale.geometry.parameters.width,force,label)
  }
  const dots=[]
  root.traverse(o=>{if(/^频闪点\d+$/.test(o.name))dots.push(o)})
  assert.equal(dots.length,dt&&moves?1+Math.floor(time/dt):0,label)
  const marks=dots.map((_,i)=>read('频闪点'+i))
  function sample(t){
   update(Math.min(duration,t/lab.clockScale))
   const x=read('滑块指针')
   near(x,a*Math.min(t,time)**2/2,label+' @ '+t)
   for(let i=0;i<marks.length;i++){
    const stamp=i*dt
    assert.equal(root.getObjectByName('频闪点'+i).visible,stamp<=t+1e-9,label+' @ '+t)
    if(Math.abs(t-stamp)<1e-9)near(marks[i],x,label)
   }
   frames++
   return x
  }
  sample(0)
  for(let i=1;i<marks.length;i++){
   sample(i*dt-.001)
   sample(i*dt)
  }
  near(sample(time),moves?L:0,label)
  const half=sample(time/2),at08=sample(.8),at06=sample(.6)
  near(sample(0),0,label)
  return {degrees,theta,muS,muK,m,L,dt,normal,drive,max,friction,speed,time,a,headline,marks,half,at08,at06}
 }finally{dispose(root)}
}

const results={}
assert.equal(investigations.length,12)
for(const field of ['id','title','question'])assert.equal(new Set(investigations.map(x=>x[field])).size,12,field)
for(const x of investigations){
 assert.match(x.id,/^h-ramp-[a-z]+$/)
 const key=x.id.slice('h-ramp-'.length)
 for(const field of ['title','question','observe','expected','explain','limit'])assert(x[field].trim(),x.id)
 assert(x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 assert(Object.hasOwn(variable,key),key)
 assert.deepEqual(x.a.flatMap((n,i)=>n===x.b[i]?[]:[i]),[variable[key]],key)
 results[key]=[measure(key+' A',x.a),measure(key+' B',x.b)]
}
assert.equal(seen.size,24)

// Check the numbers in each printed answer, including quantities derived
// from the displayed readings and positions measured along the inclined ruler.
function answer(key,numbers){
 const x=investigations.find(task=>task.id==='h-ramp-'+key)
 const printed=x.expected.match(/−?\d+(?:\.\d+)?/g).map(s=>Number(s.replace('−','-')))
 assert.deepEqual(printed,numbers.map(n=>round(n)),key)
}
const {release,capacity,reserve,bracket,edge,slope,identify,energy,finish,power,flashes,midpoint}=results
const [plastic,wood]=release
assert(plastic.drive>plastic.max&&wood.drive<wood.max&&wood.drive>wood.muK*wood.normal)
near(wood.at08,0,'木板未起滑')
answer('release',[plastic.drive,plastic.max,plastic.friction,.8,round(plastic.at08,2),plastic.time,wood.max,wood.friction])
near(capacity[0].friction,capacity[1].friction,'实际静摩擦力')
near(capacity[0].max*2,capacity[1].max,'静摩擦力上限')
answer('capacity',[...capacity.map(s=>s.max),...capacity.map(s=>s.muS),capacity[0].friction,capacity[0].friction/capacity[0].normal])
const fraction=s=>s.friction/s.max
near(fraction(reserve[0]),fraction(reserve[1]),'占上限比例')
answer('reserve',[...reserve.flatMap(s=>[s.friction,s.max-s.friction]),Math.round(100*fraction(reserve[0]))])
const angles=bracket.map(s=>s.degrees),bounds=bracket.map(s=>Math.tan(s.theta))
assert(!bracket[0].time&&bracket[1].time&&bounds[0]<=bracket[0].muS&&bracket[0].muS<bounds[1])
answer('bracket',[...angles,bracket[1].time,...angles,...bounds,bracket[0].muS])
const [critical,steep]=edge
near(critical.drive,critical.max,'临界')
assert.match(critical.headline,/仍静止/)
assert(steep.friction<critical.friction&&steep.time>0)
answer('edge',[critical.drive,steep.degrees,steep.drive,steep.max,steep.friction,steep.a])
const [lo,hi]=slope
answer('slope',[round(lo.at06,2),round(hi.at06,2),hi.drive-lo.drive,lo.friction-hi.friction,lo.a,hi.a,hi.a-lo.a])
answer('identify',identify.flatMap(s=>{
 const t=round(s.time),a=2*s.L/t**2,mu=(s.drive-s.m*a)/s.normal
 assert.equal(round(mu,2),s.muK)
 return [t,round(a,2),round(mu,2)]
}))
near(energy[0].time,energy[1].time,'同时到线')
answer('energy',[energy[0].time,energy[0].speed,...energy.flatMap(s=>{
 const gravity=s.drive*s.L,kinetic=s.m*s.speed**2/2
 near(gravity-kinetic,s.friction*s.L,'摩擦功')
 return [gravity,round(kinetic,2),round(gravity-kinetic,2)]
})])
near(finish[0].time,finish[1].time/2,'半程时间')
near(finish[0].L,finish[1].half,'同时到达短程终点')
answer('finish',[finish[0].time,finish[1].time,finish[1].half,finish[1].L-finish[1].half])
answer('power',[power[0].friction,...power.flatMap(s=>{
 const f=round(s.friction),t=round(s.time),v=round(s.speed)
 return [t,round(-f*s.L/t,2),round(-f*v,2)]
})])
const [fast,slow]=flashes
const common=fast.marks.map((x,i)=>({x,t:i*fast.dt})).filter(({x,t})=>t>0&&slow.marks.some(y=>Math.abs(y-x)<1e-7))
assert.equal(common.length,2)
answer('flashes',[fast.time,fast.marks.length-1,slow.marks.length-1,...common.map(p=>p.t),...common.map(p=>round(p.x,2))])
const windows=midpoint.map(s=>{
 const i=Math.round(.6/s.dt),dx=s.marks[i+1]-s.marks[i-1]
 near(s.marks[i],s.at06,'中间白点')
 near(dx/(2*s.dt),.6*s.a,'时间中点速度')
 return [(i-1)*s.dt,(i+1)*s.dt,dx]
})
answer('midpoint',[.6,midpoint[0].at06,...windows.flat(),...midpoint.map(s=>2*s.dt),.6*midpoint[0].a])
console.log('斜面与摩擦通过 · 12 项单变量探究 · 24 组受力、运动和答案复算 · '+frames+' 次指针及频闪核验')
