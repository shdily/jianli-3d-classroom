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
 ])}
}
export async function loadBench(key){
 const [{lab},{investigations}]=await benches[key].load()
 return {lab,investigations}
}
