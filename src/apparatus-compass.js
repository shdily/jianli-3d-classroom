import * as T from 'three'
import {apparatus,named,range,view,val,param,preset,choices,tau,rad} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'

const turns=[4,8,12],R=.15,mu=4*Math.PI*1e-7
// A turn is open at the lower clamp: its ends are one pitch apart in z.
// Adjacent meshes share both the centreline and the cross-section there.
function winding(radius,pitch,start){
 const shape=new T.BufferGeometry(),vertices=[],normals=[],faces=[]
 const steps=104,sides=6,wire=.0104
 for(let i=0;i<=steps;i++){
  const a=start+i*tau/steps,c=Math.cos(a),s=Math.sin(a)
  for(let j=0;j<sides;j++){
   const u=Math.cos(j*tau/sides),v=Math.sin(j*tau/sides),r=radius+wire*u
   vertices.push(r*c,r*s,pitch*(i/steps-.5)+wire*v)
   const tilt=v*pitch/(tau*r)
   normals.push(...new T.Vector3(c*u+s*tilt,s*u-c*tilt,v).normalize().toArray())
   if(i<steps){
    const a=i*sides+j,b=i*sides+(j+1)%sides
    faces.push(a,a+sides,b,b,a+sides,b+sides)
   }
  }
 }
 shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 shape.setIndex(faces)
 return shape
}
function measure([amps,idx,north]){
 const east=1e6*mu*turns[idx]*amps/(2*R),theta=Math.atan2(east,north)
 return [val('磁针偏角',theta/rad,'°',2),val('线圈中心磁场分量',east,'μT',3),val('合水平磁场',Math.hypot(east,north),'μT',3),val('偏角的正切',east/north,'',3)]
}
export const compass={
 id:'apparatus-compass',name:'正切电流计',field:'电流的磁效应',stage:'高中',
 question:'让电流变成原来的两倍，磁针偏角和偏角的正切，哪个随之翻倍？',
 params:[param('约定电流',-1,1,.1,.6,'A'),choices('有效匝数',['4 匝','8 匝','12 匝'],1),param('地磁水平分量',20,40,5,25,'μT')],
 views:[
  view('垂直圆线圈',.443,.431,[.094,-.285,0],5.871,'罗盘位于线圈中心。把电流调到零，红色北端沿地磁水平分量指向磁北。黄色光点表示约定电流的方向。'),
  view('罗盘读数',-Math.PI/2,1.545,[-.859,.244,.01],2.25,'俯视时暂时隐去绕组和支架，磁北朝上，磁东朝右。红色尖端指向磁北偏东为正，偏西为负。每小格相当于 2°。'),
  view('合成磁场',-Math.PI/2,1.545,[-.859,.244,.01],2.298,'蓝箭头表示地磁水平分量，橙箭头表示线圈中心场。首尾相接后，绿色合矢量应与红色磁针同向。换向时只有橙箭头反向。零电流时绿色与蓝色重合。'),
  view('换向与换匝',.075,.138,[1.746,-.316,.42],2.389,'点击中间的双向键，比较方向相反的两次读数。只换匝数时，也可以用磁针偏角的正切检查比例。')
 ],
 measure,presets:[preset('零电流',0,1,25),preset('正向',.4,1,25),preset('电流加倍',.8,1,25),preset('反向',-.8,1,25)],
 explain:'圆线圈所在的竖直平面沿磁南北方向，中心磁场沿磁东西方向，与地磁水平分量垂直。水平小磁针静止后，其北端沿合水平磁场。直角三角形中对边与邻边之比等于偏角的正切，因此固定匝数、半径和地磁水平分量后，电流与 tan θ 成正比。',
 formula:'B东 = μ₀NI / (2R)　｜　tan θ = B东 / B北　｜　B水平 = √(B东² + B北²)',
 limit:'半径 0.15 m，取 μ₀ ≈ 4π × 10⁻⁷ T·m/A。以当地磁北为角度零点，正电流在正面看沿逆时针，规定朝向磁东的场为正。把各匝看作重合圆环，罗盘限制在水平面，忽略线圈厚度、磁针尺寸、引线磁场和阻尼过程。光点代表约定电流方向，不表示单个电子的运动。',
 challenge:{question:'8 匝、地磁水平分量 25 μT 时，电流从 0.4 A 加到 0.8 A，哪个读数变为两倍？',answer:'线圈场和 tan θ 变为原来的两倍，偏角约从 28.2° 增至 47.0°，角度本身没有翻倍。'},
 sources:[['圣马特奥学院 · 圆线圈中心磁场与正切电流计','https://collegeofsanmateo.edu/physics/docs/physics260/lab15.pdf#page=1'],['新东南大学 · 地磁场水平分量测量','https://scholars.nova.edu/ws/portalfiles/portal/42356483/Experiment%202.07_%20Magnetic%20Field%20of%20the%20Earth.pdf#page=2']],
 related:['field','flux','magnets','emf'],
 build(k,v){
  const [I,idx,north]=v,[degrees,field]=measure(v).map(e=>e.value)
  const {group,mat,basic,box,soft,mesh,cyl,ring,chrome,steel,gold,cream,brass,ink,graphite,marine,aqua,deep,red,
   bolt,deck,stand,arc,fluted,text,lcd,button,rearPanel,pack}=apparatus(k)
  const X=-.859,Y=.244,R=1.461,N=turns[idx],angle=degrees*rad
  const orange=basic('#ff8c37'),sky=basic('#2595ef'),green=basic('#00b678'),copper=mat('#ec7732',1,.68,.245)
  deck(5.977,2.884,-1.413,'05   /   MAGNETISM',aqua)
  const rim=named(group([X,Y,0]),'tangent-loop')
  const annulus=(profile,m)=>{
   const points=profile.map(([r,z])=>new T.Vector2(R+r,z))
   const shell=mesh(new T.LatheGeometry(points,104),m,[0,0,0],rim)
   shell.rotation.x=Math.PI/2
  }
  // A clear winding channel between inner and outer rails, open at the
  // front and back except where the eight pairs of retaining cheeks sit.
  annulus([[.019,-.159],[.12,-.159],[.145,-.134],[.145,.134],[.12,.159],[.019,.159],[.019,-.159]],deep)
  annulus([[-.11,-.14],[-.091,-.159],[-.019,-.159],[-.019,.159],[-.091,.159],[-.11,.14],[-.11,-.14]],brass)
  const pitch=.0228,start=-Math.acos(.321/R),turn=winding(R,pitch,start)
  for(let j=0;j<N;j++){
   const z=(j-(N-1)*.5)*pitch
   named(mesh(turn,copper,[0,0,z],rim),'turn-'+j)
  }
  for(let i=0;i<8;i++){
   const clamp=group([0,0,0],rim);clamp.rotation.z=tau*i/8
   box([.137,.031,.371],marine,[0,R+.16,0],clamp)
   for(const sign of [-1,1]){
    box([.137,.263,.032],marine,[0,R+.02,.172*sign],clamp)
    const screw=bolt([0,R+.069,.19*sign],clamp,.035)
    if(sign<0)screw.rotation.y=Math.PI
   }
  }
  for(const s of [-1,1]){
   // The saddle straddles the winding, resting on the top of the deck.
   box([.528,.038,.803],graphite,[.437*s,-1.638,0],rim)
   for(const sign of [-1,1]){
    soft([.528,.131,.21],graphite,[.437*s,-1.5665,.296*sign],rim,.022)
    box([.114,.072,.061],graphite,[.437*s,-1.482,.174*sign],rim)
    bolt([.437*s,-1.499,.317*sign],rim,.046,'y')
   }
  }
  const spark=new T.SphereGeometry(.036,14,10),lit=basic('#ffe05a')
  const sparks=range(6,i=>named(mesh(spark,lit,[0,0,.263],rim),'current-'+i))
  const pivot=named(group([X,Y,0]),'tangent-dial')
  for(const sign of [-1,1]){
   stand(X,.663*sign,-1.413,1.355,.089)
   cyl('y',.129,.031,graphite,[0,-.2635,.663*sign],pivot)
  }
  // Share each mating plane from the two post pads to the bearing boss.
  for(const [r,bottom,top,m] of [[.887,-.248,-.0735,deep],[.918,-.0735,-.0145,gold],
    [.868,-.0145,-.006,cream],[.261,-.006,.01,steel]]){
   cyl('y',r,top-bottom,m,[0,(bottom+top)/2,0],pivot)
  }
  // Vertical bearing through the centre boss and a retaining screw below.
  ring('y',.462,.012,brass,[0,-.26,0],pivot)
  cyl('y',.081,.042,steel,[0,-.269,0],pivot,.068,24)
  box([.082,.004,.012],ink,[0,-.292,0],pivot)
  cyl('y',.054,.015,brass,[0,.0175,0],pivot,.041,28)
  const needleY=.069,cupSeat=.062,point=needleY+cupSeat,shoulder=.078
  cyl('y',.021,shoulder-.025,chrome,[0,(shoulder+.025)/2,0],pivot,.021,24)
  cyl('y',.021,point-shoulder,steel,[0,(point+shoulder)/2,0],pivot,0,24)
  ring('y',.84,.009,steel,[0,.003,0],pivot)
  // Stop the crosshairs at the steel centre plate and the long ticks.
  for(const sign of [-1,1]){
   box([.46,.004,.008],ink,[sign*.491,-.004,0],pivot)
   box([.008,.004,.46],ink,[0,-.004,sign*.491],pivot)
  }
  const flat=(str,w,h,x,z,color='#173853')=>text(str,w,h,[x,.005,z],pivot,color,-Math.PI/2,0,-Math.PI/2)
  // Local +X points to magnetic north and local +Z to magnetic east.
  for(let i=0;i<180;i++){
   const a=2*i*rad,big=i%5===0,len=big?.103:.051
   box([len,.007,big?.013:.007],ink,[(.824-len*.5)*Math.cos(a),-.0025,(.824-len*.5)*Math.sin(a)],pivot).rotation.y=-a
   if(big&&(i<=40||i>=140)&&i!==0)flat((i<=40?'+':'−')+2*Math.min(i,180-i),.105,.065,.659*Math.cos(a),.659*Math.sin(a))
  }
  for(const [i,str] of ['N','E','S','W'].entries())flat(str,.115,.116,.616*Math.cos(i*Math.PI/2),.616*Math.sin(i*Math.PI/2),i?'#11376b':'#bd3820')
  const needle=named(group([0,needleY,0],pivot),'tangent-needle')
  needle.rotation.y=-angle
  for(const sign of [-1,1]){
   // Reach into the short 2° marks, leaving the outer rim unobstructed.
   const tip=cyl('x',.088,.731,sign>0?red:steel,[sign*.4305,0,0],needle,.002,4)
   tip.rotation.z=-sign*Math.PI/2;tip.scale.x=.32;tip.scale.z=.956
  }
  const hub=[[.025,-.031],[.076,-.031],[.084,-.02],[.084,.034],[.072,.05],[.025,.05],[.025,-.031]]
  mesh(new T.LatheGeometry(hub.map(([r,y])=>new T.Vector2(r,y)),32),graphite,[0,0,0],needle)
  // The recess opens wider than the pivot cone. Only the central point
  // carries the needle, leaving its hub free to turn around the shank.
  const cap=[[0,cupSeat],[.017,.05],[.052,.05],[.042,.081],[0,.081]]
  mesh(new T.LatheGeometry(cap.map(([r,y])=>new T.Vector2(r,y)),24),gold,[0,0,0],needle)
  const vec=named(group([0,.199,0],pivot),'field-vectors')
  const factor=.772/Math.hypot(40,50.27)
  const nx=north*factor,ez=field*factor
  function vector(name,a,b,m){
   const v=named(group([0,0,0],vec),name)
   const end=new T.Vector3(...b),start=new T.Vector3(...a),r=end.distanceTo(start)
   if(r<1e-9){v.visible=false;return}
   const dir=end.clone().sub(start).normalize(),len=Math.min(.082,r*.41)
   const p=end.clone().addScaledVector(dir,-len)
   k.rod(a,p.toArray(),Math.min(.011,r*.078),m,v)
   const head=cyl('y',Math.min(.035,r*.215),len,m,end.clone().addScaledVector(dir,-len*.5).toArray(),v,0,20)
   head.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir)
  }
  vector('field-north',[0,0,0],[nx,0,0],sky)
  vector('field-east',[nx,0,0],[nx,0,ez],orange)
  vector('field-net',[0,.081,0],[nx,.081,ez],green)
  const panel=named(group([1.742,-.316,.099]),'tangent-control')
  soft([1.661,1.938,.835],deep,[0,0,0],panel,.113)
  rearPanel(panel,[0,0,-.42],1.244,1.319,'DC  /  A')
  soft([1.544,1.828,.113],cream,[0,0,.395],panel,.054)
  for(const i of [-1,1])for(const j of [-1,1])bolt([.692*i,.823*j,.456],panel,.033)
  for(const side of [-1,1])soft([.292,.171,.498],graphite,[.493*side,-1.0115,.006],panel)
  lcd(I.toFixed(1)+' A',1.161,.222,[0,.602,.497],panel)
  lcd(degrees.toFixed(1)+'°',1.161,.222,[0,.225,.497],panel,'#ffcb78')
  for(const [i,n] of turns.entries())button(n+' 匝',[(i-1)*.42,-.187,.498],1,i,.324,idx===i?aqua:marine,panel)
  button('−',[-.451,-.592,.513],0,Math.max(-1,+(I-.1).toFixed(1)),.329,deep,panel)
  button('⇄',[0,-.592,.513],0,-I,.391,red,panel)
  button('+',[.451,-.592,.513],0,Math.min(1,+(I+.1).toFixed(1)),.329,deep,panel)
  // The rear end goes directly to the red terminal. The front end passes
  // beneath the channel before returning to the insulated rear terminal.
  const outletY=R*Math.sin(start),span=N*pitch/2,exit=.175
  for(const sign of [-1,1]){
   const junction=[.321,outletY,sign*exit]
   k.rod([.321,outletY,sign*span],junction,.0104,copper,rim)
   if(sign<0){
    arc([junction,[.321,outletY,-.216],[.301,-1.403,-.25],[.301,-1.403,-.291]],.0104,copper,rim)
   }else{
    const bend=[.614,-1.537,exit]
    arc([junction,[.401,-1.402,exit],[.544,-1.402,exit],[.614,-1.442,exit],bend],.0104,copper,rim)
    k.rod(bend,[.614,-1.537,-exit],.0104,copper,rim)
    arc([[.614,-1.537,-exit],[.614,-1.435,-exit],[.573,-1.403,-.213],[.573,-1.403,-.291]],.0104,copper,rim)
   }
  }
  const leads=named(group(),'tangent-leads')
  for(const s of [-1,1]){
   const m=s<0?red:graphite,x=1.742+s*.452
   cyl('y',.067,.207,m,[x,.69,-.061],leads)
   fluted('y',.119,.104,m,[x,.775,-.061],leads,22)
   const terminal=X+.437+.136*s
   arc([[x,.817,-.061],[x,.972,-.289],[1.441+.319*s,.837,-.746-.136*s],[1.058+.173*s,-.962,-.856-.154*s],[.127+.13*s,-1.194,-.739-.119*s],[terminal,-.958,-.379],[terminal,-1.108,-.291]],.029,m,leads)
   cyl('y',.071,.045,m,[terminal,-1.2345,-.291],leads,.063,24)
   cyl('y',.041,.079,brass,[terminal,-1.1725,-.291],leads,.041,24)
   cyl('y',.059,.048,m,[terminal,-1.11,-.291],leads,.052,24)
  }
  k.label('有效绕组',[0,R,.03],'#8e471c',rim)
  const needleTag=k.label('磁针北端',[.659,.028,0],'#a13e1e',needle)
  k.label('改变电流',[0,-.62,.537],'#1a508f',panel)
  const nAxis=k.label('磁北分量',[nx,.013,0],'#11549b',vec)
  const coilTag=Math.abs(field)>1e-8?k.label('线圈分量',[nx,.013,ez],'#a85416',vec):null
  needleTag.pin=[0,-1];needleTag.gap=24
  nAxis.pin=[-1,0];nAxis.gap=38
  if(coilTag){coilTag.pin=[1,0];coilTag.gap=38}
  pack(pivot);pack(needle);pack(vec);pack(rim);pack(panel);pack(leads);pack()
  assemblies(k,['支座与立柱','支架让罗盘保持水平，使磁针转轴位于竖直圆线圈的中心。'],
   [rim,'圆线圈与绕组','黄色光点标出约定电流方向。沿导线方向弯曲右手四指，拇指指向线圈中心磁场的方向。'],
   [pivot,'罗盘刻度盘','零电流时把磁北作为零点。俯视时磁北向上，每小格为 2°，偏东读正值，偏西读负值。'],
   [needle,'磁针','红色北端沿合水平磁场。仅改变电流方向，偏角的正负号会反转，绝对值保持不变。'],
   [vec,'磁场合成图','地磁水平分量和线圈中心场互相垂直。橙箭头长度除以蓝箭头长度，得到偏角正切的绝对值。'],
   [panel,'电流控制器','固定匝数后，电流加倍，中心磁场随之加倍。比较前后两次偏角的正切，检验线性关系。'],
   [leads,'引线与接线柱','两根引线接入绕组。交换接线会改变电流方向，理想模型忽略引线自身的磁场。'])
  function update(t){
   sparks.forEach((p,j)=>{
    p.visible=Math.abs(I)>1e-8
    const a=t*.95*Math.sign(I)+j*tau/6
    p.position.set(R*Math.cos(a),R*Math.sin(a),.263)
   })
  }
  function setView(i){rim.visible=i===0||i===3;vec.visible=i===2}
  setView(0);update(0)
  return {setView,update}
 }
}
