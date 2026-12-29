// Local geometry only. The quantitative encodings are in model coordinates.
// Decorative apparatus and the distances in the parallax schematic have
// independent display scales. Time is normalized separately for each scene.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {batchRigidParts} from './batches.js'
import {round} from './courses.js'
import {studyPart} from './study-part.js'
import {parsecs,transitDepth,systemMass,fluxRatio,geoSpeed,parcelTemperature,riverSlope,coastShift,runData,storage} from './cosmos.js'

const {PI,sin,cos,hypot,sqrt,acos}=Math,TAU=PI*2
const midnight='#19354b',slate='#35546d',cream='#fff4d2',mint='#2dd4bc',teal='#00897e',gold='#ffb522',red='#ff6546',ice='#83e3f2',azure='#1577dc',grape='#8650d7'
const named=(o,name)=>(o.name=name,o)
const cycle=(value,min,max,step=1)=>value>=max?min:value+step
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const lerp=(a,b,u)=>a+(b-a)*u
const tick=(k,f)=>{k.tick(f);f(0)}
const label=(k,text,p,c,dx,dy,parent)=>{const tag=k.label(text,p,c===azure?'#49a8ff':c===teal?mint:c,parent);tag.pin=[dx,dy];return tag}
const polar=(r,a,h=0)=>[r*cos(a),h,r*sin(a)]
function dash(k,a,b,n,color,r=.012,parent){
 const out=k.group(undefined,parent),at=t=>a.map((v,i)=>lerp(v,b[i],t))
 for(let i=0;i<n;i++)k.rod(at(i/n),at((i+.58)/n),r,color,out)
 return out
}
function dial(k,r,h,parent,recess=0){
 const obj=k.group([0,h,0],parent)
 if(recess){
  // Keep the calibrated rim at its original height. The centre drops
  // below the entire orbit, so the stars also clear it at the far side.
  const turn=(c,points)=>{
   const geo=new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),112)
   geo.normalizeNormals()
   k.mesh(geo,c,undefined,obj)
  }
  turn(midnight,[[0,-recess-.08],[r-.48,-recess-.08],[r-.18,-.21],[r-.12,-.137]])
  turn(slate,[[r-.12,-.137],[r-.03,-.09],[r-.015,-.019],[r-.14,-.019]])
  turn(midnight,[[r-.14,-.019],[r-.14,0],[r-.355,0],[r-.355,-.019]])
  turn(slate,[[r-.355,-.019],[r-.415,-.137]])
  turn(midnight,[[r-.415,-.137],[r-.43,-recess],[0,-recess]])
 }else{
  k.cyl(r-.06,r-.18,.14,midnight,[0,-.14,0],obj)
  k.cyl(r-.015,r-.03,.072,slate,[0,-.055,0],obj)
  k.cyl(r-.14,r-.14,.03,midnight,[0,-.015,0],obj)
 }
 k.ring(r-.04,.019,gold,[0,-.02,0],obj)
 k.ring(r-.27,.009,'#5392b5',[0,0,0],obj)
 // Use two exact lengths. Subtracting polar endpoints produces subtly
 // different floating-point lengths and defeats the kit's geometry cache.
 const up=new T.Vector3(0,1,0),direction=new T.Vector3()
 for(let i=0;i<48;i++){
  const a=i*TAU/48,long=i%4===0,length=long?.125:.065
  const mark=k.rod([0,0,0],[0,length,0],long?.015:.009,long?gold:ice,obj)
  mark.position.fromArray(polar(r-.105-length/2,a))
  mark.quaternion.setFromUnitVectors(up,direction.set(-cos(a),0,-sin(a)))
 }
 return obj
}
function orb(k,r,a,b,pos,p,photosphere){
 const obj=k.group(pos,p),geo=new T.SphereGeometry(r,64,40),point=geo.attributes.position
 const rgb=new Float32Array(point.count*3),start=new T.Color(a),finish=new T.Color(b),color=new T.Color()
 for(let i=0;i<point.count;i++){
  const x=point.getX(i)/r,y=point.getY(i)/r,z=point.getZ(i)/r
  const v=clamp(.57+.24*sin(12*x+5*z+sin(13*y))+.19*sin(20*y+cos(7*z)*3)+.11*sin(60*z+cos(12*x)))
  color.copy(start).lerp(finish,v).toArray(rgb,i*3)
 }
 geo.setAttribute('color',new T.BufferAttribute(rgb,3))
 const mat=photosphere??k.mat(0xffffff,1,.04,.74)
 if(!photosphere){mat.vertexColors=true;mat.emissive.set(a);mat.emissiveIntensity=.61}
 k.mesh(geo,mat,[0,0,0],obj)
 k.ball(r*1.07,k.basic(a,.13),[0,0,0],obj)
 k.ball(r*1.17,k.basic(b,.055),[0,0,0],obj)
 if(photosphere){
  // Each loop emerges from and returns to the photosphere. Both feet
  // stay embedded as the star turns about its own axis.
  const arch=new T.TorusGeometry(.132*r,.016*r,6,20,PI)
  const plasma=k.basic(b)
  for(let j=0;j<4;j++){
   const angle=j*TAU/4+.3,lat=j%2?.47:-.31
   const normal=new T.Vector3(cos(lat)*cos(angle),sin(lat),cos(lat)*sin(angle))
   const loop=k.mesh(arch,plasma,normal.clone().multiplyScalar(.896*r),obj)
   loop.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal)
  }
  return obj
 }
 for(let j=0;j<4;j++){
  const loop=k.ring(r*.28,.018*r,b,polar(r*.79,j*1.56),obj)
  loop.rotation.set(1.4,j*-.73,.2)
 }
 return obj
}
function sparkles(k,positions){
 for(const [x,y,z,r=.073] of positions){
  const star=k.group([x,y,z])
  studyPart(star,'背景远星','把远星看作方向不变的参照，比较半年间近星相对它们的视位置变化。')
  k.mesh(new T.OctahedronGeometry(r),gold,[0,0,0],star).scale.y=1.9
  k.mesh(new T.OctahedronGeometry(r*.58),ice,[0,0,0],star).scale.x=2.25
 }
}

// Repeated graduations share one geometry. Each batch remains inside its
// original selectable assembly and uses its own local coordinate system.
function repeat(k,geometry,color,positions,parent){
 const copies=new T.InstancedMesh(geometry,k.mat(color),positions.length)
 const pose=new T.Object3D()
 positions.forEach(([p,rotation=0],i)=>{
  pose.position.fromArray(p)
  pose.rotation.z=rotation
  pose.updateMatrix()
  copies.setMatrixAt(i,pose.matrix)
 })
 parent.add(copies)
 return copies
}
function parallax(k,[q],step){
 k.grounded=true
 k.view(.21,.252,.938)
 const h=-.894,r=2.23,starY=.79+1.04*(200-q)/175
 const plate=dial(k,r+.51,h-.475,undefined,.071)
 studyPart(plate,'轨道方位盘','用盘缘的刻度对照地球绕日走过的角度。相隔半年的站位相差半圈。')
 k.ring(2.044,.036,slate,[0,-.169,0],plate)
 // Mark monthly positions on the observed half of the orbit.
 const marks=[]
 for(let j=1;j<6;j++){
  const a=j*PI/6
  marks.push([polar(r,a,-.062)])
 }
 repeat(k,new T.CylinderGeometry(.048,.059,.031,16),cream,marks,plate)
 for(const dir of [-1,1]){
  k.cyl(.075,.099,.054,dir<0?mint:gold,[dir*r,-.047,0],plate)
  k.cyl(.034,.045,.032,cream,[dir*r,-.006,0],plate)
 }
 const sun=orb(k,.417,'#ff7a00','#ffe86d',[0,h,0])
 studyPart(sun,'太阳','太阳位于圆轨道中心，也是半年观测基线的中点。')
 studyPart(k.ring(r,.025,mint,[0,h,0]),'地球公转轨道','圆环表示地球一年的公转路径，动画演示地球在半年内走过半圈。')
 const target=named(orb(k,.28,'#299dec','#dfedff',[0,starY,0]),'target')
 studyPart(target,'待测近星','点选近星改变周年视差。基线固定时，视差越小，推算的距离越大。')
 k.bind(target,0,cycle(q,25,200,25))
 const earth=named(k.group(),'earth')
 studyPart(earth,'地球','观测者随地球沿轨道运动，指向同一颗近星的视线也随站位改变。')
 k.ball(.193,azure,[0,0,0],earth)
 const terrain=new T.IcosahedronGeometry(1,1).scale(.058,.015,.074)
 for(let i=0;i<7;i++){
  const a=1.9*i,el=.96*sin(i*.91),c=cos(el)
  const normal=new T.Vector3(cos(a)*c,sin(el),sin(a)*c)
  const patch=k.mesh(terrain,mint,normal.clone().multiplyScalar(.185),earth)
  patch.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal)
 }
 const rim=k.ring(.223,.012,cream,[0,0,0],earth)
 rim.rotation.set(.8,.08,.25)
 for(const d of [-1,1])k.rod([0,d*.184,0],[0,d*.222,0],.012,cream,rim)
 // Only local transforms are static. The planet and both stars still
 // move independently, with the original meshes available for inspection.
 for(const root of [plate,earth,sun,target])batchRigidParts({root},root)
 const stations=[],sights=[],baseline=[]
 const segment=new T.CylinderGeometry(.012,.012,.58*r/9,12)
 for(const dir of [-1,1]){
  const p=[dir*r,h,0]
  stations.push(k.ball(.092,dir<0?mint:gold,p))
  sights.push(k.rod(p,[0,starY,0],step===1?.026:.017,dir<0?teal:gold))
  baseline.push(repeat(k,segment,ice,Array.from({length:9},(_,i)=>[[dir*r*(1-(i+.29)/9),h,0],PI/2]),k.root))
 }
 studyPart(stations,'半年观测站位','两点是同一颗地球相隔半年的位置，分居轨道直径两端。')
 studyPart(sights,'两次观测视线','两条线分别从基线两端指向同一颗近星，夹角等于周年视差的两倍。')
 studyPart(baseline,'观测基线','两段虚线连起两次站位，全长约 2 AU。计算周年视差时取半条基线。')
 // Centre a dash on the angle's foot. The phase change at either end
 // stays inside the Sun and the target as the distance changes.
 const arcR=.61,pitch=(starY-h)/11,foot=10-Math.floor(arcR/pitch)
 const bisector=repeat(k,new T.CylinderGeometry(.012,.012,.58*pitch,12),slate,
  Array.from({length:11},(_,i)=>[[0,starY-arcR+(i-foot)*pitch,0]]),k.root)
 studyPart(bisector,'日星距离线','从太阳连到近星的虚线垂直平分基线，也平分两次视线的夹角。')
 const angle=Math.atan2(r,starY-h)
 const arc=k.tube(Array.from({length:16},(_,i)=>[arcR*sin(angle*i/15),starY-arcR*cos(angle*i/15),0]),step===1?.041:.023,red)
 studyPart(arc,'周年视差角','弧线标出半条基线在近星处所张的角 p。图中角度放大，计算取毫角秒读数。')
 sparkles(k,[[-2.44,1.04,-.91],[-1.65,1.56,-.7,.053],[1.88,1.24,-1.33],[2.73,.73,-.57,.048]])
 const beam=named(k.rod([0,0,0],[0,1,0],.012,k.basic(azure,.7)),'sightline')
 studyPart(beam,'实时视线','这条线随地球移动，始终从此刻的观测位置指向近星。')
 const dir=new T.Vector3(),axis=new T.Vector3(0,1,0)
 tick(k,u=>{
  earth.position.fromArray(polar(r,PI-PI*u,h))
  earth.rotation.y=TAU*u;target.rotation.y=1.5*u;sun.rotation.y=-u
  dir.subVectors(target.position,earth.position)
  beam.scale.y=dir.length()
  beam.position.copy(earth.position).lerp(target.position,.5)
  beam.quaternion.setFromUnitVectors(axis,dir.normalize())
 })
 label(k,step===3?'约 '+round(parsecs(q))+' pc':'近星',[0,.11,0],azure,76,-10,target)
 label(k,'1 AU',[r*.55,h,0],gold,69,28)
 label(k,step===1?'方向差 '+q*2+' mas':'半年轨迹',[-r,h,0],mint,-47,-54)
 if(step>0)label(k,'p = '+q+' mas',[.15,starY-.63,0],red,-76,-3)
}

