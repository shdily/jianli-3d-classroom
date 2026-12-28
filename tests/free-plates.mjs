import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure} from '../src/free/plates.js'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=3e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new T.Vector3())
const round=x=>Math.round(x*1000)/1000
const units=['pF','pC','V','kV/m']
const labels=['电容','带电量','板间电压','电场强度']
const times=[-1,0,.5,1,1.02,1.5,2,3,4.21,5,6,9,2.5,0]
assert.equal(lab.clockScale,1)
assert.deepEqual(lab.slots.map(s=>s.options.length),[5,4,5,4,2])
assert.deepEqual(lab.slots[0].options.slice(1).map(parseFloat),[100,200,300,400])
assert.deepEqual(lab.slots[1].options.map(parseFloat),[1,2,3,4])
assert.deepEqual(lab.slots[2].options.map(parseFloat),[0,3,6,9,12])
assert.deepEqual(lab.slots[3].options.map(parseFloat),[1,2,3,4])
assert.deepEqual(lab.slots[4].options,['保持连接','充后断开'])

// SI reference, starting with the normal electric displacement D. When
// isolated, D scales inversely with area even while the gap changes.
function reference([s,d,u,k,off],t){
 const p=Math.max(0,Math.min(1,(t-2)/4))
 const S=.02*(1-p)+s*.01*p,dist=.002*(1-p)+(d+1)*.001*p
 const source=3*u*Math.max(0,Math.min(t,1))
 const e0=8.85e-12,e=e0*(1+k*p),isolated=!!off&&t>1
 const D=isolated?e0*(source/.002)*(.02/S):e*(source/dist)
 const E=D/e,Q=D*S,U=E*dist,C=e*S/dist
 return {isolated,epsilon:e/e0,area:1e4*S,gap:1000*dist,meters:[1e12*C,1e12*Q,U,E/1000]}
}
const layouts=new Map()
const add=v=>layouts.set(v.join(),v)
let runs=0,idle=0,frames=0,picks=0
for(let s=0;s<5;s++)for(let d=0;d<4;d++)for(let u=0;u<5;u++){
 for(let k=0;k<4;k++)for(let off=0;off<2;off++){
  const v=[s,d,u,k,off]
  const {readings,headline}=lab.solve(v)
  assert.deepEqual(readings.map(r=>r[0]),labels)
  if(!s){
   assert.equal(headline,'待装配')
   assert.equal(measure(v).duration,0)
   assert(readings.every(r=>r[1]==='—'))
   idle++
   continue
  }
  assert(headline.includes(off?'断开':'连接'))
  for(const t of times){
   const m=measure(v,t),ref=reference(v,t)
   assert.equal(m.duration,6)
   assert.equal(m.isolated,ref.isolated)
   for(const key of ['epsilon','area','gap'])near(m[key],ref[key])
   for(const [i,x] of [m.capacitance,m.charge,m.voltage,m.field].entries()){
    near(x,ref.meters[i],3e-10)
    if(t===6)assert.equal(readings[i][1],round(ref.meters[i])+' '+units[i],v.join())
   }
   assert(m.field<=12+1e-10&&m.field>=0)
  }
  if(k===(s+d)%4&&u===(s+d+off)%5)add(v)
  runs++
 }
}
assert.deepEqual([runs,idle],[640,160])
for(const item of lab.presets)add(item.values)
add([1,0,4,3,0]) // largest field and charge density on the smallest plates
add([4,0,4,3,0]) // largest total charge
add([1,3,4,0,1]) // 48 V after opening
add([1,1,4,1,0]) // non-monotonic charge when changing two conditions
add([0,3,4,3,1])

