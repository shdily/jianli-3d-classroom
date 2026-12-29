import * as T from 'three'
import {makeKit} from '../primitives.js'
import {named,rad,workshop} from '../instrument-parts.js'

const volts=[0,1,2,3,4,6],fixed=[100,200,300,400,600]
const variable=[100,150,200,250,300,350,400,450,500,550,600]
const meters=[Infinity,100,200,500,1000]
const ohms=n=>n+' Ω'
const slots=[
 {name:'直流电源',options:volts.map(u=>u?u+' V':'断电')},
 ...['左上 R₁','左下 R₂','右上 R₃'].map(name=>({name,options:fixed.map(ohms)})),
 {name:'右下 Rₓ',options:variable.map(ohms)},
 {name:'检流计内阻',options:meters.map(r=>Number.isFinite(r)?ohms(r):'断开')}
]
const parallel=(a,b)=>a*b/(a+b)
// Keep exact half steps symmetric even when the parallel-resistance
// calculation puts a value a few ulps below the decimal midpoint.
const round=n=>Math.sign(n)*Math.round(Math.abs(n)*1000+1e-9)/1000
const fmt=(n,unit)=>round(n)+' '+unit

// Open-circuit voltage, Thevenin resistance, then restore the meter load.
// https://www.physics.wisc.edu/courses/home/spring2026/623/sn/Introduction%20To%20Modern%20Electronics%20by%20Julien%20C%20Sprott-2.pdf#page=44
export function measure([s,a,b,c,x,g]){
 const U=volts[s],R1=fixed[a],R2=fixed[b],R3=fixed[c],Rx=variable[x],Rg=meters[g]
 const left=parallel(R1,R2),right=parallel(R3,Rx),closed=!!g
 const Voc=U?U*(R2*R3-R1*Rx)/((R1+R2)*(R3+Rx)):0
 // The positive supply lead is physically open in the off position.
 const Rth=U?left+right:parallel(R1+R3,R2+Rx)
 const current=closed?Voc/(Rth+Rg):0
 const Va=U*R2/(R1+R2)-current*left,Vb=U*Rx/(R3+Rx)+current*right
 const balanced=!!U&&closed&&R2*R3===R1*Rx
 return {U,R1,R2,R3,Rx,Rg,closed,Va,Vb,Voc,Rth,Ig:1000*current,balanced,duration:current?5:0}
}

function solve(values){
 const {U,R1,R2,R3,closed,Va,Vb,Voc,Rth,Ig,balanced}=measure(values)
 const readings=[['A 点电势',fmt(Va,'V')],['B 点电势',fmt(Vb,'V')],['开路电压',fmt(Voc,'V')],['检流电流',fmt(Ig,'mA')]]
 const result=(headline,detail)=>({readings,headline,detail})
 if(!U)return result('电源已断开','电桥没有激励，各点相对负端的电势都为零。先接通电源，再判断桥臂比例。')
 if(!closed)return result('检流支路已断开','两侧各自分压，A、B 间的开路电压为 '+fmt(Voc,'V')+'。检流计未接入，不能用指针零位判断平衡。')
 const target=R2*R3/R1
 if(balanced)return result('电桥平衡','A、B 等电势，检流电流为零。此时 Rₓ = R₂R₃/R₁ = '+ohms(target)+'，两侧桥臂中仍有电流。')
 const sense=Ig>0?'A → B，指针右偏':'B → A，指针左偏'
 const adjust=variable.includes(target)?'将 Rₓ 调到 '+ohms(target)+' 可平衡。':
  '平衡需要 Rₓ 约为 '+fmt(target,'Ω')+'，当前档位无法精确调到。'
 return result(sense,'接入检流计后，A、B 间的实际电压为 '+fmt(Va-Vb,'V')+'。电桥的等效内阻为 '+fmt(Rth,'Ω')+'。'+adjust)
}

