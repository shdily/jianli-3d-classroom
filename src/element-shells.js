import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {unit} from './workshop-units.js'
import {particles,nistASD,periodicity} from './element-data.js'
import {palette as C,tau,polar,batch,bars,pads,disks,printBatch,panel,type,pickers,fasteners} from './element-tools.js'

const colors=[C.gold,C.aqua,C.sky,C.lilac]
const layers=['K','L','M','N']
const options=particles.map(p=>p.notation+' · '+p.zh+(p.charge?'离子':'原子'))
const counts=p=>p.shells.filter(Boolean).join(' · ')
const face=.0315,seat=.06

// A closed, bevelled annulus has a true mounting surface on its back.
function annularStrip(inner,outer,h){
 const lip=Math.min(.007,h/2,(outer-inner)/4)
 const edge=[[inner,0],[outer,0],[outer,h-lip],[outer-lip,h],[inner+lip,h],[inner,h-lip],[inner,0]]
 return new T.LatheGeometry(edge.map(p=>new T.Vector2(...p)),96)
}
function annulus(k,parent,name,inner,outer,z,h,color){
 const strip=k.mesh(annularStrip(inner,outer,h),color,[0,0,z],parent)
 strip.rotation.x=Math.PI/2
 strip.name=name
}

// Both edges travel with the same counting plate. One coloured mesh keeps
// the gap between the two lips and the original bevels on all four sides.
function registerLips(r,tone){
 const edges=[annularStrip(r-.1,r-.075,.014),annularStrip(r+.075,r+.1,.014)]
 const geometry=mergeGeometries(edges)
 const tint=new T.Uint8BufferAttribute(new Uint8Array(geometry.attributes.position.count*3),3,true)
 let vertex=0
 for(const [i,edge] of edges.entries()){
  const c=new T.Color(i?C.steel:tone)
  for(let j=0;j<edge.attributes.position.count;j++)tint.setXYZ(vertex++,c.r,c.g,c.b)
  edge.dispose()
 }
 return geometry.setAttribute('color',tint)
}

const indexZ=.143,indexStep=.022,indexLength=14,trimZ=-.09,grooveFloor=.06

// The moving strips share two opposed shoes. Their outer feet run in the
// metal trim, while the thin inward ledges pass over the dial fasteners.
function indexHardware(){
 const track=[[2.178,0],[2.214,0],[2.214,.07],[2.211,.073],[2.209,.073],
  [2.209,grooveFloor],[2.183,grooveFloor],[2.183,.073],[2.181,.073],[2.178,.07],[2.178,0]]
 const trim=new T.LatheGeometry(track.map(p=>new T.Vector2(...p)),96)
 const floor=trimZ+grooveFloor-indexZ
 const profile=[[2.07,-.019],[2.187,-.019],[2.187,floor],[2.205,floor],[2.205,-.0135],[2.07,-.0135]]
 const start=-.014,end=indexStep*(indexLength-1)+.014
 const points=[...profile,profile[0]].map(p=>new T.Vector2(...p))
 const arc=new T.LatheGeometry(points,16,Math.PI/2+start,end-start).rotateX(Math.PI/2)
 // Close the radial end faces with opposite outward normals.
 function cap(angle,sign){
  const outline=new T.Shape(profile.map(([r,z])=>new T.Vector2(r,sign*z)))
  return new T.ShapeGeometry(outline).rotateX(sign*Math.PI/2).rotateZ(angle)
 }
 const pieces=[arc,cap(start,1),cap(end,-1)]
 const shoe=mergeGeometries(pieces)
 pieces.forEach(g=>g.dispose())
 return {trim,shoe}
}

