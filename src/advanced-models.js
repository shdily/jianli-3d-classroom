import * as T from 'three'
import {round,equal} from './courses.js'
import {advancedCalc as calc} from './advanced.js'
import {studyGeometry} from './college-models.js'
import {measure,trace} from './lesson-trace.js'
import {studyPart} from './study-part.js'

const {ruling,enamel,lens,lights,ruler,slate,spark,sheet}=studyGeometry
const {PI,sin,cos,max,min,abs}=Math,full=2*PI
const orange='#ff9c23',cyan='#05c6b5',pink='#ff3e75',white='#feffed',blue='#3e6aff'
const cLabel='#89fcff',oLabel='#ffd57d',pLabel='#ffa3bd'
const O=[0,0,0],mul=(v,k)=>v.map(x=>x*k),plus=(a,b)=>a.map((x,i)=>x+b[i])
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const cycle=(v,lo,hi,step=1)=>v+step>hi?lo:v+step
const val=x=>(equal(x)==='≈'?'≈ ':'')+round(x)
function frame(k,w,h,y,z=-.09){
 const parts=[k.soft([w,h,.095],k.mat('#20333b',.972,.36,.324),[0,y,z],undefined,.038)]
 const segs=[]
 for(const d of [-1,1]){
  const x=d*w/2,b=y+d*h/2
  segs.push([[x,y-h/2,z+.07],[x,y+h/2,z+.07]],[[-w/2,b,z+.07],[w/2,b,z+.07]])
  for(const s of [-1,1]){
   parts.push(k.rod([x,y+s*h/2,z+.07],[x-.22*d,y+s*h/2,z+.07],.013,k.basic(cyan)))
  }
 }
 parts.push(ruling(k,segs,cyan))
 return parts
}

function cosine(k,[a,theta],step){
 const {x,y,c}=calc.cosine(a,theta)
 const p=(x,y,z=0)=>[.57*x,.57*y-1.58,z],P=p(0,0),A=p(x,y),B=p(4,0),F=p(x,0)
 k.view([.19,.05,-.18,.02][step],[.14,.03,.15,.04][step],1.03)
 studyPart(frame(k,6.67,3.98,.12),'航线图板','把两艘船的航程画在同一平面内，图板的水平边与四千米航线平行。')
 const grid=[]
 for(let j=-5;j<=5;j++)grid.push([p(j,-.4,-.025),p(j,6.3,-.025)])
 for(let j=0;j<=6;j++)grid.push([p(-5.68,j,-.025),p(5.68,j,-.025)])
 studyPart(ruling(k,grid,'#4e8fff',.43),'千米方格网','横竖每格都表示一千米。两终点的横向和纵向距离可以分别对照方格估读。')
 const ranges=[1,2,3,4,5].map(r=>k.tube(sample(52,t=>p(r*cos(PI*t),r*sin(PI*t),-.011)),.005,k.basic('#529dfb',.43)))
 studyPart(ranges,'等航程弧线','同一条弧上的点到港口等距。只改夹角时，青色终点到港口的距离保持不变。')
 const arc=sample(40,t=>p(.96*cos(theta*PI*t/180),.96*sin(theta*PI*t/180)))
 studyPart([sheet(k,[P,...arc],orange,.38),k.tube(arc,.015,k.basic(white))],'航线夹角','扇形标出两船出发方向的夹角 θ。两段航程固定时，夹角越大，终点相距越远。')
 studyPart(sheet(k,[P,A,B],cyan,step>=2?.14:.08),'航程三角形','两条航线是已知的邻边，连接终点的边正对夹角，可以用余弦定理求长。')
 for(const [point,color] of [[A,cyan],[B,orange]]){
  const route=k.rod(P,point,.026,enamel(k,color))
  const dot=spark(k,point,color,.092)
  k.mesh(new T.TorusGeometry(.16,.014,8,48),k.basic(color),O,dot)
  if(point===A)studyPart([route,dot],'可调航线','拖动青色终点可改变航程 a 和夹角 θ。这段航程的水平投影是 a cos θ。')
  else studyPart([route,dot],'基准航线','金色航线从港口向右延伸四千米。以港口为原点，金色终点的横坐标为 4。')
  if(point===A)k.dragXY?.(dot,(u,v)=>({0:Math.hypot(u,v+1.58)/.57,1:Math.atan2(max(v+1.58,0),u)*180/PI}))
 }
 studyPart(spark(k,P,white,.065),'出发港口','两条航线从同一点出发。以港口为原点，向右为正，垂足在左侧时投影取负值。')
 studyPart(k.rod(A,B,.024,enamel(k,pink,.62)),'终点连线','红线的长度 c 是两船终点间的直线距离。由距离的平方求长度时取正平方根。')
 if(step>0){
  if(abs(x)>1e-8)studyPart(k.rod(P,F,.015,k.basic(cLabel)),'水平投影','从港口到垂足的有向长度为 x。两终点的水平坐标之差为 4 − x，求距离时要平方。')
  studyPart([k.rod(F,A,.013,k.basic(cLabel,.8)),k.rod(p(x,.19),p(x+.16,.19),.012,k.basic(white)),
   k.rod(p(x+.16,.19),p(x+.16,0),.012,k.basic(white))],'垂线与直角标','由青色终点向水平直线作垂线，直角标出垂足。垂线段长 a sin θ 是两终点的纵向距离。')
 }
 const mover=studyPart(spark(k,P,white,.05),'描线光点',step<2?'光点从港口沿青色航线走向终点，描出夹角的一条边。':'光点从青色终点移向金色终点，描出所求距离 c 对应的线段。')
 k.tick(t=>mover.position.set(...(step<2?p(t*x,t*y):p(x+(4-x)*t,y*(1-t)))))
 k.label('a = '+a+' km',A,cLabel);k.label('4 km',B,oLabel);k.label(theta+'°',P,white)
 if(step>=2)k.label('c '+val(c)+' km',mul(plus(A,B),.5),pLabel)
}

