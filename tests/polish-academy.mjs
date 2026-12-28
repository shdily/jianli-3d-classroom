import assert from 'node:assert/strict'
import * as T from 'three'
import {academyModels} from '../src/academy-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const {sin,cos,PI,hypot,abs,min,max}=Math,tau=2*PI
const V=(...xyz)=>new T.Vector3(...xyz),bounds=node=>new T.Box3().setFromObject(node,true)
const near=(a,b)=>assert(abs(a-b)<4e-7,a+' ≠ '+b)
const xyz=(node,x,y,z)=>near(node.position.distanceTo(V(x,y,z)),0)
const values=(count,start=1,d=1)=>Array.from({length:count},(_,j)=>start+j*d)
let scenes=0,frames=0
function run(id,first,second,inspect){
 for(const a of first)for(const b of second)for(let step=0;step<4;step++){
  const k=makeKit(),parts={}
  academyModels[id](k,[a,b],step)
  k.root.traverse(o=>{
   const part=o.userData.assembly
   if(part)(parts[part.name]??=[]).push(o)
  })
  assert(k.controls.size>0)
  const animate=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  const sample=()=>{
   const state=[]
   k.root.traverse(n=>state.push(...n.matrixWorld.elements))
   assert(state.every(Number.isFinite))
   return state
  }
  animate(.37)
  const firstPose=sample()
  const count=step===2?36:4
  for(let j=0;j<=count;j++){
   animate(j/count)
   inspect(parts,a,b,j/count,step)
  }
  animate(.37)
  assert.deepEqual(sample(),firstPose)
  scenes++
  dispose(k.root)
 }
}

