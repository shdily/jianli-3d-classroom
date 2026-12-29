import {ExtrudeGeometry,InstancedMesh,LatheGeometry,Matrix4,Shape,Vector2} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {studio,val,view,param,preset,tau,pi,range,named,at,circle,hole,gearOutline,iconColor} from './machine-kit.js'
import {unit} from './workshop-units.js'
const Ns=24,Np=18,Nr=60,m=.056,arm=m*(Ns+Np)/2
// Cross sections are given as [radius, axial position]. The return edge
// closes the bore, so the shaft is visible through the end of each sleeve.
function turned(profile,n=48){
 return new LatheGeometry([...profile,profile[0]].map(p=>new Vector2(...p)),n).rotateX(pi/2)
}
function triad(parent,name,geometry,material,radius,z,phase=0){
 const batch=named(new InstancedMesh(geometry,material,3),name)
 for(let j=0;j<3;j++){
  const theta=phase+j*tau/3
  batch.setMatrixAt(j,new Matrix4().makeRotationZ(theta).setPosition(...at(radius,theta,z)))
 }
 parent.add(batch)
}
function arms(parent,name,start,end,z,width,depth,material,phase){
 const beam=new RoundedBoxGeometry(end-start,width,depth,1,.025)
 triad(parent,name,beam,material,(start+end)/2,z,phase)
}
const speeds=([s,r])=>{
 const c=(Ns*s+Nr*r)/(Ns+Nr),p=c-Ns/Np*(s-c)
 return [c,p,s-c]
}
export const planetary={
 id:'machine-planetary',name:'行星齿轮变速台',field:'机械传动',stage:'大学',
 question:'太阳轮在转，怎样让三颗行星轮只自转，不再公转？',
 params:[param('太阳轮转速',-120,120,10,90,'r/min'),param('内齿圈转速',-60,60,5,0,'r/min')],
 measure(v){
  const [c,p,d]=speeds(v)
  return [val('行星架转速',c,'r/min',2),val('行星轮自转',p,'r/min',2),val('太阳轮相对架',d,'r/min',2)]
 },
 presets:[preset('锁住外圈',90,0),preset('只自转',100,-40),preset('一起转',50,50),preset('架反转',60,-60)],
 views:[
  view('双输入',.36,.225,[0,-.30,0],6.01,'金色太阳轮和蓝色内齿圈各有一个输入转速。改变任意一个，观察橙色行星架带着三根轮轴怎样运动。'),
  view('轮轴轨迹',0,.01,[-.1,-.29,0],5.14,'正面看，逆时针记为正。内齿圈固定时，行星架与太阳轮同向减速。留意架端的白色标记。'),
  view('看清自转',-.315,.21,[-.19,-.38,0],5.66,'隐藏前架，青色轮上的白点标记自转。试试「只自转」，此时三个轮心位置不变，轮齿仍在运动。'),
  view('共同转动',.05,.03,[-.1,-.29,0],5.21,'切换到「一起转」，每一对相邻齿的位置不再变化。自转读数以固定机座为参照。')
 ],
 formula:'24 n日 + 60 n圈 = 84 n架　·　18(n星 − n架) = −24(n日 − n架)',
 explain:'先跟着橙色行星架转动看，三个行星轮的轴就都固定了。太阳轮有 24 齿，行星轮各有 18 齿，外啮合使相对转速方向相反。行星轮与 60 齿内齿圈内啮合，相对转速同向。消去行星轮的相对转速，架速就是两个输入转速按齿数加权的平均值。锁住内齿圈，架速为太阳轮的 24/84，约 25.71 r/min。再把两个输入都设为 50 r/min，架速也为 50，每个齿轮相对架的转速都为零。',
 limit:'同模数、平行轴的理想刚性齿轮组，忽略变形、间隙、摩擦和惯性。读数均为带符号转速。以实速的四分之一演示，齿根倒角和间隙为看清运动作了调整。输入装置未画出。',
 challenge:{question:'当太阳轮以 100 r/min 正转时，若要使行星架固定，内齿圈应怎样转？',answer:'令 n架 = 0，得到 n圈 = −24 × 100 ÷ 60 = −40 r/min。行星轮绕固定的轴反转，转速约 −133.33 r/min。'},
 sources:[['MIT 2.007 · 行星轮系速度关系','https://ocw.mit.edu/courses/2-007-design-and-manufacturing-i-spring-2009/9cb36ff5ff2844014e98d907d020aea8_MIT2_007s09_lec13.pdf#page=28'],['MathWorks · 行星轮系的运动与几何约束','https://www.mathworks.com/help/sdl/ref/planetarygear.html']],
 related:['gears','edrive','rolling'],
 build(k,[s,r]){
  const [c,p]=speeds([s,r])
  const {cyl,group,ring,box,soft,plate,screen,bolt:stockBolt,pack,foundation,slate,graphite,steel,chrome,black,gold,cobalt,turquoise,orange,opal}=studio(k)
  // Stations below locate the middle of the washer. Stack the head and
  // insert outward from its face, including on reversed rear screws.
  function bolt(point,parent,r,axis){
   const screw=stockBolt(point,parent,r,axis)
   const [washer,head,insert]=screw.children
   const h=o=>o.geometry.parameters.height/2
   head.position.z=h(washer)+h(head)
   insert.position.z=head.position.z+h(head)+h(insert)
   return screw
  }
  const low=-1.947,x=-.53,y=.102
  const base=o=>unit(o,'机座与立柱','从底板沿立柱找到顶部的弧形托座。它固定中心轴承座，给后架留出旋转空间。读自转和公转转速时，都以这座静止的机座为参照。')
  const foot=base(named(foundation(5.94,2.27,low,'P   /   24 · 18 · 60'),'foundation'))
  const center=unit(named(group([x,y,0]),'back support'),'固定后支承','翻到背面，沿三根固定支臂从中心轴承座找到外侧导环。它们保持太阳轮和内齿圈同心。内齿圈能沿导环转动，支臂始终静止。')
  const post=base(named(group([x,low,-.9075]),'support post'))
  // Stack the column on its flange and keep both foot bolts outside it.
  const head=y-low-.538
  named(soft([.56,.119,.355],steel,[0,.0595,0],post,.014),'post foot')
  named(cyl('y',.161,.095,chrome,[0,.1665,0],post),'post flange')
  for(const side of [-1,1])bolt([side*.221,.125,0],post,.033,'y')
  named(soft([.21,head-.214,.21],graphite,[0,(head+.214)/2,0],post,.035),'post column')
  named(soft([.374,.054,.286],steel,[0,head+.027,.0225],post,.016),'post head')
  const radius=.41,bevel=.006,segments=24
  const bearing=circle(radius);hole(bearing,.23)
  named(plate(bearing,.474,slate,[0,0,-.703],center,bevel,segments),'bearing housing')
  // Match the eight actual lower facets. The bevel offsets each chord,
  // so the vertices lie slightly farther out than radius + bevel.
  const contactRadius=radius+bevel/Math.cos(pi/(segments*2))
  const saddle=new Shape()
  saddle.moveTo(-.136,-.484)
  for(let j=-4;j<=4;j++){
   const angle=j*pi/segments
   saddle.lineTo(contactRadius*Math.sin(angle),-contactRadius*Math.cos(angle))
  }
  saddle.lineTo(.136,-.484)
  saddle.closePath()
  named(plate(saddle,.148,graphite,[0,y-low,.05],post,0),'bearing saddle')
  named(k.mesh(turned([[.215,-.946],[.223,-.946],[.223,-.46],[.268,-.46],[.268,-.441],[.215,-.441]]),steel,undefined,center),'fixed bearing liner')
  // Follow four facets of the housing with a concave seat. The far
  // end of each spoke rests on the rear face of the annular support.
  const width=contactRadius*Math.sin(2*pi/segments)
  const spoke=new Shape()
  spoke.moveTo(1.84,-width)
  for(let j=-2;j<=2;j++){
   const a=j*pi/segments
   spoke.lineTo(contactRadius*Math.cos(a),contactRadius*Math.sin(a))
  }
  spoke.lineTo(1.84,width)
  spoke.closePath()
  triad(center,'support spokes',new ExtrudeGeometry(spoke,{depth:.2,bevelEnabled:false}),graphite,0,-.919,pi/2)
  arms(center,'spoke ribs',.487,1.71,-.9315,.079,.025,steel,pi/2)
  ring('z',.337,.023,chrome,[0,0,-.969],center)
  for(let i=0;i<8;i++)bolt(at(.274,i*tau/8,-.952),center,.025).rotation.y=pi
  const back=circle(1.964);hole(back,1.748)
  plate(back,.414,slate,[0,0,-.492],center,.02,64)
  ring('z',1.937,.012,chrome,[0,0,-.731],center,120)
  for(let i=0;i<24;i++)bolt(at(1.908,i*tau/24,-.259),center,.04)
  // The two annular shoulders overlap axially, but turn independently.
  named(k.mesh(turned([[1.764,-.265],[1.805,-.265],[1.805,-.202],[1.799,-.196],[1.764,-.196]],144),steel,undefined,center),'annulus guide')
  const sun=named(group([0,0,0],center),'sun')
  const ringWheel=named(group([0,0,0],center),'annulus')
  const frame=named(group([0,0,0],center),'carrier')
  const front=named(group([0,0,.359],frame),'front-plate')
  unit(sun,'太阳轮与输入轴','金色太阳轮有 24 齿，和穿过后支承的输入轴一起转动。跟随行星架观察，太阳轮每转过一齿，就推着相邻的行星轮反向转过一齿。')
  unit(ringWheel,'内齿圈','蓝色圆环的 60 个齿朝向圆心。它与行星轮内啮合，两者相对行星架同向转动。即使把齿圈锁在机座上，它相对转动的行星架仍有转速。')
  unit(frame,'后架与销轴','三根销轴相隔 120°，固定在同一刚性后架上。销轴随架绕中心轴运动，所以三个行星轮的公转速度相同。轮心的轴套允许轮体绕销轴自转。')
  unit(front,'前行星架','橙色前架支承三根销轴的前端。沿着带白条的支臂跟踪一根销轴，白条绕中心轴回到原位一次，行星轮的轮心就公转了一圈。')
  const journal=circle(.288);hole(journal,.229)
  plate(journal,.115,slate,[0,0,-.356],frame,.003)
  named(k.mesh(turned([[.215,-.4165],[.223,-.4165],[.223,-.2955],[.262,-.2955],[.262,-.278],[.215,-.278]]),steel,undefined,frame),'carrier liner')
  const sunGeo=gearOutline(Ns,m)
  hole(sunGeo,.214)
  for(let j=0;j<6;j++){const [u,v]=at(.398,tau*j/6);hole(sunGeo,.088,u,v)}
  // The minimum tooth clearance is smaller than a pair of .002 bevels.
  const flankBevel=.001
  plate(sunGeo,.316,gold,[0,0,0],sun,flankBevel,24)
  ring('z',.552,.014,chrome,[0,0,.173],sun)
  cyl('z',.212,1.203,slate,[0,0,-.375],sun)
  cyl('z',.175,.032,gold,[0,0,-.9925],sun)
  k.mesh(turned([[.212,.159],[.265,.159],[.265,.19],[.249,.206],[.228,.206],[.228,.2265],[.212,.2265]]),gold,undefined,sun)
  box([.084,.031,.016],steel,[.178,0,.2345],sun)
  box([.119,.034,.017],opal,[.076,0,-1.017],sun)
  cyl('z',.022,.012,opal,[.513,0,.165],sun,.022,20)
  plate(gearOutline(Nr,m,true,1.924),.34,cobalt,[0,0,0],ringWheel,flankBevel,74)
  ring('z',1.883,.016,chrome,[0,0,.187],ringWheel,124)
  ring('z',1.782,.011,steel,[0,0,.182],ringWheel,124)
  named(k.mesh(turned([[1.811,-.239],[1.844,-.239],[1.844,-.171],[1.811,-.171]],144),steel,undefined,ringWheel),'annulus runner')
  for(let i=0;i<15;i++)bolt(at(1.83,tau*(i+.5)/15,.177),ringWheel,.028)
  box([.064,.063,.012],opal,[1.831,0,.177],ringWheel)
  // Flanged supports sit on opposite sides of the spinning planet bush.
  // Keep the forward ones with the removable carrier plate.
  const bosses=(name,parent,profile,material)=>triad(parent,name,turned(profile,36),material,arm,-parent.position.z)
  bosses('rear pin seats',frame,[[.108,-.421],[.15,-.421],[.158,-.413],[.158,-.296],[.134,-.296],[.134,-.168],[.108,-.168]],slate)
  bosses('front pin seats',front,[[.108,.168],[.134,.168],[.134,.3],[.167,.3],[.167,.41],[.159,.418],[.108,.418]],orange)
  arms(front,'front arms',.235,arm-.126,0,.148,.118,orange)
  arms(frame,'rear arms',.267,arm-.122,-.356,.15,.103,slate)
  function axleCap(r,x,y,z){
   cyl('z',r,.028,slate,[x,y,z+.014],front,r,32)
   ring('z',r*.91,r*.075,chrome,[x,y,z+.028+r*.075],front,32)
   cyl('z',r*.754,.028,steel,[x,y,z+.042],front,r*.754,32)
   ring('z',r*.656,r*.078,cobalt,[x,y,z+.056+r*.078],front,28)
   cyl('z',r*.497,.051,gold,[x,y,z+.0815],front,r*.436,6)
   cyl('z',r*.24,.005,black,[x,y,z+.1095],front,r*.24,6)
  }
  const wheel=gearOutline(Np,m)
  hole(wheel,.12)
  for(let i=0;i<6;i++){const [u,v]=at(.304,i*tau/6);hole(wheel,.062,u,v)}
  const notes=[
   '起始时这颗轮在右侧，轮心对着前架的白条。切到「看清自转」，分别追踪轮心绕太阳轮的运动与白点绕自身轮心的运动。',
   '起始时这颗轮在左上方。它的 18 个齿同时与中心的太阳轮和外侧的内齿圈啮合。选「只自转」，轮心停住，白点仍绕轮心转动。',
   '起始时这颗轮在左下方。它和另外两颗轮齿数相同，自转转速也相同。选「一起转」，它与行星架的相对转速为零，但相对机座仍在转动。'
  ]
  let template
  const planets=range(3,j=>{
   const a=j*tau/3
   if(!j)box([.25,.05,.026],opal,[.77,0,.072],front)
   axleCap(.137,...at(arm,a,.059))
   cyl('z',.107,.839,chrome,at(arm,a,-.0015),frame)
   const planet=named(group(at(arm,a),frame),'planet-'+j)
   unit(planet,(j+1)+' 号行星轮',notes[j])
   if(!j){
    plate(wheel,.288,turquoise,[0,0,0],planet,flankBevel,16)
    ring('z',.397,.012,chrome,[0,0,.157],planet,52)
    cyl('z',.036,.012,opal,at(.291,pi/6,.151),planet,.036,20)
    const bush=turned([[.109,-.16],[.155,-.16],[.155,-.145],[.118,-.145],
     [.118,.145],[.204,.145],[.201,.155],[.188,.161],[.172,.155],[.155,.16],[.109,.16]],36)
    named(k.mesh(bush,steel,undefined,planet),'planet bush')
    template=pack(planet)
   }else for(const part of template.children)planet.add(part.clone(false))
   return planet
  })
  cyl('z',.267,.127,orange,[0,0,0],front)
  axleCap(.191,0,0,.0635)
  const consoleX=2.117
  const meters=unit(named(group(),'speed console'),'转速显示台','前两行显示太阳轮和内齿圈的输入转速，后两行显示行星架转速和行星轮自转转速。读数以机座为参照，正面看逆时针为正，单位为转每分。')
  const stand=group([consoleX,low,-.558],meters)
  named(soft([.584,.119,.45],steel,[0,.0595,0],stand,.014),'console foot')
  cyl('y',.186,.095,chrome,[0,.1665,0],stand)
  const rise=-.374-low-.214
  named(soft([.243,rise,.243],slate,[0,.214+rise/2,0],stand,.035),'console column')
  for(const sign of [-1,1])bolt([sign*.236,.125,0],stand,.033,'y')
  soft([.49,.236,.186],graphite,[consoleX,-.51,-.3435],meters)
  soft([.779,.242,.1145],graphite,[consoleX,-.928,-.37925],meters)
  soft([1.231,1.482,.313],slate,[consoleX,.082,-.094],meters)
  for(let j=0;j<8;j++)box([.799,.038,.013],steel,[consoleX,.618-.073*j,-.257],meters)
  for(const i of [-1,1])for(const j of [-1,1])bolt([consoleX+.513*i,.082+.627*j,-.2565],meters,.031).rotation.y=pi
  const display=screen([['太阳轮',s],['内齿圈',r],['行星架',c.toFixed(1)],['自转',p.toFixed(1)]],1.12,1.124,[consoleX,.136,.1975],meters)
  const [bed,trim]=display.children
  bed.geometry.computeBoundingBox()
  trim.geometry.computeBoundingBox()
  const lower=bed.position.z+bed.geometry.boundingBox.min.z
  const upper=trim.position.z+trim.geometry.boundingBox.min.z
  bed.scale.z=(upper-lower)/(bed.geometry.boundingBox.max.z-bed.geometry.boundingBox.min.z)
  bed.position.z=(lower+upper)/2
  for(let i=0;i<3;i++)cyl('z',.044,.034,[gold,cobalt,orange][i],[consoleX-.156+i*.156,-.531,.0795],meters)
  for(const [i,n] of [1,-1].entries()){
   const knob=group([consoleX+n*.256,-.928,0],meters)
   if(i)unit(knob,'太阳轮旋钮','金色旋钮对应太阳轮输入。先锁住外圈，再把太阳轮反转，比较行星架的转向和转速大小。此时架速是太阳轮转速的 24/84。')
   else unit(knob,'内齿圈旋钮','蓝色旋钮对应内齿圈输入。太阳轮正转时让内齿圈反转，当两者的转速分别乘以 24 和 60 后相加为零，行星架就会停住。')
   cyl('z',.169,.22,slate,[0,0,-.212],knob)
   cyl('z',.147,.25,i?gold:cobalt,[0,0,.023],knob)
   ring('z',.11,.013,chrome,[0,0,.161],knob)
   box([.074,.018,.016],opal,[.049,0,.156],knob)
   knob.rotation.z=pi/2+(i?s/120:r/60)*pi*.72
   k.bind(knob,i?0:1,i?-s:r?-r:-40)
   pack(knob)
  }
  k.label('太阳轮 · 24 齿',[.513,0,.171],iconColor.amber,sun)
  k.label('行星架',[.77,0,.085],iconColor.red,front)
  k.label('内齿圈 · 60 齿',[1.831,0,.183],iconColor.blue,ringWheel)
  k.label('行星轮 · 18 齿',at(.291,pi/6,.157),iconColor.mint,planets[2])
  for(const node of [sun,ringWheel,front,frame,center,meters,post,foot])pack(node)
  pack()
  return {
   update(t){
    const a=t*tau/240
    sun.rotation.z=s*a;ringWheel.rotation.z=r*a;frame.rotation.z=c*a
    for(const w of planets)w.rotation.z=pi/Np+(p-c)*a
   },
   setView(i){front.visible=i<2}
  }
 }
}
