import * as T from 'three'
import {makeKit} from '../primitives.js'
import {named,tau,workshop} from '../instrument-parts.js'

const diameters=[0,10,12,16,20],turns=[0,.25,.5,.75,1,1.25,1.5,2]
const fractions=['0','1/4','1/2','3/4','1','1 又 1/4','1 又 1/2','2']
const origins=[150,160,175,180,200],directions=['向右','向左'],spacing=[5,10,20,25]
const round=n=>Math.round(n*100)/100
const cm=n=>round(n)+' cm'
const slots=[
 {name:'滚轮直径',options:diameters.map(d=>d?cm(d):'未装')},
 {name:'滚动圈数',options:fractions.map(s=>s+' 圈')},
 {name:'起点刻度',options:origins.map(cm)},
 {name:'滚动方向',options:directions},
 {name:'标线间距',options:spacing.map(cm)}
]
function measure([i,j,k,l,h]){
 const diameter=diameters[i],laps=turns[j],start=origins[k],sign=l?-1:1,step=spacing[h]
 const circumference=Math.PI*diameter,distance=circumference*laps,finish=start+sign*distance
 // Count only multiples strictly beyond the starting position. Negating
 // the road coordinate lets the same half-open interval work both ways.
 const count=Math.floor(sign*finish/step)-Math.floor(sign*start/step)
 return {diameter,laps,start,sign,step,circumference,distance,finish,count,duration:distance?8:0}
}
function solve(values){
 const {diameter,laps,start,distance,finish,circumference,count,sign}=measure(values)
 const fields=['滚轮周长','滚动路程','终点刻度','经过标线']
 const data=diameter?[cm(circumference),cm(distance),cm(finish),count+' 条']:[]
 const readings=fields.map((name,j)=>[name,data[j]??'—'])
 if(!diameter)return {readings,headline:'等待装轮',detail:'先选一个滚轮直径，再拖动圈数手柄。看看轮上的橙点什么时候回到底部。'}
 if(!laps)return {readings,headline:'滚轮停在起点',detail:'轮子没有转，里程计从零开始，终点和起点都在 '+cm(start)+'。'}
 const headline=directions[values[3]]+'滚动 '+slots[1].options[values[1]]
 const detail='轮子每滚一圈前进约 '+cm(circumference)+'。从 '+cm(start)+' 出发，'+
  (sign>0?'加上':'减去')+'滚动路程，终点约在 '+cm(finish)+'。'+(sign>0?'':'向左走，里程计也往上数。')
 return {readings,headline,detail}
}

