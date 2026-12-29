import * as T from 'three'
import {round,equal} from './courses.js'
import {advancedCalc as calc} from './advanced.js'
import {studyGeometry} from './college-models.js'
import {measure,trace} from './lesson-trace.js'
import {studyPart} from './study-part.js'
import {workshop} from './instrument-parts.js'

const {ruling,enamel,lens,lights,ruler,slate,spark,sheet}=studyGeometry
const {PI,sin,cos,max,min,abs}=Math,full=2*PI
const orange='#ff9c23',cyan='#05c6b5',pink='#ff3e75',white='#feffed',blue='#3e6aff'
const cLabel='#89fcff',oLabel='#ffd57d',pLabel='#ffa3bd'
const O=[0,0,0],mul=(v,k)=>v.map(x=>x*k),plus=(a,b)=>a.map((x,i)=>x+b[i])
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const cycle=(v,lo,hi,step=1)=>v+step>hi?lo:v+step
const val=x=>(equal(x)==='≈'?'≈ ':'')+round(x)

// RoundedBoxGeometry expands its BoxGeometry faces before rounding.
// Restore that same face-local indexing, retaining the UV and normal seams.
function indexPanels(root){
 let layout
 root.traverse(o=>{
  const geo=o.geometry
  if(geo?.type!=='BoxGeometry'||geo.index)return
  const {widthSegments:w,heightSegments:h,depthSegments:d}=geo.parameters
  layout??=new T.BoxGeometry(1,1,1,w,h,d)
  if(layout.index.count!==geo.attributes.position.count)return
  const indices=layout.index.array
  for(const [name,source] of Object.entries(geo.attributes)){
   const dest=new T.BufferAttribute(new Float32Array(layout.attributes.position.count*source.itemSize),source.itemSize)
   for(let j=0;j<indices.length;j++)dest.copyAt(indices[j],source,j)
   geo.setAttribute(name,dest)
  }
  geo.setIndex(layout.index)
 })
}

// Static copies live under their own assembly. Keep the original nodes
// on the picking layer, including each atom's individual section planes.
function fixedCopies(parent,nodes){
 if(nodes.length<2)return
 const batch=new T.InstancedMesh(nodes[0].geometry,nodes[0].material,nodes.length)
 batch.userData.helper=true
 batch.raycast=()=>{}
 parent.add(batch)
 // WebGL instances must have positive determinants. Apply a common
 // reflection to the batch instead of mirroring any of its instances.
 if(nodes[0].matrixWorld.determinant()<0)batch.scale.x=-1
 batch.updateWorldMatrix(true,false)
 const inv=batch.matrixWorld.clone().invert(),mat=new T.Matrix4()
 nodes.forEach((node,i)=>{
  batch.setMatrixAt(i,mat.multiplyMatrices(inv,node.matrixWorld))
  node.layers.set(1)
  node.userData.batchSource=true
 })
}

function frame(k,w,h,y,z=-.116){
 const parts=[k.soft([w,h,.095],k.mat('#20333b',.972,.36,.324),[0,y,z],undefined,.038)]
 const corner=enamel(k,cyan,.17,.56),back=k.mat('#344c5c',1,.58,.25)
 const pin=new T.CylinderGeometry(.042,.042,.179,12).rotateX(PI/2)
 for(const d of [-1,1]){
  const x=d*(w/2-.032),b=y+d*(h/2-.032)
  parts.push(k.soft([.061,h-.004,.081],back,[x,y,z+.018],undefined,.015),
   k.soft([w-.124,.061,.081],back,[0,b,z+.018],undefined,.015),
   k.soft([.173,h-.125,.056],back,[x-d*.064,y,z-.073],undefined,.022))
  for(const s of [-1,1]){
   const q=y+s*(h/2-.032)
   parts.push(k.rod([x,q,z+.059],[x-.22*d,q,z+.059],.013,corner),
    k.mesh(pin,corner,[x-d*.064,q-s*.067,z-.018]))
  }
 }
 k.root.updateMatrixWorld(true)
 const rows=new Map()
 for(const part of parts){
  if(!rows.has(part.geometry))rows.set(part.geometry,[])
  rows.get(part.geometry).push(part)
 }
 for(const row of rows.values())fixedCopies(k.root,row)
 indexPanels(k.root)
 return parts
}

