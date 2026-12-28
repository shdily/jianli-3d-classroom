import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/geartrain.js'
import {benches} from '../src/free-catalog.js'
import {dispose} from '../src/primitives.js'

const teeth=[0,12,16,18,24],laps=[1,2,3,4,6],tau=2*Math.PI
const dir=['顺时针','逆时针']
const names=['主动轮','中间轮','从动轮']
const near=(a,b,eps=4e-7)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const layouts=new Map(),profiles=new Set()
let cases=0,poses=0,contacts=0

// Propagate motion one mesh at a time, skipping any missing wheels.
function reference([a,b,c,d,l]){
 const counts=[teeth[a],teeth[b],teeth[c]]
 let last=counts[0],amount=last?laps[l]*(d?1:-1):0
 const turns=counts.map((n,i)=>{
  if(!n)return 0
  if(i)amount*=-last/n
  last=n
  return amount
 })
 return {counts,turns,duration:2.4*Math.abs(turns[0])}
}
function enumerate(v=[]){
 if(v.length<lab.slots.length){
  for(const i of lab.slots[v.length].options.keys())enumerate([...v,i])
  return
 }
 const {counts,turns}=reference(v)
 const {headline,detail,readings}=lab.solve(v)
 const output=!counts[2]?'—':!turns[2]?'静止':dir[+(turns[2]>0)]
 assert.deepEqual(readings,[
  ...turns.map((n,i)=>[names[i],Math.round(Math.abs(n)*100)/100+' 圈']),
  ['从动轮转向',output]
 ])
 if(turns[2])assert(headline.includes(output))
 const shown=Math.abs(turns[2]||turns[1]||0)
 assert.equal(detail.includes('约转'),Math.abs(Math.round(shown*100)/100-shown)>1e-7)
 if(turns[0])assert(detail.includes(' '+counts[0]*Math.abs(turns[0])+' 个齿'))
 const sum=v[0]+v[1]+v[2]
 if(v[3]===sum%2&&v[4]===sum%laps.length)layouts.set(v.join(),v)
 cases++
}
assert.deepEqual(lab.slots.map(s=>s.name),['主动轮齿数','中间轮齿数','从动轮齿数','主动轮转向','主动轮圈数'])
for(const s of lab.slots.slice(0,3))assert.deepEqual(s.options.slice(1),teeth.slice(1).map(n=>n+' 齿'))
assert.deepEqual(lab.slots[3].options,dir)
assert.deepEqual(lab.slots[4].options,laps.map(n=>n+' 圈'))
enumerate()
assert.equal(cases,1250)
assert.equal(layouts.size,125)
for(const {values} of lab.presets)layouts.set(values.join(),values)

// Take the first closed loop from the actual teeth sidewalls. Later
// loops are the central bore and the six cutouts through the wheel.
function contour(plate,n){
 const {attributes:{position:p},groups:[,wall]}=plate.geometry
 const points=[]
 for(let j=wall.start;j<wall.start+wall.count;j+=6){
  const a=new T.Vector3().fromBufferAttribute(p,j),b=new T.Vector3().fromBufferAttribute(p,j+1)
  if(!points.length)points.push(a)
  assert(points.at(-1).equals(a))
  points.push(b)
  if(b.equals(points[0]))break
 }
 assert(points.at(-1).equals(points[0]))
 const radii=points.map(p=>Math.hypot(p.x,p.y))
 const tip=Math.max(...radii),m=2*tip/(n+2),pitch=m*n/2
 near(Math.min(...radii),pitch-1.25*m)
 assert.equal(radii.filter((r,i)=>r>pitch&&radii[i-1]<=pitch).length,n)
 return {points,tip,m,pitch}
}

