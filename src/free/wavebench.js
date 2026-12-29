import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'
import {named,workshop} from '../instrument-parts.js'

const ends=['未连接','固定端','自由端','无反射']
const speeds=[1,1.5,2,2.5,3,4],widths=[1,2,3,4],heights=[1,2,3,4,5]
const probes=[4,5,6,7,8,8.5,9,9.5,10]
const slots=[
 {name:'右端边界',options:ends},
 {name:'波速',options:speeds.map(x=>x+' m/s')},
 {name:'脉冲全宽',options:widths.map(x=>x+' m')},
 {name:'振幅',options:heights.map(x=>x+' cm')},
 {name:'测点',options:probes.map(x=>x+' m')}
]
const fmt=x=>String(Math.round(x*1000)/1000)
// x in metres, t in seconds and transverse displacement in centimetres.
// Continue the incident shape into the mirror image of the observation span.
function wave([end,s,w,a,p]){
 const v=speeds[s],width=widths[w],amplitude=heights[a],x=probes[p]
 const sign=[0,-1,1,0][end],time=end?16/v:0
 const pulse=z=>end&&Math.abs(z)<width/2?amplitude*Math.cos(Math.PI*z/width)**2:0
 const at=(position,t)=>pulse(position-2-v*t)+sign*pulse(18-position-v*t)
 return {end,v,width,amplitude,x,sign,time,at}
}
export function trace(values,progress=1){
 const w=wave(values),t=w.time*T.MathUtils.clamp(progress,0,1)
 return {...w,t,y:w.at(w.x,t)}
}
function solve(values){
 const {end,v,x,sign,width,at}=wave(values)
 const first=(x-2)/v,back=(18-x)/v
 const readings=[
  ['入射中心到时',end?fmt(first)+' s':'—'],
  ['反射中心到时',sign?fmt(back)+' s':'—'],
  ['单脉冲时宽',end?fmt(width/v)+' s':'—'],
  ['反射中心到时位移',sign?fmt(at(x,back))+' cm':'—']
 ]
 if(!end)return {headline:'等待连接右端',detail:'选择固定端、自由端或无反射边界，再观察测点。',readings}
 const headline=['','固定端反射，波峰变波谷','自由端反射，波峰仍向上','脉冲离开观察区'][end]
 const detail='入射中心在 '+fmt(8/v)+' s 到达右端。'+(!sign?'绳向右延伸，测点只记录一次脉冲。':
  '测点处两中心相隔 '+fmt(back-first)+' s。'+(2*(10-x)<width?'两脉冲有重叠，要把同一时刻的位移相加。':'两脉冲在测点处没有非零位移重叠。'))
 return {headline,detail,readings}
}
export const lab={
 title:'行波与反射',
 intro:'接好右端，拖动前方金色滑块选测点。上方看绳形和传播方向，下方看同一测点的位移随时间变化。点「正面」可对照两条平衡线。',
 rule:'初始脉冲中心在 2 m，右端在 10 m。波速为 v，测点在 x 米处，入射中心到时为 (x−2)/v，反射中心到时为 (18−x)/v。单脉冲通过测点的时宽等于全宽除以波速。反射波都向左传播，固定端使位移反号，自由端保留原符号。重叠时位移按正负相加。',
 limit:'理想小振幅横波，忽略损耗和色散。单个脉冲距中心 z 米处的位移为 A cos²(πz/W)，超过全宽 W 的一半时为零。向上为正，纵向放大。中心到时不一定出现合位移峰值。无反射表示绳继续向右延伸。演示从零到 16/v 秒，慢放两倍，只看首次反射。',
 source:['OpenStax《大学物理》第一卷 16.5 · 图 16.17，绳波的反射与叠加','https://openstax.org/books/university-physics-volume-1/pages/16-5-interference-of-waves'],
 slots,presets:[
  {name:'固定端相消',values:[1,4,3,3,7]},
  {name:'自由端相长',values:[2,4,3,3,7]},
  {name:'分开的两脉冲',values:[1,2,1,2,3]},
  {name:'无反射延伸',values:[3,3,2,4,4]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const left=-3.48,right=1.52,axis=1.14,record=-.78
const X=x=>left+.5*x
function control(obj,slot,value){
 obj.userData.slot=slot
 if(value!==undefined)obj.userData.value=value
 return obj
}

// All legends are fixed in this layout. Keep the same pixel density as
// workshop.text, with a gutter around each label for mipmapped views.
function legends(p){
 const labels=[],width=2048,pad=12
 const paper=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false})
 let x=pad,y=pad,row=0
 p.text=(text,w,h,pos,parent,color)=>{
  if(typeof document==='undefined')return
  const W=Math.ceil(420*w),H=Math.ceil(420*h)
  if(x+W+pad>width){x=pad;y+=row+2*pad;row=0}
  const plane=p.mesh(new T.PlaneGeometry(w,h),paper,pos,parent)
  labels.push({text,color,x,y,W,H,uv:plane.geometry.attributes.uv})
  row=Math.max(row,H);x+=W+2*pad
  return plane
 }
 return ()=>{
  if(!labels.length)return
  const height=y+row+pad
  paper.map=texture(width,height,ctx=>{
   ctx.textAlign='center';ctx.textBaseline='middle'
   for(const {text,color,x,y,W,H,uv} of labels){
    ctx.font='700 '+Math.floor(.81*H)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
    ctx.fillStyle=color;ctx.fillText(text,x+W/2,y+H*.53,W*.98)
    for(let i=0;i<uv.count;i++)uv.setXY(i,(x+W*uv.getX(i))/width,1-(y+H*(1-uv.getY(i)))/height)
   }
  })
  paper.map.anisotropy=4
 }
}

// The original key and detent meshes remain in their local frames for
// picking. Only the fixed panel gets baked, before the moving parts exist.
function bakePanel(k){
 const groups=new Map()
 k.root.updateMatrixWorld(true)
 k.root.traverse(o=>{
  if(!o.isMesh)return
  if(!groups.has(o.material))groups.set(o.material,[])
  groups.get(o.material).push(o)
 })
 for(const [material,sources] of groups){
  if(sources.length<2)continue
  const parts=sources.map(o=>{
   const part=o.geometry.clone().applyMatrix4(o.matrixWorld)
   if(!part.index)part.setIndex(Array.from({length:part.attributes.position.count},(_,i)=>i))
   o.layers.set(1);o.userData.batchSource=true
   return part
  })
  const batch=named(k.mesh(mergeGeometries(parts),material),'示波台固定件')
  batch.userData.helper=true
  batch.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const o of sources)o.raycast(ray,hits)
  }
  for(const part of parts)part.dispose()
 }
}

