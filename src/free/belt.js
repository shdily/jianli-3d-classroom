import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {makeKit} from '../primitives.js'
import {workshop,named,tau} from '../instrument-parts.js'

const diameters=[8,12,16,20],speeds=[0,10,15,20,30],gaps=[24,30,36]
const cmLabel=n=>n+' cm',rpmLabel=n=>n+' 转/分'
const slots=[
 {name:'主动轮直径',options:diameters.map(cmLabel)},
 {name:'从动轮直径',options:diameters.map(cmLabel)},
 {name:'主轴转速',options:speeds.map(n=>n?rpmLabel(n):'停机')},
 {name:'主轴转向',options:['顺时针','逆时针']},
 {name:'轴心间距',options:gaps.map(cmLabel)},
 {name:'连接方式',options:['卸下皮带','装上开口带']}
]
const round=n=>Math.round(n*100)/100
// Distances follow the pitch line in centimetres. The normal at either
// upper contact has x component (leftRadius - rightRadius) / gap.
function measure([a,b,s,d,c,installed]){
 const left=diameters[a]/2,right=diameters[b]/2,gap=gaps[c],rpm=speeds[s]
 const angle=Math.acos((left-right)/gap),span=gap*Math.sin(angle)
 const rightArc=2*angle*right,leftArc=(tau-2*angle)*left
 const length=2*span+rightArc+leftArc
 const sign=d?-1:1,output=installed?rpm*left/right:0,speed=installed?tau*left*rpm/60:0
 return {left,right,gap,angle,span,rightArc,leftArc,length,rpm,sign,output,speed,installed}
}
function solve(values){
 const {left,right,angle,length,rpm,sign,output,speed,installed}=measure(values)
 const readings=[
  ['从轮转速',rpmLabel(round(output))],
  ['皮带速度',installed?round(speed)+' cm/s':'—'],
  ['皮带全长',installed?cmLabel(round(length)):'—'],
  ['色标绕行一周',speed?round(length/speed)+' s':'—']
 ]
 const direction=sign>0?'顺时针':'逆时针'
 if(!installed)return {readings,headline:rpm?'只有主动轮'+direction+'转动':'等待安装皮带',
  detail:'两轴之间没有连接。从动轮起初静止，主轴转动时也带不动它。选择「装上开口带」可连接两轮。'}
 const action=left===right?'等速':left>right?'增速':'减速'
 const headline=rpm?'两轮都沿'+direction+'转动 · '+action:'已装带，主轴停转'
 const wrap=angle*360/Math.PI
 const detail='主轮每转一圈，带走 '+cmLabel(round(tau*left))+' 皮带，从轮转 '+round(left/right)+' 圈。皮带贴着主轮的圆弧占 '+round(360-wrap)+'°，贴着从轮的占 '+round(wrap)+'°。'+(rpm?'上段色标向'+(sign>0?'右':'左')+'走。':'调高主轴转速即可观察色标。')
 return {readings,headline,detail}
}

export const lab={
 title:'皮带传动',
 intro:'从正面看，左边橙色轮由主轴驱动，右边青色轮由皮带带动。用两根白辐条数圈，再追踪带上唯一的黄色宽标。它回到起点时，轮子转了几圈？',
 rule:'一圈的路程等于 π 乘轮径。皮带不打滑时，两轮边缘每秒走过同样长的路。于是主轮直径乘主轮转速，等于从轮直径乘从轮转速。开口带上下两段不交叉，两轮同向转动。',
 limit:'直径按皮带中线计算。更换轮径或轴距时自动配一条合适长度的带。带绷紧且不伸长，忽略打滑和起停过程。卸带后从轮从静止开始。转向以正面为准，面板显示速率的大小，读数最多保留两位小数。',
 source:['华盛顿大学 Math 120 第 16 章复习，例 1 皮带与驱动轮','https://sites.math.washington.edu/~aloveles/Math120Materials/ch16review.pdf#page=1'],
 slots,presets:[
  {name:'小轮带大轮',values:[1,3,3,0,1,1]},
  {name:'大轮带小轮',values:[3,0,2,0,2,1]},
  {name:'等径反转',values:[2,2,1,1,0,1]},
  {name:'卸带空转',values:[1,2,2,0,1,0]},
  {name:'空台',values:[0,0,0,0,0,0]}
 ],
 solve,create
}

