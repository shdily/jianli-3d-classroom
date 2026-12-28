import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/float.js'
import {benches} from '../src/free-catalog.js'
import {investigations} from '../src/free/float-lessons.js'
import {extra} from '../src/free/middle-lab-inquiries.js'
import {dispose} from '../src/primitives.js'

const near=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<=tol,x+' ≠ '+y)
const camera=new T.PerspectiveCamera(30,1.6,.1,60)
camera.position.set(5,4,11)
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
const ray=new T.Raycaster()
const coords=new T.Vector3()
function checkControls(root){
 root.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(root)
 for(const p of [bounds.min,bounds.max])assert(Math.abs(p.x)<4&&Math.abs(p.y)<2.45&&Math.abs(p.z)<2.1)
 root.traverse(o=>{
  assert(o.matrixWorld.elements.every(Number.isFinite))
  if(!o.isMesh)return
  const attr=o.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
   coords.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld).project(camera)
   assert(Math.abs(coords.x)<1&&Math.abs(coords.y)<1,'镜头裁切了器材')
  }
 })
 for(const [i,slot] of lab.slots.entries()){
  const label=root.getObjectByName(slot.name)
  const point=label.localToWorld(new T.Vector3(0,0,.068)).project(camera)
  ray.setFromCamera(point,camera)
  let pick
  for(const {object} of ray.intersectObjects(root.children,true)){
   for(let node=object;node;node=node.parent){
    if(node.userData.slot!==undefined){pick=node.userData.slot;break}
   }
   if(pick!==undefined)break
  }
  assert.equal(pick,i,slot.name)
 }
}

// At the default load the waterline runs almost exactly through the centres
// of the upper four ballast lights. Check their sightlines in both views.
function checkDials(root){
 root.updateMatrixWorld(true)
 const [yaw,pitch]=benches.float.pose
 const eye=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
 const dials=root.getObjectByName('配重指示窗')
 const surface=root.getObjectByName('液面')
 const obstacles=[]
 root.traverseVisible(o=>{
  // Include bright edge strips but allow the translucent water and glass.
  if(o.isMesh&&(!o.material.transparent||o.parent===surface&&o.geometry.type==='BoxGeometry'))obstacles.push(o)
 })
 const lights=dials.children.filter(o=>o.geometry.type==='CylinderGeometry')
 assert(lights.length>=8)
 for(const lamp of lights){
  const target=lamp.getWorldPosition(new T.Vector3())
  for(const from of [eye,target.clone().add(new T.Vector3(0,0,10))]){
   ray.set(from,target.clone().sub(from).normalize())
   const hit=ray.intersectObjects(obstacles,false)[0].object
   assert(hit.parent===dials&&hit.geometry.type==='CylinderGeometry','配重指示点被遮挡')
  }
 }
 // The white line remains readable on both graduated edges of every block.
 const hull=new T.Box3().setFromObject(root.getObjectByName('块体'))
 const y=surface.getWorldPosition(new T.Vector3()).y
 const inset=.2*root.scale.x
 for(const x of [hull.min.x+inset,hull.max.x-inset]){
  ray.set(new T.Vector3(x,y,10),new T.Vector3(0,0,-1))
  assert.equal(ray.intersectObjects(obstacles,false)[0].object.parent.name,'吃水线')
 }
}

