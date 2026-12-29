import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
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
  const {group,mesh,soft,box,mat,basic,steel,chrome,black,rubber,white,silver,gold,marine,mint,red,cyl,ring,text,spark,pack}=workshop(k)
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
  function rounded(width,height,r){
   const a=width/2,b=height/2,p=new T.Shape()
   p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r)
   p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b)
   p.lineTo(-a+r,b);p.quadraticCurveTo(-a,b,-a,b-r)
   p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b)
   return p
  }
  const cabinetBack=-2.1245,frontEdge=1.15
  named(soft([6.294,3.642,frontEdge-cabinetBack],casing,[0,0,(frontEdge+cabinetBack)/2],shell,.104),'scope-case')
  named(soft([6.356,3.661,.112],dark,[0,0,1.206],shell,.05),'scope-trim')
  named(soft([6.187,3.528,.158],panel,[0,0,1.341],shell,.072),'scope-panel')
  const bezel=named(group([x,y,1.42],shell),'scope-bezel')
  soft([3.77,3.215,.0755],dark,[0,0,.03775],bezel,.035)
  const rim=rounded(3.67,2.994,.085)
  rim.holes.push(rounded(w+.117,h+.131,.044))
  mesh(new T.ExtrudeGeometry(rim,{depth:.06,bevelEnabled:false,curveSegments:4}),rubber,[0,0,.0755],bezel)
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
  const curve=named(ribbon(.011,wire,.126),'scope-curve')
  const fringe=ribbon(.025,basic('#26ffce',.15),.121)
  const v=division*A/V,u=division*period
  const indicators=named(group(undefined,screen),'scope-measures')
  box([u,.011,.003],amber,[X(0)+u/2,1.159,.13],indicators)
  for(const dx of [0,u])box([.012,.108,.003],amber,[X(0)+dx,1.159,.131],indicators)
  const sky=basic('#86ceff')
  box([.01,2*v,.003],sky,[1.547,0,.13],indicators)
  for(const sign of [-1,1])box([.127,.011,.003],sky,[1.547,sign*v,.131],indicators)
  text('T',.104,.109,[X(0)+u/2,1.246,.143],indicators,'#ffc269')
  text(timeScale+' ms/div     ·     '+V+' V/div',1.446,.106,[-.863,-1.226,.144],screen,'#a4eaff')
  text('TRIG   ↗',.601,.099,[1.285,-1.226,.144],screen,'#90ffd2')
  const dot=named(spark('#fffbd3',.033,[0,0,.151],screen),'scope-spot')
  const halo=named(k.ball(.076,basic('#88ffbc',.17),[0,0,.149],screen),'scope-glow')
  dot.scale.z=.014/.033
  halo.scale.z=.015/.076
  // Cabinet fasteners, folding carry handle, ventilation and rubber feet.
  function fastener(pos,parent,r,turn=0){
   const head=group(pos,parent)
   head.rotation.y=turn
   cyl('z',r*1.26,.008,black,[0,0,.004],head,r*1.26,16)
   cyl('z',r,.02,chrome,[0,0,.018],head,r*.88,16)
   cyl('z',r*.48,.0045,dark,[0,0,.03025],head,r*.48,6)
  }
  const handle=named(group(undefined,shell),'scope-handle')
  function pads(parent,dimensions,r,m,locations){
   const copies=new T.InstancedMesh(new RoundedBoxGeometry(...dimensions,2,r),m,locations.length)
   const matrix=new T.Matrix4()
   locations.forEach((p,i)=>copies.setMatrixAt(i,matrix.makeTranslation(...p)))
   parent.add(copies)
  }
  pads(shell,[.575,.1295,.481],.059,black,[-2.558,2.558].flatMap(x=>[-1.691,.86].map(z=>[x,-1.88575,z])))
  pads(handle,[.396,.069,.552],.026,dark,[-1.273,1.273].map(x=>[x,1.8555,-.186]))
  pads(handle,[.166,.065,.234],.024,silver,[-1.273,1.273].map(x=>[x,1.9225,-.186]))
  for(const sign of [-1,1]){
   for(const q of [-1,1])fastener([2.951*q,1.628*sign,1.42],shell,.048)
   for(let m=0;m<18;m++)box([.012,.925,.034],dark,[sign*3.153,.452,-1.733+m*.127],shell)
   for(let m=0;m<4;m++){
    fastener([sign*3.147,m%2?1.451:-1.451,m<2?-1.733:.923],shell,.054,sign*Math.PI/2)
   }
   for(let a=0;a<13;a++)box([.832,.01,.044],dark,[sign*2.371,1.826,-1.596+a*.153],shell)
  }
  soft([2.793,.232,.266],rubber,[0,2.071,-.186],handle,.038)
  for(let l=0;l<28;l++)for(const side of [-1,1])box([.015,.156,.009],black,[-.99+l*.073,2.071,-.186+side*.1375],handle)
  // A perforated rear cover exposes the recessed baffle through 39
  // openings. Each overhanging louvre rests on the land above its slot.
  const rear=named(group(undefined,shell),'scope-rear')
  const cover=rounded(5.916,3.275,.056)
  for(const x0 of [-2.766,0,2.766])for(const y0 of [-1.461,1.461]){
   fastener([x0,y0,-2.1935],rear,.056,Math.PI)
  }
  for(const x0 of [-1.82,0,1.82])for(let n=0;n<13;n++){
   const y0=.993-n*.138
   cover.holes.push(new T.Path([[-.6765,-.031],[-.6765,.031],[.6765,.031],[.6765,-.031]]
    .map(([dx,dy])=>new T.Vector2(x0+dx,y0+dy))))
   box([1.353,.021,.026],casing,[x0,y0+.0415,-2.2065],rear)
  }
  named(mesh(new T.ExtrudeGeometry(cover,{depth:.036,bevelEnabled:false,curveSegments:4}),dark,[0,0,-2.1935],rear),'scope-vents')
  named(soft([5.916,3.275,.033],rubber,[0,0,-2.141],rear,.016),'scope-baffle')
  text('周期 = 横格数 × 时基      峰峰值 = 竖格数 × 垂直档位',4.45,.173,[0,-1.063,-2.195],rear,'#c9e2fc',0,Math.PI)
  // Signal controls and the two independent display scales.
  const knobs=[['FREQ',f+' kHz',4,f*2-1,red],['AMPL',A+' V',5,(A-1)*2,red],
   ['TIME',timeScale+' ms/div',3,i,marine],['VOLTS',V+' V/div',2,j,marine]]
  // Cut the 33 grooves directly into the grip and its two end faces.
  const grip=new T.CylinderGeometry(.273,.273,.166,99)
  const profilePoints=grip.attributes.position
  for(let n=0;n<profilePoints.count;n++){
   const x0=profilePoints.getX(n),z0=profilePoints.getZ(n)
   if(Math.round(99*Math.atan2(x0,z0)/tau)%3===0)profilePoints.setXYZ(n,.914*x0,profilePoints.getY(n),.914*z0)
  }
  grip.computeVertexNormals()
  grip.rotateX(Math.PI/2)
  const dials=[]
  for(let l=0;l<4;l++){
   const [title,reading,count,value,m]=knobs[l],cx=l%2?2.492:1.528,cy=l<2?1.066:-.141
   const o=named(group([cx,cy,1.443],shell),'scope-knob-'+l)
   dials.push(o)
   const angle=idx=>-2.143+4.286*idx/(count-1)
   cyl('z',.344,.05,steel,[0,0,.002],o)
   cyl('z',.305,.025,dark,[0,0,.0395],o)
   mesh(grip,m,[0,0,.135],o)
   cyl('z',.21,.03,white,[0,0,.233],o)
   cyl('z',.184,.02,steel,[0,0,.258],o)
   for(let h=0;h<=24;h++){
    const a=angle(h*(count-1)/24)
    // The indices that can actually be selected carry a long graduation.
    const major=h%(24/(count-1))===0
    box([major?.016:.009,major?.069:.032,.006],dark,[.393*Math.sin(a),.393*Math.cos(a),-.02],o).rotation.z=-a
   }
   const a=angle(value)
   box([.037,.144,.016],dark,[.106*Math.sin(a),.106*Math.cos(a),.276],o).rotation.z=-a
   text(title,.708,.102,[0,.494,-.02],o,'#133a55')
   text(reading,.728,.126,[0,-.406,-.02],o,'#123450')
   k.bind(o,l,l<2?(value===count-1?scope.params[l].min:values[l]+.5):(value+1)%count)
   pack(o)
  }
  const sockets=named(group(undefined,shell),'scope-inputs')
  soft([1.928,.678,.09],dark,[2.008,-1.205,1.465],sockets)
  const input=named(group([1.435,-1.218,1.51],sockets),'scope-input')
  const sync=named(group([2.489,-1.218,1.51],sockets),'scope-sync')
  for(const port of [input,sync]){
   // The panel socket has a recessed centre contact, dielectric, outer
   // conductor and two opposing bayonet lugs. Its flange seats on the panel.
   const origin=[0,0,0]
   cyl('z',.201,.026,black,[0,0,.013],port,.201,32)
   barrel([[.122,.026],[.178,.026],[.178,.052],[.158,.065],[.158,.171],
    [.166,.178],[.166,.195],[.158,.202],[.128,.202],[.122,.194]],chrome,origin,port)
   barrel([[.044,.026],[.122,.026],[.122,.143],[.114,.151],[.044,.151]],white,origin,port)
   barrel([[.023,.026],[.044,.026],[.044,.156],[.03,.156],[.023,.149]],gold,origin,port)
   // A flat on each bayonet pin faces the mating plug. The inner ends
   // follow the two adjacent facets of the 32-sided socket shell.
   for(const s of [-1,1]){
    const r=.019/Math.cos(Math.PI/16)
    const pin=cyl('x',r,.037,steel,[s*.174,0,.109],port,r,16)
    pin.geometry.rotateY(Math.PI/16)
    const p=pin.geometry.attributes.position
    for(let n=0;n<p.count;n++)if(s*p.getY(n)<0)p.setY(n,-s*(.016+Math.abs(p.getX(n))*Math.tan(Math.PI/32)))
    pin.geometry.computeVertexNormals()
   }
   text(port===input?'INPUT':'SYNC',port===input?.387:.368,.094,[0,-.261,.004],port)
   pack(port)
  }
  cyl('z',.074,.035,wire,[-.537,.001,.0175],sync)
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
  const sideSupports=porcelain.clone(),section=mat('#00bda7',.29,.2,.31)
  for(const sign of [-1,1]){
   // The upstream rods carry both ends of the vertical plate pair.
   cyl('z',.019,.588,porcelain,[sign*.19,0,-1.1065],plates,.019,16)
   for(const depth of [-1.315,-.954])cyl('y',.022,.268,porcelain,[sign*.19,0,depth],plates,.022,16)
   box([.462,.048,.498],gold,[0,sign*.158,-1.136],plates)
   // Spread the downstream supports outside the maximum vertical trace.
   const elbow=[sign*.158,sign*.433,-.658]
   k.rod([sign*.19,0,-.817],elbow,.018,sideSupports,plates)
   mesh(new T.SphereGeometry(.018,10,6),sideSupports,elbow,plates)
   cyl('z',.018,.064,sideSupports,[sign*.158,sign*.433,-.626],plates,.018,16)
   for(const depth of [-.594,-.334])cyl('x',.019,.363,sideSupports,[0,sign*.433,depth],plates,.019,16)
   // Show the nearer plate in section, retaining its rim and full extent.
   // The exit gap also clears the finite beam diameter at either sweep end.
   if(sign<0)box([.045,.938,.338],mint,[-.204,0,-.464],plates)
   else{
    for(const s of [-1,1]){
     box([.045,.072,.338],mint,[.204,s*.433,-.464],plates)
     box([.045,.794,.03],mint,[.204,0,-.464+s*.154],plates)
    }
    box([.033,.794,.278],section,[.204,0,-.464],plates)
   }
  }
  const beam=Array.from({length:3},(_,i)=>named(cyl('y',.012,1,basic('#fd9e35'),[0,0,0],CRT),'beam-link-'+i))
  const labels=[
   k.label('一周期',[X(0)+u/2,1.159,.1315],'#815314',indicators),k.label('峰峰值',[1.547,0,.1315],'#114174',indicators),
   k.label('输入信号',[1.978,1.382,1.42],'#994416',shell),k.label('显示档位',[1.978,-.461,1.42],'#0d6370',shell),
   k.label('电子枪',[0,.159,-1.767],'#8d4f18',gun),k.label('偏转板',[.2265,.433,-.42],'#0c686d',plates)]
  pack(handle);pack(rear);pack(sockets);pack(shell);pack(gun);pack(plates);pack(CRT);pack(indicators);pack(screen);pack()
  const horizontal=plates.children.filter(o=>[mint,section,sideSupports].includes(o.material))
  const reading=n=>Number(n.toFixed(3))
  assemblies(k,['仪器外壳','机壳固定前面板和支脚。面板左侧显示波形，右侧上排调输入信号，下排调每格代表的时间和电压。'],
   [handle,'提手与支座','提手两端通过支座固定在机壳顶部。读数时让四只支脚平稳着地，正对屏幕数格。'],
   [rear,'后盖与散热窗','从背面看，三列开槽通向内侧的挡板。下方刻着两条读数关系，横向量时间，竖向量电压。'],
   [bezel,'屏幕遮光框','深色边框围住显示区，便于看清边缘的刻线。数格从屏内的格线起算，边框宽度不计入。'],
   [screen,'荧光屏与格线','屏幕横向 10 大格，竖向 8 大格。中心轴上每大格又分为 5 小格，一小格对应 '+reading(timeScale/5)+' ms 或 '+reading(V/5)+' V。'],
   [[curve,fringe,dot,halo,indicators],'波形与测量标记','橙色横标连接相邻两次向上过零的横坐标，跨度约 '+reading(period)+' 格。蓝色竖标从波谷量到波峰，共 '+2*A/V+' 格。光点慢放只帮助看清扫描方向。'],
   [dials[0],'频率旋钮','FREQ 调节输入频率。当前每秒振动 '+f*1000+' 次，一个周期约 '+reading(1/f)+' ms。保持时基不变，频率加倍时一个周期只占原来一半的横格。'],
   [dials[1],'峰值旋钮','AMPL 调节信号峰值。输入以 0 V 为中心，最高为 '+A+' V，最低为 −'+A+' V，两者相减得到峰峰值 '+2*A+' V。'],
   [dials[2],'水平时基旋钮','TIME 决定每个横格代表多少时间。当前每格 '+timeScale+' ms，整屏显示 '+10*timeScale+' ms。用一个周期占的横格数乘以时基就得到周期。'],
   [dials[3],'垂直档位旋钮','VOLTS 决定每个竖格代表多少电压。当前峰到谷占 '+2*A/V+' 格，乘以 '+V+' V/格得到 '+2*A+' V。换档会改变格数，输入电压保持不变。'],
   [input,'信号输入端','INPUT 中央金属触点接收被测信号，外导体提供参考电位，两者之间有绝缘层。两端的电势差决定光点上下偏离中线的距离。'],
   [sync,'同步触发端','SYNC 可接入触发参考。这里每次都从信号向上通过 0 V 的时刻开始扫描，所以连续多次扫描的波形能重合。'],
   [CRT,'显像管与电子束','电子束从管颈出发，穿过偏转板后打在荧光屏上。沿橙色路径观察束流的方向，末端对应屏幕上正在移动的光点。'],
   [gun,'电子枪','电子枪发射并聚焦电子，形成细束。细束通过两组偏转板后，在荧光屏上形成光点。'],
   [plates,'垂直偏转板','上下两块金色极板形成竖直电场。电子带负电，偏向电势较高的一侧。竖直通道把输入电压的变化转换为光点的上下移动。'],
   [horizontal,'水平偏转板','左右两块绿色极板接收时基电路产生的扫描电压。扫描电压随时间均匀变化，光点便从左向右匀速移动。'])
  rear.userData.assembly.readFromBack=true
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