export const lab={
 title:'惠斯通电桥',
 intro:'点击桥臂换电阻，拖动橙色手柄调 Rₓ。检流计正端接 A，电流从 A 流向 B 时指针右偏。接通电源和检流计，试着让指针停在中央零位。',
 rule:'电源上正下负。左支路 R₁、R₂ 的中点是 A，右支路 R₃、Rₓ 的中点是 B。断开检流计时，开路电压 U₀ = U[R₂/(R₁ + R₂) − Rₓ/(R₃ + Rₓ)]。通电时，从 A、B 看进去的等效内阻 Rₜ = (R₁ ∥ R₂) + (R₃ ∥ Rₓ)，∥ 表示并联。接入内阻为 Rg 的检流计后，Ig = U₀/(Rₜ + Rg)。平衡条件为 R₁Rₓ = R₂R₃。',
 limit:'理想直流电源，负端为零电势。电阻取标称值，忽略导线电阻。A、B 点电势按实际接法计算，开路电压按移去检流计计算。下方给出稳态读数，最多保留三位小数。表盘每小格 1 mA，动画只演示指针从零位摆动至稳定的过程，进度不代表实际响应时间。',
 source:['OpenStax《College Physics 2e》第 21.5 节，零示法与惠斯通电桥','https://openstax.org/books/college-physics-2e/pages/21-5-null-measurements'],
 slots,presets:[
  {name:'指针右偏',values:[5,1,3,1,0,1]},
  {name:'平衡电桥',values:[5,1,3,1,6,1]},
  {name:'指针左偏',values:[5,3,1,1,6,1]},
  {name:'断开检流计',values:[5,1,3,1,0,0]},
  {name:'切断电源',values:[0,1,3,1,0,1]}
 ],solve,create
}

// A, B and the two detector terminals share one horizontal centreline.
const back=-.39,z=.04,axis=.405,span=1.773
const supply=-3.532,A=-2.034,B=3.546,center=(A+B)/2
const top=axis+span,bottom=axis-span
const control=(o,slot,value)=>{
 o.userData.slot=slot
 if(value!==undefined)o.userData.value=value
 return o
}

// A setting change builds a fresh bridge. Within a build the terminals,
// keys, graduations and resistor bands stay fixed in the panel frame.
function batchPanel(root){
 const groups=new Map()
 root.updateMatrixWorld(true)
 function collect(o){
  if(o.userData.slide||o.name==='检流指针'||o.name==='调零滑轨')return
  if(o.isGroup){o.children.forEach(collect);return}
  if(!o.isMesh||o.material.transparent||o.material.map||o.matrixWorld.determinant()<0)return
  const g=o.geometry,p=g.parameters,size=new T.Vector3(1,1,1)
  let kind=g.uuid
  if(g.type==='CylinderGeometry'&&p.radiusTop===p.radiusBottom){
   kind='cyl'+p.radialSegments
   size.set(p.radiusTop,p.height,p.radiusTop)
  }else if(g.type==='BoxGeometry'&&g.index){
   kind='box'
   size.set(p.width,p.height,p.depth)
  }
  const key=o.material.uuid+kind
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push({o,size})
 }
 collect(root)
 for(const rows of groups.values()){
  if(rows.length<2)continue
  const {o:first,size:base}=rows[0]
  const batch=new T.InstancedMesh(first.geometry,first.material,rows.length)
  const matrix=new T.Matrix4(),scale=new T.Vector3()
  rows.forEach(({o,size},i)=>{
   batch.setMatrixAt(i,matrix.copy(o.matrixWorld).scale(scale.copy(size).divide(base)))
   o.layers.set(1);o.userData.batchSource=true
  })
  // Workshop picking includes layer 1. For a layer-0-only ray preserve
  // exactly the same owning key, switch or resistor and its option value.
  batch.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const {o} of rows)o.raycast(ray,hits)
  }
  root.add(named(batch,'面板固定件'))
 }
}

