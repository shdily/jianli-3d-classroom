// node tests/free-transient.mjs [--all-scenes]
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,circuit} from '../src/free/transient.js'
import {investigations} from '../src/free/transient-lessons.js'
import {dispose} from '../src/primitives.js'

function near(a,b,tol=1e-9){
 if(!(Math.abs(a-b)<=tol))assert.fail(a+' ≠ '+b)
}
function meter(text,unit,expected,tol=0){
 const [n,suffix]=text.replace('≈','').split(' ')
 assert.equal(suffix.at(-1),unit)
 const factor={'':1,m:1e-3,µ:1e-6,n:1e-9,p:1e-12}[suffix.slice(0,-1)]
 near(Number(n)*factor,expected,Math.max(tol,.0005*Math.abs(expected)))
}
// Work in kΩ, nF and µs. Find the loaded pole from the conductance
// equation, then infer the two extrema from the midpoint and peak-to-peak.
function checkCircuit(values){
 const [s,r,c,p,d,u]=values
 const q=circuit(values),{headline,detail,readings}=lab.solve(values)
 assert.equal(readings.length,4)
 assert.doesNotMatch(JSON.stringify({headline,detail,readings}),/NaN|Infinity|undefined/)
 if(!s||!r||!c||!p){
  assert.equal(q,null)
  assert.equal(headline,['激励关闭','缺少电阻','缺少电容','未接探头'].filter((_,i)=>values[i]===0).join('、'))
  assert.ok(readings.every(([_,v])=>v==='—'))
  return false
 }
 const R=10**(r-1),C=10**(c-2),Gp=[0,0,.001,.0001][p],Cp=[0,0,.1,.008][p]
 const G=1/R+Gp,tau=(C+Cp)/G,H=[0,0,0,0,10000,1000][s]
 const peak=[0,5,0,2.5,5,5][s],target=peak/R/G
 const ripple=target*Math.tanh(H/(2*tau)),hi=(target+ripple)/2,lo=(target-ripple)/2
 const span=d?10**(d+2):H?4*H:5*tau,t=span*[0,1,2,5,10][u]/10
 near(q.R/1000,R);near(q.C*1e9,C);near(1000/q.Rp,Gp);near(q.Cp*1e9,Cp)
 near(q.tau*1e6,tau);near(q.target,target);near(q.half*1e6,H)
 near(q.span*1e6,span);near(q.t*1e6,t)
 if(H){
  near(q.high,hi);near(q.low,lo)
  const edge=q.sample(q.half)
  assert.equal(edge.vin,0)
  near(edge.v,hi)
  near(edge.i-(5-hi)/q.R,-5/q.R,1e-14)
  near(q.sample(2*q.half).v,lo)
  near(q.sample(q.half*.5).v+q.sample(q.half*1.5).v,target)
 }
 for(const us of [0,t,span*.375,span]){
  const {vin,v,i}=q.sample(us/1e6)
  const falling=H&&us%(2*H)>=H
  const start=H?falling?hi:lo:s===2?5:0
  const end=falling?0:target
  const deviation=(start-end)*Math.exp(-(H?us%H:us)/tau)
  assert.equal(vin,falling?0:peak)
  assert.ok(v>=0&&v<=5)
  near(v,end+deviation)
  // KCL: resistor current splits into probe leakage and dQ/dt.
  near(1000*i,Gp*v-(C+Cp)*deviation/tau)
  if(us===t){
   assert.ok(detail.includes('输入 '+vin+' V'))
   meter(readings[0][1],'s',tau/1e6)
   meter(readings[1][1],'V',H?ripple:target,.0005)
   meter(readings[2][0].slice(3),'s',t/1e6)
   meter(readings[2][1],'V',v,.0005)
   meter(readings[3][1],'A',i,.5e-12)
  }
 }
 return true
}
const lessons={
 mirror:['3.161 V','1.839 V'],continuity:['5 mA','500 µA'],window:['0.476 V','2.27 nA'],
 inference:['1.839 V','0.677 V'],energy:['2.483 V','4.966 V'],divider:['5 V','2.5 V'],
 tip:['1.98 µs','1.079 µs'],cancel:['4.966 V','2.483 V'],ripple:['0.227 mV','2.311 V'],
 edge:['365.5 µA','-365.5 µA'],threshold:['4.323 V','0.906 V'],drain:['100 ms','50.05 ms']
}
assert.deepEqual(investigations.map(x=>x.id),Object.keys(lessons).map(k=>'u-transient-'+k))
const cases=new Map()
function remember(values){
 assert.equal(values.length,lab.slots.length)
 values.forEach((v,i)=>assert.ok(lab.slots[i].options[v]))
 cases.set(values.join(','),values)
}
for(const {values} of lab.presets)remember(values)
for(const lesson of investigations){
 const {a,b,id,expected,source}=lesson
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
 assert.match(source[1],/^https:\/\//)
 for(const k of ['question','title','observe','explain','expected','limit'])assert.ok(lesson[k].length)
 for(const [i,values] of [a,b].entries()){
  remember(values)
  const result=lessons[id.slice(12)][i]
  assert.ok(lab.solve(values).readings.some(([,value])=>value===result),id)
  assert.ok(expected.includes(result.replace('-','−')),id)
 }
}
function* setups(values=[]){
 if(values.length===lab.slots.length)yield values
 else for(const i of lab.slots[values.length].options.keys())yield* setups([...values,i])
}
let measured=0,idle=0
const all=process.argv.includes('--all-scenes')
for(const values of setups()){
 if(checkCircuit(values))measured++
 else idle++
 if(all)remember(values)
}
assert.equal(measured,6000);assert.equal(idle,8400)
// All 16 occupancy patterns plus the shortest, longest and most crowded sweeps.
for(let n=0;n<16;n++)remember([n&1?5:0,n&2?4:0,n&4?5:0,n&8?3:0,3,4])
for(const v of [[0,0,0,0,0,0],[1,1,1,1,0,1],[1,4,5,1,0,4],[5,1,1,1,3,4],[5,2,4,1,1,4]])remember(v)

// A small recording canvas runs the same trace and label code in Node.
function canvas(){
 const g={
  paths:new Map(),labels:[],fillRect(){},fillText(t){this.labels.push(t)},
  beginPath(){this.path=[]},moveTo(x,y){this.path.push([x,y])},
  lineTo(x,y){this.path.push([x,y])},setLineDash(){},
  stroke(){this.paths.set(this.strokeStyle,this.path)},
  arc(x,y){this.marker=[x,y]},fill(){}
 }
 return {getContext:()=>g}
}
const limits=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
function clearances(root){
 const parts=[]
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh)return
  const bounds=new T.Box3().setFromObject(o,true)
  assert.ok(limits.containsBox(bounds),o.name||o.parent.name)
  for(const [other,box] of parts){
   if(!bounds.intersectsBox(box))continue
   const size=bounds.clone().intersect(box).getSize(new T.Vector3())
   if(Math.min(size.x,size.y,size.z)<1e-6)continue
   // Only the radial dial marks can share an AABB with a knob.
   assert.equal(o.parent,other.parent)
   assert.match(o.parent.name,/旋钮$/)
   const distance=Math.hypot(o.position.x-other.position.x,o.position.y-other.position.y)
   assert.ok(distance>o.geometry.parameters.radiusTop+other.geometry.parameters.radiusTop)
  }
  parts.push([o,bounds])
 })
}
function pick(root,name,offset,index){
 const target=root.getObjectByName(name).localToWorld(new T.Vector3(...offset))
 const camera=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-.22,.15)
 const ray=new T.Raycaster(camera,target.sub(camera).normalize())
 let o=ray.intersectObject(root)[0]?.object
 while(o&&o.userData.slot===undefined)o=o.parent
 assert.equal(o?.userData.slot,index,name)
}
function solderPads(root){
 const tracks=root.getObjectByName('铜箔')
 const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
 // Opposed rays check the actual mating surfaces, including the fillet
 // on the source and the narrow side of each circular terminal.
 function contact(part,x,z){
  ray.set(new T.Vector3(x,-1,z),down)
  const land=ray.intersectObject(tracks)[0]
  ray.set(new T.Vector3(x,-2,z),up)
  const foot=ray.intersectObject(part)[0]
  assert(land&&foot,'缺少铜箔接触面 '+part.name)
  near(land.point.y,foot.point.y,1e-7)
 }
 for(const [name,count] of [['串联电阻',2],['输出电容',2],['探头座',1]]){
  const terminals=root.getObjectByName(name).children.filter(o=>{
   const p=o.geometry?.parameters
   return p?.radiusBottom&&Math.abs(o.position.y-p.height/2-.01)<1e-7
  })
  assert.equal(terminals.length,count)
  for(const terminal of terminals){
   const {x,z}=terminal.getWorldPosition(new T.Vector3()),r=.997*terminal.geometry.parameters.radiusBottom
   for(let i=0;i<72;i++)contact(terminal,x+r*Math.sin(i*Math.PI/36),z+r*Math.cos(i*Math.PI/36))
  }
 }
 const source=root.getObjectByName('信号源'),{x,z}=source.position
 for(const d of [-.04,.04]){
  for(const dx of [.465,.52])contact(source,x+dx,z+d)
  for(const dz of [.38,.417])contact(source,x+d,z+dz)
 }
}
function checkModel(values){
 const q=circuit(values),{root,update,duration}=lab.create(values)
 clearances(root)
 solderPads(root)
 pick(root,'信号源',[0,0,0],0)
 pick(root,'串联电阻',values[1]?[0,.48,0]:[.82,.114,0],1)
 pick(root,'输出电容',values[2]?[0,.535,0]:[.31,.114,0],2)
 pick(root,'探头座',[0,values[3]?.5:.158,0],3)
 pick(root,'时基旋钮',[0,0,.2],4)
 pick(root,'游标旋钮',[0,0,.2],5)
 const wire=root.getObjectByName('探头线')
 assert.equal(Boolean(wire),Boolean(values[3]))
 if(wire){
  const end=wire.localToWorld(wire.geometry.parameters.path.getPoint(1))
  const socket=root.getObjectByName('探头接口').localToWorld(new T.Vector3(0,0,.158))
  near(end.distanceTo(socket),0)
 }
 const face=root.getObjectByName('屏面'),{width,height}=face.geometry.parameters
 const g=face.material.map.image.getContext('2d')
 const dot=root.getObjectByName('回放点'),sweep=root.getObjectByName('扫描线')
 assert.equal(duration,q?Infinity:0)
 assert.equal(Boolean(dot),!!q);assert.equal(Boolean(sweep),!!q)
 if(q){
  const x=p=>79+1100*p,y=v=>424-68*v
  near(g.marker[0],x(q.t/q.span));near(g.marker[1],y(q.sample(q.t).vin))
  near(g.paths.get('#ffbe52').at(-1)[1],y(q.sample(q.span).vin))
  assert.ok(g.labels.includes(lab.solve(values).readings[2][1]))
  for(const [X,Y] of g.paths.get('#4fffea')){
   near(y(q.sample((X-79)/1100*q.span).v),Y,1e-6)
  }
  for(const time of [0,.5,1.25,2.5,4.99999,5,5023.5,0]){
   update(time)
   const p=time%5/5
   near(dot.position.x,sweep.position.x)
   near((dot.position.x/width+.5)*1240,x(p))
   near((.5-dot.position.y/height)*536,y(q.sample(q.span*p).v))
   assert.ok(Math.abs(dot.position.x)+.059<width/2&&Math.abs(dot.position.y)+.059<height/2)
   assert.ok(dot.position.z-.005>sweep.position.z+.002&&sweep.position.z>.002)
  }
 }else{
  update(5000)
  assert.ok(g.labels.includes('等待接入'))
  assert.equal(g.paths.has('#4fffea'),false)
 }
 dispose(root)
}
globalThis.document={createElement:canvas}
try{for(const values of cases.values())checkModel(values)}
finally{delete globalThis.document}
console.log('RC 暂态与示波测量通过',measured,'种有效测量、',idle,'种缺件或关断、',cases.size,'组三维装配、示波轨迹与点选、',investigations.length,'项对照探究。')
