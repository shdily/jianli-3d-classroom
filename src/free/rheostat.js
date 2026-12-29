import * as T from 'three'
import {makeKit} from '../primitives.js'
import {workshop,named,tau} from '../instrument-parts.js'
import {circuitCopies,circuitLights} from './middle.js'

const pairs=['AC','BC','AD','BD','AB','CD'],percent=[0,25,50,75,100]
const supply=[1.5,3,4.5,6],loads=[5,10,15,20],ranges=[10,20,40],rating=.6
const format=(n,unit)=>Math.round(n*1000)/1000+' '+unit
const ohm=n=>format(n,'Ω'),amp=n=>format(n,'A'),volt=n=>format(n,'V'),watt=n=>format(n,'W')
const slots=[
 {name:'开关',options:['断开','闭合']},
 {name:'接线柱',options:pairs},
 {name:'滑片位置',options:percent.map(n=>n+'%')},
 {name:'电源电压',options:supply.map(volt)},
 {name:'定值电阻',options:loads.map(ohm)},
 {name:'变阻器全阻',options:ranges.map(ohm)}
]

// Coordinates along the winding run from A (0) to B (1). Both upper
// terminals share the conductor and the same moving contact.
// https://openstax.org/books/university-physics-volume-2/pages/10-2-resistors-in-series-and-parallel
function measure([closed,wiring,position,u,r,m]){
 const pair=pairs[wiring],fraction=percent[position]/100
 const start=pair.includes('A')?0:fraction,end=pair.includes('B')?1:fraction
 const voltage=supply[u],load=loads[r],range=ranges[m],resistance=range*(end-start)
 const current=closed?voltage/(load+resistance):0
 return {closed,pair,fraction,start,end,voltage,load,range,resistance,current}
}
function solve(values){
 const {closed,pair,voltage,load,resistance,current}=measure(values)
 // Keep the half-volt and half-ohm factors exact until the final
 // division. Squaring a binary approximation of 0.15 A, for example,
 // would round 0.1125 W down to 0.112 W on a 5 Ω resistor.
 const power=r=>watt(closed?voltage**2*r/(load+resistance)**2:0)
 const readings=[
  ['接入电阻',ohm(resistance)],['电路电流',amp(current)],
  ['负载电压',volt(current*load)],['变阻器功率',power(resistance)]
 ]
 const route=pair==='AB'?'两下柱接入整段电阻丝，滑片不起调节作用。':
  pair==='CD'?'两上柱只接通金属杆，电路中仍串有定值电阻。':
  pair[0]==='A'?'接入 A 到滑片的左段，向右移动会增大电阻。':'接入滑片到 B 的右段，向右移动会减小电阻。'
 const headline=!closed?'开关断开，电流为零':current>rating?'超过 0.6 A，仅作模拟':current===rating?'达到 0.6 A 额定电流':
  pair==='CD'?'只接金属杆，无法调节':pair==='AB'?'接入全阻，无法调节':
  resistance?'串联限流，电流为 '+amp(current):'滑片到达所接下柱，接入电阻为零'
 const detail=pair+' · '+route+(!closed?'橙色只标出所选线段。电源电压全部落在断开的开关两端。':
  '变阻器两端电压为 '+volt(current*resistance)+'，定值电阻的功率为 '+power(load)+'。'+
  (current<=rating?'':pair==='CD'?'请断开模拟开关，改成一上一下接线，把接入电阻调到最大。':
   '请断开模拟开关，把接入电阻调大或降低电源电压。'))
 return {headline,detail,readings}
}
export const lab={
 title:'滑动变阻器',
 intro:'拖动黄色滑片，或点上方刻度。橙色表示接入的电阻丝，光点沿导线指示电流方向。把下接线柱从 A 换到 B，再向右移动，电流还会怎样变？',
 rule:'A、B 接电阻丝的左右两端，C、D 通过金属杆连到滑片。一上一下接线时，滑片离选中的下柱越远，接入的电阻 R 越大。闭合开关后，电流 I = U / (R₀ + R)，定值电阻 R₀ 分得的电压为 I R₀，变阻器的发热功率为 I²R。',
 limit:'低压直流仿真。刻度从左到右为 0% 至 100%。电阻丝均匀，忽略温升、导线和电表内阻。变阻器的模拟额定电流为 0.6 A，超限时仅提示，仍显示理论值。功率不代表温度。读数最多保留三位小数。请勿在实物上尝试超限接线。',
 source:['《实验教学与仪器》· 教学用滑动变阻器，图 1','https://syjx.csust.edu.cn/syjxyyq/article/pdf/20231022#page=1'],
 slots,presets:[
  {name:'接左半段',values:[1,0,2,1,1,1]},
  {name:'换接右端',values:[1,1,3,1,1,1]},
  {name:'两个下柱',values:[1,4,2,1,1,1]},
  {name:'两个上柱',values:[1,5,2,1,1,1]},
  {name:'断开检查',values:[0,0,4,1,1,1]}
 ],solve,create
}

