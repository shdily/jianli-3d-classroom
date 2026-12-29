import * as T from 'three'
import {apparatus,named,view,val,param,preset,tau} from './apparatus-parts.js'
import {assemblies} from './instrument-assemblies.js'

// Wavelength is in nanometres, curvature radius in metres, screen in mm.
function measure([wave,R,m]){
 const square=m*wave*R*.001,r=Math.sqrt(square)
 return [val('暗环半径',r,'mm',4),val('暗环直径',2*r,'mm',4),val('半径平方',square,'mm²',4),val('该处膜厚',m*wave/2,'nm',0)]
}
function tint(wave){
 // Approximate display hues only. The radii below always use the exact input.
 const t=(wave-450)/200
 return new T.Color().setHSL(.645*(1-t),.96,.546,T.SRGBColorSpace)
}
function imageOfRings(W,R){
 return (ctx,w,h)=>{
  ctx.translate(w/2,h/2)
  const hue=tint(W)
  const max=3.2**2/(W*R*.001),n=Math.ceil(max*22)
  const gradient=ctx.createRadialGradient(0,0,0,0,0,.5*w)
  for(let i=0;i<=n;i++){
   // Give every integer order its own gradient stop, including the exact
   // radius under the white markers when the outer order is fractional.
   const m=Math.min(i/22,max),q=Math.sin(Math.PI*m)**2
   const col=hue.clone().multiplyScalar(.016+.984*q).getStyle()
   gradient.addColorStop(Math.sqrt(m/max),col)
  }
  ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,w*.5,0,tau);ctx.fill()
 }
}
export const rings={
 id:'apparatus-rings',name:'牛顿环干涉仪',field:'薄膜干涉',stage:'高中',
 question:'暗环越来越密，为什么相邻暗环的半径平方之差却几乎相同？',
 params:[param('真空波长',450,650,20,550,'nm'),param('透镜曲率半径',.6,1.4,.1,.8,'m'),param('暗环级次',1,9,1,4,'级')],
 views:[
  view('光路与图样',.253,.253,[-.04,-.174,.121],4.815,'左边的分光片把水平光路折向下方的玻璃组合件。上方接收反射光，右侧屏幕显示计算的反射干涉图。'),
  view('空气膜截面',0,.103,[-1.148,-.58,.048],1.79,'前半块玻璃暂时移走。凸面中心与平面相接，空气夹层向两边逐渐变厚。橙色竖线指出所选暗环对应的两处间隙。'),
  view('暗环读数',0,0,[1.368,.103,.52],2.476,'从中央暗点向外数，第一道暗圆为第 1 级。两条白色短标记指向当前暗环的两端，橙点沿直径移动。保持波长和曲率不变，逐级记录半径的平方。'),
  view('分光片',-.222,.046,[-1.559,.488,.093],2.789,'沿着入射束看到倾斜的半透半反镜。只有一部分光被反射向下，回程的一部分穿过它进入上方的接收镜头。')
 ],
 measure,presets:[preset('第 1 级',550,.8,1),preset('第 4 级',550,.8,4),preset('第 9 级',550,.8,9),preset('红光',650,.8,4)],
 explain:'空气膜的厚度 t 在中心接近零，离开中心后随半径的平方增大。一次反射来自玻璃到空气的界面，另一次来自空气到玻璃的界面，后者多出半个周期的相位改变。光近乎垂直入射时，空气膜内往返光程为整数个波长就出现反射暗纹。相邻暗环的膜厚差固定，因此半径平方差近似固定。',
 formula:'2t ≈ r²/R　｜　2t = mλ　｜　rₘ² ≈ mλR。中心暗点为 m = 0，先统一长度单位。',
 limit:'仅演示两束反射光干涉，取空气折射率为 1，假定理想接触、正入射、小间隙。截面的膜厚和光路横向分离均已夸大，屏幕半径代表 3.2 mm。颜色仅近似表示波段，不表示绝对光强。',
 challenge:{question:'同一透镜、同一波长下，第 9 级暗环半径是第 1 级的 9 倍吗？',answer:'半径平方是 9 倍，半径是 3 倍。例如 550 nm、0.8 m 时，半径分别约 0.6633 mm 和 1.9900 mm。'},
 sources:[['哈佛大学 · 牛顿环薄膜结构','https://sciencedemonstrations.fas.harvard.edu/presentations/newtons-rings'],['Hecht《Optics》§9.4 · 暗环半径推导','https://www.eg.bucknell.edu/~phys310/experiments/michelson/hecht_from_ch9.pdf#page=8'],['印度国立理工学院 · 光路、读数与曲率','https://www.nitt.edu/home/academics/departments/physics/programmes/BTech/PhysicsLabManual-2019-20.pdf#page=27']],
 related:['twoslit','grating','lens'],
 build(k,v){
  const [wave,R,m]=v,rad=measure(v)[0].value
  const {group,mesh,shape,mat,basic,soft,box,cyl,ring,bolt,fluted,gold,steel,chrome,deep,graphite,cream,marine,
   ink,opal,deck,stand,collar,rearPanel,pack,face,text}=apparatus(k)
  const X=-1.148,Y=-.869,C=1.368,Z=.103,U=.904/3.2
  const hue=tint(wave),beam=basic(hue,.51),pointer=basic('#ff8b28')
  // The unlit beam has the same colour on both faces.
  beam.forceSinglePass=true
  const postZ=-1.155
  deck(5.741,2.596,-1.394,'04   /   INTERFERENCE',marine,0,-.203)
  const housing=named(group(),'rings-housing')
  stand(X,postZ,-1.394,2.787,.091,housing)
  for(const [h,seat] of [[.424,-.358],[1.227,-.274]]){
   // Leave the radial lock screw accessible beside the support arm.
   collar([X,h,postZ],housing,.144).rotation.y=Math.PI/2
   k.rod([X,h,postZ+.133],[X,h,seat-.074],.052,chrome,housing)
   if(h<1)cyl('z',.078,.074,steel,[X,h,seat-.037],housing,.078,24)
   else{
    // Match the barrel facets along the whole height of the saddle.
    const jaw=new T.Shape(),half=.274*Math.sin(3*tau/48)
    jaw.moveTo(-half,seat-.024)
    for(let i=-3;i<=3;i++)jaw.lineTo(.274*Math.sin(i*tau/48),-.274*Math.cos(i*tau/48))
    jaw.lineTo(half,seat-.024);jaw.closePath()
    named(shape(jaw,.156,steel,[X,h,0],housing,0),'rings-receiver-seat').rotation.x=Math.PI/2
    cyl('z',.078,.05,steel,[X,h,seat-.049],housing,.078,24)
   }
  }
  // Lens and plate are coaxial; both split at z=0 for the inspection view.
  const front=named(group([X,Y,0]),'film-front')
  const back=named(group([X,Y,0]),'film-back')
  const planeRadius=.859
  const sag=r=>.267*.8/R*(r/planeRadius)**2
  // Use the same radial knots on both halves and on the section. Include
  // the selected radius so the highlighted gap ends on the actual surface.
  const r=rad*planeRadius/3.2
  const radii=Array.from({length:39},(_,i)=>planeRadius*i/38)
  radii.push(r);radii.sort((a,b)=>a-b)
  const profile=radii.map(x=>new T.Vector2(x,sag(x)))
  profile.push(new T.Vector2(planeRadius,.429),new T.Vector2(0,.429))
  const glass=mat('#289fc1',.4,.26,.175)
  const lenses=[],plates=[]
  for(const side of [-1,1]){
   const part=side===1?front:back,a=side===1?-Math.PI/2:Math.PI/2
   lenses.push(mesh(new T.LatheGeometry(profile,48,a,Math.PI),glass,[0,0,0],part))
   plates.push(mesh(new T.CylinderGeometry(.932,.932,.15,48,1,false,a,Math.PI),glass,[0,-.075,0],part))
  }
  const section=named(group([X,Y,.005]),'film-section')
  const cut=new T.Shape()
  cut.moveTo(-planeRadius,.429)
  for(const x of radii.slice(1).reverse())cut.lineTo(-x,sag(x))
  for(const x of radii)cut.lineTo(x,sag(x))
  cut.lineTo(planeRadius,.429);cut.closePath()
  shape(cut,.01,mat('#459ec1',1,.24,.24),[0,0,0],section,0)
  box([1.864,.15,.01],marine,[0,-.075,0],section)
  text('R = '+R.toFixed(1)+' m',.613,.108,[0,.276,.013],section)
  for(const sign of [-1,1]){
   const gap=named(cyl('y',.01,sag(r),pointer,[sign*r,sag(r)/2,.016],section,.01,16),'film-gap-'+sign)
   gap.userData.nm=m*wave/2
   k.rod([sign*r,-.04,.012],[sign*r,0,.012],.005,opal,section)
  }
  k.rod([-r,-.035,.012],[r,-.035,.012],.005,opal,section)
  for(const [radius,top,base,material] of [[.966,-.15,-.242,graphite],[.981,-.242,-.295,gold],[.887,-.295,-.41,deep],[.732,-.41,-.525,steel]]){
   cyl('y',radius,top-base,material,[X,Y+(top+base)/2,0])
  }
  const clamp=named(group(),'film-clamps')
  const annulus=(inner,outer,h,material,p,parent)=>{
   const edge=h/2
   const corners=[[inner,-edge],[outer,-edge],[outer,edge],[inner,edge],[inner,-edge]]
   return mesh(new T.LatheGeometry(corners.map(([x,y])=>new T.Vector2(x,y)),64),material,p,parent)
  }
  // The toes of the two bridge clamps bear on the flat annulus. The
  // threaded posts sit on radial lugs outside the rim of the glass plate.
  annulus(.765,.844,.024,chrome,[X,Y+.441,0],clamp)
  ring('y',.855,.011,gold,[X,Y+.441,0],clamp)
  for(const s of [-1,1]){
   const bridge=group([X,Y,0],clamp)
   bridge.rotation.y=Math.PI/2-s*.988
   // Follow the facets of the pedestal instead of burying a rectangular
   // lug in the rim. The post bears on both flush upper faces.
   const rim=[]
   for(let j=0;j<48;j++){
    const a=j*tau/48-bridge.rotation.y
    if(Math.sin(a)>0)rim.push(new T.Vector2(.966*Math.sin(a),.966*Math.cos(a)))
   }
   rim.sort((a,b)=>a.y-b.y)
   function edge(y){
    const j=rim.findIndex(p=>p.y>=y),a=rim[j-1],b=rim[j]
    return a.clone().lerp(b,(y-a.y)/(b.y-a.y))
   }
   const lug=new T.Shape([edge(-.08),...rim.filter(p=>Math.abs(p.y)<.08),edge(.08)])
   lug.lineTo(1.067,.08);lug.lineTo(1.088,.059)
   lug.lineTo(1.088,-.059);lug.lineTo(1.067,-.08);lug.closePath()
   named(shape(lug,.092,deep,[0,-.196,0],bridge,0),'rings-clamp-lug').rotation.x=Math.PI/2
   cyl('y',.065,.0555,steel,[1.002,-.12225,0],bridge,.065,24)
   cyl('y',.048,.5685,chrome,[1.002,.18975,0],bridge,.048,24)
   cyl('y',.032,.021,steel,[.804,.4635,0],bridge,.032,24)
   soft([.338,.07,.148],graphite,[.918,.509,0],bridge,.017)
   fluted('y',.087,.08,gold,[1.002,.584,0],bridge,16)
  }
  const optics=named(group(),'rings-optics')
  const divider=named(group([X,.424,0],optics),'rings-divider')
  divider.rotation.z=-Math.PI/4
  named(box([.728,.03,.664],mat('#57ccde',.45,.37,.09),[0,0,0],divider),'rings-coated-plate')
  for(const s of [-1,1]){
   box([.728,.04,.026],steel,[0,0,.345*s],divider)
   box([.026,.041,.716],graphite,[.377*s,0,0],divider)
  }
  // A recessed objective leaves an open entrance pupil below the glass.
  const objective=named(group([X,0,0],optics),'rings-objective')
  annulus(.109,.142,.145,graphite,[0,.8445,0],objective)
  const pupil=named(cyl('y',.109,.018,marine,[X,.837,0],optics,.109,64),'rings-pupil')
  for(const [radius,bottom,top,color] of [[.221,.917,1.039,chrome],[.274,1.039,1.3315,deep],[.191,1.4285,1.518,gold],[.213,1.518,1.6865,graphite]]){
   cyl('y',radius,top-bottom,color,[0,(top+bottom)/2,0],objective)
  }
  fluted('y',.271,.097,steel,[0,1.38,0],objective,36,graphite)
  ring('y',.161,.017,chrome,[0,1.7035,0],objective)
  cyl('y',.143,.012,ink,[0,1.6925,0],objective)
  // The saddle follows eight actual facets of the lamp barrel. Leave its
  // full width free of cooling fins, including at the rear of the stand.
  const lampX=-2.419,axisY=.424,barrel=.27,seatY=.109,segments=48
  const lamp=named(group([lampX,axisY,0],optics),'rings-source')
  stand(0,0,-1.394-axisY,seatY+1.394-.023,.087,lamp)
  const saddle=new T.Shape(),half=barrel*Math.sin(4*tau/segments)
  saddle.moveTo(-half,0)
  for(let i=-4;i<=4;i++){
   const a=i*tau/segments
   saddle.lineTo(barrel*Math.sin(a),axisY-seatY-barrel*Math.cos(a))
  }
  saddle.lineTo(half,0);saddle.closePath()
  named(shape(saddle,.202,graphite,[0,seatY-axisY,0],lamp,0),'rings-source-seat').rotation.y=-Math.PI/2
  for(const [radius,left,right,color] of [[barrel,-2.644,-2.17,deep],[.241,-2.17,-2.0855,gold],[.18,-2.0855,-1.925,steel],[.147,-1.925,-1.895,basic(hue)]]){
   cyl('x',radius,right-left,color,[(left+right)/2-lampX,0,0],lamp,radius,segments)
  }
  for(const dx of [-.183,-.131,.126,.174,.222])ring('x',.273,.014,steel,[dx,0,0],lamp)
  // Seat the rear cap against the barrel and keep the ventilation slots
  // and retaining screws accessible when the lamp is viewed from behind.
  cyl('x',.253,.032,graphite,[-.241,0,0],lamp,.253,segments)
  for(const s of [-1,1])cyl('x',.028,.009,steel,[-.2615,0,s*.204],lamp,.028,12)
  for(let i=-2;i<=2;i++)box([.004,.018,.285],ink,[-.259,i*.047,0],lamp)
  // Separate the two paths gradually inside the lens for visibility.
  // The ray and the tracer share the contact point, not the top of the lens.
  const path=[[-1.895,.424,0],[X,.424,0],[X,Y,0],[X+.063,Y+.429,0],[X+.063,.828,0]]
  k.rod(path[0],path[1],.033,beam,optics)
  k.rod(path[1],path[2],.033,beam,optics)
  // Shear instead of tilting the end faces into the plate at the centre.
  const lift=path[3][1]-path[2][1],drift=path[3][0]-path[2][0]
  const exitBeam=new T.CylinderGeometry(.022,.022,lift,12).translate(0,lift/2,0)
  exitBeam.applyMatrix4(new T.Matrix4().makeShear(0,0,drift/lift,0,0,0))
  mesh(exitBeam,beam,path[2],optics)
  k.rod(path[3],path[4],.022,beam,optics)
  const light=named(mesh(new T.SphereGeometry(.036,16,12),basic(hue),path[0],optics),'rings-light')
  const trace=path.map(p=>new T.Vector3(...p))
  trace[0].x+=.036
  trace[4].y-=.036
  const split=.588+.412*trace[2].distanceTo(trace[3])/(trace[2].distanceTo(trace[3])+trace[3].distanceTo(trace[4]))
  const times=[0,.302,.588,split,1]
  // Independent screen coordinate in millimetres, including the dark centre.
  const board=named(group([C,Z,.211]),'rings-monitor')
  soft([2.354,2.537,.321],deep,[0,0,-.0235],board,.134)
  const cover=rearPanel(board,[0,0,-.2],1.955,2.138,'REFLECTION    /    mm')
  soft([2.276,2.444,.104],cream,[0,0,.189],board,.045)
  for(const i of [-1,1])for(const j of [-1,1])bolt([i*1.023,j*1.094,.24],board,.049)
  // Keep the whole calibrated disk together, .005 above the LCD bezel.
  const dialY=.172
  const rim=named(cyl('z',1.036,.1085,graphite,[0,dialY,.29525],board),'rings-bezel')
  const trim=named(ring('z',.987,.023,gold,[0,dialY,.3725],board),'rings-bezel-trim')
  const disk=named(cyl('z',.96,.0205,ink,[0,dialY,.35975],board),'rings-screen')
  const image=face(1.808,1.808,imageOfRings(wave,R),[0,dialY,.37],board,0,0,0,435)
  if(image){
   image.material.polygonOffset=true
   image.material.polygonOffsetUnits=-1
  }
  const marks=[]
  for(const s of [-1,1]){
   const tip=named(group([s*rad*U,dialY,.376],board),'rings-edge-'+s)
   box([.012,.222,.012],opal,undefined,tip)
   marks.push(tip)
  }
  const dot=named(mesh(new T.SphereGeometry(.019,16,12),pointer,[0,dialY,.406],board),'rings-dot')
  function readout(str,w,x){
   const q=group([x,-.99,.241],board)
   soft([w+.068,.242,.051],graphite,[0,0,.0255],q,.025)
   soft([w+.015,.186,.025],ink,[0,0,.0635],q,.012)
   text(str,w*.931,.139,[0,0,.077],q,'#92ffec')
   return pack(q)
  }
  const order=readout('m '+m,.401,-.649),radius=readout('r '+rad.toFixed(4)+' mm',.973,.111)
  const next=m>=9?1:m+1,key=named(group([.813,-.992,.241],board),'select-2-'+next)
  soft([.217,.231,.065],graphite,[0,0,.0325],key,.026)
  soft([.183,.193,.0525],marine,[0,0,.09125],key,.026)
  text('+',.155,.139,[0,0,.121],key)
  k.bind(key,2,next)
  const feet=[-1,1].map(s=>soft([.396,.2285,.496],graphite,[C+s*.755,-1.27975,.169]))
  k.bind(board,0,wave===650?450:wave+20)
  k.label('反射暗环',[0,dialY+.885,.389],'#234564',board)
  k.label('分光片',[-.294,0,.054],'#0b7367',divider)
  k.label('空气薄膜',[0,.027,.03],'#904723',section)
  k.label('接收镜头',[0,1.524,.143],'#225d89',objective)
  // Front and rear fasteners share the case. Independent optical and
  // measurement assemblies keep their own transforms for inspection.
  for(const obj of [board,lamp,divider,objective,optics,front,back,clamp,section,housing])pack(obj)
  named(cover,'rings-monitor-back')
  pack()
  assemblies(k,['底座与玻璃托台','托台让平玻璃板保持水平。顺着台阶向上看，最上层承托平板，平板中央的接触点对应图样中心。'],
   [housing,'立柱与横臂','下横臂固定斜放的分光片，上横臂托住接收镜头。从背面看两臂的高度，再找出它们共同对准的竖直光路。'],
   [lamp,'单色光源','灯筒沿水平方向发出近似单色光。点选显示器外壳改变波长，保持曲率半径和级次不变时，波长越长，暗环半径越大。'],
   [optics,'分光片与光路','沿光点看，水平入射光在倾斜 45° 的分光片处折向下方。空气膜两面的反射光返回时，部分光透过分光片向上进入镜头。'],
   [[objective,pupil],'接收镜头','从镜筒下方找出接收回光的小圆孔。空气膜两个界面的反射光在这里叠加。两束光相互减弱的位置，对应屏上的暗环。'],
   [lenses,'平凸透镜','凸面朝下，中心接触平板。离中心越远，表面越高。固定半径位置时，曲率半径越大，空气膜越薄。'],
   [plates,'平玻璃板','平板上表面是空气膜的下界。光从空气射向玻璃时，反射光的相位改变半个周期。理想接触处两束反射光相互抵消，中心呈暗色。'],
   [clamp,'压环与夹具','压环保持透镜就位。若中心混入灰尘，空气膜起始厚度改变，中央暗点与理想计算可能不符。'],
   [section,'空气膜截面','橙色标记给出同一级暗环两端的膜厚。向外跨过一个暗环，空气膜的往返光程就增加一个波长。'],
   [[board,...feet],'显示器外壳与支脚','支脚把显示器固定在底座上。转到背面能看到散热槽和固定螺钉。合拢后点选外壳可以切换光源波长。'],
   [[rim,trim,disk,image,...marks,dot].filter(Boolean),'反射暗环与直径标记','中央暗点为零级，向外数第一道暗圆为第一级。两条白线对准同一暗环，橙点从一端移到另一端的距离等于直径。'],
   [[order,radius,key],'级次与半径读数','按加号切换暗环级次 m，右窗显示半径 r，单位为毫米。保持波长和曲率不变，比较相邻两级的半径平方差。'])
  function update(t){
   dot.position.x=rad*U*Math.sin(t*1.7)
   const s=(t*.358)%1
   const i=s<times[1]?0:s<times[2]?1:s<times[3]?2:3
   light.position.lerpVectors(trace[i],trace[i+1],(s-times[i])/(times[i+1]-times[i]))
  }
  update(0)
  return {setView(i){
   front.visible=clamp.visible=optics.visible=housing.visible=i!==1
   section.visible=i===1
  },update}
 }
}

