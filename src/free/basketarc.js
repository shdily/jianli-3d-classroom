import * as T from 'three'
import {makeKit} from '../primitives.js'
import {named,rad,tau,workshop} from '../instrument-parts.js'

const speeds=[0,6,6.5,7,7.5,8,8.5],angles=[30,35,40,45,50,55,60,65]
const releases=[1.5,1.75,2,2.25,2.5],distances=[2,2.5,3,3.5,4,4.5,5,5.5,6],heights=[2.45,2.75,3.05,3.35]
const metres=x=>x+' m'
const slots=[
 {name:'出手速度',options:speeds.map(v=>v?v+' m/s':'未装球')},
 {name:'抛射仰角',options:angles.map(a=>a+'°')},
 {name:'出手高度',options:releases.map(metres)},
 {name:'篮心距离',options:distances.map(metres)},
 {name:'篮心高度',options:heights.map(metres)}
]
const g=9.8,radius=.12,opening=.225,tolerance=opening-radius
// Time starts at release. The descending root is strictly after the apex.
// The threshold only absorbs roundoff at an exact double root.
export function measure([i,j,k,l,m]){
 const v=speeds[i],angle=angles[j],h=releases[k],d=distances[l],H=heights[m]
 const u=v*Math.cos(angle*rad),w=v*Math.sin(angle*rad),D=w*w+2*g*(h-H)
 const peakTime=v?w/g:null,peak=v?h+w*w/(2*g):null
 const time=v?(w+Math.sqrt(w*w+2*g*(h-radius)))/g:0
 const cross=v&&D>1e-10?(w+Math.sqrt(D))/g:null
 const x=cross===null?null:u*cross
 const error=x===null?null:Math.abs(x-d)<1e-12?0:x-d
 const hit=error!==null&&Math.abs(error)<=tolerance
 return {v,angle,h,d,H,u,w,D,peakTime,peak,time,cross,x,error,hit,duration:v?8:0}
}
function solve(values){
 const {v,d,H,u,w,D,peakTime,peak,time,cross,x,error,hit}=measure(values)
 const reading=(n,unit)=>n===null?'—':n.toFixed(3)+' '+unit
 const offset=error===null?'—':(error>0?'+':error<0?'−':'')+Math.abs(error).toFixed(5)+' m'
 const readings=[['最高点高度',reading(peak,'m')],['下降穿越时刻',reading(cross,'s')],
  ['穿越横距',reading(x,'m')],['水平偏差',offset]]
 if(!v)return {readings,headline:'等待装球',detail:'选择出手速度装上篮球，拖动手柄改变篮心到出手点的水平距离。'}
 const headline=cross===null?(Math.abs(D)<1e-10?'最高点与篮心等高，未下降穿越':'未达到篮心高度'):
  hit?(error===0?'命中 · 正中篮心':'命中 · 在容差内'):(error<0?'未命中 · 偏短':'未命中 · 偏远')
 const detail='初速度水平分量 '+reading(u,'m/s')+'，竖直分量 '+reading(w,'m/s')+'。'+
  '出手后 '+reading(peakTime,'s')+' 到达最高点，'+reading(time,'s')+' 触地。'+
  (cross===null?'球心没有在下降时穿过 '+H+' m 高的水平面。':'穿越横距减去篮心距离 '+d+' m 得到偏差，正值表示投远了。')
 return {readings,headline,detail}
}
export const lab={
 title:'篮球抛射台',
 intro:'点左侧发射架调出手高度和仰角，拖动前方手柄移动篮架。切到正面看球心轨迹，每大格 1 m，每隔 0.1 s 亮一个白点。金点标最高点，下降穿过篮心等高线时，命中亮绿点，偏离亮红点。右上表按秒计飞行时间。',
 rule:'出手点正下方为原点，水平向右为正。把初速度 v 分成 u＝v cos θ、w＝v sin θ。球心位置 x＝ut，y＝h＋wt−4.9t²。竖直速度 w−9.8t 为零时到达最高点。令 y 等于篮心高度，只取下降时的解，再用 x 减去篮心距离。',
 limit:'长度用米，时间用秒，忽略空气阻力和碰撞。球与篮心在同一竖直面。篮圈和网只画后半，后移留出球路，正面按实际内径读数。下降穿越时，球心水平偏差的绝对值不超过 0.225−0.12＝0.105 m 就算命中。仅相切不算穿越。真实投篮还受入射角和碰撞影响。按未舍入值判定。进度按本次飞行时间计，球心离地 0.12 m 时结束。',
 source:['OpenStax《大学物理基础》第 2 版 3.4 · 抛体运动','https://openstax.org/books/college-physics-2e/pages/3-4-projectile-motion'],
 slots,presets:[
  {name:'正中篮心',values:[3,3,2,3,2]},
  {name:'加快出手',values:[4,3,2,3,2]},
  {name:'高弧入篮',values:[5,6,2,6,2]},
  {name:'恰好等高',values:[3,3,0,3,1]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

// A common scale for height, range, the ball and the two measurement radii.
// At 8.5 m/s even the longest flight lands before the end of the court.
const unit=.756,origin=-3.32,deck=-1.7,plane=.21,quadrantRadius=.711
const X=x=>origin+x*unit,Y=y=>deck+y*unit
function create(values){
 const data=measure(values),k=makeKit(),p=workshop(k),{mat,basic}=p
 const c={
  navy:mat('#143152',1,.3,.37),trim:mat('#227384',1,.38,.26),ink:basic('#06172a'),plot:basic('#0c2541'),
  wood:mat('#eeb673',1,.12,.48),grain:mat('#dea35e',1,.1,.47),cream:basic('#fff2c6'),
  orange:mat('#f8832d',1,.14,.38),coral:basic('#ff615e'),amber:basic('#ffcb47'),
  sky:basic('#78b7cf'),grid:basic('#23435f'),mint:basic('#20fba0'),white:basic('#f6faff')
 }
 const stops=base(p,c,values),clock=board(p,c,data)
 launcher(p,c,data)
 basket(p,c,data,k.rod)
 const shoot=data.v?flight(p,c,data):null
 function update(seconds){
  const t=data.duration?T.MathUtils.clamp(seconds/data.duration,0,1)*data.time:0
  clock(t)
  shoot?.(t)
 }
 update(0)
 return {root:k.root,update,duration:data.duration,stops}
}
function control(obj,slot,value){
 obj.userData.slot=slot
 if(value!==undefined)obj.userData.value=value
 return obj
}
function base(p,c,values){
 const {group,box,soft,cyl,bolt,chrome,marine,rubber,text,pack}=p
 const body=named(group(),'抛射台机座')
 named(soft([8.34,.596,1.78],c.navy,[0,deck-.348,-.08],body,.076),'底座')
 soft([8.31,.032,1.746],marine,[0,deck-.034,-.08],body,.014)
 for(const side of [-1,1]){
  for(const z of [-.683,.52]){
   cyl('y',.153,.042,chrome,[side*3.804,deck-.667,z],body)
   cyl('y',.161,.077,rubber,[side*3.804,deck-.7265,z],body,.148)
  }
  for(const y of [-.538,-.17])bolt([side*4.047,deck+y,.81],body,.043)
 }
 // Flat court paint on the launch lane. Nothing rises above the landing plane.
 const floor=named(group([0,deck,0],body),'落球面')
 for(const z of [-.198,.598])box([8.144,.018,.021],c.cream,[0,-.009,z],floor)
 for(let j=0;j<4;j++){
  const edges=[-4.072,...Array.from({length:5},(_,i)=>-3.37+1.533*i+(j%2)*.64),4.072]
  for(let i=0;i<6;i++){
   const x=(edges[i]+edges[i+1])/2
   box([edges[i+1]-edges[i],.018,.19375],(i+j)%2?c.wood:c.grain,[x,-.009,.2+(j-1.5)*.19375],floor)
  }
 }
 pack(floor)
 const scale=named(group([0,deck-.072,.811],body),'水平米尺')
 box([7.662,.135,.035],c.ink,[.23,0,.0175],scale)
 for(let i=0;i<=97;i++){
  const h=i%10===0?.099:i%5===0?.071:.038
  box([i%5?.009:.02,h,.006],i%10?c.sky:c.white,[X(i/10),.065-h/2,.038],scale)
 }
 text('m',.2,.158,[origin-.204,0,.039],scale)
 pack(scale)
 pack(body)
 const plates=[
  [0,-3.524,'出手',slots[0].options[values[0]]],
  [1,-2.537,'仰角',slots[1].options[values[1]]],
  [2,2.418,'球心高',slots[2].options[values[2]]],
  [4,3.484,'篮心高',slots[4].options[values[4]]]
 ]
 for(const [slot,x,key,label] of plates){
  const plate=control(named(group([x,deck-.366,.81]),slots[slot].name),slot)
  soft([.965,.426,.062],slot<2?marine:c.trim,[0,0,.031],plate,.03)
  soft([.901,.382,.029],c.ink,[0,0,.0765],plate,.013)
  text(key,.754,.176,[0,.098,.096],plate,'#c2dded')
  text(label,.837,.215,[0,-.077,.096],plate,slot<2?'#ffcc6a':'#56fbe2')
 }
 const rail=control(named(group([0,deck-.267,.81]),'篮心距离'),3)
 const mid=X(4)
 soft([3.793,.448,.056],c.ink,[mid+.17,-.094,.028],rail,.023)
 named(soft([3.455,.068,.073],chrome,[mid,0,.0925],rail,.027),'篮距导轨')
 const stops=distances.map((d,i)=>{
  const key=control(named(group([X(d),-.211,.056],rail),'篮距档'+i),3,i)
  soft([.354,.18,.036],values[3]===i?c.trim:c.navy,[0,0,.018],key,.014)
  text(String(d),.32,.175,[0,0,.04],key,values[3]===i?'#ffcf64':'#e6f8ff')
  return new T.Vector3(X(d),rail.position.y,1.061)
 })
 text('m',.23,.204,[1.612,-.19,.059],rail)
 const handle=control(named(group(stops[values[3]].toArray()),'slider-basketarc-distance'),3)
 handle.userData.slide=true
 soft([.346,.209,.244],c.orange,[0,0,0],handle,.046)
 soft([.335,.192,.025],c.amber,[0,0,.1345],handle,.012)
 for(const x of [-.078,0,.078])box([.023,.114,.01],c.navy,[x,0,.152],handle)
 pack(handle)
 return stops
}

// The darker plotting board is behind both sliding carriages. Its grid
// coincides with the trajectory and hoop in the orthographic front view.
function board(p,c,data){
 const {group,box,soft,bolt,text,pack,steel,cyl}=p
 const frame=named(group([0,deck,-.808]),'轨迹测量板')
 named(soft([8.14,4.415,.178],c.trim,[0,2.1895,0],frame,.065),'测量板边框')
 soft([8.035,4.295,.046],c.navy,[0,2.202,.112],frame,.019)
 named(box([7.759,4.155,.012],c.plot,[.041,2.165,.141],frame),'米格面板')
 for(const side of [-1,1])for(const y of [.161,4.245])bolt([side*3.947,y,.135],frame,.043)
 // The rear stiffeners terminate beside the timing module.
 box([7.79,.086,.041],c.navy,[0,.34,-.1095],frame)
 box([5.824,.086,.041],c.navy,[-.983,3.52,-.1095],frame)
 for(const x of [-3.63,1.866])box([.105,3.094,.041],c.navy,[x,1.93,-.1095],frame)
 soft([1.352,.793,.066],c.navy,[2.705,3.52,-.122],frame,.027)
 for(const side of [-1,1])for(const y of [3.246,3.794]){
  cyl('z',.043,.01,steel,[2.705+side*.554,y,-.16],frame,.043,16)
  cyl('z',.021,.003,c.ink,[2.705+side*.554,y,-.1665],frame,.021,6)
 }
 for(let i=0;i<10;i++){
  box([.007,4.05,.004],c.grid,[X(i),2.165,.149],frame)
 }
 // Keep the scale between the top of a landed ball and the bottom of the
 // quadrant at the lowest release setting. The legs still meet the court.
 const strip=.207,clearance=(releases[0]*unit-quadrantRadius-strip-2*radius*unit)/2
 const leg=2*radius*unit+clearance
 const labels=named(group([0,deck+leg+strip/2,-.143]),'米数标牌')
 soft([7.384,strip,.036],c.ink,[.082,0,0],labels,.017)
 for(const side of [-1,1])box([.071,leg,.029],steel,[.082+side*3.602,-(leg+strip)/2,0],labels)
 for(let i=0;i<10;i++){
  const label=text(String(i),.19,.193,[X(i),0,.021],labels,'#ceebfc')
  if(label)named(label,'米标'+i)
 }
 pack(labels)
 for(let i=1;i<=5;i++)box([7.504,.009,.003],c.grid,[.07,i*unit,.1525],frame)
 const guide=control(named(group([0,data.H*unit,.161],frame),'篮心等高线'),4)
 for(let j=0;j<40;j++)box([.111,.016,.008],c.sky,[-3.31+.175*j,0,0],guide)
 pack(guide)
 const ruler=control(named(group([3.791,0,.157],frame),'高度尺'),4)
 for(let i=2;i<=55;i++){
  const w=i%10===0?.14:i%5?.055:.087
  box([w,i%10?.009:.02,.005],i%10?c.sky:c.white,[-w/2,i*unit/10,0],ruler)
  if(i%10===0)text(String(i/10),.169,.184,[-.235,i*unit/10,.007],ruler,'#e6f1ff')
 }
 text('m',.19,.186,[-.229,4.11,.007],ruler)
 pack(ruler)
 pack(frame)

 const meter=named(group([2.705,3.52,.147],frame),'飞行计时表')
 soft([1.352,.902,.09],steel,[0,0,.045],meter,.041)
 soft([1.305,.857,.057],c.ink,[0,0,.1185],meter,.026)
 text('飞行时间  s',1.104,.223,[0,.261,.151],meter,'#cae3f4')
 const dots=box([.043,.043,.014],c.amber,[-.164,-.266,.154],meter)
 const digits=[-.394,.05,.409].map((x,i)=>{
  const digit=named(group([x,-.104,.147],meter),'计时位'+i)
  return [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].map(([u,v])=>
   box(u?[.042,.142,.014]:[.186,.038,.014],c.amber,[u*.121,v*.187,.007],digit))
 })
 // Retain the individual segments for picking and inspection. Only lit
 // segments enter the display batch, in the meter's local frame.
 const display=new T.InstancedMesh(new T.BoxGeometry(),c.amber,22)
 display.instanceMatrix.setUsage(T.DynamicDrawUsage)
 display.userData.helper=true;display.raycast=()=>{};display.frustumCulled=false
 meter.add(display)
 const lamps=[dots,...digits.flat()].map(node=>{
  const {width,height,depth}=node.geometry.parameters
  const centre=node.position.clone()
  if(node.parent!==meter)centre.add(node.parent.position)
  node.layers.set(1);node.userData.batchSource=true
  return [node,new T.Matrix4().makeScale(width,height,depth).setPosition(centre)]
 })
 const codes=[63,6,91,79,102,109,125,7,127,111]
 return t=>{
  const ticks=data.v?Math.round(t*100):null
  if(meter.userData.ticks===ticks)return
  meter.userData.ticks=ticks
  dots.visible=ticks!==null
  for(const [i,row] of digits.entries()){
   const mask=ticks===null?64:codes[Math.floor(ticks/10**(2-i))%10]
   row.forEach((node,j)=>node.visible=!!(mask&(1<<j)))
  }
  display.count=0
  for(const [lamp,pose] of lamps)if(lamp.visible)display.setMatrixAt(display.count++,pose)
  display.instanceMatrix.needsUpdate=true
 }
}

// Both lifts sit on the rear track. A full quadrant is fixed to the
// launcher mast while the barrel rotates about the ball's release point.
function lift(p,c,x,y,name,slot){
 const {group,box,soft,cyl,chrome,marine,bolt,pack}=p
 const post=control(named(group([x,deck-.018,-.426]),name),slot)
 const rise=y-deck+.018
 soft([.42,.092,.359],marine,[0,.046,0],post,.04)
 for(const side of [-1,1])bolt([side*.154,.092,0],post,.035,'y')
 const split=(rise-.122)*.625
 cyl('y',.105,split-.092,c.navy,[0,(split+.092)/2,0],post)
 cyl('y',.114,.054,marine,[0,split+.027,0],post)
 cyl('y',.069,rise-.176-split,chrome,[0,(split+.054+rise-.122)/2,0],post)
 for(let j=0;j<6;j++)box([.082,.014,.012],c.sky,[0,.153+.056*j,.104],post)
 soft([.256,.244,.261],marine,[0,rise,0],post,.037)
 pack(post)
 return post
}
function launcher(p,c,{h,angle}){
 const {group,cyl,box,mesh,ring,soft,chrome,marine,gold,steel,shape,pack}=p
 const y=Y(h)
 lift(p,c,origin,y,'出手升降架',2)
 const dial=control(named(group([origin,y,0]),'仰角盘'),1)
 cyl('z',.097,.101,chrome,[0,0,-.245],dial)
 const sector=new T.Shape().absarc(0,0,quadrantRadius,Math.PI,1.5*Math.PI,false).absarc(0,0,.162,1.5*Math.PI,Math.PI,true).closePath()
 shape(sector,.05,marine,[0,0,-.1695],dial,0)
 cyl('z',.162,.05,marine,[0,0,-.1695],dial)
 mesh(new T.RingGeometry(.51,.701,48,1,Math.PI,Math.PI/2),c.ink,[0,0,-.143],dial)
 for(let j=0;j<=18;j++){
  const a=5*j*rad,w=j%3?.061:.113,r=.683-w/2
  const mark=box([w,.015,.009],j*5===angle?c.amber:c.white,[-r*Math.cos(a),-r*Math.sin(a),-.137],dial)
  mark.rotation.z=a
 }
 cyl('z',.109,.04,steel,[0,0,-.1245],dial)
 pack(dial)
 const barrel=control(named(group([origin,y,0]),'抛射臂'),1)
 barrel.rotation.z=angle*rad
 soft([.421,.132,.074],gold,[-.15,0,-.0675],barrel,.025)
 cyl('z',.07,.048,steel,[-.288,0,-.0065],barrel)
 cyl('z',.062,.0765,c.navy,[-.288,0,.05575],barrel)
 cyl('z',.086,.056,gold,[0,0,-.0025],barrel)
 const tube=control(named(group([0,0,plane],barrel),'发射筒'),0)
 named(cyl('x',.116,.405,marine,[-.3265,0,0],tube),'发射筒身')
 cyl('x',.135,.046,steel,[-.552,0,0],tube)
 cyl('x',.133,.047,c.navy,[-.5985,0,0],tube,.135)
 cyl('x',.101,.026,c.orange,[-.635,0,0],tube)
 // The barrel covers the active scale division when seen head-on. Extend
 // its tail to carry a narrow index pointing at the outer graduation.
 const pointer=new T.Shape().moveTo(-.648,-.043).lineTo(-.707,0).lineTo(-.648,.043).closePath()
 named(shape(pointer,.053,c.amber,[0,0,plane],barrel,0),'仰角指针')
 // Match the 48 barrel facets at the inner edge of each reinforcing ring.
 for(const x of [-.486,-.425,-.364])ring('x',.128,.012,chrome,[x,0,0],tube,48)
 named(cyl('x',.137,.026,gold,[-.111,0,0],tube),'出手托口')
 soft([.149,.054,.022],c.amber,[-.22,0,.127],tube,.01)
 pack(tube)
 pack(barrel)
}

// A rear half section exposes the centreline without putting a solid rim,
// backboard or net in the path of a deliberately collision-free shot.
function basket(p,c,{d,H},rod){
 const {group,box,soft,cyl,bolt,mesh,chrome,marine,red,mat,pack}=p
 const x=X(d),y=Y(H),z=plane-.134
 const track=control(named(group([X(4)+.478,deck-.018,-.426]),'篮架滑轨'),3)
 const reach=2*unit+.25
 for(const s of [-1,1]){
  box([2*reach,.058,.022],chrome,[0,.029,s*.195],track)
  box([.068,.097,.412],marine,[s*(reach+.034),.0485,0],track)
  bolt([s*(reach+.034),.097,0],track,.021,'y')
 }
 pack(track)
 lift(p,c,x+.478,y,'篮架升降柱',4)
 const bracket=control(named(group([x,y,z]),'移动篮架'),3)
 soft([.046,.864,.635],mat('#afe3ff',.43,.17,.21),[.327,.243,-.3095],bracket,.018)
 for(const side of [-1,1]){
  box([.055,.032,.651],marine,[.327,.243+side*.448,-.3095],bracket)
  box([.055,.864,.018],chrome,[.327,.243,-.3095+side*.3265],bracket)
 }
 const R=unit*opening+.016,seat=R+.016
 named(box([.304-seat,.132,.152],c.navy,[(seat+.304)/2,0,-.065],bracket),'篮圈连接座')
 for(const y of [-.038,.038])bolt([.25,y,.011],bracket,.017)
 const rim=control(named(group([0,0,0],bracket),'篮圈'),4)
 const hoop=(r,tube,material,drop,parent)=>{
  const arc=mesh(new T.TorusGeometry(r,tube,tube>.01?10:6,tube>.01?48:24,Math.PI),material,[0,-drop,0],parent)
  arc.rotation.x=-Math.PI/2
  return arc
 }
 named(hoop(R,.016,red,0,rim),'后半篮圈')
 const net=named(group([0,0,0],rim),'编织篮网')
 const layers=[[R,.016],[.153,.108],[.125,.208],[.121,.331]]
 for(const side of [-1,1])cyl('z',.016,.004,c.orange,[side*R,0,.002],rim,.016,16)
 const point=(j,i)=>{
  const [r,h]=layers[j],a=Math.PI*i/16
  return [r*Math.cos(a),-h,-r*Math.sin(a)]
 }
 for(let j=1;j<layers.length;j++){
  const [r,h]=layers[j]
  hoop(r,.0045,j===3?c.coral:c.white,h,net)
  for(let i=0;i<16;i++){
   const turn=(i+j)%2
   rod(point(j-1,i+turn),point(j,i+1-turn),.0043,c.white,net)
  }
 }
 pack(net)
 pack(rim)
 pack(bracket)
}

// Bake the grooves into the sphere rather than adding wires that protrude
// at touchdown. The same surface and radius work without a DOM or canvas.
let leather
function ballSkin(){
 const w=256,h=128
 if(!leather){
  leather=new Uint8Array(w*h*4)
  for(let i=0;i<h;i++)for(let j=0;j<w;j++){
   const a=Math.PI*(i+.5)/h,b=tau*(j+.5)/w
   const x=Math.cos(b)*Math.sin(a),y=Math.cos(a),z=Math.sin(b)*Math.sin(a)
   const seam=Math.min(Math.abs(x),Math.abs(y),Math.abs(Math.abs(z)-.772+.208*y*y))
   const color=seam<.035?[48,29,29]:seam<.055?[213,71,15]:[255,(i+j)%2?125:117,30]
   leather.set([...color,255],(i*w+j)*4)
  }
 }
 const map=new T.DataTexture(leather,w,h,T.RGBAFormat)
 map.colorSpace=T.SRGBColorSpace
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}

function flight(p,c,{u,w,h,time,peakTime,peak,cross,hit}){
 const {group,mesh,mat,basic}=p
 const height=t=>h+t*(w-g*t/2),r=unit*radius
 const skin=mat('#ffffff',1,.015,.52)
 skin.map=ballSkin()
 const ball=control(named(mesh(new T.SphereGeometry(r,40,24),skin,[origin,Y(h),plane]),'篮球'),0)
 const shadowMat=basic('#4b261a',.38)
 shadowMat.polygonOffset=true
 shadowMat.polygonOffsetFactor=shadowMat.polygonOffsetUnits=-1
 const shadow=named(mesh(new T.CircleGeometry(r,36),shadowMat,[origin,deck,plane]),'落点投影')
 shadow.rotation.x=-Math.PI/2
 const track=named(group(),'球心轨迹')
 // The last pair moves continuously with the ball. Restore the preceding
 // pair when crossing a sample boundary in either playback direction.
 const N=384,xyz=new Float32Array((N+1)*6),indices=[]
 const positions=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage)
 function pair(i,t){
  const v=w-g*t,n=.012/Math.hypot(u,v),x=X(u*t),y=Y(height(t))
  positions.setXYZ(i*2,x-n*v,y+n*u,.108)
  positions.setXYZ(i*2+1,x+n*v,y-n*u,.108)
 }
 for(let i=0;i<=N;i++){
  pair(i,i/N*time)
  const j=2*i
  if(i<N)indices.push(j,j+1,j+2,j+2,j+1,j+3)
 }
 let last=0
 const path=new T.BufferGeometry()
 path.setAttribute('position',positions)
 path.setIndex(indices)
 named(mesh(path,basic('#3aeada'),[0,0,0],track),'已飞弧线')
 const marks=named(new T.InstancedMesh(new T.CircleGeometry(.024,16),c.white,Math.floor(10*time)+1),'等时白点')
 for(let i=0;i<marks.count;i++)marks.setMatrixAt(i,new T.Matrix4().makeTranslation(X(u*i/10),Y(height(i/10)),.109))
 // Bounds must include future flashes when seeking backwards and forwards.
 marks.computeBoundingSphere()
 track.add(marks)
 function mark(name,t,y,hue){
  const g=named(group([X(u*t),Y(y),.111],track),name)
  mesh(new T.CircleGeometry(.068,40),c.ink,[0,0,0],g)
  mesh(new T.CircleGeometry(.049,40),hue,[0,0,.002],g)
  return g
 }
 const top=mark('最高点',peakTime,peak,c.amber)
 const pass=cross===null?null:mark('下降穿越点',cross,height(cross),hit?c.mint:c.coral)
 return t=>{
  const x=u*t,y=height(t)
  ball.position.set(X(x),Y(y),plane)
  ball.rotation.set(.2,-.25,4*t)
  shadow.position.x=ball.position.x
  shadow.scale.setScalar(1+.137*y)
  shadowMat.opacity=.51/(1+.56*y)
  const end=Math.min(N,Math.ceil(N*t/time))
  if(last&&last!==end)pair(last,last/N*time)
  if(end)pair(end,t)
  last=end;positions.needsUpdate=true
  path.setDrawRange(0,6*end)
  marks.count=Math.floor(t*10+1e-10)+1
  top.visible=t>=peakTime-1e-12
  if(pass)pass.visible=t>=cross-1e-12
  ball.userData.state={t,x,y,vx:u,vy:w-g*t}
 }
}