function controls(p,paint,values){
 const {group,box,soft,text,cyl,marine,steel,ink,pack}=p
 const {navy,gold,white,orange}=paint
 const panel=(slot,x,y,w,h)=>{
  const g=control(named(group([x,y,back]),slots[slot].name),slot)
  soft([w,h,.315],navy,[0,0,.1575],g,.067)
  soft([w-.064,h-.064,.085],marine,[0,0,.3575],g,.041)
  return g
 }
 const power=panel(0,supply,axis,1.295,2.757)
 soft([1.089,.739,.06],ink,[0,.847,.43],power,.028)
 text('电源',.694,.206,[0,1.032,.466],power,'#a5d6e1')
 text(slots[0].options[values[0]],.886,.372,[0,.739,.467],power,values[0]?'#84ffe3':'#bed8e7')
 for(const [slot,g] of [[0,power],[5,panel(5,-2.685,-1.959,2.958,.805)]]){
  if(slot===5){
   soft([2.72,.298,.037],ink,[0,.157,.4185],g,.017)
   text('检流计   '+slots[slot].options[values[slot]],2.368,.244,[0,.157,.441],g,'#c2f9ff')
  }
  for(const [i,v] of (slot?meters:volts).entries()){
   const x=slot?.536*(i-2):.548*(i%2-.5),y=slot?-.161:.163-.54*Math.floor(i/2)
   const key=control(named(group([x,y,.4],g),slot?'内阻键'+i:'电源键'+i),slot,i)
   const selected=i===values[slot],h=slot?.304:.454
   soft([.49,h,.081],selected?gold:steel,[0,0,.0405],key,.037)
   soft([.447,h-.046,.065],selected?orange:ink,[0,0,.1135],key,.031)
   const label=slot?i?String(v):'断':i?String(v):'关'
   text(label,.398,slot?.208:.29,[0,0,.15],key,selected?'#182b41':'#e5f5f9')
  }
  pack(g)
 }
 const lift=.28,gripZ=.66
 const track=control(named(group([1.51,-1.959,back]),'调零滑轨'),4)
 soft([5.36,.805,.3+lift],navy,[0,0,(.3+lift)/2],track,.055)
 const g=group([0,0,lift],track)
 soft([5.268,.72,.087],ink,[0,0,.3435],g,.04)
 text('Rₓ',.768,.255,[-2.05,.146,.392],g,'#ffce70')
 text(slots[4].options[values[4]],.986,.285,[-2.05,-.136,.392],g)
 named(box([4,.088,.072],steel,[.553,.123,.423],g),'轨道')
 // The narrow raised key runs between the two lips of the carriage.
 const rise=.043
 box([4,.048,rise],steel,[.553,.123,.459+rise/2],g)
 // The bearing foot ends on the flat panel before the corner radius.
 // The upper shoulder flares out to support the full screw head.
 const stopProfile=new T.Shape([[0,.387],[.04,.387],[.04,.417],[.076,.453],
  [.076,.508],[.068,.516],[0,.516]].map(pt=>new T.Vector2(...pt)))
 const stopGeometry=new T.ExtrudeGeometry(stopProfile,{depth:.19,bevelEnabled:false})
  .translate(0,0,-.095).rotateX(Math.PI/2)
 for(const s of [-1,1]){
  p.mesh(stopGeometry,marine,[.553+s*2,.123,0],g).scale.x=s
  cyl('z',.024,.01,steel,[.553+s*2.038,.123,.521],g,.024,6)
 }
 const stops=variable.map((r,i)=>{
  const x=.553+.361*(i-5),tick=control(named(group([x,-.042,.387],g),'阻值刻线'+i),4,i)
  const h=i%2?.073:.118
  box([.029,h,.018],i===values[4]?gold:white,[0,-h/2,.009],tick)
  if(!(i%2)){
   const label=text(String(r),.433,.209,[x,-.237,.396],g)
   if(label)control(label,4,i)
  }
  return new T.Vector3(x+track.position.x,.123+track.position.y,gripZ)
 })
 const handle=control(named(group(stops[values[4]]),'调零手柄'),4)
 handle.userData.slide=true
 const neck=gripZ-.157-(back+lift+.459+rise)
 box([.17,.088,neck],marine,[0,0,-.157-neck/2],handle)
 for(const s of [-1,1])box([.17,.016,rise],marine,[0,s*.036,-.157-neck-rise/2],handle)
 box([.186,.184,.048],steel,[0,0,-.133],handle)
 soft([.29,.349,.218],orange,[0,0,0],handle,.052)
 for(const x of [-.067,0,.067])box([.021,.173,.013],white,[x,0,.1155],handle)
 pack(handle);pack(track)
 return stops
}

