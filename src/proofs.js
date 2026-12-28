// Every proof is driven by the same measurements as the 3D construction.
import {add,p,sources} from './courses.js'

Object.assign(sources,{
 pf0:['OpenStax · 前代数 §4.5 异分母分数加减','https://openstax.org/books/prealgebra-2e/pages/4-5-add-and-subtract-fractions-with-different-denominators'],
 pf1:['OpenStax · 前代数 §4.2 分数乘除','https://openstax.org/books/prealgebra-2e/pages/4-2-multiply-and-divide-fractions'],
 pf2:['OpenStax · 前代数 §9.4 三角形与梯形','https://openstax.org/books/prealgebra-2e/pages/9-4-use-properties-of-rectangles-triangles-and-trapezoids'],
 pf3:['OpenStax · 前代数 §9.5 圆周长','https://openstax.org/books/prealgebra-2e/pages/9-5-solve-geometry-applications-circles-and-irregular-figures'],
 pf4:['OpenStax · 初等代数（第 2 版）§6.4 特殊乘积 · 平方差','https://openstax.org/books/elementary-algebra-2e/pages/6-4-special-products'],
 pf5:['OpenStax · 初等代数 §10.2 配方法','https://openstax.org/books/elementary-algebra-2e/pages/10-2-solve-quadratic-equations-by-completing-the-square'],
 pf6:['OpenStax · 大学代数 §2.1 两点距离','https://openstax.org/books/college-algebra-2e/pages/2-1-the-rectangular-coordinate-systems-and-graphs'],
 pf7:['OpenStax · 大学代数 §9.4 级数求和','https://openstax.org/books/college-algebra-2e/pages/9-4-series-and-their-notations'],
 pf8:['OpenStax · 大学代数 §9.6 二项式定理','https://openstax.org/books/college-algebra-2e/pages/9-6-binomial-theorem'],
 pf9:['OpenStax · 代数与三角 §9.2 和角、差角','https://openstax.org/books/algebra-and-trigonometry-2e/pages/9-2-sum-and-difference-identities'],
 pf10:['OpenStax · 微积分 III §1.5 圆锥曲线','https://openstax.org/books/calculus-volume-3/pages/1-5-conic-sections'],
 pf11:['OpenStax · 微积分 I §5.1 面积估算','https://openstax.org/books/calculus-volume-1/pages/5-1-approximating-areas'],
 pf12:['OpenStax · 微积分 I §5.3 微积分基本定理','https://openstax.org/books/calculus-volume-1/pages/5-3-the-fundamental-theorem-of-calculus'],
 pf13:['OpenStax · 微积分 I §6.2 由截面积求体积','https://openstax.org/books/calculus-volume-1/pages/6-2-determining-volumes-by-slicing'],
 pf14:['OpenStax · 微积分 II §6.3 泰勒与麦克劳林级数','https://openstax.org/books/calculus-volume-2/pages/6-3-taylor-and-maclaurin-series'],
 pfpoly:['澳大利亚数学科学研究所 · 多边形内角和','https://calc.amsi.org.au/wp-content/uploads/sites/15/2014/02/Geometry-Professional-Development-PDF.pdf#page=98'],
 pfcav:['加州州立大学圣马科斯分校 · 截面与球体积','https://public.csusm.edu/aitken_html/m330/CavPrinciple.pdf#page=2']
})

const {PI,sin,cos,sqrt,hypot,abs}=Math
const deg=PI/180
const fmt=(x,n=3)=>+x.toFixed(n)
const approx=(x,n=3)=> (abs(x-fmt(x,n))<1e-12?'= ':'≈ ')+fmt(x,n)
const lesson=(id,grade,title,params,number,limit,build,quiz)=>
 add(id,'数学',grade,title,params,'pf'+number,limit,build,quiz)
