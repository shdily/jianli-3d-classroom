import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {workshop,named,tau} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const teeth=[0,12,16,18,24],laps=[1,2,3,4,6],period=2.4
const directions=['顺时针','逆时针']
const names=['主动轮','中间轮','从动轮']
const slots=[
 ...names.map((name,i)=>({
  name:name+'齿数',options:teeth.map(n=>n?n+' 齿':i===1?'不装中间轮':'空')
 })),
 {name:'主动轮转向',options:directions},
 {name:'主动轮圈数',options:laps.map(n=>n+' 圈')}
]
const round=n=>Math.round(n*100)/100
const turns=n=>round(n)+' 圈'
const motion=n=>(round(n)===n?'转 ':'约转 ')+turns(n)
function measure(values){
 const counts=values.slice(0,3).map(i=>teeth[i])
 const steps=counts[0]*laps[values[4]],direction=values[3]
 const amounts=counts.map(n=>n?steps/n:0)
 const sense=[direction,1-direction,counts[1]?direction:1-direction]
 return {counts,steps,amounts,sense}
}
function solve(values){
 const {counts,steps,amounts,sense}=measure(values)
 const [a,b,c]=counts
 const readings=amounts.map((n,i)=>[names[i],turns(n)])
 const out=c?steps?directions[sense[2]]:'静止':'—'
 readings.push(['从动轮转向',out])
 const show=(headline,detail)=>({headline,detail,readings})
 if(!a)return show('等你装上主动轮',c?'青色从动轮已经就位。装上橙色主动轮，看看它会往哪边转。':'先选一个橙色主动轮，再给它配一个青色从动轮。没有主动轮，其他轮也不会转。')
 const drive='主动轮转 '+turns(amounts[0])+'，一共走过 '+steps+' 个齿。'
 if(!c)return show(b?'主动轮带着中间轮转':'只有主动轮在转',
  drive+(b?'紫色中间轮'+directions[sense[1]]+motion(amounts[1])+'。':'')+'装上从动轮，试试它会往哪边转。')
 return show((b?'首尾同向':'两轮反向')+'，从动轮'+out+'转',
  drive+'从动轮每圈有 '+c+' 个齿，所以'+motion(amounts[2])+'。'+
  (b?'中间轮让转向变了两次。':'两轮直接咬合，转向变了一次。'))
}

export const lab={
 title:'齿轮工坊',
 intro:'从正面看，橙色主动轮带着青色从动轮转。盯住从十二点出发的亮点，数一数它们各转了几圈。加一个紫色中间轮，什么会变？',
 rule:'相邻的两个齿轮向相反的方向转。一个轮子走过一个齿，另一个也走过一个齿。用主动轮的齿数乘它转的圈数，再除以从动轮的齿数，就知道从动轮转了几圈。',
 limit:'同一排齿轮的齿距相等，换轮时自动调整轴距和显示比例。不装中间轮时，首尾直接咬合。主动轮每圈用 2.4 秒，忽略起停过程和换向时的间隙。面板显示结束时的总圈数，最多保留两位小数。未安装的轮按 0 圈记。',
 source:['马萨诸塞大学阿默斯特分校《齿轮的速度与转矩》','https://make.cs.umass.edu/uc/gears.html'],
 slots,presets:[
  {name:'小轮带大轮',values:[1,0,4,0,2]},
  {name:'加个中间轮',values:[1,3,4,0,2]},
  {name:'大轮带小轮',values:[4,0,1,0,1]},
  {name:'反过来转',values:[2,4,2,1,2]},
  {name:'空台',values:[0,0,0,0,0]}
 ],
 solve,create
}

