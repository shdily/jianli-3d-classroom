// Each reference supports an engineering principle, not this fictional layout.
export const evidence={
 submarine:{
  scope:'原创载人科考潜水器教学模型。只计算给定参考深度的静水压差。舱形、观察窗、外罩、设备布置、双推进器、紧固件尺寸与数量均为示意。剖面切口、移出距离和零件分组为展示所设。省略部分管路和密封细节，螺纹为可视化简化，水流非数值仿真。未做结构、水密性或下潜能力验证，不可用于实艇装配、操作或安全判断。',
  sources:[
   ['OpenStax《大学物理》卷一 §14.1，式 14.4','https://openstax.org/books/university-physics-volume-1/pages/14-1-fluids-density-and-pressure','静止且密度均匀的流体中，深度 h 处的绝对压强等于表面压强加 ρgh。本课单独给定密度、重力加速度与舱内压强。'],
   ['伍兹霍尔海洋研究所 · Alvin 载人潜水器常见问题','https://www.whoi.edu/what-we-do/explore/underwater-vehicles/hov-alvin/faqs/','说明球形载人舱、观察窗、框架、浮力材料、推进器和外部设备的功能分工。原型的数量与尺寸不用于本模型。'],
   ['美国国家深潜设施 · HOV Alvin 技术概览','https://ndsf.whoi.edu/alvin/','核对观察窗、传感器、机械臂、浮力材料、照明和成像等科考设备的实际用途。'],
   ['Journal of Ocean Engineering and Science 2(4), 2017, 293–300 · Non-linear buckling analysis of imperfect thin spherical pressure hull for manned submersible','https://doi.org/10.1016/j.joes.2017.11.001','球形耐压壳的外压稳定性还与几何缺陷等因素有关。论文研究对象和数值结果不等同于本教学模型。'],
   ['韩国船级社 · Rules for the Classification of Underwater Vehicles，2022，第 1 篇第 5 章第 403 节','https://www.krs.co.kr/KRRules/KRRules2022/data/DATA_OTHER/ENGLISH/rb05e000.pdf#page=29','观察窗开孔、窗座对透明件的支承以及开孔附近结构需要分别考虑。此处只引用工程概念，不作现行规范符合性判断。'],
   ['NASA RP-1228 · Fastener Design Manual','https://ntrs.nasa.gov/citations/19900009424','螺纹副、受夹件、垫圈和紧固件组的通用机械原理。该资料不提供本潜水器任何接头的设计证明。'],
   ['Journal of Robotics and Mechatronics 32(6), 2020 · Numerical Investigation on Hydrodynamic Performance of a Ducted Propeller for Vectored Underwater Robot','https://doi.org/10.20965/jrm.2020.p1259','导管、螺旋桨和尾流相互影响，流场和推力需要专门分析。动画只表示一种前进工况下的流向。']
  ],
  assembly:[
   ['载人耐压舱','舱体与观察窗等构成密封边界。球壳承受内外压差，模型正面的大圆切口用于显示座椅和控制台，实际舱体没有这个敞口。'],
   ['观察窗与承座','透明窗体由窗座支承，压圈及周向紧固件代表定位与保持结构。外部静水载荷经支承面传入舱体。形状和安装细节经过教学简化。'],
   ['导管推进器','支承件把中心驱动单元连接到固定导管，转轴带动桨叶旋转。前缘的独立护圈与支承法兰展示螺栓、垫圈及螺母夹持两件的连接关系。'],
   ['机械臂与夹爪','机械臂各段围绕关节轴转动，腕部连接两片活动夹指。轴端保持件限制轴向移动，夹指开合只示意自由度，不代表真实机构的动作范围。'],
   ['外罩与承载框架','罩板包覆部分外部设备，浮力材料利用排水体积提供浮力贡献，框架和安装支座把不同模块连成整体。外罩与密封载人舱承担不同任务。'],
   ['观测与供电模块','相机和照明阵列分开布置，声学仪器装在独立支座上。接插件和线缆代表供电或信号通路，省略真实系统的内部接线与穿舱密封。']
  ]
 }
}
