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
 run('standing',values(5,1,.5),values(5),(parts,L,n,t)=>{
  const deck=bounds(parts.弦架底座[0].children[0])
  const [cable]=parts.驻波弦
  for(const [i,peg] of [parts.弦长调节端[0],parts.谐波选择端[0]].entries()){
   const [foot,stem,barrel,pin,seat,...bolts]=peg.children
   // The moving end section must stay centred at its fixed peg.
   const attr=cable.geometry.attributes.position
   const first=i?0:attr.count-11,centre=V()
   for(let j=0;j<10;j++)centre.add(V().fromBufferAttribute(attr,first+j))
   near(centre.multiplyScalar(.1).applyMatrix4(cable.matrixWorld).distanceTo(peg.getWorldPosition(V())),0)
   if(t)continue
   const base=bounds(foot),post=bounds(stem),cap=bounds(barrel),arm=bounds(pin)
   near(base.min.y,deck.max.y)
   assert(base.min.x>deck.min.x&&base.max.x<deck.max.x)
   near(base.max.y,post.min.y);near(post.max.y,bounds(seat).min.y)
   near(i?arm.max.x:arm.min.x,i?cap.min.x:cap.max.x)
   near(bounds(bolts[0]).max.z,cap.min.z);near(bounds(bolts[2]).min.z,cap.max.z)
   for(const j of [1,3])near(bounds(bolts[j]).min.y,base.max.y)
   // Probe opposite surfaces inside every facet, not just their vertices.
   const p=barrel.getWorldPosition(V())
   for(let j=-10;j<10;j++){
    const x=p.x+.052*(sin(j*tau/64)+sin((j+1)*tau/64))
    const hit=(target,dir)=>new T.Raycaster(V(x,p.y-.35*dir,p.z+.093),V(0,dir,0)).intersectObject(target)[0]
    near(hit(barrel,1).point.y,hit(seat,-1).point.y)
   }
  }
 })
 run('centripetal',values(4,2),[2,6],(parts,R,v,t)=>{
  for(const wheel of parts.车轮与轮毂){
   const pivot=wheel.parent,side=Math.sign(pivot.position.x)
   const axle=parts.前后车轴.find(a=>a.position.z===pivot.position.z)
   const [tire,hub,mark]=wheel.children
   const a=axle.geometry.parameters.points,p=hub.geometry.parameters.points
   const axleEnd=V(0,-side*.178,0).applyMatrix4(axle.matrixWorld)
   near(wheel.getWorldPosition(V()).distanceTo(axleEnd),0)
   // The bore flares towards the inboard face. A tilted shaft cuts an
   // ellipse there, in addition to the displacement of its centreline.
   const axis=V(0,1,0).transformDirection(axle.matrixWorld)
   const alignment=abs(axis.dot(V(0,1,0).transformDirection(hub.matrixWorld)))
   const slope=Math.sqrt(max(0,1-alignment**2))/alignment
   const inscribed=cos(PI/hub.geometry.parameters.segments)
   const shaft=a[a.length/2].x
   for(const {x,y} of [p[0],p.at(-2)])assert(x*inscribed-shaft/alignment-abs(y)*slope>.002)
   if(t)continue
   // Bound the ball by its circumradius and the socket by its chord
   // inradius, valid at any relative angle during a revolution.
   const radius=max(...a.map(q=>hypot(q.x,abs(q.y)-.178)))
   near(radius,.018)
   const cup=p.slice(6,-1)
   for(let j=1;j<cup.length;j++){
    const u=cup[j-1],v=cup[j]
    assert(abs(u.cross(v))/u.distanceTo(v)*inscribed-radius>.0007)
   }
   const face=max(...p.map(q=>q.y)),size=mark.geometry.parameters
   near(abs(mark.position.x)-size.width/2,face)
   assert(hypot(size.height/2,abs(mark.position.z)+size.depth/2)<p[4].x*inscribed)
   // Both circular joins must share the same vertices after steering.
   const seam=(o,indices)=>{
    const {parameters,attributes}=o.geometry
    return values(parameters.segments,0).flatMap(i=>indices.map(j=>
     V().fromBufferAttribute(attributes.position,i*parameters.points.length+j).applyMatrix4(o.matrixWorld)))
   }
   const edge=seam(hub,[2,3])
   for(const q of seam(tire,[0,5]))assert(edge.some(b=>b.distanceTo(q)<1e-7))
  }
 })
}finally{restore()}
console.log('academy polish',{scenes,frames})
