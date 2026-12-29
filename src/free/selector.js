import * as T from 'three'
import {makeKit} from '../primitives.js'
import {batchFixed,named,workshop} from '../instrument-parts.js'

const charges=[0,1,-1],speeds=[20,30,40,50,60,70,80,90,100]
const electric=[0,100,200,300,400,500,600],magnetic=[0,2,4,6,8,10],widths=[1,3,6,10]
const slots=[
 {name:'粒子源',options:['关闭','正电荷','负电荷']},
 {name:'入射速率',options:speeds.map(v=>v+' km/s')},
 {name:'电场 E',options:electric.map(v=>v+' V/m')},
 {name:'磁场 B',options:magnetic.map(v=>v+' mT')},
 {name:'出射半宽',options:widths.map(v=>v+' mm')}
]
const length=120,gap=30,slow=2
const fmt=(x,unit)=>Math.round(x*1000)/1000+' '+unit

// Use mm, μs and km/s. For |q|/m = 10⁸ C/kg and B in mT, |ω| = B/10.
// In the frame drifting at E/B, velocity rotates at the signed frequency.
// https://farside.ph.utexas.edu/teaching/336k/lectures/node30.html
function flight([source,speed,e,b,w]){
 const q=charges[source],v=speeds[speed],E=electric[e],B=magnetic[b],h=widths[w]
 const selected=B?E/B:null,setup={q,v,E,B,h,selected}
 if(!q)return {...setup,time:0,outcome:'off',at:()=>({x:0,y:0,vx:0,vy:0})}
 let at,time,plate=false
 if(!B){
  const a=-q*E/10
  at=t=>({x:v*t,y:a*t*t/2,vx:v,vy:a*t})
  const hit=E?Math.sqrt(2*gap/Math.abs(a)):Infinity
  plate=hit<=length/v
  time=Math.min(hit,length/v)
 }else{
  const d=selected,u=v-d,omega=B/10,r=u/omega
  at=t=>{
   const phase=omega*t
   return {x:d*t+r*Math.sin(phase),y:2*q*r*Math.sin(phase/2)**2,
    vx:d+u*Math.cos(phase),vy:q*u*Math.sin(phase)}
  }
  // Locate the first plate analytically, including tangential contact.
  // When vx can reverse, the available settings always reach a plate
  // within the first half-turn. Only search up to the first x maximum.
  const hit=2*Math.abs(r)>=gap?Math.acos(1-gap/Math.abs(r))/omega:Infinity
  const turn=u>d?Math.acos(-d/u)/omega:Infinity
  let lo=0,hi=Math.min(turn,hit)
  if(!Number.isFinite(hi))hi=(length+Math.abs(r))/d
  plate=at(hi).x<length-1e-10
  if(plate)time=hit
  else{
   for(let i=0;i<56;i++){
    const mid=(lo+hi)/2
    if(at(mid).x<length)lo=mid
    else hi=mid
   }
   time=hi
  }
 }
 const {y}=at(time)
 const outcome=plate?(y>0?'upper':'lower'):Math.abs(y)<h?'pass':'screen'
 return {...setup,time,outcome,at}
}
export function trace(values,progress=1){
 const {at,...end}=flight(values)
 return {...end,...at(end.time*T.MathUtils.clamp(progress,0,1))}
}