// Intersection of an opaque disk of radius r with a uniform disk of radius 1.
// The branches at both contacts avoid division by zero or tiny square roots
// of negative values from floating point roundoff.
export function obscured(r,d){
 if(d>=1+r)return 0
 if(d<=1-r)return r*r
 const a=acos(clamp((d*d+1-r*r)/(2*d),-1,1))
 const b=acos(clamp((d*d+r*r-1)/(2*d*r),-1,1))
 return (a+b*r*r-.5*sqrt(Math.max(0,(1+r-d)*(d+1-r)*(d+r-1)*(d+1+r))))/PI
}
// The foreground hemisphere faces away from the star. Put the colour
// transition on the sphere itself so even a 5% planet keeps its true limb.
function transitBody(k,r){
 const geo=new T.SphereGeometry(r,48,32),n=geo.attributes.normal
 const colors=[],night=new T.Color('#10243d'),edge=new T.Color('#397392'),day=new T.Color('#e3b178')
 const c=new T.Color()
 for(let i=0;i<n.count;i++){
  const z=n.getZ(i)
  c.copy(night).lerp(edge,.09+.74*(1-Math.max(z,0))**3).lerp(day,clamp(-z)**.72)
  colors.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const surface=k.basic(0xffffff)
 surface.vertexColors=true;surface.side=T.FrontSide
 return k.mesh(geo,surface)
}
function transit(k,[ratio,offset],step){
 k.frameTimes=[0,1]
 k.view(0,.015,.998)
 const x=-1.96,R=1.39,r=ratio/100,b=offset/100,depth=transitDepth(ratio)
 const star=k.group([x,0,0])
 studyPart(star,'星盘刻度框','边框刻度帮助定位恒星圆面的边缘，遮光面积只按框内发光圆面计算。')
 const disk=(rad,thick,c,z,parent)=>{
  const shape=k.mesh(new T.CylinderGeometry(rad,rad,thick,128),c,[0,0,z],parent)
  shape.rotation.x=PI/2;return shape
 }
 const field=disk(R,.15,k.basic('#ffc046'),-.075,star)
 named(field,'star-disk')
 studyPart(field,'恒星发光面','这里各处表面亮度相同，光度降幅等于被遮住的面积占比。点选可改变轨迹偏移。')
 disk(R+.05,.005,red,-.1525,star)
 const lip=[new T.Vector2(R+.05,-.15),new T.Vector2(R+.05,-.045),
  new T.Vector2(R,-.045),new T.Vector2(R,-.15)]
 k.mesh(new T.LatheGeometry(lip,128),red,[0,0,0],star).rotation.x=PI/2
 disk(R+.17,.16,midnight,-.235,star)
 disk(R+.083,.048,slate,-.336,star)
 // A raised inner lip and a seated rear retaining ring share the same axis.
 k.ring(R+.026,.016,gold,[0,0,-.051],star).rotation.x=0
 k.ring(R+.016,.022,midnight,[0,0,-.363],star).rotation.x=0
 for(let i=0;i<48;i++){
  const a=TAU*i/48,h=i%4===0?.093:.054,rad=R+.154-h/2
  const slit=k.box([.025,h,.036],i%4===0?gold:cream,[rad*sin(a),rad*cos(a),-.142],star)
  slit.rotation.z=-a
 }
 // The path is one data coordinate across the sky and the graph, so the
 // corresponding cursor moves together with the foreground body.
 const point=u=>lerp(-1.32,1.32,u)
 const plot=u=>[.54+2.84*u,.72-33*obscured(r,hypot(point(u),b)),.074]
 const board=k.group([1.96,0,-.15])
 k.soft([3.52,2.78,.22],midnight,[0,0,0],board,.13)
 k.soft([3.34,2.53,.055],slate,[0,0,.11],board)
 k.soft([3.18,2.4,.062],slate,[0,0,-.132],board,.03)
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const bolt=k.cyl(.043,.043,.018,midnight,[1.46*sx,1.07*sy,-.17],board)
  bolt.rotation.x=PI/2
 }
 const levels=[],times=[],screen=[board]
 for(let i=0;i<5;i++)levels.push(k.box([2.97,.022,.012],i===0?cream:'#78acbe',[1.965,.72-.33*i,-.0075]))
 for(let i=0;i<9;i++)times.push(k.box([.016,1.62,.008],'#7396aa',[.54+.355*i,.03,-.01]))
 times.push(k.arrow([.48,-.96,.008],[3.52,-.96,.008],ice,.022))
 // At first/fourth contact d = 1+r, at second/third d = 1-r.
 // The longitudinal coordinate, rather than arc length, sets the time.
 for(const side of [-1,1])for(const sign of [1,-1]){
  const u=.5+side*sqrt((1+sign*r)**2-b*b)/2.64,h=sign>0?.142:.092
  times.push(k.box([.024,h,.023],sign>0?gold:mint,[plot(u)[0],-.96+h/2,-.003]))
 }
 studyPart(levels,'相对光度刻度','顶线代表未遮挡时的 100%。向下每隔一格，接收的光度减少原来的 1%。')
 studyPart(times,'凌星时间轴','箭头指向时间增加的方向，竖线等间隔。两条金色长刻线标出外切时刻，两条绿色短刻线之间是行星完全进入星盘的时段。')
 for(let i=0;i<3;i++)screen.push(k.ball(.045,[red,gold,mint][i],[3.47-.143*i,1.115,.016]))
 // Sections in (depth, height) about the guide axis. The shoe wraps the
 // T-head with .004 running clearance and seats on the pointer at y=.986.
 const railY=1.019
 function runner(section,length,c){
  const path=new T.Shape(section.map(([z,h])=>new T.Vector2(-z,h)))
  const geo=new T.ExtrudeGeometry(path,{depth:length,bevelEnabled:false})
  geo.translate(0,0,-length/2)
  const part=k.mesh(geo,c,[1.96,railY,0])
  part.rotation.y=PI/2
  return part
 }
 screen.push(runner([[-.0135,-.009],[.005,-.009],[.005,-.021],[.0315,-.021],
  [.0315,.021],[.005,.021],[.005,.009],[-.0135,.009]],2.964,midnight),
  repeat(k,new T.BoxGeometry(.008,.066,.0595),slate,
   [[[.474,railY,.01625]],[[3.446,railY,.01625]]],k.root))
 studyPart(screen,'测光记录屏','右屏记录整次凌星的光度变化。左侧行星的位置与右侧游标同步。')
 const graph=named(k.tube(Array.from({length:161},(_,i)=>plot(i/160)),step===3?.034:.024,mint),'curve')
 studyPart(graph,'凌星光变曲线','平底段对应行星投影完全进入星盘。点选可调偏移量。本课范围内，偏移越大，平底段越短，降幅不变。')
 k.bind(graph,1,cycle(offset,0,60,20))
 const planet=named(transitBody(k,R*r),'planet')
 studyPart(planet,'遮光行星','点选改变行星半径。当行星投影完全进入星盘时，遮光比例为行星与恒星半径比的平方。')
 k.bind(planet,0,cycle(ratio,5,20,5))
 k.bind(field,1,cycle(offset,0,60,20))
 // With an even count the offset indicator sits in the central gap.
 // There is one fewer gap than dashes, including both travel limits.
 const count=20,pitch=R*(point(1)-point(0))/(count-.42)
 const track=repeat(k,new T.CylinderGeometry(.012,.012,.58*pitch,12),slate,
  Array.from({length:count},(_,i)=>[[x+(i-(count-1)/2)*pitch,b*R,.023],PI/2]),k.root)
 studyPart(track,'行星投影轨迹','虚线表示行星中心在天球上的投影轨迹。轨迹越靠近星心，横穿的弦就越长。')
 const offsetMark=[k.ball(.036,red,[x,0,.02])]
 if(b>0)offsetMark.push(k.rod([x,0,.025],[x,b*R,.025],.019,red))
 studyPart(offsetMark,'星心与偏移量','从星心到轨迹的垂直距离除以恒星半径，就是偏移比。穿过星心时距离为零。')
 if(step===2)studyPart(k.rod([x,-R,.018],[x,0,.018],.013,slate),'恒星半径','这段线从星心到发光面的边缘，为半径比和轨迹偏移比提供共同标尺。')
 const cursor=named(k.ball(.073,gold,[0,0,0]),'cursor')
 const scan=k.rod([0,.925,.023],[0,-.92,.023],.011,k.basic('#ffcd36',.8))
 const index=k.cyl(.057,0,.10,gold,[0,.936,.023])
 index.scale.z=.34
 const shoe=runner([[-.005,-.033],[.046,-.033],[.046,.033],[-.005,.033],
  [-.005,.013],[.001,.013],[.001,.025],[.0355,.025],[.0355,-.025],
  [.001,-.025],[.001,-.013],[-.005,-.013]],.118,gold)
 studyPart([cursor,scan,index,shoe],'光度读数游标','竖线标出当前时刻，交点给出这一刻接收到的光度占未遮挡时的百分比。')
 const readout=label(k,'',[0,.032,0],gold,21,-46,cursor)
 tick(k,u=>{
  planet.position.set(x+R*point(u),b*R,R*r+.069)
  cursor.position.fromArray(plot(u));scan.position.x=index.position.x=shoe.position.x=cursor.position.x
  readout.text='光度 '+round(100*(1-obscured(r,hypot(point(u),b))))+'%'
 })
 label(k,'半径比 '+ratio+'%',[0,R*r,0],azure,-45,-48,planet)
 label(k,step===3?'最大降幅 '+depth+'%':'时间 →',[1.97,-.98,.04],mint,8,40)
}