function cosine(k,[a,theta],step){
 const {x,y,c}=calc.cosine(a,theta)
 const p=(x,y,z=0)=>[.57*x,.57*y-1.58,z],P=p(0,0),A=p(x,y),B=p(4,0)
 k.view([.19,.05,-.18,.02][step],[.14,.03,.15,.04][step],1.03)
 studyPart(frame(k,6.67,3.98,.12),'航线图板','把两艘船的航程画在同一平面内，图板的水平边与四千米航线平行。')
 const grid=[]
 for(let j=-5;j<=5;j++)grid.push([p(j,-.38,-.066),p(j,6.3,-.066)])
 for(let j=0;j<=6;j++)grid.push([p(-5.68,j,-.066),p(5.68,j,-.066)])
 studyPart(ruling(k,grid,'#4e8fff',.43),'千米方格网','横竖每格都表示一千米。两终点的横向和纵向距离可以分别对照方格估读。')
 // Clip the six-kilometre circle at the frame. Its centre stays at port.
 const arcInk=k.basic('#529dfb',.43)
 const ranges=[1,2,3,4,5,6].map(r=>{
  const cut=r===6?Math.acos(5.66/r):0
  const a=k.mesh(new T.TorusGeometry(.57*r,.005,5,96,PI-2*cut),arcInk,p(0,0,-.056))
  a.rotation.z=cut
  return a
 })
 studyPart(ranges,'等航程弧线','同一条弧上的点到港口等距。只改夹角时，青色终点到港口的距离保持不变。')
 const angle=theta*PI/180,markerZ=.055
 const sector=k.mesh(new T.CircleGeometry(.96*.57,48,0,angle),k.basic(orange,.38),p(0,0,-.031))
 const arc=k.mesh(new T.TorusGeometry(.96*.57,.015,8,48,angle),k.basic(white),p(0,0,markerZ))
 studyPart(sector,'航线夹角','扇形标出两船出发方向的夹角 θ。两段航程固定时，夹角越大，终点相距越远。')
 studyPart(arc,'夹角圆弧','以港口为圆心，从金色航线转到青色航线。白色圆弧标出转过的角度。')
 const water=sheet(k,[P,A,B],cyan,step>=2?.14:.08)
 water.position.z=-.042
 studyPart(water,'航程三角形','两条航线是已知的邻边，连接终点的边正对夹角，可以用余弦定理求长。')
 const bezel=new T.TorusGeometry(.16,.014,8,48)
 for(const [point,color] of [[A,cyan],[B,orange]]){
  const route=k.rod(P,point,.026,enamel(k,color))
  const dot=spark(k,plus(point,[0,0,markerZ]),color,.092)
  dot.children[0].scale.z=.25
  studyPart(k.mesh(bezel,k.basic(color),O,dot),'终点标记环','两个圆环的圆心分别是两船的终点。红线连接两圆心，表示两船的直线距离。')
  if(point===A)studyPart([route,dot],'可调航线','拖动青色终点可改变航程 a 和夹角 θ。这段航程的水平投影是 a cos θ。')
  else studyPart([route,dot],'基准航线','金色航线从港口向右延伸四千米。以港口为原点，金色终点的横坐标为 4。')
  if(point===A)k.dragXY?.(dot,(u,v)=>({0:Math.hypot(u,v+1.58)/.57,1:Math.atan2(max(v+1.58,0),u)*180/PI}))
 }
 const port=spark(k,p(0,0,markerZ),white,.065)
 port.children[0].scale.z=.35
 studyPart(port,'出发港口','两条航线从同一点出发。以港口为原点，向右为正，垂足在左侧时投影取负值。')
 studyPart(k.rod(A,B,.024,enamel(k,pink,.62)),'终点连线','红线的长度 c 是两船终点间的直线距离。由距离的平方求长度时取正平方根。')
 if(step>0){
  // Keep the projection, the perpendicular and the moving point on
  // distinct layers even when the projected endpoint is at the port.
  const h=.14,foot=p(x,0,h),leg=.17*.57,w=.012
  if(abs(x)>1e-8)studyPart(k.rod(p(0,0,.105),p(x,0,.105),.015,k.basic(cLabel)),'水平投影','从港口到垂足的有向长度为 x。两终点的水平坐标之差为 4 − x，求距离时要平方。')
  const corner=new T.Shape([[.013,leg-w],[leg-w,leg-w],[leg-w,0],[leg+w,0],[leg+w,leg+w],[.013,leg+w]]
   .map(([dx,dy])=>new T.Vector2(x>4?-dx:dx,dy)))
  const mark=new T.ExtrudeGeometry(corner,{depth:2*w,bevelEnabled:false}).translate(0,0,-w)
  studyPart([k.rod(foot,p(x,y,h),.013,k.basic(cLabel,.8)),k.mesh(mark,k.basic(white),foot)],'垂线与直角标','由青色终点向水平直线作垂线，直角标出垂足。垂线段长 a sin θ 是两终点的纵向距离。')
 }
 const mover=studyPart(spark(k,P,white,.05),'描线光点',step<2?'光点从港口沿青色航线走向终点，描出夹角的一条边。':'光点从青色终点移向金色终点，描出所求距离 c 对应的线段。')
 mover.children[0].scale.z=.55
 const move=t=>mover.position.set(...(step<2?p(t*x,t*y,.19):p(x+(4-x)*t,y*(1-t),.19)))
 move(0);k.tick(move)
 k.label('a = '+a+' km',A,cLabel);k.label('4 km',B,oLabel);k.label(theta+'°',P,white)
 if(step>=2)k.label('c '+val(c)+' km',mul(plus(A,B),.5),pLabel)

 // Print the same XY construction on the reverse. Back-face culling
 // keeps it out of the translucent front. Retain separate source meshes
 // for inspection but submit the stationary ink in one coloured batch.
 const assemblies=new Map(),vertices=[],colors=[],indices=[]
 k.root.traverse(o=>{
  const part=o.userData.assembly
  if(part)assemblies.set(part.name,part)
 })
 const ink=new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true})
 k.rearZ=-.184
 function print(name,color,z,...shapes){
  const positions=[],rgb=[],order=[],tint=new T.Color(color)
  for(const shape of shapes){
   const offset=positions.length/3,pos=shape.attributes.position
   for(let i=0;i<pos.count;i++){
    positions.push(pos.getX(i),pos.getY(i),z)
    rgb.push(tint.r,tint.g,tint.b)
   }
   for(const i of shape.index.array)order.push(i+offset)
   shape.dispose()
  }
  const source=k.mesh(colored(positions,rgb,order),ink)
  source.userData.assembly=assemblies.get(name)
  source.layers.set(1);source.userData.batchSource=true
  for(const i of order)indices.push(i+vertices.length/3)
  vertices.push(...positions);colors.push(...rgb)
 }
 function colored(pos,rgb,index){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(index)
  return geo
 }
 const stroke=([x,y],[u,v],width)=>new T.PlaneGeometry(Math.hypot(u-x,v-y),width)
  .rotateZ(Math.atan2(v-y,u-x)).translate((x+u)/2,(y+v)/2,0)
 const disc=([u,v],r)=>new T.CircleGeometry(r,24).translate(u,v,0)
 const lines=grid.map(([a,b])=>stroke([max(a[0],-3.08),a[1]],[min(b[0],3.08),b[1]],.008))
 print('千米方格网','#20465a',-.166,...lines)
 print('航线夹角','#694426',-.168,new T.CircleGeometry(.96*.57,40,0,angle).translate(...P))
 print('夹角圆弧',white,-.17,new T.RingGeometry(.53,.56,40,1,0,angle).translate(...P))
 for(const [name,point,color] of [['可调航线',A,cyan],['基准航线',B,orange]]){
  print(name,color,point===A?-.172:-.174,stroke(P,point,.049))
  print('终点标记环',color,-.182,new T.RingGeometry(.124,.153,32).translate(...point))
  print(name,color,k.rearZ,disc(point,.089))
 }
 print('终点连线',pink,-.176,stroke(A,B,.043))
 if(step>=2)print('终点连线',pink,k.rearZ,disc(mul(plus(A,B),.5),.052))
 if(step>0){
  const foot=p(x,0)
  const dashes=(start,end)=>{
   const count=Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])/.144)
   const at=i=>plus(mul(start,1-i/count),mul(end,i/count))
   return Array.from({length:count},(_,i)=>stroke(at(i+.14),at(i+.86),.023))
  }
  if(abs(x)>1e-8)print('水平投影',cLabel,-.178,...dashes(P,foot))
  const q=x+(x>4?-.17:.17),corner=p(q,.17)
  print('垂线与直角标',cLabel,-.18,...dashes(foot,A),stroke(p(x,.17),corner,.018),stroke(corner,p(q,0),.018))
 }
 print('出发港口',white,k.rearZ,disc(P,.077))
 const reverse=k.mesh(colored(vertices,colors,indices),ink)
 reverse.userData.helper=true
 const cursor=k.mesh(new T.RingGeometry(.049,.079,24),new T.MeshBasicMaterial({color:white,side:T.BackSide}))
 cursor.userData.assembly=mover.userData.assembly
 const follow=()=>cursor.position.set(mover.position.x,mover.position.y,k.rearZ-.003)
 follow();k.tick(follow)
}

// Fit the bearing to the actual facets of the axle. The same profile,
// inverted, carries the horizontal rails under the oscillator.
function bearingSeat(x,r,sides,width,height){
 const point=(dx,y)=>new T.Vector2(x+dx,y)
 const arch=sample(sides/2,t=>point(-r*cos(PI*t),r*sin(PI*t)))
 return new T.Shape([point(-width/2,0),...arch,point(width/2,0),
  point(width/2,height),point(-width/2,height)])
}

// Bearing axes under the deck are located in the inclined frame. Build
// the two uprights in world coordinates so the feet always land level.
function inclineStand(k,p,L,theta){
 const {group,cyl,box,soft,steel,black,pack}=p
 const steelwork=k.mat('#315491',1,.59,.27)
 const stand=group(),a=L/2-.22,s=sin(theta),c=cos(theta)
 const footY=-L/2*s-.13*c-.115
 const journals=[-a,a].map(t=>[t*c-.192*s,-t*s-.192*c])
 const [[lx,ly],[rx,ry]]=journals
 for(const z of [-.53,.53]){
  const top=[lx,ly,z],end=[rx,ry,z],heel=[lx,footY,z],toe=[rx,footY,z]
  sheet(k,[heel,top,end,toe],blue,.12,stand)
  k.rod(heel,top,.044,steelwork,stand)
  k.rod(toe,end,.044,steelwork,stand)
  k.rod(heel,toe,.032,steelwork,stand)
  k.rod(top,toe,.022,steelwork,stand)
  for(const [x,y] of journals){
   cyl('z',.061,.124,steelwork,[x,y,z],stand,.061,24)
   const sign=Math.sign(z)
   cyl('z',.046,.019,steel,[x,y,z+.0715*sign],stand,.046,20)
   cyl('z',.022,.009,black,[x,y,z+.0855*sign],stand,.022,6)
  }
 }
 const pivots=group(O,stand),radius=.035,sides=20
 pivots.rotation.z=-theta
 const seats=[-a,a].map(x=>bearingSeat(x,radius,sides,.123,.192-.13))
 for(const x of [-a,a])cyl('z',radius,.936,steel,[x,-.192,0],pivots,radius,sides)
 for(const z of [-.372,.372])p.shape(seats,.098,steelwork,[0,-.192,z],pivots,0)
 for(const [x] of journals){
  soft([.244,.074,1.238],steelwork,[x,footY-.037,0],stand,.022)
  for(const z of [-.475,.475])box([.219,.043,.258],black,[x,footY-.0955,z],stand)
 }
 indexPanels(stand)
 pack(stand)
 return stand
}

