import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {geometryCanvas} from '../scripts/parts.mjs'
import {bridgeworksModels as models} from '../src/bridgeworks-models.js'

const restore=geometryCanvas(),stats={}
let scenes=0,frames=0
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const close=(x,y,tol=2e-6)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
function check(id,v,step,verify){
 const k=makeKit()
 try{
  models[id](k,v,step)
  const parts=Object.fromEntries(studyParts(k,{id}).map(p=>{
   assert(p.note&&p.nodes.length)
   return [p.name,p.nodes]
  }))
  let triangles=0
  k.root.traverse(o=>{
   if(o.isMesh&&!o.isSprite)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
  })
  stats[id]=Math.max(stats[id]||0,triangles)
  for(const t of [0,.25,.5,.75,1,.24,0]){
   k.ticks.forEach(tick=>tick(t))
   k.root.updateMatrixWorld(true)
   k.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
   verify(parts,t)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
function gaswork(p,d,step){
 check('gaswork',[p,d],step,(s,t)=>{
  const gas=bounds(s.缸内气体[0]),piston=bounds(s.活塞与密封环[0]),base=bounds(s.气缸底座[0])
  const seat=bounds(s.等截面气缸[0]),chart=bounds(s.压强体积图板[1])
  close(base.max.y,seat.min.y)
  close(base.max.y,chart.min.y)
  close(gas.min.y,seat.max.y)
  close(gas.max.y,piston.min.y)
  close(gas.max.y-gas.min.y,.731*(1+t*d))
  assert(bounds(s.活塞与密封环[1]).max.x<bounds(s.等截面气缸[1]).max.x)
  assert(bounds(s.压强表与导管[0]).min.z>bounds(s.等截面气缸[1]).max.z)
  const area=s.累积功的面积[0],cursor=world(s.等压过程线[1])
  close(cursor.x,.11+.715*(1+t*d))
  close(cursor.y,-1.176+.0142*p)
  close(area.scale.x*area.geometry.parameters.height/(.715*.0142),t*d*p)
  assert.equal(area.visible,t>0)
 })
}
function polarizer(I,a,step){
 const angle=a*Math.PI/180
 check('polarizer',[I,a],step,(s,t)=>{
  const shoes=s.光具滑座,track=bounds(s.光学导轨[6]),glass=bounds(s.理想偏振片[0])
  for(const i of [0,4,8])close(bounds(shoes[i]).min.y,track.max.y)
  close(bounds(shoes[7]).max.y,bounds(s.偏振片镜架[0]).min.y)
  assert.equal(s.偏振角刻度.at(-1).geometry.attributes.position.count,288)
  for(const [i,d] of [-1,1].entries()){
   const meter=i?s.透射光强表:s.入射光强表
   const post=meter.find(o=>o.geometry.parameters?.height>.2&&o.geometry.parameters.radiusTop===.064)
   close(bounds(post).min.y,bounds(shoes[i*8+3]).max.y)
   close(bounds(post).max.y,bounds(meter[2]).min.y)
   const level=i?I*Math.cos(angle)**2:I
   const arcs=meter.filter(o=>o.geometry.parameters?.radius===1.036)
   assert.equal(arcs.length,level>.0001?2:0)
   for(const arc of arcs)close(arc.geometry.parameters.arc*20/(2*Math.PI),level)
   const trace=i?s.透射电场:s.入射电场
   if(level<.0001){assert(!trace);continue}
   const pulse=world(trace[1])
   const amp=Math.sqrt(level/20)*.934*Math.sin(Math.PI*2*(pulse.x/1.21-t*2))
   close(pulse.y-.194,amp*(i?Math.cos(angle):1))
   close(pulse.z,amp*(i?Math.sin(angle):0))
   assert(d*pulse.x-.04>glass.max.x&&d*pulse.x+.04<3.043)
  }
 })
}
function flux(B,a,step){
 check('flux',[B,a],step,(s,t)=>{
  const field=s.匀强磁场[0],dots=s.磁场方向标记[0],floor=bounds(s.磁场演示底座[0]).max.y
  assert.equal(field.count,2*(2+Math.round(B*10)))
  assert.equal(dots.count,field.count)
  close(bounds(field).min.y,floor)
  assert(bounds(dots).min.y>floor)
  assert(bounds(s.线圈正法向.at(-1)).min.y>floor)
  const normal=world(s.线圈正法向.at(-1)).sub(world(s.线圈转轴[0])).normalize()
  close(normal.y,Math.cos(a*Math.PI/180))
  close(normal.x,Math.sin(a*Math.PI/180))
  const mat=new T.Matrix4()
  for(let i=0;i<dots.count;i++){
   dots.getMatrixAt(i,mat)
   const x=mat.elements[12]
   field.getMatrixAt(i,mat)
   close(x,mat.elements[12])
   for(const j of [1,3])assert(Math.abs(world(s.单匝正方形线圈[j]).x-x)>.1)
  }
  if(t===1)assert(bounds(dots).max.y<1.442+.164)
 })
}
try{
 for(let step=0;step<4;step++)for(let i=1;i<=5;i++){
  for(let j=1;j<=5;j++)gaswork(60+20*i,j/2,step)
  for(let j=0;j<=6;j++){
   polarizer(4*i,15*j,step)
   flux(i/10,j*30,step)
  }
 }
 console.log({scenes,frames,peakTriangles:stats})
}finally{restore()}
