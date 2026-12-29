import {experiments as calorimetry} from './calorimeter.js'
import * as T from 'three'
import {hardware,palette as c,tau} from './bench-parts.js'
import {assemblies} from './instrument-assemblies.js'
import {workshop} from './instrument-parts.js'

const param=(label,min,max,step,value,unit)=>({label,min,max,step,value,unit})
const view=(name,yaw,pitch,focus,height,note)=>({name,yaw,pitch,focus,height,note})
const measure=(label,value,unit,digits=2)=>({label,value,unit,digits})
const preset=(name,...values)=>({name,values})
const R=8.314462618
export function gasPressure(v,t){return 10*R*t/v}
// The two skins have matching circular openings where the pressure
// fitting enters. No end disk crosses the piston rod.
function barrel(low,high,port,bore){
 const xyz=[],normals=[],index=[]
 const steps=64,rows=[low,...Array.from({length:13},(_,j)=>port-bore*Math.cos(Math.PI*j/12)),high]
 for(const [r,sign] of [[.774,1],[.743,-1]]){
  for(const [i,y] of rows.entries()){
   const gap=i>1&&i<rows.length-2?Math.asin(Math.sqrt(bore*bore-(y-port)**2)/r):0
   for(let j=0;j<=steps;j++){
    const a=j===steps?-gap:gap+(tau-2*gap)*j/steps,x=Math.cos(a),z=Math.sin(a)
    const p=xyz.length/3
    xyz.push(r*x,y,r*z);normals.push(sign*x,0,sign*z)
    if(i&&j){
     const q=p-steps-2
     if(sign>0)index.push(q,p-1,p,q,p,q+1)
     else index.push(q,p,p-1,q,q+1,p)
    }
   }
  }
 }
 // Follow the two existing cut edges to close the glass around the port.
 // Duplicate the seam vertices for inward normals on the machined bore.
 const sides=rows.length-3,stride=steps+1,start=xyz.length/3
 for(let i=0;i<2*sides;i++){
  const row=i<=sides?1+i:1+2*sides-i
  const edge=row*stride+(i<=sides?0:steps)
  for(const q of [edge,edge+rows.length*stride]){
   const x=xyz[3*q],y=xyz[3*q+1],z=xyz[3*q+2]
   xyz.push(x,y,z)
   normals.push(0,(port-y)/bore,-z/bore)
  }
  const a=start+i*2,b=start+((i+1)%(2*sides))*2
  index.push(a,a+1,b,b,a+1,b+1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geo.setIndex(index)
 return geo
}
const gas={
 id:'gas-piston',name:'可变容积气缸',field:'热力学',stage:'高中',
 question:'同样多的气体，体积减半后，压力表的读数一定翻倍吗？',
 params:[param('气体体积',80,220,5,160,'mL'),param('绝对温度',240,400,10,300,'K')],
 views:[
  view('气缸全景',.34,.24,[0,-.282,0],6.15,'青色区域是气体所占的空间。先保持温度不变，留意橙色活塞下沿和右侧表针。'),
  view('容积刻度',.02,.015,[-1.47,.08,.64],3.64,'平视橙色指示条的中心，它和活塞底面等高。相邻数字相差 20 mL，中间分成四小格，每格 5 mL。'),
  view('压力表',-.06,.035,[1.35,.86,.44],2.01,'沿红针读绝对压强。相邻数字相差 80 kPa，分为五小格，每格 16 kPa。用下方数显核对估读值。'),
  view('等温曲线',0,.015,[1.35,-.802,.926],1.77,'从橙点向下读体积，向左读压强。温度不变时，体积减半，压强翻倍。调高温度，同一体积对应的点会上移。')
 ],
 presets:[preset('初始状态',160,300),preset('等温压缩',80,300),preset('升温后压缩',80,360)],
 measure:([v,t])=>[measure('绝对压力',gasPressure(v,t),'kPa',2),measure('压力 × 体积',R*t*.01,'J',3),measure('温度',t,'K',0)],
 formula:'pV = nRT　·　n = 0.010 mol　·　R ≈ 8.31446 J/(mol·K)',
 explain:'这份气体的物质的量固定。保持温度不变时，分子的平均平动动能不变。体积减半，单位体积的分子数加倍，单位面积缸壁每秒受到的撞击次数也随之加倍。在 300 K 下，体积从 160 mL 减至 80 mL，压强从约 155.9 kPa 升至 311.8 kPa。温度也变化时，用 p₂/p₁ = (T₂/T₁) × (V₁/V₂) 比较两次读数，温度用 K 表示。',
 limit:'比较一系列理想气体平衡态。忽略摩擦、管道容积和泄漏。压力为绝对压力，活塞由外部机构定位。小球数量、速度和反弹为示意，未求解真实碰撞或瞬态压缩。',
 challenge:{question:'从 160 mL、300 K 变到 80 mL、360 K，压力是原来的多少倍？',answer:'压力比为 (360/300) × (160/80) = 2.4。单独把体积减半并保持温度不变，才恰好是两倍。'},
 sources:[['OpenStax · 理想气体状态方程','https://openstax.org/books/university-physics-volume-2/pages/2-summary'],['NIST · 摩尔气体常数','https://physics.nist.gov/cgi-bin/cuu/Value?r=']],
 related:['boyle','gaswork','thermometer'],
 build(k,[v,t]){
  const {soft,group,box,rod,mesh,cyl,mat}=k
  const {pack}=workshop(k)
  const {metal,satin,coated,carbon,gold,alloy,deck,bolt,gauge,readout,print,face,font,knob}=hardware(k)
  const p=gasPressure(v,t),x=-1.24,low=-1.34,span=.0128,level=low+v*span,gasH=v*span
  const base=deck(6.14,3.15,-1.65,'01   /   THERMAL',c.teal)
  const glass=mat('#a7dff2',.073,.06,.12),cyan=mat('#19bcdf',.176,.04,.32)
  const tube=group([x,0,0]),charge=group([0,0,0],tube)
  for(const [r,h,y,m] of [[1,.18,-1.56,carbon],[.945,.091,-1.4245,metal],[.856,.039,-1.3595,gold]]){
   cyl(r,r,h,m,[0,y,0],tube)
  }
  const port=-1.085,lidBase=1.7175
  mesh(barrel(low,lidBase,port,.065),glass,[0,0,0],tube).name='gas-barrel'
  cyl(.738,.738,gasH,cyan,[0,low+gasH*.5,0],charge).name='gas-volume'
  const collar=(parent,position,m,profile,n=32)=>mesh(new T.LatheGeometry(
   profile.map(([r,h])=>new T.Vector2(r,h)),n),m,position,parent)
  // At 220 mL the piston stem enters the lid. Provide a true through-bore
  // for both the wider lower boss and the narrow drive shaft.
  const cap=group([0,0,0],tube)
  cap.name='gas-lid'
  for(const [r,inner,h,y,m] of [[.958,.278,.105,1.77,satin],[.968,.278,.083,1.864,carbon],[.308,.134,.057,1.934,gold]]){
   const outline=new T.Shape().absarc(0,0,r,0,tau,false)
   outline.holes.push(new T.Path().absarc(0,0,inner,0,tau,true))
   const disc=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false,curveSegments:48})
   mesh(disc,m,[0,y-h/2,0],cap).rotation.x=-Math.PI/2
  }
  // Guide the narrow shaft above the highest travel of the piston boss.
  collar(cap,[0,1.9055,0],alloy,[
   [.135,-.04],[.199,-.04],[.276,-.019],[.276,0],[.135,0],[.135,-.04]
  ]).name='gas-guide'
  // A flanged seat rests on each end plate. The shared 128-sided bore
  // clears the 64-sided glass shell, including between adjacent vertices.
  const seat=collar(tube,[0,low,0],metal,[
   [.775,0],[.796,0],[.801,.005],[.801,.014],[.79,.022],[.79,.036],
   [.8,.044],[.806,.054],[.807,.064],[.804,.078],[.792,.091],[.775,.091],[.775,0]
  ],128)
  seat.name='gas-end-band'
  const upper=mesh(seat.geometry,metal,[0,lidBase,0],tube)
  upper.name=seat.name
  upper.rotation.x=Math.PI
  upper.scale.y=(lidBase-1.627)/.064
  const ties=group(undefined,tube)
  ties.name='gas-ties'
  // The collars and the tie rods have matching twelve-sided bores. The
  // lower rod bears on the silver step just outside the raised brass seat.
  for(const a of [0,1,2,3].map(i=>Math.PI*(.18+.5*i))){
   const sx=.895*Math.sin(a),sz=.895*Math.cos(a)
   rod([sx,-1.379,sz],[sx,lidBase,sz],.036,metal,ties)
   for(const sy of [low+.09,lidBase-.09]){
    collar(ties,[sx,sy,sz],alloy,[[.036,-.09],[.056,-.09],[.068,-.078],[.068,.078],
     [.056,.09],[.036,.09],[.036,-.09]],12)
    collar(ties,[sx,sy,sz],gold,[[.068,-.012],[.077,-.012],[.08,-.008],
     [.08,.008],[.077,.012],[.068,.012],[.068,-.012]],12)
   }
   bolt([sx,1.9055+.05*.115,sz],cap,.05)
  }
  pack(base);pack(cap);pack(ties)
  const piston=group([0,level,0],tube)
  piston.name='gas-piston-head'
  for(const [r,h,b,m] of [[.738,.06,.03,c.orange],[.732,.064,.092,carbon],[.74,.087,.1675,metal],[.527,.029,.2255,satin],[.258,.13,.305,gold]]){
   cyl(r,r,h,m,[0,b,0],piston)
  }
  const guideStart=level+.37,len=1.9655-guideStart
  const shaft=cyl(.124,.124,len,metal,[0,guideStart+len/2,0],tube)
  shaft.name='gas-stem'
  const handle=group([0,2.027,0],tube)
  handle.name='gas-wheel'
  handle.rotation.y=(v-160)*.025
  // Centre each spoke on the flat of a facet. The grip also bears on a
  // flat annulus so it cannot sink through the curved rim.
  const rim=collar(handle,[0,0,0],c.azure,[[.439,-.029],[.449,-.048],[.464,-.058],
   [.53,-.058],[.548,-.043],[.555,-.018],[.555,.018],[.548,.043],[.53,.058],
   [.464,.058],[.449,.048],[.439,.029],[.439,-.029]],48)
  rim.name='gas-rim';rim.rotation.y=Math.PI/48
  const hub=mesh(new T.CylinderGeometry(.167,.167,.123,18),carbon,undefined,handle)
  hub.name='gas-hub';hub.rotation.y=Math.PI/18
  for(let i=0;i<3;i++){
   const radial=r=>[r*Math.sin(i*tau/3),0,r*Math.cos(i*tau/3)]
   rod(radial(.167*Math.cos(Math.PI/18)),radial(.439*Math.cos(Math.PI/48)),.026,satin,handle).name='gas-spoke'
  }
  collar(handle,[0,0,.497],alloy,[[0,.058],[.029,.058],[.029,.079],[.067,.091],
   [.078,.105],[.078,.187],[.066,.202],[0,.202]],24).name='gas-grip'
  k.bind(handle,0,v===80?160:Math.max(v-20,80))
  const rule=group([-.954,low+.0128*115,.683],tube)
  soft([.382,3.107,.064],carbon,[0,0,0],rule,.025).name='gas-ruler'
  face(.355,3.065,(ctx,w,h)=>{
   ctx.fillStyle='#122e4c';ctx.fillRect(0,0,w,h)
   ctx.fillStyle='white';ctx.font=font(.19*w);ctx.textAlign='right';ctx.textBaseline='middle'
   for(let n=0;n<=220;n+=5){
    const y=h*(.5-(n-115)*span/3.065)
    ctx.fillRect(n%20===0?w*.61:w*.788,y-2.5,w*.4,5)
    if(n%20===0)ctx.fillText(n+'',w*.53,y)
   }
   ctx.fillStyle='#7dffed';ctx.fillText('mL',w*.59,.023*h)
  },[0,0,.036],rule,196)
  // Skew the two brackets from a collar facet to the ruler's back plane.
  const tie=Math.PI*1.68,edge=.068*Math.cos(Math.PI/12)/Math.SQRT2
  const bracket=new T.BoxGeometry(.032,.052,1),vertices=bracket.attributes.position
  for(let i=0;i<vertices.count;i++){
   const d=vertices.getX(i),back=vertices.getZ(i)<0
   vertices.setX(i,back?.895*Math.sin(tie)-edge+d/Math.SQRT2:-.954+d)
   vertices.setZ(i,back?.895*Math.cos(tie)+edge+d/Math.SQRT2:.651)
  }
  bracket.computeVertexNormals()
  const brackets=[low+.135,lidBase-.135].map(y=>mesh(bracket,satin,[0,y,0],tube))
  for(const arm of brackets)arm.name='gas-rule-bracket'
  const line=box([.36,.029,.026],c.orange,[-.748,0,.747],piston)
  line.name='gas-index'
  // This external index rides on the ruler, without a slot in the barrel.
  box([.013,3.02,.038],satin,[.1975,0,-.003],rule)
  const shoe=box([.027,.094,.062],alloy,[-.7365,0,.703],piston)
  const count=75,particles=new T.InstancedMesh(new T.SphereGeometry(.041,12,9),mat('#2da3e7',1,.12,.18),count)
  const data=[],dummy=new T.Object3D()
  const tr=(a)=>2*Math.abs(a-Math.floor(a+.5))
  // Distinct radial bands and bounded angular jitter keep the moving symbols
  // separate even when two particles have the same height in a compressed gas.
  for(const [band,n] of [1,5,9,14,20,26].entries()){
   for(let j=0;j<n;j++){
    const i=data.length,a=j*tau/n+band*2.4
    data.push([a,band*.133,((i*17)%count)/count,.39+.06*(i%8),.61*(band%2?1:-1),.146*tau/n])
    particles.setColorAt(i,new T.Color(i%4?'#31c6ed':'#1254cb'))
   }
  }
  particles.frustumCulled=false;charge.add(particles)
  k.tick(s=>{
   s*=Math.sqrt(t/300)
   data.forEach(([a,r,phase,speed,omega,jitter],i)=>{
    const angle=a+s*omega+jitter*Math.sin(s*speed*4+a)
    dummy.position.set(Math.cos(angle)*r,low+.052+tr(phase+s*speed/gasH)*(gasH-.104),Math.sin(angle)*r)
    dummy.updateMatrix();particles.setMatrixAt(i,dummy.matrix)
   })
   particles.instanceMatrix.needsUpdate=true
  })
  // Pressure port connects to the gauge housing, not to the temperature control.
  const meter=group(),linework=group()
  const nipple=collar(linework,[x,port,0],alloy,[
   [.039,.743],[.064,.743],[.064,.774],[.087,.774],[.091,.791],
   [.091,.869],[.078,.885],[.061,.885],[.061,.823],[.039,.823],[.039,.743]
  ],24)
  nipple.rotation.z=-Math.PI/2
  nipple.name='gas-port'
  // Both union nuts and their straight tube sections share one axis.
  // At the gauge end that axis meets the flat side of the housing.
  const route=new T.CatmullRomCurve3([[x+.823,port,0],[x+.91,port,0],[-.266,port,0],
   [-.14,-1,0],[-.103,-.757,0],[-.068,.38,-.04],[.012,.699,-.143],
   [.221,.836,-.22],[.33,.836,-.22],[.51,.836,-.22]].map(p=>new T.Vector3(...p)))
  mesh(new T.TubeGeometry(route,48,.06,12),gold,undefined,linework).name='gas-pipe'
  const union=collar(linework,[.419,.836,-.22],alloy,[
   [.061,-.091],[.081,-.091],[.092,-.071],[.092,.068],[.061,.068],[.061,-.091]
  ])
  union.rotation.z=Math.PI/2;union.name='gas-union'
  soft([1.68,1.631,.45],carbon,[1.35,.8595,-.22],meter,.036).name='gas-case'
  const rear=group([1.35,.873,-.445],meter)
  rear.rotation.x=-Math.PI/2
  cyl(.569,.637,.075,satin,[0,.0375,0],rear).name='gas-rear-flange'
  cyl(.481,.481,.026,alloy,[0,.088,0],rear).name='gas-rear-cover'
  for(let i=0;i<6;i++){
   const a=i*tau/6
   bolt([.399*Math.cos(a),.101+.031*.115,.399*Math.sin(a)],rear,.031)
  }
  pack(rear)
  const radius=.753,dial=gauge(radius,480,p,[1.35,.836,.246],meter,'kPa')
  // Retain the calibrated face and angle. Seat the four concentric layers
  // consecutively, from the case face to the printed scale.
  let z=.005-dial.position.z
  for(const [i,depth] of [.01,.055,.099,.123].entries()){
   const plate=dial.children[i],end=depth*radius
   plate.position.z=(z+end)/2
   plate.scale.y=(end-z)/plate.geometry.parameters.height
   z=end
  }
  dial.name='gas-dial'
  const hand=dial.children.find(o=>o.isGroup),button=dial.children.at(-1)
  hand.name='gas-hand'
  const blade=hand.children[0],outline=new T.Shape()
  outline.moveTo(-.024,-.083).lineTo(.024,-.083).lineTo(.024,.03)
   .lineTo(.004,.576).lineTo(-.004,.576).lineTo(-.024,.03).closePath()
  outline.holes.push(new T.Path().absarc(0,0,.016,0,tau,true))
  blade.geometry.dispose()
  blade.geometry=new T.ExtrudeGeometry(outline,{depth:.012,bevelEnabled:false,curveSegments:12})
  blade.position.set(0,0,-.006)
  const shaftTop=.123
  cyl(.013,.013,shaftTop-z,alloy,[0,(z+shaftTop)/2,0],dial).rotation.x=Math.PI/2
  button.position.z=shaftTop+button.geometry.parameters.height/2
  k.bind(dial,0,Math.min(220,v+20))
  const consoleBox=group(),chart=group(undefined,consoleBox)
  soft([2.59,1.694,1.68],satin,[1.35,-.803,0],consoleBox,.032).name='gas-console'
  soft([2.528,1.633,.033],coated,[1.35,-.815,.8565],consoleBox,.016).name='gas-panel'
  const fasteners=group(undefined,consoleBox)
  for(const sx of [.246,2.454])for(const sy of [-.145,-1.482])bolt([sx,sy,.873+.046*.115],fasteners,.046,true)
  const grille=group([1.35,-.803,-.84],fasteners)
  grille.rotation.y=Math.PI
  for(const side of [-1,1]){
   for(let j=0;j<8;j++)box([.766,.035,.012],carbon,[side*.534,.36-.09*j,.006],grille)
   for(const sy of [-.636,.636])bolt([side*1.104,sy,.046*.115],grille,.046,true)
  }
  pack(fasteners)
  function display(value,unit,x,w,color){
   const screen=readout(value,unit,[x,-.34,.915],w,.31,consoleBox,color)
   const [bezel,window]=screen.children
   bezel.scale.z=.036/.13;bezel.position.z=-.024
   window.scale.z=.024/.096;window.position.z=.006
   return screen
  }
  display(Math.round(p*10)/10,'kPa',.87,1.022)
  display(t,'K',1.977,.835,'#ffcf78')
  const ctrl=knob([2.162,-.985,.873+.204*.14],.204,consoleBox,-(t-320)*.027,c.orange)
  pack(ctrl)
  k.bind(ctrl,1,t>=400?240:t+10)
  print('T  /  K',.406,.113,[2.162,-1.337,.875],c.navy,consoleBox)
  soft([1.549,.908,.049],carbon,[.98,-1.035,.8975],chart).name='gas-chart'
  face(1.485,.835,(ctx,w,h)=>{
   ctx.fillStyle='#0f2946';ctx.fillRect(0,0,w,h)
   const xf=a=>w*(.147+.78*(a-80)/140),yf=b=>h*(.818-.725*b/480)
   ctx.font=font(42,500);ctx.textAlign='center';ctx.fillStyle='#c0d5ee'
   for(let i=0;i<=4;i++){
    const a=80+i*35,b=i*120
    ctx.fillStyle='#335372';ctx.fillRect(xf(a),yf(480),2,yf(0)-yf(480));ctx.fillRect(xf(80),yf(b),xf(220)-xf(80),2)
    ctx.fillStyle='#c9dfed';ctx.fillText(b+'',w*.068,yf(b)+16)
    ctx.fillText(a+'',xf(a),h*.944)
   }
   ctx.fillText('mL',xf(220)-44,h*.717)
   ctx.fillStyle='#89fff0';ctx.fillText('kPa',xf(80)+61,yf(480)+41)
   ctx.strokeStyle='#53eddf';ctx.lineWidth=7;ctx.beginPath()
   for(let a=80;a<=220;a++)ctx.lineTo(xf(a),yf(gasPressure(a,t)))
   ctx.stroke();ctx.fillStyle='#ffb350';ctx.beginPath();ctx.arc(xf(v),yf(p),16,0,tau);ctx.fill()
  },[.98,-1.035,.924],chart)
  k.label('气体 · '+v+' mL',[0,low+.46*gasH,.29],c.azure,charge)
  k.label('绝对压力',[0,.727,.048],c.teal,dial)
  assemblies(k,['实验底座','底座保持气缸直立，支承右侧仪表。平视活塞下沿读数，可减小视差。'],
   [tube,'透明气缸与缸底','气缸的横截面积处处相同。以缸底为零点，活塞下沿离缸底越高，气体体积就越大。'],
   [charge,'气体粒子示意','小球示意固定的 0.010 mol 气体。等温压缩时，粒子总数不变，单位体积内的粒子数增加。'],
   [cap,'端盖与导向套','端盖中央的通孔给活塞杆留出行程。导向套让杆沿气缸轴线移动，活塞底面始终与缸底平行。'],
   [[ties,seat,upper],'拉杆与紧固箍','四根拉杆连接缸底和端盖。上下金属箍围住玻璃筒两端，调整容积时这些固定件保持原位。'],
   [[piston,shaft],'活塞与活塞杆','活塞杆带动活塞上下移动。橙色下端面是气体的上边界。压低活塞时，气体占据的空间缩小。'],
   [handle,'调节手轮','点选手轮改变气体体积。保持温度不变，把 160 mL 调到 80 mL，再比较两次压力表读数。'],
   [[rule,line,shoe,...brackets],'容积标尺与指示条','橙色条的中心跟随活塞底面。每小格 5 mL，当前读数为 '+v+' mL。读取体积时从正面平视标尺。'],
   [linework,'导压管与接头','侧孔在活塞最低位置的下方，始终与气体相通。待气体达到平衡，忽略高度差时，表内和缸内的压强相同。'],
   [meter,'压力表外壳','侧面的接头接通导压管。转到背面可见后盖和六枚固定螺栓。表壳保护表盘和指针。'],
   [dial,'压力表盘与指针','绝对压强以真空为零点。红针每走一小格代表 16 kPa，当前约为 '+(Math.round(p*10)/10)+' kPa。代入状态方程时直接用这个数值。'],
   [consoleBox,'温控与数显','左窗显示绝对压强，右窗显示热力学温度。体积固定时，温度从 300 K 升到 360 K，压强也增大 20%。'],
   [chart,'等温曲线','横轴是体积，纵轴是压强。橙点表示当前状态。在 '+t+' K 这条曲线上，压强与体积的乘积保持不变，1 kPa·mL 等于 0.001 J。'])
 }
}

export const experiments=[gas,...calorimetry]
