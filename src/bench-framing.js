import {Matrix4,Vector3} from 'three'

// Keep a fixed silhouette estimate per assembly. A moving dial, wave or
// piston should not move the camera when the observer stays still.
export function overviewBounds(root){
 const points=[],world=new Matrix4(),v=new Vector3()
 root.updateWorldMatrix(true,true)
 root.traverseVisible(o=>{
  if(!(o.isMesh||o.isLine||o.isPoints)||!o.layers.isEnabled(0))return
  if(![o.material].flat().some(m=>m.visible&&m.opacity>0))return
  const g=o.geometry
  if(!g.drawRange.count)return
  if(!g.boundingBox)g.computeBoundingBox()
  const b=g.boundingBox
  if(b.isEmpty())return
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh){
    o.getMatrixAt(j,world)
    world.premultiply(o.matrixWorld)
   }else world.copy(o.matrixWorld)
   for(let i=0;i<8;i++){
    v.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(world)
    points.push(v.x,v.y,v.z)
   }
  }
 })
 let yaw,pitch,aspect,fov,distance
 const center=new Vector3()
 return (view,tan)=>{
  const {camera,focus}=view
  if(view.yaw===yaw&&view.pitch===pitch&&aspect===camera.aspect&&fov===camera.fov&&center.equals(focus))return distance
  center.copy(focus)
  yaw=view.yaw;pitch=view.pitch;aspect=camera.aspect;fov=camera.fov
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const invH=1/(tan*.965),invW=invH/aspect
  distance=0
  for(let i=0;i<points.length;i+=3){
   const x=points[i]-center.x,y=points[i+1]-center.y,z=points[i+2]-center.z
   const right=cy*x-sy*z,forward=sy*x+cy*z
   const up=cp*y-sp*forward,toward=cp*forward+sp*y
   // For this corner, both transverse extents must fit at depth d - toward.
   distance=Math.max(distance,toward+Math.max(Math.abs(right)*invW,Math.abs(up)*invH))
  }
  return distance
 }
}
