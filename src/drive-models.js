// A conceptual, straight-running electric axle. All shafts share the local
// x direction. Exploded views translate complete subassemblies, without
// changing the angular relation between the two pitch circles.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const parts={
 高压接线座:'橙色线束把逆变器输出的多相交流电引到电机的接线座。这里省略了电池和逆变器内部。',
 电机壳体:'定子把反作用转矩传给机壳和底部支座。环形散热筋增加表面积，端盖支承轴承外圈。沿轴向拉开外壳，观察转子外缘与定子齿之间的气隙。',
 定子铁芯:'薄钢片叠压成固定的环形铁芯。片间绝缘有助于减少交变磁场引起的涡流损耗。',
 定子绕组:'铜线绕在铁芯齿部。通入相位错开的交流电，可以建立旋转磁场。',
 永磁转子:'红色与青色标出朝外磁极交替的磁体。永磁体与定子旋转磁场相互作用，产生转矩。稳定同步运行时，转子与旋转磁场同速。',
 转子轴:'转子与输入小齿轮共用这根轴。它把转矩传入减速器。',
 支承轴承:'内圈随轴转动，外圈安装在壳体中。滚动体支承转轴并减小摩擦。',
 输入小齿轮:'金色标出固定在转子轴上的 18 齿主动轮。两轮外啮合，从同侧看转向相反。传动视图的弧形箭头分别随两轮转动。',
 从动大齿轮:'大轮齿数是小轮的若干倍。忽略损失时，转速按这个倍数降低，输出转矩按相同倍数增大。',
 差速器壳:'与大齿轮一同旋转，容纳差速机构。等速直行时，两侧半轴的转速与差速器壳相同。',
 驱动半轴:'把差速器分配的转矩送往车轮。两侧的亮点只标示动力去向，其移动速度不代表轴的转速。',
 减速器外壳:'两根平行轴的轴承孔位决定中心距。外壳包围并支承减速机构，齿轮润滑系统未画出。'
}
const {PI,sin,cos}=Math,tau=2*PI
const repeat=(n,fn)=>{for(let i=0;i<n;i++)fn(i)}
const point=(x,r,a)=>[x,r*cos(a),r*sin(a)]
const C=[0,.376,-.517],D=1.57,phase=2.101
const O=[0,C[1]+D*cos(phase),C[2]+D*sin(phase)]
const cut=2.68,arc=tau-cut
const transform=new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0))

function paints(){
 const alloy=(color,metalness=.56,roughness=.274)=>{
  const m=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  return m
 }
 const finish=(color,metalness=.338,roughness=.265)=>new T.MeshPhysicalMaterial({
  color,metalness,roughness,clearcoat:.36,clearcoatRoughness:.22,side:T.DoubleSide
 })
 return {
  blue:finish('#0d62df'),deep:finish('#10439f'),graphite:alloy('#162942',.54),
  steel:alloy('#667f99',.647),steel2:alloy('#47627d',.59),black:alloy('#0e1729',.37,.406),
  silver:alloy('#c1d4e7',.742),aluminium:alloy('#b1c5d8',.426,.314),bright:alloy('#edf7ff',.747,.191),
  gold:alloy('#ffb64c',.513,.241),bronze:alloy('#d7852e',.627,.252),
  copper:finish('#ff7527',.537,.219),turn:finish('#ed5111',.561,.246),
  amber:finish('#ff7218',.122,.28),insulator:finish('#f9efda',.144),
  red:finish('#ec414c',.272),teal:finish('#09c5b7',.251),wire:alloy('#29354b',.17,.611),
  redEdge:finish('#91274f',.295),tealEdge:finish('#046c85',.24),input:finish('#ffc037',.409),
  light:new T.MeshBasicMaterial({color:'#29f4ed'}),signal:new T.MeshBasicMaterial({color:'#ffe257'}),
  flowInk:new T.MeshBasicMaterial({color:'#0a425e'}),white:new T.MeshBasicMaterial({color:'#fffdf9'})
 }
}

