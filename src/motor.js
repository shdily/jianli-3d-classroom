import {add,p,sources} from './courses.js'
sources.fourStroke=['NASA Glenn · 四冲程发动机与奥托循环','https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/internal-combustion-engine-otto-cycle/']
sources.fourStages=['NASA Glenn · 内燃机的各个阶段','https://www.grc.nasa.gov/WWW/K-12/BGP/engstage.html']
export const ignition=[1,3,4,2]
export const phases4=['进气','压缩','做功','排气']
export function strokeAt(angle,cylinder){
 const tau=4*Math.PI
 const raw=((angle-ignition.indexOf(cylinder)*Math.PI)%tau+tau)%tau
 const halfTurns=raw/Math.PI,rounded=Math.round(halfTurns)
 const phase=Math.abs(halfTurns-rounded)<1e-12?(rounded%4)*Math.PI:raw
 const stroke=Math.min(3,Math.floor(phase/Math.PI))
 return {phase,stroke,name:phases4[stroke]}
}
export function pistonState(angle,r=.431,length=1.043){
 const z=r*Math.sin(angle),y=r*Math.cos(angle)
 return {z,y,pin:y+Math.sqrt(length*length-z*z)}
}
export const engineRates=n=>({cam:n/2,frequency:n/120,total:n/30,cycle:120/n})
add('piston','工程',13,'直列四缸发动机的四个冲程',[p('曲轴转速',1800,600,4200,'r/min',300),p('观察气缸',1,1,4,'号')],'fourStroke',
'理想四冲程火花点火模型，假设点火次序为 1、3、4、2，匀速运行且各缸正常做功。忽略气门提前、迟闭、重叠及点火提前。动画按冲程慢放，颜色表示阶段，不是温度或压力实测。图示零件比例、传动附件及剖面作教学简化。',(n,c)=>{
 const {cam,frequency,total}=engineRates(n)
 return [`让曲轴以每分钟 ${n} 转运转。跟随 ${c} 号气缸，从进气到排气，看看一秒钟内四个缸总共做功几次。`,
 ['进气 · 活塞下行','进气门打开，活塞从上止点向下，气缸的容积增大，新鲜混合气进入。在这个理想模型里，一个冲程对应曲轴半转。','一个冲程　180°'],
 ['压缩 · 两阀关闭','活塞上行，两侧气门都关闭。气体受到压缩，温度、压力升高。此时曲轴快转完第一圈，凸轮轴只转了半圈。',`凸轮轴转速 = ${n} ÷ 2 = ${cam} r/min`],
 ['做功 · 推动曲轴','火花塞在压缩结束附近点火，燃气膨胀推下活塞。连杆把力传给偏离轴线的曲柄，使曲轴获得转矩。每缸每两转做功一次。',`每缸每秒　${n} ÷ 60 ÷ 2 = ${frequency} 次`],
 ['排气 · 完成循环','排气门打开，活塞上行排出废气。四个冲程共两转。四个气缸错开工作，把每缸的平均次数乘四就得到全机每秒的平均次数。',`全机每秒　4 × ${frequency} = ${total} 次`]]
},['理想四冲程发动机曲轴每分钟转 2400 圈，一个气缸平均每秒做功几次？',['20 次','40 次','80 次'],0,'每秒转 40 圈，每两圈才完成一次循环。每缸每秒做功 20 次，全机四缸合计 80 次。'])

