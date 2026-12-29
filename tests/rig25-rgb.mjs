import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {lab as rgb} from '../src/free/rgb.js'
import {lab as polar} from '../src/free/polar.js'
import {dispose} from '../src/primitives.js'

const box=o=>new Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const p=new Vector3(),q=new Vector3()
let parts=0,joins=0,frames=0,aperture=Infinity
function model(lab,values,check){
 const {root,update}=lab.create(values)
 try{
  const sample=t=>{update(t);root.updateMatrixWorld(true);frames++}
  sample(0)
  check(root,sample,name=>root.getObjectByName(name))
 }finally{dispose(root)}
}

for(const width of [0,1,2,3])model(rgb,[3,2,1,1,1,1,width,2],(root,sample,get)=>{
 const card=get('遮光片夹座')
 const [base,pad,...jaws]=card.children
 const top=box(pad)
 near(box(base).max.y,top.min.y)
 for(const jaw of jaws.slice(0,2)){
  const attr=jaw.geometry.attributes.position
  // Check the whole bottom of the jaws, including the corners which
  // formerly overhung the flat on the rounded brass pad.
  for(let i=0;i<attr.count;i++){
   p.fromBufferAttribute(attr,i).applyMatrix4(jaw.matrixWorld)
   if(Math.abs(p.y-top.max.y)>1e-6)continue
   const ray=new Raycaster(p.clone().setY(p.y+.1),new Vector3(0,-1,0))
   ray.layers.enable(1)
   const [hit]=ray.intersectObject(pad)
   assert(hit)
   near(hit.point.y,p.y)
   joins++
  }
 }
 // Compare logical pick meshes with the submitted batches in world
 // space. In particular the console root has a non-unit uniform scale.
 const batches=new Map(),original=[]
 root.traverse(o=>{
  if(o.userData.helper)batches.set(o.material,{mesh:o,start:0})
  if(o.userData.batchSource)original.push(o)
 })
 for(const o of original){
  const bucket=batches.get(o.material)
  const a=o.geometry.attributes.position,b=bucket.mesh.geometry.attributes.position
  for(const i of [0,Math.floor(a.count/2),a.count-1]){
   p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
   q.fromBufferAttribute(b,bucket.start+i).applyMatrix4(bucket.mesh.matrixWorld)
   near(p.distanceTo(q),0)
  }
  bucket.start+=a.count
  assert(o.layers.isEnabled(1)&&!o.layers.isEnabled(0))
  parts++
 }
 for(const {mesh,start} of batches.values())assert.equal(start,mesh.geometry.attributes.position.count)
 for(const color of ['红','绿','蓝']){
  const guide=get(color+'光路')
  const fan=guide.children.filter(o=>o.userData.batchSource)
  assert.equal(fan.length,8)
  const beam=guide.children.find(o=>o.userData.helper)
  assert(beam.material.transparent&&beam.layers.isEnabled(0))
  const end=box(beam)
  assert(end.min.z>box(get('幕面')).max.z&&end.min.y>box(jaws[0]).max.y)
 }
})
assert(joins>=32&&parts>150)

for(const values of [[1,1,0,2,4,1,8],[4,3,15,1,2,2,6],[0,0,0,0,0,0,0]])model(polar,values,(root,sample,get)=>{
 const lamp=get('光源'),barrel=get('准直筒'),beam=get('光束0').children[1]
 const emitter=get('出光面'),r=emitter.geometry.parameters
 near(box(emitter).max.x,box(beam).min.x)
 aperture=Math.min(aperture,r.radiusTop*Math.cos(Math.PI/r.radialSegments)-beam.geometry.parameters.radiusTop)
 // The two cheeks beneath the switch follow the chords of the barrel.
 for(const x of [-.07,.042,.154])for(const y of [-.055,-.02,.02,.055]){
  const probe=z=>lamp.localToWorld(new Vector3(x,y,z))
  const lower=new Raycaster(probe(.445),new Vector3(0,0,-1)).intersectObject(barrel)[0]
  const upper=new Raycaster(probe(.42),new Vector3(0,0,1)).intersectObject(lamp)[0]
  assert(lower&&upper)
  near(lower.point.z,upper.point.z)
 }
 for(let i=1;i<=3;i++){
  const mount=get('镜座'+i),housing=mount.children.find(o=>o.geometry?.type==='LatheGeometry')
  if(!values[2*i-1])continue
  const local=mount.matrixWorld.clone().invert(),mat=new Matrix4()
  const face=box(housing).max.x-mount.getWorldPosition(p).x
  for(const radius of [.563,.668]){
   const closest=[Infinity,Infinity]
   for(const mesh of mount.children.filter(o=>o.geometry?.type==='BufferGeometry')){
    const attr=mesh.geometry.attributes.position
    mat.multiplyMatrices(local,mesh.matrixWorld)
    for(let j=0;j<attr.count;j++){
     p.fromBufferAttribute(attr,j).applyMatrix4(mat)
     if(Math.abs(Math.hypot(p.y,p.z)-radius)>1e-6)continue
     const side=Number(p.x>0)
     closest[side]=Math.min(closest[side],Math.abs(p.x))
    }
   }
   for(const edge of closest)near(edge,face)
  }
 }
 for(const t of [0,.3,Math.PI/5.2,1.93,3.6,0]){
  sample(t)
  for(let i=0;i<4;i++){
   const dot=get('电场端点'+i)
   if(!dot)continue
   const line=dot.parent.children.find(o=>o.geometry?.type==='BoxGeometry')
   near(box(dot).min.z,box(line).max.z)
   const tip=line.localToWorld(p.set(.5,0,0)),centre=dot.getWorldPosition(q)
   near(tip.x,centre.x)
   near(tip.y,centre.y)
  }
 }
})
assert(aperture>.001)
console.log('RGB and polar contact checks',{frames,parts,joins,aperture})