const gcd=(a,b)=>b===0?a:gcd(b,a%b)
const fraction=(u,v)=>u%v===0?String(u/v):u/gcd(u,v)+'/'+v/gcd(u,v)
const fact=n=>n<2?1:n*fact(n-1)
export const choose=(n,k)=>k<0||k>n?0:fact(n)/(fact(k)*fact(n-k))
export function taylorAt(x,d){
 let term=1,total=1
 const series=[total]
 for(let i=2;i<=d;i+=2){
  term*=-x*x/(i*(i-1))
  total+=term;series.push(total)
 }
 return {value:total,actual:cos(x),error:abs(total-cos(x)),bound:abs(x)**(d+2)/fact(d+2),series}
}
export const proofsCalc={
 commonbase(m,n){
  const count=m*n/gcd(m,n),a=count/m,b=count/n
  return {count,a,b,total:a+b,f:fraction(a+b,count)}
 },
 fracproduct:(x,y)=>({tiles:x*y,f:fraction(x*y,20)}),
 doubletriangle:(b,h)=>({area:b*h/2}),
 trapezoid:(a,b,h)=>({area:(a+b)*h/2}),
 rimroll:(d,n)=>({perimeter:PI*d,distance:PI*d*n}),
 polygonangles:n=>({sum:(n-2)*180,angle:(n-2)*180/n}),
 squaregap:(a,b)=>({area:a*a-b*b,width:a+b,height:a-b}),
 completequad:(a,b)=>({side:sqrt(b+a*a),high:sqrt(b+a*a)-a,low:-sqrt(b+a*a)-a}),
 pointdistance:(x,y)=>({dx:x+2,dy:y+1,dist:hypot(x+2,y+1)}),
 binocube:(a,b)=>({total:(a+b)**3,terms:[a**3,3*a*a*b,3*a*b*b,b**3]}),
 geosum:(q,n)=>({sum:(1-q**n)/(1-q),last:q**(n-1),residue:q**n}),
 trigsum(a,b){
  const u=a*deg,v=b*deg
  return {sum:u+v,first:cos(u)*cos(v),second:sin(u)*sin(v),result:cos(u+v)}
 },
 pascalpath:(n,r)=>({left:choose(n-1,r-1),right:choose(n-1,r),count:choose(n,r)}),
 focalparabola:(p,x)=>({height:x*x/(4*p),distance:x*x/(4*p)+p}),
 riemannpair(L,n){
  const dx=L/n,area=L**3/3,lower=L**3*(n-1)*(2*n-1)/(6*n*n)
  return {dx,area,lower,upper:lower+dx*L*L,gap:dx*L*L}
 },
 arearate:(x,h)=>({area:x*x+x,increment:h*(2*x+1+h),rate:2*x+1+h,derivative:2*x+1}),
 cavsphere(r,f){
  const z=r*f/100,ds=Math.max(0,r*r-z*z)
  return {z,rho:sqrt(ds),slice:PI*ds,volume:4*PI*r**3/3}
 },
 taylorcos:taylorAt
}
const calc=proofsCalc

lesson('commonbase',5,'通分为什么能把分数相加',[p('第一条等分数',3,2,6,'份'),p('第二条等分数',4,3,7,'份')],0,
 '每条带子代表相同的单位 1。两项都取一份。用最小公倍数通分，最后约成最简分数。',(m,n)=>{
 const {count,a,b,total,f}=calc.commonbase(m,n)
 return [
  `同样长的两条带子，分别取 1/${m} 和 1/${n}，拼起来占一整条的多少？`,
  ['先选同一个整体',m===n?'这次两条的等分数相同，每一份已经同样长。':'蓝块和橙块都只取一份。两种份的大小不同，先别把个数直接加起来。',`蓝 1/${m}　橙 1/${n}`],
  ['寻找共同小格',`找到两种等分数最小的公共倍数 ${count}。把每条都看成 ${count} 个细格。`,`${m} × ${a} = ${n} × ${b} = ${count}`],
  ['分细不改长度','原来的一份拆成若干小格，分子、分母同时乘相同的非零数。',`1/${m} = ${a}/${count}　1/${n} = ${b}/${count}`],
  ['首尾接起来',`现在每格一样长，共有 ${a} + ${b} = ${total} 格。分母仍然表示整条的格数。`,`1/${m} + 1/${n} = ${total}/${count}${f===total+'/'+count?'':' = '+f}`]
 ]
},['1/2 与 1/3 的和是多少？',['2/5','5/6','1/6'],1,'通分后分别是 3/6 和 2/6，合计 5/6。'])

