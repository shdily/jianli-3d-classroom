import * as T from 'three'
import {unit} from './workshop-units.js'
import {workshop,deck,scaleBar,barrier,pal as C,tau,PI,X,Y,Z,elbow} from './energy-kit.js'

// The steam path, condensate return and cooling loop are independent curves.
// All sparks and collars are illustrative tracers, not separate fluid jets.
export function buildCycle(k,a,closed){
 const w=workshop(k)
 const {group,soft,box,drum,rim,rod,torus,ball,vane,shell,pipe,pulse,route,bind,actions}=w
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
 drum([0,.14,0],1.34,.24,C.navy,boiler,Y,64)
 drum([0,.286,0],1.24,.105,C.silver,boiler,Y,64,'metal')
 for(let i=0;i<12;i++){
  const b=tau*i/12,x=Math.cos(b),z=Math.sin(b)
  box([x,.48,z],[.12,.43,.155],C.steel,boiler,[0,-b,0])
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
 soft([1.193,.107,-.71],[7.86,.176,2.41],C.steel,main)
 for(const x of [-2.18,-1.18,.29,1.59,2.2,3.65,4.5]){
  for(const z of [-1.35,.068]){
   soft([x,.26,z],[.34,.155,.37],C.silver,main)
   box([x,.893,z],[.179,1.25,.205],C.navy,main)
   for(const f of [-1,1])box([x,.877,z+f*.114],[.246,1.277,.036],C.steel,main)
  }
  rod([x,.362,-1.36],[x,1.5,.074],.043,C.silver,main)
 }
 for(let i=0;i<5;i++){
  const x=[-2.18,-1.18,.29,1.59,2.2,3.65][i],b=[-1.18,.29,1.59,2.2,3.65][i]
  rod([x,.364,.071],[b,1.44,.071],.043,C.silver,main)
  rod([x,1.44,.071],[b,.364,.071],.043,C.silver,main)
 }
 soft([1.19,1.511,-.722],[7.825,.169,2.535],C.navy,main)
 soft([1.19,1.612,-.727],[7.81,.051,2.51],C.silver,main)
 barrier(w,main,[-2.6,1.636,-1.923],[4.986,1.636,-1.923],.43)
 for(let i=0;i<36;i++)box([-2.572+i*.211,1.645,-1.645],[.031,.014,.389],C.steel,main)
 for(const x of [-2.059,1.705,4.647]){
  soft([x,1.976,-.64],[.324,.68,.695],C.steel,main)
  rim([x,2.58,-.64],.326,.323,C.navy,main,X,10,.031,.148)
  for(const f of [-1,1])shell([x+f*.203,2.58,-.64],.204,.081,.061,C.amber,main,X,0,tau)
 }
 drum([0,1.24,0],.127,7.05,C.silver,spin,Y,36,'metal')
 for(let j=0;j<7;j++){
  const x=-1.305+.414*j,r=.427+.061*j
  drum([0,x,0],.257,.131,C.steel,spin,Y,28,'metal')
  drum([0,x-.072,0],.226,.049,C.amber,spin,Y,28)
  for(let i=0;i<18;i++){
   const b=tau*i/18+j*.135
   vane([.205*Math.cos(b),x,-.205*Math.sin(b)],r-.21,.162,.058,
    i%6===0?C.amber:'#b2e2e8',spin,b,1)
  }
  for(let i=0;i<13;i++){
   const b=tau*i/13
   vane([.217*Math.cos(b),x-.184,-.217*Math.sin(b)],r-.205,.156,.047,C.teal,rotate,b,-1)
  }
 }
 for(let j=0;j<3;j++){
  const x=-1.138+.996*j,r=.615+.142*j
  shell([x,2.58,-.64],r,.992,.059,C.blue,casing,X,.54,PI,'#284679')
  shell([x,2.58,-.64],r,.992,.059,'#2178e0',covers,X,PI+.54,PI)
  for(const u of [-.461,.453]){
   torus([x+u,2.58,-.64],r,.038,C.silver,casing,X,'metal')
   for(let i=0;i<16;i++){
    const b=tau*i/16
    drum([x+u,2.58+Math.sin(b)*r,-.64+Math.cos(b)*r],.039,.114,C.steel,casing,X,6,'metal')
   }
  }
 }
 // Rotor and stator of the generator, with a split ring casing.
 drum([0,3.264,0],.385,2.21,C.steel,spin,Y,40,'metal')
 for(let i=0;i<10;i++){
  const b=tau*i/10
  box([.381*Math.sin(b),3.264,.381*Math.cos(b)],[.182,2.051,.091],i%2?C.orange:C.copper,spin,[0,b,0])
 }
 for(const x of [2.171,4.351])rim([0,x,0],.483,.111,C.silver,spin,Y,14,.037)
 for(let i=0;i<20;i++){
  const b=tau*i/20
  const winding=(b>PI*1.2||b<.6)?statorCover:stator
  // Native Y maps to X and native X maps to -Y after the shaft rotation.
  const y=2.58-.588*Math.sin(b),z=-.64+.588*Math.cos(b)
  box([3.26,y,z],[1.988,.136,.18],C.ink,winding,[b,0,0])
  for(const f of [-1,1])rod([2.17,y+f*.044*Math.cos(b),z+f*.044*Math.sin(b)],
    [4.35,y+f*.044*Math.cos(b),z+f*.044*Math.sin(b)],.031,C.copper,winding,9,'metal')
  for(const x of [2.173,4.344])ball([x,y,z],[.102,.075,.079],C.orange,winding)
 }
 for(const x of [2.207,4.313])torus([x,2.58,-.64],.59,.057,C.orange,stator,X,'metal')
 shell([3.273,2.58,-.64],.774,2.008,.068,C.teal,stator,X,.64,PI)
 shell([3.273,2.58,-.64],.774,2.008,.068,C.teal,statorCover,X,PI+.64,PI)
 for(let i=0;i<10;i++){
  const b=PI*.25+i*.153
  rod([2.325,2.58-.78*Math.sin(b),-.64+.78*Math.cos(b)],[4.226,2.58-.78*Math.sin(b),-.64+.78*Math.cos(b)],.028,C.sky,stator)
 }
 for(const x of [2.299,4.249])torus([x,2.58,-.64],.779,.059,C.silver,stator,X,'metal')
 actions.push(t=>{spin.rotation.y=-1.64*t})
 // Two-sided handles remain clickable with the jacket open and closed.
 for(const xx of [-1,1]){
  const x=xx*1.083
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
  soft([f*1.223,-.56,0],[.296,.49,.75],C.steel,condenser)
  soft([f*1.223,-.802,0],[.46,.16,.961],C.silver,condenser)
  rim([f*1.654,0,0],.62,.091,C.silver,condenser,X,18,.033)
  drum([f*1.81,0,0],.54,.267,chill,condenser,X,40)
  drum([f*1.964,0,0],.382,.059,C.steel,condenser,X,36,'metal')
 }
 for(let iy=-2;iy<=2;iy++)for(let iz=-2;iz<=2;iz++){
  if(iy*iy+iz*iz>5)continue
  const y=.127*iy-.048,z=.146*iz
  const color=iz===2?C.lagoon:iz===1?C.teal:C.silver
  rod([-1.62,y,z],[1.62,y,z],.046,color,condenser,12)
  for(const f of [-1,1])drum([f*1.57,y,z],.058,.074,C.amber,condenser,X,8)
  if(iz===2)pulse(new T.LineCurve3(new T.Vector3(1.57,y,z),new T.Vector3(-1.57,y,z)),.049,C.aqua,5,coolFlow*2,condenser,iy*.012+.05)
 }
 for(let i=0;i<11;i++){
  const x=-1.39+i*.277
  const drop=group([x,0,.394],condenser)
  ball([0,0,0],[.026,.043,.026],C.sky,drop,'light')
  actions.push(t=>{drop.position.y=.263-.526*((.25*i+(.45+a.mass*.033)*t)%1)})
 }
 // A single condensate pump before the feed-water return.
 const pump=group([-2.59,.737,1.52]),wheel=group([0,0,.264],pump,[PI/2,0,0])
 const feed=o=>unit(o,'给水泵与回水管','水泵消耗部分轴功，把低压凝结水送回锅炉。蓝色回水管与外侧的冷却回路互不连通。')
 feed(pump)
 const feedwater=feed(group())
 soft([0,-.535,0],[.718,.314,.72],C.steel,pump)
 drum([0,0,0],.416,.334,C.blue,pump,Z)
 torus([0,0,.189],.392,.046,C.silver,pump,Z,'metal')
 drum([0,0,0],.087,.095,C.amber,wheel)
 for(let i=0;i<7;i++){
  const b=i*tau/7
  vane([.055*Math.cos(b),0,-.055*Math.sin(b)],.264,.149,.073,C.sky,wheel,b)
 }
 actions.push(t=>{wheel.rotation.y=2.08*t})
 route([[-.61,.472,1.484],[-.61,.266,1.484],[-2.59,.266,1.484],[-2.59,.561,1.484]],.084,water,feedwater,C.aqua,6,inletFlow,.132)
 route([[-2.79,.79,1.52],[-3.324,.79,1.52],[-4,.79,1.52],[-4,.755,.717]],.087,water,feedwater,C.aqua,4,inletFlow*1.29)
 // External dry cooler. The coil runs from the left water box back to the
 // cooler and returns to the right water box, never to the boiler.
 const warm=new T.Color(chill).lerp(new T.Color('#f39c3a'),Math.min(1,a.rise/28)).getHex()
 route([[-1.96,.9,1.52],[-2.094,.9,1.52],[-2.094,.9,2.462],[-2.094,.35,2.462],
  [4.77,.35,2.462],[4.77,.35,1.91]],.091,warm,coolingPath,C.aqua,15,coolFlow*.52)
 route([[3.41,.849,1.28],[2.834,.849,1.28],[2.834,.9,1.52],[1.995,.9,1.52]],.106,chill,coolingPath,C.aqua,5,coolFlow*1.57)
 for(const x of [-1.33,0,1.38,2.832,4.137]){
  box([x,.164,2.46],[.094,.324,.223],C.steel,coolingPath)
  torus([x,.35,2.461],.108,.024,C.navy,coolingPath,X)
 }
 soft([0,.143,0],[2.289,.217,1.897],C.steel,cooler)
 soft([0,.758,0],[2.05,1.073,1.689],C.teal,cooler)
 for(let i=0;i<20;i++){
  const x=-.945+i*.099
  box([x,.768,.866],[.028,.844,.057],C.sky,cooler)
  box([x,.768,-.866],[.028,.844,.057],C.sky,cooler)
 }
 soft([0,1.349,0],[2.157,.151,1.755],C.snow,cooler)
 const fan=group([0,1.573,0],cooler)
 drum([0,1.433,0],.769,.055,C.navy,cooler,Y,48)
 drum([0,0,0],.157,.135,C.amber,fan)
 for(let i=0;i<10;i++){
  const b=i*tau/10
  vane([.09*Math.cos(b),0,-.09*Math.sin(b)],.608,.416,.116,C.aqua,fan,b)
 }
 for(let i=1;i<=5;i++)torus([0,1.735,0],.15*i,i===5?.043:.011,C.steel,cooler)
 for(let i=0;i<4;i++){
  const x=.756*Math.cos(i*PI/4),z=.756*Math.sin(i*PI/4)
  rod([x,1.75,z],[-x,1.75,-z],.012,C.steel,cooler)
  for(const sign of [-1,1])rod([sign*x,1.43,sign*z],[sign*x,1.733,sign*z],.019,C.steel,cooler)
 }
 actions.push(t=>{fan.rotation.y=1.98*t})
 // Meters face the operator side and are functional shortcut targets.
 for(let i=0;i<2;i++){
  const x=3.62+i*1.234,z=2.205
  drum([x,1.067,z],.203,.097,C.navy,main,Z)
  drum([x,1.067,z+.055],.171,.021,C.snow,main,Z)
  const q=i===0?a.water/2400:a.rise/28,b=PI*(1.23-1.46*q)
  rod([x,1.067,z+.074],[x+.135*Math.cos(b),1.067+.135*Math.sin(b),z+.074],.018,i?C.red:C.blue,main)
  for(let j=0;j<9;j++){
   const u=PI*(1.23-1.46*j/8)
   drum([x+.142*Math.cos(u),1.067+.142*Math.sin(u),z+.073],.009,.018,C.steel,main,Z,6)
  }
 }
 bind([4.24,.612,2.189],[.54,.24,.112],C.amber,2,a.water===2000?1000:2000,main)
 for(let j=-1;j<=1;j++)box([4.24+j*.139,.616,2.251],[.064,.122,.021],C.navy,main)
 const marks=[
  k.label('受热盘管',[-4,4.42,.19],'#aa381d'),
  k.label('汽轮机',[-.27,3.45,-.6],'#1f52a1'),
  k.label('发电机',[3.57,3.39,-.61],'#006d72'),
  k.label('给水泵',[-2.56,.878,1.78],'#1147a7'),
  k.label('凝汽器',[.18,1.398,1.83],'#006667'),
  k.label('冷却器',[4.23,1.64,1.29],'#006667')
 ]
 return w.done(index=>{
  covers.visible=closed
  marks.forEach(({anchor},i)=>{anchor.visible=[[0,1,2,3,4,5],[0,3],[1,2],[3,4],[4,5]][index]?.includes(i)??false})
 })
}