function binarystars(k,[a,t],step){
 k.view(.19,.525,.99)
 const R=.817*a,rA=R/3,rB=R*2/3
 const sizeA=.416,sizeB=.283,base=-.54
 const plate=dial(k,3.24,-.32,undefined,.22)
 // Flat-backed index tabs sit entirely on the annulus, between its
 // inner bevel and the blue ring, clear of the outermost stellar halo.
 const tab=new T.Shape().moveTo(0,0).lineTo(.052,-.054).lineTo(.052,.054).closePath()
 const indexShape=new T.ExtrudeGeometry(tab,{depth:.018,bevelEnabled:false})
 for(let i=0;i<4;i++){
  const angle=i*PI/2
  const index=k.mesh(indexShape,gold,polar(2.90,angle),plate)
  index.rotation.set(-PI/2,-angle,0,'YXZ')
 }
 studyPart(plate,'公转方位盘','用盘沿刻度比较一年转过的角度。四个金色尖标相隔四分之一圈。周期越长，同样时间转过的角度越小。')
 batchRigidParts({root:plate},plate)
 const bearing=k.group()
 k.cyl(.084,.12,.65,gold,[0,-.162,0],bearing)
 k.ball(.122,gold,[0,.135,0],bearing)
 k.ring(.221,.013,cream,[0,base+.006,0],bearing)
 k.cyl(.153,.184,.083,slate,[0,base+.036,0],bearing)
 k.cyl(.32,.267,.069,slate,[0,base-.107,0],bearing)
 k.ring(.194,.019,gold,[0,base-.138,0],bearing)
 studyPart(bearing,'双星质心','两颗星围绕这个公共中心公转。质心更靠近质量较大的甲星，点选中轴可调周期。')
 k.bind(bearing,1,cycle(t,1,4))
 const arm=named(k.group(),'arms')
 // Clip only the invisible part of each circular guide buried in its
 // star. A chord 2r sin(theta/2) locates the ends of the remaining arc.
 const orbit=(r,body,w,angle,c)=>{
  const cut=2*Math.asin((body-w-.005)/(2*r))
  const path=k.mesh(new T.TorusGeometry(r,w,8,112,TAU-2*cut),c,[0,0,0],arm)
  path.rotation.set(PI/2,0,angle+cut)
  return path
 }
 studyPart(orbit(rA,sizeA,.025,PI,red),'主星轨道','甲星绕质心走内圈。甲质量是乙的两倍，轨道半径只有乙的一半。')
 studyPart(orbit(rB,sizeB,.024,0,mint),'伴星轨道','外圈半径占两星间距的三分之二。乙走的路程更长，两星仍同时转完一圈。')
 // Only the binary stars show illustrative limb darkening. The uniform
 // source used to infer a transit depth above must remain independent.
 const photosphere=new T.ShaderMaterial({
  vertexColors:true,
  vertexShader:`varying vec3 tone;varying float mu;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    mu=dot(normalize(normalMatrix*normal),normalize(-p.xyz));
    tone=color;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 tone;varying float mu;
   void main(){
    float light=.56+.58*clamp(mu,0.,1.);
    gl_FragColor=vec4(tone*light,1.);
    #include <colorspace_fragment>
   }`
 })
 const A=named(orb(k,sizeA,'#fa551e','#ffdd56',[-rA,0,0],arm,photosphere),'primary')
 const B=named(orb(k,sizeB,azure,'#b9ffff',[rB,0,0],arm,photosphere),'companion')
 studyPart(A,'主星甲','甲占总质量的三分之二。点选甲改变两星间距，观察两条轨道一起缩放。')
 studyPart(B,'伴星乙','乙占总质量的三分之一。点选乙改变公转周期，观察两星共同的角速度变化。')
 studyPart([k.rod([-rA+sizeA-.018,0,0],[-.083,0,0],.024,gold,arm),
  k.rod([.083,0,0],[rB-sizeB+.018,0,0],.024,ice,arm),
  k.ball(.047,ice,[rA,0,0],arm)],'双星中心连线','质心把连线分成两段。乙侧的浅蓝圆点平分较长的一段，每一半都等于甲星的轨道半径。')
 k.bind(A,0,cycle(a,2,5));k.bind(B,1,cycle(t,1,4))
 if(step>0){
  const measure=[k.rod([-rA,.74,0],[rB,.74,0],.018,gold,arm)]
  for(const [x,size] of [[-rA,sizeA],[rB,sizeB]]){
   measure.push(k.rod([x,.59,0],[x,.91,0],.023,gold,arm),
    dash(k,[x,.57,0],[x,size+.018,0],3,cream,.012,arm))
  }
  for(const x of [0,rA])measure.push(k.rod([x,.674,0],[x,.806,0],.014,cream,arm))
  studyPart(measure,'星间距标尺','两端对准星心，短刻线把星间距分成三等份。圆轨道下，求总质量用的相对轨道半长轴就是这段距离。')
 }
 // Each stage spans one nominal year, regardless of the chosen period.
 tick(k,u=>{arm.rotation.y=-.195+TAU*u/t;A.rotation.y=2*u;B.rotation.y=-2*u})
 label(k,'甲 · 2 份',[0,.25,0],red,-63,-33,A)
 label(k,'乙 · 1 份',[0,.22,0],ice,61,-35,B)
 label(k,'质心',[0,.085,0],gold,-4,51)
 if(step>0)label(k,step===3?'总质量约 '+round(systemMass(a,t))+' 倍太阳质量':'间距 '+a+' AU',[(rB-rA)/2,.76,0],gold,12,-42,arm)
}

