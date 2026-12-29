import * as T from 'three'
import {makeKit} from '../primitives.js'
import {batchFixed,named,workshop} from '../instrument-parts.js'

const areas=[2,3,4,5,6,8],depths=[0,1,2,4,5,6,8,10,12]
const efficiencies=[50,75,80,90,100],capacities=[20,30,40,60],initials=[0,5,10,15,20]
const options=(table,unit)=>table.map(n=>n+' '+unit)
const slots=[
 {name:'屋面投影',options:options(areas,'平方米')},
 {name:'雨深',options:options(depths,'毫米')},
 {name:'集水效率',options:efficiencies.map(n=>n+'%')},
 {name:'主桶容量',options:options(capacities,'升')},
 {name:'起始水量',options:options(initials,'升')}
]
const litre=n=>Number(n.toFixed(2))+' 升'
function measure([a,d,e,c,i]){
 const area=areas[a],depth=depths[d],efficiency=efficiencies[e],capacity=capacities[c],initial=initials[i]
 const rainfall=area*depth,inflow=rainfall*efficiency/100,duration=depth?10:0
 return {area,depth,efficiency,capacity,initial,rainfall,inflow,duration}
}
function volumes({initial,inflow,capacity},fraction){
 const total=initial+inflow*fraction,main=Math.min(capacity,total)
 return {main,space:capacity-main,recovery:total-main}
}
function solve(values){
 const data=measure(values)
 const {area,depth,efficiency,rainfall,initial,inflow}=data
 const {main,space,recovery}=volumes(data,1)
 const readings=[['流入主桶',litre(inflow)],['主桶存水',litre(main)],['剩余空位',litre(space)],['溢流回收',litre(recovery)]]
 const headline=!depth?'没有下雨，主桶存水 '+litre(initial):recovery?'主桶已满，回收 '+litre(recovery):space?'主桶还能装 '+litre(space):'主桶刚好装满'
 const detail='雨落在屋面上，共 '+area+' × '+depth+' = '+litre(rainfall)+'。按 '+efficiency+'% 收集，未收集 '+litre(rainfall-inflow)+'。起初有 '+litre(initial)+'，流入 '+litre(inflow)+'，最后两桶合计 '+litre(main+recovery)+'。'
 return {headline,detail,readings}
}
export const lab={
 title:'雨量与集水',
 intro:'拖动雨深滑块，让雨水沿斜屋面汇进排水槽。看主桶的水位升到哪一格，再找出装不下的水去了哪里。',
 rule:'雨深 1 毫米，落在 1 平方米的水平面上就是 1 升水。把屋面的水平投影面积乘雨深，再乘集水效率，得到流入主桶的升数。先加上起始水量，超过主桶容量的部分流进回收桶。',
 limit:'雨均匀竖直落下，只计算屋面接到的雨。集水效率固定，忽略水在槽和管中流动的时间。回收桶初始为空，能装 100 升。雨滴、屋面和水桶的大小是示意，进度表示这场雨已经下了多少。',
 source:['澳大利亚气象局 · 用雨深和屋面水平投影面积求雨水体积','https://www.bom.gov.au/water/designRainfalls/ifd-arr87/ifdFAQ.shtml'],
 slots,presets:[
  {name:'主桶溢流',values:[4,6,1,2,2]},
  {name:'雨深减半',values:[4,3,1,2,2]},
  {name:'刚好装满',values:[3,4,2,1,2]},
  {name:'满桶接雨',values:[2,5,4,0,4]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const deck=-1.55,zero=-1.43,front=1.43
const mainX=.54,receiverX=2.896,mainH=1.82,receiverH=1.45
const roofEnd=-.665,slope=.235
const tau=2*Math.PI
function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

function makeBench(p,paint,values){
 const {group,soft,box,cyl,text,steel,marine,rubber,bolt,pack}=p
 const {ink,navy,amber,teal}=paint
 const base=named(group(),'集水台座')
 soft([8.56,.592,2*front],navy,[0,deck-.296,0],base,.102)
 soft([8.574,.055,2.881],marine,[0,deck-.073,0],base,.024)
 for(const side of [-1,1]){
  for(const z of [-1.079,1.079]){
   cyl('y',.166,.116,rubber,[3.872*side,deck-.65,z],base)
   const sidePlate=group([4.279*side,deck-.31,z],base)
   sidePlate.rotation.y=side*Math.PI/2
   bolt([0,0,0],sidePlate,.061)
  }
  for(let j=-4;j<=4;j++)box([.01,.183,.069],ink,[4.28*side,deck-.31,j*.168],base)
  bolt([4.067*side,deck-.292,front],base,.063)
 }
 pack(base)
 const panel=named(group([-2.396,-.464,.656]),'屋面与水桶选项')
 soft([3.503,2.172,.371],navy,[0,0,-.1855],panel,.075)
 soft([3.415,2.089,.046],marine,[0,0,.023],panel,.02)
 const rows=[[0,'屋面 m²',areas],[2,'收集 %',efficiencies],[3,'桶容 L',capacities],[4,'起始 L',initials]]
 for(const [row,[slot,label,items]] of rows.entries()){
  const y=.749-row*.5,step=2.204/items.length
  const tag=control(named(group([-1.126,y,.046],panel),slots[slot].name),slot)
  soft([1.019,.427,.041],ink,[0,0,.0205],tag,.02)
  text(label,.947,.248,[0,0,.046],tag,['#bfe6fe','#8effdc','#ffcda3','#c4dbff'][row])
  for(const [i,value] of items.entries()){
   const selected=values[slot]===i
   const button=control(named(group([-.57+(i+.5)*step,y,.046],panel),slots[slot].name+'键'+i),slot,i)
   soft([step-.029,.431,.05],steel,[0,0,.025],button,.024)
   soft([step-.048,.405,.054],selected?amber:ink,[0,0,.077],button,.023)
   text(String(value),step-.079,.252,[0,0,.108],button,selected?'#0c2436':'#e7faff')
  }
 }
 pack(panel)

 const drive=control(named(group([0,deck-.226,front]),'雨深调节'),1)
 const tag=control(named(group([-3.033,-.081,0],drive),'雨深'),1)
 soft([1.689,.414,.059],marine,[0,0,.0295],tag,.028)
 soft([1.614,.346,.016],ink,[0,0,.067],tag,.008)
 text('雨深 '+slots[1].options[values[1]],1.511,.256,[0,0,.079],tag,'#ffe29a')
 const X=i=>-1.86+.682*i
 named(box([5.831,.059,.069],steel,[.868,0,.0345],drive),'雨深滑轨')
 for(const [i,depth] of depths.entries()){
  const detent=control(named(group([X(i),-.207,0],drive),'雨深键'+i),1,i)
  soft([.604,.185,.022],i===values[1]?teal:ink,[0,0,.011],detent,.011)
  box([.027,.068,.015],i===values[1]?amber:steel,[0,.129,.0075],detent)
  text(String(depth),.48,.18,[0,0,.026],detent,i===values[1]?'#10203b':'#d6f6fa')
 }
 const handle=control(named(group([X(values[1]),0,.166],drive),'slider-raingauge-depth'),1)
 handle.userData.slide=true
 soft([.452,.223,.194],amber,[0,0,0],handle,.039)
 for(const x of [-.083,0,.083])box([.027,.132,.008],ink,[x,0,.101],handle)
 pack(drive)
 drive.updateWorldMatrix(true,false)
 return depths.map((_,i)=>new T.Vector3(X(i),0,.166).applyMatrix4(drive.matrixWorld))
}

// The roof keeps a constant slope and aspect ratio. Both horizontal
// dimensions scale with sqrt(area), so the plan area scales with the setting.
function makeRoof(k,p,paint,data){
 const {group,box,soft,cyl,steel,chrome,mint,marine,bolt,pack}=p
 const {navy,teal,amber,stream}=paint
 const scale=Math.sqrt(data.area/8),width=3.265*scale,depth=2.024*scale
 const left=roofEnd-width,mid=left+width/2,run=width*Math.hypot(1,slope)
 const pitch=Math.atan(slope),level=1.127
 const roof=control(named(group([roofEnd,level,0]),'斜屋面'),0)
 roof.rotation.z=-pitch
 const tile=named(box([run,.087,depth],marine,[-run/2,-.0435,0],roof),'接雨面')
 tile.userData.area=data.area
 const rack=control(named(group(),'布雨器'),1)
 const supports=named(group(),'屋面支架'),ledges=[]
 const rackY=2.385,postZ=-depth/2-.096
 for(const x of [left+.083,roofEnd-.083]){
  const y=level+(roofEnd-x)*slope-(.087+.053/2)/Math.cos(pitch)
  cyl('y',.073,rackY-deck,steel,[x,(deck+rackY)/2,postZ],supports)
  cyl('y',.138,.143,navy,[x,deck+.0715,postZ],supports)
  cyl('y',.091,.119,marine,[x,y,postZ],supports)
  box([.062,.053,depth+.083],steel,[x,y,0],supports).rotation.z=-pitch
  soft([.183,.126,.33],navy,[x,rackY,postZ+.068],supports,.031)
  bolt([x,rackY+.066,postZ],supports,.05,'y')
  const a=[x,y-.536,postZ],b=[x,y,postZ+.518]
  k.rod(a,b,.037,steel,supports)
  // Two hangers hook under the trough, leaving its central outlet clear.
  if(x===roofEnd-.083)for(const side of [-1,1]){
   const z=side*depth*.415
   box([.052,y-.725,.083],steel,[x,(y+.725)/2,z],supports)
   ledges.push(box([.39,.046,.083],steel,[x+.169,.725,z],supports))
   box([.038,.104,.083],navy,[x+.363,.754,z],supports)
  }
 }
 const railY=rackY-.027-.053
 for(const d of [-1,1]){
  box([run,.081,.051],steel,[-run/2,-.006,d*(depth/2+.0255)],roof)
  soft([width+.138,.14,.107],navy,[mid,rackY,d*depth/2],rack,.028)
  box([width-.05,.02,.013],teal,[mid,rackY,d*(depth/2+.06)],rack)
  bolt([mid+d*(width/2-.045),rackY,depth/2+.055],rack,.039)
 }
 const columns=Math.ceil(width/.323),lanes=Math.ceil(depth/.369),nozzles=[]
 for(let j=0;j<lanes;j++){
  const z=depth*((j+.5)/lanes-.5)
  if(j)box([run,.036,.028],mint,[-run/2,.018,depth*(j/lanes-.5)],roof)
  for(let i=0;i<columns;i++){
   const x=left+width*(i+.5)/columns
   if(!j)k.rod([x,rackY,-depth/2],[x,rackY,depth/2],.027,chrome,rack)
   cyl('y',.03,.053,navy,[x,railY+.0265,z],rack,.04,10)
   nozzles.push([x,z,level+(roofEnd-x)*slope])
  }
 }
 const gutter=control(named(group(),'排水槽'),2)
 // Leave the central outlet open in the far lip of the trough.
 const gx=-.562,gw=.315,gz=depth/2+.074
 const bed=box([gw,.046,2*gz],steel,[gx,.771,0],gutter)
 box([.034,.198,2*gz],marine,[gx-gw/2+.017,.893,0],gutter)
 for(const d of [-1,1]){
  box([gw,.208,.036],navy,[gx,.898,d*(gz+.018)],gutter)
  box([.033,.198,gz-.099],marine,[gx+gw/2-.0165,.893,d*(gz+.099)/2],gutter)
  box([.047,.03,gz-.099],amber,[gx+gw/2-.0165,1.007,d*(gz+.099)/2],gutter)
 }
 // The facing contact surfaces also need direct subtree raycasts.
 pack(roof);pack(supports,...ledges);pack(gutter,bed);pack(rack)
 const liquid=named(box([.243,.083,2*gz-.008],stream,[gx,.836,0]),'槽内积水')
 // A straight lead-in rests on the slope. Bend only after clearing
 // the last edge of the tile, then discharge below the gutter surface.
 const radius=.012+.019*Math.sqrt(data.depth/12)
 const start=new T.Vector3(roofEnd+radius*Math.sin(pitch),level+radius*Math.cos(pitch),0)
 const lead=start.clone().add(new T.Vector3(-.083,.083*slope,0))
 const edge=new T.CurvePath()
 edge.add(new T.LineCurve3(lead,start))
 edge.add(new T.QuadraticBezierCurve3(start,
  new T.Vector3(gx,start.y-(gx-start.x)*slope,0),new T.Vector3(gx+.034,.852,0)))
 const runoff=named(new T.InstancedMesh(new T.TubeGeometry(edge,22,radius,8,false),stream,lanes),'檐口落水')
 k.root.add(runoff)
 for(let i=0;i<lanes;i++){
  const z=depth*((i+.5)/lanes-.5)
  runoff.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,z))
 }
 const drops=control(named(new T.InstancedMesh(new T.CapsuleGeometry(.016,.068,3,6),paint.drop,nozzles.length*2),'雨滴'),1)
 const tracks=control(named(new T.InstancedMesh(new T.SphereGeometry(1,9,6),paint.ripple,lanes*2),'屋面径流'),2)
 k.root.add(drops,tracks)
 const helper=new T.Object3D()
 const write=(batch,i,x,y,z,w,h,d,angle)=>{
  helper.position.set(x,y,z)
  helper.rotation.z=angle
  helper.scale.set(w,h,d)
  helper.updateMatrix()
  batch.setMatrixAt(i,helper.matrix)
 }
 for(const batch of [drops,tracks]){
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.frustumCulled=false
 }
 // A deterministic emission phase makes each instant reproducible when
 // scrubbing backwards, even as the number of visible droplets changes.
 return (t,active)=>{
  runoff.visible=liquid.visible=drops.visible=tracks.visible=active
  drops.count=active?Math.round(nozzles.length*(.42+1.58*data.depth/12)):0
  for(let i=0;i<drops.count;i++){
   const [x,z,bottom]=nozzles[(i*17)%nozzles.length]
   const f=(i*.61803399+t*2.77)%1,h=.69+.31*f
   const from=railY-.05*h,to=bottom+.034*h+.016*Math.hypot(h,slope)
   write(drops,i,x,T.MathUtils.lerp(from,to,f*(.54+.46*f)),z,1,h,1,0)
  }
  tracks.count=active?lanes*2:0
  for(let i=0;i<tracks.count;i++){
   const z=depth*(((i%lanes)+.5)/lanes-.5)
   const u=.114+(width-.228)*((t*1.241+i*.7439)%1)
   write(tracks,i,left+u,level+(width-u)*slope+.014/Math.cos(pitch),z,.106,.014,.046,-pitch)
  }
  drops.instanceMatrix.needsUpdate=tracks.instanceMatrix.needsUpdate=true
 }
}

// Both tanks share the same conversion from geometric volume to litres.
// The second tank is shorter so that the spillway has a downhill outlet.
// Cut the saddle to the same facets as the freeboard. The overflow opening
// changes the angle of each facet, even on the front of the main tank.
function gaugeSaddle(neck,center,back){
 const {attributes,parameters}=neck.geometry,ring=attributes.position,front=[]
 for(let i=0;i<=parameters.radialSegments;i++)if(ring.getZ(i)>0)
  front.push(new T.Vector2(ring.getX(i),ring.getZ(i)))
 front.sort((a,b)=>a.x-b.x)
 const left=center-.139/2,right=center+.139/2
 function edge(x){
  const i=front.findIndex(v=>v.x>=x),a=front[i-1],b=front[i]
  return new T.Vector2(x,T.MathUtils.lerp(a.y,b.y,(x-a.x)/(b.x-a.x)))
 }
 return new T.Shape([edge(left),...front.filter(v=>v.x>left&&v.x<right),edge(right),
  new T.Vector2(right,back),new T.Vector2(left,back)])
}

function makeTank(k,p,paint,capacity,secondary=false){
 const {group,cyl,mesh,box,ring,sleeve,text,steel,marine,pack}=p
 const {navy,amber,glass,ripple,water}=paint
 const name=secondary?'回收桶':'主桶',height=secondary?receiverH:mainH
 const x=secondary?receiverX:mainX,slot=secondary?3:4
 const r=.773*Math.sqrt(capacity*mainH/(60*height))
 const full=zero+height,tank=control(named(group(),name),3)
 const footing=named(cyl('y',r+.079,zero-deck,navy,[x,(zero+deck)/2,0],tank),'桶底')
 footing.userData.capacity=capacity
 const collar=sleeve('y',r,r+.048,.053,marine,[x,zero+.0265,0],tank)
 // Machine a flat on the projecting base and collar. The scale then
 // sits next to the water without cutting into the foot at zero litres.
 for(const o of [footing,collar]){
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++)if(p.getZ(i)>r+.001)p.setZ(i,r+.001)
  o.geometry.computeVertexNormals()
 }
 const wall=named(mesh(new T.CylinderGeometry(r,r,height,96,1,true),glass,[x,zero+height/2,0],tank),name+'透明壁')
 wall.renderOrder=3
 // The freeboard has a cut-out on the primary tank at the overflow pipe.
 const gap=secondary?0:Math.asin(.095/r)
 const neck=mesh(new T.CylinderGeometry(r,r,.176,96,1,true,Math.PI/2+gap,tau-2*gap),glass,[x,full+.088,0],tank)
 neck.renderOrder=3
 sleeve('y',r-.008,r+.046,.058,steel,[x,full+.205,0],tank)
 if(secondary)ring('y',r+.018,.018,navy,[x,full+.158,0],tank,96)
 else{
  const trim=new T.TorusGeometry(r+.018,.018,8,96,tau-2*gap)
  trim.rotateZ(gap)
  mesh(trim,navy,[x,full+.158,0],tank).rotation.x=Math.PI/2
 }
 const gauge=control(named(group(),name+'刻度'),slot)
 const size=secondary?10:5,n=capacity/size
 const start=secondary?.229:.162,face=r+.011
 for(let i=0;i<=n;i++){
  const y=zero+i*height/n,major=i%2===0||i===n
  const width=major?.26:.146
  const material=i===n?amber:navy
  named(box([width,i===n?.034:.022,.016],material,[x+start-width/2,y,face+.008],gauge),name+'刻度'+i)
  if(major)text(String(i*size),.303,.169,[x+start+.181,y,face+.03],gauge,'#102d45')
 }
 // Leave the strip and curved saddle separately addressable by face rays.
 pack(tank);pack(gauge)
 // A clear bridge carries the ticks to the number strip. Keep its front
 // face just behind the tick faces so it does not mask the meniscus.
 box([.279,height+.065,.009],glass,[x+start-.1205,zero+height/2,face-.0045],gauge)
 const supportX=x+start+.181
 const strip=box([.324,height+.193,.034],paint.ivory,[supportX,zero+height/2,face+.009],gauge)
 box([.132,.0235,.034],navy,[supportX,deck+.01175,face+.009],gauge)
 const saddle=gaugeSaddle(neck,supportX-x,strip.position.z-strip.geometry.parameters.depth/2)
 named(p.shape(saddle,.043,steel,[x,full+.066,0],gauge,0),name+'尺架').rotation.x=Math.PI/2
 // An actual horizontal meniscus locates the level. The open-sided liquid
 // cylinder meets it at the rim, without a second coplanar top surface.
 const volume=control(named(mesh(new T.CylinderGeometry(r-.006,r-.006,1,96,1,true),water,[x,zero,0]),name+'水柱'),slot)
 volume.renderOrder=1
 const surface=control(named(group([x,zero,0]),name+'水面'),slot)
 const disc=mesh(new T.CircleGeometry(r-.006,96),ripple,[0,0,0],surface)
 disc.rotation.x=-Math.PI/2
 disc.renderOrder=2
 ring('y',r-.023,.012,paint.edge,[0,0,0],surface).renderOrder=2
 return {r,set(litres){
  const h=height*litres/capacity
  surface.userData.litres=litres
  surface.position.y=zero+h
  volume.scale.y=h
  volume.position.y=zero+h/2
  surface.visible=volume.visible=litres>0
  return zero+h
 }}
}