function chassis(p,c){
 const {group,soft,box,cyl,bolt,pack,steel,marine,chrome,rubber}=p
 const body=named(group(),'双通道示波台')
 named(soft([8.42,.58,1.92],c.navy,[0,-2.05,0],body,.081),'底座')
 for(const x of [-3.69,3.69])for(const z of [-.645,.645]){
  cyl('y',.228,.047,steel,[x,-2.3635,z],body)
  cyl('y',.2,.092,rubber,[x,-2.433,z],body,.214)
 }
 soft([8.29,4.18,.555],c.navy,[0,.33,-.3625],body,.097)
 soft([8.23,4.126,.083],marine,[0,.33,-.0435],body,.039)
 soft([5.932,4.02,.044],steel,[-1.055,.33,.02],body,.021)
 soft([5.86,3.974,.028],c.ink,[-1.055,.33,.056],body,.013)
 soft([2.061,4.02,.06],c.navy,[2.991,.33,.028],body,.029)
 for(const side of [-1,1]){
  const rim=group([side*4.145,.33,-.36],body)
  rim.rotation.y=side*Math.PI/2
  for(let i=-7;i<=7;i++)box([.259,.061,.009],rubber,[0,i*.18,.0045],rim)
  for(const y of [-1.79,1.79])bolt([0,y,.006],rim,.059)
  const rear=group([side*3.741,.33,-.64],body)
  rear.rotation.y=Math.PI
  for(const y of [-1.695,1.695])bolt([0,y,.006],rear,.06)
  for(let i=-7;i<=7;i++)box([.052,.43,.01],rubber,[i*.144+side*1.194,1.372,.005],rear)
  for(const z of [-.725,.655]){
   const cap=group([side*3.888,-1.76,z],body)
   cap.rotation.x=-Math.PI/2
   bolt([0,0,.006],cap,.06)
  }
  cyl('z',.079,.032,chrome,[side*3.946,-2.05,.976],body)
  cyl('z',.04,.005,c.ink,[side*3.946,-2.05,.9945],body,.04,6)
 }
 pack(body)
}

