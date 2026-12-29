import * as T from 'three'
import {measure} from './lesson-trace.js'
import {studyPart} from './study-part.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {hyperPoint,spinState,beatState,arithmeticValue} from './spectrum.js'
import {round} from './courses.js'

const {PI,sin,cos,tan,sqrt,log10,min,max,atan2,hypot}=Math
const tau=2*PI,D=PI/180,O=[0,0,0],up=new T.Vector3(0,1,0)
const blue='#2276e8',navy='#1d374b',gray='#487182',aqua='#2fdac4',teal='#048f88',coral='#f64b3d',gold='#ffb82f',amber='#ff7b1d',sky='#71ddfb',snow='#f4fff6',steel='#b7cfdd',cream='#fff1ce'
const add=(p,q)=>p.map((x,i)=>x+q[i])
const lerp=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t)
const polar=(r,q,z=0)=>[r*cos(q),r*sin(q),z]
const clamp=(x,a,b)=>min(b,max(a,x))
const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)}
const next=(x,l,r,s=1)=>round(x+s)>r?l:round(x+s)
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
const named=(o,key,data)=>{o.name=key;Object.assign(o.userData,data);return o}
function paint(k,c,gloss=.113,metal=.25){
 const m=k.mat(c,1,metal,.234)
 m.emissive.set(c);m.emissiveIntensity=gloss
 return m
}
function rim(k,r,d,c,p=O,g){
 return k.mesh(new T.TorusGeometry(r,d,9,100),c,p,g)
}
function disc(k,r,h,c,p,g,n=52){
 const o=k.mesh(new T.CylinderGeometry(r,r,h,n),c,p,g)
 o.rotation.x=PI/2;return o
}
function jewel(k,p,r,color,g){
 const o=k.group(p,g)
 disc(k,r,.064,navy,O,o,28)
 rim(k,r*.872,r*.114,paint(k,cream),[0,0,.032],o)
 k.ball(r*.714,paint(k,color,.18),[0,0,.057],o)
 return o
}
function panel(k,points,c,alpha,g){
 const geo=new T.BufferGeometry(),indices=[]
 for(let i=2;i<points.length;i++)indices.push(0,i-1,i)
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setIndex(indices);geo.computeVertexNormals()
 return k.mesh(geo,k.basic(c,alpha),O,g)
}
function engravingShape(items){
 const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const parts={a:[-.289,.5,.289,.5],b:[.289,.5,.289,0],c:[.289,0,.289,-.5],d:[-.289,-.5,.289,-.5],e:[-.289,0,-.289,-.5],f:[-.289,.5,-.289,0],g:[-.289,0,.289,0]}
 const data=[]
 for(const [text,x,y,z,size] of items){
  const label=String(text)
  for(let i=0;i<label.length;i++)for(const ch of digits[label[i]]||''){
   const [x1,y1,x2,y2]=parts[ch],cx=x+(i-(label.length-1)*.5)*size*.832
   const dx=(y2-y1)*size*.124,dy=(x1-x2)*size*.124
   const a=[cx+x1*size+dx+dy,y+y1*size+dy-dx,z],b=[cx+x1*size-dx+dy,y+y1*size-dy-dx,z]
   const c=[cx+x2*size-dx-dy,y+y2*size-dy+dx,z],d=[cx+x2*size+dx-dy,y+y2*size+dy+dx,z]
   data.push(...a,...b,...c,...a,...c,...d)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
 return geo
}
function engraving(k,items,color,g){
 return k.mesh(engravingShape(items),k.basic(color),O,g)
}
function segments(k,list,color,opacity=.92,g=k.root){
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(list.flat(2),3))
 const o=new T.LineSegments(geom,new T.LineBasicMaterial({color,opacity,transparent:opacity<1}))
 g.add(o);return o
}
// Reuse a cylinder and change only its transform when one or both end points move.
function beam(k,r,m,g){
 const o=k.mesh(new T.CylinderGeometry(r,r,1,14),m,O,g),v=new T.Vector3()
 o.move=(a,b)=>{
  v.fromArray(b).sub(o.position.fromArray(a))
  const length=v.length()
  o.visible=length>1e-8;o.scale.y=max(.000001,length)
  if(o.visible){
   o.position.addScaledVector(v,.5)
   o.quaternion.setFromUnitVectors(up,v.normalize())
  }
 }
 return o
}
function animate(k,fn){fn(0);k.tick(fn)}
// Different radii share the same collar, bezel and button inside one kit.
function dialPins(k){
 const mount=new T.CylinderGeometry(1,1,.064,24).rotateX(PI/2)
 const trim=new T.TorusGeometry(.872,.114,7,32),cap=new T.SphereGeometry(.714,20,12)
 const edge=paint(k,cream)
 return (p,r,color,parent)=>{
  const pin=k.group(p,parent)
  k.mesh(mount,navy,O,pin).scale.set(r,r,1)
  k.mesh(trim,edge,[0,0,.032],pin).scale.setScalar(r)
  k.mesh(cap,paint(k,color,.18),[0,0,.057],pin).scale.setScalar(r)
  return pin
 }
}
function squarelaw(k,[a,b],step){
 // The fixed ruler sits lower than the board and supports the whole model.
 k.grounded=true
 k.view(.218,.247,.998)
 const u=3.318/(a+b),tiles=[],grids=[],badges=[]
 studyPart([
  k.soft([3.646,3.646,.193],paint(k,navy),[0,0,-.248],undefined,.083),
  k.soft([3.531,3.531,.067],paint(k,steel),[0,0,-.118],undefined,.03)
 ],'正方形拼板底座','四块拼片合拢后围成边长 a + b 的正方形。算面积时只数拼片，不把底座外沿算进去。')
 studyPart(copies(k.root,new T.CylinderGeometry(.049,.059,.016,8).rotateX(PI/2),paint(k,steel),[0,1,2,3],
  (o,i)=>o.position.set(i%2?1.635:-1.635,i<2?1.635:-1.635,-.3525)),
 '底座背面垫脚','四个垫脚支住底板背面。翻到背面看，拼片分开时底板和垫脚仍留在原位。')
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const width=i?b:a,height=j?b:a
  const p=[i?a*u/2:-b*u/2,j?a*u/2:-b*u/2,0]
  const g=named(k.group(p),'tile',{width,height,i,j,u})
  if(!i&&!j)studyPart(g,'平方项 a²','左下角的拼片横竖都长 a，面积是 '+a+' × '+a+' = '+a*a+' 平方厘米。')
  else if(i&&j)studyPart(g,'平方项 b²','右上角的拼片横竖都长 b，面积是 '+b+' × '+b+' = '+b*b+' 平方厘米。')
  else if(j)studyPart(g,'左上乘积块','这一块横向长 a，竖向长 b。面积是 ab，和下方的 a² 拼片共用一条长为 a 的边。')
  else studyPart(g,'右下乘积块','这一块横向长 b，竖向长 a。它与左上那块面积相等，两块合计 2ab。')
  const m=paint(k,[[teal,blue],[blue,amber]][i][j])
  k.soft([u*width,u*height,.169],m,O,g,.033)
  const size=min(.392,u*min(height,width)*.667,(width*u/2-.052)/.678)
  // Stop at the flat edges of the tile and leave the badge footprint clear.
  const ruling=[]
  for(const vertical of [true,false]){
   const n=vertical?width:height,limit=(vertical?height:width)*u/2-.034
   const inset=size*(vertical?.5:.678)+.005
   for(let m=1;m<n;m++){
    const offset=(m-n/2)*u,point=t=>vertical?[offset,t,.0855]:[t,offset,.0855]
    if(Math.abs(offset)<size*(vertical?.678:.5)+.005)ruling.push([point(-limit),point(-inset)],[point(inset),point(limit)])
    else ruling.push([point(-limit),point(limit)])
   }
  }
  if(ruling.length)grids.push(segments(k,ruling,snow,.49,g))
  badges.push(k.soft([size*1.356,size,.04],navy,[0,0,.1045],g,.017),
   engraving(k,[[width*height,0,0,.126,size*.573]],snow,g))
  k.bind(g,i,next(i?b:a,i?1:2,i?4:6))
  tiles.push({g,p,i,j})
 }
 studyPart(grids,'拼片方格线','沿拼片边缘数白线分出的行和列。每个小格占 1 平方厘米，用行数乘列数就能核对这块拼片的面积。')
 studyPart(badges,'拼片面积牌','四张牌都以平方厘米为单位。两块蓝片各占 '+a*b+' 平方厘米，求和时要把这个数加两次，所以展开式里有 2ab。')
 const rulerY=-2.182,gauge=[k.soft([3.54,.186,.295],steel,[0,rulerY,-.197],undefined,.026)]
 for(const sign of [-1,1])gauge.push(k.soft([.123,.552,.04],navy,[sign*1.47,-1.923,-.3645],undefined,.012))
 const split=(a-b)*u/2
 for(const [x,width,color] of [[-b*u/2,a,teal],[a*u/2,b,amber]]){
  const strip=k.box([width*u-.022,.044,.009],color,[x,rulerY-.02,-.045])
  if(color===teal)studyPart(strip,'边长 a','从左端到竖缝是 '+a+' 厘米。这个长度也是左边两块拼片的宽。')
  else studyPart(strip,'边长 b','从竖缝到右端是 '+b+' 厘米。把它接在 a 后面就得到大正方形的边长。')
 }
 const marks=[-1.659,split,1.659].map(x=>k.box([.022,.126,.009],navy,[x,rulerY,-.045]))
 const ticks=[]
 for(let j=1;j<a+b;j++)if(j!==a)ticks.push(-1.659+j*u)
 studyPart(copies(k.root,new T.BoxGeometry(.013,.033,.009),k.basic(navy),ticks,
  (o,x)=>o.position.set(x,rulerY+.032,-.045)),'厘米刻度','相邻两条刻线相距一厘米，和拼片上每个方格的边长一致。数一数两段分别有几格。')
 studyPart(gauge,'边长分段尺','沿下边先量 a，再量 b，总长为 '+(a+b)+' 厘米。竖边也这样分段，交叉切开便得到四块。')
 studyPart(marks,'边长分界线','尺上中间的短线对准合拢后的竖缝。它到左端刻线的距离是 '+a+' 厘米，到右端刻线是 '+b+' 厘米，只有 a 和 b 相等时才平分底边。')
 k.label('a = '+a+' cm',[-b*u/2,rulerY,0],teal)
 k.label('b = '+b+' cm',[a*u/2,rulerY,0],amber)
 if(step===2)k.label('两块各 '+a*b+' cm²',[0,0,.21],blue)
 animate(k,t=>{
  const gap=[0,ease(t),1,1-ease(t)][step]
  for(const {g,p,i,j} of tiles)g.position.set(p[0]+(2*i-1)*.176*gap,p[1]+(2*j-1)*.176*gap,(i!==j?.126:.013)*gap+(step===2&&i!==j?.382*sin(PI*t):.052*sin(t*PI)))
 })
}
// Flat-ended bearings for the overlapping strips on the two geometry boards.
// The domed button and the trim sit on the same shoulder.
function plotPins(k){
 const foot=new T.CylinderGeometry(1,1,.034,32).rotateX(PI/2)
 const trim=new T.TorusGeometry(.854,.102,8,32)
 const button=new T.SphereGeometry(.695,24,8,0,tau,0,PI/2).rotateX(PI/2)
 const edge=paint(k,cream)
 return (p,r,c,z=0)=>{
  const g=k.group(p)
  k.mesh(foot,navy,[0,0,z+.017],g).scale.set(r,r,1)
  k.mesh(trim,edge,[0,0,z+.034+.102*r],g).scale.setScalar(r)
  k.mesh(button,paint(k,c,.18),[0,0,z+.034],g).scale.setScalar(r)
  return g
 }
}
function inscribed(k,[a,q],step){
 k.view(0,0,1.054)
 const R=1.84,start=-PI/2-a*D/2,end=start+a*D,A=polar(R,start),B=polar(R,end),P=polar(R,PI/2+q*D)
 const pin=plotPins(k)
 const hinge=(p,z,r,c,top)=>{
  const g=pin([p[0],p[1],z],r,c)
  disc(k,.044,top+.031,steel,[0,0,(top-.031)/2-z],g,24)
  return g
 }
 const strip=(p,t,z,w,h,m)=>{
  const dx=t[0]-p[0],dy=t[1]-p[1]
  const o=k.box([w,hypot(dx,dy),h],m,[(t[0]+p[0])/2,(t[1]+p[1])/2,z+h/2])
  o.rotation.z=atan2(-dx,dy)
  return o
 }
 const band=(from,to,color)=>{
  const shape=new T.Shape()
  shape.absarc(0,0,R+.059,from,to,false)
  shape.absarc(0,0,R-.059,to,from,true)
  shape.closePath()
  const geometry=new T.ExtrudeGeometry(shape,{depth:.049,bevelEnabled:false,curveSegments:Math.ceil((to-from)*14)})
  return k.mesh(geometry,paint(k,color),[0,0,-.08])
 }
 studyPart([
  disc(k,R+.078,.108,k.mat('#a8d8e5',.279,.27,.261),[0,0,-.134],undefined,144),
  rim(k,R-.093,.012,steel,[0,0,-.068])
 ],'圆面与圆周','圆周上的每一点到圆心的距离都相等。A、B 和 P 都在这条圆周上。')
 studyPart(band(end,start+tau,navy),'经过 P 的弧','蓝色弧连接 A 和 B，动点 P 在这段弧上移动。读圆周角时，要看另一段橙色弧。')
 const marked=named(band(start,end,amber),'arc',{a,A,B,P})
 studyPart(marked,'所对的弧 AB','从 A 到 B 有两段弧。这里选不经过 P 的一段，圆心角和圆周角都对着它。')
 k.bind(marked,0,next(a,40,180,20))
 // Stack OA below OB and PA below PB. The spacers end at the two
 // mating faces instead of passing through the centre of either strip.
 const spacers=[]
 for(const [i,p] of [A,B].entries()){
  const low=-.004+i*.016,high=.146+i*.02
  studyPart(strip(O,p,low,.062,.016,amber),'半径 OA、OB','两条半径从圆心伸向弧的两端。它们的方向相反时，AB 就是一条直径。')
  studyPart(strip(p,P,high,.056,.02,paint(k,teal)),'弦 PA、PB','两条弦在圆周上的 P 点相交。移动 P 时，弦长可以变，所对的弧仍是原来那一段。')
  spacers.push(disc(k,.044,high-low-.016,steel,[p[0],p[1],(low+.016+high)/2],undefined,24))
  const endpoint=hinge(p,high+.02,.089,gold,low)
  if(i)studyPart(endpoint,'弧端点 B','B 是橙色弧的右端。沿 OB 看圆心角的一边，沿 PB 看圆周角的一边。')
  else studyPart(endpoint,'弧端点 A','A 是橙色弧的左端。OA 和 PA 连到同一位置，分别从圆心和圆周出发。')
  k.bind(endpoint,0,next(a,40,180,20))
 }
 studyPart(spacers,'端点隔柱','两根隔柱把弦架在半径上方。从正面看，弦与半径仍准确对准同一个端点。')
 const s=atan2(A[1]-P[1],A[0]-P[0])
 function wedge(center,from,span,r,c,name,note){
  const z=center===O?.042:.202
  const shape=new T.RingGeometry(center===O?.091:.142,r,42,1,from,span)
  const face=named(k.mesh(shape,k.basic(c,.54),add(center,[0,0,z])),'wedge',{span})
  const arc=k.mesh(new T.TorusGeometry(r,.018,8,42,span).rotateZ(from),c,add(center,[0,0,z+.018]))
  studyPart([face,arc],name,note)
 }
 wedge(O,start,a*D,.407,amber,'圆心角 AOB','角的顶点在 O。两条半径张开的角是 '+a+'°，对应下方选出的弧。')
 wedge(P,s,a*D/2,.561,teal,'圆周角 APB','顶点 P 在另一段弧上。这个角等于同弧圆心角的一半，当前为 '+a/2+'°。')
 const origin=pin([0,0,.028],.08,navy)
 disc(k,.044,.076,steel,[0,0,-.07],origin,24)
 studyPart(origin,'圆心 O','圆心是两条半径共同的起点。把它和圆周上的 P 区分开，才能认准两种角。')
 const pointer=studyPart(hinge(P,.186,.127,coral,.146),'圆周动点 P','拖动 P 会改变两条弦的方向。只要它留在同一段弧上，且 A、B 不动，圆周角就不变。')
 k.dragXY(pointer,Object.assign((x,y)=>({1:clamp(15*Math.round(atan2(-x,y)/D/15),-60,60)}),{planeZ:pointer.position.z}))
 const glow=studyPart(k.ball(.057,k.basic(cream)),'沿弧光点','光点从 A 沿所选弧走向 B，帮助辨认圆周角所对的那段弧。')
 k.label('O · '+a+'°',[0,0,.112],amber)
 k.label('P · '+a/2+'°',P,coral)
 k.label('A',A,teal);k.label('B',B,teal)
 animate(k,t=>{
  glow.position.fromArray(polar(R,start+ease(t)*a*D,.357))
  pointer.children[2].scale.z=.127*(1+(step===2?.32:.12)*sin(PI*t))
 })
}
function expo(k,[period,t],step){
 k.grounded=true
 k.view(.019,.037,1.02)
 const X=x=>-2.948+x*.984,Y=x=>-1.435+3.012*2**((x-6)/period)
 const base=k.soft([6.708,.2545,1.072],paint(k,navy),[0,-1.66225,0],undefined,.054)
 const support=copies(k.root,new T.CylinderGeometry(.176,.208,.1,32),paint(k,gray),seq(6,(_,j)=>j),
  (o,j)=>o.position.set(X(j),-1.485,0))
 const tube=new T.CylinderGeometry(.174,.174,1,36)
 const cap=new T.CylinderGeometry(.202,.202,.017,40)
 const edge=new T.CylinderGeometry(.202,.202,.008,40)
 const stems=[teal,amber].map(c=>k.mat(c,.491,.163,.241)),lids=[paint(k,blue),paint(k,gold)]
 const scale=[],digits=[],lips=[]
 for(let j=0;j<=6;j++){
  const h=Y(j)+1.435,g=named(k.group([X(j),-1.435,0]),'sample',{h,j})
  if(j===0)studyPart(g,'初始值柱','经过时间为零时，指数为零。最左一柱的高度代表初始值 1，所有倍数都以它为基准。')
  else if(j===period)studyPart(g,'首次倍增柱','从起点向右数 '+period+' 小时就走完一个倍增时间。这根柱的高度是初始值柱的两倍。')
  else if(j===t)studyPart(g,'当前时刻柱','选中的第 '+t+' 小时对应 '+t+'/'+period+' 个倍增时间。柱顶与曲线上这个时刻的读数等高。')
  else studyPart(g,'整点采样柱','各柱间隔一小时。任选相隔 '+period+' 小时的两根柱，后一根的高度都是前一根的两倍。')
  // Even the shortest stem has its cap entirely below the value plane.
  const stem=h-.025,i=Number(j===t)
  k.mesh(tube,stems[i],[0,stem/2,0],g).scale.y=stem
  k.mesh(cap,lids[i],[0,stem+.0085,0],g)
  lips.push(k.mesh(edge,snow,[0,h-.004,0],g))
  k.bind(g,1,j)
  digits.push([j,X(j),-1.662,.5365,.159])
  scale.push([[X(j),-1.435,-.251],[X(j),1.691,-.251]])
 }
 studyPart(lips,'整点柱顶刻线','白色顶面标出每根柱的准确高度。从相同的起点量到顶面，才可以比较两个整点的读数。')
 for(let i=0;i<5;i++)scale.push([[X(0),-1.435+i*.753,-.251],[X(6),-1.435+i*.753,-.251]])
 const grid=[k.soft([6.09,3.296,.046],k.mat(sky,.095),[.004,.113,-.275],undefined,.019)]
 for(const side of [-1,1])grid.push(k.soft([.068,3.308,.104],steel,[.004+side*3.079,.119,-.275],undefined,.022))
 studyPart(grid,'网格背板与立柱','两侧立柱托住竖直背板。正对背板观察，可以减小曲线和柱顶前后错开造成的读数偏差。')
 studyPart(segments(k,scale,'#8daeb6',.66),'线性读数网格','横向每格是一小时，纵向等距代表等量增加。更换倍增时间后，纵向比例会随之调整。')
 studyPart([base,support],'小时刻度座','七个柱座的上沿在同一水平面，表示读数零点。最左一柱从这个平面向上量出的高度代表初始值 1。')
 studyPart(engraving(k,digits,snow),'经过小时数','从 0 到 6 标的是经过的小时数。相邻数字间的时间一样长，柱高的增加量却越来越大。')
 const point=x=>[X(x),Y(x),.246]
 const curve=named(k.tube(seq(102,i=>point(i*6)),.034,paint(k,teal)),'exponential')
 studyPart(curve,'指数增长曲线','整点之间也在连续增长。时间增加 T 小时，指数 t/T 就增加 1，曲线高度随之翻倍。')
 k.bind(curve,0,next(period,1,4))
 // Short links bridge the cap fronts at z=.202 and the back of the tube.
 const links=copies(k.root,new T.CylinderGeometry(.006,.006,.01,16).rotateX(PI/2),paint(k,steel),seq(6,(_,j)=>j),
  (o,j)=>o.position.set(X(j),Y(j)-.003,.207))
 studyPart(links,'整点连接销','每根短销把一个柱顶与曲线上的整点位置连起来。整点之间虽然没有柱子，曲线上仍能读出对应时刻的值。')
 const peg=named(k.group(point(t)),'reading',{t})
 disc(k,.122,.016,navy,[0,0,.042],peg)
 const trim=new T.TorusGeometry(.113,.006,8,48)
 studyPart(k.mesh(trim,paint(k,cream),[0,0,.056],peg),'读数定位环','环心对准所选时刻的曲线位置。光点经过时，仍可从外环辨认当前选中的整点。')
 const lens=new T.SphereGeometry(.104,32,10,0,tau,0,PI/2).rotateX(PI/2).scale(1,1,.02/.104)
 k.mesh(lens,paint(k,coral,.18),[0,0,.05],peg)
 studyPart(peg,'时刻读数点','沿横向拖动可选整点。即使时间不是 T 的整数倍，也能用 2 的 t/T 次幂求读数。')
 k.dragXY(peg,Object.assign(x=>({1:clamp(Math.round((x-X(0))/.984),0,6)}),{planeZ:peg.position.z}))
 k.label('t = '+t+' h'+(t===0?' · 初始值 1':t===period?' · 翻倍':''),[0,0,.07],coral,peg)
 if(t!==0)k.label('初始值 1',[X(0),Y(0),.135],teal)
 if(t!==period&&(step===1||t===0))k.label('翻倍',[X(period),Y(period),.189],amber)
 const p=studyPart(k.ball(.059,k.basic(gold)),'增长轨迹光点','从初始值沿曲线追踪变化。光点经过两个相邻整点之间的位置时，强度也在连续改变。')
 animate(k,u=>{
  p.position.fromArray(point(ease(u)*(step===1?period:step===3?t:6)))
  // Keep the plotted coordinates exact while crossing the raised reader.
  const distance=p.position.distanceTo(peg.position)
  p.position.z+=.1+.04*ease((.28-distance)/.095)
 })
}
function logscale(k,[a,b],step){
 k.grounded=true
 k.view(.061,.101,1.071)
 const x0=-3.061,pitch=3.061,X=v=>pitch*log10(v)
 const dark=paint(k,navy),goldM=paint(k,gold)
 const railY=1.113,railZ=-.174,railR=.027,span=3.2215
 const frame=[k.soft([6.816,2.083,.273],dark,[0,0,-.29],undefined,.092)]
 for(const sign of [-1,1]){
  frame.push(k.rod([-span,sign*railY,railZ],[span,sign*railY,railZ],railR,goldM))
  frame.push(k.box([2*span,.015,.076],gray,[0,sign*1.049,-.29]))
  for(const side of [-1,1])frame.push(k.box([.095,.133,.272],steel,[side*(span+.0475),sign*1.108,-.192]))
 }
 const fastener=new T.CylinderGeometry(.049,.049,.023,6).rotateX(PI/2)
 frame.push(copies(k.root,fastener,goldM,[0,1,2,3],(o,i)=>o.position.set(i%2?3.19:-3.19,i<2?.811:-.811,-.438)))
 studyPart(frame,'平移导轨与尺座','两把尺沿同一方向排列，滑尺移动时各段长度不变，才能把两段对数距离首尾相接。')
 const upper=named(k.group(),'slider')
 const tickShape=new T.BoxGeometry(1,.254,.004)
 const surface=.0085+.166/2
 for(const sliding of [false,true]){
  const g=sliding?upper:k.group([x0,0,0]),sign=sliding?1:-1,N=sliding?10:100,width=X(N)
  if(sliding)studyPart(g,'上方滑尺','从 1 量到第二个因数 b，长度为 lg b 个对数单位。这段长度随滑尺一起移到新的起点。')
  else studyPart(g,'下方固定尺','固定尺从 1 排到 100。由 1 到 10 和由 10 到 100 距离相等，两段都表示乘以十。')
  for(const h of [.259,.674])k.box([width+.056,.085,.079],steel,[width/2,sign*h,-.114],g)
  k.soft([width+.356,.747,.166],sliding?goldM:k.basic(cream),[width/2,sign*.473,.0085],g,.054)
  const digits=[],ticks=[],marks=[],minor=[]
  for(let i=1;i<=N;i++){
   const x=X(i),major=i<11||i%10===0
   if(major){
    const mark=k.mesh(tickShape,navy,[x,sign*.287,surface+.002],g)
    // A decade ends next to a tenth on the left and a unit on the right.
    const spacing=i<=10?.1:1
    mark.scale.x=min(.028,.64*(X(i+spacing)-x))
    marks.push(mark)
    if(i<=9&&i>=2)k.bind(mark,sliding?1:0,i)
   }else minor.push(i)
   if(major&&i!==70&&i!==90)digits.push([i,x,.594*sign,.094,i<9?.141:.091])
  }
  if(minor.length)marks.push(copies(g,new T.BoxGeometry(1,.14,.004),k.basic(navy),minor,(o,i)=>{
   o.position.set(X(i),sign*.23,surface+.002);o.scale.x=min(.016,.56*(X(i+1)-X(i)))
  }))
  for(let j=1;j<10;j++)for(let i=1;i<10;i++){
   const x=X(j+i*.1)
   ticks.push([[x,sign*.16,surface+.002],[x,sign*(i===5?.317:.252),surface+.002]])
  }
  marks.push(segments(k,ticks,navy,.92,g),engraving(k,digits,navy,g))
  if(sliding)studyPart(marks,'滑尺刻度','在滑尺上找到 b。相邻整数的比值逐渐接近 1，越往右，相邻整数刻线越密。')
  else studyPart(marks,'固定尺刻度','数值 x 离左端的距离由 lg x 决定。先在这排刻度上定位 a，最后也在这里读积。')
 }
 const cursor=named(k.group(),'cursor')
 studyPart(cursor,'对齐游标','滑尺的 1 对准 a 后，让游标穿过上尺的 b。沿竖线向下读，固定尺对应的数就是 ab。')
 // Print the index on the underside of the glass, close to the graduations.
 k.soft([.126,1.51,.02],k.mat(sky,.22),[0,0,.143],cursor,.004)
 const hairline=k.box([.01,.89,.004],coral,[0,0,.131],cursor)
 const cursorDepth=.185
 for(const side of [-1,1]){
  const depth=side>0?.334:cursorDepth
  // Extrude the whole shoe along X so the rail passes through an open bore.
  const shape=new T.Shape(),hole=new T.Path(),front=depth-.057
  shape.moveTo(-front,-.049);shape.lineTo(.226,-.049)
  shape.lineTo(.226,.049);shape.lineTo(-front,.049);shape.closePath()
  hole.absarc(-railZ,0,railR+.006,0,tau,true);shape.holes.push(hole)
  const shoe=new T.ExtrudeGeometry(shape,{depth:.113,bevelEnabled:false,curveSegments:12}).rotateY(PI/2)
  k.mesh(shoe,dark,[-.0565,side*railY,0],cursor)
  const end=railY+.049
  if(side>0){
   // Leave the start button visible and pickable when the indices coincide.
   const strap=new T.Shape(),window=new T.Path()
   strap.moveTo(-.15,.755);strap.lineTo(.15,.755);strap.lineTo(.15,end);strap.lineTo(-.15,end);strap.closePath()
   window.moveTo(-.121,.8);window.lineTo(-.121,1.034);window.lineTo(.121,1.034);window.lineTo(.121,.8);window.closePath()
   strap.holes.push(window)
   k.mesh(new T.ExtrudeGeometry(strap,{depth:.025,bevelEnabled:false}),steel,[0,0,front],cursor)
   jewel(k,[0,railY,depth],.078,coral,cursor)
  }else{
   k.box([.113,end-.755,.025],steel,[0,-(end+.755)/2,depth-.0445],cursor)
   k.box([.022,.101,.006],coral,[0,-.8055,depth-.029],cursor)
   jewel(k,[0,-.961,depth],.105,coral,cursor)
  }
 }
 k.box([.113,.034,.144],steel,[0,.772,.205],cursor)
 k.soft([.15,.119,.16],goldM,[0,.906,.033],upper,.022)
 const pivot=jewel(k,[0,.917,.145],.096,teal,upper)
 studyPart(pivot,'滑尺起点','滑尺最左边的 1 对应 lg 1 = 0。把它与下尺的 a 对齐，滑尺就移动了 lg a 个对数单位。')
 k.dragXY(pivot,Object.assign(x=>({0:clamp(Math.round(10**((x-x0)/pitch)),2,9)}),{planeZ:pivot.position.z}))
 k.dragXY(cursor,Object.assign(x=>({1:clamp(Math.round(10**((x-x0-X(a))/pitch)),2,9)}),{planeZ:cursorDepth}))
 k.label('固定尺',[x0,-.632,.103],navy)
 k.label('滑尺起点',[0,.956,.192],teal,upper)
 if(step===3)k.label('积 '+a*b,[0,-.95,.166],coral,cursor)
 animate(k,u=>{
  upper.position.x=x0+X(a)*(step===0?0:step===1?ease(u):1)
  cursor.position.x=upper.position.x+X(b)*(step===0?ease(u):step===1?0:step===2?ease(u):1)
  cursor.visible=step!==1
  if(step===3)hairline.scale.y=1+.05*sin(PI*u)
 })
}


