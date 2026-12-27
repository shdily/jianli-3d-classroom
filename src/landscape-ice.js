import {terrain,parameter as p,options,preset as test,reading as read,camera as lens,pal as C,PI,tau,scaleBar} from './landscape-kit.js'

// Each tank initially has the same waterline. The left tank contains less
// liquid because part of its volume has already been displaced by the ice.
export function levels([mass,percent,area,salt]){
 const rho=salt?1025:1000
 const melt=mass*percent/100,remaining=mass-melt
 const landMM=melt/area,seaMM=landMM*(rho-1000)/rho
 const side=Math.cbrt(remaining/917)
 return {melt,remaining,rho,side,draft:side*917/rho,seaMM,landMM}
}
function build(k,vs){
 const state=levels(vs),{melt,side,draft,landMM,seaMM}=state
 const [mass,percent,area,salt]=vs
 const w=terrain(k,11.29,6.44)
 const {group,soft,box,ball,rod,drum,tag,display,floor}=w
 const surface=.189+2.24
 const cold=['#109dd3','#55d2f1','#a4ecfe','#e7fbff']
 const horizontal=4.45/Math.sqrt(area),vertical=7
 function ice(p,parent,name,floating){
  const g=group(p,parent);g.name=name
  if(side<=0){g.visible=false;return}
  g.scale.set(horizontal*side,vertical*side,horizontal*side)
  // Parallel strata keep each block an exact unit cube. Fine lines on the cut
  // faces are visual marks only. The volume used above is never rounded.
  let y=0
  const parts=floating?[draft/side*.35,draft/side*.65,1-draft/side]:[.277,.413,.31]
  for(const [i,thickness] of parts.entries()){
   box([0,y+thickness/2,0],[1,thickness,1],cold[i+(floating?0:1)],g,undefined,'matte')
   y+=thickness
  }
  if(floating)box([0,1.001,0],[1,.002,1],cold[3],g)
  for(let j=0;j<4;j++){
   const a=-.395+j*.213
   rod([a,.994,.498],[a+.065,.715,.505],.006,cold[3],g)
   rod([a+.065,.715,.505],[a+.202,.634,.505],.004,cold[2],g)
   rod([a,1.003,.493],[a+.127,1.003,.212],.006,cold[2],g)
   rod([a+.127,1.003,.212],[a+.123,1.003,-.486],.004,cold[2],g)
  }
  k.bind(g,1,Math.min(100,percent+10))
 }
 const displays=[]
 for(const [index,rise] of [seaMM,landMM].entries()){
  const x=index?2.731:-2.731,waterline=surface+rise*.007
  const tank=group([x,0,-.164],floor)
  const body=group([0,0,0],tank);body.name=index?'land pool':'floating pool'
  const tint=index?C.orange:C.teal
  soft([0,.11,0],[4.788,.158,4.775],C.navy,tank)
  box([0,.185,0],[4.45,.02,4.45],C.blue,tank)
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const a=sx*2.285,b=sz*2.285
   rod([a,.141,b],[a,3.461,b],.061,C.steel,tank)
   drum([a,.251,b],.114,.237,tint,tank)
   drum([a,3.449,b],.098,.157,C.navy,tank)
   drum([a,3.56,b],.057,.075,C.silver,tank,'y',6)
  }
  // Frame only, so the thin surface and the displacement can be viewed intact.
  for(const sx of [-1,1]){
   box([2.274*sx,3.423,0],[.08,.091,4.568],C.silver,tank)
   for(const angle of [0,PI/2]){
    const at=(y)=>angle===0?[0,y,2.266*sx]:[2.266*sx,y,0]
    box(at(.313),[4.489,.087,.042],C.silver,tank,[0,angle,0])
    box(at(surface),[4.485,.026,.032],C.amber,tank,[0,angle,0],'light')
   }
  }
  box([0,3.43,-2.281],[4.57,.079,.075],C.silver,tank)
  const waterH=waterline-.189
  const water=k.box([4.45,waterH,4.45],k.mat(salt?'#1595e5':'#00b9da',.266,.02,.34),[0,.189+waterH/2,0],body)
  water.name='waterline '+index
  const plane=k.box([4.45,.008,4.45],k.mat('#39e7f7',.26,.12,.23),[0,waterline,0],body)
  plane.name='water surface '+index
  for(const sign of [-1,1]){
   box([0,waterline,sign*2.235],[4.463,.027,.022],C.aqua,body,undefined,'light')
   box([sign*2.235,waterline,0],[.026,.027,4.459],C.aqua,body,undefined,'light')
  }
  const marker=w.scale(surface,surface+.7,1.889,2.329,20,rise/100,tank)
  marker.name='tank pointer '+index
  const label=display('water change '+index,[0,.772,2.7],2.898,.934,'+'+rise.toFixed(2)+' mm',index?C.lemon:C.aqua,tank,.18,index?'陆冰融水入池':'浮冰原位融化')
  displays.push(label)
  const gauge=group([-1.926,0,1.834],tank)
  rod([0,.16,0],[0,3.693,0],.039,C.steel,gauge)
  drum([0,3.629,0],.112,.142,C.navy,gauge)
  ball([0,3.738,0],.073,C.orange,gauge,'light')
  const disc=group([0,waterline,0],gauge)
  drum([0,.04,0],.208,.08,C.snow,disc)
  w.torus([0,.058,0],.195,.042,tint,disc)

  // The sentinel floats move along vertical guides. Only rings animate.
  const ripple=group([0,.013,0],disc)
  w.torus([0,0,0],.255,.011,C.snow,ripple)
  w.actions.push(t=>{ripple.scale.setScalar(.9+.132*(Math.sin(t*3)+1))})
  if(!index)ice([0,waterline-draft*vertical,0],tank,'floating ice',true)
  else{
   // The ice on the ledge does not touch or displace the water.
   const shelf=group([0,3.612,-.638],tank)
   for(const j of [-1,1]){
    rod([2.274*j,3.436,-2.28],[1.605*j,3.522,-1.899],.112,C.silver,tank)
    rod([2.274*j,3.436,.785],[1.605*j,3.522,.662],.103,C.steel,tank)
   }
   for(let j=0;j<3;j++)soft([0,-.079-.116*j,0],[3.579-.149*j,.144,3.237-.133*j],['#bda27f','#9c795c','#806859'][j],shelf)
   for(let j=0;j<5;j++)box([-1.525+.763*j,-.102,1.61],[.078,.116,.036],C.lemon,shelf)
   ice([0,0,0],shelf,'land ice',false)
   const lip=group([.553,-.118,1.81],shelf,[-.011,0,0])
   box([0,0,0],[.638,.067,.769],C.steel,lip)
   for(const a of [-1,1])box([a*.285,.061,0],[.055,.1,.77],C.navy,lip)
   if(melt>0&&melt<mass){
    box([0,.048,0],[.477,.045,.757],C.lagoon,lip)
    w.pulseDots('meltwater',22,.039,C.sky,tank,(node,i,t)=>{
     const start=3.54,q=(t*.989+i/22)%1
     node.position.set(.553+Math.sin(i*19.22)*.18,start-(start-waterline)*q*q,1.558+.156*q)
     node.scale.y*=1.8
    })
   }
  }
  tag(index?'陆冰 · 未先排水':'浮冰 · 已排开池水',[x,index?3.62+side*7:surface+side*7-draft*7,-.29],index?C.orange:C.blue,[0,index?2:1])
 }
 scaleBar(w,floor,0,2.745,1.59,percent/100,C.orange,C.sky)
 const meter=display('melt fraction',[0,.752,2.62],1.083,.748,percent+'%',C.snow,floor,.216,'已融')
 tag('起始水位线 · 橙色',[-.215,surface,2.114],C.navy,[3])
 return w.finish(i=>{meter.visible=displays[0].visible=displays[1].visible=i===0||i===3})
}
export const ice={
 id:'landscape-ice',name:'两座融冰水槽',field:'水圈与冰冻圈',stage:'初中',
 question:'同样质量的浮冰和陆冰融化，为什么池面上升的高度不同？',
 params:[p('每块冰的初始质量',2,12,1,9,'kg'),p('已融化比例',0,100,10,40,'%'),p('每池水面面积',.12,.48,.04,.16,'m²'),options('原池水',['淡水','较密的咸水'],1)],
 views:[
  lens('两池对照',.293,.389,[0,1.878,0],9.642,'两池起始水位相同。左块已排开等重的水，右块由托架支撑。点冰块可将已融化比例增加十个百分点。'),
  lens('浮冰吃水',.36,.175,[-2.646,2.074,.153],4.79,'看水下的蓝色部分。切换淡水和咸水时，同一块冰的吃水深度不同。'),
  lens('陆冰融水',.506,.22,[2.785,2.95,0],6.115,'托架始终高于水面。橙色水位基准不动，融水使青色水面上升。水滴示意融水的去向。'),
  lens('同标尺读数',0,.019,[0,1.887,2.322],7.257,'从正面比较两池读数。右前方刻度每小格代表 5 mm。两块冰全部融化时，试着比较两池水位变化。')
 ],
 measure(vs){const q=levels(vs);return [read('陆冰池上升',q.landMM,'mm',2),read('浮冰池上升',q.seaMM,'mm',3),read('每块已融质量',q.melt,'kg',1),read('浮冰吃水',q.draft*1000,'mm',1)]},
 presets:[test('淡水融尽',9,100,.16,0),test('咸水融尽',9,100,.16,1),test('起始排水',9,0,.16,1),test('融化一半',9,50,.16,1)],
 formula:'陆冰池 Δh = m/(ρ淡 A)。浮冰池 Δh = m(1/ρ淡 − 1/ρ池)/A。m 为已融质量，A 为水面面积。代入 kg、kg/m³ 和 m² 后，结果为 m。',
 explain:'浮冰融化前已排开等重的池水。淡水池中相同质量的融水刚好补上这部分体积，所以液面不变。咸水比淡水密度大，原先排开的体积较小，浮冰融化后液面会略升。陆冰原先不排水，若融水全部进入池中，就增加了整份融水的体积。',
 limit:'两槽等截面，起始水深均为 0.32 m。把冰视为纯水冰，冰、融水、咸水密度分别近取 917、1000、1025 kg/m³。不计混合体积变化、热膨胀和陆地回弹。冰块为等效立方体，宽度按当前池面缩放，水位始终用同一竖向比例。无法由此直接预测海平面。',
 challenge:{question:'各融化 9 kg，水面面积均为 0.16 m²。咸水中浮冰造成的升幅是陆冰的几分之一？',answer:'比值为 1 − 1000/1025 = 1/41。浮冰池约升 1.37 mm，陆冰池升 56.25 mm。'},
 sources:[['美国国家冰雪数据中心 · 浮冰融化与海面','https://nsidc.org/learn/ask-scientist/does-sea-ice-melt-raise-sea-level'],['NASA · 海冰与陆地冰的区别','https://sealevel.nasa.gov/news/261/melting-ocean-ice-affects-sea-level-unlike-ice-cubes-in-a-glass']],
 related:['buoyancy','displacement','melting','area'],build
}