function magnitude(k,[a,b],step){
 k.grounded=true
 k.view(.16,.18,1.055)
 const ratio=fluxRatio(a,b),floor=-1.322,dy=2.43
 const base=[k.soft([5.83,.217,2.08],midnight,[0,floor-.2365,0],undefined,.067),
  k.soft([5.55,.128,1.87],slate,[0,floor-.064,0]),
  k.soft([1.6,.072,.044],gold,[0,floor-.2365,1.062])]
 const jewel=new T.SphereGeometry(.034,14,10)
 for(let i=-2;i<=2;i++)base.push(k.mesh(jewel,i===0?gold:mint,[i*.24,floor-.2365,1.096]))
 studyPart(base,'测光台底座','两根测光柱从同一高度量起，方便直接比较观测者接收到的相对亮度。')
 const detectors=[],collars=[],supports=[],scale=[],light=[]
 // Use the same angular stations as the detector. The inner wall
 // clears the cell by .005 all the way down to its seating face.
 const sleeve=points=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),64)
 const bezel=sleeve([[.359,.149],[.417,.149],[.417,.262],[.407,.277],[.359,.277],[.359,.149]])
 const lip=sleeve([[.359,.277],[.407,.277],[.415,.285],[.415,.294],[.407,.301],[.359,.301],[.359,.277]])
 const photonShape=new T.SphereGeometry(.046,16,10)
 const cap=new T.TorusGeometry(.184,.003,8,48)
 const graduation=new T.BoxGeometry(.065,.019,.02)
 for(const index of [0,1]){
  const dir=2*index-1,x=dir*1.95,m=index?b:a,c=index?ice:gold,tint=index?azure:red
  const sun=orb(k,.49,tint,c,[x,.67,-.04])
  if(index)studyPart(sun,'比较星乙','点选改变乙的视星等。这里乙的星等数值总比甲大，观测到的亮度较低。')
  else studyPart(sun,'基准星甲','点选改变甲的视星等。每次都把甲的亮度定为 100%，用它衡量乙的亮度。')
  k.bind(sun,index,index?cycle(b,3,5):cycle(a,0,2))
  detectors.push(k.cyl(.417,.503,.149,midnight,[x,floor+.0745,0]),
   k.cyl(.354,.354,.152,c,[x,floor+.225,0]))
  collars.push(k.mesh(bezel,slate,[x,floor,0]),k.mesh(lip,c,[x,floor,0]))
  const face=floor+.301,source=.204
  const lightCone=k.cyl(.074,.348,source-face,k.basic(c,.216/(index?sqrt(ratio):1)),[x,(source+face)/2,0])
  k.bind(lightCone,index,index?cycle(b,3,5):cycle(a,0,2))
  const h=dy/(index?ratio:1),at=dir*.548
  const post=k.soft([.739,dy+.09,.163],midnight,[at,floor+dy/2+.045,-.29],undefined,.025)
  // Bring the scale out to the column axis. Even the 1% reading is
  // above zero when viewed from the lesson camera.
  supports.push(post,k.box([.148,dy+.045,.2385],slate,[at+.27*dir,floor+dy/2+.0225,-.08925]),
   k.box([.084,dy,.024],slate,[at,floor+dy/2,-.3835]))
  k.bind(post,index,index?cycle(b,3,5):cycle(a,0,2))
  const minor=[],start=at+.22*dir
  scale.push(k.box([.02,dy+.022,.02],midnight,[start-.01*dir,floor+dy/2+.011,.04]))
  for(let j=0;j<=10;j++){
   const y=floor+j*dy/10
   if(j%5===0)scale.push(k.box([.114,j?.022:.011,.02],cream,[start+dir*.057,j?y:y+.0055,.04]))
   else minor.push([[start+dir*.0325,y,.04]])
  }
  scale.push(repeat(k,graduation,cream,minor,k.root))
  const pillar=named(k.cyl(.183,.183,h,tint,[at,floor+h/2,.05]),'column-'+index)
  k.bind(pillar,index,index?cycle(b,3,5):cycle(a,0,2))
  const rim=k.mesh(cap,c,[at,floor+h-.003,.05])
  rim.rotation.x=-PI/2
  if(index)studyPart([pillar,rim],'乙星亮度柱','柱高是甲柱的 10^(−0.4×星等差) 倍。星等相差五等时，乙柱只有甲柱的百分之一。')
  else studyPart([pillar,rim],'甲星基准柱','甲柱始终占满十格。改变甲的视星等会改变比较基准，乙柱也会随之调整。')
  const packets=Array.from({length:4},()=>k.mesh(photonShape,c,[x,0,.016]))
  light.push(lightCone,...packets)
  tick(k,u=>{
   sun.rotation.y=u*2.4
   packets.forEach((photon,i)=>{
    const phase=(u+i/4)%1
    photon.visible=index===0||phase<1/ratio
    photon.position.set(x+.13*sin(i*1.9)*phase,lerp(.131,face+.046,phase),.194*phase)
   })
  })
  label(k,(index?'乙 · ':'甲 · ')+m+' 等',[x,.88,0],c,dir*64,-36)
  if(step>=1||index)label(k,index?round(100/ratio)+'%':'100%',[at,floor+h,.05],c,-dir*12,step===2?44:-41)
 }
 studyPart(detectors,'星光接收器','两端分别接收甲、乙的星光。比较视星等要使用同一测光波段和同一零点。')
 studyPart(collars,'接收器外圈','沿外圈看中央的圆形接收面。两侧开口一样大，比较的是相同面积上接收到的星光。')
 studyPart(supports,'标尺支架','支架把左右刻度托到亮度柱的中心线上。两侧共用同一零点，读数时对齐柱顶和刻度。')
 studyPart(scale,'相对亮度标尺','相邻刻度相差甲星亮度的十分之一。刻度按亮度等分，星等差则对应亮度的倍数。')
 studyPart(light,'入射星光','光束和移动光点提示星光到达接收器的过程。定量比较要读柱高，不能按光点计数。')
}


function geowind(k,[dp,lat],step){
 k.grounded=true
 k.view(-.16,.69,1.03)
 const speed=geoSpeed(dp,lat),F=.151*dp,v=.175*speed,start=-v/2
 const board=[k.soft([6.6,.28,4.03],midnight,[0,-.59,0],undefined,.085),
  k.soft([6.35,.047,3.87],gold,[0,-.4265,0])]
 const rails=[-1,1].map(s=>k.soft([.05,.066,3.646],slate,[s*3.125,-.37,0],undefined,.008))
 studyPart(board,'等高面图板','图板代表同一高度的水平面。沿南北方向比较相距 500 千米的两点气压。')
 studyPart(rails,'图板侧边框','两条边框沿南北方向排列。沿边框从南向北读数，气压逐条降低。')
 const lines=[],lugs=[]
 const pressures=repeat(k,new T.BoxGeometry(6.2,.0455,.15),0xffffff,
  Array.from({length:24},(_,i)=>[[0,-.38025,-1.725+.15*i]]),k.root)
 for(let j=0;j<24;j++){
  const c=new T.Color('#256dce').lerp(new T.Color('#eb8749'),j/23)
  pressures.setColorAt(j,c)
 }
 studyPart(pressures,'气压分布色带','由南向北气压均匀降低，色带从暖色过渡到冷色。这里的颜色表示相对气压。')
 for(let i=0;i<=dp;i++){
  const z=lerp(-1.74,1.74,i/dp)
  const r=i===dp/2?.027:.015,y=-.3575+r
  const line=named(k.rod([-2.94,y,z],[2.94,y,z],r,k.basic(i===dp/2?cream:'#cbe6f5')),'isobar-'+i)
  lines.push(line)
  k.bind(line,0,cycle(dp,2,10,2))
  for(const side of [-1,1])lugs.push([[2.991*side,-.3295,z]])
 }
 const pads=repeat(k,new T.BoxGeometry(.102,.056,.116),midnight,lugs,k.root)
 const studs=repeat(k,new T.CylinderGeometry(.034,.04,.012,16).translate(0,.034,0),cream,lugs,k.root)
 studyPart([pads,studs],'等压线端标','每一对端标连起一条等压线。沿同一侧数相邻端标之间的间隔，就能读出南北气压差的百帕数。')
 studyPart(lines,'等压线','相邻两线的气压差为 1 hPa。点选改变南北气压差，线越密，水平气压梯度越大。')
 const pivot=[start,.273,0]
 studyPart(k.ball(.115,midnight,pivot),'空气运动参考点','三支箭头共用这个起点。比较两种力时可看箭长，风速箭头另用一套比例尺。')
 const wind=named(k.arrow(pivot,[v/2,.273,0],mint,.068),'wind')
 studyPart(wind,'地转风速度','风向东吹，平行于等压线。点选调整北纬度数，气压梯度相同时越往北风速越小。')
 k.bind(wind,1,cycle(lat,30,60,15))
 for(const sign of [-1,1]){
  const arrow=named(k.arrow(pivot,[start,.273,sign*F],sign<0?gold:red,.053),sign<0?'gradient':'deflection')
  if(sign<0)studyPart(arrow,'气压梯度力','从南侧高压指向北侧低压，方向垂直于等压线。相同距离内气压差越大，这个力越大。')
  else studyPart(arrow,'地转偏向力','北半球向东运动的空气受到向南的水平偏向力。地转平衡时它与气压梯度力等大反向。')
  k.bind(arrow,0,cycle(dp,2,10,2))
 }
 const rows=[],arrowInk=k.basic(cream)
 for(let j=0;j<7;j++){
  const z=-1.42+j*.469
  const row=k.group([0,-.22,z]);rows.push(row)
  for(let i=0;i<3;i++){
   const dashX=i*1.74
   k.arrow([dashX-.185,0,0],[dashX+.185,0,0],arrowInk,.019,row)
  }
 }
 studyPart(rows,'气流方向标','成排移动的箭头标出气流沿等压线前进的方向。观察风速改变时它们移动的快慢。')
 tick(k,u=>{rows.forEach((g,j)=>g.position.x=-2.61+(u*speed*.134+j*.39)%1.74)})
 label(k,'北 · '+(1000-dp/2)+' hPa',[2.72,-.33,-1.74],azure,22,-35)
 label(k,'南 · '+(1000+dp/2)+' hPa',[2.72,-.33,1.74],red,9,29)
 if(step<2)label(k,'气压梯度力',[start,.273,-F],gold,-70,-24)
 else label(k,'向东 '+round(speed)+' m/s',[v/2,.273,0],mint,76,-35)
 label(k,'地转偏向力',[start,.273,F],red,-75,29)
}

