import * as T from 'three'
import {makeKit} from '../primitives.js'
import {workshop,named} from '../instrument-parts.js'

const heights=[0,.2,.45,.8,1.25,1.8],speeds=[0,1,2,2.5,3,4,5]
const delays=[null,0,.1,.2],targets=[0,.5,1,1.2,1.5,2,2.4,2.9],steps=[0,.1,.15,.2,.25,.3]
const g=10,halfBand=.1,slow=10
const fmt=(n,unit)=>Math.round(n*1000)/1000+' '+unit
const slots=[
 {name:'释放高度',options:heights.map(h=>h?h+' m':'未装支架')},
 {name:'水平初速',options:speeds.map(v=>v?v+' m/s':'未装抛球器')},
 {name:'对照球',options:delays.map(d=>d===null?'不装':d?'晚放 '+d+' s':'同步释放')},
 {name:'目标中心',options:targets.map(x=>x?x+' m':'不贴目标带')},
 {name:'频闪间隔',options:steps.map(t=>t?t+' s':'关')}
]
function measure([a,b,c,d,e]){
 const h=heights[a],v=speeds[b],delay=delays[c],target=targets[d],step=steps[e]
 const time=Math.sqrt(2*h/g),range=v*time,vy=g*time,offset=range-target
 const duration=h&&v?slow*(time+(delay??0)):0
 return {h,v,delay,target,step,time,range,vy,offset,duration}
}
function solve(values){
 const {h,v,delay,target,step,time,range,vy,offset,duration}=measure(values)
 const readings=[
  ['平抛用时',fmt(time,'s')],['水平射程',fmt(range,'m')],['着地速率',fmt(Math.hypot(v,vy),'m/s')],
  target?['落点偏差',fmt(offset,'m')]:
   delay!==null?['青球落时',fmt(time+delay,'s')]:
   step?['每闪横距',step<=time?fmt(v*step,'m'):'—']:
   ['着地俯角',Math.round(1800*Math.atan2(vy,v)/Math.PI)/10+'°']
 ]
 if(!duration)return {readings:readings.map(([name])=>[name,'—']),
  headline:'待装配',detail:'请设置'+[!h&&'释放高度',!v&&'水平初速'].filter(Boolean).join('和')+'。可加装青色对照球、目标带或频闪记录器。'}
 const hit=Math.abs(offset)<=halfBand+1e-9
 const headline=target?(hit?'落在目标带内':offset<0?'落在目标带左侧':'落在目标带右侧'):
  delay===null?'橙球水平抛出':delay?'橙球先落地':'两球同时落地'
 let detail='橙球触地前向右 '+fmt(v,'m/s')+'，向下 '+fmt(vy,'m/s')+'。'
 if(delay!==null)detail+=delay?'青球在 '+fmt(time+delay,'s')+' 时触地，晚 '+fmt(delay,'s')+'。':'青球与橙球始终等高，同时触地。'
 if(target)detail+='目标带含两端，偏差向右为正。'
 if(step){
  const n=Math.floor(time/step+1e-9),tail=time-step*n
  detail+=n?'橙球走完 '+n+' 个频闪间隔，每段水平前进 '+fmt(v*step,'m')+'。'+
   (tail>1e-9?'末段另用 '+fmt(tail,'s')+'。':'最后一闪恰好触地。'):'橙球在下次频闪前已触地，没有完整间隔。'
 }
 return {readings,headline,detail}
}

