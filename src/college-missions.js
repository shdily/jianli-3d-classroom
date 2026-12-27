import {calculations as calc} from './college.js'

// Compare unrounded quantities. Use a tolerance only for floating-point equality.
const near=(a,b)=>Math.abs(a-b)<1e-9
function disksClose(L,n){
 const {sum,exact}=calc.disks(L,n)
 return (sum-exact)/exact<.1
}

export const collegeMissions={
 ellipse:{
  prompt:'用一根长 12 的线画椭圆。调节两针位置，让短半轴的平方恰好为 20。',
  hint:'先把线长对半，得到长半轴。再把笔尖移到短轴顶点，试着用直角三角形反求半焦距。',
  test:([a,c])=>{
   const {d,b}=calc.ellipse(a,c)
   return d===12&&near(b*b,20)
  },
  why:'长半轴是 6。半焦距的平方是 36 − 20 = 16，所以半焦距为 4，两针相距 8。'
 },
 projectile:{
  prompt:'把球传到 35 至 36 m 远的接球区，且最高点须低于发射点上方 6 m。起落同高，忽略空气阻力。',
  hint:'先用射程找落点，再比较互余的两个仰角。哪一种传球的最高点更低？',
  test:([v,a])=>{
   const {range,peak}=calc.projectile(v,a)
   return range>=35&&range<=36&&peak<6
  },
  why:'初速度 20 m/s、仰角 30° 时，射程约 35.35 m，升高约 5.10 m。换成 60° 虽然落点相同，球却会飞得过高。'
 },
 derivative:{
  prompt:'在 y = x² 上找两个不同的点，让初始割线 PQ 水平，但 P 点的切线向右下方倾斜。',
  hint:'水平割线的两端等高。先把 P 放在纵轴左侧，再让增量 h 恰好把 Q 送到它的对称点。',
  test:([a,h])=>{
   const {secant,slope}=calc.derivative(a,h)
   return h>0&&near(secant,0)&&slope<0
  },
  why:'P 和 Q 的横坐标为 −0.25 和 0.25，两端等高，割线斜率为 0。切线只看 P 处的瞬时变化率，斜率为 −0.5。'
 },
 disks:{
  prompt:'做出精确体积为 9π/4 的旋转体，再找出滑块上使右端点上估计的相对误差小于 10% 的最少切片数。',
  hint:'先用 V = πL³/12 找 L。将第 3 步的上估计与第 4 步的精确体积比较，检查少两片时误差是否仍小于精确体积的十分之一。',
  test:([L,n])=>near(calc.disks(L,n).exact,9*Math.PI/4)&&disksClose(L,n)&&!disksClose(L,n-2),
  why:'L = 3。用 14 片时多算约 10.97%，16 片时多算约 9.57%。右端点和的相对误差是 3/(2n) + 1/(2n²)，随片数增加而减小。'
 },
 cross:{
  prompt:'用 a 和 b 围成面积为 2 的菱形，要求两向量的夹角是钝角。',
  hint:'菱形四边等长。先配出和 a 一样长的 b，再想一想，底长为 2 时需要多大的高？',
  test:([degrees,b])=>{
   const {a,area}=calc.cross(degrees,b)
   return a===b&&degrees>90&&degrees<180&&near(area,2)
  },
  why:'边长都是 2，高为 1，因此 sin θ = 1/2。30° 和 150° 都给出面积 2，钝角条件选出 150°。'
 },
 wave:{
  prompt:'按模型中的物理时间，让绳上的质点在 2 秒内振动 5 个周期，同时让波峰前进 20 m。',
  hint:'先求每秒的振动次数。一个周期内，波峰正好前进一个波长。',
  test:([lambda,f])=>{
   const {period,v}=calc.wave(lambda,f)
   return near(2/period,5)&&near(2*v,20)
  },
  why:'5 个周期共 2 秒，频率为 2.5 Hz。每个周期波峰前进 4 m，所以波长为 4 m，波速为 10 m/s。'
 },
 field:{
  prompt:'以 +3 nC 点电荷在 1 m 处的场强大小为基准。让场指向电荷，且大小降到基准的 1/9。',
  hint:'先用电荷符号决定方向。若保持电荷量的绝对值不变，距离要变成几倍才能让距离的平方变成 9 倍？',
  test:([q,r])=>{
   const {sign,magnitude}=calc.field(q,r)
   return sign<0&&near(9*magnitude,calc.field(3,1).magnitude)
  },
  why:'将点电荷调到 −3 nC，电场沿径向向内。观测距离从 1 m 变到 3 m，场强大小就降到基准的九分之一。'
 },
 orbit:{
  prompt:'为卫星选择一个圆轨道，使它每绕地球一圈用时 210 至 225 分钟。',
  hint:'在第 4 步读周期。周期过短就把轨道向外移。注意模型的一圈播放时长与真实轨道周期不同。',
  test:([r])=>{
   const minutes=calc.orbit(r).period/60
   return minutes>=210&&minutes<=225
  },
  why:'从地心量起的半径为 12 000 km 时，周期约 218.04 分钟。轨道越大，一圈越长，卫星的速率也越小。'
 },
 flow:{
  prompt:'保持本课的圆管层流条件，让平均流速变成原来的 8 倍，同时让体积流量变成原来的 32 倍。',
  hint:'体积流量等于平均流速乘截面积。先用两个目标倍数相除，求出截面积倍数，再反推半径和压差。',
  test:([k,m])=>{
   const {velocity,volumeRate}=calc.flow(k,m)
   return near(velocity,8)&&near(volumeRate,32)
  },
  why:'截面积要变为 32 ÷ 8 = 4 倍，所以半径加倍。再让压差加倍，平均流速变为 2 × 2² = 8 倍，流量变为 2 × 2⁴ = 32 倍。'
 },
 methane:{
  prompt:'把 H1 和 H2 之间的辅助线看作正四面体的一条棱。调节键对编号，选中另一条与它没有公共顶点的棱所对应的两条 C—H 键。',
  hint:'留意两颗金色氢原子的编号。把原来那条棱的两个端点排除，剩下的两颗氢是哪两颗？',
  test:([n])=>calc.methane(n).pair.every(i=>i!==0&&i!==1),
  why:'H3 和 H4 是这条对棱的端点。换了两条碳氢键，夹角仍约为 109.47°。转动模型只会改变投影，氢之间的辅助线不表示化学键。'
 },
 surface:{
  prompt:'让金色球的体积恰好等于 27 个青色参考球的体积之和。再比较它们每单位体积所对应的表面积。',
  hint:'参考球半径为 3 μm。体积比是半径比的三次方，先求出 27 的立方根。',
  test:([r])=>near(calc.surface(r).volume,27*calc.surface(3).volume),
  why:'半径调到 9 μm，体积变为 27 倍，表面积只变为 9 倍。因此金色球的相对表面积是参考球的三分之一。'
 }
}
