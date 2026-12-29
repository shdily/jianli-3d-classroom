import * as T from 'three'
import {makeKit,texture} from '../primitives.js'
import {workshop} from '../instrument-parts.js'

const parts=['空','导线','小灯泡 10 Ω','小灯泡 20 Ω','电阻 10 Ω','电阻 20 Ω']
const ohms=[Infinity,0,10,20,10,20]
const slots=[
 {name:'电源',options:['空','1.5 V','3 V','4.5 V']},
 {name:'总开关',options:['空','断开','闭合']},
 ...['干路','支路 A','支路 B'].map(name=>({name,options:parts}))
]
const lamp=part=>part===2||part===3
const unit=(value,suffix)=>value===null?'— '+suffix:Math.round((value+Number.EPSILON)*1e4)/1e4+' '+suffix
const amp=value=>unit(value,'A')
const volt=value=>unit(value,'V')
const watt=value=>unit(value,'W')

// The switch and main component feed A and B in parallel. Infinity is an
// empty socket. Never apply U/R to an ideal wire or I²R to an empty slot.
function circuit([cells,key,main,a,b]){
 const voltage=cells*1.5
 const [r,ra,rb]=[main,a,b].map(part=>ohms[part])
 const parallel=1/(1/ra+1/rb)
 const connected=cells>0&&key===2&&main!==0
 const trip=connected&&r+parallel===0
 const current=connected&&!trip?voltage/(r+parallel):0
 const splitVoltage=connected&&!trip?voltage-current*r:0
 function branch(resistance,other){
  if(!current)return 0
  if(resistance)return splitVoltage/resistance
  // Two ideal wires at the same potential have no unique current split.
  return other===0?null:current
 }
 const amps=[current,current,current,branch(ra,rb),branch(rb,ra)]
 const watts=[main,a,b].map((part,i)=>part>1?amps[i+2]**2*ohms[part]:0)
 return {voltage,current,trip,splitVoltage,amps,watts}
}

function solve(values){
 const [cells,key,main,a,b]=values
 const {voltage,current,trip,splitVoltage,amps,watts}=circuit(values)
 const readings=[['干路电流',amp(current)],['支路 A 电流',amp(amps[3])],
  ['支路 B 电流',amp(amps[4])],['总功率',watt(current*voltage)]]
 const show=(headline,detail)=>({headline,detail,readings})
 if(!cells)return show('等待接入电源','选一组低压电池。装好开关和干路元件，至少接通一条支路，最后闭合开关。')
 if(trip)return show('电源短路，保护已切断输出','导线直接连通了电源两极。读数显示断电后的状态。请断开开关，在干路接入灯泡或电阻。')
 if(!key)return show('开关位空着，电路断开','装上总开关。开关闭合时，两端金属触点相连。')
 if(key===1)return show('总开关断开','整个电路没有电流。'+(main===1&&(a===1||b===1)?'现在闭合会使电源短路，请先把干路导线换成灯泡。':'检查接线，确认电流会经过灯泡或电阻再闭合。'))
 if(!main)return show('干路断路','开关已闭合，但干路还少一个元件。试试接入一只小灯泡。')
 if(!a&&!b)return show('两条支路都断开了','支路接线柱间有 '+volt(voltage)+' 电压，但没有完整的电流路径。装上一只支路灯泡试试。')
 const powers=values.slice(2).flatMap((part,i)=>lamp(part)?[['干路灯','A 灯','B 灯'][i]+' '+watt(watts[i])]:[])
 const explain=(headline,detail)=>show(headline,detail+(powers.length?powers.join('，')+'。':''))
 if(a===1&&b===1)return explain('两条导线并联','干路元件两端电压为 '+volt(voltage)+'。理想导线的电阻都是零，无法确定各自分到的电流。')
 if(a===1||b===1){
  const wire=a===1?'A':'B',other=a===1?'B':'A'
  return explain(a&&b?'支路 '+other+' 被短接':'只有干路元件用电',
   '电流经过导线 '+wire+'，干路元件两端电压为 '+volt(voltage)+'。'+(a&&b?'支路 '+other+' 两端电压为零。':''))
 }
 if(!a||!b)return explain(main===1?'一条支路接通':'串联，电流处处相等',
  '电流只走支路 '+(a?'A':'B')+'。'+(main===1?'支路两端电压为 '+volt(voltage)+'。':'干路元件分得 '+volt(voltage-splitVoltage)+'，支路分得 '+volt(splitVoltage)+'。'))
 return explain(main===1?'并联，两条支路电压相等':'干路元件与并联部分串联',
  '两条支路的电压都是 '+volt(splitVoltage)+'。干路电流等于两条支路的电流之和。')
}

