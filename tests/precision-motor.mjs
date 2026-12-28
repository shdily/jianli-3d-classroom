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
 for(const mode of ['flow','shell','cut'])for(const d of [0,.5,1])assert(pose(mode,d,4.72).every(Number.isFinite))
 assert.deepEqual(pose('cut',0,1.04),start)
 console.log({samples,min,max,minRetainer,roof:train[0].roof})
}finally{
 dispose(k.root)
 restore()
}