function incline(k,[degrees,m],step){
 if(step===3)k.frameTimes=[0,1]
 const {theta,along,normal,acc}=calc.incline(degrees,m),L=4.3
 k.view([-.32,.04,.13,-.21][step],[.17,.04,.13,.2][step],1.02)
 const ramp=k.group(),slide=k.group([0,.29,0],ramp)
 ramp.rotation.z=-theta
 const p=workshop(k)
 const end=[L/2*cos(theta),-L/2*sin(theta),0]
 const supports=inclineStand(k,p,L,theta)
 studyPart(supports,'斜面支架','两侧的直角三角形给出水平和竖直方向。改变坡度时，重力方向仍沿竖直边向下。')
 const arc=sample(36,t=>plus(end,[-.79*cos(theta*t),.79*sin(theta*t),.715]))
 const ref=plus(end,[0,0,.715])
 studyPart([k.tube(arc,.018,k.basic(oLabel)),ruling(k,[[ref,arc[0]],[ref,arc[36]]],oLabel)],'倾角标记','弧线标出坡面与水平面之间的夹角 θ。重力与它垂直于坡面的分量之间的夹角也是 θ。')
 const base=k.soft([L,.13,1.36],k.mat('#14386d',.91,.37,.19),[0,-.065,0],ramp,.024)
 k.bind?.(base,0,cycle(degrees,15,60,5))
 const rails=[-.63,.63].map(z=>k.rod([-L/2,0,z],[L/2,0,z],.018,k.basic(cyan),ramp))
 studyPart(rails,'坡面导向线','两条边线平行于滑块的运动方向。重力沿坡的分量就沿着边线指向坡底。')
 studyPart(ruling(k,sample(40,t=>[[L*(t-.5),.002,-.58],[L*(t-.5),.002,.58]]),blue,.7,ramp),'沿坡等距刻线','相邻刻线间距相等。滑块从静止开始加速，连续相等时间内经过的刻线越来越多。')
 const block=k.soft([.78,.476,.82],enamel(k,'#fa821b',.19),O,slide,.058)
 base.userData.assembly={name:'光滑斜面',note:'上表面限定滑块的运动方向，倾角增大时重力沿坡分量增大。'}
 k.bind?.(block,1,cycle(m,1,4))
 const fittings=k.group(O,slide),belt=k.mat('#122854',1,.64,.25)
 const shoe=k.soft([.787,.052,.825],p.steel,[0,-.264,0],slide,.015)
 const body=[block,shoe,fittings]
 k.soft([.8,.11,.841],belt,O,fittings,.023)
 k.soft([.676,.052,.696],belt,[0,.264,0],fittings,.024)
 const edge=k.basic(oLabel)
 for(const z of [-1,1]){
  for(const side of [-1,1]){
   k.rod([-.32,side*.15,.416*z],[.32,side*.15,.416*z],.009,edge,fittings)
   p.cyl('z',.034,.015,p.steel,[.29*side,0,.428*z],fittings,.034,16)
   p.cyl('z',.017,.005,p.black,[.29*side,0,.438*z],fittings,.017,6)
   p.cyl('y',.038,.009,p.steel,[.235*side,.2945,.245*z],fittings,.038,16)
  }
 }
 indexPanels(ramp)
 p.pack(fittings)
 k.bind?.(fittings,1,cycle(m,1,4))
 k.bind?.(shoe,1,cycle(m,1,4))
 studyPart(body,'斜面滑块','支持力与斜面垂直。没有摩擦时，沿斜面的加速度是 g sin θ，与质量无关。')
 // Project the force construction just outside the near edge. The former
 // z plane intersected the deck whenever an arrow pointed into the slope.
 const start=[0,0,.775],length=1.49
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
  for(const [x,y] of arrows)measure(k,[[0,0,.902],[x,y,.902]],{parent:slide,radius:.061})
 }
 k.tick(t=>{if(step===3)slide.position.x=1.12*(2*t*t-1)})
}

// Four individually selectable rails meet at the corner bisectors. The
// oval section leaves a positive inner bend radius even on the tight turn.
function plateRail(half,corner){
 const bend=corner-.018,straight=half-corner,steps=4,sides=12
 const geo=new T.CylinderGeometry(.018,.018,2*straight,sides,2*steps+1,true).rotateX(PI/2)
 geo.scale(1,.022/.018,1)
 const {position,normal}=geo.attributes
 for(let i=0;i<position.count;i++){
  const j=Math.floor(i/(sides+1)),side=j<=steps?1:-1
  const angle=side*(steps-min(j,2*steps+1-j))*PI/(4*steps)
  const radius=bend+position.getX(i),nx=normal.getX(i)
  position.setXYZ(i,radius*cos(angle)-bend,position.getY(i),side*straight+radius*sin(angle))
  normal.setXYZ(i,nx*cos(angle),normal.getY(i),nx*sin(angle))
 }
 return geo
}