function sinerule(k,[d,A],step){
 k.grounded=true
 k.view(.081,.903,.936)
 const cot=deg=>1/tan(D*deg),cotSum=cot(A)+cot(60)
 const W=min(5.27,3.29*cotSum)*(.79+.21*(d-30)/50),H=W/cotSum
 // Keep the horizontal construction and its travelling point above the
 // hardware. The two optical axes still meet the flag at the same height.
 const plane=.638,deck=.342-plane,axis=deck+.1175
 const a=[-W/2,plane,H/2],b=[W/2,plane,H/2],c=[a[0]+H*cot(A),plane,-H/2]
 const terrain=named(k.group(),'survey',{a,b,c,unit:W/d})
 studyPart(terrain,'测区底座','三点共用同一水平面，三条边按同一比例绘制。改变基线长度时，模型会自动调整显示比例。')
 const goldM=paint(k,gold),dark=paint(k,navy),grass=paint(k,'#79c96e',.07,.045)
 const bank=H/2+.104,depth=2*bank+.864
 k.soft([6.918,.1725,depth],dark,[0,-.43175,0],terrain,.076)
 k.soft([6.803,.169,depth-.087],steel,[0,-.261,0],terrain,.047)
 copies(terrain,new T.CylinderGeometry(.151,.117,.056,16),dark,[0,1,2,3],(o,i)=>{
  o.position.set(i%2?3.11:-3.11,-.546,(i<2?-1:1)*(bank+.135))
 })
 const waterDepth=H-.511
 const river=k.soft([6.663,.132,waterDepth],k.mat('#19c2cf',.918,.17,.15),[0,-.1105,0],terrain,.016)
 const ripples=[]
 for(let j=0;j<41;j++){
  const x=2.975*sin(2.316*j),z=.43*waterDepth*cos(4.618*j)
  ripples.push([[x,-.034,z],[x+.086+.175*sin(j)**2,-.034,z]])
 }
 studyPart([river,segments(k,ripples,cream,.84,terrain)],'河面','河水把观测站和目标隔开。沿岸量基线再测两个角，就能求出跨河的直线距离 AC。')
 const banks=[],landmarks=[],stones=new T.DodecahedronGeometry(1)
 for(const side of [-1,1]){
  banks.push(k.soft([6.684,.193,.719],cream,[0,-.08,side*bank],terrain,.041),
   k.soft([6.57,.042,.666],grass,[0,.0375,side*bank],terrain,.02))
  for(let i=0;i<7;i++){
   const x=(i%2?-1:1)*(2.742+.083*i),z=side*(waterDepth/2-.072-.084*sin(i*2.09)),s=.056+.047*sin(i*5.1)**2
   const rock=k.mesh(stones,i%2?steel:cream,[x,-.044,z],terrain)
   rock.scale.setScalar(s);landmarks.push(rock)
  }
 }
 const trees=[[-2.99,-bank,.69],[-2.589,-bank-.042,.43],[2.77,-bank,.54],[3.086,-bank+.103,.39],[-3.016,bank,.39]]
 landmarks.push(copies(terrain,new T.CylinderGeometry(.037,.046,1,12),paint(k,'#a25c40'),trees,(o,[x,z,s])=>{
  o.position.set(x,.0585+s*.265,z);o.scale.y=s*.53
 }))
 const crown=new T.ConeGeometry(1,1,9)
 for(let j=0;j<2;j++)landmarks.push(copies(terrain,crown,paint(k,j?teal:'#116653'),trees,(o,[x,z,s])=>{
  const r=(.341-.077*j)*s
  o.position.set(x,s*(.616+.324*j),z);o.scale.set(r,s*.68,r)
 }))
 studyPart(banks,'两侧河岸','A、B 在同一侧岸上，C 在对岸。所求的 AC 斜跨河面，通常比两岸间的垂直距离更长。')
 studyPart(landmarks,'岸边树木与岩石','树木和岩石帮助辨认河岸的方位。两台仪器必须瞄准同一个旗标，不能各选一处景物作目标。')
 const base=k.rod(a,b,.039,paint(k,blue),terrain)
 studyPart(base,'已知基线 AB','基线连接两个观测站，实测长度为 '+d+' 米。它与对岸目标处的角 C 对应。')
 k.bind(base,0,next(d,30,80,10))
 const ac=k.rod(a,c,step>=2?.047:.028,paint(k,coral),terrain)
 studyPart(ac,'待测边 AC','从 A 到目标 C 的视线正对 B 处的 60° 角。由正弦定理，AC 等于 AB 乘以 sin 60° 再除以 sin C。')
 studyPart(k.rod(b,c,.029,dark,terrain),'观测线 BC','从 B 瞄向 C 的方向和 BA 成 60°。这条视线与 AC 相交，交点确定目标的位置。')
 k.bind(ac,1,next(A,30,75,5))
 const pad=new T.CylinderGeometry(.025,.033,.025,12),thirds=[0,1,2]
 const run=.153*.64,rise=.2025,tilt=atan2(run,rise)
 // Cut both ends level after splaying the legs. The axis still passes
 // through the centre of each pad and the underside of the tripod head.
 const leg=new T.CylinderGeometry(.019,.019,hypot(run,rise),12)
 leg.applyMatrix4(new T.Matrix4().makeShear(-run/rise,0,0,0,0,0))
 const brace=new T.CylinderGeometry(.009,.009,hypot(.153*.69,.025),10)
 const tripod=(g,shape,mat,radius,y,slope=0)=>copies(g,shape,mat,thirds,(o,i)=>{
  const q=i*tau/3
  o.position.set(radius*cos(q),y,radius*sin(q))
  o.rotation.set(0,-q,slope)
 })
 const barrel=new T.CylinderGeometry(1,1,1,24).rotateZ(-PI/2)
 for(const [p,start,span,color] of [[a,0,A,coral],[b,120,60,blue],[c,180+A,120-A,gold]]){
  const target=p===c,g=k.group(p,terrain)
  const radius=min(.653,H*.316)
  const ps=seq(31,u=>[radius*cos((start+span*u)*D),0,-radius*sin((start+span*u)*D)])
  const angle=[panel(k,[O,...ps],color,.52,g),k.tube(ps,.017,color,g)]
  if(target)studyPart(angle,'目标处内角 C','利用三角形内角和，角 C 等于 180° − '+A+'° − 60° = '+(120-A)+'°。这个角正对已知基线。')
  else if(p===a)studyPart(angle,'观测角 A','在 A 站从 AB 转向 AC，量得夹角 '+A+'°。固定基线和角 B 后，改变这个角会移动两条视线的交点。')
  else studyPart(angle,'观测角 B','B 站以 BA 为起始方向，转向 BC 得到 60°。与这个角配对的边是 AC。')
  studyPart(g,'测点三脚架','三个支架的中心标明三角形的顶点。用这三个点连线，仪器和旗杆本身的高度不计入边长。')
  tripod(g,leg,dark,.153-run/2,deck-.056-rise/2,tilt)
  tripod(g,pad,goldM,.153,deck-.271)
  tripod(g,brace,dark,.153*.345,deck-.1515,atan2(.153*.69,.025))
  k.cyl(.018,.018,.101,dark,[0,deck-.1065,0],g)
  k.cyl(.119,.12,.056,dark,[0,deck-.028,0],g)
  k.cyl(.105,.112,.052,goldM,[0,deck+.026,0],g)
  if(target){
   studyPart([
    k.box([.042,.155,.042],dark,[0,deck+.1295,0],g),
    k.soft([.231,.125,.04],coral,[.1855,axis,0],g,.012),
    k.box([.049,.125,.04],cream,[.0455,axis,0],g)
   ],'对岸目标旗','两条观测线都指向旗杆所在的 C 点。计算水平距离时，取旗杆在测量平面上的位置。')
  }else{
   const q=(p===a?A:120)*D
   const sight=k.group([0,axis,0],g);sight.rotation.y=q
   studyPart(sight,'测角仪镜筒','两台镜筒从不同位置瞄向同一目标。各自的瞄准方向与通向另一测站的方向围成一个底角。')
   k.soft([.269,.131,.14],goldM,O,sight,.022)
   for(const [x1,x2,r,m] of [[.1345,.213,.071,dark],[.213,.222,.052,aqua],
    [-.185,-.1345,.043,dark],[-.212,-.185,.055,teal],[-.216,-.212,.032,sky]]){
    k.mesh(barrel,m,[(x1+x2)/2,0,0],sight).scale.set(x2-x1,r,r)
   }
   k.bind(g,p===a?1:0,p===a?next(A,30,75,5):next(d,30,80,10))
  }
 }
 k.label('A · '+A+'°',a,coral)
 k.label('B · 60°',b,blue)
 k.label(step===1?'C · '+(120-A)+'°':'目标 C',c,teal)
 if(step===3)k.label('AC · '+round(d*sin(60*D)/sin((120-A)*D))+' m',lerp(a,c,.5),coral)
 else k.label('AB · '+d+' m',lerp(a,b,.5),blue)
 const signal=studyPart(k.ball(.073,k.basic('#fff7a9')),'测线追踪点','光点沿当前步骤要观察的边移动。跟到线段两端，再找剩下的那个顶点，就能认出这条边的对角。')
 animate(k,t=>signal.position.fromArray(lerp(step===1?b:a,step===0?b:c,ease(t))))
}

