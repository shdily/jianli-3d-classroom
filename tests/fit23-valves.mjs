import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {combustionModels} from '../src/combustion-models.js'

globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}})})})}
const ray=new T.Raycaster(),eps=2e-7
ray.layers.enableAll()
const pos=o=>o.getWorldPosition(new T.Vector3())
const box=o=>new T.Box3().setFromObject(o,true)
const errors={seat:0,stack:0,index:0,hub:0,rail:0,lens:0,socket:0}
const measure=(key,d)=>errors[key]=Math.max(errors[key],Math.abs(d))
let probes=0,frames=0,minOpen=Infinity
function tick(k,t){
 for(const fn of k.ticks)fn(t)
 k.flush?.()
 k.root.updateMatrixWorld(true)
 frames++
}
function valves(k,step){
 combustionModels.valves(k,[2400,1],step)
 tick(k,0)
 const parts=new Map()
 k.root.traverse(o=>{if(o.userData.assembly)parts.set(o.userData.assembly.name,o)})
 for(const side of ['进气','排气']){
  const cam=parts.get(side+'凸轮'),valve=parts.get(side+'门'),seat=k.root.getObjectByName(side+'阀座')
  const [stem,cone,face,retainer,cap]=valve.children
  for(const [a,b] of [[face,cone],[cone,stem],[stem,retainer],[retainer,cap]])
   measure('stack',box(b).min.y-box(a).max.y)
  const disc=r=>cam.children.find(o=>o.geometry?.parameters.radiusTop===r&&o.position.z>=0)
  const lobe=box(cam.children[0]),hub=box(disc(.136)),end=box(disc(.089)),bolt=box(disc(.051))
  const back=cam.children.find(o=>o.geometry?.parameters.radiusTop===.136&&o.position.z<=0)
  measure('index',box(disc(.032)).min.z-lobe.max.z)
  measure('hub',hub.min.z-lobe.max.z)
  measure('hub',lobe.min.z-box(back).max.z)
  measure('hub',end.min.z-hub.max.z)
  measure('hub',bolt.min.z-end.max.z)
  // Shoot through both actual triangle meshes. Equal nominal radii can
  // still cut into each other if the two cones have different chords.
  for(const t of [0,.1,.9,1]){
   tick(k,t)
   const opened=valve.position.y< -eps
   for(const y of [.441,.452,.465])for(let j=0;j<320;j++){
    const a=(j+.19)*Math.PI/160
    ray.set(pos(seat).add(new T.Vector3(0,y,0)),new T.Vector3(Math.cos(a),0,Math.sin(a)))
    const gap=ray.intersectObject(seat,false)[0].distance-ray.intersectObject(cone,false)[0].distance
    if(opened)minOpen=Math.min(minOpen,gap)
    else measure('seat',gap)
    probes++
   }
  }
 }
}
function firing(k,step){
 const {center}=combustionModels.firing(k,[1800,1],step)
 tick(k,0)
 const rails=center.children.filter(o=>o.userData.assembly?.name==='气缸轮廓线')
 assert.equal(rails.length,8)
 for(let i=0;i<4;i++){
  const rim=k.root.getObjectByName('缸口标记'+(i+1)),lens=k.root.getObjectByName('点火指示'+(i+1))
  const socket=lens.parent.children.find(o=>o.geometry?.type==='LatheGeometry')
  const post=lens.parent.children.find(o=>o.geometry?.type==='CylinderGeometry')
  for(const rail of rails.slice(2*i,2*i+2)){
   ray.set(pos(rail).add(new T.Vector3(0,0,1e-8)),new T.Vector3(0,1,0))
   measure('rail',ray.intersectObject(rim,false)[0].point.y-box(rail).max.y)
  }
  // Compare the polygonal socket and pin at several azimuths. From the
  // outside the pin is front-facing, from inside the bore wall is too.
  for(let j=0;j<32;j++){
   const a=(j+.3)*Math.PI/16,d=new T.Vector3(Math.cos(a),0,Math.sin(a))
   const p=pos(socket).add(new T.Vector3(0,-.035,0))
   ray.set(p,d)
   const bore=ray.intersectObject(socket,false)[0].distance
   ray.set(p.clone().addScaledVector(d,.1),d.clone().negate())
   measure('socket',bore+ray.intersectObject(post,false)[0].distance-.1)
  }
  const times=lens.parent.userData.assembly.name==='做功缸标记'?[0,.25,.5,.75,1]:[0]
  for(const t of times){
   tick(k,t)
   const y=box(lens).min.y
   measure('lens',y-box(socket).max.y)
   const p=lens.geometry.attributes.position
   for(let n=0;n<p.count;n++){
    const q=lens.localToWorld(new T.Vector3().fromBufferAttribute(p,n))
    if(q.y>y+eps)continue
    ray.set(q.add(new T.Vector3(1e-8,.01,2e-8)),new T.Vector3(0,-1,0))
    measure('lens',(ray.intersectObject(socket,false)[0]?.distance??Infinity)-.01)
   }
  }
 }
}
for(const check of [valves,firing])for(let step=0;step<4;step++){
 const k=makeKit()
 try{check(k,step)}finally{dispose(k.root)}
}
console.log({frames,probes,minOpen,errors})
assert(minOpen>.009&&Number.isFinite(minOpen))
for(const [name,error] of Object.entries(errors))assert(error<eps,name+' gap or overlap '+error)
