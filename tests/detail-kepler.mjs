import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {keplerModels} from '../src/kepler-models.js'

const tau=2*Math.PI
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const part=(g,label)=>g.children.filter(o=>o.userData.assembly?.name===label)
const attr=o=>o.geometry.attributes.position
const bounds=o=>new T.Box3().setFromObject(o,true)
const geometry=(o,t)=>o.children.find(n=>n.geometry?.type===t)
const error={area:0,time:0}
const gaps={clock:Infinity,shaft:Infinity,rail:Infinity,planet:Infinity,star:Infinity}
let builds=0,frames=0,maxMeshes=0,maxTriangles=0

// Recover phase directly from each drawn point. Unwrap at the positive x
// axis before comparing against the prescribed times in orbital periods.
function phase(x,z,A,B,e,expected){
 const E=Math.atan2(-z/B,x/A)
 const got=(E-e*Math.sin(E))/tau
 const residual=got-expected-Math.round(got-expected)
 error.time=Math.max(error.time,Math.abs(residual))
 near(residual,0,8e-8)
 near((x/A)**2+(z/B)**2,1)
}
function area(mesh,F,full,fraction){
 const p=attr(mesh),origin=p.getX(0)
 near(origin,F)
 near(p.getZ(0),0)
 let sum=0
 for(let i=1;i<p.count;i++){
  assert.equal(p.getY(i),p.getY(0))
  const cross=(p.getX(i)-origin)*p.getZ(i-1)-(p.getX(i-1)-origin)*p.getZ(i)
  assert.ok(cross>=-1e-8)
  sum+=cross/2
 }
 error.area=Math.max(error.area,Math.abs(sum/full-fraction))
 near(sum/full,fraction,1.2e-5)
 return sum/full
}

function checkArcEnd(g,i,edge,planet,end){
 const geo=edge.geometry,{path,radius,tubularSegments,radialSegments}=geo.parameters
 const centre=path.getPoint(end),out=geo.tangents[end*tubularSegments].clone()
 if(!end)out.negate()
 // Each cut must still be sealed when its button is pulled away. Sum
 // only triangles in the end plane, checking their winding independently.
 const p=attr(edge),idx=geo.index.array
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 const onCut=(v,j)=>Math.abs(v.fromBufferAttribute(p,j).sub(centre).dot(out))<1e-6
 let surface=0
 for(let j=0;j<idx.length;j+=3){
  if(!onCut(a,idx[j])||!onCut(b,idx[j+1])||!onCut(c,idx[j+2]))continue
  const area=b.sub(a).cross(c.sub(a)).dot(out)/2
  assert.ok(area>0,'inward or degenerate arc end')
  surface+=area
 }
 near(surface,radialSegments*radius**2*Math.sin(tau/radialSegments)/2,1e-7)

 const limits=part(g,'时段起止标记').filter(o=>o.isInstancedMesh)
 const post=limits.filter(o=>o.geometry.type==='CylinderGeometry')[i]
 const button=limits.filter(o=>o.geometry.type!=='CylinderGeometry')[i]
 const instance=o=>{
  const m=new T.Matrix4()
  o.getMatrixAt(end,m)
  return m.premultiply(o.matrixWorld)
 }
 const position=centre.applyMatrix4(edge.matrixWorld)
 const seats=instance(button),support=instance(post)
 near(position.distanceTo(a.setFromMatrixPosition(seats)),0)
 const shoe=bounds(geometry(planet,'LatheGeometry')),axis=shoe.getCenter(a)
 near(Math.hypot(axis.x-position.x,axis.z-position.z),0)
 const foot=position.y-radius,top=position.y+radius
 let lower=0,upper=0
 for(let j=0;j<attr(button).count;j++){
  b.fromBufferAttribute(attr(button),j).applyMatrix4(seats)
  assert.ok(b.y>=foot-1e-6&&b.y<=top+1e-6)
  const r=Math.hypot(b.x-position.x,b.z-position.z)
  if(Math.abs(b.y-foot)<1e-6)lower=Math.max(lower,r)
  if(Math.abs(b.y-top)<1e-6)upper=Math.max(upper,r)
 }
 assert.ok(lower>=post.geometry.parameters.radiusTop&&upper>=(shoe.max.x-shoe.min.x)/2)
 near(shoe.min.y-top,-.002)
 b.set(0,post.geometry.parameters.height/2,0).applyMatrix4(support)
 near(Math.hypot(b.x-position.x,b.z-position.z),0)
 near(b.y-foot,.003)
}

