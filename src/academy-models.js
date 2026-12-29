import * as T from 'three'
import {academyCalc as calc} from './academy.js'
import {round,equal} from './courses.js'
import {studyGeometry} from './college-models.js'
import {studyPart} from './study-part.js'
import {texture} from './primitives.js'

const {ruling,enamel,sheet}=studyGeometry
const {sin,cos,PI,atan2,max,min,abs,hypot,sqrt}=Math,turn=2*PI
const orange='#ff7819',jade='#00bda2',coral='#ff3456',metal='#44515b',stone='#b8c2c1',ink='#212b31',brass='#cb7921'
const O=[0,0,0]
const times=(v,t)=>v.map(x=>x*t),add=(a,b)=>a.map((x,i)=>x+b[i])
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const next=(x,a,b,step=1)=>x+step>b?a:x+step
const fmt=n=>(equal(n)==='≈'?'≈ ':'')+round(n)
const point=(r,t,y=0)=>[r*cos(t),y,-r*sin(t)]
const bind=(k,node,i,v)=>k.bind?.(node,i,v)

// Poses of a single opaque part in its own parent's coordinates.
// The parent still handles picking, motion and the assembly description.
function copies(source,offsets){
 const batch=new T.InstancedMesh(source.geometry,source.material,offsets.length)
 const transform=new T.Matrix4()
 source.updateMatrix()
 offsets.forEach(([x,y,z,tilt=0],i)=>{
  batch.setMatrixAt(i,transform.makeRotationX(tilt).setPosition(x,y,z).multiply(source.matrix))
 })
 source.parent.add(batch)
 source.removeFromParent()
 return batch
}

function tip(k,pos,color,r=.095,parent){
 const g=k.group(pos,parent)
 k.ball(r,enamel(k,color,.21,.23),O,g)
 k.ring(r*1.12,.009,k.basic(ink),O,g).rotation.x=0
 k.glow(O,color,3.8*r,g)
 return g
}
function faceplate(k,x,y,step,complex=false){
 const shell=k.mat(ink,1,.57,.4)
 const board=[k.soft([2*x+.18,2*y+.18,.102],shell,[0,0,-.102],undefined,.046)]
 const lines=[]
 for(let j=-Math.floor(x/step);j<=Math.floor(x/step);j++)lines.push([[j*step,-y,-.049],[j*step,y,-.049]])
 for(let j=-Math.floor(y/step);j<=Math.floor(y/step);j++)lines.push([[-x,j*step,-.049],[x,j*step,-.049]])
 const grid=studyPart(ruling(k,lines,stone,.35),'单位方格','每格边长表示一个坐标单位。从原点向两轴正负方向数格，就能读出端点坐标。')
 const inset=k.basic(orange)
 for(const d of [-1,1]){
  board.push(k.box([2*x+.085,.107,.034],metal,[0,d*y,-.168]))
  for(const e of [-1,1]){
   const pin=k.rod([x*d,y*e,-.191],[x*d,y*e,-.036],.036,stone)
   board.push(pin,k.rod([x*d-.12*d,y*e,-.046],[x*d-.36*d,y*e,-.046],.012,inset))
  }
 }
 const horizontal=k.arrow([-x+.05,0,0],[x-.04,0,0],stone,.013)
 const vertical=k.arrow([0,-y+.06,0],[0,y-.04,0],stone,.013)
 if(complex){
  studyPart(board,'复平面底板','两轴的交点表示复数零。从正面观察，逆时针旋转对应辐角增加。')
  studyPart(horizontal,'实轴','实轴上的点都满足虚部为零。把乘积的端点投到实轴上，读出它的实部。')
  studyPart(vertical,'虚轴','虚轴正向朝上。把端点投到虚轴上，读出的有符号坐标就是 i 的系数。')
  return grid
 }else{
  studyPart(board,'向量坐标板','把原向量、矩阵作用的结果和候选倍数向量放在同一坐标系内，比较它们的终点。')
  studyPart(horizontal,'第一分量轴','比较两个结果的横坐标。若 Av＝λv，由第一分量可得 λ＝2＋b。')
  studyPart(vertical,'第二分量轴','再比较纵坐标。只有 1＋2b＝λb 和第一分量等式同时成立，两个向量才相等。')
 }
}
function dock(k,w,d,y){
 const base=k.group([0,y,0])
 k.soft([w,.128,d],k.mat(ink,1,.48,.34),[0,-.069,0],base)
 for(const s of [-1,1])k.rod([-w/2+.08,0,s*(d/2-.052)],[w/2-.08,0,s*(d/2-.052)],.013,s<0?jade:orange,base)
 return base
}
function radialTicks(k,r,y,count,axis='y',parent=k.root){
 const ticks=[]
 for(let j=0;j<count;j++){
  const a=j*turn/count,p=d=>axis==='y'?point(d,a,y):[d*cos(a),d*sin(a),y]
  ticks.push([p(r),p(r+(j%5?.047:.12))])
 }
 return ruling(k,ticks,metal,.95,parent)
}

function spherecut(k,[R,d],step){
 const {r}=calc.spherecut(R,d),s=1.84/R,y=d*s,radius=r*s
 k.view([.46,.04,.41,.22][step],[.39,.17,.24,.89][step],step===3?.91:.99)
 k.root.position.y=-.17
 studyPart(k.mesh(new T.SphereGeometry(R*s,82,56),k.mat('#00b69b',.106,.32,.22)),'球面','球面上各点到球心的距离都等于 R。截面圆周上的点也满足这个条件。')
 const grid=[]
 for(let j=0;j<9;j++){
  const a=j*PI/9,x=R*s*cos(a),z=R*s*sin(a)
  let prev=[x,0,z]
  for(let i=1;i<=80;i++){
   const t=i*turn/80,c=cos(t),p=[x*c,R*s*sin(t),z*c]
   grid.push([prev,p])
   prev=p
  }
 }
 studyPart(ruling(k,grid,'#168777',.37),'球面经线','每条经线都经过两极。沿着它从赤道走向球顶，观察水平截面的半径怎样变化。')
 const latitude=k.basic('#198778',.67),circles=[]
 for(let i=-2;i<=2;i++){
  const a=i*PI/6
  // The highlighted circle takes the place of a coincident latitude.
  if(abs(y-R*s*sin(a))<1e-7)continue
  const geo=circles[abs(i)]??=new T.TorusGeometry(R*s*cos(a),.011,6,80)
  const ring=k.mesh(geo,latitude,[0,R*s*sin(a),0])
  ring.rotation.x=-PI/2
  if(i)studyPart(ring,'球面纬圈','各纬圈都与截平面平行。球心上下等距离的两个平面截出的圆大小相同。')
  else studyPart(ring,'赤道大圆','这个水平圆的圆心就是球心。把截平面移到这里，截面半径就等于球半径。')
  bind(k,ring,0,next(R,5,8))
 }
 // Match all 112 edges of the opening and the sampling of the orange rim.
 const cut=k.mesh(new T.CylinderGeometry(radius,radius,.018,112),k.mat(orange,.5,.19,.3),[0,y,0])
 studyPart(cut,'截面圆盘','平面截球体得到的圆盘面积为 πr²。点选圆盘可改变球心到截面的距离 d。')
 const rim=k.ring(radius,.032,enamel(k,orange),[0,y,0]);bind(k,cut,1,next(d,0,4))
 // The disk fills a circular opening. Avoid a second transparent face
 // through the middle of the disk, especially at the equator.
 const square=q=>[[-q,-q],[-q,q],[q,q],[q,-q]].map(v=>new T.Vector2(...v))
 const q=2.09,frame=new T.Shape(square(q)),opening=new T.Path()
 opening.absarc(0,0,radius,0,turn,false)
 frame.holes.push(opening)
 const pane=k.mesh(new T.ShapeGeometry(frame,56),k.basic('#e38632',.069),[0,y,0])
 pane.rotation.x=-PI/2
 studyPart(pane,'截平面','改变 d 时平面平行移动，球心保持不动。平面落在球体内的部分就是截面圆盘。')
 const border=new T.Shape(square(q+.018))
 border.holes.push(new T.Path(square(q).reverse()))
 const trim=k.mesh(new T.ExtrudeGeometry(border,{depth:.018,bevelEnabled:false}),brass,[0,y-.009,0])
 trim.rotation.x=-PI/2
 studyPart(trim,'截平面边框','方框只标出截平面的显示范围。它的边长固定，计算截面面积时只量圆盘。')
 const P=[0,y,0],end=[radius,y,0]
 bind(k,studyPart(tip(k,O,metal,.072),'球心','从球心向截平面作垂线，垂足就是截面圆心。d 为零时两心重合。'),0,next(R,5,8))
 if(d){
  studyPart(k.rod(O,P,.023,coral),'球心到截面的垂线段','从球心沿垂线到截面圆心的距离是 d。固定球半径时，d 越小，截面越大。')
  studyPart(k.rod(P,end,.032,enamel(k,orange)),'截面半径','截面圆心到圆周的距离是 r。固定 R，增大 d 时，r 随之减小。')
  studyPart(k.rod(O,end,.024,enamel(k,jade)),'球半径','球心连到截面圆周上的一点得到斜边 R，勾股定理给出 R²＝d²＋r²。')
  // Seat the two ends against the rods and clear both centre markers.
  const h=min(.15,y/2),w=.01
  const angle=new T.Shape([[.023,-h-w],[h+w,-h-w],[h+w,-.032],[h-w,-.032],
   [h-w,-h+w],[.023,-h+w]].map(v=>new T.Vector2(...v)))
  studyPart(k.mesh(new T.ExtrudeGeometry(angle,{depth:2*w,bevelEnabled:false}),ink,[0,y,-w]),
   '截面直角标记','球心到截面的垂线与截面半径成直角，所以能用勾股定理求出截面半径。')
  studyPart(tip(k,P,coral,.065),'截面圆心','球心在平面上的正投影到截面圆周上各点等距，因此它是截面圆心。')
  k.label('d = '+d+' cm',times(P,.55),coral)
 }else studyPart(k.rod(O,end,.033,enamel(k,orange)),'大圆半径','平面经过球心，截面半径 r 就等于球半径 R，此时截面面积最大。')
 k.label('R = '+R+' cm',times(end,.63),jade)
 k.label('r '+fmt(r)+' cm',[-radius,y,0],orange)
 const bead=tip(k,end,orange,.064)
 studyPart([rim,bead],'截面圆周','圆周是球面和截平面的交线，围成的圆盘就是截面。球心距面越大，圆周越短。')
 studyPart(bead.children.filter(o=>o.isMesh),'圆周动点','沿圆周走一圈，这个点到球心的距离始终为 R，到截面圆心的距离始终为 r。')
 k.tick(t=>{
  bead.position.set(...point(radius,turn*t,y))
  bead.rotation.y=turn*t
 })
}