function makePipe(k,p,paint,x0,y,x1,end,overflow=false){
 const {group,mesh,sleeve,cyl,steel,marine}=p
 const xMid=x1-.135,z=0,slot=overflow?3:2
 const pipe=control(named(group(),overflow?'溢流管':'进水弯管'),slot)
 const flow=named(group(),overflow?'溢流水流':'入桶水流')
 function route(h){
  const path=new T.CurvePath()
  const a=new T.Vector3(x0,h,z),b=new T.Vector3(xMid,h,z)
  const c=new T.Vector3(x1,h,z),d=new T.Vector3(x1,y-.135,z)
  const e=new T.Vector3(x1,end,z)
  path.add(new T.LineCurve3(a,b));path.add(new T.QuadraticBezierCurve3(b,c,d));path.add(new T.LineCurve3(d,e))
  return path
 }
 const path=route(y)
 const casing=mesh(new T.TubeGeometry(path,64,.083,16,false),paint.tube,[0,0,0],pipe)
 casing.renderOrder=4
 const socket=x0+(overflow?.145:.078)
 sleeve('x',.083,.104,.083,marine,[socket,y,0],pipe)
 sleeve('x',.083,.09,.025,steel,[socket+.054,y,0],pipe)
 sleeve('y',.083,.104,.029,steel,[x1,end+.0145,0],pipe)
 sleeve('y',.071,.09,.019,marine,[x1,end-.0095,0],pipe)
 p.pack(pipe)
 const jet=named(cyl('y',.039,1,paint.stream,[x1,end,0],flow,.046,16),overflow?'回收水柱':'入桶水柱')
 // Run the stream along the bottom of the spillway. Its lowest point
 // meets the full mark instead of levitating above the tank surface.
 const wet=overflow?route(y-(.083-.046)):path
 const thread=mesh(new T.TubeGeometry(wet,64,.046,16,false),paint.stream,[0,0,0],flow)
 thread.renderOrder=2
 const count=overflow?5:3,beads=new T.InstancedMesh(new T.SphereGeometry(1,32,22),paint.drop,count+1)
 beads.frustumCulled=false
 beads.instanceMatrix.setUsage(T.DynamicDrawUsage)
 flow.add(beads)
 const bead=new T.Matrix4().makeScale(.026,.026,.026),point=new T.Vector3()
 const fall=new T.Matrix4().makeScale(.041,.041,.041)
 return (time,level,active)=>{
  flow.visible=active
  jet.scale.y=end-level
  jet.position.y=(end+level)/2
  beads.setMatrixAt(count,fall.setPosition(x1,end-.048-(end-level-.096)*((time*3.47)%1),0))
  for(let i=0;i<count;i++){
   wet.getPoint((time*1.23+i/count)%1,point)
   point.z=.038
   beads.setMatrixAt(i,bead.setPosition(point))
  }
  beads.instanceMatrix.needsUpdate=true
  beads.boundingSphere=null
 }
}

