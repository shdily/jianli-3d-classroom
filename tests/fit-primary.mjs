import assert from 'node:assert/strict'
import * as T from 'three'
import {primaryModels} from '../src/foundations-primary.js'
import {makeKit,dispose} from '../src/primitives.js'

const range=n=>Array.from({length:n},(_,j)=>j)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
function half(o,axis){
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.max[axis]
}
let frames=0,scenes=0,amberGap=Infinity,walkerGap=Infinity
function build(id,values,step){
 const k=makeKit()
 primaryModels[id](k,values,step)
 k.root.updateMatrixWorld()
 const find=name=>k.root.getObjectByName(name)
 const tick=t=>{for(const f of k.ticks)f(t)}
 const run=(steps,check)=>{
  tick(.451)
  const snapshot=()=>{
   const state=[]
   k.root.traverse(o=>{
    state.push(...o.position,...o.scale)
    if(o.isInstancedMesh)state.push(...o.instanceMatrix.array)
   })
   return state
  }
  const saved=snapshot()
  for(let j=0;j<=steps;j++){tick(j/steps);check(j);frames++}
  tick(.451)
  assert.deepEqual(snapshot(),saved)
  scenes++
  dispose(k.root)
 }
 return {root:k.root,find,run}
}
function liftCheck(group,n,axis,base){
 const batch=group.children.find(o=>o.isInstancedMesh&&o.count===n&&o.geometry.constructor===T.BoxGeometry)
 assert(batch)
 const m=new T.Matrix4()
 batch.geometry.computeBoundingBox()
 near(batch.geometry.boundingBox.min[axis],-.5)
 near(batch.geometry.boundingBox.max[axis],.5)
 return (i,top)=>{
  batch.getMatrixAt(i,m)
  const mid=m.elements[axis==='y'?13:14],h=m.elements[axis==='y'?5:10]
  assert(h>0)
  near(mid-h/2,base)
  near(mid+h/2,top)
 }
}
for(let a=6;a<=9;a++)for(let b=5;b<=9;b++)for(const step of range(4)){
 const {root,find,run}=build('regroup',[a,b],step)
 const lamps=root.children.filter(n=>n.name.startsWith('lamp-'))
 assert.equal(lamps.length,a+b)
 const shifted=lamps.filter(o=>o.userData.assembly.name==='移到上排的橙灯')
 assert.equal(shifted.length,10-a)
 const fixed=lamps.filter(o=>!shifted.includes(o))
 const origin=lamps[0].position.z,shape=box(lamps[0])
 const radius=shape.getSize(new T.Vector3()).x/2,depth=shape.max.z-shape.min.z
 const seat=box(find('port-0-0').getObjectByName('socket')).max.z
 near(shape.min.z,seat)
 run(step===2?256:16,j=>{
  if(step===2)for(const m of shifted)for(const f of fixed){
   const xy=Math.hypot(m.position.x-f.position.x,m.position.y-f.position.y)
   const gap=Math.max(xy-2*radius,Math.abs(m.position.z-f.position.z)-depth)
   amberGap=Math.min(amberGap,gap)
   assert(gap>0)
  }
  for(const l of lamps){
   const z=l.position.z+(shape.min.z-origin)*l.scale.z
   assert(z>=seat-1e-6)
   if(step===3||step===2&&j===256)near(z,seat)
  }
 })
}
for(const [a,b] of [[2,2],[8,6],[7,3]])for(const step of range(4)){
 const {find,run}=build('fence',[a,b],step)
 const n=2*(a+b),garden=find('garden'),walker=find('walker')
 const posts=range(n).map(j=>find('post-'+j)),rails=range(n).map(j=>find('rail-'+j))
 const rise=liftCheck(garden,b,'y',.093)
 const upper=posts.map(p=>p.children[2].position.y+half(p.children[2],'y'))
 for(const [i,r] of rails.entries()){
  const p=posts[i],q=posts[(i+1)%n]
  near(p.position.distanceTo(q.position),1)
  const axis=p.position.x===q.position.x?'z':'x'
  for(const bar of r.children){
   const span=box(bar),left=box(p.children[1]),right=box(q.children[1])
   near(span.min[axis],Math.min(left.max[axis],right.max[axis]))
   near(span.max[axis],Math.max(left.min[axis],right.min[axis]))
  }
 }
 const rows=range(b).map(i=>find('lawn-'+(i*a)))
 const bottom=rails[0].children[0].position.y-half(rails[0].children[0],'y')
 run(8*n,()=>{
  for(const [i,t] of rows.entries()){
   const dy=half(t,'y')
   rise(i,t.position.y-dy)
   assert(t.position.y+dy<bottom)
  }
  if(walker.visible)for(const [i,p] of posts.entries()){
   const gap=walker.position.y-half(walker.children[0],'y')-p.position.y-upper[i]*p.scale.y
   walkerGap=Math.min(walkerGap,gap)
   assert(gap>0)
  }
 })
}
for(const [a,b] of [[0,0],[0,9],[5,2],[9,9]])for(const step of range(4)){
 const {find,root,run}=build('decimal',[a,b],step)
 const board=find('hundred'),panel=root.children.find(o=>o.userData.assembly?.name==='数位面板')
 assert(box(board.children[0]).max.x<box(panel.children[0]).min.x)
 const plate=board.children[2]
 const lift=liftCheck(board,100,'z',plate.position.z+half(plate,'z'))
 const cells=range(100).map(i=>find('cell-'+i))
 assert.equal(cells.filter(o=>o.userData.state!=='blank').length,10*a+b)
 assert.equal(find('decimal-value').userData.value,'0.'+a+b)
 run(64,()=>{
  for(const [i,cell] of cells.entries()){
   const t=cell.children[0]
   lift(i,cell.position.z+t.position.z-half(t,'z'))
  }
 })
}
console.log({scenes,frames,amberGap,walkerGap})
