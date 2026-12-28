import assert from 'node:assert/strict'
import * as T from 'three'
import {advancedModels} from '../src/advanced-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const {sin,cos,PI}=Math
const near=(x,y,e=2e-6)=>assert(Math.abs(x-y)<e,x+' ≠ '+y)
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const costs={},times=Array.from({length:33},(_,i)=>i/32).concat([.39,.08,.88,.39])
let frames=0
function setup(id,inputs,step){
 const k=makeKit(),groups=new Map()
 k.glow=()=>{}
 advancedModels[id](k,inputs,step)
 k.root.updateMatrixWorld(true)
 k.root.traverse(o=>{
  const name=o.userData.assembly?.name
  if(!name)return
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push(o)
 })
 assert.equal(k.labels.length>=2&&k.labels.length<=4,true)
 assert.deepEqual([...new Set([...k.controls.values()].map(c=>c.index))].sort(),[0,1])
 function frame(t){
  frames++
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  k.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
  if(t!==0)return
  const parts=studyParts(k,{id})
  assert(parts.length>4&&parts.every(p=>p.name&&p.note))
  let draws=0,tris=0
  k.root.traverseVisible(o=>{
   if(o.isMesh||o.isLine)draws++
   if(o.isMesh)tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3
  })
  const peak=costs[id]??={draws:0,tris:0}
  peak.draws=Math.max(peak.draws,draws)
  peak.tris=Math.max(peak.tris,tris)
 }
 return {k,frame,part:name=>groups.get(name)[0],all:name=>groups.get(name)}
}

function checkSpring(mass,stiffness,step){
 const {k,frame,part,all}=setup('spring',[mass,stiffness],step)
 const block=part('振动滑块'),coil=part('理想轻弹簧'),force=part('回复力箭头')
 const desk=part('水平实验台').children[0],base=part('弹簧固定座')
 const rails=all('水平导轨').filter(o=>o.isMesh)
 const supports=all('水平导轨').find(o=>o.isGroup)
 const eyes=[]
 k.root.traverse(o=>{if(o.geometry?.type==='TorusGeometry')eyes.push(o)})
 assert.equal(eyes.length,2)
 const positions=coil.geometry.attributes.position,normal=coil.geometry.attributes.normal
 const ring=8,rows=positions.count/ring-1
 const pos=i=>new T.Vector3().fromBufferAttribute(positions,i)
 const axis=i=>pos(i*ring).lerp(pos(i*ring+ring/2),.5).applyMatrix4(coil.matrixWorld)
 const fixed=eyes.find(o=>o.parent.parent===base),moving=eyes.find(o=>o!==fixed)
 const railY=bounds(rails[0]).max.y
 // The travel indicator hangs lower than the shoes, outside the rails.
 // Verify both actual bearing faces by casting down at their centre lines.
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
 const contactMeshes=[]
 block.traverse(o=>{if(o.isMesh)contactMeshes.push(o)})
 const feet=contactMeshes.filter(o=>Math.abs(bounds(o).min.y-railY)<1e-6)
 assert(feet.length)
 near(bounds(supports).min.y,bounds(desk).max.y)
 for(const rail of rails){
  near(bounds(rail).max.y,railY)
  assert(bounds(rail).min.y>bounds(desk).max.y)
 }
 const seatHeight=world(fixed).z
 const previous=new Map()
 for(const t of times){
  frame(t)
  const phase=cos(t*2*PI)
  near(world(block).x,.47+1.36*phase)
  near(world(force).x,world(block).x)
  near(force.scale.x,Math.abs(phase))
  assert.equal(force.visible,Math.abs(phase)>1e-5)
  if(force.visible)near(cos(force.rotation.y),-Math.sign(phase))
  const a=axis(0),b=axis(rows)
  near(a.x-world(fixed).x,fixed.geometry.parameters.radius)
  near(world(moving).x-b.x,moving.geometry.parameters.radius)
  near(a.y,world(fixed).y);near(b.y,world(moving).y)
  near(a.z,seatHeight);near(b.z,seatHeight)
  assert((b.x-a.x)/12>2*fixed.geometry.parameters.tube+.016)
  near(coil.scale.x,1)
  for(const row of [0,5,Math.floor(rows*.5),rows-7,rows]){
   const c=axis(row)
   near(c.x,a.x+(b.x-a.x)*row/rows)
   near(Math.hypot(c.y,c.z),seatHeight)
   for(let j=0;j<ring;j++){
    const i=row*ring+j
    const n=new T.Vector3().fromBufferAttribute(normal,i)
    near(n.length(),1)
    const v=pos(i).applyMatrix4(coil.matrixWorld).sub(c)
    near(v.length(),fixed.geometry.parameters.tube)
    near(v.dot(n),v.length())
   }
  }
  for(const foot of feet){
   assert(bounds(foot).min.x>bounds(rails[0]).min.x)
   assert(bounds(foot).max.x<bounds(rails[0]).max.x)
  }
  for(const rail of rails){
   ray.set(new T.Vector3(world(block).x+.117,railY+.006,world(rail).z),down)
   near(ray.intersectObject(rail)[0].distance,.006)
   ray.set(new T.Vector3(world(block).x+.117,railY-.006,world(rail).z),down.clone().negate())
   near(ray.intersectObjects(feet)[0].distance,.006)
  }
  if(previous.has(t))assert.deepEqual(positions.array,previous.get(t))
  if(t===.39)previous.set(t,positions.array.slice())
 }
 dispose(k.root)
}

