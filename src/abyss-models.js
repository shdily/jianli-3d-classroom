import * as T from 'three'
import {turn,v,Y,Z,clamp,circle,arc,front,rear,up,down,part,weld,pattern,fasteners,flange,studio} from './abyss-kit.js'
import {abyssPressure,mpa} from './abyss.js'
import {studyPart} from './study-part.js'

export const parts={
 '球形耐压舱':'载人舱把海水与舱内空气隔开。静水压差作用在舱壁和密封边界上，球形有利于在均匀外压下分布载荷。',
 '观察窗':'透明承压窗口装在专门的座圈内。可见窗口和周围的承压座圈共同形成舱的密封边界。',
 '驾驶与观测席':'座椅、操纵装置和显示器都在舱内。剖面便于观察设备布局，实际潜水时舱体保持封闭。',
 '设备外罩':'分段罩板保护内部设备并整理外形。罩内部分空间可与海水相通，外罩和载人的耐压舱功能不同。',
 '浮力模块':'高浮力材料在水下排开海水，同时自身质量较小，为整艇提供正浮力贡献。',
 '双推进器':'两侧螺旋桨把水加速推向后方，水给艇体向前的反作用力。转到艇尾，对比两组镜像桨叶的旋向，再看固定支臂如何避开桨叶的旋转平面。',
 '机械臂':'关节把末端夹爪送到不同位置。对置的指爪可以开合，完成近距离的科考作业。',
 '观测相机':'透明保护窗后是成像光学系统。相机记录近距离环境，照明设备补充深水中的可见光。',
 '声学仪器':'声学换能器利用水中传播的声波探测周边环境。回波到达的时间与传播距离有关。',
 '照明阵列':'多枚独立灯珠为前方提供照明。把灯与镜头分开布置有助于减少悬浮颗粒造成的回散光。',
 '设备舱与线缆':'密封外壳保护电子设备，线缆把供电及信号连接到各个模块。图示走线只用于辨认连接关系。',
 '承载框架':'刚性框架连接耐压舱、推进器和外部设备。底部的两条滑橇在落底时提供支承。',
 '顶部舱口':'顶部舱口是人员进出耐压舱的通道。图中只表示舱盖和周围的保护结构。'
}
const {PI,cos,sin}=Math