const cameras=[new T.PerspectiveCamera(30,1.6,.04,98),new T.OrthographicCamera(-1,1,1,-1,.04,98)]
for(const [i,camera] of cameras.entries()){
 Museum.prototype.aim.call({camera,yaw:i?0:.17,pitch:i?0:.13,lab:true,distance:16,
  focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7},dimensions:[960,600]})
}
function pick(root,target,slot,value,drag=false){
 for(const camera of cameras){
  const p=target.clone().project(camera),ray=new T.Raycaster()
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  ray.setFromCamera(p,camera)
  let o=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  assert.equal(o?.userData.slot,slot,'槽位 '+slot+' 选中 '+o?.name)
  assert.equal(o.userData.value,value,o.name)
  assert.equal(!!o.userData.slide,drag,o.name)
  picks++
 }
}
function inspect(v){
 const [s,d,,,off]=v
 const {root,update,stops,duration}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 const bounds=name=>new T.Box3().setFromObject(get(name),true)
 root.updateMatrixWorld(true)
 assert.equal(duration,s?6:0)
 assert.equal(stops.length,4)
 near(stops[d].distanceTo(world(get('板间距滑块'))),0)
 pick(root,stops[d],1,undefined,true)
 for(let i=0;i<4;i++){
  near(stops[i].y,stops[0].y)
  near(stops[i].x-stops[0].x,i*(stops[1].x-stops[0].x))
  for(const [slot,name,index] of [[0,'正对面积',i+1],[1,'间距档',i+1],[3,'相对介电常数',i]]){
   pick(root,world(get(name+index)),slot,slot===0?i+1:i)
  }
 }
 for(let i=0;i<=4;i++)pick(root,world(get('电压档'+3*i)),2,i)
 const board=bounds('底座'),window=bounds('观察窗'),rail=bounds('板间距')
 const power=bounds('电源箱'),meter=bounds('测量箱')
 for(const part of [power,meter,window,rail])near(part.min.z,board.max.z)
 assert(rail.max.y<window.min.y)
 for(const part of [window,rail])assert(part.min.x>power.max.x&&part.max.x<meter.min.x)
 const needle=get('场强指针')
 const screen=get('数显屏').material.map.image.getContext('2d')
 assert.equal(!!get('左极板'),!!s)
 assert.equal(!!get('电场'),!!s)
 assert.equal(needle.visible,!!s)
 // Even an empty bench needs an axle between the dial boss and the cap.
 // Probe only fixed hardware so the needle cannot bridge a missing axle.
 const pivot=world(needle)
 for(const dz of [-.009,0,.009])for(const side of [-1,1]){
  const origin=pivot.clone().add(new T.Vector3(.14*side,0,dz))
  const ray=new T.Raycaster(origin,new T.Vector3(-side,0,0),0,.14)
  const contact=ray.intersectObjects(needle.parent.children,false)[0]
  assert(contact,'场强表转轴断开')
  near(Math.abs(contact.point.x-pivot.x),.024)
 }
 if(!s){
  assert(get('状态待装板').visible)
  assert.equal(screen.labels.filter(x=>x==='—').length,4)
  dispose(root)
  return
 }
 const matrix=new T.Matrix4(),vec=new T.Vector3()
 for(const t of times){
  update(t)
  root.updateMatrixWorld(true)
  const m=measure(v,t)
  const digits=[m.capacitance,m.charge,m.voltage,m.field]
  const expected=[3,2,1,0].flatMap(i=>['CQUE'[i],String(round(digits[i])),units[i]])
  assert.deepEqual(screen.labels,expected)
  near(6*(1-needle.rotation.z/1.08),m.field)
  // Clearance around the axle and material on both sides of its bore
  // must persist through a full sweep and when seeking backwards.
  for(const dx of [-.036,-.0245,0,.0245,.036]){
   const origin=pivot.clone().add(new T.Vector3(dx,0,.055))
   const ray=new T.Raycaster(origin,new T.Vector3(0,0,-1))
   assert.equal(ray.intersectObject(needle,true).length>0,Math.abs(dx)>.025)
  }
  assert.equal(get('状态断开').visible,m.isolated)
  assert.equal(get('状态接通').visible,!m.isolated)
  for(const name of ['正极','负极']){
   const blade=get(name+'闸刀'),contact=bounds(name+'触点')
   const knife=bounds(name+'刀片')
   assert.equal(blade.rotation.z>0,m.isolated)
   if(m.isolated)assert(knife.max.y>contact.max.y)
   else near(knife.min.y,contact.max.y)
   if(t===0||t===6)pick(root,world(blade),4,1-off)
  }
  assert(bounds('负极刀片').max.y<bounds('正极触点').min.y)
  assert(bounds('正极刀片').max.y<bounds('充电电压').min.y)
  const l=bounds('左极板'),r=bounds('右极板'),insulator=bounds('电介质')
  const h=l.max.y-l.min.y,depth=l.max.z-l.min.z
  near((r.min.x-l.max.x)/.738,m.gap)
  near(h*depth/(1.7*.85)*100,m.area,1e-5)
  near(insulator.min.x,l.max.x)
  near(insulator.max.x,r.min.x)
  assert.equal(get('电介质').visible,m.epsilon>1)
  for(const axis of ['y','z'])for(const face of ['min','max']){
   near(l[face][axis],r[face][axis])
   near(l[face][axis],insulator[face][axis])
  }
  assert(l.min.y>rail.max.y&&l.min.z>window.max.z)
  const joints=[power,bounds('左轴座'),bounds('左伸缩杆'),bounds('左板接头'),l,insulator,
   r,bounds('右板接头'),bounds('右伸缩杆'),bounds('右轴座'),meter]
  for(let i=1;i<joints.length;i++)near(joints[i-1].max.x,joints[i].min.x)
  for(const [i,name] of ['正电荷','负电荷'].entries()){
   const charges=get(name)
   assert.equal(charges.visible,m.charge>0)
   if(!charges.visible)continue
   for(let j=0;j<charges.count;j++){
    charges.getMatrixAt(j,matrix)
    vec.setFromMatrixPosition(matrix).applyMatrix4(charges.matrixWorld)
    const margin=matrix.getMaxScaleOnAxis()/2
    assert(vec.y-margin>l.min.y&&vec.y+margin<l.max.y)
    if(j<7)near(vec.z,l.max.z+.027)
    else{
     near(vec.x,i?r.min.x:l.max.x)
     assert(vec.z-margin>l.min.z&&vec.z+margin<l.max.z)
    }
   }
  }
  assert.equal(get('电场').visible,m.field>0)
  let bottom=l.min.y
  for(let j=0;j<7;j++){
   const arrow=bounds('箭头'+j),line=bounds('场线'+j)
   near(line.max.x,arrow.min.x)
   near(12*((get('场线'+j).scale.x-.009)/.033)**2,m.field)
   assert(line.min.x>l.max.x&&arrow.max.x<r.min.x)
   assert(arrow.min.y>bottom&&arrow.max.y<l.max.y)
   assert(arrow.min.z>l.min.z&&arrow.max.z<l.max.z)
   bottom=arrow.max.y
  }
  if(t===6){
   for(const part of [l,r])pick(root,part.getCenter(new T.Vector3()).setZ(part.max.z),0)
   if(m.field)pick(root,world(get('场线3')),3)
  }
  frames++
 }
 dispose(root)
}
globalThis.document={createElement(){
 const ctx={labels:[],clearRect(){this.labels=[]},fillText(s){this.labels.push(s)}}
 return {getContext:()=>ctx}
}}
try{for(const v of layouts.values())inspect(v)}finally{delete globalThis.document}
console.log('平行板电容器通过',runs,'组实验、',idle,'组待装配、',layouts.size,'套模型、',frames,'帧几何和表计、',picks,'次点选。')