function arithmetic(k,[n,d],step){
 k.grounded=true
 k.view(.173,.164,1.035)
 const {last}=arithmeticValue(n,d),height=last+2,unit=3.045/height,pitch=min(.976,5.88/n),base=-1.599
 const plate=k.soft([pitch*n+.45,.273,1.004],paint(k,navy),[0,base-.1365,0],undefined,.024)
 k.bind(plate,1,next(d,1,3))
 const cube=new RoundedBoxGeometry(pitch*.891,unit*.943,.706,1,min(unit*.142,.037))
 const metal=[paint(k,blue),paint(k,gold)],groups=[]
 const marker=[],indices=Array.from({length:n},(_,i)=>i)
 const spine=[paint(k,navy),paint(k,amber)],cores=[[],[]],badges=[[],[]]
 const badgeDepth=.032,badge=new RoundedBoxGeometry(1.91,1.511,.204,1,.089).scale(1,1,badgeDepth/.204)
 const ink=k.mat(navy),lettering=k.basic(snow),numbers=new Map()
 for(let i=0;i<n;i++){
  const x=(i-(n-1)/2)*pitch,length=2+i*d
  marker.push([i+1,x,base-.146,.5025,.123])
  const pair=[]
  for(let layer=0;layer<(step===0?1:2);layer++){
   const count=layer?height-length:length
   const y=base+(layer?length*unit:0)
   const col=named(k.group([x,y,0]),'column',{i,layer,count,unit,base})
   if(layer&&i===0)studyPart(col,'倒序末项柱','金色的末项 '+last+' 移到最左边，和蓝色的首项 2 配成一列，合计 '+height+'。')
   else if(layer&&i===n-1)studyPart(col,'倒序首项柱','倒序后，金色的首项 2 位于最右边。它和下面的末项 '+last+' 相加，与最左列的总高相同。')
   else if(layer)studyPart(col,'倒序副本柱','把同一组数字反向排列，每向右一列就少 '+d+' 个单位，正好抵消下方蓝柱增加的高度。')
   else if(i===0)studyPart(col,'首项柱','数列从 2 起步。首项还没有经历任何一次递增，和末项配成一列时总高是 '+height+'。')
   else if(i===n-1)studyPart(col,'末项柱','从第一列到第 '+n+' 列只增加了 '+(n-1)+' 次。因此末项是 2 + '+(n-1)+' × '+d+' = '+last+'。')
   else if(2*i===n-1)studyPart(col,'居中项柱','项数为奇数，倒序后正中间仍是这一项。把两个 '+length+' 相加，正好也是首末两项的和 '+height+'。')
   else studyPart(col,'中间各项柱','蓝柱每向右一列增加 '+d+' 个单位。从首项走到第 k 项，要在 2 上加 (k − 1) 个公差。')
   copies(col,cube,metal[layer],Array.from({length:count},(_,j)=>j),(o,j)=>o.position.set(0,unit*(j+.5),0))
   // The inset core supports every rounded block through its reveal.
   // Its end faces are the exact integer multiples used by the lesson.
   const core=k.box([pitch*.726,1,.565],spine[layer],[0,unit*count/2,0],col)
   core.scale.y=unit*count
   cores[layer].push(core)
   const labelY=count*unit/2,size=min(.157,count*unit*.421)
   // A column and its reversed copy use the same number at the same
   // local height. Keep the two faces in their own movable column.
   const plates=copies(col,badge,ink,[-1,1],(o,side)=>o.position.z=side*(.353+badgeDepth/2))
   plates.scale.set(size,size,1);plates.position.y=labelY
   if(!numbers.has(count))numbers.set(count,engravingShape([[count,0,labelY,.3855,size]]))
   badges[layer].push(plates,copies(col,numbers.get(count),lettering,[0,PI],(o,q)=>o.rotation.y=q))
   k.bind(col,layer?1:0,layer?next(d,1,3):next(n,3,9))
   pair.push({col,y})
  }
  groups.push(pair)
 }
 studyPart(cores[0],'原列柱芯','柱芯把同一项的方块连在一起。对齐蓝柱底端，比较相邻柱芯的上端，向右每次都升高 '+d+' 个单位，这就是公差。')
 studyPart(badges[0],'原列双面项值牌','同一根柱前后的数字相同，只读一次。从左到右核对蓝柱上的数，第 k 项要在首项 2 上加上 k − 1 个公差。')
 if(step){
  studyPart(cores[1],'倒序柱芯','金柱向右逐根缩短。两组柱芯对接时，金柱的上端落在同一条水平线上。')
  studyPart(badges[1],'倒序双面项值牌','把同列蓝柱和金柱的牌面数相加，得到的都是 '+height+'，因为一边增加的量恰好等于另一边减少的量。')
 }
 const divisions=copies(k.root,new T.BoxGeometry(.012,.136,.01),metal[1],indices.slice(1),(o,i)=>{
  o.position.set((i-n/2)*pitch,base-.136,.507)
 })
 const railZ=.502+.094/2
 const guide=k.soft([pitch*n+.264,.047,.094],gray,[0,base-.032,railZ],undefined,.014)
 studyPart([plate,engraving(k,marker,cream)],'项序标尺','底座上的数字从 1 数到 '+n+'，表示各项在数列中的位置。柱身上的数字才是每项的值。')
 studyPart(divisions,'项间分界线','每条分界线隔开相邻的两项。从首项走到末项，一共跨过 '+(n-1)+' 条线，所以只需加 '+(n-1)+' 次公差。')
 const left=groups[0][0].col,right=groups[n-1][0].col
 k.label('首项 2',[0,2*unit,.25],blue,left)
 k.label('末项 '+last,[0,last*unit,.25],teal,right)
 if(step>0)k.label(step===1?'倒序副本':'合计 '+height,[0,(height-2)*unit,.25],amber,groups[0][1].col)
 const high=named(k.group(),'scanner')
 studyPart(high,'配对总高标杆','标杆依次经过各列，每列叠好后总高都为 '+height+'。用这个高度乘列数，得到原数列总和的两倍。')
 const red=paint(k,coral)
 const shoe=k.soft([.136,.062,.106],red,[0,.0225,0],high,.018)
 studyPart(guide,'标杆导轨','底座前沿的横轨与蓝柱底边平行。最后一步，标杆沿轨道逐列平移，比较各列的总高。')
 studyPart(shoe,'标杆滑座','滑座贴着横轨前进，让标杆的起点保持在同一高度。各列都从相同的基准量起。')
 k.rod([0,.0535,0],[0,3.045-.052,0],.018,red,high)
 const head=k.ball(.052,gold,[0,3.045,0],high)
 const pointer=k.rod([-.052,3.045,0],[-.213*pitch,3.045,0],.013,red,high)
 studyPart([head,pointer],'总高指针','短针与金色柱芯的上端等高。移到下一列时，指针无需升降，说明配对后的和相同。')
 animate(k,t=>{
  const gap=step===1?.379:step===2?.379*(1-ease(t)):0
  const selected=min(n-1,Math.floor(n*t))
  for(const pair of groups)for(const {col,y} of pair){
   const {i,layer}=col.userData
   col.position.y=y+layer*gap
   col.position.z=i===selected?.072*sin(PI*(n*t-selected))**2:0
  }
  high.visible=step===3
  // Dwell at each column, then glide across the gap with zero end speed.
  const cursor=clamp(n*t-.5,0,n-1),i=Math.floor(cursor)
  const station=i+ease((cursor-i-.2)/.6)
  high.position.set((station+.5-n*.5+.474)*pitch,base,railZ)
 })
}

