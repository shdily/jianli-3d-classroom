import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {turn,v,Y,clamp,arc,front,rear,up,down,part,weld,pattern,fasteners,studio} from './abyss-kit.js'
import {assemblies,inclination,verticalBalance,yawMoment} from './aerial.js'
import {studyPart} from './study-part.js'

export const parts={
 '旋翼与桨毂':'俯视四个桨盘，对角同色的桨尖同向转动，邻近两副旋向相反。镜像桨叶能把空气共同推向下方，在对称悬停时使反作用力矩相互抵消。',
 '电机与支座':'固定部分与机臂相连，电机的转动部分带动桨毂。模型省略内部磁路、轴承与电气连接。',
 '防护环':'外环经支条连到固定的支座，不随桨转动。它只提供部分隔离，不能消除旋转部件的风险。',
 '机臂与机身':'四条伸出的机臂把各处受到的力和力矩传给中央机身。白色上盖围护内部设备。',
 '能源与电子模块':'机身内的蓝绿色模块代表能源，板上元件代表信息处理部件。内部连接以概念方式呈现。',
 '科考相机':'下方悬挂的镜头用于记录自然景物的光学信息。关节式支架允许改变观测方向。',
 '着陆架':'机身下方的两根滑橇和斜支柱形成支架，落地时支承机身并为相机留出空间。'
}
const {sin,cos,PI}=Math
const xAxis=v([1,0,0]),d=PI/180
const polar=(a,r,y)=>[r*cos(a),y,-r*sin(a)]
// Align the landing sockets outside the service cover on the belly.
const socketX=.547
const cool='#009cbe',warm='#ef5d16',jade='#03ab90',blue='#266eca',rose='#e43345'
const finishes=k=>{
 const white=k.mat('#e9f5ff',1,.226,.249),graphite=k.mat('#173246',1,.495,.252)
 const blueSteel=k.mat('#477185',1,.647,.248),teal=k.mat('#00afbd',1,.233,.197)
 const copper=k.mat('#cc662e',1,.693,.212),saffron=k.mat('#ff5714',1,.237,.234)
 const cobalt=k.mat('#0073b4',1,.304,.232),lens=k.mat('#003585',1,.365,.087)
 const accent=k.basic('#5ffffb'),tip=k.mat('#ffa511',1,.174,.197)
 return {white,graphite,blueSteel,teal,copper,saffron,cobalt,lens,accent,tip}
}
function yScrews(c,g,points,height,r,l,label){
 const group=c.k.group([0,height,0],g)
 group.rotation.x=-PI/2
 fasteners(c,group,points.map(([x,z])=>[x,-z]),0,r,l,label)
 return group
}
function solid(positions,index){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setIndex(index);geo.computeVertexNormals()
 return geo
}
function fairing(upper){
 // Transverse rounded sections. The top of the hull can lift independently.
 const lines=[[-1.35,.041,.136,.054,.043],[-1.288,.328,.145,.169,.145],[-1.147,.567,.139,.264,.211],[-.796,.736,.139,.338,.341],[-.381,.817,.136,.385,.396],[.27,.817,.133,.389,.411],[.708,.743,.127,.366,.376],[.996,.623,.107,.317,.311],[1.217,.456,.101,.222,.201],[1.305,.241,.102,.128,.122],[1.329,.045,.103,.029,.031]]
 const N=48,rows=54,positions=[],index=[]
 const curve=new T.CatmullRomCurve3(lines.map(p=>v(p.slice(0,3))))
 const heights=new T.CatmullRomCurve3(lines.map(p=>v([p[0],p[3],p[4]])))
 const soften=u=>Math.sign(u)*Math.abs(u)**.683
 for(let i=0;i<=rows;i++){
  const {x:z,y:w,z:y}=curve.getPoint(i/rows)
  const h=heights.getPoint(i/rows)
  for(let j=0;j<=N;j++){
   const q=PI*j/N
   positions.push(w*soften(cos(q)),y+(upper?h.y:-h.z)*soften(sin(q)),z)
   if(i*j){
    const b=i*(N+1)+j,t=b-N-1
    if(upper)index.push(t-1,t,b,t-1,b,b-1)
    else index.push(t-1,b,t,t-1,b-1,b)
   }
  }
 }
 // Separate half-caps preserve the inspection cut when the lid is lifted.
 for(const end of [0,rows]){
  const offset=positions.length/3,first=end*(N+1)
  for(let j=0;j<=N;j++)positions.push(...positions.slice((first+j)*3,(first+j+1)*3))
  for(let j=1;j<N;j++){
   if(upper===!!end)index.push(offset,offset+j,offset+j+1)
   else index.push(offset,offset+j+1,offset+j)
  }
 }
 return solid(positions,index)
}
function pod(c){
 const {k,mount,mesh,box,orb,rod,axle,band,cable,white,graphite,teal,saffron,blueSteel,cobalt,accent,tip,copper,silver,night,rubber,profile}=c
 const keel=mount(4,[0,0,0],[0,-.095,0]),upper=mount(4,[0,0,0],[0,.932,-.556])
 upper.name='整流上盖'
 const bodyMat=graphite.clone();bodyMat.side=T.DoubleSide
 const skin=white.clone();skin.side=T.DoubleSide
 const belly=part(k.group([0,0,0],keel),'机身下壳',down,'从机腹找出相机吊座和着陆架的连接处。下壳围护内部设备，底部盖板和格栅表示设备检修区域。')
 mesh(belly,fairing(false),bodyMat,[0,0,0])
 // Flush socket for the camera turntable, with an exposed flange underneath.
 profile(belly,[0,0,.691],[[.197,-.275],[.286,-.275],[.305,-.25],[.326,-.198],[.197,-.198],[.197,-.275]],blueSteel,40,Y)
 axle(belly,[0,-.233,.691],.199,.084,night,36,Y)
 box(belly,[0,-.258,-.237],[.841,.108,1.076],blueSteel,.046)
 box(belly,[0,-.312,-.237],[.755,.032,.962],night,.015)
 for(let i=0;i<9;i++){
  const z=-.593+i*.077
  for(const dir of [-1,1])box(belly,[dir*.181,-.335,z],[.28,.029,.031],i===0?teal:silver,.007).rotation.y=dir*.162
 }
 for(const dir of [-1,1]){
  box(belly,[dir*.398,-.316,-.237],[.028,.026,.886],graphite,.011)
  for(const z of [-.658,.166]){
   axle(belly,[.334*dir,-.336,z],.028,.016,silver,12,Y)
   axle(belly,[.334*dir,-.346,z],.014,.004,graphite,6,Y)
  }
  for(const z of [-.704,.704]){
   const lug=[dir*socketX,-.177,z*.716-.098]
   axle(belly,lug,.101,.102,blueSteel,20,Y,.118)
   axle(belly,[lug[0],-.238,lug[2]],.104,.02,graphite,20,Y)
  }
  axle(belly,[dir*.206,-.329,.198],.029,.073,blueSteel,12,xAxis)
  box(belly,[dir*.206,-.336,.136],[.064,.018,.092],teal,.008)
  box(belly,[dir*.253,.016,-1.29],[.157,.11,.056],graphite,.027).rotation.y=-dir*.217
  box(belly,[dir*.253,.016,-1.319],[.093,.043,.024],tip,.01).rotation.y=-dir*.217
 }
 const cover=part(k.group([0,0,0],upper),'整流上盖',up,'覆盖机身内的能源与电子模块。轮廓和开启距离仅用于展示。')
 if(c.lesson==='drone')studyPart(cover,'整流上盖','增大拆分比例，白色上盖离开机身，露出电子板和能源模块。合拢时上盖遮护这些部件，移动距离只为方便观察。')
 mesh(cover,fairing(true),skin,[0,0,0])
 for(const s of [-1,1]){
  const rim=[[0,.135,-1.35],[.354*s,.143,-1.28],[.625*s,.142,-1.08],[.787*s,.137,-.63],[.823*s,.132,.135],[.763*s,.129,.67],[.613*s,.108,1.015],[.409*s,.102,1.24],[0,.103,1.33]]
  cable(keel,rim,.038,blueSteel,42)
  cable(cover,rim.map(([x,y,z])=>[x*.998,y+.038,z]),.022,saffron,42)
  const inset=k.group([s*.451,.504,-.048],cover);inset.rotation.z=-s*.164
  box(inset,[0,-.015,0],[.186,.055,.68],graphite,.021)
  for(let j=0;j<8;j++)box(inset,[0,.018,-.275+.078*j],[.148,.024,.031],silver,.009).rotation.y=-s*.208
  const trim=part(k.group([0,0,0],cover),'机背识别饰条',up,'与壳体一起移动的色带，便于观察机头朝向，不代表受力。')
  cable(trim,[[.093*s,.319,-1.21],[.193*s,.448,-.872],[.212*s,.536,-.106],[.207*s,.522,.441],[.194*s,.418,.97],[.113*s,.307,1.192]],.032,saffron,36)
  box(keel,[s*.709,.055,0],[.223,.162,.863],saffron,.055)
  box(keel,[s*.796,.057,0],[.063,.103,.549],night,.03)
  for(let i=0;i<5;i++)box(keel,[s*.831,.057,-.157+.079*i],[.016,.041,.039],i<4?accent:blueSteel,.006)
  const sideLight=part(k.group([s*.416,.224,1.179],cover),'机头识别灯',[s,.2,1],'紧靠机头两侧的光带用于辨认方向，颜色是本模型的观察标识。')
  if(c.lesson==='attitude')studyPart(sideLight,'机头识别灯','机头两侧的灯带标出前端。保持俯仰角不变，绕机头方向横滚时，两灯出现高低差，机头箭头仍指向原方向。')
  sideLight.rotation.y=s*.471;sideLight.rotation.x=-.151
  box(sideLight,[0,0,0],[.331,.114,.081],night,.036)
  box(sideLight,[0,.007,.038],[.266,.044,.021],accent,.009)
 }
 const crest=part(k.group([0,0,0],cover),'上盖中央饰板',up,'与机头方向平行，帮助从俯视图判断机身的纵向。')
 orb(crest,[0,.493,-.327],[.195,.093,.725],saffron,34)
 orb(crest,[0,.544,-.303],[.133,.063,.393],graphite,34)
 for(let i=0;i<4;i++)box(crest,[0,.604,-.472+.081*i],[.164,.013,.025],i===0?tip:accent,.005)
 for(const s of [-1,1])for(const z of [-.662,.598]){
  axle(cover,[s*.548,.411,z],.049,.063,blueSteel,20,Y)
 }
 yScrews(c,cover,[[-.548,-.662],[.548,-.662],[-.548,.598],[.548,.598]],.443,.024,.098,'上盖')
 box(keel,[0,.014,1.227],[.519,.163,.171],night,.047)
 box(keel,[0,.018,1.312],[.344,.038,.017],teal,.006)
 box(keel,[0,.062,-1.184],[.825,.198,.188],blueSteel,.042)
 for(let i=-4;i<=4;i++)box(keel,[i*.079,.068,-1.275],[.038,.095,.035],night,.012)
 const tray=part(k.group([0,0,0],keel),'内部支承托架',up,'在机身内部承托能源和电子模块。')
 box(tray,[0,-.147,0],[1.282,.092,1.756],night,.047)
 const battery=mount(5,[0,0,0],[0,.117,.125])
 for(const s of [-1,1]){
  const pack=part(k.group([s*.288,.051,0],battery),'能源模块',[s*.21,1,0],'蓝绿色壳体代表为机上设备提供能量的单元，内部构造和接口省略。')
  box(pack,[0,0,0],[.55,.291,1.642],teal,.061)
  for(const z of [-.642,.641]){
   box(pack,[0,.003,z],[.557,.304,.098],graphite,.029)
   box(pack,[0,.158,z],[.267,.017,.074],silver,.008)
  }
  for(let i=0;i<6;i++)box(pack,[.136*s,.149,.241-.089*i],[.091,.027,.053],cobalt,.012)
  // The lead ends at the socket face. It separates with the battery
  // instead of running through the board when the upper module lifts.
  cable(battery,[[.555*s,.042,.006],[.632*s,.219,-.036],[.552*s,.272,-.209],[.501*s,.276,-.22],[.463*s,.276,-.22]],.024,s>0?saffron:rubber)
 }
 const board=mount(5,[0,.267,0],[0,.397,.016])
 const pcb=part(k.group([0,0,0],board),'电子模块基板',up,'承载信息处理元件。此处省略电子线路，只显示模块分层关系。')
 box(pcb,[0,0,0],[.737,.055,1.112],cobalt,.024)
 box(pcb,[0,.0365,0],[.689,.018,1.058],teal,.008)
 // The pack top is at .1965. Each shouldered post spans the actual
 // .043 gap up to the PCB and accepts the tip of its retaining screw.
 for(const s of [-1,1]){
  for(const j of [-1,1]){
   profile(pcb,[s*.314,0,j*.491],[[.016,-.0705],[.044,-.0705],[.044,-.063],[.034,-.059],
    [.034,-.035],[.038,-.031],[.038,-.0275],[.016,-.0275],[.016,-.0705]],copper,16,Y)
  }
  box(pcb,[s*.40025,.009,-.22],[.0635,.061,.092],graphite,.009)
  axle(pcb,[s*.4475,.009,-.22],.029,.031,silver,16,xAxis)
  box(pcb,[s*.4,.043,-.22],[.034,.007,.063],copper,0)
 }
 const chip=part(k.group([0,.081,-.071],board),'信息处理单元',up,'代表对机上信息进行处理的器件，外观不代表某种电子方案。')
 if(c.lesson==='drone')studyPart(chip,'信息处理单元','选中能源与电子模块，在电路板上找两排引脚之间的深色芯片。下方的能源模块负责供电，芯片通电后才能处理信息。')
 box(chip,[0,0,0],[.302,.071,.364],night,.018)
 box(chip,[0,.034,0],[.203,.031,.248],blueSteel,.011)
 for(const v of [-1,1])for(let i=0;i<11;i++){
  box(pcb,[v*.165,.061,-.22+.031*i],[.066,.022,.014],silver,0)
  box(pcb,[v*.254,.07,-.374+.042*i],[.067,.049,.031],i%2?graphite:copper,.005)
 }
 for(let i=0;i<3;i++)box(pcb,[-.201+.201*i,.074,.285],[.157,.055,.239],graphite,.012)
 for(let i=0;i<6;i++)box(pcb,[-.192+.074*i,.065,.468],[.049,.043,.048],i%2?accent:tip,.009)
 yScrews(c,board,[[-.314,.491],[.314,.491],[-.314,-.491],[.314,-.491]],.0455,.026,.094,'基板')
 return upper
}

