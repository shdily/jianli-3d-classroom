// Original illustrative inline four. X is the crank axis, Y the bore axis.
// Bearing centres and piston wrist pins are constrained by the same crank radius
// and rod length at every angle. No sampled animation or external model.
import * as T from 'three'
import {batchRigidParts} from './batches.js'
import {fastenerKit,markPiece as piece} from './fasteners.js'
import {studyPart} from './study-part.js'
import {texture} from './primitives.js'
import {ignition,strokeAt,pistonState} from './motor.js'
const {PI,sin,cos}=Math,TAU=2*PI,cy=-1.097,cr=.431,link=1.043
const origin=[0,0,0],up=new T.Vector3(0,1,0)
const xOf=i=>(i-1.5)*1.019
export const parts={
 缸盖和凸轮轴:'凸轮轴控制气门的开闭。曲轴每转两圈，凸轮轴转一圈，配合四个冲程。',
 气缸体:'缸套约束活塞沿轴线往复，缸体把作用力传给主轴承座。转到背面，沿纵向筋和斜筋看气缸间如何相互支撑。',
 活塞与活塞环:'活塞接收气体压力，环带帮助密封。缸内两个止点之间的距离就是行程。',
 连杆:'小头接活塞销，大头接曲柄销。连杆长度不变，把活塞往复运动与曲轴转动联系起来。',
 曲轴:'曲柄销偏离旋转轴线，以此形成力臂。两端气缸的活塞同向，中间两个与它们反向。',
 正时传动:'标出的轮系保持曲轴和两根凸轮轴的相位关系。下轮转两圈，上轮各转一圈。',
 进气歧管:'进气歧管把来流分送到不同的进气道，与相应的气门开闭配合。',
 排气歧管:'金属支管汇集排出的气体。剖面模式暂时移除近侧汇管，便于观察活塞。',
 飞轮:'飞轮与曲轴同转，通过储存和释放转动动能，减小各冲程引起的转速波动。',
 发电机:'附件从曲轴获得机械能。这里仅显示外形和传动轮，不模拟发电电路。',
 油底壳:'从底部看，壳体下凹处收集回流的润滑油，平行凸筋提高薄壁刚度并增加散热面积。外围法兰和垫片共同形成密封边界。'
}
function finish(k){
 const metal=(color,metalness=.64,roughness=.26)=>{
  const m=k.mat(color,1,metalness,roughness);m.side=T.DoubleSide;return m
 }
 const paint=(color)=>new T.MeshPhysicalMaterial({color,metalness:.23,roughness:.255,clearcoat:.51,clearcoatRoughness:.215})
 const black=metal('#101b2a',.4,.31),dark=metal('#2a3749',.52,.34),gun=metal('#53667e',.75,.287)
 const steel=metal('#a8bad1',.74,.214),alloy=metal('#d6e4ef',.72,.229),white=metal('#ebf4ff',.49,.247)
 const chrome=metal('#cedfeb',.876,.157),tint=metal('#557a9a',.63,.182),graphite=metal('#243045',.28,.42)
 const blue=paint('#116fe6'),red=paint('#ea3726'),crimson=metal('#911f19',.34,.36)
 const brass=metal('#f5ae36',.56,.218),bronze=metal('#cc8024',.52,.26),copper=metal('#ff7628',.48,.26)
 const slate=paint('#173f75'), peacock=metal('#04969c',.44,.25),bronzeLine=metal('#a45514',.46,.34),enamel=metal('#edf4ff',.33,.22)
 const ice=k.basic('#49f4ff'),fire=k.basic('#ff941e'),ink=k.basic('#172845')
 return {slate,peacock,bronzeLine,enamel,black,dark,gun,steel,alloy,white,chrome,tint,graphite,blue,red,crimson,brass,bronze,copper,ice,fire,ink}
}
// All fillets use the same two bevel segments and one flat span per axis.
// Keep the indexed 5 x 5 face grid, including its separate UV seams. Signs,
// unit normals and angular offsets are independent of the final dimensions.
function roundedBoxes(){
 const segments=5,inset=.5/segments
 const grid=new T.BoxGeometry(1,1,1,segments,segments,segments)
 const {position,normal,uv}=grid.attributes
 const offsets=[],arcs=[]
 const dir=new T.Vector3(),n=new T.Vector3(),projected=new T.Vector3()
 for(let i=0;i<position.count;i++){
  dir.fromBufferAttribute(normal,i)
  n.fromBufferAttribute(position,i)
  for(const axis of ['x','y','z'])n[axis]-=inset*Math.sign(n[axis])
  n.normalize()
  offsets.push(n.x,n.y,n.z)
  normal.setXYZ(i,n.x,n.y,n.z)
  // Project onto each face's U and V axes, preserving the direction of
  // the original box mapping on mirrored faces.
  const u=dir.x?2:0,v=dir.y?2:1
  for(const axis of [u,v]){
   projected.copy(n).setComponent(axis===u?v:u,0).normalize()
   const angle=1-projected.angleTo(dir)/(PI/4)
   const positive=n.getComponent(axis)>0
   const flip=positive===(uv.array[arcs.length]>.5)
   arcs.push({axis,angle,positive,flip})
  }
 }
 return (size,radius)=>{
  const r=Math.min(radius,Math.min(...size)/2),arc=PI*r/2
  const half=size.map(s=>s/2-r),ratio=half.map(h=>arc*.5/(arc+2*h))
  const flat=half.map(h=>2*h/(arc+2*h))
  const g=grid.clone(),p=g.attributes.position.array,t=g.attributes.uv.array
  for(let i=0;i<p.length;i++)p[i]=Math.sign(p[i])*half[i%3]+offsets[i]*r
  for(let i=0;i<t.length;i++){
   const {axis,angle,positive,flip}=arcs[i],a=ratio[axis]
   const value=positive?angle*a:flat[axis]+a+a*(1-angle)
   t[i]=flip?1-value:value
  }
  return g
 }
}
function components(kit){
 const k=Object.create(kit)
 const geos=new Map()
 const geometry=(key,make)=>{
  if(!geos.has(key))geos.set(key,make())
  return geos.get(key)
 }
 const rounded=roundedBoxes()
 k.soft=(size,m,p,g,r=.055)=>k.mesh(geometry('soft'+[...size,r],()=>rounded(size,r)),m,p,g)
 // Share straight stock across sizes in the existing rigid-part batches.
 // Scale on local axes before rotating, keeping every original facet and UV.
 const box=new T.BoxGeometry()
 k.box=(size,m,p,g)=>{
  const o=k.mesh(box,m,p,g)
  o.scale.fromArray(size)
  return o
 }
 const sides=r=>r<.045?16:r<.12?28:r<.26?40:48
 const cylinder=(r,h,n,r2=r)=>geometry('c'+[r,h,n,r2],()=>new T.CylinderGeometry(r,r2,h,n))
 const turned=(g,p,r,h,m,axis='y',n=sides(r),r2=r)=>{
  const o=k.mesh(cylinder(r,h,n,r2),m,p,g)
  if(axis==='x')o.rotation.z=-PI/2
  if(axis==='z')o.rotation.x=PI/2
  return o
 }
 const cyl=(g,p,r,h,m,axis,n=sides(r))=>{
  const o=turned(g,p,1,1,m,axis,n)
  o.scale.set(r,h,r)
  return o
 }
 const rim=(g,p,r,w,m,axis='x')=>{
  // Keep the large flywheel lips smooth. The many smaller rings are
  // sampled in proportion to their circumference, in multiples of four.
  const steps=r<.12?24:r<.24?32:r<.45?48:64
  const geo=geometry('r'+[r,w],()=>new T.TorusGeometry(r,w,r<.24&&w<.02?6:8,steps))
  const o=k.mesh(geo,m,p,g)
  if(axis==='x')o.rotation.y=PI/2
  if(axis==='y')o.rotation.x=PI/2
  return o
 }
 const repeat=(g,geo,m,count,locate)=>{
  const obj=new T.InstancedMesh(geo,m,count)
  for(let j=0;j<count;j++){
   const angle=TAU*j/count
   obj.setMatrixAt(j,locate(angle,j))
  }
  g.add(obj);return obj
 }
 const circular=(g,x,y,z,r,n,size,m)=>{
  const scale=new T.Vector3(...size)
  return repeat(g,box,m,n,t=>new T.Matrix4().makeRotationX(t).scale(scale).setPosition(x,y+r*cos(t),z+r*sin(t)))
 }
 const palette=finish(k)
 // Eighteen positions around each bolt, three per hexagonal socket face.
 // All ten turns of the original helical thread are retained.
 const screw=fastenerKit(k,palette.alloy,palette.gun,.75)
 const annulus=(parent,pos,inner,outer,height,mat,gap=0)=>{
  const h=height/2
  const edge=[[inner,-h],[outer-.004,-h],[outer,-h+.004],[outer,h-.004],[outer-.004,h],[inner,h],[inner,-h]]
  const geom=geometry('ann'+[inner,outer,height,gap],()=>{
   const g=new T.LatheGeometry(edge.map(([x,y])=>new T.Vector2(x,y)),56,gap/2,TAU-gap)
   if(gap)closeRingEnds(g,edge,gap,inner,outer,h)
   return g
  })
  return k.mesh(geom,mat,pos,parent)
 }
 const conduit=(parent,key,x,path,r,m)=>{
  const geo=geometry(key,()=>new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),
   Math.max(16,path.length*3),r,8))
  return k.mesh(geo,m,[x,0,0],parent)
 }
 // The firing lesson shares this drive. Keep the workshop's concept and
 // individual part IDs intact while carrying the notes into both lessons.
 const group=(id,parent,p)=>{
  const o=k.group(p,parent)
  o.userData.concept=id
  return studyPart(o,id,parts[id])
 }
 return {k,geometry,...palette,cyl,turned,cylinder,rim,repeat,circular,screw,group,annulus,conduit}
}