// Slice the cap in polar rows. At each row the two cylindrical window
// bores remove an azimuthal arc from either end of each half-circle.
function portedCap(radius,from,to,tilt,bore,rimRadius){
 const cut=Math.asin(bore/radius),rows=[],vertices=[],normals=[],indices=[]
 for(let i=0;i<5;i++)rows.push(from+(tilt-cut-from)*i/5)
 for(let i=0;i<=24;i++)rows.push(tilt-cut*cos(PI*i/24))
 for(let i=1;i<=5;i++)rows.push(tilt+cut+(to-tilt-cut)*i/5)
 const steps=40 // same 80 segments as the mating sphere at the rim
 for(const start of [0,PI])for(const [i,theta] of rows.entries()){
  // Dot the sphere normal with the window axis to get cos(cut).
  const limit=(cos(cut)-cos(theta)*cos(tilt))/(sin(theta)*sin(tilt))
  const skip=Math.acos(Math.min(1,limit))
  for(let j=0;j<=steps;j++){
   const a=start+skip+(PI-2*skip)*j/steps
   const n=circle(a,sin(theta),cos(theta))
   const p=vertices.length/3
   vertices.push(...n.map(x=>x*(i===rows.length-1?rimRadius:radius)));normals.push(...n)
   if(i&&j)indices.push(p-steps-2,p-1,p,p-steps-2,p,p-steps-1)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geometry.setIndex(indices)
 return geometry
}

function capsule(ctx){
 const {k,mount,box,orb,axle,band,rod,cable,profile,mesh,yellow,orange,silver,steel,blue,body,night,rubber,slate,led,aqua,light,redLed,brass,glass}=ctx
 const center=[0,.062,.055],hull=mount('球形耐压舱',center)
 const rt=1.068,angle=.994,aperture=rt*sin(angle),rimZ=rt*cos(angle)
 const shell=(g,m,r,from,to)=>{
  const geom=new T.SphereGeometry(r,80,36,0,turn,from,to-from)
  m.side=T.DoubleSide
  const o=mesh(g,geom,m,[0,0,0])
  o.rotation.x=PI/2
  return o
 }
 const walls=part(k.group([0,0,0],hull),'耐压舱球壳',rear,'球壳的两面界定舱壁。橙色轮廓是剖视边界，不能把剖口当成实艇可打开的舱门。')
 shell(walls,body,rt,angle,PI)
 shell(walls,blue,rt-.105,angle,PI)
 // The inspection bands follow the outside of the aft spherical cap.
 for(const r of [.469,.754]){
  const z=-Math.sqrt(rt*rt-r*r)
  band(walls,[0,0,z],r,.018,steel,72)
  band(walls,[0,0,z+.033],r+.03,.009,blue,72)
 }
 for(let j=0;j<8;j++){
  const a=j*turn/8
  cable(walls,arc(16,u=>{
   const theta=.475+.296*u
   return circle(a,rt*sin(theta),-rt*cos(theta))
  }),.014,j%2?silver:slate,18)
 }
 axle(walls,[0,0,-1.057],.253,.064,slate,48)
 band(walls,[0,0,-1.089],.206,.018,orange,48)
 axle(walls,[0,0,-1.09],.145,.027,blue,12)
 // Stop the two circumferential bands at the hatch saddle.
 for(const [z,r,t,m] of [[-.128,rt-.001,.049,steel],[-.023,rt+.004,.022,night]]){
  const cut=Math.asin(.44/(r-t))
  mesh(hull,new T.TorusGeometry(r,t,10,82,turn-2*cut),m,[0,0,z]).rotation.z=PI/2+cut
 }
 // The cut is a visual section of one pressure sphere, never a bolted seam.
 const section=k.group([0,0,0],walls)
 studyPart(section,'球壳剖口','沿橙色环观察舱壁的剖面。计算仍按完整密封的球舱处理，参考水深每增加 1 m，舱内外压差就增加 10045 Pa。')
 const face=mesh(section,new T.RingGeometry(aperture-.132,aperture+.009,112),silver,[0,0,rimZ])
 face.material.side=T.DoubleSide
 profile(section,[0,0,0],[[aperture-.101,rimZ-.124],[aperture-.105,rimZ-.031],[aperture-.139,rimZ+.013],[aperture-.127,rimZ+.031]],slate,84)
 band(section,[0,0,rimZ+.014],aperture-.011,.032,orange,84)
 band(section,[0,0,rimZ+.017],aperture-.116,.018,brass,84)
 const window=mount('观察窗',center,[0,0,.291])
 const capR=rt+.008,tilt=.77,bore=.146
 const cap=portedCap(capR,Math.asin(.565/capR),angle,tilt,bore,rt)
 yellow.side=T.DoubleSide
 const shellCap=part(mesh(window,cap,yellow,[0,0,0]),'球壳前部剖示段',front,'这一段仅在教学剖视中隐去，以便观察驾驶席。实艇承压壳不是按这个大圆切开的结构。')
 const holes=pattern(.481,16,PI/16)
 flange(ctx,window,.918,.106,.371,.566,holes,.011,night,'主观察窗支承座','围绕观察孔的承座通过接触面承接窗体的外部载荷，再传给周围舱壁。')
 flange(ctx,window,.992,.042,.398,.549,holes,.014,silver,'观察窗压圈','位于透明窗体外侧。周向连接件把压圈保持在支承座上，帮助窗体定位。')
 // The flat back sits on the retaining ring. The tapered inner edge
 // follows the last section of the pane rather than cutting into it.
 part(profile(window,[0,0,0],[[.3865,1.013],[.425,1.013],[.43,1.017],
  [.427,1.026],[.417,1.031],[.393,1.031],[.382,1.022],[.3865,1.013]],slate,72),
  '观察窗密封圈',front,'从背面找平整的环形接触面，再看内缘怎样贴合透明件的斜边。这里简化了密封截面。')
 fasteners(ctx,window,holes,1.013,.023,.115,'观察窗压圈')
 studyPart(window.children.filter(o=>o!==shellCap),'主窗座圈与密封','沿正面大窗找压圈和密封圈。压圈固定窗体，密封圈封住接缝。水深增加时，承座从窗体传给舱壁的载荷也增大。')
 const glassPane=part(k.group([0,0,.975],window),'主观察窗透明件',front,'前向观察用的透明承压件由座圈支承。球冠外形仅用于说明可见范围和装配关系。')
 studyPart(glassPane,'主观察窗透明件','从侧面看透明件边缘如何抵住承座。水压沿曲面的法线作用，窗口尺寸不变时，压差越大，窗体所受的向内合力越大。')
 // The shoulder bears against the seat at z=.971. The rear of the pane
 // fits the smaller bore while the front clears the pressure ring.
 profile(glassPane,[0,0,0],[
  [0,-.176],[.16,-.162],[.28,-.129],[.34,-.096],[.369,-.069],
  [.37,-.008],[.37,-.004],[.394,-.004],[.394,.021],[.389,.033],
  ...arc(16,t=>[.382*cos(t*PI/2),.047+.129*sin(t*PI/2)])
 ],glass,72)
 orb(glassPane,[-.101,.147,.159],[.087,.034,.008],light)
 const port=k.group([0,0,0],window)
 // Neck through the opening, flared seat, retaining lip and recessed lens.
 profile(port,[0,0,0],[
  [.119,-.064],[.145,-.064],[.145,-.011],[.19,-.017],[.199,-.009],
  [.19,.014],[.176,.025],[.123,.025],[.119,.017],[.119,-.064]
 ],night,48)
 profile(port,[0,0,0],[
  [.134,.025],[.178,.025],[.182,.031],[.17,.05],
  [.153,.056],[.134,.046],[.134,.025]
 ],silver,48)
 profile(port,[0,0,0],[[.129,.036],[.134,.036],[.134,.046],
  [.128,.052],[.121,.048],[.12,.045],[.129,.036]],brass,48)
 profile(port,[0,0,0],[
  [0,-.052],[.111,-.045],[.118,-.038],[.118,.025],[.128,.025],
  [.129,.036],...arc(10,t=>[.12*cos(t*PI/2),.045+.052*sin(t*PI/2)])
 ],glass,48)
 orb(port,[0,0,.083],[.083,.083,.018],ctx.outer,24)
 orb(port,[-.034,.043,.097],[.023,.015,.006],light,14)
 for(const dir of [-1,1]){
  const side=dir<0?port:port.clone()
  if(dir>0)window.add(side)
  const axis=[dir*sin(tilt),0,cos(tilt)]
  side.position.copy(v(axis)).multiplyScalar(capR);side.rotation.y=dir*tilt
  part(side,'斜向观察窗',axis,'两侧小窗沿球面法线朝外。剖示段上有对应的圆孔，窗体由孔边的环形承座支承，提供斜向视野。')
 }
 const cabin=mount('驾驶与观测席',center,[0,0,.238])
 studyPart(cabin,'驾驶与观测席','从剖口看舱内座椅、操纵杆和显示台。潜水时舱体封闭，题设舱内保持 101325 Pa，舱外绝对压强减去它才是压差。')
 band(cabin,[0,0,.152],.826,.067,night,80)
 band(cabin,[0,0,.227],.811,.021,aqua,80)
 band(cabin,[0,0,.029],.867,.044,silver,80)
 box(cabin,[0,-.5,-.095],[1.4,.105,.787],slate)
 box(cabin,[0,-.384,-.025],[1.287,.174,.586],night)
 // A console pedestal bears on the flat front of the seat plinth. Its
 // inclined face follows the rear skin of the removable display exactly.
 const pitch=.459
 const consoleEdge=t=>[-.458+t*sin(pitch)+.057*cos(pitch),-.309+t*cos(pitch)-.057*sin(pitch)]
 const pedestal=new T.Shape()
 pedestal.moveTo(-.268,-.334)
 pedestal.lineTo(-.303,-.334)
 pedestal.bezierCurveTo(-.331,-.334,-.337,-.267,...consoleEdge(.105))
 pedestal.lineTo(...consoleEdge(-.105))
 pedestal.bezierCurveTo(-.421,-.446,-.352,-.425,-.309,-.425)
 pedestal.lineTo(-.268,-.425)
 pedestal.closePath()
 const stand=new T.ExtrudeGeometry(pedestal,{depth:.43,bevelEnabled:false,curveSegments:20})
 stand.translate(0,0,-.215).rotateY(PI/2)
 for(const side of [-1,1]){
  const x=side*.326
  const seat=part(k.group([0,0,0],cabin),'舱内座椅',[side*.26,0,1],'座椅和安全带布置在耐压舱内，前方留出观测与控制空间。')
  box(seat,[x,.066,-.188],[.462,.736,.18],night,.081)
  box(seat,[x,.087,-.101],[.369,.574,.092],blue,.042)
  for(const v of [-1,1]){
   box(seat,[x+v*.188,.019,-.062],[.088,.507,.141],slate,.037)
   box(seat,[x+.095*v,.158,-.035],[.057,.37,.042],orange,.013).rotation.z=v*-.142
   box(seat,[x+v*.093,.287,-.013],[.051,.082,.036],silver,.008)
  }
  box(seat,[x,.424,-.158],[.317,.217,.152],rubber,.052)
  box(seat,[x,.425,-.072],[.239,.16,.037],steel,.018)
  box(seat,[x,-.23,.058],[.474,.136,.483],blue,.036)
  box(seat,[x,-.178,.092],[.385,.081,.32],steel,.032)
  mesh(cabin,stand,night,[x,0,0])
  const panel=k.group([x,-.309,.458],cabin)
  part(panel,'舱内显示控制台',front,'在驾驶席前方汇集观测与仪器信息。屏幕图案仅用于标识显示区。')
  panel.rotation.x=-pitch
  box(panel,[0,0,0],[.533,.287,.114],slate)
  box(panel,[0,0,.068],[.468,.233,.022],night,.011)
  box(panel,[-side*.051,.01,.087],[.283,.16,.016],glass,.004)
  for(let i=0;i<6;i++){
   const w=.029+.081*(.5+.5*sin(i*4.683))
   box(panel,[-side*.066-.094+.038*i,.068-w/2,.1],[.017,w,.01],i===3?redLed:led,0)
   box(panel,[.164*side+(i%2)*.039*side,.071-.061*Math.floor(i/2),.086],[.024,.026,.014],i%2?led:orange,0)
  }
  rod(cabin,[side*.578,-.192,.169],[side*.604,.041,.286],.027,silver)
  orb(cabin,[side*.604,.041,.286],.052,night)
  const sideWall=new T.Group()
  sideWall.position.set(side*.648,.223,.061)
  sideWall.rotation.z=side*-.357
  box(sideWall,[0,0,0],[.165,.47,.13],slate)
  for(let i=0;i<7;i++)box(sideWall,[0,.177-.061*i,.071],[.104,.022,.017],i%4===0?led:steel,0)
  // Bake just the fixed wall fittings into the cabin's material batches.
  sideWall.updateMatrix()
  for(const fitting of sideWall.children.slice()){
   fitting.applyMatrix4(sideWall.matrix)
   cabin.add(fitting)
  }
 }
 // Form the top of each hanger from one complete facet of the 80 × 10
 // hoop. The base stays on the flat top of the overhead annunciator.
 for(const side of [-1,1]){
  const hanger=new T.BoxGeometry(),p=hanger.attributes.position
  for(let j=0;j<p.count;j++){
   const right=p.getX(j)>0,forward=p.getZ(j)>0
   if(p.getY(j)>0){
    const a=(right===(side>0)?3:2)*turn/80,b=forward?4*turn/10:PI
    const r=.826+.067*cos(b)
    p.setXYZ(j,side*r*sin(a),r*cos(a),.152+.067*sin(b))
   }else p.setXYZ(j,side*.15+(right?.036:-.036),.704,forward?.222:.183)
  }
  hanger.computeVertexNormals()
  mesh(cabin,hanger,steel,[0,0,0])
 }
 box(cabin,[0,.653,.228],[.661,.102,.15],night)
 box(cabin,[0,.654,.317],[.574,.039,.028],light)
 const rail=new T.Shape([[-.315,.59],[.315,.59],[.303,.602],[-.303,.602]].map(p=>new T.Vector2(...p)))
 mesh(cabin,new T.ExtrudeGeometry(rail,{depth:.076,bevelEnabled:false}),steel,[0,0,.192])
 for(let j=0;j<9;j++)box(cabin,[-.286+.071*j,.579,.23],[.049,.022,.057],j%4===0?redLed:steel,0)
 const hatch=mount('顶部舱口',[0,1.103,center[2]],[0,.494,0])
 const saddle=part(k.group([0,0,0],hatch),'舱口承座',up,'从下方看，承座的底边沿着球壳弯曲。上方的环形台阶支承舱盖，中央留出圆孔。')
 const bed=arc(4,t=>{
  const r=.33+.108*t
  return [r,Math.sqrt(rt*rt-r*r)-hatch.position.y+center[1]]
 })
 profile(saddle,[0,0,0],[...bed,[.438,.0835],[.428,.0935],[.33,.0935],bed[0]],night,48,Y)
 const lid=part(k.group([0,0,0],hatch),'舱盖',up,'从背面找凸出的圆台。它伸进承座的孔里，外沿落在承座的台阶上。图中省略了闭锁和密封细节。')
 profile(lid,[0,0,0],[[0,.036],[.317,.036],[.327,.046],[.327,.0935],[.385,.0935],
  [.385,.1645],[0,.1645]],yellow,48,Y)
 axle(lid,[0,.177,0],.321,.025,slate,48,Y)
 studyPart(lid,'舱盖','顶部圆盖封住人员进出的舱口。按题设，海面处盖板两侧压强相等。下潜后舱外压强较高，两侧压力的合力指向舱内。')
 part(profile(hatch,[0,0,0],[[.33,.1645],[.383,.1645],[.383,.178],[.373,.19],
  [.342,.19],[.33,.18],[.33,.1645]],silver,48,Y),'舱盖护环',up,'护环的平底贴在舱盖上表面，外缘挡住侧面的磕碰。')
 const wheel=part(k.group([0,0,0],hatch),'舱盖手轮',up,'沿四根辐条从外圈找到中央轮毂。手轮用于操作舱盖，图中省略了下方的传动和闭锁机构。')
 // Clock both turned profiles half a facet. Each spoke meets a flat
 // seat on both ends, with the underside of the hub resting on the lid.
 profile(wheel,[0,0,0],[[0,.1895],[.067,.1895],[.067,.232],[.08,.232],[.08,.289],
  [.067,.298],[0,.298]],brass,8,Y).rotation.y=PI/8
 profile(wheel,[0,0,0],[[.18,.242],[.196,.236],[.218,.236],[.232,.25],[.232,.274],
  [.218,.288],[.196,.288],[.18,.282],[.18,.242]],orange,28,Y).rotation.y=PI/28
 for(let i=0;i<4;i++){
  const at=r=>[r*cos(i*PI/2),.262,r*sin(i*PI/2)]
  rod(wheel,at(.08*cos(PI/8)),at(.18*cos(PI/28)),.018,steel)
 }
 for(const a of [-1,1])cable(saddle,[[a*.358,.0935,-.205],[a*.358,.15,-.205],
  [a*.44,.199,-.199],[a*.463,.206,0],[a*.44,.199,.199],
  [a*.358,.15,.205],[a*.358,.0935,.205]],.021,silver,32)
 return {window,cabin,hull,section}
}


function propeller(hand){
 const vertices=[],index=[]
 const count=7,steps=14,sides=12
 for(let blade=0;blade<count;blade++){
  const base=vertices.length/3
  for(let j=0;j<=steps;j++){
   // Allow for the polygonal liner and retain a visible tip clearance.
   const t=j/steps,r=.126+.422*t
   const angle=blade*turn/count+hand*(.115*t+.168*t*t)
   const chord=.069+.151*sin(t*2.15+.189)
   const twist=.937-.596*t
   for(let l=0;l<sides;l++){
    const f=l*turn/sides,c=cos(f)*chord*.5,h=sin(f)*.017+.022*(1-cos(f)**2)
    const a=angle+(c*cos(twist)-h*sin(twist))/r
    vertices.push(...circle(a,r,hand*(c*sin(twist)+h*cos(twist))))
    if(j>0){
     const u=base+j*sides+l,w=base+j*sides+(l+1)%sides
     index.push(u-sides,u,w,u-sides,w,w-sides)
    }
   }
  }
  // Pair corresponding points on the two curved skins at root and tip.
  // A triangle fan from one edge would cut through the cambered profile.
  for(const end of [0,steps]){
   const first=base+end*sides
   const cap=(a,b,c)=>index.push(first+a,first+(end?c:b),first+(end?b:c))
   for(let l=0;l<sides/2;l++){
    if(l+1<sides/2)cap(l,l+1,sides-l-1)
    if(l>0)cap(l,sides-l-1,sides-l)
   }
  }
 }
 // Keep outward normals on the mirror-image rotor as well.
 if(hand>0)index.reverse()
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(index)
 geometry.computeVertexNormals()
 return geometry
}

const driveX=2.559,driveY=.234,driveZ=-.123,hoops=[-.293,.301]
const barrel=[[.684,.417],[.696,.383],[.696,-.287],[.691,-.358],[.668,-.423]]

function saddle(hoop,half){
 // Both feet follow the duct taper. Offset the outline for the bevel
 // added by plate(), leaving the ring itself clear of the support.
 const foot=(a,b)=>{
  const points=[]
  for(let i=barrel.length-1;i>0;i--){
   const [r,z]=barrel[i],[s,w]=barrel[i-1]
   const left=Math.max(a,z-hoop),right=Math.min(b,w-hoop)
   if(left>=right)continue
   const point=t=>[r+(s-r)*(t+hoop-z)/(w-z)+.002,t]
   if(!points.length)points.push(point(left))
   points.push(point(right))
  }
  return points
 }
 return [
  ...foot(-half,-.034),[.717,-.026],[.726,-.014],[.727,0],
  [.726,.014],[.717,.026],...foot(.034,half),[.767,half],
  [.776,half-.009],[.776,.009-half],[.767,-half]
 ]
}

// Both sides use the same stationary duct. Clone its logical parts and
// per-bolt instance matrices, sharing only immutable geometry and materials.
function fixedDuct(ctx){
 const {k,mesh,axle,box,band,profile,orange,yellow,slate,steel,silver,blue,night}=ctx
 const g=new T.Group()
 const housing=[
  [.588,.44],[.606,.44],[.634,.44],[.667,.44],...barrel,[.636,-.449],
  [.604,-.453],[.583,-.437],[.574,-.393],[.574,.356],[.58,.418],[.588,.44]
 ]
 const sleeve=profile(g,[0,0,0],housing,yellow,88)
 part(sleeve,'推进导管外筒',rear,'围绕螺旋桨布置的固定环形结构。它约束流道，也能隔开桨叶与部分外部物体。')
 sleeve.material.side=T.DoubleSide
 const inner=profile(g,[0,0,0],[
  [.583,-.437],[.566,-.417],[.558,-.363],[.561,.349],[.57,.418],[.582,.44],
  [.588,.44],[.579,.418],[.573,.356],[.573,-.393],[.583,-.437]
 ],night,88)
 part(inner,'导管内衬',front,'导管内侧与桨尖之间留出转动空间，内衬本身不随桨旋转。')
 inner.material.side=T.DoubleSide
 for(const h of hoops){
  part(band(g,[0,0,h],.693,.029,blue,72),'导管加强环',h<0?rear:front,'环绕导管外壁的局部加强结构。')
  band(g,[0,0,h+.021],.694,.011,silver,72)
 }
 const holes=pattern(.733,16,.031)
 flange(ctx,g,.459,.038,.582,.769,holes,.014,slate,'导管支承法兰','后侧法兰与导管衔接。成对法兰的螺栓孔在同一圆周上对正。')
 flange(ctx,g,.495,.034,.589,.769,holes,.014,yellow,'推进器前护圈','前护圈位于导管进水侧，与支承法兰配合。外圈通孔用于展示螺栓连接。')
 fasteners(ctx,g,holes,.512,.024,.115,'护圈法兰',.072)
 part(band(g,[0,0,.51],.593,.027,silver,80),'进水口圆唇',front,'圆滑的前缘过渡到导管内壁，表示进水口形状。')
 band(g,[0,0,.516],.649,.018,orange,80)
 const motor=part(k.group([0,0,0],g),'推进电机壳',rear,'壳体由四根支臂定位。前端环绕转轴，后端的圆弧尾盖与外壳相接，内部驱动部件从略。')
 // Clear the shaft even at the midpoint of a flat on the polygonal bore.
 const bore=.080
 profile(motor,[0,0,0],[
  [.16,-.325],[.16,-.013],[.149,.004],
  [.122,.013],[bore,.013],[bore,-.325],[.16,-.325]
 ],slate,36)
 profile(motor,[0,0,0],[
  ...arc(9,t=>[.158*sin(t*PI/2),-.357-.149*cos(t*PI/2)]),
  [.168,-.351],[.169,-.333],[.16,-.325],[0,-.325]
 ],steel,36)
 profile(motor,[0,0,0],[
  [bore,.013],[.121,.013],[.121,.026],[.105,.041],[bore,.041],[bore,.013]
 ],silver,32)
 // The rear face of the hub lands on the shoulder at duct z=.088.
 part(profile(g,[0,0,.056],[
  [0,-.0715],[.078,-.0715],[.078,.002],[.083,.007],[.1,.007],[.104,.011],
  [.104,.029],[.101,.032],[.059,.032],[.059,.0685],[.056,.0715],[0,.0715]
 ],silver,32),'推进转轴',front,'连接驱动单元与桨毂，传递转矩。')
 let spoke
 for(let j=0;j<4;j++){
  const a=.564+j*PI/2
  const root=v(circle(a,.143,-.194)),axis=v(circle(a+.171,.587,-.228)).sub(root)
  const length=axis.length()
  const arm=spoke?mesh(g,spoke,steel,root):profile(g,root,[
   [0,0],[.064,0],[.064,.032],[.047,.053],[.041,.081],
   [.041,length-.088],[.048,length-.062],[.071,length-.039],[.071,length],[0,length]
  ],steel,14)
  spoke=arm.geometry
  arm.quaternion.setFromUnitVectors(Y,axis.normalize())
  part(arm,'电机支臂',rear,'支臂的两端加宽，分别连接电机壳和导管。它位于桨叶后侧，桨叶转动时支臂保持固定。')
 }
 for(const q of [-1,1]){
  const base=k.group([0,q*.703,.04],g)
  part(base,'导管安装支座',[0,q,0],'支座在环形外筒与外部结构之间提供局部支承。')
  box(base,[0,0,0],[.301,.079,.479],blue)
  for(let i=0;i<3;i++)box(base,[-.083+i*.083,.044*q,.062],[.031,.016,.309],silver,0)
 }
 weld(g)
 return g
}

// Matching angular subdivisions keep the rolled band on its cylindrical
// land. The hub has blind sockets on opposite faces for the shaft and nose.
function hubGeometry(){
 const lathe=points=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),56).rotateX(PI/2)
 const hub=lathe([[0,-.051],[.061,-.051],[.061,-.089],[.064,-.092],[.154,-.092],
  [.161,-.085],[.161,.055],[.149,.055],[.149,.092],[.112,.092],[.112,.072],[0,.072]])
 const band=lathe([[.149,-.019],...arc(10,t=>[.164+.019*sin(t*PI),-.019*cos(t*PI)]),
  [.149,.019],[.149,-.019]])
 const edge=Math.asin(.005/.102)
 const cap=lathe([[0,-.014],[.11,-.014],[.11,.005],...arc(11,t=>{
  const a=edge+t*(PI/2-edge)
  return [.145*cos(a),.102*sin(a)]
 })])
 return {hub,band,cap}
}

