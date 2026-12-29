import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {makeKit,texture} from '../primitives.js'
import {named,rad,workshop} from '../instrument-parts.js'

const angles=[null,0,10,15,20,25,30,35,40,45,50]
const surfaces=[
 null,
 {name:'理想光滑',s:0,k:0,color:'#a8e4ed'},
 {name:'塑料板',s:.25,k:.2,color:'#42bfb3'},
 {name:'木板',s:.5,k:.3,color:'#ebb470'},
 {name:'橡胶垫',s:1,k:.8,color:'#52556d'}
]
const masses=[0,.5,1,1.5,2],lengths=[.5,1,1.5,2],steps=[0,.1,.2,.3]
const slots=[
 {name:'斜面倾角',options:angles.map(a=>a===null?'未装斜面':a+'°')},
 {name:'接触面',options:surfaces.map(m=>m?m.name+' '+m.s+' / '+m.k:'未铺面')},
 {name:'滑块质量',options:masses.map(m=>m?m+' kg':'未装滑块')},
 {name:'测量区间',options:lengths.map(x=>x+' m')},
 {name:'频闪间隔',options:steps.map(t=>t?t+' s':'关')}
]
const slow=5,g=10,fmt=(v,u)=>Math.round(v*1000)/1000+' '+u

function measure([a,b,c,d,e]){
 const angle=angles[a],surface=surfaces[b],mass=masses[c],length=lengths[d],step=steps[e]
 const setup={angle,surface,mass,length,step}
 if(angle===null||!surface||!mass)return {...setup,duration:0}
 const normal=mass*g*Math.cos(angle*rad),drive=mass*g*Math.sin(angle*rad)
 const max=surface.s*normal
 // Classify before rounding the force readings. At the limiting angle
 // a block released without any impulse may still remain at rest.
 const critical=max>0&&Math.abs(drive-max)<1e-10
 const moving=!critical&&drive>max
 const friction=moving?surface.k*normal:drive
 const acceleration=(drive-friction)/mass
 const time=moving?Math.sqrt(2*length/acceleration):0
 return {...setup,normal,drive,max,critical,moving,friction,acceleration,time,duration:time*slow}
}

function solve(values){
 const {angle,surface,mass,normal,drive,max,critical,moving,friction,acceleration,time}=measure(values)
 const missing=[angle===null&&'斜面',!surface&&'接触面',!mass&&'滑块'].filter(Boolean)
 if(missing.length)return {headline:'待装配',detail:'请装上'+missing.join('、')+'，再从零刻线静止释放。',
  readings:['沿坡分力','摩擦力','加速度','到线用时'].map(name=>[name,'—'])}
 const readings=[
  ['沿坡分力',fmt(drive,'N')],[moving?'滑动摩擦力':'静摩擦力',fmt(friction,'N')],
  ['加速度',fmt(acceleration,'m/s²')],['到线用时',moving?fmt(time,'s'):'—']
 ]
 const headline=moving?'滑块加速下滑':critical?'达到静摩擦上限，仍静止':'滑块保持静止'
 let detail='支持力为 '+fmt(normal,'N')+'，最大静摩擦力为 '+fmt(max,'N')+'。'
 if(moving)detail+='重力沿坡分力超过上限。'+(friction?'滑动摩擦力沿坡向上。':'光滑面没有摩擦力。')+'到线速率为 '+fmt(acceleration*time,'m/s')+'。'
 else detail+=angle?'静摩擦力沿坡向上，恰好抵消重力沿坡分力。':'水平放置时，滑块没有沿面滑动的趋势，摩擦力为零。'
 return {headline,detail,readings}
}

