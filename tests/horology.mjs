import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {watchRatio} from '../src/horology.js'
import {parts,buildWatch,horologyModels,watchDrive} from '../src/horology-models.js'
import {horologyMissions} from '../src/horology-missions.js'
import {guides} from '../src/guides/horology.js'
import {evidence} from '../src/evidence/horology.js'
import {makeKit,dispose} from '../src/primitives.js'
const course=catalog.find(c=>c.id==='watch')
const defaults=course.params.map(p=>p.value)
const answers=[],twoPi=2*Math.PI
const valid=(n,i)=>{
 const p=course.params[i]
 return Number.isInteger((n-p.min)/p.step)&&n>=p.min&&n<=p.max
}
const near=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const finite=arr=>arr.every(Number.isFinite)
const motionNames=['分轮与管轴','跨轮','跨轮齿轴','时轮与套管']
function index(root){
 const nodes=new Map(),groups=new Set()
 root.traverse(o=>{
  const {concept,part,outward,assemblyNote}=o.userData
  if(concept){
   assert(parts[concept])
   groups.add(concept)
  }
  if(part){
   assert(outward.length===3&&finite(outward)&&Math.hypot(...outward)>0)
   assert(assemblyNote.length>7)
   if(!nodes.has(part))nodes.set(part,[])
   nodes.get(part).push(o)
  }
 })
 assert.equal(groups.size,Object.keys(parts).length)
 return nodes
}
function frame(root,preview=false){
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{
  assert(finite(o.matrixWorld.elements))
  if(o.isMesh)assert(finite(o.material.color.toArray()))
  if(o.userData.part==='游丝')assert(finite(o.geometry.attributes.position.array))
  if(preview)assert(o.position.toArray().every(v=>Math.abs(v)<6))
 })
}
assert.equal(course.grade,13)
assert.equal(horologyModels.watch,buildWatch)
assert(!horologyMissions.watch.test(defaults))
assert(evidence.watch.sources.some(([,url])=>url===sources[course.ref][1]))
assert(evidence.watch.assembly.length>=5)
for(const [title,url,scope] of evidence.watch.sources){
 assert(title&&scope&&new URL(url).protocol==='https:')
}
const [first,last]=guides.watch.compare
assert(first.every(valid)&&last.every(valid))
assert.equal(first.filter((n,i)=>n!==last[i]).length,1)
assert.equal(watchRatio(...first).hourAngle,30)
assert.equal(watchRatio(...last).hourAngle,40)
let combinations=0,models=0,frames=0
for(let a=10;a<=16;a+=2)for(let b=36;b<=60;b+=4){
 combinations++
 const v=[a,b],data=course.build(v),{standard,hourAngle,reduction}=watchRatio(a,b)
 if(horologyMissions.watch.test(v))answers.push(v)
 assert.equal(data.steps.length,4)
 assert(!/undefined|NaN|Infinity/.test(JSON.stringify(data)))
 assert.equal(standard,b/a===4)
 near(hourAngle*reduction,360)
 const base=watchDrive(a,b)
 near(base.radii[0]+base.radii[1],base.distance)
 near(base.radii[2]+base.radii[3],base.distance)
 near(base.radii[1]/base.radii[0],b/a)
 near(base.radii[3]/base.radii[2],3)
 for(let sample=0;sample<=100;sample++){
  const t=sample/100,{phi,angles}=watchDrive(a,b,t*56)
  const [q1,q2,q3,q4]=angles
  const [d1,d2,d3,d4]=angles.map((x,i)=>x-base.angles[i])
  near(d1,-twoPi*t)
  near(d1*a,-d2*b)
  near(d2,d3)
  near(d3*12,-d4*36)
  near(-d4*360/twoPi,hourAngle*t)
  // At the line of centres, a tooth centre on one member faces a gap on the other.
  near(Math.cos(a*(phi-q1)+b*(phi+Math.PI-q2)),-1)
  near(Math.cos(36*(phi-q4)+12*(phi+Math.PI-q3)),-1)
 }
 for(let step=0;step<4;step++){
  const k=makeKit()
  buildWatch(k,v,step)
  models++
  const records=index(k.root)
  assert(k.labels.length>=2&&k.labels.length<=3)
  const wheelObjects=motionNames.map(label=>records.get(label)[0])
  const values=[a,b,12,36]
  wheelObjects.forEach((item,i)=>{
   const gear=item.children.find(o=>o.userData.teeth)
   assert.equal(gear.userData.teeth,values[i])
   near(gear.userData.pitchRadius,base.radii[i])
   assert(finite(gear.geometry.attributes.position.array))
  })
  assert.equal(k.controls.get(wheelObjects[0]).index,0)
  assert.equal(k.controls.get(wheelObjects[1]).index,1)
  for(const [,binding] of k.controls){
   assert(valid(binding.value,binding.index))
   assert.notEqual(binding.value,v[binding.index])
  }
  for(const t of [0,.125,.421,.74,1]){
   k.ticks.forEach(tick=>tick(t));frame(k.root);frames++
   const {angles}=watchDrive(a,b,56*t)
   wheelObjects.forEach((o,i)=>near(o.rotation.z,angles[i]))
   near(records.get('分针')[0].rotation.z,angles[0])
   near(records.get('时针')[0].rotation.z,angles[3])
  }
  dispose(k.root)
 }
}
assert.deepEqual(answers,[[14,56]])
const k=makeKit(),controller=buildWatch(k,defaults,0,true)
assert.equal(k.labels.length,0)
const objects=index(k.root)
let count=0
for(const [,nodes] of objects)count+=nodes.length
for(const [key,n] of [['夹板螺钉',5],['表耳螺钉',4],['夹板定位销',5],['宝石轴承',5],['链节销轴',8]]){
 assert.equal(objects.get(key).length,n)
}
for(const key of ['夹板螺钉','表耳螺钉'])for(const screw of objects.get(key)){
 assert(screw.children.some(o=>o.geometry.type==='TubeGeometry'))
 assert(screw.children.some(o=>o.geometry.type==='ExtrudeGeometry'))
}
k.root.traverse(o=>{
 if(o.geometry)for(const attr of Object.values(o.geometry.attributes))assert(finite(attr.array))
 if(o.isInstancedMesh)assert(finite(o.instanceMatrix.array))
})
const initial=new T.Box3().setFromObject(k.root).getSize(new T.Vector3())
assert(initial.x>6.4&&initial.x<6.8&&initial.y>3.4&&initial.y<3.7)
for(const mode of ['cut','shell','flow','cut']){
 controller.setMode(mode)
 for(const s of [0,.24,.67,1,.4,0]){
  controller.split(s);controller.advanceAt(s*.5)
  frame(k.root,true);frames++
  const visible=new Set()
  k.root.traverseVisible(o=>{if(o.userData.part)visible.add(o.userData.part)})
  assert.equal(visible.has('珐琅表盘'),mode==='shell')
  assert.equal(visible.has('分针'),mode!=='flow')
  assert.equal(visible.has('摆轮'),mode!=='flow')
  assert(motionNames.every(name=>visible.has(name)))
 }
}
const finalSize=new T.Box3().setFromObject(k.root).getSize(new T.Vector3())
near(initial.distanceTo(finalSize),0,1e-6)
dispose(k.root)
console.log('watch passed',{combinations,models,frames,parts:count,answers})

