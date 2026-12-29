import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bridgeworksCalc as calc} from './bridgeworks.js'
import {studyGeometry} from './college-models.js'
import {round,equal} from './courses.js'
import {studyPart as part} from './study-part.js'
import {batchRigidParts} from './batches.js'

const {enamel,ruling,sheet}=studyGeometry
const {PI,sin,cos,atan2,sqrt,min,max,abs,floor,hypot}=Math,tau=2*PI
const orange='#ff7819',jade='#00bda2',red='#ff3456',ink='#243239',steel='#526472',silver='#adc2bd',paper='#fff3c8'
const O=[0,0,0],mul=(p,q)=>p.map(x=>x*q),add=(a,b)=>a.map((x,i)=>x+b[i])
const along=(a,b,t)=>a.map((x,i)=>x*(1-t)+t*b[i])
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
const next=(x,a,b,h=1)=>x+h>b+1e-8?a:+(x+h).toFixed(6)
const fmt=x=>(equal(x)==='≈'?'≈ ':'')+round(x)
const bind=(k,node,i,v)=>{k.bind(node,i,v);return node}

function marker(k,pos,color,r=.085,parent,unitSphere){
 const g=k.group(pos,parent)
 const paint=enamel(k,color,.24,.15)
 if(unitSphere)k.mesh(unitSphere,paint,O,g).scale.setScalar(r)
 else k.ball(r,paint,O,g)
 k.glow(O,color,r*4,g)
 return g
}
function rim(k,r,thick,col,pos,parent){
 const node=k.ring(r,thick,col,pos,parent)
 node.rotation.x=0
 return node
}
function board(k,x,y,w,h,z,name,note){
 const m=k.mat(ink,1,.45,.33)
 const shell=part(k.soft([w,h,.148],m,[x,y,z-.079],undefined,.071),name,note)
 for(const a of [-1,1])for(const b of [-1,1]){
  part(k.cyl(.041,.041,.019,silver,[x+a*(w/2-.14),y+b*(h/2-.14),z]),name,note).rotation.x=PI/2
 }
 return shell
}
function plinth(k,w,depth,y,x=0,z=0){
 const g=k.group([x,y,z])
 k.soft([w,.157,depth],k.mat(ink,1,.53,.28),[0,-.077,0],g)
 k.rod([.11-w/2,-.046,depth/2],[w/2-.11,-.046,depth/2],.014,orange,g)
 for(const d of [-1,1])for(const q of [-1,1])k.cyl(.105,.115,.083,steel,[d*(w/2-.26),-.175,q*(depth/2-.24)],g)
 return g
}
function arcSector(k,P,r,angle,col,z=.014){
 const arc=seq(44,t=>add(P,[r*cos(t*angle),r*sin(t*angle),z]))
 return [sheet(k,[add(P,[0,0,z]),...arc],col,.28),k.tube(arc,.019,enamel(k,col,.27))]
}

function binomial(k,[p,j],step){
 const {prob,dist,mean,count}=calc.binomial(p,j)
 k.view([.21,.03,-.21,.03][step],[.15,.04,.18,.07][step],1.02)
 const shell=board(k,0,0,6.47,4.19,-.17,'六层分路板','一颗球从顶端出发，经过六层独立选择。点选分路板可同时改变每层向右的概率 p。')
 bind(k,shell,0,next(p,.25,.75,.125))
 const peg=(row,i)=>[(i-row/2)*.856,1.788-.384*row,.013]
 const guides=[],brass=enamel(k,orange,.11,.43),pegs=[]
 const pin=new T.CylinderGeometry(.055,.061,.294,20).rotateX(PI/2)
 const trim=.058/hypot(.428,.384)
 for(let row=0;row<6;row++)for(let i=0;i<=row;i++){
  const point=peg(row,i)
  for(let d=0;d<=1;d++){
   const end=peg(row+1,i+d)
   guides.push([along(point,end,trim),along(point,end,row===5?1:1-trim)])
  }
  const node=k.mesh(pin,brass,[point[0],point[1],-.028])
  pegs.push([point[0],point[1],-.335])
  part(node,'分路钉','每到一颗钉子，球都按同一个概率 p 向右，按 1 − p 向左。上一层的结果不影响下一层。')
  bind(k,node,0,next(p,.25,.75,.125))
 }
 const rivets=fixedCopies(k.root,new T.CylinderGeometry(.071,.071,.024,6).rotateX(PI/2),k.mat(steel),pegs)
 part(rivets,'背面锁紧螺母','从背面可以看到六排螺母。每个螺母与正面的一枚分路钉对齐，固定钉子的位置。')
 bind(k,rivets,0,next(p,.25,.75,.125))
 const floor=-1.818,heights=dist.map(q=>q*2.96)
 for(let i=0;i<=6;i++){
  const end=peg(6,i)
  guides.push([end,[end[0],floor+1.12,end[2]]])
 }
 part(ruling(k,guides,silver,.49),'可选路径网','每过一层，向右的次数增加一或保持原值。不同路线只要向右次数相同，就落入同一槽。')
 const route=[]
 for(let row=0;row<=6;row++){
  const [x,y]=peg(row,Math.round(j*row/6))
  route.push([x,y,.143])
 }
 const rail=enamel(k,jade,.53)
 for(let i=0;i<6;i++)part(k.rod(route[i],route[i+1],.024,rail),'示范路线','这条路线向右 '+j+' 次、向左 '+(6-j)+' 次。把六步的概率相乘，得到 p^'+j+' × (1 − p)^'+(6-j)+'。')
 // The sample ball runs on the front of the illuminated path. Its centre
 // clears both the pins and the track by one radius even at a vertex.
 for(const point of route)point[2]+=.024+.086
 const cursor=marker(k,route[0],paper,.086)
 part(cursor,'示范小球','小球按预设路线落进选中的槽。重复播放只会重走同一条路，不能用播放次数估计概率。')
 for(let i=0;i<=6;i++){
  const x=peg(6,i)[0],h=heights[i]
  // The face is exactly proportional to P(X=i). The back panel, not an
  // artificial minimum column height, is the click target for rare events.
  const track=k.soft([.72,1.12,.1125],'#405056',[x,floor+.56,-.11875],undefined,.027)
  bind(k,track,1,i)
  part(track,'槽位背板','点选任一块灰色背板，就能查看对应槽的概率。背板高度固定，即使概率柱很矮也能选中这个槽。')
  const col=k.box([.58,h,.235],enamel(k,i===j?orange:jade,.23),[x,floor+h/2,.055])
  bind(k,col,1,i)
  const trough=[k.box([.72,.032,.354],steel,[x,floor-.016,.058]),
   k.rod([x-.336,floor-.01,.245],[x+.336,floor-.01,.245],.01,silver)]
  for(const d of [-1,1])trough.push(k.box([.032,1.12,.294],ink,[x+d*.328,floor+.56,.0845]))
  part(trough,'接球槽与基线','七个槽从左到右编号为 0 至 6，槽号等于向右的次数。选定一个槽，从底部的基线向上量柱高。')
  if(i===j)part(col,'目标槽概率柱','到达 '+j+' 号槽有 '+count+' 条等概率路线。把这些路线的概率相加，得到约 '+round(100*prob)+'%。')
  else part(col,'其他槽概率柱','所有柱子共用同一条基线，高度表示各槽的理论概率。把这六根和目标柱的概率相加，结果为 1。')
 }
 const landing=[peg(6,j)[0],floor+heights[j]+.086,.126]
 k.label('向右 '+p,peg(0,0),orange)
 k.label(step===3?'概率 '+round(100*prob)+'%':j+' 号槽',landing,orange)
 if(step===3){
  const x=(mean-3)*.856
  part(k.rod([x,floor,.39],[x,-.62,.39],.013,red),'期望位置','槽号的期望等于六次向右次数的期望之和，即 6p = '+mean+'。这个平均位置可以落在两个槽之间。')
  k.label('期望 '+mean,[x,-.61,.39],red)
 }else k.label('6 层',peg(5,0),jade)
 k.tick(t=>{
  const u=min(t*7,7),r=min(6,Math.floor(u))
  if(r<6)cursor.position.set(...along(route[r],route[r+1],u-r))
  else{
   // Leave the end of the rail vertically before turning into the slot.
   // Even over the tallest bar the quarter ellipse clears the rail cap.
   const a=(u-6)*PI/2,start=route[6]
   cursor.position.set(landing[0],start[1]+(landing[1]-start[1])*sin(a),landing[2]+(start[2]-landing[2])*cos(a))
  }
 })
}

function normalcurve(k,[sigma,h],step){
 const {density,prob}=calc.normalcurve(sigma,h)
 k.view([.22,-.27,.03,.015][step],[.17,.19,.06,.02][step],1.045)
 const y=-1.38,X=x=>.698*x,P=(x,z=.15)=>[X(x),y+5.89*density(x),z]
 k.grounded=true
 const base=part(plinth(k,6.3,1.34,y-.1215),'密度图底座','底座托住横轴和两侧的定位座。点选底座更换标准差，观察峰高和曲线宽度的变化。')
 // A raised zero rail leaves the marker centres at their true density,
 // even when the tail is much thinner than the radius of a handle.
 part(k.box([6.05,.12,.31],steel,[0,.0615,-.172],base),'密度零线','灰色横条的上沿表示密度为零。从这里竖直量到曲线，得到该处的概率密度。')
 bind(k,base,0,next(sigma,.75,1.5,.25))
 const lines=[]
 for(let j=-4;j<=4;j++)for(const z of [-.329,-.015]){
  lines.push([[X(j),y-.002,z],[X(j),y-.117,z]])
 }
 part(ruling(k,lines,silver,.85),'横轴刻度','中央刻线表示均值 0，相邻刻线相差 1 个单位。区间从中心向左右各伸出一个半宽。')
 // A thin extruded graph with a separate central area. Its front face is
 // the density plot and the extrusion depth never enters the integral.
 const contour=[]
 const region=(a,b,central)=>{
  const outline=new T.Shape()
  outline.moveTo(X(a),y)
  for(const [i,[x,height]] of seq(104,t=>P(a+(b-a)*t)).entries()){
   outline.lineTo(x,height)
   if(i||!contour.length)contour.push(new T.Vector3(x,height,0))
  }
  outline.lineTo(X(b),y);outline.closePath()
  const geo=new T.ExtrudeGeometry(outline,{depth:.31,steps:1,bevelEnabled:false})
  // The rail supplies the floor, the centre panel both shared walls.
  const {normal,position}=geo.attributes,indices=[]
  for(let i=0;i<position.count;i+=3){
   if(normal.getY(i)<-.999999)continue
   if(!central&&abs(normal.getX(i))>.999999&&abs(position.getX(i)-X(a<0?b:a))<1e-6)continue
   indices.push(i,i+1,i+2)
  }
  geo.setIndex(indices)
  const regionMesh=k.mesh(geo,k.mat(central?jade:'#429f9d',central?.65:.23,.22,.21),[0,0,-.327])
  if(central)part(regionMesh,'中心区间面积','从正面看，曲线下 −'+h+' 到 '+h+' 的面积表示区间概率，约为 '+round(100*prob)+'%。板的厚度不参与计算。')
  else part(regionMesh,a<0?'左尾面积':'右尾面积',(a<0?'左尾对应 X < −':'右尾对应 X > ')+h+'。两边的尾部面积相等，各占中心区间以外总概率的一半。图中只画出其中一段。')
  bind(k,regionMesh,0,next(sigma,.75,1.5,.25))
 }
 region(-4.24,-h,false);region(-h,h,true);region(h,4.24,false)
 // Keep every ring on the corresponding panel vertex, including the
 // two interval boundaries. Arc-length resampling would shift the rings.
 const path=new T.CatmullRomCurve3(contour)
 path.getUtoTmapping=t=>t
 const ridge=new T.TubeGeometry(path,contour.length-1,.023,8)
 const faces=Array.from(ridge.index.array),last=(contour.length-1)*9
 for(let i=1;i<7;i++)faces.push(0,i,i+1,last,last+i+1,last+i)
 ridge.setIndex(faces)
 const trace=enamel(k,jade,.27)
 part([.006,-.35].map(z=>k.mesh(ridge,trace,[0,0,z])),'正态密度曲线','曲线上每一点的高度给出该处的概率密度。增大标准差会使曲线变宽、峰顶降低，完整曲线下的面积仍为 1。')
 for(const d of [-1,1]){
  const top=P(h*d,.18),end=[X(h*d),y,.18]
  const boundary=k.rod(end,top,.017,orange)
  const grip=marker(k,top,orange,.092)
  const stop=k.cyl(.065,.085,.024,steel,[X(h*d),y-.108,.18])
  part([boundary,grip],'对称区间边界','拖动任一端点，两边同时向外或向内移动。两条竖线到中心的距离相等，区间总宽为 '+2*h+'。')
  part([stop,k.rod([X(h*d),y-.096,.18],end,.017,steel)],'区间定位座','两个定位座分别标出区间下限和上限。对照横轴刻度，可以读出每个端点离均值的距离。')
  k.dragXY(grip,Object.assign(x=>({1:abs(x)/.698}),{planeZ:top[2]}))
  k.label((d<0?'−':'')+h,end,orange)
 }
 k.label(step<2?'σ = '+sigma:'概率 ≈ '+round(100*prob)+'%',P(0),jade)
 const sweep=k.rod(O,[0,1,0],.016,red),tip=marker(k,O,red,.049)
 part([sweep,tip],'密度扫描线','竖线从区间左端扫到右端。把各处线高乘很小的宽度再累加，可以近似得到区间概率。')
 k.tick(t=>{
  const x=h*(2*t-1),vertex=P(x,.34)
  sweep.position.set(X(x),(y+vertex[1])/2,.34)
  sweep.scale.y=vertex[1]-y
  tip.position.set(...vertex)
 })
}

