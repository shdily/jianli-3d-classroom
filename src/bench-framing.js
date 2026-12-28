import {Matrix4,Vector3} from 'three'

// Keep a fixed silhouette estimate per assembly. A moving dial, wave or
// piston should not move the camera when the observer stays still.
const visible=m=>m.visible&&m.opacity>0
function modelCorners(root,points=[],contour=false){
 const world=new Matrix4(),v=new Vector3()
 let length=contour?points.length:0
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
   if(contour&&g.type!=='BoxGeometry'){
    // Large curved faces leave the corners of their bounding boxes empty.
    // Sample their surface once so a tilted ring doesn't shrink to fit
    // an imaginary square. Keep the eight cheap corners for small parts.
    const {x,y,z}=b.getSize(v),limit=1.1/world.getMaxScaleOnAxis()
    if((x>limit)+(y>limit)+(z>limit)>=2){
     const attr=g.attributes.position,n=Math.min(attr.count,193)
     for(let i=0;i<n;i++){
      v.fromBufferAttribute(attr,Math.floor(i*attr.count/n)).applyMatrix4(world)
      points[length++]=v.x;points[length++]=v.y;points[length++]=v.z
     }
     continue
    }
   }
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
function fitCorners(points,fixed=false,fill=.965){
 let yaw,pitch,aspect,projection,result
 const center=new Vector3()
 return (view,tan)=>{
  const {camera,focus}=view
  const key=fixed?view.distance:tan
  if(view.yaw===yaw&&view.pitch===pitch&&aspect===camera.aspect&&projection===key&&center.equals(focus))return result
  center.copy(focus)
  yaw=view.yaw;pitch=view.pitch;aspect=camera.aspect;projection=key
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const invH=(fixed?2*view.distance:1/tan)/fill,invW=invH/aspect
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

export function lessonFrame(k,distance,time){
 // A folding wing or a moving counterweight can extend far beyond its
 // starting pose. Include the extremes once, restoring the requested
 // timestamp before drawing. Only the projected span changes on rotation.
 const points=[]
 const sample=t=>{
  k.ticks.forEach(fn=>fn(t));k.flush?.()
  modelCorners(k.root,points,true)
 }
 for(const t of k.frameTimes||[])if(t!==time)sample(t)
 sample(time)
 // A full revolution can be bounded analytically without replaying the
 // animation or keeping dozens of copies of all the static meshes.
 for(const [radius,y] of k.frameRings||[]){
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16
   points.push(radius*Math.cos(a),y,radius*Math.sin(a))
  }
 }
 const fit=fitCorners(points,true,.945)
 const view={camera:{},focus:new Vector3(),distance}
 return (yaw,pitch,aspect)=>{
  view.yaw=yaw;view.pitch=pitch;view.camera.aspect=aspect
  return fit(view)
 }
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
