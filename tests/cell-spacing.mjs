import assert from 'node:assert/strict'
import {Matrix4,Plane,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {models} from '../src/models.js'

// Use the actual tessellated shells, including the bevels on a plant cell.
function vertices(mesh,instance){
 const world=mesh.matrixWorld.clone()
 if(instance!==undefined){
  const matrix=new Matrix4()
  mesh.getMatrixAt(instance,matrix)
  world.multiply(matrix)
 }
 const {position}=mesh.geometry.attributes
 return Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(world))
}
function hull(mesh){
 const points=vertices(mesh),planes=[]
 const ids=mesh.geometry.index?.array||points.map((_,i)=>i)
 const center=mesh.getWorldPosition(new Vector3())
 for(let i=0;i<ids.length;i+=3){
  const plane=new Plane().setFromCoplanarPoints(points[ids[i]],points[ids[i+1]],points[ids[i+2]])
  if(plane.normal.lengthSq()<.5)continue
  assert(plane.distanceToPoint(center)<0)
  planes.push(plane)
 }
 assert(planes.length>0)
 return {points,planes,center}
}
function inside(shell,points,tag){
 for(const plane of shell.planes)assert(points.every(p=>plane.distanceToPoint(p)<-1e-4),tag+' 穿出外层')
}
// A separating plane proves that even the two convex hulls are disjoint.
function apart(a,b,tag){
 const axis=b.center.clone().sub(a.center).normalize()
 const edge=Math.max(...a.points.map(p=>axis.dot(p)))
 if(b.points.every(p=>axis.dot(p)>edge+.001))return
 const separates=(x,y)=>x.planes.some(plane=>y.points.every(p=>plane.distanceToPoint(p)>.001))
 assert(separates(a,b)||separates(b,a),tag+' 缺少有效间隙')
}
for(const type of ['plant','animal']){
 const k=makeKit()
 models[type](k,[95],2)
 k.ticks.forEach(f=>f(.5))
 k.root.updateMatrixWorld(true)
 const get=name=>k.root.getObjectByName(name),all=name=>k.root.getObjectsByProperty('name',name)
 const membrane=hull(get('cell-membrane')),fluid=hull(get('cytoplasm'))
 const nucleus=hull(get('nuclear-envelope'))
 const nucleolus=hull(get('nucleolus'))
 inside(nucleus,nucleolus.points,type+' 核仁')
 for(const strand of all('chromatin')){
  const points=vertices(strand)
  inside(nucleus,points,type+' 染色质')
  assert(nucleolus.planes.some(plane=>points.every(p=>plane.distanceToPoint(p)>0)),type+' 染色质与核仁')
 }
 inside(membrane,fluid.points,type+' 细胞质')
 const organs=[nucleus]
 const chloroplasts=all('chloroplast'),mito=all('mitochondrion')
 assert.equal(mito.length,type==='plant'?2:4)
 assert.equal(chloroplasts.length,type==='plant'?7:0)
 if(type==='plant'){
  inside(hull(get('cell-wall')),membrane.points,'细胞膜')
  organs.push(hull(get('vacuole')))
  const discs=get('thylakoids')
  assert.equal(discs.count,chloroplasts.length*15)
  for(const [i,part] of chloroplasts.entries()){
   const body=hull(part.children[0])
   organs.push(body)
   for(let j=0;j<15;j++)inside(body,vertices(discs,i*15+j),'叶绿体 '+i+' 内的类囊体 '+j)
  }
 }
 for(const [i,part] of mito.entries()){
  const body=hull(part.children[0])
  organs.push(body)
  inside(body,vertices(part.children[1]),type+' 线粒体 '+i+' 内膜')
 }
 for(const [i,body] of organs.entries()){
  inside(fluid,body.points,type+' 结构 '+i)
  for(let j=0;j<i;j++)apart(body,organs[j],type+' 结构 '+i+' 与 '+j)
 }
 for(const fold of [...all('rough-er'),...all('golgi-sac')]){
  const points=vertices(fold)
  inside(fluid,points,fold.name)
  for(const [j,body] of organs.entries())
   assert(body.planes.some(plane=>points.every(p=>plane.distanceToPoint(p)>0)),fold.name+' 与结构 '+j)
 }
 // All the decorative granules share a sinusoidal translation in z.
 // Test the swept convex hull via the two extremes of each instance.
 const dust=get('cytoplasm-granules')
 const ends=[.125,.375].map(t=>{
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  return Array.from({length:dust.count},(_,i)=>vertices(dust,i))
 })
 for(let i=0;i<dust.count;i++){
  const points=ends[0][i].concat(ends[1][i])
  inside(fluid,points,type+' 颗粒 '+i)
  for(const [j,body] of organs.entries()){
   assert(body.planes.some(plane=>points.every(p=>plane.distanceToPoint(p)>0)),type+' 颗粒 '+i+' 与结构 '+j+' 相交')
  }
 }
 console.log(type,organs.length,'个结构的间隙、内外层和',dust.count,'个颗粒的运动范围通过')
 dispose(k.root)
}
