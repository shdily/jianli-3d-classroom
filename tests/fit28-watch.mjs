import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {buildWatch} from '../src/horology-models.js'

const k=makeKit(),engine=buildWatch(k,[12,48],0,true)
const objects=new Map()
k.root.traverse(o=>{if(o.userData.part)objects.set(o.userData.part,o)})
const part=name=>objects.get(name)
const named=name=>k.root.getObjectByName(name)
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const bounds=o=>new T.Box3().setFromObject(o,true)
const seat=(a,b)=>near(bounds(a).max.z,bounds(b).min.z)
const ray=new T.Raycaster()
ray.layers.enableAll()
// Test each bore on the actual isolated wheel, with the staff omitted.
function axial(mesh,axis,x,y){
 ray.ray.origin.set(x,y,.5).applyMatrix4(axis.matrixWorld)
 ray.ray.direction.set(0,0,-1)
 return ray.intersectObject(mesh,false).length
}
function bore(mesh,axis,r,land){
 for(let j=0;j<12;j++){
  const q=Math.PI*(j+.31)/6,c=Math.cos(q),s=Math.sin(q)
  assert.equal(axial(mesh,axis,c*r,s*r),0,axis.userData.part+' blocked')
  assert(axial(mesh,axis,c*land,s*land),axis.userData.part+' missing land')
 }
}
// Include the closest point on every triangle edge, not just its endpoints.
function extent(mesh,axis){
 const g=mesh.geometry,p=g.attributes.position,count=g.index?.count??p.count
 const local=axis.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
 const a=new T.Vector3(),b=new T.Vector3()
 const read=(v,i)=>v.fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(local).setZ(0)
 let inner=Infinity,outer=0
 for(let i=0;i<count;i++){
  read(a,i);read(b,i%3===2?i-2:i+1).sub(a)
  outer=Math.max(outer,a.length())
  const t=T.MathUtils.clamp(-a.dot(b)/(b.lengthSq()||1),0,1)
  inner=Math.min(inner,a.addScaledVector(b,t).length())
 }
 return {inner,outer}
}
function closed(mesh){
 const g=mesh.geometry,p=g.attributes.position,edges=new Map()
 const point=i=>new T.Vector3().fromBufferAttribute(p,g.index?g.index.getX(i):i)
 let volume=0
 for(let i=0;i<(g.index?.count??p.count);i++){
  if(i%3===0)volume+=point(i).dot(point(i+1).cross(point(i+2)))/6
  const a=point(i).toArray().join(),b=point(i%3===2?i-2:i+1).toArray().join()
  const edge=a<b?a+' '+b:b+' '+a
  const signs=edges.get(edge)??[]
  signs.push(a<b?1:-1)
  edges.set(edge,signs)
 }
 assert([...edges.values()].every(s=>s.length===2&&s[0]===-s[1]),'open or non-manifold spring')
 assert(volume>0,'inverted spring normals')
}
function pose(t,s=0){
 engine.split(s);engine.advanceAt(3600*t,t);k.flush();k.root.updateMatrixWorld(true)
}
try{
 engine.setMode('shell');pose(0)
 const box=part('发条盒轮'),gear=box.children[0],floor=named('条盒底片'),wall=named('条盒壁')
 const arbor=part('条轴'),strip=part('发条'),hub=named('摆轮轮毂'),balance=part('摆轮')
 closed(strip)
 seat(gear,wall);seat(gear,floor);seat(wall,named('条盒口沿'))
 seat(hub,named('游丝内桩'))
 const spring=extent(strip,arbor),shaft=extent(arbor.children[0],arbor)
 const inner=spring.inner-shaft.outer,outer=extent(wall,arbor).inner-spring.outer
 assert(inner>.0001&&inner<.001&&outer>.0001&&outer<.001)
 assert(bounds(strip).min.z>bounds(floor).max.z+.007)
 assert(bounds(strip).max.z<bounds(named('条轴挡肩')).min.z-.003)
 for(const wheel of ['走时传动轮','走时从动轮'].map(part)){
  const collar=wheel.getObjectByName('走时轮毂套')
  seat(wheel.children[0],collar)
  assert(extent(collar,wheel).outer<extent(wheel.children[2],wheel).inner-.001)
 }
 for(const split of [0,.48,1,0]){
  for(let j=0;j<=8;j++){
   pose(j/8/1.77,split)
   bore(gear,arbor,.061,.072)
   bore(floor,arbor,.061,.072)
   bore(hub,part('摆轴'),.0295,.045)
   near(balance.rotation.z,part('摆轴').rotation.z)
   for(const name of ['走时传动轮','走时从动轮','擒纵轮']){
    const wheel=part(name),r=wheel.children.find(o=>o.geometry.type==='CylinderGeometry').geometry.parameters.radiusTop
    bore(wheel.children[0],wheel,r-.0001,r+.008)
   }
  }
 }
 console.log('腕表轴孔与发条',{poses:36,inner,outer})
}finally{dispose(k.root)}
