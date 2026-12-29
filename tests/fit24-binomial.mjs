import assert from 'node:assert/strict'
import {Box3,Vector3,Triangle} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {studyParts} from '../src/lesson-parts.js'
import {makeKit,dispose} from '../src/primitives.js'
import {bridgeworksModels} from '../src/bridgeworks-models.js'

const restore=geometryCanvas(),box=o=>new Box3().setFromObject(o,true)
const point=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const world=o=>o.getWorldPosition(new Vector3())
function triangles(o){
 const {index,attributes:{position}}=o.geometry
 const v=Array.from({length:position.count},(_,i)=>point(o,i))
 const p=i=>v[index?index.getX(i):i],out=[]
 for(let i=0;i<(index?.count??position.count);i+=3)out.push(new Triangle(p(i),p(i+1),p(i+2)))
 return out
}
let scenes=0,frames=0,clearance=Infinity,landingError=0,seam=0,duplicate=0,tipGap=Infinity
const counts={}
function run(id,values,step,check){
 const k=makeKit()
 try{
  bridgeworksModels[id](k,values,step)
  const parts=studyParts(k,{id})
  assert(parts.every(p=>p.note&&p.nodes.length))
  counts[id]=Math.max(counts[id]??0,parts.length)
  check(Object.fromEntries(parts.map(p=>[p.name,p.nodes])),t=>{
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   frames++
  })
  scenes++
 }finally{dispose(k.root)}
}
function binomial(parts,seek){
 const [ball]=parts.示范小球,bar=box(parts.目标槽概率柱[0])
 const r=box(ball).getSize(new Vector3()).y/2
 const path=parts.示范路线.flatMap(triangles)
 const peg=box(parts.分路钉[0])
 assert.equal(parts.背面锁紧螺母[0].count,parts.分路钉.length)
 assert.equal(parts.槽位背板.length,7)
 for(const segment of parts.示范路线)assert(Math.abs(box(segment).min.z-peg.max.z)<1e-6)
 const closest=new Vector3()
 // The last turn is where a straight interpolation in depth cuts back
 // through the end of the track, especially above the highest column.
 for(let i=0;i<=96;i++){
  seek((6+i/96)/7)
  const center=world(ball)
  for(const t of path)
   clearance=Math.min(clearance,t.closestPointToPoint(center,closest).distanceTo(center)-r)
  assert(center.y-r>=bar.max.y-1e-6)
 }
 landingError=Math.max(landingError,Math.abs(box(ball).min.y-bar.max.y))
}
function normal(parts,seek){
 const panels=[...parts.左尾面积,...parts.中心区间面积,...parts.右尾面积]
 const rail=box(parts.密度零线[0])
 for(const o of panels){
  assert(Math.abs(box(o).min.y-rail.max.y)<1e-6)
  const faces=triangles(o)
  for(const {a,b,c} of faces)
   if([a,b,c].every(v=>Math.abs(v.y-rail.max.y)<1e-7))duplicate++
 }
 for(const ridge of parts.正态密度曲线){
  const p=ridge.geometry.attributes.position
  const front=ridge.position.z>0
  const contact=[]
  for(let i=0;i<p.count;i++){
   const v=point(ridge,i)
   if(Math.abs(v.z-(front?rail.max.z:rail.min.z))<1e-6)contact.push(v)
  }
  assert(contact.length)
  for(const panel of panels){
   const b=box(panel),face=front?b.max.z:b.min.z
   const outline=new Map()
   for(let i=0;i<panel.geometry.attributes.position.count;i++){
    const q=point(panel,i)
    if(Math.abs(q.z-face)<1e-6&&(!outline.has(q.x)||outline.get(q.x).y<q.y))outline.set(q.x,q)
   }
   assert(outline.size>=100)
   for(const q of outline.values()){
    let d=Infinity
    for(const v of contact)d=Math.min(d,v.distanceToSquared(q))
    seam=Math.max(seam,Math.sqrt(d))
   }
  }
 }
 const grips=parts.对称区间边界.filter(o=>o.geometry.type==='SphereGeometry')
 assert.equal(grips.length,2)
 const [line,dot]=parts.密度扫描线
 for(const t of [0,.1,.5,.9,1,.23,0]){
  seek(t)
  const tip=box(dot)
  for(const g of grips)tipGap=Math.min(tipGap,tip.min.z-box(g).max.z)
  assert(Math.abs(box(line).max.y-world(dot).y)<1e-6)
  assert(Math.abs(box(line).min.y-rail.max.y)<1e-6)
 }
}
try{
 for(let step=0;step<4;step++){
  for(let p=.25;p<=.75;p+=.125)for(let j=0;j<=6;j++)run('binomial',[p,j],step,binomial)
  for(let s=.75;s<=1.5;s+=.25)for(let h=.5;h<=3;h+=.5)run('normalcurve',[s,h],step,normal)
 }
 console.log({scenes,frames,counts,clearance,landingError,seam,duplicate,tipGap})
 assert(clearance>=-1e-6&&landingError<1e-6,'小球与导轨或柱顶穿插')
 assert(seam<1e-6,'曲线未贴住面积板轮廓')
 assert.equal(duplicate,0,'密度图底边与零线顶面重叠')
 assert(tipGap>.01)
}finally{restore()}
