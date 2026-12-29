import * as T from 'three'
import {batchRigidParts} from './batches.js'
import {studyPart} from './study-part.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const parts={
 '表壳与表链':'表耳和活动链节把表壳固定在腕上。翻到背面，透过底盖和主夹板的镂空，比较持续转动的走时轮和来回摆动的摆轮。',
 '上链表冠':'转动表冠可经上链机构给发条储能。这里省略了柄轴内端的离合和换挡机构。',
 '表盘与刻度':'外圈每小格对应分针走过的一分钟。合上表壳后能看到完整珐琅盘，透视时保留刻度圈。',
 '分针与分轮':'长针装在中心分轮的管轴上。这个小齿轮是本课两级减速的输入轮。',
 '中央秒针':'红色细针一圈计 60 秒。秒针与时分针同心，转速独立于本课可调的两级指针传动。',
 '跨轮':'右下方的大轮与中心分轮外啮合。齿数越多，同样的分轮转角带它走过的角度就越小。',
 '跨轮齿轴':'与跨轮固连的小齿轮，两者转角总相同。小齿轮再带动中心时轮。',
 '时轮与时针':'短针与时轮连接。时轮和分轮同轴却可相对转动，标准十二小时表的时针每小时转过 30°。',
 '悬臂夹板':'一端固定在主夹板上，另一端承托轮轴的上支点。定位销确定位置，螺钉帮助保持夹紧。',
 '宝石轴承':'红色宝石位于轴端附近。精细加工的硬质轴承配合适当润滑可降低摩擦和磨损。',
 '发条盒':'盒内卷绕的发条储存弹性势能，经走时轮系传递能量。这里打开顶盖以便观察发条。',
 '走时轮系':'把发条盒的动力传向擒纵机构。画面仅示意部分轮件，不用于计算打点频率。',
 '擒纵机构':'擒纵叉交替锁住和释放擒纵轮，并把能量间歇传给摆轮。图中分步转动为原理示意。',
 '摆轮与游丝':'摆轮来回摆动，游丝提供回复力矩。两者构成调速振子，摆动频率与指针转速不能直接画等号。'
}
const P=Math.PI,Tau=2*P
// Heights of the two motion-work meshes, between the upper jewel settings
// and the dial. The pipe lengths below terminate at the respective hand seats.
const minuteZ=.193,hourZ=.251,gearHeight=.034
const polar=(r,q,z=0)=>[r*Math.cos(q),r*Math.sin(q),z]
const shift=(r,q,z)=>new T.Vector3(...polar(r,q,z))
const rot=(o,r)=>{o.rotation.z=r;return o}
const up=[0,0,1],down=[0,0,-1]
function piece(o,part,assemblyNote,outward=up){
 Object.assign(o.userData,{part,assemblyNote,outward:[...outward]})
 return o
}

