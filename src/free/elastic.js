import * as T from 'three'
import {makeKit} from '../primitives.js'
import {workshop,named,tau} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const modes=['待装配','单簧甲','双簧串联','双簧并联']
const stiffness=[0,25,50,75,100],loads=[0,1,2,3,4,5,6,8,10,12]
const slots=[
 {name:'连接方式',options:modes},
 ...['甲簧','乙簧'].map(name=>({name,options:stiffness.map(x=>x?x+' N/m':'空位')})),
 {name:'向下载荷',options:loads.map(x=>x?x+' N':'空载')}
]
const fmt=(n,unit)=>Math.round(n*1000)/1000+' '+unit
const travel=.16,driveMax=12
function measure([mode,a,b,l]){
 const A=stiffness[a],B=mode>1?stiffness[b]:0,F=loads[l]
 const series=mode===2,parallel=mode===3
 if(!mode||!A||(mode>1&&!B))return {mode,A,B,F,ready:false,duration:0}
 const K=series?A*B/(A+B):A+B
 const max=Math.min(driveMax,travel*(series?Math.min(A,B):K))
 const blocked=F>max
 const x=blocked?0:F/K
 const springs=(B?[A,B]:[A]).map(k=>{
  const dx=series?K*x/k:x
  return {k,dx,force:k*dx,energy:k*dx*dx/2}
 })
 return {mode,A,B,F,series,parallel,K,max,x,blocked,springs,ready:true,
  energy:F*x/2,duration:x?4:0}
}
function solve(values){
 const {mode,A,B,F,K,max,x,blocked,ready,springs,energy}=measure(values)
 const valid=ready&&!blocked
 const readings=[
  ['等效劲度',ready?fmt(K,'N/m'):'—'],['平衡伸长',valid?fmt(x*100,'cm'):'—'],
  ['总储能',valid?fmt(energy*1000,'mJ'):'—'],['载荷上限',ready?fmt(max,'N'):'—']
 ]
 if(!ready){
  const missing=[!A&&'甲簧',mode>1&&!B&&'乙簧'].filter(Boolean).join('和')
  return {readings,headline:mode?'缺少'+missing:'等待选择连接方式',
   detail:mode?'请装入'+missing+'。装配完整后才接入加载器。':'单簧用甲，串联和并联都需要甲、乙两根弹簧。'}
 }
 if(blocked)return {readings,headline:'超出行程，未加载',
  detail:'所选 '+F+' N 会使单根弹簧的伸长超过 16 cm。装置保持空载，请把载荷降到 '+max+' N 以内或更换组合。'}
 const headline=F?modes[mode]+'在 '+F+' N 下平衡':'空载，指针在零位'
 const detail=springs.map(({dx,force,energy},i)=>
  '甲乙'[i]+'簧受力 '+fmt(force,'N')+'，伸长 '+fmt(dx*100,'cm')+'，储能 '+fmt(energy*1000,'mJ')+'。'
 ).join('')+(mode===1?'乙簧槽的选择不参与测量。':'')
 return {readings,headline,detail}
}

export const lab={
 title:'弹簧测力与储能',
 intro:'切到正面，跟着橙色指针读伸长，每小格 1 cm。左屏列出各簧的终值。右图随加载描出拉力和伸长的关系，线下的面积代表储能。',
 rule:'从空载位置量伸长 x。缓慢加载到 F 时，F＝Kx。串联时两簧受力相同，伸长相加，1/K＝1/k甲＋1/k乙。并联时伸长相同，拉力相加，K＝k甲＋k乙。用米和牛顿计算，弹性势能 E＝Fx/2，单位是焦耳。1 J＝1000 mJ。',
 limit:'每根理想弹簧原长 16 cm，无初拉力，台架限定每根最多伸长 16 cm，加载器上限 12 N。忽略自重和摩擦。并联时牵引点按受力比例调整，使横板保持水平。动画依次展示静平衡状态，不模拟突然挂重后的振动。',
 source:['加州州立大学富勒顿分校《Physics 225》实验 11 附录 C，弹簧串并联','https://physics.fullerton.edu/department/lab-schedules/lab_pages/mechanics/225_11_simple_harmonic_motion/11-SpringsHookesLawSHM-0423a.pdf#page=15'],
 slots,presets:[
  {name:'异簧串联',values:[2,2,3,7]},
  {name:'并联分力',values:[3,1,2,6]},
  {name:'单簧测力',values:[1,2,0,5]},
  {name:'空载调零',values:[2,1,2,0]},
  {name:'空台',values:[0,0,0,0]}
 ],solve,create
}

