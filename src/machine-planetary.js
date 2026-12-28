import {studio,val,view,param,preset,tau,pi,range,named,at,circle,hole,gearOutline,iconColor} from './machine-kit.js'
import {unit} from './workshop-units.js'
const Ns=24,Np=18,Nr=60,m=.056,arm=m*(Ns+Np)/2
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
  const {cyl,group,ring,box,soft,bar,plate,bezel,screen,support,bolt,pack,foundation,slate,graphite,steel,chrome,gold,cobalt,turquoise,orange,opal}=studio(k)
  const low=-1.947,x=-.53,y=.102
  const base=o=>unit(o,'机座与后支承','固定轴承座承托中心轴。支柱退到后架的旋转平面以外，给三根轮轴留出公转空间。')
  const foot=base(named(foundation(5.94,2.27,low,'P   /   24 · 18 · 60'),'foundation'))
  const center=base(named(group([x,y,0]),'back support'))
  const post=base(named(support(x,low,-.784,y-.32,.355,graphite),'support post'))
  const bearing=circle(.41);hole(bearing,.23)
  plate(bearing,.474,slate,[0,0,-.703],center,.006)
  for(let i=0;i<3;i++){
   const a=pi/2+i*tau/3
   bar(at(.323,a,-.783),at(1.84,a,-.783),.235,.20,graphite,center)
   bar(at(.487,a,-.89),at(1.71,a,-.89),.079,.025,steel,center)
  }
  ring('z',.327,.023,chrome,[0,0,-.945],center)
  for(let i=0;i<8;i++)bolt(at(.279,i*tau/8,-.949),center,.028).rotation.y=pi
  const back=circle(1.964);hole(back,1.748)
  plate(back,.414,slate,[0,0,-.492],center,.02,64)
  ring('z',1.902,.025,chrome,[0,0,-.264],center,120)
  for(let i=0;i<24;i++)bolt(at(1.884,i*tau/24,-.257),center,.053)
  const sun=named(group([0,0,0],center),'sun')
  const ringWheel=named(group([0,0,0],center),'annulus')
  const frame=named(group([0,0,0],center),'carrier')
  const front=named(group([0,0,.359],frame),'front-plate')
  unit(sun,'太阳轮与输入轴','金色轮带动行星轮。以架为参照，太阳轮转过一齿，行星轮就反向转过一齿。')
  unit(ringWheel,'内齿圈','齿朝向圆心。内齿圈与行星轮内啮合，两者相对行星架同向转动。')
  unit(frame,'行星架与三根轮轴','轮轴等间距相隔 120°。架速决定三个轮心的公转速度，轮轴允许各轮独立自转。')
  const journal=circle(.288);hole(journal,.229)
  plate(journal,.115,slate,[0,0,-.356],frame,.003)
  const sunGeo=gearOutline(Ns,m)
  hole(sunGeo,.214)
  for(let j=0;j<6;j++){const [u,v]=at(.398,tau*j/6);hole(sunGeo,.088,u,v)}
  // The minimum tooth clearance is smaller than a pair of .002 bevels.
  const flankBevel=.001
  plate(sunGeo,.316,gold,[0,0,0],sun,flankBevel,24)
  ring('z',.552,.014,chrome,[0,0,.157],sun)
  cyl('z',.212,1.203,slate,[0,0,-.375],sun)
  cyl('z',.175,.032,gold,[0,0,-.992],sun)
  box([.119,.034,.017],opal,[.076,0,-1.01],sun)
  k.ball(.041,opal,[.507,0,.162],sun)
  plate(gearOutline(Nr,m,true,1.924),.34,cobalt,[0,0,0],ringWheel,flankBevel,74)
  ring('z',1.883,.016,chrome,[0,0,.17],ringWheel,124)
  ring('z',1.782,.011,steel,[0,0,.17],ringWheel,124)
  for(let i=0;i<15;i++)bolt(at(1.832,tau*i/15,.174),ringWheel,.033)
  box([.136,.056,.025],opal,[1.835,0,.197],ringWheel)
  const planets=range(3,j=>{
   const a=j*tau/3
   bar([0,0,.001],at(arm,a,.001),.148,.119,orange,front)
   bar(at(.249,a,-.356),at(arm,a,-.356),.15,.103,slate,frame)
   cyl('z',.167,.118,orange,at(arm,a,0),front)
   if(!j)box([.25,.05,.026],opal,[.77,0,.063],front)
   bezel(.137,at(arm,a,.081),front)
   cyl('z',.107,.846,chrome,at(arm,a,.013),frame)
   const planet=named(group(at(arm,a),frame),'planet-'+j)
   unit(planet,'三颗行星轮','每颗 18 齿，轴孔套在行星架销轴上。白点绕轮心转动的快慢要与轮心的公转分开读。')
   const wheel=gearOutline(Np,m)
   hole(wheel,.12)
   for(let i=0;i<6;i++){const [u,v]=at(.304,i*tau/6);hole(wheel,.062,u,v)}
   plate(wheel,.288,turquoise,[0,0,0],planet,flankBevel,18)
   ring('z',.188,.016,steel,[0,0,.143],planet)
   ring('z',.397,.012,chrome,[0,0,.145],planet)
   k.ball(.036,opal,at(.291,pi/6,.144),planet)
   pack(planet)
   return planet
  })
  cyl('z',.267,.127,orange,[0,0,0],front)
  bezel(.191,[0,0,.084],front)
  const consoleX=2.117
  const meters=unit(named(group(),'speed console'),'双输入控制台','两只旋钮分别改变太阳轮与内齿圈的输入。读屏时以机座为参照，逆时针为正。')
  meters.add(support(consoleX,low,-.27,.41,.243))
  soft([.706,.242,.222],graphite,[consoleX,-.928,-.24],meters)
  soft([1.231,1.482,.313],slate,[consoleX,.082,-.094],meters)
  for(let j=0;j<8;j++)box([.799,.038,.013],steel,[consoleX,.618-.073*j,-.254],meters)
  for(const i of [-1,1])for(const j of [-1,1])bolt([consoleX+.513*i,.082+.627*j,-.251],meters,.031).rotation.y=pi
  screen([['太阳轮',s],['内齿圈',r],['行星架',c.toFixed(1)],['自转',p.toFixed(1)]],1.12,1.124,[consoleX,.136,.2],meters)
  for(let i=0;i<3;i++)cyl('z',.044,.034,[gold,cobalt,orange][i],[consoleX-.156+i*.156,-.531,.071],meters)
  for(const [i,n] of [1,-1].entries()){
   const knob=group([consoleX+n*.256,-.928,0],meters)
   cyl('z',.169,.239,slate,[0,0,-.212],knob)
   cyl('z',.147,.25,i?gold:cobalt,[0,0,.023],knob)
   ring('z',.11,.013,chrome,[0,0,.153],knob)
   box([.1,.018,.016],opal,[.056,0,.156],knob)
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