function station(c){
 const {k,mount,box,orb,rod,axle,band,mesh,white,graphite,saffron,blueSteel,teal,lens,accent,night,silver,rubber,glass,outer,profile}=c
 const g=mount(6,[0,-.317,.691],[0,-.378,.335])
 const base=part(k.group([0,0,0],g),'相机吊座',up,'位于机腹下方，连接机身和观测载荷。')
 axle(base,[0,-.00025,0],.279,.0845,night,40,Y)
 axle(base,[0,-.072,0],.296,.059,blueSteel,40,Y)
 band(base,[0,-.076,0],.291,.018,teal,48,Y)
 for(let j=0;j<20;j++){
  const a=turn*j/20
  box(base,polar(a,.28,.001),[.009,.05,.021],j%5?silver:saffron,0).rotation.y=a
 }
 const cradle=part(k.group([0,0,0],g),'镜头支架',down,'两侧支臂夹持相机，横向轴代表可改变取景方向的转动自由度。')
 const pivot=-.577,pivotR=.137
 box(cradle,[0,-.1445,0],[.976,.086,.236],graphite,.008)
 // Match ten consecutive facets on the 36-sided trunnion. The flat
 // upper end bears on the bridge, clear of its rounded corners.
 const seat=arc(10,t=>{
  const a=turn*(10*t-5)/36
  return new T.Vector2(pivotR*sin(a),pivot+pivotR*cos(a))
 })
 const section=new T.Shape([new T.Vector2(seat[0].x,-.1875),...seat,new T.Vector2(seat.at(-1).x,-.1875)])
 const fork=new T.ExtrudeGeometry(section,{depth:.089,bevelEnabled:false}).rotateY(PI/2).translate(-.0445,0,0)
 for(const s of [-1,1]){
  mesh(cradle,fork,graphite,[.433*s,0,0])
  box(cradle,[.488*s,-.321,0],[.021,.189,.102],blueSteel,.01)
  for(const z of [-.055,.055])axle(cradle,[.428*s,-.0955,z],.022,.012,silver,10,Y)
  part(axle(g,[.438*s,pivot,0],pivotR,.102,saffron,36,xAxis),'相机支架枢轴',[s,0,0],'支承悬挂的相机，左右两端共用一条转动轴线。')
  axle(cradle,[.504*s,pivot,0],.109,.03,blueSteel,32,xAxis)
  band(cradle,[.523*s,pivot,0],.072,.012,silver,30,xAxis)
  axle(cradle,[.525*s,pivot,0],.044,.012,night,6,xAxis)
 }
 const eye=k.group([0,pivot,0],g)
 const head=part(k.group([0,0,0],eye),'成像单元外壳',rear,'容纳相机的成像与记录部件，前方有独立镜筒。')
 // Stop the camera shell at the rear plate and barrel shoulder. An
 // uninterrupted ellipsoid would close the view through the lens barrel.
 const rimZ=r=>.346*Math.sqrt(1-(r/.356)**2)
 const back=-rimZ(.168),frontSeat=rimZ(.271)
 const sections=arc(20,u=>{
  const z=back+(frontSeat-back)*u
  return [.356*Math.sqrt(1-(z/.346)**2),z]
 })
 const shell=profile(head,[0,0,0],sections,white,36)
 for(let i=0;i<sections.length;i++){
  // Blend the two circular mounting lands into the oval body.
  const taper=1-(1-.329/.356)*Math.min(1,i/3,(sections.length-1-i)/3)
  const p=shell.geometry.attributes.position
  for(let j=i;j<p.count;j+=sections.length)p.setZ(j,p.getZ(j)*taper)
 }
 shell.geometry.computeVertexNormals()
 band(head,[0,0,.007],.335,.026,saffron,60)
 for(const s of [-1,1]){
  axle(head,[s*.356,0,0],.086,.024,blueSteel,24,xAxis)
  axle(head,[s*.3775,0,0],.048,.019,silver,20,xAxis)
 }
 // The rear service cover and the trunnions pitch with the optical unit.
 profile(head,[0,0,0],[[0,-.359],[.128,-.359],[.168,-.32],[.168,back],[0,back]],blueSteel,36)
 axle(head,[0,0,-.363],.112,.008,night,32)
 for(let j=-2;j<=2;j++)box(head,[0,j*.031,-.373],[.157-.017*Math.abs(j),.013,.012],j===-2?teal:silver,0)
 const tube=part(k.group([0,0,0],eye),'镜筒',front,'黑色镜筒与几层环形结构示意镜组的支承和遮光。')
 profile(tube,[0,0,0],[[.198,frontSeat],[.271,frontSeat],[.271,.328],[.257,.348],
  [.21,.348],[.21,.29],[.198,.29],[.198,frontSeat]],graphite,36)
 for(let j=0;j<4;j++)band(tube,[0,0,.233+.02*j],.278,.009,blueSteel,40)
 band(tube,[0,0,.319],.267,.016,saffron,48)
 band(tube,[0,0,.351],.242,.018,night,48)
 band(tube,[0,0,.355],.2155,.007,teal,48)
 const optic=part(k.group([0,0,.344],eye),'镜头光学件',front,'展示镜头的入光面。彩色反光用于帮助辨认镜头，不是光路计算。')
 if(c.lesson==='drone')studyPart([tube,optic],'镜头与镜筒','从机腹前方看，黑色镜筒支承镜片并遮挡侧面的杂光。镜头随相机绕两侧枢轴上下转动，改变记录景物的方向。')
 // Each optical layer seats on the preceding land. The rounded visible
 // portions do not pass through one another or the retaining ring.
 profile(optic,[0,0,0],[[0,-.054],[.208,-.054],[.208,.009],[.197,.023],[.182,.034],[.168,.039],[0,.039]],lens,40)
 profile(optic,[0,0,0],[[0,.039],[.167,.039],[.16,.05],[.147,.061],[.126,.07],[0,.07]],glass,40)
 profile(optic,[0,0,0],[[0,.07],[.126,.07],[.114,.076],[.097,.082],[.07,.088],[.039,.092],[0,.094]],outer,40)
 orb(optic,[-.067,.077,.081],[.043,.019,.009],accent,18).rotation.z=.477
 orb(optic,[.054,-.048,.087],[.016,.014,.007],white,16)
 const skis=mount(7,[0,-.232,-.098],[0,-.386,-.069])
 // The straight run must match every facet of the saddle bore. Both
 // runners share the same local path and the same rounded end profile.
 const segments=24,radius=.048
 const path=new T.CatmullRomCurve3([[0,.147,-1.147],[0,.026,-1.027],[0,0,-.946],[0,0,-.862],
  [0,0,0],[0,0,.862],[0,0,.946],[0,.042,1.056],[0,.169,1.214]].map(v))
 const runner=new T.TubeGeometry(path,44,radius,segments)
 const plug=new T.SphereGeometry(radius,segments,6,0,turn,0,PI/2).scale(1,.375,1)
 const saddleShape=new T.Shape()
 saddleShape.moveTo(-.071,-.067).lineTo(.071,-.067).lineTo(.071,.047)
  .lineTo(.054,.09).lineTo(-.054,.09).lineTo(-.071,.047).closePath()
 saddleShape.holes.push(new T.Path().absarc(0,0,radius,0,turn,true))
 const saddle=new T.ExtrudeGeometry(saddleShape,{depth:.192,curveSegments:segments/2,bevelEnabled:false})
 saddle.translate(0,0,-.096)
 for(const s of [-1,1]){
  const shoe=part(k.group([s*.811,-1.036,0],skis),'着陆滑橇',[s,-1,0],'滑橇底部接触地面，抬起的端部便于辨认前后。')
  if(c.lesson==='drone')studyPart(shoe,'着陆滑橇','从侧面看，两根长滑橇的底面低于相机。落在平面上时，滑橇先接触地面，地面的支持力经斜支柱传到机身。')
  if(c.lesson==='hover')studyPart(shoe,'着陆滑橇','看机腹下的两根长滑橇。本课假设整机离地，滑橇不受地面支持力，所以计算竖直合力时只需考虑重力和空气对旋翼的力。')
  if(c.lesson==='attitude')studyPart(shoe,'着陆滑橇','从机头方向比较两根滑橇的前端。横滚角为零时两端等高，为正时靠近横轴正端的滑橇升得更高，为负时则相反。')
  mesh(shoe,runner,graphite,[0,0,0])
  for(const end of [0,1]){
   const tangent=runner.tangents[end*runner.parameters.tubularSegments].clone()
   if(!end)tangent.negate()
   mesh(shoe,plug,rubber,path.getPoint(end).toArray()).quaternion.setFromUnitVectors(Y,tangent)
  }
  for(const z of [-.704,.704]){
   const leg=part(k.group([0,0,0],skis),'着陆支柱',[s,-1,0],'斜支柱连接机腹与滑橇，机体落地时传递支承力。')
   const a=v([s*socketX,-.048,z*.716]),b=v([s*.811,-.967,z])
   const at=t=>a.clone().lerp(b,t).toArray()
   axle(leg,a.toArray(),.089,.064,graphite,20,Y)
   rod(leg,at(0),at(.28),.074,graphite,16)
   rod(leg,at(.28),at(.352),.083,saffron,16)
   rod(leg,at(.352),at(1),.052,blueSteel,16)
   c.mesh(leg,saddle,saffron,[s*.811,-1.036,z])
   axle(leg,[s*.891,-1.036,z],.036,.018,blueSteel,16,xAxis)
   axle(leg,[s*.903,-1.036,z],.019,.006,graphite,6,xAxis)
   box(shoe,[0,-.0805,z],[.151,.027,.282],rubber,.012)
  }
 }
 return eye
}