// The two half skirts meet on the Z axis. At either side of the wrist
// pin the bore continues inwards as a boss, leaving the centre for the rod.
function skirtGeometry(){
 const points=[],index=[],inner=.316,outer=.393,bore=.084,boss=.111
 const strip=(a,b,flip)=>{
  const start=points.length/3
  for(let i=0;i<a.length;i++){
   points.push(...a[i],...b[i])
   if(i===0)continue
   const j=start+2*i
   if(flip)index.push(j-2,j-1,j,j-1,j+1,j)
   else index.push(j-2,j,j-1,j-1,j,j+1)
  }
 }
 for(const side of [-1,1]){
  const arc=(r,hole)=>{
   const a=Math.asin(hole/r),edge=PI/2-a
   const xs=[]
   for(let j=-30;j<=30;j++){
    const z=Math.abs(j)<=16?hole*sin(j*PI/32):Math.sign(j)*r*sin(a+edge*(Math.abs(j)-16)/14)
    const x=side*Math.sqrt(Math.max(0,r*r-z*z))
    const y=Math.abs(j)>=16?0:hole*cos(j*PI/32)
    xs.push([x,y,z])
   }
   return xs
  }
  const inside=arc(inner,boss),outside=arc(outer,bore)
  for(const sign of [-1,1]){
   const edge=sign<0?-.1585:.117
   const end=arc=>arc.map(([x,,z])=>[x,edge,z])
   const flank=arc=>arc.map(([x,y,z])=>[x,sign*y,z])
   const reverse=side*sign>0
   strip(flank(outside),end(outside),reverse)
   strip(flank(inside),end(inside),!reverse)
   strip(end(outside),end(inside),reverse)
   const hole=flank(outside).slice(14,47),hub=flank(inside).slice(14,47)
   const face=arc=>arc.map(([,y,z])=>[side*.107,y,z])
   strip(hole,face(hole),!reverse)
   strip(face(hole),face(hub),!reverse)
   strip(face(hub),hub,!reverse)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(index);g.computeVertexNormals()
 return g
}

// A partial lathe leaves two open cross sections. Give each cut its own
// flat normal while keeping the actual expansion gap clear.
function closeRingEnds(g,edge,gap,inner,outer,h){
 const {position,normal,uv}=g.attributes
 const xyz=[...position.array],normals=[...normal.array],tex=[...uv.array],index=[...g.index.array]
 for(const side of [-1,1]){
  const a=side<0?gap/2:TAU-gap/2,first=xyz.length/3
  for(const [r,y] of edge.slice(0,-1)){
   xyz.push(r*sin(a),y,r*cos(a))
   normals.push(side*cos(a),0,-side*sin(a))
   tex.push((r-inner)/(outer-inner),.5+y/(2*h))
  }
  for(let j=first+1;j<xyz.length/3-1;j++){
   if(side<0)index.push(first,j,j+1)
   else index.push(first,j+1,j)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 g.setIndex(index)
}

const ringCenters=[.154,.186,.217],ringHeight=.023,halfGroove=ringHeight/2+.002
const bandFloor=ringCenters[0]-halfGroove,bandTop=ringCenters[2]+halfGroove
function ringBand(){
 // Turn both separating lands and all three groove roots in a single
 // section. Each flank clears the ring by .002, as does the root radius.
 const section=[[0,bandFloor],[.370,bandFloor],[.371,bandFloor+.001]]
 for(let i=1;i<ringCenters.length;i++){
  const lo=ringCenters[i-1]+halfGroove,hi=ringCenters[i]-halfGroove
  // Split the normals at each square inside corner.
  const lower=[.371,lo],upper=[.371,hi]
  section.push(lower,lower,[.395,lo],[.396,lo+.001],[.396,hi-.001],[.395,hi],upper,upper)
 }
 section.push([.371,bandTop-.001],[.370,bandTop],[0,bandTop])
 const g=new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x,y)),56)
 // Omit zero-area strips at the normal splits and the two centre poles.
 const indices=[],n=section.length
 for(let i=0;i<56;i++)for(let j=0;j<n-1;j++){
  if(section[j]===section[j+1])continue
  const a=i*n+j,b=a+n
  if(j>0)indices.push(a,b,a+1)
  if(j<n-2)indices.push(b+1,a+1,b)
 }
 g.setIndex(indices)
 return g
}

function powertrain(c,base){
 const {k,cyl,rim,steel,alloy,gun,white,dark,black,brass,bronze,chrome,copper,group,screw}=c
 const shaft=piece(group('曲轴',base,[0,cy,0]),'曲轴总成',[0,-1,0],parts.曲轴)
 const cycles=[]
 const gasColors=['#08ade6','#4340e9','#ff8a14','#ce5b55']
 for(let j=0;j<5;j++){
  const x=(j-2)*1.019
  cyl(shaft,[x,0,0],.144,.391,alloy,'x')
  const journal=c.annulus(base,[x,cy,0],.146,.183,.179,dark)
  journal.rotation.z=PI/2
  piece(journal,'第 '+(j+1)+' 道主轴瓦示意环',[0,0,1],'主轴瓦安装在轴承座内，支承旋转的主轴颈。用整环标出滑动界面，省略分半结构和油膜。')
  for(const side of [-1,1])rim(shaft,[x+side*.111,0,0],.142,.013,brass)
 }
 for(let i=0;i<4;i++){
  const x=xOf(i),angle0=ignition.indexOf(i+1)*PI
  const pair=k.group([x,0,0],shaft);pair.rotation.x=-angle0
  const pin=[cyl(pair,[0,cr,0],.121,.66,chrome,'x')]
  for(let side of [-1,1]){
   const tx=.276*side
   const cheek=k.group([tx,0,0],pair)
   // Counterweights are opposite each eccentric journal.
   const s=new T.Shape()
   // Keep the crown of the web below the lower edge of the half liner
   // throughout its sweep, including the outboard bevel of each cheek.
   s.moveTo(-.155,.429);s.quadraticCurveTo(-.151,.568,0,.576);s.quadraticCurveTo(.158,.568,.158,.429)
   s.lineTo(.208,.011);s.lineTo(.331,-.297);s.quadraticCurveTo(0,-.524,-.331,-.297);s.lineTo(-.211,.004);s.closePath()
   const plate=k.mesh(c.geometry('cheek',()=>new T.ExtrudeGeometry(s,{depth:.124,bevelThickness:.013,bevelSize:.012,bevelSegments:3})),c.slate,[0,0,0],cheek)
   plate.rotation.y=PI/2;plate.position.x=-.062
   for(const z of [-.135,.135]){
    cyl(cheek,[0,-.228,z],.069,.16,steel,'x',28)
    cyl(cheek,[0,-.228,z],.046,.165,dark,'x',24)
   }
   for(const face of [-1,1]){
    const xx=.078*face
    k.soft([.012,.234,.097],gun,[xx,.20,0],cheek,.006)
    k.soft([.014,.176,.033],alloy,[xx,.205,0],cheek,.005)
    for(const z of [-.135,.135])rim(cheek,[xx,-.228,z],.068,.006,chrome)
   }
   cyl(cheek,[0,cr,0],.124,.16,bronze,'x')
   // The flat thrust face starts 0.001 beyond the rotating rod bearing
   // and ends at the journal shoulder. A round bead would enter its bore.
   const face=c.annulus(pair,[side*.19,cr,0],.122,.135,.012,brass)
   face.rotation.z=PI/2
   face.name='曲柄销止推面'
   pin.push(face)
  }
  studyPart(pin,'曲柄销','看连杆大头内的横销。销心绕曲轴轴线画圆，从最高点转半圈到最低点，活塞随之走完一个冲程，行程等于偏心距的两倍。')
  const tag=(kind)=>String(i+1)+' 号缸'+kind
  const piston=piece(group('活塞与活塞环',base,[x,0,0]),tag('活塞体'),[0,1,0],parts.活塞与活塞环)
  // A hollow skirt allows the connecting rod to swing about the wrist
  // pin. The crown remains closed above the small end.
  k.mesh(c.geometry('skirt',skirtGeometry),steel,origin,piston).name='活塞裙与销座'
  c.annulus(piston,[0,.12875,0],.316,.396,.0235,chrome)
  k.mesh(c.geometry('ringBand',ringBand),gun,origin,piston).name='活塞环槽'
  for(const [y,r,len,m] of [[(bandTop+.266)/2,.399,.266-bandTop,white],[.269,.366,.008,dark],[.275,.291,.009,alloy]]){
   cyl(piston,[0,y,0],r,len,m)
  }
  for(const [n,y] of ringCenters.entries()){
   const ring=c.annulus(piston,[0,y,0],.373,.41,ringHeight,n?alloy:brass,.064)
   ring.rotation.y=n*TAU/3
   piece(ring,tag(['油环','第二道气环','第一道气环'][n]),[0,1,0],n?'开口环装在活塞环槽中，帮助限制高压气体沿间隙泄漏。各环开口角度为示意。':'油环帮助调节留在缸壁上的润滑油量。组合结构和回油通道从略。')
  }
  // The wrist pin is parallel to the crank. The rod pivots in the YZ plane.
  const wrist=c.annulus(piston,[0,0,0],.046,.081,.789,brass)
  wrist.rotation.z=PI/2
  piece(wrist,tag('活塞销'),[1,0,0],'穿过活塞和连杆小头，轴线与曲轴平行。连杆能绕这根销摆动，活塞仍沿气缸轴线移动。')
  studyPart(wrist,'活塞销',wrist.userData.assemblyNote)
  for(const side of [-1,1])rim(piston,[side*.389,0,0],.094,.008,dark)
  for(const t of [-.15,-.127])rim(piston,[0,t,0],.387,.009,white,'y')
  for(const [y,mat] of [[.125,c.slate],[.108,chrome],[.093,white]])rim(piston,[0,y,0],.393,.0055,mat,'y')
  // Small oil return drillings are shaded inserts on this teaching section.
  for(let n=0;n<10;n++){
   const ang=TAU*n/10
   const hole=cyl(piston,[.394*sin(ang),.067,.394*cos(ang)],.011,.009,gun,'z',12)
   hole.quaternion.setFromUnitVectors(up,new T.Vector3(sin(ang),0,cos(ang)))
  }
  const rod=piece(group('连杆',base,[x,0,0]),tag('连杆'),[0,0,1],parts.连杆)
  c.annulus(rod,origin,.145,.199,.359,brass).rotation.z=PI/2
  const bearing=c.annulus(rod,origin,.122,.145,.366,bronze)
  bearing.rotation.z=PI/2
  piece(bearing,tag('连杆轴瓦示意环'),[1,0,0],'位于曲柄销和连杆大头之间。用整环示意滑动配合，省略上下两片之间的接缝。')
  studyPart(bearing,'连杆轴瓦','连杆大头内的轴瓦随连杆摆动，曲柄销能在瓦内相对转动。做功时连杆通过轴瓦把力传给曲柄销。整环省略了分片接缝。')
  c.annulus(rod,[0,link,0],.082,.135,.187,alloy).rotation.z=PI/2
  const outline=new T.Shape()
  outline.moveTo(-.113,.173);outline.lineTo(-.063,.293);outline.lineTo(-.051,.875);outline.lineTo(-.078,.932)
  outline.lineTo(.078,.932);outline.lineTo(.051,.875);outline.lineTo(.063,.293);outline.lineTo(.113,.173);outline.closePath()
  k.mesh(c.geometry('rod',()=>new T.ExtrudeGeometry(outline,{depth:.12,bevelThickness:.013,bevelSize:.011,bevelSegments:3})),bronze,[0,0,-.06],rod)
  for(const s of [-1,1]){
   k.soft([.082,.686,.017],c.bronzeLine,[0,.562,s*.075],rod,.008)
   k.soft([.038,.615,.019],copper,[0,.57,s*.078],rod,.008)
  }
  for(let side of [-1,1]){
   k.soft([.033,.792,.161],brass,[.078*side,.558,0],rod,.014)
   k.soft([.147,.163,.1],brass,[0,.011,.201*side],rod,.025)
   // Seat the heads on the cap side. At about 33° after top dead centre
   // top-facing heads would sweep through the lower edge of the sleeve.
   screw(rod,[0,-.0705,.201*side],.043,[0,-1,0],tag('连杆盖'),gun,false,'连接连杆体与大头盖，预紧使两者夹紧。这里用简化的轴瓦和盖板表示配合位置。')
  }
  for(const s of [-1,1])rim(rod,[s*.178,0,0],.179,.008,chrome)
  piece(k.soft([.221,.044,.248],alloy,[0,-.178,0],rod,.012),tag('连杆盖示意件'),[0,-1,0],'连杆大头分合面的下侧。此处用单独的盖板示意，实际曲柄销周围的轮廓随发动机设计而异。')
  const gas=studyPart(k.group([x,.71,0],base),'缸内气体','色块高度随活塞升降而变化。橙色表示做功冲程，其余颜色区分进气、压缩和排气，不表示实测温度。')
  const mix=new T.MeshBasicMaterial({color:0x4b97ff,transparent:true,opacity:.33,side:T.DoubleSide,depthWrite:false})
  c.turned(gas,[0,-.5,0],.394,1,mix)
  const light=k.glow([0,-.54,.262],'#ff710c',.74,gas)
  const glow=k.glow([0,-.231,.331],'#ffdc80',.635,gas)
  const update=theta=>{
   const {phase,stroke}=strokeAt(theta,i+1)
   const state=pistonState(theta-angle0)
   piston.position.y=cy+state.pin
   rod.position.set(x,cy+state.y,state.z)
   rod.rotation.x=-Math.asin(state.z/link)
   gas.scale.y=Math.max(.01,.710-(piston.position.y+.2795))
   mix.color.set(gasColors[stroke]);mix.opacity=stroke===2?.49:stroke===3?.155:.269
   light.visible=glow.visible=stroke===2
   const v=sin(phase-TAU)
   light.material.opacity=.47+.42*v
   glow.material.opacity=.68
  }
  cycles.push({update,gas,rod,piston,pair})
 }
 return {shaft,cycles}
}
// The split casting withdraws rearwards, so the five seats must be open
// towards +Z. These arcs have exactly the pitch and phase of the bearings.
function bearingSeat(c,parent,x,end){
 const depth=end?.201:.137,front=end?.5015:.081
 const seat=c.geometry('main-seat'+depth,()=>{
  const s=new T.Shape()
  s.moveTo(-front,.183)
  for(let i=0;i<=28;i++)s.lineTo(.183*sin(i*PI/28),.183*cos(i*PI/28))
  s.lineTo(-front,-.183)
  s.lineTo(-front,-.284)
  s.quadraticCurveTo(-front,-.332,.031-front,-.332)
  s.lineTo(.352,-.332);s.lineTo(.721,-.174);s.lineTo(.721,.26)
  s.lineTo(.418,.441);s.lineTo(-front,.441);s.closePath()
  const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:4})
  g.translate(0,0,-depth/2)
  return g
 })
 const web=c.k.mesh(seat,end?c.gun:c.dark,[x,cy,0],parent)
 web.rotation.y=PI/2
 web.name='主轴承座剖面'
 for(const dy of [-.252,.252]){
  c.cyl(parent,[x,cy+dy,front+.008],.052,.016,c.steel,'z',20)
  c.cyl(parent,[x,cy+dy,front+.023],.035,.014,c.gun,'z',6)
 }
}

