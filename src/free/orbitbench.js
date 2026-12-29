import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'
import {named,rad,tau,workshop} from '../instrument-parts.js'

// Rounded gravitational parameters (km³/s²) and mean radii (km).
// https://ssd.jpl.nasa.gov/astro_par.html
// https://ssd.jpl.nasa.gov/planets/phys_par.html
// https://ssd.jpl.nasa.gov/sats/phys_par/
const bodies=[
 {name:'未装天体',mu:0,radius:0},
 {name:'地球',mu:398600,radius:6371},
 {name:'月球',mu:4902.8,radius:1737.4},
 {name:'火星',mu:42828.4,radius:3389.5}
]
const axes=[20000,25000,30000,35000,40000],eccentricities=[0,.1,.2,.3,.4,.5,.6]
const angles=[0,45,90,135,180,225,270,315],intervals=[0,1/16,1/8,1/4,1/2,3/4,1]
const slots=[
 {name:'中心天体',options:bodies.map(b=>b.name)},
 {name:'半长轴 a',options:axes.map(x=>x+' km')},
 {name:'偏心率 e',options:eccentricities.map(String)},
 {name:'初始真近点角',options:angles.map(x=>x+'°')},
 {name:'时间区间',options:['起始时刻','T/16','T/8','T/4','T/2','3T/4','T']}
]
const fmt=(n,unit)=>Math.round(n*1000)/1000+' '+unit
const wrap=x=>(x%tau+tau)%tau

// Positions and velocities are relative to the occupied focus. E and M
// remain unwrapped so a sector passing through periapsis keeps its area.
function orbit([body,axis,shape,start,span]){
 const {mu,radius}=bodies[body],a=axes[axis],e=eccentricities[shape]
 const nu0=angles[start],f=nu0*rad,b=a*Math.sqrt(1-e*e),fraction=intervals[span]
 const E0=wrap(Math.atan2(b*Math.sin(f),a*(e+Math.cos(f)))),M0=E0-e*Math.sin(E0)
 const n=Math.sqrt(mu/a**3),T=n?tau/n:0
 return {mu,radius,a,b,e,nu0,E0,M0,n,T,fraction,duration:mu?32*fraction:0}
}
function state(orbit,u){
 const {a,b,e,M0,n,T:period,fraction}=orbit
 const elapsed=period?fraction*T.MathUtils.clamp(u,0,1):0
 const M=M0+tau*elapsed
 let E=M
 for(let i=0;i<12;i++){
  const delta=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E))
  E-=delta
  if(Math.abs(delta)<1e-14)break
 }
 const c=Math.cos(E),s=Math.sin(E),rate=n/(1-e*c)
 const x=a*(c-e),y=b*s,vx=-a*s*rate,vy=b*c*rate
 const nu=wrap(Math.atan2(y,x))/rad
 return {M,E,x,y,vx,vy,nu:nu>360-1e-9?0:nu,time:period*elapsed,
  r:a*(1-e*c),v:Math.hypot(vx,vy),area:Math.PI*a*b*elapsed}
}
export function trace(values,progress=1){
 const setup=orbit(values)
 return {...setup,...state(setup,progress)}
}
function solve(values){
 const {mu,a,b,e,T,time,r,v,area,nu,fraction}=trace(values)
 const readings=[['轨道周期',fmt(T/3600,'h')],['终点矢径',fmt(r,'km')],
  ['终点速率',fmt(v,'km/s')],['扫过面积',fmt(area/1e6,'Mm²')]]
 if(!mu)return {headline:'待装配',detail:'选择中心天体，把它放到轨道的一个焦点上。',readings:readings.map(([name])=>[name,'—'])}
 const headline=!fraction?'停在起点':fraction===1?'绕行一周':e?'椭圆轨道':'匀速圆周运动'
 const detail='经过 '+fmt(time/3600,'h')+'，终点真近点角约为 '+(Math.round(nu*1000)/1000%360)+'°。'+
  (e?'近点和远点距焦点分别为 '+fmt(a*(1-e),'km')+' 和 '+fmt(a*(1+e),'km')+'。':'焦点与圆心重合，速度方向随位置改变。')+
  '扫过面积占轨道总面积 '+fmt(Math.PI*a*b/1e6,'Mm²')+' 的 '+100*fraction+'%。'
 return {headline,detail,readings}
}
export const lab={
 title:'椭圆轨道实验台',
 intro:'拖动橙色滑块改变偏心率。正面每格 5000 km，从焦点往右为 0°，逆时针为正。比较从 0° 和 90° 各飞行四分之一周期时，橙色矢径转过的角度和扫过的面积。',
 rule:'中心天体位于焦点。半短轴 b = a√(1 − e²)，周期 T = 2π√(a³/μ)。从初始真近点角换算出初始平近点角 M₀，解开普勒方程 E − e sin E = M₀ + 2πt/T 得到偏近点角 E。矢径长度 r = a(1 − e cos E)，速率 v = √[μ(2/r − 1/a)]，扫过面积 S = πab·t/T。',
 limit:'理想二体模型，忽略卫星质量、阻力和其他天体的引力。地球、月球、火星的引力参数 μ 分别取 398600、4902.8、42828.4 km³/s²。圆轨道用向右为角度零点。卫星标记放大，青色速度箭头按台前标尺读数。每播放 1 秒对应 T/32。1 Mm 是 1000 km，1 Mm² 是 100 万 km²。右侧显示实时值，下方显示终点值，最多保留三位小数。',
 source:['《轨道力学与航天动力学》圆轨道与椭圆轨道，开普勒方程','https://orbital-mechanics.space/time-since-periapsis-and-keplers-equation/elliptical-orbits/'],
 slots,presets:[
  {name:'近点出发',values:[1,2,4,0,3]},
  {name:'从 90° 出发',values:[1,2,4,2,3]},
  {name:'圆轨道',values:[1,2,0,0,3]},
  {name:'绕月一周',values:[2,1,3,2,6]},
  {name:'火星半圈',values:[3,3,5,6,4]}
 ],solve,create
}

