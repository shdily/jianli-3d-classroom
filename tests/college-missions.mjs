import assert from 'node:assert/strict'
import {catalog,normalize} from '../src/courses.js'
import {calculations} from '../src/college.js'
import {collegeMissions} from '../src/college-missions.js'

// Independent solutions on the advertised slider grid. Viewing angle cannot
// alter which pair of methane bonds marks the edge opposite H1–H2.
const expected={
 ellipse:[6,4],projectile:[20,30],derivative:[-.25,.5],disks:[3,16],
 cross:[150,2],wave:[4,2.5],field:[-3,3],orbit:[12000],flow:[2,2],
 methane:[6,null],surface:[9]
}
assert.deepEqual(Object.keys(collegeMissions).sort(),Object.keys(calculations).sort())
assert.deepEqual(Object.keys(collegeMissions).sort(),Object.keys(expected).sort())
let vectors=0,hits=0
for(const [id,mission] of Object.entries(collegeMissions)){
 const course=catalog.find(c=>c.id===id)
 assert.ok(course,id)
 for(const key of ['prompt','hint','why'])assert.ok(mission[key]?.trim(),id+' '+key)
 assert.equal(mission.test(course.params.map(p=>p.value)),false,id+' should require a change')
 const vectorsForLesson=course.params.reduce((vectors,{min,max,step})=>vectors.flatMap(
  prefix=>Array.from({length:1+Math.round((max-min)/step)},(_,i)=>[...prefix,+(min+step*i).toFixed(8)])
 ),[[]])
 let solutions=0
 for(const values of vectorsForLesson){
  assert.deepEqual(normalize(course,values),values)
  const target=expected[id].every((x,i)=>x===null||x===values[i])
  const result=mission.test(Object.freeze(values))
  assert.equal(result,target,id+' '+values)
  if(result)solutions++
  vectors++
 }
 assert.ok(solutions>0&&solutions<vectorsForLesson.length,id+' should be reachable and selective')
 hits+=solutions
}
console.log('高中与大学挑战验证通过',{lessons:Object.keys(expected).length,vectors,hits})
