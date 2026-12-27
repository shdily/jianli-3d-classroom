import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {assemblies,inclination,verticalBalance,yawMoment} from '../src/aerial.js'
import {aerialMissions} from '../src/aerial-missions.js'
import {aerialModels,parts,buildDrone} from '../src/aerial-models.js'
import {guides} from '../src/guides/aerial.js'
import {evidence} from '../src/evidence/aerial.js'
import {makeKit,dispose} from '../src/primitives.js'

const targets={drone:[6,100],hover:[4,10],attitude:[20,-15],yaw:[5,3]}
const scenarios={drone:[[5,0],[7,50]],hover:[[1,12],[4,1]],attitude:[[-30,30],[0,0],[30,-30]],yaw:[[1,8],[8,1]]}
const expected={drone:0,hover:1,attitude:2,yaw:0}
const near=(x,y,epsilon=1e-7)=>assert.ok(Math.abs(x-y)<epsilon,[x,y].join(' vs '))
const d=Math.PI/180
const range=p=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>p.min+i*p.step)
const ids=Object.keys(targets)
for(const table of [guides,aerialModels,evidence,aerialMissions])assert.deepEqual(Object.keys(table).sort(),ids.slice().sort())
assert.equal(aerialModels.drone,buildDrone)
assert.deepEqual(Object.keys(parts),assemblies)
let tests=0,scenes=0
for(const id of ids){
 const lesson=catalog.find(c=>c.id===id),mission=aerialMissions[id],guide=guides[id],refs=evidence[id]
 const defaults=lesson.params.map(p=>p.value)
 assert.ok(sources[lesson.ref][1].startsWith('https://'))
 assert.equal(lesson.quiz[2],expected[id])
 assert.equal(mission.test(defaults),false)
 const [a,b,why]=guide.compare
 assert.equal(a.filter((q,i)=>q!==b[i]).length,1)
 for(const list of [a,b,defaults])list.forEach((q,i)=>assert.ok(range(lesson.params[i]).includes(q)))
 assert.ok(why.length>=25&&guide.why.length>=60&&guide.why.length<=140)
 assert.ok(guide.terms.length>=3)
 for(const [term,description,index] of guide.terms)assert.ok(term&&description.length>=15&&[0,1,2,3].includes(index))
 assert.equal(typeof guide.check[1],'boolean')
 assert.ok(refs.scope.length>=60&&refs.assembly.length>=3&&refs.sources.length>=3)
 for(const [title,url,note] of refs.sources)assert.ok(title&&new URL(url).protocol==='https:'&&note.length>10)
 const wins=[]
 for(const x of range(lesson.params[0]))for(const y of range(lesson.params[1])){
  tests++
  const values=[x,y],data=lesson.build(values)
  if(mission.test(values))wins.push(values)
  assert.equal(data.steps.length,4)
  assert.ok(data.question.length>15&&!/undefined|NaN|Infinity/.test(JSON.stringify(data)))
  for(const {body,title,formula} of data.steps)assert.ok(title&&body.length>15&&formula)
  const result=data.steps[3].formula
  if(id==='drone'){
   assert.ok(result.includes(assemblies[x-1])&&result.includes(y+'%'))
  }else if(id==='hover'){
   const total=4*y-10*x
   assert.deepEqual(verticalBalance(x,y),{weight:x*10,lift:y*4,net:total})
   assert.ok(result.includes(total+' N'))
   assert.equal(result.includes('保持悬停'),total===0)
  }else if(id==='attitude'){
   const R=new T.Matrix4().makeRotationX(-x*d).multiply(new T.Matrix4().makeRotationZ(y*d))
   const up=new T.Vector3(0,1,0),n=up.clone().applyMatrix4(R),nose=new T.Vector3(0,0,1).applyMatrix4(R)
   const {vertical,angle}=inclination(x,y)
   near(vertical,n.y)
   near(angle,up.angleTo(n)/d)
   near(Math.asin(nose.y)/d,x)
   assert.ok(result.endsWith((+angle.toFixed(2))+'°'))
  }else{
   assert.equal(yawMoment(x,y),x-y)
   assert.ok(result.endsWith(x===y?'α = 0':x>y?'α > 0':'α < 0'))
  }
 }
 assert.deepEqual(wins,[targets[id]])
 for(const values of [defaults,targets[id],...scenarios[id]])for(let step=0;step<4;step++){
  const k=makeKit(),[x,y]=values
  aerialModels[id](k,values,step)
  scenes++
  assert.ok(k.labels.length>=2&&k.labels.length<=4)
  assert.equal(k.ticks.length,1)
  assert.ok(k.pose.every(Number.isFinite))
  assert.ok(k.controls.size>=2)
  for(const {index,value,project} of k.controls.values()){
   if(project)continue
   assert.ok(range(lesson.params[index]).includes(value))
  }
  for(const t of [0,.89,1,.13]){
   k.ticks[0](t);k.root.updateMatrixWorld(true)
   k.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  }
  const find=name=>k.root.getObjectByName(name)
  const all=name=>k.root.getObjectsByProperty('name',name)
  assert.equal(all('桨轴').length,4)
  if(id==='drone'){
   assert.ok(k.labels[0].text.includes(assemblies[x-1]))
   if(x===5&&y===0)assert.equal(find('整流上盖').visible,false)
   if(step===1&&x!==5)assert.equal(find('下洗气流').visible,true)
  }
  if(id==='hover'){
   const weight=find('重力'),thrust=find('向上总力')
   assert.equal(weight.userData.force,-10*x)
   assert.equal(thrust.userData.force,4*y)
   const end=o=>o.children.find(c=>c.userData.end).userData.end
   assert.deepEqual(k.controls.get(weight).project(...end(weight)),{0:x})
   assert.deepEqual(k.controls.get(thrust).project(...end(thrust)),{1:y})
   near(Math.abs(end(weight)[1]/end(thrust)[1]),10*x/(4*y))
   if(step===1)assert.equal(all('单套旋翼的力').reduce((a,g)=>a+g.userData.force,0),4*y)
   if(step>=2)assert.equal(find('合力').userData.force,4*y-10*x)
  }
  if(id==='attitude'){
   const axis=name=>{const g=find(name);return g.localToWorld(new T.Vector3(...g.userData.end)).normalize()}
   near(axis('机身法线').y,inclination(x,y).vertical)
   near(axis('机头 +Z').y,Math.sin(x*d))
   near(axis('横轴 +X').y,Math.sin(y*d)*Math.cos(x*d))
   near(axis('机头 +Z').dot(axis('横轴 +X')),0)
   if(step===3)assert.equal(!!find('总倾角'),x!==0||y!==0)
  }
  if(id==='yaw'){
   const sum=name=>all(name).reduce((a,o)=>a+o.userData.moment,0)
   assert.equal(sum('A 组方向'),x)
   assert.equal(sum('B 组方向'),-y)
   if(step>=2)assert.equal(find('合力矩').userData.moment,x-y)
  }
  dispose(k.root)
 }
}
const k=makeKit(),art=buildDrone(k,[1,0],0,true)
assert.equal(k.labels.length,0)
assert.equal(k.controls.size,0)
let count=0,threaded=0,blades=0,washers=0
const names=new Set(),groups=new Set()
k.root.traverse(o=>{
 const {part,concept,outward,assemblyNote,fastener,bladeCount}=o.userData
 if(concept){assert.ok(parts[concept]);groups.add(concept)}
 if(part){
  const expectedKind=fastener?(part.endsWith('螺母')?'nut':'bolt'):part.endsWith('垫圈')?'washer':'piece'
  assert.equal(o.userData.kind,expectedKind,part)
  names.add(part);count+=o.count||1
  near(Math.hypot(...outward),1)
  assert.ok(assemblyNote.length>10)
  if(/垫圈/.test(part))washers+=o.count
  if(fastener){
   assert.ok(o.isInstancedMesh)
   threaded+=o.count
   const companion=o.parent.children.find(m=>m.userData.part===part.replace('六角头螺钉','头下平垫圈'))
   assert.equal(companion.count,o.count)
   const a=new T.Matrix4(),b=a.clone()
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,a);companion.getMatrixAt(j,b)
    near(a.elements[12],b.elements[12])
    near(a.elements[13],b.elements[13])
   }
  }
 }
 if(bladeCount){
  const pieces=o.children.filter(q=>q.isInstancedMesh)
  assert.equal(pieces.length,3)
  for(const q of pieces)assert.equal(q.count,3)
  blades+=bladeCount
 }
 if(o.isMesh)for(const attr of ['position','normal'])assert.ok(o.geometry.attributes[attr].array.every(Number.isFinite))
})
assert.equal(groups.size,7)
assert.equal(blades,12)
assert.equal(threaded,20)
assert.equal(washers,threaded)
assert.ok(count>=110)
const all=name=>k.root.getObjectsByProperty('name',name)
const cover=k.root.getObjectByName('整流上盖')
const ray=new T.Raycaster(new T.Vector3(0,4,0),new T.Vector3(0,-1,0))
for(const mode of ['shell','cut','flow']){
 art.setMode(mode);art.split(0)
 k.root.updateMatrixWorld(true)
 assert.equal(cover.visible,mode!=='cut')
 assert.equal(ray.intersectObject(cover,true).length===0,mode==='cut')
 assert.ok(all('下洗气流').every(q=>q.visible===(mode==='flow')))
 art.advanceAt(.2)
 const shafts=all('桨轴'),angles=shafts.map(q=>q.rotation.y)
 art.advanceAt(1)
 shafts.forEach((q,i)=>{
  const {x,z}=q.parent.position
  assert.equal(Math.sign(q.rotation.y-angles[i]),-Math.sign(x*z))
  assert.equal(Math.sign(q.rotation.y-angles[i]),-q.userData.sense)
 })
 art.advanceAt(.2)
 assert.deepEqual(shafts.map(q=>q.rotation.y),angles)
 art.split(1)
 assert.ok(cover.visible&&cover.position.y>.6)
 assert.ok(all('旋翼').every(o=>o.position.y>1))
 art.split(0)
 assert.equal(cover.position.y,0)
}
dispose(k.root)
console.log('aerial passed',{tests,scenes,groups:groups.size,count,threaded,washers,types:names.size,blades})