function capacitor(k,[A,d],step){
 const {side,pf}=calc.capacitor(A,d),size=side*.207,y=d*.29
 k.view([.47,.31,.73,.44][step],[.34,.83,.16,.38][step],.99)
 const arrows=[],terminals=[],edges=[],field=k.basic(oLabel),ink=k.basic(white),thickness=.113
 const contact=enamel(k,'#ffd27e',.083,.72),insulator=k.mat('#173746')
 // A blind brass socket bears directly on the outer plate. Its stem
 // passes through the insulating ferrule with radial clearance.
 const turn=profile=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64)
 const socket=turn([[0,0],[.062,0],[.062,.036],[.073,.04],[.078,.046],
  [.078,.097],[.068,.109],[.044,.109],[.038,.103],[.038,.041],[.032,.035],[0,.035]])
 const collar=turn([[.063,0],[.129,0],[.134,.004],[.126,.023],[.111,.035],
  [.067,.035],[.063,.031],[.063,0]])
 const cornerRadius=.042,rail=plateRail(size/2,cornerRadius)
 for(const s of [-1,1]){
  const col=s>0?pink:cyan,board=k.group([0,s*(y+thickness/2),0])
  if(s>0)studyPart(board,'正极板','上板带正电。点选板面可同步改变两板的正对面积。保持板间距不变，正对面积加倍，电容也加倍。')
  else studyPart(board,'负极板','下板带负电，电荷量的绝对值与上板相等。点选下板可调节板间距。保持面积不变，间距加倍，电容减半。')
  const slab=k.soft([size,thickness,size],k.mat(s>0?'#ff3065':'#166ffd',s>0?.38:.72,.36,.21),O,board,cornerRadius)
  k.bind?.(slab,s>0?0:1,s>0?cycle(A,100,400,50):cycle(d,1,4))
  const post=k.group([0,s*thickness/2,-size*.38],slab)
  terminals.push(post)
  if(s<0)post.rotation.x=PI
  k.mesh(collar,insulator,O,post)
  k.mesh(socket,contact,O,post)
  const segments=[],surface=s*(thickness/2+.002)
  // Stop the two grid lines crossing the ferrule at its outer edge.
  const z=post.position.z,clearance=.134
  for(let i=-2;i<=2;i++){
   const u=i*size/5,h=size/2-.027
   if(abs(u-z)<clearance){
    const x=Math.sqrt(clearance**2-(u-z)**2)
    segments.push([[-h,surface,u],[-x,surface,u]],[[x,surface,u],[h,surface,u]])
   }else segments.push([[-h,surface,u],[h,surface,u]])
   if(i===0)segments.push([[u,surface,-h],[u,surface,z-clearance]],[[u,surface,z+clearance],[u,surface,h]])
   else segments.push([[u,surface,-h],[u,surface,h]])
  }
  studyPart(ruling(k,segments,col,.5,board),'正对面积网格','两板正对部分的面积 A 只算一次。面积从平方厘米换成平方米要除以一万。')
  // An inlaid cross has one continuous outline on either face.
  const signs=[],edge=k.basic(col)
  const outline=s>0?[[-5,-1],[-1,-1],[-1,-5],[1,-5],[1,-1],[5,-1],[5,1],[1,1],[1,5],[-1,5],[-1,1],[-5,1]]:
   [[-5,-1],[5,-1],[5,1],[-5,1]]
  const stamp=new T.ExtrudeGeometry(new T.Shape(outline.map(([a,b])=>new T.Vector2(a*.02,b*.02))),
   {depth:thickness-.002,bevelEnabled:false}).center().rotateX(PI/2)
  for(const e of [-1,1]){
   const h=size/2-.018
   const side=k.mesh(rail,edge,[h*e,0,0],board),end=k.mesh(rail,edge,[0,0,h*e],board)
   side.rotation.y=e<0?PI:0
   end.rotation.y=-e*PI/2
   edges.push(side,end)
   for(const t of [-1,1]){
    const corner=[size*.39*e,0,size*.39*t]
    signs.push(k.mesh(stamp,ink,corner,slab))
    k.glow(plus(corner,[0,.067,0]),col,.69,board)
   }
  }
  studyPart(signs,'极性标志','加号和减号分别标明两块极板所带电荷的正负，符号个数不表示电荷量。')
  k.label(s>0?'正极板 +':'负极板 −',[s*size/2,0,0],s>0?pLabel:cLabel,board)
 }
 studyPart(terminals,'接线柱','两只金色接线柱分别连到正、负极板。计算电容时，电压取两端之间的电势差，电荷量取一块极板带电量的绝对值。')
 studyPart(edges,'极板边框','从上方看，两圈边框完全对齐。它们围出的正方形是两板的重叠区域，边长加倍时，正对面积变为原来的四倍。')
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const x=i*.255*size,z=j*.255*size
  arrows.push(k.arrow([x,y-.028,z],[x,-y+.028,z],field,.021))
 }
 studyPart(arrows,'电场方向','忽略边缘效应时，板间电场垂直极板，从正极板指向负极板。箭头的脉动只为突出方向。')
 if(step===2){
  const x=size*.5+.19,z=size*.5
  const gauge=[k.rod([x,y,z],[x,-y,z],.014,white)]
  for(const s of [-1,1])gauge.push(k.rod([x-.179,y*s,z],[x+.14,y*s,z],.015,white))
  for(let j=1;j<d;j++)gauge.push(k.rod([x-.052,.58*j-y,z],[x+.052,.58*j-y,z],.011,white))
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
 const board=studyPart(slate(k,5.32,3.44,s/2,-.055),'向量坐标板','底板每格的边长代表半个单位。图形缩放时，可用白色单位正方形校准长度。')
 // Support the graduated face and register its end rails on the underside.
 const rim=k.mat('#304b59',1,.47,.32),foot=k.mat('#172a36')
 k.soft([5.236,.013,3.356],rim,[0,-.007,0],board,.006)
 for(const sign of [-1,1]){
  const rail=k.soft([.228,.079,3.303],rim,[sign*2.419,-.136,0],board,.023)
  studyPart(rail,'坐标板托梁','两根托梁平行于纵轴。旋转图板后，可以沿托梁辨认纵坐标的方向。')
  for(const j of [-1,1])studyPart(k.cyl(.101,.087,.042,foot,[sign*2.419,-.1965,j*1.463],board),
   '坐标板支脚','四个支脚承托两根托梁，使坐标板保持水平。俯视坐标板可以直接比较两个图形的面积。')
 }
 indexPanels(board)
 k.view([.12,.19,.02,-.09][step],[1.05,.91,1.36,1.26][step],1.08)
 const ua=[s,0,0],va=[0,0,-s],diag=plus(ua,va)
 const unit=ruling(k,[[O,ua],[ua,diag],[diag,va],[va,O]],white,.87,g)
 unit.position.y=-.059
 studyPart(unit,'单位正方形','从同一顶点出发的两条单位边代表标准基向量。它们张成的正方形面积为 1。')
 const col=det<0?pink:det>0?cyan:orange
 if(area>0){
  const zone=sheet(k,[O,u,C,v],col,.32,g)
  zone.position.y=-.047
  studyPart(zone,'变换后的区域','两列向量张成平行四边形，面积为 |2d − b|。当两列向量共线时，区域退化为线段。')
  const lines=[]
  for(let j=1;j<6;j++){
   const a=mul(u,j/6),b=mul(v,j/6)
   lines.push([a,plus(a,v)],[b,plus(b,u)])
  }
  const grid=ruling(k,lines,col,.87,g)
  grid.position.y=-.04
  studyPart(grid,'变换后的网格','将单位正方形的两边各六等分后再变换，原来的小方格变成面积相等的小平行四边形。')
 }
 // Identical columns share a centre line. Split the profiles, not the
 // vectors, so both colours remain visible with the same exact endpoint.
 const shared=!area&&d===1
 function stroke(from,vec,color,side,head){
  const len=Math.hypot(vec[0],vec[2]),end=len-.228
  const width=head?.038:!area?.061:.018
  const left=shared&&side<0?0:1,right=shared&&side>0?0:1
  const outline=head?[[0,width],[end,width],[end,.11],[len,0],[end,-.11],[end,-width],[0,-width]]:
   [[0,width],[len,width],[len,-width],[0,-width]]
  const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y*(y>0?left:right))))
  // The two translated strokes meet in projection at u + v. Draw
  // each above the grid and below both vector bodies, without overlap.
  const depth=head?.024:.004
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).rotateX(-PI/2)
  const line=k.mesh(geo,head?enamel(k,color):k.basic(color,.82),
   [from[0],(head?side*.014:-.034+side*.003)-depth/2,from[2]],g)
  line.rotation.y=Math.atan2(-vec[2],vec[0])
  return line
 }
 studyPart(stroke(v,u,orange,1,false),'第一列平移边','把 u 的起点移到 v 的终点。金色补边与 u 等长、同向，终点是 v + u。')
 studyPart(stroke(u,v,cyan,-1,false),'第二列平移边','把 v 的起点移到 u 的终点。青色补边与 v 等长、同向，两条补边在 u + v 处相遇。')
 studyPart(stroke(O,u,orange,1,true),'第一列向量','横向单位向量变成 u = (2, 1)。按先 u 后 v 的顺序计算行列式，交换顺序会使行列式变号。')
 studyPart(stroke(O,v,cyan,-1,true),'第二列向量','纵向单位向量变成 v = (b, d)。结合第一列向量 u，行列式为 2d − b。')
 const tip=spark(k,plus(v,[0,.055,0]),cLabel,.078,g)
 tip.children[0].scale.y=.3
 studyPart(tip,'第二列向量端点','点选青色端点可让 d 变号，b 保持不变。端点落在直线 y = x/2 上时，两列向量共线。')
 k.bind?.(tip,1,-d)
 k.label('u = (2, 1)',u,oLabel,g);k.label('v = ('+b+', '+d+')',v,cLabel,g)
 if(step>0)k.label(step===1?'u + v':step===2?'det = '+det:'面积 '+area,C,det<0?pLabel:oLabel,g)
 const pen=studyPart(spark(k,O,white,.057,g),'定向描边点','从原点出发，依次经过 u、u + v、v 再回到原点。行列式为零时，光点沿同一直线往返。')
 pen.children[0].scale.y=.5
 const path=[O,u,C,v,O].map(([x,,z])=>new T.Vector3(x,.115,z))
 pen.position.copy(path[0])
 k.tick(t=>{
  const i=min(3,Math.floor(t*4)),w=t*4-i
  pen.position.lerpVectors(path[i],path[i+1],w)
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
 const fixedX=[],fixedY=[]
 for(let i=-6;i<=6;i++)for(let j=0;j<count;j++){
  const a=i/4,b=-1.5+3*j/count,next=b+3/count
  // In the last view both origin sections have their own opaque ribs.
  if(step===3&&a===0)continue
  if(a!==x)fixedX.push([p(a,b),p(a,next)])
  if(a!==y)fixedY.push([p(b,a),p(next,a)])
 }
 studyPart(ruling(k,fixedX,'#afffff',.48),'等横坐标网线','每条网线上的 x 相同。沿线改变 y，在 y = 0 时高度最大，向两端走高度下降。')
 studyPart(ruling(k,fixedY,'#afffff',.48),'等纵坐标网线','每条网线上的 y 相同。沿线改变 x，在 x = 0 时高度最小，向两端走高度上升。')
 const u=t=>p(3*t-1.5,y),v=t=>p(x,3*t-1.5)
 // Parameterise by the varying coordinate, so the cross-section rings
 // land on actual mesh vertices, including the intersection and extrema.
 function rib(fn,r,color){
  const path=new T.Curve()
  path.getPoint=path.getPointAt=(t,out=new T.Vector3())=>out.fromArray(fn(t))
  path.getTangentAt=path.getTangent
  const sides=12,tube=new T.TubeGeometry(path,count,r,sides)
  const index=Array.from(tube.index.array),last=count*(sides+1)
  for(let j=1;j<sides-1;j++)index.push(0,j,j+1,last,last+j+1,last+j)
  tube.setIndex(index)
  return k.mesh(tube,k.basic(color),O)
 }
 const xCurve=rib(u,step===0?.044:.032,orange)
 const yCurve=rib(v,step===1?.044:.032,cLabel)
 studyPart(xCurve,'开口向上截线','固定 y，让 x 变化，截线在 x = 0 处最低。点选金色截线改变 y，可以比较最低点的高度。')
 studyPart(yCurve,'开口向下截线','固定 x，让 y 变化，截线在 y = 0 处最高。点选青色截线改变 x，可以比较最高点的高度。')
 k.bind?.(xCurve,1,cycle(y,-1.5,1.5,.5));k.bind?.(yCurve,0,cycle(x,-1.5,1.5,.5))
 if(step<2){
  const plane=step===0?(u,w)=>p(u,y,w):(u,w)=>p(x,u,w)
  const corners=[plane(-1.5,-2.46),plane(1.5,-2.46),plane(1.5,2.46),plane(-1.5,2.46)]
  const cut=sheet(k,corners,step===0?orange:cyan,.13)
  ruling(k,corners.map((a,j)=>[a,corners[(j+1)%4]]),step===0?oLabel:cLabel,.76,cut)
  if(step===0)studyPart(cut,'固定纵坐标截面','这个竖直平面内所有点的 y 相同。它与马鞍面相交，得到沿 x 方向的截线。')
  else studyPart(cut,'固定横坐标截面','这个竖直平面内所有点的 x 相同。它与马鞍面相交，得到沿 y 方向的截线。')
 }
 const point=p(x,y),label='('+x+', '+y+', '+z+')'
 studyPart(spark(k,point,white,.088),'截线交点','交点同时位于两条抛物线上。把 x 和 y 分别平方，再用前者减去后者，就得到交点的高度。')
 if(step===3){
  const A=t=>p(t*3-1.5,0),B=t=>p(0,t*3-1.5)
  if(y!==0)studyPart(rib(A,.018,white),'过原点的上弯线','在 y = 0 的平面上，高度为 x²。从原点沿 x 轴正向或负向离开，高度都上升。')
  if(x!==0)studyPart(rib(B,.018,white),'过原点的下弯线','在 x = 0 的平面上，高度为 −y²。从原点沿 y 轴正向或负向离开，高度都下降。')
  k.label('鞍点 O',O,white)
  const origin=x===0&&y===0?k.mesh(new T.TorusGeometry(.151,.013,6,32),k.basic(white),O):spark(k,O,white,.068)
  if(origin.isMesh)origin.rotation.x=-PI/2
  studyPart(origin,'鞍点','原点沿 x 方向是最低点，沿 y 方向却是最高点。它附近既有更高的点，也有更低的点。')
 }else{
  k.label('y = '+y,u(.06),oLabel)
  k.label('x = '+x,v(.91),cLabel)
 }
 k.label(label,point,white)
 const cursor=studyPart(spark(k,O,white,.047),'截线追踪点',step===1?'光点沿固定 x 的截线移动，经过 y = 0 时由上升转为下降。':
  step===3?'光点沿 y = 0 的截线移动。在原点处高度最低，沿另一方向的截线看，原点却是最高点。':'光点沿固定 y 的截线移动，经过 x = 0 时由下降转为上升。')
 // The loop stays normal to the tangent. It can still be seen as the
 // smaller cursor passes through the larger fixed intersection marker.
 const ring=k.mesh(new T.TorusGeometry(.11,.012,6,32),k.basic(white),O,cursor)
 studyPart(ring,'截线跟踪环','圆环的中心沿抛物线移动，环面始终垂直于曲线在该点的切线。经过最高点或最低点时，圆环竖直。')
 const axis=new T.Vector3(0,0,1),tangent=new T.Vector3()
 const move=t=>{
  const q=3*t-1.5
  cursor.position.fromArray(step===1?v(t):step===3?p(q,0):u(t))
  if(step===1)tangent.set(0,-1.25*q,-1.28)
  else tangent.set(1.28,1.25*q,0)
  ring.quaternion.setFromUnitVectors(axis,tangent.normalize())
 }
 move(0);k.tick(move)
}

function torus(k,[R,r],step){
 const {volume}=calc.torus(R,r)
 const s=2.56/(R+r),a=R*s,b=r*s
 k.frameRings=[[a+b+.026,0],[a,b+.026],[a,-b-.026]]
 k.view([.46,.77,.09,.29][step],[.56,.38,.99,.57][step],1.04)
 // Rotating the local XY torus by −π/2 makes the world Y axis the rotation axis.
 // Match the disk, its rim and both translucent surfaces at every section.
 // The extra meridian keeps the skin closed even in the final partial cell.
 const rows=72,cols=128
 const shell=new T.TorusGeometry(a,b,rows,step===3?cols:cols+1)
 const skin=lens(k,shell,'#0ad8ff',.75,k.root,[28,14])
 studyPart(skin,'圆环体表面','圆盘边界旋转一周，形成圆环体的表面。转轴到表面最近的距离为 R − r，最远为 R + r。')
 skin.rotation.x=-PI/2
 k.bind?.(skin,0,cycle(R,3,5))
 studyPart(k.ring(a,.017,k.basic(orange)),'圆心轨迹','圆心始终与轴相距 R，转一周走过的路程就是这个大圆的周长 2πR。')
 studyPart(k.arrow([0,-1.46,0],[0,1.78,0],enamel(k,'#b496ff'),.024),'旋转轴','转轴与圆盘在同一平面内。由于 R 大于 r，转轴位于圆盘外，旋转后中间留有通孔。')
 const g=k.group(),D=[a,0,0],slice=k.mesh(new T.CircleGeometry(b,rows),k.basic(orange,.57),D,g)
 studyPart(slice,'旋转圆盘','实心圆盘的面积为 πr²。点选圆盘改变 r，观察圆环管身的粗细怎样变化。')
 k.bind?.(slice,1,cycle(r,1,2,.5))
 const edge=k.mesh(new T.TorusGeometry(b,.026,12,rows),k.basic(oLabel),D,g)
 studyPart(edge,'圆盘边界','这条圆周围出旋转前的截面。求圆环体体积时，需要计算圆周所围的面积。')
 const arm=studyPart(k.group(O,g),'圆心到轴的垂线','这段垂线的长度 R 是圆心轨迹的半径。截面面积不变时，体积与 R 成正比。')
 k.rod(O,D,.025,enamel(k,orange),arm)
 const right=k.basic(oLabel)
 k.rod([.16,0,0],[.16,.16,0],.011,right,arm)
 k.rod([.16,.16,0],[0,.16,0],.011,right,arm)
 studyPart(k.rod(D,[a,b,0],.024,k.basic(white),g),'圆盘半径','从圆心到圆周的白线长 r。保持圆心轨迹不变，体积随 r 的平方成正比地变化。')
 studyPart(spark(k,D,oLabel,.089,g),'圆盘形心','圆盘的形心就在圆心。应用帕普斯体积定理时，要跟踪这个点绕轴一周走过的路程。')
 const ramp=step===3?shell:new T.TorusGeometry(a,b,rows,cols).deleteAttribute('uv')
 const shade=k.mat('#1485ff',step===3?.46:.28,.31,.25)
 shade.forceSinglePass=true
 const sweep=k.mesh(ramp,shade)
 studyPart(sweep,'圆盘扫过区域',step===3?'圆盘旋转整周扫出圆环体。圆盘面积乘以形心走过的路程得到体积 2π²Rr²。':'蓝色部分标出圆盘已经扫过的范围。转过半周时，扫出的体积恰好是整个圆环体的一半。')
 sweep.rotation.x=-PI/2
 const start=step===3?null:k.mesh(slice.geometry,k.basic('#76c9ff',.21),D)
 // The final column can stop anywhere between samples. Reconstruct the
 // previous one from the first meridian before a seek in either direction.
 function meridian(geo,j,t){
  const {position,normal,uv}=geo.attributes
  const x=cos(full*t),y=sin(full*t),stride=geo.parameters.tubularSegments+1
  for(let row=0;row<=rows;row++){
   const i=row*stride
   position.setXY(i+j,x*position.getX(i),y*position.getX(i))
   normal.setXY(i+j,x*normal.getX(i),y*normal.getX(i))
   uv?.setX(i+j,t)
  }
 }
 const rest=j=>j===cols?1-.5/cols:j/cols
 const dynamic=start?[...Object.values(shell.attributes),...Object.values(ramp.attributes)]:[]
 let partial=0
 if(start){
  start.userData.assembly=sweep.userData.assembly
  // Order complete sections together so the animated draw range cannot
  // expose a strip of triangles past the moving disk.
  const order=[]
  for(let col=0;col<cols;col++)for(let row=0;row<rows;row++){
   const i=(row*cols+col)*6
   for(let n=0;n<6;n++)order.push(ramp.index.array[i+n])
  }
  ramp.setIndex(order)
  for(let j=1;j<=cols;j++)meridian(shell,j,rest(j))
  for(const attr of dynamic)attr.setUsage(T.DynamicDrawUsage)
  ramp.setDrawRange(0,0)
  start.visible=false
 }else ramp.setDrawRange(0,ramp.index.count)
 k.label('R = '+R+' cm',mul(D,.48),oLabel,g);k.label('r = '+r+' cm',[a,b,0],white,g)
 if(step>1)k.label(step===2?'圆心走过 2πR':'V ≈ '+round(volume)+' cm³',[-a,0,0],cLabel)
 k.tick(t=>{
  g.rotation.y=full*t
  if(!start)return
  const end=Math.ceil(cols*t)
  if(partial&&partial!==end){
   meridian(ramp,partial,partial/cols)
   meridian(shell,partial,rest(partial))
  }
  if(end){
   meridian(ramp,end,t)
   meridian(shell,end,t===1?rest(end):t)
  }
  partial=end
  for(const attr of dynamic)attr.needsUpdate=true
  ramp.setDrawRange(0,end*rows*6)
  start.visible=t>0&&t<1
  start.material.opacity=.21*min(1,100*t,100*(1-t))
 })
}

// A circular section swept in the normal plane of a 12-turn helix.
// Reuse the mesh and its index. Scaling the finished tube along X would
// squeeze its wire and move its end rings off the anchor pins.
function springWire(k,cable){
 const turns=12,rows=turns*24,sides=8,r=.22,wire=.033,angle=turns*full
 const geo=new T.BufferGeometry(),index=[]
 const buffer=()=>new T.BufferAttribute(new Float32Array((rows+1)*sides*3),3).setUsage(T.DynamicDrawUsage)
 const vertices=buffer(),normals=buffer()
 const circle=sample(sides,t=>[cos(full*t),sin(full*t)])
 const path=sample(rows,t=>[t,sin(angle*t),cos(angle*t)])
 for(let i=0;i<rows;i++)for(let j=0;j<sides;j++){
  const a=i*sides+j,b=i*sides+(j+1)%sides
  index.push(a,b,a+sides,b,b+sides,a+sides)
 }
 geo.setIndex(index)
 geo.setAttribute('position',vertices)
 geo.setAttribute('normal',normals)
 const coil=k.mesh(geo,cable,O)
 geo.boundingBox=new T.Box3()
 geo.boundingSphere=new T.Sphere()
 let previous
 function setSpan(length){
  if(previous===length)return
  previous=length
  const pitch=length/angle,n=Math.hypot(pitch,r),u=r/n,v=pitch/n
  for(let i=0;i<=rows;i++){
   const [t,sy,cz]=path[i]
   for(let j=0;j<sides;j++){
    const [a,b]=circle[j],h=i*sides+j
    const nx=b*u,ny=sy*a-cz*b*v,nz=cz*a+sy*b*v
    vertices.setXYZ(h,t*length+nx*wire,r*sy+ny*wire,r*cz+nz*wire)
    normals.setXYZ(h,nx,ny,nz)
   }
  }
  vertices.needsUpdate=normals.needsUpdate=true
  // The helix fits inside this cylinder for every pitch. Avoid scanning
  // the entire dynamic buffer again for each bounding volume every frame.
  const radial=r+wire+1e-6,pad=u*wire+1e-6
  geo.boundingBox.min.set(-pad,-radial,-radial)
  geo.boundingBox.max.set(length+pad,radial,radial)
  geo.boundingSphere.center.set(length/2,0,0)
  geo.boundingSphere.radius=Math.hypot(length/2+pad,radial)
 }
 return {coil,setSpan}
}

// Each eye wraps around a shouldered pin, leaving room for the wire
// between its head and the centre boss. The complete right seat moves.
function springSeat(p,parent,x){
 const {group,cyl,ring,steel,black,chrome,pack}=p
 const seat=group([x,0,0],parent),pinX=.109
 cyl('x',.18,.045,steel,[.0225,0,0],seat,.153,32)
 cyl('x',.105,.111,black,[.1005,0,0],seat,.089,24)
 cyl('z',.035,.444,steel,[pinX,0,.033],seat,.035,24)
 for(const sign of [-1,1]){
  const z=sign>0?.267:-.201
  cyl('z',.058,.024,chrome,[pinX,0,z],seat,.058,24)
  cyl('z',.029,.007,black,[pinX,0,z+sign*.0155],seat,.029,6)
 }
 // Keep the coil endpoint at .18 while clearing both backing faces.
 ring('z',.18-pinX,.033,p.cable,[pinX,0,.22],seat,40)
 pack(seat)
 return seat
}

// Fill above and below the belt, following its rolled edge up to the
// slider wall. A rectangular shim would cut through that edge.
function springBacking(p,band,wall,depth){
 const pos=band.geometry.attributes.position,edge=new Map()
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i)
  if(x<0&&y>0&&abs(pos.getZ(i)-depth)<1e-6)edge.set(x,y)
 }
 const rim=[...edge].sort(([a],[b])=>a-b).map(([x,y])=>new T.Vector2(x,y))
 const end=rim.findIndex(q=>q.x>=wall),last=rim[end-1]
 rim[end].lerp(last,(rim[end].x-wall)/(rim[end].x-last.x))
 rim.length=end+1
 rim.push(new T.Vector2(wall,.188),new T.Vector2(rim[0].x,.188))
 const pads=[1,-1].map(d=>new T.Shape(rim.map(q=>new T.Vector2(q.x,d*q.y))))
 p.shape(pads,.376,band.material,O,band.parent,0)
}

