// References establish component function and equations. None is a bill of
// materials, assembly procedure or performance certification for this model.
export const evidence={
 edrive:{
  scope:'原创电驱桥示意。选用表贴式永磁同步电机、单级外啮合直齿轮和对称开放式差速器。只验算稳态无损、等速直行时的转速和转矩大小。转矩 120 牛·米、齿数、绕组布局、机壳尺寸、紧固件数量与螺纹比例均为教学设定。画面分组和移出方向便于观察，不能用作装配顺序。省略电池、逆变器、差速器内齿轮、部分轴承及润滑冷却细节。未验证强度、绝缘、热安全或真实车辆性能，不可据此拆装高压设备。',
  sources:[
   ['Vehicles 5(3), 2023 · Electric Motor and Transmission Integration for Light-Duty Electric Vehicles，第 2 节、式（1）与式（2）','https://www.mdpi.com/2624-8921/5/3/65','电机、减速级与车桥之间的转速和转矩换算。课堂只保留一对齿轮，使用总减速比和无损近似。'],
   ['美国能源部 · FY 2012 Advanced Power Electronics and Electric Motors Annual Progress Report，第 IV 章图 IV-10、IV-11','https://www1.eere.energy.gov/vehiclesandfuels/pdfs/program/2012_apeem_report.pdf#page=160','橡树岭国家实验室实物拆解记录可核对牵引电机、定子、转子和传动总成。报告实车有三根传动轴线，本模型采用两条平行轴线，未套用其速比与外形。'],
   ['MIT 6.685 · Electric Machines，讲义 7，§2','https://live.ocw.mit.edu/courses/6-685-electric-machines-fall-2013/c5edfb0f28f7c1b1b4d1588f179074c6_MIT6_685F13_chapter7.pdf','核对表面安装永磁体、气隙、常规定子铁芯与槽内绕组的相对位置。颜色仅用于辨认零件。'],
   ['普林斯顿大学 · Gears，Counting Teeth 与 Forces in Gears','https://www.princeton.edu/~timeteam/gears.html','两轮单位时间通过的齿数相同。分度圆上的等效切向力与半径共同决定轴上转矩。'],
   ['小原齿轮工业 · Root Clearance','https://khkgears.net/new/gear_knowledge/gear-nomenclature/root-clearance.html','按齿顶高 1 倍模数、齿根高 1.25 倍模数留顶隙。齿廓为有限采样的渐开线，未建精确齿根过渡曲线。'],
   ['MIT · A. Slocum，FUNdaMENTALS of Design，第 5 讲 Clutches & Differentials','https://pergatory.mit.edu/resources/FUNdaMENTALs%20Book%20pdf/FUNdaMENTALs%20Topic%205.PDF#page=40','理想对称差速器向两侧分配转矩，并允许转弯时内外轮转速不同。'],
   ['NTN · Rolling Bearings Handbook，第 1 章','https://www.ntnglobal.com/en/products/catalog/pdf/9012E.pdf#page=6','内圈、外圈、滚动体和保持架的组成。图中钢球只表现理想公转，省略保持架及接触变形。'],
   ['GKN Automotive · Constant velocity joints','https://www.gknautomotive.com/en/aftermarket/portfolio/constant-velocity-joints/','核对半轴内、外端万向节作用，以及防尘套和卡箍等配件的用途。'],
   ['NASA RP-1228 · Fastener Design Manual，1990','https://ntrs.nasa.gov/citations/19900009424','螺纹副预紧、受夹件和垫圈的通用原理。资料不能证明本示意模型的紧固件选型或安全性。']
  ],
  assembly:[
   ['定子与转子','外侧铜绕组和叠片铁芯随机壳保持静止。靠近轴的永磁体随转子旋转。气隙把两部分分开，电磁场跨越气隙传递转矩。'],
   ['电机端盖与支座','端盖法兰上的通孔与壳体侧紧固位置对应，轴向预紧使接合面受压。下方支座把壳体所受的支承载荷与反转矩传向外部结构。'],
   ['轴承与转子轴','轴承内圈随轴转动，外圈由壳体支承。钢球在内外圈之间传力，支承转子并保持其与定子之间的气隙。'],
   ['减速器齿轮副','小齿轮随电机轴转动，大齿轮通过连接法兰与差速器壳一起转动。每组齿轮具有相同模数和压力角，比较不同减速比时整对齿轮一起更换。'],
   ['差速器和驱动半轴','由大轮获得的转矩经差速机构传给左右半轴。波纹状防尘套包覆内侧万向节，卡箍保持套口贴合。转弯和打滑均未模拟。'],
   ['箱盖与紧固件','箱盖、密封垫和围壳形成接合面。六角头下的独立平垫圈扩大承压面积。六角头、光杆和螺纹属于同一根紧固件，图中未逐一刻画配合内螺纹。'],
   ['接线座与引线','三根带绝缘护套的电机相线通往画面外的逆变器。盖板螺钉只示意机械固定，模型未展示内部电气连接。']
  ]
 }
}

