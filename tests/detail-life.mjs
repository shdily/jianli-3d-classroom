// node tests/detail-life.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {lifeModels} from '../src/life-models.js'
import {earParts} from '../src/life.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const xyz=o=>o.getWorldPosition(new T.Vector3())
function pose(k,t){
 for(const fn of k.ticks)fn(t)
 k.root.updateMatrixWorld(true)
}
const costs={ear:[0,0],elbow:[0,0]}
function make(id,value,step){
 const k=makeKit()
 k.glow=(pos,color,size,parent)=>k.group(pos,parent)
 lifeModels[id](k,[value],step)
 pose(k,0)
 let meshes=0,triangles=0
 k.root.traverse(o=>{
  if(!o.isMesh)return
  meshes++
  triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
  assert(o.matrixWorld.elements.every(Number.isFinite))
 })
 const cost=costs[id]
 cost[0]=Math.max(cost[0],meshes);cost[1]=Math.max(cost[1],triangles)
 return k
}
// Transform the actual vertices, including instance transforms, into a
// selected part's frame. The caller consumes each point before the next.
function vertices(o,frame,visit){
 const transform=new T.Matrix4().copy(frame.matrixWorld).invert().multiply(o.matrixWorld)
 const m=new T.Matrix4(),point=new T.Vector3(),pos=o.geometry.attributes.position
 for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
  if(o.isInstancedMesh)o.getMatrixAt(j,m)
  for(let i=0;i<pos.count;i++)visit(point.fromBufferAttribute(pos,i).applyMatrix4(m).applyMatrix4(transform),j)
 }
}
for(let n=1;n<=5;n++)for(let step=0;step<4;step++){
 const k=make('ear',n,step)
 assert.deepEqual([...k.controls.keys()].map(o=>o.userData.assembly.name),earParts)
 assert.deepEqual([...k.controls.values()].map(o=>o.value),[1,2,3,4,5])
 assert(k.labels.some(o=>o.text.includes(earParts[n-1])))
 dispose(k.root)
}
const k=make('ear',4,3)
const [canal,tympanum,chain,cochlea,nerve]=k.controls.keys()
const rim=tympanum.children[0],drum=rim.children.find(o=>o.isGroup)
const cone=drum.children.find(o=>o.geometry.type==='ConeGeometry')
const bones=chain.children[0],plate=bones.children.at(-1)
const [window,socket,chamber]=cochlea.children
const waves=canal.children.filter(o=>o.userData.helper)
assert.equal(waves.length,3)
assert.equal(drum.children.find(o=>o.isInstancedMesh).count,16)
let wallEnd=0,maxSeatDistance=0,minPlateClearance=Infinity
const wall=canal.children[0],points=wall.geometry.attributes.position
const fixed=rim.matrixWorld.clone()
const plane=new T.Plane(new T.Vector3(1,0,0),0).applyMatrix4(fixed)
const lip=socket.geometry.attributes.position
for(let i=socket.geometry.parameters.radialSegments+1;i<lip.count;i++){
 const point=socket.localToWorld(new T.Vector3().fromBufferAttribute(lip,i))
 assert(chamber.worldToLocal(point).length()<.98,'unseated window rim')
}
for(let j=0;j<=96;j++){
 pose(k,j/96)
 assert(rim.matrixWorld.equals(fixed))
 for(let i=0;i<=wall.geometry.parameters.radialSegments;i++){
  const p=rim.worldToLocal(wall.localToWorld(new T.Vector3().fromBufferAttribute(points,i)))
  const dist=Math.hypot(p.x,Math.hypot(p.y,p.z)-.492)
  assert(dist<.023)
  maxSeatDistance=Math.max(maxSeatDistance,dist)
  wallEnd++
 }
 // The centre of the eardrum moves with the malleus. The rim never moves.
 const tip=cone.localToWorld(new T.Vector3(cone.geometry.parameters.height,0,0))
 const handle=bones.localToWorld(bones.children[0].geometry.parameters.path.getPoint(0))
 near(handle.distanceTo(tip),.061)
 near(rim.worldToLocal(tip).x,.076+.0207*Math.sin(12*Math.PI*j/96))
 for(const wave of waves)vertices(wave,canal,p=>{
  assert(plane.distanceToPoint(p)<0,'wave crossed the eardrum')
  // Compare in canal coordinates, including the narrow, inclined exit.
  assert(Math.hypot(p.y-.14,p.z)<.42)
 })
 // The stapes must sit inside the oval rim at both travel extremes,
 // with the receiving chamber behind the rear face of the plate.
 vertices(plate,window,p=>{
  const margin=window.geometry.parameters.radius-window.geometry.parameters.tube-Math.hypot(p.x,p.y)
  minPlateClearance=Math.min(minPlateClearance,margin)
  assert(margin>0,'plate touched the rim')
 })
 const x=xyz(plate).x
 assert(x-.021<xyz(socket).x-.0595&&x+.021>xyz(socket).x-.0595)
 assert(x+plate.geometry.parameters.height/2<xyz(chamber).x-chamber.scale.x)
}
assert(wallEnd>0)
const fibres=nerve.children.filter(o=>o.geometry.type==='TubeGeometry').slice(-5)
const paths=fibres.map(o=>o.geometry.parameters.path.getPoints(200))
let nerveGap=Infinity
for(let i=1;i<paths.length;i++){
 const radii=fibres[i].geometry.parameters.radius+fibres[i-1].geometry.parameters.radius
 for(const a of paths[i])for(const b of paths[i-1])nerveGap=Math.min(nerveGap,a.distanceTo(b)-radii)
}
assert(nerveGap>.007)
dispose(k.root)