function scale(p,c,w){
 const {group,box,text,pack}=p
 const frame=named(group(),'绳形与时间刻度')
 const label=(s,x,y,width,h=.18,hue='#bed9ed')=>text(s,width,h,[x,y,.093],frame,hue)
 box([5.78,.026,.009],c.grid,[-1.054,.018,.0745],frame)
 for(const upper of [true,false]){
  const cy=upper?axis:record,dy=upper?.072:.06
  const steps=upper?20:16
  const color=upper?c.mint:c.amber,hue=upper?'#55ffdf':'#ffd875'
  const titleY=upper?2.222:-.083
  box([.063,.139,.012],color,[-3.824,titleY,.076],frame)
  label(upper?'绳上位移  /  cm':'测点位移  /  cm',-2.931,titleY,1.58,.202,hue)
  label(upper?'位置  /  m':'时间  /  s',1.079,titleY,1.193,.193,hue)
  for(let i=0;i<=steps;i++){
   const x=left+5*i/steps,bold=i%4===0
   box([bold?.013:.007,dy*20,.005],bold?c.grid:c.fine,[x,cy,.0725],frame)
   box([bold?.023:.012,bold?.047:.023,.005],bold?c.white:c.grid,[x,cy-10*dy-.026,.0725],frame)
   if(bold&&(w.end||upper))label(upper?String(i/2):fmt(w.time*i/steps),x,upper?.144:-1.546,upper?.34:.593,.187)
  }
  for(let j=-4;j<=4;j++){
   const y=cy+j*2.5*dy
   const h=j?.0105:.0165
   const line=box([5.064,j?.009:.021,h],j?c.fine:c.baseline,[-.98,y,.07+h/2],frame)
   if(!j)named(line,upper?'绳平衡线':'记录平衡线')
   if(j%2===0)label(j?String(2.5*j):'平衡',-3.738,y,.405,j?.166:.184,j?'#bed9ed':'#9bdaff')
  }
 }
 pack(frame)
}

function keypad(p,c,values){
 const {group,soft,box,text,bolt,pack}=p
 const panel=named(group([2.991,0,.058]),'参数控制盘')
 for(const side of [-1,1])for(const y of [2.184,-1.514])bolt([side*.907,y,.006],panel,.052)
 const rows=[
  ['右端边界',2.177,ends,2],
  ['波速  /  m/s',1.026,speeds,3],
  ['全宽  /  m',-.12,widths,4],
  ['振幅  /  cm',-.855,heights,5]
 ]
 for(const [slot,[label,y,options,count]] of rows.entries()){
  const row=control(named(group([0,y,0],panel),slots[slot].name),slot)
  const color=slot===0?c.amber:c.mint
  const pitch=1.862/count
  text(label,1.373,.233,[0,0,.006],row,'#d4f5fc')
  if(slot)for(const side of [-1,1])box([.246,.014,.008],c.grid,[side*.814,0,.004],row)
  const socket=new RoundedBoxGeometry(pitch-.023,.354,.044,1,.021)
  const cap=new RoundedBoxGeometry(pitch-.062,.307,.07,1,.032)
  for(const [i,value] of options.entries()){
   const x=((i%count)-(count-1)/2)*pitch
   const key=control(named(group([x,-.338-.39*Math.floor(i/count),0],row),slots[slot].name+'键'+i),slot,i)
   const on=i===values[slot]
   p.mesh(socket,c.ink,[0,0,.022],key)
   p.mesh(cap,on?color:p.marine,[0,0,.079],key)
   text(String(value),pitch-.095,.219,[0,0,.118],key,on?'#091f38':'#efffff')
  }
 }
 pack(panel)
}

