import * as T from 'three'
import {makeKit} from '../primitives.js'
import {batchFixed,named,rad,tau,workshop} from '../instrument-parts.js'

const masses=[0,50,100,150,200],radii=[.3,.4,.5,.6,.8],speeds=[0,.5,1,1.5,2,2.5,3]
const angles=[90,180,270,360,720],intervals=[0,.1,.2,.4,.5]
const slots=[
 {name:'滑块质量',options:masses.map(m=>m?m+' g':'未装滑块')},
 {name:'轨道半径',options:radii.map(r=>r+' m')},
 {name:'线速率',options:speeds.map(v=>v+' m/s')},
 {name:'转过角度',options:angles.map(a=>a+'°')},
 {name:'频闪间隔',options:intervals.map(s=>s?s+' s':'关')}
]
const slow=5,fmt=n=>String(Math.round(n*1000)/1000)
function measure([a,b,c,d,e]){
 const mass=masses[a]/1000,r=radii[b],v=speeds[c],angle=angles[d]*rad,dt=intervals[e]
 const omega=v/r,acc=v*omega,force=mass*acc,arc=angle*r
 const period=v?tau/omega:0,time=mass&&v?arc/v:0
 const count=time&&dt?Math.floor(time/dt+1e-10)+1:0
 return {mass,r,v,angle,dt,omega,acc,force,arc,period,time,count}
}
function solve(values){
 const {mass,v,angle,dt,omega,acc,force,arc,period,time,count}=measure(values)
 const readings=[
  ['向心加速度',mass?fmt(acc)+' m/s²':'—'],['绳拉力',mass?fmt(force)+' N':'—'],
  ['周期',time?fmt(period)+' s':'—'],['运动用时',time?fmt(time)+' s':'—']
 ]
 if(!mass)return {readings,headline:'等待安装滑块',detail:'先选滑块质量，拖动前方手柄设半径，再选择非零速率。'}
 if(!v)return {readings,headline:'滑块静止',detail:'滑块没有绕轴转动，细绳恰好拉直，拉力为零。选择非零速率开始运动。'}
 const headline='逆时针转过 '+Math.round(angle/rad)+'°'
 const detail='角速度 '+fmt(omega)+' rad/s，弧长 '+fmt(arc)+' m。'+
  (dt?'每闪转过 '+fmt(omega*dt/rad)+'°，含起点共 '+count+' 个闪点。':'频闪已关闭。')
 return {readings,headline,detail}
}
export const lab={
 title:'圆周运动台',clockScale:1/slow,
 intro:'拖动前方金色手柄选半径，点右侧按钮换滑块、调速率。橙色滑块从右侧出发，青箭头沿速度方向，红箭头指向圆心。左上圆盘同步显示俯视图，切到俯视也能直接看台面。',
 rule:'细绳沿半径牵引滑块，拉力只改变速度的方向。角速度 ω＝v/r，向心加速度 a＝v²/r，绳拉力 F＝ma。走完一周用时 T＝2πr/v。将转角 θ 换成弧度，弧长为 rθ，用时为 θ/ω。每隔 Δt 闪一次，相邻两次记录之间转过 ωΔt 弧度。',
 limit:'质量用千克，半径从轴心量到滑块中心。假设台面水平光滑，细绳轻且不伸长，忽略空气阻力。每次设定都从头演示，慢放 5 倍，达到指定转角后定格。箭头只示意方向和大小变化。白点从零时刻起逐个点亮，第二圈可能与第一圈重叠。位置和计数按未舍入值计算。',
 source:['OpenStax《大学物理》第一卷 6.3 · 匀速圆周运动与向心力','https://openstax.org/books/university-physics-volume-1/pages/6-3-centripetal-force'],
 slots,presets:[
  {name:'一周频闪',values:[2,2,2,3,2]},
  {name:'速率加倍',values:[2,2,4,3,2]},
  {name:'大圈半周',values:[4,4,4,1,1]},
  {name:'两圈留影',values:[1,0,3,4,3]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const axisX=-1.62,axisY=-1,unit=2.5,deck=-1.15
const polar=(r,a,y=0)=>[r*Math.cos(a),y,-r*Math.sin(a)]
const puckRadius=.17,puckSides=48

// Seat the flared eye against the actual facets of the puck. Both edges
// of the annular end face cross the first facet seam at the same vertex
// index, so no triangle bridges the bend in the cylinder wall.
function puckEye(){
 const section=[[.023,-.036],[.029,-.036],[.032,-.033],[.032,.016],
  [.041,.023],[.041,.036],[.023,.036],[.023,-.036]]
 const step=tau/puckSides,seam=puckRadius*Math.sin(step)
 const eye=new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),64)
 const pos=eye.attributes.position
 for(let j=0;j<section.length;j++){
  const [r,x]=section[j],corner=Math.acos(seam/r)
  for(let i=0;i<=64;i++){
   const q=Math.floor(i/16),t=q%2?16-i%16:i%16
   const a=t<=6?corner*t/6:corner+(Math.PI/2-corner)*(t-6)/10
   const z=(q===1||q===2?-1:1)*r*Math.cos(a),d=Math.abs(z)
   const depth=Math.min(d,seam)*Math.tan(step/2)+Math.max(0,d-seam)*Math.tan(1.5*step)
   pos.setXYZ(i*section.length+j,(q>=2&&q<=3?-1:1)*r*Math.sin(a),x+(x===.036?depth:0),z)
  }
 }
 eye.computeVertexNormals()
 return eye.rotateZ(-Math.PI/2)
}
function control(obj,slot,value){
 obj.userData.slot=slot
 if(value!==undefined)obj.userData.value=value
 return obj
}

// Local +Y is normal to both displays. On the instrument the orbit lives in
// XZ. Rotating a second set of markings by +90° maps the same motion onto XY.
function makeOrbit(p,paint,data,parent,scope=false){
 const {group,cyl,mesh,box,pack,chrome,steel}=p
 const {mint,coral,amber,orange,ice,ink,grid,navy}=paint
 const {r,v,mass,dt,count,omega,force}=data
 const tag=name=>scope?'俯视'+name:name
 const radius=r*unit
 const scale=control(named(group([0,0,0],parent),tag('轨道刻度')),1)
 const track=(R,w,color,h)=>mesh(new T.RingGeometry(R-w/2,R+w/2,144),color,[0,h,0],scale)
 for(const R of radii){
  const circle=track(R*unit,R===r?.025:.012,R===r?paint.active:grid,.001)
  circle.rotation.x=-Math.PI/2
  control(named(circle,tag('半径线')+R),1,radii.indexOf(R))
 }
 for(let j=0;j<72;j++){
  const a=j*tau/72,len=j%6===0?.14:j%3===0?.088:.052
  const tick=box([len,.006,j%6===0?.034:.017],j%6?grid:ice,polar(2.36-len/2,a,.003),scale)
  tick.rotation.y=a
 }
 pack(scale)
 const axis=control(named(group([0,0,0],parent),tag('轴座')),1)
 p.fixed.push(scale,axis)
 const hub=scope?.028:axisY-deck
 if(!scope){
  cyl('y',.188,.046,steel,[0,.023,0],axis)
  cyl('y',.13,.047,navy,[0,.0695,0],axis)
  cyl('y',.115,.114,chrome,[0,hub,0],axis)
  cyl('y',.135,.027,ink,[0,.2205,0],axis)
  cyl('y',.103,.024,amber,[0,.246,0],axis,.084)
  box([.091,.006,.017],ink,[0,.261,0],axis)
 }else cyl('y',.115,.052,amber,[0,.026,0],axis)
 const arm=named(group([0,hub,0],parent),tag('转臂'))
 if(!mass)return ()=>{}
 const puck=control(named(group([radius,0,0],arm),tag('滑块')),0)
 const thread=scope?.014:.021
 control(named(cyl('x',thread,radius-.115-.17,amber,
  [(radius+.115-.17)/2,0,0],arm,thread,16),tag('细绳')),1)
 if(scope){
  cyl('y',.17,.032,orange,[0,0,0],puck)
  cyl('y',.065,.008,ice,[0,.020,0],puck)
 }else{
  // The clearance under the air puck leaves the printed track and LEDs flat.
  // The line runs through two guide eyes. A pair of rotating races
  // straddles the central eye without occupying the path of the line.
  const bush=(inner,outer,h,n)=>new T.LatheGeometry([
   [inner,-h],[outer-.003,-h],[outer,-h+.003],[outer,h-.003],[outer-.003,h],[inner,h],[inner,-h]
  ].map(([r,y])=>new T.Vector2(r,y)),n)
  const carrier=control(named(group([0,0,0],arm),'转动绳座'),1)
  const race=bush(.116,.149,.012,40)
  for(const side of [-1,1])mesh(race,steel,[0,.044*side,0],carrier)
  // Seat two opposing flats on the races. A polygon vertex at each
  // contact used to leave daylight to either side of the centre line.
  const sleeve=bush(.023,.032/Math.cos(Math.PI/24),.036,24)
   .rotateY(Math.PI/24).rotateZ(-Math.PI/2)
  named(mesh(sleeve,chrome,[.155,0,0],carrier),'轴端绳眼')
  named(mesh(puckEye(),chrome,[-puckRadius-.036,0,0],puck),'滑块绳眼')
  named(cyl('y',.143,.027,chrome,[0,-.1285,0],puck),'滑块气垫')
  cyl('y',.17,.035,ink,[0,-.0975,0],puck)
  named(cyl('y',puckRadius,.16,orange,[0,0,0],puck,puckRadius,puckSides),'橙色滑块')
  cyl('y',.17,.022,amber,[0,.091,0],puck,.155)
  cyl('y',.154,.036,orange,[0,.12,0],puck,.134)
  cyl('y',.087,.011,ink,[0,.1435,0],puck)
  cyl('y',.055,.006,ice,[0,.152,0],puck)
  for(let j=0;j<12;j++)cyl('y',.011,.005,steel,polar(.112,tau*j/12,.1405),puck,.01,10)
  pack(puck)
 }
 if(!v)return ()=>{}
 function vector(name,slot,direction,length,color){
  const arrow=control(named(group([0,scope?.116:.246,0],puck),tag(name)),slot)
  arrow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...direction))
  const start=.057,head=.145,shaft=length-head-start
  cyl('y',.028,shaft,color,[0,start+shaft/2,0],arrow,.028,16)
  named(cyl('y',.087,head,color,[0,length-head/2,0],arrow,0,24),tag(name+'尖'))
  return arrow
 }
 vector('速度箭头',2,[0,0,-1],.35+.144*v,mint)
 vector('拉力箭头',0,[-1,0,0],.322+.12*Math.sqrt(force),coral)
 // Marks are light spots on the surface. Keep second-pass samples distinct
 // in the time series even where their footprints almost coincide.
 const flashes=control(named(group([0,.004,0],parent),tag('频闪记录')),4)
 const dots=count?named(new T.InstancedMesh(new T.CircleGeometry(scope?.048:.042,20).rotateX(-Math.PI/2),ice,count),tag('光迹')):null
 if(dots)flashes.add(dots)
 const points=Array.from({length:count},(_,i)=>{
  const mark=named(group(polar(radius,i*dt*omega),flashes),tag('频闪点')+i)
  dots.setMatrixAt(i,new T.Matrix4().setPosition(mark.position))
  mark.visible=false
  return mark
 })
 // Compute bounds with all samples present, before revealing just a prefix.
 dots?.computeBoundingSphere()
 let lit=0
 return (theta,t)=>{
  arm.rotation.y=theta
  const n=dt?Math.min(points.length,Math.floor(t/dt+1e-10)+1):0
  while(lit<n)points[lit++].visible=true
  while(lit>n)points[--lit].visible=false
  if(dots)dots.count=n
 }
}