function casting(c,base){
 const {k,cyl,rim,white,dark,black,graphite,steel,gun,alloy,tint,crimson,red,blue,bronze,chrome,brass,group,screw}=c
 const body=piece(group('气缸体',base),'缸体剖视件',[0,0,-1],parts.气缸体)
 const lid=piece(group('气缸体',base),'缸体观察面',[0,0,1],'为观察活塞而单独显示的近侧剖示面，实际缸体通常没有这样的开口。')
 const pan=piece(group('油底壳',base),'油底壳',[0,-1,0],parts.油底壳)
 // The front casting is removable, the rear half contains the four bores.
 // Keep the fixed casting outside the cylinder liner, then step it back
 // around the swept volume of the big ends and crank counterweights.
 k.soft([4.404,1.133,.318],gun,[0,.154,-.605],body,.074)
 k.soft([4.448,1.367,.168],dark,[0,-1.096,-.805],body,.063)
 const shell=new T.CylinderGeometry(.434,.434,1.2805,54,1,true,PI/2,PI)
 const liner=new T.CylinderGeometry(.42,.42,1.26,54,1,true,PI/2,PI)
 for(const y of [-1.625,-.495])k.soft([4.371,.079,.079],gun,[0,y,-.89],body,.021)
 for(const y of [-.309,.511])k.soft([4.292,.048,.063],steel,[0,y,-.767],body,.018)
 for(let i=0;i<5;i++){
  const x=(i-2)*1.019
  k.soft([.122,1.118,.081],gun,[x,-1.066,-.89],body,.024)
  k.soft([.082,.889,.064],alloy,[x,.111,-.769],body,.015)
  for(const y of [-1.542,-.574]){
   cyl(body,[x,y,-.925],.092,.048,steel,'z',20)
   cyl(body,[x,y,-.954],.058,.021,gun,'z',6)
  }
 }
 for(let i=0;i<4;i++){
  const x=xOf(i)
  for(const s of [-1,1]){
   k.soft([.079,1.028,.075],gun,[x+s*.213,-1.054,-.89],body,.022).rotation.z=-s*.403
   k.soft([.036,.537,.046],steel,[x+s*.265,.193,-.779],body,.008).rotation.z=-s*.491
  }
  rim(body,[x,-.157,-.841],.139,.018,steel,'z')
  cyl(body,[x,-.157,-.867],.071,.031,gun,'z',6)
  k.mesh(shell,dark,[x,.08725,0],body)
  const sleeve=piece(k.mesh(liner,tint,[x,.088,0],body),String(i+1)+' 号缸套剖面',[0,1,0],'活塞环沿缸套内表面往复滑动，观察环与缸壁的相对位置。这里只保留后半圆。')
  studyPart(sleeve,'缸套剖面','从剖开的一侧看，活塞环沿缸套内壁滑动，缸套限制活塞横移。切换观察气缸，比较各缸活塞相对固定缸口的高度。')
  for(const sign of [-1,1]){
   const lip=c.geometry('bore-edge'+sign,()=>{
    const h=sign===1?.0095:-.011
    return new T.LatheGeometry([[.42,0],[.42,h*.52],[.424,h],[.434,h]].map(([r,y])=>new T.Vector2(r,y)),54,PI/2,PI)
   })
   k.mesh(lip,alloy,[0,sign*.63,0],sleeve).name=sign>0?'缸套上口':'缸套下口'
  }
  for(let s of [-1,1]){
   const edge=x+s*.431
   k.box([.026,1.283,.067],alloy,[edge,.09,.014],body)
   k.box([.012,1.25,.01],bronze,[edge,.088,.055],body)
  }
  k.soft([.92,1.281,.162],gun,[x,.028,.674],lid,.053)
  k.soft([.789,.974,.051],dark,[x,.061,.757],lid,.073)
  for(let n=0;n<6;n++)k.soft([.781,.035,.061],steel,[x,.421-n*.15,.792],lid,.01)
  k.soft([.875,1.1,.138],graphite,[x,-1.184,.79],lid,.063)
  cyl(body,[x,-.157,-.782],.144,.131,dark,'z')
  cyl(body,[x,-.157,-.853],.119,.02,bronze,'z')
 }
 for(let i=0;i<5;i++){
  const x=(i-2)*1.019
  k.soft([i===0||i===4?.223:.124,1.402,.508],steel,[x,.045,-.174],body,.024)
  k.soft([.052,1.333,.041],white,[x,.044,.085],body,.009)
  k.soft([.022,1.275,.014],c.peacock,[x,.044,.11],body,.005)
  for(const y of [-.48,.039,.57])cyl(body,[x,y,.127],.027,.031,gun,'z',10)
  k.soft([.069,1.41,.104],alloy,[x,.008,.727],lid,.02)
  for(const y of [.544,-.341])screw(lid,[x,y,.779],.044,[0,0,1],'剖示面固定')
  const end=i===0||i===4
  bearingSeat(c,body,x,end)
  if(end)k.soft([.199,1.34,1.298],dark,[x,.014,.014],body,.062)
 }
 for(let sign of [-1,1]){
  const z=sign*.697
  for(let j=0;j<10;j++)screw(pan,[-2.008+.447*j,-1.735,z],.045,[0,-1,0],'油底壳法兰')
 }
 k.soft([4.43,.111,1.558],c.slate,[0,-1.637,0],pan,.048)
 k.soft([4.412,.072,1.566],black,[0,-1.698,0],pan,.024)
 k.soft([4.205,.306,1.285],graphite,[0,-1.854,-.023],pan,.119)
 k.soft([2.737,.166,1.105],dark,[.542,-2.017,0],pan,.069)
 for(let n=0;n<13;n++){
  const x=-.782+n*.219
  k.soft([.054,.218,1.22],gun,[x,-2.028,-.022],pan,.021)
  k.soft([.026,.011,.984],steel,[x,-2.139,-.022],pan,.005)
 }
 for(const z of [-.437,.367])k.soft([.983,.069,.092],gun,[-1.458,-2.008,z],pan,.022)
 cyl(pan,[-1.466,-2.017,-.022],.32,.048,gun)
 rim(pan,[-1.466,-2.048,-.022],.278,.023,steel,'y')
 cyl(pan,[-1.466,-2.048,-.022],.206,.022,graphite,'y',16)
 for(const z of [-.095,0,.095])k.soft([.236,.031,.032],alloy,[-1.466,-2.06,z-.022],pan,.008)
 screw(pan,[1.731,-1.94,.602],.063,[0,0,1],'放油孔密封',brass,true,'放油孔由带密封件的螺塞封闭。几何形状示意，垫片材料和拧紧要求因机型而异。',
  '放油螺塞把垫圈压在油底壳的放油孔座面上，帮助密封，防止机油渗漏。模型省略垫圈受压后的变形。')
 k.soft([4.275,.13,.145],steel,[0,-.609,.748],lid,.048)
 k.soft([4.34,.092,.152],black,[0,-.523,.75],lid,.031)
 return {body,lid,pan}
}