function rail(p,c,index){
 const {group,soft,box,text,steel,pack}=p
 const unit=control(named(group([0,-1.968,.96]),'测点调节'),4)
 const pos=x=>-3.396+.845*(x-4)
 box([5.664,.126,.028],c.ink,[-.861,0,.014],unit)
 named(box([5.626,.077,.033],steel,[-.861,0,.0445],unit),'测点轨')
 for(const [i,x] of probes.entries()){
  const notch=control(named(group([pos(x),-.205,0],unit),'测点档'+i),4,i)
  const active=i===index
  box([.024,.052,.018],active?c.amber:c.baseline,[0,.126,.009],notch)
  soft([.406,.195,.016],active?p.marine:c.ink,[0,0,.008],notch,.008)
  text(String(x),.394,.192,[0,0,.021],notch,active?'#ffdf82':'#d8edfa')
 }
 const tag=control(named(group([2.892,-.086,0],unit),'测点位置'),4)
 soft([1.639,.388,.039],p.marine,[0,0,.0195],tag,.018)
 soft([1.561,.317,.02],c.ink,[0,0,.049],tag,.01)
 text('测点  '+probes[index]+' m',1.453,.249,[0,0,.064],tag,'#ffdd81')
 const knob=control(named(group([pos(probes[index]),0,.171],unit),'slider-wavebench-测点'),4)
 knob.userData.slide=true
 soft([.388,.242,.22],c.amber,[0,0,0],knob,.048)
 for(const x of [-.065,0,.065]){
  box([.02,.122,.008],c.ink,[x,0,.114],knob)
  box([.02,.008,.105],c.ink,[x,.125,0],knob)
 }
 pack(knob)
 return probes.map(x=>new T.Vector3(pos(x),unit.position.y,unit.position.z+knob.position.z))
}

// A sequence of circular sections in the yz planes keeps x single valued
// even where the vertically magnified pulse bends tightly at the crest.
function strand(p,name,material,segments,radius,closeEnds=false){
 const sides=8,n=(segments+1)*sides
 const positions=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
 const geometry=new T.BufferGeometry(),indices=[]
 const dy=[],dz=[]
 for(let j=0;j<sides;j++){
  dy.push(radius*Math.cos(2*Math.PI*j/sides))
  dz.push(radius*Math.sin(2*Math.PI*j/sides))
 }
 for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
  const a=i*sides+j,b=i*sides+(j+1)%sides
  indices.push(a,b,a+sides,a+sides,b,b+sides)
 }
 geometry.setAttribute('position',positions)
 geometry.setIndex(indices)
 const line=named(p.mesh(geometry,material,[0,0,0]),name)
 // The front moves over the entire scale. Its bounds never depend on the
 // previous frame, including when the user jumps backwards in time.
 geometry.boundingSphere=new T.Sphere(new T.Vector3(-.98,0,.15),3.3)
 if(closeEnds){
  // The unused rings below coincide with the moving tip. Reusing the
  // last one closes the trace without updating a second vertex buffer.
  const caps=new T.BufferGeometry(),faces=[],tip=n-sides
  for(let j=1;j<sides-1;j++)faces.push(0,j+1,j,tip,tip+j,tip+j+1)
  caps.setAttribute('position',positions)
  caps.setIndex(faces)
  caps.boundingSphere=geometry.boundingSphere
  p.mesh(caps,material,[0,0,0],line)
 }
 const y=new Float64Array(segments+1)
 return function plot(sample,fraction=1){
  const last=Math.ceil(segments*fraction)
  line.visible=last>0
  geometry.setDrawRange(0,last*6*sides)
  for(let i=0;i<=last;i++)y[i]=sample(i===last?fraction:i/segments)
  // Use a centred derivative even at the terminal section. At a free
  // boundary the mirror pulse makes this slope zero at every instant.
  const slopeAt=f=>(sample(f+1/segments)-sample(f-1/segments))*segments/10
  const terminal=Math.min(2.45,Math.hypot(1,slopeAt(fraction)))
  for(let i=0;i<=segments;i++){
   const k=Math.min(i,last)
   const x=left+5*(k===last?fraction:k/segments)
   // Thicken the steep parts in projection to keep a narrow pulse legible.
   const stretch=k===last?terminal:Math.min(2.45,Math.hypot(1,
    k===0||k+1===last?slopeAt(k/segments):(y[k+1]-y[k-1])*segments/10))
   for(let j=0;j<sides;j++)positions.setXYZ(i*sides+j,x,y[k]+dy[j]*stretch,.15+dz[j])
  }
  positions.needsUpdate=true
  return terminal
 }
}

