import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {workshop,named} from '../instrument-parts.js'

const routes=['未装绳组','定滑轮 · 下拉','动滑轮 · 上拉','定动组合 · 下拉']
const loads=[0,4,8,12,16,20],frames=[0,4,8],lifts=[10,20,30],speeds=[5,10,20]
const slots=[
 {name:'绕绳方式',options:routes},
 {name:'货物重力',options:loads.map(x=>x?x+' N':'不挂货物')},
 {name:'吊架重力',options:frames.map(x=>x?x+' N':'忽略自重')},
 {name:'提升高度',options:lifts.map(x=>x+' cm')},
 {name:'拉绳速度',options:speeds.map(x=>x+' cm/s')}
]
const fmt=(n,unit)=>Math.round(n*100)/100+' '+unit
const percent=n=>Math.round(n*1000)/10+'%'
function measure([route,l,b,h,v]){
 const G=loads[l],B=frames[b],lift=lifts[h],speed=speeds[v]
 const moving=route===2||route===3,fixed=route===1||route===3
 const n=moving?2:1,ready=!!route&&G+B>0
 const force=(G+B)/n,draw=n*lift
 const direction=route===2?1:-1
 return {G,B,lift,speed,moving,fixed,n,ready,force,draw,direction,
  duration:ready?draw/speed:0,efficiency:ready?G/(G+B):0}
}
function solve(values){
 const {G,B,lift,speed,n,ready,force,draw,direction,duration,efficiency}=measure(values)
 const fields=['绳端拉力','拉绳距离','提升用时','机械效率']
 const results=ready?[fmt(force,'N'),fmt(draw,'cm'),fmt(duration,'s'),percent(efficiency)]:[]
 const readings=fields.map((name,i)=>[name,results[i]??'—'])
 if(!values[0])return {readings,headline:'等待安装绳组',detail:'先选绕绳方式。货物与吊架在装好绳组后才会挂入。'}
 if(!ready)return {readings,headline:'没有负载',detail:'货物和吊架的总重为零，输入功也为零，无法计算效率。挂上货物或选一副有重量的吊架，再开始提升。'}
 const headline=n+' 段绳承重，向'+(direction>0?'上':'下')+'拉'
 const detail='货物和吊架共重 '+fmt(G+B,'N')+'，以 '+fmt(speed/n,'cm/s')+' 上升。输入功 '+fmt(force*draw/100,'J')+'，其中提升货物用 '+fmt(G*lift/100,'J')+'，提升吊架用 '+fmt(B*lift/100,'J')+'。输入功率 '+fmt(force*speed/100,'W')+'。'
 return {readings,headline,detail}
}

export const lab={
 clockScale:1,
 title:'滑轮与提升',
 intro:'切到正面，观察左尺的指针怎样升到绿线处。试着多装一个定滑轮，看橙色手柄往哪走。两把尺每小格都是 5 cm，绳上相邻两条深色标记相隔 10 cm。',
 rule:'只数直接托住吊架的竖直绳段。若有 n 段，匀速时每段拉力等于货物和吊架总重的 1/n。吊架升高 h，手柄移动 nh。左表显示拉力，右表显示机械效率。把货物重力乘以上升高度，除以拉力与手柄行程的乘积，再换成百分数，就能核对右表。',
 limit:'演示匀速提升的一段，省去起停过程。吊架重力包括挂架、配重和随货物上升的轮子。绳轻且不可伸长，轮绳间无滑动，忽略轴摩擦。提升架子也要做功，这部分不计入货物的有用功。',
 source:['OpenStax《物理》9.3 简单机械与滑轮组，图 9.11','https://openstax.org/books/physics/pages/9-3-simple-machines'],
 slots,presets:[
  {name:'组合提升',values:[3,4,1,2,1]},
  {name:'只用定轮',values:[1,4,1,2,1]},
  {name:'只用动轮',values:[2,4,1,2,1]},
  {name:'空架试拉',values:[3,0,2,1,1]},
  {name:'空台',values:[0,0,0,0,0]}
 ],
 solve,create
}

