// Dynamic, idealised sectional teaching models. Coordinates measure the
// centres of the joints. Drawings are generated here, not from CAD meshes.
import * as T from 'three'
import {crankState,timingState} from './combustion.js'
import {pistonState} from './motor.js'
import {buildMotor,valveLift} from './motor-models.js'
import {fastenerKit} from './fasteners.js'
import {studyPart} from './study-part.js'
import {batchRigidParts} from './batches.js'
const {PI,sin,cos}=Math,TAU=2*PI
const v=a=>new T.Vector3(...a)
// Closed axial section. The hole remains open from both ends.
const turned=profile=>new T.LatheGeometry([...profile,profile[0]].map(([r,y])=>new T.Vector2(r,y)),40)
// Instance only descendants fixed relative to this particular joint.
// Its motion carries the batch, so there is no per-frame upload and the
// logical parts remain in place for picking and individual inspection.
const subset=nodes=>({traverse:visit=>nodes.forEach(node=>node.traverse(visit))})
const batchAt=(joint,nodes=joint.children)=>batchRigidParts({root:joint},subset(nodes))
function finishes(k){
 const m=(color,t=.48)=>{const x=k.mat(color,1,t,.248);x.side=T.DoubleSide;return x}
 const steel=m('#d3e1ef',.71),navy=m('#183960'),edge=m('#6687aa',.64),ivory=m('#f2f9ff',.32)
 const blue=m('#165fe5',.31),gold=m('#ffac2e',.55),orange=m('#f85a17',.36),teal=m('#00a6aa',.33)
 const graphite=m('#253345',.64),copper=m('#aa591c',.36)
 const discs=new Map(),rings=new Map()
 const disc=(g,x,y,z,r,h,m,n=48)=>{
  const key=[r,h,n].join(',')
  if(!discs.has(key))discs.set(key,new T.CylinderGeometry(r,r,h,n))
  const o=k.mesh(discs.get(key),m,[x,y,z],g);o.rotation.x=PI/2;return o
 }
 const tor=(g,p,r,t,mat)=>{
  const key=r+','+t
  if(!rings.has(key))rings.set(key,new T.TorusGeometry(r,t,10,64))
  return k.mesh(rings.get(key),mat,p,g)
 }
 const radial=(g,x,y,z,r,n,size,mat)=>{
  const mesh=new T.InstancedMesh(new T.BoxGeometry(...size),mat,n)
  for(let j=0;j<n;j++){
   const a=TAU*j/n
   mesh.setMatrixAt(j,new T.Matrix4().makeRotationZ(-a).setPosition(x+r*sin(a),y+r*cos(a),z))
  }
  g.add(mesh);return mesh
 }
 const spindle=(g,y,r)=>[
  disc(g,0,y,.021,r,.138,gold),
  disc(g,0,y,.1,r*.824,.032,graphite),
  disc(g,0,y,.125,r*.673,.051,steel),
  disc(g,0,y,.157,r*.318,.016,navy,6),
  tor(g,[0,y,.154],r*.562,.009,ivory)
 ]
 return {steel,navy,edge,ivory,blue,gold,orange,teal,graphite,copper,disc,tor,radial,spindle}
}
// Indexed faces keep the six blind counterbores and the through holes in
// one wheel. Split the normals only where the flat faces meet the walls.
function crankWheel(radius,half,stations,pocketRadius,floor,boltRadius){
 const vertices=[],normals=[],indices=[]
 const circle=(x,y,r,n,base=-half,inside=true)=>{
  const points=Array.from({length:n},(_,i)=>{
   const a=(inside?-1:1)*TAU*i/n
   return new T.Vector2(x+r*sin(a),y-r*cos(a))
  })
  const start=vertices.length/3
  for(const [i,p] of points.entries()){
   const j=start+i*2,h=start+(i+1)%n*2,d=(inside?-1:1)/r
   vertices.push(p.x,p.y,base,p.x,p.y,half)
   for(let f=0;f<2;f++)normals.push(d*(p.x-x),d*(p.y-y),0)
   indices.push(j,h,j+1,j+1,h,h+1)
  }
  return points
 }
 const cap=(outer,holes,z,sign)=>{
  const start=vertices.length/3
  for(const ring of [outer,...holes])for(const p of ring){
   vertices.push(p.x,p.y,z);normals.push(0,0,sign)
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(outer,holes))
   indices.push(start+a,start+(sign>0?b:c),start+(sign>0?c:b))
 }
 const rim=circle(0,0,radius,48,-half,false)
 const bores=stations.map(({bx,by})=>circle(bx,by,boltRadius,24))
 const pockets=stations.map(({x,y})=>circle(x,y,pocketRadius,48,floor))
 cap(rim,[...bores,...pockets],half,1)
 cap(rim,bores,-half,-1)
 for(const pocket of pockets)cap(pocket,[],floor,1)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geometry.setIndex(indices)
 return geometry
}
function crank(k,[r,L],step){
 const c=finishes(k),{navy,steel,blue,orange,gold,teal,graphite,ivory,copper,edge}=c
 const screw=fastenerKit(k,steel,navy)
 const scale=.0141,R=r*scale,len=L*scale
 const rig=k.group([-.354,-len/2,0]),axis=R+.23
 // At maximum stroke the bottom of the fixed dial dips below the studio floor.
 k.groundY=Math.min(-2.22,-len/2-axis-.068-.012)
 // Fixed graduations and light alloy guide rails.
 const mount=studyPart(k.group([0,0,-.471],rig),'曲柄角度盘','外圈固定不动，每小格 6°，每大格 30°。从正上方起顺时针量曲柄转角。')
 c.disc(mount,0,0,-.021,axis+.068,.138,navy)
 c.disc(mount,0,0,.055,axis+.037,.026,steel)
 c.tor(mount,[0,0,.073],axis-.005,.014,edge)
 c.radial(mount,0,0,.083,axis,60,[.011,.046,.012],graphite)
 c.radial(mount,0,0,.084,axis,12,[.025,.073,.016],blue)
 const fly=k.group([0,0,-.326],rig),slide=k.group([0,len,0],rig)
 c.disc(mount,0,0,-.114,.203,.048,edge)
 c.disc(mount,0,0,-.151,.148,.026,steel)
 c.disc(mount,0,0,.08175,.089,.0275,graphite)
 c.disc(mount,0,0,-.18,.081,.032,gold,6)
 const face=.0495,insert=R*.228,boltCircle=R+.07
 const stations=Array.from({length:6},(_,i)=>{
  const a=TAU*(i+.5)/6
  return {x:R*.79*sin(a),y:R*.79*cos(a),bx:boltCircle*sin(a),by:boltCircle*cos(a)}
 })
 // Ten-sided tube cross sections rest on the chord between their two lowest vertices.
 const chord=sin(TAU*2/10),floor=.038-.009*chord-.012
 const wheel=crankWheel(axis-.056,face,stations,insert+.001,floor,.019)
 const plate=[k.mesh(wheel,blue,[0,0,0],fly),c.tor(fly,[0,0,face+.019*chord],axis-.094,.019,navy)]
 for(const {x,y,bx,by} of stations){
  plate.push(c.disc(fly,x,y,floor+.006,insert,.012,navy),c.tor(fly,[x,y,.038],insert-.012,.009,steel))
  screw(fly,[bx,by,face-.008*.032],.032,[0,0,1],'轮毂')
 }
 studyPart(plate,'曲柄转盘','蓝色转盘与曲柄一起绕中心旋转。转盘转过一周，滑块完成一次下行和一次上行。')
 const arm=studyPart(k.group([0,0,.081],fly),'曲柄','转盘中心到偏心销中心的距离是曲柄半径 r。曲柄水平时，销的横向偏移达到最大值。')
 k.soft([.196,R+.12,.0775],orange,[0,R*.5,.00725],arm,.037)
 k.soft([.063,R*.58,.026],gold,[0,R/2,.059],arm,.012)
 c.disc(arm,0,0,.025,.133,.097,steel)
 c.disc(arm,0,0,.094,.087,.049,navy)
 c.disc(arm,0,0,.122,.043,.014,steel,6)
 // Keep the entire flywheel behind the guide shoes at maximum throw.
 // Bridge the two offset planes with journals coaxial with the rod eyes.
 c.disc(arm,0,R,.068,.108,.044,gold).name='偏心销座'
 c.disc(arm,0,R,.21,.075,.24,steel).name='偏心销轴'
 c.disc(slide,0,0,.0665,.068,.037,steel).name='滑块销轴'
 // A rigid I-section connecting rod with independent big and small end bosses.
 const rod=studyPart(k.group([0,0,.133],rig),'连杆杆身','两端销中心相距 '+L+' mm。连杆倾斜时，沿导轨方向的投影缩短，滑块在前 90° 内已走过半程。')
 k.soft([.184,len,.071],gold,[0,len*.5,0],rod,.019)
 for(const s of [-1,1])k.soft([.047,len-.155,.133],gold,[.083*s,len*.5,0],rod,.019)
 k.soft([.099,len-.431,.028],copper,[0,len*.51,.028],rod,.014)
 k.soft([.018,len-.522,.03],orange,[0,len*.51,.037],rod,.009)
 studyPart(c.spindle(rod,0,.188),'曲柄销与连杆大头','连杆大头绕曲柄销摆动。销中心随曲柄画圆，转到 90° 和 270° 时与转盘中心等高。')
 studyPart(c.spindle(rod,len,.134),'活塞销与连杆小头','连杆小头能绕活塞销转动。销中心随滑块沿竖直线运动，它的高度用来计算下降距离。')
 const back=k.group([0,0,-.591],rig),guides=[back]
 const high=len+R+.236
 k.soft([1.621,.107,.06],edge,[.277,high,0],back,.018)
 for(const q of [-1,1]){
  k.soft([.113,high-.343,.06],navy,[q*.454,(high+.343)/2-.0535,0],back,.018)
  c.disc(back,q*.454,high,.2225,.061,.385,steel)
  guides.push(k.soft([.083,2*R+.578,.142],navy,[q*.432,len,-.06],rig,.02))
  guides.push(k.soft([.031,2*R+.542,.038],steel,[q*.409,len,.02],rig,.012))
  for(const s of [-1,1]){
   // Lift the lower feet clear of the pin boss at r=50, L=120.
   const y=s>0?high:len-R-.176
   guides.push(k.soft([.136,.144,.194],edge,[q*.454,y,-.079],rig,.024))
   screw(rig,[q*.45,y,.019],.046,[0,0,1],'导轨支座')
  }
 }
 studyPart(guides,'导轨与支座','两侧导轨限制滑块横移。它们中间的滑动轴线穿过曲轴中心，构成无偏置机构。')
 studyPart(slide,'活塞滑块','滑块在两条导轨之间往复。它在上、下止点改变运动方向，此时曲柄和连杆共线。')
 k.soft([.749,.38,.272],ivory,[0,0,-.088],slide,.045).name='滑块本体'
 for(const side of [-1,1]){
  k.soft([.083,.381,.292],teal,[side*.329,0,-.069],slide,.025)
  k.soft([.036,.35,.029],steel,[side*.327,0,.084],slide,.01)
 }
 for(const y of [.123,.17])k.soft([.608,.023,.282],navy,[0,y,-.087],slide,.008)
 // A stationary ruler next to the slider, and a moving index level with the pin.
 const bar=1.033
 const ruler=[k.soft([.209,2*R+.126,.059],ivory,[bar,len,0],rig,.017)]
 ruler.push(k.soft([.085,.279,.059],edge,[bar,len+R+.2025,0],rig,.015))
 ruler.push(c.disc(rig,bar,high,-.29525,.041,.5315,steel))
 for(let j=0;j<=2*r;j+=5){
  const major=j%10===0,w=major?.166:.081
  ruler.push(k.box([w,.014,.026],major?navy:edge,[bar-.091+w/2,len+R-j*scale,.039],rig))
 }
 studyPart(ruler,'下降距离标尺','最上方长刻线对应上止点。向下每小格 5 mm，相邻两条长刻线相距 10 mm。')
 studyPart([
  k.rod([.364,0,.085],[bar-.144,0,.085],.017,orange,slide),
  k.arrow([bar-.303,0,.086],[bar-.069,0,.086],orange,.024,slide)
 ],'滑块指针','橙色箭头与活塞销中心等高。比较 90° 和 270° 时的读数，同一刻度对应相反的运动方向。')
 const stroke=[k.rod([bar+.23,len-R,0],[bar+.23,len+R,0],.013,teal,rig)]
 for(const s of [-1,1])stroke.push(k.rod([bar+.151,len+R*s,0],[bar+.292,len+R*s,0],.014,teal,rig))
 studyPart(stroke,'止点间距标线','两条短线标出上、下止点。它们相距 '+2*r+' mm，恰好是曲柄半径的两倍，与连杆长度无关。')
 k.label('行程 '+2*r+' mm',[bar+.231,len,.012],'#219993',rig)
 k.label('连杆 '+L+' mm',[0,len*.498,.132],'#e8ae22',rod)
 const gauge=k.label('曲柄 0°',[0,0,.123],'#f46d28',arm)
 const travel=k.label('下降 0 mm',[.35,0,.162],'#2bacde',slide)
 k.bind(slide,1,L===180?120:L+10)
 k.bind(fly,0,r===50?30:r+5)
 k.tick(t=>{
  const theta=(step+t)*PI/2,state=crankState(r,L,theta)
  fly.rotation.z=-theta
  slide.position.y=state.pin*scale
  rod.position.set(state.z*scale,state.y*scale,.133)
  rod.rotation.z=Math.asin(state.z/L)
  gauge.text='曲柄 '+Math.round(theta*180/PI)+'°'
  travel.text='下降 '+Number(state.descent.toFixed(2))+' mm'
 })
 k.view([-.27,-.124,.22,.018][step],[.131,.095,.168,.04][step],.982)
 batchAt(rig,rig.children.filter(o=>o!==fly&&o!==slide&&o!==rod))
 batchAt(fly);batchAt(slide);batchAt(rod)
 return {rod,fly,slide,rig,scale}
}
const camY=1.673,rollerR=.041,camBase=.269
const liftAt=(a,phase)=>1.357*valveLift(a,phase)
function camOutline(){
 // In the rotating frame the roller centre traces the pitch curve.
 // Offset along its inward normal, not along the radius, to keep the
 // roller tangent to both flanks without changing the prescribed lift.
 const profile=new T.Shape()
 const radius=a=>camBase+rollerR+liftAt(2*a,0)
 for(let i=0;i<256;i++){
  const a=i*TAU/256,r=radius(a),dr=(radius(a+.00001)-radius(a-.00001))/.00002
  const dx=r*cos(a)+dr*sin(a),dy=r*sin(a)-dr*cos(a),offset=rollerR/Math.hypot(dx,dy)
  profile[i?'lineTo':'moveTo'](r*sin(a)-dy*offset,-r*cos(a)+dx*offset)
 }
 profile.closePath()
 return new T.ExtrudeGeometry(profile,{depth:.216,bevelEnabled:false})
}
function portGeometry(track){
 // The throat runs between the spring perch and the cut face of the head.
 // Flare it to the full pipe radius only after clearing both supports.
 const line=new T.CatmullRomCurve3(track.map(v))
 const g=new T.TubeGeometry(line,48,.173,12),points=g.attributes.position
 const p=new T.Vector3()
 for(let i=0;i<=48;i++){
  const u=i/48,center=line.getPointAt(u)
  const r=.095+.078*T.MathUtils.smoothstep(u,.165,.365)
  for(let j=i*13;j<(i+1)*13;j++){
   p.fromBufferAttribute(points,j).sub(center).setLength(r).add(center)
   points.setXYZ(j,p.x,p.y,p.z)
  }
 }
 g.computeVertexNormals()
 return g
}
// The roller runs on the centre of a pin captured by the two fork ears.
// Both valve trains use these same profiles. The original rolling surface
// and its contact radius stay independent of the recessed end faces.
function followerGeometry(){
 const n=48,bevel=.0015
 const turn=points=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n)
 const tread=new T.CylinderGeometry(rollerR,rollerR,.102,n,1,true)
 const bore=turn([[rollerR,.051],[.027,.051],[.023,.048],[.0165,.048],
  [.0165,-.048],[.023,-.048],[.027,-.051],[rollerR,-.051]])
 const pin=turn([[0,-.085],[.017,-.085],[.021,-.081],[.021,-.0755],[.015,-.0755],
  [.015,.0755],[.021,.0755],[.021,.081],[.017,.085],[0,.085]])
 pin.rotateX(PI/2)
 const ear=new T.Shape(),hole=new T.Path()
 ear.moveTo(-.024,-.0695);ear.lineTo(.024,-.0695)
 ear.lineTo(.024,0);ear.absarc(0,0,.024,0,PI)
 ear.closePath()
 // Extrusion offsets the flats of the polygon, so compensate at the
 // vertices to match the pin's 48-sided section through the straight bore.
 const r=.015+bevel/cos(PI/n)
 for(let j=0;j<n;j++)hole[j?'lineTo':'moveTo'](r*cos(j*TAU/n),-r*sin(j*TAU/n))
 hole.closePath();ear.holes.push(hole)
 const fork=new T.ExtrudeGeometry(ear,{depth:.018,curveSegments:12,
  bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
 fork.translate(0,0,-.009)
 return {tread,bore,pin,fork}
}
function valves(k,[rpm,cylinder],step){
 k.grounded=true
 const m=finishes(k),{steel,graphite,blue,orange,navy,ivory,edge,gold,teal}=m
 const g=k.group([0,-.04,0]),base=.439,bottom=-1.618
 // The camera faces the section between two inlet/outlet branches.
 const wall=[k.mesh(new T.CylinderGeometry(.942,.942,base-bottom,70,1,true,PI/2,PI),navy,[0,(base+bottom)/2,0],g)]
 const fixed=k.group([0,0,0],g),ribs=[],head=[fixed]
 for(const side of [-1,1]){
  const x=side*.986
  wall.push(k.soft([.104,base-bottom+.05,.17],edge,[x,(base+bottom)/2,0],g,.022))
  wall.push(k.soft([.021,base-bottom,.018],steel,[x-side*.029,(base+bottom)/2,.092],g,.009))
  for(let n=0;n<7;n++)ribs.push(k.soft([.257,.082,.481],n%2?steel:edge,[x+.091*side,-.023-n*.219,-.192],g,.022))
  head.push(k.soft([.423,.138,.451],navy,[side*1.047,.493,-.142],g,.022))
  head.push(k.soft([.241,.038,.096],steel,[side*.845,base,.042],g,.014))
  k.soft([.132,.128,.208],navy,[side,.493,-.471],fixed,.018)
  k.soft([.122,camY-.557,.1],edge,[side,(camY+.557)/2,-.51],fixed,.019)
  k.soft([.61,.124,.1],navy,[side*.756,camY,-.51],fixed,.024)
  m.disc(fixed,side*.51,camY,-.42,.146,.08,edge)
  m.disc(fixed,side*.51,camY,-.26325,.078,.2335,steel)
  m.disc(fixed,side*.51,camY,-.582,.072,.044,steel,6)
 }
 studyPart(wall,'气缸壁剖面','缸壁引导活塞沿气缸轴线往复。剖去靠近观察者的一半，便于看清活塞顶与气门之间的空间。')
 studyPart(ribs,'缸壁外肋','两侧凸出的肋片增加了缸壁外侧的表面积。模型只表现外形，没有计算传热和缸壁温度。')
 studyPart(head,'缸盖剖面','两侧断面标出气缸上端的固定边界。缸盖中间部分已剖开，便于观察两只气门如何开闭。')
 const piston=studyPart(k.group([0,-.175,0],g),'活塞','进气和做功时活塞都向下移动。比较上方气门，只有进气时新鲜混合气才从气道进入。')
 k.cyl(.921,.916,.41,steel,[0,-.205,0],piston)
 for(let n=0;n<3;n++){
  const ring=k.ring(.921,.017,n===2?gold:graphite,[0,-.073-.051*n,0],piston)
  studyPart(ring,n===2?'油环':'气环',n===2?'下方的环帮助调节缸壁上的油膜厚度。这里省略了回油孔和组合式环片。':'靠近活塞顶的两道环随活塞移动，帮助减少压缩和做功时高压气体沿缸壁泄漏。')
 }
 k.cyl(.744,.853,.027,ivory,[0,.009,0],piston)
 cIndex(k,m,piston)
 const gasMat=k.basic(['#159ee4','#4051f1','#ff871b','#cf755e'][step],.258)
 const gas=studyPart(k.group([0,base,0],g),'缸内气体',[
  '进气时活塞下行，缸内容积增大。进气门打开，让新鲜混合气进入气缸。',
  '压缩时两个气门都关闭，活塞上行。色块逐渐变矮，缸内气体所占的体积减小。',
  '点火后燃气膨胀，推动活塞下行。橙色区域显示燃气所占空间，颜色不代表实际温度。',
  '排气门打开，活塞上行，缸内剩余空间缩小。部分废气经排气道排出。'
 ][step])
 k.cyl(.917,.917,1,gasMat,[0,-.5,0],gas)
 const plug=studyPart(k.group([0,.488,0],g),'火花塞','火花塞伸入两气门之间。本课把点火时刻放在压缩结束、做功开始的上止点。')
 k.cyl(.123,.123,.456,steel,[0,.159,0],plug)
 k.mesh(new T.CylinderGeometry(.152,.152,.123,6),navy,[0,.347,0],plug)
 k.cyl(.061,.061,.088,ivory,[0,-.094,0],plug)
 k.cyl(.019,.019,.074,gold,[0,-.16,0],plug)
 k.cyl(.087,.087,.397,ivory,[0,.607,0],plug)
 k.cyl(.066,.081,.071,steel,[0,.841,0],plug)
 k.soft([.034,.142,.048],steel,[.096,-.14,0],plug,.008)
 k.soft([.121,.019,.048],steel,[.0525,-.2205,0],plug,.007)
 for(let i=0;i<6;i++)k.ring(.097,.028,ivory,[0,.448+i*.064,0],plug)
 studyPart(k.tube([[0,1.3645,0],[.04,1.499,0],[0,1.726,-.239],[0,1.841,-.797]],.053,graphite,g),'点火导线','导线把点火系统的高压脉冲送到火花塞。模型保留接线位置，省略点火线圈和控制电路。')
 const light=k.glow([0,.284,.055],'#ff8619',.924,g)
 const camGeometry=camOutline()
 const follower=followerGeometry()
 const markerGeometry=new T.SphereGeometry(.044,16,10)
 const journal=turned([[.043,.7165],[.154,.7165],[.154,.7675],[.079,.7675],[.064,.783],[.064,1.026],[.043,1.026]])
 const ferrule=turned([[.179,-.045],[.214,-.045],[.222,-.035],[.222,.035],[.214,.045],[.179,.045]])
 const seatRadius=y=>.212-(y-.4105)*.091/.075
 const throatY=.4105+(.212-.14)*.075/.091
 const seat=turned([[seatRadius(base),base],[.218,base],[.218,.497],[.14,.497],[.14,throatY]])
 // Match the chords as well as the slope of the seat's sealing face.
 const cone=new T.CylinderGeometry(.121,.212,.075,seat.parameters.segments)
 const coil=new T.CatmullRomCurve3(Array.from({length:91},(_,j)=>
  new T.Vector3(.121*cos(TAU*j/15),.405*j/90,.121*sin(TAU*j/15))))
 const springGeometry=new T.TubeGeometry(coil,182,.018,10)
 springGeometry.computeBoundingBox()
 const wire=springGeometry.boundingBox
 const acts=[],markers=[]
 for(const s of [-1,1]){
  const x=s*.51,intake=s<0,color=intake?blue:orange
  const track=[[x,.497,0],[s*.567,.581,-.031],[s*.703,.61,-.087],[s*.879,.723,-.129],
   [s*1.114,.873,-.172],[s*1.571,1.089,-.264],[s*1.969,1.144,-.264]]
  const channel=k.mesh(portGeometry(track),k.mat(intake?'#309aff':'#f36729',.37,.212,.2),[0,0,0],g)
  const duct=[channel]
  const route=channel.geometry.parameters.path
  for(const t of [.84,.972]){
   const end=k.mesh(ferrule,steel,route.getPointAt(t),g)
   end.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),route.getTangentAt(t))
   duct.push(end)
  }
  k.mesh(seat,steel,[x,0,0],fixed).name=intake?'进气阀座':'排气阀座'
  studyPart(duct,intake?'进气道':'排气道',intake?'蓝色通道通向进气门。进气门关闭时，缸内气体不能沿这条通道返回。':'橙色通道接在排气门外侧。本课只在排气冲程打开这条通路，忽略排气提前。')
  const v=studyPart(k.group([x,0,0],g),intake?'进气门':'排气门',intake?
   '阀盘向下离开阀座时，新鲜混合气进入气缸。进气结束后关闭，避免压缩时气体回流。':
   '排气时阀盘被压下，活塞上行排出废气。做功时排气门关闭，让膨胀的燃气推动活塞。')
  k.cyl(.034,.034,.7225,steel,[0,.84675,0],v)
  k.mesh(cone,color,[0,.448,0],v)
  k.cyl(.207,.203,.017,steel,[0,.402,0],v)
  k.cyl(.142,.142,.048,graphite,[0,1.232,0],v)
  k.cyl(.159,.149,.036,color,[0,1.274,0],v)
  const rollerY=camY-camBase-rollerR
  const roller=k.mesh(follower.tread,steel,[0,rollerY,0],v)
  roller.rotation.x=PI/2
  roller.name=intake?'进气滚子':'排气滚子'
  k.mesh(follower.bore,steel,[0,0,0],roller)
  k.mesh(follower.pin,navy,[0,rollerY,0],v).name=roller.name+'销'
  for(const side of [-1,1])k.mesh(follower.fork,edge,[0,rollerY,.065*side],v)
  const spring=k.mesh(springGeometry,gold,[x,0,0],g)
  const guide=k.mesh(journal,edge,[x,0,0],g)
  const foot=k.soft([.118,.051,.32],edge,[x,.742,-.30],g,.011)
  const brace=k.soft([.43,.051,.1],edge,[s*.724,.742,-.51],g,.011)
  studyPart([spring,guide,foot,brace],'气门弹簧与底座','底座固定，气门下移时弹簧缩短。凸轮凸起转离后，弹簧使气门向上回到关闭位置。')
  const cam=k.group([x,camY,0],g)
  studyPart(cam,intake?'进气凸轮':'排气凸轮',intake?
   '蓝色凸轮在进气冲程压下进气门。曲轴转两圈，凸轮只转一圈，每个循环进气门开启一次。':
   '橙色凸轮在排气冲程压下排气门。它与进气凸轮转速相同，凸起朝向不同，控制各自开启的时机。')
  k.mesh(camGeometry,color,[0,0,-.108],cam)
  for(const side of [-1,1])m.disc(cam,0,0,side*.12725,.136,.0385,graphite)
  m.disc(cam,0,0,.156,.089,.019,steel,8)
  m.disc(cam,0,0,.17275,.051,.0145,navy,6)
  m.disc(cam,0,-.21,.12,.032,.024,ivory)
  const points=[...track.slice(1).reverse(),[s*.487,.509,.079],[s*.403,.352,.245],[s*.613,-.064,.391],[s*.12,-.269,.36]]
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  const beads=Array.from({length:9},()=>k.mesh(markerGeometry,intake?teal:orange,[0,0,0],g))
  markers.push(...beads)
  studyPart(beads,intake?'进气流向标记':'排气流向标记',intake?
   '小点沿进气道移向缸内，表示混合气流入的方向。点的数量和速度不能用来估计实际流量。':
   '小点从缸内沿排气道向外移动，表示废气排出的方向。它们只在排气门打开时出现。')
  const label=k.label(intake?'进气门':'排气门',[0,.446,.14],intake?'#279ae9':'#ec6f2d',v)
  const open=step===(intake?0:3)
  const phase=(intake?.5:3.5)*PI
  acts.push(a=>{
   cam.rotation.z=-(a-phase)/2
   const shift=liftAt(a,phase)
   v.position.y=-shift
   spring.scale.y=(1.208-shift-.7675)/(wire.max.y-wire.min.y)
   spring.position.y=.7675-wire.min.y*spring.scale.y
   label.text=(intake?'进气门':'排气门')+(shift>.001?' · 开':' · 闭')
   for(const [i,b] of beads.entries()){
    b.visible=open&&shift>.009
    if(!b.visible)continue
    const f=((i/beads.length+a/PI*1.53)%1)
    path.getPointAt(intake?f:1-f,b.position)
    // Follow the annular opening rather than passing through the valve head.
    const y=b.position.y,outer=Math.max(.14,seatRadius(y))
    const inner=T.MathUtils.clamp(seatRadius(y+shift),.034,.212)
    const blend=T.MathUtils.smoothstep(y,.26,.32)*(1-T.MathUtils.smoothstep(y,.53,.574))
    const r=(inner+outer)/2
    b.position.x+=blend*(x-s*.5*r-b.position.x)
    b.position.z+=blend*(r*Math.sqrt(.75)-b.position.z)
    b.scale.setScalar(1-blend+blend*Math.min(1,.27*(outer-inner)/.044))
    if(b.position.y<piston.position.y+.047)b.visible=false
   }
  })
  k.bind(cam,0,rpm>=4200?600:rpm+300)
  batchAt(v);batchAt(cam)
 }
 k.label(cylinder+' 号缸 · '+phases(step),[0,-.258,.905],'#06b2b4',piston)
 k.label('凸轮轴 '+rpm/2+' r/min',[.526,1.677,.141],'#ef9c24',g)
 k.bind(piston,1,cylinder===4?1:cylinder+1)
 k.tick(t=>{
  const a=(step+t)*PI,{pin}=pistonState(a)
  piston.position.y=.126-.012-(1.474-pin)*1.394
  gas.scale.y=base-piston.position.y-.025
  for(const move of acts)move(a)
  light.visible=step===2
  light.material.opacity=Math.exp(-t*6)*.95
 })
 k.view([-.218,.126,-.132,.236][step],[.123,.084,.083,.161][step],1.118)
 batchAt(g,[...wall,...ribs,...head])
 batchAt(plug);batchAt(piston)
 // Only the two flow marker sets need their instance matrices refreshed.
 batchRigidParts(k,subset(markers))
 return {piston,gas}
}
const phases=i=>['进气','压缩','做功','排气'][i]
function cIndex(k,m,p){
 m.disc(p,0,-.271,.889,.081,.081,m.graphite)
 m.disc(p,0,-.271,.934,.054,.029,m.gold)
}
function firing(k,[n,c],step){
 const state=timingState(n,c),order=state.order,current=order[step]
 // In preview mode the motor's step is a half-turn index. Start at the
 // power stroke and let its own tick position the mechanism exactly once.
 const model=buildMotor(k,[n,c],step+2,true)
 model.setMode('flow')
 model.power.rear.visible=false
 model.center.position.set(0,.374,0)
 const inactive=[],lamps=[],unlit=k.basic('#2c93b8')
 const steel=k.mat('#b7cee1',1,.66,.27),navy=k.mat('#183960',1,.42,.26)
 const outline=k.mat('#7baace',.675)
 const socket=new T.LatheGeometry([[.026,-.074],[.065,-.074],[.065,-.016],[.082,-.009],
  [.082,0],[.026,0],[.026,-.074]].map(p=>new T.Vector2(...p)),64)
 // A quarter turn must land on a vertex for the upright rails to meet the ring.
 const rimGeometry=new T.TorusGeometry(.432,.023,12,112)
 // Trim the glass to a circular foot on the socket. Preserve the overall
 // lens height and keep the foot planted as the light pulses.
 const dome=radius=>{
  const angle=.84*PI
  return new T.SphereGeometry(radius,32,20,0,TAU,0,angle)
   .translate(0,-radius*cos(angle),0).scale(1,2/(1-cos(angle)),1).translate(0,-radius,0)
 }
 const lenses=[dome(.067),dome(.114)]
 for(const [i,unit] of model.drive.cycles.entries()){
  const chosen=current===i+1
  unit.gas.visible=true
  const x=unit.piston.position.x
  const post=studyPart(k.group([x,1.012,0],model.center),chosen?'做功缸标记':'其余三缸标记',
   chosen?('橙色圆环与上方的灯一起标出本步开始做功的 '+current+' 号缸。曲轴再转半圈，轮到 '+order[(step+1)%4]+' 号缸。'):
    '其余三缸分别在进气、压缩和排气。和做功缸一起下行的那只活塞正处于进气冲程。')
  const rim=k.mesh(rimGeometry,chosen?'#f76617':'#698aab',[0,-.285,0],post)
  rim.rotation.x=-PI/2
  const glass=lenses[Number(chosen)],radius=glass.parameters.radius
  const lens=k.mesh(glass,chosen?k.basic('#fc8726'):unlit,[0,0,0],post)
  // The indicator is carried by the rear half of the ring, keeping the
  // front of the gas column open. The tip clears the crown at top centre.
  k.mesh(socket,navy,[0,-radius,0],post)
  k.cyl(.026,.026,.334-radius,steel,[0,-(.334+radius)/2,0],post)
  k.rod([0,-.285,-.432],[0,-radius-.043,-.055],.026,steel,post)
  rim.name='缸口标记'+(i+1)
  lens.name='点火指示'+(i+1)
  lamps.push(lens)
  for(let s of [-1,1]){
   const rail=k.rod([x+s*.432,.704,0],[x+s*.432,-.377,0],.011,outline,model.center)
   studyPart(rail,'气缸轮廓线','沿竖线比较活塞高度。1、4 号活塞同步，2、3 号也同步。每对活塞一起到达上止点时，一缸刚压缩完，另一缸刚排完气。')
  }
  if(chosen){
   k.label((i+1)+' 号缸做功',[0,.078,.09],'#fe6b20',post)
   k.glow([0,0,.038],'#ff8015',.815,post)
   k.tick(t=>{
    const ratio=1+.24*Math.cos(PI*t)
    lens.scale.setScalar(ratio)
    lens.position.y=radius*(ratio-1)
   })
  }else{
   inactive.push(post)
   k.label((i+1)+' 号',[0,.053,0],'#289bd2',post)
  }
  k.bind(unit.piston,1,i+1)
 }
 studyPart(lamps,'点火指示灯','上方橙灯标出本步点火的气缸。四缸把 720° 均分成四段，相邻点火相隔 180°，当前转速下约为 '+Number(state.strokeMs.toFixed(2))+' 毫秒。')
 batchAt(model.center,inactive)
 k.view([-.271,-.171,.16,.251][step],[.179,.135,.201,.191][step],1.18)
 return model
}
export const combustionModels={crank,valves,firing}
