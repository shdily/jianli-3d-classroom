import * as T from 'three'
import {apparatus,named,range,view,val,param,preset,choices,tau,rad} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'

const turns=[4,8,12],R=.15,mu=4*Math.PI*1e-7
// A turn is open at the lower clamp: its ends are one pitch apart in z.
// Adjacent meshes share both the centreline and the cross-section there.
function winding(radius,pitch,start){
 const shape=new T.BufferGeometry(),vertices=[],normals=[],faces=[]
 const steps=104,sides=6,wire=.0104
 for(let i=0;i<=steps;i++){
  const a=start+i*tau/steps,c=Math.cos(a),s=Math.sin(a)
  for(let j=0;j<sides;j++){
   const u=Math.cos(j*tau/sides),v=Math.sin(j*tau/sides),r=radius+wire*u
   vertices.push(r*c,r*s,pitch*(i/steps-.5)+wire*v)
   const tilt=v*pitch/(tau*r)
   normals.push(...new T.Vector3(c*u+s*tilt,s*u-c*tilt,v).normalize().toArray())
   if(i<steps){
    const a=i*sides+j,b=i*sides+(j+1)%sides
    faces.push(a,a+sides,b,b,a+sides,b+sides)
   }
  }
 }
 shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 shape.setIndex(faces)
 return shape
}

// Match each root to a flat on the rotating boss, then flare to the
// original diamond section. Both tips still reach the 2° graduation ring.
function compassBlade(seat){
 const h=.796-seat,g=new T.CylinderGeometry(.002,.088,h,4,2)
 const p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)
  if(y>0)continue
  const scale=y<0?.03/.088:.088/.045
  p.setXYZ(i,p.getX(i)*scale,y<0?y:-h/2+.052,p.getZ(i)*scale)
 }
 g.computeVertexNormals()
 return g
}