// A single rear print shares world XY with the front. Only the heading
// turns over, so its lettering stays readable without reversing the data.
function rearDiagram(k,grid,z,title,draw){
 k.rearZ=z
 const group=k.group([0,0,z])
 group.userData.assembly=grid.userData.assembly
 const vertices=[],colors=[],paint=new T.Color()
 const triangle=(a,b,c,color,layer)=>{
  paint.set(color)
  for(const [x,y] of [a,b,c]){
   vertices.push(x,y,-layer*.001)
   colors.push(paint.r,paint.g,paint.b)
  }
 }
 function line(a,b,color='#3c5362',width=.012,layer=0,head=false){
  const x=b[0]-a[0],y=b[1]-a[1],length=hypot(x,y)
  if(length<1e-6)return
  const p=(u,v)=>[a[0]+(x*u-y*v)/length,a[1]+(y*u+x*v)/length]
  const end=head?length-min(.14,length*.24):length,h=width/2
  const l=p(0,-h),r=p(end,-h),s=p(end,h),t=p(0,h)
  triangle(l,r,s,color,layer);triangle(l,s,t,color,layer)
  if(head)triangle(p(end,-.063),b,p(end,.063),color,layer)
 }
 function dashed(a,b,color){
  const n=Math.ceil(hypot(a[0]-b[0],a[1]-b[1])/.15)
  const p=i=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]
  for(let j=0;j<n;j++)line(p(j),p(j+.55),color,.019,2)
 }
 function arc([x,y],r,a,b,color,width,layer=1){
  const pts=seq(Math.ceil((b-a)*r/.09),t=>[x+r*cos(a+t*(b-a)),y+r*sin(a+t*(b-a))])
  for(let i=1;i<pts.length;i++)line(pts[i-1],pts[i],color,width,layer)
 }
 function dot(p,color,r=.068,layer=4){
  const v=i=>[p[0]+r*cos(i*turn/20),p[1]+r*sin(i*turn/20)]
  for(let i=0;i<20;i++)triangle(p,v(i),v(i+1),color,layer)
 }
 draw({line,dashed,arc,dot})
 const ink=new T.BufferGeometry()
 ink.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 ink.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 k.mesh(ink,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,toneMapped:false}),O,group)
 if(typeof document!=='undefined'){
  const map=texture(384,80,c=>{
   c.fillStyle='#133f4b';c.fillRect(0,0,384,80)
   c.fillStyle='#85f0d7';c.fillRect(0,0,7,80)
   c.font='bold 44px sans-serif';c.textAlign='center';c.textBaseline='middle'
   c.fillStyle='#defcf7';c.fillText('背面 · '+title,196,42)
  })
  k.mesh(new T.PlaneGeometry(1.68,.35),new T.MeshBasicMaterial({map,toneMapped:false}),
   [2.11,1.755,-.005],group).rotation.y=PI
 }
 return k.mesh(new T.RingGeometry(.078,.104,32),new T.MeshBasicMaterial({color:'#ffbd80',side:T.BackSide,toneMapped:false}),[0,0,-.006],group)
}

function dotproduct(k,[b,t],step){
 const {projection,height,theta,dot}=calc.dotproduct(b,t)
 k.view([.16,.02,-.14,.02][step],[.11,.03,.14,.05][step],1.07)
 const s=.81,A=[3*s,-1.48,0],B=[projection*s,height*s-1.48,0],P=[0,-1.48,0],F=[projection*s,-1.48,0]
 const board=k.soft([6.63,3.86,.095],k.mat('#26323a',1,.28,.42),[0,.096,-.199])
 const grid=[]
 for(let i=-4;i<=4;i++)grid.push([[i*s,-1.65,-.15],[i*s,1.94,-.15]])
 for(let i=0;i<=4;i++)grid.push([[-3.24,i*s-1.48,-.15],[3.24,i*s-1.48,-.15]])
 const runners=[-1,1].map(d=>k.box([.082,3.72,.046],metal,[d*3.18,.096,-.2695]))
 studyPart(board,'单位方格板','从正面观察，两个向量共用同一个起点。向量 a 的方向规定了横坐标的正向。')
 studyPart(runners,'背面支条','两根支条贴在方格板背面，与投影方向垂直。转动模型可看清基线、向量和动点的前后位置。')
 const lattice=studyPart(ruling(k,grid,stone,.47),'投影方格线','每格边长代表一个单位。背面和正面各点对齐，从背面看，向量 a 的正向朝左。')
 studyPart(k.rod([-3.18,-1.48,-.126],[3.18,-1.48,-.126],.011,stone),'投影基线','沿向量 a 所在直线取向右为正。垂足落在起点左侧时，投影数为负。')
 studyPart(k.arrow(P,A,enamel(k,orange),.032),'向量 a','向量 a 的长度固定为 3。用这个长度乘 b 在 a 方向上的投影数，就得到数量积。')
 studyPart(k.arrow(P,B,enamel(k,jade),.032),'向量 b','两个向量共用起点。保持夹角不变，b 的长度加倍，数量积也变为原来的两倍。')
 const handle=tip(k,B,jade,.125)
 studyPart(handle,'向量 b 的终点','拖动终点改变 b 的长度和方向。把它移到两向量共同起点的正上方，观察投影数是否变为零。')
 k.dragXY?.(handle,(x,y)=>({0:hypot(x,y+1.48)/s,1:atan2(max(0,y+1.48),x)*180/PI}))
 const arc=seq(30,u=>[.51*cos(theta*u),.51*sin(theta*u)-1.48,-.086])
 studyPart(sheet(k,[[0,P[1],-.086],...arc],orange,.35),'向量夹角','夹角由锐角变成钝角时，cos θ 从正变负。恰好垂直时数量积为零。')
 studyPart(k.tube(arc,.012,k.basic('#ffbc5e')),'夹角弧线','弧线从向量 a 的方向转向向量 b。只改变 b 的长度，弧线张开的角度不变。')
 // Keep the drop line in front of both arrowheads but stop at the handle.
 const z=.104,drop=height*s-.13,dashes=Math.ceil(drop/.16)
 const path=Array.from({length:dashes},(_,j)=>[j,j+.58].map(u=>[F[0],F[1]+u*drop/(dashes-.42),z]))
 const dx=projection>0?-.116:.116
 const corner=[F[0]+dx,F[1]+.116,z]
 studyPart(ruling(k,[[[F[0]+dx,F[1],z],corner],[corner,[F[0],F[1]+.116,z]]],'#fff4dc',.94),
  '投影直角标记','虚线与基线始终成直角。拖动 b 的终点时，直角标记跟着垂足沿基线移动。')
 const guide=ruling(k,path,'#fff4dc',.94)
 if(projection)studyPart(k.arrow([0,-1.59,.046],[projection*s,-1.59,.046],enamel(k,coral,.51),.025),'投影向量','箭头与 a 同向时投影数为正，反向时为负。投影数等于 |b|cos θ。')
 const marker=tip(k,[F[0],F[1],.19],coral,.054)
 studyPart([guide,marker],'垂足定位线','从 b 的终点向基线作垂线。垂足相对于共同起点的横坐标就是所求的投影数。')
 studyPart(marker.children.filter(o=>o.isMesh),'投影动点','动点沿虚线落到基线，横坐标保持不变。夹角为直角时，落点与两个向量的起点重合。')
 k.label('a',A,orange);k.label('b · 拖动',B,jade)
 k.label(step>1?'数量积 '+fmt(dot):'投影数 '+fmt(projection),F,coral)
 const follower=rearDiagram(k,lattice,-.249,'向量投影',({line,dashed,arc,dot})=>{
  for(let i=-3;i<=3;i++)line([i*s,-1.68],[i*s,1.91])
  for(let i=1;i<=4;i++)line([-3.06,i*s+P[1]],[3.06,i*s+P[1]])
  line([-3.06,P[1]],[3.06,P[1]],stone,.018,1,true)
  arc(P,.51,0,theta,'#ffbf64',.024)
  dashed(F,B,'#ffe8c7')
  line(P,A,orange,.044,3,true);line(P,B,jade,.044,3,true)
  if(projection)line([0,-1.67],[F[0],-1.67],coral,.035,3,true)
  dot(B,'#65f4d1');dot(F,coral);dot(P,'#fff1da',.043,5)
 })
 k.tick(u=>{
  marker.position.y=F[1]+(1-u)*(B[1]-F[1])
  follower.position.set(F[0],marker.position.y,follower.position.z)
 })
}

function argand(k,[factor,degrees],step){
 const {x,y,arg,theta}=calc.argand(factor,degrees)
 k.view([.16,-.07,.08,0][step],[.16,.06,.13,.02][step],1.03)
 const lattice=faceplate(k,2.92,2.06,.666,true)
 const s=.666,A=[s,s,.04],B=[x*s,y*s,.19],mod=s*factor*sqrt(2)
 studyPart(k.arrow([0,0,A[2]],A,enamel(k,orange),.021),'原复数','复数 1＋i 对应点 (1, 1)。从原点连到它的线段长 √2，与实轴正向成 45° 角。')
 studyPart(k.arrow([0,0,B[2]],B,enamel(k,jade),.034),'乘积向量','箭头长为 k√2，方向角为 45°＋θ。角度达到 360° 时，减去一整圈就回到 0°。')
 for(const radius of new Set([s*sqrt(2),mod])){
  const ring=k.ring(radius,.009,k.basic('#e1ebe4',.49),[0,0,-.023])
  studyPart(ring,'等模圆','同一圆上各点的模相等。两圈分别对应 √2 和 k√2，当 k＝1 时两圈重合。')
  ring.rotation.x=0
 }
 // Draw the exact circular path between the product handle and moving point.
 const depth=.392,traceZ=.30,arc=t=>[mod*cos(PI/4+t*theta),mod*sin(PI/4+t*theta),depth]
 if(degrees){
  const sweep=k.mesh(new T.TorusGeometry(mod,.014,10,degrees/3,theta),k.basic(coral),[0,0,traceZ])
  sweep.rotation.z=PI/4
  studyPart(sweep,'辐角增量弧','从 45° 方向沿圆弧逆时针转过 θ，就得到乘积的方向。旋转过程中模保持不变。')
 }
 const cursor=tip(k,O,coral,.067)
 const end=tip(k,B,jade,.086)
 if(factor!==1)studyPart(k.rod([s,s,traceZ],[s*factor,s*factor,traceZ],.012,coral),
  '模长伸缩段','沿 45° 方向伸缩时，辐角不变。k 小于 1 时向原点靠近，k 大于 1 时远离原点。')
 studyPart(cursor,'变换轨迹点','先沿原方向把到原点的距离乘以 k，再绕原点旋转 θ。观察每一段改变了哪个量。')
 studyPart(end,'乘积端点','拖动端点选取乘积。它到原点的距离除以 √2 得到 k，方向相对原复数的转角给出 θ。')
 const readProduct=(x,y)=>{
  const a=(atan2(y,x)*180/PI-45+360)%360
  return {0:hypot(x,y)/(sqrt(2)*s),1:a>=337.5?0:a}
 }
 readProduct.planeZ=end.position.z
 k.dragXY?.(end,readProduct)
 k.label('1 + i',A,orange)
 k.label('方向 '+arg+'°',B,jade)
 const follower=rearDiagram(k,lattice,-.156,'复数乘法',({line,dashed,arc:trace,dot})=>{
  for(let i=-4;i<=4;i++)if(i)line([i*s,-1.95],[i*s,1.95])
  for(let i=-2;i<=2;i++)if(i)line([-2.86,i*s],[2.86,i*s])
  line([-2.86,0],[2.86,0],stone,.019,1,true)
  line([0,-1.94],[0,1.96],stone,.019,1,true)
  for(const r of new Set([s*sqrt(2),mod]))trace(O,r,0,turn,'#688395',.015)
  if(degrees)trace(O,mod,PI/4,PI/4+theta,coral,.028,2)
  if(factor!==1)line(A,arc(0),coral,.023,2)
  if(abs(x*y)>1e-6){
   dashed(B,[B[0],0],'#a8efdb')
   dashed(B,[0,B[1]],'#a8efdb')
  }
  line(O,A,orange,.048,2,true);line(O,B,jade,.033,3,true)
  dot(O,'#fff1da',.047);dot(A,orange,.073);dot(B,'#65f4d1',.055,5)
 })
 k.tick(t=>{
  const u=min(1,3*t)
  const sc=s*(1+(factor-1)*u)
  const pos=t<1/3?[sc,sc,depth]:arc((3*t-1)/2)
  cursor.position.set(...pos)
  follower.position.set(pos[0],pos[1],follower.position.z)
 })
}