// Axial rings are built from their cross section. Include the faces exposed
// by a cut, so the outer shell, laminations and bearing bores retain thickness.
function sleeve(inner,outer,x1,x2,a=0,sweep=tau,bevel=.015,count=72){
 const b=Math.min(bevel,(outer-inner)*.37,(x2-x1)*.36)
 const section=[[x1+b,inner],[x2-b,inner],[x2,inner+b],[x2,outer-b],
                [x2-b,outer],[x1+b,outer],[x1,outer-b],[x1,inner+b]]
 const pts=[],indices=[]
 const N=Math.max(6,Math.ceil(count*sweep/tau))
 for(let j=0;j<8;j++){
  const [x0,r0]=section[j],[x1,r1]=section[(j+1)%8]
  const start=pts.length/3
  for(let i=0;i<=N;i++){
   const angle=a+sweep*i/N
   pts.push(...point(x0,r0,angle),...point(x1,r1,angle))
   if(i===N)continue
   const n=start+i*2
   indices.push(n,n+1,n+2,n+2,n+1,n+3)
  }
 }
 if(sweep<tau){
  for(const ang of [a,a+sweep]){
   const start=pts.length/3
   for(const [x,r] of section)pts.push(...point(x,r,ang))
   for(let j=1;j<7;j++)indices.push(...(ang===a?[start,start+j+1,start+j]:[start,start+j,start+j+1]))
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 return geometry
}
function row(parent,geo,material,locations){
 const mesh=new T.InstancedMesh(geo,material,locations.length)
 const temp=new T.Object3D()
 locations.forEach(([x,y,z,angle=0],i)=>{
  temp.position.set(x,y,z);temp.rotation.set(angle,0,0);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix)
 })
 parent.add(mesh)
 return mesh
}
const radial=(n,r,x,offset=0)=>Array.from({length:n},(_,j)=>{
 const a=tau*j/n+offset
 return [...point(x,r,a),a]
})
const rounded=(x,y,z,b=.015)=>new RoundedBoxGeometry(x,y,z,1,b)
function mark(object,part,outward,assemblyNote){
 Object.assign(object.userData,{part,outward,assemblyNote})
 return object
}

// An individual illustrated fastener has one continuous mesh using a hex head,
// a cylindrical grip and a helical raised thread. Thread dimensions are for
// visibility only. Washers are bored pieces with their own removal paths.
function fastener(size,length){
 const pts=[],faces=[]
 const loop=(x,r,n,delta=0)=>{
  const start=pts.length/3
  for(let i=0;i<n;i++)pts.push(...point(x,r,i*tau/n+delta))
  return start
 }
 const join=(s,t,n)=>{
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   faces.push(s+i,s+j,t+i,t+i,s+j,t+j)
  }
 }
 const solid=(levels,n)=>{
  let prev
  for(const [x,r] of levels){
   const now=loop(x,r,n,PI/n)
   if(prev!=null)join(prev,now,n)
   else for(let i=1;i<n-1;i++)faces.push(now,now+i+1,now+i)
   prev=now
  }
  for(let i=1;i<n-1;i++)faces.push(prev,prev+i,prev+i+1)
 }
 solid([[-length,size*.371],[-length+size*.135,size*.49],[.028*size,size*.49]],12)
 solid([[0,size*.905],[.102*size,size],[.614*size,size],[.741*size,.859*size]],6)
 const thread=pts.length/3,turns=7,pitch=.69*length/turns
 for(let j=0;j<=12*turns;j++){
  const a=tau*j/12,x=-length+size*.151+j*pitch/12
  for(const [dx,r] of [[-.41,.479],[0,.596],[.41,.479]])pts.push(...point(x+dx*pitch,size*r,a))
  if(j===12*turns)break
  for(let h=0;h<2;h++){
   const i=thread+j*3+h
   faces.push(i,i+3,i+1,i+1,i+3,i+4)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));geometry.setIndex(faces)
 // Keep the six wrench faces flat. No fake socket surface or cap on top.
 const flat=geometry.toNonIndexed()
 geometry.dispose();flat.computeVertexNormals()
 return flat
}
function joint(p,m,locations,size,length,side,name,note,screw=false){
 const direction=[side,0,0],thickness=.268*size
 const bolt=fastener(size,length)
 if(side<0)bolt.rotateY(PI)
 const centers=locations.map(([x,y,z,a])=>[x+side*thickness,y,z,a])
 const heads=mark(row(p,bolt,m.bright,centers),name+(screw?'螺钉':'螺栓'),direction,note)
 heads.userData.joint=name
 const washer=sleeve(.625*size,1.206*size,Math.min(0,side*thickness),Math.max(0,side*thickness),0,tau,.002,16)
 const pads=mark(row(p,washer,m.steel2,locations),name+'平垫圈',direction,'夹在六角头和承压面之间，扩大接触面积。此处平垫圈不承担独立锁紧功能。')
 pads.userData.joint=name
 return heads
}
function extrude(shape,depth){
 const geometry=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:false,curveSegments:34})
 return geometry.applyMatrix4(transform)
}
function bore(shape,y,z,r){
 const hole=new T.Path()
 hole.absarc(y,z,r,0,tau,true);shape.holes.push(hole)
}
// Model circular clearance holes where a detachable flange is visible.
function flange(k,p,m,x1,x2,outer,inner,holes,r){
 const shape=new T.Shape()
 shape.absarc(0,0,outer,0,tau,false);bore(shape,0,0,inner)
 for(const [,y,z] of holes)bore(shape,y,z,r)
 return k.mesh(extrude(shape,x2-x1),m,[x1,0,0],p)
}
function fittings(k,m){
 const ring=(p,c,x1,x2,r,inner=.001,a=0,sweep=tau,edge=.015)=>k.mesh(sleeve(inner,r,x1,x2,a,sweep,edge),c,[0,0,0],p)
 const band=(p,c,x,r,w,t=.014)=>ring(p,c,x-w/2,x+w/2,r,r-t,0,tau,.004)
 const bolts=(p,x,r,n,side,offset,size,name,note,length=.163)=>joint(p,m,radial(n,r,x,offset),size,length,side,name,note)
 return {ring,band,bolts}
}

