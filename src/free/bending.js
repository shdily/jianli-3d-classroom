import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'
import {batchRigidParts} from '../batches.js'
import {named,rad,tau,workshop} from '../instrument-parts.js'

const indices=[1,4/3,1.5,2.42],media=['空气','水','玻璃','金刚石']
const materials=media.map((name,i)=>name+' '+['1','4/3','1.5','2.42'][i])
const angles=[0,10,20,30,40,Math.asin(2/3)/rad,45,Math.asin(3/4)/rad,50,60,70,80]
const lamps=['关闭','红光','绿光'],sensors=['移走','反射侧','透射侧','沿界面']
const angle=x=>x===null?'—':Math.round(100*x)/100+'°'
const slots=[
 {name:'入射介质',options:materials},
 {name:'透射侧介质',options:materials},
 {name:'入射角',options:angles.map(angle)},
 {name:'光源',options:lamps},
 {name:'探测器',options:sensors}
]

export function trace([top,bottom,step,light,sensor]){
 const n1=indices[top],n2=indices[bottom],i=angles[step]
 const c=n1>n2?Math.asin(n2/n1)/rad:null
 // Classify before rounding. The two special stops use exact sine ratios.
 const critical=!!light&&c!==null&&Math.abs(i-c)<1e-10
 const total=!!light&&c!==null&&!critical&&i>c
 const reflected=light&&n1!==n2?i:null
 const r=!light||total?null:critical?90:n1===n2?i:Math.asin(n1*Math.sin(i*rad)/n2)/rad
 const hit=[false,reflected!==null,r!==null&&!critical,critical][sensor]
 return {top,bottom,light,sensor,n1,n2,i,c,critical,total,reflected,r,hit}
}
function solve(values){
 const {top,bottom,light,sensor,n1,n2,i,c,critical,total,reflected,r,hit}=trace(values)
 const readings=[['反射角',angle(reflected)],['折射角',angle(r)],['临界角',angle(c)],
  ['探测结果',!sensor?'未安装':hit?lamps[light]+'命中':'未命中']]
 if(!light)return {readings,headline:'光源关闭',detail:'点亮光源，选择上下两种介质。临界角只由介质及入射方向决定。'}
 const headline=total?'发生全反射':critical?'恰好达到临界角':n1===n2?'同种介质内直行':!i?'垂直入射':n1>n2?'折射光远离法线':'折射光靠近法线'
 const detail='从'+media[top]+'射向'+media[bottom]+'，入射角 '+angle(i)+'。'+
  (total?'入射角超过 '+angle(c)+'，光全部反射回原介质。':
   critical?'折射角为 90°，极限方向沿界面，无法进入下方探测区。':
   n1===n2?'两侧折射率相同，光沿原方向传播，没有反射。':
   !i?'反射光沿原路返回，透过界面的光沿法线直行。':
   '反射角等于入射角，折射角为 '+angle(r)+'。')+
  (sensor?sensor===3?'探测器沿界面观察。':'探测器对准'+sensors[sensor]+'。':'')
 return {readings,headline,detail}
}
export const lab={
 title:'折射与全反射',
 intro:'拖动前方金色滑块改变入射角。跟着亮起的光带看光路，盘边金弧指示探测范围。切到正面，从竖直虚线的 0° 起读数，每小格 1°。点选右侧按键更换介质、光源和探测区域。',
 rule:'入射角、反射角、折射角都从法线量起。反射角等于入射角。设上下介质的折射率为 n₁、n₂，入射角为 i，折射角为 r，满足 n₁ sin i＝n₂ sin r。只有 n₁ 大于 n₂ 时才有临界角 C，且 sin C＝n₂/n₁。入射角等于 C 时折射方向沿界面，超过 C 才发生全反射。',
 limit:'平直界面两侧为均匀透明介质，折射率取示意值，忽略色散、吸收和偏振。同种介质没有反射。探测器只判别几何光线方向，沿界面的临界方向单列，不测光功率。光点只示意传播方向，亮度和动画时长不表示能量和光速。角度最多显示两位小数，41.81° 和 48.59° 两档分别按玻璃、水射向空气的精确临界角计算。',
 source:['OpenStax《大学物理》第二版 §25.4 全反射与临界角','https://openstax.org/books/college-physics-2e/pages/25-4-total-internal-reflection'],
 slots,presets:[
  {name:'玻璃出射',values:[2,0,4,1,2]},
  {name:'全反射',values:[2,0,6,1,2]},
  {name:'临界方向',values:[2,0,5,1,3]},
  {name:'空气入水',values:[0,1,9,2,2]},
  {name:'垂直入射',values:[1,0,0,2,1]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const deck=-1.79,front=.91,ox=-1.89,oy=.37,beamZ=.18,tip=1.27,rim=1.78
const point=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z]
function control(o,slot,value){
 o.userData.slot=slot
 if(value!==undefined){
  o.userData.value=value
  // Batched key faces stay on the picking layer. A default-layer
  // raycaster can still pick an individual key through its own group.
  o.raycast=(ray,hits)=>{
   for(const face of o.children)if(face.userData.batchSource&&!ray.layers.test(face.layers))face.raycast(ray,hits)
  }
 }
 return o
}

// Keep the original pixel density, font and depth of every printed label.
// The controls are fixed for the life of a layout, so they share one atlas.
function packLabels(k){
 const labels=k.readouts
 if(!labels?.length||!labels[0].material.map.image.getContext('2d').drawImage)return
 const width=1536,pad=10
 let x=pad,y=pad,line=0
 const cells=labels.map(label=>{
  const image=label.material.map.image,w=image.width,h=image.height
  if(x+w+pad>width){x=pad;y+=line+2*pad;line=0}
  const cell={label,image,x,y,w,h}
  x+=w+2*pad
  line=Math.max(line,h)
  return cell
 })
 const height=y+line+pad
 const paint=labels[0].material.clone()
 paint.map=texture(width,height,ctx=>{
  for(const {image,x,y} of cells)ctx.drawImage(image,x,y)
 })
 paint.map.anisotropy=4
 k.root.updateMatrixWorld(true)
 const geometry=mergeGeometries(cells.map(({label,x,y,w,h})=>{
  const quad=label.geometry.applyMatrix4(label.matrixWorld),uv=quad.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+w*uv.getX(i))/width,1-(y+h*(1-uv.getY(i)))/height)
  return quad
 }))
 for(const label of labels){
  label.removeFromParent()
  label.material.map.dispose()
  label.material.dispose()
  label.geometry.dispose()
 }
 labels.length=0
 const print=named(k.mesh(geometry,paint),'控制台与角度档印字')
 print.raycast=()=>{}
}