export function valveLift(theta,phase){
 // Cosine-squared lift gives zero velocity on the seat. Suppress the
 // opposite revolution, which belongs to the next stroke of this cylinder.
 const q=cos((theta-phase)/2)
 return q>Math.SQRT1_2?.081*(2*q*q-1)**2:0
}

// In the cam frame the roller centre follows a polar pitch curve. Offset
// it along its normal to get the working surface, including on the flanks.
// One turn of the cam covers the two crank turns in valveLift.
const camAxis=1.447,rollerY=1.337,rollerRadius=.018
const camPitch=a=>camAxis-rollerY+valveLift(2*a,0)
function valveCam(){
 const profile=new T.Shape()
 const active=112,dwell=64
 for(let i=0;i<active+dwell;i++){
  const a=-PI/4+(i<active?i*PI/(2*active):PI/2+(i-active)*1.5*PI/dwell)
  const r=camPitch(a),dr=(camPitch(a+1e-6)-camPitch(a-1e-6))/2e-6
  const dx=r*cos(a)+dr*sin(a),dy=r*sin(a)-dr*cos(a)
  // Allow for chord error at the concave shoulder of the sampled cam.
  const d=(rollerRadius+.00003)/Math.hypot(dx,dy)
  profile[i?'lineTo':'moveTo'](r*sin(a)-dy*d,-r*cos(a)+dx*d)
 }
 profile.closePath()
 const bore=new T.Path()
 bore.absarc(0,0,.0781,0,TAU,true)
 profile.holes.push(bore)
 const solid=new T.ExtrudeGeometry(profile,{depth:.094,bevelEnabled:false,curveSegments:14})
 return solid.translate(0,0,-.047).rotateY(PI/2)
}