function drive(ctx,sign,duct,turned){
 const {k,mount,mesh,night,body,brass}=ctx
 const g=mount('双推进器',[sign*driveX,driveY,driveZ],[sign*.372,.055,-.162])
 g.add(...duct.children.slice())
 const rotor=k.group([0,0,.18],g)
 rotor.name='impeller'
 studyPart(rotor,'螺旋桨与桨毂','从艇尾对照两组桨叶。两侧叶片互为镜像，反向旋转时都把水推向艇后，艇体受到向前的反作用力。调节水深不改变桨速。')
 const bronze=k.mat('#c47c2c',1,.573,.24)
 bronze.side=T.DoubleSide
 const prop=part(k.group([0,0,0],rotor),'螺旋桨与桨毂',front,'弯曲的叶片与桨毂作为一件转动。两侧镜像桨叶以相反方向转动，动画表示同向推进。')
 mesh(prop,propeller(sign),bronze,[0,0,0])
 mesh(prop,turned.hub,night,[0,0,0])
 mesh(prop,turned.band,brass,[0,0,.074])
 part(mesh(rotor,turned.cap,body,[0,0,.087]),'桨毂整流帽',front,'桨毂前方的圆形整流帽覆盖轴端。')
 const water=k.group([0,0,0],g)
 water.name='wake'
 const paths=[]
 for(let j=0;j<6;j++){
  const a=turn*j/6+.107
  const curve=new T.CatmullRomCurve3(arc(24,t=>{
   const r=.419+.14*Math.max(0,1-4*t)-.146*t
   return v(circle(a+sign*(t*.494+1.011*t*t),r,1.368-3.211*t))
  }))
  paths.push(curve)
  mesh(water,new T.TubeGeometry(curve,32,.012,6),k.basic('#008cba',.431),[0,0,0])
 }
 const dots=new T.InstancedMesh(new T.SphereGeometry(.031,10,7),k.basic('#15d3fc'),30)
 dots.frustumCulled=false;water.add(dots)
 water.traverse(o=>{o.raycast=()=>{};o.userData.helper=true})
 const o=new T.Object3D()
 return {rotor,water,run:t=>{
  rotor.rotation.z=sign*(t*2.281+.115)
  if(!water.visible)return
  for(let j=0;j<dots.count;j++){
   const f=(j/30+t*.427)%1
   paths[j%6].getPoint(f,o.position)
   o.scale.set(1,1,1.712);o.updateMatrix()
   dots.setMatrixAt(j,o.matrix)
  }
  dots.instanceMatrix.needsUpdate=true
 }}
}

