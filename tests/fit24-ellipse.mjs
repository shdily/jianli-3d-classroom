import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {collegeModels} from '../src/college-models.js'
import {lessonSheet,studyParts} from '../src/lesson-parts.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new T.Box3().setFromObject(o,true)
const vertex=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const groups={ellipse:[],derivative:[],disks:[]}
let scenes=0,frames=0,seatError=0,curveGap=Infinity,rimGap=Infinity,rimError=0
function run(id,values,step,check){
 const k=makeKit()
 k.glow=()=>{}
 try{
  collegeModels[id](k,values,step)
  const move=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  move(.37)
  const parts=studyParts(k,{id}),sheet=lessonSheet(k,{id})
  try{
   const names=sheet.list.map(o=>o.name)
   assert.deepEqual(names,parts.map(o=>o.name))
   assert(sheet.list.every(o=>o.note&&o.diameter>0))
   groups[id][step]=names.length
  }finally{sheet.dispose()}
  check(Object.fromEntries(parts.map(p=>[p.name,p.nodes])),move,step,...values)
  scenes++
 }finally{dispose(k.root)}
}

function ellipse(p,move,step,a,c){
 const board=box(p['椭圆绘图板'][0])
 const seat=(x,y)=>{seatError=Math.max(seatError,Math.abs(x-y));near(x,y)}
 for(const [i,post] of p['两枚焦点针'].entries()){
  const [nut,ring]=p['针座压环与螺母'].slice(2*i)
  const cap=box(p['焦点针帽'][i])
  near(cap.getCenter(new T.Vector3()).x,(i?1:-1)*2.13*c/a)
  seat(board.max.y,box(post).min.y)
  seat(board.min.y,box(nut).max.y)
  seat(box(post).max.y,cap.min.y)
  // Check the bottom and inner wall of the gold collar against the two
  // corresponding shoulders on the actual first meridian of the pin.
  const shoulder=vertex(post,3),axis=post.getWorldPosition(new T.Vector3())
  seat(shoulder.y,box(ring).min.y)
  seat(shoulder.z-axis.z,vertex(ring,4*(ring.geometry.parameters.tubularSegments+1)).x-axis.x)
 }
 const ticks=p['长短轴与刻度'].find(o=>o.isInstancedMesh)
 assert.equal(ticks.count,2*a+1)
 assert(box(ticks).min.y>board.max.y)
 const [shaft]=p['描点笔'],[grip]=p['滑动笔套与握环']
 for(const t of [0,.5,1,.121,0]){
  move(t)
  near(box(grip).min.y,.2+(step<2?0:.031*Math.sin(t*Math.PI)**2))
  near(box(shaft).max.y,.304)
  near(p['两条焦半径'].reduce((s,o)=>s+o.scale.y,0),4.26)
 }
}

function derivative(p,move,step,a,h){
 const [core,halo]=p['平方函数图像'],[line]=p[step===3?'过 P 的切线':'两点割线']
 assert(box(p['函数坐标网格'][0]).min.z>box(p['坐标板与背撑'][0]).max.z)
 const face=Math.max(box(core).max.z,box(halo).max.z)
 const [hold]=p['基准点 P'],q=p['邻近点 Q']?.[0]
 for(const t of [0,.5,.9721,1,.127,0]){
  move(t)
  const dh=step===3?0:step===2?h*(1-.99*t*t*(3-2*t)):h
  const v=vertex(line,0),w=vertex(line,line.geometry.parameters.radialSegments+1)
  near((v.y-w.y)/(v.x-w.x),2*a+dh)
  const extent=box(line)
  curveGap=Math.min(curveGap,extent.min.z-face)
  assert(curveGap>.004)
  for(const name of ['横坐标增量','函数值变化量']){
   const rod=p[name]?.[0]
   if(rod?.visible){
    assert(box(rod).min.z>extent.max.z)
    assert(box(rod).max.z<box(hold).min.z)
   }
  }
  if(q){
   near(q.parent.position.x-hold.parent.position.x,dh)
   assert(box(q).min.z-box(hold).max.z>.02)
  }
 }
}

function disks(p,move,step,L,n){
 const R=.46*L
 if(!step)return assert(p['旋转三角形的截线'])
 const [dots]=p['母线取样点']
 assert.equal(dots.count,step===1?1:n)
 const pose=new T.Matrix4(),diameter=dots.geometry.parameters.radius*2
 let previous
 for(let j=0;j<dots.count;j++){
  dots.getMatrixAt(j,pose)
  const point=new T.Vector3().setFromMatrixPosition(pose)
  near(point.y,(point.x+R)/2)
  if(previous)assert(point.distanceTo(previous)>diameter)
  previous=point
 }
 if(step===1)return
 const [disk]=p['移动截面'],[rim]=p['移动截面边缘']
 const samples=[...p['右端取样圆周'],...p['底面圆周']]
 assert.equal(samples.length,n)
 const probe=u=>{
  move((u-.2)/.8)
  const centre=vertex(disk,0)
  near(centre.x,2*R*u-R)
  const radius=vertex(disk,1).distanceTo(centre)
  near(radius,R*u)
  const {tubularSegments:m}=rim.geometry.parameters
  for(let i=0;i<rim.geometry.attributes.position.count;i+=m+1){
   const v=vertex(rim,i)
   const thickness=Math.hypot(v.x-centre.x,Math.hypot(v.y,v.z)-radius)
   rimError=Math.max(rimError,Math.abs(thickness-.026))
  }
  near(rimError,0)
 }
 for(let i=Math.ceil(n*.2);i<=n;i++){
  probe(i/n)
  const fixed=box(samples[i-1]),moving=box(rim)
  near(fixed.getCenter(new T.Vector3()).x,moving.getCenter(new T.Vector3()).x)
  rimGap=Math.min(rimGap,moving.max.x-fixed.max.x,moving.max.y-fixed.max.y)
  assert(rimGap>.007)
 }
 const [ticks]=p['底面角度刻线'],outer=box(rim).max.y
 for(let i=0;i<ticks.geometry.attributes.position.count;i+=2){
  const v=vertex(ticks,i)
  assert(Math.hypot(v.y,v.z)-outer>.005)
 }
 for(const u of [.2,.714,1,.2])probe(u)
}
for(let s=0;s<4;s++){
 for(const a of [5,6,7])for(const c of [1,4])run('ellipse',[a,c],s,ellipse)
 for(const pair of [[-1,.7],[-.25,.5],[0,.1],[1,.7]])run('derivative',pair,s,derivative)
 for(const pair of [[2,30],[3,10],[4,4],[4,30]])run('disks',pair,s,disks)
}
console.log('ellipse derivative disks',{scenes,frames,groups,seatError,curveGap,rimGap,rimError})
