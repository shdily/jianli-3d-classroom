import assert from 'node:assert/strict'
import * as T from 'three'
import {buildSubmarine,parts} from '../src/abyss-models.js'
import {Workbench} from '../src/parts.js'
import {makeKit,dispose} from '../src/primitives.js'

const k=makeKit(),root=k.root,engine=buildSubmarine(k,[3000,0],0,true)
const bench=new Workbench({k,scene:new T.Scene(),config:{height:4,width:8,parts}})
const all=name=>bench.list.filter(p=>p.name===name).map(p=>p.node)
const vec=(...p)=>new T.Vector3(...p)
const box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const pads=all('夹指衬垫'),jaws=all('机械爪夹指'),pins=all('夹指枢轴销')
const cylinders=all('圆筒设备舱'),lids=all('设备舱端盖'),leads=all('设备线缆')
const plugs=all('设备线缆接头'),shoulders=all('机械臂关节体')
function pose(mode,gap,t){
 engine.split(gap);engine.setMode(mode);engine.advanceAt(t)
 root.updateMatrixWorld(true)
}
const hits=(frame,local,axis,target)=>new T.Raycaster(frame.localToWorld(vec(...local)),
 vec(...axis).transformDirection(frame.matrixWorld)).intersectObject(target,true)
function eachPoint(node,frame,callback){
 const inv=frame.matrixWorld.clone().invert(),m=new T.Matrix4(),p=vec()
 node.traverse(o=>{
  if(!o.isMesh)return
  const pos=o.geometry.attributes.position
  m.multiplyMatrices(inv,o.matrixWorld)
  for(let i=0;i<pos.count;i++)callback(p.fromBufferAttribute(pos,i).applyMatrix4(m))
 })
}
const state=()=>{
 const a=[]
 root.traverse(o=>a.push(o.visible,...o.matrixWorld.elements))
 return a
}
pose('cut',0,.36)
const start=state()
assert.equal(bench.list.length,411)
assert.equal(bench.list[349].node,jaws[0])
let picks=0,contacts=0,frames=0
for(let i=0;i<4;i++){
 const f=pads[i].parent,q=Math.sign(f.position.y)
 for(const [x,y,target] of [[.014,.005,pins[i]],[.119,0,jaws[i]],[.255,-.094,pads[i]]]){
  for(const z of [-1,1]){
   const hit=bench.find(hits(f,[x,q*y,z*.4],[0,0,-z],root))
   assert.equal(hit?.node===target,true,'jaw, pin or pad obscured')
   picks++
  }
 }
 // A line through the wearing surface must miss the steel jaw.
 assert.equal(hits(f,[.255,-.094*q,.2],[0,0,-1],jaws[i]).length,0)
 // Both rings of each jumper terminate on a socket, across their whole rim.
 const wire=leads[i],geo=wire.geometry,{position}=geo.attributes,n=geo.parameters.radialSegments
 for(const end of [0,1])for(let j=0;j<n;j++){
  const p=vec().fromBufferAttribute(position,(end?position.count-1-n:0)+j)
  p.z+=.03
  near(hits(wire,p.toArray(),[0,0,-1],end?lids[i]:plugs[i])[0].distance,.03)
  contacts++
 }
}

// Exercise the same part removal and restoration used in the exhibit.
for(const node of [...pads,...pins,...lids,...leads]){
 const p=bench.list.find(item=>item.node===node),before=box(node)
 bench.choose(p);bench.moves.set(p,1);bench.apply()
 assert.ok(before.distanceToPoint(box(node).getCenter(vec()))>.3)
 bench.restore();bench.moves.clear()
 near(before.min.distanceTo(box(node).min),0)
}