const half=2.24,turns=32,radius=.44,gauge=.055
const axis=.42,rodY=1.33,depth=.15,pillar=3
const sliderX=p=>half*(2*p-1)
// A single helix with integral turns between stops. Its exposed top
// generatrix meets the brush at exactly the same depth at each stop.
class Winding extends T.Curve{
 constructor(start,end){super();this.start=start;this.end=end}
 getPoint(t,p=new T.Vector3()){
  const u=this.start+(this.end-this.start)*t,a=tau*turns*u
  return p.set(sliderX(u),axis+radius*Math.cos(a),depth+radius*Math.sin(a))
 }
 getTangent(t,p=new T.Vector3()){
  const a=tau*turns*(this.start+(this.end-this.start)*t)
  return p.set(half*2/(tau*turns),-radius*Math.sin(a),radius*Math.cos(a)).normalize()
 }
 // Radial frames keep the split faces flush at a colour change.
 computeFrenetFrames(n){
  const normals=[],tangents=[],binormals=[]
  for(let j=0;j<=n;j++){
   const tangent=this.getTangent(j/n),normal=this.getPoint(j/n)
   normal.set(0,normal.y-axis,normal.z-depth).normalize()
   normals.push(normal);tangents.push(tangent)
   binormals.push(new T.Vector3().crossVectors(tangent,normal))
  }
  return {normals,tangents,binormals}
 }
}

// Exact tangent planes mate the two ends of the tube to the last turn
// and the flat copper terminal. Finite differences leave a tilted seam.
class Lead extends T.CubicBezierCurve3{
 getTangent(t,p=new T.Vector3()){
  if(t===0)return p.subVectors(this.v1,this.v0).normalize()
  if(t===1)return p.subVectors(this.v3,this.v2).normalize()
  return super.getTangent(t,p)
 }
}

