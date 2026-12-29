import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {batchRigidParts} from './batches.js'
import {studyPart} from './study-part.js'
import {round,equal} from './courses.js'
import {winds,circuitClosed,storage,echoTime,imageHeight,period,effort,stopDistance,sky,eclipseView,sight} from './atelier.js'
const {PI,sin,cos}=Math,tau=2*PI
const graphite='#233744',iron='#576f7f',silver='#bed3d8',brass='#dc7e22',ivory='#fff1ce',red='#ed5740',
 amber='#ffac20',jade='#12857e',turquoise='#17b4aa',aqua='#48e6d3',copper='#b65c37',cloud='#dadeca'
const range=n=>Array.from({length:n},(_,i)=>i)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const next=(x,min,max,step=1)=>x>=max?min:x+step
const name=(o,n)=>{o.name=n;return o}
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const disk=(k,r,h,m,p,g)=>{const o=k.cyl(r,r,h,m,p,g);o.rotation.x=PI/2;return o}
const ring=(k,r,w,m,p,g)=>{const o=k.ring(r,w,m,p,g);o.rotation.x=0;return o}
function signal(k,p,c,r=.064,g){
 const o=k.ball(r,k.basic(c),p,g);k.glow([0,0,0],c,r*6,o);return o
}
// Small engraved markings made of geometry so they follow camera rotation.
const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
function number(k,value,p,h,c,parent){
 const seg={a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]}
 const text=String(value),pts=[]
 for(const [i,d] of [...text].entries())for(const key of digits[+d]){
  const [a,b]=seg[key],dx=a?.123:.54,dy=a?.54:.123
  const x=.52*a+1.55*(i-(text.length-1)/2),y=b
  const l=[x-dx,y-dy,0],r=[x+dx,y-dy,0],u=[x-dx,y+dy,0],v=[x+dx,y+dy,0]
  pts.push(...l,...r,...u,...r,...v,...u)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 const o=k.mesh(geo,k.basic(c),p,parent);o.scale.setScalar(h/2)
 return o
}
// One rigid strip per scale, including the short and long graduations.
function graduations(k,marks,parent){
 const geo=mergeGeometries(marks.map(([w,h,d,x,y,z])=>new T.BoxGeometry(w,h,d).translate(x,y,z)))
 return k.mesh(geo,graphite,[0,0,0],parent)
}
function thermometer(k,[t],s){
 k.grounded=true
 k.view(0,0,1.068)
 const y=-1.18,unit=.069,z=.103,bulbY=-1.526
 const neck=Math.asin(.083/.194),start=bulbY+.194*cos(neck)
 const reservoir=new T.SphereGeometry(.194,64,12,0,tau,neck,PI-neck)
 const bowl=(r,tube)=>range(10).map(j=>{
  const a=j<=5?PI*(1-j/10):PI/2-(PI/2-Math.asin(tube/r))*(j-5)/4
  return [r*sin(a),bulbY+r*cos(a)]
 })
 const profile=[...bowl(.21,.121),[.121,1.681],[.1,1.681],...bowl(.202,.1).reverse()]
 for(const i of range(2)){
  const x=i?1.17:-1.17,value=i?t:12,c=i?red:turquoise
  const g=k.group([x,0,0]),level=y+unit*value
  studyPart([
   k.soft([1.48,4.01,.23],graphite,[0,0,-.331],g,.11),
   k.soft([1.354,3.861,.082],ivory,[0,0,-.175],g,.04),
   ...[-1,1].map(sign=>disk(k,.075,.024,iron,[0,sign*1.779,-.458],g))
  ],'温度计背板','两块背板上的零刻度一样高，便于对齐两次记录，比较哪一次温度更高。')
  const ticks=[],numbers=[]
  for(const a of range(21)){
   const long=a%5===0,b=y+a*2*unit
   ticks.push([long?.319:.182,long?.036:.022,.026,long?.007:.075,b,-.121])
   if(long)numbers.push(number(k,2*a,[-.373,b,-.132],.162,graphite,g))
  }
  studyPart(graduations(k,ticks,g),'长短刻度线','两条相邻的长线之间有五个空格。数一数空格，每一小格代表 2 摄氏度。')
  studyPart(numbers,'摄氏度数','从下往上读长线旁的数字。相邻两个数相差 10 摄氏度。')
  studyPart([
   turned(k,profile,k.mat('#9bcdd3',.084),[.329,0,z],g),
   k.cyl(.113,.129,.065,iron,[.329,1.7135,z],g),
   k.soft([.291,.071,.352],graphite,[.329,1.7815,.042],g,.019)
  ],'透明细管','液柱在细管里升降。读数时，把眼睛放到和液柱顶端一样高的位置。')
  studyPart([
   disk(k,.259,.027,graphite,[.329,bulbY,-.1205],g),
   k.mesh(reservoir,k.basic(c),[.329,bulbY,z],g)
  ],'储液泡','底部的小泡里装着液体。液体受热膨胀时，一部分会挤进上面的细管。')
  const col=name(k.cyl(.083,.083,level-start,k.basic(c),[.329,(level+start)/2,z],g),'liquid-'+i)
  studyPart(col,i?'第二次液柱':'第一次液柱',i?'拖动右边的液柱，看看顶端离左边的读数隔了几小格。':'左边液柱的顶端比 10 摄氏度高一小格，第一次读数是 12 摄氏度。')
  const pointer=name(k.group([0,level,0],g),'pointer-'+i)
  studyPart(pointer,'读数指针','横线与液柱顶端齐平。沿着横线向刻度那边看，就能找到对应的温度。')
  k.arrow([-.113,0,.262],[.1675,0,.262],c,.036,pointer)
  k.box([.401,.044,.04],c,[.368,0,.262],pointer)
  k.box([.044,.044,.376],c,[.5465,0,.054],pointer)
  if(i){
   const drag=(_,v)=>({0:clamp(Math.round((v-y)/(2*unit))*2,0,40)||0})
   k.dragXY(pointer,drag);k.dragXY(col,drag)
   k.dragXY(k.box([1.196,.24,.123],k.basic(iron,0),[0,0,0],pointer),drag)
  }
  k.label((i?'第二次 ':'第一次 ')+value+' °C',[.337,0,.282],c,pointer)
 }
 const p=signal(k,[-1,0,0],amber,.067)
 studyPart(p,'读数引导点',s===1?'跟着亮点从 10 走到 20，数一数中间跨过了几小格。':s===3?'亮点从第一次的读数高度走到第二次的高度。只数上下相差几格。':t===0?'亮点沿零刻度左右移动，液柱顶端和零线齐平，读数是 0 摄氏度。':'亮点从零刻度走向右边的读数，走过的小格数乘 2 就是摄氏度数。')
 if(s===1){
  k.tick(u=>p.position.set(-1.07,y+unit*(10+10*u),.439))
 }else if(s===3){
  k.tick(u=>p.position.set(-.43+.86*u,y+unit*(12+u*(t-12)),.01))
 }else if(t===0){
  // Sweep across the zero line without simulating a temperature change.
  k.tick(u=>p.position.set(1.02+.48*u,y,.439))
 }else k.tick(u=>p.position.set(1.25,y+unit*t*u,.439))
}

// Scale an irregular closed mesh by its own signed tetrahedral volume.
// One millilitre occupies one hundredth of the 100 mL vessel's volume.
function pebble(k,volume,x,y,group){
 const geo=new T.IcosahedronGeometry(1,2),p=geo.attributes.position
 for(const i of range(p.count)){
  const a=p.getX(i),b=p.getY(i),c=p.getZ(i),m=1+.053*sin(3*a+4*b-5*c)+.029*cos(8*a+c)
  // A worn flat face rests on the floor. Calibrate after shaping the stone.
  p.setXYZ(i,.9*a*m,Math.max(-1.12,1.23*b*m),.848*c*m)
 }
 let vol=0
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 for(let i=0;i<p.count;i+=3)vol+=a.fromBufferAttribute(p,i).dot(b.fromBufferAttribute(p,i+1).cross(c.fromBufferAttribute(p,i+2)))/6
 const scale=Math.cbrt(volume/Math.abs(vol))
 geo.scale(scale,scale,scale);geo.computeBoundingBox();geo.computeVertexNormals()
 return name(k.mesh(geo,k.mat(copper,1,.08,.73),[x,y-geo.boundingBox.min.y,0],group),'pebble')
}
function displacement(k,[w,v],s){
 k.grounded=true
 k.view([.164,-.193,.01,0][s],[.117,.224,.044,.044][s],1.062)
 const R=.731,unit=.03,y=-1.481,outer=R+.025
 // The inside of each scale clip follows the actual faces of the glass.
 const arc=[8,7,6,5,4].map(j=>new T.Vector2(-outer*sin(tau*j/64),outer*cos(tau*j/64)))
 const seat=new T.Shape([...arc,new T.Vector2(arc.at(-1).x,R-.0085),new T.Vector2(arc[0].x,R-.0085)])
 const clip=new T.ExtrudeGeometry(seat,{depth:.061,bevelEnabled:false}).rotateX(PI/2)
 // Offset the transparent inner surface slightly from the liquid skin.
 const inner=R+.002
 const wall=new T.LatheGeometry([[inner,0],[outer,0],[outer,3.15],[inner,3.15],[inner,0]].map(p=>new T.Vector2(...p)),64)
 const lip=new T.LatheGeometry([[inner,0],[outer,0],[.789,.014],[.789,.043],[outer,.057],[inner,.057],[inner,0]].map(p=>new T.Vector2(...p)),64)
 for(const i of range(2)){
  const amount=i?w+v:w,x=i?1.466:-1.466,g=k.group([x,y,0])
  k.bind(g,i,i?next(v,10,25,5):next(w,40,60,10))
  studyPart([
   k.cyl(.889,.973,.17,graphite,[0,-.183,0],g),
   k.cyl(.816,.856,.073,iron,[0,-.0615,0],g),
   k.cyl(outer,outer,.025,silver,[0,-.0125,0],g)
  ],'量筒底座','宽底座帮助量筒站稳。读数前先把底座放平，等水面平静下来。')
  studyPart([
   k.mesh(wall,k.mat('#91cede',.075),[0,0,0],g),
   k.mesh(lip,iron,[0,3.15,0],g)
  ],'透明筒壁','左右两幅图记录同一个量筒放入石块前后的样子。透过筒壁，检查石块有没有完全浸入水中。')
  const liquid=name(k.cyl(R,R,amount*unit,k.mat('#17aca9',.39,.1,.29),[0,amount*unit/2,0],g),'level-'+i)
  // Match the actual polygon area to the nominal circular cross-section.
  const angle=tau/liquid.geometry.parameters.radialSegments
  liquid.scale.x=liquid.scale.z=Math.sqrt(angle/sin(angle))
  studyPart(liquid,i?'放入后的水位':'起初的水位',i?
   '石块在水里占了地方，水面升高了。右边的读数包括原来的水和浸没的石块占的空间。':
   '量筒里还没有石块，先记下水有多少毫升。点击左边的量筒可以改变起初的水量。')
  studyPart(k.ring(R-.025,.021,jade,[0,amount*unit,0],g),'水面标记环','圆环标出模型中平平的水面。把视线放到和圆环一样高，再找对齐的刻度。')
  if(i)studyPart(pebble(k,v*PI*R**2*unit,0,0,g),'小石块','石块完全浸没，不吸水，也没有水溅出。它排开的水有多大体积，石块就有多大体积。')
  // Keep the flat scale outside the curved wall, including its inner edge.
  const ticks=[],numerals=[]
  for(const j of range(21)){
   const y=j*unit*5,long=j%2===0
   ticks.push([long?.248:.117,.024,.02,long?-.461:-.516,y,R+.0185])
   if(j%4===0)numerals.push(number(k,j*5,[-.846,y,R+.0105],.134,graphite,g))
  }
  studyPart([k.soft([.789,3.1,.017],ivory,[-.672,1.525,R],g,.007),
   ...[.24,2.87].map(h=>k.mesh(clip,iron,[0,h,0],g)),graduations(k,ticks,g)],
   '量筒刻度尺','两条相邻长线之间相差 10 毫升。中间的短线把它分成两格，每格 5 毫升。')
  studyPart(numerals,'毫升刻度值','相邻两个数字相差 20 毫升。先找水面下方最近的数字，再往上数小格。')
  const level=k.label((i?'放入后 ':'放入前 ')+amount+' mL',[.321,amount*unit,.72],aqua,g)
  // Leave the current graduation and its numeral readable as the view turns.
  level.reading=[-1.05,-.29].flatMap(x=>[-.12,.12].map(dy=>new T.Vector3(x,amount*unit+dy,R+.05)))
 }
 const line=name(k.group(),'rise-mark')
 studyPart(line,'液面差标尺','两条横线对准放入前后的水面。用右边的读数减去左边的读数，就知道石块排开了多少毫升水。')
 for(const i of [0,1]){
  const bar=k.box([.828,.042,.05],iron,[-.136,y+(w+i*v)*unit,.467],line)
  studyPart(bar,i?'放入后水位线':'放入前水位线',i?'上横线对齐右筒水面，读数包括水和浸没的石块。':'下横线对齐左筒水面，标出石块放入前的水量。')
 }
 k.box([.058,v*unit-.042,.05],brass,[0,y+(w+v/2)*unit,.467],line)
 const bead=signal(k,[0,0,.588],amber,.083,line)
 studyPart(bead,'上升引导点','亮点从原来的水面走到新的水面。每跨一小格，代表石块排开了 5 毫升水，也就是 5 立方厘米。')
 k.tick(t=>bead.position.y=y+(w+v*t)*unit)
 k.label('相差 '+v+' mL',[0,y+(w+v/2)*unit,.467],amber)
}