export const lab={
 title:'平抛与落点',clockScale:1/slow,
 intro:'橙球水平抛出，青球竖直下落。切到正面，看球心和频闪白点，每小格 0.1 m。顶部计时尺以秒为单位，底部橙色指针标出水平位移。',
 rule:'从橙球离开抛球器开始计时。经过 t 秒，水平位移 x＝v₀t，下降量 y＝gt²/2。下降到释放高度 h 时触地，用时 T＝√(2h/g)，射程 R＝v₀T。触地前的两个速度分量是向右的 v₀ 和向下的 gT，速率为 √(v₀²＋2gh)。',
 limit:'取 g＝10 m/s²，忽略空气阻力和自旋。两球等大，纵尺零点对准触地时的球心。慢放 10 倍，各球首次触地后停住。粉色目标带宽 0.2 m，按首次接触点判定。频闪从橙球抛出时开始，落地球可能遮住最后一个点。',
 source:['OpenStax《大学物理》第 3.4 节，抛体运动','https://openstax.org/books/college-physics-2e/pages/3-4-projectile-motion'],
 slots,presets:[
  {name:'双球齐落',values:[5,5,1,6,1]},
  {name:'延迟释放',values:[4,4,3,0,1]},
  {name:'落点挑战',values:[3,5,0,5,0]},
  {name:'频闪测量',values:[5,6,0,0,2]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

// Both axes use the same scale. The origin is at the height of a landed
// ball's centre and directly under the orange release point.
const unit=2,origin=-2.15,reference=-3.43,rest=-1.59,radius=.14,deck=rest-radius
const X=x=>origin+unit*x,Y=y=>rest+unit*y
const clock=t=>-.61+5.5*t,mid=(origin+reference)/2

function create(values){
 const {h,v,delay,target,step,time,range,duration}=measure(values)
 const k=makeKit(),{root}=k
 const {group,mesh,box,soft,cyl,ball,bolt,text,pack,mat,basic,chrome,rubber,gold}=workshop(k)
 const tag=(node,i)=>{node.userData.slot=i;return node}
 const body=mat('#102947',1,.38,.29),trim=mat('#217f90',1,.52,.21),panel=mat('#071f35',1,.06,.74)
 const grid=basic('#214055'),major=basic('#42657a'),ice=basic('#e5f7ff')
 const orange=basic('#ffb13e'),teal=basic('#38f4d3'),pink=basic('#ff76a2')
 const frame=group()
 named(soft([8.64,.79,1.3],body,[0,deck-.395,0],frame,.056),'接球台')
 named(soft([8.64,3.95,.236],trim,[0,.245,-.418],frame,.04),'背板')
 soft([8.48,3.87,.068],panel,[0,.245,-.266],frame,.026)
 soft([8.64,.44,.69],body,[0,2.44,-.215],frame,.057)
 for(const side of [-1,1]){
  bolt([side*4.12,2.44,.136],frame,.059)
  for(const z of [-.44,.44])cyl('y',.158,.088,rubber,[side*3.88,deck-.834,z],frame,.158,24)
  for(const y of [-1.09,1.71])bolt([side*4.11,y,-.226],frame,.038)
  // Rear uprights meet both the catch platform and the upper clock casing.
  box([.123,3.95,.048],body,[side*4.04,.245,-.56],frame)
  for(const y of [-1.52,2.01]){
   cyl('z',.042,.012,chrome,[side*4.04,y,-.59],frame,.042,16)
   cyl('z',.024,.004,panel,[side*4.04,y,-.598],frame,.024,6)
  }
 }
 for(const y of [-1.52,2.01])box([7.957,.085,.042],body,[0,y,-.557],frame)
 // Scales on the sighting plate and the front lip of the catch platform.
 for(let i=0;i<=30;i++){
  const x=X(i/10),strong=i%5===0
  box([strong?.016:.009,3.6,.005],strong?major:grid,[x,Y(.9),-.229],frame)
  const mark=box([strong?.026:.014,strong?.104:.06,.008],strong?ice:major,[x,deck-(strong?.111:.089),.654],frame)
  if(strong){
   named(mark,'横尺'+i)
   text(String(i/10),.385,.215,[x,deck-.259,.659],frame)
  }
 }
 for(let i=0;i<=18;i++){
  const y=Y(i/10),strong=i%5===0||i===18
  for(const [left,right] of h?[[-3.75,mid-.17],[mid+.17,3.85]]:[[-3.75,3.85]])
   box([right-left,strong?.016:.009,.005],strong?major:grid,[(left+right)/2,y,-.223],frame)
  if(strong){
   named(box([.115,.021,.006],ice,[-3.808,y,-.221],frame),'纵尺'+i)
   text(String(i/10),.295,.203,[-4.031,y,-.218],frame)
  }
 }
 text('x / m',.98,.22,[-3.23,deck-.2,.659],frame)
 text('h / m',.787,.225,[-3.5,2.44,.139],frame)
 text('慢放 ×10',1.195,.225,[-2.07,2.44,.139],frame,'#76efdb')
 text('t / s',.603,.217,[-1.121,2.44,.139],frame)
 named(box([4.52,.015,.022],major,[clock(.4),2.351,.141],frame),'时标轨')
 for(let i=0;i<=8;i++){
  const x=clock(i/10)
  named(box([.018,.061,.007],ice,[x,2.389,.1335],frame),'秒尺'+i)
  text(String(i/10),.418,.177,[x,2.513,.144],frame)
 }
 pack(frame)
 // Keep individually named divisions on the picking layer. Their visible
 // faces share a single unit box, including the horizontal and clock scales.
 const divisions=frame.children.filter(o=>o.name&&o.isMesh&&o.material===ice)
 const scale=new T.InstancedMesh(new T.BoxGeometry(),ice,divisions.length)
 const stamp=new T.Matrix4()
 divisions.forEach((o,i)=>{
  const {width,height,depth}=o.geometry.parameters
  scale.setMatrixAt(i,stamp.makeScale(width,height,depth).setPosition(o.position))
  o.layers.set(1);o.userData.batchSource=true
 })
 scale.raycast=()=>{};scale.userData.helper=true
 frame.add(scale)
 const labels=[h?'高 '+h+' m':'支架空位',v?v+' m/s':'抛球器空位',
  delay===null?'无对照球':delay?'晚 '+delay+' s':'同步下落',target?'靶 '+target+' m':'无目标带',step?'闪 '+step+' s':'频闪关']
 for(const [i,label] of labels.entries()){
  const key=tag(named(group([(i-2)*1.671,deck-.564,.65]),slots[i].name),i)
  soft([1.586,.359,.064],trim,[0,0,.032],key,.029)
  soft([1.53,.305,.024],panel,[0,0,.076],key,.011)
  box([.048,.176,.009],[ice,orange,teal,pink,ice][i],[-.681,0,.093],key)
  text(label,1.239,.23,[.05,0,.094],key)
 }
 if(target){
  const band=tag(group([X(target),deck,0]),3)
  // The tape is printed on the surface, with no physical step to trip a ball.
  const ink=basic('#e34684')
  ink.polygonOffset=true
  ink.polygonOffsetFactor=ink.polygonOffsetUnits=-1
  named(mesh(new T.PlaneGeometry(2*unit*halfBand,.80),ink,[0,0,.18],band),'目标带').rotation.x=-Math.PI/2
  for(const [w,l,z,color] of [[.4,.03,-.20,pink],[.4,.07,.54,pink],[.022,.12,-.12,ice]]){
   const mark=color.clone()
   mark.polygonOffset=true
   mark.polygonOffsetFactor=mark.polygonOffsetUnits=-2
   mesh(new T.PlaneGeometry(w,l),mark,[0,0,z],band).rotation.x=-Math.PI/2
  }
  box([.4,.034,.007],pink,[0,-.037,.654],band)
 }
 const idle={root,duration,update(){}}
 if(!h)return idle
 const lift=tag(group([mid,0,0]),0)
 named(soft([.334,3.95,.116],body,[0,.245,-.174],lift,.028),'升降槽')
 for(const s of [-1,1])cyl('y',.032,3.95,chrome,[s*.102,.245,-.084],lift,.032,20)
 const head=tag(group([mid,Y(h),0]),1)
 // Leave room behind the carriage without shifting its front face or either
 // release pole. The open backs of the shoes clear the fixed rail support.
 named(soft([.463,.344,.251],trim,[0,0,.0835],head,.046),'滑座')
 const bore=.034,back=.024,angle=Math.asin(back/bore)
 const profile=new T.Shape().moveTo(-.052,-back).lineTo(-.052,.042)
  .lineTo(.052,.042).lineTo(.052,-back).lineTo(bore*Math.cos(angle),-back)
  .absarc(0,0,bore,-angle,Math.PI+angle,false).closePath()
 const shoe=new T.ExtrudeGeometry(profile,{depth:.238,bevelEnabled:false,curveSegments:20})
 shoe.translate(0,0,-.119).rotateX(Math.PI/2)
 for(const s of [-1,1])named(mesh(shoe,gold,[s*.102,0,-.084],head),s<0?'左导轨滑套':'右导轨滑套')
 cyl('z',.12,.02,rubber,[0,0,.219],head)
 cyl('z',.092,.019,chrome,[0,0,.2385],head)
 bolt([0,0,.254],head,.045)
 if(!duration)return idle

 // At release, each pole face is exactly tangent to its ball. The green
 // retainer retracts sideways as soon as its release clock starts. Both
 // plungers keep their full length inside the stepped guide bores.
 const bearing=new T.LatheGeometry([[.073,-.079],[.103,-.079],[.103,.067],
  [.092,.079],[.073,.079],[.073,-.079]].map(p=>new T.Vector2(...p)),32).rotateZ(-Math.PI/2)
 const collar=new T.TorusGeometry(.112,.009,8,32).rotateY(Math.PI/2)
 const arm=(side,index)=>{
  const assembly=tag(group([side*.2315,0,0],head),index)
  const guide=named(mesh(bearing,chrome,[side*.079,0,0],assembly),side>0?'推头导套':'吸头导套')
  guide.rotation.y=side>0?0:Math.PI
  mesh(collar,gold,[side*.111,0,0],assembly)
  const stroke=.1535
  const pole=named(cyl('x',.071,stroke,side>0?orange:teal,[0,0,0],assembly,.071,32),side>0?'推头':'吸头')
  return length=>{pole.position.x=side*(.158+length-stroke/2)}
 }
 const extend=arm(1,1),hold=delay===null?null:arm(-1,2)
 const length=(origin-reference)/2-radius-.2315-.158
 const makeBall=(x,color,index,name)=>{
  const m=mat(color,1,.31,.196)
  m.emissive.set(color);m.emissiveIntensity=.34
  return tag(named(ball(radius,m,[x,Y(h),0]),name),index)
 }
 const main=makeBall(origin,'#ff800e',1,'平抛球')
 const other=hold?makeBall(reference,'#1adfc3',2,'对照球体'):null
 const cursor=named(cyl('z',.054,.022,orange,[clock(0),2.351,.163]),'时标')
 const guide=tag(group(),4)
 // A quadratic Bézier with its control point on the initial horizontal
 // tangent is the exact trajectory, linearly parameterized in time.
 const arc=new T.QuadraticBezierCurve3(new T.Vector3(origin,Y(h),-.184),
  new T.Vector3(X(range/2),Y(h),-.184),new T.Vector3(X(range),rest,-.184))
 // Both tubes use elapsed time for their cross-sections. The analytic
 // tangent avoids a small tilt at the horizontal release point.
 arc.getPointAt=arc.getPoint
 arc.getTangentAt=(u,out=new T.Vector3())=>out.set(range,-2*h*u,0).normalize()
 const segments=120,sides=8
 const tube=(r,m)=>mesh(new T.TubeGeometry(arc,segments,r,sides,false),m,[0,0,0],guide)
 named(tube(.011,basic('#966637')),'预测线')
 const trail=named(tube(.022,orange),'平抛轨迹')
 const {position,normal}=trail.geometry.attributes,centre=new T.Vector3(),tangent=new T.Vector3()
 position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
 let last=0
 function section(i,u){
  arc.getPoint(u,centre);arc.getTangentAt(u,tangent)
  // The first ring is immutable. Rotate its radial directions in the
  // plotting plane so every end ring stays normal to the instantaneous v.
  for(let j=0;j<=sides;j++){
   const k=i*(sides+1)+j,s=normal.getY(j),nz=normal.getZ(j)
   const nx=-s*tangent.y,ny=s*tangent.x
   normal.setXYZ(k,nx,ny,nz)
   position.setXYZ(k,centre.x+.022*nx,centre.y+.022*ny,centre.z+.022*nz)
  }
 }
 const marks=[]
 if(step)for(let i=0;i*step<=time+1e-9;i++){
  const p=arc.getPoint(Math.min(1,i*step/time))
  const dot=named(group([p.x,p.y,-.154],guide),'频闪点'+i)
  cyl('z',.065,.008,body,[0,0,0],dot,.065,24)
  cyl('z',.045,.008,ice,[0,0,.008],dot,.045,24)
  marks.push(dot)
 }
 // The two concentric faces light up in the same order on every seek.
 const flashes=marks.length?[0,1].map(j=>{
  const source=marks[0].children[j],row=new T.InstancedMesh(source.geometry,source.material,marks.length)
  marks.forEach((dot,i)=>{
   const face=dot.children[j]
   face.layers.set(1);face.userData.batchSource=true
   face.updateMatrix()
   row.setMatrixAt(i,stamp.makeTranslation(...dot.position.toArray()).multiply(face.matrix))
  })
  row.computeBoundingSphere();row.userData.helper=true;row.raycast=()=>{}
  guide.add(row)
  return row
 }):[]
 const drop=other?tag(named(box([.022,1,.012],teal,[reference,0,-.179]),'竖落轨迹'),2):null
 const level=delay===0?tag(named(group([0,0,-.214]),'等高线'),2):null
 const dashStrip=(x,count)=>{
  const strip=group([x,0,0],level)
  for(let i=0;i<count;i++)box([.58/count,.013,.006],teal,[(i+.5)/count,0,0],strip)
  return pack(strip)
 }
 const right=level&&dashStrip(mid+.17,32)
 if(level)dashStrip(reference,3).scale.x=mid-.17-reference
 const indicator=tag(named(group([0,deck,0]),'落点指针'),1)
 box([.044,.009,.5095],orange,[0,.0045,.41475],indicator)
 box([.043,.0245,.009],orange,[0,-.01225,.665],indicator)
 box([.043,.121,.009],orange,[0,-.085,.665],indicator)
 pack(indicator)
 function update(t){
  const now=T.MathUtils.clamp(t,0,duration)/slow,flight=Math.min(time,now)
  main.position.set(X(v*flight),Y(Math.max(0,h-g*flight**2/2)),0)
  extend(length-.086*Math.min(1,now/.04))
  cursor.position.x=clock(now)
  const u=flight/time,next=Math.ceil(segments*u)
  if(last&&last!==next)section(last,last/segments)
  if(next)section(next,u)
  last=next
  position.needsUpdate=normal.needsUpdate=true
  trail.geometry.setDrawRange(0,next*sides*6)
  const lit=step?Math.min(marks.length,Math.floor((flight+1e-9)/step)+1):0
  marks.forEach((m,i)=>{m.visible=i<lit})
  for(const row of flashes)row.count=lit
  indicator.position.x=main.position.x
  if(other){
   const age=T.MathUtils.clamp(now-delay,0,time),distance=unit*g*age**2/2
   hold(length-.086*Math.min(1,age/.04))
   other.position.y=Y(h)-distance
   drop.visible=age>0
   drop.position.y=Y(h)-distance/2
   drop.scale.y=distance||1
   if(level){
    level.position.y=main.position.y
    right.scale.x=main.position.x-right.position.x
   }
  }
 }
 update(0)
 return {root,duration,update}
}