function solve(values){
 const {q,v,E,B,h,selected,time,x,y,outcome}=trace(values)
 const readings=[
  ['直行速率',E&&B?fmt(selected,'km/s'):'—'],['终点横坐标',q?fmt(x,'mm'):'—'],
  ['终点偏移',q?fmt(y,'mm'):'—'],['飞行用时',q?fmt(time,'μs'):'—']
 ]
 const result=(headline,detail)=>({headline,detail,readings})
 if(!q)return result('粒子源已关闭','选择正电荷或负电荷，从左侧沿中线发射。')
 if(!E&&!B)return result('无场直行穿窗','没有电场力和磁场力。任意入射速率都能沿中线穿窗。')
 if(v*B===E)return result('沿中线直行穿窗','入射速率等于 E/B，电场力和磁场力始终等大反向。换成相反电荷，两力同时反向，仍然平衡。')
 const field=!B?'只有电场，轨迹是抛物线。':!E?'只有磁场，轨迹是圆弧。':
  '入射时'+(v*B>E?'磁场力较大。':'电场力较大。')
 const direction=q*(v*B-E)>0?'向上':'向下'
 const why=field+'粒子先'+direction+'偏转，'
 if(outcome==='upper'||outcome==='lower')return result(outcome==='upper'?'撞到上极板':'撞到下极板',why+'在 x = '+fmt(x,'mm')+' 处碰到极板，未到达出射窗。')
 const pass=outcome==='pass'
 return result(pass?'偏转后穿窗':'被出射挡板截住',why+'到窗面时偏移量的绝对值为 '+fmt(Math.abs(y),'mm')+'，'+(pass?'小于':'不小于')+'窗口半宽 '+h+' mm。')
}

export const lab={
 title:'速度选择器',
 intro:'拖动橙色滑块调入射速率，观察粒子能否穿过右侧窄窗。向下的箭头表示电场，叉号表示垂直向里的磁场。切到正面，沿刻尺读轨迹，向上偏移为正。',
 rule:'粒子水平向右入射，受力 F = q(E + v × B)。入射瞬间，竖直合力为 q(vB − E)。两个场都开启时，v = E/B 的粒子沿中线匀速直行。其余粒子在随 E/B 向右运动的参考系中做圆周运动。窗有一定宽度，弯曲的轨迹也可能穿窗。',
 limit:'理想点粒子的比荷大小取 10⁸ C/kg，忽略重力和边缘场。场长 120 mm，两极板离中线各 30 mm。到达窗面时，偏移绝对值严格小于出射半宽才算通过。首次碰板或到达窗面就定格。每播放 1 秒对应 0.5 μs。仅在两场同时开启时列出直行速率，读数最多保留三位小数。',
 source:['OpenStax《大学物理》第 2 卷 11.6 节，例 11.8 速度选择器','https://openstax.org/books/university-physics-volume-2/pages/11-6-the-hall-effect'],
 slots,presets:[
  {name:'高速上偏',values:[1,4,3,3,1]},
  {name:'沿中线直行',values:[1,3,3,3,1]},
  {name:'换负电荷',values:[2,4,3,3,1]},
  {name:'只有电场',values:[1,4,3,0,1]},
  {name:'只有磁场',values:[1,4,0,3,1]}
 ],solve,create
}

const scale=.05,left=-3,right=3,axis=.55,back=-.36,depth=.098

