import {Vector3} from 'three'

// A label can follow a handle nested in a translated or rotating group.
// Project the live position onto the print in the board's own coordinates.
// Do not move the handle, its drag plane or its original front label.
export function boardLabelPoint(point,label,kit){
 const z=label.rearZ??kit.rearZ
 if(z===undefined)return point
 kit.root.worldToLocal(point)
 point.z=z
 if(label.rearY!==undefined)point.y=label.rearY
 return kit.root.localToWorld(point)
}

// Surface samples from the backs of the assemblies. Keep them local to the
// picked part, so animation and the spread slider move the label with it.
export const rearLabels={
 watch:[['表扣','折叠表扣',[0,0,-.187]],['后盖','后盖',[1.37,0,-.111]],['表链','表链链节',[0,0,.124],11],['表冠','表冠与柄轴',[.195,0,.042]]],
 piston:[['进气歧管','进气歧管',[.29,1.04,-1.785]],['缸体','缸体剖视件',[.141,-.654,-.889]],['油底壳','油底壳',[.289,-1.901,-.662]],['飞轮','飞轮盘与齿圈',[.149,-.461,.436]]],
 edrive:[['电机主壳','电机主壳',[-1.349,-.499,-1.219]],['端盖','电机端盖',[-2.889,-.312,-.418]],['半轴','半轴轴杆',[2.758,.013,-.105],2],['减速器','减速器后箱体',[.348,-1.055,1.04]]],
 submarine:[['耐压舱','耐压舱球壳',[.321,-.183,-1.002]],['推进导管','推进导管外筒',[.434,-.376,.529],2],['侧舱','侧舱包覆板',[.36,.036,.377]],['底部护板','底部设备护板',[-.015,-.035,-.023]]],
 turbofan:[['尾喷管','尾喷管',[2.933,-.267,-.792]],['核心机机匣','核心机机匣',[1.421,-.246,-.894]],['外涵道','外涵道',[-.227,-.609,-1.441]],['进气唇口','进气唇口',[-2.033,-.621,-1.625]]],
 station:[['太阳翼','太阳电池板',[.197,-.054,-.022],13],['辅助舱环','辅助舱环',[0,-1.757,-.223]],['居住环','旋转居住环',[0,1.757,-.223]]],
 drone:[['机身下壳','机身下壳',[.152,-.088,-1.108]],['防护环','旋翼防护外环',[.177,.148,-1.034],4],['机臂','机臂',[-1.24,-.033,-.882],3],['滑橇','着陆滑橇',[.013,-.054,-.041],2]]
}

// Only the near rim of the back cover stays clear of the bracelet.
export function facePoint(text,offset,yaw,node){
 if(text==='后盖')offset.x=Math.sin(yaw)<0?-1.37:1.37
 // Label the two rims, not a specific cabin. Counter-rotate the anchor so
 // a moving cabin never carries the marker behind the solar panels.
 if(text==='居住环'||text==='辅助舱环'){
  const radius=text==='居住环'?1.757:-1.757
  offset.set(radius*Math.sin(node.rotation.z),radius*Math.cos(node.rotation.z),-.223)
 }
 return offset
}

// Resolve the same numbered parts as the workbench. These labels are
// display-only and don't add nodes to the lesson's disassembly tree.
export function lessonBack(id,root){
 const rows=rearLabels[id]
 if(!rows)return []
 const groups=new Map(rows.map(([,name])=>[name,[]]))
 root.traverse(node=>{
  if(!node.userData.helper)groups.get(node.userData.part)?.push(node)
 })
 const result=[]
 // Leave room for the lesson controls. The fourth workbench marker can
 // also be behind the motor housing in the transmission lesson.
 for(const [text,name,point,order=1] of rows.slice(0,3)){
  const anchor=groups.get(name)[order-1]
  if(!anchor)continue
  let node=anchor
  while(node?.visible)node=node.parent
  if(!node)result.push({text,anchor,offset:new Vector3(...point),color:'#118f9e'})
 }
 // Close-ups with the covers removed should retain their lesson markings.
 return result.length>=2?result:[]
}
