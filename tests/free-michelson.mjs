import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,trace} from '../src/free/michelson.js'
import {dispose} from '../src/primitives.js'
import {benches} from '../src/free-catalog.js'

const near=(a,b,eps=3e-7)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const [yaw,pitch]=benches.michelson.pose
const eye=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
const nm=[0,62.5,75,112.5,125,150,162.5,225,250,300,325,450,500,600,750,900,1000,1200,1500]
const wavelengths=[0,450,500,600,650]
const rounded=n=>Math.round(n*1000)/1000
assert.deepEqual(lab.slots.map(s=>s.name),['光源 λ','动镜位移 d','动臂回光','定臂回光'])
assert.deepEqual(lab.slots[0].options.map(s=>Number(s.match(/\d+/)?.[0]||0)),wavelengths)
assert.deepEqual(lab.slots[1].options,nm.map(d=>d+' nm'))
for(const s of lab.slots.slice(2))assert.deepEqual(s.options,['遮挡','半振幅','全振幅'])

// Independently add the two complex fields at the detector. Contrast
// follows from their maximum and minimum attainable squared moduli.
function reference([s,index,m,f],p=1,offset=0){
 const d=nm[index]*p,lambda=wavelengths[s],A=m/4,B=f/4
 const path=(2*d-offset)*1e-9
 const phase=lambda?2*Math.PI*path/(lambda*1e-9):0
 const I=lambda?(A*Math.cos(phase)+B)**2+(A*Math.sin(phase))**2:0
 const max=(A+B)**2,min=(A-B)**2
 const V=lambda&&max?(max-min)/(max+min):null
 const N=lambda&&A*B?2*d/lambda:null
 return {d,lambda,I,V,N}
}
let total=0,states=0,samples=0,clicks=0
const cases=new Map()
const add=v=>cases.set(v.join(),v)
for(const s of wavelengths.keys())for(const index of nm.keys())for(let m=0;m<=2;m++)for(let f=0;f<=2;f++){
 const v=[s,index,m,f]
 const {readings,headline,detail}=lab.solve(v)
 const {N,d,V,I,lambda}=reference(v)
 const actual=trace(v)
 assert.deepEqual([actual.d,actual.opd,actual.lambda,actual.a,actual.b],[d,2*d,lambda,m/2,f/2])
 near(actual.I,I,1e-12)
 for(const [key,n] of Object.entries({V,N}))n===null?assert.equal(actual[key],null):near(actual[key],n,1e-12)
 assert.deepEqual(readings,[
  ['光程差',2*d+' nm'],['条纹移动',N===null?'—':rounded(N)+' 条'],
  ['可见度',V===null?'—':rounded(V*100)+'%'],['中心光强',rounded(I*100)+'%']
 ])
 if(!lambda)assert.match(headline,/熄灭/)
 else if(!m&&!f)assert.match(headline,/都被遮挡/)
 else if(N===null)assert.match(headline,/只有/)
 else{
  if(Math.abs(N-Math.round(N))<1e-8)assert.match(headline,/最亮/)
  if(Math.abs((N%1)-.5)<1e-8)assert.match(headline,m===f?/相消/:/余光/)
  assert.match(detail,/相位差/)
 }
 if(index===18&&s===1||m===2&&f===2&&s===index%4+1)add(v)
 total++
}
assert.equal(total,855)
for(const {values} of lab.presets)add(values)
add([0,0,0,0])
add([0,16,2,2])

function pick(root,target,slot,value,drag=false){
 for(const camera of [eye,target.clone().setZ(16)]){
  const ray=new T.Raycaster(camera,target.clone().sub(camera).normalize())
  let node=ray.intersectObject(root,true)[0]?.object
  while(node&&node.userData.slot===undefined)node=node.parent
  assert.equal(node?.userData.slot,slot,node?.name)
  assert.equal(node.userData.value,value,node.name)
  assert.equal(Boolean(node.userData.slide),drag,node.name)
  clicks++
 }
}

