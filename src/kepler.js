import {add,p,sources,round,equal} from './courses.js'

sources.kepler=['OpenStax · 大学物理 I 13.5 开普勒行星运动定律','https://openstax.org/books/university-physics-volume-1/pages/13-5-keplers-laws-of-planetary-motion']
const {PI,sin,cos,sqrt}=Math,tau=2*PI
const value=x=>equal(x)+' '+round(x)

// Time is measured in orbital periods and angles in radians. The orbit uses
// the ellipse centre as the drawing origin and the positive-x focus as the star.
// NASA JPL, https://ssd.jpl.nasa.gov/planets/approx_pos.html (orbital plane).
export function keplerCalc(e,n){
 const a=5,b=a*sqrt(1-e*e),c=a*e,pericentre=a-c,apocentre=a+c
 const area=PI*a*b,swept=area/n,speedRatio=(1+e)/(1-e)
 function state(t){
  const M=t*tau
  let E=M
  // E − e sin E increases strictly, with derivative ≥ 0.4 in this course.
  for(let i=0;i<10;i++){
   const d=(E-e*sin(E)-M)/(1-e*cos(E))
   E-=d
   if(Math.abs(d)<1e-14)break
  }
  const C=cos(E),S=sin(E),rate=tau/(1-e*C)
  return {x:a*C,y:b*S,vx:-a*S*rate,vy:b*C*rate,E,r:a*(1-e*C)}
 }
 const window=(far,u)=>state((far?.5:0)+(u-.5)/n)
 return {a,b,c,e,n,area,swept,pericentre,apocentre,speedRatio,state,window}
}

add('kepler','物理',13,'为什么远近两段扫过相同面积',[
 p('轨道离心率 e',.4,0,.6,'',.1),p('每周期等分数 n',8,6,16,'份',2)
],'kepler','固定恒星与质量可忽略的行星，只考虑万有引力。半长轴固定为 5 个长度单位，恒星在焦点上。两颗标记表示同一行星在不同时间的位置，天体大小及自转为示意。每段持续 T/n，以相应拱点为时间中点。',(e,n)=>{
 const {b,pericentre,apocentre,swept,speedRatio}=keplerCalc(e,n)
 return [
  `一颗行星的椭圆轨道半长轴为 5，离心率为 ${e}。分别在近点和远点附近观察一个周期的 1/${n}，两段扫过的面积各是多少？两个拱点处的速率之比呢？`,
  ['先定位引力中心',e?'恒星位于轨道右侧的焦点。橙色与青色分别标出近点段和远点段。沿轨迹分布的小刻线按相同时间间隔设置。':'当离心率为零，两个焦点重合在圆心。此时没有唯一的远近点，选取两端作为同样长的对照时段。',`近点距离 = ${round(pericentre)}　远点距离 = ${round(apocentre)}`],
  ['让两只时钟同步走','左右两台轨道仪从不同位置起步，计时长度完全相同。引力的作用线通过焦点，对焦点的力矩为零，所以行星的角动量守恒。','单位时间扫过的面积 = 角动量大小 ÷ (2 × 行星质量)'],
  ['比较相同时间内的面积','扫面速率恒定。一周期扫完整个椭圆，面积为 πab。把总面积按时间等分，两个着色区域各占相同的一份。',`b ${value(b)}　每段面积 = πab/${n} ≈ ${round(swept)} 平方单位`],
  ['在两个拱点比较速率',e?'恰在两个拱点，速度都垂直于星体连线。由角动量守恒，距离与速率的乘积相等。近点距离小，速率就更大。':'圆轨道上半径不变，速度始终垂直于半径。由角动量守恒，任意两处的速率相等。',`v近/v远 = r远/r近 ${value(speedRatio)}`]
 ]
},['行星从近点走到远点，用时恰好半个周期，这段时间扫过多少轨道面积？',['一半','不到一半','超过一半'],0,'面速度恒定，用时占周期的一半，扫过的面积就是椭圆面积的一半。'])