function markers(k,r,c){
 const geo=new T.SphereGeometry(r,16,8),paint=k.basic(c)
 return (p,parent)=>{
  const dot=k.mesh(geo,paint,p,parent)
  k.glow([0,0,0],c,6*r,dot)
  return dot
 }
}
function weathercock(k,[i],s){
 k.grounded=true
 // Seven equally spaced tracers wrap twice, so one is just before the
 // end of its path a moment before the first seventh of a half-cycle.
 k.frameTimes=[0,1/14-.0001]
 k.view([.19,-.39,.37,.0][s],[.57,.412,.46,.77][s],.99)
 k.grounded=true
 const angle=(i-1)*PI/2
 const dir=(a,d,h)=>[sin(a)*d,h,-cos(a)*d]
 // A multiple of four puts a vertex at the bottom of the bead.
 function bead(r,t,y,m){
  const o=k.mesh(new T.TorusGeometry(r,t,12,96),m,[0,y+t,0])
  o.rotation.x=-PI/2
  return o
 }
 studyPart([
  k.cyl(2.361,2.401,.202,graphite,[0,-.941,0]),
  k.cyl(2.227,2.241,.062,iron,[0,-.809,0]),
  bead(2.275,.023,-.84,brass),
  bead(1.475,.022,-.778,cloud)
 ],'方位底盘','转动画面后，先在底盘上找北。北和南相对，东和西相对。要照着底盘认风向，画面上方不一定是北。')
 for(const j of range(16)){
  const b=j*tau/16
  if(j%4){
   const mark=k.rod(dir(b,1.571,-.751),dir(b,1.907,-.751),.027,cloud)
   mark.rotation.set(-PI/2,-b,0,'YXZ')
   studyPart(mark,'方位分格线','沿着圆盘从北数到东，中间有三道短线。它们把两个相邻的大方位之间的圆弧分成了四个相等的小格。')
  }
  else{
   const selected=j/4===i-1
   const g=k.group(dir(b,1.874,-.7135))
   studyPart(g,'四方位按钮','点选底盘上的一个圆钮，就能换一个来风方向。看哪个圆钮变亮，再找朝向它的金色箭头。')
   k.bind(g,0,j/4+1)
   k.cyl(.271,.29,.129,selected?brass:graphite,[0,0,0],g)
   const digit=number(k,j/4+1,[0,.0645,0],.257,ivory,g)
   Object.assign(digit.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
   digit.rotation.x=-PI/2
   studyPart(digit,'方位编号','圆钮上的 1、2、3、4 依次表示北、东、南、西。金色箭头对着 2 号，表示风从东边吹来。')
   k.label((j/4+1)+' '+winds[j/4],[0,.083,0],selected?amber:aqua,g)
  }
 }
 studyPart([
  k.cyl(.261,.481,.436,jade,[0,-.56,0]),
  k.cyl(.067,.109,1.34,graphite,[0,.328,0]),
  k.cyl(.124,.143,.042,iron,[0,1.019,0]),
  k.cyl(.061,.061,.196,graphite,[0,1.138,0]),
  k.cyl(.105,.135,.043,iron,[0,1.2575,0]),
  k.mesh(new T.SphereGeometry(.105,24,8,0,tau,0,PI/2),brass,[0,1.279,0])
 ],'中心转轴','底盘中央的竖轴托住横杆。换个来风方向，横杆绕着竖轴转，轴心始终对着底盘中心。')
 const vane=name(k.group([0,1.138,0]),'vane')
 vane.rotation.y=-angle
 k.bind(vane,0,next(i,1,4))
 // The saddle follows eight facets of the brass sleeve. Its flat
 // outer face carries the full end of the round bar.
 const hubRadius=.124
 const seat=range(9).map(j=>{
  const a=(j-4)*tau/48
  return new T.Vector2(hubRadius*sin(a),hubRadius*cos(a))
 })
 seat.push(new T.Vector2(.062,.174),new T.Vector2(-.062,.174))
 const saddle=mergeVertices(new T.ExtrudeGeometry(new T.Shape(seat),{depth:.12,bevelEnabled:false})
  .translate(0,0,-.06).rotateX(PI/2))
 function arm(end){
  const bar=new T.CylinderGeometry(.05,.05,Math.abs(end)-.174,24)
   .rotateX(PI/2).translate(0,0,(Math.abs(end)+.174)/2)
  const o=k.mesh(mergeGeometries([saddle,bar]),graphite,[0,0,0],vane)
  if(end<0)o.rotation.y=PI
  return o
 }
 studyPart([journal(k,.064,hubRadius,.196,brass,[0,0,0],vane),arm(.921),arm(-1.059)],
  '风向标横杆','横杆中间的圆套能绕竖轴转动。两端的箭头和尾片连在同一根横杆上，所以转到哪里都朝着相反的方向。')
 const nose=name(k.cyl(0,.286,.664,amber,[0,0,-1.391],vane),'nose')
 studyPart(nose,'迎风箭头','风向标转稳后，金色箭头指向风吹来的地方。箭头指东，说明风从东边吹来，这阵风就叫东风。')
 nose.rotation.x=-PI/2
 const fin=new T.Shape([[.921,-.187],[1.254,-.3235],[1.555,-.3235],[1.611,-.2675],
  [1.611,.2675],[1.555,.3235],[1.254,.3235],[.921,.187]].map(([z,y])=>new T.Vector2(-z,y)))
 studyPart(k.mesh(new T.ExtrudeGeometry(fin,{depth:.108,bevelEnabled:false}).rotateY(PI/2),red,[-.054,0,0],vane),
  '宽尾片','风从侧面吹到宽大的红色尾片上，会推着尾片和横杆一起转。转稳后，尾片停在风吹去的一侧。')
 studyPart([-1,1].map(sign=>k.box([.009,.583,.11],ivory,[sign*.0585,0,1.474],vane)),
  '尾片标线','从侧面找红色尾片上的白条。白条跟着尾片换方向，能帮你认出下风的一端。白条在南边时，吹的是北风。')
 for(const j of range(7)){
  const x=(j%2?1:-1)*(.434+(j%3)*.287),particle=name(k.group([x,.04+.223*(j%4),0],vane),'wind-'+j)
  studyPart(particle,'气流箭头','青色小箭头从金色箭头那端移向宽尾片那端。小箭头表示空气往哪边走，给风起名要看它从哪边来。')
  k.arrow([0,0,-.294],[0,0,.294],turquoise,.044,particle)
  k.tick(t=>particle.position.z=-2.121+4.242*((j/7+t*2)%1))
 }
}


// The copies live under the same parent as their sources. Local transforms
// are fixed, so even the drum and bucket need just the initial upload.
function fixedCopies(root){
 batchRigidParts({root},root)
}
// These rigs use solid material colours. Halos are separate textured
// sprites and retain their UVs. Geometry is owned by the current kit.
function solidBuffers(k){
 k.root.traverse(o=>{
  if(o.isMesh&&!o.material.map&&o.geometry.hasAttribute('uv'))o.geometry.deleteAttribute('uv')
 })
}
function circuit(k,[a,b],s){
 k.view([.232,-.303,.17,.024][s],[.64,.547,.426,.729][s],1.016)
 k.grounded=true
 const on=circuitClosed(a,b),floor=-.4925,z=1.216,h=floor+.342,x=2.396
 studyPart([
  k.soft([6.272,.248,3.669],graphite,[0,floor-.193,0]),
  name(k.soft([6.107,.069,3.52],k.mat('#23685f',1,.05,.623),[0,floor-.0345,0]),'board')
 ],'实验底板','底板把电池、灯泡和开关固定在各自的位置。沿着导线找通路，底板本身不接入电路。')
 // Battery and its raised positive contact on the left.
 const cell=k.group([0,h,z])
 studyPart(cell,'电池','电池给电路提供能量。两端要通过开关、灯泡和导线接成完整的一圈，灯泡才能亮。')
 k.rod([-.968,0,0],[-.937,0,0],.331,iron,cell)
 k.rod([-.937,0,0],[-.523,0,0],.342,brass,cell)
 name(k.rod([-.523,0,0],[.513,0,0],.342,graphite,cell),'cell-case')
 k.rod([.513,0,0],[.968,0,0],.342,iron,cell)
 k.rod([-1.08,0,0],[-.968,0,0],.132,silver,cell)
 const junction=new T.SphereGeometry(.06,16,8),weld=new T.SphereGeometry(.024,12,8)
 for(const sign of [-1,1]){
  const plus=k.group([sign*.737,.36*sin(.75),.36*cos(.75)],cell);plus.rotation.x=-.75
  studyPart(plus,'正负极标记','加号标出电池的正极，减号标出负极。看一看，哪一个标记靠近凸起的小金属头？')
  k.box([.211,.045,.037],ivory,[0,0,0],plus)
  if(sign===-1)for(const side of [-1,1])k.box([.045,.083,.037],ivory,[0,side*.064,0],plus)
  // A pair of low chocks stops the round cell rolling off its contacts.
  for(const side of [-1,1])k.soft([.18,.104,.119],iron,[sign*.437,-.29,side*.31],cell,.009)
 }
 fixedCopies(cell)
 k.label('电池',[0,h,z],aqua)
 // A bulb with separate insulated contacts, a wire filament, and glass.
 const lamp=k.group([0,h,-z])
 studyPart(lamp,'灯座','灯座托住灯泡，把外面的两根导线分别接到灯泡的两个接点上。')
 name(k.cyl(.527,.55,.032,iron,[0,-.326,0],lamp),'socket-foot')
 k.cyl(.411,.521,.456,graphite,[0,-.082,0],lamp)
 for(const sign of [-1,1]){
  studyPart(name(k.rod([sign*.406,0,0],[sign*.587,0,0],.092,brass,lamp),'socket-contact-'+sign),
   '灯座接线柱','左右接线柱各接一根导线。沿着一边进入灯泡，经过灯丝，再从另一边出来。')
 }
 k.cyl(.311,.311,.213,iron,[0,.2525,0],lamp)
 for(const j of range(3))k.ring(.34,.029,brass,[0,.182+j*.07,0],lamp)
 // A single glass envelope joins the socket at the neck. A separate
 // sphere and cylinder leave two visible surfaces across the lead wires.
 const profile=[[.263,.359],[.264,.426],[.281,.474],[.336,.54]]
 for(let i=0;i<=32;i++){
  const angle=-.946+(PI/2+.946)*i/32
  profile.push([.659*cos(angle),1.108+.659*sin(angle)])
 }
 const glass=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48)
 glass.translate(0,-1.108,0)
 const globe=name(k.mesh(glass,k.mat(on?amber:'#c9dde0',on?.41:.253, .07,.14),[0,1.108,0],lamp),'bulb')
 studyPart(globe,'玻璃灯泡壳','透过玻璃壳能看见里面的灯丝。电路接通时，灯丝发出的光会透过灯泡壳。')
 if(on){globe.material.emissive.set(amber);globe.material.emissiveIntensity=.65}
 const coil=range(41).map(j=>[-.231+j*.462/40,1.019+.06*sin(tau*j/8),.042*cos(tau*j/8)])
 const leads=[[-.121,.359,0],[.121,.359,0]]
 for(const i of [0,1]){
  const joint=coil[i*40]
  studyPart([
   name(k.rod(leads[i],joint,.019,iron,lamp),'lead-'+i),
   name(k.mesh(weld,brass,joint,lamp),'weld-'+i)
  ],'灯丝引线','两根细引线各自接住灯丝的一端。顺着一根往上找，沿灯丝绕过去，就接到另一根。')
 }
 const filament=name(k.tube(coil,.017,k.basic(on?ivory:graphite),lamp),'filament')
 studyPart(filament,'螺旋灯丝','两只开关都闭合时，电流通过细灯丝，灯丝发热发光。任意一处断开，灯丝就会熄灭。')
 fixedCopies(lamp)
 if(on)k.glow([0,1.013,0],amber,1.83,lamp)
 k.label(on?'灯亮':'灯灭',[0,1.37,0],on?amber:silver,lamp)
 // The pin is fixed in both ears. Only the blade journal has running
 // clearance. The circular hole uses the same 64 facets as the pin.
 const ear=new T.Shape(),pinHole=new T.Path()
 ear.moveTo(-.059,-.088).lineTo(.059,-.088).lineTo(.059,0)
 ear.absarc(0,0,.059,0,PI,false).closePath()
 pinHole.absarc(0,0,.032,0,tau,true)
 ear.holes.push(pinHole)
 const bearing=mergeVertices(new T.ExtrudeGeometry(ear,{depth:.041,curveSegments:32,bevelEnabled:false})
  .translate(0,0,-.0205).rotateY(PI/2))
 for(const [i,sign] of [-1,1].entries()){
  const state=i?b:a
  const sw=name(k.group([sign*x,h,0]),'switch-'+i)
  studyPart(sw,'开关底座','每个底座托住两个分开的接线柱。观察它们中间，找找能把两端连通的金属片。')
  k.bind(sw,i,1-state)
  name(k.soft([.808,.030,1.416],iron,[0,-.327,0],sw,.009),'switch-foot-'+i)
  k.soft([.852,.148,1.481],ivory,[0,-.238,0],sw)
  const contact='两根导线分别接在两端。金属片一端能转动，另一端落下时就碰到对面的接线柱。'
  studyPart([k.cyl(.139,.14,.148,brass,[0,-.09,-.548],sw),
   k.cyl(.11,.11,.028,silver,[0,-.002,-.548],sw)],'开关接线柱',contact)
  const hinge=[k.cyl(.139,.14,.092,brass,[0,-.118,.548],sw),
   k.box([.358,.038,.211],iron,[0,-.053,.548],sw)]
  const pin=k.cyl(.032,.032,.36,silver,[0,.054,.548],sw)
  pin.rotation.z=-PI/2
  hinge.push(pin)
  for(const side of [-1,1])hinge.push(k.mesh(bearing,brass,[side*.148,.054,.548],sw))
  studyPart(hinge,'开关接线柱',contact)
  const blade=name(k.group([0,.054,.548],sw),'blade-'+i)
  studyPart(blade,i?'右开关闸刀':'左开关闸刀',i?'右开关连在灯泡和电池负极之间。单独抬起这片闸刀，整条电路也会断开。':'左开关连在电池正极和灯泡之间。金属片落下后，还要检查右边有没有缺口。')
  blade.rotation.x=state?0:.817
  journal(k,.035,.076,.231,brass,[0,0,0],blade,true)
  k.soft([.231,.084,1.11],brass,[0,0,-.619],blade,.018)
  k.soft([.394,.191,.413],state?turquoise:red,[0,.1375,-.713],blade)
  k.label((i?'右':'左')+(state?' · 闭合':' · 断开'),[0,.189,-.713],state?aqua:red,blade)
  for(const e of [-1,1]){
   const wire=sign===-1?red:graphite
   const end=e===1?(sign<0?-1.08:.968):sign*.587
   studyPart([
    k.rod([0,-.094,e*.655],[0,0,e*z],.059,wire,sw),
    k.rod([sign*x,h,e*z],[end,h,e*z],.059,wire),
    k.mesh(junction,wire,[0,0,e*z],sw)
   ],'连接导线','每段导线连接两个接点。沿着它们绕一圈，经过两个开关和小灯泡，中途没有岔路。')
  }
  fixedCopies(sw)
 }
 if(on){
  const track=new T.CurvePath()
  const intoWorld=p=>new T.Vector3(...p).add(lamp.position)
  const path=[[-1.08,h,z],[-x,h,z],[-x,h-.094,.655],[-x,h-.094,.548],[-x,h+.054,.548],[-x,h+.054,-.548],[-x,h-.094,-.548],[-x,h-.094,-.655],[-x,h,-z],[-.587,h,-z],[-.406,h,-z]]
  const connect=points=>{
   for(let i=1;i<points.length;i++)track.add(new T.LineCurve3(points[i-1],points[i]))
  }
  // Follow the same centreline as the metal, including all five turns.
  connect([...path.map(p=>new T.Vector3(...p)),intoWorld(leads[0]),intoWorld(coil[0])])
  const curve=filament.geometry.parameters.path.clone()
  for(const p of curve.points)p.add(lamp.position)
  track.add(curve)
  const back=path.slice(1).reverse().map(([x,y,z])=>new T.Vector3(-x,y,z))
  connect([intoWorld(coil.at(-1)),intoWorld(leads[1]),...back,new T.Vector3(.968,h,z)])
  const pulse=markers(k,.076,amber)
  for(const j of range(8)){
   const dot=name(pulse(path[0]),'pulse')
   studyPart(dot,'电流方向光点','亮点从正极出发，经过灯丝后回到负极。它只标出外电路中约定的电流方向。')
   k.tick(t=>dot.position.copy(track.getPoint((j/8+t)%1)))
  }
 }else{
  for(const i of [0,1])if(!(i?b:a)){
   const cue=k.ring(.21,.026,red,[(i?x:-x),h+.065,-.548])
   studyPart(cue,'断口提示圈','看红圈上方的空隙，闸刀抬起来了。只要还有一处断口，电流就不能绕完一圈。')
   k.tick(t=>cue.scale.setScalar(1+.183*sin(t*tau*2)))
  }
 }
 solidBuffers(k)
}