// Two independent jumpers end on the front junction block. The last
// half-turn is tangent to both sockets, including at the two end rings.
function jumper(sign){
 const path=new T.Curve()
 path.getPoint=(t,p=new T.Vector3())=>{
  if(t<.2)return p.set(sign*.178,0,.701+.057*t/.2)
  const a=PI*(t-.2)/.8
  return p.set(sign*(.1115+.0665*cos(a)),0,.758+.0665*sin(a))
 }
 path.getTangentAt=(t,p=new T.Vector3())=>{
  if(t===0||t===1)return p.set(0,0,t===0?1:-1)
  return path.getTangent(path.getUtoTmapping(t),p)
 }
 return new T.TubeGeometry(path,24,.028,10)
}

// Repeated fins stay inside their selectable cover. Instancing keeps the
// rounded profile once instead of expanding it into a merged triangle list.
function fins(prototype,positions){
 const row=new T.InstancedMesh(prototype.geometry,prototype.material,positions.length)
 const matrix=new T.Matrix4()
 positions.forEach((p,i)=>row.setMatrixAt(i,matrix.makeTranslation(...p)))
 prototype.parent.add(row)
 prototype.removeFromParent()
}

function framework(ctx){
 const {mount,slide,k,box,axle,band,rod,cable,plate,profile,night,steel,slate,silver,blue,yellow,orange,body,rubber,brass,led}=ctx
 const flangePos=[[-.193,.269],[.193,.269],[-.193,-.173],[.193,-.173]]
 const rearCap=part(new T.Group(),'侧舱检修面板',rear,'侧舱后面的可见盖板，面板与外罩的连接用于示意检修分区。')
 rearCap.position.z=-.99
 rearCap.rotation.y=PI
 box(rearCap,[0,.042,-.041],[.498,.557,.081],blue,.033)
 fins(box(rearCap,[0,0,0],[.361,.029,.031],steel,.009),
  Array.from({length:6},(_,j)=>[0,-.131+.071*j,.007]))
 fasteners(ctx,rearCap,flangePos,0,.018,.067,'侧舱检修面板')
 const jumpers=[jumper(-1),jumper(1)]
 const frame=mount('承载框架',[0,0,0],[0,-.244,0])
 for(const z of [-.841,.781]){
  part(rod(frame,[-1.397,-1.078,z],[1.397,-1.078,z],.071,steel),'框架横梁',down,'跨接两侧滑橇并支承下部设备模块。')
  for(const sign of [-1,1])rod(frame,[sign*.868,-.561,z*.785],[sign*1.702,-.561,z*.785],.059,slate)
 }
 part(box(frame,[0,-1.064,-.012],[2.709,.119,1.529],night),'设备托架',down,'位于球舱下方，把设备支承在框架上。')
 for(const side of [-1,1]){
  const x=side*1.271
  const sole=part(box(frame,[x,-1.451,0],[.243,.119,2.62],rubber,.056),'滑橇底垫',down,'底垫与下方表面接触，图中和金属滑橇分别表示。')
  const skid=part(k.group([x,0,0],frame),'着底滑橇',down,'两条长滑橇支承艇体，弯管两端通过加宽的连接座落在滑橇上。下方另有接地的底垫。')
  studyPart([skid,sole],'着底滑橇','从艇底看两条滑橇。落底时底垫先于护板接触海床，把支承力传给框架。仅凭舱壁的静水压差，无法求出底垫的接触压强。')
  box(skid,[0,-1.397,.004],[.216,.101,2.763],steel,.047)
  const foot=1.272
  cable(skid,[[0,-1.324,-foot],[0,-1.222,-foot],[0,-1.133,-1.194],
   [0,-1.091,-.837],[0,-1.056,.716],[0,-1.102,1.16],
   [0,-1.216,foot],[0,-1.324,foot]],.073,yellow,48)
  for(const end of [-foot,foot]){
   profile(skid,[0,-1.376,end],[
    [.073,0],[.103,0],[.103,.052],[.089,.069],[.089,.101],[.073,.109],[.073,0]
   ],slate,20,Y)
   axle(skid,[0,-1.333,end],.104,.016,silver,20,Y)
  }
  for(const z of [-.996,.922]){
   rod(frame,[x,-1.413,z],[x,-.712,z*.73],.071,slate)
   rod(frame,[x,-1.187,z],[x*1.318,-.472,z*.55],.047,silver)
   rod(frame,[x,-1.098,z],[x*.67,-.633,z*.79],.046,steel)
   part(axle(frame,[x,-1.226,z],.121,.161,silver,18,v([1,0,0])),'滑橇支承套',[side,0,0],'在滑橇立柱与斜支撑交会处，示意局部连接套。')
   part(axle(frame,[x+side*.088,-1.226,z],.068,.043,night,18,v([1,0,0])),'支承套端盖',[side,0,0],'位于滑橇支承套外端，覆盖端部开口。')
  }
  rod(frame,[side*1.62,-.561,-.66],[side*1.62,-.561,.613],.061,steel)
  for(const hoop of hoops){
   const bracket=part(k.group([0,0,driveZ+hoop],frame),'推进器支承架',[side,0,0],'前后两列支承架分别对准导管的加强环。靠导管一端的宽座承接支杆，把推进作用传到框架。')
   // On separation the upright stays outside the equipment cylinders,
   // between their outward travel and that of the duct.
   slide(bracket,[side*.162,.13,0])
   // Land all three struts on the reinforced barrel, not the tapered tail.
   for(const [x0,y0,angle,r,m] of [
    [1.62,-.561,-.67,.094,blue],[1.68,.577,.414,.087,slate],[1.666,.746,.828,.043,steel]
   ]){
    const normal=[-side*cos(angle),sin(angle),0]
    const center=v([side*driveX,driveY,0])
    rod(bracket,[side*x0,y0,0],center.clone().addScaledVector(v(normal),.753),r,m)
    // Relieve the middle of each shoe for the raised ring. The two
    // shoulders bear on the barrel on either side of the ring.
    const shoe=plate(bracket,saddle(hoop,r*1.24),r*2.65,0,blue,.003)
    shoe.position.copy(center)
    shoe.rotation.set(PI/2,0,side<0?angle:PI-angle,'ZXY')
   }
   rod(bracket,[side*1.803,-.396,0],[side*1.786,.765,0],.039,steel)
  }
  const equipment=mount('设备舱与线缆',[side*1.401,-.21,-.071],[side*.129,-.076,.003])
  for(const step of [-1,1]){
   const q=step*.178
   // Keep the aft face at -.740, but stop the cover behind the shoulder
   // joint. Only the slim connectors project into the wiring corridor.
   part(axle(equipment,[q,0,-.0815],.169,1.317,steel,28),'圆筒设备舱',rear,'用于容纳电子部件。这里仅显示外壳，不表示具体耐压等级。')
   for(const z of [-.637,.023,.521])band(equipment,[q,0,z],.168,.018,silver,32)
   const lid=part(k.group([q,0,.615],equipment),'设备舱端盖',front,'位于圆筒设备舱的前端，承载外部连接接口。')
   axle(lid,[0,0,0],.135,.076,blue,28)
   box(lid,[-step*.133,0,.072],[.087,.112,.068],blue,.007)
   axle(lid,[-step*.133,0,.1245],.038,.037,steel,16)
   part(axle(equipment,[q,0,.677],.059,.048,brass,16),'设备线缆接头',front,'位于端盖与线缆之间，内部触点和密封结构从略。')
   part(k.mesh(jumpers[step>0?1:0],step===1?orange:night,[0,0,0],equipment),'设备线缆',front,'表示设备舱与外部部件间的供电或信号连接。')
  }
  const buoy=mount('浮力模块',[1.42*side,.387,-.338],[.195*side,.143,-.156])
  studyPart(buoy,'浮力模块','拆开外罩看低密度浮力块。下表面比上表面深，水的压力合力向上。水密度和排水体积不变时，继续下潜不会增大浮力。')
  for(let j=0;j<3;j++){
   part(box(buoy,[0,0,(j-1)*.476],[.602,.584,.461],body,.053),'浮力材料块',[side,1,0],'从罩板后方观察低平均密度的浮力材料块。图示数量与单块排水量无关。')
   part(box(buoy,[0,.181,(j-1)*.476],[.613,.051,.475],steel,.017),'浮力块固定带',[side,1,0],'环绕浮力块，示意浮力模块与支架之间的定位关系。')
  }
  const shell=mount('设备外罩',[side*1.411,.396,-.186],[side*.481,.849,.039])
  const points=[[-.311,-.382],[.235,-.382],[.331,-.178],[.331,.218],[.184,.493],[-.181,.493],[-.311,.292]].map(([u,y])=>[side*u,y])
  part(plate(shell,points,1.721,-.014,yellow,.049),'侧舱包覆板',[side,1,0],'覆盖浮力材料与部分设备。这里只画外轮廓，罩内空间在拆分后显示。')
  part(plate(shell,points,.133,.852,blue,.037),'侧舱前端安装座',front,'定位侧舱的前盖和照明装置。')
  const inset=points.map(([x,y])=>[x*.917,y*.91])
  part(plate(shell,inset,.077,.958,orange,.037),'侧舱前盖板',front,'覆在侧舱安装座前方，前侧有灯具与观察标识。')
  for(let i=0;i<5;i++){
   const xx=side*(-.217+i*.102)
   box(shell,[xx,.244,1.038],[.047,.15,.016],night,.007).rotation.z=-side*.361
  }
  for(const z of [-.566,.136]){
   box(shell,[side*.014,.547,z],[.404,.032,.055],slate,.009)
   box(shell,[side*.373,0,z],[.042,.343,.059],blue,.014)
  }
  part(cable(shell,[[-side*.189,.48,-.71],[-side*.188,.671,-.706],[-side*.188,.682,.636],[-side*.188,.492,.713]],.034,silver,32),'罩板提手',up,'位于上方的弧形提手，仅表示模块的抓持位置。')
  box(shell,[0,-.233,1.047],[.524,.097,.056],night,.018)
  for(let j=0;j<8;j++)box(shell,[-.21+j*.06,-.233,1.075],[.024,.068,.026],j%4===1?led:steel,.004)
  shell.add(side<0?rearCap.clone():rearCap)
  for(let j=0;j<5;j++){
   const z=-.718+.246*j
   box(shell,[.333*side,.286,z],[.053,.174,.124],slate,.015).rotation.z=-side*.513
  }
 }
 // A lower power module and exposed cooling ribs between the skids.
 box(frame,[0,-1.142,.069],[1.708,.312,1.388],blue,.052)
 const shield=part(k.group([0,-1.299,.068],frame),'底部设备护板',down,'位于两条滑橇之间。翻到侧面看，滑橇下缘比护板更低，落底时可以先接触地面。')
 box(shield,[0,0,0],[1.59,.066,1.308],slate,.032)
 fins(box(shield,[0,0,0],[.584,.043,.039],steel,.013),
  [-1,1].flatMap(s=>Array.from({length:9},(_,j)=>[s*.386,-.067,-.471+j*.117])))
 for(const s of [-1,1]){
  box(shield,[s*.386,-.033,0],[.682,.057,1.164],night,.025)
  box(shield,[s*.76,-.048,0],[.051,.049,1.155],orange,.019)
 }
 for(let j=-2;j<=2;j++)axle(shield,[0,-.047,j*.238],.032,.038,silver,6,Y)
 box(frame,[0,-1.143,.787],[1.536,.24,.086],rubber,.018)
 for(let i=-7;i<=7;i++)box(frame,[.097*i,-1.142,.841],[.037,.196,.083],steel,.005)
}