function digital(p,paint,parent,x,litres,secondary){
 const {group,box,soft,cyl,text}=p
 const name=secondary?'回收桶':'主桶'
 const screen=control(named(group([x,0,.219],parent),name+'表头'),3)
 soft([2.126,1.123,.064],paint.ink,[0,0,.032],screen,.031)
 const digits=named(group([-.056,-.139,.064],screen),name+'读数')
 const glow=secondary?paint.amber:paint.teal
 text(name+'  '+litres+' 升',1.85,.279,[0,.331,.069],screen,secondary?'#ffe298':'#a2f7ff')
 text('L',.211,.265,[.838,-.265,.073],screen)
 cyl('z',.039,.016,glow,[0,-.226,.01],digits)
 const masks=[63,6,91,79,102,109,125,7,127,111]
 const bars=[-.634,-.244,.244,.634].map(x=>
  [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].map(([u,v])=>{
   const bar=box([1,1,1],glow,[x+u*.128,v*.253,.007],digits)
   bar.scale.fromArray(u?[.04,.198,.012]:[.201,.04,.012])
   bar.updateMatrix()
   bar.layers.set(1);bar.userData.batchSource=true
   return bar
  }))
 const lit=new T.InstancedMesh(bars[0][0].geometry,glow,28)
 lit.frustumCulled=false;lit.userData.helper=true;lit.raycast=()=>{}
 lit.instanceMatrix.setUsage(T.DynamicDrawUsage)
 digits.add(lit)
 return amount=>{
  const str=amount.toFixed(2).replace('.','').padStart(4,' ')
  if(str===digits.userData.value)return
  digits.userData.value=str
  lit.count=0
  bars.forEach((digit,i)=>{
   const mask=masks[str[i]]||0
   digit.forEach((bar,j)=>{
    bar.visible=!!(mask&(1<<j))
    if(bar.visible)lit.setMatrixAt(lit.count++,bar.matrix)
   })
  })
  lit.instanceMatrix.needsUpdate=true
 }
}
function makeReadout(p,paint,capacity){
 const {group,soft,bolt,cyl,steel,marine,pack}=p
 const mid=(mainX+receiverX)/2
 const panel=named(group([mid,1.776,-.727]),'水量双表')
 soft([4.737,1.366,.37],paint.navy,[0,0,0],panel,.089)
 soft([4.65,1.277,.034],marine,[0,0,.202],panel,.017)
 for(const sign of [-1,1]){
  const x=sign*2.246
  for(const h of [-.54,.54])bolt([x,h,.219],panel,.047)
 }
 const mount=named(group(),'表头支架')
 for(const [x,z] of [[.135,-1.126],[3.439,-1.233]]){
  const h=1.51
  cyl('y',.07,h-deck,steel,[x,(deck+h)/2,z],mount)
  cyl('y',.114,.128,marine,[x,deck+.064,z],mount)
  cyl('z',.096,-.91-z,steel,[x,h,(z-.91)/2],mount)
 }
 pack(panel);pack(mount)
 return [digital(p,paint,panel,mainX-mid,capacity,false),digital(p,paint,panel,receiverX-mid,100,true)]
}

