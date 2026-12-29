import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'

// All calculations use SI units. The 1× and 10× examples use the P6101B
// and P6139B tip impedances in the Tektronix ABCs of Probes primer, Table 1.1.
const resistors=[0,1e3,1e4,1e5,1e6],caps=[0,1e-10,1e-9,1e-8,1e-7,1e-6]
const loads=[null,[Infinity,0],[1e6,100e-12],[10e6,8e-12]]
const scales=[0,1e-4,1e-3,1e-2],divisions=[0,1,2,5,10]
const slots=[
 {name:'激励',options:['关','充电 5 V','从 5 V 放电','充电 2.5 V','方波 50 Hz','方波 500 Hz']},
 {name:'串联电阻',options:['空座','1 kΩ','10 kΩ','100 kΩ','1 MΩ']},
 {name:'并联电容',options:['空座','100 pF','1 nF','10 nF','100 nF','1 µF']},
 {name:'输出探头',options:['未接','理想探头','1× · 1 MΩ','10× · 10 MΩ']},
 {name:'每格时间',options:['自动','100 µs','1 ms','10 ms']},
 {name:'游标位置',options:divisions.map(n=>'第 '+n+' 格')}
]
export const lab={
 title:'RC 暂态与示波测量',
 intro:'比较黄色输入与青色输出。点右上旋钮调每格时间，下方旋钮移游标。换支探头，看看电路的响应会不会变。',
 rule:'信号源经电阻 R 接到输出端，电容 C 和探头从输出端并联到地。电阻电流 (Vin−V)/R 以流向输出端为正，分为探头电阻电流 V/Rp 和充放电电流 (C+Cp)dV/dt。输入恒定时，目标电压 V∞=Vin/(1+R/Rp)，时间常数 τ=(R∥Rp)(C+Cp)。从切换时刻算起，V(t)=V∞+(V₀−V∞)exp(−t/τ)。',
 limit:'理想源与示波器共地，输入参考通道无负载。充电从 0 V 开始。放电先将节点预充到 5 V，再把输入接地。方波在 0 与 5 V 间切换，占空比 50%，从周期稳态开始观察。理想探头不分流，1× 和 10× 探头分别并入 100 pF 和 8 pF，读数已按倍率换算。忽略带宽、引线电感及器件误差。白点用 5 秒回放一屏，虚线为固定游标。',
 source:['克莱姆森大学物理实验 223 · 双通道示波与 RC 充放电','https://science.clemson.edu/physics/labs/labs/223/rc/index.html'],
 slots,
 presets:[
  {name:'阶跃充电',values:[1,2,4,1,0,2]},
  {name:'预充放电',values:[2,2,4,1,0,2]},
  {name:'方波平滑',values:[5,2,4,1,0,1]},
  {name:'探头分压',values:[1,4,3,2,0,2]},
  {name:'小电容测量',values:[1,2,1,3,0,2]}
 ],solve,create
}

const time=t=>t===0?'0 s':t>=.999999?fmt(t)+' s':t>=.000999999?fmt(t*1e3)+' ms':t>=.000000999999?fmt(t*1e6)+' µs':fmt(t*1e9)+' ns'
const fmt=n=>Number(n.toPrecision(4))
const volt=v=>v>0&&v<.01?(v<1e-6?'≈0 V':fmt(1e3*v)+' mV'):Number(v.toFixed(3))+' V'
function current(i){
 const a=Math.abs(i)
 if(a<.5e-12)return '≈0 A'
 if(a>=.999999e-3)return fmt(i*1e3)+' mA'
 if(a>=.999999e-6)return fmt(i*1e6)+' µA'
 if(a>=.999999e-9)return fmt(i*1e9)+' nA'
 return fmt(i*1e12)+' pA'
}

