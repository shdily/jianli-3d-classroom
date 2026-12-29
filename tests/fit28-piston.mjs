import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'

// Weld the bevels by position and check that both faces and both edges
// of the belt form one closed shell. Retain every projected triangle edge.
function beltEdges(mesh){
 const {index,attributes:{position:p}}=mesh.geometry
 const vertices=new Map(),edges=new Map()
 const point=i=>{
  const v=new T.Vector3().fromBufferAttribute(p,index.getX(i))
  const key=v.toArray().join(',')
  if(!vertices.has(key))vertices.set(key,{id:vertices.size,v:new T.Vector3(0,v.y,v.z)})
  return vertices.get(key)
 }
 for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
  const a=point(i+j),b=point(i+(j+1)%3)
  const key=[Math.min(a.id,b.id),Math.max(a.id,b.id)].join(',')
  if(!edges.has(key))edges.set(key,{line:new T.Line3(a.v,b.v),uses:0,orientation:0})
  const edge=edges.get(key)
  edge.uses++
  edge.orientation+=a.id<b.id?1:-1
 }
 for(const edge of edges.values()){
  assert.equal(edge.uses,2,'传动带存在开口')
  assert.equal(edge.orientation,0,'带面绕序不一致')
 }
 return [...edges.values()].map(e=>e.line).filter(e=>e.distanceSq()>0)
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const restore=geometryCanvas()
const {k,engine,list}=await inspectScene(exhibits.find(e=>e.id==='piston'),'cut')
try{
 const {spin,timing,belt}=engine.power
 const aux=list.find(p=>p.name==='附件传动带').node
 const paths=[belt,aux].map(b=>beltEdges(b.children.find(o=>o.geometry?.type==='BufferGeometry')))
 const point=new T.Vector3(),closest=new T.Vector3()
 const distance=(lines,p)=>Math.min(...lines.map(l=>p.distanceTo(l.closestPointToPoint(p,true,closest))))
 assert.equal(spin.length,8)
 // A full revolution sweeps a circle through the most distant vertex
 // of the pulley tread or tooth, including all four corners of each tooth.
 const radii=[],gaps=[]
 for(const [i,[g]] of spin.entries()){
  const teeth=g.children.find(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry')
  const tread=g.children.find(o=>o.geometry?.type==='CylinderGeometry')
  const axis=new T.Vector3(0,g.position.y,g.position.z)
  let radius=0
  for(const o of [tread,teeth].filter(Boolean)){
   const p=o.geometry.attributes.position
   for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
    const m=new T.Matrix4()
    if(o.isInstancedMesh)o.getMatrixAt(j,m)
    m.premultiply(o.matrix)
    for(let v=0;v<p.count;v++){
     point.fromBufferAttribute(p,v).applyMatrix4(m)
     radius=Math.max(radius,Math.hypot(point.y,point.z))
    }
   }
  }
  radii.push(radius)
  const gap=distance(paths[i<5?0:1],axis)-radius
  assert.ok(gap>=0&&gap<.001,g.userData.part+' 带面间隙 '+gap)
  gaps.push(gap)
  if(teeth){
   near(teeth.count,radius*125)
   for(const hub of timing.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&o.position.y===g.position.y&&o.position.z===g.position.z))
    assert.ok(hub.scale.x<tread.scale.x,'轴端越过齿根')
  }
 }
 const mark=belt.children.find(o=>o.geometry?.type==='BoxGeometry')
 for(let deg=0;deg<=3600;deg+=5){
  const angle=deg*Math.PI/180
  engine.driveAt(angle)
  for(const [i,[g]] of spin.entries())near(g.rotation.x*radii[i],angle*radii[i<5?3:5])
  for(const cam of engine.head.cams)near(2*cam.rotation.x,engine.drive.shaft.rotation.x)
  const offset=distance(paths[0],point.set(0,mark.position.y,mark.position.z))
  assert.ok(offset>.002&&offset<.004,'标记偏离正时带 '+offset)
 }
 console.log('piston', {wheels:gaps.length,min:Math.min(...gaps),max:Math.max(...gaps),frames:721})
}finally{
 dispose(k.root)
 restore()
}