const top=-1.35,front=2.49
function makeBase(p,paint,values){
 const {group,soft,box,cyl,text,pack,steel,marine,chrome,rubber,bolt}=p
 const {navy,ink,grid,amber,ice}=paint
 const stand=named(group(),'机架')
 named(soft([8.05,.55,2*front],navy,[0,top-.275,0],stand,.072),'底座')
 for(const x of [-3.59,3.59])for(const z of [-1.924,1.924]){
  cyl('y',.18,.05,chrome,[x,top-.575,z],stand)
  cyl('y',.164,.083,rubber,[x,top-.6415,z],stand,.18)
 }
 for(const side of [-1,1]){
  for(let i=0;i<13;i++){
   const z=-.95+.156*i
   box([.016,.24,.071],ink,[4.033*side,top-.275,z],stand)
  }
  for(const z of [-2.2,2.2]){
   const mount=group([side*4.031,top-.275,z],stand)
   mount.rotation.y=side*Math.PI/2
   bolt([0,0,0],mount,.066)
  }
  const rear=group([side*3.61,top-.275,-front-.006],stand)
  rear.rotation.y=Math.PI
  bolt([0,0,0],rear,.068)
 }
 for(let i=-6;i<=6;i++)box([.096,.22,.008],ink,[i*.18,top-.275,-front-.004],stand)
 pack(stand)

 const drive=control(named(group([0,-1.533,front]),'半径调节'),1)
 const X=r=>-3.12+9.6*(r-.3)
 named(box([5.29,.074,.052],steel,[-.72,0,.026],drive),'半径轨')
 for(const [i,r] of radii.entries()){
  const detent=control(named(group([X(r),-.228,0],drive),'档位'+i),1,i)
  soft([.742,.199,.018],i===values[1]?marine:ink,[0,0,.009],detent,.009)
  text(r+'',.387,.189,[0,0,.021],detent,i===values[1]?'#ffe488':'#b7d3e3')
  box([.028,.081,.012],i===values[1]?amber:grid,[0,.14,.006],detent)
 }
 const handle=control(named(group([X(radii[values[1]]),0,.128],drive),'半径手柄'),1)
 handle.userData.slide=true
 soft([.442,.255,.152],amber,[0,0,0],handle,.052)
 for(const x of [-.068,0,.068])box([.021,.142,.012],ink,[x,0,.082],handle)
 const tag=control(named(group([2.948,-.085,0],drive),slots[1].name),1)
 soft([1.63,.381,.042],marine,[0,0,.021],tag,.018)
 soft([1.56,.33,.015],ink,[0,0,.0495],tag,.007)
 text('半径  '+slots[1].options[values[1]],1.45,.282,[0,0,.061],tag,'#ffdc80')
 for(const x of [-3.673,3.863])cyl('z',.044,.008,ice,[x,-.084,.004],drive,.044,16)
 drive.updateWorldMatrix(true,false)
 p.fixed.push(stand,drive)
 return radii.map(r=>new T.Vector3(X(r),0,.128).applyMatrix4(drive.matrixWorld))
}