// C is initially uncharged for rising edges, precharged (including the
// attached probe) for discharge. Repeated pulses start in periodic steady state.
export function circuit([signal,r,c,probe,scale,cursor]){
 if(!signal||!r||!c||!probe)return null
 const R=resistors[r],C=caps[c],[Rp,Cp]=loads[probe]
 const gain=1/(1+R/Rp),tau=R*gain*(C+Cp)
 const half=signal===4?.01:signal===5?.001:0
 const span=scales[scale]*10||(half?4*half:5*tau)
 const t=span*divisions[cursor]/10
 const supply=signal===2?0:signal===3?2.5:5
 const target=gain*supply
 const high=half?target/(1+Math.exp(-half/tau)):0
 const low=half?high*Math.exp(-half/tau):0
 const initial=half?low:signal===2?5:0
 function sample(at){
  // A cursor at a switching instant reads the right-hand limit of the current.
  const k=half?Math.floor(at/half+1e-12):0
  const falling=k%2===1,offset=at-k*half
  const dt=offset<half*1e-12?0:offset
  const vin=falling?0:supply
  const start=falling?high:initial
  // Avoid cancellation at the start of a rise and in the tail of a decay.
  const v=vin?start-(gain*vin-start)*Math.expm1(-dt/tau):start*Math.exp(-dt/tau)
  return {vin,v,i:(vin-v)/R}
 }
 return {R,C,Rp,Cp,tau,gain,half,span,t,initial,target,low,high,sample}
}

function solve(values){
 const q=circuit(values)
 if(!q){
  const missing=['激励关闭','缺少电阻','缺少电容','未接探头'].filter((_,i)=>!values[i])
  return {headline:missing.join('、'),detail:'本台需装好 R 和 C、打开激励并接入输出探头才触发测量。未测量不表示电压为零。',
   readings:['时间常数 τ',values[0]>=4?'输出峰峰值':'最终电压','游标电压','电阻电流'].map(s=>[s,'—'])}
 }
 const {t,tau,span,target,half,low,high,sample}=q
 const {vin,v,i}=sample(t)
 const readings=[['时间常数 τ',time(tau)],half?['输出峰峰值',volt(high-low)]:['最终电压',volt(target)],
  ['游标 '+time(t),volt(v)],['电阻电流',current(i)]]
 const headline=half?'输出范围 '+volt(low)+' 至 '+volt(high):values[0]===2?'从 5 V 向地放电':'向 '+volt(target)+' 充电'
 const detail='每格 '+time(span/10)+'，游标处输入 '+volt(vin)+'。'+
  (half?'峰峰值按完整周期计算，边沿处电流取切换后的值。':values[4]?'一屏十格，游标位于第 '+divisions[values[5]]+' 格。':'第 2 格是 τ，第 10 格是 5τ。')+
  (values[3]>1?'读数是串联电阻的电流，探头另有分流。':'')+
  (span< (half?2*half:tau)?'当前屏宽过短，试试自动时基。':span>100*tau?half?'每次跳变很短，输入与输出线可能重合。':'曲线变化集中在左端，试试自动时基。':'')
 return {headline,detail,readings}
}