let combinations=0,models=0
function verify(values){
 const [l,b,v,n]=values
 const solution=lab.solve(values)
 assert(!/NaN|undefined|Infinity/.test(JSON.stringify(solution)))
 assert(solution.headline&&solution.detail)
 // Recompute in SI units, with the liquid volume determined by force balance.
 const volume=[500,750,1000][v]*1e-6
 const rho=[0,1000,900,1200][l]
 const mass=b?[0,500,800,1100][b]*volume+n*.05:0
 const gravity=mass*10,maximum=rho*volume*10
 const buoyancy=Math.min(maximum,gravity)
 const displacement=rho?buoyancy/(rho*10):0
 const result=solution.readings.map(([,x])=>parseFloat(x))
 const expected=[gravity,buoyancy,displacement*1e6,displacement/volume*100]
 assert.equal(result.length,4)
 expected.forEach((x,i)=>near(result[i],x,.005001))
 combinations++
 const floating=gravity<maximum-1e-8,sinking=gravity>maximum+1e-8
 if(!b)assert.match(solution.headline,/等待/)
 else if(!l)assert.match(solution.headline,/空槽/)
 else if(sinking){
  assert.match(solution.headline,/下沉/)
  near(+solution.detail.match(/提供 ([\d.]+) N/)[1],gravity-buoyancy)
 }else if(floating){
  assert.match(solution.headline,/漂/)
  near(+solution.detail.match(/吃水深度为 ([\d.]+) cm/)[1],5*displacement/volume,.005001)
 }else assert.match(solution.headline,/悬浮/)
 const preset=lab.presets.some(p=>p.values.every((x,i)=>x===values[i]))
 if((!l||!b)&&!preset&&!(!l&&b===1&&v===0&&n===1))return

 const {root,update,duration}=lab.create(values)
 assert(Number.isFinite(duration)&&duration>=0)
 assert.equal(duration>0,!!l&&!!b&&(floating||sinking))
 const body=root.getObjectByName('密封浮块')
 const surface=root.getObjectByName('液面')
 const line=root.getObjectByName('吃水线')
 const lift=root.getObjectByName('浮力柱')
 const weight=root.getObjectByName('重力柱')
 const hull=root.getObjectByName('块体')
 const pointer=root.getObjectByName('液位标')
 root.updateMatrixWorld(true)
 const guide=new T.Box3().setFromObject(root.getObjectByName('液位标导轨'))
 const pane=new T.Box3().setFromObject(root.getObjectByName('前槽壁'))
 near(guide.min.z,pane.max.z)
 if(preset){
  // Probe both contact faces at the lower fitting, post and upper fitting.
  const frame=root.getObjectByName('槽架')
  const cornerHit=(p,d)=>{
   ray.set(root.localToWorld(p),d)
   const hit=ray.intersectObject(frame,true).find(h=>!h.object.material.transparent)
   assert(hit,'槽角缺少支承')
   return root.worldToLocal(hit.point)
  }
  for(const s of [-1,1])for(const t of [-1,1])for(const y of [-1.23,0,1.78]){
   const end=cornerHit(new T.Vector3(-.55+s*3.119,y,t*1.4),new T.Vector3(0,0,t))
   const side=cornerHit(new T.Vector3(-.55+s*2.99,y,t*1.619),new T.Vector3(s,0,0))
   near(t*end.z,1.647,1e-6)
   near(s*(side.x+.55),3.147,1e-6)
  }
 }
 assert.equal(pointer.visible,!!l)
 // Measure the actual support under the centre, including the tank offset.
 ray.set(body.localToWorld(new T.Vector3(0,1.1,0)),new T.Vector3(0,-1,0))
 const grate=root.worldToLocal(ray.intersectObject(root.getObjectByName('槽架'),true)[0].point).y
 near(grate,-1.29)
 if(hull){
  const bounds=new T.Box3().setFromObject(hull)
  const size=bounds.getSize(new T.Vector3())
  near(root.worldToLocal(bounds.min).y,body.position.y)
  near(size.x*size.y*size.z/(.2*root.scale.x)**3,volume*1e6,.001)
 }
 if(preset)checkControls(root)
 const pose=t=>{
  update(t)
  const y=body.position.y,h=surface.position.y
  assert(y>=grate-1e-7&&y+1<1.91,'越过格栅或槽口')
  assert(h<1.91,'液体溢出')
  near(h,pointer.position.y)
  if(pointer.visible){
   const slide=new T.Box3().setFromObject(pointer)
   near(slide.min.z,guide.max.z)
   assert(slide.min.x<guide.min.x&&slide.max.x>guide.max.x)
   assert(slide.min.y>=guide.min.y&&slide.max.y<=guide.max.y,'液位标脱轨')
  }
  const fraction=l&&b?Math.min(1,Math.max(0,h-y)):0
  // Liquid volume is conserved even during the damped transient.
  near((h-.81)/.2*31*16,fraction*volume*1e6)
  near(lift.scale.y/.162,maximum*fraction)
  near(weight.scale.y/.162,gravity)
  near(y+line.position.y,line.visible?h:y+fraction)
  return [y,h,lift.scale.y,weight.scale.y]
 }
 const start=pose(0)
 if(l&&b)near(start[2]/.162,maximum)
 const mid=pose(duration*.25)
 if(duration)assert((mid[0]-start[0])*(floating?1:-1)>0)
 for(let i=0;i<60;i++)pose(duration*i/60)
 const end=pose(duration)
 near(end[2]/.162,buoyancy)
 if(l&&b&&floating)checkDials(root)
 if(b&&(!l||sinking))near(end[0],grate)
 if(l&&b){
  if(floating)near(end[1]-end[0],displacement/volume)
  else if(!sinking)assert.deepEqual(start,end)
 }
 assert.deepEqual(pose(1e6),end)
 assert.deepEqual(pose(duration*.25),mid)
 assert.deepEqual(pose(0),start)
 dispose(root)
 models++
}
function enumerate(values){
 if(values.length===lab.slots.length)return verify(values)
 for(const part of lab.slots[values.length].options.keys())enumerate([...values,part])
}
enumerate([])
assert.equal(combinations,432)
assert.equal(models,245)

