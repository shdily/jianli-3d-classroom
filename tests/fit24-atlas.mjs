import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new T.Box3().setFromObject(o,true)
const join=(a,b,axis='y')=>near(box(a).max[axis],box(b).min[axis])
const counts={}
let frames=0
function check(id,values,step,inspect){
 const k=makeKit()
 k.glow=(p,c,r,g)=>k.group(p,g)
 atlasModels[id](k,values,step)
 function pose(t){
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 pose(0)
 const parts=studyParts(k,{id})
 assert(parts.every(p=>p.note&&/[㐀-鿿]/.test(p.name)))
 counts[id]=Math.max(counts[id]||0,parts.length)
 try{inspect(n=>k.root.getObjectByName(n),name=>parts.find(p=>p.name===name).nodes,pose)}
 finally{dispose(k.root)}
}

// In the tracer's unscaled frame it is a sphere. Check the nearest
// point on every triangle, including the slope between contour lines.
function clearance(ball,meshes){
 const triangles=[],center=new T.Vector3(),point=new T.Vector3()
 for(const o of meshes){
  const {index,attributes:{position:p}}=o.geometry
  const v=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).divide(ball.scale))
  const at=i=>v[index?index.getX(i):i]
  for(let i=0;i<(index?.count??v.length);i+=3)triangles.push(new T.Triangle(at(i),at(i+1),at(i+2)))
 }
 return ()=>{
  ball.getWorldPosition(center).divide(ball.scale)
  let d=Infinity
  for(const tri of triangles)d=Math.min(d,tri.closestPointToPoint(center,point).distanceToSquared(center))
  return Math.sqrt(d)-ball.geometry.parameters.radius
 }
}
let slopeGap=Infinity,sectionGap=Infinity
for(let h=100;h<=500;h+=100)for(const step of [0,2,3])check('contour',[h],step,(get,part,pose)=>{
 const ball=get('tracer'),level=get('level-'+h/100)
 const ground=Array.from({length:6},(_,i)=>part(i*100+'～'+(i+1)*100+'米')[0])
 const obstacles=step?[...part('水平截线'),...part('坡面交点')]:[...ground,level]
 if(step===3){
  const ruler=get('height-scale')
  assert.equal(part('百米刻度').length,7-h/100)
  obstacles.push(...ruler.children)
  assert(box(ruler.children[0]).min.z>box(part('山顶标志')[0]).max.z)
 }
 const gap=clearance(ball,obstacles)
 for(let i=0;i<=128;i++){
  pose(i/128)
  near(ball.position.y,level.geometry.parameters.path.getPoint(0).y)
  if(step)sectionGap=Math.min(sectionGap,gap())
  else slopeGap=Math.min(slopeGap,gap())
 }
})
assert(slopeGap>0&&slopeGap<.01&&sectionGap>0&&sectionGap<.01)

let paths=0
for(let a=1;a<=4;a++)for(let h=5;h<=25;h+=5)check('rainfall',[h,a],1,(get,part,pose)=>{
 const drops=get('drops'),water=box(get('water')),matrix=new T.Matrix4()
 const glass=part('透明盘壁').map(box)
 near(glass[0].max.z,water.min.z);near(glass[2].min.z,water.max.z)
 near(glass[1].max.x,water.min.x);near(glass[3].min.x,water.max.x)
 for(const post of part('盘壁立柱')){
  join(part('集雨盘框架')[0],post)
  join(post,part('接雨口边框')[0])
 }
 drops.geometry.computeBoundingBox()
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0))
 for(let i=0;i<drops.count;i++){
  const start=(Math.ceil(i*.2618)-i*.2618)/2
  function at(t){
   pose(t)
   drops.getMatrixAt(i,matrix)
   return drops.geometry.boundingBox.clone().applyMatrix4(matrix).applyMatrix4(drops.matrixWorld)
  }
  const first=at(start+1e-8)
  ray.ray.origin.set(matrix.elements[12],0,matrix.elements[14])
  const [hit]=ray.intersectObjects(part('雨云'))
  assert(hit,'每条雨滴路径都从云底出发')
  near(first.max.y,hit.point.y)
  const last=at(start+.5-1e-8)
  near(last.min.y,water.max.y)
  for(const axis of ['x','z'])assert(last.min[axis]>water.min[axis]&&last.max[axis]<water.max[axis])
  paths++
 }
})

let ringGap=Infinity
for(let d=12;d<=72;d+=12)check('seismic',[d],3,(get,part,pose)=>{
 const [foot,mast,tip]=part('台站天线')
 join(get('station-body'),foot);join(foot,mast);join(mast,tip)
 const pulses=['P','S'].map(name=>{
  const [track,rail]=part(name+' 波路径'),ball=get('front-'+name)
  join(part('震源').find(o=>o.geometry.type==='CylinderGeometry'),track,'z')
  join(part('台站接收点')[0],track,'z')
  join(track,rail,'z')
  return {ball,rail,gap:clearance(ball,[rail]),back:box(track).min.z}
 })
 for(let i=0;i<=96;i++){
  pose(i/96)
  for(const {gap,back} of pulses){
   near(gap(),0)
   for(const ring of part('震源波纹'))ringGap=Math.min(ringGap,back-box(ring).max.z)
  }
  assert(pulses[0].ball.position.distanceTo(pulses[1].ball.position)>.19)
 }
})
assert(ringGap>.01)

let resets=0
for(let m=1;m<=3;m++)for(let v=1;v<=5;v++)check('plates',[m,v],2,(get,part,pose)=>{
 join(part('剖面底座')[0],get('rock-seat'))
 const bubbles=m===1?part('岩浆上升示意'):[]
 const previous=new Map(),top=box(get('boundary')).max.y
 const terrain=[0,1].map(j=>box(get('rock-'+j)).max.y)
 for(let i=0;i<=64;i++){
  pose(i/64)
  for(const j of [0,1]){
   const [base,collar,stem,ball]=get('marker-'+j).children
   near(terrain[j],box(base).min.y);join(base,collar);join(collar,stem);join(stem,ball)
  }
  for(const bubble of bubbles){
   const bounds=box(bubble)
   assert(bounds.min.y>=top-1e-6)
   if(bounds.max.y<previous.get(bubble)){
    near(bounds.max.y,top)
    near(bounds.min.y,top)
    resets++
   }
   previous.set(bubble,bounds.max.y)
  }
 }
})
assert.equal(resets,5*8*2)
console.log({counts,frames,paths,slopeGap,sectionGap,ringGap,resets})