// Only neighbouring flanks within the overlap of the two tip circles
// can touch. Reject edge crossings and check for a near-contact at
// every sample so that widely separated wheels cannot pass this test.
function edges({plate,points},sign,limit){
 const edges=[]
 let a
 for(const point of points){
  const b=point.clone().applyMatrix4(plate.matrixWorld)
  if(a&&Math.max(sign*a.x,sign*b.x)>=sign*limit){
   edges.push(new T.Line3(a,b))
  }
  a=b
 }
 return edges
}
const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y)
const temp=new T.Vector3()
const distance=(e,p)=>e.closestPointToPoint(p,true,temp).distanceTo(p)
function checkContact(left,right){
 const eps=left.m*.01
 const first=edges(left,1,right.rotor.position.x-right.tip-eps)
 const second=edges(right,-1,left.rotor.position.x+left.tip+eps)
 let gap=Infinity
 for(const edge of first)for(const other of second){
  const {start:a,end:b}=edge,{start:c,end:d}=other
  if(Math.min(a.x,b.x)>Math.max(c.x,d.x)+eps||Math.min(c.x,d.x)>Math.max(a.x,b.x)+eps||
     Math.min(a.y,b.y)>Math.max(c.y,d.y)+eps||Math.min(c.y,d.y)>Math.max(a.y,b.y)+eps)continue
  assert(!(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0),'相邻齿面穿插')
  gap=Math.min(gap,distance(edge,c),distance(edge,d),distance(other,a),distance(other,b))
 }
 assert(gap<eps,'齿面脱开 '+gap)
 contacts++
}

function checkControls(root,wheels){
 const ray=new T.Raycaster()
 const [yaw,pitch]=benches.geartrain.pose
 const eye=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
 function pick(node,point,slot){
  const target=node.localToWorld(point)
  for(const origin of [eye,target.clone().setZ(16)]){
   ray.set(origin,target.clone().sub(origin).normalize())
   let hit=ray.intersectObject(root,true)[0]?.object
   while(hit&&hit.userData.slot===undefined)hit=hit.parent
   assert.equal(hit?.userData.slot,slot,node.name)
  }
 }
 for(const [i,s] of lab.slots.entries())pick(root.getObjectByName(s.name),new T.Vector3(0,0,.082),i)
 for(const {i,rotor,dot,arrow} of wheels){
  pick(rotor,new T.Vector3(0,0,.319),i)
  pick(dot,new T.Vector3(0,0,.011),4)
  if(arrow)pick(arrow,new T.Vector3(.34,-.055,.0085),3)
 }
}

// Look through both upper cutouts from behind. The tracer stem must fit
// between them, leaving a web of material on either side of the stem.
function checkTracer(plate,trace){
 const ray=new T.Raycaster()
 const holes=plate.geometry.parameters.shapes.holes.map(h=>h.curves[0]).filter(h=>h.aY>.1)
 assert.equal(holes.length,2)
 for(const {aX,aY,xRadius} of holes){
  const edge=aX-Math.sign(aX)*xRadius
  for(const offset of [-.003,.0001]){
   const p=plate.localToWorld(new T.Vector3(edge+Math.sign(aX)*offset,aY,-1))
   ray.set(p,new T.Vector3(0,0,1))
   assert.equal(!!ray.intersectObject(plate)[0],offset<0)
   assert(!ray.intersectObject(trace,true).length,'示踪标伸入齿盘减重孔')
  }
 }
}

// Probe just inside all six flats: any slit beside the recessed floor
// exposes the shaft end a further .025 behind it.
function checkSocket(nut,rotor){
 const ray=new T.Raycaster(),p=nut.geometry.attributes.position
 let inner=Infinity
 for(let i=0;i<p.count;i++)inner=Math.min(inner,Math.hypot(p.getX(i),p.getY(i)))
 const r=inner*Math.cos(Math.PI/6)-.00005
 const direction=new T.Vector3(0,0,-1).transformDirection(nut.matrixWorld)
 for(let i=0;i<6;i++){
  const a=(i+.5)*tau/6
  ray.set(nut.localToWorld(new T.Vector3(r*Math.cos(a),r*Math.sin(a),1)),direction)
  near(ray.intersectObject(rotor,true)[0].distance,1-.025)
 }
}

