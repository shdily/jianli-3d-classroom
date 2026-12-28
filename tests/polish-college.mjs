import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {collegeModels} from '../src/college-models.js'

const restore=geometryCanvas(),tau=2*Math.PI
const near=(x,y)=>assert.ok(Math.abs(x-y)<2e-6,x+' ≠ '+y)
const box=o=>new T.Box3().setFromObject(o,true)
const xyz=(node,i)=>new T.Vector3().fromBufferAttribute(node.geometry.attributes.position,i)
const position=node=>node.getWorldPosition(new T.Vector3())
const mat=(node,i)=>{const m=new T.Matrix4();node.getMatrixAt(i,m);return m}
const Y=new T.Vector3(0,1,0)
let models=0,frames=0,markerGap=Infinity,arrowGap=Infinity,wireGap=Infinity
const cases={
 wave:[[2,1],[2,4],[3,2],[4,1],[4,4]],
 ellipse:[[5,1],[5,4],[7,1],[7,4]],
 derivative:[[-1,.7],[0,.1],[1,.7]],
 disks:[[2,30],[3,10],[4,4],[4,30]],
 cross:[[30,1],[90,2],[150,2]],
 field:[[-5,1],[-1,4],[1,1],[5,4]],
 methane:Array.from({length:6},(_,i)=>[i+1,60*i]),
 surface:[[3],[6],[12]]
}
// Intersect the actual first meridian of each turned part with a horizontal
// plane. This distinguishes a sliding bore from two overlapping solid rods.
function checkPen(pen,step,t){
 const [tip,grip]=pen.children,[barrel,bands,cap]=grip.children
 const center=position(pen),lift=step<2?0:.031*Math.sin(Math.PI*t)**2
 const section=o=>Array.from({length:o.geometry.parameters.points.length},(_,i)=>{
  const p=xyz(o,i).applyMatrix4(o.matrixWorld)
  return {r:Math.hypot(p.x-center.x,p.z-center.z),y:p.y}
 })
 const radial=(profile,y)=>{
  const radii=[]
  for(let i=1;i<profile.length;i++){
   const a=profile[i-1],b=profile[i]
   if((a.y>y)!==(b.y>y))radii.push(a.r+(b.r-a.r)*(y-a.y)/(b.y-a.y))
  }
  return radii.sort((a,b)=>a-b)
 }
 const shaft=section(tip),body=section(barrel),plug=section(cap)
 const bottom=Math.min(...body.map(p=>p.y)),top=Math.max(...shaft.map(p=>p.y))
 near(bottom-Math.max(...shaft.filter(p=>p.r>.06).map(p=>p.y)),lift)
 near(top-bottom,.104-lift)
 near(body[0].y-top,.005+lift)
 for(const y of [bottom+.006,(bottom+top)/2,top-.004])
  near(radial(body,y)[0]-radial(shaft,y)[0],.0015)
 near(radial(body,.697+lift)[0]-radial(plug,.697+lift)[0],.0015)
 near(plug[0].y-body.at(-1).y,.003)
 assert.equal(bands.count,4)
 for(let j=0;j<bands.count;j++){
  const transform=mat(bands,j).premultiply(bands.matrixWorld)
  const mid=new T.Vector3().setFromMatrixPosition(transform)
  near(mid.x,center.x);near(mid.z,center.z)
  const shoulders=body.filter(p=>Math.abs(p.y-mid.y)<.014&&p.r<.07)
  assert.equal(shoulders.length,2)
  const ring=Array.from({length:bands.geometry.parameters.radialSegments+1},(_,i)=>
   xyz(bands,i*(bands.geometry.parameters.tubularSegments+1)).applyMatrix4(transform))
  near(Math.min(...ring.map(p=>p.y))-shoulders[0].y,.001)
  near(shoulders[1].y-Math.max(...ring.map(p=>p.y)),.001)
  near(Math.min(...ring.map(p=>Math.hypot(p.x-mid.x,p.z-mid.z))),radial(body,mid.y).at(-1))
 }
}
function verify(id,k,parts,[a,b],s,t){
 const get=name=>parts[name][0]
 if(id==='wave'){
  const [guide,shoe,cap,bead]=parts['定点振动标记']
  const [ball]=bead.children,rope=box(get('振动的绳')),center=position(bead)
  near((center.x/6.15+.5)*13.5,6.6)
  near(center.y,1.05*Math.sin(tau*(6.6/a-2*t)))
  near(box(guide).min.y,box(shoe).max.y)
  near(box(guide).max.y,box(cap).min.y)
  const bounds=box(ball)
  assert.ok(bounds.min.y>box(shoe).max.y&&bounds.max.y<box(cap).min.y)
  near(bounds.min.z-rope.max.z,.009)
  // Through-bore and post must be coaxial throughout the full stroke.
  for(const d of [Y,Y.clone().negate()]){
   assert.equal(new T.Raycaster(center,d).intersectObject(ball,false).length,0)
  }
  for(const dx of [-1,1]){
   const probe=new T.Raycaster(center,new T.Vector3(dx,0,0))
   const hole=probe.intersectObject(ball,false)[0].distance
   const post=probe.intersectObject(guide,false)[0].distance
   near(hole-post,.003)
  }
  if(s){
   const peaks=get('相邻波峰间距')
   const dots=peaks.children.filter(o=>o.isGroup)
   assert.equal(dots.length,2)
   near(position(dots[1]).x-position(dots[0]).x,6.15*a/13.5)
   for(const [j,dot] of dots.entries()){
    const mark=box(dot.children[0])
    near(rope.min.z-mark.max.z,.009)
    near(mark.max.y,box(peaks.children[j*2+1]).min.y)
    near((position(dot).x/6.15+.5)*13.5,a*(.25+2*t+j))
   }
  }
 }
 if(id==='ellipse')checkPen(get('描点笔'),s,t)
 if(id==='derivative'){
  const p=get('基准点 P'),q=get('邻近点 Q')
  const h=s===2?b*(1-.99*t*t*(3-2*t)):s===3?0:b
  near(q.position.x-p.position.x,h)
  near(q.position.y-p.position.y,h*(2*a+h))
  if(s!==3)markerGap=Math.min(markerGap,box(q.children[0]).min.z-box(p.children[0]).max.z)
  const dir=Y.clone().transformDirection(get(s===3?'过 P 的切线':'两点割线').matrixWorld)
  near(dir.y/dir.x,2*a+h)
  assert.equal(q.visible,s!==3)
 }
 if(id==='disks'){
  const W=.92*a,R=W/2
  if(s===0)near(get('旋转三角形').rotation.x,tau*t)
  if(s===1){
   const p=position(k.root.getObjectByName('测量光标'))
   const r=R*Math.ceil(.63*b)/b
   near(p.x,2*r-R)
   near(Math.hypot(p.y,p.z),r)
  }
  if(s>1){
   const section=get('移动截面')
   const point=xyz(section.children[0],1).applyMatrix4(section.children[0].matrixWorld)
   near(point.x,2*R*(.2+.8*t)-R)
   near(Math.hypot(point.y,point.z),(point.x+R)/2)
   if(!t){
    const disks=parts['右端点截面圆盘']
    assert.equal(disks.length,b)
    for(const [i,d] of disks.entries()){
     const g=d.geometry,index=g.index,cap=g.groups.at(-1)
     let area=0
     for(let j=cap.start;j<cap.start+cap.count;j+=3){
      const [u,v,w]=[0,1,2].map(m=>xyz(d,index.getX(j+m)))
      area+=v.sub(u).cross(w.sub(u)).length()/2
     }
     const sides=g.parameters.radialSegments
     near(area,sides*Math.sin(tau/sides)/2*(2*i+1)*(R/b)**2)
     near(box(d).min.x,-R+W*i/b)
     near(box(d).max.x,-R+W*(i+1)/b)
    }
   }
  }
 }
 if(id==='cross'){
  const base=get('向量参考平面'),alpha=a*tau/360
  for(const side of ['底边向量 a','邻边向量 b'])
   arrowGap=Math.min(arrowGap,box(get(side)).min.y-box(base.children[0]).max.y)
  const bead=parts['两向量夹角'].find(o=>o.isGroup)
  near(bead.position.x,.48*Math.cos(alpha*t));near(bead.position.z,-.48*Math.sin(alpha*t))
  if(s){
   const h=parts['底边上的高'].find(o=>o.geometry.parameters.radiusTop===.018)
   near(h.geometry.parameters.height,b*Math.sin(alpha))
   near(h.position.x,b*Math.cos(alpha))
   assert.ok(box(h).min.y>box(get('邻边向量 b')).max.y)
  }
 }
 if(id==='field'){
  const [rods,tips]=parts['径向电场线']
  const dots=get(s===1?'球面采样点':'场向光标')
  assert.equal(rods.count,24);assert.equal(tips.count,24)
  for(let i=0;i<24;i++){
   const shaft=mat(rods,i),head=mat(tips,i)
   const end=Y.clone().multiplyScalar(rods.geometry.parameters.height/2).applyMatrix4(shaft)
   near(end.distanceTo(new T.Vector3().setFromMatrixPosition(head)),0)
   const p=xyz(dots,3*i)
   near(p.length(),s===1?.426*b:.33+1.54*(a>0?t:1-t))
   near(p.normalize().dot(Y.clone().transformDirection(head)),Math.sign(a))
  }
 }
 if(id==='methane'){
  const g=k.root.children[0],dirs=[]
  near(g.rotation.y,b*tau/360+(s===3?.2*Math.sin(tau*t):tau*t))
  for(let i=1;i<=4;i++){
   const atom=g.getObjectByName('atom-H'+i),stick=g.getObjectByName('C—H'+i)
   const p=position(atom),axis=Y.clone().transformDirection(stick.matrixWorld)
   near(p.length(),1.07*Math.sqrt(3))
   near(axis.dot(p),p.length())
   near(position(stick).length(),.545*p.length())
   near(stick.geometry.parameters.height,.398*p.length())
   for(const d of dirs)near(d.dot(axis),-1/3)
   dirs.push(axis)
  }
  if(s>1){
   const arc=get('H—C—H 键角尺').children.find(o=>o.geometry?.type==='RingGeometry')
   near(arc.geometry.parameters.thetaLength,Math.acos(-1/3))
   assert.ok(arc.geometry.parameters.innerRadius>.465*1.018)
  }
 }
 if(id==='surface'){
  for(const [i,grid] of parts['球面比较网格'].entries()){
   const g=grid.parent,R=2.079*(i?a:3)/(a+3)
   near(grid.rotation.y,t*Math.PI/2)
   near(g.children[0].geometry.parameters.radius,R)
   if(s===1)near(g.children[0].material.opacity,.47+.15*Math.sin(tau*t))
   const [parallels,arcs]=grid.children.filter(o=>o.isInstancedMesh)
   let outer=0,inner=Infinity
   for(const mesh of [parallels,arcs])for(let j=0;j<mesh.count;j++){
    const transform=mat(mesh,j)
    for(let m=0;m<mesh.geometry.attributes.position.count;m+=13){
     const r=xyz(mesh,m).applyMatrix4(transform).length()
     assert.ok(r>R*1.01)
     if(mesh===parallels)outer=Math.max(outer,r)
     else inner=Math.min(inner,r)
    }
   }
   wireGap=Math.min(wireGap,inner-outer)
  }
 }
}
try{
 for(const [id,values] of Object.entries(cases))for(const v of values)for(let s=0;s<4;s++){
  const k=makeKit(),parts={}
  try{
   collegeModels[id](k,v,s)
   k.root.traverse(o=>{
    const name=o.userData.assembly?.name
    if(name)(parts[name]??=[]).push(o)
   })
   let first
   for(const t of [0,.13,.25,.5,.75,.91,1,.33,0]){
    k.ticks.forEach(fn=>fn(t))
    k.root.updateMatrixWorld(true)
    verify(id,k,parts,v,s,t)
    if(!t){
     const state=[]
     k.root.traverse(o=>{
      state.push(...o.matrixWorld.elements,o.visible,o.material?.opacity)
      if(o.isPoints)state.push(...o.geometry.attributes.position.array)
     })
     if(first)assert.deepEqual(state,first)
     first=state
    }
    frames++
   }
   models++
  }finally{dispose(k.root)}
 }
 assert.ok(markerGap>.019&&arrowGap>.042&&wireGap>.007)
 console.log('college', {models,frames,markerGap,arrowGap,wireGap})
}finally{restore()}