export const lab={
 title:'滚轮测距车',
 intro:'拖动前方手柄选圈数，点轮子换直径。看左上方放大的橙点转到哪里，再切到正面，沿路尺读车轮正下方的指针。经过的青色标线会变黄。',
 rule:'车轮贴着地面滚动一圈，走过的路正好有一个轮周长。周长等于直径乘圆周率 π，滚动路程等于周长乘圈数。向右滚，终点刻度等于起点加路程。向左滚，就用起点减路程。',
 limit:'轮子是正圆，只滚不滑。路尺每小格 1 cm，换起点或方向时会换一段路尺。标线画在间距的整倍数处，起点线不计，正好到达的线计入。用未取整的路程数线，长度读数最多保留两位小数。进度表示已滚完的比例。',
 source:['OpenStax《大学物理》第一卷 11.1 滚动与弧长','https://openstax.org/books/university-physics-volume-1/pages/11-1-rolling-motion'],
 slots,presets:[
  {name:'滚一圈',values:[3,4,2,0,1]},
  {name:'换大轮',values:[4,4,2,0,1]},
  {name:'半圈返回',values:[3,2,2,1,1]},
  {name:'两圈测距',values:[2,7,1,0,2]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const unit=.0535,deck=-.809,railZ=-.682,hubZ=.083
const sides=[-1,1],railY=[deck+.198,deck+.765]
function control(o,slot,value){
 o.userData.slot=slot
 if(value!==undefined)o.userData.value=value
 return o
}

// The painted strips and LED segments never move relative to their parent.
// Keep the named picking meshes on layer 1 and draw their colours together.
function lightBoxes(parent,boxes,name,dynamic=false){
 const batch=named(new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),boxes.length),name)
 const size=new T.Vector3(),local=new T.Matrix4()
 parent.updateWorldMatrix(true,true)
 const inverse=parent.matrixWorld.clone().invert()
 boxes.forEach((box,i)=>{
  const {width,height,depth}=box.geometry.parameters
  local.multiplyMatrices(inverse,box.matrixWorld).scale(size.set(width,height,depth))
  batch.setMatrixAt(i,local)
  batch.setColorAt(i,box.material.color)
  box.layers.set(1)
  box.userData.batchSource=true
 })
 if(dynamic)batch.instanceColor.setUsage(T.DynamicDrawUsage)
 batch.raycast=()=>{}
 batch.userData.helper=true
 parent.add(batch)
 return batch
}

function makeRoad(k,p,state,values){
 const {group,mesh,soft,box,cyl,bolt,pack,text,marine,chrome,steel,rubber}=k
 const {navy,face,gray,ice,mint,amber,pink}=p
 const {start,sign,step}=state
 const frame=named(group(),'车架')
 named(soft([8.574,.764,1.784],navy,[0,deck-.453,-.038],frame,.061),'底台')
 named(soft([8.515,.071,1.718],gray,[0,deck-.0355,-.023],frame,.027),'路面')
 for(const s of sides){
  for(const t of sides)cyl('y',.154,.091,rubber,[s*3.865,deck-.8805,t*.628],frame)
  // The top of each bracket meets the flat underside of the deck.
  // Its sloped face mates with the back of the 45° control panel.
  const joint=-1.969+1.089-.0895*Math.SQRT2
  const bracket=new T.Shape([[.632,deck-.835],[.695,deck-.835],[.735,joint-.735],
   [1.12,joint-1.12],[1.044,-2.203],[.632,-1.810]].map(p=>new T.Vector2(...p)))
  k.shape(bracket,.152,steel,[s*2.418,0,0],frame,0).rotation.y=-Math.PI/2
  soft([.423,.099,.404],marine,[s*4.012,deck+.0495,railZ],frame,.034)
  named(soft([.301,1.139,.306],navy,[s*4.012,deck+.6685,railZ],frame,.042),s<0?'左立柱':'右立柱')
  for(const y of railY)bolt([s*4.012,y,railZ+.159],frame,.06)
 }
 for(const [j,y] of railY.entries()){
  named(cyl('x',.044,7.723,steel,[0,y,railZ],frame),'导轨'+j)
 }
 // A narrow front guide carries the reading cursor, leaving the
 // measuring tyre and the unfolded strip unobstructed.
 named(box([8.212,.016,.012],steel,[0,deck-.075,.873],frame),'指针导轨')
 for(const s of sides){
  box([.064,.119,.029],marine,[s*4.138,deck-.1245,.8685],frame)
  cyl('z',.022,.011,chrome,[s*4.138,deck-.15,.8885],frame,.022,8)
 }
 // A movable window on the same increasing number line. Leave enough
 // room at both ends for the largest wheel after two complete turns.
 const center=start+60*sign
 const markers=[],ticks=[],marks=control(named(group(),'路面分格'),4)
 for(let n=center-75;n<=center+75;n++){
  const x=(n-center)*unit,major=n%10===0,mid=n%5===0
  const h=major?.171:mid?.123:.069
  const tick=box([mid?.019:.011,h,.01],mid?ice:chrome,[x,deck-.348-h/2,.859],marks)
  if(mid)ticks.push(named(tick,'尺刻'+n))
  if(major)text(String(n),.437,.195,[x,deck-.653,.864],marks)
  if(n%step===0){
   const mark=named(group([x,deck,0],marks),'标线'+n)
   // The painted road mark stops before the tread. Its front edge
   // repeats the colour above the ruler, visible in orthographic view.
   const stripe=box([.053,.012,.528],mint,[0,.006,.545],mark)
   const lip=box([.053,.129,.011],mint,[0,-.268,.8595],mark)
   markers.push({n,stripe,lip})
  }
 }
 pack(marks)
 lightBoxes(marks,ticks,'路尺长刻度')
 const stripes=lightBoxes(marks,markers.flatMap(m=>[m.stripe,m.lip]),'路面与侧边标线',true)
 const origin=control(named(group([(start-center)*unit,deck,0]),'出发线'),2)
 box([.037,.015,.248],pink,[0,.0075,-.214],origin)
 box([.037,.066,.011],pink,[0,-.552,.8595],origin)
 pack(frame)

 const rail=control(named(group([0,-1.969,1.089]),slots[1].name),1)
 rail.rotation.x=-Math.PI/4
 soft([8.482,.81,.179],navy,[0,0,0],rail,.073)
 soft([8.314,.713,.026],face,[0,0,.1025],rail,.013)
 text('圈数',.627,.224,[-3.729,0,.121],rail)
 box([.019,.496,.014],marine,[-3.327,0,.1225],rail)
 soft([7.064,.095,.04],marine,[.378,-.153,.1355],rail,.02)
 rail.updateMatrix()
 const stops=turns.map((v,j)=>{
  const x=.378+(j-3.5)*.945
  const key=control(named(group([x,.14,.1155],rail),'圈数键'+j),1,j)
  soft([.873,.298,.026],j===values[1]?marine:navy,[0,0,.013],key,.013)
  text(fractions[j],.778,.221,[0,0,.029],key,j===values[1]?'#ffd06b':'#f3f7f9')
  box([.027,.092,.012],ice,[x,-.153,.1615],rail)
  return new T.Vector3(x,-.153,.2195).applyMatrix4(rail.matrix)
 })
 const grip=control(named(group(stops[values[1]].toArray()),'slider-odometer-turns'),1)
 grip.rotation.x=rail.rotation.x
 grip.userData.slide=true
 soft([.518,.225,.104],amber,[0,0,0],grip,.046)
 for(const dx of [-.097,0,.097])box([.029,.123,.011],navy,[dx,0,.0575],grip)
 pack(rail)
 function markPassed(position){
  let count=0
  // Seeking to an exact crossing can land a few floating-point units
  // short. Snap only that roundoff, never the two-decimal display.
  const tolerance=4*Number.EPSILON*Math.max(start,position)
  for(let i=0;i<markers.length;i++){
   const {n,stripe,lip}=markers[i]
   const passed=(n-start)*sign>0&&(n-position)*sign<=tolerance
   if(passed)count++
   const color=passed?amber:mint
   if(stripe.material===color)continue
   stripe.material=lip.material=color
   stripes.setColorAt(2*i,color.color)
   stripes.setColorAt(2*i+1,color.color)
   stripes.instanceColor.needsUpdate=true
  }
  return count
 }
 return {stops,markPassed}
}

// Each digit has an opaque backing. Only the luminous bars change, so
// dragging the timeline never allocates a new texture or rebuilds a dial.
const segments=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]
function digits(k,p,parent,name,x,y,length,size,color,decimals=0){
 const {group,box,cyl}=k
 const bank=named(group([x,y,0],parent),name)
 bank.scale.setScalar(size)
 const figures=[]
 for(let i=0;i<length;i++){
  const side=decimals?(i<length-decimals?-.078:.078):0
  const digit=named(group([(i-(length-1)/2)*.748+side,0,0],bank),name+'位'+i)
  const bars=[]
  for(const [dx,dy] of [[0,.482],[.257,.241],[.257,-.241],[0,-.482],[-.257,-.241],[-.257,.241],[0,0]]){
   const w=dx?.091:.414,h=dx?.357:.092
   bars.push(box([w,h,.017],color,[dx,dy,.0085],digit))
  }
  figures.push(bars)
 }
 if(decimals)cyl('z',.059,.017,color,[(length/2-decimals)*.748,-.474,.0085],bank)
 const display=lightBoxes(bank,figures.flat(),name+'灯段',true)
 let last
 return value=>{
  const str=value===null?null:String(Math.round(value*10**decimals)).padStart(decimals+1,'0').padStart(length,' ')
  if(str===last)return
  figures.forEach((bars,i)=>{
   if(str!==null&&str[i]===last?.[i])return
   const bits=str===null?64:segments[str[i]]
   bars.forEach((bar,j)=>{
    bar.material=(bits&(1<<j))?color:p.unlit
    display.setColorAt(7*i+j,bar.material.color)
   })
  })
  display.instanceColor.needsUpdate=true
  last=str
 }
}