function base(p,colors,index){
 const {group,box,soft,cyl,steel,marine,rubber,chrome,bolt,text,pack}=p
 const {navy,dark,amber,grid}=colors
 const stand=named(group(),'量角台')
 named(soft([8.38,.616,front*2],navy,[0,deck-.308,0],stand,.09),'仪器底座')
 for(const side of [-1,1]){
  for(const z of [-.601,.601]){
   cyl('y',.162,.043,chrome,[side*3.79,deck-.6375,z],stand)
   cyl('y',.144,.074,rubber,[side*3.79,deck-.696,z],stand,.162)
  }
  for(let j=-4;j<=4;j++)soft([.012,.307,.055],dark,[side*4.196,deck-.3,j*.125],stand,.006)
  for(const z of [-.65,.65])bolt([side*4.196,deck-.3,z],stand,.055,'x').rotation.y=side*Math.PI/2
  for(const x of [2.24+side*1.32,ox+side*1.04])bolt([x,deck+.006,.515],stand,.058,'y')
 }
 for(const x of [-4.031,4.031])bolt([x,deck-.29,front+.006],stand,.052)
 for(const x of [ox-.96,ox+.96]){
  const h=oy-deck
  soft([.512,.099,.535],marine,[x,deck+.0495,-.465],stand,.042)
  soft([.267,h-.099,.223],steel,[x,(deck+oy+.099)/2,-.49],stand,.031)
  const heel=deck+.1345,cap=oy-.294
  box([.139,cap-heel,.021],navy,[x,(heel+cap)/2,-.612],stand)
  cyl('z',.187,.058,marine,[x,oy,-.3495],stand)
  // The rear fastening plate bridges the square post and the round boss.
  box([.214,.294,.018],marine,[x,oy-.147,-.6105],stand)
  for(const dy of [-.066,-.228])bolt([x,oy+dy,-.6255],stand,.041).rotation.y=Math.PI
 }
 pack(stand)

 // Stops are detents, not a linear degree scale. Each is labelled separately
 // to keep the two exact critical angles reachable on a narrow touchscreen.
 const drive=control(named(group([0,deck-.176,front]),slots[2].name),2)
 const X=j=>-3.712+.518*j
 named(soft([6.111,.075,.054],steel,[-.863,0,.027],drive,.021),'入射角滑轨')
 const stops=angles.map((degrees,j)=>{
  const detent=control(named(group([X(j),-.252,0],drive),'角度档'+j),2,j)
  soft([.491,.223,.02],j===index?marine:dark,[0,0,.01],detent,.01)
  box([.024,.06,.012],j===index?amber:grid,[0,.15,.006],detent)
  text(angle(degrees),.453,.178,[0,0,.024],detent,j===index?'#ffd65b':'#b7d3ed')
  return new T.Vector3(X(j),deck-.176,front+.149)
 })
 const knob=control(named(group([X(index),0,.149],drive),'slider-bending-angle'),2)
 knob.userData.slide=true
 named(soft([.43,.257,.19],amber,[0,0,0],knob,.048),'金色握把')
 for(const x of [-.077,0,.077])box([.018,.148,.014],dark,[x,0,.102],knob)
 for(const x of [-.091,0,.091])box([.023,.009,.103],dark,[x,.133,0],knob)
 soft([1.614,.438,.055],marine,[3.047,-.126,.0275],drive,.024)
 soft([1.54,.361,.018],dark,[3.047,-.126,.064],drive,.009)
 text('入射角  '+angle(angles[index]),1.41,.26,[3.047,-.126,.079],drive,'#ffd777')
 return stops
}

