// node tests/fit23-life.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {lifeModels} from '../src/life-models.js'

function build(id,value){
 const k=makeKit()
 k.glow=(pos,color,size,parent)=>k.group(pos,parent)
 lifeModels[id](k,[value],3)
 return k
}
function frame(k,t){
 k.ticks.forEach(fn=>fn(t))
 k.root.updateMatrixWorld(true)
}
function matrix(mesh,i){
 const m=new T.Matrix4()
 if(mesh.isInstancedMesh)mesh.getMatrixAt(i,m)
 return m.premultiply(mesh.matrixWorld)
}
// Return the actual edge vertices. Three's tube starts at row zero,
// while a cylinder's top row is its distal end.
function rim(mesh,end){
 const {attributes,parameters}=mesh.geometry
 const n=parameters.radialSegments+1
 const start=mesh.geometry.type==='TubeGeometry'?(end?attributes.position.count-n:0):(end?0:n)
 return Array.from({length:n-1},(_,i)=>new T.Vector3()
  .fromBufferAttribute(attributes.position,start+i).applyMatrix4(mesh.matrixWorld))
}
const depth={},ratios={}
// Each receiving mesh is convex. Check all rim vertices against every
// real facet, including low-poly instances at the ends of fine fibres.
function seated(key,tube,end,seat,instance=0){
 const points=rim(tube,end),m=matrix(seat,instance),inv=m.clone().invert()
 const {index,attributes:{position}}=seat.geometry
 const verts=Array.from({length:position.count},(_,i)=>new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(m))
 let min=Infinity
 const plane=new T.Plane()
 for(let i=0;i<index.count;i+=3){
  plane.setFromCoplanarPoints(verts[index.getX(i)],verts[index.getX(i+1)],verts[index.getX(i+2)])
  for(const p of points)min=Math.min(min,-plane.distanceToPoint(p))
 }
 assert(min>1e-4,key+' exposed rim, depth '+min)
 depth[key]=Math.min(depth[key]??Infinity,min)
 if(seat.geometry.type==='SphereGeometry'){
  const radius=seat.geometry.parameters.radius
  ratios[key]=Math.max(ratios[key]??0,...points.map(p=>p.applyMatrix4(inv).length()/radius))
 }
}

const ear=build('ear',4)
const [,,chain,cochlea,nerve]=ear.controls.keys()
const [handle,tip,head,incus,,,,knuckle,lower,upper,plate]=chain.children[0].children
const [,,chamber,connector,coil,edge,caps]=cochlea.children
for(const phase of [0,1/24,3/24]){
 frame(ear,phase)
 seated('handle',handle,false,tip)
 seated('incus',incus,false,head)
 seated('knuckle',incus,true,knuckle)
 for(const arm of [lower,upper]){
  seated('fork',arm,false,knuckle)
  seated('footplate',arm,true,plate)
 }
}
seated('chamber',connector,false,chamber)
seated('inlet',connector,true,caps)
for(const mesh of [coil,edge]){
 seated('spiralBase',mesh,false,caps)
 seated('spiralTip',mesh,true,caps,1)
}
const [stem,bundle,...strands]=nerve.children
const tips=strands.pop()
assert.equal(strands.length,5)
seated('nerveRoot',stem,true,bundle)
for(const [i,fibre] of strands.entries()){
 seated('nerveRoot',fibre,false,bundle)
 seated('nerveTip',fibre,true,tips,i)
}
dispose(ear.root)

for(let angle=0;angle<=120;angle+=5){
 const k=build('elbow',angle)
 frame(k,.5)
 const arm=k.root.getObjectByName('forearm')
 const [hook,shaft,,ends]=arm.children
 const flexor=arm.parent.children.find(o=>o.userData.assembly?.name==='肱二头肌')
 const [,,tendon,bend,pull]=flexor.children
 seated('ulna',hook,true,ends,1)
 seated('ulna',shaft,false,ends,1)
 seated('bend',tendon,true,bend)
 seated('bend',pull,false,bend)
 seated('radialInsertion',pull,true,ends,3)
 dispose(k.root)
}
console.log('life rim fit',{depth,ratios})
