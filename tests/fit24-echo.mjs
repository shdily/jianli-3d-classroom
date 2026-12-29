import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atelierModels} from '../src/atelier-models.js'
import {lessonSheet} from '../src/lesson-parts.js'

const eps=3e-7,near=(x,y)=>assert(Math.abs(x-y)<eps,`${x} ≠ ${y}`)
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
}
const counts={}
function scene(id,v,s,run){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 atelierModels[id](k,[v],s)
 const tick=t=>{k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true)}
 tick(0)
 const sheet=lessonSheet(k,{id})
 counts[id]??=sheet.list.length
 assert.equal(sheet.list.length,counts[id])
 assert(sheet.list.every(p=>p.note&&p.body.children.length))
 sheet.dispose()
 run(n=>k.root.getObjectByName(n),n=>{
  const items=[]
  k.root.traverse(o=>{if(o.userData.assembly?.name===n)items.push(o)})
  return items
 },tick,k)
 dispose(k.root)
}
let wave=-Infinity,reflection=0,cradleError=0,rulerError=0,samples=0
for(const d of [34,68,102,136,170])scene('echo',d,(d/34-1)%4,(get,parts,tick,k)=>{
 const horn=get('horn'),wall=get('wall'),packet=get('packet')
 const face=bounds(wall.children[4]).min.x,source=bounds(parts('喇叭口').at(-1)).max.x
 near(face-source,.029*d)
 assert(k.controls.has(wall))
 rulerError=Math.max(rulerError,Math.abs(Math.max(...parts('测距端线').map(o=>bounds(o).max.x))-face))
 const shell=horn.children.find(o=>o.geometry?.parameters.radiusTop===.211)
 const cradle=parts('喇叭支架')[2],ray=new T.Raycaster()
 // Compare opposing surface heights across the entire contact arc.
 for(const dz of [-.061,-.037,-.016,.0001,.016,.037,.061]){
  const p=world(shell)
  p.x=world(cradle).x+.004
  p.z+=dz
  ray.set(p,new T.Vector3(0,-1,0))
  const seat=ray.intersectObject(cradle,false)[0].point.y
  p.y-=1
  ray.set(p,new T.Vector3(0,1,0))
  const bottom=ray.intersectObject(shell,false)[0].point.y
  cradleError=Math.max(cradleError,Math.abs(seat-bottom))
 }
 for(const t of [...Array.from({length:101},(_,i)=>i/100),.4999,.5001,.5,0]){
  tick(t)
  near(packet.position.x,source+.029*d*(1-Math.abs(2*t-1)))
  for(const o of packet.children){
   const front=bounds(o).max.x
   wave=Math.max(wave,front-face)
   if(t===.5)reflection=Math.max(reflection,Math.abs(front-face))
  }
  samples++
 }
})
let rimError=0,coneError=0,overlap=-Infinity
for(const i of [1,2,3])for(let s=0;s<4;s++)scene('eclipse',i,s,(get,parts,tick,k)=>{
 const moon=get('moon-image'),rim=moon.parent.children.find(o=>o.geometry?.type==='TorusGeometry')
 rimError=Math.max(rimError,Math.abs(bounds(rim).min.z-bounds(moon).max.z))
 const [yaw,pitch]=k.pose,eye=new T.Vector3().setFromSphericalCoords(14.7,Math.PI/2-pitch,yaw)
 tick(.347)
 for(let j=1;j<=3;j++){
  const dot=get('observer-'+j)
  assert.equal(k.controls.get(dot).value,j)
  const ray=new T.Raycaster(eye,world(dot).sub(eye).normalize())
  const first=ray.intersectObject(k.root,true).find(hit=>hit.object.material.opacity>.7)
  assert(first?.object===dot,'观察站被遮住 '+j)
 }
 const earth=vertices(get('earth')),lunar=vertices(get('moon'))
 for(const name of ['本影边界面','半影外边界面']){
  // Both rims must share the sphere's rendered vertices, including on
  // the far side. Analytic tangency alone leaves holes between polygons.
  for(const p of vertices(parts(name)[0])){
   const sphere=p.x<1?lunar:earth
   let min=Infinity
   for(const q of sphere)min=Math.min(min,q.distanceToSquared(p))
   coneError=Math.max(coneError,Math.sqrt(min))
  }
 }
 if(i===1){
  const band=vertices(parts('当前站标记')[0]),origin=world(get('earth'))
  const extent=Math.max(...band.map(p=>Math.hypot(p.y-origin.y,p.z-origin.z)))
  const boundary=Math.min(...vertices(get('boundary-1-1')).map(p=>p.y-origin.y))
  overlap=Math.max(overlap,extent-boundary)
 }
})
console.log({counts,samples,wave,reflection,cradleError,rulerError,rimError,coneError,overlap})
assert(counts.echo>=12&&counts.eclipse>=14)
assert(wave<eps&&reflection<eps&&cradleError<eps&&rulerError<eps)
assert(rimError<eps&&coneError<eps&&overlap<0)