function consolePanel(p,colors,v,data){
 const {group,box,soft,steel,marine,chrome,cyl,sleeve,bolt,pack,text}=p
 const {navy,dark,amber,mint,ice,light,grid}=colors
 const panel=named(group([2.25,.34,0]),'测角控制台')
 const shell=group([0,0,0],panel)
 for(const x of [-1.35,1.35]){
  soft([.526,.049,.746],steel,[x,-2.1055,-.274],shell,.022)
  cyl('y',.179,.051,marine,[x,-2.0555,-.274],shell,.103)
 }
 named(soft([3.69,4.06,.39],navy,[0,0,-.274],shell,.086),'控制台箱体')
 soft([3.611,3.975,.079],marine,[0,0,-.0395],shell,.039)
 for(const x of [-1.705,1.705])for(const y of [-1.859,1.859])bolt([x,y,.006],shell,.056)
 for(let j=-7;j<=7;j++)box([.102,.631,.012],dark,[.162*j,.844,-.475],shell)
 for(const x of [-1.543,1.543])for(const y of [-1.728,1.728]){
  bolt([x,y,-.475],shell,.06).rotation.y=Math.PI
 }
 pack(shell)
 const meters=named(group([0,1.396,0],panel),'角度表')
 soft([3.397,.846,.05],steel,[0,0,.025],meters,.025)
 soft([3.317,.778,.043],dark,[0,0,.0715],meters,.021)
 for(const [j,[title,value]] of [['反射角',data.reflected],['折射角',data.r],['临界角',data.c]].entries()){
  const x=(j-1)*1.096
  text(title,.895,.214,[x,.188,.1],meters,'#bbdbef')
  text(angle(value),1.009,.327,[x,-.112,.1],meters,['#ffdf79','#66ffde','#effaff'][j])
 }
 for(const x of [-.548,.548])box([.014,.55,.01],grid,[x,0,.098],meters)

 // Both medium selectors are fixed on the screen. Their indices describe
 // the upper and lower half-discs even when the light source is off.
 for(const [slot,y,title,items] of [
  [0,.56,'上方',media],[1,-.057,'下方',media],
  [3,-.674,'光源',lamps],[4,-1.291,'探测',['移走','反射','透射','界面']]
 ]){
  const row=control(named(group([-1.336,y,0],panel),slots[slot].name),slot)
  soft([.742,.496,.042],dark,[0,0,.021],row,.021)
  const sample=slot<2
  text(title,.604,.208,[0,sample?.107:0,.047],row,'#ebf7ff')
  if(sample)text('n '+['1','4/3','1.5','2.42'][v[slot]],.646,.191,[0,-.108,.047],row,slot?'#62f8ec':'#ffde71')
  const spacing=2.605/items.length
  for(const [j,label] of items.entries()){
   const active=j===v[slot]
   const key=control(named(group([.431+spacing*(j+.5),0,0],row),row.name+'键'+j),slot,j)
   const surface=slot===3&&j?light[j]:slot===1?mint:amber
   soft([spacing-.022,.526,.061],navy,[0,0,.0305],key,.029)
   soft([spacing-.06,.459,.071],active?surface:dark,[0,0,.0965],key,.035)
   text(label,spacing-.104,.21,[0,0,.14],key,active?'#101c34':'#dceff7')
   if(slot===3&&j&&!active)box([.336,.023,.009],light[j],[0,-.148,.1365],key)
  }
 }
 const led=control(named(group([0,-1.757,0],panel),'探测信号灯'),4)
 soft([2.978,.279,.042],dark,[0,0,.021],led,.021)
 for(const x of [-1.262,1.262])sleeve('z',.064,.087,.03,chrome,[x,0,.057],led)
 const lights=[-1.262,1.262].map(x=>cyl('z',.062,.033,grid,[x,0,.0585],led))
 const hint=data.total?'全反射':data.critical?'临界方向':data.n1===data.n2?'同种介质':!data.i?'垂直入射':data.n1>data.n2?'远离法线':'靠近法线'
 text(data.light?hint+'  ·  '+(data.sensor?sensors[data.sensor]+'探测':'探测器移走'):'待机   请点亮光源',2.23,.207,[0,0,.049],led,'#d7effa')
 return on=>{for(const lamp of lights)lamp.material=on?ice:grid}
}