function dihedral(k,[r,angle],step){
 const {a,span}=calc.dihedral(r,angle),s=.713,R=s*r,P=[-.34,-1.164,0]
 const at=(a,z=0,t=1)=>add(P,[R*t*cos(a),R*t*sin(a),z])
 k.view([.46,.015,-.36,.03][step],[.33,.02,.22,.06][step],1.055)
 const hinge=k.cyl(.062,.062,3.2,steel,P)
 hinge.rotation.x=PI/2
 bind(k,hinge,0,next(r,2,4))
 const ribs=[],hingeParts=[hinge]
 // Each ear sits on two facets of its own sleeve. Every selectable
 // angle is a multiple of two pitches of the 48-sided hinge.
 const seat=seq(2,(_,j)=>new T.Vector2(.09*cos((j-1)*tau/48),.09*sin((j-1)*tau/48)))
 seat.push(new T.Vector2(.12,.013),new T.Vector2(.12,-.013))
 const lug=new T.ExtrudeGeometry(new T.Shape(seat),{depth:.246,bevelEnabled:false}).translate(0,0,-.123)
 for(const [q,col] of [[0,jade],[a,orange]]){
  const root=.146/R,end=1-.034/R
  const face=sheet(k,[at(q,-1.42,root),at(q,-1.42,end),at(q,1.42,end),at(q,1.42,root)],col,.32)
  bind(k,face,0,next(r,2,4))
  const edges=[face],ears=[]
  for(const z of [-1.42,1.42])edges.push(k.rod(at(q,z,root),at(q,z,end),.022,col))
  const spine=k.box([.026,.046,2.884],col,at(q,0,.133/R))
  const border=k.box([.068,.054,2.884],enamel(k,col,.23),at(q))
  spine.rotation.z=border.rotation.z=q
  edges.push(spine,border)
  for(let j=-3;j<=3;j++)if(abs(j)%2===Number(!!q)){
   const leaf=k.mesh(lug,col,add(P,[0,0,j*.422]))
   leaf.rotation.z=q
   ears.push(leaf)
  }
  if(q)part(ears,'活动页铰耳','四片橙色铰耳分别连接活动页的边框和轴套。翻页时它们绕销轴转动。')
  else part(ears,'固定页铰耳','三片青色铰耳把固定页接到轴套上。它们和活动页的铰耳沿公共棱交错排列。')
  if(q)part(edges,'活动页','绕折痕转动这一页，页内的 OB 跟着转动。即使张角大于直角，也要量指定的两页之间的角。')
  else part(edges,'固定页','选这页作参照。折痕上的 O 和外边缘的 A 确定第一条测角射线的方向。')
  part(k.rod(at(q,0,root),at(q,0,end),.034,enamel(k,col,.23)),'页内垂线','OA 和 OB 都从 O 出发，在各自的页内垂直于折痕，长度都等于页宽 '+r+' cm。')
  const grid=(z,t)=>add(at(q,z,t),[-.005*sin(q),.005*cos(q),0])
  for(let j=-3;j<=3;j++)if(j)ribs.push([grid(j*.35,root),grid(j*.35,end)])
  for(let j=1;j<r;j++)ribs.push([grid(-1.42,j/r),grid(1.42,j/r)])
 }
 part(ruling(k,ribs,steel,.51),'折页网格','网格沿折痕方向和垂直折痕的方向铺开。顺着横跨页宽的线，可以找出各页的垂线。')
 const sleeve=turnedGeometry([[.064,-.153],[.084,-.153],[.09,-.147],[.09,.147],[.084,.153],[.064,.153]],48)
 for(let j=-3;j<=3;j++){
  const barrel=k.mesh(sleeve,j%2?silver:steel,add(P,[0,0,j*.422]))
  barrel.rotation.x=PI/2
  hingeParts.push(barrel)
 }
 // Both end caps seat against the pin. A real rounded slot through the
 // bright face reveals the darker shoulder at its floor.
 const head=new T.Shape(),slot=new T.Path()
 head.absarc(0,0,.099,0,tau,false)
 slot.absarc(-.047,0,.009,PI/2,3*PI/2,false)
 slot.absarc(.047,0,.009,-PI/2,PI/2,false)
 slot.closePath()
 head.holes.push(slot)
 const cap=new T.ExtrudeGeometry(head,{depth:.013,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:32})
 const finish=k.mat(silver,1,.62,.29)
 for(const sign of [-1,1]){
  const shoulder=k.cyl(.099,.096,.03,ink,add(P,[0,0,sign*1.615]))
  shoulder.rotation.x=sign*PI/2
  const face=k.mesh(cap,finish,add(P,[0,0,sign*1.633]))
  if(sign<0)face.rotation.x=PI
  hingeParts.push(shoulder,face)
 }
 part(hingeParts,'公共棱与铰链','两页的轴套交错套在同一根销轴上。轴心线就是公共棱。沿销轴看过去，两页投影成两条线段，它们的夹角就是二面角的大小。')
 part(arcSector(k,P,.56,a,red),'二面角的平面角','在垂直于公共棱的截面中，量出 OA 和 OB 的夹角。当前 ∠AOB 为 '+angle+'°。')
 const A=at(0),B=at(a),M=along(A,B,.5)
 const spanLine=k.rod(A,B,.019,red)
 if(step>=2)part(k.rod(P,M,.016,steel),'底边上的高','等腰三角形 OAB 的高把底边 AB 和顶角都平分。取一半，就能用正弦求出半段底边。')
 const grip=marker(k,B,orange,.12)
 part(grip,'活动端点 B','拖动 B 改变页宽和张角。让 B 与 O 的距离不变，观察翻页时 AB 长度怎样变化。')
 k.dragXY(grip,(x,y)=>({0:hypot(x-P[0],y-P[1])/s,1:atan2(max(0,y-P[1]),x-P[0])*180/PI}))
 bind(k,part(marker(k,A,jade),'固定页端点 A','A 在固定页的外边缘，OA 给出折页宽度。点选 A 会同时改变两页的宽度。'),0,next(r,2,4))
 const tracer=marker(k,A,red,.054)
 part([spanLine,tracer],'外缘间距 AB','亮点沿直线从 A 移向 B。两端的直线距离为 2r sin(θ/2)，与翻页时 B 走过的弧长不同。')
 k.label('A',A,jade);k.label('B · 拖动',B,orange)
 k.label('O · '+angle+'°',P,red)
 if(step>=2)k.label('AB '+fmt(span)+' cm',M,red)
 k.tick(t=>tracer.position.set(...along(A,B,t)))
}

// Flat mounting surfaces for the flight board and the sound rail.
function measuringDeck(k,w,depth,y){
 const base=k.group([0,y,0])
 k.soft([w,.157,depth],k.mat(ink,1,.53,.28),[0,-.077,0],base)
 k.box([w-.22,.026,.014],orange,[0,-.077,depth/2+.007],base)
 for(const x of [-1,1])for(const z of [-1,1])k.cyl(.105,.115,.083,steel,[x*(w/2-.26),-.197,z*(depth/2-.24)],base)
 return base
}

