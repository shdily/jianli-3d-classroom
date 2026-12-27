import {add,p,sources,equal,round} from './courses.js'
import {pistonState,ignition,engineRates} from './motor.js'

Object.assign(sources,{
 crankGeometry:['普渡大学 · 活塞机构几何，式 2.34–2.36','https://scholarworks.indianapolis.iu.edu/server/api/core/bitstreams/bab7aa86-b83b-4942-a1a7-0113e7e911d5/content#page=48'],
 valveTiming:['NASA Glenn · 发动机正时机构','https://www.grc.nasa.gov/www/K-12/BGP/timing.html'],
 firingOrder:['IARE · Applied Thermodynamics-I，四缸点火顺序','https://www.iare.ac.in/sites/default/files/IARE_ATD_LN.pdf#page=46']
})
const value=n=>equal(n)+' '+round(n)
const rpm=n=>p('曲轴转速',n,600,4200,'r/min',300)
const cylinder=()=>p('观察气缸',1,1,4,'号')
const sequence='1 → 3 → 4 → 2'
export function crankState(r,L,theta){
 const {z,y,pin}=pistonState(theta,r,L)
 return {z,y,pin,descent:L+r-pin,top:L+r,bottom:L-r,stroke:2*r}
}
export function timingState(n,c){
 const {cam,cycle,frequency,total}=engineRates(n)
 const first=ignition.indexOf(c)
 const order=ignition.map((_,i)=>ignition[(first+i)%4])
 return {cam,cycle,frequency,total,strokeMs:30000/n,cycleMs:120000/n,order}
}

