import {terrain,trees,parameter as p,options,preset as test,reading as read,camera as lens,pal as C,PI,tau,Z} from './landscape-kit.js'
import {panel,type} from './element-tools.js'
import {unit} from './workshop-units.js'

// Coordinates in kilometres. East is +X, north is −Z and up is +Y.
export const network=[[-14,8],[14,8],[0,-10]]
export function rayTimes([east,north,depth]){
 return network.map(([x,y])=>{
  const radius=Math.hypot(x-east,y-north),distance=Math.hypot(radius,depth)
  return {distance,radius,p:distance/6,s:distance/4,lag:distance/12}
 })
}
function build(k,vs){
 const [east,north,depth,index]=vs,list=rayTimes(vs)
 const w=terrain(k,11.581,8.563),s=.167,top=2.298
 const {group,box,soft,rod,torus,ball,drum,tag,display,floor}=w
 const stone=group([0,top,0]);stone.name='layered section'
 unit(stone,'地层剖面','颜色只帮助区分深度。计算时假设整个地下介质均匀，波沿直线传播。')
 const halfX=5.535,halfZ=3.863
 const pin=group([0,top,0]),map=group([0,top,0])
 unit(pin,'震源与波路','相同斜距下，P 波先到，S 波后到。把两波到时差乘 12 km/s，可反推震源到台站的距离。')
 unit(map,'地表定位图','台站到震源的斜距、深度、地图上的水平距离形成直角三角形。三个水平距离决定三条定位圆弧。')
 box([0,-.038,0],[halfX*2,.066,halfZ*2],'#97d0b5',stone)
 for(let j=0;j<8;j++){
  const dh=(top-.072)/8
  box([0,-.072-dh*(j+.5),0],[halfX*2,dh,halfZ*2],['#dfb687','#cc8067','#936160','#a67365'][j%4],stone)
 }
 for(let j=-6;j<=6;j++){
  box([j*5*s,.006,0],[j===0?.022:.009,.009,2*halfZ],j?C.mint:C.navy,map)
  if(Math.abs(j)<=4)box([0,.006,j*5*s],[2*halfX,.009,j===0?.022:.009],j?C.mint:C.navy,map)
 }
 for(const sign of [-1,1]){
  for(let j=0;j<10;j++)trees(w,stone,sign*(5.12-.798*Math.sin(19*j)**2),0,-3.438+.752*j,.372+.353*Math.sin(j*23.913)**2)
  for(let j=0;j<7;j++){
   const h=.318+.372*Math.cos(j*5.419)**2
   w.taper([sign*(1.339+.46*j),.5*h,-3.54],.012,.279,h,j%2?C.pine:C.steel,stone,'y',6)
  }
 }
 rod([-4.128,.064,.412],[-4.128,.064,-.425],.036,C.navy,map)
 w.taper([-4.128,.064,-.517],.143,0,.331,C.navy,map,Z,7)
 const origin=[east*s,-depth*s,-north*s],epic=[east*s,.051,-north*s]
 const point=group(origin,pin);point.name='hypocentre'
 ball([0,0,0],.127,C.orange,point,'light')
 for(const side of ['x','y','z'])torus([0,0,0],.172,.018,C.lemon,point,side)
 rod(origin,epic,.016,C.orange,pin)
 const location=group(epic,map);location.name='epicentre'
 unit(location,'震中标记','震中是地下震源在地表的竖直投影。只增大深度会改变到时差，震中仍在同一格。')
 torus([0,0,0],.176,.025,C.orange,location,'y','light')
 ball([0,0,0],.098,C.red,location,'light')
 k.bind(location,2,depth===12?4:depth+2)
 const colors=[C.blue,C.indigo,'#bf465e']
 const unitNames=['A','B','C']
 const land=group([0,top,0]);land.name='station array'
 unit(land,'三座台站','记录同一事件两种波的到达时刻。三个台站不共线，才能用三个距离在地图上唯一定位。')
 for(const [i,[a,b]] of network.entries()){
  const col=colors[i],info=list[i],x=a*s,z=-b*s
  const station=group([x,0,z],land)
  station.name='receiver '+unitNames[i];k.bind(station,3,i)
  drum([0,.056,0],.404,.109,i===index?C.amber:C.steel,station)
  soft([0,.231,0],[.551,.331,.444],C.snow,station)
  soft([0,.343,0],[.588,.146,.476],col,station)
  for(let j=0;j<5;j++)box([-.172+j*.086,.221,.224],[.047,.081,.017],C.navy,station)
  for(const sign of [-1,1]){
   rod([.162*sign,.364,0],[0,.963,0],.021,C.steel,station)
   rod([0,.551,0],[.126*sign,.735,0],.021,C.navy,station)
  }
  rod([0,.415,0],[0,1.164,0],.026,C.navy,station)
  ball([0,1.154,0],.065,i===index?C.lemon:col,station,'light')
  for(const y of [.764,.867,.97])rod([-(1.204-y)*.416,y,0],[(1.204-y)*.416,y,0],.026,col,station)
  display('station letter '+i,[0,.554,.213],.271,.245,unitNames[i],C.lemon,station,.205)
  // Draw only the part of each exact circle contained in the map window.
  const radius=info.radius*s
  const bounds=[halfX-.071,halfZ-.071]
  const arc=t=>[x+radius*Math.cos(t),.04+.005*i,z+radius*Math.sin(t)]
  const inside=p=>Math.abs(p[0])<bounds[0]&&Math.abs(p[2])<bounds[1]
  for(let j=0;j<220;j++){
   const A=arc(j*tau/220),B=arc((j+1)*tau/220)
   if(inside(A)&&inside(B))rod(A,B,i===index?.029:.017,col,map,7,'light')
  }
  const to=[x,0,z]
  rod(origin,to,index===i?.029:.019,col,pin)
  if(index===i)rod(epic,[x,.051,z],.016,C.ink,map)
  for(const [speed,color,r] of [[6,C.lemon,.062],[4,C.aqua,.057]]){
   const front=group([0,0,0],pin)
   ball([0,0,0],r,color,front,'light')
   const bulb=group([0,.113,0],station)
   torus([0,0,0],.333,.031,color,bulb,'y','light')
   w.actions.push(t=>{
    const u=t%9,eta=info.distance/speed,q=u/eta
    front.visible=q<1;bulb.visible=u>=eta&&u<eta+.47
    front.position.set(...origin.map((a,j)=>a+(to[j]-a)*Math.min(q,1)))
   })
  }
  tag(unitNames[i]+' 台  '+info.lag.toFixed(2)+' s',[x,top+.933,z],col,[0,1,2])
 }
 const current=list[index]
 const chart=group([-.333,1.04,4.147],floor,[-.136,0,0]);chart.name='lag chart'
 const times=o=>unit(o,'到时差记录板','每行对应一个台站。黄色与青色标记的间隔等于 S 波到时减去 P 波到时，可消去共同的发震时刻。')
 times(chart)
 soft([0,0,0],[5.302,1.799,.184],C.navy,chart)
 soft([0,0,.098],[5.142,1.668,.137],C.steel,chart)
 panel(k,'station times',[0,0,.171],[5.049,1.607],[1136,361],(g,w,h)=>{
  const X=t=>w*(.11+t*.091)
  g.fillStyle='#132740';g.fillRect(0,0,w,h)
  g.fillStyle='#2a4660'
  for(let j=0;j<=9;j++){
   g.fillRect(X(j),.143*h,2,h*.726)
   type(g,j+'',X(j),h*.933,27,C.snow,500,'center')
  }
  type(g,'s',.972*w,h*.933,29,C.aqua,500,'center')
  type(g,'P',.35*w,h*.092,31,C.lemon,660,'center')
  type(g,'S',.606*w,h*.092,31,C.aqua,660,'center')
  for(const [j,q] of list.entries()){
   const y=(.28+.225*j)*h
   type(g,unitNames[j],.053*w,y,43,index===j?C.lemon:C.snow,630,'center')
   g.fillStyle='#56738d';g.fillRect(X(0),y,X(9)-X(0),4)
   g.fillStyle=j===index?'#fea521':'#b7dbef';g.fillRect(X(q.p),y-5,X(q.s)-X(q.p),10)
   for(const [time,col] of [[q.p,C.lemon],[q.s,C.aqua]]){
    g.fillStyle=col;g.fillRect(X(time)-6,y-35,12,70)
   }
  }
 },chart)
 const clock=group([0,0,.18],chart)
 box([0,0,0],[.009,1.177,.008],C.snow,clock,undefined,'light')
 w.actions.push(t=>{clock.position.x=5.049*(.11+.091*(t%9)-.5)})
 const displayRead=times(display('selected gap',[3.932,.856,4.11],2.057,.981,current.lag.toFixed(3)+' s',C.aqua,chart.parent,.115,unitNames[index]+' 台 · S − P'))
 tag('震源',[origin[0],top+origin[1],origin[2]],C.orange,[2])
 tag('震中',[epic[0],top+.124,epic[2]],C.red,[0,1,2])
 return w.finish(i=>{
  stone.visible=i!==2;pin.visible=i===2;chart.visible=i!==1&&i!==2
  displayRead.visible=chart.visible
 })
}
export const quake={
 id:'landscape-quake',name:'三台地震定位网',field:'地球内部',stage:'初中',
 question:'同一次地震，为什么各台站记录的 P 波和 S 波到时差不同？',
 params:[p('震中东向坐标',-6,6,2,2,'km'),p('震中北向坐标',-6,6,2,-2,'km'),p('震源深度',4,12,2,8,'km'),options('观察台站',['A 台','B 台','C 台'])],
 views:[
  lens('台站全景',.325,.483,[0,1.289,.403],10.828,'每个小站接收先到的 P 波和后到的 S 波。点选字母小站，观察前面的计时板。'),
  lens('震中交会',0,1.568,[0,2.333,0],9.442,'向上为北，方格边长 5 km。以台站为圆心、用扣除深度影响后的水平距离画圆，三条圆弧在红点处交会。'),
  lens('看进地下',.127,.293,[0,1.755,0],6.262,'黄色亮点是 P 波，青色是 S 波。从地下震源到台站的斜距大于地图上的水平距离。增大深度试试。'),
  lens('读到时差',0,.133,[1,.952,4.218],5.55,'横轴从发震时刻起，每大格 1 秒。黄色竖线为 P 波到时，青色为 S 波到时。比较三行中两线的间距。')
 ],
 presets:[test('A 台看浅源',2,-2,4,0),test('同地更深',2,-2,12,0),test('换到 C 台',2,-2,12,2),test('对称站位',0,0,8,0)],
 measure(v){const a=rayTimes(v)[v[3]];return [read('S − P 到时差',a.lag,'s',3),read('P 波用时',a.p,'s',3),read('S 波用时',a.s,'s',3),read('震中水平距离',a.radius,'km',2)]},
 explain:'设 P 波每秒走 6 千米，S 波每秒走 4 千米。沿同一条路径，每千米 S 波比 P 波多用十二分之一秒。两次到时相减还能消去共同的发震时刻。若相差 1 秒，台站到震源的斜距就是 12 千米。深度已知时，用勾股定理换算水平距离。一座台站只能确定一个圆，两圆可能交于两点，第三座不共线台站能区分这两个位置。',
 formula:'Δt = d / vₛ − d / vₚ。d = 12 km/s × Δt。水平距离 = √(d² − 深度²)。',
 limit:'假想小区域，三台站在同一水平面，岩层均匀、各向同性，速度为教学近似值。地图只显示框内的圆弧，亮点表示波到达的位置，不表示岩石移动。真实定位还需处理地球结构、未知深度、观测误差和更多台站。不能用于地震预测。',
 challenge:{question:'只把震源向正下方移深，地表三条定位圆弧会改变吗？',answer:'不会。到时差随斜距增大，但水平距离未变。重新计算半径时必须用新的深度。'},
 sources:[['IRIS · 地震位置如何确定','https://www.iris.edu/hq/inclass/fact-sheet/how_are_earthquakes_located'],['IRIS · 两类地震波与波速近似值','https://www.iris.edu/hq/inclass/animation/693'],['USGS · 用波的到时反演震源','https://earthquake.usgs.gov/static/lfs/nshm/workshops/thailand2007/CSMpp2_Basic.pdf#page=28']],
 related:['seismic','pythagoras','speed','circle'],build
}