// Cross each journal through both faces. The screw rotates inside a running
// clearance while the outside of the stationary bush fits its support.
let journalMin=Infinity,journalMax=0,seatError=0,probes=0
function journals(get){
 const shaft=get('动镜微调丝杠'),axis=world(shaft),bushes=get('丝杠支承轴套')
 const nut=bounds(get('动镜传动螺母'))
 const blocks=get('动镜导轨').children.filter(o=>o.geometry?.type==='ExtrudeGeometry')
 assert.equal(blocks.length,2)
 near(world(bushes).distanceTo(axis),0)
 for(const block of blocks){
  const body=bounds(block),x=body.getCenter(new T.Vector3()).x,side=Math.sign(x-axis.x)
  const start=new T.Vector3(x,axis.y,axis.z),along=new T.Vector3(side,0,0)
  assert((side>0?body.min.x-nut.max.x:nut.min.x-body.max.x)>.034,'螺母碰到端部支座')
  for(let i=0;i<80;i++){
   const a=i*Math.PI/40,r=new T.Vector3(0,Math.cos(a),Math.sin(a))
   const out=new T.Raycaster(start,r)
   const back=new T.Raycaster(start.clone().addScaledVector(r,.08),r.clone().negate())
   const bore=out.intersectObject(bushes)[0].distance
   const outside=.08-back.intersectObject(bushes)[0].distance
   const hole=out.intersectObject(block)[0].distance
   const shank=.08-back.intersectObject(shaft)[0].distance
   near(outside,hole)
   const gap=bore-shank
   assert(gap>.00017&&gap<.00046,'丝杠运转间隙 '+gap)
   journalMin=Math.min(journalMin,gap);journalMax=Math.max(journalMax,gap)
   seatError=Math.max(seatError,Math.abs(outside-hole));probes++
  }
  // The handwheel bears against the right flange. End play is on the left.
  start.y+=.037
  const out=new T.Raycaster(start,along)
  const back=new T.Raycaster(start.clone().addScaledVector(along,.12),along.clone().negate())
  const collar=out.intersectObject(shaft)[0].point.x,face=back.intersectObject(bushes)[0].point.x
  near(side*(collar-face),side>0?0:.002)
 }
}