function bridge(p,paint,values,data){
 const {group,box,soft,cyl,text,pack,steel,marine,ink,gold,brass,chrome,mat}=p
 const {navy}=paint
 const deck=group(),red=mat('#fe5e45'),blue=mat('#348fda'),green=mat('#20ad9d')
 named(soft([8.612,4.967,.352],navy,[0,0,back-.276],deck,.116),'底座')
 soft([8.546,4.901,.058],steel,[0,0,back-.071],deck,.028)
 named(soft([8.475,4.83,.042],ink,[0,0,back-.021],deck,.021),'接线板')
 for(const x of [-3.616,3.616])soft([.845,.135,1.395],p.rubber,[x,-2.551,-.156],deck,.047)
 // The instrument back is centred on the spindle. Retaining heads match
 // the four corners of the front scale instead of the case midpoint.
 cyl('z',.727,.067,marine,[center,axis-.424,back-.4855],deck)
 cyl('z',.628,.024,navy,[center,axis-.424,back-.531],deck)
 for(const s of [-1,1])for(const t of [-1,1]){
  const x=center+1.425*s,y=axis+1.183*t
  cyl('z',.081,.021,steel,[x,y,back-.4625],deck,.081,18)
  cyl('z',.042,.012,p.rubber,[x,y,back-.479],deck,.042,6)
 }
 pack(deck)
 const wires=group(),edge=.109,node=.159,wireZ=z+.034
 // Lugs have flat faces. Each conductor stops at a lug or a socket,
 // including the branches that terminate at a T rather than a corner.
 function lead(name,x1,x2,y,m){
  return named(cyl('x',.046,x2-x1,m,[(x1+x2)/2,y,wireZ],wires,.046,18),name)
 }
 function post(name,x,y,w,slot){
  const g=named(group([x,y,z],wires),name)
  if(slot!==undefined)control(g,slot)
  const depth=z-back-.091
  cyl('z',w*.85,depth,navy,[0,0,-.091-depth/2],g,w*.85,24)
  named(box([w*2,w*2,.182],brass,[0,0,0],g),'接线块')
  if(w===node){
   cyl('z',.17,.044,gold,[0,0,.113],g)
   cyl('z',.142,.059,marine,[0,0,.1645],g)
   text(name,.224,.248,[0,0,.198],g)
  }else{
   cyl('z',.092,.022,steel,[0,0,.102],g)
   cyl('z',.063,.016,ink,[0,0,.121],g,.063,6)
  }
  return g
 }
 function knife(slot,name,x1,x2,y,closed,angle){
  const w=.085
  for(const [i,x] of [x1,x2].entries()){
   const stand=control(named(group([x,y,z]),name+'座'+i),slot)
   cyl('z',.079,z-back-.084,navy,[0,0,(back-z-.084)/2],stand)
   named(box([2*w,2*w,.168],brass,[0,0,0],stand),'接线块')
   named(cyl('z',.084,.029,steel,[0,0,.0985],stand),'触点')
   if(i)box([.04,.008,.056],gold,[0,-Math.sign(angle)*.076,.141],stand)
  }
  const arm=control(named(group([x1,y,z+.148]),name),slot,closed?0:undefined)
  const d=x2-x1
  arm.rotation.z=closed?0:angle*rad
  // Both feet fit the blade's flat face before the edge rolls away.
  named(soft([d+.14,.14,.07],gold,[d/2,0,0],arm,.024),'刀片')
  cyl('z',.044,.023,chrome,[0,0,.0465],arm,.059)
  cyl('z',.028,.008,ink,[0,0,.062],arm,.028,6)
  named(cyl('z',.044,.07,slot?green:red,[d,0,.07],arm,.077),'手钮')
 }
 const leftContact=-3.07,rightContact=-2.509
 const meterL=center-1.628,meterR=center+1.628
 for(const side of [1,-1]){
  const y=axis+side*span,m=side>0?red:blue,prefix=side>0?'正':'负'
  post(prefix+'端',supply,y,edge,0)
  post(prefix+'左',A,y,edge)
  post(prefix+'右',B,y,edge)
  // Meet the panel edge and the short lead on opposite faces. Lift the
  // conductor into the same plane as the bus so it clears the raised sign.
  const socketHalf=.093,socketY=1.3785+socketHalf
  const socket=control(named(group([supply,axis+side*socketY,z],wires),prefix+'极'),0)
  cyl('z',.087,.0945,marine,[0,0,-.38275],socket,.087,24)
  named(box([.224,2*socketHalf,.418],m,[0,0,-.1265],socket),'插座')
  cyl('z',.09,.03,m,[0,0,.0975],socket)
  box([.136,.027,.009],paint.white,[0,0,.117],socket)
  if(side>0)box([.027,.136,.009],paint.white,[0,0,.126],socket)
  const start=socketY+socketHalf,end=span-edge
  named(cyl('y',.044,end-start,m,[supply,axis+side*(start+end)/2,wireZ],wires),prefix+'短线')
  lead(prefix+'母线',A+edge,B-edge,y,m)
  if(side>0){
   lead('正引线',supply+edge,leftContact-.085,y,m)
   knife(0,'电源开关',leftContact,rightContact,y,!!data.U,-33)
   lead('正接线',rightContact+.085,A-edge,y,m)
  }else lead('负引线',supply+edge,A-edge,y,m)
 }
 post('A',A,axis,node)
 post('B',B,axis,node)
 const pivot=2.66,contact=3.092
 lead('检流正线',A+node,meterL,axis,green)
 lead('检流负线',meterR,pivot-.085,axis,green)
 knife(5,'检流开关',pivot,contact,axis,data.closed,34)
 lead('检流回线',contact+.085,B-node,axis,green)
 pack(wires)

 const ceramic=mat('#f4e6c8',1,.07,.42)
 const bands=['#1d1f22','#8b432b','#dd2922','#fc8121','#efc824','#149150','#1856c1'].map(c=>mat(c))
 // Four-band code for the selected resistance: first digit, second
 // digit, ×10 and a gold tolerance band. Each band replaces a section
 // of ceramic rather than intersecting or floating above the barrel.
 for(let i=1;i<=4;i++){
  const side=i%2?1:-1,dir=i<=2?1:-1,R=[data.R1,data.R2,data.R3,data.Rx][i-1]
  const g=control(named(group([dir>0?A:B,axis+side*span/2,z]),slots[i].name),i)
  const shaft=(lo,hi,r,m,r2=r)=>cyl('y',r,hi-lo,m,[0,(lo+hi)/2,0],g,r2,r<.05?16:32)
  const below=span/2-(side>0?node:edge),above=span/2-(side>0?edge:node)
  named(shaft(-below,-.48,.042,steel),'下引脚')
  named(shaft(.48,above,.042,steel),'上引脚')
  named(shaft(-.48,-.406,.17,steel),'下端帽')
  shaft(-.406,-.354,.193,ceramic)
  shaft(-.354,-.303,.193,ceramic,.155)
  const digits=[Math.floor(R/100),R/10%10,1]
  let from=-.303
  for(const [j,y] of [-.224,-.035,.086,.207].entries()){
   shaft(from,y-.033,.155,ceramic)
   named(shaft(y-.033,y+.033,.155,j?bands[digits[3-j]]:gold),'色环'+j)
   from=y+.033
  }
  shaft(from,.303,.155,ceramic)
  shaft(.303,.354,.155,ceramic,.193)
  shaft(.354,.406,.193,ceramic)
  named(shaft(.406,.48,.17,steel),'上端帽')
  const label=named(group([dir*.673,0,back-z],g),'标牌')
  soft([.776,.77,.157],marine,[0,0,.0785],label,.051)
  soft([.73,.72,.051],ink,[0,0,.1825],label,.025)
  text(['','R₁','R₂','R₃','Rₓ'][i],.563,.287,[0,.149,.214],label,i===4?'#ffcd67':'#97f8e0')
  text(slots[i].options[values[i]],.672,.231,[0,-.146,.214],label)
  pack(g)
 }
}

