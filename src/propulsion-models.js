import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fastenerKit,markPiece as piece} from './fasteners.js'
import {massBalance} from './propulsion.js'
import {studyPart} from './study-part.js'
const {PI,sin,cos}=Math,TAU=PI*2
const at=(x,r,a)=>[x,r*cos(a),r*sin(a)]
// Station tables follow the outer skin from inlet to outlet. Accessory
// seats must follow the actual tapers, including their changes in slope.
function radiusAt(profile,x){
 let i=1
 while(i<profile.length-1&&profile[i][0]<x)i++
 const [x0,r0]=profile[i-1],[x1,r1]=profile[i]
 return r0+(r1-r0)*(x-x0)/(x1-x0)
}
// A turned socket closes on the axis at each end. Each quad there
// contains one triangle whose two poles coincide. Skip just these faces
// once on the shared screw, retaining all socket and thread samples.
function removePoleFaces(geometry){
 const {position}=geometry.attributes,indices=geometry.index.array,kept=[]
 const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3()
 for(let i=0;i<indices.length;i+=3){
  A.fromBufferAttribute(position,indices[i])
  B.fromBufferAttribute(position,indices[i+1])
  C.fromBufferAttribute(position,indices[i+2])
  if(!A.equals(B)&&!B.equals(C)&&!A.equals(C))kept.push(indices[i],indices[i+1],indices[i+2])
 }
 geometry.setIndex(kept)
}
// A blade is a twisted, cambered foil lofted along span. The two skins meet
// at the leading/trailing edges. Every blade row is one instanced draw call.
function airfoil(r1,r2,width,hand=1,sweep=.11,fan=false,count=0){
 const root=count?1:0,points=[],index=[],us=fan?14:6,vs=(fan?18:6)+root
 for(let j=0;j<=vs;j++){
  const t=Math.max(0,j-root)/(vs-root)
  for(let i=0;i<2*us;i++){
   const u=(i<=us?i:2*us-i)/us
   const thick=(i<=us?1:-1)*Math.sqrt(u)*(1-u)*.108
   const seat=r1+root*(fan?.019:.011)
   const r=j<root?r1:seat+(r2-seat)*t
   const twist=hand*(.36+t*.71),chord=width*(.59+.41*Math.pow(t,.55))
   const camber=hand*.116*sin(u*PI)+thick
   // Flare the root into a pad narrower than the blade pitch. Loft it
   // into the same skin so removing one instance also removes its pad.
   const x=j<root?(u-.5)*(fan?.308:.094)-(fan?.035:.01):
    chord*((u-.5)*cos(twist)-camber*sin(twist))+(fan?.094:.025)*(t*t-.4)
   const z=j<root?(i<=us?1:-1)*.87*r1*sin(PI/count)*Math.pow(1-Math.abs(2*u-1)**6,.25):
    chord*((u-.5)*sin(twist)+camber*cos(twist))+hand*sweep*(t*t-.24*t)
   points.push(x,Math.sqrt(Math.max(.0001,r*r-z*z)),z)
   if(j<vs){
    const a=j*2*us+i,b=j*2*us+(i+1)%(2*us)
    index.push(a,b,a+2*us,b,b+2*us,a+2*us)
   }
  }
 }
 // Close both ends along the camber line, including the exposed fan tips.
 for(const end of [0,vs]){
  const first=end*2*us
  const cap=(a,b,c)=>index.push(first+a,first+(end?b:c),first+(end?c:b))
  for(let i=0;i<us;i++){
   if(i+1<us)cap(i,i+1,2*us-i-1)
   if(i>0)cap(i,2*us-i-1,2*us-i)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(index);g.computeVertexNormals()
 return g
}
function hardware(k){
 const metal=(color,metalness=.6,roughness=.28)=>{
  const m=k.mat(color,1,metalness,roughness);m.side=T.DoubleSide
  return m
 }
 const pearl=metal('#f5fbff',.28,.23),silver=metal('#b3c4d7',.72,.27),steel=metal('#577590',.69,.29),dark=metal('#162c48',.64,.24)
 const blue=metal('#105ded',.34,.22),deep=metal('#103890',.48,.22),titanium=metal('#80b5d5',.69,.24)
 const teal=metal('#0ebaaf',.48,.22),copper=metal('#ff992c',.58,.23),hot=metal('#e5470c',.48,.25)
 const glow=k.basic('#3ff9fd'),amber=k.basic('#ff9d2b')
 hot.emissive.set('#9c1900')
 const lathe=(p,m,outline,a=0,d=TAU)=>{
  // Keep the same angular sampling for mating shaft and disc surfaces.
  // A cut panel only needs the segments that span its surviving arc.
  const full=outline.every(([,r])=>r<=.6)?72:96
  const segments=Math.max(8,Math.ceil(full*d/TAU))
  const pts=outline.map(([x,r])=>new T.Vector2(r,x))
  const geo=new T.LatheGeometry(pts,segments,a-PI/2,d)
  geo.rotateZ(-PI/2)
  // Turned parts use solid finishes; neither the display nor the part
  // inspector samples a texture. Keep the original vertices and normals.
  geo.deleteAttribute('uv')
  if(outline.some(([,r])=>r===0))removePoleFaces(geo)
  return k.mesh(geo,m,[0,0,0],p)
 }
 const band=(p,m,x,r,w,dr=.008,a=0,d=TAU,slope=0)=>lathe(p,m,[
  [-w/2,0],[-w/2+.004,dr],[w/2-.004,dr],[w/2,0]
 ].map(([dx,h])=>[x+dx,r+dx*slope+h]),a,d)
 const trim=(p,m,profile,x,w,h,a=0,d=TAU)=>{
  const u=x-w/2,v=x+w/2
  const stations=[u,u+.004,...profile.map(q=>q[0]).filter(t=>t>u+.004&&t<v-.004),v-.004,v]
  return lathe(p,m,stations.map(t=>[t,radiusAt(profile,t)+(t===u||t===v?0:h)]),a,d)
 }
 const matrix=new T.Matrix4()
 const row=(p,x,r,geo,m,n,a=0,d=TAU)=>{
  const mesh=new T.InstancedMesh(geo,m,n)
  for(let j=0;j<n;j++){
   const angle=a+j*d/n
   mesh.setMatrixAt(j,matrix.makeRotationX(angle).setPosition(x,r*cos(angle),r*sin(angle)))
  }
  p.add(mesh);return mesh
 }
 // Three subdivisions per socket flat and twelve per thread turn.
 const screw=fastenerKit(k,silver,steel,.75)
 const pad=new T.CylinderGeometry(.033,.036,.016,8)
 let screwReady=false
 const bolts=(p,x,r,n,m,a=0,d=TAU)=>{
  // A flat spot face supports the whole washer on the sloping case.
  // Its top is r+.011, and the washer starts .008 screw radii above
  // the fastener origin. The pad projects .005 into the parent skin.
  const seats=row(p,x,r+.003,pad,steel,n,a+.5*d/n,d)
  seats.name='机匣螺钉座'
  const pair=new T.Group()
  screw(pair,[0,r+.011-.008*.024,0],.024,[0,1,0],r>1?'外涵机匣':'涡轮机匣',m)
  if(!screwReady){removePoleFaces(pair.children[0].geometry);screwReady=true}
  for(const mesh of pair.children){
   mesh.updateMatrix()
   const hw=new T.InstancedMesh(mesh.geometry,mesh.material,n)
   for(let j=0;j<n;j++){
    const angle=a+(j+.5)*d/n
    hw.setMatrixAt(j,matrix.makeRotationX(angle).setPosition(x,0,0).multiply(mesh.matrix))
   }
   p.add(hw)
   Object.assign(hw.userData,mesh.userData,{outward:[0,0,1]})
  }
 }
 const sections=[]
 const shell=(p,m,coords,a,d,edge=silver,seat)=>{
  // A strap seated on another panel needs a cut face but no duplicate
  // underside along that panel. Include any taper breaks in that face.
  const skin=lathe(p,m,seat?coords:[...coords,coords[0]],a,d)
  if(d<TAU-.0001){
   const cross=seat?coords.concat(seat.filter(([x])=>x>coords[0][0]&&x<coords.at(-1)[0]).reverse()):coords
   // Only the unnamed cut faces with a common parent, finish and pair
   // of angles are rigid together. Leave all named skins independent.
   let faces=sections.find(s=>s.p===p&&s.edge===edge&&s.a===a&&s.d===d)
   if(!faces){faces={p,edge,a,d,shapes:[]};sections.push(faces)}
   faces.shapes.push(new T.Shape(cross.map(([x,r])=>new T.Vector2(x,r))))
  }
  return skin
 }
 const finishCuts=()=>{
  for(const {p,edge,a,d,shapes} of sections)row(p,0,0,new T.ShapeGeometry(shapes),edge,2,a,2*d)
 }
 return {pearl,silver,steel,dark,blue,deep,titanium,teal,copper,hot,glow,amber,lathe,band,trim,row,bolts,shell,finishCuts}
}
function tracer(parent,path,count,speed,geometry,material,assembly){
 const object=new T.InstancedMesh(geometry,material,count)
 if(assembly)object.userData.assembly=assembly
 const matrix=new T.Matrix4()
 object.frustumCulled=false;parent.add(object)
 const point=new T.Vector3()
 const fn=t=>{
  for(let i=0;i<count;i++){
   const u=(t*speed+i/count)%1
   path.getPointAt(u,point)
   matrix.makeScale(2.45,1,1).setPosition(point)
   object.setMatrixAt(i,matrix)
  }
  object.instanceMatrix.needsUpdate=true
 }
 fn(0);return fn
}

export function buildEngine(k,[core,bypass,angle],step,preview=false){
 const {pearl,silver,steel,dark,blue,deep,titanium,teal,copper,hot,glow,amber,lathe,band,trim,row,bolts,shell,finishCuts}=hardware(k)
 const {group,tube,label,view}=k
 const center=group([.08,0,0])
 const intake=group(undefined,center),coldShell=group(undefined,center),front=group(undefined,center)
 const compressor=group(undefined,center),burn=group(undefined,center),turbine=group(undefined,center),duct=group(undefined,center)
 const low=group(undefined,front),lowComp=group(undefined,compressor),high=group(undefined,compressor)
 const highTurbine=group(undefined,turbine),lowTurbine=group(undefined,turbine),hotShell=group(undefined,center)
 const d=TAU-angle*PI/180,a=1.12+angle*PI/360
 // A swept vane extends to both sides of its local radial axis. Centre
 // the whole foil's angular envelope in one pitch so the first and last
 // fixed vanes clear the cut faces equally. A complete annulus keeps its
 // original indexing, and the rotating rows always span a full turn.
 const stator=(parent,x,geometry,material,nominal)=>{
  const count=Math.ceil(nominal*d/TAU)
  let start=a
  if(angle>0){
   const p=geometry.attributes.position
   let lo=Infinity,hi=-Infinity
   for(let i=0;i<p.count;i++){
    const phase=Math.atan2(p.getZ(i),p.getY(i))
    lo=Math.min(lo,phase);hi=Math.max(hi,phase)
   }
   start+=(d/count-lo-hi)/2
  }
  return row(parent,x,0,geometry,material,count,start,d)
 }
 const findPart=(node,name,note=parts[name])=>{
  node.userData.concept=name
  const dir={'进气唇口':[-1,0,0],'风扇':[-1,0,0],'外涵道':[0,1,0],'轴流压气机':[-1,0,0],'环形燃烧室':[0,-1,0],'双转子涡轮':[1,0,0],'尾喷管':[1,0,0]}
  piece(node,name,dir[name],parts[name])
  if(!preview)studyPart(node,name,note)
 }
 findPart(intake,'进气唇口');findPart(front,'风扇');findPart(coldShell,'外涵道')
 findPart(compressor,'轴流压气机','沿轴向找固定的静叶。动叶向内涵空气做功，静叶让气流转向、减速增压，再引向下一级或燃烧室。')
 findPart(burn,'环形燃烧室')
 findPart(turbine,'双转子涡轮','在两段转子前找固定的导向叶片。它们把高温燃气引向动叶，燃气推动两段转子，分别向高压轴和低压轴传递功率。')
 findPart(duct,'尾喷管')
 if(!preview){
  studyPart(lowComp,'低压压气机转子','在风扇后靠近轴心处找前几排动叶。低压轴同时带动风扇和这组动叶，进入内涵的空气在这里继续增压。')
  studyPart(high,'高压压气机转子','看燃烧室前的几排动叶。高压涡轮通过空心轴带动它们，进一步压缩内涵空气。绕行的外涵空气不经过这里。')
  studyPart(highTurbine,'高压涡轮转子','从燃烧室向后找第一排涡轮动叶。高温燃气推动叶片，轮盘把转矩传给高压空心轴，带动前方的高压压气机。')
  studyPart(lowTurbine,'低压涡轮转子','看靠近尾喷管的几排动叶。燃气经过高压涡轮后继续膨胀做功，低压轴把功率传回前端的风扇和低压压气机。')
 }
 hotShell.userData.concept='核心机机匣'
 piece(hotShell,'核心机机匣',[0,1,0],'机匣围绕压气机、燃烧室与涡轮的外侧。剖视时切去一段扇区，便于辨认核心流路。')
 if(!preview)studyPart(hotShell,hotShell.userData.part,hotShell.userData.assemblyNote)
 // Smooth inlet lip and layered fan case with a replaceable wear liner.
 const lip=[[-2.85,1.67],[-2.79,1.72],[-2.69,1.75],[-2.53,1.76]]
 const lining=[[-2.52,1.515],[-2.375,1.512],[-1.89,1.51]]
 const fanCase=[lip.at(-1),[-2.48,1.77],[-2.07,1.753],[-1.98,1.724]]
 const foreSeat=[-2.52,1.518],aftSeat=[-1.98,1.517]
 shell(intake,silver,[...lip.slice().reverse(),[-2.86,1.615],[-2.82,1.56],[-2.71,1.534],lining[0]],0,TAU)
 trim(intake,pearl,lip,-2.835,.016,.004)
 trim(intake,steel,lip,-2.62,.012,.008)
 const wear=shell(intake,dark,[...lining,[-1.89,1.514],aftSeat,foreSeat],0,TAU)
 wear.name='风扇耐磨衬层'
 // Both inner stripes stand proud towards the bore. Keep their bevels
 // upstream of the leading ends of the longitudinal liner strips.
 const linerParts=[wear,trim(intake,teal,lining,-2.497,.029,-.004),
  trim(intake,blue,lining,-2.46,.026,-.003),
  row(intake,-2.39,1.513,new T.BoxGeometry(.102,.007,.009),steel,166)]
 if(!preview)studyPart(linerParts,'风扇耐磨衬层','沿进气口内壁看深色衬层。衬层固定在机匣上，和叶尖之间留有窄缝。低压轴带动风扇时，叶尖能贴近内壁转动而不碰到它。')
 // A shallow relief between the two liner seats avoids coincident
 // faces. The inlet roll and casing meet at their common outer edge.
 shell(intake,deep,[...fanCase,aftSeat,[-1.99,1.52],[-2.51,1.521],foreSeat,[-2.52,1.752]],0,TAU)
 trim(intake,blue,fanCase,-2.367,.168,.012)
 trim(intake,teal,fanCase,-2.504,.024,.008)
 trim(intake,silver,fanCase,-2.205,.031,.008)
 const ribAngle=Math.atan2(fanCase[2][1]-fanCase[1][1],fanCase[2][0]-fanCase[1][0])
 const intakeRib=new T.BoxGeometry(.053,.011,.014).rotateZ(ribAngle)
 row(intake,-2.13,radiusAt(fanCase,-2.13)+.0035,intakeRib,titanium,90)
 const nacelle=[[-1.979,1.727],[-1.76,1.737],[-1.22,1.692],[-.6,1.61],[.14,1.52],[.72,1.397],[.76,1.358]]
 const bypassWall=[[-1.979,1.517],[-1.89,1.514],[-1.872,1.506],[-1.396,1.506],[-1.13,1.482],[.25,1.404],[.76,1.358]]
 shell(coldShell,pearl,[...nacelle,...bypassWall.slice(0,-1).reverse()],a,d,blue).name='外涵道壁'
 for(const [x,m,w] of [[-1.94,dark,.029],[-1.87,blue,.066],[-1.405,silver,.034],[-.77,deep,.019],[-.61,blue,.074],[.38,dark,.015],[.58,teal,.043]]){
  trim(coldShell,m,nacelle,x,w,.009,a,d).name='外涵道箍带'
 }
 bolts(coldShell,-1.51,radiusAt(nacelle,-1.51),Math.ceil(54*d/TAU),steel,a,d)
 // Removable nacelle panels, with two recessed latches and trim following
 // the radius of the tapered casing. Keep all segments in the visible arc.
 const panels=Math.max(1,Math.round(12*d/TAU))
 const latches=new T.InstancedMesh(new RoundedBoxGeometry(.128,.022,.052,1,.009),dark,2*panels)
 const tabs=new T.InstancedMesh(new T.BoxGeometry(.068,.009,.019),k.mat(0xffffff,1,.54,.24),2*panels)
 latches.name='外涵面板锁座';tabs.name='外涵面板锁舌'
 coldShell.add(latches,tabs)
 if(!preview)studyPart([latches,tabs],'外涵面板锁扣','看外壳上成对的锁座和锁舌。锁扣把检修面板固定在外涵道外侧。调大剖开角度只改变可见范围，两路流量保持不变。')
 const panelFace=[[-1.339,1.719],[-.893,1.661]]
 const pitchAngle=Math.atan2(1.661-1.719,.446),slope=new T.Matrix4().makeRotationZ(pitchAngle)
 const latchRadius=radiusAt(panelFace,-1.226)
 for(let i=0;i<panels;i++){
  const start=a+d*(i+.062)/panels,width=.876*d/panels
  shell(coldShell,i%3===0?silver:pearl,[...panelFace,[-.893,1.639],[-1.339,1.697]],start,width,steel).name='外涵检修面板'
  for(const [j,edge] of [.131,.869].entries()){
   const t=start+width*edge
   const seat=new T.Matrix4().makeRotationX(t).multiply(slope).setPosition(...at(-1.226,latchRadius,t))
   latches.setMatrixAt(2*i+j,seat.multiply(new T.Matrix4().makeTranslation(0,.006,0)))
   tabs.setMatrixAt(2*i+j,seat.multiply(new T.Matrix4().makeTranslation(0,.0155,0)))
   tabs.setColorAt(2*i+j,(i%3===0?copper:titanium).color)
  }
 }
 const vents=Math.ceil(42*d/TAU)
 const rib=new T.BoxGeometry(.21,.014,.035).rotateZ(Math.atan2(1.52-1.61,.74))
 row(coldShell,-.23,radiusAt(nacelle,-.23)+.005,rib,steel,vents,a+.5*d/vents,d).name='外涵道纵肋'
 if(angle>0){
  const pins=new T.InstancedMesh(new T.SphereGeometry(.017,12,7),titanium,24)
  pins.name='外涵道剖边定位钉'
  coldShell.add(pins)
  for(const [j,t] of [a,a+d].entries()){
   tube([-1.953,-1.39,-1.13,-.6,.14,.4,.64].map(x=>at(x,radiusAt(bypassWall,x)+.022,t)),.016,teal,coldShell)
   for(let i=0;i<12;i++){
    const x=-1.88+i*.21
    pins.setMatrixAt(j*12+i,new T.Matrix4().setPosition(...at(x,radiusAt(nacelle,x)-.023,t)))
   }
  }
 }
 // Independent rotor and outlet guide vanes. The latter do not rotate.
 const fanSeat=.385
 const fanRow=row(low,-2.08,0,airfoil(fanSeat,1.504,.515,1,.39,true,22),titanium,22)
 for(let j=0;j<22;j++)fanRow.setColorAt(j,new T.Color(j%2?'#c8dafb':'#f3ffff'))
 piece(fanRow,'大风扇叶片',[0,1,0],'弦长、扭转和掠角沿叶高变化。叶片在轮毂带动下旋转，使通过风扇的空气获得能量。')
 const nose=[[-2.755,0],[-2.755,.013],[-2.73,.108],[-2.62,.226],[-2.43,.319]]
 const barrel=lathe(low,dark,[...nose,[-2.292,fanSeat],[-2.136,fanSeat],[-2.14,fanSeat-.012],[-2.292,fanSeat-.012]])
 barrel.name='风扇前鼓筒'
 lathe(low,dark,[[-2,fanSeat-.012],[-2.004,fanSeat],[-1.934,fanSeat],[-1.86,.399],[-1.54,.345]])
 const spinner=[barrel,band(low,silver,-2.287,fanSeat,.01,.006),band(low,teal,-2.277,fanSeat,.01,.005)]
 const spiral=[]
 for(let j=0;j<=70;j++){
  const t=j/70,r=.03+.256*t
  const i=nose.findIndex(([,radius])=>radius>=r)
  const [x0,r0]=nose[i-1],[x1,r1]=nose[i]
  spiral.push(at(x0+(x1-x0)*(r-r0)/(r1-r0)-.006,r,t*TAU*1.37))
 }
 spinner.push(tube(spiral,.019,pearl,low))
 if(!preview)studyPart(spinner,'风扇整流锥','从进气口看中心的螺旋标记，它随风扇一起转动。锥面把迎面气流引向四周的叶片，空气通过风扇后再分成内外两路。')
 const guideMount=group(undefined,intake)
 if(!preview)studyPart(guideMount,'风扇出口导叶','固定的导叶位于风扇后方，调整进入外涵道的气流方向。观察它与转动的风扇之间的间隙。')
 // Both ends of the outlet vanes stay in the stationary guide frame.
 // The splitter carries the full root chord on a cylindrical land, even
 // when the core case expands away from the frame in the exploded view.
 const guideSeat=shell(guideMount,steel,[[-1.872,1.506],[-1.785,1.482],[-1.594,1.482],
  [-1.585,1.506],[-1.599,1.504],[-1.853,1.504]],a,d)
 guideSeat.name='风扇导叶支承环'
 const inletJoint=[-1.585,.894],inletBore=[-1.585,.782]
 shell(guideMount,blue,[[-1.826,.858],[-1.806,.884],[-1.78,.894],inletJoint,
  inletBore,[-1.708,.796],[-1.808,.833]],a,d).name='风扇导叶内支承环'
 piece(stator(guideMount,-1.683,airfoil(.894,1.482,.273,-1,.068),steel,31),'风扇出口导向叶片',[0,1,0],'固定的导叶接收风扇后方带旋转分量的气流。比较导叶和风扇的方向，留意动静叶之间的轴向间距。')
 // Each adjacent pair shares one annular joint. End the section faces
 // on those same planes so the exposed cut has no overlapping triangles.
 const burnerJoint=[.305,.936],burnerBore=[.305,.753+(.305+1.34)*.08/1.83]
 const turbineJoint=[1.095,.892],turbineBore=[1.095,.798]
 const compressorSkin=[inletJoint,[-1.46,.911],[-.84,.882],[-.13,.894],[.19,.92],burnerJoint]
 shell(hotShell,blue,[...compressorSkin,burnerBore,[-1.34,.753],inletBore],a,d,copper).name='压气机外壁'
 for(let j=0;j<8;j++)trim(hotShell,j%3?dark:silver,compressorSkin,-1.53+j*.246,.04,.014,a,d).name='压气机箍带'
 // The two shaft seats end between the last disc of each spool and the
 // first disc of the next. Use matching radial tessellation at each seat.
 const lpRadius=.139,hpRadius=.196
 const lp=piece(lathe(center,teal,[[-2.14,0],[-2.14,lpRadius],[2.284,lpRadius],[2.284,0]]), '低压轴',[-1,0,0],'内侧较长的轴把低压涡轮连接到风扇和低压压气机。两根同心轴能以不同转速旋转。')
 const hp=piece(lathe(center,copper,[[-1.09,.15],[-1.09,hpRadius],[1.35,hpRadius],[1.35,.15],[-1.09,.15]]),'高压空心轴',[1,0,0],'高压轴套在低压轴外，把高压涡轮连接到高压压气机，中间留出径向间隙。')
 lp.userData.concept='双转子涡轮';hp.userData.concept='双转子涡轮'
 if(!preview)for(const shaft of [lp,hp])studyPart(shaft,shaft.userData.part,shaft.userData.assemblyNote)
 // The annular web is thinner than both the shaft seat and the outer
 // rim. The flat seats retain the original shaft fit and drum stations.
 const disc=(owner,x,r,bore,material,fan=false)=>{
  const half=.066,profile=[[half,bore],[half,bore+.03],[.028,bore+.058],
   [.028,r-.069],[half,r-.044],[half,r-(fan?0:.007)]]
  if(!fan)profile.push([.059,r])
  const hub=lathe(owner,material,[...profile.map(([dx,y])=>[x-dx,y]),
   ...profile.reverse().map(([dx,y])=>[x+dx,y]),[x-half,bore]])
  hub.name=bore===lpRadius?'低压轮盘':'高压轮盘'
 }
 disc(low,-2.07,fanSeat,lpRadius,steel,true)
 lathe(lowComp,silver,[[-1.54,.345],[-1.499,.365]])
 // Build a rotating hub between adjacent discs, leaving a small axial
 // break where the two independently turning spools meet.
 const bridge=(owner,x,r,pitch,dr,end)=>lathe(owner,silver,[
  [x+.066,r],[x+pitch-(end?.076:.066),r+dr]
 ])
 // Each compressor shroud seats its fixed vane tips. Its upstream lip
 // follows the preceding rotor, closing the widening bypass over its tips.
 const shroud=(parent,x,tip,r,material)=>{
  const profile=parent===compressor?[
   [x-.187,tip+.009],[x-.183,tip+.015],[x-.02,tip+.015],[x-.012,r],
   [x+.012,r],[x+.041,tip+.006],[x+.041,tip],[x-.016,tip],[x-.052,tip+.009]
  ]:[[x-.016,tip],[x-.012,r],[x+.012,r],[x+.016,tip]]
  const skin=shell(parent,material,profile,a,d)
  if(parent===compressor)skin.name='压气机级间内衬'
 }
 for(let i=0;i<8;i++){
  const x=-1.433+i*.228,inner=.374+i*.014,outer=.738-i*.009
  const rotor=i<2?lowComp:high
  disc(rotor,x,inner+.031,i<2?lpRadius:hpRadius,i<2?deep:steel)
  if(i<7)bridge(rotor,x,inner,.228,.014,i===1)
  const stage=(i<2?'低压':'高压')+'压气机第 '+(i<2?i+1:i-1)+' 级'
  const count=23+i*2
  piece(row(rotor,x,0,airfoil(inner+.031,outer,.14,1,.036,false,count),i%3===1?deep:titanium,count),stage+'动叶',[0,1,0],'动叶随转子旋转，对气流做功。相邻静叶不随转子旋转。级数和翼型为示意。')
  band(rotor,i<2?teal:copper,x+.048,inner+.031,.017,.006)
  const note=i===7?'末级静叶引导气流并使它减速增压。沿气流方向看，空气离开这一排静叶后进入燃烧室。':'静叶对气流进行导向和扩压，为气流进入后一级调整方向。'
  piece(stator(compressor,x+.114,airfoil(inner+.043,outer,.101,-1,.015),i%2?silver:steel,25+i*2),stage+'静叶',[0,1,0],note)
  shroud(compressor,x+.114,outer,.753+(x+.114+1.34)*.08/1.83,blue)
 }

 // Annular combustion liner, injector bosses and low/high spool turbine rows.
 const burnerSkin=[burnerJoint,[.374,.965],[.933,.977],turbineJoint]
 shell(hotShell,silver,[...burnerSkin,turbineBore,[.4,.85],burnerBore],a,d,copper).name='燃烧室外壁'
 const liner=shell(burn,copper,[[.328,.641],[.382,.743],[.492,.805],[.974,.795],[1.05,.71],[1.019,.67],[.551,.683],[.396,.58]],a,d,hot)
 liner.name='燃烧室外衬'
 const innerProfile=[[.257,.474],[.355,.431],[.637,.464],[.93,.471],[1.147,.417]]
 const innerLiner=lathe(burn,hot,[...innerProfile,...innerProfile.map(([x,r])=>[x,r-.012]).reverse(),innerProfile[0]])
 innerLiner.name='燃烧室内衬'
 for(let j=0;j<6;j++){
  const x=.35+j*.137
  trim(hotShell,j%2?steel:dark,burnerSkin,x,.031,.024,a,d).name='燃烧室外箍'
  trim(burn,j%2?amber:copper,innerProfile,x,.068,.02).name='燃烧室内箍'
 }
 const nozzles=piece(row(burn,.508,.592,new T.CapsuleGeometry(.066,.189,5,9).rotateZ(PI/2),hot,18),'环形燃烧室喷嘴示意件',[0,1,0],'沿圆周布置的喷嘴向进入燃烧室的空气供入燃料。此处只标出位置，省略内部流道和喷雾细节。')
 const mounts=row(burn,.428,.588,new T.CylinderGeometry(.077,.077,.079,10).rotateZ(PI/2),copper,18)
 if(!preview)studyPart([nozzles,mounts],'燃烧室喷嘴','燃烧室前端的一圈喷嘴向内涵空气供入燃料，图中仅示意位置。入口读数只统计空气，因此总流量等于内涵与外涵流量之和。')
 for(let i=0;i<10;i++){
  const t=a+.045+d*i/10
  tube([at(.3,.938,t),at(.45,1.027,t),at(.828,1.037,t+.06),at(.97,.961,t+.13)],.02,i%2?copper:steel,hotShell)
 }
 const turbineSkin=[turbineJoint,[1.332,.923],[1.977,.956],[2.432,.914]]
 shell(hotShell,steel,[...turbineSkin,[2.432,.82],[1.251,.757],[1.127,.798],turbineBore],a,d,copper).name='涡轮机匣外壁'
 for(let i=0;i<5;i++){
  const x=1.226+i*.246,outer=.726+i*.014,inner=.413-i*.014
  const rotor=i<1?highTurbine:lowTurbine
  disc(rotor,x,inner+.04,i===0?hpRadius:lpRadius,steel)
  if(i<4)bridge(rotor,x,inner,.246,-.014,i===0)
  const stage=i===0?'高压涡轮':'低压涡轮第 '+i+' 级'
  const count=34-i*2
  piece(row(rotor,x,0,airfoil(inner+.04,outer,.157,-1,.035,false,count),i===0?copper:i%2?steel:silver,count),stage+'动叶',[0,1,0],'高温气流在涡轮动叶上做功，驱动同一根轴上的对应转子。')
  piece(stator(turbine,x-.115,airfoil(inner+.044,outer,.109,1,.018),titanium,31),stage+'导向叶片',[0,1,0],'在动叶前引导并加速燃气。这一排叶片与机匣固定，不随轴旋转。')
  shroud(turbine,x-.115,outer,i===0?.798:.757+(x-.115-1.251)*.063/1.181,i===0?hot:steel)
  // A flat land above the local taper supports one axial row of bolts.
  // Only the two bevels meet the skin, so the cut never shows a floating
  // strip or a ring buried in the widening part of the case.
  const u=x-.022,v=x+.106,ru=radiusAt(turbineSkin,u),rv=radiusAt(turbineSkin,v)
  const land=Math.max(ru,rv)+.013
  const lip=[[u,ru],[u+.01,land],[v-.007,land],[v,rv]]
  shell(hotShell,i===0?copper:deep,lip,a,d,silver,turbineSkin).name='涡轮机匣连接环'
  bolts(hotShell,x+.061,land,Math.ceil(35*d/TAU),silver,a,d)
 }
 // A stationary exhaust frame spans the annulus behind the last rotor.
 // The four streamlined stays meet cylindrical seats at both ends.
 const tail=shell(duct,dark,[[2.433,.914],[2.456,.948],[2.588,.913],[3.081,.803],[3.088,.767],[2.595,.82],[2.433,.82]],a,d,steel)
 tail.name='尾喷管外壁'
 lathe(duct,silver,[[2.412,.914+.02*.042/.455],[2.424,.947],[2.45,.966],[2.482,.948-.026*.035/.132]],a,d)
 band(duct,teal,2.54,.948-.084*.035/.132,.027,.009,a,d,-.035/.132)
 const ribs=Math.ceil(33*d/TAU)
 const ribRow=new T.InstancedMesh(new T.CylinderGeometry(.011,.011,Math.hypot(.476,.108),12),steel,ribs)
 const up=new T.Vector3(0,1,0),axis=new T.Vector3(),mount=new T.Matrix4(),turn=new T.Quaternion()
 for(let i=0;i<ribs;i++){
  const t=a+(i+.5)*d/ribs
  axis.set(.476,-.108*cos(t),-.108*sin(t)).normalize()
  turn.setFromUnitVectors(up,axis)
  ribRow.setMatrixAt(i,mount.makeRotationFromQuaternion(turn).setPosition(2.806,.868*cos(t),.868*sin(t)))
 }
 duct.add(ribRow)
 band(duct,silver,3.064,.803+.017*.11/.493,.032,.007,a,d,-.11/.493)
 const cone=lathe(duct,titanium,[[2.316,0],[2.316,.17],[2.30,.195],[2.30,.393],[2.323,.414],
  [2.469,.427],[2.595,.427],[2.73,.399],[3.197,.216],[3.45,.065],[3.466,0]])
 cone.name='排气尾锥'
 const pitch=PI/2,first=Math.ceil((a+.022)/pitch),last=Math.floor((a+d-.022)/pitch)
 const supports=last-first+1
 const stays=row(duct,2.513,0,airfoil(.427,.82,.109,0,0),steel,supports,pitch*first,pitch*supports)
 stays.name='尾锥支板'
 const plug=[cone]
 for(const [x,m,w] of [[2.622,steel,.044],[2.667,copper,.02]]){
  plug.push(band(duct,m,x,.427-(x-2.595)*.028/.135,w,.008,0,TAU,-.028/.135))
 }
 if(!preview){
  studyPart(plug,'排气尾锥','从尾部看中心逐渐收细的锥体。它和喷管外壁围成环形通道，核心机燃气从锥体四周排出，外涵气流在喷管外侧通过。')
  studyPart(stays,'尾锥支板','沿尾锥向外看连接喷管壁的支板。支板固定尾锥，燃气从板间通过。回放时对照前方的涡轮动叶，支板始终静止。')
 }
 finishCuts()
 const flow=group(undefined,center),advance=[]
 const outerAir=['外涵气流','这股空气经过风扇后绕过核心机，直接向后排出。外涵质量流量等于内涵质量流量乘以涵道比。']
 const coreAir=['内涵进气','靠近轴线的空气进入压气机，增压后送入燃烧室。入口总空气流量等于内外两路流量之和。']
 const exhaust=['核心机燃气','燃烧后的高温气体通过涡轮做功，随后经尾喷管排出。示踪点的移动速度不能用来计算推力。']
 const tracers=new Map()
 const path=(route,points,count,shade,velocity,width=.022)=>{
  // Keep transparent routes separate for depth sorting. Their dots can
  // follow the tube's own arc-length table instead of rebuilding a path.
  if(!tracers.has(route))tracers.set(route,{dots:new T.SphereGeometry(width,8,5),paint:k.basic(shade,.91),ink:k.basic(shade,.36)})
  const {dots,paint,ink}=tracers.get(route)
  const line=tube(points,.012,ink,flow)
  if(!preview)studyPart(line,...route)
  advance.push(tracer(flow,line.geometry.parameters.path,count,velocity,dots,paint,line.userData.assembly))
 }
 for(const t of [.27,1.14,2.07,3.02]){
  const exterior=[[-3.594,1.23],[-2.12,1.208],[-1.337,1.146],[.607,1.153],[1.32,1.196],[2.81,1.216],[3.568,1.18]]
  path(outerAir,exterior.map(([x,r])=>at(x,r,t)),6+bypass,'#028cd3',.21,.032)
 }
 for(const t of [.6,1.35,2.22]){
  path(coreAir,[[-3.559,.72],[-2.136,.597],[-1.446,.573],[.1,.579],[.35,.562]].map(([x,r])=>at(x,r,t)),6,'#0bcec6',.238)
  path(exhaust,[[.38,.567],[1.111,.591],[1.84,.614],[2.66,.595],[3.602,.552]].map(([x,r])=>at(x,r,t)),7,'#ff7123',.375,.03)
 }
 let animatedFlow=!preview&&angle>0&&step!==1,spread=0
 const setFlow=enabled=>{animatedFlow=enabled;flow.visible=enabled&&spread===0}
 const split=value=>{
  spread=value
  intake.position.x=-.71*value;front.position.x=-.44*value
  coldShell.position.x=-.31*value;compressor.position.x=-.128*value
  burn.position.x=.145*value;turbine.position.x=.461*value;duct.position.x=1.043*value
  // The outlet stator remains aft of the fan as the intake translates.
  // Open the casing around the spool, keeping the annulus concentric.
  guideMount.position.x=.582*value
  hotShell.scale.set(1,1+.21*value,1+.21*value)
  center.scale.setScalar(1-.157*value)
  flow.visible=spread===0&&animatedFlow
 }
 const advanceAt=seconds=>{
  low.rotation.x=lowComp.rotation.x=lowTurbine.rotation.x=-seconds*1.07
  high.rotation.x=highTurbine.rotation.x=-seconds*1.642
  lp.rotation.x=low.rotation.x;hp.rotation.x=high.rotation.x
  if(flow.visible)advance.forEach(fn=>fn(seconds))
 }
 setFlow(animatedFlow)
 if(!preview){
  const {outer,total}=massBalance(core,bypass)
  label(step===3?'总计 '+total+' kg/s':'风扇',[-2.395,1.14,.737],'#8cddff',front).pin=[-58,-33]
  if(angle===0){
   label('点选外壳查看内部',[-.693,.819,1.286],'#79c6ff',coldShell)
  }else if(step===1){
   label('轴流压气机',[-.735,.304,.613],'#78edff',compressor)
   label('燃烧室',[.655,.325,.522],'#ffcb8a',burn)
   label('涡轮',[1.657,.546,.412],'#90dcfd',turbine)
  }else{
   label('外涵 · '+outer+' kg/s',[.202,1.077,.535],'#93d9ff',coldShell)
   label('内涵 · '+core+' kg/s',[1.522,.041,.623],'#ffa67d',turbine)
  }
  k.bind(coldShell,2,angle?0:180);k.bind(hotShell,2,angle?0:180)
  view([-.7,-.175,-.27,-.57][step],[.22,.167,.218,.163][step],.977)
 }
 k.tick(u=>advanceAt((step+u)*8))
 return {center,split,setFlow,advanceAt,components:[intake,front,coldShell,compressor,burn,turbine,duct],low,high,lowComp,highTurbine,lowTurbine}
}
export const propulsionModels={turbofan:buildEngine}


export const parts={
 进气唇口:'圆滑的进气口把来流引向风扇，外缘围住内部叶片。',
 风扇:'大直径风扇使空气加速。通过风扇后，一部分空气进入核心机，其余进入外涵道。',
 外涵道:'沿进气方向看，风扇后的环形间隙把一部分空气引向核心机外侧。它绕过燃烧室直接向后排出，外涵流量与核心流量之比就是涵道比。',
 轴流压气机:'转子对空气做功，静子调整气流方向并减速增压，多级配合提高总压。',
 环形燃烧室:'压缩空气与燃料混合燃烧，燃气温度升高，流向后方涡轮。',
 双转子涡轮:'高、低压涡轮分别向两套转子提供轴功，转子的角速度可以不同。',
 尾喷管:'燃气在喷管中膨胀加速，向后排出。图中显示的是分排气方案。'
}