function instruments(ctx){
 const {mount,k,box,orb,axle,band,rod,cable,visor,yellow,orange,silver,steel,slate,blue,brass,rubber,night,body,lamp,led,redLed,green}=ctx
 for(const side of [-1,1]){
  const g=mount('照明阵列',[side*1.411,.399,.937],[side*.434,.087,.424])
  part(axle(g,[0,0,0],.223,.186,night,32),'照明灯壳',front,'位于侧舱的前面，围护独立发光单元。')
  part(band(g,[0,0,.077],.207,.036,silver),'照明灯保护圈',front,'固定在灯壳外缘，环绕发光单元。')
  band(g,[0,0,.094],.164,.012,brass)
  for(let i=0;i<7;i++){
   const [x,y]=i===6?[0,0]:circle(i*turn/6,.098)
   axle(g,[x,y,.097],.046,.032,steel,12)
   orb(g,[x,y,.116],[.035,.035,.02],lamp,12)
  }
  const cameras=mount('观测相机',[side*.886,.939,.513],[side*.236,.527,.273])
  part(axle(cameras,[0,-.201,0],.123,.301,steel,20,Y),'观测相机支架',up,'支架在上部平台上托住相机，调节机构从略。')
  part(rod(cameras,[0,-.299,0],[side*.314,-.318,0],.079,steel),'观测相机支臂',[side,0,0],'将相机立柱支承在侧舱旁的框架上。')
  axle(cameras,[0,-.086,0],.166,.091,night,24,Y)
  part(box(cameras,[0,.057,0],[.419,.287,.427],blue,.067),'相机保护壳',up,'容纳成像部件，外壳与前端的透明窗围护光学系统。')
  box(cameras,[0,.186,0],[.421,.071,.498],yellow,.026)
  const lens=part(k.group([0,.048,.231],cameras),'相机镜窗',front,'前端镜窗是光线进入成像部件的通道，透明件和镜头以层叠曲面示意。')
  visor(lens,[0,0,0],.144)
  cable(cameras,[[0,.107,-.14],[side*.213,.006,-.334],[side*.312,-.291,-.247],[0,-.298,-.204]],.027,rubber)
  orb(cameras,[side*.143,.188,.146],.033,side>0?green:redLed,16)
 }
 const acoustic=mount('声学仪器',[.552,1.102,-.482],[.091,.412,-.238])
 axle(acoustic,[0,-.143,0],.108,.536,steel,24,Y)
 part(axle(acoustic,[0,.119,0],.23,.263,slate,45,Y),'声学换能器外壳',up,'位于上方支架，围护与水交换声能的换能器。')
 axle(acoustic,[0,.006,0],.245,.068,orange,45,Y)
 axle(acoustic,[0,.236,0],.241,.071,body,45,Y)
 band(acoustic,[0,.209,0],.231,.013,led,52,Y)
 orb(acoustic,[0,.273,0],[.211,.079,.211],silver,28)
 const mast=mount('声学仪器',[-.69,1.077,-.389],[-.118,.397,-.042])
 studyPart(mast,'标识灯与支柱','沿艇顶细支柱找到红灯。支柱把灯抬高，便于近处的观察者辨认艇的位置。参考水深由参数给定，不能从灯的亮度读出。')
 part(axle(mast,[0,0,0],.088,.46,steel,18,Y),'仪器支柱',up,'支柱承担顶部标识灯与仪器的局部支承。')
 axle(mast,[0,.229,0],.056,.156,night,18,Y)
 axle(mast,[0,.389,0],.027,.252,silver,14,Y)
 part(axle(mast,[0,.495,0],.048,.085,redLed,16,Y),'标识灯',up,'发出可见光用于近距离标识，不代表声学信号。')
 for(const x of [-.176,.176])cable(mast,[[x,-.266,.066],[x,.105,.061],[x*.336,.206,.066]],.023,orange)
}

