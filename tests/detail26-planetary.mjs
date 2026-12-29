import assert from 'node:assert/strict'
import {Box3,Matrix4,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {planetary} from '../src/machine-planetary.js'
import {assemblies} from '../src/bench-assembly.js'
import {BenchView} from '../src/bench-view.js'

const bounds=o=>new Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new Vector3())
const ray=new Raycaster(),ahead=new Vector3(0,0,1),back=ahead.clone().negate()
const near=(a,b)=>assert(Math.abs(a-b)<3e-7,`${a} ≠ ${b}`)
const hit=(object,p,d)=>{
 ray.set(p,d)
 const [first]=ray.intersectObject(object,true)
 assert(first,'missed '+object.name)
 return first.point
}
let seams=0,error=0,edge=0,frames=0
function mate(p,q){
 error=Math.max(error,p.distanceTo(q))
 near(p.distanceTo(q),0)
 seams++
}
function checkRear(get){
 const center=get('back support'),origin=world(center)
 const spokes=get('support spokes'),bearing=get('bearing housing')
 const outer=center.children.find(o=>o!==bearing&&!o.isInstancedMesh&&o.geometry?.type==='ExtrudeGeometry')
 for(let j=0;j<3;j++){
  const a=Math.PI/2+j*2*Math.PI/3
  const d=new Vector3(Math.cos(a),Math.sin(a),0),inward=d.clone().negate()
  const tangent=new Vector3(-d.y,d.x,0)
  for(const t of [-.084,-.023,.031,.09]){
   const at=(r,z)=>origin.clone().addScaledVector(d,r).addScaledVector(tangent,t).setZ(z)
   // Probe all four contact facets from opposite sides, then the flat
   // face against the annulus. A box test misses the curved interface.
   for(const z of [-.909,-.821,-.734]){
    mate(hit(spokes,at(.32,z),d),hit(bearing,at(.51,z),inward))
   }
   mate(hit(spokes,at(1.801,-.65),back),hit(outer,at(1.801,-.81),ahead))
  }
 }
 near(bounds(get('spoke ribs')).max.z,bounds(spokes).min.z)
 const panel=get('speed console'),foot=bounds(get('console foot')),post=bounds(get('console column'))
 const up=new Vector3(0,1,0),down=up.clone().negate()
 near(foot.min.y,hit(get('foundation'),world(get('console foot')),down).y)
 for(const sign of [-1,1]){
  const x=world(get('console column')).x+sign*.153,z=world(get('console column')).z
  near(hit(panel,new Vector3(x,post.min.y+.03,z),down).y,post.min.y)
  near(hit(panel,new Vector3(x,foot.max.y-.03,z),up).y,foot.max.y)
 }
 const shell=panel.children.find(o=>o.position.y===.082)
 const [bed,trim]=panel.children.find(o=>o.position.y===.136).children
 near(bounds(shell).max.z,bounds(bed).min.z)
 near(bounds(bed).max.z,bounds(trim).min.z)
 for(const light of panel.children.filter(o=>o.geometry?.type==='CylinderGeometry'))near(bounds(light).min.z,bounds(shell).max.z)
}
function view(k,index,aspect){
 const v=planetary.views[index],camera=new PerspectiveCamera(32,aspect,.04,240)
 BenchView.prototype.aim.call({...v,k,camera,fit:index===0?1:0,scale:1,focus:new Vector3(...v.focus)})
 const pv=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const local=new Matrix4(),m=new Matrix4(),p=new Vector3()
 let calls=0,triangles=0
 k.root.traverseVisible(o=>{
  if(!o.isMesh)return
  const g=o.geometry,position=g.attributes.position,count=o.isInstancedMesh?o.count:1
  calls++;triangles+=(g.index||position).count/3*count
  for(let j=0;j<count;j++){
   m.multiplyMatrices(pv,o.matrixWorld)
   if(o.isInstancedMesh){o.getMatrixAt(j,local);m.multiply(local)}
   for(let n=0;n<position.count;n++){
    p.fromBufferAttribute(position,n).applyMatrix4(m)
    edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
   }
  }
 })
 assert(calls<=88&&triangles<=93856)
 for(const [knob,control] of k.controls){
  const p=world(knob).project(camera)
  const target=BenchView.prototype.target.call({k,camera,ray,hit:BenchView.prototype.hit},(1+p.x)/2,(1-p.y)/2)
  assert.equal(target,control)
 }
}
const restore=geometryCanvas()
try{
 const inputs=[...planetary.presets.map(p=>p.values),[-120,60],[120,-60],[0,0]]
 for(const [n,values] of inputs.entries()){
  const k=makeKit(),model=planetary.build(k,values),get=name=>k.root.getObjectByName(name)
  try{
   for(let i=0;i<4;i++)for(const t of [0,.347,4.25,0]){
    model.setView(i);model.update(t);k.root.updateMatrixWorld(true)
    if(!n&&!i&&t===0&&!frames)checkRear(get)
    if(!n&&t===.347)for(const aspect of [.64,1.51,1.9])view(k,i,aspect)
    for(const {anchor} of k.labels){
     const p=world(anchor)
     // Each leader ends on the actual moving witness, not on the bed.
     near(hit(anchor.parent,p.clone().addScaledVector(ahead,.01),back).distanceTo(p),0)
    }
    const groups=assemblies(k.root)
    assert.equal(groups.length,i<2?12:11)
    assert(groups.every(g=>g.note?.length>18&&g.body.children.length&&g.diameter>0))
    assert.equal(groups.some(g=>g.name==='前行星架'),i<2)
    for(let j=0;j<3;j++){
     const planet=get('planet-'+j),unit=groups.find(g=>g.name===(j+1)+' 号行星轮')
     const meshes=planet.children.filter(o=>o.isMesh)
     assert.equal(unit.body.children.length,meshes.length)
     for(const o of meshes)assert(unit.body.children.some(c=>c.geometry===o.geometry&&c.matrix.equals(o.matrixWorld)))
     near(bounds(meshes[1]).min.z,bounds(meshes[0]).max.z)
    }
    for(const group of groups)group.body.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
    frames++
   }
  }finally{dispose(k.root)}
 }
}finally{restore()}
assert(edge<.97)
console.log('machine-planetary',{frames,seams,error,edge})
