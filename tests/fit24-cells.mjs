import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {scienceModels} from '../src/science-models.js'

const V=T.Vector3,box=o=>new T.Box3().setFromObject(o,true)
const stats={seam:0,pores:0,bridges:0,domes:0,ductRays:0,frames:0,cellGap:Infinity,markerGap:Infinity}
function points(o,i){
 const m=o.matrixWorld.clone()
 if(i!==undefined){
  const instance=new T.Matrix4()
  o.getMatrixAt(i,instance);m.multiply(instance)
 }
 const a=o.geometry.attributes.position
 return Array.from({length:a.count},(_,j)=>new V().fromBufferAttribute(a,j).applyMatrix4(m))
}
function contact(d){
 stats.seam=Math.max(stats.seam,Math.abs(d))
 assert(Math.abs(d)<2e-6,'接合误差 '+d)
}
function match(p,ring){contact(Math.min(...ring.map(q=>p.distanceTo(q))))}
function scene(id,value,step){
 const k=makeKit(),nodes=[]
 k.glow=(pos,c,s,parent)=>k.group(pos,parent)
 scienceModels[id](k,[value],step)
 k.root.traverse(o=>nodes.push(o))
 const tick=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)}
 tick(0)
 return {root:k.root,tick,parts:name=>nodes.filter(o=>o.userData.assembly?.name===name)}
}

for(const id of ['plant','animal']){
 const {root,parts}=scene(id,75,2)
 try{
  const membrane=root.getObjectByName('nuclear-envelope'),pores=parts('核孔')[0]
  const ray=new T.Raycaster()
  assert.equal(pores.count,48)
  for(let i=0;i<pores.count;i++){
   const vertices=points(pores,i),attr=pores.geometry.attributes.position
   for(const [j,p] of vertices.entries()){
    const normal=p.clone().sub(membrane.position).normalize()
    ray.set(p.clone().addScaledVector(normal,.1),normal.negate())
    const gap=ray.intersectObject(membrane)[0].distance-.1
    if(attr.getY(j)===0)contact(gap)
    else assert(gap>.001)
   }
   stats.pores++
  }
  assert.equal(parts('线粒体内膜').length,id==='plant'?2:4)
  if(id==='plant'){
   const discs=root.getObjectByName('thylakoids'),links=parts('叶绿体基质片层')[0]
   assert.equal(links.count,14)
   // Each end of a bridge should follow the faces of the middle disc,
   // including both creases of the faceted rim.
   const indices=discs.geometry.index.array,closest=new V()
   for(let i=0;i<links.count;i++){
    const ends=points(links,i)
    for(const side of [-1,1]){
     const disc=15*Math.floor(i/2)+5*(i%2+(side>0?1:0))+2
     const v=points(discs,disc)
     for(const [j,p] of ends.entries()){
      if(Math.sign(links.geometry.attributes.position.getX(j))!==side)continue
      let gap=Infinity
      for(let n=0;n<indices.length;n+=3){
       const tri=new T.Triangle(v[indices[n]],v[indices[n+1]],v[indices[n+2]])
       if(tri.getArea()<1e-10)continue
       gap=Math.min(gap,tri.closestPointToPoint(p,closest).distanceTo(p))
      }
      contact(gap)
     }
    }
    stats.bridges++
   }
  }else{
   assert.equal(parts('高尔基体囊泡')[0].count,8)
   for(const name of ['粗面内质网','高尔基体']){
    const tips=parts(name).find(o=>o.isInstancedMesh),tubes=parts(name).filter(o=>!o.isInstancedMesh)
    assert.equal(tips.count,tubes.length*2)
    for(const [i,tube] of tubes.entries())for(const side of [0,1]){
     const body=points(tube),ring=side?body.slice(-11):body.slice(0,11)
     const dome=points(tips,i*2+side),rim=dome.slice(-11)
     for(const p of rim)match(p,ring)
     // No half of a sphere buried inside the open end of the tube.
     const plane=new T.Plane().setFromCoplanarPoints(ring[0],ring[3],ring[6])
     const sign=Math.sign(plane.distanceToPoint(side?body.at(-12):body[11]))
     for(const p of dome)assert(plane.distanceToPoint(p)*sign<2e-6)
     stats.domes++
    }
   }
  }
 }finally{dispose(root)}
}

const {root,parts}=scene('lungs',45,0)
try{
 const sac=parts('肺泡壁').find(o=>!o.isInstancedMesh),inner=parts('肺泡内表面')[0]
 const duct=parts('肺泡管').find(o=>o.geometry.type==='CylinderGeometry')
 const inlet=parts('肺泡管').find(o=>o.geometry.type==='RingGeometry')
 const lining=parts('肺泡管内壁')[0],center=sac.getWorldPosition(new V())
 const axis=inlet.getWorldPosition(new V()).sub(center).normalize()
 const rim=points(inlet)
 for(const [pipe,shell] of [[duct,sac],[lining,inner]]){
  const mouth=points(shell).slice(0,33)
  for(const [i,p] of points(pipe).entries())match(p,i<33?rim:mouth)
 }
 // Trace the duct center and a circle just inside its bore, all the way
 // into the sac. Include both surfaces and the surrounding vessel network.
 const tissue=[sac,inner,duct,inlet,lining,...parts('相邻肺泡'),...parts('毛细血管网')]
 for(let i=0;i<=16;i++){
  const d=i? .224:0,a=i*Math.PI/8
  const origin=inlet.localToWorld(new V(d*Math.cos(a),d*Math.sin(a),.03))
  const ray=new T.Raycaster(origin,axis.clone().negate(),0,origin.distanceTo(center))
  assert.equal(ray.intersectObjects(tissue).length,0)
  stats.ductRays++
 }
 const neighbors=parts('相邻肺泡')
 for(const [i,o] of neighbors.entries()){
  const radius=Math.max(...points(o).map(p=>p.distanceTo(o.position)))
  assert(o.position.distanceTo(center)-radius>1.43)
  for(const b of neighbors.slice(0,i))assert(o.position.distanceTo(b.position)>radius+b.scale.x)
 }
 for(const cord of parts('毛细血管网'))for(const p of points(cord)){
  const q=p.sub(center)
  assert(q.length()>1.364)
  if(q.dot(axis)>1.26)assert(q.cross(axis).length()>.306)
 }
 const tube=parts('毛细血管壁')[0],channel=parts('毛细血管内腔')[0]
 for(const [i,end] of parts('毛细血管切口').entries()){
  const lip=points(end)
  for(const o of [tube,channel]){
   const v=points(o)
   for(const p of i?v.slice(-21):v.slice(0,21))match(p,lip)
  }
 }
}finally{dispose(root)}

for(const step of [0,1,2,3])for(const progress of [0,50,100]){
 const {root,tick,parts}=scene('lungs',progress,step)
 try{
  const cells=parts('红细胞')
  for(let i=0;i<=24;i++){
   tick(i/24)
   const front=Math.max(...cells.map(o=>box(o).max.z))
   for(const gas of ['氧气','二氧化碳']){
    const arrow=box(parts(gas+'净扩散方向')[0]),marker=box(parts(gas+'示踪点')[0])
    stats.cellGap=Math.min(stats.cellGap,arrow.min.z-front)
    stats.markerGap=Math.min(stats.markerGap,marker.min.z-arrow.max.z)
   }
   stats.frames++
  }
 }finally{dispose(root)}
}
assert(stats.cellGap>.01&&stats.markerGap>.016)
console.log(stats)
