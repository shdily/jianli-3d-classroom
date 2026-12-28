import * as T from 'three'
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
  view('角度刻盘',0,1.566,[.908,-.4,.019],4.165,'沿橙色指针读圆盘角度。切换正负级次可比较两侧对称位置。标记读数来自公式，盘面刻度精确到整度。')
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
  const {group,mesh,box,soft,mat,basic,steel,chrome,black,gold,brass,blue,lens,cyl,ring,fluted,bolt,text,spark,pack}=workshop(k)
  const navy=mat('#16345d',1,.55,.24),dark=mat('#12233c',1,.32,.29),indigo=mat('#3349a5',1,.33,.25)
  const plate=mat('#e1e6ec',1,.62,.296),ivory=basic('#e5f5fc'),orange=basic('#ff7035'),copper=mat('#e58132',1,.63,.24)
  const at=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)]
  const H=.663
  // Three levelling screws surround a stacked circular goniometer base.
  cyl('y',1.242,.266,navy,[0,-1.284,0],undefined,1.158,112)
  for(let j=0;j<3;j++){
   const a=(j/3+.064)*tau,g=group();g.rotation.y=-a
   soft([1.481,.217,.441],navy,[1.201,-1.29,0],g,.076)
   cyl('y',.22,.101,brass,[1.78,-1.178,0],g)
   fluted('y',.232,.191,black,[1.78,-1.059,0],g,29,navy)
   cyl('y',.145,.034,gold,[1.78,-.955,0],g)
   cyl('y',.103,.334,steel,[1.78,-1.482,0],g)
   cyl('y',.24,.12,dark,[1.78,-1.692,0],g,.191)
   ring('y',.225,.013,chrome,[1.78,-1.655,0],g)
  }
  for(const [r,y,height,color,r2] of [[.938,-1.019,.261,brass,.756],[1.342,-.861,.166,navy],[1.895,-.755,.13,indigo],[1.934,-.65,.096,gold],[1.923,-.558,.101,navy],[1.868,-.493,.052,plate],[1.211,-.439,.072,navy],[.693,-.35,.149,copper],[.606,-.183,.18,steel],[.718,-.043,.128,dark]]){
   cyl('y',r,height,color,[0,y,0],undefined,r2,128)
  }
  for(const r of [1.258,1.46,1.838])ring('y',r,.011,brass,[0,-.46,0],undefined,128)
  for(let j=0;j<360;j++){
   const a=j*rad,n=j%10===0?.174:j%5===0?.107:.054
   box([n,.009,j%10===0?.012:.007],dark,at(a,1.833-n/2,-.458)).rotation.y=-a
  }
  for(let j=-60;j<=60;j+=10){
   const color=j?'#13233c':'#d64f23'
   text((j>0?'+':'')+j,.151,.105,at(j*rad,1.547,-.451),undefined,color,-Math.PI/2)
  }
  for(let n=0;n<20;n++){
   const a=n*tau/20
   bolt(at(a,1.14,-.393),undefined,.029,'y')
   if(n%5===0)bolt(at(a,.615,.022),undefined,.037,'y')
  }
  // The moving index and telescope share their optical axis with the chosen beam.
  const index=named(group(),'spectrometer-index'),arm=named(group(),'telescope-arm')
  arm.rotation.y=index.rotation.y=-angle
  soft([2.801,.098,.233],navy,[1.489,-.252,0],arm)
  soft([1.627,.038,.092],gold,[1.748,-.189,0],arm)
  cyl('y',.14,.761,steel,[2.433,.118,0],arm)
  cyl('y',.194,.198,brass,[2.433,-.132,0],arm)
  for(const j of [-1,1])cyl('x',.276,.058,brass,[2.421+j*.202,H,0],arm)
  box([.614,.027,.101],dark,[1.603,-.389,0],index)
  box([.538,.014,.014],orange,[1.615,-.369,0],index)
  const arrow=new T.ConeGeometry(.048,.118,3)
  mesh(arrow,orange,[1.867,-.371,0],index).rotation.z=-Math.PI/2
  const arc=named(group(),'spectrometer-angle')
  const marks=Array.from({length:61},(_,h)=>new T.Vector3(...at(angle*h/60,.997,-.321)))
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(marks),60,.017,8,false),orange,[0,0,0],arc)
  for(const a of [0,angle])k.rod(at(a,.738,-.315),at(a,1.263,-.315),.011,a===0?ivory:orange,arc)
  const fixed=named(group(),'collimator')
  soft([1.864,.171,.346],navy,[-1.947,-.285,0],fixed)
  cyl('y',.156,.81,steel,[-2.238,.117,0],fixed)
  cyl('y',.205,.176,brass,[-2.238,-.177,0],fixed)
  function optics(side,g){
   const q=x=>[side*x,H,0]
   cyl('x',.218,1.297,navy,q(2.292),g)
   cyl('x',.19,.45,steel,q(3.112),g)
   for(const x of [1.647,1.694,1.833,2.524,2.826,2.917])ring('x',.222,.017,gold,q(x),g)
   for(const x of [1.741,2.687])fluted('x',.244,.137,black,q(x),g,34)
   cyl('x',.252,.118,brass,q(1.559),g)
   ring('x',.231,.021,chrome,q(1.501),g)
   cyl('x',.197,.031,lens,q(1.504),g)
   cyl('x',.177,.031,basic('#144269'),q(1.528),g)
   cyl('z',.122,.128,gold,[side*2.28,H,.243],g)
   fluted('z',.119,.108,dark,[side*2.28,H,.312],g,17)
   bolt([side*2.28,H,.369],g,.051)
  }
  optics(1,arm);optics(-1,fixed)
  cyl('x',.206,.176,dark,[3.286,H,0],arm,.265)
  ring('x',.217,.037,black,[3.379,H,0],arm)
  cyl('x',.177,.025,lens,[3.391,H,0],arm)
  soft([.229,.51,.48],navy,[-3.337,H,0],fixed,.032)
  box([.018,.271,.024],ivory,[-3.458,H,0],fixed)
  fluted('y',.105,.114,gold,[-3.332,H+.289,0],fixed,19)
  // Grating plane is YZ. Actual grooves are represented by a sparse sample.
  const grating=named(group(),'transmission-grating')
  soft([.524,.127,1.274],navy,[0,.089,0],grating,.047)
  for(const side of [-1,1]){
   const z=side*.478
   box([.095,1.131,.058],gold,[0,.664,z],grating)
   cyl('y',.095,.236,brass,[0,.215,z],grating)
   ring('y',.087,.011,chrome,[0,.314,z],grating)
   bolt([0,.156,z+side*.08],grating,.047,'y')
   box([.088,.067,.952],brass,[0,H+side*.498,0],grating)
  }
  box([.035,.949,.875],mat('#5ca5ff',.243,.196,.13),[0,H,0],grating)
  const lines=density/15
  for(let j=0;j<lines;j++)box([.041,.936,.004],steel,[0,H,.868*((j+.5)/lines-.5)],grating)
  text(density+' /mm',.532,.085,[-.055,1.161,0],grating,'#13233c',0,-Math.PI/2)
  k.bind(grating,1,density===600?300:density+150)
  const light=named(group(),'diffracted-rays'),spots=[]
  const incoming=basic('#effbff'),zero=basic('#6b96bf')
  k.rod([-1.514,H,0],[0,H,0],.018,incoming,light)
  const fan=named(group(),'wavelength-fan')
  // Keep the straight reference clear of the swung telescope at low angles.
  for(let j=0;j<12;j++)k.rod([.207+j*.21,H,0],[.28+j*.21,H,0],.007,zero,j<6?light:fan)
  for(let n=0;n<5;n++){
   const lambda=450+n*50,theta=direction(lambda,density,m),selected=lambda===wavelength
   const color=basic(colors[n]),end=at(theta,1.514,H)
   k.rod([0,H,0],end,selected?.021:.008,color,light)
   k.rod(end,at(theta,3.202,H),selected?.021:.009,color,fan)
   const outlet=spark(colors[n],selected?.069:.048,at(theta,3.202,H),fan)
   k.bind(outlet,0,lambda)
   if(selected){
    k.label(lambda+' nm',at(theta,3.202,H),'#103f74',fan)
    for(let j=0;j<3;j++)spots.push(named(spark(colors[n],.038,[0,H,0],light),'light-packet-'+j))
   }
  }
  const selector=named(group([0,-.684,1.923]),'order-selector')
  for(let j=0;j<4;j++){
   const x=(j-1.5)*.323
   const key=soft([.287,.172,.109],j===i?copper:blue,[x,0,0],selector,.028)
   text((orders[j]>0?'+':'')+orders[j],.183,.127,[x,0,.061],selector)
   k.bind(key,2,j)
  }
  k.label('准直管',[-2.263,H+.271,0],'#143d65',fixed)
  k.label('透射光栅',[0,H+.532,.079],'#175577',grating)
  k.label('望远镜',[2.672,H+.294,0],'#734627',arm)
  k.label(read(values)[0].value.toFixed(2)+'°',[1.846,-.359,0],'#ac4218',index)
  k.label('零级',[2.309,H,0],'#304f76',fan)
  for(const g of [arm,index,arc,grating,fixed,selector,fan,light])pack(g)
  pack()
  assemblies(k,['调平座与刻盘','底座下方三只调平螺钉支承仪器。刻盘随底座固定，转动望远镜时用指针比较两侧读数。'],
   [fixed,'狭缝与准直管','狭缝位于准直透镜焦平面上。准直管使入射光近似平行，便于从法线方向量衍射角。'],
   [grating,'透射光栅','每毫米刻线越多，相邻间距越小。同一波长在同一级次下，要更大的偏角才能达到相同的光程差。'],
   [[light,fan],'入射与衍射光路','选中的光点沿对应谱线传播。相邻狭缝的光程差恰为波长的整数倍时，光波同相叠加。'],
   [arm,'望远镜与转臂','镜筒光轴始终对准选中的衍射方向。对称的正负级次分别读数，再取夹角的一半，可消去共同的零位偏移。'],
   [[index,arc],'角度指针','以入射光的直行方向为零度，俯视顺时针为正。指针绕光栅中心转动，与望远镜转角相同。'],
   [selector,'级次选择键','在相同波长和光栅间距下，换到相反级次会改变角度符号。换到二级时，正弦值加倍。'])
  let long=false
  return {
   setView(j){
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