// Numeric checkpoints used by the eight guided comparisons. Each pair
// differs in exactly one control, and both outcomes are independently checked.
const checkpoints={
 'weight-step':[[6,6,600,60],[6.5,6.5,650,65]],
 brine:[[6,6,600,60],[6,6,500,50]],
 neutral:[[9.5,9.5,950,95],[10,10,1000,100]],
 grid:[[5.5,5,500,100],[7.5,5,500,100]],
 volume:[[5.5,5,500,100],[9.5,9.5,950,95]],
 oil:[[11,9,1000,100],[11,10,1000,100]],
 level:[[2.5,2.5,250,50],[5,5,500,50]],
 launch:[[10,9,1000,100],[10,10,833.33,83.33]]
}
assert.equal(investigations.length,8)
assert.equal(new Set(investigations.map(x=>x.id)).size,8)
for(const lesson of investigations){
 const {a,b,id}=lesson
 assert.match(id,/^m-float-/)
 assert.equal(a.filter((x,i)=>x!==b[i]).length,1)
 const results=[a,b].map(x=>lab.solve(x).readings.map(([,value])=>parseFloat(value)))
 assert.deepEqual(results,checkpoints[id.slice(8)],id)
}
const extended={
 freeboard:[[9.5,9.5,791.67,79.17],[10,10,833.33,83.33]],
 'bottom-pressure':[[5.25,5.25,583.33,77.78],[5.25,5.25,437.5,58.33]],
 'surface-drop':[[5,5,500,50],[7.5,7.5,750,75]],
 overshoot:[[7,7,700,70],[10,10,1000,100]]
}
const all=[...investigations,...extra.float]
assert.equal(new Set(all.map(x=>x.id)).size,all.length)
for(const [key,readings] of Object.entries(extended)){
 const lesson=extra.float.find(x=>x.id==='m-float-'+key)
 const {a,b,source}=lesson
 assert.match(source[1],/^https:\/\/openstax.org\//)
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
 for(const [index,values] of [a,b].entries()){
  const result=lab.solve(values).readings.map(([,s])=>parseFloat(s))
  assert.deepEqual(result,readings[index])
  const {root,update,duration}=lab.create(values)
  const pointer=root.getObjectByName('液位标'),block=root.getObjectByName('密封浮块')
  const start=pointer.position.y
  update(duration)
  const draft=(pointer.position.y-block.position.y)/.2
  if(key==='freeboard')assert.equal(5-draft>=1,index===0)
  if(key==='bottom-pressure')near(draft*.01*10*[900,1200][index],350)
  if(key==='surface-drop')near((start-pointer.position.y)/.2,[500,250][index]/496)
  if(key==='overshoot'){
   const y=block.position.y,force=root.getObjectByName('浮力柱')
   let below=false
   for(let i=0;i<=120;i++){
    update(i*duration/120)
    if(force.scale.y/.162<result[0]-.1){
     below=true
     assert.ok(block.position.y>y)
    }
   }
   assert.equal(below,index===0)
   near(block.position.y,y)
  }
  dispose(root)
 }
}
console.log('浮沉与载重通过 · '+combinations+' 种搭配 · '+models+' 组几何与运动 · '+all.length+' 项对照探究')
