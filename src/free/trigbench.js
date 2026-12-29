import * as T from 'three'
import {makeKit} from '../primitives.js'
import {batchFixed,joinRod,named,tau,workshop} from '../instrument-parts.js'
import {setupTour} from './trig-tour.js'

const pi=Math.PI,sqrt3=Math.sqrt(3),eps=1e-10
const amplitudes=[0,1,2,3],rates=[1,2,3],phases=[0,pi/6,pi/3,pi/2,-pi/3,-pi/2]
const ends=[pi/2,pi,tau],modes=['空间螺旋','正弦投影','余弦投影','双投影','截面交点']
const cuts=[-3,-2,-1.86,-sqrt3,-1,0,1,sqrt3,1.86,2,3]
const close=(a,b)=>Math.abs(a-b)<eps
function angle(x){
 if(close(x,0))return '0'
 if(x<0)return '-'+angle(-x)
 for(let d=1;d<=36;d++){
  const n=Math.round(x*d/pi)
  if(close(n*pi/d,x))return (n===1?'':n)+'π'+(d===1?'':'/'+d)
 }
 return '≈'+x.toFixed(3)
}
function number(value){
 if(value<0&&!close(value,0))return '-'+number(-value)
 for(const [j,label] of ['√3/2','√3','3√3/2'].entries())if(close(value,(j+1)*sqrt3/2))return label
 return String(Math.round(value*1e6)/1e6)
}
const slots=[
 {name:'振幅 A',options:amplitudes.map(n=>n?String(n):'未装')},
 {name:'角频率 ω',options:rates.map(String)},
 {name:'初相 φ',options:phases.map(angle)},
 {name:'自变量区间',options:ends.map(end=>'[0, '+angle(end)+']')},
 {name:'显示模式',options:modes},
 {name:'水平截面 m',options:cuts.map(number)}
]

// Work in radians on the closed interval. The sine and cosine modes
// differ by a quarter turn. Neither extrema nor roots depend on the mesh.
export function measure([i,j,k,l,mode,n]){
 const A=amplitudes[i],omega=rates[j],phi=phases[k],end=ends[l],m=cuts[n]
 const cosine=mode===2,period=tau/omega,roots=[]
 const setup={A,omega,phi,end,mode,m,cosine,period,roots,duration:A?8:0}
 if(!A)return {...setup,min:null,max:null}
 const first=phi+(cosine?pi/2:0),last=first+omega*end
 function series(offset,stride,visit){
  const start=Math.ceil((first-offset)/stride-eps),stop=Math.floor((last-offset)/stride+eps)
  for(let j=start;j<=stop;j++)visit(offset+j*stride)
 }
 const extrema=[A*Math.sin(first),A*Math.sin(last)]
 series(pi/2,pi,t=>extrema.push(Math.sin(t)>0?A:-A))
 if(Math.abs(m)<=A){
  const alpha=Math.asin(m/A)
  const add=t=>{
   const x=close(t,first)?0:close(t,last)?end:(t-first)/omega
   if(!roots.some(value=>close(value,x)))roots.push(x)
  }
  series(alpha,tau,add)
  series(pi-alpha,tau,add)
  roots.sort((a,b)=>a-b)
 }
 return {...setup,min:Math.min(...extrema),max:Math.max(...extrema)}
}
function expression({A,omega,phi,cosine}){
 const phase=phi?(phi>0?'+':'')+angle(phi):''
 return (A===1?'':A)+(cosine?'cos':'sin')+'('+(omega===1?'':omega)+'x'+phase+')'
}
function solve(values){
 const state=measure(values)
 const {A,period,min,max,roots,m,omega,phi,cosine,end}=state
 const fields=['振幅','最小正周期','值域','交点个数']
 const results=A?[String(A),angle(period),'['+number(min)+', '+number(max)+']',roots.length+' 个']:[]
 const readings=fields.map((name,i)=>[name,results[i]??'—'])
 if(!A)return {headline:'待装配',detail:'选一个振幅，让圆上的动点沿 x 轴画出螺旋。',readings}
 const headline=(cosine?'g':'f')+'(x) = '+expression(state)
 const label=number(m)
 const intersections=roots.length?'交点横坐标为 '+roots.map(angle).join('、')+'。':'水平线在值域之外，没有交点。'
 const example=A===2&&omega===2&&phi===pi/3&&!cosine
 const markers=example?'M(π/12, 2) 是第一个峰顶，N(π/3, 0) 是第一个零点。':''
 const detail='在 [0, '+angle(end)+'] 上取水平线 y = '+label+'。'+intersections+markers
 return {headline,detail,readings}
}

