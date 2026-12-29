// node tests/fit23-earth.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {scienceModels} from '../src/science-models.js'

const v=(...args)=>new T.Vector3(...args),pos=o=>o.getWorldPosition(v())
const radius=o=>o.geometry.parameters.radius*o.getWorldScale(v()).x
const gap={},min=(name,d)=>gap[name]=Math.min(gap[name]??Infinity,d)
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
let scenes=0,frames=0

// Include the interiors of faces and every placement of a shared mesh.
function surfaces(root,visit){
 const face=new T.Triangle(),m=new T.Matrix4()
 root.traverse(o=>{
  if(!o.isMesh||!o.material.visible)return
  const {index,attributes:{position}}=o.geometry
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh){o.getMatrixAt(j,m);m.premultiply(o.matrixWorld)}
   else m.copy(o.matrixWorld)
   for(let i=0;i<index.count;i+=3){
    face.a.fromBufferAttribute(position,index.getX(i)).applyMatrix4(m)
    face.b.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(m)
    face.c.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(m)
    visit(face)
   }
  }
 })
}
function clearance(name,root,center,r){
 const q=v()
 surfaces(root,f=>min(name,f.closestPointToPoint(center,q).distanceTo(center)-r))
}
function cameraFrame(k){
 const [yaw,pitch]=k.pose,camera=new T.PerspectiveCamera()
 camera.position.setFromSphericalCoords(14.7,Math.PI/2-pitch,yaw)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 return q=>q.clone().applyMatrix4(camera.matrixWorldInverse)
}
function globe(body){
 const center=pos(body),q=v()
 const air=body.children.find(o=>o.geometry?.type==='SphereGeometry'&&!o.name)
 let inside=Infinity,outer=0
 surfaces(air,f=>inside=Math.min(inside,f.closestPointToPoint(center,q).distanceTo(center)))
 for(const ring of body.children.filter(o=>o.geometry?.type==='TorusGeometry')){
  clearance('gridSurface',ring,center,radius(body))
  surfaces(ring,f=>{outer=Math.max(outer,...[f.a,f.b,f.c].map(p=>p.distanceTo(center)))})
 }
 min('gridAir',inside-outer)
}
function earth(k,parts,h){
 const body=k.root.getObjectByName('earth-surface'),border=k.root.getObjectByName('earth-terminator')
 const dot=k.root.getObjectByName('earth-marker'),p=pos(dot),center=pos(body)
 if(!h)globe(body)
 const pin=parts('地面观测点').find(o=>o.geometry?.type==='CylinderGeometry')
 const foot=v(0,-pin.geometry.parameters.height/2,0).applyMatrix4(pin.matrixWorld)
 const air=body.children.find(o=>o.geometry?.type==='SphereGeometry'&&o!==dot)
 near(foot.distanceTo(center),h===6||h===18?radius(border)+border.geometry.parameters.tube:radius(air))
 min('markerSurface',p.distanceTo(center)-radius(body)-radius(dot))
 clearance('terminatorSurface',border,center,radius(body))
 clearance('markerTerminator',border,p,radius(dot))
 const light=body.material.uniforms.lightDir.value.clone().transformDirection(body.matrixWorld)
 near(light.x,1)
 near(v(0,0,1).transformDirection(border.matrixWorld).dot(light),1)
 const turns=parts('自转方向'),moving=turns.find(o=>o.children.some(c=>c.geometry?.type==='SphereGeometry'))
 for(const o of turns)if(o!==moving)clearance('turnMarker',o,p,radius(dot))
 for(const o of parts('太阳光'))if(o.children[0].geometry.type==='CylinderGeometry'){
  clearance('rayMarker',o,p,radius(dot))
  near(v(0,1,0).transformDirection(o.children[0].matrixWorld).dot(light),-1)
 }
 const eye=cameraFrame(k),mark=eye(p)
 let last
 for(let n=0;n<=96;n++){
  k.ticks.forEach(fn=>fn(n/96))
  const pulse=pos(moving),q=pulse.clone().sub(center)
  if(last)assert(last.cross(q).y>0)
  const r=radius(moving.children[0]),d=eye(pulse),scale=mark.z/d.z
  min('pulseMarker',pulse.distanceTo(p)-r-radius(dot))
  min('projectedPulse',d.multiplyScalar(scale).distanceTo(mark)-r*scale-radius(dot))
  last=q
  frames++
 }
}
function moon(k,parts){
 const [body]=parts('地球'),[luna]=parts('月球'),[ring]=parts('当前位置圈')
 const [orbit]=parts('月球轨道'),[ticks]=parts('轨道刻度'),[inset]=parts('月相小窗')
 const p=pos(luna),observer=pos(body).sub(p).normalize()
 const light=luna.material.uniforms.lightDir.value
 near(light.clone().transformDirection(luna.matrixWorld).x,1)
 min('sameFace',v(0,0,1).transformDirection(luna.matrixWorld).dot(observer))
 min('insetLight',light.dot(inset.material.uniforms.sun.value))
 const rim=ring.geometry.parameters.radius+ring.geometry.parameters.tube
 clearance('orbitMoon',orbit,p,radius(luna))
 clearance('ticksMoon',ticks,p,radius(luna))
 for(const o of [orbit,ticks,...parts('地球观测方向'),...parts('太阳光')])clearance('ringClear',o,p,rim)
 for(const station of parts('月相站位')){
  clearance('stationOrbit',orbit,pos(station),radius(station))
  clearance('stationTick',ticks,pos(station),radius(station))
 }
 // Perspective from the four classroom presets, measured on the plane through the Moon.
 const eye=cameraFrame(k),c=eye(p)
 const projection=q=>q.multiplyScalar(c.z/q.z)
 const face=new T.Triangle(),q=v()
 let extent=0
 surfaces(luna,f=>{for(const a of [f.a,f.b,f.c])extent=Math.max(extent,projection(eye(a)).distanceTo(c))})
 surfaces(ring,f=>{
  face.set(...[f.a,f.b,f.c].map(a=>projection(eye(a))))
  min('projectedRing',face.closestPointToPoint(c,q).distanceTo(c)-extent)
 })
}
for(const [id,start,count,check] of [['earth',0,24,earth],['moon',1,8,moon]]){
 for(let step=0;step<4;step++)for(let i=start;i<start+count;i++){
  const k=makeKit(),byName={}
  k.glow=(p,c,s,parent)=>k.group(p,parent)
  try{
   scienceModels[id](k,[i],step)
   k.root.updateMatrixWorld(true)
   k.root.traverse(o=>{if(o.userData.assembly)(byName[o.userData.assembly.name]??=[]).push(o)})
   if(id==='moon'&&i===1)globe(byName['地球'][0])
   check(k,name=>byName[name]??[],i)
   scenes++
  }finally{dispose(k.root)}
 }
}
console.log({scenes,frames,...Object.fromEntries(Object.entries(gap).map(([k,v])=>[k,+v.toFixed(6)]))})
near(gap.sameFace,1)
near(gap.insetLight,1)
for(const [name,d] of Object.entries(gap))assert(d>.0001,name)
