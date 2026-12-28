import * as T from 'three'
import {terrain,parameter as p,options,preset as test,reading as read,camera as lens,pal as C,PI,tau,scaleBar} from './landscape-kit.js'
import {unit} from './workshop-units.js'

// Each tank initially has the same waterline. The left tank contains less
// liquid because part of its volume has already been displaced by the ice.
export function levels([mass,percent,area,salt]){
 const rho=salt?1025:1000
 const melt=mass*percent/100,remaining=mass-melt
 const landMM=melt/area,seaMM=landMM*(rho-1000)/rho
 const side=Math.cbrt(remaining/917)
 return {melt,remaining,rho,side,draft:side*917/rho,seaMM,landMM}
}
// The ledge forms the bed of the runoff. Start on the front face of
// the remaining ice, even when its whole width is to the left of the lip.
function runoff(front,lip,width,depth){
 const half=Math.min(.184,front*.42),start=Math.min(lip.x,front-half-.02)
 const n=12,film=new T.PlaneGeometry(1,1,3,n)
 const p=film.attributes.position
 for(let i=0;i<=n;i++){
  const t=i/n,u=t*t*(3-2*t)
  const x=start+(lip.x-start)*u,r=half+(width/2-half)*u
  const z=front+(lip.z-front)*t,h=depth+.012*(1-t)
  // Two wet edges sit on the deck. The free surface falls to the
  // exact width and depth of the first section inside the channel.
  p.setXYZ(4*i,x-r,0,z)
  p.setXYZ(4*i+1,x-r,h,z)
  p.setXYZ(4*i+2,x+r,h,z)
  p.setXYZ(4*i+3,x+r,0,z)
 }
 film.computeVertexNormals()
 return film
}
function build(k,vs){
 const state=levels(vs),{melt,side,draft,landMM,seaMM}=state
 const [mass,percent,area,salt]=vs
 const w=terrain(k,11.29,6.44)
 const {group,soft,box,ball,rod,drum,tag,display,floor}=w
 unit(floor,'实验台底座','底座同时托住两池和读数屏。两池从同一水位起算，比较时看各自上升了多少毫米。')
 const surface=.189+2.24
 const cold=['#109dd3','#55d2f1','#a4ecfe','#e7fbff']
 const horizontal=4.45/Math.sqrt(area),vertical=7
 function ice(p,parent,name,floating){
  const g=group(p,parent);g.name=name
  if(side<=0){g.visible=false;return}
  unit(g,floating?'浮冰':'陆冰',floating?'吃水深度由浮力平衡决定。蓝色浸水部分原本已排开与整块浮冰等重的水。':'冰由岸上的托架承重。融化前没有占用水槽容积，流进槽里的每一份融水都增加水量。')
  g.scale.set(horizontal*side,vertical*side,horizontal*side)
  // Parallel strata keep each block an exact unit cube. Fine lines on the cut
  // faces are visual marks only. The volume used above is never rounded.
  let y=0
  const parts=floating?[draft/side*.35,draft/side*.65,1-draft/side-.002,.002]:[.277,.413,.31]
  for(const [i,thickness] of parts.entries()){
   box([0,y+thickness/2,0],[1,thickness,1],cold[i+(floating?0:1)],g,undefined,'matte')
   y+=thickness
  }
  // Flush markings do not add material above the measured freeboard.
  // A depth bias keeps them legible even when the ice is almost gone.
  const points=[],colors=[]
  function stripe(a,b,width,tone){
   const color=new T.Color(tone)
   for(const [p,s] of [[a,-1],[b,-1],[b,1],[a,-1],[b,1],[a,1]]){
    points.push(p[0]+s*width,p[1],p[2])
    colors.push(...color.toArray())
   }
  }
  for(let j=0;j<4;j++){
   const a=-.395+j*.206
   for(const z of [-.5,.5]){
    const start=z>0?a:a+.123
    stripe([start,1,z],[start+.065,.715,z],.006,cold[3])
    stripe([start+.065,.715,z],[start+.133,.634,z],.004,cold[2])
   }
   stripe([a,1,.5],[a+.127,1,.212],.006,cold[2])
   stripe([a+.127,1,.212],[a+.123,1,-.5],.004,cold[2])
  }
  const cracks=new T.BufferGeometry()
  cracks.setAttribute('position',new T.Float32BufferAttribute(points,3))
  cracks.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  k.mesh(cracks,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,
   polygonOffsetFactor:-1,polygonOffsetUnits:-1}),[0,0,0],g)
  k.bind(g,1,Math.min(100,percent+10))
 }
 function feet(panel,width,z){
  // Undo the display tilt for its feet without detaching them in the
  // exploded view. Each brace ends on the panel's rear face.
  const upright=group([0,0,0],panel,[-panel.rotation.x,0,0])
  const y=.008-panel.position.y
  for(const x of [-width,width]){
   const end=new T.Vector3(x,-.26,-.0495).applyEuler(panel.rotation)
   box([x,y+.027,z],[.15,.054,.184],C.navy,upright)
   rod([x,y+.054,z],end.toArray(),.038,C.steel,upright)
  }
 }
 const displays=[]
 for(const [index,rise] of [seaMM,landMM].entries()){
  const x=index?2.731:-2.731,waterline=surface+rise*.007
  const tank=group([x,0,-.164],floor)
  const body=group([0,0,0],tank);body.name=index?'land pool':'floating pool'
  unit(tank,index?'陆冰池与托架':'浮冰池与标尺',index?'托架高于最高水面。融水顺导流槽流入池中，除以池面面积就得到水位升幅。':'橙色基准线标出初始水位。每小格表示 5 毫米，浮冰融化后要比较融水体积与原排水体积。')
  unit(body,index?'陆冰池水体':'浮冰池水体',index?'池水增加的体积等于全部流入的融水体积。相同融水量分摊到更大面积上，升幅更小。':'淡水融化后刚好填补原排开的体积。咸水密度较大，同质量融水占的体积略大于原排开的体积。')
  const tint=index?C.orange:C.teal
  soft([0,.0885,0],[4.788,.161,4.775],C.navy,tank)
  box([0,.179,0],[4.45,.02,4.45],C.blue,tank)
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const a=sx*2.285,b=sz*2.285
   rod([a,.37,b],[a,3.37,b],.061,C.steel,tank)
   drum([a,.2695,b],.114,.201,tint,tank,'y',16)
   drum([a,3.449,b],.098,.158,C.navy,tank,'y',16)
   drum([a,3.5655,b],.057,.075,C.silver,tank,'y',6)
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
  // The solid pool floor already closes the bottom. Cut the surface
  // around both the guide and the floating ice.
  const wet=new T.BoxGeometry(4.45,waterH,4.45)
  const triangles=Array.from(wet.index.array)
  wet.setIndex(triangles.filter(i=>Math.abs(wet.attributes.normal.getY(i))<.5))
  wet.clearGroups()
  const water=k.mesh(wet,k.mat(salt?'#1595e5':'#00b9da',.266,.02,.34),[0,.189+waterH/2,0],body)
  water.name='waterline '+index
  const square=(path,r)=>{path.moveTo(-r,-r);path.lineTo(r,-r);path.lineTo(r,r);path.lineTo(-r,r);path.closePath();return path}
  const shape=square(new T.Shape(),2.225)
  if(!index&&side>0)shape.holes.push(square(new T.Path(),horizontal*side/2))
  const bore=new T.Path()
  bore.absarc(-1.926,-1.834,.051,0,tau,true)
  shape.holes.push(bore)
  const plane=k.mesh(new T.ShapeGeometry(shape).rotateX(-PI/2),k.mat('#39e7f7',.38,.12,.23),[0,waterline,0],body)
  plane.name='water surface '+index
  for(const sign of [-1,1]){
   box([0,waterline,sign*2.235],[4.463,.027,.022],C.aqua,body,undefined,'light')
   box([sign*2.235,waterline,0],[.026,.027,4.459],C.aqua,body,undefined,'light')
  }
  const marker=w.scale(surface,surface+.7,1.889,2.329,20,rise/100,tank)
  marker.name='tank pointer '+index
  marker.scale.y=.43
  for(const h of [surface,surface+.7])box([2.1055,h,2.303],[.25,.054,.045],C.steel,tank)
  const label=display('water change '+index,[0,.772,2.7],2.898,.934,'+'+rise.toFixed(2)+' mm',index?C.lemon:C.aqua,tank,.18,index?'陆冰融水入池':'浮冰原位融化')
  unit(label,index?'陆冰池水位屏':'浮冰池水位屏',index?'屏幕显示陆冰池相对初始水位的升幅。流入相同体积的融水时，池面面积越大，水位上升越少。':'读数是浮冰融化后水位的变化量。对比淡水和咸水，留意融水体积与浮冰原先排水体积的差别。')
  feet(label,1.005,-.139)
  displays.push(label)
  const gauge=group([-1.926,0,1.834],tank)
  unit(gauge,'导杆与浮标','浮标套在竖直导杆外。对比两只浮标和固定基准线，判断水面变化。波纹只提示读数位置。')
  drum([0,.227,0],.112,.076,C.navy,gauge,'y',16)
  rod([0,.265,0],[0,3.558,0],.039,C.steel,gauge)
  drum([0,3.629,0],.112,.142,C.navy,gauge,'y',16)
  ball([0,3.773,0],.073,C.orange,gauge,'light')
  const disc=group([0,waterline,0],gauge)
  disc.name='float '+index
  w.shell([0,.014,0],.208,.092,.157,C.snow,disc,'y',0,tau)
  w.torus([0,.027,0],.221,.016,tint,disc,'y',undefined,32)

  // The sentinel floats move along vertical guides. Only rings animate.
  const ripple=group([0,.013,0],disc)
  ripple.name='ripple '+index
  w.torus([0,0,0],.255,.011,C.snow,ripple,'y',undefined,32)
  w.actions.push(t=>{ripple.scale.setScalar(1+.046*(Math.sin(t*3)+1))})
  if(!index)ice([0,waterline-draft*vertical,0],tank,'floating ice',true)
  else{
   // The ice on the ledge does not touch or displace the water.
   const shelf=group([0,3.612,-.603],tank)
   shelf.name='ice ledge'
   for(const j of [-1,1]){
    for(const z of [-1.889,.662]){
     box([1.9845*j,3.423,z],[.499,.091,.195],C.silver,tank)
     box([1.725*j,3.429,z],[.02,.122,.24],C.steel,tank)
    }
   }
   box([0,-.061,0],[3.579,.122,3.237],'#bda27f',shelf)
   soft([0,-.183,0],[3.43,.122,3.104],'#9c795c',shelf)
   soft([0,-.305,0],[3.281,.122,2.971],'#806859',shelf)
   for(const x of [-1.525,-.762,0,1.525])box([x,-.06,1.6325],[.078,.089,.028],C.lemon,shelf)
   box([.763,-.06,-1.6325],[.078,.089,.028],C.lemon,shelf)
   ice([0,0,0],shelf,'land ice',false)
   const lip=group([.553,0,1.6185],shelf),run=.61,grade=.176
   lip.name='melt channel'
   // A sheared section has vertical end faces. The upstream end sits
   // flush on the ledge and the downstream lip is lower by run × grade.
   const shear=new T.Matrix4().makeShear(0,0,0,0,0,-grade)
   const section=(width,height)=>new T.BoxGeometry(width,height,run).applyMatrix4(shear)
   const rail=section(.055,.098)
   const strip=(x,y,shape,color)=>{
    w.put(shape,color,[x,y-grade*run/2,run/2],undefined,undefined,lip)
   }
   strip(0,-.025,section(.638,.05),C.steel)
   for(const a of [-1,1])strip(a*.2915,.049,rail,C.navy)
   if(melt>0&&melt<mass){
    const width=.528,depth=.029
    w.put(runoff(horizontal*side/2,lip.position,width,depth),C.lagoon,[0,0,0],undefined,undefined,shelf)
    strip(0,depth/2,section(width,depth),C.lagoon)
    const start=shelf.position.y+depth-grade*run-.018
    const edge=shelf.position.z+lip.position.z+run
    w.pulseDots('meltwater',22,.039,C.sky,tank,(node,i,t)=>{
     const q=(t*.989+i/22)%1
     node.position.set(lip.position.x+Math.sin(i*19.22)*.18,start-(start-waterline-.071)*q*q,edge+.039+.156*q)
     node.scale.y*=1.8
    })
   }
  }
  tag(side?(index?'陆冰 · 未先排水':'浮冰 · 已排开池水'):(index?'陆冰已融尽':'浮冰已融尽'),[x,index?3.62+side*7:waterline+side*7-draft*7,-.29],index?C.orange:C.blue,[0,index?2:1])
 }
 const bar=group([0,.0095,0],floor)
 scaleBar(w,bar,0,2.745,1.59,percent/100,C.orange,C.sky)
 const meter=display('melt fraction',[0,.752,2.62],1.083,.748,percent+'%',C.snow,floor,.216,'已融')
 for(const node of [bar,meter])unit(node,'融化比例表','橙色段表示每块冰已经融化的质量占初始质量的比例。每小格代表 10%，可以和屏幕上的百分数对照。')
 feet(meter,.346,-.148)
 tag('起始水位线 · 橙色',[-.215,surface,2.114],C.navy,[3]).pin=[1,0]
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
 explain:'浮冰融化前已排开等重的池水。淡水池中相同质量的融水刚好补上这部分体积，所以液面不变。咸水比淡水密度大，原先排开的体积较小，浮冰融化后液面会略升。陆冰原先不排水，若融水全部进入池中，就增加了整份融水的体积。保持已融质量相同，把两池面积同时加倍，比较上升高度是否都减半。',
 limit:'两槽等截面，起始水深均为 0.32 m。把冰视为纯水冰，冰、融水、咸水密度分别近取 917、1000、1025 kg/m³。不计混合体积变化、热膨胀和陆地回弹。冰块为等效立方体，宽度按当前池面缩放，水位始终用同一竖向比例。无法由此直接预测海平面。',
 challenge:{question:'各融化 9 kg，水面面积均为 0.16 m²。咸水中浮冰造成的升幅是陆冰的几分之一？',answer:'比值为 1 − 1000/1025 = 1/41。浮冰池约升 1.37 mm，陆冰池升 56.25 mm。'},
 sources:[['美国国家冰雪数据中心 · 浮冰融化与海面','https://nsidc.org/learn/ask-scientist/does-sea-ice-melt-raise-sea-level'],['NASA · 海冰与陆地冰的区别','https://sealevel.nasa.gov/news/261/melting-ocean-ice-affects-sea-level-unlike-ice-cubes-in-a-glass']],
 related:['buoyancy','displacement','melting','area'],build
}