function winding(k,m,p,n,alpha){
 // Each rounded turn consists of two axial runs and semicircular end turns.
 // Distribute turns along a tooth's radial depth, with alternating varnish.
 const positions=Array.from({length:n},(_,j)=>[0,0,0,alpha+j*tau/18])
 const ends=[-2.299,-.123]
 for(let i=0;i<8;i++){
  const R=.761+.0417*i,w=.101+.0037*i
  const path=[]
  for(let j=0;j<=10;j++){
   const a=j*PI/10
   path.push(new T.Vector3(ends[1]+w*sin(a),R,w*cos(a)))
  }
  for(let j=0;j<=10;j++){
   const a=j*PI/10
   path.push(new T.Vector3(ends[0]-w*sin(a),R,-w*cos(a)))
  }
  // Explicit linear long sides prevent bulging across the air gap.
  const rings=path.map((v,j)=>{
   const tangent=path[(j+1)%path.length].clone().sub(path[(j+path.length-1)%path.length]).normalize()
   const cross=new T.Vector3(-tangent.z,0,tangent.x)
   return Array.from({length:9},(_,l)=>{
    const a=tau*l/9
    return [v.x+.0205*cos(a)*cross.x,v.y+.0205*sin(a),v.z+.0205*cos(a)*cross.z]
   })
  })
  const geo=new T.BufferGeometry(),indices=[]
  geo.setAttribute('position',new T.Float32BufferAttribute(rings.flat(2),3))
  for(let j=0;j<rings.length;j++)for(let l=0;l<9;l++){
   const u=j*9+l,v=j*9+(l+1)%9,w=((j+1)%rings.length)*9+l,t=((j+1)%rings.length)*9+(l+1)%9
   indices.push(u,w,v,v,w,t)
  }
  geo.setIndex(indices);geo.computeVertexNormals()
  row(p,geo,i%3?m.copper:m.turn,positions)
 }
}

function stator(k,m,casing,teeth,coils,cap){
 const {ring}=fittings(k,m)
 const begin=PI/2+cut/2
 const sector=(p,x1,x2,inner,r,c,a=begin,len=arc)=>ring(p,c,x1,x2,r,inner,a,len)
 sector(casing,-2.558,.136,1.174,1.252,m.blue)
 sector(cap,-2.558,.136,1.174,1.252,m.blue,begin-cut,cut)
 for(const [owner,a,len] of [[casing,begin,arc],[cap,begin-cut,cut]]){
  const fins=sleeve(1.226,1.313,-.032,.031,a,len,.012)
  const locations=Array.from({length:17},(_,j)=>[-2.354+j*.143,0,0])
  row(owner,fins,m.deep,locations)
  row(owner,sleeve(1.301,1.319,-.016,.016,a,len,.006),m.aluminium,locations)
  for(const x of [-2.575,.072]){
   sector(owner,x,x+.112,1.119,1.337,m.aluminium,a,len)
   sector(owner,x+.073,x+.095,1.31,1.347,m.blue,a,len)
  }
  // The stator sleeve withdraws along the shaft in the exploded view.
  // Both end lips must clear the rotor bands as well as the bearing races.
  sector(owner,-2.588,-2.53,.688,1.235,m.steel,a,len)
  sector(owner,.154,.209,.688,1.22,m.steel,a,len)
 }
 sector(teeth,-2.31,-.123,1.059,1.174,m.steel)
 row(teeth,sleeve(1.054,1.172,-.012,.012,begin,arc,.003,52),m.silver,Array.from({length:43},(_,i)=>[-2.281+i*.05,0,0]))
 ring(casing,m.aluminium,-2.583,-2.439,1.297,1.171)
 const slots=10,alpha=PI*1.5-(slots-1)*PI/18
 const at=Array.from({length:slots},(_,j)=>[0,0,0,alpha+tau*j/18])
 row(teeth,sleeve(.692,.748,-2.299,-.123,-.148,.296,.009,86),m.steel2,at)
 row(teeth,sleeve(.703,1.093,-2.305,-.119,-.064,.128,.011,130),m.steel,at)
 row(coils,sleeve(.742,1.086,-2.31,-.111,-.088,.176,.014,80),m.insulator,at)
 winding(k,m,coils,slots,alpha)
 for(const a of [begin,begin+arc]){
  for(const [r,c,depth] of [[1.211,m.blue,.041],[1.158,m.bright,.012]]){
   const line=k.soft([2.63,.045,depth],c,point(-1.21,r,a),casing)
   line.rotation.x=a
  }
 }
}