function lineplane(k,[d,h],step){
 const {angle,length}=calc.lineplane(d,h),s=.64,Q=[-2.04,-1.214,0]
 const A=add(Q,[d*s,0,0]),P=add(A,[0,h*s,0])
 k.view([.45,-.32,.14,.02][step],[.34,.21,.16,.05][step],1.035)
 k.grounded=true
 const base=part(measuringDeck(k,5.443,2.19,Q[1]-.0685),'水平地面','把地面看作水平平面。观察点 O 和无人机正下方的 A 都在这个平面上。')
 for(const point of [Q,A])k.cyl(.082,.099,point===Q?.01:.008,silver,[point[0],point===Q?.0065:.0055,0],base)
 bind(k,base,0,next(d,2,6))
 const grid=[]
 for(let j=0;j<=7;j++)grid.push([add(Q,[j*s,-.065,-.92]),add(Q,[j*s,-.065,.92])])
 for(let j=-2;j<=2;j++)grid.push([add(Q,[-.32,-.065,j*.41]),add(Q,[4.49,-.065,j*.41])])
 part(ruling(k,grid,silver,.66),'地面参照网格','从 O 沿 OA 的方向数格，每格代表 1 m。横向网格用来辨认地面的朝向。')
 part(sheet(k,[Q,A,P],jade,.134),'直角三角形 OAP','竖直截面内，OA 和 AP 是直角边，OP 是斜边。用高度除以水平距离得到线面角的正切。')
 const projection=k.rod(Q,A,.026,jade),sight=k.rod(Q,P,.031,enamel(k,orange,.28))
 const dots=seq(19,t=>[along(A,P,t),along(A,P,min(1,t+.027))])
 part(ruling(k,dots,red,.95),'铅垂线 PA','从飞行器中心 P 垂直降到地面，落点就是 A。这条垂线的长度是飞行高度 '+h+' m。')
 part(arcSector(k,Q,.565,angle*PI/180,orange),'线面角 ∠POA','视线与它的正投影在 O 处相交，取两者的锐角。当前正切为 '+h+'/'+d+'，夹角约为 '+round(angle)+'°。')
 const square=add(A,[-.142,.142,.02])
 part([k.rod(add(A,[-.142,0,.02]),square,.013,red),k.rod(square,add(A,[0,.142,.02]),.013,red),marker(k,A,jade,.059)],
  '垂足与直角标记','小方角标出 PA 与 OA 在 A 处垂直。所求线面角在 O 点，注意区分这两个角。')
 part([projection,marker(k,Q,orange,.057)],'地面投影 OA','观察点 O 投影后位置不变，P 的投影是 A。连接两点得到 OP 在地面上的正投影，长 '+d+' m。')
 const drone=part(k.group(P),'无人机机身','用机身中心标记目标点 P。拖动机身调整高度和水平距离，观察视线方向怎样变化。')
 k.soft([.49,.188,.359],enamel(k,jade,.16),O,drone)
 k.soft([.298,.083,.21],ink,[0,.1355,0],drone)
 part([k.rod([0,-.023,.1795],[0,-.023,.224],.056,steel,drone),
  k.rod([0,-.023,.224],[0,-.023,.24],.042,ink,drone),
  k.rod([0,-.023,.24],[0,-.023,.244],.027,jade,drone)],
 '机载镜头','镜头朝向机身前方。测量视线 OP 时，目标点 P 取在机身中心，镜头伸出的长度不计入。')
 const skids=[]
 for(const z of [-.107,.107]){
  skids.push(k.box([.26,.03,.03],ink,[0,-.152,z],drone))
  for(const sign of [-1,1])skids.push(k.rod([sign*.096,-.094,z],[sign*.096,-.137,z],.011,silver,drone))
 }
 part(skids,'起落架','观察两条平行的支脚，它们比机身中心低。计算飞行高度时，量的是 P 到水平地面的垂直距离。')
 const motor=new T.CylinderGeometry(.056,.056,.105,24)
 const guard=new T.TorusGeometry(.204,.014,6,48).rotateX(-PI/2)
 const blade=new T.BoxGeometry(.14,.012,.038)
 // Each mounting ear follows two faces of the motor. The arm ends
 // squarely against the body. The two guard struts pass below the prop.
 function motorEar(phi,end,h){
  const edge=seq(2,(_,n)=>new T.Vector2(.056*sin(phi+(n-1)*tau/24),.056*cos(phi+(n-1)*tau/24)))
  return new T.ExtrudeGeometry(new T.Shape([...edge,...end.map(p=>new T.Vector2(...p))]),{depth:h,bevelEnabled:false})
   .rotateX(PI/2)
 }
 const beams=[-1,1].map(s=>motorEar(s*PI/4,[[.26*s+.03,.2045],[.26*s-.03,.2045]],.028))
 const guardBottom=.072-.014*sin(PI/3)
 const brace=mergeGeometries([
  motorEar(0,[[.012,.214],[-.012,.214]],.02),
  new T.BoxGeometry(.02,guardBottom-.006,.01).toNonIndexed().translate(0,(guardBottom-.006)/2,.204)
 ])
 for(const i of [-1,1])for(const j of [-1,1]){
  const axis=[.41*i,.064,.384*j],rotor=k.group(axis,drone)
  k.mesh(beams[i===j?1:0],ink,[0,-.043,0],rotor).rotation.y=j>0?PI:0
  const drive=k.mesh(motor,steel,[0,-.0205,0],rotor)
  const shaft=k.rod([0,.032,0],[0,.053,0],.024,silver,rotor)
  part([drive,shaft],'旋翼电机','四个电机安装在机臂末端。每根竖轴带动一副桨叶，机臂和外侧护圈保持不动。')
  k.mesh(guard,ink,[0,.072,0],rotor)
  const hub=k.box([.054,.038,.05],ink,[0,.072,0],rotor)
  const posts=[],prop=[]
  for(const sign of [-1,1]){
   const strut=k.mesh(brace,steel,[0,.006,0],rotor)
   if(sign<0)strut.rotation.y=PI
   posts.push(strut)
   const wing=k.mesh(blade,orange,[.097*sign,.072,0],rotor)
   wing.rotation.set(sign*i*j*.25,0,0,'YXZ')
   prop.push(wing)
  }
  part(posts,'护圈支架','支架从电机两侧向外伸出，在桨叶下方托住护圈，给桨尖留出转动的空间。')
  part([hub,...prop],'旋翼桨叶','相邻两副桨叶向相反方向转动。桨尖在绕轴运动，机身中心 P 的位置保持不变。')
  k.tick(t=>{
   const a=i*j*tau*3*t
   hub.rotation.y=a
   for(const [n,wing] of prop.entries()){
    const r=n?.097:-.097
    wing.position.set(r*cos(a),.072,-r*sin(a))
    wing.rotation.y=a
   }
  })
  part(rotor,
   '机臂与旋翼','四副旋翼标出机身姿态。量视线长度时取机身中心为端点，忽略旋翼伸出的长度。')
 }
 k.dragXY(drone,(x,y)=>({0:(x-Q[0])/s,1:(y-Q[1])/s}))
 k.label(step===3?'θ '+fmt(angle)+'°':'O',Q,orange)
 k.label('A · '+d+' m',A,jade)
 k.label('P · 高 '+h+' m',P,red)
 const scanner=marker(k,Q,orange,.055)
 part([sight,scanner],'视线 OP','亮点从地面观察点 O 直达机身中心 P。由勾股定理可得视线长约 '+round(length)+' m。')
 if(step===3)k.label('OP '+fmt(length)+' m',along(Q,P,.56),orange)
 k.tick(t=>scanner.position.set(...along(Q,P,t)))
 batchRigidParts(k,drone)
}

// Optical-stage rails, clamps and micrometer stops share the same scale.
function opticalBed(k,width,y,stations,fitted=false){
 const base=part(plinth(k,width,1.282,y),'光学导轨','两根平行导轨固定光具的排列方向。前沿刻度供对齐位置，屏上读数另有刻度。')
 for(const side of [-1,1]){
  const z=side*.336
  const railY=fitted?.0485:.051
  k.rod([.064-width/2,railY,z],[width/2-.064,railY,z],.047,silver,base)
 }
 const marks=[]
 for(let i=-Math.floor(width*5-1);i<=Math.floor(width*5-1);i++){
  marks.push([[i/10,.011,.617],[i/10,.011,i%5?.557:.468]])
 }
 ruling(k,marks,paper,.87,base)
 for(const x of stations){
  if(fitted){
   const shoe=part(k.group([x,.0955,0],base),'光具滑座','滑座把光具固定在导轨的三个位置上。沿着导轨看，可以找出光经过各个光具的顺序。')
   k.soft([.467,.118,.979],steel,[0,.059,0],shoe,.022)
   k.rod([0,.059,.4895],[0,.059,.541],.042,silver,shoe)
   k.rod([0,.059,.541],[0,.059,.583],.069,orange,shoe)
   k.cyl(.125,.164,.096,ink,[0,.166,0],shoe)
   continue
  }
  part([k.soft([.467,.164,.979],steel,[x,.115,0],base,.036),
   k.rod([x,.116,.446],[x,.116,.583],.069,orange,base),
   k.cyl(.125,.164,.154,ink,[x,.255,0],base)],'光具滑座','滑座把光具固定在导轨的三个位置上。沿着导轨看，可以找出光经过各个光具的顺序。')
 }
 return base
}
// Closed radial section. The centre stays open for an axle or optical element.
function turnedGeometry(profile,segments){
 return new T.LatheGeometry([...profile,profile[0]].map(p=>new T.Vector2(...p)),segments)
}
function turned(k,profile,color,pos,parent,axis,segments=64){
 const obj=k.mesh(turnedGeometry(profile,segments),color,pos,parent)
 if(axis==='z')obj.rotation.x=PI/2
 if(axis==='x')obj.rotation.z=-PI/2
 return obj
}
// Flat lands on a sleeve give the axle and its support a full contact face.
function fluxSleeve(profile,lo,hi){
 const g=turnedGeometry(profile,24),p=g.attributes.position
 for(let i=0;i<p.count;i++)p.setZ(i,max(lo,min(hi,p.getZ(i))))
 g.computeVertexNormals()
 return g
}
function flux(k,[B,angle],step){
 k.grounded=true
 const {a,flux,peak}=calc.flux(B,angle)
 k.view([.41,-.37,.23,.034][step],[.33,.46,.23,.097][step],.921)
 const floor=-1.906
 const mount=part(plinth(k,4.88,2.97,floor),'磁场演示底座','底座标出磁场示意区的下边界。点选底座切换磁感应强度，观察线圈不转时磁通量怎样变。')
 k.root.position.y=.164
 bind(k,mount,0,next(B,.1,.5,.1))
 const lines=part(k.group(),'匀强磁场','所有箭头平行向上。磁感应强度越大，示意线画得越密，具体数值以磁感应强度读数为准。')
 const count=2+Math.round(B*10)
 // Keep each row equally spaced while avoiding the projected wire at all
 // seven angular stops, including the vertical loop at 90 degrees.
 const [start,end]=[[-1.92,2.16],[-1.65,1.89],[-1.83,2.35],[-2.2,2.2],[-1.46,1.92]][count-3]
 const origins=[]
 for(const z of [-.943,.943])for(let j=0;j<count;j++){
  origins.push([start+j*(end-start)/(count-1),0,z])
 }
 const field=new T.LatheGeometry([[0,floor+.0015],[.018,floor+.0015],[.018,1.442],[.047,1.442],[0,1.55]].map(p=>new T.Vector2(...p)),12)
 fixedCopies(lines,field,enamel(k,jade,.17),origins)
 const arrows=fixedCopies(lines,new T.SphereGeometry(.044,14,10),enamel(k,jade,.37),origins)
 part(arrows,'磁场方向标记','小球沿箭头向上移动，帮助辨认磁场方向。这里的磁场保持恒定，小球的快慢没有物理含义。')
 bind(k,lines,0,next(B,.1,.5,.1))
 const frame=part(k.group(),'单匝正方形线圈','线圈边长 20 cm。转动线圈只改变它相对磁场的朝向，边长和实际面积都保持不变。')
 frame.rotation.z=-a
 const h=1.186,corner=[[-h,0,-h],[h,0,-h],[h,0,h],[-h,0,h]]
 part(sheet(k,corner,orange,.183,frame),'线圈所围的面','面积为 0.2 × 0.2 = 0.04 m²。磁场沿所选法线的分量乘以这个面积，就得到有向磁通量。')
 // Mitre all four joints on the diagonals. The wire and sleeve bore use
 // matching facets, so the sleeve seats on the entire circumference.
 const copper=enamel(k,orange,.13,.53),wire=new T.CylinderGeometry(.056,.056,2*h,24,1,true).rotateZ(-PI/2)
 const edge=wire.attributes.position
 for(let i=0;i<edge.count;i++)edge.setX(i,Math.sign(edge.getX(i))*(h-edge.getZ(i)))
 for(let i=0;i<4;i++){
  k.mesh(wire,copper,along(corner[i],corner[(i+1)%4],.5),frame).rotation.y=-i*PI/2
 }
 bind(k,frame,1,next(angle,0,180,30))
 const axle=part(k.group(),'线圈转轴','前后轴承支承转轴，轴线通过线圈中心和一组对边的中点。线圈绕它转动时，选定的正法向也跟着转。')
 const land=.092*cos(PI/6),seat=.11*cos(PI/6)
 const sleeve=fluxSleeve([[.056,-.094],[.092,-.094],[.092,.094],[.056,.094]],-land,land)
 const bush=fluxSleeve([[.032,-.061],[.098,-.061],[.11,-.048],[.11,.048],[.098,.061],[.032,.061]],-.11,seat)
 const journal=new T.CylinderGeometry(.032,.032,1.436-h-land,24).rotateX(PI/2)
 const path=new T.CubicBezierCurve3(new T.Vector3(-.373,-.413,0),new T.Vector3(-.373,-.226,0),
  new T.Vector3(0,-seat-.187,0),new T.Vector3(0,-seat,0))
 // Pin the two end tangents exactly perpendicular to the joint faces.
 path.getTangent=(t,v=new T.Vector3())=>t===0||t===1?v.set(0,1,0):T.Curve.prototype.getTangent.call(path,t,v)
 const elbow=new T.TubeGeometry(path,24,.047,12)
 k.rod([0,0,land-h],[0,0,h-land],.032,steel,axle)
 for(const d of [-1,1]){
  k.mesh(sleeve,ink,[0,0,h*d],frame).rotation.z=-PI/2
  const bearing=k.group([0,0,1.369*d],axle)
  k.mesh(bush,steel,O,bearing).rotation.x=PI/2
  k.mesh(journal,silver,[0,0,d*((h+land+1.436)/2-1.369)],bearing)
  k.rod([0,0,.067*d],[0,0,.091*d],.057,orange,bearing)
  k.box([.058,.013,.006],ink,[0,0,.094*d],bearing)
  k.soft([.302,.091,.2],ink,[-.373,floor+.047,0],bearing,.018)
  k.rod([-.373,floor+.0925,0],[-.373,-.413,0],.047,steel,bearing)
  k.mesh(elbow,steel,O,bearing)
 }
 const axis=k.arrow(O,[0,1.64,0],red,.041,frame)
 const normal=[1.72*sin(a),1.72*cos(a),0]
 const grip=marker(k,normal,red,.094)
 part([axis,grip],'线圈正法向','箭头始终垂直于线圈平面。拖动端点让法线从与磁场同向转到反向，磁通量就从正最大值变到负最小值。')
 k.dragXY(grip,(x,y)=>({1:atan2(max(0,x),y-k.root.position.y)*180/PI}))
 part(k.rod(O,[0,angle===90?h-.072:1.62,0],.015,jade),'磁场方向基准线','把磁场方向平移到线圈中心，以竖直向上为量角起点。线圈转动时，这条基准线保持不动。')
 if(angle){
  const arc=seq(40,t=>[.59*sin(a*t),.59*cos(a*t),.033])
  part([sheet(k,[O,...arc],red,.22),k.tube(arc,.013,red)],'法线与磁场夹角',
   '扇形量出磁场与正法向的夹角 '+angle+'°。'+(angle===90?'它们垂直，穿过线圈的磁通量为零。':angle<90?'夹角为锐角，余弦为正，磁通量为正。':'余弦为负，磁通量为负。'))
 }
 k.label('法线 · '+angle+'°',normal,red)
 k.label('B = '+B+' T',[start,1.55,-.943],jade)
 k.label(step>=2?'Φ '+fmt(flux)+' mWb':'最大 '+round(peak)+' mWb',corner[1],orange,frame)
 k.tick(t=>arrows.position.y=floor+.061+t*(1.39-floor-.061))
}

