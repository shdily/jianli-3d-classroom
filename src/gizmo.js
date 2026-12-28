import {Vector3, Quaternion} from 'three'
// Screen-space direction indicator driven by the real camera transform.
// These axes describe the workbench, independent of labels in each lesson.
export function makeGizmo(host,stage){
 if(!host)return ()=>{}
 const directions=[
  [[1,0,0],'X','#ed835c',Math.PI/2,0,'右视图'],[[-1,0,0],'','#ed835c',-Math.PI/2,0,'左视图'],
  [[0,1,0],'Y','#4bc8aa',0,Math.PI/2-.001,'俯视图'],[[0,-1,0],'','#4bc8aa',0,-Math.PI/2+.001,'仰视图'],
  [[0,0,1],'Z','#71a5ec',0,0,'正视图'],[[0,0,-1],'','#71a5ec',Math.PI,0,'后视图']
 ]
 const q=new Quaternion()
 const axes=directions.map(([normal,text,color,yaw,pitch,title])=>{
  const line=document.createElement('i'),circle=document.createElement('button')
  circle.title=title;circle.ariaLabel=title;circle.textContent=text
  for(const node of [circle,line])node.style.setProperty('--axis',color)
  circle.className=text?'positive':'negative';host.append(line,circle)
  circle.onclick=()=>{
   stage.change([yaw,pitch,stage.inspection?1:stage.k?.pose[2]??1]);stage.onUse()
  }
  return {n:new Vector3(...normal),v:new Vector3(),line,circle}
 })
 return camera=>{
  q.copy(camera.quaternion).invert()
  for(const {n,v,line,circle} of axes){
   v.copy(n).applyQuaternion(q)
   const dx=v.x*27,dy=-v.y*27
   circle.style.transform='translate(-50%,-50%) translate('+dx+'px,'+dy+'px)'
   line.style.transform='rotate('+Math.atan2(dy,dx)+'rad) scaleX('+Math.max(.03,Math.hypot(dx,dy))+')'
   line.style.opacity=v.z<-.15?.42:.95
   circle.style.zIndex=String(105+Math.round(v.z*100))
   circle.style.opacity=v.z<-.15?.75:1
  }
 }
}