function rotor(k,m,arm,shaft,bearings,endcap){
 const rollers=[]
 const {ring,band}=fittings(k,m)
 ring(shaft,m.steel,-3.116,1.264,.177)
 for(const x of [-2.992,-2.583,-.133,.207,1.128])ring(shaft,m.bright,x-.062,x+.062,.201)
 ring(arm,m.graphite,-2.303,-.109,.574,.178)
 const stack=Array.from({length:39},(_,i)=>[-2.234+.0538*i,0,0])
 row(arm,sleeve(.563,.588,-.014,.014,0,tau,.005,48),m.steel,stack)
 for(const j of [0,1]){
  const offset=j*PI/4
  row(arm,sleeve(.564,.633,-2.224,-.18,-.291,.582,.018,76),j?m.tealEdge:m.redEdge,radial(4,0,0,offset))
  row(arm,sleeve(.577,.646,-2.181,-.214,-.245,.49,.014,76),j?m.teal:m.red,radial(4,0,0,offset))
  row(arm,rounded(1.751,.012,.021,.005),j?m.bright:m.gold,radial(4,.646,-1.191,offset))
  for(const a of [-.151,.151])row(arm,rounded(.317,.013,.017,.005),j?m.tealEdge:m.redEdge,radial(4,.646,-1.989,offset+a))
 }
 for(const x of [-2.288,-1.64,-.805,-.143]){
  band(arm,m.steel2,x,.657,.063,.034)
  band(arm,m.silver,x,.662,.019)
 }
 for(const [x,d] of [[-2.32,-1],[-.108,1]]){
  const loc=radial(8,.48,x+.039*d,PI/8)
  mark(flange(k,arm,m.aluminium,x-.039,x+.039,.637,.187,loc,.024),'转子端板',[d,0,0],'端板夹持转子铁芯。周向孔与紧固件一一对应。')
  joint(arm,m,loc,.035,.16,d,d<0?'转子后端板':'转子前端板','穿过端板，与转子端部的螺纹孔配合。图中省略内部螺纹孔的具体结构。')
 }
 for(const x of [-2.67,.273]){
  const out=[Math.sign(x),0,0]
  mark(ring(bearings,m.graphite,x-.123,x+.123,.424,.341),'轴承外圈',out,'安装在端盖或壳体内侧，支承滚动体。')
  mark(ring(shaft,m.silver,x-.095,x+.095,.239,.177),'轴承内圈',out,'内圈装在转子轴上，示意随轴一起转动。')
  const balls=mark(row(bearings,new T.SphereGeometry(.051,14,9),m.bright,radial(15,.29,x)),'轴承钢球',out,'滚动体沿内、外滚道之间的环形路径公转。动画省略保持架和球的自转。')
  rollers.push(balls)
  mark(band(bearings,m.aluminium,x,.435,.072,.019),'轴承外圈定位环',out,'在壳体内给轴承外圈提供轴向定位。')
 }
 const endHoles=radial(12,1.233,-2.777,.03)
 mark(flange(k,endcap,m.aluminium,-2.777,-2.589,1.298,.426,endHoles,.034),'电机端盖法兰',[-1,0,0],'螺栓穿过周边通孔，把端盖法兰压向机壳的配合面。')
 ring(endcap,m.deep,-2.823,-2.632,1.187,.514)
 ring(endcap,m.aluminium,-2.876,-2.834,.584,.423)
 ring(endcap,m.graphite,-2.954,-2.825,.447,.259)
 ring(endcap,m.deep,-3.12,-2.956,.337,.205)
 row(endcap,rounded(.131,.733,.096,.031),m.aluminium,radial(12,.864,-2.816,PI/12))
 joint(endcap,m,endHoles,.05,.301,-1,'端盖','穿过端盖法兰，旋入机壳端部的螺纹连接处，靠预紧力夹持端盖。')
 ring(endcap,m.blue,-3.154,-3.102,.328,.205)
 for(const r of [.756,1.052])band(endcap,m.steel2,-2.841,r,.046,.028)
 row(endcap,rounded(.042,.172,.047,.011),m.bright,radial(12,.951,-2.878,PI/12))
 band(endcap,m.gold,-2.891,.522,.037,.027)
 row(endcap,rounded(.045,.078,.052,.01),m.silver,radial(24,.39,-2.961))
 return rollers
}

// Involute flanks, equal module and a half-pitch offset at the line of
// centres. Profiles are generated afresh when the selected ratio changes.
function spur(k,parent,m,teeth,R,depth,bore,body){
 const unit=2*R/teeth,base=R*cos(20*PI/180),outside=R+unit,root=R-1.25*unit
 const inv=v=>Math.tan(v)-v
 const width=r=>PI/(2*teeth)+inv(PI/9)-inv(Math.acos(base/Math.max(base,r)))
 const flank=Array.from({length:5},(_,i)=>Math.max(root,base)+(outside-Math.max(root,base))*i/4)
 const pts=[]
 const dot=(r,a)=>pts.push(new T.Vector2(r*cos(a),r*sin(a)))
 repeat(teeth,i=>{
  const a=tau*i/teeth
  if(root<base)dot(root,a-width(root))
  for(const r of flank)dot(r,a-width(r))
  dot(outside,a)
  for(let j=flank.length-1;j>=0;j--)dot(flank[j],a+width(flank[j]))
  if(root<base)dot(root,a+width(root))
  dot(root,a+PI/teeth)
 })
 const shape=new T.Shape(pts),hole=new T.Path()
 hole.absarc(0,0,bore,0,tau,true);shape.holes.push(hole)
 const geometry=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:false,curveSegments:32})
 geometry.applyMatrix4(transform)
 const rim=k.mesh(geometry,body,[.846-depth/2,0,0],parent)
 rim.name='tooth-profile'
 rim.userData.teeth=teeth;rim.userData.pitchRadius=R
}

