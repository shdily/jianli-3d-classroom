// node tests/detail-atelier.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {atelierModels} from '../src/atelier-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {effort} from '../src/atelier.js'

const tau=2*Math.PI
const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`)
const bounds=o=>new T.Box3().setFromObject(o,true)
const point=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const position=o=>o.getWorldPosition(new T.Vector3())
const times=[...Array.from({length:17},(_,i)=>i/16),.347,0]
let scenes=0,frames=0,clearance=Infinity,railStop=Infinity,seam=0
const cost={}

function scene(id,values,step){
 const k=makeKit()
 k.glow=()=>{}
 atelierModels[id](k,values,step)
 const tick=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)}
 tick(1)
 const parts=studyParts(k,{id}),meshes=parts.flatMap(p=>p.nodes)
 assert.equal(parts.length,id==='screw'?10:13)
 assert.ok(parts.every(p=>p.note&&p.nodes.length))
 assert.equal(k.controls.size,2)
 const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)
 if(!cost[id]||cost[id].triangles<triangles)cost[id]={meshes:meshes.length,triangles}
 const part=name=>parts.find(p=>p.name===name).nodes
 const obj=name=>k.root.getObjectByName(name)
 return {k,part,obj,run(check){
  scenes++
  for(const t of times){tick(t);check(t);frames++}
  dispose(k.root)
 }}
}

// Probe both mating surfaces at the same world angle and height. Check
// that a thread peak clears the recess and a valley actually takes a land.
function probe(thread,core,nut,y,a){
 const dir=new T.Vector3(Math.cos(a),0,Math.sin(a)),origin=new T.Vector3(0,y,0)
 const inner=new T.Raycaster(origin,dir).intersectObject(nut)[0]
 const start=origin.clone().addScaledVector(dir,.32)
 const outer=new T.Raycaster(start,dir.clone().negate()).intersectObjects([thread,core])[0]
 assert.ok(outer&&inner,'missing thread or bore face')
 const gap=inner.distance+outer.distance-.32
 clearance=Math.min(clearance,gap)
 assert.ok(gap>.005&&gap<.055,`thread clearance ${gap}`)
 return inner.distance
}

for(const p of [2,3,4])for(const n of [1,2,3,4,5])for(const step of [0,1,2,3]){
 const {obj,part,k,run}=scene('screw',[p,n],step)
 const lead=p*.109,shaft=obj('shaft'),bench=obj('bench'),handle=obj('handle')
 const thread=obj('thread'),nut=obj('nut-groove'),core=obj('spindle-core')
 const [plate,bearing]=part('上横梁'),[rod,lower,upper]=part('导杆与限位座')
 const [ruler,...marks]=part('升高刻度'),sleeve=part('导向滑套')[0]
 assert.equal(k.controls.get(shaft).index,0)
 assert.equal(k.controls.get(handle).index,1)
 assert.equal(marks.length,n+1)
 close(bounds(rod).min.y,bounds(part('升降台底座')[1]).max.y)
 close(bounds(upper).max.y,bounds(plate).min.y)
 assert.ok(bounds(thread).max.y<bounds(bearing).min.y)
 assert.ok(bounds(thread).min.y>bounds(part('升降台底座')[2]).max.y)
 for(const [i,m] of marks.entries()){
  close(position(m).y,shaft.position.y+.396+i*lead)
  close(bounds(m).min.z,bounds(ruler).max.z)
 }
 const firstY=bounds(lower).max.y,lastY=bounds(upper).min.y
 run(t=>{
  close(shaft.rotation.y,t*tau*n);close(handle.rotation.y,shaft.rotation.y)
  close(bench.position.y,-1.457+.396+lead*n*t)
  close(bench.rotation.y,0)
  const tip=bounds(obj('lift-pointer'))
  close((tip.min.y+tip.max.y)/2,bench.position.y)
  assert.ok(bounds(ruler).min.x-tip.max.x>.01)
  const slide=bounds(sleeve)
  railStop=Math.min(railStop,slide.min.y-firstY,lastY-slide.max.y)
  assert.ok(railStop>.033)
  // Sample the middle of a crest in the moving nut and verify handedness.
  const turn=(bench.position.y-shaft.position.y-.09)/lead,i=Math.round(turn*48)
  const crest=point(thread,4*i+1).lerp(point(thread,4*i+2),.5)
  const az=Math.atan2(crest.z,crest.x)
  const phase=(crest.y-bench.position.y+.396-.09)/lead-az/tau
  close(phase,Math.round(phase))
  if(n===5&&step===0){
   assert.ok(probe(thread,core,nut,crest.y,az+.001)>.251)
   assert.ok(probe(thread,core,nut,crest.y,az+Math.PI+.001)<.201)
   for(let j=0;j<8;j++)probe(thread,core,nut,crest.y+(j-3.5)*.012,az+.05*j+.003)
  }
 })
}

const center=(m,i)=>point(m,8*i).lerp(point(m,8*i+4),.5)
for(const r of [20,30,40,50])for(const w of [60,120,180])for(const step of [0,1,2,3]){
 const {k,part,obj,run}=scene('winch',[r,w],step)
 const drum=obj('drum'),handle=obj('crank'),rope=obj('rope'),bucket=obj('bucket')
 const coil=obj('wound-rope'),arc=obj('pickup-arc'),R=.309,H=.249,L=R*r/10
 const [base,post,foot]=part('绞盘支架'),[bearing]=part('轴承座')
 const [wall,rim]=part('水桶与桶箍'),[water]=part('桶内水面'),[eye]=part('水桶提梁')
 assert.equal(k.controls.get(handle).index,0)
 assert.equal(k.controls.get(bucket).index,1)
 close(effort(r/10,w)*r,w*10)
 close(bounds(base).max.y,bounds(foot).min.y)
 close(bounds(foot).max.y,bounds(post).min.y)
 close(bearing.geometry.parameters.points[0].x-part('绞盘转轴')[0].geometry.parameters.radiusTop,.008)
 assert.ok(bounds(part('摇臂')[0]).max.x<bounds(bearing).min.x)
 close(bounds(wall).max.y-bounds(water).max.y,.054)
 assert.ok(bounds(rim).max.y>bounds(wall).max.y)
 close(bounds(eye).max.y,bucket.position.y)
 const radius=rope.geometry.parameters.radiusTop
 close(part('卷筒')[0].geometry.parameters.points[1].x+radius,R)
 assert.ok(bounds(coil).min.x>bounds(part('卷筒挡边')[0]).max.x)
 // Neighbouring turns leave room for the full rope diameter. Include
 // the latest quarter turn next to the fixed vertical tangent.
 for(let i=0;i<=17*48;i++){
  const c=center(coil,i)
  close(Math.hypot(c.y-H,c.z),R)
  if(i>=48)assert.ok(center(coil,i-48).x-c.x>2*radius+.004)
 }
 assert.ok(rope.position.x-center(coil,36).x>2*radius+.01)
 run(t=>{
  const a=t*tau/4
  close(drum.rotation.x,-a)
  close(bucket.position.y,-.596+a*R)
  close(rope.scale.y,H-bucket.position.y)
  close(rope.position.y+rope.scale.y/2,H)
  close(rope.position.y-rope.scale.y/2,bounds(eye).max.y)
  close(rope.scale.y+a*R,H+.596)
  assert.equal(arc.geometry.drawRange.count>0,t>0)
  for(let j=0;j<8;j++)seam=Math.max(seam,point(arc,16*8+j).distanceTo(point(coil,j)))
  assert.ok(seam<1e-6)
  for(let j=0;j<=16;j++){
   const c=center(arc,j)
   close(c.x,rope.position.x);close(c.y,H+R*Math.sin(a*j/16));close(c.z,R*Math.cos(a*j/16))
  }
  const grip=position(part('握柄')[1])
  close(grip.y-H,L*Math.sin(a));close(grip.z,L*Math.cos(a))
  const force=part('手的用力方向'),d=position(force[1]).sub(position(force[0])).normalize()
  close(d.y,Math.cos(a));close(d.z,-Math.sin(a))
  assert.ok(bounds(bucket).min.y>bounds(base).max.y)
  assert.ok(bounds(bucket).max.x<bounds(part('绞盘支架')[5]).min.x)
  assert.ok(bounds(bucket).max.y<H-R-radius)
 })
}
assert.equal(scenes,108)
console.log({scenes,frames,clearance,railStop,seam,cost})
