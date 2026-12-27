// The logical tree remains the authority for transforms, picking and the
// parts ledger. Layer 1 is hit-tested, while the camera sees the copies on
// layer 0. One draw per shared geometry / material, across animated joints.
import * as T from 'three'
export function batchRigidParts(k,root){
 const groups=new Map()
 root.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(o.material)||o.material.transparent)return
  const id=o.geometry.uuid+'@'+o.material.uuid
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push(o)
 })
 const rows=[]
 for(const sources of groups.values()){
  if(sources.length<2)continue
  const first=sources[0],batch=new T.InstancedMesh(first.geometry,first.material,sources.length)
  batch.name='画面合批';batch.userData.helper=true;batch.frustumCulled=false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.raycast=()=>{}
  k.root.add(batch)
  for(const o of sources){o.layers.set(1);o.userData.batchSource=true}
  rows.push({sources,batch})
 }
 const inv=new T.Matrix4(),mat=new T.Matrix4()
 function shown(o){
  for(;o&&o!==k.root;o=o.parent)if(!o.visible)return false
  return !!o
 }
 k.flush=()=>{
  if(!k.root.visible)return
  k.root.updateWorldMatrix(true,true)
  inv.copy(k.root.matrixWorld).invert()
  for(const {sources,batch} of rows){
   let count=0
   for(const o of sources)if(shown(o))batch.setMatrixAt(count++,mat.multiplyMatrices(inv,o.matrixWorld))
   batch.count=count;batch.visible=count>0;batch.instanceMatrix.needsUpdate=true
  }
 }
 k.flush()
}