function incline(k,[degrees,m],step){
 const {theta,along,normal,acc}=calc.incline(degrees,m),L=4.3
 k.view([-.32,.04,.13,-.21][step],[.17,.04,.13,.2][step],1.02)
 const ramp=k.group(),slide=k.group([0,.29,0],ramp)
 ramp.rotation.z=-theta
 const foot=[-L/2*cos(theta),-L/2*sin(theta),0],top=[foot[0],-foot[1],0],end=[-foot[0],foot[1],0]
 const supports=[]
 for(const z of [-.53,.53]){
  const pts=[foot,top,end].map(([x,y])=>[x,y,z])
  supports.push(sheet(k,pts,blue,.12),k.rod(pts[0],pts[1],.025,blue),k.rod(pts[0],pts[2],.024,blue))
 }
 studyPart(supports,'斜面支架','两侧的直角三角形给出水平和竖直方向。改变坡度时，重力方向仍沿竖直边向下。')
 const arc=sample(36,t=>plus(end,[-.79*cos(theta*t),.79*sin(theta*t),.59]))
 studyPart(k.tube(arc,.018,k.basic(oLabel)),'倾角标记','弧线标出坡面与水平面之间的夹角 θ。重力与它垂直于坡面的分量之间的夹角也是 θ。')
 const base=k.soft([L,.13,1.36],k.mat('#14386d',.91,.37,.19),[0,-.066,0],ramp)
 k.bind?.(base,0,cycle(degrees,15,60,5))
 const rails=[-.63,.63].map(z=>k.rod([-L/2,0,z],[L/2,0,z],.018,k.basic(cyan),ramp))
 studyPart(rails,'坡面导向线','两条边线平行于滑块的运动方向。重力沿坡的分量就沿着边线指向坡底。')
 studyPart(ruling(k,sample(40,t=>[[L*(t-.5),0,-.58],[L*(t-.5),0,.58]]),blue,.7,ramp),'沿坡等距刻线','相邻刻线间距相等。滑块从静止开始加速，连续相等时间内经过的刻线越来越多。')
 const block=k.soft([.78,.58,.82],enamel(k,'#fa821b',.19),O,slide,.084)
 base.userData.assembly={name:'光滑斜面',note:'上表面限定滑块的运动方向，倾角增大时重力沿坡分量增大。'}
 k.bind?.(block,1,cycle(m,1,4))
 const body=[block,k.soft([.8,.11,.841],k.mat('#122854',1,.64,.25),O,slide)]
 for(const d of [-1,1])body.push(k.rod([-.32,d*.15,.413],[.32,d*.15,.413],.009,k.basic(oLabel),slide))
 studyPart(body,'斜面滑块','支持力与斜面垂直。没有摩擦时，沿斜面的加速度是 g sin θ，与质量无关。')
 const start=[0,0,.47],length=1.49
 const down=plus(start,[length*sin(theta),-length*cos(theta),0])
 const normalEnd=plus(start,[0,length*cos(theta),0])
 const alongEnd=plus(start,[length*sin(theta),0,0])
 const perpendicularEnd=plus(start,[0,-length*cos(theta),0])
 studyPart(spark(k,start,white,.049,slide),'矢量起点','把滑块看成质点，用白点标出矢量的共同起点，便于比较各方向。')
 if(step===0||step===2){
  studyPart(k.arrow(start,normalEnd,enamel(k,cyan),.033,slide),'斜面支持力','斜面对滑块的支持力垂直斜面向外，与重力压向斜面的分量大小相等、方向相反。')
  k.label('支持力 '+val(normal)+' N',normalEnd,cLabel,slide)
 }
 if(step<2){
  studyPart(k.arrow(start,down,enamel(k,pink),.03,slide),'滑块重力','重力竖直向下，大小为 mg。每次都以重力箭头的长度为基准，跨次比较要看牛顿数。')
  k.label('重力 '+round(9.8*m)+' N',down,pLabel,slide)
 }
 if(step===1||step===2)studyPart(k.arrow(start,perpendicularEnd,enamel(k,'#7376ff'),.026,slide),'重力垂直分量','重力垂直坡面的分量大小为 mg cos θ，指向坡面。它和沿坡分量合起来才是重力。')
 if(step===1||step===3){
  const alongArrow=k.arrow(start,alongEnd,enamel(k,orange,.58),.027,slide)
  if(step===1){
   studyPart(alongArrow,'重力沿坡分量','重力沿斜面向下的分量是 mg sin θ。在光滑斜面上，它等于滑块的合力。')
   studyPart(ruling(k,[[perpendicularEnd,down],[alongEnd,down]],white,.85,slide),'分解辅助线','把两个分量的箭头分别平移，补成矩形。从起点到对角顶点的箭头就是重力。')
  }else studyPart(alongArrow,'下滑加速度','沿坡的合力除以滑块质量，得到加速度 g sin θ。坡度不变时，加速度保持恒定。')
  k.label(step===1?'沿斜面 '+val(along)+' N':'加速度 '+val(acc)+' m/s²',alongEnd,oLabel,slide)
 }
 k.label(degrees+'°',arc[18],oLabel)
 if(step<3){
  const arrows=[[normalEnd,down],[perpendicularEnd,alongEnd],[normalEnd,perpendicularEnd]][step]
  for(const [x,y] of arrows)measure(k,[[0,0,.74],[x,y,.74]],{parent:slide,radius:.061})
 }
 k.tick(t=>{if(step===3)slide.position.x=1.12*(2*t*t-1)})
}