// The two blind sockets must bottom on their shoulders, not on the tips.
// Cast in duct coordinates so a displaced or eccentric rotor fails, too.
const shafts=all('推进转轴'),motors=all('推进电机壳'),caps=all('桨毂整流帽')
const props=all('螺旋桨与桨毂')
for(const [i,shaft] of shafts.entries()){
 const duct=shaft.parent,cap=caps[i],prop=props[i]
 const [,hub,trim]=prop.children
 for(const [mode,gap] of [['cut',0],['shell',.5],['flow',1]])for(const t of [0,2.9,5.8]){
  pose(mode,gap,t)
  for(let j=0;j<16;j++){
   const a=(j+.23)*Math.PI/8,x=Math.cos(a),y=Math.sin(a)
   const edge=(o,r,s)=>s*(.48-hits(duct,[r*x,r*y,.48*s],[0,0,-s],o)[0].distance)
   const inner=(o,z)=>hits(duct,[0,0,z],[x,y,0],o)[0].distance
   const outer=(o,z)=>.24-hits(duct,[.24*x,.24*y,z],[-x,-y,0],o)[0].distance
   near(edge(hub,.032,-1)-edge(shaft,.032,1),.0015)
   near(edge(hub,.083,-1),edge(shaft,.083,1))
   near(edge(cap,.038,-1)-edge(hub,.038,1),.001)
   near(edge(cap,.128,-1),edge(hub,.128,1))
   near(inner(trim,.254),outer(hub,.254))
   for(const fit of [inner(motors[i],.022)-outer(shaft,.022),
    inner(hub,.109)-outer(shaft,.109),inner(hub,.26)-outer(cap,.26)]){
    assert.ok(fit>.0015&&fit<.0025,'shaft or cap does not fit its bore')
   }
  }
  const pick=bench.find(hits(duct,[.04,.013,.6],[0,0,-1],root))
  assert.equal(pick?.node===cap,true)
 }
 // Removing the fairing on one side leaves the other side assembled.
 const p=bench.list.find(item=>item.node===cap),other=caps[1-i]
 const fixed=box(other).min,seat=box(cap).min
 bench.choose(p);bench.moves.set(p,1);bench.apply()
 assert.ok(box(cap).min.z>box(prop).max.z)
 near(fixed.distanceTo(box(other).min),0)
 bench.restore();bench.moves.clear()
 near(seat.distanceTo(box(cap).min),0)
}
bench.clear()
let clearance=Infinity,sole=Infinity,base=Infinity,bore=Infinity,shoulder=Infinity
const times=Array.from({length:49},(_,j)=>j*2*Math.PI/(48*1.21))
for(const s of [-1,1])for(const a of [.5,1.5])times.push((Math.PI*a-s)/1.21)
for(const [mode,gap] of [['cut',0],['shell',.5],['flow',1]])for(const t of times){
 pose(mode,gap,t)
 const floor=box(all('滑橇底垫')[0]).min.y
 for(const [i,pad] of pads.entries()){
  const f=pad.parent,w=f.parent,sign=Math.sign(f.position.y)
  const fork=w.children.find(o=>o.geometry?.type==='BufferGeometry')
  const back=f.position.x-hits(w,f.position.toArray(),[-1,0,0],fork)[0].distance
  eachPoint(f,w,p=>{
   clearance=Math.min(clearance,2*sign*p.y)
   base=Math.min(base,p.x-back)
  })
  sole=Math.min(sole,box(f).min.y-floor)
  const shaft=.08-hits(f,[.08,0,0],[-1,0,0],pins[i])[0].distance
  near(shaft,.046)
  for(const [z,target] of [[-.09,fork],[0,jaws[i]],[.09,fork]]){
   const inner=hits(f,[0,0,z],[1,0,0],target)[0].distance
   bore=Math.min(bore,inner-shaft)
   assert.ok(inner<.04801)
  }
  const joint=box(shoulders[i<2?0:3])
  assert.ok(box(cylinders[i]).max.z<joint.min.z)
  for(const p of [leads[i],plugs[i]])assert.ok(box(p).min.y>joint.max.y)
  eachPoint(lids[i],root,p=>{
   if(p.y<joint.max.y)shoulder=Math.min(shoulder,joint.min.z-p.z)
  })
  if(i%2)assert.ok(box(leads[i]).min.x-box(leads[i-1]).max.x>.033)
 }
 frames++
}
assert.ok(clearance>.014&&clearance<.015)
assert.ok(sole>.026&&base>.0069&&bore>.0015&&shoulder>.025)
// Probe each joint in both directions. Fixed cabin fittings of the same
// material are welded, so distinguish the faces by their outward normals.
const cabin=root.getObjectByName('驾驶与观测席'),panels=all('舱内显示控制台')
let joints=0
function joint(frame,point,direction,target=cabin){
 const axis=vec(...direction).transformDirection(frame.matrixWorld),faces=new Set()
 for(const sign of [-1,1]){
  const start=vec(...point).addScaledVector(vec(...direction),-.025*sign)
  for(const h of hits(frame,start.toArray(),direction.map(a=>a*sign),target)){
   if(Math.abs(h.distance-.025)>1e-6)continue
   const normal=h.face.normal.clone().transformDirection(h.object.matrixWorld)
   faces.add(Math.sign(normal.dot(axis)))
  }
 }
 assert.ok(faces.has(1)&&faces.has(-1),'驾驶席接合面悬空或穿插 '+point)
 joints++
}
assert.equal(panels.length,2)
for(const gap of [0,.5,1])for(const t of [0,2.9,5.8,0]){
 pose('cut',gap,t)
 const up=[0,1,0],forward=[0,0,1]
 for(const panel of panels){
  const x=panel.position.x,side=Math.sign(x)
  for(const dx of [-.2,.013,.2]){
   for(const y of [-.10,.009,.10])joint(panel,[dx,y,-.057],forward)
   for(const y of [-.341,-.419])joint(cabin,[x+dx,y,.268],forward)
  }
  joint(panel,[0,.01,.057],forward,panel)
  joint(panel,[0,.01,.079],forward,panel)
  for(let i=0;i<6;i++){
   joint(panel,[side*(.164+i%2*.039),.071-.061*Math.floor(i/2),.079],forward,panel)
   joint(panel,[-side*.066-.094+.038*i,.059,.095],forward,panel)
  }
  for(const u of [.13*side,.16*side]){
   for(const z of [.19,.215])joint(cabin,[u,.704,z],up)
   for(const z of [.158,.173,.187]){
    const hoop=hits(cabin,[u,.719,z],up,cabin).find(h=>h.face.normal.y<-.9)
    assert.ok(hoop.distance>.01&&hoop.distance<.05)
    joint(cabin,[u,.719+hoop.distance,z],up)
   }
  }
 }
 for(let j=0;j<9;j++)for(const y of [.59,.602])joint(cabin,[-.286+.071*j,y,.23],up)
 joint(cabin,[0,.654,.303],forward)
}
for(const node of panels){
 const p=bench.list.find(item=>item.node===node),before=box(node)
 bench.choose(p);bench.moves.set(p,1);bench.apply()
 assert.ok(before.distanceToPoint(box(node).getCenter(vec()))>.3)
 bench.restore();bench.moves.clear()
 near(before.min.distanceTo(box(node).min),0)
}
bench.clear()
console.log('驾驶席接合面',joints)
pose('cut',0,.36)
assert.deepEqual(state(),start)
dispose(root)
console.log('submarine',{picks,contacts,frames,clearance,sole,base,bore,shoulder})