lesson('fracproduct',6,'一个分数的几分之几',[p('青色列数',3,1,4,'列'),p('橙色行数',2,1,3,'行')],1,
 '把长方形平均分为 5 列和 4 行。横、竖方向的分数都以各自完整边长为单位。',(x,y)=>{
 const {tiles,f}=calc.fracproduct(x,y)
 return [
  `先取整张纸的 ${x}/5，再取这部分的 ${y}/4。最后占整张纸的几分之几？`,
  ['等分宽度',`把纸等分成五列，先保留左边 ${x} 列。`,`所取宽度 ÷ 总宽度 = ${x}/5`],
  ['再等分高度',`把所取的列横向分成四行，只取下面 ${y} 行。`,`所取高度 ÷ 总高度 = ${y}/4`],
  ['只数重叠区','每格面积是整张纸的二十分之一。重叠的格子同时满足两个条件。',`整张 5 × 4 = 20 格　重叠 ${x} × ${y} = ${tiles} 格`],
  ['分子和分母分别相乘','分子相乘数出重叠格数，分母相乘数出整张纸的格数。',`${x}/5 × ${y}/4 = ${tiles}/20${f===tiles+'/20'?'':' = '+f}`]
 ]
},['一张纸的 2/5 的 3/4 是整张纸的多少？',['3/10','5/9','2/5'],0,'交叠了 6 格，每格是 1/20，约分得到 3/10。'])

lesson('doubletriangle',5,'两个三角形拼出底乘高',[p('底边',5,4,7,'cm'),p('垂直高度',3,2,5,'cm')],2,
 '展示顶点落在底边上方的三角形。利用全等副本旋转拼成平行四边形。面积公式同样适用于高落在底边延长线上的非退化三角形。',(b,h)=>[
 `底边 ${b} cm、高 ${h} cm 的三角形，面积为什么要除以二？`,
 ['垂直量高','从上方顶点垂直到对应底边。尺子沿垂线读高度，不能沿斜边读。',`底 b = ${b} cm　高 h = ${h} cm`],
 ['复制再转半圈','复制蓝色三角形。把橙色副本绕右斜边中点转半圈，使两块沿同一条边相接。','旋转 180°　两块面积相等'],
 ['量拼成的平行四边形','相接的两块刚好组成一个平行四边形。它的底和高分别等于原来的底和高。',`2S = bh = ${b} × ${h} = ${b*h} cm²`],
 ['取一半','拼出的面积由两个全等三角形平分，所以原三角形只占其中一半。',`S = bh ÷ 2 = ${calc.doubletriangle(b,h).area} cm²`]
],['把三角形的高加倍，底不变，面积如何改变？',['不变','变为四倍','变为两倍'],2,'底不变时，面积随对应的高成正比。'])

lesson('trapezoid',5,'梯形的两条底为什么相加',[p('上底',3,2,5,'cm'),p('下底',7,6,8,'cm'),p('垂直高度',4,3,5,'cm')],2,
 '凸梯形的上下底平行，高为两底所在直线的垂直距离。演示用两块完全相同的梯形，拼缝不占面积。',(a,b,h)=>[
 `两条平行边分别为 ${a} cm 和 ${b} cm，高 ${h} cm。能只用平行四边形的面积算出梯形面积吗？`,
 ['找两条平行边','读上下两条底。高由一条底垂直量到另一条底。',`a = ${a} cm　b = ${b} cm　h = ${h} cm`],
 ['交换上下底','绕右腰中点把副本旋转 180°，副本的短底接在原来的长底旁边。',`新底长 = ${b} + ${a} = ${a+b} cm`],
 ['共用同一高度','两片之间没有空隙，外侧两条腰平行。新图形是高不变的平行四边形。',`2S = (a + b)h = ${a+b} × ${h} = ${(a+b)*h} cm²`],
 ['还原单块面积','总面积平分成两份，等效于用两底的平均长度乘高。',`S = (a + b)h ÷ 2 = ${calc.trapezoid(a,b,h).area} cm²`]
],['上底 3 cm、下底 7 cm、高 4 cm，面积是多少？',['40 cm²','20 cm²','28 cm²'],1,'两底平均长度为 5 cm，乘 4 cm 得 20 cm²。'])

lesson('rimroll',6,'在直尺上展开圆周长',[p('轮缘直径',3,2,5,'cm'),p('完整圈数',1,1,2,'圈')],3,
 '刚性圆轮沿直线无滑动滚动。演示尺会按总距离缩放，每段代表一圈。π 为圆周长与直径的比值，画面只演示这一关系。',(d,n)=>[
 `直径 ${d} cm 的圆轮在直尺上滚 ${n} 圈，从起点前进多远？`,
 ['标出接触点','从轮心经过轮缘的橙点画一条直径。轮心到轮缘只占直径的一半。',`d = ${d} cm　r = ${d/2} cm`],
 ['把一周滚到直线上','滚一整圈后，橙点再次落到底部。无滑动时，向前的距离恰好等于一圈轮缘长度。','一圈前进距离 = 圆周长 C'],
 ['比较周长和直径','每一个圆的周长除以直径都等于 π。直径越大，一圈留下的直线也越长。',`C = πd = ${d}π cm ≈ ${fmt(PI*d)} cm`],
 ['累计完整圈数',`把一圈的前进距离取 ${n} 次。尺上标记记录地面距离，不追踪橙点在空中的路径。`,`s = nC = ${n*d}π cm ≈ ${fmt(calc.rimroll(d,n).distance)} cm`]
],['两个轮子无滑动地各滚一圈，直径之比是 2∶3，前进距离之比是多少？',['2∶3','4∶9','1∶1'],0,'一圈前进 πd，圆周率相同，因此距离之比等于直径之比。'])

