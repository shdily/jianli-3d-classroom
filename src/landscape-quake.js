import * as T from 'three'
import {terrain,trees,parameter as p,options,preset as test,reading as read,camera as lens,pal as C,PI,tau} from './landscape-kit.js'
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

// Split circles at the actual map edges and at the common epicentre.
// Paired vertices on opposite sides of a section share its exact centre.
function locatorCurves(k,map,limits,epic){
 const positions=[],colors=[],triangles=[]
 const angle=a=>(a+tau)%tau
 const sides=6
 function circle(x,z,radius,i,selected,paint){
  const y=.04+.005*i,width=selected?.029:.017,color=new T.Color(paint)
  const breaks=[0,tau,angle(Math.atan2(epic[2]-z,epic[0]-x))]
  const [a,b]=limits
  for(const sign of [-1,1]){
   const u=(sign*a-x)/radius,v=(sign*b-z)/radius
   if(Math.abs(u)<1)breaks.push(Math.acos(u),tau-Math.acos(u))
   if(Math.abs(v)<1)breaks.push(angle(Math.asin(v)),angle(PI-Math.asin(v)))
  }
  breaks.sort((a,b)=>a-b)
  for(let j=1;j<breaks.length;j++){
   const start=breaks[j-1],end=breaks[j],mid=(start+end)/2
   if(end-start<1e-10||Math.abs(x+radius*Math.cos(mid))>a||Math.abs(z+radius*Math.sin(mid))>b)continue
   const n=Math.ceil((end-start)*220/tau)
   for(let m=0;m<=n;m++){
    const t=start+(end-start)*m/n,c=Math.cos(t),s=Math.sin(t),base=positions.length/3
    for(let h=0;h<sides;h++){
     const u=tau*h/sides,r=radius+width*Math.cos(u)
     positions.push(x+r*c,y+width*Math.sin(u),z+r*s)
     colors.push(color.r,color.g,color.b)
     if(m){
      const p=base+h,q=base+(h+1)%sides
      triangles.push(p-sides,q-sides,p,q-sides,q,p)
     }
    }
    if((m===0||m===n)&&Math.min(a-Math.abs(x+radius*c),b-Math.abs(z+radius*s))<1e-8){
     for(let h=1;h<sides-1;h++)triangles.push(base,base+h,base+h+1)
    }
   }
  }
 }
 function finish(){
  const geom=new T.BufferGeometry(),m=k.basic('#ffffff')
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geom.setIndex(triangles)
  m.vertexColors=true
  k.mesh(geom,m,[0,0,0],map)
 }
 return {circle,finish}
}