const unit=.225/5000,cell=unit*5000,ratePerCell=[0,1.8,.2,.6]
const deck=-1.94,front=1.09,back=-.454,cx=-1.926,cy=.327
function control(o,slot,value){
 o.userData.slot=slot
 if(value!==undefined)o.userData.value=value
 return o
}

function chassis(p,paint,values){
 const {group,box,soft,cyl,text,pack,marine,rubber,steel}=p
 const {navy,ink,ice,amber,orange,teal}=paint
 const base=group()
 named(soft([8.604,.557,2.094],navy,[0,deck-.2785,front-1.047],base,.076),'底座')
 for(const x of [-3.882,3.882])for(const z of [-.728,.765])cyl('y',.155,.09,rubber,[x,deck-.602,z],base)
 named(soft([8.526,4.539,.438],navy,[0,deck+2.2695,back-.283],base,.084),'背壳')
 named(soft([8.425,4.43,.064],marine,[0,cy,back-.032],base,.032),'面框')
 for(const x of [-4.146,4.146])for(const y of [deck+.205,2.39]){
  cyl('z',.048,.016,steel,[x,y,back+.008],base)
  cyl('z',.028,.009,ink,[x,y,back+.0205],base,.028,6)
  cyl('z',.063,.018,steel,[x,y,back-.511],base)
  cyl('z',.037,.009,ink,[x,y,back-.5245],base,.037,6)
 }
 for(const s of [-1,1]){
  for(let j=-6;j<=6;j++)box([.043,.781,.015],rubber,[2*s+j*.154,cy,back-.5095],base)
  for(let j=-3;j<=3;j++)box([.01,.036,.191],rubber,[s*4.268,cy+j*.115,back-.274],base)
 }
 text('椭圆轨道实验台',2.92,.339,[0,1.497,back-.508],base,'#93c5dc',0,Math.PI)
 pack(base)

 const slider=control(named(group([-2.39,deck-.2785,front]),slots[2].name),2)
 soft([3.57,.443,.046],ink,[0,0,.023],slider,.023)
 named(box([3.283,.099,.059],steel,[0,0,.0755],slider),'偏心率导轨')
 const stops=eccentricities.map((e,j)=>{
  const x=.49*(j-3)
  const mark=control(named(group([x,0,.046],slider),'偏心率刻线'+j),2,j)
  box([.021,.081,.012],j===values[2]?amber:ice,[0,.12,.006],mark)
  text(String(e),.319,.156,[0,-.139,.01],mark)
  text(String(e),.343,.211,[x,deck-slider.position.y+.005,-.241],slider,'#cff5ff',-Math.PI/2)
  return new T.Vector3(x,0,.25).add(slider.position)
 })
 const handle=control(named(group(stops[values[2]]),'slider-orbitbench-e'),2)
 handle.userData.slide=true
 named(soft([.332,.431,.29],orange,[0,0,0],handle,.043),'偏心率握把')
 for(const x of [-.069,0,.069]){
  box([.019,.238,.012],ice,[x,0,.151],handle)
  box([.019,.012,.156],ice,[x,.2215,0],handle)
 }
 pack(handle)
 const label=control(group([.093,deck-.2785,front]),2)
 soft([1.246,.443,.045],ink,[0,0,.0225],label,.02)
 text('e = '+eccentricities[values[2]],1.124,.291,[0,0,.051],label,'#ffca60')
 text('偏心率  e',1.174,.235,[0,.284,-.237],label,'#ffca60',-Math.PI/2)
 const legend=named(group([2.498,deck-.2785,front]),'速度标尺')
 soft([3.323,.443,.045],ink,[0,0,.0225],legend,.02)
 const v=ratePerCell[values[0]]
 text(v?'1 格 = '+v+' km/s':'速度标尺',2.421,.266,[.273,0,.051],legend,'#8cfbe7')
 box([.32,.038,.012],teal,[-1.255,0,.051],legend)
 const tip=new T.Shape([[0,.074],[.148,0],[0,-.074]].map(v=>new T.Vector2(...v)))
 p.shape(tip,.012,teal,[-1.095,0,.051],legend,0)
 text('轨道网格   5000 km / 格',2.942,.248,[2.51,deck+.008,.852],base,'#bde3fa',-Math.PI/2)
 return stops
}

