import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=2e-7)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const restore=geometryCanvas()
const {engine,k,find,list}=await inspectScene(exhibits.find(o=>o.id==='piston'),'cut')
const {head}=engine

// Read the working polygon from the manufactured surface. Compute the
// distance to each complete edge, including contacts between vertices.
function workingEdges(mesh){
 const p=mesh.geometry.attributes.position,points=new Map()
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),z=p.getZ(i)
  if(Math.hypot(y,z)>.085)points.set([y,z].join(),{y,z})
 }
 const out=[...points.values()].sort((a,b)=>Math.atan2(a.z,-a.y)-Math.atan2(b.z,-b.y))
 assert(out.length>=120)
 return out.map(({y,z},i)=>{
  const next=out[(i+1)%out.length],dy=next.y-y,dz=next.z-z
  return {y,z,dy,dz,dd:dy*dy+dz*dz}
 })
}
function distance(y,z,edges){
 let best=Infinity
 for(const e of edges){
  const a=y-e.y,b=z-e.z
  const t=Math.max(0,Math.min(1,(a*e.dy+b*e.dz)/e.dd))
  best=Math.min(best,(a-t*e.dy)**2+(b-t*e.dz)**2)
 }
 return Math.sqrt(best)
}
function vertices(o,f){
 const p=o.geometry.attributes.position,v=new T.Vector3()
 for(let i=0;i<p.count;i++)f(v.fromBufferAttribute(p,i).applyMatrix4(o.matrix))
}
// Probe the original pick meshes, not the render batches. All distances
// here are in the ring's own frame, including during exploded inspection.
function checkRingSeats(){
 const ray=new T.Raycaster()
 ray.layers.enable(1)
 for(const {piston} of engine.drive.cycles){
  const rings=piston.children.filter(o=>o.userData.part?.endsWith('环'))
  const body=piston.children.filter(o=>o.isMesh&&!rings.includes(o))
  assert.equal(rings.length,3)
  assert.equal(find([{object:piston.getObjectByName('活塞环槽')}]).node,piston)
  for(const ring of rings){
   const scale=ring.getWorldScale(new T.Vector3()).x
   const reach=(objects,p,d)=>{
    ray.set(new T.Vector3(...p).applyMatrix4(ring.matrixWorld),new T.Vector3(...d).transformDirection(ring.matrixWorld))
    const hit=ray.intersectObjects(objects,false)[0]
    assert(hit,ring.userData.part+' 缺少配合面')
    return hit.distance/scale
   }
   // Neither cut face may be open, nor may a bridge close the gap.
   for(const s of [-1,1])near(reach([ring],[0,0,.39],[s,0,0]),.39*Math.tan(.032))
   near(reach([ring,...body],[0,0,.45],[0,0,-1]),.45-.371,.0006)
   for(let i=0;i<12;i++){
    const a=(i+.5)*Math.PI/6,x=Math.sin(a),z=Math.cos(a)
    const root=reach(body,[0,0,0],[x,0,z]),inner=reach([ring],[0,0,0],[x,0,z])
    near(inner-root,.002,.0006) // chordal variation of the two turned surfaces
    for(const s of [-1,1]){
     const p=[.383*x,0,.383*z],d=[0,s,0]
     near(reach(body,p,d)-reach([ring],p,d),.002)
    }
   }
  }
 }
}
// Cast in the head's frame: the same seat must fit when the head is
// lifted off the block. Only the original part meshes carry the pick IDs.
function checkHeadPorts(){
 const frame=head.assembly,body=frame.children.filter(o=>o.isMesh)
 const ray=new T.Raycaster(),inv=frame.matrixWorld.clone().invert()
 ray.layers.enable(1)
 const scale=frame.getWorldScale(new T.Vector3()).y
 function probe(objects,centre,r,a,y,end){
  const origin=new T.Vector3(centre.x+r*Math.sin(a),y,centre.z+r*Math.cos(a))
  ray.set(origin.applyMatrix4(frame.matrixWorld),new T.Vector3(0,Math.sign(end-y),0).transformDirection(frame.matrixWorld))
  ray.far=scale*Math.abs(end-y)
  const hit=ray.intersectObjects(objects,false)[0]
  return hit?.point.applyMatrix4(inv).y
 }
 const seats=frame.getObjectsByProperty('name','气门座孔')
 const wells=frame.getObjectsByProperty('name','火花塞安装孔')
 assert.equal(seats.length,16)
 assert.equal(wells.length,4)
 for(const mesh of [...seats,...wells])assert.equal(find([{object:mesh}]).node,frame)
 for(const {g} of head.fittings){
  for(let i=0;i<4;i++){
   const a=Math.PI/28+i*Math.PI/2
   // The stem has radius .022. A .023 probe must traverse every layer.
   assert.equal(probe(body,g.position,.023,a,.69,.9995),undefined)
   near(probe(body,g.position,.095,a,.69,.79),.7275)
   const r=.084*Math.cos(Math.PI/28)
   const seat=probe(body,g.position,r,a,.62,.79)
   const face=probe(g.children,g.position,r,a,.79,.62)
   near(seat,.752-(.084-.079)*.032/.014)
   near(seat-face,-g.position.y)
  }
 }
 const plugs=list.filter(p=>p.name.endsWith('号缸火花塞'))
 assert.equal(plugs.length,4)
 for(const {node} of plugs)for(let i=0;i<4;i++){
  const a=.13+i*Math.PI/2
  assert.equal(probe(body,node.position,.059,a,.69,.9995),undefined)
  const deck=probe(body,node.position,.071,a,1.02,.94)
  const nut=probe(node.children,node.position,.071,a,.94,1.02)
  near(deck,.9995)
  near(nut,deck)
 }
}
try{
 assert.equal(list.length,270)
 const under=head.lid.getObjectByName('缸盖罩内顶')
 let floor=Infinity
 vertices(under,p=>floor=Math.min(floor,p.y))
 const saddles=head.assembly.getObjectsByProperty('name','凸轮轴承托')
 const bearings=list.filter(p=>p.name==='凸轮轴支承示意环')
 assert.equal(saddles.length,10)
 assert.equal(bearings.length,10)
 for(const seat of saddles){
  const b=bearings.map(p=>p.node).find(o=>o.position.x===seat.position.x&&o.position.z===seat.position.z)
  assert(b)
  let closest=Infinity,contact=0
  vertices(seat,p=>{
   const r=Math.hypot(p.y-b.position.y,p.z-b.position.z)
   closest=Math.min(closest,r)
   if(Math.abs(r-.125)<1e-6)contact++
  })
  near(closest,.125)
  assert(contact>20)
 }
 const train=head.fittings.map(({g,intake},i)=>{
  const cam=head.cams[intake?0:1]
  const lobe=cam.getObjectsByProperty('name','配气凸轮').find(o=>o.parent.position.x===g.position.x)
  const roller=g.getObjectByName('挺柱滚子')
  assert(lobe&&roller)
  assert.equal(find([{object:roller}]).node,g)
  assert.equal(find([{object:lobe}]).node,cam)
  near(cam.position.z,g.position.z)
  const edges=workingEdges(lobe)
  const maxRadius=Math.max(...edges.map(p=>Math.hypot(p.y,p.z)))
  const roof=floor-cam.position.y-maxRadius
  assert(roof>.0069)
  const spring=head.keepers[i],r=roller.geometry.parameters.radiusTop
  spring.geometry.computeBoundingBox()
  const bb=spring.geometry.boundingBox
  const plates=g.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&o.position.y>1.24&&o.position.y<1.3)
  assert.equal(plates.length,2)
  const topSeat=Math.min(...plates.map(o=>o.position.y-o.geometry.parameters.height/2))
  const deck=Math.max(...plates.map(o=>o.position.y+o.geometry.parameters.height/2))
  return {cam,lobe,roller,g,edges,r,spring,bb,topSeat,deck,roof}
 })
 assert.equal(train.length,16)
 assert.equal(new Set(train.map(v=>v.lobe.geometry)).size,1)
 let min=Infinity,max=0,minRetainer=Infinity,samples=0
 const last=new Map()
 for(let i=0;i<=1440;i++){
  const theta=i*Math.PI/360
  engine.driveAt(theta)
  for(const {cam,lobe,g,roller,edges,r,spring,bb,topSeat,deck} of train){
   const a=cam.rotation.x+lobe.parent.rotation.x,c=Math.cos(a),s=Math.sin(a)
   const d=g.position.y+roller.position.y-cam.position.y
   const gap=distance(d*c,-d*s,edges)-r
   const prev=last.get(roller),turn=roller.rotation.x-a
   if(prev){
    const roll=(prev.turn-turn)*r
    const travel=Math.hypot(d*c-prev.y,-d*s-prev.z)
    assert(roll>0)
    near(roll,travel,.000005)
   }
   last.set(roller,{y:d*c,z:-d*s,turn})
   min=Math.min(min,gap);max=Math.max(max,gap)
   for(const e of edges)minRetainer=Math.min(minRetainer,cam.position.y+e.y*c-e.z*s-g.position.y-deck)
   near(spring.position.y+bb.min.y*spring.scale.y,1.0405)
   near(spring.position.y+bb.max.y*spring.scale.y,g.position.y+topSeat)
   samples++
  }
 }
 assert(min>0&&max<.0001,[min,max].join())
 assert(minRetainer>.016)
 function pose(mode,spread,theta){
  engine.setMode(mode);engine.split(spread);engine.driveAt(theta);k.flush()
  return train.flatMap(({lobe,g,spring,roller})=>[...lobe.matrixWorld.elements,...g.matrixWorld.elements,
   ...spring.matrixWorld.elements,...roller.matrixWorld.elements])
 }
 const start=pose('cut',0,1.04)
 checkRingSeats()
 checkHeadPorts()
 for(const d of [0,.5,1])for(const angle of [0,Math.PI/2,3.5*Math.PI,4*Math.PI]){
  pose('cut',d,angle)
  checkHeadPorts()
 }
 pose('cut',1,Math.PI)
 checkRingSeats()
 for(const mode of ['flow','shell','cut'])for(const d of [0,.5,1])assert(pose(mode,d,4.72).every(Number.isFinite))
 assert.deepEqual(pose('cut',0,1.04),start)
 console.log({samples,min,max,minRetainer,roof:train[0].roof})
}finally{
 dispose(k.root)
 restore()
}
