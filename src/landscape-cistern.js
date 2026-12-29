import * as T from 'three'
import {panel,type} from './element-tools.js'
import {unit} from './workshop-units.js'
import {terrain,trees,elbow,parameter as p,preset as test,reading as read,camera as lens,pal as C,PI,Y,tau} from './landscape-kit.js'

export function budget([depth,area,yieldPct,capacity]){
 const rain=depth*area,delivered=rain*yieldPct/100
 const collected=Math.min(delivered,capacity)
 return {rain,collected,delivered,missed:rain-delivered,overflow:delivered-collected,capacity}
}
function build(k,values){
 const [depth,area]=values,a=budget(values)
 const w=terrain(k,11.6,6.28)
 const {box,soft,drum,group,ball,rod,tag,pulseDots,floor}=w
 const ground=.113
 unit(floor,'校园地面与树木','从上方找出屋顶、树木和小路。落在树下和小路上的雨不会进入屋顶的集水槽，算水量时只量屋顶盖住的那块地。')
 soft([0,.0605,0],[11.24,.105,5.93],'#a6dcc6',floor)
 for(let j=0;j<23;j++){
  box([-5.27+j*.478,ground+.0155,1.88],[.449,.031,.349],j%2?C.snow:'#ddedee',floor)
 }
 for(let i=0;i<11;i++){
  const size=.682+.246*Math.abs(Math.sin(i*2))
  trees(w,floor,-5.1+i*1.04,ground-.005*size,-2.56,size)
 }
 const length=area*.04,cx=-.74-length*.5,roof=group([cx,ground,-.312])
 unit(roof,'集雨屋顶','雨竖直落下，从正上方看屋顶盖住了多少平方米。点楼房改变屋顶大小，保持雨量不变，比较两次接到的水量。')
 // Horizontal projected area grows with room count. Rain is vertical.
 const shed=group([0,0,0],roof)
 shed.name='catchment building'
 k.bind(shed,1,area===120?60:Math.min(120,area+20))
 soft([0,.982,0],[length-.24,1.964,2.945],C.snow,shed)
 const bays=area/10
 for(let j=0;j<bays;j++){
  const x=(j-(bays-1)*.5)*(length-.47)/bays
  for(const y of [.589,1.461]){
   box([x,y,1.49],[.297,.583,.035],C.steel,shed)
   box([x,y+.02,1.5295],[.244,.503,.044],j===2?C.lemon:'#8edcf9',shed)
   for(const side of [-1,1])box([x+side*.07225,y+.034,1.5645],[.1165,.033,.026],C.snow,shed)
   box([x,y+.036,1.567],[.028,.523,.031],C.snow,shed)
   box([x,y,-1.4905],[.294,.531,.036],C.navy,shed)
   box([x,y,-1.52],[.24,.476,.023],C.sky,shed)
   for(const side of [-1,1])box([x+side*.07325,y+.098,-1.543],[.1185,.031,.023],C.snow,shed)
   box([x,y,-1.543],[.028,.476,.023],C.snow,shed)
  }
 }
 for(const sign of [-1,1]){
  for(const y of [.54,1.346])for(let i=0;i<4;i++){
   box([sign*(length/2-.0985),y,-.91+.587*i],[.043,.543,.469],C.blue,shed)
   box([sign*(length/2-.0685),y,-.91+.587*i],[.017,.457,.39],C.sky,shed)
  }
 }
 for(const y of [.057,.964,1.89])box([0,y,0],[length-.164,.08,3.008],C.blue,shed)
 // One broad pitched plane, modeled as standing-seam metal roofing.
 const rake=.167,roofY=2.61,underside=roofY-.0685/Math.cos(rake)
 const infill=new T.Shape()
 infill.moveTo(-1.468,1.964);infill.lineTo(1.468,1.964)
 infill.lineTo(1.468,underside+1.468*Math.tan(rake))
 infill.lineTo(-1.468,underside-1.468*Math.tan(rake));infill.closePath()
 const wall=new T.ExtrudeGeometry(infill,{depth:length-.245,bevelEnabled:false})
 wall.rotateY(PI/2)
 w.put(wall,'#628eac',[(.245-length)/2,0,0],[1,1,1],[0,0,0],shed)
 const top=group([0,roofY,0],shed,[rake,0,0])
 top.name='roof pitch'
 box([0,0,0],[length,.137,3.34/Math.cos(rake)],'#1763ab',top)
 for(let j=0;j<bays*2;j++){
  const x=(j+.5)*length/(bays*2)-length/2
  box([x,.0775,0],[.172,.018,3.32/Math.cos(rake)],j%2?'#2b8cca':'#3ea9d9',top)
  box([x-.095,.0935,0],[.01,.05,3.32/Math.cos(rake)],'#78cae5',top)
 }
 const edge=group([0,2.125,1.72],shed)
 edge.name='eave gutter'
 unit(edge,'檐口集水槽','沿着屋顶的斜面往低处看，雨水汇进这条长槽。顺着槽内的亮点找到右端的小圆孔，水从这里流进管道。')
 // Leave an open trough under the low eave, ending at the pipe mouth.
 box([0,-.096,0],[length+.046,.036,.252],C.navy,edge)
 for(const sign of [-1,1])box([0,.011,sign*.111],[length+.046,.178,.03],C.navy,edge)
 box([-length/2-.0115,.011,0],[.023,.178,.192],C.steel,edge)
 box([0,-.055,0],[length,.046,.192],depth?C.aqua:C.steel,edge)
 // The end of each brace sits flat against the blue fascia. Its other
 // end meets the underside of the shelf without protruding through it.
 const braces=group(undefined,edge)
 const profile=new T.Shape([[-.216,-.219],[-.216,-.195],[-.065,-.16],[.076,-.16]].map(([z,y])=>new T.Vector2(z,y)))
 const brace=new T.ExtrudeGeometry(profile,{depth:.036,bevelEnabled:false}).rotateY(-PI/2)
 for(let i=0;i<=bays;i++){
  const x=(i/bays-.5)*(length-.39)
  box([x,-.137,-.066],[.052,.046,.372],C.steel,edge)
  w.put(brace,C.steel,[x+.018,0,0],undefined,undefined,braces)
 }
 const count=depth?Math.floor(5+depth*.6):0
 const feed=unit(group(),'进水管','有些雨水留在屋面上或溅到槽外。这场雨中，每接到 100 升雨水，就有 '+values[2]+' 升顺着管道到达水箱。')
 feed.name='inlet pipe'
 const start=[-.717,ground+edge.position.y,roof.position.z+edge.position.z]
 // Both pipes meet 16-sided openings. Use the same section at the join
 // and along the tube, including the slope of the first run from the eave.
 function pipe(points,r,color,parent,signal,n,speed,bend){
  const path=elbow(points,bend)
  w.pipe(path,r,color,parent,points.length*14,16)
  w.pulse(path,r*1.07,signal,n,speed,parent)
  return path.getTangentAt(0)
 }
 const inlet=pipe([start,[-.295,2.22,start[2]],[-.175,2.205,-.3],[1.287,2.196,-.3],[1.287,1.972,-.3]],.077,C.blue,feed,C.aqua,Math.ceil(a.delivered/850),.274,.112)
 // Seat a solid end plate between the two cheeks of the trough. The back
 // face stops the rectangular water strip, the front is normal to the pipe.
 const plate=new T.Shape()
 plate.moveTo(-.096,-.078);plate.lineTo(.096,-.078)
 plate.lineTo(.096,.1);plate.lineTo(-.096,.1);plate.closePath()
 const mouth=new T.Path()
 mouth.absellipse(0,0,.077,.077*inlet.x,0,tau,true)
 plate.holes.push(mouth)
 const endPlate=new T.ExtrudeGeometry(plate,{depth:.023,bevelEnabled:false,curveSegments:8})
 const vertices=endPlate.attributes.position
 for(let i=0;i<vertices.count;i++)if(vertices.getZ(i)>0)
  vertices.setZ(i,.023-vertices.getY(i)*inlet.y/inlet.x)
 endPlate.computeVertexNormals()
 w.put(endPlate,C.steel,[length/2,0,0],undefined,[0,PI/2,0],edge)
 if(depth)pulseDots('gutter runoff',bays,.024,C.sky,edge,(o,i,t)=>{
  o.position.set(.0115+(length-.06)*(((t*.46+i/bays)%1)-.5),-.024,0)
 })
 for(const [x,z,height] of [[-.055,-.3,2.20426],[-.46,start[2],2.22704]]){
  const low=ground+.059,high=height-.077
  drum([x,(low+high)/2,z],.041,high-low,C.steel,feed,Y,12)
  drum([x,ground+.0295,z],.104,.059,C.navy,feed,Y,16)
 }
 const rain=group([0,0,0],roof);rain.name='rain streaks'
 unit(rain,'云与雨滴','想象雨水在平地上积成一层。每平方米积 1 毫米深，就有 1 升水。看雨滴落在哪里，整场雨的水量要用雨深和面积来算。')
 if(depth){
  const cloud=group([0,3.98,0],rain)
  for(let i=0;i<19;i++){
   const x=Math.sin(i*11.753)*length*.394,z=Math.cos(i*7.29)*1.025
   ball([x,.112*Math.sin(i*11),z],[length*.18,.254+.133*(i%3),.713],i%5===0?'#d0e5fb':i%2?'#e6effa':'#b8d0e5',cloud)
  }
  k.bind(rain,0,0)
  // The trajectories are fixed. Only the vertical translations change.
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,6,4),k.basic('#2e95dc'),count*4)
  drops.name='falling rain';rain.add(drops)
  drops.frustumCulled=false
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const paths=Array.from({length:drops.count},(_,i)=>{
   const rib=(i*7+Math.floor(i/7))%(bays*2)
   const x=(rib+.5)*length/(2*bays)-length/2+.058*Math.sin(i*571.31),z=1.548*Math.sin(i*7.391)
   const y=roofY+.0865/Math.cos(rake)-z*Math.tan(rake)+.065
   return {matrix:new T.Matrix4().makeScale(.024,.065,.024).setPosition(x,0,z),y}
  })
  w.actions.push(t=>{
   for(let i=0;i<paths.length;i++){
    const {matrix,y}=paths[i],u=(t*1.046+i*.62119)%1
    matrix.elements[13]=y+(3.774-y)*(1-u)
    drops.setMatrixAt(i,matrix)
   }
   drops.instanceMatrix.needsUpdate=true
  })
 }
 const tank=group([1.287,ground,-.3])
 unit(tank,'储水箱','剖开的这一面能看到水位。水没到箱口时，来多少就存多少。换大水箱再比较读数，水箱有空位也要有水流进来才有用。')
 tank.name='water cistern';k.bind(tank,3,a.capacity===3000?6000:3000)
 drum([0,.1275,0],1.015,.255,C.steel,tank,Y,64)
 const ratio=a.collected/a.capacity
 // Every tank has the same cutaway drawing size. Its own scale always runs
 // from empty to the selected capacity, not to an implied constant volume.
 if(ratio>0){
  const g=group([0,.255,0],tank)
  g.name='collected fraction';g.scale.y=ratio
  w.put(new T.CylinderGeometry(.899,.899,1.464,80,1,true),'#169cdc',[0,.732,0],undefined,undefined,g)
  w.put(new T.CircleGeometry(.899,80),C.aqua,[0,1.464,0],undefined,[-PI/2,0,0],g,'light')
 }
 const cut=PI*.396,stop=cut+PI*1.205
 w.shell([0,.987,0],.961,1.464,.062,C.silver,tank,Y,cut,stop-cut,'#557398')
 const foot=[[1.015,.255],[1.015,.303],[1.008,.319],[.961,.319],[.961,.255]]
 w.put(new T.LatheGeometry(foot.map(p=>new T.Vector2(...p)),64),C.navy,undefined,undefined,undefined,tank)
 // The lip at full scale is open to a side catch box. The visible
 // drain can leave the box below the crest without draining the tank.
 const collar=group([0,1.719,0],tank)
 collar.name='overflow crest'
 const section=[[.899,0],[.984,0],[.984,.028],[.899,.028],[.899,0]].map(p=>new T.Vector2(...p))
 for(const [lo,hi] of [[cut,PI/2-.112],[PI/2+.112,stop]]){
  w.put(new T.LatheGeometry(section,Math.ceil(16*(hi-lo)),lo,hi-lo),C.navy,undefined,undefined,undefined,collar)
 }
 for(let j=0;j<9;j++){
  const th=cut+(stop-cut)*(j+.25)/9
  drum([Math.sin(th)*.985,1.019,Math.cos(th)*.985],.024,1.4,C.steel,tank,Y,10)
 }
 const lid=[[.078,1.747],[.975,1.747],[.975,1.839],[.953,1.859],[.078,1.859],[.078,1.747]]
 w.put(new T.LatheGeometry(lid.map(p=>new T.Vector2(...p)),64),C.silver,undefined,undefined,undefined,tank)
 w.shell([0,1.922,0],.282,.126,.204,C.teal,tank,Y,0,tau)
 for(let i=0;i<8;i++)drum([.242*Math.sin(i*PI/4),1.997,.242*Math.cos(i*PI/4)],.025,.024,C.snow,tank,Y,6,'metal')

 const gauge=unit(group(undefined,tank),'水位标尺','从底部的零刻度往上数，每格代表 '+a.capacity/10+' 升。橙色指针与水面齐平。换水箱时先看容量，每格代表的升数也会改变。')
 const ruler=group([-.558,.255,.953],gauge)
 box([0,.732,0],[.183,1.586,.08],C.ink,ruler)
 for(let j=0;j<=10;j++)box([j%5?-.026:0,1.464*j/10,.045],[j%5?.085:.145,.017,.01],C.snow,ruler,undefined,'light')
 const marker=group([0,1.464*ratio,.0665],ruler)
 marker.name='tank fill marker'
 box([0,0,0],[.282,.048,.033],C.orange,marker,undefined,'light')
 for(const sign of [-1,1])box([sign*.1075,0,-.0515],[.032,.041,.07],C.orange,marker,undefined,'light')
 // A flat-ended bracket intersects a round wall. Match both collars'
 // actual 64-sided edges all the way to the back face of the scale.
 for(const [y,r] of [[.212,1.015],[1.765,.975]]){
  const arc=Array.from({length:33},(_,i)=>new T.Vector2(r*Math.sin((i-16)*tau/64),r*Math.cos((i-16)*tau/64)))
  const edge=x=>{
   const i=arc.findIndex(p=>p.x>=x),a=arc[i-1],b=arc[i]
   return new T.Vector2(x,T.MathUtils.lerp(a.y,b.y,(x-a.x)/(b.x-a.x)))
  }
  const l=-.6005,h=-.5155
  const profile=new T.Shape([edge(l),...arc.filter(p=>p.x>l&&p.x<h),edge(h),new T.Vector2(h,.913),new T.Vector2(l,.913)])
  const support=new T.ExtrudeGeometry(profile,{depth:.03,bevelEnabled:false}).rotateX(PI/2)
  w.put(support,C.steel,[0,y+.015,0],undefined,undefined,gauge)
 }
 // Both slim displays face the aisle. Their low supports have a level
 // sole and a sloping top cut to the angle of the front housing.
 function readout(id,x,z,width,text,caption,color,name,note){
  const height=width*.28,tilt=.25,s=Math.sin(tilt),c=Math.cos(tilt)
  const screen=unit(group([x,ground,z],floor,[0,.165,0]),name,note)
  screen.name=id
  const y=.046+height*c/2
  const face=group([0,y+.011*s,0],screen,[-tilt,0,0])
  box([0,y,-.011*c],[width,height,.022],C.navy,screen,[-tilt,0,0])
  soft([0,0,-.036],[width-.08,height-.057,.028],C.steel,face)
  const display=panel(k,id+' face',[0,0,0],[width,height],[560,157],(ctx,w,h)=>{
   ctx.fillStyle=C.navy;ctx.fillRect(0,0,w,h)
   ctx.fillStyle=C.ink;ctx.fillRect(5,5,w-10,h-10)
   type(ctx,text,w/2,h*.323,h*.481,color,750,'center',w*.94)
   type(ctx,caption,w/2,h*.79,h*.267,C.snow,570,'center',w*.94)
  },face)
  display.material.polygonOffset=true
  display.material.polygonOffsetFactor=-1;display.material.polygonOffsetUnits=-1
  ;(k.readouts??=[]).push(display)
  const leg=new T.BoxGeometry(.074,.03,.018),p=leg.attributes.position
  for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setY(i,.015+p.getZ(i)*s/c)
  leg.computeVertexNormals()
  for(const x of [-.49,.49]){
   const footZ=height*s/2-.011*c
   box([x,.008,footZ],[.134,.016,.134],C.navy,screen)
   w.put(leg,C.steel,[x,.031,footZ],undefined,undefined,screen)
  }
 }
 readout('tank output',1.658,1.249,1.58,a.collected+' L','可存 '+a.capacity+' L',C.aqua,
  '储水量读数屏','上行显示雨后存水量 '+a.collected+' 升，下行显示水箱容量 '+a.capacity+' 升。水箱标尺分成十格，每格代表 '+a.capacity/10+' 升。')
 // The second path only carries the excess beyond the storage capacity.
 const drain=unit(group(),'溢流管','找到箱口旁的小槽。水位到达满格后，再流来的水才会越过槽口，沿管道排出。刚好装满时，管口还没有水滴。')
 const sump=group([1.287,ground,-.3],drain)
 sump.name='overflow box'
 // Match the round shell up to the exact full-scale lip.
 const back=new T.BoxGeometry(.01,.243,.264,1,1,12)
 const pos=back.attributes.position
 for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)<0?Math.sqrt(.961**2-pos.getZ(i)**2)-.001:.962)
 back.computeVertexNormals()
 w.put(back,C.steel,[0,1.5975,0],undefined,undefined,sump)
 box([1.063,1.495,0],[.202,.038,.264],C.steel,sump)
 for(const sign of [-1,1])box([1.063,1.63,sign*.119],[.202,.232,.026],C.navy,sump)
 const port=new T.Shape()
 port.moveTo(-.106,-.116);port.lineTo(.106,-.116);port.lineTo(.106,.116);port.lineTo(-.106,.116);port.closePath()
 const hole=new T.Path()
 hole.absarc(0,0,.081,0,tau,true);port.holes.push(hole)
 const face=new T.ExtrudeGeometry(port,{depth:.021,bevelEnabled:false,curveSegments:8})
 w.put(face,C.steel,[1.143,1.63,0],undefined,[0,PI/2,0],sump)
 const nozzle=[3.609,.616,-.3]
 pipe([[2.451,ground+1.63,-.3],[2.84,ground+1.63,-.3],[2.84,.845,-.3],[3.609,.845,-.3],nozzle],.081,C.steel,drain,C.lemon,a.overflow?Math.ceil(a.overflow/500):0,.354)
 const wet=group([4.149,ground,-.351])
 unit(wet,'雨水花园','看花园上方的管口有没有水滴。换大水箱后再看，有多少水留在了水箱里，流到花园的水又少了多少？')
 soft([0,.0775,0],[2.249,.155,2.256],C.rock,wet)
 soft([0,.181,0],[2.015,.052,2.04],a.overflow?'#19bfce':'#ad9562',wet)
 for(let j=0;j<16;j++){
  const th=j*tau/16,x=Math.cos(th),z=Math.sin(th)
  ball([x,.205,z],[.217,.151,.197],j%3?C.silver:C.snow,wet)
  for(const s of [-1,1])rod([x,.167,z],[x+s*.125,.463+.172*Math.sin(j),z+.088],.032,j%3?C.pine:C.lime,wet)
 }
 if(a.overflow)pulseDots('overflow drops',10,.046,C.aqua,wet,(o,i,t)=>{
  const u=(i*.151+t*2.2)%1
  const start=nozzle[1]-ground-.046
  o.position.set(nozzle[0]-wet.position.x+.024*Math.cos(i*3.1),start-(start-.207-.046)*u*u,nozzle[2]-wet.position.z+.019*Math.sin(i))
 })
 readout('spill output',4.096,1.145,1.86,a.overflow+' L','溢出',C.lemon,
  '溢流量读数屏','看雨水花园前的读数。到达水箱的 '+a.delivered+' 升减去存下的 '+a.collected+' 升，得到溢流量 '+a.overflow+' 升。')
 const share=a.rain?a.collected/a.rain:0
 const bar=unit(group([0,ground,2.508],floor),'储水占比条','把落到屋顶的全部雨水分成十份，蓝色表示最后存下的那部分。比如蓝色占六格，就是每 10 升存下 6 升。没有下雨时不显示蓝色。')
 bar.name='storage share'
 soft([0,.0365,0],[7.9,.073,.258],C.navy,bar)
 if(share>0)box([-3.86*(1-share),.0815,0],[7.72*share,.017,.15],C.blue,bar,undefined,'light')
 if(share<1)box([3.86*share,.0815,0],[7.72*(1-share),.017,.15],C.steel,bar,undefined,'light')
 for(let j=1;j<10;j++)box([.772*(j-5),.0965,0],[.013,.013,j===5?.15:.074],C.navy,bar,undefined,'light')
 tag('屋顶投影 '+area+' m²',[0,roofY+.116,0],C.blue,[0,1],roof)
 tag('集水槽',[length/2-.378,.1,0],C.navy,[1],edge)
 tag('水箱 '+(100*ratio).toFixed(1)+'%',[-.018,1.736,.685],C.teal,[0,2],tank)
 tag('溢流口',[3.511,.943,-.31],C.orange,[0,2,3],drain)
 tag('雨水花园',[.298,.45,.614],C.pine,[3],wet)
 return w.finish(i=>{rain.visible=i!==1})
}