function capacitor(k,[A,d],step){
 const {side,pf}=calc.capacitor(A,d),size=side*.207,y=d*.29
 k.view([.47,.31,.73,.44][step],[.34,.83,.16,.38][step],.99)
 const arrows=[]
 for(const s of [-1,1]){
  const col=s>0?pink:cyan,board=k.group([0,s*(y+.058),0])
  if(s>0)studyPart(board,'正极板','上板带正电。点选板面可同步改变两板的正对面积，板间距不变时面积越大，电容越大。')
  else studyPart(board,'负极板','下板带负电，电荷量的绝对值与上板相等。点选下板可调节板间距。')
  const slab=k.soft([size,.113,size],k.mat(s>0?'#ff3065':'#166ffd',s>0?.38:.72,.36,.21),O,board,.042)
  k.bind?.(slab,s>0?0:1,s>0?cycle(A,100,400,50):cycle(d,1,4))
  const segments=[]
  for(let i=-2;i<=2;i++){
   const u=i*size/5
   segments.push([[-size/2,0,u],[size/2,0,u]],[[u,0,-size/2],[u,0,size/2]])
  }
  studyPart(ruling(k,segments,col,.5,board),'正对面积网格','两板正对部分的面积 A 只算一次。面积从平方厘米换成平方米要除以一万。')
  const signs=[]
  for(const e of [-1,1]){
   k.rod([size/2*e,0,-size/2],[size/2*e,0,size/2],.022,k.basic(col),board)
   k.rod([-size/2,0,size/2*e],[size/2,0,size/2*e],.022,k.basic(col),board)
   for(const t of [-1,1]){
    const corner=[size*.39*e,.062,size*.39*t]
    signs.push(k.rod(plus(corner,[-.102,0,0]),plus(corner,[.102,0,0]),.021,k.basic(white),board))
    if(s>0)signs.push(k.rod(plus(corner,[0,0,-.102]),plus(corner,[0,0,.102]),.02,k.basic(white),board))
    k.glow(corner,col,.69,board)
   }
  }
  studyPart(signs,'极性标志','加号和减号分别标明两块极板所带电荷的正负，符号个数不表示电荷量。')
  k.label(s>0?'正极板 +':'负极板 −',[s*size/2,0,0],s>0?pLabel:cLabel,board)
 }
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const x=i*.255*size,z=j*.255*size
  arrows.push(k.arrow([x,y-.028,z],[x,-y+.028,z],k.basic(oLabel),.021))
 }
 studyPart(arrows,'电场方向','忽略边缘效应时，板间电场垂直极板，从正极板指向负极板。箭头的脉动只为突出方向。')
 if(step===2){
  const x=size*.5+.19,z=size*.5
  const gauge=[k.rod([x,y,z],[x,-y,z],.014,white)]
  for(const s of [-1,1])gauge.push(k.rod([x-.14,y*s,z],[x+.14,y*s,z],.015,white))
  studyPart(gauge,'板间距标尺','两端短线标出两板相对的内表面，垂直距离为 d。图中间距已放大，计算时把毫米换成米。')
  k.label('d = '+d+' mm',[x,0,z],white)
 }else k.label(step===3?'C ≈ '+round(pf)+' pF':'A = '+A+' cm²',[size*.13,y,size*.5],oLabel)
 // Pulse the field symbols in place. The arrows do not represent moving charges.
 k.tick(t=>arrows.forEach(g=>{g.children.forEach(o=>o.scale.x=o.scale.z=1+.17*sin(full*t))}))
}

