// Each lesson is a pure function of a small, bounded parameter vector.
// The renderer, board, printed exercise and quiz share the same lesson id.
export const catalog = []
export const sources = {
 moe:['教育部 · 义务教育课程方案及课标（2022年版）','https://hudong.moe.gov.cn/srcsite/A26/s8001/202204/t20220420_619921.html'],
 basic:['OpenStax · Prealgebra 第 1、4 章','https://assets.openstax.org/oscms-prodcms/media/documents/Prealgebra-OP_oYhyXVE.pdf'],
 geom:['OpenStax · 平面图形与立体的度量 §9','https://openstax.org/books/prealgebra/pages/9-key-concepts'],
 pyth:['OpenStax · 直角三角形 §9.3','https://openstax.org/books/prealgebra/pages/9-3-use-properties-of-angles-triangles-and-the-pythagorean-theorem'],
 line:['OpenStax · 直线方程','https://openstax.org/books/algebra-1/pages/4-7-3-writing-linear-equations'],
 quad:['OpenStax · 二次函数 §5.1','https://openstax.org/books/college-algebra-2e/pages/5-1-quadratic-functions'],
 lever:['OpenStax · 力矩与静力平衡 §9','https://openstax.org/books/college-physics-2e/pages/9-section-summary'],
 optics:['OpenStax · 反射与折射 §16','https://openstax.org/books/physics/pages/16-section-summary'],
 ohm:['OpenStax · 欧姆定律 §19.1','https://openstax.org/books/physics/pages/19-1-ohms-law'],
 series:['OpenStax · 串并联电阻 §10.2','https://openstax.org/books/university-physics-volume-2/pages/10-2-resistors-in-series-and-parallel'],
 buoy:['OpenStax · 阿基米德原理 §14.4','https://openstax.org/books/university-physics-volume-1/pages/14-4-archimedes-principle-and-buoyancy'],
 speed:['OpenStax · 运动与速度 §2','https://openstax.org/books/physics/pages/2-key-equations'],
 cells:['OpenStax · 真核细胞 §3.3','https://openstax.org/books/concepts-biology/pages/3-3-eukaryotic-cells'],
 lungs:['美国国立心肺血液研究所 · 呼吸系统','https://www.nhlbi.nih.gov/health/lungs/respiratory-system'],
 molecule:['OpenStax · 分子结构 §7.6','https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity'],
 reaction:['美国化学会 · 水的电解（原理）','https://highschoolenergy.acs.org/how-do-we-use-energy/electrolysis-of-water.html'],
 earth:['NASA Space Place · 一天有多长','https://spaceplace.nasa.gov/days/en/'],
 moon:['NASA Science · 月相','https://science.nasa.gov/moon/moon-phases/']
}
export const p=(label,value,min,max,unit='',step=1)=>({label,value,min,max,unit,step})
const r=p('半径 r',3,1,8,'cm'), h=p('高 h',5,1,12,'cm')
export const round=n=>+n.toFixed(2)
export const equal=n=>Math.abs(round(n)-n)<1e-9?'=':'≈'
const coefficient=k=>k===1?'':k===-1?'−':String(k)
const signed=n=>n<0?' − '+(-n):n?' + '+n:''
export const add=(id,subject,grade,title,params,ref,limit,render,quiz)=>{
 const build=(values=params.map(p=>p.value))=>{
  const [question,...steps]=render(...values)
  return {question,steps:steps.map(([title,body,formula])=>({title,body,formula}))}
 }
 catalog.push({id,subject,grade,title,params,ref,limit,build,quiz,version:'0.1.0'})
}
const math=(id,grade,...rest)=>add(id,'数学',grade,...rest)
const phys=(id,grade,...rest)=>add(id,'物理',grade,...rest)
const bio=(id,...rest)=>add(id,'生物',7,...rest)
const chem=(id,...rest)=>add(id,'化学',9,...rest)
math('cylinder',6,'圆柱的体积',[r,h],'geom','直圆柱。分层时各层等厚，演示间隙不计入高度。结果保留 π，近似值四舍五入到百分位。',(r,h)=>[
 `一个圆柱的底面半径是 ${r} cm，高是 ${h} cm。它的体积是多少立方厘米？`,
 ['找出底面和高','从圆心到圆周的橙色线段是半径。两个底面之间的垂直距离就是高。',`r = ${r} cm　 h = ${h} cm`],
 ['求出底面积','从上面看，底面是一个圆。用圆周率乘半径的平方，算出这一层的面积。',`S = π × ${r}² = ${r*r}π cm²`],
 ['把底面沿高叠起来',`把圆柱分成 ${h} 个厚 1 厘米的薄层。层间空隙只为看清结构。每层的底面积都相同，合拢后高度为 ${h} 厘米。`,`V = S × h = ${r*r}π × ${h} cm³`],
 ['计算并检查单位',`底面积乘高，平方厘米乘厘米就得到立方厘米。保留圆周率时，体积是 ${r*r*h}π 立方厘米。`,`V = ${r*r*h}π ≈ ${round(Math.PI*r*r*h)} cm³`]
],['半径扩大为原来的 2 倍，高不变，体积会变为几倍？',['2 倍','4 倍','8 倍'],1,'半径要平方。底面积变为 4 倍，高不变，体积也变为 4 倍。'])
math('place',1,'十个一是一十',[p('积木数',24,10,49,'块')],'basic','只演示两位正整数，每块代表一个一。',n=>[
 `桌上有 ${n} 块积木。把十块放成一排，可以放满几排，还剩几块？`,
 ['先按个数','每块大小相同的积木都记作一个一。',`${n} 个一`],
 ['每十个放一排','从左往右数。每满十个就合成一个十。','10 个一 = 1 个十'],
 ['数整排和零头',`整排有 ${Math.floor(n/10)} 排，另外还有 ${n%10} 块。`,`${Math.floor(n/10)} 个十和 ${n%10} 个一`],
 ['读出两位数','左边写十位，右边写个位。刚好数完时，个位要写零。',`${n-n%10} + ${n%10} = ${n}`]
],['3 个十和 5 个一合起来是多少？',['8','53','35'],2,'3 个十就是 30，加上 5 等于 35。'])
math('array',2,'乘法与点阵',[p('排数',3,2,7,'排'),p('每排',5,2,8,'个')],'basic','每排个数相等。小球是计数物。',(a,b)=>[
 `每排有 ${b} 颗珠子，共有 ${a} 排。一共有多少颗？`,
 ['看清每一排','先数其中一排，从第一颗数到最后一颗。',`每排 ${b} 颗`],
 ['找相同的加数','每一排都有同样多的珠子，可以用连加来数。',Array(a).fill(b).join(' + ')],
 ['写成乘法',`${a} 个 ${b} 相加，结果是 ${a*b}。`,`${a} × ${b} = ${a*b}`],
 ['换个方向数',`竖着看有 ${b} 列，每列 ${a} 颗。数的是同一组珠子，所以交换两个因数，总数不变。`,`${b} × ${a} = ${a*b}`]
],['4 排珠子，每排 6 颗，共有多少颗？',['24 颗','10 颗','18 颗'],0,'4 个 6 相加，得到 24。'])
math('fraction',3,'分数与等分',[p('等分数',8,2,12,'份'),p('选取份数',3,1,12,'份')],'basic','同一整体等分。选取份数以等分数为上限。',(n,k)=>[
 `把一个圆饼平均分成 ${n} 份，取其中 ${k} 份。取出的部分占整个圆饼的几分之几？`,
 ['确定一个整体','把整个圆饼看作一个整体。','整体 = 1'],
 ['分成同样大的份',`圆心角相等的这些扇形一样大。每一份是整个饼的 ${n} 分之一。`,`1 ÷ ${n} = 1/${n}`],
 ['数一数橙色部分','分母记录一共平分成多少份，分子记录取出几份。',`取出 ${k} 份，占整个饼的 ${k}/${n}`],
 ['合起来检查',k===n?`全部 ${n} 份都选中了。分子与分母相等，表示一个整体，剩下 0 份。`:`剩下 ${n-k} 份。把它和取出的 ${k} 份合起来，正好又是一个整体。`,`${k}/${n} + ${n-k}/${n} = 1`]
],['平均分成 5 份，取 2 份，用哪个分数表示？',['5/2','2/5','1/5'],1,'分母是等分的总份数 5，分子是取出的份数 2。'])
math('angle',4,'角的度量',[p('角度',65,5,180,'°',5)],'geom','只讨论大于 0° 且不超过 180° 的角。',a=>[
 `一条射线绕端点转过 ${a}°。这是哪一类角？`,
 ['对准顶点','把量角器中心放在两条射线的共同端点上。','中心 ↔ 顶点'],
 ['找到零刻度','把起始边贴着零刻度线，沿转动方向读数。','起始边 0°'],
 ['读出张开的大小','角的大小由张开的程度决定，和画出的边长无关。',`转过 ${a}°`],
 ['与直角对比','小于直角的是锐角。大于直角而小于平角的是钝角。',`${a}° · ${a<90?'锐角':a===90?'直角':a<180?'钝角':'平角'}`]
],['把一个角的两边都延长，角的大小怎样变化？',['变小','变大','不变'],2,'延长两边没有改变它们张开的程度。'])
math('box',5,'长方体的体积',[p('长',4,1,9,'cm'),p('宽',3,1,7,'cm'),p('高',3,1,7,'cm')],'geom','每个小正方体棱长 1 cm，排列不留空隙。',(a,b,c)=>[
 `长方体长 ${a} cm、宽 ${b} cm、高 ${c} cm，体积是多少立方厘米？`,
 ['选好体积单位','用棱长一厘米的小正方体来量。','1 cm × 1 cm × 1 cm = 1 cm³'],
 ['铺满第一层',`每排放 ${a} 个，铺满 ${b} 排，底层共有 ${a*b} 个。`,`${a} × ${b} = ${a*b}`],
 ['沿高叠放','高有几厘米，就可以叠放几层这样的小正方体。',`共 ${c} 层`],
 ['数出总个数','每层个数乘层数，数出的就是体积单位的个数。',`V = ${a} × ${b} × ${c} = ${a*b*c} cm³`]
],['一个棱长 3 cm 的正方体，体积是多少？',['9 cm³','27 cm³','18 cm³'],1,'3 × 3 × 3 等于 27，单位是立方厘米。'])
math('net',5,'正方体展开图',[p('棱长',3,1,8,'cm'),p('折起角度',55,0,90,'°',5)],'geom','展示一种无重叠的展开图。设面板无厚度，图中边缝只作区分。',(a,t)=>[
 `棱长为 ${a} cm 的正方体，展开后六个面的总面积是多少？`,
 ['认出六个面','展开得到六个一样大的正方形。','6 个相同的正方形'],
 ['沿公共边翻折','以中间的面为底，邻面沿公共边转动。观察最外面的面如何合在顶部。',`目标折角 ${t}°`],
 ['计算一个面的面积','翻折不改变每一面的边长和面积。',`S₁ = ${a}² = ${a*a} cm²`],
 ['求六面总面积','把一个面的面积乘六。把折角调至九十度，可以检查能否围成立方体。',`S = 6 × ${a*a} = ${6*a*a} cm²`]
],['棱长扩大为原来的 3 倍，表面积变为几倍？',['3 倍','6 倍','9 倍'],2,'每个面两条相邻的边都扩大到 3 倍，面积变为 9 倍。'])
math('circle',6,'圆的面积',[r,p('等分数',16,8,64,'份',8)],'geom','有限份拼接的上下边是弧线，增加份数后才越来越接近长方形。',(r,n)=>[
 `半径为 ${r} cm 的圆，如何通过切分和重排理解面积公式？`,
 ['平均切分',`沿半径把圆平均分成 ${n} 个扇形。`,`每份占 1/${n}`],
 ['交错拼接','让扇形一上一下交错排列。拼接前后所有小块的总面积不变。','总面积保持不变'],
 ['从弧线看长和宽','把份数调大。拼成的形状越来越像长方形，长接近半个圆周长，宽接近半径。',`长 ≈ ${r}π cm　宽 ≈ ${r} cm`],
 ['得到圆的面积','当切分越来越细时，用半个圆周长乘半径就得到圆的面积。',`S = πr² = ${r*r}π cm²`]
],['半径是 4 cm，圆面积是多少？',['16π cm²','8π cm²','4π cm²'],0,'面积等于 π 乘半径的平方。'])
math('cone',6,'圆锥的体积',[r,h],'geom','直圆锥与同底等高的直圆柱比较。体积比是已知定理，虚线勾勒同底等高的比较圆柱，水平截面随高度改变。',(r,h)=>[
 `圆锥的底面半径是 ${r} cm，高是 ${h} cm。它的体积是多少？`,
 ['找到垂直高度','从顶点向底面作垂线，垂线段的长就是高。',`h = ${h} cm`],
 ['配一个圆柱','给圆锥加上一个同底等高的圆柱作比较。',`S = ${r*r}π cm²`],
 ['比较两者体积','根据圆锥体积公式，圆锥的体积等于同底等高圆柱体积的三分之一。','V锥 = V柱 ÷ 3'],
 ['代入并计算','先用底面积乘高，再除以三。',`V = ${r*r*h}π ÷ 3 ≈ ${round(Math.PI*r*r*h/3)} cm³`]
],['要直接用三分之一的关系比较圆锥与圆柱，下面哪个条件足够？',['仅等高','等底面积且等高','仅等底面积'],1,'底面积和高都相等时，两者公式只差一个三分之一。'])
math('pythagoras',8,'勾股定理',[p('直角边 a',3,1,8,'cm'),p('直角边 b',4,1,8,'cm')],'pyth','仅用于直角三角形。三块正方形用于直观对照，数例不能替代一般证明。',(a,b)=>[
 `直角三角形的两条直角边分别长 ${a} cm 和 ${b} cm。斜边有多长？`,
 ['先找直角','直角对面的边是斜边，用 c 表示。另两条边就是直角边。',`a = ${a}　 b = ${b}`],
 ['向外作正方形','以两条直角边为边长分别作正方形，面积等于各自边长的平方。',`a² = ${a*a}　 b² = ${b*b}`],
 ['比较三个面积','根据勾股定理，斜边上正方形的面积等于另外两个正方形面积之和。',`c² = ${a*a} + ${b*b} = ${a*a+b*b}`],
 ['取正的平方根','长度为正，所以取算术平方根。',`c = √${a*a+b*b} ${equal(Math.hypot(a,b))} ${round(Math.hypot(a,b))} cm`]
],['直角边分别长 5 和 12，斜边长多少？',['17','7','13'],2,'两直角边的平方和为 169，算术平方根是 13。'])
math('line',8,'一次函数的图像',[p('系数 k',2,-3,3),p('截距 b',1,-3,3)],'line','k 不为零。图中只显示坐标平面的一部分，网格每格 1 个单位。',(k,b)=>[
 `对一次函数 y = ${coefficient(k)}x${signed(b)}，图像与纵轴交在哪里？它随 x 如何变化？`,
 ['先看纵轴','令横坐标为零，纵坐标就是常数项。',`A (0, ${b})`],
 ['再选一个点','把横坐标换成一，代入计算另一个点的纵坐标。',`B (1, ${k+b})`],
 ['连接两点','经过两个不同点可以确定一条直线。把它向两端延伸。',`y = ${coefficient(k)}x${signed(b)}`],
 ['判断增减',`横坐标每增加一，纵坐标就${k>0?'增加':'减少'} ${Math.abs(k)}。`,`k ${k>0?'>':'<'} 0　函数${k>0?'递增':'递减'}`]
],['y = −2x + 3 的图像与纵轴交于哪里？',['(0, 3)','(3, 0)','(0, −2)'],0,'在纵轴上 x 等于 0，代入得到 y 等于 3。'])
math('parabola',9,'抛物线的顶点',[p('水平平移 h',1,-3,3),p('竖直平移 k',-2,-3,3)],'quad','仅演示二次项系数为 1 的二次函数。屏幕会裁去画框外的部分。',(h,k)=>[
 `抛物线 y = (x${signed(-h)})²${signed(k)} 的顶点在哪里？最小值是多少？`,
 ['平方不会小于零','实数的平方总是大于或等于零。',`(x${signed(-h)})² ≥ 0`],
 ['让平方项取零','横坐标取使括号里的数等于零的值。',`x = ${h}`],
 ['读出顶点','这时函数取得最小值，顶点落在对称轴上。',`顶点 (${h}, ${k})`],
 ['观察对称点','在对称轴的两侧，到轴距离相等的点若在抛物线上，它们的纵坐标相等。',`对称轴 x = ${h}　最小值 ${k}`]
],['y = (x + 2)² + 3 的顶点是什么？',['(2, 3)','(−2, 3)','(−2, −3)'],1,'x 等于 −2 时平方项为零，最小值为 3。'])
sources.trig=['OpenStax · 代数与三角学 §8.1 正弦与余弦函数图像','https://openstax.org/books/algebra-and-trigonometry/pages/8-1-graphs-of-the-sine-and-cosine-functions']
export const wheelHeight=(a,t0,t)=>10+a*Math.sin(2*Math.PI*t/t0)
export const sineFormula=([a,t0])=>'h = 10 + '+a+' sin(πt / '+(t0/2)+')'
math('sine',10,'摩天轮上的正弦曲线',[p('转轮半径',6,4,8,'m'),p('每圈用时',40,20,60,'s',10)],'trig','轮心离地 10 m，跟踪座舱中心，忽略座舱大小。起点在最右端，正面看逆时针匀速转动。曲线上的 t 用秒，角以弧度计，h 用米。播放为分段演示，横轴为模型时间。',(a,t0)=>[
 `轮心离地 10 米，半径 ${a} 米。红色座舱从最右端向上出发，每 ${t0} 秒转一圈。它的高度随时间怎样变化？`,
 ['锁定红色座舱','正对转轮观察红色座舱中心。出发时它与轮心等高，经过四分之一圈，它到达最高点。',`h(0) = 10 m`],
 ['把高度画成曲线','座舱绕轮心匀速转动。竖直位移等于半径乘转角的正弦。加上轮心高度就是座舱高度。拖动曲线上的圆点可核对同一时刻的读数。',sineFormula([a,t0])],
 ['寻找最高点和最低点',`转轮半径是 ${a} 米。最高点比轮心高 ${a} 米，最低点比轮心低 ${a} 米。高度变化的振幅等于半径。`,`${10-a} m ≤ h ≤ ${10+a} m`],
 ['用一圈读出周期',`每过 ${t0} 秒，座舱就以同一方向经过原来的位置。改变每圈用时，波峰之间的横向距离也会变化。`,`T = ${t0} s　ω = π/${t0/2} rad/s`]
],['轮心高度与每圈用时不变，把半径从 5 米增大到 7 米，会有什么变化？',['周期变长','最高点升高 2 米','最低点升高 2 米'],1,'最高点是轮心高度加半径，最低点是轮心高度减半径。周期由每圈用时决定。'])
export const stageOf=g=>g<=6?'小学':g<=9?'初中':g<=12?'高中':'大学'
export const gradeOf=g=>g<=9?'一二三四五六七八九'[g-1]+'年级':g<=12?'高'+'一二三'[g-10]:'大学'
export function normalize(course,values){
 const out=course.params.map(({min,max,step,value},i)=>{
  const x=Number.isFinite(values[i])?values[i]:value
  return +Math.min(max,Math.max(min,min+Math.round((x-min)/step)*step)).toFixed(8)
 })
 if(course.id==='fraction')out[1]=Math.min(out[1],out[0])
 if(course.id==='line'&&!out[0])out[0]=1
 return out
}