// Draw the graticule and calibrated traces once per assembly. Each half-cycle
// has its own samples concentrated near the edge even when τ ≪ time/div.
const gold='#ffbe52',teal='#4fffea',panel='#071f30'
const plot={left:79,right:1179,top:84,bottom:424,width:1240,height:536}
function face(g,q){
 const {left,right,top,bottom,width,height}=plot
 const x=t=>left+(right-left)*t/q.span,y=v=>bottom-v*(bottom-top)/5
 const text=(s,X,Y,c,size=36,align='left')=>{
  g.font='bold '+size+'px sans-serif';g.fillStyle=c;g.textAlign=align;g.fillText(s,X,Y)
 }
 const line=(a,b,c,d,color,w=2)=>{
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()
 }
 g.fillStyle=panel;g.fillRect(0,0,width,height)
 text('IN  输入',left,52,gold)
 text('OUT  输出',294,52,teal)
 text('1 V / 格',right,52,'#c6def0',35,'right')
 for(let i=0;i<=10;i++)line(left+i*110,top,left+i*110,bottom,'#305368')
 for(let i=0;i<=5;i++){
  line(left,y(i),right,y(i),'#305368')
  text(String(i),54,y(i)+11,'#acccda',33,'right')
 }
 if(!q){
  text('等待接入',width/2,276,'#c1dae8',55,'center')
  return
 }
 const {span,tau,t,half,sample}=q
 const count=half?Math.ceil(span/half-1e-12):1
 for(const input of [true,false]){
  // Keep a gold outline when the two curves coincide. The longest manual
  // time base can show 50 cycles in one sweep.
  g.lineJoin='round';g.strokeStyle=input?gold:teal;g.lineWidth=(input?12:7)*(count>50?.45:1);g.beginPath()
  for(let j=0;j<count;j++){
   const a=j*half,b=half?Math.min(a+half,span):span
   if(input){
    const Y=y(sample(a).vin)
    g.lineTo(x(a),Y);g.lineTo(x(b),Y)
   }else{
    const range=Math.min(14*tau,b-a)
    for(let i=0;i<=80;i++){
     const now=a+range*i/80
     g.lineTo(x(now),y(sample(now).v))
    }
    g.lineTo(x(b),y(sample(b).v))
   }
  }
  if(input&&half)g.lineTo(right,y(sample(span).vin))
  g.stroke()
 }
 g.setLineDash([12,9]);line(x(t),top-9,x(t),bottom+9,'#fff5cc',4);g.setLineDash([])
 g.fillStyle=gold;g.beginPath();g.arc(x(t),y(sample(t).vin),10,0,Math.PI*2);g.fill()
 text(time(span/10)+' / 格',left,501,'#c6def0')
 text('t = '+time(t),620,501,'#fff5cc',36,'center')
 text(volt(sample(t).v),right,501,teal,40,'right')
}