function determinant(k,[b,d],step){
 const {det,area}=calc.determinant(b,d)
 const X=[0,2,b,2+b],left=min(...X),right=max(...X)
 const s=min(4.55/(right-left),1.39),u=[2*s,0,-s],v=[b*s,0,-d*s],C=plus(u,v)
 const g=k.group([-C[0]/2,.025,-C[2]/2])
 studyPart(slate(k,5.32,3.44,s/2,-.055),'向量坐标板','底板每格的边长代表半个单位。图形缩放时，可用白色单位正方形校准长度。')
 k.view([.12,.19,.02,-.09][step],[1.05,.91,1.36,1.26][step],1.08)
 const ua=[s,0,0],va=[0,0,-s],diag=plus(ua,va)
 studyPart(ruling(k,[[O,ua],[ua,diag],[diag,va],[va,O]],white,.87,g),'单位正方形','从同一顶点出发的两条单位边代表标准基向量。它们张成的正方形面积为 1。')
 const col=det<0?pink:det>0?cyan:orange
 if(area>0){
  studyPart(sheet(k,[O,u,C,v],col,.32,g),'变换后的区域','两列向量张成平行四边形，面积为 |2d − b|。当两列向量共线时，区域退化为线段。')
  const lines=[]
  for(let j=1;j<6;j++){
   const a=mul(u,j/6),b=mul(v,j/6)
   lines.push([a,plus(a,v)],[b,plus(b,u)])
  }
  studyPart(ruling(k,lines,col,.87,g),'变换后的网格','将单位正方形的两边各六等分后再变换，原来的小方格变成面积相等的小平行四边形。')
 }
 studyPart([k.rod(v,C,.018,k.basic(orange,.82),g),k.rod(u,C,.018,k.basic(cyan,.82),g)],'向量平移补边','把 u 的起点平移到 v 的终点，再把 v 的起点平移到 u 的终点。两条补边在 u + v 处相遇。')
 studyPart(k.arrow(O,u,enamel(k,orange),.039,g),'第一列向量','横向单位向量变成 u = (2, 1)。按先 u 后 v 的顺序计算行列式，交换顺序会使行列式变号。')
 studyPart(k.arrow(O,v,enamel(k,cyan),.03,g),'第二列向量','纵向单位向量变成 v = (b, d)。结合第一列向量 u，行列式为 2d − b。')
 const tip=spark(k,v,cLabel,.078,g)
 studyPart(tip,'第二列向量端点','点选青色端点可让 d 变号，b 保持不变。端点落在直线 y = x/2 上时，两列向量共线。')
 k.bind?.(tip,1,-d)
 k.label('u = (2, 1)',u,oLabel,g);k.label('v = ('+b+', '+d+')',v,cLabel,g)
 if(step>0)k.label(step===1?'u + v':step===2?'det = '+det:'面积 '+area,C,det<0?pLabel:oLabel,g)
 const pen=studyPart(spark(k,O,white,.057,g),'定向描边点','从原点出发，依次经过 u、u + v、v 再回到原点。行列式为零时，光点沿同一直线往返。')
 k.tick(t=>{
  const points=[O,u,C,v,O],i=min(3,Math.floor(t*4)),w=t*4-i
  pen.position.set(...plus(mul(points[i],1-w),mul(points[i+1],w)))
 })
}