function consolePanel(p,paint,values){
 const {group,soft,box,face,text,steel,pack}=p
 const {navy,ink,ice,teal,amber}=paint
 const panel=named(group([2.296,cy,back]),'轨道测量仪')
 soft([3.575,4.226,.247],navy,[0,0,.1235],panel,.077)
 const display=named(group([0,1.207,.247],panel),'实时读数')
 soft([3.371,1.583,.051],steel,[0,0,.0255],display,.024)
 soft([3.297,1.511,.042],ink,[0,0,.072],display,.02)
 for(const side of [-1,1])box([1.5475,.013,.008],navy,[side*.78075,0,.097],display)
 box([.014,1.361,.016],navy,[0,0,.101],display)
 for(const [i,label] of ['时间 / h','真近点角 / °','矢径 / km','速率 / km/s'].entries()){
  text(label,1.398,.198,[i%2?.814:-.814,i<2?.552:-.19,.10],display,'#a4c4da')
 }
 const screen=face(3.23,1.47,()=>{},[0,0,.115],display,0,0,0,205)
 pack(display)
 const scale=control(named(group([0,.176,.247],panel),'周期刻度'),4)
 text('t / T',.512,.227,[-1.366,0,.007],scale)
 // Leave bearing surface under the entire cursor at either limit. The
 // calibrated interval is still the distance between the end tick centres.
 const span=2.56
 named(box([span+.158,.049,.021],ink,[.307,.032,.0105],scale),'周期滑轨')
 for(const s of [-1,1])p.cyl('z',.023,.021,steel,[.307+s*(span/2+.048),.032,.0315],scale,.023,20)
 for(let j=0;j<=16;j++){
  const h=j%4?.058:.108
  box([.018,h,.013],j%4?steel:ice,[.307+span*(j/16-.5),-.014-h/2,.0065],scale)
 }
 const hand=named(box([.043,.184,.026],amber,[0,.032,.034],scale),'周期游标')
 pack(scale)
 // Keep each button's rounded picking surfaces in its original local
 // frame. Only their stationary painted copies share render geometry.
 const keys=new Map(),hit=new T.MeshBasicMaterial({visible:false})
 for(const [slot,label,list] of [
  [0,'天体',['卸下','地球','月球','火星']],
  [1,'a / Mm',axes.map(a=>String(a/1000))],
  [3,'ν₀ / °',angles.map(String)],
  [4,'Δt / T',['0','1/16','1/8','1/4','1/2','3/4','1']]
 ]){
  const y=-.249-.503*[0,1,3,4].indexOf(slot)
  const row=control(named(group([-1.367,y,.247],panel),slots[slot].name),slot)
  soft([.635,.414,.043],ink,[0,0,.0215],row,.021)
  text(label,.578,.225,[0,0,.049],row,'#a8dfef')
  const pitch=2.703/list.length
  const seat=new RoundedBoxGeometry(pitch-.026,.414,.089,1,.04)
  const cap=new RoundedBoxGeometry(pitch-.056,.362,.051,1,.024)
  for(const j of list.keys()){
   const on=j===values[slot],color=slot===4?amber:teal
   const key=control(named(group([.357+pitch*(j+.5),0,0],row),slots[slot].name+'键'+j),slot,j)
   for(const [shape,paint,z] of [[seat,on?color:p.marine,.0445],[cap,on?color:ink,.1145]]){
    p.mesh(shape,hit,[0,0,z],key)
    if(!keys.has(paint))keys.set(paint,[])
    keys.get(paint).push(shape.clone().translate(row.position.x+key.position.x,y,.247+z))
   }
  }
  // One static label strip per row, with the same type size and pitch as
  // the individual buttons. Hit tests pass through to the rounded keys.
  const strip=face(2.703,slot===3?.193:.212,(ctx,w,h)=>{
   ctx.font='700 '+Math.floor(.81*h)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
   ctx.textAlign='center';ctx.textBaseline='middle'
   list.forEach((label,j)=>{
    ctx.fillStyle=j===values[slot]?'#0f3046':'#e7f6ff'
    ctx.fillText(label,w*(j+.5)/list.length,h*.53,(pitch-.075)*420*.98)
   })
  },[.357+2.703/2,0,.145],row,0,0,0,420)
  if(strip)strip.raycast=()=>{}
 }
 for(const [material,pieces] of keys){
  const row=named(p.mesh(mergeGeometries(pieces),material,[0,0,0],panel),'按键外壳')
  row.raycast=()=>{}
  for(const piece of pieces)piece.dispose()
 }
 pack(panel)
 let previous
 return (point,fraction)=>{
  hand.position.x=.307+span*(fraction-.5)
  if(previous===fraction)return
  previous=fraction
  const labels=display.userData.labels=point?[ (point.time/3600).toFixed(3),
   (Math.round(point.nu*10)/10%360).toFixed(1),point.r.toFixed(1),point.v.toFixed(3) ]:['—','—','—','—']
  if(!screen)return
  const map=screen.material.map,{width:w,height:h}=map.image,ctx=map.image.getContext('2d')
  ctx.clearRect(0,0,w,h)
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(h*.213)+'px monospace'
  for(const [j,value] of labels.entries()){
   ctx.fillStyle=['#f6fbff','#f6fbff','#ffc35e','#5af9d8'][j]
   ctx.fillText(value,w*(j%2?.752:.248),h*(j<2?.343:.848),w*.445)
  }
  map.needsUpdate=true
 }
}