function makeTable(p,paint,data){
 const {group,cyl,sleeve,steel,marine,box,pack}=p
 const table=control(named(group([axisX,deck,0]),'水平转台'),1)
 named(cyl('y',2.38,.063,marine,[0,-.1685,0],table,2.446,144),'台座')
 cyl('y',2.446,.044,steel,[0,-.115,0],table,2.446,144)
 named(cyl('y',2.4,.093,paint.navy,[0,-.0465,0],table,2.4,144),'滑行面')
 sleeve('y',2.403,2.447,.093,paint.trim,[0,-.0465,0],table)
 for(let j=0;j<48;j++){
  const a=tau*j/48
  box([.013,.044,.056],j%4?paint.grid:paint.amber,polar(2.4535,a,-.048),table).rotation.y=a
 }
 pack(table)
 p.fixed.push(...table.children)
 return makeOrbit(p,paint,data,table)
}

function makeScope(p,paint,data){
 const {group,cyl,soft,box,sleeve,steel,marine,chrome,text,pack}=p
 // Keep even the lowest edge behind the full tips of the tangent arrows
 // when the user switches to the studio's nearly vertical camera.
 const scope=control(named(group([axisX,1.068,-2.244]),'同步俯视盘'),3)
 for(const side of [-1,1]){
  const x=side*1.22
  const mount=named(group([x,top-scope.position.y,-.157],scope),'俯视盘支腿'+side)
  soft([.341,.079,.148],steel,[0,.0395,0],mount,.025)
  named(soft([.202,2.353,.098],marine,[0,1.2555,0],mount,.026),'俯视盘立柱'+side)
  named(soft([.081,2.083,.01],paint.trim,[0,1.1725,-.054],mount,.005),'立柱饰条'+side)
  named(cyl('z',.064,.013,chrome,[0,2.289,-.0555],mount),'立柱顶钮'+side)
 }
 named(cyl('z',1.622,.083,paint.navy,[0,0,-.0665],scope,1.657,144),'俯视盘背盖')
 for(let j=-4;j<=4;j++)
  box([1.46-.032*j*j,.056,.008],paint.ink,[0,j*.127,-.112],scope)
 for(const side of [-1,1])for(const y of [-1.23,1.23]){
  cyl('z',.057,.018,steel,[side*.478,y,-.117],scope)
  cyl('z',.031,.004,paint.ink,[side*.478,y,-.128],scope,.031,6)
 }
 cyl('z',1.657,.025,marine,[0,0,-.0125],scope,1.657,144)
 named(sleeve('z',1.571,1.661,.061,steel,[0,0,.0305],scope),'俯视盘外沿')
 cyl('z',1.569,.019,paint.ink,[0,0,.0095],scope,1.569,144)
 for(let j=0;j<12;j++){
  const a=j*tau/12
  cyl('z',.023,.008,j%3?paint.navy:paint.amber,[1.617*Math.cos(a),1.617*Math.sin(a),.065],scope,.023,12)
 }
 for(const [x,y,angle] of [[1.393,0,0],[0,1.414,90],[-1.392,0,180],[0,-1.414,270]]){
  text(angle+'°',.337,.198,[x,y,.024],scope,'#d7ebff')
 }
 pack(scope)
 p.fixed.push(...scope.children)
 const face=group([0,0,.019],scope)
 face.rotation.x=Math.PI/2
 face.scale.setScalar(.518)
 return makeOrbit(p,paint,data,face,true)
}

