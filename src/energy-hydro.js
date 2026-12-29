import * as T from 'three'
import {unit} from './workshop-units.js'
import {workshop,deck,barrier,town,trees,scaleBar,pal as C,PI,tau,X,Y,Z,elbow} from './energy-kit.js'

// A lamp is an equivalent, divisible aggregate load only on the power side.
// Actual lit counts are integer-valued. Every side of town samples coverage.
export function buildHydro(k,a){
 const w=workshop(k)
 const {box,soft,drum,rod,torus,ball,rim,taper,group,vane,pipe,pulse,route,bind,actions}=w
 const main=group(),station=group([.13,0,.091]),jacket=group([0,0,0],station)
 const upper=group([0,0,0],station),statorLid=group([0,0,0],upper)
 upper.name='alternator';statorLid.name='upper casing';jacket.name='runner casing'
 const reservoir=o=>unit(o,'水库与水头尺','橙色指针跟着上游水面升降，尺上的零点对应下游水面。净水头翻倍，等量的水能交给机组的能量也翻倍。')
 const guides=o=>unit(o,'固定导叶','围成一圈的导叶把水流引向转轮。观察青色导叶和橙色叶片，水流经过时，导叶固定在机壳上，转轮随水流转动。')
 const stator=o=>unit(o,'定子与线圈','铜线圈固定在铁芯上。转子的磁极依次经过线圈，穿过线圈的磁场随之变化，线圈两端就会产生电压。')
 const tailrace=o=>unit(o,'尾水管与下游','水流经过转轮后向下转弯，从逐渐扩大的出口排到下游。流量为零时没有过机水流。')
 unit(main,'河谷与地基','两岸夹着下游河道，机组和支架立在平整的地基上。模型压缩了地形高度，比较落差时要读水头尺。')
 unit(station,'蜗壳与分水管','水沿着蓝色蜗壳绕行，分成多股流向导叶。越往末端，留在蜗壳里的水越少，所以管道逐渐变细。')
 unit(upper,'发电机座','四根立柱托住发电机。平台和上方支架的轴孔对齐，竖轴穿过两个孔，带着转子在定子中间转动。')
 const guideRing=guides(group([0,0,0],station)),frontGuides=guides(group([0,0,0],jacket))
 const fixedStator=stator(group([0,0,0],upper))
 stator(statorLid)
 const tail=.31,ground=.109,upstream=tail+.096*a.head,spinning=a.flow>0
 const coverage=a.lit/a.loads,rate=a.flow*.226
 const cliff='#647898',river='#04aebf',air='#a2f8fc'
 deck(w,main,12.63,6.27)
 soft([0,.054,0],[12.396,.11,6.025],'#87c49b',main)
 // Water slabs have a dark lower edge and bright surface highlights. Only
 // reservoir level, flow indicators and delivered work represent variables.
 function water(x,z,dx,dz,y,downstream=false){
  const g=group([x,0,z],main)
  if(downstream)tailrace(g)
  else reservoir(g)
  soft([0,(y+.107)/2,0],[dx,y-.107,dz],downstream?'#09aacc':'#078cb7',g)
  soft([0,y-.068,0],[dx+.018,.137,dz+.018],river,g)
  soft([0,y-.023,0],[dx+.031,.052,dz+.031],'#24d3d3',g)
  const glints=group([0,y+.012,0],g)
  for(let i=0;i<42;i++){
   const sx=.43*Math.sin(i*3.744),sz=.438*Math.cos(i*2.353)
   const len=Math.min(.087*dx,.113+.033*(i%6))
   box([sx*dx,0,sz*dz],[len,.009,.02],i%2?air:'#a0e9ef',glints,[0,.14*Math.sin(i),0],'light')
  }
  if(!downstream){
   for(let i=0;i<3;i++)box([0,y-.159-.053*i,dz/2+.002],[dx*.954,.016,.007],i%2?C.aqua:C.sky,g)
   // Striations and suspended bubbles mark the vertical water column.
   for(let i=0;i<18;i++){
    const sy=.19+.66*(y-.114)*((i*7)%19)/18
    const sx=.396*dx*Math.cos(21.254*i)
    torus([sx,sy,dz/2+.012],.016+.006*(i%3),.0045,air,g,Z,'light',10)
   }
   for(let i=0;i<6;i++){
    const y0=y*(.365+.554*Math.sin(i*7.23)**2)
    box([-dx/2-.004,y0,.396*dz*Math.cos(9.145*i)],[.009,.018,.291],'#79d8f3',g,undefined,'light')
   }
   k.bind(g,0,a.head===40?20:40)
  }
  actions.push(t=>{glints.position.z=spinning?.04*Math.sin(1.2*t):0})
 }
 water(-4.962,-.198,2.566,4.923,upstream)
 water(.825,2.169,5.16,1.53,tail,true)
 // Dam: crest bridge, slab and downstream buttresses. The scale is tied to
 // net head. It does not imply any specific real wall height or load rating.
 const dam=unit(group([-3.493,0,-.191],main),'大坝与坝顶桥','坝体挡住上游的水，让两侧水面保持高度差。靠近坝底的圆孔通向压力引水管，坝顶的桥供人员通行。')
 // The pressure pipe has a dedicated bore halfway between two buttresses.
 const intakeZ=.805
 const wall=new T.Shape()
 wall.moveTo(-2.553,.092);wall.lineTo(2.553,.092);wall.lineTo(2.553,4.323);wall.lineTo(-2.553,4.323);wall.closePath()
 const aperture=new T.Path()
 aperture.absarc(-.191-intakeZ,.965,.241,0,tau,true)
 wall.holes.push(aperture)
 w.put(new T.ExtrudeGeometry(wall,{depth:.339,bevelEnabled:false,curveSegments:28}),cliff,[-.1695,0,0],[1,1,1],[0,PI/2,0],dam)
 for(let i=0;i<6;i++){
  const z=-2.495+.997*i
  // Tapered triangular buttresses support the crest in the miniature.
  const p=new T.Shape()
  p.moveTo(.119,.139);p.lineTo(.98,.139);p.lineTo(.304,4.344);p.lineTo(.119,4.344);p.closePath()
  const rib=new T.ExtrudeGeometry(p,{depth:.129,bevelEnabled:false})
  w.put(rib,'#b5c6d9',[0,0,z-.065],[1,1,1],[0,0,0],dam,'matte')
  box([.555,.195,z],[1.039,.196,.208],C.silver,dam)
  if(i!==5){
   for(let j=0;j<7;j++)if(i!==3||j!==1)box([.176,.502+.543*j,z+.499],[.036,.027,.933],'#829bb5',dam)
  }
 }
 soft([.008,4.347,0],[.755,.168,5.346],C.snow,dam)
 box([.008,4.437,0],[.57,.025,5.251],C.steel,dam)
 for(let j=0;j<12;j++)box([.008,4.453,-2.363+.423*j],[.026,.011,.215],C.snow,dam)
 for(const f of [-1,1]){
  barrier(w,dam,[f*.351,4.424,-2.628],[f*.351,4.424,2.628],.243)
  soft([.008,4.601,f*2.276],[.699,.312,.482],C.snow,dam)
  box([.008,4.624,f*2.277],[.713,.12,.499],C.blue,dam)
  box([.008,4.786,f*2.277],[.779,.062,.538],C.navy,dam)
 }
 const scale=reservoir(group([-.155,0,2.602],dam))
 scale.name='head scale'
 box([0,2.333,0],[.361,4.187,.105],C.navy,scale)
 for(let j=0;j<=40;j++){
  const h=tail+j*.096
  const width=j%5===0?.274:j%10>=8?.046:.154
  box([-.153+width/2,h,.0615],[width,j%10===0?.044:.017,.018],j%10===0?C.amber:C.snow,scale)
 }
 // Each major tick has the corresponding numerical head in metres.
 const seven=[[0,.067,.069,.012],[.035,.034,.012,.062],[.035,-.034,.012,.062],[0,-.067,.069,.012],[-.035,-.034,.012,.062],[-.035,.034,.012,.062],[0,0,.069,.012]]
 const digits=[[0,1,2,3,4,5],[1,2],[0,1,6,4,3],[0,1,2,3,6],[5,6,1,2]]
 for(let i=1;i<=4;i++){
  for(const [x,d] of [[-.06,i],[.06,0]])for(const j of digits[d]){
   const [u,v,w,h]=seven[j]
   box([x+u,tail+i*.96-.151+v,.0575],[w,h,.01],C.snow,scale,undefined,'light')
  }
 }
 bind([0,upstream,.129],[.462,.107,.117],C.orange,0,a.head===40?20:40,scale)
 box([-.214,upstream,.044],[.065,.087,.053],C.steel,scale)
 box([-.521,upstream,.03],[.549,.039,.058],C.lemon,scale,undefined,'light')
 box([-.521,upstream,.0625],[.549,.012,.007],C.snow,scale,undefined,'light')
 box([0,upstream,.19],[.412,.012,.005],C.snow,scale,undefined,'light')
 // Side hills, varied tree line and broad shafts. The outlet of the pressure
 // pipe is tangent to the volute and below the minimum free water surface.
 const rock=new T.DodecahedronGeometry(1)
 for(let i=0;i<15;i++){
  const x=-2.181+i*.558,y=.245+(i%4)*.089+.28*Math.abs(Math.sin(i*1.562))
  w.put(rock,i%2?'#77b48a':'#5c9789',[x,.131,-2.395],[.715,y,.616],[0,.436*i,.07],main,'matte')
  trees(w,main,x,.125+y*.76,-2.435+Math.sin(i*.93)*.229,.723+(i%4)*.164)
 }
 for(let i=0;i<11;i++){
  const x=(i<5?-2.32:3.454)+(i<5?i:i-5)*.423,z=(i<5?-1.61:2.384)+.197*Math.sin(i*2)
  const size=.539+(i%3)*.204
  trees(w,main,x,ground-size*.005,i===2?-.921:z,size)
 }
 // Two banks retain the shallow tailrace and frame the water outlet.
 for(const [x,z,length] of [[.823,2.986,5.289],[-1.013,1.36,1.618],[1.964,1.36,3.018]]){
  soft([x,.226,z],[length,.312,.104],cliff,main)
  soft([x,.396,z],[length+.059,.068,.133],C.snow,main)
 }
 soft([-1.804,.243,2.175],[.189,.337,1.749],C.silver,main)
 soft([3.451,.23,2.175],[.135,.307,1.716],cliff,main)
 for(let i=0;i<6;i++){
  const x=-2.419+Math.sin(i*1.438)*.195,z=1.263+i*.281
  w.put(rock,i%2?C.rock:'#a6b8b6',[x,.213,z],[.367,.249,.275],[i*.188,i*.353,0],main,'matte')
 }
 // Pressure pipe and two upstream flanges. The cross-section narrows around
 // the distributor. In the runner view the foremost casing is removed.
 const feed=unit(group(),'压力引水管','在最低库水位以下引水，末端接到蜗壳切线方向。流量决定每秒送到转轮的水量。')
 const intake=elbow([[-4.859,.965,intakeZ],[-2.194,.965,intakeZ],
  [-1.37,1.022,1.001],[.13,1.022,1.001]],.211)
 pipe(intake,.214,'#077bbd',feed,78,20)
 pulse(intake,.222,air,8,rate,feed)
 // Locate the flange bores on straight sections of the pressure line.
 // The saddle arc shares the actual 48-sided flange's bottom vertices.
 const saddle=new T.Shape()
 const seat=.267*Math.SQRT1_2
 saddle.moveTo(-seat,-.332);saddle.lineTo(seat,-.332)
 for(let j=6;j>=-6;j--)saddle.lineTo(.267*Math.sin(j*PI/24),-.267*Math.cos(j*PI/24))
 saddle.closePath()
 const casting=new T.ExtrudeGeometry(saddle,{depth:.062,bevelEnabled:false}).translate(0,0,-.031)
 for(const x of [-3.014,-2.51,-1.047,-.532]){
  const y=x<-2?.965:1.022,z=x<-2?intakeZ:1.001
  rim([x,y,z],.267,.065,C.steel,feed,X,12,.012,.216)
  torus([x+.06,y,z],.223,.01,C.amber,feed,X,'paint',32)
  if(x<-.8){
   const base=ground+.066,top=y-.332
   box([x,ground+.033,z],[.369,.066,.513],cliff,feed)
   soft([x,(base+top)/2,z],[.21,top-base,2*seat],C.silver,feed)
   w.put(casting,C.steel,[x,y,z],[1,1,1],[0,PI/2,0],feed)
   for(const u of [-1,1])for(const v of [-1,1])
    drum([x+u*.141,base+.013,z+.165*v],.024,.026,C.steel,feed,Y,6,'metal')
  }
 }
 const scroll=t=>{
  const r=.91-.322*t
  return new T.Vector3(Math.sin(t*tau)*r,1.022,Math.cos(t*tau)*r)
 }
 // Use the same cross sections on both sides of each joint. The second
 // joint sits one row past the radial distributor at 0.8 turns.
 const rows=55,sides=20,first=11,last=45,bore=.82
 const scrollRadius=t=>.213-.143*t
 function volute(start,stop,parent){
  const verts=[],faces=[]
  for(const scale of [1,bore]){
   for(let i=start;i<=stop;i++){
    const t=i/rows,p=scroll(t),r=scale*scrollRadius(t),row=verts.length/3
    for(let j=0;j<sides;j++){
     const y=tau*j/sides,dr=r*Math.cos(y)
     verts.push(p.x+dr*Math.sin(tau*t),p.y+r*Math.sin(y),p.z+dr*Math.cos(tau*t))
     if(i===stop)continue
     const a=row+j,b=row+(j+1)%sides
     if(scale===1)faces.push(a,a+sides,b,b,a+sides,b+sides)
     else faces.push(a,b,a+sides,b,b+sides,a+sides)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  w.put(geo,C.blue,[0,0,0],[1,1,1],[0,0,0],parent)
 }
 volute(0,first,jacket)
 volute(first,last,station)
 volute(last,rows,jacket)
 // One annular mating face per joint. The faces stay on the fixed half
 // in the runner view and leave the hydraulic passage open.
 const cut=new T.RingGeometry(bore,1,sides)
 for(const i of [first,last]){
  const t=i/rows,r=scrollRadius(t)
  w.put(cut,C.silver,scroll(t),[r,r,1],[0,t*tau+(i===first?-PI/2:PI/2),0],station,'metal')
 }
 const path=new T.CatmullRomCurve3(Array.from({length:89},(_,i)=>scroll(i/88)))
 // Incoming streams turn inward, then leave through the draft tube.
 for(let j=0;j<8;j++){
  const t=(j+.4)/8,p=scroll(t),p2=p.clone().setY(0).setLength(.557);p2.y=1.028
  rod(p,p2,.057,C.blue,station)
  const radial=new T.CatmullRomCurve3([p,p2,new T.Vector3(.193*Math.sin(t*tau+.41),.966,.193*Math.cos(t*tau+.41)),
   new T.Vector3(0,.643,0)])
  pulse(radial,.055,C.aqua,2,rate*2,station,t)
 }
 // Batch the moving flow markers per assembly. Keep the open section
 // clear in the runner view without stopping circulation elsewhere.
 function markers(parent,geometry,n){
  const batch=new T.InstancedMesh(geometry,k.basic('#ffffff'),n)
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.frustumCulled=false
  parent.add(batch)
  return batch
 }
 let refreshScroll
 if(spinning){
  const rings=markers(station,new T.TorusGeometry(.222,.018,6,24),11)
  const forward=new T.Vector3(0,0,1),g=new T.Object3D()
  for(let i=0;i<11;i++)rings.setColorAt(i,new T.Color(C.aqua))
  let time=0
  refreshScroll=()=>{
   let count=0
   for(let i=0;i<11;i++){
    const u=(time*rate*.77+i/11)%1
    if(!jacket.visible&&(u<first/rows||u>last/rows))continue
    g.position.copy(path.getPoint(u))
    g.quaternion.setFromUnitVectors(forward,path.getTangent(u))
    g.scale.setScalar(1-u*.638)
    g.updateMatrix();rings.setMatrixAt(count++,g.matrix)
   }
   rings.count=count;rings.instanceMatrix.needsUpdate=true
   rings.boundingBox=rings.boundingSphere=null
  }
  actions.push(t=>{time=t;refreshScroll()})
 }
 const wheel=group([0,1.041,0],station),upperRotor=group([0,0,0],wheel)
 wheel.name='runner';upperRotor.name='generator rotor'
 unit(wheel,'转轮与主轴','水流推动弯曲的叶片，使转轮和主轴一起转动。调到零流量，观察主轴停止后山城还有多少灯亮着。')
 unit(upperRotor,'发电机转子','红、蓝色块表示交替排列的两种磁极。转轮通过主轴带动转子，两者同时转过一圈。动画只示意转动，发电功率要看水头、流量和效率。')
 // Stationary guide vanes, rotating runner blades and the common shaft.
 for(let j=0;j<20;j++){
  const b=tau*j/20
  const x=Math.sin(b),z=Math.cos(b)
  box([.553*x,1.035,.553*z],[.046,.328,.162],C.teal,z>.23?frontGuides:guideRing,[0,b+.69,0])
 }
 // Bolt heads belong on the outside of both rings. The extreme height
 // of a seven-sided torus is a little less than its nominal tube radius.
 const reach=.538*.091*Math.sin(3*PI/7)
 for(const side of [-1,1]){
  const y=1.035+side*(.164+reach),head=y+side*(reach+.016)
  torus([0,y,0],.538,.049,C.silver,guideRing,Y,'metal')
  for(let j=0;j<20;j++)drum([.54*Math.sin(tau*j/20),head,.54*Math.cos(tau*j/20)],.023,.032,C.steel,guideRing,Y,6,'metal')
 }
 drum([0,0,0],.136,.439,C.steel,wheel,Y,36)
 for(let i=0;i<13;i++){
  const b=tau*i/13
  vane([.108*Math.cos(b),-.011,-.108*Math.sin(b)],.319,.151,.133,i%3?C.orange:C.amber,wheel,b)
 }
 taper([0,-.2675,0],.136,.056,.096,C.steel,wheel,Y,36)
 // Butt the shaft segments against the two flange faces. The upper
 // piece leaves with the alternator, exposing the same joint below.
 drum([0,.31375,0],.107,.1885,C.silver,wheel,Y,30,'metal')
 rim([0,.463,0],.195,.11,C.navy,wheel,Y,10,.027)
 drum([0,.5645,0],.107,.093,C.silver,wheel,Y,30,'metal')
 drum([0,.744,0],.107,.266,C.silver,upperRotor,Y,30,'metal')
 const outlet=tailrace(group([0,0,0],station))
 // The former short quadratic turn had a radius smaller than the duct.
 // A smooth quarter circle clears the inner wall all the way to the cone.
 const draft=new T.CurvePath(),bend=.31,handle=4*(Math.SQRT2-1)*bend/3
 const point=(y,z)=>new T.Vector3(0,y,z)
 const inlet=point(.816,0),corner=point(.485+bend,0),end=point(.485,bend)
 draft.add(new T.LineCurve3(inlet,corner))
 draft.add(new T.CubicBezierCurve3(corner,point(corner.y-handle,0),point(.485,bend-handle),end))
 draft.add(new T.LineCurve3(end,point(.485,1.3685)))
 pipe(draft,.248,C.teal,outlet,48,32)
 pulse(draft,.264,air,5,rate*1.3,outlet)
 rim([0,.485,.977],.31,.085,C.steel,outlet,Z,12,.014,.251)
 w.put(new T.CylinderGeometry(.344,.248,.515,32,1,true),C.blue,[0,.485,1.626],[1,1,1],[PI/2,0,0],outlet)
 torus([0,.485,1.3685],.255,.013,C.silver,outlet,Z,'metal',32)
 if(spinning){
  const thickness=.118+.029*a.flow
  const stream=elbow([[0,.485,1.455],[0,.485,1.868],[0,.297,2.285]],.095)
  pipe(stream,thickness,river,outlet,34)
  pulse(stream,thickness*1.03,air,3,rate*2.16,outlet)
 }
 torus([0,.485,1.88],.345,.031,C.silver,outlet,Z)
 // The ring of spray grows in the direction of the downstream reach.
 if(spinning){
  const spray=markers(tailrace(group([0,0,0],main)),new T.SphereGeometry(1,10,6),18)
  const g=new T.Object3D()
  for(let j=0;j<18;j++)spray.setColorAt(j,new T.Color(j%2?C.aqua:C.snow))
  actions.push(t=>{
   for(let j=0;j<18;j++){
    const u=(j*.647+t*(.47+rate))%1
    g.position.set(.13+Math.sin(7.345*j)*(.205+.168*u)+u*u*.412,tail+.027+.098*Math.sin(u*PI),1.978+.77*u)
    g.scale.set(.039,.035,.08).multiplyScalar(.36+Math.sin(PI*u)*.86)
    g.updateMatrix();spray.setMatrixAt(j,g.matrix)
   }
   spray.instanceMatrix.needsUpdate=true
   spray.boundingBox=spray.boundingSphere=null
  })
 }
 // Four legs bridge the water turbine. The upper machine is a vertical
 // generator with an independently visible rotor, stator and winding ends.
 for(const f of [-1,1])for(const h of [-1,1]){
  const besidePipe=f<0&&h>0
  const x=(besidePipe?1.17:1.062)*f,z=(besidePipe?.363:.691)*h
  soft([x,ground+.0995,z],[.313,.199,.349],C.steel,upper)
  box([x,.964,z],[.132,1.312,.175],C.navy,upper)
  for(const q of [-1,1])box([x+.083*q,.964,z],[.039,1.312,.216],C.silver,upper)
  rod([x,1.238,z],[x*.649,1.704,z*.939],.064,C.steel,upper)
  box([x*.649,1.739,z*.939],[.183,.032,.184],C.steel,upper)
  box([x,1.6875,z],[.331,.135,.319],C.silver,upper)
 }
 // The platform skins end at the bearing OD and share all 48 vertices
 // of the bearing and outside wall. No overlapping annuli underneath.
 const deckFace=new T.RingGeometry(.284,1.278,48)
 for(const [y,color] of [[1.755,C.navy],[1.81,C.silver]])
  w.put(deckFace,color,[0,y,0],[1,1,1],[-PI/2,0,0],upper)
 w.put(new T.CylinderGeometry(1.278,1.278,.055,48,1,true),C.steel,[0,1.7825,0],[1,1,1],[0,0,0],upper)
 rim([0,1.812,0],.284,.116,C.blue,upper,Y,12,.032,.122)
 for(let i=0;i<24;i++){
  const b=i*tau/24
  drum([Math.sin(b)*1.182,1.831,Math.cos(b)*1.182],.037,.049,C.steel,upper,Y,6,'metal')
 }
 // Give each pole a flat seat across its full width on the iron core.
 const coreR=.492,seatR=coreR*Math.cos(PI/12),poleR=.542
 w.put(new T.CylinderGeometry(1,1,1,12,1,false,PI/12),C.navy,[0,1.3265,0],[coreR,.695,coreR],[0,0,0],upperRotor)
 for(let i=0;i<12;i++){
  const b=i*tau/12
  const r=(seatR+poleR)/2
  box([r*Math.sin(b),1.3265,r*Math.cos(b)],[.207,.695,poleR-seatR],i%2?C.red:C.blue,upperRotor,[0,b,0])
 }
 for(const y of [.928,1.725])rim([0,y,0],.537,.102,C.steel,upperRotor,Y,14,.034)
 drum([0,1.887,0],.137,.222,C.amber,upperRotor,Y,32)
 drum([0,2.012,0],.127,.028,C.steel,upperRotor,Y,32)
 box([0,2.031,.054],[.034,.01,.09],C.lemon,upperRotor,[0,0,0],'light')
 // Carry the stationary guard on the spider, above both the rotating
 // end plate and its raised bolt heads.
 torus([0,3.007,0],.378,.025,C.amber,upper)
 for(let i=0;i<18;i++){
  const b=tau*i/18,x=Math.sin(b),z=Math.cos(b)
  const g=z>.25?statorLid:fixedStator
  box([.958*x,1.825,.958*z],[.172,.03,.246],C.steel,g,[0,b,0])
  drum([.91*x,1.877,.91*z],.055,.074,C.silver,g,Y,12,'metal')
  drum([1.039*x,1.852,1.039*z],.029,.024,C.navy,g,Y,6,'metal')
  // Leave clearance between adjacent stator teeth and put each pair
  // of copper legs in front of the iron, inside the end turns.
  box([.77425*x,2.355,.77425*z],[.226,.736,.2375],C.steel,g,[0,b,0])
  for(const f of [-1,1])rod([.614*x+f*.061*z,1.994,.614*z-f*.061*x],[.614*x+f*.061*z,2.753,.614*z-f*.061*x],.037,C.copper,g)
  for(const y of [1.995,2.751]){
   ball([.685*x,y,.685*z],[.116,.086,.119],C.orange,g,'metal')
   for(let j=0;j<3;j++)box([(.679+j*.053)*x,y+((y>2.3)?1:-1)*.06,(.679+j*.053)*z],[.179,.096,.039],C.copper,g,[0,b,0],'metal')
  }
  box([.926*x,2.355,.926*z],[.226,.825,.066],C.teal,g,[0,b,0])
  for(const f of [-1,1])box([.9815*x+f*.062*z,2.358,.9815*z-f*.062*x],[.029,.706,.045],C.sky,g,[0,b,0])
 }
 // The lowest vertex of the seven-sided upper hoop rests on the teeth.
 const hoopTop=2.7675+.911*.071*Math.sin(3*PI/7)
 for(const y of [1.928,hoopTop])torus([0,y,0],.911,.065,C.navy,fixedStator,Y,'metal')
 for(let i=0;i<6;i++){
  const b=tau*i/6
  rod([.201*Math.sin(b),2.945,.201*Math.cos(b)],[.91*Math.sin(b),2.882,.91*Math.cos(b)],.052,C.silver,upper)
  drum([.378*Math.sin(b),2.984,.378*Math.cos(b)],.021,.051,C.steel,upper,Y,10)
 }
 rim([0,2.969,0],.246,.072,C.navy,upper,Y,12,.025,.151)
 actions.push(t=>{wheel.rotation.y=spinning?1.73*t:0})
 // Rear service crane, hoist carriage parked away from the generating shaft.
 const crane=group([.14,.122,-1.51],main)
 crane.name='service crane'
 unit(crane,'检修起重机','横梁下方的小车带着吊具沿梁移动。机组停机检修时，可以把重部件吊起。图中小车停在主轴旁边。')
 for(const f of [-1,1]){
  const x=1.65*f
  box([x,.00725,0],[.62,.0405,.61],cliff,crane)
  for(const side of [-1,1])for(const end of [-1,1])
   drum([x+.267*side,.0435,.219*end],.027,.032,C.silver,crane,Y,6,'metal')
  soft([x,.163,0],[.463,.271,.582],C.steel,crane)
  box([x,1.7985,0],[.114,3,.148],C.amber,crane)
  for(const h of [-1,1]){
   box([x,1.7985,h*.093],[.173,3,.038],C.orange,crane)
   rod([x,.912,h*.093],[x,.187,h*.219],.041,C.steel,crane)
   rod([x,2.867,h*.093],[x*.739,3.41,h*.093],.045,C.amber,crane)
  }
 }
 box([0,3.42,0],[3.889,.167,.241],C.amber,crane)
 for(const y of [3.3175,3.5225])box([0,y,0],[3.932,.038,.322],C.orange,crane)
 for(let i=0;i<8;i++)box([-1.71+i*.463,3.422,.126],[.24,.093,.023],C.steel,crane)
 soft([1.051,3.208,0],[.518,.181,.271],C.navy,crane)
 for(const s of [-1,1])for(const f of [-1,1]){
  const x=1.051+s*.184
  box([x,3.304,f*.1785],[.058,.198,.035],C.steel,crane)
  box([x,3.269,f*.14825],[.058,.04,.0255],C.steel,crane)
  drum([x,3.378,f*.14175],.0415,.0385,C.silver,crane,Z,16,'metal')
 }
 for(const x of [.983,1.117])rod([x,3.198,0],[x,2.723,0],.013,C.steel,crane)
 drum([1.052,2.702,0],.096,.115,C.orange,crane,Z,14)
 drum([1.052,2.589,0],.017,.044,C.steel,crane,Y,10)
 torus([1.052,2.475,0],.074,.02,C.steel,crane,Z)
 // Power pulses on an abstract link show delivery to loads, not the motion
 // of electrons. A blue/amber meter measures demand coverage independently.
 // Keep the link, switchgear and meter in world units. Only the buildings
 // use the miniature's scale, but all of them detach as the same load.
 const load=unit(group([0,0,0],main),'山城负载','每盏灯折合 100 W。先舍去带不动整盏灯的余量，再与需求比较。暖色窗格表示需求覆盖比例。')
 soft([4.447,.297,-.198],[3.717,.417,4.363],cliff,load)
 soft([4.447,.521,-.198],[3.676,.126,4.323],C.mint,load)
 const city=group([4.421,.589,-.254],load)
 city.scale.setScalar(1.083)
 town(w,city,coverage,{index:3,value:a.loads===2000?3500:2000})
 scaleBar(w,group([4.435,.575,0],load),0,1.729,3.089,coverage,C.lemon,C.navy)
 route([[1.011,2.226,.052],[1.899,2.226,.052],[1.899,.813,.052],[3.101,.813,.052]],.064,C.navy,load,C.lemon,spinning?2+Math.round(coverage*12):0,.237)
 soft([2.021,.249,.051],[.799,.271,.774],C.steel,load)
 soft([2.021,.55,.051],[.605,.541,.473],C.teal,load)
 bind([2.021,.578,.304],[.483,.294,.079],a.delta>=0?C.lagoon:C.orange,3,a.loads===2000?3500:2000,load)
 box([2.021,.574,.349],[.227,.046,.018],C.snow,load)
 if(a.delta>=0)box([2.021,.574,.349],[.046,.229,.018],C.snow,load)
 w.shell([1.899,1.369,.052],.091,.647,.026,C.blue,load,Y,0,tau)
 for(let i=0;i<5;i++)torus([1.899,1.097+i*.136,.052],.124,.039,C.silver,load,Y,'paint',24)
 const tags=[
  k.label('净水头 '+a.head+' m',[-3.698,upstream+.24,2.445],'#0e5094'),
  k.label('引水管',[-1.705,1.227,.974],'#004882'),
  k.label('水轮机',[.126,1.277,.627],'#12656d'),
  k.label('发电机',[.137,2.964,.034],'#9b460b'),
  k.label('尾水',[.425,.355,2.41],'#006984'),
  k.label('亮灯 '+a.lit+' 盏',[4.387,3.17,-.286],'#2355aa')
 ]
 tags[0].pin=[-1,0]
 return w.done(index=>{
  upper.visible=upperRotor.visible=index!==2
  jacket.visible=index!==2
  refreshScroll?.()
  statorLid.visible=index!==3
  tags.forEach(({anchor},i)=>{anchor.visible=[[0,1,2,3,4,5],[0,1],[1,2,4],[3],[5]][index]?.includes(i)??false})
 })
}