// Mirrored, tapered blades. The visual sweep and twist are not aerodynamic data.
function bladeGeometry(hand,from,to){
 const rows=Math.ceil(22*(to-from)),N=14,positions=[],index=[]
 for(let i=0;i<=rows;i++){
  const u=from+i*(to-from)/rows
  const radius=.105+.822*u
  const chord=(.127+.118*sin(PI*(u*.924+.076)))*(1-.32*u)
  for(let j=0;j<N;j++){
   const q=turn*j/N,a=.5*chord*cos(q),b=.019*sin(q)*(1-.53*u)
   const theta=-.224*u*u+a/radius
   positions.push(...polar(hand*theta,radius,.013*u+b+(.345-.184*u)*a))
   if(i>0){
    const m=i*N+j,n=i*N+(j+1)%N
    index.push(m-N,m,n,m-N,n,n-N)
   }
  }
 }
 for(const end of [0,rows]){
  const first=end*N
  const cap=(a,b,c)=>index.push(first+a,first+(end?c:b),first+(end?b:c))
  for(let j=0;j<N/2;j++){
   if(j+1<N/2)cap(j,j+1,N-j-1)
   if(j>0)cap(j,N-j-1,N-j)
  }
 }
 // Mirroring the blade reverses the orientation of the entire surface.
 if(hand>0)index.reverse()
 return solid(positions,index)
}
function bladeSet(c,group,hand,ink){
 const {graphite,white}=c
 for(const [a,b,m] of [[0,.753,graphite],[.753,.819,white],[.819,1,ink]]){
  const material=m.clone();material.side=T.DoubleSide
  const set=new T.InstancedMesh(bladeGeometry(hand,a,b),material,3)
  for(let j=0;j<3;j++)set.setMatrixAt(j,new T.Matrix4().makeRotationY(turn*j/3))
  group.add(set)
  if(a===0)group.userData.bladeCount=3
 }
 // Only the three blade sections are present here. The hub and cap
 // added afterwards retain the original assembly description.
 if(c.lesson==='drone')studyPart(group.children,'旋翼桨叶','暂停后沿一个桨毂数出三片桨叶。三片桨叶共用一根转轴，所以四套旋翼共有十二片桨叶，只有四个旋转中心。')
 if(c.lesson==='hover')studyPart(group.children,'旋翼桨叶','每个桨毂上的三片桨叶一起向下推空气。每套旋翼的读数已包括这三片桨叶受到的向上力，求总力时只需乘四。')
 if(c.lesson==='yaw')studyPart(group.children,'旋翼桨叶','俯视两条对角线，同色桨尖的旋向相同。把同色的一对归为一组，读数已经合并这一对传给机身的反扭矩。')
}
function wakeGeometry(k){
 const points=Array.from({length:6},(_,i)=>{
  const a=turn*(i+.033)/6
  return new T.CatmullRomCurve3(arc(12,q=>v(polar(a,.581+.17*(1-q)**5-.096*q,.624-1.783*q))))
 })
 // Same unlit tint and opacity throughout. Keep the two transparent
 // passes and all six original tube frames, separate from the moving dots.
 const paths=mergeGeometries(points.map(curve=>new T.TubeGeometry(curve,18,.008,6)))
 return {points,paths,line:k.basic('#008dc6',.52),dot:new T.SphereGeometry(.028,9,6),light:k.basic('#02bfdd')}
}
function downwash(c,hub){
 const {k,mesh,wake}=c,flow=k.group([0,0,0],hub)
 mesh(flow,wake.paths,wake.line,[0,0,0])
 const dots=new T.InstancedMesh(wake.dot,wake.light,24),obj=new T.Object3D()
 dots.frustumCulled=false;flow.add(dots)
 flow.name='下洗气流'
 flow.traverse(o=>{o.raycast=()=>{};o.userData.helper=true})
 obj.scale.y=2.28
 return {flow,update:t=>{
  if(!flow.visible)return
  for(let i=0;i<24;i++){
   wake.points[i%6].getPoint((t*.567+i/24)%1,obj.position);obj.updateMatrix()
   dots.setMatrixAt(i,obj.matrix)
  }
  dots.instanceMatrix.needsUpdate=true
 }}
}
// Local geometry is identical in each copy. Clone the meshes, including
// independent instance matrices for individually removable fasteners.
function repeatAt(c,key,group,build){
 const first=c.sections.get(key)
 if(first){
  for(const mesh of first.children)group.add(mesh.clone())
 }else{
  build()
  weld(group)
  c.sections.set(key,group)
 }
}
// At the underside of the guard only a narrow flat between the bevel
// and the coloured bead is available. The tapered shoe widens below it.
function guardShoe(){
 const section=new T.Shape()
 section.moveTo(-.0035,.1295).lineTo(.0035,.1295).lineTo(.0035,.124)
  .lineTo(.032,.116).lineTo(.04,.106).lineTo(.04,.064)
  .lineTo(.028,.051).lineTo(-.032,.051).lineTo(-.045,.064)
  .lineTo(-.045,.106).lineTo(-.032,.116).lineTo(-.0035,.124).closePath()
 // Include the bevel in the contact height (.1295 + .0015 = .131).
 return new T.ExtrudeGeometry(section,{depth:.118,bevelSize:.0015,bevelThickness:.003,bevelSegments:3}).translate(0,0,-.059)
}
// The three cap screws pass between blade roots. Preserve their bores
// when turning down the outer edge of the removable cap.
function drilledHub(radius,top,height,holes){
 const shape=new T.Shape()
 shape.absarc(0,0,radius,0,turn,false)
 for(const [x,z] of holes){
  const circle=arc(16,t=>new T.Vector2(x+.0116*cos(turn*t),-z+.0116*sin(turn*t)))
  shape.holes.push(new T.Path(circle))
 }
 const geo=new T.ExtrudeGeometry(shape,{depth:height,curveSegments:18,bevelEnabled:false})
 if(radius!==top){
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i)
   if(p.getZ(i)>0&&Math.hypot(x,y)>radius-.001)p.setXYZ(i,x*top/radius,y*top/radius,height)
  }
  geo.computeVertexNormals()
 }
 return geo.rotateX(-PI/2)
}
function corner(c,s,r){
 const {k,mount,box,orb,rod,axle,band,cable,mesh,profile,white,graphite,night,saffron,tip,teal,blueSteel,accent,copper,silver}=c
 const x=s*2.185,z=r*1.295,y=.264
 const sense=s*r,ink=sense>0?saffron:teal
 const arm=mount(4,[0,0,0],[.116*s,0,.063*r])
 const bridge=part(k.group([0,0,0],arm),'机臂',[s,0,r],'连接机身与旋翼支座的承力构件。护环的支条与它分开。')
 const along=(t,u=0,h=0)=>[t*x-u*r,.01+t*.059+h,t*z+u*s*1.681]
 const axis=v(along(1)).sub(v(along(0))).normalize(),run=v(along(1)).distanceTo(v(along(0)))
 const collar=(a,b,r1,r2,m)=>axle(bridge,along((a+b)/2),r1,(b-a)*run,m,20,axis,r2)
 rod(bridge,along(.266),along(.927),.099,graphite,24)
 for(const u of [-1,1])rod(bridge,along(.276,.056*u),along(.921,.037*u),.042,blueSteel)
 collar(.288,.371,.208,.167,graphite)
 collar(.371,.391,.168,.159,blueSteel)
 collar(.391,.529,.159,.147,white)
 collar(.529,.617,.154,.148,saffron)
 collar(.617,.63,.15,.121,blueSteel)
 collar(.813,.849,.108,.126,ink)
 collar(.849,.926,.126,.111,graphite)
 for(const side of [-1,1]){
  const p=along(.362,.062*side)
  axle(bridge,p,.03,.293,blueSteel,12,Y)
  axle(bridge,[p[0],p[1]-.153,p[2]],.026,.013,silver,6,Y)
 }
 cable(bridge,[along(.333,0,.163),along(.534,0,.161),along(.671,0,.116),along(.787,.025,.105),along(.915,.025,.106)],.016,teal)
 const hub=mount(2,[x,y,z],[.211*s,.03,.099*r])
 const foot=part(k.group([0,0,0],hub),'电机支座',down,'连接机臂、固定电机和护环支条。转轴相对支座运动。')
 axle(foot,[0,-.10025,0],.244,.1295,graphite,36,Y)
 axle(foot,[0,-.203,0],.225,.076,white,36,Y,.244)
 axle(foot,[0,-.2635,0],.121,.045,blueSteel,30,Y,.15)
 axle(foot,[0,-.29,0],.079,.008,night,20,Y)
 axle(foot,[0,-.3,0],.041,.012,silver,6,Y)
 // The stationary pin runs through the annular stator and into the
 // rotating sleeve. The pin stays with the support during disassembly.
 axle(foot,[0,.05025,0],.046,.1715,silver,20,Y)
 const inward=Math.atan2(z,-x)
 for(let j=0;j<4;j++){
  const a=inward+turn*(j+.5)/4
  axle(foot,polar(a,.182,-.245),.023,.008,blueSteel,8,Y)
 }
 band(foot,[0,-.059,0],.232,.023,ink,42,Y)
 const stator=part(k.group([0,0,0],hub),'电机固定部分',down,'电机中相对机臂保持固定的部分，铜色线圈仅表示电磁元件。')
 if(c.lesson==='yaw')studyPart(stator,'电机定子','找桨毂下方带铜色线圈的部分。定子固定在支座上，转子给它的反扭矩经支座传给机身，方向由弧箭头标出。')
 repeatAt(c,'stator',stator,()=>{
  // One flat seat per winding. The inradius, rather than the circumradius,
  // meets each bobbin's inner face. A thin lip sits on the winding ends.
  const core=.1375/cos(PI/12)
  profile(stator,[0,0,0],[[.05,-.0355],[core,-.0355],[core,.0675],[.138,.085],[.05,.085],[.05,-.0355]],night,12,Y).rotation.y=PI/12
  profile(stator,[0,0,0],[[.144,.0675],[.186,.0675],[.186,.074],[.179,.079],[.144,.079],[.144,.0675]],night,36,Y)
  const windings=new T.InstancedMesh(c.coil,copper,12)
  stator.add(windings)
  for(let j=0;j<12;j++){
   const a=turn*j/12
   windings.setMatrixAt(j,new T.Matrix4().makeRotationY(a).setPosition(...polar(a,.173,.016)))
   box(stator,polar(a,.211,.017),[.005,.015,.052],night,0).rotation.y=a
  }
 })
 const rotor=mount(1,[x,y+.251,z],[.211*s,.565,.099*r])
 rotor.name='旋翼'
 const spin=k.group([0,0,0],rotor)
 spin.name='桨轴';spin.userData.sense=sense
 repeatAt(c,'spin'+sense,spin,()=>{
  const runner=part(k.group([0,0,0],spin),'电机转动部分',down,'随桨毂转动的轴端和转动部件。在拆分图中转动部分与桨一起上移。')
  if(c.lesson==='drone')studyPart(runner,'电机转子','增大拆分比例，桨毂下方的转子随桨上移。转子带动桨毂和三片桨叶一起旋转，带铜色线圈的部分留在固定支座上。')
  if(c.lesson==='yaw')studyPart(runner,'电机转子','桨毂下的转子随桨旋转。定子给转子驱动力矩，转子同时给定子等大反向的力矩。计算机身合力矩时只计后者。')
  profile(runner,[0,0,0],[[.172,-.155],[.226,-.155],[.22,-.117],[.189,-.079],[.172,-.079],[.172,-.155]],blueSteel,36,Y)
  profile(runner,[0,0,0],[[.052,-.155],[.113,-.155],[.113,-.0645],[.052,-.0645],[.052,-.155]],silver,30,Y)
  for(let j=0;j<6;j++){
   const a=turn*j/6
   box(runner,polar(a,.142,-.113),[.066,.038,.043],blueSteel,0).rotation.y=a
  }
  band(runner,[0,-.113,0],.213,.012,ink,36,Y)
  const blades=part(k.group([0,0,0],spin),'三叶旋翼',up,'三片桨叶固接于同一桨毂。两种旋向的桨叶互为镜像，转动方向相反。')
  bladeSet(c,blades,-sense,ink)
  // The blind hole ends below the tip of the screw, leaving the
  // underside of the hub closed against the rotating sleeve.
  axle(blades,[0,-.03875,0],.151,.0515,graphite,36,Y)
  mesh(blades,c.hubBores,graphite,[0,-.013,0])
  band(blades,[0,.051,0],.142,.012,silver,42,Y)
  const nose=part(k.group([0,.0645,0],spin),'桨毂端盖',up,'覆盖桨毂中心并与其一起转动，周向螺钉显示端盖的保持关系。')
  mesh(nose,c.capBores,ink,[0,0,0])
  const half=Math.acos(.009/.048)
  profile(nose,[0,0,0],[[0,.0285],...arc(7,t=>{
   const a=half*(1-t)
   return [.079*sin(a),.0195+.048*cos(a)]
  })],white,24,Y)
  yScrews(c,spin,c.capPattern,.093,.019,.102,'桨毂端盖')
 })
 // Lift the guard off its fixed support below the rising rotor. Lowering
 // it instead drove the ring through the diagonal arm at high spread.
 const guard=mount(3,[x,y,z],[.211*s,.192,.099*r])
 const circle=part(k.group([0,0,0],guard),'旋翼防护外环',[s,0,r],'外环环绕叶片运动区域，固定于支条上并留有桨尖间隙。')
 repeatAt(c,'ring'+sense,circle,()=>{
  const shell=profile(circle,[0,0,0],[[.989,.159],[.986,.305],[.996,.321],[1.032,.321],[1.051,.301],[1.051,.164],[1.029,.131],[1.007,.131],[.989,.159]],graphite,76,Y)
  shell.material.side=T.DoubleSide
  band(circle,[0,.319,0],1.016,.019,blueSteel,82,Y)
  band(circle,[0,.143,0],1.034,.017,ink,82,Y)
  for(let i=0;i<4;i++){
   const a=turn*i/4-.123,span=i%2?.468:.711
   cable(circle,arc(10,u=>polar(a+span*(u-.5),1.047,.257)),.027,i%2?ink:white,12)
   cable(circle,arc(10,u=>polar(a+span*(u-.5),1.014,.319)),.022,i%2?ink:white,12)
  }
 })
 for(let i=0;i<4;i++){
  // Clock the four stays around each arm rather than copying a single
  // orientation. The inboard pair straddles the arm through the lift.
  const a=inward+turn*(i+.5)/4
  const strut=part(k.group([0,0,0],guard),'防护环支条',down,'从固定支座向外支承防护环，位于旋转桨叶下方。')
  if(c.lesson==='drone')studyPart(strut,'防护环支条','从侧面看，支条从固定支座伸到外环，在桨叶下方留出旋转空间。桨叶转动时，支条和外环仍相对机臂静止。')
  // The detachable ferrule lifts past the motor's .255 outer bead.
  // Its underside and the fixed lug meet on the -.113 plane.
  axle(foot,polar(a,.306,-.134),.073,.042,graphite,16,Y,.068)
  axle(strut,polar(a,.306,-.096),.043,.034,blueSteel,16,Y)
  const root=polar(a,.306,-.081),end=polar(a+.182,1.013,.086)
  const shoulder=v(root).lerp(v(end),.88).toArray()
  rod(strut,root,shoulder,.026,blueSteel)
  rod(strut,shoulder,end,.032,blueSteel)
  mesh(strut,c.guardShoe,graphite,polar(a+.182,1.013,0)).rotation.y=a+.182
 }
 const mark=part(k.group(polar(r>0?-PI/2:PI/2,1.048,.222),guard),'外环识别灯',[0,0,r],'固定于外环的标识灯帮助观察环和叶片的相对运动。')
 box(mark,[0,0,0],[.289,.131,.075],graphite,.023)
 box(mark,[0,.002,r*.039],[.219,.048,.027],r>0?accent:tip,.011)
 const wake=downwash(c,hub)
 return {x,y,z,sense,spin,rotor,guard,hub,flow:wake.flow,update:t=>{
  spin.rotation.y=-sense*(t*1.937+.163)+(r>0?.378:-.268)
  wake.update(t)
 }}
}