function spring(k,[m,stiffness],step){
 k.grounded=true
 const {A,period,x,omega}=calc.spring(m,stiffness)
 k.view([.21,-.24,.09,.01][step],[.32,.38,.17,.08][step],1.05)
 const p=workshop(k),desk=slate(k,6.33,1.79,.41,-.54)
 // The eight fixed corner strokes have the same unlit finish.
 const strokes=desk.children.filter(o=>o.isMesh&&o.material.isMeshBasicMaterial&&!o.material.transparent)
 for(const o of strokes.slice(1)){
  o.material.dispose()
  o.material=strokes[0].material
 }
 p.pack(desk)
 p.cable=enamel(k,'#02e6ed',.19,.58)
 const under=k.group([0,-.0965,0],desk)
 const anchor=k.group(),rails=[],bearers=k.group()
 const mount=k.mat('#1a4bb1',1,.6,.26),rail=k.mat('#83d3ff',1,.73,.27),line=k.basic(cyan)
 const stations=[-2.429,-1.631,-.54,.68,1.631,2.823],radius=.0365
 const profile=bearingSeat(0,radius,12,.118,.0535)
 const saddle=new T.ExtrudeGeometry(profile,{depth:.163,bevelEnabled:false})
 saddle.translate(0,0,-.163/2).rotateY(PI/2).rotateX(PI)
 const saddles=new T.InstancedMesh(saddle,p.steel,2*stations.length)
 bearers.add(saddles)
 let index=0
 k.soft([.256,1.224,1.37],mount,[-2.91,.1015,0],anchor,.027)
 k.soft([.448,.043,1.486],p.steel,[-2.828,-.532,0],anchor,.014)
 for(const d of [-1,1]){
  k.rod([-2.778,-.4,.578*d],[-2.778,.637,.578*d],.013,line,anchor)
  p.cyl('y',.058,.026,p.black,[-2.67,-.4975,d*.572],anchor,.054,20)
  p.cyl('y',.029,.006,p.chrome,[-2.67,-.4815,d*.572],anchor,.029,6)
  k.soft([5.996,.077,.13],p.black,[0,-.0385,d*.617],under,.022)
  for(const e of [-1,1]){
   p.cyl('y',.154,.069,p.steel,[e*2.789,-.1115,d*.617],under,.133,24)
   p.cyl('y',.156,.051,p.rubber,[e*2.789,-.1715,d*.617],under,.156,24)
  }
  // Both rails land on saddles, below a pair of flat sliding shoes.
  rails.push(k.rod([-2.515,-.5,.39*d],[2.956,-.5,.39*d],radius,rail))
  for(const x0 of stations)saddles.setMatrixAt(index++,new T.Matrix4().makeTranslation(x0,-.5,.39*d))
  for(const x0 of [-2.556,2.997]){
   k.soft([.082,.166,.192],mount,[x0,-.4705,.39*d],bearers,.007)
   p.cyl('y',.033,.014,p.steel,[x0,-.3805,.39*d],bearers,.03,16)
  }
 }
 p.pack(under);p.pack(anchor);p.pack(bearers)
 studyPart(desk,'水平实验台','台面固定，提供观察滑块往返运动的参照。模型忽略摩擦和阻尼，振幅保持不变。')
 rails.push(bearers)
 const leftSeat=springSeat(p,anchor,-2.782)
 studyPart(anchor,'弹簧固定座','弹簧左端固定，只有右端随滑块运动。滑块偏离平衡位置的距离等于弹簧的形变量大小。')
 studyPart(rails,'水平导轨','导轨限定滑块沿水平直线往返。竖直方向支持力与重力平衡，水平方向只受弹簧的作用。')
 const center=.47,amplitude=1.36,left=leftSeat.position.x+.18
 const {coil,setSpan}=springWire(k,p.cable)
 studyPart(coil,'理想轻弹簧','弹簧伸长时向左拉滑块，压缩时向右推滑块。形变量相同时，劲度系数 k 越大，弹力越大。')
 coil.position.x=left
 k.bind?.(coil,1,cycle(stiffness,4,36,4))
 const block=k.group(),shell=k.soft([.98,.85,1.06],enamel(k,'#f8761a',.16,.43),O,block,.081)
 studyPart(block,'振动滑块','点选滑块改变质量 m。劲度系数不变时，质量越大，振动周期越长。对照周期读数比较两次振动。')
 k.bind?.(shell,0,cycle(m,1,4))
 const details=k.group(O,block),belt=k.mat('#0a2143',1,.58,.22),trim=k.basic(oLabel)
 const band=k.soft([1.017,.175,1.082],belt,O,details,.028)
 springBacking(p,band,-.98/2,1.082/2-.028)
 const rightSeat=leftSeat.clone()
 rightSeat.position.x=-.5085
 rightSeat.rotation.z=PI
 block.add(rightSeat)
 for(const d of [-1,1]){
  k.rod([-.36,.29,.529*d],[.36,.29,.529*d],.014,trim,details)
  k.rod([-.36,-.29,.529*d],[.36,-.29,.529*d],.014,trim,details)
  k.soft([.788,.0385,.116],p.steel,[0,-.44425,d*.39],details,.012)
  for(const e of [-1,1]){
   p.cyl('z',.049,.014,p.black,[.37*d,0,.548*e],details,.049,20)
   p.cyl('z',.033,.014,p.chrome,[.37*d,0,.562*e],details,.033,6)
  }
 }
 // Keep the indicator root on the flat face, above the rolled lower edge.
 k.box([.05,.034,.257],p.steel,[0,-.3245,.6585],details)
 k.box([.022,.139,.038],trim,[0,-.411,.754],details)
 p.pack(details)
 indexPanels(k.root)
 k.bind?.(block,0,cycle(m,1,4))
 const zero=[center,-.48,.73]
 studyPart(k.box([.026,.005,1.58],k.basic(pLabel),[center,-.551,0]),'平衡位置标线','滑块中心经过标线时，弹簧恢复原长，回复力和加速度均为零，滑块速率达到最大。')
 studyPart(ruling(k,sample(20,t=>[[center+amplitude*(2*t-1),-.531,.65],[center+amplitude*(2*t-1),-.531,.78]]),oLabel),'位移刻度','以平衡位置为零点，向右为正。每小格表示 0.01 米，滑块中心在最左端时位移为 −0.1 米。')
 const arrow=k.arrow(O,[1.47,0,0],enamel(k,pink,.56),.038)
 studyPart(arrow,'回复力箭头','回复力 F = −kx 始终指向平衡位置。每次演示中，箭头在两端最长，经过平衡位置时缩为零。')
 arrow.position.y=.78
 k.label('平衡位置',zero,pLabel)
 k.label('m = '+m+' kg',[0,.29,0],oLabel,block)
 k.label(step===3?'T ≈ '+round(period)+' s':step===1?'ω '+val(omega)+' rad/s':'k = '+stiffness+' N/m',[-1.98,.22,0],cLabel)
 const move=t=>{
  const phase=x(t*period)/A
  block.position.x=center+amplitude*phase
  setSpan(block.position.x+rightSeat.position.x-.18-left)
  arrow.position.x=block.position.x
  arrow.visible=abs(phase)>1e-5;arrow.rotation.y=phase>0?PI:0
  arrow.scale.x=abs(phase)
 }
 move(0);k.tick(move)
}