function consolePanel(p,values,control,fixed){
 const {box,soft,cyl,text,pack,steel,marine,ink,mat,basic}=p
 const orange=mat('#ff8b22'),ice=basic('#f7fcff')
 const panel=(slot,x,width,lift=0)=>{
  const g=control(slot,slots[slot].name,[x,-1.815,back])
  fixed.push(g)
  soft([width,1.05,.313+lift],marine,[0,0,(.313+lift)/2],g,.068)
  soft([width-.084,.966,.065],ink,[0,0,.3455+lift],g,.032)
  return g
 }
 for(const slot of [2,3]){
  const isE=slot===2,index=values[slot],g=panel(slot,isE?-3.08:3.08,2.16)
  const color=isE?'#ff9468':'#54dfe5'
  text((isE?'E  ':'B  ')+slots[slot].options[index],1.88,.299,[0,.226,.382],g,color)
  const hot=basic(color),n=slots[slot].options.length-1
  for(let j=0;j<=n;j++){
   const key=control(slot,slots[slot].name+j,[1.68*(j/n-.5),-.173,.378],g)
   key.userData.value=j
   const w=isE?.24:.288
   soft([w,.334,.079],index===j?ice:marine,[0,0,.0395],key,.033)
   soft([w-.042,.287,.049],j&&j<=index?hot:ink,[0,0,.1035],key,.024)
   if(!j)text('0',.152,.215,[0,0,.131],key)
   if(index===j)cyl('z',.028,.015,ice,[0,.206,.0075],key)
  }
 }
 // Raise the speed console and grip clear of the two electrodes when
 // looking down the bench. A shoe behind the knob straddles the track.
 const lift=.195,gripZ=.54,trackZ=back+lift+.457,speed=panel(1,0,3.87,lift)
 const front=p.group([0,0,lift],speed)
 text('v   '+slots[1].options[values[1]],1.74,.307,[0,.236,.382],front,'#ffce78')
 for(const sign of [-1,1]){
  text(sign<0?'20':'100',.521,.229,[sign*1.639,.236,.382],front)
  box([.069,.199,.112],steel,[sign*1.8445,-.21,.434],front)
 }
 box([3.62,.113,.079],steel,[0,-.21,.4175],front)
 const stops=speeds.map((v,i)=>{
  const x=.41*(i-4)
  box([.025,.085,.009],ice,[x,-.046,.3825],front)
  return new T.Vector3(x,-2.025,gripZ)
 })
 const grip=control(1,'速率手柄',stops[values[1]])
 grip.userData.slide=true
 const stem=gripZ-.111-trackZ
 box([.199,.194,stem],marine,[0,0,-.111-stem/2],grip)
 for(const s of [-1,1])box([.199,.036,.065],marine,[0,s*.079,trackZ-gripZ-.0325],grip)
 soft([.306,.395,.222],orange,[0,0,0],grip,.048)
 for(const x of [-.068,0,.068])box([.022,.219,.014],ice,[x,0,.118],grip)
 pack(grip)
 return stops
}

const top=axis+gap*scale,bottom=axis-gap*scale
const X=x=>left+scale*x,Y=y=>axis+scale*y
const amber='#ffbb38',mint='#5bffd9'
function chamber(p,beam,control,fixed){
 const {group,box,soft,cyl,ring,shape,text,mat,basic,ink,steel,marine,rubber,pack}=p
 const base=group(),navy=mat('#183952',1,.36,.35)
 named(soft([8.62,4.93,.364],navy,[0,0,back-.29],base,.116),'底座')
 soft([8.53,4.84,.058],marine,[0,0,back-.079],base,.028)
 named(soft([8.42,4.73,.05],ink,[0,0,back-.025],base,.024),'观测板')
 for(const x of [-3.52,3.52])soft([.792,.148,1.263],rubber,[x,-2.539,-.172],base,.052)
 // The retaining strips land directly opposite the electrode fasteners.
 for(const s of [-1,1]){
  const y=axis+s*1.64
  box([5.992,.205,.026],marine,[0,y,back-.485],base)
  for(const x of [-2.886,2.886]){
   cyl('z',.078,.018,steel,[x,y,back-.507],base,.078,18)
   cyl('z',.041,.012,navy,[x,y,back-.522],base,.041,6)
  }
 }
 const grid=basic('#193955'),line=basic('#698ba2')
 for(let i=1;i<12;i++)box([.011,3,.004],grid,[X(i*10),axis,back+.002],base)
 for(const j of [-2,-1,1,2])box([6,.011,.004],grid,[0,Y(j*10),back+.006],base)
 for(let i=0;i<24;i++)box([.144,.022,.004],line,[X(5*i+2.5),axis,back+.006],base)
 for(let i=0;i<=24;i++){
  const x=X(i*5),h=i%4?.059:.102
  box([.015,h,.007],line,[x,bottom+h/2,back+.0115],base)
  if(i%4===0)text(String(i*5),.41,.192,[x+(i===0?.104:i===24?-.19:0),bottom+.207,back+.02],base,'#b8d3e6')
 }
 fixed.push(base)
 const e=control(2,'电场区',[0,axis,back+.05])
 const sign=basic('#fff8de'),off=mat('#53748c')
 for(const side of [-1,1]){
  const y=side*1.64,metal=beam.E?side>0?mat('#ee5e3a'):mat('#3384c3'):off
  named(box([6,.28,.613],steel,[0,y,.2565],e),side>0?'上极板':'下极板')
  soft([6,.28,.05],metal,[0,y,.588],e,.024)
  if(beam.E)for(let j=-4;j<=4;j++){
   box([.148,.033,.008],sign,[j*.65,y,.617],e)
   if(side>0)box([.033,.144,.008],sign,[j*.65,y,.625],e)
  }
  for(const x of [-2.886,2.886]){
   cyl('z',.073,.018,steel,[x,y,.622],e)
   cyl('z',.039,.009,navy,[x,y,.6355],e,.039,6)
  }
 }
 if(beam.E){
  const red=basic('#ed885c')
  const arrow=new T.Shape([[-.019,.258],[.019,.258],[.019,-.117],[.099,-.117],
   [0,-.276],[-.099,-.117],[-.019,-.117]].map(pt=>new T.Vector2(...pt)))
  for(let i=-2;i<=2;i++)for(const y of [-.677,.677])shape(arrow,.012,red,[i,y,0],e,0)
 }
 fixed.push(e)
 if(beam.B){
  const b=control(3,'磁场区',[0,axis,back+.047]),teal=basic('#34a3b6')
  for(let i=0;i<6;i++)for(const y of [-.959,-.433,.433,.959]){
   const x=i-2.5
   ring('z',.107,.012,teal,[x,y,0],b,24)
   for(const dir of [-1,1])box([.15,.023,.008],teal,[x,y,.008*dir],b).rotation.z=dir*Math.PI/4
  }
  pack(b)
 }
}