function aircraft(k,bind=null,lesson){
 const root=k.group()
 root.name='科考四旋翼'
 const entries=[],modules=Array.from({length:7},()=>[])
 const mount=(id,p,shift)=>{
  const group=k.group(p,root)
  group.name=group.userData.concept=assemblies[id-1]
  group.userData.assemblyIndex=id
  entries.push({group,home:v(p),move:v(shift)})
  modules[id-1].push(group)
  if(bind)bind(group,id)
  return group
 }
 const capPattern=pattern(.107,3,PI/3)
 const c={...studio(k),...finishes(k),mount,lesson,sections:new Map(),capPattern,
  capBores:drilledHub(.147,.14,.0285,capPattern),hubBores:drilledHub(.151,.151,.0775,capPattern),
  coil:new RoundedBoxGeometry(.071,.103,.067,1,.016),wake:wakeGeometry(k),guardShoe:guardShoe()}
 // A single bevel on small tabs and grille slats avoids spending more
 // triangles on each millimetre of trim than on the moving blade roots.
 const blocks=new Map(),housing=c.box
 c.box=(parent,p,size,m,r=.027)=>{
  if(!r||r>=.02)return housing(parent,p,size,m,r)
  const key=size.join(',')+','+r
  if(!blocks.has(key))blocks.set(key,new RoundedBoxGeometry(...size,1,r))
  return k.mesh(blocks.get(key),m,p,parent)
 }
 const upper=pod(c),eye=station(c),corners=[]
 for(const r of [1,-1])for(const s of [-1,1])corners.push(corner(c,s,r))
 weld(root)
 upper.traverse(o=>{
  if(!o.isMesh)return
  const cast=o.raycast
  o.raycast=function(ray,hits){if(upper.visible)cast.call(this,ray,hits)}
 })
 let mode='shell',gap=0
 const refresh=()=>{
  upper.visible=mode!=='cut'||gap>.12
  corners.forEach(q=>q.flow.visible=mode==='flow')
 }
 const split=value=>{
  gap=clamp(value)
  for(const {group,home,move} of entries)group.position.copy(home).addScaledVector(move,gap)
  refresh()
 }
 const setMode=next=>{mode=next;refresh()}
 const advanceAt=seconds=>{
  for(const q of corners)q.update(seconds)
  eye.rotation.x=-.093+.117*sin(.917*seconds)
 }
 setMode('shell');advanceAt(.47)
 return {root,corners,modules,split,setMode,advanceAt}
}