function fixedCopies(parent,geometry,material,positions){
 const copies=new T.InstancedMesh(geometry,material,positions.length)
 const matrix=new T.Matrix4()
 positions.forEach((pos,i)=>copies.setMatrixAt(i,pos.isMatrix4?pos:matrix.makeTranslation(...pos)))
 parent.add(copies)
 return copies
}

// Matching facets and a slight eccentricity keep two front faces of the
// bore in sliding contact while leaving clearance around the back.
function contactShoe(){
 const outline=[[-.104,-.068],[-.072,-.1],[.072,-.1],[.104,-.068],
  [.104,.254],[.077,.281],[-.077,.281],[-.104,.254]]
 const section=new T.Shape(outline.map(([y,z])=>new T.Vector2(-z,y)))
 const hole=new T.Path()
 hole.absarc(.001,0,.053,0,tau,true)
 section.holes.push(hole)
 return new T.ExtrudeGeometry(section,{depth:.276,bevelEnabled:false,curveSegments:12})
  .translate(0,0,-.138).rotateY(PI/2)
}

function emf(k,[length,speed],step){
 k.grounded=true
 const {voltage,distance}=calc.emf(length,speed)
 k.view([-.31,.44,-.15,.13][step],[.23,.34,.18,.08][step],1.044)
 const s=4.21,y=s*length/2
 const panel=part(k.group(),'导轨安装板','正对安装板看，导体棒竖直，导轨水平。点选板面增大轨距时，棒切割磁感线的有效长度也随之增大。')
 k.soft([6.195,3.769,.148],k.mat(ink,1,.45,.33),[0,0,-.495],panel,.071)
 const screws=[]
 for(const x of [-2.9575,2.9575])for(const y of [-1.7445,1.7445])screws.push([x,y,-.4115])
 fixedCopies(panel,new T.CylinderGeometry(.041,.041,.019,24).rotateX(PI/2),k.mat(silver),screws)
 bind(k,panel,0,next(length,.2,.6,.1))
 const field=part(k.group(),'向外的匀强磁场','从侧面看，箭头垂直指向板外，与棒和速度都垂直。磁感应强度处处为 0.5 T，棒匀速滑动时电动势不变。')
 const row=abs(y-1.03)<.18?1.3:1.03
 const arrow=new T.LatheGeometry([[0,-.421],[.017,-.421],[.017,-.208],[.055,-.208],[0,-.124]]
  .map(([x,h])=>new T.Vector2(x,h)),14).rotateX(PI/2)
 const markers=[]
 for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
  markers.push([.81*i,j*row,0])
 }
 fixedCopies(field,arrow,k.basic(jade,.88),markers)
 bind(k,field,1,next(speed,2,6))
 const supports=part(k.group(),'导轨支柱','从背面看，螺母把四根支柱锁在板上。绝缘段隔开导轨和底板，固定的轨距使棒滑动时两触点的间距不变。')
 const chrome=k.mat(silver,1,.58,.23),spacer=k.mat(paper,1,.11,.36)
 const cap=new T.CylinderGeometry(.062,.066,.029,6).rotateX(PI/2),bolts=[]
 const track=new T.CylinderGeometry(.052,.052,5.476,24).rotateZ(-PI/2)
 for(const sign of [-1,1]){
  const rail=k.mesh(track,chrome,[0,y*sign,0])
  part(rail,'开路平行导轨','量两轨轴线的间距，得到有效棒长 '+length+' m。沿轨道看到两端都没有接线，回路不闭合，电荷分离后没有持续电流。')
  bind(k,rail,0,next(length,.2,.6,.1))
  for(const x of [-2.832,2.832]){
   const post=k.group([x,y*sign,0],supports)
   k.rod([0,0,-.421],[0,0,-.381],.129,steel,post)
   k.rod([0,0,-.381],[0,0,-.113],.079,spacer,post)
   k.soft([.188,.196,.204],steel,[0,0,-.011],post,.014)
   bolts.push([x,y*sign,.1055],[x,y*sign,-.6075])
   k.box([.068,.013,.005],ink,[0,0,.1225],post)
   k.rod([0,0,-.569],[0,0,-.593],.096,steel,post)
   k.rod([0,0,-.622],[0,0,-.641],.029,ink,post)
  }
 }
 fixedCopies(supports,cap,chrome,bolts)
 const carriage=k.group(),col=enamel(k,orange,.21,.53)
 const shoe=contactShoe(),symbol=k.basic(paper)
 const collar=new T.CylinderGeometry(.097,.081,.053,24)
 const rod=part(k.group(O,carriage),'滑动导体棒','两端触点沿导轨滑动。棒、速度和磁场两两垂直，动生电动势 ℰ = Bℓv = 0.5 × '+length+' × '+speed+' = '+round(voltage)+' V。')
 k.mesh(new T.CylinderGeometry(.081,.081,2*(y-.157),24),col,[0,0,.155],rod)
 for(const sign of [-1,1]){
  k.mesh(collar,chrome,[0,sign*(y-.1305),.155],rod).rotation.x=sign<0?PI:0
  const terminal=k.group([0,sign*y,0],carriage)
  k.mesh(shoe,col,O,terminal)
  k.soft([.252,.164,.042],sign>0?jade:red,[0,0,.302],terminal,.019)
  k.box([.124,.024,.009],symbol,[0,0,.3275],terminal)
  if(sign<0){
   for(const d of [-1,1])k.box([.024,.043,.009],symbol,[0,d*.0335,.3275],terminal)
   part(terminal,'下端正极','红色正号处因电子减少而带正电。电场从下端指向上端，沿电场方向电势降低，所以下端电势较高。')
  }else part(terminal,'上端负极','自由电子受向上的磁力，聚集在青色负号一端。沿棒的电场力与磁力平衡后，开路两端电压为 '+round(voltage)+' V。')
 }
 bind(k,carriage,1,next(speed,2,6))
 part(k.arrow([-.314,.039,.339],[.376,.039,.339],k.basic(orange),.027,carriage),'滑动方向箭头','棒以 '+speed+' m/s 沿箭头向右滑动，0.2 s 内移动 '+round(distance)+' m。用右手判断 v × B 的方向，正电荷所受磁力向下。')
 k.label('上端 −',[0,y,.333],jade,carriage)
 k.label('下端 +',[0,-y,.333],red,carriage)
 k.label(step===3?'ℰ = '+round(voltage)+' V':'v = '+speed+' m/s',[.375,.039,.34],orange,carriage)
 k.label('B 朝外',[-1.62,row,-.123],jade)
 k.tick(t=>carriage.position.x=(t-.5)*s*distance)
}

// Both the tube and its end flanges fit over the rectangular core. A short
// extension on each flange supports a terminal, clear of the last turn.
function windingForms(){
 const section=new T.Shape(),flange=new T.Shape()
 section.absarc(0,0,.43,0,tau,false)
 const edge=.604
 flange.absarc(0,0,.563,edge,tau-edge,false)
 flange.lineTo(1.14,-.563*sin(edge))
 flange.lineTo(1.185,-.272)
 flange.lineTo(1.185,.272)
 flange.lineTo(1.14,.563*sin(edge))
 function shaped(outline,h){
  const hole=new T.Path()
  hole.moveTo(-.2425,-.3375);hole.lineTo(-.2425,.3375)
  hole.lineTo(.2425,.3375);hole.lineTo(.2425,-.3375);hole.closePath()
  outline.holes.push(hole)
  return new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false,curveSegments:24})
   .translate(0,0,-h/2).rotateX(-PI/2)
 }
 const socket=new T.LatheGeometry([[0,0],[.083,0],[.083,.026],[.097,.038],[.097,.119],
  [.086,.132],[.05,.132],[.042,.124],[.042,.047],[0,.047]].map(a=>new T.Vector2(...a)),24)
 return {barrel:shaped(section,2.057),flange:shaped(flange,.079),socket}
}

// Keep the lead tangent to the wire at both ends. Using the same normal
// section at the seam avoids pinholes between separately selectable tubes.
function winding(k,x,d,n,material){
 const path=new T.Curve(),R=.493,turn=n*tau
 path.getPoint=path.getPointAt=(t,v=new T.Vector3())=>v.set(x+d*R*cos(turn*t),1.852*(t-.5),R*sin(turn*t))
 path.getTangentAt=(t,v=new T.Vector3())=>v.set(-d*turn*R*sin(turn*t),1.852,turn*R*cos(turn*t)).normalize()
 const count=n*36,sides=12
 const tube=new T.TubeGeometry(path,count,.057,sides)
 const coil=k.mesh(tube,material,O)
 function lead(sign){
  const u=sign>0?1:0,a=path.getPoint(u),b=a.clone().addScaledVector(path.getTangentAt(u),sign*.115)
  const bend=new T.CubicBezierCurve3(a,b,new T.Vector3(d*2.25,a.y,sign*.15),new T.Vector3(d*2.449,a.y,sign*.15))
  const wire=new T.TubeGeometry(bend,16,.057,sides)
  const first=u*count*(sides+1),tmp=new T.Vector3()
  const normal=tmp.fromBufferAttribute(wire.attributes.normal,0)
  let best=-1,start=0
  for(let j=0;j<sides;j++){
   const score=normal.dot(new T.Vector3().fromBufferAttribute(tube.attributes.normal,first+j))
   if(score>best){best=score;start=j}
  }
  for(let j=0;j<=sides;j++){
   const index=first+(start+sign*j+sides)%sides
   for(const field of ['position','normal'])wire.attributes[field].copyAt(j,tube.attributes[field],index)
  }
  return k.mesh(wire,material,O)
 }
 return {coil,lead}
}