function saddle(k,[x,y],step){
 const {z}=calc.saddle(x,y)
 const p=(u,v,w=u*u-v*v)=>[1.28*u,.625*w,-1.28*v]
 k.view([.55,-.52,.59,.67][step],[.31,.36,.57,.27][step],1.01)
 const count=48,geo=new T.PlaneGeometry(3,3,count,count)
 const vert=geo.attributes.position,colors=[],cold=new T.Color('#4d28ff'),sea=new T.Color('#18dbfc'),hot=new T.Color('#fb2780')
 for(let i=0;i<vert.count;i++){
  const u=vert.getX(i),v=vert.getY(i),height=u*u-v*v
  vert.setXYZ(i,...p(u,v))
  colors.push(...sea.clone().lerp(height>0?hot:cold,abs(height)/2.25).toArray())
 }
 geo.computeVertexNormals()
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const skin=k.mat('#ffffff',.67,.19,.31);skin.vertexColors=true;skin.forceSinglePass=true
 studyPart(k.mesh(geo,skin),'双曲抛物面','曲面上的每一点都满足 z = x² − y²。图中竖直方向经过压缩，高度要按函数值读取。')
 const grid=[]
 for(let i=-6;i<=6;i++)for(let j=0;j<24;j++){
  const a=i/4,b=-1.5+j/8
  grid.push([p(a,b),p(a,b+.125)],[p(b,a),p(b+.125,a)])
 }
 studyPart(ruling(k,grid,'#afffff',.48),'曲面坐标网','每条网线固定 x 或 y 中的一个坐标。沿着不同方向的网线看，曲面的弯曲方向相反。')
 const u=t=>p(3*t-1.5,y),v=t=>p(x,3*t-1.5)
 const color=k.basic(orange),xCurve=k.tube(sample(60,u),step===0?.044:.032,color)
 const yCurve=k.tube(sample(60,v),step===1?.044:.032,k.basic(cLabel))
 studyPart(xCurve,'开口向上截线','固定 y，让 x 变化，截线在 x = 0 处最低。点选金色截线改变 y，可以比较最低点的高度。')
 studyPart(yCurve,'开口向下截线','固定 x，让 y 变化，截线在 y = 0 处最高。点选青色截线改变 x，可以比较最高点的高度。')
 k.bind?.(xCurve,1,cycle(y,-1.5,1.5,.5));k.bind?.(yCurve,0,cycle(x,-1.5,1.5,.5))
 if(step<2){
  const plane=step===0?(u,w)=>p(u,y,w):(u,w)=>p(x,u,w)
  const cut=sheet(k,[plane(-1.5,-2.46),plane(1.5,-2.46),plane(1.5,2.46),plane(-1.5,2.46)],step===0?orange:cyan,.13)
  if(step===0)studyPart(cut,'固定纵坐标截面','这个竖直平面内所有点的 y 相同。它与马鞍面相交，得到沿 x 方向的截线。')
  else studyPart(cut,'固定横坐标截面','这个竖直平面内所有点的 x 相同。它与马鞍面相交，得到沿 y 方向的截线。')
 }
 const point=p(x,y),label='('+x+', '+y+', '+z+')'
 studyPart(spark(k,point,white,.088),'截线交点','交点同时位于两条抛物线上。把 x 和 y 分别平方，再用前者减去后者，就得到交点的高度。')
 if(step===3){
  const A=t=>p(t*3-1.5,0),B=t=>p(0,t*3-1.5)
  if(y!==0)studyPart(k.tube(sample(60,A),.018,k.basic(white)),'过原点的上弯线','在 y = 0 的平面上，高度为 x²。从原点沿 x 轴正向或负向离开，高度都上升。')
  if(x!==0)studyPart(k.tube(sample(60,B),.018,k.basic(white)),'过原点的下弯线','在 x = 0 的平面上，高度为 −y²。从原点沿 y 轴正向或负向离开，高度都下降。')
  k.label('鞍点 O',O,white)
  studyPart(spark(k,O,white,.068),'鞍点','原点沿 x 方向是最低点，沿 y 方向却是最高点。它附近既有更高的点，也有更低的点。')
 }else{
  k.label('y = '+y,u(.06),oLabel)
  k.label('x = '+x,v(.91),cLabel)
 }
 k.label(label,point,white)
 const cursor=studyPart(spark(k,O,white,.047),'截线追踪点',step===1?'光点沿固定 x 的截线移动，经过 y = 0 时由上升转为下降。':'光点沿固定 y 的截线移动，经过 x = 0 时由下降转为上升。')
 k.tick(t=>cursor.position.set(...(step===1?v(t):step===3?p(3*t-1.5,0):u(t))))
}