function dial(p,paint){
 const {group,cyl,box,sleeve,steel,chrome,pack}=p
 const {navy,ink,ice}=paint
 const plate=named(group([cx,cy,back+.248]),'轨道观测盘')
 named(cyl('z',2.18,.156,navy,[0,0,-.17],plate,2.18,128),'表底')
 sleeve('z',2.063,2.18,.115,steel,[0,0,-.0345],plate)
 sleeve('z',2.082,2.16,.023,navy,[0,0,.0345],plate)
 p.ring('z',2.073,.007,chrome,[0,0,.03],plate,128)
 for(let i=0;i<12;i++){
  const angle=tau*(i+.5)/12
  cyl('z',.023,.012,chrome,[2.12*Math.cos(angle),2.12*Math.sin(angle),.052],plate,.023,12)
 }
 named(cyl('z',2.06,.092,ink,[0,0,-.046],plate,2.06,128),'坐标面')
 const blue=p.basic('#143555'),light=p.basic('#386380')
 for(let i=-8;i<=8;i++){
  const v=i*cell,w=2*Math.sqrt(1.95**2-v*v),h=i?.009:.015
  box([w,h,.003],i?blue:light,[0,v,.0015],plate)
  box([h,w,.003],i?blue:light,[v,0,.0045],plate)
 }
 for(let i=0;i<120;i++){
  const a=tau*i/120,h=i%5?.035:.075,r=2.049-h/2
  box([h,i%5?.011:.021,.011],i%5?light:ice,[r*Math.cos(a),r*Math.sin(a),.0055],plate).rotation.z=a
 }
 pack(plate)
 return plate
}