export const lab={
 title:'斜面与摩擦',clockScale:1/slow,
 intro:'点击左侧样片换接触面，观察右侧三条力的大小。切到正面，沿斜尺读橙色滑块的中央指针，每小格 0.1 m。拖动青色手柄改变终点。打开频闪，白点记下等时间隔的位置。',
 rule:'重力沿坡分力为 mg sin θ，支持力 N＝mg cos θ。沿坡分力不超过 μₛN 时，静摩擦力与之平衡。超过上限才下滑，此时摩擦力大小为 μₖN，加速度 a＝g(sin θ−μₖ cos θ)。沿坡位移 x＝at²/2。',
 limit:'取 g＝10 m/s²，从静止释放，忽略空气阻力与翻滚。接触面后的两个数依次是静、动摩擦因数，均为假设值。三条力的量程都是 0 至 20 N。慢放 5 倍，计时显示模拟时间。指针到线时画面定格。读数最多保留三位小数。',
 source:['OpenStax《大学物理》第 1 卷 6.2 节，摩擦力与斜面','https://openstax.org/books/university-physics-volume-1/pages/6-2-friction'],
 slots,presets:[
  {name:'木板下滑',values:[6,3,2,3,2]},
  {name:'临界静止',values:[9,4,2,3,2]},
  {name:'跨过临界角',values:[10,4,2,3,2]},
  {name:'光滑斜面',values:[6,1,2,3,2]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const unit=2,deck=-2.05,edge=2.52,depth=.49
// Both the sample and the full-size strip use the same finish. Printed
// grain or tread introduces no ridges into the sliding contact.
function finish(mat,index){
 const m=mat(surfaces[index].color,1,[0,.51,.15,.06,.02][index],[0,.18,.3,.51,.8][index])
 if(typeof document==='undefined')return m
 m.map=texture(512,128,(c,w,h)=>{
  c.fillStyle='#fff'
  c.fillRect(0,0,w,h)
  if(index===3){
   for(let j=0;j<32;j++){
    c.beginPath()
    for(let x=0;x<=w;x+=4){
     const y=4*j+2*Math.sin(x/44+j/2)+Math.sin(x/18+j)+6*Math.sin(j/5)*Math.exp(-((x-158)**2)/760)
     c.lineTo(x,y)
    }
    c.strokeStyle='rgba(91,44,22,'+(.08+.06*Math.cos(4*j))+')'
    c.lineWidth=1+j%3
    c.stroke()
   }
  }else if(index===4){
   c.strokeStyle='#b4bfd2'
   c.lineWidth=2
   for(let x=-h;x<w+h;x+=21)for(const d of [-1,1]){
    c.beginPath();c.moveTo(x,0);c.lineTo(x+d*h,h);c.stroke()
   }
  }else{
   const gradient=c.createLinearGradient(0,0,index===1?94:0,128)
   for(const [t,v] of [[0,'#cfe0ec'],[.46,'#fff'],[.67,'#dbe6ef'],[1,'#fff']])gradient.addColorStop(t,v)
   c.fillStyle=gradient;c.fillRect(0,0,w,h)
  }
 })
 return m
}

// Local +x runs downhill. The origin lies on the contact surface at the
// one-metre mark, so scale, pointer and flash positions share one transform.
const X=distance=>unit*(distance-1)
// Like the workshop assemblies, retain the named meshes on the picking
// layer. Each fixed scale is drawn with a single array of coloured marks.
function tickRow(parent,ticks){
 const row=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),ticks.length)
 const size=new T.Vector3(),matrix=new T.Matrix4()
 ticks.forEach((tick,i)=>{
  const {width,height,depth}=tick.geometry.parameters
  row.setMatrixAt(i,matrix.compose(tick.position,tick.quaternion,size.set(width,height,depth)))
  row.setColorAt(i,tick.material.color)
  tick.layers.set(1)
 })
 row.raycast=()=>{}
 row.userData.helper=true
 parent.add(row)
}

// Bake the sample trays, keys and scales once per finish.
// Each original remains addressable by the picking ray.
function panelRows(root){
 const sets=new Map()
 root.updateMatrixWorld(true)
 for(const group of root.children){
  if(group.name==='高支架'||group.name==='低支架')continue
  group.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||!o.layers.isEnabled(0)||o.material.map||o.material.transparent)return
   if(!sets.has(o.material))sets.set(o.material,[])
   sets.get(o.material).push(o)
  })
 }
 for(const [paint,pieces] of sets){
  if(pieces.length<2)continue
  const sections=pieces.map(part=>{
   const g=part.geometry.clone().applyMatrix4(part.matrixWorld)
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,j)=>j))
   part.layers.set(1)
   part.userData.batchSource=true
   return g
  })
  const row=new T.Mesh(mergeGeometries(sections),paint)
  sections.forEach(g=>g.dispose())
  row.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const part of pieces)part.raycast(ray,hits)
  }
  row.userData.helper=true
  root.add(row)
 }
}
// Both ends of the brace are cut to the post facets. A circular
// approximation leaves small gaps between the vertices of each post.
const postRadius=.149,postOffset=.246,postSides=32
const stationAngle=2*Math.PI/postSides
function postFace(x){
 const side=Math.floor(Math.asin(Math.abs(x)/postRadius)/stationAngle)
 const a=(side+.5)*stationAngle
 return (postRadius*Math.cos(stationAngle/2)-Math.abs(x)*Math.sin(a))/Math.cos(a)
}
// A small saddle gives the screw a flat bearing face on a round post.
function screwSeat(){
 const geo=new T.BoxGeometry(2,.07,2,4)
 const v=geo.attributes.position
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),offset=Math.abs(x)===.5?postRadius*Math.sin(stationAngle):.036
  const at=Math.sign(x)*offset
  v.setXYZ(i,at,v.getY(i),v.getZ(i)>0?.156:postFace(at))
 }
 geo.computeVertexNormals()
 return geo
}
function braceGeometry(){
 const station=i=>postRadius*Math.sin(i*stationAngle)
 const half=[0,station(1),station(2),station(3),station(4),.111,.119,station(5),.1265,.127]
 const n=half.length-1,geo=new T.BoxGeometry(2,.054,2,2*n)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=half[Math.round(Math.abs(p.getX(i))*n)]
  const extent=postFace(x)
  const y=.011+Math.sqrt(Math.max(0,.016**2-Math.max(0,x-.111)**2))
  p.setXYZ(i,Math.sign(p.getX(i))*x,Math.sign(p.getY(i))*y,Math.sign(p.getZ(i))*(postOffset-extent))
 }
 geo.computeVertexNormals()
 return geo
}
function create(values){
 const data=measure(values)
 const {angle,surface,mass,length,step,time,duration}=data
 const k=makeKit(),{root}=k
 const {group,mesh,box,cyl,text,face,shape,mat,basic,marine,steel,chrome,rubber,pack}=workshop(k)
 const tag=(o,i)=>{o.userData.slot=i;return o}
 const navy=mat('#15334e'),screen=mat('#081b31'),amber=basic('#ffb433'),cyan=basic('#38f7da'),ice=basic('#effcff')
 // The small bezels and pads only need a single chamfer. Keep the finer
 // radius on the main housings and share identical pads across the kit.
 const pads=new Map()
 const soft=(size,m,p,parent,r)=>{
  if(Math.min(...size)>.25)return k.soft(size,m,p,parent,r)
  const key=size.join(',')+','+r
  if(!pads.has(key))pads.set(key,new RoundedBoxGeometry(...size,1,r))
  return mesh(pads.get(key),m,p,parent)
 }
 const cap=(parent,x,y,z,dir=1,r=.046)=>{
  cyl('z',r,.013,steel,[x,y,z+dir*.0065],parent,r,16)
  cyl('z',r*.49,.004,screen,[x,y,z+dir*.015],parent,r*.49,6)
 }
 const skins=surfaces.map((s,i)=>s&&finish(mat,i))
 const frame=group()
 named(soft([8.56,.52,1.96],navy,[0,deck-.26,0],frame,.062),'底座')
 for(const x of [-3.9,3.9])for(const z of [-.72,.72])cyl('y',.134,.085,rubber,[x,deck-.5625,z],frame,.134,24)
 const rack=-3.895
 soft([.69,.103,.925],marine,[rack,deck+.0515,0],frame,.026)
 named(soft([.584,4.27,.18],navy,[rack,deck+.103+2.135,-.252],frame,.055),'样片架')
 const straps=tag(named(group([rack,0,-.342],frame),'样片架背扣'),1)
 for(let i=1;i<=4;i++){
  const swatch=tag(named(group([rack,2.788-i*1.005,-.162]),'样片'+i),1)
  swatch.userData.value=i
  const selected=i===values[1]
  soft([.664,.936,.17],selected?cyan:marine,[0,0,.085],swatch,.052)
  soft([.592,.858,.067],screen,[0,0,.2035],swatch,.03)
  named(soft([.514,.513,.223],skins[i],[0,.112,.3485],swatch,.054),'试样'+i)
  text(['','光滑','塑料','木板','橡胶'][i],.499,.212,[0,-.284,.243],swatch,selected?'#70ffde':'#e2eff6')
  // Rear retaining straps on the four separate sample trays.
  const strap=group([0,swatch.position.y,0],straps)
  box([.474,.126,.034],selected?cyan:marine,[0,0,-.017],strap)
  for(const side of [-1,1])cap(strap,side*.161,0,-.034,-1,.037)
 }
 const labels=[angle===null?'斜面空位':'倾角 '+angle+'°',surface?.name??'接触面空位',slots[2].options[values[2]],'终点 '+length+' m',step?'闪 '+step+' s':'频闪关']
 for(const [i,label] of labels.entries()){
  const key=tag(named(group([(i-2)*1.68,deck-.26,.98]),slots[i].name),i)
  soft([1.58,.402,.056],marine,[0,0,.028],key,.026)
  soft([1.53,.347,.026],screen,[0,0,.069],key,.012)
  box([.043,.181,.008],[ice,skins[values[1]]||steel,amber,cyan,ice][i],[-.68,0,.086],key)
  text(label,1.224,.247,[.05,0,.086],key)
 }
 // Each meter uses the same fixed 20 N full scale, including when the
 // mass changes. The dial below mirrors the uphill edge of the track.
 const meter=named(group([2.916,0,0]),'测力屏')
 soft([2.485,.094,1.227],marine,[0,deck+.047,0],meter,.038)
 for(const i of [-1,1])cyl('y',.149,.266,steel,[i*.862,deck+.227,-.185],meter)
 soft([2.599,4.1,.417],navy,[0,.36,-.185],meter,.1)
 soft([2.494,3.983,.078],marine,[0,.36,.0625],meter,.036)
 named(soft([2.396,3.883,.034],screen,[0,.36,.1185],meter,.016),'表盘')
 const back=named(group([0,.36,-.3935],meter),'测力屏背盖')
 soft([2.285,3.762,.052],marine,[0,0,-.026],back,.022)
 soft([2.135,3.593,.041],navy,[0,0,-.0725],back,.02)
 for(const x of [-.941,.941])for(const y of [-1.646,1.646])cap(back,x,y,-.093,-1,.054)
 for(const side of [-1,1])for(let i=0;i<7;i++){
  const x=(i-3)*.217,y=side*1.271
  box([.075,.434,.008],screen,[x,y,-.097],back)
  box([.021,.434,.014],marine,[x-.048,y,-.1],back)
 }
 const pink=basic('#fc879c'),blue=basic('#36566f')
 text('沿坡受力 / N',1.824,.276,[0,2.04,.142],meter)
 for(const side of [-1,1])box([.27,.021,.009],blue,[side*.92,2.04,.14],meter)
 const series=[
  ['重力分力',data.drive,amber,'#ffbf5e'],
  ['静摩擦上限',data.max,pink,'#ff95ab'],
  [data.moving===undefined?'摩擦力':data.moving?'滑动摩擦力':'静摩擦力',data.friction,cyan,'#60ffe2']
 ]
 const span=2.095
 for(const [j,[label,force,tone,color]] of series.entries()){
  const y=1.656-.626*j
  text(label,1.19,.225,[-.47,y,.142],meter,color)
  text(force===undefined?'—':fmt(force,'').trim(),.847,.235,[.628,y,.142],meter)
  named(box([span,.125,.012],blue,[0,y-.227,.1415],meter),'量程'+j)
  if(force){
   const width=span*force/20
   named(box([width,.125,.012],tone,[(width-span)/2,y-.227,.1535],meter),'示力条'+j)
  }
  for(let i=0;i<=4;i++)box([.017,.038,.012],ice,[span*(i/4-.5),y-.322,.1415],meter)
 }
 const dial=tag(named(group([.338,-1.294,.1355],meter),'倾角仪'),0)
 // One printed face for the common force scale and the angle graduations.
 // All coordinates refer to the actual tick centres below.
 face(2.386,1.6,(ctx,w,h)=>{
  ctx.font='700 '+Math.floor(h*.076)+'px Arial, sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#aacde0'
  const label=(n,x,y)=>ctx.fillText(String(n),w*(.5+x/2.386),h*(.5-(y+.754)/1.6))
  for(let i=0;i<=4;i++)label(i*5,span*(i/4-.5),-.025)
  for(let i=0;i<=50;i+=10)label(i,.338-1.409*Math.cos(i*rad),-1.294+1.409*Math.sin(i*rad))
 },[0,-.754,.137],meter)
 const dialTicks=[]
 for(let j=0;j<=10;j++){
  const theta=j*5*rad,c=Math.cos(theta),s=Math.sin(theta),r=1.245
  const l=j%2?.067:.118
  const tick=named(box([l,.022,.012],j%2?blue:ice,[-r*c,r*s,.006],dial),'角刻'+j)
  tick.rotation.z=-theta
  dialTicks.push(tick)
 }
 tickRow(dial,dialTicks)
 if(angle!==null){
  const needle=named(group([0,0,.028],dial),'倾角针')
  needle.rotation.z=-angle*rad
  shape(new T.Shape([new T.Vector2(-1.168,0),new T.Vector2(0,.061),new T.Vector2(0,-.061)]),.018,amber,[0,0,0],needle,0)
  cyl('z',.122,.019,steel,[0,0,.0095],dial)
  cyl('z',.122,.038,marine,[0,0,.056],dial)
  cyl('z',.057,.024,chrome,[0,0,.087],dial)
 }
 text('倾角',.594,.204,[.33,.765,.006],dial)
 text(angle===null?'—':angle+'°',.705,.36,[.33,.443,.006],dial,'#ffbf5e')
 const model={root,duration,update(){}}
 if(angle===null){panelRows(root);return model}
 const a=angle*rad
 const rail=tag(named(group([-.98,-1.70+edge*Math.sin(a)+depth*Math.cos(a),0]),'斜面'),0)
 rail.rotation.z=-a
 rail.updateMatrix()
 named(box([2*edge,depth-.08,1.18],navy,[0,-(depth+.08)/2,0],rail),'斜面梁')
 if(surface)tag(named(box([2*edge,.08,1.18],skins[values[1]],[0,-.04,0],rail),'接触层'),1)
 // The two jacks slide along the base. Cut both saddles to the actual
 // underside of the beam, with no vertical post penetrating the slope.
 const crossbar=braceGeometry(),seatPad=screwSeat()
 for(const sign of [-1,1]){
  const p=new T.Vector3(sign*edge,-depth,0).applyMatrix4(rail.matrix)
  const x=p.x-sign*.31,y=p.y+sign*.31*Math.tan(a),rise=.18*Math.tan(a)
  const jack=tag(named(group([x,deck,0]),sign<0?'高支架':'低支架'),0)
  const h=y-rise-.105-deck
  soft([.518,.084,.949],marine,[0,.042,0],jack,.03)
  // Both short and extended jacks retain a collar and a transverse brace.
  // Keep the upper sleeve below the saddle even at the horizontal setting.
  const split=.084+(h-.084)*.59
  const brace=split-Math.min(.113,(split-.084)*.45)
  named(mesh(crossbar,marine,[0,brace,0],jack),'支架横撑')
  for(const z of [-postOffset,postOffset]){
   cyl('y',postRadius,split-.084,navy,[0,(split+.084)/2,z],jack,postRadius,postSides)
   cyl('y',.154,.025,steel,[0,split+.0125,z],jack,.154,32)
   cyl('y',.097,h-split-.025,chrome,[0,(split+.025+h)/2,z],jack,.097,28)
   const signZ=Math.sign(z)
   named(mesh(seatPad,marine,[0,brace,z],jack),'横撑螺钉座').rotation.y=signZ<0?Math.PI:0
   cap(jack,0,brace,z+signZ*.156,signZ,.033)
   for(const side of [-1,1]){
    const x=side*.191
    cyl('y',.035,.015,steel,[x,.0915,z],jack,.035,12)
    cyl('y',.019,.005,screen,[x,.1015,z],jack,.019,6)
   }
  }
  const seat=new T.Shape([new T.Vector2(-.18,0),new T.Vector2(.18,0),new T.Vector2(.18,.105),new T.Vector2(-.18,.105+2*rise)])
  named(shape(seat,.876,marine,[0,h,0],jack,0),'托座')
  for(const side of [-1,1])cap(jack,-.065,h+.054+rise,side*.438,side,.04)
  pack(jack)
 }
 // A guide under the front lip carries the handle at every detent. The
 // end stops clear its full width, and the rail stays ahead of both seats.
 const guide=tag(named(group([0,-depth,.59],rail),'终点导轨'),3)
 named(box([4.56,.157,.082],marine,[0,-.0785,-.041],guide),'导轨承面')
 box([4.56,.018,.06],steel,[0,-.166,-.041],guide)
 for(const side of [-1,1]){
  const x=side*2.337
  soft([.114,.214,.097],navy,[x,-.107,-.0485],guide,.018)
  cap(guide,x,-.106,0,1,.04)
 }
 // The far side exposes the joint between the carrier and its end plates.
 const rear=named(group([0,-.283,-.59],rail),'背面加强条')
 for(const y of [-.126,.126])box([4.616,.049,.042],marine,[0,y,-.021],rear)
 for(const side of [-1,1]){
  soft([.177,.359,.044],steel,[side*2.396,0,-.022],rear,.019)
  for(const y of [-.1,.1])cap(rear,side*2.396,y,-.044,-1,.038)
 }
 const rulerTicks=[]
 for(let j=0;j<=20;j++){
  const x=X(j/10),major=j%5===0,h=major?.106:.061
  const tick=named(box([major?.024:.012,h,.008],ice,[x,-.102-h/2,.594],rail),'斜尺'+j)
  rulerTicks.push(tick)
  if(major){
   const label=text(String(j/10),.36,.164,[x,-.286,.60],rail)
   for(const node of [tick,label])if(node&&j)Object.assign(node.userData,{slot:3,value:j/5-1})
  }
 }
 tickRow(rail,rulerTicks)
 text('m',.23,.195,[-2.323,-.265,.60],rail)
 for(const sign of [-1,1]){
  cyl('z',.072,.019,steel,[sign*2.338,-.414,.5995],rail,.072,24)
  cyl('z',.037,.007,rubber,[sign*2.338,-.414,.6125],rail,.037,6)
 }
 const end=tag(named(group([X(length),-.615,.639],rail),'终点手柄'),3)
 end.userData.slide=true
 soft([.408,.23,.098],cyan,[0,0,0],end,.029)
 const tab=new T.Shape([new T.Vector2(-.087,.115),new T.Vector2(.087,.115),new T.Vector2(0,.176)])
 shape(tab,.063,cyan,[0,0,-.0175],end,0)
 for(const x of [-.063,0,.063])box([.023,.123,.01],navy,[x,0,.054],end)
 model.stops=lengths.map(x=>new T.Vector3(X(x),end.position.y,end.position.z).applyMatrix4(rail.matrix))
 if(surface){
  // Print the finish line flush with the surface. A raised physical strip
  // here would run through the block over the last half block length.
  const ink=cyan.clone()
  ink.polygonOffset=true
  ink.polygonOffsetFactor=ink.polygonOffsetUnits=-1
  const line=tag(named(mesh(new T.PlaneGeometry(.043,1.18),ink,[X(length),0,0],rail),'终点线'),3)
  line.rotation.x=-Math.PI/2
  tag(box([.043,.078,.008],cyan,[X(length),-.04,.594],rail),3)
 }
 panelRows(root)
 if(!surface||!mass)return model
 const slider=tag(named(group([X(0),0,0],rail),'滑块'),2)
 named(box([.616,.038,.756],rubber,[0,.019,0],slider),'滑块底面')
 named(soft([.68,.305,.8],mat('#fb7a25'),[0,.1905,0],slider,.021),'橙块')
 soft([.581,.059,.682],navy,[0,.3725,0],slider,.023)
 text(mass+' kg',.507,.186,[0,.405,-.075],slider,'#fff8df',-Math.PI/2)
 for(let j=0;j<mass*2;j++)box([.072,.012,.115],amber,[(j+.5-mass)*.118,.408,.153],slider)
 // Keep the central pointer unobstructed. Side inserts repeat the top
 // weights in profile, and the rear plate reports the selected mass.
 for(let j=0;j<mass*2;j++){
  const x=(j%2?1:-1)*(.15+.091*Math.floor(j/2))
  named(box([.056,.128,.015],navy,[x,.19,.4075],slider),'配重标记'+j)
 }
 soft([.559,.196,.021],navy,[0,.19,-.4105],slider,.01)
 text(mass+' kg',.487,.161,[0,.19,-.424],slider,'#ffcf63',0,Math.PI)
 named(box([.161,.126,.231],steel,[0,.176,.5155],slider),'指针臂')
 const point=new T.Shape([new T.Vector2(0,0),new T.Vector2(-.083,.188),new T.Vector2(-.083,.321),
  new T.Vector2(.083,.321),new T.Vector2(.083,.188)])
 named(shape(point,.038,amber,[0,-.082,.65],slider,0),'滑块指针')
 cyl('z',.033,.009,navy,[0,.176,.6735],slider)
 pack(slider)
 const marks=[],stamp=duration&&step?new T.CylinderGeometry(.031,.031,.008,20).rotateX(Math.PI/2):null
 if(duration&&step)for(let j=0;j*step<=time+1e-10;j++){
  const x=X(data.acceleration*(j*step)**2/2)
  const dot=tag(named(mesh(stamp,ice,[x,-.401,.594],rail),'频闪点'+j),4)
  // Keep the first, closely spaced marks separate even at low acceleration.
  const gap=unit*data.acceleration*step**2/2*Math.max(1,2*j-1)
  dot.scale.x=Math.min(1,.42*gap/.031)
  marks.push(dot)
 }
 // The visible samples are always a prefix, even during backward seeks.
 const flashes=marks.length?new T.InstancedMesh(stamp,ice,marks.length):null
 if(flashes){
  marks.forEach((dot,j)=>{
   dot.updateMatrix()
   flashes.setMatrixAt(j,dot.matrix)
   dot.layers.set(1);dot.userData.batchSource=true
  })
  flashes.userData.helper=true
  flashes.computeBoundingSphere()
  rail.add(tag(flashes,4))
 }
 model.update=t=>{
  const now=T.MathUtils.clamp(t,0,duration)/slow
  slider.position.x=X(Math.min(length,data.acceleration*now**2/2))
  if(flashes){
   const count=Math.min(marks.length,1+Math.floor((now+1e-10)/step))
   marks.forEach((dot,j)=>{dot.visible=j<count})
   flashes.count=count
  }
 }
 model.update(0)
 return model
}
