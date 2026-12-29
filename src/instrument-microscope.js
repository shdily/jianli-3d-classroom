import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {workshop,tau,view,val,param,choices,preset,named,batchFixed} from './instrument-parts.js'
import {assemblies} from './instrument-assemblies.js'

const objectives=[4,10,40]
const fieldNumber=18,ocular=10
function measures([index,period]){
 const mag=objectives[index],diameter=fieldNumber/mag
 return [val('样品视野直径',diameter,'mm',2),val('总放大倍数',ocular*mag,'×',0),val('直径跨越格数',diameter*1000/period,'格',2)]
}
export const microscope={
 id:'instrument-microscope',name:'复合显微镜',field:'几何光学',stage:'高中',
 question:'换上高倍物镜，为什么看见的范围反而变小？',
 params:[choices('物镜',['4×','10×','40×'],1),param('刻线间距',50,200,50,100,'μm'),param('标尺平移',-100,100,25,0,'μm')],
 views:[
  view('仪器与视野',.34,.22,[.02,.07,0],5.32,'黄点标出玻片与工作物镜之间的光轴。保持刻线间距不变，换用高倍物镜，比较右侧圆内能容纳的格数。'),
  view('物镜转盘',-.79,-.12,[-1.31,.02,-.2],2.11,'红、黄、蓝环分别标出 4×、10×、40× 物镜。找出与玻片中央通光孔对齐的那一支，再看它的前端离玻片有多远。'),
  view('目镜读数',0,.005,[1.65,.05,.42],2.91,'沿蓝色水平直径数相邻刻线之间的间隔，两端不足一格的部分也要计入。橙色短划沿红色零刻线移动，便于观察倒像向哪边偏。'),
  view('透射照明',-.31,.12,[-1.35,.03,0],5.37,'沿黄点从底座往上看。聚光镜把光送到标尺，物镜形成放大的倒像，目镜再把这个像放大。蓝线只标示光路方向。')
 ],
 measure:measures,
 presets:[preset('找全貌',0,100,0),preset('逐格观察',1,100,0),preset('放大十倍',2,100,0),preset('移动标尺',2,50,100)],
 explain:'物镜把标尺放大，形成倒立的中间像。10× 目镜能看到的中间像直径固定为 18 mm。用 10× 物镜时，这段直径对应标尺上的 1.8 mm。换成 40× 物镜，总倍率升至 400×，但标尺上能看见的长度只有 0.45 mm。若每格为 100 μm，沿直径能数出 450 ÷ 100 = 4.5 格。标尺向右移时，倒像向左移，可见格数保持不变。',
 formula:'总倍率 = 物镜倍数 × 目镜倍数　｜　样品视野直径 = 视场数 ÷ 物镜倍数　｜　跨越格数 = 视野直径（μm）÷ 格距（μm）',
 limit:'取普通倒像光路、匹配的镜筒、无附加放大和理想圆形视场。标尺的间距与移动量按样品面计算，仪器、照明亮点和外置取景圆为结构示意。放大倍数本身不能决定分辨率。',
 challenge:{question:'用 40× 物镜替下 4× 物镜，圆形视野的面积还有原来的多少？',answer:'直径缩至原来的十分之一。圆面积与直径的平方成正比，所以面积只剩百分之一。'},
 sources:[['Nikon MicroscopyU · Field of View','https://www.microscopyu.com/microscopy-basics/field-of-view'],['Nikon MicroscopyU · Total Magnification','https://www.microscopyu.com/glossary/total-magnification']],
 related:['lens','refraction'],
 build(k,values){
  const [index,period,shift]=values,diameter=measures(values)[0].value
  const {group,mesh,soft,box,mat,basic,steel,black,chrome,white,silver,gold,marine,mint,red,blue,lens,cyl,sleeve,ring,fluted,bolt,shape,face,text,spark,pack}=workshop(k)
  const x=-1.33,center=[1.65,.05,.42],turret=named(group([x,.704,-.454]),'nosepiece')
  const enamel=mat('#f1f7f3',1,.12,.27),deep=mat('#114667',1,.39,.29)
  const shell=named(group(),'microscope-shell')
  const focus=named(group(),'focus-drive'),stage=named(group(),'stage')
  const condenser=named(group(),'condenser'),lamp=named(group(),'illuminator')
  const eyepiece=named(group([0,0,0],shell),'eyepiece')
  // The foot, spring clips and focusing rack remain stationary during a lens change.
  // Keep the supporting arm behind the entire sweep of the nosepiece.
  const rear=-1.602
  named(soft([2.64,.119,3.065],deep,[x,-1.9855,-.438],undefined,.043),'base-trim')
  named(soft([2.62,.26,3.055],enamel,[x,-1.796,-.438],undefined,.043),'base-cover')
  for(const d of [-1,1])for(const z of [-1.478,.77]){
   cyl('y',.14,.077,black,[x+d*.982,-2.0835,z])
   bolt([x+d*1.044,-1.66,z],undefined,.05,'y')
  }
  soft([1.106,.144,.03],marine,[x,-1.796,1.1045])
  text('OPTICS   /   10×',.96,.118,[x,-1.796,1.122])
  const arch=new T.Shape()
  arch.moveTo(-.76,-1.626);arch.lineTo(.816,-1.626);arch.bezierCurveTo(1.52,-.98,1.47,.23,.874,.956)
  arch.bezierCurveTo(.46,1.497,-.156,1.688,-.944,1.37)
  arch.lineTo(-.939,.997);arch.bezierCurveTo(-.18,1.137,.669,.462,.659,-.481)
  arch.bezierCurveTo(.645,-1.22,-.149,-1.327,-.76,-1.419);arch.closePath()
  const bore=new T.Path(),axisX=x+1.025,axisY=-.404
  bore.absarc(1.025,axisY+.01,.149,0,tau,true)
  arch.holes.push(bore)
  named(shape(arch,.56,enamel,[x,-.01,rear],undefined,.03),'microscope-arm')
  // Split the raised ribs at the axle and the stage bracket. Both faces
  // share the same flat seats, including the back of the arm.
  const rib=new T.Shape()
  rib.moveTo(.91,.02);rib.quadraticCurveTo(.865,.481,.429,.894)
  rib.lineTo(.662,.894);rib.quadraticCurveTo(1.058,.522,1.124,.02);rib.closePath()
  const heel=new T.Shape()
  heel.moveTo(.257,-1.454);heel.quadraticCurveTo(.607,-1.261,.714,-1.051)
  heel.lineTo(.98,-1.051);heel.quadraticCurveTo(.851,-1.354,.594,-1.454);heel.closePath()
  for(const d of [-1,1]){
   named(shape([rib,heel],.022,marine,[x,0,rear+d*.321],undefined,0),'arm-rib')
   for(const [u,y] of [[1.006,.108],[.599,.798],[.777,-1.142]]){
    const fastener=bolt([x+u,y,rear+d*.338],undefined,.041)
    if(d<0)fastener.rotation.y=Math.PI
   }
  }
  const armY=1.193,armFace=-.573
  named(soft([.631,.281,.719],enamel,[x,armY,armFace-.3595],undefined,.045),'head-bridge')
  soft([.326,.117,.52],black,[x+.914,-.876,-1.032],stage,.029)
  // The spindle runs through the actual arm bore. Its shoulders and
  // wheels meet at the same axial stations on both sides of the frame.
  named(cyl('z',.115,.762,steel,[axisX,axisY,rear],focus),'focus-shaft')
  for(const d of [-1,1]){
   const at=z=>[axisX,axisY,rear+d*z]
   named(sleeve('z',.118,.238,.071,steel,at(.3455),focus),'focus-bearing')
   fluted('z',.342,.191,deep,at(.4765),focus,42,black)
   cyl('z',.245,.058,silver,at(.601),focus)
   fluted('z',.159,.124,gold,at(.692),focus,24)
   const lock=bolt(at(.76),focus,.064)
   if(d<0)lock.rotation.y=Math.PI
  }
  // The stage and both nosepiece plates are machined through. The local
  // extrusion plane maps (u,v) to (x,-z), including each socket centre.
  function plate(outline,holes,depth,m,p,parent){
   for(const [u,z,r] of holes){
    const hole=new T.Path()
    hole.absarc(u,-z,r,0,tau,true)
    outline.holes.push(hole)
   }
   shape(outline,depth,m,p,parent,0).rotation.x=-Math.PI/2
  }
  for(const [a,b,h,y,m] of [[1.112,.772,.1285,-.87025,black],[1.0985,.752,.044,-.784,steel]]){
   const c=.062
   const corners=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
   plate(new T.Shape(corners.map(([u,v])=>new T.Vector2(u,v))),[[0,0,.205]],h,m,[x,y,0],stage)
  }
  cyl('y',.205,.011,basic('#d1ffff',.34),[x,-.775,0],stage,.205,40)
  const slide=named(group([x+shift*.00024,-.736,0]),'specimen')
  soft([1.536,.031,.603],mat('#64ceda',.46,.05,.11),[0,0,0],slide,.011)
  box([1.24,.012,.395],lens,[0,.0215,0],slide)
  const tickCount=Math.floor(2500/period)
  for(let z=-tickCount;z<=tickCount;z++)box([z?.003:.006,.004,z%5?.163:.281],z?black:red,[z*period*.00024,.0295,0],slide)
  const clips=[]
  for(const d of [-1,1]){
   // Clamp only the bare ends, clear of the cover slip at both travel limits.
   clips.push(named(box([.078,.0105,.45],black,[x+d*.687,-.75675,0]),'slide-rest'),
    named(soft([.307,.043,.113],chrome,[x+d*.819,-.699,.079],undefined,.012),'slide-spring'))
   bolt([x+d*.922,-.6715,.079],stage,.035,'y')
   box([.089,.0415,.687],steel,[x+d*.925,-.74125,-.208],stage)
  }
  for(const [y,r,h,m] of [[-1.02525,.372,.1815,black],[-1.2295,.295,.055,steel],[-1.2775,.224,.041,marine]]){
   sleeve('y',.205,r,h,m,[x,y,0],condenser)
  }
  // Leave a flat on the aperture wheel for the lever. The flutes are
  // machined into the outer profile, clear of the through hole.
  const wheel=[]
  for(let j=1;j<36;j++)for(const [offset,r] of [[-.49,.395],[-.16,.395],[-.14,.411],[.14,.411],[.16,.395],[.49,.395]]){
   const a=tau*(j+offset)/36
   wheel.push(new T.Vector2(r*Math.cos(a),r*Math.sin(a)))
  }
  plate(new T.Shape(wheel),[[0,0,.205]],.086,black,[x,-1.159,0],condenser)
  const seatX=wheel[0].x
  cyl('x',.029,.448-seatX,steel,[x+(.448+seatX)/2,-1.159,0],condenser)
  soft([.151,.098,.135],mint,[x+.5235,-1.159,0],condenser,.017)
  for(const [y,r,h,m] of [[-1.608,.456,.116,deep],[-1.514,.392,.072,steel],[-1.4615,.293,.033,basic('#77eeff')]])cyl('y',r,h,m,[x,y,0],lamp)
  // Exact 120° rotation brings the selected barrel onto the central axis.
  turret.rotation.y=-index*tau/3
  const sockets=objectives.map((_,i)=>[.454*Math.sin(i*tau/3),.454*Math.cos(i*tau/3),.18])
  for(const [y,r,h,m] of [[0,.771,.143,deep],[-.099,.706,.055,chrome]]){
   const disk=new T.Shape()
   disk.absarc(0,0,r,0,tau,false)
   plate(disk,sockets,h,m,[0,y,0],turret)
  }
  mesh(new T.LatheGeometry([[.771,-.013],[.78,-.013],[.78,.013],[.771,.013],[.771,-.013]]
   .map(p=>new T.Vector2(...p)),40),mint,[0,.044,0],turret)
  const barrels=[],lengths=[.933,1.087,1.229],spares=named(group([0,0,0],turret),'spare-objectives')
  for(let i=0;i<3;i++){
   const a=i*tau/3,[u,z]=sockets[i]
   const b=named(group([u,-.116,z],i===index?turret:spares),'objective-'+objectives[i])
   b.rotation.y=a
   const len=lengths[i],stripe=[red,gold,blue][i]
   cyl('y',.217,.0905,black,[0,-.05575,0],b)
   fluted('y',.236,.116,silver,[0,-.159,0],b,26,steel)
   cyl('y',.185,.071,chrome,[0,-.2525,0],b)
   cyl('y',.189,.052,stripe,[0,-.314,0],b)
   cyl('y',.185,.019,chrome,[0,-.3495,0],b)
   cyl('y',.188,.226,deep,[0,-.472,0],b)
   cyl('y',.185,len-.7495,chrome,[0,-.585-(len-.7495)*.5,0],b,.185,96)
   text(objectives[i]+'×',.204,.121,[0,-.47,.189],b)
   for(const h of [.625,.671])sleeve('y',.185,.193,.012,steel,[0,-h,0],b)
   cyl('y',.107,.153,steel,[0,-len+.088,0],b,.187)
   cyl('y',.086,.024,black,[0,-len-.0005,0],b)
   cyl('y',.061,.009,lens,[0,-len-.017,0],b)
   k.bind(b,0,i);pack(b);barrels.push(b)
  }
  // The pivot clears the main tube even above the narrower silver skirt.
  cyl('y',.072,.2235,black,[x,.88725,-.454],shell)
  cyl('y',.299,.1455,silver,[x,.84825,0],shell)
  const cradle=Array.from({length:49},(_,i)=>new T.Vector2(.374*Math.sin((i-24)*tau/96),.374*Math.cos((i-24)*tau/96)))
  for(const [u,v] of [[.46,0],[.49,.03],[.49,.34],[.269,-armFace],[-.269,-armFace],[-.49,.34],[-.49,.03],[-.46,0]]){
   cradle.push(new T.Vector2(u,v))
  }
  plate(new T.Shape(cradle),[],.41,white,[x,1.204,0],shell)
  for(const [a,b,m] of [[.921,1.2005,enamel],[1.2005,1.3295,deep],[1.3295,1.472,enamel]]){
   cyl('y',.374,b-a,m,[x,(a+b)/2,0],shell,.374,96)
  }
  cyl('y',.332,.214,marine,[x,1.579,0],eyepiece)
  cyl('y',.251,.2895,black,[x,1.83075,0],eyepiece,.251,96)
  sleeve('y',.251,.268,.021,gold,[x,1.766,0],eyepiece)
  fluted('y',.341,.173,black,[x,2.062,0],eyepiece,48)
  cyl('y',.325,.093,black,[x,2.195,0],eyepiece,.386)
  cyl('y',.282,.015,lens,[x,2.249,0],eyepiece)
  text('FN 18',.337,.117,[x,1.613,.336],eyepiece)
  text('10×',.277,.109,[x,1.265,.378],shell)
  const optic=named(group(),'transmission')
  const cut=mat('#46c6e5',.13,.24,.13)
  const noseY=turret.position.y+barrels[index].position.y-lengths[index]-.0215
  const sampleY=slide.position.y+.0315,gap=noseY-sampleY
  // Both cutaway ends meet the same sockets as the intact lens barrels.
  const tubeRadius=.291
  const upper=sleeve('y',.267,tubeRadius,1.481,cut,[x,1.516,0],optic)
  const lower=sleeve('y',.187,.196,.5775-noseY,cut,[x,(noseY+.5775)/2,0],optic)
  // The section removes the outer head, leaving a rear saddle and the
  // nosepiece pivot. Match the 96-sided tube, with its front half open.
  const saddle=[],thickness=.14,seatY=armY-thickness/2
  for(let j=-24;j<=24;j++){
   const a=j*tau/96
   saddle.push([tubeRadius*Math.sin(a),tubeRadius*Math.cos(a)])
  }
  saddle.push([.322,0],[.339,.017],[.339,.354],[.225,-armFace],
   [-.225,-armFace],[-.339,.354],[-.339,.017],[-.322,0])
  plate(new T.Shape(saddle.map(([u,v])=>new T.Vector2(u,v))),[],thickness,enamel,[x,armY,0],optic)
  const pivotY=turret.position.y+.143/2
  cyl('y',.116,seatY-pivotY,black,[x,(seatY+pivotY)/2,turret.position.z],optic)
  const lenses=[[],[],[]],rims=lenses.map(()=>group([0,0,0],optic))
  for(const y of [-1.206,-.189,.053,.867,1.536,2.08]){
   const outer=y<-.8?.205:y<.5775?.187:.267
   const bank=y<-.8?0:y<.5775?1:2
   lenses[bank].push(cyl('y',.168,.042,lens,[x,y,0],optic,.168,96))
   sleeve('y',.168,outer,.029,steel,[x,y,0],rims[bank])
  }
  for(const [i,seat] of rims.entries()){pack(seat);lenses[i].push(seat)}
  pack(optic)
  const paths=[-.03,0,.03].map(dx=>new T.CylinderGeometry(.008,.008,3.753,12).translate(dx,0,0))
  const beam=named(mesh(mergeGeometries(paths),basic('#51d8ff',.72),[x,.4365,0],optic),'transmission-beams')
  const pulse=new T.SphereGeometry(.045,16,10),goldLight=basic('#ffb623')
  const packets=Array.from({length:7},()=>mesh(pulse,goldLight,[x,0,0],optic))
  const ray=named(spark('#ffaf21',Math.min(.032,gap*.28),[x,0,0]),'objective-light')
  // The independent viewing circle preserves the scale in specimen space.
  const scope=named(group(center),'ocular-field'),R=1.115
  cyl('z',1.255,.17,deep,[0,0,0],scope)
  ring('z',1.223,.014,steel,[0,0,.099],scope)
  ring('z',R+.023,.013,mint,[0,0,.098],scope)
  for(let j=0;j<72;j++){
   const a=j*tau/72
   box([.009,j%6?.022:.047,.009],j%6?steel:gold,[1.18*Math.sin(a),1.18*Math.cos(a),.0895],scope).rotation.z=-a
  }
  face(R*2,R*2,(ctx,W,H)=>{
   const r=W/2,field=diameter*1000
   ctx.beginPath();ctx.arc(r,r,r,0,tau);ctx.clip()
   const fill=ctx.createRadialGradient(.39*W,.39*H,0,r,r,W*.65)
   fill.addColorStop(0,'#fcfff2');fill.addColorStop(.73,'#d9f7ec');fill.addColorStop(1,'#76c4bd')
   ctx.fillStyle=fill;ctx.fillRect(0,0,W,H)
   // Positive specimen translation moves the inverted real image left.
   const numbers=[]
   // Keep every graduation on its measured X. Fit the full numeral box
   // under the local chord, allowing for a minus sign and two digits.
   const halfWidth=17,halfHeight=14,margin=8
   for(let i=-60;i<=60;i++){
    // Test in specimen micrometres so rounding cannot drop a rim tick.
    const distance=i*period-shift
    if(Math.abs(distance)>field/2)continue
    const X=W*(distance+field/2)/field
    ctx.fillStyle=i===0?'#ed5431':'#174460'
    let end=i%5===0?H*.74:H*.578
    if(i%5===0){
     const offset=Math.abs(X-r)
     if(r-offset<40){
      // At most one tick on each rim is too short to carry a number.
      // Follow the rim to empty space above the ticks, even at X=0 or W.
      const left=X<r,sign=left?1:-1,y=H*.225,x=r-sign*W*.36
      const start=Math.acos(offset/r),finish=Math.asin((r-y)/(r-margin))
      ctx.strokeStyle='#174460';ctx.lineWidth=2
      ctx.beginPath();ctx.moveTo(X,r-r*Math.sin(start))
      if(left)ctx.arc(r,r,r-margin,Math.PI+start,Math.PI+finish)
      else ctx.arc(r,r,r-margin,-start,-finish,true)
      ctx.lineTo(x-sign*(halfWidth+4),y);ctx.stroke()
      numbers.push([String(-i),x,y])
     }else{
      const floor=r+Math.sqrt((r-margin)**2-(offset+halfWidth)**2)
      const y=Math.min(H*.79,floor-halfHeight)
      end=Math.min(end,y-halfHeight-6)
      numbers.push([String(-i),X,y])
     }
    }
    ctx.fillRect(X-(i?1:3),H*.265,i?2:6,end-H*.265)
   }
   ctx.strokeStyle='#0673b6';ctx.lineWidth=2
   ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(r,H);ctx.moveTo(0,r);ctx.lineTo(W,r);ctx.stroke()
   ctx.fillStyle='#095071';ctx.font='bold 27px sans-serif';ctx.textAlign='center'
   ctx.fillText(diameter+' mm',r,H*.175)
   ctx.font='bold 21px sans-serif';ctx.textBaseline='middle'
   ctx.strokeStyle='#d9f7ec';ctx.lineWidth=3
   for(const [label,x,y] of numbers){
    ctx.fillStyle=label==='0'?'#ed5431':'#174460'
    if(Math.abs(x-r)<=halfWidth+1)ctx.strokeText?.(label,x,y,2*halfWidth)
    ctx.fillText(label,x,y,2*halfWidth)
   }
  },[0,0,.098],scope,0,0,0,336)
  const marker=-2*R*shift/(1000*diameter)
  const scan=named(box([.071,.031,.009],basic('#fc922b'),[marker,.577,.105],scope),'field-probe')
  k.bind(scope,0,(index+1)%3)
  k.label('10× 目镜',[x,2.144,.231],'#155069')
  k.label('物镜 '+objectives[index]+'×',[x,-.077,.22],'#a84318')
  k.label('标尺玻片',[0,.02,.301],'#0a695d',slide)
  k.label('样品面 '+diameter+' mm',[0,1.114,.13],'#145e72',scope)
  for(const unit of [focus,stage,condenser,lamp,eyepiece,scope,shell,turret,slide])pack(unit)
  pack()
  // Draw identical finishes together only within one inspection unit.
  // The individual objective sockets remain the targets for picking.
  for(const unit of [focus,stage,condenser,spares])batchFixed(unit,[unit])
  clips.push(...batchFixed(k.root,clips))
  batchFixed(k.root,k.root.children.filter(o=>o.material===enamel||o.material===marine))
  const mag=objectives[index],count=measures(values)[2].value
  assemblies(k,['镜座与镜臂','底座承托镜臂。沿弯曲的镜臂往上找，载物台和镜筒分别接在两处，通光孔和镜筒中心上下对齐。'],
   [focus,'粗调与微调旋钮','大轮用于粗调，小轮用于微调。实物调焦时先用低倍物镜找到标尺，换高倍后用微调把刻线调清晰。'],
   [[stage,...clips],'载物台与压片夹','两片弹簧夹压住玻片的边缘。台面中央留有通光孔，移动玻片时要让待观察的刻线经过孔的上方。'],
   [slide,'测微标尺玻片','相邻刻线相隔 '+period+' μm。红线标记零点。向右平移玻片时，视野中的零点向左移，刻线间距保持不变。'],
   [[lamp,beam,...packets],'透射光源','底座上的光源向上照亮透明标尺。剖面中的黄点表示光的传播方向，光点的间隔和速度只为便于观察。'],
   [[condenser,...lenses[0]],'聚光镜与光阑','聚光镜把光会聚到样品附近。光阑控制照明光束的张角，影响亮度和对比度。换物镜才能改变本实验的放大倍数。'],
   [turret,'物镜转盘','三个安装孔相隔 120°。每次换一档，就有另一支物镜对准上方的镜筒和下方的通光孔。'],
   [spares,'备用物镜','红、黄、蓝环分别标出 4×、10×、40×。转盘上偏离光轴的两支物镜暂不参与成像。'],
   [[barrels[index],ray,lower,...lenses[1]],'工作物镜','当前 '+mag+'× 物镜把标尺放大成倒立的实像。物镜越长，前端离玻片越近。观察时留意两者之间的空隙。'],
   [[shell,optic,upper],'镜筒与接座','接座把镜筒固定在镜臂上，让中间像落在目镜能观察的位置。剖面中可以沿着光轴追踪从物镜到目镜的路径。'],
   [[eyepiece,...lenses[2]],'目镜','10× 目镜再放大物镜形成的中间像，总倍率为 '+mag+' × 10 = '+mag*ocular+' 倍。FN 18 表示中间像面上可见区域的直径为 18 mm。'],
   [scope,'圆形视野','样品面直径为 18 ÷ '+mag+' = '+diameter+' mm，合 '+diameter*1000+' μm。沿蓝色直径读数，按每格 '+period+' μm 算，视野横跨 '+count+' 格。'])
  return {
   setView(i){
    const section=i===3
    scope.visible=i!==1&&!section
    optic.visible=section;shell.visible=ray.visible=!section
    barrels[index].visible=!section
   },
   update(t){
    for(let j=0;j<packets.length;j++)packets[j].position.y=-1.44+3.65*((t*.345+j/7)%1)
    ray.position.y=sampleY+gap*(.5-.216*Math.cos(t*4.2))
    scan.position.y=.573*Math.cos(t*2.2)
   }
  }
 }
}