export const cistern={
 id:'landscape-cistern',name:'雨水去哪了',field:'水循环',stage:'小学',
 question:'相同的一场雨，换大水箱就一定能多存水吗？',
 params:[p('降雨量',0,50,5,30,'mm'),p('屋顶水平投影',60,120,10,100,'m²'),p('收集比例',50,100,10,80,'%'),p('水箱容量',1000,6000,500,2000,'L')],
 views:[
  lens('校园全景',.419,.42,[0,1.148,0],9.589,'观察屋顶、集水槽、水箱和雨水花园。蓝色短条在底座前方表示最终储水量占屋顶总降水量的比例。'),
  lens('屋顶与水槽',-.245,.754,[-2.647,1.512,.227],5.554,'暂时隐藏云雨。点楼房改变屋顶大小，雨量要乘水平投影面积，不能用倾斜屋面的实际面积。'),
  lens('水箱剖面',.031,.122,[1.337,1.091,.057],3.402,'点水箱改变容量。每小格占当前容量的十分之一。先读储水量，再比较装满比例。'),
  lens('溢流去向',.481,.349,[3.672,.975,-.043],4.121,'达到容量后，多余的来水沿右侧溢流管流进花园。若未装满，溢流口应没有水滴。')
 ],
 presets:[test('一场雨',30,100,80,2000),test('换大水箱',30,100,80,4000),test('更大容量',30,100,80,6000),test('没有降雨',0,100,80,2000)],
 measure(v){const a=budget(v);return [read('实际存水',a.collected,'L',0),read('到达水箱',a.delivered,'L',0),read('溢入花园',a.overflow,'L',0),read('途中损失',a.missed,'L',0)]},
 explain:'1 平方米的平地上，1 毫米厚的一层水正好是 1 升。100 平方米的屋顶遇到 30 毫米降雨，共接到 3000 升。若有八成能进水箱，就有 2400 升到达。容量 2000 升时会溢出 400 升。换成 4000 升的水箱，能留下全部 2400 升，再换更大的也不会多出水来。',
 formula:'屋顶总降水量（升）= 雨量（毫米）× 水平投影面积（平方米）。到达量 = 总量 × 收集比例。总量 = 途中损失 + 实际存水 + 溢流量。',
 limit:'一次降雨前水箱为空，中途不取水。降雨均匀且竖直，给定收集比例概括湿润、飞溅等损失。读数对应雨后，水滴仅提示路径。水箱按各自满量程绘制，外形大小不表示容量。无雨时比例条留空。',
 challenge:{question:'保持 100 平方米、八成收集率和 2000 升容量。雨量达到多少毫米时刚好装满？',answer:'每毫米能收集 80 升，2000 ÷ 80 = 25 毫米。此时刚好装满，没有溢出。'},
 sources:[['维多利亚州农业厅 · 屋顶降水量和收集比例','https://agriculture.vic.gov.au/farm-management/water/farm-water-solutions/resources-for-managing-water-use-on-farms/Securing-water-for-rainfed-dairy-farm.pdf#page=18'],['弗吉尼亚雨水收集手册 · 水箱容量与溢流','https://www.beaufortcountysc.gov/stormwater/documents/documents/Education-and-Outreach/RWH_Manual2009.pdf#page=39']],
 related:['rainfall','watershed','area','ratio'],build
}
