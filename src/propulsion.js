import {add,p,sources} from './courses.js'
sources.fan=['NASA Glenn · Turbofan Thrust，双路质量流与涵道比','https://www.grc.nasa.gov/WWW/K-12/airplane/turbfan.html']
sources.spools=['NASA Glenn · Animated Turbofans，双转子与气流路径','https://www.grc.nasa.gov/WWW/K-12/airplane/Animation/turbtyp/etfs.html']
export function massBalance(core,ratio){
 const outer=core*ratio
 return {outer,total:core+outer}
}
add('turbofan','工程',13,'涡扇发动机的两股气流',[
 p('内涵流量',30,10,50,'kg/s',5),p('涵道比',5,2,10),p('剖开角度',180,0,240,'°',15)
],'fan','理想稳态双转子、分排气涡扇的概念剖视。只计入口空气，不计燃油、引气及泄漏。叶片级数、尺寸、转速和粒子速度仅供辨认结构，流线不代表流场仿真。涵道比是质量流量之比，不能直接用它计算推力比例。',(q,b,cut)=>{
 const {outer,total}=massBalance(q,b)
 return [`每秒有 ${q} 千克空气进入核心机，涵道比为 ${b}。同一秒还有多少空气绕过核心机？`,
 ['从风扇分流','气流先通过风扇。靠内的一股进入核心机，靠外的一股走外涵道。改变剖开角度可以看到分流的位置。',`内涵质量流量 = ${q} kg/s`],
 ['追踪核心机','内涵空气经压气机增压，再进入燃烧室。燃烧后的高温燃气通过涡轮做功，两根同心轴分别带动不同的转子。','高压涡轮 → 高压压气机　低压涡轮 → 风扇及低压压气机'],
 ['计算外涵流量',`外涵空气绕过核心机。涵道比是外涵与内涵空气质量流量之比。已知内涵流量，乘 ${b} 就是外涵流量。`,`外涵流量 = ${b} × ${q} = ${outer} kg/s`],
 ['检查质量守恒','把两股入口空气的质量流量相加。两路都能贡献推力，推力还取决于速度变化等因素。',`入口流量 = ${q} + ${outer} = ${total} kg/s`]]
},['内涵空气流量为 25 kg/s，涵道比为 8，入口总空气流量是多少？',['200 kg/s','225 kg/s','25 kg/s'],1,'外涵流量是 8 × 25 = 200 kg/s。再加上进入核心机的 25 kg/s，入口总量为 225 kg/s。'])

