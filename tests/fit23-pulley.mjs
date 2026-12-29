import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {atlasModels} from '../src/atlas-models.js'
import {dispose,makeKit} from '../src/primitives.js'

const box=o=>new Box3().setFromObject(o,true)
const hit=(objects,p,d)=>{
 const ray=new Raycaster(p,d)
 const first=ray.intersectObjects(objects,false)[0]
 assert(first,'Missing surface at '+p.toArray())
 return first.point
}
const k=makeKit()
k.glow=(p,c,r,parent)=>k.group(p,parent)
try{
 atlasModels.pulley(k,[120,25],3)
 const named=name=>k.root.getObjectByName(name)
 const parts=name=>{
  const result=[]
  k.root.traverse(o=>{if(o.userData.assembly?.name===name)result.push(o)})
  return result
 }
 const wheel=named('wheel'),spin=named('spin')
 const groove=parts('绳槽挡边'),rope=parts('绕轮绳段'),mark=parts('轮体转动标记')
 const plate=spin.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
 const trim=spin.children.find(o=>o.isMesh&&o.position.z>0&&!o.userData.assembly)
 const up=new Vector3(0,0,1),down=new Vector3(0,0,-1)
 let play=0,trimFit=0,lightFit=0,minGap=Infinity,maxGap=-Infinity,samples=0
 let edgeClearance=Infinity,lipFit=0
 // Include a half-facet rotation. Matching analytic radii alone can miss
 // periodically intersecting triangles between the two sets of vertices.
 const halfStep=Math.PI/96*named('free-rope').position.x/(25*.033)
 for(const t of [0,halfStep,...Array.from({length:32},(_,i)=>(i+1)/32),.37,0]){
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  const c=wheel.getWorldPosition(new Vector3())
  // A rotating disc must clear the faceted bore and bear against both lips.
  const d=new Vector3(Math.cos(Math.PI/96),Math.sin(Math.PI/96),0)
  const bore=hit(groove,c,d)
  const edge=hit([plate],c.clone().addScaledVector(d,.56),d.clone().negate())
  edgeClearance=Math.min(edgeClearance,bore.sub(edge).dot(d))
  for(const side of [-1,1]){
   const p=c.clone().addScaledVector(d,.548)
   const lip=hit(groove,p,side>0?up:down)
   const disc=hit([plate],p.addScaledVector(up,side*.2),side>0?down:up)
   lipFit=Math.max(lipFit,Math.abs(lip.z-disc.z))
   const arm=parts('吊架').find(o=>side*o.position.z>0)
   const z=side>0?box(arm).min.z:box(arm).max.z
   const face=hit(spin.children.filter(o=>o.isMesh),new Vector3(.149,c.y,z),side>0?down:up)
   const gap=side*(z-face.z)
   assert(gap>.002)
   play=Math.max(play,gap)
  }
  trimFit=Math.max(trimFit,Math.abs(box(trim).min.z-box(plate).max.z))
  // Probe off centre too. A spherical lamp perched on a round wire can
  // meet at its pole and still have daylight underneath the rest of it.
  for(const offset of [-.03,0,.03]){
   const p=spin.localToWorld(new Vector3(offset,mark[0].position.y,0))
   const lower=hit(mark,p,up).z
   const upper=hit([trim],p.clone().add(up),down).z
   lightFit=Math.max(lightFit,Math.abs(lower-upper))
  }
  for(const i of [.001,5.5,12.001,22.5,24.001,32.5,43.001,47.5]){
   const angle=Math.PI*i/48
   const d=new Vector3(-Math.cos(angle),-Math.sin(angle),0)
   const inside=hit(rope,c,d)
   const outside=hit(groove,c.clone().addScaledVector(d,.62),d.clone().negate())
   const gap=inside.sub(outside).dot(d)
   minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap);samples++
  }
 }
 console.log({samples,minGap,maxGap,play,trimFit,lightFit,edgeClearance,lipFit})
 assert(minGap> -2e-7&&maxGap<2e-7,'Rope must stay seated across the lower half-turn')
 assert(edgeClearance>.0006&&lipFit<2e-7,'Disc must seat on the lips without clipping the bore')
 assert(play<.004,'Excessive axial travel between the hanger arms')
 assert(trimFit<2e-7&&lightFit<2e-7,'Marker and ring must bear on flat seats')
}finally{dispose(k.root)}