function torus(k,[R,r],step){
 const {volume}=calc.torus(R,r)
 const s=2.56/(R+r),a=R*s,b=r*s
 k.view([.46,.77,.09,.29][step],[.56,.38,.99,.57][step],1.04)
 // Rotating the local XY torus by −π/2 makes the world Y axis the rotation axis.
 const skin=lens(k,new T.TorusGeometry(a,b,56,128),'#0ad8ff',.75,k.root,[28,14])
 studyPart(skin,'圆环体表面','圆盘边界旋转一周，形成圆环体的表面。转轴到表面最近的距离为 R − r，最远为 R + r。')
 skin.rotation.x=-PI/2
 k.bind?.(skin,0,cycle(R,3,5))
 studyPart(k.ring(a,.017,k.basic(orange)),'圆心轨迹','圆心始终与轴相距 R，转一周走过的路程就是这个大圆的周长 2πR。')
 studyPart(k.arrow([0,-1.46,0],[0,1.78,0],enamel(k,'#b496ff'),.024),'旋转轴','转轴与圆盘在同一平面内。由于 R 大于 r，转轴位于圆盘外，旋转后中间留有通孔。')
 const g=k.group(),D=[a,0,0],slice=k.mesh(new T.CircleGeometry(b,72),k.basic(orange,.57),D,g)
 studyPart(slice,'旋转圆盘','实心圆盘的面积为 πr²。点选圆盘改变 r，观察圆环管身的粗细怎样变化。')
 k.bind?.(slice,1,cycle(r,1,2,.5))
 const edge=k.ring(b,.026,k.basic(oLabel),D,g);edge.rotation.x=0
 studyPart(edge,'圆盘边界','这条圆周围出旋转前的截面。求圆环体体积时，需要计算圆周所围的面积。')
 studyPart(k.rod(O,D,.025,enamel(k,orange),g),'圆心到轴的垂线','这段垂线的长度 R 是圆心轨迹的半径。截面面积不变时，体积与 R 成正比。')
 studyPart(k.rod(D,[a,b,0],.024,k.basic(white),g),'圆盘半径','从圆心到圆周的白线长 r。保持圆心轨迹不变，体积随 r 的平方成正比地变化。')
 studyPart(spark(k,D,oLabel,.089,g),'圆盘形心','圆盘的形心就在圆心。应用帕普斯体积定理时，要跟踪这个点绕轴一周走过的路程。')
 const ramp=new T.TorusGeometry(a,b*.994,40,152)
 const shade=k.mat('#1485ff',step===3?.46:.28,.31,.25)
 shade.forceSinglePass=true
 const sweep=k.mesh(ramp,shade)
 studyPart(sweep,'圆盘扫过区域',step===3?'圆盘旋转整周扫出圆环体。圆盘面积乘以形心走过的路程得到体积 2π²Rr²。':'蓝色部分标出圆盘已经扫过的范围。转过半周时，扫出的体积恰好是整个圆环体的一半。')
 sweep.rotation.x=-PI/2
 // TorusGeometry is indexed by cross-section first. Reorder whole quads
 // so a draw range for a partial turn always reveals complete cross-sections.
 const order=[]
 for(let col=0;col<152;col++)for(let row=0;row<40;row++){
  const i=(row*152+col)*6
  for(let n=0;n<6;n++)order.push(ramp.index.array[i+n])
 }
 ramp.setIndex(order)
 k.label('R = '+R+' cm',mul(D,.48),oLabel,g);k.label('r = '+r+' cm',[a,b,0],white,g)
 if(step>1)k.label(step===2?'圆心走过 2πR':'V ≈ '+round(volume)+' cm³',[-a,0,0],cLabel)
 k.tick(t=>{
  g.rotation.y=full*t
  ramp.setDrawRange(0,step===3?order.length:Math.floor(152*t)*40*6)
 })
}

