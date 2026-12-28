import * as T from 'three'
import {wheelHeight} from './courses.js'
import {studyPart} from './study-part.js'
import {workshop} from './instrument-parts.js'
const PI=Math.PI,tau=2*PI
const reading=(value,precision)=>{
 const display=+value.toFixed(precision)
 return (Math.abs(display-value)<1e-9?'':'≈')+display
}
// Sweep the circular profile at equal increments of model time. The
// ordinary TubeGeometry resamples by arc length, which would make a timed
// draw range surge ahead or lag behind the cabin near the crests.
function timedCurve(k,point,slope,duration,radius,colour,trace=false){
 const rings=duration*8,sides=8,stride=3*sides
 const position=new T.BufferAttribute(new Float32Array((rings+1)*stride),3)
 const triangles=[]
 const profile=Array.from({length:sides},(_,i)=>[radius*Math.cos(i*tau/sides),radius*Math.sin(i*tau/sides)])
 function station(i,t){
  const [x,y,z]=point(t),angle=Math.atan(slope(t)),dx=-Math.sin(angle),dy=Math.cos(angle)
  for(let j=0;j<sides;j++){
   const [d,h]=profile[j]
   position.setXYZ(i*sides+j,x+d*dx,y+d*dy,z+h)
  }
 }
 for(let i=0;i<=rings;i++){
  station(i,duration*i/rings)
  if(!i)continue
  for(let j=0;j<sides;j++){
   const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides
   triangles.push(a,b,a+sides,b,b+sides,a+sides)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',position);geometry.setIndex(triangles)
 const mesh=k.mesh(geometry,k.basic(colour))
 mesh.name=trace?'sine-trace':'sine-reference'
 if(!trace)return mesh
 position.setUsage(T.DynamicDrawUsage)
 let previous=0
 const update=t=>{
  const end=Math.ceil(t*rings/duration)
  geometry.setDrawRange(0,end*sides*6)
  position.clearUpdateRanges()
  // Reset the former moving ring when moving either way through time.
  if(previous&&previous!==end){
   station(previous,duration*previous/rings)
   position.addUpdateRange(previous*stride,stride)
  }
  if(end){
   station(end,t)
   position.addUpdateRange(end*stride,stride)
  }
  position.needsUpdate=true
  previous=end
 }
 return {mesh,update}
}
const front=(obj)=>{obj.rotation.x=PI/2;return obj}
export function wheel(k,[a,T0],step){
 const {group,rod,ball,cyl,soft,mesh,label,glow,tick,mat,basic}=k
 const {sleeve,text}=workshop(k)
 const r=a*.225,x=-2.19,y=.16,z=.24
 const hub=group([x,y,z]),rim=group([0,0,0],hub)
 const white=mat('#ffdfb4',1,.43,.23),blue=mat('#076e73',1,.52,.24),carbon=mat('#342d27',1,.62,.24)
 const red=mat('#ff421b',1,.32,.24),cyan=mat('#08b4aa',1,.36,.22),orchid=mat('#fdae2f',1,.38,.19)
 const glass=mat('#0c3941',1,.69,.13),neon=basic('#47fff6'),purple=basic('#ffcf70'),coral=basic('#ff8252'),ice=basic('#d5f1ff')
 red.emissive.set('#c21e01');cyan.emissive.set('#004664');orchid.emissive.set('#9e3f00')
 const frontRing=(r,w,m,pos,group)=>mesh(new T.TorusGeometry(r,w,8,100),m,pos,group)
 // Place the paired trestles behind the wheel. The rotating truss and
 // the upright cabins occupy separate depth intervals for every radius.
 const supports=[],braces=[],feet=[],bearings=[],borders=[]
 const ground=y-10*.225,planes=[-.354,-.128]
 for(const dz of [-.887,-.575]){
  for(const u of [-1,1]){
   const bottom=[x+u*.88,ground+.218,z+dz],top=[x+u*.112,y-.199,z+dz]
   supports.push(rod(bottom,top,.08,blue))
   supports.push(rod([bottom[0],bottom[1],bottom[2]+.08],[top[0],top[1],top[2]+.08],.012,neon))
   feet.push(soft([.29,.159,.26],carbon,[bottom[0],ground+.0795,bottom[2]],undefined,.028))
   feet.push(soft([.299,.034,.27],purple,[bottom[0],ground+.176,bottom[2]],undefined,.014))
   for(const side of [-1,1])feet.push(cyl(.019,.023,.027,white,[bottom[0]+side*.115,ground+.2065,bottom[2]],undefined,8))
   braces.push(rod([bottom[0]-u*.072,bottom[1],bottom[2]],[x,-1.214,z+dz],.026,white))
  }
  braces.push(rod([x-.539,-1.214,z+dz],[x+.539,-1.214,z+dz],.039,white))
  bearings.push(sleeve('z',.105,.233,.126,carbon,[0,0,dz],hub))
  bearings.push(frontRing(.198,.012,neon,[0,0,dz+.075],hub))
 }
 studyPart(supports,'人字支架','前后两副支架把轮轴固定在离地 10 m 处，改变半径时轮心高度保持不变。')
 studyPart(braces,'支架横撑与斜撑','横撑连接两侧支腿，斜撑把下部围成三角形。观察它们与转动辐条的相对位置。')
 studyPart(feet,'地脚与紧固件','支腿通过地脚固定在基座上。换成不同的转动周期时，地脚仍留在原位。')
 const deck=group([x,ground,z-.294])
 const plinth=[]
 for(const [r,h,yy,m] of [[1.63,.066,-.107,carbon],[1.57,.014,-.067,neon],[1.53,.044,-.038,blue],[1.476,.016,-.008,carbon]]){
  const o=cyl(r,r+.029,h,m,[0,yy,0],deck);o.scale.z=.79
  plinth.push(o)
 }
 for(let j=0;j<11;j++){
  const a=(j-5)*.198
  const o=soft([.114,.039,.044],j%2?purple:neon,[1.669*Math.sin(a),-.107,1.32*Math.cos(a)],deck,.012);o.rotation.y=a
  borders.push(o)
 }
 studyPart([...plinth,...borders],'地面基座','以基座上表面为高度零点。座舱中心到达最低点时，距地面还剩 '+(10-a)+' m。')
 const cabins=[],N=12
 const spokes=[],lacing=[],pins=[],windows=[],roofs=[],ordinary=[],redBody=[],outline=[]
 const porthole=mat('#7f2420'),lamps=[basic('#ffaf48'),basic('#ffe4a9'),basic('#6dfaf2')]
 for(let i=0;i<N;i++){
  const b=i*tau/N,px=r*Math.cos(b),py=r*Math.sin(b)
  for(const [j,dz] of planes.entries()){
   const offset=dz+(j?-.046:.046),next=b+tau/N
   const spoke=rod([.207*Math.cos(b),.207*Math.sin(b),offset],[px,py,offset],.015,i===0?coral:i%3?white:cyan,rim)
   if(i)spokes.push(spoke)
   else studyPart(spoke,'观测舱半径','这根辐条指向红舱。它从水平位置转过角 θ 时，舱心相对轮心的高度是 '+a+' sin θ 米。')
   lacing.push(rod([px*.41,py*.41,offset],[r*.86*Math.cos(next),r*.86*Math.sin(next),offset],.009,purple,rim))
   lacing.push(rod([px,py,dz],[r*Math.cos(next),r*Math.sin(next),planes[1-j]],.012,blue,rim))
  }
  lacing.push(ball(.02,white,[(px+r*Math.cos(b+tau/N))/2,(py+r*Math.sin(b+tau/N))/2,(planes[0]+planes[1])/2],rim))
  pins.push(rod([px,py,-.411],[px,py,0],.021,white,rim))
  pins.push(sleeve('z',.022,.049,.048,blue,[px,py,-.024],rim))
  const g=group([px,py,0],rim)
  cabins.push(g)
  if(i===0)g.name='observed-cabin'
  const m=i===0?red:[blue,orchid,cyan][i%3],unit=(.49+a*.08)*(i===0?1.19:1)
  g.scale.setScalar(unit)
  // The pivot is on the back wall. Separating sill, glass and roof
  // leaves a continuous front window instead of burying it in the body.
  const body=i?ordinary:redBody
  body.push(front(cyl(.076,.076,.012,carbon,[0,0,.006],g)))
  body.push(soft([.322,.073,.322],m,[0,-.1105,.173],g,.034))
  windows.push(soft([.301,.165,.337],i===0?porthole:glass,[0,.0085,.1805],g,.027))
  body.push(soft([.312,.02,.326],m,[0,.101,.175],g,.01))
  for(const s of [-1,1]){
   windows.push(soft([.103,.086,.014],lamps[i===0?0:i%3===1?1:2],[s*.065,.013,.356],g,.007))
   windows.push(rod([s*.16,.111,.32],[s*.16,-.074,.32],.009,white,g))
  }
  roofs.push(soft([.33,.041,.357],i===0?coral:m,[0,.1315,.18],g,.02))
  body.push(soft([.192,.017,.015],i===0?coral:neon,[0,-.101,.3415],g,.006))
  if(i===0){
   // Leave the sight line open on the right, including at maximum radius.
   const halo=mesh(new T.TorusGeometry(.23,.011,8,88,1.7*PI),coral,[0,0,.385],g)
   halo.rotation.z=.15*PI
   studyPart([halo,ball(.027,ice,[0,0,.388],g)],'舱心标记','拖动光圈中央的白点即可转轮。图上记录的是白点的高度，读数不会加上舱顶的高度。')
   glow([0,0,.14],'#ff540d',1,g)
  }
 }
 studyPart(spokes,'等分辐条','相邻两根辐条的夹角是 30°。匀速转动时，经过一格要用一圈时间的十二分之一。')
 studyPart(lacing,'轮架交叉撑','斜撑把前后两层轮缘连成一体。转动时，轮缘上各点经过相同的转角。')
 studyPart(pins,'座舱转轴','各座舱绕自己的小轴相对轮架回转。小轴随轮缘走圆周，舱顶依然水平。')
 studyPart(redBody,'观测舱','红舱从最右端出发，先上升。跟踪同一只舱，经过 '+T0+' 秒它才回到原位置。')
 studyPart(ordinary,'其余座舱','这些舱与红舱共用一个转动周期。起始位置不同，到达最高点的时刻也不同。')
 studyPart(windows,'舱窗与窗柱','把窗柱作为竖直方向的参照。轮架转过半圈时，座舱的位置变了，窗柱依旧竖直。')
 studyPart(roofs,'水平舱顶','模型让每个座舱相对轮架反向转过同样的角度，保持顶棚水平，忽略实际摆动。')
 for(const [j,dz] of planes.entries()){
  outline.push(frontRing(r,.045,j?blue:orchid,[0,0,dz],rim))
  outline.push(frontRing(r+.011,.011,j?neon:purple,[0,0,dz+(j?.055:-.055)],rim))
  outline.push(frontRing(.84*r,.027,cyan,[0,0,dz],rim))
  outline.push(frontRing(.79*r,.009,neon,[0,0,dz],rim))
 }
 studyPart(outline,'双层轮缘','最外圈的座舱转轴距轮心 '+a+' m。半径越大，座舱中心上下运动的幅度就越大。')
 const ledGeo=new T.SphereGeometry(.018,7,5)
 const leds=new T.InstancedMesh(ledGeo,ice,72);rim.add(leds)
 for(let i=0;i<72;i++){const th=i*tau/72;leds.setMatrixAt(i,new T.Matrix4().makeTranslation(.84*r*Math.cos(th),.84*r*Math.sin(th),planes[1]+.045))}
 studyPart(leds,'轮缘分度灯','一圈有 72 个等距灯点，每隔 5° 一点。从起点转到最高处，红舱走过 18 个灯距。')
 bearings.push(rod([0,0,-.983],[0,0,.148],.101,blue,hub))
 studyPart(bearings,'轮轴与轴承','主轴穿过支架上的两只轴承。轮心固定在离地 10 m 处，正弦曲线的中线也在这一高度。')
 const boss=sleeve('z',.105,.211,.38,blue,[0,0,-.24],rim)
 const cover=front(cyl(.148,.148,.062,white,[0,0,.179],hub))
 const cap=frontRing(.11,.013,purple,[0,0,.223],hub)
 const centre=ball(.074,neon,[0,0,.284],hub)
 studyPart([boss,cover,cap,centre],'轮毂与中心灯','辐条汇到轮毂。中心灯与红舱等高时，红舱可能正在上升，也可能正在下降。')
 glow([0,0,.284],'#66daff',.54,hub)
 // The independent axis is real model time; the player speed only affects the demonstration.
 const start=.012,end=3.95,duration=90,scaleX=(end-start)/duration
 const point=t=>[start+scaleX*t,y+(wheelHeight(a,T0,t)-10)*.225,z]
 const line=basic('#7193bd',.68)

 const grid=[],limits=[],period=[],samples=[]
 for(let j=0;j<=9;j++){
  const px=start+j*10*scaleX
  grid.push(rod([px,y-r-.079,z-.121],[px,y+r+.076,z-.121],.005,line))
  const number=text(String(j*10),.282,.153,[px,y-r-.201,z-.116],k.root,'#c8e3ff')
  if(number)grid.push(number)
 }
 studyPart(grid,'时间网格','横轴从 0 秒到 90 秒，相邻竖线相隔 10 秒。改变每圈用时，横轴的刻度仍然相同。')
 for(const v of [y-r,y+r])limits.push(rod([start,v,z-.092],[end,v,z-.092],.009,line))
 studyPart(limits,'最高与最低线','上下两条线分别表示 '+(10+a)+' m 和 '+(10-a)+' m。两线间的高度差是直径，取一半才是振幅。')
 studyPart(rod([start,y,z-.092],[end,y,z-.092],.009,mat('#597395')),'轮心高度线','这条中线表示 10 m。曲线上升穿过它时，观测舱在轮心右侧，下降穿过时在左侧。')
 const firstTurn=start+T0*scaleX,railY=y+r+.151
 period.push(rod([start,railY,z-.099],[firstTurn,railY,z-.099],.012,purple))
 for(const dx of [start,firstTurn])period.push(rod([dx,railY-.046,z-.099],[dx,railY+.046,z-.099],.016,purple))
 const periodText=text('T = '+T0+' s',.791,.167,[(start+firstTurn)/2,railY+.134,z-.095],k.root,'#ffdc8c')
 if(periodText)period.push(periodText)
 studyPart(period,'首圈时间尺','两端对准起点和第一次回到起点的时刻。经过 '+T0+' 秒，高度相同，运动方向也相同。')
 const path=Array.from({length:duration*8+1},(_,i)=>point(i/8))
 const positions=[],colors=[]
 for(let j=1;j<path.length;j++){
  const b=path[j],a=path[j-1]
  const vert=(p,t)=>{positions.push(p[0],t?p[1]:y,z-.02);colors.push(t?.12:.005,t?.95:.04,t?1:.36)}
  vert(a,true);vert(a,false);vert(b,false);vert(a,true);vert(b,false);vert(b,true)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const band=mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 studyPart(band,'高度差色带','色带从 10 m 中线延伸到曲线。带子在中线上方时高度差为正，在下方时为负。')
 const slope=t=>a*.225*tau/T0*Math.cos(t*tau/T0)/scaleX
 const curve=timedCurve(k,point,slope,duration,.024,'#316da4')
 for(let j=0;j<=9;j++){
  const pos=point(10*j);samples.push(ball(.041,ice,pos))
  if(j===0||j===9||j===6)glow(pos,'#32adff',.37)
 }
 const trace=timedCurve(k,point,slope,duration,.036,'#09b4b3',true),dot=group()
 studyPart(samples,'十秒采样点','每隔 10 秒记录一次高度。若两个记录之间跨过最高点，采样值就会低于实际峰值。')
 studyPart(curve,'参考曲线','横坐标是经过的秒数，纵坐标是舱心高度。整条曲线预先给出 90 秒内的变化。')
 studyPart(trace.mesh,'已走过的曲线','亮线从出发时刻画到当前时刻。拖动红舱或读数点，观察已经走过的曲线怎样改变。')
 dot.name='sine-live'
 studyPart(dot,'高度读数点','向右拖动读数点，按时间顺序查看舱心高度。波峰和波谷处，竖直方向的速度为零。')
 ball(.079,basic('#dd461c'),[0,0,0],dot);frontRing(.114,.018,basic('#fa9b39'),[0,0,0],dot)
 const stops=[0,T0/4,T0*.75,T0,duration]
 const atTime=time=>{
  const t=Math.max(0,Math.min(duration,time))
  const n=t<=stops[1]?0:t<=stops[2]?1:t<=stops[3]?2:3
  return {seek:n+(t-stops[n])/(stops[n+1]-stops[n])}
 }
 const seekCurve=px=>atTime((px-start)/scaleX)
 seekCurve.planeZ=z
 for(const obj of [dot,curve,trace.mesh])k.dragXY(obj,seekCurve)
 let currentTime=stops[step]
 const seekCabin=(px,py)=>{
  if(Math.hypot(px-x,py-y)<r*.2)return
  const a=Math.atan2(py-y,px-x)
  const first=((a/tau)%1+1)%1*T0
  // On later turns, select the closest copy of the same angular position.
  // Retain the drag origin across chapter boundaries while the pointer is held.
  const turn=Math.max(0,Math.min(Math.floor((duration-first+1e-9)/T0),Math.round((currentTime-first)/T0)))
  currentTime=first+turn*T0
  return atTime(currentTime)
 }
 seekCabin.planeZ=z+.388*cabins[0].scale.x
 k.dragXY(cabins[0],seekCabin)
 const tether=rod([0,0,0],[1,0,0],.013,coral)
 tether.name='sine-link'
 studyPart(tether,'等高连线','连线两端的高度始终相同。一端跟着舱心转圈，另一端沿时间轴向右画出正弦曲线。')
 const component=rod([0,0,0],[0,1,0],.012,purple)
 studyPart(component,'竖直分量','竖线从轮心高度延伸到读数点。它的有向长度是半径乘转角的正弦，再加 10 m 得到离地高度。')
 const moving=label('观测舱',[0,0,.4],'#ffb58e',cabins[0]);moving.pin=[0,-58]
 const live=label('10 m',[0,0,0],'#80ffe8',dot);live.pin=[43,45]
 if(step===2)label(10+a+' m',point(T0/4),'#f6ffc0')
 if(step===0)label('轮心 10 m',[0,0,.284],'#ffe3ac',hub).pin=[-126,27]
 label('90 s',[end,y,z],'#cdf1ff').pin=[4,50]
 tick(u=>{
  const t=stops[step]+u*(stops[step+1]-stops[step])
  currentTime=t
  const b=t*tau/T0,f=point(t),cx=x+r*Math.cos(b)
  rim.rotation.z=b;cabins.forEach(g=>g.rotation.z=-b)
  dot.position.set(...f);live.text=reading(t,3)+' s · '+reading(wheelHeight(a,T0,t),2)+' m'
  const depth=.388*cabins[0].scale.x
  component.position.set(f[0],(f[1]+y)/2,z-.059)
  component.scale.y=Math.abs(f[1]-y)
  const v=new T.Vector3(f[0]-cx,0,-depth)
  tether.position.set((cx+f[0])*.5,f[1],z+depth*.5)
  tether.scale.y=v.length()
  tether.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
  trace.update(t)
 })
 k.view([.19,.06,.01,.08][step],[.12,.08,.035,.09][step],.963)
}
