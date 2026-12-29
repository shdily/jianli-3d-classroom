import * as T from 'three'
import {terrain,parameter as p,options,preset as test,reading as read,camera as lens,pal as C,PI,tau,rad,clamp} from './landscape-kit.js'
import {batch,panel,type} from './element-tools.js'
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
 const w=terrain(k,11.116,5.167),{soft,group,box,torus,rod,ball,tag,display,floor}=w
 unit(floor,'仪器底座','底板承托地球仪、曲线屏和两块读数牌。翻到底面可以看到四个支脚。')
 const deckTop=.008,axis=new T.Vector3(1,0,0)
 // Put a level foot under a tilted instrument without detaching it from
 // its own assembly. Heights here are measured from the actual deck face.
 const local=(g,x,height,z)=>new T.Vector3(x,deckTop+height-g.position.y,z).applyAxisAngle(axis,-g.rotation.x)
 const foot=(g,x,z,width,height,depth)=>{
  soft(local(g,x,height/2,z),[width,height,depth],C.steel,g,[-g.rotation.x,0,0])
 }
 const R=2.137,core=group([-2.627,2.848,-.262],floor)
 unit(core,'昼夜球面与经纬网','青色是白昼，蓝紫色是夜晚。选北纬 70°，切换六月和十二月至日，观察这条纬圈会不会进入暗面。')
 core.name='polar clock'
 // The rotation axis is held upright. Rays point from (+cos δ, +sin δ, 0)
 // to the origin. A parallel is on the day side exactly where x·s > 0.
 const star=new T.Vector3(Math.cos(dec),Math.sin(dec),0)
 const at=(p,t,r)=>[r*Math.cos(p)*Math.cos((t-12)*PI/12),r*Math.sin(p),-r*Math.cos(p)*Math.sin((t-12)*PI/12)]
 const globe=new T.SphereGeometry(R,128,80),n=globe.attributes.normal,vertex=new T.Vector3()
 const paint=[],night=new T.Color('#153465'),day=new T.Color('#14c8c7'),color=new T.Color()
 for(let i=0;i<n.count;i++){
  vertex.fromBufferAttribute(n,i)
  const score=star.dot(vertex)
  color.copy(night).lerp(day,clamp(.5+score*13))
  color.multiplyScalar(.82+.144*vertex.y+.115*Math.abs(score))
  paint.push(...color.toArray())
 }
 globe.setAttribute('color',new T.Float32BufferAttribute(paint,3))
 k.mesh(globe,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),[0,0,0],core).name='day night globe'
 // One continuous half-ring per meridian, terminating inside the pole
 // ferrules. All twenty-four copies share the same open-ended geometry.
 const cut=.04,meridian=new T.TorusGeometry(R+.006,.004,5,52,PI-2*cut)
 meridian.rotateZ(cut-PI/2)
 for(let j=0;j<24;j++)w.put(meridian,'#669abe',[0,0,0],[1,1,1],[0,tau*j/24,0],core,'light')
 const gridR=R+.019
 for(let lat=-75;lat<=75;lat+=15)if(Math.abs(lat-latitude)>.1){
  torus([0,Math.sin(lat*rad)*gridR,0],gridR*Math.cos(lat*rad),lat===0?.007:.005,lat===0?'#cee6fc':'#649cb9',core,'y','light',120)
 }
 for(const sign of [-1,1]){
  const cap=Math.acos(Math.sin(23.44*rad))*sign
  if(Math.abs(phi-cap)>.042)torus([0,gridR*Math.sin(cap),0],Math.cos(cap)*gridR,.007,C.snow,core,'y','light',80)
 }
 const line=group([0,0,0],core,[0,0,dec])
 unit(line,'晨昏圈','晨昏圈所在平面与太阳光垂直。它同纬圈的交点给出几何日出和日落的位置。')
 torus([0,0,0],R+.04,.011,C.aqua,line,'x','light',150)
 const ray=group([0,0,0],core,[0,0,dec])
 unit(ray,'平行太阳光','光线相对赤道面的倾角随季节改变。至日直射纬度约为北纬或南纬 23.44°。')
 for(const dy of [-.627,0,.627]){
  rod([2.731,dy,0],[3.034,dy,0],.017,C.amber,ray)
  w.taper([2.641,dy,0],.082,0,.192,C.orange,ray,'x',10)
 }
 // The shaft and sleeves share a 32-sided bore. The lower end of the
 // spindle and both edges of the lower sleeve sit on the pedestal face.
 const axleR=.052,headR=.077,headY=2.674-headR,cutAngle=PI-Math.asin(axleR/headR)
 const jointY=headY+headR*Math.cos(cutAngle),seatY=-2.4205
 const spindle=o=>unit(o,'地轴与轴套','红色轴帽指向北极。沿地轴看，两端的轴套和球心在一条直线上。切换季节，地轴保持竖直，太阳光相对地轴的方向改变。')
 spindle(batch(k,'自转轴',new T.CylinderGeometry(1,1,1,32),[
  [[0,(jointY+seatY)/2,0],[axleR,jointY-seatY,axleR],C.steel]
 ],core))
 const head=new T.SphereGeometry(1,32,8,0,tau,0,cutAngle)
 spindle(batch(k,'北极轴帽',head,[[[0,headY,0],[headR,headR,headR],C.red]],core))
 const profile=[[axleR,R],[.114,R],[.114,2.187],[.103,2.187],[.103,2.314],[.083,2.314],[.083,-seatY],[axleR,-seatY],[axleR,R]]
 const collar=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32)
 const tint=[C.steel,C.steel,C.steel,C.silver,C.silver,C.navy,C.navy,C.navy,C.steel].map(c=>new T.Color(c))
 const colorsAtRim=new T.BufferAttribute(new Float32Array(collar.attributes.position.count*3),3)
 for(let i=0;i<colorsAtRim.count;i++)colorsAtRim.setXYZ(i,...tint[i%tint.length].toArray())
 collar.setAttribute('color',colorsAtRim)
 const metal=k.mat('#ffffff',1,.46,.29)
 metal.vertexColors=true
 spindle(batch(k,'两极轴套',collar,[0,PI].map(a=>[[0,0,0],[1,1,1],'#ffffff',[a,0,0]]),core,metal))
 const pedestal=o=>unit(o,'地球仪支座','六枚螺钉围着中央轴座。转到背面，沿下方轴套向下看，地轴落在圆形支座的正中央。')
 const bottom=deckTop-core.position.y,plateY=-2.5655
 const layer=(r,a,b,c)=>[[0,(a+b)/2,0],[r,b-a,r],c]
 pedestal(batch(k,'支座叠层',new T.CylinderGeometry(1,1,1,48),[
  layer(1.278,bottom,bottom+.036,C.navy),
  layer(1.331,bottom+.036,-2.6195,C.steel),
  layer(1.18,-2.6195,plateY,C.silver),
  layer(.538,plateY,-2.526,C.navy),
  layer(.561,-2.526,-2.47,C.orange),
  layer(.538,-2.47,seatY,C.navy)
 ],core))
 pedestal(batch(k,'支座螺钉',new T.CylinderGeometry(1,1,1,6),Array.from({length:6},(_,j)=>{
  const a=tau*j/6
  return [[.868*Math.cos(a),plateY+.0145,.868*Math.sin(a)],[.046,.029,.046],C.steel]
 }),core))
 const track=group([0,0,0],core)
 unit(track,'昼夜纬圈','橙色弧长占整圈的比例乘 24 小时就是几何昼长。整圈在亮面为极昼，整圈在暗面为极夜。')
 track.name='selected parallel'
 // Sweep an oval section around the exact latitude. Keep its visible
 // width along the globe, with a shallower radial profile so it passes
 // above the terminator and below the travelling sample. Duplicate only
 // the daylight boundaries, keeping the two colours sharply separated.
 const positions=[],colors=[],faces=[],sides=10,cp=Math.cos(phi),sp=Math.sin(phi)
 function arc(start,stop,tint){
  if(stop<=start)return
  const steps=Math.ceil((stop-start)*7),paint=new T.Color(tint)
  for(let i=0;i<=steps;i++){
   const angle=(start+(stop-start)*i/steps-12)*PI/12
   const row=positions.length/3
   for(let j=0;j<sides;j++){
    const a=tau*j/sides,r=R+.082+.027*Math.cos(a),f=.047*Math.sin(a)
    const rho=r*cp-f*sp
    positions.push(rho*Math.cos(angle),r*sp+f*cp,-rho*Math.sin(angle))
    colors.push(paint.r,paint.g,paint.b)
    if(i){
     const u=row+j,v=row+(j+1)%sides
     faces.push(u-sides,u,v,u-sides,v,v-sides)
    }
   }
  }
 }
 const rise=12-duration/2,set=12+duration/2
 arc(0,rise,C.indigo);arc(rise,set,C.amber);arc(set,24,C.indigo)
 const band=new T.BufferGeometry()
 band.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 band.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 band.setIndex(faces)
 k.mesh(band,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),[0,0,0],track)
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
 w.actions.push(t=>{probe.position.set(...at(phi,(t*2)%24,R+.154))})
 const board=group([2.986,2.823,.089],floor,[-.068,0,0]);board.name='altitude instrument'
 unit(board,'太阳高度曲线','横轴从午夜走到下一次午夜。沿黄点看曲线，高于 0° 线时太阳在地平线上方。把这段时间与昼长读数对照。')
 const W=4.366,H=2.996,bezelH=3.651,glassH=H+.045
 const frontFace=.032+.129/2,backFace=-.263,seam=.032-.129/2
 soft([0,0,(backFace+seam)/2],[4.841,3.792,seam-backFace],C.steel,board)
 soft([0,0,.032],[4.737,bezelH,.129],C.navy,board)
 // The forward edge of each angled louvre sits on the rear cover.
 const rear=backFace-.055,ventZ=rear-(.067*Math.sin(.28)+.059*Math.cos(.28))/2
 soft([0,.14,backFace-.0275],[3.297,1.849,.055],C.navy,board)
 for(let j=0;j<9;j++)box([0,.86-.18*j,ventZ],[2.91,.067,.059],C.steel,board,[-.28,0,0])
 // A flat of each hexagon faces the glass. The opposing ends of each
 // tie bolt share an axis and sit on the flat part of the two bezels.
 const hex=new T.CylinderGeometry(1,1,1,6,1,false,PI/6)
 const boltY=(glassH/2+bezelH*(.5-.052))/2
 for(const x of [-2.042,2.042])for(const y of [-boltY,boltY]){
  w.put(hex,C.silver,[x,y,backFace-.043/2],[.076,.043,.076],[PI/2,0,0],board)
  w.put(hex,C.silver,[x,y,frontFace+.053/2],[.066,.053,.066],[PI/2,0,0],board,'metal')
 }
 // The flat ends of the rounded sections extend to 0.448 of the depth
 // either side of their centres. Seat the low edge on the level foot.
 const post=(x,z,top,width,depth,color)=>{
  const t=board.rotation.x
  const bottom=(deckTop+.105-board.position.y+(z-.448*depth)*Math.sin(t))/Math.cos(t)
  soft([x,(top+bottom)/2,z],[width,top-bottom,depth],color,board)
 }
 for(const s of [-1,1]){
  foot(board,s*1.833,.052,.542,.105,.859)
  post(s*1.833,-.143,-1.896,.192,.18,C.steel)
  soft([s*1.833,0,backFace-.09],[.189,3.26,.18],C.navy,board)
  soft([s*1.833,0,backFace-.212],[.11,2.9,.064],C.silver,board)
  post(s*1.833,backFace-.09,-1.63,.106,.067,C.silver)
 }
 box([0,0,(frontFace+.118)/2],[W+.045,glassH,.118-frontFace],C.ink,board)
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
 const pointer=group([0,0,.153],board)
 ball([0,0,0],.032,C.lemon,pointer,'light')
 w.actions.push(t=>{
  const h=t*2%24
  pointer.position.set((ux(h)-.5)*W,(.5-uy(q.altitude(h)))*H,.153)
 })
 const label=duration<.000001?'极夜':duration>23.999999?'极昼':'昼长'
 const total=display('daylight total',[2.625,.646,1.769],2.989,.839,duration.toFixed(2)+' h',C.lemon,floor,.293,label+' · '+latitude+'°')
 const marker=display('solar declination',[-2.632,.507,1.791],2.838,.718,sun+'°',C.aqua,floor,.36,'太阳赤纬')
 unit(total,'昼长读数牌','上排给出一天中太阳中心高于地平线的小时数。下排标明所选纬度，出现极昼或极夜时也会标出。')
 unit(marker,'太阳赤纬读数牌','读出太阳直射点的纬度。正值表示北纬，负值表示南纬，春分和秋分时读数为零。')
 for(const [readout,width,height] of [[total,2.989,.839],[marker,2.838,.718]]){
  const tilt=-readout.rotation.x,c=Math.cos(tilt),s=Math.sin(tilt)
  const support=readout.position.y-deckTop-(height+.125)*c/2-.448*.099*s
  foot(readout,0,.08,width+.098,support,.355)
  const top=readout.position.y-deckTop-.055*c-.0495*s
  // The diagonal facet of the rounded post can touch first. Project
  // its three corner samples onto the normal of the sloping readout.
  const slope=(top-support)*s/c,diag=.448+.052*Math.SQRT1_2
  const reach=Math.max(.448*.067,.5*.067-.052*slope,diag*.067-(.5-diag)*slope)
  const z=.055*s-.0495*c-reach
  for(const side of [-1,1]){
   const center=local(readout,side*width*.371,(support+top)/2,z)
   soft(center,[.089,top-support,.067],C.silver,readout,[tilt,0,0])
  }
 }
 k.bind(marker,1,(season+1)%3)
 const strip=group([0,.094,2.233],floor)
 unit(strip,'逐时昼夜色带','从左到右每格代表一小时，按该小时中点的太阳高度着色。橙色表示白昼，紫色表示夜晚，精确昼长请查看读数牌。')
 box([0,-.058,0],[9.053,.056,.262],C.navy,strip)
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