function spring(k,[m,stiffness],step){
 const {A,period,x,omega}=calc.spring(m,stiffness)
 k.view([.21,-.24,.09,.01][step],[.32,.38,.17,.08][step],1.05)
 studyPart(slate(k,6.33,1.79,.41,-.54),'水平实验台','台面固定，提供观察滑块往返运动的参照。模型忽略摩擦和阻尼，振幅保持不变。')
 const anchor=[k.soft([.256,1.28,1.37],k.mat('#1a4bb1',1,.6,.26),[-2.91,.073,0])],rails=[]
 for(const d of [-1,1]){
  anchor.push(k.rod([-2.9,-.4,.66*d],[-2.9,.69,.66*d],.015,k.basic(cyan)))
  rails.push(k.rod([-2.81,-.48,.39*d],[3.08,-.48,.39*d],.051,k.mat('#83d3ff',1,.73,.27)))
 }
 studyPart(anchor,'弹簧固定座','弹簧左端固定，只有右端随滑块运动。滑块偏离平衡位置的距离等于弹簧的形变量大小。')
 studyPart(rails,'水平导轨','导轨限定滑块沿水平直线往返。竖直方向支持力与重力平衡，水平方向只受弹簧的作用。')
 const center=.47,amplitude=1.36,left=-2.79
 const coil=k.tube(sample(208,t=>[4*t,.22*sin(t*full*12),.22*cos(t*full*12)]),.049,enamel(k,'#02e6ed',.19,.58))
 studyPart(coil,'理想轻弹簧','弹簧伸长时向左拉滑块，压缩时向右推滑块。形变量相同时，劲度系数 k 越大，弹力越大。')
 coil.position.x=left
 k.bind?.(coil,1,cycle(stiffness,4,36,4))
 const block=k.group(),shell=k.soft([.98,.85,1.06],enamel(k,'#f8761a',.16,.43),O,block,.081)
 studyPart(block,'振动滑块','点选滑块改变质量 m。劲度系数不变时，质量越大，振动周期越长。对照周期读数比较两次振动。')
 k.bind?.(shell,0,cycle(m,1,4))
 k.soft([1.017,.175,1.082],k.mat('#0a2143',1,.58,.22),O,block)
 for(const d of [-1,1]){
  k.rod([-.36,.29,.529*d],[.36,.29,.529*d],.014,k.basic(oLabel),block)
  k.rod([-.36,-.29,.529*d],[.36,-.29,.529*d],.014,k.basic(oLabel),block)
  for(const e of [-1,1])k.ball(.04,white,[.37*d,0,.543*e],block)
 }
 const zero=[center,-.48,.73]
 studyPart(k.rod([center,-.5,-.79],[center,-.5,.79],.015,k.basic(pLabel)),'平衡位置标线','滑块中心经过标线时，弹簧恢复原长，回复力和加速度均为零，滑块速率达到最大。')
 studyPart(ruling(k,sample(20,t=>[[center+amplitude*(2*t-1),-.5,.65],[center+amplitude*(2*t-1),-.5,.78]]),oLabel),'位移刻度','以平衡位置为零点，向右为正。每小格表示 0.01 米，滑块中心在最左端时位移为 −0.1 米。')
 const arrow=k.arrow(O,[1.47,0,0],enamel(k,pink,.56),.038)
 studyPart(arrow,'回复力箭头','回复力 F = −kx 始终指向平衡位置。每次演示中，箭头在两端最长，经过平衡位置时缩为零。')
 arrow.position.y=.78
 k.label('平衡位置',zero,pLabel)
 k.label('m = '+m+' kg',[0,.29,0],oLabel,block)
 k.label(step===3?'T ≈ '+round(period)+' s':step===1?'ω '+val(omega)+' rad/s':'k = '+stiffness+' N/m',[-1.98,.22,0],cLabel)
 k.tick(t=>{
  const phase=x(t*period)/A
  block.position.x=center+amplitude*phase
  coil.scale.x=(block.position.x-.49-left)/4
  arrow.position.x=block.position.x
  arrow.visible=abs(phase)>1e-5;arrow.rotation.y=phase>0?PI:0
  arrow.scale.x=abs(phase)
 })
}

