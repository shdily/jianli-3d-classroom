import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {workshop,tau,rad,view,val,param,choices,preset,named} from './instrument-parts.js'
import {assemblies} from './instrument-assemblies.js'

const orders=[-2,-1,1,2]
const colors=['#3359fb','#00c8ad','#8bcf22','#ff9724','#ff4333']
const direction=(nm,N,m)=>Math.asin(nm*N*m/1e6)
function read([nm,N,index]){
 const theta=direction(nm,N,orders[index])/rad
 return [val('衍射角',theta,'°',2),val('相邻刻线间距',1000/N,'μm',3),val('两侧同级夹角',2*Math.abs(theta),'°',2)]
}

export const spectrometer={
 id:'instrument-spectrometer',name:'光栅分光仪',field:'波动光学',stage:'大学',
 question:'同一道入射光，为什么红光和蓝光出现在不同方向？',
 params:[param('追踪波长',450,650,50,550,'nm'),param('光栅线密度',300,600,150,600,'线/mm'),choices('观察级次',['−2 级','−1 级','+1 级','+2 级'],2)],
 views:[
  view('分光仪全景',-.28,.606,[0,-.04,.126],5.28,'左边的准直管把入射光送到中央透射光栅。选一条谱线，右边望远镜自动转向对应方向。'),
  view('光路俯视',0,1.549,[0,.108,0],6.164,'沿入射方向的延长线是零级。显示同一级次的五个取样波长，较粗的一束是当前选择。俯视图约定顺时针为正。'),
  view('光栅结构',-.951,.306,[0,.685,.005],1.997,'玻璃框内的竖线表示周期结构。点击光栅更换线密度，观察同一级下的偏角。'),
  view('角度刻盘',-Math.PI/2,1.338,[.965,-.4,0],2.28,'沿橙色指针读圆盘角度。切换正负级次可比较两侧对称位置。标记读数来自公式，盘面刻度精确到整度。')
 ],
 measure:read,
 presets:[preset('蓝光一级',450,600,2),preset('红光一级',650,600,2),preset('红光二级',650,600,3),preset('另一侧',650,600,0)],
 explain:'准直光垂直入射时，相邻两条刻线向同一方向送出的光存在光程差 d sin θ。这个差等于波长的整数倍时，相位相合，形成该级主极大。固定光栅和非零级次，波长越长，偏角的绝对值越大。保持波长、级次不变而增加每毫米刻线数，间距 d 变小，偏角也会增大。',
 formula:'d sin θ = mλ　｜　N 为每毫米刻线数，d = 10⁶/N nm　｜　|mλ| ≤ d',
 limit:'采用空气中正入射的理想平面透射光栅，用五个波长示意色散。仅画选中级次与零级参考方向，颜色、线宽、刻线间距作了可视化处理，不表示实际亮度、谱线宽度或分辨本领。',
 challenge:{question:'600 线/mm 的光栅，500 nm 光的一级极大在何处？两侧一级夹角多大？',answer:'sin θ = 500 × 600 ÷ 10⁶ = 0.30，两个一级方向约为 ±17.46°。它们的夹角约为 34.92°。'},
 sources:[['Newport · The Grating Equation','https://www.newport.com/n/the-grating-equation'],['北卡罗来纳大学威尔明顿分校 · Using the Spectrometer','https://people.uncw.edu/olszewski/phy102lab/laboratory/spectrometer.pdf#page=1']],
 related:['grating','wave','lens'],
 build(k,values){
  const [wavelength,density,i]=values,m=orders[i],angle=direction(wavelength,density,m)
  const {group,mesh,box,soft,mat,basic,steel,chrome,black,gold,brass,blue,lens,cyl,ring,fluted,bolt,text,pack}=workshop(k)
  const navy=mat('#16345d',1,.55,.24),dark=mat('#12233c',1,.32,.29),indigo=mat('#3349a5',1,.33,.25)
  const plate=mat('#e1e6ec',1,.62,.296),ivory=basic('#e5f5fc'),orange=basic('#ff7035'),copper=mat('#e58132',1,.63,.24)
  const at=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)]
  const H=.663
  // Index the small cut profiles so pack() combines each with the other
  // fixed members of the same material, without crossing assembly roots.
  const profile=(outline,depth)=>mergeVertices(new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false}))
  function support(size,p,parent,radius){
   const o=soft(size,navy,p,parent,radius)
   o.geometry=mergeVertices(o.geometry)
  }
  // Hollow sections share the same machining profile on both optical tubes.
  // Both ends have an annular face, leaving the optical axis unobstructed.
  const sections=new Map()
  function turned(section,segments=40){
   const key=[segments,...section].join()
   if(!sections.has(key))sections.set(key,new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),segments))
   return sections.get(key)
  }
  function sleeve(axis,inside,outside,length,material,p,parent,end=outside,segments=40){
   const d=length/2
   const section=[[inside,-d],[outside,-d],[end,d],[inside,d],[inside,-d]]
   const o=mesh(turned(section,segments),material,p,parent)
   if(axis==='x')o.rotation.z=-Math.PI/2
   return o
  }
  // Keep the exposed rim round. Turn the hidden quarter into a flat seat
  // against an end face (+/-x) or a cylindrical land on the barrel.
  function bead(r,t,material,p,parent,face=0,segments=40){
   const u=t*Math.SQRT1_2
   const outline=[[u,t],[-u,t],[-u,u],[-t,0],[-u,-u],[0,-t],[u,-u],[t,0],[u,u],[u,t]]
   const section=outline.map(([a,b])=>face?[r+a,b]:[r-b,a])
   mesh(turned(section,segments),material,p,parent).rotation.z=-(face||1)*Math.PI/2
  }
  // The inner cheeks of each foot follow eight actual facets of the
  // central boss. The outer semicircle carries the whole screw flange.
  const feet=named(group(),'leveling-feet'),seatR=1.198,offset=.064*tau
  const boss=cyl('y',seatR,.266,navy,[0,-1.284,0],undefined,seatR,120)
  boss.rotation.y=-offset
  const radii=Array.from({length:9},(_,j)=>{
   const a=(j-4)*tau/120
   return new T.Vector2(seatR*Math.cos(a),seatR*Math.sin(a))
  })
  const foot=new T.Shape(radii)
  foot.absarc(1.78,0,radii.at(-1).y,Math.PI/2,-Math.PI/2,true)
  foot.closePath()
  const spoke=profile(foot,.217).rotateX(Math.PI/2)
  for(let j=0;j<3;j++){
   const g=group([0,0,0],feet);g.rotation.y=-offset-j*tau/3
   mesh(spoke,navy,[0,-1.1815,0],g)
   cyl('y',.211,.041,brass,[1.78,-1.161,0],g)
   fluted('y',.232,.168,black,[1.78,-1.0565,0],g,29,navy)
   cyl('y',.145,.034,gold,[1.78,-.9555,0],g)
   cyl('y',.103,.1955,steel,[1.78,-1.49625,0],g)
   cyl('y',.147,.038,brass,[1.78,-1.613,0],g)
   cyl('y',.216,.016,dark,[1.78,-1.64,0],g,.191)
   cyl('y',.216,.02,chrome,[1.78,-1.658,0],g)
   cyl('y',.24,.084,dark,[1.78,-1.71,0],g,.216)
  }
  sleeve('y',.326,.895,.032,brass,[0,-1.433,0],undefined,.895,80)
  cyl('y',.326,.018,dark,[0,-1.426,0],undefined,.326,80)
  for(const [r,low,high,color,r2] of [[.938,-1.151,-.944,brass,.756],[1.342,-.944,-.82,navy],
   [1.895,-.82,-.698,indigo],[1.934,-.698,-.602,gold],[1.923,-.602,-.519,navy],
   [1.868,-.519,-.467,plate],[1.211,-.467,-.403,navy],[.693,-.403,-.328,copper],
   [.419,-.328,-.166,steel],[.606,-.166,-.107,steel],[.718,-.107,.021,dark]]){
   cyl('y',r,high-low,color,[0,(low+high)/2,0],undefined,r2,r===1.934?128:96)
  }
  sleeve('y',.422,.552,.021,brass,[0,-.3175,0])
  sleeve('y',.422,.552,.031,brass,[0,-.1815,0])
  for(const r of [1.258,1.435,1.847])ring('y',r,.011,brass,[0,-.456,0],undefined,112)
  const divisions=new T.InstancedMesh(new T.BoxGeometry(1,.009,1),dark,360)
  k.root.add(divisions)
  const numerals=[]
  for(let j=-60;j<=60;j+=10){
   const color=j?'#13233c':'#d64f23'
   const label=text((j>0?'+':'')+j,.151,.105,at(j*rad,1.547,-.451),undefined,color,-Math.PI/2)
   if(label)numerals.push([j*rad,label])
  }
  // In the dial shot the zero ray points up. Look down near the spindle
  // to suppress parallax between the raised pointer and the scale. Only
  // the print turns and gains weight, never the angular registration.
  let dialDetail
  function setDial(detail){
   if(detail===dialDetail)return
   dialDetail=detail
   const pose=new T.Matrix4(),size=new T.Vector3()
   for(let j=0;j<360;j++){
    const a=j*rad,major=j%10===0,medium=j%5===0
    const length=major?.174:medium?.107:.054
    const width=detail?(major?.016:medium?.013:.0105):(major?.012:.007)
    pose.makeRotationY(-a).scale(size.set(length,1,width)).setPosition(...at(a,1.833-length/2,-.4625))
    divisions.setMatrixAt(j,pose)
   }
   divisions.instanceMatrix.needsUpdate=true
   divisions.boundingBox=null
   divisions.boundingSphere=null
   for(const [a,label] of numerals){
    label.position.fromArray(at(a,detail?1.565:1.547,-.451))
    label.rotation.z=detail?-Math.PI/2:0
    label.scale.set(detail?.164/.151:1,detail?.134/.105:1,1)
   }
  }
  setDial(false)
  for(let n=0;n<20;n++){
   const a=n*tau/20
   if(n!==10)bolt(at(a,1.14,-.397),undefined,.029,'y')
   if(n%10===0)bolt(at(a,.615,.027),undefined,.037,'y')
   if(n%10===5)bolt(at(a+tau/12,.615,.027),undefined,.037,'y')
  }
  // The moving index and telescope share their optical axis with the chosen beam.
  const index=named(group(),'spectrometer-index'),arm=named(group(),'telescope-arm')
  arm.rotation.y=index.rotation.y=-angle
  sleeve('y',.422,.606,.11,navy,[0,-.252,0],arm,.606,64)
  const root=Array.from({length:5},(_,j)=>new T.Vector2(.606*Math.cos((j-2)*tau/64),.606*Math.sin((j-2)*tau/64)))
  const rail=new T.Shape([...root,new T.Vector2(2.89,root[4].y),new T.Vector2(2.89,root[0].y)])
  mesh(profile(rail,.098).rotateX(Math.PI/2),navy,[0,-.203,0],arm)
  soft([1.299,.033,.092],gold,[1.585,-.1865,0],arm,.012)
  cyl('y',.14,.331,steel,[2.433,.1565,0],arm)
  cyl('y',.194,.194,brass,[2.433,-.106,0],arm)
  // The foot suspends the index just above the graduations. Its inward
  // pointing tip leaves the signed numbers uncovered in the dial view.
  cyl('y',.047,.015,dark,[1.924,-.3085,0],arm,.047,24)
  cyl('y',.032,.057,dark,[1.924,-.3445,0],arm,.032,24)
  box([.25,.026,.112],dark,[1.836,-.386,0],index)
  box([.117,.012,.016],orange,[1.8265,-.367,0],index)
  const arrow=new T.Shape([[1.66,0],[1.768,-.045],[1.768,.045]].map(p=>new T.Vector2(...p)))
  mesh(profile(arrow,.012).rotateX(Math.PI/2),orange,[0,-.361,0],index)
  const arc=named(group(),'spectrometer-angle')
  const marks=Array.from({length:61},(_,h)=>new T.Vector3(...at(angle*h/60,.997,-.321)))
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(marks),60,.017,8,false),orange,[0,0,0],arc)
  for(const a of [0,angle])k.rod(at(a,.738,-.315),at(a,1.263,-.315),.011,a===0?ivory:orange,arc)
  const fixed=named(group(),'collimator')
  box([.133,.0325,.253],brass,[-1.133,-.38675,0],fixed)
  support([1.864,.171,.346],[-1.947,-.285,0],fixed)
  bolt([-1.14,-.1935,0],fixed,.029,'y')
  cyl('y',.156,.3455,steel,[-2.238,.14925,0],fixed)
  cyl('y',.205,.176,brass,[-2.238,-.1115,0],fixed)
  // Cradle each clamp on its lower eight facets instead of balancing
  // the whole tube on a single tangent along the flat support.
  const clampRadius=.262,clampWidth=.068,facets=40
  const underside=Array.from({length:5},(_,j)=>{
   const a=j*tau/facets
   return new T.Vector2(clampRadius*Math.sin(a),H-clampRadius*Math.cos(a))
  })
  const cheek=profile(new T.Shape([...underside,new T.Vector2(.178,underside.at(-1).y),
   new T.Vector2(.091,underside[0].y)]),clampWidth).translate(0,0,-clampWidth/2).rotateY(Math.PI/2)
  // Both ends of the focus shaft sit on curved pads. Copy the barrel's
  // facet angles so neither pad breaks through the thin optical tube.
  const contact=Array.from({length:9},(_,j)=>{
   const a=(j-4)*tau/facets
   return new T.Vector2(.218*Math.sin(a),.218*Math.cos(a))
  })
  const pad=profile(new T.Shape([...contact,new T.Vector2(contact[8].x,.226),
   new T.Vector2(contact[0].x,.226)]),.252).translate(0,0,-.126).rotateX(Math.PI/2).rotateZ(Math.PI/2)
  function optics(side,g){
   const q=x=>[side*x,H,0]
   sleeve('x',.164,.218,1.311,navy,q(2.2835),g)
   sleeve('x',.137,.19,.268,steel,q(3.073),g)
   // An annular objective cell, glass and retaining stop. The two tubes
   // are open all the way to the slit or eyepiece, including the grips.
   sleeve('x',.194,.252,.142,brass,q(1.557),g)
   sleeve('x',.164,.194,.114,dark,q(1.571),g)
   bead(.226,.016,chrome,q(1.47),g,side)
   cyl('x',.194,.028,lens,q(1.5),g,.194,40)
   for(const x of [1.65,1.823,1.884,2.478,2.826,2.917])bead(.232,.014,gold,q(x),g)
   for(const x of [1.741,2.687]){
    sleeve('x',.218,.237,.126,black,q(x),g)
    for(let j=0;j<32;j++){
     const a=j*tau/32
     box([.11,.014,.021],black,[side*x,H+.243*Math.cos(a),.243*Math.sin(a)],g).rotation.x=a
    }
   }
   support([.549,.079,.22],[side*2.318,.3615,0],g,.017)
   for(const x of [2.094,2.542]){
    sleeve('x',.218,clampRadius,clampWidth,brass,q(x),g,clampRadius,facets)
    for(const a of [0,Math.PI])mesh(cheek,navy,[side*x,0,0],g).rotation.y=a
   }
   for(const face of [-1,1]){
    mesh(pad,navy,[side*2.28,H,0],g).rotation.x=face<0?Math.PI:0
    cyl('z',.122,.017,gold,[side*2.28,H,face*.2345],g)
   }
   cyl('z',.074,.019,steel,[side*2.28,H,-.2525],g)
   box([.091,.014,.006],dark,[side*2.28,H,-.265],g)
   cyl('z',.058,.014,steel,[side*2.28,H,.25],g)
   fluted('z',.119,.108,dark,[side*2.28,H,.311],g,17)
   bolt([side*2.28,H,.371],g,.051)
  }
  const telescope=named(group([0,0,0],arm),'telescope-tube')
  const ocular=named(group([0,0,0],arm),'telescope-eyepiece')
  const entrance=named(group([0,0,0],fixed),'entrance-slit')
  optics(1,telescope);optics(-1,fixed)
  sleeve('x',.172,.206,.167,dark,[3.2905,H,0],ocular,.265)
  sleeve('x',.137,.172,.139,black,[3.2765,H,0],ocular)
  cyl('x',.172,.028,lens,[3.36,H,0],ocular,.172,40)
  bead(.217,.037,black,[3.411,H,0],ocular,-1,48)
  const slit=new T.Shape([[-.24,-.255],[.24,-.255],[.24,.255],[-.24,.255]].map(p=>new T.Vector2(...p)))
  slit.holes.push(new T.Path([[-.012,-.1355],[-.012,.1355],[.012,.1355],[.012,-.1355]].map(p=>new T.Vector2(...p))))
  mesh(profile(slit,.244).rotateY(Math.PI/2),navy,[-3.451,H,0],entrance)
  for(const side of [-1,1]){
   box([.009,.271,.013],ivory,[-3.4555,H,side*.0185],entrance)
   box([.009,.315,.113],gold,[-3.4555,H,side*.0815],entrance)
   for(const y of [-.191,.191])cyl('x',.023,.012,gold,[-3.457,H+y,side*.181],entrance,.023,12)
  }
  fluted('y',.105,.114,gold,[-3.332,H+.312,0],entrance,19)
  // Grating plane is YZ. Actual grooves are represented by a sparse sample.
  const grating=named(group(),'transmission-grating')
  const ruled=named(group([0,0,0],grating),'ruled-plate')
  soft([.524,.11,1.274],navy,[0,.076,0],grating,.033)
  for(const side of [-1,1]){
   const z=side*.4665
   box([.095,1.064,.058],gold,[0,H,z],grating)
   box([.088,.067,.875],brass,[0,H+side*.498,0],grating)
   for(const face of [-1,1]){
    box([.055,.152,.101],brass,[face*.075,.207,z],grating)
    bolt([face*.156,.137,z],grating,.037,'y')
   }
  }
  box([.035,.929,.875],mat('#5ca5ff',.243,.196,.13),[0,H,0],ruled)
  const lines=density/15
  for(let j=0;j<lines;j++)box([.003,.929,.004],steel,[-.019,H,.868*((j+.5)/lines-.5)],ruled)
  for(const face of [-1,1])text(density+' /mm',.532,.071,[face*.047,1.161,0],grating,'#13233c',0,face*Math.PI/2)
  k.bind(grating,1,density===600?300:density+150)
  const light=named(group(),'diffracted-rays'),spots=[]
  const incoming=basic('#effbff'),zero=basic('#6b96bf')
  k.rod([-1.486,H,0],[0,H,0],.018,incoming,light)
  const fan=named(group(),'wavelength-fan')
  // Keep the straight reference clear of the swung telescope at low angles.
  for(let j=0;j<12;j++)k.rod([.207+j*.21,H,0],[.28+j*.21,H,0],.007,zero,j<6?light:fan)
  const packet=new T.SphereGeometry(.038,16,10),dot=new T.SphereGeometry(.048,18,12)
  // At 300 lines/mm the first-order endpoints are less than one marker
  // diameter apart. Narrow only the tangential extent, keeping the target
  // long in the radial direction and centred on the calculated ray.
  const spacing=2*3.202*Math.sin(Math.abs(direction(500,density,m)-direction(450,density,m))/2)
  for(let n=0;n<5;n++){
   const lambda=450+n*50,theta=direction(lambda,density,m),selected=lambda===wavelength
   const color=basic(colors[n]),end=at(theta,selected?1.486:1.478,H)
   k.rod([0,H,0],end,selected?.021:.008,color,light)
   k.rod(end,at(theta,3.202,H),selected?.021:.009,color,fan)
   const outlet=mesh(dot,color,at(theta,3.202,H),fan)
   const radius=selected?.069:.048
   outlet.rotation.y=-theta
   outlet.scale.set(radius/.048,radius/.048,Math.min(radius,spacing*(selected?.53:.39))/.048)
   k.bind(outlet,0,lambda)
   if(selected){
    k.label(lambda+' nm',at(theta,3.202,H),'#103f74',fan)
    for(let j=0;j<3;j++)spots.push(named(mesh(packet,color,[0,H,0],light),'light-packet-'+j))
   }
  }
  // Use the same angular divisions as the brass rim. A curved saddle
  // supports the two outer keys as well as the two near the centre.
  const selector=named(group([0,-.65,2.0215]),'order-selector')
  const back=Array.from({length:15},(_,j)=>{
   const a=(j-7)*tau/128
   return new T.Vector2(1.934*Math.sin(a),1.934*Math.cos(a)-selector.position.z)
  })
  const saddle=new T.Shape([...back,new T.Vector2(back.at(-1).x,-.0545),new T.Vector2(back[0].x,-.0545)])
  mesh(new T.ExtrudeGeometry(saddle,{depth:.09,bevelEnabled:false}).rotateX(Math.PI/2),dark,[0,.045,0],selector)
  for(let j=0;j<4;j++){
   const x=(j-1.5)*.323
   const key=soft([.287,.172,.109],j===i?copper:blue,[x,0,0],selector,.028)
   text((orders[j]>0?'+':'')+orders[j],.183,.127,[x,0,.061],selector)
   k.bind(key,2,j)
  }
  k.label('准直管',[-2.263,H+.271,0],'#143d65',fixed)
  k.label('透射光栅',[0,H+.532,.079],'#175577',grating)
  k.label('望远镜',[2.672,H+.294,0],'#734627',telescope)
  k.label(read(values)[0].value.toFixed(2)+'°',[1.846,-.359,0],'#ac4218',index)
  k.label('零级',[2.309,H,0],'#304f76',fan)
  for(const g of [feet,entrance,telescope,ocular,ruled,arm,index,arc,grating,fixed,selector,fan,light])pack(g)
  pack()
  assemblies(k,['调平座与刻盘','刻盘固定在底座上，整圈 360 个小格，每格 1°。直行的零级光对应 0°。先找相邻的两个十度标记，再数到指针尖端。'],
   [feet,'三脚调平螺钉','三个支点确定一个平面。实际调平时，先沿两脚连线调节这两脚，再沿垂直方向调第三脚，反复检查到转台水平。'],
   [entrance,'入射狭缝','狭缝限定光源的宽度。收窄狭缝通常有助于分开相邻的谱线，但进入仪器的光也会减少。模型固定了缝宽。'],
   [fixed,'准直管','把狭缝放在物镜的前焦面上。同一缝点发出的发散光经过物镜后成为平行光，本实验让中心光束沿光栅法线入射。'],
   [grating,'光栅夹座','夹座把光栅固定在转轴上方，刻线竖直。光栅面垂直于入射光时，同一波长的正、负同级谱线分列零级两侧，偏角大小相等。'],
   [ruled,'透射光栅','相邻刻线间距 d 等于线密度的倒数。选用 '+density+' 线/mm 时，d 约为 '+(1000/density).toFixed(3)+' μm。模型只画出部分刻线。'],
   [[light,fan],'入射与衍射光路','相邻刻线发出的光沿 θ 方向传播时，光程差为 d sin θ。它等于 m 个波长时，光波同相叠加。粗线标出当前选择的 '+wavelength+' nm 光。'],
   [arm,'望远镜转臂','转臂带着镜筒和指针绕同一根轴转动。比较两侧同一级谱线时，用较大读数减去较小读数，再除以 2，可以消去共同的零位偏移。'],
   [telescope,'望远镜物镜与镜筒','物镜把同一方向的平行光会聚到焦平面上，形成狭缝的像。转动望远镜把选定的谱线对准视场中心，就能读出它的方向。'],
   [ocular,'目镜','目镜放大焦平面附近的谱线像。实际观测时先调清分划线，再调清谱线。轻移眼睛，两者若无相对移动，说明视差已消除。'],
   [[index,arc],'角度指针','俯视时顺时针为正。橙色指针与镜筒同步转动。盘面最小分度是 1°，标注的 '+read(values)[0].value.toFixed(2)+'° 由光栅方程算得。'],
   [selector,'级次选择键','保持波长和线密度不变，从一级切换到同侧二级时，衍射角的正弦值加倍。比较两个角的大小，检验角度本身是否也加倍。'])
  let long=false
  return {
   setView(j){
    setDial(j===3)
    long=j===1;fan.visible=long;arm.visible=j===0;fixed.visible=j===0||j===1
    light.visible=j<2;index.visible=j!==2;arc.visible=j===3
    selector.visible=j===0;grating.visible=j!==3
   },
   update(t){
    for(let j=0;j<spots.length;j++){
     const f=(t*.546+j/3)%1,radius=.098+(long?3.074:1.345)*f
     spots[j].position.fromArray(at(angle,radius,H))
    }
   }
  }
 }
}
