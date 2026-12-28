// Each pair reproduces a specific observation in the linked lesson. Values
// are in that lesson's parameter order, with one controlled change per pair.
export const activities=[
 {
  id:'u-watch-drift',course:'watch',title:'两级轮系的累计指示误差',
  question:'分针准确走完一圈，时针却多走了 10°，能把误差定位到哪一级？',
  step:3,a:[12,48],b:[12,36],
  observe:'从表盘正面记下短针的起点。保持分轮 12 齿，把跨轮由 48 齿换为 36 齿。分别回放最后一步，在长针完成一圈时数短针跨过的分钟小格。',
  explain:'每对外啮合齿轮在相同时间内通过相同齿数，因此转角大小与齿数成反比，旋向相反。跨轮与它的 12 齿小齿轴固连，二者角位移相同。小齿轴再带动 36 齿时轮，第二次反向使时针与分针同向。第二级始终把输入角度缩至三分之一，误差来自第一级。',
  expected:'A 组时针转过 360°×12/48×12/36＝30°，恰好 5 小格。B 组转过 40°，比标准多 10°。若保持这个比值，3 小时后短针会超前一个小时大格，长针仍可正常回到起始刻度。',
  limit:'比较的是时针显示误差。分针转速由模型给定，无法据此推断擒纵误差。两级齿轮分别选取模数以维持轴距。',
  source:['Horopedia · Motion Work，分轮、跨轮与时轮','https://horopedia.org/motion-work-2/']
 },
 {
  id:'u-drive-power',course:'edrive',title:'减速器输出轴的功率校核',
  question:'电机保持同一工作点，减速比从 2 变为 4，输出转矩加倍会多输出多少功率？',
  step:3,a:[3600,2],b:[3600,4],
  observe:'固定电机转速为每分钟 3,600 转。分别记下两组壳体转矩，用输入转速除以减速比得到输出转速。将两组结果换成弧度每秒后验算输出功率。',
  explain:'转矩 τ 推动输出轴转过小角度 Δθ 时，所做的功约为 τΔθ。两边除以时间可得 P＝τω。理想齿轮传动把角速度降为原来的 1/i，同时让转矩增至 i 倍。转速 n 以每分钟转数表示时，必须乘 2π/60 才能与牛·米相乘得到瓦。',
  expected:'A 组 240 N·m、1,800 r/min，P＝240×60π W。B 组 480 N·m、900 r/min，P＝480×30π W。两组均约 45.24 kW，功率差为 0。',
  limit:'输入转矩固定为 120 N·m，忽略摩擦与搅油损失。读数对应差速器壳体，不能直接当作单侧车轮的转矩。',
  source:['Vehicles 5(3) · Electric Motor and Transmission Integration for Light-Duty Electric Vehicles，式（1）至（2）','https://www.mdpi.com/2624-8921/5/3/65']
 },
 {
  id:'u-bypass-share',course:'turbofan',title:'涡扇进气的质量流量分配',
  question:'保持核心机每秒吸入 30 kg 空气，涵道比从 2 提到 5，入口空气中有多少绕过核心机？',
  step:3,a:[30,2,180],b:[30,5,180],
  observe:'固定半剖视图，从风扇后方沿内、外两条通路追踪空气。在两组入口流量算式中区分内涵项和外涵项，分别算出外涵流量占入口总量的比例。',
  explain:'涵道比 β 的分母是内涵质量流量。若记内涵流量为 m，外涵流量便是 βm。对风扇入口和两个分流出口做稳态质量平衡，入口总流量为 (1＋β)m。外涵占比需要改用入口流量作分母，因此为 β/(1＋β)，数值始终小于 1。',
  expected:'A 组外涵为 60 kg/s，入口为 90 kg/s，占比约 66.7%。B 组外涵为 150 kg/s，入口为 180 kg/s，占比约 83.3%。入口流量翻倍，外涵占比只增加约 16.7 个百分点。',
  limit:'只对分流前后的空气记账，忽略引气与泄漏。画面粒子密度不能作流量读数。计算推力还需要两路速度变化等信息。',
  source:['NASA Glenn · Turbofan Thrust，核心流与旁通流','https://www.grc.nasa.gov/WWW/K-12/airplane/turbfan.html']
 },
 {
  id:'u-ring-support',course:'station',title:'旋转舱的支持力与转速平方律',
  question:'半径 100 m 的外环从每分钟 1.5 转加到 3 转，脚下支持力能接近地面体重吗？',
  step:3,a:[100,1.5],b:[100,3],
  observe:'锁定舱环半径，把观察位置放在外环。记录两组向心加速度，各自除以 9.81 m/s² 得到相对地面重力加速度的倍数，再比较两组周期。',
  explain:'在随站心自由落体的局部参考系中，舱壁向内的支持力不断改变人的速度方向。匀速圆周运动满足 a＝v²/r。代入 v＝ωr、ω＝2πn/60，可得每单位质量的支持力为 (2πn/60)²r。转速加倍使线速度也加倍，向心加速度增至四倍。',
  expected:'A 组一周 40 s，a 约 2.47 m/s²，相当于 0.25 g。B 组一周 20 s，a 约 9.87 m/s²，约为 1.01 g。用未舍入值计算，两组支持力之比为 1∶4。',
  limit:'观察者相对于外环静止，忽略身体高度、运动产生的科里奥利效应与潮汐差异。动画加快了转动过程，周期应从参数计算。',
  source:['OpenStax · University Physics I §6.3，向心力','https://openstax.org/books/university-physics-volume-1/pages/6-3-centripetal-force']
 },
 {
  id:'u-intake-window',course:'valves',title:'配气相位对应的实际进气时间',
  question:'进气门开启的曲轴角度保持 180°，提高转速会怎样改变空气进入气缸的时间窗口？',
  step:0,a:[1200,2],b:[3000,2],
  observe:'只跟踪 2 号缸的一次进气。确认活塞从上止点运动到下止点时哪只气门打开。比较两组毫秒读数，计算进气时长与曲轴转速的乘积。',
  explain:'曲轴每分钟转 n 圈，一圈持续 60/n 秒。理想进气冲程只占半圈，持续 30/n 秒。四个冲程共用两圈，凸轮轴在同一循环内转一圈，因此每个进气凸轮每两圈曲轴触发一次。改变转速能压缩实际时长，同时保持进气在循环中的相位跨度。',
  expected:'A 组进气时长为 30,000/1,200＝25 ms，B 组为 30,000/3,000＝10 ms。B 组时长是 A 组的 40%，两组均占各自循环时长的四分之一。',
  limit:'模型规定进气门只在进气冲程内开启，未考虑提前、迟闭及重叠。若要求吸入的空气质量，还须知道压差、有效流通面积和流速。',
  source:['NASA Glenn · Engine Timing System，曲轴与凸轮轴传动比','https://www.grc.nasa.gov/www/K-12/BGP/timing.html']
 },
 {
  id:'u-power-events',course:'piston',title:'四冲程发动机的做功事件频率',
  question:'为什么一台直列四缸四冲程发动机的做功事件频率会是曲轴转频的两倍？',
  step:3,a:[900,1],b:[2700,1],
  observe:'选定 1 号缸，辨认一次做功后还要经过哪些冲程才能开始下次做功。分别读出全机做功次数，再除以同组每秒曲轴转数。',
  explain:'一个气缸要经过进气、压缩、做功、排气四个冲程才能回到原状态。每个冲程对应半圈曲轴转角，故单缸每两圈做功一次。四缸错开相位后，两圈内合计做功四次。把曲轴转速 n 除以 60 换算成转频，再乘以 4/2 即得全机做功事件频率。',
  expected:'A 组曲轴每秒转 15 圈，四缸合计每秒做功 30 次。B 组曲轴每秒转 45 圈，全机每秒做功 90 次。两组每圈平均都有两次做功开始，均匀错开时相邻起点间隔 180°。',
  limit:'假定各缸都正常工作且均匀点火。事件频率描述次数，求平均功率还要知道每个循环的净功。模型按冲程慢放。',
  source:['NASA Glenn · Internal Combustion Engine – Otto Cycle，循环与做功','https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/internal-combustion-engine-otto-cycle/']
 },
 {
  id:'u-hull-difference',course:'submarine',title:'耐压舱内外的静压差',
  question:'海面上舱外也有大气压，为什么模型给出的舱壁压差可以从零开始？',
  step:3,a:[0,40],b:[1000,40],
  observe:'两组均拆开 40%，找出球形耐压舱。在海面和水下 1,000 m 分别记录外压、内压及差值。把压差变化除以水深变化，反算海水的单位体积重量。',
  explain:'取一根等截面的静止水柱，底面向上的压力要平衡顶面向下的压力和水柱重力。除以截面积后可得外压 p外＝p₀＋ρgh。舱内绝对压强在模型中维持 p₀，所以同一处舱壁两侧的压差为 ρgh，大气压在相减时抵消。',
  expected:'A 组内外均为 101,325 Pa，压差为 0。B 组外压为 10,146,325 Pa，压差为 10.045 MPa。折算为每米增加 10,045 Pa，与 1,025×9.8 一致。',
  limit:'水深取一个参考点，忽略海水密度随深度变化。拆分比例只改变零件位置，压差读数不能用于推断材料强度或安全潜深。',
  source:['OpenStax · University Physics I §14.1，恒密度流体的压强随深度变化','https://openstax.org/books/university-physics-volume-1/pages/14-1-fluids-density-and-pressure']
 },
 {
  id:'u-spin-work',course:'spinmoment',title:'收拢配重时转动动能的来源',
  question:'转台不受绕轴外力矩，配重收拢后多出的转动动能从哪里来？',
  step:3,a:[1,2],b:[0.5,2],
  observe:'初始角速度均设为 2 rad/s。让 A 组的两块配重停在 1 m 处，让 B 组把它们收至 0.5 m。记录初末转动动能，并用末转动惯量反推角速度。',
  explain:'两个各 1 kg 的配重与转台合计转动惯量为 I＝1＋2r²，初值为 3 kg·m²。绕轴角动量 L＝Iω 保持为 6 kg·m²/s。把 ω＝L/I 代入转动动能可得 K＝L²/(2I)。收拢时径向力沿位移做功，可以把机构储能传给转动部分，同时保持绕轴角动量。',
  expected:'A 组末角速度仍为 2 rad/s，转动动能为 6 J。B 组末转动惯量降至 1.5 kg·m²，角速度升至 4 rad/s，转动动能升至 12 J，增加了 6 J。',
  limit:'只比较转动能量，忽略起停细节和损耗。要结算整个装置的能量，还要把配重径向运动及收拢机构的能量计入。',
  source:['OpenStax · University Physics I §11.3，角动量守恒与动能变化','https://openstax.org/books/university-physics-volume-1/pages/11-3-conservation-of-angular-momentum']
 },
 {
  id:'u-wheel-rate',course:'rolling',title:'纯滚动约束下的轮径和角速度',
  question:'两只轮子的轮心并排行进，大轮和小轮会同时转过相同角度吗？',
  step:1,a:[0.4,2],b:[0.8,2],
  observe:'两次都以 2 m/s 向右滚动。跟踪同一轮缘标记，比较 0.5 s 内转过的角度。再用读出的角速度乘半径，核对轮缘相对轮心的切向速率。',
  explain:'无滑动时，圆轮在路面上前进的距离等于轮缘滚过的弧长，即 s＝Rθ。对时间求导可得 v＝R|ω|。在相同轮心速率下，大轮每转过一弧度能滚过更长的路程，所以需要的角速度更小。在接地点，绕轮心的速度向左，恰好抵消向右的平移速度。',
  expected:'A 组角速度大小为 5 rad/s，半秒转过 2.5 rad。B 组为 2.5 rad/s，半秒转过 1.25 rad。两组轮心都前进 1 m，轮缘相对轮心的切向速率均为 2 m/s。',
  limit:'假定刚性圆轮在静止水平面纯滚动。接触点的瞬时对地速度为零，接触路面的材料点会随时间不断更换。',
  source:['OpenStax · University Physics I §11.1，滚动弧长与无滑动约束','https://openstax.org/books/university-physics-volume-1/pages/11-1-rolling-motion']
 },
 {
  id:'u-polarizer-projection',course:'polarizer',title:'互余检偏角与光强分配',
  question:'把检偏器从 30° 转到 60°，为什么两次透射光强相加恰好等于入射光强？',
  step:3,a:[16,30],b:[16,60],
  observe:'固定线偏振入射光强为 16 W/m²。沿传播方向观察透振轴，把两次透射强度分别除以 16，再把所得比例相加。用投影长度的一次方和平方分别检验。',
  explain:'理想检偏器只让电场在透振轴方向的分量通过，透射振幅为 E₀ cos θ。同一介质内的平均光强与电场振幅平方成正比，所以 I＝I₀ cos² θ。两次夹角互余，cos 60°＝sin 30°，两个强度比例之和便是 cos² 30°＋sin² 30°＝1。',
  expected:'A 组透过 75%，光强为 12 W/m²。B 组透过 25%，光强为 4 W/m²。两组强度之比为 3∶1，相加得到 16 W/m²。',
  limit:'这是对同一束入射光分别进行的两次测量。若让光连续经过两片偏振片，第二片接收的强度和偏振方向都已改变。',
  source:['OpenStax · University Physics III §1.7，马吕斯定律','https://openstax.org/books/university-physics-volume-3/pages/1-7-polarization']
 },
 {
  id:'u-beat-envelope',course:'beats',title:'由包络峰间距测定拍频',
  question:'两列声波的频率越接近，为什么振幅再次达到最大所需的时间越长？',
  step:3,a:[220,224],b:[223,224],
  observe:'固定第二列频率 224 Hz。观察两根相位指针从重合到再次重合的过程，同时在包络线上找相邻峰。记录两峰之间的时间，取倒数，与两列声波的频率差比较。',
  explain:'在同一位置，相位差随时间按 2π(f₂−f₁)t 增长。相位差增加 2π，两列波又同相叠加。等振幅正弦信号相加后，归一化振幅包络为 2|cos[π(f₂−f₁)t]|。绝对值使余弦的正峰和负峰都成为包络极大值，所以一拍所需时间为 1/|f₂−f₁|。',
  expected:'A 组相差 4 Hz，相邻峰相隔 0.25 s。B 组相差 1 Hz，峰间距为 1 s。若从 0 s 的峰开始计数，统计一秒时应排除恰在 1 s 的峰。',
  limit:'图中画的是振幅包络，纵轴不能直接作为瞬时声压或声强。两列波振幅相等、初相相同，频率差由输入参数给定。',
  source:['OpenStax · University Physics I §17.6，声波叠加与拍','https://openstax.org/books/university-physics-volume-1/pages/17-6-beats']
 },
 {
  id:'u-geostrophic-latitude',course:'geowind',title:'纬度变化与地转风平衡',
  question:'同样的南北气压梯度，在北纬 30° 和 60° 各需要多大的向东风速才能达到平衡？',
  step:3,a:[4,30],b:[4,60],
  observe:'保持南高北低，500 km 内气压相差 4 hPa。先找出指向低压一侧的气压梯度力，再核对偏向力和风速箭头。记录两地风速，计算风速乘纬度正弦的值。',
  explain:'每单位质量的水平气压梯度力大小为 a＝Δp/(ρΔy)。在北半球，向东运动的空气受到向南的地转偏向力，平衡向北的气压梯度力。平衡要求 fv＝a，其中 f＝2Ω sin φ。纬度增大使单位风速产生的偏向作用更强，因此所需的平衡风速下降。',
  expected:'两组气压差均为 400 Pa，a 约为 6.67×10⁻⁴ m/s²。A 组风速约 9.14 m/s，B 组约 5.28 m/s，都向东。分别乘 sin 30° 与 sin 60°，均约为 4.57 m/s。',
  limit:'取空气密度 1.2 kg/m³，忽略摩擦、流线曲率和加速度。此近似不适用于赤道附近。气象风向按来向命名，向东吹的风称为西风。',
  source:['宾夕法尼亚州立大学 · METEO 300 §10.8，地转平衡','https://courses.ems.psu.edu/meteo300/node/735']
 },
 {
  id:'u-transit-inversion',course:'transit',title:'从凌星光度降幅反推半径比',
  question:'两次凌星造成的最大光度降幅分别为 1% 和 4%，行星半径相差几倍？',
  step:2,a:[10,40],b:[20,40],
  observe:'固定轨迹偏移为恒星半径的 40%。在行星投影完全进入星盘时记录光度降幅。把百分数化成小数，先根据降幅反推半径比，再与两组输入交叉核对。',
  explain:'均匀星盘上，每块相同投影面积贡献的光通量相同。设恒星半径为 R，行星半径为 r，完全进入时挡住的面积为 πr²，整颗恒星的投影面积为 πR²。归一化光度降幅 δ＝(r/R)²，因此 r/R＝√δ。用两次降幅之比开平方，可消去共同的恒星半径。',
  expected:'A 组降幅 1%，反推 r/R＝√0.01＝0.10。B 组降幅 4%，反推 r/R＝√0.04＝0.20。恒星半径相同时，B 的行星半径是 A 的 2 倍，遮挡面积是 4 倍。',
  limit:'假设行星不发光且不透明、星盘亮度均匀。擦边凌星时只遮住行星圆面的一部分，直接开平方会低估半径比。',
  source:['NASA · Mathematics of Transit Tracks，行星大小与遮挡面积','https://www.nasa.gov/wp-content/uploads/2016/09/tt-apr-13-2011.pdf#page=3']
 },
 {
  id:'u-orbit-scaling',course:'orbit',title:'圆轨道周期的半径标度',
  question:'卫星距地心的距离加倍，绕行一周所需的时间为什么比原来的两倍还长？',
  step:3,a:[8000],b:[16000],
  observe:'两次都选地球圆轨道。记录轨道半径与周期，计算周期比及其平方，再与半径比的三次方比较。另用轨道周长除以周期，检查哪一组速度更快。',
  explain:'地球引力提供向心加速度，故 μ/r²＝v²/r，整理得 v＝√(μ/r)。半径增大，轨道周长按 r 增加，速率却按 1/√r 降低。代入 T＝2πr/v 得 T²＝4π²r³/μ。当中心天体相同，比较两轨道的周期比就可消去 μ。',
  expected:'A 组周期约 118.68 min，B 组约 335.69 min。周期比约 2.83，平方约为 8，等于 2³。两组速率约为 7.06 和 4.99 km/s。',
  limit:'半径从地心量起。模型忽略阻力、其他天体及地球非球形影响。动画每步均演示一圈，不能拿屏幕播放时长代替实际周期。',
  source:['OpenStax · University Physics I §13.4，卫星轨道速度与周期','https://openstax.org/books/university-physics-volume-1/pages/13-4-satellite-orbits-and-energy']
 },
 {
  id:'u-fcc-sharing',course:'crystal',title:'面心立方晶胞的边界分摊',
  question:'并排观察三个晶胞时，怎样避免在相邻边界把同一个原子重复计算？',
  step:3,a:[1],b:[3],
  observe:'先在单个晶胞中分别数顶点和面心位置，再看三个连续晶胞。找到两胞相邻的公共面，观察面心球被分到哪两侧。用分摊法分别累加两类位置的贡献。',
  explain:'把常规立方晶胞在三个方向周期延拓。一个顶点同时属于八个晶胞，每个晶胞计入八分之一。一个面心属于相邻两个晶胞，各计二分之一。这样公共面的两个半份恰好合为一个原子。每胞折合原子数是 8×1/8＋6×1/2，连续取多个晶胞时可以直接累加。',
  expected:'A 组顶点折合 1 个，面心折合 3 个，共 4 个。B 组顶点折合 3 个，面心折合 9 个，共 12 个。两组除以晶胞数后均为每胞 4 个。',
  limit:'取无限延展的单原子面心立方晶体内部。模型外框处的球仍与画面外晶胞共享，孤立纳米晶表面的原子计数需另设边界。',
  source:['OpenStax · Chemistry 2e §10.6，面心立方晶胞与原子计数','https://openstax.org/books/chemistry-2e/pages/10-6-lattice-structures-in-crystalline-solids']
 },
 {
  id:'u-bcc-spacing',course:'bcc',title:'体心立方晶格的最近邻距离',
  question:'已知立方晶胞的棱长，怎样找出最短的球心间距并反推出球半径？',
  step:2,a:[250],b:[400],
  observe:'沿一个顶点、体心与对角顶点连成的直线观察。记录两组最近邻距离 2r 和棱长 a，分别计算 2r/a。比较这个值与相邻顶点之间的距离比例。',
  explain:'体心到顶点沿三个坐标轴的位移大小都是 a/2。由空间勾股关系，球心距为 √3a/2，小于相邻顶点之间的 a。等径硬球在体对角线上依次相切，穿过体心的整条体对角线包含四个球半径，故 r＝√3a/4。',
  expected:'A 组棱长 250 pm，球半径约 108.25 pm，最近邻距离约 216.51 pm。B 组棱长 400 pm，半径约 173.21 pm，最近邻距离约 346.41 pm。两组 2r/a 均约为 0.866。',
  limit:'采用等径硬球和理想体心立方排列。两组是几何相似的晶格，不能从这里推断同一金属受压时的原子尺寸变化。',
  source:['OpenStax · Chemistry 2e §10.6，体心立方晶格与相切方向','https://openstax.org/books/chemistry-2e/pages/10-6-lattice-structures-in-crystalline-solids']
 },
 {
  id:'u-oriented-area',course:'determinant',title:'行列式的符号与面积定向',
  question:'把平行四边形的第二条边反向，面积和行列式分别会怎样变化？',
  step:2,a:[0,1],b:[0,-1],
  observe:'保持第一列 u＝(2,1)，将第二列 v 从 (0,1) 翻到 (0,−1)。从同一侧看由 u 到 v 的较小转角，记录两次行列式的符号，再用竖直边长和水平间距算面积。',
  explain:'以两列向量张成的平行四边形为例，行列式给出有向面积。二维行列式 det(u,v)＝uₓvᵧ−uᵧvₓ 对第二列是线性的，因此把这一列乘以 −1 会让行列式变号。图形的竖直底边仍长 1，平行底边间的垂直距离仍为 2，所以几何面积不变。',
  expected:'A 组从 u 到 v 逆时针，行列式为 2。B 组顺时针，行列式为 −2。几何面积取绝对值，两次均为 2 个平方单位。',
  limit:'按平面标准正向、固定列次序和同一观察方向比较。两列共线时行列式为零，图形退化，此时不能按正负区分定向。',
  source:['MIT · Calculus for Beginners §15.3，行列式性质','https://math.mit.edu/~djk/calculus_beginners/chapter15/section03.html']
 },
 {
  id:'u-charge-orientation',course:'cyclotron',title:'磁场中粒子轨道的旋向与周期',
  question:'只改变电荷符号，为什么粒子绕行方向改变，回到起点的时间却一样？',
  step:3,a:[1,2],b:[-1,2],
  observe:'让磁场沿正 z 轴，固定 B＝0.02 T，从正 z 轴看向原点。比较粒子在圆轨道最右端的速度方向，分别记录旋向和周期，用同一个圆周长检查速率。',
  explain:'磁力 q(v×B) 与速度垂直，不改变速率。为使最右端的磁力指向圆心，正电荷在该处向下运动，负电荷则向上运动。由 |q|vB＝mv²/r 得 r＝mv/(|q|B)。将半径代入 T＝2πr/v，得到 T＝2πm/(|q|B)，周期只含电荷量的绝对值。',
  expected:'A 组顺时针，B 组逆时针。两组 |q|/m 均为 10⁶ C/kg，轨道半径为 1 m，周期约 314.16 μs。圆周长除以周期可还原速率约 2×10⁴ m/s。',
  limit:'模型让两种电荷在同一个圆上运动，起点速度方向随符号调整。若固定相同的初速度矢量，圆心会落在轨迹起点的不同侧。这里忽略其他作用力。',
  source:['OpenStax · University Physics II §11.3，匀强磁场中的带电粒子','https://openstax.org/books/university-physics-volume-2/pages/11-3-motion-of-a-charged-particle-in-a-magnetic-field']
 },
 {
  id:'u-parallax-baseline',course:'parallax',title:'把半年位移当作周年视差的测距误差',
  question:'相隔半年的两次观测相差 100 毫角秒，直接用这个角度求距离会把星放得多远？换一颗星，误差比例会变吗？',
  step:1,a:[50],b:[125],
  observe:'沿两条视线找到它们在近星处的夹角，比较红色角标与整个夹角。分别记下方向差和 p 的毫角秒读数。把两种角度各换成角秒并取倒数，检查两种距离估计的比值。',
  explain:'两次观测相隔半条地球轨道，连接两站的直线长约 2 AU。目标位于轨道平面的法线上，从太阳到近星的连线平分两条视线的夹角。周年视差 p 对应的基线长 1 AU，所以方向差等于 2p。按小角近似，距离的秒差距数等于视差角秒数的倒数。分母误用 2p，所得距离便缩至应有值的一半。',
  expected:'A 组方向差 100 mas，p＝50 mas，距离约 20 pc，误用全角会得到 10 pc。B 组方向差 250 mas，p＝125 mas，距离约 8 pc，误算为 4 pc。两次都低估 50%。',
  limit:'模型采用圆轨道和对称观测位置，忽略恒星自行与背景星的视差。角度经过放大，应用标注读数计算，不能用屏幕上的夹角量距。',
  source:['欧洲航天局 · Charting the heavens with Gaia，半年位移和秒差距','https://blogs.esa.int/rocketscience/2013/06/19/charting-the-heavens-with-gaia/']
 },
 {
  id:'u-binary-mass-split',course:'binarystars',title:'由质心两侧的轨道分配双星质量',
  question:'每颗星到质心的距离都不变，为什么公转周期加倍后两颗星的质量都要重新估计？',
  step:3,a:[3,2],b:[3,4],
  observe:'固定星间距为 3 AU。辨认金色质心两侧的长短臂，记录各自对应的星体。比较两组总质量读数，再用两臂长度反比分配质量。验算两星各自的质量乘轨道半径是否相等。',
  explain:'以质心为原点，甲、乙分居两侧，满足 M甲r甲＝M乙r乙。两条轨道的半径分别为 1 AU 和 2 AU，因此甲占总质量的三分之二。用年、天文单位和太阳质量计量时，总质量的数值约为 (r甲＋r乙)³/T²。两臂的比例确定质量比，完整的星间距和周期一起确定质量总和。',
  expected:'A 组总质量约 6.75 个太阳质量，甲约 4.50，乙约 2.25。B 组用 27/16 分配，甲约 1.125，乙约 0.5625 个太阳质量。两星的质量都降至原来的四分之一，质心仍在同一分点。',
  limit:'比较两个孤立圆轨道系统，甲乙质量比固定为 2∶1。计算时保留未舍入的总质量，屏幕显示的 1.69 已经取近似值。实测投影间距还须校正观测角度。',
  source:['查尔斯顿学院 · Kepler’s Third Law for Binary Systems，第 37 页的质心关系和总质量','https://chartasg.people.charleston.edu/chartas/Teaching_files/astro130_ch17_r.pdf#page=37']
 },
 {
  id:'u-magnitude-blending',course:'magnitude',title:'未分辨双星的伴星光通量占比',
  question:'甲星为 2 等，若望远镜把甲乙两星拍成一个光点，乙星从 3 等变为 5 等时，它在合计光通量中占多少？',
  step:3,a:[2,3],b:[2,5],
  observe:'把甲的测光柱固定为 100%，两次读取乙柱的百分数。先把两柱高度相加，再用乙柱高度除以总高度。比较刚算出的百分比和乙柱标签上的百分比。',
  explain:'同一波段下，星等差与通量比满足 m乙−m甲＝−2.5 lg(F乙/F甲)。令 q＝F乙/F甲，模型中乙柱显示的就是 q 的百分数。若探测器把两星的光全部收进同一测光孔，合计通量为 F甲(1＋q)。此时乙星的贡献为 q/(1＋q)，分母里也包含乙星的光。',
  expected:'A 组乙柱约为甲柱的 39.81%，折合总通量的 39.81/139.81 ≈ 28.47%。B 组乙柱约为甲柱的 6.31%，折合总通量的 6.31/106.31 ≈ 5.94%。两次占比都低于乙柱上的百分数。',
  limit:'两星采用相同波段和星等零点，假定探测器响应线性且已扣除背景。模型分开绘制两根柱，合并测光的结果由读数推算。',
  source:['斯隆数字巡天 SDSS · Magnitudes，视星等差与通量比','https://voyages.sdss.org/preflight/light/magnitudes/']
 },
 {
  id:'u-kepler-angular-rate',course:'kepler',title:'椭圆轨道两个拱点的瞬时角速度比',
  question:'近点速率是远点的四倍时，从恒星看过去，行星方向的变化也只快四倍吗？',
  step:3,a:[0.2,8],b:[0.6,8],
  observe:'每周期均分成 8 段。比较近点与远点的速度箭头，读出速率之比。用固定半长轴 5 和离心率求两个拱点到焦点的距离，把各点速率除以相应距离后再作比。',
  explain:'在拱点处，速度垂直于行星与恒星的连线，故瞬时角速度大小为 ω＝v/r。引力对焦点的力矩为零，角动量守恒使 r近v近＝r远v远。近点既有更大的切向速率，转动半径也更短。两项合在一起，ω近/ω远＝(r远/r近)²，其中两段距离分别为 a(1−e) 和 a(1＋e)。',
  expected:'A 组近、远点距离为 4 和 6，速率比 1.5，角速度比 2.25。B 组距离为 2 和 8，速率比 4，角速度比达到 16。两组中角速度比都等于速率比的平方。',
  limit:'比较的是恰好通过两个拱点的瞬时值。着色轨道段持续 T/8，用整段扫过的角度除以时间得到的是平均角速度。',
  source:['OpenStax · University Physics I §13.5，角动量与扫面速率','https://openstax.org/books/university-physics-volume-1/pages/13-5-keplers-laws-of-planetary-motion']
 },
 {
  id:'u-eigen-residual',course:'eigen',title:'用残差向量检验特征值',
  question:'候选向量 λv 和 Av 始终同向，怎样从两个箭头的端点判断 λ 是否正确？',
  step:2,a:[1,2],b:[1,3],
  observe:'固定 v＝(1,1)，把候选倍数从 2 调到 3。先算一次 Av，再记录两组 λv 的坐标。在图上找两箭头末端之间的连线，计算从 λv 指向 Av 的位移，并检查连线何时消失。',
  explain:'矩阵的两行分别为 (2,1) 和 (1,2)，作用在 v 上得到 (3,3)。把两端点的坐标相减，残差向量为 Av−λv＝(3−λ,3−λ)。同向只能说明两向量的分量成比例。要验证指定的特征值，两个分量的残差都必须为零，此时 Av 和 λv 的端点才重合。',
  expected:'A 组 λv＝(2,2)，残差为 (1,1)，长度为 √2。B 组 λv＝(3,3)，残差长度降为 0。两次 v 都是特征向量，与它对应的特征值为 3。',
  limit:'用非零向量测试指定的特征对。某个候选倍数对当前向量检验失败，仍有可能对应其他方向。残差长度按坐标差计算。',
  source:['MIT · 18.06SC 第 21 讲，特征值与特征向量的定义','https://live.ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/1999c9f4accdbef05571a1014438f8dd_MIT18_06SCF11_Ses2.8sum.pdf#page=1']
 },
 {
  id:'u-trapezoid-error',course:'riemannpair',title:'左右矩形和取平均后的积分误差',
  question:'段数翻倍，左右矩形和之间的差距减半。取两者的平均值估计曲线下面积，误差也只减半吗？',
  step:1,a:[2,4],b:[2,8],
  observe:'固定区间 [0,2]。在左右两图中找出同一小段的两种矩形高度，想象用线段连接曲线在这段的两个端点。从算式抄下每组的上下和，取算术平均，再减去精确面积 8/3。图中标签只保留到小数点后三位。',
  explain:'同一小段上两个矩形的平均面积等于端点连线下的梯形面积。对曲线 y＝x²，设小段宽 h，从左端量起的距离为 t。连线高出曲线 t(h−t)，从 0 积到 h 得每段多算 h³/6。共有 n 段且 h＝2/n，总误差为 4/(3n²)，随段数的平方成反比。',
  expected:'A 组上下和为 3.75 和 1.75，平均值 2.75，高估 1/12。B 组上下和为 3.1875 和 2.1875，平均值 2.6875，高估 1/48。两和间距从 2 降到 1，平均值的误差降至原来的四分之一。',
  limit:'精确的误差系数来自这条抛物线和等宽分段。其他曲线的凹凸性可能改变误差方向，矩形和的平均值也未必总在积分值上方。',
  source:['OpenStax · Calculus II §3.6，复合梯形公式和数值积分误差','https://openstax.org/books/calculus-volume-2/pages/3-6-numerical-integration']
 },
 {
  id:'u-cosine-bracket',course:'taylorcos',title:'用相邻两次截断夹住余弦值',
  question:'在 2 弧度处加上四次项，近似值为什么会从余弦曲线下方跳到上方？',
  step:2,a:[2,2],b:[2,4],
  observe:'固定横坐标为 2 rad，比较橙线和蓝线在这一点的高低。从算式中读取多项式值和余弦值，用前者减去后者，保留正负号。再把两次算式中的绝对误差相加，与新增的四次项比较。',
  explain:'余弦在零点的展开为 1−x²/2!＋x⁴/4!−x⁶/6!＋…。在 x＝2 处，从二次项开始，各项绝对值依次减小且趋于零。二次多项式省去的第一项为正，四次多项式省去的第一项为负。由交错级数的余项性质，真值落在这两次截断值之间，所以两个绝对误差之和正好等于四次项。',
  expected:'A 组 P₂(2)＝−1，比 cos 2 低约 0.583853。B 组 P₄(2)＝−1/3，比 cos 2 高约 0.082814。相加约为 0.666667，与 2⁴/4!＝2/3 吻合。',
  limit:'按弧度计算，在给定点核对交错项是否递减。仅凭先后两个多项式的差，无法对任意函数断定真值一定在它们之间。',
  source:['OpenStax · Calculus II §6.3，余弦的麦克劳林展开及余项','https://openstax.org/books/calculus-volume-2/pages/6-3-taylor-and-maclaurin-series']
 },
 {
  id:'u-roof-extension',course:'doubleint',title:'用体积差测量斜屋顶扩建段的平均高度',
  question:'沿屋顶升高的方向把底面长度翻倍，新增空间和原有空间的占地一样大，容积也相等吗？',
  step:3,a:[2,2],b:[4,2],
  observe:'保持底面宽 2 m，找到屋顶与底面相接的最低角。从这个角沿 x 方向比较两组底面范围。把 B 组的体积和底面积分别减去 A 组对应读数，用两个差的商求扩建段的平均高度。',
  explain:'屋顶高度为 z＝x＋y。整个矩形上的体积等于高度对底面积的积分，积分可以按相邻区域相加。新增部分覆盖 2≤x≤4、0≤y≤2。将它与原有矩形逐点配对，每一点的 x 都增加 2 m，y 保持不变，所以新增部分各点高度和平均高度均比原来多 2 m。',
  expected:'A 组底面积 4 m²，体积 8 m³。B 组底面积 8 m²，体积 24 m³。扩建段的平均高度为 (24−8)/(8−4)＝4 m，等于该段中心 (3,1) 处的高度。扩建段容积为原有部分的两倍。',
  limit:'两组共用同一原点和斜平面方程。模型按视野单独缩放高度，体积应由算式读取。弯曲屋顶的平均高度一般不能用中心点高度代替。',
  source:['OpenStax · Calculus III §5.1，矩形区域的二重积分与平均值','https://openstax.org/books/calculus-volume-3/pages/5-1-double-integrals-over-rectangular-regions']
 },
 {
  id:'u-helix-slope',course:'helix',title:'螺旋步道的切线倾角与水平投影',
  question:'步道每圈都爬升 4 m，为什么用高差除以沿路走过的距离，得到的数值小于坡度？',
  step:3,a:[3,4],b:[5,4],
  observe:'沿着步道中心线看一圈，找出它在底面上的圆形投影。记下两组弧长 s，分别用高差除以 s 和水平行程 2πR。对两个比值分别取反正弦和反正切，检查是否得到同一倾角。',
  explain:'用转角 θ 描述步道。每转过一小段 dθ，水平投影弧长为 R dθ，高度增加 H dθ/(2π)。两者的比为常量，故切线与水平面的夹角 α 处处相同。把圆柱侧面展开，水平行程和高差是两条直角边，步道弧长是斜边。因此坡度 tan α＝H/(2πR)，高差与弧长之比则是 sin α。',
  expected:'A 组弧长约 19.27 m，坡度约 21.22%，倾角约 11.98°。B 组弧长约 31.67 m，坡度约 12.73%，倾角约 7.26°。两组用高差除以弧长分别约为 0.208 和 0.126，均小于对应坡度。',
  limit:'只计算匀速升高的圆柱螺线中心线。水平行程取投影圆周长，一圈起终点之间的水平直线距离为零，不能作坡度分母。',
  source:['OpenStax · Calculus III §3.3，螺线参数方程与弧长','https://openstax.org/books/calculus-volume-3/pages/3-3-arc-length-and-curvature']
 },
 {
  id:'u-loop-increment',course:'growth',title:'三重循环每层多执行一次的新增工作量',
  question:'把三重循环每层的上限从 4 加到 5，为什么会多出 61 次操作，而沿三个方向各补一层 4×4 的方块只能数出 48 次？',
  step:2,a:[4],b:[5],
  observe:'记录两组右侧立方体的操作总数。在 B 组里选一个角作为起点，沿三个方向各保留前 4 个位置。把剩下的方块按恰有一个、两个或三个下标等于 5 分类，借助 A 组的方阵和单行核对各类数量。',
  explain:'每个方块对应一个下标三元组。每层上限从 n 增至 n＋1 后，恰有一个下标取新值时，可任选一个方向，其余两项各有 n 种取法，共 3n² 个。恰有两个下标取新值时，剩余的一项有 3 种位置和 n 种取值。三个下标都取新值时只剩一个角。新增操作共 3n²＋3n＋1 次，增长阶为 Θ(n²)。',
  expected:'A 组三层共 64 次，B 组共 125 次，差为 61 次。其中三个 4×4 方阵贡献 48 次，三条新增棱上各有 4 次，最后一个角贡献 1 次。合计与总数之差一致。',
  limit:'每层循环范围相互独立，最内层每次执行同一项基本操作。立方体会随视野缩放。新增操作数的增长阶来自一般公式，两组计数只用于核对。',
  source:['NIST · Dictionary of Algorithms and Data Structures，渐近紧确界 Θ','https://xlinux.nist.gov/dads/HTML/theta.html']
 },
 {
  id:'u-ethane-permutation',course:'ethane',title:'乙烷重叠式的三重旋转对称性',
  question:'选定的两根碳氢键相差 120° 后，为什么整幅纽曼投影仍然显示重叠式？',
  step:3,a:[0],b:[120],
  observe:'沿碳碳键看右侧投影，先找到带金环的青色前键和橙色后键。在两组中分别记下带环后键对准哪一根前键，再忽略金环，数三根橙色键中有几根与青色键投影同向。',
  explain:'同一个碳上的三根碳氢键绕键轴等间隔排列。以前方带环键为起点，三条投影方向依次是 0°、120° 和 240°。后方整组转过 120°，方向变为 120°、240° 和 360°，最后一条又回到 0°。三个氢交换了投影位置，未标号的方向集合保持不变，因此重叠关系每转三分之一圈就重复。',
  expected:'A 组两个金环位于同一射线上。B 组后方金环转到相邻前键的方向，两环相隔 120°。两组都有 3 对键投影同向，均为重叠式。转满一圈会经过 3 个等价重叠位置，终点与起点只计一次。',
  limit:'金环只用来追踪指定的键，三个氢在化学上等价。重叠描述轴向投影，前后氢仍在不同空间位置。该模型没有给出势能随转角变化的定量读数。',
  source:['OpenStax · Organic Chemistry §3.6，乙烷的纽曼投影与重叠式','https://openstax.org/books/organic-chemistry/pages/3-6-conformations-of-ethane']
 },
 {
  id:'u-grating-sine-scale',course:'grating',title:'光栅主极大的角度刻度与正弦刻度',
  question:'在同一侧读到一级衍射角后，直接把角度乘以三，能准确找到三级主极大吗？',
  step:3,a:[500,1],b:[500,3],
  observe:'保持入射波长为 500 nm，以零级光线为基准，在同一侧依次找到一级和三级的橙色标记。记录两个偏离角，先比较角度的比值，再用角度制求正弦并比较其比值。',
  explain:'相邻狭缝间距 d＝2,000 nm，沿偏离法线 θ 的方向，两束光的路程差为 d sin θ。各缝同相叠加要求这段差值等于 m 个波长。固定波长和缝距后，级次每增加一，sin θ 固定增加 0.25。取反正弦还原角度时，同样的正弦增量在大角度处对应更大的角度增量。',
  expected:'A 组 sin θ₁＝0.25，θ₁ 约为 14.48°。B 组 sin θ₃＝0.75，θ₃ 约为 48.59°。正弦之比为 3，角度之比约为 3.36。用一级角度的三倍预报会低估约 5.16°。',
  limit:'单色平面波垂直入射，两侧介质相同。预报误差使用未舍入角度计算。标记给出理想主极大方向，亮度还受单缝衍射包络等因素影响。',
  source:['OpenStax · University Physics III §4.4，衍射光栅的主极大条件','https://openstax.org/books/university-physics-volume-3/pages/4-4-diffraction-gratings']
 },
 {
  id:'u-pipe-resistance',course:'flow',title:'由压差和流量反求圆管流阻',
  question:'两根圆管等长，粗管半径是细管的两倍。要让它们维持相同体积流量，粗管需要多大的压差？',
  step:3,a:[1,1],b:[2,1],
  observe:'先把两次压差表都保持在基准值。比较管口半径，记录两次流量比。用压差倍数除以流量倍数，分别求两根管的相对流阻，再推算相同流量下需要的压差比。',
  explain:'流阻定义为压差与体积流量之比。圆管内充分发展的稳态层流满足泊肃叶定律，流阻为 8ηL/(πr⁴)，其中 η 是动力黏度，L 是管长。在压差相同时，半径加倍使截面积和平均流速各增至四倍，体积流量增至十六倍。流阻由管道和流体性质决定，等流量时所需的压差因此也按流阻的比例变化。',
  expected:'A 组流量比为 1，相对流阻为 1。B 组流量比为 16，相对流阻为 1/16。若目标流量取 A 组的基准流量，粗管所需压差只有细管的 6.25%。',
  limit:'两组是同压差测试，6.25% 是由流阻推得的等流量结果，低于压差滑块下限。两管均须保持层流，流体黏度相同，动画粒子速度已经归一化。',
  source:['OpenStax · University Physics I §14.7，泊肃叶流阻公式（14.18）','https://openstax.org/books/university-physics-volume-1/pages/14-7-viscosity-and-turbulence']
 },
 {
  id:'u-isothermal-work',course:'boyle',title:'等温膨胀功与压强体积曲线下的面积',
  question:'气体从 2 L 等温膨胀到 4 L，用起点和终点的平均压强乘以体积变化，算出的功会偏大还是偏小？',
  step:2,a:[2],b:[4],
  observe:'在右侧图中找到两组红色状态点各自的位置，读出体积和绝对压强。分别计算两端的 pV。想象用直线连接这两点，看它在等温线的哪一侧，再比较直线和曲线下的面积。',
  explain:'若气体沿等温线准静态膨胀，对外做功为压强对体积的积分。两端均满足 pV＝300 kPa·L，理想气体沿这条路径有 p＝300/V。因 1 kPa·L＝1 J，积分可写成 W＝300 ln(V终/V初) J。取两端压强的平均值相当于用梯形面积估算。由于 p 对 V 的二阶导数为正，两端点之间的弦线位于等温线上方。',
  expected:'A 组为 2 L、150 kPa，B 组为 4 L、75 kPa。梯形估计为 (150＋75)×2/2＝225 J。沿等温线积分得到 300 ln 2 ≈ 207.94 J，梯形估计高出约 17.06 J。',
  limit:'模型展示平衡态。计算另假设两态由准静态等温路径连接，并取气体对外做功为正。若只知道起终状态，没有给定过程，就无法唯一确定功。',
  source:['OpenStax · University Physics II §4.5，卡诺循环中的理想气体等温膨胀功','https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle']
 },
 {
  id:'u-spring-peak-energy',course:'spring',title:'弹簧振子过平衡点时的速率和动能',
  question:'换成四倍质量的滑块，从相同位移静止释放，过平衡点时的最大动能会变小吗？',
  step:1,a:[1,16],b:[4,16],
  observe:'让同一根劲度系数为 16 N/m 的弹簧伸长 0.1 m 后释放。找出滑块第一次经过平衡位置、回复力箭头换向的时刻。读出两组角频率，用振幅乘角频率求最大速率，再分别算动能。',
  explain:'从最大位移出发，简谐振子的位移为 x＝A cos(ωt)，速度为 −Aω sin(ωt)。经过平衡点时速度大小达到 Aω。由于 ω²＝k/m，最大动能 m(Aω)²/2 恰好等于 kA²/2。这也是释放时弹簧储存的全部弹性势能。质量增加使最大速率降低，能量仍由同一弹簧和同一初始伸长量决定。',
  expected:'A 组角频率为 4 rad/s，最大速率为 0.4 m/s。B 组角频率为 2 rad/s，最大速率为 0.2 m/s。两次最大动能均为 0.08 J，与初始弹性势能相等。',
  limit:'弹簧质量和摩擦忽略不计，弹性势能以平衡位置为零点。每组动画都按自身周期播放，实际速率应由角频率和振幅计算。',
  source:['OpenStax · University Physics I §15.2，简谐运动的动能与势能','https://openstax.org/books/university-physics-volume-1/pages/15-2-energy-in-simple-harmonic-motion']
 }
]
