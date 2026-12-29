// node tests/fit24-water.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/courses.js'
import {scienceModels} from '../src/science-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const V=T.Vector3,box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
const points=mesh=>{
 const p=mesh.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>new V().fromBufferAttribute(p,i))
}
const gap={water:Infinity,co2:Infinity,conserve:Infinity}
let scenes=0,frames=0,rims=0,worstSeat=0,markerGap=Infinity

// Compare the rim to individual triangles, independent of the axial cuts
// used to build the rods. The nominal sphere radius misses facet recesses.
function seat(rod){
 const atoms=rod.parent.parent.children.filter(o=>o.name.startsWith('atom-'))
 const toLocal=rod.matrixWorld.clone().invert()
 const ring=points(rod)
 const triangle=new T.Triangle(),q=new V()
 for(const sign of [-1,1]){
  const atom=atoms.find(o=>o.getWorldPosition(new V()).applyMatrix4(toLocal).y*sign>0)
  const faces=atom.geometry.index.array,vertices=points(atom)
  const m=atom.matrixWorld.clone().invert().multiply(rod.matrixWorld)
  const rim=ring.filter(p=>sign*p.y>0&&Math.hypot(p.x,p.z)>.001)
  assert.ok(rim.length>=16)
  for(const p of rim){
   const point=p.clone().applyMatrix4(m)
   let nearest=Infinity
   for(let j=0;j<faces.length;j+=3){
    triangle.set(vertices[faces[j]],vertices[faces[j+1]],vertices[faces[j+2]])
    triangle.closestPointToPoint(point,q)
    nearest=Math.min(nearest,point.distanceTo(q))
   }
   worstSeat=Math.max(worstSeat,nearest)
  }
  rims++
 }
 const sleeves=rod.parent.children.filter(o=>o!==rod&&o.name!=='键杆').filter(o=>{
  const p=o.getWorldPosition(new V()).applyMatrix4(toLocal)
  return Math.hypot(p.x,p.z)<1e-6
 })
 assert.equal(sleeves.length,3)
 for(const sleeve of sleeves){
  const m=toLocal.clone().multiply(sleeve.matrixWorld)
  const bore=points(sleeve).map(v=>v.applyMatrix4(m))
  const radius=Math.min(...bore.map(p=>Math.hypot(p.x,p.z)))
  near(radius,rod.geometry.parameters.radiusTop)
  for(const p of bore){
   if(Math.hypot(p.x,p.z)>radius+1e-6)continue
   assert.ok(ring.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<1e-6))
  }
 }
}

function check(course,n,step){
 const {id}=course,k=makeKit()
 try{
  k.glow=(p,c,s,parent)=>k.group(p,parent)
  scienceModels[id](k,[n],step)
  const all=[]
  k.root.traverse(o=>all.push(o))
  const atoms=all.filter(o=>o.name.startsWith('atom-'))
  const rods=all.filter(o=>o.name==='键杆')
  const parts=studyParts(k,course)
  const members=name=>parts.find(p=>p.name===name)?.nodes??[]
  assert.equal(rods.length,n*({water:2,co2:4,conserve:8})[id])
  assert.equal(members('键端套环').length,rods.length*2)
  assert.equal(members('键杆中线标记').length,rods.length)
  assert.equal(members('电解方向光点').length,id==='conserve'?n:0)
  if(n===1&&step===1)rods.forEach(seat)
  const scales=members('键角刻度')
  assert.equal(scales.length,step===1&&id!=='conserve'?n:0)
  const [yaw,pitch]=k.pose
  // Match the default perspective eye in Stage.draw. A negative angular
  // gap means one sphere obscures another even without a physical overlap.
  const eye=new V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(14.7)
  for(let j=0;j<=64;j++){
   const t=j/64
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   const silhouettes=atoms.map(o=>{
    const v=o.getWorldPosition(new V()).sub(eye)
    const radius=o.geometry.parameters.radius*o.getWorldScale(new V()).x
    return {v,angle:Math.asin(radius/v.length())}
   })
   for(const [i,a] of silhouettes.entries())for(const b of silhouettes.slice(i+1)){
    gap[id]=Math.min(gap[id],eye.length()*(a.v.angleTo(b.v)-a.angle-b.angle))
   }
   for(const ticks of scales){
    const group=ticks.parent
    const arc=group.children.find(o=>o.geometry?.type==='TubeGeometry')
    const pointer=group.children.find(o=>o.userData.assembly?.name==='测角光点')
    const q=arc.geometry.parameters.path.getPoint(t)
    near(q.x,pointer.position.x)
    near(q.y,pointer.position.y)
    assert.ok(box(arc).max.z<box(ticks).min.z)
    markerGap=Math.min(markerGap,box(pointer.children[0]).min.z-box(ticks).max.z)
   }
   for(const marker of members('电解方向光点')){
    const arrow=marker.parent.parent.children.find(o=>o!==marker.parent)
    assert.ok(box(marker).min.z>box(arrow).max.z)
    near(marker.getWorldPosition(new V()).x,arrow.getWorldPosition(new V()).x)
   }
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
for(const id of ['water','co2','conserve']){
 const c=catalog.find(o=>o.id===id),[p]=c.params
 for(let n=p.min;n<=p.max;n+=p.step)for(let step=0;step<4;step++)check(c,n,step)
 assert.ok(Number.isFinite(gap[id])&&gap[id]>.015,id+' projected gap '+gap[id])
}
assert.ok(worstSeat<2e-6&&markerGap>.005&&Number.isFinite(markerGap))
console.log({scenes,frames,rims,worstSeat,markerGap,gap})
