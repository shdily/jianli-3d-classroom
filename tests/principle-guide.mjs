import assert from 'node:assert/strict'
import {catalog,normalize} from '../src/library.js'
import {conditions,text} from '../scripts/quality.mjs'
import {cards} from '../src/principle-cards.js'
import {comparisonFor,principleGuide} from '../src/principle-guide.js'

assert.deepEqual(Object.keys(cards).sort(),catalog.map(c=>c.id).sort())
let settings=0
for(const c of catalog){
 const {id}=c,card=cards[id]
 assert.equal(new Set(card.focus).size,4,id)
 assert.equal(card.focus.length,4,id)
 assert.ok(c.params[card.index],id)
 if(card.landmark!==undefined){
  const {min,max,step}=c.params[card.index]
  assert.ok(min<=card.landmark&&card.landmark<=max,id)
  const n=(card.landmark-min)/step
  assert.ok(Math.abs(n-Math.round(n))<1e-7,id)
 }
 const lesson=c.build()
 for(const values of conditions(c)){
  settings++
  Object.freeze(values)
  const {a,b,index}=comparisonFor(c,values)
  assert.deepEqual(a,values,id)
  assert.deepEqual(normalize(c,b),b,id)
  assert.equal(a.filter((v,i)=>v!==b[i]).length,1,id)
  assert.notEqual(a[index],b[index],id)
  for(let step=0;step<4;step++){
   const guide=principleGuide(c,values,step)
   const {observe,explain,check}=guide
   for(const field of [observe,explain,check])text(field,id)
   assert.ok(observe.length>=5&&explain.length>=14,id)
   assert.ok(check.includes(c.params[index].label)&&check.endsWith('？'),id)
   assert.notEqual(observe,lesson.steps[step].title+'。',id)
   assert.notEqual(explain,lesson.steps[step].body,id)
   assert.doesNotMatch(observe+explain+check,/[。？！]{2}/,id)
  }
 }
}
console.log('原理观察通过 · '+catalog.length+' 课 · '+settings+' 组单变量对照 · '+settings*4+' 步输出')