function hyperbola(k,[a,c],step){
 k.view(.007,.006,1.032)
 const s=.429,oy=.38,unit=x=>x*s
 const xy=(x,y,z=.254)=>[unit(x),oy+unit(y),z],pin=plotPins(k)
 const left=xy(-c,0),right=xy(c,0),edges=[]
 for(let j=-7;j<=7;j++)if(j)edges.push([xy(j,-3.374,-.042),xy(j,3.374,-.042)])
 for(let j=-3;j<=3;j++)if(j)edges.push([xy(-7.38,j,-.042),xy(7.38,j,-.042)])
 const grid=[segments(k,edges,'#8ea4af',.44),k.soft([6.452,3.04,.055],k.mat(sky,.085),[0,.3675,-.0725],undefined,.022)]
 const frame=[],vertical=[]
 for(const side of [-1,1]){
  frame.push(k.soft([.056,3.094,.128],steel,[side*3.254,.3945,-.11],undefined,.022))
  const half=unit(3.33)-.015
  vertical.push(k.box([.03,half,.008],gray,[0,oy+side*(.015+half/2),-.041]))
 }
 studyPart(frame,'坐标板边框','两根立边把方格板固定在标尺上。边框在方格以外，读横坐标时从中间的纵轴开始数。')
 studyPart(grid,'单位方格网','相邻格线相距一个长度单位。横向和纵向用同一比例，焦半径可以直接比较。')
 studyPart(k.box([6.4,.03,.008],gray,[0,oy,-.041]),'实轴所在直线','横轴同时经过两个顶点和两个焦点。顶点间距为 2a，焦点间距为 2c。')
 studyPart(vertical,'纵向对称轴','纵轴垂直平分两焦点的连线。沿它翻折，左右两支重合，到两个焦点的距离互换。')
 for(const dir of [-1,1]){
  const branch=k.tube(seq(64,u=>{const {x,y}=hyperPoint(a,c,6.26*u-3.13,dir);return xy(x,y,.031)}),.037,paint(k,(step===3)===(dir<0)?teal:blue))
  if(dir<0)studyPart(branch,'双曲线左支','这支上的点离左焦点更近。用较长的 PF₂ 减去较短的 PF₁，差始终为 2a。')
  else studyPart(branch,'双曲线右支','这支上的点离右焦点更近。用较长的 PF₁ 减去较短的 PF₂，差始终为 2a。')
  const vertex=studyPart(pin(xy(dir*a,0,.068),.085,gold),'实轴顶点','曲线和横轴交于两个顶点。每个顶点离中心 a 个单位，到两焦点的距离分别为 c − a 和 c + a。')
  k.bind(vertex,0,next(a,1,3))
 }
 const tones=[paint(k,coral),paint(k,blue)],strips=[],paths=[]
 const trackLength=5.76,railX=-2.905,railY=[-1.379,-1.718]
 const rails=[k.soft([6.62,.803,.24],paint(k,navy),[0,-1.554,-.17],undefined,.022)]
 const posts=[],ticks=[]
 for(const [i,p] of [left,right].entries()){
  const x=railX,y=railY[i]
  // One strip bears on each focal post. The two free ends meet under P.
  const low=.222+.016*i
  const focus=studyPart(pin(p,.124,tones[i].color,low+.016-p[2]),'焦点 F₁、F₂','两焦点位于横坐标 −c 和 c 处。因 c 大于 a，它们在两个顶点的外侧。')
  posts.push(disc(k,.052,low+.037,steel,[p[0],oy,(low-.037)/2],undefined,24))
  k.bind(focus,1,next(c,4,6))
  k.label(i?'F₂':'F₁',p,tones[i].color)
  rails.push(k.soft([trackLength,.172,.033],gray,[x+trackLength/2,y,-.0335],undefined,.016),
   k.box([.022,.252,.008],cream,[x-.011,y,-.046]))
  for(let j=1;j*s<trackLength;j++)ticks.push([x+j*s,y+.114,-.046])
  const strip=named(beam(k,.063,tones[i]),'distance',{i})
  const path=k.box([.056,1,.016],tones[i],[0,0,low+.008])
  if(i){
   studyPart(path,'右焦半径 PF₂','连接动点和右焦点。P 在右支时它是较短的焦半径，换到左支就成为较长的一条。')
   studyPart(strip,'PF₂ 对照条','下排把线段 PF₂ 的长度平放到标尺上，起点与上排对齐，便于看出谁更长。')
  }else{
   studyPart(path,'左焦半径 PF₁','连接动点和左焦点。P 从右顶点沿右支远离横轴时，左焦半径从 c + a 开始增大。')
   studyPart(strip,'PF₁ 对照条','上排把线段 PF₁ 的长度平放到标尺上。它随动点伸缩，与图中的线段保持等长。')
  }
  strips.push(strip);paths.push(path)
 }
 studyPart(posts,'焦点支柱','两根支柱把焦半径架到曲线上方。沿支柱看回横轴，落点分别是 −'+c+' 和 '+c+'。')
 studyPart(copies(k.root,new T.BoxGeometry(.014,.041,.008),k.basic(cream),ticks,(o,p)=>o.position.fromArray(p)),
  '标尺单位刻度','每个短刻度间隔等于图上的一格。沿两条竖线数刻度，间距始终为 '+2*a+' 个单位。')
 studyPart(rails,'等起点标尺','两排标尺的左端对齐。把两条焦半径按原长放上去，就能从右端看出多出的长度。')
 const difference=studyPart(beam(k,.016,paint(k,gold)),'距离差标线','两条对照条末端之间的水平距离就是 |PF₁ − PF₂|。本次实半轴长为 '+a+'，所以差的绝对值为 '+2*a+'。')
 if(step===1)for(const i of [0,1]){
  const len=unit(i?c-a:c+a)
  measure(k,[[railX,railY[i],.238],[railX+len,railY[i],.238]],{color:i?blue:coral})
 }
 const stopper=[k.rod([0,-1.847,.133],[0,-1.251,.133],.013,cream),k.rod([0,-1.847,.133],[0,-1.251,.133],.013,cream)]
 studyPart(stopper,'末端对齐线','两条竖线分别通过上下两条对照条的末端，较长的对照条把对应竖线推到更右边。')
 const marker=named(pin(O,.127,aqua),'point',{s,oy})
 studyPart(marker,'曲线上动点 P','动点同时连着两个焦点。跟着它看两条线段如何一起变长或变短，再比较它们的长度差。')
 k.bind(marker,0,next(a,1,3))
 k.label('P',O,teal,marker)
 k.label('差的绝对值 '+2*a,[0,-1.935,.1],amber)
 animate(k,t=>{
  const h=[-.277*sin(PI*t),0,3.118*ease(t),3.118*cos(PI*t)][step]
  const {x,y}=hyperPoint(a,c,h,step===3?-1:1),p=xy(x,y)
  marker.position.fromArray(p)
  for(const [i,focus] of [left,right].entries()){
   const len=hypot(p[0]-focus[0],p[1]-focus[1]),v=railY[i]
   const path=paths[i]
   path.position.x=(p[0]+focus[0])/2;path.position.y=(p[1]+focus[1])/2
   path.rotation.z=atan2(focus[0]-p[0],p[1]-focus[1]);path.scale.y=len
   strips[i].move([railX,v,.048],[railX+len,v,.048])
   stopper[i].position.x=railX+len
  }
  difference.move([stopper[0].position.x,-1.55,.174],[stopper[1].position.x,-1.55,.174])
 })
}