function pine(k,pos,h=.55){
 const tree=k.group(pos)
 k.rod([0,0,0],[0,.53*h,0],.069*h,'#894e31',tree)
 for(const [height,r,tint] of [[.49,.31,'#007967'],[.73,.249,'#14af80']])
  k.mesh(new T.ConeGeometry(r*h,h*.61,8),tint,[0,h*height,0],tree)
 return tree
}
function dryparcel(k,[t,h],step){
 k.grounded=true
 k.view(.23,.17,1.056)
 const floor=-1.565,x=.49,y=h=>floor+.35+.000903*h,temperature=parcelTemperature(t,h)
 const soil=floor-.07
 const ground=[k.soft([5.95,.24,1.94],midnight,[0,soil-.12,0],undefined,.12),
  k.soft([5.72,.078,1.76],'#8fc34a',[0,soil,0])],peaks=[]
 for(const [cx,z,r,H] of [[-2.02,.18,.754,1.53],[-1.27,-.315,1.05,2.66],[-.725,.37,.586,1.24]]){
  // The snow cap and the rock share one perimeter, with no duplicate slope.
  const depth=Math.min(1,(.85-Math.abs(z))/r),height=H+floor-soil
  const foot=k.mesh(new T.CylinderGeometry(r*.258,r,height*.742,7,1,true),'#516d88',[cx,soil+height*.371,z])
  const top=k.mesh(new T.ConeGeometry(r*.258,height*.258,7,1,true),'#eaf6ff',[cx,soil+height*.871,z])
  foot.scale.z=top.scale.z=depth
  foot.userData.detached=top.userData.detached={side:T.DoubleSide}
  peaks.push(foot,top)
 }
 for(const [cx,z] of [[-2.67,.582],[-2.12,.747],[-1.625,.68],[-.195,.64],[1.19,-.412]])ground.push(pine(k,[cx,soil+.023,z],.52+.07*sin(cx*17)))
 studyPart(ground,'山脚林地','林地标出近地面环境。抬升高度从气块的起点算起，读数以高度尺零刻度为准。')
 studyPart(peaks,'山地高度参照','借山坡对照气块上升的高度。山顶积雪只表示地形背景，气块始终未发生凝结。')
 const axis=-.11,railZ=-.472
 const heights=[k.rod([axis,soil+.04,railZ],[axis,y(3100),railZ],.027,slate),
  k.cyl(.069,.102,.064,midnight,[axis,soil+.065,railZ])]
 for(let i=0;i<7;i++){
  const a=k.rod([axis,y(i*500),railZ],[axis+(i%2?.108:.174),y(i*500),railZ],.025,i*500===h?red:midnight)
  heights.push(a)
  if(i)k.bind(a,1,i*500)
 }
 studyPart(heights,'抬升高度尺','相邻刻度相差 500 米，对应约 4.9 °C 的干绝热降温。点选零以上的刻度设置终点。')
 const parcel=named(k.group(),'parcel')
 studyPart(parcel,'未饱和气块','跟随金环观察同一团空气。绝热抬升时外界气压降低，气块膨胀并对外做功，内能减少，温度随之下降。')
 const surface=k.mat(red,.67,.04,.32)
 k.ball(.356,surface,[0,0,0],parcel)
 const tracker=k.ring(.413,.027,gold,[0,0,0],parcel)
 tracker.rotation.x=-1.35
 studyPart(tracker,'气块跟踪环','金环随气块一起上升。用环心对照高度尺，环心每升高一格，温度柱示值就下降约 4.9 °C。')
 const speck=new T.SphereGeometry(.027,12,8),markers=[]
 for(let i=0;i<13;i++)markers.push(k.mesh(speck,i%2?cream:gold,polar(.207,i*2.35,sin(i)*.16),parcel))
 studyPart(markers,'气块内标点','观察气块内部各点的间距。上升时外界气压降低，同一团空气膨胀，标点随之分散。点数只用于示意。')
 k.dragXY(parcel,(_,Y)=>({1:clamp(Math.round((Y-y(0))/.4515)*500,500,3000)}))
 const tempY=value=>floor+.27+(value+20)*.056
 const stemX=1.978,stemZ=.16,stemR=.108,bulbR=.154
 const start=tempY(-20),footY=start-.215,landY=soil+.039,front=stemZ-bulbR
 // Machine a vertical channel into the raised scale plate. The arc
 // follows the stem and the adjacent flat carries the graduations.
 const grooveR=stemR+.004,tickR=.015,lip=Math.asin(tickR/grooveR)
 const profile=new T.Shape()
 profile.moveTo(-.147,-front)
 profile.lineTo(-.147,tickR-stemZ)
 profile.absarc(0,-stemZ,grooveR,PI-lip,lip,true)
 profile.lineTo(.405,tickR-stemZ)
 profile.lineTo(.405,-front)
 profile.closePath()
 const channel=new T.ExtrudeGeometry(profile,{depth:tempY(30)-start+.08,curveSegments:16,bevelEnabled:false})
 channel.rotateX(-PI/2)
 const support=[k.soft([.86,1.661-footY,.236],midnight,[2.078,(1.661+footY)/2,front-.118]),
  k.soft([1.044,footY-landY,.578],slate,[2.078,(footY+landY)/2,0],undefined,.037),
  k.soft([.347,2.989,.049],slate,[stemX,.083,front-.236-.0245],undefined,.018),
  k.mesh(channel,midnight,[stemX,start-tickR,0])]
 studyPart(support,'温标支架','右侧底座和背板固定温标。气块上升时，用同一把尺读出红柱顶端的起止温度，初温减去末温就是降温量。')
 const scale=[k.box([.025,2.83,.044],slate,[2.146,tempY(5),stemZ-tickR+.022])]
 const meter=named(k.cyl(stemR,stemR,1,red,[stemX,0,stemZ]),'temperature')
 // The bulb rests on the foot. Its round shoulder ends in a short neck
 // with the same 64 radial stations as the moving red column.
 const shoulder=PI-Math.asin(stemR/bulbR),neck=start-footY-tickR
 const contour=[]
 for(let i=0;i<=22;i++){
  const a=i<=14?i*PI/28:lerp(PI/2,shoulder,(i-14)/8)
  contour.push(new T.Vector2(bulbR*sin(a),neck*(1-cos(a))/(1-cos(shoulder))))
 }
 contour.push(new T.Vector2(stemR,start-footY))
 const bulb=k.mesh(new T.LatheGeometry(contour,64),red,[stemX,footY,stemZ])
 studyPart([meter,bulb],'气块温度柱','柱顶指示气块此刻的温度。点选柱身改初温，比较同一抬升高度下的降温量。')
 k.bind(meter,0,cycle(t,12,30,6))
 for(let j=-20;j<=30;j+=2)scale.push(k.rod([2.146+.0125,tempY(j),stemZ],[j%10?2.243:2.351,tempY(j),stemZ],tickR,j===0?gold:cream))
 studyPart(scale,'摄氏温标','金色刻度为 0 °C，相邻小格相差 2 °C。气块降到零度以下仍可继续冷却。')
 studyPart(k.ring(.56,.014,teal,[x,y(h),0]),'抬升终点环','圆环位于预设的终点高度。气块中心到达圆环时，读出温度柱显示的末温。')
 const tag=label(k,'',[0,.298,0],teal,19,-41,parcel)
 const reading=label(k,'',[0,.5,0],red,67,-12,meter)
 tick(k,u=>{
  const height=u*h,temp=parcelTemperature(t,height),Y=tempY(temp)
  parcel.position.set(x,y(height),0);parcel.rotation.y=.86*u;parcel.scale.setScalar(1+height/15500)
  surface.color.set(azure).lerp(new T.Color(red),clamp((temp+10)/34))
  meter.scale.y=Y-tempY(-20);meter.position.y=(Y+tempY(-20))/2
  tag.text=Math.round(height)+' m';reading.text=round(temp)+' °C'
 })
 label(k,step>1?'终点约 '+round(temperature)+' °C':'抬升 '+h+' m',[axis,y(h),railZ],gold,-85,-37)
}

