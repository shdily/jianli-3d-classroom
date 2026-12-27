const geometry=['普渡大学 · V. K. Ahire，机械工程硕士论文，2021，图 2.7 与式 2.34–2.36','https://scholarworks.indianapolis.iu.edu/server/api/core/bitstreams/bab7aa86-b83b-4942-a1a7-0113e7e911d5/content#page=48','论文给出了无偏置曲柄连杆机构的活塞高度与上止点位移公式。本课仅采用这部分平面几何，未移用论文中的柴油机燃烧模型。']
const cycle=['NASA Glenn · Internal Combustion Engine Stages','https://www.grc.nasa.gov/WWW/K-12/BGP/engstage.html','理想火花点火发动机从进气、压缩到膨胀做功和排气的顺序，阀门开闭与活塞运动之间的关系。']
const cam=['NASA Glenn · Engine Timing System','https://www.grc.nasa.gov/www/K-12/BGP/timing.html','四冲程正时传动使曲轴两转对应配气凸轮轴一转。历史机型的配气装置和点火结构有其特定设计，模型只引用相位关系。']
const order=['印度航空工程学院 IARE · Applied Thermodynamics-I，Firing Order','https://www.iare.ac.in/sites/default/files/IARE_ATD_LN.pdf#page=46','常见直列四缸曲柄布置中，1 和 4 号活塞同时到上止点。四冲程、均匀点火时可采用 1、3、4、2 顺序，间隔为 180°，也有其他排列。']
const spark=['福特 · 2.5L Duratec 发动机规格','https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G1752254&Uid=G1752253&buildtype=web&countryCode=USA&div=f&languageCode=en&userMarket=ZAF&vFilteringEnabled=False&variantid=7509','核对 1、3、4、2 式点火顺序的实际应用。这里只把它作为一个实例，展示的机构和转速范围独立设定。']
const timingStudy=['T. Tran 等 · SAE 2011-32-0579，电子可变气门正时研究','https://doi.org/10.4271/2011-32-0579','论文摘要记录了对汽油机气门重叠角的台架研究，说明实际发动机可以存在进、排气门同时开启的区间。本模型主动省略该区间。']

export const evidence={
 crank:{
  scope:'以滑动轴线通过曲轴主轴中心为前提，研究刚性连杆的平面位置约束。只计算活塞销中心高度、从上止点下降的距离和行程。模型各轴及外形尺寸为教学示意，未分析偏置、配合间隙、弹性变形、强度或受力。',
  sources:[geometry,cycle],
  assembly:[
   ['主轴与曲柄销','主轴中心为固定参考点。曲柄销相对主轴中心偏开距离 r，随曲轴转动绕主轴画圆。'],
   ['连杆与活塞销','连杆大头连曲柄销，小头连活塞销，两个铰点中心相距 L。滑动轴线限制活塞销横向移动。'],
   ['行程读数','活塞销在滑动方向的高度等于曲柄和连杆两个轴向投影之和。曲柄角为 0° 和 180° 时，两销对齐滑动轴线，对应上、下止点。']
  ]
 },
 valves:{
  scope:'理想化四冲程正时。以观察缸进气开始为 0°，模型中两次换气各占 180°，相应气门在冲程内部开启。边界表示转换时刻，未建模提前开启、迟闭、重叠、阀隙、弹簧动力学或真实升程。用匀速假设换算时间，播放速度为慢放。',
  sources:[cam,cycle,timingStudy],
  assembly:[
   ['正时传动','曲轴经固定速比的正时传动驱动配气凸轮轴。四个活塞冲程合计转角为曲轴 720°、凸轮轴 360°。'],
   ['凸轮与气门','凸轮轮廓使从动件产生位移，气门离开阀座后相应流道开启，回到阀座时关闭。模型只用开闭相位区分状态。'],
   ['进排气通道','观察缸在进气时接通进气侧，在排气时接通排气侧。压缩和膨胀做功阶段两侧气门关闭。方向和颜色只用于辨认阶段。']
  ]
 },
 firing:{
  scope:'直列四缸采用 1、3、4、2 顺序，每缸在 720° 周期内有一次做功开始。每次点火按压缩上止点记时，忽略点火提前、额外火花、失火、转速波动和燃烧延迟。观察缸改变计时起点。图中相位只用于说明先后关系和时间换算。',
  sources:[order,spark,cycle,cam],
  assembly:[
   ['曲柄相位','1、4 号活塞同位，2、3 号活塞同位。两组的曲柄方位相差 180°。同组活塞同步到达上止点时，两缸的循环相位相差 360°。'],
   ['点火事件','本课在每缸压缩结束处记一次点火。依次跨过四段 180° 后，又回到观察缸的下一次点火。'],
   ['缸号与时间轴','缸号标出物理位置，点火顺序标出事件次序。两者用途不同。给定匀速转动后，按事件间隔角与一圈的比例折算实际时间。']
  ]
 }
}

