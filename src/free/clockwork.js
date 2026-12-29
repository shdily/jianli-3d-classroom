import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {named,tau,workshop} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const hours=[12,1,2,3,4,5,6,7,8,9,10,11]
const minutes=[0,5,10,15,20,25,30,35,40,45,50,55,59]
const seconds=[0,10,15,20,30,40,45,50,55,59]
const lengths=[0,1,10,30,60,300,600,900,1800,2700,3600]
const periods=[43200,3600,60],names=['时针','分针','秒针']
const two=n=>String(n).padStart(2,'0')
const label=n=>n===3600?'1 小时':n>=60?n/60+' 分钟':n+' 秒'
const slots=[
 {name:'起始小时',options:hours.map(n=>n+' 时')},
 {name:'起始分钟',options:minutes.map(n=>n+' 分')},
 {name:'起始秒',options:seconds.map(n=>n+' 秒')},
 {name:'走过时间',options:lengths.map(n=>n?label(n):'停住')},
 {name:'演示速度',options:['慢看','快看']}
]
function stamp(t){
 return (Math.floor(t/3600)%12||12)+':'+two(Math.floor(t/60)%60)+':'+two(t%60)
}
function measure([hour,m,s,span,fast]){
 const start=3600*hour+60*minutes[m]+seconds[s],elapsed=lengths[span]
 // Long runs stay at or below two sweeps of the second hand per
 // playback second. Keep a full six seconds for short slow demonstrations.
 const duration=elapsed?Math.max(6,elapsed/60)/(fast?2:1):0
 return {start,elapsed,end:start+elapsed,duration}
}
function solve(values){
 const {start,elapsed,end}=measure(values)
 const readings=[['开始',stamp(start)],['结束',stamp(end)],['经过',label(elapsed)],['合计秒数',elapsed+' 秒']]
 if(!elapsed)return {readings,headline:'钟表停在 '+stamp(start),detail:'点大数字选小时，点外圈小数字选分钟。再选「走过时间」，让三根针一起走。'}
 const headline='从 '+stamp(start)+' 走到 '+stamp(end)
 const travel=elapsed===3600?'分针走完一圈，时针走了一个大格。':
  elapsed>=60?'秒针走了 '+elapsed/60+' 圈，分针走了 '+elapsed/60+' 小格。':
  '秒针走了 '+elapsed+' 小格，分针也往前走了一点。'
 const carry=Math.floor(end/3600)>Math.floor(start/3600)
  ?'分针越过或刚好到达 12，小时数变成了 '+(Math.floor(end/3600)%12||12)+'。':
  elapsed<60&&Math.floor(end/60)>Math.floor(start/60)?'秒针走到 12 时，分钟数加一。':
  end%3600===1800?'现在是半点，时针在两个相邻大数字的正中间。':'换个演示速度，看看结束时刻会不会变。'
 return {readings,headline,detail:travel+carry}
}
export const lab={
 title:'机械钟表',
 intro:'蓝色短针看时，青绿色长针看分，红色细针看秒。点钟面大数字选起始小时，点外圈小数字选分钟。拖动右侧滑块，试试再过一会儿是几点。',
 rule:'三根针都顺时针走。钟面有 12 个大格，每个大格分成 5 个小格。秒针走 60 小格是一分钟，分针走 60 小格是一小时。分针每走一圈，时针就走一大格。',
 limit:'用十二小时制，不区分上午和下午。三针连续走动，右侧「现在」只显示走完的整秒。演示快慢只改变播放用时，进度条表示整段走时的百分比。同屏时走完的一组先停下。',
 source:['康奈尔大学 CS1132，钟面刻度与表针位置','https://www.cs.cornell.edu/courses/cs1132/2011fa/module1/module1part8/example1.html'],
 slots,presets:[
  {name:'跨过整点',values:[8,11,0,6,0]},
  {name:'最后一秒',values:[11,12,9,1,0]},
  {name:'一刻钟',values:[3,3,0,7,0]},
  {name:'分针一圈',values:[0,0,0,10,1]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const dialX=-1.85,axisY=.305,deck=-2.12,screenX=2.42
const shaftR=.051,shaftStart=.059,shaftEnd=.304,shaftSides=32
const handColors=['#245bbb','#008571','#eb3b3b']
function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}
const polar=(r,a,z)=>[r*Math.sin(a),r*Math.cos(a),z]

// On these cylinders the entire negative end is closed by a fixed,
// opaque supporting face. Keep the wall and the exposed end only.
function seated(geometry){
 const base=geometry.groups.at(-1)
 if(base?.materialIndex!==2||base.start+base.count!==geometry.index.count)return geometry
 geometry.groups.pop()
 geometry.setIndex(new T.BufferAttribute(geometry.index.array.slice(0,base.start),1))
 return geometry
}

// A slotted retaining head sits against the outside face of each cover.
// The shallow slot is a dark inlay and does not pass through the cover.
function rearScrew(p,paint,parent,x,y,z,angle=0){
 p.cyl('z',.057,.021,p.steel,[x,y,z-.0105],parent,.062,16)
 p.box([.079,.014,.004],paint.ink,[x,y,z-.023],parent).rotation.z=angle
}

function makeBack(p,paint,dial,foot){
 const {group,soft,cyl,box,ring,marine,steel,pack}=p
 const back=named(group([0,0,-.36],dial),'钟背检修盖')
 // Offset the cover above the support, while keeping the bearing on the
 // same axis as the three hands. Leave a narrow land at both rib ends.
 cyl('z',.946,.052,marine,[0,.532,-.026],back,.966,72)
 named(ring('z',.88,.022,steel,[0,.532,-.074],back,56),'检修盖压圈')
 named(cyl('z',.183,.066,paint.navy,[0,0,-.085],back,.196,36),'钟背轴座')
 cyl('z',.118,.024,steel,[0,0,-.13],back,.13,32)
 cyl('z',.072,.018,p.gold,[0,0,-.151],back,.072,6)
 const ribs=named(group(undefined,back),'检修盖加强筋')
 for(const a of [-Math.PI/2,0,Math.PI/2]){
  // For the two transverse ribs the outer corner is farther from
  // the offset cover centre than the midpoint of the end face.
  const r=.532*Math.cos(a)+Math.sqrt(.85**2-(.532*Math.abs(Math.sin(a))+.0285)**2)
  const rib=box([.057,r-.203,.031],paint.navy,polar((r+.203)/2,a,-.0675),ribs)
  rib.rotation.z=-a
 }
 pack(ribs)
 for(let j=0;j<6;j++){
  const a=tau*j/6+tau/12
  rearScrew(p,paint,back,.791*Math.sin(a),.532+.791*Math.cos(a),-.052,a)
 }
 for(const s of [-1,1]){
  soft([.144,1.58,.044],marine,[s*.516,1.046,-.709],foot,.02)
  for(const y of [.41,1.674])rearScrew(p,paint,foot,s*.516,y,-.731,s*.47)
 }
 pack(back)
 pack(foot)
}

function makeDial(parts,paint){
 const {group,cyl,sleeve,ring,mesh,box,soft,text,steel,chrome,gold,marine,pack}=parts
 const {navy,cream,ink,paper,tick}=paint
 // This rear post supports the back plate. It stays behind the case
 // all the way to the base, even at the edge of the circular housing.
 const foot=control(named(group([dialX,deck,0]),'钟座'),0)
 named(soft([1.98,.096,1.55],marine,[0,.048,0],foot,.041),'钟座脚板')
 named(soft([1.39,1.855,.327],navy,[0,1.0235,-.5235],foot,.054),'后支柱')
 for(const x of [-.818,.818]){
  cyl('y',.089,.027,steel,[x,.1095,.431],foot,.089,24)
  cyl('y',.052,.011,ink,[x,.1285,.431],foot,.052,6)
 }
 const dial=control(named(group([dialX,axisY,0]),'钟面'),0)
 named(cyl('z',2.295,.16,navy,[0,0,-.28],dial,2.308,144),'钟背')
 makeBack(parts,paint,dial,foot)
 const bezel=named(cyl('z',2.308,.067,gold,[0,0,-.1665],dial,2.308,144),'金边')
 seated(bezel.geometry)
 named(sleeve('z',2.092,2.308,.344,navy,[0,0,.039],dial),'表壳')
 named(ring('z',2.249,.041,gold,[0,0,.252],dial,120),'外圈')
 named(sleeve('z',2.088,2.12,.054,marine,[0,0,.238],dial),'内圈')
 const face=named(cyl('z',2.086,.173,cream,[0,0,-.0465],dial,2.086,144),'表盘')
 seated(face.geometry)
 const hourBlank=seated(new T.CylinderGeometry(.186,.193,.019,32))
 for(let j=0;j<12;j++){
  const a=tau*j/12
  cyl('z',.036,.014,chrome,polar(2.162,a,.218),dial,.036,12)
  cyl('z',.016,.004,ink,polar(2.162,a,.227),dial,.016,6)
  // The outer minute bands and inner hour buttons are different hit
  // targets. Their labels remain upright and clear of the sweep area.
  const button=control(named(group(polar(1.605,a,.04),dial),'小时键'+hours[j]),0,j)
  mesh(hourBlank,j%3?paper:paint.butter,[0,0,.0095],button).rotation.x=Math.PI/2
  text(String(hours[j]),.344,.344,[0,0,.022],button,'#113860')
  const band=control(named(group(polar(1.95,a,.04),dial),'分钟键'+minutes[j]),1,j)
  const start=Math.PI/2-a-tau/24+.002,end=start+tau/12-.004
  const sector=new T.Shape()
  sector.absarc(0,0,2.082,start,end,false)
  sector.absarc(0,0,1.812,end,start,true)
  sector.closePath()
  const arc=new T.ExtrudeGeometry(sector,{depth:.014,bevelEnabled:false,curveSegments:6})
  arc.translate(-band.position.x,-band.position.y,0)
  mesh(arc,j%2?marine:navy,[0,0,0],band)
  text(two(minutes[j]),.329,.229,[0,0,.017],band,'#eafffa')
 }
 const scale=named(group([0,0,0],dial),'分度圈')
 for(let j=0;j<60;j++){
  const major=j%5===0,h=major?.119:.088
  const mark=named(box([major?.052:.023,h,.014],major?ink:tick,polar(1.389-h/2,tau*j/60,.047),scale),'分度'+j)
  mark.rotation.z=-tau*j/60
  if(major)control(mark,1,j/5)
 }
 const boss=named(cyl('z',.202,.019,steel,[0,0,.0495],dial,.202,36),'轴座')
 seated(boss.geometry)
 named(cyl('z',shaftR,shaftEnd-shaftStart,chrome,[0,0,(shaftEnd+shaftStart)/2],dial,shaftR,shaftSides),'表轴')
 named(cyl('z',.135,.059,navy,[0,0,.3335],dial,.115,36),'轴帽')
 named(cyl('z',.088,.018,gold,[0,0,.372],dial,.079,32),'轴钮')
 box([.099,.018,.004],ink,[0,0,.383],dial)
 pack(dial)
 return dial
}

// Extrude the hands on separate axial planes. The bore, counterweight,
// neck and pointer belong to one contiguous piece on each plane.
function makeHands(parts,dial){
 const {group,shape,box,mat,basic,mesh,steel,chrome,cyl}=parts
 const collars=[],clearance=.0015,flange=.006
 let front=shaftStart
 const hands=names.map((name,i)=>{
  const z=[.102,.184,.257][i],depth=[.056,.044,.028][i]
  const hand=control(named(group([0,0,z],dial),name),i)
  // Leave the five-minute targets exposed even at the oblique view,
  // where parallax shifts the high second hand toward the scale.
  const L=[1.001,1.209,1.248][i],w=[.098,.055,.021][i],cap=[.166,.108,.059][i]
  const tail=[.299,.348,.453][i],neck=i===2?.209:.161
  const right=[[0,L],[cap,L-.212],[w,L-.194],[w,neck],[.103,.074],[.103,-.074],
   [w,-.162],[w,-tail+.092],[.084,-tail+.08],[.084,-tail+.028],[.06,-tail]]
  const outline=new T.Shape([...right,...right.slice(1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>new T.Vector2(x,y)))
  const bore=new T.Path()
  bore.absarc(0,0,.055,0,tau)
  outline.holes.push(bore)
  const enamel=mat(handColors[i],1,.18,.28)
  enamel.emissive.set(handColors[i]);enamel.emissiveIntensity=.12
  named(shape(outline,depth,enamel,[0,0,0],hand,0),name+'针身')
  // Flanged bushings register each hand on its own axial plane. The bore
  // clears the spindle at every angle, including the faceted inner edges.
  const h=depth/2
  const section=[[.052,-h-flange],[.091,-h-flange],[.091,-h],[.055,-h],
   [.055,h],[.091,h],[.091,h+flange],[.052,h+flange],[.052,-h-flange]]
  collars.push([front,z-h-flange-clearance])
  front=z+h+flange+clearance
  const bearing=new T.LatheGeometry(section.map(v=>new T.Vector2(...v)),40)
  const mount=named(mesh(bearing,steel,[0,0,0],hand),name+'轴套')
  mount.rotation.x=Math.PI/2
  if(i<2){
   const trim=basic(i?'#b5ffe8':'#a8d6ff')
   for(const side of [-1,1])box([.013,L-.52,.006],trim,[side*w*.73,L/2,depth/2+.003],hand)
  }else named(cyl('z',.033,.012,chrome,[0,-.407,h+.006],hand,.029,18),'秒针尾配重')
  return hand
 })
 // Four fixed thrust collars restrain axial travel without touching the
 // rotating flanges. Their inner edges share the spindle's 32 facets.
 collars.push([front,shaftEnd])
 const end=new T.RingGeometry(shaftR,.081,shaftSides)
 const surfaces=[new T.CylinderGeometry(.081,.081,1,shaftSides,1,true).rotateX(Math.PI/2),
  end.clone().translate(0,0,.5),end.rotateX(Math.PI).translate(0,0,-.5)]
 const spacers=named(new T.InstancedMesh(mergeGeometries(surfaces),parts.gold,collars.length),'表轴隔圈')
 for(const face of surfaces)face.dispose()
 for(const [i,[a,b]] of collars.entries()){
  spacers.setMatrixAt(i,new T.Matrix4().makeScale(1,1,b-a).setPosition(0,0,(a+b)/2))
 }
 dial.add(spacers)
 return hands
}

// Drive physical seven-segment digits directly from elapsed time. The two
// separators are fixed, and an unused leading hour digit stays dark.
function digital(parts,panel,paint){
 const {group,box,cyl,basic,text,soft}=parts
 const digits=named(group([.28,.936,.115],panel),'现在')
 const on=basic('#8effdf')
 soft([3.06,.74,.043],paint.ink,[-.28,0,.0215],digits,.021)
 text('现在',.55,.232,[-1.452,0,.05],digits,'#e7fbff')
 const pattern=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const partsByDigit=[-1,-.66,-.17,.17,.66,1].map((x,j)=>{
  const digit=control(named(group([x,0,.049],digits),'数位'+j),Math.floor(j/2))
  return [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].map(([i,k],s)=>{
   const bar=box(i?[.046,.157,.012]:[.16,.045,.012],on,[.105*i,.207*k,0],digit)
   return named(bar,'abcdefg'[s])
  })
 })
 for(const x of [-.415,.415])for(const y of [-.084,.084])cyl('z',.028,.012,on,[x,y,.049],digits,.028,16)
 // Keep the six original digit targets and their independently lit
 // bars. Submit only two banks of bars, refreshed on whole seconds.
 const display={root:digits}
 batchRigidParts(display,digits)
 let prev
 return now=>{
  const whole=Math.floor(now+1e-10)
  if(whole===prev)return
  prev=whole
  const formatted=digits.userData.time=stamp(whole)
  const value=formatted.replaceAll(':','').padStart(6,' ')
  for(const [i,bars] of partsByDigit.entries()){
   const active=value[i]===' '?'':pattern[value[i]]
   for(const bar of bars)bar.visible=active.includes(bar.name)
  }
  display.flush()
 }
}

function makePanel(parts,paint,values,{start,end,elapsed}){
 const {group,box,soft,cyl,steel,marine,chrome,text,basic,pack}=parts
 const {navy,ink}=paint
 const panel=named(group([screenX,axisY,0]),'走时面板')
 const bright=basic('#ffd562'),dim=basic('#78aebf')
 named(soft([3.288,.097,1.313],marine,[0,deck-axisY+.0485,0],panel,.042),'面板脚板')
 // Centre both posts on the flat underside, clear of the front fillet.
 const posts=named(group([0,-2.232,-.2455],panel),'面板支柱')
 for(const side of [-1,1])seated(cyl('y',.144,.192,steel,[side*1.13,0,0],posts).geometry)
 pack(posts)
 named(soft([3.387,4.282,.491],navy,[0,.005,-.2455],panel,.098),'面板背壳')
 named(soft([3.266,4.154,.115],marine,[0,.005,.0575],panel,.056),'面板前框')
 const hatch=named(group([0,.005,-.491],panel),'面板后盖')
 soft([2.946,3.753,.054],marine,[0,0,-.027],hatch,.025)
 soft([2.833,3.636,.029],navy,[0,0,-.0685],hatch,.014)
 for(const x of [-1.254,1.254])for(const y of [-1.664,1.664])rearScrew(parts,paint,hatch,x,y,-.083,x*y)
 for(let i=0;i<5;i++){
  const y=1.532-.136*i
  box([1.641,.081,.022],ink,[0,y,-.094],hatch)
  box([1.694,.036,.057],marine,[0,y+.0585,-.1115],hatch)
 }
 // A shallow recessed insert marks the lower service panel.
 soft([1.995,1.158,.04],marine,[0,-.799,-.103],hatch,.019)
 soft([1.891,1.052,.026],ink,[0,-.799,-.136],hatch,.012)
 for(const x of [-.079,0,.079])box([.026,.224,.012],steel,[x,-.41,-.155],hatch)
 pack(hatch)
 for(const [s,y,t] of [['开始',1.629,start],['结束',.253,end]]){
  const row=named(group([0,y,.115],panel),s)
  row.userData.time=stamp(t)
  soft([3.06,.519,.043],ink,[0,0,.0215],row,.021)
  text(s,.558,.221,[-1.172,0,.048],row)
  text(stamp(t),1.951,.398,[.28,0,.048],row,s==='开始'?'#d0e4ff':'#ffdc82')
 }
 const display=digital(parts,panel,paint)
 const drive=control(named(group([0,-.725,.115],panel),'走时调节'),3)
 soft([3.054,1.178,.047],navy,[0,0,.0235],drive,.022)
 const label=elapsed?'走过 '+slots[3].options[values[3]]:'停住看钟'
 text(label,1.982,.285,[0,.345,.051],drive,'#ffdf7b')
 const x=i=>2.584*(i/(lengths.length-1)-.5)
 named(box([2.841,.064,.051],steel,[0,-.006,.0725],drive),'调节轨')
 for(let i=0;i<lengths.length;i++){
  const active=i===values[3]
  const tick=control(named(group([x(i),-.24,.047],drive),'档位'+i),3,i)
  box([active?.061:.036,.093,.023],active?bright:dim,[0,0,.0115],tick)
 }
 for(const [i,s] of [[0,'停'],[5,'5 分'],[10,'1 时']]){
  const caption=text(s,.447,.198,[x(i),-.416,.052],drive)
  if(caption)control(caption,3,i)
 }
 drive.updateWorldMatrix(true,false)
 const stops=lengths.map((_,i)=>new T.Vector3(x(i),-.006,.177).applyMatrix4(drive.matrixWorld))
 const handle=control(named(group([x(values[3]),-.006,.177],drive),'走时手柄'),3)
 handle.userData.slide=true
 soft([.232,.345,.158],bright,[0,0,0],handle,.044)
 box([.031,.212,.015],ink,[0,0,.0865],handle)
 for(const [i,s] of slots[4].options.entries()){
  const button=control(named(group([i?.762:-.762,-1.665,.115],panel),s),4,i)
  soft([1.431,.484,.104],i===values[4]?bright:navy,[0,0,.052],button,.051)
  text(s,.714,.26,[.065,0,.108],button,i===values[4]?'#193550':'#edfffb')
  cyl('z',.059,.017,i===values[4]?ink:chrome,[-.47,0,.1125],button,.059,24)
 }
 pack(panel)
 return {display,stops}
}

function create(values){
 const data=measure(values),{start,end,elapsed,duration}=data
 const k=makeKit(),{root}=k,parts=workshop(k)
 // One bevel subdivision suffices on the thin switch and display inserts.
 const shapes=new Map(),regular=parts.soft
 parts.soft=(size,m,pos,parent,r=.055)=>{
  if(r>.052)return regular(size,m,pos,parent,r)
  const key=size.join()+'@'+r
  if(!shapes.has(key))shapes.set(key,new RoundedBoxGeometry(...size,1,r))
  return parts.mesh(shapes.get(key),m,pos,parent)
 }
 const {group,box,soft,mat,basic,cyl,marine,rubber,text,pack}=parts
 const paint={
  navy:mat('#143450',1,.27,.29),ink:basic('#0f2845'),cream:mat('#fff5d8',1,.02,.56),
  paper:basic('#fffef7'),butter:basic('#ffe19b'),tick:basic('#457486')
 }
 const {navy,ink}=paint
 const frame=group()
 named(soft([8.59,.497,1.974],navy,[0,deck-.2485,0],frame,.066),'底座')
 for(const x of [-3.915,3.915])for(const z of [-.671,.671])cyl('y',.134,.082,rubber,[x,deck-.538,z],frame,.134,24)
 pack(frame)
 const tints=['#8fc7ff','#75ffe4','#ff938a','#ffdc82','#fff9df']
 for(const [i,{name,options}] of slots.entries()){
  const key=control(named(group([(i-2)*1.67,deck-.2485,.987]),name),i)
  soft([1.587,.387,.054],marine,[0,0,.027],key,.025)
  soft([1.53,.34,.026],ink,[0,0,.067],key,.012)
  box([.058,.179,.009],basic(tints[i]),[-.663,0,.0845],key)
  text(options[values[i]],1.213,.269,[.045,0,.085],key,tints[i])
 }
 const dial=makeDial(parts,paint)
 // The graduated scale is stationary. Batch the major and minor marks
 // before adding the independently moving hands and the live readout.
 batchRigidParts(k,dial.getObjectByName('分度圈'))
 const hands=makeHands(parts,dial)
 const {display,stops}=makePanel(parts,paint,values,data)
 function update(t){
  const fraction=duration?T.MathUtils.clamp(t/duration,0,1):0
  const now=fraction===1?end:start+elapsed*fraction
  for(const [i,hand] of hands.entries())hand.rotation.z=-tau*now/periods[i]
  display(now)
 }
 update(0)
 return {root,duration,update,stops}
}