lesson('polygonangles',7,'一把扇子数出多边形内角和',[p('边数 n',6,4,10,'条')],'poly',
 '模型显示正多边形。从一个顶点向非相邻顶点作对角线的论证适用于任意严格凸多边形。只有等角时才能用总和除以边数得到每个角。',n=>{
 const {sum,angle}=calc.polygonangles(n)
 return [
  `凸 ${n} 边形的内角和是多少？要用几条线才能把它切成三角形？`,
  ['选定起点','起点和两个相邻点不需要连对角线。其余每个顶点都能从起点连一条。',`从一点作出的对角线有 ${n} − 3 = ${n-3} 条`],
  ['沿对角线展开扇面','第一块图形被逐条对角线分开，每增加一条，区域个数增加一。',`三角形个数 = ${n-3} + 1 = ${n-2}`],
  ['让角各归其位','分割线只拆开原顶点的内角，没有在内部引入新顶点。把所有小三角形的内角合起来。',`内角和 = (n − 2) × 180° = ${sum}°`],
  ['只在等角时平均分','图中是正多边形，所有内角相等。换成形状不规则的凸多边形时，总和不变，每个角却未必相等。',`正 ${n} 边形的一个内角 = ${sum}° ÷ ${n} ${approx(angle)}°`]
 ]
},['任意凸五边形的内角和等于多少？',['360°','540°','720°'],1,'从一个顶点引两条对角线，分成三个三角形，共 540°。'])

lesson('squaregap',8,'把平方差转成长方形',[p('大正方形边长 a',6,4,7,'cm'),p('小正方形边长 b',2,1,3,'cm')],4,
 '拼图采用 a > b > 0，避免负长度与退化图形。代数恒等式由分配律得到，对所有实数 a、b 成立。',(a,b)=>{
 const {area,width,height}=calc.squaregap(a,b)
 return [
  `从边长 ${a} cm 的正方形切掉边长 ${b} cm 的正方形，剩余面积可以写成哪两个长度的乘积？`,
  ['先从面积做减法','沿右上角去掉小正方形。剩下的 L 形有两块，一条沿下边，一条靠左上。',`S = a² − b² = ${a*a} − ${b*b} = ${area} cm²`],
  ['拆出长条','下方长条宽 a、高 a − b。上方短条宽 a − b、高 b。',`下条 ${a} × ${height}　上条 ${height} × ${b}（cm）`],
  ['把短条转过直角','将短条转 90° 并接到右侧。现在两条的高相同，拼成一个长方形。',`新长 ${a} + ${b} = ${width} cm　新宽 ${a} − ${b} = ${height} cm`],
  ['检查交叉项','把和与差相乘，两个交叉项互相抵消。拼图解释正长度的情形，展开式还适用于其他实数。',`(a + b)(a − b) = a² − b² = ${width} × ${height} = ${area}`]
 ]
},['计算 51² − 49²，最简便的拼法是哪一个？',['100 × 2','2 × 2','100 × 100'],0,'和为 100，差为 2，二者相乘得到 200。'])

lesson('completequad',9,'配方法为什么补一块正方形',[p('一次项系数的一半 a',2,1,3),p('等式右边 b',12,4,20)],5,
 '考虑方程 x² + 2ax = b，其中 a、b 为正。拼块只用正根的长度展示等量关系。负根通过代数开方与数轴给出，不能用负边长解释。',(a,b)=>{
 const {high,low}=calc.completequad(a,b)
 return [
  `把 x² + ${2*a}x = ${b} 拼成正方形，两个实数解分别在哪里？`,
  ['把一次项平分','暂把 x 看作正长度。正方形边长为 x，再把一次项拆成两块全等的长方形。',`${2*a}x = ${a}x + ${a}x`],
  ['顺着两边拼接','两块各宽 a，分别接到原正方形的右侧和上方。右上角正好缺一块边长为 a 的正方形。',`缺口面积 a² = ${a}² = ${a*a}`],
  ['两边一起补','等式两边都加上同一个数。左边正好是一个完全平方式。',`(x + ${a})² = ${b} + ${a*a} = ${b+a*a}`],
  ['在数轴上找两侧','平方相等允许原数互为相反数。以 −a 为中心，向左右各走同样远，得到两个根。',`x = −${a} ± √${b+a*a}　x₁ ${approx(high)}　x₂ ${approx(low)}`]
 ]
},['x² + 8x = 9 左右应同时加几才能配成平方？',['4','8','16'],2,'一次项系数 8 的一半是 4，再平方得到 16。'])