// Joined strips share the same arc-length samples. The channel slants
// vertically by a fixed amount per unit projected centreline distance.
function strip(k,a,b,color,parent){
 const p=[],idx=[]
 a.forEach((v,i)=>{
  p.push(...v,...b[i])
  if(i){const j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1)}
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals()
 const m=color?.isMaterial?color:k.mat(color,1,.046,.688)
 m.side=T.DoubleSide
 return k.mesh(g,m,[0,0,0],parent)
}
function rivergrade(k,[drop,len],step){
 k.grounded=true
 k.view(-.27,.442,1.023)
 const L=4.06+.024*len,H=.0092*drop,base=-.735,N=88
 const arc=[0],plan=Array.from({length:N+1},(_,i)=>[(i/N-.5)*L,.655*sin(4*PI*i/N)])
 for(let i=1;i<=N;i++)arc.push(arc[i-1]+hypot(plan[i][0]-plan[i-1][0],plan[i][1]-plan[i-1][1]))
 const level=i=>base+H*(1-arc[i]/arc[N])
 const at=(i,dy=0,dz=0)=>[plan[i][0],level(i)+dy,plan[i][1]+dz]
 const line=(dy,dz)=>plan.map((_,i)=>at(i,dy,dz))
 const channel=named(strip(k,line(0,-.213),line(0,.213),'#258ed8'),'river')
 studyPart(channel,'弯曲河道','沿河道中心线在水平面上的投影量长度。计算纵比降时，所有弯道都要计入。')
 const banks=[],valley=[],sections=[]
 for(const s of [-1,1]){
  const border=s*1.41
  const outer=plan.map(([x],i)=>[x,level(i)+.106,border])
  banks.push(strip(k,line(0,s*.213),line(.106,s*.312),'#facb75'))
  valley.push(strip(k,line(.106,s*.312),outer,s===1?'#87bf57':'#60ab58'))
  // Adjacent strata replace decals on the same plane. Join their sampled
  // edges so both faces of the valley stay legible at grazing angles.
  let edge=outer
  for(const dy of [.128,.155,.212,.239,null]){
   const next=outer.map(([x,y,z])=>[x,dy===null?-1.064:y-dy,z])
   sections.push(strip(k,edge,next,dy===.155||dy===.239?'#e6b461':'#c18450'))
   edge=next
  }
  for(const end of [0,N]){
   sections.push(strip(k,[at(end),at(end,0,s*.213),at(end,.106,s*.312),outer[end]],[[plan[end][0],-1.064,0],[plan[end][0],-1.064,s*.213],[plan[end][0],-1.064,s*.312],[plan[end][0],-1.064,border]],'#be884d'))
  }
 }
 studyPart(banks,'河岸边坡','两侧岸坡勾出河道边界，帮助辨认每处转弯。测河长时沿两岸之间的中心线走。')
 sections.push(k.soft([L+.086,.1905,2.883],midnight,[0,-1.15925,0],undefined,.028))
 studyPart(sections,'河谷剖面','看侧面可以辨出河床从上游向下游降低。竖向高差经过放大，实际落差要读高程标记。')
 studyPart(valley,'河岸地表','沿岸地面高于河床。测量落差时要比较两端的河床高程，不能把岸坡的高度也算进去。')
 const trees=[]
 for(const i of [4,9,14,24,29,34,39,48,53,58,67,72,77,81]){
  const z=plan[i][1]>.1?-1.094:1.047
  trees.push(pine(k,[plan[i][0],level(i)+.097,z],.32+.34*(1+cos(i*1.7))/2))
 }
 studyPart(trees,'两岸林地','从侧面比较两端树根的位置，可以看到地势从上游向下游逐渐降低。树高各异，看树梢容易误判。')
 const markers=[],feet=[],flags=[]
 const band=new T.LatheGeometry([[.077,-.012],[.085,-.012],[.085,.012],[.077,.012],[.077,-.012]]
  .map(p=>new T.Vector2(...p)),64)
 for(const i of [0,N]){
  // Offset the posts onto the outer banks. Their tops still use the
  // respective endpoint elevations as their reference.
  const d=i?1:-1,pos=at(i,0,d*.429)
  pos[0]-=d*.117
  const pole=k.group(pos)
  if(i)studyPart(pole,'下游高程标','下端河床高程固定为 100 米。点选这根标杆调节沿河长度，比较平均纵比降。')
  else studyPart(pole,'上游高程标','上端高程减去下端高程就是河段落差。点选这根标杆改变落差。')
  // Cut the underside at every bank section crossed by the foot.
  // Both banks have constant height across z within these footprints.
  const left=pos[0]-.107,right=pos[0]+.107
  const xs=[left,...plan.map(p=>p[0]).filter(x=>x>left&&x<right),right]
  const sole=xs.map(x=>{
   const j=plan.findIndex(p=>p[0]>=x)
   const f=(x-plan[j-1][0])/(plan[j][0]-plan[j-1][0])
   return new T.Vector2(x-pos[0],lerp(level(j-1),level(j),f)+.106-pos[1])
  })
  const top=Math.max(...sole.map(v=>v.y))+.034
  const foot=new T.Shape([...sole,new T.Vector2(.107,top),new T.Vector2(-.107,top)])
  const mount=new T.ExtrudeGeometry(foot,{depth:.202,bevelEnabled:false})
  feet.push(k.mesh(mount,slate,[0,0,-.101],pole))
  const ink=i?teal:red
  k.cyl(.077,.077,.68-top,cream,[0,(top+.68)/2,0],pole)
  for(const y of [.278,.362,.446])k.mesh(band,ink,[0,y,0],pole)
  k.ball(.107,ink,[0,.75,0],pole)
  flags.push(k.soft([.324,.164,.044],ink,[-d*.239,.559,0],pole,.012))
  k.bind(pole,i?1:0,i?cycle(len,20,100,20):cycle(drop,40,200,40))
  label(k,(i?100:100+drop)+' m',[0,.73,0],i?teal:red,i?45:-51,-37,pole)
 }
 studyPart(feet,'高程标基座','基座底面贴合两端不同的岸坡，顶面保持水平。两根标杆的读数对应各自一端的河床高程。')
 studyPart(flags,'河段端点旗','红旗指示上游，绿旗指示下游。沿河道从红旗一端量到绿旗一端，弯道也要计入河长。')
 const tracer=new T.SphereGeometry(.059,18,12)
 for(let j=0;j<7;j++)markers.push(k.mesh(tracer,j?cream:gold))
 studyPart(markers,'河道示踪点','移动的点沿河道中心线经过每个弯道，提示量距路径。移动快慢不代表实际流速。')
 if(step===1||step===2){
  const count=20,span=count-.42,angle=-PI/2-Math.atan2(H,L)
  const dash=new T.CylinderGeometry(.012,.012,.58*hypot(L,H)/span,12)
  const marks=Array.from({length:count},(_,i)=>{
   const t=(i+.29)/span
   return [[L*(t-.5),base+.26+H*(1-t),0],angle]
  })
  studyPart(repeat(k,dash,slate,marks,k.root),'端点直线对照','虚线连接上下游两端上方的点。它的水平投影跳过了弯道，误用这个长度会高估纵比降。')
 }
 tick(k,u=>{
  markers.forEach((m,j)=>{
   const d=arc[N]*((u+j/7)%1)
   let i=1
   while(arc[i]<d&&i<N)i++
   const f=(d-arc[i-1])/(arc[i]-arc[i-1])
   m.position.set(lerp(plan[i-1][0],plan[i][0],f),lerp(level(i-1),level(i),f)+.075,lerp(plan[i-1][1],plan[i][1],f))
  })
 })
 label(k,step===3?'纵比降 '+round(riverSlope(drop,len))+'‰':'沿河 '+len+' km',at(54),azure,-36,55)
}

function tideline(k,[height,slope],step){
 k.grounded=true
 k.view(-.28,.323,.912)
 const x0=-1.962,scale=.094,W=coastShift(height,slope)*scale,dydx=.0048*slope/scale,y0=-.298
 const xmax=3.1,xmin=-3.1,crest=Math.min(xmax,x0+(1.136-y0)/dydx)
 const y=x=>y0+(x-x0)*dydx
 const floor=y(xmin)-.142,Z=1.319

 // Build cutaway prisms with a straight beach and a horizontal water plane.
 function prism(x1,x2,b1,b2,t1,t2,material,name){
  const shape=new T.Shape()
  shape.moveTo(x1,b1);shape.lineTo(x2,b2);if(b2!==t2)shape.lineTo(x2,t2);shape.lineTo(x1,t1);shape.closePath()
  const mesh=k.mesh(new T.ExtrudeGeometry(shape,{depth:Z*2,bevelEnabled:false}),material,[0,0,-Z])
  return named(mesh,name)
 }
 const beach=prism(xmin,crest,floor,floor,y(xmin),y(crest),'#efbe71','beach')
 studyPart(beach,'均匀滩坡','滩面向陆地均匀升高。坡度为 5% 时，沿水平方向向陆地走 100 米，滩面升高 5 米。')
 const land=[]
 if(crest<xmax)land.push(k.box([xmax-crest,y(crest)-floor,2*Z],'#efbe71',[(xmax+crest)/2,(y(crest)+floor)/2,0]))
 studyPart(k.soft([xmax-xmin+.091,.16,Z*2+.116],midnight,[(xmax+xmin)/2,floor-.077,0]),'剖面水平底座','底座与水面平行，便于辨认水平位移。图中竖直方向放大，坡度要看给定的百分数。')
 const sheet=prism(0,1,0,1,1,1,k.mat('#0086d5',.744,.02,.11),'tide')
 studyPart(sheet,'涨潮海水','水位逐渐升高，水面保持水平。看水面与斜滩相交的位置怎样向陆侧移动。')
 sheet.position.x=xmin;sheet.position.y=y(xmin);sheet.material.side=T.FrontSide
 const marker=named(k.rod([0,0,-Z],[0,0,Z],.041,cream),'shore')
 studyPart(marker,'当前水边','交线随水位上升而移动。点选改变上涨量，观察最后的交线离原水边有多远。')
 k.bind(marker,0,cycle(height,.5,2,.5))
 studyPart(k.rod([x0,y0,-Z],[x0,y0,Z],.027,red),'原水边','固定线保留涨潮前的位置。从这里沿垂直于岸线的水平方向量水边平移距离。')
 const end=x0+W,endY=y(end)
 studyPart(k.rod([x0,y0,Z+.056],[x0,endY,Z+.056],.022,red),'水位升幅','三角形的竖直边表示本次设定的总水位差，按米计算。')
 studyPart(k.rod([x0,endY,Z+.056],[end,endY,Z+.056],.021,teal),'水边水平位移','水平边表示涨潮结束时的平移量。用水位差除以写成小数的坡度，就能求出边长。')
 const side=[k.rod([x0,y0,Z+.056],[end,endY,Z+.056],.022,gold)]
 for(const [x,Y] of [[x0,y0],[end,endY]])side.push(k.rod([x,Y,Z-.015],[x,Y,Z+.074],.03,gold))
 studyPart(side,'滩面斜边','斜边贴着滩面，从原水边连到最终水边。沿斜坡量出的长度大于所求的水平距离。')
 const b=k.group([xmax-.313,y(Math.min(crest,xmax-.313)),-.51])
 studyPart(b,'坡度调节伞','点选遮阳伞改变滩面坡度。保持水位升幅相同，比较缓滩和陡滩的水边位移。')
 // The beach still slopes under the umbrella at 5%. Machine the sole
 // against that surface while keeping the socket and mast vertical.
 const seat=.036,mastR=.032
 const sole=new T.CylinderGeometry(.074,.085,seat,64)
 const vertices=sole.attributes.position
 for(let i=0;i<vertices.count;i++){
  if(vertices.getY(i)>=0)continue
  const sandY=y(Math.min(crest,b.position.x+vertices.getX(i)))
  vertices.setY(i,sandY-b.position.y-seat/2)
 }
 sole.computeVertexNormals()
 const ferrule=(lo,hi,r0,r1,color)=>{
  const bore=mastR+.0005
  const section=[[bore,lo],[r0,lo],[r1,hi],[bore,hi],[bore,lo]]
  k.mesh(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),64),color,[0,0,0],b)
 }
 k.cyl(mastR,mastR,.839-seat,slate,[0,(.839+seat)/2,0],b)
 ferrule(.4865,.5535,.072,.053,midnight)
 k.mesh(sole,slate,[0,seat/2,0],b)
 ferrule(seat,.0675,.074,.061,slate)
 const cloth=new T.CylinderGeometry(.037,.488,.24,1,1,true,0,PI/4)
 const fabric=[red,cream].map(color=>{const m=k.mat(color);m.side=T.DoubleSide;return m})
 for(let i=0;i<8;i++){
  const a=i*PI/4
  k.mesh(cloth,fabric[i%2],[0,.728,0],b).rotation.y=a
  const p=(r,y)=>[r*sin(a),y,r*cos(a)]
  k.rod(p(.031,.836),p(.486,.597),.011,slate,b)
  k.rod(p(.041,.527),p(.282,.704),.012,slate,b)
 }
 k.mesh(new T.SphereGeometry(.066,16,10),red,[0,.853,0],b);k.bind(b,1,cycle(slope,5,20,5))
 const stones=[.069,.087,.105].map(r=>new T.DodecahedronGeometry(r))
 for(let j=0;j<5;j++){
  const pebble=k.mesh(stones[j%3],j%2?gold:cream,[xmax-.25,y(Math.min(crest,xmax-.25))+.027,.254+j*.206])
  pebble.scale.y=.68
  land.push(pebble)
 }
 studyPart(land,'陆侧干滩','卵石标出陆地方向。本课各组水位下，水边都在到达卵石前停止。')
 const ripples=Array.from({length:5},(_,i)=>k.rod([0,0,-.154],[0,0,.154],.017,ice))
 studyPart(ripples,'水面标线','短线跟随水面升高，标出此刻的水面高度。模型忽略波浪和潮流。')
 const reading=label(k,'',[0,0,.34],azure,4,-49,marker)
 tick(k,u=>{
  const x=x0+u*W,Y=y(x)
  sheet.scale.set(x-xmin,Y-y(xmin),1)
  marker.position.set(x,Y+.016,0)
  ripples.forEach((seg,j)=>seg.position.set(lerp(xmin,x,.16+((j*.27+.66*u)%1)*.7),Y+.017,-.946+.475*j))
  reading.text='上涨 '+round(u*height)+' m'
 })
 label(k,'原水边',[x0,y0,.8],red,-65,38)
 label(k,step>1?'水平 '+round(coastShift(height,slope))+' m':'坡度 '+slope+'%',[end,endY,Z],teal,67,-26)
}


