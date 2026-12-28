import * as T from 'three'
import {terrain,parameter as p,options,preset as test,reading as read,camera as lens,pal as C,PI,tau,Z,rad,clamp} from './landscape-kit.js'
import {panel,type} from './element-tools.js'
import {unit} from './workshop-units.js'

const sunDE=[23.44,0,-23.44]
export function dayCurve([latitude,season,hour]){
 const phi=latitude*rad,dec=sunDE[season]*rad,A=Math.sin(phi)*Math.sin(dec),B=Math.cos(phi)*Math.cos(dec)
 const altitude=h=>Math.asin(clamp(A+B*Math.cos((h-12)*PI/12),-1,1))/rad
 const duration=Math.acos(clamp(-A/B,-1,1))*24/PI
 return {duration,phi,dec,sun:sunDE[season],altitude,elevation:altitude(hour)}
}
function build(k,vs){
 const [latitude,season,hour]=vs
 const q=dayCurve(vs),{phi,dec,duration,sun}=q
 const w=terrain(k,11.116,5.167),{soft,group,box,drum,torus,rod,ball,tag,display,floor}=w
 const R=2.137,core=group([-2.627,2.848,-.262],floor)
 unit(core,'地球与自转轴','将自转轴竖直固定，比较地轴与入射光的相对方向。蓝紫色半球处在夜晚，青色半球得到光照。')
 core.name='polar clock'
 // The rotation axis is held upright. Rays point from (+cos δ, +sin δ, 0)
 // to the origin. A parallel is on the day side exactly where x·s > 0.
 const star=new T.Vector3(Math.cos(dec),Math.sin(dec),0)
 const at=(p,t,r)=>[r*Math.cos(p)*Math.cos((t-12)*PI/12),r*Math.sin(p),-r*Math.cos(p)*Math.sin((t-12)*PI/12)]
 const globe=new T.SphereGeometry(R,128,80),n=globe.attributes.normal,vertex=new T.Vector3()
 const paint=[],night=new T.Color('#153465'),day=new T.Color('#14c8c7')
 for(let i=0;i<n.count;i++){
  vertex.fromBufferAttribute(n,i)
  const score=star.dot(vertex)
  const color=night.clone().lerp(day,clamp(.5+score*13))
  color.multiplyScalar(.82+.144*vertex.y+.115*Math.abs(score))
  paint.push(...color.toArray())
 }
 globe.setAttribute('color',new T.Float32BufferAttribute(paint,3))
 k.mesh(globe,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),[0,0,0],core).name='day night globe'
 for(let j=0;j<12;j++){
  // One full great circle contains two meridians.
  const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),PI*j/12)
  const radius=R+.008
  for(let m=0;m<80;m++){
   const vertex=l=>new T.Vector3(radius*Math.cos(l*tau/80),radius*Math.sin(l*tau/80),0).applyQuaternion(rot)
   rod(vertex(m),vertex(m+1),.0054,'#669abe',core,6,'light')
  }
 }
 for(let lat=-75;lat<=75;lat+=15)if(Math.abs(lat-latitude)>.1)torus([0,Math.sin(lat*rad)*R,0],(R+.009)*Math.cos(lat*rad),lat===0?.014:.007,lat===0?'#cee6fc':'#649cb9',core,'y','light',120)
 for(const sign of [-1,1]){
  const cap=Math.acos(Math.sin(23.44*rad))*sign
  if(Math.abs(phi-cap)>.042)torus([0,R*Math.sin(cap),0],Math.cos(cap)*R+.01,.012,C.snow,core,'y','light',80)
 }
 const line=group([0,0,0],core,[0,0,dec])
 unit(line,'晨昏圈','晨昏圈所在平面与太阳光垂直。它同纬圈的交点给出几何日出和日落的位置。')
 torus([0,0,0],R+.029,.016,C.aqua,line,'x','light',150)
 const ray=group([0,0,0],core,[0,0,dec])
 unit(ray,'平行太阳光','光线相对赤道面的倾角随季节改变。至日直射纬度约为北纬或南纬 23.44°。')
 for(const dy of [-.627,0,.627]){
  rod([2.731,dy,0],[3.034,dy,0],.017,C.amber,ray)
  w.taper([2.641,dy,0],.082,0,.192,C.orange,ray,'x',10)
 }
 rod([0,-2.77,0],[0,2.674,0],.052,C.steel,core)
 for(const s of [-1,1]){
  drum([0,s*2.244,0],.103,.14,C.silver,core)
  drum([0,s*2.342,0],.083,.134,C.navy,core)
  if(s>0)ball([0,2.524,0],.077,C.red,core)
 }
 drum([0,-2.717,0],1.331,.195,C.steel,core)
 drum([0,-2.598,0],1.18,.065,C.silver,core)
 drum([0,-2.498,0],.538,.155,C.navy,core)
 torus([0,-2.498,0],.519,.042,C.orange,core)
 const track=group([0,0,0],core)
 unit(track,'昼夜纬圈','橙色弧长占整圈的比例乘 24 小时就是几何昼长。整圈在亮面为极昼，整圈在暗面为极夜。')
 track.name='selected parallel'
 const arc=(start,stop,color)=>{
  const steps=Math.ceil((stop-start)*7)
  for(let i=0;i<steps;i++){
   const pos=f=>at(phi,start+(stop-start)*f/steps,R+.052)
   rod(pos(i),pos(i+1),.047,color,track,9,'light')
  }
 }
 arc(0,12-duration/2,C.indigo);arc(12-duration/2,12+duration/2,C.amber);arc(12+duration/2,24,C.indigo)
 // Separate the moving sample and the selected instant along the normal.
 // The narrow polar clearances also need to accommodate the axle collars.
 const selected=group(at(phi,hour,R+.258),core);selected.name='selected solar time'
 selected.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),selected.position.clone().normalize())
 const small=Math.abs(latitude)>=80
 ball([0,0,0],small?.031:.06,C.red,selected,'light')
 torus([0,0,0],small?.079:.102,.012,C.snow,selected,'z','light')
 const clock=o=>unit(o,'时刻标记','红点固定在选定的真太阳时。黄点沿同一纬圈逐时移动，同步指向曲线上的太阳高度。')
 clock(selected)
 k.bind(selected,2,(hour+1)%24)
 const probe=clock(group([0,0,0],core));probe.name='moving solar time'
 ball([0,0,0],.04,C.lemon,probe,'light')
 w.actions.push(t=>{probe.position.set(...at(phi,(t*2)%24,R+.145))})
 const board=group([2.986,2.823,.089],floor,[-.068,0,0]);board.name='altitude instrument'
 unit(board,'太阳高度曲线','图上高度为零的横线对应理想地平线。找出曲线高于这条线的时段，把它们的时长相加。')
 soft([0,0,-.13],[4.841,3.792,.266],C.steel,board)
 soft([0,0,.032],[4.737,3.651,.129],C.navy,board)
 for(let j=0;j<9;j++)box([0,.86-.18*j,-.267],[3.082,.067,.033],C.navy,board)
 for(const x of [-2.18,2.18])for(const y of [-1.633,1.633])drum([x,y,-.269],.076,.043,C.silver,board,Z,6)
 for(const s of [-1,1]){
  soft([s*1.833,-2.248,-.143],[.192,1.101,.244],C.steel,board)
  soft([s*1.833,.099,.033],[.11,3.577,.138],C.silver,board)
  soft([s*1.833,.107,.002],[.189,3.277,.18],C.navy,board)
  for(const t of [-1,1])drum([s*2.255,t*1.666,.109],.066,.053,C.silver,board,Z,6,'metal')
 }
 const W=4.366,H=2.996
 const ux=t=>.103+.856*t/24,uy=a=>.487-.327*a/90
 panel(k,'altitude per hour',[0,0,.119],[W,H],[1048,720],(ctx,width,height)=>{
  const X=h=>ux(h)*width,Y=a=>uy(a)*height
  ctx.fillStyle='#132846';ctx.fillRect(0,0,width,height)
  ctx.fillStyle='#1a5362';ctx.fillRect(X(0),Y(90),X(24)-X(0),Y(0)-Y(90))
  for(let i=-2;i<=2;i++){
   ctx.fillStyle=i?'#3f6b85':'#eeeeff';ctx.fillRect(X(0),Y(45*i),X(24)-X(0),i?1.5:3)
   type(ctx,(45*i)+'°',width*.049,Y(45*i),28,C.snow,550,'center')
  }
  for(let h=0;h<=24;h+=4){
   ctx.fillStyle='#47819d';ctx.fillRect(X(h),Y(90),2,Y(-90)-Y(90))
   type(ctx,h+'',X(h),height*.863,27,C.snow,550,'center')
  }
  for(let j=0;j<240;j++){
   const a=q.altitude(j/10),b=q.altitude((j+1)/10)
   ctx.lineWidth=7;ctx.strokeStyle=(a+b)>0?C.amber:'#a699ff';ctx.beginPath()
   ctx.moveTo(X(j/10),Y(a));ctx.lineTo(X((j+1)/10),Y(b));ctx.stroke()
  }
  ctx.fillStyle='#eaf5ff';ctx.fillRect(X(hour)-1.5,Y(90),3,Y(-90)-Y(90))
  ctx.beginPath();ctx.arc(X(hour),Y(q.elevation),13,0,tau);ctx.fillStyle=C.red;ctx.fill()
  type(ctx,'太阳高度',width*.171,height*.064,39,C.aqua,730,'center')
  type(ctx,q.elevation.toFixed(1)+'°',width*.857,height*.064,41,C.lemon,730,'center')
  type(ctx,'当地真太阳时  /  h',width*.519,height*.955,30,C.snow,540,'center')
 },board)
 const pointer=group([0,0,.181],board)
 ball([0,0,0],.032,C.lemon,pointer,'light')
 w.actions.push(t=>{
  const h=t*2%24
  pointer.position.set((ux(h)-.5)*W,(.5-uy(q.altitude(h)))*H,.181)
 })
 const label=duration<.000001?'极夜':duration>23.999999?'极昼':'昼长'
 display('daylight total',[2.625,.646,1.769],2.989,.839,duration.toFixed(2)+' h',C.lemon,floor,.293,label+' · '+latitude+'°')
 const marker=display('solar declination',[-2.632,.507,1.791],2.838,.718,sun+'°',C.aqua,floor,.36,'太阳赤纬')
 k.bind(marker,1,(season+1)%3)
 const strip=group([0,.094,2.233],floor)
 for(let n=0;n<24;n++)box([(n-11.5)*.374,0,0],[.341,.06,.178],q.altitude(n+.5)>0?C.amber:C.indigo,strip)
 tag('北极',[-2.627,5.54,-.262],C.blue,[0,1])
 tag('当地 '+hour+' 时',selected.position.clone().add(core.position).toArray(),C.red,[0,1])
 tag('晨昏圈',[-2.627,2.848,1.896],C.teal,[2])
 return w.finish()
}
export const polar={
 id:'landscape-polar',name:'极昼极夜日照仪',field:'地球运动',stage:'高中',
 question:'同一个地方，为什么六月能看到午夜太阳，十二月却可能整天没有日出？',
 params:[p('纬度（北正南负）',-85,85,5,70,'°'),options('日期位置',['六月至日','春分或秋分','十二月至日']),p('当地真太阳时',0,24,.5,9,'h')],
 views:[
  lens('地球与曲线',.193,.213,[0,2.534,0],8.548,'光线从右边射来。选中纬圈的橙色部分为昼，紫色部分为夜。黄点沿纬圈和右屏同步走过一日，红点表示你选的时间。'),
  lens('沿纬圈追踪',.814,.659,[-2.657,2.994,-.26],5.782,'看选中纬圈的一段或全部落在明暗哪一侧。调纬度或日期后再比较。红点若转到球背面，可以拖动球体。'),
  lens('晨昏圈',.087,.019,[-2.424,2.767,-.26],5.973,'青色大圆正交于阳光方向。它与纬圈的两个交点对应几何日出和日落，完全没有交点则需判断该纬圈属于哪一侧。'),
  lens('高度曲线',0,.068,[2.986,2.852,.196],4.148,'横轴按当地真太阳时计。曲线在零度线上方的时长就是几何昼长。把纬度变成相反数，比较正午与午夜。')
 ],
 measure(vs){const q=dayCurve(vs);return [read('几何昼长',q.duration,'h',2),read('所选时刻高度',q.elevation,'°',2),read('正午高度',q.altitude(12),'°',2),read('午夜高度',q.altitude(0),'°',2)]},
 presets:[test('北纬七十度夏至',70,0,0),test('北纬七十度冬至',70,2,12),test('换到南半球',-70,0,12),test('春秋分比较',45,1,6)],
 explain:'太阳赤纬 δ 表示太阳直射点的纬度，至日近似取 ±23.44°。当天地球转动时，观察点沿自身纬圈相对日照移动。北纬 70° 在六月至日正午高度约 43.44°，午夜仍有 3.44°，整天都在地平线上方。十二月至日正午最高只有 −3.44°，整天都低于地平线。',
 formula:'sin h = sin φ sin δ + cos φ cos δ cos H。φ 为纬度，H = 15° ×（真太阳时小时数 − 12）。取 h > 0 的时间段之和。',
 limit:'以太阳中心和理想水平地平线定义昼夜。把赤纬看作一天内不变，未计大气折射、太阳半径、地形和曙暮光。球面省去陆地，地轴竖直放置，纬圈、光线与颜色示意几何关系。下沿每格取一小时的中点，精确昼长以计算值为准。真太阳时不等于钟表区时。',
 challenge:{question:'仅把所选时刻从正午调到午夜，几何昼长也会改变吗？',answer:'不变。所选时刻只是在曲线上换一个点。纬度与赤纬固定时，全天曲线及其在零度线上方的总时长不变。'},
 sources:[['NOAA · 太阳位置方程','https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF#page=1'],['美国海军天文台 · 日出日落定义','https://aa.usno.navy.mil/faq/RST_defs'],['NASA · 地轴倾斜与季节','https://science.nasa.gov/helio-and-you-seasons-on-earth-mars-and-beyond/']],
 related:['seasons','earth','sine','timezone'],build
}