function create(values){
 const {closed,pair,start,end,voltage,load,range,resistance,current}=measure(values)
 const k=makeKit(),{root}=k
 const {mesh,group,mat,basic,soft,box,cyl,bolt,text,steel,chrome,brass,gold,shape,pack}=workshop(k)
 const tag=(node,slot)=>{node.userData.slot=slot;return node}
 const control=(slot,name,pos)=>tag(named(group(pos),name),slot)
 const navy=mat('#153952'),ink=mat('#0b2035'),marine=mat('#096783')
 const porcelain=mat('#f6eadd',1,.08,.38),aluminium=mat('#839bae',1,.69,.3)
 const red=mat('#e44038'),blue=mat('#1581c9'),teal=mat('#08a68f')
 const amber=mat('#ff821e',1,.32,.25),yellow=mat('#ffc43d',1,.17,.26)
 const ice=basic('#b8e2f7'),light=basic('#ffdf77'),mint=basic('#56fff1'),warning=basic('#ff635a')
 const background=group()
 named(soft([7.98,4.62,.282],navy,[0,0,-.735],background,.124),'实验背板')
 soft([7.86,4.51,.054],marine,[0,0,-.567],background,.027)
 soft([7.73,4.38,.031],ink,[0,0,-.5245],background,.015)
 const back=-.509
 for(const s of [-1,1]){
  for(const t of [-1,1])bolt([s*3.721,t*2.032,back],background,.068)
  soft([.702,.15,1.411],ink,[s*2.93,-2.385,-.171],background,.068)
  named(soft([.606,1.6,.239],navy,[s*pillar,.875,back+.1195],background,.048),s<0?'左立架':'右立架')
  // Rear reinforcing straps share the centres of the two binding posts.
  const x=s*pillar
  soft([.452,3.75,.052],marine,[x,-.165,-.902],background,.023)
  for(const y of [rodY,axis,-1.89]){
   cyl('z',.132,.012,ink,[x,y,-.934],background,.132,32)
   cyl('z',.081,.037,steel,[x,y,-.9585],background,.096,6)
   box([.098,.018,.004],ink,[x,y,-.979],background).rotation.z=.62
  }
 }
 pack(background)

 const drum=control(5,'变阻器',[0,0,0])
 const turnsPerStop=turns/4,sections=48
 // Turn a stepped socket up to each flat copper face. The inside edge
 // follows the mating shaft polygon. The shaft itself supplies the bore.
 function socketsAtEnds(parent,y,z,r,segments,length,flare,tone){
  const profile=[[r,0],[r+flare*.54,length*.14],[r+flare*.54,length*.67],
   [r+flare,length*.79],[r+flare,length]]
  const geo=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments)
  for(const s of [-1,1]){
   mesh(geo,tone,[s*(pillar-.24-length),y,z],parent).rotation.z=-s*Math.PI/2
  }
 }
 // The drum fits inside the innermost chord of the helical tube.
 const core=(radius-gauge)*Math.cos(Math.PI/sections)
 named(cyl('x',core,4.91,porcelain,[0,axis,depth],drum,core,96),'瓷筒')
 const spans=start===end?[[0,1,false]]:[[0,start,false],[start,end,true],[end,1,false]]
 for(const [a,b,active] of spans){
  if(a===b)continue
  const path=new Winding(a,b)
  const tube=new T.TubeGeometry(path,sections*turns*(b-a),gauge,12)
  named(mesh(tube,active?amber:aluminium,[0,0,0],drum),active?'接入绕线':'空闲绕线')
 }
 for(const s of [-1,1]){
  const terminal=s>0?'B':'A',top=axis+radius
  named(cyl('x',.304,.069,porcelain,[s*2.4895,axis,depth],drum),'瓷肩'+terminal)
  named(cyl('x',.182,.236,brass,[s*2.642,axis,depth],drum),'轴套'+terminal)
  // Leave the winding tangentially without rising into the brush at 0/100%.
  const path=new Lead(
   new T.Vector3(s*half,top,depth),
   new T.Vector3(s*(half+.24*half*2/(tau*turns*radius)),top,depth+s*.24),
   new T.Vector3(s*pillar,top,depth),
   new T.Vector3(s*pillar,axis+.24,depth))
  named(mesh(new T.TubeGeometry(path,40,gauge,12),brass,[0,0,0],drum),'线头'+terminal)
 }
 socketsAtEnds(drum,axis,depth,.182,48,.113,.023,steel)
 pack(drum)
 const bar=control(1,'上导杆',[0,rodY,depth])
 const rodRadius=.071,sides=96
 named(cyl('x',rodRadius,5.52,chrome,[0,0,0],bar,rodRadius,sides),'金属杆')
 socketsAtEnds(bar,0,0,rodRadius,sides,.204,.087,brass)
 pack(bar)
 const stops=percent.map(p=>new T.Vector3(sliderX(p/100),rodY,.56))
 const carrier=control(2,'滑片',[stops[values[2]].x,rodY,depth])
 // The pointer, sleeve and brush are all part of the same draggable
 // assembly. Keep the stop projection anchored on the yellow handle.
 const handle=tag(named(group([0,0,.56-depth],carrier),'滑片手柄'),2)
 handle.userData.slide=true
 const slider=group([0,0,depth-.56],handle)
 // Flat faces seat the stem, brush arm and pointer. The circular bore
 // uses the rod's exact polygon, so the guide fits at every stop.
 const housing=new T.Shape([[-.143,-.113],[-.113,-.143],[.113,-.143],[.143,-.113],
  [.143,.113],[.113,.143],[-.113,.143],[-.143,.113]].map(p=>new T.Vector2(...p)))
 housing.holes.push(new T.Path(Array.from({length:sides},(_,j)=>
  new T.Vector2(rodRadius*Math.cos(tau*j/sides),rodRadius*Math.sin(tau*j/sides)))))
 named(shape(housing,.354,gold,[0,0,0],slider,0),'滑套').rotation.y=Math.PI/2
 const contact=axis+radius+gauge-rodY
 // The replaceable shoe keeps its flat contact face. Two tapered webs
 // carry it up to the sleeve, with an open slot through the brush arm.
 const outline=points=>points.map(p=>new T.Vector2(...p))
 const shoe=new T.Shape(outline([[-.043,0],[.043,0],[.054,.015],[.054,.047],[-.054,.047],[-.054,.015]]))
 named(shape(shoe,.121,brass,[0,contact,0],slider,0),'电刷')
 const length=-contact-.047-.143
 const arm=new T.Shape(outline([[-.047,0],[.047,0],[.047,.035],[.083,length-.05],
  [.083,length],[-.083,length],[-.083,length-.05],[-.047,.035]]))
 arm.holes.push(new T.Path(outline([[-.014,.04],[-.035,length-.066],[.035,length-.066],[.014,.04]])))
 named(shape(arm,.078,gold,[0,contact+.047,0],slider,0),'刷臂')
 for(const sign of [-1,1])cyl('z',.021,.01,steel,[0,-.175,sign*.044],slider,.021,16)
 pack(slider)
 const tip=new T.Shape([new T.Vector2(-.119,.143),new T.Vector2(0,.384),new T.Vector2(.119,.143)])
 named(shape(tip,.085,yellow,[0,0,0],slider,0),'滑片指针')
 named(cyl('z',.108,.162,brass,[0,0,-.186],handle),'握把轴')
 named(soft([.394,.332,.21],yellow,[0,0,0],handle,.063),'滑片握把')
 for(const x of [-.091,0,.091])soft([.031,.184,.024],ink,[x,0,.117],handle,.012)
 const ruler=group([0,1.965,0])
 named(soft([5.522,.478,.509],navy,[0,0,back/2],ruler,.046),'刻度板')
 for(let j=0;j<=turns;j++){
  if(j%turnsPerStop)box([.014,j%4?.052:.106,.012],ice,[sliderX(j/turns),-.216+(j%4?.026:.053),.006],ruler)
 }
 for(const [i,p] of percent.entries()){
  const selected=i===values[2]
  const key=tag(named(group([stops[i].x,0,0],ruler),'刻度'+p),2)
  key.userData.value=i
  soft([.889,.316,.031],selected?marine:ink,[0,.053,.0155],key,.015)
  box([.043,.104,.019],selected?light:ice,[0,-.16,.0095],key)
  text(p+'%',.807,.266,[0,.058,.035],key,selected?'#ffdd69':'#d1f3ff')
 }
 pack(ruler)
 const plate=group([0,-.372,0])
 const badges=[[1,-1.831,pair,'#96eaff'],[5,0,ohm(range)+' · '+amp(rating),'#def2ff'],[2,1.831,ohm(resistance),'#ffb863']]
 for(const [slot,x,label,color] of badges){
  const key=tag(named(group([x,0,0],plate),'铭牌'+slot),slot)
  const width=x?1.337:2.156
  soft([width,.42,.383],marine,[0,0,back+.1915],key,.049)
  soft([width-.066,.365,.024],ink,[0,0,-.114],key,.012)
  text(label,width-.147,.283,[0,0,-.098],key,color)
 }

 // The leads approach from the outside. When both sockets are on one
 // end, take the lower lead through the free channel below the winding.
 const order={AC:'CA',BC:'CB',AD:'AD',BD:'BD',AB:'AB',CD:'CD'}[pair]
 const sockets={}
 // Four identical fluted caps, with an uninterrupted land for the ring.
 const grip=new T.Shape(Array.from({length:96},(_,j)=>{
  const a=tau*j/96,r=j%4<2?.214:.203
  return new T.Vector2(r*Math.cos(a),r*Math.sin(a))
 }))
 const cap=new T.ExtrudeGeometry(grip,{depth:.071,bevelEnabled:false}).translate(0,0,-.0355)
 // The rear of the washer fits entirely on the flat part of the lug.
 const washer=new T.CylinderGeometry(.223,.203,.046,48).rotateX(Math.PI/2)
 const rim=new T.TorusGeometry(.181,.012,8,64)
 for(const [j,name] of [...'ABCD'].entries()){
  const x=j%2?pillar:-pillar,y=j<2?axis:rodY
  const lug=control(1,'接线柱'+name,[x,y,0])
  sockets[name]=lug
  const selected=order.indexOf(name)
  const color=selected===0?red:selected===1?blue:navy
  named(soft([.48,.48,.74],brass,[0,0,.1],lug,.032),'铜座'+name)
  mesh(washer,steel,[0,0,.493],lug)
  named(mesh(cap,color,[0,0,.5515],lug),'端帽'+name)
  mesh(rim,selected<0?aluminium:light,[0,0,.599],lug)
  text(name,.267,.32,[0,0,.59],lug)
 }

 const row=-1.421,wireZ=.331,pinR=.093
 // Flats on both sides of each stud support the entire wire rim.
 // A round stud would touch the wire end only along its centreline.
 const stud=new T.Shape(),a=Math.PI/6,studRadius=pinR/Math.cos(a)
 stud.absarc(0,0,studRadius,a,Math.PI-a)
 stud.absarc(0,0,studRadius,Math.PI+a,tau-a)
 stud.closePath()
 const animations=[],dotPaint=basic('#fff295')
 const bead=current?new T.SphereGeometry(.069,16,10):null
 const point=(x,y=row)=>new T.Vector3(x,y,wireZ)
 function wire(name,points,tone,slot){
  const path=new T.CurvePath()
  let last=points[0]
  for(let j=1;j<points.length-1;j++){
   const p=points[j],next=points[j+1]
   const r=Math.min(.192,p.distanceTo(last)*.43,p.distanceTo(next)*.43)
   const before=p.clone().lerp(last,r/p.distanceTo(last)),after=p.clone().lerp(next,r/p.distanceTo(next))
   path.add(new T.LineCurve3(last,before))
   path.add(new T.QuadraticBezierCurve3(before,p,after))
   last=after
  }
  path.add(new T.LineCurve3(last,points.at(-1)))
  const length=path.getLength()
  const tube=new T.TubeGeometry(path,Math.max(2,Math.ceil(length*25)),.048,12)
  tag(named(mesh(tube,tone),name),slot)
  if(!current||points.length===2)return
  const count=Math.ceil(length/.74)
  for(let j=0;j<count;j++){
   const dot=named(group(),'电流光点')
   animations.push({dot,path,phase:(j+.35)/count,speed:.29+2.6*current,length,lift:.045})
  }
 }

 // The fixed load remains in series for every pair, including CD.
 const blocks=[[-2.59,.775,.613,3,'直流电源'],[-.855,.70,.531,0,'刀开关'],[.82,.72,.565,4,'定值负载'],[2.57,.82,.708,null,'电流表']]
 const modules=[]
 for(const [i,[x,width,d,slot,name]] of blocks.entries()){
  const g=named(group([x,row,0]),name)
  if(slot!==null)tag(g,slot)
  modules.push(g)
  soft([width*2,1.284,.559],navy,[0,-.124,back+.2795],g,.061)
  soft([width*2-.067,1.219,.061],marine,[0,-.124,.0805],g,.03)
  for(const s of [-1,1]){
   cyl('z',.122,.055,ink,[s*d,0,.1385],g)
   named(shape(stud,.264,brass,[s*d,0,.298],g,0),s<0?'左接点':'右接点')
   if(i!==1)cyl('z',.086,.038,i===0?s<0?red:blue:chrome,[s*d,0,.449],g)
  }
  if(i){
   const [prev,,pd,ps]=blocks[i-1]
   wire('串联线'+i,[point(x-d-pinR),point(prev+pd+pinR)],blue,ps)
  }
  const color=current>rating?'#ff7f75':'#8ffff0'
  const label=[volt(voltage),slots[0].options[closed],ohm(load),amp(current)][i]
  soft([width*2-.164,.374,.054],ink,[0,-.512,.138],g,.026)
  text(label,width*2-.254,.288,[0,-.512,.169],g,i===3?color:'#e1f7ff')
 }
 const [battery,knife,fixed,dial]=modules
 // Short axial sections meet the terminal barrels and the component
 // end caps at their actual mating faces.
 function section(g,left,right,r,tone){
  return cyl('x',r,right-left,tone,[(left+right)/2,0,wireZ],g)
 }
 for(const [index,g] of [[0,battery],[2,fixed]]){
  const d=blocks[index][2]-pinR,w=index?.394:.431
  for(const side of [-1,1]){
   section(g,side<0?-d:w,side<0?-w:d,.032,steel)
   section(g,side<0?-w:w-.094,side<0?-w+.094:w,index?.172:.194,index?porcelain:side<0?red:blue)
  }
 }
 section(battery,-.337,-.11,.184,amber)
 section(battery,-.11,.337,.184,ink)
 for(const s of [-1,1])box([.153,.037,.014],ice,[s*.547,.287,.118],battery)
 for(const s of [-1,1])box([.037,.058,.014],ice,[-.547,.287+s*.0475,.118],battery)
 const bands=[[teal,ink,gold],[mat('#703c24'),ink,ink],[mat('#703c24'),teal,ink],[red,ink,ink]][values[4]]
 const edges=[-.30,-.254,-.199,-.137,-.082,-.02,.035,.176,.231,.30]
 for(let j=1;j<edges.length;j++)section(fixed,edges[j-1],edges[j],.146,j%2?porcelain:j===8?gold:bands[j/2-1])
 const blade=named(group([-.531,0,.43],knife),'闸刀')
 blade.rotation.z=closed?0:.416
 blade.userData.value=1-closed
 blade.userData.slot=0
 named(soft([1.246,.112,.059],gold,[.531,0,.0295],blade,.026),'刀片')
 cyl('z',.086,.064,chrome,[0,0,.091],blade)
 soft([.281,.21,.19],closed?teal:red,[1.062,0,.154],blade,.046)
 for(const x of [-.073,0,.073])box([.023,.102,.009],ice,[1.062+x,0,.2535],blade)

 // The halfway mark on the 0–1.2 A scale is the simulated rating.
 // Keep the spindle and both end ticks on the flat dial land, clear
 // of the side terminals and the separate digital reading below.
 const pivot=-.23,arc=1.02
 soft([1.156,.772,.063],ink,[0,.067,.1425],dial,.008)
 for(let j=0;j<=24;j++){
  const a=arc*(j/12-1),h=j%4?.063:.112
  const tick=box([j%4?.016:.032,h,.016],j>12?warning:j===12?light:mint,
   [(.655-h/2)*Math.sin(a),pivot+(.655-h/2)*Math.cos(a),.182],dial)
  tick.rotation.z=-a
 }
 const pivotGroup=named(group([0,pivot,.208],dial),'电流指针')
 pivotGroup.rotation.z=arc*(1-current/rating)
 // A round heel turns on the pin between the spindle and its cap.
 const pointer=new T.Shape()
 pointer.moveTo(0,.572)
 pointer.absarc(0,0,.067,2*Math.PI/3,7*Math.PI/3,false).closePath()
 pointer.holes.push(new T.Path().absarc(0,0,.033,0,tau,true))
 shape(pointer,.019,current>rating?warning:light,[0,0,0],pivotGroup,0)
 cyl('z',.032,.019,chrome,[0,pivot,.208],dial)
 named(cyl('z',.069,.0245,chrome,[0,pivot,.18625],dial),'表轴')
 named(cyl('z',.069,.0285,chrome,[0,pivot,.23175],dial),'表轴帽')
 for(const [s,idx] of [[-1,0],[1,3]]){
  const name=order[s<0?0:1],{x,y}=sockets[name].position
  const [center,,d]=blocks[idx],outer=s*3.654
  const points=[point(center+s*(d+pinR)),point(outer)]
  if(Math.sign(x)===s)points.push(point(outer,y),point(x+s*.24,y))
  else points.push(point(outer,-.717),point(x,-.717),point(x,y-.24))
  wire('外接线'+name,s<0?points:points.reverse(),s<0?red:blue,1)
 }
 for(const g of modules)pack(g)
 circuitCopies(root)
 const update=circuitLights(root,animations,bead,dotPaint)
 update(0)
 return current?{root,update,stops}:{root,update,stops,duration:0}
}
