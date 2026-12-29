// node tests/rig25-fractionbar.mjs
import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {lab as bars} from '../src/free/fractionbar.js'
import {lab as balance} from '../src/free/primary.js'
import {dispose} from '../src/primitives.js'

const previous=globalThis.document
globalThis.document={createElement(){
 const words=[]
 return {words,getContext:()=>({fillText:(text,x,y,w)=>words.push({text,x,y,w})})}
}}
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new Vector3())
const stats={frames:0,instances:0,picks:0,rollerError:0,printGap:Infinity,fractionbar:0,p:0}

// A rendered copy must have exactly one matching named or pickable source,
// even during a staggered drop, a rewind or a rotation of the whole beam.
function batches(root,id){
 const originals=new Map(),drawn=[],m=new Matrix4()
 let calls=0
 const key=o=>o.geometry.uuid+o.material.uuid
 root.traverseVisible(o=>{
  if(o.userData.batchSource){
   assert(o.layers.isEnabled(1)&&!o.layers.isEnabled(0))
   if(!originals.has(key(o)))originals.set(key(o),[])
   originals.get(key(o)).push(o.matrixWorld)
  }
  if(!o.isMesh||!o.layers.isEnabled(0)||!o.material.visible)return
  calls++
  if(o.isInstancedMesh)drawn.push(o)
 })
 for(const o of drawn){
  const list=originals.get(key(o))
  if(!list)continue // The four bearing cheeks have no separate picking meshes.
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)
   const j=list.findIndex(source=>m.elements.every((v,k)=>Math.abs(v-source.elements[k])<1e-6))
   assert(j>=0,'misplaced or duplicate instance in '+id)
   list.splice(j,1);stats.instances++
  }
 }
 for(const list of originals.values())assert.equal(list.length,0,'missing instance')
 stats[id]=Math.max(stats[id],calls)
}
function picked(root,p,key,side=1){
 for(const studio of [false,true]){
  const ray=new Raycaster(p.clone().setZ(4*side),new Vector3(0,0,-side))
  if(studio)ray.layers.enable(1)
  let node=ray.intersectObject(root)[0]?.object
  while(node&&node.userData.slot===undefined)node=node.parent
  assert(node===key,'expected '+key.name+', hit '+node?.name)
  stats.picks++
 }
}
function legends(root){
 let printed=0
 root.traverse(o=>{
  const image=o.material?.map?.image
  if(!image||image.words.length<5)return
  const color=o.parent.name[0]
  const {width,height}=o.geometry.parameters
  for(const [i,{text,x,y,w}] of image.words.entries()){
   const name=image.words.length===7?color+'数量'+i:
    text.startsWith('1/')?color+'分母'+(i+2):bars.slots[i].name
   const key=root.getObjectByName(name)
   const center=o.localToWorld(new Vector3(width*(x/image.width-.5),height*(.5-y/image.height),0))
   near(center.x,pos(key).x)
   assert(center.z>box(key).max.z)
   assert(w*width/image.width<box(key).max.x-box(key).min.x)
   picked(root,center,key);printed++
  }
 })
 assert.equal(printed,29)
}
function contact(root,final){
 const beam=root.getObjectByName('seesaw'),board=root.getObjectByName('board')
 const floor=boxLocal(board).min.y
 for(const s of [-1,1]){
  const roller=root.getObjectByName('stop-'+s)
  const m=beam.matrixWorld.clone().invert().multiply(roller.matrixWorld)
  const p=roller.geometry.attributes.position,v=new Vector3()
  let gap=Infinity
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m)
   gap=Math.min(gap,floor-v.y)
  }
  assert(gap>=-1e-6)
  if(final&&Math.sign(beam.rotation.z)===-s){
   near(gap,0);stats.rollerError=Math.max(stats.rollerError,Math.abs(gap))
  }
  if(final)for(const end of [-1,1]){
   const probe=dx=>{
    const p=pos(roller);p.x+=dx;p.z=end
    const ray=new Raycaster(p,new Vector3(0,0,-end))
    return end*ray.intersectObject(root.getObjectByName('stand'))[0].point.z
   }
   // The annular lip surrounds the screw. Probe through the free gap
   // alongside its washer to verify the real socket floor on both sides.
   near(probe(.101),.474)
   near(probe(.079),.4381)
   near(probe(0),.4515)
  }
  if(final)for(let i=0;i<6;i++){
   const key=root.getObjectByName('slot-'+i)
   picked(root,pos(key),key,s)
  }
 }
}
function boxLocal(o){
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 return o.geometry.boundingBox
}
try{
 for(const [id,lab,cases] of [
  ['fractionbar',bars,[[3,6,4,6,1],[0,6,0,6,1],[4,6,3,6,0],[1,0,3,5,0]]],
  ['p',balance,[[3,3,3,3,3,3],[5,5,5,0,0,0],[0,0,0,5,5,5],[1,2,3,4,5,0]]]
 ])for(const v of [...lab.presets.map(p=>p.values),...cases]){
  const {root,duration,update}=lab.create(v)
  try{
   for(const t of [0,.048,.127,.19,.2,.42,.61,.71,.78,.87,.925,1,.12,0]){
    update(t*duration);root.updateMatrixWorld(true)
    batches(root,id);stats.frames++
    if(lab===balance)contact(root,t===1)
    else if(t===1){
     legends(root)
     for(const color of ['橙','蓝'])for(const piece of root.getObjectByName(color+'条')?.children??[]){
      const [,,,rib,print]=piece.children
      stats.printGap=Math.min(stats.printGap,box(print).min.z-box(rib).max.z)
     }
    }
   }
  }finally{dispose(root)}
 }
 assert(stats.fractionbar<=82&&stats.p<=52&&stats.printGap>.001)
 console.log('fractionbar p',stats)
}finally{globalThis.document=previous}
