import {driveOutput} from './drive.js'

export const driveMissions={
 edrive:{
  prompt:'让差速器壳每分钟转 1200 圈，同时获得 480 牛·米的总转矩。',
  hint:'先用目标总转矩除以电机轴转矩 120 牛·米，再反推电机每分钟要转多少圈。',
  test:([n,i])=>{const o=driveOutput(n,i);return o.rpm===1200&&o.torque===480},
  why:'480 ÷ 120 = 4，选 18 齿带 72 齿。电机转速应为 1200 × 4 = 4800 转/分。两个要求同时满足。'
 }
}

