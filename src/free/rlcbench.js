import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {named,rad,tau,workshop} from '../instrument-parts.js'

const resistors=[0,10,20,40,80],inductors=[0,50,100,200,400],capacitors=[0,10,20,40,80]
const supplies=[0,3,6,9,12],rates=[100,125,200,250,400,500,625,800,1000]
const slots=[
 {name:'电阻 R',options:resistors.map(x=>x?x+' Ω':'未装电阻')},
 {name:'电感 L',options:inductors.map(x=>x?x+' mH':'未装电感')},
 {name:'电容 C',options:capacitors.map(x=>x?x+' μF':'未装电容')},
 {name:'电源电压 U',options:supplies.map(x=>x?x+' V':'断电')},
 {name:'角频率 ω',options:rates.map(x=>x+' rad/s')}
]
const span=2*tau/500,round=n=>Math.round(1000*n)/1000
const cosine=a=>Math.abs(Math.cos(a))<1e-12?0:Math.cos(a)

// Progress always covers the same physical interval. Use the current
// as phase reference, with positive voltage lead for net inductance.
export function measure([r,l,c,v,w],p=0){
 const R=resistors[r],L=inductors[l]/1000,C=capacitors[c]/1e6,U=supplies[v],omega=rates[w]
 const t=T.MathUtils.clamp(p,0,1)*span,theta=omega*t
 const base={R,L,C,U,omega,t,theta,f:omega/tau}
 if(!R||!L||!C)return {...base,assembled:false,duration:0}
 // Compute both reactances from the integer dial settings. This preserves
 // exact cancellation at resonant settings before any display rounding.
 const XL=omega*inductors[l]/1000,XC=1e6/(omega*capacitors[c]),X=XL-XC
 const Z=Math.hypot(R,X),I=U/Z,phi=Math.atan2(X,R),P=U*U*R/(R*R+X*X)
 const omega0=1/Math.sqrt(L*C),f0=omega0/tau,Q=Math.sqrt(L/C)/R
 const u=U?Math.SQRT2*U*cosine(theta+phi):0,i=I?Math.SQRT2*I*cosine(theta):0
 return {...base,assembled:true,XL,XC,X,Z,I,phi,P,omega0,f0,Q,UR:I*R,UL:I*XL,UC:I*XC,
  u,i,duration:U?8:0}
}
function solve(values){
 const {R,L,C,U,XL,XC,X,Z,I,phi,P,f,f0,Q,assembled}=measure(values)
 const readings=[
  ['阻抗模',assembled?round(Z)+' Ω':'—'],
  ['电流有效值',assembled?round(I)+' A':'—'],
  ['相位差',assembled&&U?round(phi/rad)+'°':'—'],
  ['有功功率',assembled?round(P)+' W':'—']
 ]
 if(!assembled){
  const missing=[!R&&'电阻',!L&&'电感',!C&&'电容'].filter(Boolean)
  return {readings,headline:'待装配',detail:'请装上'+missing.join('、')+'，接成完整的串联回路。'}
 }
 const detail='频率 f＝'+round(f)+' Hz，谐振频率 f₀＝'+round(f0)+' Hz，品质因数 Q＝'+round(Q)+
  '。感抗为 '+round(XL)+' Ω，容抗为 '+round(XC)+' Ω。'
 if(!U)return {readings,headline:'电源已断开',detail:detail+'阻抗按所选角频率计算。没有稳态电流，无法比较电压与电流的相位。'}
 const headline=X>0?'感性，电压超前电流':X<0?'容性，电压滞后电流':'串联谐振，电压与电流同相'
 return {readings,headline,detail:detail+(X?'电抗之差为 '+round(X)+' Ω。':'两种电抗抵消，此时阻抗模最小。')}
}
export const lab={
 title:'串联谐振台',
 intro:'拖动金色手柄换角频率，点元件或俯视按键换参数。左图黄点表示当前功率占谐振功率的比例，虚线标出一半。右侧橙色表示源电压，青色表示电流。比较两条曲线的峰值时刻。',
 rule:'感抗 Xʟ＝ωL，容抗 Xᴄ＝1/(ωC)。阻抗模 |Z|＝√[R²＋(Xʟ−Xᴄ)²]，电流有效值 I＝U/|Z|，有功功率 P＝I²R。源电压相位减电流相位为 φ，tan φ＝(Xʟ−Xᴄ)/R。串联谐振时 ω₀＝1/√(LC)，品质因数 Q＝ω₀L/R。',
 limit:'理想正弦稳态，忽略电源内阻、寄生参数和接通瞬态。ω＝2πf，档位按角频率排列，不保证恰好命中谐振点。演示约 25.133 ms，以电流正峰为起点。两相量逆时针转，水平投影对应瞬时值。各通道按自身峰值缩放，长度只供判断相位。读数最多保留三位小数。',
 source:['OpenStax《大学物理》第二卷 15.5 节，交流电路的谐振','https://openstax.org/books/university-physics-volume-2/pages/15-5-resonance-in-an-ac-circuit'],
 slots,presets:[
  {name:'串联谐振',values:[2,2,3,2,5]},
  {name:'容性',values:[2,2,3,2,3]},
  {name:'感性',values:[2,2,3,2,8]},
  {name:'低阻谐振',values:[1,2,3,2,5]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const deck=-1.51,front=1.188,back=-.494
const cx=-1.694,cy=.481,X=1.756,Y=1.189,wireZ=.236
const postX=.902,postY=.673,stud=.098
const shades=['#ffbc61','#f69779','#84caff','#63fbe1']
function control(node,name,slot,value){
 named(node,name)
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

// Build the render copies once in bench coordinates. Keep each original
// under its own switch or socket so a pick still resolves to that control.
function batchBench(k,moving){
 const finishes=new Map()
 k.root.updateMatrixWorld(true)
 function collect(o){
  if(moving.has(o)||o.userData.slide)return
  if(o.isMesh){
   // Avoid duplicating the dense windings and oscilloscope traces.
   if(o.material.transparent||o.material.map||!o.geometry.attributes.uv||o.geometry.type==='TubeGeometry')return
   if(!finishes.has(o.material))finishes.set(o.material,[])
   finishes.get(o.material).push(o)
  }
  o.children.forEach(collect)
 }
 collect(k.root)
 function attach(batch,sources){
  named(batch,'谐振台固定件')
  batch.userData.helper=true
  for(const o of sources){o.layers.set(1);o.userData.batchSource=true}
  batch.raycast=(ray,hits)=>{
   // Museum already includes layer 1. A plain layer 0 ray needs the
   // same hit records, including the owner of an individual keypad key.
   if(!ray.layers.isEnabled(1))for(const o of sources)o.raycast(ray,hits)
  }
  k.root.add(batch)
 }
 for(const [material,sources] of finishes){
  const shapes=new Map(),rest=[]
  for(const node of sources){
   if(!shapes.has(node.geometry))shapes.set(node.geometry,[])
   shapes.get(node.geometry).push(node)
  }
  for(const [shape,copies] of shapes){
   // Preserve the shared rounded key mesh instead of copying its many
   // fillet triangles into a large static buffer for every button.
   if(copies.length<4||shape.attributes.position.count<300){rest.push(...copies);continue}
   const batch=new T.InstancedMesh(shape,material,copies.length)
   copies.forEach((o,i)=>batch.setMatrixAt(i,o.matrixWorld))
   attach(batch,copies)
  }
  if(rest.length<2)continue
  const pieces=rest.map(o=>{
   const g=new T.BufferGeometry().copy(o.geometry).applyMatrix4(o.matrixWorld)
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   return g
  })
  attach(new T.Mesh(mergeGeometries(pieces),material),rest)
  for(const g of pieces)g.dispose()
 }
}

function makeBase(parts,values,paint){
 const {group,soft,cyl,box,marine,ink,chrome,steel,rubber,text,pack}=parts
 const {navy,trim,gold,grid}=paint
 const base=group()
 named(soft([8.524,.941,front+.992],navy,[0,deck-.4705,(front-.992)/2],base,.082),'底座')
 named(soft([8.392,3.913,.386],navy,[0,deck+3.913/2,back-.232],base,.092),'背板')
 soft([8.267,3.771,.039],trim,[0,deck+1.957,back-.0195],base,.0195)
 for(const s of [-1,1]){
  for(const z of [-.719,.872]){
   cyl('y',.177,.054,chrome,[s*3.896,deck-.968,z],base)
   cyl('y',.163,.084,rubber,[s*3.896,deck-1.037,z],base,.175)
  }
  for(const y of [-1.27,2.167]){
   cyl('z',.063,.018,steel,[s*3.986,y,back+.009],base)
   cyl('z',.033,.007,rubber,[s*3.986,y,back+.0215],base,.033,6)
   cyl('z',.084,.026,steel,[s*3.967,y,back-.438],base)
   cyl('z',.039,.011,rubber,[s*3.967,y,back-.4565],base,.039,6)
  }
  const rail=group([s*4.262,deck-.47,0],base)
  for(let i=-3;i<=3;i++)box([.016,.484,.064],rubber,[.008*s,0,i*.178],rail)
 }
 for(let j=-7;j<=7;j++)box([2.65,.042,.012],rubber,[2.239,.46+j*.139,back-.431],base)
 // In plan view the keypad is visible behind the slider. Its rear row
 // labels the units, and the front row selects a value without a menu.
 for(let slot=0;slot<4;slot++){
  const rack=control(group([(slot-1.5)*2.033,deck,.468]),'俯视'+slots[slot].name,slot)
  soft([1.968,.066,1.169],marine,[0,.033,0],rack,.032)
  soft([1.897,.039,1.086],ink,[0,.0855,0],rack,.0195)
  text(['R / Ω','L / mH','C / μF','U / V'][slot],1.476,.257,[0,.11,-.289],rack,shades[slot],-Math.PI/2)
  for(let i=0;i<5;i++){
   const key=control(group([.364*(i-2),.105,.183],rack),slots[slot].name+'键'+i,slot,i)
   const selected=values[slot]===i
   soft([.322,.128,.519],selected?gold:trim,[0,.064,0],key,.052)
   const label=String([resistors,inductors,capacitors,supplies][slot][i]||(slot===3?'0':'卸'))
   text(label,.291,.208,[0,.133,0],key,selected?'#143455':'#e6faff',-Math.PI/2)
  }
 }
 const track=control(group([0,-1.82,front]),'角频率档位',4)
 named(box([6.562,.079,.063],steel,[-.825,0,.0315],track),'调频轨')
 box([6.434,.066,.036],chrome,[-.825,0,.081],track)
 // The stop blocks span the rail and bolt down on either side of it.
 for(const side of [-1,1]){
  const x=-.825+side*3.249
  box([.064,.169,.038],navy,[x,0,.082],track)
  for(const dy of [-.062,.062])box([.064,.045,.063],navy,[x,dy,.0315],track)
  cyl('z',.022,.012,chrome,[x,0,.107],track,.022,6)
 }
 const stops=rates.map((omega,j)=>{
  const x=-.825+(j-4)*.736,selected=j===values[4]
  const key=control(group([x,-.367,0],track),'调频键'+j,4,j)
  soft([.665,.306,.046],selected?marine:ink,[0,0,.023],key,.023)
  text(String(omega),.57,.244,[0,0,.051],key,selected?'#ffdf77':'#e1f3ff')
  box([.028,.091,.021],selected?gold:grid,[0,.249,.0105],key)
  return new T.Vector3(x,track.position.y,front+.192)
 })
 const knob=control(group(stops[values[4]]),'slider-rlcbench-omega',4)
 knob.userData.slide=true
 named(soft([.478,.277,.222],gold,[0,0,.018],knob,.048),'调频握把')
 // The guide lips ride either side of the steel bar. Attach them to the
 // slider rather than the track so dragging carries the whole carriage.
 for(const s of [-1,1])box([.347,.036,.036],navy,[0,s*.054,-.111],knob)
 for(const x of [-.107,0,.107])box([.035,.164,.014],navy,[x,0,.136],knob)
 pack(knob)
 const dial=control(group([3.356,-1.989,front]),slots[4].name,4)
 soft([1.43,.646,.081],marine,[0,0,.0405],dial,.04)
 soft([1.341,.567,.029],ink,[0,0,.0955],dial,.014)
 text('ω / (rad/s)',1.192,.215,[0,.132,.115],dial,'#a7dff4')
 text(String(rates[values[4]]),1.011,.299,[0,-.117,.115],dial,'#ffdb5b')
 return stops
}

// A single continuous conductor. The two cubic lead-ins meet the winding
// tangentially and both end rings are flush with the terminal flats.
const halfCoil=.511,coilRadius=.222,wireRadius=.036
class Coil extends T.Curve{
 constructor(turns){
  super()
  this.turns=turns
  this.segments=48+48*turns
  const slope=2*halfCoil/(tau*turns*coilRadius)
  const leg=s=>new T.CubicBezierCurve3(
   new T.Vector3(s*(postX-stud),0,0),new T.Vector3(s*.677,0,0),
   new T.Vector3(s*(halfCoil+.154*slope),s*.154,coilRadius),new T.Vector3(s*halfCoil,0,coilRadius))
  this.left=leg(-1)
  this.right=leg(1)
 }
 evaluate(t,p,dir){
  const n=this.segments*t
  if(n<24||n>this.segments-24){
   const left=n<24,path=left?this.left:this.right,u=(left?n:this.segments-n)/24
   if(!dir)return path.getPoint(u,p)
   if(u===0)return p.set(1,0,0)
   return path.getTangent(u,p).multiplyScalar(left?1:-1)
  }
  const u=(n-24)/(this.segments-48),a=tau*this.turns*u
  if(dir)return p.set(2*halfCoil/(tau*this.turns),coilRadius*Math.cos(a),-coilRadius*Math.sin(a)).normalize()
  return p.set(halfCoil*(2*u-1),coilRadius*Math.sin(a),coilRadius*Math.cos(a))
 }
 getPointAt(t,p=new T.Vector3()){return this.evaluate(t,p,false)}
 getTangentAt(t,p=new T.Vector3()){return this.evaluate(t,p,true)}
}

// The scope traces and raised AC emblem end in free space, unlike a wire
// seated against a terminal. Close the actual tilted rings in the same draw.
function trace(path,n,r,sides,seat){
 const tube=new T.TubeGeometry(path,n,r,sides)
 const {position,normal,uv}=tube.attributes
 if(seat!==undefined){
  // Flatten the two back facets of the emblem onto the source face.
  for(let i=0;i<position.count;i++)if(position.getZ(i)<seat+.25*r)position.setZ(i,seat)
 }
 const verts=position.count,extra=2*(sides+1)
 for(const attr of [position,normal,uv]){
  const data=new Float32Array((verts+extra)*attr.itemSize)
  data.set(attr.array)
  attr.array=data
  attr.count=verts+extra
 }
 const index=Array.from(tube.index.array)
 for(const end of [0,1]){
  const row=end*n*(sides+1),center=verts+end*(sides+1)
  const p=path.getPointAt(end),d=tube.tangents[end*n].clone().multiplyScalar(end?1:-1)
  position.setXYZ(center,p.x,p.y,p.z)
  normal.setXYZ(center,d.x,d.y,d.z)
  uv.setXY(center,.5,.5)
  for(let i=0;i<sides;i++){
   const a=center+1+i,b=center+1+(i+1)%sides,angle=tau*i/sides
   position.copyAt(a,position,row+i)
   normal.setXYZ(a,d.x,d.y,d.z)
   uv.setXY(a,.5+.5*Math.cos(angle),.5+.5*Math.sin(angle))
   index.push(center,end?b:a,end?a:b)
  }
 }
 tube.setIndex(index)
 return tube
}

function circuit(parts,values,paint){
 const {group,soft,box,cyl,mesh,text,shape,mat,chrome,steel,brass,marine,ink}=parts
 const {navy,gold,teal,orange}=paint
 const circuit=named(group([cx,cy,wireZ]),'串联回路')
 const wire=mat('#d97c39',1,.74,.236),copper=mat('#ff9134',1,.57,.248)
 const baseZ=back-wireZ
 const controls=['电阻器','电感器','电容器','交流源'].map((name,slot)=>
  control(group([[0,0,X,-X][slot],[Y,-Y,0,0][slot],0],circuit),name,slot))
 const [resistor,inductor,capacitor,source]=controls
 for(const [j,unit] of controls.entries()){
  const horizontal=j<2
  for(const s of [-1,1]){
   const contact=named(group(horizontal?[s*postX,0,0]:[0,s*postY,0],unit),'端子'+j+'-'+s)
   cyl('z',.164,-.167-baseZ,marine,[0,0,(baseZ-.167)/2],contact,.164,32)
   named(box([2*stud,2*stud,.293],brass,[0,0,-.0205],contact),'铜座')
   cyl('z',.128,.042,steel,[0,0,.147],contact,.096,32)
   cyl('z',.089,.034,navy,[0,0,.185],contact,.089,32)
   cyl('z',.041,.012,chrome,[0,0,.208],contact,.041,6)
  }
  const label=slots[j].options[values[j]]
  const side=j===2?1:-1,offset=.43*side
  const badge=control(group(horizontal?[0,j?-.512:.442,0]:[offset,-.427,0],unit),slots[j].name,j)
  const w=horizontal?1.317:.621,h=horizontal?.318:.218
  const z=horizontal?baseZ:.133
  if(!horizontal){
   // Leave the short lower lead visible. A side arm carries the plaque
   // while the square contact stays on the conductor axis.
   named(box([.124,.118,.124],brass,[-offset,0,0],badge),'标牌接头'+j)
   named(box([.198,.092,.092],brass,[side*.161-offset,0,0],badge),'标牌横臂'+j)
   named(box([.104,.088,z-.046],navy,[side*.208-offset,0,(z+.046)/2],badge),'标牌支柱'+j)
  }
  const depth=horizontal?.685:.052
  soft([w,h,depth],marine,[0,0,z+depth/2],badge,.024)
  soft([w-.055,h-.041,.019],ink,[0,0,z+depth+.0095],badge,.0095)
  text(label,w-(horizontal?.123:.048),h-.072,[0,0,z+depth+.024],badge,shades[j])
 }
 const direction=[]
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const path=new T.CurvePath(),r=.224
  const pt=(x,y)=>new T.Vector3(sx*x,sy*y,0)
  const a=pt(X-r,Y),b=pt(X,Y-r)
  path.add(new T.LineCurve3(pt(postX+stud,Y),a))
  path.add(new T.QuadraticBezierCurve3(a,pt(X,Y),b))
  path.add(new T.LineCurve3(b,pt(X,postY+stud)))
  named(mesh(new T.TubeGeometry(path,44,.044,12),wire,[0,0,0],circuit),'弯导线'+sx+','+sy)
  const arrow=named(group([sx*1.309,sy*(Y+.17),.068],circuit),'电流方向'+sx+','+sy)
  const sign=new T.Shape([[-.179,-.032],[.054,-.032],[.054,-.089],[.179,0],[.054,.089],[.054,.032],[-.179,.032]].map(p=>new T.Vector2(...p)))
  shape(sign,.017,teal,[0,0,0],arrow,0)
  parts.moving.add(arrow)
  direction.push([sy,arrow])
 }
 if(values[0]){
  const ceramic=mat('#f4ce81',1,.094,.36)
  named(cyl('x',.173,.833,ceramic,[0,0,0],resistor,.173,96),'电阻瓷体')
  for(const s of [-1,1]){
   cyl('x',.186,.102,chrome,[s*.4675,0,0],resistor)
   const end=postX-stud
   named(cyl('x',.037,end-.5185,steel,[s*(end+.5185)/2,0,0],resistor),'电阻引线'+s)
  }
  text('R',.29,.236,[0,0,.178],resistor,'#472614')
  // Each detent adds one pair of decorative bands.
  for(let j=0;j<values[0];j++)for(const s of [-1,1])
   parts.sleeve('x',.173,.181,.026,wire,[s*(.359-.056*j),0,0],resistor)
 }
 if(values[1]){
  const path=new Coil(2+values[1]*2)
  named(mesh(new T.TubeGeometry(path,path.segments,wireRadius,12),copper,[0,0,0],inductor),'电感绕组')
 }
 const end=postY-stud
 function stem(unit,half,slot){
  const line=(low,high,id)=>named(cyl('y',.036,high-low,steel,[0,(high+low)/2,0],unit),'引线'+slot+'-'+id)
  line(-end,-.486,2)
  if(!half)return
  line(half,end,1)
  line(-.368,-half,3)
 }
 if(values[2]){
  const dielectric=mat('#59c5ff',.33,.18,.243)
  for(const s of [-1,1])named(cyl('y',.325,.081,chrome,[0,.1455*s,0],capacitor),'电容极板'+s)
  named(cyl('y',.295,.21,dielectric,[0,0,0],capacitor),'电介质')
 }
 stem(capacitor,values[2]?.186:0,2)
 stem(source,.282,3)
 named(soft([.679,.564,.422],marine,[0,0,0],source,.077),'电源机身')
 cyl('z',.239,.046,chrome,[0,0,.234],source)
 cyl('z',.218,.021,ink,[0,0,.2675],source)
 const sine=new T.Curve()
 sine.getPoint=(t,p=new T.Vector3())=>p.set(.349*(t-.5),.084*Math.sin(tau*t),.299)
 mesh(trace(sine,48,.021,10,.278),values[3]?orange:steel,[0,0,0],source)
 return q=>{
  for(const [sy,arrow] of direction){
   arrow.visible=!!q.i
   arrow.rotation.z=q.i*sy<0?Math.PI:0
   arrow.scale.setScalar(q.I?.43+.57*Math.abs(q.i)/(Math.SQRT2*q.I):1)
  }
 }
}

// The frequency sweep shows the steady power at each possible drive
// frequency. A filled strip avoids a folded tube at very narrow peaks.
function response(parts,m,paint){
 const {group,soft,box,text,cyl,mesh,marine,ink,basic}=parts
 const panel=control(group([cx,cy,0]),'功率响应图',4)
 named(soft([2.223,1.507,.16-back],marine,[0,0,(back+.16)/2],panel,.083),'响应表外壳')
 soft([2.138,1.414,.056],ink,[0,0,.188],panel,.028)
 const width=1.854,height=.753,base=-.388
 const X=w=>width*(w/1600-.5)
 text('P / Pmax',.824,.197,[-.553,.541,.222],panel,'#6cfbe8')
 text('ω / (rad/s)',.983,.197,[.482,.541,.222],panel)
 for(let j=0;j<=4;j++){
  const x=X(j*400)
  box([.011,height,.005],paint.trim,[x,base+height/2,.2185],panel)
  text(String(j*400),j===4?.253:.364,.158,[x,base-.154,.222],panel)
 }
 for(const y of [0,1])box([width,.012,.006],paint.grid,[0,base+height*y,.224],panel)
 for(let j=0;j<21;j++)box([.048,.012,.006],paint.grid,[(j-10)*.089,base+height/2,.248],panel)
 if(!m.duration)return
 const curve=new T.BufferGeometry(),pos=[],indices=[],color=[]
 const low=new T.Color('#11424d'),high=new T.Color('#29dcc6')
 const value=w=>w?1/(1+((w*m.L-1/(w*m.C))/m.R)**2):0
 for(let j=0;j<=800;j++){
  const w=j*2,x=X(w),y=base+value(w)*height
  pos.push(x,base,0,x,y,0)
  color.push(...low.toArray(),...high.toArray())
  const a=2*j
  if(j)indices.push(a-2,a,a-1,a-1,a,a+1)
 }
 curve.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 curve.setAttribute('color',new T.Float32BufferAttribute(color,3))
 curve.setIndex(indices)
 const fill=basic('#ffffff')
 fill.vertexColors=true
 named(mesh(curve,fill,[0,0,.23],panel),'功率曲线')
 named(box([.014,height+.041,.008],paint.gold,[X(m.omega),base+height/2,.26],panel),'角频率游标')
 const y=base+height*value(m.omega)
 named(cyl('z',.047,.014,paint.gold,[X(m.omega),y,.271],panel),'当前功率点')
}

function phasors(parts,m,paint,parent){
 const {group,cyl,sleeve,shape,box,text,marine,steel,ink}=parts
 const dial=named(group([-.625,.949,0],parent),'相量盘')
 cyl('z',.786,.025,marine,[0,0,.0125],dial)
 sleeve('z',.753,.786,.024,steel,[0,0,.037],dial)
 cyl('z',.749,.012,ink,[0,0,.031],dial)
 for(let j=0;j<36;j++){
  const a=j*Math.PI/18,h=j%3?.039:.077,r=.733-h/2
  const tick=box([h,j%3?.012:.021,.006],j%3?paint.grid:steel,
   [r*Math.cos(a),r*Math.sin(a),.04],dial)
  tick.rotation.z=a
 }
 for(const s of [1,-1]){
  box([.597,.012,.007],paint.trim,[s*.35,0,.0405],dial)
  box([.012,.597,.007],paint.trim,[0,s*.35,.0405],dial)
 }
 cyl('z',.048,.103,steel,[0,0,.0885],dial)
 cyl('z',.078,.016,paint.gold,[0,0,.148],dial,.078,48)
 // Distinct z planes and different tip radii keep *both* arrows visible
 // at resonance, when the two angles are exactly equal.
 const hands=[['电压',.685,.043,.068,paint.orange],['电流',.464,.024,.113,paint.teal]]
  .map(([name,r,b,z,tone])=>{
   const node=named(group([0,0,z],dial),name+'相量')
   // A bored hub surrounds the spindle at every rotation. Its inner
   // polygon clears the .048 shaft even halfway between two facets.
   const cut=r-.143,hub=.079,a=Math.asin(b/hub),neck=hub*Math.cos(a)
   const arrow=new T.Shape()
   arrow.moveTo(neck,-b)
   arrow.lineTo(cut,-b).lineTo(cut,-.086).lineTo(r,0).lineTo(cut,.086).lineTo(cut,b).lineTo(neck,b)
   arrow.absarc(0,0,hub,a,tau-a,false)
   arrow.holes.push(new T.Path(Array.from({length:64},(_,i)=>
    new T.Vector2(.0483*Math.cos(tau*i/64),.0483*Math.sin(tau*i/64)))))
   named(shape(arrow,.014,tone,[0,0,0],node,0),name+'指针')
   parts.moving.add(node)
   node.visible=!!m.duration
   return node
  })
 const specs=[
  ['相位差 φ',m.duration?round(m.phi/rad)+'°':'—','#ffdc78'],
  ['品质因数 Q',m.assembled?round(m.Q):'—','#71f9e8'],
  ['ω₀ / (rad/s)',m.assembled?round(m.omega0):'—','#c3eaff']
 ]
 for(const [j,[name,s,color]] of specs.entries()){
  const y=1.473-j*.536
  text(name,1.074,.19,[.787,y+.113,.006],parent)
  text(String(s),1.055,.252,[.787,y-.113,.006],parent,color)
 }
 return q=>{
  hands[0].rotation.z=q.duration?q.theta+q.phi:0
  hands[1].rotation.z=q.duration?q.theta:0
 }
}

function instrument(parts,m,paint){
 const {group,soft,box,cyl,mesh,text,face,marine,ink}=parts
 const z=.194
 const housing=named(group([2.356,.459,0]),'相位示波器')
 named(soft([2.997,3.713,z-.084-back],paint.navy,[0,0,(back+z-.084)/2],housing,.086),'仪表外壳')
 soft([2.92,3.637,.052],marine,[0,0,z-.058],housing,.026)
 soft([2.856,3.568,.032],ink,[0,0,z-.016],housing,.016)
 const screen=group([0,0,z],housing)
 const rotate=phasors(parts,m,paint,screen)
 const width=2.63,height=.246
 const channels=[['电压','u',paint.orange,'V','#ffb449'],['电流','i',paint.teal,'A','#5efbe0']]
 const draw=channels.map(([name,key,tone,unit,color],j)=>{
  const phase=j?0:m.phi
  const row=named(group([0,-.442-j*.841,0],screen),name+'通道')
  const readout=face(width,.211,()=>{},[0,.377,.005],row,0,0,0,213)
  if(readout)readout.name=name+'瞬时值'
  for(let i=0;i<=10;i++)box([.009,.507,.004],paint.trim,[width*(i/10-.5),0,.002],row)
  for(const s of [-1,0,1])box([width,.011,.004],s?paint.trim:paint.grid,[0,s*height,.006],row)
  const level=p=>m.duration?cosine(p*span*m.omega+phase):0
  if(m.assembled){
   const path=new T.Curve()
   path.getPointAt=path.getPoint=(p,v=new T.Vector3())=>v.set(width*(p-.5),height*level(p),.024)
   path.getTangentAt=path.getTangent
   named(mesh(trace(path,400,.012,6),tone,[0,0,0],row),name+'波形')
  }
  const cursor=named(box([.017,.507,.009],paint.grid,[0,0,.044],row),name+'游标')
  const dot=named(cyl('z',.045,.018,paint.gold,[0,0,.0575],row),name+'光点')
  parts.moving.add(cursor)
  parts.moving.add(dot)
  cursor.visible=dot.visible=!!m.duration
  let last
  return (p,q)=>{
   cursor.position.x=dot.position.x=width*(p-.5)
   dot.position.y=height*level(p)
   if(!readout)return
   const value=m.assembled?round(q[key]):'—'
   if(last===value)return
   last=value
   const map=readout.material.map,{width:w,height:h}=map.image,c=map.image.getContext('2d')
   c.clearRect(0,0,w,h)
   c.font='bold 39px Arial, sans-serif'
   c.textBaseline='middle'
   c.fillStyle=color
   c.textAlign='left'
   c.fillText(name+' '+key,0,h*.526,w*.44)
   c.textAlign='right'
   c.fillText(value+' '+unit,w,h*.526,w*.55)
   map.needsUpdate=true
  }
 })
 text('0',.147,.137,[-1.291,-1.663,.005],screen)
 text('时间 / ms',1.088,.155,[0,-1.663,.005],screen)
 text('25.133',.523,.143,[1.124,-1.663,.005],screen)
 return (p,q)=>{
  rotate(q)
  for(const render of draw)render(p,q)
 }
}

function create(values){
 const k=makeKit(),parts=workshop(k),{root}=k
 parts.moving=new Set()
 const paint={navy:parts.mat('#172f50'),trim:parts.mat('#194e65'),gold:parts.basic('#ffd356'),
  grid:parts.basic('#6e99b8'),orange:parts.basic('#ffac44'),teal:parts.basic('#3dffdb')}
 const stops=makeBase(parts,values,paint)
 const current=circuit(parts,values,paint)
 const m=measure(values),{duration}=m
 response(parts,m,paint)
 const display=instrument(parts,m,paint)
 batchBench(k,parts.moving)
 function update(t){
  const p=duration?T.MathUtils.clamp(t/duration,0,1):0,q=measure(values,p)
  current(q)
  display(p,q)
 }
 update(0)
 return {root,duration,stops,update}
}