function transformer(k,[primary,secondary],step){
 k.grounded=true
 const {voltage}=calc.transformer(primary,secondary)
 k.view([.385,-.246,.159,.025][step],[.307,.277,.241,.066][step],.993)
 k.root.position.y=.123
 const base=k.group([0,-1.724,0]),stand=[base]
 k.soft([4.95,.157,1.755],k.mat(ink,1,.53,.28),[0,-.077,0],base)
 k.rod([-2.365,-.046,.8915],[2.365,-.046,.8915],.014,orange,base)
 const core=k.mat('#394852',1,.54,.29),lines=[],iron=[],bobbin=[]
 const forms=windingForms(),chrome=k.mat(silver,1,.68,.26)
 const nuts=[],feet=[]
 for(const d of [-1,1]){
  iron.push(k.soft([3.63,.422,.676],core,[0,d*1.397,0],undefined,.018))
  iron.push(k.soft([.485,2.372,.675],core,[d*1.543,0,0],undefined,.014))
  for(const side of [-1,1])for(let j=-2;j<=2;j++){
   lines.push([[-1.734,d*1.397+.078*j,side*.339],[1.734,d*1.397+.078*j,side*.339]])
   lines.push([[d*1.543+.084*j,-1.129,side*.339],[d*1.543+.084*j,1.129,side*.339]])
  }
  for(let j=-3;j<=3;j++){
   lines.push([[-1.776,d*1.609,j*.08],[1.776,d*1.609,j*.08]])
   lines.push([[d*1.816,-1.571,j*.08],[d*1.816,-1.222,j*.08]])
   lines.push([[d*1.816,1.222,j*.08],[d*1.816,1.571,j*.08]])
  }
  stand.push(k.soft([.72,.1145,1.065],steel,[d*1.543,-1.66525,0],undefined,.022))
  for(const z of [-.428,.428]){
   nuts.push([d*1.543,.132,z])
   feet.push([d*2.215,-.197,Math.sign(z)*.6375])
  }
 }
 fixedCopies(base,new T.CylinderGeometry(.105,.115,.083,24),k.mat(steel),feet)
 fixedCopies(base,new T.CylinderGeometry(.05,.057,.032,6),chrome,nuts)
 fixedCopies(base,new T.BoxGeometry(.053,.004,.01),k.mat(ink),nuts.map(([x,y,z])=>[x,y+.018,z]))
 part(stand,'铁芯固定座','两只支脚从下方托住铁芯。沿支脚向上看，左柱绕输入线圈，右柱绕输出线圈，求电压比时用右侧匝数除以左侧匝数。')
 iron.push(ruling(k,lines,silver,.36))
 part(iron,'闭合铁芯','沿两根芯柱和上下横梁可绕行一周，形成闭合磁路。忽略漏磁时，同一交变磁通穿过两侧绕组，每匝的感应电压相同。')
 for(const [d,n,color,i] of [[-1,primary,orange,0],[1,secondary,jade,1]]){
  const x=d*1.543,m=enamel(k,color,.147,.55)
  bobbin.push(k.mesh(forms.barrel,ink,[x,0,0]))
  const {coil,lead}=winding(k,x,d,n,m)
  if(i)part(coil,'副线圈','右侧青色线圈绕了 '+n+' 匝。各匝感应电压同相叠加，固定原线圈匝数和输入电压时，输出电压与副线圈匝数成正比。')
  else part(coil,'原线圈','左侧橙色线圈绕了 '+n+' 匝。输入电压固定为 12 V，每匝电压为 12 ÷ '+n+' = '+round(12/n)+' V，增加匝数会减小每匝电压。')
  bind(k,coil,i,next(n,4,12,2))
  const leads=[]
  for(const end of [-1,1]){
   const guard=k.mesh(forms.flange,ink,[x,end*1.068,0])
   guard.rotation.y=d<0?PI:0
   bobbin.push(guard)
   const y=end*.926,z=end*.15
   const terminal=k.group([d*2.699,y,z])
   k.soft([.25,.205,.222],steel,[-d*.125,0,0],terminal,.021)
   k.mesh(forms.socket,chrome,O,terminal).rotation.z=-d*PI/2
   k.rod([d*.047,0,0],[d*.049,0,0],.041,ink,terminal)
   leads.push(lead(end),terminal)
  }
  if(i)part(leads,'输出接线端','沿右侧两根引线可找到副线圈的首尾。输出电压有效值等于输入电压乘匝数比，即 12 × '+n+'/'+primary+' = '+round(voltage)+' V。')
  else part(leads,'输入接线端','左侧两根引线把交流电源接到原线圈首尾。改变原线圈匝数，输入电压有效值仍为 12 V，变化的是每匝电压。')
  k.label((i?'副线圈 ':'原线圈 ')+n+' 匝',[x,0,.5],color)
 }
 part(bobbin,'绕组挡板','中间的绝缘筒隔开绕组和芯柱，上下挡板托住接线端。数匝数时只数导线绕筒的完整圈数，伸向端子的引线不计入。')
 // Flux direction along a closed path changes with the sign of the AC flux.
 const arrows=[]
 for(const d of [-1,1]){
  const pivot=k.group([0,d*1.393,.426])
  const arrow=k.arrow([-.584*d,0,0],[.584*d,0,0],k.basic('#ffe897'),.028,pivot)
  arrows.push(arrow)
 }
 part(arrows,'交变磁通方向','上下箭头沿闭合磁路指向同一绕行方向，每半个周期一起反向。两侧线圈没有直接电连接，磁通的变化使两侧都产生感应电动势。')
 k.label(step<2?'输入 12 V':'输出 '+fmt(voltage)+' V',[step<2?-2.71:2.71,.926,.15],step<2?orange:jade)
 k.tick(t=>{
  const value=cos(tau*t)
  for(const arrow of arrows){arrow.visible=abs(value)>.025;arrow.scale.x=value}
 })
}

function twoslit(k,[nm,d],step){
 const {spacing,contrast}=calc.twoslit(nm,d)
 k.view([-.656,-.413,-.773,-.932][step],[.198,.138,.15,.056][step],.991)
 k.root.position.y=.122
 const color=nm<450?'#846bfa':nm<500?'#2c9efa':nm<550?'#01ebc4':nm<600?'#71ff62':nm<650?'#ff901d':'#ff3444'
 const slit=-1.313,screen=2.085,pitch=.87*d,half=.05,scale=.256
 k.grounded=true
 const deck=-1.742,postY=deck+.3095
 const stand=opticalBed(k,5.921,deck,[-2.476,slit,screen+.514],true)
 // A collimated source feeds both apertures. The slit halves are shown at a
 // much larger scale than the propagation distance or detector pitch.
 const collimator=part(k.group([-2.476,0,0]),'单色光准直器','准直器把波长为 '+nm+' nm 的单色光送向两缝。点选光源切换波长，比较相邻亮纹的距离。')
 k.rod([0,postY,0],[0,-.619,0],.068,silver,collimator)
 k.cyl(.62,.62,.359,ink,O,collimator).rotation.z=PI/2
 for(const q of [-1,1])k.cyl(.633,.633,.057,q===1?steel:orange,[.208*q,0,0],collimator).rotation.z=PI/2
 k.cyl(.536,.536,.022,k.basic(color,.8),[.2475,0,0],collimator).rotation.z=PI/2
 k.rod([-.2365,0,0],[-.369,0,0],.303,steel,collimator)
 for(let j=-1;j<=1;j++)turned(k,[[.303,-.016],[.401,-.016],[.401,.016],[.303,.016]],silver,[-.298+.04*j,0,0],collimator,'x',40)
 bind(k,collimator,0,next(nm,400,650,50))
 bind(k,stand,0,next(nm,400,650,50))
 const pieces=part(k.group([slit,0,0]),'双缝挡板','三块挡板之间留出两条窄缝。点选挡板改变两缝中心的距离，缝宽和缝间距在图中均放大示意。')
 for(const [lo,hi] of [[-1.315,-pitch-half],[-pitch+half,pitch-half],[pitch+half,1.166]]){
  k.soft([.112,hi-lo,1.49],ink,[0,(lo+hi)/2,0],pieces,.018)
 }
 k.rod([0,postY,0],[0,-1.315,0],.054,silver,pieces)
 for(const z of [-.786,.786]){
  k.rod([0,-1.297,z],[0,1.143,z],.041,steel,pieces)
  for(const q of [-1,1])for(const side of [-1,1]){
   k.rod([side*.056,q*1.046,z],[side*.081,q*1.046,z],.061,orange,pieces)
   k.box([.015,.108,.082],steel,[side*.0485,q*1.046,z],pieces)
  }
 }
 bind(k,pieces,1,next(d,.2,.5,.1))
 const illumination=part(k.group(),'同相入射光','两条光路从同一束平行光中取出，两缝处入射光同相、等强，因此屏中央形成亮纹。')
 for(const q of [-1,1]){
  k.rod([-2.476+.2585,q*pitch,0],[slit,q*pitch,0],.019,k.basic(color),illumination)
  // The parent already sits in the slit plane.
  part(k.rod([0,q*pitch,-.331],[0,q*pitch,.331],.024,k.basic(color),pieces),'两条透光窄缝',
   '两条亮线标出透光位置。两缝中心相距 '+d+' mm，波长和屏距一定时，缝间距越大，条纹越密。')
 }
 bind(k,illumination,0,next(nm,400,650,50))
 // Seat the strip flush in a real aperture. The opaque back stays behind
 // the entire active area, including the outermost detector rows.
 const stripWidth=1.966,stripHeight=12*scale,lip=.026
 const receiver=k.soft([.166-lip,3.267,2.174],ink,[screen+(.166+lip)/2,0,0])
 const bezel=new T.Shape()
 for(const [i,[x,y]] of [[1,-1],[1,1],[-1,1],[-1,-1]].entries()){
  bezel.absarc(x,y*1.546,.03,(i-1)*PI/2,i*PI/2,false)
 }
 const corners=[[-1,-1],[-1,1],[1,1],[1,-1]]
 bezel.holes.push(new T.Path(corners.map(([x,y])=>new T.Vector2(x*stripWidth/2,y*stripHeight/2))))
 const surround=new T.ExtrudeGeometry(bezel,{depth:lip,bevelEnabled:false,curveSegments:3})
 k.mesh(surround.rotateY(PI/2),ink,[-(.166+lip)/2,0,0],receiver)
 bind(k,receiver,0,next(nm,400,650,50))
 // The detector strip spans ±6 mm. Radiance varies as cos² in the
 // small-angle approximation, with the same period as the worked solution.
 const geo=new T.PlaneGeometry(stripWidth,stripHeight,1,420)
 const colors=[],pos=geo.attributes.position,lit=new T.Color(color),dark=new T.Color('#162124')
 for(let i=0;i<pos.count;i++){
  const intensity=contrast(pos.getY(i)/scale)
  colors.push(...dark.clone().lerp(lit,intensity).toArray())
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const detector=k.mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),[screen,0,0])
 detector.rotation.y=-PI/2;bind(k,detector,0,next(nm,400,650,50))
 const ticks=[]
 for(let j=-24;j<=24;j++)ticks.push([[screen-.04,j*scale/4,j%4?.969:.867],[screen-.04,j*scale/4,1.044]])
 const screenFrame=[receiver,k.rod([screen+.514,postY,0],[screen+.514,-.826,0],.073,silver),
  k.soft([.448,.19,.36],steel,[screen+.39,-.731,0],undefined,.023)]
 for(const z of [-1.009,1.009]){
  screenFrame.push(k.rod([screen-.018,-1.554,z],[screen-.018,1.554,z],.018,silver))
  for(const d of [-1,1])screenFrame.push(k.rod([screen+.166,1.53*d,z],[screen+.194,1.53*d,z],.047,silver))
 }
 part(screenFrame,'接收屏与边框','接收屏位于双缝后方 1 m 处。光路和屏上条纹的缩放比例不同，测量时按屏边刻度读数。')
 part(detector,'明暗干涉条纹','两路光在屏上叠加。光程差为整波长时出现亮纹，光程差为半个波长的奇数倍时出现暗纹。')
 // Exact interval according to the same small-angle pattern, at the edge of the readout.
 const x=screen-.046,S=spacing*scale
 const interval=[k.rod([x,0,-.839],[x,S,-.839],.014,paper)]
 for(const y of [0,S])interval.push(k.rod([x,y,-.921],[x,y,-.743],.016,paper))
 part(interval,'相邻亮纹间距','两端对准中央亮纹与第一级亮纹的中心。小角近似下间距约为 '+round(spacing)+' mm。')
 part(ruling(k,ticks,paper,.96),'屏边毫米刻度','从中央亮纹向上下两侧各量 6 mm。相邻短刻度相差 0.25 mm，长刻度相隔 1 mm。')
 const goal=[screen-.033,step?spacing*scale:0,0]
 const tracer=[]
 for(const q of [-1,1]){
  const src=[slit,q*pitch,0]
  const ray=k.rod(src,goal,.016,k.basic(color,.94))
  const cursor=marker(k,src,color,.032)
  part([ray,cursor],q>0?'上缝到屏的光路':'下缝到屏的光路',
   (q>0?'从上缝':'从下缝')+'到'+(step?'第一级亮纹，路程比另一条光路'+(q>0?'短':'长')+'一个波长。':'中央亮纹，两条光路的长度相同。')+'亮点只标出路径。')
  tracer.push(t=>cursor.position.set(...along(src,goal,t)))
 }
 k.label('d = '+d+' mm',[slit,.648,.756],jade)
 k.label(step?'Δx ≈ '+round(spacing)+' mm':'中央亮纹',goal,orange)
 k.label(nm+' nm',[-2.476,.629,0],jade)
 k.tick(t=>tracer.forEach(f=>f(t)))
}

