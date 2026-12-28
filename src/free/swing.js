import * as T from 'three'
import {makeKit} from '../primitives.js'
import {named,rad,workshop} from '../instrument-parts.js'

const lengths=[0,50,64,81,96,99,100],angles=[-5,-10,-20,-30,-35,5,10,20,30,35]
const masses=[50,100,200],gravity=[9.8,4.9,2.45,19.6],targets=[1,5,10,20]
const cm=n=>n?n+' cm':'卸下摆组'
const label=a=>(a<0?'左偏':'右偏')+Math.abs(a)+'°'
const slots=[
 {name:'左摆长度',options:lengths.map(cm)},
 {name:'右摆长度',options:lengths.map(cm)},
 {name:'左摆起点',options:angles.map(label)},
 {name:'右摆起点',options:angles.map(label)},
 {name:'右球质量',options:masses.map(n=>n+' g')},
 {name:'重力加速度',options:gravity.map(n=>n+' m/s²')},
 {name:'计时往返',options:targets.map(n=>n+' 次')}
]

// From energy conservation use sin(theta/2) = k sin(phi). Integrating
// dt / sqrt(L/g) = dphi / sqrt(1 - k² sin²(phi)) removes the singularity
// at the turning point. Both timers and the animation use this same clock.
function quarterTurn(amplitude){
 const steps=256,h=Math.PI/(2*steps),k=Math.sin(amplitude*rad/2)
 const rate=phi=>1/Math.sqrt(1-(k*Math.sin(phi))**2)
 const times=new Float64Array(steps+1)
 for(let i=0;i<steps;i++){
  times[i+1]=times[i]+h*(rate(i*h)+4*rate((i+.5)*h)+rate((i+1)*h))/6
 }
 const end=times[steps]
 function angle(cycles){
  // Reflect a centre-to-endpoint table over each successive quarter.
  const q=4*(cycles%1),t=Math.abs(Math.abs(q-2)-1)*end
  let lo=0,hi=steps
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(times[mid]<t)lo=mid
   else hi=mid
  }
  const phi=h*(lo+(t-times[lo])/(times[hi]-times[lo]))
  return (q>1&&q<3?-2:2)*Math.asin(k*Math.sin(phi))
 }
 return {end,angle}
}
const turns=angles.map(quarterTurn)
function measure([a,b,c,d,m,g,n]){
 const target=targets[n],acceleration=gravity[g]
 function pendulum(length,angle,mass){
  const L=lengths[length]/100,start=angles[angle],turn=turns[angle]
  const period=4*turn.end*Math.sqrt(L/acceleration)
  const height=L*(1-Math.cos(start*rad)),speed=Math.sqrt(2*acceleration*height)
  return {length:lengths[length],start,period,angle:turn.angle,stop:target*period,
   height,speed,mass,energy:mass*acceleration*height} // grams × m²/s² = mJ
 }
 return {left:pendulum(a,c,100),right:pendulum(b,d,masses[m]),target,acceleration}
}
function solve(values){
 const {left,right,target}=measure(values)
 const time=(t,digits)=>t?t.toFixed(digits)+' s':'—'
 const readings=[['左摆周期',time(left.period,4)],['右摆周期',time(right.period,4)],
  ['左表终值',time(left.stop,2)],['右表终值',time(right.stop,2)]]
 if(!left.length&&!right.length)return {readings,headline:'等待挂摆',detail:'选择左摆或右摆的长度，装上摆线和摆球。两组可独立使用。'}
 const dt=right.stop-left.stop
 const result=dt===0?(left.start===right.start?'同向摆动':'反向摆动')+'，两表同时停':
  (dt>0?'左':'右')+(Math.abs(dt)<.0005?'表先停，时差小于 0.001 s':'表早停 '+time(Math.abs(dt),3))
 const headline='往返 '+target+' 次 · '+(left.length&&right.length?result:left.length?'只计左摆':'只计右摆')
 const sample=right.length?right:left
 const detail=(right.length?'右':'左')+'球从最低点上方 '+(100*sample.height).toFixed(2)+' cm 处静止释放。经过最低点时，速率为 '+sample.speed.toFixed(3)+' m/s，动能为 '+sample.energy.toFixed(2)+' mJ。'
 return {readings,headline,detail}
}
export const lab={
 title:'单摆与计时',
 clockScale:1,
 intro:'橙色左摆配 100 g 球，青色右摆可以换球。切到正面看两摆同时松开。每次回到出发端，横梁上的计数加一。各表达到目标次数就停表，先到的摆仍继续摆动，直到演示结束。',
 rule:'摆长从悬点量到球心。摆角小时，周期约为 2π√(摆长÷重力加速度)，摆长用米。摆角增大，实际周期会比这个估计长。这里用重力沿圆弧的分力计算摆动。摆球降到最低点时，失去的重力势能全部转化为动能。1000 mJ 等于 1 J。',
 limit:'把球当作质点，细线无质量且不伸长。忽略阻力、支架振动及两摆间的影响。上弧尺每小格 5°，负号表示左偏。下弧尺的彩色段标出摆线转过的角度范围。横梁按模拟时间计时，下方预报终值。周期、停表时差和终值分别由未取整结果四舍五入到 4、3、2 位小数。',
 source:['罗斯霍曼理工学院《物理实验手册》第 3 章 · 单摆的速率与周期','https://www.rose-hulman.edu/Class/phao/PH/JOW/Ph113%20Labs/Physics_lab_manual/chapter_3/pendulum/pendulum.html'],
 slots,presets:[
  {name:'双摆计时',values:[2,6,2,8,1,0,1]},
  {name:'等长不同角',values:[6,6,0,4,1,0,2]},
  {name:'轻重对照',values:[3,3,3,3,2,0,1]},
  {name:'弱重力',values:[4,6,2,7,0,2,1]},
  {name:'空台',values:[0,0,0,0,0,0,0]}
 ],
 solve,create
}

