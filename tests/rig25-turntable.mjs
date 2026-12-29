import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {lab as turntable} from '../src/free/turntable.js'
import {lab as trigbench} from '../src/free/trigbench.js'
import {dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas(),v=(...xyz)=>new Vector3(...xyz)
const world=o=>o.getWorldPosition(v())
const box=o=>new Box3().setFromObject(o,true)
let frames=0,seats=0,rings=0,digits=0,clearance=Infinity,maxSeam=0,maxTip=0
function contact(a,b){
 const gap=a.distanceTo(b)
 maxSeam=Math.max(maxSeam,gap);seats++
 assert(gap<1e-6,'mating face gap '+gap)
}
// Compare the actual triangle streams, including the transforms of the
// tilted front panel and the scaled secondary display. Labels stay separate.
function checkBatch(root,name){
 const sources=new Map(),batches=[]
 root.traverseVisible(o=>{
  if(o.name===name)batches.push(o)
  if(!o.userData.batchSource||o.parent.name.startsWith('角度数位'))return
  assert(!o.layers.isEnabled(0)&&o.layers.isEnabled(1))
  if(!sources.has(o.material))sources.set(o.material,[])
  sources.get(o.material).push(o)
 })
 assert(batches.length&&sources.size===batches.length)
 const a=v(),b=v()
 for(const batch of batches){
  const g=batch.geometry
  let j=0
  for(const source of sources.get(batch.material)){
   const h=source.geometry,q=h.attributes.position
   for(let i=0;i<(h.index?.count??q.count);i++){
    a.fromBufferAttribute(q,h.index?h.index.getX(i):i).applyMatrix4(source.matrixWorld)
    b.fromBufferAttribute(g.attributes.position,g.index.getX(j++)).applyMatrix4(batch.matrixWorld)
    assert(a.distanceTo(b)<1e-6,name+' shifted triangle')
   }
  }
  assert.equal(j,g.index.count)
 }
}
function checkTurntable(model){
 const {root}=model,get=name=>root.getObjectByName(name)
 const carrier=get('转动绳座'),eye=get('轴端绳眼')
 const lit=get('转角亮段'),matrix=new Matrix4()
 for(const side of [-1,1]){
  const gap=box(get('立柱顶钮'+side)).min.y-box(get('立柱饰条'+side)).max.y
  assert(gap>.01);clearance=Math.min(clearance,gap)
 }
 for(const t of [0,.001,.124,.25,.35,.5,.656,.84,.999,1,.124,0]){
  model.update(t*model.duration);root.updateMatrixWorld(true)
  for(const sign of [-1,1]){
   const race=carrier.children.find(o=>o.position.y*sign>0)
   for(const x of [.124,.139,.145])for(const z of [-.0039,0,.0039]){
    const seat=new Raycaster(carrier.localToWorld(v(x,0,z)),v(0,sign,0)).intersectObject(race)[0]
    const sleeve=new Raycaster(carrier.localToWorld(v(x,sign*.06,z)),v(0,-sign,0)).intersectObject(eye)[0]
    assert(seat&&sleeve)
    contact(seat.point,sleeve.point)
   }
  }
  let index=0
  for(let i=0;i<3;i++)for(const source of get('角度数位'+i).children){
   if(!source.visible)continue
   lit.getMatrixAt(index++,matrix);matrix.premultiply(lit.matrixWorld)
   const q=source.geometry.attributes.position,p=lit.geometry.attributes.position
   assert.equal(p.count,q.count)
   for(let j=0;j<p.count;j++){
    const a=v().fromBufferAttribute(q,j).applyMatrix4(source.matrixWorld)
    const b=v().fromBufferAttribute(p,j).applyMatrix4(matrix)
    assert(a.distanceTo(b)<1e-6)
   }
   digits++
  }
  assert.equal(lit.count,index)
  frames++
 }
}
function checkTrig(model){
 const {root}=model,get=name=>root.getObjectByName(name)
 const arm=get('半径'),hub=get('转盘轮毂'),origin=world(get('圆心'))
 const times=[0,.0001,.0002,.125,.3333,.525,.8841,1,.8841,.501,.5,0]
 for(const t of times){
  model.update(t*model.duration);root.updateMatrixWorld(true)
  const out=world(get('圆上点')).sub(origin).normalize(),across=v(0,-out.z,out.y)
  // Avoid the centre of the cap's triangle fan and its shared radial edges.
  for(const [x,d] of [[.0008,.0003],[.021,.011],[-.021,.011],[.002,-.024],[.002,.024]]){
   const p=origin.clone().addScaledVector(across,d);p.x+=x
   const foot=new Raycaster(p,out).intersectObject(arm)[0]
   const face=new Raycaster(p.clone().addScaledVector(out,.2),out.clone().negate()).intersectObject(hub)[0]
   assert(foot&&face);contact(foot.point,face.point)
  }
  for(const [name,marker] of [['螺旋线','动点'],['正弦线','正弦点'],['余弦线','余弦点']]){
   const trace=get(name)
   if(!trace)continue
   const geo=trace.geometry,{radialSegments:n,path,radius}=geo.parameters
   const {position}=geo.attributes,offset=geo.drawRange.count
   const guide=get(name+'底稿')?.geometry
   if(guide){
    assert.equal(guide.drawRange.start,offset)
    assert.equal(guide.attributes.position,position)
    assert.equal(guide.drawRange.count+offset,geo.index.count)
   }
   const first=offset/(6*n)*(n+1),center=v(),point=world(get(marker))
   const tangent=path.getTangentAt(t)
   for(let i=0;i<n;i++){
    const p=v().fromBufferAttribute(position,first+i).applyMatrix4(trace.matrixWorld)
    center.add(p);p.sub(point)
    assert(Math.abs(p.length()-radius)<1e-6)
    assert(Math.abs(p.dot(tangent))<1e-6)
   }
   maxTip=Math.max(maxTip,center.divideScalar(n).distanceTo(point))
   assert(maxTip<1e-6)
   rings++
  }
  frames++
 }
}
try{
 for(const [lab,name,inspect,states] of [
  [turntable,'转台固定件',checkTurntable,[[4,0,6,4,1],[1,4,1,3,3],[2,2,0,1,4]]],
  [trigbench,'刻度与面板',checkTrig,[[3,2,0,2,3,8],[2,1,2,2,3,8],[1,0,4,1,2,5],[2,1,2,0,4,7]]]
 ])for(const values of states){
  const model=lab.create(values)
  try{
   model.root.updateMatrixWorld(true)
   checkBatch(model.root,name)
   inspect(model)
  }finally{dispose(model.root)}
 }
 console.log('turntable / trigbench',{frames,seats,rings,digits,clearance,maxSeam,maxTip})
}finally{restore()}
