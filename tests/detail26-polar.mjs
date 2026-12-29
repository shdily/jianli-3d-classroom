// node tests/detail26-polar.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {polar} from '../src/landscape-polar.js'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const v=()=>new T.Vector3()
let scenes=0,frames=0,contacts=0,worst=0,maxDraws=0,maxTriangles=0
function joined(a,b){
 const error=Math.abs(a-b)
 assert(error<1e-6,`${a} vs ${b}`)
 worst=Math.max(worst,error)
 contacts++
}
function points(mesh,i,world=false){
 const m=new T.Matrix4(),p=mesh.geometry.attributes.position
 mesh.getMatrixAt(i,m)
 if(world)m.premultiply(mesh.matrixWorld)
 return Array.from({length:p.count},(_,j)=>v().fromBufferAttribute(p,j).applyMatrix4(m))
}
const bounds=(...args)=>new T.Box3().setFromPoints(points(...args))
function pedestal(get){
 const base=get('支座叠层'),bolt=get('支座螺钉'),shaft=get('自转轴'),collar=get('两极轴套')
 const rings=Array.from({length:base.count},(_,i)=>bounds(base,i))
 assert.equal(rings.length,6)
 for(let i=1;i<rings.length;i++)joined(rings[i-1].max.y,rings[i].min.y)
 assert.equal(bolt.count,6)
 for(let i=0;i<bolt.count;i++){
  const cap=bounds(bolt,i)
  joined(cap.min.y,rings[2].max.y)
  for(const p of points(bolt,i)){
   const rho=Math.hypot(p.x,p.z)
   assert(rho>rings[4].max.x&&rho<rings[2].max.x*.99)
  }
 }
 const rim=points(shaft,0).filter(p=>p.y<0&&Math.hypot(p.x,p.z)>.01)
 joined(bounds(shaft,0).min.y,rings.at(-1).max.y)
 joined(bounds(collar,1).min.y,rings.at(-1).max.y)
 // Every shaft facet must match both edges of each sleeve's bore.
 for(let i=0;i<2;i++){
  const sleeve=points(collar,i),b=bounds(collar,i)
  for(const p of rim)for(const y of [b.min.y,b.max.y]){
   const target=p.clone().setY(y)
   assert(sleeve.some(q=>q.distanceTo(target)<1e-6))
  }
  for(const p of sleeve)assert(Math.hypot(p.x,p.z)>=.052-1e-6)
 }
}
function supports(get){
 const board=get('altitude instrument')
 const batch=(g,n)=>g.children.find(o=>o.geometry?.type==='BoxGeometry'&&o.count===n)
 const shell=batch(board,13),vents=batch(board,10)
 const rear=bounds(shell,0),front=bounds(shell,1),cover=bounds(shell,2)
 joined(rear.max.z,front.min.z)
 joined(front.max.z,bounds(vents,9).min.z)
 joined(cover.max.z,rear.min.z)
 for(let i=0;i<9;i++){
  const slat=bounds(vents,i)
  joined(slat.max.z,cover.min.z)
  assert(slat.min.x>cover.min.x&&slat.max.x<cover.max.x)
  if(i)assert(slat.max.y<bounds(vents,i-1).min.y)
 }
 for(const j of [3,8]){
  const foot=bounds(shell,j,true),spine=bounds(shell,j+2)
  joined(bounds(shell,j+1).max.y,rear.min.y)
  joined(spine.max.z,rear.min.z)
  joined(bounds(shell,j+3).max.z,spine.min.z)
  joined(bounds(shell,j+4).max.y,spine.min.y)
  for(const leg of [j+1,j+4]){
   const pts=points(shell,leg,true)
   joined(new T.Box3().setFromPoints(pts).min.y,foot.max.y)
   assert(pts.some(p=>Math.abs(p.y-foot.max.y)<1e-6&&p.z>foot.min.z&&p.z<foot.max.z))
  }
 }
 for(const name of ['daylight total','solar declination']){
  const plates=batch(get(name),5)
  const pad=bounds(plates,2,true)
  for(const j of [0,3,4])joined(bounds(plates,j,true).min.y,pad.max.y)
  for(const j of [3,4])joined(bounds(plates,j).max.z,bounds(plates,0).min.z)
 }
}
function inspection(root,get){
 const sheet=new AssemblySheet(root)
 try{
  assert.equal(sheet.list.length,12)
  assert(!sheet.list.some(p=>p.name==='其余结构'))
  const owner=new Map()
  for(const part of sheet.list){
   assert(part.note.length>15)
   for(const o of part.body.children)if(o.name)owner.set(o.name,part.name)
  }
  for(const name of ['自转轴','北极轴帽','两极轴套'])assert.equal(owner.get(name),'地轴与轴套')
  for(const name of ['支座叠层','支座螺钉'])assert.equal(owner.get(name),'地球仪支座')
  assert.equal(owner.get('day night globe'),'昼夜球面与经纬网')
  assert.equal(owner.get('altitude per hour'),'太阳高度曲线')
  const globe=sheet.list.find(p=>p.name==='昼夜球面与经纬网')
  assert(globe.body.children.some(o=>o.count===24))
  const marker=sheet.list.find(p=>p.name==='时刻标记')
  const sample=get('moving solar time').children[0]
  assert(marker.body.children.some(o=>o.geometry===sample.geometry&&o.matrix.equals(sample.matrixWorld)))
  for(const name of ['地轴与轴套','地球仪支座','太阳高度曲线']){
   sheet.index=sheet.list.findIndex(p=>p.name===name)
   sheet.arrange([960,640],Math.PI,.28,1)
   assert.deepEqual(sheet.list.filter(p=>p.pivot.visible).map(p=>p.name),[name])
  }
 }finally{sheet.dispose()}
}
for(const lat of [-85,-70,0,45,70,85])for(const season of [0,1,2]){
 const k=makeKit(),model=polar.build(k,[lat,season,9.5]),get=n=>k.root.getObjectByName(n)
 try{
  let calls=0,triangles=0
  k.root.traverseVisible(o=>{
   if(!o.isMesh)return
   calls++
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
  })
  maxDraws=Math.max(maxDraws,calls);maxTriangles=Math.max(maxTriangles,triangles)
  for(const t of [0,3.5,6,10,12,0]){
   model.setView(frames%4);model.update(t);k.root.updateMatrixWorld(true)
   if(t===0){pedestal(get);supports(get)}
   inspection(k.root,get)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
console.log({scenes,frames,contacts,worst,maxDraws,maxTriangles})
