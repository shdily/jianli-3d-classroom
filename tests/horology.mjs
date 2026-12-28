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
  const t=sample/100,{phi,angles}=watchDrive(a,b,t*3600)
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
   const {angles,secondAngle}=watchDrive(a,b,step===0?(t-1)*60:t*3600)
   near(records.get('秒针')[0].rotation.z,secondAngle)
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
for(const [key,n] of [['夹板螺钉',5],['表耳螺钉',4],['夹板定位销',5],['宝石轴承',5],['链节销轴',28],['表链链节',28],['折叠表扣',1],['秒针',1]]){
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
assert(initial.y>6.4&&initial.y<6.8&&initial.x>3.7&&initial.x<4.1&&initial.z>3.4)
assert(objects.get('珐琅表盘')[0].visible)
// Measure real tip directions in front view, independently of watchDrive.
// Check every minute and both sides of the 12 o'clock wrap.
const hands=['秒针','分针','时针'].map(name=>objects.get(name)[0])
const tips=hands.map(o=>{
 const attr=o.children[0].geometry.attributes.position
 let tip=new T.Vector3()
 for(let i=0;i<attr.count;i++)if(attr.getY(i)>tip.y)tip.fromBufferAttribute(attr,i)
 assert(tip.y>1&&Math.abs(tip.x)<.018)
 return new T.Vector3(0,tip.y,0)
})
for(const t of [...Array.from({length:721},(_,i)=>i*60),.1,.5,1,15,30,45,59,59.99,3599.99,43199,43199.999]){
 controller.advanceAt(t-36600);k.root.updateMatrixWorld(true)
 for(const [i,o] of hands.entries()){
  const axis=o.getWorldPosition(new T.Vector3())
  const dir=o.localToWorld(tips[i].clone()).sub(axis).normalize()
  const q=twoPi*t/[60,3600,43200][i]
  near(dir.x,Math.sin(q));near(dir.y,Math.cos(q));near(axis.x,0);near(axis.y,0)
 }
}
for(const side of [-1,1]){
 const links=objects.get('表链链节').map(o=>o.getWorldPosition(new T.Vector3())).filter(p=>Math.sign(p.y)===side)
 assert.equal(links.length,14)
 for(let j=1;j<links.length;j++)near(links[j-1].distanceTo(links[j]),.395,.002)
 const last=links.at(-1)
 near(Math.abs(last.y),.702);near(last.z,-2.62)
}
for(const mode of ['cut','shell','flow','cut']){
 controller.setMode(mode)
 for(const s of [0,.24,.67,1,.4,0]){
  controller.split(s);controller.advanceAt(s*.5)
  frame(k.root,true);frames++
  const visible=new Set()
  k.root.traverseVisible(o=>{if(o.userData.part)visible.add(o.userData.part)})
  assert.equal(visible.has('珐琅表盘'),mode==='shell')
  assert.equal(visible.has('分针'),mode!=='flow')
  assert.equal(visible.has('表镜'),mode!=='flow')
  if(mode==='flow'){
   const bezel=new T.Box3().setFromObject(objects.get('刻度圈与表圈')[0],true)
   for(const name of motionNames)assert(new T.Box3().setFromObject(objects.get(name)[0],true).min.z>bezel.max.z)
  }
  assert.equal(visible.has('摆轮'),mode!=='flow')
  assert(motionNames.every(name=>visible.has(name)))
 }
}
const finalSize=new T.Box3().setFromObject(k.root).getSize(new T.Vector3())
near(initial.distanceTo(finalSize),0,1e-6)
dispose(k.root)
console.log('watch passed',{combinations,models,frames,parts:count,answers})

