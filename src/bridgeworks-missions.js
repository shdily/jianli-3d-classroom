import {bridgeworksCalc as calc} from './bridgeworks.js'

const near=(a,b)=>Math.abs(a-b)<1e-8
export const bridgeworksMissions={
 binomial:{
  prompt:'让最终槽号的期望为 4.5，再点选概率最高的槽。',
  hint:'期望是六次选择中向右次数的平均值，先用 6p 求单次概率，再比较柱高。',
  test:([p,k])=>{const {mean,prob,dist}=calc.binomial(p,k);return near(mean,4.5)&&near(prob,Math.max(...dist))},
  why:'p = 0.75 时，6p = 4.5。概率最高的是 5 号槽。期望可以落在两个整数之间。'
 },
 normalcurve:{
  prompt:'让中心区间的长度为 6，区间概率约为 95.45%（四舍五入到百分数的小数点后两位）。',
  hint:'长度是半宽的两倍。正态分布中，向两侧各延伸两个标准差，约覆盖 95.45% 的概率。',
  test:([s,h])=>2*h===6&&Math.round(1e4*calc.normalcurve(s,h).prob)===9545,
  why:'h = 3 时，要让区间两端离均值各两个标准差，应取 σ = 1.5。'
 },
 dihedral:{
  prompt:'把折页调成一个钝二面角，使两页宽度之和为 6 cm，对应外缘点的距离是 3√3 cm。',
  hint:'从宽度之和求出每页宽度。把对应外缘点的距离除以两倍页宽，就能得到半角的正弦。',
  test:([r,t])=>t>90&&2*r===6&&near(calc.dihedral(r,t).span,3*Math.sqrt(3)),
  why:'页宽为 3 cm，半角的正弦为 √3/2。半角等于 60°，所以张角是 120°。'
 },
 lineplane:{
  prompt:'拖动飞行器，让视线长为 5 m，并让视线与地面夹角的正切为 3/4。',
  hint:'把高度与水平距离按 3 比 4 分配，再用勾股定理核对斜边长度。',
  test:([d,h])=>4*h===3*d&&near(calc.lineplane(d,h).length,5),
  why:'水平距离 4 m、高度 3 m，斜边为 5 m，满足两个条件。'
 },
 flux:{
  prompt:'先让正向磁通量的最大值为 16 mWb，再让当前有向磁通量为 −8 mWb。',
  hint:'用最大磁通量除以线圈面积，注意毫韦伯换算。再把当前读数除以最大值，求出法线夹角的余弦。',
  test:([B,t])=>{const c=calc.flux(B,t);return near(c.peak,16)&&near(c.flux,-8)},
  why:'0.016 Wb 除以 0.04 m² 得 B = 0.4 T。磁通量比值为 −1/2，夹角为 120°。'
 },
 emf:{
  prompt:'使棒在 0.2 秒内移动 1 m，同时使开路两端电压为 1 V。',
  hint:'位移除以时间先得到滑动速率。再用电压除以磁感应强度和速率的乘积。',
  test:([l,v])=>{const c=calc.emf(l,v);return near(c.distance,1)&&near(c.voltage,1)},
  why:'所需速率是 5 m/s，长度是 1 ÷ (0.5 × 5) = 0.4 m。'
 },
 transformer:{
  prompt:'一共用 18 匝绕线，让输出电压从 12 V 升至 24 V。',
  hint:'用输出电压除以输入电压得到匝数比，再按这个比例分配总匝数。',
  test:([a,b])=>a+b===18&&near(calc.transformer(a,b).voltage,24),
  why:'副线圈匝数是原线圈的两倍。分配为原线圈 6 匝、副线圈 12 匝。'
 },
 twoslit:{
  prompt:'选一种波长大于 500 nm 的光，让中央附近相邻亮纹间距约为 1.5 mm（按小角近似计算）。',
  hint:'小角近似下，波长用纳米、缝间距用毫米，屏距为 1 m 时，间距的毫米数为 λ/(1000d)。',
  test:([nm,d])=>nm>500&&near(calc.twoslit(nm,d).spacing,1.5),
  why:'在可调档位中，600 nm 配合 0.4 mm 缝间距满足要求。450 nm 虽也能配出这一间距，但不满足波长条件。'
 },
 doppler:{
  prompt:'让正前方听到 625 Hz，正后方同时听到 1250/3 Hz（约 416.67 Hz）。',
  hint:'先求前后频率之比。这个比等于 (340 + u)/(340 − u)，可以消去声源频率。',
  test:([f,u])=>{const c=calc.doppler(f,u);return near(c.high,625)&&near(c.low,1250/3)},
  why:'前后频率之比为 3/2，解出 u = 68 m/s。再代回任一方向的公式，声源频率为 500 Hz。'
 },
 gaswork:{
  prompt:'使气体从 1 L 膨胀至 3 L，过程中对外做 240 J 的功。',
  hint:'先求出体积增量。用目标功除以这个增量，可直接得到以千帕表示的压强。',
  test:([p,d])=>{const c=calc.gaswork(p,d);return c.end===3&&c.work===240},
  why:'体积增量为 2 L，因 1 kPa·L 等于 1 J，压强应为 120 kPa。'
 },
 polarizer:{
  prompt:'让光强透过率等于 25%，同时让输出光强为 4 W/m²。',
  hint:'先对透过率开平方得到振幅比，再用输出光强除以透过率求入射光强。',
  test:([i,t])=>{const c=calc.polarizer(i,t);return near(c.output,4)&&near(c.transmission,.25)},
  why:'振幅比为 1/2，对应夹角 60°。入射光强为 4 ÷ 0.25 = 16 W/m²。'
 },
 grating:{
  prompt:'选中第二级主极大，让它与法线的夹角为 30°。',
  hint:'sin 30° = 1/2。将它乘光栅周期，再除以级次。',
  test:([nm,m])=>m===2&&near(calc.grating(nm,m).angle,30),
  why:'光栅周期 2000 nm，波长应为 2000 × 0.5 ÷ 2 = 500 nm。'
 }
}