// Cut the four openings out of a single handwheel so the spokes meet the hub
// and rim without overlapping cylinders. The horizontal seat follows the
// same 48 facets as the valve body under the stem.
function waterValveParts(){
 const wheel=new T.Shape()
 wheel.absarc(0,0,.394,0,tau,false)
 for(const j of range(4)){
  const arc=(r,gap)=>range(10).map(i=>{
   const a=j*PI/2+gap+i*(PI/2-2*gap)/9
   return new T.Vector2(r*cos(a),r*sin(a))
  })
  wheel.holes.push(new T.Path([...arc(.279,.11),...arc(.086,.36).reverse()]))
 }
 const rim=new T.ExtrudeGeometry(wheel,{depth:.054,curveSegments:24,bevelThickness:.012,bevelSize:.01,bevelSegments:2})
 const seat=range(7).map(j=>new T.Vector2(.237*sin((j-3)*tau/48),.237*cos((j-3)*tau/48)))
 const ends=[seat.at(-1).x,seat[0].x].map(x=>new T.Vector2(x,.276))
 const saddle=new T.ExtrudeGeometry(new T.Shape([...seat,...ends]),{depth:.15,bevelEnabled:false})
 return [mergeVertices(rim.translate(0,0,-.027).rotateX(PI/2)),saddle.translate(0,0,-.075).rotateY(PI/2)]
}
function watershed(k,[a,b],s){
 k.view([.211,-.207,.089,.02][s],[.336,.259,.318,.19][s],.97)
 k.grounded=true
 const bottom=-1.29,w=3.46,d=2.29,unit=.024,capacity=100*unit
 const heights=[.886,-1.01]
 studyPart([
  k.soft([7.14,.251,2.854],graphite,[0,bottom-.2195,0]),
  k.soft([6.97,.094,2.715],iron,[0,bottom-.047,0])
 ],'水池底座','池底和最下面的零刻度对齐。水面离池底越高，池子里存下的水越多。')
 const glass=k.mat('#89d9df',.164)
 const walls=[],frame=[],posts=[],scale=[]
 for(const sign of [-1,1]){
  // Port and pipe share a centre. The four panels meet at corner posts
  // outside the fluid, with a small optical gap to avoid z fighting.
  const panel=new T.Shape([[-d/2,0],[d/2,0],[d/2,capacity],[-d/2,capacity]].map(p=>new T.Vector2(...p)))
  const port=new T.Path()
  port.absarc(0,heights[sign<0?0:1]-bottom,.163,0,tau,true)
  panel.holes.push(port)
  const side=new T.ExtrudeGeometry(panel,{depth:.046,bevelEnabled:false,curveSegments:24}).translate(0,0,-.023).rotateY(PI/2)
  walls.push(k.box([w,capacity,.046],glass,[0,bottom+capacity*.5,sign*(d/2+.026)]),
   k.mesh(side,glass,[sign*(w/2+.026),bottom,0]))
  frame.push(k.box([w+.16,.065,.08],iron,[0,bottom+capacity+.0325,sign*(d/2+.04)]),
   k.box([.08,.065,d],iron,[sign*(w/2+.04),bottom+capacity+.0325,0]))
  for(const j of [-1,1])posts.push(k.box([.08,capacity,.08],graphite,[sign*(w/2+.04),bottom+capacity/2,j*(d/2+.04)]))
 }
 studyPart(walls,'竖直池壁','池子上下一样宽。水面每升高同样一段，池子里就多存同样多的水。')
 studyPart(frame,'满水池沿','水装到池沿下边缘时，池中刚好有 100 立方米水。')
 studyPart(posts,'池角立柱','四根立柱从池底一直伸到池沿，和池壁一样竖直。')
 for(const i of range(11)){
  const edge=i===0?.0115:i===10?-.0115:0
  const mark=k.box([i===5?.591:.253,.023,.04],i===5?amber:iron,[1.237,bottom+.24*i+edge,d/2+.069])
  if(i===5)studyPart(mark,'半池基准线','一天开始时，水面与这条金线齐平，池中有 50 立方米水。')
  else scale.push(mark)
 }
 studyPart(scale,'水量刻度','满池分成十格，每格 10 立方米。观察水面比中间的金线高或低几格。')
 fixedCopies(k.root)
 const water=name(k.box([w,1,d],k.mat('#12b4ac',.75,.27,.26)),'water')
 studyPart(water,'池中蓄水','从半池水开始，先加上流入的水量，再减去流出的水量。进出一样多时，水面不升也不降。')
 const label=k.label('50 m³',[-1,bottom,1],aqua)
 k.tick(t=>{
  const q=50+t*(storage(a,b)-50)
  water.scale.y=q*unit;water.position.y=bottom+q*unit/2
  label.text='池中 '+round(q)+' m³';label.anchor.position.y=bottom+q*unit
 })
 const inlet=[],outlet=[],flow=markers(k,.064,ivory),[wheel,saddle]=waterValveParts()
 for(const i of [0,1]){
  const sign=i?1:-1,c=i?brass:jade,h=heights[i],v=i?b:a
  const valve=name(k.group([sign*2.598,h,0]),'valve-'+i)
  studyPart(valve,i?'出水阀门':'入水阀门',i?'点击右边的阀门调整一天的出水量。入水量不变时，流出的水越多，池里留下的就越少。':'点击左边的阀门调整一天的入水量。出水量不变时，流入的水越多，最后的水位就越高。')
  k.bind(valve,i,next(v,10,40,10))
  const parts=i?outlet:inlet
  for(const [start,end] of [[i?w/2:1.64,2.388],[2.808,3.472]])
   parts.push(journal(k,.124,.158,end-start,iron,[sign*(start+end)/2,h,0],undefined,true))
  studyPart([
   journal(k,.158,.163,.046,graphite,[sign*(w/2+.026),h,0],undefined,true),
   journal(k,.158,.194,.059,graphite,[sign*(w/2+.0785),h,0],undefined,true)
  ],'穿墙密封圈','密封圈填满管子与池壁之间的缝隙，水只能沿管道进出。')
  parts.push(journal(k,.158,.192,.06,silver,[sign*3.442,h,0],undefined,true))
  journal(k,.124,.237,.42,c,[0,0,0],valve,true)
  studyPart([k.mesh(saddle,graphite,[0,0,0],valve),k.cyl(.066,.066,.251,graphite,[0,.4015,0],valve)],
   '阀杆和支座','阀杆把手轮和阀门连在一起。调节时，只有所选管道的流量会改变。')
  studyPart(k.mesh(wheel,c,[0,.566,0],valve),i?'出水手轮':'入水手轮',i?'点选橙色手轮，调节一天从池中流出的水量。':'点选绿色手轮，调节一天流进池中的水量。')
  k.label((i?'出水 ':'入水 ')+v+' m³',[0,.541,0],i?amber:aqua,valve)
  studyPart(k.arrow([-.639,0,.391],[.639,0,.391],i?amber:turquoise,.055,valve),
   '水流方向箭头','两个箭头都朝右。看箭头和池子的位置，左边指向池内，右边指向池外。')
  for(const j of range(v/10)){
   const dot=flow([0,0,.612],valve)
   studyPart(dot,'进出水量光点','每个光点代表一天中的 10 立方米水。数同一时刻一根管上的光点，别把重复移动再算一次。')
   k.tick(t=>dot.position.x=-.569+1.083*((t*2+j*10/v)%1))
  }
 }
 const outletY=heights[0]-.181,jet=.042+.002*a
 const stream=k.mesh(new T.CylinderGeometry(jet,jet*.9,1,48,1,true),k.mat(turquoise,.74),[-1.459,0,0])
 studyPart(stream,'入池水流','这段水流从管口落到水面。水面升高时，下落的距离会缩短，入水量仍由阀门设定。')
 for(const r of [.124,.158]){
  const material=k.mat(iron)
  if(r===.124)material.side=T.BackSide
  inlet.push(k.mesh(new T.TorusGeometry(.181,r,48,16,PI/2),material,[-1.64,outletY,0]))
 }
 inlet.push(turned(k,[[jet,-.024],[.158,-.024],[.158,0],[.124,0],[jet,-.024]],iron,[-1.459,outletY,0]))
 studyPart(inlet,'入水管','水从左上方进入池子。计算水量时，沿着这根管道进来的水要加上。')
 studyPart(outlet,'出水管','水从右下方的管道流走。算一天结束时的存水量，要把这一部分减掉。')
 k.tick(t=>{
  const height=bottom+unit*(50+t*(a-b))
  stream.scale.y=outletY-.024-height;stream.position.y=(height+outletY-.024)/2
 })
 solidBuffers(k)
}