function doppler(k,[frequency,speed],step){
 const {c,high,low,front,back}=calc.doppler(frequency,speed)
 k.view([.258,.054,-.17,.012][step],[.19,.043,.097,.034][step],1.036)
 // Emission instants are one source period apart. Each wave expands about
 // the fixed location where it was emitted, even when the source moves.
 const scale=.456,period=1/frequency,dt=5*period,u=speed*scale,R=1.858
 const sourceX=time=>u*(time-dt/2)
 const source=part(k.group(),'发声器','声源每秒发出 '+frequency+' 个波峰。移动声源只改变相邻波峰的发出位置，声源本身的频率保持不变。')
 const tone=enamel(k,orange,.26,.25)
 k.grounded=true
 const deck=-1.914,track=-.266
 const bench=part(measuringDeck(k,6.279,1.135,deck),'声源导轨','两端的接收器固定在台上。沿导轨观察声源的位置，把声源运动与波峰向外传播区分开。')
 k.rod([-2.182,.136,track],[2.182,.136,track],.043,silver,bench)
 for(const side of [-1,1]){
  k.soft([.179,.212,.242],steel,[side*2.2715,.1075,track],bench,.024)
  k.rod([side*2.361,.136,track],[side*2.397,.136,track],.056,ink,bench)
 }
 batchRigidParts(k,bench)
 // The twin bands bear on the cylindrical shell and on matching
 // saddles. The eight grille bars end at the facing sides of the bands.
 turned(k,[[0,-.146],[.065,-.14],[.119,-.11],[.119,.11],[.095,.13],[0,.13]],tone,O,source,'x',48)
 const cage=[]
 for(const x of [-.095,.095])cage.push(turned(k,[[.119,-.015],[.15,-.015],[.15,.015],[.119,.015]],ink,[x,0,0],source,'x',48))
 const ribs=seq(7,(_,i)=>[0,.134*cos(i*PI/4),.134*sin(i*PI/4)])
 cage.push(fixedCopies(source,new T.CylinderGeometry(.009,.009,.16,12).rotateZ(-PI/2),k.mat(steel),ribs))
 part(cage,'发声器护笼','两道环箍夹住护条，连同发声器一起向右移动。波峰离开声源之后，圆心留在发声时的位置。')
 const mouth=k.cyl(.061,.079,.087,steel,[.1735,0,0],source)
 mouth.rotation.z=-PI/2
 part([mouth,k.rod([.217,0,0],[.232,0,0],.045,ink,source)],'发声器端盖','端盖朝向前方接收器。图中把发声器看成点声源，用外壳中心标记发声的位置。')
 bind(k,source,1,next(speed,0,136,34))
 if(speed)part(k.arrow([0,.24,0],[.27+speed/204,.24,0],orange,.024,source),'声源速度箭头','声源向右匀速运动，速度为 '+speed+' m/s。箭头只指示声源速度，声音仍向四周传播。')
 const halo=part(k.group(),'球面波峰截线','每个圆都以发出波峰时声源所在的位置为中心。波峰以 340 m/s 向外传播，圆心留在原处。')
 const waves=[]
 const crest=new T.TorusGeometry(1,.012,6,104)
 for(let j=-7;j<=5;j++){
  const origin=sourceX(j*period),front=k.mesh(crest,k.basic(jade,.85),[origin,0,0],halo)
  waves.push({node:front,emitted:j*period})
 }
 bind(k,halo,0,next(frequency,300,600,100))
 part(k.rod([-2.786,0,0],[2.786,0,0],.008,k.basic(steel,.61)),'前后观测轴','这条轴穿过两个静止的接收器和声源。沿轴比较声源前后相邻两个波峰的间隔。')
 const grille=new T.CylinderGeometry(.016,.016,.168,12).rotateZ(-PI/2)
 const grilleInk=k.mat(ink),bars=seq(4,(_,i)=>[0,(i-2)*.064,.134])
 // The upright ends meet the receiver body, collar and foot. Both
 // circular end faces of each shaft are permanently inside its assembly.
 const foot=deck+.0015
 const stem=new T.CylinderGeometry(.041,.041,.716-.2205,12)
 const pedestal=new T.CylinderGeometry(.068,.075,-.782-foot-.116,32)
 for(const d of [-1,1]){
  const mic=k.group([d*2.626,0,0])
  if(d>0)part(mic,'前方接收器',speed?'声源向它靠近，波峰抵达的间隔缩短。用声速除以前方波长，得到约 '+round(high)+' Hz。':'声源静止时，前方波峰按发出的时间间隔抵达，接收频率等于声源频率。')
  else part(mic,'后方接收器',speed?'声源离它越来越远，波峰抵达的间隔变长。后方听到的频率约为 '+round(low)+' Hz。':'声源静止时，两侧的波峰间距相等，后方接收器和前方接收器读数相同。')
  k.soft([.278,.441,.236],steel,O,mic)
  fixedCopies(mic,grille,grilleInk,bars)
  part([k.mesh(stem,silver,[0,-(.2205+.716)/2,0],mic),
   k.mesh(pedestal,ink,[0,(foot+.116-.782)/2,0],mic),
   k.cyl(.084,.084,.066,orange,[0,-.749,0],mic),
   k.cyl(.199,.254,.116,steel,[0,foot+.058,0],mic)],
   '接收器支架','两根支架固定在导轨两端，接收器与声源中心等高。比较读数时，两个接收器都相对空气静止。')
  k.rod([0,0,-.118],[0,0,-.16],.077,ink,mic)
  k.rod([0,0,-.16],[0,0,-.182],.054,silver,mic)
  const length=(d===1?front:back)*scale
  const marks=k.group([d*.282,-.769,.094])
  if(d>0)part(marks,'前方波长尺','一个周期内，波峰前进 cT，声源前进 uT。前方相邻波峰间距为 (c − u)T，约 '+round(front)+' m。')
  else part(marks,'后方波长尺','一个周期内，后方波峰向左传播 cT，声源向右位移 uT。后方波长为 (c + u)T，约 '+round(back)+' m。')
  k.rod(O,[d*length,0,0],.018,d===1?red:jade,marks)
  for(const j of [0,d*length])k.rod([j,-.088,0],[j,.088,0],.019,steel,marks)
  bind(k,marks,0,next(frequency,300,600,100))
  part([k.cyl(.047,.054,.012,ink,[0,.2265,0],mic),
   k.mesh(new T.SphereGeometry(.047,24,8,0,tau,0,PI/2),enamel(k,d>0?red:jade,.31),[0,.2325,0],mic)],
   '接收器指示灯','用顶部灯的颜色区分两侧读数。右侧红灯对应前方接收器，左侧青灯对应后方接收器。')
  bind(k,mic,0,next(frequency,300,600,100))
  k.label((d>0?'前方 ':'后方 ')+fmt(d>0?high:low)+' Hz',[0,.26,0],d>0?red:jade,mic)
 }
 const cart=part(k.group([0,0,0],source),'声源滑车','滑车沿直线带动发声器。点选滑车改变速率，观察相同时间内声音发出的位置怎样变化。')
 const sleeve=turnedGeometry([[.046,-.217],[.08,-.217],[.08,.217],[.046,.217]],24).rotateZ(-PI/2)
 const pos=sleeve.attributes.position
 for(let i=0;i<pos.count;i++)pos.setY(i,min(.074,pos.getY(i)))
 sleeve.computeVertexNormals()
 k.mesh(sleeve,ink,[0,deck+.133,track],cart)
 k.soft([.49,.13,.618],orange,[0,deck+.272,-.12],cart,.024)
 const seat=seq(6,(_,j)=>new T.Vector2(.15*sin((j-3)*tau/48),-.15*cos((j-3)*tau/48)))
 seat.push(new T.Vector2(.058,-.171),new T.Vector2(-.058,-.171))
 const saddle=new T.ExtrudeGeometry(new T.Shape(seat),{depth:.03,bevelEnabled:false}).translate(0,0,-.015).rotateY(PI/2)
 part([k.rod([0,deck+.337,-.144],[0,-.261,-.144],.035,steel,cart),
  k.cyl(.069,.057,.039,ink,[0,-.2415,-.144],cart),
  k.box([.224,.051,.3],steel,[0,-.1965,-.075],cart),
  ...[-.095,.095].map(x=>k.mesh(saddle,silver,[x,0,0],cart))],
  '发声器托架','托架的两个弧形凹槽分别托住一道环箍。滑车移动时，发声器始终沿着两个接收器的中心连线运动。')
 k.label('声源 '+frequency+' Hz',[0,-.14,0],orange,source)
 k.tick(f=>{
  const time=f*dt
  source.position.x=sourceX(time)
  for(const {node,emitted} of waves){
   const r=scale*c*(time-emitted)
   node.visible=r>.055&&r<R
   node.scale.setScalar(node.visible?r:0)
   node.material.opacity=node.visible?.93*min(1,(R-r)/.26):0
  }
 })
}