const unit=.0265,pivot=1.465,depth=.36,deck=-1.65,span=1.925
const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]
// One instanced LED bank per clock. Integer completed oscillations and
// hundredths of a second are recomputed from time on replay or seeking.
function timer(group,light,period,target){
 const display=new T.InstancedMesh(new T.BoxGeometry(.128,.031,.012),light,43)
 display.frustumCulled=false
 group.add(display)
 const matrix=new T.Matrix4()
 let last=-1
 const segments=[[0,.156],[.083,.078],[.083,-.078],[0,-.156],[-.083,-.078],[-.083,.078],[0,0]]
 function set(t){
  const count=Math.min(target,Math.floor(t/period+1e-10))
  const ticks=Math.round(100*Math.min(t,target*period))
  const value=count*10000+ticks
  if(last===value)return
  last=value
  const codes=String(value).padStart(6,'0')
  let j=0
  for(const [i,x] of [-1.131,-.865,-.083,.183,.567,.833].entries()){
   const mask=digits[Number(codes[i])]
   for(let s=0;s<7;s++)if(mask&(1<<s)){
    const [dx,dy]=segments[s]
    matrix.makeRotationZ(dx?Math.PI/2:0).setPosition(x+dx,dy,.008)
    display.setMatrixAt(j++,matrix)
   }
  }
  matrix.makeScale(.325,1.36,1).setPosition(.375,-.146,.008)
  display.setMatrixAt(j++,matrix)
  display.count=j
  display.instanceMatrix.needsUpdate=true
  display.boundingSphere=null
 }
 return set
}
function create(values){
 const {left,right,target,acceleration}=measure(values)
 const k=makeKit(),{root}=k
 const {group,mesh,box,soft,mat,basic,shape,text,ring,cyl,sleeve,bolt,pack,steel,chrome,gold,rubber,marine,white}=workshop(k)
 const tag=(node,slot)=>{node.userData.slot=slot;return node}
 const navy=mat('#123650',1,.44,.29),slate=mat('#224965',1,.46,.33),screen=mat('#091b29',1,.05,.46)
 const warm=mat('#f66b20',1,.32,.23),cool=mat('#00a595',1,.32,.21)
 const amber=basic('#ffae50'),aqua=basic('#57fce4'),pale=basic('#b5dae7'),ink=mat('#172333')
 const sides=[-1,1],frame=group(),top=1.68
 named(soft([8.16,.50,1.90],navy,[0,deck-.31,0],frame,.085),'底座')
 named(soft([8.04,.06,1.82],marine,[0,deck-.03,0],frame,.029),'台面')
 named(soft([8.07,.638,.76],navy,[0,top+.319,-.268],frame,.073),'横梁')
 for(const s of sides){
  const x=3.775*s
  for(const d of sides)cyl('y',.145,.095,rubber,[s*3.672,deck-.6075,d*.693],frame)
  cyl('y',.096,top-deck,chrome,[x,(top+deck)/2,-.286],frame)
  for(const dir of sides){
   const y=dir<0?deck:top
   sleeve('y',.097,.187,.136,slate,[x,y-dir*.068,-.286],frame)
   sleeve('y',.097,.139,.197,marine,[x,y-dir*.2345,-.286],frame)
   ring('y',.151,.012,gold,[x,y-dir*.245,-.286],frame)
  }
  bolt([x,2,.112],frame,.071)
 }
 pack(frame)
 const goal=tag(group([0,2,.112]),6)
 soft([.824,.447,.05],slate,[0,0,.025],goal,.024)
 text(target+' 次',.704,.251,[0,0,.055],goal)
 const captions=[left.length?'左 '+cm(left.length):'挂左摆',right.length?'右 '+cm(right.length):'挂右摆',
  '左摆 '+left.start+'°','右摆 '+right.start+'°',right.mass+' g','g '+acceleration,target+' 次']
 for(const [i,caption] of captions.entries()){
  const plate=tag(named(group([(i-3)*1.128,deck-.308,.95]),slots[i].name),i)
  soft([1.055,.416,.056],i<5?(i===0||i===2?warm:cool):slate,[0,0,.028],plate,.028)
  soft([1.015,.371,.022],screen,[0,0,.067],plate,.011)
  text(caption,.92,.221,[0,0,.082],plate)
 }
 function side(i,m){
  const x=i?span:-span,tone=i?cool:warm,light=i?aqua:amber,title=i?'右':'左'
  const r=m.length*unit,track=r+.32,max=Math.abs(m.start)
  const clock=tag(named(group([x+Math.sign(x)*.046,2,.112]),title+'表'),6)
  soft([2.917,.536,.074],slate,[0,0,.037],clock,.037)
  soft([2.818,.459,.03],screen,[0,0,.089],clock,.015)
  const window=group([0,0,.104],clock)
  let tick
  if(m.length){
   text('次',.239,.218,[-.535,0,.005],window)
   text('s',.135,.292,[1.143,-.012,.005],window)
   tick=timer(window,light,m.period,target)
  }else text(title+'摆未挂',1.21,.265,[0,0,.005],window)
  const rail=tag(group([x,pivot,0]),i)
  const bottom=deck+.088,middle=(top+bottom)/2-pivot
  soft([.228,top-bottom,.146],slate,[0,middle,-.224],rail,.026)
  soft([.154,top-bottom-.055,.018],steel,[0,middle,-.142],rail,.009)
  for(let n=40;n<=110;n+=2)if(!m.length||Math.abs(n*unit-track)>.08){
   box([n%10?.07:.14,.012,.008],navy,[n%10?.036:0,-unit*n,-.129],rail)
  }
  if(m.length)for(const y of [.747,track]){
   box([.122,.098,.008],slate,[0,-y,-.129],rail)
  }
  cyl('z',.170,.109,slate,[0,0,-.0785],rail)
  cyl('z',.115,.242,steel,[0,0,.097],rail)
  cyl('z',.15,.103,tone,[0,0,.2695],rail)
  ring('z',.184,.014,gold,[0,0,-.053],rail)
  soft([.47,.088,.32],navy,[0,deck-pivot+.044,-.224],rail,.026)
  pack(rail)
  if(!m.length)return ()=>{}
  // Keep the arc visible below the bob even for a short 5° swing.
  const dial=tag(named(group([x,pivot,0]),title+'弧尺'),i+2)
  function band(radius,width,degrees,z,thickness,material){
   const curve=new T.Shape(),a=(-90-degrees)*rad,b=(-90+degrees)*rad
   curve.absarc(0,0,radius+width/2,a,b,false)
   curve.absarc(0,0,radius-width/2,b,a,true)
   curve.closePath()
   return shape(curve,thickness,material,[0,0,z],dial,0)
  }
  function mark(radius,angle,w,h,z,material){
   const a=angle*rad
   const o=box([w,h,.014],material,[radius*Math.sin(a),-radius*Math.cos(a),z],dial)
   o.rotation.z=a
   return o
  }
  band(.747,.354,43,-.071,.108,navy)
  band(.887,.024,41,-.010,.014,tone)
  band(track,.116,37,-.071,.108,slate)
  named(band(track,.059,max,-.010,.014,light),title+'轨迹')
  for(let a=-35;a<=35;a+=5){
   const major=a%10===0
   mark(major?.644:.616,a,major?.023:.012,major?.116:.06,-.010,major?white:pale)
   if(a%15===0)text(a+'',.219,.154,[.788*Math.sin(a*rad),-.788*Math.cos(a*rad),-.007],dial)
  }
  for(const s of sides)mark(track,s*max,.042,.182,.004,light)
  mark(track,0,.026,.154,.004,white)
  pack(dial)
  const arm=tag(named(group([x,pivot,depth]),title+'摆'),i)
  cyl('z',.132,.119,navy,[0,0,.0205],arm)
  ring('z',.107,.013,chrome,[0,0,.093],arm)
  cyl('z',.080,.037,gold,[0,0,.0985],arm,.071,6)
  bolt([0,0,.117],arm,.044)
  const neck=.305,drop=.132
  named(cyl('y',.023,r-drop-neck,ink,[0,-(r+drop-neck)/2,0],arm),title+'摆线')
  for(let j=0;j<3;j++)sleeve('y',.0231,.034,.042,j===1?gold:tone,[0,-.163-j*.043,0],arm)
  const bob=tag(named(group([0,-r,0],arm),title+'球'),i?4:0)
  const radius=.245,cap=.236,edge=Math.sqrt(radius**2-cap**2)
  const cut=Math.acos(cap/radius)
  mesh(new T.SphereGeometry(radius,64,40,0,Math.PI*2,cut,Math.PI-cut),tone,[0,0,0],bob)
  cyl('y',edge,neck-cap,chrome,[0,(cap+neck)/2,0],bob,.043)
  sleeve('y',radius,.257,.052,navy,[0,0,0],bob)
  ring('y',.263,.006,chrome,[0,0,0],bob)
  const bands=Math.log2(m.mass/50)+1
  for(let j=0;j<bands;j++){
   const y=.054+j*.028
   ring('y',Math.sqrt((radius+.009)**2-y*y),.009,gold,[0,y,0],bob)
  }
  pack(bob)
  pack(arm)
  return t=>{
   arm.rotation.z=m.angle(t/m.period)
   tick(t)
  }
 }
 const a=side(0,left),b=side(1,right),duration=Math.max(left.stop,right.stop)
 function update(t){
  const seconds=Math.min(t,duration)
  a(seconds)
  b(seconds)
 }
 update(0)
 return {root,update,duration}
}