function termination(p,c,end){
 const {group,box,soft,cyl,sleeve,bolt,chrome,steel,pack}=p
 const unit=control(named(group([right,axis,0]),'边界组件'),0)
 const joint=named(group([0,0,.15],unit),'右端标记')
 // The cord terminates against the flat of a D-shaped core. Two thin
 // retaining cheeks straddle the final section without cutting the tube.
 function socket(radius,color){
  const shape=new T.Shape()
  shape.absarc(0,0,radius,-Math.PI/2,Math.PI/2,false);shape.closePath()
  const core=new T.ExtrudeGeometry(shape,{depth:.056,bevelEnabled:false,curveSegments:12})
  named(p.mesh(core,color,[0,0,-.028],joint),'绳端承面')
  for(const side of [-1,1])cyl('z',radius,.009,color,[0,0,side*.0325],joint)
 }
 if(end===1){
  soft([.202,.614,.0975],steel,[.185,0,.11875],unit,.038)
  for(const side of [-1,1])bolt([.185,side*.196,.1735],unit,.045)
  // Seat the fixed jaw on the front face of the plate, with a visible
  // retaining stud. The cord still ends exactly at the 10 m mark.
  box([.136,.085,.041],c.navy,[.142,0,.038],joint)
  cyl('z',.032,.014,chrome,[.169,0,.0655],joint,.029,6)
  socket(.074,c.coral)
  cyl('z',.029,.012,steel,[0,0,.043],joint,.023,20)
 }else if(end===2){
  // The ring travels freely on the polished guide, allowing a nonzero y
  // at the right edge. Both collars clear the largest possible 2A crest.
  cyl('y',.029,1.664,chrome,[.187,0,.16],unit)
  for(const side of [-1,1]){
   soft([.18,.095,.1455],steel,[.187,side*.8795,.14275],unit,.028)
   bolt([.187,side*.8795,.2215],unit,.034)
   sleeve('y',.031,.063,.016,p.rubber,[.187,side*.824,.16],unit)
  }
  named(sleeve('y',.032,.073,.124,p.gold,[.187,0,.01],joint),'滑环')
  for(const side of [-1,1])sleeve('y',.032,.057,.014,steel,[.187,side*.069,.01],joint)
  // The two contact edges follow the faceted cylinder and the sliding
  // sleeve. A straight rod would pierce both at the centre of its ends.
  const link=new T.BoxGeometry(1,2,2,1,6,8)
  const pos=link.attributes.position
  for(let i=0;i<pos.count;i++){
   const a=pos.getY(i)*3*2*Math.PI/48,b=pos.getZ(i)*4*2*Math.PI/96
   const x=pos.getX(i)<0?.053*Math.cos(a):.187-.073*Math.cos(b)
   pos.setXYZ(i,x,.053*Math.sin(a),.073*Math.sin(b))
  }
  link.computeVertexNormals()
  named(p.mesh(link,chrome,[0,0,.01],joint),'滑环连杆')
  socket(.053,c.mint)
  cyl('z',.023,.012,steel,[0,0,.043],joint,.019,16)
 }else{
  // Two open chevrons show a continuation rather than a reflecting wall.
  for(const x of [.079,.204])for(const side of [-1,1])
   box([.105,.035,.026],c.mint,[x,side*.037,0],joint).rotation.z=-side*.775
 }
 pack(joint)
 pack(unit)
 // Only the continuation follows the cord's changing terminal section.
 // Its local x is vertical after the cylinder is turned onto the x axis.
 const extension=end===3?cyl('x',.026,.034,c.mint,[.017,0,0],joint,.026,8):null
 return (y,stretch)=>{
  joint.position.y=.072*y
  if(extension)extension.scale.x=stretch
 }
}