function centripetal(k,[radius,v],step){
 const {acc,period}=calc.centripetal(radius,v),r=1.07+.25*radius
 k.view([.28,-.32,.07,.22][step],[.64,.96,1.08,.81][step],[1.03,.94,.91,.99][step])
 const section=[[r-.265,0],[r-.265,-.064],[r-.247,-.083],[r+.247,-.083],
  [r+.265,-.064],[r+.265,0],[r-.265,0]]
 const track=k.mesh(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),144),k.mat('#343e44',1,.32,.38))
 bind(k,track,0,next(radius,2,5))
 studyPart(track,'水平环形车道','点选车道路面改变轨道半径。保持速率不变，弯道越急，速度方向改变得越快。')
 studyPart([k.ring(r-.265,.016,k.basic(orange)),k.ring(r+.265,.017,metal)],'内外路缘','橙色圈和灰色圈标出车道的内外边界。求小车质心的向心加速度时，半径 r 要从圆心量到两圈之间的白色虚线。')
 studyPart(radialTicks(k,r+.31,0,100),'转角刻度','一周分成 100 等份，每小格对应 3.6°。小车转过相同角度，速度方向也转过相同角度。')
 const lanes=[]
 for(let i=0;i<72;i++)lanes.push([point(r,i*turn/72,.014),point(r,(i+.51)*turn/72,.014)])
 studyPart(ruling(k,lanes,'#efeee4',.92),'圆形轨迹线','小车质心沿车道中线绕行，一周的路程为 2πr。用它除以速率 v，得到周期。')
 const arm=k.group(),train=k.group([r,.151,0],arm)
 studyPart(k.rod([0,.039,0],[r,.039,0],.014,metal,arm),'轨道半径','连线指示小车相对圆心的径向位置。它随车转动，始终与瞬时速度垂直。')
 studyPart([k.cyl(.186,.242,.092,metal,O),k.cyl(.111,.132,.104,orange,[0,.042,0])],'轨道圆心','圆心位置固定。观察小车到它的距离和方向，能看出半径不变而方向一直在变。')
 studyPart(train,'匀速小车','点选小车改变速率。每步动画都展示一圈，比较运动快慢时要根据速率或周期读数。')
 k.soft([.264,.146,.59],enamel(k,orange),[0,.013,0],train)
 k.soft([.252,.118,.31],metal,[0,.104,0],train)
 const tire=new T.LatheGeometry([[.028,-.028],[.073,-.028],[.084,-.019],
  [.084,.019],[.073,.028],[.028,.028]].map(p=>new T.Vector2(...p)),32)
 // The two transverse axles terminate at the four steering pivots. A
 // spherical end fits a blind socket, leaving the hub free to yaw and roll.
 const endAngle=PI-Math.asin(.014/.018)
 const end=seq(12,t=>new T.Vector2(.018*sin(endAngle*(1-t)),.178+.018*cos(endAngle*(1-t))))
 const axle=new T.LatheGeometry([...end.slice().reverse().map(p=>new T.Vector2(p.x,-p.y)),...end],24)
 const hub=new T.LatheGeometry([[.021,-.032],[.026,-.032],[.028,-.028],
  [.028,.028],[.026,.032],[0,.032],...seq(8,t=>[.019*sin(t*PI/2),.019*cos(t*PI/2)]),
  [.021,-.032]].map(p=>new T.Vector2(...p)),32)
 const front=k.basic('#fff3ac'),rear=k.basic(coral),wheels=[],lights=[],axles=[]
 for(const z of [-.185,.185]){
  const shaft=k.mesh(axle,metal,[0,-.067,z],train)
  shaft.rotation.z=PI/2
  axles.push(shaft)
 }
 studyPart(axles,'前后车轴','俯视车底的两根横轴，它们始终平行于半径指示线。车轴随车转过多少度，垂直于它的速度箭头也转过多少度。')
 for(const d of [-1,1]){
  lights.push(k.rod([d*.095,.031,-.26],[d*.095,.031,-.316],.022,front,train))
  lights.push(k.box([.051,.026,.025],rear,[d*.086,.032,.294],train))
  for(const z of [-.185,.185]){
   const x=d*.178,knuckle=k.group([x,-.067,z],train),wheel=k.group(O,knuckle)
   // Each spindle points at the same turn centre. Outer wheels travel farther.
   knuckle.rotation.y=-atan2(z,r+x)
   k.mesh(tire,ink,O,wheel).rotation.z=PI/2
   k.mesh(hub,stone,O,wheel).rotation.z=-d*PI/2
   k.box([.005,.013,.036],brass,[d*.0345,0,.006],wheel)
   wheels.push([wheel,hypot(r+x,z)])
  }
 }
 studyPart(lights,'前后车灯','浅黄色灯在车头，红灯在车尾。沿车尾指向车头的方向观察，行驶半圈后车头朝向反转，瞬时速度也反向，速率仍为 v。')
 studyPart(wheels.map(([wheel])=>wheel),'车轮与轮毂','跟踪轮毂上的铜色短线。车身转过相同角度时，外轮走过的弧更长。四轮大小相同，滚动时外轮比内轮多转一些。')
 bind(k,train,1,next(v,2,6))
 const V=[0,.222,-.273*v],C=[-.27*sqrt(acc),.222,0]
 studyPart(k.arrow([0,.222,0],V,enamel(k,jade,.21),.038,train),'瞬时速度','箭头沿轨迹切线指向前进方向。转过半圈后，速度大小相同，方向正好相反。')
 if(step>0)studyPart(k.arrow([0,.222,0],C,enamel(k,coral,.23),.038,train),'向心加速度','箭头始终指向圆心，长度只示意大小变化。用 a＝v²/r 计算，半径一定时速率加倍会让加速度变为四倍。')
 k.label(v+' m/s',V,jade,train)
 k.label(step===3?'周期 ≈ '+round(period)+' s':'r = '+radius+' m',O,orange)
 if(step>0)k.label('a '+fmt(acc)+' m/s²',C,coral,train)
 k.tick(t=>{
  arm.rotation.y=turn*t
  for(const [wheel,rho] of wheels)wheel.rotation.x=-turn*t*rho/.084
 })
}

// The track y=Hx²/81 has a nonzero initial slope. Parameterizing x by
// -9 cos(s) removes the zero-speed endpoint singularities in the time integral.
export function coasterTrack(H){
 const N=384,clock=[0],g=9.8
 for(let j=1;j<=N;j++){
  const u=(j-.5)*PI/N
  clock.push(clock[j-1]+PI/N*hypot(9,2*H*cos(u))/sqrt(2*g*H))
 }
 const duration=clock[N]
 return {duration,position:t=>{
  const time=t*duration
  let lo=0,hi=N
  while(hi-lo>1){const mid=(hi+lo)>>1;if(clock[mid]>time)hi=mid;else lo=mid}
  const s=(lo+(time-clock[lo])/(clock[hi]-clock[lo]))*PI/N
  const x=-9*cos(s)
  return [x,H*x*x/81]
 }}
}
// A circular running surface swept along the exact parabola. The extra
// track at each end supports the leading axle while the datum stays at ±9 m.
function coasterRail(A,end,radius){
 const curve=new T.Curve()
 curve.getPointAt=(t,v=new T.Vector3())=>{
  const x=end*(2*t-1)
  return v.set(x,A*x*x,0)
 }
 curve.getTangentAt=(t,v=new T.Vector3())=>v.set(1,2*A*end*(2*t-1),0).normalize()
 return new T.TubeGeometry(curve,180,radius,12,false)
}

function coasterAxles(k,wagon,A,railRadius){
 const radius=.075,offset=radius+railRadius,halfGauge=.214
 const steel=k.mat(stone,1,.6,.29)
 // The wheel and axle can be inspected separately. Close the bore and
 // leave its polygonal flats just clear of the shaft's outer vertices.
 const segments=32,hub=.037,hole=(hub+.00005)/cos(PI/segments)
 const halfWidth=.033,seat=halfGauge+halfWidth
 const wheel=new T.LatheGeometry([[hole,-halfWidth],[.066,-halfWidth],[radius,-.024],
  [radius,.024],[.066,halfWidth],[hole,halfWidth],[hole,-halfWidth]]
  .map(p=>new T.Vector2(...p)),segments)
 // Match the shading at the two copies of the profile's closing edge.
 const normals=wheel.attributes.normal,stride=wheel.parameters.points.length
 for(let i=0;i<normals.count;i+=stride){
  const ref=i+stride-2
  normals.setXYZ(i,normals.getX(ref),-normals.getY(ref),normals.getZ(ref))
  normals.copyAt(i+stride-1,normals,i)
 }
 // The two shoulders meet the outer wheel faces, keeping the tread centred
 // over each rail without extending the axle or moving its end markers.
 const axle=new T.LatheGeometry([[-.254,0],[-.254,.031],[-seat,.043],[-seat,hub],[-.18,hub],
  [-.18,.017],[.18,.017],[.18,hub],[seat,hub],[seat,.043],[.254,.031],[.254,0]]
  .map(([z,r])=>new T.Vector2(r,z)),20)
 const saddle=new T.Shape()
 saddle.moveTo(-.035,.047)
 saddle.lineTo(-.035,0)
 saddle.absarc(0,0,.035,PI,turn,false)
 saddle.lineTo(.035,.047)
 saddle.closePath()
 const bore=new T.Path()
 bore.absarc(0,0,.018,0,turn,true)
 saddle.holes.push(bore)
 const housing=new T.ExtrudeGeometry(saddle,{depth:.264,bevelEnabled:false,curveSegments:10})
 const seats=[],tires=[]
 const axles=[-.173,.173].map(x=>{
  const truck=k.group([x,0,0],wagon),roller=k.group(O,truck)
  seats.push(k.mesh(housing,metal,[0,0,-.132],truck))
  k.mesh(axle,steel,O,roller).rotation.x=PI/2
  for(const d of [-1,1]){
   const tire=k.mesh(wheel,ink,[0,0,d*halfGauge],roller)
   tire.rotation.x=PI/2
   tires.push(tire)
   k.box([.038,.011,.005],brass,[.009,0,d*.256],roller)
  }
  return {x,truck,roller}
 })
 studyPart(seats,'车轴座','从车底看，前后两处轴座把车轴托在圆孔里。经过谷底时，轴座随车身转向，车轴仍能在孔内转动。')
 studyPart(axles.map(({roller})=>roller),'车轴','看轴端的铜色短线随车轮转动。越接近谷底，车速越大，短线也转得越快。计算速率时忽略轮轴的转动动能。')
 studyPart(tires,'车轮','四个车轮分别沿两条钢轨滚动。沿坡下滑时车轮转得越来越快，爬坡时逐渐放慢，到另一端时随车一起停下。')
 return (X,angle)=>{
  const c=cos(angle),s=sin(angle)
  for(const {x,truck,roller} of axles){
   // Project the normal-offset curve onto the chassis. Hold the wheelbase
   // fixed and allow the two bearing blocks to follow the curvature.
   let u=X+x*c+offset*s
   for(let i=0;i<3;i++){
    const m=2*A*u,w=hypot(1,m)
    const gap=(u-X)*(c+A*(u+X)*s)+offset*(s-m*c)/w-x
    u-=gap/((c+m*s)*(1-2*A*offset/w**3))
   }
   const m=2*A*u,w=hypot(1,m)
   truck.position.y=(u-X)*(A*(u+X)*c-s)+offset*(c+m*s)/w
   const arc=(u*w+Math.asinh(m)/(2*A))/2
   roller.rotation.z=(offset*Math.atan(m)-arc)/radius-angle
  }
 }
}

