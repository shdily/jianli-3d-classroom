export const orbitalMissions={
 station:{prompt:'让外环每 20 秒转一圈，并使向心加速度介于 9.8 与 9.9 m/s² 之间。',hint:'先算一分钟能转几圈，再用 a = ω²r 调整半径。',test:([r,n])=>60/n===20&&r*(Math.PI*n/30)**2>9.8&&r*(Math.PI*n/30)**2<9.9,why:'每分钟 3 圈时，角速度是 π/10 rad/s。半径 100 m 时向心加速度是 π² m/s²，约为 9.87 m/s²。'}
}
