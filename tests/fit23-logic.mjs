import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {computingModels} from '../src/computing-models.js'

const V=(...args)=>new T.Vector3(...args)
const box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const byType=(o,type)=>o.children.filter(n=>n.geometry?.type===type)
const contact=(a,b)=>near(box(a).max.z,box(b).min.z)
function vertices(o){
 const pos=o.geometry.attributes.position
 return Array.from({length:pos.count},(_,i)=>V().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld))
}
function scene(id,v,inspect){
 const k=makeKit()
 k.glow=()=>{}
 try{
  computingModels[id](k,v,v[0]%4)
  k.root.updateMatrixWorld(true)
  inspect(k,name=>k.root.getObjectByName(name))
 }finally{dispose(k.root)}
}

// Derive the rendered axis from the tube vertices. Sampling the source
// spline alone would miss the straight chords across tight bends.
let maxError=0,samples=0,minGap=Infinity
for(const level of [0,3])scene('pixel',[level,level,level],(k,get)=>{
 const tubes=byType(k.root,'TubeGeometry'),dots=byType(k.root,'SphereGeometry')
 assert.equal(tubes.length,3)
 assert.equal(dots.length,level?3:0)
 for(const [i,tube] of tubes.entries()){
  const {tubularSegments:n,radialSegments:m}=tube.geometry.parameters
  const pts=vertices(tube),rows=Array.from({length:n+1},(_,j)=>pts.slice(j*(m+1),j*(m+1)+m))
  const centers=rows.map(row=>row.reduce((p,q)=>p.add(q),V()).divideScalar(m))
  const gland=box(byType(get('channel-'+i),'CylinderGeometry')[0]),port=box(get('channel-port-'+i))
  for(const p of rows[0])near(p.y,gland.max.y)
  for(const p of rows[n])near(p.z,port.min.z)
  const legs=centers.slice(1).map((b,j)=>new T.Line3(centers[j],b))
  for(const [j,leg] of legs.entries()){
   const d=leg.delta(V())
   for(let a=0;a<m;a++)assert(V().subVectors(rows[j+1][a],rows[j][a]).dot(d)>0,'folded elbow')
  }
  if(!level)continue
  const dot=dots[i],q=V()
  for(let f=0;f<2000;f++){
   for(const tick of k.ticks)tick(f/4000)
   const p=dot.position
   let distance=Infinity
   for(const leg of legs)distance=Math.min(distance,leg.closestPointToPoint(p,true,q).distanceTo(p))
   maxError=Math.max(maxError,distance)
   minGap=Math.min(minGap,Math.min(gland.distanceToPoint(p),port.distanceToPoint(p))-dot.geometry.parameters.radius)
   samples++
  }
 }
})
assert(maxError<.005,maxError)
assert(minGap>.005,minGap)

// Check complete rings where the two spherical surfaces meet the socket.
function seam(left,right){
 const x=box(left).max.x
 near(x,box(right).min.x)
 const points=vertices(right).filter(v=>Math.abs(v.x-x)<1e-6)
 assert(points.length>=40)
 const hub=vertices(left)
 for(const v of points)assert(hub.some(p=>v.distanceTo(p)<1e-6))
}
for(const a of [0,1])for(const b of [0,1])for(const g of [1,2,3])scene('logic',[a,b,g],(_,get)=>{
 for(const [i,value] of [a,b].entries()){
  const button=get('input-'+i),[body,front]=byType(button,'BoxGeometry')
  const [key,cap]=byType(button,'CylinderGeometry')
  contact(body,front)
  contact(front,button.getObjectByName('glyph-'+'AB'[i]))
  contact(front,key)
  contact(key,cap)
  contact(cap,button.getObjectByName('glyph-'+value))
 }
 const gate=get('gate-'+g),[body,plate]=gate.children
 contact(body,plate)
 for(const i of [1,2,3]){
  const digit=gate.getObjectByName('glyph-'+i)
  const select=gate.children.find(o=>o.isMesh&&o.userData.assembly===digit.userData.assembly)
  contact(plate,select)
  contact(select,digit)
 }
 const cover=gate.children.find(o=>o.isGroup&&byType(o,'CylinderGeometry').length)
 const [panel,hub]=byType(cover,'BoxGeometry')
 const traces=byType(cover,'CylinderGeometry').filter(o=>!o.isInstancedMesh)
 assert.equal(traces.length,6)
 for(let i=0;i<6;i+=2){
  const wire=traces[i],pad=traces[i+1]
  contact(pad,panel)
  const [left,middle,right]=[hub,wire,pad].map(box).sort((a,b)=>a.min.x-b.min.x)
  near(left.max.x,middle.min.x)
  near(middle.max.x,right.min.x)
  const face=vertices(pad).filter(p=>Math.abs(p.x-(i===4?right.min.x:left.max.x))<1e-6)
  const flat=new T.Box3().setFromPoints(face)
  for(const axis of ['y','z'])assert(flat.min[axis]<middle.min[axis]&&flat.max[axis]>middle.max[axis])
 }
 const lamp=get('output-'+[a&b,a|b,a^b][g-1])
 const [socket,stem]=byType(lamp,'LatheGeometry'),[glass,core]=byType(lamp,'SphereGeometry')
 seam(socket,glass)
 seam(socket,stem)
 seam(stem,core)
})

// A bounding box misses a plate overhanging the rounded edges. Cast at
// each corner of its actual rear land against the block triangles.
let contacts=0
for(let popped=0;popped<=5;popped++)scene('stack',[popped],(_,get)=>{
 for(let i=1;i<=5;i++){
  const group=get((i<=5-popped?'inside-':'removed-')+i)
  const [body,plate]=byType(group,'BoxGeometry').filter(o=>!o.isInstancedMesh)
  const z=box(plate).min.z
  const land=vertices(plate).filter(p=>Math.abs(p.z-z)<1e-6)
  assert(land.length>=4)
  for(const p of land){
   const ray=new T.Raycaster(p.clone().add(V(0,0,.1)),V(0,0,-1))
   near(ray.intersectObject(body,false)[0].distance,.1)
   contacts++
  }
 }
})
console.log({samples,maxError,minGap,contacts})
