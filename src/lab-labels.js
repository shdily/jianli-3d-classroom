import * as T from 'three'
import {bounds} from './parts.js'
import {visibleLineage} from './museum.js'
import {$,esc} from './ui.js'
// Labels follow a point on the moving part. A leader track is reserved on
// either side of the viewport. Nothing here is baked into the rendering.
const accents=['#fc6d2f','#118f9e','#3676e7','#a368da','#cc4b6d','#2582a5']
const groups={
 edrive:['高压接线座','定子绕组','从动大齿轮','驱动半轴','永磁转子'],
 drone:['防护环','旋翼与桨毂','着陆架','科考相机','机臂与机身'],
 submarine:['顶部舱口','观察窗','机械臂','双推进器','观测相机'],
 station:['接驳飞船','旋转居住环','太阳翼','中央轴舱'],
 turbofan:['风扇','轴流压气机','环形燃烧室','双转子涡轮','尾喷管']
}
// A dial occludes the movement even though both are in the scene graph.
// Anchor each hand away from the shared pivot in its rotating local frame.
const watchLabels={
 shell:[['表链','表链链节',[0,0,.11],3],['分针','分针',[0,1.11,.026]],['时针','时针',[0,.76,.026]],['秒针','秒针',[0,1.38,.012]],['表冠','表冠与柄轴',[0,0,.16]]],
 cut:[['发条盒','发条盒轮'],['摆轮','摆轮'],['跨轮','跨轮'],['走时轮','走时传动轮'],['擒纵轮','擒纵轮']],
 flow:[['分轮','分轮与管轴'],['跨轮','跨轮'],['时轮','时轮与套管'],['跨轮齿轴','跨轮齿轴']]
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
 const box=$('#callouts'),show=$('#labelToggle'),lens=$('.lens')
 let state='',entries=[],watchLimit=Infinity
 const position=e=>{
  if(!e.node||!visibleLineage(e.node))return
  const v=e.offset.clone().applyMatrix4(e.node.matrixWorld).project(view.camera)
  return v.z<1&&v.z>-1?v:null
 }
 function build(t,n,w){
  const cfg=view.config
  entries=[]
  if(cfg.id==='piston'){
   for(const row of cylinderLabels(t,view.engine,n)){
    const part=table.list.find(p=>p.name===row.pattern)
    if(part&&row.node&&visibleLineage(row.node))entries.push({...row,part,offset:new T.Vector3(...row.point)})
   }
  }else if(cfg.id==='watch'){
   for(const [label,name,point,order=1] of watchLabels[view.mode]){
    const part=table.list.find(p=>p.name===name&&p.order===order)
    if(part&&visibleLineage(part.node))entries.push({part,label,node:part.node,offset:new T.Vector3(...(point||[0,0,0])),side:label==='表链'?-1:0})
   }
   // The tablet sidebar can narrow this view below 532px while its
   // zoom controls are still stacked vertically. Measure the actual inset.
   watchLimit=lens.offsetTop-21
  }else{
   for(const label of groups[cfg.id]||[]){
    const candidates=table.list.filter(p=>p.group===label&&p.kind==='piece'&&visibleLineage(p.node))
    if(!candidates.length)continue
    const p=candidates.find(p=>p.name===label)||candidates[0],node=p.node
    const offset=node.worldToLocal(bounds(p).getCenter(new T.Vector3()))
    entries.push({part:p,label,node,offset})
   }
  }
  if(w<532){
   if(cfg.id==='piston'&&!t&&entries.length>4)entries=[entries[3],entries[4],entries[5]]
   else if(cfg.id==='watch'&&view.mode==='shell')entries=entries.slice(1,4)
   else entries=entries.slice(0,3)
  }
  box.innerHTML='<svg aria-hidden="true">'+entries.map((_,i)=>'<path class="leader"/><circle r="4" fill="'+accents[i]+'"/>').join('')+'</svg>'+
   entries.map(({label},i)=>'<button style="--callout:'+accents[i]+'">'+esc(label)+'</button>').join('')
  const labels=box.querySelectorAll('button'),lines=box.querySelectorAll('path'),anchors=box.querySelectorAll('circle')
  for(const [i,e] of entries.entries()){
   e.button=labels[i];e.line=lines[i];e.anchor=anchors[i]
   e.button.onclick=()=>choose(e.part)
  }
 }
 return {update(t,n){
  const [w,h]=view.dimensions
  box.hidden=table.isolated||!!table.selected||show.getAttribute('aria-pressed')!=='true'||h<228
  if(box.hidden)return
  const next=[t,n,view.mode,w,h].join(':')
  if(state!==next){state=next;build(t,n,w)}
  const slot=[[],[]]
  for(const e of entries){
   const p=position(e),off=!p||Math.abs(p.x)>.988||Math.abs(p.y)>.96
   e.button.hidden=off;e.line.style.display=e.anchor.style.display=off?'none':''
   if(off)continue
   e.x=Math.round((p.x+1)*w/2);e.y=Math.round((1-p.y)*h/2)
   const side=e.side||((p.x<0)?-1:1)
   slot[side<0?0:1].push(e)
  }
  // The exploded hands travel to the right. Keep the whole label column
  // clear of their sweep, including tips extending beyond the anchor dots.
  if(view.config.id==='watch'&&view.mode==='shell'){
   const second=entries.find(e=>e.label==='秒针')
   if(second){
    const hub=new T.Vector3().setFromMatrixPosition(second.node.matrixWorld).applyMatrix4(view.camera.matrixWorldInverse)
    const radius=1.56*new T.Vector3().setFromMatrixScale(second.node.matrixWorld).x
    const reach=radius*view.camera.projectionMatrix.elements[0]*w/(-2*hub.z)
    const x=(1+hub.applyMatrix4(view.camera.projectionMatrix).x)*w/2
    const inset=(w<532?10:20)+second.button.offsetWidth+7
    if(x>w/2&&x+reach>w-inset)slot[0].push(...slot[1].splice(0))
    else if(x<w/2&&x-reach<inset)slot[1].push(...slot[0].splice(0))
   }
  }
  for(const [index,rows] of slot.entries()){
   if(!rows.length)continue
   const gap=w<532?34:43
   const end=Math.min(h-(index&&w>660?Math.min(195,h*.36):62),index?watchLimit:Infinity)
   const top=Math.min(95,h*.245,index?Math.max(58,watchLimit-31*(rows.length-1)):Infinity)
   const step=Math.min(gap,Math.max((end-top)/(rows.length-1||1),27))
   rows.sort((a,b)=>a.y-b.y)
   let prev=top-step
   for(const [i,e] of rows.entries()){
    const y=Math.min(end-step*(rows.length-1-i),Math.max(prev+step,e.y))
    prev=y
    const side=w<532?10:20
    const x=index?w-side-e.button.offsetWidth:side
    e.button.style.left=x+'px';e.button.style.top=y+'px'
    const tx=index?x:x+e.button.offsetWidth,middle=tx+(e.x-tx)*.38
    e.line.setAttribute('d','M'+tx+' '+y+' H'+middle+' L'+e.x+' '+e.y)
    e.anchor.setAttribute('cx',e.x);e.anchor.setAttribute('cy',e.y)
   }
  }
 }}
}
