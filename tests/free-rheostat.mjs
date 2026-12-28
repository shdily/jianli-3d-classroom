import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/rheostat.js'
import {benches} from '../src/free-catalog.js'
import {dispose} from '../src/primitives.js'

const pairs=['AC','BC','AD','BD','AB','CD'],scale=[0,25,50,75,100]
const volts=[1.5,3,4.5,6],loads=[5,10,15,20],ranges=[10,20,40]
const near=(a,b,eps=5e-7)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const center=o=>box(o).getCenter(new T.Vector3())
const world=o=>o.getWorldPosition(new T.Vector3())
function flush(o,point,normal){
 const ray=new T.Raycaster(point.clone().add(normal),normal.clone().negate())
 near(ray.intersectObject(o)[0]?.distance,1)
}
const layouts=new Map(),speeds=new Map()
let combinations=0,frames=0,picks=0

// Work in half-volts and half-ohms. Round the exact rational value
// half up, including the 0.1125 W and 0.3375 W boundary cases.
const display=(n,d,unit)=>Math.floor((2000*n+d)/(2*d))/1000+' '+unit
function reference([closed,w,p,u,r,m]){
 const quarters=[p,4-p,p,4-p,4,0][w]
 const U=closed?2*volts[u]:0,R=quarters*ranges[m]/2,L=2*loads[r],D=R+L
 return {U,R,L,D,current:U/D,quarters}
}
function verify(v=[]){
 if(v.length<lab.slots.length){
  for(const i of lab.slots[v.length].options.keys())verify([...v,i])
  return
 }
 const [closed,w]=v,{U,R,L,D,current}=reference(v)
 const {headline,detail,readings}=lab.solve(v)
 assert.deepEqual(readings,[
  ['接入电阻',display(R,2,'Ω')],['电路电流',display(U,D,'A')],
  ['负载电压',display(U*L,2*D,'V')],['变阻器功率',display(U*U*R,2*D*D,'W')]
 ],v.join())
 assert(detail.startsWith(pairs[w]))
 assert(detail.includes(['左段','右段','左段','右段','整段','金属杆'][w]))
 if(!closed)assert.match(headline,/断开.*零/)
 else{
  assert(detail.includes('变阻器两端电压为 '+display(U*R,2*D,'V')))
  assert(detail.includes('定值电阻的功率为 '+display(U*U*L,2*D*D,'W')))
  assert.equal(headline.includes('超过'),current>.6)
  assert.equal(headline.includes('达到'),current===.6)
  if(current>.6)assert(detail.includes('断开'))
  else if(current<.6&&w>=4)assert(headline.includes('无法调节'))
 }
 combinations++
}
assert.deepEqual(lab.slots.map(s=>s.name),['开关','接线柱','滑片位置','电源电压','定值电阻','变阻器全阻'])
assert.deepEqual(lab.slots.map(s=>s.options),[
 ['断开','闭合'],pairs,scale.map(n=>n+'%'),volts.map(n=>n+' V'),loads.map(n=>n+' Ω'),ranges.map(n=>n+' Ω')
])
verify()
assert.equal(combinations,2880)

// Check the real tube vertices at the lead joints and colour changes.
// A coincident centreline alone would miss tilted or twisted seams.
function ring(mesh,last){
 const {attributes:{position},parameters:{radialSegments:n}}=mesh.geometry
 const offset=last?position.count-n-1:0
 return Array.from({length:n},(_,i)=>mesh.localToWorld(new T.Vector3().fromBufferAttribute(position,offset+i)))
}
function join(a,b){
 assert.equal(a.length,b.length)
 for(const p of a)near(Math.min(...b.map(q=>p.distanceTo(q))),0)
}

