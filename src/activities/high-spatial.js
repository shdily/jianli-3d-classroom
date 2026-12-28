const right=['OpenStax《Precalculus 2e》5.4 · 直角三角形的三角比及应用','https://openstax.org/books/precalculus-2e/pages/5-4-right-triangle-trigonometry']
const arcs=['OpenStax《Precalculus 2e》5.1 · 弧度与弧长','https://openstax.org/books/precalculus-2e/pages/5-1-angles']
const dots=['OpenStax《Calculus Volume 3》2.3 · 点积、夹角与正交投影','https://openstax.org/books/calculus-volume-3/pages/2-3-the-dot-product']
const rotation=['西北大学《Modern Robotics》3.2.1 下 · 旋转向量与坐标系','https://modernrobotics.northwestern.edu/nu-gm-book-resource/3-2-1-rotation-matrices-part-2-of-2/']

export const activities=[
 {
  id:'h-fold-tangent-roller',course:'dihedral',title:'折页夹住圆棒时切点会不会越过页边',
  question:'圆棒半径为 1 cm，轴线与折痕平行。把它放在两页之间，想让它同时与两张纸的内面相切，两档张角都能做到吗？',
  step:1,a:[3,30],b:[3,90],
  observe:'沿折痕看，把两页描成从 O 出发、长 3 cm 的两条线段。在纸上沿角平分线找圆心 C，过 C 向固定页作垂线，记垂足为 T。按屏幕上的张角算 OT，再把切点标回线段上。',
  explain:'相切时，圆心到两页所在直线的距离都等于半径，因此位于内角平分线上。直角三角形 OCT 中，CT＝1 cm，∠COT 是张角的一半，所以 OT＝CT÷tan(θ/2)。还要检查两段纸是否真的延伸到了切点。',
  expected:'A 中 OT＝1÷tan15°≈3.73 cm，超过页宽约 0.73 cm。B 中 OT＝1÷tan45°＝1 cm，两处切点都落在纸内。张角增大，切点向折痕靠近。',
  limit:'圆棒由纸上截面代替。只考察两处光滑相切，忽略纸厚、铰链和重力，页边抵住圆棒是另一种接触。',
  source:right
 },
 {
  id:'h-fold-midpoint-track',course:'dihedral',title:'连接页边的红线中点沿什么轨迹移动',
  question:'固定 OA，只转动 OB。红线 AB 的中点 M 到折痕 O 的距离在变，能找到一个与 M 保持定距的固定点吗？',
  step:3,a:[4,60],b:[4,90],
  observe:'找到连接 O 和红线中点的细杆。在纸上令 O 为原点，OA 沿横轴，标出 OA 的中点 C。记录两次 AB，先用勾股定理比较 OM，再按张角画出 B 和 M，量一量 CM。',
  explain:'在三角形 OAB 中，C 和 M 分别平分 OA、AB。连接两个中点得到的线段平行于 OB，长为 OB 的一半。也可从 A 出发，把 O 和 B 到 A 的距离同时缩成一半，原来的 OB 就映到 CM。',
  expected:'A 的 AB＝4 cm，OM＝2√3 cm。B 的 AB≈5.66 cm，OM＝2√2 cm。两次 CM 都是 2 cm，方向随 OB 改变。M 落在以 C 为圆心、半径 2 cm 的同一段圆弧上。',
  limit:'固定页宽和 OA 的位置才能保持圆心与半径。模型只开放 30° 至 150°，可到达的中点只覆盖部分圆弧。',
  source:['OpenStax《Calculus Volume 3》2.2 · 空间向量、加法与数乘','https://openstax.org/books/calculus-volume-3/pages/2-2-vectors-in-three-dimensions']
 },
 {
  id:'h-fold-edge-travel',course:'dihedral',title:'用红线长度估计页边转过的路程会漏掉多少',
  question:'设活动页从完全合拢的位置开始翻动。端点 B 走过的路程和屏幕上显示的 AB 相差多少？张角较大时还能沿用小角度下的误差吗？',
  step:3,a:[4,45],b:[4,120],
  observe:'在纸上把起点放在 A，以 O 为圆心、4 cm 为半径，依次按两档张角画出圆弧。抄下红线 AB 的读数。根据圆弧占整圈的比例算出 B 的行程，再逐档减去 AB。',
  explain:'页边到折痕的距离固定，所以 B 走的是圆周的一段。转过 θ 度的行程为 2πr×θ/360，AB 则是圆弧两端之间的弦，长为 2r sin(θ/2)。弦抄了近路，开得越大，弧向外弯出的部分越明显。',
  expected:'A 的弧长为 π cm，弦长约 3.06 cm，少算约 0.08 cm。B 的弧长为 8π/3 cm，弦长约 6.93 cm，少算约 1.45 cm。两档误差不能当作同一常数。',
  limit:'合拢是计算用的零角参考，滑块从 30° 起。只计单向转动。红线上的移动点用来标出弦，页边轨迹需沿圆弧另画。',
  source:arcs
 },
 {
  id:'h-fold-circumcenter',course:'dihedral',title:'同时经过折痕点和两个页边点的圆心何时移到外面',
  question:'在折页的正截面上画一个经过 O、A、B 的圆。张角超过直角后，圆心还在三角形 OAB 内部吗？',
  step:3,a:[3,60],b:[3,105],
  observe:'在正截面图上取红线 AB 的中点 M，沿 OM 画一条射线。再作 OA 的垂直平分线，与射线交于 C。用屏幕上的 AB 计算 OM，并比较 OC 和 OM 的长短。',
  explain:'C 到三个顶点等距。设 D 为 OA 中点，直角三角形 ODC 给出 OC＝1.5÷cos(θ/2)。同时 OM＝√(9−AB²/4)＝3cos(θ/2)。两式相等时 cos²(θ/2)＝1/2，即张角为 90°。此时 AB 恰好是直径。',
  expected:'A 的 AB＝3 cm，OC≈1.73 cm，小于 OM≈2.60 cm，圆心在内部。B 的 AB≈4.76 cm，OC≈2.46 cm，大于 OM≈1.83 cm，圆心越过了红线。',
  limit:'只在垂直折痕的截面内作圆，O、A、B 必须不共线。用张角计算可避免把屏幕上已取近似的弦长再次舍入。',
  source:right
 },
 {
  id:'h-sightline-oblique-bearing',course:'lineplane',title:'偏离投影方向的地面线为何量出更大的角',
  question:'过 O 画一条与 OA 成 60° 的地面射线。如果错把它当作仰角的底边，量出的夹角会比屏幕上的线面角大多少？',
  step:3,a:[3,3],b:[3,4],
  observe:'先看侧面，记录仰角与斜距 OP。再转到俯视，在纸上画出 OA 和与它成 60° 的单位方向 u。把 OA 投到 u 上，比较 OP 与 OA 在这个方向上的投影长度。',
  explain:'竖直分量 AP 在每个水平方向上的投影都为零，所以 OP 沿 u 的投影等于 d cos60°。若夹角为 β，就有 cosβ＝d cos60°/OP。让地面射线转回 OA，投影最大，反余弦给出的夹角最小。',
  expected:'两组沿 u 的投影都是 1.5 m。A 的 OP＝3√2 m，β≈69.30°，比 45° 大约 24.30°。B 的 OP＝5 m，β≈72.54°，比 53.13° 大约 19.41°。',
  limit:'以纸上补画的射线方向为准，按 OP＝√(d²＋h²) 保留精度。若改用无方向的直线，应取两线所成的较小角。',
  source:dots
 },
 {
  id:'h-sightline-floor-reflection',course:'lineplane',title:'在地面哪一点能从镜中看见空中目标',
  question:'在 O 正上方 1 m 处放一台相机。地面只有距 O 为 0.9 至 1.1 m 的一小段铺了平面镜。目标 P 升高后，相机能通过镜面看到它吗？',
  step:2,a:[4,1],b:[4,3],
  observe:'抄下两组高度和水平距离，在纸上画出直角三角形 OAP。把相机向地面下方作对称得到虚点 C，连 CP 交 OA 于 T。先估读 OT，再用相似三角形核对是否落在镜面范围里。',
  explain:'把相机反射到地面下方，连接虚点与目标，折回上方后入射角和反射角相等。由 T 两侧的直角三角形相似，OT 与 TA 之比为相机高度与目标高度之比。两者的水平距离合计 4 m，据此分段。',
  expected:'A 的高度比为 1∶1，OT＝2 m，反射点在镜面以外。B 的高度比为 1∶3，OT＝1 m，恰在镜面中间。目标升高后，反射点反而更靠近相机下方。',
  limit:'地面镜、相机和光线都由纸上作图补入，模型中的橙线只表示 OP。镜面水平，相机与目标当作点，忽略遮挡与镜面厚度。',
  source:['OpenStax《University Physics Volume 3》1.2 · 反射定律','https://openstax.org/books/university-physics-volume-3/pages/1-2-the-law-of-reflection']
 },
 {
  id:'h-sightline-angle-bias',course:'lineplane',title:'测角仪偏高一度会把高度多算多少',
  question:'同一架无人机悬停在 2 m 高处。测角仪每次都多报 1°，换到远处观测，计算出的高度误差会变小吗？',
  step:3,a:[2,2],b:[6,2],
  observe:'记下两档的水平距离和仰角。计算器切到角度制，先用 arctan(2/d) 得到未舍入的仰角 θ，再算 d tan(θ＋1°)。把结果减去真实高度，换成厘米比较。',
  explain:'在地面距离已知时，高度等于距离乘仰角的正切。令 t＝tan1°，用正切和角公式可把多报的高度写成 (d²＋h²)t/(d−ht)。测角偏差相同，水平距离和原来视线的陡峭程度都会影响结果。',
  expected:'A 的仰角是 45°，高度被算成约 2.071 m，多约 7.1 cm。B 的仰角约 18.43°，高度被算成约 2.117 m，多约 11.7 cm。这两个站位中远处误差更大。',
  limit:'只改变水平距离，假设距离读数准确且仰角加偏差后仍小于 90°。不能据此推断站得越近总越好，接近竖直时正切值也会急剧变化。',
  source:['OpenStax《Precalculus 2e》7.2 · 三角函数的和角与差角公式','https://openstax.org/books/precalculus-2e/pages/7-2-sum-and-difference-identities']
 },
 {
  id:'h-sightline-ramp',course:'lineplane',title:'改用斜坡作基准时仰角的正切怎样换算',
  question:'从 O 向 A 方向画一条每水平前进 3 m 就升高 1 m 的坡线。视线相对这条坡线的仰角，能直接用两条线的斜率相减求正切吗？',
  step:2,a:[3,2],b:[3,3],
  observe:'在纸上沿 AP 从 A 向上标出 1 m 处的点 Q。画出坡线 OQ，分别抄下 OP 的正切读数。比较两种算法，一种先减斜率，另一种先把斜率换成角度，作差后再取正切。',
  explain:'设 OP 和 OQ 相对水平线的角分别为 θ、δ。它们的差角正切是 (tanθ−tanδ)/(1＋tanθ tanδ)。直接相减漏掉了分母，因为换到坡面方向后，垂直和水平这两条参考轴都转了。',
  expected:'A 的两条斜率为 2/3 和 1/3，差角正切是 3/11，约 0.273。B 的两条斜率为 1 和 1/3，差角正切为 1/2。直接相减给出的 1/3 和 2/3 都偏大。',
  limit:'坡线与视线在同一个竖直平面内，坡面沿横向保持水平。若无人机偏离坡向，要先求它在斜面上的正投影。',
  source:['OpenStax《Precalculus 2e》7.2 · 正切的差角公式','https://openstax.org/books/precalculus-2e/pages/7-2-sum-and-difference-identities']
 },
 {
  id:'h-attitude-plan-area',course:'attitude',title:'从正上方看，机身平板占地多少',
  question:'把一块面积为 24 dm² 的矩形平板固定在机身平面内。机头保持上仰 30°，增加横滚后，竖直光线投下的影子会缩小多少？',
  step:3,a:[30,0],b:[30,20],
  observe:'先看机身法线与世界竖直线的夹角，再转到俯视，想象由机头和横轴方向围成的小矩形。抄下两次倾角，用两档俯仰、横滚的余弦乘积求投影面积，最后作差。',
  explain:'平板两条邻边的向量叉积垂直于板面，长度等于矩形面积。取叉积的竖直分量，得到两条边在水平面上的投影所围的有向面积。这里法线向上，因此影子面积等于原面积乘总倾角的余弦。',
  expected:'A 的倾角为 30°，影子面积是 24cos30°≈20.78 dm²。B 的倾角约 35.53°，面积是 24cos30°cos20°≈19.53 dm²。按未舍入值相减，缩小约 1.25 dm²。',
  limit:'平板是附加的几何假设。用平行光作正投影，屏幕上的透视图和机翼本身的轮廓都不能直接当作这块板的投影。',
  source:['OpenStax《Calculus Volume 3》2.4 · 叉积与平行四边形面积','https://openstax.org/books/calculus-volume-3/pages/2-4-the-cross-product']
 },
 {
  id:'h-attitude-normal-bearing',course:'attitude',title:'从俯视图辨认机顶天线向哪边偏',
  question:'长 1 m 的天线沿机身上方法线安装。机头一直上仰 15°，从负横滚换成正横滚，天线尖端的水平投影在哪个方向越过了底座？',
  step:2,a:[15,-20],b:[15,25],
  observe:'记住未转动时的机头方向为世界坐标的正 Z 方向，横轴正端为正 X 方向。切换条件，先看橙色端升降，再从上方看法线偏向。以底座为原点，在纸上标出尖端的 X、Z 坐标。',
  explain:'俯仰 θ 后，暂时的朝上单位向量在竖直和前向上的分量是 cosθ、−sinθ。横滚 φ 让法线向横轴负端转去，保留原向量的 cosφ 倍，另添 −sinφ 的横向分量。因此尖端 X＝−sinφ，Z＝−sinθ cosφ，长度单位为米。',
  expected:'A 的橙色端降低，尖端水平坐标约为 (0.342，−0.243) m。B 的橙色端抬高，坐标约为 (−0.423，−0.235) m。横向坐标变号，前后方向上两次都偏向机尾。',
  limit:'只借用模型的方向，箭头绘制长度不代表 1 m。坐标轴固定在世界中，若随飞行器转动，读到的分量会完全不同。',
  source:rotation
 },
 {
  id:'h-attitude-normal-turn',course:'attitude',title:'机头转过三十度，机身法线也转过三十度吗',
  question:'保持横滚 30°，把俯仰从 0° 调到 30°。两次机身法线彼此的夹角，是总倾角读数之差、俯仰的变化量，还是第三个数？',
  step:3,a:[0,30],b:[30,30],
  observe:'保持观察方向不变，在纸上分别记下两次总倾角。把世界横轴正方向取为 X，竖直取为 Y，初始机头取为 Z。记下两根单位法线相同的 X 分量，再求其余两分量的点积。',
  explain:'横滚固定为 30°，两根法线的 X 分量都为 −sin30°。它们在 YZ 平面内的投影各长 cos30°，投影夹角正好为俯仰变化量 30°。故两根法线夹角的余弦等于 sin²30°＋cos²30°cos30°。',
  expected:'屏幕上总倾角从 30° 到约 41.41°，相差约 11.41°。两根法线的点积约为 0.8995，反余弦得到约 25.91°。它比倾角之差大，却比机头转过的 30° 小。',
  limit:'比较的是两个方向的空间夹角。只有两根法线和竖直方向落在同一平面且在竖直线同侧时，才能直接相减求夹角。',
  source:dots
 },
 {
  id:'h-attitude-corner-lift',course:'attitude',title:'右前角的标记能否与机身中心等高',
  question:'从机身中心沿机头方向走 1 m，再沿横轴正方向走 1 m，标记这个角点。机头上仰 20° 时，负横滚 15° 已经足以让角点降到中心下方吗？',
  step:2,a:[20,-15],b:[20,20],
  observe:'按两支箭头在纸上画平行四边形，用对角线表示中心到角点。分别算出沿机头、沿横轴走这两段带来的高度变化，保留正负号后相加。再试着估计横滚要调到哪两档之间才能正好抵消。',
  explain:'沿机头走 1 m 升高 sin20° 米。横轴绕已上仰的机头旋转，它获得的竖直分量是 cos20°sinφ。两段高度相加为零要求 sinφ＝−tan20°。这个条件同时考虑了机头倾斜对横轴升降的限制。',
  expected:'A 的高度变化约为 0.342−0.243＝0.099 m，仍在上方。B 约为 0.342＋0.321＝0.663 m。解出等高时 φ≈−21.34°，夹在 −25° 与 −20° 两档之间。',
  limit:'标记是纸上的理想角点，横轴正端由橙色箭头确定。模型按 5° 逐档调节，只能验证相邻档位的高低关系。',
  source:rotation
 },
 {
  id:'h-sphere-cap-slicing',course:'spherecut',title:'用等高截面拼出球顶小帽的体积',
  question:'半径 5 cm 的球被水平切开。上面那块球冠的高度从 3 cm 降到 1 cm，体积也变成原来的三分之一吗？',
  step:3,a:[5,2],b:[5,4],
  observe:'用 5 减去屏幕给出的球心距面 d，得到球冠高度。在纸上画半径 5 cm、高 5 cm 的圆柱，从底面中心到上底圆周挖去圆锥。用两档截面积核对，圆柱剩余部分在相同高度的面积是否与球相等。',
  explain:'从球心平面量起，高 z 处的球截面积是 π(25−z²)。辅助圆锥高与底半径相等，圆柱在此处留下的圆环面积也为 π(25−z²)。逐层面积相等，体积就相等。因此球冠体积等于高 5−d 的柱体体积减去两个相似圆锥的体积差，即 25π(5−d)−π(125−d³)/3。',
  expected:'A、B 的截面积分别是 21π 和 9π cm²。代入 d＝2、4，球冠体积分别为 36π 和 14π/3 cm³。B 只占 A 的 7/54，约 13.0%。越接近顶端，每层能留下的面积越小。',
  limit:'圆柱和圆锥是辅助作图。两档截面积用来检查算式，逐层等面积的论证需要覆盖 d 到 5 之间的每一个高度。',
  source:['OpenStax《Calculus Volume 1》6.2 · 截面法及球冠体积练习','https://openstax.org/books/calculus-volume-1/pages/6-2-determining-volumes-by-slicing']
 },
 {
  id:'h-sphere-hollow-section',course:'spherecut',title:'切开空心球，截面上的孔何时消失',
  question:'在半径 6 cm 的球心挖出半径 2 cm 的同心球形空腔。向上移动切面，材料的截面积会从一开始就缩小吗？',
  step:3,a:[6,1],b:[6,3],
  observe:'先记录模型给出的完整圆面面积。在纸上画同心内球，逐档比较 d 与内半径。若切到内球，沿用同一勾股关系求孔的面积并扣掉。再用中间的 d＝2 cm 检查两段算式能否衔接。',
  explain:'d 小于 2 时，材料截面积为 π(36−d²)−π(4−d²)＝32π，两个圆面同时损失的部分恰好抵消。d 达到 2 时内球与切面只相切于一点，再上移就没有孔可扣，材料面积跟随完整圆面减小。',
  expected:'A 的外圆面积为 35π cm²，减掉孔的 3π cm² 后剩 32π cm²。d＝2 时仍为 32π cm²。B 的圆面为 27π cm²，整片都是材料。截面先保持等面积，再开始减小。',
  limit:'模型画出外球，内球由纸上补画。两球必须同心，空腔偏向一侧时要分别计算两个球心到切面的距离。',
  source:['OpenStax《Calculus Volume 3》2.2 · 空间距离和球面方程','https://openstax.org/books/calculus-volume-3/pages/2-2-vectors-in-three-dimensions']
 },
 {
  id:'h-sphere-tangent-view',course:'spherecut',title:'从球外哪个位置看去，截面圆恰好成为轮廓',
  question:'观察点在球心正上方，向球面发出的切线恰好掠过橙色圆周。截面抬高后，观察点应远离还是靠近球顶？',
  step:2,a:[5,1],b:[5,3],
  observe:'把球心记作 O，截面圆心记作 C，沿橙色圆周运动的小球记作 T。在纸上画过三点的竖直截面，过 T 作 OT 的垂线，交向上的 OC 延长线于 E。用模型中 r 的平方和 d 计算 CE。',
  explain:'球面切线 ET 垂直半径 OT。直角三角形 OTE 中，TC 是斜边 OE 上的高，两侧的小直角三角形相似，于是 TC²＝OC×CE。代入 TC²＝R²−d² 得 OE＝d＋(R²−d²)/d＝R²/d。绕轴转一圈，每个圆周点都满足同一个条件。',
  expected:'A 的 r²＝24 cm²，OE＝25 cm，观察点比球顶高 20 cm。B 的 r²＝16 cm²，OE＝25/3 cm，比球顶高约 3.33 cm。橙色圆周抬得越高，观察点反而离球顶越近。',
  limit:'这里讨论从单个点发出的视线，E 由纸上作图得到。d＝0 时切线平行于轴线，没有有限的交点，不能代入除法。',
  source:right
 },
 {
  id:'h-sphere-square-aperture',course:'spherecut',title:'圆形截面中央能否放下正方形薄片',
  question:'半径 8 cm 的球内有一块边长 10 cm 的正方形薄片，片心在竖直轴上。保持薄片水平向上平移，最高能到球心上方多少厘米？',
  step:2,a:[8,2],b:[8,4],
  observe:'把镜头转到上方，在纸上把正方形中心与橙色圆心重合。连接薄片中心与一个顶点，算出这段距离的平方。抄下两档半径根号里的数，先比较平方，判断哪一档会碰壁。',
  explain:'正方形四个顶点离片心最远。中心到顶点的距离平方等于 5²＋5²＝50。四个顶点都在圆内或圆周上，连接它们的各边和内部也都在圆内。于是要求 64−d²≥50，临界位置满足 d²＝14。',
  expected:'A 的 r²＝60 cm²，大于 50 cm²，能放下。B 的 r²＝48 cm²，小于 50 cm²，四角都会伸出。最高位置 d＝√14 cm，约 3.74 cm，模型里能放下的最高整数档是 3 cm。',
  limit:'薄片为无厚度的辅助图形，允许四角恰好接触球面。若只比较边长与直径，会漏掉先碰壁的四个角。',
  source:['OpenStax《Calculus Volume 3》2.2 · 空间中两点的距离与球面','https://openstax.org/books/calculus-volume-3/pages/2-2-vectors-in-three-dimensions']
 }
]