// Mount each tilted panel to the narrow ledge in front of the section.
// Rails and feet inherit panel visibility and its assembly description.
function panelStand(w,screen,halfHeight,back,spacing){
 const {box,rod}=w
 const tilt=-screen.rotation.x,c=Math.cos(tilt),s=Math.sin(tilt)
 const dy=-screen.position.y,dz=4.017-screen.position.z
 const local=(x,y,z)=>[x,c*(dy+y)-s*(dz+z),s*(dy+y)+c*(dz+z)]
 const h=-halfHeight+.192,d=-back-.09
 // The foot is level, while the upper pad follows the panel. Cut the two
 // ends on their actual mating planes, retaining a round, straight shaft.
 const start=new T.Vector3(...local(0,.056,-.028)),end=new T.Vector3(0,h-.087,d)
 const centre=start.clone().lerp(end,.5),axis=end.clone().sub(start)
 const scale=new T.Vector3(.056,axis.length(),.056)
 const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
 const inverse=new T.Matrix4().compose(centre,rotation,scale).invert()
 const lower=new T.Plane().setFromNormalAndCoplanarPoint(
  new T.Vector3(0,-c,-s),new T.Vector3(...local(0,.059,-.028))).applyMatrix4(inverse)
 const upper=new T.Plane(new T.Vector3(0,1,0),.09-h).applyMatrix4(inverse)
 const strut=new T.CylinderGeometry(1,1,1,10)
 const {position,normal}=strut.attributes
 for(let j=0;j<position.count;j++){
  const plane=position.getY(j)>0?upper:lower,n=plane.normal
  position.setY(j,-(plane.constant+n.x*position.getX(j)+n.z*position.getZ(j))/n.y)
  if(normal.getY(j))normal.setXYZ(j,n.x,n.y,n.z)
 }
 for(const x of [-spacing,spacing]){
  box(local(x,.032,0),[.359,.054,.243],C.steel,screen,[tilt,0,0])
  box([x,h,d],[.227,.18,.18],C.silver,screen)
  w.put(strut,C.navy,[x,centre.y,centre.z],scale,rotation,screen)
  for(const side of [-1,1]){
   rod(local(x+side*.118,.057,-.024),local(x+side*.118,.075,-.024),.023,C.silver,screen,10)
  }
 }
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
 box([0,-.036,0],[halfX*2,.072,halfZ*2],'#97d0b5',stone)
 for(let j=0;j<8;j++){
  const dh=(top-.072)/8
  box([0,-.072-dh*(j+.5),0],[halfX*2,dh,halfZ*2],['#dfb687','#cc8067','#936160','#a67365'][j%4],stone)
 }
 for(let j=-6;j<=6;j++){
  box([j*5*s,.002,0],[j===0?.022:.009,.004,2*halfZ],j?C.mint:C.navy,map)
  if(Math.abs(j)<=4)box([0,.003,j*5*s],[2*halfX,.006,j===0?.022:.009],j?C.mint:C.navy,map)
 }
 for(const sign of [-1,1]){
  for(let j=0;j<10;j++){
   const h=.372+.353*Math.sin(j*23.913)**2
   trees(w,stone,sign*(5.12-.798*Math.sin(19*j)**2),-.005*h,-3.438+.752*j,h)
  }
  for(let j=0;j<7;j++){
   const h=.318+.372*Math.cos(j*5.419)**2
   w.taper([sign*(1.339+.46*j),.5*h,-3.54],.012,.279,h,j%2?C.pine:C.steel,stone,'y',6)
  }
 }
 const arrow=new T.Shape()
 arrow.moveTo(-.036,-.412);arrow.lineTo(.036,-.412);arrow.lineTo(.036,.352)
 arrow.lineTo(.143,.352);arrow.lineTo(0,.683);arrow.lineTo(-.143,.352);arrow.lineTo(-.036,.352)
 arrow.closePath()
 k.mesh(new T.ExtrudeGeometry(arrow,{depth:.047,bevelEnabled:false}),C.navy,[-4.128,0,0],map).rotation.x=-PI/2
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
 const curves=locatorCurves(k,map,[halfX-.071,halfZ-.071],epic)
 const land=group([0,top,0]);land.name='station array'
 unit(land,'三座台站','记录同一事件两种波的到达时刻。三个台站不共线，才能用三个距离在地图上唯一定位。')
 for(const [i,[a,b]] of network.entries()){
  const col=colors[i],info=list[i],x=a*s,z=-b*s
  const station=group([x,0,z],land)
  station.name='receiver '+unitNames[i];k.bind(station,3,i)
  drum([0,.059,0],.453,.118,i===index?C.amber:C.steel,station)
  soft([0,.224,0],[.551,.212,.444],C.snow,station)
  soft([0,.375,0],[.588,.09,.476],col,station)
  for(let j=0;j<5;j++)box([-.172+j*.086,.224,.227],[.047,.081,.014],C.navy,station)
  for(let j=0;j<3;j++)box([0,.173+.049*j,-.226],[.379,.023,.021],C.steel,station)
  // A tapered truss in two planes. Each diagonal meets its own leg at
  // the same interpolation fraction, including the two rear joints.
  for(const sign of [-1,1]){
   for(const face of [-1,1]){
    const foot=[.187*sign,.44,.112*face],head=[0,.995,0]
    box([foot[0],.438,foot[2]],[.083,.038,.075],C.steel,station)
    rod(foot,head,.018,C.steel,station)
    rod([0,.53,0],foot.map((p,j)=>(p+head[j])/2),.014,C.navy,station)
   }
  }
  rod([0,.418,0],[0,1.154,0],.026,C.navy,station)
  ball([0,1.154,0],.065,i===index?C.lemon:col,station,'light')
  for(const y of [.833,.936,1.039])rod([-(1.272-y)*.416,y,0],[(1.272-y)*.416,y,0],.023,col,station)
  const sign=display('station letter '+i,[0,.615,.211],.271,.245,unitNames[i],C.lemon,station,.205)
  soft([0,-.151,-.055],[.108,.068,.038],C.navy,sign)
  rod([0,.54,0],[0,.54,.186],.025,C.steel,station)
  curves.circle(x,z,info.radius*s,i,index===i,col)
  const to=[x,0,z]
  rod(origin,to,index===i?.029:.019,col,pin)
  if(index===i)rod(epic,[x,.051,z],.016,C.ink,map)
  for(const [speed,color,r] of [[6,C.lemon,.062],[4,C.aqua,.057]]){
   const front=group([0,0,0],pin)
   ball([0,0,0],r,color,front,'light')
   const bulb=group([0,.142,0],station)
   torus([0,0,0],.405,.024,color,bulb,'y','light')
   w.actions.push(t=>{
    const u=t%9,eta=info.distance/speed,arrived=u+1e-10>=eta
    front.visible=!arrived;bulb.visible=arrived&&u+1e-10<eta+.47
    front.position.lerpVectors(point.position,station.position,arrived?1:u/eta)
   })
  }
  tag(unitNames[i]+' 台  '+info.lag.toFixed(2)+' s',[x,top+.933,z],col,[0,1,2])
 }
 curves.finish()
 const current=list[index]
 const chart=group([-.333,1.04,4.147],floor,[-.136,0,0]);chart.name='lag chart'
 const times=o=>unit(o,'到时差记录板','每行对应一个台站。黄色与青色标记的间隔等于 S 波到时减去 P 波到时，可消去共同的发震时刻。')
 times(chart)
 soft([0,0,0],[5.302,1.799,.184],C.navy,chart)
 soft([0,0,.098],[5.142,1.668,.137],C.steel,chart)
 panelStand(w,chart,.8995,.092,2.129)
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
 panelStand(w,displayRead,.553,.0495,.697)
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
