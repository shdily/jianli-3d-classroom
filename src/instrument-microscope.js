import * as T from 'three'
import {workshop,tau,view,val,param,choices,preset,named} from './instrument-parts.js'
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
  view('仪器与视野',.34,.22,[.02,.07,0],5.32,'黄色光点沿光轴进入物镜，橙色短划沿标尺原点扫动。切换物镜，比较右侧视野直径能容纳的格数。'),
  view('物镜转盘',-.79,-.12,[-1.31,.02,-.2],2.11,'只有接近玻片、与镜筒同轴的物镜参与成像。三色识别环分别标出 4×、10×、40×。'),
  view('目镜读数',0,.005,[1.65,.05,.42],2.91,'蓝色标线固定，中心纵线为红色的标尺随样品移动。分数格也计入直径，屏幕上的图形已经过放大。'),
  view('透射照明',-.31,.12,[-1.35,.03,0],5.37,'外壳剖开后，亮点沿光轴由下向上标示照明和观察方向。实物中的光束要经过多组透镜。')
 ],
 measure:measures,
 presets:[preset('找全貌',0,100,0),preset('逐格观察',1,100,0),preset('放大十倍',2,100,0),preset('移动标尺',2,50,100)],
 explain:'以一块等间距标尺作样品。固定目镜 10×，它在中间像面容许通过的视场直径为 18 mm。10× 物镜把样品放大 10 倍，所以标尺上有 1.8 mm 能落入视野。换成 40× 后只剩 0.45 mm。移动标尺会改变圆内出现的刻线，直径本身保持不变。标尺向右移，倒像向左移。橙色短划指向红色原点，方便追踪它与蓝色中心线的偏离。',
 formula:'总放大倍数 = 物镜倍数 × 目镜倍数　｜　视野直径 = 视场数 ÷ 物镜倍数',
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
  // The foot, spring clips and focusing rack remain stationary during a lens change.
  // Keep the supporting arm behind the entire sweep of the nosepiece.
  const rear=-1.602
  soft([2.64,.24,3.065],deep,[x,-1.925,-.438],undefined,.107)
  soft([2.62,.26,3.055],enamel,[x,-1.796,-.438],undefined,.117)
  for(const d of [-1,1])for(const z of [-1.478,.77]){
   cyl('y',.14,.138,black,[x+d*.982,-2.053,z])
   bolt([x+d*1.044,-1.667,z],undefined,.05,'y')
  }
  soft([1.106,.144,.03],marine,[x,-1.827,1.092])
  text('OPTICS   /   10×',.96,.118,[x,-1.827,1.111])
  const arch=new T.Shape()
  arch.moveTo(-.76,-1.73);arch.lineTo(.816,-1.73);arch.bezierCurveTo(1.52,-.98,1.47,.23,.874,.956)
  arch.bezierCurveTo(.46,1.497,-.156,1.688,-.944,1.37)
  arch.lineTo(-.939,.997);arch.bezierCurveTo(-.18,1.137,.669,.462,.659,-.481)
  arch.bezierCurveTo(.645,-1.22,-.149,-1.327,-.76,-1.419);arch.closePath()
  shape(arch,.51,enamel,[x,-.01,rear],undefined,.055)
  const inside=new T.Shape()
  inside.moveTo(.272,-1.482);inside.bezierCurveTo(1.152,-1.046,1.058,.49,.44,.955)
  inside.bezierCurveTo(1.382,.452,1.453,-1.005,.73,-1.478);inside.closePath()
  shape(inside,.023,marine,[x,-.014,rear+.307])
  const armY=1.193,armFace=-.573
  soft([.631,.281,.81],enamel,[x,armY,armFace-.405],undefined,.068)
  soft([.326,.117,.609],black,[x+.914,-.876,-1.0765],undefined,.029)
  // Coaxial coarse and fine adjustments with machined radial knurling.
  cyl('x',.297,1.082,steel,[x+1.025,-.404,rear])
  for(const d of [-1,1]){
   const hub=x+1.025+d*.541
   fluted('x',.342,.229,deep,[hub+d*.1145,-.404,rear],undefined,42,black)
   cyl('x',.245,.078,silver,[hub+d*.268,-.404,rear])
   fluted('x',.159,.149,gold,[hub+d*.3815,-.404,rear],undefined,24)
  }
  cyl('z',.181,.104,marine,[-.227,-.253,rear+.315])
  ring('z',.131,.018,chrome,[-.227,-.253,rear+.376])
  bolt([-.227,-.253,rear+.392],undefined,.063)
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
   plate(new T.Shape(corners.map(([u,v])=>new T.Vector2(u,v))),[[0,0,.205]],h,m,[x,y,0])
  }
  cyl('y',.205,.011,basic('#d1ffff',.34),[x,-.775,0])
  const slide=named(group([x+shift*.00024,-.736,0]),'specimen')
  soft([1.536,.031,.603],mat('#64ceda',.46,.05,.11),[0,0,0],slide,.011)
  box([1.24,.012,.395],lens,[0,.0215,0],slide)
  const tickCount=Math.floor(2500/period)
  for(let z=-tickCount;z<=tickCount;z++)box([z?.003:.006,.004,z%5?.163:.281],z?black:red,[z*period*.00024,.0295,0],slide)
  for(const d of [-1,1]){
   // Clamp only the bare ends, clear of the cover slip at both travel limits.
   box([.078,.0105,.45],black,[x+d*.687,-.75675,0])
   soft([.307,.043,.113],chrome,[x+d*.819,-.699,.079],undefined,.012)
   bolt([x+d*.922,-.6715,.079],undefined,.035,'y')
   box([.089,.0415,.687],steel,[x+d*.925,-.74125,-.208])
  }
  for(const [y,r,h,m] of [[-1.02525,.372,.1815,black],[-1.159,.395,.086,black],[-1.2295,.295,.055,steel],[-1.2775,.224,.041,marine]]){
   sleeve('y',.205,r,h,m,[x,y,0])
  }
  for(let j=0;j<36;j++){
   const a=tau*j/36
   box([.023,.074,.022],black,[x+.4*Math.sin(a),-1.159,.4*Math.cos(a)]).rotation.y=a
  }
  cyl('x',.029,.056,steel,[x+.42,-1.159,0])
  soft([.151,.098,.135],mint,[x+.5235,-1.159,0])
  for(const [y,r,h,m] of [[-1.608,.456,.116,deep],[-1.514,.392,.072,steel],[-1.4615,.293,.033,basic('#77eeff')]])cyl('y',r,h,m,[x,y,0])
  // Exact 120° rotation brings the selected barrel onto the central axis.
  turret.rotation.y=-index*tau/3
  const sockets=objectives.map((_,i)=>[.454*Math.sin(i*tau/3),.454*Math.cos(i*tau/3),.18])
  for(const [y,r,h,m] of [[0,.771,.143,deep],[-.099,.706,.055,chrome]]){
   const disk=new T.Shape()
   disk.absarc(0,0,r,0,tau,false)
   plate(disk,sockets,h,m,[0,y,0],turret)
  }
  ring('y',.749,.017,mint,[0,.067,0],turret)
  const barrels=[],lengths=[.933,1.087,1.229]
  for(let i=0;i<3;i++){
   const a=i*tau/3,[u,z]=sockets[i]
   const b=named(group([u,-.116,z],turret),'objective-'+objectives[i])
   b.rotation.y=a
   const len=lengths[i],stripe=[red,gold,blue][i]
   cyl('y',.217,.0905,black,[0,-.05575,0],b)
   fluted('y',.236,.116,silver,[0,-.159,0],b,26,steel)
   cyl('y',.185,.071,chrome,[0,-.2525,0],b)
   cyl('y',.189,.052,stripe,[0,-.314,0],b)
   cyl('y',.185,.019,chrome,[0,-.3495,0],b)
   cyl('y',.188,.226,deep,[0,-.472,0],b)
   cyl('y',.185,len-.7495,chrome,[0,-.585-(len-.7495)*.5,0],b)
   text(objectives[i]+'×',.204,.121,[0,-.47,.189],b)
   for(const h of [.625,.671])ring('y',.185,.008,steel,[0,-h,0],b)
   cyl('y',.107,.153,steel,[0,-len+.088,0],b,.187)
   cyl('y',.086,.024,black,[0,-len-.0005,0],b)
   cyl('y',.061,.009,lens,[0,-len-.017,0],b)
   k.bind(b,0,i);pack(b);barrels.push(b)
  }
  cyl('y',.116,.2235,black,[x,.88725,-.454],shell)
  cyl('y',.299,.1455,silver,[x,.84825,0],shell)
  ring('y',.302,.021,mint,[x,.865,0],shell)
  soft([1.059,.563,.72],white,[x+.027,1.193,-.366],shell,.14)
  cyl('y',.374,.662,enamel,[x,1.228,0],shell)
  cyl('y',.332,.214,marine,[x,1.579,0],shell)
  cyl('y',.251,.459,black,[x,1.861,0],shell)
  ring('y',.252,.016,gold,[x,1.766,0],shell)
  fluted('y',.341,.173,black,[x,2.062,0],shell,48)
  cyl('y',.325,.103,black,[x,2.192,0],shell,.386)
  cyl('y',.282,.015,lens,[x,2.249,0],shell)
  text('FN 18',.337,.117,[x,1.613,.345],shell)
  cyl('y',.379,.129,deep,[x,1.265,0],shell)
  text('10×',.277,.109,[x,1.265,.38],shell)
  const optic=named(group(),'transmission')
  const cut=mat('#46c6e5',.13,.24,.13)
  const noseY=turret.position.y+barrels[index].position.y-lengths[index]-.0215
  const sampleY=slide.position.y+.0315,gap=noseY-sampleY
  // Both cutaway ends meet the same sockets as the intact lens barrels.
  const tubeRadius=.291
  sleeve('y',.267,tubeRadius,1.481,cut,[x,1.516,0],optic)
  sleeve('y',.187,.196,.5775-noseY,cut,[x,(noseY+.5775)/2,0],optic)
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
  for(const y of [-1.206,-.189,.053,.867,1.536,2.08]){
   const outer=y<-.8?.205:y<.5775?.187:.267
   cyl('y',.168,.042,lens,[x,y,0],optic)
   sleeve('y',.168,outer,.029,steel,[x,y,0],optic)
  }
  pack(optic)
  for(const dx of [-.03,0,.03])k.rod([x+dx,-1.44,0],[x+dx,2.313,0],.008,basic('#51d8ff',.72),optic)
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
  pack(scope);pack(shell);pack(turret);pack(slide);pack()
  assemblies(k,['镜架与调焦机构','镜臂连接底座、载物台和镜筒。换高倍物镜后工作距离缩短，先留出玻片上方的空间。'],
   [turret,'物镜转盘','转盘每次转过 120°，让一支物镜对准照明轴。倍率越高，同一细节占据的视场比例越大。'],
   [barrels[index],'工作物镜','这支 '+objectives[index]+'× 物镜产生放大的中间像。样品向右移，倒像中的红色原点向左移。'],
   [slide,'测微标尺玻片','每相邻两条刻线相隔 '+period+' μm。用横跨视野的格数乘以格距，便能估算样品面直径。'],
   [[shell,optic,ray],'目镜与照明光路','光从下方穿过玻片。物镜先成像，10× 目镜再放大中间像，不能把两个倍数相加。'],
   [scope,'圆形视野','目镜视场数固定为 18 mm。样品面直径等于 18 mm 除以物镜倍数，换高倍后可见范围缩小。'])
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