function coaster(k,[H,h],step){
 k.grounded=true
 const {speed,drop,checkX}=calc.coaster(H,h),s=.316,y0=-1.26
 const track=coasterTrack(H),point=(x,y,z=0)=>[x*s,y0+y*s,z]
 const path=(u,z=0)=>{const x=18*u-9;return point(x,H*x*x/81,z)}
 k.view([.21,-.32,.08,.02][step],[.25,.34,.18,.13][step],1.08)
 studyPart(dock(k,6.2,1.3,y0-.27),'轨道底座','底座托住整段轨道。计算重力势能时以底座上方的轨道最低点为零高度。')
 const A=H/(81*s),end=9*s+.151,railRadius=.043
 const tube=coasterRail(A,end,railRadius),cap=new T.CircleGeometry(railRadius,12)
 for(const d of [-1,1]){
  const rail=k.mesh(tube,enamel(k,d===1?jade:metal,.16),[0,y0,.214*d])
  for(const sign of [-1,1]){
   const face=k.mesh(cap,stone,[sign*end,A*end*end,0],rail)
   face.rotation.set(0,sign*PI/2,Math.atan(2*A*sign*end),'ZYX')
  }
  studyPart(rail,'抛物线轨道','两端与谷底的高差都是 H。忽略阻力，小车从一端静止滑下，恰能升到另一端的同一高度。')
  bind(k,rail,0,next(H,5,8))
 }
 const lattice=[],posts=[]
 const ties=new T.InstancedMesh(new T.CylinderGeometry(.021,.021,.54,12),k.mat(metal),25)
 const tie=new T.Matrix4().makeRotationX(PI/2)
 k.root.add(ties)
 const seat=x=>.058*hypot(1,2*A*x)
 for(let j=0;j<=24;j++){
  const t=j/24,par=path(t)
  const top=[par[0],par[1]-seat(par[0]),0]
  ties.setMatrixAt(j,tie.setPosition(...top))
  if(!(j%3)){
   posts.push(k.rod([par[0],y0-.28,0],top,.042,metal))
   if(j<24)lattice.push([top,[path(t+3/24)[0],y0-.28,0]])
  }
 }
 studyPart(ties,'轨道支架','横梁跨接两条钢轨，保持轨距。顺着横梁看，钢轨先降低再升高。小车到达最低处时，重力势能最小，速率最大。')
 studyPart([ruling(k,lattice,metal),...posts],'立柱与斜撑','立柱托住横梁，斜撑帮助固定支架。比较谷底两侧同高立柱上方的位置，理想小车从起点下降的高度相同，经过时速率相等。')
 const gate=k.group(point(checkX,h))
 studyPart(gate,'检查门','门脚标出检查点高度 h。点选门架改变 h，移到谷底时小车在这里的速率最大。')
 const height=.85,feet=[]
 for(const d of [-1,1]){
  k.rod([0,0,.405*d],[0,height,.405*d],.024,orange,gate)
  feet.push(k.rod([0,0,.237*d],[0,0,.429*d],.023,orange,gate))
 }
 studyPart(feet,'检查门脚','门脚与两条钢轨相接，标出从谷底量起的高度 h。固定起点高度 H，门脚移得越低，落差 H−h 越大，过门速率越大。')
 k.rod([0,height,-.405],[0,height,.405],.031,orange,gate)
 bind(k,gate,1,next(h,0,4))
 const wagon=k.group()
 studyPart(wagon,'滑行小车','观察轮轴随轨道改变方向。计算时把小车视为从静止释放的质点，忽略阻力和车轮的转动动能。下滑时减少的重力势能全部转化为动能。')
 k.soft([.55,.192,.326],enamel(k,coral),[0,.256,0],wagon)
 k.soft([.39,.076,.31],ink,[0,.385,0],wagon)
 const roll=coasterAxles(k,wagon,A,railRadius)
 bind(k,wagon,0,next(H,5,8))
 const guide=[]
 for(let j=0;j<17;j++){
  const t=j/17
  guide.push([[checkX*s,y0+h*s+t*drop*s,0],[checkX*s,y0+h*s+(t+.027)*drop*s,0]])
 }
 studyPart(ruling(k,guide,orange),'竖直落差线','虚线从检查点伸到出发点所在的高度。把竖直落差 H−h 乘以 mg，就得到重力所做的功。')
 k.label('起点 '+H+' m',path(0),coral)
 k.label(step===3?'速率 '+fmt(speed)+' m/s':'检查点 '+h+' m',[0,height,0],orange,gate)
 k.label('谷底 0 m',path(.5),jade)
 k.tick(t=>{
  const [x,y]=track.position(t)
  wagon.position.set(...point(x,y))
  wagon.rotation.z=Math.atan(2*H*x/81)
  roll(x*s,wagon.rotation.z)
 })
}

function standing(k,[L,n],step){
 k.grounded=true
 const {shape,frequency,wavelength,nodes}=calc.standing(L,n),w=3.7+.75*L
 k.view([.15,.04,-.25,.08][step],[.22,.11,.23,.08][step],1.08)
 k.root.position.y=.24
 studyPart(dock(k,w+.66,1.07,-1.47),'弦架底座','底座支承两端的弦架。弦长 L 取两个固定点之间的水平距离，不含底座伸出的部分。')
 const x=u=>w*(u-.5)
 const spindle=enamel(k,orange),bolt=new T.CylinderGeometry(.045,.045,.026,6)
 // The saddle follows the bottom 20 facets of the barrel. A flat on
 // the inboard side gives the string fitting a full circular seat.
 const radius=.104,flat=radius*cos(PI/8),axis=.194
 const barrel=new T.CylinderGeometry(radius,radius,.436,64).rotateX(PI/2)
 const skin=barrel.attributes.position
 for(let i=0;i<skin.count;i++)if(skin.getX(i)<-flat)skin.setX(i,-flat)
 barrel.computeVertexNormals()
 const saddle=new T.Shape()
 saddle.moveTo(-.064,-.148)
 for(let j=-10;j<=10;j++)saddle.lineTo(radius*sin(j*turn/64),-radius*cos(j*turn/64))
 saddle.lineTo(.064,-.148)
 saddle.closePath()
 const cradle=new T.ExtrudeGeometry(saddle,{depth:.336,bevelEnabled:false}).translate(0,0,-.168)
 for(const s of [-1,1]){
  const peg=k.group([w*s/2,0,0])
  const offset=axis*s
  k.soft([.286,.082,.64],ink,[.148*s,-1.434,0],peg,.018)
  k.soft([.18,1.245,.39],metal,[offset,-.7705,0],peg,.025)
  k.mesh(barrel,spindle,[offset,0,0],peg).rotation.y=s<0?PI:0
  k.rod([s*.045,0,0],[s*(axis-flat),0,0],.032,stone,peg)
  k.mesh(cradle,metal,[offset,0,0],peg)
  for(const d of [-1,1]){
   k.mesh(bolt,stone,[offset,0,.231*d],peg).rotation.x=PI/2
   k.mesh(bolt,stone,[offset,-1.38,.257*d],peg)
  }
  if(s<0)studyPart(peg,'弦长调节端','左端是位移始终为零的波节。点选这里改变弦长，保持 n 不变，弦越长，波长越长。')
  else studyPart(peg,'谐波选择端','右端同样固定。点选这里切换谐波序号 n，观察两端之间能容纳几个半波长。')
  bind(k,peg,s===1?1:0,s===1?next(n,1,5):next(L,1,3,.5))
 }
 const envelope=[],trace=(u,a)=>[x(u),a*shape(L*u),0]
 for(const q of [-1,1])for(let i=0;i<128;i++)envelope.push([trace(i/128,q),trace((i+.59)/128,q)])
 studyPart(ruling(k,envelope,'#738985',.95),'振动极限曲线','两条虚线记录相隔半个周期的两种极限形状。在同一位置，两条虚线的竖直间距等于振幅的两倍。')
 studyPart(k.rod([x(0),0,0],[x(1),0,0],.011,k.basic(metal,.5)),'平衡位置线','沿垂直于这条直线的方向量出弦的位移。弦经过平衡位置时，波腹处的质点运动最快。')
 // Every node and antinode lies on a sampled ring, including harmonic five.
 const segments=Math.ceil(192/(2*n))*2*n
 const string=new T.CylinderGeometry(.034,.034,w,10,segments,true);string.rotateZ(-PI/2)
 const pos=string.attributes.position,original=pos.array.slice(),normal=string.attributes.normal,rest=normal.array.slice()
 const sections=seq(segments,u=>[x(1-u),shape(L*(1-u)),PI*n/w*cos(PI*n*(1-u))])
 string.boundingSphere=new T.Sphere(new T.Vector3(),hypot(w/2,1)+.034)
 const cable=k.mesh(string,enamel(k,jade,.25));cable.frustumCulled=false
 studyPart(cable,'驻波弦','均匀弦上只激发一种振动模式。行波波速取 60 m/s，用波速除以波长得到振动频率。')
 bind(k,cable,1,next(n,1,5))
 for(let i=0;i<=n;i++)studyPart(tip(k,[x(i/n),0,0],coral,.067),'波节','这些位置始终不动，相邻两点相距半个波长。第 n 次谐波连同两端共有 n＋1 个波节。')
 const points=Array.from({length:n},(_,j)=>tip(k,trace((j+.5)/n,1),orange,.056))
 studyPart(points,'波腹','每两个相邻波节的中点都是振幅最大的位置。观察相邻两个波腹，它们的振动方向总是相反。')
 k.label('波节 '+nodes+' 个',[x(0),0,0],coral)
 k.label(step===3?'f '+fmt(frequency)+' Hz':'λ '+fmt(wavelength)+' m',[0,1,0],jade)
 k.tick(t=>{
  const a=cos(2*turn*t)
  // Turn each cross-section into the plane normal to the local tangent.
  // A vertical shear alone would pinch the string near steep nodes.
  for(let i=0;i<sections.length;i++){
   const [cx,y,gradient]=sections[i],slope=a*gradient,c=1/hypot(1,slope)
   for(let j=i*11;j<(i+1)*11;j++){
    const dy=original[3*j+1]*c,ny=rest[3*j+1]*c
    pos.setXYZ(j,cx-slope*dy,a*y+dy,original[3*j+2])
    normal.setXYZ(j,-slope*ny,ny,rest[3*j+2])
   }
  }
  pos.needsUpdate=normal.needsUpdate=true
  points.forEach((bead,j)=>bead.position.set(...trace((j+.5)/n,a)))
 })
}