export function buildDrone(k,[selected=1,spread=0]=[],step=0,preview=false){
 const bind=preview?null:(o,id)=>id===selected?k.bind?.(o,1,spread?0:100):k.bind?.(o,0,id)
 const display=aircraft(k,bind,preview?null:'drone')
 const {advanceAt,split,setMode}=display
 split(spread/100)
 if(!preview){
  k.view([-.365,.164,-.017,-.456][step],[.485,.864,1.378,.313][step],[.949,.926,.855,.957][step])
  setMode(selected===5?'cut':step===1?'flow':'shell')
  const anchor=display.modules[selected-1][0]
  k.label(assemblies[selected-1],[[0,.156,0],[0,.057,0],[0,.249,1.05],[-.403,.041,.756],[0,.127,-.538],[0,-.492,.371],[-.817,-1,.146]][selected-1],cool,anchor)
  if(step===0)k.label('4 套旋翼',[0,.093,0],warm,display.corners[1].rotor)
  if(step===1)k.label('同一桨毂 · 3 片',[0,.096,0],warm,display.corners[1].rotor)
  if(step===2)k.label('对角同向',[0,.105,0],warm,display.corners[3].rotor)
  if(step===3)k.label('已拆分 '+spread+'%',[.586,.192,-.619],warm)
  k.tick(t=>advanceAt(t*5.8))
 }
 return {advanceAt,split,setMode}
}


