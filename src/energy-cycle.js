import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {unit} from './workshop-units.js'
import {workshop,deck,scaleBar,barrier,pal as C,tau,PI,X,Y,Z,elbow} from './energy-kit.js'

// The steam path, condensate return and cooling loop are independent curves.
// All sparks and collars are illustrative tracers, not separate fluid jets.
export function buildCycle(k,a,closed){
 const w=workshop(k)
 const {group,soft,box,drum,rim,rod,torus,ball,vane,shell,pipe,pulse,route,bind,actions}=w
 // A tangent-sided cradle sits under a cylindrical shell. The flat
 // facets meet the cylinder without cutting a chord through its wall.
 const saddles=new Map(),mounts=[]
 function seat(parent,x,y,z,r,base,width,angle){
  const key=[r,y-base,width,angle].join('/')
  if(!saddles.has(key)){
   const step=angle/8,reach=r/Math.cos(step/2)
   const contour=Array.from({length:16},(_,i)=>{
    const a=(i-7.5)*step
    return new T.Vector2(reach*Math.sin(a),-reach*Math.cos(a))
   })
   contour.push(new T.Vector2(contour.at(-1).x,base-y),new T.Vector2(contour[0].x,base-y))
   const shape=new T.Shape(contour)
   saddles.set(key,new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false})
    .translate(0,0,-width/2).rotateY(PI/2))
  }
  if(parent===main)mounts.push(saddles.get(key).clone().translate(x,y,z))
  else w.put(saddles.get(key),C.steel,[x,y,z],undefined,undefined,parent,'metal')
 }
 const main=group(),covers=group(),boiler=group([-4,0,0]),boilerLid=group([-4,0,0],covers)
 const rotate=group([0,2.58,-.64],main,[0,0,-PI/2]),spin=group([0,0,0],rotate)
 const condenser=group([.02,.9,1.52]),endPlate=group([.02,.9,1.52],covers)
 const cooler=group([4.24,0,1.28])
 const heater=o=>unit(o,'锅炉与受热盘管','给水在螺旋盘管中吸热。工质流量乘入口与出口的比焓差，得到锅炉供热率。')
 heater(boiler);heater(boilerLid)
 const turbine=o=>unit(o,'汽轮机静叶与机壳','固定叶片改变蒸汽流向，动叶接受蒸汽作用而带动转轴。各级叶片向排汽端逐渐加长。')
 turbine(rotate);turbine(covers)
 const casing=turbine(group())
 const gen=o=>unit(o,'发电机定子与绕组','定子环绕同轴转子。这里的净功率扣除了给水泵耗功，尚未扣除发电损耗。')
 const stator=gen(group()),statorCover=gen(group([0,0,0],covers))
 unit(main,'机座与轴承','轴承固定轴心，支承平台承托设备。台前的双色条把供热率分为净功和排热两部分。')
 unit(spin,'动叶与同轴转子','汽轮机动叶、传动轴和发电机转子共用一根轴。调高等熵效率，同样的进汽量可输出更多轴功。')
 const steamPath=unit(group(),'蒸汽与排汽管路','高温蒸汽从锅炉流向汽轮机，膨胀做功后的排汽进入凝汽器壳侧。')
 const cond=o=>unit(o,'凝汽器与换热管','蒸汽在管外放热凝结，冷却水在管内吸热。两种流体隔着管壁换热。')
 cond(condenser);cond(endPlate)
 const cooling=o=>unit(o,'独立冷却回路','冷却水经风冷器散热，送回凝汽器。排热率不变时，冷却水流量越大，温升越低。')
 cooling(cooler)
 const coolingPath=cooling(group())
 spin.name='compound shaft';covers.name='thermal covers'
 condenser.name='condenser';cooler.name='cooling water';boiler.name='boiler'
 const steam='#f74619',water='#1476db',chill='#00a5a9'
 const inletFlow=.073+.13*a.mass/30,coolFlow=.066+.23*a.water/2400
 const openSwitch=closed?0:1
 k.bind(boiler,3,openSwitch)
 k.bind(boilerLid,3,0)
 k.bind(rotate,3,openSwitch)
 k.bind(cooler,2,a.water===2000?1000:2000)
 deck(w,main,11.9,6.1)
 scaleBar(w,main,0,2.821,5.2,a.eff/100,C.amber,C.lagoon)
 // Splayed frame for the feedwater heater and its cut-away insulated jacket.
 drum([0,.134,0],1.34,.252,C.navy,boiler,Y,64)
 drum([0,.29925,0],1.24,.0785,C.silver,boiler,Y,64,'metal')
 for(let i=0;i<12;i++){
  const b=tau*i/12,x=Math.cos(b),z=Math.sin(b)
  box([x,.47325,z],[.12,.2695,.155],C.steel,boiler,[0,-b,0])
  drum([x*1.13,.362,z*1.13],.054,.055,C.ink,boiler,Y,6,'metal')
 }
 rim([0,.673,0],1.146,.13,C.steel,boiler,Y,24,.04)
 shell([0,2.407,0],1.045,3.37,.103,'#df5c17',boiler,Y,PI/2,PI,'#65281f')
 shell([0,2.407,0],1.045,3.37,.103,'#ff8b1c',boilerLid,Y,-PI/2,PI,'#65281f')
 // Resistive-looking luminous ribs denote an external heat supply without
 // prescribing a fuel, a flame pattern or an actual burner arrangement.
 drum([0,2.35,0],.355,3.18,'#912527',boiler,Y,36)
 for(let i=0;i<16;i++){
  const b=tau*i/16
  rod([.36*Math.sin(b),.82,.36*Math.cos(b)],[.36*Math.sin(b),3.89,.36*Math.cos(b)],
   .042,i%2?C.red:C.amber,boiler,8,'light')
 }
 const coilPoints=[]
 for(let i=0;i<=160;i++){
  const u=i/160,b=tau*6*u
  coilPoints.push(new T.Vector3(Math.sin(b)*.717,.755+3.3*u,Math.cos(b)*.717))
 }
 const coil=new T.CatmullRomCurve3(coilPoints)
 pipe(coil,.083,'#f77a16',boiler,420,10)
 pulse(coil,.091,C.lemon,23,inletFlow*.29,boiler)
 for(let j=0;j<=2;j++){
  const y=.78+j*1.62
  torus([0,y,0],1.038,.056,C.silver,boiler,Y,'metal',64)
  for(const f of [-1,1])box([f*1.052,y,0],[.128,.196,.166],C.steel,boiler)
 }
 rim([0,4.129,0],1.143,.133,C.steel,boiler,Y,24,.038)
 drum([0,4.258,0],1.022,.141,C.orange,boiler,Y,56)
 drum([0,4.35,-.18],.58,.091,C.navy,boiler,Y,40)
 rim([0,4.417,-.18],.43,.1,C.silver,boiler,Y,12,.042)
 drum([0,4.48,-.18],.31,.07,C.orange,boiler)
 for(const f of [-1,1]){
  rod([f*.164,.277,-1.28],[f*.164,4.41,-1.28],.028,C.amber,boiler)
  for(let j=0;j<4;j++)rod([f*.164,.59+j*1.11,-1],[f*.164,.59+j*1.11,-1.28],.024,C.steel,boiler)
 }
 for(let i=0;i<18;i++)rod([-.164,.4+i*.223,-1.28],[.164,.4+i*.223,-1.28],.018,C.snow,boiler)
 for(const f of [-1,1]){
  const x=f*1.095
  box([x,2.44,0],[.115,3.35,.152],C.steel,boiler)
  for(let i=0;i<7;i++)drum([x,1+i*.48,.085],.032,.038,C.snow,boiler,Z,6)
 }
 bind([0,2.39,1.077],[.47,.529,.086],C.navy,3,0,boilerLid)
 for(const x of [-.118,0,.118])box([x,2.39,1.124],[.05,.278,.01],C.amber,boilerLid,[0,0,-.23],'light')
 // Header across the top, down into the small-radius high-pressure stages.
 route([[-4,4.055,.717],[-4,4.71,.717],[-2.14,4.71,.717],[-2.14,4.71,-.64],
  [-1.446,4.71,-.64],[-1.446,3.176,-.64]],.132,steam,steamPath,C.lemon,10,inletFlow,.235)
 for(const x of [-3.46,-2.69])rim([x,4.71,.717],.19,.083,C.steel,steamPath,X,8,.021)
 for(const y of [3.36,4.022])rim([-1.446,y,-.64],.203,.09,C.steel,steamPath,Y,8,.022)
 // Service platform, diagonal ties, mounts and handrails behind the shaft.
 // Set the plinth back from the boiler foot and the rear fan stanchion.
 soft([1.264,.1015,-.8165],[7.72,.187,2.197],C.steel,main)
 for(const x of [-2.18,-1.18,.29,1.59,2.2,3.65,4.5]){
  for(const z of [-1.35,.068]){
   soft([x,.26625,z],[.34,.1425,.37],C.silver,main)
   box([x,.882,z],[.179,1.089,.205],C.navy,main)
   for(const f of [-1,1])box([x,.882,z+f*.1205],[.246,1.089,.036],C.steel,main)
  }
  rod([x+.166,.39,-1.35],[x+.166,1.375,.068],.043,C.silver,main)
 }
 for(let i=0;i<5;i++){
  const x=[-2.18,-1.18,.29,1.59,2.2,3.65][i],b=[-1.18,.29,1.59,2.2,3.65][i]
  rod([x,.39,.2495],[b,1.375,.2495],.043,C.silver,main)
  rod([x,1.375,-.1135],[b,.39,-.1135],.043,C.silver,main)
 }
 soft([1.19,1.5065,-.76325],[7.825,.16,2.4525],C.navy,main)
 soft([1.19,1.612,-.7595],[7.81,.051,2.445],C.silver,main)
 barrier(w,main,[-2.6,1.636,-1.923],[4.986,1.636,-1.923],.43)
 for(let i=0;i<36;i++)box([-2.572+i*.211,1.645,-1.645],[.031,.014,.389],C.steel,main)
 for(const x of [-2.059,1.705,4.68]){
  seat(main,x,2.58,-.64,.326,1.6375,.312,.91)
  for(const f of [-1,1])box([x,1.676,-.64+f*.3245],[.392,.077,.147],C.navy,main)
  rim([x,2.58,-.64],.326,.323,C.navy,main,X,10,.031,.148)
  for(const f of [-1,1])shell([x+f*.203,2.58,-.64],.204,.081,.061,C.amber,main,X,0,tau)
 }
 drum([0,1.2925,0],.127,7.385,C.silver,spin,Y,36,'metal')
 // The guide rows hang from the bore. The third guide row stays fully
 // inside the first barrel, clear of the change in casing diameter.
 const liners=new T.LatheGeometry([[.925,-.5],[1,-.5],[1,.5],[.925,.5],[.925,-.5]]
  .map(p=>new T.Vector2(...p)),48).rotateY(.54)
 for(let j=0;j<7;j++){
  const x=-1.305+.414*j,r=.427+.061*j
  const guide=x-(j===2?.239:.184),bore=j<3?.556:j<5?.698:.84
  const tip=Math.sqrt((bore*.925*Math.cos(PI/48))**2-.081**2)
  w.put(liners,C.steel,[0,guide,0],[bore,.116,bore],undefined,rotate,'metal')
  drum([0,x,0],.257,.131,C.steel,spin,Y,28,'metal')
  drum([0,x-.072,0],.226,.049,C.amber,spin,Y,28)
  for(let i=0;i<18;i++){
   const b=tau*i/18+j*.135
   vane([.256*Math.cos(b),x,-.256*Math.sin(b)],r-.261,.162,.058,
    i%6===0?C.amber:'#b2e2e8',spin,b,1)
  }
  for(let i=0;i<13;i++){
   const b=tau*i/13
   vane([.217*Math.cos(b),guide,-.217*Math.sin(b)],tip-.217,.156,.047,C.teal,rotate,b,-1)
  }
 }
 // Each half of the housing has the same two end plates and two
 // shoulders. Match the shell's 48 facets and leave the shaft bore open.
 const split=.54,half=.496,wall=.059,shaftBore=.148,panels=[]
 function band(a,b){
  const profile=[a,b].map(([x,r])=>new T.Vector2(r,x))
  panels.push(new T.LatheGeometry(profile,48,split,PI).rotateZ(-PI/2))
 }
 function cutFaces(a,b,c,d){
  for(const angle of [split,split+PI]){
   const cap=new T.PlaneGeometry(),corners=[a,b,d,c]
   corners.forEach(([x,r],i)=>cap.attributes.position.setXYZ(i,x,r,0))
   cap.computeVertexNormals()
   panels.push(cap.rotateX(angle+PI/2))
  }
 }
 for(let j=0;j<3;j++){
  const x=-1.138+.996*j,r=.615+.142*j
  seat(main,x,2.58,-.64,r,1.6375,.261,split)
  shell([x,2.58,-.64],r,2*half,wall,C.blue,casing,X,split,PI,'#284679')
  shell([x,2.58,-.64],r,2*half,wall,'#2178e0',covers,X,PI+split,PI)
  if(j!==1){
   const sign=j-1,edge=x+sign*half,back=edge-sign*.014
   const a=[back,shaftBore],b=[edge+sign*.029,shaftBore],c=[edge,r-wall],d=[back,r-wall]
   band(a,b);band(b,c);band(d,a)
   cutFaces(a,b,c,d)
  }
  if(j<2){
   // Overlap the smaller barrel outside and the next one inside.
   // Omit the mating surfaces already supplied by the cylindrical skins.
   const left=x+half,right=x+.996-half,bore=r+.142-wall
   const a=[left-.018,r],b=[right+.018,r],c=[right+.018,bore],d=[left-.018,bore]
   band([left,r],b);band(b,c);band([right,bore],d);band(d,a)
   cutFaces(a,b,c,d)
  }
  for(const u of [-.461,j<2?.414:.453]){
   torus([x+u,2.58,-.64],r,.038,C.silver,casing,X,'metal')
   for(let i=0;i<16;i++){
    const b=tau*i/16
    drum([x+u,2.58+Math.sin(b)*r,-.64+Math.cos(b)*r],.039,.114,C.steel,casing,X,6,'metal')
   }
  }
 }
 const cheeks=mergeGeometries(panels)
 panels.forEach(g=>g.dispose())
 w.put(cheeks,C.steel,[0,2.58,-.64],undefined,undefined,casing,'metal')
 w.put(cheeks,C.steel,[0,2.58,-.64],undefined,[PI,0,0],covers,'metal')
 // Rotor and stator of the generator, with a split ring casing.
 drum([0,3.261,0],.385,2.069,C.steel,spin,Y,40,'metal')
 for(let i=0;i<10;i++){
  const b=tau*i/10
  box([.426*Math.sin(b),3.261,.426*Math.cos(b)],[.182,2.069,.082],i%2?C.orange:C.copper,spin,[0,b,0])
 }
 for(const x of [2.171,4.351])rim([0,x,0],.483,.111,C.silver,spin,Y,14,.037)
 for(let i=0;i<20;i++){
  const b=tau*i/20
  const winding=(b>PI*1.2||b<.6)?statorCover:stator
  // Native Y maps to X and native X maps to -Y after the shaft rotation.
  const y=2.58-.666*Math.sin(b),z=-.64+.666*Math.cos(b)
  box([3.26,2.58-.572*Math.sin(b),-.64+.572*Math.cos(b)],[1.988,.136,.126],C.ink,winding,[b,0,0])
  for(const f of [-1,1])rod([2.17,y+f*.044*Math.cos(b),z+f*.044*Math.sin(b)],
    [4.35,y+f*.044*Math.cos(b),z+f*.044*Math.sin(b)],.031,C.copper,winding,9,'metal')
  for(const x of [2.173,4.35])ball([x,y,z],[.071,.079,.079],C.orange,winding)
 }
 for(const x of [2.207,4.313])torus([x,2.58,-.64],.59,.057,C.orange,stator,X,'metal')
 shell([3.273,2.58,-.64],.774,2.008,.068,C.teal,stator,X,.64,PI)
 shell([3.273,2.58,-.64],.774,2.008,.068,C.teal,statorCover,X,PI+.64,PI)
 for(const x of [2.647,3.901])seat(main,x,2.58,-.64,.774,1.6375,.235,.52)
 w.put(mergeGeometries(mounts),C.steel,undefined,undefined,undefined,main,'metal')
 mounts.forEach(g=>g.dispose())
 for(let i=0;i<10;i++){
  const b=PI*.25+i*.153
  const y=2.58-.802*Math.sin(b),z=-.64+.802*Math.cos(b)
  for(const [lo,hi] of [[2.358,2.5295],[2.7645,3.7835],[4.0185,4.19]])
   rod([lo,y,z],[hi,y,z],.028,C.sky,stator,8)
 }
 for(const x of [2.299,4.249])torus([x,2.58,-.64],.779,.059,C.silver,stator,X,'metal')
 actions.push(t=>{spin.rotation.y=-1.64*t})
 // Two-sided handles remain clickable with the jacket open and closed.
 for(const xx of [-1,1]){
  const x=xx*1.083
  box([x,1.661,.389],[.447,.047,.143],C.steel,main)
  bind([x,1.82,.443],[.513,.271,.18],closed?C.amber:C.blue,3,openSwitch,main)
  for(const off of [-.098,.098])box([x+off,1.817,.538],[.097,.04,.011],C.snow,main,[0,0,xx*.57],'light')
 }
 // Exhaust steam enters the shell side, outside the cooling tubes.
 route([[1.117,2.319,.224],[1.117,2.184,.659],[1.117,1.903,1.52],[1.117,1.448,1.52]],
  .217,'#e0834b',steamPath,'#ffe4b8',5,inletFlow*1.47,.244)
 for(const y of [1.535,1.716])rim([1.117,y,1.52],.284,.075,C.steel,steamPath,Y,10,.026)
 shell([0,0,0],.582,3.264,.045,C.teal,condenser,X,.88,PI*1.36,C.navy)
 shell([0,0,0],.582,3.264,.045,C.sky,endPlate,X,.88+PI*1.36,PI*.64)
 // Two sealed water boxes separated from the steam space by tube sheets.
 for(const f of [-1,1]){
  // The two legs straddle the pump suction line. Neither the saddle nor
  // the anchor plate reaches into the tube bundle.
  const foot=f*1.223
  seat(condenser,foot,0,0,.582,-.604,.296,.78)
  for(const side of [-1,1])box([foot,-.709,side*.286],[.296,.21,.139],C.steel,condenser)
  soft([foot,-.853,0],[.46,.078,.961],C.silver,condenser)
  rim([f*1.6775,0,0],.62,.091,C.silver,condenser,X,18,.033)
  drum([f*1.837,0,0],.54,.228,chill,condenser,X,40)
  drum([f*1.9805,0,0],.382,.059,C.steel,condenser,X,36,'metal')
 }
 for(let iy=-2;iy<=2;iy++)for(let iz=-2;iz<=2;iz++){
  if(iy*iy+iz*iz>5)continue
  const y=.127*iy-.048,z=.146*iz
  const color=iz===2?C.lagoon:iz===1?C.teal:C.silver
  rod([-1.558,y,z],[1.558,y,z],.046,color,condenser,12)
  for(const f of [-1,1])drum([f*1.595,y,z],.058,.074,C.amber,condenser,X,8)
  if(iz===2)pulse(new T.LineCurve3(new T.Vector3(1.558,y,z),new T.Vector3(-1.558,y,z)),.049,C.aqua,5,coolFlow*2,condenser,iy*.012+.05)
 }
 for(let i=0;i<11;i++){
  const x=-1.39+i*.277
  const drop=group([x,0,.394],condenser)
  ball([0,0,0],[.026,.043,.026],C.sky,drop,'light')
  actions.push(t=>{drop.position.y=.263-.526*((.25*i+(.45+a.mass*.033)*t)%1)})
 }
 // A single condensate pump before the feed-water return.
 const pump=group([-2.715,.737,1.52]),wheel=group([0,0,.264],pump,[PI/2,0,0])
 const feed=o=>unit(o,'给水泵与回水管','水泵消耗部分轴功，把低压凝结水送回锅炉。蓝色回水管与外侧的冷却回路互不连通。')
 feed(pump)
 const feedwater=feed(group())
 soft([0,-.69,0],[.718,.078,.72],C.steel,pump)
 // Two feet bear on the lower flanks of the volute, leaving the centre
 // clear for the vertical inlet. A stepped spindle supports the impeller.
 for(const side of [-1,1]){
  const x=.217*side
  const upper=-Math.sqrt(.416**2-.16**2)
  box([x,(upper-.651)/2,0],[.114,.651+upper,.251],C.navy,pump)
  drum([x,-.634,.235],.042,.034,C.silver,pump,Y,6,'metal')
 }
 drum([0,0,0],.416,.334,C.blue,pump,Z)
 torus([0,0,.189],.392,.046,C.silver,pump,Z,'metal')
 drum([0,0,.186],.076,.038,C.navy,pump,Z,24)
 drum([0,0,.21075],.055,.0115,C.silver,pump,Z,24,'metal')
 drum([0,0,0],.087,.095,C.amber,wheel,Y,28)
 drum([0,.0565,0],.049,.018,C.steel,wheel,Y,6,'metal')
 for(let i=0;i<7;i++){
  const b=i*tau/7
  vane([.087*Math.cos(b),0,-.087*Math.sin(b)],.232,.122,.055,C.sky,wheel,b)
 }
 actions.push(t=>{wheel.rotation.y=2.08*t})
 // The two suction bends need a radius larger than the pipe itself.
 // The short vertical stubs would clip a generic rounded elbow.
 const suction=new T.CurvePath(),corner=.11,offset=4*(Math.SQRT2-1)*corner/3
 const V=(x,y)=>new T.Vector3(x,y,1.52)
 const A=-.61,B=-2.715,H=.199
 suction.add(new T.LineCurve3(V(A,.318),V(A,H+corner)))
 suction.add(new T.CubicBezierCurve3(V(A,H+corner),V(A,H+corner-offset),V(A-corner+offset,H),V(A-corner,H)))
 suction.add(new T.LineCurve3(V(A-corner,H),V(B+corner,H)))
 suction.add(new T.CubicBezierCurve3(V(B+corner,H),V(B+corner-offset,H),V(B,H+corner-offset),V(B,H+corner)))
 suction.add(new T.LineCurve3(V(B,H+corner),V(B,.321)))
 pipe(suction,.067,water,feedwater,86,10)
 pulse(suction,.067*1.07,C.aqua,6,inletFlow,feedwater)
 route([[-3.127,.79,1.52],[-3.5,.79,1.52],[-4,.79,1.52],[-4,.755,.717]],.087,water,feedwater,C.aqua,4,inletFlow*1.29)
 // External dry cooler. The coil runs from the left water box back to the
 // cooler and returns to the right water box, never to the boiler.
 const warm=new T.Color(chill).lerp(new T.Color('#f39c3a'),Math.min(1,a.rise/28)).getHex()
 route([[-1.99,.9,1.52],[-2.155,.9,1.52],[-2.155,.9,2.462],[-2.155,.402,2.462],
  [4.77,.402,2.462],[4.77,.402,2.1245]],.091,warm,coolingPath,C.aqua,15,coolFlow*.52)
 route([[3.215,.849,1.28],[2.834,.849,1.28],[2.834,.9,1.52],[2.03,.9,1.52]],.106,chill,coolingPath,C.aqua,5,coolFlow*1.57)
 for(const x of [-1.33,0,1.38,2.832,4.137]){
  box([x,.136,2.462],[.094,.256,.223],C.steel,coolingPath)
  torus([x,.402,2.462],.114,.024,C.navy,coolingPath,X)
 }
 soft([0,.143,0],[2.289,.217,1.897],C.steel,cooler)
 for(const x of [-.94,.94])for(const z of [-.768,.768])
  drum([x,.02125,z],.107,.0265,C.navy,cooler,Y,12)
 soft([0,.7625,0],[2.05,1.022,1.689],C.teal,cooler)
 for(let i=0;i<20;i++){
  const x=-.945+i*.099
  const inlet=Math.abs(x-.53)<.133
  box([x,inlet?.872:.768,.873],[.028,inlet?.636:.844,.057],C.sky,cooler)
  box([x,.768,-.873],[.028,.844,.057],C.sky,cooler)
 }
 torus([.53,.402,.898],.111,.018,C.steel,cooler,Z,'metal',24)
 soft([0,1.349,0],[2.157,.151,1.755],C.snow,cooler)
 const fan=group([0,1.5885,0],cooler)
 drum([0,1.452,0],.734,.055,C.navy,cooler,Y,48)
 drum([0,1.4925,0],.131,.026,C.steel,cooler,Y,24)
 drum([0,1.5145,0],.074,.018,C.silver,cooler,Y,24,'metal')
 drum([0,0,0],.157,.13,C.amber,fan,Y,40)
 drum([0,.076,0],.094,.022,C.steel,fan,Y,12,'metal')
 drum([0,.094,0],.041,.014,C.snow,fan,Y,6,'metal')
 for(let i=0;i<10;i++){
  const b=i*tau/10
  vane([.157*Math.cos(b),0,-.157*Math.sin(b)],.533,.31,.079,C.aqua,fan,b)
 }
 // Eight spokes meet a centre boss instead of crossing through each
 // other. The outer frame is carried on posts outside the swept disc.
 const rings=Array.from({length:5},(_,i)=>{
  const outer=i===4
  return new T.TorusGeometry(outer?.768:.15*(i+1),outer?.039:.011,8,40)
   .rotateX(-PI/2).translate(0,outer?1.707:1.735,0)
 })
 w.put(mergeGeometries(rings),C.steel,undefined,undefined,undefined,cooler)
 rings.forEach(g=>g.dispose())
 drum([0,1.758,0],.084,.031,C.navy,cooler,Y,24)
 for(let i=0;i<8;i++){
  const x=Math.cos(i*PI/4),z=Math.sin(i*PI/4)
  rod([x*.084,1.758,z*.084],[x*.768,1.758,z*.768],.012,C.steel,cooler,8)
  rod([x*.768,1.4245,z*.768],[x*.768,1.668,z*.768],.019,C.steel,cooler,8)
 }
 actions.push(t=>{fan.rotation.y=1.98*t})
 // Meters face the operator side and are functional shortcut targets.
 soft([4.24,1.067,2.2015],[1.836,.296,.04],C.steel,main)
 for(let i=0;i<2;i++){
  const x=3.62+i*1.234,z=2.27
  drum([x,1.067,z],.203,.097,C.navy,main,Z)
  drum([x,1.067,z+.059],.171,.021,C.snow,main,Z)
  const q=i===0?a.water/2400:a.rise/28,b=PI*(1.23-1.46*q)
  drum([x,1.067,z+.082],.025,.025,C.steel,main,Z,12,'metal')
  rod([x,1.067,z+.107],[x+.13*Math.cos(b),1.067+.13*Math.sin(b),z+.107],.0125,i?C.red:C.blue,main)
  for(let j=0;j<9;j++){
   const u=PI*(1.23-1.46*j/8)
   drum([x+.148*Math.cos(u),1.067+.148*Math.sin(u),z+.0785],.009,.018,C.steel,main,Z,6)
  }
 }
 bind([4.24,.612,2.2375],[.54,.24,.112],C.amber,2,a.water===2000?1000:2000,main)
 for(let j=-1;j<=1;j++)box([4.24+j*.139,.616,2.304],[.064,.122,.021],C.navy,main)
 const marks=[
  k.label('受热盘管',[-4,4.42,.19],'#aa381d'),
  k.label('汽轮机',[-.27,3.45,-.6],'#1f52a1'),
  k.label('发电机',[3.57,3.39,-.61],'#006d72'),
  k.label('给水泵',[-2.715,.878,1.78],'#1147a7'),
  k.label('凝汽器',[.18,1.398,1.83],'#006667'),
  k.label('冷却器',[4.23,1.64,1.29],'#006667')
 ]
 return w.done(index=>{
  covers.visible=closed
  marks.forEach(({anchor},i)=>{anchor.visible=[[0,1,2,3,4,5],[0,3],[1,2],[3,4],[4,5]][index]?.includes(i)??false})
 })
}
