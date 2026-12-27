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
   const m=i/n*max,q=Math.sin(Math.PI*m)**2
   const col=hue.clone().multiplyScalar(.016+.984*q).getStyle()
   gradient.addColorStop(Math.sqrt(i/n),col)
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
  const {group,mesh,shape,mat,basic,soft,box,ball,cyl,ring,bolt,fluted,gold,steel,chrome,deep,graphite,cream,marine,aqua,
   ink,red,opal,deck,stand,collar,lcd,button,rearPanel,pack,face,text}=apparatus(k)
  const X=-1.148,Y=-.869,C=1.368,Z=.103,U=.904/3.2
  const hue=tint(wave),beam=basic(hue,.51),pointer=basic('#ff8b28')
  const postZ=-1.118
  deck(5.741,2.596,-1.394,'04   /   INTERFERENCE',marine,0,-.203)
  const post=named(stand(X,postZ,-1.394,2.787,.091),'rings-support')
  const housing=named(group(),'rings-housing')
  for(const h of [.427,1.227]){
   collar([X,h,postZ],housing,.144)
   k.rod([X,h,postZ],[X,h,h<1?-.349:-.264],.062,chrome,housing)
  }
  // Lens and plate are coaxial; both split at z=0 for the inspection view.
  const front=named(group([X,Y,0]),'film-front')
  const back=named(group([X,Y,0]),'film-back')
  const planeRadius=.859
  const sag=r=>.267*.8/R*(r/planeRadius)**2
  const profile=Array.from({length:58},(_,i)=>{
   const x=planeRadius*i/57
   return new T.Vector2(x,sag(x))
  })
  profile.push(new T.Vector2(planeRadius,.429),new T.Vector2(0,.429))
  const glass=mat('#289fc1',.4,.26,.175)
  const lenses=[],plates=[]
  for(const side of [-1,1]){
   const part=side===1?front:back,a=side===1?-Math.PI/2:Math.PI/2
   lenses.push(mesh(new T.LatheGeometry(profile,60,a,Math.PI),glass,[0,0,0],part))
   plates.push(mesh(new T.CylinderGeometry(.932,.932,.15,64,1,false,a,Math.PI),glass,[0,-.075,0],part))
  }
  const section=named(group([X,Y,.002]),'film-section')
  const cut=new T.Shape()
  cut.moveTo(-planeRadius,.429)
  for(let i=-57;i<=57;i++){
   const x=planeRadius*i/57
   cut.lineTo(x,sag(x))
  }
  cut.lineTo(planeRadius,.429);cut.closePath()
  shape(cut,.01,mat('#459ec1',1,.24,.24),[0,0,0],section,0)
  box([1.86,.147,.01],marine,[0,-.076,0],section)
  text('R = '+R.toFixed(1)+' m',.613,.108,[0,.276,.013],section)
  for(const sign of [-1,1]){
   const r=rad*planeRadius/3.2
   const gap=named(cyl('y',.011,sag(r),pointer,[sign*r,sag(r)/2,.023],section),'film-gap-'+sign)
   gap.userData.nm=m*wave/2
   k.rod([0,.012,.022],[sign*r,.012,.022],.006,opal,section)
  }
  for(const [r,h,y,material] of [[.966,.114,-.209,graphite],[.981,.053,-.264,gold],[.887,.154,-.351,deep],[.732,.155,-.451,steel]]){
   cyl('y',r,h,material,[X,Y+y,0])
  }
  const clamp=named(group(),'film-clamps')
  for(const s of [-1,1]){
   const p=[X+.854*s,Y+.058,-.544]
   cyl('y',.059,.722,chrome,p,clamp)
   soft([.379,.071,.149],graphite,[p[0]-s*.1,Y+.495,p[2]],clamp)
   fluted('y',.092,.08,gold,[p[0],Y+.565,p[2]],clamp,20)
  }
  ring('y',planeRadius,.016,chrome,[X,Y+.445,0],clamp)
  const optics=named(group(),'rings-optics')
  const divider=group([X,.424,0],optics)
  divider.rotation.z=-Math.PI/4
  box([.735,.03,.689],mat('#57ccde',.45,.37,.09),[0,0,0],divider)
  for(const s of [-1,1]){
   box([.757,.04,.026],steel,[0,0,.345*s],divider)
   box([.026,.041,.699],graphite,[.377*s,0,0],divider)
  }
  for(const [r,h,y,color] of [[.142,.174,.859,graphite],[.221,.146,.99,chrome],[.274,.364,1.221,deep],[.191,.17,1.476,gold],[.213,.169,1.602,graphite]]){
   cyl('y',r,h,color,[X,y,0],optics)
  }
  fluted('y',.271,.097,steel,[X,1.38,0],optics,36,graphite)
  ring('y',.161,.017,chrome,[X,1.691,0],optics)
  cyl('y',.153,.012,ink,[X,1.693,0],optics)
  stand(-2.419,-.059,-1.39,1.82,.087,optics)
  for(const [r,len,x,color] of [[.27,.474,-2.407,deep],[.241,.107,-2.139,gold],[.18,.174,-2.009,steel],[.147,.03,-1.91,basic(hue)]]){
   cyl('x',r,len,color,[x,.424,0],optics)
  }
  for(let i=0;i<5;i++)ring('x',.273,.014,steel,[-2.561+i*.066,.424,0],optics)
  k.rod([-1.91,.424,0],[X,.424,0],.033,beam,optics)
  k.rod([X,.424,0],[X,Y+.437,0],.033,beam,optics)
  k.rod([X+.055,Y+.437,0],[X+.055,.785,0],.022,beam,optics)
  const light=named(ball(.036,basic(hue),[0,0,0],optics),'rings-light')
  // Independent screen coordinate in millimetres, including the dark centre.
  const board=named(group([C,Z,.211]),'rings-monitor')
  soft([2.354,2.537,.368],deep,[0,0,0],board,.134)
  rearPanel(board,[0,0,-.193],1.955,2.138,'REFLECTION    /    mm')
  soft([2.276,2.444,.104],cream,[0,0,.189],board,.045)
  for(const i of [-1,1])for(const j of [-1,1])bolt([i*1.023,j*1.094,.24],board,.049)
  cyl('z',1.036,.121,graphite,[0,.112,.289],board)
  ring('z',.987,.027,gold,[0,.112,.342],board)
  cyl('z',.96,.035,ink,[0,.112,.35],board)
  face(1.808,1.808,imageOfRings(wave,R),[0,.112,.37],board,0,0,0,435)
  const edges=[]
  for(const s of [-1,1]){
   const tip=named(group([s*rad*U,.112,.389],board),'rings-edge-'+s)
   box([.012,.222,.012],opal,undefined,tip)
   edges.push(tip)
  }
  const dot=named(ball(.019,pointer,[0,.112,.397],board),'rings-dot')
  lcd('m '+m,.401,.171,[-.649,-.99,.302],board)
  lcd('r '+rad.toFixed(3)+' mm',.973,.171,[.111,-.99,.302],board)
  button('+',[.813,-.992,.303],2,m>=9?1:m+1,.183,marine,board)
  for(const s of [-1,1])soft([.396,.269,.496],graphite,[C+s*.755,-1.276,.169])
  k.bind(board,0,wave===650?450:wave+20)
  k.label('反射暗环',[0,.997,.389],'#234564',board)
  k.label('分光片',[X,.644,.054],'#0b7367',optics)
  k.label('空气薄膜',[0,.027,.03],'#904723',section)
  k.label('接收镜头',[X,1.524,.143],'#225d89',optics)
  for(const obj of [board,optics,front,back,clamp,section,housing,post])pack(obj)
  pack()
  assemblies(k,['底座与支架','立柱支承分光片和接收镜头。玻璃组合件水平放置，中央接触点决定暗环中心。'],
   [lenses,'平凸透镜','凸面朝下，中心接触平板。离中心越远，表面越高。固定半径位置时，曲率半径越大，空气膜越薄。'],
   [plates,'平玻璃板','玻璃板上表面构成空气膜的下界。光从空气反射回空气时发生半波损失，使理想接触点呈暗色。'],
   [clamp,'压环与夹具','压环保持透镜就位。若中心混入灰尘，空气膜起始厚度改变，中央暗点与理想计算可能不符。'],
   [[optics,housing],'光源与分光镜组','分光片把水平入射光折向空气膜。两界面的反射光在回程叠加，其中一部分透过分光片进入上方镜头。'],
   [section,'空气膜截面','橙色标记给出同一级暗环两端的膜厚。向外跨过一个暗环，空气膜的往返光程就增加一个波长。'],
   [board,'干涉图与读数屏','两条短白线之间相隔一个暗环直径。记录相邻两级的半径平方差，可用它除以波长估计曲率半径。'])
  return {setView(i){
   front.visible=clamp.visible=optics.visible=housing.visible=i!==1
   section.visible=i===1
  },update(t){
   dot.position.x=rad*U*Math.sin(t*1.7)
   const s=(t*.358)%1
   if(s<.302)light.position.set(-1.91+(X+1.91)*s/.302,.424,0)
   else if(s<.588)light.position.set(X,.424-(.424-Y-.44)*(s-.302)/.286,0)
   else light.position.set(X+.055,Y+.44+(.785-Y-.44)*(s-.588)/.412,0)
  }}
 }
}

