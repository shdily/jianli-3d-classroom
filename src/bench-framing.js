import {Matrix4,Vector3} from 'three'

// Keep a fixed silhouette estimate per assembly. A moving dial, wave or
// piston should not move the camera when the observer stays still.
const visible=m=>m.visible&&m.opacity>0
function modelCorners(root,points=[]){
 const world=new Matrix4(),v=new Vector3()
 let length=0
 root.updateWorldMatrix(true,true)
 root.traverseVisible(o=>{
  if(!(o.isMesh||o.isLine||o.isPoints)||!o.layers.isEnabled(0))return
  if(Array.isArray(o.material)?!o.material.some(visible):!visible(o.material))return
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
    points[length++]=v.x;points[length++]=v.y;points[length++]=v.z
   }
  }
 })
 points.length=length
 return points
}

// The instrument viewer changes distance at a fixed field of view. The
// engineering viewer keeps distance fixed and varies the field of view.
function fitCorners(points,fixed=false){
 let yaw,pitch,aspect,projection,result
 const center=new Vector3()
 return (view,tan)=>{
  const {camera,focus}=view
  const key=fixed?view.distance:tan
  if(view.yaw===yaw&&view.pitch===pitch&&aspect===camera.aspect&&projection===key&&center.equals(focus))return result
  center.copy(focus)
  yaw=view.yaw;pitch=view.pitch;aspect=camera.aspect;projection=key
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const invH=(fixed?2*view.distance:1/tan)/.965,invW=invH/aspect
  result=0
  for(let i=0;i<points.length;i+=3){
   const x=points[i]-center.x,y=points[i+1]-center.y,z=points[i+2]-center.z
   const right=cy*x-sy*z,forward=sy*x+cy*z
   const up=cp*y-sp*forward,toward=cp*forward+sp*y
   // For this corner, both transverse extents must fit at depth d - toward.
   const span=Math.max(Math.abs(right)*invW,Math.abs(up)*invH)
   result=Math.max(result,fixed?span/(view.distance-toward):toward+span)
  }
  return result
 }
}

export function overviewBounds(root){
 return fitCorners(modelCorners(root))
}

export function assemblyFrame(view){
 const points=[]
 let root,mode,amount,fit
 return spread=>{
  if(view.focus.lengthSq()||!view.k.root.visible)return 0
  if(root!==view.k.root||mode!==view.mode||amount!==spread){
   root=view.k.root;mode=view.mode;amount=spread
   fit=fitCorners(modelCorners(root,points),true)
  }
  return fit(view)
 }
}