const polar=(r,a)=>new T.Vector2(r*Math.cos(a),r*Math.sin(a))
// Standard external involutes. The 25° pressure angle keeps the 12-tooth
// pinion above the undercut limit. Below the base circle use radial relief.
// https://www.cs.cmu.edu/~rapidproto/mechanisms/chpt7.html §7.3
function outline(n,m,offset){
 const alpha=25*Math.PI/180,r=m*n/2,base=r*Math.cos(alpha)
 const root=r-1.25*m,tip=r+m,pitch=tau/n
 const half=pitch/4+Math.tan(alpha)-alpha
 const flank=[]
 const end=Math.sqrt((tip/base)**2-1)
 for(let i=0;i<=12;i++){
  const t=end*i/12
  flank.push([base*Math.hypot(1,t),half-t+Math.atan(t)])
 }
 const points=[]
 for(let i=0;i<n;i++){
  const a=i*pitch+offset
  points.push(polar(root,a-half))
  for(const [d,w] of flank)points.push(polar(d,a-w))
  points.push(polar(tip,a))
  for(let j=flank.length-1;j>=0;j--)points.push(polar(flank[j][0],a+flank[j][1]))
  points.push(polar(root,a+half),polar(root,a+pitch/2))
 }
 return new T.Shape(points)
}