add('crank','工程',13,'曲柄转过直角，活塞走到哪了',[
 p('曲柄半径 r',40,30,50,'mm',5),p('连杆长度 L',140,120,180,'mm',10)
],'crankGeometry','无偏置的平面曲柄滑块机构。滑动轴线经过曲轴中心，曲柄与连杆视作刚体，长度按铰点中心距计算。曲柄角从上止点起算，销中心的高度以曲轴中心为零，向上为正。只研究位置关系，省略惯性力、摩擦和间隙。',(r,L)=>{
 const {top,bottom,stroke,pin,descent}=crankState(r,L,Math.PI/2)
 return [
  `曲柄半径 ${r} mm，连杆长度 ${L} mm。曲柄从上止点转过 90° 时，活塞是否正好走完一半行程？`,
  ['从上止点转到 90°',`起点的曲柄与连杆同向，活塞销高度是 ${top} mm。到 90° 时，曲柄销横向偏开 ${r} mm，连杆在滑动方向的投影变短。`,`90° 时销高 = √(${L}² − ${r}²) ${value(pin)} mm`],
  ['继续转到下止点',`曲柄转到 180° 时，曲柄和连杆反向共线。活塞销降到 ${bottom} mm。两止点之差就是行程，同一个连杆长度在相减时消去。`,`行程 = (${L} + ${r}) − (${L} − ${r}) = ${stroke} mm`],
  ['回程再看同一高度','曲柄转到 270° 时，横向偏移与 90° 时方向相反、大小相等。勾股定理中用的是偏移量的平方，所以此时销高相同，但活塞正在上行。',`距上止点的距离 = ${top} − √(${L}² − ${r}²) ${value(descent)} mm`],
  ['回到起点，比较两段路程',`由于连杆在 90° 时倾斜，活塞在第一个四分之一转内已走过半程。转满 360° 后回到上止点，一次往返的总路程为 ${2*stroke} mm。`,`前 90° 走过的距离 ${value(descent)} mm ＞ 半行程 ${r} mm`]
 ]
},['无偏置机构中，保持曲柄半径不变，只加长连杆，活塞的行程怎样变化？',['变长','保持不变','变短'],1,'上下止点的销高分别是 L + r 和 L − r，两者相减得到 2r。'])
add('valves','工程',13,'气门怎样跟上四个冲程',[
 rpm(2400),cylinder()
],'valveTiming','理想四冲程火花点火模型。曲轴匀速，每缸进气和排气各持续 180° 曲轴转角，只在相应冲程内部开启。忽略气门提前、迟闭及重叠，配气凸轮每循环转一周。动画按阶段慢放，升程轮廓仅示意开闭，不表示实测流量。',(n,c)=>{
 const {cam,cycleMs,strokeMs,frequency}=timingState(n,c)
 return [
  `曲轴转速为 ${n} r/min。跟随 ${c} 号缸，看看进气门一次打开多长时间，以及凸轮轴每分钟要转多少圈。`,
  ['进气门打开，活塞下行',`从 ${c} 号缸进气上止点起，曲轴转半圈，排气门保持关闭。每秒曲轴转 ${n/60} 圈，半圈的实际时间为 30 除以每分钟转数，单位是秒。`,`进气时长 = 30 000 ÷ ${n} ${value(strokeMs)} ms`],
  ['压缩时两侧气门关闭','活塞上行。进气和压缩合计曲轴一整圈，配气凸轮转过半圈。这时活塞又到上止点，但接下来应做功，进气门不能再次开启。',`曲轴转 360°　凸轮轴转 180°`],
  ['做功时保持关闭','活塞再次下行，凸轮处在与进气时不同的位置。曲轴转两圈才能完成四个冲程，凸轮轴转一圈就依次安排好每个气门的开启阶段。',`凸轮轴转速 = ${n} ÷ 2 = ${cam} r/min`],
  ['排出废气，开始下一轮',`排气门打开，活塞上行。排气结束，曲轴累计转过 720°，凸轮轴回到起始方位。${c} 号缸的同一只进气门平均每秒开启 ${frequency} 次。`,`循环时长 = 120 000 ÷ ${n} ${value(cycleMs)} ms`]
 ]
},['某四冲程发动机的配气凸轮轴每分钟转 900 圈，曲轴每分钟转几圈？',['450 圈','900 圈','1800 圈'],2,'配气凸轮每转一圈，对应曲轴转过两圈。曲轴每分钟转 1800 圈。'])
add('firing','工程',13,'四缸点火怎样均匀错开',[
 rpm(1800),cylinder()
],'firingOrder','直列四缸、四冲程、曲轴匀速，各缸每循环在做功上止点点火一次，等间隔。采用 1 → 3 → 4 → 2 循环顺序。只计各缸做功开始，不计额外放电。忽略点火提前、失火与燃烧持续时间。相位慢放，间隔不能用于推算瞬时转矩。',(n,c)=>{
 const {order,strokeMs,cycleMs,total}=timingState(n,c)
 const [first,second,third,fourth]=order
 return [
  `曲轴以 ${n} r/min 运转。以 ${c} 号缸做功开始为零时刻，随后三个点火的缸依次是哪几个？相邻两次点火相隔多长时间？`,
  [`0° · ${first} 号缸开始做功`,`一个四冲程循环跨越曲轴两转，四个缸各点火一次。把这 720° 均分成四段，观察缸从压缩结束的上止点开始下行。`,`相邻点火间隔 = 720° ÷ 4 = 180°`],
  [`180° · 轮到 ${second} 号缸`,`沿 ${sequence} 循环读，${first} 号缸后面是 ${second} 号缸。曲轴每秒转 ${n/60} 圈，两次点火之间只需半圈。`,`相隔 = 30 000 ÷ ${n} ${value(strokeMs)} ms`],
  [`360° · ${third} 号缸点火`,`${first} 号和 ${third} 号活塞同时到上止点。${first} 号缸刚排完气，${third} 号缸刚压缩完。活塞位置相同，所处的冲程却相差一整转。`,`距首次点火 = 60 000 ÷ ${n} ${value(2*strokeMs)} ms`],
  [`540° · ${fourth} 号缸接上`,`再过 180°，${first} 号缸又开始做功。它两次点火之间经过四个间隔，共 ${value(cycleMs).replace(/^= /,'')} ms。全机平均每秒有 ${total} 次做功开始。`,`${order.join(' → ')} → ${first}　全机频率 = ${n} ÷ 30 = ${total} Hz`]
 ]
},['按 1 → 3 → 4 → 2 循环点火，从 3 号缸点火开始，曲轴再转一整圈时哪个缸点火？',['2 号','4 号','1 号'],0,'一整圈包含两个相邻点火间隔。从 3 号开始，半圈轮到 4 号，再半圈轮到 2 号。'])