let boneGap=Infinity,flexLength=Infinity,extensionLength=0
for(let angle=0;angle<=120;angle+=5){
 const kit=make('elbow',angle,3),arm=kit.root.getObjectByName('forearm'),fixture=arm.parent
 const part=name=>fixture.children.find(o=>o.userData.assembly?.name===name)
 const wrist=kit.root.getObjectByName('wrist'),at=xyz(wrist)
 near(at.distanceTo(xyz(arm)),2.38)
 near(arm.rotation.z,angle*Math.PI/180)
 for(const target of [wrist,arm])assert.equal(kit.controls.get(target).project(at.x,at.y)[0],angle)
 const journal=part('肘关节').children[1].geometry.parameters.radiusTop
 const upper=part('上臂骨').children[0]
 for(const o of arm.children.filter(o=>o.isMesh))vertices(o,fixture,p=>{
  boneGap=Math.min(boneGap,Math.hypot(p.x,p.y)-journal)
  assert(Math.hypot(Math.max(0,p.x+.117),p.y,p.z)>upper.geometry.parameters.radiusTop)
  assert(Math.hypot((p.x+.127)/.184,p.y/.157,p.z/.176)>1)
 })
 const flex=part('肱二头肌'),ext=part('肱三头肌')
 for(const muscle of [flex,ext]){
  const belly=muscle.children[0].children[0]
  vertices(belly,fixture,p=>assert(Math.hypot(p.y,p.z)>.147))
  const sides=[false,false]
  vertices(belly.children[0],belly,p=>{
   if(p.length()>1&&Math.abs(p.z)>.95)sides[Number(p.z>0)]=true
  })
  assert(sides.every(Boolean),'fascicles buried inside muscle')
 }
 const pull=flex.children.at(-1),half=pull.geometry.parameters.height/2
 const end=pull.localToWorld(new T.Vector3(0,half,0))
 const origin=pull.localToWorld(new T.Vector3(0,-half,0))
 const insertion=arm.worldToLocal(end.clone())
 near(insertion.distanceTo(new T.Vector3(.458,.161,.171)),0)
 const moment=(r,d)=>r.x*d.y-r.y*d.x
 assert(moment(end.clone().sub(xyz(arm)),origin.sub(end))>0)
 const wrapped=ext.children.at(-1).geometry.parameters.path
 const tail=wrapped.getPoint(1)
 assert(moment(tail,wrapped.getTangent(1).negate())<0)
 near(arm.worldToLocal(fixture.localToWorld(tail)).distanceTo(new T.Vector3(0,-.329,-.144)),0)
 const l=flex.children[0].children[0].scale.x/.449+2*half
 const r=ext.children[0].children[0].scale.x/.449+wrapped.getLength()
 assert(l<flexLength&&r>extensionLength,'tendon path changed in wrong direction at '+angle)
 flexLength=l;extensionLength=r
 const arc=part('角度示意').children.at(-1).geometry.parameters.path
 const angleBetween=arc.getPoint(0).setZ(0).angleTo(arc.getPoint(1).setZ(0))
 near(angleBetween,(180-angle)*Math.PI/180)
 const before=xyz(wrist)
 for(const t of [.23,.75,1,0]){pose(kit,t);near(before.distanceTo(xyz(wrist)),0)}
 dispose(kit.root)
}
assert(boneGap>.002)
assert(costs.ear[0]<=46&&costs.ear[1]<51000)
assert(costs.elbow[0]<=36&&costs.elbow[1]<23000)
console.log('ear / elbow', {maxSeatDistance,minPlateClearance,nerveGap,boneGap,costs})