function gaswork(k,[pressure,change],step){
 k.grounded=true
 const {work,end}=calc.gaswork(pressure,change),x=-1.711,y=-1.387,h=.731
 k.view([.33,-.14,.038,.012][step],[.246,.176,.104,.043][step],1.076)
 part(plinth(k,6.025,2.04,y-.085),'气缸底座','底座固定气缸，缸底的位置保持不变，方便对照活塞上升的距离。')
 const seat=k.cyl(.969,.98,.0835,steel,[x,y-.04175,0])
 // The barrel, piston lip and scale rings share the same polygonal section.
 const cylinder=[seat],bore=.854,sides=64,barrel=2.72
 const shell=k.mesh(new T.CylinderGeometry(bore,bore,barrel,sides,1,true),k.mat('#74c6be',.143,.29,.18),[x,y+barrel/2,0])
 bind(k,shell,0,next(pressure,80,160,20))
 cylinder.push(shell,turned(k,[[bore,0],[.97,0],[.97,.061],[.966,.073],[bore,.073]],steel,[x,y+barrel,0]))
 const nut=new T.CylinderGeometry(.046,.053,.034,6),stud=k.mat(silver)
 for(const q of [-1,1]){
  const side=x+q*.918
  cylinder.push(k.rod([side,y,0],[side,y+barrel,0],.036,steel))
  cylinder.push(k.mesh(nut,stud,[side,y+barrel+.09,0]))
 }
 part(cylinder,'等截面气缸','缸筒各处的横截面积相等，活塞每升高相同的距离，气体就增加相同的体积。')
 const ticks=[]
 for(let i=0;i<=14;i++)ticks.push([[x+.918,y+i*h/4,.037],[x+.918+(i%4?.087:.186),y+i*h/4,.037]])
 const volumeMarks=[ruling(k,ticks,steel,.866)]
 const piston=part(k.group(),'活塞与密封环','活塞把气体封在下方。气体向上推动活塞，力和位移同向，气体对外做正功。')
 k.cyl(.821,.821,.13,k.mat(silver,1,.52,.31),[0,.065,0],piston)
 // Seat the lip flush with the piston face, covering the entire gas column.
 const gasRadius=bore-.002,lip=bore-.001
 turned(k,[[.821,0],[gasRadius,0],[lip,.009],[lip,.043],[.846,.052],[.821,.052]],orange,O,piston)
 k.cyl(.183,.207,.034,steel,[0,.147,0],piston)
 // Both ends of this shaft are covered by the wider, co-moving plates.
 k.mesh(new T.CylinderGeometry(.117,.133,.304,64,1,true),ink,[0,.316,0],piston)
 k.cyl(.375,.423,.096,steel,[0,.516,0],piston)
 k.cyl(.075,.091,.021,silver,[0,.5745,0],piston)
 fixedCopies(piston,nut,k.mat(steel),Array.from({length:6},(_,i)=>[.67*cos(i*tau/6),.147,.67*sin(i*tau/6)]))
 bind(k,piston,1,next(change,.5,2.5,.5))
 const gas=k.cyl(gasRadius,gasRadius,1,k.mat('#00d0ad',.38,.21,.3),[x,y,0])
 part(gas,'缸内气体','气体从 1 L 膨胀到 '+end+' L。看气柱的上沿，读出活塞下方气体当前占据的体积。')
 bind(k,gas,1,next(change,.5,2.5,.5))
 // A five-position pressure dial is connected to the fixed lower chamber.
 const dial=k.group([-2.655,.967,.947])
 // Start normal to a flat of the barrel, at its apothem. The entire lip
 // of the inlet then meets the glass, even along its outer edges.
 const a=7*PI/sides,port=r=>[x-r*cos(a),y+.328,r*sin(a)]
 const pipe=k.tube([port(bore*cos(PI/sides)),port(.97),port(1.064),[-2.809,y+.328,.488],
  [-2.698,y+.328,.9],[-2.655,y+.468,.947],[-2.655,.403,.947],[-2.655,.476,.947]],.034,steel)
 part([pipe,dial],'压强表与导管','导管连通缸内气体。等压膨胀时指针停在 '+pressure+' kPa，与右图水平线的纵坐标一致。')
 k.cyl(.409,.409,.127,ink,O,dial).rotation.x=PI/2
 k.cyl(.058,.069,.085,silver,[0,-.4485,0],dial)
 k.cyl(.296,.331,.044,steel,[0,0,-.0855],dial).rotation.x=-PI/2
 k.cyl(.099,.108,.026,silver,[0,0,-.1205],dial).rotation.x=-PI/2
 rim(k,.412,.036,silver,[0,0,.063],dial)
 const point=(p,r)=>[r*cos((220-(p-80)*3.25)*PI/180),r*sin((220-(p-80)*3.25)*PI/180),.078]
 const marks=[]
 for(let p=80;p<=160;p+=4)marks.push([point(p,p%20?.313:.268),point(p,.365)])
 ruling(k,marks,paper,.97,dial)
 k.rod([0,0,.078],point(pressure,.314),.016,enamel(k,orange),dial)
 const unitSphere=new T.SphereGeometry(1,32,22)
 k.mesh(unitSphere,orange,[0,0,.09],dial).scale.setScalar(.046)
 bind(k,dial,0,next(pressure,80,160,20))
 const ringMaterial=k.basic(steel,.7),mark=new T.TorusGeometry(bore+.009,.009,10,sides).rotateX(-PI/2)
 for(let i=1;i<=3;i++)volumeMarks.push(k.mesh(mark,ringMaterial,[x,y+i*h,0]))
 part(volumeMarks,'气缸体积刻度','从缸底起，每一小格代表 0.25 L。三个水平环依次标出 1 L、2 L、3 L。')
 const chart=board(k,1.442,.06,3.12,2.967,-.285,'压强体积图板','图板记录膨胀过程。点选图板切换压强，对照左边的表针与右边的矩形高度。')
 for(const cx of [.224,2.659]){
  k.soft([.43,.047,.433],steel,[cx-1.442,-1.507,0],chart,.015)
  k.mesh(nut,silver,[cx-1.442,-1.4665,.143],chart)
  k.mesh(nut,silver,[cx-1.442,-1.4665,-.143],chart)
 }
 bind(k,chart,0,next(pressure,80,160,20))
 const xy=(V,p,z=-.206)=>[.11+.715*V,-1.176+.0142*p,z]
 const grid=[]
 for(let i=1;i<=7;i++)grid.push([xy(i/2,0),xy(i/2,170)])
 for(let p=20;p<=160;p+=20)grid.push([xy(0,p),xy(3.65,p)])
 part([ruling(k,grid,silver,.29),k.arrow(xy(0,0),xy(0,178),silver,.018),k.arrow(xy(0,0),xy(3.888,0),silver,.018)],
  '坐标轴与网格','横轴每格代表体积 0.5 L，纵轴每格代表压强 20 kPa。一个完整小格的面积对应 10 J。')
 const area=k.box([1,.0142*pressure,.027],k.basic(jade,.56),xy(1,pressure/2,-.171))
 part(area,'累积功的面积','矩形宽度表示已经增加的体积，高度表示恒定压强。膨胀结束时，对外做功为 '+pressure+' × '+change+' = '+work+' J。')
 bind(k,area,1,next(change,.5,2.5,.5))
 const path=k.rod(xy(1,pressure,-.13),xy(end,pressure,-.13),.021,orange)
 part(k.rod(xy(1,0,-.13),xy(1,pressure,-.13),.011,orange),'初始体积线','竖线在 1 L 处标出积分下限。计算功时，只取从这里开始增加的体积。')
 const endpoint=marker(k,xy(end,pressure,-.1),orange,.083,k.root,unitSphere)
 part(endpoint,'膨胀终点','左右拖动终点改变终态体积，上下拖动改变压强。比较两种操作怎样改变矩形面积。')
 k.dragXY(endpoint,(x,y)=>({0:(y+1.176)/.0142,1:(x-.11)/.715-1}))
 const cursor=marker(k,xy(1,pressure),paper,.062,k.root,unitSphere)
 part([path,cursor],'等压过程线','亮点向右移动时体积逐渐增加，纵坐标保持不变。它与左侧活塞的位置一一对应。')
 k.label('p = '+pressure+' kPa',xy(0,pressure),jade)
 k.label('V₂ = '+end+' L',xy(end,0),orange)
 k.label(step===3?'W = '+work+' J':'ΔV = '+change+' L',xy(1+change/2,pressure/2),jade)
 // The cylinder and chart use separate fastener finishes so that no batch
 // crosses the two inspection groups. The moving piston has its own nuts.
 batchRigidParts(k,k.root)
 k.tick(t=>{
  const V=1+t*change,height=h*V
  piston.position.set(x,y+height,0)
  gas.scale.y=height;gas.position.y=y+height/2
  area.scale.x=.715*t*change;area.position.x=xy(1+t*change/2,0)[0]
  area.visible=t>1e-5
  cursor.position.set(...xy(V,pressure,.049))
 })
}

// A travelling transverse electric field. Build the tube once, then update
// each section in the plane perpendicular to the optical axis.
function electricTrace(k,a,b,size,axis,col,name,note){
 const n=144,sides=9,r=.023
 const tube=new T.CylinderGeometry(r,r,b-a,sides,n,true)
 tube.rotateZ(-PI/2)
 const position=tube.attributes.position,normal=tube.attributes.normal
 position.setUsage(T.DynamicDrawUsage)
 normal.setUsage(T.DynamicDrawUsage)
 // All 145 cross sections use the same ten transverse offsets. Only
 // their displacement and the longitudinal part of the normal vary.
 const stride=sides+1,vertices=position.array,normals=normal.array
 const section=Array.from({length:stride},(_,j)=>{
  const y=normal.getY(j),z=normal.getZ(j)
  return {dy:position.getY(j),dz:position.getZ(j),y,z,dot:axis[1]*y+axis[2]*z,len2:y*y+z*z}
 })
 for(let i=0;i<=n;i++)for(let j=0;j<stride;j++)position.setX(i*stride+j,b-i*(b-a)/n)
 const mesh=k.mesh(tube,enamel(k,col,.28))
 mesh.frustumCulled=false
 const pulse=marker(k,O,col,.04)
 part([mesh,pulse],name,note)
 const wave=(x,t)=>size*sin(tau*(x/1.21-t*2))
 k.tick(t=>{
  const u=a+(b-a)*t,A=wave(u,t)
  pulse.position.set(u,A*axis[1],A*axis[2])
  for(let i=0;i<=n;i++){
   const x=b-i*(b-a)/n
   const phase=tau*(x/1.21-t*2),E=size*sin(phase),gradient=size*tau/1.21*cos(phase)
   const y0=E*axis[1],z0=E*axis[2]
   for(let j=0,p=i*stride*3;j<stride;j++,p+=3){
    const row=section[j],q=-gradient*row.dot,inv=1/sqrt(q*q+row.len2)
    vertices[p+1]=row.dy+y0
    vertices[p+2]=row.dz+z0
    normals[p]=q*inv
    normals[p+1]=row.y*inv
    normals[p+2]=row.z*inv
   }
  }
  position.needsUpdate=normal.needsUpdate=true
 })
 return mesh
}
function intensityArc(level){
 const radius=1.036,tube=.029,sides=7,sweep=tau*level/20
 const band=new T.TorusGeometry(radius,tube,sides,Math.max(10,Math.ceil(level*5)),sweep)
 if(level===20)return band
 // End the light at the measured angle. Separate cap normals give flat
 // ends without rounding the reading beyond its scale mark.
 const end=(turn,angle)=>new T.CircleGeometry(tube,sides)
  .rotateX(turn*PI/2).translate(radius,0,0).rotateZ(angle)
 const closed=mergeGeometries([band,end(1,0),end(-1,sweep)])
 band.setIndex(closed.index)
 for(const name of ['position','normal','uv'])band.setAttribute(name,closed.getAttribute(name))
 return band
}