function reducer(k,m,small,large,differential,axles,caseBack,cover,ratio){
 const {ring,band,bolts}=fittings(k,m)
 const A=D/(1+ratio),B=D-A
 spur(k,small,m,18,A,.444,.204,m.input)
 spur(k,large,m,18*ratio,B,.406,.747*B,m.aluminium)
 ring(small,m.graphite,.601,1.119,.222,.204)
 band(small,m.bronze,1.12,.221,.047,.017)
 // Angular witness marks turn with their wheel, one mark per revolution.
 const witness=(p,x,r,w,c)=>k.mesh(rounded(.012,w,.051,.006),c,[x,r,0],p)
 witness(small,1.075,A*.879,.118*A,m.graphite)
 witness(large,1.057,B*.869,.073*B,m.deep)
 ring(large,m.steel,.705,.985,.824*B,.31)
 ring(large,m.tealEdge,.649,1.061,.833*B,.746*B)
 band(large,m.gold,1.06,.827*B,.015,.028)
 band(large,m.teal,1.059,.767*B,.014,.019)
 ring(large,m.graphite,.715,.98,.728*B,.378*B)
 row(large,rounded(.11,.448*B,.107,.024),m.steel,radial(8,.554*B,1.032))
 const seats=radial(16,.599*B,1.029,PI/16)
 mark(flange(k,large,m.deep,.982,1.029,.718*B,.492*B,seats,.033),'齿轮连接法兰',[1,0,0],'用周向紧固件将大轮的轮辐盘与差速器壳连接。法兰与大轮一起旋转。')
 mark(ring(differential,m.steel2,.658,.746,.667*B,.447),'差速器背部法兰',[-1,0,0],'位于轮辐盘背面，为连接紧固件提供支撑。')
 joint(large,m,seats,.041,.349,1,'从动轮连接','穿过连接法兰和轮辐盘，与差速器壳背部法兰的螺纹连接，保持两者共同转动。')
 for(const x of [.625,1.085])ring(differential,m.steel2,x-.081,x+.078,.484,.191)
 ring(differential,m.blue,1.093,1.489,.461,.194)
 ring(differential,m.steel2,1.455,1.585,.374,.194)
 row(differential,rounded(.437,.074,.088,.023),m.bright,radial(8,.437,1.278,PI/8))
 band(differential,m.gold,1.473,.468,.055,.035)
 bolts(differential,1.585,.296,8,1,.13,.043,'差速器壳盖','轴向紧固件使壳盖和壳体贴合。图中未展开内侧差速齿轮。',.201)
 for(const [x1,x2] of [[-2.178,.661],[1.527,3.317]]){
  const side=x1>0,base=side?1.694:-.109,dir=side?1:-1
  const half=mark(k.group([0,0,0],axles),side?'右半轴组件':'左半轴组件',[dir,0,0],'花键端与配合的内花键相接，轴段传递转矩。左右只区分画面中的位置。')
  mark(ring(half,m.silver,x1,x2,.106),'半轴轴杆',[dir,0,0],'轴杆将转矩传往车轮侧，图中截去车轮及另一端的万向节。')
  mark(ring(half,m.steel,base-.205,base+.203,.187,.09),'内侧万向节壳体',[dir,0,0],'容纳万向节机构，允许两段轴成角度传递转矩。内部运动副未展开。')
  const boot=mark(k.group([0,0,0],half),'半轴防尘套',[dir,0,0],'波纹结构允许弯曲，并帮助阻挡污染物和保持润滑脂。')
  for(let j=0;j<6;j++){
   const x=base+(j*.083+.135)*dir
   ring(boot,m.wire,x-.042,x+.042,.239-j*.011,.093,0,tau,.029)
  }
  for(const dx of [.067,.602])mark(band(half,m.bright,base+dir*dx,dx<.1?.223:.169,.044,.058),'防尘套卡箍',[dir,0,0],'位于防尘套两端，保持套口贴合轴段。')
  const outer=side?3.071:-1.955
  const stripe=k.mesh(rounded(side?.439:.983,.015,.036,.006),m.tealEdge,[side?2.621:-1.267,.104,0],half)
  stripe.rotation.x=.036
  ring(half,m.steel2,outer-.124,outer+.12,.139,.085)
  row(half,rounded(.339,.027,.018,.005),m.bright,radial(18,.139,outer))
  ring(half,m.graphite,outer-.046,outer+.044,.179,.133)
  band(half,m.gold,outer,.182,.026,.016)
 }
 enclosure(k,m,caseBack,cover)
}

