import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {abyssPressure,mpa} from '../src/abyss.js'
import {abyssMissions} from '../src/abyss-missions.js'
import {abyssModels,buildSubmarine,parts} from '../src/abyss-models.js'
import {guides} from '../src/guides/abyss.js'
import {evidence} from '../src/evidence/abyss.js'
import {makeKit,dispose} from '../src/primitives.js'

const lesson=catalog.find(c=>c.id==='submarine'),challenge=abyssMissions.submarine
assert.equal(abyssModels.submarine,buildSubmarine)
assert.ok(sources[lesson.ref][1].startsWith('https://'))
const defaults=lesson.params.map(p=>p.value)
assert.deepEqual(defaults,[3000,0])
assert.equal(challenge.test(defaults),false)
const solutions=[]
let cases=0
for(let depth=0;depth<=6000;depth+=500)for(let split=0;split<=100;split+=10){
 const values=[depth,split]
 const {delta,outside,inside}=abyssPressure(depth)
 assert.equal(inside,101325)
 assert.equal(delta,depth*1025*98/10)
 assert.equal(outside,delta+101325)
 assert.ok(Math.abs(mpa(delta)*1e6-delta)<1e-6)
 const {question,steps}=lesson.build(values)
 assert.equal(steps.length,4)
 assert.ok(question.includes(depth+' m'))
 assert.ok(steps[0].formula.includes(split+'%'))
 assert.ok(steps[2].formula.endsWith(outside+' Pa'))
 assert.ok(steps[3].formula.endsWith(mpa(delta)+' MPa'))
 if(challenge.test(values))solutions.push(values)
 cases++
}
assert.deepEqual(solutions,[[4000,100]])
assert.equal(lesson.quiz[1][lesson.quiz[2]],'舱内外压差')
const guide=guides.submarine
assert.equal(guide.compare[0].filter((q,i)=>q!==guide.compare[1][i]).length,1)
assert.equal(guide.check[1],false)
for(const [term,why,step] of guide.terms)assert.ok(term&&why.length>10&&[0,1,2,3].includes(step))
for(const [title,url,why] of evidence.submarine.sources)assert.ok(title&&new URL(url).protocol==='https:'&&why)
assert.ok(evidence.submarine.assembly.length>=6)
const k=makeKit()
const art=buildSubmarine(k,defaults,0,true)
assert.equal(k.labels.length,0)
const named=name=>k.root.getObjectsByProperty('name',name)
const find=name=>named(name)[0]
const counts={},bolts=[],concepts=new Set()
let total=0,threaded=0
k.root.traverse(o=>{
 const {concept,part,assemblyNote,outward,fastener}=o.userData
 if(concept){assert.ok(parts[concept]);concepts.add(concept)}
 if(part){
  const expectedKind=fastener?(part.endsWith('螺母')?'nut':'bolt'):part.endsWith('垫圈')?'washer':'piece'
  assert.equal(o.userData.kind,expectedKind,part)
  assert.ok(assemblyNote.length>=10,part)
  assert.ok(Math.abs(Math.hypot(...outward)-1)<1e-6,part)
  counts[part]=(counts[part]||0)+(o.count||1)
  total+=o.count||1
  if(fastener){
   assert.ok(o.isInstancedMesh)
   assert.ok(/螺栓|螺母|螺钉/.test(part))
   threaded+=o.count;bolts.push(o)
  }
 }
 if(o.isMesh){
  for(const attr of ['position','normal'])assert.ok(o.geometry.attributes[attr].array.every(Number.isFinite))
 }
})
assert.equal(concepts.size,Object.keys(parts).length)
assert.ok(total>=405)
assert.equal(threaded,124)
assert.equal(counts.观察窗压圈六角头螺钉,16)
assert.equal(counts.关节端盖六角头螺钉,36)
assert.equal(counts.侧舱检修面板六角头螺钉,8)
assert.equal(counts.夹指枢轴销,4)
for(const suffix of ['六角头螺栓','六角螺母','头下平垫圈','背面平垫圈'])assert.equal(counts['护圈法兰'+suffix],32)
for(const bolt of bolts){
 const positions=new Set()
 const label=bolt.userData.part
 const washer=bolt.parent.children.find(o=>o.userData.part===label.replace(/六角头螺栓|六角头螺钉|六角螺母/,label.endsWith('母')?'背面平垫圈':'头下平垫圈'))
 assert.equal(washer.count,bolt.count)
 const m=new T.Matrix4(),w=m.clone()
 for(let i=0;i<bolt.count;i++){
  bolt.getMatrixAt(i,m);washer.getMatrixAt(i,w)
  assert.equal(m.elements[12],w.elements[12])
  assert.equal(m.elements[13],w.elements[13])
  positions.add(m.elements.slice(12,14).join(','))
  if(label.startsWith('护圈'))assert.ok(Math.abs(Math.hypot(...m.elements.slice(12,14))-.733)<1e-6)
 }
 assert.equal(positions.size,bolt.count)
}
assert.equal(named('impeller').length,2)
const ray=new T.Raycaster(new T.Vector3(0,.062,4),new T.Vector3(0,0,-1))
for(const mode of ['shell','cut','flow']){
 art.setMode(mode)
 art.advanceAt(1)
 const [l,r]=named('impeller')
 assert.equal(l.rotation.z,-r.rotation.z)
 assert.equal(find('wake').visible,mode==='flow')
 assert.equal(find('观察窗').visible,mode!=='cut')
 assert.equal(find('驾驶与观测席').visible,mode==='cut')
 k.root.updateMatrixWorld(true)
 assert.equal(ray.intersectObject(find('观察窗'),true).length===0,mode==='cut')
 const previous=l.rotation.z
 art.advanceAt(2)
 assert.notEqual(previous,l.rotation.z)
 art.advanceAt(1)
 assert.equal(previous,l.rotation.z)
}
for(const gap of [0,1,0]){
 art.split(gap)
 const b=new T.Box3().setFromObject(k.root,true)
 assert.ok(b.max.y<=2.06&&b.min.y>=-1.76)
 assert.ok(Math.abs(b.max.x-(3.328+.372*gap))<.001)
 assert.ok(Math.abs(b.min.x+b.max.x)<1e-5)
}
dispose(k.root)
for(const [depth,split] of [[0,0],defaults,[4000,100],[6000,50]])for(let step=0;step<4;step++){
 const scene=makeKit()
 buildSubmarine(scene,[depth,split],step)
 assert.equal(scene.labels.length,3)
 assert.equal(scene.pose.every(Number.isFinite),true)
 assert.ok(scene.controls.size>=10)
 for(const control of scene.controls.values())assert.deepEqual(control,{index:1,value:split?0:100})
 for(const t of [0,.5,1]){
  scene.ticks.forEach(tick=>tick(t))
  scene.root.updateMatrixWorld(true)
  scene.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
 }
 dispose(scene.root)
}
console.log('submarine passed',{cases,total,threaded,types:Object.keys(counts).length,concepts:concepts.size})