function create(values){
 const q=circuit(values)
 const {root,group,mesh,soft,box,mat,basic,cyl}=makeKit()
 const ink=mat('#112f45'),steel=mat('#b8cdda',1,.68,.25),pearl=mat('#d8e7ec')
 const blue=mat('#116197'),aqua=mat('#08a99b'),brass=mat('#ecb55b',1,.6,.32)
 const dark=mat('#122433'),glow=basic(teal),lamp=basic(gold)
 function control(name,index,pos){
  const g=group(pos);g.name=name;g.userData.slot=index;return g
 }
 function front(x,y,z,r,d,m,g){
  const o=cyl(r,r,d,m,[x,y,z],g);o.rotation.x=Math.PI/2
  return o
 }
 // The dial ticks and painted resistor bands have a common finish. Keep
 // the metal caps separate, and keep each combined mesh on its own control.
 function painted(parent,items,name){
  const finish=items[0].material.clone()
  finish.vertexColors=true
  finish.color.set(0xffffff)
  const shapes=items.map(o=>{
   o.updateMatrix()
   const g=o.geometry.clone().applyMatrix4(o.matrix)
   const tint=new T.BufferAttribute(new Float32Array(3*g.attributes.position.count),3)
   for(let i=0;i<tint.count;i++)o.material.color.toArray(tint.array,3*i)
   o.removeFromParent()
   return g.setAttribute('color',tint)
  })
  mesh(mergeGeometries(shapes),finish,[0,0,0],parent).name=name
 }
 function copies(parent,geometry,paint,points){
  const batch=new T.InstancedMesh(geometry,paint,points.length),matrix=new T.Matrix4()
  points.forEach((p,i)=>batch.setMatrixAt(i,matrix.makeTranslation(...p)))
  parent.add(batch)
 }
 function panelText(g,pos,w,h,label,color){
  if(typeof document==='undefined')return
  const m=basic('#ffffff')
  m.map=texture(350,64,(ctx,W,H)=>{
   ctx.fillStyle=panel;ctx.fillRect(0,0,W,H);ctx.fillStyle=color
   ctx.font='bold 49px sans-serif';ctx.textAlign='center';ctx.fillText(label,W/2,50,W-14)
  })
  mesh(new T.PlaneGeometry(w,h),m,pos,g)
 }
 // Straight end sections keep the contact faces flush with the sockets.
 function cable(parent,points,radius,material,name){
  const [a,b,c,d,e,f]=points.map(p=>new T.Vector3(...p)),path=new T.CurvePath()
  path.add(new T.LineCurve3(a,b))
  path.add(new T.CubicBezierCurve3(b,c,d,e))
  path.add(new T.LineCurve3(e,f))
  mesh(new T.TubeGeometry(path,32,radius,12),material,[0,0,0],parent).name=name
 }
 // Screen, case, rear vents and the two time controls.
 soft([7.48,2.8,.96],ink,[0,.79,-.94],root,.14).name='示波器外壳'
 soft([7.36,2.68,.08],pearl,[0,.79,-.42],root,.038)
 soft([5.94,2.57,.06],dark,[-.61,.79,-.35],root,.029)
 const screen=control('示波屏',4,[-.61,.79,-.315])
 const surface=basic(panel)
 if(typeof document!=='undefined'){
  surface.map=texture(plot.width,plot.height,g=>face(g,q))
  surface.color.set('#ffffff')
 }
 const w=5.78,h=2.48
 mesh(new T.PlaneGeometry(w,h),surface,[0,0,0],screen).name='屏面'
 let update=()=>{}
 if(q){
  const dot=front(0,0,.028,.059,.01,basic('#ffffff'),screen)
  dot.name='回放点'
  const sweep=box([.012,h*(plot.bottom-plot.top)/plot.height,.004],basic('#bbfff1',.53),[0,h*(.5-(plot.top+plot.bottom)/(2*plot.height)),.01],screen)
  sweep.name='扫描线'
  update=elapsed=>{
   const p=(elapsed%5)/5,v=q.sample(q.span*p).v
   const x=w*((plot.left+p*(plot.right-plot.left))/plot.width-.5)
   const y=h*(.5-(plot.bottom-v*(plot.bottom-plot.top)/5)/plot.height)
   dot.position.set(x,y,.028);sweep.position.x=x
  }
 }
 const vents=[]
 for(const side of [-1,1]){
  soft([.48,.85,.54],steel,[side*2.99,-1.035,-.94],root,.07)
  copies(root,new T.CylinderGeometry(.064,.064,.024,32).rotateX(Math.PI/2),steel,
   [-.33,1.91].map(y=>[side*3.44,y,-1.432]))
  for(let i=0;i<10;i++){
   const x=side*(1.03+.209*i)
   // Fold each louvre out from the rear face, leaving a side opening.
   vents.push(new T.Shape([[-.045,0],[-.022,0],[.009,.037],[.059,.037],[.059,.055],[0,.055]]
    .map(([dx,d])=>new T.Vector2(x+side*dx,d))))
  }
 }
 mesh(new T.ExtrudeGeometry(vents,{depth:1.16,bevelEnabled:false}).rotateX(-Math.PI/2),dark,[0,.18,-1.42])
 for(const index of [4,5]){
  const dial=control(index===4?'时基旋钮':'游标旋钮',index,[2.96,index===4?1.48:.52,-.38])
  panelText(dial,[0,.486,.003],.96,.137,index===4?'每格时间':'游标位置',index===4?teal:gold)
  const ticks=[front(0,0,.048,.344,.096,ink,dial)]
  const tick=new T.CylinderGeometry(.025,.025,.026,24).rotateX(Math.PI/2)
  front(0,0,.156,.281,.12,steel,dial)
  front(0,0,.229,.246,.026,dark,dial)
  const max=slots[index].options.length-1
  for(let i=0;i<=max;i++){
   const a=(i/max-.5)*Math.PI*1.4,x=Math.sin(a),y=Math.cos(a)
   ticks.push(mesh(tick,i===values[index]?aqua:ink,[.386*x,.386*y,.013],dial))
   if(i===values[index]){
    const pointer=box([.042,.217,.015],index===4?glow:lamp,[.1085*x,.1085*y,.2495],dial)
    pointer.rotation.z=-a
   }
  }
  painted(dial,ticks,'档位刻度')
 }
 // Low board. Component terminals end on the copper pads. The coaxial
 // socket's sleeve returns through the common plane, below the signal tracks.
 soft([7.83,.22,2.96],ink,[0,-1.81,0],root,.068)
 soft([7.86,.24,2.94],blue,[0,-1.58,0],root,.072).name='线路板'
 const feet=[]
 for(const x of [-3.41,3.41])for(const z of [-1.17,1.17]){
  feet.push([x,-1.98,z])
  cyl(.079,.079,.022,steel,[x,-1.449,z])
  box([.108,.006,.019],dark,[x,-1.435,z])
 }
 copies(root,new T.CylinderGeometry(.193,.184,.12,48),dark,feet)
 const Z=.48,tracks=group()
 tracks.name='铜箔'
 // Cut each pad and its .048-wide trace from a single copper outline.
 // The arc leaves exactly one chord for the trace, without a buried seam.
 const foil=shape=>mesh(new T.ExtrudeGeometry(shape,{depth:.01,bevelEnabled:false,curveSegments:32}),
  brass,[0,-1.45,0],tracks).rotation.x=Math.PI/2
 function pad(x,heading,r=.144,path=new T.Shape()){
  const a=Math.asin(.024/r)
  return path.absarc(x,Z,r,heading+a,heading+2*Math.PI-a,false)
 }
 const input=pad(-1.82,Math.PI)
 input.lineTo(-2.41,Z+.024).lineTo(-2.44,Z+.054).lineTo(-2.536,Z+.054)
  .lineTo(-2.536,Z-.054).lineTo(-2.44,Z-.054).lineTo(-2.41,Z-.024)
 const output=pad(-.18,0)
 output.lineTo(.136,Z-.024).lineTo(.136,-.014).lineTo(.184,-.014).lineTo(.184,Z-.024)
 const bridge=new T.Shape()
 bridge.moveTo(.136,-.014).lineTo(.136,-.062).lineTo(2.854,-.062).lineTo(2.854,-.014)
 foil([input,pad(.6,Math.PI,.144,output),bridge,
  pad(2.83,-Math.PI/2,.231).lineTo(2.806,-.014).lineTo(2.854,-.014),
  pad(1.22,Math.PI/2).lineTo(1.244,1.11).lineTo(1.196,1.11)])
 const ground=new T.Shape()
 ground.moveTo(-3.014,1.11).lineTo(-3.014,.96).lineTo(-3.044,.93).lineTo(-3.044,.849)
  .lineTo(-2.936,.849).lineTo(-2.936,.93).lineTo(-2.966,.96).lineTo(-2.966,1.11)
 foil(ground)
 box([4.258,.01,.048],brass,[-.885,-1.455,1.134],tracks)
 const xx=[-2.99,-1,.91,2.83]
 for(const [i,x] of xx.entries()){
  // The upper PCB and the lower tray have different front edges. Seat
  // both spacers on flat areas, clear of the rounded seam between them.
  const tag=control('铭牌'+i,i,[x,-1.659,1.525])
  box([1.55,.078,.025],ink,[0,.079,-.0425],tag)
  box([1.55,.072,.015],ink,[0,-.151,-.0375],tag)
  box([1.702,.378,.029],dark,[0,0,-.0155],tag)
  const label=['IN  ','R  ','C  ','OUT  '][i]+slots[i].options[values[i]]
  panelText(tag,[0,0,0],1.65,.302,label,i===0?gold:i===3?teal:'#e6effd')
 }
 const gen=control('信号源',0,[xx[0],-1.09,Z])
 // Both widened contacts meet the flat underside, inside the corner fillet
 // and clear of the insulating mounting pad.
 box([.88,.01,.71],ink,[0,-.365,0],gen)
 soft([1.19,.72,.99],pearl,[0,0,0],gen,.06)
 soft([1.04,.55,.04],ink,[0,0,.515],gen,.019)
 front(.261,0,.59,.192,.11,blue,gen)
 front(.261,0,.659,.152,.028,steel,gen)
 const a=values[0]*Math.PI/3
 box([.03,.135,.012],ink,[.261+.0675*Math.sin(a),.0675*Math.cos(a),.679],gen).rotation.z=-a
 copies(gen,new T.CylinderGeometry(.034,.034,.024,24).rotateX(Math.PI/2),values[0]?lamp:blue,
  [0,1,2].map(i=>[-.334+i*.111,.061,.547]))
 box([.35,.079,.016],values[0]?glow:dark,[-.22,-.091,.543],gen)
 const res=control('串联电阻',1,[-1,-1.46,Z]),cap=control('输出电容',2,[.91,-1.46,Z])
 for(const [g,d,slot] of [[res,.82,1],[cap,.31,2]])for(const sign of [-1,1]){
  const x=sign*d
  cyl(.126,.126,.082,brass,[x,.051,0],g)
  cyl(.095,.095,.044,dark,[x,.114,0],g)
  if(values[slot]){
   if(slot===1){
    cable(g,[[x,.136,0],[x,.34,0],[x,.417,0],[sign*.757,.48,0],[sign*.68,.48,0],[sign*.497,.48,0]],.029,steel,'电阻引脚')
   }else cyl(.034,.034,.115,steel,[x,.1935,0],g)
  }
 }
 if(values[1]){
  const bands=['#71300d','#131921',['','#bf2520','#fd832d','#ffd620','#16904c'][values[1]],brass]
  const paint=[]
  const body=(x,d,r,m)=>{const o=cyl(r,r,d,m,[x,.48,0],res);o.rotation.z=Math.PI/2;return o}
  let left=-.497
  for(const [i,right] of [-.338,-.176,-.014,.273].entries()){
   paint.push(body((left+right)/2,right-left,.177,pearl))
   const stripe=body(right+.036,.072,.18,bands[i])
   if(bands[i]!==brass)paint.push(stripe)
   left=right+.072
  }
  painted(res,paint,'电阻色环与瓷芯')
  body((left+.497)/2,.497-left,.177,pearl)
 }
 if(values[2]){
  soft([1.019,.568,.508],aqua,[0,.535,0],cap,.07)
  panelText(cap,[0,.535,.258],.78,.16,slots[2].options[values[2]],teal)
 }
 const jack=control('探头座',3,[xx[3],-1.46,Z])
 cyl(.211,.211,.126,steel,[0,.073,0],jack)
 cyl(.156,.156,.044,dark,[0,.158,0],jack)
 const bnc=control('探头接口',3,[xx[3],-.197,-.38])
 front(0,0,.064,.178,.128,steel,bnc)
 front(0,0,.143,.125,.03,ink,bnc)
 if(values[3]){
  cyl(.061,.061,.145,brass,[0,.2525,0],jack)
  cyl(.139,.081,.24,ink,[0,.445,0],jack)
  cyl(.209,.209,.066,aqua,[0,.598,0],jack)
  cyl(.13,.13,.282,ink,[0,.772,0],jack)
  for(let i=0;i<3;i++)cyl(.103,.103,.041,i<values[3]?glow:dark,[0,.9335+i*.041,0],jack)
  cable(jack,[[0,1.036,0],[0,1.066,0],[0,1.22,0],[0,1.263,-.24],[0,1.263,-.46],[0,1.263,-.702]],.061,dark,'探头线')
 }
 update(0)
 return {root,update,duration:q?Infinity:0}
}