function crystal(k,[n],step){
 if(step&&n>1)k.frameTimes=[.5]
 const side=n===1?2.324:n===2?2.035:1.666,half=side/2,r=side*(step?.155:.119)
 k.view([.636,.592,.72,.41][step],[.381,.465,.29,.39][step],1.008)
 const amber=enamel(k,'#f8871a',.17,.34),teal=enamel(k,'#00ae97',.19,.29)
 const face=k.mat('#087568',1,.22,.29),cap=k.mat('#bc5a10',1,.23,.27)
 // The cut planes have no backing once lifted out of the crystal.
 face.userData.detached=cap.userData.detached={side:T.DoubleSide}
 const wire=k.mat('#304650',1,.36,.32)
 // One eighth of a ball, including the three perpendicular cut faces.
 // SphereGeometry's first octant lies at (−x,+y,+z) before mirroring.
 // Every cut rim uses the same angular samples as the adjacent spherical
 // patch. Tint its outer band in the cut plane, without a second decal.
 const subdivisions=18
 const octant=step===1||step===3?new T.SphereGeometry(r,subdivisions,subdivisions,0,PI/2,0,PI/2):null
 const section=(a,b,angle=PI/2,count=subdivisions)=>{
  const arc=sample(count,t=>plus(mul(a,r*cos(t*angle)),mul(b,r*sin(t*angle))))
  const geo=new T.BufferGeometry(),pts=[O,...arc.map(p=>mul(p,.9)),...arc]
  geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
  geo.setAttribute('color',new T.Float32BufferAttribute(pts.flatMap((p,i)=>i>arc.length?[.45,.5,.53]:[1,1,1]),3))
  const tri=[]
  for(let i=1;i<=count;i++){
   const j=i+arc.length
   tri.push(0,i,i+1,i,j,j+1,i,j+1,i+1)
  }
  geo.setIndex(tri);geo.computeVertexNormals()
  return geo
 }
 const cut=octant?[
  section([-1,0,0],[0,1,0]),section([0,1,0],[0,0,1]),section([0,0,1],[-1,0,0])
 ]:[]
 cap.vertexColors=face.vertexColors=true
 const atom=step?null:new T.SphereGeometry(r,36,24)
 const dome=step===2||step===3?new T.SphereGeometry(r,36,16,0,full,0,PI/2):null
 const flat=dome?section([1,0,0],[0,0,1],full,36):null
 const signs=[-1,1],lit=[],internal=[],longEdges=[],endEdges=[],cornerCuts=[],faceCuts=[]
 const seam=new Map(),wireRadius=.012
 for(let i=0;i<n;i++){
  const shift=i-(n-1)/2,g=k.group([side*shift,0,0])
  const shared=d=>d>0?i<n-1:i>0
  const corners=[[],[]],planes=cut.map(()=>[[],[]]),centres=[],faces=[]
  k.bind(g,0,cycle(n,1,3))
  for(const d of signs)for(const e of signs){
   for(const axis of [0,1,2]){
    const a=[-half,half*d,half*e]
    if(axis===1)a.push(a.shift())
    if(axis===2)a.unshift(a.pop())
    const b=a.slice(),along=(3-axis)%3,trim=step===2?0:r
    a[along]+=trim;b[along]=half-trim
    const edge=k.rod(a,b,wireRadius,wire,g)
    if(axis)endEdges.push(edge)
    else longEdges.push(edge)
    if(axis&&a[0]>0&&i<n-1)internal.push(edge)
    // Both Y and Z edges keep their local X parallel to the cell row.
    // Only the facing edges need a clipped profile as the cells open.
    const sign=Math.sign(a[0])
    if(step&&axis&&shared(sign)){
     if(!seam.has(sign))seam.set(sign,edge.geometry.clone())
     edge.geometry=seam.get(sign)
    }
   }
  }
  const transparent=k.basic('#20b89d',.043)
  transparent.userData.detached={opacity:.28}
  // Inset the translucent panes slightly behind the atom cut faces.
  const boundary=k.mesh(new T.BoxGeometry(side-.005,side-.005,side-.005),transparent,O,g)
  studyPart(boundary,'连续晶胞调节件','半透明边界围出常规晶胞。合拢后点选可改变连续晶胞数。每增加一个晶胞，按共享比例分摊的原子数就增加 4 个。')
  boundary.renderOrder=1
  if(step!==2)for(const x of signs)for(const y of signs)for(const z of signs){
   if(!step&&i>0&&x===-1)continue
   const p=mul([x,y,z],half),dot=k.group(p,g)
   studyPart(dot,'顶点原子','金色原子位于立方体的顶点。每个顶点由八个晶胞共享，一个晶胞从八个顶点各分得八分之一，合计一个原子。')
   if(!step)corners[0].push(k.mesh(atom,amber,O,dot))
   else{
    dot.scale.set(x,-y,-z)
    const mirror=x*y*z<0?1:0
    corners[mirror].push(k.mesh(octant,amber,O,dot))
    for(const [j,piece] of cut.entries()){
     const plane=k.mesh(piece,cap,O,dot)
     cornerCuts.push(plane)
     if(piece===cut[1]&&shared(x))internal.push(plane)
     else planes[j][mirror].push(plane)
    }
   }
   if(!i&&x===-1&&y===1&&z===1)k.label(step?'顶点 · 1/8':'顶点',O,oLabel,dot)
  }
  if(step!==1)for(const axis of [0,1,2])for(const d of signs){
   if(!step&&!axis&&d===-1&&i>0)continue
   const v=[0,0,0];v[axis]=d
   const dot=k.group(mul(v,half),g)
   studyPart(dot,'面心原子','青色原子位于正方形面的中心。每个面心由两个相邻晶胞共享，一个晶胞从六个面心各分得一半，合计三个原子。')
   if(!step)centres.push(k.mesh(atom,teal,O,dot))
   else{
    dot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...v).negate())
    centres.push(k.mesh(dome,teal,O,dot))
    const plane=k.mesh(flat,face,O,dot)
    faceCuts.push(plane)
    if(!axis&&shared(d))internal.push(plane)
    else faces.push(plane)
   }
   if(i===n-1&&axis===0&&d===1)k.label(step?'面心 · 1/2':'面心',O,cLabel,dot)
  }
  // Cell translation remains on g. Joined-face caps retain their own
  // visibility so that splitting and rejoining never doubles a face.
  g.updateMatrixWorld(true)
  for(const row of [...corners,...planes.flat(),centres,faces])fixedCopies(g,row)
  if(step===1&&i===0)k.label('顶点贡献 '+n+' 个',[half,-half,half],oLabel,g)
  if(step===2&&i===0)k.label('面心贡献 '+3*n+' 个',[-half,0,0],cLabel,g)
  if(step===3&&i===n-1)k.label('合计 '+4*n+' 个原子',[0,-half,half],white,g)
  lit.push({g,shift,transparent,boundary})
 }
 studyPart(longEdges,'排列方向棱线','这四条平行的棱连接一个晶胞的两个端面。沿棱的方向再走一个棱长，就到了相邻晶胞的对应位置。')
 studyPart(endEdges,'晶胞端面棱线','每个正方形端面由四条棱围成。相邻晶胞合拢后，公共面上的四条棱恰好重合。')
 studyPart(cornerCuts,'顶点原子切面','观察顶点处的扇形切面。三个互相垂直的晶胞边界面都通过球心，每个面将份额对半分，留下球体的八分之一。')
 studyPart(faceCuts,'面心原子切面','面心处的圆形切面通过球心。拉开相邻晶胞可以看见相对的两个圆面，合拢后两半正好拼成一个原子。')
 // Count sites on the front face without moving an atom off its lattice site.
 const q=half,z=half+r+.096
 for(const {g} of lit){
  if(step!==2)measure(k,[[-q,-q,z],[q,-q,z],[q,q,z],[-q,q,z],[-q,-q,z]],{parent:g,color:orange})
  if(step!==1)trace(k,t=>[1.31*r*cos(full*t),1.31*r*sin(full*t),z],{parent:g,color:cyan})
 }
 const original=longEdges[0].geometry.attributes.position
 let previousLimit
 const placeCells=t=>{
  const fraction=step?sin(PI*t)**2:0
  const closed=fraction<1e-7
  for(const item of internal)item.visible=!closed
  const limit=closed?wireRadius:min(wireRadius,.417*fraction/2)
  if(limit!==previousLimit)for(const [sign,geo] of seam){
   const pos=geo.attributes.position
   for(let i=0;i<pos.count;i++)pos.setX(i,sign*min(limit,sign*original.getX(i)))
   pos.needsUpdate=true
  }
  previousLimit=limit
  for(const {g,shift,transparent,boundary} of lit){
   g.position.x=shift*(side+.417*fraction)
   transparent.opacity=.024+.061*sin(PI*t)**2
   // BoxGeometry's first two triangles are the +X face. Keep one pane
   // and one set of edges at a joined face, expose both when separated.
   const skip=closed&&shift<(n-1)/2?6:0
   boundary.geometry.setDrawRange(skip,36-skip)
  }
 }
 placeCells(0)
 k.tick(placeCells)
}
export const advancedModels={cosine,incline,capacitor,determinant,saddle,torus,spring,crystal}