function runlength(k,[w,n],step){
 k.grounded=true
 k.view(.079,.227,1.086)
 const data=runData(w,n),pitch=Math.min(.648,6.612/data.length),gap=6.518/n
 const palette=[mint,'#fa6849']
 const upper=[k.soft([7.16,.997,.341],midnight,[0,1,-.3015],undefined,.052),
  k.soft([6.954,.082,.167],slate,[0,1.401,-.0475],undefined,.015)]
 const limits=o=>{
  o.geometry.computeBoundingBox()
  return o.geometry.boundingBox.clone().translate(o.position)
 }
 const top=limits(upper[0])
 // Each tail translates through a real aperture. The rear cover remains
 // fixed and the front of the rail is flush with each retracted card.
 const centre=j=>gap*(j-(n-1)/2)
 const rail=new T.Shape()
 rail.moveTo(-3.46,-.6555).lineTo(3.46,-.6555).quadraticCurveTo(3.58,-.6555,3.58,-.5355)
  .lineTo(3.58,.5355).quadraticCurveTo(3.58,.6555,3.46,.6555).lineTo(-3.46,.6555)
  .quadraticCurveTo(-3.58,.6555,-3.58,.5355).lineTo(-3.58,-.5355).quadraticCurveTo(-3.58,-.6555,-3.46,-.6555)
 for(let j=0;j<n;j++){
  const x=centre(j),slot=new T.Path()
  slot.moveTo(x-.349,-.262).lineTo(x-.349,.302).lineTo(x+.349,.302).lineTo(x+.349,-.262).closePath()
  rail.holes.push(slot)
 }
 const lower=[k.mesh(new T.ExtrudeGeometry(rail,{depth:.33,bevelEnabled:false,curveSegments:4}),slate,[0,-.95,-.448])]
 studyPart(k.soft([6.67,.934,.052],midnight,[0,-.93,-.474],undefined,.016),'卡槽背板','从背面观察各个卡槽。每个槽容纳一张记录卡，扫描到这一段时，卡片向前滑出。')
 for(const d of [-1,1]){
  const post=k.soft([.164,.796,.162],midnight,[d*3.302,0,-.302],undefined,.029)
  post.position.y=top.min.y-limits(post).max.y
  lower.push(post,k.soft([.917,.121,.989],midnight,[d*2.746,-1.666,-.042],undefined,.049))
 }
 studyPart(upper,'原始像素行','上排按原顺序摆放一行像素。每个位置都要独立保存一个颜色索引。')
 studyPart(lower,'编码记录行','下排按扫描顺序排列各段记录。每段只占两个字节，整行字节数等于段数的两倍。')
 const scan=named(k.group(),'scanner')
 studyPart(scan,'扫描指针','从左向右逐个读像素。同色就继续计数，遇到新颜色时结束上一段并重新计数。')
 k.soft([.078,.382,.076],gold,[0,.243,.362],scan,.012)
 const slide=k.soft([.145,.119,.288],slate,[0,.401,0],scan,.013)
 slide.position.z=limits(upper[1]).max.z-limits(slide).min.z-Number.EPSILON
 studyPart(slide,'扫描滑座','滑座沿上方横轨移动。每前进一格，指针就读到下一个颜色索引。')
 k.mesh(new T.ConeGeometry(Math.min(.122,pitch*.47),.168,12),gold,[0,-.032,.362],scan).rotation.z=PI
 const x=i=>(i-(data.length-1)/2)*pitch
 for(const [i,p] of data.entries()){
  const pixel=named(k.soft([pitch*.927,.529,.396],palette[p],[x(i),1,.067],undefined,.031),'pixel-'+i)
  studyPart(pixel,'索引色像素','每个色块代表一个像素，存储时占一个字节。点选色块改变每段的像素数。')
  k.bind(pixel,0,cycle(w,1,6))
 }
 const pips=[[],[[0,0]],[[-1,1],[1,-1]],[[-1,1],[0,0],[1,-1]],[[-1,1],[-1,-1],[1,1],[1,-1]],[[-1,1],[-1,-1],[0,0],[1,1],[1,-1]],[[-1,1],[-1,0],[-1,-1],[1,1],[1,0],[1,-1]]][w]
 const groups=[]
 const dots=new T.CylinderGeometry(.033,.036,.026,16).rotateX(PI/2)
 const bead=new T.SphereGeometry(.056,16,10)
 for(let j=0;j<n;j++){
  const cx=centre(j),pos=x(j*w+(w-1)/2),c=palette[j%2]
  const pair=named(k.group([cx,-.93,0]),'pair-'+j)
  const card=k.soft([.993,.922,.252],midnight,[0,0,0],pair,.035)
  studyPart(card,'游程记录卡','每张卡把长度和颜色配成一对，代表一段连续同色像素。点选记录卡可调段数。')
  // The sliding tail stays engaged in the lower board at both detents.
  studyPart(k.soft([.682,.548,.27],midnight,[0,0,-.261],card,.024),'记录卡滑块','滑块沿槽前后移动，让当前记录突出显示。记录在下排的位置始终按原图的扫描顺序排列。')
  studyPart(k.soft([.482,.603,.12],cream,[-.209,0,.186],pair,.028),'游程长度牌','左牌的点数表示连续同色的像素个数。无论显示几个点，计数值都只占一个字节。')
  studyPart(k.soft([.329,.603,.12],c,[.241,0,.186],pair,.028),'颜色索引牌','右牌用一个字节记录该段的颜色索引。解码时按左牌给出的次数重复这一颜色。')
  const count=pips.map(([i,l])=>named(k.mesh(dots,midnight,[-.215+.119*i,.145*l,.259],pair),'pip-'+j))
  studyPart(count,'游程计数点','数一数左牌上的圆点，再对照上方同一段的像素数。解码时将右牌的颜色重复这么多次。')
  k.bind(pair,1,cycle(n,2,6))
  // The same interpolation weights preserve the left-to-right order of
  // runs, including even lengths with centres between two pixels.
  const path=new T.CubicBezierCurve3(new T.Vector3(pos,.75,.328),new T.Vector3(pos,.307,.328),
   new T.Vector3(cx,-.118,.388),new T.Vector3(cx,-.503,.388))
  const line=k.mesh(new T.TubeGeometry(path,20,.024,8),c)
  // Flatten the end rings against their seats. The numerical end tangents
  // used by TubeGeometry tilt slightly when a run fans out sideways.
  const rim=line.geometry.attributes.position
  for(let i=0;i<=8;i++){
   rim.setY(i,path.v0.y)
   rim.setY(rim.count-1-i,path.v3.y)
  }
  studyPart(line,'游程对应线','每条线连接一段连续同色像素和一张记录卡。相同颜色若被别的颜色隔开，要分段记录。')
  studyPart(k.box([.822*w*pitch,.056,.104],c,[pos,.778,.317]),'同色段压条','一根横条标出一段连续的同色像素。观察横条之间的空隙，就能找到换色的位置。')
  const socket=k.box([.098,.076,1],c,[cx,-.541,0])
  studyPart(socket,'记录卡接线座','每个接线座都连到一张卡。顺着对应线看，读出这张卡所记录的像素段。')
  const packet=k.mesh(bead,gold)
  studyPart(packet,'当前编码标记','光点沿对应线移向正在处理的记录卡。沿线向上看，可以找到它所代表的像素段。')
  groups.push({line,packet,pair,socket})
 }
 compactGridBoxes(k.root)
 tick(k,u=>{
  const active=Math.min(n-1,Math.floor(u*n))
  scan.position.set(x(Math.min(data.length-1,Math.floor(u*data.length))),1,0)
  groups.forEach(({pair,line,packet,socket},i)=>{
   const progress=clamp(u*n-i)
   pair.position.z=active===i?.186:.008
   const front=pair.position.z+.126
   socket.scale.z=.424-front
   socket.position.z=(.424+front)/2
   packet.visible=active===i
   line.geometry.parameters.path.getPointAt(progress,packet.position)
  })
 })
 batchRigidParts(k,k.root)
 label(k,'原始 '+data.length+' B',[-2.234,1.212,.114],mint,-64,-31)
 label(k,'编码 '+2*n+' B',[2.313,-1.082,.298],red,62,38)
 if(step>=1)label(k,w+' 个一组',[groups[0].pair.position.x,-.896,.311],gold,1,52)
}

