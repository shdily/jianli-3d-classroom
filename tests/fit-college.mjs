import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {collegeModels} from '../src/college-models.js'
const restore=geometryCanvas()
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new T.Box3().setFromObject(o,true)
const pos=o=>o.geometry.attributes.position
const tau=2*Math.PI
let frames=0,models=0,trailError=0,minGap=Infinity
function run(id,values,step,test){
 const k=makeKit(),parts={}
 try{
  collegeModels[id](k,values,step)
  k.root.traverse(o=>{
   const name=o.userData.assembly?.name
   if(name)(parts[name]??=[]).push(o)
  })
  const check=test(parts,...values,step)
  for(const t of [...Array.from({length:65},(_,i)=>i/64),.2371,.891,.001,.5,0]){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   check(t)
   frames++
  }
  models++
 }finally{dispose(k.root)}
}
function ellipse(p,a,c,step){
 const [left,right]=p['两条焦半径'],[pen]=p['描点笔'],[board]=p['椭圆绘图板']
 assert.ok(p['椭圆轨迹'][0].geometry.parameters.closed)
 return t=>{
  const scale=2.13/a,angle=step>=2?Math.PI/2:.91+tau*t
  near(pen.position.x,2.13*Math.cos(angle))
  near(pen.position.z,-scale*Math.sqrt(a*a-c*c)*Math.sin(angle))
  near(left.scale.y+right.scale.y,4.26)
  near(left.scale.y,Math.hypot(pen.position.x+c*scale,pen.position.z))
  assert.ok(right.position.y-left.position.y>.046)
  if(!t)for(const pin of p['两枚焦点针']){
   const shoulder=box(pin.children[0]),face=box(board.children[0])
   near(shoulder.min.y,face.max.y)
   assert.ok(box(pin.children[1]).min.y>box(board.children.at(-1)).min.y)
  }
 }
}
function projectile(p,v,a){
 const [trail]=p['已经飞过的弧线'],[ball]=p['飞行中的球']
 const guide=p['球的地面投影'].find(o=>o.isGroup)
 const g=trail.geometry,r=g.parameters.radialSegments
 const theta=a*Math.PI/180,R=v*v*Math.sin(2*theta)/9.8,H=(v*Math.sin(theta))**2/19.6
 const s=Math.min(5.7/R,3/H)
 return t=>{
  near(ball.position.x,s*R*(t-.5))
  near(ball.position.y,4*s*H*t*(1-t)-Math.max(.77,s*H/2))
  near(guide.position.x,ball.position.x)
  const i=g.drawRange.count/(6*r)
  assert.ok(Number.isInteger(i))
  const tip=new T.Vector3()
  for(let j=0;j<r;j++)tip.add(new T.Vector3().fromBufferAttribute(pos(trail),i*(r+1)+j))
  trailError=Math.max(trailError,tip.divideScalar(r).distanceTo(ball.position))
  near(trailError,0)
  // Additive halo sprites have no physical extent.
  const gap=Math.min(...ball.children.filter(o=>o.isMesh).map(o=>box(o).min.y))-box(guide).max.y
  assert.ok(gap>=-1e-6)
  if(t===0||t===1)near(gap,0)
 }
}
function wave(p,lambda,f){
 const [rope]=p['振动的绳'],[ribbon]=p['横向位移色带'],[dots]=p['绳上各质点']
 const g=rope.geometry,{radialSegments:r,heightSegments:n,openEnded}=g.parameters
 const marker=p['定点振动标记'].find(o=>o.isGroup),[peaks]=p['相邻波峰间距']
 assert.equal(openEnded,false)
 return t=>{
  const phase=x=>tau*(x/lambda-f*(2*t/f))
  for(let i=0;i<=54;i++){
   const j=(n-i*n/54)*(r+1),y=1.05*Math.sin(phase(i/4))
   near(pos(dots).getY(i),y)
   near((pos(rope).getY(j)+pos(rope).getY(j+r/2))/2,y)
   near(pos(rope).getX(j),pos(dots).getX(i))
  }
  const q=pos(ribbon)
  for(let i=0;i<n;i++){
   const j=i*6,a=q.getY(j),b=q.getY(j+5)
   near(a,1.05*Math.sin(phase(13.5*i/n)))
   if(a*b<0)near(q.getX(j+2),q.getX(j+3))
  }
  for(let i=0;i<g.attributes.normal.count;i+=17)
   near(new T.Vector3().fromBufferAttribute(g.attributes.normal,i).length(),1)
  near(marker.position.y,1.05*Math.sin(phase(6.6)))
  for(const bead of peaks.children.filter(o=>o.isGroup)){
   const center=bead.getWorldPosition(new T.Vector3())
   near(Math.sin(phase((center.x/6.15+.5)*13.5)),1)
   minGap=Math.min(minGap,Math.abs(center.z-marker.position.z)-.112-.073)
  }
 }
}

try{
 for(const a of [5,6,7])for(const c of [1,2,3,4])for(const step of [0,2])run('ellipse',[a,c],step,ellipse)
 for(let a=20;a<=70;a+=5)for(const v of [12,28])run('projectile',[v,a],a%4,projectile)
 for(const lambda of [2,2.5,3,3.5,4])for(const f of [1,2,4])run('wave',[lambda,f],2,wave)
 assert.ok(minGap>.0069&&Number.isFinite(minGap))
 console.log('ellipse projectile wave',{models,frames,trailError,minGap})
}finally{restore()}