// Keep copies under the owning part so both picking and disassembly follow it.
function copies(parent,geometry,material,indices,place){
 const batch=new T.InstancedMesh(geometry,material,indices.length),dummy=new T.Object3D()
 indices.forEach((i,j)=>{
  place(dummy,i)
  dummy.updateMatrix()
  batch.setMatrixAt(j,dummy.matrix)
 })
 parent.add(batch)
 return batch
}
function turned(profile,n=48){
 return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n)
}
function spinmoment(k,[rf,w],step){
 k.grounded=true
 k.view(.227,.641,1.049)
 const m=paint(k,navy,.068,.58),silver=paint(k,steel,.087,.691),brass=paint(k,gold,.146,.617)
 const deck=paint(k,blue,.087,.42),slotInk=k.mat(navy),radius=2.003
 const base=studyPart(k.group(),'固定支座','支座托住转台，提供静止的参照。计算转动惯量时只计随轴旋转的部分和配重。')
 k.cyl(1.549,1.707,.238,m,[0,-1.076,0],base)
 // Underside spindle retainer and three feet on the same support plane.
 k.cyl(.599,.542,.064,silver,[0,-1.225,0],base)
 k.cyl(.341,.313,.042,m,[0,-1.275,0],base)
 k.mesh(new T.CylinderGeometry(.166,.166,.052,6),brass,[0,-1.315,0],base)
 const foot=turned([[.172,-.092],[.198,-.074],[.21,.002],[.169,.002],[.15,-.069],[.172,-.092]],24)
 const supports=[0,1,2].map(i=>(i+.25)*tau/3)
 const footPlane=y=>(o,a)=>o.position.set(1.337*cos(a),y,1.337*sin(a))
 copies(base,new T.CylinderGeometry(.24,.216,.077,64),silver,supports,footPlane(-1.232))
 copies(base,foot,m,supports,footPlane(-1.27))
 k.ring(1.611,.039,brass,[0,-.978,0],base)
 k.cyl(.986,1.434,.25,silver,[0,-.836,0],base)
 k.cyl(2.379,2.273,.278,m,[0,-.593,0],base)
 k.ring(2.301,.041,paint(k,aqua),[0,-.655,0],base)
 k.ring(2.349,.031,brass,[0,-.444,0],base)
 const dialTicks=[false,true].map(major=>{
  const len=major?.146:.078
  const marks=Array.from({length:72},(_,i)=>i).filter(i=>(i%6===0)===major)
  return copies(base,new T.BoxGeometry(len,.016,major?.032:.018),major?brass:k.mat(snow),marks,(o,i)=>{
   const q=tau*i/72,r=2.309-len/2
   o.position.set(r*cos(q),-.447,r*sin(q))
   o.rotation.y=-q
  })
 })
 studyPart(dialTicks,'固定角度刻度','外圈一周分为 72 格，每小格 5°。比较相同时间内转台扫过的格数，可以判断角速度的变化。')
 k.bind(base,1,next(w,1,4))
 const rotor=named(k.group(),'rotor',{radius})
 studyPart(rotor,'转台盘体','转台与两块配重一起旋转。除配重外，转台各部分绕竖直轴的转动惯量合计为 1 kg·m²。')
 k.cyl(.417,.417,.013,silver,[0,-.4475,0],rotor)
 k.cyl(2.126,2.147,.158,deck,[0,-.362,0],rotor)
 k.cyl(2.067,2.101,.074,m,[0,-.257,0],rotor)
 for(const r of [.721,1.228,1.748,2.046])k.ring(r,r>2?.023:.011,steel,[0,-.217,0],rotor)
 const head=new T.CylinderGeometry(.046,.051,.041,16)
 const positions=Array.from({length:12},(_,i)=>(i+.5)*tau/12)
 const screws=positions.map(q=>k.mesh(head,silver,[1.893*cos(q),-.202,1.893*sin(q)],rotor))
 screws.push(copies(rotor,new T.BoxGeometry(.061,.009,.015),slotInk,positions,(slot,q)=>{
  slot.position.set(1.893*cos(q),-.18,1.893*sin(q))
  slot.rotation.y=q
 }))
 studyPart(screws,'盘面固定螺钉','这一圈螺钉随盘面一起转动，离轴距离保持不变，可以和沿导轨移动的配重对照。')
 const railY=-.036,railZ=.158
 const guides=[
  k.soft([4.65,.117,.516],silver,[0,-.165,0],rotor,.029),
  k.box([4.55,.012,.208],slotInk,[0,-.104,0],rotor)
 ]
 // A shaft pair ends in two fixed saddles on either side of the hub.
 const saddlePins=[]
 for(const sign of [-1,1]){
  for(const z of [-railZ,railZ])
   guides.push(k.rod([sign*.427,railY,z],[sign*2.283,railY,z],.034,brass,rotor))
  for(const r of [.427,2.283]){
   const x=sign*r
   guides.push(k.soft([.092,.19,.473],m,[x,-.019,0],rotor,.021))
   for(const z of [-railZ,railZ])saddlePins.push([x,z])
  }
 }
 guides.push(copies(rotor,new T.CylinderGeometry(.031,.031,.016,12),silver,saddlePins,
  (o,[x,z])=>o.position.set(x,.083,z)))
 studyPart(guides,'径向滑轨','导轨沿直径布置，约束配重相对盘面沿径向移动。径向速度对绕轴角动量的贡献为零。')
 const centre=studyPart(k.group([0,0,0],rotor),'中心轴毂','轴毂与盘面一起转动。两块配重到轴心的距离相同，读半径时要从轴心量到配重中心。')
 k.cyl(.308,.372,.291,silver,[0,-.08,0],centre)
 k.cyl(.261,.286,.088,m,[0,.094,0],centre)
 k.cyl(.14,.14,.147,brass,[0,.188,0],centre)
 k.ring(.146,.027,cream,[0,.247,0],centre)
 studyPart([
  k.rod([0,.268,0],[0,1.379,0],.017,teal),
  k.cyl(0,.071,.192,teal,[0,1.475,0])
 ],'竖直转轴方向','竖直箭头标出转轴方向。系统所受外力矩沿该轴的分量为零，绕轴角动量守恒。')
 k.bind(centre,1,next(w,1,4))
 const sliders=[],radiusTicks=[]
 const weightRing=new T.TorusGeometry(.264,.021,10,112)
 const bushing=turned([[.038,-.202],[.059,-.202],[.064,-.197],[.064,-.167],[.059,-.16],
  [.059,.16],[.064,.167],[.064,.197],[.059,.202],[.038,.202],[.038,-.202]],24)
 for(const sign of [-1,1]){
  const color=paint(k,sign<0?amber:coral,.139,.37)
  for(let j=3;j<=10;j++){
   const x=sign*j*radius/10
   radiusTicks.push(k.rod([x,-.211,-.269],[x,-.211,j%5===0?-.48:-.37],.013,j%5===0?gold:steel,rotor))
  }
  const slide=named(k.group(O,rotor),'weight',{sign})
  studyPart(slide,'对称配重','两块配重各视为 1 kg 的质点，始终分列轴心两侧。半径为 r 时，它们合计贡献 2mr² 的转动惯量。')
  for(const z of [-railZ,railZ])k.mesh(bushing,silver,[0,railY,z],slide).rotation.z=PI/2
  k.soft([.444,.146,.619],silver,[0,.092,0],slide,.032)
  // A moving index follows the mass centre and clears all scale engravings.
  k.box([.035,.172,.044],color,[0,-.051,-.288],slide)
  k.box([.035,.025,.205],color,[0,-.136,-.368],slide)
  k.cyl(.269,.282,.343,color,[0,.33,0],slide)
  copies(slide,weightRing,brass,[.19,.446],(o,y)=>{
   o.position.y=y;o.rotation.x=-PI/2
  })
  k.cyl(.207,.231,.047,m,[0,.512,0],slide)
  k.cyl(.103,.104,.053,silver,[0,.549,0],slide)
  k.soft([.151,.012,.037],slotInk,[0,.577,0],slide,.004)
  k.bind(slide,0,next(rf,.4,1,.1))
  sliders.push(slide)
 }
 studyPart(radiusTicks,'离轴距离刻度','以轴心为起点，两侧相邻刻线相差 0.1 m。将配重中心与刻线对照，读出当前半径。')
 const index=studyPart(k.group(O,rotor),'转角指示条','指示条固定在盘上，跟着转台扫过静止的外圈刻度。它走过一周，转角就增加 2π 弧度。')
 // The strip bridges the concentric ribs on three feet. Its outboard
 // elbow clears the edge of the rotor and drops to the stationary scale.
 k.soft([.096,.06,1.206],gold,[0,-.158,1.607],index,.016)
 const feet=[1.085,1.511,1.926,2.1765]
 copies(index,new RoundedBoxGeometry(.061,.032,.062,1,.004),brass,feet,(o,r)=>{
  const neck=r===feet[3]
  o.position.set(0,neck?-.297:-.204,r)
  o.scale.set(1,neck?.218/.032:1,neck?.036/.062:1)
 })
 const tip=new T.Shape([[-.041,2.156],[.041,2.156],[.041,2.202],[0,2.289],[-.041,2.202]].map(p=>new T.Vector2(...p)))
 k.mesh(new T.ExtrudeGeometry(tip,{depth:.021,bevelEnabled:false}),gold,[0,-.406,0],index).rotation.x=PI/2
 const rad=k.label('r = 1 m',[0,.607,0],coral,sliders[1])
 k.label('转轴',[0,1.536,0],teal)
 const rate=k.label('ω',[1.561,-.548,1.712],blue)
 animate(k,t=>{
  const u=[0,t*.5,.5+t*.5,1][step],state=spinState(rf,w,u)
  rotor.rotation.y=state.angle+(step===0?(t-1)*.5*w:step===3?.5*t*state.omega:0)
  for(const slider of sliders)slider.position.x=slider.userData.sign*state.r*radius
  rad.text='r '+round(state.r)+' m';rate.text='ω '+round(state.omega)+' rad/s'
 })
}

