import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {makeKit} from '../primitives.js'
import {named,tau,workshop} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const turns=[0,50,100,150,200],volts=[3,6,9,12],loads=[Infinity,6,12,24,48],hz=[25,50,100]
const slots=[
 ...['原线圈匝数','副线圈匝数'].map(name=>({name,options:turns.map(n=>n?n+' 匝':'未装线圈')})),
 {name:'原边电压',options:volts.map(v=>v+' V')},
 {name:'负载电阻',options:loads.map(r=>isFinite(r)?r+' Ω':'空载')},
 {name:'频率',options:hz.map(f=>f+' Hz')},
 {name:'电源开关',options:['断开','接通']}
]
const clockScale=.01,span=.08
const round=n=>Math.round(1000*n)/1000
const zero=x=>Math.abs(x)<1e-12?0:x
// t is physical time in seconds. Flux is positive clockwise on the
// front of the core. Both terminal voltages are dotted-end minus return.
export function measure([a,b,v,r,h,on],t=0){
 const n1=turns[a],n2=turns[b],R=loads[r],f=hz[h]
 const assembled=!!(n1&&n2),live=assembled&&!!on
 const U1=live?volts[v]:0,U2=live?U1*n2/n1:0
 const I2=U2/R,I1=live?U1*n2**2/(R*n1**2):0,power=U2**2/R
 const omega=tau*f,phase=omega*t,c=Math.SQRT2*zero(Math.cos(phase))
 const peakFlux=live?Math.SQRT2*U1/(omega*n1):0
 return {n1,n2,R,f,assembled,live,U1,U2,I1,I2,power,phase,peakFlux,
  u1:U1?c*U1:0,u2:U2?c*U2:0,i1:I1?c*I1:0,i2:I2?c*I2:0,
  flux:peakFlux?peakFlux*zero(Math.sin(phase)):0,duration:live?span/clockScale:0}
}
function solve(values){
 const {n1,n2,U1,U2,R,I1,I2,f,power,peakFlux,assembled,live}=measure(values)
 const readings=[['副边电压',U2,'V'],['原边电流',I1,'A'],['副边电流',I2,'A'],['输出功率',power,'W']]
  .map(([label,n,unit])=>[label,assembled?round(n)+' '+unit:'—'])
 if(!assembled){
  const missing=[!n1&&'原线圈',!n2&&'副线圈'].filter(Boolean)
  return {headline:'待装配',detail:'请装上'+missing.join('和')+'。两只线圈装齐后才能接通交流电源。',readings}
 }
 if(!live)return {headline:'电源已断开',detail:'无外加电压，两侧电流、磁通和输出功率均为零。接通电源，再比较两侧电压。',readings}
 const mode=n1===n2?'等压':n2>n1?'升压':'降压'
 const headline=mode+' · '+U1+' V → '+round(U2)+' V'+(isFinite(R)?'':'（空载）')
 const detail='两侧频率都是 '+f+' Hz，铁芯磁通峰值为 '+round(peakFlux*1000)+' mWb。'+
  (isFinite(R)?'负载电流为 '+round(I2)+' A，原边输入功率与负载消耗的平均功率均为 '+round(power)+' W。':
   '副边开路仍有电压。忽略励磁电流时，两侧电流和传输功率都为零。')
 return {headline,detail,readings}
}
export const lab={
 title:'理想变压器',clockScale,
 intro:'点线圈换匝数，拖动滑块调节原边电压。点左侧开关通断电源，点右侧电阻选择负载。橙色和绿色箭头指示两侧电流，蓝色箭头指示磁通。拖动时间轴，对照电压与磁通的峰值时刻。',
 rule:'理想变压器的电压比 U₂ / U₁ = N₂ / N₁，电流满足 N₁I₁ = N₂I₂。接纯电阻时 I₂ = U₂ / R，平均功率 P = U₂I₂ = U₁I₁。白点标同名端，以从上到下的电势差为端电压，铁芯磁通 Φ 顺时针为正。u = N dΦ/dt，两侧电压同相，磁通比电压晚四分之一周期到达正峰值。',
 limit:'仅模拟正弦交流稳态，忽略漏磁、损耗、励磁电流、饱和及开关瞬态。下方的电压和电流读数为有效值。画面每圈代表 25 匝，慢放 100 倍。右屏显示 0 至 80 ms 的瞬时波形，两条电压曲线共用纵向比例，磁通按自身峰值缩放。读数最多保留三位小数。',
 source:['OpenStax《大学物理》第二卷 15.6 节，变压器','https://openstax.org/books/university-physics-volume-2/pages/15-6-transformers'],
 slots,presets:[
  {name:'升压',values:[2,4,1,3,1,1]},
  {name:'降压',values:[4,2,1,3,1,1]},
  {name:'空载',values:[2,4,1,0,1,1]},
  {name:'等匝',values:[2,2,1,3,1,1]},
  {name:'空台',values:[0,0,0,0,0,0]}
 ],solve,create
}