// Directional overlays are attached after batching the machine. They do not
// move the fuselage or imply that the illustrated forces are motor settings.
function describeMount(mount,id){
 const name=assemblies[id-1]
 studyPart(mount,name,parts[name])
}
function vector(k,a,b,color,r=.032,parent=k.root){
 const arrow=k.arrow(a,b,k.basic(color),r,parent)
 weld(arrow)
 Object.assign(arrow.userData,{helper:true,start:a,end:b})
 return arrow
}
function field(k,[mass,T]=[2,4],step=0){
 const craft=aircraft(k,describeMount,'hover')
 const {weight,lift,net}=verticalBalance(mass,T)
 const scale=.041,edge=3.591
 const axis=(x,force,color,key,note)=>{
  const y=force*scale,g=k.group()
  g.name=key;g.userData.force=force
  studyPart(g,key,note)
  k.rod([x-.132,0,0],[x+.132,0,0],.013,k.basic('#607686'),g)
  k.ball(.048,k.basic(color),[x,0,0],g)
  if(force!==0)studyPart(vector(k,[x,0,0],[x,y,0],color,.042,g).children,key,note)
  else k.ring(.103,.026,k.basic(jade),[x,0,0],g).rotation.x=0
  return g
 }
 const gravity=axis(-edge,-weight,rose,'重力','地球对整机的吸引力竖直向下。本课每千克质量对应 10 牛的重力，质量越大，向下的箭头越长。')
 const thrust=axis(edge,lift,jade,'向上总力','空气给四套旋翼的力都竖直向上，大小相等。把它们相加，向上总力就是每套旋翼受力的四倍。')
 k.dragXY?.(gravity,(x,y)=>({0:Math.max(1,Math.min(4,Math.round(-y/(10*scale))))}))
 k.dragXY?.(thrust,(x,y)=>({1:Math.max(1,Math.min(12,Math.round(y/(4*scale))))}))
 k.label('重力 '+weight+' N',[-edge,-weight*scale,0],rose)
 k.label('向上总力 '+lift+' N',[edge,lift*scale,0],jade)
 if(step===1){
  for(const {x,y,z} of craft.corners){
   const arrow=vector(k,[x,y+.403,z],[x,y+.403+T*scale,z],cool,.021)
   arrow.name='单套旋翼的力';arrow.userData.force=T
   studyPart(arrow.children,arrow.name,'旋翼把空气向下推，空气就给旋翼向上的力。四支等长箭头各表示一套旋翼受到的力。')
  }
  k.label('每套 '+T+' N',[-2.185,.667+T*scale,1.295],cool)
 }
 if(step>=2){
  const total=axis(0,net,net===0?jade:blue,'合力',net===0?
   '圆环表示向上总力与重力相互抵消。此时竖直速度不变，原本静止的模型能保持悬停。':
   '向上总力减去重力大小，得到带正负号的合力。箭头指向整机从静止开始加速的方向。')
  total.position.z=1.688
  k.label('合力 '+(net>0?'+':'')+net+' N',[0,net*scale,0],net===0?jade:blue,total)
 }else if(step===0)k.label('质量 '+mass+' kg',[.467,.42,.627],warm)
 k.view([-.148,.164,-.029,.095][step],[.222,.348,.131,.193][step],.991)
 k.tick(t=>craft.advanceAt(t*5.8))
 return craft
}