function band(p,parent,name,inner,outer,start,span,z,material){
 const geometry=new T.RingGeometry(inner,outer,Math.max(8,Math.ceil(span*32)),1,start,span)
 return named(p.mesh(geometry,material,[0,0,z],parent),name)
}

// Physical sectors use the same angular sampling as the printed arcs.
function sector(inner,outer,start,span){
 const n=Math.max(8,Math.ceil(span*32)),outline=[]
 for(let j=0;j<=n;j++){
  const a=start+span*j/n,x=Math.cos(a),y=Math.sin(a)
  outline.push(new T.Vector2(outer*x,outer*y))
  outline.unshift(new T.Vector2(inner*x,inner*y))
 }
 return new T.Shape(outline)
}

function protractor(p,colors,d){
 const {group,box,cyl,mesh,sleeve,bolt,pack,face,text,marine,steel}=p
 const {navy,dark,grid,ice,amber,mint}=colors
 const dial=named(group([ox,oy,0]),'光学量角盘')
 const frame=group([0,0,0],dial)
 named(cyl('z',2.132,.26,navy,[0,0,-.1905],frame,2.132,144),'量角盘背板')
 sleeve('z',2.04,2.124,.107,steel,[0,0,-.007],frame,2.111)
 cyl('z',2.037,.06,dark,[0,0,-.0305],frame,2.037,144)
 sleeve('z',1.967,2.036,.019,marine,[0,0,.009],frame)
 for(let j=0;j<12;j++)bolt(point(2.077,(j+.5)*tau/12,.0525),frame,.024)
 for(let j=0;j<72;j++){
  const a=tau*j/72
  box([.009,.033,.115],marine,point(2.1365,a,-.191),frame).rotation.z=a
 }
 pack(frame)
 const disks=[d.top,d.bottom].map((index,slot)=>{
  const sector=new T.CircleGeometry(1.788,96,slot*Math.PI,Math.PI)
  return control(named(mesh(sector,colors.sample[index],[0,0,.002],dial),slot?'下半介质片':'上半介质片'),slot)
 })
 // The same medium is an uninterrupted field. Keep the reference diameter
 // for measuring directions, even when there is no optical discontinuity.
 named(box([3.573,.019,.006],d.n1===d.n2?grid:ice,[0,0,.006],dial),'界面基准线')
 const marks=control(named(group([0,0,0],dial),'角度尺'),2)
 for(let j=0;j<360;j++){
  const a=j*rad,L=j%10===0?.145:j%5===0?.099:.046
  box([L,j%10===0?.016:.009,.004],j%5?grid:ice,point(rim-L/2,a,.008),marks).rotation.z=a
 }
 for(const sign of [-1,1])for(let j=0;j<12;j++){
  box([.019,.077,.004],ice,[0,sign*(.105+.133*j),.009],marks)
 }
 pack(marks)
 band(p,marks,'分度圈',1.787,1.797,0,tau,.01,grid)
 // One decal holds all 36 labels, with 0° at the two normal directions.
 const labels=face(4,4,(ctx,w,h)=>{
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold '+Math.round(.034*w)+'px Arial, sans-serif'
  for(let j=0;j<36;j++){
   const a=j*10*rad,n=Math.abs(90-(j%18)*10)
   ctx.fillStyle=j%9?'#e6f4ff':'#ffd471'
   ctx.fillText(String(n),w*(.5+.47*Math.cos(a)),h*(.5-.47*Math.sin(a)))
  }
 },[0,0,.013],marks,0,0,0,370)
 // The clear area of the decal must not block clicks on the media.
 if(labels)labels.raycast=()=>{}
 text('界面 90°',.845,.182,[-.972,-.18,.017],disks[1])
 text('法线 0°',.708,.182,[-.48,-1.107,.017],disks[1])
 band(p,dial,'入射点',.052,.077,0,tau,.024,amber)
 if(d.light){
  const arc=(label,start,span,r,m)=>{
   if(span>0)band(p,dial,label,r-.015,r+.015,start,span,.018,m)
  }
  arc('入射角弧',Math.PI/2,d.i*rad,.498,amber)
  if(d.reflected!==null)arc('反射角弧',Math.PI/2-d.i*rad,d.i*rad,.546,amber)
  if(d.r!==null)arc('折射角弧',-Math.PI/2,d.r*rad,.579,mint)
 }
 if(d.sensor){
  const margin=3*rad
  const [start,span]=[null,[margin,Math.PI/2-margin],[-Math.PI/2,Math.PI/2-margin],[-margin,2*margin]][d.sensor]
  const detector=control(named(group([0,0,0],dial),'方向探测器'),4)
  named(p.shape(sector(1.972,2.029,start,span),.0035,amber,[0,0,.02025],detector,0),'探测范围')
  for(const a of [start,start+span])box([.066,.039,.019],amber,point(2.001,a,.0315),detector).rotation.z=a
 }
 return dial
}