function inspect(v){
 const model=lab.create(v),{root,stops,update,duration}=model
 const get=name=>root.getObjectByName(name),box=name=>bounds(get(name))
 const end=reference(v)
 assert.equal(duration,end.d?6:0)
 assert.equal(stops.length,nm.length)
 root.updateMatrixWorld()
 for(const [i,stop] of stops.entries()){
  near((stop.x-stops[0].x)/(stops.at(-1).x-stops[0].x),nm[i]/1500)
  near(stop.y,stops[0].y)
 }
 near(world(get('目标滑块')).distanceTo(stops[v[1]]),0)
 pick(root,stops[v[1]].clone().setZ(.22),1,undefined,true)
 for(const [i,name] of ['激光器','动镜','动臂挡片','定臂挡片'].entries()){
  const b=box(name)
  pick(root,b.getCenter(new T.Vector3()).setZ(b.max.z),i)
 }
 for(const slot of [0,2,3])for(let i=slot?0:1;i<lab.slots[slot].options.length;i++){
  const key=get(lab.slots[slot].name+i)
  pick(root,key.localToWorld(new T.Vector3(0,0,.1)),slot,i)
 }
 // Check each fixed mounting face and the free space around controls.
 const board=box('光学台')
 const fixed=['激光器','分光器','探测器','定镜','动镜导轨','动臂挡片','定臂挡片','观察仪',...lab.slots.map(s=>s.name)]
 for(const [i,name] of fixed.entries()){
  const b=box(name)
  near(b.min.z,board.max.z)
  for(const other of fixed.slice(i+1))assert(!b.intersectsBox(box(other)),name+' 与 '+other+' 重合')
 }
 const split=world(get('分光膜'))
 const normal=new T.Vector3(0,1,0).applyQuaternion(get('分光膜').getWorldQuaternion(new T.Quaternion()))
 near(new T.Vector3(1,0,0).reflect(normal).distanceTo(new T.Vector3(0,1,0)),0)
 const length=box('定镜反射面').min.y-split.y
 near(box('动镜反射面').min.x-split.x,length)
 near(box('出光面').getCenter(new T.Vector3()).y,split.y)
 near(box('探测器').getCenter(new T.Vector3()).x,split.x)
 const on=Boolean(v[0])
 assert.equal(!!get('入射光'),on)
 assert.equal(!!get('合束光'),on&&!!(v[2]||v[3]))
 if(on){
  near(box('入射光').min.x,box('出光面').max.x)
  near(box('入射光').max.x,split.x)
  if(get('合束光'))near(box('合束光').min.y,box('探测器').max.y)
 }
 for(const [name,axis,slot] of [['动臂','x',2],['定臂','y',3]]){
  assert.equal(!!get(name+'滤片'),v[slot]<2)
  assert.equal(!!get(name+'入光'),on)
  assert.equal(!!get(name+'镜前光'),on&&!!v[slot])
  if(!on)continue
  const incoming=box(name+'入光')
  near(incoming.min[axis],split[axis])
  near(incoming.max[axis],v[slot]?box(name+'镜前光').min[axis]:box(name+'滤片').min[axis])
 }
 const chart=get('中心光强曲线')
 assert.equal(!!chart,!!end.d)
 if(chart){
  const {position}=chart.geometry.attributes
  for(let j=0;j<=360;j++){
   const center=new T.Vector3()
   for(let i=0;i<6;i++)center.add(new T.Vector3().fromBufferAttribute(position,j*7+i))
   center.divideScalar(6)
   near(center.x,1.8*(j/360-.5))
   near((center.y+1.145)/.672,reference(v,j/360).I)
  }
 }
 const {data,width}=get('干涉屏').material.map.image
 assert.equal(width%2,1)
 const frame=()=>[...data,...get('中心光强点').position.toArray(),...get('动镜').position.toArray()]
 const initial=frame()
 for(const p of [0,.125,.25,.5,.611,1,1.4,.125,-1]){
  update(p*duration)
  root.updateMatrixWorld()
  const pos=duration?Math.max(0,Math.min(p,1)):0
  const t=reference(v,pos),mirror=box('动镜反射面')
  near(mirror.min.x-split.x,length+.84*t.d/1500)
  near(box('动镜滑座').min.z,box('导轨台面').max.z)
  if(v[2]===2&&v[3]===2&&[0,16,18].includes(v[1]))journals(get)
  assert(box('动镜滑座').max.x<box('导轨台面').max.x)
  assert(box('动镜').max.x<box('观察仪').min.x)
  if(get('动臂镜前光'))near(box('动臂镜前光').max.x,mirror.min.x)
  if(get('定臂镜前光'))near(box('定臂镜前光').max.y,box('定镜反射面').min.y)
  const dot=get('中心光强点').position
  near(dot.x,1.8*(pos-.5))
  near(dot.x,get('位移游标').position.x)
  near(dot.y,.672*t.I-1.145)
  for(let i=0;i<width;i++){
   const offset=(i-(width-1)/2)*2250/width
   const expected=reference(v,pos,offset).I
   near(data[4*i]/255,expected,.50001/255)
   assert.equal(data[4*i],data[4*i+1])
   assert.equal(data[4*i+1],data[4*i+2])
   samples++
  }
  const labels=get('实时表计').material.map.image.getContext('2d').labels
  assert.deepEqual(labels,[
   '中心 '+rounded(t.I*100)+'%','d  '+rounded(t.d)+' nm','N  '+(t.N===null?'—':rounded(t.N)+' 条')
  ])
  states++
 }
 assert.deepEqual(frame(),initial)
 dispose(root)
}
globalThis.document={createElement(){
 const c={labels:[],clearRect(){this.labels=[]},fillText(str){this.labels.push(str)}}
 return {getContext(){return c}}
}}
try{for(const v of cases.values())inspect(v)}finally{delete globalThis.document}
assert(probes>=3*9*160)
console.log('丝杠轴套',probes,'次径向测量，运转间隙',journalMin.toFixed(7),journalMax.toFixed(7),'外壁贴合误差',seatError.toExponential(2))
console.log('迈克耳孙干涉仪通过 · '+total+' 种搭配 · '+states+' 次演示定位 · '+clicks+' 次点选 · '+samples+' 个条纹光强样本')