function rearCharge(k,rear,p,index,accent){
 const g=unit(k.group([0,0,0],rear),'背面电荷核算窗','用质子数减去电子数，核对下方的净电荷数。结果为正表示阳离子，为负表示阴离子，为零表示电中性。')
 g.userData.assembly.readFromBack=true
 annulus(k,g,'rear boss',.806,.85,0,.035,accent)
 const cap=k.cyl(.794,.794,.018,k.basic(C.ink),[0,0,.009],g)
 cap.material.toneMapped=false
 cap.name='charge backing'
 cap.rotation.x=Math.PI/2
 panel(k,'charge balance',[0,0,.019],[1.25,.83],[600,400],ctx=>{
  ctx.fillStyle=C.ink;ctx.fillRect(0,0,600,400)
  type(ctx,(index?'乙':'甲')+'  '+p.notation,300,79,125,accent,740,'center',554)
  type(ctx,'质子数 − 电子数',300,205,63,C.ice)
  const q=p.charge>0?'+'+p.charge:p.charge<0?'−'+Math.abs(p.charge):'0'
  type(ctx,p.z+' − '+p.n+' = '+q,300,317,96,C.white,740,'center',570)
 },g)
}

function housing(k,parent,accent,hardware,p,index,stand){
 const plateMaterial=k.mat(C.steel,1,.68,.258),dark=k.mat(C.ink,1,.38,.31)
 const disk=(radius,depth,z,color,group=parent)=>{
  const o=k.mesh(new T.CylinderGeometry(radius,radius,depth,112),color,[0,0,z],group)
  o.rotation.x=Math.PI/2
  return o
 }
 const back=unit(k.group([0,0,0],parent),'背板与固定架','上下两对支架把总计窗和轨道图固定在同一块背板上。核对读数时，沿同一列从上往下读。')
 disk(2.22,.22,-.2,plateMaterial,back).name='case back'
 const rear=k.group([0,0,-.31],back)
 rear.rotation.y=Math.PI
 annulus(k,rear,'rear rim',1.922,1.974,0,.045,C.navy)
 rearCharge(k,rear,p,index,accent)
 const rearBolts=Array.from({length:8},(_,i)=>[...polar(1.81,tau*i/8,.064*.185),.064])
 bars(k,'rear radial fins',Array.from({length:24},(_,i)=>[polar(1.26,tau*i/24,.015),[.76,.055,.03],C.navy,i*tau/24]),rear)
 disk(2.176,.081,-.0495,dark)
 disk(2.017,.0405,.01125,k.mat('#14324b',1,.09,.53))
 annulus(k,parent,'outer rim',2.214,2.245,-.09,.073,C.navy)
 const trim=k.mesh(hardware.trim,C.metal,[0,0,trimZ],parent)
 trim.name='case trim'
 trim.rotation.x=Math.PI/2
 annulus(k,parent,'face rim',2.019,2.049,-.009,.041,C.marine)
 // Two recessed straps fasten the ledger and readout to the rear plate.
 const straps=[]
 for(const sign of [-1,1]){
  const x=sign*1.24
  for(const [y,depth] of [[2.573,.112],[-2.762,.024]]){
   const end=y+Math.sign(y)*.098,start=Math.sign(y)*1.672
   straps.push([[x,(start+end)/2,-.36],[.136,Math.abs(end-start),.1],C.steel])
   straps.push([[x,y,-.31+depth/2],[.134,.174,depth],C.metal])
   for(const q of [Math.sign(y)*1.75,y])rearBolts.push([x,q,.1+.045*.185,.045])
  }
 }
 fasteners(k,rearBolts,rear)
 bars(k,'display brackets',straps,back)
 const ribs=[],struts=[],markings=[],bolts=[]
 for(let i=0;i<144;i++){
  const a=i*tau/144
  if(Math.abs((i%18)-9)>1)markings.push([polar(2.106,a,.0035),[i%6?.044:.106,i%6?.016:.028,.025],i%6?C.metal:C.ice,a])
 }
 for(let j=0;j<8;j++){
  const a=(j+.5)*tau/8
  const b=j*tau/8
  struts.push([polar(1.15,b,(face+seat)/2),[1.698,.09,seat-face],C.navy,b])
  ribs.push([polar(2.114,a,.0385),[.124,.151,.095],C.steel,a])
  bolts.push([...polar(2.114,a,.086+.046*.185),.046])
 }
 bars(k,'minute ticks',markings,parent)
 bars(k,'spokes',struts,stand)
 pads(k,'retainers',ribs,parent)
 fasteners(k,bolts,parent)
 // Clear the tops of the eight fasteners, including their raised slots.
 const needle=unit(k.group([0,0,indexZ],parent),'扫光游标','游标沿外圈的槽移动，用来定位刻度。转动一圈后再数各层的灯，电子数和排布都保持不变。')
 needle.name='optical index'
 const lines=[],shoes=[]
 for(const sign of [0,Math.PI]){
  shoes.push([[0,0,0],1,C.steel,sign])
  for(let m=0;m<indexLength;m++){
   const u=sign+indexStep*m
   lines.push([polar(2.106,u,0),[.056,.039,.027],m<6?accent:C.metal,u])
  }
 }
 batch(k,'index shoes',hardware.shoe,shoes,needle)
 bars(k,'scanner',lines,needle,k.basic('#ffffff'))
 return needle
}