function checkWinding(get,stops,v){
 const [,w,p]=v,{quarters}=reference(v)
 const core=get('瓷筒'),axis=center(core),radius=core.geometry.parameters.radiusTop
 const brush=box(get('电刷')),wire=get('变阻器').children.filter(o=>o.name.endsWith('绕线'))
 const start=stops[0].x,span=stops[4].x-start
 let last=ring(get('线头A'),false),turns=0,active=0,contact=false
 for(const mesh of wire){
  join(last,ring(mesh,false))
  last=ring(mesh,true)
  const {attributes:{position},parameters:{path,radialSegments:n,tubularSegments:count,radius:gauge}}=mesh.geometry
  const from=path.getPoint(0),to=path.getPoint(1)
  near(from.x,start+span*turns/32)
  const length=32*(to.x-from.x)/span
  assert(span/32>2*gauge,'相邻绕线相交')
  const orange=mesh.name==='接入绕线'
  assert.equal(mesh.material.color.getHexString(),orange?'ff821e':'839bae')
  if(orange){
   near(from.x,w===1||w===3?stops[p].x:start)
   active+=length
  }
  // The two rings bounding each strip must lie on or beyond the same
  // tangent plane of the porcelain cylinder. This also tests the chords
  // between samples, where a faceted winding is closest to the drum.
  const point=new T.Vector3()
  for(let j=0;j<count;j++){
   const mid=path.getPoint((j+.5)/count).sub(axis).setX(0).normalize()
   const angle=2*Math.PI*(turns+length*(j+.5)/count)
   near(mid.y,Math.cos(angle));near(mid.z,Math.sin(angle))
   let gap=Infinity
   for(let k=0;k<2*(n+1);k++){
    point.fromBufferAttribute(position,j*(n+1)+k).applyMatrix4(mesh.matrixWorld)
    assert(point.y<=brush.min.y+5e-7)
    if(brush.distanceToPoint(point)<5e-7)contact=true
    gap=Math.min(gap,point.sub(axis).dot(mid)-radius)
   }
   near(gap,0)
  }
  turns+=length
 }
 join(last,ring(get('线头B'),false))
 near(turns,32);near(active,quarters*8)
 assert(contact,'电刷未接触绕线')
 for(const [i,n] of ['A','B'].entries()){
  const lead=box(get('线头'+n)),lug=box(get('铜座'+n))
  near(lead.min.y,lug.max.y)
  near(lead.max.y,brush.min.y)
  const stack=[lug,box(get('轴套'+n)),box(get('瓷肩'+n)),box(core)]
  if(i)stack.reverse()
  for(let j=1;j<stack.length;j++)near(stack[j-1].max.x,stack[j].min.x)
 }
}

function checkSlider(get,stops,index){
 const handle=get('滑片手柄'),sleeve=get('滑套'),rod=get('金属杆')
 assert.equal(handle.userData.slide,true)
 assert.equal(handle.userData.slot,2)
 assert.equal(stops.length,5)
 near(world(handle).distanceTo(stops[index]),0)
 for(const [i,stop] of stops.entries()){
  const key=get('刻度'+scale[i])
  near(world(key).x,stop.x)
  assert.equal(key.userData.value,i)
  near(stop.x,stops[0].x+(stops[4].x-stops[0].x)*i/4)
  near(stop.y,world(rod).y)
 }
 near(world(sleeve).y,world(rod).y)
 near(world(sleeve).z,world(rod).z)
 const positions=sleeve.geometry.attributes.position,bore=new Set()
 for(let j=0;j<positions.count;j++){
  const x=positions.getX(j),y=positions.getY(j)
  if(Math.hypot(x,y)>.1)continue
  near(Math.hypot(x,y),rod.geometry.parameters.radiusTop)
  bore.add(Math.round(Math.atan2(y,x)*96/(2*Math.PI)))
 }
 assert.equal(bore.size,rod.geometry.parameters.radialSegments)
 const stem=get('握把轴')
 for(const dy of [-1,0,1]){
  const point=world(stem).setZ(box(stem).min.z)
  point.y+=dy*stem.geometry.parameters.radiusTop
  flush(sleeve,point,new T.Vector3(0,0,1))
 }
 near(box(rod).min.x,box(get('铜座C')).max.x)
 near(box(rod).max.x,box(get('铜座D')).min.x)
 for(const [side,sockets] of [['左','AC'],['右','BD']]){
  const support=box(get(side+'立架'))
  assert(support.max.y<box(get('刻度板')).min.y)
  for(const n of sockets)near(support.max.z,box(get('铜座'+n)).min.z)
 }
 for(const [axis,names] of [['y',['电刷','刷臂','滑套','滑片指针']],['z',['滑套','握把轴','滑片握把']]]){
  let prev
  for(const name of names){
   const b=box(get(name))
   near((b.min.x+b.max.x)/2,stops[index].x)
   if(prev)near(prev.max[axis],b.min[axis])
   prev=b
  }
 }
 assert(box(get('滑片指针')).max.y<box(get('刻度板')).min.y)
}

