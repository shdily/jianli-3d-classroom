import * as T from 'three'
import {unit} from './workshop-units.js'
import {workshop,deck,barrier,trees,town,scaleBar,pal as C,tau,PI,Y,Z,X} from './energy-kit.js'

export function buildLine(k,a){
 const w=workshop(k)
 const {group,soft,box,drum,rod,taper,torus,ball,rim,shell,vane,pipe,pulse,actions,bind}=w
 const main=group(),section=group()
 main.name='transmission corridor';section.name='conductor detail'
 unit(main,'跨谷地形与基座','两岸的换流站由两根导线相连。中间的铁塔落在河岸上，塔高和河谷宽度只用来说明架线方式。')
 unit(section,'导线支架与底座','两个支架托住放大的绞合导线。沿轴线看，中心一股，外面六股。夹具只用来展示结构。')
 const efficiency=o=>unit(o,'输电功率条','整条代表送端功率。蓝段占比是线路效率，橙段占比是两根导线发热消耗的功率比例。两段合起来是 100%。')
 const cable=(o,h)=>unit(o,h>0?'去线':'回线',h>0?'亮环从送端移向受端，表示约定电流方向。保持送端功率不变，电压加倍时回路电流减半。':'亮环沿回线返回送端。两根导线中的电流一样大，计算发热功率时用往返总电阻，只算一次。')
 const fraction=a.current/1200,dissipated=a.loss/17.28
 const amber='#ffab2e',dark='#12345d',hot='#f45118',cold='#284dce'
 const n=Math.max(4,Math.round(42*fraction))
 // Annular fittings need an open bore, including in the rear and underside views.
 const sleeve=(r,R,length,segments=24)=>{
  const l=length/2
  return new T.LatheGeometry([[r,-l],[R,-l],[R,l],[r,l],[r,-l]].map(p=>new T.Vector2(...p)),segments)
 }
 deck(w,main,13.42,5.61)
 // Two elevated banks and a shallow, faceted river valley. The transmission
 // links and both converters share one unbroken, closed electrical path.
 soft([0,.07775,0],[13.11,.1395,5.307],'#83c3a0',main)
 const rock=new T.DodecahedronGeometry(1)
 for(const f of [-1,1]){
  soft([f*4.78,.285,0],[3.68,.434,5.224],'#7386a1',main)
  soft([f*4.78,.526,0],[3.69,.185,5.21],'#71bb8e',main)
  soft([f*3.26,.26,0],[1.72,.223,4.615],'#84bd8f',main)
  for(let i=0;i<12;i++){
   const x=f*(2.74+.163*Math.sin(i*1.42)),z=i*.398-2.19
   w.put(rock,i%2?'#82999d':'#a3b9ae',[x,.197,z],[.46,.28+.089*Math.cos(i),.457],[.18*i,.438*i,.09],main,'matte')
  }
  for(let i=0;i<8;i++){
   const far=.62+.17*(i%3),near=.338+.113*(i%3)
   trees(w,main,f*(3.52+i*.371),.6185-.005*far,-2.23+(i%3)*.089,far)
   trees(w,main,f*(3.72+i*.313),.6185-.005*near,1.992+.18*(i%2),near)
  }
 }
 // The river passes to one side of the middle tower, not through its footing.
 soft([1.439,.159,0],[1.238,.074,5.275],'#16b5ca',main)
 for(let i=0;i<37;i++){
  const z=-2.486+4.96*((i*19)%37)/37,x=.968+.447*(1+Math.sin(i*3.742))
  box([x,.199,z],[.025,.008,.084+.051*(i%4)],i%2?C.aqua:'#91ddef',main,undefined,'light')
 }
 // The trunk begins 0.005 of its scale above the tree origin. Seat both
 // rows on the valley floor and follow the dry bank around the centre pad.
 const grove=(x,z,s)=>trees(w,main,x,.1475-.005*s,z,s)
 const bank=[[-.445,-2.165],[-.31,-1.312],[.104,-1.895],[.47,-1.287],[.539,-2.261]]
 for(const [i,[x,z]] of bank.entries()){
  const s=.56+.18*(i%3)
  grove(-2.023+.305*i,-1.951+(i%3)*.21,s)
  grove(x,z,s)
 }
 for(let i=0;i<8;i++)grove(-2.18+(i%4)*.302,1.49+.512*Math.floor(i/4),.512+.203*(i%3))
 soft([0,.238,2.413],[4.535,.187,.352],C.silver,main)
 scaleBar(w,efficiency(group([0,.333,0],main)),0,2.414,4.21,a.eff/100,'#2389ff',hot)

 // Each shaft narrows through a stack of rectangular frusta. The cross arms
 // carry two independent chains, one for each polarity of the DC circuit.
 const az=1.119,susp=.533
 const clamp=sleeve(.054,.076,.156,16),ferrule=sleeve(.0435,.087,.032,16)
 const along=[0,0,-PI/2],clampAngle=PI/16
 const towers=[[-2.568,.643,3.731],[0,.2885,4.205],[2.568,.643,3.731]]
 const chord=new T.CylinderGeometry(1,1,1,10,1,false,PI/10),chordRadius=.042/Math.cos(PI/10)
 const vertical=new T.Vector3(0,1,0)
 const supports=unit(group([0,0,0],main),'塔基与塔身','四个塔脚把重量传给地基。塔身的斜杆把框架分成三角形，帮助铁塔承受导线的拉力。')
 supports.name='铁塔与绝缘子'
 const arms=unit(group([0,0,0],supports),'横担与拉杆','横担把两根线分开，斜拉杆支撑横担外端。导线和金属塔身之间还要留出绝缘距离。')
 const strings=unit(group([0,0,0],arms),'绝缘子串与线夹','下端的线夹托住导线，上端的绝缘子串挂在横担上。一层层伞裙让电流沿表面泄漏时要走更长的路。')
 function tower(x,padTop,top,index,main){
  const ground=index===1?.1475:.3715
  if(index!==1)soft([Math.sign(x)*2.255,.2595,0],[.29,.224,1.69],C.steel,main)
  soft([x,(ground+padTop-.081)/2,0],[1.32,padTop-.081-ground,1.722],C.steel,main)
  soft([x,padTop-.0405,0],[1.283,.081,1.666],C.silver,main)
  const levels=[0,.197,.39,.553,.716,.867,1],halves=[.505,.388,.288,.22,.16,.145,.158]
  function corner(i,f,h){
   return [x+f*halves[i],padTop+.0915+(top-padTop-.0915)*levels[i],h*halves[i]*1.311]
  }
  for(const f of [-1,1])for(const h of [-1,1]){
   const p=corner(0,f,h)
   soft(p,[.201,.183,.21],C.snow,main)
   drum([p[0],p[1]+.116,p[2]],.066,.049,C.navy,main,Y,8)
   for(let i=0;i<levels.length-1;i++){
    rod(corner(i,f,h),corner(i+1,f,h),.039,i===5?hot:dark,main,8,'metal')
    rod(corner(i,f,h),corner(i+1,-f,h),.019,C.steel,main,7,'metal')
    rod(corner(i,f,h),corner(i+1,f,-h),.019,C.steel,main,7,'metal')
   }
  }
  for(let i=1;i<levels.length;i++){
   for(const f of [-1,1]){
    rod(corner(i,-1,f),corner(i,1,f),.025,i===3?hot:C.steel,main,8)
    rod(corner(i,f,-1),corner(i,f,1),.025,i===3?hot:C.steel,main,8)
    for(const h of [-1,1])drum(corner(i,f,h),.052,.083,i===3?amber:C.silver,main,Y,6)
   }
  }
  for(const h of [-1,1]){
   const main=arms
   const z=az*h
   for(const f of [-1,1]){
    // Align a flat of each decagonal chord with the hanger plate.
    const dir=new T.Vector3(-f*.054,0,z*1.153),length=dir.length()
    dir.normalize()
    const axes=new T.Matrix4().makeBasis(dir.clone().cross(vertical),dir,vertical)
    w.put(chord,hot,[x+f*.135,top,z*1.153/2],[chordRadius,length,chordRadius],
     new T.Quaternion().setFromRotationMatrix(axes),main)
    rod([x+f*.162,top+.451,0],[x+f*.108,top,z*1.153],.032,dark,main)
    rod([x+f*.162,top-.363,.21*h],[x+f*.106,top,z*.845],.032,dark,main)
    // Every web end lands on a chord of the tapering crossarm.
    const web=i=>[x+f*(.108+.054*i/5),top+.451*i/5*(i%2),z*1.153*(1-i/5)]
    for(let i=0;i<5;i++)rod(web(i),web(i+1),.017,C.steel,main,7)
    rod([x+f*.155,top,.199*h],[x+f*.05,top+.491,0],.029,C.steel,main)
   }
   // Seat the hanger under both rails. Short necks join the skirts face
   // to face and the final pin rests on a flat of the polygonal clamp.
   box([x,top-.061,z],[.334,.038,.151],C.navy,arms)
   const y=top-susp
   let upper=top-.08
   for(let j=0;j<7;j++){
    const centre=top-.113-j*.051
    rod([x,upper,z],[x,centre+.0235,z],.029,C.teal,strings,8)
    taper([x,centre,z],.055,.093,.047,j%2?C.aqua:C.teal,strings,Y,14)
    upper=centre-.0235
   }
   rod([x,upper,z],[x,y+.076*Math.cos(clampAngle),z],.013,C.steel,strings,8)
   torus([x,y+.114,z],.128,.017,C.silver,strings,Y,'metal',24)
   for(const sign of [-1,1])rod([x,y+.114,z+sign*.072],[x,y+.114,z+sign*.117],.009,C.silver,strings,8)
   w.put(clamp,C.steel,[x,y,z],undefined,[clampAngle,0,-PI/2],strings,'metal')
   for(const dx of [-.094,.094])w.put(ferrule,h===1?amber:C.sky,[x+dx,y,z],undefined,along,strings)
  }
  box([x,top+.468,0],[.424,.107,.122],hot,arms)
  drum([x,top+.574,0],.055,.105,C.navy,arms,Y,8)
  ball([x,top+.662,0],.065,index===1?amber:C.red,arms,'light')
 }
 towers.forEach(([x,b,h],i)=>tower(x,b,h,i,supports))
 // The two paths run in opposite directions. Number of tracers represents I;
 // a separate moving thermal overlay represents I²R, not wire temperature.
 const terminals=[[-3.938,2.119],...towers.map(([x,,top])=>[x,top-susp]),[3.938,2.119]]
 function linePoint(s,u,h){
  const [x0,y0]=terminals[s],[x1,y1]=terminals[s+1]
  const sag=s===0||s===3?.144:.319
  // Keep a straight seat through each clamp. Ease the slope to zero at
  // either shoulder without moving the terminals or changing midspan sag.
  const span=x1-x0,seat=.206/span
  const v=Math.max(0,Math.min(1,(u-seat)/(1-2*seat)))
  const f=t=>t<.14?t*t/.14*(2-t/.14):t
  const d=v<.5?f(v):1-f(1-v)
  return new T.Vector3(x0+span*u,y0+(y1-y0)*d-4*sag*d*(1-d),h*az)
 }
 // One shared three-wisp mesh per heat marker, instanced by assembly.
 const wisps=new Map(),points=[],colors=[],indices=[],conductors={}
 const height=.11+.66*Math.sqrt(dissipated)
 for(const j of [-1,0,1]){
  const tint=new T.Color(j?amber:hot)
  for(const [i,u] of [0,.26,.49,.76,1].entries()){
   const x=.033*j+Math.sin(i*1.54+j*.66)*.022,y=u*height*(j?.71:1)
   const start=points.length/3
   for(let p=0;p<5;p++){
    const a=p*tau/5,l=start+p,r=start+(p+1)%5
    points.push(x+.009*Math.cos(a),y,.04*j+.009*Math.sin(a))
    colors.push(tint.r,tint.g,tint.b)
    if(i)indices.push(l-5,l,r-5,r-5,l,r)
   }
  }
 }
 const trace=new T.BufferGeometry()
 trace.setAttribute('position',new T.Float32BufferAttribute(points,3))
 trace.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 trace.setIndex(indices)
 const heatPaint=k.basic('#ffffff')
 heatPaint.vertexColors=true
 let phase=0
 function heat(p,g,scale){
  if(!wisps.has(g))wisps.set(g,[])
  wisps.get(g).push({position:p.isVector3?p:new T.Vector3(...p),scale,offset:phase++*.618033989})
 }
 for(const h of [-1,1]){
  const conductor=cable(group([0,0,0],main),h)
  conductors[h]=conductor
  const v=[]
  for(let s=0;s<4;s++){
   for(let i=0;i<52;i++)v.push(linePoint(s,i/52,h))
   for(const u of [.27,.55,.76]){
    const p=linePoint(s,u,h);p.y+=.051
    heat(p,conductor,.472)
   }
  }
  v.push(linePoint(3,1,h))
  const path=new T.CatmullRomCurve3(h<0?v.reverse():v)
  pipe(path,.042,h>0?hot:cold,conductor,155,12)
  pulse(path,.06,h>0?C.lemon:C.aqua,n,.136,conductor)
 }
 // AC/DC equipment: cutaway generator and two abstract converter buildings.
 const alternator=group([-5.441,1.547,0],main)
 unit(alternator,'送端发电机','外壳和端盖固定不动。转子转动时，穿过定子线圈的磁通量发生变化，线圈中产生交变电动势。')
 soft([0,-.81925,0],[1.761,.2185,2.215],dark,alternator)
 const seat=new T.Shape()
 seat.moveTo(-.56,-.71)
 for(let j=0;j<=22;j++){
  const x=-.56+1.12*j/22
  seat.lineTo(x,-Math.sqrt(.679**2-x*x))
 }
 seat.lineTo(.56,-.71);seat.closePath()
 const cradle=new T.ExtrudeGeometry(seat,{depth:.108,bevelEnabled:false}).translate(0,0,-.054)
 const liner=sleeve(.309,.323,.119,48)
 for(const f of [-1,1]){
  rim([0,0,.794*f],.679,.119,C.steel,alternator,Z,18,.035,.323)
  w.put(cradle,C.steel,[0,0,.794*f],undefined,undefined,alternator)
  w.put(liner,C.copper,[0,0,.794*f],undefined,[PI/2,0,0],alternator,'metal')
 }
 shell([0,0,0],.648,1.47,.103,C.blue,alternator,Z,4.21,PI*1.38)
 const axle=group([0,0,0],alternator,[PI/2,0,0]),rotor=group([0,0,0],axle)
 rotor.name='alternator rotor'
 unit(rotor,'发电机转子','从背面看，联轴器把输入轴的转动传给转子。前端风扇随轴转动，帮助散热。比较线路损耗时，送端功率由参数给定。')
 // One flat for every winding bar. The barrel and end hubs form the
 // shaft, so only its exposed rear journal needs another solid cylinder.
 const radius=.302,winding=radius*Math.cos(PI/16)+.037
 w.put(new T.CylinderGeometry(1,1,1,16),C.navy,[0,0,0],[radius,1.712,radius],[0,PI/16,0],rotor)
 drum([0,-1.097,0],.094,.046,C.silver,rotor,Y,22,'metal')
 for(let j=0;j<16;j++){
  const z=tau*j/16
  box([winding*Math.sin(z),0,winding*Math.cos(z)],[.107,1.452,.074],j%2?C.copper:C.orange,rotor,[0,z,0])
  vane([.122*Math.cos(z),.965,-.122*Math.sin(z)],.374,.128,.054,C.sky,rotor,z)
 }
 // The fan roots and the rear coupling both rotate with the shaft.
 drum([0,.944,0],.144,.176,C.steel,rotor,Y,24,'metal')
 drum([0,1.0775,0],.117,.091,amber,rotor,Y,18)
 drum([0,-.935,0],.183,.158,C.steel,rotor,Y,24,'metal')
 drum([0,-1.044,0],.146,.06,C.copper,rotor,Y,24,'metal')
 for(let i=0;i<6;i++){
  const angle=tau*(i/6+1/36)
  const x=Math.cos(angle),z=Math.sin(angle)
  drum([.165*x,-1.026,.165*z],.014,.024,C.silver,rotor,Y,6,'metal')
  drum([.12*x,-1.083,.12*z],.012,.018,C.silver,rotor,Y,6,'metal')
  // The stationary end shield lies in XY. Its six guard posts sit
  // halfway between adjacent flange bolts, clear of the turning blades.
  const a=tau*i/6
  drum([.557*Math.cos(a),.557*Math.sin(a),.894],.018,.081,C.steel,alternator,Z,10,'metal')
 }
 torus([0,0,.948],.557,.043,C.silver,alternator,Z)
 soft([.525,-.417,0],[.139,.194,1.486],dark,alternator)
 for(const z of [-.69,0,.69])drum([.644,-.417,z],.073,.099,C.copper,alternator,X,16,'metal')
 actions.push(t=>{rotor.rotation.y=1.74*t})
 const townX=5.52,townScale=.71
 const converters=group([0,0,0],main)
 converters.name='两端换流站'
 // Terminate the dome on the plane of the uppermost skirt. Keep the
 // conductor entry at the centre of the terminal in the original view.
 const dome=new T.SphereGeometry(.081,12,8,0,tau,0,Math.acos(-.066/.081))
 const stations={}
 for(const f of [-1,1]){
  const main=f<0?unit(group([0,0,0],converters),'送端换流站','送端把交流电变为直流电。送端功率等于两线间电压乘以电流。合拢后点站前的电压面板，对比 100 和 200 千伏。'):
   unit(group([0,0,0],converters),'受端换流站','受端把直流电变回交流电，供给山城。受端功率等于送端功率减去线路发热功率，模型忽略两站自身的损耗。')
  stations[f]=main
  const x=f*3.938
  soft([x,.7455,0],[1.11,.254,3.113],dark,main)
  soft([x,1.17825,0],[.96,.6115,2.962],C.silver,main)
  box([x,1.532,0],[1.025,.096,2.992],C.snow,main)
  for(let i=0;i<11;i++)box([x-f*.5475,1.17825,-1.243+i*.246],[.135,.547,.137],C.teal,main)
  for(const h of [-1,1]){
   const z=h*az
   drum([x,1.6615,z],.183,.163,C.steel,main,Y,14)
   for(let i=0;i<6;i++){
    taper([x,1.763+.054*i,z],.085,.122,.04,h>0?C.orange:C.blue,main,Y,14)
    if(i<5)drum([x,1.790+.054*i,z],.072,.014,C.silver,main,Y,8)
   }
   w.put(dome,C.steel,[x,2.119,z],undefined,undefined,main)
   torus([x,2.03,z],.162,.021,C.silver,main,Y,'metal',24)
   for(const dz of [-1,1])rod([x,2.03,z+.104*dz],[x,2.03,z+.16*dz],.012,C.steel,main,8)
   const postX=x+f*.267
   drum([postX,1.603,.703*h],.116,.046,C.steel,main,Y,14)
   drum([postX,1.62925,.703*h],.068,.0065,C.teal,main,Y,8)
   for(let i=0;i<5;i++){
    drum([postX,1.653+i*.066,h*.703],.098,.041,C.sky,main,Y,14)
    if(i<4)drum([postX,1.686+i*.066,h*.703],.068,.025,C.teal,main,Y,8)
   }
  }
  bind([x,1.122,1.5215],[.777,.476,.081],f<0?C.blue:C.teal,1,a.voltage===200?100:200,main)
  for(let i=0;i<4;i++)box([x-.254+i*.166,1.122,1.574],[.094,.31,.024],
   i<Math.round(a.voltage/50)?C.lemon:dark,main,undefined,'light')
  // Return-air louvres sit on the back wall, between the roof and plinth.
  for(let i=0;i<5;i++)box([x,1.014+i*.082,-1.507],[.717,.036,.052],dark,main)
  for(let i=0;i<5;i++){
   const z=-.396+i*.198
   box([x,1.675,z],[.606,.19,.119],i%2?C.navy:C.steel,main)
   for(let j=0;j<4;j++)box([x-.22+j*.142,1.7815,z],[.08,.023,.077],C.aqua,main)
  }
  // End each lead at the equipment face rather than inside a rotor or house.
  // Carry the receiving terminals above the tree line. The two legs
  // land on the town plinth in the gaps between the four street trees.
  if(f>0){
   soft([4.589,1.3,0],[.082,.18,1.66],C.navy,main)
   // Cut just the lower ends to match the sloping facet of the rounded
   // town base. Its horizontal and vertical scales are 2.81 and 0.15.
   const leg=new T.BoxGeometry(.071,.4909,.18),v=leg.attributes.position
   const shoulder=townX-(.5-.052)*2.81*townScale,slope=.15/2.81*Math.tan(PI/8)
   for(let i=0;i<v.count;i++)if(v.getY(i)<0){
    v.setY(i,v.getY(i)-(shoulder-4.589-v.getX(i))*slope)
   }
   leg.computeVertexNormals()
   for(const z of [-.536,.536])w.put(leg,C.steel,[4.589,.96455,z],undefined,undefined,main)
  }
  for(const z of [-.69,0,.69]){
   const end=f<0?alternator.position.x+.6935:4.548,y=f<0?1.13:1.3
   rod([x+f*.48,y,z],[end,y,z],.057,C.amber,main,14)
  }
  barrier(w,main,[x+.56*f,.6185,1.664],[x-.568*f,.6185,1.664],.254)
 }
 const city=group([townX,.641,0],main)
 unit(city,'受端山城','扣除两根导线合计的发热功率，剩余功率到达受端。比较灯光时以受端功率读数为准。')
 city.scale.setScalar(townScale);town(w,city)
 // Wire macro: a separate view of a simplified seven-strand conductor.
 // Only the outer strands wind. A small exposed core shows how they nest.
 const zoom=group([0,1.571,0],section)
 const core=unit(group([0,0,0],zoom),'中心股','直线内芯是剖开导线后可见的一股。绞合结构帮助多根导线组合成一条可弯曲的缆线。')
 const strands=unit(group([0,0,0],zoom),'六根外股','六股沿轴线螺旋缠绕，在端部散开。各股的合成电阻已包含在给定的往返总电阻里。')
 const loss=unit(group([0,0,0],zoom),'电流与发热指示','亮环表示电流，橙色短线表示发热强弱。电流减半而电阻固定时，发热功率变为四分之一。')
 const wireRadius=.212,orbit=.457
 drum([0,0,0],.244,5.119,C.steel,core,X,40,'metal')
 // One sweep, rotated six times. Start parallel to X, giving all seven
 // strands one planar cut face rather than six open tube ends.
 const samples=[]
 for(let i=0;i<=92;i++){
  const u=i/92,t=Math.max(0,u-2/92)
  const b=tau*.693*(t<.046?t*t/.092:t-.023),f=Math.max(0,(u-.73)/.27)
  const r=orbit+.454*f*f
  samples.push(new T.Vector3(-2.5595+u*4.716,r*Math.sin(b),r*Math.cos(b)))
 }
 const strand=new T.TubeGeometry(new T.CatmullRomCurve3(samples),92,wireRadius,14)
 const cut=new T.CircleGeometry(wireRadius,14).rotateY(-PI/2)
 const axis=new T.Vector3(1,0,0)
 for(let j=0;j<6;j++){
  const angle=-tau*j/6
  const pts=samples.map(p=>p.clone().applyAxisAngle(axis,angle))
  w.put(strand,j%2?C.silver:'#93b4d8',undefined,undefined,[angle,0,0],strands,'metal')
  w.put(cut,C.snow,pts[0],undefined,[angle,0,0],strands,'metal')
  const end=pts.at(-1)
  ball(end,wireRadius,C.silver,strands,'metal')
  if(j%2)pulse(new T.CatmullRomCurve3(pts),.218,C.aqua,2+Math.round(fraction*7),.207,strands,j*.031)
 }
 // Both pillars carry annular collars. Keep the moving indicator within
 // the free span so that it cannot pass through a collar or its stem.
 const collar=sleeve(orbit+wireRadius+.002,.71,.356,64)
 for(const x of [-2.354,.576]){
  w.put(collar,C.steel,[x,0,0],undefined,along,zoom,'metal')
  for(const side of [-1,1]){
   torus([x+side*.113,0,0],.733,.024,side<0?C.silver:C.amber,zoom,X,'metal',32)
   for(const z of [-.478,.478])drum([x+side*.238,-1.336,z],.047,.033,C.steel,zoom,Y,6,'metal')
  }
  soft([x,-1.02925,0],[.139,.6465,.432],C.steel,zoom)
  soft([x,-1.4065,0],[.721,.108,1.297],C.silver,zoom)
 }
 const logicPath=new T.LineCurve3(new T.Vector3(-2.107,0,0),new T.Vector3(.329,0,0))
 pulse(logicPath,.762,C.aqua,1+Math.round(fraction*8),.182,loss)
 for(let i=0;i<16;i++)heat([-2.13+i*.214,.756,.127],loss,1.42)
 soft([0,-1.554,0],[5.946,.187,2.778],C.navy,zoom)
 const macroScale=efficiency(group([0,-1.459,0],zoom))
 scaleBar(w,macroScale,0,.98,4.845,a.eff/100,C.blue,C.orange)
 const marks=[
  k.label('送端换流站',[-3.938,2.119,az],'#184d9d',stations[-1]),
  k.label('去线电流',linePoint(1,.48,1),'#a13713',conductors[1]),
  k.label('回线电流',linePoint(2,.51,-1),'#2036ab',conductors[-1]),
  k.label('受端换流站',[3.938,1.944,az],'#047975',stations[1]),
  k.label('山城负载',[-.13,2.545,-.93],'#175692',city),
  k.label('绞合导线',samples[87].clone().applyAxisAngle(axis,-tau/3),'#145595',strands)
 ]
 for(const [parent,markers] of wisps){
  const batch=new T.InstancedMesh(trace,heatPaint,markers.length)
  const matrix=new T.Matrix4()
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.frustumCulled=false
  parent.add(batch)
  actions.push(t=>{
   markers.forEach(({position,scale,offset},i)=>{
    const q=(offset+t*.88)%1
    batch.setMatrixAt(i,matrix.makeScale(scale,scale*(.18+.82*Math.sin(PI*q)),scale).setPosition(position))
   })
   batch.instanceMatrix.needsUpdate=true
  })
 }
 return w.done(index=>{
  main.visible=index!==3
  section.visible=index===3
  marks.forEach(({anchor},i)=>{anchor.visible=[[0,1,2,3,4],[0],[1,2],[5],[3,4]][index]?.includes(i)??false})
 })
}
