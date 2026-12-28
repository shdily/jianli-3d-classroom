import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,measure} from '../src/free/vernier.js'
import {dispose} from '../src/primitives.js'

const bounds=o=>new T.Box3().setFromObject(o,true)
const close=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const layouts=[...lab.presets.map(o=>o.values),[0,0,0,0,0],[1,8,5,2,3],[0,0,1,4,1],[1,8,0,1,2]]
const ray=new T.Raycaster()
let samples=0,casts=0,draws=0,tris=0
let displayGap=Infinity,rearGap=Infinity
for(const v of layouts){
 const {root,duration,update}=lab.create(v)
 const get=name=>root.getObjectByName(name),box=name=>bounds(get(name))
 const set=t=>{update(t*duration);root.updateMatrixWorld(true)}
 const q=measure(v)
 set(0)
 const beam=box('主尺梁'),left=box('固定测量面'),fixed=box('固定量爪')
 const datum=left.max.x,display=bounds(get('刻线对照').parent)
 close(datum,fixed.max.x)
 close(fixed.max.y,beam.min.y)
 let contact=datum
 for(const name of ['试块','垫片'])if(get(name)){
  const b=box(name)
  close(b.min.x,contact)
  assert(b.max.y<left.max.y&&b.min.y<left.min.y)
  contact=b.max.x
 }
 // Probe the actual triangular surfaces at three heights and three
 // depths. The shanks above the faces should never pinch the specimen.
 function probe(name,x,side,y,z,relief){
  ray.set(new T.Vector3(x-.09*side,y,z),new T.Vector3(side,0,0))
  const first=ray.intersectObject(get(name),true)[0]
  assert(first,name)
  close(first.point.x,x+side*relief)
  close(first.face.normal.x,-side)
  casts++
 }
 const skin=box('游标')
 assert(skin.min.z<beam.min.z)
 for(const t of Array.from({length:33},(_,j)=>j/32)){
  set(t)
  const mobile=box('活动量爪'),right=box('活动测量面')
  close(mobile.min.x,right.min.x)
  close(right.min.y,left.min.y);close(right.max.y,left.max.y)
  close(right.min.z,left.min.z);close(right.max.z,left.max.z)
  close(right.min.x-contact,(q.gap/20+4*(1-t*t*(3-2*t)))*.15)
  for(const z of [-.181,0,.181]){
   for(const y of [-1.62,-.92,-.38,-.238]){
    const relief=y>-.315?.052:0
    probe('活动量爪',right.min.x,1,y,z,relief)
    probe('固定量爪',left.max.x,-1,y,z,relief)
   }
  }
  const back=box('后滑板')
  for(const i of [0,1]){
   const upper=box('上滑块'+i),lower=box('下滑块'+i)
   close(upper.min.y,beam.max.y)
   close(lower.max.y,beam.min.y)
   close(lower.min.y,back.min.y)
   close(lower.min.x,upper.min.x)
   close(lower.max.x,upper.max.x)
   assert(lower.min.x>beam.min.x&&lower.max.x<beam.max.x)
   assert(lower.min.z>beam.min.z&&lower.max.z<beam.max.z)
  }
  // Axial rays from the rear verify that the two sliding shoes meet
  // their tracks, while the middle guide bears directly on the beam.
  for(const y of [.768,1.39,1.08]){
   const x=(back.min.x+back.max.x)/2
   ray.set(new T.Vector3(x,y,-.147),new T.Vector3(0,0,1))
   const hits=ray.intersectObject(root,true)
   close(hits[0].point.z,beam.min.z-(y===1.08?0:.004))
   ray.set(new T.Vector3(x,y,-.132),new T.Vector3(0,0,-1))
   const pad=ray.intersectObject(get('游标'),true)[0]
   close(pad.point.z,hits[0].point.z)
   casts+=2
  }
  displayGap=Math.min(displayGap,display.min.x-mobile.max.x)
  rearGap=Math.min(rearGap,3.635-back.max.x,back.min.x+3.635)
  const values=[]
  let meshes=0,triangles=0
  root.traverseVisible(o=>{
   if(!o.isMesh)return
   values.push(...o.matrixWorld.elements)
   meshes++
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  })
  assert(values.every(Number.isFinite))
  draws=Math.max(draws,meshes);tris=Math.max(tris,triangles)
  samples++
 }
 set(0)
 close(box('活动测量面').min.x-contact,(q.gap/20+4)*.15)
 assert(!get('终态指示').visible)
 dispose(root)
}
assert(displayGap>.177&&rearGap>.167)
console.log('vernier',{samples,casts,draws,tris,displayGap,rearGap})
