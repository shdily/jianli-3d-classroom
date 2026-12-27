// Three independent, steady-state teaching models. Values are recomputed from
// physical inputs, not inferred from animation speed or from rounded readouts.
import {buildCycle} from './energy-cycle.js'
import {buildLine} from './energy-line.js'
import {buildHydro} from './energy-hydro.js'

const field='能源工程'
const input=(label,min,max,step,value,unit)=>({label,min,max,step,value,unit})
const read=(label,value,unit,digits=2)=>({label,value,unit,digits})
const test=(name,...values)=>({name,values})
const lens=(name,yaw,pitch,focus,height,note)=>({name,yaw,pitch,focus,height,note})
const skin={...input('观察方式',0,1,1,0,''),options:['剖开','合拢']}

// CSUN ME 370 Unit 11, slides 8–10. Same inlet and outlet pressures
// throughout. Only h4 changes with the turbine's isentropic efficiency.
// Enthalpy in kJ/kg, mass rates in kg/s, power in MW.
function cycle([mass,eta,water]){
 const h1=340.54,h2=350.79,h3=3625.8,h4s=2400.9
 const h4=h3-(h3-h4s)*eta/100
 const input=mass*(h3-h2)/1000,net=mass*((h3-h4)-(h2-h1))/1000
 const reject=mass*(h4-h1)/1000,rise=reject*1000/(water*4.186)
 return {net,input,reject,rise,eff:100*net/input,mass,water}
}
// DC sending-end power, pole-to-pole voltage and resistance of BOTH wires.
function line([send,voltage,resistance]){
 const current=send*1000/voltage,loss=current*current*resistance/1e6
 const receive=send-loss
 return {send,current,loss,receive,voltage,resistance,eff:100*receive/send}
}
function hydro([head,flow,efficiency,loads]){
 // A complete lamp consumes 0.1 kW. Calculate in tenths of W using the
 // integer input steps to avoid losing a lamp at exact power boundaries.
 const tenthW=98*head*Math.round(10*flow)*efficiency
 const generation=tenthW/10000,available=Math.floor(tenthW/1000)
 const lit=Math.min(available,loads)
 return {head,flow,loads,generation,available,lit,delta:(tenthW-loads*1000)/10000}
}

