import assert from 'node:assert/strict'
import {catalog} from '../src/courses.js'
import {scienceMissions} from '../src/science-missions.js'
import {scienceModels} from '../src/science-models.js'

// Independent solution sets catch false positives, including a second valid
// resistor choice. Every vector is enumerated from the live slider definition.
const expected={
 earth:[[18]],moon:[[7]],speed:[[8,6]],reflection:[[60]],refraction:[[42]],
 lever:[[2,4]],buoyancy:[[750]],ohm:[[6,8],[9,12]],series:[[8,4]],parallel:[[6,12]],
 plant:[[95]],animal:[[50]],lungs:[[100]],water:[[3]],co2:[[4]],conserve:[[2]]
}
const ids=Object.keys(expected).sort()
assert.deepEqual(Object.keys(scienceMissions).sort(),ids)
assert.deepEqual(Object.keys(scienceModels).sort(),ids)
let count=0,solutions=0
for(const id of ids){
 const task=scienceMissions[id],course=catalog.find(c=>c.id===id)
 assert.ok(course,id)
 for(const name of ['prompt','hint','why'])assert.ok(typeof task[name]==='string'&&task[name].trim().length>10,id+' '+name)
 const defaults=course.params.map(({value})=>value)
 assert.equal(task.test(defaults),false,id+' default must not complete the task')
 const vectors=course.params.reduce((rows,{min,max,step})=>rows.flatMap(row=>
  Array.from({length:Math.round((max-min)/step)+1},(_,i)=>[...row,min+i*step])
 ),[[]])
 const passed=[]
 for(const v of vectors){
  const result=task.test(Object.freeze(v))
  assert.equal(typeof result,'boolean',id)
  if(result)passed.push(v)
  count++
 }
 assert.ok(passed.length>0,id+' unreachable')
 assert.deepEqual(passed,expected[id],id+' exact set of successful inputs')
 solutions+=passed.length
}
console.log(`理科挑战通过，共 ${ids.length} 个任务、${count} 组全域输入、${solutions} 组可行解。所有默认值均未直接通过。`)
