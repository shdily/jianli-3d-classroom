import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/float.js'
import {investigations} from '../src/free/float-lessons.js'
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
 root.updateMatrixWorld(true)
 if(hull){
  const size=new T.Box3().setFromObject(hull).getSize(new T.Vector3())
  near(size.x*size.y*size.z/(.2*root.scale.x)**3,volume*1e6,.001)
 }
 if(preset)checkControls(root)
 const pose=t=>{
  update(t)
  const y=body.position.y,h=surface.position.y
  assert(y>=-1.29&&y+1<1.91,'越过格栅或槽口')
  assert(h<1.91,'液体溢出')
  near(h,root.getObjectByName('液位标').position.y)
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
 if(l&&b){
  if(sinking)near(end[0],-1.29)
  else if(floating)near(end[1]-end[0],displacement/volume)
  else assert.deepEqual(start,end)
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
console.log('浮沉与载重通过 · '+combinations+' 种搭配 · '+models+' 组几何与运动 · '+investigations.length+' 项对照探究')