export const lab={
 title:'串并联电路',
 intro:'把两只相同的灯从串联换成并联。哪种接法更亮？再取下一只，看看另一只会怎样。',
 rule:'串联时电流相等，并联时电压相等。用 I = U / R 求电流，用 P = I²R 比较灯的亮度。光点沿电流方向移动。',
 limit:'电源电压恒定，导线电阻忽略不计，灯丝按定值电阻模拟。真实灯丝的电阻会随温度变化。请勿将真实电池短路。',
 source:['OpenStax《大学物理》电阻的串联和并联','https://openstax.org/books/college-physics-2e/pages/21-1-resistors-in-series-and-parallel'],
 slots,
 presets:[
  {name:'两灯并联',values:[2,2,1,2,2]},
  {name:'两灯串联',values:[2,2,2,2,0]},
  {name:'三灯混联',values:[3,2,2,2,3]},
  {name:'灯泡被短接',values:[2,2,2,2,1]},
  {name:'空台',values:[0,0,0,0,0]}
 ],
 solve,create
}

const red='#dc493a',blue='#167fb8',teal='#087978',ink='#183c4b',cream='#f5f0df'
const rail=3.46,postZ=.228,terminalFlat=.115,batteryFlat=.128,junctionFlat=.108
// x, y and half the distance between the two binding posts, on the panel.
const sockets=[[-2.18,1.33,.81],[0,1.33,.81],[2.18,1.33,.81],[0,-.01,1.1],[0,-1.33,1.1]]

// Both circuit boards keep one transform per charge for the current and
// direction, but submit all of the moving markers as one unpickable mesh.
export function circuitLights(parent,markers,geometry,paint){
 if(!markers.length)return ()=>{}
 const lights=new T.InstancedMesh(geometry,paint,markers.length),matrix=new T.Matrix4()
 lights.name='电流光点组'
 lights.instanceMatrix.setUsage(T.DynamicDrawUsage)
 lights.frustumCulled=false
 lights.raycast=()=>{}
 parent.add(lights)
 return t=>{
  for(const [i,{dot,path,phase,speed,length,lift}] of markers.entries()){
   // Stay a bead radius clear of both fittings, preserving speed per unit
   // length even on the short links on either side of a switch.
   const run=length-.152
   path.getPoint((.076+run*((phase+t*speed/run)%1))/length,dot.position)
   dot.position.z+=lift
   lights.setMatrixAt(i,matrix.makeTranslation(dot.position))
  }
  lights.instanceMatrix.needsUpdate=true
 }
}

// Reuse identical rigid pieces across slots. Preserve the original transforms
// on the pick layer, so the same key or terminal still receives the click.
export function circuitCopies(root){
 const groups=new Map()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.material.map||o.material.transparent||!o.layers.isEnabled(0))return
  if(o.name||o.parent.name==='灯座')return
  const key=o.geometry.uuid+o.material.uuid
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(o)
 })
 const inverse=root.matrixWorld.clone().invert()
 for(const set of groups.values()){
  if(set.length<2)continue
  const batch=new T.InstancedMesh(set[0].geometry,set[0].material,set.length)
  batch.name='同型固定件'
  set.forEach((o,i)=>{
   batch.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
   o.layers.set(1)
   o.userData.batchSource=true
  })
  batch.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const o of set)o.raycast(ray,hits)
  }
  root.add(batch)
 }
}