// The visible hemisphere uses a front projection. Surface markings are
// schematic. They do not affect the orbital plane or gravitational field.
function globe(p,data,body,plate){
 const R=data.radius*unit,colors=['','#2177c6','#bcc6d7','#d2562c']
 const shape=new T.SphereGeometry(R,64,32,0,tau,0,Math.PI/2)
 shape.rotateX(Math.PI/2)
 const material=p.mat(colors[body],1,.07,.56)
 if(typeof document!=='undefined'){
  const {position,uv}=shape.attributes
  for(let j=0;j<uv.count;j++)uv.setXY(j,.5+position.getX(j)/(2*R),.5+position.getY(j)/(2*R))
  material.color.set('#ffffff')
  material.map=texture(256,256,(c,w,h)=>{
   c.fillStyle=colors[body];c.fillRect(0,0,w,h)
   if(body===1){
    c.fillStyle='#4fc7a1'
    for(const coast of [
     [[97,78],[118,72],[154,82],[184,126],[211,120],[181,153],[177,183],[149,215],[134,190],[127,148],[84,139],[73,111]],
     [[75,67],[102,41],[109,50],[125,30],[116,18],[141,3],[157,25],[187,23],[235,53],[257,95],[233,130],[219,103],[190,108],[161,75],[141,66],[124,52],[93,73]],
     [[8,31],[44,35],[34,61],[10,73],[0,108]],
     [[0,123],[30,123],[55,151],[41,188],[17,217],[0,206]]
    ]){
     c.beginPath();coast.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill()
    }
    c.fillStyle='#e6fbff'
    c.fillRect(0,0,w,12);c.fillRect(0,242,w,14)
    for(let i=0;i<11;i++){
     c.beginPath();c.ellipse((i*73)%w,24+i*21,20+i,3,-.21,0,tau);c.fill()
    }
   }else{
    for(let j=0;j<41;j++){
     const r=4+(j*17)%23,x=(43*j)%w,y=(71*j)%h
     c.fillStyle=body===2?'#737d9180':'#8e301c5f'
     c.beginPath();c.arc(x,y,r,0,tau);c.fill()
     c.strokeStyle=body===2?'#dce2ed':'#fc9d5e';c.lineWidth=2
     c.beginPath();c.arc(x,y,r,.13,2.17);c.stroke()
    }
   }
  })
 }
 const focus=control(named(p.group([unit*data.a*data.e,0,.05],plate),'引力焦点'),0)
 p.cyl('z',R,.009,p.ink,[0,0,-.0045],focus,R,64)
 named(p.mesh(shape,material,[0,0,0],focus),'中心天体球面')
}

// Sample the ellipse once. Only the last triangle ends off the sampled
// grid, so restore its edge before moving the tip forwards or backwards.
function sector(p,plate,{a,b,e,E0}){
 const N=384,vertices=new T.BufferAttribute(new Float32Array((N+2)*3),3)
 const geo=new T.BufferGeometry(),triangles=[]
 vertices.setXYZ(0,a*e*unit,0,0)
 const position=(j,angle)=>vertices.setXYZ(j+1,unit*a*Math.cos(angle),unit*b*Math.sin(angle),0)
 for(let j=0;j<=N;j++)position(j,E0+tau*j/N)
 const sampled=vertices.clone()
 for(let j=0;j<N;j++)triangles.push(0,j+1,j+2)
 geo.setAttribute('position',vertices);geo.setIndex(triangles)
 const fan=control(named(p.mesh(geo,p.basic('#0fe4ba',.29),[0,0,.016],plate),'扫过扇面'),4)
 fan.frustumCulled=false
 geo.boundingSphere=new T.Sphere(new T.Vector3(),a*unit)
 let previous=0
 return E=>{
  const count=T.MathUtils.clamp(Math.ceil(N*(E-E0)/tau-1e-12),0,N)
  fan.visible=count>0
  if(previous)vertices.copyAt(previous+1,sampled,previous+1)
  if(count)position(count,E)
  previous=count
  vertices.needsUpdate=true
  geo.setDrawRange(0,count*3)
 }
}

