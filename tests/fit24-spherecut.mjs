import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {academyModels} from '../src/academy-models.js'
import {studyParts} from '../src/lesson-parts.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const V=(...v)=>new Vector3(...v),bounds=o=>new Box3().setFromObject(o,true)
const point=(o,i)=>V().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const center=o=>o.getWorldPosition(V())
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const restore=geometryCanvas()
let scenes=0,frames=0,seam=0,cornerGap=1,guideGap=1,traceGap=1,arcError=0
function inspect(id,values,check){
 for(let step=0;step<4;step++){
  const k=makeKit()
  try{
   academyModels[id](k,values,step)
   const pose=t=>{
    k.ticks.forEach(f=>f(t))
    k.root.updateMatrixWorld(true)
    frames++
   }
   pose(0)
   const parts={}
   for(const {name,note,nodes} of studyParts(k,{id})){
    assert(name.length<=9&&note?.length>9&&nodes.length,name)
    parts[name]=nodes
   }
   check(parts,pose,...values)
   scenes++
  }finally{dispose(k.root)}
 }
}

function spherecut(p,pose,R,d){
 const [disk]=p.截面圆盘,[pane]=p.截平面,[border]=p.截平面边框,[rim]=p.截面圆周
 const [bead]=p.圆周动点,origin=center(p.球心[0]),c=center(disk)
 assert(p.球面经线[0].isLineSegments)
 assert.equal(!!p.赤道大圆,!!d)
 for(const ring of p.球面纬圈)assert(Math.abs(center(ring).y-c.y)>.04)
 // Check all four inside faces, including their winding, from inside the aperture.
 for(const dir of [V(1),V(-1),V(0,0,1),V(0,0,-1)]){
  const [hit]=new Raycaster(c,dir).intersectObject(border,false)
  assert(hit,'missing inner frame wall')
  near(hit.distance,bounds(pane).max.x)
 }
 // Pair the pane vertices with the top row of the actual cylinder wall.
 const radius=bounds(disk).max.x,n=disk.geometry.parameters.radialSegments
 assert.equal(rim.geometry.parameters.tubularSegments,n)
 const used=new Set()
 for(let i=0;i<pane.geometry.attributes.position.count;i++){
  const v=point(pane,i)
  if(v.distanceTo(c)>radius+.01)continue
  const j=(Math.round(n*Math.atan2(v.x,v.z)/(2*Math.PI))+n)%n
  used.add(j)
  seam=Math.max(seam,v.distanceTo(point(disk,j).setY(c.y)))
 }
 assert.equal(used.size,n)
 if(d){
  const mark=bounds(p.截面直角标记[0])
  near(mark.min.x,bounds(p.球心到截面的垂线段[0]).max.x)
  near(mark.max.y,bounds(p.截面半径[0]).min.y)
  cornerGap=Math.min(cornerGap,mark.min.y-bounds(p.球心[1]).max.y)
 }else assert(!p.截面直角标记&&p.大圆半径)
 for(const t of [.25,.617,1,0]){
  pose(t)
  near(center(bead).distanceTo(c),radius)
  near(center(bead).distanceTo(origin),1.84)
  near(center(bead).y-origin.y,d*1.84/R)
 }
}

function dotproduct(p,pose,b,angle){
 const board=bounds(p.单位方格板[0]),base=bounds(p.投影基线[0])
 for(const rail of p.背面支条)near(bounds(rail).max.z,board.min.z)
 assert(bounds(p.投影方格线[0]).max.z<base.min.z)
 assert(base.max.z<bounds(p.夹角弧线[0]).min.z)
 const line=bounds(p.垂足定位线[0]),handle=bounds(p['向量 b 的终点'][0])
 near(line.min.z,bounds(p.投影直角标记[0]).max.z)
 assert(line.max.y<handle.min.y)
 for(const name of ['向量 a','向量 b'])for(const o of p[name]){
  const body=bounds(o)
  assert(base.max.z<body.min.z)
  guideGap=Math.min(guideGap,line.min.z-body.max.z)
 }
 assert.equal(!!p.投影向量,angle!==90)
 const [marker]=p.投影动点
 for(const t of [0,.5,1,.3]){
  pose(t)
  near(center(marker).x,line.min.x)
  near(center(marker).y,line.min.y+(1-t)*b*.81*Math.sin(angle*Math.PI/180))
  assert(bounds(marker).min.z>handle.max.z)
 }
}

function argand(p,pose,k,angle){
 const [cursor]=p.变换轨迹点,[end]=p.乘积端点
 const arc=p.辐角增量弧?.[0],line=p.模长伸缩段?.[0]
 assert.equal(!!line,k!==1)
 assert.equal(!!arc,angle!==0)
 const product=[...p.乘积向量,end].map(bounds)
 for(const o of p.原复数)assert(product.every(b=>b.min.z>bounds(o).max.z))
 for(const o of [arc,line].filter(Boolean)){
  const path=bounds(o)
  assert(product.every(b=>b.max.z<path.min.z))
  traceGap=Math.min(traceGap,bounds(cursor).min.z-path.max.z)
 }
 // At the start and end of dilation the point projects onto the rod caps.
 if(line)for(const t of [0,1]){
  pose(t/3)
  const cap=V(0,(t-.5)*line.geometry.parameters.height,0).applyMatrix4(line.matrixWorld)
  near(center(cursor).setZ(cap.z).distanceTo(cap),0)
 }
 if(arc){
  const {tubularSegments:n,radialSegments:m}=arc.geometry.parameters
  for(let i=0;i<=n;i++){
   pose((1+2*i/n)/3)
   const c=V()
   for(let j=0;j<m;j++)c.add(point(arc,i+j*(n+1)))
   c.divideScalar(m)
   arcError=Math.max(arcError,c.distanceTo(center(cursor).setZ(c.z)))
  }
 }
 pose(1)
 near(center(cursor).setZ(0).distanceTo(center(end).setZ(0)),0)
}

try{
 for(let r=5;r<=8;r++)for(let d=0;d<=4;d++)inspect('spherecut',[r,d],spherecut)
 for(let b=1;b<=4;b++)for(let a=30;a<=150;a+=15)inspect('dotproduct',[b,a],dotproduct)
 for(let k=.5;k<=2;k+=.5)for(let a=0;a<=315;a+=45)inspect('argand',[k,a],argand)
}finally{restore()}
assert(seam<1e-6&&arcError<1e-6)
assert(cornerGap>.01&&guideGap>.02&&traceGap>.01)
console.log({scenes,frames,seam,cornerGap,guideGap,traceGap,arcError})
