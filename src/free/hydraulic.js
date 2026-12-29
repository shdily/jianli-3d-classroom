import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {batchRigidParts} from '../batches.js'
import {named,workshop} from '../instrument-parts.js'

const inputs=[0,3,4,6],outputs=[0,4,6,8,12],weights=[0,48,96,144,192]
const strokes=[2,4,6,8],speeds=[1,2,4]
const area=a=>a?a+' cm²':'未装'
const slots=[
 {name:'输入活塞面积',options:inputs.map(area)},
 {name:'输出活塞面积',options:outputs.map(area)},
 {name:'载荷重力',options:weights.map(w=>w?w+' N':'空载')},
 {name:'下压行程',options:strokes.map(s=>s+' cm')},
 {name:'下压速度',options:speeds.map(v=>v+' cm/s')}
]
const fmt=(n,unit)=>Math.round(n*1000)/1000+' '+unit
function measure([i,j,k,l,m]){
 const input=inputs[i],output=outputs[j],weight=weights[k],stroke=strokes[l],speed=speeds[m]
 const setup={input,output,weight,stroke,speed}
 if(!input||!output)return {...setup,duration:0}
 // Areas in cm², distances in cm. 1 N/cm² = 10 kPa.
 const pressure=10*weight/output,force=weight*input/output,volume=input*stroke
 return {...setup,pressure,force,volume,rise:volume/output,velocity:speed*input/output,
  duration:stroke/speed,work:force*stroke/100,power:force*speed/100}
}
function solve(values){
 const {input,output,weight,stroke,pressure,force,volume,rise,velocity,duration,work,power}=measure(values)
 const fields=['液体压强','下压力','上升高度','提升用时']
 const results=duration?[fmt(pressure,'kPa'),fmt(force,'N'),fmt(rise,'cm'),fmt(duration,'s')]:[]
 const readings=fields.map((name,index)=>[name,results[index]??'—'])
 if(!duration){
  const missing=[!input&&'输入活塞',!output&&'输出活塞'].filter(Boolean)
  return {readings,headline:'待装配',detail:'装上'+missing.join('和')+'，两缸密封后自动注液并放上所选载荷。'}
 }
 const headline=!weight?'空载，表压为零':input===output?'两侧用力和位移相等':input<output?'省力，上升距离小于下压距离':'费力，上升距离大于下压距离'
 const detail='下压 '+fmt(stroke,'cm')+'，排液体积 '+fmt(volume,'cm³')+'。托盘以 '+fmt(velocity,'cm/s')+
  ' 上升，托力为 '+fmt(weight,'N')+'。输入功 '+fmt(work,'J')+'，输出功 '+fmt(work,'J')+'，功率 '+fmt(power,'W')+'。'
 return {readings,headline,detail}
}
export const lab={
 title:'液压升降台',clockScale:1,
 intro:'点击左右缸体换活塞，点击托盘换载荷。拖动左尺旁的橙色手柄设定行程。切到正面，沿左尺向下、右尺向上读指针，每小格 1 cm。白点显示液体流向。',
 rule:'帕斯卡原理指出，密闭液体能把外加的压强变化传到各处。忽略液体自重时，两侧表压相等，p＝F₁/S₁＝F₂/S₂。左缸排出的液体恰好进入右缸，S₁x＝S₂h。因此输出活塞面积加倍，举起同一载荷只需一半的力，同样下压距离也只能升高一半。两侧做功相等，F₁x＝F₂h。',
 limit:'外部机构带动左活塞匀速下压，省略起停过程。液体不可压缩、无泄漏，忽略流动损失、摩擦及液体、活塞和托盘自重。压强以大气压为零点。缸径按同一比例放大。两条力尺的满量程都是 300 N。读数表示整段行程的结果，最多保留三位小数。',
 source:['OpenStax《大学物理》第一卷 14.3 帕斯卡原理与液压系统','https://openstax.org/books/university-physics-volume-1/pages/14-3-pascals-principle-and-hydraulics'],
 slots,presets:[
  {name:'省一半力',values:[2,3,2,3,1]},
  {name:'等面积',values:[2,1,2,3,1]},
  {name:'换取位移',values:[3,1,2,3,1]},
  {name:'四倍增力',values:[1,4,2,3,1]},
  {name:'空台',values:[0,0,0,0,0]}
 ],
 solve,create
}

