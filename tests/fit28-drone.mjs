import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {buildDrone} from '../src/aerial-models.js'
import {enumerate} from '../src/parts.js'

const k=makeKit(),engine=buildDrone(k,[1,0],0,true)
const list=enumerate(k.root).list
const parts=name=>list.filter(p=>p.name===name)
const nodes=name=>parts(name).map(p=>p.node)
const v=(...xyz)=>new T.Vector3(...xyz)
const world=o=>o.getWorldPosition(v())
const box=o=>new T.Box3().setFromObject(o,true)
const ray=new T.Raycaster(),up=v(0,1,0),down=v(0,-1,0)
const cast=(obj,p,d)=>{
 ray.set(p,d)
 return ray.intersectObject(obj,true)[0]
}
const instance=({node,index})=>{
 const m=new T.Matrix4()
 node.getMatrixAt(index,m)
 return m.premultiply(node.matrixWorld)
}
let seatError=0,clearance=Infinity,depth=Infinity,frames=0,probes=0
function touch(x,y){
 const error=Math.abs(x-y)
 assert(error<3e-7,x+' ≠ '+y)
 seatError=Math.max(seatError,error)
 probes++
}
const [fork]=nodes('镜头支架'),[head]=nodes('成像单元外壳')
function camera(){
 const centre=world(head.parent)
 for(const pivot of nodes('相机支架枢轴')){
  const c=world(pivot),sign=Math.sign(c.x)
  touch(c.y,centre.y)
  touch(c.z,centre.z)
  // Both sides of the pitch joint stay seated as the lens turns.
  const side=v(sign,0,0),p=c.clone().add(v(0,.015,.007))
  const journal=cast(head,p,side.clone().negate())
  const socket=cast(pivot,p.clone().addScaledVector(side,-.16),side)
  touch(journal.point.x,socket.point.x)
  // Probe all ten facets, including both edges of the saddle.
  for(const x of [-.041,.001,.041])for(let j=-5;j<5;j++){
   const a=(j+.5)*Math.PI/18
   const pt=c.clone().add(v(x-.005*sign,0,.137*Math.sin(a)))
   const shaft=cast(pivot,pt.clone().addScaledVector(up,.24),down)
   const saddle=cast(fork,pt,up)
   touch(shaft.point.y,saddle.point.y)
  }
  const post=cast(fork,c.clone().add(v(0,.42,.013)),down)
  const bar=cast(fork,c.clone().add(v(0,.25,.013)),up)
  touch(post.point.y,bar.point.y)
 }
}
const caps=nodes('桨毂端盖'),hubs=nodes('三叶旋翼')
const screws=parts('桨毂端盖六角头螺钉'),washers=parts('桨毂端盖头下平垫圈')
assert.equal(screws.length,12)
assert.equal(caps.length,4)
function mounts(){
 for(const [i,cap] of caps.entries()){
  const hub=hubs[i],top=box(hub).max.y
  touch(top,box(cap).min.y)
  const [shell,crown]=cap.children
  touch(box(shell).max.y,box(crown).min.y)
  for(let j=3*i;j<3*i+3;j++){
   const screw=screws[j],axis=instance(screw),origin=v().setFromMatrixPosition(axis)
   const washer=v().setFromMatrixPosition(instance(washers[j]))
   touch(origin.x,washer.x)
   touch(origin.z,washer.z)
   // Use the actual screw threads and their lowest vertex, with the
   // assembly spinning. A box around all three bolts hides blocked holes.
   const attr=screw.node.geometry.attributes.position,pt=v()
   let tip=Infinity,radius=0
   for(let n=0;n<attr.count;n++){
    pt.fromBufferAttribute(attr,n).applyMatrix4(axis)
    if(pt.y>=origin.y-.001)continue
    tip=Math.min(tip,pt.y)
    radius=Math.max(radius,Math.hypot(pt.x-origin.x,pt.z-origin.z))
   }
   const from=origin.clone().addScaledVector(up,.15)
   assert(!cast(cap,from,down),'端盖通孔被遮挡')
   const floor=cast(hub,from,down).point.y
   depth=Math.min(depth,tip-floor)
   assert(floor>box(hub).min.y&&tip<top)
   // Probe the inward facets both above and below the parting line.
   for(let n=0;n<16;n++){
    const a=(n+.5)*Math.PI/8
    const d=v(Math.cos(a),0,Math.sin(a)).transformDirection(cap.matrixWorld)
    const hole=cast(cap,origin.clone().setY(top+.014),d)
    const bore=cast(hub,origin.clone().setY(top-.048),d)
    touch(hole.distance,bore.distance)
    assert(hole.distance<.0117)
    clearance=Math.min(clearance,bore.distance-radius)
   }
  }
 }
}
try{
 for(const spread of [0,.25,.63,1,0])for(const phase of [0,.25,.5,.75]){
  engine.split(spread)
  engine.advanceAt(phase*2*Math.PI/.917)
  k.root.updateMatrixWorld(true)
  camera()
  mounts()
  frames++
 }
 assert(depth>.007&&clearance>.0009)
 console.log({frames,probes,seatError,clearance,depth})
}finally{dispose(k.root)}