// Shared machined sections for both wrists. The fork cheeks have true
// pin bores and leave the full centre slot free for the moving jaws.
function clawGeometry({k,box,night}){
 const shape=points=>new T.Shape(points.map(p=>new T.Vector2(...p)))
 const bore=(x,y)=>new T.Path(pattern(.048,24).map(([u,w])=>new T.Vector2(x+u,y+w)))
 const section=(outline,depth)=>new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false}).translate(0,0,-depth/2)
 const cheek=shape([[.148,-.174],[.25,-.174],[.295,-.133],[.295,.133],[.25,.174],[.148,.174]])
 cheek.holes.push(bore(.221,.106),bore(.221,-.106))
 const plate=section(cheek,.046),fork=new T.Group()
 for(const s of [-1,1])k.mesh(plate,night,[0,0,s*.095],fork)
 box(fork,[.136,0,0],[.024,.348,.236],night,0)
 weld(fork)
 const jaw=shape([[0,-.065],[.146,-.052],[.177,-.035],[.343,-.125],[.377,-.143],
  [.417,-.137],[.423,-.126],[.34,-.043],[.211,.056],
  ...arc(14,t=>circle(PI*(.5+t),.065))])
 jaw.holes.push(bore(0,0))
 // The pad and its four gripping ridges grow outwards from the sloping
 // steel face rather than being buried in the plate.
 const width=Math.hypot(.166,.09)
 const padOutline=points=>shape(points.map(([d,h])=>[
  .177+(.166*d-.09*h)/width,-.035-(.09*d+.166*h)/width
 ]))
 const pad=padOutline([[0,0],[width,0],[width,.022],[width-.012,.033],[.012,.033],[0,.022]])
 const teeth=[.018,.058,.098,.138].map(x=>padOutline([
  [x,.033],[x+.03,.033],[x+.026,.046],[x+.004,.046]
 ]))
 const turnPin=points=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),24).rotateX(PI/2)
 const pin=turnPin([[0,-.136],[.047,-.136],[.055,-.13],[.055,-.118],[.046,-.118],
  [.046,.126],[.054,.126],[.054,.139],[.047,.145],[0,.145]])
 const washer=turnPin([[.047,.118],[.063,.118],[.066,.121],[.066,.123],[.063,.126],[.047,.126],[.047,.118]])
 return {fork:fork.children[0].geometry,jaw:section(jaw,.118),pad:section(pad,.117),
  teeth:section(teeth,.106),pin,washer}
}