// The upright control panel is edge-on in plan view. The four marked
// mass selectors and a colour key remain legible on the horizontal deck.
function makeKeypad(p,paint,selected){
 const {group,soft,shape,cyl,text,steel,marine}=p
 const tray=control(named(group([2.45,top,1.228]),'俯视质量选择'),0)
 p.fixed.push(tray)
 soft([2.856,.081,1.793],marine,[0,.0405,0],tray,.039)
 soft([2.767,.032,1.707],paint.ink,[0,.097,0],tray,.016)
 const glyph=new T.Shape([[-.53,-.024],[-.2,-.024],[-.2,-.09],[-.04,0],[-.2,.09],[-.2,.024],[-.53,.024]]
  .map(([x,y])=>new T.Vector2(x,y)))
 for(const [x,color,label] of [[-.672,'#21f3c9','速度'],[.672,'#ff7979','拉力']]){
  const key=control(group([x,.113,-.548],tray),x<0?2:0)
  const hue=x<0?paint.mint:paint.coral
  shape(glyph,.012,hue,[0,.006,0],key,0).rotation.x=-Math.PI/2
  text(label,.482,.252,[.288,.005,0],key,color,-Math.PI/2)
 }
 text('滑块质量  /  g',1.82,.226,[0,.118,-.082],tray,'#d5eafd',-Math.PI/2)
 for(let i=1;i<masses.length;i++){
  const on=i===selected
  const button=control(named(group([(i-2.5)*.649,.113,.415],tray),'质量旋钮'+i),0,i)
  cyl('y',.297,.035,steel,[0,.0175,0],button)
  cyl('y',.271,.086,on?paint.orange:paint.navy,[0,.078,0],button,.25)
  cyl('y',.222,.011,on?paint.amber:paint.ink,[0,.1265,0],button)
  text(masses[i]+'',.394,.212,[0,.136,0],button,on?'#142946':'#e2f9ff',-Math.PI/2)
 }
}