lesson('pointdistance',8,'坐标平面上两点的直线距离',[p('终点横坐标 x',2,1,4),p('终点纵坐标 y',2,1,3)],6,
 '平面直角坐标系的两轴使用相同长度单位，起点 A 固定在 (−2, −1)。模型限定终点位于第一象限。公式对平面内任意两点成立。',(x,y)=>{
 const {dx,dy,dist}=calc.pointdistance(x,y)
 return [
  `从 A(−2, −1) 去 B(${x}, ${y})，直线距离比沿网格走的距离短多少？`,
  ['水平、竖直各走几格','从终点坐标分别减去起点坐标。横向先走到与 B 同列，再竖直向上。',`Δx = ${x} − (−2) = ${dx}　Δy = ${y} − (−1) = ${dy}`],
  ['连接起点和终点','两条网格边互相垂直。连接 A 和 B，就构成一个以 AB 为斜边的直角三角形。',`沿格线走 ${dx} + ${dy} = ${dx+dy}`],
  ['勾股定理给出平方','横向差的平方加纵向差的平方等于直线距离的平方。',`AB² = ${dx}² + ${dy}² = ${dx*dx+dy*dy}`],
  ['只取非负的距离','交换起点和终点会同时反转两个差的符号，平方和不变。',`AB = √${dx*dx+dy*dy} ${approx(dist)}　少走 ${dx+dy} − AB ${approx(dx+dy-dist)}`]
 ]
},['两点的横坐标相差 3，纵坐标相差 4，直线距离是多少？',['7','5','25'],1,'3² + 4² = 25 是距离的平方，距离为 5。'])

lesson('binocube',10,'和的立方里藏着几块',[p('蓝段 a',3,2,5,'cm'),p('橙段 b',2,1,3,'cm')],8,
 '通过长宽高各分为 a、b 两段建立和的立方公式。模型采用正长度。分离距离不计入体积。代数恒等式对全部实数成立。',(a,b)=>{
 const {total,terms:[u,v,w,z]}=calc.binocube(a,b)
 return [
  `(${a} + ${b})³ 为什么不能只算 ${a}³ + ${b}³？把三个方向都切一刀看看。`,
  ['每条轴都分两段','立方体的长、宽、高各有两种可选长度。沿三个互相垂直的平面切开，一共产生八块。',`边长 a + b = ${a+b} cm　2 × 2 × 2 = 8 块`],
  ['找两块同色边长的立方体','长、宽、高全选 a 或全选 b，各得到一块立方体。其余六块来自混合选择。',`a³ + b³ = ${u} + ${z} = ${u+z} cm³`],
  ['清点混合项','只选一次 b，可以放在长、宽、高任一方向。只选一次 a 也一样。每种体积都要计三次。',`3a²b = ${v} cm³　3ab² = ${w} cm³`],
  ['把八块装回去','各块恰好覆盖整个大立方体。两个系数 3 分别记录同一体积的三种摆法。',`(a + b)³ = a³ + 3a²b + 3ab² + b³ = ${total} cm³`]
 ]
},['(u + v)³ 展开式中 u²v 的系数是几？',['1','2','3'],2,'三个括号中恰好一个选择 v，一共有三种选法。'])

