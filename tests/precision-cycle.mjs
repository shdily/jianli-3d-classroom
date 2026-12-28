import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/energy-campus.js'

const cycle=experiments.find(x=>x.id==='energy-cycle')
const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const range=values=>[Math.min(...values),Math.max(...values)]
function instances(parent,test){
 const out=[]
 for(const o of parent.children)if(o.isInstancedMesh&&test(o)){
  for(let i=0;i<o.count;i++)out.push([o,i])
 }
 return out
}
function points([o,i],frame=o.parent){
 const matrix=new T.Matrix4()
 o.getMatrixAt(i,matrix)
 matrix.premultiply(o.matrixWorld).premultiply(frame.matrixWorld.clone().invert())
 const v=o.geometry.attributes.position
 return Array.from({length:v.count},(_,j)=>new T.Vector3().fromBufferAttribute(v,j).applyMatrix4(matrix))
}
function extent(row,frame){
 return new T.Box3().setFromPoints(points(row,frame))
}
function cylinder(row,frame){
 const pts=points(row,frame)
 const [inner,outer]=range(pts.map(p=>Math.hypot(p.x,p.z)))
 const [lo,hi]=range(pts.map(p=>p.y))
 return {inner,outer,lo,hi}
}
const drums=group=>instances(group,o=>o.geometry.type==='CylinderGeometry')
const span=(a,b)=>Math.max(b.lo-a.hi,a.lo-b.hi)
let builds=0,frames=0,minShell=1,minStage=1,fanDeck=1,pumpDeck=1,returnGap=1
let shaftClearance=1,boltClearance=1,nozzleClearance=1
function casingJoints(frame,rotor,meshes,skins){
 const cover=meshes.find(o=>o.parent.name==='thermal covers'&&o.geometry.type==='BufferGeometry')
 assert(cover,'活动外壳缺少端板或级间过渡环')
 const fixed=meshes.find(o=>o!==cover&&o.geometry===cover.geometry)
 assert(fixed&&fixed.parent!==cover.parent)
 const bolts=drums(fixed.parent).map(row=>cylinder(row,frame))
 const shaft=drums(rotor).map(row=>cylinder(row)).find(c=>c.hi-c.lo>7)
 // Restrict bounds to the two necks, excluding the overhead steam main.
 const steam=[.132,.217].map(r=>{
  const tube=meshes.find(o=>o.geometry.type==='TubeGeometry'&&o.geometry.parameters.radius===r)
  const neck=points([tube,0],frame).filter(p=>Math.hypot(p.x,p.z)<1.3)
  assert(neck.length>0)
  const [lo,hi]=range(neck.map(p=>p.y))
  return {lo,hi}
 })
 const halves=[fixed,cover],shell=halves.flatMap(o=>points([o,0],frame))
 const [first,small,middle,medium,last]=skins
 const ray=new T.Raycaster(),visible=cover.parent.visible?halves:[fixed]
 // Probe each angular interval along the shaft. Both the profile and
 // the cutaway must follow the same angular boundaries as the skins.
 for(const [x,r0,r1] of [[first.lo,.148,first.outer],[small.hi,small.outer,middle.outer],
  [medium.hi,medium.outer,last.outer],[last.hi,.148,last.outer]]){
  const patch=shell.filter(p=>Math.abs(p.y-x)<.05)
  const [inner,outer]=range(patch.map(p=>Math.hypot(p.x,p.z)))
  const [lo,hi]=range(patch.map(p=>p.y))
  near(inner,r0);near(outer,r1)
  assert(lo<x&&x<hi)
  if(inner<.2){
   shaftClearance=Math.min(shaftClearance,inner*Math.cos(Math.PI/96)-shaft.outer)
   nozzleClearance=Math.min(nozzleClearance,span(steam[x===first.lo?0:1],{lo,hi}))
  }
  for(const bolt of bolts)if(bolt.inner<outer&&bolt.outer>inner)
   boltClearance=Math.min(boltClearance,span(bolt,{lo,hi}))
  for(let i=0;i<96;i++){
   const theta=.54+Math.PI*(i+.5)/48,r=(r0+r1)/2
   ray.ray.origin.set(r*Math.sin(theta),lo-.01,r*Math.cos(theta))
   ray.ray.direction.set(0,1,0)
   ray.ray.applyMatrix4(frame.matrixWorld)
   const hits=ray.intersectObjects(visible,false).filter(h=>h.distance<hi-lo+.02)
   assert.equal(hits.length,i<48||cover.parent.visible?2:0,'机壳漏缝或剖面被挡住')
  }
 }
 assert(shaftClearance>.0208&&shaftClearance<.0211)
 assert(boltClearance>.0069&&boltClearance<1)
 assert(nozzleClearance>.00199&&nozzleClearance<1)
}
function turbine(group,vanes,rotor,meshes){
 const guide=vanes(91),stages=vanes(126)
 const rings=instances(group,o=>o.geometry.type==='LatheGeometry')
 assert.equal(rings.length,7)
 // Read each casing bore from its actual cutaway surface.
 const bores=meshes.filter(o=>o.geometry.type==='CylinderGeometry'&&o.geometry.parameters.openEnded&&o.geometry.parameters.thetaStart===.54)
  .map(o=>cylinder([o,0],group)).sort((a,b)=>a.outer-b.outer).slice(0,6)
 assert.equal(bores.length,6)
 casingJoints(group,rotor,meshes,bores)
 for(let j=0;j<7;j++){
  const ring=cylinder(rings[j]),g=cylinder([guide,13*j]),r=cylinder([stages,18*j],rotor)
  const bore=bores.find(b=>ring.lo>b.lo&&ring.hi<b.hi&&Math.abs(ring.outer-b.outer)<1e-6)
  assert(bore,'静叶支承圈错位')
  assert(g.lo>ring.lo&&g.hi<ring.hi)
  near(g.outer,ring.inner*Math.cos(Math.PI/48),.00012)
  for(const b of bores)if(span(b,r)<0)minShell=Math.min(minShell,b.outer*Math.cos(Math.PI/96)-r.outer)
  for(let i=0;i<7;i++)minStage=Math.min(minStage,span(r,cylinder([guide,13*i])))
 }
 assert(minStage>.055)
 assert(minShell>.025)
 const bars=instances(rotor,o=>o.geometry.type==='BoxGeometry')
 assert.equal(bars.length,10)
 for(const b of bars){
  const bar=cylinder(b)
  near(bar.lo,2.2265)
  near(bar.hi,4.2955)
  assert(bar.outer<.478)
 }
}
function rotatingAuxiliaries(vanes,root){
 const fan=vanes(10),cooler=fan.parent.parent
 const main=vanes(126).parent.parent.parent
 const decks=instances(main,o=>o.geometry.type==='BoxGeometry').map(row=>extent(row,root))
  .filter(b=>b.min.y>0&&b.max.x-b.min.x>7)
 const foot=drums(root.getObjectByName('boiler')).map(row=>extent(row,root)).find(b=>b.min.y<.01)
 const coolerBase=instances(cooler,o=>o.geometry.type==='BoxGeometry').map(row=>extent(row,root))
  .find(b=>b.min.y<.05)
 assert.equal(decks.length,3)
 near(decks[0].min.y,foot.min.y)
 assert(foot.max.x<decks[0].min.x&&decks[0].max.z<coolerBase.min.z)
 near(decks[1].max.y,decks[2].min.y)
 for(const row of drums(cooler)){
  const post=extent(row,root)
  if(post.min.y>1.4&&post.max.y>1.65)assert(post.min.z>decks[1].max.z)
 }
 const plinth=drums(cooler).map(row=>cylinder(row)).find(d=>d.outer>.7&&d.outer<.74)
 const posts=drums(cooler).map(row=>cylinder(row)).filter(d=>d.inner>.74&&d.lo>1&&d.lo<1.5)
 assert.equal(posts.length,8)
 const grill=instances(cooler,o=>o.geometry.type==='BufferGeometry')
 const cage=grill.map(row=>cylinder(row)).find(d=>d.outer>.79)
 const fanBoss=cylinder(drums(fan.parent).find(row=>cylinder(row).outer>.15),cooler)
 const shaft=drums(cooler).map(row=>cylinder(row)).filter(d=>d.lo>plinth.hi-1e-6&&d.hi<fanBoss.lo+1e-6)
 assert.equal(shaft.length,2)
 near(plinth.hi,shaft[0].lo);near(shaft[0].hi,shaft[1].lo);near(shaft[1].hi,fanBoss.lo)
 for(let i=0;i<fan.count;i++){
  const swept=cylinder([fan,i],cooler)
  near(swept.inner,fanBoss.outer,.00001)
  fanDeck=Math.min(fanDeck,swept.lo-plinth.hi)
  assert(swept.outer<posts[0].inner-.035)
  const tip=points([fan,i],cooler).filter(p=>Math.hypot(p.x,p.z)>.69)
  assert(tip.every(p=>p.y<cage.lo))
 }
 assert(fanDeck>.023)
 const impeller=vanes(7),wheel=impeller.parent,pump=wheel.parent
 const parts=drums(pump).map(row=>extent(row))
 const body=parts.find(p=>p.max.x>.4)
 const bush=parts.filter(p=>p.min.z>=body.max.z-1e-6&&p.max.x<.08&&p.max.x>0)
 const hub=extent(drums(wheel).find(row=>extent(row).max.x>.08),pump)
 assert.equal(bush.length,2)
 near(body.max.z,bush[0].min.z);near(bush[0].max.z,bush[1].min.z);near(bush[1].max.z,hub.min.z)
 for(let j=0;j<impeller.count;j++){
  const blade=cylinder([impeller,j])
  near(blade.inner,hub.max.x,.00001)
  pumpDeck=Math.min(pumpDeck,extent([impeller,j],pump).min.z-body.max.z)
  assert(blade.outer<.33)
 }
 assert(pumpDeck>.037)
 assert.equal(root.getObjectByName('cooling water'),cooler)
}
function condenser(root,meshes){
 const vessel=root.getObjectByName('condenser')
 const supports=instances(vessel,o=>o.geometry.type==='ExtrudeGeometry')
 const boxes=instances(vessel,o=>o.geometry.type==='BoxGeometry').map(r=>extent(r,root))
 const shoe=boxes.find(b=>b.max.x<0&&b.min.y<.01)
 near(shoe.min.y,.008)
 const seat=extent(supports.find(r=>extent(r).max.x<0),root)
 const suction=meshes.find(o=>o.geometry.type==='TubeGeometry'&&o.geometry.parameters.radius===.067)
 const tube=extent([suction,0],root)
 const path=suction.geometry.parameters.path
 near(path.getPointAt(0).y,.318)
 near(path.getPointAt(1).y,.321)
 const middle=path.getPointAt(.5)
 const collar=.067*1.07*1.22
 returnGap=Math.min(returnGap,tube.min.y-shoe.max.y,seat.min.y-middle.y-collar)
 assert(returnGap>.009)
 const pipe=drums(vessel).map(row=>extent(row)).filter(b=>b.max.x-b.min.x>3)
 const ferrules=drums(vessel).map(row=>extent(row)).filter(b=>Math.abs(b.max.x-b.min.x-.074)<1e-6)
 assert.equal(pipe.length,21);assert.equal(ferrules.length,42)
 for(const section of pipe){
  const center=section.getCenter(new T.Vector3())
  const ends=ferrules.filter(f=>{
   const p=f.getCenter(new T.Vector3())
   return Math.hypot(p.y-center.y,p.z-center.z)<1e-6
  }).sort((a,b)=>a.min.x-b.min.x)
  assert.equal(ends.length,2)
  near(ends[0].max.x,section.min.x);near(ends[1].min.x,section.max.x)
  near(ends[0].min.x,-1.632);near(ends[1].max.x,1.632)
 }
}
for(const values of [...cycle.presets.map(p=>p.values),cycle.params.map(p=>p.min),cycle.params.map(p=>p.max),[30,85,600,1]]){
 const k=makeKit(),model=cycle.build(k,values),root=k.root
 const meshes=[]
 root.traverse(o=>{if(o.isInstancedMesh)meshes.push(o)})
 const vanes=count=>meshes.find(o=>o.geometry.attributes.position.count===80&&o.count===count)
 const spin=root.getObjectByName('compound shaft')
 root.updateMatrixWorld(true)
 turbine(spin.parent,vanes,spin,meshes)
 rotatingAuxiliaries(vanes,root)
 condenser(root,meshes)
 const [net,eff,reject,rise]=cycle.measure(values).map(r=>r.value)
 near(net+reject,3.27501*values[0]);near(eff,100*net/(net+reject))
 near(reject*1000,4.186*rise*values[2])
 const before=meshes.map(o=>o.instanceMatrix.array.slice())
 for(let view=0;view<5;view++){
  model.setView(view)
  assert.equal(root.getObjectByName('thermal covers').visible,!!values[3])
  for(const t of [...Array.from({length:24},(_,i)=>i*.179),0]){
   model.update(t)
   root.updateMatrixWorld(true)
   near(spin.rotation.y,-1.64*t)
   near(vanes(10).parent.rotation.y,1.98*t)
   near(vanes(7).parent.rotation.y,2.08*t)
   for(const [i,o] of meshes.entries()){
    assert(o.matrixWorld.elements.every(Number.isFinite))
    if(!t)assert.deepEqual(o.instanceMatrix.array,before[i])
   }
   frames++
  }
 }
 dispose(root)
 builds++
}
console.log({builds,frames,minShell,minStage,fanDeck,pumpDeck,returnGap,shaftClearance,boltClearance,nozzleClearance})