function source(p,beam,control,fixed){
 const {box,soft,cyl,mesh,face,text,pack,mat,basic,white,marine,steel,gold,ink}=p
 const x=-3.616,blue=mat('#193952'),hot=basic(beam.q>0?amber:mint)
 const g=control(0,slots[0].name,[x,axis,depth])
 soft([.715,.603,.15],marine,[-.182,0,-.383],g,.038)
 soft([.613,.694,.616],white,[-.182,0,0],g,.073)
 soft([.475,.3,.068],blue,[-.182,0,.342],g,.034)
 if(beam.q){
  box([.209,.048,.009],hot,[-.182,0,.3805],g)
  if(beam.q>0)box([.048,.212,.009],hot,[-.182,0,.3895],g)
 }else text('关',.235,.228,[-.182,0,.38],g)
 cyl('x',.268,.093,marine,[-.535,0,0],g)
 // Keep the bore clear up to the launch plane, including the first frame.
 let edge=.1245
 const collar=.287,segments=40
 for(const [r,w,m] of [[.309,.087,blue],[collar,.049,steel],[.309,.065,blue],
  [collar,.049,steel],[.264,.072,gold],[.207,.093,marine],[.176,.0765,gold]]){
  const section=[[.136,0],[r,0],[r,w],[.136,w],[.136,0]].map(pt=>new T.Vector2(...pt))
  mesh(new T.LatheGeometry(section,segments),m,[edge,0,0],g).rotation.z=-Math.PI/2
  edge+=w
 }
 // Seat both standoffs against four actual collar facets. Keep the backs
 // flat on the mounting pads and the indexed geometry in the normal batch.
 const reach=.3605
 const seat=new T.BoxGeometry(.042,.173,.147,1,4,1)
 const points=seat.attributes.position
 for(let i=0;i<points.count;i++){
  if(points.getZ(i)<0)continue
  const angle=Math.round(points.getY(i)*4/.173)*2*Math.PI/segments
  points.setXYZ(i,points.getX(i),collar*Math.sin(angle),reach-collar*Math.cos(angle))
 }
 seat.computeVertexNormals()
 for(const dx of [.236,.35]){
  mesh(seat,marine,[dx,0,-reach],g)
  box([.074,.216,.024],blue,[dx,0,-.446],g)
 }
 pack(g)
 const controls=control(0,'电荷选择',[x,1.735,back])
 soft([1.093,1.17,.36],marine,[0,0,.18],controls,.062)
 soft([1.013,1.091,.055],ink,[0,0,.3875],controls,.026)
 text(beam.q?beam.q>0?'正电荷':'负电荷':'源关闭',.919,.261,[0,.261,.42],controls)
 for(const sign of [-1,1]){
  const index=sign>0?1:2,selected=beam.q===sign
  const key=control(0,'电荷键'+index,[-sign*.235,-.176,.415],controls)
  key.userData.value=index
  const color=basic(sign>0?amber:mint)
  cyl('z',.208,.071,selected?color:steel,[0,0,.0355],key)
  cyl('z',.169,.082,blue,[0,0,.112],key)
  box([.198,.038,.011],color,[0,0,.1585],key)
  if(sign>0)box([.038,.198,.011],color,[0,0,.1695],key)
 }
 const meter=named(p.group([x,-.648,back]),'飞行计时器')
 fixed.push(controls,meter)
 soft([1.093,1.147,.356],marine,[0,0,.178],meter,.052)
 soft([1.014,1.064,.064],ink,[0,0,.388],meter,.029)
 text('时间 / μs',.896,.241,[0,.314,.424],meter)
 const display=face(.936,.32,()=>{},[0,.019,.425],meter,0,0,0,240)
 const state=face(.894,.226,()=>{},[0,-.308,.425],meter,0,0,0,240)
 if(!display)return ()=>{}
 function write(plane,value,color){
  const map=plane.material.map,{width:w,height:h}=map.image,c=map.image.getContext('2d')
  c.clearRect(0,0,w,h)
  c.fillStyle=color;c.font='bold '+Math.floor(h*.86)+'px sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.fillText(value,w/2,h*.521,w*.98)
  map.needsUpdate=true
 }
 let previous
 const finish={off:'待发射',pass:'已穿窗',upper:'撞上板',lower:'撞下板',screen:'被挡住'}
 return t=>{
  const done=t===beam.time
  const status=done?finish[beam.outcome]:'飞行中'
  if(previous!==status)write(state,status,!beam.q?'#acc2d6':done&&beam.outcome!=='pass'?'#ff9668':mint)
  previous=status
  write(display,beam.q?t.toFixed(3):'—','#fff9ec')
 }
}

