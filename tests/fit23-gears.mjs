import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'

const ray=new T.Raycaster(),eps=2e-7
const near=(a,b)=>assert(Math.abs(a-b)<eps,`${a} ≠ ${b}`)
const hit=(mesh,origin,direction)=>{
 ray.set(origin,direction)
 const [first]=ray.intersectObject(mesh,false)
 assert(first,'missed '+mesh.name)
 return first.distance
}
function points(mesh,i){
 const transform=new T.Matrix4()
 if(i!==undefined)mesh.getMatrixAt(i,transform)
 transform.premultiply(mesh.matrix)
 const attr=mesh.geometry.attributes.position
 return Array.from({length:attr.count},(_,j)=>new T.Vector3().fromBufferAttribute(attr,j).applyMatrix4(transform))
}
let markError=0,lensError=0,headError=0
function checkMounts(gear){
 const parts=name=>gear.children.filter(o=>o.userData.assembly?.name===name)
 const face=Math.max(...points(gear.getObjectByName('teeth')).map(p=>p.z))
 const marks=parts('齿圈内缘标线')
 assert.equal(marks.length,2)
 for(const mark of marks){
  const bottom=Math.min(...points(mark).map(p=>Math.abs(p.z)))
  markError=Math.max(markError,Math.abs(bottom-face))
 }
 const [seats,heads]=parts('轮辐连接件')
 assert.equal(seats.count,11)
 for(let i=0;i<seats.count;i++){
  const seat=points(seats,i),head=points(heads,i)
  near(Math.min(...seat.map(p=>Math.abs(p.z))),face)
  headError=Math.max(headError,Math.abs(Math.max(...seat.map(p=>Math.abs(p.z)))-Math.min(...head.map(p=>Math.abs(p.z)))))
 }
 // Cast up from below every edge of the socket, including the chords
 // between vertices. A sphere with the wrong tessellation cuts the lip.
 const index=gear.getObjectByName('index')
 const [socket]=parts(gear.name==='driver'?'主动轮计圈点':'从动轮计圈点')
 const seat=points(socket)
 near(Math.min(...seat.map(p=>p.z)),face)
 const top=Math.max(...seat.map(p=>p.z))
 const radius=p=>Math.hypot(p.x-index.position.x,p.y-index.position.y)
 const inner=Math.min(...seat.filter(p=>Math.abs(top-p.z)<eps).map(radius))
 const rim=seat.filter(p=>Math.abs(top-p.z)<eps&&Math.abs(inner-radius(p))<eps)
 assert(rim.length>=12)
 for(const [i,p] of rim.entries())for(const f of [0,.5]){
  const origin=p.clone().lerp(rim[(i+1)%rim.length],f)
  // Avoid casting exactly along an edge shared by two triangles.
  origin.add(new T.Vector3(1e-8,2e-8,0))
  origin.z=0
  gear.localToWorld(origin)
  lensError=Math.max(lensError,Math.abs(hit(index,origin,new T.Vector3(0,0,1))-top))
 }
}

// Probe the loaded flank itself, even when a second pair of teeth is
// closer. The contact point travels along the common normal by one base
// pitch per tooth. Raycast both extrusions at the middle of their width.
const alpha=20*Math.PI/180,normal=new T.Vector3(Math.sin(alpha),-Math.cos(alpha),0)
const reverse=normal.clone().negate(),basePitch=Math.PI*.105*Math.cos(alpha)
let largest=0,smallest=Infinity,frames=0
for(const z of [18,24,30,36]){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 atlasModels.gears(k,[z,60],2)
 const a=k.root.getObjectByName('driver'),b=k.root.getObjectByName('follower')
 const pitch=new T.Vector3(a.position.x+9*.105,0,0)
 for(let i=-120;i<=120;i++){
  const phase=i/240
  k.ticks.forEach(fn=>fn((.75+phase)/18))
  k.root.updateMatrixWorld(true)
  if(i===0){checkMounts(a);checkMounts(b)}
  const p=pitch.clone().addScaledVector(normal,basePitch*phase)
  const left=hit(a.getObjectByName('teeth'),p.clone().addScaledVector(normal,.001),reverse)-.001
  const right=hit(b.getObjectByName('teeth'),p.clone().addScaledVector(normal,-.001),normal)-.001
  if(i===0){near(left,0);near(right,0)}
  largest=Math.max(largest,left+right)
  smallest=Math.min(smallest,left+right)
  frames++
 }
 dispose(k.root)
}
console.log({frames,smallest,largest,markError,lensError,headError})
assert(smallest>-eps&&largest<.00007,'受力侧齿面接触')
assert(markError<eps&&lensError<eps&&headError<eps,'轮面标线、计圈点或紧固件接合')
