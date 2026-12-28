// Each pair changes one physical quantity. Use the lesson's displayed units.
const physics=(volume,page,name)=>[
 'OpenStax · University Physics '+volume+' · '+name,
 'https://openstax.org/books/university-physics-volume-'+volume+'/pages/'+page
]

export const activities=[
 {
  id:'h-complementary-launches',course:'projectile',title:'互余仰角的射程与腾空时间',
  question:'两次长传的初速相同，一次低平、一次高吊，能落在同一个位置吗？',
  step:2,a:[20,30],b:[20,60],
  observe:'保持初速 20 m/s，分别用 30° 和 60° 抛出。每次先读轨迹顶端的滞空时间，再读落点的水平射程。先算出两次水平速度之比，再看它与两次滞空时间之比有什么关系。',
  explain:'把初速度分成水平和竖直两个分量。水平速度 v cos θ 决定每秒前进多少，竖直速度 v sin θ 决定多久落回出发高度。上升用时 v sin θ/g，下降同样久。相乘得射程 R = 2v² sin θ cos θ/g。换成互余角，两项正弦和余弦交换位置，乘积保持不变。最高点由竖直分速度的平方决定，仍会改变。',
  expected:'A 的水平速度为 10√3 m/s，滞空约 2.04 s。B 的水平速度为 10 m/s，滞空约 3.53 s。从 A 到 B，水平速度变为原来的 1/√3，滞空时间变为原来的 √3 倍，两次水平射程都约为 35.35 m。',
  limit:'起点和落点等高，忽略空气阻力与自旋，g 取 9.8 m/s²。模型用未舍入的速度和时间计算射程。用面板上的近似值相乘会有小偏差，动画的播放时长也不能代替飞行时间。',
  source:physics(1,'4-3-projectile-motion','4.3 Projectile Motion')
 },
 {
  id:'h-incline-inertia',course:'incline',title:'光滑斜面上质量与加速度的关系',
  question:'同一斜面上的物体质量变为原来的四倍，沿坡下滑的加速度会怎样变化？',
  step:1,a:[30,1],b:[30,4],
  observe:'把倾角固定为 30°，分别记下 1 kg 和 4 kg 滑块的重力及沿坡分量。哪一个读数是沿坡合力？把它除以各自的质量，比较两次算出的加速度。',
  explain:'沿着坡面和垂直于坡面选轴。支持力平衡垂直坡面的重力分量，留下沿坡向下的 mg sin θ。牛顿第二定律给出 ma = mg sin θ。质量增大时，推动滑块的沿坡合力和衡量惯性的质量按相同比例增加，除以 m 后只剩 g sin θ。重力的两个分量已经代表原来的重力，画受力图时不要再多加一次重力。',
  expected:'A 的重力为 9.8 N，沿坡合力为 4.9 N，算得 4.9 N ÷ 1 kg = 4.9 m/s²。B 的重力为 39.2 N，沿坡合力为 19.6 N，算得 19.6 N ÷ 4 kg = 4.9 m/s²。合力和质量都增至四倍，加速度相同。',
  limit:'斜面固定、光滑，滑块不滚动。箭头以各自的重力为基准缩放，不能用两幅图中箭头的像素长度判断力的倍数。',
  source:physics(1,'6-1-solving-problems-with-newtons-laws','6.1 Solving Problems with Newton’s Laws')
 },
 {
  id:'h-mirror-load',course:'bridge',title:'简支梁的支反力与力矩平衡',
  question:'同一辆小车移到桥中心另一侧的对称位置，两端支座的读数怎样交换？',
  step:2,a:[3,24],b:[9,24],
  observe:'让 24 kN 的载荷先后停在距左支点 3 m、9 m 处，画出两个向上的支反力。记录左右读数，先检查总和，再检查右支力乘桥长的结果。',
  explain:'静止的桥既不能整体向下加速，也不能绕左支点转动。第一个条件要求两端支反力相加等于载荷。第二个条件要求顺、逆时针力矩相等。以左支点为转轴，左支力的力臂为零，右支力的力臂恒为 12 m。小车越向右，向下的力矩越大，右支力就必须增大。剩余部分由左支点承担。',
  expected:'A 的右支力为 24×3÷12 = 6 kN，左支力为 18 kN。B 的右支力为 24×9÷12 = 18 kN，左支力为 6 kN。两组的合力都为零。',
  limit:'桥为水平简支梁，忽略桥重，把静止小车看成一个集中载荷。行驶中的冲击、桥梁变形和分布载荷均未计入。',
  source:physics(1,'12-2-examples-of-static-equilibrium','12.2 Examples of Static Equilibrium')
 },
 {
  id:'h-hydraulic-travel',course:'hydraulics',title:'液压装置的力、行程与功',
  question:'小活塞推进相同距离，换用更大的输出活塞能同时增加输出力和上升高度吗？',
  step:3,a:[2,20],b:[4,20],
  observe:'保持输入力 20 N，小活塞均推进 12 cm。依次把面积比设为 2 和 4，记录输出力和大活塞的行程，把厘米换成米，分别计算两端的功。',
  explain:'小活塞把输入力分布在自己的面积上，形成压强增量。这个增量通过密闭液体传递到大活塞，因而输出力按面积比放大。再看被挤走的液体。小活塞扫过的体积等于大活塞腾出的体积，即 S₁x₁ = S₂x₂。大活塞的面积越大，移动的距离就越短。把力和位移相乘，面积比恰好约去。',
  expected:'A 输出 40 N、上升 6 cm，B 输出 80 N、上升 3 cm。40×0.06 和 80×0.03 均为 2.4 J，与输入的 20×0.12 J 相等。',
  limit:'比较相同输入行程下可提供的推力和行程。假设不可压缩、无损耗、缓慢平衡运动，负载随可用推力匹配，不求固定负载的加速度。',
  source:physics(1,'14-3-pascals-principle-and-hydraulics','14.3 Pascal’s Principle and Hydraulics')
 },
 {
  id:'h-curved-motion',course:'centripetal',title:'匀速圆周运动的向心加速度',
  question:'沿同一条圆轨道行驶，速率翻倍，转弯所需的加速度也只翻倍吗？',
  step:2,a:[3,3],b:[3,6],
  observe:'固定半径 3 m，先观察速度箭头和向心加速度箭头的夹角，再把速率从 3 m/s 改成 6 m/s。计算两组加速度的比值和各自的 a/v²。',
  explain:'车走过很短的圆弧，速度大小虽然不变，方向却转过一个小角 Δθ。把首尾两个速度向量平移到同一起点，向量差的大小近似为 vΔθ。相同时间内转过的角度又约为 vΔt/r。两式合起来，单位时间的速度变化量趋近 v²/r。速率翻倍，速度向量本身更长，转动方向也变化得更快。',
  expected:'A 为 3²÷3 = 3 m/s²，B 为 6²÷3 = 12 m/s²。加速度增至四倍，两次的 a/v² 都为 1/3 m⁻¹。红箭头指向圆心，垂直于切向速度。',
  limit:'只考察匀速圆周运动。加速或减速转弯还会产生切向加速度。动画按整圈归一化，箭头只示意方向与大小趋势。',
  source:physics(1,'4-4-uniform-and-nonuniform-circular-motion','4.4 Uniform and Nonuniform Circular Motion')
 },
 {
  id:'h-descent-energy',course:'coaster',title:'落差与速率的平方根关系',
  question:'从同一高度静止释放小车，落差增至四倍时，检查点速率增至几倍？',
  step:3,a:[5,4],b:[5,1],
  observe:'固定出发高度为 5 m，先把橙色检查点放在 4 m，再移至 1 m。记录两个速率，分别平方后与各自的竖直落差相除。',
  explain:'先从高度差求重力做的功。轨道的支持力始终垂直于运动方向，不给小车增加机械能。少掉的势能 mgΔh 转化成动能 mv²/2，因此 v² = 2gΔh。速度的平方随落差成正比。若想把速度增加到两倍，就需要四倍的单位质量动能，也就需要四倍的落差。',
  expected:'A 落差 1 m，速率约 4.43 m/s。B 落差 4 m，速率约 8.85 m/s。速率约为两倍，两组 v²/Δh 均接近 19.6 m/s²。末位差异来自读数取整。',
  limit:'从静止出发，忽略空气阻力、滚动损失和车轮转动动能。沿轨道走过的路程不能代替竖直落差。',
  source:physics(1,'8-3-conservation-of-energy','8.3 Conservation of Energy')
 },
 {
  id:'h-string-centre',course:'standing',title:'固定端弦的谐波与弦中点',
  question:'同一根弦从二次谐波切换到三次谐波，中点为什么从静止变为振动最强？',
  step:3,a:[2,2],b:[2,3],
  observe:'选择 2 m 长的弦。先看两个波腹，再切换到三个波腹。用淡色的极限轮廓判断弦中点的最大位移，数清两端在内的波节并读取频率。',
  explain:'入射波与反射波叠加形成驻波。弦的两端被固定，必定是波节，相邻波节相距半个波长。第 n 次谐波沿弦排下 n 个半波，满足 L = nλ/2。n 为偶数时，弦中点恰好位于两个半波的交界。n 为奇数时，中点落在正中央那个半波的波腹。波速不变，波长缩短会使频率升高。',
  expected:'A 有 3 个波节，中点是波节，λ = 2 m，f = 30 Hz。B 有 4 个波节，中点是波腹，λ = 4/3 m，f = 45 Hz。两组 fλ 都是 60 m/s。',
  limit:'弦均匀、两端固定，只激发一种模式。看完整个周期再判断波节，弦通过平衡位置的一帧里所有点的位移都可能是零。',
  source:physics(1,'16-6-standing-waves-and-resonance','16.6 Standing Waves and Resonance')
 },
 {
  id:'h-guitar-octave',course:'guitar',title:'吉他十二品的有效弦长与八度',
  question:'同一根弦按到第十二品，为什么听到的音高正好升高一个八度？',
  step:2,a:[0,64],b:[12,64],
  observe:'保留 64 N 的张力，分别拨动第五弦的空弦和十二品。沿指板找到振动段的两个端点，比较有效长度，记录两次基频并算出频率比。',
  explain:'在相同张力 T 和线密度 μ 下，横波传播速度 √(T/μ) 保持不变。基振动的有效弦长正好容纳半个波长，所以 f = √(T/μ)/(2L)。十二平均律把一个八度分成十二个频率比相等的半音。每升一品，频率乘 2 的十二次方根。连升十二品，频率就乘 2，对应的有效弦长减半。',
  expected:'A 的振动段为 65.0 cm，约 110.0 Hz。B 为 32.5 cm，约 220.0 Hz。频率比是 2，两个音相隔一个八度。',
  limit:'采用理想柔弦，忽略按弦引起的额外张力和琴弦刚度。试听使用合成音，慢放的振动图形不能用来数真实频率。',
  source:['新南威尔士大学 · Strings, standing waves and harmonics','https://www.phys.unsw.edu.au/jw/strings.html']
 },
 {
  id:'h-moving-source',course:'doppler',title:'运动声源前后的波长差',
  question:'声源向右运动时，前方频率增加的数值和后方频率减少的数值相等吗？',
  step:1,a:[400,0],b:[400,68],
  observe:'保持声源每秒振动 400 次。先看静止时的波峰间隔，再让声源向右运动。记录前后波长，分别用 340 m/s 除以读数，比较两侧的频移。',
  explain:'两次发出波峰相隔 1/400 s。这个时间内，先发出的波峰在空气中走 0.85 m，运动声源向右移动 0.17 m。下一道波峰的出发点更靠前，于是前方波长缩短 0.17 m，后方波长增加 0.17 m。静止观察者测得的频率是声速除以波长。取倒数后，两次等量的波长变化对应的频率变化不再等量。',
  expected:'A 两侧波长都是 0.85 m，频率均为 400 Hz。B 前方为 0.68 m、500 Hz，后方为 1.02 m、约 333.33 Hz。前方增加 100 Hz，后方减少约 66.67 Hz。',
  limit:'空气与两位观察者静止，声源沿两人连线匀速运动，速度低于声速。若是观察者在运动，波峰间距的分析需要改变。',
  source:physics(1,'17-7-the-doppler-effect','17.7 The Doppler Effect')
 },
 {
  id:'h-capacitor-gap',course:'capacitor',title:'平行板电容与板间距',
  question:'正对面积不变，两块金属板的间距拉到四倍，单位电压能储存的电荷量怎样变化？',
  step:3,a:[200,1],b:[200,4],
  observe:'保持正对面积为 200 cm²，把间距从 1 mm 改到 4 mm。记录两组电容，比较 C 与 d 的乘积，再算出同为 1 V 时单板电荷量的大小。',
  explain:'先设两块板带等量异号电荷，单板电荷量大小为 Q。理想板间电场强度约为 Q/(ε₀A)，电势差 U = Ed。在相同 Q 下把板拉开，电场强度近似不变，电势差随间距增加。因此 C = Q/U = ε₀A/d。反过来，若始终保持同一电压，板间距越大，单板上能维持的电荷量越小。',
  expected:'面积换算为 0.020 m²。A 的电容约 177 pF，B 约 44.25 pF，Cd 均约 177 pF·mm。在 1 V 下，单板电荷量依次约为 177 pC 和 44.25 pC。',
  limit:'假设板间是真空，忽略边缘电场。断开电源后若电荷无法泄漏，拉开板时电荷量保持不变，应观察电压变化。',
  source:physics(2,'8-1-capacitors-and-capacitance','8.1 Capacitors and Capacitance')
 },
 {
  id:'h-flux-orientation',course:'flux',title:'有向面积与磁通量的正负',
  question:'线圈面积和磁场都不变，法线与磁场的夹角由 60° 变为 120°，磁通量为什么变号？',
  step:3,a:[0.3,60],b:[0.3,120],
  observe:'将磁感应强度保持在 0.3 T，认准代表法线的红箭头。比较它在磁场方向上的投影，记录两个角度的磁通量，再预判 90° 时的读数。',
  explain:'先给线圈选定一个正面，垂直于这个面的单位向量就是正法线。磁场沿法线的分量为 B cos θ。对匀强磁场，穿过单匝平面的磁通量等于这一有符号分量乘面积。两次角度分别位于 90° 两侧，正弦相同而余弦互为相反数，因此磁场穿过正面的相对方向改变，磁通量的绝对值相同。',
  expected:'BS = 0.3×0.04 Wb = 12 mWb。A 为 6 mWb，B 为 −6 mWb。转到 90° 时，磁场平行于线圈平面，磁通量为零。',
  limit:'这里的 θ 按磁场与法线的夹角读取。只有两个姿态的磁通量，仍缺少变化所用的时间，不能据此求平均感应电动势。',
  source:physics(2,'13-1-faradays-law','13.1 Faraday’s Law')
 },
 {
  id:'h-moving-conductor',course:'emf',title:'开路导体中的电荷分离与动生电动势',
  question:'导体棒保持原方向滑动，把速率提高到三倍，电势高的一端会互换吗？',
  step:3,a:[0.5,2],b:[0.5,6],
  observe:'保持棒长 0.5 m，分别选择 2 m/s、6 m/s。沿向右的速度方向和向外的磁场方向判断正电荷受力方向，比较两次电势高的一端和电动势。',
  explain:'按右手定则，正电荷所受磁力指向棒的下端。金属中的自由电子带负电，会向上端聚集，使下端电势较高。分离的电荷建立电场，电场力逐渐平衡磁力。开路稳定时，电场强度大小 E = vB，两端电势差的大小为 Eℓ。只增加速率，磁力方向保持不变，平衡所需的电场增强。',
  expected:'两组都是下端电势高。磁感应强度固定为 0.5 T，两次电动势大小依次为 0.5×0.5×2 = 0.5 V 和 0.5×0.5×6 = 1.5 V。',
  limit:'棒、速度与磁场三者互相垂直，磁场均匀，导轨开路。不能用开路电压直接断言棒中存在持续电流。',
  source:physics(2,'13-3-motional-emf','13.3 Motional Emf')
 },
 {
  id:'h-turns-and-voltage',course:'transformer',title:'理想变压器的每匝电压',
  question:'在同一铁芯上，怎样把 12 V 的输入分别变成低于和高于 12 V 的输出？',
  step:3,a:[8,4],b:[8,12],
  observe:'保持原线圈为 8 匝，分别把副线圈改成 4 匝和 12 匝。转动模型辨认两侧绕组。读取两次输出电压，分别除以对应的副线圈匝数。',
  explain:'原线圈通入交流电后，铁芯内形成随时间变化的磁通。理想条件下，两侧每一匝都穿过相同的磁通，磁通变化率也相同。根据电磁感应定律，每匝产生相同大小的感应电动势。沿同一绕向的线圈逐匝串接，电压相加。因此两侧的电压有效值和各自匝数成正比。',
  expected:'原线圈每匝电压为 12÷8 = 1.5 V。A 的输出为 4×1.5 = 6 V，B 为 12×1.5 = 18 V。两次的每匝电压相同。',
  limit:'模型采用正弦交流输入，忽略绕组电阻、漏磁及铁损。稳恒直流下没有持续变化的磁通，不能沿用该电压比。',
  source:physics(2,'15-6-transformers','15.6 Transformers')
 },
 {
  id:'h-fringe-spacing',course:'twoslit',title:'双缝间距与干涉条纹间距',
  question:'拉开两条狭缝，为什么屏中央的亮条纹反而排得更密？',
  step:3,a:[600,0.2],b:[600,0.4],
  observe:'固定光的波长为 600 nm，屏距为 1 m。把缝间距从 0.2 mm 增至 0.4 mm。分别读取相邻亮纹间距，并推算中央两侧各第三级亮纹之间的距离。',
  explain:'从两条狭缝到同一亮点的光程差应为波长的整数倍。远场中这个差约为 d sin θ。两缝相距越远，视线只需偏转更小的角度就能多出一个波长的光程差。靠近中央亮纹时，sin θ 和 tan θ 都近似等于屏上偏移量除以屏距 L。相邻亮纹间距因而约为 Lλ/d。',
  expected:'A 的相邻亮纹间距约 3 mm，B 约 1.5 mm。从左三级到右三级共跨 6 个间隔，两次横跨距离约为 18 mm、9 mm。缝间距翻倍，条纹间距减半。',
  limit:'假设两缝等强、同相且很窄。使用远场小角近似，忽略单缝衍射包络。放大的狭缝示意图不能直接当作毫米刻度。',
  source:physics(3,'3-2-mathematics-of-interference','3.2 Mathematics of Interference')
 },
 {
  id:'h-piston-work',course:'gaswork',title:'等压膨胀的体积功',
  question:'同一个活塞前进相同距离，两次气体对外做的功一定相等吗？',
  step:3,a:[100,1.5],b:[160,1.5],
  observe:'把体积增量固定为 1.5 L，分别选择 100 kPa 和 160 kPa。记录两次的起末体积与功，在纸上以体积为横轴、压强为纵轴，画出两段等压线及其下方矩形。',
  explain:'在活塞面积 S 不变时，恒定压强 p 产生的推力为 pS。活塞向外移动 Δx，气体做的功为 pSΔx。活塞扫过的体积就是 SΔx，因此 W = pΔV。这也是压强与体积图中过程线下方的面积。两次矩形同宽，压强更高的一次矩形更高，对外做功也更多。',
  expected:'两次都从 1 L 膨胀至 2.5 L。1 kPa·L = 1000 Pa × 0.001 m³ = 1 J。A 做功 150 J，B 做功 240 J，多做了 90 J。',
  limit:'气体缓慢等压膨胀，取气体对外做功为正。若压强随体积变化，要分段求面积。气体与外界交换的热量还与内能变化有关。',
  source:physics(2,'3-2-work-heat-and-internal-energy','3.2 Work, Heat, and Internal Energy')
 },
 {
  id:'h-molecule-atom-count',course:'mole',title:'等物质的量的分子中有多少氧原子',
  question:'各取 1 mol 氧气和二氧化碳，哪一份含有更多氧原子？哪一份的原子总数更多？',
  step:3,a:[1,2],b:[1,4],
  observe:'让计数塔上始终只有一枚圆牌。依次选择 2 号氧分子和 4 号二氧化碳分子，在放大模型中数出每个分子含有几个氧原子、几个其他原子。分别预测两份样品的原子总数，再核对读数。',
  explain:'计量前先说明数的是什么。1 mol 分子中恰有 6.02214076 × 10²³ 个分子。O₂ 和 CO₂ 的化学式中，O 的下标都是 2，因此每个分子各贡献两个氧原子。CO₂ 还有一个没有标下标的 C，每个分子多贡献一个碳原子。把每个分子中的原子数乘以分子总数，就能从分子计数换算到原子计数。',
  expected:'两份各含 2 mol 氧原子。A 的全部原子共 2 mol，即 1.204428152 × 10²⁴ 个。B 加上 1 mol 碳原子后共 3 mol，即 1.806642228 × 10²⁴ 个，原子总数是 A 的 1.5 倍。',
  limit:'圆牌上的 1 mol 指选定的分子。氧原子的数目包含化合物中结合的氧，不能由此推断二氧化碳中含有游离的氧气分子。',
  source:['国际计量局 BIPM · SI base unit: mole (mol)','https://www.bipm.org/en/si-base-units/mole']
 },
 {
  id:'h-pentane-branches',course:'isomers',title:'从分支点辨认戊烷的两种支链骨架',
  question:'两个分子都含五个碳，为什么一个能沿碳链连续走过四个碳，另一个最多只能走过三个？',
  step:2,a:[2],b:[3],
  observe:'先看 2 号骨架，再看 3 号骨架。转动模型，找出直接连着最多碳原子的那个碳。沿高亮链从一端走到另一端，试着绕进剩下的支链，检查会不会重复经过同一个碳。',
  explain:'最长碳链要求相邻碳之间有键相连，而且每个碳只能经过一次。经过分支点的链只能选两条臂，一条进入，一条离开。2 号骨架有三条臂，分别含 2、1、1 个碳，挑最长的两条再加上分支点就有四个碳。3 号骨架有四条臂，每条都只有一个碳，任取两条都只能拼出三个碳的链。',
  expected:'A 是 2-甲基丁烷，最长链含 4 个碳，链外还有 1 个甲基。B 是 2,2-二甲基丙烷，最长链含 3 个碳，链外还有 2 个甲基。两者分子式同为 C₅H₁₂。',
  limit:'这里只比较戊烷的两种支链异构体。旋转视角或绕碳碳单键转动都保留相邻关系，不能把看上去较直的一排球直接认作最长链。',
  source:['OpenStax · Organic Chemistry · 3.2 Alkanes and Alkane Isomers','https://openstax.org/books/organic-chemistry/pages/3-2-alkanes-and-alkane-isomers']
 },
 {
  id:'h-domain-angle-count',course:'vsepr',title:'三角双锥与正八面体的键角计数',
  question:'中心原子的成键方向从五个增至六个，为什么方向对更多，键角的种类却更少？',
  step:3,a:[5],b:[6],
  observe:'把两个相对的外球转到上下位置，沿这条轴俯视其余外球。比较中间一圈围成的图形。以中心为顶点，给每一对方向记一次角度，分别统计 90°、120°、180° 有几对。',
  explain:'五个方向构成三角双锥。赤道面内三个方向均分一周，两两成 120°，上下两个轴向都垂直于赤道面。正八面体的六个方向则分成三对相反的方向，三条轴互相垂直。任取两个方向，要么在同一条轴上彼此相反，要么在两条垂直的轴上。用 n(n−1)/2 计算方向对总数，可以检查有无重复或遗漏。',
  expected:'A 有 2×3 = 6 对直角、3 对 120° 和 1 对平角，共 10 对。B 有 3 对平角，其余 15−3 = 12 对全是直角，120° 消失。',
  limit:'假定中心原子没有孤电子对，周围配体相同，采用理想几何构型。连接外球的细线只是轮廓线，测角时要用从中心出发的两条线。',
  source:['OpenStax · Chemistry 2e · 7.6 Molecular Structure and Polarity','https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity']
 },
 {
  id:'h-equal-rates',course:'dynamicbalance',title:'可逆反应中浓度相等与速率相等的区别',
  question:'反应物和生成物浓度相等时，净速率一定为零吗？平衡时还能看见双向转化吗？',
  step:3,a:[3,3],b:[3,6],
  observe:'让物质 A 的浓度保持在 3 mmol/L。把物质 B 的浓度先设为 3 mmol/L，再设为 6 mmol/L。每次比较两条弧线上移动的光点数，记下中央符号和净速率，判断哪一组处在平衡状态。',
  explain:'对模型给定的 A ⇌ B，正向速率常数为 2 s⁻¹，逆向为 1 s⁻¹。用各自的速率常数乘以出发物质的浓度。两种物质等浓度时，单位时间正向转化的量恰好是逆向的两倍。要使两边相互抵消，B 的浓度得是 A 的两倍。此时 B 的生成速率和消耗速率都大于零，浓度却能保持不变。',
  expected:'第一组正向为 6、逆向为 3，净速率为 +3 mmol/(L·s)，中央箭头指向 B。第二组正逆速率都为 6 mmol/(L·s)，中央变为等号，净速率为零，两条弧线上的光点仍在移动。',
  limit:'两组分别给定不同的初始组成，画面只比较当下的速率。假定密闭、恒温恒容且正逆反应均为一级基元反应，不能把相同的速率式直接套到其他反应。',
  source:['OpenStax · Chemistry 2e · 13.1 Chemical Equilibria','https://openstax.org/books/chemistry-2e/pages/13-1-chemical-equilibria']
 },
 {
  id:'h-ph-reciprocals',course:'phscale',title:'以中性水为参照比较氢离子活度',
  question:'pH 为 5 和 9 的两份水溶液都离 7 两格，它们的氢离子活度相差多少倍？',
  step:3,a:[5,7],b:[9,7],
  observe:'把下方乙标尺固定在 pH 7。将上方甲标尺的读数从 5 换到 9，两次都先判断甲与乙的活度比大于还是小于 1。记下两个比值，再用第一次的比值除以第二次的比值。',
  explain:'pH 是氢离子活度的负常用对数。把定义反过来写就得到 a(H⁺) = 10^(−pH)。甲的 pH 每比乙低一格，甲与乙的活度比就多一个因子 10。每高一格，比值就除以 10。两次使用同一个参照，两个比值相除时参照量会约掉，剩下的就是两份待测溶液的活度比。',
  expected:'A 读作 100，B 读作 1/100。两次的比值互为倒数。由 100 ÷ (1/100) = 10000 可知，pH 5 溶液的氢离子活度是 pH 9 溶液的 1 万倍。',
  limit:'按 25 ℃ 下中性水的 pH 约为 7 选参照。这里严格比较的是活度，稀溶液中才可近似地按浓度比理解。标尺颜色只用于定位读数。',
  source:['IUPAC · Gold Book · pH','https://goldbook.iupac.org/terms/view/P04524']
 },
 {
  id:'h-sarcomere-overlap',course:'sarcomere',title:'肌节缩短时的 H 带与肌丝重叠区',
  question:'肌节缩短到看不见 H 带时，粗肌丝也缩短了吗？每侧重叠区增加了多长？',
  step:3,a:[2600],b:[2000],
  observe:'正对肌节找到两端的 Z 盘，先读出 2600 nm 时下方的 A 带和 H 带宽度，再把肌节缩短至 2000 nm。比较两条标尺，观察两侧细肌丝的末端在哪里相遇。',
  explain:'细肌丝从两端的 Z 盘向中央伸出，每侧长 1000 nm。中央只有粗肌丝的部分称为 H 带，它的宽度等于两端 Z 盘的间距减去两段细肌丝长度。A 带覆盖粗肌丝的全长，既包括 H 带，也包括两侧与细肌丝重叠的区域。对称滑动时，把 A 带宽度减去 H 带宽度再平分，就得到一侧的重叠长度。',
  expected:'A 带始终宽 1600 nm。肌节长 2600 nm 时，H 带宽 600 nm，每侧重叠 500 nm。肌节长 2000 nm 时，两侧细肌丝末端相遇，H 带宽为零，每侧重叠 800 nm，增加了 300 nm。',
  limit:'粗、细肌丝的长度取自模型设定。这里仅讨论两侧细肌丝尚未交叠的区间。H 带消失只说明中央不再有单独分布的粗肌丝区，不能据此判定肌肉输出的力最大。',
  source:['OpenStax · Anatomy and Physiology 2e · 10.3 肌丝滑行模型，图 10.10','https://openstax.org/books/anatomy-and-physiology-2e/pages/10-3-muscle-fiber-contraction-and-relaxation']
 },
 {
  id:'h-plant-energy-budget',course:'productivity',title:'植物呼吸占比与净初级生产力',
  question:'两块样地每天固定同样多的能量，为什么其中一块的净初级生产力只有另一块的一半？',
  step:3,a:[200,20],b:[200,60],
  observe:'把总初级生产力固定为 200 kJ/(m²·d)。先算下方十格中每格代表多少能量，再把植物呼吸占比从 20% 调至 60%。数两次剩下的绿色格子，核对呼吸量和净生产力之和。',
  explain:'总初级生产力 GPP 记录植物通过光合作用固定能量的速率。其中一部分用于植物自身的呼吸，扣去这部分 R，就得到净初级生产力 NPP。令呼吸占比为 r，则 NPP = GPP × (1−r)。比较两次净生产力时，应把剩余的两个比例相除。呼吸占比增至三倍，并不意味着剩余的份额也按三倍变化。',
  expected:'每格表示 20 kJ/(m²·d)。A 有 8 格绿色，200−40 = 160 kJ/(m²·d)。B 有 4 格绿色，200−120 = 80 kJ/(m²·d)。剩余份额从 80% 降至 40%，净初级生产力减半。',
  limit:'只扣植物本身的呼吸，给定的占比用于比较。新形成的有机物可能被动物取食或成为枯落物，因此不能把净初级生产力直接当成植被现存量的增加速率。',
  source:['OpenStax · Biology 2e · 46.2 Energy Flow through Ecosystems','https://openstax.org/books/biology-2e/pages/46-2-energy-flow-through-ecosystems']
 },
 {
  id:'h-migration-threshold',course:'population',title:'净迁出抵消自然增长的临界值',
  question:'岛上这种鸟出生数比死亡数多 8 只，什么情况下期末数量仍比期初少？',
  step:3,a:[8,-8],b:[8,-12],
  observe:'从期初 40 只开始，保持自然增加 8 只。将“迁入数减迁出数”先设为 −8，再设为 −12。观察岛旁箭头的方向，按每满一排 10 只清点期末个体，再算每组和期初相差几只。',
  explain:'先划定观察区域。出生、迁入各使区域内个体增加，死亡、迁出各使个体减少。因此期末减期初等于自然增加数加净迁移数。用 m 表示迁入减迁出，总变化就是 8 + m。若要数量持平，需有 m = −8。要让数量下降，净迁出就必须超过 8 只。即使出生多于死亡，迁移仍能改变总变化的方向。',
  expected:'A 的箭头向外，期末正好 4 排，共 40 只，自然增加与净迁出相抵。B 的箭头也向外，期末 3 整排加 6 只，共 36 只，较期初减少 4 只。',
  limit:'两组使用同一种鸟、同一统计范围和等长时段。净迁出 8 只也可能来自迁入 2 只、迁出 10 只。仅凭净值和期末数量无法还原每只鸟的经历。',
  source:['科罗拉多州立大学 · Gary C. White · Modeling Population Dynamics，第 1 页','https://sites.warnercnr.colostate.edu/wp-content/uploads/sites/73/2017/06/chapter.pdf#page=1']
 },
 {
  id:'h-dry-parcel-zero',course:'dryparcel',title:'从两次干绝热抬升估计零度位置',
  question:'一团 18 ℃ 的未饱和空气上升到哪里会降至 0 ℃？怎样用两个终点温度缩小估计范围？',
  step:3,a:[18,1500],b:[18,2000],
  observe:'保持起点温度 18 ℃，让气团先后抬升 1500 m 和 2000 m。观察温度计液柱与零度刻线的相对位置，读出两个终点温度。按每上升 500 m 的温降，估计从第一个终点还要升高多少米才到 0 ℃。',
  explain:'气团抬升时外界气压降低，气团膨胀并对外做功。在没有热量交换、也没有凝结放热的条件下，内能减少，温度随之降低。这里取每千米降温 9.8 ℃。两个观测高度之间的温度随高度近似线性变化，到达零度所需的额外高度占 500 m 的比例，等于第一个终点的温度与两点温差的比值。',
  expected:'A 终点约 3.3 ℃，B 终点约 −1.6 ℃，相隔 500 m 降低 4.9 ℃。从 A 再升 500×3.3÷4.9 ≈ 337 m 即到零度，合计比起点高约 1837 m。',
  limit:'全程假设气团未饱和，途中若有水汽凝结，降温率会改变。1837 m 是相对起点的抬升量，描述这一气团的温度变化，不能直接当作当地大气零度层的海拔。',
  source:['美国国家气象局 · Dry Adiabatic Lapse Rate','https://forecast.weather.gov/glossary.php?word=adiabat']
 },
 {
  id:'h-seismic-delay-range',course:'seismic',title:'用两种地震波的到时差反推震源距离',
  question:'台站只记下两种波的到达时刻，没有记录发震时刻，还能估算震源到台站的距离吗？',
  step:3,a:[24],b:[60],
  observe:'先后选择 24 km 和 60 km 的传播距离。观察哪个波前先到台站，记录每组 P 波、S 波的传播时间。将路程除以到时差，检查两次得到的换算系数，再推算时差为 4 s 时的路程。',
  explain:'两个波从同一震源同时出发。若发震时刻为 t₀，路程 d 用千米表示，P 波与 S 波的到达时刻分别为 t₀ + d/6 和 t₀ + d/4，时间单位为秒。后者减去前者，未知的 t₀ 正好消去。两波每传播 1 km，时差就增加 1/4−1/6 = 1/12 秒。所以在这组波速下，每多 1 秒时差，路程就多 12 km。',
  expected:'A 的 P 波用 4 s、S 波用 6 s，相差 2 s。B 分别用 10 s 和 15 s，相差 5 s。24÷2 与 60÷5 都是 12。若时差为 4 s，估算震源距为 48 km。',
  limit:'假定均匀固体中两种直达波路径等长，波速取 6 和 4 km/s。真实地球内波速随介质变化，换算系数会改变。单个台站的一组时差只能约束距离，不能确定震源方向。',
  source:['美国地质调查局 · Body waves inside the earth','https://earthquake.usgs.gov/earthquakes/events/1906calif/18april/earthwaves.php']
 },
 {
  id:'h-ellipse-eccentricity',course:'ellipse',title:'椭圆的离心率与短轴长',
  question:'保持椭圆的长轴长为 10，把两个焦点向外各移一个单位，短轴怎样变化？',
  step:3,a:[5,3],b:[5,4],
  observe:'固定长半轴 a = 5，依次把半焦距 c 设为 3、4。找到短轴顶点 P、中心 O 和右焦点 F₂ 围成的直角三角形。读出 OP，算出两组的短轴全长和离心率 c/a，比较椭圆的扁平程度。',
  explain:'点 P 在两焦点连线的垂直平分线上，到两焦点等距。根据椭圆定义，这两段距离之和是 2a，故每段长 a。直角三角形 OPF₂ 的斜边固定为 a，两条直角边分别为 b 和 c。因此 b² = a²−c²。把等式两边除以 a²，得到 (b/a)² = 1−e²，其中 e = c/a。离心率越大，短轴与长轴之比越小。',
  expected:'A 的 b = √(25−9) = 4，短轴长 8，离心率为 0.6。B 的 b = √(25−16) = 3，短轴长 6，离心率为 0.8。两组的 PF₂ 都是 5，B 更扁。',
  limit:'焦距是 2c，面板调节的是半焦距 c。这里保持 a 不变并满足 0 < c < a。若继续增大 c，短半轴不会按相同的差值逐次减小。',
  source:['OpenStax · College Algebra · 8.1 The Ellipse','https://openstax.org/books/college-algebra/pages/8-1-the-ellipse']
 },
 {
  id:'h-imaginary-quarter-turn',course:'argand',title:'复数乘以 i 和 −i 的几何意义',
  question:'把 1 + i 分别乘以 i 和 −i，两个积落在哪些象限？它们与原点有什么位置关系？',
  step:3,a:[1,90],b:[1,270],
  observe:'固定乘数的模为 1。正对复平面，从指向 1 + i 的箭头出发，依次观察逆时针转 90° 与 270° 后的终点。先按象限预测实部、虚部的符号，再用读数检查两个终点是否关于原点对称。',
  explain:'复数相乘时模相乘、辐角相加。i 的模为 1，辐角可取 90°，−i 的模也为 1，辐角可取 270°。因此两次只改变方向，到原点的距离都保持为 √2。用代数也能验证，利用 i² = −1 可得 (x + yi)i = −y + xi，而乘以 −i 的结果正好是它的相反数。',
  expected:'A 的方向为 45° + 90° = 135°，终点 (−1, 1) 在第二象限。B 为 315°，终点 (1, −1) 在第四象限。两点的坐标分别互为相反数，连线中点就是原点。',
  limit:'以实轴向右、虚轴向上为准。逆时针转 270° 与顺时针转 90° 终点相同，沿途经过的位置不同。两个条件都从原来的 1 + i 出发。',
  source:['OpenStax · Algebra and Trigonometry · 10.5 Polar Form of Complex Numbers','https://openstax.org/books/algebra-and-trigonometry/pages/10-5-polar-form-of-complex-numbers']
 },
 {
  id:'h-binomial-mirror-slots',course:'binomial',title:'二项分布中对称槽位的概率比',
  question:'六层分路板上，通往 2 号槽和 4 号槽的路线一样多，为什么小球更可能落进 4 号槽？',
  step:3,a:[0.75,2],b:[0.75,4],
  observe:'把每层向右的概率固定为 0.75，先选 2 号槽，再选 4 号槽。数一数示范路线各向右、向左走了几步。比较两次橙色柱子的高度和概率读数，用单条路线的概率解释差距。',
  explain:'把通往 2 号槽的路线左右互换，就得到通往 4 号槽的一条路线。两边都各有 15 条路线。通往 2 号槽要向右两次、向左四次，一条路线的概率是 0.75² × 0.25⁴。通往 4 号槽要向右四次、向左两次。相当于把两步向左换成向右，每换一步概率乘 3，连换两步就乘 9。',
  expected:'A 的概率为 135/4096，约 3.30%。B 为 1215/4096，约 29.66%。两边路线数相同，所以总概率之比与单条路线的概率之比相同，B 恰好是 A 的 9 倍。',
  limit:'各层选择相互独立，向右概率恒定。画面只演示一条选定路线，柱高表示理论概率。用已舍入的百分数相除会与精确的 9 略有差异。',
  source:['OpenStax · Introductory Statistics 2e · 4.3 Binomial Distribution','https://openstax.org/books/introductory-statistics-2e/pages/4-3-binomial-distribution']
 },
 {
  id:'h-normal-fixed-window',course:'normalcurve',title:'固定误差范围内的正态概率',
  question:'测量误差的平均值都是零，标准差翻倍后，误差落在 ±1.5 范围内的概率会减半吗？',
  step:3,a:[0.75,1.5],b:[1.5,1.5],
  observe:'保持两条橙色边界在 −1.5 和 1.5，分别选择标准差 0.75 与 1.5。正对图形比较峰高和中间阴影面积，记录两次区间概率，再求每次误差超过右侧上限的概率。',
  explain:'均值为零时，将误差 X 除以标准差 σ，就得到标准正态变量 Z。固定的上限 1.5 在两组中分别对应 2 个和 1 个标准差。标准差翻倍使钟形曲线变宽，峰高减半，但靠近区间边缘的密度变化比例与峰顶不同。求概率要看整个区间内的面积。由于曲线左右对称，区间外的概率由两端平分。',
  expected:'A 的区间概率约为 95.45%，超过右侧上限的概率约为 2.28%。B 的区间概率约为 68.27%，超过右侧上限的概率约为 15.87%。区间概率下降约 27.18 个百分点，仍高于原来的一半。',
  limit:'假设误差服从均值为零的正态分布。图形仅显示有限范围，概率按包含两端长尾的完整分布计算。厚度便于看清图形，计算时只取正面曲线下的面积。',
  source:['OpenStax · Introductory Statistics 2e · 6.1 The Standard Normal Distribution','https://openstax.org/books/introductory-statistics-2e/pages/6-1-the-standard-normal-distribution']
 },
 {
  id:'h-run-length-break-even',course:'runlength',title:'游程编码从增加字节到节省字节的分界',
  question:'同样只用两种颜色，为什么逐个换色会使编码后数据变大，连续涂色却能节省空间？',
  step:3,a:[1,4],b:[4,4],
  observe:'保持四段颜色交替，先令每段只有 1 个像素，再改为 4 个。跟随扫描线，把上排每个同色段对应到下排的一组计数和颜色。比较原始与编码字节数，推算每段有几个像素时两者正好相等。',
  explain:'原图每个像素用一个字节记录颜色索引。游程编码把一段相邻的同色像素写成两个字节，第一个记录连续像素数，第二个记录颜色索引。每段含 w 个像素时，四段原始数据共 4w 字节，编码后始终是 8 字节。因此每段恰好两个像素时收支相抵，平均段长超过两个像素才会节省空间。',
  expected:'A 的 4 个像素原占 4 B，编码后占 8 B，节省量是 −4 B。B 的 16 个像素原占 16 B，编码后仍为 8 B，节省 8 B。下排计数点数改变，记录的组数不变。',
  limit:'只比较一行 8 位索引色像素和 BI_RLE8 编码模式下的数对。每段的长度都能用一个非零字节记录，未计文件头、调色板、对齐和结束标记。完整位图还可以混用其他记录模式。',
  source:['Microsoft Learn · Bitmap Compression · BI_RLE8','https://learn.microsoft.com/en-us/windows/win32/gdi/bitmap-compression']
 },
 {
  id:'h-wheel-same-instant',course:'sine',title:'从正弦曲线反查同一时刻的座舱高度',
  question:'两座同样大的摩天轮同时从右端出发，转得较快的座舱在第 50 秒一定更高吗？',
  step:3,a:[6,20],b:[6,40],
  observe:'固定半径 6 m，分别让摩天轮每圈转 20 s 和 40 s。看相邻波峰的水平间隔，再拖动曲线上的圆点到约 50 s，记录高度，观察座舱是经过轮心高度还是处在最高点。',
  explain:'座舱从与轮心等高的位置向上转，转过整圈后回到起点。把时间 t 除以周期 T，去掉整圈，剩余的小数部分就决定了座舱的位置。用弧度表示转角，高度为 h = 10 + 6 sin(2πt/T)。相同的半径限定了高度范围，周期的变化决定何时经过各个高度。',
  expected:'A 的角速度为 π/10 rad/s。50 s 走过两圈半，座舱在最左端，高 10 m。B 的角速度为 π/20 rad/s，走过一圈又四分之一圈，座舱在最高点，高 16 m。此时转得较慢的座舱高 6 m。',
  limit:'轮心离地 10 m，座舱中心匀速绕轮心转动。横轴是模型时间，拖动时以圆点旁的秒数为准。动画分段播放，不能用实际等待时间计时。',
  source:['OpenStax · Algebra and Trigonometry 2e · 8.1 Graphs of the Sine and Cosine Functions','https://openstax.org/books/algebra-and-trigonometry-2e/pages/8-1-graphs-of-the-sine-and-cosine-functions']
 },
 {
  id:'h-nearest-route-point',course:'cosine',title:'用余弦定理找航线上最近的点',
  question:'一艘船停在距港口 4 km 处，另一艘沿夹角 30° 的航线前进。走到 3 km 和 4 km 时，哪次更靠近停船？',
  step:3,a:[3,30],b:[4,30],
  observe:'把两条航线的夹角固定为 30°，先比较两艘船的终点连线，再看两次 c 的读数。试从固定终点向另一条航线作垂线，算出靠得最近时另一艘船离港口多远。',
  explain:'记移动船离港的路程为 a。按千米计算，余弦定理给出 c² = a² + 16 − 8a cos 30°。配方得 c² = (a−2√3)² + 4。括号里的差表示移动船相对垂足的有向距离。到达垂足时这项为零，船间距最小。比较两个停靠位置，只需看它们到垂足的距离。',
  expected:'垂足离港约 3.464 km，此时两船相距 2 km。A 离垂足约 0.464 km，船间距约 2.05 km。B 已越过垂足约 0.536 km，船间距约 2.07 km，反而略远。',
  limit:'两条航线是同一平面内从同一点出发的射线。参数按整千米变化，理论最小值由公式推得，无法在滑块上直接选中。两次读数很接近，应看数值判断。',
  source:['OpenStax · Algebra and Trigonometry 2e · 10.2 Law of Cosines','https://openstax.org/books/algebra-and-trigonometry-2e/pages/10-2-non-right-triangles-law-of-cosines']
 },
 {
  id:'h-sphere-section-loss',course:'spherecut',title:'球的截面积比最大截面小多少',
  question:'用平面切半径为 5 cm 的球，切面从球心向上移动 4 cm，截面还剩原来面积的几成？',
  step:3,a:[5,0],b:[5,4],
  observe:'先把切面放在球心，读橙色圆的半径和面积。把球心到切面的距离改为 4 cm，转动模型找出小直角标记。记录新半径和面积，分别算出两个半径的比和两个面积的比。',
  explain:'从球心向切面作垂线，垂足是截面圆心。连接球心和圆周上一点，得到斜边为球半径 R、直角边为球心到切面的距离 d 和截面半径 r 的三角形。由勾股定理，r² = R²−d²。于是面积 S = πR²−πd²，切面离开球心后，减少的面积恰好等于半径为 d 的圆的面积。',
  expected:'A 的截面半径为 5 cm，面积为 25π cm²。B 的半径为 3 cm，面积为 9π cm²。半径保留了 60%，面积保留了 36%，减少了 16π cm²。',
  limit:'这里求的是球体被平面截出的圆面面积。截面外的方框只标明平面位置，倾斜视角下的圆看起来可能像椭圆。计算时要求 d 小于 R。',
  source:['OpenStax · Calculus Volume 3 · 2.2 Vectors in Three Dimensions，球面方程','https://openstax.org/books/calculus-volume-3/pages/2-2-vectors-in-three-dimensions']
 },
 {
  id:'h-dot-projection-sign',course:'dotproduct',title:'投影越过原点时数量积的符号',
  question:'两个向量的长度都不为零，为什么它们的数量积可以从零变成负数？',
  step:2,a:[4,90],b:[4,120],
  observe:'让向量 a 沿横轴正向，模为 3，向量 b 的模为 4。把夹角从 90° 改到 120°，沿虚线从 b 的终点找到横轴上的垂足。用数量积除以 3，检查所得投影数与垂足位置是否一致。',
  explain:'以 a 的方向为正，从共同起点到垂足的有向长度 p 等于 |b| cos θ。垂足在起点上，p 为零。垂足落到起点左侧，p 就取负值。数量积 a · b = |a|p，正负由 p 决定。若量的是普通线段长度，就会丢掉方向信息，无法区分垂足在起点的哪一侧。',
  expected:'A 的垂足在起点，p = 4 cos 90° = 0，数量积为零。B 的垂足在起点左边 2 个单位处，p = 4 cos 120° = −2，数量积为 3×(−2) = −6。',
  limit:'投影数是标量，可以为负。投影向量的模为 |p|，始终非负。这里 a、b 均为非零向量，才可从数量积为零判断它们垂直。',
  source:['OpenStax · Calculus Volume 3 · 2.3 The Dot Product','https://openstax.org/books/calculus-volume-3/pages/2-3-the-dot-product']
 },
 {
  id:'h-fractional-doubling',course:'expo',title:'从半个倍增周期开始计时',
  question:'一个量每两小时翻倍，如果从第 3 小时开始计时，到第 5 小时还会恰好翻倍吗？',
  step:3,a:[2,3],b:[2,5],
  observe:'固定倍增时间为 2 h，在曲线上先找第 3 小时的标记，再看第 5 小时。抄下两次读数及指数，用后一个读数除以前一个，并用指数相减复核结果。',
  explain:'初始量为 1，经过 t 小时的值是 2^(t/2)。在任意时刻 t 开始，再过两小时，指数便由 t/2 变成 t/2 + 1。两次读数相除时，指数之差恰好为 1，因而比值恒为 2。经过半个倍增周期时，增长因子是 √2，连续经历两次同样的变化才得到 2。',
  expected:'A 经过 1.5 个倍增周期，读数为 2√2 ≈ 2.83。B 经过 2.5 个周期，读数为 4√2 ≈ 5.66。相隔两小时，后一读数恰好是前一读数的两倍。',
  limit:'假设连续指数增长且倍增时间恒定。若实际过程只在每个周期末集中更新一次，周期之间的读数需要另行确定。图中竖轴为线性刻度。',
  source:['OpenStax · College Algebra 2e · 6.1 Exponential Functions','https://openstax.org/books/college-algebra-2e/pages/6-1-exponential-functions']
 },
 {
  id:'h-log-slide-ratios',course:'logscale',title:'对数尺上相同的长度表示怎样的变化',
  question:'滑尺上从 2 到 4 的距离，为什么恰好能在固定尺上跨过 6 到 12？',
  step:2,a:[3,2],b:[3,4],
  observe:'让滑尺的 1 对准固定尺的 3。分别选第二个因数 2、4，等游标到达目标刻度，读出下方对应的数。比较上下两把尺的数值差，再比较各自终点与起点的比值。',
  explain:'对数尺将正数 x 标在与 lg x 成正比的位置。滑尺整体移动到固定尺的 3 上，就给所有刻度的位置都加上了 lg 3，所以刻度 b 对应的数变为 3b。尺上两点之间的距离由对数之差决定。lg 4−lg 2 与 lg 12−lg 6 都等于 lg 2，因为两组数的比值相同。',
  expected:'A 时 lg 3 + lg 2 = lg 6，B 时 lg 3 + lg 4 = lg 12。上尺的数字增加 2，下尺增加 6，两边都变为原来的 2 倍，游标移动的距离相同。',
  limit:'两把尺采用相同的常用对数单位。固定尺中超过 10 的部分只标出部分数字，可用小刻线和公式核对。零和负数没有对应的实对数刻度。',
  source:['OpenStax · College Algebra 2e · 6.5 Logarithmic Properties','https://openstax.org/books/college-algebra-2e/pages/6-5-logarithmic-properties']
 },
 {
  id:'h-baseline-third-angle',course:'sinerule',title:'从基线两端测角求目标距离',
  question:'一条 60 m 的基线，在 B 端总是测得 60°，A 端测得什么角时，目标到 A 的距离与基线等长？',
  step:3,a:[60,30],b:[60,60],
  observe:'固定基线 AB 为 60 m，把 A 端观测角分别设为 30° 和 60°。每次先由三角形内角和算出目标处的角 C，再找出 AC 和 AB 各自的对角，核对画面显示的 AC。',
  explain:'边 AC 对着角 B，已知边 AB 对着角 C。正弦定理给出 AC/AB = sin B/sin C。当角 A 为 30° 时，角 C 恰为 90°，AB 是斜边，AC 只能是较短的直角边。当角 A 增至 60° 时，角 C 也变成 60°，两个对角相等，所对的边自然等长。',
  expected:'A 的角 C 为 90°，AC = 60 sin 60° = 30√3 m，约 51.96 m。B 的三个内角都是 60°，AC = AB = 60 m。第二组可以直接用等边三角形复核。',
  limit:'两组比较不同的目标位置，点 A、B、C 位于同一个水平面。图中角度都是三角形内角。画面会随边长调整取景，比较距离请读标注。',
  source:['OpenStax · Algebra and Trigonometry 2e · 10.1 Law of Sines','https://openstax.org/books/algebra-and-trigonometry-2e/pages/10-1-non-right-triangles-law-of-sines']
 },
 {
  id:'h-odd-pairing',course:'arithmetic',title:'等差数列项数为奇数时怎样配对',
  question:'把等差数列首尾配对，剩在中间的一项怎么办？多添一项后还能用同一个求和公式吗？',
  step:3,a:[5,2],b:[6,2],
  observe:'固定首项为 2、公差为 2。先排 5 项，看正序与倒序两排柱子合并时中间一列由哪两个数构成。再排 6 项，检查每列总高是否仍相等，并用两组总和之差检验新添的一项。',
  explain:'给原数列配一份倒序副本。正序每前进一步增加一个公差，倒序却减少同样的量，因而每一列的和都等于首项加末项。奇数项时，中间的数与另一份副本中的自己相加，仍然得到这一列高。n 列合起来是原数列总和的两倍，两边除以 2 就得到 S = n(首项 + 末项)/2。',
  expected:'A 的正中一列为 6 + 6 = 12，与首尾的 2 + 10 相同，S₅ = 30。B 每列变为 14，S₆ = 42。多出的 42−30 = 12 正是第六项。',
  limit:'这里把两份完整数列逐列相加，所以奇数项也能直接除以 2。若只在一份数列内部配对，落单的中间项应另外加一次。',
  source:['OpenStax · College Algebra 2e · 9.4 Series and Their Notations，等差级数','https://openstax.org/books/college-algebra-2e/pages/9-4-series-and-their-notations']
 },
 {
  id:'h-hyperbola-focus-span',course:'hyperbola',title:'双曲线的焦距与两条焦半径之差',
  question:'把两个焦点向外推，双曲线上的点到两个焦点的距离差也会变大吗？',
  step:3,a:[2,4],b:[2,6],
  observe:'固定实半轴 a = 2，依次选半焦距 4 和 6。跟着左支上的 P 点，比较下方两根量条的末端间隔。等 P 经过左顶点时，分别算一算它到左右焦点的距离。',
  explain:'左顶点的横坐标为 −a，两焦点位于 −c 和 c。顶点到左焦点的距离是 c−a，到右焦点为 c+a。两焦点外移同样远时，这两段距离增加相同的量，相减后仍是 2a。双曲线定义把这个距离差的绝对值固定在整条曲线上。焦点位置还会影响 b² = c²−a²，因此曲线形状仍会变化。',
  expected:'A 的焦距为 8，左顶点到两焦点分别为 2、6。B 的焦距为 12，对应距离为 4、8。距离差的绝对值均为 4，量条末端的间隔不变，b² 从 12 增至 32。',
  limit:'须满足 0 < a < c。左支上的 PF₁−PF₂ 是负值，右支上是正值，合并描述两支时要取绝对值。图中仅画出每支的一部分。',
  source:['OpenStax · Calculus Volume 3 · 1.5 Conic Sections，双曲线','https://openstax.org/books/calculus-volume-3/pages/1-5-conic-sections']
 },
 {
  id:'h-parabola-width',course:'focalparabola',title:'抛物线的焦点位置与开口宽窄',
  question:'顶点不动，焦点到顶点的距离加倍，在同一横坐标处，抛物线上的点会升高还是降低？',
  step:2,a:[1,4],b:[2,4],
  observe:'把动点横坐标固定在 4，先后把 p 设为 1、2。记录焦点 F 与准线的位置、点 P 的纵坐标和 PF 的长度。再从 P 向准线作垂线，检查垂线段 PH 是否等于 PF。',
  explain:'焦点是 (0, p)，准线为 y = −p。对点 P(x, y)，到准线的距离为 y+p，到焦点的距离为 √[x²+(y−p)²]。令两者相等，平方后得到 x² = 4py。固定非零横坐标时，y 与 p 成反比。反过来，在同一正高度上，p 较大时左右两点的间距更大，开口也就更宽。',
  expected:'A 的点为 (4, 4)，到焦点和准线的距离都是 5。B 的点为 (4, 2)，到焦点和准线的距离都是 4。焦点上移 1，点 P 的高度却减半。',
  limit:'p 在本模型中表示顶点与焦点的距离，焦点到准线的距离是 2p。改变 p 时准线也随之移动，以保证顶点始终在原点。',
  source:['OpenStax · Calculus Volume 3 · 1.5 Conic Sections，抛物线','https://openstax.org/books/calculus-volume-3/pages/1-5-conic-sections']
 },
 {
  id:'h-cube-mixed-volumes',course:'binocube',title:'立方展开中两类混合项的体积变化',
  question:'把小段 b 的长度翻倍，为什么六个混合长方体中有三块体积翻倍，另三块却变为四倍？',
  step:2,a:[4,1],b:[4,2],
  observe:'保持 a = 4 cm，将 b 从 1 cm 增至 2 cm。转动拆开的立方体，找出有两条边取 a 的三块，再找出有两条边取 b 的三块。记录每类总体积，分别求前后的倍数。',
  explain:'长、宽、高各选 a 或 b，切出八块。其中 a³ 和 b³ 各占一块。其余六块中，若只有一个方向取 b，它可以位于三个方向中的任意一个，三块总体积为 3a²b。若有两个方向取 b，三个方向中只需挑一个放 a，总体积为 3ab²。b 翻倍时，每出现一次因子 b，体积就多乘一次 2。',
  expected:'A 的 3a²b 和 3ab² 分别为 48、12 cm³。B 分别为 96、48 cm³。两类混合块数量都没变，第一类总体积变为 2 倍，第二类变为 4 倍。',
  limit:'图中拆分产生的空隙不计入体积。几何解释要求 a、b 为正长度，比较的是两组混合项，不含另两块立方体。',
  source:['OpenStax · College Algebra 2e · 9.6 Binomial Theorem，二项展开','https://openstax.org/books/college-algebra-2e/pages/9-6-binomial-theorem']
 },
 {
  id:'h-pascal-last-step',course:'pascalpath',title:'按最后一步分解杨辉三角的路径数',
  question:'走完七步落在第 2 列和第 3 列的路径数相差多少？只看上一层的两个数就能求出差额吗？',
  step:2,a:[7,2],b:[7,3],
  observe:'保持终点在第 7 层。先选第 2 列，再选第 3 列。找到每个终点上一层的两个相邻来源，分别记录路径数。划掉两组中共有的来源，先用剩下的数求差，再与面板给出的两组总数之差比较。',
  explain:'每步只能向左下或右下。到达第 n 层第 k 列，最后一步要么从上一层第 k 列向左下走，要么从第 k−1 列向右下走。每条路径只属于一类，所以 C(n,k) = C(n−1,k) + C(n−1,k−1)。两个终点共用第 6 层第 2 列，比较总数时可以消去这一项。',
  expected:'A 有 C(7,2) = 6+15 = 21 条，B 有 C(7,3) = 15+20 = 35 条。两次都有 15 条从第 6 层第 2 列进入。只用上一层第 3 列的 20 减去第 1 列的 6，就得到 14 条，和 35−21 一致。',
  limit:'层号和列号都从 0 开始，第 k 列对应选了 k 次 b。这里只数不同的走法，不对任何一步赋予概率。',
  source:['OpenStax · College Algebra 2e · 9.6 Binomial Theorem，杨辉三角','https://openstax.org/books/college-algebra-2e/pages/9-6-binomial-theorem']
 },
 {
  id:'h-geometric-remainder',course:'geosum',title:'等比数列的部分和离 2 还有多远',
  question:'把 1、1/2、1/4 这样排下去，多加三项后，总和与 2 的差缩小到原来的几分之几？',
  step:3,a:[0.5,3],b:[0.5,6],
  observe:'保持公比为 0.5，先取 3 项再取 6 项。比较两排错开的色条，找到下排多出的末段。记录两次部分和，各用 2 减去部分和，再比较差值与末段长度的关系。',
  explain:'将第一排所表示的和 Sₙ 乘以 1/2，得到第二排。两排错开一项后相减，中间各段相消，剩下首段 1 减去末段 (1/2)ⁿ。因此 Sₙ/2 = 1−(1/2)ⁿ，整理得 2−Sₙ = 2×(1/2)ⁿ。每添一项差值减半，连添三项就连续减半三次。',
  expected:'A 的和为 1.75，离 2 还差 0.25。B 的和为 1.96875，差 0.03125。差值都等于下排末段长度的两倍，后一次差值恰好是前一次的 1/8。',
  limit:'这里首项为 1，公比为 1/2。任何有限项的部分和都小于 2。末段很短时标注可能舍入，应按幂计算精确值。',
  source:['OpenStax · College Algebra 2e · 9.4 Series and Their Notations，等比级数','https://openstax.org/books/college-algebra-2e/pages/9-4-series-and-their-notations']
 },
 {
  id:'h-sum-angle-cancellation',course:'trigsum',title:'两个锐角相加时余弦为什么会变负',
  question:'两次转过的角各自都有正余弦值，为什么转完后横坐标可以等于零，甚至小于零？',
  step:3,a:[45,45],b:[45,75],
  observe:'固定第一次逆时针转 45°，第二次分别转 45° 和 75°。查看终点相对纵轴的位置，再比较两段水平分量的大小。用终点横坐标核对向右的量减去向左的量。',
  explain:'第一次旋转后，新的第一条单位轴横分量是 cos α，垂直于它的第二条单位轴指向左上，横分量是 −sin α。再转 β 后，两条轴上的分量分别是 cos β 和 sin β。因此终点横坐标为 cos α cos β−sin α sin β。当 α 为 45° 时，两项共有因子 √2/2，结果的符号由 cos β−sin β 决定。',
  expected:'A 的两项都是 1/2，抵消后横坐标为 0，终点在纵轴正半轴。B 向左的分量更大，终点在第二象限，横坐标为 cos 120° = −0.5。',
  limit:'两次都绕原点逆时针转动。读取的是单位圆终点在原横轴上的有向坐标。第二次的角以第一次旋转后的方向为起始边。',
  source:['OpenStax · Algebra and Trigonometry 2e · 9.2 Sum and Difference Identities','https://openstax.org/books/algebra-and-trigonometry-2e/pages/9-2-sum-and-difference-identities']
 },
 {
  id:'h-sightline-height',course:'lineplane',title:'视线与地面的夹角随高度怎样变化',
  question:'目标在同一位置竖直升高到原高度的两倍，地面观察点的仰角也会翻倍吗？',
  step:3,a:[4,2],b:[4,4],
  observe:'保持地面观察点到目标正下方的距离为 4 m，将高度从 2 m 改为 4 m。沿红色虚线找到垂足 A，确认哪条线是视线 OP 的地面投影。记下两次角度与视线长度，比较正切值。',
  explain:'垂足 A 与观察点 O 在同一水平面，OA 是斜线 OP 在地面上的正投影。所求的线面角为 ∠POA。直角三角形 OAP 中，tan θ = AP/OA。水平距离固定时，高度翻倍会使正切值翻倍。角度要用反正切求出，角度与正切值之间并非正比例关系。',
  expected:'A 的正切值为 1/2，仰角约 26.57°，视线长约 4.47 m。B 的正切值为 1，仰角为 45°，视线长约 5.66 m。仰角增加约 18.43°，未达到原来的两倍。',
  limit:'观察点位于水平地面，目标位置按飞行器中心取点。若观察者有眼高，三角形的竖直边应改为目标与眼睛的高度差。',
  source:['苏州教师发展平台 · 立体几何知识要点，第 71 页 2.2 斜线与平面所成的角','https://szteacher.suzhou.edu.cn/admin/eWebEditor/uploadfile/20140715125512228.pdf#page=71']
 },
 {
  id:'h-folded-pages',course:'dihedral',title:'从折页两端的间距反查二面角',
  question:'两片同宽折页的张角从 60° 翻倍到 120°，自由边上对应两点的距离也会翻倍吗？',
  step:3,a:[4,60],b:[4,120],
  observe:'将每片宽度固定为 4 cm。沿铰链方向观察，找出从同一点 O 出发且都垂直铰链的 OA、OB。依次打开到 60° 和 120°，记录 AB，尝试用 AB 的一半与页宽的比反求张角。',
  explain:'两片折页共用铰链这条棱。用垂直于棱的平面截两片折页，得到二面角的平面角 ∠AOB。由于 OA = OB，连结 O 与 AB 的中点就能把顶角和底边同时平分。若张角为 θ，便有 sin(θ/2) = AB/(2r)。因此端点距离由半角的正弦决定。',
  expected:'A 的 AB 为 4 cm，AB/(2r) = 1/2，对应半角 30°。B 的 AB 为 4√3 cm，约 6.93 cm，对应半角 60°。端点距离变为 √3 倍，张角才是两倍。',
  limit:'选定的是折页所占的两个半平面，张角可以是钝角。A、B 须位于同一个垂直于铰链的截面内，沿自由边随意各取一点会引入额外的轴向距离。',
  source:['苏州教师发展平台 · 立体几何知识要点，第 71 页 3.2 二面角','https://szteacher.suzhou.edu.cn/admin/eWebEditor/uploadfile/20140715125512228.pdf#page=71']
 },
 {
  id:'h-tree-subtree-order',course:'tree',title:'前序与后序遍历中的父子次序',
  question:'同一棵树都先处理左子树，为什么第三个访问的节点会从 4 号变成 2 号？',
  step:2,a:[1,3],b:[3,3],
  observe:'把访问位置固定在第 3 个，分别选择 1 号前序和 3 号后序。找出金色的当前节点与青色的已访问节点。再看 2 号及其两个孩子 4、5 号，判断哪种次序已经访问完这棵子树。',
  explain:'前序遍历先访问当前根，再依次遍历左、右子树，因此从根 1 出发时先记 1，再记左子树的根 2，接着记 4。后序遍历把访问根的动作放在处理完两棵子树之后。到达 2 号时先处理它的两个孩子，依次访问 4、5，最后才记 2。每棵子树都遵循同一规则。',
  expected:'A 的前三个节点为 1、2、4，当前在 4 号，下一站是 5 号。B 为 4、5、2，当前在 2 号，已完成以 2 号为根的整棵子树，下一站是 6 号。',
  limit:'这里的访问指把节点写入结果序列。寻找下一个节点时途经父节点，不会额外记录一次。转动模型也不会交换树中左右孩子的身份。',
  source:['美国国家标准与技术研究院 NIST · Dictionary of Algorithms and Data Structures · Tree traversal','https://xlinux.nist.gov/dads/HTML/treeTraversal.html']
 },
 {
  id:'h-shortest-route-tie',course:'shortest',title:'一条边的用时怎样打破最短路并列',
  question:'从 A 去 D，经过两个中间站的路线能比只经过一个中间站的路线更快吗？',
  step:3,a:[2,4],b:[1,4],
  observe:'把 A 到 C 的用时固定为 4 分钟。先让 B 到 C 耗时 2 分钟，再缩短到 1 分钟。按箭头列出所有从 A 到 D 的路线，逐条加总，检查两次高亮边分别属于哪些最优路线。',
  explain:'按通行时间选路时，每条路线的代价等于沿途各边用时的总和。ABD 需 2+4 = 6 分钟，ACD 需 4+2 = 6 分钟。只有 ABCD 经过改动的边，若 B 到 C 需 x 分钟，它的总用时便是 2+x+2。令 4+x 等于 6，就找到三条路线并列的临界值。',
  expected:'A 时三条路线均需 6 分钟，五条边都属于某条最短路。B 时 ABCD 只需 5 分钟，成为唯一最短路，另外两条路线仍各需 6 分钟。',
  limit:'图中各边都有方向，线条的几何长度不表示用时。多个最优路线并列时，高亮的是这些路线用到的所有边。模型没有等车或换乘耗时。',
  source:['美国国家标准与技术研究院 NIST · Dictionary of Algorithms and Data Structures · Shortest path','https://xlinux.nist.gov/dads/HTML/shortestpath.html']
 },
 {
  id:'h-voxel-plane-size',course:'voxels',title:'切片边长翻倍时的体素存储量',
  question:'把每层的方格从 3×3 加密到 6×6，三维数据量会变成两倍、四倍还是八倍？',
  step:3,a:[3,4,16],b:[6,4,16],
  observe:'固定 4 层、每格 16 位。让切片分开，数清一层的行数和列数，再查看整叠的层数。分别计算两组体素总数，把每格位数换成字节后，与面板显示的总占用核对。',
  explain:'方形切片每边有 n 格，一层便有 n² 个体素。将 n 翻倍，行数和列数各翻倍，每层格数变成四倍。竖直方向的层数不变，所以总体素数也只增加到四倍。一个字节有 8 位，16 位数值每个占 2 字节。把三个方向的格数相乘后再乘 2，就得到原始数值占用的字节数。',
  expected:'A 有 3×3×4 = 36 个体素，占 72 B。B 有 6×6×4 = 144 个体素，占 288 B。只有第三个方向的层数也翻倍时，总量才会变为八倍。',
  limit:'每格只保存一个 16 位无符号整数，零值也占空间。这里按紧密排列的未压缩数据计算，未计文件头。分层展示时留出的空隙不会产生新的体素。',
  source:['美国国立卫生研究院 · NIfTI-1 数据规范 · dim 与 bitpix','https://nifti.nimh.nih.gov/nifti-1/documentation/nifti1fields/nifti1fields_pages/dim.html/document_view.html']
 },
 {
  id:'h-combined-tilt',course:'attitude',title:'绕两条轴旋转后的机身倾角',
  question:'机头上仰 30° 后再横滚 30°，机身上方法线与竖直方向的夹角会达到 60° 吗？',
  step:3,a:[30,0],b:[30,30],
  observe:'固定俯仰角 30°。分别选择横滚 0° 和 30°，先沿机头方向观察横轴哪端抬高，再转回侧面，找到连接机身法线和世界竖直方向的圆弧，比较两次总倾角。',
  explain:'上仰之后，机身单位法线在竖直方向的分量为 cos 30°，此时机身横轴仍然水平。再绕当前机头轴横滚 φ，新的法线沿原法线的分量为 cos φ，剩余分量沿水平横轴，对竖直投影没有贡献。因而新法线的竖直分量为 cos 30° cos φ，这个数就是总倾角 α 的余弦。',
  expected:'A 的法线与竖直方向夹角为 30°。B 的 cos α = (√3/2)² = 0.75，所以 α 约为 41.41°。两次转动的轴不同，不能直接把角度加为 60°。',
  limit:'固定偏航，先绕横轴俯仰，再绕转动后的机头轴横滚。这里只研究几何姿态。旋翼动画用于识别机身方向，不提供真实飞行器的动力或控制参数。',
  source:['西北大学 · Modern Robotics · 3.2.1 Rotation Matrices，Part 2','https://modernrobotics.northwestern.edu/nu-gm-book-resource/3-2-1-rotation-matrices-part-2-of-2/']
 },
 {
  id:'h-midnight-offset',course:'timezone',title:'时区换算中的日期回退',
  question:'同一瞬间两个地方的钟面只相差一个小时，日历上的日期为什么可能不同？',
  step:3,a:[4,-5],b:[4,-4],
  observe:'左表保持 UTC 04:00，依次将右表时差设为 −5 小时和 −4 小时。先从 4 点逆时针数格子，留意指针停在零点还是越过零点，再核对表盘下方标出的日期。',
  explain:'先保留加上时差得到的完整结果，再把小时换到 0 至 23 的范围内。若结果小于零，说明已经退到前一天，要加 24 才得到当地钟面小时。结果恰为零则已经是基准日的起点。换算时日期和钟面小时必须一起保留，否则很难判断 23 点与 0 点的先后。',
  expected:'A 的 4−5 = −1，加 24 后为前一天 23:00。B 的 4−4 = 0，为当天 00:00。两地时刻相差一小时，日期却相差一天。',
  limit:'表盘为 24 小时制，顶部是零时。日期以给定 UTC 所在日为参照。两组使用固定时差，不根据地区、季节自动切换夏令时。',
  source:['美国海军天文台 · U.S. Time Zones，标准时相对 UTC 的偏移','https://aa.usno.navy.mil/faq/us_tzones']
 },
 {
  id:'h-river-per-mille',course:'rivergrade',title:'沿河长度与千分比降的换算',
  question:'两条河段的起点和终点高程分别相同，沿河走 5 km 时，河床平均下降的高度会相同吗？',
  step:2,a:[120,20],b:[120,60],
  observe:'把落差固定为 120 m，依次选沿河长度 20 km 和 60 km。对照上下游的高程标记，沿弯曲河道找出实际计长的路线。记录两次千分比降，并推算前 5 km 的下降量。',
  explain:'平均纵比降是河段两端的高程差除以沿河道量取的水平投影长度。把两者都换成米再相除，就得到没有单位的比值。每千米有 1000 m，因此比降为 1‰ 就表示沿河每前进 1 km，河床平均下降 1 m。总落差相同，分摊到更长的河段上，每千米下降得更少。',
  expected:'两组上游高程均为 220 m，下游为 100 m。A 的比降为 6‰，沿河 5 km 下降 30 m。B 的比降为 2‰，同样走 5 km 只下降 10 m。',
  limit:'模型假设各段均匀下降，才能由平均纵比降推算前 5 km 的落差。真实河床有起伏。图中高程经过放大，两端的直线距离不能代替沿河长度。',
  source:['美国地质调查局 · OFR 2012–1077 · 附录 2 主河道坡降，第 33 页','https://pubs.usgs.gov/of/2012/1077/pdf/ofr2012-1077.pdf#page=33']
 },
 {
  id:'h-tide-slope-percent',course:'tideline',title:'潮位升高后水边的水平位移',
  question:'同一次涨潮使水面升高 1 m，坡度 5% 和 20% 的滩面上，哪条水边向陆地移动得更多？',
  step:2,a:[1,5],b:[1,20],
  observe:'将水位上升量设为 1 m，先选 5% 的滩面，再换成 20% 的滩面。找到原水边标记，沿垂直岸线的方向看新旧交线相距多远。把读得的水平距离乘以坡度，检查能否还原水位差。',
  explain:'在垂直岸线的剖面上，滩面坡度等于竖直高度差除以水平距离。5% 表示水平前进 100 m 才升高 5 m。要让滩面升高同样的 1 m，坡越缓，就得沿水平方向走得越远。将坡度写成小数 s，水边平移量为 Δx = Δh/s。',
  expected:'A 的平移量为 1÷0.05 = 20 m，B 为 1÷0.20 = 5 m。坡度增至四倍，水平位移缩至四分之一。20×0.05 和 5×0.20 都还原出 1 m 的潮位差。',
  limit:'坡度百分数与角度的度数不同。这里比较静水面与均匀斜滩的交线，忽略波浪、冲淤和地形突变。所求是水平投影长度，不沿斜坡量距。',
  source:['Vos 等 · Earth System Science Data · Beach-face slope dataset for Australia，式（1）','https://essd.copernicus.org/articles/14/1345/2022/']
 },
 {
  id:'h-carbon-neighbours',course:'carbon',title:'从成键邻居辨认碳的空间结构',
  question:'同样由碳原子组成，为什么一种结构能看出分层，另一种却沿多个方向连成整体？',
  step:3,a:[1],b:[2],
  observe:'选择 1 号和 2 号结构，分别从金色中心碳出发，沿直接相连的短杆数相邻碳原子。再转到侧面，试着找一个角度，使这些邻居和中心碳都排在同一个平面内。',
  explain:'金刚石中，中心碳与四个相邻碳形成共价键。这四个邻居处在正四面体的四个顶点，沿这些连接继续延伸，会得到三维网络。石墨中，一个碳在层内直接连接三个邻居，三条键方向大致相隔 120°，形成平面六角网。相邻碳层之间的作用与层内共价键不同，因此能辨认出一层层的结构。',
  expected:'A 为金刚石，数到 4 个直接相连的邻居，四个邻居不共面。B 为石墨，数到 3 个直接成键邻居，都与中心碳共面。邻层中看上去靠近中心的碳不应多算。',
  limit:'模型只截取理想晶体中的一小部分，外围原子的连接有截断。请固定使用内部标亮的碳计数。两种颜色区分观察位置，所有球都代表碳原子。',
  source:['OpenStax · Chemistry: Atoms First 2e · 10.5 The Solid State of Matter，图 10.43','https://openstax.org/books/chemistry-atoms-first-2e/pages/10-5-the-solid-state-of-matter']
 },
 {
  id:'h-sucrose-dilution',course:'molarity',title:'稀释后等体积溶液中的溶质变化',
  question:'把同一份糖水从 2 L 稀释至 3 L，各取 100 mL 比较，取出的蔗糖减少了多少？',
  step:2,a:[6,2],b:[6,3],
  observe:'让蔗糖总量保持为 6 mmol，先读 2 L 溶液的浓度，再把溶液总体积改成 3 L。对照左边计数珠的总数和右侧浓度柱的高度，分别推算 0.100 L 均匀溶液中的蔗糖量。',
  explain:'稀释时溶质没有损失，总物质的量 n 不变。稀释前后均有 cV = n，因此浓度比等于两次总体积之比的倒数。均匀溶液中取样体积 V样 相同时，样品中的蔗糖量 cV样 就与浓度成正比。总体积增至 1.5 倍，等体积样品中的蔗糖量降至原来的 2/3。',
  expected:'A 的浓度为 3 mmol/L，每 100 mL 含 0.30 mmol 蔗糖。B 为 2 mmol/L，每 100 mL 含 0.20 mmol，少了 0.10 mmol。两次用浓度乘整份溶液体积均得 6 mmol。',
  limit:'100 mL 取样量由读数推算，模型不会实际抽走样品。总体积是配成后溶液的体积。假定同温、混合均匀，计数珠只表示总量，不能靠数局部珠子来测浓度。',
  source:['OpenStax · Chemistry 2e · 3.3 Molarity，Dilution of Solutions','https://openstax.org/books/chemistry-2e/pages/3-3-molarity']
 },
 {
  id:'h-respiration-element-tally',course:'respiration',title:'有氧呼吸总式中的碳与氧分别怎样配平',
  question:'两个葡萄糖分子完全氧化，产物里的碳原子都能在二氧化碳中数到，氧原子也能吗？',
  step:2,a:[2,1],b:[2,3],
  observe:'固定 2 个葡萄糖分子。先选 1 号元素碳，再选 3 号元素氧。按右边两块计数板分开记录二氧化碳和水里的原子数，然后回到左边，比较反应物中的同种原子总数。',
  explain:'把葡萄糖完全氧化的净总式各项系数乘 2，得到 2C₆H₁₂O₆ + 12O₂ → 12CO₂ + 12H₂O。分子前的系数说明有几个分子，元素下标说明每个分子含有几个这种原子。水中没有碳，因此核对碳只看二氧化碳就够了。两种产物都含氧，核对氧时必须把两份计数加在一起。',
  expected:'A 的产物中有 12+0 = 12 个碳原子，与葡萄糖中的 12 个相同。B 的产物中有 24+12 = 36 个氧原子，反应物中葡萄糖提供 12 个，氧气提供 24 个，也合计 36 个。',
  limit:'两次只改变核对的元素，反应规模不变。计数板检查净反应的元素守恒，不能据此把某个反应物中的氧原子逐一对应到具体产物。',
  source:['巴尔的摩县社区学院 · Aerobic Respiration，葡萄糖氧化总式','https://cwoer.ccbcmd.edu/science/microbiology/Biology%20Tutorials/cellresp/aerresp.html']
 },
 {
  id:'h-thylakoid-granum',course:'chloroplast',title:'从单个类囊体辨认整座基粒',
  question:'叶绿体剖面中，一个扁囊的膜与一整摞扁囊是什么关系？哪一个结构称为基粒？',
  step:2,a:[2],b:[3],
  observe:'选择 2 号结构，找到小金圈标出的扁囊上缘，观察它抬起时露出的间隙。切到 3 号结构，找出大金圈移到了哪一摞。分别记下两次金色标签的文字，再从侧面数一数两个位置各有几层扁囊。',
  explain:'类囊体是由膜围成的扁囊。膜上有参与光反应的色素和蛋白质。多个类囊体像一叠圆盘那样排列，堆叠的区域称为基粒。观察单个扁囊时，可以辨认膜的位置。观察整摞时，要看相邻扁囊怎样叠在一起。包围这些结构的叶绿体基质与扁囊内部的空间彼此有膜分隔。',
  expected:'A 的小金圈标出“类囊体膜”，指向一摞 7 层扁囊中最上面一层的边缘。B 的大金圈移到右侧，标出“基粒”，这一摞有 5 层。两摞原本就同时存在，切换时改变了标注的位置和范围。',
  limit:'这是同一剖面上的结构对照。扁囊的抬起动作帮助辨认边界，不能当作光合作用时的真实运动。5 层仅是选中这摞的模型计数，真实基粒的层数会变化。',
  source:['OpenStax · Biology 2e · 8.1 Overview of Photosynthesis，图 8.6','https://openstax.org/books/biology-2e/pages/8-1-overview-of-photosynthesis']
 },
 {
  id:'h-trophic-energy-target',course:'ecosystem',title:'从捕食者的能量目标倒推第一段传递效率',
  question:'若捕食者的净生产量要达到 300 kJ，植物到植食动物的传递效率至少要有多高？',
  step:2,a:[10,20],b:[20,20],
  observe:'让植物的净生产量维持 10000 kJ，植食动物到捕食者的效率保持为 20%。第一段效率依次设为 10% 和 20%，读出两级消费者各自的能量。先判断哪组达标，再反推刚好达到目标的条件。',
  explain:'第二段效率为 20%，意味着植食动物每形成 100 kJ 的净生产量，捕食者形成 20 kJ。要让捕食者达到 300 kJ，植食动物就需要形成 300÷0.20 = 1500 kJ。再将这一数值除以植物的 10000 kJ，得到第一段所需的最低效率。倒推时要逐级还原每个百分数所对应的基数。',
  expected:'A 的植食动物为 1000 kJ，捕食者为 200 kJ，少 100 kJ。B 分别为 2000 kJ 和 400 kJ，多 100 kJ。最低效率为 1500÷10000 = 15%，可把第一段调到 15% 复核。',
  limit:'比较同一范围、同一时期内各营养级净生产量所含的能量。三层台只说明食物链次序。模型给定的效率与 300 kJ 目标仅用于计算，不代表实际物种的固定需求。',
  source:['OpenStax · Biology 2e · 46.2 Energy Flow through Ecosystems，营养级传递效率','https://openstax.org/books/biology-2e/pages/46-2-energy-flow-through-ecosystems']
 },
 {
  id:'h-understory-light-gain',course:'canopy',title:'灌木层透光率增加后林下能多得多少光',
  question:'灌木层透光率增加 50 个百分点，地面收到的光会增加林冠上方入射光的 50% 吗？',
  step:2,a:[40,30],b:[40,80],
  observe:'将上层树冠透光率固定为 40%，依次把下层灌木的透光率设为 30% 和 80%。从上到下记录三块面板的光量。用层间光量减去林下光量，比较下层未透过的份数。',
  explain:'林冠上方有 100 份光，穿过上层之后只有 40 份抵达灌木层。下层透光率的分母是这 40 份。下层透光率每提高 10 个百分点，地面就多收到 40×0.10 = 4 份光。提高 50 个百分点，地面能多得到 20 份。即使下层完全透光，地面也至多收到到达这一层的 40 份。',
  expected:'上方和层间的读数始终为 100、40。A 的林下光量为 12 份，灌木层未透过 28 份。B 的林下光量为 32 份，未透过 8 份。地面多收到 20 份，相当于上方入射光的 20%。',
  limit:'这里只跟踪同一面积内自上而下的光，忽略侧向入光与多次散射。未透过的光可能被吸收，也可能被反射，不能将其全部算成光合作用利用的光。',
  source:['美国林务局 · Advances in understanding canopy development in forest trees，第 3 章','https://research.fs.usda.gov/download/treesearch/59369.pdf#page=13']
 }
]