function checkIncline(angle,mass,step){
 const {k,frame,part,all}=setup('incline',[angle,mass],step)
 const deck=part('光滑斜面'),ramp=deck.parent
 const [shell,shoe]=all('斜面滑块').filter(o=>o.isMesh),slide=shell.parent
 const stand=part('斜面支架'),theta=angle*PI/180
 const size=o=>{
  o.geometry.computeBoundingBox()
  return o.geometry.boundingBox.getSize(new T.Vector3())
 }
 const h=o=>size(o).y
 const high=deck.position.y+h(deck)/2
 near(ramp.rotation.z,-theta)
 near(slide.position.y+shoe.position.y-h(shoe)/2,high)
 near(shoe.position.y+h(shoe)/2,shell.position.y-h(shell)/2)
 // Check both front and rear bracket feet at every tilt. The pins sit
 // below the inclined bed, and their seats meet the underside.
 frame(0)
 let nearest=-Infinity
 const p=new T.Vector3(),below=ramp.matrixWorld.clone().invert()
 stand.traverse(o=>{
  if(!o.isMesh)return
  const vertices=o.geometry.attributes.position
  const transform=below.clone().multiply(o.matrixWorld)
  for(let i=0;i<vertices.count;i++){
   p.fromBufferAttribute(vertices,i).applyMatrix4(transform)
   nearest=Math.max(nearest,p.y)
  }
 })
 near(nearest,high-h(deck),.0001)
 const face=bounds(deck).max.z
 for(const name of ['滑块重力','斜面支持力','重力沿坡分量','重力垂直分量','下滑加速度']){
  const arrows=all(name)
  if(!arrows)continue
  const arrow=arrows[0]
  assert(bounds(arrow).min.z>face)
  const head=arrow.children[1]
  const vector=new T.Vector3(0,h(head)/2,0).applyMatrix4(head.matrixWorld).sub(world(part('矢量起点')))
  if(name==='滑块重力'){near(vector.x,0);near(vector.y,-1.49)}
  else if(name==='斜面支持力'||name==='重力垂直分量'){
   near(vector.length(),1.49*cos(theta));near(vector.x*cos(theta)-vector.y*sin(theta),0)
  }else{
   near(vector.length(),1.49*sin(theta));near(vector.y*cos(theta)+vector.x*sin(theta),0)
  }
 }
 for(const t of times){
  frame(t)
  near(slide.position.x,step===3?1.12*(2*t*t-1):0)
  assert(Math.abs(slide.position.x)+size(shoe).x/2<size(deck).x/2)
  const contact=shoe.localToWorld(new T.Vector3(0,-h(shoe)/2,0))
  near(ramp.worldToLocal(contact).y,high)
 }
 dispose(k.root)
}
for(let step=0;step<4;step++){
 for(const [m,k] of [[1,4],[1,16],[3,12],[4,36]])checkSpring(m,k,step)
 for(let theta=15;theta<=60;theta+=5)checkIncline(theta,1+step,step)
}
assert(costs.spring.draws<60&&costs.spring.tris<16200)
assert(costs.incline.draws<40&&costs.incline.tris<9500)
console.log({frames,costs})