function echo(k,[d],s){
 k.view([.28,-.09,.163,.0][s],[.245,.172,.29,.116][s],1.021)
 k.grounded=true
 const L=d*.029,source=-.79-L*.303,wall=source+L
 const ground=-1.0245
 studyPart([
  k.soft([7.218,.229,2.263],graphite,[0,ground-.2235,0]),
  k.soft([7.131,.109,2.182],'#72a76a',[0,-1.079,0])
 ],'谷底地面','沿着谷底找喇叭和岩壁的位置。这次只追踪岩壁传回的声音，计算路程时忽略地面的反射。')
 const cliff=name(k.group([wall,0,0]),'wall')
 studyPart(cliff,'反射岩壁','声音传到岩壁后，一部分会反射回来。点击岩壁改变距离。岩壁越远，声音来回走的路越长，听到回声就越晚。')
 k.bind(cliff,0,next(d,34,170,34))
 for(const i of range(5)){
  const h=[1.417,2.307,2.709,2.381,1.811][i]
  k.soft([.785,h,.419],i%2?copper:'#a77751',[.3925,h/2+ground,(i-2)*.419],cliff,.026)
  studyPart(k.soft([.796,.103,.419],'#649658',[.398,h+ground+.0515,(i-2)*.419],cliff,.022),
   '岩顶草层','看五块岩石上方的绿色草层。岩顶有高有低，这次声音水平传到岩壁正面，计算路程时不用沿着山坡量。')
 }
 const horn=name(k.group([source,.181,0]),'horn')
 studyPart(horn,'发声喇叭','左边的喇叭发出一声短响。发声和接收回声的位置相同，所以声音要先到岩壁，再走同样远的路回来。')
 // The seat follows the same eight bottom facets as the horn barrel.
 const arc=range(9).map(i=>new T.Vector2(.211*sin((4-i)*tau/64),-.211*cos((4-i)*tau/64)))
 const seat=new T.Shape([new T.Vector2(-arc[0].x,-.281),new T.Vector2(arc[0].x,-.281),...arc])
 const cradle=new T.ExtrudeGeometry(seat,{depth:.198,bevelEnabled:false}).translate(0,0,-.099).rotateY(PI/2)
 studyPart([
  k.cyl(.067,.119,.8385,iron,[-.688,-.70025,0],horn),
  k.cyl(.31,.369,.086,graphite,[-.688,-1.1625,0],horn),
  k.mesh(cradle,iron,[-.688,0,0],horn)
 ],'喇叭支架','立柱把喇叭托在一定高度，喇叭口正对岩壁。沿着这个方向水平量距离，支架的高度不用加进路程。')
 k.cyl(.211,.211,.396,jade,[-.749,0,0],horn).rotation.z=-PI/2
 // The sound path begins at the lip. Looking in from the cliff reveals
 // the taper and recessed diaphragm rather than a cap across the bell.
 studyPart(turned(k,[[.116,-.551],[.19,-.551],[.19,-.473],[.228,-.332],[.314,-.183],
   [.462,-.041],[.422,-.041],[.279,-.169],[.187,-.326],[.149,-.468],[.116,-.551]],brass,[0,0,0],horn,true),
  '扩声号筒','从窄端向宽端看，号筒的开口逐渐变大。它把振膜发出的声音引向岩壁，图中只跟踪正对岩壁的那条路径。')
 studyPart(journal(k,.422,.462,.041,graphite,[-.0205,0,0],horn,true),
  '喇叭口','看喇叭朝着岩壁的开口。亮点从口沿中央出发，回到这里才算走完一次往返。标尺从口沿下方开始量。')
 const diaphragm=k.cyl(.103,.103,.022,graphite,[-.54,0,0],horn)
 diaphragm.rotation.z=-PI/2
 studyPart(diaphragm,'发声振膜','从号筒开口向里看，底部的圆片代表振膜。振膜来回振动，带动周围空气振动，声音就向外传播。')
 k.cyl(.149,.169,.047,iron,[-.9705,0,0],horn).rotation.z=-PI/2
 // The outside edges of the two ticks are the measurement planes.
 const tickWidth=.04
 studyPart(k.rod([source+tickWidth,-.764,0],[wall-tickWidth,-.764,0],.018,iron),
  '单程距离标尺','横线标出喇叭口到岩壁的单程距离。先把标出的米数乘 2，再除以每秒 340 米，就能估出往返用了几秒。')
 studyPart([source+tickWidth/2,wall-tickWidth/2].map(x=>k.box([tickWidth,.233,.048],iron,[x,-.7645,0])),
  '测距端线','左边的短竖线对着喇叭口，右边的对着岩壁迎向喇叭的那一面。只量两条线之间的距离，不算岩壁的厚度。')
 k.label(d+' m',[(source+wall)/2,-.764,0],ivory)
 k.label('岩壁 · 点击移动',[.142,1.338,.052],amber,cliff)
 k.label('往返 '+echoTime(d)+' s',[-.279,.334,.029],aqua,horn)
 const packet=name(k.group(),'packet')
 studyPart(packet,'声波示意圈','三个青色圆圈一起移动，表示同一声短响传到哪里。动画放慢了，估算时间要按每秒 340 米计算。')
 for(const j of range(3)){
  const ring=k.mesh(new T.TorusGeometry(.163+.103*j,.022,8,56),turquoise,[0,0,0],packet)
  ring.rotation.set(0,PI/2,0)
 }
 studyPart(signal(k,[0,0,0],amber,.072,packet),'往返跟踪点','亮点到岩壁时，刚好用去往返时间的一半。要从回声时间推算距离，先把秒数除以 2，再乘每秒 340 米。')
 k.tick(t=>{
  packet.position.set(source+L*(1-Math.abs(2*t-1)),.181,0)
  packet.scale.setScalar(.891+.091*cos(tau*4*t))
  // Keep the exact travel time at the packet pivot. Ease the finite
  // marker widths up to the rock so each leading edge just touches it.
  const gap=(wall-packet.position.x)/packet.scale.x
  for(const o of packet.children){
   const {radius,tube}=o.geometry.parameters,r=tube??radius
   o.position.x=-r*Math.max(0,1-gap/(2*r))**2
  }
 })
}