function faceplate(parts){
 const [board,...hardware]=parts
 const box=bounds(board)
 for(const part of hardware)assert(box.intersectsBox(bounds(part)))
}
const restore=geometryCanvas()
try{
 run('coaster',[5,8],[0,4],(parts,H,h,t)=>{
  const tires=parts.车轮
  assert.equal(tires.length,4)
  for(const tire of tires){
   const roller=tire.parent
   const shaft=roller.children.find(o=>o.geometry?.type==='LatheGeometry'&&!tires.includes(o))
   const center=tire.getWorldPosition(V())
   const out=V(0,0,Math.sign(tire.position.z)).transformDirection(roller.matrixWorld)
   const hit=(obj,start,dir)=>{
    const [face]=new T.Raycaster(start,dir).intersectObject(obj,false)
    assert(face,'missing wheel or axle surface')
    return face.distance
   }
   // Check both sides of the joint separately, including the surfaces
   // exposed in the parts view. Sample all facets at mid-travel.
   const count=t===.5?320:3
   for(let i=0;i<count;i++){
    const angle=tau*i/count+.0012
    const radial=V(cos(angle),0,sin(angle)).transformDirection(tire.matrixWorld)
    const offset=(d)=>center.clone().addScaledVector(radial,d)
    const bore=hit(tire,center,radial)
    const hub=.09-hit(shaft,offset(.09),radial.clone().negate())
    assert(bore-hub>.000049&&bore-hub<.0007)
    const seat=hit(shaft,offset(.039),out)
    const side=.1-hit(tire,offset(.039).addScaledVector(out,.1),out.clone().negate())
    near(seat,side)
    near(side,.033)
   }
  }
 })
 run('spherecut',values(4,5),values(5,0),(parts,R,d,t)=>{
  const [rim,marker]=parts.截面圆周,p=marker.position
  const y=d*1.84/R,r=1.84*Math.sqrt(1-(d/R)**2)
  near(p.length(),1.84)
  xyz(marker,r*cos(t*tau),y,-r*sin(t*tau))
  near(rim.geometry.parameters.radius,r)
  if(t)return
  const panel=parts.截平面[0],cut=parts.截面圆盘[0]
  near(cut.geometry.parameters.radiusTop,r)
  const hits=x=>new T.Raycaster(V(x,3,0),V(0,-1,0)).intersectObject(panel,false).length
  assert.equal(hits(.8*r),0)
  assert(hits(1.96)>0)
 })
 run('dotproduct',values(4),values(9,30,15),(parts,b,angle,t)=>{
  const [board]=parts.单位方格板,handle=parts['向量 b 的终点'][0]
  const marker=parts.垂足定位线[1],rad=angle*PI/180
  xyz(marker,.81*b*cos(rad),-1.48+(1-t)*.81*b*sin(rad),.19)
  assert.equal(!!parts.投影向量,angle!==90)
  assert(marker.position.distanceTo(handle.position)>.125+.054)
  if(!t)assert(bounds(board).max.z<bounds(handle).min.z)
 })
 run('argand',values(4,.5,.5),values(8,0,45),(parts,k,deg,t)=>{
  const marker=parts.变换轨迹点[0]
  const rho=.666*Math.SQRT2*(1+min(3*t,1)*(k-1)),angle=PI/4+max(0,(3*t-1)/2)*deg*PI/180
  xyz(marker,rho*cos(angle),rho*sin(angle),.392)
  if(!t){
   faceplate(parts.复平面底板)
   assert.equal(parts.等模圆.length,k===1?1:2)
   assert(bounds(parts.乘积端点[0]).max.z<bounds(marker).min.z)
  }
 })
 run('tangentplane',values(5,-1,.5),values(5,-1,.5),(parts,a,b,t)=>{
  const [bowl]=parts.旋转抛物面,[high]=parts.曲面取样点,[low]=parts.平面取样点
  const d=.62*abs(cos(t*tau)),x=a+(a>0?-d:d),y=b+(b>0?-d:d)
  xyz(high,1.35*x,.89*(x*x+y*y)/2-.94,-1.35*y)
  near(high.position.distanceTo(low.position),.89*d*d)
  near(high.position.distanceTo(parts.竖直测量探针[0].position),0)
  assert.equal(parts.近似误差线[0].visible,d>1e-6)
  if(t)return
  const {position,normal}=bowl.geometry.attributes
  const i=(1.5-b)*20*61+(1.5+a)*20
  near(V().fromBufferAttribute(position,i).distanceTo(parts.切点[0].position),0)
  near(V().fromBufferAttribute(normal,i).dot(V(-.89*a,1.35,.89*b).normalize()),1)
 })
 run('doubleint',values(5),values(4),(parts,a,b,t,step)=>{
  const [slab]=parts.矩形底板,[frame]=parts.移动截面框
  const scale=min(4.33/a,3.46/b,1.37),v=3.14/(a+b)
  xyz(parts.截面顶端动点[0],a*scale/2,(a+t*b)*v-1.43,scale*b*(.5-t))
  near(frame.position.z,-scale*b*t)
  near(frame.children[1].position.y,(a/2+t*b)*v-1.43)
  if(t)return
  slab.geometry.computeBoundingBox()
  const top=slab.position.y+slab.geometry.boundingBox.max.y
  near(top,-1.43)
  near(frame.children[0].position.y-frame.children[0].geometry.parameters.height/2,top)
  if(step===2){
   let sum=0
   for(const column of parts.中点取样柱){
    const h=column.geometry.parameters.height
    near(column.position.y-h/2,top)
    sum+=h/v
   }
   near(sum,a*b*(a+b)/2)
  }
 })
 run('eigen',values(9,-2,.5),values(5,0),(parts,b,L,t)=>{
  const x=2+b,y=1+2*b,s=1.76/max(2,abs(x),abs(y),abs(L*b),L)
  xyz(parts.变换前后对照点[0],s*(1+(x-1)*t),s*(b+(y-b)*t),.483)
  if(t)return
  faceplate(parts.向量坐标板)
  xyz(parts.候选终点环[0],s*L,s*b*L,.23)
  near(parts.两终点的偏差?.[0].geometry.parameters.height??0,s*hypot(x-L,y-L*b))
 })
 run('cyclotron',[-1,1],values(4),(parts,sign,B,t)=>{
  const [particle]=parts.带电粒子,[panel]=parts.磁场调节盘
  const p=particle.getWorldPosition(V()),angle=-sign*t*tau
  near(p.distanceTo(V(1.59*cos(angle),1.59*sin(angle),0)),0)
  near(particle.rotation.z+particle.parent.rotation.z,0)
  const arrow=name=>parts[name][0].children[1].getWorldPosition(V()).sub(p).normalize()
  near(arrow('切向速度').dot(p),0)
  near(arrow('洛伦兹力').dot(p),-1.59)
  near(arrow('切向速度').cross(V(0,0,sign)).dot(arrow('洛伦兹力')),1)
  if(t)return
  const front=panel.position.z+panel.geometry.parameters.height/2
  for(const field of parts.匀强磁场){
   const box=bounds(field)
   assert(box.min.z<=front&&box.max.z>front)
   assert(box.max.z<bounds(particle).min.z)
  }
 })
}finally{restore()}
console.log('academy polish',{scenes,frames})
