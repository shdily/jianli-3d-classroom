import {keplerCalc} from './kepler.js'
export const keplerMissions={
 kepler:{
  prompt:'让行星在近点的速率为远点的三倍，同时让每个观测时段扫过整个椭圆面积的 10%。',
  hint:'拱点处速率比等于距离的反比。先把远、近距离调成 3 比 1，再按面积占比设置每个周期的等分数。',
  test:([e,n])=>{const q=keplerCalc(e,n);return Math.abs(q.speedRatio-3)<1e-9&&Math.abs(q.swept/q.area-.1)<1e-9},
  why:'离心率 0.5 对应的近点距离为 2.5、远点距离为 7.5。角动量守恒给出三倍速率比。观测时间占周期的十分之一，扫面也恰占十分之一。'
 }
}