function laser(p,colors,d,dial){
 const {group,shape,mesh,soft,cyl,marine,chrome,steel}=p
 const {navy,amber,light}=colors
 // Bridge the raised normal at 90° without burying its dashed markings.
 const rail=(inner,outer)=>sector(inner,outer,84*rad,92*rad)
 named(shape([sector(1.349,1.545,84*rad,5.5*rad),sector(1.349,1.545,90.5*rad,85.5*rad)],
  .0095,marine,[0,0,.00675],dial,0),'弧轨支座')
 named(shape(rail(1.348,1.546),.0025,colors.dark,[0,0,.01275],dial,0),'光源弧轨')
 named(shape([rail(1.348,1.359),rail(1.532,1.546)],.018,steel,[0,0,.023],dial,0),'弧轨挡边')
 const source=control(named(group([0,0,0],dial),'准直光源'),3)
 source.rotation.z=d.i*rad
 named(soft([.176,.16,.036],marine,[0,1.444,.032],source,.017),'弧轨滑靴')
 // The cradle follows eight facets of the 48-sided tube exactly. Flat
 // blocks would touch the housing along just one line.
 const profile=[new T.Vector2(-.055,.05)]
 for(let j=-4;j<=4;j++){
  const a=tau*j/48
  profile.push(new T.Vector2(.11*Math.sin(a),beamZ-.11*Math.cos(a)))
 }
 profile.push(new T.Vector2(.055,.05))
 const cradle=named(shape(new T.Shape(profile),.064,steel,[0,1.449,0],source,0),'光源弧托')
 cradle.rotation.x=Math.PI/2
 cradle.userData.assembly={name:cradle.name,note:'弧托贴合灯筒的下半面。滑靴沿弧轨换档时，出光口始终朝向界面中心。'}
 named(cyl('y',.11,.172,navy,[0,1.458,beamZ],source),'光源筒')
 cyl('y',.113,.032,chrome,[0,1.56,beamZ],source,.106)
 cyl('y',.095,.02,amber,[0,1.586,beamZ],source,.089)
 cyl('y',.099,.047,steel,[0,1.3485,beamZ],source)
 cyl('y',.071,.039,navy,[0,1.3055,beamZ],source,.091)
 named(cyl('y',.064,.016,light[d.light],[0,tip+.008,beamZ],source),'出光口')
 const strip=[]
 for(let j=-4;j<=4;j++){
  const a=tau*j/48
  strip.push(new T.Vector2(.11*Math.sin(a),.11*Math.cos(a)))
  strip.unshift(new T.Vector2(.119*Math.sin(a),.119*Math.cos(a)))
 }
 const rib=new T.ExtrudeGeometry(new T.Shape(strip),{depth:.017,bevelEnabled:false})
 rib.translate(0,0,-.0085)
 for(const y of [1.418,1.46,1.502])mesh(rib,light[d.light],[0,y,beamZ],source).rotation.x=Math.PI/2
}