// The face must support the actual spindle perimeter and extreme ticks,
// not just the centre of each part on a rounded rectangular panel.
function checkMeter(get){
 const dial=get('电流表'),needle=get('电流指针'),spindle=get('表轴')
 const plate=dial.children.find(o=>o.geometry?.type==='BoxGeometry'&&o.position.z===.1425)
 const pivot=world(needle),base=pivot.clone().setZ(box(spindle).min.z),normal=new T.Vector3(0,0,1)
 for(let i=0;i<48;i++){
  const a=Math.PI*2*(i+.25)/48
  flush(plate,base.clone().add(new T.Vector3(.068*Math.sin(a),.068*Math.cos(a),0)),normal)
 }
 for(const a of [-1.02,0,1.02])for(const side of [-.016,.016]){
  const x=.655*Math.sin(a)+side*Math.cos(a),y=.655*Math.cos(a)-side*Math.sin(a)
  flush(plate,base.clone().add(new T.Vector3(x,y,0)),normal)
 }
 // Probe the bore and the metal pin at every dial angle in the layouts.
 for(let j=0;j<8;j++){
  const a=Math.PI*2*(j+.317)/8,d=new T.Vector3(Math.cos(a),Math.sin(a),0)
  const inside=new T.Raycaster(pivot,d,0,.05).intersectObject(needle,true)[0]
  const outside=new T.Raycaster(pivot.clone().addScaledVector(d,.055),d.clone().negate(),0,.05)
   .intersectObject(dial,true).find(hit=>hit.object.parent===dial)
  assert(inside&&outside)
  const gap=inside.distance+outside.distance-.055
  assert(gap>.00085&&gap<.0011)
 }
}
function checkCircuit(get,v){
 const [closed,w]=v,{current}=reference(v)
 const modules=['直流电源','刀开关','定值负载','电流表'].map(get)
 const studs=modules.flatMap(m=>['左接点','右接点'].map(n=>m.getObjectByName(n)))
 const pins=studs.map(box)
 const pin=(p,i,side)=>{
  near(p.x,pins[i][side].x)
  near(p.y,pins[i].getCenter(new T.Vector3()).y)
  assert(p.z-.048>=pins[i].min.z&&p.z+.048<=pins[i].max.z)
  const normal=new T.Vector3(side==='min'?-1:1,0,0)
  for(const dy of [-.048,0,.048])flush(studs[i],p.clone().setY(p.y+dy),normal)
 }
 for(let i=1;i<=3;i++){
  const {path}=get('串联线'+i).geometry.parameters
  pin(path.getPoint(0),2*i,'min')
  pin(path.getPoint(1),2*i-1,'max')
 }
 const blade=get('闸刀'),pivot=pins[2].getCenter(new T.Vector3()),tip=pins[3].getCenter(new T.Vector3())
 near(world(blade).distanceTo(pivot.setZ(pins[2].max.z)),0)
 near(box(get('刀片')).min.z,pins[3].max.z)
 const local=blade.worldToLocal(tip.setZ(pins[3].max.z))
 assert.equal(Math.abs(local.y)<.056,!!closed)
 assert.equal(blade.userData.value,1-closed)
 const needle=get('电流指针')
 near(box(get('表轴')).max.z,box(needle).min.z)
 near(box(get('表轴帽')).min.z,box(needle).max.z)
 near(needle.rotation.z,1.02-2.04*current/1.2)
 assert.equal(needle.children[0].material.color.getHexString()==='ff635a',current>.6)

 const cables=[],sockets=[...'ABCD'].map(n=>box(get('铜座'+n)))
 const obstacles=[...get('变阻器').children,...['滑片','闸刀','上导杆','铭牌1','铭牌2','铭牌5'].map(get)].map(box)
 for(const [i,n] of [...'ABCD'].entries()){
  const wire=get('外接线'+n),cap=get('端帽'+n)
  assert.equal(!!wire,pairs[w].includes(n))
  if(!wire){assert.equal(cap.material.color.getHexString(),'153952');continue}
  const {path,radius,tubularSegments}=wire.geometry.parameters
  assert(cap.material.color.equals(wire.material.color))
  const positive=wire.material.color.getHexString()==='e44038'
  if(!positive)assert.equal(wire.material.color.getHexString(),'1581c9')
  const socket=path.getPoint(+positive),terminal=sockets[i]
  if(Math.abs(socket.x-world(cap).x)<1e-6)near(socket.y,terminal.min.y)
  else{
   near(socket.x,socket.x<0?terminal.min.x:terminal.max.x)
   near(socket.y,world(cap).y)
  }
  assert(socket.z-radius>terminal.min.z&&socket.z+radius<terminal.max.z)
  pin(path.getPoint(+!positive),positive?0:7,positive?'min':'max')
  const points=Array.from({length:tubularSegments+1},(_,j)=>path.getPointAt(j/tubularSegments))
  for(const p of points){
   for(const obstacle of obstacles)assert(obstacle.distanceToPoint(p)>radius,n+' 导线碰到器件')
   for(const [j,b] of sockets.entries())if(i!==j)assert(b.distanceToPoint(p)>radius,n+' 误接其他柱')
   for(const [j,b] of pins.entries())if(j!==(positive?0:7))assert(b.distanceToPoint(p)>radius)
  }
  cables.push({positive,points,radius})
 }
 const [a,b]=cables
 assert.notEqual(a.positive,b.positive)
 for(const p of a.points)for(const q of b.points)assert(p.distanceTo(q)>a.radius+b.radius,'两根外接线相交')
 return cables
}

