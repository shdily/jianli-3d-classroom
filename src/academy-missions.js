import {academyCalc as calc} from './academy.js'
const near=(a,b)=>Math.abs(a-b)<1e-8
export const academyMissions={
 spherecut:{
  prompt:'让平面截出的圆面积恰好为 16π cm²。调整球半径和球心距面，找到可行组合。',
  hint:'先从面积求出截面半径，再让球半径的平方减去球心距面的平方等于 16。',
  test:([R,d])=>near(calc.spherecut(R,d).area,16*Math.PI),
  why:'R = 5 cm、d = 3 cm 时，截面半径为 4 cm，截面面积为 16π cm²。'
 },
 dotproduct:{
  prompt:'拖动青色向量，使它的模为 4，并且与橙色向量的数量积等于 −6。',
  hint:'先除以橙色向量的模 3，得到目标投影数。投影数为负需要钝角。',
  test:([b,t])=>b===4&&near(calc.dotproduct(b,t).dot,-6),
  why:'投影数是 −2，夹角余弦为 −2/4 = −1/2，夹角为 120°。'
 },
 argand:{
  prompt:'让 1 + i 经一次复数乘法后到达 −2 + 2i。调整乘数的模和旋转角。',
  hint:'先比较到原点的距离，再看目标方向相对于原方向逆时针转了多少度。',
  test:([k,t])=>{const {x,y}=calc.argand(k,t);return near(x,-2)&&near(y,2)},
  why:'模扩大为两倍，辐角从 45° 增至 135°。乘数为 2i。'
 },
 centripetal:{
  prompt:'小车沿圆周在 2 秒内行驶 12 m，同时向心加速度为 9 m/s²。调出这个运动状态。',
  hint:'先用路程除以时间求速率，再把速率的平方除以向心加速度。',
  test:([r,v])=>2*v===12&&near(calc.centripetal(r,v).acc,9),
  why:'速率为 6 m/s，所需半径为 36 ÷ 9 = 4 m。'
 },
 coaster:{
  prompt:'把检查点设在谷底上方 2 m，再调整出发点，让车到达检查点时每千克质量具有 49 J 动能。',
  hint:'单位质量的动能等于 g 乘高度差。算出高度差后，别忘了加上检查点高度。',
  test:([H,h])=>h===2&&near(calc.coaster(H,h).energy,49),
  why:'高度差为 49 ÷ 9.8 = 5 m。检查点高 2 m，所以出发高度为 7 m。'
 },
 standing:{
  prompt:'让弦上共有 4 个波节（包括两端），频率为 60 Hz。',
  hint:'先看四个波节之间有几个半波长。再用波速除以目标频率，得到波长。',
  test:([L,n])=>{const {frequency,nodes}=calc.standing(L,n);return nodes===4&&near(frequency,60)},
  why:'4 个波节对应第 3 次谐波，波长为 1 m。弦长等于三个半波长之和，即 1.5 m。'
 },
 helix:{
  prompt:'调出一条步道，一圈升高 4 m，中心线长度的平方为 (64π² + 16) m²。',
  hint:'把一圈中心线看作展开图的斜边，先减去高差的平方，求出水平行程。',
  test:([R,H])=>H===4&&near(calc.helix(R,H).length**2,64*Math.PI**2+16),
  why:'水平行程为 8π m，因此中心线的水平投影半径为 4 m。'
 },
 tangentplane:{
  prompt:'让切点高度为 1，沿正 x 方向上升，沿正 y 方向下降，两个方向的斜率绝对值相等。',
  hint:'两个斜率分别是 a、b。符号相反而大小相同，再用高度条件约束平方和。',
  test:([a,b])=>a>0&&a===-b&&near(calc.tangentplane(a,b).z,1),
  why:'由 a² + b² = 2 和 a = −b 得到 a = 1、b = −1，切平面是 z = x − y − 1。'
 },
 doubleint:{
  prompt:'让屋顶底面积为 6 m²、体积为 15 m³，并使 x 方向长于 y 方向。',
  hint:'用体积除以底面积求出平均高度。这里平均高度等于长与宽的和除以二。',
  test:([a,b])=>a>b&&a*b===6&&near(calc.doubleint(a,b).volume,15),
  why:'长与宽的乘积为 6，和为 5，且长大于宽，故长 3 m、宽 2 m。'
 },
 eigen:{
  prompt:'找出一个向量，让矩阵作用后方向不变、长度变成三倍。调节候选倍数，让两个结果重合。',
  hint:'第一分量满足 2 + b = λ，算出 b 后还要检验第二分量。',
  test:([b,l])=>l===3&&calc.eigen(b,l).matches,
  why:'v = (1,1) 时，Av = (3,3)，正好等于 3v，所以这个方向对应特征值 3。'
 },
 cyclotron:{
  prompt:'从 +z 看向原点，让粒子沿逆时针方向运动，半径为 0.5 m。',
  hint:'检查粒子位于正 x 端时的速度方向，选对电荷符号。再增大磁感应强度来减小半径。',
  test:([s,b])=>s===-1&&near(calc.cyclotron(s,b).r,.5),
  why:'负电粒子从正 x 端沿正 y 方向出发，磁力指向圆心。B = 0.04 T 时，半径为 0.5 m。'
 },
 inertia:{
  prompt:'两个配重合计 6 kg，要求它们对中间转轴的总转动惯量为 13.5 kg·m²。找到轴距。',
  hint:'单个配重的质量是总质量的一半。用总转动惯量除以总质量就得到轴距的平方。',
  test:([r,m])=>2*m===6&&near(calc.inertia(r,m).I,13.5),
  why:'每个质点为 3 kg，轴距平方为 13.5 ÷ 6 = 2.25 m²，所以轴距为 1.5 m。'
 }
}
