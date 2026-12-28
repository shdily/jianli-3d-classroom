// Keep lesson text and geometry out of unrelated classroom entries.
// A new bench needs a matching investigation list and a geometry test.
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
 ])}
}
// Fetch follow-up investigations alongside the apparatus, only for benches that use them.
const primary=()=>import(/* webpackChunkName: "free-extra-primary" */ './free/primary-lab-inquiries.js')
const middle=()=>import(/* webpackChunkName: "free-extra-middle" */ './free/middle-lab-inquiries.js')
const high=()=>import(/* webpackChunkName: "free-extra-high" */ './free/high-lab-inquiries.js')
const college=()=>import(/* webpackChunkName: "free-extra-college" */ './free/college-lab-inquiries.js')
const supplements={
 p:primary,pipes:primary,rgb:primary,shadow:primary,
 m:middle,float:middle,hoist:middle,belt:middle,swing:middle,
 h:high,collision:high,fringe:high,elastic:high,launch:high,
 u:college,polar:college,transient:college,sampling:college,string:college
}
export async function loadBench(key){
 const [[{lab},{investigations}],more]=await Promise.all([benches[key].load(),supplements[key]?.()])
 return {lab,investigations:more?[...investigations,...more.extra[key]]:investigations}
}
