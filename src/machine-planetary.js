import {InstancedMesh,LatheGeometry,Matrix4,Shape,Vector2} from 'three'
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
  view('轮轴轨迹',0,.01,[-.45,.02,.25],4.56,'正面看，逆时针记为正。内齿圈固定时，行星架与太阳轮同向减速。留意架端的白色标记。'),
  view('看清自转',-.315,.21,[-.49,.02,.05],4.39,'隐藏前架，青色轮上的白点标记自转。试试「只自转」，此时三个轮心位置不变，轮齿仍在运动。'),
  view('共同转动',.05,.03,[-.41,.10,.05],4.26,'切换到「一起转」，每一对相邻齿的位置不再变化。自转读数相对于机座，不是相对于行星架。')
 ],
 formula:'24 n日 + 60 n圈 = 84 n架　·　18(n星 − n架) = −24(n日 − n架)',
 explain:'先跟着橙色行星架转动看，三个行星轮的轴就都固定了。太阳轮有 24 齿，行星轮各有 18 齿，外啮合使相对转速方向相反。行星轮与 60 齿内齿圈内啮合，相对转速同向。消去行星轮的相对转速，架速就是两个输入转速按齿数加权的平均值。锁住内齿圈，架速为太阳轮的 24/84，约 25.71 r/min。再把两个输入都设为 50 r/min，架速也为 50，每个齿轮相对架的转速都为零。',
 limit:'同模数、平行轴的理想刚性齿轮组，忽略变形、间隙、摩擦和惯性。读数均为带符号转速。以实速的四分之一演示，齿根倒角和间隙为看清运动作了调整。输入装置未画出。',
 challenge:{question:'当太阳轮以 100 r/min 正转时，若要使行星架固定，内齿圈应怎样转？',answer:'令 n架 = 0，得到 n圈 = −24 × 100 ÷ 60 = −40 r/min。行星轮绕固定的轴反转，转速约 −133.33 r/min。'},
 sources:[['MIT 2.007 · 行星轮系速度关系','https://ocw.mit.edu/courses/2-007-design-and-manufacturing-i-spring-2009/9cb36ff5ff2844014e98d907d020aea8_MIT2_007s09_lec13.pdf#page=28'],['MathWorks · 行星轮系的运动与几何约束','https://www.mathworks.com/help/sdl/ref/planetarygear.html']],
 related:['gears','edrive','rolling'],
 build(k,[s,r]){
  const [c,p]=speeds([s,r])
  const {cyl,group,ring,box,soft,plate,screen,support,bolt,pack,foundation,slate,graphite,steel,chrome,black,gold,cobalt,turquoise,orange,opal}=studio(k)
  const low=-1.947,x=-.53,y=.102
  const base=o=>unit(o,'机座与后支承','固定轴承座承托中心轴。支柱退到后架的旋转平面以外，给三根轮轴留出公转空间。')
  const foot=base(named(foundation(5.94,2.27,low,'P   /   24 · 18 · 60'),'foundation'))
  const center=base(named(group([x,y,0]),'back support'))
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
  arms(center,'support spokes',.369,1.84,-.783,.235,.20,graphite,pi/2)
  arms(center,'spoke ribs',.487,1.71,-.8955,.079,.025,steel,pi/2)
  ring('z',.337,.023,chrome,[0,0,-.945],center)
  for(let i=0;i<8;i++)bolt(at(.274,i*tau/8,-.952),center,.025).rotation.y=pi
  const back=circle(1.964);hole(back,1.748)
  plate(back,.414,slate,[0,0,-.492],center,.02,64)
  ring('z',1.937,.012,chrome,[0,0,-.712],center,120)
  for(let i=0;i<24;i++)bolt(at(1.908,i*tau/24,-.259),center,.04)
  // The two annular shoulders overlap axially, but turn independently.
  named(k.mesh(turned([[1.764,-.265],[1.805,-.265],[1.805,-.202],[1.799,-.196],[1.764,-.196]],144),steel,undefined,center),'annulus guide')
  const sun=named(group([0,0,0],center),'sun')
  const ringWheel=named(group([0,0,0],center),'annulus')
  const frame=named(group([0,0,0],center),'carrier')
  const front=named(group([0,0,.359],frame),'front-plate')
  unit(sun,'太阳轮与输入轴','金色轮带动行星轮。以架为参照，太阳轮转过一齿，行星轮就反向转过一齿。')
  unit(ringWheel,'内齿圈','齿朝向圆心。内齿圈与行星轮内啮合，两者相对行星架同向转动。')
  unit(frame,'行星架与三根轮轴','轮轴等间距相隔 120°。架速决定三个轮心的公转速度，轮轴允许各轮独立自转。')
  const journal=circle(.288);hole(journal,.229)
  plate(journal,.115,slate,[0,0,-.356],frame,.003)
  named(k.mesh(turned([[.215,-.4165],[.223,-.4165],[.223,-.2955],[.262,-.2955],[.262,-.278],[.215,-.278]]),steel,undefined,frame),'carrier liner')
  const sunGeo=gearOutline(Ns,m)
  hole(sunGeo,.214)
  for(let j=0;j<6;j++){const [u,v]=at(.398,tau*j/6);hole(sunGeo,.088,u,v)}
  // The minimum tooth clearance is smaller than a pair of .002 bevels.
  const flankBevel=.001
  plate(sunGeo,.316,gold,[0,0,0],sun,flankBevel,24)
  ring('z',.552,.014,chrome,[0,0,.157],sun)
  cyl('z',.212,1.203,slate,[0,0,-.375],sun)
  cyl('z',.175,.032,gold,[0,0,-.992],sun)
  k.mesh(turned([[.212,.159],[.265,.159],[.265,.19],[.249,.206],[.228,.206],[.228,.2265],[.212,.2265]]),gold,undefined,sun)
  box([.084,.031,.016],steel,[.178,0,.2345],sun)
  box([.119,.034,.017],opal,[.076,0,-1.01],sun)
  cyl('z',.022,.012,opal,[.513,0,.165],sun,.022,20)
  plate(gearOutline(Nr,m,true,1.924),.34,cobalt,[0,0,0],ringWheel,flankBevel,74)
  ring('z',1.883,.016,chrome,[0,0,.17],ringWheel,124)
  ring('z',1.782,.011,steel,[0,0,.17],ringWheel,124)
  named(k.mesh(turned([[1.811,-.239],[1.844,-.239],[1.844,-.171],[1.811,-.171]],144),steel,undefined,ringWheel),'annulus runner')
  for(let i=0;i<15;i++)bolt(at(1.832,tau*(i+.5)/15,.177),ringWheel,.033)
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
   ring('z',r*.91,r*.075,chrome,[x,y,z+.028],front,32)
   cyl('z',r*.754,.028,steel,[x,y,z+.042],front,r*.754,32)
   ring('z',r*.656,r*.078,cobalt,[x,y,z+.056],front,28)
   cyl('z',r*.497,.051,gold,[x,y,z+.0815],front,r*.436,6)
   cyl('z',r*.24,.005,black,[x,y,z+.1095],front,r*.24,6)
  }
  const wheel=gearOutline(Np,m)
  hole(wheel,.12)
  for(let i=0;i<6;i++){const [u,v]=at(.304,i*tau/6);hole(wheel,.062,u,v)}
  let template
  const planets=range(3,j=>{
   const a=j*tau/3
   if(!j)box([.25,.05,.026],opal,[.77,0,.072],front)
   axleCap(.137,...at(arm,a,.059))
   cyl('z',.107,.839,chrome,at(arm,a,-.0015),frame)
   const planet=named(group(at(arm,a),frame),'planet-'+j)
   unit(planet,'三颗行星轮','每颗 18 齿，轴孔套在行星架销轴上。白点绕轮心转动的快慢要与轮心的公转分开读。')
   if(!j){
    plate(wheel,.288,turquoise,[0,0,0],planet,flankBevel,16)
    ring('z',.397,.012,chrome,[0,0,.145],planet,52)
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
  const meters=unit(named(group(),'speed console'),'双输入控制台','两只旋钮分别改变太阳轮与内齿圈的输入。读屏时以机座为参照，逆时针为正。')
  meters.add(support(consoleX,low,-.558,-.374,.243))
  soft([.49,.236,.186],graphite,[consoleX,-.51,-.3435],meters)
  soft([.779,.242,.1145],graphite,[consoleX,-.928,-.37925],meters)
  soft([1.231,1.482,.313],slate,[consoleX,.082,-.094],meters)
  for(let j=0;j<8;j++)box([.799,.038,.013],steel,[consoleX,.618-.073*j,-.254],meters)
  for(const i of [-1,1])for(const j of [-1,1])bolt([consoleX+.513*i,.082+.627*j,-.251],meters,.031).rotation.y=pi
  screen([['太阳轮',s],['内齿圈',r],['行星架',c.toFixed(1)],['自转',p.toFixed(1)]],1.12,1.124,[consoleX,.136,.1975],meters)
  for(let i=0;i<3;i++)cyl('z',.044,.034,[gold,cobalt,orange][i],[consoleX-.156+i*.156,-.531,.071],meters)
  for(const [i,n] of [1,-1].entries()){
   const knob=group([consoleX+n*.256,-.928,0],meters)
   cyl('z',.169,.22,slate,[0,0,-.212],knob)
   cyl('z',.147,.25,i?gold:cobalt,[0,0,.023],knob)
   ring('z',.11,.013,chrome,[0,0,.153],knob)
   box([.074,.018,.016],opal,[.049,0,.156],knob)
   knob.rotation.z=pi/2+(i?s/120:r/60)*pi*.72
   k.bind(knob,i?0:1,i?-s:r?-r:-40)
   pack(knob)
  }
  k.label('太阳轮 · 24 齿',[0,0,.43],iconColor.amber,sun)
  k.label('行星架',[.875,0,.115],iconColor.red,front)
  k.label('内齿圈 · 60 齿',[0,1.842,.205],iconColor.blue,center)
  k.label('行星轮 · 18 齿',[0,.312,.217],iconColor.mint,planets[2])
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