function track(p,paint,data,body,plate){
 const {group,box,mesh,cyl,soft,shape,steel,gold}=p
 const {amber,teal,ice}=paint
 const {a,b,e}=data,focus=unit*a*e
 globe(p,data,body,plate)
 const curve=new T.Curve()
 curve.getPoint=(u,out=new T.Vector3())=>out.set(unit*a*Math.cos(tau*u),unit*b*Math.sin(tau*u),0)
 control(named(mesh(new T.TubeGeometry(curve,288,.017,8,true),p.basic('#709fd7'),[0,0,.057],plate),'椭圆轨道'),1)
 const start=state(data,0)
 const initial=control(named(group([focus,0,.023],plate),'初始方向'),3)
 initial.rotation.z=data.nu0*rad
 const d=start.r*unit
 for(let i=0;i<12;i++)box([(d-.058)/23,.013,.007],ice,[(i+.5)*(d-.058)/12,0,0],initial)
 named(cyl('z',.058,.009,ice,[d,0,.004],initial),'起始标记')
 p.pack(initial)
 const radius=control(named(group([focus,0,.035],plate),'动态矢径'),3)
 const spoke=named(box([1,.027,.006],amber,[0,0,0],radius),'矢径线')
 const satellite=control(named(group([0,0,.113],plate),'卫星标记'),3)
 cyl('z',.059,.053,gold,[0,0,0],satellite)
 cyl('z',.049,.017,amber,[0,0,.035],satellite)
 // The velocity pointer pivots on the centre of the marker. Its stalk
 // ends at the bottom of the arrow without changing the vector length.
 cyl('z',.025,.024,steel,[0,0,.0555],satellite,.018,20)
 cyl('z',.045,.008,steel,[0,0,-.0305],satellite,.049,24)
 for(const s of [-1,1]){
  // The hinge is supported by a short yoke on the bus. Keep the
  // panel backs clear of the raised orbit even at periapsis.
  box([.006,.018,.014],steel,[s*.062,0,0],satellite)
  cyl('y',.012,.046,gold,[s*.077,0,0],satellite,.012,12)
  soft([.079,.065,.022],p.marine,[s*.1285,0,0],satellite,.003)
  for(const j of [-1,0,1])box([.015,.048,.004],ice,[s*.1285+.022*j,0,.013],satellite)
  for(const side of [-1,1])box([.072,.005,.006],steel,[s*.1285,side*.027,.014],satellite)
  box([.071,.009,.005],steel,[s*.1285,0,-.0135],satellite)
 }
 p.pack(satellite)
 const velocity=named(group([0,0,.073],satellite),'速度矢量')
 const shaft=named(box([1,.031,.011],teal,[0,0,0],velocity),'速度箭杆')
 const head=new T.Shape([[0,0],[-.099,.068],[-.099,-.068]].map(pt=>new T.Vector2(...pt)))
 const end=named(shape(head,.011,teal,[0,0,0],velocity,0),'速度箭尖')
 const fan=sector(p,plate,data)
 return point=>{
  satellite.position.set(focus+point.x*unit,point.y*unit,.113)
  satellite.rotation.z=Math.atan2(point.vy,point.vx)
  end.position.x=cell*point.v/ratePerCell[body]
  shaft.scale.x=end.position.x-.099
  shaft.position.x=shaft.scale.x/2
  radius.rotation.z=point.nu*rad
  spoke.scale.x=point.r*unit
  spoke.position.x=spoke.scale.x/2
  fan(point.E)
 }
}

function create(values){
 const k=makeKit(),p=workshop(k),data=orbit(values)
 const paint={navy:p.mat('#183657',1,.37,.29),ink:p.basic('#071b31'),ice:p.basic('#eafcff'),
  amber:p.basic('#ffbc43'),orange:p.mat('#fe7821'),teal:p.basic('#39f5d3')}
 const stops=chassis(p,paint,values),display=consolePanel(p,paint,values)
 const plate=dial(p,paint)
 const move=data.mu?track(p,paint,data,values[0],plate):null
 const {duration}=data
 function update(t){
  const u=duration?T.MathUtils.clamp(t/duration,0,1):0
  const point=data.mu?state(data,u):null
  move?.(point)
  display(point,u*data.fraction)
 }
 update(0)
 return {root:k.root,update,duration,stops}
}