// Each annulus counts electrons at one principal quantum number. Evenly
// spaced lamps have no interpretation as orbital paths or spatial density.
function registers(k,p,spread,parent,pick,stand){
 const labels=[],washers=[],lamps=[],supports=[],guides=[]
 const trim=k.mat('#ffffff')
 trim.vertexColors=true
 const gap=.304*spread/100
 for(const [i,n] of p.shells.entries()){
  const r=.782+.357*i,z=.125+gap*(3-i),tone=colors[i]
  const dwell=k.group([0,0,z],parent)
  dwell.name='shell '+layers[i];dwell.userData={level:i+1,count:n}
  annulus(k,dwell,'counting plate',r-.107,r+.107,-.022,.022,k.mat(n?C.marine:C.navy,1,.43,.34))
  const lips=k.mesh(registerLips(r,n?tone:C.steel),trim,[0,0,0],dwell)
  lips.name='register lips'
  lips.rotation.x=Math.PI/2
  for(let j=0;j<4;j++){
   const a=(j+.5)*tau/4
   const [x,y]=polar(r,a)
   const span=z-.022-seat
   const cap=Math.min(.036,span/4)
   supports.push([[x,y,seat+span/2],[.037,.037,span-2*cap],C.steel])
   supports.push([[x,y,seat+cap/2],[.044,.044,cap],C.metal])
   supports.push([[x,y,z-.022-cap/2],[.058,.058,cap],C.metal])
  }
  for(let j=0;j<48;j++){
   const a=j*tau/48
   // Leave the seating circle unbroken underneath each lamp.
   const nearest=n?Math.round(n*(a-Math.PI/2)/tau-.5):0
   if(n&&2*r*Math.abs(Math.sin((a-Math.PI/2-tau*(nearest+.5)/n)/2))<.105)continue
   if(Math.sin(a)>0&&Math.abs(r*Math.cos(a))<.28)continue
   guides.push([polar(r,a,z+.004),[.076,.014,.008],n?C.metal:C.steel,a])
  }
  for(let j=0;j<n;j++){
   const a=Math.PI/2+tau*(j+.5)/n
   washers.push([polar(r,a,z+.012),[.065,.065,.024],C.steel])
   washers.push([polar(r,a,z+.041),[.138,.138,.034],C.ink])
   washers.push([polar(r,a,z+.069),[.123,.123,.022],C.ice])
   lamps.push([polar(r,a,z+.08),[.109,.109,.144],tone])
  }
  labels.push({p:[0,r,z+.085],size:[.49,.237],n,i,level:layers[i]})
 }
 bars(k,'register etching',guides,parent)
 disks(k,'standoffs',supports,stand)
 const lights=unit(k.group([0,0,0],parent),'电子灯与灯座','一盏灯记一个电子。各环灯数相加给出电子总数。灯的位置不表示电子轨迹。')
 disks(k,'electron sockets',washers,lights)
 const dome=new T.SphereGeometry(1,20,8,0,tau,0,Math.PI/2).rotateX(Math.PI/2)
 const bulbs=batch(k,'electron lamps',dome,lamps,lights,k.mat('#ffffff',1,.2,.19))
 bulbs.userData.electrons=p.n
 const badges=unit(k.group([0,0,0],parent),'分层读数窗','字母标明电子层，数字表示这一层的电子数。把四个数相加可核对顶部的电子总数，零表示该层没有电子。')
 // Bridge the gap between the two lips so each badge bears on its own ring.
 disks(k,'badge feet',labels.map(l=>[[0,l.p[1],l.p[2]-.078],[.058,.058,.014],C.steel]),badges)
 pads(k,'level badges',labels.map(l=>[[0,l.p[1],l.p[2]-.036],[.544,.257,.07],l.n?C.navy:C.ink]),badges)
 printBatch(k,'level counts',labels,4,180,92,(ctx,{level,n,i})=>{
  type(ctx,level+' '+n,90,51,70,n?colors[i]:C.metal,740)
 },badges)
 const coreZ=.226+4*gap
 const hub=unit(k.group([0,0,0],parent),'核电荷数窗','Z 是质子数。比较甲、乙时，即使电子数完全相同，Z 不同就属于不同元素。')
 const rise=coreZ-.091-face
 disks(k,'hub shaft',[[[0,0,face+rise/2],[.292,.292,rise],C.steel],
  [[0,0,coreZ],[.548,.548,.182],C.metal],[[0,0,coreZ+.123],[.524,.524,.064],C.ink]],hub)
 annulus(k,hub,'hub rim',.475,.508,coreZ+.155,.026,C.aqua)
 panel(k,'nuclear charge',[0,0,coreZ+.156],[.757,.563],[438,324],ctx=>{
  ctx.fillStyle=C.ink;ctx.fillRect(0,0,438,324)
  type(ctx,p.notation,219,98,167,C.white,800,'center',415)
  type(ctx,'Z = '+p.z,219,245,83,C.aqua,705)
 },hub)
 const control=pick('split registers',[0,0,coreZ+.153],[.819,.804,.11],2,spread>=50?0:100,parent)
 control.userData.symbol=p.notation
}

