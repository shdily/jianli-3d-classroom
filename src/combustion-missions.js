import {crankState,timingState} from './combustion.js'

export const combustionMissions={
 crank:{
  prompt:'调整曲柄半径和连杆长度，让活塞行程为 90 mm，且下止点的活塞销中心位于曲轴中心上方 105 mm。',
  hint:'先用上下止点相距两个曲柄半径求出 r，再想下止点时连杆和曲柄是同向还是反向。',
  test:([r,L])=>{const g=crankState(r,L,Math.PI);return g.stroke===90&&g.bottom===105},
  why:'行程 2r 为 90 mm，所以 r 为 45 mm。下止点高度 L − r 为 105 mm，得到 L 为 150 mm。'
 },
 valves:{
  prompt:'选中 4 号缸观察排气门。让同一只排气门平均每秒开启 22.5 次，配气凸轮轴每分钟应转几圈？调出对应的曲轴转速。',
  hint:'同一只排气门在每个循环只开一次。先把每秒次数换成每分钟次数，再比较曲轴和凸轮轴的转速。',
  test:([n,c])=>c===4&&timingState(n,c).frequency===22.5,
  why:'4 号缸的同一只排气门每分钟开启 22.5 × 60 = 1350 次。凸轮轴转速为 1350 r/min，曲轴转速为 2700 r/min。'
 },
 firing:{
  prompt:'从所选缸点火开始，下一次恰好是 1 号缸点火。再把相邻点火之间的实际时间调到 10 ms。',
  hint:'沿 1 → 3 → 4 → 2 → 1 找出 1 号的前一个缸。相邻两次点火相差半圈，曲轴一整圈需要多少毫秒？',
  test:([n,c])=>{const t=timingState(n,c);return t.order[1]===1&&t.strokeMs===10},
  why:'应从 2 号缸开始观察。半圈用 10 ms，一圈用 20 ms，每秒可转 50 圈，曲轴转速为 3000 r/min。'
 }
}