// Check the actual nearest surface, including the handle's raised ribs.
// The general click handler can skip untagged hits, but dragging cannot.
function checkPicks(root,get){
 const ray=new T.Raycaster(),[yaw,pitch]=benches.rheostat.pose
 const eye=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
 function pick(name,slot,x,y,z){
  const node=get(name),target=node.localToWorld(new T.Vector3(x,y,z))
  for(const origin of [eye,target.clone().setZ(16)]){
   ray.set(origin,target.clone().sub(origin).normalize())
   let hit=ray.intersectObject(root,true)[0]?.object
   while(hit&&hit.userData.slot===undefined)hit=hit.parent
   assert(hit===node,name+' 被其他部件遮住')
   assert.equal(hit.userData.slot,slot)
   picks++
  }
 }
 for(const x of [-.14,0,.14])pick('滑片手柄',2,x,0,0)
 for(const p of scale)pick('刻度'+p,2,0,.058,.031)
 for(const n of 'ABCD')pick('接线柱'+n,1,0,0,.587)
 for(const i of [1,2,5])pick('铭牌'+i,i,0,0,-.102)
 pick('变阻器',5,0,.42,.6)
 pick('上导杆',1,.56,0,.071)
 pick('闸刀',0,1.062,0,.249)
 pick('刀开关',0,0,-.512,.165)
 pick('直流电源',3,0,-.512,.165)
 pick('定值负载',4,0,-.512,.165)
}

function checkMotion(model,cables,current){
 const {root,update,duration}=model,dots=root.getObjectsByProperty('name','电流光点')
 assert.equal(!!dots.length,!!current)
 assert.equal(duration??Infinity,current?Infinity:0)
 const segments=cables.flatMap(({points})=>points.slice(1).map((p,j)=>new T.Line3(points[j],p)))
 const q=new T.Vector3(),direction=new T.Vector3()
 const sample=t=>{
  update(t)
  frames++
  return dots.map(dot=>dot.position.clone())
 }
 const first=sample(0),next=sample(.001)
 for(const [i,p] of first.entries()){
  const velocity=next[i].clone().sub(p).multiplyScalar(1000)
  const point=p.clone()
  point.z-=.045
  let distance=Infinity
  for(const line of segments){
   const d=line.closestPointToPoint(point,true,q).distanceTo(point)
   if(d<distance){distance=d;line.delta(direction).normalize()}
  }
  assert(distance<.005,'光点偏离导线')
  assert(velocity.clone().normalize().dot(direction)>.95,'电流方向与接线不符')
  if(!speeds.has(current))speeds.set(current,velocity.length())
  near(velocity.length(),speeds.get(current),.02)
 }
 const later=sample(.37)
 if(current)assert.notDeepEqual(later,first)
 assert(sample(1e5).every(p=>p.toArray().every(Number.isFinite)))
 assert.deepEqual(sample(.37),later)
 assert.deepEqual(sample(0),first)
}

// Both switch states, every terminal pair and every stop. Vary the
// remaining settings, then add the presets, rated and full-scale cases.
for(const closed of [0,1])for(const w of pairs.keys())for(const p of scale.keys()){
 const v=[closed,w,p,(w+p)%4,(2*w+p)%4,(w+p)%3]
 layouts.set(v.join(),v)
}
for(const v of [...lab.presets.map(p=>p.values),[1,5,0,3,0,0],[1,0,0,1,0,0]])layouts.set(v.join(),v)
for(const v of layouts.values()){
 const model=lab.create(v),{root,stops}=model,get=name=>root.getObjectByName(name)
 root.updateMatrixWorld()
 assert(new T.Box3(new T.Vector3(-4,-2.5,-1),new T.Vector3(4,2.4,1)).containsBox(box(root)))
 checkWinding(get,stops,v)
 checkSlider(get,stops,v[2])
 checkMeter(get)
 const cables=checkCircuit(get,v)
 checkPicks(root,get)
 checkMotion(model,cables,reference(v).current)
 dispose(root)
}
let last=0
for(const [,speed] of [...speeds].sort(([a],[b])=>a-b)){
 assert(speed>last,'电流增大时光点应加速')
 last=speed
}
console.log('滑动变阻器通过 · '+combinations+' 种搭配 · '+layouts.size+' 组接线和装配 · '+picks+' 次拾取 · '+frames+' 次动画与复位')