function crystal(k,[n],step){
 const side=n===1?2.324:n===2?2.035:1.666,half=side/2,r=side*(step?.155:.119)
 k.view([.636,.592,.72,.41][step],[.381,.465,.29,.39][step],1.008)
 const amber=enamel(k,'#f8871a',.17,.34),teal=enamel(k,'#00ae97',.19,.29)
 const face=k.mat('#087568',1,.22,.29),cap=k.mat('#bc5a10',1,.23,.27)
 const wire=k.mat('#304650',1,.36,.32)
 // One eighth of a ball, including the three perpendicular cut faces.
 // SphereGeometry's first octant lies at (−x,+y,+z) before mirroring.
 const octant=new T.SphereGeometry(r,23,14,0,PI/2,0,PI/2)
 const quarter=(a,b)=>{
  const arc=sample(24,t=>plus(mul(a,r*cos(t*PI/2)),mul(b,r*sin(t*PI/2))))
  const geo=new T.BufferGeometry(),pts=[O,...arc]
  geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
  const tri=[];for(let i=1;i<pts.length-1;i++)tri.push(0,i,i+1)
  geo.setIndex(tri);geo.computeVertexNormals()
  return geo
 }
 const cut=step===1||step===3?[
  quarter([-1,0,0],[0,1,0]),quarter([0,1,0],[0,0,1]),quarter([0,0,1],[-1,0,0])
 ]:[]
 cap.side=face.side=T.DoubleSide
 const atom=new T.SphereGeometry(r,36,24)
 const dome=new T.SphereGeometry(r,36,20,0,full,0,PI/2)
 const flat=new T.CircleGeometry(r,36);flat.rotateX(-PI/2)
 const signs=[-1,1],lit=[]
 for(let i=0;i<n;i++){
  const shift=i-(n-1)/2,g=k.group([side*shift,0,0])
  k.bind(g,0,cycle(n,1,3))
  for(const d of signs)for(const e of signs){
   for(const axis of [0,1,2]){
    const a=[-half,half*d,half*e]
    if(axis===1)a.push(a.shift())
    if(axis===2)a.unshift(a.pop())
    const b=a.slice();b[(3-axis)%3]=half
    k.rod(a,b,.012,wire,g)
   }
  }
  const transparent=k.basic('#20b89d',.043)
  const boundary=k.mesh(new T.BoxGeometry(side,side,side),transparent,O,g)
  boundary.renderOrder=1
  if(step!==2)for(const x of signs)for(const y of signs)for(const z of signs){
   if(!step&&i>0&&x===-1)continue
   const p=mul([x,y,z],half),dot=k.group(p,g)
   dot.userData.assembly={name:'顶点原子',note:'顶点由八个晶胞共享，同一晶胞只计一个原子的八分之一。'}
   if(!step)k.mesh(atom,amber,O,dot)
   else{
    dot.scale.set(x,-y,-z)
    k.mesh(octant,amber,O,dot)
    for(const piece of cut)k.mesh(piece,cap,O,dot)
   }
   if(!i&&x===-1&&y===1&&z===1)k.label(step?'顶点 · 1/8':'顶点',O,oLabel,dot)
  }
  if(step!==1)for(const axis of [0,1,2])for(const d of signs){
   if(!step&&!axis&&d===-1&&i>0)continue
   const v=[0,0,0];v[axis]=d
   const dot=k.group(mul(v,half),g)
   dot.userData.assembly={name:'面心原子',note:'每个面心由两个相邻晶胞共享，一个晶胞计半个原子。'}
   if(!step)k.mesh(atom,teal,O,dot)
   else{
    dot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...v).negate())
    k.mesh(dome,teal,O,dot);k.mesh(flat,face,O,dot)
   }
   if(i===n-1&&axis===0&&d===1)k.label(step?'面心 · 1/2':'面心',O,cLabel,dot)
  }
  if(step===1&&i===0)k.label('顶点贡献 '+n+' 个',[half,-half,half],oLabel,g)
  if(step===2&&i===0)k.label('面心贡献 '+3*n+' 个',[-half,0,0],cLabel,g)
  if(step===3&&i===n-1)k.label('合计 '+4*n+' 个原子',[0,-half,half],white,g)
  lit.push({g,shift,transparent})
 }
 // Count sites on the front face without moving an atom off its lattice site.
 const q=half,z=half+r+.096
 for(const {g} of lit){
  if(step!==2)measure(k,[[-q,-q,z],[q,-q,z],[q,q,z],[-q,q,z],[-q,-q,z]],{parent:g,color:orange})
  if(step!==1)trace(k,t=>[1.31*r*cos(full*t),1.31*r*sin(full*t),z],{parent:g,color:cyan})
 }
 k.tick(t=>{
  const fraction=step?sin(PI*t)**2:0
  for(const {g,shift,transparent} of lit){
   g.position.x=shift*(side+.417*fraction)
   transparent.opacity=.024+.061*sin(PI*t)**2
  }
 })
 if(!step||step===2){octant.dispose();cap.dispose()}
 if(!step||step===1){dome.dispose();flat.dispose();face.dispose()}
 if(step)atom.dispose()
}
export const advancedModels={cosine,incline,capacitor,determinant,saddle,torus,spring,crystal}