export const lab={
 title:'螺旋与正弦',
 intro:'圆上的点转过一圈，空间动点沿 x 轴前进一个周期。切到正面看青色正弦曲线，俯视看橙色余弦曲线。拖动下方手柄改变 m，选「截面交点」看水平线与正弦曲线的交点。',
 rule:'把圆上点的相位记作 ωx＋φ。它的两个投影分别是 A sin(ωx＋φ) 和 A cos(ωx＋φ)，振幅都是 A，最小正周期都是 2π/ω。比较闭区间两个端点和区间内各峰谷的函数值，可以求出值域。数水平线与图像的不同交点，就得到方程的根数。',
 limit:'角度用弧度表示。仅「余弦投影」对余弦函数求值域和交点，其余模式都考察正弦。端点计入，相切只计一次。读数按完整区间计算，近似横坐标保留三位小数。每次都将所选区间铺满横轴，进度表示已经走过的区间比例。',
 source:['OpenStax《预备微积分》第二版 6.1 正弦和余弦函数的图像','https://openstax.org/books/precalculus-2e/pages/6-1-graphs-of-the-sine-and-cosine-functions'],
 slots,presets:[
  {name:'双投影',values:[2,1,2,2,3,8]},
  {name:'单位圆',values:[1,0,0,2,0,5]},
  {name:'正弦图像',values:[2,1,0,2,1,5]},
  {name:'余弦图像',values:[2,1,0,2,2,5]},
  {name:'两处交点',values:[2,1,2,0,4,8]},
  {name:'端点入选',values:[2,1,2,0,4,7]},
  {name:'空台',values:[0,0,0,0,0,0]}
 ],
 solve,create,measure,setupTour
}

// One physical scale on the two transverse axes. In the top view the
// viewer looks down +Y toward the origin, so screen-up corresponds to -Z.
const x0=-2.824,span=6.348,axisY=.284,unit=.418,rotorX=-3.693
const planeZ=-1.615,floorY=-1.262,clearance=.089
const control=(o,slot,value)=>{
 o.userData.slot=slot
 if(value!==undefined)o.userData.value=value
 return o
}

