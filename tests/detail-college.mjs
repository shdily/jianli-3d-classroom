import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {collegeModels} from '../src/college-models.js'
import {calculations as calc} from '../src/college.js'

const phases=[0,.0001,.13,.25,.347,.501,.75,.9999,1,.347,.03,0]
const tau=2*Math.PI
const near=(x,y,label='geometry')=>assert(Math.abs(x-y)<2e-6,label+' '+x+' / '+y)
const metrics={flow:{draw:0,tri:0,geo:0},orbit:{draw:0,tri:0,geo:0}}
let markerGap=Infinity,pipeGap=Infinity,wingGap=Infinity,earthGap=Infinity,scenes=0,frames=0
function belongs(o,part){
 while(o){
  if(o.userData.assembly)return o.userData.assembly.name===part
  o=o.parent
 }
 return false
}
function vertices(o,fn){
 const p=o.geometry.attributes.position,v=new T.Vector3(),matrix=new T.Matrix4()
 for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
  if(o.isInstancedMesh){
   o.getMatrixAt(j,matrix)
   matrix.premultiply(o.matrixWorld)
  }else matrix.copy(o.matrixWorld)
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(matrix)
   fn(v)
  }
 }
}
function run(id,settings,step,check){
 const k=makeKit()
 k.glow=()=>{} // Omit only the canvas halo in headless geometry checks.
 collegeModels[id](k,settings,step)
 const all=[]
 k.root.traverse(o=>all.push(o))
 const group=name=>all.filter(o=>belongs(o,name))
 const geo=all.filter(o=>o.geometry)
 const cost=metrics[id]
 cost.draw=Math.max(cost.draw,geo.length)
 cost.geo=Math.max(cost.geo,new Set(geo.map(o=>o.geometry)).size)
 const triangles=geo.filter(o=>o.isMesh).reduce((total,o)=>{
  const g=o.geometry
  return total+(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 },0)
 cost.tri=Math.max(cost.tri,triangles)
 assert(k.labels.length>=2&&k.labels.length<=4)
 for(const [o,{index,value}] of k.controls){
  assert(o.parent)
  const v=settings[index]
  const next=id==='orbit'?v===16000?8000:v+1000:index===0?v===2?.5:v+.25:v===3?1:v+1
  near(value,next,'档位')
 }
 const seek=t=>{
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
 }
 seek(0)
 for(const g of new Set(geo.map(o=>o.geometry)))for(const attr of Object.values(g.attributes))
  assert(attr.array.every(Number.isFinite),id+' attribute')
 const verify=check(k,group,settings,step)
 for(const t of phases){
  seek(t)
  assert(all.every(o=>o.matrixWorld.elements.every(Number.isFinite)))
  verify(t)
  frames++
 }
 scenes++
 dispose(k.root)
}

function checkFlow(k,group,[ratio,m],step){
 const R=.614*ratio,W=4.95
 const walls=group('圆管内壁').filter(o=>o.isMesh)
 assert.equal(walls.length,2)
 for(const [i,w] of walls.entries()){
  assert(w.material.transparent&&!w.material.depthWrite)
  vertices(w,({x,y,z})=>{
   near(Math.hypot(y,z),R+(i?.042:0),'管壁')
   near(Math.abs(x),2.28,'透明壁端面')
  })
 }
 for(const name of ['高压入口','低压出口']){
  const parts=group(name)
  const collar=parts.find(o=>o.geometry?.type==='LatheGeometry')
  const bolts=parts.find(o=>o.isInstancedMesh)
  assert.equal(bolts.count,16)
  const mat=new T.Matrix4(),p=new T.Vector3()
  for(let i=0;i<16;i++){
   bolts.getMatrixAt(i,mat)
   p.setFromMatrixPosition(mat)
   near(Math.abs(p.x)-bolts.geometry.parameters.height/2,W/2+.0405,'紧固件底面')
   near(Math.hypot(p.y,p.z),R+.048,'紧固半径')
  }
  let joint=Infinity,inner=Infinity
  vertices(collar,({x,y,z})=>{
   joint=Math.min(joint,Math.abs(x))
   inner=Math.min(inner,Math.hypot(y,z))
  })
  near(joint,2.28,'套筒接口')
  near(inner,R,'连续内径')
  for(const ring of parts.filter(o=>o.geometry?.type==='TorusGeometry')){
   const {radius,tube,tubularSegments:n}=ring.geometry.parameters
   assert((radius-tube)*Math.cos(Math.PI/n)>R,'端环侵入流道')
  }
 }
 const saddles=group('水平管支架').filter(o=>o.geometry?.type==='ExtrudeGeometry')
 assert.equal(saddles.length,2)
 assert.equal(saddles[0].geometry,saddles[1].geometry)
 for(const seat of saddles){
  let min=Infinity
  vertices(seat,({x,y,z})=>{
   assert(Math.abs(x)>2.28&&Math.abs(x)<2.4)
   min=Math.min(min,Math.hypot(y,z)-R)
  })
  near(min,.077,'弧座贴合')
 }
 const gauge=group('压差表与引压管')
 const leads=gauge.filter(o=>o.geometry?.type==='TubeGeometry')
 assert.equal(leads.length,2)
 for(const lead of leads)vertices(lead,({x,y,z})=>{
  pipeGap=Math.min(pipeGap,Math.hypot(y,z)-R)
  assert(y> -1.4075||z>.793,'引压管与底座干涉')
  assert(Math.abs(x)<2.395,'引压管与套圈干涉')
 })
 const needle=gauge.find(o=>o.geometry?.parameters?.radiusTop===.019)
 const measured=new T.Vector3(0,1,0).applyQuaternion(needle.quaternion)
 near(Math.atan2(measured.y,measured.x),(1.196-m*.348)*Math.PI,'压差刻度')
 const rails=group('轴向流线').find(o=>o.isLineSegments)
 const {position,color}=rails.geometry.attributes
 assert.equal(position.count,56)
 assert.equal(color.count,position.count)
 const tracer=group('示踪粒子'),grains=tracer.find(o=>o.isInstancedMesh)
 const dots=tracer.find(o=>o.isPoints).geometry.attributes
 assert.equal(grains.count,84)
 assert.equal(dots.position.count,grains.count*4)
 if(step===1||step===3){
  const surface=group('流速分布面').find(o=>o.geometry?.type==='LatheGeometry')
  vertices(surface,({x,y,z})=>near(x,.28+1.39*(1-(y*y+z*z)/R**2),'抛物面'))
  const arrows=group('各层流速').filter(o=>o.isGroup)
  assert.equal(arrows.length,7)
  for(const arm of arrows){
   const bounds=new T.Box3().setFromObject(arm,true)
   const fraction=arm.children[0].position.y/R
   near(bounds.min.x,.28)
   near(bounds.max.x,.28+1.39*(1-fraction*fraction),'径向速度')
  }
 }
 if(step===2){
  const section=group('通流截面').find(o=>o.geometry?.parameters?.height===.019)
  near(section.geometry.parameters.radiusTop,R)
 }
 const {volumeRate,velocity}=calc.flow(ratio,m)
 near(velocity,m*ratio**2)
 near(volumeRate,velocity*ratio**2)
 const mat=new T.Matrix4(),v=new T.Vector3()
 const starts=Array.from({length:grains.count},(_,i)=>{
  grains.getMatrixAt(i,mat)
  return mat.elements[12]
 })
 return t=>{
  for(let i=0;i<grains.count;i++){
   grains.getMatrixAt(i,mat)
   v.setFromMatrixPosition(mat)
   const rail=2*Math.floor(i/3),r=Math.hypot(v.y,v.z)
   near(v.y,position.getY(rail));near(v.z,position.getZ(rail))
   near(v.y,position.getY(rail+1));near(v.z,position.getZ(rail+1))
   near(position.getX(rail),-W/2);near(position.getX(rail+1),W/2)
   markerGap=Math.min(markerGap,R-r-grains.geometry.parameters.radius)
   const speed=1-(r/R)**2,turns=(v.x-starts[i])/W-1.42*speed*t
   near(turns,Math.round(turns),'归一化层流速度')
   assert(Math.abs(v.x)<=W/2+1e-6)
   for(let j=0;j<4;j++){
    near(dots.position.getX(4*i+j),Math.max(-W/2,v.x-.044*j*speed),'尾迹')
    near(dots.position.getY(4*i+j),v.y)
    near(dots.position.getZ(4*i+j),v.z)
   }
   near(dots.hue.getX(i*4),color.getX(rail))
   near(dots.hue.getY(i*4),color.getY(rail))
   near(dots.hue.getZ(i*4),color.getZ(rail))
  }
 }
}

function checkOrbit(k,group,[radius],step){
 const R=2.32,earth=R*6371/radius
 const {speed,period}=calc.orbit(radius)
 near(period*speed,tau*radius,'周期')
 near(speed*speed*radius,398600,'引力参数')
 const planet=group('地球与经纬网').filter(o=>o.isMesh)
 near(planet[0].geometry.parameters.radius,earth)
 near(planet[1].geometry.parameters.radius,earth*1.035)
 const map=planet[0].material.uniforms.mask.value.image
 assert(map.data.some(x=>x===0)&&map.data.some(x=>x===255))
 const track=group('已飞过的轨道弧')[0]
 const {geometry:g}=track
 const {tubularSegments:columns,radialSegments:sides,tube}=g.parameters
 const sat=group('卫星主体').find(o=>o.isGroup)
 const panel=group('太阳能帆板')
 assert.equal(panel.filter(o=>o.geometry?.parameters?.height===.014).length,2)
 assert.equal(panel.find(o=>o.isInstancedMesh).count,10)
 for(const o of panel)if(o.geometry){
  vertices(o,({x,y,z})=>{
   const d=Math.hypot(y,Math.hypot(x,z)-R)
   wingGap=Math.min(wingGap,d-tube)
   assert(y<-.035,'翼板越过轨道平面')
   assert(Math.abs(z)<1.3-6*.036,'帆板遮挡速度箭头')
  })
 }
 sat.traverse(o=>{
  if(o.geometry&&!o.isSprite)vertices(o,v=>{earthGap=Math.min(earthGap,v.length()-1.035*earth)})
 })
 const antenna=group('卫星天线')
 const dish=antenna.find(o=>o.geometry?.type==='LatheGeometry')
 const feed=antenna.find(o=>o.geometry?.type==='SphereGeometry')
 const focal=feed.getWorldPosition(new T.Vector3()).y-.33
 for(const p of dish.geometry.parameters.points.slice(0,10)){
  near(p.y-.33,p.x**2/(4*focal),'馈源焦距')
 }
 const centre=new T.Vector3(),point=new T.Vector3(),ray=new T.Vector3()
 const column=(index,phase)=>{
  centre.set(0,0,0)
  for(let j=0;j<sides;j++){
   point.fromBufferAttribute(g.attributes.position,j*(columns+1)+index).applyMatrix4(track.matrixWorld)
   centre.add(point)
  }
  centre.divideScalar(sides)
  near(centre.x,R*Math.cos(phase*tau),'弧段 x')
  near(centre.y,0,'轨道平面')
  near(centre.z,-R*Math.sin(phase*tau),'弧段 z')
 }
 return t=>{
  const end=g.drawRange.count/(6*sides)
  assert.equal(end,Math.ceil(t*columns),'轨迹须覆盖完整截面')
  for(let i=0;i<end;i++)column(i,i/columns)
  column(end,t)
  sat.getWorldPosition(point)
  near(centre.distanceTo(point),0,'弧尾和卫星中心')
  near(point.length(),R,'轨道半径')
  if(step){
   const shaft=part=>group(part).find(o=>o.geometry?.parameters?.radiusTop>0)
   const axis=part=>ray.set(0,1,0).transformDirection(shaft(part).matrixWorld)
   const v=axis('切向速度')
   near(v.dot(point),0,'切向方向')
   near(v.x,-Math.sin(t*tau));near(v.z,-Math.cos(t*tau))
   near(axis('地球引力方向').dot(point),-R,'向心方向')
  }
 }
}
for(let step=0;step<4;step++){
 for(let ratio=.5;ratio<=2;ratio+=.25)for(let m=1;m<=3;m++)run('flow',[ratio,m],step,checkFlow)
 for(let r=8000;r<=16000;r+=1000)run('orbit',[r],step,checkOrbit)
}
assert(markerGap>.006&&pipeGap>.13)
assert(wingGap>.015&&earthGap>.18)
assert(metrics.flow.draw<=64&&metrics.flow.tri<38000)
assert(metrics.orbit.draw<=34&&metrics.orbit.tri<42000)
const round=x=>Number(x.toFixed(6))
console.log('flow orbit',{scenes,frames,markerGap:round(markerGap),pipeGap:round(pipeGap),
 wingGap:round(wingGap),earthGap:round(earthGap),metrics})
