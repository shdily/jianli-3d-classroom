// Keep lesson text and geometry out of unrelated classroom entries.
// A new bench needs a matching investigation list and a geometry test.
import {supplements} from './free-supplements.js'

export const levels={p:'小学',m:'初中',h:'高中',u:'大学'}
export const benches={
 p:{level:'p',title:'积木跷跷板',pose:[.37,.31],load:()=>Promise.all([
  import(/* webpackChunkName: "free-primary" */ './free/primary.js'),
  import(/* webpackChunkName: "free-primary" */ './free/primary-lessons.js')
 ])},
 m:{level:'m',title:'串并联电路',pose:[.18,.15],load:()=>Promise.all([
  import(/* webpackChunkName: "free-middle" */ './free/middle.js'),
  import(/* webpackChunkName: "free-middle" */ './free/middle-lessons.js')
 ])},
 h:{level:'h',title:'光学导轨',pose:[.30,.27],load:()=>Promise.all([
  import(/* webpackChunkName: "free-high" */ './free/high.js'),
  import(/* webpackChunkName: "free-high" */ './free/high-lessons.js')
 ])},
 u:{level:'u',title:'耦合振子',pose:[.24,.23],load:()=>Promise.all([
  import(/* webpackChunkName: "free-college" */ './free/college.js'),
  import(/* webpackChunkName: "free-college" */ './free/college-lessons.js')
 ])},
 pipes:{level:'p',title:'自制管乐器',pose:[.37,.31],load:()=>Promise.all([
  import(/* webpackChunkName: "free-pipes" */ './free/pipes.js'),
  import(/* webpackChunkName: "free-pipes" */ './free/pipes-lessons.js')
 ])},
 float:{level:'m',title:'浮沉与载重',pose:[.26,.20],load:()=>Promise.all([
  import(/* webpackChunkName: "free-float" */ './free/float.js'),
  import(/* webpackChunkName: "free-float" */ './free/float-lessons.js')
 ])},
 collision:{level:'h',title:'碰撞与动量',pose:[.27,.23],load:()=>Promise.all([
  import(/* webpackChunkName: "free-collision" */ './free/collision.js'),
  import(/* webpackChunkName: "free-collision" */ './free/collision-lessons.js')
 ])},
 polar:{level:'u',title:'偏振光实验',pose:[.42,.32],load:()=>Promise.all([
  import(/* webpackChunkName: "free-polar" */ './free/polar.js'),
  import(/* webpackChunkName: "free-polar" */ './free/polar-lessons.js')
 ])},
 shadow:{level:'p',title:'光影剧场',pose:[-.68,.24],load:()=>Promise.all([
  import(/* webpackChunkName: "free-shadow" */ './free/shadow.js'),
  import(/* webpackChunkName: "free-shadow" */ './free/shadow-lessons.js')
 ])},
 hoist:{level:'m',title:'滑轮与提升',pose:[.14,.105],load:()=>Promise.all([
  import(/* webpackChunkName: "free-hoist" */ './free/hoist.js'),
  import(/* webpackChunkName: "free-hoist" */ './free/hoist-lessons.js')
 ])},
 fringe:{level:'h',title:'双缝干涉',pose:[.34,.18],load:()=>Promise.all([
  import(/* webpackChunkName: "free-fringe" */ './free/fringe.js'),
  import(/* webpackChunkName: "free-fringe" */ './free/fringe-lessons.js')
 ])},
 transient:{level:'u',title:'RC 暂态与示波测量',pose:[.15,.22],load:()=>Promise.all([
  import(/* webpackChunkName: "free-transient" */ './free/transient.js'),
  import(/* webpackChunkName: "free-transient" */ './free/transient-lessons.js')
 ])},
 rgb:{level:'p',title:'三色光舞台',pose:[.24,.17],load:()=>Promise.all([
  import(/* webpackChunkName: "free-rgb" */ './free/rgb.js'),
  import(/* webpackChunkName: "free-rgb" */ './free/rgb-lessons.js')
 ])},
 belt:{level:'m',title:'皮带传动',pose:[.15,.12],load:()=>Promise.all([
  import(/* webpackChunkName: "free-belt" */ './free/belt.js'),
  import(/* webpackChunkName: "free-belt" */ './free/belt-lessons.js')
 ])},
 elastic:{level:'h',title:'弹簧测力与储能',pose:[.14,.10],load:()=>Promise.all([
  import(/* webpackChunkName: "free-elastic" */ './free/elastic.js'),
  import(/* webpackChunkName: "free-elastic" */ './free/elastic-lessons.js')
 ])},
 sampling:{level:'u',title:'采样与混叠',pose:[.12,.17],load:()=>Promise.all([
  import(/* webpackChunkName: "free-sampling" */ './free/sampling.js'),
  import(/* webpackChunkName: "free-sampling" */ './free/sampling-lessons.js')
 ])},
 pour:{level:'p',title:'量杯与排水',pose:[.18,.14],load:()=>Promise.all([
  import(/* webpackChunkName: "free-pour" */ './free/pour.js'),
  import(/* webpackChunkName: "free-pour" */ './free/pour-lessons.js')
 ])},
 swing:{level:'m',title:'单摆与计时',pose:[.12,.09],load:()=>Promise.all([
  import(/* webpackChunkName: "free-swing" */ './free/swing.js'),
  import(/* webpackChunkName: "free-swing" */ './free/swing-lessons.js')
 ])},
 launch:{level:'h',title:'平抛与落点',pose:[.12,.105],load:()=>Promise.all([
  import(/* webpackChunkName: "free-launch" */ './free/launch.js'),
  import(/* webpackChunkName: "free-launch" */ './free/launch-lessons.js')
 ])},
 string:{level:'u',title:'弦振动与驻波',pose:[.13,.105],load:()=>Promise.all([
  import(/* webpackChunkName: "free-string" */ './free/string.js'),
  import(/* webpackChunkName: "free-string" */ './free/string-lessons.js')
 ])},
 vernier:{level:'u',title:'游标卡尺与零点校正',pose:[.11,.10],load:()=>Promise.all([
  import(/* webpackChunkName: "free-vernier" */ './free/vernier.js'),
  import(/* webpackChunkName: "free-vernier" */ './free/vernier-lessons.js')
 ])},
 geartrain:{level:'p',title:'齿轮工坊',pose:[.18,.10],load:()=>Promise.all([
  import(/* webpackChunkName: "free-geartrain" */ './free/geartrain.js'),
  import(/* webpackChunkName: "free-geartrain" */ './free/geartrain-lessons.js')
 ])},
 rheostat:{level:'m',title:'滑动变阻器',pose:[.13,.14],load:()=>Promise.all([
  import(/* webpackChunkName: "free-rheostat" */ './free/rheostat.js'),
  import(/* webpackChunkName: "free-rheostat" */ './free/rheostat-lessons.js')
 ])},
 ramp:{level:'h',title:'斜面与摩擦',pose:[.1,.135],load:()=>Promise.all([
  import(/* webpackChunkName: "free-ramp" */ './free/ramp.js'),
  import(/* webpackChunkName: "free-ramp" */ './free/ramp-lessons.js')
 ])},
 michelson:{level:'u',title:'迈克耳孙干涉仪',pose:[.18,.16],load:()=>Promise.all([
  import(/* webpackChunkName: "free-michelson" */ './free/michelson.js'),
  import(/* webpackChunkName: "free-michelson" */ './free/michelson-lessons.js')
 ])},
 clockwork:{level:'p',title:'机械钟表',pose:[.09,.09],load:()=>Promise.all([
  import(/* webpackChunkName: "free-clockwork" */ './free/clockwork.js'),
  import(/* webpackChunkName: "free-clockwork" */ './free/clockwork-lessons.js')
 ])},
 hydraulic:{level:'m',title:'液压升降台',pose:[.12,.11],load:()=>Promise.all([
  import(/* webpackChunkName: "free-hydraulic" */ './free/hydraulic.js'),
  import(/* webpackChunkName: "free-hydraulic" */ './free/hydraulic-lessons.js')
 ])},
 plates:{level:'h',title:'平行板电容器',pose:[.17,.13],load:()=>Promise.all([
  import(/* webpackChunkName: "free-plates" */ './free/plates.js'),
  import(/* webpackChunkName: "free-plates" */ './free/plates-lessons.js')
 ])},
 selector:{level:'u',title:'速度选择器',pose:[.1,.11],load:()=>Promise.all([
  import(/* webpackChunkName: "free-selector" */ './free/selector.js'),
  import(/* webpackChunkName: "free-selector" */ './free/selector-lessons.js')
 ])},
 fractionbar:{level:'p',title:'分数拼条',pose:[.08,.09],load:()=>Promise.all([
  import(/* webpackChunkName: "free-fractionbar" */ './free/fractionbar.js'),
  import(/* webpackChunkName: "free-fractionbar" */ './free/fractionbar-lessons.js')
 ])},
 reflectionbench:{level:'m',title:'平面镜反射台',pose:[.1,.1],load:()=>Promise.all([
  import(/* webpackChunkName: "free-reflectionbench" */ './free/reflectionbench.js'),
  import(/* webpackChunkName: "free-reflectionbench" */ './free/reflectionbench-lessons.js')
 ])},
 induction:{level:'h',title:'理想变压器',pose:[.14,.13],load:()=>Promise.all([
  import(/* webpackChunkName: "free-induction" */ './free/induction.js'),
  import(/* webpackChunkName: "free-induction" */ './free/induction-lessons.js')
 ])},
 wheatstone:{level:'u',title:'惠斯通电桥',pose:[.09,.1],load:()=>Promise.all([
  import(/* webpackChunkName: "free-wheatstone" */ './free/wheatstone.js'),
  import(/* webpackChunkName: "free-wheatstone" */ './free/wheatstone-lessons.js')
 ])},
 cuboids:{level:'p',title:'立方块仓库',pose:[.28,.2],load:()=>Promise.all([
  import(/* webpackChunkName: "free-cuboids" */ './free/cuboids.js'),
  import(/* webpackChunkName: "free-cuboids" */ './free/cuboids-lessons.js')
 ])},
 mixing:{level:'m',title:'双液混温台',pose:[.13,.11],load:()=>Promise.all([
  import(/* webpackChunkName: "free-mixing" */ './free/mixing.js'),
  import(/* webpackChunkName: "free-mixing" */ './free/mixing-lessons.js')
 ])},
 turntable:{level:'h',title:'圆周运动台',pose:[.16,.18],load:()=>Promise.all([
  import(/* webpackChunkName: "free-turntable" */ './free/turntable.js'),
  import(/* webpackChunkName: "free-turntable" */ './free/turntable-lessons.js')
 ])},
 beatsbench:{level:'u',title:'双音拍频台',pose:[.09,.12],load:()=>Promise.all([
  import(/* webpackChunkName: "free-beatsbench" */ './free/beatsbench.js'),
  import(/* webpackChunkName: "free-beatsbench" */ './free/beatsbench-lessons.js')
 ])},
 trigbench:{level:'h',title:'螺旋与正弦',pose:[.28,.16],load:()=>Promise.all([
  import(/* webpackChunkName: "free-trigbench" */ './free/trigbench.js'),
  import(/* webpackChunkName: "free-trigbench" */ './free/trigbench-lessons.js')
 ])}
}
export async function loadBench(key){
 const bench=benches[key]
 const [[{lab},{investigations}],extra]=await Promise.all([bench.load(),supplements[key]?.()])
 return {lab,investigations:[...investigations,...(extra??[])]}
}