function controls(k,p,values,state){
 const {group,soft,box,cyl,bolt,text,marine,steel,pack}=k
 const {navy,face,teal,gold,pink,white}=p
 const {A,omega,phi,end,mode}=state
 const frame=named(group(),'台架')
 named(soft([8.258,.523,.265],navy,[0,2.321,-1.849],frame,.033),'顶梁')
 for(const s of [-1,1]){
  // Centre the posts under the bolt heads and behind the screen edge.
  // Each tapered ferrule bears on the flat, inside the rounded corners.
  const x=s*3.999,z=-1.866
  named(cyl('y',.073,3.5015,steel,[x,.30875,z],frame),s<0?'左立柱':'右立柱')
  k.sleeve('y',.073,.081,.108,marine,[x,-1.388,z],frame,.112)
  k.sleeve('y',.073,.112,.1485,marine,[x,1.98525,z],frame,.081)
  bolt([x,2.321,-1.7105],frame,.042)
 }
 const labels=[A?'A = '+A:'选振幅','ω = '+omega,'φ = '+angle(phi),'[0, '+angle(end)+']',modes[mode]]
 const centers=[-3.24,-1.958,-.564,1.093,2.948],sizes=[1.232,1.231,1.423,1.787,1.812],fixed=[]
 for(const [i,name] of labels.entries()){
  const key=control(named(group([centers[i],2.321,-1.7165]),slots[i].name),i)
  fixed.push(key)
  const w=sizes[i]
  soft([w,.413,.072],marine,[0,0,.036],key,.029)
  soft([w-.066,.355,.023],face,[0,0,.0835],key,.011)
  box([.038,.167,.01],[teal,gold,white,teal,pink][i],[.123-w/2,0,.1],key)
  text(name,w-.256,.245,[.054,0,.101],key)
 }
 named(soft([8.26,.126,3.361],navy,[0,-1.505,-.3105],frame,.042),'底座')
 for(const s of [-1,1]){
  soft([.267,.122,.158],marine,[s*3.018,-1.381,-1.757],frame,.021)
  const profile=new T.Shape([[1.21,-1.568],[1.32,-1.568],[1.505,-1.664],[1.7,-1.859],[1.64,-1.919],[1.21,-1.687]]
   .map(v=>new T.Vector2(...v)))
  k.shape(profile,.166,steel,[s*2.968,0,0],frame,0).rotation.y=-pi/2
  // The inclined control panel used to hang below all four feet.
  for(const t of [-1,1]){
   cyl('y',.132,.386,marine,[s*3.758,-1.761,t*1.187],frame,.132,24)
   cyl('y',.15,.084,k.rubber,[s*3.758,-1.996,t*1.187],frame,.138,24)
  }
 }
 pack(frame)
 // The slider uses equally spaced detents. A proportional rail would
 // put √3, 1.86 and 2 almost on top of each other on small screens.
 const track=control(named(group([0,-1.733,1.666]),slots[5].name),5)
 track.rotation.x=-pi/4
 soft([8.254,.665,.13],navy,[0,0,0],track,.057)
 soft([7.99,.578,.03],face,[0,0,.08],track,.015)
 text('m',.407,.293,[-3.668,.021,.101],track,'#ff9dbd')
 box([.021,.406,.01],marine,[-3.361,0,.10],track)
 const stops=[]
 const rail=group([.325,-.11,.095],track)
 soft([6.926,.096,.04],marine,[0,0,.02],rail,.02)
 track.updateMatrix()
 for(const [j,v] of cuts.entries()){
  const x=.325+(j-5)*.66,active=j===values[5]
  const key=control(named(group([x,.14,.095],track),'截面键'+j),5,j)
  soft([.619,.232,.021],active?marine:navy,[0,0,.0105],key,.01)
  text(number(v),.556,.186,[0,0,.024],key,active?'#ffb0c8':'#ebf5ff')
  box([.022,.075,.009],active?pink:steel,[x-.325,0,.0445],rail)
  stops.push(new T.Vector3(x,-.11,.189).applyMatrix4(track.matrix))
 }
 const grip=control(named(group(stops[values[5]].toArray()),'截面手柄'),5)
 grip.userData.slide=true
 grip.rotation.x=track.rotation.x
 soft([.437,.184,.09],pink,[0,0,0],grip,.04)
 for(const dx of [-.073,0,.073])box([.027,.106,.01],navy,[dx,0,.05],grip)
 return {stops,fixed:[...fixed,track,grip]}
}