function rolling(k,[R,v],step){
 k.grounded=true
 if(step===1||step===3)k.frameTimes=[0,1]
 k.view(.025,.047,1.018)
 const s=1.795,r=s*R,ground=-1.474,steelM=paint(k,steel,.104,.668),brass=paint(k,gold,.114,.596),dark=paint(k,navy),accent=paint(k,teal,.146)
 const road=studyPart(k.group([0,ground,0]),'固定路面','路面是静止的参照。无滑动时，轮胎此刻与路面接触的质点相对地面的速度为零。')
 k.soft([7.177,.202,1.123],dark,[0,-.14,0],road,.035)
 k.soft([7.066,.043,1.067],gray,[0,-.0215,0],road,.018)
 const feet=[-3.165,0,3.165]
 copies(road,new RoundedBoxGeometry(.453,.069,.973,2,.021),steelM,feet,(o,x)=>o.position.set(x,-.272,0))
 copies(road,new T.CylinderGeometry(.097,.085,.049,64),dark,
  feet.flatMap(x=>[-.358,.358].map(z=>[x,z])),(o,[x,z])=>o.position.set(x,-.329,z))
 const graduations=Array.from({length:35},(_,i)=>i-17)
 const roadMarks=[false,true].map(major=>{
  const len=major?.331:.188
  return copies(road,new T.BoxGeometry(.023,.011,len),major?brass:steelM,
   graduations.filter(i=>(i%5===0)===major),(o,i)=>o.position.set(s*i*.11,.004,.477-len/2))
 })
 roadMarks.push(copies(road,new T.BoxGeometry(.075,.112,.02),brass,
  graduations.filter(i=>i%5===0).flatMap(i=>[-.567,.567].map(z=>[i,z])),
  (o,[i,z])=>o.position.set(s*i*.11,-.135,z)))
 studyPart(roadMarks,'位移刻度','路面每小格代表 0.11 米。沿刻度比较轮心的起点和终点，这半秒共向右移动 '+v*.5+' 米。')
 k.bind(road,1,next(v,1,4))
 const dolly=named(k.group([0,ground+r,0]),'centre',{s,r,ground})
 const wheel=named(k.group(O,dolly),'wheel',{})
 studyPart(wheel,'轮胎与胎纹','轮胎外缘到轮心的距离是 R。纯滚动时轮缘转过的弧长等于轮心前进的距离，因此 v = R|ω|。')
 // Build in units of R. The outside radius of the tire is exactly R.
 wheel.scale.setScalar(r)
 // Crown bands have the same rolling radius. Shoulder markings are inboard
 // of both contact circles and never serve as a second rolling surface.
 const tire=turned([[.817,-.092],[.846,-.126],[.884,-.137],[.942,-.123],[.989,-.09],
  [1,-.078],[1,-.019],[.981,-.012],[.981,.012],[1,.019],[1,.078],[.989,.09],
  [.942,.123],[.884,.137],[.846,.126],[.817,.092],[.817,-.092]],144)
 k.mesh(tire,dark,O,wheel).rotation.x=PI/2
 const rimBody=studyPart(k.group(O,wheel),'轮辋与轮盘','轮盘和轮胎以相同的角速度转动。各点相对轮心的速率与离轴距离成正比。')
 k.mesh(turned([[.722,-.082],[.735,-.111],[.801,-.111],[.819,-.095],
  [.819,.095],[.801,.111],[.735,.111],[.722,.082],[.722,-.082]],84),brass,O,rimBody).rotation.x=PI/2
 const flange=new T.TorusGeometry(.768,.025,8,84)
 copies(rimBody,flange,steelM,[-.113,.113],(o,z)=>o.position.z=z)
 // The transparent web fits between adjacent spokes. Its centre is open
 // for the hub and its edges meet the flat faces above the root fillets.
 const opening=new T.Shape(),pitch=PI/4,halfWidth=.109/2
 const sector=(r,reverse)=>{
  const a=Math.asin(halfWidth/r)
  opening.absarc(0,0,r,reverse?pitch-a:a,reverse?a:pitch-a,reverse)
 }
 sector(.721,false);sector(.184,true);opening.closePath()
 const web=new T.ExtrudeGeometry(opening,{depth:.065,curveSegments:4,bevelEnabled:false})
 copies(rimBody,web,k.mat('#6adfd0',.17,.33,.208),Array.from({length:8},(_,i)=>i),
  (o,i)=>{o.position.z=-.0325;o.rotation.z=i*pitch})
 const pin=new T.CylinderGeometry(.047,.047,.221,16)
 const bead=new T.CylinderGeometry(.013,.013,.612-.276,12),trim=k.mat(cream)
 for(let j=0;j<8;j++){
  const g=k.group(O,wheel);g.rotation.z=j*PI/4
  studyPart(g,'径向轮辐','相邻轮辐相隔 45°。跟随金色轮辐可以看出车轮向右滚动时，轮体正绕轮心顺时针转动。')
  k.soft([.629,.109,.171],j===0?brass:accent,[.456,0,0],g,.031)
  copies(g,bead,trim,[-.089,.089],(o,z)=>{
   o.position.set(.444,0,z);o.rotation.z=-PI/2
  })
  k.mesh(pin,steelM,[.663,0,0],g).rotation.x=PI/2
 }
 const stripe=new T.CylinderGeometry(.011,.011,hypot(.942*cos(.022)-.884,.942*sin(.022),.014),8)
 const positions=Array.from({length:40},(_,i)=>i),rubber=k.mat(gray)
 for(const major of [false,true]){
  const ribs=positions.filter(i=>(i%5===0)===major).flatMap(i=>[-1,1].map(side=>[i,side]))
  const a=new T.Vector3(),b=new T.Vector3()
  copies(wheel,stripe,major?brass:rubber,ribs,(o,[i,side])=>{
   const q=(i+.5)*tau/40+(i===0?.019:i===39?-.019:0)
   a.set(.884*cos(q),.884*sin(q),.137*side)
   b.set(.942*cos(q+.022),.942*sin(q+.022),.123*side)
   o.position.lerpVectors(a,b,.5)
   o.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
  })
 }
 const axle=studyPart(k.group(O,wheel),'轮毂与轴心','轮毂中心就是轮心。这里到转轴的距离为零，所以轮心相对地面的速度只有平移分量。')
 // The shoulders clamp the spoke faces at ±.0855 R. The waist meets
 // the inner end of each spoke, rather than filling the spoke roots.
 const root=.456-.629/2,seat=.171/2,bore=.056,shaft=.052
 // These three consecutive profiles form one closed shell. Their 56
 // stations match, so there are no coincident discs inside the joints.
 const hub=turned([[.19,-.1385],[.238,-.1385],[.238,-seat],[root,-seat],
  [root,seat],[.238,seat],[.238,.1385],[.19,.1385]],56)
 k.mesh(hub,steelM,O,axle).rotation.x=PI/2
 const bearing=turned([[.19,.1385],[.19,.168],[.176,.1815],[.126,.1815]],56)
 const washer=turned([[.126,.1815],[.126,.2015],[bore,.2015],[bore,0]],56)
 for(const [geo,material] of [[bearing,dark],[washer,steelM]]){
  copies(axle,geo,material,[-1,1],(o,side)=>o.rotation.x=side*PI/2)
 }
 // Each retaining nut has the same 32-sided bore as the spindle. A
 // small recess leaves its steel end visible inside the brass hexagon.
 const hex=new T.Shape(Array.from({length:6},(_,i)=>new T.Vector2(.097*sin(tau*i/6),-.097*cos(tau*i/6))))
 const hole=new T.Path()
 hole.absarc(0,0,shaft,0,tau,true)
 hex.holes.push(hole)
 const nut=new T.ExtrudeGeometry(hex,{depth:.0535,bevelEnabled:false,curveSegments:16})
 copies(axle,nut,brass,[-1,1],(o,side)=>{
  o.position.z=side*.2015;o.rotation.x=side>0?0:PI
 })
 disc(k,shaft,.498,steelM,O,axle,32)
 studyPart(jewel(k,[.855,0,.159],.073,coral,wheel),'随轮标记点','这个点固定在轮上，略靠轮缘内侧。它随轮心向右平移，又绕轮心转动，离地高度不断变化。')
 k.bind(wheel,0,next(R,.3,.8,.1))
 // The ground-contact badge and arrowheads belong in front of the scale.
 const V=.254*v,z=.705
 const vector=(x,y,dx,color)=>k.arrow([x,y,z],[x+dx,y,z],color,min(.039,V*.129),dolly)
 studyPart([
  vector(0,0,V,paint(k,blue,.201)),
  k.ball(.054,blue,[0,0,z],dolly)
 ],'轮心平移速度','蓝箭头表示轮心向右的速度 '+v+' m/s。车轮上各点的速度都含有这一个相同的平移分量。')
 if(step===1){
  const q=PI/4,p=polar(r,q,z)
  studyPart(k.rod([0,0,z],p,.017,navy,dolly),'轮缘半径','连线从轮心指向右上方的轮缘位置。每一刻经过这里的质点，其转动速度都垂直于这条半径。')
  studyPart([
   k.arrow(p,add(p,polar(V,q-PI/2)),paint(k,coral),min(.039,V*.129),dolly),
   k.ball(.054,coral,p,dolly)
  ],'相对轮心的速度','轮缘质点绕轮心顺时针运动，右上方的切向速度指向右下方，大小为 R|ω| = '+v+' m/s。')
  k.label('相对轮心 '+v+' m/s',p,coral,dolly)
 }
 if(step===2){
  studyPart(vector(0,-r+.074,V,blue),'底点平移分量','最下方质点随轮心一起向右平移。这个分量与轮心的速度方向相同，大小为 '+v+' m/s。')
  studyPart(vector(0,-r+.074,-V,coral),'底点转动分量','最下方的切线水平。顺时针转动使此处质点相对轮心向左运动，恰好抵消向右的平移分量。')
  studyPart(jewel(k,[0,-r,z],.069,gold,dolly),'瞬时接触点','此刻触地的质点对地速度为零。轮子继续向前滚，下一刻接触地面的会是另一个质点。')
  k.label('接触点 · 0 m/s',[0,-r,z],amber,dolly)
 }
 if(step===3){
  studyPart(vector(0,r,2*V,teal),'顶点合速度','最上方的转动分量和平移分量都向右。两个分量相加，得到顶点对地速率 '+2*v+' m/s。')
  studyPart(jewel(k,[0,r,z],.074,gold,dolly),'瞬时最高点','轮心正上方距离轮心一个半径的位置是最高点。随车轮转动，不同的轮缘质点会依次经过这里。')
  k.label('最高点 · '+2*v+' m/s',[0,r,z],teal,dolly)
 }
 if(step===0)k.label('R = '+R+' m',[0,r,.188],teal,dolly)
 k.label('轮心 · '+v+' m/s',[0,0,z],blue,dolly)
 animate(k,t=>{
  dolly.position.x=(t-.5)*.5*v*s
  wheel.rotation.z=-t*.5*v/R
 })
}