function pinhole(k,[a,b],s){
 k.grounded=true
 k.view([-.333,-.306,-.436,-.414][s],[.196,.136,.294,.108][s],1.012)
 k.grounded=true
 // Use the same scale on all axes. The object and image are in parallel
 // planes; rays are drawn as single, unbroken straight segments.
 const unit=6.032/(a+b),hole=(a-b)*unit/2,H=8*unit,h=imageHeight(a,b)*unit
 const object=-3.016,screen=3.016
 const track=[k.soft([6.953,.217,1.126],graphite,[0,-1.416,0],undefined,.014)]
 // Chamfer only the top corners. The flat end face seats the rail all
 // the way down to the bed, including the lowest edge of its end cap.
 const profile=new T.Shape([[-.0765,-.069],[.0765,-.069],[.0765,.051],
  [.0585,.069],[-.0585,.069],[-.0765,.051]].map(p=>new T.Vector2(...p)))
 const stop=new T.ExtrudeGeometry(profile,{depth:.089,bevelEnabled:false}).translate(0,0,-.0445).rotateY(PI/2)
 for(const z of [-.471,.471]){
  track.push(k.rod([-3.328,-1.2575,z],[3.328,-1.2575,z],.05,iron))
  for(const sign of [-1,1])track.push(k.mesh(stop,iron,[sign*3.3725,-1.2385,z]))
 }
 studyPart(track,'光具座导轨','顺着导轨依次找亮箭头、小孔板和光屏。孔两边的距离都沿着导轨方向量。')
 for(const x of [object,hole,screen]){
  const foot=[k.soft([.392,.0645,1.173],jade,[x,-1.17525,0],undefined,.022)]
  for(const sign of [-1,1])foot.push(k.cyl(.046,.046,.021,iron,[x+.116,-1.1325,sign*.459]))
  studyPart(foot,'器材底座','中间的底座托着小孔板。比较它到两端底座的距离，可以判断像比物体大还是小。')
 }
 const plate=new T.Shape()
 plate.moveTo(-.869,-1.143);plate.lineTo(.869,-1.143);plate.lineTo(.869,1.143);plate.lineTo(-.869,1.143);plate.closePath()
 const opening=new T.Path()
 opening.absarc(0,0,.071,0,tau,true);plate.holes.push(opening)
 // A full arc uses twice curveSegments, matching both 48-sided rims.
 const mask=name(k.mesh(new T.ExtrudeGeometry(plate,{depth:.054,curveSegments:24,bevelEnabled:false}),graphite,[hole-.027,0,0]),'aperture')
 studyPart(mask,'小孔遮光板','板挡住了大部分光。只有穿过中央小孔的光才能继续向前，到达光屏。')
 mask.rotation.y=PI/2
 for(const side of [-1,1])studyPart(journal(k,.071,.109,.016,brass,[hole+.035*side,0,0],undefined,true),
  '小孔边框','两圈标出同一个小孔的前后边缘。看两条光路在孔中交叉，各自仍沿直线前进。')
 const pane=name(k.group([screen,0,0]),'screen'),face=.008
 studyPart(pane,'光屏边框','沿着屏框的竖边看像的上下方向。屏面与亮箭头所在的平面保持平行。')
 k.bind(pane,1,next(b,10,40,10))
 studyPart(k.box([.04,2.122,1.6],k.mat('#bce4e6',.391),[face+.02,0,0],pane),
  '接像光屏','穿过小孔的光落在这块屏上。保持物体到孔的距离不变，屏离孔越远，像越大。')
 for(const sign of [-1,1]){
  k.soft([.118,2.122,.082],jade,[.018,0,sign*.841],pane,.013)
  k.soft([.118,.082,1.764],jade,[.018,sign*1.102,0],pane,.013)
 }
 const g=name(k.group([object,0,0]),'object')
 k.bind(g,0,next(a,20,40,10))
 studyPart([k.rod([0,-1.077,0],[0,-H/2,0],.035,iron,g),k.cyl(.064,.106,.066,iron,[0,-1.11,0],g)],
  '箭头支杆','支杆托起发光的箭头。找物高时从亮箭头底端量到尖端，下面的支杆不计入。')
 for(const [len,sign,parent] of [[H,1,g],[h,-1,pane]]){
  // The image is a thin relief on the screen, not a second solid cone.
  const body=sign>0?k.rod([0,-len*.5,0],[0,len*.168,0],len*.065,jade,parent):
   k.box([2*face,len*.668,len*.13],jade,[0,len*.166,0],parent)
  const triangle=new T.Shape([[-.175,-.168],[.175,-.168],[0,-.5]].map(([x,y])=>new T.Vector2(x*len,y*len)))
  const head=sign>0?k.cyl(0,len*.175,len*.332,brass,[0,len*.334,0],parent):
   k.mesh(new T.ExtrudeGeometry(triangle,{depth:2*face,bevelEnabled:false}).rotateY(PI/2),brass,[-face,0,0],parent)
  studyPart([body,head],sign>0?'发光箭头':'屏上倒像',sign>0?
   '亮箭头高 8 厘米，尖端朝上。点击箭头改变它到孔的距离，观察像的大小。':
   '物体的上端成像在下方，下端成像在上方。把各点的像连起来，箭头就朝下了。')
 }
 for(const j of [1,-1]){
  const from=[object,j*H/2,0],to=[screen,-j*h/2,0]
  const c=j===1?brass:turquoise
  const ray=name(k.rod(from,to,.021,k.basic(c)),'ray-'+j)
  const photon=signal(k,from,j===1?amber:aqua,.06)
  studyPart([ray,photon],j===1?'尖端光路':'底端光路',j===1?
   '从尖端出发的光斜向下穿过小孔，继续向下，照在光屏的下半部。':
   '从底端出发的光斜向上穿过小孔，继续向上，照在光屏的上半部。')
  k.tick(t=>{
   photon.position.fromArray(lerp(from,to,t))
   // Flatten the moving spot against the image without crossing the glass.
   photon.scale.x=Math.min(1,(screen+face-photon.position.x)/.06)
  })
 }
 k.label('物高 8 cm',[object,H/2,0],amber)
 k.label('小孔',[hole,0,0],ivory)
 k.label('像高 '+(equal(h/unit)==='≈'?'约 ':'')+round(h/unit)+' cm',[screen,-h/2,0],aqua)
}

function eclipse(k,[i],s){
 k.view([-.285,-.193,-.157,-.214][s],[.113,.214,.02,.093][s],1.005)
 const {sunX,sunR,moonX,moonR,earthX,earthR}=sky,H=.446
 const line=k.group([0,H,0])
 const sides=56
 const boundaries=[1,-1].map(kind=>{
  // Unit normal at the upper lunar tangent. Same-side rays delimit
  // totality, opposite-side rays delimit the outer edge of the penumbra.
  const nx=(kind*sunR-moonR)/(moonX-sunX),ny=Math.sqrt(1-nx*nx)
  const mx=moonX+moonR*nx,my=moonR*ny
  const sx=sunX+kind*sunR*nx,sy=kind*sunR*ny
  const dot=(mx-earthX)*ny-my*nx,delta=dot*dot-((mx-earthX)**2+my**2-earthR**2)
  const length=-dot-Math.sqrt(delta),ex=mx+length*ny,ey=my-length*nx
  return {kind,sx,sy,mx,my,ex,ey}
 })
 // Fit one existing latitude to each cone rim. The shared azimuth grid
 // makes the polygon edges coincide around the whole circumference.
 function sphere(r,rows,cuts){
  const geo=new T.SphereGeometry(r,sides,rows).rotateZ(-PI/2)
  const {position,normal}=geo.attributes
  for(const [x,y] of cuts){
   const row=Math.round(Math.atan2(y,x)*rows/PI)
   for(let j=0;j<=sides;j++){
    const a=tau*j/sides,index=row*(sides+1)+j
    position.setXYZ(index,x,y*cos(a),y*sin(a))
    normal.setXYZ(index,x/r,y*cos(a)/r,y*sin(a)/r)
   }
  }
  return geo
 }
 studyPart(name(signal(k,[sunX,0,0],amber,sunR,line),'sun'),'太阳','太阳有宽度，从圆面不同位置发出的光都能照到地球。沿着两侧边缘发出的光找影子的边界。')
 const moon=sphere(moonR,32,boundaries.map(b=>[b.mx-moonX,b.my]))
 studyPart(name(k.mesh(moon,iron,[moonX,0,0],line),'moon'),'月球','月球运行到太阳和地球之间，挡住一部分阳光。沿着阳光传播的方向找月球的影子。')
 // Calculate eclipse regions on the actual sphere by angular overlap.
 // Put the latitude bands about the Sun–Earth axis. Equal angular
 // separations then get the same shadow colour all around a band.
 const globe=sphere(earthR,72,boundaries.map(b=>[b.ex-earthX,b.ey]))
 const normal=globe.getAttribute('normal'),colors=[]
 for(const j of range(normal.count)){
  const nx=normal.getX(j),x=earthX+nx*earthR,y=earthR*Math.sqrt(Math.max(0,1-nx*nx))
  const bs=Math.asin(sunR/Math.hypot(x-sunX,y)),bm=Math.asin(moonR/Math.hypot(x-moonX,y))
  const diff=Math.atan2(y,x-moonX)-Math.atan2(y,x-sunX)
  const color=(sunX-earthX)*nx<earthR?'#234252':diff+bs<bm?'#121e27':diff<bs+bm?'#177a83':'#15b5a9'
  colors.push(...new T.Color(color).toArray())
 }
 globe.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 studyPart(name(k.mesh(globe,new T.MeshStandardMaterial({vertexColors:true,roughness:.61}),[earthX,0,0],line),'earth'),
  '地球与月影','在朝向太阳的白天一侧找月影。中心较暗的地方是本影，围着它的一圈较浅的影子是半影。')
 const tracer=markers(k,.042,amber)
 for(const {kind,sx,sy,mx,my,ex,ey} of boundaries){
  const volume=k.mesh(new T.CylinderGeometry(ey,my,ex-mx,sides,1,true),k.mat(kind>0?graphite:'#947240',kind>0?.306:.133),[(mx+ex)/2,0,0],line)
  studyPart(volume,kind>0?'本影边界面':'半影外边界面',kind>0?
   '向地球逐渐收窄的边界围住本影。站在本影里，太阳圆面会被月球完全遮住。':
   '向地球逐渐张开的边界和本影之间是半影。在半影里，月球只挡住太阳圆面的一部分。')
  volume.rotation.z=-PI/2
  for(const sign of [-1,1]){
   const begin=[sx,sign*sy,0],end=[ex,sign*ey,0]
   const ray=name(k.rod(begin,end,.013,k.basic(kind===1?iron:brass),line),'boundary-'+kind+'-'+sign)
   const marker=tracer(begin,line)
   studyPart([ray,marker],kind>0?'本影边界光线':'半影边界光线',kind>0?
    '从太阳上沿出发的光擦过月球上沿，下沿的光擦过下沿。两条线在月球后面越靠越近。':
    '太阳上沿的光擦过月球下沿，另一条正好相反。这两条线交叉后，标出了月影的最外缘。')
   k.tick(t=>marker.position.fromArray(lerp(begin,end,t)))
  }
 }
 const {kind,bs,bm,delta}=eclipseView(i)
 const up=new T.Vector3(0,0,1)
 const stations=[
  ['1 号本影站','从这里向太阳看，月球圆面遮住了整个太阳圆面。点选这个站，观察下方视窗里日全食时两个圆面的大小和位置。'],
  ['2 号半影站','这里在两层影子边界之间。从这里看，月球只遮住太阳的一部分，露出的亮边说明这里能看到日偏食。'],
  ['3 号影外站','这里也在地球的白天一侧，但已经在半影外。点选这个站，视窗里的两个圆面分开，因此看不到日食。']
 ]
 for(const j of [1,2,3]){
  const view=eclipseView(j),p=[view.x,.8*view.y,.6*view.y]
  const outward=new T.Vector3(p[0]-earthX,p[1],p[2]).normalize(),r=i===j?.106:.085
  const cap=new T.SphereGeometry(r,24,10,0,tau,0,PI/2+Math.asin(r/(2*earthR))).rotateX(PI/2)
  const dot=name(k.mesh(cap,i===j?red:ivory,p,line),'observer-'+j)
  dot.userData.detached={side:T.DoubleSide}
  dot.quaternion.setFromUnitVectors(up,outward)
  studyPart(dot,...stations[j-1])
  k.bind(dot,0,j)
  if(i===j){
   // Keep the entire gold ring inside the narrow umbra at station 1.
   const band=.134,tube=.015
   const offset=Math.sqrt((earthR+tube)**2-band**2)-earthR
   const centre=dot.position.clone().addScaledVector(outward,offset)
   const halo=k.mesh(new T.TorusGeometry(band,tube,12,48),k.basic(amber),centre,line)
   halo.quaternion.copy(dot.quaternion)
   studyPart(halo,'当前站标记','亮圈标出选中的 '+i+' 号站。下方视窗显示从这里看太阳和月球时，两个圆面怎样排列。')
  }
 }
 // Insets compare angular radii and centre separation, not actual distances.
 const inset=k.group([0,-1.288,.04]),scale=1.882
 const bezel=[k.soft([2.591,1.202,.171],graphite,[0,0,-.124],inset),
  k.soft([2.454,1.092,.034],k.mat('#101d28'),[0,0,-.0215],inset,.016)]
 for(const side of [-1,1])bezel.push(disk(k,.039,.018,iron,[side*1.113,0,-.2185],inset))
 studyPart(bezel,'观测视窗','窗口里画的是从地面看去的两个圆面。请在模型中比较，切勿直接看太阳。')
 studyPart(name(disk(k,scale*bs,.009,k.basic(amber),[-scale*delta/2,0,0],inset),'sun-image'),
  '太阳视圆面','看明亮的圆面还有多少露在外面。换观察站时，太阳仍在发光，改变的是它被挡住的部分。')
 studyPart([
  name(disk(k,scale*bm,.009,k.basic('#19232c'),[scale*delta/2,0,.011],inset),'moon-image'),
  k.mesh(new T.TorusGeometry(scale*bm-.009,.009,12,128),iron,[scale*delta/2,0,.0245],inset)
 ],'月球视圆面','月球离观察站更近，在视窗中位于太阳前方。比较两个圆面是完全遮住、部分重叠，还是分开。')
 k.label('太阳',[sunX,sunR,0],amber,line)
 k.label('月球',[moonX,moonR,0],silver,line)
 // Anchor on the bezel so the leader never starts between the two limbs.
 k.label(i+' 号站 · '+sight[kind],[1.186,0,-.038],ivory,inset).pin=[1,0]
 k.label('地球',[earthX,.642,0],aqua,line)
}