function dashboard(k,p,state,values){
 const {group,soft,box,cyl,bolt,text,pack,marine,chrome}=k
 const {navy,face,mint,amber,ice,pink}=p
 const {diameter,step,start}=state
 const panel=named(group([0,1.501,-.272]),'仪表架')
 named(soft([8.481,2.144,.632],navy,[0,0,-.316],panel,.093),'表壳')
 // Back cover of the enlarged wheel and the meter's service hatch.
 cyl('z',.879,.048,marine,[-3.084,0,-.656],panel,.911)
 box([5.666,1.347,.032],marine,[.983,0,-.648],panel)
 for(const s of sides)for(const t of sides)
  cyl('z',.047,.016,chrome,[.983+s*2.667,t*.525,-.672],panel,.047,6)
 for(const s of sides)for(const t of sides)bolt([s*4.088,t*.906,.006],panel,.049)
 const zoom=control(named(group([-3.084,0,0],panel),'放大窗'),0)
 cyl('z',1.015,.071,chrome,[0,0,.0355],zoom,1.008,96)
 cyl('z',.971,.036,face,[0,0,.089],zoom,.971,96)
 for(let j=0;j<32;j++){
  const a=j*tau/32
  const tick=box([j%8?.014:.04,j%8?.042:.089,.011],j%8?ice:amber,
   [Math.sin(a)*.914,Math.cos(a)*.914,.1125],zoom)
  tick.rotation.z=-a
 }
 if(!diameter)text('＋ 装轮',1.211,.329,[0,0,.12],zoom)
 const meter=named(group([-.303,0,0],panel),'里程表')
 soft([3.292,1.946,.078],marine,[0,0,.039],meter,.039)
 soft([3.204,1.842,.036],face,[0,0,.096],meter,.018)
 text('里程 / cm',1.481,.247,[0,.696,.12],meter,'#64ffe0')
 for(const s of sides)box([.594,.016,.008],p.unlit,[s*1.062,.697,.118],meter)
 const distance=digits(k,p,group([0,0,.114],meter),'里程计',0,.136,5,.661,mint,2)
 for(let i=1;i<=4;i++){
  const button=control(named(group([.764*(i-2.5),-.575,.114],meter),'直径键'+i),0,i)
  soft([.704,.446,.065],i===values[0]?amber:marine,[0,0,.0325],button,.032)
  soft([.65,.386,.023],navy,[0,0,.0765],button,.011)
  text(cm(diameters[i]),.562,.207,[0,0,.092],button)
 }
 const keys=named(group([2.716,0,0],panel),'路尺控制')
 soft([2.551,1.946,.074],marine,[0,0,.037],keys,.037)
 soft([2.467,1.843,.035],face,[0,0,.0915],keys,.017)
 for(const [i,y,label] of [[2,.567,'起点 '+cm(start)],[4,-.017,'间隔 '+cm(step)]]){
  const key=control(named(group([-.418,y,.109],keys),slots[i].name),i)
  soft([1.499,.462,.074],navy,[0,0,.037],key,.037)
  box([.045,.226,.012],i===2?pink:mint,[-.623,0,.08],key)
  text(label,1.135,.212,[.058,0,.082],key)
 }
 text('标线 / 条',.741,.201,[.782,.663,.116],keys,'#ffcb69')
 const stripes=digits(k,p,group([0,0,.109],keys),'计线器',.782,.126,2,.476,amber)
 for(const i of [0,1]){
  const key=control(named(group([i?-.595:.595,-.585,.109],keys),'方向键'+i),3,i)
  soft([1.113,.428,.066],values[3]===i?mint:marine,[0,0,.033],key,.033)
  soft([1.052,.363,.021],navy,[0,0,.0765],key,.01)
  text(i?'← 向左':'向右 →',.896,.235,[0,0,.091],key)
 }
 pack(zoom)
 pack(panel)
 return {zoom,distance,stripes}
}

