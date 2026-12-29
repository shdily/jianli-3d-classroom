import * as T from 'three'

// The centre of a ring or a pair of uprights is empty. On the first
// magnification choose a real point near the centre in part coordinates.
// Reuse it through rotation instead of jumping between opposite sides.
export function surfaceAnchor(objects,parentMatrix,origin=new T.Vector3()){
 const frame=new T.Matrix4(),matrix=new T.Matrix4()
 const triangle=new T.Triangle(),point=new T.Vector3(),anchor=origin.clone()
 const solid=objects.some(o=>o.isMesh)
 const segment=new T.Line3()
 let best=Infinity
 for(const mesh of objects){
  // A guide line through a ring is not part of its rim. A standalone
  // wave or field, however, needs an actual sample to follow.
  if(solid&&!mesh.isMesh)continue
  const {index,attributes,drawRange,groups}=mesh.geometry
  const p=attributes.position,end=Math.min(index?.count??p.count,drawRange.start+drawRange.count)
  if(parentMatrix)frame.multiplyMatrices(parentMatrix,mesh.matrix)
  else frame.copy(mesh.matrixWorld)
  const vertex=(v,j)=>v.fromBufferAttribute(p,index?index.getX(j):j).applyMatrix4(matrix)
  const ranges=Array.isArray(mesh.material)?groups.filter(g=>{
   const m=mesh.material[g.materialIndex]
   return m?.visible&&m.opacity>0
  }):[drawRange]
  for(let n=0;n<(mesh.isInstancedMesh?mesh.count:1);n++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(n,matrix);matrix.premultiply(frame)}
   else matrix.copy(frame)
   for(const range of ranges){
    const stop=Math.min(end,range.start+range.count)
    const stride=mesh.isMesh?3:mesh.isLineSegments?2:1
    for(let j=Math.max(drawRange.start,range.start);j+stride<=stop;j+=stride){
     if(mesh.isMesh){
      vertex(triangle.a,j);vertex(triangle.b,j+1);vertex(triangle.c,j+2)
      if(!triangle.getArea())continue
      triangle.closestPointToPoint(origin,point)
     }else if(mesh.isLine&&j+1<stop){
      vertex(segment.start,j);vertex(segment.end,j+1)
      segment.closestPointToPoint(origin,true,point)
     }else vertex(point,j)
     const d=point.distanceToSquared(origin)
     if(d<best){best=d;anchor.copy(point)}
     if(!best)return anchor
    }
   }
  }
 }
 return anchor
}