// Flat-backed relief gives both kinds of arrows a full mounting face.
function arrowRelief(){
 const triangle=new T.Shape([new T.Vector2(-1,-.5),new T.Vector2(1,-.5),new T.Vector2(0,.5)])
 return new T.ExtrudeGeometry(triangle,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
}

// Each arrow counts exactly one electron. The p orbitals fill singly with
// parallel spins before any second arrows are drawn.
function ledger(k,p,parent,index,pick){
 const tray=k.group([0,-2.762,-.035],parent)
 unit(tray,'轨道与自旋图','每格表示一个轨道，每支箭头表示一个电子。同一格最多有两支方向相反的箭头。同一能级的三个 p 轨道先各填一支同向箭头，再配对。')
 tray.name='orbital ledger'
 k.soft([4.679,.978,.248],C.navy,[0,0,-.127],tray,.103)
 k.soft([4.562,.848,.021],C.marine,[0,0,.0075],tray,.01)
 const sockets=[],boxes=[],shafts=[],tips=[],text=[]
 const width=.381,space=.117
 let x=-(10*width+5*space)/2,prior=0
 for(const {label,layer,slots,occupied} of p.orbitals){
  const span=width*slots.length
  text.push({p:[x+span/2,-.24,.019],size:[Math.min(.597,span+.08),.24],label,layer,occupied})
  for(const [j,count] of slots.entries()){
   const a=x+width*(j+.5)
   // Picking an orbital jumps to the neutral ground state that first
   // singly occupies it. Picking again shows the onset of pairing.
   const first=prior+j+1
   const target=p.charge===0&&p.z===first?first+slots.length:first
   const selector=pick('orbital transition',[a,.117,.092],[.369,.467,.159],index,target-1,tray)
   selector.userData={first,next:target,subshell:label,slot:j}
   sockets.push([[a,.117,.04],[.369,.464,.044],colors[layer-1]])
   boxes.push([[a,.117,.081],[.338,.431,.038],C.ink])
   for(let electron=0;electron<count;electron++){
    const sign=electron===0?1:-1
    const u=a-(count===2?.074*sign:0),tone=electron===0?C.white:C.gold
    shafts.push([[u,.119-.05775*sign,.116],[.033,.2225,.032],tone])
    tips.push([[u,.119+.111*sign,.116],[.066,.115,.032],tone,electron===0?0:Math.PI])
   }
  }
  x+=span+space;prior+=2*slots.length
 }
 pads(k,'orbital outlines',sockets,tray)
 pads(k,'orbital wells',boxes,tray)
 bars(k,'spin stems',shafts,tray,k.basic('#ffffff'))
 const arrows=batch(k,'spin heads',arrowRelief(),tips,tray,k.basic('#ffffff'))
 arrows.userData={z:p.z,charge:p.charge,unpaired:p.unpaired}
 printBatch(k,'configuration',text,6,160,96,(ctx,{label,occupied,layer})=>{
  type(ctx,label+'⁰¹²³⁴⁵⁶'[occupied],80,56,76,occupied?colors[layer-1]:C.metal,760,'center',label.endsWith('p')?106:153)
 },tray)
}

function readout(k,p,index,selected,parent,pick,tone){
 const display=k.group([0,2.573,-.038],parent)
 unit(display,'粒子选择与总计','从左到右读粒子符号、电子总数和各占用层的电子数。例如钠离子的 2 · 8 表示 K 层有 2 个电子，L 层有 8 个。')
 k.soft([4.56,.649,.194],C.navy,[0,0,-.063],display,.093)
 k.soft([3.497,.541,.033],C.ink,[0,0,.0505],display,.016)
 panel(k,'particle ledger',[0,0,.068],[3.38,.475],[1080,152],ctx=>{
  ctx.fillStyle=C.ink;ctx.fillRect(0,0,1080,152)
  type(ctx,(index?'乙':'甲')+'   '+p.notation,31,79,87,tone,720,'left',302)
  type(ctx,p.n+' e⁻',361,79,83,C.white,740,'left',225)
  type(ctx,counts(p),1032,79,73,C.ice,690,'right',406)
 },display)
 const keys=unit(k.group([0,0,0],display),'粒子切换键','左右箭头分别切换到上一个和下一个粒子。把钠原子换成钠离子，比较电子总数和核电荷数 Z。')
 const controls=[]
 for(const side of [-1,1]){
  const next=(selected+side+options.length)%options.length
  const q=[side*2.007,0,.064]
  controls.push([[q[0],0,.077],[.383,.449,.086],tone])
  pick('previous or next particle',q,[.406,.486,.135],index,next,keys)
 }
 pads(k,'particle selectors',controls,keys)
 batch(k,'switch arrows',arrowRelief(),controls.map(([pt],j)=>[[pt[0],0,.137],[.127,.158,.034],C.ink,j?-Math.PI/2:Math.PI/2]),keys)
}

function build(k,[a,b,spread]){
 const pick=pickers(k),motors=[],hardware=indexHardware()
 // Independent assemblies make the layer offsets visible from the side.
 for(const [index,selected] of [a,b].entries()){
  const p=particles[selected],tone=index?C.aqua:C.gold
  const g=k.group([index?2.487:-2.487,.174,0])
  g.name=index?'particle B':'particle A'
  g.userData={z:p.z,electrons:p.n,charge:p.charge}
  const frame=unit(k.group([0,0,0],g),'仪表底座与指示环','沿固定的外圈刻度对齐甲、乙两表。电子数要读各层的数字或数彩灯，外圈刻度只用于定位。')
  const stand=unit(k.group([0,0,0],g),'层板支架','斜向支条托住四层支柱。展开时各层前后错开，便于从侧面核对层号。层板间距不代表电子到原子核的距离。')
  const layers=unit(k.group([0,0,0],g),'分层计数板','从内到外的 K、L、M、N 圆环按主量子数分层。展开只改变间距，各层的电子数不变。')
  motors.push(housing(k,frame,tone,hardware,p,index,stand))
  registers(k,p,spread,layers,pick,stand)
  ledger(k,p,g,index,pick)
  readout(k,p,index,selected,g,pick,tone)
 }
 return {update(t){
  motors.forEach((ring,i)=>{ring.rotation.z=(i?1:-1)*(.217*t+.32)})
 }}
}

export const shells={
 id:'element-shells',name:'电子排布与离子账本',field:'元素化学',stage:'高中',
 question:'氖原子、钠离子和氟离子都有 10 个电子，为什么仍是三种元素？',
 params:[{label:'甲粒子',min:0,max:options.length-1,step:1,value:20,unit:'',options},
 {label:'乙粒子',min:0,max:options.length-1,step:1,value:21,unit:'',options},
 {label:'层板展开',min:0,max:100,step:5,value:20,unit:'%'}],
 views:[
  {name:'双表对照',yaw:.032,pitch:.115,focus:[0,0,.29],height:6.97,note:'用上方箭头切换粒子。读中心的核电荷数 Z，再数两表上亮起的电子。'},
  {name:'甲的层板',yaw:-.44,pitch:.354,focus:[-2.487,.321,.39],height:5.45,note:'点中央符号，把四层计数板拉开。K、L、M、N 从内到外分别表示主量子数 1、2、3、4。'},
  {name:'乙的层板',yaw:.42,pitch:.341,focus:[2.487,.321,.39],height:5.45,note:'让乙在 Na 与 Na⁺ 间切换。失去一个 3s 电子后，第三层的计数归零，Z 仍是 11。'},
  {name:'逐格读自旋',yaw:.011,pitch:.081,focus:[-2.486,-2.46,.09],height:3.232,note:'点一个轨道格，切到刚好单占该格的中性原子。再点一次，找到开始在同一格配对的原子。'}
 ],
 measure([a,b]){
  const left=particles[a],right=particles[b]
  return [{label:'电子数差（乙减甲）',value:right.n-left.n,unit:'',digits:0},
    {label:'甲电子数',value:left.n,unit:'个',digits:0},
    {label:'乙电子数',value:right.n,unit:'个',digits:0},
    {label:'质子数差（乙减甲）',value:right.z-left.z,unit:'',digits:0}]
 },
 presets:[{name:'氟离子与钠离子',values:[20,21,20]},{name:'氖和钠离子',values:[9,21,55]},
  {name:'氮和氧',values:[6,7,0]},{name:'钾和钙',values:[18,19,65]}],
 explain:'每盏彩灯计一个电子。把两表转到背面，用质子数减去电子数。氟离子的净电荷数为 9 − 10 = −1，钠离子的净电荷数为 11 − 10 = +1。它们与氖原子的电子排布相同，质子数却不同，因而属于不同元素。下方每格表示一个轨道，箭头朝向区分两种自旋投影。点轨道格可选取中性原子。同一轨道最多容纳两个自旋相反的电子。三个等能 p 轨道先以平行自旋分别单占，再开始配对。',
 formula:'q/e = Z − Nₑ。q 是粒子净电荷，e 是正的元电荷，Nₑ 是电子数。Na⁺ 的 Nₑ = 11 − 1 = 10。',
 limit:'只显示前 20 号元素的中性基态和所列八种离子的基态排布。圆环和灯是分层计数器，位置、大小及运动不代表电子轨迹、概率密度或原子半径。M 层在这些例子中最多出现 8 个电子，包含 3d 在内的完整 M 层最多可容纳 18 个电子。展开层板仅改变视图。',
 challenge:{question:'将甲设为 K，乙设为 Ca²⁺。哪边电子多？哪边质子多？',answer:'甲有 19 个电子，乙有 18 个电子，甲多一个。甲有 19 个质子，乙有 20 个质子，乙多一个。改变电子数不会改变元素身份。'},
 sources:[nistASD,['OpenStax · Chemistry 2e §6.4 原子电子排布、轨道图和洪特规则','https://openstax.org/books/chemistry-2e/pages/6-4-electronic-structure-of-atoms-electron-configurations'],periodicity],
 related:['shells','ions','isotopes'],build
}

