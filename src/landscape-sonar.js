import * as T from 'three'
import {unit} from './workshop-units.js'
import {terrain,vessel,parameter as p,preset as test,reading as read,camera as lens,pal as C,PI,X,Y,Z,clamp} from './landscape-kit.js'
import {panel,type} from './element-tools.js'

export function sounding([ms,c,draft]){
 const range=ms*c/2000
 return {range,totalRange:2*range,depth:draft+range,oneWay:ms*.5}
}
function build(k,vs){
 const [ms,c,draft]=vs,a=sounding(vs)
 const w=terrain(k,11.26,6.919),s=.0255
 const {group,box,rod,soft,drum,ball,torus,display,tag,floor}=w
 const y=4.882,x=-1.735,z=.424,seaY=y-a.depth*s,transY=y-draft*s
 const ship=vessel(w,[x,y,z],floor,C.orange)
 unit(ship,'测深船','船体提供海面基准，探头安装在船底下方。计算全水深时还要补上探头的入水深度。')
 const hullScale=.52
 ship.scale.set(1.35,hullScale,1.31)
 k.bind(ship,2,draft===12?6:draft+1)
 const sounder=group([x,transY,z]);sounder.name='acoustic centre'
 unit(sounder,'声学探头','黄面是发射和接收的起点。改变入水深度会改变海面到探头的距离。')
 const mount=draft*s-.189*hullScale
 // Keep the yellow radiating surface at the acoustic origin. The stem
 // telescopes between the back of the transducer and the hull flange.
 drum([0,mount-.004,0],.13,.008,C.steel,sounder)
 rod([0,.041,0],[0,mount-.008,0],.079,C.navy,sounder)
 drum([0,.024,0],.158,.034,C.steel,sounder)
 drum([0,.0035,0],.122,.007,C.lemon,sounder)
 for(let j=0;j<8;j++){
  const a=j*PI/4
  drum([.139*Math.cos(a),.004,.139*Math.sin(a)],.009,.006,C.silver,sounder,Y,6)
 }
 const ridge=group([0,seaY,0]);ridge.name='terrain surface'
 unit(ridge,'海底与反射点','竖直下行的声波在水平海底反射。这里把反射点定位在探头正下方。')
 // Stack contiguous strata from the reflection plane to the top of the
 // podium instead of drawing overlapping slabs inside a single solid.
 const deck=.008,thickness=(seaY-deck)/6
 const layer=(top,bottom,color)=>box([0,-(top+bottom)/2,0],[10.796,bottom-top,5.192],color,ridge)
 let level=Math.min(thickness*.59,.086)
 layer(0,level,'#d8ab76')
 for(let i=1;i<6;i++){
  layer(level,thickness*(i-.139),'#ad7656')
  level=thickness*(i+.139)
  layer(thickness*(i-.139),level,i%2?'#724f58':'#cb9265')
 }
 layer(level,seaY-deck,'#ad7656')
 const pool=group()
 unit(pool,'海水与海面','本实验假设水中声速均匀且恒定，按海面到反射点之间的高度差定义水深。')
 k.box([10.773,y-seaY-.019,5.193],k.mat('#1482dc',.234,.063,.12),[0,(y+seaY-.019)/2,0],pool)
 k.box([10.78,.019,5.201],k.mat('#04ccec',.46,.065,.139),[0,y-.0095,0],pool)
 const drops=group([0,y,0],pool)
 for(let j=0;j<86;j++){
  const i=j*.189
  const u=5.046*Math.sin(i*15.96),v=2.39*Math.sin(i*8.945)
  if(Math.abs(u-x)<1.93&&Math.abs(v-z)<.57)continue
  box([u,.0065,v],[.089+.272*(j%5)*.23,.013,.027],j%4?'#83ebfa':C.snow,drops,undefined,'light')
 }
 for(const side of [-1,1])rod([side*5.36,y,-2.574],[side*5.36,y,2.57],.021,C.teal,pool)
 for(let j=0;j<5;j++){
  const u=[-4.68,-3.82,.66,3.76,4.563][j],v=-1.185+.311*j
  for(let i=0;i<7;i++){
   const size=.246+.168*Math.sin(i*.411+j)**2
   ball([u+.297*Math.sin(i*11),.142+.142*Math.sin(i*j+2),v+.361*Math.cos(i*15)],[size,size*.77,size],i%2?C.rock:'#597096',ridge)
  }
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const A=[u+side*.257,.238,v+.449],B=[u+side*.302+.139*Math.sin(i*7),.362+.109*i,v+.711+i*.063]
   rod(A,B,.029,i%2?C.teal:C.leaf,ridge)
   ball(B,[.059,.123,.054],i%2?C.leaf:C.green,ridge)
  }
 }
 // Stagger the lanes so even the tails clear adjacent fish as they turn.
 // Keep the whole school above the highest reef at minimum range.
 const aqua=group([0,seaY+.851+.575*(transY-seaY-.851),-1.175],pool)
 const fishes=[],lanes=[.563,.03,-.52,.20,-.412,.558,-.087]
 for(let j=0;j<lanes.length;j++){
  const fish=group([.31*(j-3),.086*Math.sin(j*8),lanes[j]],aqua)
  ball([0,0,0],[.209,.084,.068],j%3?C.orange:C.lemon,fish)
  w.taper([-.218,0,0],.018,.092,.146,C.orange,fish,X,4)
  ball([.123,.023,.052],.021,C.ink,fish)
  fishes.push(fish)
 }
 w.actions.push(t=>{
  const u=Math.sin(t*.564),v=Math.cos(t*.564),rx=.772,rz=.53
  aqua.position.x=1.348+rx*u
  aqua.rotation.y=Math.atan2(-u,v)
  aqua.position.z=-.892-rz*v
  // Differentiate the orbit in the rotating group's frame. Translation
  // alone misses the velocity of each fish about the centre of the school.
  for(const [i,fish] of fishes.entries()){
   const dx=rx*v*v+rz*u*u-fish.position.z
   const dz=fish.position.x+(rz-rx)*u*v
   fish.rotation.y=-Math.atan2(dz,dx)+.196*Math.sin(t*7.37+i)
  }
 })
 // The two colored arrows are separated only as an annotation. The measured
 // acoustic ray is vertical in both directions, on the cylinder axis.
 const echo=o=>unit(o,'往返声程','黄色下行、青色返回。声波经过两段相等的竖直距离，声速乘总时间得到的是双程距离。')
 const ray=echo(group([x,transY,z]))
 for(const [sign,color] of [[-1,C.lemon],[1,C.aqua]]){
  const h=a.range*s
  rod([sign*.102,0,0],[sign*.102,-h,0],.014,color,ray,9,'light')
  for(let j=0;j<3;j++){
   const arrow=group([sign*.102,-h*(j+.5)/3,0],ray,[0,0,sign===1?0:PI])
   w.taper([0,0,0],0,.055,.127,color,arrow,Y,10,'light')
  }
 }
 const centre=group([x,0,z],ridge);centre.name='reflection point'
 const face=new T.RingGeometry(.175,.193,32).rotateX(-PI/2)
 w.put(face,C.lemon,[0,.002,0],undefined,undefined,centre)
 w.put(face,C.orange,[0,.002,0],[1.9565,1,1.9565],undefined,centre)
 drum([0,.001,0],.077,.002,C.orange,centre,Y,24,'light')
 const pulse=[C.lemon,C.aqua].map((hue,i)=>{
  const g=echo(group());g.name=i?'upward pulse':'downward pulse'
  const mark=group([0,0,0],g)
  for(let b=0;b<3;b++)torus([0,0,0],.11+b*.11,.021,hue,mark,Y,'light',30)
  ball([0,0,0],.066,C.snow,mark,'light')
  return {g,mark}
 })
 w.pulseDots('water bubbles',83,.024,'#92ffff',pool,(o,i,t)=>{
  const q=(i*.618+t*.222)%1
  const u=i%2===1?-4.487:4.277
  o.position.set(u+.243*Math.sin(i*12.265+t+q),seaY+.26+(y-seaY-.375)*q,-.356+Math.cos(i*9.651)*.373)
  o.scale.setScalar(.012+.016*((i+2)%3))
 })
 // Batch the plants by stem and leaf. The 24 roots still sway independently
 // around their own contact points, including when the timer is rewound.
 const plants=[],stems=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,8),k.mat('#ffffff'),24*6)
 const leaves=new T.InstancedMesh(new T.SphereGeometry(1,8,6),k.mat('#ffffff'),24*5)
 pool.add(stems,leaves)
 for(const batch of [stems,leaves]){
  batch.frustumCulled=false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 }
 for(const side of [-1,1])for(let j=0;j<12;j++){
  const r=.568+.217*Math.sin(j*8.199),index=plants.length
  const root=[side*(4.516+.279*Math.sin(j*7.445)),seaY,.851+.436*Math.sin(j*10.713)]
  const stalks=[new T.Matrix4().makeScale(.025,r,.025).setPosition(0,r/2,0)],tips=[]
  stems.setColorAt(index*6,new T.Color(C.pine))
  for(let n=1;n<6;n++){
   const dx=n%2?.084:-.084,dy=.54*r/6,h=n*r/6
   const twig=new T.Matrix4().makeRotationZ(-Math.atan2(dx,dy))
   stalks.push(twig.scale(new T.Vector3(.031,Math.hypot(dx,dy),.031)).setPosition(dx/2,h-dy/2,0))
   tips.push(new T.Matrix4().makeScale(.032,.061,.049).setPosition(dx,h,0))
   stems.setColorAt(index*6+n,new T.Color(C.green))
   leaves.setColorAt(index*5+n-1,new T.Color(C.mint))
  }
  plants.push({root,stalks,tips,phase:j*.281})
 }
 const sway=new T.Matrix4(),item=new T.Matrix4()
 w.actions.push(t=>{
  let branch=0,leaf=0
  for(const plant of plants){
   sway.makeRotationZ(.287*Math.sin(1.271*t+plant.phase)).setPosition(...plant.root)
   for(const stem of plant.stalks)stems.setMatrixAt(branch++,item.multiplyMatrices(sway,stem))
   for(const tip of plant.tips)leaves.setMatrixAt(leaf++,item.multiplyMatrices(sway,tip))
  }
  stems.instanceMatrix.needsUpdate=leaves.instanceMatrix.needsUpdate=true
 })
 // Keep the full-depth scale on the front plane, clear of hull and seabed.
 const scale=group([-3.587,y,2.695]);scale.name='depth gauge'
 unit(scale,'水深标尺','以海面为零点，橙色短线指向探头，黄色短线指向海底。两条短线之间是单程声程。')
 box([0,-2.319,0],[.273,4.658,.074],C.navy,scale)
 const footHeight=y-deck-4.648
 box([0,deck-y+.022,.027],[.419,.044,.213],C.steel,scale)
 box([0,-4.648-(footHeight-.044)/2,0],[.206,footHeight-.044,.074],C.silver,scale)
 for(let i=0;i<=36;i++){
  box([i%4===0?0:.042,-i*5*s,.044],[i%4===0?.235:.115,.018,.014],C.snow,scale)
 }
 for(const [h,col] of [[0,C.sky],[draft,C.orange],[a.depth,C.lemon]]){
  const g=group([0,-h*s,0],scale)
  box([.108,0,.0645],[.461,.045,.027],col,g,undefined,'light')
  for(let i=0;i<7;i++)box([.438+i*.203,0,.0645],[.126,.011,.009],col,g,undefined,'light')
 }
 display('depth reading',[-.949,seaY-y+.348,.231],1.24,.297,a.depth.toFixed(2)+' m',C.lemon,scale,.1)
 box([-.507,seaY-y+.348,0],[.741,.079,.061],C.steel,scale)
 rod([-.8775,seaY-y+.348,0],[-.8775,seaY-y+.348,.18125],.039,C.steel,scale)
 const scope=group([2.8,1.735,3.138],floor,[-.08,-.106,0])
 scope.name='echo display';k.bind(scope,0,ms>=210?60:ms+10)
 unit(scope,'回波计时屏','两束波峰的横向间隔是往返时间。先把毫秒换成秒，再乘以每秒传播的距离。')
 for(const x of [-1.78,1.78])for(const y of [-1.26,1.26])drum([x,y,-.1725],.062,.042,C.silver,scope,Z,6)
 for(let j=0;j<8;j++)box([0,.886-.11*j,-.167],[2.716,.065,.031],C.navy,scope)
 soft([0,0,0],[3.943,2.864,.303],C.steel,scope)
 soft([0,0,.1765],[3.806,2.75,.05],C.navy,scope)
 const width=3.59,height=1.64
 panel(k,'time reference',[0,.35,.216],[width,height],[980,450],(g,a,b)=>{
  g.fillStyle='#101b35';g.fillRect(0,0,a,b)
  const U=t=>a*(.074+t/240*.853)
  const V=.6*b
  for(let i=0;i<=8;i++){
   const xx=U(i*30)
   g.fillStyle='#234162';g.fillRect(xx,.219*b,2,.541*b)
   type(g,i*30+'',xx,.838*b,31,C.snow,500,'center')
  }
  for(let i=0;i<5;i++){
   g.fillStyle='#234162';g.fillRect(U(0),(.25+.114*i)*b,U(240)-U(0),2)
  }
  g.fillStyle=C.teal;g.fillRect(U(0),V,U(240)-U(0),4)
  for(const [time,name,col] of [[0,'发射',C.lemon],[ms,'回波',C.aqua]]){
   const xx=U(time)
   type(g,name,xx,b*.134,42,col,720,'center')
   g.strokeStyle=col;g.lineWidth=6;g.beginPath()
   for(let t=-10;t<=10;t+=.2)g.lineTo(U(t+time),V-b*.253*Math.cos(t*1.03)*Math.exp(-.063*t*t))
   g.stroke()
  }
  type(g,'ms',a*.965,b*.956,24,C.sky,500,'right')
 },scope)
 display('time echo label',[-.628,-.899,.251],2.084,.48,ms+' ms',C.aqua,scope)
 for(let i=0;i<3;i++){
  const x=.819+i*.378
  drum([x,-.904,.2095],.112,.016,C.steel,scope,Z,16)
  w.rim([x,-.904,.309],.158,.183,[C.teal,C.blue,C.orange][i],scope,Z,8,.017)
 }
 // The display tilts, but the two feet stay flat on the podium.
 for(const dx of [-1,1]){
  const pivot=[dx*1.279,-1.479,-.085]
  drum(pivot,.047,.256,C.navy,scope,X,16)
  const bracket=group(pivot,scope)
  bracket.quaternion.copy(scope.quaternion).invert()
  const h=scope.localToWorld(new T.Vector3(...pivot)).y-deck
  box([0,-(h+.009)/2,0],[.156,h-.085,.124],C.steel,bracket)
  box([0,-h+.019,0],[.359,.038,.19],C.navy,bracket)
 }
 const sweep=group([0,.35,.236],scope)
 box([0,0,0],[.013,.933,.015],C.snow,sweep,undefined,'light')
 w.actions.push(t=>{
  const elapsed=Math.round(t*46*1e9)/1e9%245
  sweep.position.x=width*(.074+.853*Math.min(elapsed,240)/240-.5)
  for(let i=0;i<2;i++){
   const f=2*elapsed/ms-i
   const {g,mark}=pulse[i]
   g.visible=f>=0&&f<1
   const u=i?1-clamp(f):clamp(f)
   g.position.set(x,transY-a.range*s*u,z)
   // Preserve the acoustic centre; trim just the symbol at each boundary.
   const low=Math.max(-.066,seaY+.003-g.position.y)
   const high=Math.min(.066,transY-.001-g.position.y)
   mark.position.y=(low+high)/2
   mark.scale.y=(high-low)/.132
  }
 })
 tag('发射与接收',[x+.21,transY,z],C.navy,[0,2])
 tag('海底反射点',[x,seaY,z],C.orange,[0,1])
 tag('海面',[-3.815,y,2.75],C.teal,[1])
 tag('探头入水 '+draft+' m',[-3.583,transY,2.776],C.navy,[1])
 return w.finish(i=>{pool.visible=i!==1&&i!==2;scope.visible=i!==1;scale.visible=i!==2})
}
export const sonar={
 id:'landscape-sonar',name:'测深船的回声钟',field:'波与海洋',stage:'初中',
 question:'测深仪记录了 120 毫秒的回波，为什么不能直接用声速乘时间当水深？',
 params:[p('回波总时间',60,210,10,120,'ms'),p('水中声速',1450,1550,10,1500,'m/s'),p('探头入水深度',6,12,1,8,'m')],
 views:[
  lens('测深船',.384,.374,[0,2.134,.376],10.273,'橙色测深船底部发出信号，黄色下行、青色返回。亮环显示当前脉冲在往返路径上的位置。'),
  lens('海底剖面',.03,.087,[-2.641,2.797,.312],6.997,'深蓝尺每小格代表 5 米。比较海面、探头和底部反射点的高度。测到的单程距离从探头开始。'),
  lens('探头特写',.36,-.239,[-1.698,4.939,.422],2.722,'点测深船改变探头相对海面的深度。若回波时间不变，探头至海底的距离不变。'),
  lens('回波读屏',-.106,.079,[2.712,1.753,3.213],3.263,'屏幕上两束脉冲间隔就是往返时间，竖线代表时钟。点屏幕改变读数，比较单程和往返声程。')
 ],
 presets:[test('近岸',60,1500,8),test('向深处',120,1500,8),test('更快声速',120,1550,8),test('探头下移',120,1500,12)],
 measure(v){const a=sounding(v);return [read('海面至海底',a.depth,'m',2),read('单程声程',a.range,'m',2),read('往返声程',a.totalRange,'m',2),read('单程时间',a.oneWay,'ms',0)]},
 explain:'测深仪从探头开始计时，先发出声脉冲，再接收海底的回声。120 毫秒是 0.12 秒。以每秒 1500 米传播，往返共 180 米，探头下方的水层厚度为 90 米。探头自身位于海面下 8 米，所以水深是 98 米。',
 formula:'单程时间（秒）= 回波总时间（毫秒）÷ 2000。海面到海底的深度 = 探头入水深度 + 水中声速 × 单程时间（秒）。',
 limit:'探头静止，声速恒定，波束竖直，海底水平。实际海水中的声速会变化。船体与海底地形为示意，尺和竖直声程同尺度。为区分方向将箭头左右错开。动画放慢并循环，脉冲形状和振幅不代表仪器实测波形。',
 challenge:{question:'写下测深船情形中的三个数。若只把声速由 1500 改为 1550 m/s，往返仍是 120 ms，探头入水 8 m，算出的水深如何变化？',answer:'单程用时 0.06 s，声速提高 50 m/s 后多算 3 m。水深从 98 m 变成 101 m。'},
 sources:[['NOAA · 测深的往返时间和声速','https://oceanexplorer.noaa.gov/wp-content/uploads/2020/10/mapping-procedures-manual.pdf#page=11'],['NOAA · 海水声速如何变化','https://oceanservice.noaa.gov/facts/sound.html']],
 related:['echo','speed','wave','submarine'],build
}
