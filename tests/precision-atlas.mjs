import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlas,keyLocation} from '../src/element-atlas.js'
import {elements} from '../src/element-data.js'

// Keep all printed surfaces in the same positions and draw calls as in class.
const previous=globalThis.document
const context=new Proxy({},{get:()=>()=>{}})
globalThis.document={createElement:()=>({getContext:()=>context})}
const near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} != ${b}`)
const bounds=o=>new T.Box3().setFromObject(o,true)
function instance(mesh,i=0){
 const m=new T.Matrix4()
 mesh.getMatrixAt(i,m)
 const geo=mesh.geometry
 if(!geo.boundingBox)geo.computeBoundingBox()
 return geo.boundingBox.clone().applyMatrix4(m.premultiply(mesh.matrixWorld))
}
function radial(mesh){
 const attr=mesh.geometry.attributes.position
 let outer=0,inner=Infinity
 for(let i=0;i<attr.count;i++){
  const r=Math.hypot(attr.getX(i),attr.getY(i))
  outer=Math.max(outer,r);inner=Math.min(inner,r)
 }
 return {outer,inner:inner*Math.cos(Math.PI/mesh.geometry.parameters.segments)}
}
let layouts=0,stacks=0,poses=0,minLight=Infinity,minKey=Infinity
function inspect(z,mode){
 const kit=makeKit(),model=atlas.build(kit,[z,mode]),root=kit.root
 const get=name=>root.getObjectByName(name)
 const caps=get('element caps'),socket=get('element sockets'),riser=get('element risers')
 const legends=get('element inscriptions').geometry.attributes.position
 const pulse=get('selection corners'),ticks=get('dial gradations'),lights=get('dial lights')
 const rim=get('rotor rim'),gold=get('element gilding')
 const keyNodes=[...kit.controls.keys()].filter(o=>o.name==='element-key')
 model.update(0);root.updateMatrixWorld(true)
 // The gap between period seven and the first detached row exposes
 // the front plate to a normal ray without any overlays.
 const ray=new T.Raycaster(new T.Vector3(0,-1.31,2),new T.Vector3(0,0,-1))
 const face=ray.intersectObject(root,true)[0].point.z
 near(face,.0585)
 assert.equal(keyNodes.length,118)
 assert.equal(keyNodes.filter(k=>k.userData.active).length,atlas.measure([z,mode])[3].value)
 const neighbours=[]
 for(const [i,element] of elements.entries()){
  const [x,y]=keyLocation(element)
  const seat=instance(socket,i),stem=instance(riser,i),cap=instance(caps,i)
  const mark=instance(get('index glints'),i)
  near(seat.min.z,face);near(stem.min.z,seat.max.z)
  near((cap.min.x+cap.max.x)/2,x);near((cap.min.y+cap.max.y)/2,y)
  near(mark.min.z,cap.max.z)
  assert.ok(mark.max.z<legends.getZ(4*i))
  near(legends.getZ(4*i)-cap.max.z,.006)
  assert.equal(kit.controls.get(keyNodes[i]).value,element.z)
  if(i===z-1){
   const rim=instance(gold)
   near(rim.min.z,stem.max.z);near(rim.max.z,cap.min.z)
   assert.ok(rim.min.x<cap.min.x&&rim.max.x>cap.max.x)
   near(cap.max.z,.494)
   ray.set(new T.Vector3(x,y,2),new T.Vector3(0,0,-1))
   const top=ray.intersectObject(caps)[0]
   assert.equal(top.instanceId,i)
   near(top.point.z,cap.max.z)
  }else{
   near(cap.min.z,stem.max.z)
   near(cap.max.z,keyNodes[i].userData.active?.356:.266)
   neighbours.push(seat)
  }
  stacks++
 }
 const indicator=bounds(get('atomic number cursor'))
 near((indicator.min.x+indicator.max.x)/2,-4.78+(z-1)*9.56/117)
 const reference=get('reference marks')
 const notch=instance(reference,reference.count-119+z-1)
 near(indicator.min.z,notch.max.z)
 const a=instance(rim),b=instance(rim,1),c=instance(rim,2)
 near(a.max.z,b.min.z);near(b.max.z,c.min.z)
 const carrier=get('graduation carrier'),halo=get('light carrier')
 const inner=radial(halo),outer=radial(carrier)
 assert.ok(inner.inner>(c.max.x-c.min.x)/2)
 assert.ok(inner.outer<outer.inner)
 assert.ok(outer.outer<radial(get('dial bezel')).inner)
 near(bounds(carrier).max.z,instance(ticks).min.z)
 const start=[]
 for(const t of [0,.19,Math.PI/6.2,1.93,9.3,32,.19,0]){
  model.update(t);root.updateMatrixWorld(true)
  near(ticks.parent.rotation.z,.063*t);near(lights.parent.rotation.z,-.68*t)
  const focus=bounds(pulse)
  assert.ok(focus.min.z>legends.getZ((z-1)*4))
  for(const n of neighbours){
   const dx=Math.max(0,n.min.x-focus.max.x,focus.min.x-n.max.x)
   const dy=Math.max(0,n.min.y-focus.max.y,focus.min.y-n.max.y)
   minKey=Math.min(minKey,Math.hypot(dx,dy))
  }
  const lamps=bounds(lights)
  minLight=Math.min(minLight,lamps.min.z-bounds(ticks).max.z)
  assert.ok(lamps.min.z>bounds(get('selected symbol')).max.z)
  const state=[...pulse.matrixWorld.elements,...ticks.matrixWorld.elements,...lights.matrixWorld.elements]
  if(!start.length)start.push(...state)
  else if(!t)assert.deepEqual(state,start)
  poses++
 }
 root.traverse(o=>{
  if(!o.isMesh||!o.material.visible)return
  let node=o
  while(node&&!node.userData.assembly)node=node.parent
  assert.ok(node?.userData.assembly.note,o.name)
 })
 layouts++;dispose(root)
}
try{
 for(const z of [1,2,17,18,19,29,56,57,71,72,89,103,104,118])
  for(const mode of [0,1,2])inspect(z,mode)
 assert.ok(minKey>.007&&minLight>.007)
 console.log({layouts,stacks,poses,minKey,minLight})
}finally{
 if(previous)globalThis.document=previous
 else delete globalThis.document
}
