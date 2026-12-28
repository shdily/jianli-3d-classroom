import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/hydraulic.js'

const restore=geometryCanvas(),v=(...a)=>new T.Vector3(...a)
const ray=(p,d,target)=>new T.Raycaster(p,d).intersectObject(target,true)
const points=o=>{
 const attr=o.geometry.attributes.position
 return Array.from({length:attr.count},(_,i)=>v().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld))
}
let minHead=Infinity,minBush=Infinity,minRuler=Infinity,seam=0,frames=0,meshes=0,triangles=0
try{
 for(const values of [[0,0,0,0,0],[1,4,0,3,0],[2,3,2,3,1],[3,1,4,3,2]]){
  const {root,update,duration}=lab.create(values)
  const get=name=>root.getObjectByName(name)
  const bounds=name=>new T.Box3().setFromObject(get(name),true)
  const panel=get('仪表'),pipe=get('连通管')
  root.updateMatrixWorld(true)
  if(values[0]===3)root.traverse(o=>{
   if(o.isMesh){meshes++;triangles+=(o.geometry.index??o.geometry.attributes.position).count/3}
  })
  // Follow the two independently modelled skins through the rear tee.
  const y=get('外管').position.y
  for(const [name,r] of [['外管',.069],['管内液体',.047]]){
   const run=get(name)
   if(!run){assert(!duration&&name==='管内液体');continue}
   const branch=panel.children.find(o=>o.material===run.material)
   assert(branch)
   const edge=points(run).filter(p=>p.z<0&&Math.abs(Math.hypot(p.x,p.y-y)-r)<1e-6)
   const joint=points(branch).filter(p=>p.z>-.2)
   assert(edge.length>=24&&joint.length>=24)
   for(const p of joint)seam=Math.max(seam,Math.min(...edge.map(q=>q.distanceTo(p))))
   // The take-off must not leave a disk of pipe wall across the bore.
   assert.equal(ray(v(.01,y+.01,-.21),v(0,0,1),run).filter(h=>h.point.z<0).length,0)
   const hit=ray(v(-.2,-.5,-.67),v(1,0,0),branch)[0]
   assert(Math.abs(hit.point.x+r)<1e-6)
   assert(new T.Box3().setFromObject(branch,true).min.y>bounds('底座').max.y)
   const jointTop=new T.Box3().setFromObject(branch,true).max.y
   const socket=ray(v(.032,.16,-.658),v(0,1,0),panel)[0]
   assert(Math.abs(socket.point.y-jointTop)<1e-6)
  }
  assert(ray(v(0,1.24,-2),v(0,0,1),panel)[0].point.z<bounds('表壳').min.z-.3)
  assert(bounds('底座').max.y<new T.Box3().setFromObject(pipe,true).min.y)
  if(duration)for(const step of [...Array.from({length:33},(_,i)=>i),19,0]){
   update(duration*step/32);root.updateMatrixWorld(true)
   for(const [s,side] of [[-1,'左'],[1,'右']]){
    minHead=Math.min(minHead,bounds(side+'导向盖').min.y-bounds(side+'下轴肩').max.y)
    minBush=Math.min(minBush,bounds(side+'上轴肩').min.y-bounds(side+'导套').max.y)
    minRuler=Math.min(minRuler,bounds(side+'针').min.z-bounds(side+'刻0').max.z)
    const pointer=get(side+'针'),p=pointer.getWorldPosition(v())
    const pin=ray(v(p.x-s*.29,p.y-.008,1),v(0,0,-1),pointer.parent)[0]
    assert(pin.point.z>bounds(side+'针').max.z+.05)
    const mount=ray(v(p.x-s*.31,p.y+.023,1),v(0,0,-1),pointer.parent)[0]
    assert(mount.point.z>bounds(side+'针').max.z+.03)
   }
   frames++
  }
  dispose(root)
 }
}finally{restore()}
assert(seam<2e-7&&minHead>.0059&&minBush>.0089&&minRuler>.0139)
assert(meshes<270&&triangles<77000)
console.log('hydraulic fit passed',{frames,seam,minHead,minBush,minRuler,meshes,triangles})
