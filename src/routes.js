// Reading order is pedagogical. Each core course has one home. Explorations
// deliberately revisit familiar models from a different discipline.
const core=[
 ['partsproof','从等分走到面积','通过分割、补全和展开认识面积公式的来源。','commonbase fracproduct doubletriangle trapezoid rimroll'],
 ['formproof','把代数画出来','从多边形分割到两点距离，跟踪变换中保持不变的关系。','polygonangles squaregap completequad pointdistance'],
 ['identityproof','恒等式里的结构','在体积、数列、旋转、路径和焦点中验证代数关系。','binocube geosum trigsum pascalpath focalparabola'],
 ['calcproof','从小片到极限','比较近似和极限，观察面积、体积与局部变化。','riemannpair arearate cavsphere taylorcos'],
 ['aerial','无人机怎样飞起来','从四旋翼的力和力矩开始，认识飞行器的三种姿态变化。','drone hover attitude yaw'],
 ['combustion','解剖一台四缸发动机','由活塞与连杆的几何关系，走到气门配合与多缸点火顺序。','piston crank valves firing'],
 ['assemblies','机械实验室','从往复与旋转运动开始，追踪机械系统中的动力传递。','edrive watch submarine'],
 ['aero','飞行与空间工程','跟踪气流与舱环，比较直线加速和改变运动方向所需的力。','turbofan station'],
 ['numbers','从十颗星到有余数的除法','把星星分组，十进制、乘法和余数怎样出现？','split place regroup array share clock'],
 ['parts','一份究竟有多大','从平均分出发，比较小数、比例和平均数。','fraction decimal mean ratio scale'],
 ['flat','剪开、平移和拼合','用不重叠的拼块研究面积，比较边界与内部。','fence mirror angle area circle grid'],
 ['solid','立体里的空间','数小方块、折纸、切片。沿着平面进入三维。','box net cylinder cone spherecut dihedral lineplane'],
 ['unknown','看见方程的解','在数轴、天平和坐标系之间来回翻译。','signed equation line system inverse squarelaw parabola'],
 ['triangles','三角形和圆','追踪角度、边长和比例，寻找不变量。','triangle pythagoras similar inscribed tangent sinerule cosine'],
 ['sequences','加法与乘法的节奏','用成对堆叠、倍增和滑动的标尺，分清等差变化与指数变化。','arithmetic expo logscale'],
 ['conics','追踪焦点','移动曲线上的点，对照到两个焦点的距离和与距离差。','ellipse hyperbola'],
 ['vectors','旋转、投影与方向','跟随摩天轮上的观测舱，走进向量和空间曲线。','sine dotproduct argand cross determinant eigen helix'],
 ['limits','从局部到整体','看割线趋向切线，用小块估算体积。','derivative disks torus saddle tangentplane doubleint'],
 ['chanceLab','随机中的规律','从骰子和落球进入分布，区分一次结果和长期规律。','chance binomial normalcurve diversity'],
 ['kitchen','生活里的测量','读准刻度和方向，再让一次测量回答一个问题。','thermometer displacement weathercock rainfall watershed pressure'],
 ['sky','仰望星空','借助空间视角，辨别自转、公转、照明和遮挡。','shadow earth moon eclipse planets seasons orbit kepler'],
 ['observatory','从星光到质量','比较半年间的视差、恒星亮度和周期性变化，据此推断距离、大小和系统质量。','parallax magnitude transit binarystars'],
 ['atmosphere','大气与水流','判断气团的降温、风向和水边线位置，试着用坡度解释落差。','dryparcel geowind rivergrade tideline'],
 ['terrain','读懂一颗行星','从一张地形图追到地球深处，再比较不同时区。','contour graticule timezone plates seismic'],
 ['optics','跟着一束光旅行','从影像、反射、折射走向波动光学。','pinhole reflection refraction lens twoslit polarizer grating'],
 ['instruments','动手演奏三种乐器','敲一根音条、吹一根管、拨一根弦。用音高和频率验证乐器的结构怎样影响发声。','xylophone panpipes guitar'],
 ['sound','听见振动','改变摆长、波源和弦，分辨质点运动和波的传播。','echo pendulum standing doppler spring wave beats'],
 ['motion','速度方向怎样改变','比较直线、曲线和圆周运动，寻找改变速度的原因。','speed projectile incline braking coaster centripetal inertia rolling spinmoment'],
 ['machines','设计一台升降机','移动支点、改变绳路和齿轮，比较力与距离。','lever pulley gears screw winch bridge hydraulics'],
 ['thermal','一份热量，两种变化','同样是吸收热量，一杯水与正在熔化的冰温度变化有何不同？','heatcap melting'],
 ['liquid','从浮力到流动','拿容器里的流体和气体做一组思想实验。','buoyancy boyle gaswork flow'],
 ['electric','接通电路之后','从开关开始，追踪电压、电流和电阻。','circuit ohm series parallel capacitor field'],
 ['magnetic','磁场与运动','从磁极到带电粒子，研究磁场中的运动和感应。','magnets flux emf transformer cyclotron'],
 ['garden','种子与花园','把镜头从一颗种子推近到叶片的气孔。','bean root leaf stomata flower butterfly ecosystem'],
 ['cell','缩小到细胞尺度','改变观察尺度，从细胞整体进入膜与细胞器。','plant animal surface chloroplast membrane respiration'],
 ['forest','一束光照进森林','跟着穿过林冠的光，比较生态系统中的能量与个体数变化。','canopy productivity population'],
 ['body','身体为什么会动','沿着声音、肌肉和循环系统寻找结构与功能的联系。','ear elbow heart lungs sarcomere'],
 ['matter','从混合物到离子','沿着颗粒越来越小的方向，看清物质与组成。','mixture solute shells isotopes ions molarmass conserve'],
 ['counts','从粒子数到溶液浓度','比较同样的物质分散到不同体积的变化，再走进酸碱度和动态平衡。','mole molarity phscale dynamicbalance'],
 ['bonds','分子不是平面图','旋转分子，辨认键角、构象和异构。','water co2 methane vsepr ethane isomers octa'],
 ['lattice','晶体里的邻居','找出晶格中最靠近的点，观察重复排列。','salt carbon crystal bcc'],
 ['code','从像素到算法','拨动开关、调换数据，从数的表示走向计算复杂度。','pixel binary runlength voxels logic stack bubble tree shortest growth']
]
const projects=[
 ['night','策划一场星空展','怎样让观众分清亮度、距离和大小？挑两种观测结果，分别写清能推断什么。','shadow ellipse orbit parallax magnitude transit binarystars'],
 ['clockwork','绘制一张转动地图','从表盘、传动、车轮到空间站，给每个转动标出转轴、方向和周期。','clock gears watch rolling spinmoment station'],
 ['park','为游乐园设计一条路线','从票价分组到摩天轮高度和过山车速率，画一张标有单位的游园图。','share scale sine coaster centripetal gears'],
 ['oasis','给一座屋顶花园配水','怎样估计能接到的雨水？用屋顶面积、降雨量和储水体积做一次推算。','fence rainfall watershed cylinder root stomata flow'],
 ['trip','设计一次月球观测','什么时间和方向能看见月亮？把地点、时间和明暗变化放在同一张记录表上。','clock earth graticule timezone moon eclipse orbit'],
 ['evidence','给体育比赛做慢动作分析','让投球慢下来，从肌肉协作到落点预测，标明用到的简化条件。','elbow sarcomere speed projectile parabola derivative']
]
export function pathways(catalog){
 const known=new Map(catalog.map(c=>[c.id,c]))
 const rows=(items,project)=>items.map(([id,title,question,keys])=>{
  const ids=keys.split(' ').filter(id=>known.has(id))
  return {id,title,question,ids,project}
 }).filter(x=>x.ids.length)
 return [...rows(core,false),...rows(projects,true)]
}
export const pathDefinitions=[...core,...projects]