function degreeMeter(p,paint,panel){
 const {group,box,soft,text,sleeve}=p
 const meter=control(named(group([0,1.34,0],panel),'累计转角'),3)
 soft([2.664,.69,.05],paint.ink,[0,0,.025],meter,.024)
 text('转角',.694,.315,[-.858,0,.056],meter,'#d7eeff')
 sleeve('z',.038,.067,.014,paint.amber,[1.044,.173,.057],meter)
 p.fixed.push(...meter.children)
 const codes=[63,6,91,79,102,109,125,7,127,111]
 const lit=named(new T.InstancedMesh(new T.BoxGeometry(),paint.amber,21),'转角亮段')
 lit.instanceMatrix.setUsage(T.DynamicDrawUsage)
 lit.frustumCulled=false;lit.userData.helper=true;lit.raycast=()=>{}
 meter.add(lit)
 const bars=[-.108,.284,.676].map((x,j)=>{
  const digit=named(group([x,0,.05],meter),'角度数位'+j)
  digit.updateMatrix()
  return [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].map(([i,k])=>{
   const scale=i?[.043,.182,.014]:[.192,.043,.014]
   const bar=box(scale,paint.amber,[i*.124,k*.232,.007],digit)
   bar.layers.set(1);bar.userData.batchSource=true
   const matrix=new T.Matrix4().makeScale(...scale).setPosition(bar.position).premultiply(digit.matrix)
   return {bar,matrix}
  })
 })
 return theta=>{
  const degrees=Math.round(theta/rad)
  if(degrees===meter.userData.degrees)return
  meter.userData.degrees=degrees
  const s=String(degrees).padStart(3)
  lit.count=0
  for(const [j,segments] of bars.entries()){
   const mask=s[j]===' '?0:codes[s[j]]
   for(const [k,{bar,matrix}] of segments.entries()){
    bar.visible=!!(mask&(1<<k))
    if(bar.visible)lit.setMatrixAt(lit.count++,matrix)
   }
  }
  lit.instanceMatrix.needsUpdate=true
 }
}