function orientation(k,[pitch,roll]=[15,10],step=0){
 const craft=aircraft(k,describeMount,'attitude')
 // Intrinsic pitch (raise +Z) followed by roll around the new +Z.
 // Column vectors: R = Rx(-pitch) Rz(roll), so the upward projection
 // of the local +Y normal is cos(pitch) cos(roll).
 craft.root.rotation.set(-pitch*d,0,roll*d,'XYZ')
 const {angle}=inclination(pitch,roll)
 const reference=k.group()
 reference.name='世界竖直'
 studyPart(reference,reference.name,'细线垂直于水平刻度环，顶端的小球标出向上方向。机身倾斜时，这个参考方向保持不动。')
 const fixed=k.basic('#74849c')
 k.rod([0,-1.41,0],[0,2.209,0],.017,fixed,reference)
 k.ball(.049,fixed,[0,2.209,0],reference)
 const horizon=k.ring(1.627,.012,k.basic('#6093ac',.557),[0,0,0],reference)
 studyPart(horizon,'水平参考环','绕机身的圆环保持水平，与世界竖直线垂直。比较机头箭头与环所在平面的位置，箭头上仰时俯仰角为正，下俯时为负。')
 for(let j=0;j<24;j++)k.rod(polar(turn*j/24,1.58,0),polar(turn*j/24,j%3?1.662:1.716,0),.01,fixed,reference)
 weld(reference)
 const nose=vector(k,[0,0,0],[0,0,2.457],cool,.041,craft.root)
 const span=vector(k,[0,0,0],[2.814,0,0],warm,.041,craft.root)
 const normal=vector(k,[0,0,0],[0,2.01,0],jade,.031,craft.root)
 nose.name='机头 +Z';span.name='横轴 +X';normal.name='机身法线'
 studyPart(nose.children,nose.name,'机头箭头高于水平面时，俯仰角为正。接着绕当前机头轴横滚，机头指向不再改变。')
 studyPart(span.children,span.name,'橙色箭头标出机身横轴的正端。绕机头轴横滚时，这一端抬高表示正横滚，降低表示负横滚。')
 studyPart(normal.children,normal.name,'这根箭头垂直于机身平面，跟着机身一起转动。它和固定竖直方向的夹角就是总倾角。')
 k.bind?.(nose,0,pitch!==0?0:20)
 k.bind?.(span,1,roll!==0?0:-15)
 k.label('机头 · 俯仰 '+pitch+'°',[0,0,2.457],cool,craft.root)
 k.label('+X 端 · 横滚 '+roll+'°',[2.814,0,0],warm,craft.root)
 if(step===0)k.label('世界竖直',[0,2.209,0],'#68819a')
 if(step===3){
  const tip=Y.clone().applyQuaternion(craft.root.quaternion)
  const axis=Y.clone().cross(tip)
  if(axis.lengthSq()>1e-12){
   axis.normalize()
   const path=arc(24,t=>Y.clone().applyAxisAngle(axis,t*angle*d).multiplyScalar(1.693).toArray())
   const gauge=k.tube(path,.021,k.basic(blue));gauge.name='总倾角'
   studyPart(gauge,gauge.name,'弧线从竖直方向连到机身法线。总倾角的余弦等于俯仰角与横滚角的余弦之积。')
  }
  k.label('法线 · 倾角 '+(+angle.toFixed(2))+'°',[0,2.01,0],jade,craft.root)
 }
 k.view([-.383,-.737,-.201,-.493][step],[.264,.136,.133,.246][step],.784)
 k.tick(t=>craft.advanceAt(t*5.8))
 return craft
}