const deck=-1.60,beam=1.955,axle=.01,z=.28,thick=.32
const shaft=.105,bore=.107
function create(values){
 const {counts,amounts,sense}=measure(values)
 const k=makeKit(),{root}=k
 const {group,box,soft,mat,basic,steel,chrome,gold,white,rubber,cyl,shape,bolt,text,pack}=workshop(k)
 const tag=(o,i)=>{o.userData.slot=i;return o}
 const navy=mat('#173651',1,.4,.3),marine=mat('#126782',1,.32,.28),ink=mat('#0a1d36')
 const tints=['#ff8128','#9965ec','#00b79d']
 const enamel=tints.map(c=>mat(c,1,.28,.31))
 const light=['#ffbe68','#d2acff','#66ffe5','#c5edff','#fff3cb']
 const bright=light.map(c=>basic(c)),lamp=basic('#fffbd2')
 // Use the same angular subdivisions as the shaft. Profiles shared by
 // multiple wheels can keep independent rotations and picking groups.
 const profiles=new Map()
 function fitted(key,build,color,p,parent){
  if(!profiles.has(key))profiles.set(key,build())
  return k.mesh(profiles.get(key),color,p,parent)
 }
 function sleeve(ri,ro,h,color,p,parent){
  const points=[[ri,-h/2],[ro,-h/2],[ro,h/2],[ri,h/2],[ri,-h/2]]
  return fitted([ri,ro,h].join(),()=>new T.LatheGeometry(points.map(a=>new T.Vector2(...a)),48).rotateX(Math.PI/2),color,p,parent)
 }
 function ring(r,w,color,face,parent){
  const segments=r<.2?48:r<.95?72:96
  const center=face+Math.sign(face)*w*Math.cos(Math.PI/6)
  return fitted('ring'+r,()=>new T.TorusGeometry(r,w,6,segments),color,[0,0,center],parent)
 }
 // Reuse a single coloured bezel for all five keys and a second,
 // two-sided version for the direction markers. Picking stays local.
 const finish=mat('#ffffff',1,.27,.29)
 finish.vertexColors=true
 function bezel(parent,double=false){
  fitted(double?'direction':'key',()=>{
   const layers=[]
   function add(w,h,d,depth,color){
    const g=new RoundedBoxGeometry(w,h,d,1,d/2).translate(0,0,depth)
    const data=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<data.length;i+=3)color.color.toArray(data,i)
    g.setAttribute('color',new T.BufferAttribute(data,3))
    layers.push(g)
   }
   if(double)for(const s of [-1,1]){
    const p=s>0?0:-.384
    add(1.209,.486,.052,p+s*.026,marine)
    add(1.142,.421,.022,p+s*.063,ink)
   }
   else{
    add(1.43,.455,.058,.029,marine)
    add(1.376,.394,.024,.07,ink)
   }
   const result=mergeGeometries(layers)
   for(const layer of layers)layer.dispose()
   return result
  },finish,[0,0,0],parent)
 }
 // A recessed hexagonal socket with a flat floor and a bevel on its lip.
 const recess=.055,bevel=.005
 // Extrusion offsets each flat by the bevel, not each corner.
 const floorRadius=recess-bevel/Math.cos(Math.PI/6)
 const socket=()=>{
  const wall=new T.Shape(),hole=new T.Path()
  for(let j=0;j<6;j++){
   const a=tau*j/6
   const p=polar(.139,a),q=polar(recess,-a)
   if(j){wall.lineTo(p.x,p.y);hole.lineTo(q.x,q.y)}
   else{wall.moveTo(p.x,p.y);hole.moveTo(q.x,q.y)}
  }
  wall.closePath();hole.closePath();wall.holes.push(hole)
  return new T.ExtrudeGeometry(wall,{depth:.049,bevelEnabled:true,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel}).translate(0,0,bevel)
 }
 function cap(rotor,front,i){
  const sign=front?1:-1,base=front?.254:-.766-z
  const nut=fitted('nut',socket,chrome,[0,0,base],rotor)
  if(!front)nut.rotation.y=Math.PI
  named(nut,(front?'螺帽':'轴尾螺帽')+i)
  cyl('z',floorRadius,.025,ink,[0,0,base+sign*.0125],rotor,floorRadius,6).rotateY(Math.PI/6)
 }
 // The shop bolt points along its local Z axis. Build out from the
 // mounting face, seating each layer on the one immediately below it.
 function fasten(point,parent,r,axis){
  const fastener=bolt(point,parent,r,axis)
  let depth=0
  for(const layer of fastener.children){
   const h=layer.geometry.parameters.height
   layer.position.z=depth+h/2
   depth+=h
  }
 }
 const frame=group(),pedestals=group()
 named(soft([7.86,.54,1.93],navy,[0,deck-.31,0],frame,.083),'底座')
 named(soft([7.8,.04,1.88],marine,[0,deck-.02,0],frame,.02),'台面')
 named(soft([7.64,.115,.684],steel,[0,deck+.0575,-.51],frame,.024),'轴座滑轨')
 named(soft([7.63,.597,.384],navy,[0,beam,-.51],frame,.072),'转向横梁')
 for(const s of [-1,1]){
  for(const t of [-1,1])cyl('y',.188,.112,rubber,[s*3.45,deck-.636,t*.665],frame)
  const bottom=deck+.115,top=beam-.597/2
  soft([.294,top-bottom,.352],marine,[s*3.60,(bottom+top)/2,-.51],frame,.035)
  box([.065,top-bottom-.16,.018],steel,[s*3.60,(bottom+top)/2,-.325],frame)
  fasten([s*3.60,beam,-.318],frame,.085)
  const rear=group([s*3.60,beam,-.702],frame)
  rear.rotation.y=Math.PI
  fasten([0,0,0],rear,.085)
  box([.098,top-bottom-.16,.018],steel,[s*3.60,(bottom+top)/2,-.695],frame)
  fasten([s*3.562,deck,.623],frame,.072,'y')
 }
 pack(frame)
 const captions=counts.map((n,i)=>['主','中','从'][i]+(n?' '+n+' 齿':' 空'))
 captions.push(directions[values[3]],turns(laps[values[4]]))
 for(const [i,label] of captions.entries()){
  const key=tag(named(group([(i-2)*1.52,deck-.31,.965]),slots[i].name),i)
  bezel(key)
  box([.057,.232,.014],bright[i],[-.57,0,.089],key)
  text(label,1.001,.294,[.054,0,.087],key,light[i])
 }

 // Fixed arrow plaques let the moving lights start at the same clock mark,
 // even when a tooth on one wheel faces a gap on its neighbour.
 function arrow(x,i){
  const panel=tag(named(group([x,beam,-.318]),'转向牌'+i),3)
  const rear=group([0,0,-.384],panel)
  bezel(panel,true)
  // A stationary index projects from underneath the beam, clear of
  // the largest tooth tip. It lines up with the moving light at zero.
  box([.125,.048,.839],steel,[0,-.3225,.3015],panel)
  const index=new T.Shape([[-.081,0],[.081,0],[0,-.097]].map(p=>new T.Vector2(...p)))
  named(shape(index,.052,bright[i],[0,-.3465,.695],panel,0),'零位标'+i)
  if(!amounts[i]){
   for(const s of [-1,1]){
    box([.072,.234,.018],bright[i],[s*.083,0,.083],panel)
    box([.072,.234,.018],bright[i],[s*.083,0,-.083],rear)
   }
   pack(panel)
   return
  }
  const arc=new T.Shape()
  arc.moveTo(-.45,-.065)
  arc.quadraticCurveTo(-.11,.247,.25,.024)
  arc.lineTo(.201,.159)
  arc.lineTo(.465,-.134)
  arc.lineTo(.079,-.099)
  arc.lineTo(.18,-.039)
  arc.quadraticCurveTo(-.12,.137,-.393,-.13)
  arc.closePath()
  const marker=named(shape(arc,.017,bright[i],[0,0,.0825],panel,0),'转向箭头'+i)
  if(sense[i])marker.rotation.y=Math.PI
  const back=marker.clone()
  back.name='背面箭头'+i
  back.position.z=-.0825
  rear.add(back)
  pack(panel)
 }

 function mount(x,i){
  const post=tag(named(group([x,axle,0],pedestals),'支架'+i),i)
  const bottom=deck+.115-axle
  soft([.986,.17,.572],marine,[0,bottom+.085,-.51],post,.03)
  for(const s of [-1,1])fasten([s*.379,bottom+.17,-.51],post,.06,'y')
  const foot=bottom+.17
  const upright=new T.Shape(),passage=new T.Path()
  upright.moveTo(-.284,foot);upright.lineTo(.284,foot)
  upright.lineTo(.284,-.332);upright.lineTo(.314,-.223)
  upright.absarc(0,0,.314,0,Math.PI,false)
  upright.lineTo(-.314,-.223);upright.lineTo(-.284,-.332);upright.closePath()
  passage.absarc(0,0,bore,0,tau,true);upright.holes.push(passage)
  named(fitted('post',()=>new T.ExtrudeGeometry(upright,{depth:.35,curveSegments:24,bevelEnabled:false}).translate(0,0,-.175),
   navy,[0,0,-.51],post),'贯通轴座'+i)
  box([.192,-bottom-.54,.026],enamel[i],[0,bottom/2-.06,-.322],post)
  named(sleeve(bore,.314,.092,steel,[0,0,-.289],post),'轴承座'+i)
  named(sleeve(bore,.267,.174,marine,[0,0,-.156],post),'轴承'+i)
  named(sleeve(bore,.212,.038,gold,[0,0,-.05],post),'轴承盖'+i)
  named(sleeve(bore,.274,.044,steel,[0,0,-.707],post),'后轴承座'+i)
  named(sleeve(bore,.17,.015,gold,[0,0,-.7365],post),'后轴承盖'+i)
  const rear=group([0,0,-.729],post)
  rear.rotation.y=Math.PI
  for(let j=0;j<4;j++){
   const p=polar(.224,(j+.5)*tau/4)
   cyl('z',.026,.019,ink,[p.x,p.y,.0095],rear,.026,6)
   cyl('z',.013,.003,steel,[p.x,p.y,.0205],rear,.013,6)
  }
  for(const s of [-1,1]){
   box([.042,-foot-.326,.063],marine,[s*.186,(foot-.326)/2,-.7165],post)
   box([.12,.061,.089],steel,[s*.379,bottom+.0305,-.8405],post)
  }
  pack(post)
 }

 // Keep a common module and centre distance for every pair on this rail.
 // All tooth counts are even, so the gap offset alternates by half a pitch.
 const total=counts.reduce((a,b)=>a+b)
 const m=Math.min(.163,2.95/(Math.max(...counts)+2),7.22/(total+2))
 const wheels=[]
 function wheel(x,i,n){
  const rotor=tag(named(group([x,axle,z]),'转轮'+i),i)
  const phase=wheels.length%2?Math.PI/n:0
  const profile=outline(n,m,phase),rootR=(n/2-1.25)*m
  const cut=(x,y,r)=>{
   const hole=new T.Path()
   hole.absarc(x,y,r,0,tau,true)
   profile.holes.push(hole)
  }
  cut(0,0,bore)
  // Six through-holes, centred between the hub and the raised rim.
  const radius=(rootR+.117)/2,holeR=Math.min(.38*radius,(rootR-.37)/2)
  for(let j=0;j<6;j++){
   const p=polar(radius,j*tau/6)
   cut(p.x,p.y,holeR)
  }
  named(fitted('plate'+n+'-'+phase,()=>new T.ExtrudeGeometry(profile,{depth:thick,curveSegments:20,bevelEnabled:false})
   .translate(0,0,-thick/2),enamel[i],[0,0,0],rotor),'齿盘'+i)
  // The rear extension runs through the bored pedestal, ending behind
  // a thrust washer. Both retaining sockets turn with the same shaft.
  named(cyl('z',shaft,.869,chrome,[0,0,.0995-z],rotor),'轮轴'+i)
  named(cyl('z',shaft,.431,chrome,[0,0,-.5505-z],rotor),'轴尾'+i)
  named(sleeve(shaft,.151,.021,enamel[i],[0,0,-.7555-z],rotor),'后压套'+i)
  named(sleeve(shaft,.163,.151,gold,[0,0,.0445-z],rotor),'轴肩'+i)
  named(sleeve(shaft,.207,.063,navy,[0,0,.1915],rotor),'轮毂盖'+i)
  ring(.177,.014,steel,.223,rotor)
  named(sleeve(shaft,.144,.031,gold,[0,0,.2385],rotor),'压套'+i)
  cap(rotor,true,i);cap(rotor,false,i)
  for(const s of [-1,1]){
   sleeve(rootR-.076,rootR-.029,.017,navy,[0,0,s*.1685],rotor)
   ring(rootR-.052,.009,bright[i],s*.177,rotor)
   // Radial witnesses are keyed to the tooth centres, including the
   // alternate half-pitch used by an idler.
   for(let j=0;j<n;j++){
    const a=phase+j*tau/n,p=polar(rootR-.017,a)
    box([.017,.028,.004],bright[i],[p.x,p.y,s*.162],rotor).rotation.z=a
   }
  }
  const dot=rootR-.169,length=dot-.21-.081
  const trace=tag(named(group([0,0,thick/2],rotor),'示踪标'+i),4)
  // The upper cutouts are centred at ±radius/2. Seat the entire tracer
  // on the web between them, even on small wheels in mixed-size trains.
  const halfWidth=Math.min(.066,radius/2-holeR-.004)
  const pointer=new T.Shape(),a=Math.acos(halfWidth/.091)
  pointer.moveTo(-halfWidth,.21)
  pointer.lineTo(halfWidth,.21)
  pointer.absarc(0,dot,.091,-a,Math.PI+a,false)
  pointer.closePath()
  shape(pointer,.03,ink,[0,0,.015],trace,0)
  box([.064,length,.01],white,[0,.21+length/2,.035],trace)
  named(cyl('z',.065,.022,lamp,[0,dot,.041],trace),'亮点'+i)
  pack(rotor)
  wheels.push({rotor,angle:tau*amounts[i]*(sense[i]?1:-1)})
 }
 let x=-total*m/2
 for(const [i,n] of counts.entries()){
  if(!n)continue
  x+=n*m/2
  mount(x,i)
  arrow(x,i)
  wheel(x,i,n)
  x+=n*m/2
 }
 // Only the fixed supports share draw calls. Their individual slot
 // targets stay on the picking layer, independent of wheel rotations.
 if(wheels.length>1)batchRigidParts(k,pedestals)
 const duration=period*amounts[0]
 function update(t){
  const progress=duration?T.MathUtils.clamp(t/duration,0,1):0
  for(const {rotor,angle} of wheels)rotor.rotation.z=progress*angle
 }
 update(0)
 return {root,update,duration}
}
