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
  const {group,mesh,mat,basic,box,soft,ball,cyl,ring,chrome,steel,gold,cream,ink,graphite,marine,aqua,deep,blue,
   bolt,deck,stand,collar,arc,fluted,text,lcd,button,rearPanel,pack}=apparatus(k)
  const water=mat('#069be7',.77,.25,.206),cyan=basic('#54e6fa'),orange=basic('#ff8a39'),pale=basic('#9dbfd4'),glass=mat('#89e2fd',.147,.01,.16)
  const X=-.925,H=1.393,cm=.0314,Y=H-L*cm,bot=-1.817,base=-2.106,d=H-Y
  deck(4.976,2.209,base,'06   /   ACOUSTICS',blue)
  stand(-1.847,-.128,base,4.215,.07)
  for(const h of [-1.547,1.251]){
   collar([-1.847,h,-.128])
   k.rod([-1.847,h,-.128],[X,h,-.267],.049,steel)
   ring('y',.238,.026,graphite,[X,h,0])
  }
  const glassTube=named(group([X,0,0]),'resonance-tube')
  mesh(new T.CylinderGeometry(.228,.228,H-bot,56,1,true),glass,[0,(H+bot)/2,0],glassTube)
  ring('y',.228,.022,steel,[0,H,0],glassTube)
  cyl('y',.251,.127,graphite,[0,bot-.056,0],glassTube)
  cyl('y',.213,Y-bot,water,[0,(Y+bot)/2,0],glassTube)
  named(cyl('y',.217,.008,cyan,[0,Y,0],glassTube),'resonance-level')
  for(const side of [-1,1])box([.012,H-bot,.01],pale,[.218*side,(H+bot)/2,.03],glassTube)
  const meter=named(group([X-.545,H,0]),'resonance-ruler')
  soft([.403,3.347,.092],deep,[0,-1.576,.061],meter,.041)
  text('cm',.126,.070,[.061,.055,.109],meter)
  for(let n=0;n<=100;n++){
   const big=n%10===0,len=big?.178:n%5===0?.122:.081
   box([len,.006,.005],big?cream:pale,[.198-len/2,-cm*n,.111],meter)
   if(big)text(n+'',.166,.1,[-.097,-cm*n,.112],meter)
  }
  named(box([.275,.012,.014],orange,[.161,Y-H,.135],meter),'resonance-index')
  box([.031,.081,.033],orange,[.308,Y-H,.126],meter)
  const speaker=named(group([X,H+.279,0]),'resonance-source')
  for(const [rad,h,y,m] of [[.176,.093,.111,graphite],[.211,.072,.055,steel],[.239,.075,-.006,marine],[.25,.038,-.067,gold]])cyl('y',rad,h,m,[0,y,0],speaker)
  const membrane=named(cyl('y',.186,.024,deep,[0,-.113,0],speaker),'resonance-membrane')
  // Thin flexible rim connects the oscillating cone to the rigid frame.
  const surround=named(cyl('y',.182,1,graphite,[0,-.1,0],speaker),'resonance-surround')
  k.rod([-1.847,H+.395,-.128],[X,H+.395,0],.062,chrome)
  collar([-1.847,H+.395,-.128])
  const wires=named(group(),'resonance-wires')
  for(const sign of [-1,1]){
   cyl('y',.032,.094,gold,[.072*sign,.188,0],speaker)
   arc([[X+.072*sign,1.884,0],[X+.09*sign,2.008,-.112],[.013+sign*.035,1.917,-.529],[.384+sign*.1,1.394,-.462],[.642+sign*.174,.87,-.304]],.021,sign>0?graphite:blue,wires)
   cyl('z',.057,.094,steel,[.642+sign*.174,.87,-.313],wires)
  }
  const outlet=named(group([-.48,-1.914,.111]),'resonance-pump')
  cyl('x',.056,.537,gold,[-.251,0,-.09],outlet)
  cyl('y',.097,.135,graphite,[0,-.127,-.055],outlet)
  cyl('y',.077,.206,gold,[X+.48,-.048,-.111],outlet)
  cyl('z',.113,.2,deep,[0,0,0],outlet)
  fluted('z',.162,.122,marine,[0,0,.143],outlet,22,steel)
  const air=named(group([X,Y,0]),'resonance-air')
  ;range(index+1,j=>named(ring('y',.202,.009,gold,[0,j*cm*lambda/2,0],air,28),'resonance-node-'+j))
  const count=12*factor
  const slabs=range(count+1,j=>{
   const plate=named(cyl('y',.163,.006,j===count?orange:cyan,[0,d*j/count,0],air,.163,24),'resonance-slab-'+j)
   // The zero-displacement layer coincides with the water surface.
   if(!j)plate.visible=false
   return plate
  })
  const panel=named(group([1.111,.145,.037]),'resonance-control')
  soft([1.996,3.406,.499],deep,[0,0,-.065],panel,.112)
  rearPanel(panel,[0,-.331,-.32],1.591,1.778,'ACOUSTICS    /    Hz')
  soft([1.878,3.266,.108],cream,[0,0,.195],panel,.066)
  soft([1.71,2.03,.049],ink,[0,.408,.244],panel,.033)
  for(const side of [-1,1]){
   for(const sign of [-1,1])bolt([.839*sign,1.547*side,.263],panel,.033)
   soft([.278,.58,.567],graphite,[.637*side,-1.958,-.027],panel)
   for(let i=0;i<5;i++)box([.013,.023,.344],graphite,[side*.999,.61+.113*i,0],panel)
  }
  text('纵向位移',.56,.111,[0,1.524,.27],panel,'#183a5c')
  text('管口',.254,.123,[-.624,1.214,.287],panel)
  text('水面',.254,.123,[-.624,-.416,.287],panel)
  text('0',.125,.103,[.084,-.505,.287],panel)
  text('−',.124,.119,[-.277,-.505,.287],panel)
  text('+',.124,.111,[.462,-.505,.287],panel)
  const plot=named(group([.105,-.366,.294],panel),'resonance-plot')
  const chartHeight=1.619
  for(let i=0;i<=12;i++){
   box([1.118,.004,.004],graphite,[0,i*chartHeight/12,-.01],plot)
  }
  box([.01,chartHeight,.004],pale,[0,chartHeight*.5,-.008],plot)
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
  plot.add(scan)
  const dots=range(31,i=>named(ball(.017,orange,[profile[3*i][0],profile[3*i][1],.011],plot),'resonance-dot-'+i))
  lcd(f+' Hz',.669,.202,[-.411,-.816,.308],panel)
  lcd(L.toFixed(2)+' cm',.869,.202,[.436,-.816,.308],panel,'#ffd888')
  for(let i=0;i<3;i++)button('第 '+(i+1)+' 次',[(i-1)*.542,-1.219,.308],1,i,.472,i===index?aqua:marine,panel)
  text('AIR    COLUMN',1.008,.141,[0,-1.476,.27],panel,'#195379')
  k.label('声源',[0,.13,0],'#934813',speaker)
  k.label('水面',[0,Y,0],'#006f92',glassTube)
  k.label('位移图',[.144,.739,.3],'#145790',panel)
  pack(meter);pack(speaker);pack(wires);pack(glassTube);pack(outlet);pack(plot);pack(panel);pack()
  assemblies(k,['支架与管夹','管夹保持管轴竖直，水面水平。刻度尺的零点对准管口，所以读到的是上方空气柱的长度。'],
   [[speaker,wires],'声源与振膜','振膜带动空气沿管轴往复运动。在声速固定时，频率越高，波长越短，同一次共鸣所需的空气柱也越短。'],
   [[glassTube,outlet],'共鸣管与调水阀','阀门调节水位。水面近似封闭端，位移为零。降低水位会增大从水面到管口的距离。'],
   [air,'空气柱与波节','金环处的空气位移始终为零。相邻波节间隔半个波长，最上一个波节到管口仅隔四分之一波长。'],
   [meter,'管口标尺','从上向下读到橙色标记。将相邻两次共鸣的长度相减，再乘二，就得到波长。'],
   [panel,'频率与共鸣控制器','固定频率和声速，依次选第一、第二、第三次共鸣。比较两次长度差，检验它们是否相同。'],
   [plot,'纵向位移图','横轴放大表示轴向位移。瞬时曲线在两条极限曲线间往复，始终留在中线的点对应波节。'])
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
