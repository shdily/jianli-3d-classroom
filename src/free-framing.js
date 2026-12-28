// Fixed work volumes keep both sides of a comparison at the same scale,
// even if a weight is moved or one instrument is removed. The flat decks
// are wider than the parts projecting above them.
const compact=new Set(['p','h','u','collision','shadow'])
const medium=new Set(['m','rgb','float','pour','polar','fringe','pipes'])

export function benchFrame(key,pose){
 const corners=[]
 function bounds(x,bottom,top,z){
  for(const a of [-x,x])for(const b of [bottom,top])for(const c of [-z,z])corners.push([a,b,c])
 }
 if(compact.has(key)){
  bounds(4,-2.22,2.2,1)
  bounds(3.75,-1.8,1.65,1.9)
 }else if(medium.has(key)){
  bounds(4,-2.24,2.45,1.47)
  bounds(3.73,-2.17,2.2,1.9)
 }else{
  bounds(4.4,-2.71,2.68,1.05)
  bounds(4.25,-2.45,2.25,1.55)
 }
 if(key==='turntable')bounds(4.08,-2.1,2.74,2.73)
 if(key==='trigbench')bounds(4.18,-2.1,2.6,2)
 if(key==='cuboids'||key==='tileyard')bounds(4.25,-2,2,2.38)
 // Keep the authored view at reset. Ease in the safety margin over the
 // first small turn, using the direction so a full orbit returns exactly.
 const [yaw,pitch]=pose
 const dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch)
 function fitHeight(camera,distance,base){
  const m=camera.matrixWorldInverse.elements
  let slope=0
  for(const [x,y,z] of corners){
   const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14])
   const u=Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])/camera.aspect
   const v=Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])
   slope=Math.max(slope,Math.max(u,v)/depth)
  }
  const turn=Math.hypot(m[2]-dx,m[6]-dy,m[10]-dz)
  const mix=Math.min(1,turn/.28)
  return base+Math.max(0,2*distance*slope*1.025-base)*mix*(2-mix)
 }
 return {width:9.3,height:5.7,pose,airborne:true,fitHeight}
}
