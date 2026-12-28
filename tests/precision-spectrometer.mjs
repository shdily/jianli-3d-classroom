import assert from 'node:assert/strict'
import * as T from 'three'
import {spectrometer as lab} from '../src/instrument-spectrometer.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'
import {BenchView} from '../src/bench-view.js'
import {visibleLineage} from '../src/museum.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas()
const near=(a,b,tol=3e-7)=>{if(!(Math.abs(a-b)<tol))assert.fail(a+' ≠ '+b)}
const H=.663,box=o=>new T.Box3().setFromObject(o,true)
let builds=0,frames=0,picks=0,calls=0,triangles=0,minGap=Infinity
function shoot(nodes,start,dir){
 const ray=new T.Raycaster(new T.Vector3(...start),new T.Vector3(...dir).normalize())
 return ray.intersectObjects([].concat(nodes),true)
}
function optics(group,sign){
 // Check through the actual packed meshes. Front and rear glass transmit
 // light, but a metal cap, solid support or hand wheel blocks the axis.
 const axial=new T.Vector3(sign,0,0).applyQuaternion(group.quaternion)
 const offset=new T.Vector3(0,0,1).applyQuaternion(group.quaternion)
 const beam=(dy,dz)=>{
  const from=new T.Vector3(0,H+dy,0).addScaledVector(offset,dz)
  return shoot(group,from.toArray(),axial.toArray())
 }
 for(const dy of [-.072,0,.072]){
  const hits=beam(dy,.004)
  assert(!hits.some(h=>!h.object.material.transparent),group.name+' 光轴被遮挡')
  near(hits[0].distance,1.486)
  near(hits.at(-1).distance,sign===1?3.374:1.514)
 }
 if(sign<0)near(beam(0,.055).find(h=>!h.object.material.transparent).distance,3.207)
 // Shoulder and saddle meet the underside of each annular tube clamp.
 for(const d of [2.094,2.542]){
  const p=axial.clone().multiplyScalar(d).setY(.35)
  near(shoot(group,p.toArray(),[0,1,0])[0].point.y,.401)
  p.y=.425
  near(shoot(group,p.toArray(),[0,-1,0])[0].point.y,.401)
 }
}
function outlets(k){
 const dots=[...k.controls].filter(([,c])=>c.index===0).map(([o])=>o)
 assert.equal(dots.length,5)
 for(let j=1;j<dots.length;j++){
  const [a,b]=dots.slice(j-1,j+1),axis=b.position.clone().sub(a.position).normalize()
  const extent=o=>axis.clone().applyQuaternion(o.quaternion.clone().invert()).multiply(o.scale).length()*o.geometry.parameters.radius
  const gap=a.position.distanceTo(b.position)-extent(a)-extent(b)
  assert(gap>0)
  minGap=Math.min(minGap,gap)
 }
}
function checkView(k,view){
 const pose=lab.views[view],camera=new T.PerspectiveCamera(32,1.6)
 BenchView.prototype.aim.call({...pose,focus:new T.Vector3(...pose.focus),k,camera,scale:1,fit:view===0?1:0})
 const ray=new T.Raycaster(),hit=(x,y)=>{
  ray.setFromCamera(new T.Vector2(x,y),camera)
  return ray.intersectObject(k.root,true).filter(h=>visibleLineage(h.object))
 }
 const targets=[2,0,1]
 for(const [node,control] of k.controls)if(targets[view]===control.index){
  const p=node.getWorldPosition(new T.Vector3()).project(camera)
  assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1)
  assert.equal(BenchView.prototype.target.call({hit,k},p.x,p.y),control)
  picks++
 }
 let n=0,f=0
 k.root.traverseVisible(o=>{
  if(!o.geometry)return
  const passes=o.material.transparent&&o.material.side===T.DoubleSide?2:1
  n+=passes
  f+=passes*(o.geometry.index?.count??o.geometry.attributes.position.count)/3
 })
 calls=Math.max(calls,n)
 triangles=Math.max(triangles,f)
}
for(const nm of [450,500,550,600,650])for(const density of [300,450,600])for(const i of [0,1,2,3]){
 const k=makeKit(),params=[nm,density,i],scene=lab.build(k,params)
 const theta=Math.asin(nm*density*[-2,-1,1,2][i]/1e6)
 const get=n=>k.root.getObjectByName(n),arm=get('telescope-arm'),index=get('spectrometer-index')
 const stand=k.root.children.filter(o=>o.userData.assembly?.name==='调平座与刻盘')
 const sample=t=>{scene.update(t);k.root.updateMatrixWorld(true);frames++}
 scene.setView(0)
 sample(0)
 near(arm.rotation.y,-theta)
 near(index.rotation.y,-theta)
 near(lab.measure(params)[0].value,theta*180/Math.PI)
 optics(arm,1)
 optics(get('collimator'),-1)
 outlets(k)
 const grating=get('transmission-grating')
 near(box(grating).min.y,shoot(stand,[0,1.5,0],[0,-1,0])[0].point.y)
 near(box(get('collimator')).min.y,shoot(stand,[-1.14,.1,0],[0,-1,0])[0].point.y)
 const foot=new T.Vector3(1.924,-.45,0).applyQuaternion(arm.quaternion)
 const joint=shoot(arm,foot.toArray(),[0,1,0])[0].point.y
 foot.y=0
 near(joint,shoot(index,foot.toArray(),[0,-1,0])[0].point.y)
 for(const [key,c] of k.controls)if(c.index===2){
  const x=key.getWorldPosition(new T.Vector3()).x
  const rim=shoot(stand,[x,-.65,3],[0,0,-1])[0].point.z
  near(shoot(get('order-selector'),[x,-.65,1.55],[0,0,1])[0].point.z,rim)
 }
 const lines=density/15
 for(let j=0;j<lines;j++){
  const z=.868*((j+.5)/lines-.5)
  const hits=shoot(grating,[-.5,H,z],[1,0,0])
  near(hits[0].point.x,-.0205)
  assert(hits.some(h=>h.object.material.transparent))
 }
 const parts=assemblies(k.root)
 assert.equal(parts.length,7)
 assert(parts.every(p=>p.note&&p.name!=='其余结构'))
 const snapshot=()=>Array.from({length:3},(_,j)=>get('light-packet-'+j).position.toArray())
 const initial=snapshot()
 for(const view of [0,1,2,3]){
  scene.setView(view)
  checkView(k,view)
  assert.equal(arm.visible,view===0)
  assert.equal(get('wavelength-fan').visible,view===1)
  assert.equal(get('spectrometer-angle').visible,view===3)
  for(const t of [0,.12,.5,1.22,1.83149,12,0]){
   sample(t)
   for(const [j,[x,y,z]] of snapshot().entries()){
    const r=.098+(view===1?3.074:1.345)*((t*.546+j/3)%1)
    near(x,r*Math.cos(theta));near(y,H);near(z,r*Math.sin(theta))
    if(view===0)assert(r+.038<1.486)
   }
  }
 }
 scene.setView(0)
 sample(0)
 assert.deepEqual(snapshot(),initial)
 dispose(k.root)
 builds++
}
restore()
assert(calls<100&&triangles<60000)
console.log('instrument-spectrometer',builds,'组',frames,'帧',picks,'次命中',
 '谱线端点最小间隙',minGap.toFixed(6),'峰值提交',calls,'三角形',triangles)