// Both screens have the same local X,Y grid, including the origin,
// fractional-π divisions and scale marks at half-unit intervals.
function grid(k,p,state,cosine){
 const {group,box,soft,text,pack}=k
 const {end,A,mode}=state
 const panel=control(named(group(cosine?[0,floorY-clearance,0]:[0,axisY,planeZ-clearance]),cosine?'余弦屏':'正弦屏'),4)
 if(cosine)panel.rotation.x=-pi/2
 const color=cosine?p.gold:p.teal
 const selected=cosine?mode===2||mode===3:mode!==2&&mode!==0
 const large=selected||!A
 const paint=large?p.face:p.quiet
 named(soft([7.31,3.208,.074],paint,[.321,0,-.054],panel,.036),cosine?'俯视面':'正视面')
 const count=close(end,tau)?8:6,sub=close(end,tau)?3:2
 for(let i=0;i<=count*sub;i++){
  const x=x0+span*i/(count*sub),major=i%sub===0
  named(box([i?.011:.021,2.548,.007],i?major?p.main:p.grid:p.white,[x,0,-.0135],panel),
   (cosine?'余弦':'正弦')+'竖线'+i)
  box([major?.023:.016,major?.125:.066,.007],p.white,[x,0,-.0015],panel)
  if(major)text(angle(i*end/(count*sub)),.593,.185,[x,-1.452,-.008],panel)
 }
 for(let j=-6;j<=6;j++){
  const y=j*unit/2
  box([span+.198,j?.011:.02,.012],j?j%2?p.grid:p.main:p.white,[x0+span/2+.047,y,-.011],panel)
  named(box([j%2?.063:.115,.018,.013],p.white,[x0,y,.0015],panel),(cosine?'余弦刻':'正弦刻')+j/2)
  if(!(j%2))text(String(j/2),.233,.179,[x0-.234,y,-.007],panel)
 }
 text('x',.207,.207,[3.821,state.m===0&&mode!==0?-.215:0,-.008],panel)
 text(cosine?'cos':'sin',.355,.178,[x0-.216,1.45,-.007],panel,cosine?'#ffc45e':'#55ffe4')
 box([.047,.179,.008],color,[3.816,1.44,-.008],panel)
 if(A&&large){
  const label=expression({...state,cosine})
  text(label,2.384,.202,[2.246,1.445,-.007],panel,cosine?'#ffbf67':'#5ff8da')
 }
 pack(panel)
 return panel
}