// In the cam frame a rolling follower unwinds one roller radius per
// radian of rotation along its centre path. Tabulate this distance once,
// then add the cam rotation back, even on reverse seeks and earlier turns.
function followerClock(){
 const n=1024,h=TAU/n,arc=new Float64Array(n+1)
 for(let i=0;i<n;i++){
  const a=i*h,r=camPitch(a),s=camPitch(a+h)
  arc[i+1]=arc[i]+Math.hypot(r-s,2*Math.sqrt(r*s)*sin(h/2))
 }
 return a=>{
  const turns=Math.floor(a/TAU),f=(a-turns*TAU)/h,i=Math.min(n-1,Math.floor(f))
  const length=turns*arc[n]+arc[i]+(f-i)*(arc[i+1]-arc[i])
  return a-length/rollerRadius
 }
}

// The spring is scaled to its installed height at each frame. Build it
// at that aspect ratio first, preserving a rounder wire and level ends.
function valveSpring(){
 const height=.175,tube=.0096
 const points=Array.from({length:81},(_,i)=>{
  const t=i/80,a=4*TAU*t
  return new T.Vector3(.061*cos(a),tube+t*(height-2*tube),.061*sin(a))
 })
 const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points),80,tube,6)
 geo.computeBoundingBox()
 const {min,max}=geo.boundingBox
 return geo.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1)
}

function camSaddle(){
 // The 56 meridians match the bearing's cylindrical land. The relieved
 // upper surface supports the shell and leaves its oil clearance intact.
 const shape=new T.Shape(),width=.1605
 shape.moveTo(-width,1.269)
 shape.lineTo(-width,camAxis-.125*cos(5*TAU/56))
 for(let j=-5;j<=5;j++)shape.lineTo(.125*sin(j*TAU/56),camAxis-.125*cos(j*TAU/56))
 shape.lineTo(width,camAxis-.125*cos(5*TAU/56))
 shape.lineTo(width,1.269)
 shape.closePath()
 return new T.ExtrudeGeometry(shape,{depth:.132,bevelEnabled:false}).translate(0,0,-.066).rotateY(PI/2)
}