// Geometry is normalized to the centre distance. Each meshing pair has its own module.
export function watchDrive(a,b,seconds=0){
 const distance=.72,phi=-.42
 // Elapsed simulated seconds from 10:10:00. All three tips point along
 // local +Y, so clockwise as seen from the crystal is negative Z rotation.
 const turns=seconds/3600
 const theta1=-Tau*(1/6+turns),theta4=Tau*(11/72-turns*a/(3*b))
 const secondAngle=-Tau*seconds/60
 const theta2=phi+P-P/b+a/b*(phi-theta1),theta3=phi+P-P/12+3*(phi-theta4)
 return {distance,phi,secondAngle,angles:[theta1,theta2,theta3,theta4],radii:[distance*a/(a+b),distance*b/(a+b),distance/4,3*distance/4]}
}
export function buildWatch(k,[a=12,b=48]=[12,48],step=0,preview=false){
 const root=k.group(),drive=watchDrive(a,b),{distance,phi,radii}=drive
 const alloy=(c,m=.68,r=.235)=>k.mat(c,1,m,r)
 const steel=alloy('#c6d7e8',.77,.235),chrome=alloy('#f4faff',.8,.16),dark=alloy('#152440',.55,.27)
 const gun=alloy('#405977',.7,.34),slate=alloy('#718ca6',.7,.37),gold=alloy('#ffc34e',.58,.225)
 const copper=alloy('#f28443',.63,.26),rose=alloy('#ffb080',.69,.22),light=alloy('#ffdfa0',.72,.175)
 const cobalt=alloy('#1559be',.48,.23),teal=alloy('#039794',.48,.24),navy=alloy('#073c65',.45,.26)
 const jewel=alloy('#dc0240',.25,.15),lume=alloy('#d0fff7',.15,.19),aqua=alloy('#20e4d5',.27,.21)
 const blue=alloy('#0b628e',.46,.31),enamel=alloy('#083157',.35,.22)
 jewel.emissive.setHex(0x580116);lume.emissive.setHex(0x214039);aqua.emissive.setHex(0x034b48)
 const part=(name,pos,parent=root)=>{
  const g=k.group(pos,parent)
  g.name=g.userData.concept=name
  return g
 }
 // Directional satin finish in part-local coordinates. Sharing materials keeps the draw state small.
 const polished=new Map(),turned=new Map()
 function brushed(geo,m,axis=1){
  if(!polished.has(m)){
   const copy=m.clone();copy.vertexColors=true;polished.set(m,copy)
  }
  if(geo.attributes.color)return polished.get(m)
  const p=geo.attributes.position,tint=new Float32Array(3*p.count)
  for(let i=0;i<p.count;i++){
   const q=Math.atan2(axis===2?-p.getZ(i):p.getY(i),p.getX(i))
   const sheen=.61+.265*Math.cos(2*q-1.34)+.101*Math.cos(6*q-1.19)+.103*Math.sin(4*q+.21)
   const band=.55*Math.pow(Math.cos(q+.317),22)+.265*Math.pow(Math.sin(q-.12),27)
   const intensity=Math.max(.29,sheen+band)
   tint[i*3]=tint[i*3+1]=tint[i*3+2]=intensity
  }
  geo.setAttribute('color',new T.BufferAttribute(tint,3))
  return polished.get(m)
 }
 const lathe=(g,profile,m,n=96)=>{
  const key=[n,...profile].join()
  if(!turned.has(key)){
   const points=profile.concat([profile[0]]).map(([r,z])=>new T.Vector2(r,z))
   turned.set(key,new T.LatheGeometry(points,n))
  }
  const geo=turned.get(key)
  const o=k.mesh(geo,brushed(geo,m,2),undefined,g)
  o.rotation.x=P/2
  return o
 }
 const rim=(g,r,R,z,h,m,e=0,n=80)=>{
  if(R<.122)n=Math.min(n,28)
  const l=z-h/2,u=z+h/2,t=Math.min(h/2-.00001,(R-r)/2-.00001,e)
  return lathe(g,t>0?[[r,l+t],[r+t,l],[R-t,l],[R,l+t],[R,u-t],[R-t,u],[r+t,u],[r,u-t]]:[[r,l],[R,l],[R,u],[r,u]],m,n)
 }
 const blanks=new Map()
 const disc=(g,r,z,h,m,n=64)=>{
  const key=[r,h,n].join()
  if(!blanks.has(key))blanks.set(key,new T.CylinderGeometry(r,r,h,n))
  const o=k.mesh(blanks.get(key),m,[0,0,z],g)
  o.rotation.x=P/2
  return o
 }
 const braceletPin=(g,r,h,m,y=0,z=0)=>{
  const pin=disc(g,r,z,h,m,28)
  pin.position.y=y
  pin.rotation.x=0
 }
 const repeat=(g,geometry,m,locations)=>{
  const o=new T.InstancedMesh(geometry,m,locations.length),dummy=new T.Object3D()
  locations.forEach(([x,y,z,angle=0,rx=0],i)=>{
   dummy.position.set(x,y,z)
   dummy.rotation.set(rx,0,angle,'ZXY')
   dummy.updateMatrix()
   o.setMatrixAt(i,dummy.matrix)
  })
  g.add(o)
  return o
 }
 function marks(g,n,r,z,size,m,skip=()=>false,offset=0,bevel=0){
  const geo=bevel?new RoundedBoxGeometry(...size,1,bevel):new T.BoxGeometry(...size),locs=[]
  for(let j=0;j<n;j++)if(!skip(j)){
   const q=offset+Tau*j/n
   locs.push([...polar(r,q,z),q])
  }
  return repeat(g,geo,m,locs)
 }
 const stampings=new Map()
 function relief(g,points,z,h,m,bevel=.006,holes=[],stamp){
  if(stamp&&stampings.has(stamp))return k.mesh(stampings.get(stamp),m,[0,0,z-h/2],g)
  const shape=points instanceof T.Shape?points:new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  shape.holes.push(...holes)
  const geo=new T.ExtrudeGeometry(shape,{depth:h,steps:1,bevelEnabled:bevel>0,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel,curveSegments:points instanceof T.Shape?24:5})
  if(stamp)stampings.set(stamp,geo)
  return k.mesh(geo,m,[0,0,z-h/2],g)
 }
 function wire(g,pts,r,m){
  const line=new T.CatmullRomCurve3(pts)
  return k.mesh(new T.TubeGeometry(line,Math.max(12,pts.length),r,7),m,undefined,g)
 }
 function coil(g,r1,r2,z,turns,m,thickness,phase=0){
  const count=Math.ceil(turns*44)
  return wire(g,Array.from({length:count+1},(_,i)=>shift(r1+(r2-r1)*i/count,phase+Tau*turns*i/count,z)),thickness,m)
 }
 // The model tooth flanks are schematic. Motion follows exact external pitch-circle rolling.
 function gear(g,n,r,h,m,spokes=0,star=false,bore=0){
  const points=[],windows=[],d=2*r/n,delta=Tau/n
  // The extrusion bevel expands the flanks at mid-height. Leave backlash
  // even for the ten-tooth pinion, without changing the pitch circles.
  const outline=star?[[-.5,-1.2],[.13,-.4],[.34,1],[.45,1]]:[[-.5,-1.23],[-.32,-1.23],[-.12,.9],[.12,.9],[.32,-1.23]]
  for(let i=0;i<n;i++)for(const [u,v] of outline)points.push(polar(r+v*d,(i+u)*delta))
  if(spokes>0){
   const outer=r-1.23*d-r*.11,inner=.266*r
   for(let j=0;j<spokes;j++){
    const start=Tau*j/spokes,stop=Tau*(j+1)/spokes,window=new T.Path()
    window.absarc(0,0,outer,start+.063,stop-.063,false)
    window.absarc(0,0,inner,stop-.18,start+.18,true)
    window.closePath();windows.push(window)
   }
  }
  const bevel=d*(star ? .071 : .035),top=h/2+bevel
  if(bore){
   // The bevel grows into the hole at mid-height. Compensate for both it
   // and the chord, so the inscribed circle still clears the axle.
   const clear=(bore+bevel)/Math.cos(P/36)
   const center=new T.Path(Array.from({length:36},(_,i)=>new T.Vector2(...polar(clear,Tau*i/36))))
   center.closePath()
   windows.push(center)
  }
  const o=relief(g,points,0,h,m,bevel,windows)
  o.material=brushed(o.geometry,m)
  Object.assign(o.userData,{teeth:n,pitchRadius:r})
  if(spokes){
   rim(g,r-1.23*d-.078*r,r-1.23*d-.056*r,top+.0025,.005,light)
   rim(g,.174*r,.225*r,top+.005,.01,light,.002,44)
  }
  return top
 }
 // Clamping screws and plain locating pins are independent parts. Threads are visual aids only.
 const screwStock=new Map()
 function fastener(parent,pos,name,r,length,angle=0,dir=1){
  const f=piece(k.group(pos,parent),name,'一字槽头部压住被连接件，螺杆与下方的内螺纹配合。螺纹轮廓和螺距为示意。',[0,0,dir])
  f.rotation.set(dir<0?P:0,0,angle,'ZXY')
  const size=[r,length].join()
  if(screwStock.has(size)){
   // Reuse the head and helical thread buffers, retaining separate pickable screws.
   for(const mesh of screwStock.get(size))f.add(mesh.clone(false))
   return f
  }
  const slot=new T.Shape()
  slot.absarc(0,0,r,0,Tau)
  slot.closePath()
  const cut=new T.Path(),w=.84*r,h=.118*r
  cut.moveTo(-w,-h);cut.lineTo(w,-h);cut.lineTo(w,h);cut.lineTo(-w,h);cut.closePath()
  relief(f,slot,r*.295,r*.29,cobalt,r*.05,[cut])
  disc(f,r*.987,r*.15,r*.26,navy,24)
  disc(f,r*.392,-length*.5,length,steel,24)
  const helix=Array.from({length:103},(_,i)=>shift(.408*r,7*Tau*i/102,-length*(.21+.75*i/102)))
  wire(f,helix,.059*r,chrome)
  screwStock.set(size,f.children)
  return f
 }
 const back=part('表壳与表链',[0,0,-.285]),body=part('表壳与表链')
 const train=part('走时轮系'),bridge=part('悬臂夹板'),face=part('表盘与刻度'),dial=part('表盘与刻度')
 const movement=part('走时轮系'),hands=part('分针与分轮')
 // Recessed movement bed and coin-edged case. The lower cover is a separate exploded layer.
 // A rabbet, radial gasket and external retaining lip enclose the glass.
 // The taller inner register fits inside the middle case and bears on the plate.
 lathe(back,[[1.118,-.0785],[1.27,-.0785],[1.27,.023],[1.62,.023],
  [1.611,.043],[1.132,.043],[1.107,.018],[1.107,-.027],[1.08,-.036],
  [1.08,-.0495],[1.118,-.0495]],gun,112).name='后盖内肩'
 lathe(back,[[1.27,-.111],[1.643,-.111],[1.676,-.078],[1.676,.004],
  [1.657,.023],[1.27,.023]],steel,112)
 rim(back,1.17,1.27,-.10975,.0205,rose,.006)
 rim(back,1.12,1.15,-.10775,.0165,chrome)
 rim(back,1.22,1.358,.062,.038,rose,.006,112).name='主夹板承台'
 rim(back,1.064,1.27,-.089,.021,gold,.005,112).name='背窗压圈'
 rim(back,1.491,1.504,-.119,.016,navy,.002,112)
 marks(back,84,1.567,-.117,[.071,.032,.012],light,j=>j%14===0)
 marks(back,6,1.567,-.1215,[.094,.113,.021],gun,()=>false,0,.007)
 marks(back,6,1.345,-.118,[.108,.113,.014],gun,()=>false,P/6,.005)
 // Six slotted retaining heads at the outer seats of the display back.
 const seats=Array.from({length:6},(_,j)=>(j+.5)*P/3)
 repeat(back,new T.CylinderGeometry(.054,.054,.009,24),chrome,seats.map(q=>[...polar(1.345,q,-.1295),q,P/2]))
 repeat(back,new T.CylinderGeometry(.041,.041,.005,24),slate,seats.map(q=>[...polar(1.345,q,-.1365),q,P/2]))
 repeat(back,new T.BoxGeometry(.067,.009,.002),dark,seats.map(q=>[...polar(1.345,q,-.14),q+.49]))
 rim(back,1.092,1.118,-.064,.029,dark,.002,112).name='背窗垫圈'
 const glass=k.mat('#91d8ff',.112,.24,.12)
 disc(back,1.09,-.064,.029,glass,112).name='透底表镜'
 piece(back,'后盖','覆盖机芯背面的透明窗嵌在金属边框内。定位边对准中壳后，透过背窗可以比较摆轮与走时轮系的运动。',down)
 const plate=piece(k.group([0,0,-.178],train),'主夹板','承托机芯，提供轴孔、夹板定位面及螺钉固定位置。',down)
 const opening=new T.Shape()
 opening.absarc(0,0,1.29,0,Tau)
 const cutouts=[[-.69,.403,.349],[-.61,-.528,.375],[.096,.793,.267],[.665,.668,.217],[.024,-.872,.149]]
 relief(plate,opening,0,.052,navy,0,cutouts.map(([x,y,r])=>hole(x,y,r)))
 for(const [x,y,r] of cutouts){
  const support=k.group([x,y,0],plate)
  rim(support,r,r+.026,-.031,.014,rose,.003,60)
  for(let j=0;j<3;j++){
   const q=j*Tau/3+.19
   rot(k.soft([r,.044,.045],steel,polar(r*.5,q,-.007),support,.01),q)
  }
  disc(support,.068,-.018,.069,steel,32)
  disc(support,.048,-.056,.022,gold,32)
  disc(support,.027,-.069,.011,jewel,24)
 }
 marks(plate,100,1.18,.028,[.095,.016,.013],slate)
 for(const [x,y] of [[0,0],polar(distance,phi)]){
  const mount=k.group([x,y,0],plate)
  rim(mount,.046,.086,.041,.03,rose,.004,36)
  rim(mount,.046,.065,.195,.278,gun,.003,36)
  rim(mount,.046,.073,.338,.008,light,.002,36)
 }
 const shell=piece(k.group(undefined,body),'中壳','承托表圈、底盖、表耳与表冠。',down)
 // Allow for the full swept radius of the 60-tooth wheel paired with 10 teeth.
 const bore=1.37
 lathe(shell,[[bore,-.175],[1.437,-.242],[1.625,-.242],[1.68,-.187],
  [1.68,.123],[1.663,.14],[bore,.14]],steel,144).name='中壳止口'
 rim(shell,1.68,1.725,-.04,.158,gun,.011,124)
 rim(shell,1.68,1.744,-.152,.061,rose,.016,144)
 rim(shell,1.68,1.735,.092,.06,chrome,.013,144)
 marks(shell,124,1.737,-.04,[.024,.041,.124],slate)
 rim(shell,bore,1.55,.153,.026,dark,.006,144)
 rim(shell,bore,1.5,.1805,.029,rose,.006,144)
 // A centre knuckle turns between the two cheeks of the following link.
 // The curved section's pin is the midpoint of a chord, below the tangent.
 function knuckle(curved){
  const x=curved?.63*Math.sin(P/10):.198,z=curved?.63*(Math.cos(P/10)-1):0
  const outline=new T.Shape()
  outline.moveTo(.11,-.095)
  outline.absarc(x,z,.076,-P/2,P/2,false)
  outline.lineTo(.11,.076)
  outline.closePath()
  outline.holes.push(hole(x,z,.056))
  return new T.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false,curveSegments:10})
   .translate(0,0,-.5).rotateX(P/2)
 }
 const arcEar=knuckle(true),flatEar=knuckle(false)
 function hinge(parent,geo,offset,backward=false){
  const ear=k.mesh(geo,steel,[0,offset,0],parent)
  ear.name=offset?'外链耳':'中链耳'
  ear.scale.y=offset?.257:.352
  if(backward)ear.rotation.z=P
 }
 // Share the bevelled stock across both halves of the bracelet.
 const stock=new Map()
 function insert(parent,m,size,position,r){
  const key=[...size,r].join()
  if(!stock.has(key))stock.set(key,new RoundedBoxGeometry(...size,1,r))
  return k.mesh(stock.get(key),m,position,parent)
 }
 const widthOf=i=>i===0?.71:i===1?1.12:i<4?1.06:1
 for(const side of [-1,1]){
  // Each half crosses a half-circle and then follows a tangent to
  // the clasp. The pin axes are transverse to the bracelet, even at the bend.
  const links=rot(k.group(undefined,body),side*P/2)
  function centre(i){
   const q=Math.min(10,i)*P/10
   return [1.89+1.26*Math.sin(q)-Math.max(0,i-10)*.396,0,-.1-1.26*(1-Math.cos(q))]
  }
  for(let j=0;j<14;j++){
   const location=centre(j),next=centre(j+1)
   const link=k.group(location,links)
   const taper=widthOf(j)
   link.scale.y=taper
   link.rotation.y=Math.min(10,j)*P/10
   piece(link,'表链链节','两侧链耳夹住相邻链节，横向销轴充当铰链。',[0,0,1])
   const pivot=location.map((v,i)=>(v+next[i])/2)
   const linkPin=piece(k.group(pivot,links),'链节销轴','横向连接相邻链节，圆弧两侧的销轴彼此平行。',[0,1,0])
   linkPin.scale.y=widthOf(j+1)
   braceletPin(linkPin,.052,.954,gun)
   hinge(link,j<10?arcEar:flatEar,0)
   insert(link,gun,[.22,.938,.171],[0,0,-.0095],.009).name='链节横梁'
   insert(link,navy,[.312,.4,.039],[0,0,.0955],.015)
   insert(link,blue,[.252,.32,.018],[0,0,.124],.008)
   for(const sign of [-1,1]){
    if(j)hinge(link,j<=10?arcEar:flatEar,.3405*sign,true)
    insert(link,rose,[.314,.084,.033],[0,sign*.246,.0925],.012)
    insert(link,steel,[.309,.181,.049],[0,.386*sign,.1005],.019)
    insert(link,chrome,[.224,.142,.014],[0,.386*sign,.132],.006)
    braceletPin(linkPin,.063,.022,steel,.488*sign)
    braceletPin(linkPin,.034,.019,rose,.5085*sign)
    if(!j){
     const wall=.469*taper
     braceletPin(link,.032,(.368-wall)/taper,chrome,(.368+wall)*sign/(2*taper),.028)
     braceletPin(link,.022,.027/taper,gun,.3815*sign/taper,.028)
    }
   }
  }
  for(const sign of [-1,1]){
   const lug=k.group([0,0,.013],links)
   lug.rotation.x=sign===1?0:P
   const base=relief(lug,[[1.38,.421],[1.935,.421],[1.975,.51],[1.96,.676],[1.444,.869],[1.345,.822]],0,.244,steel,.026,[hole(1.804,.567,.065)],'表耳座')
   const socket=k.group([1.89,.3815,-.085*sign-base.position.z],base)
   socket.rotation.x=-P/2
   rim(socket,.024,.036,0,.027,gun,.002,24).name='生耳衬套'
   relief(lug,[[1.543,.501],[1.878,.491],[1.909,.568],[1.859,.645],[1.542,.735]],sign*.1645,.023,gun,.005,[hole(1.804,.567,.05)],'表耳盖')
   const pin=piece(k.group([1.804,.567,.194*sign],lug),'表耳螺钉座','为示意固定螺钉提供端面支承。',[0,0,sign])
   rim(pin,.031,.069,0,.026,rose,.005,36)
   fastener(lug,[1.804,.567,.206*sign],'表耳螺钉',.05,.176,.54*sign,sign)
   for(const o of lug.children.slice(0,2))piece(o,'表耳','固定在中壳两侧，承接表链端节。',[0,1,.2])
  }
 }
 const clasp=piece(k.group([0,0,-2.62],body),'折叠表扣','两侧末节用销轴接入扣座。翻到背面看扣盖、两侧按钮和安全扣。',down)
 k.soft([1.038,.832,.19],gun,[0,0,0],clasp,.018)
 k.soft([.983,.94,.075],steel,[0,0,-.1325],clasp,.03)
 k.soft([.714,.847,.031],navy,[0,0,-.1855],clasp,.015)
 for(const d of [-1,1]){
  const jaws=rot(k.group([0,.306*d,0],clasp),d*P/2)
  for(const side of [-1,1])hinge(jaws,flatEar,.3405*side)
  k.soft([.042,.794,.018],rose,[d*.394,0,-.179],clasp,.007)
  k.soft([.082,.29,.101],gold,[d*.56,.051,0],clasp,.031)
  k.soft([.056,.815,.039],steel,[d*.35,0,.1145],clasp,.012)
 }
 for(const y of [-.16,0,.16])rot(k.soft([.205,.046,.017],light,[0,y,-.2095],clasp,.006),-.38)
 const crown=part('上链表冠',polar(1.892,0,0),body)
 piece(crown,'表冠与柄轴','外部旋钮通过柄轴向上链或拨针机构传递转动。',polar(1,0))
 crown.rotation.set(0,P/2,0,'ZXY')
 // Axial shoulders run from the case ribs to the head. The narrow blue
 // ring sits between the two shoulders rather than inside the rear one.
 disc(crown,.064,-.22375,.3295,dark,36).name='柄轴'
 rim(crown,.069,.187,-.12625,.0335,rose,.007,48).name='表冠后肩'
 rim(crown,.069,.165,-.07975,.0255,gun,.007,48).name='表冠前肩'
 rim(crown,.093,.164,-.101,.017,navy,.005,48).name='表冠隔圈'
 rim(crown,.069,.129,-.063,.008,chrome,.002,48).name='表冠垫圈'
 // Each rib bears on a complete facet of the drum. Match the bordering
 // rings to the same polygon, including their angular phase.
 const gripCount=26,facets=3*gripCount,foot=.195*Math.cos(P/facets)
 disc(crown,.195,.04375,.2055,rose,facets).name='表冠轮体'
 marks(crown,gripCount,(foot+.208)/2,.044,[.208-foot,.027,.159],light).name='表冠防滑纹'
 for(const z of [-.042,.13])rim(crown,.195,.204,z,.012,chrome,.003,facets)
 // Keep the outer dome and a flat seat. The bezel follows the very same
 // meridian as the dome, with clearance beneath the inward taper.
 rim(crown,.126,.194,.1575,.022,gold,.006,80).name='表冠端圈'
 disc(crown,.124,.1575,.022,navy).name='表冠嵌座'
 const dome=Array.from({length:13},(_,i)=>{
  const t=i*P/24
  return new T.Vector2(i===12?0:.105*Math.cos(t),.192+.044625*Math.sin(t))
 })
 const cap=[new T.Vector2(0,.1685),new T.Vector2(.101,.1685),new T.Vector2(.105,.1725),...dome]
 const inset=k.mesh(new T.LatheGeometry(cap,48),cobalt,undefined,crown)
 inset.rotation.x=P/2
 inset.name='表冠弧面嵌件'
 const seat=dome[2].y
 rim(crown,.107,.137,(.1685+seat)/2,seat-.1685,light,.003,80).name='表冠镶口'
 const throat=dome.slice(2,5).reverse().map(p=>[p.x+.0015,p.y])
 lathe(crown,[[.124,seat],[.124,.207],[.112,dome[4].y],...throat],navy,48).name='表冠压边'
 // Recessed enamel chapter ring, double baton at twelve, minute divisions and raised hour markers.
 rim(face,bore,1.718,.23825,.0865,rose,.027,144)
 rim(face,1.588,1.68,.32325,.0835,light,.015,144)
 rim(face,1.594,1.645,.3695,.009,navy,.003,144)
 // Rehaut, seating ledge and bezel meet the crystal above the hand stack.
 rim(face,1.59,1.68,.43575,.1235,steel,.018,144)
 rim(face,1.586,1.701,.542,.089,gun,.018,144)
 rim(face,1.586,1.691,.624,.075,rose,.012,144)
 rim(face,1.559,1.666,.684,.045,light,.012,144).name='表镜承圈'
 rim(face,1.582,1.615,.71675,.0205,navy,.005,144)
 // Etching belongs on the exposed rim, outside the crystal seat.
 marks(face,60,1.635,.7085,[.022,.009,.004],gun,j=>j%5===0)
 marks(face,12,1.635,.7095,[.031,.017,.006],rose)
 rim(face,1.208,1.586,.33,.097,navy,.012,144).name='时标承圈'
 // Clamp the dial from above so the bezel lifts off before the dial moves sideways.
 rim(face,1.192,1.208,.315,.01,rose,.002,144).name='表盘压唇'
 rim(face,1.483,1.586,.388,.019,enamel,.004,144).name='分度承圈'
 rim(face,1.568,1.585,.40425,.0135,chrome,.002,144)
 rim(face,1.223,1.24,.38675,.0165,light,.004,144)
 marks(face,60,1.531,.4035,[.061,.017,.012],lume,j=>j%5===0).name='分钟分度'
 marks(face,12,1.527,.4085,[.075,.047,.022],gold).name='五分钟分度'
 for(let j=0;j<12;j++){
  const angle=j*P/6
  for(const bias of j===3?[-.048,.048]:[0]){
   const block=rot(k.group(polar(1.358,angle,.406),face),angle)
   block.name='立体时标'
   const w=j===3?.077:j%3===0?.13:.1
   k.soft([.23,w,.055],gold,[0,bias,0],block,.015)
   k.soft([.169,w*.56,.016],lume,[.004,bias,.0355],block,.006)
  }
 }
 piece(dial,'珐琅表盘','盘面位于指针下方，中心管轴穿过表盘的中心孔。')
 rim(dial,.11,1.207,.301,.018,enamel,0,144).name='珐琅盘基片'
 marks(dial,160,.786,.313,[.308,.006,.006],blue)
 for(const r of [.553,.608,1.177])rim(dial,r,r+.008,.314,.008,steel)
 // The raised numeral inlays sit on their own recessed enamel track.
 rim(dial,.97,1.166,.31575,.0115,enamel,.003,144)
 rim(dial,.11,.55,.31725,.0145,navy,0,112)
 marks(dial,72,.427,.328,[.16,.013,.007],blue)
 // Upright hour numerals. Segments are individual metal inlays.
 const strokes=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const segments={a:[0,.04,0],b:[.021,.02,P/2],c:[.021,-.02,P/2],d:[0,-.04,0],e:[-.021,-.02,P/2],f:[-.021,.02,P/2],g:[0,0,0]}
 const ticks=[]
 for(let i=0;i<12;i++){
  const q=P/2-i*P/6,l=polar(1.066,q)
  const text=String(i||12)
  for(let j=0;j<text.length;j++)for(const segment of strokes[Number(text[j])]){
   const [x,y,angle]=segments[segment]
   ticks.push([l[0]+x*1.52+(j-(text.length-1)/2)*.102,l[1]+y*1.52,.327,angle])
  }
 }
 // Mitred strokes leave a gap at the joints instead of coplanar ends.
 const stroke=new T.Shape([[-.028,0],[-.0205,.0075],[.0205,.0075],[.028,0],
  [.0205,-.0075],[-.0205,-.0075]].map(([x,y])=>new T.Vector2(x,y)))
 repeat(dial,new T.ExtrudeGeometry(stroke,{depth:.011,bevelEnabled:false}).translate(0,0,-.0055),light,ticks).name='点钟数字'
 rim(dial,.948,.958,.31625,.0125,rose,.001,120)
 // Precision pinion on the minute pipe and coaxial hour wheel.
 const minute=part('分针与分轮',[0,0,minuteZ],movement)
 const intermediate=part('跨轮',polar(distance,phi,minuteZ),movement)
 const pinion=part('跨轮齿轴',polar(distance,phi,hourZ),movement)
 const hour=part('时轮与时针',[0,0,hourZ],movement)
 const wheels=[minute,intermediate,pinion,hour]
 gear(minute,a,radii[0],gearHeight,gold,0,false,.042)
 gear(intermediate,b,radii[1],gearHeight,teal,6,false,.043)
 gear(pinion,12,radii[2],gearHeight,copper,0,false,.046)
 gear(hour,36,radii[3],gearHeight,gold,5,false,.056)
 const sleeve=(o,r,R,lo,hi,m)=>rim(o,r,R,(lo+hi)/2-o.position.z,hi-lo,m,.0025,40)
 const edge=(n,r)=>gearHeight/2+.035*2*r/n
 const lowerEdge=edge(a,radii[0]),upperEdge=edge(12,radii[2])
 // Open, coaxial tubes. The two collars bear on the underside of the
 // hands. Only the slender centre staff continues up to the seconds hub.
 const minutePipe=[
  sleeve(minute,.021,.041,.121,.4835,gun),
  sleeve(minute,.041,.061,.171,minuteZ-lowerEdge,steel),
  sleeve(minute,.021,.064,.4835,.4975,steel),
  sleeve(minute,.021,.029,.4975,.597,gun)
 ]
 minutePipe[1].name='分轮托肩'
 const secondsStaff=disc(minute,.016,(.618+.121)/2-minuteZ,.497,chrome,24)
 secondsStaff.userData.concept='中央秒针'
 const hourPipe=[
  sleeve(hour,.052,.0545,.232,hourZ+upperEdge,steel),
  sleeve(hour,.052,.081,hourZ+upperEdge,.4155,steel),
  sleeve(hour,.081,.088,.39,.412,rose)
 ]
 hourPipe[1].name='时轮管肩'
 // A continuous arbor connects the two parts of the compound wheel.
 const compoundArbor=disc(intermediate,.042,(.274+.121)/2-minuteZ,.153,steel,36)
 const spacer=sleeve(intermediate,.042,.083,minuteZ+lowerEdge,hourZ-upperEdge,chrome)
 spacer.name='复合轮隔套'
 const pinionCollar=sleeve(pinion,.042,.076,hourZ+upperEdge,.28,chrome)
 const pinionCap=disc(pinion,.041,.028,.01,cobalt,36)
 const minuteHand=part('分针与分轮',[0,0,.525],hands)
 const hourHand=part('时轮与时针',[0,0,.443],hands)
 function needle(node,len,w,material){
  const outline=[[0,-.251],[-.047,-.2],[-.085,0],[-.048,.199],[-w,len*.65],[0,len],[w,len*.65],[.048,.199],[.085,0],[.047,-.2]]
  // The cannon pinion passes through a clear bore in the hour hand.
  relief(node,outline,0,.027,gold,.009,[hole(0,0,node===hourHand?.059:.044)])
  relief(node,[[0,.127],[-w*.79,len*.65],[0,len*.938],[w*.79,len*.65]],.02725,.0055,material,.002)
  relief(node,[[0,.214],[-w*.44,len*.65],[0,len*.847],[w*.44,len*.65]],.0365,.005,lume,.002)
  return rim(node,node===hourHand?.052:.047,.119,0,.055,light,.008,48)
 }
 const minuteHub=needle(minuteHand,1.395,.072,cobalt)
 const hourHub=needle(hourHand,1.011,.108,navy)
 const minuteRings=[
  minuteHub,rim(minuteHand,.032,.078,.04475,.0345,navy,.004,44),
  rim(minuteHand,.031,.064,.067,.01,rose,.003,42),
  rim(minuteHand,.022,.037,.078,.012,chrome,.002,32)
 ]
 const secondsHand=part('中央秒针',[0,0,.637],hands)
 piece(secondsHand,'秒针','以 12 点为零秒，细长的一端顺时针每秒前进 6°。短尾圆环用于平衡。')
 const red=alloy('#ff4430',.29,.19);red.emissive.setHex(0x760606)
 const sweep=new T.Shape(),halfNeck=Math.asin(.016/.074)
 sweep.absarc(0,-.37,.074,P/2+halfNeck,5*P/2-halfNeck,false)
 for(const [x,y] of [[.022,.198],[.014,1.432],[0,1.556],[-.014,1.432],[-.022,.198]])sweep.lineTo(x,y)
 sweep.closePath()
 const secondsBlade=relief(secondsHand,sweep,0,.013,red,.002,[hole(0,-.37,.042)])
 secondsBlade.name='秒针与配重环'
 disc(secondsHand,.085,0,.038,red,44).name='秒针轴帽'
 rim(secondsHand,.033,.065,.0255,.013,gold,.003,44)
 disc(secondsHand,.032,.02925,.0205,jewel,32).name='秒针帽芯'
 const frame=piece(k.group(undefined,face),'刻度圈与表圈','包围表盘，十二点使用双标记。每小格间隔 6°。')
 for(const o of [...face.children])if(o!==frame)frame.add(o)
 const crystal=disc(face,1.58,.717,.021,k.mat('#a6dbfc',.024,.12,.112),128)
 piece(crystal,'表镜','透明表镜位于三根指针上方，留出指针转动空间。')
 crystal.raycast=()=>{}
 piece(minute,'分轮与管轴','分针压在管轴端，分轮齿圈与跨轮啮合。',down)
 piece(intermediate,'跨轮','同轴的跨轮齿轴随跨轮转动，两者转角相等。',down)
 piece(pinion,'跨轮齿轴','与跨轮固连，带动时轮，拆开两件是为了观察复合轮结构。')
 piece(hour,'时轮与套管','时轮管套在分轮管外，两者同轴但可以相对转动。')
 piece(minuteHand,'分针','长针固定在分轮管轴上端，正常运行时每小时转一整圈。')
 piece(hourHand,'时针','短针固定在时轮管上端，十二小时制要求每小时转过 30°。')

 // Open barrel, escapement and sprung balance. They illustrate different functions.
 // Only the motion work is driven by the user-selected ratio.
 const drum=part('发条盒',[-.69,.403,-.086],train)
 const box=piece(k.group(undefined,drum),'发条盒轮','盒外齿圈可将发条的力矩传给走时轮系。',down)
 const floor=gear(box,55,.427,.044,copper,0,false,.062)
 rim(box,.348,.392,(floor+.097)/2,.097-floor,gold,.006,64).name='条盒壁'
 rim(box,.355,.377,.1,.006,light,.0015,64).name='条盒口沿'
 rim(box,.062,.347,floor+.004,.008,gun,.001,64).name='条盒底片'
 // A flat strip has broad faces and closed cut ends, also when isolated.
 // Keep both edges clear of the arbor and the inscribed wall of the drum.
 function ribbon(){
  const turns=7.84,samples=Math.ceil(turns*40),points=[],indices=[]
  const w=.00825,h=.02025,b=.00125
  const section=[[w,b-h],[w,h-b],[w-b,h],[b-w,h],[-w,h-b],[-w,b-h],[b-w,-h],[w-b,-h]]
  const n=section.length,end=n*samples
  for(let i=0;i<=samples;i++){
   const t=i/samples,r=.0685+.2706*t,q=.46+Tau*turns*t
   for(const [dr,z] of section)points.push(...polar(r+dr,q,.059+z))
   if(i===samples)break
   for(let j=0;j<n;j++){
    const a=i*n+j,c=i*n+(j+1)%n
    indices.push(a,a+n,c+n,a,c+n,c)
   }
  }
  for(let j=1;j<n-1;j++)indices.push(0,j,j+1,end,end+j+1,end+j)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  return k.mesh(geo,chrome,undefined,drum)
 }
 const mainSpring=piece(ribbon(),'发条','内端靠近条轴，外端接近盒壁。展示卷绕位置，未模拟张力或挂钩。')
 const arbor=piece(k.group(undefined,drum),'条轴','发条内端连接条轴，条轴与盒壁间的相对转动改变储能。')
 // Shoulder below the upper hole jewel. Only the narrow pivot continues
 // through the bridge; the thick axle ends below its lower face.
 const shaft=(parent,r,origin,n=28)=>disc(parent,r,(.055-.1615)/2-origin,.2165,chrome,n)
 shaft(arbor,.06,-.086)
 rim(arbor,.06,.077,.099,.033,light,.004,28).name='条轴挡肩'
 const balanceCentre=[-.61,-.528,-.045],balance=part('摆轮与游丝',balanceCentre,train)
 const rimMass=piece(k.group(undefined,balance),'摆轮','摆轮边缘的质量决定其转动惯量的一部分，游丝使偏转的摆轮趋向平衡位置。',down)
 rim(rimMass,.388,.462,0,.071,gold,.014,84)
 rim(rimMass,.394,.409,.041,.013,light,.003,84)
 marks(rimMass,12,.431,.042,[.033,.026,.016],copper)
 marks(rimMass,3,.229,.002,[.342,.047,.034],light,()=>false,.3,.006)
 rim(rimMass,.0305,.065,.009,.067,copper,.002,28).name='摆轮轮毂'
 const balanceStaff=piece(k.group(undefined,balance),'摆轴','摆轮、游丝内桩及圆盘随摆轴同向摆动。')
 shaft(balanceStaff,.029,balanceCentre[2],24)
 rim(balanceStaff,.029,.042,.05975,.0345,rose,.002,24).name='游丝内桩'
 const spring=piece(coil(balance,.041,.317,.062,6.5,aqua,.008,.127),'游丝','内端随摆轴转动，外端固定在夹板侧的外桩。曲线仅示意两端约束。')
 const start=shift(.317,P+.127,.062)
 const anchor=piece(k.group([start.x,start.y,start.z],balance),'游丝外桩','固定游丝外端，图中略去了细小的夹持件。')
 disc(anchor,.026,.016,.059,steel,18)
 const clip=rot(k.group([0,0,.035],anchor),1.188)
 k.soft([.23,.038,.024],steel,[.102,0,0],clip,.004)
 disc(anchor,.019,.049,.013,cobalt,18)
 const escape=part('擒纵机构',[.024,-.872,-.076],train)
 const star=piece(k.group(undefined,escape),'擒纵轮','齿尖受叉瓦交替锁止和释放，图中夸大了轮齿的倾角。',down)
 gear(star,15,.221,.04,rose,5,true,.028)
 shaft(star,.028,-.076,24)
 const lever=piece(k.group([-.267,.15,.121],escape),'擒纵叉','两颗叉瓦交替与擒纵轮齿作用。仅显示摆动方向，省略圆盘冲击钉接触。')
 relief(lever,[[-.176,.095],[-.141,.058],[-.03,-.009],[.063,-.097],[.11,-.092],[.049,.002],[.154,.071],[.152,.11],[.026,.055],[-.141,.11]],0,.021,steel,.004)
 disc(lever,.034,.006,.041,light,24)
 for(const [x,y,q] of [[.117,-.095,.3],[.154,.075,-.4]])rot(k.soft([.067,.029,.103],jewel,[x,y,-.042],lever,.005),q)
 const centre1=[.096,.793,-.061],centre2=[.665,.668,-.061]
 const axis=Math.atan2(centre2[1]-centre1[1],centre2[0]-centre1[0])
 const d=Math.hypot(centre2[0]-centre1[0],centre2[1]-centre1[1])
 const follower1=piece(k.group(centre1,train),'走时传动轮','仅展示相邻外啮合轮的相反转向。与指针的中间传动已省略。',down)
 const follower2=piece(k.group(centre2,train),'走时从动轮','由相邻走时轮带动，展示反向转动。',down)
 for(const [g,n,m] of [[follower1,40,gold],[follower2,30,copper]]){
  const top=gear(g,n,d*n/70,.047,m,5,false,.032)
  shaft(g,.032,centre1[2],24)
  rim(g,.032,.041,top+.0115,.023,chrome,.002,24).name='走时轮毂套'
 }
 function hole(x,y,r){
  const path=new T.Path()
  path.absarc(x,y,r,0,Tau);path.closePath()
  return path
 }
 // Each bridge has a distinct seat: through holes for clamping, a dowel for location,
 // a separate bearing insert and a pivot. Fasteners retain their own transforms.
 function arch(name,[ox,oy],[px,py],r,material,side){
  const len=Math.hypot(px-ox,py-oy),angle=Math.atan2(py-oy,px-ox)
  const assembly=rot(k.group([ox,oy,.106],bridge),angle)
  const cap=piece(k.group(undefined,assembly),name,'夹板支脚以定位销找正，由夹板螺钉夹紧在支承面上。轴孔与主夹板上的支点相配合。')
  // The locating pin sits beside the post, outside the swept wheel.
  const outline=new T.Shape(),end=.114,pinX=.017,pinY=side*.082
  outline.absarc(0,0,.124,P/2,3*P/2,false)
  outline.bezierCurveTo(.175,-.143,len-.185,-.059,len,-end)
  outline.absarc(len,0,end,-P/2,P/2,false)
  outline.bezierCurveTo(len-.171,.048,.18,.171,0,.124)
  // A circular hole is sampled as 48 chords. Size the throat after the
  // extrusion bevel has offset those chords inwards on the straight wall.
  const bevel=.011,drill=radius=>(radius+bevel)/Math.cos(P/48)
  const bores=[hole(0,0,drill(.027)),hole(pinX,pinY,drill(.022)),hole(len,0,drill(r+.0003))]
  relief(cap,outline,0,.064,material,bevel,bores)
  for(const sign of [-1,1]){
   const pts=[0,.25,.5,.75,1].map(t=>new T.Vector3(.143+(len-.255)*t,sign*(.067-.026*t),.044))
   wire(cap,pts,.005,light)
  }
  // The plate top is at -.258 in the bridge frame. Seat the foot and
  // the dowel there, and clamp the opposite face under the screw head.
  rim(cap,.028,.057,.04925,.0125,rose,.002,36)
  rim(cap,.0265,.054,-.1505,.215,gun,.004,36)
  fastener(assembly,[0,0,.0555-.056*.02],'夹板螺钉',.056,.292,1.2-angle*.57)
  const pin=piece(k.group([pinX,pinY,0],assembly),'夹板定位销','光滑的销柱与定位孔配合，限制夹板横向偏移。夹紧由邻近的螺钉承担。')
  disc(pin,.021,-.1075,.301,chrome,20)
  const bearing=part('宝石轴承',[len,0,0],assembly)
  const setting=piece(k.group(undefined,bearing),'轴承座圈','在夹板轴孔周围形成轴承座，中心镶入带孔宝石。')
  rim(setting,.59*r,r,0,.086,light,.006,36)
  rim(setting,.64*r,r+.022,.051,.016,gold,.004,36)
  const ruby=piece(k.group(undefined,bearing),'宝石轴承','穿孔宝石支承轮轴的轴颈。红色示意合成刚玉，轴孔留出转动间隙。')
  rim(ruby,.205*r,.59*r,.021,.082,jewel,.009,36)
  const staff=piece(k.group(undefined,bearing),'轴颈','轴颈在孔石中转动。此处将端部独立显示以便观察。',down)
  disc(staff,.175*r,0,.102,chrome,18)
 }
 arch('条盒夹板',[-1.06,.058],[-.69,.403],.077,steel,-1)
 arch('摆夹板',[-1.04,-.224],balanceCentre,.079,rose,1)
 arch('走时轮夹板',[-.27,1.02],centre1,.075,steel,-1)
 arch('传动轮夹板',[.94,.46],centre2,.065,steel,1)
 arch('擒纵轮夹板',[.36,-.99],[.024,-.872],.058,steel,-1)
 // The two pairs shift apart only in tracking mode. Circular arrows are anchored above their pitch planes.
 const paths=part('跨轮')
 const track=(o,r,z,sense,m)=>{
  const pts=Array.from({length:31},(_,i)=>shift(r,(i/30-.5)*sense*P*.71+P*.5,z))
  wire(o,pts,.012,m)
  const q=P*.5+sense*P*.355
  const tip=new T.Vector3(-sense*Math.sin(q),sense*Math.cos(q),0)
  const at=pts[30].clone().addScaledVector(tip,.039)
  const cone=k.mesh(new T.ConeGeometry(.037,.093,16),m,at,o)
  cone.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip)
 }
 const route1=part('分针与分轮',[0,0,.117],paths)
 const route2=part('跨轮',polar(distance,phi,.117),paths)
 const route3=part('跨轮齿轴',polar(distance,phi,.246),paths)
 const route4=part('时轮与时针',[0,0,.246],paths)
 track(route1,radii[0]*.804,.09,-1,navy)
 track(route2,radii[1]*.78,0,1,aqua)
 track(route3,radii[2]*.81,0,1,navy)
 track(route4,radii[3]*.716,0,-1,light)
 const clock=[body,back,bridge,train,face]
 let mode='cut',spread=0
 function setMode(next){
  mode=next
  const tracing=mode==='flow'
  dial.visible=mode==='shell'
  crystal.visible=!tracing
  paths.visible=tracing
  hands.visible=!tracing
  secondsStaff.visible=!tracing&&secondsHand.visible
  train.visible=bridge.visible=!tracing
  applyPose()
 }
 function split(value){
  if(spread===value)return
  spread=Math.min(1,Math.max(0,value))
  applyPose()
 }
 function applyPose(){
  const s=spread,flow=mode==='flow',close=!preview&&(step===1||step===2)
  const stage1=step===1,stage2=step===2
  if(close){
   for(const g of [...clock,dial,hands])g.visible=false
   minute.visible=intermediate.visible=route1.visible=route2.visible=stage1
   pinion.visible=hour.visible=route3.visible=route4.visible=stage2
   root.scale.setScalar(2.885)
   root.position.set(stage1?-1.35:-.41,.34,-.133)
   return
  }
  // Lift the plates and hands clear of their pivots before fanning them
  // out. The inverse path also aligns the pivots before reassembly.
  const lift=T.MathUtils.smoothstep(s,0,.48),fan=T.MathUtils.smoothstep(s,.48,1)
  const scale=1-.23*s
  root.scale.setScalar(scale)
  root.position.set(.33*s,0,0)
  body.position.set(-1.92*fan,0,-.81*lift)
  back.position.set(-2.74*fan,0,-.285-1.13*lift)
  train.position.set(-.694*fan,0,-.214*lift)
  bridge.position.set(-.46*fan,.48*fan,.285*lift)
  movement.position.set(.237*fan,0,flow?.78+1.34*lift:.571*lift)
  paths.position.copy(movement.position)
  const A=polar(distance,phi),gap=flow?.46+s*.134:0
  minute.position.set(-gap,2.02*gap,minuteZ)
  intermediate.position.set(A[0]-gap,A[1]+2.02*gap,minuteZ)
  pinion.position.set(A[0]+gap,A[1]-1.405*gap,hourZ)
  hour.position.set(gap,-1.405*gap,hourZ)
  for(const [i,g] of [route1,route2,route3,route4].entries()){
   g.position.copy(wheels[i].position)
   g.position.z+=i===0?.17:.08
  }
  if(flow){
   movement.scale.setScalar(.855+.16*s)
   movement.position.x-=.246
   movement.position.z+=.08*s
   paths.position.copy(movement.position);paths.scale.copy(movement.scale)
  }else movement.scale.setScalar(1)
  face.position.set(2.135*fan,0,1.34*lift)
  crystal.position.z=.717+(1.872-1.34)*lift
  dial.position.set(1.777*fan,0,1.066*lift)
  hands.position.set(2.762*fan,0,1.872*lift)
 }
 function advanceAt(seconds,oscillatorTime=seconds){
  const {angles,secondAngle}=watchDrive(a,b,seconds)
  secondsHand.rotation.z=secondAngle
  wheels.forEach((o,i)=>o.rotation.z=angles[i])
  secondsStaff.rotation.set(P/2,0,secondAngle-angles[0],'ZXY')
  minuteHand.rotation.z=angles[0];hourHand.rotation.z=angles[3]
  follower1.rotation.z=axis-oscillatorTime*.295
  follower2.rotation.z=axis+P-P/30+oscillatorTime*.295*4/3
  const t=oscillatorTime*1.77,phase=Tau*t,amplitude=1.14*Math.sin(phase)
  rimMass.rotation.z=amplitude;balanceStaff.rotation.z=amplitude
  // Hairspring deforms with the staff, while its outer point remains stationary.
  // The entire wire cross-section shares the same angular displacement.
  for(let ring=0;ring<=tubularSegments;ring++){
   const angle=amplitude*(1-ring/tubularSegments),c=Math.cos(angle),s=Math.sin(angle)
   const start=ring*(radialSegments+1)
   for(let i=start;i<=start+radialSegments;i++){
    const x=springBase[i*3],y=springBase[i*3+1]
    attr.setXY(i,x*c-y*s,y*c+x*s)
    const nx=springNormals[i*3],ny=springNormals[i*3+1]
    normal.setXY(i,nx*c-ny*s,ny*c+nx*s)
   }
  }
  attr.needsUpdate=normal.needsUpdate=true
  const beats=2*t+.05,fragment=beats-Math.floor(beats)
  const jump=T.MathUtils.smoothstep(fragment,0,.13)
  star.rotation.z=-(Math.floor(beats)+jump)*P/15
  lever.rotation.z=.108*Math.tanh(7*Math.sin(phase))
 }
 const {radialSegments,tubularSegments}=spring.geometry.parameters
 const {position:attr,normal}=spring.geometry.attributes
 attr.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
 const springBase=attr.array.slice(),springNormals=normal.array.slice()
 if(!preview){
  // Classroom groups follow the working interfaces. Keep the exhibition's
  // part ledger and all original pivots, including the independent second staff.
  // Use the existing assembly records for repeated hardware, keeping
  // matching screws, pins and bearings together across the five bridges.
  const details={
   表耳:'看中壳上下两端成对伸出的支耳。表链的首节夹在两耳之间，横向的生耳两端插入衬套，让表链能绕连接处弯折。',
   表链链节:'观察链节两端的中链耳和外链耳。一个链节的中链耳嵌进下一个链节的两耳之间，对齐的孔供销轴穿过。',
   链节销轴:'沿表链宽度方向看每根横销。它穿过相邻链耳，两个链节能绕同一根销相对转动，连续的小转角使表链顺着手腕弯曲。',
   条盒夹板:'沿夹板从固定螺孔找到另一端的轴承孔。这里支承发条盒中央的条轴，让盒轮和条轴能绕同一中心相对转动。',
   摆夹板:'从摆轮上方的支臂找到摆轴的上支点。它和主夹板上的下支点共同确定摆轴的位置，摆轮围绕这条轴线往复转动。',
   走时轮夹板:'这块支臂伸到金色走时传动轮中心，支承它的轴颈。与相邻夹板上的轴孔对照，两孔的间距决定两个走时轮的中心距。',
   传动轮夹板:'这块夹板支承铜色走时从动轮。轮轴在端部轴承中转动，夹板自身固定，两个轮子啮合时轴心位置保持不变。',
   擒纵轮夹板:'看细长支臂末端的小孔。它支承擒纵轮的轴颈，使轮齿沿固定的圆周路径依次经过擒纵叉的叉瓦。',
   夹板螺钉:'观察一字槽头部和细长的螺杆。拧紧时螺钉头把夹板支脚压在主夹板上，旁边的光滑圆销负责定位。螺纹形状为示意。',
   夹板定位销:'看螺钉旁没有螺纹的细圆柱。定位销插入偏离螺孔的定位孔，限制夹板在板面内转动，让支臂末端的轴承对准轮轴。',
   轴承座圈:'金色座圈的外缘靠在夹板上，内孔容纳红色宝石。观察座圈的台阶，比较它与夹板孔和宝石外缘的配合位置。',
   宝石轴承:'从轴向看红色宝石中央的细孔。轴颈在孔内转动，硬质孔壁配合适当润滑可以减少摩擦和磨损。',
   轴颈:'这几段细圆柱是轮轴伸入宝石孔的端部。孔径略大于轴颈直径，让轮轴能转动，同时限制轴心的横向移动。'
  }
  root.traverse(o=>{
   const key=o.userData.part
   if(details[key])studyPart(o,key,details[key])
   if(key==='表耳螺钉'||key==='表耳螺钉座')studyPart(o,'表耳紧固件','观察表耳盖上的螺钉和下方的座圈。螺钉头压住座圈，使表耳盖贴紧表耳座。表链转动所绕的横轴在它旁边。')
  })
  studyPart(back,'透底后盖','翻到表背看金属边框内侧的台阶。外侧止口与中壳配合，内侧承台托住主夹板，中心的开口留给透明背窗。')
  studyPart(back.children.filter(o=>['背窗压圈','背窗垫圈','透底表镜'].includes(o.name)),'背窗与压圈','透明背窗嵌在垫圈内，金色压圈挡住窗片边缘。透过背窗，可以比较摆轮的往复摆动和走时轮的连续转动。')
  studyPart(shell,'中壳','沿中壳的内壁找到前后的台阶。表圈和后盖从两侧装到这些台阶上，中央空腔容纳机芯和指针传动轮。')
  studyPart(clasp,'折叠表扣','翻到表背，观察扣座两端的链耳。它们用销轴连接两侧末节，扣盖合上后使两段表链连成一圈。图中展示扣合状态。')
  studyPart(crown,'上链表冠','看表壳右侧带纹路的旋钮。上链时，转动表冠可经柄轴和上链机构卷紧发条储能。图中省略了柄轴内端的离合和换挡机构。')
  studyPart(crown.getObjectByName('柄轴'),'柄轴','细轴从表冠中心伸向表壳内部，把表冠的转动传给上链或拨针机构。模型只画出了靠近表冠的一段。')
  studyPart(plate,'主夹板','沿镂空处的支臂找到轮轴下支点。主夹板固定两轴的间距，改变第一级齿数时，模型会调整两轮的节圆大小来维持啮合。')
  studyPart(box,'发条盒','从敞开的盒口看外缘齿圈。发条释放储存的弹性势能时带动盒轮，齿圈再把力矩传给走时轮系。模型省略了部分传动。')
  studyPart(mainSpring,'发条','从发条盒中心向外追踪这条螺旋带。上链时它被卷紧，储存弹性势能，放松时带动盒轮。这里仅展示卷绕位置。')
  studyPart(arbor,'条轴','条轴位于发条盒中心，连接发条内端。上链时，条轴和盒壁的相对转动改变发条的卷紧程度。')
  studyPart(rimMass,'摆轮','看金色轮缘和三根轮辐一起往复转动。轮缘的质量分布影响转动惯量，配合游丝的回复力矩决定振动周期。')
  studyPart(balanceStaff,'摆轴','摆轴穿过摆轮中心，随摆轮交替向两侧转动。游丝内端跟着摆轴偏转，外端固定，因此游丝会收紧和展开。')
  studyPart(spring,'游丝','沿细螺旋从内向外看，内端随摆轴转动，外端固定在外桩上。游丝变形产生回复力矩，使摆轮趋向平衡位置。')
  studyPart(anchor,'游丝外桩','看游丝最外端的小立柱。摆轮往复转动时，外桩保持不动，为游丝提供固定端。图中省略了细小的夹持件。')
  studyPart(star,'擒纵轮','观察轮缘上倾斜的齿尖。叉瓦交替锁住和释放轮齿，使轮子分步转动。动画只示意节奏，不能据此推算打点频率。')
  studyPart(lever,'擒纵叉','看叉臂上的两块红色叉瓦。叉臂来回摆动使两块叉瓦轮流接触擒纵轮，间歇地向摆轮传递能量。模型省略了冲击钉接触。')
  studyPart(follower1,'走时传动轮','这只金色轮有 40 个齿。它每转一圈，就有 40 个齿依次经过与铜色轮的啮合处。这里仅展示走时轮系中的一对轮。')
  studyPart(follower2,'走时从动轮','铜色轮只有 30 个齿。金色轮送过 40 个齿时，铜色轮反向转过一又三分之一圈。这对轮与指针之间的传动已省略。')
  studyPart(face,'表圈','沿表盘外侧看逐层升高的金属圈。下部与中壳配合，上部承托表镜，在表盘与表镜之间留出三根指针的转动空间。')
  studyPart([crystal,frame.getObjectByName('表镜承圈')],'表镜与承圈','透明表镜的边缘落在承圈上。侧看表镜与秒针轴帽之间的空隙，秒针转动时要从表镜下方通过。')
  studyPart(frame.children.filter(o=>['分钟分度','五分钟分度','分度承圈'].includes(o.name)),'分钟刻度圈','沿外圈数出六十小格，金色长刻度每隔五格出现一次。每小格占六度，分针走过一小格就是一分钟，秒针走过一小格就是一秒。')
  studyPart(frame.children.filter(o=>o.name==='立体时标'),'立体时标','先找十二点位置的双标记。相邻两个小时位置之间相隔 30°，对应外圈的五个分钟小格。')
  studyPart(dial,'珐琅表盘','看中心孔周围的一圈数字。相邻数字相隔 30°，分针转完一圈时，比较短针走过的角度与这段间隔，就能检验减速比。')
  studyPart([minute,route1],'分轮','中心的金色小轮是第一级输入轮。从正面看，它随长针顺时针转一圈，有 '+a+' 个齿通过与跨轮的啮合处。')
  studyPart(minutePipe[0],'分轮管轴','沿中空管轴看向分轮。管轴把分轮的转角原样传给长针，中央的秒针轴从孔中穿过，可以独立转动。')
  studyPart(minutePipe[1],'分轮托肩','翻到分轮背面，找套在管轴外侧的薄环。它的端面托住分轮，限定分轮在管轴上的高度，使齿面与跨轮对齐。')
  studyPart(minutePipe.slice(2),'分针承座','侧看管轴上端的台阶。宽肩从下方承托分针，细管穿入分针中心，管内的通孔留给独立转动的秒针轴。')
  studyPart([intermediate,route2],'跨轮','青色跨轮与分轮外啮合。分轮顺时针转一圈，跨轮逆时针转过 '+a+'/'+b+' 圈。保持分轮齿数不变，跨轮齿数越多，转角越小。')
  studyPart(compoundArbor,'复合轮轴','沿跨轮中心的实心轴看向上层。青色跨轮和橙色小齿轮固定在这根轴上，跨轮转过多少角度，小齿轮就同向转过多少。')
  studyPart(spacer,'复合轮隔套','看套在复合轮轴上的短圆筒。下端抵住跨轮，上端抵住跨轮齿轴的小齿轮，使两层轮齿分别对准分轮和时轮。')
  studyPart([pinion,route3],'跨轮齿轴','橙色小齿轮与青色跨轮固定在同一根轴上。两轮大小不同，转角却相同，因此第一级的输出转角直接传到第二级。')
  studyPart(pinionCollar,'齿轴挡圈','银色挡圈贴着橙色小齿轮的上端面。它与下方的隔套分别位于轮片两侧，限制轮片沿复合轮轴上下移动。')
  studyPart(pinionCap,'复合轮轴帽','找橙色小齿轮中心的蓝色圆帽。它盖住复合轮轴的上端，圆心标出两级传动共用的转轴位置。')
  studyPart([hour,route4],'时轮','看中心的金色大轮。跨轮齿轴的 12 齿带动时轮的 36 齿，转向再次反转，时轮只转过小齿轴转角的三分之一。')
  studyPart(hourPipe[0],'时轮套管','这段薄壁套管穿过时轮中心，内孔环绕分轮管轴。两管能相对转动，因此时针和分针可以同轴而不同速。')
  studyPart(hourPipe.slice(1),'时轮管肩','看时轮上方加宽的管段。下端接着时轮套管，上端托住时针中心的座圈。分轮管轴从中间穿过，继续伸向更高的分针。')
  studyPart(secondsStaff,'秒针轴','这根细轴从分轮管轴中央穿过，上端接到秒针轴帽。秒针每分钟转一圈，它的转速独立于时分针之间的两级传动。')
  studyPart(secondsBlade,'秒针','看红色细针和短尾的配重环。细针每秒顺时针转过 6°，一分钟转完一圈。尾端的圆环用来平衡长针身。')
  studyPart(secondsHand.children.filter(o=>o!==secondsBlade),'秒针轴帽','轴帽位于三根指针的最上层。下方的秒针轴接入轴帽，带着红色秒针转动，帽顶与透明表镜之间留有间隙。')
  studyPart(minuteRings,'分针座圈','观察长针根部逐层收窄的圆环。下缘落在分针承座上，中心留有通道，让更细的秒针轴继续向上伸出。')
  studyPart(hourHub,'时针座圈','短针根部的宽座圈落在时轮管肩上。内孔让分轮管轴穿过，长针转动时，短针仍能按自己的速度前进。')
  studyPart(minuteHand,'分针','长针装在分轮管轴上，每小时顺时针转一圈。改变两轮的齿数后，仍以长针回到起始刻度为准，比较短针的转角。')
  const degrees=120*a/b
  const angle=Number.isInteger(degrees)?' '+degrees:'约 '+degrees.toFixed(2)
  studyPart(hourHand,'时针','短针装在时轮套管上。长针顺时针走一圈，短针同向转过'+angle+'°，'+(degrees===30?'正好跨过一个小时大格，符合十二小时制。':degrees>30?'超过一个小时大格，说明总减速比小于 12。':'不足一个小时大格，说明总减速比大于 12。'))
  k.groundY=-3.302
  k.view(step===0?.31:.08,step===0?.145:.055,step===0?.66:step===3?.71:1.01)
  const next1=a<16?a+2:10,next2=b<60?b+4:36
  k.bind?.(minute,0,next1);k.bind?.(intermediate,1,next2)
  k.bind?.(minuteHand,0,next1)
  if(step===0){
   k.label('分针',[0,1.04,.073],'#008ba9',minuteHand)
   k.label('时针',[0,.69,.079],'#ee9b30',hourHand)
   k.label('秒针',[0,1.24,.033],'#df392c',secondsHand)
  }else if(step===1){
   k.label('分轮 · '+a+' 齿',[0,.018,minuteZ+.11],'#efa92b',movement)
   k.label('跨轮 · '+b+' 齿',polar(distance,phi,minuteZ+.117),'#03a6a5',movement)
  }else if(step===2){
   k.label('跨轮齿轴 · 12 齿',polar(distance,phi,hourZ+.096),'#f08046',movement)
   k.label('时轮 · 36 齿',[0,.05,hourZ+.1],'#e4a82a',movement)
  }else{
   k.label('分针',[0,1.04,.073],'#008ba9',minuteHand)
   k.label('时针',[0,.69,.079],'#ee9b30',hourHand)
  }
  // Avoid aliasing a seconds hand at six revolutions per second when
  // comparing a full hour. The detailed gear views use the same time base.
  if(step===3)secondsHand.visible=false
  k.tick(t=>advanceAt(step===0?(t-1)*60:3600*t,t*10))
 }
 // Omit parts hidden by the mode switch from both model and exhibition hit tests.
 root.traverse(o=>{
  if(!o.isMesh)return
  // The watch uses solid colours and vertex satin shading only.
  // None of its materials or part hit tests samples texture coordinates.
  o.geometry.deleteAttribute('uv')
  const cast=o.raycast
  o.raycast=function(ray,hits){
   for(let node=this;node;node=node.parent)if(!node.visible)return
   return cast.call(this,ray,hits)
  }
 })
 setMode(!preview&&(step===1||step===2)?'flow':'shell')
 advanceAt(0)
 if(preview||step===0||step===3)batchRigidParts(k,root)
 return {advanceAt,split,setMode}
}
export const horologyModels={watch:buildWatch}

