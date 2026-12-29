// A conceptual, straight-running electric axle. All shafts share the local
// x direction. Exploded views translate complete subassemblies, without
// changing the angular relation between the two pitch circles.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {studyPart} from './study-part.js'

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
const cut=2.68,arc=tau-cut,begin=PI/2+cut/2
const barrelRadius=1.252,finPitch=.143,finOrigin=-2.354
const finAt=i=>finOrigin+finPitch*i
const arcSteps=(sweep,count=72)=>Math.max(6,Math.ceil(count*sweep/tau))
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
function sleeve(inner,outer,x1,x2,a=0,sweep=tau,bevel=.015,count=72,steps=arcSteps(sweep,count)){
 const b=Math.min(bevel,(outer-inner)*.37,(x2-x1)*.36)
 const section=!b?[[x1,inner],[x2,inner],[x2,outer],[x1,outer]]:
               [[x1+b,inner],[x2-b,inner],[x2,inner+b],[x2,outer-b],
                [x2-b,outer],[x1+b,outer],[x1,outer-b],[x1,inner+b]]
 const N=steps,sides=section.length
 const angles=Array.from({length:N+1},(_,i)=>a+sweep*i/N)
 const dy=angles.map(cos),dz=angles.map(sin)
 const ends=sweep<tau?2:0
 const pts=new Float32Array(3*sides*(2*(N+1)+ends))
 const indices=new Uint16Array(6*N*sides+3*ends*(sides-2))
 let v=0,t=0
 const vertex=(x,r,i)=>{pts[v++]=x;pts[v++]=r*dy[i];pts[v++]=r*dz[i]}
 const triangle=(a,b,c)=>{indices[t++]=a;indices[t++]=b;indices[t++]=c}
 for(let j=0;j<sides;j++){
  const [x0,r0]=section[j],[x1,r1]=section[(j+1)%sides]
  for(let i=0;i<=N;i++){
   const n=v/3
   vertex(x0,r0,i);vertex(x1,r1,i)
   if(i===N)continue
   triangle(n,n+1,n+2);triangle(n+2,n+1,n+3)
  }
 }
 if(ends)for(const i of [0,N]){
  const start=v/3
  for(const [x,r] of section)vertex(x,r,i)
  for(let j=1;j<sides-1;j++)triangle(start,start+j+(i?0:1),start+j+(i?1:0))
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(pts,3))
 geometry.setIndex(new T.BufferAttribute(indices,1));geometry.computeVertexNormals()
 return geometry
}
function row(parent,geo,material,locations){
 const mesh=new T.InstancedMesh(geo,material,locations.length)
 const temp=new T.Matrix4()
 locations.forEach(([x,y,z,angle=0],i)=>{
  mesh.setMatrixAt(i,temp.makeRotationX(angle).setPosition(x,y,z))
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
 const facets=12,chamfer=-length+size*.135
 solid([[-length,size*.371],[chamfer,size*.49],[.028*size,size*.49]],facets)
 solid([[0,size*.905],[.102*size,size],[.614*size,size],[.741*size,.859*size]],6)
 const thread=pts.length/3,turns=7,pitch=.69*length/turns,halfWidth=.41*pitch
 // The shank vertices are offset by half a facet. Match that angle so
 // each helical root segment seats on a single flat, including its ends.
 // Leave the full lead-in chamfer clear and run both crests into the
 // shank, with no open thread flank visible from the end of the bolt.
 const start=chamfer+.016*size+halfWidth,steps=facets*turns
 for(let j=0;j<=steps;j++){
  const a=tau*(j+.5)/facets,x=start+j*pitch/facets
  const crest=(j===0||j===steps) ? .485 : .596
  for(const [dx,r] of [[-halfWidth,.479],[0,crest],[halfWidth,.479]])pts.push(...point(x+dx,size*r,a))
  if(j===steps)break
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
 // Straight, untextured flange plates. Index each cap once and give every
 // wall its own four corners to keep the flat facets and hard bore edges.
 const {shape:outer,holes}=shape.extractPoints(34)
 const loops=[outer,...holes],positions=[],indices=[]
 for(const loop of loops){
  if(T.ShapeUtils.isClockWise(loop)!==(loop===outer))loop.reverse()
  // A full circle can end a few ulps from its first point.
  if(loop[0].distanceToSquared(loop.at(-1))<1e-22)loop.shift()
 }
 const faces=T.ShapeUtils.triangulateShape(outer,holes)
 for(const x of [0,depth])for(const loop of loops)for(const p of loop)positions.push(x,p.x,p.y)
 const n=positions.length/6
 for(const [a,b,c] of faces)indices.push(c,b,a)
 for(const [a,b,c] of faces)indices.push(n+a,n+b,n+c)
 for(const loop of loops)for(let i=loop.length-1;i>=0;i--){
  const a=loop[i],b=loop.at(i-1),j=positions.length/3
  positions.push(0,a.x,a.y,0,b.x,b.y,depth,b.x,b.y,depth,a.x,a.y)
  indices.push(j,j+1,j+3,j+1,j+2,j+3)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 return geometry
}
function bore(shape,y,z,r){
 const hole=new T.Path()
 hole.absarc(y,z,r,0,tau,true);shape.holes.push(hole)
}
// Model circular clearance holes where a detachable flange is visible.
function flange(depth,outer,inner,holes,r){
 const shape=new T.Shape()
 shape.absarc(0,0,outer,0,tau,false);bore(shape,0,0,inner)
 for(const [,y,z] of holes)bore(shape,y,z,r)
 return extrude(shape,depth)
}
function fittings(k,m){
 const ring=(p,c,x1,x2,r,inner=.001,a=0,sweep=tau,edge=.015)=>k.mesh(sleeve(inner,r,x1,x2,a,sweep,edge,r<.25?36:r<.6?48:72),c,[0,0,0],p)
 const band=(p,c,x,r,w,t=.014)=>ring(p,c,x-w/2,x+w/2,r,r-t,0,tau,.004)
 const bolts=(p,x,r,n,side,offset,size,name,note,length=.163)=>joint(p,m,radial(n,r,x,offset),size,length,side,name,note)
 return {ring,band,bolts}
}

function winding(m,p,at){
 // One conductor per tooth. The return leg climbs one wire pitch; both
 // ends turn axially out of the slot into crimp ferrules at the front.
 const r=i=>.775+.0313*i,w=i=>.102+.00345*i,front=-.123,rear=-2.299
 const pts=[],faces=[[],[]],sides=9,wire=.0148,bend=.036
 let varnish=1
 function section(x,y,z,dx,dz){
  const start=pts.length/3
  for(let j=0;j<sides;j++){
   const a=tau*j/sides,h=wire*cos(a)
   pts.push(x-dz*h,y+wire*sin(a),z+dx*h)
   if(!start)continue
   const u=start+j,v=start+(j+1)%sides
   faces[varnish].push(u-sides,u,v-sides,v-sides,u,v)
  }
 }
 function tail(i,d,j){
  const a=PI*j/8
  section(front+w(i)+bend*(1-cos(a)),r(i),d*bend*sin(a),d*sin(a),cos(a))
 }
 section(.084,r(0),-bend,-1,0)
 for(let j=4;j>=0;j--)tail(0,-1,j)
 for(let i=0;i<8;i++){
  varnish=+(i%3===0)
  for(let j=1;j<=4;j++){
   const a=PI*j/8
   section(front+w(i)*cos(a),r(i),w(i)*sin(a),-sin(a),cos(a))
  }
  for(let j=0;j<=8;j++){
   const a=PI*j/8
   section(rear-w(i)*sin(a),r(i),w(i)*cos(a),-cos(a),-sin(a))
  }
  for(let j=-4;j<=0;j++){
   const a=PI*j/8
   section(front+w(i+1)*cos(a),r(i+1),w(i+1)*sin(a),-sin(a),cos(a))
  }
 }
 for(let j=1;j<=4;j++)tail(8,1,j)
 section(.084,r(8),bend,1,0)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setIndex(faces.flat());geo.computeVertexNormals()
 geo.addGroup(0,faces[0].length,0);geo.addGroup(faces[0].length,faces[1].length,1)
 row(p,geo,[m.copper,m.turn],at).name='连续定子绕组'
 const ends=at.flatMap(([,,,a])=>[-1,1].map(d=>{
  const y=r(d>0?8:0),z=d*bend
  return [0,y*cos(a)-z*sin(a),y*sin(a)+z*cos(a),a]
 }))
 row(p,sleeve(.001,.021,.084,.128,0,tau,.004,12),m.bronze,ends).name='绕组端头'
 row(p,sleeve(.015,.024,.062,.084,0,tau,.003,12),m.insulator,ends)
}

function stator(k,m,casing,teeth,coils,cap){
 const {ring}=fittings(k,m)
 const sector=(p,x1,x2,inner,r,c,a=begin,len=arc)=>ring(p,c,x1,x2,r,inner,a,len)
 sector(casing,-2.558,.136,1.174,barrelRadius,m.blue).name='电机壳筒壁'
 sector(cap,-2.558,.136,1.174,barrelRadius,m.blue,begin-cut,cut)
 for(const [owner,a,len] of [[casing,begin,arc],[cap,begin-cut,cut]]){
  const fins=sleeve(barrelRadius,1.313,-.032,.031,a,len,.012)
  const locations=Array.from({length:17},(_,j)=>[finAt(j),0,0])
  row(owner,fins,m.deep,locations).name='环形散热筋'
  row(owner,sleeve(1.313,1.319,-.016,.016,a,len,0),m.aluminium,locations).name='散热筋顶缘'
  const rims=[[-2.575,0,0],[.072,0,0]]
  row(owner,sleeve(1.119,1.337,0,.112,a,len),m.aluminium,rims)
  row(owner,sleeve(1.31,1.347,.073,.095,a,len),m.blue,rims)
  // The stator sleeve withdraws along the shaft in the exploded view.
  // Both end lips must clear the rotor bands as well as the bearing races.
  sector(owner,-2.588,-2.53,.688,1.235,m.steel,a,len)
  sector(owner,.154,.209,.688,1.22,m.steel,a,len)
 }
 sector(teeth,-2.31,-.123,1.068,1.174,m.steel)
 row(teeth,sleeve(1.054,1.068,-.012,.012,begin,arc,0),m.silver,Array.from({length:43},(_,i)=>[-2.281+i*.05,0,0]))
 ring(casing,m.aluminium,-2.583,-2.439,1.297,1.171)
 const slots=10,alpha=PI*1.5-(slots-1)*PI/18
 const at=Array.from({length:slots},(_,j)=>[0,0,0,alpha+tau*j/18])
 const shoes=row(teeth,sleeve(.692,.748,-2.299,-.123,-.148,.296,.009,86),m.steel2,at)
 shoes.name='定子齿靴'
 const poles=row(teeth,sleeve(.748,1.054,-2.299,-.123,-.064,.128,.006),m.steel,at)
 // Thin slot liners sit on the tooth flanks, leaving room for the copper.
 const flanks=at.flatMap(([,,,a])=>[[0,0,0,a],[0,0,0,a-.156]])
 const liners=row(coils,sleeve(.748,1.052,-2.31,-.111,.064,.028,.005),m.insulator,flanks)
 studyPart([shoes,poles,liners],'定子齿与槽衬','沿转子外缘看，定子齿为磁通提供通路，齿侧的浅色槽衬隔开铜线和铁芯。调高转速时，定子齿仍固定在机壳内。')
 winding(m,coils,at)
 for(const a of [begin,begin+arc]){
  for(const [r,c,depth] of [[1.211,m.blue,.041],[1.158,m.bright,.012]]){
   const line=k.soft([2.63,.045,depth],c,point(-1.21,r,a),casing)
   line.rotation.x=a
  }
 }
}


// A coarse inscribed bore cuts into passing balls between its vertices.
// Refine just the rolling surface, keeping the original mounting facets
// aligned with the shaft and the retaining bands. Stitch each bevel once.
function raceway(x,outer){
 const n=outer?48:36,fine=n*8,b=.015,h=outer?.123:.095
 const innerR=outer?.341/cos(PI/fine):.177,outerR=outer?.408:.239
 const lo=outer?fine:n,hi=outer?n:fine
 const profile=[[-h+b,innerR,lo],[h-b,innerR,lo],[h,innerR+b,n],[h,outerR-b,n],
  [h-b,outerR,hi],[-h+b,outerR,hi],[-h,outerR-b,n],[-h,innerR+b,n]]
 const points=[],indices=[]
 function loop([dx,r,count]){
  const start=points.length/3
  repeat(count,j=>points.push(...point(x+dx,r,tau*j/count)))
  return j=>start+j%count
 }
 for(let i=0;i<profile.length;i++){
  const p=profile[i],q=profile[(i+1)%profile.length],left=loop(p),right=loop(q)
  let s=0,t=0
  // Advance the edge whose next vertex comes first around the circle.
  while(s<p[2]||t<q[2]){
   indices.push(left(s),right(t))
   if((s+1)*q[2]<=(t+1)*p[2])indices.push(left(++s))
   else indices.push(right(++t))
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 return geometry
}
function rotor(k,m,arm,shaft,bearings,endcap){
 const rollers=[]
 const {ring,band}=fittings(k,m)
 ring(shaft,m.steel,-3.116,1.264,.177,.046).name='转轴轴身'
 for(const [x1,x2] of [[-3.054,-2.93],[-2.575,-2.405],[-.023,.038],[.077,.178],[.368,.601]])
  ring(shaft,m.bright,x1,x2,.201,.177)
 row(shaft,sleeve(.006,.046,0,.018,0,tau,.015,36),m.graphite,[[-3.086,0,0],[1.208,0,0]])
 ring(arm,m.graphite,-2.281,-.147,.566,.177)
 const stack=Array.from({length:39},(_,i)=>[-2.234+.0538*i,0,0])
 row(arm,sleeve(.566,.588,-.014,.014,0,tau,0,48),m.steel,stack)
 const magnet=sleeve(.588,.633,-2.224,-.18,-.291,.582,.012,76)
 const poleFace=sleeve(.633,.646,-2.181,-.214,-.245,.49,.005,76)
 const strip=rounded(.401,.009,.021,.004),edge=rounded(.317,.009,.017,.004)
 for(const j of [0,1]){
  const offset=j*PI/4
  studyPart([
   row(arm,magnet,j?m.tealEdge:m.redEdge,radial(4,0,0,offset)),
   row(arm,poleFace,j?m.teal:m.red,radial(4,0,0,offset)),
   row(arm,strip,j?m.bright:m.gold,[-1.931,-1.232,-.522].flatMap(x=>radial(4,.650,x,offset))),
   row(arm,edge,j?m.tealEdge:m.redEdge,[-.151,.151].flatMap(a=>radial(4,.65,-1.989,offset+a)))
  ],'转子永磁体','红色和青色交替标出朝外的两种磁极。磁体与定子旋转磁场相互作用，产生转矩。跟踪同一块磁体，它每转一圈，电机轴也转一圈。')
 }
 const ends=[[-2.32,0,0],[-.108,0,0]],middle=[[-1.64,0,0],[-.805,0,0]]
 row(arm,sleeve(.637,.656,-.0315,.0315),m.steel2,ends)
 row(arm,sleeve(.646,.656,-.0315,.0315),m.steel2,middle)
 row(arm,sleeve(.656,.663,-.0095,.0095,0,tau,.004),m.silver,[...ends,...middle]).name='转子束环亮边'
 const plateRib=rounded(.032,.302,.05,.01)
 const plateHoles=radial(8,.48,0,PI/8),plateBody=flange(.078,.637,.187,plateHoles,.024)
 for(const [x,d] of [[-2.32,-1],[-.108,1]]){
  const loc=plateHoles.map(([,y,z,a])=>[x+.039*d,y,z,a])
  const plate=mark(k.mesh(plateBody,m.aluminium,[x-.039,0,0],arm),'转子端板',[d,0,0],'端板夹持转子铁芯。周向孔与紧固件一一对应。')
  const face=d>0?.078:0
  // Carry the raised hub and stiffening webs with each removable end plate.
  ring(plate,m.steel2,d>0?face:-.046,d>0?face+.046:0,.249,.187)
  row(plate,plateRib,m.aluminium,radial(8,.399,face+d*.016)).name='端板加强筋'
  ring(shaft,m.silver,x-.039-(d<0?.046:0),x+.039+(d>0?.046:0),.187,.177)
  joint(arm,m,loc,.035,.16,d,d<0?'转子后端板':'转子前端板','穿过端板，与转子端部的螺纹孔配合。图中省略内部螺纹孔的具体结构。')
 }
 const raceBands=sleeve(.408,.424,-.0435,.0435,0,tau,.004,48)
 const rollingElement=new T.SphereGeometry(.051,14,9)
 for(const x of [-2.67,.273]){
  const out=[Math.sign(x),0,0]
  const race=mark(k.mesh(raceway(x,true),m.graphite,[0,0,0],bearings),'轴承外圈',out,'安装在端盖或壳体内侧，支承滚动体。')
  row(race,raceBands,m.steel2,[[x-.0795,0,0],[x+.0795,0,0]])
  const inner=mark(k.mesh(raceway(x,false),m.silver,[0,0,0],shaft),'轴承内圈',out,'内圈装在转子轴上，示意随轴一起转动。')
  studyPart(inner,'轴承内圈','看转子轴两端紧贴轴身的银色圆环。内圈固定在轴上，转速等于电机转速。只改变减速比，内圈转速保持不变。')
  const balls=mark(row(bearings,rollingElement,m.bright,radial(15,.29,x)),'轴承钢球',out,'滚动体沿内、外滚道之间的环形路径公转。动画省略保持架和球的自转。')
  studyPart(balls,'轴承钢球','两圈之间的钢球靠滚动支承转轴。外圈固定，内圈带动钢球绕轴公转。调高电机转速，公转也加快。图中省略保持架和钢球自转。')
  rollers.push(balls)
  mark(band(bearings,m.aluminium,x,.424,.072,.016),'轴承外圈定位环',out,'在壳体内给轴承外圈提供轴向定位。')
 }
 const endHoles=radial(12,1.233,-2.777,.03)
 mark(k.mesh(flange(.188,1.298,.426,endHoles,.034),m.aluminium,[-2.777,0,0],endcap),'电机端盖法兰',[-1,0,0],'螺栓穿过周边通孔，把端盖法兰压向机壳的配合面。')
 // Seat the rear boss on the cover face. Break its spokes at the two
 // annular ribs so the machined edges remain visible from oblique views.
 ring(endcap,m.deep,-2.823,-2.777,1.167,.426)
 ring(endcap,m.aluminium,-2.876,-2.823,.584,.363)
 ring(endcap,m.graphite,-2.954,-2.876,.447,.259)
 ring(endcap,m.deep,-3.102,-2.954,.337,.205)
 for(const [a,b] of [[.584,.728],[.756,1.024],[1.052,1.16]])
  row(endcap,rounded(.053,b-a,.096,.013),m.aluminium,radial(12,(a+b)/2,-2.8495,PI/12))
 joint(endcap,m,endHoles,.05,.301,-1,'端盖','穿过端盖法兰，旋入机壳端部的螺纹连接处，靠预紧力夹持端盖。')
 ring(endcap,m.blue,-3.154,-3.102,.328,.205)
 for(const r of [.756,1.052])band(endcap,m.steel2,-2.8495,r,.053,.028)
 row(endcap,rounded(.026,.172,.047,.009),m.bright,radial(12,.89,-2.889,PI/12))
 band(endcap,m.gold,-2.8945,.522,.037,.027)
 row(endcap,rounded(.03,.078,.052,.009),m.silver,radial(24,.39,-2.969))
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
 const geometry=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:false,curveSegments:36})
 geometry.applyMatrix4(transform)
 const rim=k.mesh(geometry,body,[.846-depth/2,0,0],parent)
 rim.name='tooth-profile'
 rim.userData.teeth=teeth;rim.userData.pitchRadius=R
}

// Illustrative longitudinal splines. Build the shaft and socket from the
// same profile so they can slide axially without losing angular alignment.
function coupling(k,m,shaft,hub,label,start,end,seat,stop,inner,outer,root,tip,angle=0){
 const pitch=tau/12
 const contour=(gap=0)=>{
  const pts=[]
  repeat(12,i=>{
   for(const [a,r] of [[-.5,root],[-.28,root],[-.19,tip],[.19,tip],[.28,root]]){
    const t=i*pitch+a*pitch
    pts.push(new T.Vector2((r+gap)*cos(t),(r+gap)*sin(t)))
   }
  })
  return pts
 }
 const round=r=>Array.from({length:36},(_,j)=>new T.Vector2(r*cos(j*tau/36),r*sin(j*tau/36)))
 const male=new T.Shape(contour()),female=new T.Shape(round(outer))
 male.holes.push(new T.Path(round(inner).reverse()))
 female.holes.push(new T.Path(contour(.0015).reverse()))
 const spline=k.mesh(extrude(male,end-start),m.bright,[start,0,0],shaft)
 spline.name=label+'外花键'
 const socket=k.mesh(extrude(female,stop-seat),m.steel2,[seat,0,0],hub)
 socket.name=label+'内花键';socket.rotation.x=-angle
 if(label==='输入轴')studyPart([spline,socket],'输入轴花键','对照转子轴端的纵齿与小齿轮孔内的齿槽。两者嵌合后，齿侧相互推压来传递转矩，小齿轮始终按电机转速转动。')
 else studyPart([spline,socket],'半轴花键','左右半轴内端的纵齿分别嵌入差速器两侧的齿槽，靠齿侧传递转矩。等速直行时，两处花键的转速都等于电机转速除以减速比。')
}

function gaiter(){
 // Continuous bellows with a cylindrical seat for the clamp at either end.
 const profile=[[.04,.203],[.093,.203]]
 for(let i=0;i<6;i++){
  const x=.133+i*.081,r=.239-i*.011
  profile.push([x-.011,r-.004],[x,r],[x+.011,r-.004])
  if(i<5)profile.push([x+.035,r-.04],[x+.046,r-.04])
 }
 profile.push([.578,.149],[.63,.149],[.63,.106],[.538,.106],[.217,.187],[.04,.187],[.04,.203])
 const geo=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),36)
 return geo.rotateZ(-PI/2)
}

function reducer(k,m,small,large,differential,axles,caseBack,cover,ratio,shaft){
 const {ring,band,bolts}=fittings(k,m)
 const A=D/(1+ratio),B=D-A
 spur(k,small,m,18,A,.444,.222,m.input)
 spur(k,large,m,18*ratio,B,.406,.833*B,m.aluminium)
 ring(small,m.graphite,.601,1.119,.222,.204)
 band(small,m.bronze,1.131,.221,.024,.017)
 coupling(k,m,shaft,small,'输入轴',.601,1.216,.601,1.143,.177,.204,.184,.197,phase)
 // Angular witness marks turn with their wheel, one mark per revolution.
 const witness=(p,x,r,w,c)=>k.mesh(rounded(.012,w,.051,.006),c,[x,r,0],p)
 witness(small,1.074,A*.8,.065*A,m.graphite)
 witness(large,1.055,B*.88,.073*B,m.deep)
 ring(large,m.steel,.746,.982,.746*B,.41)
 ring(large,m.tealEdge,.649,1.061,.833*B,.746*B)
 band(large,m.gold,1.0685,.827*B,.015,.028)
 band(large,m.teal,1.068,.767*B,.014,.019)
 ring(large,m.graphite,.982,1.002,.492*B,.41)
 const seats=radial(16,.599*B,1.029,PI/16)
 const front=mark(k.mesh(flange(.047,.718*B,.492*B,seats,.033),m.deep,[.982,0,0],large),'齿轮连接法兰',[1,0,0],'用周向紧固件将大轮的轮辐盘与差速器壳连接。法兰与大轮一起旋转。')
 row(front,rounded(.074,.216*B,.107,.017),m.steel,radial(8,.605*B,.047+.037)).name='前部法兰筋'
 const rear=mark(ring(differential,m.steel2,.658,.746,.667*B,.447),'差速器背部法兰',[-1,0,0],'位于轮辐盘背面，为连接紧固件提供支撑。')
 const span=.655*B-.484
 row(rear,rounded(.054,span,.074,.014),m.steel,radial(8,.484+span/2,.631,phase+PI+PI/(18*ratio))).name='背部法兰筋'
 joint(large,m,seats,.041,.349,1,'从动轮连接','穿过连接法兰和轮辐盘，与差速器壳背部法兰的螺纹连接，保持两者共同转动。')
 studyPart([front,rear,...large.children.filter(o=>o.userData.joint==='从动轮连接')],'齿轮连接法兰','沿大齿轮端面看，一圈螺栓把轮辐盘夹在两片法兰之间。大轮和差速器壳因此同步转动，算出大轮转速就能读出壳体转速。')
 ring(differential,m.steel2,.544,.658,.484,.191)
 ring(differential,m.graphite,.658,.746,.447,.191)
 ring(differential,m.steel2,.746,1.002,.41,.191)
 ring(differential,m.steel2,1.002,1.093,.484,.191)
 ring(differential,m.blue,1.093,1.455,.461,.194)
 ring(differential,m.steel2,1.455,1.585,.374,.194)
 row(differential,rounded(.362,.016,.088,.007),m.bright,radial(8,.469,1.274,PI/8))
 band(differential,m.gold,1.4825,.468,.055,.094)
 bolts(differential,1.585,.296,8,1,.13,.043,'差速器壳盖','轴向紧固件使壳盖和壳体贴合。图中未展开内侧差速齿轮。',.201)
 // Machine flat flanks and a short lead-in at each end. The 72 repeated
 // teeth need just three axial sections instead of rounded box corners.
 const bellows=gaiter(),splineHeight=.023,bevel=.005
 const y=splineHeight/2-bevel,z=.009-bevel
 const tooth=new T.Shape([[-y,-z],[y,-z],[y,z],[-y,z]].map(p=>new T.Vector2(...p)))
 const spline=new T.ExtrudeGeometry(tooth,{depth:.11,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
 spline.translate(0,0,-.055).applyMatrix4(transform)
 // Seat the 18 flat tooth roots on alternate facets of the 36-sided sleeve.
 // The half-step lines each tooth up with a face, not a ridge. End the
 // sleeve bevel outside the two rows so the outer roots stay supported.
 const seatRadius=.139,halfStep=PI/36,toothRadius=seatRadius*cos(halfStep)+splineHeight/2
 for(const [x1,x2] of [[-2.178,.702],[1.303,3.317]]){
  const side=x1>0,base=side?1.694:-.109,dir=side?1:-1
  const half=mark(k.group([0,0,0],axles),side?'右半轴组件':'左半轴组件',[dir,0,0],'花键端与配合的内花键相接，轴段传递转矩。左右只区分画面中的位置。')
  const rod=mark(ring(half,m.silver,x1,x2,.106,.036),'半轴轴杆',[dir,0,0],'轴杆将转矩传往车轮侧，图中截去车轮及另一端的万向节。')
  if(side)coupling(k,m,rod,differential,'右半轴',1.303,1.489,1.305,1.476,.106,.194,.126,.151)
  else coupling(k,m,rod,differential,'左半轴',.24,.702,.546,.701,.106,.191,.126,.151)
  const housing=mark(ring(half,m.steel,base-.205,base+.203,.187,.106),'内侧万向节壳体',[dir,0,0],'容纳万向节机构，允许两段轴成角度传递转矩。内部运动副未展开。')
  const boot=mark(k.group([0,0,0],half),'半轴防尘套',[dir,0,0],'波纹结构允许弯曲，并帮助阻挡污染物和保持润滑脂。')
  k.mesh(bellows,m.wire,[base,0,0],boot).rotation.y=side?0:PI
  const clamps=[.067,.602].map(dx=>mark(band(half,m.bright,base+dir*dx,dx<.1?.223:.169,.044,.02),'防尘套卡箍',[dir,0,0],'位于防尘套两端，保持套口贴合轴段。'))
  studyPart([housing,boot,...clamps],'内侧万向节','万向节允许两段轴成角度传递转矩。观察半轴内端随轴转动的波纹套，两道卡箍收紧套口，阻挡灰尘并留住润滑脂。内部机构已省略。')
  const outer=side?3.071:-1.955
  // Follow the two adjacent shaft facets and withdraw with the shaft.
  const mid=side?2.621:-1.267,span=(side?.439:.983)/2
  k.mesh(sleeve(.106,.1115,mid-span,mid+span,-tau/36,tau/18,.002,36,2),m.tealEdge,[0,0,0],rod).name='半轴转动标记'
  ring(rod,m.steel2,outer-.167,outer+.167,seatRadius,.106,0,tau,.003).name='轮端花键轴套'
  row(rod,spline,m.bright,[-1,1].flatMap(d=>radial(18,toothRadius,outer+d*.104,halfStep))).name='轮端花键'
  ring(rod,m.graphite,outer-.044,outer+.044,.179,seatRadius)
  band(rod,m.gold,outer,.182,.026,.003)
  const tip=side?x2:x1
  band(rod,m.steel2,tip-dir*.026,.036,.024,.029)
  band(rod,m.bright,tip-dir*.022,.123,.044,.017)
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
 plate(back,.348,.514,m.graphite,.426,.211).name='后箱体孔板'
 plate(back,.425,.512,m.aluminium,a,b,true,false,.023)
 // The motor-side pilot reaches the front lip of the motor. On the back
 // face, leave the two bores clear for the outer race and sliding splines.
 const input=k.group(C,back),output=k.group(O,back)
 studyPart([input,output],'减速器轴孔座','看后箱体上的两个孔座，它们对应两根平行轴。换用更大的减速比时，两孔中心距不变，小轮节圆变小，大轮节圆变大。')
 ring(input,m.aluminium,.209,.348,.501,.426).name='输入端轴承座'
 ring(input,m.steel2,.209,.235,.733,.501)
 row(input,rounded(.113,.204,.055,.012),m.aluminium,radial(10,.603,.2915))
 ring(output,m.aluminium,.239,.348,.34,.211)
 ring(output,m.steel2,.239,.514,.211,.156).name='左半轴孔衬套'
 band(output,m.blue,.267,.346,.026,.006)
 const web=radial(12,0,0,.135)
 for(const short of [true,false]){
  const span=short?.42:.9
  const ribs=web.filter(([,,,t])=>(cos(t-phase-PI)>.8)===short)
  row(output,rounded(.088,span,.064,.014),m.aluminium,ribs.map(([,,,t])=>[...point(.304,.34+span/2,t),t]))
 }
 plate(cover,.582,.636,m.deep,a,b,true,false,.02)
 plate(cover,1.149,1.193,m.aluminium,a,b,true,false,.02)
 mark(plate(cover,.514,1.239,m.aluminium,.601,1.305,true),'减速器围壳',front,'围壳包围一对外啮合齿轮，齿轮啮合区的空腔连通。')
 mark(plate(cover,1.239,1.258,m.deep,.601,1.305,true,true),'箱盖密封垫',front,'示意箱盖和围壳接合平面之间的密封边界。通孔为箱盖螺栓留出位置。')
 mark(plate(cover,1.258,1.358,m.steel,.207,.501,false,true),'减速器箱盖板',front,'箱盖通过边缘法兰与围壳贴合，两个轴孔与电机轴、差速器轴线对齐。')
 joint(cover,m,holes,.046,.219,1,'减速器箱盖','圆周上的六角头紧固件穿过盖板与密封垫，将箱壳接合面夹紧。')
 // A single raised face avoids two coincident disks where the lobes meet.
 plate(cover,1.358,1.391,m.aluminium,.313,.552,false,false,-.139)
 for(const [center,radius] of [[C,a],[O,b]]){
  const p=k.group([0,center[1],center[2]],cover),large=center===O
  const start=large?.552:.313,end=.8*radius
  const ribs=radial(large?12:8,(start+end)/2,1.424,.16).filter(([,y,z])=>{
   const other=large?C:O
   return Math.hypot(y+center[1]-other[1],z+center[2]-other[2])>(large?.74:1.332)
  })
  row(p,rounded(.066,end-start,.085,.016),m.aluminium,ribs)
  if(large){
   // The shoulder must clear the rotating cap bolts. Its opening also
   // passes over the wider rubber gaiter when the cover is pulled off.
   ring(p,m.aluminium,1.358,1.645,.552,.487)
   band(p,m.blue,1.493,.56,.067,.008)
   ring(p,m.aluminium,1.645,1.691,.551,.253)
   ring(p,m.graphite,1.691,1.729,.343,.253)
  }else{
   ring(p,m.aluminium,1.358,1.465,.313,.207)
   mark(ring(p,m.deep,1.465,1.529,.301),'输入轴盖帽',front,'封闭输入轴一侧的外部开口，省略密封及固定细节。')
  }
 }
}

// A casting between fins follows the same facets as the barrel. A circular
// approximation here would leave daylight under its edges in a side view.
// Local x points away from the shaft, y runs along it, z is transverse.
function saddle(side,x,z,face,halfSpan,width){
 const path=[],steps=arcSteps(arc)
 const sample=i=>{
  const a=begin+arc*i/steps
  return [side*barrelRadius*cos(a)-x,barrelRadius*sin(a)-z]
 }
 for(let i=0;i<steps;i++){
  let [r0,z0]=sample(i),[r1,z1]=sample(i+1)
  if(r0+x<0||r1+x<0)continue
  if(z0>z1){[z0,z1]=[z1,z0];[r0,r1]=[r1,r0]}
  const lo=Math.max(-halfSpan,z0),hi=Math.min(halfSpan,z1)
  if(lo>=hi)continue
  const edge=t=>new T.Vector2(r0+(r1-r0)*(t-z0)/(z1-z0),-t)
  path.push(edge(lo))
  if(hi===halfSpan)path.push(edge(hi))
 }
 path.sort((a,b)=>b.y-a.y)
 path.push(new T.Vector2(face,-halfSpan),new T.Vector2(face,halfSpan))
 const profile=new T.Shape(path)
 return new T.ExtrudeGeometry(profile,{depth:width,bevelEnabled:false})
  .translate(0,0,-width/2).rotateX(-PI/2)
}

function supports(k,m,parent){
 // Two independently selectable feet. Local +x of a fastener array points
 // downwards after the quarter turn, hence both parts leave the seat below.
 const web=saddle(-1,1.512,-.379,-.19,.238,.056)
 const seats=[[-.064,-.133,-.176],[-.064,.133,-.176],[-.064,-.133,.176],[-.064,.133,.176]]
 const pad=new T.Shape()
 pad.moveTo(-.224,-.285);pad.lineTo(.224,-.285);pad.lineTo(.224,.285);pad.lineTo(-.224,.285);pad.closePath()
 for(const [,y,z] of seats)bore(pad,y,z,.033)
 const flange=extrude(pad,.068),shoe=rounded(.058,.426,.521,.01)
 const neck=rounded(.128,.384,.148,.021),cradle=rounded(.079,.49,.438,.024)
 const isolator=rounded(.037,.453,.391,.012),tread=rounded(.016,.059,.348,.007)
 for(const x of [-2.131,-.471]){
  const anchor=k.group([x,-1.512,-.379],parent)
  anchor.rotation.z=-PI/2
  studyPart(anchor,'电机安装支座','看机壳底部的两处支座。转子受到驱动转矩时，定子承受反向转矩，机壳再把它传给支座。调高转速，支座仍固定不动。')
  const base=mark(k.group([0,0,0],anchor),'电机安装支座',[1,0,0],'支座连接机壳与外部承载结构，承受支承反力及驱动反转矩。省略车身侧的连接件。')
  k.mesh(flange,m.steel2,[-.132,0,0],base).name='支座孔板'
  k.mesh(neck,m.aluminium,[0,0,0],base).name='支座腹板'
  k.mesh(cradle,m.blue,[.1035,0,0],base).name='支座底板'
  k.mesh(isolator,m.wire,[.1615,0,0],base).name='支座隔垫'
  row(base,tread,m.steel,[-2,-1,1,2].map(i=>[.188,i*.079,0])).name='支座踏条'
  k.mesh(tread,m.bright,[.188,0,0],base).name='支座中条'
  k.mesh(shoe,m.aluminium,[-.161,0,0],anchor).name='机壳安装凸台'
  const gaps=Array.from({length:16},(_,j)=>[0,finAt(j+.5)-x,0]).filter(([,dy])=>Math.abs(dy)<.175)
  row(anchor,web,m.aluminium,gaps).name='机壳支座弧筋'
  joint(anchor,m,seats,.048,.127,1,'支座连接','从支座通孔穿入壳体侧的安装凸台，夹持支座。与车身的连接另行省略。')
 }
}

function plugs(k,m,p){
 // Orange leads terminate at the edge of the model, clear of the cut face.
 // Feet land on the casing between adjacent fins, above the stator yoke.
 const feet=row(p,saddle(1,0,0,1.319,.0775,.063),m.steel2,[1.5,8.5].map(j=>[0,-finAt(j),0]))
 feet.name='接线座弧脚';feet.rotation.z=PI/2;feet.position.set(0,C[1]-p.position.y,C[2])
 k.soft([1.328,.1035,.736],m.graphite,[-1.676,1.63875,-.697],p,.025).name='接线座底壳'
 const lid=mark(k.group([0,0,0],p),'接线座上盖',[0,1,0],'封闭接线座的顶部。示意图省略电气绝缘及内部导体的连接细节。')
 k.soft([1.397,.083,.7535],m.aluminium,[-1.676,1.732,-.70575],lid,.027).name='接线座盖板'
 const top=k.group([0,0,0],p),seats=[]
 top.rotation.z=PI/2
 for(const x of [-2.271,-1.08])for(const z of [-.963,-.43])seats.push([1.7735,-x,z])
 joint(top,m,seats,.04,.142,1,'接线盒盖','轴向压紧上盖与盒体。只表示盖板机械固定，与接线端子的导电功能分开。',true)
 const socket=rounded(.272,.176,.126,.021)
 const cuff=sleeve(.024,.068,0,.148,0,tau,.007,24)
 const crimp=sleeve(.068,.073,.074,.116,0,tau,.002,24)
 const terminal=sleeve(.006,.024,0,.143,0,tau,.002,24)
 for(let i=0;i<3;i++){
  const x=-1.249-.326*i
  const lead=mark(k.group([0,0,0],p),'电机相线组件',[0,.6,.8],'橙色表示带绝缘护套的电机引线。另一端通往画面以外的逆变器。')
  studyPart(lead,'电机相线组件','沿三根橙色引线找到接线座。逆变器通过相线把三相交流电送入绕组，建立旋转磁场。调高电机转速，线束仍随机壳保持静止。')
  k.mesh(socket,m.black,[x,1.675,-.266],lead).name='相线插座'
  k.rod([x,1.675,-.203],[x,1.675,-.119],.078,m.amber,lead).name='相线接头'
  k.rod([x,1.675,-.119],[x,1.675,-.055],.082,m.wire,lead).name='相线护圈'
  const y=1.6-.083*i,z=.652-.142*i
  const points=[[x,1.675,-.055],[x,1.675,.003],[x-.041,1.604,.088],[x-.258,y,z-.081],[-2.563,y,z],[-2.934,y-.033,z],[-3.113,y-.17,z]]
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  k.mesh(new T.TubeGeometry(path,46,.055,10),m.amber,[0,0,0],lead).name='相线护套'
  // Use the actual tube end plane for the recessed contact and crimp collar.
  const orientation=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),path.getTangentAt(1))
  for(const [geo,paint,name] of [[cuff,m.graphite,'尾端绝缘套'],[crimp,m.gold,'尾端压环'],[terminal,m.bronze,'尾端接触芯']]){
   const end=k.mesh(geo,paint,points.at(-1),lead)
   end.quaternion.copy(orientation);end.name=name
  }
 }
 row(lid,rounded(.062,.03,.422,.011),m.aluminium,[-2.228,-1.955,-1.676,-1.398,-1.123].map(x=>[x,1.7885,-.697])).name='接线座上盖加强筋'
}

export function buildDrive(k,values=[3000,3],step=0,preview=false){
 const [rpm,ratio]=values
 const m=paints(),explode=[]
 const part=(concept,location,shift=[0,0,0],key='')=>{
  const p=k.group(location)
  const outward=shift.some(Boolean)?new T.Vector3(...shift).normalize().toArray():[1,0,0]
  const note={
   'motor-shell':'主壳固定定子，把反作用转矩传给安装支座。观察筒壁外侧的环形散热筋，它们增大了散热面积。',
   'motor-cover':'剖面视图隐去这段机壳，便于观察转子外缘与定子齿之间的气隙。切换到整机视图，看看这段筒壁原来的位置。',
   'rear-cover':'端盖固定在机壳后端，中心孔支承轴承外圈。沿转子轴观察，轴和轴承内圈一起转动，端盖和外圈保持静止。'
  }[key]
  mark(p,({'motor-shell':'电机主壳','motor-cover':'机壳剖切区','rear-cover':'电机端盖','gear-case':'减速器后箱体','gear-cover':'减速器前盖'})[key]||concept,outward,note||parts[concept])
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
 const terminals=part('高压接线座',[0,.108,0],[-.68,.43,0])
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
 // Keep the workshop's individual fasteners and part codes. In the classroom
 // the end supports, shaft and magnetic circuit are compared by function.
 studyPart([caseOuter,cap],'电机壳体','看蓝色筒壁上的环形散热筋，它们增大了散热面积。机壳固定定子并传递反作用转矩。调高电机转速，机壳与定子都不转。')
 studyPart(lid,'电机端盖','沿转子轴看向电机后端，圆形端盖的中心孔支承轴承外圈。端盖固定在机壳上，调高电机转速时，轴在孔内转得更快。')
 studyPart(terminals,'高压接线座','看机壳上方带盖的接线座。它把逆变器送来的三相交流电引入定子绕组，电机变速时盒体仍固定不动。图中省略电池和逆变器内部。')
 studyPart(windings,'定子绕组','橙色铜线绕在定子齿上。相位错开的三相电流建立旋转磁场，带动永磁转子同步转动。调高电机转速时，绕组本身仍固定不动。')
 studyPart(arm,'永磁转子','两端的圆板夹持转子铁芯，外缘磁体隔着气隙与定子磁场相互作用。稳定同步运行时，转子与旋转磁场同速，带动轴和小齿轮。')
 studyPart(shaft,'转子轴','沿转子中心的长轴找到输入小齿轮。轴把转矩传给小齿轮，两者转速相同。轴转矩固定为 120 牛·米时，转速越高，输入功率越大。')
 studyPart(bearings,'支承轴承','看转子轴两端的外圈和定位环。外圈固定在壳体中，钢球在内外圈之间滚动，既能支承转轴又能减小摩擦。调速时外圈保持静止。')
 studyPart(differential,'差速器壳','大齿轮带着差速器壳同步转动。忽略损失，壳体转矩等于电机轴转矩乘减速比。两根半轴共同分担这个总转矩，图中省略内部机构。')
 studyPart(axles,'驱动半轴','从差速器两侧向外看，半轴把转矩传向车轮。等速直行时，左右半轴都与差速器壳同速。亮点只表示动力去向，不能用来读转速。')
 stator(k,m,caseOuter,iron,windings,cap)
 const rollers=rotor(k,m,arm,shaft,bearings,lid)
 reducer(k,m,pinion,driven,differential,axles,caseBack,cover,ratio,shaft)
 plugs(k,m,terminals)
 supports(k,m,caseOuter)
 const flow=k.group(),dots=[]
 const pulse=new T.SphereGeometry(.058,32,22),translation=new T.Matrix4(),position=new T.Vector3()
 // Yellow and cyan moving pulses indicate transmission direction, independent
 // of magnitude. The two curved arrows below turn at the actual gear ratio.
 function path(points,c,concept){
  const section=k.group([0,0,0],flow)
  section.userData.concept=concept
  const route=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  k.mesh(new T.TubeGeometry(route,Math.max(12,points.length*5),.017,8,false),m.flowInk,[0,0,0],section)
  const o=row(section,pulse,c,[points[0],points[0],points[0]])
  o.instanceMatrix.setUsage(T.DynamicDrawUsage)
  dots.push({o,route})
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
  axles.children[0].position.x=-.45*u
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
   for(const {o,route} of dots){
    for(let i=0;i<o.count;i++){
     route.getPointAt(T.MathUtils.euclideanModulo(seconds*.69+i/o.count,1),position)
     o.setMatrixAt(i,translation.setPosition(position))
    }
    o.instanceMatrix.needsUpdate=true;o.boundingSphere=o.boundingBox=null
   }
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

