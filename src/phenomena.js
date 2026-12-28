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
  view('容积刻度',.02,.015,[-1.47,.08,.64],3.64,'以活塞底面为准读侧尺。橙色指示条跟随底面移动。体积减半，粒子总数仍相同。'),
  view('压力表',-.06,.035,[1.35,.86,.44],2.01,'这是一块绝对压力表，每小格 16 kPa。指针随当前平衡态变化，表盘最大刻度 480 kPa。'),
  view('等温曲线',0,.015,[1.35,-.802,.926],1.77,'橙点代表当前状态。沿这条曲线移动只改体积，改变温度会换到另一条曲线。')
 ],
 presets:[preset('初始状态',160,300),preset('等温压缩',80,300),preset('升温后压缩',80,360)],
 measure:([v,t])=>[measure('绝对压力',gasPressure(v,t),'kPa',2),measure('压力 × 体积',R*t*.01,'J',3),measure('温度',t,'K',0)],
 formula:'pV = nRT　·　n = 0.010 mol　·　R ≈ 8.31446 J/(mol·K)',
 explain:'气体量固定。温度相同时，压缩让分子更频繁地撞击缸壁，压力随体积的倒数变化。在 300 K 下从 160 mL 压到 80 mL，绝对压力由约 155.9 kPa 变为 311.8 kPa。若温度也改变，要同时计算温度比和体积比。1 kPa·mL 等于 0.001 J。',
 limit:'比较一系列理想气体平衡态。忽略摩擦、管道容积和泄漏。压力为绝对压力，活塞由外部机构定位。小球数量、速度和反弹为示意，未求解真实碰撞或瞬态压缩。',
 challenge:{question:'从 160 mL、300 K 变到 80 mL、360 K，压力是原来的多少倍？',answer:'压力比为 (360/300) × (160/80) = 2.4。单独把体积减半并保持温度不变，才恰好是两倍。'},
 sources:[['OpenStax · 理想气体状态方程','https://openstax.org/books/university-physics-volume-2/pages/2-summary'],['NIST · 摩尔气体常数','https://physics.nist.gov/cgi-bin/cuu/Value?r=']],
 related:['boyle','gaswork','thermometer'],
 build(k,[v,t]){
  const {soft,group,box,rod,mesh,cyl,ring,mat}=k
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
  cyl(.738,.738,gasH,cyan,[0,low+gasH*.5,0],charge)
  const collar=(parent,position,m,profile,n=32)=>mesh(new T.LatheGeometry(
   profile.map(([r,h])=>new T.Vector2(r,h)),n),m,position,parent)
  // At 220 mL the piston stem enters the lid. Provide a true through-bore
  // for both the wider lower boss and the narrow drive shaft.
  const cap=group([0,0,0],tube)
  cap.name='gas-lid'
  for(const [r,inner,h,y,m] of [[.915,.278,.105,1.77,satin],[.942,.278,.083,1.864,carbon],[.308,.134,.057,1.934,gold]]){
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
  const ferrule=new T.TorusGeometry(.072,.012,8,24),ties=group(undefined,tube)
  for(const a of [0,1,2,3].map(i=>Math.PI*(.18+.5*i))){
   const sx=.895*Math.sin(a),sz=.895*Math.cos(a)
   rod([sx,-1.48,sz],[sx,lidBase,sz],.039,metal,ties)
   for(const sy of [-1.27,1.584]){
    cyl(.072,.072,.227,alloy,[sx,sy,sz],ties)
    mesh(ferrule,gold,[sx,sy,sz],ties).rotation.x=-Math.PI/2
   }
   bolt([sx,1.912,sz],cap,.082)
  }
  pack(base);pack(cap);pack(ties)
  const piston=group([0,level,0],tube)
  piston.name='gas-piston-head'
  for(const [r,h,b,m] of [[.735,.06,.03,c.orange],[.732,.064,.092,carbon],[.74,.087,.1675,metal],[.527,.029,.2255,satin],[.258,.13,.305,gold]]){
   cyl(r,r,h,m,[0,b,0],piston)
  }
  const guideStart=level+.37,len=1.9655-guideStart
  const shaft=cyl(.124,.124,len,metal,[0,guideStart+len/2,0],tube)
  const handle=group([0,2.027,0],tube)
  handle.rotation.y=(v-160)*.025
  ring(.497,.058,c.azure,[0,0,0],handle)
  cyl(.167,.167,.123,carbon,undefined,handle)
  for(let i=0;i<3;i++)rod([0,0,0],[.443*Math.sin(i*tau/3),0,.443*Math.cos(i*tau/3)],.034,satin,handle)
  cyl(.08,.08,.2,alloy,[0,.102,.497],handle)
  k.bind(handle,0,v===80?160:Math.max(v-20,80))
  const rule=group([-.954,low+.0128*115,.683],tube)
  soft([.382,3.107,.064],carbon,[0,0,0],rule,.025)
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
  const tie=Math.PI*1.68
  for(const y of [-1.32,1.635])rod([-.954,y,.675],[.895*Math.sin(tie),y,.895*Math.cos(tie)],.046,satin,tube)
  box([.36,.029,.026],c.orange,[-.748,0,.747],piston)
  // This external index rides on the ruler, without a slot in the barrel.
  box([.013,3.02,.038],satin,[.1975,0,-.003],rule)
  box([.027,.094,.062],alloy,[-.7365,0,.703],piston)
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
  const meter=group()
  const nipple=collar(meter,[x,port,0],alloy,[
   [.039,.743],[.064,.743],[.064,.774],[.087,.774],[.091,.791],
   [.091,.869],[.078,.885],[.061,.885],[.061,.823],[.039,.823],[.039,.743]
  ],24)
  nipple.rotation.z=-Math.PI/2
  nipple.name='gas-port'
  k.tube([[x+.823,port,0],[-.254,port,0],[-.14,-1,0],[-.103,-.757,0],
   [-.068,.38,0],[.012,.699,-.043],[.215,.836,-.114],[.547,.836,-.114]],.06,gold,meter)
  collar(meter,[.477,.836,-.114],alloy,[
   [.061,-.091],[.081,-.091],[.092,-.071],[.092,.068],[.061,.068],[.061,-.091]
  ]).rotation.z=Math.PI/2
  soft([1.68,1.631,.45],carbon,[1.35,.8595,-.22],meter,.215)
  soft([1.356,.19,.237],satin,[1.35,.139,-.4265],meter)
  cyl(.569,.637,.075,satin,[1.35,.873,-.4825],meter).rotation.x=-Math.PI/2
  cyl(.481,.481,.026,alloy,[1.35,.873,-.533],meter).rotation.x=-Math.PI/2
  const dial=gauge(.753,480,p,[1.35,.836,.246],meter,'kPa')
  k.bind(dial,0,Math.min(220,v+20))
  soft([2.59,1.694,1.68],satin,[1.35,-.803,0],undefined,.158)
  soft([2.528,1.633,.13],coated,[1.35,-.815,.808],undefined,.08)
  for(const sx of [.246,2.454])for(const sy of [-.145,-1.482])bolt([sx,sy,.882],undefined,.046,true)
  readout(Math.round(p*10)/10,'kPa',[.87,-.34,.915],1.022,.31)
  readout(t,'K',[1.977,-.34,.915],.835,.31,undefined,'#ffcf78')
  const ctrl=knob([2.162,-.985,.915],.204,undefined,-(t-320)*.027,c.orange)
  k.bind(ctrl,1,t>=400?240:t+10)
  print('T  /  K',.406,.113,[2.162,-1.337,.885])
  soft([1.549,.908,.049],carbon,[.982,-1.035,.897])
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
  },[.98,-1.035,.924])
  k.label('气体 · '+v+' mL',[x,low+.46*gasH,.29],c.azure)
  k.label('绝对压力',[1.35,1.563,.294],c.teal)
  assemblies(k,['温控与等温曲线','旋钮改变绝对温度。固定温度时橙点沿同一条曲线移动，升温后同一体积对应的压力增大。'],
   [base,'实验底座','底座保持量筒直立，支承右侧仪表。平视活塞下沿读数，可减小视差。'],
   [[tube,cap],'透明气缸与端盖','缸壁约束气体的活动范围，顶部导孔容纳活塞杆。活塞改变气体空间，缸内物质的量保持不变。'],
   [charge,'气体粒子示意','这些小球代表 0.010 mol 气体。等温压缩后，粒子更频繁地撞击单位面积的缸壁，压力随之升高。'],
   [[piston,shaft,handle],'手轮与活塞','转动手轮调节活塞位置。体积由下端面决定，比较两个平衡位置时要同时检查温度。'],
   [rule,'容积标尺','用橙色指示条对准刻度，每小格 5 mL。先读压缩前后的体积比，再与压力比对照。'],
   [meter,'导压管与压力表','导压管连通气缸和压力表，静止时两端压强相同。绝对压力从真空零点起算，代入状态方程时无需再加大气压。'])
 }
}

export const experiments=[gas,...calorimetry]
