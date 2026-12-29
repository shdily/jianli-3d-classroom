import * as T from 'three'
import {makeKit} from '../primitives.js'
import {batchFixed,named,workshop} from '../instrument-parts.js'

const areas=[0,100,200,300,400],gaps=[1,2,3,4],supplies=[0,3,6,9,12],media=[1,2,3,4]
const slots=[
 {name:'正对面积',options:areas.map(s=>s?s+' cm²':'未装极板')},
 {name:'板间距',options:gaps.map(d=>d+' mm')},
 {name:'充电电压',options:supplies.map(u=>u+' V')},
 {name:'相对介电常数',options:media.map(e=>e===1?'1（真空）':String(e))},
 {name:'电源',options:['保持连接','充后断开']}
]
const quantities=[['电容','pF'],['带电量','pC'],['板间电压','V'],['电场强度','kV/m']]
const round=x=>Math.round(x*1000)/1000
const numbers=m=>[m.capacitance,m.charge,m.voltage,m.field]
const fraction=x=>T.MathUtils.clamp(x,0,1)
// With area in cm² and gap in mm, ε₀ S / d in pF is 0.885 S / d.
// Always charge the same reference capacitor before changing any geometry.
const initialC=.885*200/2
export function measure([s,d,u,k,disconnect],t=6){
 if(!s)return {area:0,duration:0}
 const p=fraction((t-2)/4),area=200+(areas[s]-200)*p,gap=2+(gaps[d]-2)*p
 const epsilon=1+(media[k]-1)*p,capacitance=.885*epsilon*area/gap
 const isolated=!!disconnect&&t>1,supply=supplies[u]*fraction(t)
 const charge=(isolated?initialC:capacitance)*supply
 const voltage=isolated?charge/capacitance:supply
 return {area,gap,epsilon,capacitance,charge,voltage,field:voltage/gap,isolated,duration:6}
}
function solve(values){
 const data=measure(values)
 const {area,capacitance,charge,isolated}=data,final=numbers(data)
 const readings=quantities.map(([name,unit],i)=>[name,area?round(final[i])+' '+unit:'—'])
 if(!area)return {headline:'待装配',detail:'请选择正对面积，装上两块极板。',readings}
 const u=supplies[values[2]],ratio=capacitance/initialC
 const comparison=ratio===1?'终态电容与初态相同。':'终态电容为初态的 '+round(ratio)+' 倍。'
 const headline=isolated?'断开电源，带电量保持 '+round(charge)+' pC':'保持连接，板间电压保持 '+u+' V'
 const detail='调节前，电容为 88.5 pF，充电结束时每块板的带电量为 '+round(initialC*u)+' pC。'+comparison+
  (!u?'充电电压为零，两板均不带电，但仍有电容。':isolated?'断开后没有电荷交换，板间电压与电容成反比。':
   ratio===1?'两板的带电量也回到充电结束时的数值。':'电源维持电压，两板的带电量随电容同比例变化。')
 return {headline,detail,readings}
}
export const lab={
 title:'平行板电容器',clockScale:1,
 intro:'拖动下方滑块设定板间距，点击左侧双刀开关选择充电后是否断电。黄箭头从正板指向负板，场强越大，箭头越粗。右屏显示即时值，下方读数为终值。',
 rule:'平行板电容 C = ε₀ εᵣ S / d。两板带等量异号的自由电荷，单板带电量 Q = CU，板间场强 E = U / d。保持连接时，电源维持电压 U。充电后断开时，Q 保持不变，U = Q / C。',
 limit:'初始正对面积 200 cm²，板间距 2 mm，εᵣ = 1。第 1 秒匀速升压，第 2 秒按设定保持连接或断开，随后 4 秒线性调节面积、板间距及介质的 εᵣ。介质均匀充满板间，取 ε₀ = 8.85 × 10⁻¹² F/m，忽略边缘效应和漏电。板间距放大显示，正负号只示意自由电荷分布，导线藏于背板。读数最多保留三位小数。',
 source:['OpenStax《大学物理》第 2 卷 8.4 节，含电介质的电容器','https://openstax.org/books/university-physics-volume-2/pages/8-4-capacitor-with-a-dielectric'],
 slots,presets:[
  {name:'恒压拉开',values:[2,3,2,0,0]},
  {name:'断电拉开',values:[2,3,2,0,1]},
  {name:'断电填介质',values:[2,1,2,1,1]},
  {name:'恒压增面积',values:[4,1,2,0,0]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const cx=-.2,cy=.386,back=-1.01,wall=2.13
const left=-3.2,right=3,panel=.36
function control(o,name,slot,value){
 named(o,name)
 o.userData.slot=slot
 if(value!==undefined)o.userData.value=value
 return o
}
function frame(parts){
 const {group,box,soft,cyl,mat,marine,ink,steel,rubber}=parts
 const body=group(),navy=mat('#143756')
 named(soft([8.56,4.926,.196],navy,[0,0,back-.098],body,.09),'底座')
 named(soft([4.21,3.764,.022],ink,[cx,.374,back+.011],body,.011),'观察窗')
 for(let i=-1;i<=1;i+=2){
  for(const y of [-2.33,2.33]){
   cyl('z',.067,.023,steel,[4.13*i,y,back+.0115],body)
   cyl('z',.035,.008,rubber,[4.13*i,y,back+.027],body,.035,6)
  }
  soft([1.126,.137,1.737],rubber,[i*3.13,-2.5315,-.38],body,.053)
  const x=i<0?left:right,w=i<0?1.74:2.14
  named(soft([w,4.52,.28-back],navy,[x,0,(.28+back)/2],body,.072),i<0?'电源箱':'测量箱')
  // Backing plates spread the bearing load into the two side enclosures.
  const mount=cx+i*(wall+.204)
  box([.326,.912,.018],marine,[mount,cy,back-.205],body)
  for(const s of [-1,1]){
   cyl('z',.065,.013,steel,[mount,cy+s*.336,back-.2205],body,.065,18)
   cyl('z',.032,.005,rubber,[mount,cy+s*.336,back-.2295],body,.032,6)
  }
  soft([w-.066,4.448,.047],marine,[x,0,.3035],body,.023)
  soft([w-.14,4.37,.033],ink,[x,0,.3435],body,.016)
  box([w-.291,.019,.008],marine,[x,i<0?-1.261:-1.288,panel+.004],body)
 }
 return body
}

function controls(parts,values,fixed){
 const {group,soft,box,cyl,text,shape,basic,steel,marine,ink,brass,gold,chrome,red,blue,pack}=parts
 const yellow=basic('#ffd35b'),ice=basic('#e4ffff'),aqua=basic('#61ffda')
 // The set point is independent of the moving plates. Dragging during
 // playback must use the same limits as dragging at the final position.
 const drive=control(group([cx,-1.907,0]),slots[1].name,1)
 soft([3.965,.718,.347-back],marine,[0,0,(.347+back)/2],drive,.06)
 soft([3.886,.642,.034],ink,[0,0,.364],drive,.017)
 box([3.355,.071,.061],steel,[0,-.125,.4115],drive)
 for(const s of [-1,1]){
  box([.064,.146,.094],marine,[s*1.7095,-.125,.428],drive)
  cyl('z',.021,.011,chrome,[s*1.7095,-.125,.4805],drive,.021,6)
 }
 const stops=gaps.map((d,i)=>{
  const x=.935*(i-1.5),key=control(group([x,.151,.381],drive),'间距档'+d,1,i)
  soft([.815,.257,.022],i===values[1]?marine:ink,[0,0,.011],key,.011)
  text(d+' mm',.69,.234,[0,0,.027],key,i===values[1]?'#ffe188':'#cbedfa')
  return new T.Vector3(x+cx,drive.position.y-.125,.538)
 })
 const slider=control(group(stops[values[1]]),'板间距滑块',1)
 slider.userData.slide=true
 for(const s of [-1,1])box([.298,.048,.055],marine,[0,s*.063,-.1235],slider)
 named(soft([.427,.279,.192],yellow,[0,0,0],slider,.044),'握把')
 for(const x of [-.09,0,.09])box([.032,.145,.015],ink,[x,0,.1035],slider)
 pack(slider);fixed.push(drive)
 for(const index of [0,3]){
  const area=index===0
  const bank=control(group([area?right:left,-1.909,panel]),slots[index].name,index)
  fixed.push(bank)
  box([area?1.91:1.496,.406,.004],ink,[0,0,.002],bank)
  text(area?'面积 / cm²':'介质 εᵣ',area?1.633:1.39,.235,[0,.412,.004],bank)
  for(let j=0;j<4;j++){
   const value=area?j+1:j,chosen=value===values[index]
   const button=control(group([(j-1.5)*(area?.468:.368),0,.004],bank),slots[index].name+value,index,value)
   soft([area?.416:.315,.376,.097],chosen?aqua:marine,[0,0,.0485],button,.046)
   text(area?String(areas[value]):String(media[value]),area?.363:.24,.236,[0,0,.102],button,chosen?'#0d3442':'#ecfcff')
  }
 }
 const dial=control(group([left,1.13,panel]),slots[2].name,2)
 text('充电 '+supplies[values[2]]+' V',1.468,.235,[0,.87,.006],dial)
 cyl('z',.422,.052,steel,[0,0,.026],dial)
 cyl('z',.384,.225,marine,[0,0,.1645],dial)
 cyl('z',.307,.043,ink,[0,0,.2985],dial)
 const angle=i=>(i-2)*1.073
 for(const [i,u] of supplies.entries()){
  const a=angle(i),key=control(group([.604*Math.sin(a),.604*Math.cos(a),0],dial),'电压档'+u,2,i)
  cyl('z',.142,.035,values[2]===i?yellow:marine,[0,0,.0175],key)
  text(String(u),.237,.218,[0,0,.04],key,values[2]===i?'#142c48':'#deffff')
 }
 const marker=named(group([0,0,.32],dial),'调压指针')
 marker.rotation.z=-angle(values[2])
 shape(new T.Shape([new T.Vector2(-.058,.043),new T.Vector2(.058,.043),new T.Vector2(0,.291)]),.012,yellow,[0,0,.006],marker,0)
 fixed.push(dial)
 const power=control(group([left,0,panel]),slots[4].name,4,1-values[4])
 const knives=[]
 for(const positive of [true,false]){
  const y=positive?.09:-.609,tone=positive?red:blue
  const side=positive?'正极':'负极'
  cyl('z',.157,.052,tone,[-.508,y+.059,.026],power)
  cyl('z',.104,.046,brass,[-.508,y+.059,.075],power)
  // The blade sits *on* the contact at zero angle. At any positive
  // angle the entire bottom edge over the contact is clear of the stud.
  named(box([.187,.154,.161],brass,[.498,y-.077,.0805],power),side+'触点')
  box([.174,.058,.026],tone,[.498,y-.1,.174],power)
  const blade=control(group([-.508,y+.059,.098],power),side+'闸刀',4,1-values[4])
  named(soft([1.21,.118,.063],gold,[.515,0,.0315],blade,.021),side+'刀片')
  cyl('z',.089,.056,chrome,[0,0,.091],blade)
  cyl('z',.039,.011,ink,[0,0,.1245],blade,.039,6)
  soft([.271,.189,.153],tone,[.749,0,.1395],blade,.049)
  for(const x of [-.054,.054])box([.021,.096,.013],ice,[.749+x,0,.2225],blade)
  pack(blade)
  knives.push(blade)
 }
 const states=['接通','断开','待装板'].map((s,i)=>{
  const label=named(group([0,-1.019,0],power),'状态'+s)
  cyl('z',.054,.036,[aqua,yellow,steel][i],[-.46,0,.018],label)
  text(s,.839,.261,[.085,0,.006],label)
  return label
 })
 // Only the fixed terminals share the enclosure batch. Both blades and
 // the three mutually exclusive indicators must stay independent.
 fixed.push(...power.children.filter(o=>o.isMesh))
 return {stops,animateSwitch(t,m){
  const turn=m.area&&values[4]?fraction(t-1):0
  for(const blade of knives)blade.rotation.z=.373*turn
  const index=!m.area?2:m.isolated?1:0
  states.forEach((node,i)=>node.visible=i===index)
 }}
}

function monitor(parts){
 const {group,box,cyl,shape,basic,text,face,pack,chrome,marine}=parts
 const screen=named(group([right,0,panel]),'实时仪表')
 const ice=basic('#a5efe9'),amber=basic('#ffd251')
 text('场强 / (kV/m)',1.58,.246,[0,2.012,.006],screen)
 const arc=1.08,pivot=.839
 for(let i=0;i<=24;i++){
  const angle=arc*(i/12-1),h=i%2?.069:i%6?.126:.177,r=.983-h/2
  const tick=box([i%2?.012:.028,h,.012],i%6?ice:amber,[r*Math.sin(angle),pivot+r*Math.cos(angle),.006],screen)
  tick.rotation.z=-angle
 }
 for(let j=0;j<2;j++)text(j?'12':'0',.257,.206,[j?.825:-.825,1.031,.006],screen)
 const needle=named(group([0,pivot,.037],screen),'场强指针')
 // The fixed spindle carries the cap even when the needle is absent.
 // Leave .001 of running clearance at the bore and on either face.
 const tip=new T.Shape()
 tip.moveTo(0,.868)
 tip.lineTo(.05,0)
 tip.absarc(0,0,.05,0,-Math.PI,true)
 tip.closePath()
 const eye=new T.Path()
 eye.absarc(0,0,.025,0,2*Math.PI,false)
 tip.holes.push(eye)
 shape(tip,.02,amber,[0,0,0],needle,0)
 cyl('z',.079,.026,chrome,[0,pivot,.013],screen)
 cyl('z',.024,.022,chrome,[0,pivot,.037],screen)
 cyl('z',.092,.044,marine,[0,pivot,.07],screen)
 cyl('z',.048,.015,chrome,[0,pivot,.0995],screen)
 for(let i=0;i<=4;i++)box([1.806,.014,.012],marine,[0,.603-i*.443,.006],screen)
 const display=face(1.83,1.772,()=>{},[0,-.283,.017],screen,0,0,0,224)
 if(display)display.name='数显屏'
 pack(screen)
 let previous
 return m=>{
  needle.visible=!!m.area
  needle.rotation.z=m.area?arc*(1-m.field/6):0
  if(!display)return
  const readouts=numbers(m).map(v=>m.area?round(v):'—')
  if(previous&&readouts.every((n,i)=>n===previous[i]))return
  previous=readouts
  const tex=display.material.map,{width:w,height:h}=tex.image,c=tex.image.getContext('2d')
  c.clearRect(0,0,w,h)
  c.textBaseline='middle'
  for(const [row,i] of [3,2,1,0].entries()){
   const y=h*(row+.52)/4
   c.font='bold 48px Arial, sans-serif'
   c.textAlign='left'
   c.fillStyle=['#9fefff','#ffa488','#81f7e2','#ffdb78'][i]
   c.fillText('CQUE'[i],w*.017,y)
   c.font='bold 59px Arial, sans-serif'
   c.textAlign='right'
   c.fillStyle='#f1fcff'
   c.fillText(String(readouts[i]),w*.693,y,w*.556)
   c.font='bold 44px Arial, sans-serif'
   c.fillStyle='#c5e3f2'
   c.fillText(quantities[i][1],w*.987,y,w*.272)
  }
  tex.needsUpdate=true
 }
}

const mm=.738,thickness=.304,front=.78,axis=.066
// Red and blue symbols are decals on the actual inner surfaces, plus
// a front row along each edge so the polarity is clear in section view.
function symbols(parent,side){
 const plus=[[-5,-1],[-1,-1],[-1,-5],[1,-5],[1,-1],[5,-1],[5,1],[1,1],[1,5],[-1,5],[-1,1],[-5,1]]
 const coords=side<0?plus:[[-5,-1],[5,-1],[5,1],[-5,1]]
 const sign=new T.Shape(coords.map(([x,y])=>new T.Vector2(x/10,y/10)))
 const paper=new T.MeshBasicMaterial({color:'#f8feff',polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const marks=named(new T.InstancedMesh(new T.ShapeGeometry(sign),paper,28),side<0?'正电荷':'负电荷')
 marks.raycast=()=>{}
 parent.add(marks)
 const node=new T.Object3D()
 return (h,depth,density)=>{
  marks.visible=density>0
  if(!marks.visible)return
  const size=.121+.096*Math.log1p(density)/Math.log1p(42.48)
  node.scale.setScalar(size)
  for(let j=0;j<7;j++){
   const y=h*(j-3)/7
   node.position.set(side*thickness/2,y,front+.027)
   node.rotation.y=0
   node.updateMatrix()
   marks.setMatrixAt(j,node.matrix)
   node.rotation.y=-side*Math.PI/2
   for(let i=0;i<3;i++){
    node.position.set(0,y,front-depth*(i+.5)/3)
    node.updateMatrix()
    marks.setMatrixAt(7+3*j+i,node.matrix)
   }
  }
  marks.instanceMatrix.needsUpdate=true
  marks.computeBoundingSphere()
 }
}

function capacitor(parts){
 const {group,box,mesh,cyl,basic,mat,marine,chrome,steel,red,blue}=parts
 const middle=group([cx,cy,0])
 const tube=new T.LatheGeometry([[.079,0],[.094,0],[.101,.08],[.101,.86],[.108,.86],[.108,1],[.079,1],[.079,0]]
  .map(p=>new T.Vector2(...p)),32)
 const guide=new T.LatheGeometry([[.08,0],[.122,0],[.122,.026],[.111,.04],[.08,.04],[.08,0]]
  .map(p=>new T.Vector2(...p)),32)
 const plates=[-1,1].map(side=>{
  const name=side<0?'左':'右',cap=side<0?red:blue
  const carrier=control(group([0,0,0],middle),name+'极板架',0)
  const charged=new T.Color(side<0?'#ff593e':'#258dff'),neutral=new T.Color('#b8cddd')
  const paint=mat('#b8cddd',1,.32,.29)
  const plate=named(box([thickness,1,1],paint,[side*thickness/2,0,0],carrier),name+'极板')
  const rim=box([.269,1,.018],steel,[side*thickness/2,0,front+.009],carrier)
  const stripe=box([.243,1,.009],paint,[side*thickness/2,0,front+.0225],carrier)
  const stamp=symbols(carrier,side)
  named(cyl('x',.127,.089,cap,[side*(thickness+.0445),0,axis],carrier,.127,32),name+'板接头')
  // Folded stiffeners bear on the outside of the plate. Their length and
  // separation track both dimensions of the changing overlap.
  const ribs=[-1,1].map(s=>box([.033,.078,1],steel,[side*(thickness+.0165),s,0],carrier))
  const arm=control(cyl('x',.078,1,chrome,[0,0,axis],middle),name+'伸缩杆',1)
  named(cyl('x',.138,.141,marine,[side*(wall-.0705),0,axis],middle,.138,32),name+'轴座')
  // Concentric sleeves leave a clear sliding section even at maximum gap.
  const barrel=mesh(tube,steel,[0,-side*.5,0],arm)
  barrel.rotation.z=side<0?Math.PI:0
  barrel.scale.y=.58
  mesh(guide,cap,[side*(wall-.141),0,axis],middle).rotation.z=side*Math.PI/2
  return (width,h,depth,density)=>{
   carrier.position.x=side*width/2
   const inner=width/2+thickness+.089,outer=wall-.141
   arm.scale.y=outer-inner
   arm.position.x=side*(inner+outer)/2
   plate.position.z=front-depth/2
   plate.scale.set(1,h,depth)
   rim.scale.y=h-.006
   stripe.scale.y=h-.022
   for(const [i,rib] of ribs.entries()){
    rib.position.y=(2*i-1)*(h/2-.067)
    rib.position.z=front-depth/2
    rib.scale.z=depth-.068
   }
   paint.color.copy(neutral).lerp(charged,Math.min(1,Math.cbrt(density)*.76))
   stamp(h,depth,density)
  }
 })
 // Omit the two x faces: the dielectric fills the gap right up to the
 // conductors, without coincident transparent and metallic faces.
 const skin=new T.BoxGeometry(1,1,1)
 skin.setDrawRange(12,24)
 const dielectric=control(mesh(skin,basic('#12ddcf',.23),[0,0,0],middle),'电介质',3)
 const field=control(group([0,0,front-.136],middle),'电场',3),amber=basic('#ffda5e')
 // Keep the individual arrows as named picking targets. Render all seven
 // shafts and all seven tips with the same two dynamic instance buffers.
 const bank=(geo,name)=>{
  const row=named(new T.InstancedMesh(geo,amber,7),name)
  row.instanceMatrix.setUsage(T.DynamicDrawUsage)
  field.add(row)
  return row
 }
 const shafts=bank(new T.CylinderGeometry(1,1,1,16),'场线列')
 const heads=bank(new T.CylinderGeometry(0,1,1,24),'箭头列')
 const lines=Array.from({length:7},(_,j)=>{
  const stem=named(mesh(shafts.geometry,amber,[0,0,0],field),'场线'+j)
  const cone=named(mesh(heads.geometry,amber,[0,0,0],field),'箭头'+j)
  for(const o of [stem,cone]){
   o.rotation.z=-Math.PI/2
   o.layers.set(1)
   o.userData.batchSource=true
  }
  return (width,h,r)=>{
   const y=h*(j-3)/7,len=.153+1.74*r,end=width/2-.066
   stem.scale.set(r,2*end-len,r)
   stem.position.set(-len/2,y,0)
   cone.scale.set(2.54*r,len,2.54*r)
   cone.position.set(end-len/2,y,0)
   stem.updateMatrix();cone.updateMatrix()
   shafts.setMatrixAt(j,stem.matrix)
   heads.setMatrixAt(j,cone.matrix)
  }
 })
 return m=>{
  const width=mm*m.gap,h=1.7*Math.sqrt(m.area/100),depth=h/2
  for(const move of plates)move(width,h,depth,m.charge/m.area)
  dielectric.visible=m.epsilon>1
  dielectric.scale.set(width,h,depth)
  dielectric.position.z=front-depth/2
  dielectric.material.opacity=.104+.075*(m.epsilon-1)
  field.visible=m.field>0
  const radius=.009+.033*Math.sqrt(m.field/12)
  for(const draw of lines)draw(width,h,radius)
  for(const row of [shafts,heads]){
   row.instanceMatrix.needsUpdate=true
   row.computeBoundingSphere()
  }
 }
}

function create(values){
 const k=makeKit(),parts=workshop(k),{root}=k
 const fixed=[frame(parts)]
 const {stops,animateSwitch}=controls(parts,values,fixed)
 batchFixed(root,fixed,'电容器固定件')
 const display=monitor(parts),move=values[0]&&capacitor(parts)
 function update(t){
  const m=measure(values,t)
  animateSwitch(t,m)
  display(m)
  if(move)move(m)
 }
 update(0)
 return {root,stops,duration:measure(values).duration,update}
}