function manipulator(ctx,side,claw){
 const {k,mount,rod,profile,axle,cable,steel,night,rubber,slate,orange,yellow,silver,blue,brass}=ctx
 const g=mount('机械臂',[side*1.182,-.486,.768],[.345*side,-.218,.238])
 const points=[[0,0,0],[.587*side,-.556,.339],[1.049*side,-.327,.512],[1.288*side,-.449,.591]]
 const pivot=(p,n)=>{
  const r=[.211,.177,.132][n]
  // Fixed trims use the same arm frame as the struts. Let weld fold
  // them into the arm's static batches, outside the removable parts.
  profile(g,p,[[r*.57,.1835],[r*.69,.1835],[r*.67,.195],[r*.57,.195],[r*.57,.1835]],steel,32)
  axle(g,[p[0],p[1],p[2]+.2315],r*.28,.01,blue,20)
  if(ctx.joints[n]){
   const hub=ctx.joints[n].clone()
   hub.position.fromArray(p)
   g.add(hub)
   return
  }
  const hub=k.group(p,g),holes=pattern(r*.814,6)
  const bore=r*.469+.003
  part(profile(hub,[0,0,0],[[bore,-.1605],[r,-.1605],[r,.1025],[bore,.1025],[bore,-.1605]],night,24),
   '机械臂关节体',rear,'从背面看中央通孔。销轴穿过孔心，关节体在周围支承和保护传动件。')
  flange(ctx,hub,.143,.081,r*.559,r*1.049,holes,.007,orange,'关节端盖','孔位环绕中心销轴，端盖与关节体由一圈螺钉连接。')
  fasteners(ctx,hub,holes,.1835,.012,.123,'关节端盖')
  part(axle(hub,[0,0,.018],r*.469,.417,silver,24),'关节销轴',front,'穿过臂段的铰接中心，标出相对转动的轴线。')
  ctx.joints[n]=hub
 }
 for(let i=0;i<3;i++){
  const p=v(points[i]),q=v(points[i+1]),dir=q.clone().sub(p),length=dir.length()
  const normal=new T.Vector3(-dir.y,dir.x,0).normalize().multiplyScalar(side)
  const point=(f,u=0,z=0)=>p.clone().addScaledVector(dir,f).addScaledVector(normal,u).add(new T.Vector3(0,0,z)).toArray()
  part(rod(g,points[i],points[i+1],i===2?.109:.127,night,24),'机械臂臂段',rear,'连接相邻关节并传递末端抓取产生的载荷。')
  rod(g,point(.18),point(.713),i===2?.125:.141,i===1?steel:yellow,24)
  for(const u of [.215,.667])rod(g,point(u),point(u+.035/length),.144,orange,24)
  if(i<2){
   rod(g,point(.087,.154,.106),point(.867,.154,.106),.038,silver)
   part(rod(g,point(.18,.154,.106),point(.524,.154,.106),.066,blue),'直线执行器筒体',front,'与沿其轴线运动的杆件共同示意执行机构。图中未计算驱动力。')
   rod(g,point(.506,.154,.106),point(.574,.154,.106),.067,brass)
   cable(g,[point(.021,-.047,-.072),point(.121,-.193,-.058),point(.665,-.214,.064),point(.931,-.042,.088)],.028,rubber)
   cable(g,[point(.021,-.041,-.036),point(.13,-.236,-.035),point(.685,-.254,.093),point(.921,-.077,.068)],.016,orange)
  }
  pivot(points[i],i)
 }
 const wrist=k.group(points[3],g)
 studyPart(wrist,'机械爪','看机械臂末端的两根销轴。夹指绕销轴向内转，衬垫间距缩小，反转时张开。舱壁压差读数不能用来推算夹紧力。')
 // Mirror the pitch so even the fully open lower jaw clears the skid sole.
 const pitch=.704
 wrist.rotation.z=side>0?-pitch:-PI+pitch
 axle(wrist,[.0125,0,0],.139,.159,steel,28,v([1,0,0]))
 axle(wrist,[.108,0,0],.14,.032,orange,24,v([1,0,0]))
 k.mesh(claw.fork,night,[0,0,0],wrist)
 const fingers=[]
 for(const q of [-1,1]){
  const finger=k.group([.221,.106*q,0],wrist)
  const jaw=part(k.group([0,0,0],finger),'机械爪夹指',[0,q,0],'两个夹指绕各自枢轴相向转动，改变开口大小。')
  const pad=part(k.group([0,0,0],finger),'夹指衬垫',[0,-q,0],'位于夹指的相对内侧，提供接触面。')
  const pin=part(k.group([0,0,0],finger),'夹指枢轴销',front,'标出夹指相对腕座转动的轴线，属于销连接示意。')
  for(const [g,geo,m] of [[jaw,claw.jaw,steel],[pad,claw.pad,rubber],[pad,claw.teeth,slate]]){
   k.mesh(geo,m,[0,0,0],g).rotation.x=q>0?0:PI
  }
  k.mesh(claw.pin,brass,[0,0,0],pin)
  k.mesh(claw.washer,silver,[0,0,0],pin)
  fingers.push([finger,q])
 }
 // The gripping ridges stop short of the centre plane at maximum closure.
 return t=>fingers.forEach(([o,q])=>o.rotation.z=q*(.294+.118*sin(t*1.21+side)))
}

