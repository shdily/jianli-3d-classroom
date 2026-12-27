// These references support conceptual models. No vehicle-specific data is used.
const stanford=['Hoffmann、Huang、Waslander、Tomlin · Quadrotor Helicopter Flight Dynamics and Control: Theory and Experiment，斯坦福大学，2007','https://ai.stanford.edu/~gabeh/papers/Quadrotor_Dynamics_GNC07.pdf#page=7','引言及图 4、式 8–9 说明四个旋翼分成两对相反旋向，整机受力与力矩需分别求和。论文还讨论理想近似之外的气动效应。']
const mit=['Luca Carlone · MIT 16.485，Lecture 6: Quadrotor Dynamics，2023','https://vnav.mit.edu/material/06-Control1-notes.pdf#page=3','图 6.1 和式 6.2–6.7 区分重力、沿桨轴的力、旋翼阻力矩和偏心力的力矩。本课只取其中单一概念。']
const review=['Mahony、Kumar、Corke · IEEE Robotics & Automation Magazine，19(3)，2012，20–32','https://doi.org/10.1109/MRA.2012.2206474','四旋翼作为多旋翼飞行器的一种形式。论文提供动力学背景，本展品的形状和分组为独立设计。']
const fixedAxis=['OpenStax · University Physics Vol. 1 §10.7，Newton’s Second Law for Rotation','https://openstax.org/books/university-physics-volume-1/pages/10-7-newtons-second-law-for-rotation','绕固定轴、转动惯量不变时，合力矩等于转动惯量与角加速度的乘积。']
const angles=['NASA 格伦研究中心 · Aircraft Rotations','https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/aircraft-rotations/','横轴对应俯仰，机头轴对应横滚，偏航绕另一条垂直于前两者的机体轴。课内坐标字母和正向另作约定。']
const rotations=['Lynch、Park · 西北大学 Modern Robotics §3.2.1，Rotation Matrices，第二部分','https://modernrobotics.northwestern.edu/nu-gm-book-resource/3-2-1-rotation-matrices-part-2-of-2/','区分相对固定坐标与相对随体坐标的旋转。对从机身到世界的旋转矩阵右乘，表示绕当前机身的轴作旋转。']
const sensors=['美国地质调查局 · 科考无人机的观测能力，Fact Sheet 2018–3061','https://pubs.usgs.gov/fs/2018/3061/fs20183061.pdf','图文举例说明无人机下方成像载荷在地球科学观测中的用途。模型仅示意相机与支架的关系。']
const fasteners=['NASA RP-1228 · Fastener Design Manual','https://ntrs.nasa.gov/citations/19900009424','为螺纹连接和垫圈的通用作用提供背景。没有对本展品任何零件做强度或工程验证。']
const context='原创民用科考概念展品。外形、比例、部件数量细节与动画参数仅用于辨认关系。未模拟具体飞行器、控制器、制造装配或任务过程。'
const structure=[
 ['旋翼与固定支座','同一桨毂上的三片桨叶随轴端一起转动。防护环通过固定支条位于桨尖外侧，护环对空气动力的影响不在模型中。'],
 ['机身与供能设备','上盖围护中央电子板与能源模块。端盖、上盖及基板显示螺钉和垫圈的相对位置，省略完整螺纹、内孔及真实接头。'],
 ['相机与着陆架','机腹下方的支架支承成像载荷，左右滑橇着地时支承机身。相机摆动只用于识别其方向。']
]
export const evidence={
 drone:{
  scope:context+'本模型有四套三叶旋翼。省略轴承、真实磁路、走线与外壳内侧结构。拆分时各件独立显示，保留的桨叶自转并非拆开后仍能工作的意思。蓝色粒子只表示下洗的大方向。',
  sources:[stanford,mit,review,sensors,fasteners],
  assembly:structure
 },
 hover:{
  scope:context+'保持机身水平，设四个向上力大小相等、关于重心对称，绕竖直轴力矩抵消。仅考虑重力和空气对旋翼的竖直作用，初始无平动和转动。g 取 10 N/kg。箭头平移作比较，不表示真实作用点。',
  sources:[mit,stanford,review],
  assembly:[
   ['整机受力','研究对象包含旋翼。电机与旋翼的相互作用属于系统内力，外部空气对旋翼的作用才能计入整机的外力。'],
   ['四套旋翼','向上总力由四个同方向的力相加。动画不采用滑块数值推算转速，箭头与数值展示竖直受力。'],
   ['悬停条件','在给定初始静止、姿态保持和没有其他外力的条件下，竖直合力为零才能保持静止。']
  ]
 },
 attitude:{
  scope:context+'固定偏航，只讨论姿态几何。在右手世界坐标中，初始机头为 +Z、横轴为 +X、机体上方为 +Y。按此处约定，机身到世界的矩阵为 Rₓ(−θ) Rᶻ(φ)。不推算运动轨迹或飞行器响应。',
  sources:[angles,rotations,mit],
  assembly:[
   ['机头轴与横轴','机身初始水平，先俯仰使机头改变仰角，再绕当前机头方向横滚。机身、机臂及旋翼轴承座都随姿态变化。'],
   ['机身法线','机身上方单位法线是旋转后机身的 +Y 轴。取它与世界竖直向上单位向量的点积，按本课程约定得到 cos θ cos φ。'],
   ['参考线','场景中竖直细线固定在世界坐标。视角变化只影响屏幕投影，不改变三维夹角。']
  ]
 },
 yaw:{
  scope:context+'令机身水平，简化为固定竖直轴、恒定转动惯量的机身受力矩问题。两组旋翼各自保持匀速自转，不计相对角动量变化、陀螺耦合和其他力矩。数值以虚拟格计，不对应转速。弧箭头表示作用在机身一侧的力矩方向。',
  sources:[mit,stanford,fixedAxis,angles],
  assembly:[
   ['两组对角旋翼','同色桨尖属于同一旋向。橙色 A 组俯视顺时针自转，青色 B 组逆时针自转。在设定的匀速自转条件下，机身承受的反扭矩分别为正、负。'],
   ['绕轴的合力矩','每条滑块已经给出一对旋翼作用于机身的力矩总大小。取俯视逆时针为正，故合力矩等于 A 减 B。'],
   ['角加速度','转动惯量始终为正。合力矩的符号决定角加速度的符号，角速度的符号还取决于初始状态和作用时间。']
  ]
 }
}