// Parameterize tubes by x, not by arc length. A projected sine wave has
// non-uniform speed along its arc, even when the translating point does not.
class Trace extends T.Curve{
 constructor(sample){super();this.sample=sample}
 getUtoTmapping(u){return u}
 getPoint(u,result=new T.Vector3()){return result.copy(this.sample(u))}
}
function line(k,a,b,r,m,parent){
 const length=a.distanceTo(b)
 const rod=k.cyl('y',r,length,m,a.clone().lerp(b,.5).toArray(),parent,r,12)
 rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
 return rod
}
function makeMotion(k,p,state,root){
 const {A,omega,phi,end,m,mode,roots,duration}=state
 const {group,mesh,mat,cyl,ball,ring,box,soft,text,steel,marine,pack}=k
 const V=(x,y,z)=>new T.Vector3(x,y,z),r=unit*A
 const useSine=mode!==0&&mode!==2,useCosine=mode===2||mode===3
 const center=V(rotorX,axisY,0),X=u=>x0+span*u,phase=u=>omega*end*u+phi
 const space=u=>V(X(u),axisY+r*Math.sin(phase(u)),-r*Math.cos(phase(u)))
 const sine=u=>space(u).setZ(planeZ),cosine=u=>space(u).setY(floorY)
 const primary=mode===2?cosine:mode===0?space:sine
 const traces=[]
 function trace(name,sample,radius,material,ghost=false){
  const path=new Trace(sample),count=576,sides=8
  const geometry=new T.TubeGeometry(path,count,radius,sides,false)
  const tube=named(mesh(geometry,material),name)
  let guide
  if(ghost){
   const faint=material.clone()
   faint.transparent=true
   faint.opacity=.21
   faint.depthWrite=false
   // Share the buffer, but draw only the unfinished part as a guide.
   guide=new T.BufferGeometry()
   for(const [key,attribute] of Object.entries(geometry.attributes))guide.setAttribute(key,attribute)
   guide.setIndex(geometry.index)
   named(mesh(guide,faint),name+'底稿')
  }
  // Move just the last ring onto the travelling point. Save its original
  // frame first, since the next seek may go backwards into the same cell.
  const {position,normal}=geometry.attributes,columns=sides+1
  const saved=[position,normal].map(attr=>{
   attr.setUsage(T.DynamicDrawUsage)
   return {attr,row:new Float32Array(3*columns)}
  })
  const tangent=V(),center=V(),n=V(),rotation=new T.Quaternion()
  let moved=-1
  traces.push(u=>{
   const end=Math.ceil(count*u),offset=end*sides*6
   if(moved>=0){
    for(const {attr,row} of saved){
     attr.array.set(row,moved*3)
     attr.addUpdateRange(moved*3,row.length);attr.needsUpdate=true
    }
    moved=-1
   }
   if(end!==count*u){
    moved=end*columns
    for(const {attr,row} of saved){
     row.set(attr.array.subarray(moved*3,moved*3+row.length))
     attr.addUpdateRange(moved*3,row.length);attr.needsUpdate=true
    }
    path.getPoint(u,center)
    rotation.setFromUnitVectors(geometry.tangents[end],path.getTangentAt(u,tangent))
    for(let j=moved;j<moved+columns;j++){
     n.fromBufferAttribute(normal,j).applyQuaternion(rotation)
     normal.setXYZ(j,n.x,n.y,n.z)
     position.setXYZ(j,center.x+radius*n.x,center.y+radius*n.y,center.z+radius*n.z)
    }
   }
   geometry.setDrawRange(0,offset)
   guide?.setDrawRange(offset,geometry.index.count-offset)
  })
  return tube
 }
 const helix=mat('#ad7dff',mode===1||mode===2?.25:1,.23,.24)
 helix.emissive.setHex(0x38116e)
 if(mode!==4)trace('螺旋线',space,mode===0||mode===3?.032:.016,helix)
 if(useSine)trace('正弦线',sine,.032,p.teal,true)
 if(useCosine)trace('余弦线',cosine,.032,p.gold,true)

 // The radius at the left end and the travelling radius have identical
 // phase. Their endpoints are linked by a guide parallel to the x-axis.
 const wheel=control(named(group(center.toArray()),'转盘'),0)
 soft([.159,1.816,.181],marine,[-.269,-.818,0],wheel,.037)
 cyl('x',.112,.127,steel,[-.126,0,0],wheel)
 // The radius bears on a full facet of a rotating hub. Setting the
 // apothem, rather than the circumradius, keeps the foot flush at all angles.
 const hubShape=new T.CylinderGeometry(.12/Math.cos(pi/12),.12/Math.cos(pi/12),.125,12)
  .rotateY(pi/12).rotateZ(-pi/2)
 const hub=named(mesh(hubShape,marine,[0,0,0],wheel),'转盘轮毂')
 // The scale is fixed behind the moving radius. It is fastened to
 // the post at six o'clock, not suspended in the pointer's swept plane.
 k.sleeve('x',r-.009,r+.151,.026,p.navy,[-.153,0,0],wheel)
 box([.0235,.103,.132],steel,[-.17775,-r-.071,0],wheel)
 named(ring('x',r,.025,p.purple,[-.115,0,0],wheel,128),'圆周')
 cyl('x',.081,.016,steel,[.0705,0,0],wheel,.081,24)
 for(let i=0;i<24;i++){
  const a=tau*i/24,h=i%6?.055:.119
  const tick=box([.038,.021,h],i%6?p.main:p.purple,[-.121,(r+.026+h/2)*Math.sin(a),-(r+.026+h/2)*Math.cos(a)],wheel)
  tick.rotation.x=a
 }
 pack(wheel)
 const arm=named(cyl('y',.026,1,p.purple,[0,0,0],wheel),'半径')
 const axis=named(line(k,V(rotorX+.0785,axisY,0),V(X(1)+.092,axisY,0),.009,p.main,root),'中心轴')
 axis.visible=mode===0||mode===3
 const point=named(ball(.086,p.white),'动点')
 const rotating=named(ball(.076,p.purple),'圆上点')
 const sPoint=named(ball(.076,p.teal),'正弦点'),cPoint=named(ball(.076,p.gold),'余弦点')
 const guide=(name,material)=>named(cyl('y',.011,1,material,[0,0,0],root,.011,10),name)
 const fromWheel=guide('平移线',k.basic('#ba95ff',.46))
 const toSine=guide('正弦投影线',p.teal),toCosine=guide('余弦投影线',p.gold)
 const spindle=guide('转动半径',p.purple)
 sPoint.visible=useSine;cPoint.visible=useCosine
 point.visible=mode!==4

 const level=control(named(group(),'水平截面'),5)
 const cutColor=mode===4?p.pink:k.basic('#ff85af',.74)
 const mapCut=x=>mode===2?V(x,floorY,-unit*m):V(x,axisY+unit*m,planeZ)
 if(mode===0){
  const plane=mesh(new T.PlaneGeometry(span,3.033),k.basic('#ffe1eb',.19),[x0+span/2,axisY+unit*m,0],level)
  plane.rotation.x=-pi/2
 }else{
  named(line(k,mapCut(x0),mapCut(X(1)),mode===4?.016:.009,cutColor,level),'截线')
 }
 const label=mapCut(X(1)+.285)
 text('m',.231,.169,label.toArray(),level,'#ff96b7',mode===2?-pi/2:0)
 const hits=roots.map((x,j)=>{
  const pt=primary(x/end)
  const mark=named(group(pt.toArray(),level),'交点'+j)
  const dot=ball(.063,p.pink,[0,0,0],mark)
  const halo=ring(mode===2?'y':'z',.081,.012,p.pink,[0,0,0],mark,32)
  if(!mode)halo.rotation.y=pi/2
  return dot
 })
 if(A===2&&omega===2&&phi===pi/3&&useSine){
  for(const [name,x] of [['M',pi/12],['N',pi/3]]){
   const pt=sine(x/end),mark=named(group(pt.toArray()),name)
   if(!roots.some(t=>close(t,x)))ball(.048,p.white,[0,0,0],mark)
   text(name,.234,.217,[name==='M'?0:.181,.207,.043],mark)
  }
  text('M (π/12, 2)     N (π/3, 0)',3.31,.194,[-.989,axisY+1.445,planeZ-.007],root,'#e5fcff')
 }
 return time=>{
  const u=T.MathUtils.clamp(time/duration,0,1)
  const a=point.position.copy(space(u)),b=rotating.position.copy(a).setX(rotorX)
  sPoint.position.copy(sine(u));cPoint.position.copy(cosine(u))
  const dy=(a.y-axisY)/r,dz=a.z/r
  hub.rotation.x=phase(u)
  joinRod(arm,[0,.12*dy,.12*dz],[0,(r-.07)*dy,(r-.07)*dz])
  joinRod(fromWheel,b.toArray(),a.toArray())
  joinRod(spindle,[a.x,axisY,0],a.toArray())
  joinRod(toSine,a.toArray(),sPoint.position.toArray())
  joinRod(toCosine,a.toArray(),cPoint.position.toArray())
  fromWheel.visible=mode!==4
  spindle.visible=mode===0||mode===3
  toSine.visible=useSine&&mode!==4;toCosine.visible=useCosine
  for(const draw of traces)draw(u)
  for(const [i,dot] of hits.entries())dot.visible=u*end+eps>=roots[i]
 }
}

function create(values){
 const state=measure(values)
 const kit=makeKit(),{root}=kit,k=workshop(kit)
 const {basic,mat,group}=k
 const p={
  navy:mat('#12334b'),face:mat('#071d31',1,.08,.64),quiet:mat('#173951',1,.1,.58),
  grid:basic('#1e3950'),main:basic('#335672'),white:basic('#c8e3ed'),
  teal:basic('#28f8d8'),gold:basic('#ffbb4d'),pink:basic('#ff6f9e'),purple:basic('#b294ff')
 }
 const {stops,fixed}=controls(k,p,values,state)
 fixed.push(grid(k,p,state,false),grid(k,p,state,true))
 batchFixed(root,fixed,'刻度与面板')
 named(group([x0,axisY,0]),'原点')
 named(group([x0+span,axisY,0]),'终点')
 named(group([rotorX,axisY,0]),'圆心')
 const update=state.A?makeMotion(k,p,state,root):()=>{}
 update(0)
 return {root,duration:state.duration,stops,update}
}
