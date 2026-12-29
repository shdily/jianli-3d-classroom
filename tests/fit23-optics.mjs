// node tests/fit23-optics.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/courses.js'
import {scienceModels} from '../src/science-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const V=T.Vector3,box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
const center=b=>b.getCenter(new V())
function points(mesh){
 const p=mesh.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>new V().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld))
}
function instances(mesh){
 return Array.from({length:mesh.count},(_,i)=>{
  const m=new T.Matrix4()
  mesh.getMatrixAt(i,m)
  return m.premultiply(mesh.matrixWorld)
 })
}
let scenes=0,frames=0,maxCrossing=0,postGap=Infinity
function hardware(part,fluid,water){
 const [base,...parts]=part(water?'水槽底座':'镜座与边框').map(box)
 near(base.max.y,fluid.min.y)
 if(water){
  const rim=part('水面边界').map(box)
  for(const b of parts)near(b.min.y,base.max.y)
  for(const post of parts.filter(b=>b.max.y>base.max.y+1)){
   const {x,z}=center(post)
   const cap=rim.find(b=>Math.abs(center(b).x-x)<1e-6&&Math.abs(center(b).z-z)<1e-6)
   near(post.max.y,cap.min.y)
   postGap=Math.min(postGap,(x>0?post.min.x:-post.max.x)-fluid.max.x,
    (z>0?post.min.z:-post.max.z)-fluid.max.z)
   const rail=rim.find(b=>b.min.x<0&&b.max.x>0&&center(b).z*z>0)
   const end=rim.find(b=>b.min.z<0&&b.max.z>0&&center(b).x*x>0)
   near(x>0?rail.max.x:rail.min.x,x>0?cap.min.x:cap.max.x)
   near(z>0?end.max.z:end.min.z,z>0?cap.min.z:cap.max.z)
  }
  for(const b of rim){
   near(center(b).y,fluid.max.y)
   assert.ok(!b.intersectsBox(fluid))
  }
 }else{
  const rails=parts.filter(b=>b.max.y>base.max.y)
  assert.equal(rails.length,4)
  for(const b of rails){
   near(b.min.y,base.max.y)
   assert.ok(b.max.y<fluid.max.y)
   near(b.max.x-b.min.x>1?Math.abs(center(b).z)-b.getSize(new V()).z/2:
    Math.abs(center(b).x)-b.getSize(new V()).x/2,b.max.x-b.min.x>1?fluid.max.z:fluid.max.x)
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const feet=parts.filter(b=>b.max.y<=base.max.y&&center(b).x*sx>0&&center(b).z*sz>0)
    .sort((a,b)=>b.min.y-a.min.y)
   assert.equal(feet.length,3)
   feet.forEach((b,j)=>near(b.max.y,j?feet[j-1].min.y:base.min.y))
  }
 }
}

function check(id,angle,step){
 const k=makeKit(),water=id==='refraction'
 try{
  k.glow=(p,c,s,parent)=>k.group(p,parent)
  scienceModels[id](k,[angle],step)
  k.root.updateMatrixWorld(true)
  const part=name=>k.root.children.filter(o=>o.userData.assembly?.name===name)
  const fluid=box(part(water?'水体':'平面镜')[0]),O=part('入射点')[0].position
  near(O.y,fluid.max.y)
  if(step===0)hardware(part,fluid,water)
  const sides=[part('入射光'),part(water?'折射光':'反射光')]
  const [incoming,outgoing]=sides.map(side=>side.filter(o=>o.isMesh)
   .sort((a,b)=>a.geometry.parameters.radiusTop-b.geometry.parameters.radiusTop))
  // Compare the actual shared rim vertices on both the core and the halo.
  for(const j of [0,1]){
   const a=points(incoming[j]),b=points(outgoing[j])
   const matches=a.filter(p=>b.some(q=>p.distanceTo(q)<2e-6))
   assert.ok(matches.length>=7,'seam between rays')
   for(const p of matches)near(water?p.y-O.y:p.x,0)
  }
  const ends=[incoming[0],outgoing[0]].map((ray,j)=>{
   const h=ray.geometry.parameters.height/2*(j?1:-1)
   near(new V(0,-h,0).applyMatrix4(ray.matrixWorld).distanceTo(O),0)
   return new V(0,h,0).applyMatrix4(ray.matrixWorld)
  })
  const [a,b]=ends,axes=ends.map(p=>p.clone().sub(O).normalize())
  near(axes[0].x,-Math.sin(angle*Math.PI/180))
  near(axes[1].x,-axes[0].x/(water?1.333:1))
  assert.ok(axes[0].y>0&&axes[1].y*(water?-1:1)>0)
  const [ring,ticks]=part('角度刻度')
  const radius=ring.geometry.parameters.radius
  for(const m of instances(ticks)){
   const p=new V().setFromMatrixPosition(m).sub(O)
   p.z=0
   near(p.length(),radius)
   near(p.normalize().dot(new V(0,1,0).transformDirection(m)),Math.sign(p.y))
   const divisions=Math.atan2(p.x,Math.abs(p.y))*36/Math.PI
   near(divisions,Math.round(divisions))
  }
  const bead=part('光路示踪点')[0],depth=-bead.children[0].geometry.parameters.radius
  const dashes=instances(part('法线')[0])
  for(const [j,side] of sides.entries()){
   for(const node of side){
    const bounds=box(node)
    maxCrossing=Math.max(maxCrossing,j&&water?bounds.max.y-O.y:O.y-bounds.min.y)
   }
   const tip=side.find(o=>o.isGroup).children[1]
   const arc=part(j?(water?'折射角':'反射角'):'入射角')[0]
   if(!arc)continue
   const curve=arc.geometry.parameters.path,start=curve.getPoint(0),end=curve.getPoint(1)
   near(start.x,0)
   assert.ok(dashes.some(m=>Math.abs(start.clone().applyMatrix4(m.clone().invert()).y)<=.5))
   const v=end.clone().sub(O)
   v.z=0
   near(v.clone().normalize().distanceTo(axes[j]),0)
   near(v.length(),Math.abs(start.y-O.y))
   assert.ok(box(arc).max.z<depth)
   for(const p of points(tip)){
    const d=p.sub(O).length()
    assert.ok(d>v.length()+.1&&d<radius-.08)
   }
  }
  for(const ext of part('入射光延长线')){
   const p=ext.position.clone().sub(O)
   p.z=0
   near(p.normalize().dot(axes[0]),-1)
   assert.ok(box(ext).max.y<O.y&&box(ext).max.z<depth)
  }
  if(!water)near(box(part('入射点')[0]).min.y,O.y)
  const hit=.5*a.distanceTo(O)/(a.distanceTo(O)+b.distanceTo(O))
  for(const t of [0,.1,hit-.001,hit,hit+.001,.43,.5,.5+hit,1]){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   if(t===hit||t===.5+hit)near(bead.position.distanceTo(O),0)
   if(!water)assert.ok(box(bead.children[1]).min.y>=O.y-2e-6)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
for(const id of ['reflection','refraction']){
 const [p]=catalog.find(c=>c.id===id).params
 for(let angle=p.min;angle<=p.max;angle+=p.step)check(id,angle,2)
 for(const angle of [p.min,p.value,p.max])for(const step of [0,1,3])check(id,angle,step)
}
assert.ok(maxCrossing<2e-6&&postGap>.0069&&Number.isFinite(postGap))
console.log({scenes,frames,maxCrossing,postGap})
