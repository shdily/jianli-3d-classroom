import * as T from 'three'
import {unit} from './workshop-units.js'
import {terrain,trees,parameter as p,preset as test,reading as read,camera as lens,pal as C,PI,Y,tau,scaleBar} from './landscape-kit.js'

export function budget([depth,area,yieldPct,capacity]){
 const rain=depth*area,delivered=rain*yieldPct/100
 const collected=Math.min(delivered,capacity)
 return {rain,collected,delivered,missed:rain-delivered,overflow:delivered-collected,capacity}
}
function build(k,values){
 const [depth,area]=values,a=budget(values)
 const w=terrain(k,11.6,6.28)
 const {box,soft,drum,group,ball,rod,torus,route,tag,scale,pulseDots,display,floor}=w
 soft([0,.061,0],[11.24,.104,5.93],'#a6dcc6',floor)
 for(let j=0;j<23;j++){
  box([-5.27+j*.478,.13,1.88],[.449,.031,.349],j%2?C.snow:'#ddedee',floor)
 }
 for(let i=0;i<11;i++)trees(w,floor,-5.1+i*1.04,.121,-2.56,.682+.246*Math.abs(Math.sin(i*2)))
 const length=area*.04,cx=-.74-length*.5,roof=group([cx,.112,-.312])
 unit(roof,'集雨屋顶','雨滴竖直落下，覆盖面积按屋顶的水平投影计算。屋面坡度帮助排水。')
 // Horizontal projected area grows with room count. Rain is vertical.
 const shed=group([0,0,0],roof)
 shed.name='catchment building'
 k.bind(shed,1,area===120?60:Math.min(120,area+20))
 soft([0,.98,0],[length-.24,1.968,2.945],C.snow,shed)
 const bays=area/10
 for(let j=0;j<bays;j++){
  const x=(j-(bays-1)*.5)*(length-.47)/bays
  for(const y of [.589,1.461]){
   box([x,y,1.489],[.297,.583,.035],C.steel,shed)
   box([x,y+.02,1.524],[.244,.503,.044],j===2?C.lemon:'#8edcf9',shed)
   box([x,y+.034,1.55],[.261,.033,.026],C.snow,shed)
   box([x,y+.036,1.551],[.028,.523,.031],C.snow,shed)
   box([x,y,-1.489],[.294,.531,.036],C.navy,shed)
   box([x,y,-1.513],[.24,.476,.023],C.sky,shed)
   box([x,y+.098,-1.536],[.265,.031,.023],C.snow,shed)
  }
 }
 for(const sign of [-1,1]){
  for(const y of [.54,1.346])for(let i=0;i<4;i++){
   box([sign*(length/2-.117),y,-.91+.587*i],[.043,.543,.469],C.blue,shed)
   box([sign*(length/2-.087),y,-.91+.587*i],[.017,.457,.39],C.sky,shed)
  }
 }
 for(const y of [.057,.964,1.89])box([0,y,0],[length-.164,.08,3.008],C.blue,shed)
 // One broad pitched plane, modeled as standing-seam metal roofing.
 const rake=.167
 const infill=new T.Shape()
 infill.moveTo(-1.468,1.911);infill.lineTo(1.468,1.911)
 infill.lineTo(1.468,2.31+1.468*Math.tan(rake))
 infill.lineTo(-1.468,2.31-1.468*Math.tan(rake));infill.closePath()
 const wall=new T.ExtrudeGeometry(infill,{depth:length-.245,bevelEnabled:false})
 wall.rotateY(PI/2)
 w.put(wall,'#628eac',[(.245-length)/2,0,0],[1,1,1],[0,0,0],shed)
 const top=group([0,2.31,0],shed,[rake,0,0])
 soft([0,0,0],[length,.137,3.34/Math.cos(rake)],'#1763ab',top)
 for(let j=0;j<bays*2;j++){
  const x=(j+.5)*length/(bays*2)-length/2
  box([x,.078,0],[.172,.017,3.32/Math.cos(rake)],j%2?'#2b8cca':'#3ea9d9',top)
  box([x-.091,.091,0],[.018,.05,3.32/Math.cos(rake)],'#78cae5',top)
 }
 const edge=group([0,1.961,1.72],shed)
 const gutter=o=>unit(o,'集水槽与进水管','把檐口径流汇入水箱。收集比例已经扣除屋面湿润、飞溅等损失。')
 gutter(edge)
 soft([0,0,0],[length+.093,.174,.201],C.navy,edge)
 box([0,.08,0],[length,.032,.124],depth?C.aqua:C.steel,edge)
 const count=depth?Math.floor(5+depth*.6):0
 const feed=gutter(group())
 route([[-.76-length,2.148,1.406],[-.295,2.148,1.406],[-.175,2.148,-.3],[1.287,2.148,-.3],[1.287,2.037,-.3]],.077,C.blue,feed,C.aqua,Math.ceil(a.delivered/850),.274,.082)
 for(const [x,z] of [[-.18,-.336],[-.295,1.4]]){
  drum([x,1.091,z],.041,1.958,C.steel,feed)
  drum([x,.141,z],.104,.059,C.navy,feed)
 }
 const rain=group([0,0,0],roof);rain.name='rain streaks'
 unit(rain,'云与雨滴','雨量表示一次降雨积成的水层厚度。模型用雨滴标出路径，读数按整场降雨结算。')
 if(depth){
  const cloud=group([0,3.98,0],rain)
  for(let i=0;i<19;i++){
   const x=Math.sin(i*11.753)*length*.394,z=Math.cos(i*7.29)*1.025
   ball([x,.112*Math.sin(i*11),z],[length*.18,.254+.133*(i%3),.713],i%5===0?'#d0e5fb':i%2?'#e6effa':'#b8d0e5',cloud)
  }
  k.bind(rain,0,0)
  pulseDots('falling rain',count*4,.024,'#2e95dc',rain,(o,i,t)=>{
   const x=length*.478*Math.sin(i*571.31),z=1.548*Math.sin(i*7.391)
   const y=2.503-z*Math.tan(rake),u=(t*1.046+i*.62119)%1
   o.position.set(x,y+(3.774-y)*(1-u),z);o.scale.y=.065
  })
 }
 const tank=group([1.287,.121,-.3])
 unit(tank,'储水箱与标尺','满格对应当前容量。实际存水量取到达量与容量中较小的一个，空余容量不能增加来水。')
 tank.name='water cistern';k.bind(tank,3,a.capacity===3000?6000:3000)
 drum([0,.128,0],1.015,.226,C.steel,tank,Y,64)
 const ratio=a.collected/a.capacity
 // Every tank has the same cutaway drawing size. Its own scale always runs
 // from empty to the selected capacity, not to an implied constant volume.
 if(ratio>0){
  const g=group([0,.255,0],tank)
  g.name='collected fraction';g.scale.y=ratio
  drum([0,.732,0],.872,1.464,'#169cdc',g,Y,72)
  drum([0,1.466,0],.872,.011,C.aqua,g,Y,72,'light')
 }
 w.shell([0,.986,0],.961,1.493,.062,C.silver,tank,Y,PI*.396,PI*1.205,'#557398')
 for(const y of [.236,1.743])torus([0,y,0],.939,.061,C.navy,tank)
 for(let j=0;j<9;j++){
  const th=j*tau/13+PI*.392
  rod([Math.sin(th)*.97,.215,Math.cos(th)*.97],[Math.sin(th)*.97,1.749,Math.cos(th)*.97],.024,C.steel,tank)
 }
 drum([0,1.803,0],.975,.112,C.silver,tank,Y,64)
 w.rim([0,1.913,0],.282,.126,C.teal,tank,Y,8,.025)
 const marker=scale(.255,1.719,-.558,.763,10,ratio,tank)
 marker.name='tank fill marker'
 display('tank output',[1.658,.356,1.249],1.498,.374,a.collected+' L',C.aqua,floor,.17,'可存 '+a.capacity+' L')
 // The second path only carries the excess beyond the storage capacity.
 const drain=unit(group(),'溢流管','水箱盛满后才有溢流，溢流量等于到达量减去已存的水量。')
 route([[2.143,1.83,-.3],[2.84,1.83,-.3],[2.84,.845,-.3],[3.609,.845,-.3],[3.609,.616,-.3]],.081,C.steel,drain,C.lemon,a.overflow?Math.ceil(a.overflow/500):0,.354)
 const wet=group([4.149,.122,-.351])
 unit(wet,'雨水花园','承接溢流管排出的水。把总降水量分成途中损失、实际存水和溢流三份，可核对水量收支。')
 soft([0,.069,0],[2.249,.155,2.256],C.rock,wet)
 soft([0,.143,0],[2.015,.111,2.04],a.overflow?'#19bfce':'#ad9562',wet)
 for(let j=0;j<16;j++){
  const th=j*tau/16,x=Math.cos(th),z=Math.sin(th)
  ball([x,.205,z],[.217,.151,.197],j%3?C.silver:C.snow,wet)
  for(const s of [-1,1])rod([x,.167,z],[x+s*.125,.463+.172*Math.sin(j),z+.088],.032,j%3?C.pine:C.lime,wet)
 }
 if(a.overflow)pulseDots('overflow drops',10,.046,C.aqua,wet,(o,i,t)=>{
  const u=(i*.151+t*2.2)%1
  o.position.set(-.54+.099*Math.cos(i*3.1),.518-.32*u,.051+.065*Math.sin(i))
 })
 display('spill output',[4.096,.368,1.095],1.787,.467,a.overflow+' L',C.lemon,floor,.314,'溢出')
 const share=a.rain?(a.collected/a.rain):0
 scaleBar(w,group([0,.122,0],floor),0,2.508,7.72,share,C.blue,C.steel)
 tag('屋顶投影 '+area+' m²',[cx,2.716,.04],C.blue,[0,1])
 tag('集水槽',[-1.118,2.166,1.389],C.navy,[1])
 tag('水箱 '+(100*ratio).toFixed(1)+'%',[1.269,1.849,.385],C.teal,[0,2])
 tag('溢流口',[3.511,.943,-.31],C.orange,[0,2,3])
 tag('雨水花园',[4.447,.563,.263],C.pine,[3])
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