lesson('geosum',11,'等比数列的错位相减',[p('公比 q',.5,.25,.75,'',.25),p('项数 n',4,2,7,'项')],7,
 '首项为 1，取 0 < q < 1 的有限等比数列。第二排长度按原比例缩短，纵向分开便于比较。有限和公式适用于 q ≠ 1，q = 1 时直接相加。',(q,n)=>{
 const {sum,last,residue}=calc.geosum(q,n)
 return [
  `首项为 1，每一项变成上一项的 ${q} 倍。前 ${n} 项的长度合起来是多少？`,
  ['按比例接长','第一排从左至右首尾相接。第 k 项从 1 开始乘了 k − 1 次公比。',`第 ${n} 项 = ${q}^${n-1} ${approx(last,5)}`],
  ['整排乘一次 q','把每一段等比缩短，再把第二排的起点移到第一排第一个分界点。',`qSₙ = q + q² + … + qⁿ　末段 ${approx(residue,5)}`],
  ['抵消重合段','第一排与第二排中间的对应项长度完全相等。相减后保留第一排的 1，并减去第二排最后一段。',`Sₙ − qSₙ = 1 − qⁿ = 1 − ${q}^${n}`],
  ['除以非零因子','只要公比不等于 1，就可以把等式两边同除以 1 − q。',`Sₙ = (1 − qⁿ)/(1 − q) ${approx(sum,5)}`]
 ]
},['首项 1、公比 1/2 的前四项之和是多少？',['15/8','2','7/8'],0,'1 + 1/2 + 1/4 + 1/8 = 15/8。2 是无限和。'])

lesson('trigsum',10,'旋转坐标轴读出余弦和角',[p('转角 α',45,15,75,'°',15),p('再转 β',30,15,75,'°',15)],9,
 '两次旋转都绕原点逆时针进行，单位圆半径为 1。演示选锐角，合角可以是锐角、直角或钝角。公式对所有实数角成立。',(a,b)=>{
 const {first,second,result}=calc.trigsum(a,b)
 return [
  `把单位向量先转 ${a}°，再转 ${b}°。它在水平轴上的投影会相加还是相减？`,
  ['转出一对新基向量','蓝色单位向量 u 指向 α，青色单位向量 v 在 u 的基础上逆时针再转 90°。','u = (cos α, sin α)　v = (−sin α, cos α)'],
  ['沿新坐标轴走两段','从 u 的方向再转 β。最终向量在新基底中的两个分量是 cos β 和 sin β。',`w = u cos ${b}° + v sin ${b}°`],
  ['只读横坐标','第一段向右，第二段向左。水平位移要带符号相加，第二项的负号来自 v 的横坐标。',`向右 ${approx(first,4)}　向左 ${approx(second,4)}`],
  ['检查合角所在象限',a+b===90?'合角正好为直角，两段水平投影相互抵消。':a+b<90?'合角在第一象限，向右的部分更长，横坐标为正。':'合角在第二象限，向左的部分更长，横坐标为负。',`cos(${a+b}°) = cos α cos β − sin α sin β ${approx(result,4)}`]
 ]
},['cos(30° + 60°) 中两个乘积怎样组合？',['相加得 1','相减得 0','相乘得 0'],1,'两段水平投影的大小相同而方向相反，合角为 90°。'])

lesson('pascalpath',11,'走过杨辉三角，读出二项式系数',[p('层号 n',5,4,8),p('选取次数 k',2,1,3)],8,
 '顶点为第 0 层，每层从左向右自第 0 列编号。每步只能向下一层的左下或右下顶点移动。比较的是展开系数，路径不带概率权重。',(n,r)=>{
 const {left,right,count}=calc.pascalpath(n,r)
 return [
  `把 (a + b)^${n} 的每次选 b 看成一次右下转向。恰好选 ${r} 次 b 有几条不同的路？`,
  ['一个括号对应一步','每个括号选 a 就走向左下，选 b 就走向右下。每走一层，选 b 的累计次数等于列号。',`共 ${n} 步　选 a 共 ${n-r} 次　选 b 共 ${r} 次`],
  ['按最后一步分类','最后选 b 要从上一层的前一列出发，最后选 a 则从上一层同一列出发。',`上一层第 ${r-1} 列有 ${left} 条　第 ${r} 列有 ${right} 条`],
  ['把两支合起来','两类路径互不重合，也覆盖了所有到达方式。边界上只有一条路，因此可以逐层相加。',`C(${n}, ${r}) = ${left} + ${right} = ${count}`],
  ['对应到展开式','一条路径对应一种选择顺序。相同次数的路径贡献同一个单项式，合并后系数就是路径数。',`a^${n-r} b^${r} 的系数 = ${n}!/(${r}! · ${n-r}!) = ${count}`]
 ]
},['(a + b)⁴ 中 a²b² 的系数是多少？',['4','8','6'],2,'四个括号中选两个取 b，次序由所选位置决定，一共有 6 种。'])