// A separated post must still be closed when viewed from the planet,
// or from the dial in the case of the clock spindle.
function checkCap(mesh,direction,radius){
 const {geometry:g}=mesh,p=attr(mesh),n=g.parameters.segments
 g.computeBoundingBox()
 const y=direction>0?g.boundingBox.max.y:g.boundingBox.min.y
 const a=new T.Vector3(),b=a.clone(),c=a.clone()
 const onFace=(v,j)=>Math.abs(v.fromBufferAttribute(p,g.index.getX(j)).y-y)<1e-7
 let sum=0
 for(let j=0;j<g.index.count;j+=3){
  if(!onFace(a,j)||!onFace(b,j+1)||!onFace(c,j+2))continue
  const area=direction*b.sub(a).cross(c.sub(a)).y/2
  assert.ok(area>0,'invalid cap winding')
  sum+=area
 }
 near(sum,n*radius**2*Math.sin(tau/n)/2,1e-8)
}

function checkBase(g,e,n,A,B){
 const [base]=part(g,'轨道仪底盘'),[path]=part(g,'行星轨道')
 const [hub]=part(g,'焦点恒星'),star=geometry(hub,'SphereGeometry')
 const [ticks,pins]=part(g,'等时刻度')
 const deck=bounds(geometry(base,'CylinderGeometry')).max.y
 const rail=bounds(path)
 const clock=part(g,'同步计时盘')[0]
 const axis=part(g,'轨道参考轴').filter(o=>o.isMesh&&o.geometry.type==='CylinderGeometry')
 const starFloor=bounds(star).min.y
 for(const planet of part(g,'行星位置标记'))checkCap(part(planet,'行星定位杆')[0],1,.016)
 gaps.star=Math.min(gaps.star,starFloor-deck)
 near(bounds(geometry(hub,'LatheGeometry')).min.y,deck)
 near(hub.position.x,e*A)
 assert.ok(starFloor>deck)
 assert.equal(path.geometry.parameters.closed,true)
 const p=attr(path),width=path.geometry.parameters.radialSegments+1
 for(let j=0;j<width;j++){
  const last=p.count-width+j
  near(p.getX(j),p.getX(last))
  near(p.getY(j),p.getY(last))
  near(p.getZ(j),p.getZ(last))
 }
 assert.equal(attr(ticks).count,16*n)
 assert.ok(pins.isInstancedMesh)
 assert.equal(pins.count,n)
 near(bounds(pins).min.y,deck)
 near(bounds(pins).max.y-rail.min.y,.002)
 for(let i=0;i<8*n;i++){
  const pts=attr(ticks),x=pts.getX(i*2),z=pts.getZ(i*2)
  phase(x,z,A,B,e,i/(8*n))
  near(Math.hypot(pts.getX(2*i+1)-x,pts.getZ(2*i+1)-z),i%8?.062:.126)
  if(i%8)continue
  const m=new T.Matrix4()
  pins.getMatrixAt(i/8,m)
  near(m.elements[12],x)
  near(m.elements[14],z)
  for(const axisPart of axis){
   const d=new T.Vector3(0,axisPart.geometry.parameters.height/2,0).applyQuaternion(axisPart.quaternion)
   const centre=axisPart.position.clone(),a=centre.clone().sub(d),b=centre.clone().add(d)
   // Distance to the finite axis including flat ends, in plan view.
   const dx=Math.max(0,Math.abs(x-centre.x)-Math.abs(d.x)-(Math.abs(d.z)>.01?.006:0))
   const dz=Math.max(0,Math.abs(z-centre.z)-Math.abs(d.z)-(Math.abs(d.x)>.01?.006:0))
   assert.ok(a.distanceTo(b)>.01&&Math.hypot(dx,dz)>=.028999)
  }
 }
 if(clock){
  near(bounds(clock).min.y,deck)
  checkCap(part(clock,'计时指针与轴').find(o=>o.geometry?.type==='LatheGeometry'),-1,.032)
  const hand=clock.children.find(o=>o.isGroup),scale=clock.children.find(o=>o.isLine)
  near(attr(scale).count,4*n)
  gaps.shaft=Math.min(gaps.shaft,bounds(hand).min.y-bounds(scale).max.y)
  for(let j=0;j<512;j++){
   const a=tau*j/512
   gaps.clock=Math.min(gaps.clock,Math.hypot(A*Math.cos(a)-clock.position.x,B*Math.sin(a)-clock.position.z)-.272-.029)
  }
 }
 return {rail,clock}
}