function inspect(v){
 const {counts,turns,duration}=reference(v),model=lab.create(v)
 const {root,update}=model,get=name=>root.getObjectByName(name),wheels=[]
 near(model.duration,duration)
 root.updateMatrixWorld()
 const bounds=box(root)
 near(box(get('底座')).max.y,box(get('台面')).min.y)
 near(box(get('台面')).max.y,box(get('轴座滑轨')).min.y)
 assert(new T.Box3(new T.Vector3(-4,-2.4,-1.2),new T.Vector3(4,2.4,1.2)).containsBox(bounds))
 for(const [i,n] of counts.entries()){
  const rotor=get('转轮'+i),plate=get('齿盘'+i),dot=get('亮点'+i),arrow=get('转向箭头'+i)
  for(const part of [rotor,plate,dot,get('支架'+i),get('转向牌'+i)])assert.equal(!!part,!!n)
  if(!n)continue
  assert.equal(!!arrow,!!turns[i])
  if(arrow)near(Math.cos(arrow.rotation.y),-Math.sign(turns[i]))
  const wheel={i,n,rotor,plate,dot,arrow,...contour(plate,n)}
  checkTracer(plate,get('示踪标'+i))
  checkSocket(get('螺帽'+i),rotor)
  checkSocket(get('轴尾螺帽'+i),rotor)
  const prev=wheels.at(-1)
  if(prev){
   near(prev.m,wheel.m)
   near(rotor.position.x-prev.rotor.position.x,prev.pitch+wheel.pitch)
   near(rotor.position.y,prev.rotor.position.y)
   near(rotor.position.z,prev.rotor.position.z)
   for(const name of ['支架','转向牌'])assert(box(get(name+prev.i)).max.x<box(get(name+i)).min.x)
  }
  assert(rotor.position.y-wheel.tip>box(get('轴座滑轨')).max.y)
  assert(rotor.position.y+wheel.tip<box(get('转向横梁')).min.y)
  const shaft=get('轮轴'+i),r=shaft.geometry.parameters.radiusTop
  near(box(shaft).min.z,box(get('轴承座'+i)).min.z)
  near(box(shaft).max.z,box(get('螺帽'+i)).min.z)
  for(const name of ['轴承座','轴承','轴承盖'])assert(get(name+i).geometry.parameters.points[0].x>r)
  for(const name of ['轴肩','轮毂盖','压套'])near(get(name+i).geometry.parameters.points[0].x,r)
  const stack=['轴承座','轴承','轴承盖','轴肩','齿盘','轮毂盖','压套','螺帽'].map(name=>box(get(name+i)))
  for(let j=1;j<stack.length;j++)near(stack[j].min.z,stack[j-1].max.z)
  wheels.push(wheel)
 }
 checkControls(root,wheels)
 for(const t of [0,.25,1/3,1,1.3,.12,0]){
  update(t*duration)
  root.updateMatrixWorld()
  for(const {rotor,dot,i} of wheels){
   const angle=Math.min(1,t)*tau*turns[i]
   near(rotor.rotation.z,angle)
   const delta=dot.getWorldPosition(new T.Vector3()).sub(rotor.position)
   near(delta.x,-dot.position.y*Math.sin(angle))
   near(delta.y,dot.position.y*Math.cos(angle))
  }
  poses++
 }
 for(let j=1;j<wheels.length;j++){
  const left=wheels[j-1],right=wheels[j]
  checkContact(left,right)
  const key=[left.n,right.n,j].join()
  if(!duration||profiles.has(key))continue
  profiles.add(key)
  // An entire tooth pitch repeats the contact geometry. Cover both
  // possible phases, with and without a preceding gear.
  for(let k=1;k<=96;k++){
   update(k/96*2.4/counts[0])
   root.updateMatrixWorld()
   checkContact(left,right)
  }
  update(0)
  root.updateMatrixWorld()
 }
 dispose(root)
}
for(const v of layouts.values())inspect(v)
assert.equal(profiles.size,32)
console.log('齿轮工坊通过 · '+cases+' 种搭配 · '+layouts.size+' 组装配 · '+poses+' 次联动与复位 · '+contacts+' 次齿面间隙检查')