function polarizer(k,[input,angle],step){
 k.grounded=true
 const {a,factor,output}=calc.polarizer(input,angle),size=.934*sqrt(input/20),axis=[0,cos(a),sin(a)]
 k.view([.558,-.727,.454,.348][step],[.237,.183,.193,.133][step],1.001)
 k.root.position.y=.194
 const deck=-1.712,postStart=deck+.3095
 const stand=opticalBed(k,6.796,deck,[-3.094,0,3.094],true)
 batchRigidParts(k,stand)
 const post=k.rod([0,postStart,0],[0,-1.313,0],.084,steel)
 part(k.rod([-3.13,0,0],[3.13,0,0],.014,steel),'光的传播轴','光沿这条直线从入射端传到出射端。电场在垂直于传播轴的平面内振动。')
 const disc=k.group(),angles=[],direction=[]
 part([disc,post],'偏振片镜架','外圈固定偏振片的位置。点选镜架切换透振轴方向，保持光沿同一条轴传播。')
 part(k.cyl(1.222,1.222,.071,k.mat('#56899a',.247,.49,.18),O,disc),'理想偏振片','把入射电场分解为沿透振轴和垂直透振轴的两个分量。理想偏振片只让沿轴的分量通过。').rotation.z=PI/2
 const metal=k.mat(steel,1,.574,.23)
 turned(k,[[1.222,-.116],[1.264,-.116],[1.283,-.097],[1.283,.097],[1.264,.116],[1.222,.116]],metal,O,disc,'x',96)
 rim(k,1.298,.015,ink,O,disc).rotation.y=PI/2
 const retainer=turnedGeometry([[1.194,-.026],[1.334,-.026],[1.334,.026],[1.194,.026]],96)
 fixedCopies(disc,retainer.rotateZ(-PI/2),k.mat(ink),[[-.142,0,0],[.142,0,0]])
 fixedCopies(disc,new T.TorusGeometry(1.209,.014,10,112).rotateY(PI/2),k.mat(silver),[[-.182,0,0],[.182,0,0]])
 if(angle){
  const bend=new T.CatmullRomCurve3(seq(48,t=>new T.Vector3(0,1.119*cos(t*a),1.119*sin(t*a))))
  angles.push(fixedCopies(disc,new T.TubeGeometry(bend,98,.023,10),k.mat(orange),[[-.183,0,0],[.183,0,0]]))
 }
 for(const d of [-1,1]){
  const arc=(t,r)=>[d*.183,r*cos(t),r*sin(t)]
  angles.push(k.rod(arc(0,1.039),arc(0,angle?1.194:1.096),.015,steel,disc))
  angles.push(k.rod(arc(a,angle?1.039:1.096),arc(a,1.194),.02,orange,disc))
 }
 const ticks=[]
 for(const d of [-1,1])for(let i=0;i<72;i++){
  const phi=i*tau/72,p=r=>[d*.171,r*cos(phi),r*sin(phi)]
  ticks.push([p(i%3?1.275:1.232),p(1.326)])
 }
 angles.push(ruling(k,ticks,paper,.96,disc))
 part(angles,'偏振角刻度','每小格 5°，长刻线相隔 15°。从入射电场的方向量到透振轴，当前夹角为 '+angle+'°。')
 const tint=enamel(k,jade),bead=new T.SphereGeometry(.037,16,10),tip=enamel(k,orange,.24,.15)
 for(const d of [-1,1]){
  const face=[d*.057,0,0]
  direction.push(k.rod(add(face,mul(axis,-1.222)),add(face,mul(axis,1.222)),.021,tint,disc))
  for(const sign of [-1,1]){
   const mark=k.group(add([d*.205,0,0],mul(axis,1.257*sign)),disc)
   k.mesh(bead,tip,O,mark)
   k.glow(O,orange,.148,mark)
   direction.push(mark)
  }
 }
 part(direction,'透振轴','两个端点确定同一条轴。沿它取入射电场的投影，振幅变为原来的 cos '+angle+'° 倍。')
 bind(k,disc,1,next(angle,0,90,15))
 const incoming=electricTrace(k,-2.997,-.12,size,[0,1,0],orange,'入射电场','入射光是线偏振光，电场沿竖直方向振动。光强与电场振幅的平方成正比。')
 bind(k,incoming,0,next(input,4,20,4))
 if(factor>0)electricTrace(k,.12,2.997,size*factor,axis,jade,'透射电场','电场沿透振轴振动。振幅乘以 cos θ，光强就乘以 cos² θ，夹角增大到 90° 时透射光消失。')
 const housing=turnedGeometry([[.996,-.093],[1.12,-.093],[1.135,-.078],[1.135,.078],[1.12,.093],[.996,.093]],96)
 const windowMaterial=k.mat('#315057',.53,.29,.3)
 for(const d of [-1,1]){
  const p=[3.094*d,0,0],sensor=k.group(p)
  if(d<0)part(sensor,'入射光强表','外圈的弧长表示入射光强，满圈为 20 W/m²。中间的线段标出电场方向和振幅范围。')
  else part(sensor,'透射光强表',factor?'与入射表使用同一量程。当前透射光强约为 '+round(output)+' W/m²，可对比两表的弧长。':'透振轴与入射电场垂直，投影为零。此时输出为零，表上没有亮弧。')
  k.cyl(.996,.996,.102,windowMaterial,O,sensor).rotation.z=PI/2
  k.mesh(housing,ink,O,sensor).rotation.z=-PI/2
  rim(k,1.146,.011,silver,O,sensor).rotation.y=PI/2
  const level=d===-1?input:output
  const marks=[],glow=enamel(k,d===-1?orange:jade)
  const arc=level>.0001?intensityArc(level):null
  for(const side of [-1,1]){
   for(let j=0;j<20;j++){
    const point=r=>[side*.096,r*cos(tau*j/20),r*sin(tau*j/20)]
    marks.push([point(1.074),point(j%5?1.101:1.116)])
   }
   if(arc)k.mesh(arc,glow,[side*.122,0,0],sensor).rotation.set(0,PI/2,PI/2)
  }
  ruling(k,marks,paper,.99,sensor)
  k.rod([0,postStart,0],[0,-1.157,0],.064,steel,sensor)
  bind(k,sensor,0,next(input,4,20,4))
  const A=d===-1?size:size*factor
  if(A>0){
   const v=d===-1?[0,1,0]:axis
   k.rod(add([.081*d,0,0],mul(v,-A)),add([.081*d,0,0],mul(v,A)),.03,k.basic(d===-1?orange:jade),sensor)
  }
 }
 k.label('入射 '+input+' W/m²',[-2.87,.914,0],orange)
 k.label('透振轴 '+angle+'°',mul(axis,1.243),jade)
 k.label('输出 '+fmt(output)+' W/m²',[2.963,.862,0],jade)
}

function grating(k,[nm,m],step){
 k.grounded=true
 const {angle,theta}=calc.grating(nm,m),center=[-.998,0,0]
 const col=nm<450?'#9664fe':nm<500?'#378aff':nm<550?'#00ecc4':nm<600?'#87ff51':'#ff9a1e'
 k.view([.304,-.211,.117,.022][step],[.218,.226,.15,.037][step],1.046)
 const panel=board(k,0,0,6.463,4.281,-.237,'衍射测角板','板面固定了入射方向和量角刻度。点选板面切换波长，比较同一级亮斑离零级有多远。')
 bind(k,panel,0,next(nm,400,600,50))
 const from=(a,r=2.146,z=.065)=>add(center,[r*cos(a),r*sin(a),z])
 const graduations=[]
 for(let j=-65;j<=65;j++){
  const a=j*PI/180
  graduations.push([from(a,2.03,-.171),from(a,j%5?2.08:2.166,-.171)])
 }
 const scale=k.mesh(new T.RingGeometry(1.985,2.18,100,1,-65*PI/180,130*PI/180),k.mat(steel),[-.998,0,-.173])
 const scaleParts=[scale,ruling(k,graduations,paper,.9),k.tube(seq(80,t=>from((t-.5)*130*PI/180,2.008,-.163)),.009,silver)]
 for(const a of [-62,-30,0,30,62]){
  scaleParts.push(k.rod(from(a*PI/180,2.126,-.242),from(a*PI/180,2.126,-.173),.04,steel))
  scaleParts.push(k.rod(from(a*PI/180,2.126,-.39),from(a*PI/180,2.126,-.412),.052,silver))
 }
 part(scaleParts,
  '衍射角刻度','从零级方向向上下两侧量角。短刻度每隔 1° 一条，长刻度相隔 5°，两侧量程各为 65°。')
 const source=part(k.group([-2.443,0,.065]),'单色光源','光源一次发出一种波长的光。点选它切换波长，光栅的缝间距保持不变。')
 const inner=.216,outer=.229,half=.027
 const barrel=k.cyl(inner,inner,.799,steel,O,source)
 barrel.rotation.z=PI/2
 // Match both sides of the bands to the barrel facets. The saddle follows
 // eight rear facets in the (-z,y) plane and tapers back to the panel.
 const segments=barrel.geometry.parameters.radialSegments
 const band=turnedGeometry([[inner,-half],[outer,-half],[outer,half],[inner,half]],segments)
 for(const x of [-.372,-.194,.34])k.mesh(band,x<0?ink:orange,[x,0,0],source).rotation.z=-PI/2
 const seat=new T.Shape(seq(8,t=>{
  const a=(t-.5)*8*tau/segments
  return new T.Vector2(outer*cos(a),outer*sin(a))
 }))
 seat.lineTo(.307,.077)
 seat.lineTo(.307,-.077)
 seat.closePath()
 const saddle=new T.ExtrudeGeometry(seat,{depth:2*half,bevelEnabled:false}).translate(0,0,-half).rotateY(PI/2)
 for(const x of [-.372,.34]){
  k.mesh(saddle,ink,[x,0,0],source)
  k.rod([x,0,-.455],[x,0,-.473],.066,silver,source)
 }
 k.rod([.3995,0,0],[.414,0,0],.102,ink,source)
 k.rod([.414,0,0],[.428,0,0],.061,k.basic(col),source)
 bind(k,source,0,next(nm,400,600,50))
 part(k.rod([-2.015,0,.065],from(0,0),.043,k.basic(col)),'垂直入射光','光垂直照到光栅上，相邻狭缝处的入射光同相。入射光的延长线给出零级方向。')
 const gate=part(k.group(center),'等间距光栅','相邻缝的中心间距为 2000 nm。各缝发出的光在同一方向叠加，光程差为整波长时形成主极大。')
 // The optical path lies in front of the ruled plate, so the central
 // graduation no longer covers the starting point of the two markers.
 k.box([.111,1.523,.036],k.mat('#a7e9ed',.42),[0,0,-.165],gate)
 fixedCopies(gate,new T.CylinderGeometry(.027,.027,.14,16).rotateX(PI/2),k.mat(silver),
  seq(12,(_,i)=>[0,(i-6)*.122,-.077]))
 for(const y of [-.84,.84]){
  k.soft([.191,.157,.472],orange,[0,y,-.006],gate,.026)
  k.rod([0,y,.23],[0,y,.251],.042,steel,gate)
  k.rod([0,y,-.39],[0,y,-.423],.058,silver,gate)
 }
 bind(k,gate,1,next(m,1,3))
 const movers=[],dots=new Map()
 const spot=(pos,color,r)=>{
  if(!dots.has(r))dots.set(r,new T.SphereGeometry(r,18,12))
  const group=k.group(pos)
  k.mesh(dots.get(r),enamel(k,color,.24,.15),O,group)
  k.glow(O,color,r*4,group)
  return group
 }
 for(let j=-3;j<=3;j++){
  const a=calc.grating(nm,j).theta,chosen=abs(j)===m
  const ray=k.rod(from(a,0),from(a,2.017),chosen?.027:.015,k.basic(col,chosen?1:.473))
  const node=spot(from(a,2.022),chosen?orange:col,chosen?.075:.052)
  if(!j)part([ray,node],'零级亮斑','沿原入射方向，相邻缝的光程差为零。调整波长时，中央亮斑的位置保持不变。')
  else part([ray,node],'第 '+abs(j)+' 级亮斑','两侧的同级亮斑关于零级方向对称。这一级相邻缝的光程差大小为 '+abs(j)+' × '+nm+' nm。')
  if(j){bind(k,ray,1,abs(j));bind(k,node,1,abs(j))}
  if(chosen){
   const pulse=spot(O,paper,.053)
   part(pulse,'选级方向指示点','两个亮点从光栅中心出发，分别指向正、负 '+m+' 级的亮斑，方便比较两侧的偏转角。')
   movers.push(t=>pulse.position.set(...from(a,t*1.976)))
  }
 }
 part(k.tube(seq(41,t=>from(theta*t,.769)),.014,orange),'选定级次的偏角','圆弧从零级量到正 '+m+' 级。由 sin θ = '+m+' × '+nm+'/2000 得到 θ 约为 '+round(angle)+'°。')
 const locator=from(theta,2.217)
 k.label('第 '+m+' 级 · '+fmt(angle)+'°',locator,orange)
 k.label('零级',from(0,2.038),jade)
 k.label(nm+' nm',[-2.323,.25,0],orange)
 k.tick(t=>movers.forEach(f=>f(t)))
}

export const bridgeworksModels={binomial,normalcurve,dihedral,lineplane,flux,emf,transformer,twoslit,doppler,gaswork,polarizer,grating}