function pendulum(k,[l],s){
 k.grounded=true
 k.view([.282,.116,-.173,.01][s],[.122,.032,.1,.019][s],1.074)
 const top=1.484,unit=.029,back=-.28
 const stand=[k.soft([5.932,.214,1.37],graphite,[0,-1.817,0])]
 const beam=[k.soft([5.83,.193,.348],iron,[0,top,back])]
 for(const x of [-2.654,2.654]){
  stand.push(k.rod([x,-1.482,back],[x,top-.0965,back],.074,iron),
   k.cyl(.237,.292,.187,jade,[x,-1.6165,back]),
   k.cyl(.118,.164,.041,silver,[x,-1.5025,back]))
  beam.push(k.cyl(.078,.106,.037,graphite,[x,top+.115,back]))
 }
 studyPart(beam,'悬摆横梁','两个悬点固定在同一高度。改变右边的摆长时，横梁和悬点的位置都保持不变。')
 studyPart(stand,'摆架与底座','支架托住横梁，摆动时保持静止。以竖直的立柱作参照，判断摆线偏向了哪边。')
 const marker=new T.TorusGeometry(.124,.02,8,48)
 const stud=new T.CylinderGeometry(.043,.043,.018,8).rotateX(PI/2)
 // The upper fitting straddles six actual facets of the journal, with
 // its flat shoulder set back far enough to seat the tapered stem.
 const saddle=range(7).map(j=>{
  const a=(j-3)*tau/48
  return new T.Vector2(.128*sin(a),.153-.128*cos(a))
 })
 saddle.push(new T.Vector2(.042,.015),new T.Vector2(-.042,.015))
 const shoulder=mergeGeometries([
  mergeVertices(new T.ExtrudeGeometry(new T.Shape(saddle),{depth:.084,bevelEnabled:false}).translate(0,0,-.042)),
  new T.CylinderGeometry(.039,.027,.04,64).translate(0,-.005,0)
 ])
 // The lower socket follows the first two latitude bands of the bob.
 // Both meshes have the same longitudes, even when viewed from below.
 const ball=new T.SphereGeometry(.206,64,22)
 const seat=range(3).map(j=>new T.Vector2(.206*sin(j*PI/22),.206*cos(j*PI/22)-.2325))
 seat.push(new T.Vector2(seat[2].x,-.0255),new T.Vector2(.031,.0265),new T.Vector2(0,.0265))
 const socket=new T.LatheGeometry(seat,64)
 for(const j of [0,1]){
  const x=j?1.33:-1.33,cm=j?l:25,L=unit*cm,c=j?brass:jade
  const arm=name(k.group([x,top,0]),'arm-'+j)
  const eye=journal(k,.068,.128,.106,c,[0,0,0],arm)
  eye.rotation.x=PI/2
  studyPart([disk(k,.065,.177,iron,[x,top,-.0175]),eye,
   disk(k,.087,.046,graphite,[x,top,.094]),
   k.mesh(stud,silver,[x,top,.126]),
   disk(k,.079,.039,graphite,[x,top,back-.1935])],
   '悬点转轴','摆线绕着转轴中心左右摆动。量摆长时，从转轴中心量到摆球中心。')
  studyPart([k.mesh(shoulder,c,[0,-.153,0],arm),
   k.rod([0,-.178,0],[0,-L+.259,0],.022,iron,arm),
   k.mesh(socket,iron,[0,-L+.2325,0],arm)],j?'可调摆线':'对照摆线',j?
   '右摆的长度可以改变。每次都从偏离竖直方向 10 度的位置松开，比较一次往返用时。':
   '左摆长度固定在 25 厘米，作为对照。比较两边摆线和竖直方向的夹角，找出相同的起摆角。')
  const bob=name(k.mesh(ball,c,[0,-L,0],arm),'bob-'+j)
  studyPart(bob,j?'右摆球':'左摆球',j?
   '点击右摆球改变摆长。当右摆长 100 厘米时，左摆完成两次往返，它才完成一次。':
   '盯住左摆球，从一侧最高处出发，经过另一侧最高处再回到起点，才算一个周期。')
  if(j)k.bind(arm,0,next(l,25,100,25))
  studyPart(k.mesh(marker,k.basic(j?amber:aqua),[0,0,.185],bob),
   '摆球跟踪环','正面观察亮环的中心，它与摆球中心上下对齐。比较两个亮环先后经过最低点的时刻。')
  // The guide lies behind the swing. Its front projection uses the same
  // pivot and radius as the bob, even at the two release positions.
  const path=new T.TorusGeometry(L,.021,8,40,PI/9).rotateZ(-PI/2-PI/18)
  studyPart(k.mesh(path,c,[x,top,back]),'摆球运动圆弧','从正面看，摆球中心沿后方标出的圆弧来回运动。摆长越大，相同摆角对应的弧就越长。')
  k.label(cm+' cm · 约 '+round(period(cm))+' s',[0,0,0],j?amber:aqua,bob)
  k.tick(t=>arm.rotation.z=-(PI/18)*cos(tau*t*period(100)/period(cm)))
 }
 solidBuffers(k)
}


// Revolve a section in (radius, axial position), leaving the central
// bore empty. The same journals and ferrules are used on the two rigs.
const profiles=new WeakMap()
function turned(k,points,m,pos,parent,across=false){
 if(!profiles.has(k))profiles.set(k,new Map())
 const cache=profiles.get(k),key=points.join(',')
 if(!cache.has(key))cache.set(key,new T.LatheGeometry(points.map(v=>new T.Vector2(...v)),48))
 const geo=cache.get(key)
 const part=k.mesh(geo,m,pos,parent)
 if(across)part.rotation.z=-PI/2
 return part
}
function journal(k,bore,r,h,m,pos,parent,across=false){
 const a=h/2
 return turned(k,[[bore,-a],[r,-a],[r,a],[bore,a],[bore,-a]],m,pos,parent,across)
}

// Sweep the flanks and crest as a continuous single-start thread.
// With x=cos(a), z=sin(a), rotating by +b about Y sends a to a-b.
// The groove therefore moves UP by lead*b/(2π) at fixed azimuth.
function threadPair(k,shaft,bench,lead,top){
 const start=.09,turns=(top-start)/lead,stations=Math.ceil(turns*48)
 const profile=[[.185,-.052],[.241,-.025],[.241,.025],[.185,.052]]
 const vertices=[],triangles=[]
 for(let i=0;i<=stations;i++){
  const a=i*tau/48,y=start+lead*i/48
  for(const [r,dy] of profile)vertices.push(r*cos(a),y+dy,r*sin(a))
  if(i)for(let j=0;j<3;j++){
   const p=4*(i-1)+j
   triangles.push(p,p+1,p+4,p+4,p+1,p+5)
  }
 }
 const last=4*stations
 triangles.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3)
 function solid(points,faces){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  return geo
 }
 name(k.mesh(solid(vertices,triangles),brass,[0,0,0],shaft),'thread')

 // A cylindrical grid in the sliding nut wraps its helical relief
 // through the seam. Each end face runs from the relieved bore to
 // the flange, including fractional turns at the top and bottom.
 const pts=[],faces=[],around=48,rows=32
 for(let i=0;i<=around;i++){
  const a=tau*i/around
  const emit=(r,y)=>pts.push(r*cos(a),y,r*sin(a))
  emit(.433,-.158)
  for(let j=0;j<=rows;j++){
   const y=.316*(j/rows-.5),phase=(.396+y-start)/lead-i/around
   const gap=lead*Math.abs(phase-Math.round(phase))
   emit(.198+.056*clamp((.067-gap)/.031,0,1),y)
  }
  emit(.433,.158)
  if(i)for(let j=0;j<rows+2;j++){
   const p=(i-1)*(rows+3)+j,q=p+rows+3
   faces.push(p,q,p+1,p+1,q,q+1)
  }
 }
 const groove=name(k.mesh(solid(pts,faces),brass,[0,0,0],bench),'nut-groove')
 const hull=turned(k,[[.433,-.158],[.433,-.117],[.409,-.117],[.409,.117],[.433,.117],[.433,.158]],brass,[0,0,0],bench)
 studyPart([hull,groove],'中央螺母','内侧的螺旋槽与丝杆上的凸纹配合。螺母不能跟着转，丝杆每转一圈，螺母就带着滑台上升一个螺距。')
}

