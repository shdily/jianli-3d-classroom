import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {proofsModels} from '../src/proofs-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const bounds=o=>new Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const nodes=(k,name)=>k.root.getObjectsByProperty('isObject3D',true).filter(o=>o.userData.assembly?.name===name)
const stats={builds:0,frames:0,studClearance:Infinity,fitError:0}
function build(id,args,s,check){
 const k=makeKit()
 try{
  proofsModels[id](k,args,s)
  stats.builds++
  const seek=t=>{
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   stats.frames++
  }
  seek(0)
  check(k,seek)
 }finally{dispose(k.root)}
}
function vertices(o,fn){
 const p=new Vector3(),a=o.geometry.attributes.position
 for(let i=0;i<a.count;i++)fn(p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld))
}
// Sample both faces independently, including the two-sided merged ticks.
function depths(o,sign){
 let back=Infinity,front=-Infinity
 vertices(o,p=>{
  if(sign*p.z<=0)return
  back=Math.min(back,sign*p.z)
  front=Math.max(front,sign*p.z)
 })
 return {back,front}
}
const errors={}
function fit(name,error){
 if(!(name in errors)||Math.abs(error)>Math.abs(errors[name]))errors[name]=error
 stats.fitError=Math.max(stats.fitError,Math.abs(error))
}
for(let d=2;d<=5;d++)for(const n of [1,2])for(let s=0;s<4;s++)build('rimroll',[d,n],s,(k,seek)=>{
 const wheel=k.root.getObjectByName('measuring-wheel'),mark=k.root.getObjectByName('contact-point')
 const [tread,,,dial,ringBack,ringFront]=wheel.children
 const [bars]=nodes(k,'轮面分度线'),[diameter]=nodes(k,'直径线')
 const [road]=nodes(k,'水平滚道'),[tip,beam]=nodes(k,'已滚过的距离')
 const [ruler,...ticks]=nodes(k,'圆周展开尺')
 const body=bounds(road.children[0]),scale=bounds(ruler)
 for(const sign of [-1,1]){
  const face=depths(dial,sign).front,ring=depths(sign===1?ringFront:ringBack,sign)
  const line=depths(diameter.children.find(o=>sign*o.position.z>0),sign)
  const badge=depths(mark.children.find(o=>sign*bounds(o).getCenter(new Vector3()).z>0),sign)
  fit('bars',depths(bars,sign).back-face)
  fit('ring',ring.back-face)
  fit('diameter',line.back-Math.max(ring.front,depths(bars,sign).front))
  fit('badge',badge.back-line.front)
  for(const tick of nodes(k,'轮缘刻度'))fit('tread',depths(tick,sign).back-depths(tread,sign).front)
 }
 fit('ruler',body.min.y-scale.max.y)
 for(const tick of ticks)fit('scale ticks',bounds(tick).min.z-scale.max.z)
 for(const dot of nodes(k,'整圈落点'))fit('stamp',bounds(dot).min.z-body.max.z)
 fit('pointer',bounds(tip).min.z-body.max.z)
 const major=ticks.filter(o=>!o.isInstancedMesh)
 assert.equal(major.length,n*d+1)
 const minor=ticks.find(o=>o.isInstancedMesh),matrix=new Matrix4()
 assert.equal(minor.count,4*d*n)
 for(let i=0;i<minor.count;i++){
  minor.getMatrixAt(i,matrix)
  const a=major[Math.floor(i/4)].position,b=major[Math.floor(i/4)+1].position
  near(matrix.elements[12],a.x+(i%4+1)*(b.x-a.x)/5)
 }
 const y=bounds(road.children[1]).max.y,r=wheel.position.y-y
 for(const t of [0,.13,.25,.5,.75,.92,1,.25,0]){
  seek(t)
  const x=wheel.position.x
  near(x-major[0].position.x,-r*wheel.rotation.z)
  near(tip.position.x,x)
  if(beam.visible)fit('stripe',bounds(beam).min.z-body.max.z)
  if(t===1||t===0){
   near(bounds(mark).min.y,y)
   near(x,major[d*(s===0?0:s===1?t:s===2?1:1+t*(n-1))].position.x)
  }
 }
})

// Project the actual stud rims and frame rods through the stage camera onto
// the centre plane. A positive margin keeps the complete counting face clear.
for(let n=4;n<=10;n++)for(let s=0;s<4;s++)build('polygonangles',[n],s,(k,seek)=>{
 const [a,b]=k.pose
 const eye=new Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(14.7)
 const project=p=>p.lerp(eye,p.z/(p.z-eye.z))
 const corners=[...nodes(k,'扇面公共顶点'),...nodes(k,'其余顶点')]
 assert.equal(corners.length,n)
 if(s>=2){
  const arcs=nodes(k,'原多边形内角')
  assert.equal(arcs.length,n)
  for(const [i,arc] of arcs.entries())near(bounds(arc).min.z,bounds(corners[i].children[0]).max.z)
  // A closed arc has two triangles meeting along every edge, including
  // the seams where the flat caps need their own face normals.
  const {index,attributes:{position:v}}=arcs[0].geometry,counts=new Map()
  const key=i=>new Vector3().fromBufferAttribute(v,index.getX(i)).multiplyScalar(1e6).round().toArray().join(',')
  for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
   const edge=[key(i+j),key(i+(j+1)%3)].sort().join('|')
   counts.set(edge,(counts.get(edge)??0)+1)
  }
  for(const count of counts.values())assert.equal(count,2)
 }
 const edges=corners.map((corner,i)=>{
  const origin=project(corner.getWorldPosition(new Vector3()))
  const delta=project(corners[(i+1)%n].getWorldPosition(new Vector3())).sub(origin)
  const normal=new Vector3(-delta.y,delta.x,0).normalize()
  let limit=-Infinity
  vertices(corner.children[0],p=>limit=Math.max(limit,project(p).dot(normal)))
  return {normal,limit}
 })
 const dots=nodes(k,'扇片计数点')
 assert.equal(dots.length,n-2)
 for(const t of [0,.09,.28,.5,.67,.79,.88,.94,1,.67,0]){
  seek(t)
  for(const dot of dots)vertices(dot,p=>{
   if(p.z<dot.parent.position.z)return
   project(p)
   for(const {normal,limit} of edges)stats.studClearance=Math.min(stats.studClearance,p.dot(normal)-limit)
  })
 }
})
console.log('rimroll / polygonangles',stats,errors)
assert(stats.studClearance>.01)
near(stats.fitError,0)
