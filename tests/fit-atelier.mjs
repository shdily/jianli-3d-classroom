import assert from 'node:assert/strict'
import * as T from 'three'
import {atelierModels} from '../src/atelier-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b,tol=3e-7)=>{if(!(Math.abs(a-b)<tol))assert.fail(a+' ≠ '+b)}
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const costs={}
let frames=0,minFloor=Infinity,minPath=Infinity
function rig(id,v,s){
 const k=makeKit()
 k.glow=(p,c,r,g)=>k.group(p,g)
 atelierModels[id](k,v,s)
 const find=n=>k.root.getObjectByName(n)
 const parts=n=>{
  const arr=[]
  k.root.traverse(o=>{if(o.userData.assembly?.name===n)arr.push(o)})
  return arr
 }
 const tick=t=>{
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 tick(0)
 let calls=0,tris=0
 k.root.traverse(o=>{
  if(!o.isMesh)return
  calls++
  tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
 })
 costs[id]=[Math.max(calls,costs[id]?.[0]||0),Math.max(tris,costs[id]?.[1]||0)]
 return {k,find,parts,tick}
}
function checkMarks(mesh,front,origin,step){
 near(bounds(mesh).min.z,front)
 const p=mesh.geometry.attributes.position
 const centres=new Set()
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)+world(mesh).y
  const index=Math.round((y-origin)/step)
  const half=Math.abs(y-origin-index*step)
  assert(half>.01&&half<.019)
  centres.add(index)
 }
 assert.deepEqual([...centres],Array.from({length:21},(_,i)=>i))
}
for(let t=0;t<=40;t+=2){
 const {k,find,parts,tick}=rig('thermometer',[t],t/2%4)
 const project=k.controls.get(find('pointer-1')).project
 assert.equal(project(0,-1.18+.069*t)[0],t)
 for(const [i,value] of [12,t].entries()){
  const column=find('liquid-'+i),pointer=find('pointer-'+i)
  const face=bounds(parts('温度计背板')[4*i+1]),glass=parts('透明细管')[3*i]
  const bulb=parts('储液泡')[2*i+1]
  checkMarks(parts('长短刻度线')[i],face.max.z,-1.18,.138)
  near(bounds(column).max.y,-1.18+.069*value)
  near(bounds(column).max.y,world(pointer).y)
  near(bounds(column).min.y,bounds(bulb).max.y)
  near(world(column).z,world(glass).z)
  near(bounds(glass).min.z,bounds(parts('储液泡')[2*i]).max.z)
  assert(bounds(pointer.children[1]).min.z>world(glass).z+.121)
  near(bounds(pointer.children[2]).min.z,face.max.z)
 }
 for(const u of [0,.5,1,0]){
  tick(u)
  assert(Number.isFinite(world(parts('读数引导点')[0]).y))
 }
 dispose(k.root)
}
for(const w of [40,50,60])for(const v of [10,15,20,25]){
 const {k,find,parts,tick}=rig('displacement',[w,v],v/5%4)
 const water=[find('level-0'),find('level-1')]
 for(const [i,level] of water.entries()){
  const base=parts('量筒底座').slice(i*3,i*3+3).map(bounds)
  near(base[0].max.y,base[1].min.y)
  near(base[1].max.y,base[2].min.y)
  near(base[2].max.y,bounds(level).min.y)
  const [board,low,high,marks]=parts('量筒刻度尺').slice(4*i,4*i+4)
  checkMarks(marks,bounds(board).max.z,base[2].max.y,.15)
  const wall=parts('透明筒壁')[2*i]
  const [inside,outside]=wall.geometry.parameters.points
  assert(inside.x>level.geometry.parameters.radiusTop)
  for(const clip of [low,high]){
   near(bounds(clip).max.z,bounds(board).min.z)
   for(const p of clip.geometry.parameters.shapes.getPoints().slice(0,5))near(p.length(),outside.x)
  }
  near(world(parts('水面标记环')[i]).y,bounds(level).max.y)
 }
 const rock=find('pebble'),p=rock.geometry.attributes.position
 const vertex=i=>new T.Vector3().fromBufferAttribute(p,i).add(rock.position)
 let volume=0
 for(let i=0;i<p.count;i+=3)volume+=vertex(i).dot(vertex(i+1).cross(vertex(i+2)))/6
 near(volume/(Math.PI*water[1].geometry.parameters.radiusTop**2*.03),v,1e-5)
 near(bounds(rock).min.y,bounds(water[1]).min.y)
 assert(bounds(rock).max.y<bounds(water[1]).max.y)
 for(const u of [0,.25,.5,.75,1,0]){
  tick(u)
  near(world(parts('上升引导点')[0]).y,bounds(water[0]).max.y+u*v*.03)
 }
 dispose(k.root)
}
for(const cm of [25,50,75,100]){
 const {k,find,parts,tick}=rig('pendulum',[cm],cm/25-1)
 const stand=parts('摆架与底座').map(bounds),beam=bounds(parts('悬摆横梁')[0])
 for(const i of [1,4]){
  near(stand[i+1].min.y,stand[0].max.y)
  near(stand[i+1].max.y,stand[i+2].min.y)
  near(stand[i+2].max.y,stand[i].min.y)
  near(stand[i].max.y,beam.min.y)
  assert(stand[i+1].min.x>=stand[0].min.x&&stand[i+1].max.x<=stand[0].max.x)
 }
 for(const [i,l] of [25,cm].entries()){
  const arm=find('arm-'+i),bob=find('bob-'+i),arc=parts('摆球运动圆弧')[i]
  const eye=arm.children.find(o=>o.geometry?.type==='LatheGeometry')
  const shaft=parts('悬点转轴').find(o=>o.position.x===arm.position.x&&o.geometry.parameters.radiusTop===.065)
  near(bounds(shaft).min.z,beam.max.z)
  assert(eye.geometry.parameters.points[0].x*Math.cos(Math.PI/48)>shaft.geometry.parameters.radiusTop)
  const L=l*.029,r=bob.geometry.parameters.radius
  near(arc.geometry.parameters.radius,L)
  for(const t of [...Array.from({length:129},(_,n)=>n/128),.347,0]){
   tick(t)
   const angle=-Math.PI/18*Math.cos(4*Math.PI*t/Math.sqrt(l/25))
   const p=world(bob)
   near(p.distanceTo(world(arm)),L)
   near(p.x,arm.position.x+L*Math.sin(angle))
   near(p.y,arm.position.y-L*Math.cos(angle))
   minFloor=Math.min(minFloor,p.y-r-stand[0].max.y)
   minPath=Math.min(minPath,p.z-r-bounds(arc).max.z)
  }
 }
 dispose(k.root)
}
assert(minFloor>.087&&minPath>.052)
console.log(frames,'帧，摆球至底座、后方圆弧最小间距',minFloor.toFixed(3),minPath.toFixed(3),'网格数和三角形数',costs)
