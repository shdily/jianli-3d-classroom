import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/library.js'
import {makeKit,dispose} from '../src/primitives.js'
import {natureModels} from '../src/nature-models.js'
import {lessonSheet} from '../src/lesson-parts.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const vec=(...args)=>new T.Vector3(...args)
const groups={flower:[],heart:[]}
let seat=0,seam=0,dustGap=Infinity,tipGap=Infinity,wallGap=Infinity,arrowChecks=0
function advance(k,t){
 for(const tick of k.ticks)tick(t)
 k.root.updateMatrixWorld(true)
}
// Positive separation of the transformed bounding spheres guarantees clearance
// even for the nonuniformly scaled bumps on the stigma.
function spheres(mesh){
 if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
 return Array.from({length:mesh.count},(_,i)=>{
  const m=new T.Matrix4()
  mesh.getMatrixAt(i,m)
  return mesh.geometry.boundingSphere.clone().applyMatrix4(m.premultiply(mesh.matrixWorld))
 })
}
const gap=(a,b)=>a.center.distanceTo(b.center)-a.radius-b.radius
function flower(k,get){
 const stalk=get('花柄').children[0],cup=get('花托')
 // Probe inside every meridian strip, not only the rim of the stalk.
 for(let j=0;j<32;j++)for(const r of [.02,.09,.15,.23,.29,.317]){
  const a=(j+.371)*Math.PI/16,x=r*Math.sin(a),z=r*Math.cos(a)
  const [top]=new T.Raycaster(vec(x,0,z),vec(0,-1,0)).intersectObject(stalk,false)
  const [bottom]=new T.Raycaster(vec(x,-2,z),vec(0,1,0)).intersectObject(cup,false)
  assert(top&&bottom)
  seat=Math.max(seat,top.point.distanceTo(bottom.point))
 }
 const dust=spheres(get('花药表面花粉')),tips=spheres(get('柱头乳突')),pollen=get('花粉')
 for(const set of [dust,tips])for(const [i,a] of set.entries()){
  for(const b of set.slice(i+1))assert(gap(a,b)>0)
 }
 for(let i=0;i<=200;i++){
  advance(k,i/200)
  for(const grain of spheres(pollen)){
   for(const p of dust)dustGap=Math.min(dustGap,gap(grain,p))
   for(const p of tips)tipGap=Math.min(tipGap,gap(grain,p))
  }
 }
}
function heart(k,get){
 const arrows=get('血流方向箭头'),wall=get('心肌')
 const tubes=get('血液循环路径').children.filter(o=>o.geometry.type==='TubeGeometry')
 const vertex=(mesh,i)=>vec().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld)
 assert.equal(tubes.length,6)
 const targets=[],opaque=[],markers=[]
 k.root.traverse(o=>{
  if(o.isMesh&&!o.material.transparent){
   const group=o.parent.userData.helper?markers:opaque
   group.push(o)
  }
 })
 assert.equal(markers.length,6)
 let offset=0
 for(const [i,tube] of tubes.entries()){
  const {radialSegments:n,tubularSegments:m,path}=tube.geometry.parameters
  const p=path.getPointAt(.5)
  const ray=new T.Raycaster(vec(p.x,p.y,5),vec(0,0,-1))
  const [front]=ray.intersectObjects(opaque,false)
  assert(front.object===arrows,'固定部件挡住箭头')
  ray.far=front.distance
  targets.push(ray)
  for(let row=0;row<7;row++)for(let j=0;j<n;j++){
   const a=vertex(arrows,offset++),b=vertex(tube,(m/2+row-3)*(n+1)+j)
   if(row===0||row===6)seam=Math.max(seam,a.distanceTo(b))
   else{
    const centre=path.getPointAt(.5+(row-3)/m)
    assert(a.distanceTo(centre)>b.distanceTo(centre)+.012)
   }
   if(i===0||i===3){
    const [hit]=new T.Raycaster(vec(a.x,a.y,1),vec(0,0,-1)).intersectObject(wall,false)
    if(hit)wallGap=Math.min(wallGap,a.z-hit.point.z)
   }
  }
 }
 assert.equal(offset,arrows.geometry.attributes.position.count)
 // One complete pass, including the instant the markers cross the arrows.
 for(let j=0;j<=100;j++){
  advance(k,(.73+j/100)/2)
  for(const ray of targets){
   assert.equal(ray.intersectObjects(markers,false).length,0,'血流光点挡住箭头')
   arrowChecks++
  }
 }
}
const restore=geometryCanvas()
try{
 for(const [id,inspect] of Object.entries({flower,heart}))for(let step=0;step<4;step++){
  const k=makeKit(),course=catalog.find(c=>c.id===id)
  try{
   natureModels[id](k,course.params.map(p=>p.value),step)
   advance(k,0)
   const sheet=lessonSheet(k,course)
   try{
    groups[id].push(sheet.list.length)
    for(const item of sheet.list)assert(item.note&&item.body.children.length&&item.diameter>0)
   }finally{sheet.dispose()}
   const parts=[]
   k.root.traverse(o=>{if(o.userData.assembly)parts.push(o)})
   inspect(k,name=>parts.find(o=>o.userData.assembly.name===name))
  }finally{dispose(k.root)}
 }
 assert.deepEqual(groups,{flower:[15,15,15,15],heart:[17,17,17,17]})
 assert(seat<1e-6&&seam<1e-6)
 assert(dustGap>.02&&tipGap>.005&&wallGap>.03&&Number.isFinite(wallGap))
 console.log({groups,seat,seam,dustGap,tipGap,wallGap,arrowChecks})
}finally{restore()}