// One tyre section eliminates hidden end faces between tread and shoulders.
// Halfway around each rim facet the bore must still touch that flat facet.
const treadFaces=192
function tyreGeometry(){
 const profile=[[.765,-.247],[.976,-.247],[1,-.19],[1,.19],[.976,.247],[.765,.247],[.765,-.247]]
 const geo=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),treadFaces)
 const points=geo.attributes.position,factor=Math.cos(tau/treadFaces)
 for(let i=1;i<treadFaces;i+=2)for(const j of [0,5,6]){
  const at=i*profile.length+j
  points.setX(at,points.getX(at)*factor)
  points.setZ(at,points.getZ(at)*factor)
 }
 return geo.rotateX(Math.PI/2)
}
function indexGeometry(){
 // Follow exactly two shoulder facets. Raise the paint only along the
 // axle, keeping the running radius unchanged even at the stroke edges.
 const section=[[.95,.247],[.976,.247],[1,.19],[1,.204],[.976,.261],[.95,.261]].map(p=>new T.Vector2(...p))
 const arc=tau/treadFaces
 const geo=new T.LatheGeometry([...section,section[0]],2,-arc,2*arc)
 const indices=[...geo.index.array],last=2*(section.length+1)
 for(const [a,b,c] of T.ShapeUtils.triangulateShape(section,[]))indices.push(a,b,c,last+a,last+c,last+b)
 geo.setIndex(indices)
 return geo.rotateX(Math.PI/2)
}
function makeWheel(k,p,parent,radius){
 const {group,cyl,ring,sleeve,mesh,shape,pack,marine,mint,steel,chrome,rubber}=k
 const wheel=control(named(group([0,0,0],parent),'滚轮'),0)
 wheel.scale.setScalar(radius)
 named(mesh(tyreGeometry(),rubber,[0,0,0],wheel),'车轮轮胎')
 for(const side of sides){
  if(side<0)ring('z',.927,.012,p.gray,[0,0,-.259],wheel,72)
  else mesh(new T.TorusGeometry(.927,.012,8,72,tau-.18),p.gray,[0,0,.259],wheel).rotation.z=-Math.PI/2+.09
  // A flat, bevelled fastening land supports the heads on either face.
  const annulus=[[.698,.216],[.758,.216],[.758,.239],[.751,.247],[.705,.247],[.698,.239],[.698,.216]]
  mesh(new T.LatheGeometry(annulus.map(v=>new T.Vector2(...v)),48),chrome,[0,0,0],wheel).rotation.x=side*Math.PI/2
 }
 sleeve('z',.688,.765,.432,marine,[0,0,0],wheel)
 sleeve('z',.118,.249,.552,steel,[0,0,0],wheel)
 sleeve('z',.128,.21,.027,marine,[0,0,.2895],wheel)
 // Trim spokes against the actual 96-sided bore and rim polygons.
 const spokes=[]
 for(let j=0;j<8;j++){
  const a=j*tau/8
  const edge=(r,i)=>new T.Vector2(r*Math.sin(a+i*tau/96),-r*Math.cos(a+i*tau/96))
  spokes.push(new T.Shape([...Array.from({length:9},(_,i)=>edge(.249,i-4)),
   ...Array.from({length:5},(_,i)=>edge(.688,2-i))]))
  for(const side of sides)cyl('z',.021,.024,steel,[.728*Math.sin(a),-.728*Math.cos(a),side*.259],wheel,.021,8)
 }
 shape(spokes[0],.277,p.orange,[0,0,0],wheel,0)
 shape(spokes.slice(1),.277,mint,[0,0,0],wheel,0)
 mesh(indexGeometry(),p.orange,[0,0,0],wheel)
 named(cyl('z',.092,.0815,p.orange,[0,-.858,.28775],wheel),'轮上橙点')
 cyl('z',.039,.014,p.ice,[0,-.858,.3355],wheel)
 named(group([0,-1,0],wheel),'车轮胎面点')
 pack(wheel)
 return wheel
}

