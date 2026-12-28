// A subject is the first decision. The same interdisciplinary lesson has
// exactly one home in the catalogue and can appear on multiple study paths.
export const domains=[
 {id:'math',name:'数学',color:'#345cf1',caption:'数、形与变化',topics:[
  ['calcproof','微积分的几何','riemannpair arearate cavsphere taylorcos'],
  ['identityproof','代数与三角恒等式','binocube geosum trigsum pascalpath focalparabola'],
  ['formproof','代数与几何证明','polygonangles squaregap completequad pointdistance'],
  ['partsproof','等分与测量','commonbase fracproduct doubletriangle trapezoid rimroll'],
  ['calculus','微积分与曲面','derivative disks tangentplane doubleint saddle torus helix'],
  ['spatial','向量与线性代数','cross determinant eigen dotproduct argand'],
  ['stats','统计与概率','chance binomial normalcurve mean'],
  ['functions','函数与方程','hyperbola ellipse sine parabola inverse line equation system signed'],
  ['sequences','幂、对数与数列','arithmetic expo logscale squarelaw'],
  ['geometry','平面几何','sinerule inscribed pythagoras similar triangle tangent cosine circle angle mirror fence area grid'],
  ['geometry3d','立体几何','spherecut dihedral lineplane cylinder cone box net'],
  ['arithmetic','数与运算','split place regroup array share clock fraction decimal scale ratio']
 ]},
 {id:'physics',name:'物理',color:'#f56a2a',caption:'从粒子到天体',topics:[
  ['mechanics','运动与力','spinmoment rolling inertia orbit kepler centripetal incline coaster projectile braking speed lever pressure buoyancy pendulum'],
  ['electric','电与磁','flux field cyclotron capacitor ohm series parallel emf transformer magnets circuit'],
  ['optics','光与成像','polarizer grating twoslit lens reflection refraction pinhole'],
  ['instruments','音乐与乐器声学','guitar panpipes xylophone'],
  ['waves','振动与波','beats wave spring standing doppler echo'],
  ['thermal','热学与流体','flow gaswork heatcap melting displacement thermometer']
 ]},
 {id:'chemistry',name:'化学',color:'#0c9987',caption:'物质的微观结构',topics:[
  ['bonds','分子结构','methane water co2 vsepr isomers ethane octa'],
  ['solids','晶格与材料','bcc crystal carbon salt'],
  ['elements','原子与元素','shells isotopes ions molarmass'],
  ['solutions','物质的量与溶液','phscale molarity mole solute'],
  ['gases','物质与变化','dynamicbalance mixture boyle conserve']
 ]},
 {id:'biology',name:'生命科学',color:'#469f40',caption:'从细胞到生态',topics:[
  ['cell','细胞与分子','respiration surface chloroplast membrane plant animal'],
  ['body','人体结构与功能','sarcomere heart lungs ear elbow'],
  ['plants','植物与发育','root flower stomata butterfly bean leaf'],
  ['systems','多样性与生态','productivity population canopy diversity ecosystem']
 ]},
 {id:'engineering',name:'工程与计算',color:'#7256ce',caption:'机械、设计与算法',topics:[
  ['combustion','发动机实验室','piston crank valves firing'],
  ['power','动力与传动','edrive turbofan watch gears screw winch pulley hydraulics'],
  ['aerospace','航天与深海','station submarine'],
  ['aircraft','无人机实验室','drone hover attitude yaw'],
  ['structures','结构与承载','bridge'],
  ['computing','算法与数据结构','growth shortest tree stack bubble'],
  ['digital','数字表达与逻辑','voxels runlength logic pixel binary']
 ]},
 {id:'earth',name:'地球与宇宙',color:'#187dbc',caption:'地貌、气象与星空',topics:[
  ['observatory','观测天文学','transit parallax binarystars magnitude'],
  ['world','地图与地质','seismic plates contour graticule timezone'],
  ['sky','地球与天体','eclipse planets moon earth seasons shadow'],
  ['weather','气象与水文','geowind dryparcel rivergrade tideline rainfall weathercock watershed']
 ]}
]
export const sortDifficulty=(a,b)=>(b.grade-a.grade)
export function groupCatalog(catalog){
 const index=new Map(catalog.map(c=>[c.id,c]))
 return domains.map(d=>{
  const topics=d.topics.map(([id,name,str])=>({id,name,lessons:str.split(' ').map(id=>index.get(id)).filter(Boolean).sort(sortDifficulty)})).filter(t=>t.lessons.length)
  return {...d,topics,lessons:topics.flatMap(t=>t.lessons).sort(sortDifficulty)}
 })
}
