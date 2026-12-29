import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as induction} from '../src/free/induction.js'
import {lab as transient} from '../src/free/transient.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const stats={crimpProbes:0,wireProbes:0,maxCrimpError:0,maxWireError:0,visible:0}
const point=o=>o.getWorldPosition(new T.Vector3())
const vertex=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
function run(lab,values,test){
 const model=lab.create(values),root=model.root
 try{
  const at=t=>{
   model.update(t)
   root.updateMatrixWorld(true)
  }
  at(0)
  test(root,at)
 }finally{dispose(root)}
}
// A front ray through the moving object must reach it before hitting the
// case, bezel or a control. Use the actual drawn copies of fixed parts.
function visible(root,target){
 const ray=new T.Raycaster(point(target).add(new T.Vector3(0,0,5)),new T.Vector3(0,0,-1))
 const hits=[]
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.isEnabled(0))return
  if(o.isInstancedMesh)T.InstancedMesh.prototype.raycast.call(o,ray,hits)
  else o.raycast(ray,hits)
 })
 const front=hits.sort((a,b)=>a.distance-b.distance)[0]
 assert(front&&(front.object===target||front.object.parent===target),target.name+' obscured')
 stats.visible++
}
function transformer(root,at){
 for(const name of ['原线圈','副线圈']){
  const coil=root.getObjectByName(name)
  const {tubularSegments:n,radialSegments:sides}=coil.geometry.parameters
  for(const end of [0,1]){
   const crimp=root.getObjectByName(name+(end?'下压套':'上压套'))
   const {points,segments}=crimp.geometry.parameters
   const rim=index=>Array.from({length:segments},(_,i)=>vertex(crimp,points.length*i+index))
   const face=rim(0),back=rim(points.length-2)
   for(let k=0;k<=3;k++)for(let i=0;i<sides;i++){
    const v=vertex(coil,(end?n-k:k)*(sides+1)+i)
    const error=Math.min(...face.map((p,j)=>v.distanceTo(p.clone().lerp(back[j],k/3))))
    stats.maxCrimpError=Math.max(stats.maxCrimpError,error)
    assert(error<1e-6,name+' bore mismatch '+error)
    stats.crimpProbes++
   }
  }
 }
 for(const t of [0,.125,.347,1.23,7.91,8,.125]){
  at(t)
  for(const name of ['原边电压点','副边电压点','磁通点'])visible(root,root.getObjectByName(name))
  root.children.filter(o=>o.visible&&o.name.endsWith('箭头')).forEach(o=>visible(root,o))
 }
}
function scope(root,at){
 for(const name of ['探头线','电阻引脚'])for(const wire of root.getObjectsByProperty('name',name)){
  const {path,tubularSegments:n,radialSegments:sides}=wire.geometry.parameters
  for(const end of [0,1]){
   const axis=path.getTangentAt(end).transformDirection(wire.matrixWorld).multiplyScalar(end?1:-1)
   const centre=wire.localToWorld(path.getPointAt(end))
   const ray=new T.Raycaster(centre.addScaledVector(axis,-.025),axis,0,.05)
   const contact=ray.intersectObject(root).find(h=>h.object!==wire)
   assert(contact,name+' missing socket')
   for(let i=0;i<sides;i++){
    const edge=vertex(wire,end*n*(sides+1)+i)
    ray.ray.origin.copy(edge).addScaledVector(axis,-.025)
    const [hit]=ray.intersectObject(contact.object,false)
    assert(hit,name+' partially unsupported')
    const error=Math.abs(hit.distance-.025)
    assert(error<1e-6,name+' end gap '+error)
    stats.maxWireError=Math.max(stats.maxWireError,error)
    stats.wireProbes++
   }
  }
 }
 const dot=root.getObjectByName('回放点')
 for(const t of [0,.6,2.5,4.9999,5,.6]){
  at(t)
  visible(root,dot)
 }
}
try{
 for(let turns=1;turns<=4;turns++)run(induction,[turns,5-turns,turns-1,2,turns%3,1],transformer)
 for(const preset of transient.presets)run(transient,preset.values,scope)
 console.log('induction / transient',stats)
}finally{delete globalThis.document}