export const experiments=[
 {
  id:'energy-cycle',name:'蒸汽动力岛',field,stage:'大学',
  question:'锅炉送入的热量，为什么不能全部变成轴功？',
  params:[input('工质流量',5,30,1,20,'kg/s'),input('汽轮机等熵效率',85,100,1,90,'%'),input('冷却水流量',600,2400,100,1000,'kg/s'),skin],
  views:[
   lens('动力岛',.28,.39,[0,1.51,.18],9.43,'沿红橙色蒸汽管找到汽轮机，顺着蓝色回水管回到锅炉。前沿金色与青色两段分别表示净功和排热占比。'),
   lens('受热盘管',-.66,.26,[-4,2.45,0],5.9,'点外壳切换剖视。给水在盘管中吸热，经历升温、汽化和过热。管色只区分路径。'),
   lens('叶片与轴',.24,.55,[.52,2.6,-.65],3.9,'观察静叶与动叶交替排列。蒸汽膨胀做功，动叶带动同轴转子。提高等熵效率，比较相同焓降上限下的净功率。'),
   lens('管内与管外',-.23,.22,[.36,.94,1.58],3.35,'排汽在管外凝结，独立的青色冷却水从右往左穿过管内。只把冷却水流量加倍，观察它的温升。'),
   lens('冷却回路',.62,.58,[3.55,1.04,1.06],4.4,'外部冷却器把热量交给环境。跟随青色脉冲绕回凝汽器，看看这条水路有没有进入锅炉。')
  ],
  measure(values){const a=cycle(values);return [read('净轴功率',a.net,'MW'),read('循环热效率',a.eff,'%'),read('凝汽器排热率',a.reject,'MW'),read('冷却水温升',a.rise,'K')]},
  presets:[test('基准循环',20,90,1000,0),test('理想膨胀',20,100,1000,0),test('两倍冷却水',20,90,2000,0),test('整机外观',20,90,1000,1)],
  explain:'朗肯循环把同一份工质反复送过四个环节。给水泵对液体做功，锅炉供热，汽轮机让蒸汽膨胀做功，凝汽器把排汽冷凝成液体。热力学第二定律要求循环热机向冷源排热。即使汽轮机等熵效率达到 100%，循环仍有排热和泵耗。以基准值计算，工质吸热率约 65.50 MW，扣除泵耗的净轴功率约 21.84 MW，其余约 43.66 MW 由冷却水带走。增加冷却水流量会让同样的热量分给更多水。',
  formula:'h₄ = h₃ − ηₜ(h₃ − h₄ₛ)；P净 = ṁ[(h₃ − h₄) − (h₂ − h₁)]；Q̇入 = ṁ(h₃ − h₂)；η循环 = P净 / Q̇入；Q̇排 = Q̇入 − P净 = ṁ水 c ΔT',
  limit:'沿用 CSUN 例题的比焓 h₁、h₂、h₃、h₄ₛ，依次为 340.54、350.79、3625.8、2400.9 kJ/kg，分别对应泵前、泵后、汽轮机入口和等熵出口。稳态、固定排汽压力，忽略管损和动势能变化。水比热近取 4.186 kJ/(kg·K)。未建模换热面积、冷却辅机和发电机损耗，净轴功率不能直接当作上网电功率。动画速率仅示意。',
  challenge:{question:'把基准冷却水流量加倍，热效率会加倍吗？为什么？',answer:'不会。本模型固定了循环焓差，热效率约 33.35% 不变。排热率相同，冷却水温升约从 10.43 K 减到 5.21 K。实际机组还要考虑冷端条件对循环的影响。'},
  sources:[
   ['MIT OCW · 热力学 §5.2，朗肯循环','https://ocw.mit.edu/courses/res-2-008-thermodynamics-and-climate-change-summer-2020/mitres-2-008su22_book_new.pdf#page=162'],
   ['CSUN · ME 370 Unit 11，例题比焓与循环效率','https://www.csun.edu/~lcaretto/me370/unit11.pdf#page=2'],
   ['MIT OCW · 汽轮机等熵效率','https://ocw.mit.edu/courses/2-60j-fundamentals-of-advanced-energy-conversion-spring-2020/54a791b898a31befeea178f796efcd9c_MIT2_60s20_lec2.pdf#page=35'],
   ['美国能源部 · 换热器与表面式凝汽器','https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1018-93_VOL1.pdf#page=83'],
   ['OpenStax · 水的比热容','https://assets.openstax.org/oscms-prodcms/media/documents/university-physics-volume-2_-_WEB.pdf#page=31']
  ],
  related:['heatcap','flow','flux'],
  build(k,values){return buildCycle(k,cycle(values),values[3]===1)}
 },
 {
  id:'energy-line',name:'跨谷输电线',field,stage:'高中',
  question:'输送同样的功率，电压翻倍后导线发热会怎样变化？',
  params:[input('送端直流功率',10,60,5,40,'MW'),input('两线间送端电压',50,200,10,100,'kV'),input('往返总电阻',1,12,1,8,'Ω')],
  views:[
   lens('跨谷走廊',.31,.44,[0,1.49,.1],10.22,'两根线组成一条回路。对照亮点的相反方向和相同疏密，再观察接收端还剩多少功率。'),
   lens('送端换流',-.54,.39,[-4.62,1.41,0],4.65,'左岸机组的轴带动发电机。交流电先经换流再进入两条直流导线。点击换流站可作电压对照。'),
   lens('塔顶悬链',.88,.33,[0,3.1,0],3.65,'两侧绝缘子串把导线悬在金属塔身之外。亮点表示约定电流方向，导线周围的橙色标记体现损耗。'),
   lens('导线放大',.2,.32,[0,1.55,0],4.52,'放大看一段等效导线。亮环密度随电流变化，橙色短线表示发热功率。比较电压加倍和电阻减半的区别。'),
   lens('受端山城',.59,.4,[4.48,1.44,.1],4.65,'换流后向山城供能。前沿亮条中，蓝色是到达端的功率占比，橙色是两根线合计的损耗占比。')
  ],
  measure(values){const a=line(values);return [read('线路发热功率',a.loss,'MW',3),read('回路电流',a.current,'A',1),read('受端直流功率',a.receive,'MW',3),read('线路效率',a.eff,'%')]},
  presets:[test('基准输送',40,100,8),test('电压加倍',40,200,8),test('电阻减半',40,100,4),test('功率减半',20,100,8)],
  explain:'把两端换流设备之间的直流线路单独拿出来。送端两线间电压与电流相乘得到送端功率。电流沿一根导线去、沿另一根回来，两段都发热。回路总电阻已经包括两根导线，计算时只用一次。保持送端功率不变，电压越高，电流越小。电流减半，发热功率只剩四分之一。相同时间内，导线产生的焦耳热也只剩四分之一。',
  formula:'I = P送 / U送；P损 = I² R往返；P受 = P送 − P损；η线 = P受 / P送',
  limit:'双线直流稳态等效模型，忽略两端换流损耗、漏电和温度对电阻的影响。受端负载随选择相应调整。弧垂、塔距、导线绞股与机组均为示意。亮点表示约定电流，不表示电子速度或电能传播速度。发热功率不等于导线温度。',
  challenge:{question:'基准实验里把 100 kV 改成 200 kV，1 小时少损失多少电能？',answer:'电流从 400 A 减到 200 A。线路损耗从 1.28 MW 降到 0.32 MW。持续 1 小时，少损失 0.96 MWh，即 960 kWh。'},
  sources:[
   ['OpenStax · 欧姆定律与电功率','https://openstax.org/books/physics/pages/19-key-equations'],
   ['OpenStax · 高压输电与线路电阻损耗','https://openstax.org/books/university-physics-volume-2/pages/15-6-transformers'],
   ['美国能源部 · 直流输电线路与换流站','https://www.energy.gov/sites/default/files/2023-12/Grid%20Liftoff%20Webinar%20Final.pdf#page=22']
  ],
  related:['series','transformer','flux'],
  build(k,values){return buildLine(k,line(values))}
 },
 {
  id:'energy-hydro',name:'水电与山城',field,stage:'初中',
  question:'同样一股水，落差加倍能多点亮多少盏灯？',
  params:[input('净水头',10,40,5,20,'m'),input('过机流量',0,2,.1,1,'m³/s'),input('水轮机组总效率',60,90,5,80,'%'),input('百瓦灯需求',500,6000,100,3500,'盏')],
  views:[
   lens('山城全景',.29,.44,[0,1.19,.18],9.68,'水从左侧水库进入压力管，经水轮机排向下游。右岸暖色窗格的比例表示百瓦灯需求得到满足的程度。'),
   lens('水头尺',-.48,.31,[-4.04,2.21,.44],6.86,'比较水面与下游的高度。固定流量，把净水头从 20 m 提到 40 m，记录每秒能发多少电。'),
   lens('蜗壳与转轮',-.18,1.04,[.13,.98,.244],3.36,'移开上层机组和平台，俯看水流从蜗壳进入转轮，再向下排入尾水管。调到零流量，看看转轮和尾水的变化。'),
   lens('同轴发电',.59,.25,[.1,2.34,.15],2.61,'转轮通过竖轴带动发电机转子，线圈固定在周围。保持水头和流量不变，改变机组总效率。'),
   lens('山城灯光',.42,.43,[4.05,1.3,.2],4.72,'点击楼群改变需求。全部点亮后再增加水头，看看多出来的发电能力藏在哪个读数里。')
  ],
  measure(values){const a=hydro(values);return [read('可发电功率',a.generation,'kW',2),read('可带百瓦灯',a.available,'盏',0),read('满足需求',a.lit,'盏',0),read('供需差额',a.delta,'kW',2)]},
  presets:[test('山城傍晚',20,1,80,3500),test('水头加倍',40,1,80,3500),test('需求减少',40,1,80,2000),test('水流停止',20,0,80,3500)],
  explain:'净水头是扣除引水损失后，每单位重量的水能交给机组的能量，用米表示。流量告诉我们每秒有多少水经过转轮。水头越高，每千克水能给出的能量越多。流量越大，每秒经过的水越多。总效率把水轮机和发电机的损失都算进去。每盏假想灯要 100 W，能完整点亮几盏就取整数。供需差额为正表示有余量，为负表示仍有缺口。',
  formula:'可发电功率 = 水的密度 × 重力加速度 × 流量 × 净水头 × 总效率；每盏需求 0.1 kW；差额 = 可发电功率 − 全部需求功率',
  limit:'清水密度近取 1000 kg/m³，重力加速度取 9.8 m/s²。水位尺示意净水头，地形高度经过压缩。每次读数代表独立的稳态情景，忽略库容变化、电网与输配损失。灯是统一的假想负载，窗格显示覆盖比例。功率余量只表示可供能力，不会自动存起来。动画不预测转速。',
  challenge:{question:'保持 1 m³/s 和 80% 效率，净水头从 20 m 增至 40 m。若只需 2000 盏，会多亮几盏？',answer:'发电能力从 156.8 kW 增至 313.6 kW，可带灯数由 1568 增至 3136。需求只有 2000 盏，因此多亮的是 432 盏，仍有 113.6 kW 余量。'},
  sources:[
   ['美国能源部 · 水头、流量与水力发电','https://www.energy.gov/cmei/water/how-hydropower-works'],
   ['美国能源部 · 水轮机类型与混流式转轮','https://www.energy.gov/cmei/water/types-hydropower-turbines'],
   ['美国垦务局 · 水力反击式机组选型，功率关系','https://www.usbr.gov/tsc/techreferences/hydraulics_lab/pubs/EM/EM20.pdf#page=54'],
   ['美国地质调查局 · 引水管、转轮与发电机','https://www.usgs.gov/media/images/flow-water-produces-hydroelectricity']
  ],
  related:['flow','watershed','winch','flux'],
  build(k,values){return buildHydro(k,hydro(values))}
 }
]