function windowScale(p,beam,control,fixed){
 const {box,soft,shape,text,basic,marine,steel,ink}=p
 const frame=control(4,slots[4].name,[3.686,axis,back])
 soft([.97,3.565,.454],marine,[0,0,.227],frame,.049)
 soft([.891,3.489,.038],ink,[0,0,.473],frame,.019)
 text('y / mm',.739,.223,[.061,1.618,.496],frame)
 text('±'+beam.h+' mm',.739,.223,[.061,-1.615,.496],frame,'#84fce1')
 const zero=basic('#7fffe0'),light=basic('#bfd6e6')
 for(let j=-30;j<=30;j+=2){
  const major=j%10===0,w=major?.26:.111
  named(box([w,.018,.008],j?light:zero,[-.364+w/2,j*scale,.496],frame),'纵刻'+j)
  if(major&&Math.abs(j)<30)text(String(j),.454,.219,[.154,j*scale,.501],frame)
 }
 const gate=control(4,'出射窗',[right,axis,back])
 const lip=scale*beam.h,L=gap*scale-lip,center=lip+L/2
 const stripe=basic('#f8c975')
 for(const sign of [-1,1]){
  const y=sign*center
  named(box([.176,L,.613],steel,[.088,y,.3065],gate),sign>0?'上挡板':'下挡板')
  soft([.176,L,.055],marine,[.088,y,.6405],gate,.023)
  box([.124,.053,.014],stripe,[.088,sign*(lip+.046),.675],gate)
  for(let i=0;i<3;i++)box([.112,.022,.013],light,[.088,y+(i-1)*.066,.6745],gate)
  for(const dy of [-.354,.354])box([.025,.108,.31],steel,[.1885,y+dy,.192],gate)
 }
 // Keep the slide rail on the scale's own visible layer. Contact probes
 // enter through the scale branch without visiting the root batches.
 fixed.push(...frame.children,...gate.children)
 box([.052,3.24,.025],steel,[-.412,0,.5045],frame)
 const flag=new T.Shape([[0,0],[.161,.085],[.161,-.085]].map(pt=>new T.Vector2(...pt)))
 const pointer=named(shape(flag,.048,basic(beam.q>0?amber:mint),[.204,0,.583],gate,0),'偏移指针')
 box([.049,.04,.042],marine,[.07,0,-.045],pointer)
 pointer.visible=!!beam.q
 return pointer
}