// One complete pedestrian ramp. The centre stripe is the measured curve.
// Railings and support posts remain at fixed world positions throughout.
function helix(k,[R,H],step){
 k.grounded=true
 const {length,plan,point:coords}=calc.helix(R,H),s=min(2.46/(R+.72),2.7/(H+.85))
 const at=(t,extra=0,above=0)=>{
  const [x,y,z]=coords(turn*t)
  return [s*x*(R+extra)/R,s*(z+above-H/2),-s*y*(R+extra)/R]
 }
 k.view([.67,-.91,.54,.28][step],[.56,.24,.34,.64][step],step===3?.905:.94)
 k.root.position.y=.42
 const lane=0.54,baseY=-H*s/2-.35
 const deck=new T.BufferGeometry(),vertices=[],faces=[],N=180
 // Separate normals on the underside and edges of the sloping slab.
 const section=[[-lane,0],[lane,0],[lane,-.055],[-lane,-.055]]
 for(let j=0;j<4;j++){
  const start=vertices.length/3
  for(let i=0;i<=N;i++){
   for(const [edge,dy] of [section[j],section[(j+1)%4]]){
    const [x,y,z]=at(i/N,edge)
    vertices.push(x,y+dy,z)
   }
   const n=start+2*i
   if(i<N)faces.push(n,n+1,n+3,n,n+3,n+2)
  }
 }
 deck.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 deck.setIndex(faces)
 deck.computeVertexNormals()
 const ramp=k.mesh(deck,k.mat('#bcc7be',1,.45,.37))
 studyPart(ramp,'螺旋坡面','步道沿圆周均匀升高。内外两边的绕行半径不同，题目指定沿坡面正中的路线测量。')
 bind(k,ramp,0,next(R,3,5))
 const foundation=k.cyl((R+.82)*s,(R+.82)*s,.132,k.mat('#293335',1,.47,.31),[0,baseY-.089,0])
 bind(k,foundation,0,next(R,3,5))
 studyPart([foundation,k.ring((R+.71)*s,.013,orange,[0,baseY-.02,0])],'水平投影底板','底板承接步道的水平投影。它的外沿超出步道，测量时应认准中心线投影所在的圆。')
 studyPart(k.ring(s*R,.015,jade,[0,baseY-.016,0]),'中心线投影圆','将中心线竖直投到底板上得到半径 R 的圆。走完一圈，水平方向累计行程为 2πR。')
 // The rails and beam at a given radius have the same tangent field.
 // Reuse their frames, normal buffers and topology within this model.
 const sweeps=new Map()
 const sweep=(e,dy,radius,material)=>{
  const curve=new T.Curve()
  curve.getPointAt=(t,v=new T.Vector3())=>v.set(...at(t,e,dy/s))
  curve.getTangentAt=(t,v=new T.Vector3())=>v.set(-(R+e)*sin(turn*t),H/turn,-(R+e)*cos(turn*t)).normalize()
  const beam=sweeps.get(e)
  if(beam)curve.computeFrenetFrames=()=>beam
  const tube=new T.TubeGeometry(curve,N,radius,10)
  tube.deleteAttribute('uv') // Solid paint and bare metal have no textures.
  if(beam){
   delete curve.computeFrenetFrames
   tube.setAttribute('normal',beam.attributes.normal)
   tube.setIndex(beam.index)
  }else sweeps.set(e,tube)
  return k.mesh(tube,material)
 }
 studyPart(sweep(0,.021,.021,coral),'步道中心线','把中心线所在的圆柱侧面展开，螺旋线变成直线段。用 2πR 和 H 作直角边，斜边长就是一圈弧长。')
 const rails=[],supports=[],steel=k.mat(metal),beamY=-.076
 const columns=new T.InstancedMesh(new T.CylinderGeometry(.04,.04,1,16),steel,24)
 const ties=new T.InstancedMesh(new T.CylinderGeometry(.012,.012,.61*s,10),steel,78)
 k.root.add(columns,ties)
 supports.push(columns)
 let post=0,tie=0
 for(const side of [-1,1]){
  const e=side*lane
  supports.push(sweep(e,beamY,.04,steel))
  const finish=enamel(k,side<0?jade:orange,.21)
  const rail=sweep(e,.61*s,.026,finish)
  bind(k,rail,1,next(H,2,5))
  rails.push(rail,sweep(e,.28*s,.011,steel))
  for(let i=0;i<=36;i++)ties.setMatrixAt(tie++,new T.Matrix4().makeTranslation(...at(i/36,e,.305)))
  for(let i=0;i<12;i++){
   const [x,y,z]=at(i/12,e),bottom=baseY-.026,top=y+beamY
   columns.setMatrixAt(post++,new T.Matrix4().makeScale(1,top-bottom,1).setPosition(x,(bottom+top)/2,z))
  }
  for(const t of [0,1]){
   const [x,y]=at(t,e,.305)
   ties.setMatrixAt(tie++,new T.Matrix4().makeTranslation(x,y,t?-.348:.348))
  }
  for(const h of [.28,.61]){
   const ends=[0,1].map(t=>{
    const [x,y]=at(t,e,h)
    return [x,y,t?-.174:.174,t?PI:0]
   })
   const bar=k.rod([0,0,-.174],[0,0,.174],h===.61?.026:.011,h===.61?finish:steel)
   rails.push(copies(bar,ends))
  }
 }
 // Carry the upper landing from inside the well to clear the lower path.
 const landingDepth=.088,seat=H*s/2-landingDepth
 const pier=(R-lane)*s-.148,top=seat-.033
 supports.push(k.rod([pier,baseY-.026,-.245],[pier,top,-.245],.04,steel),
  k.rod([pier,top,-.245],[(R+.48)*s,top,-.245],.033,steel),
  k.rod([pier,top-.238,-.245],[(R+.3)*s,top,-.245],.023,steel))
 supports.push(copies(k.rod([0,baseY-.026,.263],[0,seat-H*s,.263],.035,steel),
  [-1,1].map(d=>[(R+d*.33)*s,0,0])))
 studyPart(supports,'步道梁柱','立柱绕轴等角度排列。沿同一侧依次比较柱高，每转过相同角度，步道升高相同的距离。')
 studyPart([...rails,ties],'内外护栏','两边扶手绕一周都升高 H，外侧的水平绕行距离更长。点选上方扶手可改变高差。')
 for(const t of [0,1]){
  const P=at(t),z=t?-.19:.19
  // A square joint meets the entire end of the slab. Extend the sides
  // past the rail centre lines so the last uprights have a full seat.
  const landing=k.box([2*(lane*s+.02),landingDepth,.38],metal,[P[0],P[1]-landingDepth/2,z])
  studyPart([landing,k.rod([P[0]-.53*s,P[1],2*z],[P[0]+.53*s,P[1],2*z],.011,orange)],'起终点平台','两层平台与螺旋段相接的位置上下对齐。计算一周弧长时，只量两个接点之间的螺旋段。')
 }
 const x=(R+.92)*s
 const rise=[k.rod([x,-s*H/2,0],[x,s*H/2,0],.016,coral),
  copies(k.rod([x-.087,0,0],[x+.087,0,0],.015,metal),[[0,-s*H/2,0],[0,s*H/2,0]])]
 studyPart(rise,'一圈高差标尺','上下横线分别对齐终点和起点。高差 H 垂直于投影所在的水平面，走半圈就升高 H/2。')
 studyPart(k.rod([0,baseY-.016,0],[R*s,baseY-.016,0],.015,jade),'投影半径','从圆心量到中心线的投影得到 R。转过一弧度时，中心线在水平面上的投影走过 R 米。')
 const marker=tip(k,O,coral,.083)
 marker.rotation.x=-PI/2
 studyPart(marker,'沿线行进点','动点沿中心线从下层走向上层。转过 θ 弧度时，相对起点升高 Hθ/(2π)。')
 bind(k,marker,1,next(H,2,5))
 k.label('升高 '+H+' m',[x,0,0],coral)
 k.label('R = '+R+' m',[.47*R*s,baseY,0],jade)
 k.label(step===3?'弧长 ≈ '+round(length)+' m':'投影周长 ≈ '+round(plan)+' m',at(.56),orange)
 const lift=.021+(.021+.083)*hypot(1,H/(turn*R))
 k.tick(t=>marker.position.set(...at(t,0,lift/s)))
}