const cm=.13,axisY=.10,axisZ=.24,deck=-1.50,halfThick=.045,halfWidth=.14
const arcSteps=112
const postZ=-.475,postDepth=.381,postFront=postZ+postDepth/2,postBack=postZ-postDepth/2
const shaftR=.09,bushR=.15,bore=.091,shaftBack=-.8615,shaftFront=.4755

// Cut the journal through the actual moving pedestal. Use the same
// polygon on the bore and the bronze liner, including the rear face.
function pedestal(){
 const edge=[],hole=[]
 for(let i=0;i<4;i++)for(let j=0;j<=4;j++){
  const a=(i+j/4)*tau/4
  edge.push(new T.Vector2(((i===0||i===3) ? .289 : -.289)+.052*Math.cos(a),
   (i<2?1.578:-1.168)+.052*Math.sin(a)))
 }
 for(let j=0;j<48;j++){
  const a=tau*j/48
  hole.push(new T.Vector2(bushR*Math.sin(a),axisY-bushR*Math.cos(a)))
 }
 const outline=new T.Shape(edge)
 outline.holes.push(new T.Path(hole))
 const g=new T.ExtrudeGeometry(outline,{depth:postDepth,bevelEnabled:false})
 return g.translate(0,0,-postDepth/2)
}
// A closed rectangular strip. Use analytic arc lengths for UVs so the
// colour bands cross every join at the same speed, even on unequal wheels.
function makeBelt({left,right,angle,span,gap,length,rightArc}){
 const positions=[],normals=[],uv=[],indices=[]
 function section(x,r,theta,journey){
  const nx=Math.cos(theta),ny=Math.sin(theta)
  const corners=[[halfThick,halfWidth],[halfThick,-halfWidth],[-halfThick,-halfWidth],[-halfThick,halfWidth]]
  const outward=[[nx,ny,0],[0,0,-1],[-nx,-ny,0],[0,0,1]]
  for(let i=0;i<4;i++){
   const j=positions.length/3
   for(let side=0;side<=1;side++){
    const [offset,z]=corners[(i+side)%4]
    positions.push(x*cm+(r*cm+offset)*nx,(r*cm+offset)*ny,z)
    normals.push(...outward[i])
    uv.push(journey/length,side)
   }
   if(j>=8)indices.push(j-8,j,j+1,j-8,j+1,j-7)
  }
 }
 section(-gap/2,left,angle,0)
 for(let i=0;i<=arcSteps;i++){
  const u=i/arcSteps
  section(gap/2,right,angle*(1-2*u),span+rightArc*u)
 }
 for(let i=0;i<=arcSteps;i++){
  const u=i/arcSteps
  section(-gap/2,left,-angle-(tau-2*angle)*u,2*span+rightArc+(length-2*span-rightArc)*u)
 }
 const geometry=new T.BufferGeometry()
 for(const [attribute,data,size] of [['position',positions,3],['normal',normals,3],['uv',uv,2]]){
  geometry.setAttribute(attribute,new T.Float32BufferAttribute(data,size))
 }
 geometry.setIndex(indices)
 return geometry
}
function beltPaint(){
 const width=2048,strip=new Uint8Array(width*4)
 for(let i=0;i<width;i++){
  const d=Math.min(i,width-i)
  const paint=d<19?[255,198,40]:d<23?[255,248,204]:d<30?[12,26,37]:
   Math.abs(d%128-64)<5?[161,233,240]:d%8<2?[32,53,69]:[24,40,57]
  strip.set([...paint,255],4*i)
 }
 const map=new T.DataTexture(strip,width,1)
 map.colorSpace=T.SRGBColorSpace
 map.wrapS=T.RepeatWrapping
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}
// The running surface is axisymmetric. Sample the contact arc in the
// belt's frame, including both tangent endpoints. The spoke assembly and
// retaining shoulders turn below it. The uncovered arc needs fewer facets.
function tread(radius,core,edge,start,wrap){
 const freeSteps=64,free=tau-wrap
 const bore=core/Math.cos(Math.max(free/freeSteps,wrap/arcSteps)/2)
 const section=[[bore,-edge],[radius,-edge],[radius,edge],[bore,edge],[bore,-edge]].map(p=>new T.Vector2(...p))
 const arcs=[new T.LatheGeometry(section,arcSteps,start,wrap),
  new T.LatheGeometry(section,freeSteps,start+wrap,free)]
 const shape=mergeGeometries(arcs).rotateX(Math.PI/2)
 for(const arc of arcs)arc.dispose()
 return shape
}
function create(values){
 const m=measure(values),{left,right,gap,rpm,output,installed,speed,length,angle,sign}=m
 const k=makeKit(),{root}=k
 const {group,mesh,box,soft,mat,basic,chrome,steel,gold,rubber,white,marine,cyl,sleeve,shape,bolt,text,pack}=workshop(k)
 const tag=(o,i)=>{o.userData.slot=i;return o}
 const navy=mat('#14334e',1,.43,.31),orange=mat('#fc772c',1,.33,.33),teal=mat('#0ca492',1,.34,.29)
 const dark=mat('#0d2032'),ice=basic('#93d5e2'),amber=basic('#ffad55'),aqua=basic('#5ff7db')
 const frame=group()
 named(soft([7.84,.52,1.93],navy,[0,deck-.32,0],frame,.08),'底座')
 soft([7.74,.06,1.86],marine,[0,deck-.03,0],frame,.03)
 for(const s of [-1,1])for(const t of [-1,1])cyl('y',.17,.097,rubber,[3.54*s,deck-.6285,t*.667],frame)
 // Both bearing pedestals travel on the same track. The front scale
 // reads centimetres from its centre, so the pointer separation is C.
 soft([6.46,.114,.69],steel,[0,deck+.057,-.475],frame,.021)
 const rule=tag(group([0,deck+.116,.61]),4)
 named(soft([5.98,.232,.096],navy,[0,0,0],rule,.025),'轴距尺')
 for(let i=-20;i<=20;i++){
  const major=i%3===0
  // Share a baseline, leaving a separate upper lane for both pointers.
  const h=major?.102:.056
  box([major?.024:.013,h,.009],major?white:ice,[i*cm,-.09+h/2,.0525],rule)
 }
 for(const s of [-1,1])text('cm',.254,.151,[s*2.82,0,.054],rule)
 pack(rule)
 named(soft([7.35,.62,.35],navy,[0,1.94,-.475],frame,.064),'仪表横梁')
 for(const s of [-1,1])bolt([s*3.50,1.94,-.294],frame,.061)
 pack(frame)
 const signal=tag(group([0,1.94,-.30]),3)
 soft([.964,.391,.041],dark,[0,0,.0205],signal,.02)
 if(speed){
  const symbol=named(group([0,0,.041],signal),'上带方向')
  symbol.rotation.z=sign>0?0:Math.PI
  box([.46,.065,.02],aqua,[-.085,0,.01],symbol)
  const head=new T.Shape([new T.Vector2(.145,.14),new T.Vector2(.38,0),new T.Vector2(.145,-.14)])
  shape(head,.02,aqua,[0,0,.01],symbol,0)
 }else text(installed?'停机':'离带',.746,.26,[0,0,.046],signal)
 const captions=['主 '+cmLabel(left*2),'从 '+cmLabel(right*2),rpmLabel(rpm),slots[3].options[values[3]],'距 '+cmLabel(gap),installed?'已装带':'未装带']
 const keyBase=new RoundedBoxGeometry(1.196,.423,.053,1,.026)
 const keyFace=new RoundedBoxGeometry(1.146,.371,.023,1,.011)
 for(const [i,label] of captions.entries()){
  const plate=tag(named(group([(i-2.5)*1.266,deck-.314,.965]),slots[i].name),i)
  mesh(keyBase,marine,[0,0,.0265],plate)
  mesh(keyFace,dark,[0,0,.0645],plate)
  text(label,1.014,.24,[0,0,.08],plate,i===1?'#82ffe7':i===0?'#ffbf79':'#edf6fb')
 }
 const post=pedestal()
 // The bearing foot carries the index across the underside of the belt.
 // Bend up behind the ruler, beyond the front face of the largest wheel.
 const profile=new T.Shape()
 profile.moveTo(-.19,.148)
 profile.lineTo(.494,.148)
 profile.quadraticCurveTo(.546,.148,.546,.18)
 profile.lineTo(.546,.228)
 profile.quadraticCurveTo(.546,.244,.562,.244)
 profile.lineTo(.652,.244)
 profile.quadraticCurveTo(.658,.244,.658,.238)
 profile.lineTo(.658,.206)
 profile.lineTo(.672,.206)
 profile.lineTo(.672,.244)
 profile.quadraticCurveTo(.672,.266,.65,.266)
 profile.lineTo(.54,.266)
 profile.quadraticCurveTo(.506,.266,.506,.232)
 profile.lineTo(.506,.216)
 profile.quadraticCurveTo(.506,.202,.492,.202)
 profile.lineTo(-.19,.202)
 profile.closePath()
 const indexArm=new T.ExtrudeGeometry(profile,{depth:.098,bevelEnabled:false,curveSegments:4})
 indexArm.translate(0,0,-.049);indexArm.rotateY(-Math.PI/2)
 // Keep the 96-sided surfaces for the belt and the spoke interfaces.
 // Half as many facets suffice for the small shaft and bearing seats.
 function bush(inner,outer,z0,z1,material,parent,y=axisY){
  const points=[[inner,z0],[outer,z0],[outer,z1],[inner,z1],[inner,z0]]
  const geom=new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),48)
  const part=mesh(geom,material,[0,y,0],parent)
  part.rotation.x=Math.PI/2
  return part
 }
 function wheel(i,radius,rate,wrap){
  const x=(i?1:-1)*gap*cm/2,r=radius*cm,tone=i?teal:orange,accent=i?aqua:amber
  const prefix=i?'从轮':'主轮'
  const fixture=tag(group([x,0,0]),4)
  const pointer=new T.Shape([new T.Vector2(-.069,.09),new T.Vector2(0,.026),new T.Vector2(.069,.09)])
  named(shape(pointer,.014,accent,[0,deck+.116,.665],fixture,0),prefix+'轴距指针')
  named(mesh(indexArm,steel,[0,deck,0],fixture),prefix+'指针连臂')
  mesh(post,navy,[0,0,postZ],fixture)
  soft([.995,.166,.57],marine,[0,deck+.197,-.475],fixture,.032)
  for(const s of [-1,1])bolt([s*.419,deck+.286,-.475],fixture,.048,'y')
  bush(bore,bushR,-.7855,-.0205,gold,fixture)
  bush(bushR,.319,postFront,-.1665,steel,fixture)
  bush(bushR,.24,-.1665,-.0205,marine,fixture)
  bush(bushR,.319,-.7475,postBack,steel,fixture)
  bush(bushR,.207,-.7855,-.7475,marine,fixture)
  for(let j=0;j<4;j++){
   const a=tau*(j+.5)/4,x=.278*Math.cos(a),y=axisY+.278*Math.sin(a)
   for(const z of [-.7575,-.1565])cyl('z',.029,.02,navy,[x,y,z],fixture,.029,6)
  }
  pack(fixture)
  const screen=tag(group([x,1.94,-.30]),i?1:2)
  soft([1.955,.506,.098],marine,[0,0,.049],screen,.045)
  soft([1.873,.446,.031],dark,[0,0,.1135],screen,.015)
  box([.053,.26,.014],accent,[-.833,0,.136],screen)
  text(prefix+' '+rpmLabel(round(rate)),1.59,.268,[.06,0,.134],screen,i?'#7dffdf':'#ffbf79')
  const rotor=tag(named(group([x,axisY,axisZ]),prefix+'轮盘'),i)
  // Only the bearing stays on the sliding pedestal. Keep the shaft's
  // existing spacing control while turning it with the clamped wheel.
  tag(named(cyl('z',shaftR,shaftFront-shaftBack,chrome,[0,0,(shaftFront+shaftBack)/2-axisZ],rotor),'轮轴'+i),4)
  named(bush(shaftR,.136,-.218,-.166,steel,rotor,0),prefix+'轴肩')
  // The back collar and slotted shaft end turn with the wheel. Leave
  // .020 of axial space to the fixed rear bearing, even with no belt.
  bush(shaftR,.158,shaftBack-axisZ,-.8055-axisZ,tone,rotor,0)
  cyl('z',.127,.057,chrome,[0,0,shaftBack-axisZ-.0285],rotor,.137,6)
  box([.028,.113,.008],dark,[0,.022,shaftBack-axisZ-.061],rotor)
  // Leave .005 on either side of the belt before the retaining lips.
  const outer=(r-halfThick)*Math.cos(wrap/(2*arcSteps)),inner=outer-.109,hub=.19
  named(sleeve('z',.091,hub,.332,tone,[0,0,0],rotor),prefix+'轮毂')
  const core=outer-.019,edgeZ=halfWidth+.005
  const lip=[[inner,-.159],[outer,-.159],[outer,-edgeZ],[core,-edgeZ],[core,edgeZ],
   [outer,edgeZ],[outer,.159],[inner,.159],[inner,-.159]]
  const rim=new T.LatheGeometry(lip.map(p=>new T.Vector2(...p)),96).rotateX(Math.PI/2)
  named(mesh(rim,tone,[0,0,0],rotor),prefix+'轮缘')
  const lining=tread(r-halfThick,core,edgeZ,Math.PI/2+(i?-angle:angle),wrap)
  tag(named(mesh(lining,tone,[x,axisY,axisZ]),prefix+'带面'),i)
  const edge=(rad,j)=>new T.Vector2(rad*Math.sin(j*tau/96),rad*Math.cos(j*tau/96))
  const outline=new T.Shape([
   ...Array.from({length:11},(_,j)=>edge(hub,j-5)),
   ...Array.from({length:5},(_,j)=>edge(inner,2-j))
  ])
  const spoke=named(shape(outline,.182,navy,[0,0,0],rotor,0),prefix+'白辐条')
  const arm=mergeVertices(spoke.geometry)
  for(let j=1;j<6;j++){
   const a=tau*j/6,d=(hub+inner)/2
   mesh(arm,tone,[0,0,0],rotor).rotation.z=a
   for(const s of [-1,1]){
    const rib=box([.043,inner-hub-.014,.035],tone,[-d*Math.sin(a),d*Math.cos(a),s*.1085],rotor)
    rib.rotation.z=a
   }
  }
  // Keep a dark outline on the index spoke even against the pale stage.
  const inlay=new T.Shape([
   ...Array.from({length:7},(_,j)=>edge(hub+.009,j-3)),
   ...Array.from({length:3},(_,j)=>edge(inner-.009,1-j))
  ])
  const stripe=mergeVertices(new T.ExtrudeGeometry(inlay,{depth:.008,bevelEnabled:false})).translate(0,0,-.004)
  for(const s of [-1,1]){
   mesh(stripe,white,[0,0,s*.095],rotor)
   sleeve('z',inner+.009,outer-.009,.016,navy,[0,0,s*.167],rotor)
   bush(inner+.02,inner+.038,s*.1825-.0075,s*.1825+.0075,chrome,rotor,0)
   box([.087,.044,.013],white,[0,outer-.039,s*.1815],rotor)
  }
  bush(.092,.169,.166,.205,navy,rotor,0)
  bush(.137,.159,.205,.225,gold,rotor,0)
  named(bush(.092,.128,.205,.2355,steel,rotor,0),prefix+'压套')
  cyl('z',.122,.054,chrome,[0,0,.2625],rotor,.116,6)
  cyl('z',.061,.007,dark,[0,0,.293],rotor,.061,6)
  pack(rotor)
  return rotor
 }
 const drive=wheel(0,left,rpm,tau-2*angle),driven=wheel(1,right,output,2*angle)
 let map
 if(installed){
  const rubberBand=mat('#ffffff',1,.05,.56)
  map=rubberBand.map=beltPaint()
  tag(named(mesh(makeBelt(m),rubberBand,[0,axisY,axisZ]),'开口皮带'),5)
 }
 function update(t){
  drive.rotation.z=-sign*tau*rpm*t/60
  driven.rotation.z=-sign*tau*output*t/60
  if(map)map.offset.x=-(sign*t*speed/length%1)
 }
 update(0)
 return rpm?{root,update}:{root,update,duration:0}
}
