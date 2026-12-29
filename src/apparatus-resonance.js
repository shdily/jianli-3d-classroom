import * as T from 'three'
import {apparatus,named,range,view,val,param,preset,choices,tau} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'

function measure([f,index,c]){
 const factor=1+2*index,lambda=100*c/f
 return [val('共鸣空气柱长',factor*lambda/4,'cm',2),val('波长',lambda,'cm',2),val('相邻共鸣间距',lambda/2,'cm',2),val('管内位移波节数',index+1,'个',0)]
}
export const resonance={
 id:'apparatus-resonance',name:'水柱共鸣管',field:'声波与共振',stage:'高中',
 question:'频率相同，水面下降多少，空气柱会从一次共鸣到下一次共鸣？',
 params:[param('声源频率',450,850,25,500,'Hz'),choices('共鸣位置',['第一次','第二次','第三次'],1),param('声速',320,360,5,340,'m/s')],
 views:[
  view('共鸣装置',.298,.153,[0,-.302,0],6.10,'点击右侧的序号键。水面会移到对应共鸣位置。注意蓝色水柱变短时，水面上方的空气柱变长。'),
  view('从管口量起',0,.01,[-1.019,-.174,.20],4.03,'长度标尺的零点在管口，每小格 1 cm。橙色线指向水面，读出共鸣时的空气柱长度。'),
  view('空气质点',-.122,.024,[-.945,-.148,.2],3.785,'细带表示各层空气的纵向往复位移。水面处是位移波节，管口处接近位移波腹。金色环标出波节，包含水面处。'),
  view('位移分布',0,.015,[1.107,.19,.235],3.775,'图上从下往上依次是水面和管口。橙点的左右偏移代表空气沿管轴的瞬时位移。两条细蓝线表示两个反向的极限位置。始终留在中线的点是波节。')
 ],
 measure,presets:[preset('第一段',500,0,340),preset('第二段',500,1,340),preset('第三段',500,2,340),preset('提高频率',750,1,340)],
 explain:'声音在管口与水面之间传播、反射。把水面近似看成封闭端，空气的纵向位移在这里为零，在敞口处达到最大振幅。第一次共鸣只要四分之一波长。每多容纳半个波长，就增加一个位移波节并再次满足两端条件。保持频率和声速不变，两次相邻共鸣位置的间距等于半个波长。',
 formula:'λ = c/f　｜　Lₙ = (2n − 1)λ/4　｜　Lₙ₊₁ − Lₙ = λ/2',
 limit:'一端封闭的等截面理想管，只显示前三个共鸣位置。忽略管口末端修正和损耗。表中波节数包含水面。波形图把各段空气柱等比例充满图框，位移沿横轴放大。动画减速，未模拟声压、响度或实际水流。',
 challenge:{question:'图中的声速为 340 m/s，声源频率为 500 Hz。第一次和第三次共鸣之间相隔多少厘米？',answer:'波长为 68 cm。三次共鸣所需的空气柱长度分别是 17、51、85 cm。第一与第三次相隔两个半波长，即 68 cm。'},
 sources:[['马里兰大学 · 水柱管共鸣的三个位置','https://lecdem.physics.umd.edu/h/h3/1874-h3-21.html'],['OpenStax · 声波驻波的简正模式','https://openstax.org/books/university-physics-volume-1/pages/17-4-normal-modes-of-a-standing-sound-wave']],
 related:['standing','wave','echo'],
 build(k,v){
  const [f,index]=v,[L,lambda]=measure(v).map(x=>x.value),factor=index*2+1
  const {group,mesh,mat,basic,box,soft,shape,cyl,ring,sleeve,chrome,steel,gold,cream,ink,graphite,marine,aqua,deep,blue,
   bolt,deck,stand,collar,arc,fluted,text,lcd,button,rearPanel,pack}=apparatus(k)
  const water=mat('#069be7',.77,.25,.206),cyan=basic('#54e6fa'),orange=basic('#ff8a39'),pale=basic('#9dbfd4'),glass=mat('#89e2fd',.087,.01,.16)
  const X=-.925,H=1.393,cm=.0314,Y=H-L*cm,bot=-1.817,base=-2.106,d=H-Y
  deck(4.976,2.209,base,'06   /   ACOUSTICS',blue)
  stand(-1.847,-.128,base,4.215,.07)
  const heights=[-1.547,1.251],clamps=named(group(),'resonance-clamps')
  const rulerX=X-.545,rulerBack=-.128-.139*(rulerX+1.847)/(X+1.847)+.032
  // Matching meridians keep the liner on the actual glass facets.
  function band(inner,outer,height,material,at,parent,segments=56){
   const e=height/2
   const section=[[inner,-e],[outer,-e],[outer,e],[inner,e],[inner,-e]]
   return mesh(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),segments),material,at,parent)
  }
  // Two saddles in one horizontal section. The first wraps the stand
  // collar, the second the pipe clamp. The ruler lands on a flat between.
  const arm=new T.Shape()
  for(let j=-4;j<=2;j++){
   const a=tau*j/48
   arm[j===-4?'moveTo':'lineTo'](-1.847+.103*Math.cos(a),-.128+.103*Math.sin(a))
  }
  arm.lineTo(rulerX-.073,rulerBack);arm.lineTo(rulerX+.073,rulerBack)
  for(let j=8;j>=0;j--){
   const a=tau*j/56
   arm.lineTo(X-.264*Math.sin(a),-.264*Math.cos(a))
  }
  arm.lineTo(X,-.306);arm.closePath()
  for(const h of heights){
   const holder=group([-1.847,h,-.128],clamps)
   band(.07,.103,.202,deep,[0,0,0],holder,48)
   for(const side of [-1,1])ring('y',.103,.008,steel,[0,side*.061,0],holder)
   cyl('z',.041,.069,steel,[0,0,.109],holder)
   fluted('z',.062,.055,gold,[0,0,.171],holder,14,chrome)
   named(shape(arm,.098,steel,[0,h,0],clamps,0),'resonance-arm').rotation.x=Math.PI/2
   named(band(.228,.236,.087,steel,[X,h,0],clamps),'resonance-liner')
   named(band(.236,.264,.069,graphite,[X,h,0],clamps),'resonance-band')
  }
  const glassTube=named(group([X,0,0]),'resonance-tube')
  for(const r of [.228,.216]){
   mesh(new T.CylinderGeometry(r,r,H-bot,56,1,true),glass,[0,(H+bot)/2,0],glassTube).renderOrder=2
  }
  ring('y',.223,.014,steel,[0,H,0],glassTube)
  cyl('y',.251,.082,graphite,[0,bot-.041,0],glassTube)
  ring('y',.243,.011,steel,[0,bot-.043,0],glassTube,40)
  const column=cyl('y',.215,Y-bot,water,[0,(Y+bot)/2,0],glassTube,.215,56)
  column.renderOrder=1
  // Keep the central water marker inside the stationary gold node ring.
  const level=named(cyl('y',.19,.006,cyan,[0,Y,0],glassTube),'resonance-level')
  for(const side of [-1,1])box([.008,H-bot,.01],pale,[.221*side,(H+bot)/2,.03],glassTube)
  const meter=named(group([rulerX,H,0]),'resonance-ruler')
  soft([.403,3.347,.092],deep,[0,-1.576,.061],meter,.02)
  for(const h of heights){
   cyl('z',.046,-.023-rulerBack,steel,[0,h-H,(rulerBack-.023)/2],meter)
   box([.271,.087,.038],graphite,[0,h-H,-.004],meter)
   for(const s of [-1,1])cyl('z',.022,.018,chrome,[s*.101,h-H,-.032],meter,.022,12)
  }
  // A narrow web fixes the T rail to the ruler. The slider wraps the
  // head with .002 clearance on each flank and either side of the web.
  box([.0125,3.246,.008],steel,[.20775,-1.574,.061],meter)
  box([.018,3.246,.043],steel,[.223,-1.574,.06],meter)
  const slide=new T.Shape([
   [.204,.0255],[.246,.0255],[.246,.128],[.204,.128],
   [.204,.067],[.212,.067],[.212,.0835],[.234,.0835],
   [.234,.0365],[.212,.0365],[.212,.055],[.204,.055]
  ].map(p=>new T.Vector2(...p)))
  shape(slide,.084,graphite,[0,Y-H,0],meter,0).rotation.x=Math.PI/2
  text('cm',.126,.070,[.061,.055,.109],meter)
  for(let n=0;n<=100;n++){
   const big=n%10===0,len=big?.178:n%5===0?.122:.081
   box([len,.006,.005],big?cream:pale,[.18-len/2,-cm*n,.1095],meter)
   if(big)text(n+'',.166,.1,[-.097,-cm*n,.112],meter)
  }
  named(box([.275,.012,.014],orange,[.161,Y-H,.135],meter),'resonance-index')
  box([.031,.081,.033],orange,[.291,Y-H,.1585],meter)
  const speaker=named(group([X,H+.279,0]),'resonance-source')
  for(const [rad,h,y,m] of [[.176,.0745,.12025,graphite],[.211,.061,.0525,steel],[.239,.07,-.013,marine]])cyl('y',rad,h,m,[0,y,0],speaker)
  sleeve('y',.174,.25,.038,gold,[0,-.067,0],speaker)
  const membrane=named(cyl('y',.186,.024,deep,[0,-.113,0],speaker),'resonance-membrane')
  const cap=mesh(new T.SphereGeometry(.069,20,6,0,tau,Math.PI/2,Math.PI/2),graphite,[0,-.012,0],membrane)
  cap.scale.y=.37
  for(const r of [.095,.147])ring('y',r,.006,marine,[0,-.018,0],membrane,32)
  // Thin flexible rim connects the oscillating cone to the rigid frame.
  const surround=named(sleeve('y',.174,.184,1,graphite,[0,-.0935,0],speaker),'resonance-surround')
  surround.scale.y=.015
  k.rod([-1.847,H+.395,-.128],[X-.17,H+.395,-.018],.045,chrome)
  cyl('x',.051,.078,steel,[-.192,.116,-.018],speaker)
  collar([-1.847,H+.395,-.128])
  const wires=named(group(),'resonance-wires')
  for(const sign of [-1,1]){
   const a=X+.072*sign,b=.642+sign*.174
   cyl('y',.032,.0325,gold,[.072*sign,.20775,0],speaker)
   cyl('y',.046,.034,deep,[.072*sign,.1745,0],speaker)
   // Separate the leads in depth while crossing the upper bracket. Both
   // enter the rear jacks along their axes, behind the controller case.
   arc([[a,1.896,0],[a,1.992+sign*.036,-.012],[a,2.036+sign*.059,-.12],[X+.17+sign*.12,2.051+sign*.059,-.283-sign*.087],
    [.013+sign*.07,1.936+sign*.037,-.563-sign*.108],[b-.065,1.313,-.55-sign*.099],
    [b,.952,-.507],[b,.87,-.434],[b,.87,-.36]],.021,sign>0?graphite:blue,wires)
   cyl('z',.057,.0825,steel,[b,.87,-.31875],wires)
   sleeve('z',.024,.039,.042,deep,[b,.87,-.381],wires)
  }
  const outlet=named(group([-.48,-1.914,.111]),'resonance-pump')
  // A bent connection clears the bottom plug, then turns into the valve.
  const tap=X-outlet.position.x
  arc([[tap,-.023,-.111],[tap,-.058,-.111],[tap+.038,-.091,-.109],
   [-.311,-.102,-.084],[-.249,-.08,-.059],[-.211,-.018,-.022],[-.189,0,-.021],[-.161,0,-.021]],.041,gold,outlet)
  cyl('y',.077,.038,gold,[tap,-.004,-.111],outlet)
  // Both the inlet and the foot terminate on the barrel's 48-sided wall.
  const inlet=new T.Shape(),foot=new T.Shape()
  inlet.moveTo(-.161,-.057);foot.moveTo(-.095,-.192)
  for(let i=-5;i<=5;i++){
   const a=i*tau/48,x=.113*Math.sin(a),y=-.113*Math.cos(a)
   foot.lineTo(x,y)
   if(Math.abs(i)<=4)inlet.lineTo(y,x)
  }
  inlet.lineTo(-.161,.057);inlet.closePath()
  foot.lineTo(.095,-.192);foot.closePath()
  named(shape(foot,.154,graphite,[0,0,-.012],outlet,0),'resonance-valve-seat')
  named(shape(inlet,.112,steel,[0,0,-.021],outlet,0),'resonance-inlet')
  named(cyl('z',.113,.2,deep,[0,0,0],outlet),'resonance-barrel')
  fluted('z',.162,.122,marine,[0,0,.161],outlet,22,steel)
  const air=named(group([X,Y,0]),'resonance-air')
  ;range(index+1,j=>named(ring('y',.202,.009,gold,[0,j*cm*lambda/2,0],air,28),'resonance-node-'+j))
  const count=12*factor
  const layer=new T.CylinderGeometry(.163,.163,.006,24)
  const slabs=range(count+1,j=>{
   const plate=named(mesh(layer,j===count?orange:cyan,[0,d*j/count,0],air),'resonance-slab-'+j)
   // The zero-displacement layer coincides with the water surface.
   if(!j)plate.visible=false
   return plate
  })
  const panel=named(group([1.111,.145,.037]),'resonance-control')
  soft([1.996,3.406,.499],deep,[0,0,-.065],panel,.112)
  rearPanel(panel,[0,-.331,-.3305],1.591,1.778,'ACOUSTICS    /    Hz')
  soft([1.878,3.266,.0645],cream,[0,0,.21675],panel,.032)
  const display=named(group([0,0,0],panel),'resonance-display')
  soft([1.71,2.03,.0195],ink,[0,.408,.25875],display,.009)
  soft([.68,.167,.016],cream,[0,1.524,.257],display,.008)
  for(const side of [-1,1]){
   // Keep the whole washer on the flat, inboard of the rounded lip.
   for(const sign of [-1,1])bolt([.839*sign,1.536*side,.255],panel,.033)
   soft([.278,.548,.364],graphite,[.637*side,-1.977,-.065],panel)
   for(let i=0;i<5;i++)box([.013,.023,.344],graphite,[side*.999,.61+.113*i,0],panel)
  }
  text('纵向位移',.56,.111,[0,1.524,.27],display,'#183a5c')
  text('管口',.254,.123,[-.624,1.214,.287],display)
  text('水面',.254,.123,[-.624,-.416,.287],display)
  text('0',.125,.103,[.084,-.505,.287],display)
  text('−',.124,.119,[-.277,-.505,.287],display)
  text('+',.124,.111,[.462,-.505,.287],display)
  const plot=named(group([.105,-.366,.294],display),'resonance-plot')
  const chartHeight=1.619
  for(let i=0;i<=12;i++){
   box([1.118,.004,.004],graphite,[0,i*chartHeight/12,-.020],plot)
  }
  box([.01,chartHeight,.004],pale,[0,chartHeight*.5,-.014],plot)
  ;range(index+1,j=>{
   const q=2*j/factor
   return named(box([1.112,.013,.008],gold,[0,q*chartHeight,-.007],plot),'resonance-node-line-'+j)
  })
  const n=91,profile=range(n,i=>[.492*Math.sin(i/(n-1)*factor*Math.PI/2),chartHeight*i/(n-1),0])
  const curve=new T.BufferGeometry().setFromPoints(profile.map(p=>new T.Vector3(...p)))
  // The two fine lines are the signed extreme displacements. Their envelope
  // does not move. The bright points and interpolated curve track one instant.
  for(const flip of [1,-1]){
   const edge=new T.Line(curve.clone(),new T.LineBasicMaterial({color:'#46759e'}));edge.scale.x=flip
   plot.add(edge)
  }
  const scan=named(new T.Line(curve,new T.LineBasicMaterial({color:'#ffd081'})),'resonance-trace')
  scan.position.z=.005
  plot.add(scan)
  const bead=new T.SphereGeometry(.017,12,8)
  const dots=range(31,i=>named(mesh(bead,orange,[profile[3*i][0],profile[3*i][1],.026],plot),'resonance-dot-'+i))
  lcd(f+' Hz',.669,.202,[-.411,-.816,.319],panel)
  lcd(L.toFixed(2)+' cm',.869,.202,[.436,-.816,.319],panel,'#ffd888')
  for(let i=0;i<3;i++)button('第 '+(i+1)+' 次',[(i-1)*.542,-1.219,.3215],1,i,.472,i===index?aqua:marine,panel)
  text('AIR    COLUMN',1.008,.141,[0,-1.476,.27],panel,'#195379')
  k.label('声源',[0,.13,0],'#934813',speaker)
  k.label('水面',[0,Y,0],'#006f92',glassTube).pin=[1,0]
  k.label('位移图',[.823,.739,.3],'#145790',panel).pin=[1,0]
  pack(clamps);pack(meter);pack(membrane);pack(speaker);pack(wires);pack(glassTube);pack(outlet);pack(plot);pack(panel);pack()
  assemblies(k,['底座与立柱','从底座沿立柱往上看。上端的支臂固定声源，让振膜对准管口。切换共鸣位置时，声源和管口之间的距离保持不变。'],
   [clamps,'管夹与支臂','转到背面，找出上下两根支臂。它们把管夹和标尺固定在同一根立柱上，水面移动时标尺零点仍与管口齐平。'],
   [speaker,'声源外壳','从下方看声源，金色外圈固定振膜的悬边。合拢后提高声源频率，保持声速不变，观察同一次共鸣所需的空气柱怎样缩短。'],
   [[membrane,surround],'振膜与悬边','振膜上下往复，带动管口附近的空气振动。外圈的柔性悬边随它伸缩。动画放慢了振动，实际每秒的振动次数看频率读数。'],
   [wires,'信号导线与插头','沿两根导线从控制器背面的插头找到声源接线柱。控制器提供交变电信号，声源把它转为振膜的机械振动。'],
   [glassTube,'共鸣管','观察敞开的上端和装有底塞的下端。管口附近是位移波腹。测量共鸣长度时，从管口量到水面即可。'],
   [[column,level],'水柱与水面','亮蓝色圆面标出水位。选下一次共鸣，观察水柱下降、空气柱变长。模型把水面近似看作封闭端，紧靠水面的空气位移为零。'],
   [outlet,'调水阀与弯管','从管底沿弯管找到带旋钮的调水阀。实际装置可通过调节水位改变空气柱长度。这里用控制器上的序号键直接选取共鸣水位。'],
   [air,'空气柱与波节','选第三次共鸣，从水面向上数三个金环。相邻位移波节相隔半个波长，最上面的波节到管口只剩四分之一个波长。'],
   [meter,'管口标尺','从零刻度向下读到橙色指针，每小格为 1 cm。保持声源频率和声速不变，把相邻两次读数之差乘二，就得到波长。'],
   [panel,'频率与共鸣控制器','先将声源设为 500 Hz、声速设为 340 m/s，再依次点三个序号键。记录每次的空气柱长度，比较前后两次增加的长度。'],
   [display,'纵向位移图','图的下端对应水面，上端对应管口。橙点的左右偏移表示空气沿管轴的位移。沿金线找始终留在中线上的点，它们对应管中的位移波节。'])
  return {setView(i){meter.visible=i!==2},update(t){
   const phase=Math.cos(tau*(f/1250)*t)
   membrane.position.y=-.113+.012*Math.sin(tau*(f/1250)*t)
   const edge=membrane.position.y+.012
   surround.scale.y=-.086-edge
   surround.position.y=(edge-.086)/2
   for(let i=0;i<slabs.length;i++){
    const p=i/count
    slabs[i].position.y=d*p+.57*(d/count)*Math.sin(p*factor*Math.PI/2)*phase
   }
   scan.scale.x=phase
   for(let i=0;i<dots.length;i++)dots[i].position.x=profile[i*3][0]*phase
  }}
 }
}
