// A starting variable and a concrete observation for each experiment.
// Students can switch the comparison to any other control.
const tasks={
 'landscape-cistern':[3,'换大水箱，再看看花园里还会流进多少水。'],
 'landscape-lock':[1,'让船从低处升到上游，找一找水面升到哪里。'],
 'landscape-shadow':[1,'小标杆的影子不变，拉长旗杆的影子，猜猜哪根旗杆更高。'],
 'instrument-balance':[1,'先往右盘添一枚大砝码。指针往哪边偏？再用小砝码试试。'],
 'apparatus-spring':[1,'钩码不变，换一根硬一些的弹簧。分别比较伸长量和测力计示数。'],
 'apparatus-photometer':[2,'保持两盏灯的亮度不变，移动探头，让两面的照度差接近零。'],
 'landscape-ice':[1,'让两块冰按相同比例融化，对比两个水槽的水位变化。'],
 'landscape-sonar':[0,'保持声速和探头位置不变，把回波时间减半。比较单程声程和水深。'],
 'landscape-quake':[3,'震源位置不动，依次查看三座台站。哪一站两种波的到达时间最接近？'],
 'instrument-micrometer':[1,'完整圈数不变，微分筒每转一格，测量间隙改变多少？'],
 'energy-hydro':[0,'水流量和效率不变，试着加大落差。比较可带灯数和实际需求。'],
 'element-atlas':[0,'把原子序数从 18 调到 19。观察高亮位置和周期数怎样改变。'],
 'apparatus-resonance':[1,'固定频率和声速，比较相邻共鸣位置的空气柱长度差与波长。'],
 'apparatus-compass':[0,'改变电流方向，分别检查偏角和合磁场大小能否反映方向。'],
 'apparatus-rings':[2,'固定波长和曲率半径，比较暗环级次与半径平方的变化。'],
 'apparatus-atwood':[1,'先固定左端质量，调整右端直到两端平衡，再增加右端质量并观察加速度。'],
 'landscape-polar':[1,'固定纬度和当地时刻，切换季节。比较午夜的太阳高度与昼长。'],
 'instrument-scope':[2,'调整水平时基，用一周期跨越的横格数检验信号周期是否改变。'],
 'instrument-microscope':[0,'保持样品刻度不变，切换物镜。比较视野直径与总放大倍数的乘积。'],
 'energy-line':[1,'固定送端功率与线路电阻，比较升压前后的电流比和发热功率比。'],
 'element-shells':[0,'切换甲粒子，寻找电子数相同而质子数不同的一对粒子。'],
 'thermal-calorimeter':[3,'保持两份水的质量和初温不变，把量热器的热容调到零。比较两次平衡温度，找出热水放出的热量去了哪里。'],
 'gas-piston':[0,'保持温度不变，把体积减半。压力表的读数和 pV 各会怎样变化？'],
 'machine-planetary':[1,'固定太阳轮转速，令内齿圈反转。由转速约束预测行星架反转的临界点。'],
 'instrument-spectrometer':[0,'保持刻线密度和衍射级次不变，比较波长比与衍射角正弦之比。'],
 'energy-cycle':[2,'固定工质流量与汽轮机效率，改变冷却水流量。用排热率和温升核对能量平衡。'],
 'element-ionization':[1,'固定参照元素，更换待测元素。比较电离能差的符号与柱高次序。']
}

export function observation(exp){
 const [index,note]=tasks[exp.id]||[0,exp.question]
 const title={小学:'动手试一试',初中:'只改一个条件',高中:'先预测，再验证',大学:'检验模型'}[exp.stage]
 return {index,note,title}
}

export function comparisonValues(exp,values,index){
 const p=exp.params[index],v=values[index],next=values.slice()
 // Prefer a one-variable preset while keeping every other live value intact.
 const match=exp.presets.find(s=>s.values[index]!==v&&values.every((x,i)=>i===index||s.values[i]===x))
 next[index]=match?.values[index]??(v!==p.value?p.value:v-p.min>=p.max-v?p.min:p.max)
 return next
}
