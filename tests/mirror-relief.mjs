import assert from 'node:assert/strict'
import {BackSide,DoubleSide,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studioModels} from '../src/studio-models.js'
import {lessonSheet} from '../src/lesson-parts.js'

// A nonempty bounding box is not enough. Probe projected triangle centres
// with the inspection camera so the test honours the renderer's face culling.
function visible(sheet,item){
 sheet.camera.updateMatrixWorld()
 sheet.layer.updateMatrixWorld(true)
 const ray=new Raycaster(),p=new Vector3(),v=new Vector3()
 return item.body.children.filter(mesh=>{
  const {index,attributes:{position}}=mesh.geometry
  for(let j=0;j<index.count;j+=3){
   p.set(0,0,0)
   for(let i=0;i<3;i++)p.add(v.fromBufferAttribute(position,index.getX(j+i)))
   p.multiplyScalar(1/3).applyMatrix4(mesh.matrixWorld).project(sheet.camera)
   if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1)continue
   ray.setFromCamera(p,sheet.camera)
   if(ray.intersectObject(mesh,false).length)return true
  }
  return false
 }).length
}

let scenes=0,views=0
for(const [step,t] of [[0,0],[1,.3],[2,.7],[3,0],[3,.3],[3,.55],[3,1]]){
 const k=makeKit()
 try{
  studioModels.mirror(k,[2,3],step)
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  const live=k.root.getObjectsByProperty('name','wing-print')
  assert.equal(live.length,8)
  const before=live.map(o=>o.matrixWorld.clone())
  for(const [width,height,yaw] of [[375,260,0],[824,440,0],[824,440,Math.PI]]){
   const sheet=lessonSheet(k,{id:'mirror'}),finishes=new Set(),released=new Set()
   try{
    const index=sheet.list.findIndex(o=>o.name==='翅背印纹'),item=sheet.list[index]
    assert.equal(item.body.children.length,8)
    const check=(turn,zoom)=>{
     sheet.arrange([width,height],turn,0,zoom)
     const count=visible(sheet,item)
     assert(count>0,'翅背印纹不可见 '+JSON.stringify({step,t,width,turn,zoom,index:sheet.index,count}))
     if(step!==3&&zoom===1)assert.equal(count,8)
     views++
    }
    check(yaw,1)
    assert(item.readFromBack)
    assert(Math.cos(item.pivot.rotation.y)<-.999)
    assert(sheet.list.every(other=>other===item||!other.readFromBack))
    sheet.index=index
    check(yaw,1)
    check(yaw,2)
    check(yaw+Math.PI,1)
    check(yaw+Math.PI,2)
    for(const {material} of item.body.children){
     assert.equal(material.side,DoubleSide)
     assert(live.every(o=>o.material!==material))
     finishes.add(material)
    }
    for(const m of finishes)m.addEventListener('dispose',()=>released.add(m))
   }finally{sheet.dispose()}
   assert.equal(released.size,finishes.size)
  }
  k.root.updateMatrixWorld(true)
  live.forEach((o,i)=>{
   assert.equal(o.material.side,BackSide)
   assert(o.matrixWorld.equals(before[i]))
  })
  scenes++
 }finally{dispose(k.root)}
}
console.log({scenes,views})