function rays(p,colors,d,dial){
 if(!d.light)return ()=>false
 const {group,cyl,ball,shape,basic,mesh}=p
 const main=colors.light[d.light],halo=basic(main.color,.15),white=basic('#fffce4')
 const guide=basic(d.light===1?'#ca364e':'#25ad80')
 const branch=control(named(group([0,0,beamZ],dial),'光路'),3)
 const sweep=3,split=.418
 // Feather the two long edges while keeping the leading edge at the
 // actual pulse. Vertex alpha works with or without canvas textures.
 function feather(geometry,alpha){
  const vertices=geometry.attributes.position,rgba=[]
  for(let i=0;i<vertices.count;i++)rgba.push(1,1,1,alpha(vertices.getX(i),vertices.getY(i)))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  return geometry
 }
 const strip=feather(new T.PlaneGeometry(1,.27,1,12),(_,y)=>Math.max(0,1-Math.abs(y)/.135)**1.65)
 const aura=feather(new T.RingGeometry(0,.19,28,6),(x,y)=>Math.max(0,1-Math.hypot(x,y)/.19)**1.5)
 const glow=basic(main.color,.95)
 glow.vertexColors=true
 const glint=basic(d.light===1?'#ffab69':'#84ffd4',.93)
 glint.vertexColors=true
 const core=basic('#fff9cc',.94)
 // Each luminous layer is a single sheet, including the halo disc.
 glow.forceSinglePass=glint.forceSinglePass=core.forceSinglePass=true
 // Arrows share a direction convention with the actual ray segments.
 // At normal incidence the return uses the very same physical line.
 function ray(name,a,length,reverse=false,retrace=false){
  const line=named(group([0,0,0],branch),name)
  line.rotation.z=a
  if(!retrace){
   cyl('x',.016,length,guide,[length/2,0,0],line,.016,12)
   cyl('x',.044,length,halo,[length/2,0,0],line,.044,12)
  }
  const arrow=new T.Shape([[.094,0],[-.074,.068],[-.051,0],[-.074,-.068]].map(v=>new T.Vector2(...v)))
  shape(arrow,.011,main,[length*(retrace?.365:.664),0,.05],line,0).rotation.z=reverse?Math.PI:0
  const pulse=named(ball(.068,white,[0,0,0],line),name+'光点')
  const front=named(mesh(aura,glint,[0,0,.034],line),name+'波头')
  // Separate the two display layers along the viewing axis on an exact
  // retrace. The directions still coincide in the plane of the dial.
  const trail=named(group([0,0,retrace?.004:0],line),name+'光迹')
  mesh(strip,glow,[0,0,.019],trail).renderOrder=1
  mesh(new T.PlaneGeometry(1,.039),core,[0,0,.026],trail).renderOrder=2
  front.renderOrder=3
  return (enabled,t)=>{
   pulse.visible=front.visible=enabled
   pulse.position.x=front.position.x=length*(reverse?1-t:t)
   // Keep the luminous head out of the degree labels. The measured
   // centre still reaches the last graduation, or the source on return.
   const clearance=length-pulse.position.x+(reverse||retrace?0:.014)
   pulse.scale.x=Math.min(1,clearance/.068)
   front.scale.x=Math.min(1,clearance/.19)
   const span=length*t
   // Keep the incident segment illuminated while the outgoing fronts
   // travel. A returning pulse at normal incidence reuses this segment.
   trail.visible=span>0
   trail.scale.x=span||1
   trail.position.x=reverse?length-span/2:span/2
  }
 }
 const incoming=ray('入射线',Math.PI/2+d.i*rad,tip,true)
 const outgoing=[]
 if(d.reflected!==null)outgoing.push(ray('反射线',Math.PI/2-d.i*rad,d.i?rim:tip,false,!d.i))
 if(d.r!==null)outgoing.push(ray('折射线',d.r*rad-Math.PI/2,rim))
 const marker=d.hit?named(cyl('z',.045,.025,main,
  point(2.001,d.sensor===1?Math.PI/2-d.i*rad:d.r*rad-Math.PI/2,.061),dial),'探测亮点'):null
 if(marker){
  // At normal incidence the receiver sits on the raised end stop.
  const seat=d.i===0?.041:.022
  named(cyl('y',.018,.0485-seat,p.marine,[0,(seat+.0485)/2-.061,0],marker,.023,24),'探测亮点座')
 }
 return fraction=>{
  const cycle=fraction*sweep,t=cycle===sweep?1:cycle%1
  incoming(t<=split,Math.min(1,t/split))
  for(const advance of outgoing)advance(t>split,Math.max(0,(t-split)/(1-split)))
  const on=d.hit&&cycle>=1
  if(marker)marker.visible=on
  return on
 }
}

function create(values){
 const d=trace(values),k=makeKit(),p=workshop(k),{mat,basic}=p
 const colors={
  navy:mat('#16325a',1,.32,.31),dark:basic('#071d34'),grid:basic('#7398b3'),
  amber:basic('#ffc34b'),mint:basic('#38efd3'),ice:basic('#e4f5ff'),
  sample:['#102d49','#165c75','#235281','#514b77'].map(color=>basic(color)),
  light:['#536782','#ff515d','#48fb92'].map(color=>basic(color))
 }
 const duration=d.light?7.5:0
 const stops=base(p,colors,values[2])
 const lamps=consolePanel(p,colors,values,d)
 packLabels(k)
 // Only fixed hardware. Optical components are built after this upload.
 batchRigidParts(k,k.root)
 const dial=protractor(p,colors,d)
 laser(p,colors,d,dial)
 const light=rays(p,colors,d,dial)
 function update(seconds){
  const phase=duration?T.MathUtils.clamp(seconds/duration,0,1):0
  lamps(light(phase))
 }
 update(0)
 return {root:k.root,update,duration,stops}
}