function create(values){
 const k=makeKit(),{root,group,soft,rod,cyl,mat,mesh}=k,{pack}=workshop(k)
 const {voltage,current,amps,trip,watts}=circuit(values)
 const panel=group([0,0,-.33])
 panel.rotation.set(-.22,.17,0,'YXZ')
 const brass=mat('#ebb464',1,.64,.24),steel=mat('#c5d7da',1,.58,.25)
 const light=k.basic('#ffed87'),animations=[],discs=new Map()
 let thread,collar
 function disc(parent,x,y,z,r,h,m,flatX=r,flatY=r){
  const key=[r,h,flatX,flatY].join('/')
  if(!discs.has(key)){
   const cut=flatX<r||flatY<r
   const g=new T.CylinderGeometry(r,r,h,cut?48:r<.1?18:32)
   if(cut){
    const p=g.attributes.position
    for(let j=0;j<p.count;j++){
     p.setX(j,T.MathUtils.clamp(p.getX(j),-flatX,flatX))
     p.setZ(j,T.MathUtils.clamp(p.getZ(j),-flatY,flatY))
    }
    g.computeVertexNormals()
   }
   discs.set(key,g)
  }
  const o=mesh(discs.get(key),m,[x,y,z],parent)
  o.rotation.x=Math.PI/2
  return o
 }
 function print(parent,text,x,y,z,width,height,color){
  if(typeof document==='undefined')return
  const map=texture(Math.round(120*width/height),120,(ctx,w,h)=>{
   ctx.fillStyle=color
   ctx.textAlign='center'
   ctx.textBaseline='middle'
   ctx.font='bold 84px "Microsoft YaHei", sans-serif'
   ctx.fillText(text,w/2,h*.53,w-4)
  })
  const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  mesh(new T.PlaneGeometry(width,height),m,[x,y,z],parent)
 }
 function screw(parent,x,y,z,r){
  disc(parent,x,y,z,r,.042,steel)
  k.box([1.33*r,.021,.007],ink,[x,y,z+.0245],parent).rotation.z=.6
 }
 // Two milled flats take the wires cleanly. A branching terminal also
 // needs matching lands above and below the horizontal connection.
 function post(parent,x,y,branch=false){
  if(branch)disc(parent,x,y,.152,.125,.26,brass,junctionFlat,junctionFlat).name='分支接点'
  else disc(parent,x,y,.214,.133,.146,brass,terminalFlat,batteryFlat).name='接线柱'
 }

 soft([7.69,4.31,.23],ink,[0,0,-.17],panel,.11)
 soft([7.58,4.2,.055],'#4c8890',[0,0,-.0275],panel,.026)
 soft([7.46,4.08,.022],'#144754',[0,0,.011],panel,.011)
 for(const x of [-3.58,3.58])for(const y of [-1.85,1.85]){
  screw(panel,x,y,.043,.079)
  disc(panel,x,y,-.31,.144,.05,'#172c38')
  disc(panel,x,y,-.345,.069,.02,steel)
 }

 // Each cable and its current markers use precisely the same path. Corners
 // are rounded only on the exterior rails, away from the removable modules.
 function cable(points,color,flow,offset=0){
  const route=new T.CurvePath()
  let last=points[0]
  for(let i=1;i<points.length;i++){
   const end=points[i]
   if(i<points.length-1){
    const before=end.clone().lerp(last,.22/end.distanceTo(last))
    const after=end.clone().lerp(points[i+1],.22/end.distanceTo(points[i+1]))
    route.add(new T.LineCurve3(last,before))
    route.add(new T.QuadraticBezierCurve3(before,end,after))
    last=after
   }else route.add(new T.LineCurve3(last,end))
  }
  const length=route.getLength()
  const wire=mesh(new T.TubeGeometry(route,route.curves.length>1?48:4,.046,12),color,undefined,panel)
  wire.name='绝缘导线'
  if(!flow)return
  const count=Math.ceil(length/.69)
  for(let i=0;i<count;i++){
   const dot=group(undefined,panel)
   dot.name='电流方向'
   dot.userData.current=flow
   animations.push({dot,path:route,phase:offset+i/count,speed:flow*3.6,length,lift:0})
  }
 }
 const xy=(x,y)=>new T.Vector3(x,y,postZ)
 const pin=(index,sign)=>{
  const [x,y,d]=sockets[index]
  return xy(x+sign*(d+terminalFlat),y)
 }
 const [,top]=sockets[0],[,mid]=sockets[3],[,low]=sockets[4]
 cable([pin(0,1),pin(1,-1)],red,current,.28)
 cable([pin(1,1),pin(2,-1)],red,current,.5)
 cable([pin(2,1),xy(rail,top),xy(rail,mid+junctionFlat)],red,current)
 cable([xy(rail-junctionFlat,mid),pin(3,1)],red,amps[3])
 cable([xy(rail,mid-junctionFlat),xy(rail,low),pin(4,1)],red,amps[4])
 cable([pin(3,-1),xy(-rail+junctionFlat,mid)],blue,amps[3])
 cable([pin(4,-1),xy(-rail,low),xy(-rail,mid-junctionFlat)],blue,amps[4])
 cable([xy(-rail,mid+junctionFlat),xy(-rail,top),pin(0,-1)],blue,current)
 for(const sign of [-1,1]){
  post(panel,sign*rail,mid,true)
  screw(panel,sign*rail,mid,.303,.098)
 }
 for(const i of [3,4]){
  const [,y]=sockets[i]
  print(panel,amp(amps[i]),2.34,y+.29,.026,1.72,.318,'#ffdec3')
  print(panel,slots[i].name,-2.34,y+.29,.026,1.6,.318,'#a6e7ec')
 }

 function battery(g,cells){
  const radius=cells===1?.225:cells===2?.153:.105
  // Alternate the cells. Insulating end pieces keep the contact tabs apart,
  // with the series links housed inside the battery holder.
  for(const sign of [-1,1]){
   const h=radius-.056
   soft([.054,.68,h],ink,[sign*.644,.045,.141+h/2],g,.013)
   k.box([.146,.034,.018],sign>0?red:ink,[sign*.823,.35,.15],g)
   if(sign>0)for(const s of [-1,1])k.box([.034,.056,.018],red,[.823,.35+s*.045,.15],g)
  }
  for(let i=0;i<cells;i++){
   const y=(2*i+1-cells)*(radius+.014)+.045,z=.141+radius
   const direction=i%2?-1:1
   const cell=(l,r,rad,m)=>rod([l*direction,y,z],[r*direction,y,z],rad,m,g)
   cell(-.596,.21,radius,'#234458')
   cell(.241,.277,radius,'#234458')
   cell(.277,.575,radius,'#ff9244')
   cell(.21,.241,radius,cream)
   cell(-.617,-.596,radius*.93,steel)
   cell(.575,.617,radius*.48,steel)
   // Separate brass tabs rest on the two insulating rails. Only alternate
   // neighbouring terminals are joined by a series strap.
   for(const sign of [-1,1])soft([.054,1.6*radius,.119],brass,[sign*.644,y,z+.0035],g,.013)
   if(i+1<cells)k.box([.035,.4*radius+.028,.034],brass,[direction*.644,y+radius+.014,z+.021],g)
  }
  for(const s of [-1,1]){
   const y=s<0&&cells>1?-.186:cells===3&&s>0?.244:.186
   const side=s>0&&cells===2?-1:s
   const height=radius+.024
   k.box([.032,.036,height],brass,[side*.687,y,.141+height/2],g)
   // With two cells both free ends are on the left. The insulated return
   // crosses inside the holder, emerging at the positive terminal.
   if(side!==s)k.box([.032,.036,.054],brass,[s*.687,y,.168],g)
   k.box([.107,.036,.025],brass,[s*.7565,y,.168],g)
   const run=Math.abs(y)-.018-batteryFlat
   k.box([.037,run,.025],brass,[s*.81,Math.sign(y)*(batteryFlat+run/2),.168],g)
  }
 }
 function knife(g,closed){
  for(const s of [-1,1]){
   soft([.445,.19,.165],brass,[s*.4725,0,.2235],g,.03)
   disc(g,s*.39,0,.326,.114,.04,brass)
  }
  const blade=group([-.39,0,.395],g)
  blade.rotation.z=closed?0:.49
  soft([1.04,.172,.098],brass,[.40,0,0],blade,.039)
  soft([.37,.292,.239],closed?teal:red,[.78,0,.168],blade,.067)
  for(const x of [.70,.78,.86])soft([.04,.206,.018],cream,[x,0,.293],blade,.008)
  screw(g,-.39,0,.466,.081)
 }
 function resistor(g,part,d){
  const height=.315
  for(const s of [-1,1]){
   const run=d-terminalFlat-.45
   const path=new T.CatmullRomCurve3([0,.14,.28,.72,.86,1].map(t=>
    new T.Vector3(s*(.45+run*t),0,t<.5?height:postZ)))
   mesh(new T.TubeGeometry(path,18,.027,12),steel,undefined,g).name='电阻引线'
   rod([s*.31,0,height],[s*.45,0,height],.155,'#edd097',g)
  }
  const bands=[part===4?'#703620':red,'#1e2732','#1e2732',brass]
  const edges=[-.31,-.289,-.225,-.149,-.085,-.009,.055,.217,.281,.31]
  for(let i=1;i<edges.length;i++){
   const m=i%2?'#edd097':bands[i/2-1]
   rod([edges[i-1],0,height],[edges[i],0,height],.13,m,g)
  }
 }
 function bulb(g,power,d){
  const level=Math.sqrt(power/(4.5**2/10))
  const span=d-terminalFlat-.27
  for(const s of [-1,1])soft([span,.101,.052],brass,[s*(span/2+.27),0,.167],g,.018)
  const base=.218
  disc(g,0,-.013,(.141+base)/2,.284,base-.141,ink,.27).name='灯座底盘'
  const socket=group([0,-.06,.313],g)
  socket.name='灯座'
  socket.rotation.x=1.12
  // Loft the shoulder between the flat mounting disc and the tilted
  // threaded shell. The top rim matches the shell's 64-sided footprint.
  if(!collar){
   socket.updateMatrix()
   const fromPanel=socket.matrix.clone().invert(),p=new T.Vector3()
   collar=new T.CylinderGeometry(.191,.245,1,64,2)
   const pos=collar.attributes.position
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i)
    if(p.y<0)p.set(p.x,-.013-p.z,base).applyMatrix4(fromPanel)
    else if(p.y===0)p.multiplyScalar(.201/.218).setY(.046)
    else p.y=.0565
    pos.setXYZ(i,p.x,p.y,p.z)
   }
   collar.computeVertexNormals()
  }
  mesh(collar,ink,undefined,socket)
  cyl(.182,.191,.2245,brass,[0,.16875,0],socket)
  // One helical thread follows the taper, clear of the bulb envelope.
  if(!thread){
   const helix=new T.Curve()
   helix.getPoint=(t,p=new T.Vector3())=>{
    const a=8*Math.PI*t,y=.075+.19*t,r=.202-.009*(y-.0565)/.2245
    return p.set(r*Math.cos(a),y,r*Math.sin(a))
   }
   thread=new T.TubeGeometry(helix,112,.011,8)
  }
  mesh(thread,steel,undefined,socket)
  const glass=mat(power?'#ffc456':'#b3dbec',.21+level*.49,.08,.15)
  glass.emissive.set('#ffac35')
  glass.emissiveIntensity=level**1.5*1.8
  const profile=[[.16,.281],[.17,.339],[.208,.39],[.294,.46],[.34,.56],[.35,.66],[.334,.751],[.29,.842],[.225,.913],[.135,.965],[.065,.983],[0,.989]]
  const shell=mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40),glass,undefined,socket)
  shell.name='灯泡'
  shell.userData.watts=power
  for(const sign of [-1,1])rod([sign*.066,.276,0],[sign*.16,.653,0],.015,steel,socket)
  const filament=power?k.basic('#fffad4'):ink
  const coil=Array.from({length:11},(_,j)=>[(j-5)*.032,.653+(j%2)*.064,0])
  k.tube(coil,.018,filament,socket)
  if(power&&typeof document!=='undefined'){
   const glow=k.glow([0,.66,0],'#ffad3c',1.23+.7*level,socket)
   glow.material.opacity=.05+.94*level
   glow.raycast=()=>{}
  }
 }

 sockets.forEach(([x,y,d],i)=>{
  const part=values[i],g=group([x,y,0],panel)
  g.name=slots[i].name
  g.userData.slot=i
  const width=d*2+.415
  soft([width,1.17,.067],part?'#89acb0':'#527481',[0,-.058,.0555],g,.033)
  soft([width-.045,1.125,.052],part?cream:'#275364',[0,-.058,.115],g,.025).name='插座面板'
  for(const s of [-1,1]){
   post(g,d*s,0)
   disc(g,d*s,0,.302,.112,.03,i>=3||i===0?s>0?red:blue:ink)
   screw(g,d*s,0,.338,.078)
  }
  const value=i===0?volt(voltage):slots[i].options[part]
  const caption=(i<3?g.name+'  ':'')+(part?value:'空位')
  print(g,caption,0,-.45,.145,width-.16,.253,part?ink:'#b7e6eb')
  if(!part){
   for(const size of [[.31,.055,.018],[.055,.31,.018]])soft(size,'#a1cccf',[0,0,.155],g,.009)
  }else if(i===0)battery(g,part)
  else if(i===1)knife(g,part===2)
  else if(part===1){
   const end=d-terminalFlat
   const turn=[[-end,0,postZ],[-end+.07,0,postZ],[-end+.14,0,postZ],[-end*.54,.116,.29]]
   const path=[...turn,[0,.157,.32],...turn.slice().reverse().map(([x,y,z])=>[-x,y,z])]
   const jumper=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),36,.055,12),trip?red:teal,undefined,g)
   jumper.name='跨接导线'
  }else if(lamp(part))bulb(g,watts[i-2],d)
  else resistor(g,part,d)
  pack(g)
 })
 pack(panel)
 circuitCopies(panel)
 const update=circuitLights(panel,animations,current&&new T.SphereGeometry(.068,14,10),light)
 update(0)
 return {root,update,duration:animations.length?Infinity:0}
}
