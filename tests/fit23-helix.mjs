import assert from 'node:assert/strict'
import * as T from 'three'
import {academyModels} from '../src/academy-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const V=(...p)=>new T.Vector3(...p),bounds=node=>new T.Box3().setFromObject(node,true)
const restore=geometryCanvas()
let scenes=0,frames=0,seam=0,seat=0,armGap=Infinity,dialGap=Infinity
function exercise(id,values,check){
 for(let step=0;step<4;step++){
  const k=makeKit(),parts={}
  try{
   academyModels[id](k,values,step)
   k.root.traverse(o=>{
    const label=o.userData.assembly?.name
    if(label)(parts[label]??=[]).push(o)
   })
   const pose=t=>{
    k.ticks.forEach(fn=>fn(t))
    k.root.updateMatrixWorld(true)
    frames++
   }
   pose(0)
   check(parts,pose)
   scenes++
  }finally{dispose(k.root)}
 }
}

function helix(parts){
 const [deck]=parts.螺旋坡面,vertices=deck.geometry.attributes.position
 const landings=parts.起终点平台.filter(n=>n.geometry.type==='BoxGeometry')
 assert.equal(landings.length,2)
 const supports=parts.步道梁柱.filter(n=>n.geometry.type==='CylinderGeometry')
 const ties=parts.内外护栏.find(n=>n.isInstancedMesh)
 for(const [i,landing] of landings.entries()){
  // Sample the actual tread along the two edges of its top strip.
  const idx=i?vertices.count/4-2:0
  const edge=j=>V().fromBufferAttribute(vertices,idx+j).applyMatrix4(deck.matrixWorld)
  const a=edge(0),b=edge(1),box=bounds(landing),dir=i?-1:1
  for(const u of [0,.25,.5,.75,1])for(const z of [.0005,.002,.01,.1]){
   const p=a.clone().lerp(b,u)
   const [hit]=new T.Raycaster(p.clone().add(V(0,.1,dir*z)),V(0,-1,0)).intersectObject(landing,false)
   assert(hit,'missing tread at the joint')
   seam=Math.max(seam,Math.abs(hit.point.y-p.y))
  }
  // Probe from inside the landing so an embedded support also registers.
  const feet=supports.find(n=>n.isInstancedMesh&&n.count===2)
  for(let j=0;j<feet.count;j++){
   const m=new T.Matrix4()
   feet.getMatrixAt(j,m)
   const p=V().setFromMatrixPosition(m).applyMatrix4(feet.matrixWorld)
   p.y=box.max.y
   if(i)p.z=-.245
   const [hit]=new T.Raycaster(p,V(0,-1,0)).intersectObjects(supports,false)
   assert(hit,'missing support under landing')
   seat=Math.max(seat,Math.abs(hit.point.y-box.min.y))
  }
  let ends=0
  for(let j=0;j<ties.count;j++){
   const m=new T.Matrix4()
   ties.getMatrixAt(j,m)
   const foot=V(0,-ties.geometry.parameters.height/2,0).applyMatrix4(m).applyMatrix4(ties.matrixWorld)
   if(Math.abs(foot.z-dir*.348)>1e-6)continue
   const radius=ties.geometry.parameters.radiusBottom
   assert(foot.x-radius>box.min.x&&foot.x+radius<box.max.x)
   assert(Math.abs(foot.y-box.max.y)<1e-6)
   ends++
  }
  assert.equal(ends,2)
 }
 assert(seam<1e-6&&seat<1e-6)
}

function cyclotron(parts,pose){
 const [ball]=parts.带电粒子,[arm]=parts.回旋半径,[origin,pivot]=parts.回旋中心
 const orbit=bounds(parts.回旋轨道[0]),ticks=bounds(parts.回旋角刻度[0])
 assert(bounds(parts.匀强磁场[0]).max.z<orbit.min.z)
 assert(bounds(pivot).intersectsBox(bounds(origin)))
 for(let j=0;j<=80;j++){
  pose(j/80)
  const charge=bounds(ball),rod=bounds(arm),force=bounds(parts.洛伦兹力[0])
  armGap=Math.min(armGap,force.min.z-rod.max.z)
  dialGap=Math.min(dialGap,charge.min.z-Math.max(orbit.max.z,ticks.max.z))
  const end=d=>V(0,d*arm.geometry.parameters.height/2,0).applyMatrix4(arm.matrixWorld)
  assert(bounds(pivot).containsPoint(end(-1)))
  assert(end(1).distanceTo(ball.getWorldPosition(V()))<ball.children[0].geometry.parameters.radius)
 }
 assert(armGap>.01&&dialGap>.01)
}

try{
 for(let r=3;r<=5;r++)for(let h=2;h<=5;h++)exercise('helix',[r,h],helix)
 for(const sign of [-1,1])for(let b=1;b<=4;b++)exercise('cyclotron',[sign,b],cyclotron)
}finally{restore()}
console.log({scenes,frames,seam,seat,armGap,dialGap})
