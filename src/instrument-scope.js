import * as T from 'three'
import {workshop,tau,view,val,param,choices,preset,named,joinRod} from './instrument-parts.js'
import {assemblies} from './instrument-assemblies.js'

const sweep=[.2,.5,1],gain=[1,2]
function signals([frequency,amplitude,x,y]){
 const period=1/frequency,peak=2*amplitude
 return [val('周期',period,'ms',3),val('峰峰值',peak,'V',1),val('一周期横跨',period/sweep[x],'格',2),val('峰到谷相距',peak/gain[y],'格',2)]
}
export const scope={
 id:'instrument-scope',name:'示波器',field:'信号测量',stage:'高中',
 question:'屏幕上相隔几格，才是一次完整振动？',
 params:[param('正弦频率',.5,2,.5,1,'kHz'),param('峰值',1,3,.5,2,'V'),choices('水平时基',['0.2 ms/格','0.5 ms/格','1 ms/格'],0),choices('垂直档位',['1 V/格','2 V/格'])],
 views:[
  view('示波器全景',.36,.234,[0,-.085,.19],6.09,'点击四只大旋钮变更频率、峰值、水平时基和垂直档位。屏上亮点以慢动作描出重复的波形。'),
  view('格线读数',0,0,[-.994,.104,1.48],3.48,'橙色横标跨过一个周期，两端均是向上过零的位置。蓝色标记从波谷到波峰，表示峰峰值。'),
  view('档位与信号',.28,.102,[1.928,.188,1.597],3.741,'上排设定输入信号，下排设定屏幕每大格的含义。改变档位后重新数格，检验信号的周期和峰峰值是否改变。'),
  view('显像管剖视',1.132,.351,[-.749,-.063,-.105],5.29,'先看电子枪、两对正交的偏转板和荧光屏。亮点水平向右匀速扫描，竖直位置由输入电压决定。')
 ],
 measure:signals,
 presets:[preset('两次振动',1,2,0,0),preset('加快一倍',2,2,0,0),preset('横向压缩',1,2,1,0),preset('纵向压缩',1,2,0,1)],
 explain:'观察正弦信号时，选择相邻两个同方向过零点，或相邻两个波峰。它们之间的横向格数乘以每格时间得到周期。峰到谷的竖直格数乘以每格电压是峰峰值。这里信号以 0 V 为中心，峰峰值正好等于峰值的两倍。示波器按相同相位触发，所以每次扫描描出的曲线互相重合。',
 formula:'T = 横格数 × 时基　｜　f = 1/T　｜　U峰峰 = 竖格数 × 垂直档位 = 2A',
 limit:'采用稳定触发、无直流偏置的理想正弦波。时间单位取 ms 时，频率单位为 kHz。剖面中的折线只示意电子束的偏转方向，忽略回扫、余辉、带宽和探头误差。亮点为慢放演示。',
 challenge:{question:'若一个周期占 2 格，时基为 0.5 ms/格，频率是多少？',answer:'周期为 2 × 0.5 ms = 1 ms，频率为 1 kHz。仅把时基改为 0.2 ms/格，同一个周期会占 5 格。'},
 sources:[['Tektronix · Basic Time and Amplitude Measurements','https://www.tek.com/en/blog/basic-time-and-amplitude-measurements-tbs2000-oscilloscope-part-3-3-xyzs-series'],['克莱姆森大学 · ECE 2120 实验手册，示波器原理','https://www.clemson.edu/cecas/departments/ece/academics/documents/undergrad/labmanuals/ece_212.pdf#page=93']],
 related:['sine','wave','beats'],
 build(k,values){
  const [f,A,i,j]=values,timeScale=sweep[i],V=gain[j],period=1/(f*timeScale)
  const {group,mesh,soft,box,mat,basic,steel,chrome,black,rubber,white,silver,gold,marine,mint,red,cyl,ring,fluted,bolt,text,spark,pack}=workshop(k)
  const x=-1.003,y=.115,z=1.484,division=.338,w=10*division,h=8*division
  const casing=mat('#35749f',1,.46,.34),dark=mat('#152b43',1,.35,.29)
  const panel=mat('#dfe9eb',1,.25,.31),wire=basic('#26f0c8'),amber=basic('#ffbb52')
  const shell=named(group(),'scope-housing'),CRT=named(group([x,y,0]),'scope-crt')
  const screen=named(group([x,y,z]),'scope-screen')
  // Turn the full wall section, including its bore and the rolled edge.
  function barrel(profile,m,pos,parent){
   const path=[...profile,profile[0]].map(([r,q])=>new T.Vector2(r,q))
   const part=mesh(new T.LatheGeometry(path,32),m,pos,parent)
   part.rotation.x=Math.PI/2
   return part
  }
  soft([6.294,3.642,3.512],casing,[0,0,-.394],shell,.151)
  soft([6.356,3.661,.195],dark,[0,0,1.247],shell,.081)
  soft([6.187,3.528,.158],panel,[0,0,1.341],shell,.072)
  soft([3.929,3.24,.188],dark,[x,y,1.434],shell,.092)
  soft([3.638,2.976,.107],rubber,[x,y,1.489],shell,.046)
  // The graticule has ten horizontal by eight vertical major divisions.
  soft([w+.105,h+.119,.091],basic('#062732'),[0,0,.057],screen,.044)
  const grid=basic('#227178'),axes=basic('#59adb0')
  for(let a=-5;a<=5;a++)box([a?.006:.011,h,.004],a?grid:axes,[a*division,0,.1045],screen)
  for(let a=-4;a<=4;a++)box([w,a?.006:.011,.004],a?grid:axes,[0,a*division,.1085],screen)
  for(let a=-25;a<=25;a++)if(a%5)box([.006,.043,.006],axes,[a*division/5,0,.1135],screen)
  for(let a=-20;a<=20;a++)if(a%5)box([.043,.006,.006],axes,[0,a*division/5,.1135],screen)
  const voltage=u=>A*Math.sin(tau*f*timeScale*u),Y=u=>division*voltage(u)/V,X=u=>-w*.5+division*u
  // A ribbon of constant width normal to the tangent keeps high-frequency traces legible.
  // Keep a sample exactly on every crest and trough.
  const quarters=Math.round(40*f*timeScale),quarter=Math.max(16,Math.ceil(384/quarters))
  const samples=quarters*quarter
  function ribbon(thickness,m,offset){
   const vertices=[],indices=[],low=[],high=[]
   for(let a=0;a<=samples;a++){
    const u=10*a/samples,slope=A*tau*f*timeScale*Math.cos(tau*f*timeScale*u)/V,step=thickness/Math.hypot(slope,1)
    for(const sign of [-1,1])vertices.push(X(u)-sign*slope*step,Y(u)+sign*step,offset)
    low.push(2*a);high.push(2*a+1)
   }
   // At tight turns the inward offsets cross the axis of symmetry. Fan
   // the outer arc to the last two uncrossed points instead of painting
   // the same area repeatedly, especially on the translucent halo.
   for(let j=1;j<quarters;j+=2){
    const at=j*quarter,axis=X(10*j/quarters),inner=j%4===1?low:high
    let d=1
    while(d<quarter&&vertices[3*inner[at-d]]>=axis)d++
    if(d===1)continue
    for(let i=1-d;i<d;i++)inner[at+i]=inner[at+(i<=0?-d:d)]
   }
   for(let a=1;a<=samples;a++){
    if(low[a-1]!==low[a])indices.push(low[a-1],low[a],high[a-1])
    if(high[a-1]!==high[a])indices.push(high[a-1],low[a],high[a])
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices)
   return mesh(geo,m,[0,0,0],screen)
  }
  named(ribbon(.011,wire,.126),'scope-curve')
  ribbon(.025,basic('#26ffce',.15),.121)
  const v=division*A/V,u=division*period
  box([u,.011,.003],amber,[X(0)+u/2,1.159,.13],screen)
  for(const dx of [0,u])box([.012,.108,.003],amber,[X(0)+dx,1.159,.131],screen)
  const sky=basic('#86ceff')
  box([.01,2*v,.003],sky,[1.547,0,.13],screen)
  for(const sign of [-1,1])box([.127,.011,.003],sky,[1.547,sign*v,.131],screen)
  text('T',.104,.109,[X(0)+u/2,1.246,.143],screen,'#ffc269')
  text(timeScale+' ms/div     ·     '+V+' V/div',1.446,.106,[-.863,-1.226,.144],screen,'#a4eaff')
  text('TRIG   ↗',.601,.099,[1.285,-1.226,.144],screen,'#90ffd2')
  const dot=named(spark('#fffbd3',.033,[0,0,.151],screen),'scope-spot')
  const halo=named(k.ball(.076,basic('#88ffbc',.17),[0,0,.149],screen),'scope-glow')
  // Cabinet fasteners, folding carry handle, ventilation and rubber feet.
  for(const sign of [-1,1]){
   for(const z0 of [-1.691,1.06])soft([.575,.159,.481],black,[sign*2.558,-1.871,z0],shell,.059)
   for(const q of [-1,1])bolt([3.005*q,1.628*sign,1.428],shell,.048)
   for(let m=0;m<18;m++)box([.022,.925,.034],dark,[sign*3.148,.452,-1.733+m*.127],shell)
   for(let m=0;m<4;m++){
    const fastener=bolt([sign*3.152,m%2?1.451:-1.451,m<2?-1.733:.923],shell,.054,'x')
    fastener.rotation.y=sign*Math.PI/2
   }
   soft([.396,.194,.552],dark,[sign*1.273,1.771,-.186],shell,.045)
   soft([.166,.342,.234],silver,[sign*1.273,1.926,-.186],shell)
   for(let a=0;a<13;a++)box([.832,.015,.044],dark,[sign*2.371,1.824,-1.596+a*.153],shell)
  }
  soft([2.793,.232,.266],rubber,[0,2.071,-.186],shell,.094)
  for(let l=0;l<28;l++)box([.015,.202,.284],black,[-.99+l*.073,2.071,-.186],shell)
  // Rear service plate and cooling grilles sit just outside the cabinet.
  soft([5.916,3.275,.069],dark,[0,0,-2.159],shell,.044)
  for(const x0 of [-2.766,0,2.766])for(const y0 of [-1.461,1.461]){
   const fastener=bolt([x0,y0,-2.195],shell,.056)
   fastener.rotation.y=Math.PI
  }
  for(const x0 of [-1.82,0,1.82])for(let n=0;n<13;n++){
   box([1.353,.062,.022],rubber,[x0,.993-n*.138,-2.202],shell)
   box([1.353,.021,.031],casing,[x0,1.024-n*.138,-2.205],shell)
  }
  text('TIME BASE    /    VERTICAL    /    TRIGGER',3.496,.173,[0,-1.063,-2.201],shell,'#c9e2fc',0,Math.PI)
  // Signal controls and the two independent display scales.
  const knobs=[['FREQ',f+' kHz',4,f*2-1,red],['AMPL',A+' V',5,(A-1)*2,red],
   ['TIME',timeScale+' ms/div',3,i,marine],['VOLTS',V+' V/div',2,j,marine]]
  const dials=[]
  for(let l=0;l<4;l++){
   const [title,reading,count,value,m]=knobs[l],cx=l%2?2.492:1.528,cy=l<2?1.066:-.141
   const o=named(group([cx,cy,1.443],shell),'scope-knob-'+l)
   dials.push(o)
   const angle=idx=>-2.143+4.286*idx/(count-1)
   cyl('z',.344,.054,steel,[0,0,0],o)
   cyl('z',.305,.06,dark,[0,0,.035],o)
   fluted('z',.269,.19,m,[0,0,.137],o,33,m)
   cyl('z',.21,.042,white,[0,0,.237],o)
   cyl('z',.184,.027,silver,[0,0,.255],o)
   for(let h=0;h<=24;h++){
    const a=angle(h*(count-1)/24)
    // The indices that can actually be selected carry a long graduation.
    const major=h%(24/(count-1))===0
    box([major?.016:.009,major?.069:.032,.006],dark,[.393*Math.sin(a),.393*Math.cos(a),-.02],o).rotation.z=-a
   }
   const a=angle(value)
   box([.037,.197,.016],dark,[.123*Math.sin(a),.123*Math.cos(a),.276],o).rotation.z=-a
   text(title,.708,.102,[0,.494,-.02],o,'#133a55')
   text(reading,.728,.126,[0,-.406,-.02],o,'#123450')
   k.bind(o,l,l<2?(value===count-1?scope.params[l].min:values[l]+.5):(value+1)%count)
   pack(o)
  }
  const sockets=named(group(undefined,shell),'scope-inputs')
  soft([1.928,.678,.098],dark,[2.008,-1.205,1.461],sockets)
  for(const a of [1.435,2.489]){
   // The panel socket has a recessed centre contact, dielectric, outer
   // conductor and two opposing bayonet lugs. Its flange seats on the panel.
   const origin=[a,-1.218,1.51]
   cyl('z',.201,.026,black,[a,-1.218,1.523],sockets,.201,32)
   barrel([[.122,.026],[.178,.026],[.178,.052],[.158,.065],[.158,.171],
    [.166,.178],[.166,.195],[.158,.202],[.128,.202],[.122,.194]],chrome,origin,sockets)
   barrel([[.044,.026],[.122,.026],[.122,.143],[.114,.151],[.044,.151]],white,origin,sockets)
   barrel([[.023,.026],[.044,.026],[.044,.156],[.03,.156],[.023,.149]],gold,origin,sockets)
   for(const s of [-1,1])cyl('x',.019,.037,steel,[a+s*.174,-1.218,1.619],sockets,.019,16)
  }
  text('INPUT',.387,.094,[1.435,-1.479,1.514],sockets)
  text('SYNC',.368,.094,[2.489,-1.479,1.514],sockets)
  cyl('z',.074,.035,wire,[1.952,-1.217,1.523],sockets)
  // Cutaway. Electron path enters vertical then horizontal deflection stages.
  const body=mat('#2c9dbe',.104,.21,.19)
  // Circular neck transitions into a rounded rectangular glass envelope.
  // The full horizontal and vertical sweep and both electrode sets fit inside.
  const profile=[[-2.118,.281,.281,2],[-2.072,.311,.311,2],[-1.636,.327,.327,2],[-.885,.337,.337,2],[-.682,.552,.552,2],[-.42,.593,.593,2],[.026,.819,.769,3],[1.105,1.553,1.269,5],[1.428,1.716,1.36,8],[1.508,1.73,1.379,8]]
  const vertices=[],faces=[],segments=88
  for(let j=0;j<profile.length;j++){
   const [z0,rx,ry,n]=profile[j]
   const shaped=a=>Math.sign(a)*Math.pow(Math.abs(a),2/n)
   for(let i=0;i<segments;i++){
    const angle=tau*i/segments,x0=rx*shaped(Math.cos(angle)),y0=ry*shaped(Math.sin(angle))
    vertices.push(x0,y0,z0)
    if(j){
     const q=j*segments+i,b=j*segments+(i+1)%segments
     faces.push(q-segments,b-segments,q,b-segments,b,q)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(faces);geo.computeVertexNormals()
  named(mesh(geo,body,[0,0,0],CRT),'scope-envelope')
  for(const i of [0,2,4])ring('z',profile[i][1],.019,steel,[0,0,profile[i][0]],CRT)
  cyl('z',.274,.173,dark,[0,0,-2.087],CRT)
  for(let l=0;l<9;l++)cyl('z',.018,.183,steel,[.19*Math.cos(l*tau/9),.19*Math.sin(l*tau/9),-2.232],CRT)
  const gun=named(group(undefined,CRT),'scope-gun')
  // The emitter closes the gap between the tube base and the first ray.
  // Annular electrodes are held by ceramic rails outside the beam aperture.
  const porcelain=mat('#f7e9c4',1,.085,.42)
  cyl('z',.087,.0095,amber,[0,0,-1.99575],gun,.071,32)
  for(const sign of [-1,1])cyl('z',.019,.6,porcelain,[sign*.19,0,-1.7005],gun,.019,16)
  for(const [depth,hole,half] of [[-1.948,.051,.029],[-1.807,.072,.049],[-1.675,.084,.049],[-1.506,.077,.069]]){
   barrel([[hole,-half],[.14,-half],[.14,half-.017],[.159,half-.013],[.159,half-.004],
    [.153,half],[hole,half],[hole,half-.012],[.128,half-.012],[.128,-half+.012],[hole,-half+.012]],
    gold,[0,0,depth],gun)
   for(const sign of [-1,1])box([.048,.034,.02],steel,[sign*.162,0,depth],gun)
  }
  const plates=named(group(undefined,CRT),'scope-plates')
  for(const sign of [-1,1]){
   // The upstream rods carry both ends of the vertical plate pair.
   cyl('z',.019,.588,porcelain,[sign*.19,0,-1.1065],plates,.019,16)
   for(const depth of [-1.315,-.954])cyl('y',.022,.268,porcelain,[sign*.19,0,depth],plates,.022,16)
   box([.462,.048,.498],gold,[0,sign*.158,-1.136],plates)
   // Spread the downstream supports outside the maximum vertical trace.
   const elbow=[sign*.158,sign*.433,-.658]
   k.rod([sign*.19,0,-.817],elbow,.018,porcelain,plates)
   mesh(new T.SphereGeometry(.018,10,6),porcelain,elbow,plates)
   cyl('z',.018,.064,porcelain,[sign*.158,sign*.433,-.626],plates,.018,16)
   for(const depth of [-.594,-.334])cyl('x',.019,.363,porcelain,[0,sign*.433,depth],plates,.019,16)
   // Show the nearer plate in section, retaining its rim and full extent.
   // The exit gap also clears the finite beam diameter at either sweep end.
   if(sign<0)box([.045,.938,.338],mint,[-.204,0,-.464],plates)
   else{
    for(const s of [-1,1]){
     box([.045,.072,.338],mint,[.204,s*.433,-.464],plates)
     box([.045,.794,.03],mint,[.204,0,-.464+s*.154],plates)
    }
    box([.033,.794,.278],mat('#00bda7',.29,.2,.31),[.204,0,-.464],plates)
   }
  }
  const beam=Array.from({length:3},(_,i)=>named(cyl('y',.012,1,basic('#fd9e35'),[0,0,0],CRT),'beam-link-'+i))
  const labels=[
   k.label('一周期',[X(0)+u/2,1.166,.147],'#815314',screen),k.label('峰峰值',[1.543,0,.148],'#114174',screen),
   k.label('输入信号',[1.978,1.382,1.653],'#994416',shell),k.label('显示档位',[1.978,-.461,1.653],'#0d6370',shell),
   k.label('电子枪',[0,.112,-1.845],'#8d4f18',CRT),k.label('偏转板',[.214,.478,-.42],'#0c686d',CRT)]
  pack(sockets);pack(shell);pack(gun);pack(plates);pack(CRT);pack(screen);pack()
  assemblies(k,['仪器外壳','提手与支脚固定机身，后部和两侧的散热格栅为电子部件通风。切到显像管剖视可查看电子束的路径。'],
   [screen,'荧光屏与格线','沿横轴找相邻两次同向过零的位置，沿纵轴量波峰到波谷。乘以对应档位便得到周期和峰峰值。'],
   [dials.slice(0,2),'信号旋钮','上排分别改变频率和峰值。把频率加倍，周期减半，峰峰值保持不变。'],
   [dials.slice(2),'扫描与增益旋钮','下排改变一格代表的时间或电压。切换档位后重新数格，算出的输入信号应保持不变。'],
   [sockets,'输入与同步端子','输入端接测量信号。同步触发让每次扫描都从相同相位开始，重复波形便能稳定重合。'],
   [CRT,'显像管与电子束','电子束从后部向荧光屏运动。亮点横向扫过屏幕时，竖直位置随信号电压变化。'],
   [gun,'电子枪','电子枪发射并聚焦电子，形成细束。细束通过两组偏转板后，在荧光屏上形成光点。'],
   [plates,'正交偏转板','上下两板调节竖直偏转，左右两板控制水平扫描。改变时基可比较每次扫过一格所需的时间。'])
  return {
   setView(a){shell.visible=a!==3;CRT.visible=a===3;labels[0].anchor.visible=labels[1].anchor.visible=a!==3},
   update(t){
    const u=10*((t*.234)%1),sx=X(u),sy=Y(u)
    dot.position.set(sx,sy,.151);halo.position.set(sx,sy,.149)
    const rearFace=z+.057-.091/2
    const path=[[0,0,-1.991],[0,0,-1.136],[0,sy*.672/(rearFace+1.136),-.464],[sx,sy,rearFace]]
    for(let j=0;j<3;j++)joinRod(beam[j],path[j],path[j+1])
   }
  }
 }
}