// Both rulers use the same metric scale. Radius is measured to the centre
// of the rope. Every straight run meets a half-torus at a vertical tangent.
const cm=.027,R=18*cm,cord=.034,X=-.67,Y=-.60,top=1.21
const ceiling=1.94,deck=-1.82,loadY=-.89
function create(values){
 const {G,B,lift,speed,moving,fixed,n,ready,force,direction,duration,efficiency}=measure(values)
 const k=makeKit(),{root}=k
 const {group,soft,box,mat,basic,cyl,sleeve,bolt,shape,mesh,text,pack,chrome,rubber,white,gold}=workshop(k)
 const navy=mat('#13354f',1,.43,.29),marine=mat('#097781',1,.32,.29)
 const amber=mat('#ff7523',1,.12,.32)
 const face=mat('#0b2235'),light=basic('#cbeef3'),aqua=basic('#4ef2cb'),red=basic('#ff7552')
 const tag=(o,i)=>{o.userData.slot=i;return o}
 // Small turned fittings have real bores. Opposite ends share one
 // axial section and reverse the mounting direction, not the winding.
 const profiles=new Map()
 function fitting(points,m,p,g,axis,segments=32){
  const key=segments+':'+points.join(',')
  if(!profiles.has(key))profiles.set(key,new T.LatheGeometry(points.map(q=>new T.Vector2(...q)),segments))
  const part=mesh(profiles.get(key),m,p,g)
  part.rotation.x=axis
  return part
 }
 const sides=[-1,1],frame=group()
 const bezel=new RoundedBoxGeometry(1.395,3.50,.068,1,.034)
 const dialFace=new RoundedBoxGeometry(1.318,3.42,.042,1,.021)
 soft([7.65,.44,1.92],navy,[0,deck-.28,0],frame,.073)
 named(soft([7.48,.06,1.80],marine,[0,deck-.03,0],frame,.027),'底座台面')
 named(soft([7.56,.312,.75],navy,[0,ceiling+.156,0],frame,.06),'横梁')
 box([7.12,.044,.018],marine,[0,ceiling+.17,.384],frame)
 for(const s of sides){
  const x=s*3.56
  for(const t of sides)cyl('y',.158,.1,rubber,[s*3.35,deck-.55,t*.651],frame)
  cyl('y',.107,ceiling-deck,chrome,[x,(ceiling+deck)/2,0],frame)
  for(const y of [deck+.097,ceiling-.097]){
   fitting([[.108,-.097],[.179,-.097],[.179,.097],[.108,.097],[.108,-.097]],marine,[x,y,0],frame,0,40)
   named(fitting([[.179,-.012],[.198,-.012],[.205,-.007],[.205,.007],[.198,.012],[.179,.012],[.179,-.012]],
    gold,[x,y,0],frame,0,40),(s<0?'左':'右')+(y<0?'下':'上')+'套环')
  }
  bolt([x,ceiling+.17,.394],frame,.063)
  const col=group([s*2.59,.026,-.155],frame)
  named(soft([1.49,3.692,.27],navy,[0,0,0],col,.085),s<0?'左表壳':'右表壳')
  // Rear dial housing, access cover and the four matching fasteners.
  cyl('z',.564,.055,marine,[0,.414,-.1625],col,.588)
  cyl('z',.483,.014,navy,[0,.414,-.197],col)
  box([1.11,.916,.021],marine,[0,-1.038,-.1455],col)
  for(const j of sides)for(const t of sides)
   cyl('z',.034,.016,chrome,[j*.468,-1.038+t*.373,-.164],col,.034,6)
  mesh(bezel,marine,[0,0,.169],col)
  mesh(dialFace,face,[0,0,.224],col)
  for(const j of sides)for(const t of sides)bolt([j*.558,t*1.595,.251],col,.038)
  box([1.02,.023,.017],marine,[0,-.375,.2535],col)
  text(s<0?'拉力  N':'效率  %',1.055,.242,[0,1.289,.25],col)
  const reading=s<0?force:efficiency*100
  const max=s<0?30:100,parts=s<0?30:20
  const dial=group([0,.414,.245],col)
  cyl('z',.617,.023,chrome,[0,0,.0115],dial)
  cyl('z',.58,.025,face,[0,0,.0355],dial)
  const pos=t=>(t-.5)*Math.PI*1.46
  for(let i=0;i<=parts;i++){
   const a=pos(i/parts),major=i%5===0,r=major?.458:.49
   box([major?.027:.014,major?.123:.06,.012],major?white:light,[r*Math.sin(a),r*Math.cos(a),.054],dial).rotation.z=-a
  }
  text('0',.123,.15,[-.21,-.415,.067],dial)
  text(String(max),.265,.15,[.21,-.415,.067],dial)
  if(ready){
   const needle=named(group([0,0,.084],dial),s<0?'拉力指针':'效率指针')
   box([.044,.53,.024],s<0?red:aqua,[0,.18,0],needle)
   needle.rotation.z=-pos(reading/max)
   cyl('z',.038,.024,chrome,[0,0,.06],dial)
  }
  cyl('z',.084,.043,gold,[0,0,ready?.1175:.0695],dial)
  text(!ready?'—':s<0?fmt(force,'N'):percent(efficiency),1.138,.353,[0,-.788,.251],col,s<0?'#ffaa65':'#6effdf')
  text(s<0?'吊架上升':'手柄行程',1.1,.211,[0,-1.214,.251],col)
  text(ready?fmt(s<0?lift:n*lift,'cm'):'—',.985,.226,[0,-1.502,.251],col)
 }
 pack(frame)
 const captions=[['选绳组','定轮','动轮','组合'][values[0]],'货 '+G+' N','架 '+B+' N',lift+' cm',speed+' cm/s']
 // Keep a single pickable body per key with a separate accent and legend.
 const caps=[new RoundedBoxGeometry(1.39,.421,.061,1,.029).translate(0,0,.0305),
  new RoundedBoxGeometry(1.345,.377,.025,1,.012).translate(0,0,.0735)]
 for(const [i,geo] of caps.entries()){
  const colors=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
  const {r,g,b}=(i?face:marine).color
  for(let j=0;j<colors.count;j++)colors.setXYZ(j,r,g,b)
  geo.setAttribute('color',colors)
 }
 const key=mergeGeometries(caps),glaze=mat('#ffffff',1,.27,.29)
 for(const g of caps)g.dispose()
 glaze.vertexColors=true
 for(const [i,label] of captions.entries()){
  const plate=tag(named(group([(i-2)*1.486,deck-.278,.96]),slots[i].name),i)
  mesh(key,glaze,[0,0,0],plate)
  box([.052,.22,.01],i===1||i===3?aqua:amber,[-.582,0,.091],plate)
  text(label,1.041,.26,[.044,0,.09],plate)
 }
 if(!ready)return {root,duration,update(){}}
 const down=direction<0
 const handleStart=down?.63:.017
 const fixedX=X+(moving?2:1)*R,endX=fixed?fixedX+R:X+R
 const column=tag(group(),3)
 const ruleBody=new RoundedBoxGeometry(.48,ceiling-deck,.129,1,.034)
 const rulers=[[-1.595,Y+loadY,1,lift,30],[1.516,handleStart,direction,n*lift,60]]
 for(const [x,y,dir,distance,capacity] of rulers){
  named(mesh(ruleBody,navy,[x,(ceiling+deck)/2,.20],column),x<0?'高度尺':'行程尺')
  const orientation=Math.sign(x)
  text('cm',.351,.164,[x,-1.719,.27],column)
  for(let i=0;i<=capacity;i+=5){
   const h=y+dir*i*cm,major=!(i%10)
   box([major?.185:.094,.017,.01],major?white:light,[x-orientation*(major?.145:.19),h,.27],column)
   if(major)text(String(i),.209,.159,[x+orientation*.102,h,.278],column)
  }
  named(box([.217,.037,.01],aqua,[x-orientation*.13,y+distance*cm*dir,.28],column),x<0?'高度目标':'行程目标')
 }
 pack(column)

 // The stripes are painted on the rope. Distance is measured continuously
 // from its anchored (or cargo) end, including both semicircular wraps.
 const stripe=new Uint8Array(64*4)
 for(let i=0;i<64;i++)stripe.set(i<9?[68,49,33,255]:i<13?[255,235,154,255]:[255,165,41,255],i*4)
 function cordMaterial(curved){
  const m=mat('#ffffff',1,.08,.46)
  const map=m.map=new T.DataTexture(stripe,curved?64:1,curved?1:64)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return m
 }
 const gearset=tag(group(),0)
 const around=16,steps=96
 const wrapGeometry=new T.TorusGeometry(R,cord,around,steps,Math.PI)
 const straight=new T.CylinderGeometry(cord,cord,1,around,1,true)
 // The rotating rim retains the liner between two shoulders. Sample
 // the circular liner at the same angles as the rope's inside edges.
 const base=R-cord,core=.428,lip=.044,flat=Math.cos(Math.PI/(2*steps))
 const seat=.04,a=seat*Math.tan(Math.PI/12),b=seat-a
 const cheek=[[core/flat,lip],[base+Math.sqrt(3)*lip-seat,lip],[base+(b-a)/Math.sqrt(3),b],[base,a]]
 const liner=[...cheek.map(([r,z])=>[r,-z]),...cheek.slice().reverse(),[core/flat,-lip]]
 // Spokes share the hub and rim polygons. Keep the white position
 // reference separate, and extrude all five green spokes in one mesh.
 const edge=(radius,j)=>new T.Vector2(radius*Math.sin(j*Math.PI/48),radius*Math.cos(j*Math.PI/48))
 const spokes=Array.from({length:6},(_,i)=>new T.Shape([
  ...Array.from({length:9},(_,j)=>edge(.15,j-4-16*i)),
  ...Array.from({length:5},(_,j)=>edge(.385,2-j-16*i))
 ]))
 const arms=[spokes[0],spokes.slice(1)].map(outline=>{
  const geo=new T.ExtrudeGeometry(outline,{depth:.079,bevelEnabled:false})
  return geo.translate(0,0,-.0395)
 })
 function axle(center,mobile){
  const prefix=mobile?'动轮':'定轮'
  const rotor=named(group(undefined,center),prefix+'轮盘')
  const sheave=base*flat
  named(sleeve('z',.074,.15,.134,gold,[0,0,0],rotor),prefix+'轴套')
  named(fitting([[.385,-.052],[sheave,-.052],[sheave,-lip],[core,-lip],[core,lip],
   [sheave,lip],[sheave,.052],[.385,.052],[.385,-.052]],marine,[0,0,0],rotor,Math.PI/2,96),prefix+'绳槽')
  named(fitting(liner,marine,[0,0,0],center,Math.PI/2,2*steps),prefix+'槽衬')
  named(mesh(arms[0],white,[0,0,0],rotor),prefix+'白辐条')
  mesh(arms[1],marine,[0,0,0],rotor)
  for(const s of sides){
   named(sleeve('z',.385,R+.022,.035,navy,[0,0,s*.0695],rotor),prefix+(s===1?'前轮缘':'后轮缘'))
   fitting([[.405,0],[.423,0],[.423,.01],[.418,.017],[.41,.017],[.405,.01],[.405,0]],
    gold,[0,0,s*.087],rotor,s*Math.PI/2,48)
   box([.048,.072,.01],aqua,[0,.464,s*.092],rotor)
  }
  pack(rotor)
  // Rear bearing support leaves the front witness spoke fully visible.
  named(cyl('z',.072,.408,chrome,[0,0,0],center),prefix+'轮轴')
  const end=mobile?.634:ceiling-top
  const bracket=new T.Shape()
  bracket.absarc(0,0,.107,Math.PI,2*Math.PI)
  bracket.lineTo(.107,end-.159)
  bracket.quadraticCurveTo(.107,end-.048,.155,end-.048)
  bracket.lineTo(.244,end-.048)
  bracket.lineTo(.244,end)
  bracket.lineTo(-.244,end)
  bracket.lineTo(-.244,end-.048)
  bracket.lineTo(-.155,end-.048)
  bracket.quadraticCurveTo(-.107,end-.048,-.107,end-.159)
  bracket.closePath()
  const bore=new T.Path()
  bore.absarc(0,0,.074,0,Math.PI*2,true)
  bracket.holes.push(bore)
  named(shape(bracket,.06,chrome,[0,0,-.174],center,0),prefix+'轴架').rotation.z=mobile?Math.PI:0
  // Each stationary shoulder leaves .003 axial play at the rotating hub.
  const shoulder=[[.074,.07],[.113,.07],[.113,.081],[.092,.094],[.092,.144]]
  fitting([...shoulder,[.074,.144],[.074,.07]],navy,[0,0,0],center,-Math.PI/2)
  fitting([...shoulder,[.11,.144],[.11,.195],[.101,.204],[.074,.204],[.074,.07]],
   navy,[0,0,0],center,Math.PI/2)
  for(const s of sides){
   cyl('y',.027,.024,navy,[s*.197,(mobile?-1:1)*(end-.06),-.174],center,.027,6)
   cyl('z',.094,.032,gold,[0,0,s*.22],center,.094,6)
  }
  const wrap=named(mesh(wrapGeometry,cordMaterial(true),[0,0,0],center),prefix+'包绳')
  wrap.rotation.z=mobile?Math.PI:0
  return {rotor,wrap}
 }
 const fixedWheel=fixed?axle(group([fixedX,top,0],gearset),false):null
 const carriage=named(group([X,Y,0]),'吊架')
 const movingWheel=moving?axle(tag(group(undefined,carriage),0),true):null
 const ferrule=[[.036,0],[.07,0],[.07,.008],[.049,.024],[.049,.03],[.036,.03],[.036,0]]
 if(moving){
  const stop=group([X-R,ceiling,0],gearset)
  cyl('y',.145,.083,chrome,[0,-.0415,0],stop)
  named(cyl('y',.076,.126,navy,[0,-.146,0],stop),'绳锚')
  fitting(ferrule,gold,[0,-.209,0],stop,Math.PI)
 }else{
  named(cyl('y',.085,.123,chrome,[0,-.5725,0],carriage),'吊架绳头')
  fitting(ferrule,gold,[0,-.511,0],carriage,0)
 }
 pack(gearset)
 const carrier=tag(named(group(undefined,carriage),'承重板'),2)
 soft([.743,.079,.468],marine,[0,-.6735,0],carrier,.024)
 for(const s of sides){
  box([.071,.027,.016],B>=(s<0?4:8)?aqua:navy,[s*.148,-.6735,.242],carrier)
 }
 const cargo=tag(named(group([0,loadY,0],carriage),'货箱'),1)
 if(G){
  soft([.709,.354,.458],amber,[0,0,0],cargo,.048)
  // Follow all four corners of the box. The upper ends bear against
  // the plate, while the lower band carries the load from underneath.
  const angles=[0,Math.atan(.5),Math.PI/4,Math.atan(2),Math.PI/2]
  function band(offset){
   const side=[
    ...angles.slice().reverse().map(a=>[.181+offset+.048*Math.cos(a),.129+.048*Math.sin(a)]),
    ...angles.map(a=>[.181+(.048+offset)*Math.cos(a),-.129-(.048+offset)*Math.sin(a)])
   ]
   return [...side,...side.slice().reverse().map(([z,y])=>[-z,y])].map(([z,y])=>new T.Vector2(z,y))
  }
  const path=new T.Shape([...band(.016),...band(0).reverse()])
  const strap=new T.ExtrudeGeometry(path,{depth:.074,bevelEnabled:false})
  strap.translate(0,0,-.037);strap.rotateY(-Math.PI/2)
  for(const s of sides){
   mesh(strap,navy,[s*.264,0,0],cargo)
   text(G+' N',.436,.195,[0,0,s*.233],cargo,'#181b26',0,s<0?Math.PI:0)
  }
 }else{
  // The unloaded hanger reaches below the measuring axis so the entire
  // shoulder of the pointer pin seats on the tab, including its lower half.
  const tab=new T.Shape()
  tab.absarc(0,0,.0355,Math.PI,2*Math.PI)
  tab.lineTo(.0355,.177)
  tab.lineTo(-.0355,.177)
  tab.closePath()
  shape(tab,.06,chrome,[0,0,0],cargo,0)
 }
 const grip=tag(named(group([endX,handleStart,0]),'手柄'),4)
 named(soft([.257,.263,.276],amber,[0,0,0],grip,.041),'手柄主体')
 fitting(ferrule,chrome,[0,-direction*.1315,0],grip,down?0:Math.PI)
 for(const s of sides)named(cyl('x',.091,.04,navy,[s*.1485,0,0],grip),s>0?'手柄右端盖':'手柄左端盖')
 text(down?'↓':'↑',.212,.251,[0,0,.144],grip)
 const hand=tag(group([0,0,0],grip),4)
 // Mount on the flat end of the right cap, clear of the direction decal.
 const mount=.1485+.04/2,distance=1.39-endX
 named(box([.035,.032,.319],chrome,[mount+.0175,0,.1395],hand),'行程连杆')
 named(box([distance-mount,.036,.033],amber,[(distance+mount)/2,0,.3155],hand),'行程指针')
 const pointer=tag(group([0,loadY,0],carriage),3)
 // Keep the scale end and the datum unchanged. A shorter pin bears on
 // the front cargo strap, a longer one reaches the unloaded hanger.
 const out=G?.245:.03,from=G?.265:0,length=.299-out
 const link=fitting([[0,0],[.032,0],[.032,.009],[.014,.018],
  [.014,length-.011],[.016,length-.008],[.016,length],[0,length]],
  chrome,[-from,0,out],pointer,Math.PI/2)
 named(link,'高度连杆')
 const half=(.765-from)/2,blade=new T.Shape()
 blade.moveTo(-half,-.0175)
 blade.lineTo(half,-.0175)
 blade.absarc(half,0,.0175,-Math.PI/2,Math.PI/2)
 blade.lineTo(-half,.0175)
 blade.closePath()
 named(shape(blade,.033,aqua,[-(.765+from)/2,0,.3155],pointer,0),'高度指针')
 // A cylinder uses its vertical UV coordinate, a torus its horizontal
 // one. Both map to the same length scale, in order along the rope.
 const path=[]
 function span(name,x,ends,downward){
  const solid=tag(named(mesh(straight,cordMaterial(false),[x,0,0]),name),0)
  path.push((y,h,start)=>{
   const [bottom,upper]=ends(y,h),length=upper-bottom
   solid.position.y=(upper+bottom)/2
   solid.scale.y=length
   const map=solid.material.map
   map.repeat.y=(downward?-length:length)/(10*cm)
   map.offset.y=(downward?start+length:start)/(10*cm)
   return start+length
  })
 }
 function bend(wheel,clockwise){
  const map=wheel.wrap.material.map,length=Math.PI*R
  map.repeat.x=(clockwise?-length:length)/(10*cm)
  path.push((y,h,start)=>{
   map.offset.x=(clockwise?start+length:start)/(10*cm)
   return start+length
  })
 }
 if(moving){
  span('锚绳',X-R,y=>[y,ceiling-.209],true)
  bend(movingWheel,false)
  span('右承重绳',X+R,(y,h)=>[y,fixed?top:h-.1315])
 }else span('货侧绳',X,y=>[y-.511,top])
 if(fixed){
  bend(fixedWheel,true)
  span('手侧绳',endX,(_,h)=>[h+.1315,top],true)
 }
 function update(t){
  const displacement=T.MathUtils.clamp(t,0,duration)*speed*cm
  const y=carriage.position.y=Y+displacement/n
  const h=grip.position.y=handleStart+direction*displacement
  let length=0
  for(const place of path)length=place(y,h,length)
  if(fixedWheel)fixedWheel.rotor.rotation.z=-displacement/R
  if(movingWheel)movingWheel.rotor.rotation.z=displacement/(2*R)
 }
 update(0)
 return {root,update,duration}
}
