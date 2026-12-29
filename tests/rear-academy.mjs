import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {academyModels} from '../src/academy-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const V=(...v)=>new Vector3(...v),bounds=o=>new Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const restore=geometryCanvas(),canvas=document.createElement
let scenes=0,frames=0,drift=0,clearance=1,heading
document.createElement=type=>{
 const c=canvas(type)
 c.getContext('2d').fillText=text=>heading=text
 return c
}

function check(id,values){
 const dot=id==='dotproduct',[m,a]=values
 for(let step=0;step<4;step++){
  const k=makeKit()
  try{
   heading=''
   academyModels[id](k,values,step)
   const parts=studyParts(k,{id}),nodes=name=>parts.find(p=>p.name===name).nodes
   assert.equal(parts.length,dot?12+Number(a!==90):9+Number(a!==0)+Number(m!==1))
   const back=k.root.children.find(n=>n.isGroup&&n.position.z===k.rearZ)
   const [print,title,ring]=back.children
   assert.match(heading,/^背面/)
   assert.equal(back.userData.assembly.name,dot?'投影方格线':'单位方格')
   assert.equal(back.children.length,3)
   const panel=bounds(nodes(dot?'单位方格板':'复平面底板')[0])
   const gap=panel.min.z-bounds(print).max.z
   assert(gap>.002&&gap<.004)
   // Rear-facing text has increasing U toward world -X. No print or
   // lettering should be pickable by a ray from the original front.
   const axis=V(1,0,0).transformDirection(title.matrixWorld)
   near(axis.x,-1)
   const hit=(mesh,x,y,front=false)=>new Raycaster(V(x,y,front?1:-1),V(0,0,front?-1:1)).intersectObject(mesh,false)
   assert(hit(title,2,1.7).length&&!hit(title,2,1.7,true).length)
   for(const [i,label] of k.labels.entries()){
    const {x,y}=label.anchor.getWorldPosition(V())
    const dx=dot&&i===0?-.024:.003
    assert(hit(print,x+dx,y+.002).length,'missing rear mark at '+label.text)
    assert.equal(hit(print,x+dx,y+.002,true).length,0)
   }
   // The original front handle remains the sole drag target.
   assert.equal(k.controls.size,1)
   const [[handle,control]]=k.controls
   const value=control.project(handle.position.x,handle.position.y)
   near(value[0],m);near(value[1],a)
   const [cursor]=nodes(dot?'投影动点':'变换轨迹点')
   const trim=dot?nodes('背面支条'):nodes('复平面底板').filter(n=>n.position.z===-.168)
   assert.equal(trim.length,2)
   const obstacle=trim.map(bounds),badge=bounds(title)
   for(const t of [0,.1,1/3,.35,.5,.675,.92,1,.24]){
    k.ticks.forEach(fn=>fn(t))
    k.root.updateMatrixWorld(true)
    const pos=ring.getWorldPosition(V())
    drift=Math.max(drift,pos.clone().setZ(0).distanceTo(cursor.getWorldPosition(V()).setZ(0)))
    for(const b of [...obstacle,badge]){
     const p=pos.clone().clamp(b.min,b.max).setZ(pos.z)
     clearance=Math.min(clearance,p.distanceTo(pos)-ring.geometry.parameters.outerRadius)
    }
    assert(hit(ring,pos.x+.09,pos.y).length)
    frames++
   }
   scenes++
  }finally{dispose(k.root)}
 }
}

try{
 for(let b=1;b<=4;b++)for(let a=30;a<=150;a+=15)check('dotproduct',[b,a])
 for(let k=.5;k<=2;k+=.5)for(let a=0;a<=315;a+=45)check('argand',[k,a])
}finally{restore()}
assert(drift<1e-7&&clearance>.01)
console.log({scenes,frames,drift,clearance})