function screw(k,[p,n],s){
 k.grounded=true
 k.view([.317,-.252,.085,.0][s],[.198,.313,.094,.011][s],1.014)
 const bottom=-1.457,unit=.109,lead=p*unit,h=3.034
 const shaft=studyPart(name(k.group([0,bottom,0]),'shaft'),'丝杆与螺纹','丝杆原地转动。沿着这条单线螺纹走一圈，沿轴向前进一个导程，正好等于一个螺距。')
 // Drill the plate and the bushings independently. The gliding guide
 // rods have radius .087. Match the profile tessellation at each seat.
 function bored(outline,holes,h,y,parent){
  for(const [x,r] of holes){
   const hole=new T.Path()
   hole.absarc(x,0,r,0,tau,true)
   outline.holes.push(hole)
  }
  const geo=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false,curveSegments:24})
  geo.translate(0,0,-h/2);geo.rotateX(-PI/2)
  return k.mesh(geo,parent?jade:iron,[0,y,0],parent)
 }
 function plate(w,d,h,y,parent){
  const outline=new T.Shape(),a=w/2-.072,b=d/2-.072
  for(const [i,[x,z]] of [[a,b],[-a,b],[-a,-b],[a,-b]].entries())
   outline.absarc(x,z,.072,i*PI/2,(i+1)*PI/2)
  outline.closePath()
  return bored(outline,[[0,parent?.41:.255],[-1.236,.182],[1.236,.182]],h,y,parent)
 }
 function bushing(x,r,bore,h,m,parent){
  const points=[[bore,-h/2],[r,-h/2],[r,h/2-.012],[r-.012,h/2],[bore,h/2],[bore,-h/2]]
  return turned(k,points,m,[x,0,0],parent)
 }
 k.bind(shaft,0,next(p,2,4))
 studyPart([
  k.soft([3.861,.242,1.899],graphite,[0,bottom-.192,0]),
  k.soft([3.688,.071,1.71],iron,[0,bottom-.0355,0]),
  journal(k,.191,.287,.03,iron,[0,bottom+.015,0])
 ],'升降台底座','底座托住两侧的导杆。转动手柄时，比较滑台与底座之间的距离怎样变化。')
 for(const x of [-1.236,1.236]){
  const rail=studyPart(k.group([x,bottom,0]),'导杆与限位座','两根导杆穿过滑台两侧的滑套，限制滑台跟着丝杆转动。')
  k.rod([0,0,0],[0,h+.0425,0],.087,silver,rail)
  bushing(0,.189,.089,.162,iron,rail).position.y=.081
  bushing(0,.189,.089,.112,iron,rail).position.y=h-.1625
  journal(k,.089,.181,.149,iron,[0,h-.032,0],rail)
  k.cyl(.122,.128,.039,graphite,[0,h+.062,0],rail)
 }
 studyPart([plate(3.027,.643,.149,bottom+h-.032),
  journal(k,.192,.253,.149,brass,[0,bottom+h-.032,0]),
  journal(k,.192,.278,.018,iron,[0,bottom+h+.0515,0])
 ],'上横梁','中间的轴套为丝杆转动留出空间，左右两个孔固定导杆的上端。')
 const core=k.mesh(new T.CylinderGeometry(.185,.185,h+.072,48),graphite,[0,(h+.072)/2,0],shaft)
 name(core,'spindle-core')
 const handle=studyPart(name(k.group([0,bottom+h,0]),'handle'),'手柄','手柄与丝杆同步转动。点击手柄改变圈数，看看滑台一共升高了多少。')
 k.bind(handle,1,next(n,1,5))
 k.cyl(.192,.192,.136,graphite,[0,.14,0],handle)
 k.soft([1.62,.132,.173],jade,[.006,.274,0],handle)
 k.cyl(.054,.068,.096,iron,[.715,.388,0],handle)
 studyPart(signal(k,[.715,.515,0],amber,.079,handle),'转圈标记点','看手柄这一端的亮点。它绕轴走一周回到起点，才算丝杆转完一圈。')
 const bench=studyPart(name(k.group([0,bottom+.396,0]),'bench'),'升降滑台','中央螺母把旋转变成升降。右端的指针与滑台一起移动，每走一格恰好升高一个螺距。')
 plate(2.932,.913,.234,0,bench)
 threadPair(k,shaft,bench,lead,h-.184)
 const flag=new T.Shape([[1.466,-.064],[1.466,.064],[1.57,0]].map(v=>new T.Vector2(...v)))
 const pointer=new T.ExtrudeGeometry(flag,{depth:.08,bevelEnabled:false})
 pointer.translate(0,0,-.04)
 name(k.mesh(pointer,red,[0,0,0],bench),'lift-pointer')
 for(const x of [-1.236,1.236])studyPart(bushing(x,.181,.098,.401,graphite,bench),
  '导向滑套','左右两个滑套分别套在直导杆上。滑台升高时，它们沿着导杆直直地向上滑。')
 studyPart([k.soft([.222,.624+n*lead,.097],graphite,[1.697,bottom+(.624+n*lead)/2,-.069],undefined,.026),
  ...range(n+1).map(i=>k.box([.161,.027,.054],brass,[1.673,bottom+.396+i*lead,.0065]))],
  '升高刻度','最下面一条标出滑台的起点。丝杆每转一圈，滑台就升高一格。数格子时别把起点也算进去。')
 k.label(p+' mm / 圈',[0,1.307,0],amber)
 k.label('升高 '+p*n+' mm',[1.122,0,.379],aqua,bench)
 k.tick(t=>{
  shaft.rotation.y=handle.rotation.y=t*tau*n
  bench.position.y=bottom+.396+t*lead*n
 })
}

// The wound rope rotates with the drum. Its last turn eases into the
// fixed pickup plane, leaving one extra quarter turn for the moving arc.
// Only the 16 short segments between drum and tangent change each frame.
function winding(k,drum,R,H,x,radius){
 const circle=range(8).map(j=>{
  const u=tau*j/8,s=sin(u)
  return {c:cos(u),s,r:R+radius*s}
 })
 function tube(count,parent){
  const geo=new T.BufferGeometry(),idx=new Uint16Array(count*8*6)
  const pos=new T.BufferAttribute(new Float32Array((count+1)*8*3),3)
  const normal=new T.BufferAttribute(new Float32Array(pos.array.length),3)
  if(!parent){
   pos.setUsage(T.DynamicDrawUsage)
   normal.setUsage(T.DynamicDrawUsage)
  }
  let offset=0
  for(let i=0;i<count;i++)for(let j=0;j<8;j++){
   const a=8*i+j,b=8*i+(j+1)%8
   idx[offset++]=a;idx[offset++]=a+8;idx[offset++]=b
   idx[offset++]=b;idx[offset++]=a+8;idx[offset++]=b+8
  }
  geo.setIndex(new T.BufferAttribute(idx,1))
  geo.setAttribute('position',pos);geo.setAttribute('normal',normal)
  const mesh=k.mesh(geo,brass,[0,parent?0:H,0],parent)
  let previous
  const update=angle=>{
   if(angle===previous)return
   previous=angle
   for(let i=0;i<=count;i++){
    const t=i/48,a=angle*i/count
    const offset=parent?(t<.05?.9*t*t:t<.75?.09*(t-.025):.06525+.06*(t-.75)):0
    const sy=sin(a),cz=cos(a)
    for(let j=0;j<8;j++){
     const {c,s,r}=circle[j]
     pos.setXYZ(i*8+j,x-offset+radius*c,r*sy,r*cz)
     normal.setXYZ(i*8+j,c,s*sy,s*cz)
    }
   }
   pos.needsUpdate=normal.needsUpdate=true
   geo.setDrawRange(0,angle?idx.length:0)
   geo.computeBoundingSphere();geo.computeBoundingBox()
  }
  update(parent?17*tau:0)
  return {mesh,update}
 }
 const coil=tube(17*48,drum),arc=tube(16)
 const tail=coil.mesh.geometry.attributes.position.getX(17*48*8)
 studyPart(k.box([.804+tail,.064,2*radius+.01],graphite,[(tail-.804)/2,.032,R+.005],drum),
  '卷筒挡边','挡边限制绳圈向两侧滑动，内侧的压块把绳头固定在卷筒上。')
 studyPart([name(coil.mesh,'wound-rope'),name(arc.mesh,'pickup-arc')],
  '已绕绳圈','沿着绳子看，垂下的绳段贴着卷筒绕成一层。转过四分之一圈，卷筒就多收进四分之一圈的绳。')
 return arc.update
}