function tangentplane(k,[a,b],step){
 const {z,height,plane}=calc.tangentplane(a,b)
 const pos=(x,y,h)=>[1.35*x,.89*h-.94,-1.35*y]
 const S=(x,y)=>pos(x,y,height(x,y)),P=(x,y)=>pos(x,y,plane(x,y))
 k.view([.37,-.39,.47,.13][step],[.34,.3,.55,.14][step],step===2?.97:1.05)
 // A multiple of twelve places every selectable contact and every quarter
 // gridline on the surface mesh. Give edge vertices exact analytic normals.
 const N=60,geo=new T.PlaneGeometry(3,3,N,N),v=geo.attributes.position,colors=[]
 const base=new T.Color('#00787b'),up=new T.Color('#04e0ce')
 for(let j=0;j<v.count;j++){
  const x=v.getX(j),y=v.getY(j)
  v.setXYZ(j,...S(x,y))
  const len=hypot(.89*x,1.35,.89*y)
  geo.attributes.normal.setXYZ(j,-.89*x/len,1.35/len,.89*y/len)
  colors.push(...base.clone().lerp(up,height(x,y)/2.25).toArray())
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const mat=k.mat('#ffffff',.53,.23,.26);mat.vertexColors=true;mat.forceSinglePass=true
 const bowl=k.mesh(geo,mat);bind(k,bowl,0,next(a,-1,1,.5))
 studyPart(bowl,'旋转抛物面','曲面高度为 (x²＋y²)/2，原点最低。图中竖直方向经过压缩，求高度要代入坐标计算。')
 const grid=[]
 for(let j=-6;j<=6;j++)for(let i=0;i<N;i++){
  const u=-1.5+3*i/N
  grid.push([S(u,j/4),S(u+3/N,j/4)],[S(j/4,u),S(j/4,u+3/N)])
 }
 studyPart(ruling(k,grid,'#156e6a',.5),'曲面坐标网','沿一族网线走时 x 不变，沿另一族走时 y 不变。分别观察高度怎样随另一个坐标变化。')
 const w=.767,origin=S(a,b)
 const corners=[P(a-w,b-w),P(a+w,b-w),P(a+w,b+w),P(a-w,b+w)]
 const patch=sheet(k,corners,orange,.41)
 bind(k,patch,1,next(b,-1,1,.5))
 const planeParts=[]
 for(let i=0;i<4;i++)planeParts.push(k.rod(corners[i],corners[(i+1)%4],.016,brass))
 studyPart(patch,'局部切平面','框内显示切平面的一部分。从切点出发，平面高度的变化量 aΔx＋bΔy 给出曲面高度变化的一阶近似。')
 studyPart(planeParts,'切平面边框','边框标出画面截取的范围。平面可以向四周延伸，离切点越远，近似误差就越大。')
 const x1=P(a+w,b),y1=P(a,b+w)
 studyPart(k.rod(P(a-w,b),x1,.023,coral),'沿 x 方向的切线','固定 y＝b，曲面截线在切点的斜率为 a。沿这条切线移动 Δx，高度就改变 aΔx。')
 studyPart(k.rod(P(a,b-w),y1,.023,metal),'沿 y 方向的切线','固定 x＝a，曲面截线在切点的斜率为 b。它与另一条相交的切线共同确定切平面。')
 const contact=tip(k,origin,coral,.093)
 studyPart(contact,'切点','将 (a, b) 代入函数得到切点高度。这里曲面和切平面有相同的函数值和两个一阶偏导数。')
 bind(k,contact,1,next(b,-1,1,.5))
 k.label('z = '+z,origin,coral)
 k.label('x 向斜率 '+a,x1,orange);k.label('y 向斜率 '+b,y1,metal)
 // The small vertical comparator is shared by surface and tangent plane.
 const high=tip(k,O,jade,.057),low=tip(k,O,orange,.041)
 // A collar outlines the planar sample even when both points coincide.
 const collar=k.mesh(new T.TorusGeometry(.124,.009,6,48),enamel(k,orange),O,low)
 collar.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(-.89*a,1.35,.89*b).normalize())
 studyPart(high,'曲面取样点','在探针当前的水平位置 (x, y) 读取曲面高度，作为检验线性近似的真值。')
 studyPart(low,'平面取样点','用相同的 (x, y) 代入切平面方程得到近似高度。越靠近切点，两枚取样点越接近。')
 const guide=k.group()
 studyPart(guide,'竖直测量探针','探针沿曲面移动，比较同一水平位置的两个高度。读数表示竖直高度差，通常不同于点到平面的最短距离。')
 // The rule seats on one full flat of the octagonal stem. Keep its foot
 // above the moving collar even at the steepest selectable tangent.
 const stem=new T.CylinderGeometry(.026,.026,.414,8).rotateY(PI/8)
 k.mesh(stem,metal,[0,.264,0],guide)
 const grip=k.cyl(.066,.066,.127,brass,[0,.5345,0],guide)
 const cap=k.cyl(.041,.041,.061,stone,[0,.6285,0],guide)
 studyPart([grip,cap],'探针握柄','握柄和探针保持竖直，跟随曲面取样点一起升降。它的倾角不随切平面的斜率变化。')
 const face=.026*cos(PI/8)
 const rule=k.box([.098,.324,.018],stone,[-face-.049,.304,0],guide)
 const ticks=[]
 for(let j=0;j<=6;j++)for(const z of [-.0092,.0092])ticks.push([[-.031,.16+j*.048,z],[-(j%2?.073:.115),.16+j*.048,z]])
 studyPart([rule,ruling(k,ticks,ink,.91,guide)],'探针刻度尺','短刻线帮助比较探针升降的幅度。读取近似误差时，比较同一位置的两个取样点，查看高度差标注。')
 bind(k,guide,1,next(b,-1,1,.5))
 const contour=[]
 for(let j=1;j<=3;j++)for(let i=0;i<112;i++){
  const point=t=>S(.426*j*cos(t),.426*j*sin(t))
  contour.push([point(i*turn/112),point((i+1)*turn/112)])
 }
 studyPart(ruling(k,contour,'#00645e',.79),'圆形等高线','高度固定时 x²＋y² 为常数，等高线呈圆形。半径加倍，对应的高度增为原来的四倍。')
 const value=k.label('高度差 0',O,coral,guide)

 const gap=studyGeometry.segment(k,.014,coral,undefined,line=>studyPart(line,'近似误差线','线段表示曲面比切平面高出的量 (Δx²＋Δy²)/2。到切点的水平距离减半，误差就缩至四分之一。'))
 k.tick(t=>{
  const d=.62*cos(t*turn),x=a+(a>0?-1:1)*abs(d),y=b+(b>0?-1:1)*abs(d)
  high.position.set(...S(x,y));low.position.set(...P(x,y));gap(S(x,y),P(x,y))
  guide.position.copy(high.position)
  value.text='高度差 '+fmt(height(x,y)-plane(x,y))
 })
}

function doubleint(k,[a,b],step){
 const {volume}=calc.doubleint(a,b),s=min(4.33/a,3.46/b,1.37)
 const v=3.14/(a+b),p=(x,y,z=x+y)=>[(x-a/2)*s,z*v-1.43,-(y-b/2)*s]
 k.view([.64,.14,.58,-.32][step],[.84,.26,.36,.39][step],[.79,1,.96,.91][step])
 k.root.position.y=.31
 k.grounded=true
 const slab=k.soft([s*a+.15,.097,s*b+.15],k.mat(ink,1,.46,.32),[0,-1.4785,0],undefined,.03)
 studyPart(slab,'矩形底板','屋顶向下投影在底板上形成长 a、宽 b 的矩形。只在这块面积为 ab 的区域内累加高度。')
 bind(k,slab,0,next(a,1,5))
 const X=p(0,0),Y=p(a,0),Z=p(a,b),W=p(0,b)
 const roof=sheet(k,[X,Y,Z,W],jade,step===2?.21:.56)
 studyPart(roof,'斜屋顶','高度 z＝x＋y 沿两个坐标方向都均匀增加。矩形中心的高度 (a＋b)/2 正好等于平均高度。')
 bind(k,roof,1,next(b,1,4))
 const yStart=sheet(k,[X,Y,p(a,0,0)],jade,.17)
 const xEnd=sheet(k,[Y,p(a,0,0),p(a,b,0),Z],jade,.19)
 const xStart=sheet(k,[X,W,p(0,b,0)],jade,.16)
 const yEnd=sheet(k,[W,Z,p(a,b,0),p(0,b,0)],jade,.16)
 studyPart(yStart,'起点三角形截面','在 y＝0 处，屋顶高度等于 x。截面从零高度开始，底和高均为 a，面积为 a²/2。')
 studyPart(yEnd,'终点梯形截面','在 y＝b 处，梯形两条平行边分别长 b 和 a＋b，截面面积为 a²/2＋ab。')
 studyPart(xStart,'左侧壁','左侧壁固定 x＝0，截面左端的高度等于 y，随截面移动从 0 升至 b。')
 studyPart(xEnd,'右侧壁','右侧壁固定 x＝a，截面右端的高度等于 a＋y，始终比左端高 a。')
 // Trim lies above the roof, with mitred ends at all four corners.
 // A centred round rod would cut into the slab at the zero-height corner.
 const inset=.047/s,rise=.05
 const vertices=[X,Y,Z,W],inner=[p(inset,inset),p(a-inset,inset),p(a-inset,b-inset),p(inset,b-inset)]
 const edges=[],heights=[],trim=enamel(k,jade)
 for(let i=0;i<4;i++){
  const j=(i+1)%4,geo=new T.BoxGeometry(),q=geo.attributes.position
  for(let n=0;n<q.count;n++){
   const [x,y,z]=(q.getZ(n)>0?vertices:inner)[q.getX(n)>0?j:i]
   q.setXYZ(n,x,y+(q.getY(n)>0?rise:0),z)
  }
  geo.computeVertexNormals()
  edges.push(k.mesh(geo,trim))
  const [x,y,z]=vertices[i]
  if(i){
   // Keep corner posts inside the footprint and bevel their tops to meet
   // the sloping underside of the trim, including the back corner.
   const post=new T.BoxGeometry(.028,1,.028),r=post.attributes.position
   for(let n=0;n<r.count;n++){
    const dx=r.getX(n)-Math.sign(x)*.014,dz=r.getZ(n)-Math.sign(z)*.014
    r.setXYZ(n,x+dx,r.getY(n)>0?y+(dx-dz)*v/s:-1.43,z+dz)
   }
   post.computeVertexNormals()
   heights.push(k.mesh(post,metal))
  }
 }
 studyPart(edges,'屋顶边线','沿任一条边走，只有一个水平坐标变化。四条边在底面上的投影合起来就是积分区域的边界。')
 studyPart(heights,'角点高度线','四角高度分别为 0、a、b 和 a＋b。最低角贴着底面，只有另外三个角能看到竖直线段。')
 const lattice=[]
 for(let i=0;i<=2*a;i++)lattice.push([p(i/2,0),p(i/2,b)])
 for(let j=0;j<=2*b;j++)lattice.push([p(0,j/2),p(a,j/2)])
 studyPart(ruling(k,lattice,metal,.63),'屋顶分格线','这些线在底面上的投影每隔半米一条。沿任一坐标正向前进一格，屋顶也升高半米。')
 const baseGrid=[]
 for(let i=0;i<=a;i++)baseGrid.push([p(i,0,0),p(i,b,0)])
 for(let j=0;j<=b;j++)baseGrid.push([p(0,j,0),p(a,j,0)])
 const grid=ruling(k,baseGrid,stone,.67,slab)
 grid.position.y=.002-slab.position.y
 studyPart(grid,'底面单位网格','每个方格的边长为 1 米。数出 a 行与 b 列相交的小格，就得到底面积 ab 平方米。')
 if(step===2){
  const m=[k.mat(orange,.51),k.mat('#34b098',.56)]
  for(let x=0;x<a;x++)for(let y=0;y<b;y++){
   const h=x+y+1
   studyPart(k.box([s*.982,h*v,s*.982],m[(x+y)%2],p(x+.5,y+.5,h/2)),'中点取样柱','每根柱代表 1 平方米的底面，柱间留缝只为辨认。这里高度是线性函数，各格中点高度等于格内平均高度。')
  }
 }
 const cursor=tip(k,O,orange,.066)
 const slice=k.group()
 studyPart(cursor,'截面顶端动点','动点沿 x＝a 的屋顶边线移动。随着 y 从 0 增至 b，它的高度从 a 升到 a＋b。')
 studyPart(slice,'移动截面框','底边长度始终为 a。固定 y，沿 x 累加高度得截面面积 a²/2＋ay。把这些面积沿 y 从 0 积到 b，得到体积。')
 k.box([s*a,.024,.042],orange,[0,-1.418,b*s/2],slice)
 // A sheared crossbar slides on the two long roof rails. Its outside
 // uprights end flush at the slab and follow the crossbar's slope in z.
 const bar=new T.BoxGeometry(s*a,.032,.042),q=bar.attributes.position
 for(let i=0;i<q.count;i++)q.setY(i,q.getY(i)+rise+.016+(q.getX(i)-q.getZ(i))*v/s)
 bar.computeVertexNormals()
 const top=k.mesh(bar,orange,[0,-1.43+a*v/2,b*s/2],slice)
 studyPart(top,'截面斜边','沿橙色横梁从左向右观察，屋顶高度随 x 均匀上升。改变 y 时，斜率保持不变。')
 function upright(side){
  const geo=new T.BoxGeometry(.032,1,.042),points=geo.attributes.position.setUsage(T.DynamicDrawUsage)
  const post=k.mesh(geo,orange,[side*(s*a/2+.016),-1.43,b*s/2],slice)
  const upper=[]
  for(let i=0;i<points.count;i++){
   if(points.getY(i)>0)upper.push(i)
   else points.setY(i,0)
  }
  studyPart(post,side<0?'截面左立边':'截面右立边',side<0?'左端固定 x＝0。从底板量到屋顶，高度为 y。':'右端固定 x＝a。从底板量到屋顶，高度为 a＋y。')
  const setHeight=h=>{
   for(const i of upper)points.setY(i,h+rise+.032-points.getZ(i)*v/s)
   points.needsUpdate=true
   geo.computeBoundingBox()
   geo.computeBoundingSphere()
  }
  setHeight(side<0?0:v*a)
  geo.computeVertexNormals()
  return setHeight
 }
 const left=upright(-1),right=upright(1)
 k.tick(t=>{
  const y=t*b
  slice.position.z=-s*y;top.position.y=v*(a/2+y)-1.43
  left(v*y);right(v*(a+y));cursor.position.set(...p(a,y))
 })
 k.label('a = '+a+' m',p(a/2,0,0),orange)
 k.label('b = '+b+' m',p(a,b/2,0),jade)
 k.label(step===3?'体积 '+volume+' m³':'高度 '+(a+b)+' m',Z,metal)
}