// Union of the two lobes on the plane normal to both shafts. The inner contour
// remains open across the mesh, so the gears do not meet a partition wall.
function outline(a,b){
 const amin=Math.acos((D*D+a*a-b*b)/(2*D*a)),bmin=Math.acos((D*D+b*b-a*a)/(2*D*b))
 const A=[phase+amin,phase+tau-amin],B=[phase+PI+bmin,phase+3*PI-bmin]
 const pts=[]
 for(const [center,r,arc,count] of [[C,a,A,48],[O,b,B,84]]){
  for(let j=0;j<count;j++){
   const angle=arc[0]+(arc[1]-arc[0])*j/count
   pts.push(new T.Vector2(center[1]+r*cos(angle),center[2]+r*sin(angle)))
  }
 }
 return pts
}
function enclosure(k,m,back,cover){
 const {ring,band}=fittings(k,m),front=[1,0,0]
 const holes=[]
 const a=.747,b=1.419
 const around=(n,r,y,z,other,clearance)=>{
  for(let j=0;j<n;j++){
   const angle=tau*j/n+.073,dy=y+r*cos(angle),dz=z+r*sin(angle)
   if(Math.hypot(dy-other[1],dz-other[2])>clearance)holes.push([1.358,dy,dz,angle])
  }
 }
 around(12,a-.076,C[1],C[2],O,b+.01)
 around(20,b-.061,O[1],O[2],C,a+.01)
 function plate(parent,x1,x2,c,hole1,hole2,open=false,clearance=false,extra=0){
  const shape=new T.Shape(outline(a+extra,b+extra))
  if(open)shape.holes.push(new T.Path(outline(hole1,hole2).reverse()))
  else{
   bore(shape,C[1],C[2],hole1)
   bore(shape,O[1],O[2],hole2)
  }
  if(clearance)for(const [,y,z] of holes)bore(shape,y,z,.031)
  return k.mesh(extrude(shape,x2-x1),c,[x1,0,0],parent)
 }
 plate(back,.348,.514,m.graphite,.256,.211)
 plate(back,.412,.57,m.aluminium,a-.062,b-.062,true,false,.014)
 plate(cover,.582,.636,m.deep,a-.021,b-.021,true,false,.012)
 plate(cover,1.149,1.193,m.aluminium,a-.027,b-.027,true,false,.016)
 mark(plate(cover,.514,1.239,m.aluminium,.601,1.305,true),'减速器围壳',front,'围壳包围一对外啮合齿轮，齿轮啮合区的空腔连通。')
 mark(plate(cover,1.239,1.258,m.deep,.601,1.305,true,true),'箱盖密封垫',front,'示意箱盖和围壳接合平面之间的密封边界。通孔为箱盖螺栓留出位置。')
 mark(plate(cover,1.258,1.358,m.steel,.207,.501,false,true),'减速器箱盖板',front,'箱盖通过边缘法兰与围壳贴合，两个轴孔与电机轴、差速器轴线对齐。')
 joint(cover,m,holes,.046,.219,1,'减速器箱盖','圆周上的六角头紧固件穿过盖板与密封垫，将箱壳接合面夹紧。')
 for(const [center,radius] of [[C,a],[O,b]]){
  const p=k.group([0,center[1],center[2]],cover),large=center===O
  ring(p,m.aluminium,1.356,1.391,radius-.139,large?.486:.203)
  const ribs=radial(large?12:8,.594*radius,1.393,.16).filter(([,y,z])=>{
   const other=large?C:O
   return Math.hypot(y+center[1]-other[1],z+center[2]-other[2])>(large?.74:1.332)
  })
  row(p,rounded(.128,radius*.495,.085,.018),m.aluminium,ribs)
  if(large){
   // The shoulder must clear the rotating cap bolts. Its opening also
   // passes over the wider rubber gaiter when the cover is pulled off.
   ring(p,m.aluminium,1.316,1.645,.552,.487)
   band(p,m.blue,1.493,.56,.067)
   ring(p,m.aluminium,1.645,1.691,.551,.253)
   ring(p,m.graphite,1.691,1.729,.343,.253)
  }else{
   ring(p,m.aluminium,1.356,1.486,.313,.207)
   mark(ring(p,m.deep,1.426,1.529,.301),'输入轴盖帽',front,'封闭输入轴一侧的外部开口，省略密封及固定细节。')
  }
 }
}

function supports(k,m,parent){
 // Two independently selectable feet. Local +x of a fastener array points
 // downwards after the quarter turn, hence both parts leave the seat below.
 for(const x of [-2.131,-.471]){
  const anchor=k.group([x,-1.426,-.379],parent)
  anchor.rotation.z=-PI/2
  const seats=[[-.064,-.133,-.176],[-.064,.133,-.176],[-.064,-.133,.176],[-.064,.133,.176]]
  const base=mark(k.group([0,0,0],anchor),'电机安装支座',[1,0,0],'支座连接机壳与外部承载结构，承受支承反力及驱动反转矩。省略车身侧的连接件。')
  const pad=new T.Shape()
  pad.moveTo(-.224,-.285);pad.lineTo(.224,-.285);pad.lineTo(.224,.285);pad.lineTo(-.224,.285);pad.closePath()
  for(const [,y,z] of seats)bore(pad,y,z,.033)
  k.mesh(extrude(pad,.068),m.steel2,[-.132,0,0],base)
  k.soft([.149,.384,.148],m.aluminium,[.004,0,0],base,.021)
  k.soft([.087,.49,.438],m.blue,[.107,0,0],base,.031)
  k.soft([.046,.453,.391],m.wire,[.16,0,0],base,.015)
  for(let i=-2;i<=2;i++)k.soft([.016,.059,.348],i===0?m.bright:m.steel,[.188,i*.079,0],base,.007)
  k.soft([.159,.426,.521],m.aluminium,[-.212,0,0],anchor,.032)
  joint(anchor,m,seats,.048,.196,1,'支座连接','从支座通孔穿入壳体侧的安装凸台，夹持支座。与车身的连接另行省略。')
 }
}