function check(k,e,n,split){
 const A=5*(split?.253:.527),B=A*Math.sqrt(1-e*e),full=Math.PI*A*B/n
 const tables=k.root.children.map(g=>({g,...checkBase(g,e,n,A,B)}))
 let previous
 for(const t of [0,.125,.5,.875,1,.5]){
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  const snapshot=[],fractions=[]
  for(const {g,clock,rail} of tables){
   if(clock){
    const hand=clock.children.find(o=>o.isGroup)
    const direction=new T.Vector3(0,0,-1).applyQuaternion(hand.quaternion)
    near(Math.atan2(direction.x,-direction.z),tau*t/n)
   }
   const markers=part(g,'行星位置标记'),arms=part(g,'星体连线')
   const filled=g.children.filter(o=>o.material?.opacity===.452)
   const empty=g.children.filter(o=>o.material?.opacity===.199)
   assert.equal(filled.length,split?1:2)
   for(const [i,face] of filled.entries()){
    const waiting=empty[i],p=attr(face),q=attr(waiting)
    const planet=markers[i],arm=arms[i],{x,z}=planet.position
    const far=x<0
    const F=e*A,u=(far?.5:0)+(t-.5)/n
    phase(x,z,A,B,e,u)
    assert.ok(k.controls.has(face)&&k.controls.has(waiting))
    assert.deepEqual(face.position.toArray(),waiting.position.toArray())
    assert.equal(face.userData.assembly,waiting.userData.assembly)
    const edge=g.children.find(o=>o.userData.assembly===face.userData.assembly&&o.geometry.type==='TubeGeometry')
    if(t===0||t===1)checkArcEnd(g,i,edge,planet,t)
    assert.equal(p.getX(p.count-1),q.getX(1))
    assert.equal(p.getZ(p.count-1),q.getZ(1))
    assert.equal(p.getY(p.count-1),q.getY(1))
    near(q.getX(1),x)
    near(q.getZ(1),z)
    near(arm.position.x,(x+F)/2)
    near(arm.position.z,z/2)
    near(arm.position.y,p.getY(0))
    near(arm.scale.y,Math.hypot(x-F,z))
    const covered=area(face,F,full,t)
    near(covered+area(waiting,F,full,1-t),1,1.2e-5)
    fractions.push(covered)
    const body=geometry(planet.children.find(o=>o.isGroup),'SphereGeometry')
    const velocity=part(g,'中点速度箭头')[i]
    if(velocity){
     // The arrow is a fixed tangent at an apsis. The planet must be
     // able to pass under the entire cone, not just the shaft centre.
     const box=bounds(velocity),planetTop=planet.getWorldPosition(new T.Vector3()).y+body.geometry.parameters.radius
     assert.ok(box.min.y-planetTop>.01,'velocity arrow intersects the moving planet')
     near((box.min.x+box.max.x)/2,g.position.x+(far?-A:A))
     near(far?box.min.z:box.max.z,0)
     near(box.max.z-box.min.z,1.194*(far?(1-e)/(1+e):1))
    }
    const pole=new T.Vector3(0,1,0).transformDirection(body.matrixWorld)
    near(pole.x,-Math.sin(.31))
    near(pole.y,Math.cos(.31))
    near(pole.z,0)
    const arc=bounds(edge)
    gaps.planet=Math.min(gaps.planet,bounds(body).min.y-arc.max.y)
    gaps.rail=Math.min(gaps.rail,arc.min.y-rail.max.y)
    near(bounds(geometry(planet,'LatheGeometry')).min.y-arc.max.y,-.002)
    snapshot.push(x,z,...body.matrixWorld.elements,...p.array,...q.array)
   }
  }
  assert.equal(fractions.length,2)
  near(fractions[0],fractions[1],1.2e-5)
  if(t===.5){
   if(previous)assert.deepEqual(snapshot,previous)
   previous=snapshot
  }
  frames++
 }
 let triangles=0,meshes=0
 k.root.traverse(o=>{
  if(o.isMesh)triangles+=(o.geometry.index?.count??attr(o).count)/3*(o.count??1)
  if(o.geometry)meshes++
 })
 maxMeshes=Math.max(maxMeshes,meshes)
 maxTriangles=Math.max(maxTriangles,triangles)
 assert.ok(meshes<=68&&triangles<89000)
}

for(let i=0;i<=6;i++)for(let n=6;n<=16;n+=2){
 const e=i/10
 for(const step of n===6||n===16?[0,1,2,3]:[0,1]){
  const k=makeKit()
  k.glow=()=>{}
  try{
   keplerModels.kepler(k,[e,n],step)
   k.root.updateMatrixWorld(true)
   check(k,e,n,step===1||step===2)
   builds++
  }finally{
   dispose(k.root)
  }
 }
}
assert.ok(gaps.star>.04&&gaps.planet>.03&&gaps.rail>.011)
assert.ok(gaps.clock>.1&&gaps.shaft>.011)
console.log('kepler', {builds,frames,error,gaps,maxMeshes,maxTriangles})
