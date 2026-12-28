import assert from 'node:assert/strict'
import * as T from 'three'
import {cistern} from '../src/landscape-cistern.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'
import {AssemblySheet} from '../src/bench-assembly.js'

const eps=1e-6
const near=(a,b)=>assert(Math.abs(a-b)<eps,`${a} ≠ ${b}`)
const world=(o,i=0)=>{
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
const mesh=(group,type)=>{
 const item=group.children.find(o=>o.geometry?.type===type)
 assert(item,group.name+' 缺少 '+type)
 return item
}
let worst=0,edges=0,scenes=0,frames=0,peakCalls=0,peakFaces=0
let screenChecks=0
function checkScreens(root,view){
 const sheet=new AssemblySheet(root)
 const {yaw,pitch}=cistern.views[view]
 const arrange=(index,scale=1)=>{
  sheet.index=index
  sheet.arrange([960,540],yaw,pitch,scale)
  sheet.layer.updateMatrixWorld(true)
 }
 // Measure the two projected edge lengths, not the taller bounding box
 // of a tilted label. Screen pixels correspond to the sheet's world units.
 const size=face=>{
  const {width,height}=face.geometry.parameters
  const xy=(x,y)=>new T.Vector2().copy(new T.Vector3(x,y,0).applyMatrix4(face.matrixWorld))
  return [xy(0,0).distanceTo(xy(width,0)),xy(0,0).distanceTo(xy(0,height))]
 }
 try{
  for(const [name,label] of [['tank output','储水量读数屏'],['spill output','溢流量读数屏']]){
   const original=root.getObjectByName(name),source=[]
   original.traverseVisible(o=>{if(o.isMesh)source.push(o)})
   const i=sheet.list.findIndex(p=>p.name===label)
   assert(i>=0)
   const part=sheet.list[i],face=part.body.getObjectByName(name+' face')
   assert(face&&part.note.length>20)
   const copies=part.body.children
   assert.equal(copies.length,source.length)
   assert.equal(copies.reduce((n,o)=>n+o.count,0),7) // screen, two case layers, two posts and two feet
   for(const o of source){
    const same=c=>c.geometry===o.geometry&&c.material===o.material&&c.matrix.equals(o.matrixWorld)
    const copy=copies.find(same)
    assert(copy,'读数屏缺少原有构件')
    assert.equal(sheet.list.flatMap(s=>s.body.children).filter(same).length,1)
    if(o.isInstancedMesh)assert.deepEqual(copy.instanceMatrix.array,o.instanceMatrix.array)
   }
   arrange(-1)
   const [w,h]=size(face),cell=sheet.cells[i]
   assert(w>130&&h>32)
   assert.equal(sheet.pick(cell.x/960,cell.y/540),i)
   arrange(i)
   const [wide,tall]=size(face)
   assert(wide>690&&tall>150)
   assert.equal(sheet.list.filter(item=>item.pivot.visible).length,1)
   arrange(i,1.5)
   near(size(face)[0],wide*1.5)
   screenChecks++
  }
 }finally{sheet.dispose()}
}
function join(parent,end){
 const pipe=mesh(parent,'TubeGeometry'),plate=mesh(end,'ExtrudeGeometry')
 const {path,radius,radialSegments:n}=pipe.geometry.parameters
 const p=world(pipe),q=world(plate)
 const center=path.getPointAt(0).applyMatrix4(p),axis=path.getTangentAt(0).transformDirection(p)
 const rim=Array.from({length:n},(_,i)=>new T.Vector3().fromBufferAttribute(pipe.geometry.attributes.position,i).applyMatrix4(p))
 // Match actual edge pairs on the sloped face. Equal radii alone do not
 // prevent a polygon with a different angular pitch cutting across a pipe.
 const points=plate.geometry.attributes.position,lipEdges=[]
 const offset=v=>Math.abs(v.clone().sub(center).dot(axis))
 for(let i=0;i<points.count;i+=3){
  const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(points,i+j).applyMatrix4(q))
  if(!tri.every(v=>offset(v)<eps))continue
  const pair=tri.filter(v=>v.distanceTo(center)<radius+eps)
  if(pair.length===2)lipEdges.push(pair)
 }
 assert(n>=16)
 assert.equal(lipEdges.length,n)
 for(let i=0;i<n;i++){
  const a=rim[i],b=rim[(i+1)%n]
  near(a.distanceTo(center),radius)
  const gap=Math.min(...lipEdges.flatMap(([u,v])=>[
   Math.max(a.distanceTo(u),b.distanceTo(v)),Math.max(a.distanceTo(v),b.distanceTo(u))
  ]))
  assert(gap<eps,'管壁和端板孔口错位 '+gap)
  worst=Math.max(worst,gap);edges++
 }
 const ray=new T.Raycaster(center.clone().addScaledVector(axis,.03),axis.clone().negate(),0,.06)
 assert.equal(ray.intersectObject(plate).length,0,'端板封住了管口')
 return {center,radius,axis,plate,n}
}
function check(values){
 const k=makeKit(),app=cistern.build(k,values),find=name=>k.root.getObjectByName(name)
 try{
  k.root.updateMatrixWorld(true)
  const edge=find('eave gutter'),feed=find('inlet pipe'),sump=find('overflow box')
  const {center,radius,axis,plate,n}=join(feed,edge)
  join(sump.parent,sump)
  const face=new T.Box3().setFromObject(plate,true)
  const pieces=mesh(edge,'BoxGeometry')
  const boxes=Array.from({length:pieces.count},(_,i)=>new T.Box3().setFromBufferAttribute(pieces.geometry.attributes.position).applyMatrix4(world(pieces,i)))
  const sides=boxes.filter(b=>Math.abs(b.max.z-b.min.z-.03)<eps).sort((a,b)=>a.min.z-b.min.z)
  const floor=boxes.find(b=>b.max.z-b.min.z>.25)
  const water=boxes.find(b=>b.max.x-b.min.x>2&&Math.abs(b.max.z-b.min.z-.192)<eps)
  assert.equal(sides.length,2)
  near(face.min.z,sides[0].max.z);near(face.max.z,sides[1].min.z)
  near(face.min.y,floor.max.y);near(face.max.y,sides[1].max.y)
  near(face.min.x,water.max.x)
  near(center.x,floor.max.x)
  // Inspect the formerly open bands on both sides of the round inlet.
  for(const sign of [-1,1]){
   const ray=new T.Raycaster(center.clone().add(new T.Vector3(.06,-.046,sign*.088)),new T.Vector3(-1,0,0),0,.1)
   assert(ray.intersectObject(plate).length,'水槽端面漏缝')
  }
  const runoff=find('gutter runoff')
  assert.equal(!!runoff,values[0]>0)
  const read=cistern.measure(values)
  assert.equal(!!find('overflow drops'),read[2].value>0)
  const initial=runoff?.instanceMatrix.array.slice()
  for(let view=0;view<4;view++)for(const t of [0,.5,1.25,.999999/.46,0]){
   app.setView(view);app.update(t);k.root.updateMatrixWorld(true)
   if(t===.5)checkScreens(k.root,view)
   if(runoff){
    for(let i=0;i<runoff.count;i++){
     const m=world(runoff,i),v=new T.Vector3().setFromMatrixPosition(m),r=m.getMaxScaleOnAxis()
     if(v.x+r>face.min.x)assert(Math.hypot(v.y-center.y,v.z-center.z)+r<radius*axis.x*Math.cos(Math.PI/n))
    }
    if(!t)assert.deepEqual(runoff.instanceMatrix.array,initial)
   }
   frames++
  }
  let calls=0,faces=0
  k.root.traverseVisible(o=>{
   if(!o.isMesh)return
   const passes=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
   calls+=passes
   faces+=passes*(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
  })
  peakCalls=Math.max(peakCalls,calls);peakFaces=Math.max(peakFaces,faces)
  scenes++
 }finally{dispose(k.root)}
}
const restore=geometryCanvas()
try{
 for(let area=60;area<=120;area+=10)for(const [d,y,c] of [[0,50,6000],[5,50,6000],[25,80,2000],[30,80,2000],[50,100,1000]]){
  check([d,area,y,c])
 }
}finally{restore()}
console.log('landscape-cistern',{scenes,frames,edges,worst,peakCalls,peakFaces,screenChecks})
