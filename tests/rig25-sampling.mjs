import assert from 'node:assert/strict'
import * as T from 'three'
import {lab as adc,sampling} from '../src/free/sampling.js'
import {lab as coupled,modes} from '../src/free/college.js'
import {dispose} from '../src/primitives.js'

const bounds=o=>new T.Box3().setFromObject(o,true)
const near=(x,y)=>assert(Math.abs(x-y)<5e-7,x+' ≠ '+y)
const ray=new T.Raycaster(),back=new T.Vector3(0,0,-1)
ray.layers.enable(1)
let frames=0,contacts=0,gap=Infinity,depth=Infinity,needle=Infinity
// Check actual instance matrices against their selectable originals,
// including the moving shoes, after each seek and repeated first draw.
function frame(model,t){
 model.update(t)
 model.flush()
 const {root}=model,parts=[],batches=[]
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{
  if(o.userData.batchSource)parts.push(o)
  if(o.isInstancedMesh&&o.userData.helper)batches.push(o)
 })
 assert(parts.length>20&&batches.length)
 const pose=new T.Matrix4()
 let count=0
 for(const mesh of batches){
  const originals=parts.filter(o=>o.geometry===mesh.geometry&&o.material===mesh.material)
  assert.equal(mesh.count,originals.length)
  for(const [i,o] of originals.entries()){
   mesh.getMatrixAt(i,pose)
   pose.premultiply(mesh.matrixWorld)
   pose.elements.forEach((x,j)=>near(x,o.matrixWorld.elements[j]))
   assert(o.layers.isEnabled(1)&&!o.layers.isEnabled(0)&&mesh.layers.isEnabled(0))
   count++
  }
 }
 assert.equal(count,parts.length)
 frames++
}
for(const values of [[0,0,0,0,0,0],[1,5,4,0,5,0],[3,5,4,0,5,5],...adc.presets.map(p=>p.values)]){
 const model=adc.create(values),{root}=model,q=sampling(values)
 frame(model,0)
 for(const [i,slot] of adc.slots.entries()){
  const knob=root.getObjectByName(slot.name+'旋钮')
  const tick=knob.children.filter(o=>o.geometry.parameters.radiusTop===.017)[values[i]]
  const p=tick.getWorldPosition(new T.Vector3())
  ray.set(p.setZ(3),back)
  assert.equal(ray.intersectObject(root,true)[0].object,tick)
  contacts++
 }
 const ring=root.getObjectByName('输出光圈'),guide=root.getObjectByName('采样时刻')
 if(q)for(const t of [...q.points.map(p=>p.n*.4),.4*q.fs,.4,0]){
  frame(model,t)
  const p=q.points[Math.round(t/.4)%q.fs],point=ring.getWorldPosition(new T.Vector3())
  ray.set(point.clone().setZ(3),back)
  assert.equal(ray.intersectObject(root,true)[0].object.name,'波形','采样线盖住了红点')
  const outline=bounds(ring),pose=new T.Matrix4()
  guide.geometry.computeBoundingBox()
  assert(guide.count>0)
  for(let i=0;i<guide.count;i++){
   guide.getMatrixAt(i,pose)
   const bar=guide.geometry.boundingBox.clone().applyMatrix4(pose.premultiply(guide.matrixWorld))
   near(bar.getCenter(new T.Vector3()).x,point.x)
   gap=Math.min(gap,Math.max(bar.min.y-outline.max.y,outline.min.y-bar.max.y))
  }
  let code=0
  for(let i=0;i<8;i++){
   const light=root.getObjectByName('量化码位'+i)
   assert(light.layers.isEnabled(0))
   if(light.material.isMeshBasicMaterial)code+=1<<i
  }
  near(code,q.bits?(p.out+1)/q.step-.5:0)
 }
 dispose(root)
}
for(const values of [[0,0,0,0,0,0],[3,0,2,3,0,4],[3,3,3,3,3,6],...coupled.presets.map(p=>p.values)]){
 const model=coupled.create(values),{root}=model,get=n=>root.getObjectByName(n)
 const screen=get('位移记录屏'),dots=screen.children.filter(o=>o.geometry?.type==='SphereGeometry')
 const plots=screen.children.filter(o=>o.geometry?.type==='PlaneGeometry')
 const rulers=root.getObjectsByProperty('name','位移尺')
 const {at}=modes(values)
 for(const t of [0,.37,4.28,10,23.321,1300.2,.37,0]){
  frame(model,t)
  near(bounds(get('振子台底座')).max.y,bounds(get('导轨台面')).min.y)
  const panel=bounds(get('位移屏网格')),xy=at(t)
  for(const [i,car] of [get('左车'),get('右车')].entries()){
   const dot=bounds(dots[i])
   near(dot.min.z,bounds(plots[i]).max.z)
   depth=Math.min(depth,dot.min.z-panel.max.z)
   near(dots[i].position.y,(i?-.4:.4)+xy[i]/.3)
   const arm=car.getObjectByName('指针支臂'),stem=bounds(car.getObjectByName('指针连杆'))
   const pointer=bounds(car.getObjectByName('位移指针')),tip=pointer.getCenter(new T.Vector3())
   const scale=bounds(rulers[i].parent)
   near(tip.x,(i?1:-1)*1.32+8*xy[i])
   near(bounds(arm).min.y,stem.max.y)
   near(stem.min.y,pointer.max.y)
   needle=Math.min(needle,pointer.min.y-scale.max.y)
   for(const part of [arm,car.getObjectByName('配重指示窗')]){
    const face=bounds(part)
    ray.set(face.getCenter(new T.Vector3()).setZ(face.min.z+.001),back)
    const hit=ray.intersectObject(car,true).find(h=>h.object!==part)
    near(hit.point.z,face.min.z)
    contacts++
   }
  }
 }
 dispose(root)
}
assert(gap>.00999&&depth>.01199&&needle>.01699)
console.log({frames,contacts,gap,depth,needle})
