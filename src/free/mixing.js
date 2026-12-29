import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {named,workshop} from '../instrument-parts.js'

const capacity=[0,50,100,150,200,250,300]
const temperature=[10,20,30,40,50,60,70,80,90]
const amounts=capacity.map(n=>n?n+' mL':'空')
const degrees=temperature.map(n=>n+' ℃')
const slots=[
 {name:'甲水量',options:amounts},
 {name:'甲水温',options:degrees},
 {name:'乙水量',options:amounts},
 {name:'乙水温',options:degrees},
 {name:'注水顺序',options:['同时注水','甲先乙后','乙先甲后']}
]
const c=4.2,run=8
const clamp=t=>t<1e-12?0:t>1-1e-12?1:t
const rounded=x=>Number(x.toFixed(1))
const mixed=(a,b,ta,tb)=>a+b?(a*ta+b*tb)/(a+b):null
const exchanged=(a,b,ta,tb)=>a+b?c*a*b*Math.abs(ta-tb)/(a+b):0

export function measure([i,j,k,l]){
 const a=capacity[i],b=capacity[k],ta=temperature[j],tb=temperature[l]
 const total=a+b,temp=mixed(a,b,ta,tb),heat=exchanged(a,b,ta,tb)
 return {a,b,ta,tb,total,temp,heat,duration:total?run:0}
}

// An ideal metering valve releases a constant fraction per display second.
// A parcel reaches the cup 4% of a stage after leaving its reservoir.
// Both edges are evaluated from absolute time so seeking never loses water.
const transit=.04
function stream(mL,u){
 const sent=clamp((u-.06)/.8),received=clamp((u-.1)/.8)
 return {
  left:mL*(1-sent),flight:mL*(sent-received),inside:mL*received,
  lead:clamp((u-.06)/transit),tail:clamp((u-.86)/transit)
 }
}
export function sample(values,seconds){
 const {a,b,ta,tb}=measure(values),order=a&&b?values[4]:0
 const progress=clamp(seconds/run),phase=order?2*progress:progress
 const A=stream(a,phase-(order===2?1:0)),B=stream(b,phase-(order===1?1:0))
 const inA=A.inside,inB=B.inside,volume=inA+inB
 return {
  leftA:A.left,leftB:B.left,flightA:A.flight,flightB:B.flight,
  inA,inB,volume,temp:mixed(inA,inB,ta,tb),heat:exchanged(inA,inB,ta,tb),
  leadA:A.lead,tailA:A.tail,leadB:B.lead,tailB:B.tail
 }
}

function solve(values){
 const {a,b,ta,tb,total,temp,heat}=measure(values)
 const final=total?rounded(temp)+' ℃':'—'
 const delta=!a?'—':(temp<ta?'−':temp>ta?'+':'')+rounded(Math.abs(temp-ta))+' ℃'
 const readings=[['总水量',total+' mL'],['混合温度',final],['甲水温变',delta],['传递热量',rounded(heat)+' J']]
 const show=(headline,detail)=>({readings,headline,detail})
 if(!total)return show('混合杯里还没有水','点甲瓶或乙瓶选择水量。空瓶的温度设定不参与计算，横线表示杯里还没有可测的水。')
 if(!a||!b)return show('只有'+(a?'甲':'乙')+'瓶注入了水','杯中共有 '+total+' mL 水，保持 '+final+'。另一瓶为空，两份水之间没有热量传递。')
 const stage=values[4]===0?'两路按各自水量的相同比例流入，杯里一有水就达到终温。':
  '进度到一半时只有'+(values[4]===1?'甲':'乙')+'瓶的水入杯，读到 '+(values[4]===1?ta:tb)+' ℃。'
 if(ta===tb)return show('同温的水混合后仍为 '+final,stage+'两份水没有温差，改变水量也不会引起温度变化。')
 const relation=a===b?'两份水一样多，终温在两个初温的正中间。':'终温更接近水量较多的'+(a>b?'甲':'乙')+'瓶的初温。'
 return show('混合后为 '+final,stage+relation+'热水放出、凉水吸收的热量各为 '+rounded(heat)+' J。')
}