export function buildSubmarine(k,[depth=3000,spread=0]=[],step=0,preview=false){
 const movers=[],groups=[]
 const slide=(g,d)=>movers.push({g,p:g.position.clone(),d:v(d)})
 function mount(key,pos=[0,0,0],delta=[0,0,0]){
  const g=k.group(pos)
  g.userData.concept=key
  g.name=key
  groups.push(g)
  if(delta.some(Boolean))slide(g,delta)
  if(!preview)k.bind?.(g,1,spread?0:100)
  return g
 }
 const ctx={...studio(k),mount,slide,joints:[]}
 const crew=capsule(ctx)
 framework(ctx);instruments(ctx)
 const duct=fixedDuct(ctx),turned=hubGeometry()
 const drives=[drive(ctx,-1,duct.clone(),turned),drive(ctx,1,duct,turned)]
 const claw=clawGeometry(ctx)
 const fingers=[manipulator(ctx,-1,claw),manipulator(ctx,1,claw)]
 groups.forEach(weld)
 // Raycaster also tests invisible descendants. Occluded section groups must
 // never intercept interaction with the visible cabin or the pressure shell.
 for(const branch of [crew.cabin,crew.window,crew.section]){
  branch.traverse(o=>{
   if(!o.isMesh)return
   const cast=o.raycast
   o.raycast=function(ray,hits){if(branch.visible)cast.call(this,ray,hits)}
  })
 }
 let mode='cut'
 const show=()=>{
  crew.window.visible=mode!=='cut'
  crew.cabin.visible=crew.section.visible=mode==='cut'
  for(const q of drives)q.water.visible=mode==='flow'
 }
 const split=value=>{
  const gap=clamp(value)
  for(const {g,p,d} of movers)g.position.copy(p).addScaledVector(d,gap)
 }
 const setMode=next=>{mode=next==='flow'||next==='shell'?next:'cut';show()}
 const advanceAt=t=>{
  for(const d of drives)d.run(t)
  for(const move of fingers)move(t)
 }
 setMode(preview||step===0||step===3?'cut':'shell')
 split(spread/100);advanceAt(.36)
 if(!preview){
  const {delta,outside}=abyssPressure(depth)
  k.view([-.343,.123,-.2,.329][step],[.192,.196,.11,.134][step],[.898,.955,.987,.924][step])
  k.label('球形耐压舱',[-.486,.703,.594],'#ffb732',crew.hull)
  k.label('参考水深 '+depth+' m',[0,-.789,.734],'#38bca9',crew.hull)
  if(step===0)k.label('设备外罩',[.115,.175,.987],'#ff9d36',groups.find(o=>o.name==='设备外罩'))
  if(step===1)k.label('每米增加 10045 Pa',[1.092,-.203,.929],'#3687c5')
  if(step===2)k.label('舱外 '+mpa(outside)+' MPa',[1.061,.039,.271],'#468ade')
  if(step===3)k.label('压差 '+mpa(delta)+' MPa',[.608,.142,.672],'#00a3d6')
  k.tick(t=>advanceAt(t*5.8))
 }
 return {advanceAt,split,setMode}
}
export const abyssModels={submarine:buildSubmarine}