const cm=.046,rest=16*cm,ceiling=1.94,deck=-1.9
const seat=.105,joint=.112,bar=.14,offset=.47
const windingRadius=.193,perTurn=48
// The end arcs lie flat against their seats. Ramp up the axial pitch over
// a quarter turn, then mirror it at the other end. A circular wire section
// stays normal to the local tangent even when the helix elongates.
function wind(radius){
 const R=windingRadius,turns=6,steps=turns*perTurn,n=12
 const geometry=new T.BufferGeometry()
 const vertices=(steps+1)*n+2
 const position=new T.BufferAttribute(new Float32Array(3*vertices),3)
 const normal=new T.BufferAttribute(new Float32Array(3*vertices),3)
 geometry.setAttribute('position',position.setUsage(T.DynamicDrawUsage))
 geometry.setAttribute('normal',normal.setUsage(T.DynamicDrawUsage))
 const index=[],start=vertices-2,end=start+1
 for(let j=0;j<n;j++){
  const next=(j+1)%n
  index.push(start,next,j,end,steps*n+j,steps*n+next)
  for(let i=0;i<steps;i++){
   const a=i*n+j,b=i*n+next
   index.push(a,b,a+n,b,b+n,a+n)
  }
 }
 geometry.setIndex(index)
 const circle=Array.from({length:n},(_,j)=>[Math.cos(tau*j/n),Math.sin(tau*j/n)])
 const path=Array.from({length:steps+1},(_,i)=>{
  const u=i/perTurn,t=Math.min(u,turns-u),run=turns-.5
  const depth=t<=.125?0:t<.375?2*(t-.125)**2:t-.25
  const slope=T.MathUtils.clamp((t-.125)*4,0,1)
  return {c:Math.cos(tau*u),s:Math.sin(tau*u),ratio:u>turns/2?1-depth/run:depth/run,
   pitch:slope/(run*tau*R)}
 })
 function setLength(length){
  const h=length-2*radius
  let k=0
  for(const {c,s,ratio,pitch} of path){
   const p=h*pitch,cos=1/Math.sqrt(1+p*p),sin=p*cos
   for(const [a,b] of circle){
    const x=c*a-s*sin*b,y=cos*b,z=s*a+c*sin*b
    normal.setXYZ(k,x,y,z)
    position.setXYZ(k++,R*c+radius*x,-radius-h*ratio+radius*y,R*s+radius*z)
   }
  }
  position.setXYZ(start,R,-radius,0)
  position.setXYZ(end,R,-length+radius,0)
  normal.setXYZ(start,0,0,-1)
  normal.setXYZ(end,0,0,1)
  position.needsUpdate=normal.needsUpdate=true
  geometry.computeBoundingSphere()
  geometry.boundingBox=null
 }
 return {geometry,setLength}
}

function saddleGeometry(r){
 const outer=r+.016,section=new T.Shape()
 section.moveTo(outer,0)
 section.lineTo(outer,r)
 section.absarc(0,r,outer,0,Math.PI,false)
 section.lineTo(-outer,0);section.lineTo(-r,0)
 // Two bearing faces follow the flats on the twelve-sided wire. Round
 // off the sides of the throat where there is no axial load.
 section.absarc(0,r,r,Math.PI,2*Math.PI/3,true)
 section.lineTo(0,2*r)
 section.absarc(0,r,r,Math.PI/3,0,true)
 section.lineTo(r,0);section.closePath()
 const geo=new T.ExtrudeGeometry(section,{depth:1,curveSegments:20,bevelEnabled:false})
 const p=geo.attributes.position,step=tau/perTurn
 // Sweep the throat between the first two full sections of the flat
 // turn. Flare only the feet onto the seat, keeping the same lead-in
 // and lateral registration as the wire gauge changes.
 const inner=(windingRadius-outer)*Math.cos(2*step)
 const toe=2*(windingRadius-.002)-inner
 for(let j=0;j<p.count;j++){
  const a=(2-p.getZ(j))*step,d=windingRadius+p.getX(j)
  const foot=p.getZ(j)===1&&p.getY(j)===0
  p.setXYZ(j,foot&&p.getX(j)>r+.008?toe:d*Math.cos(a),p.getY(j),foot?-.0135:-d*Math.sin(a))
 }
 geo.computeVertexNormals()
 return geo
}

