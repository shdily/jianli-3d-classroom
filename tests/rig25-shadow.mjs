// node tests/rig25-shadow.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as shadow} from '../src/free/shadow.js'
import {lab as orbit} from '../src/free/orbitbench.js'

const v=(...args)=>new T.Vector3(...args)
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
const stats={scenes:0,frames:0,keys:0,pulses:0,minOrbitGap:Infinity,minRimGap:Infinity}
function points(o,parent,instance){
 const m=parent.matrixWorld.clone().invert().multiply(o.matrixWorld)
 if(instance!==undefined){
  const t=new T.Matrix4()
  o.getMatrixAt(instance,t);m.multiply(t)
 }
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>v().fromBufferAttribute(p,i).applyMatrix4(m))
}
function equalVertices(a,b){
 assert.equal(a.length,b.length)
 for(let j=0;j<a.length;j++)near(a[j].distanceTo(b[j]),0)
}
function inspect(lab,values,check){
 const {root,update,duration}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 const sample=t=>{update(t);root.updateMatrixWorld(true);stats.frames++}
 try{
  sample(0)
  check(root,get,sample,duration)
  stats.scenes++
 }finally{dispose(root)}
}
function optics(root,get,sample){
 const keys=root.children.filter(o=>o.isInstancedMesh&&o.name!=='追光点组')
 assert.equal(keys.length,2)
 for(const [i,slot] of shadow.slots.entries()){
  const button=get(slot.name)
  for(const batch of keys){
   const source=button.children.find(o=>o.geometry===batch.geometry)
   equalVertices(points(source,root),points(batch,root,i))
  }
  stats.keys++
 }
 const mask=get('遮光轮廓')
 if(mask){
  const surface=new T.Box3().setFromPoints(points(get('透明片'),root))
  for(const p of points(mask.children[0],root))near(p.x,surface.min.x)
 }
 const dots=root.getObjectsByProperty('name','追光点')
 if(!dots.length)return
 const drawn=get('追光点组'),guides=dots.flatMap(o=>o.parent.children.filter(q=>q.geometry.type==='CylinderGeometry'))
 equalVertices(points(get('光路描线'),root),guides.flatMap(o=>points(o,root)))
 const m=new T.Matrix4(),r=drawn.geometry.parameters.radius
 for(const t of [...Array.from({length:241},(_,i)=>i*.01),1.51,.176,0]){
  sample(t)
  const active=dots.filter(o=>o.visible)
  assert.equal(drawn.count,active.length)
  active.forEach((o,j)=>{
   drawn.getMatrixAt(j,m)
   for(let i=0;i<16;i++)near(m.elements[i],o.matrix.elements[i])
   const p=v().setFromMatrixPosition(m),size=r*v().setFromMatrixScale(m).x
   assert(size>0)
   assert(p.x-size>=get('点光源').position.x-2e-6)
   if(get('投影幕'))assert(p.x+size<=get('投影幕').position.x+2e-6)
   if(mask&&Math.abs(p.x-mask.position.x)<size+.024-2e-6){
    // Only the central ray is allowed through the clear annulus opening.
    const hole=mask.children[0].geometry.parameters.innerRadius
    assert(hole&&Math.hypot(p.y-mask.position.y,p.z)+size<hole)
   }
   stats.pulses++
  })
 }
}

function bench(root,get,sample,duration){
 const panel=get('轨道测量仪'),shells=root.getObjectsByProperty('name','按键外壳')
 assert(shells.length<=4&&shells.length>0)
 const positions=shells.flatMap(o=>points(o,panel))
 const consumed=new Map()
 // Check the complete rendered shells against the independent picking
 // surfaces, including every rounded edge of each button.
 for(const slot of [0,1,3,4])for(const j of orbit.slots[slot].options.keys()){
  const key=get(orbit.slots[slot].name+'键'+j)
  const solids=key.children.filter(o=>o.isMesh&&!o.material.visible)
  assert.equal(solids.length,2)
  for(const o of solids){
   const mesh=points(o,panel)
   const i=positions.findIndex((p,index)=>!consumed.has(index)&&p.distanceTo(mesh[0])<1e-6)
   assert(i>=0)
   equalVertices(mesh,positions.slice(i,i+mesh.length))
   for(let n=i;n<i+mesh.length;n++)consumed.set(n,true)
  }
  stats.keys++
 }
 assert.equal(consumed.size,positions.length)
 const sat=get('卫星标记')
 if(!sat)return
 const focus=get('引力焦点'),globe=get('中心天体球面'),R=globe.geometry.parameters.radius
 const seam=points(globe,focus).filter(p=>Math.abs(p.z)<1e-6)
 const base=points(focus.children[0],focus).filter(p=>Math.abs(p.z)<1e-6)
 for(const p of seam)assert(base.some(q=>p.distanceTo(q)<1e-6))
 const byColor=color=>sat.children.filter(o=>o.isMesh&&o.material.color.getHex()===color)
 const steel=byColor(0xbdd3e4).flatMap(o=>points(o,sat))
 const metal=byColor(0xeda948).flatMap(o=>points(o,sat))
 const wings=byColor(0x126b80).flatMap(o=>points(o,sat))
 for(const side of [-1,1]){
  const span=pts=>new T.Box3().setFromPoints(pts.filter(p=>side*p.x>0).map(p=>v(side*p.x,p.y,p.z)))
  const bus=span(metal.filter(p=>Math.abs(p.x)<.064))
  const joint=span(metal.filter(p=>Math.abs(p.x)>.064))
  const yoke=span(steel.filter(p=>Math.abs(p.x)>.05&&Math.abs(p.x)<.09))
  const panel=span(wings)
  near(bus.max.x,yoke.min.x)
  near(yoke.max.x,joint.min.x)
  near(joint.max.x,panel.min.x)
  near(span(steel.filter(p=>Math.abs(p.x)>.09&&p.z>0)).min.z,panel.max.z)
  near(span(steel.filter(p=>Math.abs(p.x)>.09&&p.z<0)).max.z,panel.min.z)
 }
 const track=new T.Box3().setFromObject(get('椭圆轨道'),true)
 const plate=get('轨道观测盘')
 for(let i=0;i<=64;i++){
  sample(i*duration/64)
  stats.minOrbitGap=Math.min(stats.minOrbitGap,new T.Box3().setFromObject(sat,true).min.z-track.max.z)
  for(const p of points(get('速度箭尖'),plate))stats.minRimGap=Math.min(stats.minRimGap,2.06-Math.hypot(p.x,p.y))
 }
}
for(const {values} of shadow.presets)inspect(shadow,values,optics)
for(const a of [1,2,3])for(const c of [1,2,3])inspect(shadow,[a,c,0,3,3],optics)
for(const a of [0,1,2,3])for(const b of [0,4])inspect(orbit,[a,b,6,0,6],bench)
assert(stats.minOrbitGap>.004&&stats.minRimGap>.01)
console.log(stats)