function eigen(k,[b,lambda],step){
 const {x,y,matches}=calc.eigen(b,lambda)
 const s=1.76/max(2,abs(x),abs(y),abs(lambda*b),lambda)
 const pos=(a,b,z=.04)=>[s*a,s*b,z]
 const V=pos(1,b,.052),A=pos(x,y,.23),L=pos(lambda,lambda*b,.23)
 k.view([.21,.02,.16,0][step],[.17,.07,.13,.016][step],1.06)
 faceplate(k,2.85,1.97,s)
 const extent=1.87/max(1,abs(b))/s
 const axis=k.rod(pos(-extent,-extent*b,-.023),pos(extent,extent*b,-.023),.009,k.basic(orange,.52))
 studyPart(axis,'原向量所在直线','这条直线包含 v 的所有实数倍。若 Av 的终点在直线上，v 就是这个矩阵的特征向量。')
 // Compress only the depth of the markers. Coincident vectors still have
 // identical XY projections, with separate faces for the ring and arrows.
 const result=k.arrow(O,[x*s,y*s,0],enamel(k,jade,.28),.044)
 result.position.z=A[2];result.scale.z=.28
 studyPart(result,'变换结果 Av','矩阵的两行分别与 v 做数量积，得到 (2＋b, 1＋2b)。改变候选倍数不会改变这两个分量。')
 const handle=tip(k,V,orange,.083)
 handle.scale.z=.36
 studyPart(handle,'原向量终点','竖直拖动这个点改变第二分量 b。横坐标始终为 1，所以原向量不会变成零向量。')
 studyPart(k.rod([0,0,V[2]],V,.029,enamel(k,orange,.51)),'原向量 v','从原点指向 (1, b) 的线段表示原向量。它的斜率等于第二分量 b。')
 k.dragXY?.(handle,Object.assign((u,v)=>({0:v/s}),{planeZ:handle.position.z}))
 // Keep the candidate shaft in front of Av, but measure the difference
 // between endpoints in a single plane so its length is exactly s|Av−λv|.
 if(lambda>0){
  const candidate=k.arrow(O,[L[0],L[1],0],k.basic('#ff4672',.88),.017)
  candidate.position.z=.392;candidate.scale.z=.5
  studyPart(candidate,'候选向量 λv','两个分量同时乘以候选倍数 λ 得到 (λ, λb)。λ 为正时，箭头与 v 同向。')
 }
 const mark=k.group(L)
 k.mesh(new T.TorusGeometry(.109,.022,12,56),enamel(k,coral),[0,0,.063],mark)
 studyPart(mark,'候选终点环','点选圆环调整 λ。λ 为零时圆环落在原点，只有环心与 Av 的终点重合才能通过检验。')
 bind(k,mark,1,next(lambda,0,4))
 if(!matches)studyPart(k.rod([A[0],A[1],.336],[L[0],L[1],.336],.014,coral),'两终点的偏差','线段连接 Av 和 λv 的终点。两点间的坐标距离等于差向量的模，检验通过时距离为零。')
 k.label('v · 拖动',V,orange)
 k.label(matches?'Av 与 λv 重合':'Av',A,jade)
 if(!matches)k.label('λv',L,coral)
 const dot=tip(k,O,jade,.041)
 studyPart(dot,'变换前后对照点','动点从 v 的终点移到 Av 的终点。若它始终在原向量所在直线上，说明两向量共线。')
 // A registered diagram on the back keeps the same XY coordinates. Seen
 // through the reverse side the positive first axis points to the left.
 const back=k.rearZ=-.166,parts=new Map()
 k.root.traverse(o=>{
  const part=o.userData.assembly
  if(part)parts.set(part.name,part)
 })
 const grid=[]
 for(let j=-Math.floor(2.85/s);j<=Math.floor(2.85/s);j++)grid.push([[s*j,-1.9,back+.011],[s*j,1.9,back+.011]])
 for(let j=-Math.floor(1.9/s);j<=Math.floor(1.9/s);j++)grid.push([[-2.85,s*j,back+.011],[2.85,s*j,back+.011]])
 ruling(k,grid,stone,.42).userData.assembly=parts.get('单位方格')

 // Keep each marking with its existing inspection group, but submit one
 // vertex-coloured mesh for all static arrows, endpoints and the residual.
 const points=[],colors=[]
 function print(name,geo,color,z){
  geo.translate(0,0,z)
  const material=k.basic(color)
  material.side=T.BackSide
  const mark=k.mesh(geo,material)
  mark.userData.assembly=parts.get(name)
  mark.layers.set(1);mark.userData.batchSource=true
  const q=geo.attributes.position
  for(const i of geo.index.array){
   points.push(q.getX(i),q.getY(i),q.getZ(i))
   colors.push(material.color.r,material.color.g,material.color.b)
  }
  return mark
 }
 function stroke(name,from,to,width,color,z,head=0){
  const dx=to[0]-from[0],dy=to[1]-from[1],length=hypot(dx,dy)
  const path=new T.Shape()
  path.moveTo(0,width);path.lineTo(length-head,width)
  if(head){
   path.lineTo(length-head,width*2.7);path.lineTo(length,0)
   path.lineTo(length-head,-width*2.7)
  }
  path.lineTo(length-head,-width);path.lineTo(0,-width);path.closePath()
  print(name,new T.ShapeGeometry(path).rotateZ(atan2(dy,dx)).translate(from[0],from[1],0),color,z)
 }
 stroke('第一分量轴',[-2.8,0],[2.81,0],.014,stone,back+.009,.11)
 stroke('第二分量轴',[0,-1.89],[0,1.9],.014,stone,back+.007,.11)
 stroke('原向量所在直线',pos(-extent,-extent*b),pos(extent,extent*b),.01,brass,back+.005)
 stroke('变换结果 Av',O,A,.043,jade,back+.003,min(.216,hypot(A[0],A[1])*.32))
 stroke('原向量 v',O,V,.027,orange,back+.001,.113)
 if(lambda)stroke('候选向量 λv',O,L,.016,'#ff4672',back-.001,.09)
 if(!matches)stroke('两终点的偏差',A,L,.013,coral,back-.003)
 const end=print('原向量终点',new T.CircleGeometry(.083,32).translate(V[0],V[1],0),orange,back-.005)
 const ring=print('候选终点环',new T.RingGeometry(.087,.131,48).translate(L[0],L[1],0),coral,back-.007)
 const drawing=new T.BufferGeometry()
 drawing.setAttribute('position',new T.Float32BufferAttribute(points,3))
 drawing.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const batch=k.mesh(drawing,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide}))
 batch.userData.helper=true
 const cursor=k.mesh(new T.CircleGeometry(.049,24),k.basic('#93ffef'))
 cursor.material.side=T.BackSide
 cursor.userData.assembly=dot.userData.assembly
 // Use the printed controls only when picking from behind. Forward the
 // hit to the original binding and keep its drag plane on the visible disk.
 for(const [control,reverse] of [[handle,end],[mark,ring]]){
  const project=k.controls.get(control)?.project
  control.raycast=(ray,hits)=>{
   const rear=ray.ray.direction.z>0
   if(project)project.planeZ=rear?reverse.geometry.attributes.position.getZ(0):V[2]
   if(!rear)return
   const first=hits.length
   reverse.raycast(ray,hits)
   for(let i=first;i<hits.length;i++)hits[i].object=control
   return false
  }
 }
 k.tick(t=>{
  dot.position.set(V[0]+t*(A[0]-V[0]),V[1]+t*(A[1]-V[1]),.483)
  cursor.position.set(dot.position.x,dot.position.y,back-.009)
 })
}