function winch(k,[r,w],s){
 k.grounded=true
 k.view([-.733,-.62,-.83,-.553][s],[.149,.041,.117,.129][s],.95)
 const R=.309,L=R*r/10,H=.249,x0=.315,cord=.0275
 const support=[k.soft([5.128,.186,2.279],graphite,[0,-1.764,0])]
 const upright=new T.Shape(),hole=new T.Path()
 upright.moveTo(-.2145,-1.751);upright.lineTo(.2145,-1.751)
 upright.lineTo(.2145,0);upright.absarc(0,0,.2145,0,PI);upright.closePath()
 hole.absarc(0,0,.155,0,tau,true);upright.holes.push(hole)
 const post=new T.ExtrudeGeometry(upright,{depth:.236,bevelEnabled:false,curveSegments:24})
 post.translate(0,0,-.118);post.rotateY(-PI/2)
 for(const x of [-1.194,1.193]){
  support.push(k.mesh(post,jade,[x,H,0]),k.soft([.672,.169,1.23],iron,[x,-1.5865,0]))
  for(const z of [-.424,.424])support.push(k.cyl(.061,.074,.037,graphite,[x,-1.4835,z]))
  const bearing=turned(k,[[.109,-.173],[.209,-.173],[.226,-.156],[.226,-.118],[.152,-.118],
   [.152,.118],[.226,.118],[.226,.156],[.209,.173],[.109,.173],[.109,-.173]],iron,[x,H,0],undefined,true)
  studyPart(bearing,
   '轴承座','两边的轴承座托住同一根转轴。转轴可以转动，轴心的高度保持不变。')
 }
 studyPart(support,'绞盘支架','两根立柱固定在底座上。以立柱为参照，看水桶升起时和卷筒之间的距离怎样变。')
 fixedCopies(k.root)
 const drum=name(k.group([0,H,0]),'drum')
 const crankX=-1.645,half=.087,leftEnd=crankX-half,rightEnd=1.47
 const axle=k.mesh(new T.CylinderGeometry(.101,.101,rightEnd-leftEnd,48),graphite,[(leftEnd+rightEnd)/2,0,0],drum)
 axle.rotation.z=-PI/2
 studyPart(axle,
  '绞盘转轴','转轴把摇臂和卷筒连在一起。摇臂转过四分之一圈，卷筒也跟着转过四分之一圈。')
 studyPart(journal(k,.101,R-cord,1.608,iron,[0,0,0],drum,true),
  '卷筒','卷筒转动时把绳子收上来。从轴心量到绳子中心，这段作用半径是 10 厘米。')
 for(const x of [-.86,.86])studyPart(turned(k,[[.101,-.056],[.379,-.056],[.399,-.036],
  [.399,.036],[.379,.056],[.101,.056],[.101,-.056]],brass,[x,0,0],drum,true),
  '卷筒挡边','两端的挡边拦住绳圈，内侧的压块固定绳头。计算收绳长度要用绳圈的半径。')
 fixedCopies(drum)
 const takeUp=winding(k,drum,R,H,x0,cord)
 const handle=name(k.group([crankX,0,0],drum),'crank')
 k.bind(handle,0,next(r,20,50,10))
 // The two shafts pass through bored bosses. Match each concave end of
 // the web to 12 facets of the boss, keeping its original 0.212 width.
 const outer=.106/Math.sin(PI/4)
 function boss(z,bore){
  const section=[[bore,-half],[outer-.014,-half],[outer,-.073],[outer,.073],
   [outer-.014,half],[bore,half],[bore,-half]]
  return new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),48).rotateZ(-PI/2).translate(0,0,z)
 }
 const arc=range(13).map(j=>new T.Vector2(outer*cos((j-6)*tau/48),outer*sin((j-6)*tau/48)))
 const web=new T.Shape([...arc,...arc.map(p=>new T.Vector2(L-p.x,-p.y))])
 const beam=new T.ExtrudeGeometry(web,{depth:.142,bevelEnabled:false}).translate(0,0,-.071).rotateY(-PI/2)
 const casting=mergeGeometries([mergeVertices(beam),boss(0,.101),boss(L,.085)])
 const head=new T.CylinderGeometry(1,1,1,6).rotateZ(-PI/2)
 function retainer(x,z,r,width){
  const nut=k.mesh(head,iron,[x,0,z],handle)
  nut.scale.set(width,r,r)
  return nut
 }
 studyPart([k.mesh(casting,brass,[0,0,0],handle),retainer(-.11,0,.126,.046)],
  '摇臂','摇臂长度从转轴中心量到握柄中心。提起同样重的水桶，摇臂越长，手上越省力。')
 // The outboard head overlaps the grip bore but leaves 0.018 axial play.
 const pin=k.mesh(new T.CylinderGeometry(.085,.085,.626,48),graphite,[-.226,0,L],handle)
 pin.rotation.z=-PI/2
 studyPart([
  pin,
  turned(k,[[.087,-.217],[.114,-.217],[.129,-.202],[.129,.202],[.114,.217],
   [.087,.217],[.087,-.217]],turquoise,[-.304,0,L],handle,true),
  retainer(-.5655,L,.11,.053)
 ],'握柄','点击握柄改变摇臂长度。转过同样的角度时，握柄离转轴越远，手走过的弧线就越长。')
 studyPart(k.arrow([-.387,.145,L],[-.387,.61,L],turquoise,.058,handle),
  '手的用力方向','箭头指向握柄此刻运动的方向，始终和摇臂垂直。这里按沿圆周切线用力来计算。')
 const rope=name(k.mesh(new T.CylinderGeometry(cord,cord,1,8),copper,[x0,0,R]),'rope')
 studyPart(rope,'悬桶绳段','卷筒收进多长的绳子，下面这段绳子就缩短多少，水桶也跟着升高同样的距离。')
 const bucket=name(k.group([x0,-.596,R]),'bucket')
 studyPart(bucket,'水桶与桶箍','点击桶身改变总重。摇臂和卷筒半径不变时，水桶总重变成两倍，手上也要用两倍的力。')
 k.bind(bucket,1,next(w,60,180,60))
 const bail=[ring(k,.036,.011,iron,[0,-.047,0],bucket)]
 for(const sign of [-1,1]){
  const x=sign*.473
  const bend=new T.QuadraticBezierCurve3(new T.Vector3(sign*.423,-.201,0),
   new T.Vector3(x,-.221,0),new T.Vector3(x,-.275,0))
  bail.push(k.rod([sign*.04,-.047,0],bend.v0,.022,iron,bucket),
   k.mesh(new T.TubeGeometry(bend,6,.022,12),iron,[0,0,0],bucket),
   k.rod(bend.v2,[x,-.37,0],.022,iron,bucket),
   k.rod([sign*.412,-.37,0],[sign*.497,-.37,0],.037,iron,bucket))
 }
 studyPart(bail,'水桶提梁','提梁通过吊环挂在绳子下端，两侧扣住桶壁。跟踪吊环，就能看出水桶上升了多少。')
 turned(k,[[0,-.868],[.318,-.868],[.333,-.853],[.427,-.318],[.426,-.289],
  [.398,-.289],[.396,-.318],[.305,-.831],[0,-.831]],brass,[0,0,0],bucket)
 k.ring(.411,.016,brass,[0,-.273,0],bucket)
 const water=k.mesh(new T.CylinderGeometry(.396-.091*.025/.513,.305,.488,48),turquoise,[0,-.587,0],bucket)
 studyPart(water,
  '桶内水面','水面标出桶里装着的水。题中的水桶总重已经包括水和桶，计算时只用加在一起的总重。')
 for(const y of [-.44,-.776]){
  const radius=h=>.333+.094*(h+.853)/.535
  const a=radius(y-.022),b=radius(y+.022)
  turned(k,[[a,-.022],[a+.02,-.022],[b+.02,.022],[b,.022],[a,-.022]],graphite,[0,y,0],bucket)
 }
 fixedCopies(bucket)
 solidBuffers(k)
 k.label(r+' cm · '+effort(r/10,w)+' N',[-.376,0,L],aqua,handle)
 k.label('桶重 '+w+' N',[0,-.556,0],amber,bucket)
 k.label('卷筒半径 10 cm',[.842,H+.309,0],silver)
 k.tick(t=>{
  const angle=t*PI/2
  drum.rotation.x=-angle
  takeUp(angle)
  bucket.position.y=-.596+angle*R
  rope.scale.y=H-bucket.position.y
  rope.position.y=(H+bucket.position.y)/2
 })
}

function braking(k,[v,f],s){
 k.grounded=true
 k.frameTimes=[0,1]
 k.view([.327,-.262,.14,.019][s],[.38,.261,.417,.206][s],1.057)
 k.grounded=true
 const d=stopDistance(v,f),origin=-2.703,unit=1.344,end=origin+d*unit
 const track=name(k.group(),'track')
 k.bind(track,1,next(f,2,5))
 studyPart(k.soft([6.937,.271,2.217],graphite,[0,-.731,0],track,.045),
  '水平轨道底座','底座使轨道保持水平。滑块的重力与轨道对它的支持力沿竖直方向相互平衡。')
 studyPart(k.soft([6.736,.103,1.869],k.mat('#8e725d',1,.049,.778),[0,-.544,0],track),
  '粗糙接触面','点击轨道改变滑动摩擦力。保持初速度不变，比较滑块停下时离起点有多远。')
 const ticks=[],marks=[]
 for(const i of range(41)){
  const x=origin+i*unit/10
  marks.push([.021,.021,i%10?.128:.289,x,-.482,.726])
  if(i%10===0){
   const digit=number(k,i/10,[x,-.731,1.1085],.153,ivory,track)
   Object.assign(digit.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
   ticks.push(digit)
  }
 }
 const strip=graduations(k,marks,track)
 strip.material=k.mat(ivory)
 ticks.push(strip)
 studyPart(ticks,'路程刻度尺','相邻两条长刻度线相距 1 米，分成十小格。遇到停在两条刻度之间的情况，可以先估读。')
 // Paint is flush with the contact face. Only the depth bias separates
 // the lines in the renderer, so the sliding shoes never hit a ridge.
 const paint=k.mat(amber),stripe=new T.PlaneGeometry(.044,1.407).rotateX(-PI/2)
 paint.userData.detached={side:T.DoubleSide}
 Object.assign(paint,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 studyPart(k.mesh(stripe,paint,[origin,-.4925,-.15],track),
  '松手起点线','刚松手时，滑块中心对着零刻度。量停距要从这条线开始，跟踪滑块上的同一个位置。')
 studyPart(k.mesh(stripe,paint,[end,-.4925,-.15],track),
  '停止位置线','这条线标出滑块停下时中心所在的位置。它与起点线之间的距离就是停距。')
 const block=name(k.group([origin,0,0]),'block')
 studyPart(block,'运动滑块','滑块质量固定为 1 千克。点击滑块改变初速度，保持摩擦力不变，试试初速度加倍时停距怎样变。')
 k.bind(block,0,next(v,2,4))
 const body=k.soft([.817,.694,.826],jade,[0,-.136,0],block)
 // Read the straight section of the body's rounded sides. The strap
 // uses those exact facets inside and offsets their normals outside.
 const {position,normal}=body.geometry.attributes,section=new Map()
 for(let i=0;i<position.count;i++){
  if(Math.abs(normal.getX(i))>1e-6)continue
  const x=-position.getZ(i),y=position.getY(i)
  const outer=new T.Vector2(x-.017*normal.getZ(i),y+(y>0?.014:.0095)*normal.getY(i))
  section.set(x+','+y,[new T.Vector2(x,y),outer])
 }
 const profile=[...section.values()].sort(([a],[b])=>a.angle()-b.angle())
 const loop=new T.Shape(profile.map(pair=>pair[1]))
 loop.holes.push(new T.Path(profile.map(pair=>pair[0]).reverse()))
 const shoe=new T.ExtrudeGeometry(loop,{bevelEnabled:false,depth:.097}).translate(0,0,-.0485).rotateY(PI/2)
 for(const sign of [-1,1])k.mesh(shoe,graphite,[sign*.215,body.position.y,0],block)
 studyPart(k.soft([.279,.056,.449],turquoise,[0,.239,0],block),
  '滑块中心标记','从上面看，标记中心正对滑块的中点。用它对准起点线和停止位置线，避免把滑块自身的长度算进去。')
 const arrow=name(k.arrow([0,.894,0],[1,.894,0],turquoise,.074,block),'speed')
 studyPart(arrow,'速度箭头','箭头朝右并逐渐变短，表示滑块仍向右运动，速度越来越小。速度降到零时滑块停下。')
 const resist=name(k.arrow([0,.437,0],[-.616-.124*f,.437,0],brass,.062,block),'friction')
 studyPart(resist,'滑动摩擦力','滑块向右滑动时，摩擦力向左，大小保持不变。滑块停下后不再滑动，这个箭头随之消失。')
 const label=k.label('速度 '+v+' m/s',[0,.904,0],aqua,block)
 k.label('滑动摩擦力 '+f+' N',[-.589,.45,0],amber,resist)
 k.label('停距 '+(equal(d)==='≈'?'约 ':'')+round(d)+' m',[end,-.496,.884],ivory)
 k.tick(t=>{
  // Time is normalized by m·v/F; motion stops without reversing.
  block.position.x=origin+unit*d*(2*t-t*t)
  arrow.visible=resist.visible=t<1
  arrow.scale.x=.352*v*(1-t)
  // Preserve the arrowhead's aspect ratio as the speed tends to zero.
  const width=Math.min(1,arrow.scale.x/.7)
  for(const part of arrow.children)part.scale.set(width,1,width)
  label.text=t===1?'已停下':'速度 '+round(v*(1-t))+' m/s'
 })
}
export const atelierModels={thermometer,displacement,weathercock,circuit,watershed,echo,pinhole,eclipse,pendulum,screw,winch,braking}