function galvanometer(p,paint,data){
 const {group,box,soft,cyl,shape,text,face,basic,mat,ink,marine,steel,chrome,gold,pack}=p
 const {navy}=paint
 const meter=control(named(group([center,axis,0]),slots[5].name),5)
 const paper=mat('#fff7dc',1,.01,.6),blue=basic('#255e87'),red=basic('#d94424')
 // The lead rims reach z=.120, just behind the front roll at z=.126.
 named(soft([3.256,2.795,.58],navy,[0,0,back+.29],meter,.064),'检流计壳')
 soft([3.145,2.682,.077],gold,[0,0,.2285],meter,.036)
 named(soft([3.07,2.601,.065],paper,[0,0,.2995],meter,.032),'表盘')
 for(const side of [-1,1]){
  for(const dir of [-1,1]){
   const x=1.425*side,y=1.183*dir
   cyl('z',.055,.013,steel,[x,y,.3385],meter)
   box([.072,.011,.004],navy,[x,y,.347],meter).rotation.z=.79
  }
  // G+ is wired to A. Deflection increases clockwise toward positive
  // current, independent of the physical position of that terminal.
  const x=1.371*side
  cyl('z',.104,.014,side<0?red:blue,[x,0,.339],meter)
  box([.131,.027,.007],paint.white,[x,0,.3495],meter)
  if(side<0)box([.027,.131,.007],paint.white,[x,0,.3565],meter)
 }
 const pivot=-.424,position=(r,angle,z)=>[r*Math.sin(angle),pivot+r*Math.cos(angle),z]
 for(let i=-20;i<=20;i++){
  const a=3*i*rad,major=i%5===0,h=i===0?.18:major?.137:.077
  const tick=named(box([major?.028:.016,h,.011],i===0?red:major?ink:blue,position(1.286-h/2,a,.3375),meter),'检流刻度'+i)
  tick.rotation.z=-a
  if(major)text(i>0?'+'+i:String(i),.369,.212,position(1.466,a,.341),meter,i?'#12334c':'#cc341c')
 }
 text('mA',.665,.226,[0,.382,.344],meter,'#304f61')
 text('B → A',.825,.195,[-.951,-.367,.341],meter,'#1e6178')
 text('A → B',.825,.195,[.951,-.367,.341],meter,'#1e6178')
 named(cyl('z',.178,.028,steel,[0,pivot,.346],meter),'轴座')
 named(cyl('z',.052,.107,chrome,[0,pivot,.4135],meter),'心轴')
 // The shoulders retain the pointer axially while leaving it free to turn.
 const collar=new T.LatheGeometry([[.052,0],[.076,0],[.076,.027],[.07,.032],[.052,.032],[.052,0]]
  .map(p=>new T.Vector2(...p)),24)
 for(const s of [-1,1])p.mesh(collar,steel,[0,pivot,s<0?.467:.36],meter).rotation.x=s*Math.PI/2
 named(cyl('z',.142,.039,navy,[0,pivot,.4865],meter),'轴帽')
 cyl('z',.085,.028,gold,[0,pivot,.52],meter)
 box([.103,.017,.005],ink,[0,pivot,.5365],meter).rotation.z=.7
 const pointer=named(group([0,pivot,.41],meter),'检流指针')
 const profile=new T.Shape([[0,1.264],[.036,1.12],[.019,1.11],[.03,.161],[.092,.09],[.092,-.085],[.056,-.124],
  [.071,-.232],[-.071,-.232],[-.056,-.124],[-.092,-.085],[-.092,.09],[-.03,.161],[-.019,1.11],[-.036,1.12]]
  .map(pt=>new T.Vector2(...pt)))
 const bore=new T.Path()
 bore.absarc(0,0,.055,0,2*Math.PI)
 profile.holes.push(bore)
 named(shape(profile,.031,red,[0,0,0],pointer,0),'指针本体')
 cyl('z',.043,.012,gold,[0,-.176,-.0215],pointer,.043,24)
 soft([2.593,.492,.078],marine,[0,-.939,.371],meter,.035)
 soft([2.525,.424,.044],ink,[0,-.939,.432],meter,.021)
 const status=!data.U?'断电':!data.closed?'断开':data.balanced?'平衡':'示值'
 const tone=!data.U||!data.closed?'#b4cedf':data.balanced?'#97ffe0':'#ffdb7c'
 text(status,.604,.246,[-.899,-.938,.459],meter,tone)
 text('mA',.471,.236,[.926,-.938,.459],meter)
 const screen=face(1.204,.348,()=>{},[.059,-.938,.459],meter,0,0,0,276)
 pack(meter)
 // A normalized underdamped step response drives only the indication.
 // It does not change the steady DC solution or its polarity.
 const response=u=>1-Math.exp(-7.6*u)*(Math.cos(12*u)+(7.6/12)*Math.sin(12*u))
 let previous
 return u=>{
  const current=data.Ig*(response(u)/response(1))
  pointer.rotation.z=-3*rad*current
  if(!screen)return
  const value=round(current)
  const label=(value>0?'+':'')+value.toFixed(3)
  if(label===previous)return
  previous=label
  const map=screen.material.map,{width:w,height:h}=map.image,c=map.image.getContext('2d')
  c.clearRect(0,0,w,h)
  c.fillStyle='#93ffdc';c.font='bold '+Math.floor(h*.9)+'px monospace'
  c.textAlign='center';c.textBaseline='middle';c.fillText(label,w/2,h*.54,w*.98)
  map.needsUpdate=true
 }
}

function create(values){
 const k=makeKit(),{root}=k,p=workshop(k),data=measure(values)
 const paint={
  navy:p.mat('#193552',1,.37,.28),white:p.basic('#fffdf2'),gold:p.basic('#ffdc74'),
  orange:p.mat('#ff9626',1,.19,.23)
 }
 const stops=controls(p,paint,values)
 bridge(p,paint,values,data)
 const move=galvanometer(p,paint,data),{duration}=data
 batchPanel(root)
 const update=t=>move(duration?T.MathUtils.clamp(t/duration,0,1):0)
 update(0)
 return {root,duration,stops,update}
}