function create(values){
 const {mode,A,B,F,ready,blocked,springs,x,energy,parallel,series,duration}=measure(values)
 const k=makeKit(),{root}=k
 const {group,mesh,box,soft,cyl,sleeve,ring,mat,basic,shape,face,text,pack,steel,chrome,black,rubber,white,gold}=workshop(k)
 const body=mat('#12314a',1,.36,.26),trim=mat('#167584',1,.47,.24),screen=mat('#081e31')
 const copper=mat('#ff8e29',1,.52,.21),teal=mat('#0ee1cb',1,.5,.21)
 const warm=basic('#ffad4a'),aqua=basic('#5cebdc'),grid=basic('#244658')
 const tag=(o,i)=>{o.userData.slot=i;return o}
 const frame=group(),sides=[-1,1],ok=ready&&!blocked
 // Register the washer, head and socket on successive faces.
 function bolt([x,y,z],parent,r){
  cyl('z',r*1.26,.012,steel,[x,y,z],parent,r*1.26,24)
  cyl('z',r,.027,chrome,[x,y,z+.0195],parent,r*.88,18)
  cyl('z',r*.48,.003,black,[x,y,z+.0345],parent,r*.48,6)
 }
 // All fixed legends on a physical screen share one print plane. Keep
 // the original text sizes, colours and centres in panel coordinates.
 function legends(parent,w,h,rows,y=0){
  face(w,h,(ctx,W,H)=>{
   ctx.textAlign='center';ctx.textBaseline='middle'
   for(const [label,width,height,x,v,color='#ecf8fa'] of rows){
    ctx.font='700 '+Math.floor(height*420*.81)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
    ctx.fillStyle=color
    ctx.fillText(label,W*(.5+x/w),H*(.5-(v-y)/h),W*width/w)
   }
  },[0,y,.006],parent,0,0,0,420)
 }
 named(soft([7.63,.5,1.85],body,[0,deck-.25,0],frame,.065),'底座')
 named(soft([7.6,.32,.79],body,[0,ceiling+.16,0],frame,.053),'横梁')
 const post=3.58,pad=.184
 box([2*post-pad,.037,.012],trim,[0,ceiling+.16,.401],frame)
 for(const s of sides){
  const x=s*post
  cyl('y',.096,ceiling-deck,chrome,[x,(ceiling+deck)/2,0],frame)
  for(const t of sides)cyl('y',.156,.085,rubber,[s*3.36,deck-.5425,t*.65],frame)
  for(const y of [deck+.096,ceiling-.096]){
   sleeve('y',.097,.163,.192,trim,[x,y,0],frame)
   ring('y',.171,.008,gold,[x,y,0],frame,48)
  }
  box([pad,pad,.012],trim,[x,ceiling+.16,.401],frame)
  bolt([x,ceiling+.16,.413],frame,.058)
  const panel=group([s*2.484,.02,0],frame)
  named(soft([1.824,ceiling-deck,.35],body,[0,0,-.135],panel,.075),s<0?'分簧表壳':'储能表壳')
  soft([1.755,3.68,.064],trim,[0,0,.072],panel,.03)
  soft([1.677,3.601,.038],screen,[0,0,.123],panel,.018)
  const back=group([0,0,-.31],panel)
  back.rotation.y=Math.PI
  soft([1.662,3.641,.049],trim,[0,0,.0245],back,.022)
  soft([1.532,3.516,.04],body,[0,0,.069],back,.018)
  for(let j=0;j<6;j++)box([1.035,.052,.016],screen,[0,.661+j*.143,.097],back)
  for(const a of sides)for(const b of sides){
   bolt([a*.743,b*1.695,.148],panel,.035)
   bolt([a*.658,b*1.629,.095],back,.038)
  }
 }
 pack(frame)
 batchRigidParts(k,frame)
 // The chosen springs remain in their slots even before a linkage is selected.
 // B in the force calculation only represents a connected second spring.
 const selected=slots.slice(1,3).map(({options},i)=>options[values[i+1]])
 const labels=[modes[mode],...selected.map((name,i)=>'甲乙'[i]+' '+name),F?F+' N':'空载']
 for(const [i,label] of labels.entries()){
  const key=tag(named(group([(i-1.5)*1.84,deck-.25,.925]),slots[i].name),i)
  soft([1.733,.404,.07],trim,[0,0,.035],key,.03)
  soft([1.66,.344,.02],screen,[0,0,.08],key,.009)
  box([.053,.19,.012],i===1?warm:i===2?aqua:white,[-.71,0,.096],key)
  text(label,1.29,.252,[.044,0,.093],key)
 }
 for(const [i,choice] of selected.entries()){
  const card=tag(group([-2.484,.02+(i?-.825:.825),.142]),i+1)
  const tint=i?'#5cebdc':'#ffad4a'
  const s=ok?springs[i]:null
  const label=i&&mode===1&&values[2]?'备用':choice
  box([1.433,.026,.01],i?aqua:warm,[0,.314,.005],card)
  legends(card,1.46,1.42,[
   ['甲乙'[i]+'  '+label,1.43,.233,0,.561,tint],
   [s?fmt(s.force,'N'):'—',1.409,.315,0,.062],
   [s?fmt(s.dx*100,'cm'):'—',1.411,.26,0,-.283,tint],
   [s?fmt(s.energy*1000,'mJ'):'—',1.437,.206,0,-.585]
  ])
 }
 const graph=tag(group([2.484,.02,.142]),3)
 const rows=[['拉力 / N',1.28,.23,0,1.441]]
 const plot=group([-.512,-.386,0],graph)
 const unitX=.038,unitF=.128
 for(let i=0;i<=4;i++){
  const h=i*3*unitF,w=i*8*unitX
  box([32*unitX,.012,.006],i?grid:white,[16*unitX,h,.003],plot)
  box([.012,12*unitF,.006],i?grid:white,[w,6*unitF,.009],plot)
  if(i)rows.push([String(i*3),.212,.166,plot.position.x-.168,plot.position.y+h])
  rows.push([String(i*8),.204,.166,plot.position.x+w,plot.position.y-.146])
 }
 box([1.425,.023,.01],trim,[0,-1.005,.005],graph)
 rows.push(['伸长 / cm',1.25,.208,0,-.78],['最终储能',1.306,.211,0,-1.181],
  [ok?fmt(energy*1000,'mJ'):blocked?'超出行程':'待装配',1.49,.275,0,-1.49,ok?'#5cebdc':'#ffad4a'])
 legends(graph,1.64,3.31,rows)
 pack(graph)
 if(!ready)return {root,duration,update(){}}

 const zero=ceiling-seat-rest-(series?rest+joint:0)-bar/2
 const ruler=named(group([1.18,.02,0]),'伸长尺')
 soft([.58,ceiling-deck,.13],body,[0,0,-.065],ruler,.028)
 const ticks=[['cm',.41,.176,0,zero+.224]]
 for(let i=0;i<=32;i++){
  const y=zero-.02-i*cm,major=i%4===0
  const tick=box([major?.225:.106,.012,.008],major?white:aqua,[major?-.15:-.21,y,.004],ruler)
  if(i%16===0)named(tick,'刻线'+i)
  if(major)ticks.push([String(i),.246,.165,.127,y])
 }
 legends(ruler,.52,1.92,ticks,zero-.63)
 pack(ruler)
 const carrier=tag(named(group(),'移动横板'),0)
 const coils=springs.map(({k},i)=>{
  const x=parallel?(i?offset:-offset):0
  const holder=tag(group([x,ceiling-seat,0]),i+1)
  if(!series||!i){
   named(cyl('y',.252,seat,chrome,[0,seat/2,0],holder),'甲乙'[i]+'上座')
   ring('y',.262,.01,i?teal:copper,[0,seat/2,0],holder)
  }
  const radius=.024+.0025*k/25
  const {geometry,setLength}=wind(radius)
  named(mesh(geometry,i?teal:copper,[0,0,0],holder),'甲乙'[i]+'线圈')
  return {holder,setLength,radius,x}
 })
 const link=series?tag(named(cyl('y',.252,joint,chrome,[0,0,0]),'串联接片'),0):null
 if(link)ring('y',.263,.011,trim,[0,0,0],link)
 // Retain each flattened terminal turn against its own seat. The two
 // saddles at the series joint both follow the moving second holder.
 for(const [i,{holder,radius:r,x}] of coils.entries()){
  const saddle=saddleGeometry(r)
  const onLink=series&&i===0
  const upper=tag(mesh(saddle,chrome,[0,0,0],holder),i+1)
  upper.rotation.x=Math.PI
  named(upper,'甲乙'[i]+'上压片')
  const lower=tag(mesh(saddle,chrome,[x,onLink?joint:bar/2,0],onLink?coils[1].holder:carrier),i+1)
  named(lower,'甲乙'[i]+'下压片')
 }
 const half=parallel?.792:.319
 named(soft([half*2,bar,.535],trim,[0,0,0],carrier,.023),'下座')
 for(const s of sides)bolt([s*(half-.089),0,.2735],carrier,.036)
 pack(carrier)
 const pointer=new T.Shape([
  new T.Vector2(half,-.025),new T.Vector2(.856,-.025),new T.Vector2(.856,-.065),
  new T.Vector2(1.044,0),new T.Vector2(.856,.065),new T.Vector2(.856,.025),new T.Vector2(half,.025)
 ])
 named(shape(pointer,.038,warm,[0,0,.057],carrier,0),'指针')
 // Apply the resultant through the centre of the two parallel reactions.
 const loadX=parallel?offset*(B-A)/(A+B):0
 const clamp=tag(group([loadX,-bar/2,0],carrier),3)
 named(cyl('y',.127,.071,chrome,[0,-.0355,0],clamp),'拉头')
 named(cyl('y',.064,.085,copper,[0,-.1135,0],clamp,.105),'拉头锥套')
 const drive=tag(group([loadX,deck,0]),3)
 named(cyl('y',.203,.091,trim,[0,.0455,0],drive),'收绳器')
 named(sleeve('y',.031,.121,.069,gold,[0,.1255,0],drive,.077),'导绳孔')
 const wire=named(cyl('y',.025,1,chrome,[0,0,0],drive),'牵引索')
 const width=x*100*unitX,height=F*unitF
 const trace=named(group([0,0,.016],plot),'加载曲线')
 if(duration){
  const area=new T.Shape([new T.Vector2(0,0),new T.Vector2(width,0),new T.Vector2(width,height)])
  named(mesh(new T.ShapeGeometry(area),basic('#15988e'),[0,0,0],trace),'储能面积')
  box([Math.hypot(width,height),.025,.01],warm,[width/2,height/2,.006],trace).rotation.z=Math.atan2(height,width)
 }
 const dot=named(cyl('z',.044,.016,warm,[0,0,.037],plot),'加载点')
 dot.visible=ok
 let last
 function update(t){
  const p=duration?T.MathUtils.clamp(t/duration,0,1):0
  if(p===last)return
  last=p
  const h=springs[0].dx*p*cm*100
  coils[0].setLength(rest+h)
  if(link){
   link.position.y=ceiling-seat-rest-h-joint/2
   coils[1].holder.position.y=link.position.y-joint/2
  }
  if(B)coils[1].setLength(rest+springs[1].dx*p*cm*100)
  carrier.position.y=zero-x*p*cm*100
  wire.scale.y=carrier.position.y-bar/2-.156-deck-.091
  wire.position.y=.091+wire.scale.y/2
  trace.visible=p>0
  trace.scale.set(p||1,p||1,1)
  dot.position.set(width*p,height*p,.037)
 }
 update(0)
 return {root,duration,update}
}
