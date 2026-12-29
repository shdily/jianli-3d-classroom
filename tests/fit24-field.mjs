import assert from 'node:assert/strict'
import * as T from 'three'
import {collegeModels} from '../src/college-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas()
const stats={scenes:0,frames:0,contacts:0,maxError:0,fieldGap:Infinity,angleGap:Infinity}
const world=o=>o.getWorldPosition(new T.Vector3())
const box=o=>new T.Box3().setFromObject(o,true)
const vertex=(o,i,m=o.matrixWorld)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(m)
function instance(o,i){
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function check(id,v,step,test){
 const k=makeKit()
 try{
  collegeModels[id](k,v,step)
  const p=Object.fromEntries(studyParts(k,{id}).map(({name,nodes,note})=>{
   assert(note?.length>10,name)
   return [name,nodes]
  }))
  test(k,p,t=>{
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   stats.frames++
  })
  stats.scenes++
 }finally{dispose(k.root)}
}
function seam(point,dir,body){
 const ray=new T.Raycaster(point.clone().addScaledVector(dir,-.04),dir)
 const [hit]=ray.intersectObject(body,false)
 assert(hit,'open joint at '+point.toArray())
 const error=Math.abs(hit.distance-.04)
 stats.maxError=Math.max(stats.maxError,error)
 stats.contacts++
 assert(error<2e-6,'contact error '+error)
}
function cross(k,p,at){
 const [arc,bead]=p.两向量夹角,[origin,post]=p.向量公共起点
 const base=p.向量参考平面[0]
 assert(Math.abs(box(post).min.y-box(base).max.y)<1e-6)
 const c=world(origin)
 for(const side of ['底边向量 a','邻边向量 b','叉积向量']){
  const [shaft]=p[side]
  const n=shaft.geometry.parameters.radialSegments
  for(let j=0;j<n;j++){
   const v=vertex(shaft,n+1+j)
   assert(Math.abs(v.distanceTo(c)-origin.geometry.parameters.radius)<1e-6)
  }
 }
 assert(p.夹角扇面&&p.高度投影线)
 for(const t of [0,.2,.5,.83,1,0]){
  at(t)
  const b=box(bead)
  assert(Math.abs(b.min.y-box(arc).max.y)<1e-6)
  const gap=box(p.底边上的高[0]).min.y-b.max.y
  assert(gap>.02)
  stats.angleGap=Math.min(stats.angleGap,gap)
 }
}
// Closest point on the real triangles, including the sloping cone faces.
function clearance(o,sphere){
 const {index,attributes:{position}}=o.geometry
 const tri=new T.Triangle(),nearest=new T.Vector3()
 let gap=Infinity
 for(let i=0;i<o.count;i++){
  const c=world(sphere).applyMatrix4(instance(o,i).invert())
  for(let j=0;j<index.count;j+=3){
   tri.setFromAttributeAndIndices(position,index.getX(j),index.getX(j+1),index.getX(j+2))
   if(tri.b.equals(tri.c)||tri.c.equals(tri.a)||tri.a.equals(tri.b))continue
   tri.closestPointToPoint(c,nearest)
   gap=Math.min(gap,c.distanceTo(nearest)-sphere.geometry.parameters.radius)
  }
 }
 return gap
}
function field(k,p,at){
 at(.4)
 for(const point of [p.场强测量点[0],p.等距对照点[0]]){
  for(const mesh of p.径向电场线){
   const gap=clearance(mesh,point)
   assert(gap>.01,'electric field arrow inside measurement point '+gap)
   stats.fieldGap=Math.min(stats.fieldGap,gap)
  }
 }
 assert(p.测点所在大圆&&p.对照半径)
}
function methane(k,p,at){
 assert.equal(p.正四面体的棱.length,6)
 assert.equal(p.正四面体辅助面.length,4)
 assert.equal(p.键角刻线[0].geometry.attributes.position.count,24)
 for(const t of [0,.39]){
  at(t)
  const C=k.root.getObjectByName('atom-C')
  for(let i=1;i<=4;i++){
   const H=k.root.getObjectByName('atom-H'+i),stick=k.root.getObjectByName('C—H'+i)
   const direction=world(H).sub(world(C)).normalize()
   const siblings=stick.parent.children,first=siblings.indexOf(stick)
   for(const [rim,atom,d] of [[siblings[first+1],C,-1],[siblings[first+6],H,1]]){
    const {points,segments}=rim.geometry.parameters
    for(let j=0;j<segments;j++){
     const n=j*points.length+(d>0?points.length-1:0)
     seam(vertex(rim,n),direction.clone().multiplyScalar(d),atom)
    }
   }
  }
 }
}
function surface(k,p,at){
 assert(p.参考球半径&&p.模型球半径&&p.膜面积采样点&&p.纬圈)
 for(const t of [0,.37,1]){
  at(t)
  const grid=p.球面比较网格
  for(let i=0;i<2;i++){
   const [arcs,lower,upper]=grid.slice(i*3)
   const {radialSegments,tubularSegments}=arcs.geometry.parameters
   for(let j=0;j<arcs.count;j++){
    const m=instance(arcs,j)
    const inward=new T.Vector3(-1,0,0).transformDirection(m)
    for(let r=0;r<radialSegments;r++){
     const start=r*(tubularSegments+1)
     seam(vertex(arcs,start,m),inward,lower)
     seam(vertex(arcs,start+tubularSegments,m),inward,upper)
    }
   }
  }
 }
}
try{
 for(let a=30;a<=150;a+=5)for(const b of [1,2])check('cross',[a,b],3,cross)
 for(const q of [-5,5])for(let r=1;r<=4;r++)check('field',[q,r],1,field)
 for(let i=1;i<=6;i++)check('methane',[i,i*25],i%2?2:3,methane)
 for(let i=3;i<=12;i++)check('surface',[i],i%4,surface)
 console.log('cross / field / methane / surface',stats)
}finally{restore()}
