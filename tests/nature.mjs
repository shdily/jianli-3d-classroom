// Run with node tests/nature.mjs. Cross-check every allowed combination,
// geometry, keyboard/slider data, click destinations and mission predicates.
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,sources} from '../src/courses.js'
import {planets,planetType,poles,route,elements,organs,imageDistance} from '../src/nature.js'
import {natureModels} from '../src/nature-models.js'
import {natureMissions} from '../src/nature-missions.js'
import {makeKit,dispose} from '../src/primitives.js'

const solutions={planets:[[7]],magnets:[[2,2]],flower:[[4]],heart:[[4]],shells:[[9]],salt:[[3,2]],lens:[[15]],pressure:[[6,40]]}
const keys=Object.keys(solutions).sort()
assert.deepEqual(Object.keys(natureMissions).sort(),keys)
assert.deepEqual(Object.keys(natureModels).sort(),keys)
assert.equal(planets.join(''),'水星金星地球火星木星土星天王星海王星')
assert.equal(elements.map(s=>s.split(' ')[1]).join(' '),'H He Li Be B C N O F Ne')
assert.equal(route.join('-'),'右心房-右心室-肺部毛细血管-左心房-左心室-组织毛细血管')
assert.equal(organs.join('-'),'萼片-花瓣-花药-柱头-子房')
assert.equal(poles.join(''),'NS')
let total=0,scenes=0
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
for(const id of keys){
 const l=catalog.find(x=>x.id===id),m=natureMissions[id]
 assert.ok(l?.limit&&sources[l.ref]&&l.quiz[1][l.quiz[2]]&&l.quiz[3],id)
 assert.ok(m.prompt&&m.hint&&m.why,id)
 assert.equal(m.test(l.params.map(x=>x.value)),false,id+' initial state')
 const cases=l.params.reduce((prior,q)=>prior.flatMap(v=>Array.from({length:Math.round((q.max-q.min)/q.step)+1},(_,i)=>Object.freeze([...v,q.min+i*q.step]))),[[]])
 const passing=[]
 for(const v of cases){
  const [a,b]=v
  const pass=m.test(v)
  assert.equal(typeof pass,'boolean');if(pass)passing.push(v)
  const c=l.build(v)
  assert.ok(c.question&&c.steps.length===4)
  assert.ok(!/undefined|NaN|Infinity/.test(JSON.stringify(c)),id)
  const last=c.steps[3].formula
  if(id==='planets'){
   assert.equal(planetType(a),a<=4?'岩石行星':a<=6?'气态巨行星':'冰巨行星')
   assert.ok(last.includes(planets[a-1]))
  }
  if(id==='magnets')assert.equal(last,a===b?'同名磁极相斥':'异名磁极相吸')
  if(id==='flower')assert.ok(last.includes(organs[a-1]))
  if(id==='heart')assert.equal(last,route[a-1]+' → '+route[a%6])
  if(id==='shells'){
   assert.equal(c.steps[1].formula,'第一层　'+(a===1?1:2)+' 个')
   if(a>2)assert.equal(c.steps[2].formula,'第二层　'+(a-2)+' 个')
  }
  if(id==='salt')assert.ok(last.includes(2*a+' 个'+(b===1?'氯':'钠')))
  if(id==='lens'){
   near(1/a+1/imageDistance(a),.1)
   assert.ok(last.includes(imageDistance(a)===a?'等大':imageDistance(a)>a?'放大':'缩小'))
  }
  if(id==='pressure'){
   const match=c.steps[2].formula.match(/([≈=]) ([\d.]+) Pa$/)
   assert.ok(match)
   const q=a/(b*1e-4)
   assert.ok(Math.abs(+match[2]-q)<.00501)
   assert.equal(match[1],Math.abs(+match[2]-q)<1e-7?'=':'≈')
  }
  total++
  for(let s=0;s<4;s++){
   const k=makeKit()
   k.glow=(p,c,size,parent)=>k.group(p,parent)
   natureModels[id](k,v,s)
   assert.ok(k.labels.length>=2&&k.labels.length<=4,id+' label count')
   assert.ok(k.ticks.length&&k.controls.size,id+' missing interaction')
   for(const q of k.controls.values()){
    if(q.project){
     for(const x of [-10,0,10])for(const [i,num] of Object.entries(q.project(x,x))){
      assert.ok(num>=l.params[i].min&&num<=l.params[i].max&&Number.isInteger(num),id+' drag range')
     }
    }else{
     const arg=l.params[q.index]
     assert.ok(arg&&q.value>=arg.min&&q.value<=arg.max&&(q.value-arg.min)%arg.step===0,id+' click range')
    }
   }
   if(id==='lens'){
    const [obj,img]=k.labels.map(v=>v.anchor.position)
    near(-obj.x,a/10);near(img.x,imageDistance(a)/10)
    near(obj.y/obj.x,img.y/img.x)
    assert.ok(img.y<0)
   }
   if(id==='shells'){
    const dots=k.root.children[0].children.filter(o=>o.geometry?.parameters?.radius===.104)
    assert.equal(dots.length,a)
    assert.equal(dots.filter(o=>o.position.length()<1).length,Math.min(a,2))
   }
   if(id==='salt'){
    const nearIons=[...k.controls.keys()].filter(x=>x.position.length()>.5)
    assert.equal(nearIons.length,2*a)
    nearIons.forEach(o=>near(o.position.length(),1.47))
   }
   const n=k.root.children.length
   for(const t of [0,.38,1]){
    k.ticks.forEach(f=>f(t))
    k.root.updateMatrixWorld(true)
    assert.equal(k.root.children.length,n,id+' scene rebuilt while playing')
    k.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),id+' transform'))
    const bounds=new T.Box3().setFromObject(k.root)
    assert.ok(bounds.min.x> -4.1&&bounds.max.x<4.1&&bounds.min.y> -2.4&&bounds.max.y<2.48,id+' '+JSON.stringify(bounds))
   }
   dispose(k.root);scenes++
  }
 }
 assert.deepEqual(passing,solutions[id],id+' valid mission answers')
}
console.log('自然科学扩展通过，'+keys.length+' 课、'+total+' 组全域输入、'+scenes+' 个三维场景，所有任务可达且默认未通过。')