export const lab={
 title:'双液混温台',
 intro:'左边是甲瓶，右边是乙瓶。点瓶身选水量，点温度键选初温，拖动底座上的手柄换注水顺序。比较中途和最后的杯温。',
 rule:'左表读已进杯的水量，右表读杯温。水进入杯中就均匀混合。每克水升高 1 ℃ 约吸收 4.2 J，热水放出的热量等于凉水吸收的热量。终温等于两份水各自的质量乘初温后相加，再除以总质量。传递热量只记一次。',
 limit:'仅模拟绝热条件下的液态水，每毫升按 1 克计。忽略杯壁和探头吸热、蒸发及机械能影响。颜色表示温度。水柱内的水尚未进杯，流速和计时只作演示。两瓶都有水时，先后注水各占一半进度。杯量取整到毫升，杯温显示一位小数，空杯没有温度读数。',
 source:['OpenStax · 大学物理基础第 2 版 §14.2，水的比热容与热平衡','https://openstax.org/books/college-physics-2e/pages/14-2-temperature-change-and-heat-capacity'],
 slots,presets:[
  {name:'先热后凉',values:[2,7,4,1,1]},
  {name:'交换顺序',values:[2,7,4,1,2]},
  {name:'等量齐注',values:[4,1,4,7,0]},
  {name:'同温加水',values:[6,3,3,3,2]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

// Both cylindrical dispensers and the rectangular receiving cup use
// the same volume scale. Their cross sections determine the level.
const deck=-1.83,floor=-1.7,bottom=.68,wall=.034
const offset=.97,r=.793,stroke=1.56,W=3.54,D=1.24
const unit=Math.PI*r*r*stroke/300
const level=mL=>floor+unit*mL/(W*D)
const tint=t=>new T.Color('#158cf8').lerp(new T.Color('#00c9bd'),clamp((t-10)/30))
 .lerp(new T.Color('#ffb739'),clamp((t-40)/25)).lerp(new T.Color('#f05335'),clamp((t-65)/25))
function control(obj,slot,value){
 obj.userData.slot=slot
 if(value!==undefined)obj.userData.value=value
 return obj
}

// Collect only stationary fittings. The physical keys stay on the picking
// layer, including those whose chrome ticks share a single rendered mesh.
function fixtures(k){
 const groups=new Map()
 function fixed(parent){
  parent.traverse(o=>{
   if(o.name||!o.isMesh||o.isInstancedMesh||o.material.transparent||o.material.map)return
   if(!groups.has(o.material))groups.set(o.material,[])
   groups.get(o.material).push(o)
  })
 }
 function bake(){
  k.root.updateMatrixWorld(true)
  for(const [material,sources] of groups){
   if(sources.length<2)continue
   const parts=sources.map(o=>{
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    o.layers.set(1);o.userData.batchSource=true
    return g
   })
   const batch=named(k.mesh(mergeGeometries(parts),material),'混温台固定件')
   batch.userData.helper=true
   batch.raycast=(ray,hits)=>{
    if(!ray.layers.isEnabled(1))for(const o of sources)o.raycast(ray,hits)
   }
   parts.forEach(g=>g.dispose())
  }
 }
 return {fixed,bake}
}

function consoleBase(p,colors,order){
 const {group,soft,cyl,box,bolt,steel,marine,black,rubber,text,basic,fixed,pack}=p
 const {shell,ink,amber}=colors
 const base=named(group(),'注水底座')
 named(soft([8.36,.644,2.08],shell,[0,deck-.322,0],base,.069),'底座外壳')
 for(const side of [-1,1]){
  for(const z of [-.747,.747]){
   cyl('y',.151,.091,rubber,[side*3.754,deck-.6895,z],base)
   bolt([side*3.851,deck+.006,z],base,.048,'y')
  }
  for(const dir of [-1,1]){
   soft([1.712,.383,.036],marine,[side*3.017,deck-.328,dir*1.058],base,.013)
   for(let i=-4;i<=4;i++)box([.094,.22,.011],black,[side*3.017+i*.171,deck-.328,dir*1.0815],base)
  }
 }
 soft([3.91,.46,.054],marine,[0,deck-.319,-1.067],base,.024)
 const strip=named(new T.InstancedMesh(new T.BoxGeometry(.201,.183,.01),basic('#ffffff'),16),'温度色标')
 base.add(strip)
 for(let j=0;j<strip.count;j++){
  strip.setMatrixAt(j,new T.Matrix4().makeTranslation((j-7.5)*.216,deck-.319,-1.099))
  strip.setColorAt(j,tint(10+80*j/15))
 }
 text('凉',.263,.234,[1.826,deck-.319,-1.1],base,'#e2f8ff',0,Math.PI)
 text('热',.263,.234,[-1.826,deck-.319,-1.1],base,'#ffe2c2',0,Math.PI)
 fixed(base)
 const selector=control(named(group([0,-2.043,1.04]),slots[4].name),4)
 soft([4.002,.548,.04],ink,[0,-.109,.02],selector,.019)
 named(soft([3.516,.073,.063],steel,[0,0,.0715],selector,.018),'顺序导轨')
 const stops=slots[4].options.map((s,i)=>{
  const x=(i-1)*1.338
  const key=control(named(group([x,-.234,.04],selector),s),4,i)
  soft([1.226,.253,.029],i===order?marine:shell,[0,0,.0145],key,.014)
  text(s,1.073,.228,[0,0,.034],key,i===order?'#ffdd73':'#f4faff')
  return new T.Vector3(x,selector.position.y,1.215)
 })
 fixed(selector)
 const knob=control(named(group(stops[order].toArray()),'顺序手柄'),4)
 knob.userData.slide=true
 soft([.46,.186,.144],amber,[0,0,0],knob,.044)
 for(const x of [-.094,0,.094])box([.028,.121,.008],ink,[x,0,.076],knob)
 pack(knob)
 return stops
}

// Three independently lit digits, with a fixed decimal place for °C.
function digits(p,g,isTemp){
 const {group,box,cyl,basic}=p
 const panel=named(group([-.36,-.479,.423],g),isTemp?'杯温数字':'杯量数字')
 const light=basic(isTemp?'#ffcf7c':'#85f3ff')
 const masks=[63,6,91,79,102,109,125,7,127,111]
 const dot=cyl('z',.027,.014,light,[.148,-.181,0],panel,.027,16)
 const rows=[-.328,-.019,.328].map((x,i)=>{
  const digit=named(group([x,0,0],panel),'数位'+i)
  digit.updateMatrix()
  return [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].map(([a,b])=>{
   const bar=box([1,1,1],light,[a*.107,b*.204,0],digit)
   bar.scale.fromArray(a?[.044,.149,.014]:[.169,.043,.014])
   bar.layers.set(1);bar.userData.batchSource=true
   bar.updateMatrix()
   return {bar,matrix:new T.Matrix4().multiplyMatrices(digit.matrix,bar.matrix)}
  })
 })
 const lit=named(new T.InstancedMesh(rows[0][0].bar.geometry,light,21),'发光笔段')
 lit.instanceMatrix.setUsage(T.DynamicDrawUsage)
 lit.userData.helper=true;lit.raycast=()=>{};lit.frustumCulled=false
 panel.add(lit)
 return value=>{
  const s=value===null?'—':value.toFixed(isTemp?1:0)
  if(panel.userData.value===s)return
  panel.userData.value=s
  const digits=s.replace('.','').padStart(3,' ')
  dot.visible=isTemp&&value!==null
  lit.count=0
  for(const [i,row] of rows.entries()){
   const mask=value===null?64:digits[i]===' '?0:masks[Number(digits[i])]
   for(const [j,{bar,matrix}] of row.entries()){
    bar.visible=!!(mask&1<<j)
    if(bar.visible)lit.setMatrixAt(lit.count++,matrix)
   }
  }
  lit.instanceMatrix.needsUpdate=true
 }
}

function column(p,colors,side,values){
 const {box,soft,cyl,group,steel,marine,black,chrome,bolt,text,fixed,basic,shape}=p
 const {shell,ink,scale}=colors
 const meter=side>0,letter=meter?'乙':'甲',slot=meter?2:0
 const tower=named(group([side*3.077,0,0]),letter+'仪表架')
 named(soft([2.026,4.293,.666],shell,[0,.3165,-.011],tower,.093),letter+'柜身')
 soft([1.877,4.117,.064],marine,[0,.317,.354],tower,.031)
 soft([1.733,2.266,.03],ink,[0,-.541,.401],tower,.014)
 // Rear service panels and recessed vents leave the viewing side clear.
 soft([1.767,3.979,.042],black,[0,.315,-.365],tower,.02)
 soft([1.646,3.858,.022],marine,[0,.315,-.397],tower,.01)
 for(const x of [-.699,.699])for(const y of [-1.48,2.107])
  bolt([x,y,-.414],tower,.046).rotation.y=Math.PI
 for(let i=0;i<8;i++)soft([1.127,.063,.025],black,[0,1.777-i*.146,-.4205],tower,.012)
 const rear=group([0,-.586,-.408],tower)
 rear.rotation.y=Math.PI
 text(letter+'  /  H₂O',1.287,.344,[0,0,.006],rear,'#dafaff')
 for(let j=-3;j<=3;j++)box([.025,.177,.401],steel,[side*1.0255,-.752+j*.27,-.011],tower)
 for(const x of [-.801,.801])bolt([x,2.187,.392],tower,.04)
 const color=meter?'#7de9ff':'#ffdb8c'
 text(letter+' 瓶',.913,.297,[0,2.187,.392],tower,color)
 for(const i of [0,1]){
  const index=slot+i,key=control(named(group([0,1.739-i*.582,.386],tower),slots[index].name),index)
  soft([1.714,.483,.075],ink,[0,0,.0375],key,.036)
  const col=i?tint(temperature[values[index]]):new T.Color(color)
  cyl('z',.067,.017,basic(col),[-.726,0,.0835],key,.067,24)
  text(i?'温度':'水量',.488,.23,[-.354,0,.082],key,'#bad3e6')
  text(slots[index].options[values[index]],.846,.269,[.358,0,.082],key,'#f4fcff')
 }
 text(meter?'杯温':'入杯量',.926,.287,[-.36,.19,.422],tower)
 text(meter?'℃':'mL',.779,.296,[-.36,-1.117,.422],tower,meter?'#ffd897':'#8beaff')
 const meterX=.667,lo=-1.289,h=1.54
 // The round lamp and its backing both end at a chord on the zero line.
 const half=.0425,drop=Math.sqrt(.105**2-half**2)
 function foot(w){
  const a=Math.atan2(w,drop),s=new T.Shape()
  s.absarc(0,-drop,Math.hypot(w,drop),Math.PI/2+a,2.5*Math.PI-a)
  return s
 }
 const track=foot(.0665)
 track.absarc(0,h-.0175,.0665,0,Math.PI)
 track.closePath()
 named(shape(track,.032,scale,[meterX,lo,.432],tower,0),'指示柱背板')
 const count=meter?10:12
 for(let i=0;i<=count;i++){
  const mark=lo+i*h/count,major=i%(count/2)===0
  box([major?.104:.054,.019,.014],chrome,[major?.525:.55,mark,.423],tower)
  if(major)text(String(i*(meter?10:50)),.347,.177,[.292,mark,.426],tower)
 }
 fixed(tower)
 const badge=meter?basic('#ff9c58'):basic('#12dce5')
 const bulb=named(shape(foot(half),.021,badge,[meterX,lo,.4585],tower,0),'指示柱底灯')
 const bar=named(box([2*half,1,.021],badge,[meterX,lo,.4585],tower),meter?'温度计液柱':'水量指示柱')
 const display=digits(p,tower,meter)
 return v=>{
  display(v)
  const height=h*(v??0)/(meter?100:600)
  bulb.visible=v!==null
  bar.visible=height>0
  bar.scale.y=height||1
  bar.position.y=lo+height/2
 }
}

// Flat face for the ticks, curved back following the 96 glass facets.
// Leave a hairline clearance on the transparent wall to avoid flicker.
const bottleR=r+.041,glassH=1.654,collarH=.057,stripZ=r+.045
function scaleGeometry(){
 const outline=new T.Shape()
 outline.moveTo(-.277,-.008)
 outline.lineTo(.277,-.008)
 outline.lineTo(.281,-.004)
 for(let i=5;i>=-5;i--){
  const a=i*2*Math.PI/96
  outline.lineTo(bottleR*Math.sin(a),stripZ-bottleR*Math.cos(a)-.001)
 }
 outline.lineTo(-.281,-.004)
 outline.closePath()
 const geo=new T.ExtrudeGeometry(outline,{depth:glassH-collarH,bevelEnabled:false})
 return geo.rotateX(-Math.PI/2)
}

// The seats and collars have open bores. A disk only closes the seat
// while its valve is shut. The moving tail clears the disk from below.
const bore=.247,outlet=.264
function reservoir(p,colors,side,temp,scaleGeo){
 const {group,box,cyl,sleeve,ring,shape,basic,mat,steel,chrome,marine,bolt,text,fixed,mesh}=p
 const {shell,glass,ink}=colors
 const slot=side<0?0:2,id=side<0?'甲':'乙'
 const unitGroup=control(named(group([side*offset,0,0]),id+'瓶'),slot)
 const frame=new T.Shape()
 // Rounded inner end, square flange against the side cabinet.
 frame.moveTo(-.782,-.879)
 frame.lineTo(1.094,-.879)
 frame.lineTo(1.094,.879)
 frame.lineTo(-.782,.879)
 frame.quadraticCurveTo(-.884,.879,-.884,.777)
 frame.lineTo(-.884,-.777)
 frame.quadraticCurveTo(-.884,-.879,-.782,-.879)
 frame.closePath()
 const hole=new T.Path()
 hole.absarc(0,0,bore,0,Math.PI*2,true)
 frame.holes.push(hole)
 const seat=named(shape(frame,.136,shell,[0,bottom-.068,0],unitGroup,0),id+'环形底座')
 seat.rotation.x=-Math.PI/2
 if(side<0)seat.rotation.z=Math.PI
 // Twin webs under each projecting bottle seat bear on the cabinet.
 // Keep the full width of the valve and sight lamp accessible.
 const brace=new T.Shape([[.57,0],[1.036,0],[1.036,-.47],[.98,-.47],[.57,-.063]]
  .map(([x,y])=>new T.Vector2(side*x,y)))
 for(const z of [-.23,.23]){
  named(shape(brace,.074,marine,[0,bottom-.136,z],unitGroup,0),id+(z<0?'后':'前')+'瓶托加强板')
  box([.058,.47,.125],shell,[side*1.065,bottom-.371,z],unitGroup)
  for(const y of [.16,.464])bolt([side*1.001,y,z+Math.sign(z)*.043],unitGroup,.026)
   .rotation.y=z<0?Math.PI:0
 }
 for(const x of [-.768,.768])for(const z of [-.748,.748])bolt([x,bottom+.006,z],unitGroup,.045,'y')
 for(const sign of [-1,1])box([1.564,.04,.013],marine,[0,bottom-.068,sign*.8855],unitGroup)
 named(sleeve('y',r+.002,bottleR,glassH,glass,[0,bottom+glassH/2,0],unitGroup),id+'玻璃壁')
 sleeve('y',bottleR,r+.071,collarH,steel,[0,bottom+collarH/2,0],unitGroup)
 const lid=control(named(group([0,bottom+glassH,0],unitGroup),id+'温度盖'),slot+1)
 named(cyl('y',.872,.122,marine,[0,.061,0],lid,.855,96),id+'瓶盖')
 cyl('y',.779,.041,steel,[0,.1425,0],lid,.729,96)
 cyl('y',.494,.027,shell,[0,.1765,0],lid,.484,64)
 const color=tint(temp)
 ring('y',.569,.025,basic(color),[0,.188,0],lid)
 text(id,.599,.444,[0,.197,0],lid,'#f1ffff',-Math.PI/2)
 for(const x of [-.322,.322])for(const z of [-.57,.57])bolt([x,.169,z],lid,.035,'y')
 // Seat the backing between the lower collar and the underside of the cap.
 const strip=named(group([0,bottom,stripZ],unitGroup),id+'水量尺')
 named(mesh(scaleGeo,ink,[0,collarH,0],strip),id+'水量尺背板')
 for(let i=1;i<=6;i++){
  const key=control(named(group([0,i*stroke/6,0],strip),id+'刻线'+i),slot,i)
  box([.128,.022,.018],chrome,[-.202,0,.017],key)
  text(String(i*50),.346,.196,[.062,-.015,.017],key)
 }
 for(const h of [.545,1.47]){
  const rear=group([0,bottom+h,-r-.049],unitGroup)
  rear.rotation.y=Math.PI
  // The rear tags sit on two stand-offs rather than the tangent line.
  for(const x of [-.158,.158])box([.052,.143,.025],marine,[x,0,-.0205],rear)
  box([.391,.316,.016],shell,[0,0,0],rear)
  text(h<1?id:'mL',.312,.231,[0,0,.012],rear)
 }
 named(sleeve('y',bore,.396,.118,steel,[0,.485,0],unitGroup),id+'阀座')
 named(sleeve('y',bore,.304,.162,chrome,[0,.345,0],unitGroup),id+'出水嘴')
 ring('y',.304,.02,marine,[0,outlet+.022,0],unitGroup)
 fixed(unitGroup)
 const liquid=mat(color,.76,.08,.18)
 const water=named(mesh(new T.CylinderGeometry(r,r,1,96,1,true),liquid,[0,0,0],unitGroup),id+'余水')
 const surface=named(mesh(new T.CircleGeometry(r,96),basic(color),[0,0,0],unitGroup),id+'液面')
 surface.rotation.x=-Math.PI/2
 const disk=steel.clone()
 disk.side=T.DoubleSide
 const valve=named(mesh(new T.CircleGeometry(bore-.002,80),disk,[0,bottom,0],unitGroup),id+'阀片')
 valve.rotation.x=-Math.PI/2
 const led=named(cyl('z',.049,.021,basic('#4dffbf'),[0,.485,.4065],unitGroup),'阀灯'+id)
 const jet=named(cyl('y',1,1,mat(color,.87,.06,.19),[0,0,0],unitGroup,1,32),id+'水柱')
 const pulse=named(ring('y',.148,.012,basic('#e1fcff',.82),[0,0,0],unitGroup),'水纹'+id)
 return (left,flight,lead,tail,surfaceY,time)=>{
  const height=stroke*left/300
  water.visible=surface.visible=height>1e-7
  water.scale.y=height||1
  water.position.y=bottom+height/2
  surface.position.y=bottom+height
  valve.visible=left===0||flight<=0
  led.visible=!valve.visible
  // Measure the jet between its two material fronts. Its cross section
  // adjusts as the cup fills, keeping its volume equal to water in transit.
  const path=bottom-surfaceY,span=path*(lead-tail)
  jet.visible=span>1e-8&&flight>1e-8
  const radius=jet.visible?Math.sqrt(flight*unit/(Math.PI*span)):0
  jet.scale.set(radius,Math.max(0,span),radius)
  jet.position.y=bottom-path*(lead+tail)/2
  // Suppress the downstream cap once the jet touches the free surface.
  jet.geometry.setDrawRange(0,lead===1?jet.geometry.groups[2].start:Infinity)
  pulse.visible=jet.visible&&lead===1&&surfaceY>floor+.005
  const phase=(time*2.1)%1
  pulse.position.y=surfaceY+.004
  const spread=(radius+.035+.163*phase)/.148
  pulse.scale.set(spread,spread,.004/.012)
  pulse.material.opacity=.76*(1-phase)
 }
}

function receiver(p,colors){
 const {group,box,cyl,mat,basic,steel,chrome,marine,fixed,shape,mesh}=p
 const {glass,edge,shell}=colors
 const cup=named(group(),'混合杯')
 const x=W/2+wall,z=D/2+wall
 const plate=new T.Shape([[-x,-z],[x,-z],[x,z],[-x,z]].map(([u,v])=>new T.Vector2(u,v)))
 const hole=new T.Path()
 hole.absarc(0,0,.153,0,Math.PI*2,true)
 plate.holes.push(hole)
 named(shape(plate,.13,marine,[0,(deck+floor)/2,0],cup,0),'杯底').rotation.x=-Math.PI/2
 // The sensor sits flush with the bottom, so it displaces no water.
 named(cyl('y',.153,.13,steel,[0,(deck+floor)/2,0],cup,.153,40),'感温片')
 const lip=-.134,height=lip-floor
 for(const sign of [-1,1]){
  named(box([W+2*wall,height,wall],glass,[0,(floor+lip)/2,sign*(D+wall)/2],cup),sign===1?'杯前壁':'杯后壁')
  named(box([wall,height,D],glass,[sign*(W+wall)/2,(floor+lip)/2,0],cup),sign===1?'杯右壁':'杯左壁')
  box([W+2*wall,.033,wall],edge,[0,lip+.0165,sign*(D+wall)/2],cup)
  box([wall,.033,D],edge,[sign*(W+wall)/2,lip+.0165,0],cup)
  for(const dir of [-1,1])
   box([.061,height+.033,.063],chrome,[sign*(W/2+wall+.0305),(floor+lip+.033)/2,dir*(D+wall)/2],cup)
  for(let i=1;i<=12;i++){
   const length=i%2?.144:.264
   box([length,.02,.009],shell,[sign*(W/2-length/2),level(50*i),D/2+wall+.0045],cup)
  }
 }
 fixed(cup)
 // Keep only the four side walls. The sensing plate is already flush
 // with the floor and the separate surface below closes the top.
 const skin=new T.BoxGeometry(W-.002,1,D-.002)
 const sides=skin.groups.filter(g=>skin.attributes.normal.getY(skin.index.getX(g.start))===0)
 skin.setIndex(sides.flatMap(g=>Array.from(skin.index.array.slice(g.start,g.start+g.count))))
 skin.clearGroups()
 const water=named(mesh(skin,mat('#1e9adb',.8,.08,.19),[0,0,0],cup),'混合水')
 const surface=named(mesh(new T.PlaneGeometry(W-.002,D-.002),basic('#1e9adb'),[0,0,0],cup),'杯中液面')
 surface.rotation.x=-Math.PI/2
 return (volume,temp)=>{
  const y=level(volume),height=y-floor
  water.visible=surface.visible=volume>1e-7
  water.position.y=floor+height/2
  water.scale.y=height||1
  surface.position.y=y
  const color=tint(temp??10)
  water.material.color.copy(color)
  surface.material.color.copy(color)
  return y
 }
}

function create(values){
 const {duration,ta,tb}=measure(values)
 const k=makeKit(),{root}=k,p={...workshop(k),...fixtures(k)}
 const colors={
  shell:p.mat('#183759',1,.27,.28),ink:p.basic('#0c243b'),scale:p.basic('#397397'),
  amber:p.basic('#ffd266'),glass:p.mat('#7fd8ee',.095,.1,.17),edge:p.mat('#55c9dc',.85,.31,.24)
 }
 const stops=consoleBase(p,colors,values[4])
 const volume=column(p,colors,-1,values),temperature=column(p,colors,1,values)
 const scaleGeo=scaleGeometry()
 const A=reservoir(p,colors,-1,ta,scaleGeo),B=reservoir(p,colors,1,tb,scaleGeo),cup=receiver(p,colors)
 p.bake()
 function update(seconds){
  const time=Math.max(0,Math.min(duration,seconds))
  const s=root.userData.state=sample(values,time)
  const y=cup(s.volume,s.temp)
  A(s.leftA,s.flightA,s.leadA,s.tailA,y,time)
  B(s.leftB,s.flightB,s.leadB,s.tailB,y,time)
  volume(s.volume)
  temperature(s.temp)
 }
 update(0)
 return {root,duration,update,stops}
}
