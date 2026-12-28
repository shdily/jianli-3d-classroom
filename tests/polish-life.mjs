// node tests/polish-life.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {lifeModels} from '../src/life-models.js'

const restore=geometryCanvas(),near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const box=o=>new T.Box3().setFromObject(o)
const position=o=>o.getWorldPosition(new T.Vector3())
const instances=o=>Array.from({length:o.count},(_,i)=>{
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
})
const costs={}
let scenes=0,frames=0,minRing=Infinity,minMarker=Infinity
function exercise(id,v,verify,step=2){
 const k=makeKit()
 lifeModels[id](k,v,step)
 scenes++
 let saved,previous
 for(const t of [0,.125,.25,.375,.5,.625,.75,.875,1,0]){
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  let meshes=0,faces=0
  const pose=[]
  k.root.traverse(o=>{
   if(!o.isMesh)return
   meshes++
   faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
   pose.push(...o.matrixWorld.elements,o.material.emissiveIntensity??0,o.material.opacity)
  })
  assert(pose.every(Number.isFinite))
  if(!saved)saved=pose
  else if(!t)assert.deepEqual(pose,saved,id+' reset')
  if(t===.25)assert.notDeepEqual(pose,previous,id+' no motion')
  if(!costs[id]||faces>costs[id][1])costs[id]=[meshes,faces]
  previous=pose
  verify(k,t)
  frames++
 }
 dispose(k.root)
}
for(let n=1;n<=4;n++)exercise('root',[n],(k,t)=>{
 const sections=[...k.controls.keys()],marker=k.root.children[0].children.find(o=>o.userData.helper)
 const [lo,hi]=[[-1.99,-1.41],[-1.41,-.7],[-.7,.42],[.42,1.98]][n-1]
 assert(marker.position.y>lo&&marker.position.y<hi)
 if(t!==0)return
 const mature=sections[3],cells=mature.children[0],p=cells.geometry.attributes.position
 for(let i=0;i<p.count;i++)assert(Math.abs(Math.atan2(p.getX(i),p.getZ(i)+.542))<Math.PI/14)
 const hairs=mature.children.filter(o=>o.isInstancedMesh&&o.geometry.type==='TubeGeometry')
 assert.equal(hairs.reduce((a,o)=>a+o.count,0),30)
 const centers=instances(cells).map(m=>new T.Vector3().setFromMatrixPosition(m))
 for(const hair of hairs)for(const m of instances(hair)){
  const a=hair.geometry.parameters.path.getPoint(0).applyMatrix4(m)
  assert(centers.some(c=>Math.abs(c.y-a.y)<.21&&Math.hypot(c.x-a.x,c.z-a.z)<.045))
 }
})
for(const n of [0,5,10])exercise('mixture',[n],k=>{
 const board=k.root.children[0],rings=board.children.filter(o=>o.geometry?.type==='TorusGeometry')
 const tray=box(board.children.find(o=>o.isInstancedMesh))
 assert.equal(rings.length,10)
 for(const [i,g] of [...k.controls.keys()].entries()){
  const rim=box(rings[i])
  assert(rim.min.z<tray.max.z&&rim.max.z>tray.max.z)
  for(const o of g.children){
   const c=position(o),r=o.geometry.parameters.radius
   assert(c.z-r>tray.max.z)
   assert(Math.hypot(c.x-g.position.x,c.y-g.position.y)+r<.544)
  }
 }
})
for(const s of [5,10,15,20,25,30])for(const w of [40,100])exercise('solute',[s,w],(k,t)=>{
 const ring=k.root.children[0],piece=k.root.getObjectByName('solute')
 const dial=ring.children.find(o=>o.isGroup)
 const rim=dial.children[0].geometry.attributes.position
 let inside=Infinity
 for(let i=0;i<rim.count;i++)inside=Math.min(inside,Math.hypot(rim.getX(i),rim.getY(i)))
 assert(Math.hypot(piece.position.x,piece.position.y)+1.67<inside)
 if(t!==.5)return
 for(const bars of k.root.children.filter(o=>o.isInstancedMesh)){
  const column=bars.userData.assembly
  const [base,cap]=k.root.children.filter(o=>o.geometry?.type==='BoxGeometry'&&!o.isInstancedMesh&&o.userData.assembly===column)
  let y=box(base).max.y
  for(const m of instances(bars)){
   const b=new T.Box3().setFromBufferAttribute(bars.geometry.attributes.position).applyMatrix4(m)
   near(b.min.y,y);y=b.max.y
  }
  near(y,box(cap).min.y)
 }
})
for(const n of [8,9,10])exercise('isotopes',[n],k=>{
 const [cluster,board]=k.root.children
 const tiles=board.children.find(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry')
 const counters=board.children.filter(o=>o.geometry.type==='SphereGeometry')
 const seats=instances(board.children.find(o=>o.isInstancedMesh&&o.geometry.type==='TorusGeometry'))
 assert.equal(counters.length,18)
 for(const [i,o] of counters.entries()){
  const p=position(o),q=new T.Vector3().setFromMatrixPosition(seats[i])
  near(p.x,q.x);near(p.y,q.y)
  assert(p.z-o.geometry.parameters.radius<box(tiles).max.z)
 }
 const ring=cluster.children.find(o=>o.userData.helper).geometry.parameters
 for(const o of cluster.children.filter(o=>o.name))assert(position(o).distanceTo(position(cluster))+o.geometry.parameters.radius<ring.radius-ring.tube)
})
for(let z=8;z<=12;z++)exercise('ions',[z],k=>{
 const rims=[]
 k.root.traverse(o=>{if(o.geometry?.type==='TorusGeometry')rims.push(o)})
 assert.equal(rims.length,Math.abs(z-10))
 for(const o of rims){
  const {radius,tube}=o.geometry.parameters
  assert((radius-tube)*o.scale.x>o.parent.children[0].geometry.parameters.radius)
 }
 if(rims.length===2)minRing=Math.min(minRing,box(rims[1]).min.x-box(rims[0]).max.x)
})
assert(minRing>.004)
for(const a of [5,20])exercise('ecosystem',[a,25-a],(k,t)=>{
 const plant=k.root.getObjectByName('level-0').children.find(o=>o.isGroup)
 const path=plant.children[0].geometry.parameters.path
 for(const [i,leaf] of plant.children.filter(o=>o.isGroup).entries())near(leaf.position.distanceTo(path.getPointAt((.234+.187*i)/1.473)),0)
 const larva=k.root.getObjectByName('level-1')
 const segments=larva.children.filter(o=>!o.isInstancedMesh&&o.geometry?.type==='SphereGeometry')
 assert.equal(segments.length,7)
 const legs=larva.children.filter(o=>o.geometry?.parameters.radiusTop===.039)
 const feet=instances(k.root.getObjectByName('larva-feet'))
 assert.equal(legs.length,12)
 for(const [i,leg] of legs.entries()){
  const h=leg.geometry.parameters.height/2
  near(leg.localToWorld(new T.Vector3(0,-h,0)).distanceTo(new T.Vector3().setFromMatrixPosition(feet[i])),0)
  near(leg.localToWorld(new T.Vector3(0,h,0)).y,position(segments[1+Math.floor(i/2)]).y-.068)
 }
},1)
for(const i of [1,2])exercise('carbon',[i],k=>{
 const atom=k.root.getObjectByName('focus-carbon')
 const neighbors=k.root.getObjectsByProperty('name','near-carbon')
 const cursors=k.root.children.filter(o=>o.userData.helper)
 assert.equal(cursors.length,neighbors.length)
 for(const cursor of cursors){
  const halo=cursor.children[1].geometry.parameters
  for(const site of [atom,...neighbors])minMarker=Math.min(minMarker,
   position(cursor).distanceTo(position(site))-site.geometry.parameters.radius-halo.radius-halo.tube)
 }
})
assert(minMarker>.042)
restore()
console.log({scenes,frames,minRing,minMarker,costs})
