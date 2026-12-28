// Each pair changes one physical quantity. Use the lesson's displayed units.
const physics=(volume,page,name)=>[
 'OpenStax · University Physics '+volume+' · '+name,
 'https://openstax.org/books/university-physics-volume-'+volume+'/pages/'+page
]

export const activities=[
 {
  id:'h-complementary-launches',course:'projectile',title:'互余仰角的射程与腾空时间',
  question:'两次长传的初速相同，一次低平、一次高吊，能落在同一个位置吗？',
  step:3,a:[20,30],b:[20,60],
  observe:'让球以 20 m/s 分别从 30° 和 60° 抛出。先根据轨迹猜哪次更远，再记录两次射程。用前面步骤给出的水平分速度和飞行时间复核乘积。',
  explain:'把初速度分成水平和竖直两个分量。水平速度 v cos θ 决定每秒前进多少，竖直速度 v sin θ 决定多久落回出发高度。上升用时 v sin θ/g，下降同样久。相乘得射程 R = 2v² sin θ cos θ/g。换成互余角，两项正弦和余弦交换位置，乘积保持不变。最高点由竖直分速度的平方决定，仍会改变。',
  expected:'A、B 的射程都约为 35.35 m。A 的飞行时间约 2.04 s，最高约 5.10 m。B 用时约 3.53 s，最高约 15.31 m。高吊多出的时间恰好补偿了水平速度的减少。',
  limit:'起点和落点等高，忽略空气阻力与自旋，g 取 9.8 m/s²。两段播放都按各自全程缩放，不能用播放时长测飞行时间。',
  source:physics(1,'4-3-projectile-motion','4.3 Projectile Motion')
 },
 {
  id:'h-incline-inertia',course:'incline',title:'光滑斜面上质量与加速度的关系',
  question:'同一斜面上的物体质量变为原来的四倍，沿坡下滑的加速度会怎样变化？',
  step:3,a:[30,1],b:[30,4],
  observe:'把倾角固定为 30°，分别读出 1 kg 和 4 kg 滑块的加速度。再计算各自沿坡的重力分量，比较“沿坡合力 ÷ 质量”的结果。',
  explain:'沿着坡面和垂直于坡面选轴。支持力平衡垂直坡面的重力分量，留下沿坡向下的 mg sin θ。牛顿第二定律给出 ma = mg sin θ。质量增大时，推动滑块的沿坡合力和衡量惯性的质量按相同比例增加，除以 m 后只剩 g sin θ。重力的两个分量已经代表原来的重力，画受力图时不要再多加一次重力。',
  expected:'A 的沿坡合力为 4.9 N，B 为 19.6 N。4.9 ÷ 1 和 19.6 ÷ 4 都等于 4.9，两组的加速度均为 4.9 m/s²。',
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
 }
]
