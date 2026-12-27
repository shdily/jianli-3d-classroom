import {add,p,sources} from './courses.js'

sources.submarine=['OpenStax · 静止流体中压强与深度的关系 §14.1 式 14.4','https://openstax.org/books/university-physics-volume-1/pages/14-1-fluids-density-and-pressure']
sources.submarineStructure=['伍兹霍尔海洋研究所 · 载人潜水器结构与科学观测装备','https://ndsf.whoi.edu/alvin/']
sources.oceanDepth=['美国国家海洋和大气管理局 · 海水压强与水深','https://oceanservice.noaa.gov/facts/pressure.html']

// ρ = 1025 kg/m³, g = 9.8 m/s². The product is exactly 10045 Pa/m in
// this teaching model. Keep integer pascals until the final unit conversion.
export const abyssPressure=h=>{
 const delta=10045*h
 return {delta,inside:101325,outside:101325+delta}
}
export const mpa=pa=>pa/1000000
add('submarine','工程',13,'深海潜水器的耐压舱',[p('参考水深',3000,0,6000,'m',500),p('模型拆分',0,0,100,'%',10)],'submarine',
 '原创概念剖视，结构参考伍兹霍尔海洋研究所公开的载人潜水器资料。静止海水密度取 1025 kg/m³，重力加速度取 9.8 m/s²。舱内绝对压强与海面大气压均取 101325 Pa。只算一个参考深度处的静压差，忽略密度随深度的变化。拆分只为观察，不能推算真实艇体的强度或允许下潜深度。',(h,split)=>{
 const {inside,outside,delta}=abyssPressure(h)
 return [
  `在 ${h} m 的参考水深处，舱外海水压强减去舱内气压，得到的压差是多少？调整拆分比例，找到隔开海水和舱内空气的结构。`,
  ['先分清外罩和耐压舱','转动潜水器，辨认推进器、机械臂和中央球形耐压舱。拆分外罩可看到内部结构，载人舱的密封边界承担舱内外压差。',`当前拆分 ${split}% · 参考水深 h = ${h} m`],
  ['从海面向下累加','静水中某处上方的水柱有重量。密度和重力加速度视为常量时，每增加一米水深，静水压强增加 ρg 乘一米。','ρg = 1025 × 9.8 = 10045 Pa/m'],
  ['计算舱外绝对压强','海面已经有大气压。水柱增加的压强要加上海面大气压，才能得到舱外的绝对压强。',`p外 = 101325 + 10045 × ${h} = ${outside} Pa`],
  ['求同一位置的压差','在参考水深处，用舱外绝对压强减去舱内绝对压强。题设舱内压强恰好等于海面大气压，两项相消。',`Δp = ${outside} − ${inside} = ${delta} Pa = ${mpa(delta)} MPa`]
 ]
},['按本课假设，参考水深加倍，舱内压强保持为海面大气压。哪个量随之加倍？',['舱外绝对压强','舱内绝对压强','舱内外压差'],2,'压差为 ρgh，与水深成正比。舱外绝对压强还要加上海面大气压，舱内压强保持不变。'])

