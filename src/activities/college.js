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
 }
]
