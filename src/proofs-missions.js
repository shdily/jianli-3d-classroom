import {proofsCalc as c} from './proofs.js'
const task=(prompt,hint,test,why)=>({prompt,hint,test,why})
const close=(a,b)=>Math.abs(a-b)<1e-10
export const proofsMissions={
 commonbase:task('用两条不同的单位分数带，恰好拼成 1/2。','尝试把半条分成 3 个小格，第一带占 2 格，第二带占 1 格。',([m,n])=>m!==n&&c.commonbase(m,n).f==='1/2','1/3 + 1/6 是一种拼法。若第一带取 1/6，第二带取 1/3，也能通过。'),
 fracproduct:task('让交叠面积恰好占整张纸的 9/20。','横向和竖向的选中格数相乘等于 9。',v=>c.fracproduct(...v).tiles===9,'选中 3 列、3 行，共 9 格，整张纸有 20 格。'),
 doubletriangle:task('使单个三角形面积为 14 cm²，底比高长。','两片拼成的总面积为 28 cm²。',([b,h])=>b>h&&c.doubletriangle(b,h).area===14,'底 7 cm、高 4 cm，拼成的总面积为 28 cm²，三角形占一半。'),
 trapezoid:task('调出面积为 24 cm² 的梯形，使下底比上底长 4 cm。','可以先把高定为 4 cm，再找两条底的和与差。',([a,b,h])=>b-a===4&&c.trapezoid(a,b,h).area===24,'上底 4 cm、下底 8 cm、高 4 cm，面积正好 24 cm²。'),
 rimroll:task('使轮子滚完整圈后，前进距离正好是 8π cm。','直径和圈数相乘得 8。',v=>close(c.rimroll(...v).distance,8*Math.PI),'直径 4 cm，滚 2 圈，距离为 2 × 4π cm。'),
 polygonangles:task('改变边数，让所有内角之和等于 1080°。','先求出 1080° 里有多少个 180°。',v=>c.polygonangles(...v).sum===1080,'六块三角形贡献 1080°，所以要用八边形。'),
 squaregap:task('让切拼后的长方形长 10 cm、宽 4 cm。','边长之和与之差分别为 10 cm 和 4 cm。',v=>{const {width,height}=c.squaregap(...v);return width===10&&height===4},'大边长 7 cm、小边长 3 cm，平方差为 40 cm²。'),
 completequad:task('把两个解调成 1 和 −7。','数轴中心在两根中点 −3，补上的正方形边长为 3。',v=>{const {high,low}=c.completequad(...v);return high===1&&low===-7},'选 a = 3、b = 7 得 (x + 3)² = 16，所以 x = 1 或 −7。'),
 pointdistance:task('让终点到 A 的直线距离恰好为 5，且竖直移动比水平移动更长。','两条直角边可取 3 和 4，别忘了起点是 (−2, −1)。',([x,y])=>{const d=c.pointdistance(x,y);return d.dist===5&&d.dx<d.dy},'从 A 向右走 3、向上走 4 到 (1, 3)，斜边为 5。'),
 binocube:task('使整块体积为 216 cm³，且两组混合项的总体积相等。','若 a 和 b 都为正，3a²b = 3ab² 可以约掉 3ab。',v=>{const {total,terms}=c.binocube(...v);return total===216&&terms[1]===terms[2]},'a = b = 3 cm。此时八块体积都是 27 cm³。'),
 geosum:task('让前 n 项之和恰好等于 31/16。','试一试公比 1/2。将 2 减去目标值，看还差多长。',v=>close(c.geosum(...v).sum,31/16),'公比 1/2，取五项，1 + 1/2 + 1/4 + 1/8 + 1/16 = 31/16。'),
 trigsum:task('让合角的余弦为 0，并使第一个角大于第二个角。','两个角合起来要转到竖直向上。',([a,b])=>a>b&&close(c.trigsum(a,b).result,0),'例如先转 60°，再转 30°，两段水平投影大小相等，方向相反。'),
 pascalpath:task('找出经过 7 步、恰有 35 种选法的一项。','尝试让最后一步的两支分别贡献 15 和 20。',([n,r])=>n===7&&c.pascalpath(n,r).count===35,'第 7 层第 3 列有 35 条路，对应 a⁴b³ 的系数。'),
 focalparabola:task('把焦点放在 (0, 2)，让动点位于右侧且到准线距离为 4。','先求出动点高度，再解 x² = 8y。',([p,x])=>p===2&&x>0&&c.focalparabola(p,x).distance===4,'点 (4, 2) 到焦点和到直线 y = −2 的距离都是 4。'),
 riemannpair:task('把积分区间设为 [0, 2]，使上下和相差恰好 0.5。','令 8/n = 0.5。',([L,n])=>L===2&&close(c.riemannpair(L,n).gap,.5),'等分为 16 段，每段宽 1/8，端点高度差为 4，上下和相差 1/2。'),
 arearate:task('使左端高度为 5，新增条带的平均高度为 5.2。','先解 2x + 1 = 5，再让平均高度比它大 0.2。',v=>{const {derivative,rate}=c.arearate(...v);return derivative===5&&close(rate,5.2)},'x = 2，h = 0.2，新增面积为 1.04，除以宽度得到 5.2。'),
 cavsphere:task('取半径 5 cm，让截面圆半径为 3 cm。','利用勾股定理求 z，再把 z 转换成半径的百分比。',([r,f])=>r===5&&close(c.cavsphere(r,f).rho,3),'z = 4 cm 是 5 cm 的 80%，两图截面积同时等于 9π cm²。'),
 taylorcos:task('在 x = 2 rad 找到误差上界小于 0.001 的最低可选次数。','四次的上界为 2⁶/6!，依次检查更高偶数次。',([x,d])=>x===2&&c.taylorcos(x,d).bound<.001&&c.taylorcos(x,d-2).bound>=.001,'八次的上界为 2¹⁰/10!，约为 0.000282。六次的上界仍大于 0.001。')
}