function beats(k,[f,g],step){
 k.grounded=true
 k.view(.056,.066,1.053)
 const dark=paint(k,navy),casing=paint(k,'#2a586a',.098,.53),goldM=paint(k,gold),silver=paint(k,steel,.097,.641)
 const rate=g-f,R=1.045,center=[-2.047,.024,0],x0=-.362,x1=3.258,axis=-.736
 const display=k.group()
 k.soft([7.258,3.322,.4075],dark,[0,0,-.33875],display,.147)
 k.soft([7.082,3.128,.114],casing,[0,0,-.078],display,.054)
 const screws=new T.CylinderGeometry(.054,.054,.036,20).rotateX(PI/2)
 const feet=new RoundedBoxGeometry(1.088,.095,.273,1,.028)
 for(const side of [-1,1])k.mesh(feet,dark,[side*2.591,-1.7085,-.329],display)
 copies(display,screws,silver,[0,1,2,3],(o,i)=>{
  o.position.set(i<2?-3.304:3.304,i%2?-1.348:1.348,-.5605)
 })
 k.soft([5.942,2.366,.03],casing,[0,0,-.5575],display,.014)
 const slots=Array.from({length:13},(_,i)=>i-6)
 copies(display,new T.BoxGeometry(.136,.032,.028),dark,slots,(o,i)=>o.position.set(i*.216,.893,-.5865))
 const housing=[display]
 for(const x of [-3.429,3.429])for(const y of [-1.447,1.447]){
  housing.push(k.mesh(screws,silver,[x,y,-.003]))
  const slot=k.soft([.069,.017,.009],navy,[x,y,.018],undefined,.004)
  slot.rotation.z=x*y*.219;housing.push(slot)
 }
 studyPart(housing,'拍频仪面板','左侧同步显示两列波的相对相位，右侧记录合振幅，便于把相量的朝向和曲线的起伏对起来。')
 const clock=k.group(center)
 const faceZ=.02625+.0945/2
 // Each bezel seats on the dial face. The outer return wraps around
 // the plate with a small radial clearance, instead of cutting into it.
 const bezel=(profile,m)=>k.mesh(turned(profile,100).rotateX(PI/2).deleteAttribute('uv'),m,O,clock)
 studyPart([
  disc(k,1.351,.0945,dark,[0,0,.02625],clock,96),
  bezel([[1.302,faceZ],[1.354,faceZ],[1.354,.037],[1.362,.031],[1.379,.043],
   [1.388,.065],[1.385,.087],[1.37,.107],[1.343,.116],[1.321,.11],[1.307,.095],[1.302,faceZ]],silver),
  bezel([[R-.017,faceZ],[R+.017,faceZ],[R+.017,.091],[R+.014,.098],[R+.009,.103],
   [R,.105],[R-.009,.103],[R-.014,.098],[R-.017,.091],[R-.017,faceZ]],gray)
 ],'相量盘','在以平均频率旋转的参考系中，两根等长的相量沿相反方向等速转动。内圈半径代表单列波的单位振幅。')
 const ticks=[],graduations=[]
 for(let i=0;i<60;i++){
  const q=i*tau/60
  if(i%5===0)graduations.push(k.rod(polar(1.123,q,faceZ+.014),polar(1.275,q,faceZ+.014),.014,goldM,clock))
  else ticks.push([polar(1.19,q,faceZ+.001),polar(1.275,q,faceZ+.001)])
 }
 graduations.push(segments(k,ticks,snow,.821,clock))
 studyPart(graduations,'相位刻度','一周分成 60 格，每格对应 6°。两根指针相隔 30 格时反向，等振幅信号恰好相消。')
 // At every envelope peak the two cones align. Leave clearance for both
 // cone radii and seat the hands on the same spindle above the dial.
 const pointers=[],shaft=.06,arm=.042,firstZ=.2,gap=2*2.6*arm+.012
 const capZ=firstZ+gap+.051
 const spindle=disc(k,shaft,capZ-faceZ,silver,[0,0,(faceZ+capZ)/2],clock)
 // Leave .003 between each spacer and its moving collars. Mill a
 // flat at x=.096 to meet the whole end face of the hand shaft.
 const stop=turned([[.062,-.5],[.086,-.5],[.092,-.434],[.092,.434],[.086,.5],[.062,.5],[.062,-.5]],32)
 const spacers=copies(clock,stop.rotateX(PI/2),silver,[[faceZ,firstZ-.05],[firstZ+.05,firstZ+gap-.05]],(o,[lo,hi])=>{
  o.position.z=(lo+hi)/2;o.scale.z=hi-lo
 })
 const flat=.096,bevel=.003,angle=Math.acos((flat-bevel)/.12)
 const body=new T.Shape().absarc(0,0,.12,angle,tau-angle,false)
 body.closePath()
 body.holes.push(new T.Path().absarc(0,0,.065,0,tau,true))
 const collar=new T.ExtrudeGeometry(body,{depth:.088,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:16})
 collar.translate(0,0,-.044).deleteAttribute('uv')
 const handTip=new T.SphereGeometry(.054,16,10)
 for(let i=0;i<2;i++){
  const color=i?gold:aqua,z=firstZ+i*gap
  const hand=named(k.group([0,0,z],clock),'phasor',{index:i})
  if(i)studyPart(hand,'高频相量','频率为 '+g+' Hz 的信号比平均频率快 '+rate/2+' Hz。在盘面上，它相对平均相位逆时针转动。')
  else studyPart(hand,'低频相量','频率为 '+f+' Hz 的信号比平均频率慢 '+rate/2+' Hz。在盘面上，它相对平均相位顺时针转动。')
  k.mesh(collar,i?goldM:casing,O,hand)
  k.arrow([flat,0,0],[R,0,0],paint(k,color,.311),arm,hand)
  k.mesh(handTip,k.basic(color),[R,0,0],hand)
  k.bind(hand,i,i?next(g,224,228):next(f,220,223))
  pointers.push(hand)
 }
 studyPart([spindle,spacers,dialPins(k)([0,0,capZ+.032],.12,cream,clock)],'相量共用轴心','两根指针共用一个转轴。沿轴看两者的夹角，就能判断这两列波是相互增强还是相互抵消。')
 const graph=k.group()
 const screen=[k.soft([3.996,2.682,.086],dark,[1.423,.067,.022],graph,.041)]
 for(const side of [-1,1])screen.push(
  k.soft([3.892,.042,.029],silver,[1.423,.067+side*1.272,.0795],graph,.013),
  k.soft([.042,2.5,.029],silver,[1.423+side*1.925,.067,.0795],graph,.013))
 studyPart(screen,'包络显示屏','横向展开一秒内的变化，纵向显示合成声压的振幅。这里没有画出快速振荡的瞬时声压。')
 const coord=(t,v,z=.113)=>[x0+t*(x1-x0),axis+.796*v,z]
 const grid=[]
 for(let i=0;i<=8;i++)grid.push([coord(i/8,0),coord(i/8,2)])
 for(let i=0;i<=4;i++)grid.push([coord(0,i/2),coord(1,i/2)])
 const scale=segments(k,grid,steel,.418,graph),peaks=[],peakShape=new T.SphereGeometry(.037,14,8),peakColor=k.basic(gold)
 for(let j=0;j<=rate;j++){
  const t=j/rate
  peaks.push(k.rod(coord(t,-.109),coord(t,.012),.015,cream,graph),
   k.mesh(peakShape,peakColor,coord(t,2,.102),graph))
 }
 studyPart(peaks,'拍峰与时刻标记','相邻两峰间隔一个拍周期。首尾峰之间共 '+rate+' 个间隔，计拍时末端的峰不重复算。')
 const numbers=engraving(k,[[0,x0,-1.002,.101,.131],[1,x1,-1.002,.101,.131],[2,x0,.999,.101,.131]],cream,graph)
 studyPart([scale,numbers],'时间和振幅刻度','横向 8 格表示 1 秒，每格 0.125 秒。纵向从 0 到 2 分成 4 格，表示归一化振幅。')
 // Include every peak and zero in the tube path, avoiding cubic overshoot.
 const curve=k.basic(aqua),lobes=seq(rate*32,t=>coord(t,beatState(f,g,t).envelope,.134))
 const path=new T.Curve()
 path.getPoint=(t,v=new T.Vector3())=>{
  const u=t*(lobes.length-1),i=min(Math.floor(u),lobes.length-2)
  return v.fromArray(lerp(lobes[i],lobes[i+1],u-i))
 }
 path.getPointAt=path.getPoint
 studyPart(k.mesh(new T.TubeGeometry(path,lobes.length-1,.025,8),curve,O,graph),'振幅包络线','曲线给出两相量之和的长度。同向时达到 2，反向时降到 0，重复频率等于两个频率之差的绝对值。')
 const sweep=studyPart(beam(k,.016,paint(k,coral),graph),'振幅读数线','从时间轴向上量到曲线的竖线长度表示当前合振幅。两列波完全相消时，线长降为零。')
 const sample=named(k.ball(.059,k.basic(cream),O,graph),'envelope',{x0,x1,axis})
 studyPart(sample,'包络跟踪点','标记当前时刻在包络线上的位置。它每次经过峰顶时，左盘的两根指针都指向同一方向。')
 k.bind(clock,0,next(f,220,223))
 k.bind(graph,1,next(g,224,228))
 k.label('f₁ · '+f+' Hz',[-1.254,-.87,.11],teal,clock)
 k.label('f₂ · '+g+' Hz',[.723,1.094,.11],amber,clock)
 const meter=k.label('A',[.061,0,.16],teal,sample)
 k.label('1 s',coord(1,-.319),amber)
 animate(k,t=>{
  const {alpha,envelope}=beatState(f,g,t)
  pointers[0].rotation.z=-alpha;pointers[1].rotation.z=alpha
  sample.position.fromArray(coord(t,envelope,.219))
  sweep.move(coord(t,0,.184),coord(t,envelope,.184))
  meter.text=step<2?'振幅 '+round(envelope):'t '+round(t)+' s · 振幅 '+round(envelope)
 })
}

export const spectrumModels={squarelaw,inscribed,expo,logscale,sinerule,arithmetic,hyperbola,spinmoment,rolling,beats}