// Keep the rounded outside of each head layer. The two flat centre
// panels are replaced by the machined decks and the bores between them.
function openHeadFrame(mesh,halfWidth,halfDepth){
 const g=mesh.geometry,{position,normal,uv}=g.attributes
 const p=[...position.array],n=[...normal.array],t=[...uv.array],indices=[]
 const centres=[new Set(),new Set()]
 for(let i=0;i<g.index.count;i+=3){
  const tri=Array.from(g.index.array.subarray(i,i+3))
  if(tri.every(j=>Math.abs(normal.getY(j))>.99999)){
   const centre=centres[Number(normal.getY(tri[0])>0)]
   for(const j of tri)centre.add(j)
  }else indices.push(...tri)
 }
 for(const centre of centres){
  const angle=j=>Math.atan2(position.getZ(j),position.getX(j))
  const edge=[...centre].sort((a,b)=>angle(a)-angle(b))
  const sign=normal.getY(edge[0])
  if(sign>0)edge.reverse()
  const start=p.length/3
  for(const [i,j] of edge.entries()){
   const next=(i+1)%edge.length
   p.push(Math.sign(position.getX(j))*halfWidth,position.getY(j),Math.sign(position.getZ(j))*halfDepth)
   n.push(0,sign,0);t.push(uv.getX(j),uv.getY(j))
   indices.push(j,edge[next],start+next,j,start+next,start+i)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(t,2))
 g.setIndex(indices)
 g.clearGroups()
}

function cylinderHead(c,assembly){
 const {k,alloy,black,slate,gun}=c
 const half=(xOf(1)-xOf(0))/2,depth=.54,bottom=.7275,top=.9995
 for(const [size,m,y,r] of [
  [[4.36,.117,1.478],alloy,.786,.038],
  [[4.395,.033,1.489],black,.842,.012],
  [[4.352,.167,1.421],slate,.916,.03]
 ])openHeadFrame(k.soft(size,m,[0,y,0],assembly,r),4*half,depth)

 // Each cylinder gets four valve seats and a central plug well. Share the
 // same pitch, taper and angular subdivisions with the actual valve heads.
 const seats=[[-.158,-.29],[-.158,.29],[.158,-.29],[.158,.29]]
 const mouth=.093-(bottom-.72)*(.093-.079)/.032
 function deck(radius){
  const outline=new T.Shape([[-half,-depth],[half,-depth],[half,depth],[-half,depth]].map(p=>new T.Vector2(...p)))
  for(const [x,z,r] of [[0,0,.06],...seats.map(([x,z])=>[x,z,radius])]){
   const hole=new T.Path()
   for(let i=0;i<28;i++){
    const a=TAU*i/28
    if(i)hole.lineTo(x+r*sin(a),z+r*cos(a))
    else hole.moveTo(x,z+r)
   }
   hole.closePath()
   outline.holes.push(hole)
  }
  return new T.ShapeGeometry(outline)
 }
 const lower=deck(mouth),upper=deck(.024)
 const well=new T.CylinderGeometry(.06,.06,top-bottom,28,1,true)
 const seat=new T.LatheGeometry([[.024,top],[.024,.822],[.068,.797],[.068,.762],
  [.079,.752],[mouth,bottom]].map(p=>new T.Vector2(...p)),28)
 for(let i=0;i<4;i++){
  const x=xOf(i)
  k.mesh(lower,alloy,[x,bottom,0],assembly).rotation.x=PI/2
  k.mesh(upper,slate,[x,top,0],assembly).rotation.x=-PI/2
  k.mesh(well,gun,[x,(top+bottom)/2,0],assembly).name='火花塞安装孔'
  for(const [dx,z] of seats)k.mesh(seat,gun,[x+dx,0,z],assembly).name='气门座孔'
 }
}

function twinCam(c,base){
 const {k,cyl,rim,steel,gun,white,alloy,black,brass,copper,bronze,chrome,blue,red,crimson,dark,graphite,group,screw}=c
 const assembly=piece(group('缸盖和凸轮轴',base),'气缸盖',[0,1,0],'缸盖封闭气缸上端，支承气门和凸轮轴。上方可拆开的红色盖件为缸盖罩。')
 const lid=piece(k.group(origin,base),'缸盖罩',[0,1,0],'红色罩盖位于配气机构上方，隔离异物并限制机油飞溅。移开罩盖可看两根凸轮轴和气门弹簧。')
 lid.userData.concept='缸盖和凸轮轴'
 studyPart(lid,'缸盖罩',lid.userData.assemblyNote)
 const intake=piece(group('进气歧管',assembly),'进气歧管',[0,0,-1],parts.进气歧管)
 const exhaust=piece(group('排气歧管',assembly),'排气歧管',[0,0,1],parts.排气歧管)
 const valves=[],cams=[],fittings=[],keepers=[]
 const spin=followerClock()
 cylinderHead(c,assembly)
 k.soft([4.189,.042,.078],chrome,[0,.954,.714],assembly,.019)
 for(let n=0;n<4;n++){
  const x=xOf(n)
  k.soft([.703,.068,.028],c.slate,[x,.951,.749],assembly,.009)
  for(let j=0;j<=n;j++)k.soft([.045,.039,.013],brass,[x+(j-n*.5)*.078,.951,.766],assembly,.006)
 }
 for(let n=0;n<=8;n++)screw(assembly,[-2.008+n*.502,.867,.713],.042,[0,0,1],'缸盖侧板')
 for(let v of [-1,1]){
  const z=v*.29
  const cam=piece(k.group([0,camAxis,z],assembly),v===-1?'进气凸轮轴':'排气凸轮轴',[0,1,0],parts.缸盖和凸轮轴)
  cams.push(cam)
  cyl(cam,origin,.078,4.636,chrome,'x')
  for(let j=0;j<5;j++){
   const x=(j-2)*1.019
   k.soft([.128,.2695,.279],steel,[x,1.13425,z],assembly,.033)
   k.mesh(c.geometry('camSaddle',camSaddle),dark,[x,0,z],assembly).name='凸轮轴承托'
   const support=c.annulus(assembly,[x,camAxis,z],.081,.125,.141,alloy)
   support.rotation.z=PI/2
   piece(support,'凸轮轴支承示意环',[0,1,0],'支承凸轮轴的轴颈，使轴能在规定位置转动。实际轴承盖和润滑供油结构从略。')
   for(let s of [-1,1])rim(assembly,[x+s*.081,camAxis,z],.094,.0105,brass)
  }
  for(let i=0;i<4;i++)for(let side of [-1,1]){
   const x=xOf(i)+side*.158
   // A cam lobe points down at maximum lift in its associated stroke.
   const phase=ignition.indexOf(i+1)*PI+(v===-1?.5:3.5)*PI
   const g=k.group([x,0,0],cam)
   studyPart(g,v===-1?'进气凸轮':'排气凸轮',v===-1?
    '每缸的两个蓝色凸轮同时压开进气门。进气冲程中，活塞下行，凸轮凸起转向滚子，气门在冲程中点开得最大。':
    '铜色凸轮在排气冲程压开排气门，让上行的活塞推出废气。曲轴转两圈，同一个凸轮的凸起才再次转到滚子处。')
   g.rotation.x=-phase/2
   const lobe=k.mesh(c.geometry('valveCam',valveCam),v===-1?c.blue:c.copper,origin,g)
   lobe.name='配气凸轮'
   rim(g,[.051,0,0],.085,.004,brass)
   const desc=(i+1)+' 号缸'+(side===-1?'左':'右')+(v===-1?'进气':'排气')
   const valve=piece(k.group([x,0,z],assembly),desc+'门',[0,-1,0],v===-1?'开启时进气道与缸内相通。蓝色标出进气侧，双进气门由同一根轴上的两个凸轮驱动。':'开启时废气随活塞上行经排气道排出。铜色标出排气侧，气门关闭时切断通道。')
   studyPart(valve,v===-1?'进气门':'排气门',valve.userData.assemblyNote)
   fittings.push({g:valve,cylinder:i+1,intake:v===-1,phase})
   cyl(valve,[0,1.00375,0],.022,.5035,chrome)
   // Keep physical dimensions in the contact surfaces themselves.
   c.turned(valve,[0,.736,0],.079,.032,v===-1?c.blue:c.copper,'y',28,.093)
   c.turned(valve,[0,1.285,0],.083,.015,steel,'y',24)
   c.turned(valve,[0,1.2665,0],.076,.022,v===-1?c.blue:c.copper,'y',24)
   rim(valve,[0,1.2715,0],.081,.005,chrome,'y')
   const roller=c.turned(valve,[0,rollerY,0],rollerRadius,.108,chrome,'x',32)
   roller.name='挺柱滚子'
   const follower=[roller]
   for(const sign of [-1,1]){
    const x=sign*.065
    follower.push(
     k.box([.016,.0445,.036],gun,[x,1.31475,0],valve),
     cyl(valve,[x,rollerY,0],.018,.016,gun,'x',16),
     cyl(valve,[sign*.0555,rollerY,0],.009,.003,brass,'x',8),
     cyl(valve,[sign*.077,rollerY,0],.009,.008,brass,'x',8))
   }
   studyPart(follower,'滚子挺柱','气门顶端的滚子沿凸轮轮廓滚动。凸起转到下方时，挺柱随滚子一起下移，气门开度增大，气门弹簧同时缩短。')
   for(const [y,h,r,m] of [[1.01625,.0335,.086,steel],[1.03675,.0075,.078,gun]]){
    const guide=c.geometry('valveGuide'+r,()=>{
     const edge=[[.024,0],[r,0],[r,h],[.024,h],[.024,0]]
     return new T.LatheGeometry(edge.map(p=>new T.Vector2(...p)),24)
    })
    k.mesh(guide,m,[x,y-h/2,z],assembly)
   }
   const spring=piece(k.mesh(c.geometry('spring',valveSpring),brass,origin,assembly),desc+'门弹簧',[0,1,0],'气门被压下时弹簧缩短。凸轮转离高点后，弹簧推动气门回到关闭位置。')
   studyPart(spring,'气门弹簧',spring.userData.assemblyNote)
   keepers.push(spring)
   spring.position.set(x,1.0405,z)
   valves.push(theta=>{
    const lift=valveLift(theta,phase)
    roller.rotation.x=spin((theta-phase)/2)
    valve.position.y=-lift;spring.scale.y=.215-lift
   })
  }
 }
 // Slim manifold branches remain visible above the cutaway. The full exhaust
 // comes forward when viewing the assembled engine.
 for(let i=0;i<4;i++){
  const x=xOf(i)
  for(const side of [-1,1]){
   const z=side*.743,g=side===-1?intake:exhaust
   cyl(g,[x,.91,z],.151,.163,dark,'z')
   cyl(g,[x,.91,z*1.1],.137,.065,alloy,'z')
   rim(g,[x,.91,z*1.159],.119,.015,bronze,'z')
  }
  const path=[[0,.91,-.799],[0,1.009,-1.042],[0,1.323,-1.198],[0,1.562,-1.343],[0,1.579,-1.562],[0,1.301,-1.69]]
  c.conduit(intake,'inletBranch',x,path,.142,graphite)
  for(let t of [0,.133,.245]){
   const b=rim(intake,[x,1.135+t,-1.11-t*.5],.147,.018,gun,'y')
   b.rotation.x+=.465
  }
  k.tube([[x,.912,.811],[x,.851,1.085],[x*.916,.655,1.262],[.817*x,.074,1.366],[.385*x+.127,-.221,1.354],[.239*x+.423,-.448,1.279]],.127,i%2?chrome:steel,exhaust)
  rim(exhaust,[x,.901,.997],.131,.018,copper,'z')
  // Route the insulated lead through the clear central plug well. The
  // previous diagonal crossed the swept volume of the intake cam.
  cyl(assembly,[x,1.218,0],.069,.04,graphite,'y',20)
  cyl(assembly,[x,1.599,0],.055,.056,graphite,'y',20)
  const lead=c.conduit(assembly,'plugLead',x,[[0,1.238,0],[.045,1.342,-.032],[.041,1.475,-.043],[0,1.571,0]],.029,blue)
  lead.name='火花塞引线'
  const plug=piece(k.group([x,0,0],assembly),(i+1)+' 号缸火花塞',[0,1,0],'陶瓷绝缘体隔开中心电极与金属壳体。压缩末期附近的火花点燃缸内混合气，模型按理想时刻表示。')
  studyPart(plug,'火花塞',plug.userData.assemblyNote)
  cyl(plug,[0,1.14275,0],.079,.1105,white)
  cyl(plug,[0,1.0435,0],.093,.088,dark,'y',6)
  for(let rib=0;rib<4;rib++)rim(plug,[0,1.101+rib*.024,0],.078,.008,alloy,'y')
  cyl(plug,[0,.8635,0],.06,.272,chrome)
  cyl(plug,[0,.70775,0],.04,.0395,white)
  cyl(plug,[0,.68025,0],.012,.0155,brass)
 }
 cyl(intake,[0,1.281,-1.715],.251,4.035,dark,'x')
 cyl(intake,[0,1.277,-1.713],.224,4.194,steel,'x')
 for(let x of [-1.819,-.825,0,.825,1.819])rim(intake,[x,1.28,-1.715],.252,.018,chrome)
 k.tube([[.379,-.389,1.257],[.539,-.631,1.276],[1.305,-.842,1.092],[2.444,-1.173,.975]],.193,steel,exhaust)
 k.soft([.94,.18,.354],gun,[.41,-.443,1.277],exhaust,.05)
 // Cam carrier, enamel covers and high-voltage leads.
 // Retain the outer lip but leave both cam lanes open underneath it.
 // The nose reaches Y=1.620. The central underside is at Y=1.627.
 for(const s of [-1,1]){
  k.soft([4.41,.11,.114],black,[0,1.609,s*.644],lid,.026)
  k.soft([.056,.11,1.174],black,[s*2.177,1.609,0],lid,.014)
 }
 const underside=k.box([4.298,.0045,1.174],black,[0,1.62925,0],lid)
 underside.name='缸盖罩内顶'
 k.soft([4.364,.107,1.423],crimson,[0,1.685,0],lid,.045)
 k.soft([4.289,.221,1.378],red,[0,1.7565,0],lid,.088)
 for(let s of [-1,1]){
  k.soft([4.233,.184,.557],red,[0,1.854,s*.34],lid,.087)
  k.soft([4.009,.019,.085],chrome,[0,1.928,s*.514],lid,.009)
  for(let i=0;i<9;i++)screw(lid,[-2+i*.5,1.874,.626*s],.039,[0,1,0],'缸盖罩')
 }
 k.soft([4.09,.103,.326],black,[0,1.888,0],lid,.047)
 for(let i=0;i<4;i++){
  const x=xOf(i)
  k.soft([.499,.121,.263],graphite,[x,1.943,0],lid,.045)
  cyl(lid,[x,2.013,0],.102,.046,gun)
  for(let j=-1;j<=1;j++)k.soft([.116,.022,.027],black,[x,2.033,j*.038],lid,.006)
  c.conduit(lid,'ignitionLead',x,[[-.181,1.981,.053],[-.329,1.987,.165],[-.354,1.952,.32],[-.246,1.934,.387]],.023,dark)
 }
 for(let j=0;j<3;j++)k.box([2.188,.012,.021],white,[.144,1.945,.268+j*.066],lid)
 cyl(lid,[-1.885,1.964,.387],.152,.107,graphite,'y',18)
 cyl(lid,[-1.885,2.018,.387],.117,.013,gun,'y',28)
 k.soft([.19,.049,.045],brass,[-1.885,2.042,.387],lid,.011)
 const plate=texture(768,96,ctx=>{
  ctx.fillStyle='#82170e';ctx.fillRect(0,0,768,96)
  ctx.fillStyle='#fff8ed';ctx.textBaseline='middle';ctx.font='italic bold 67px Arial'
  ctx.fillText('J L   /   T W I N   C A M',29,49)
  for(let i=0;i<3;i++){
   ctx.save();ctx.translate(621+42*i,15);ctx.transform(1,0,-.32,1,0,0)
   ctx.fillStyle=['#fcba3a','#ffa914','#ff561f'][i];ctx.fillRect(0,0,27,64);ctx.restore()
  }
 })
 k.mesh(new T.PlaneGeometry(1.414,.166),new T.MeshBasicMaterial({map:plate,toneMapped:false}),[.041,1.742,.693],lid)
 return {assembly,lid,intake,exhaust,cams,fittings,keepers,update:theta=>{for(const cam of cams)cam.rotation.x=theta*.5;valves.forEach(fn=>fn(theta))}}
}

// Convex contact belt around pulleys of different radii. Consecutive hull
// points on one pulley form an arc. Other edges are straight tangent runs.
function timingBelt(k,parent,x,runs,width,finish){
 // Circumscribe the pitch circles so even a straight chord clears the
 // rotating wheels. Each sampled point carries its outward normal.
 const n=72
 const samples=runs.flatMap(([y,z,r])=>Array.from({length:n},(_,i)=>{
  const a=TAU*i/n,u=cos(a),v=sin(a),d=(r+.0002)/cos(PI/n)
  return [y+d*u,z+d*v,u,v]
 }))
 samples.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const chain=points=>{
  const out=[]
  for(const p of points){
   while(out.length>1){
    const a=out.at(-2),b=out.at(-1)
    if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>0)break
    out.pop()
   }
   out.push(p)
  }
  return out.slice(0,-1)
 }
 const path=chain(samples).concat(chain(samples.reverse()))
 // A continuous bevelled cross-section closes both sides and follows
 // the same tangent runs as the contact face, including the small idlers.
 const h=width/2,b=.003,d=.018
 const profile=[[-h+b,0],[h-b,0],[h,b],[h,d-b],[h-b,d],[-h+b,d],[-h,d-b],[-h,b]]
 const points=[],tri=[],curve=new T.CurvePath()
 for(let i=0;i<path.length;i++){
  const [y,z,u,v]=path[i],next=(i+1)%path.length
  curve.add(new T.LineCurve3(new T.Vector3(x,y,z),new T.Vector3(x,path[next][0],path[next][1])))
  for(let j=0;j<profile.length;j++){
   const q=(j+1)%profile.length
   for(const [offset,r] of [profile[j],profile[q]])points.push(x+offset,y+r*u,z+r*v)
   const a=2*(i*profile.length+j),c=2*(next*profile.length+j)
   tri.push(a,a+1,c,c,a+1,c+1)
  }
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(points,3));geom.setIndex(tri);geom.computeVertexNormals()
 k.mesh(geom,finish,origin,parent)
 return curve
}
function transmission(c,base){
 const {k,cyl,rim,circular,repeat,alloy,steel,gun,white,dark,chrome,black,graphite,brass,bronze,copper,red,blue,group,screw}=c
 const timing=group('正时传动',base),acc=group('发电机',base)
 const rear=piece(group('飞轮',base,[2.418,cy,0]),'飞轮盘与齿圈',[1,0,0],parts.飞轮),spin=[]
 piece(acc,'发电机总成',[0,0,1],parts.发电机)
 piece(timing,'正时传动支承',[-1,0,0],parts.正时传动)
 const wheel=(p,y,z,r,m,teeth,ratio=1,parent=timing)=>{
  const type=teeth===32?(z<0?'进气凸轮轴带轮':'排气凸轮轴带轮'):teeth===16?'曲轴正时带轮':r===.393?'附件主动带轮':r===.158?'发电机带轮':'导向带轮'
  const note=teeth?'轮缘有 '+teeth+' 个齿。曲轴 16 齿轮带动两只 32 齿轮，齿数比使凸轮轴转速为曲轴的一半。':
   type==='附件主动带轮'?'主动带轮与曲轴同轴、同速转动。它带动附件传动带，再由传动带带动发电机带轮。':'带轮通过与传动带接触而转动。模型忽略打滑和弹性变形。'
  const g=piece(k.group([p,y,z],parent),type,[-1,0,0],note)
  cyl(g,origin,teeth?r*.961:r,.148,dark,'x',56)
  cyl(g,[-.081,0,0],r*.94,.02,m,'x',56)
  cyl(g,[-.103,0,0],r*.67,.026,gun,'x')
  cyl(g,[-.12,0,0],r*.381,.042,alloy,'x')
  screw(g,[-.141,0,0],r*.201,[-1,0,0],type+'中心',chrome)
  rim(g,[-.092,0,0],r*.817,.009,chrome)
  if(teeth){
   const width=.721*TAU*r/teeth
   // Keep the outer corners of the rectangular teeth on the pitch circle.
   circular(g,0,0,0,Math.sqrt(r*r-width*width/4)-r*.054,teeth,[.152,r*.108,width],steel)
  }
  const bolt=new T.Matrix4().makeRotationZ(PI/2).scale(new T.Vector3(r*.098,.03,r*.098))
  repeat(g,c.cylinder(1,1,12),graphite,6,t=>bolt.setPosition(-.115,r*.55*cos(t),r*.55*sin(t)))
  k.box([.024,.03,r*.245],brass,[-.11,0,.814*r],g)
  spin.push([g,ratio]);return g
 }
 const rollers=[[1.447,-.29,.256],[1.447,.29,.256],[.38,.491,.159],[cy,0,.128],[-.419,-.456,.172]]
 for(let i=0;i<rollers.length;i++){
  const [y,z,r]=rollers[i]
  wheel(-2.298,y,z,r,i<2?brass:i===3?bronze:gun,i<2?32:i===3?16:0,.128/r)
  cyl(timing,[-2.178,y,z],r*.414,.22,chrome,'x')
 }
 const belt=piece(k.group(origin,timing),'正时带',[-1,0,0],'用同一根同步带保持曲轴和两根凸轮轴的相位关系。沿带追踪标记可观察传动方向。')
 studyPart(belt,'正时带','沿黑色带上的金色标记追踪传动方向。曲轴带轮每转一圈带过 16 个齿，上方两个 32 齿带轮各转半圈，保持配气正时。')
 const route=timingBelt(k,belt,-2.303,rollers,.145,graphite)
 const mark=k.soft([.149,.008,.036],brass,[0,0,0],belt,.003)
 cyl(timing,[-2.453,cy,0],.092,.549,steel,'x')
 wheel(-2.63,cy,0,.393,black,0).userData.concept='发电机'
 wheel(-2.63,.131,.95,.158,steel,0,.393/.158,acc)
 wheel(-2.63,-.533,-.568,.21,gun,0,.393/.21,acc)
 const auxBelt=piece(k.group(origin,acc),'附件传动带',[-1,0,0],'把曲轴的转动传给发电机带轮，另一个轮用于改变带的走向。')
 timingBelt(k,auxBelt,-2.637,[[cy,0,.393],[.131,.95,.158],[-.533,-.568,.21]],.129,black)
 for(let slot=0;slot<3;slot++)rim(timing,[-2.591-slot*.043,cy,0],.377,.012,dark)
 cyl(acc,[-2.209,.131,.95],.319,.441,bronze,'x')
 for(let x of [-2.447,-2.04]){
  cyl(acc,[x,.131,.95],.362,.106,gun,'x')
  rim(acc,[x-.045,.131,.95],.352,.021,alloy)
  circular(acc,x-.035,.131,.95,.286,17,[.055,.096,.044],steel)
 }
 circular(acc,-2.232,.131,.95,.335,20,[.369,.071,.032],alloy)
 cyl(acc,[-2.539,.131,.95],.077,.179,chrome,'x')
 k.tube([[-2.061,.325,1.047],[-1.878,.453,.971],[-1.991,.692,.739],[-2.046,1.022,.625]],.038,black,acc)
 // Flywheel, toothed starter ring and clutch interface.
 cyl(rear,origin,.802,.167,gun,'x',72)
 cyl(rear,[-.104,0,0],.668,.081,steel,'x',64)
 cyl(rear,[.119,0,0],.635,.092,graphite,'x')
 cyl(rear,[.174,0,0],.51,.047,alloy,'x')
 cyl(rear,[.219,0,0],.191,.065,bronze,'x',32)
 rim(rear,[-.093,0,0],.741,.024,chrome)
 rim(rear,[.129,0,0],.577,.037,black)
 circular(rear,0,0,0,.809,78,[.163,.062,.031],alloy)
 circular(rear,.196,0,0,.391,18,[.022,.178,.062],dark)
 for(let i=0;i<10;i++)screw(rear,[-.146,.564*cos(i*TAU/10),.564*sin(i*TAU/10)],.045,[-1,0,0],'飞轮侧板',graphite)
 cyl(rear,[-.199,0,0],.178,.214,chrome,'x')
 return {timing,rear,acc,spin,belt,update:a=>{
  spin.forEach(([g,n])=>g.rotation.x=a*n);rear.rotation.x=a
  const t=((a*.128/route.getLength())%1+1)%1
  const point=route.getPoint(t),dir=route.getTangent(t)
  mark.position.set(-2.303,point.y+.021*dir.z,point.z-.021*dir.y)
  mark.rotation.x=Math.atan2(dir.z,dir.y)-PI/2
 }}
}
export function buildMotor(k,[rpm,cylinder],step,preview=false){
 const base=k.group([0,.037,0]),c=components(k)
 const drive=powertrain(c,base),h=casting(c,base),head=twinCam(c,base),power=transmission(c,base)
 let mode='cut'
 const setMode=name=>{
  mode=name
  const closed=name==='shell',train=name==='flow'
  h.lid.visible=head.exhaust.visible=closed
  h.body.visible=h.pan.visible=!train
  head.lid.visible=head.intake.visible=!train
  power.acc.visible=closed
  head.assembly.visible=!train;power.timing.visible=!train
  drive.cycles.forEach(({gas})=>gas.visible=name==='cut')
 }
 setMode(mode)
 const split=value=>{
  head.lid.position.y=value*1.399;head.assembly.position.y=value*.806
  h.pan.position.y=-.199-value*.68
  if(mode==='cut')power.acc.visible=value>.04
  h.lid.position.z=value*1.098;h.body.position.z=-value*.878
  power.rear.position.x=2.418+value*1.202
  power.acc.position.x=-value*1.846;power.timing.position.x=-value*.844
  base.scale.setScalar(1-.309*value)
  base.position.y=.037-value*.244
 }
 const driveAt=angle=>{
  drive.shaft.rotation.x=angle
  drive.cycles.forEach(o=>o.update(angle))
  head.update(angle);power.update(angle)
 }
 const phase=ignition.indexOf(cylinder)*PI
 if(!preview){
  k.grounded=true
  const selected=drive.cycles[cylinder-1]
  k.label(cylinder+' 号活塞',[0,.19,.416],'#77dbf6',selected.piston)
  k.label(['进气门','曲轴','连杆','排气门'][step],
   [ [xOf(cylinder-1),1.109,-.29],[0,cy,.152],[0,.592,.1],[xOf(cylinder-1),1.124,.29] ][step],
   '#ffba73',step===2?selected.rod:base)
  k.label('正时带',[-2.489,.694,.456],'#92e9ff',base)
  for(let i=0;i<4;i++)k.bind(drive.cycles[i].piston,1,i+1)
  k.bind(power.rear,0,rpm===4200?600:rpm+300)
  k.view([-.465,-.207,.116,.234][step],[.161,.099,.112,.18][step],.961)
 }
 k.tick(t=>driveAt(phase+PI*(step+Math.min(t,1-1e-9))))
 const advanceAt=seconds=>driveAt(1.04+seconds*1.80)
 split(0);advanceAt(0)
 // The first instance upload should already match the visible cutaway pose.
 batchRigidParts(k,base)
 return {center:base,advanceAt,split,setMode,driveAt,drive,head,power,h}
}
export const motorModels={piston:buildMotor}