// Distances along both axes of travel have one scale. The bores use a
// separate, common radial scale to show the area ratio through the glass.
const cm=.13,radial=.46,X=2.245,deck=-2.02,floor=-1.55,low=-1.34,cap=.54
const bore=.138,wall=.174,elbow=.221,lineY=-1.812
const sides=[-1,1],zero=s=>cap+.075+(s<0?8*cm:0)
const sensorZ=-.67,receiverY=.262,bend=.142,tap=.069,throat=.047

// Round pressure take-off on the back of the clear horizontal run. Both
// skins meet the branch at matching points on the cylinder intersection.
function pressureTee(radius,neck,half){
 const n=12,pi=Math.PI
 const surface=(rows,cols,point)=>{
  const xyz=[],normals=[],indices=[]
  for(let i=0;i<rows;i++)for(let j=0;j<=cols;j++){
   const [x,y,z,nx,ny,nz]=point(i,j)
   const p=xyz.length/3
   xyz.push(x,y,z);normals.push(nx,ny,nz)
   if(i&&j)indices.push(p-cols-2,p-1,p,p-cols-2,p,p-cols-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setIndex(indices)
  return g
 }
 const run=surface(n+3,48,(i,j)=>{
  const x=i===0?-half:i===n+2?half:-neck*Math.cos((i-1)*pi/n)
  const edge=Math.asin(Math.sqrt(Math.max(0,neck**2-x**2))/radius)
  const a=edge+(2*pi-2*edge)*(1-j/48)
  return [x,radius*Math.sin(a),-radius*Math.cos(a),0,Math.sin(a),-Math.cos(a)]
 })
 const branch=surface(n+3,2*n,(i,j)=>{
  const t=j*pi/n,a=Math.min(n,Math.max(0,i-1))*pi/(2*n)
  const u=Math.cos(t),v=Math.sin(t),r=bend-neck*v
  const y=i===n+2?receiverY:lineY+bend-r*Math.cos(a)
  const z=i===0?-Math.sqrt(radius**2-(neck*v)**2):sensorZ+bend-r*Math.sin(a)
  return [neck*u,y,z,u,v*Math.cos(a),v*Math.sin(a)]
 })
 return {run,branch}
}

// Copy the rear fillet from the flat span of the case. In section the
// saddle wraps around this edge, while its underside covers the full post.
function gaugeSaddle(housing,flatX,baseY){
 const edge=new Map(),p=housing.geometry.attributes.position
 for(let j=0;j<p.count;j++){
  if(Math.abs(p.getX(j)-flatX)>1e-6||p.getY(j)>=0||p.getZ(j)>=0)continue
  edge.set(-housing.position.z-p.getZ(j),housing.position.y+p.getY(j))
 }
 const rim=[...edge].sort(([a],[b])=>a-b)
 const [back,y]=rim.at(-1)
 const path=[...rim,[back,y+.05],[.582,y+.05],[.594,y+.038],[.594,baseY+.012],
  [.582,baseY],[.265,baseY],[.247,baseY+.018],[.247,rim[0][1]]]
 const profile=new T.Shape(path.map(([u,v])=>new T.Vector2(u,v)))
 const shell=new T.ExtrudeGeometry(profile,{depth:.348,bevelEnabled:false})
 return mergeVertices(shell.translate(0,0,-.174).rotateY(Math.PI/2))
}

// Each set has a single rigid parent. The instance transforms stay local
// when the tray travels, while the named originals remain pickable.
function fixedSet(root,items){
 batchRigidParts({root},{traverse:visit=>items.forEach(visit)})
}

// The socket and the clamp follow the facets of the case and pressure line.
function gaugeFittings(){
 const arc=(r,n,y)=>[-2,-1,0,1,2].map(i=>{
  const a=i*2*Math.PI/n
  return new T.Vector2(r*Math.sin(a),y+r*Math.cos(a))
 })
 const rim=arc(.881,64,0).map(p=>new T.Vector2(p.x,1.239-p.y))
 const shoulder=.337,edge=arc(.09,24,sensorZ),back=edge[0].y
 const pad=(profile,depth)=>new T.ExtrudeGeometry(new T.Shape(profile),{depth,bevelEnabled:false}).translate(0,0,-depth/2)
 const socket=pad([...rim,new T.Vector2(rim.at(-1).x,shoulder),new T.Vector2(rim[0].x,shoulder)],.276)
 const clamp=pad([...edge,new T.Vector2(.2205,back),new T.Vector2(.2205,-.532),
  new T.Vector2(-.2205,-.532),new T.Vector2(-.2205,back)],.134).rotateX(Math.PI/2)
 return {socket,clamp,back,shoulder}
}

function create(values){
 const {input,output,weight,stroke,speed,pressure,force,duration}=measure(values)
 const kit=makeKit(),{root}=kit
 const {group,mesh,box,soft,cyl,shape,sleeve,ring,bolt,ball,mat,basic,text,pack,
  marine,steel,chrome,rubber,white,gold}=workshop(kit)
 const tag=(o,i)=>{o.userData.slot=i;return o}
 const navy=mat('#102f4a',1,.36,.26),face=mat('#0b2339'),ink=basic('#17344d')
 const orange=mat('#ff7726',1,.27,.28),teal=mat('#00b6a0',1,.31,.24)
 const amber=basic('#ffaf44'),mint=basic('#48ffdb'),ice=basic('#e1f5ff'),blue=basic('#39627d')
 const oil=mat('#008bd4',.84,.11,.2),glass=mat('#79cae4',.115,.2,.12)
 const frame=named(group(),'机架'),stationary=[]
 named(soft([8.54,.52,2.24],navy,[0,deck-.26,0],frame,.082),'底座')
 for(const s of sides)for(const t of sides)cyl('y',.167,.076,rubber,[s*3.786,deck-.558,t*.76],frame)
 const labels=[input?'左 '+area(input):'安装左缸',output?'右 '+area(output):'安装右缸',
  weight?'载荷 '+weight+' N':'空载','行程 '+stroke+' cm',speed+' cm/s']
 for(const [i,label] of labels.entries()){
  const key=tag(named(group([(i-2)*1.658,deck-.259,1.12]),slots[i].name),i)
  stationary.push(soft([1.565,.422,.069],marine,[0,0,.0345],key,.03))
  soft([1.511,.37,.024],face,[0,0,.081],key,.012)
  stationary.push(box([.047,.205,.01],i===1||i===2?mint:amber,[-.664,0,.098],key))
  text(label,1.205,.25,[.059,0,.098],key)
 }

 // The gauge stands on feet behind the transparent horizontal connection.
 const panel=named(group(),'仪表')
 const size=[2.194,3.704,.644],fillet=.108
 const housing=named(soft(size,navy,[0,.508,-.21],panel,fillet),'表壳')
 const postBase=deck+.086,postTop=deck+.6
 const saddle=gaugeSaddle(housing,size[0]/2-fillet,postTop)
 for(const s of sides){
  soft([.54,.086,.524],marine,[s*.759,deck+.043,-.427],panel,.038)
  cyl('y',.127,postTop-postBase,steel,[s*.759,(postTop+postBase)/2,-.427],panel)
  mesh(saddle,marine,[s*.759,0,0],panel)
 }
 // Back of the dial case and the receiver for the pressure line.
 named(cyl('z',.881,.276,marine,[0,1.239,sensorZ],panel,.881,64),'后表盘壳')
 cyl('z',.802,.032,steel,[0,1.239,-.824],panel,.843,64)
 cyl('z',.698,.016,navy,[0,1.239,-.848],panel,.698,64)
 for(let i=0;i<8;i++){
  const a=(i+.5)*Math.PI/4
  bolt([.761*Math.cos(a),1.239+.761*Math.sin(a),-.846],panel,.029).rotation.y=Math.PI
 }
 const collar=(axis,r,h,m,p,end=r)=>{
  const path=[[tap,0],[r,0],[end,h],[tap,h],[tap,0]]
  const g=new T.LatheGeometry(path.map(([a,b])=>new T.Vector2(a,b-h/2)),24)
  const o=mesh(g,m,p,panel)
  if(axis==='z')o.rotation.x=Math.PI/2
  return o
 }
 const {socket,clamp,back,shoulder}=gaugeFittings()
 named(cyl('y',.117,shoulder-receiverY,steel,[0,(receiverY+shoulder)/2,sensorZ],panel,.135,6),'测压接头')
 named(mesh(socket,steel,[0,0,sensorZ],panel),'测压接头座')
 collar('y',.091,.043,gold,[0,receiverY-.0215,sensorZ])
 // The rear clamp holds the tube clear of the instrument housing.
 named(mesh(clamp,marine,[0,-.988,0],panel),'抱箍支座')
 for(const s of sides)bolt([s*.164,-.988,back-.006],panel,.031).rotation.y=Math.PI
 named(collar('y',.09,.132,steel,[0,-.988,sensorZ]),'测压管抱箍')
 collar('z',.095,.113,marine,[0,lineY,-.232],.087)
 collar('z',.1,.045,gold,[0,lineY,-.311])
 soft([2.073,1.444,.07],marine,[0,-.558,.147],panel,.035)
 soft([1.998,1.361,.028],face,[0,-.558,.196],panel,.014)
 for(const s of sides)for(const t of sides)bolt([s*.963,.508+t*1.718,.118],panel,.04)
 const dial=named(group([0,1.239,.112],panel),'压强表')
 cyl('z',1.041,.105,steel,[0,0,.0525],dial)
 cyl('z',.979,.038,white,[0,0,.124],dial)
 ring('z',1.004,.024,chrome,[0,0,.129],dial)
 const angle=n=>(210-n/2)*Math.PI/180
 for(let j=0;j<=24;j++){
  const a=angle(j*20),x=Math.cos(a),y=Math.sin(a),major=j%6===0,r=major?.606:.639
  const tick=box([major?.123:.057,major?.034:.019,.008],ink,[x*r,y*r,.147],dial)
  tick.rotation.z=a
  if(major)text(String(j*20),.282,.176,[x*.811,y*.811,.154],dial,'#143754')
 }
 text('表压 / kPa',.934,.199,[0,-.713,.155],dial,'#31546a')
 if(duration){
  cyl('z',.035,.0125,navy,[0,0,.14925],dial,.035,24)
  const pointer=named(group([0,0,.166],dial),'表针')
  pointer.rotation.z=angle(pressure)
  const hand=new T.Shape([new T.Vector2(-.14,-.052),new T.Vector2(-.14,.052),new T.Vector2(.596,0)])
  shape(hand,.021,basic('#ef4e22'),[0,0,0],pointer,0)
 }
 cyl('z',.112,.0385,navy,[0,0,.19575],dial)
 cyl('z',.062,.021,chrome,[0,0,.2255],dial)
 const digits=named(group([0,-.411,.143],dial),'压强读数')
 soft([.626,.275,.014],navy,[0,0,.007],digits,.007)
 text(duration?String(pressure):'—',.512,.235,[0,0,.017],digits,'#7affeb')
 for(const [j,value] of [force,weight].entries()){
  const y=-.127-j*.631
  text(j?'向上托力':'向下压力',.99,.221,[-.392,y,.217],panel,j?'#63f9de':'#ffbb62')
  text(duration?fmt(value,'N'):'—',.701,.241,[.55,y,.217],panel)
  const span=1.759
  named(box([span,.107,.012],blue,[0,y-.206,.216],panel),'力量程'+j)
  if(duration&&value){
   const length=span*value/300
   named(box([length,.107,.012],j?mint:amber,[(length-span)/2,y-.206,.228],panel),'力条'+j)
  }
  for(let i=0;i<=6;i++)box([.015,.038,.012],ice,[(i/6-.5)*span,y-.306,.216],panel)
 }
 pack(dial)
 pack(panel)
 const stops=strokes.map(n=>new T.Vector3(-4.051,zero(-1)-n*cm,.43))
 for(const s of sides){
  const left=s<0,name=left?'左':'右',accent=left?amber:mint
  const tower=group([s*3.769,0,.138],frame)
  soft([.854,.095,.867],marine,[0,deck+.0475,0],tower,.039)
  named(soft([.823,4.44,.396],navy,[0,.295,0],tower,.064),name+'尺座')
  soft([.766,2.241,.037],face,[0,1.341,.2165],tower,.018)
  text('cm',.408,.204,[0,2.389,.24],tower)
  for(let j=0;j<=(left?8:12);j++){
   const y=zero(s)+s*j*cm,major=j%2===0
   const tick=named(box([major?.198:.11,major?.022:.014,.011],major?ice:blue,
    [-s*(major?.263:.307),y,.2405],tower),name+'刻'+j)
   stationary.push(tick)
   if(major){
    const num=text(String(j),.228,.192,[s*.005,y,.252],tower)
    if(left&&j)for(const o of [tick,num])if(o)Object.assign(o.userData,{slot:3,value:j/2-1})
   }
  }
  if(left){
   text('下压',.589,.241,[0,2.085,.24],tower,'#ffb64b')
   box([.063,1.11,.021],marine,[-.282,1.005,.2455],tower)
   const slider=tag(named(group(stops[values[3]].toArray()),'行程手柄'),3)
   slider.userData.slide=true
   soft([.235,.211,.086],orange,[0,0,.007],slider,.028)
   for(const dy of [-.036,0,.036])box([.134,.014,.011],amber,[0,dy,.0555],slider)
   pack(slider)
  }else text('上升',.574,.216,[0,.367,.24],tower,'#5dffe1')
  const slot=left?4:2
  text(left?'速度':'载荷',.582,.232,[0,.03,.212],tower,left?'#ffbb62':'#63f9de')
  const choices=left?speeds:weights
  for(const [j,n] of choices.entries()){
   const key=tag(named(group([0,left?-.405-j*.523:-.292-j*.341,.198],tower),name+'按钮'+j),slot)
   key.userData.value=j
   const active=values[slot]===j,h=left?.433:.306
   stationary.push(soft([.697,h,.063],active?accent:marine,[0,0,.0315],key,.031))
   soft([.629,h-.06,.028],face,[0,0,.077],key,.014)
   text(left?n+' cm/s':n?n+' N':'空载',.56,.192,[0,0,.097],key)
  }
 }
 pack(frame)
 fixedSet(root,stationary)
 const movers=[]
 // A through-bore in each bottom flange leads to a quarter-turn elbow.
 // The central span and both bends share their inner and outer radii.
 const pipe=named(group(),'连通管'),half=X-elbow
 function span(radius,neck,material){
  const {run,branch}=pressureTee(radius,neck,half)
  const straight=mesh(run,material,[0,lineY,0],pipe)
  mesh(branch,material,[0,0,0],panel)
  const curve=new T.TorusGeometry(elbow,radius,48,24,Math.PI/2)
  for(const side of sides){
   const bend=mesh(curve,material,[side*half,lineY+elbow,0],pipe)
   if(side<0)bend.rotation.z=Math.PI
   else bend.rotation.x=Math.PI
  }
  return straight
 }
 const plumbing=mat('#68bcda',.26,.24,.13)
 named(span(wall,tap,plumbing),'外管')
 for(const s of sides){
  sleeve('x',wall,.197,.307,marine,[s*(half-.158),lineY,0],pipe)
  for(const d of sides)sleeve('x',.197,.202,.039,gold,[s*(half-.158)+d*.106,lineY,0],pipe)
 }
 if(duration){
  const fluid=mat('#0098d7',.61,.05,.2)
  named(span(bore,throat,fluid),'管内液体')
  // Tracers cross the clear span at mean flow speed Q/A. They wrap
  // under the opaque fittings and seek deterministically in both directions.
  const run=2*(half-.158),ratio=input*radial**2/(Math.PI*bore**2)
  for(let j=0;j<4;j++){
   const dot=named(ball(.053,ice,[0,lineY,0],pipe),'示踪点'+j)
   movers.push(x=>{dot.position.x=(x*cm*ratio+(j+.5)*run/4)%run-run/2})
  }
 }
 pack(pipe)
 for(const s of sides){
  const left=s<0,name=left?'左':'右',index=left?0:1
  const area=left?input:output,accent=left?amber:mint,paint=left?orange:teal
  const body=tag(named(group([s*X,0,0]),name+'缸'),index)
  const r=radial*Math.sqrt((area||4)/Math.PI),port=lineY+elbow
  for(const side of sides)for(const end of sides){
   const x=side*.38*r,z=end*.69*r
   cyl('y',.137,.055,marine,[x,deck+.0275,z],body,.113,24)
   cyl('y',.103,port-deck-.097,steel,[x,(deck+port+.013)/2,z],body,.103,24)
   cyl('y',.11,.042,marine,[x,port-.021,z],body,.128,24)
  }
  named(sleeve('y',bore,r+.092,floor-port,marine,[0,(floor+port)/2,0],body),name+'法兰')
  if(!area){
   cyl('y',r+.025,.075,steel,[0,floor+.0375,0],body)
   text('+',.512,.453,[0,floor+.08,0],body,'#145672',-Math.PI/2)
   pack(body)
   continue
  }
  const top=.409
  const shell=named(sleeve('y',r,r+.048,top-floor,glass,[0,(floor+top)/2,0],body),name+'缸壁')
  shell.renderOrder=2
  // Narrow specular strips leave the liquid boundary and seals visible.
  const strips=[[-.874,.094],[-.715,.032],[1.111,.046]].map(([a,w])=>
   new T.CylinderGeometry(r+.05,r+.05,top-floor-.165,6,1,true,a,w))
  const highlight=mesh(mergeGeometries(strips),basic('#dffaff',.49),[0,(floor+top+.045)/2,0],body)
  highlight.material.forceSinglePass=true
  highlight.renderOrder=3
  highlight.name=name+'缸壁高光'
  sleeve('y',r+.048,r+.091,.071,steel,[0,floor+.0355,0],body)
  named(sleeve('y',r+.048,r+.061,.028,paint,[0,floor+.085,0],body),name+'压圈')
  named(sleeve('y',.148,r+.09,.065,marine,[0,top+.0325,0],body),name+'导向盖')
  named(sleeve('y',.148,.246,.033,steel,[0,top+.0815,0],body),name+'导套')
  sleeve('y',r+.048,r+.067,.035,steel,[0,top-.0175,0],body)
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4
   bolt([(r+.018)*Math.cos(a),top+.071,(r+.018)*Math.sin(a)],body,.035,'y')
  }
  pack(body)
  let liquid
  if(duration){
   cyl('y',bore,floor-port,oil,[0,(floor+port)/2,0],body)
   liquid=named(cyl('y',r,1,oil,[0,0,0],body,r,96),name+'液柱')
   liquid.renderOrder=1
  }
  // The wet face, two seals, fixed-length rod, plate and pointer form a
  // single rigid assembly. Even at full lift the piston clears the head.
  const piston=named(group([0,0,0],body),name+'活塞')
  named(cyl('y',r-.002,.034,steel,[0,.017,0],piston,r-.002,96),name+'底面')
  for(const y of [.047,.117])cyl('y',r-.001,.026,rubber,[0,y,0],piston,r-.001,96)
  cyl('y',r-.003,.044,paint,[0,.082,0],piston)
  named(cyl('y',r-.002,.034,chrome,[0,.147,0],piston,r-.002,96),name+'顶面')
  const length=cap-low
  named(cyl('y',.141,length-.164,chrome,[0,(length+.164)/2,0],piston),name+'杆')
  named(sleeve('y',.141,.23,.019,steel,[0,.1735,0],piston),name+'下轴肩')
  named(sleeve('y',.141,.236,.024,navy,[0,length-.012,0],piston),name+'上轴肩')
  const tray=tag(named(group([0,length,0],piston),left?'压板':'托盘'),left?4:2)
  named(soft([1.668,.11,1.38],paint,[0,.055,0],tray,.033),name+'平台')
  soft([1.584,.04,1.303],navy,[0,.13,0],tray,.019)
  // Capture the pointer tail in a shoe on the moving platform. The
  // leading edge remains clear of the ruler along the whole stroke.
  named(box([.074,.084,.132],navy,[s*.871,.067,.422],tray),name+'针座')
  bolt([s*.871,.067,.494],tray,.025)
  const needle=named(group([s*(3.406-X),.075,.422],tray),name+'针')
  const arrow=new T.Shape([[0,0],[-.154,.078],[-.154,.028],[-.253,.028],[-.253,-.028],[-.154,-.028],[-.154,-.078]]
   .map(([x,y])=>new T.Vector2(s*x,y)))
  shape(arrow,.048,accent,[0,0,0],needle,0)
  if(left){
   cyl('y',.407,.086,steel,[0,.193,0],tray)
   cyl('y',.556,.091,orange,[0,.2815,0],tray,.623)
   cyl('y',.623,.127,orange,[0,.3905,0],tray,.585)
   cyl('y',.513,.024,rubber,[0,.466,0],tray)
   for(const rad of [.155,.289,.425])ring('y',rad,.011,steel,[0,.489,0],tray)
   text('下压',.662,.132,[0,.055,.696],tray,'#152d3b')
  }else if(duration){
   const blocks=[]
   for(let j=0;j<values[2];j++){
    const y=.15+j*.099
    const plate=named(group([0,y,0],tray),'砝码'+j)
    soft([1.294,.013,1.034],rubber,[0,.0065,0],plate,.006)
    soft([1.424,.086,1.134],gold,[0,.056,0],plate,.022)
    for(const side of sides)box([.123,.04,.009],navy,[side*.49,.056,.5715],plate)
    blocks.push(...plate.children)
   }
   fixedSet(tray,blocks)
   if(weight)text('每块 48 N',1.14,.257,[0,.154+values[2]*.099,0],tray,'#503400',-Math.PI/2)
  }
  pack(tray)
  pack(piston)
  const ratio=left?1:input/output
  movers.push(x=>{
   piston.position.y=low+cm*((left?8:0)+s*x*ratio)
   if(liquid){
    liquid.scale.y=piston.position.y-floor
    liquid.position.y=(piston.position.y+floor)/2
   }
  })
 }
 function update(time){
  const travel=T.MathUtils.clamp(time,0,duration)*speed
  for(const move of movers)move(travel)
 }
 update(0)
 return {root,duration,stops,update}
}