function makePanel(p,paint,values,data){
 const {group,box,soft,text,cyl,steel,marine,pack}=p
 const {navy,ink,trim,amber,coral,mint}=paint
 const panel=named(group([2.439,.705,-.251]),'测量控制箱')
 const body=group([0,0,0],panel)
 p.fixed.push(body)
 for(const x of [-1.11,1.11]){
  soft([.45,.086,.677],marine,[x,-2.012,-.217],body,.039)
  cyl('y',.119,.14,steel,[x,-1.899,-.217],body)
  for(const y of [-1.636,1.636]){
   cyl('z',.06,.019,steel,[x,y,-.4515],body)
   cyl('z',.032,.008,ink,[x,y,-.465],body,.032,6)
  }
 }
 named(soft([2.96,3.658,.348],navy,[0,0,-.268],body,.069),'控制箱背板')
 soft([2.9,3.59,.094],trim,[0,0,-.047],body,.042)
 for(let i=-5;i<=5;i++){
  const x=i*.156
  box([.074,.497,.012],ink,[x,-.405,-.448],body)
  box([.026,.497,.023],trim,[x-.05,-.405,-.4535],body)
 }
 text('匀速圆周运动',1.66,.26,[0,.369,-.445],body,'#adc9d9',0,Math.PI)
 const read=degreeMeter(p,paint,panel)
 for(const [slot,x,color,label,value] of [
  [0,-.679,coral,'拉力',data.mass?fmt(data.force)+' N':'—'],
  [2,.679,mint,'周期',data.time?fmt(data.period)+' s':'—']
 ]){
  const display=control(named(group([x,.664,0],panel),label+'表'),slot)
  p.fixed.push(display)
  soft([1.302,.491,.038],ink,[0,0,.019],display,.018)
  box([.044,.314,.01],color,[-.565,0,.043],display)
  text(label,.513,.179,[0,.111,.043],display,'#b3cede')
  text(value,1.095,.231,[.031,-.091,.043],display,slot?'#57f8e4':'#ff9988')
 }
 for(const [slot,y,label,options] of [
  [0,.123,'质量 g',masses.map(m=>m||'卸')],
  [2,-.393,'速率 m/s',speeds],
  [3,-.909,'转角 °',angles],
  [4,-1.425,'频闪 s',intervals.map(dt=>dt||'关')]
 ]){
  const row=control(named(group([-.985,y,0],panel),slots[slot].name),slot)
  p.fixed.push(row)
  soft([.696,.385,.032],navy,[0,0,.016],row,.016)
  text(label,.615,.198,[0,0,.037],row,slot===2?'#67ffe2':'#f0f9ff')
  const pitch=1.937/options.length
  for(const [i,value] of options.entries()){
   const active=i===values[slot],key=control(named(group([.381+(i+.5)*pitch,0,0],row),slots[slot].name+'键'+i),slot,i)
   const hue=slot===2?mint:slot===0?paint.orange:amber
   soft([pitch-.028,.389,.092],active?hue:navy,[0,0,.046],key,.039)
   text(String(value),pitch-.051,.197,[0,0,.096],key,active?'#101f36':'#def5ff')
  }
 }
 pack(body)
 return read
}

function create(values){
 const data=measure(values),duration=data.time*slow
 const k=makeKit(),p={...workshop(k),fixed:[]},{mat,basic}=p
 const paint={
  navy:mat('#143457',1,.29,.34),trim:mat('#166375',1,.35,.3),
  orange:mat('#ff8029',1,.14,.29),ink:basic('#071d32'),grid:basic('#547998'),
  amber:basic('#ffca4a'),ice:basic('#f5fcff'),active:basic('#75bce8'),
  mint:basic('#21f3c9'),coral:basic('#ff4c52')
 }
 const stops=makeBase(p,paint,values)
 const table=makeTable(p,paint,data),scope=makeScope(p,paint,data)
 const display=makePanel(p,paint,values,data)
 makeKeypad(p,paint,values[0])
 batchFixed(k.root,p.fixed,'转台固定件')
 function update(seconds){
  const now=T.MathUtils.clamp(seconds/slow,0,data.time)
  const theta=duration&&seconds>=duration?data.angle:now*data.omega
  table(theta,now)
  scope(theta,now)
  display(theta)
 }
 update(0)
 return {root:k.root,duration,stops,update}
}
