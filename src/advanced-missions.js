import {advancedCalc as calc} from './advanced.js'
const near=(x,y)=>Math.abs(x-y)<1e-8
export const advancedMissions={
 cosine:{
  prompt:'让两艘船行驶相同的路程，并使终点距离的平方等于 48 km²。',
  hint:'先把两段航程都设成 4 km。再用余弦定理推算夹角的余弦值应该是正还是负。',
  test:([a,t])=>a===4&&near(calc.cosine(a,t).c**2,48),
  why:'两边都为 4 km，得到 48 = 32 − 32 cos θ。余弦值为 −1/2，所以夹角是 120°。'
 },
 incline:{
  prompt:'让滑块沿斜面的加速度为 4.9 m/s²，同时让重力沿斜面的分量为 14.7 N。',
  hint:'先用加速度除以重力加速度来求倾角的正弦值，再用沿斜面的合力除以加速度来求质量。',
  test:([t,m])=>{
   const {along,acc}=calc.incline(t,m)
   return near(acc,4.9)&&near(along,14.7)
  },
  why:'加速度正好是重力加速度的一半，所以斜面倾角为 30°。14.7 除以 4.9 得到质量 3 kg。'
 },
 capacitor:{
  prompt:'基准极板是边长 10 cm 的正方形，板距 2 mm。将边长加倍，并调节间距，让电容变为基准的两倍。',
  hint:'滑块表示面积。正方形边长加倍，面积先变成几倍？根据 C 与 A/d 成正比推算板距。',
  test:([A,d])=>A===400&&near(calc.capacitor(A,d).pf,2*calc.capacitor(100,2).pf),
  why:'新面积为 400 cm²，是原来的四倍。把板距增至 4 mm，面积与间距的比值刚好变为原来的两倍。'
 },
 determinant:{
  prompt:'调整第二列，使变换翻转定向，并把单位正方形的面积扩大为原来的 3 倍。',
  hint:'翻转定向需要负的行列式，面积是行列式的绝对值。把两个要求合起来，用 2d − b 反推。',
  test:([b,d])=>calc.determinant(b,d).det===-3,
  why:'第二列取 (1, −1) 时，行列式为 2 × (−1) − 1 = −3。图形翻转，面积变为 3。'
 },
 saddle:{
  prompt:'找到 x 为正、y 为负的交点，让交点高度为零，并满足 x² + y² = 2。',
  hint:'高度为零说明两个坐标的平方相等。再结合平方和与正负号求出坐标。',
  test:([x,y])=>x>0&&y<0&&calc.saddle(x,y).z===0&&x*x+y*y===2,
  why:'x² 和 y² 都是 1。根据指定的符号，只有 (1, −1, 0) 满足三个条件。'
 },
 torus:{
  prompt:'调出一个圆环体，要求中央圆孔半径为 2 cm，实体体积为 32π² cm³。',
  hint:'圆孔半径是 R − r。把 R 写成 r + 2，再检查哪个圆盘半径满足 Rr² = 16。',
  test:([R,r])=>{
   const {hole,volume}=calc.torus(R,r)
   return hole===2&&near(volume,32*Math.PI**2)
  },
  why:'选 R = 4 cm、r = 2 cm，中心孔半径等于 2 cm。截面积为 4π cm²，形心走过 8π cm，体积为 32π² cm³。'
 },
 spring:{
  prompt:'让振子的角频率为 2 rad/s，同时使 0.1 m 振幅下的最大回复力大小为 1.2 N。',
  hint:'先用最大力除以振幅求 k，再用角频率的平方等于 k/m 来求质量。',
  test:([m,k])=>near(calc.spring(m,k).omega,2)&&near(.1*k,1.2),
  why:'劲度系数为 12 N/m，质量为 3 kg，角频率就是根号下 12 除以 3，即 2 rad/s。'
 },
 crystal:{
  prompt:'调整连续晶胞的数量，使面心原子的分摊总量恰好比顶点原子的分摊总量多 4 个原子。',
  hint:'在一个常规立方晶胞中，分别计算六个面心与八个顶点分摊的份额。相减后再看需要几个晶胞。',
  test:([n])=>{
   const {face,corner}=calc.crystal(n)
   return face-corner===4
  },
  why:'每个晶胞的面心贡献 3 个，顶点贡献 1 个。选 2 个晶胞，两项贡献分别为 6 个和 2 个，相差 4 个。'
 }
}