lesson('focalparabola',11,'到一个点和一条线等距的轨迹',[p('焦距参数 p',1,1,3),p('动点横坐标 x',2,-4,4)],10,
 '坐标单位一致。这里的 p 表示顶点到焦点的距离，焦点到准线的距离是 2p。图示沿 y 轴正向开口的抛物线，横坐标只展示 [−4, 4]。',(p,x)=>{
 const {height,distance}=calc.focalparabola(p,x)
 return [
  `点 P 到 F(0, ${p}) 与直线 y = −${p} 的距离相等。已知 P 的横坐标为 ${x}，纵坐标怎样求？`,
  ['先固定焦点和准线','从动点 P 沿竖直方向向准线作垂线，垂足为 H。点到直线的距离是垂线段长。',`F = (0, ${p})　H = (${x}, −${p})`],
  ['让两段距离相等','线段 PF 的长度用两点距离公式求得，PH 用纵坐标之差的绝对值表示。','√[x² + (y − p)²] = |y + p|'],
  ['两边平方再消项','两边都是非负长度，平方保持等价。展开后消去 y² 与 p²，只留下横坐标的平方和一次项。',`x² = 4py　y = x²/${4*p} ${approx(height)}`],
  ['拖动并检查',x===0?'顶点位于原点。两条线段从顶点朝相反方向伸出，长度都是 p。':'动点到焦点的距离和到准线的距离始终相等。横坐标变号后，纵坐标不变。',`PF = PH = y + p ${approx(distance)}`]
 ]
},['焦点为 (0, 2)、准线为 y = −2 的抛物线方程是哪一个？',['x² = 8y','x² = 4y','y² = 8x'],0,'顶点到焦点的距离 p = 2，代入 x² = 4py。'])

lesson('riemannpair',13,'左右矩形怎样夹住曲线下面积',[p('右端点 L',2,1,3),p('等分段数 n',4,2,16,'段',2)],11,
 '研究 f(x) = x² 在 [0, L] 上的面积。左右端点分别给出下、上和，是因为此函数在该区间递增。两图使用相同刻度。更换 L 时，横、纵坐标范围会随之调整，柱体厚度没有数学含义。',(L,n)=>{
 const {dx,lower,upper,gap,area}=calc.riemannpair(L,n)
 return [
  `把 [0, ${L}] 等分为 ${n} 段，用矩形估计 y = x² 下的面积，肯定会差多少以内？`,
  ['确定每块的宽','横坐标按同样的步长分隔。左图取每段左端点的函数值，右图取右端点的函数值。',`Δx = L/n = ${L}/${n} ${approx(dx,4)}`],
  ['比较低估和高估','函数在区间上递增，左端矩形不高于曲线，右端矩形不低于曲线。第一块左端矩形的高度为零。',`下和 ${approx(lower,4)}　上和 ${approx(upper,4)}`],
  ['中间项恰好抵消','上和减下和时，内部每个分点的高度出现一次正号与一次负号。差只由最右和最左端点决定。',`上和 − 下和 = Δx [f(L) − f(0)] = L³/n ${approx(gap,4)}`],
  ['让夹缝缩小','段数加倍，上下和的间距减半。让 n 趋于无穷，两者趋向同一积分值。用原函数 x³/3 核对。',`∫₀ᴸ x² dx = L³/3 ${approx(area,4)}`]
 ]
},['固定 L，等分段数从 4 增至 8，上下和之差如何变化？',['减为一半','减为四分之一','不变'],0,'间距为 L³/n，分段数在分母的一次方。'])

lesson('arearate',13,'为什么面积的变化率是曲线高度',[p('当前上限 x',1.5,.5,2.5,'',.5),p('向右增量 h',.5,.1,1,'',.1)],12,
 '取连续函数 f(t) = 2t + 1，A(x) 为从 0 到 x 的积分。动画展示正增量，公式也适用于足够小的负增量。一般结论需满足微积分基本定理的条件。',(x,h)=>{
 const {area,increment,rate,derivative}=calc.arearate(x,h)
 return [
  `积分上限从 ${x} 变到 ${fmt(x+h)}，增加的面积除以增量，怎样接近曲线的高度？`,
  ['先积累原有面积','蓝色区域左端高度为 1，右端为 2x + 1。用梯形面积公式可直接算出积分。',`A(x) = ∫₀ˣ (2t + 1) dt = x² + x = ${fmt(area)}`],
  ['截出新增加的一条','橙色区域的宽度为 h，左右两端高度分别为 f(x) 和 f(x+h)。',`ΔA = A(x+h) − A(x) = h(2x + 1 + h) = ${fmt(increment)}`],
  ['改成等面积矩形','把新增区域的面积除以宽度，得到它的平均高度。对直线恰好等于两端高度的平均值。',`ΔA/h = 2x + 1 + h = ${fmt(rate)}`],
  ['让宽度趋近零','平均高度与左端高度只差 h。h 趋近零时，这个差也趋近零。取极限时无须把 h 直接设为零。',`A′(x) = lim(h→0) ΔA/h = f(x) = ${fmt(derivative)}`]
 ]
},['若 f 在 x 处连续，A(x) 为 f 从 0 到 x 的积分，A′(x) 等于什么？',['f′(x)','f(x)','A(x)/x'],1,'微积分基本定理表明，累积积分在连续点处的导数等于该点的被积函数值。'])