function voxels(k,[n,l,bits],step){
 k.grounded=true
 k.view(.632,.388,1.02)
 const pitch=2.395/n,yStep=.404,x=-.51,low=-(l-1)*yStep/2
 const cells=new RoundedBoxGeometry(pitch*.943,.34,pitch*.943,2,.035)
 const groups=[]
 const mount=low-.3475,angle=.61,panelX=2.046,panelZ=.085
 // Cut the end of the arm on the local left face of the angled panel.
 // Its other end bears on the flat wall below the first carrier.
 const endX=panelX-.577*cos(angle),endZ=panelZ+.577*sin(angle)
 const bridge=new T.BoxGeometry(1,.094,.094),vertices=bridge.attributes.position
 for(let i=0;i<vertices.count;i++){
  const z=vertices.getZ(i)
  vertices.setX(i,vertices.getX(i)<0?0:endX-(x+2.931/2)+z*Math.tan(angle))
 }
 bridge.computeVertexNormals()
 const base=k.soft([2.931,.167,2.955],midnight,[x,mount,0],undefined,.032)
 base.geometry.computeBoundingBox()
 const deck=k.soft([2.696,.068,2.721],teal,[x,low-.23,0])
 const arm=k.mesh(bridge,slate,[x+base.geometry.boundingBox.max.x,mount,endZ])
 studyPart([base,deck,arm],
  '切片堆叠底座','底座标出切片叠放的方向。清点体素时从第一层彩色方格开始，层间空隙仅供观察。')
 const tray=k.mat('#87e4ef',.24,.16,.2)
 const dot=new T.CylinderGeometry(.012,.012,.011,10).rotateX(PI/2)
 const colors=[azure,'#10b6c1',mint,gold,red,grape]
 for(let j=0;j<l;j++){
  const layer=named(k.group([x,low+yStep*j,0]),'slice-'+j)
  if(j===l-1)studyPart(layer,'顶层切片','先按行列数清一张方形切片的格数。点选体素改变边长，行数和列数一起变化。')
  else studyPart(layer,'下方切片组','下面各层与顶层的行列数相同。把每层格数乘以包括顶层在内的总层数，得到体素数。')
  groups.push(layer)
  for(let row=0;row<n;row++)for(let col=0;col<n;col++){
   const a=(row-(n-1)/2),b=(col-(n-1)/2)
   const band=clamp(Math.floor(6.63-8.01*hypot(a/n-.145,b/n-.117,(j-(l-1)/2)/l*.83-.114)),0,5)
   const cell=named(k.mesh(cells,colors[band],[pitch*a,0,pitch*b],layer),'voxel-'+j)
   k.bind(cell,0,cycle(n,3,6))
  }
  // Each layer sits on its own thin transparent carrier. The numbered
  // index tab lies entirely beyond the cells, including the 6 × 6 case.
  studyPart(k.soft([2.45,.026,2.565],tray,[0,-.183,.067],layer,.011),
   '透明切片托板','每块透明托板承托一层彩色体素。切片分开时，托板和整层一起移动。计算容量时只数彩格，托板不占数据位。')
  const tab=k.soft([.295,.227,.129],j%2?gold:red,[1.039,-.0565,1.281],layer,.026)
  studyPart(tab,'层号标记','从底层往上看，角标上的圆点数表示层号。点选角标改变层数，每增加一层就多存一整张切片，角标本身不计入容量。')
  k.bind(tab,1,cycle(l,2,6))
  studyPart(repeat(k,dot,midnight,Array.from({length:j+1},(_,i)=>[[(i-j/2)*.04,0,.07]]),tab),
   '层号圆点','每向上增加一层，角标就多一个圆点。最上层的点数等于整组切片的层数。')
  batchRigidParts({root:layer},layer)
 }
 const panel=k.group([panelX,Math.min(-.04,mount+1.08),panelZ])
 studyPart(panel,'单格位数面板','面板表示一个体素需要的存储位数。按亮起的位数计容量，颜色深浅不改变每格所占空间。')
 panel.rotation.y=angle
 k.soft([1.154,2.478,.235],midnight,[0,0,0],panel)
 studyPart(k.soft([.956,2.241,.071],slate,[0,0,-.153],panel,.031),'位灯后盖','后盖封住两列位灯的背面。转回正面，按点亮的灯数读出每个体素的位数。')
 const dividers=[k.box([.033,1.902,.026],teal,[0,0,.1305],panel)]
 const screws=[]
 for(const d of [-1,1])for(const side of [-1,1])screws.push([[.396*d,side*1.034,-.1975]])
 studyPart(repeat(k,new T.CylinderGeometry(.033,.033,.018,6).rotateX(PI/2),ice,screws,panel),
  '后盖固定螺栓','四枚螺栓固定面板后盖。切换每格位数时，只有正面右列的位灯改变亮灭状态。')
 for(let j=0;j<16;j++){
  const bit=named(k.soft([.326,.169,.089],j<bits?(j<8?mint:gold):slate,[j<8?-.236:.236,.784-.225*(j%8),.162],panel,.029),'bit-'+j)
  if(j<8)studyPart(bit,'首字节位灯','左列八盏灯代表八个存储位，合为一个字节。两种位数设置下都需要这一列。')
  else studyPart(bit,'扩展字节位灯','点选切换每格位数。右列八盏灯亮起时每格增至两个字节，同样的体素数量占用加倍。')
  k.bind(bit,2,24-bits)
 }
 dividers.push(k.soft([.816,.051,.052],cream,[0,1.024,.1435],panel),
  k.soft([.816,.051,.052],cream,[0,-1.024,.1435],panel))
 studyPart(dividers,'位灯分栏线','上下横线之间的竖线隔开两列位灯。左列亮满表示每格占 8 位，两列都亮满时每格占 16 位，合 2 字节。')
 batchRigidParts({root:panel},panel)
 compactGridBoxes(k.root)
 tick(k,u=>{
  const phase=sin(PI*u)**2
  groups.forEach((layer,j)=>{
   const s=j/(l-1)
   layer.position.y=low+yStep*j+phase*(step===0?(j===l-1?.564:0):.527*s)
   layer.position.x=x-phase*(step===0?(j===l-1?.456:0):s*.338)
  })
 })
 label(k,n+' × '+n+' 格',[0,.17,0],mint,-45,-48,groups[l-1])
 label(k,l+' 层',[x-1.112,low,1.009],gold,-47,-29)
 label(k,bits+' 位 / 格',[0,.626,.208],teal,65,-36,panel)
 if(step>1)label(k,storage(n,l,bits)+' B',[0,-.834,.2],red,32,44,panel)
}

// The two data displays use rounded boxes throughout. Recover their
// original face-local indices, retaining the six independent UV grids.
function compactGridBoxes(root){
 const grid=new T.BoxGeometry(1,1,1,5,5,5)
 const source=new Uint16Array(grid.attributes.position.count)
 grid.index.array.forEach((vertex,i)=>{source[vertex]=i})
 root.traverse(({geometry:g})=>{
  if(!(g instanceof RoundedBoxGeometry)||g.index||g.attributes.position.count!==grid.index.count)return
  for(const [name,attr] of Object.entries(g.attributes)){
   const compact=new T.BufferAttribute(new Float32Array(source.length*attr.itemSize),attr.itemSize)
   for(let i=0;i<source.length;i++)compact.copyAt(i,attr,source[i])
   g.setAttribute(name,compact)
  }
  g.setIndex(grid.index)
 })
 grid.dispose()
}

export const cosmosModels={parallax,transit,binarystars,magnitude,geowind,dryparcel,rivergrade,tideline,runlength,voxels}