// Make the trail from circular cross sections of the analytic orbit.
// Only the end ring moves during a seek. Clip the visible stroke (a
// magnified point charge) flush with the metal at a grazing impact.
function trail(p,beam,material){
 const count=256,sides=10,index=[]
 const positions=new T.BufferAttribute(new Float32Array(3*(count+1)*sides),3)
 const geometry=new T.BufferGeometry()
 function station(i,point){
  const {x,y,vx,vy}=point,a=Math.atan2(vy,vx)
  for(let j=0;j<sides;j++){
   const phi=2*Math.PI*j/sides,r=.033*Math.cos(phi)
   positions.setXYZ(i*sides+j,T.MathUtils.clamp(X(x)-r*Math.sin(a),left,right),
    T.MathUtils.clamp(Y(y)+r*Math.cos(a),bottom,top),depth+.033*Math.sin(phi))
  }
 }
 for(let i=0;i<=count;i++){
  station(i,beam.at(beam.time*i/count))
  if(i===count)break
  for(let j=0;j<sides;j++){
   const a=i*sides+j,b=i*sides+(j+1)%sides
   index.push(a,b,a+sides,b,b+sides,a+sides)
  }
 }
 geometry.setAttribute('position',positions)
 geometry.setIndex(index)
 const path=named(p.mesh(geometry,material),'粒子轨迹')
 let previous=0
 return (u,point)=>{
  const last=Math.ceil(count*u)
  if(previous&&previous!==last)station(previous,beam.at(beam.time*previous/count))
  if(last)station(last,point)
  previous=last
  positions.needsUpdate=true
  geometry.setDrawRange(0,last*sides*6)
  path.visible=last>0
 }
}

function create(values){
 const k=makeKit(),{root}=k,p=workshop(k)
 const beam=flight(values),duration=beam.time*slow
 const control=(slot,name,position,parent)=>{
  const g=named(p.group(position,parent),name)
  g.userData.slot=slot
  return g
 }
 const fixed=[],stops=consolePanel(p,values,control,fixed)
 chamber(p,beam,control,fixed)
 const timer=source(p,beam,control,fixed),pointer=windowScale(p,beam,control,fixed)
 batchFixed(root,fixed,'选择器固定件')
 if(!beam.q){
  timer(0)
  return {root,duration,stops,update(){}}
 }
 const color=p.basic(beam.q>0?amber:mint)
 const show=trail(p,beam,color)
 const particle=named(p.group(),'粒子')
 const core=named(p.ball(.102,p.basic('#fffcd9'),[0,0,0],particle),'粒子亮点')
 const vertices=core.geometry.attributes.position,original=vertices.clone()
 // A sighting ring in front of the scale stays visible even at contact.
 named(p.ring('z',.151,.021,color,[0,0,.376-depth],particle),'示踪环')
 function update(t){
  const u=T.MathUtils.clamp(t/duration,0,1),now=beam.time*u
  const point=beam.at(now),x=X(point.x),y=Y(point.y)
  particle.position.set(x,y,depth)
  pointer.position.y=y-axis
  for(let i=0;i<vertices.count;i++){
   vertices.setXY(i,Math.min(right-x,original.getX(i)),T.MathUtils.clamp(original.getY(i),bottom-y,top-y))
  }
  vertices.needsUpdate=true
  show(u,point)
  timer(now)
 }
 update(0)
 return {root,duration,stops,update}
}