function marker(p,c,x,y,name){
 const light=control(named(p.group([x,y,.26]),name),4)
 // Keep the sample itself and the 10 m end fitting readable through the ring.
 const rim=(inner,outer,h,z,color)=>{
  const profile=[[inner,-h],[outer,-h],[outer,h],[inner,h],[inner,-h]]
  const turn=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),40)
  p.mesh(turn,color,[0,0,z],light).rotation.x=Math.PI/2
 }
 rim(.054,.103,.014,0,c.ink)
 rim(.061,.094,.006,.02,c.amber)
 for(const s of [-1,1])p.box([.014,.021,.005],c.white,[0,s*.0775,.0285],light)
 p.pack(light)
 return light
}
function arrow(p,c,forward){
 const y=forward?2.015:.303
 const obj=control(named(p.group([0,y,.143]),forward?'入射方向':'反射方向'),1)
 const hue=forward?c.mint:c.coral
 p.cyl('x',.023,.343,hue,[-.069,0,0],obj)
 p.cyl('x',.081,.154,hue,[.1795,0,0],obj,0,24)
 p.pack(obj)
 if(!forward)obj.rotation.z=Math.PI
 return obj
}

function create(values){
 const k=makeKit(),p=workshop(k),{basic,mat,box,group,pack}=p
 const c={
  navy:mat('#123656',1,.31,.32),ink:basic('#071d32'),fine:basic('#193851'),grid:basic('#335875'),
  baseline:basic('#91cce9'),white:basic('#fffde8'),amber:basic('#ffca4a'),mint:basic('#34f4ce'),coral:basic('#ff7568')
 }
 const w=wave(values),duration=2*w.time
 const print=legends(p)
 chassis(p,c)
 scale(p,c,w)
 keypad(p,c,values)
 const stops=rail(p,c,values[4]),root=k.root
 print()
 bakePanel(k)
 if(!w.end)return {root,duration,stops,update(){}}
 // No pulse reaches x = 0 in the observation window. Seat the open
 // first section of the tube at the panel without covering the scale.
 const entry=group([left,axis,0],root)
 p.cyl('z',.017,.047,p.steel,[-.022,0,.0935],entry,.017,16)
 p.cyl('x',.036,.041,p.marine,[-.0205,0,.15],entry,.036,20)
 const moveEnd=termination(p,c,w.end)
 const guide=control(named(group([X(w.x),axis,.103]),'测点定位线'),4)
 for(let j=-7;j<=7;j++)box([.019,.055,.01],c.amber,[0,j*.101,0],guide)
 pack(guide)
 const probe=marker(p,c,X(w.x),axis,'测点')
 const pen=marker(p,c,left,record,'记录点')
 const incident=arrow(p,c,true),reflected=arrow(p,c,false)
 const cord=strand(p,'绳形',c.mint,300,.026)
 const history=strand(p,'位移记录',c.amber,480,.022,true)
 const read=f=>record+.06*w.at(w.x,f*w.time)
 function update(seconds){
  const fraction=T.MathUtils.clamp(seconds/duration,0,1),t=w.time*fraction
  const y=w.at(w.x,t)
  probe.position.y=axis+.072*y
  pen.position.set(left+5*fraction,record+.06*y,.26)
  const endStretch=cord(f=>axis+.072*w.at(10*f,t))
  moveEnd(w.at(10,t),endStretch)
  history(read,fraction)
  // Separate lanes keep both directions visible while the pulses overlap.
  const incoming=2+16*fraction,outgoing=20-incoming
  incident.visible=incoming-w.width/2<10
  reflected.visible=!!w.sign&&outgoing-w.width/2<10
  incident.position.x=Math.min(X(incoming),right-.386)
  reflected.position.x=Math.min(X(outgoing),right-.386)
 }
 update(0)
 return {root,duration,stops,update}
}