lesson('cavsphere',13,'一只半球和挖空的圆柱',[p('半径 R',3,2,5,'cm'),p('截面相对高度',60,0,100,'%',10)],'cav',
 '从半球的底平面量高度 z。圆柱半径、高度均为 R，挖去圆锥的顶点在底面中心、底圆在顶面。着色截片只有二维面积，视觉厚度不计入体积。',(r,f)=>{
 const {z,rho,slice,volume}=calc.cavsphere(r,f)
 return [
  `半径 ${r} cm 的半球和挖掉一个圆锥的圆柱，为什么每一层的面积都一样？`,
  ['对齐两个底面','从底面同时向上取一层。半球的球心在底面中心，圆锥尖端也在对应的底面中心。',`R = ${r} cm　z = ${f}% × R = ${fmt(z)} cm`],
  ['看半球的圆截面','截面半径 ρ 与高度 z 是直角三角形的两条直角边，斜边是球半径。在顶部截面退化成一点。',`ρ² = R² − z² = ${fmt(r*r-z*z)} cm²　ρ ${approx(rho)} cm`],
  ['看挖空后的圆环','由相似关系，圆锥在这一层的半径等于 z。外圆面积减去内圆面积，正好得到左边的截面积。',`A = πR² − πz² = πρ² ${approx(slice)} cm²`],
  ['每一层相等，体积就相等','等高处截面积处处相等，两立体体积相等。半球体积是圆柱体积减圆锥体积，球体积再乘二。',`V球 = 2(πR³ − πR³/3) = 4πR³/3 ≈ ${fmt(volume)} cm³`]
 ]
},['截面高度 z 等于 R/2，两边的截面积都是多少？',['πR²/2','πR²/4','3πR²/4'],2,'面积为 π(R² − R²/4)，等于 3πR²/4。'])

const tiny=x=>x===0?'0':x<.0001?x.toExponential(3):''+fmt(x,6)
lesson('taylorcos',13,'用多项式追近余弦曲线',[p('观察点 x',1.5,-2,2,'rad',.25),p('多项式次数 d',4,2,8,'次',2)],14,
 '余弦函数在 0 处展开，横坐标为弧度。只取偶数次多项式，显示区间为 [−2, 2]。误差上界利用更高一阶奇次项为零，浮点结果只用于数值对照。',(x,d)=>{
 const {value,actual,error,bound}=taylorAt(x,d)
 const terms=['1','− x²/2!','+ x⁴/4!','− x⁶/6!','+ x⁸/8!']
 return [
  `在 ${x} rad 处，${d} 次麦克劳林多项式会偏离 cos x 多少？`,
  ['在展开点对齐导数','余弦在零点取值为 1。导数循环变化，奇数阶导数在零点都为零，偶数阶导数交替取 1 与 −1。','f(0) = 1　f′(0) = 0　f″(0) = −1'],
  ['截取到指定次数','每个系数用对应阶导数在零点的值除以阶乘。阶乘抵消对同次数幂连续求导产生的倍数。',`P${d}(x) = ${terms.slice(0,d/2+1).join(' ')}`],
  ['比较同一横坐标','蓝线是余弦，橙线是多项式。观察点的两个纵坐标相减再取绝对值，即为该点实际误差。',`cos x ${approx(actual,6)}　P${d}(x) ${approx(value,6)}　误差${x===0?' = ':' ≈ '}${tiny(error)}`],
  ['用余项给出保证','再添一项奇次项并不会改变多项式。下一个导数的绝对值不超过 1，拉格朗日余项给出误差上界。',`|误差| ≤ |x|^${d+2}/${d+2}!　上界${x===0?' = ':' ≈ '}${tiny(bound)}`]
 ]
},['余弦在零点的四次麦克劳林多项式，为什么可用 |x|⁶/6! 估计误差？',['五次项为零且六阶导数绝对值不超过 1','任何四次多项式都可以','余弦的六阶导数恒为零'],0,'五次多项式与四次多项式相同。对五阶展开应用拉格朗日余项即可。'])