function cyclotron(k,[sign,field],step){
 k.grounded=true
 const {r,period}=calc.cyclotron(sign,field),R=1.59
 k.view([.35,.06,-.31,0][step],[.25,.08,.34,.015][step],1.05)
 const panel=k.cyl(2.12,2.16,.117,k.mat('#253639',1,.56,.35),[0,0,-.44])
 panel.rotation.x=PI/2;bind(k,panel,1,next(field,1,4))
 const lip=new T.TorusGeometry(2.066,.028,6,96)
 const rim=k.mesh(lip,metal,O,panel)
 rim.rotation.x=-PI/2
 copies(rim,[[0,-.059,0],[0,.059,0]])
 k.cyl(1.876,1.914,.041,ink,[0,-.076,0],panel)
 studyPart(panel,'磁场调节盘','点选背板改变磁感应强度 B。在荷质比和速率不变时，B 加倍，轨道半径和周期都会减半。')
 // Keep the dial markings behind the moving charge and its rear sign.
 // The radial arm passes below the full width of the force arrowhead.
 const fieldZ=-.238,dialZ=-.19,armZ=-.104
 const fieldArrows=k.arrow([0,0,-.382],[0,0,fieldZ],k.basic('#00ccad'),.015),locations=[]
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  if(i*i+j*j>6||(i===0&&j===0))continue
  locations.push([i*.642,j*.642,0])
 }
 for(const section of [...fieldArrows.children])copies(section,locations)
 studyPart(fieldArrows,'匀强磁场','平行箭头表示磁场处处相同，沿正 z 方向。从正 z 轴看向原点，磁场指向观察者。')
 const orbit=k.ring(R,.022,k.basic('#fdb038'),[0,0,dialZ])
 studyPart(orbit,'回旋轨道','速度垂直于磁场，粒子沿圆周匀速运动。画面随轨道半径缩放，比较半径时要看读数。')
 orbit.rotation.x=0
 studyPart(radialTicks(k,R+.064,dialZ,80,'z'),'回旋角刻度','整圈分成 80 份，转过 20 格需四分之一周期。动画每步一周，实际周期为 2πm/(|q|B)。')
 studyPart([tip(k,O,stone,.049),k.rod([0,0,armZ-.014],[0,0,0],.024,metal)],'回旋中心','圆心位于坐标原点，粒子从正 x 轴一侧出发，所受磁力始终朝向这个中心。')
 const g=k.group(),col=sign>0?coral:jade
 const particle=tip(k,[R,0,0],col,.139,g)
 const polarity=k.basic(ink)
 copies(k.rod([0,0,-.0155],[0,0,.0155],.078,stone,particle),[[0,0,-.1285,PI],[0,0,.1285]])
 copies(k.box([.113,.019,.009],polarity,O,particle),[[0,0,-.147],[0,0,.147]])
 if(sign>0)copies(k.box([.019,.046,.009],polarity,O,particle),
  [[0,-.0325,-.147],[0,.0325,-.147],[0,-.0325,.147],[0,.0325,.147]])
 studyPart(particle,'带电粒子','点选粒子切换电荷符号。从正 z 轴看向原点，正电荷顺时针转，负电荷逆时针转。')
 bind(k,particle,0,-sign)
 studyPart(k.rod([0,0,armZ],[R,0,armZ],.014,k.basic(stone),g),'回旋半径','圆心到粒子的距离满足 r＝mv/(|q|B)。只改变电荷符号时，轨道半径保持不变。')
 studyPart(k.arrow([R,0,0],[R,-sign*.964,0],k.basic('#ffbf41'),.026,g),'切向速度','速度沿切线，始终垂直于磁场。在轨道正 x 端，正电荷向负 y 运动，负电荷向正 y 运动。')
 studyPart(k.arrow([R,0,0],[.647,0,0],k.basic('#f75277'),.028,g),'洛伦兹力','磁力 q(v×B) 指向圆心，提供向心力。它与速度垂直，对粒子不做功，因此速率不变。')
 k.label(sign>0?'正电荷':'负电荷',[R,0,0],col,g)
 k.label(step===3?'周期 ≈ '+round(period*1e6)+' μs':'r '+fmt(r)+' m',O,orange)
 k.label('磁场 +z',[-1.284,.642,fieldZ],jade)
 k.tick(t=>{
  g.rotation.z=-sign*turn*t
  particle.rotation.z=-g.rotation.z
 })
}

// The rectangular channel follows the light bar right through each weight
// and the central boss. Its roof also clears the orange centre line.
function barSocket(radius){
 const vertices=[],half=.108,lo=-.063,hi=.095
 const cut=Math.asin(half/radius),reach=sqrt(radius*radius-half*half)
 const at=(t,y)=>[radius*cos(t),y,radius*sin(t)]
 const quad=(a,b,c,d)=>vertices.push(...a,...b,...c,...a,...c,...d)
 function wall(a,b,y,Y){
  quad(at(a,y),at(a,Y),at(b,Y),at(b,y))
 }
 for(const angle of [0,PI]){
  for(let j=0;j<8;j++){
   const a=angle-cut+2*cut*j/8,b=a+2*cut/8
   wall(a,b,-.16,lo)
   wall(a,b,hi,.16)
   if(!angle){
    for(const y of [lo,hi]){
     const p=at(a,y),q=at(b,y),P=[-p[0],y,p[2]],Q=[-q[0],y,q[2]]
     if(y===hi)quad(P,p,q,Q)
     else quad(Q,q,p,P)
    }
   }
  }
  const step=(PI-2*cut)/18
  for(let j=0;j<18;j++){
   const a=angle+cut+step*j
   wall(a,a+step,-.16,.16)
  }
 }
 for(const d of [-1,1]){
  const x=d*reach,z=d*half
  quad([-x,lo,z],[-x,hi,z],[x,hi,z],[x,lo,z])
 }
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 shape.computeVertexNormals()
 return shape
}

function inertia(k,[r,m],step){
 k.grounded=true
 const {I,energy}=calc.inertia(r,m),R=1.14*r
 const tip=Math.hypot(2.613+.047,.12)
 k.frameRings=[[tip,.106],[tip,-.106],[R+.269,.295],[R+.269,-.221]]
 k.view([.38,.13,-.28,.11][step],[.55,.91,.49,.99][step],1.06)
 const g=k.group()
 const base=k.group([0,-.953,0])
 studyPart(base,'固定轴座','轴座支承竖直转轴，在转动中保持不动。观察配重绕轴座中心运动，点选轴座可调节轴距。')
 k.cyl(.768,.84,.158,metal,O,base)
 k.cyl(.573,.7,.127,stone,[0,.129,0],base)
 k.cyl(.368,.442,.139,ink,[0,.257,0],base)
 k.ring(.506,.019,k.basic(orange),[0,.19,0],base)
 const steel=k.mat('#93abb3',1,.676,.194),nickel=k.mat('#b8c7ce',1,.72,.25)
 const lathe=(profile,n=48)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n)
 const centre=.288,ball=.048,innerRadius=centre-ball,outerRadius=centre+ball
 const outer=k.mesh(lathe([[outerRadius,.326],[.375,.326],[.375,.413],[.363,.425],
  [.342,.425],[outerRadius,.418],[outerRadius,.326]]),steel,O,base)
 const inner=k.mesh(lathe([[0,.336],[.227,.336],[innerRadius,.346],[innerRadius,.417],
  [.225,.429],[.166,.429],[.15,.449],[0,.449]]),steel,[0,base.position.y,0],g)
 const cage=new T.InstancedMesh(new T.SphereGeometry(ball,20,12),nickel,12)
 base.add(cage)
 for(let i=0;i<12;i++)cage.setMatrixAt(i,new T.Matrix4().makeTranslation(...point(centre,i*turn/12,.384)))
 studyPart([outer,cage,inner],'轴承与滚珠','内圈随轴转动，外圈固定在轴座上，滚珠在两圈之间运行。计算系统的转动惯量时，只计入两个配重的贡献。')
 bind(k,base,0,next(r,.5,2,.5))
 const graduations=[]
 for(const d of [-1,1])for(let i=1;i<=20;i++){
  const x=d*1.14*i/10
  graduations.push([[x,.066,-.073],[x,.066,i%5?-.013:.071]])
 }
 const bar=k.group(O,g)
 k.soft([5.19,.126,.201],metal,O,bar,.021)
 const nut=new T.CylinderGeometry(.047,.047,.022,6)
 for(const d of [-1,1]){
  k.box([.094,.17,.24],steel,[2.613*d,0,0],bar)
  for(const side of [-1,1])k.mesh(nut,ink,[2.613*d,.095*side,0],bar)
 }
 studyPart(bar,'配重轻杆','轻杆使两个配重以相同角速度转动，两端挡块限制配重行程。忽略轻杆质量，改变配重位置时只需重算质点的转动惯量。')
 studyPart(ruling(k,graduations,stone,.96,g),'轴距刻度','从杆的中点沿任一侧读数，每小格代表 0.1 m。测量轴距时读到配重中心。')
 bind(k,bar,0,next(r,.5,2,.5))
 const shaft=k.group(O,g)
 k.cyl(.105,.12,.695,ink,[0,.4975,0],shaft)
 k.cyl(.12,.14,.37,ink,[0,-.335,0],shaft)
 k.mesh(barSocket(.208),nickel,O,shaft)
 for(const d of [-1,1])k.cyl(.213,.213,.033,steel,[0,d*.161,0],shaft)
 k.cyl(.12,.2,.09,orange,[0,.87,0],shaft)
 k.mesh(nut,ink,[0,.925,0],shaft)
 k.box([.087,.006,.014],stone,[.087,.917,0],shaft)
 studyPart(shaft,'竖直转轴','转轴垂直穿过轻杆中点。每次实验角速度均取 3 rad/s，计算转动动能时用 K＝Iω²/2。')
 studyPart(k.rod([-R,.078,0],[R,.078,0],.011,orange,g),'配重中心连线','两端的配重各距转轴 r，彼此相距 2r。计算单个配重的转动惯量时，距离取 r。')
 studyPart(k.ring(R,.013,k.basic(brass,.78),[0,-.245,0]),'配重轨迹','圆环标出配重中心在下方平面上的投影轨迹。两配重的轴距相等，轴距加倍后，每转一圈走过的路程也加倍。')
 studyPart(radialTicks(k,R+.09,-.245,60),'转角刻度','一周共 60 小格，每格 6°。两个配重始终相隔半圈，在相同时间内转过的格数相同。')
 const weight=barSocket(.256),paint=enamel(k,orange,.136,.51)
 const extent=Math.acos(.108/.256)
 const stripe=new T.LatheGeometry([[.254,-.011],[.263,-.007],[.263,.007],[.254,.011]]
  .map(p=>new T.Vector2(...p)),24,-extent,extent*2)
 const bright=k.basic('#fff1b2'),lock=new T.CylinderGeometry(.064,.074,.054,6)
 for(const d of [-1,1]){
  const body=k.group([d*R,0,0],g)
  const module=k.group(O,body)
  studyPart(module,'对称配重','每个配重按质量 m 的质点处理，各贡献 mr²。两者分居转轴两侧，总转动惯量为 2mr²。')
  k.mesh(weight,paint,O,module)
  for(const q of [-1,1])k.cyl(.266,.269,.044,ink,[0,q*.178,0],module)
  k.cyl(.211,.24,.047,stone,[0,.218,0],module)
  k.mesh(lock,metal,[0,.264,0],module)
  k.box([.091,.006,.018],ink,[0,.292,0],module)
  k.mesh(nut,steel,[0,-.21,0],module)
  for(let i=0;i<m;i++){
   const y=(i-(m-1)/2)*.071
   const band=k.group([0,y,0],module)
   k.mesh(stripe,bright,O,band)
   k.mesh(stripe,bright,O,band).rotation.y=PI
   studyPart(band,'质量标纹','每条亮纹代表 1 kg。点选配重会同时改变两侧的质量，轴距固定时总转动惯量与 m 成正比。')
  }
  bind(k,body,1,next(m,1,4))
  studyPart(k.arrow([0,0,-d*.264],[0,0,-d*(.264+.42*R)],enamel(k,jade),.032,body),'配重线速度','两配重的瞬时速度方向相反，大小同为 ωr。分别计算它们的动能再相加，就能核对总转动动能。')
 }
 k.label('每个 '+m+' kg',[-R,0,0],orange,g)
 k.label('r = '+r+' m',[R,0,0],brass,g)
 k.label(step===3?'K = '+energy+' J':'I = '+I+' kg·m²',[0,.84,0],jade)
 k.tick(t=>{
  g.rotation.y=t*turn
  // With a fixed outer race, the ball centres move at half the speed
  // of the inner race surface, measured at the rolling contact.
  cage.rotation.y=g.rotation.y*innerRadius/(2*centre)
 })
}
export const academyModels={spherecut,dotproduct,argand,centripetal,coaster,standing,helix,tangentplane,doubleint,eigen,cyclotron,inertia}