// The first section of each takeoff is the same hexagon as the end turn.
// Bend out along the channel before passing over or under the winding.
function takeoff(k,parent,points,tangent,section,paint,name){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
 path.getTangent=(t,v=new T.Vector3())=>{
  if(t===0)return v.copy(tangent)
  if(t===1)return v.set(0,0,-1)
  return T.Curve.prototype.getTangent.call(path,t,v)
 }
 const wire=new T.TubeGeometry(path,54,.0104,6)
 const p=wire.attributes.position,axis=path.getPoint(0),dir=new T.Vector3().fromBufferAttribute(p,0).sub(axis)
 const target=section[0].clone().sub(axis)
 const a=Math.atan2(tangent.dot(dir.clone().cross(target)),dir.dot(target))
 const q=new T.Quaternion(),v=new T.Vector3()
 for(let i=0;i<=54;i++){
  const centre=path.getPointAt(i/54)
  q.setFromAxisAngle(wire.tangents[i],a)
  for(let j=0;j<=6;j++){
   const n=i*7+j
   if(i===0)v.copy(section[j%6])
   else v.fromBufferAttribute(p,n).sub(centre).applyQuaternion(q).add(centre)
   p.setXYZ(n,v.x,v.y,v.z)
  }
 }
 wire.computeVertexNormals()
 return named(k.mesh(wire,paint,[0,0,0],parent),name)
}
function measure([amps,idx,north]){
 const east=1e6*mu*turns[idx]*amps/(2*R),theta=Math.atan2(east,north)
 return [val('磁针偏角',theta/rad,'°',2),val('线圈中心磁场分量',east,'μT',3),val('合水平磁场',Math.hypot(east,north),'μT',3),val('偏角的正切',east/north,'',3)]
}
export const compass={
 id:'apparatus-compass',name:'正切电流计',field:'电流的磁效应',stage:'高中',
 question:'让电流变成原来的两倍，磁针偏角和偏角的正切，哪个随之翻倍？',
 params:[param('约定电流',-1,1,.1,.6,'A'),choices('有效匝数',['4 匝','8 匝','12 匝'],1),param('地磁水平分量',20,40,5,25,'μT')],
 views:[
  view('垂直圆线圈',.443,.431,[.094,-.285,0],5.871,'罗盘位于线圈中心。把电流调到零，红色北端沿地磁水平分量指向磁北。黄色光点表示约定电流的方向。'),
  view('罗盘读数',-Math.PI/2,1.545,[-.859,.244,.01],2.25,'俯视时暂时隐去绕组和支架，磁北朝上，磁东朝右。红色尖端指向磁北偏东为正，偏西为负。每小格相当于 2°。'),
  view('合成磁场',-Math.PI/2,1.545,[-.859,.244,.01],2.298,'蓝箭头表示地磁水平分量，橙箭头表示线圈中心场。首尾相接后，绿色合矢量应与红色磁针同向。换向时只有橙箭头反向。零电流时绿色与蓝色重合。'),
  view('换向与换匝',.075,.138,[1.746,-.316,.42],2.389,'点击中间的双向键，比较方向相反的两次读数。只换匝数时，也可以用磁针偏角的正切检查比例。')
 ],
 measure,presets:[preset('零电流',0,1,25),preset('正向',.4,1,25),preset('电流加倍',.8,1,25),preset('反向',-.8,1,25)],
 explain:'圆线圈所在的竖直平面沿磁南北方向，中心磁场沿磁东西方向，与地磁水平分量垂直。水平小磁针静止后，其北端沿合水平磁场。直角三角形中对边与邻边之比等于偏角的正切，因此固定匝数、半径和地磁水平分量后，电流与 tan θ 成正比。',
 formula:'B东 = μ₀NI / (2R)　｜　tan θ = B东 / B北　｜　B水平 = √(B东² + B北²)',
 limit:'半径 0.15 m，取 μ₀ ≈ 4π × 10⁻⁷ T·m/A。以当地磁北为角度零点，正电流在正面看沿逆时针，规定朝向磁东的场为正。把各匝看作重合圆环，罗盘限制在水平面，忽略线圈厚度、磁针尺寸、引线磁场和阻尼过程。光点代表约定电流方向，不表示单个电子的运动。',
 challenge:{question:'8 匝、地磁水平分量 25 μT 时，电流从 0.4 A 加到 0.8 A，哪个读数变为两倍？',answer:'线圈场和 tan θ 变为原来的两倍，偏角约从 28.2° 增至 47.0°，角度本身没有翻倍。'},
 sources:[['圣马特奥学院 · 圆线圈中心磁场与正切电流计','https://collegeofsanmateo.edu/physics/docs/physics260/lab15.pdf#page=1'],['新东南大学 · 地磁场水平分量测量','https://scholars.nova.edu/ws/portalfiles/portal/42356483/Experiment%202.07_%20Magnetic%20Field%20of%20the%20Earth.pdf#page=2']],
 related:['field','flux','magnets','emf'],
 build(k,v){
  const [I,idx,north]=v,[degrees,field]=measure(v).map(e=>e.value)
  const {group,mat,basic,box,soft,mesh,cyl,ring,chrome,steel,gold,cream,brass,ink,graphite,marine,aqua,deep,red,
   bolt,deck,fluted,text,lcd,button,rearPanel,pack}=apparatus(k)
  const X=-.859,Y=.244,R=1.461,N=turns[idx],angle=degrees*rad
  const orange=basic('#ff8c37'),sky=basic('#2595ef'),green=basic('#00b678'),copper=mat('#ec7732',1,.68,.245)
  const base=deck(5.977,2.884,-1.413,'05   /   MAGNETISM',aqua)
  const rim=named(group([X,Y,0]),'tangent-loop')
  const annulus=(profile,m)=>{
   const points=profile.map(([r,z])=>new T.Vector2(R+r,z))
   const shell=mesh(new T.LatheGeometry(points,104),m,[0,0,0],rim)
   shell.rotation.x=Math.PI/2
  }
  // A clear winding channel between inner and outer rails, open at the
  // front and back except where the eight pairs of retaining cheeks sit.
  annulus([[.019,-.159],[.12,-.159],[.145,-.134],[.145,.134],[.12,.159],[.019,.159],[.019,-.159]],deep)
  annulus([[-.11,-.14],[-.091,-.159],[-.019,-.159],[-.019,.159],[-.091,.159],[-.11,.14],[-.11,-.14]],brass)
  const pitch=.0228,start=-Math.acos(.321/R),turn=winding(R,pitch,start),coils=[]
  for(let j=0;j<N;j++){
   const z=(j-(N-1)*.5)*pitch
   coils.push(named(mesh(turn,copper,[0,0,z],rim),'turn-'+j))
  }
  for(let i=0;i<8;i++){
   const clamp=group([0,0,0],rim);clamp.rotation.z=tau*i/8
   box([.137,.031,.382],marine,[0,R+.1605,0],clamp)
   for(const sign of [-1,1]){
    box([.137,.255,.032],marine,[0,R+.0175,.175*sign],clamp)
    const screw=bolt([0,R+.085,.197*sign],clamp,.035)
    if(sign<0)screw.rotation.y=Math.PI
   }
  }
  for(const s of [-1,1]){
   // The saddle straddles the winding, resting on the top of the deck.
   box([.528,.038,.803],graphite,[.437*s,-1.638,0],rim)
   for(const sign of [-1,1]){
    soft([.528,.118,.21],graphite,[.437*s,-1.56,.296*sign],rim,.012)
    box([.114,.055,.056],graphite,[.437*s,-1.4735,.187*sign],rim)
    bolt([.437*s,-1.495,.328*sign],rim,.046,'y')
   }
  }
  const spark=new T.SphereGeometry(.036,14,10),lit=basic('#ffe05a')
  const sparks=range(6,i=>named(mesh(spark,lit,[0,0,.263],rim),'current-'+i))
  const pivot=named(group([X,Y,0]),'tangent-dial')
  for(const sign of [-1,1]){
   // Build the shoulders in axial order, from the deck to the dial pad.
   for(const [r,lo,hi,m] of [[.2848,-1.413,-1.331,deep],[.22962,-1.331,-1.288,steel],
    [.22962,-1.288,-1.273,gold],[.22962,-1.273,-1.2555,steel],[.15931,-1.2555,-1.1705,graphite],
    [.089,-1.1705,-.081,chrome],[.0979,-.081,-.035,gold]]){
    cyl('y',r,hi-lo,m,[X,(lo+hi)/2,.663*sign],k.root,r,32)
   }
   cyl('y',.129,.031,graphite,[0,-.2635,.663*sign],pivot)
  }
  // Share each mating plane from the two post pads to the bearing boss.
  for(const [r,bottom,top,m] of [[.887,-.248,-.0735,deep],[.918,-.0735,-.0145,gold],
    [.868,-.0145,-.006,cream],[.261,-.006,.01,steel]]){
   cyl('y',r,top-bottom,m,[0,(bottom+top)/2,0],pivot)
  }
  // Vertical bearing through the centre boss and a retaining screw below.
  const bearing=[named(ring('y',.462,.012,brass,[0,-.26,0],pivot),'dial-retainer'),
   named(cyl('y',.081,.042,steel,[0,-.269,0],pivot,.068,24),'dial-screw'),
   named(box([.082,.004,.012],ink,[0,-.292,0],pivot),'dial-slot'),
   named(cyl('y',.054,.015,brass,[0,.0175,0],pivot,.041,28),'needle-base')]
  const needleY=.069,cupSeat=.062,point=needleY+cupSeat,shoulder=.078
  bearing.push(named(cyl('y',.021,shoulder-.025,chrome,[0,(shoulder+.025)/2,0],pivot,.021,24),'needle-shaft'),
   named(cyl('y',.021,point-shoulder,steel,[0,(point+shoulder)/2,0],pivot,0,24),'needle-point'))
  ring('y',.84,.009,steel,[0,.003,0],pivot)
  // Stop the crosshairs at the steel centre plate and the long ticks.
  for(const sign of [-1,1]){
   box([.46,.004,.008],ink,[sign*.491,-.004,0],pivot)
   box([.008,.004,.46],ink,[0,-.004,sign*.491],pivot)
  }
  const flat=(str,w,h,x,z,color='#173853')=>text(str,w,h,[x,.005,z],pivot,color,-Math.PI/2,0,-Math.PI/2)
  // Local +X points to magnetic north and local +Z to magnetic east.
  for(let i=0;i<180;i++){
   const a=2*i*rad,big=i%5===0,len=big?.103:.051
   box([len,.007,big?.013:.007],ink,[(.824-len*.5)*Math.cos(a),-.0025,(.824-len*.5)*Math.sin(a)],pivot).rotation.y=-a
   if(big&&(i<=40||i>=140)&&i!==0)flat((i<=40?'+':'−')+2*Math.min(i,180-i),.105,.065,.659*Math.cos(a),.659*Math.sin(a))
  }
  for(const [i,str] of ['N','E','S','W'].entries())flat(str,.115,.116,.616*Math.cos(i*Math.PI/2),.616*Math.sin(i*Math.PI/2),i?'#11376b':'#bd3820')
  const needle=named(group([0,needleY,0],pivot),'tangent-needle')
  needle.rotation.y=-angle
  const seat=.084*Math.cos(Math.PI/8),blade=compassBlade(seat)
  for(const sign of [-1,1]){
   // Reach into the short 2° marks, leaving the outer rim unobstructed.
   const tip=mesh(blade,sign>0?red:steel,[sign*(seat+.796)/2,0,0],needle)
   tip.rotation.z=-sign*Math.PI/2;tip.scale.x=.32;tip.scale.z=.956
  }
  const hub=[[.025,-.031],[.076,-.031],[.084,-.02],[.084,.034],[.072,.05],[.025,.05],[.025,-.031]]
  const boss=new T.LatheGeometry(hub.map(([r,y])=>new T.Vector2(r,y)),32)
  const pos=boss.attributes.position
  for(let i=0;i<pos.count;i++)pos.setX(i,T.MathUtils.clamp(pos.getX(i),-seat,seat))
  boss.computeVertexNormals()
  mesh(boss,graphite,[0,0,0],needle)
  // The recess opens wider than the pivot cone. Only the central point
  // carries the needle, leaving its hub free to turn around the shank.
  const cap=[[0,cupSeat],[.017,.05],[.052,.05],[.042,.081],[0,.081]]
  mesh(new T.LatheGeometry(cap.map(([r,y])=>new T.Vector2(r,y)),24),gold,[0,0,0],needle)
  const vec=named(group([0,.199,0],pivot),'field-vectors')
  const factor=.772/Math.hypot(40,50.27)
  const nx=north*factor,ez=field*factor
  function vector(name,a,b,m){
   const v=named(group([0,0,0],vec),name)
   const end=new T.Vector3(...b),start=new T.Vector3(...a),r=end.distanceTo(start)
   if(r<1e-9){v.visible=false;return}
   const dir=end.clone().sub(start).normalize(),len=Math.min(.082,r*.41)
   const p=end.clone().addScaledVector(dir,-len)
   k.rod(a,p.toArray(),Math.min(.011,r*.078),m,v)
   const head=cyl('y',Math.min(.035,r*.215),len,m,end.clone().addScaledVector(dir,-len*.5).toArray(),v,0,20)
   head.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir)
  }
  vector('field-north',[0,0,0],[nx,0,0],sky)
  vector('field-east',[nx,0,0],[nx,0,ez],orange)
  vector('field-net',[0,.081,0],[nx,.081,ez],green)
  const panel=named(group([1.742,-.316,.099]),'tangent-control')
  soft([1.661,1.938,.782],deep,[0,0,-.0265],panel,.069)
  rearPanel(panel,[0,0,-.4335],1.244,1.319,'DC  /  A')
  soft([1.544,1.828,.061],cream,[0,0,.395],panel,.03)
  for(const i of [-1,1])for(const j of [-1,1])bolt([.692*i,.823*j,.4315],panel,.033)
  for(const side of [-1,1])soft([.292,.128,.498],graphite,[.493*side,-1.033,.006],panel)
  const meters=named(group([0,0,0],panel),'tangent-meters')
  lcd(I.toFixed(1)+' A',1.161,.222,[0,.602,.4955],meters)
  lcd(degrees.toFixed(1)+'°',1.161,.222,[0,.225,.4955],meters,'#ffcb78')
  const selectors=turns.map((n,i)=>button(n+' 匝',[(i-1)*.42,-.187,.498],1,i,.324,idx===i?aqua:marine,panel))
  const controls=[
   button('−',[-.451,-.592,.498],0,Math.max(-1,+(I-.1).toFixed(1)),.329,deep,panel),
   button('⇄',[0,-.592,.498],0,-I,.391,red,panel),
   button('+',[.451,-.592,.498],0,Math.min(1,+(I+.1).toFixed(1)),.329,deep,panel)]
  // The rear end goes directly to the red terminal. The front end passes
  // beneath the channel before returning to the insulated rear terminal.
  const span=N*pitch/2,exit=.175,land=.041*Math.cos(Math.PI/6)
  const contactZ=-.291+land
  for(const sign of [-1,1]){
   const rear=sign<0,edge=rear?coils[0]:coils[N-1],p=turn.attributes.position
   const section=range(6,j=>new T.Vector3().fromBufferAttribute(p,rear?(6-j)%6:p.count-6+j).add(edge.position))
   const tangent=new T.Vector3(-Math.sin(start)*sign,Math.cos(start)*sign,0)
   const path=range(5,j=>{
    const a=j*Math.PI/8,u=start+sign*.023*Math.sin(a)/R
    return [R*Math.cos(u),R*Math.sin(u),sign*(span+.023*(1-Math.cos(a)))]
   })
   const [x,y]=path.at(-1)
   path.push([x,y,sign*exit])
   if(rear)path.push([.301,-1.403,-.214],[.301,-1.403,contactZ])
   else path.push([.406,-1.402,exit],[.544,-1.402,exit],[.614,-1.442,exit],
    [.614,-1.511,exit],[.614,-1.537,.158],[.614,-1.537,.12],[.614,-1.537,-.12],
    [.614,-1.537,-.158],[.614,-1.511,-exit],[.614,-1.435,-exit],[.573,-1.403,-.213],[.573,-1.403,contactZ])
   coils.push(takeoff(k,rim,path,tangent,section,copper,rear?'coil-entry':'coil-return'))
  }
  const leads=named(group(),'tangent-leads')
  const socket=new T.CylinderGeometry(.041,.041,.078,24)
  const wall=socket.attributes.position
  for(let i=0;i<wall.count;i++)wall.setZ(i,Math.min(land,wall.getZ(i)))
  socket.computeVertexNormals()
  for(const s of [-1,1]){
   const m=s<0?red:graphite,x=1.742+s*.452
   cyl('y',.067,.07,m,[x,.688,-.061],leads)
   fluted('y',.119,.104,m,[x,.775,-.061],leads,22)
   const terminal=X+.437+.136*s
   const path=new T.CatmullRomCurve3([[x,.827,-.061],[x,.912,-.061],[x,.972,-.289],
    [1.441+.319*s,.837,-.746-.136*s],[1.058+.173*s,-.962,-.856-.154*s],
    [.127+.13*s,-1.194,-.739-.119*s],[terminal,-.958,-.379],
    [terminal,-1.005,-.291],[terminal,-1.086,-.291]].map(p=>new T.Vector3(...p)))
   path.getTangent=(t,v=new T.Vector3())=>t===0||t===1?v.set(0,t?-1:1,0):T.Curve.prototype.getTangent.call(path,t,v)
   named(mesh(new T.TubeGeometry(path,64,.029,8),m,[0,0,0],leads),'terminal-wire-'+s)
   cyl('y',.071,.045,m,[terminal,-1.2345,-.291],leads,.063,24)
   named(mesh(socket,brass,[terminal,-1.173,-.291],leads),'coil-terminal-'+s)
   cyl('y',.059,.048,m,[terminal,-1.11,-.291],leads,.052,24)
  }
  k.label('有效绕组',[0,R,.03],'#8e471c',rim)
  const needleTag=k.label('磁针北端',[.659,.028,0],'#a13e1e',needle)
  k.label('改变电流',[0,-.62,.537],'#1a508f',panel)
  const nAxis=k.label('磁北分量',[nx,.013,0],'#11549b',vec)
  const coilTag=Math.abs(field)>1e-8?k.label('线圈分量',[nx,.013,ez],'#a85416',vec):null
  needleTag.pin=[0,-1];needleTag.gap=24
  nAxis.pin=[-1,0];nAxis.gap=38
  if(coilTag){coilTag.pin=[1,0];coilTag.gap=38}
  pack(pivot);pack(needle);pack(vec);pack(rim);pack(panel);pack(leads);pack()
  assemblies(k,['罗盘支柱','从侧面看两根等高的立柱。它们托平刻度盘，让磁针在圆线圈中心附近的水平面内转动。'],
   [base,'调平底座','从背面找出四只支脚。实验时让底座保持水平，再将竖直线圈对准磁南北方向。'],
   [rim,'线槽与固定夹','八组夹片把绕组固定在同一圆形线槽内。切换匝数时，线圈半径保持 0.15 m，中心位置也不变。'],
   [[...coils,...sparks],'圆线圈绕组','黄色光点表示约定电流。右手四指沿光点移动方向弯曲，拇指就指向线圈中心磁场的方向。'],
   [pivot,'罗盘刻度盘','先断电，以磁北为零点。俯视时每小格为 2°，从红色针尖读数，偏东为正，偏西为负。'],
   [bearing,'针轴与底盖','从盘底的固定螺钉向上找到轴尖。轴尖托住磁针的锥形凹槽，轴身两侧留有转动间隙。'],
   [[needle,vec],'磁针与合磁场','静止时红色北端沿合磁场方向。切到合成磁场视图，橙色与蓝色箭头的长度之比等于偏角正切的绝对值。'],
   [panel,'控制器机箱','沿机箱背面找出散热槽和接线方向。两根引线从上方通往线圈，机箱与罗盘分开放置。'],
   [meters,'电流与偏角读数','上窗显示电流，下窗显示偏角。固定匝数和地磁场，把电流加倍，再比较两次偏角的正切。'],
   [selectors,'匝数选择键','保持电流不变，把 4 匝换成 8 匝。每匝在中心产生的磁场同向叠加，线圈中心场加倍。'],
   [controls,'调流与换向键','用加减键逐步调节电流。点中间的双向键换向，观察偏角变号而大小保持不变。'],
   [leads,'引线与接线柱','从控制器接线柱沿两根线追到线圈背面的铜柱。绕组两端各接一根引线，换向后约定电流沿原路反向流动。'])
  function update(t){
   sparks.forEach((p,j)=>{
    p.visible=Math.abs(I)>1e-8
    const a=t*.95*Math.sign(I)+j*tau/6
    p.position.set(R*Math.cos(a),R*Math.sin(a),.263)
   })
  }
  function setView(i){rim.visible=i===0||i===3;vec.visible=i===2}
  setView(0);update(0)
  return {setView,update}
 }
}