function plugs(k,m,p){
 // Orange leads terminate at the edge of the model, clear of the cut face.
 k.soft([1.328,.243,.736],m.graphite,[-1.676,1.601,-.697],p,.058)
 const lid=mark(k.group([0,0,0],p),'接线座上盖',[0,1,0],'封闭接线座的顶部。示意图省略电气绝缘及内部导体的连接细节。')
 k.soft([1.397,.083,.771],m.aluminium,[-1.676,1.732,-.697],lid,.037)
 const top=k.group([0,0,0],p),seats=[]
 top.rotation.z=PI/2
 for(const x of [-2.271,-1.08])for(const z of [-.963,-.43])seats.push([1.7735,-x,z])
 joint(top,m,seats,.04,.142,1,'接线盒盖','轴向压紧上盖与盒体。只表示盖板机械固定，与接线端子的导电功能分开。',true)
 for(let i=0;i<3;i++){
  const x=-1.249-.326*i
  const lead=mark(k.group([0,0,0],p),'电机相线组件',[0,.6,.8],'橙色表示带绝缘护套的电机引线。另一端通往画面以外的逆变器。')
  k.soft([.272,.248,.21],m.black,[x,1.59,-.298],lead,.044)
  k.rod([x,1.59,-.269],[x,1.59,-.076],.105,m.amber,lead)
  k.rod([x,1.59,-.119],[x,1.59,-.055],.108,m.wire,lead)
  const y=1.578-.121*i,z=.612-.143*i
  k.tube([[x,1.59,-.059],[x-.041,1.543,.088],[x-.258,y,z-.081],[-2.563,y,z],[-2.934,y-.067,z],[-3.113,y-.329,z]],.055,m.amber,lead)
  k.rod([-3.108,y-.319,z],[-3.179,y-.465,z],.068,m.graphite,lead)
  k.rod([-3.141,y-.395,z],[-3.163,y-.436,z],.071,m.gold,lead)
 }
 for(const x of [-2.228,-1.955,-1.676,-1.398,-1.123])k.soft([.062,.049,.422],m.aluminium,[x,1.779,-.673],lid,.014)
}