function mechanism(k,p,state,panel){
 const {group,cyl,sleeve,soft,box,shape,bolt,pack,steel,chrome,marine}=k
 const {diameter,sign,circumference}=state
 const r=unit*diameter/2,x0=-60*unit*sign
 const carriage=control(named(group([x0,0,0]),'滑车'),0)
 named(soft([.438,.794,.204],marine,[0,deck+.481,-.495],carriage,.054),'滑车背板')
 for(const [j,y] of railY.entries()){
  named(sleeve('x',.046,.085,.544,steel,[0,y,railZ],carriage),'滑套'+j)
  for(const side of sides)bolt([side*.141,y,-.387],carriage,.031)
 }
 const center=named(group([0,deck+r,hubZ],carriage),'轮心')
 const wheel=makeWheel(k,p,center,r)
 const inset=named(group([0,0,.408],panel.zoom),'放大轴心')
 // The magnifier shares all vertex buffers with the working wheel.
 const enlarged=named(wheel.clone(),'放大轮')
 enlarged.scale.setScalar(.827)
 enlarged.getObjectByName('车轮轮胎').name='放大轮胎'
 enlarged.getObjectByName('轮上橙点').name='放大橙点'
 enlarged.getObjectByName('车轮胎面点').name='放大胎面点'
 inset.add(enlarged)
 for(const [hub,radius,back,label] of [[center,r,-.393-hubZ,'车轮'],[inset,.827,-.301,'放大']]){
  const edge=.312*radius
  named(cyl('z',.111*radius,edge-back,steel,[0,0,(edge+back)/2],hub),label+'轴')
  cyl('z',.142*radius,.037*radius,chrome,[0,0,edge+.0185*radius],hub)
  cyl('z',.071*radius,.019*radius,p.navy,[0,0,edge+.0465*radius],hub,.071*radius,6)
  const rear=-.282*radius
  const collar=[[.116,back],[.205,back],[.205,back+.025],[.173,back+.033],
   [.173,rear],[.116,rear],[.116,back]]
  const profile=collar.map(([x,y])=>new T.Vector2(x*radius,y))
  k.mesh(new T.LatheGeometry(profile,40),marine,[0,0,0],hub).rotation.x=Math.PI/2
 }
 const needle=named(group([0,deck-.345,.91],carriage),'读尺针')
 // Section in the z,y plane. The two inner chamfers ride on the top
 // corners of the rectangular rail, leaving both sides and the bottom
 // free to slide. The wider shoe ends above the unfolded distance band.
 const section=points=>points.map(([z,y])=>new T.Vector2(z,y))
 const shoe=new T.Shape(section([[-.048,.257],[-.048,.289],[-.043,.295],
  [-.027,.295],[-.022,.289],[-.022,.257]]))
 shoe.holes.push(new T.Path(section([[-.044,.261],[-.03,.261],[-.03,.277],
  [-.032,.279],[-.042,.279],[-.044,.277]])))
 shape(shoe,.216,marine,[0,0,0],needle,0).rotation.y=-Math.PI/2
 box([.14,.056,.008],marine,[0,.229,-.026],needle)
 box([.14,.042,.022],steel,[0,.253,-.011],needle)
 const outline=new T.Shape([[0,0],[-.083,.145],[-.083,.232],[.083,.232],[.083,.145]].map(v=>new T.Vector2(...v)))
 shape(outline,.044,p.ice,[0,0,0],needle,0)
 cyl('z',.036,.017,p.navy,[0,.167,.0305],needle)
 pack(carriage)
 const trace=named(group([x0,deck-.134,.854]),'展开带')
 const bands=[p.mint,p.orange].map((color,j)=>named(box([1,.087,.01],color,[0,0,.005],trace),'展开第'+(j+1)+'圈'))
 return n=>{
  const d=n*circumference*unit
  carriage.position.x=x0+sign*d
  wheel.rotation.z=enlarged.rotation.z=-sign*tau*n
  for(const [j,band] of bands.entries()){
   const width=unit*circumference*T.MathUtils.clamp(n-j,0,1)
   band.visible=width>0
   band.scale.x=width
   band.position.x=sign*(j*circumference*unit+width/2)
  }
 }
}

function create(values){
 const kit=makeKit(),k=workshop(kit),state=measure(values)
 const {root}=kit,{mat,basic}=kit
 const p={navy:mat('#163454',1,.36,.27),face:mat('#081f33',1,.05,.47),gray:mat('#3a5267'),
  ice:basic('#eef8f8'),mint:basic('#47f6d5'),orange:basic('#ff7726'),amber:basic('#ffbf42'),pink:basic('#ff809b'),unlit:basic('#1a394f')}
 const {stops,markPassed}=makeRoad(k,p,state,values)
 const panel=dashboard(k,p,state,values)
 const {diameter,start,sign,laps,circumference,duration}=state
 const move=diameter?mechanism(k,p,state,panel):null
 function update(t){
  if(!diameter){panel.distance(null);panel.stripes(null);return}
  const n=duration?laps*T.MathUtils.clamp(t/duration,0,1):0
  const distance=n*circumference,position=start+sign*distance
  move(n)
  panel.stripes(markPassed(position))
  panel.distance(distance)
 }
 update(0)
 return {root,stops,duration,update}
}
