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
let maxJointError=0
let minFont=Infinity,minStroke=Infinity,minPitch=Infinity,maxParallax=0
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
 // Cast from inside each member towards the other. The distances must
 // add up to the probe spacing, including away from a line of tangency.
 const contact=(p,dir,length)=>{
  const other=p.clone().addScaledVector(dir,length)
  const a=shoot(group,p.toArray(),dir.toArray())[0]
  const b=shoot(group,other.toArray(),dir.clone().negate().toArray())[0]
  assert(a&&b&&a.object!==b.object,group.name+' 接合面缺失')
  maxJointError=Math.max(maxJointError,Math.abs(a.distance+b.distance-length))
  near(a.distance+b.distance,length)
 }
 const up=new T.Vector3(0,1,0)
 // Shoulder and saddle meet the underside of each annular tube clamp.
 for(const d of [2.094,2.542]){
  const p=axial.clone().multiplyScalar(d).setY(.35)
  near(shoot(group,p.toArray(),[0,1,0])[0].point.y,.401)
  p.y=.425
  near(shoot(group,p.toArray(),[0,-1,0])[0].point.y,.401)
  for(const z of [-.14,-.08,-.027,.027,.08,.14]){
   const bottom=H-Math.sqrt(.262**2-z**2)
   contact(p.clone().setY(bottom-.0005).addScaledVector(offset,z),up,.009)
  }
 }
 for(const flank of [-1,1]){
  contact(axial.clone().multiplyScalar(1.47).setY(H+.226+flank*.008),axial,.06)
  if(sign>0)contact(axial.clone().multiplyScalar(3.411).setY(H+.217+flank*.018),axial.clone().negate(),.06)
  for(const d of [1.65,1.823,1.884,2.478,2.826,2.917]){
   contact(axial.clone().multiplyScalar(d+flank*.007).setY(H+.19),up,.041)
  }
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
function dial(k,index,theta){
 const pose=lab.views[3],camera=new T.PerspectiveCamera(32,360/261)
 BenchView.prototype.aim.call({...pose,focus:new T.Vector3(...pose.focus),camera,scale:1,fit:0})
 const screen=p=>{
  const {x,y}=p.project(camera)
  assert(Math.max(Math.abs(x),Math.abs(y))<.96,'刻盘读数越界')
  return new T.Vector2((x+1)*180,(1-y)*130.5)
 }
 const labels=k.root.children.filter(o=>o.material?.map&&o.position.y===-.451)
 assert.equal(labels.length,13)
 const ray=new T.Raycaster()
 for(const [i,label] of labels.entries()){
  const {width:w,height:h}=label.geometry.parameters
  const point=(x,y)=>label.localToWorld(new T.Vector3(x*w,y*h,0))
  const left=screen(point(-.5,0)),right=screen(point(.5,0))
  near(left.y,right.y)
  assert(right.x-left.x>16)
  const px=label.material.map.image.height
  const half=Math.floor(px*.81)/px/2
  minFont=Math.min(minFont,screen(point(0,half)).distanceTo(screen(point(0,-half))))
  near(Math.atan2(label.position.z,label.position.x),(i-6)*Math.PI/18)
  // Check the centre for every pointing and the printed corners against
  // the stationary rings, which rise just above the face of the dial.
  for(const [x,y] of builds?[[0,0]]:[[0,0],[-.49,-.34],[.49,-.34],[-.49,.3],[.49,.3]]){
   ray.setFromCamera(point(x,y).project(camera),camera)
   assert(ray.intersectObject(k.root).find(h=>visibleLineage(h.object))?.object===label,'刻盘数字被遮挡')
  }
 }
 const marks=k.root.children.find(o=>o.isInstancedMesh&&o.count===360)
 const m=new T.Matrix4()
 let prev
 for(let j=-60;j<=60;j++){
  marks.getMatrixAt((j+360)%360,m)
  const p=z=>new T.Vector3(.5,.0045,z).applyMatrix4(m).applyMatrix4(marks.matrixWorld)
  const tip=p(0)
  near(Math.atan2(tip.z,tip.x),j*Math.PI/180)
  near(Math.hypot(tip.x,tip.z),1.833)
  const centre=screen(tip)
  if(prev){
   assert(centre.x>prev.x)
   minPitch=Math.min(minPitch,centre.distanceTo(prev))
  }
  prev=centre
  minStroke=Math.min(minStroke,screen(p(-.5)).distanceTo(screen(p(.5))))
 }
 // Back-project the actual pointer onto the 1-degree graduations.
 const start=new T.Vector3(1.661,0,0).applyMatrix4(index.matrixWorld)
 const pointer=shoot(index,start.toArray(),[0,-1,0])[0].point
 const ndc=pointer.clone().project(camera)
 screen(pointer)
 ray.setFromCamera(ndc,camera)
 const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),.458),new T.Vector3())
 maxParallax=Math.max(maxParallax,Math.abs(Math.atan2(p.z,p.x)-theta)*180/Math.PI)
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
  f+=passes*(o.isInstancedMesh?o.count:1)*(o.geometry.index?.count??o.geometry.attributes.position.count)/3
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
 assert.equal(parts.length,12)
 assert(parts.every(p=>p.note&&p.name!=='其余结构'))
 const snapshot=()=>Array.from({length:3},(_,j)=>get('light-packet-'+j).position.toArray())
 const initial=snapshot()
 for(const view of [0,1,2,3]){
  scene.setView(view)
  k.root.updateMatrixWorld(true)
  if(view===3)dial(k,index,theta)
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
 for(const label of k.root.children.filter(o=>o.material?.map&&o.position.y===-.451)){
  near(label.rotation.z,0)
  near(label.scale.x,1);near(label.scale.y,1)
  near(Math.hypot(label.position.x,label.position.z),1.547)
 }
 const restored=new T.Matrix4()
 k.root.children.find(o=>o.isInstancedMesh&&o.count===360).getMatrixAt(1,restored)
 near(new T.Vector3().setFromMatrixScale(restored).z,.007)
 assert.deepEqual(snapshot(),initial)
 dispose(k.root)
 builds++
}
restore()
assert(calls<100&&triangles<60000)
assert(minFont>10&&minPitch>3&&minStroke>1&&maxParallax<.05)
console.log('刻盘 360×261 CSS px',{minFont,minPitch,minStroke,maxParallax})
console.log('instrument-spectrometer',builds,'组',frames,'帧',picks,'次命中',
 '谱线端点最小间隙',minGap.toFixed(6),'镜筒接合最大误差',maxJointError,'峰值提交',calls,'三角形',triangles)