export function buildDrive(k,values=[3000,3],step=0,preview=false){
 const [rpm,ratio]=values
 const m=paints(),explode=[]
 const part=(concept,location,shift=[0,0,0],key='')=>{
  const p=k.group(location)
  const outward=shift.some(Boolean)?new T.Vector3(...shift).normalize().toArray():[1,0,0]
  mark(p,({'motor-shell':'电机主壳','motor-cover':'机壳剖切区','rear-cover':'电机端盖','gear-case':'减速器后箱体','gear-cover':'减速器前盖'})[key]||concept,outward,parts[concept])
  p.userData.concept=concept;p.name=key||concept
  explode.push({p,location,shift})
  return p
 }
 const origin=[0,0,0]
 // Preserve concentricity throughout the cutaway. The coil pack must not
 // move radially through the rotor, nor the rolling elements through a race.
 const sleeveTravel=[-.68,0,0],gearTravel=[.73,0,0],fixed=[0,0,0]
 const caseOuter=part('电机壳体',C,sleeveTravel,'motor-shell')
 const cap=part('电机壳体',C,sleeveTravel,'motor-cover')
 const lid=part('电机壳体',C,[-1.28,0,0],'rear-cover')
 const terminals=part('高压接线座',origin,[-.68,.43,0])
 const iron=part('定子铁芯',C,sleeveTravel)
 const windings=part('定子绕组',C,sleeveTravel)
 const arm=part('永磁转子',C,fixed,'rotor')
 const shaft=part('转子轴',C,fixed,'shaft')
 const bearings=part('支承轴承',C,fixed)
 const pinion=part('输入小齿轮',C,gearTravel,'pinion')
 const driven=part('从动大齿轮',O,gearTravel,'driven')
 const differential=part('差速器壳',O,gearTravel,'differential')
 const axles=part('驱动半轴',O,fixed,'half-shafts')
 const caseBack=part('减速器外壳',origin,fixed,'gear-case')
 const cover=part('减速器外壳',origin,[1.727,0,0],'gear-cover')
 stator(k,m,caseOuter,iron,windings,cap)
 const rollers=rotor(k,m,arm,shaft,bearings,lid)
 reducer(k,m,pinion,driven,differential,axles,caseBack,cover,ratio)
 plugs(k,m,terminals)
 supports(k,m,caseOuter)
 const flow=k.group(),dots=[]
 // Yellow and cyan moving pulses indicate transmission direction, independent
 // of magnitude. The two curved arrows below turn at the actual gear ratio.
 function path(points,c,concept){
  const section=k.group([0,0,0],flow)
  section.userData.concept=concept
  const route=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  k.mesh(new T.TubeGeometry(route,Math.max(12,points.length*5),.017,8,false),m.flowInk,[0,0,0],section)
  repeat(3,j=>{
   const o=k.ball(.058,c,points[0],section)
   dots.push({o,route,offset:j/3})
  })
 }
 path([[-2.276,.553,.195],[-1.742,.553,.195],[-.577,.553,.195],[.34,.559,.161],[1.26,.551,-.421]],m.signal,'转子轴')
 path([[1.304,C[1],C[2]],[1.318,C[1]-.18,C[2]+.308],[1.554,O[1]+.21,O[2]-.324],[1.654,O[1],O[2]]],m.light,'从动大齿轮')
 for(const dir of [-1,1]){
  const y=O[1],z=O[2],start=dir>0?1.569:.273,tip=dir>0?3.287:-2.148
  path([[start,y+.215,z+.164],[start+.393*dir,y+.258,z+.161],[tip-.57*dir,y+.136,z+.11],[tip,y+.136,z+.11]],m.signal,'驱动半轴')
 }
 function arrow(center,r,sign,c){
  const g=k.group([1.145,center[1],center[2]],flow)
  const curve=new T.CatmullRomCurve3(Array.from({length:30},(_,j)=>new T.Vector3(...point(0,r,sign*(j/29-1)*1.973))))
  const w=sign>0?.021:.029
  k.mesh(new T.TubeGeometry(curve,34,w,8,false),c,[0,0,0],g)
  const head=k.mesh(new T.ConeGeometry(w*2.64,w*5.6,15),c,[0,r,sign*w*2.32],g)
  head.rotation.x=sign*PI/2
  return g
 }
 const A=D/(1+ratio)
 const inputArrow=arrow(C,.814*A,1,m.white)
 const outputArrow=arrow(O,.872*(D-A),-1,m.light)
 flow.traverse(o=>{o.userData.helper=true;o.raycast=()=>{}})
 let mode='cut',separated=false
 function setMode(next){
  mode=next
  const shell=mode==='shell'
  flow.visible=mode==='flow'&&!separated
  cap.visible=cover.visible=shell
  for(const o of [iron,windings,arm,pinion,driven,differential])o.visible=!shell
  caseBack.visible=mode!=='flow'
  m.copper.emissive.setHex(mode==='flow'?0x8a2a02:0x000000)
  m.turn.emissive.setHex(mode==='flow'?0x9d2201:0x000000)
 }
 function split(t){
  const u=Math.min(1,Math.max(0,t))
  separated=u>.001
  flow.visible=mode==='flow'&&!separated
  for(const {p,location,shift} of explode){
   p.position.set(location[0]+shift[0]*u,location[1]+shift[1]*u,location[2]+shift[2]*u)
  }
  axles.children[0].position.x=-.36*u
  axles.children[1].position.x=1.17*u
 }
 function advanceAt(seconds){
  // All speeds share one 1:100 slow-motion factor. Phase φ places a
  // tooth on one wheel opposite a gap on the other at t=0.
  const angle=tau*rpm*seconds/6000
  arm.rotation.x=shaft.rotation.x=angle
  // Ideal pure rolling with the inner race moving and the outer race fixed.
  for(const balls of rollers)balls.rotation.x=angle*.239/(2*.29)
  pinion.rotation.x=phase+angle
  driven.rotation.x=phase+PI+PI/(18*ratio)-angle/ratio
  differential.rotation.x=axles.rotation.x=-angle/ratio
  if(flow.visible){
   inputArrow.rotation.x=angle+.764
   outputArrow.rotation.x=2.144-angle/ratio
   for(const {o,route,offset} of dots)o.position.copy(route.getPointAt(T.MathUtils.euclideanModulo(seconds*.69+offset,1)))
  }
 }
 if(!preview){
  k.view([.435,.705,.862,.341][step],[.197,.243,.124,.249][step],step===0?1.046:1.001)
  if(step===0){
   k.label('定子绕组',[-1.887,.879,.311],'#ff9734',windings)
   k.label('永磁转子',[-1.465,.736,.078],'#24dbcb')
   k.label('转子轴',[.362,.538,-.496],'#bdd1e9')
  }else{
   k.label('输入 · 18 齿',[.857,C[1]+.166,C[2]],'#ffbd3d')
   k.label('从动 · '+18*ratio+' 齿',[.874,O[1]-.57,O[2]+.667],'#9bc6ff')
   k.label('输出 '+rpm/ratio+' 转/分',[2.19,O[1],O[2]],'#56d3df')
  }
  k.bind(windings,0,rpm>=6000?1200:rpm+600)
  k.bind(arm,0,rpm>=6000?1200:rpm+600)
  k.bind(driven,1,ratio>=4?2:ratio+1)
  k.tick(t=>advanceAt(t))
 }
 setMode(!preview&&step===3?'flow':'cut')
 advanceAt(0)
 return {advanceAt,split,setMode}
}
export const driveModels={edrive:buildDrive}

