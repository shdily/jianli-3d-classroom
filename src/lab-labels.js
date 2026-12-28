import * as T from 'three'
import {handLabel,layoutLabels,obstacles} from './label-layout.js'
import {bounds} from './parts.js'
import {visibleLineage} from './museum.js'
import {$,esc} from './ui.js'
// Keep the text near its moving part, in the same CSS coordinate frame as the SVG.
const accents=['#fc6d2f','#118f9e','#3676e7','#a368da','#cc4b6d','#2582a5']
const groups={
 edrive:['高压接线座','定子绕组','从动大齿轮','驱动半轴','永磁转子'],
 drone:['防护环','旋翼与桨毂','着陆架','科考相机','机臂与机身'],
 submarine:['顶部舱口','观察窗','机械臂','双推进器','观测相机'],
 station:['接驳飞船','旋转居住环','太阳翼','中央轴舱'],
 turbofan:['风扇','轴流压气机','环形燃烧室','双转子涡轮','尾喷管']
}
// Local surface points on representative parts. The centre of a wheel
// or a pair of solar arrays can lie in empty space or on another assembly.
const targets={
 高压接线座:['接线座上盖',1,[-1.451,1.773,-.376]],定子绕组:['定子绕组',1,[-1.635,.966,.139]],
 从动大齿轮:['从动大齿轮',1,[1.049,-1.009,.533]],驱动半轴:['半轴轴杆',2,[2.469,-.006,.106]],
 防护环:['旋翼防护外环',1,[-.826,.219,-.542]],旋翼与桨毂:['桨毂端盖',2,[0,.05,0]],
 科考相机:['镜头光学件',1,[-.03,.043,.09]],机臂与机身:['整流上盖',1,[-.117,.52,.301]],
 观测相机:['相机镜窗',2,[-.025,.009,.078]],双推进器:['桨毂整流帽',1,[0,0,.97]],观察窗:['主观察窗透明件',1,[0,0,.176]],
 旋转居住环:['旋转居住环',1,[0,1.757,.232]],太阳翼:['太阳电池板',2,[0,0,.015]],中央轴舱:['中央轴舱',1,[-.258,.038,-.605]],
 环形燃烧室:['环形燃烧室',1,[.352,.331,.366]],尾喷管:['尾喷管',1,[2.647,.793,-.334]]
}
const casing={
 进气唇口:['进气唇口',1,[-2.827,.471,1.622]],风扇:null,外涵道:['外涵道',1,[-.442,-.962,1.267]],
 核心机机匣:['核心机机匣',1,[1.961,.329,.896]],尾喷管:['尾喷管',1,[2.995,-.029,.821]]
}
// A dial occludes the movement even though both are in the scene graph.
// Anchor each hand away from the shared pivot in its rotating local frame.
const watchLabels={
 shell:[['表链','表链链节',[0,0,.11],3],['分针','分针',[0,1.11,.026]],['时针','时针',[0,.76,.026]],['秒针','秒针',[0,1.38,.012]],['表冠','表冠与柄轴',[0,0,.16]]],
 cut:[['发条盒','发条盒轮'],['摆轮','摆轮'],['跨轮','跨轮'],['走时轮','走时传动轮'],['擒纵轮','擒纵轮']],
 flow:[['分轮','分轮与管轴'],['跨轮','跨轮'],['时轮','时轮与套管'],['跨轮齿轴','跨轮齿轴']]
}
// Surface samples from the backs of the assemblies. Keep them local to the
// picked part, so animation and the spread slider move the label with it.
const rearLabels={
 watch:[['表扣','折叠表扣',[0,0,-.187]],['后盖','后盖',[1.37,0,-.111]],['表链','表链链节',[0,0,.124],11],['表冠','表冠与柄轴',[.195,0,.042]]],
 piston:[['进气歧管','进气歧管',[.29,1.04,-1.785]],['缸体','缸体剖视件',[.141,-.654,-.889]],['油底壳','油底壳',[.289,-1.901,-.662]],['飞轮','飞轮盘与齿圈',[.149,-.461,.436]]],
 edrive:[['电机主壳','电机主壳',[-1.349,-.499,-1.219]],['端盖','电机端盖',[-2.889,-.312,-.418]],['半轴','半轴轴杆',[2.758,.013,-.105],2],['减速器','减速器后箱体',[.348,-1.055,1.04]]],
 submarine:[['耐压舱','耐压舱球壳',[.321,-.183,-1.002]],['推进导管','推进导管外筒',[.434,-.376,.529],2],['侧舱','侧舱包覆板',[.36,.036,.377]],['底部护板','底部设备护板',[-.015,-.035,-.023]]],
 turbofan:[['尾喷管','尾喷管',[2.933,-.267,-.792]],['核心机机匣','核心机机匣',[1.421,-.246,-.894]],['外涵道','外涵道',[-.227,-.609,-1.441]],['进气唇口','进气唇口',[-2.033,-.621,-1.625]]],
 station:[['太阳翼','太阳电池板',[.197,-.054,-.022],13],['辅助舱环','辅助舱环',[.141,-.518,-.223]],['居住环','旋转居住环',[.52,-1.133,-.134]]],
 drone:[['机身下壳','机身下壳',[.152,-.088,-1.108]],['防护环','旋翼防护外环',[.177,.148,-1.034],4],['机臂','机臂',[-1.24,-.033,-.882],3],['滑橇','着陆滑橇',[.013,-.054,-.041],2]]
}
function cylinderLabels(t,c,n){
 const {drive,head,power,h}=c
 const rows=[],slot=drive.cycles[n-1]
 const tag=(label,pattern,side,node,point)=>rows.push({label,pattern,side,node,point})
 if(t===1){
  tag('活塞环',n+' 号缸第一道气环',-1,slot.piston,[0,.205,.394])
  tag('连杆',n+' 号缸连杆',1,slot.rod,[0,.465,.065])
  tag('活塞销',n+' 号缸活塞销',1,slot.piston,[-.387,0,0])
  tag('曲柄销','曲轴总成',-1,slot.rod,[-.12,0,.016])
 }else if(t===3){
  tag('进气凸轮轴','进气凸轮轴',-1,head.cams[0],[-1.54,0,0])
  tag('排气凸轮轴','排气凸轮轴',1,head.cams[1],[1.499,0,0])
  tag('气门弹簧','1 号缸右排气门弹簧',-1,head.keepers[9],[0,.5,0])
  tag('气门','4 号缸左排气门',1,head.fittings[14].g,[0,.747,0])
 }else if(t===4){
  tag('进气轮','进气凸轮轴带轮',-1,power.spin[0][0],[-.143,0,0])
  tag('排气轮','排气凸轮轴带轮',1,power.spin[1][0],[-.143,0,0])
  tag('正时带','正时带',1,power.belt,[-2.303,.38,.652])
  tag('曲轴轮','曲轴正时带轮',-1,power.spin[3][0],[-.143,0,0])
 }else if(t===5){
  tag('起动齿圈','飞轮盘与齿圈',-1,power.rear,[0,.745,.295])
  tag('飞轮盘','飞轮盘与齿圈',1,power.rear,[.183,.208,.293])
 }else{
  if(!t){
   tag('缸盖罩','缸盖罩',-1,head.lid,[-1.53,1.82,.6])
   tag('配气机构','排气凸轮轴',1,head.cams[1],[1.52,0,0])
   tag('油底壳','油底壳',-1,h.pan,[-1.27,-1.811,.6])
  }
  tag('活塞','1 号缸活塞体',-1,drive.cycles[0].piston,[0,.078,.385])
  tag('连杆','4 号缸连杆',1,drive.cycles[3].rod,[0,.393,.06])
  tag('曲轴','曲轴总成',1,drive.shaft,[1.978,0,0])
 }
 return rows
}
export function callouts(view,table,choose){
 const box=$('#callouts'),show=$('#labelToggle'),point=$('#atPoint'),stem=point.querySelector('i')
 let state='',entries=[],blocked=[],selected=null,project
 function selection(w,h){
  const p=project?project():table.center.clone().project(view.camera)
  point.hidden=Math.abs(p.x)>=1||Math.abs(p.y)>=1||Math.abs(p.z)>=1
  if(point.hidden)return
  if(!selected||selected.part!==table.selected||selected.width!==w||selected.height!==h){
   selected={part:table.selected,width:w,height:h,w:point.offsetWidth,h:point.offsetHeight,
    pin:[0,-1],blocked:obstacles($('#labVisual'),'.benchTop,.lens,.benchHint')}
  }
  const x=selected.x=(1+p.x)*w/2,y=selected.y=(1-p.y)*h/2
  layoutLabels([selected],w,h,{blocked:selected.blocked,gap:13})
  const r=selected.box
  if(!r){point.hidden=true;return}
  point.style.left=r.left+'px';point.style.top=r.top+'px'
  stem.style.left=x-r.left-1+'px';stem.style.top=y-r.top-2+'px'
  stem.style.width=Math.hypot(r.endX-x,r.endY-y)+'px'
  stem.style.transform='rotate('+Math.atan2(r.endY-y,r.endX-x)+'rad)'
 }
 const position=e=>{
  if(!e.node||!visibleLineage(e.node))return
  // Use the near rim so the bracelet does not cover the back-cover pin.
  if(e.label==='后盖')e.offset.x=Math.sin(view.yaw)<0?-1.37:1.37
  const v=e.offset.clone().applyMatrix4(e.node.matrixWorld).project(view.camera)
  return v.z<1&&v.z>-1?v:null
 }
 function build(t,n,w,side){
  const cfg=view.config
  entries=[]
  if(side==='rear'||cfg.id==='watch'){
   const labels=side==='rear'?rearLabels[cfg.id]:watchLabels[side]
   for(const [label,name,point,order=1] of labels){
    const part=table.list.find(p=>p.name===name&&p.order===order)
    if(part&&visibleLineage(part.node))entries.push({part,label,node:part.node,offset:new T.Vector3(...(point||[0,0,0])),side:label==='表链'?-1:0})
   }
  }else if(cfg.id==='piston'){
   for(const row of cylinderLabels(t,view.engine,n)){
    const part=table.list.find(p=>p.name===row.pattern)
    if(part&&row.node&&visibleLineage(row.node))entries.push({...row,part,offset:new T.Vector3(...row.point)})
   }
  }else{
   const exterior=cfg.id==='turbofan'&&view.mode==='shell'
   for(const label of exterior?Object.keys(casing):groups[cfg.id]||[]){
    const target=(exterior?casing:targets)[label]
    const part=target&&table.list.find(p=>p.name===target[0]&&p.order===target[1]&&visibleLineage(p.node))
    if(part){
     entries.push({part,label,node:part.node,offset:new T.Vector3(...target[2])})
     continue
    }
    const candidates=table.list.filter(p=>p.group===label&&p.kind==='piece'&&visibleLineage(p.node))
    if(!candidates.length)continue
    const p=candidates.find(p=>p.name===label)||candidates[0],node=p.node
    const offset=node.worldToLocal(bounds(p).getCenter(new T.Vector3()))
    entries.push({part:p,label,node,offset})
   }
  }
  if(w<532){
   if(cfg.id==='piston'&&!t&&entries.length>4)entries=[entries[3],entries[4],entries[5]]
   else if(cfg.id==='watch'&&side==='shell')entries=entries.slice(1,4)
   else entries=entries.slice(0,3)
  }
  box.innerHTML='<svg aria-hidden="true">'+entries.map((_,i)=>'<path class="leader"/><circle r="4" fill="'+accents[i]+'"/>').join('')+'</svg>'+
   entries.map(({label},i)=>'<button style="--callout:'+accents[i]+'">'+esc(label)+'</button>').join('')
  const labels=box.querySelectorAll('button'),lines=box.querySelectorAll('path'),anchors=box.querySelectorAll('circle')
  for(const [i,e] of entries.entries()){
   e.button=labels[i];e.line=lines[i];e.anchor=anchors[i]
   e.button.onclick=()=>choose(e.part,{
    object:e.part.node,instanceId:e.part.index,point:e.offset.clone().applyMatrix4(e.node.matrixWorld)
   })
   e.w=e.button.offsetWidth;e.h=e.button.offsetHeight
   if(e.side)e.pin=[e.side,0]
  }
 }
 function track(hit){
  selected=null
  project=hit&&view.projectHit(hit)
 }
 return {track,update(t,n){
  const [w,h]=view.dimensions
  box.hidden=table.isolated||!!table.selected||show.getAttribute('aria-pressed')!=='true'||h<228
  if(table.selected&&!table.isolated)selection(w,h)
  else point.hidden=true
  if(box.hidden)return
  // Keep focused tours and transmission views on their own parts.
  const id=view.config.id
  const exterior=id==='watch'?view.mode==='shell':view.mode!=='flow'
  const side=!t&&exterior&&rearLabels[id]&&Math.cos(view.yaw)<0?'rear':view.mode
  const next=[t,n,side,w,h].join(':')
  if(state!==next){
   state=next;build(t,n,w,side)
   blocked=obstacles(box,'.benchTop,.lens,.benchHint')
  }
  const points=[],clear=[]
  for(const e of entries){
   const p=position(e),off=!p||Math.abs(p.x)>.988||Math.abs(p.y)>.96
   if(off){
    e.button.hidden=true
    e.line.style.display=e.anchor.style.display='none'
    continue
   }
   e.x=(p.x+1)*w/2;e.y=(1-p.y)*h/2
   if(view.config.id==='watch'&&view.mode==='shell'&&e.label.endsWith('针')){
    const hub=new T.Vector3().setFromMatrixPosition(e.node.matrixWorld).project(view.camera)
    const x=(hub.x+1)*w/2,y=(1-hub.y)*h/2
    handLabel(e,x,y,e.offset.y,w,clear)
   }
   points.push(e)
  }
  layoutLabels(points,w,h,{blocked,clear,gap:w<532?13:23})
  for(const e of points){
   const r=e.box
   e.button.hidden=!r
   e.line.style.display=e.anchor.style.display=r?'':'none'
   if(!r)continue
   e.button.style.left=r.left+'px';e.button.style.top=r.top+e.h/2+'px'
   e.line.setAttribute('d','M'+e.x+' '+e.y+' L'+r.endX+' '+r.endY)
   e.anchor.setAttribute('cx',e.x);e.anchor.setAttribute('cy',e.y)
  }
 }}
}