function create(values){
 const k=makeKit(),{root,mat,basic}=k,p=workshop(k)
 // Snapshot only the fixed members now. The animated digits join the
 // display later and must keep their own instance buffers.
 const fixed=[]
 p.pack=(group,...separate)=>fixed.push(...group.children.filter(o=>!separate.includes(o)))
 const paint={
  navy:mat('#143657',1,.3,.24),ink:basic('#0b243e'),teal:basic('#57f8e0'),amber:basic('#ffc552'),
  drop:basic('#a6faff'),ripple:mat('#39dfff',.91,.15,.15),ivory:mat('#faffea',1,.14,.31),
  glass:mat('#97dcee',.16,.16,.12),tube:mat('#87d4e7',.32,.26,.18),
  water:mat('#008cd6',.72,.11,.15),edge:basic('#5cfff5'),stream:mat('#28bcff',.85,.18,.13)
 }
 const data=measure(values),{capacity,duration}=data
 const stops=makeBench(p,paint,values)
 const rain=makeRoof(k,p,paint,data)
 const main=makeTank(k,p,paint,capacity),receiver=makeTank(k,p,paint,100,true)
 const enter=makePipe(k,p,paint,-.441,.878,mainX,.684)
 const spill=makePipe(k,p,paint,mainX+main.r-.039,zero+mainH+.083,receiverX,.304,true)
 const [mainDisplay,recoveryDisplay]=makeReadout(p,paint,capacity)
 batchFixed(root,fixed,'集水台固定件')
 function update(t){
  const progress=duration?T.MathUtils.clamp(t/duration,0,1):0
  const {main:amount,recovery}=volumes(data,progress)
  const active=duration>0&&progress<1
  const mainLevel=main.set(amount),recoveredLevel=receiver.set(recovery)
  mainDisplay(amount);recoveryDisplay(recovery)
  const elapsed=progress*duration
  rain(elapsed,active)
  enter(elapsed,mainLevel,active)
  spill(elapsed,recoveredLevel,active&&recovery>0)
 }
 update(0)
 return {root,update,duration,stops}
}