const cx=-1.448,cy=.423,leg=1.014,reach=1.233,post=1.021
const yoke=1.446,half=.2015,faceZ=.191,back=-.638
const radius=.402,rise=.826,wire=.063,socket=reach-.108,grip=.084
const windowPath=(a,b)=>new T.Path([[-a,-b],[-a,b],[a,b],[a,-b]].map(p=>new T.Vector2(...p)))
function pick(node,slot,name,value){
 named(node,name)
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

// Each coil is a single uninterrupted tube between the two terminal
// faces. Reflecting x reverses the winding hand on the opposite leg,
// making both top terminals dotted for the same clockwise core flux.
class Winding extends T.Curve{
 constructor(side,n){
  super()
  this.side=side
  this.count=n/25
  this.segments=48*this.count+48
  const slope=2*rise/(radius*tau*this.count)
  const endpoint=(a,y,z)=>new T.Vector3(side*a,y,z)
  this.top=new T.CubicBezierCurve3(
   endpoint(socket-grip,post,-.228),endpoint(.79,post,-.228),
   endpoint(radius,rise+.213*slope,-.213),endpoint(radius,rise,0))
  this.bottom=new T.CubicBezierCurve3(
   endpoint(radius,-rise,0),endpoint(radius,-rise-.213*slope,.213),
   endpoint(.79,-post,.228),endpoint(socket-grip,-post,.228))
 }
 sample(t,p,tangent){
  const s=this.segments*t,edge=this.segments-24
  // The last three spans at either terminal stay straight inside the crimp.
  const end=Math.min(s,this.segments-s)
  if(end<=3+1e-9){
   const d=t<.5?1:-1
   return tangent?p.set(-d*this.side,0,0):p.set(this.side*(socket-grip*end/3),d*post,-d*.228)
  }
  if(s<24||s>edge){
   const curve=s<24?this.top:this.bottom,u=s<24?(s-3)/21:(s-edge)/21
   return tangent?curve.getTangent(u,p):curve.getPoint(u,p)
  }
  const u=(s-24)/(edge-24),a=tau*this.count*u,c=Math.cos(a),b=Math.sin(a)
  if(tangent)return p.set(-this.side*b,-2*rise/(tau*this.count*radius),c).normalize()
  return p.set(this.side*radius*c,rise*(1-2*u),radius*b)
 }
 getPointAt(t,p=new T.Vector3()){return this.sample(t,p,false)}
 getTangentAt(t,p=new T.Vector3()){return this.sample(t,p,true)}
}

function core(parts,m){
 const {group,mesh,shape,soft,box,mat,chrome,marine,ink,text,pack,brass}=parts
 const body=named(group([cx,cy,0]),'铁芯')
 const lamina=new T.Shape(),x=leg+half,y=yoke+half,r=.141
 lamina.moveTo(-x+r,-y)
 lamina.lineTo(x-r,-y);lamina.quadraticCurveTo(x,-y,x,-y+r)
 lamina.lineTo(x,y-r);lamina.quadraticCurveTo(x,y,x-r,y)
 lamina.lineTo(-x+r,y);lamina.quadraticCurveTo(-x,y,-x,y-r)
 lamina.lineTo(-x,-y+r);lamina.quadraticCurveTo(-x,-y,-x+r,-y)
 lamina.holes.push(windowPath(leg-half,yoke-half))
 const iron=mat('#6084a2',1,.67,.342),edge=mat('#2f465e',1,.54,.31)
 const sheet=2*faceZ/9
 const layer=named(shape(lamina,sheet,iron,[0,0,-4*sheet],body,0),'叠片-4')
 for(let i=-3;i<=4;i++)named(mesh(layer.geometry,i%2?edge:iron,[0,0,i*sheet],body),'叠片'+i)
 for(const s of [-1,1]){
  const thick=-faceZ-back
  soft([2.16,.256,thick],edge,[0,s*yoke,back+thick/2],body,.042)
 }
 const enamel=[mat('#fb7924',1,.55,.23),mat('#23c9bc',1,.46,.232)]
 const insulator=mat('#e9d9b3',1,.085,.42)
 const formers=new Map()
 // Short hollow ferrules fit the straight approaches to the studs. The
 // winding itself still touches each terminal over its complete end face.
 const bore=.071
 const crimp=(m.n1||m.n2)&&new T.LatheGeometry([[bore,0],[.086,0],[.086,.022],[.081,.032],
  [.081,.077],[.076,grip],[bore,grip],[bore,0]].map(p=>new T.Vector2(...p)),14)
 const liner=(m.n1||m.n2)&&new T.LatheGeometry([[wire,0],[bore,0],[bore,grip],
  [wire,grip],[wire,0]].map(p=>new T.Vector2(...p)),14)
 for(const [j,side] of [-1,1].entries()){
  const n=j?m.n2:m.n1,label=j?'副线圈':'原线圈'
  const axis=pick(group([side*leg,0,0],body),j,label+'架')
  for(const k of [-1,1]){
   const y=k*yoke
   const badge=pick(group([-side*.193,y,faceZ],axis),j,label+(k>0?'匝数':'铭牌'))
   soft([.894,.307,.05],marine,[0,0,.025],badge,.025)
   soft([.842,.271,.018],ink,[0,0,.059],badge,.009)
   const content=k<0?label:n?n+' 匝':'未装'
   text(content,.803,.225,[0,0,.073],badge,j?'#71fff1':'#ffbc73')
  }
  if(!n)continue
  // A square bore inside a round former seats directly on the iron.
  function spool(r,h,y,paint,name){
   let ring
   if(formers.has(r))ring=mesh(formers.get(r),paint,[0,y,0],axis)
   else{
    const disk=new T.Shape()
    disk.absarc(0,0,r,0,tau)
    disk.holes.push(windowPath(half,faceZ))
    ring=shape(disk,h,paint,[0,y,0],axis,0)
    formers.set(r,ring.geometry)
   }
   named(ring,name)
   ring.rotation.x=-Math.PI/2
  }
  spool(.336,1.914,0,insulator,label+'骨架')
  for(const s of [-1,1]){
   spool(.474,.086,s,insulator,label+(s>0?'上挡板':'下挡板'))
   spool(.446,.031,s*1.0585,chrome,label+(s>0?'上环':'下环'))
   for(let i=0;i<8;i++){
    const a=i*tau/8
    box([.125,.032,.039],insulator,[.361*Math.cos(a),s*1.09,.361*Math.sin(a)],axis).rotation.y=-a
   }
  }
  const path=new Winding(side,n)
  const coil=named(mesh(new T.TubeGeometry(path,path.segments,wire,14),enamel[j],[0,0,0],axis),label)
  coil.userData.turns=n
  for(const s of [-1,1]){
   // Register the bore facets to the actual transported wire section.
   const p=coil.geometry.attributes.position,i=s>0?0:path.segments*15
   const pos=[side*socket,s*post,-s*.228]
   const collar=named(mesh(liner,insulator,pos,axis),label+(s>0?'上压套':'下压套'))
   collar.rotation.z=side*Math.PI/2
   collar.rotateY(Math.atan2(side*(p.getY(i)-s*post),p.getZ(i)+s*.228))
   mesh(crimp,brass,pos,axis).quaternion.copy(collar.quaternion)
  }
  pack(axis)
 }
 pack(body)
}

function base(parts,values){
 const {box,soft,group,text,cyl,mat,basic,marine,ink,chrome,steel,rubber,shape,pack}=parts
 const base=group()
 const navy=mat('#173657'),band=mat('#0d2c48')
 named(soft([8.55,4.86,.241],navy,[0,0,back-.1545],base,.107),'实验台')
 soft([8.401,4.721,.034],band,[0,0,back-.017],base,.017)
 for(const s of [-1,1]){
  soft([1.439,.159,1.426],rubber,[s*2.921,-2.5095,-.241],base,.057)
  for(const x of [-4.058,4.058]){
   cyl('z',.043,.03,steel,[x,s*2.292,back+.015],base,.043,20)
   cyl('z',.023,.007,rubber,[x,s*2.292,back+.0335],base,.023,6)
  }
 }
 // Rear clamping bars align with the two yokes. The removable instrument
 // panel has open vent slots through to the darker back of the bench.
 const rear=back-.275
 function stud(x,y,depth){
  cyl('z',.064,.012,steel,[x,y,rear-depth-.006],base,.064,16)
  cyl('z',.032,.004,rubber,[x,y,rear-depth-.014],base,.032,6)
 }
 for(const s of [-1,1]){
  const y=cy+s*yoke
  box([2.42,.226,.022],marine,[cx,y,rear-.011],base)
  for(const t of [-1,1]){
   stud(cx+t*leg,y,.022)
   const x=cx+t*(leg+reach)
   cyl('z',.132,.014,rubber,[x,cy+s*post,rear-.007],base,.132,24)
   stud(x,cy+s*post,.014)
   stud(2.797+t*1.032,s*1.849,.022)
  }
 }
 const panel=new T.Shape(windowPath(1.18,2.025).getPoints())
 for(const s of [-1,1])for(let i=0;i<5;i++){
  const y=s*(1.029+i*.149)
  panel.holes.push(new T.Path(windowPath(.834,.037).getPoints().map(p=>p.setY(p.y+y))))
 }
 shape(panel,.022,marine,[2.797,0,rear-.011],base,0)
 const bar=pick(group([cx,-1.812,0]),2,slots[2].name)
 named(soft([5.367,.813,.219-back],navy,[0,0,(.219+back)/2],bar,.068),'调压台')
 soft([5.281,.731,.055],marine,[0,0,.2465],bar,.0275)
 soft([5.187,.65,.029],ink,[0,0,.2885],bar,.0145)
 box([4.774,.081,.037],chrome,[0,-.132,.3215],bar)
 for(const side of [-1,1]){
  box([.11,.149,.046],marine,[side*2.319,-.132,.363],bar)
  cyl('z',.035,.009,steel,[side*2.319,-.132,.3905],bar,.035,6)
 }
 // A raised grip clears the coil flanges even along the overhead sightline.
 // The drag positions track its centre, while the shoe stays on the rail.
 const gripZ=.57,railZ=.34,shoeDepth=gripZ-.095-railZ
 const stops=volts.map((voltage,i)=>{
  const x=1.264*(i-1.5),chosen=values[2]===i
  const point=pick(group([x,.157,.303],bar),2,'电压档'+voltage,i)
  soft([.992,.254,.036],chosen?marine:navy,[0,0,.018],point,.018)
  text(voltage+' V',.767,.228,[0,0,.041],point,chosen?'#ffe493':'#dff8ff')
  return new T.Vector3(cx+x,bar.position.y-.132,gripZ)
 })
 const slider=pick(group(stops[values[2]]),2,'调压手柄')
 slider.userData.slide=true
 // The slider straddles the rail without rubbing the backplate.
 box([.411,.172,shoeDepth],marine,[0,0,-.095-shoeDepth/2],slider)
 for(const side of [-1,1])box([.411,.042,.033],marine,[0,side*.065,railZ-gripZ-.0165],slider)
 soft([.561,.266,.19],basic('#ffce56'),[0,0,0],slider,.045)
 for(const x of [-.119,0,.119])box([.035,.139,.012],band,[x,0,.101],slider)
 pack(slider)
 pack(bar)
 pack(base)
 return stops
}

// Each side has its own two studs. The upper ones carry the polarity
// marks. No conductor crosses from the source circuit to the load.
function circuits(parts,m,values){
 const {group,soft,box,mat,basic,text,cyl,marine,ink,steel,brass,gold,chrome,pack,mesh,shape,rubber}=parts
 const orange=basic('#ff984b'),white=basic('#f1ffff'),mint=basic('#5fffe9')
 const navy=mat('#173a5e'),ceramic=mat('#dfb874'),rim=mat('#b8662a',1,.68,.3)
 const modules=[]
 const shoulder=new T.Shape()
 shoulder.absarc(0,0,.18,0,tau)
 shoulder.holes.push(windowPath(.109,.106))
 let bushing
 for(const side of [-1,1]){
  const input=side<0,slot=input?5:3,paint=input?orange:mint
  const unit=pick(group([cx+side*(leg+reach),cy,0]),slot,slots[slot].name,input?1-values[5]:undefined)
  modules.push(unit)
  named(soft([.772,2.363,-.407-back],navy,[0,0,(back-.407)/2],unit,.071),input?'电源底座':'负载底座')
  for(const s of [-1,1]){
   const name=(input?'原边':'副边')+(s>0?'上':'下')
   named(box([.216,.21,.724],brass,[0,s*post,-.045],unit),name+'接线柱')
   const seat=[0,s*post,-.376]
   if(!bushing)bushing=shape(shoulder,.062,marine,seat,unit,0).geometry
   else mesh(bushing,marine,seat,unit)
   cyl('z',.153,.059,marine,[0,s*post,.3465],unit,.153,32)
   cyl('z',.115,.042,paint,[0,s*post,.397],unit,.105,32)
   named(cyl('z',.057,.021,s>0?white:ink,[0,s*post,.4285],unit,.057,24),name+'端标')
  }
  const tag=input?m.live?'接通':'断开':isFinite(m.R)?m.R+' Ω':'空载'
  const badgeY=input?yoke:-yoke
  soft([.808,.366,.106-back],marine,[0,badgeY,(back+.106)/2],unit,.051)
  soft([.719,.308,.036],ink,[0,badgeY,.124],unit,.018)
  text(tag,.667,.225,[0,badgeY,.147],unit,input?'#ffbd73':'#86fbef')
 }
 const [source,load]=modules
 function lead(unit,a,b){
  return cyl('y',.044,b-a,chrome,[0,(a+b)/2,0],unit,.044,18)
 }
 // The contact blocks, supply and resistor are supported independently
 // of their conductors. Leave the open-circuit gap empty without a load.
 function mount(unit,y,r,z){
  cyl('z',r,.034,rubber,[0,y,-.39],unit,r,24)
  cyl('z',r*.79,z+.373,marine,[0,y,(z-.373)/2],unit,r*.79,24)
 }
 const pole=post-.105
 if(isFinite(m.R)){
  const green=mat('#09888a')
  named(soft([.46,.732,.449],green,[0,0,0],load,.046),'负载电阻体')
  for(const s of [-1,1]){
   mount(load,s*.221,.125,-.2245)
   named(lead(load,s<0?-pole:.466,s<0?-.466:pole),s<0?'下引线':'上引线')
   soft([.48,.1,.452],rim,[0,s*.416,0],load,.031)
   for(let i=0;i<3;i++)box([.402,.022,.017],ceramic,[0,s*(.142+i*.078),.233],load)
  }
  text('R',.27,.212,[0,0,.231],load)
 }
 const switchY=.166,pin=.716
 lead(source,-pole,-.642)
 mount(source,-.317,.259,-.2545)
 named(soft([.618,.65,.509],marine,[0,-.317,0],source,.064),'交流电源')
 cyl('z',.267,.048,ink,[0,-.317,.2785],source)
 // The raised sine emblem sits flat against the source face. Offset
 // both edges normally to the curve and return around each rounded end.
 const outline=[],lip=.009,inset=.021-lip
 for(const side of [1,-1]){
  for(let i=0;i<=48;i++){
   const t=side===1?i/48:1-i/48
   const normal=new T.Vector2(-.085*tau*Math.cos(tau*t),.402).setLength(inset*side)
   outline.push(new T.Vector2(.402*(t-.5),.085*Math.sin(tau*t)).add(normal))
  }
  for(let i=1;i<12;i++){
   const a=Math.atan2(.085*tau,.402)+Math.PI*(side/2-i/12)
   outline.push(new T.Vector2(side*.201+inset*Math.cos(a),inset*Math.sin(a)))
  }
 }
 named(shape(new T.Shape(outline),.042-2*lip,m.live?orange:steel,[0,-.317,.3235],source,lip),'交流电源标志')
 lead(source,.008,switchY-.081)
 lead(source,pin+.081,pole)
 for(const y of [switchY,pin]){
  mount(source,y,.099,-.175)
  named(box([.191,.162,.318],brass,[0,y,-.016],source),y===pin?'静触点':'开关支座')
 }
 // The spring clip opens to the left, where the blade swings out.
 box([.024,.079,.075],brass,[.0835,pin+.0195,.1805],source)
 box([.17,.079,.024],gold,[.0105,pin+.0195,.23],source)
 const blade=named(group([0,switchY,.143],source),'闸刀')
 blade.rotation.z=m.live?0:.661
 named(soft([.137,.705,.069],gold,[0,.275,.0345],blade,.029),'导电片')
 cyl('z',.08,.059,steel,[0,0,.0985],blade,.08,24)
 cyl('z',.047,.011,gold,[0,0,.1335],blade,.042,20)
 cyl('z',.023,.004,ink,[0,0,.141],blade,.023,6)
 soft([.243,.203,.181],m.live?orange:navy,[0,.385,.1595],blade,.045)
 for(const dy of [-.039,.039])box([.125,.019,.011],white,[0,.385+dy,.2555],blade)
 pack(blade)
 pack(source)
 pack(load)
}

function directions(parts,m){
 const {group,shape,basic}=parts
 const cyan=basic('#4de2ff')
 const polygon=new T.Shape([[-.5,-.18],[.115,-.18],[.115,-.5],[.5,0],[.115,.5],[.115,.18],[-.5,.18]].map(p=>new T.Vector2(...p)))
 const signs=[]
 function arrow(name,x,y,z,tone,w,h,key,sign,slot){
  const a=pick(group([x,y,z]),slot,name)
  const blade=shape(polygon,.014,tone,[0,0,.007],a,0)
  blade.scale.set(w,h,1)
  signs.push(q=>{
   const n=sign*q[key]
   a.visible=n!==0
   a.rotation.z=n<0?Math.PI:0
   const top=key==='flux'?m.peakFlux:Math.SQRT2*(key==='i1'?m.I1:m.I2)
   const factor=top?Math.abs(n)/top:0
   a.scale.set(.42+.58*factor,.34+.66*factor,1)
  })
 }
 for(const s of [-1,1]){
  const end=s===1?'上':'下'
  arrow(end+'磁通箭头',cx,cy+s*yoke,faceZ,cyan,.644,.195,'flux',s,4)
  for(const side of [-1,1]){
   const primary=side<0
   arrow((primary?'原边':'副边')+end+'电流箭头',cx+side*(leg+.566),cy+s*1.185,.268,
    basic(primary?'#ffb148':'#65ffb8'),.364,.16,primary?'i1':'i2',s,primary?5:3)
  }
 }
 return q=>{for(const refresh of signs)refresh(q)}
}

function monitor(parts,values,m){
 const {group,box,soft,face,text,cyl,mat,basic,marine,ink,pack}=parts
 const screen=named(group([2.797,0,0]),'示波器')
 const navy=mat('#123552'),yellow=basic('#ffe473'),white=basic('#ccefff')
 named(soft([2.653,4.438,.24-back],navy,[0,0,(back+.24)/2],screen,.087),'示波器外壳')
 soft([2.558,4.352,.067],marine,[0,0,.2735],screen,.033)
 soft([2.47,4.261,.033],ink,[0,0,.3235],screen,.016)
 const keys=pick(group([0,-1.802,.34],screen),4,slots[4].name)
 for(const [j,f] of hz.entries()){
  const chosen=m.f===f
  const button=pick(group([(j-1)*.772,0,0],keys),4,'频率档'+f,j)
  soft([.698,.376,.123],chosen?yellow:marine,[0,0,.0615],button,.055)
  text(f+' Hz',.635,.203,[0,0,.128],button,chosen?'#11334a':'#ecfbff')
 }
 text('0',.177,.194,[-1.081,-1.353,.345],screen)
 text('时间 / ms',1.279,.207,[0,-1.353,.345],screen)
 text('80',.294,.194,[1.045,-1.353,.345],screen)
 const series=[
  ['原边电压','u1','u₁','V','#ffb148'],
  ['副边电压','u2','u₂','V','#65ffb8'],
  ['磁通','flux','Φ','mWb','#60e4ff']
 ]
 const fullVoltage=Math.SQRT2*Math.max(m.U1,m.U2),width=2.22,height=.303
 const samples=Array.from({length:481},(_,i)=>measure(values,i*span/480))
 const rows=series.map(([name,key,title,unit,color],i)=>{
  const row=named(group([0,1.335-1.091*i,.34],screen),name+'轨道')
  const full=i<2?fullVoltage:m.peakFlux
  const level=q=>full?q[key]/full:0
  const trace=face(2.28,.664,(c,w,h)=>{
   const X=s=>w*(.5+width/2.28*(s-.5)),Y=v=>h*(.5-height/.664*v)
   c.beginPath()
   for(let j=0;j<=8;j++){
    const x=X(j/8)
    c.moveTo(x,Y(-1));c.lineTo(x,Y(1))
   }
   for(const v of [-1,0,1]){c.moveTo(X(0),Y(v));c.lineTo(X(1),Y(v))}
   c.lineWidth=3;c.strokeStyle='#29526e';c.stroke()
   if(!m.assembled)return
   c.beginPath()
   c.moveTo(X(0),Y(level(samples[0])))
   for(let j=1;j<samples.length;j++)c.lineTo(X(j/480),Y(level(samples[j])))
   c.lineJoin='round';c.lineWidth=6;c.strokeStyle=color;c.stroke()
  },[0,0,.006],row,0,0,0,285)
  if(trace)trace.name=name+'波形'
  const readout=face(2.24,.27,()=>{},[0,.52,.006],row,0,0,0,240)
  if(readout)readout.name=name+'瞬时值'
  const cursor=named(box([.014,.635,.013],white,[0,0,.02],row),name+'游标')
  const dot=named(cyl('z',.049,.021,yellow,[0,0,.037],row,.049,24),name+'点')
  dot.visible=cursor.visible=m.live
  let last
  return (t,q)=>{
   dot.position.x=cursor.position.x=width*(t/span-.5)
   dot.position.y=height*level(q)
   if(!readout)return
   const value=m.assembled?round(q[key]*(i<2?1:1000)):'—'
   if(last===value)return
   last=value
   const map=readout.material.map,{width:w,height:h}=map.image,c=map.image.getContext('2d')
   c.clearRect(0,0,w,h)
   c.font='bold 52px Arial, sans-serif'
   c.textBaseline='middle'
   c.textAlign='left';c.fillStyle=color
   c.fillText(title,.006*w,.522*h,.267*w)
   c.textAlign='right';c.fillStyle='#eafaff'
   c.fillText(value+' '+unit,.994*w,.522*h,.708*w)
   map.needsUpdate=true
  }
 })
 pack(screen)
 return (t,q)=>{for(const draw of rows)draw(t,q)}
}

function create(values){
 const k=makeKit(),parts=workshop(k),m=measure(values)
 // Small edge rounds on the plates need fewer subdivisions than the main
 // enclosure. Share profiles within this bench, including both nameplates.
 const trim=new Map()
 parts.soft=(size,paint,p,parent,r)=>{
  if(r>.045)return k.soft(size,paint,p,parent,r)
  const key=size.join()+'/'+r
  if(!trim.has(key)){
   const geo=new RoundedBoxGeometry(...size,1,r)
   geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
   trim.set(key,geo)
  }
  return k.mesh(trim.get(key),paint,p,parent)
 }
 const stops=base(parts,values)
 core(parts,m)
 // Keep switch contacts and load supports on their own assemblies: default
 // rays through either bank must intersect both faces of each joint.
 batchRigidParts(k,k.root)
 circuits(parts,m,values)
 const arrows=directions(parts,m),display=monitor(parts,values,m)
 function update(seconds){
  const t=T.MathUtils.clamp(seconds,0,m.duration)*clockScale
  const q=measure(values,t)
  arrows(q)
  display(t,q)
 }
 update(0)
 return {root:k.root,duration:m.duration,stops,update}
}
