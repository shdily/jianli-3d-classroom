import {add,p,sources,round} from './courses.js'
sources.spin=['OpenStax · University Physics I §6.3 向心力和向心加速度','https://openstax.org/books/university-physics-volume-1/pages/6-3-centripetal-force']
sources.rotation=['NASA NTRS · Long Term Human Presence in Space Requires Artificial Gravity and Radiation Shielding','https://ntrs.nasa.gov/citations/20230015107']
export const ringDynamics=(radius,rpm)=>{
 const omega=Math.PI*rpm/30
 return {omega,period:60/rpm,speed:radius*omega,acceleration:radius*omega**2}
}
add('station','工程',13,'环形空间站与人工重力',[p('舱环半径',100,60,140,'m',10),p('每分钟转数',2,1,4,'',.5)],'spin',
'虚构的轨道实验室。匀速转动，观察点随外环静止于舱内。站心取局部自由落体参考系，忽略潮汐、振动及人体尺寸。以脚下支持力的大小模拟重量。只计算外环，支架、太阳翼和对接船均为示意，动画按相同时间比例加快演示。不是载人航天设计参数。',(r,n)=>{
 const {speed,acceleration,period}=ringDynamics(r,n)
 const f=x=>Number.isInteger(x)?'= '+x:'≈ '+round(x)
 return [`半径 ${r} 米的外环每分钟转 ${n} 圈。人在舱内随它一起转，为什么脚下会有支撑感？`,
 ['找到旋转半径','外环地板位于远离转轴的一侧。站着的人随环转动，速度方向不断改变。量取从轴线到地板上标记点的垂直距离。',`r = ${r} m`],
 ['把转数换成角速度','每转一周扫过 2π 弧度。一分钟有 60 秒，每分钟的转数乘 2π 再除以 60，就是每秒转过的弧度数。',`T ${f(period)} s　ω = 2π × ${n} / 60 rad/s`],
 ['追踪舱内的人','切向速度与半径垂直，匀速转动时速率不变。沿半径指向转轴的加速度由舱壁对人的支持力提供。',`v = ωr ≈ ${round(speed)} m/s`],
 ['估算脚下的支撑感','单位质量所受支持力的大小等于向心加速度。保持半径不变，把每分钟转数加倍，这个量会变为四倍。',`a = ω²r ≈ ${round(acceleration)} m/s²`]]
},['站在转动的外环地板上，随舱环做匀速圆周运动。地板对人的支持力指向哪里？',['沿速度方向','远离转轴','指向转轴'],2,'在站心局部惯性系中，地板提供指向转轴的向心力。舱内的重量感来自接触力。'])