function momentArrow(k,center,radius,sign,magnitude,color,start=0){
 const group=k.group(center)
 group.userData.moment=sign*magnitude
 group.userData.helper=true
 if(magnitude===0){
  k.ring(radius,.023,k.basic(jade,.658),[0,0,0],group)
  return group
 }
 const span=.592+.494*magnitude,stop=start+sign*span
 const path=arc(48,t=>polar(start+sign*t*span,radius,0))
 const paint=k.basic(color)
 k.tube(path,.034,paint,group)
 const length=.19
 const dir=v([-sin(stop)*sign,0,-cos(stop)*sign])
 const head=k.mesh(new T.ConeGeometry(.092,length,24),paint,v(path.at(-1)).addScaledVector(dir,length*.445),group)
 head.quaternion.setFromUnitVectors(Y,dir)
 weld(group)
 return group
}
function yaw(k,[a,b]=[3,3],step=0){
 const craft=aircraft(k,describeMount,'yaw')
 for(const {x,z,sense} of craft.corners){
  const first=sense>0,magnitude=first?a:b
  const ring=momentArrow(k,[x,.754,z],.697,sense,magnitude/2,first?warm:cool,z>0?.177:PI+.177)
  ring.name=first?'A 组方向':'B 组方向'
  // The control stays on the helper group. Its arc and head together show
  // the torque on the fuselage, opposite to the rotor's driving torque.
  if(first)studyPart(ring.children,'逆时针反扭矩','俯视时，橙色 A 组的两副桨顺时针旋转。它们传给机身的反扭矩都沿逆时针方向，取正号。')
  else studyPart(ring.children,'顺时针反扭矩','俯视时，青色 B 组的两副桨逆时针旋转。它们传给机身的反扭矩都沿顺时针方向，取负号。')
  k.bind?.(ring,first?0:1,magnitude===8?1:magnitude+1)
 }
 k.label('A 组 +'+a+' 格',[2.185,.754,1.295],warm)
 k.label('B 组 −'+b+' 格',[-2.185,.754,1.295],cool)
 if(step>=2){
  const moment=yawMoment(a,b)
  const result=momentArrow(k,[0,.887,0],1.019,Math.sign(moment),Math.abs(moment),blue,.172)
  result.name='合力矩'
  studyPart(result.children,'偏航合力矩',moment===0?
   '圆环表示两组反扭矩恰好抵消。机身的角加速度为零，原有的偏航角速度可以不为零。':
   '弧箭头表示两组反扭矩相加的结果。它给出机身角加速度的方向，当前转向还取决于原有角速度。')
  k.label('合力矩 '+(moment>0?'+':'')+moment+' 格',[0,.919,-.94],moment===0?jade:blue)
 }else if(step===1){
  const diagonals=[]
  const dash=new T.CylinderGeometry(.019,.019,.072*Math.hypot(2.185,1.295),12)
  for(const s of [-1,1]){
   const color=k.basic(s>0?warm:cool,.582)
   const q=new T.Quaternion().setFromUnitVectors(Y,v([s*2.185,0,1.295]).normalize())
   const pose=new T.Matrix4().makeRotationFromQuaternion(q)
   // Keep the two sides of the crossing independently depth-sorted.
   // Each half contains only separated dashes of one translucent colour.
   for(const offset of [0,7]){
    const half=new T.InstancedMesh(dash,color,7)
    for(let j=0;j<7;j++){
     const center=-1+(offset+j+.051)/7+.036
     half.setMatrixAt(j,pose.setPosition(s*center*2.185,.697,center*1.295))
    }
    k.root.add(half)
    diagonals.push(half)
   }
  }
  studyPart(diagonals,'对角分组线','每条虚线连接两副旋向相同的桨。每组读数已包含一对旋翼传给机身的反扭矩，求和时只计一次。')
 }
 k.view([-.211,.041,-.151,.153][step],[1.08,1.408,1.233,1.375][step],.827)
 k.tick(t=>craft.advanceAt(t*5.8))
 return craft
}
export const aerialModels={drone:buildDrone,hover:field,attitude:orientation,yaw}

