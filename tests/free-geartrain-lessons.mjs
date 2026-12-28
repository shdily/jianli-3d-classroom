import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {lab} from '../src/free/geartrain.js'
import {investigations} from '../src/free/geartrain-lessons.js'
import {dispose} from '../src/primitives.js'

// Expected signed turns from the lesson solutions, in front view.
// Positive is clockwise. A missing wheel differs from a stationary one.
const answers={
 mirror:[[1,null,-1],[-1,null,1]],
 start:[[null,0,0],[2,-1,2]],
 idler:[[2,null,-1.5],[2,-3,1.5]],
 laps:[[-1,null,1],[-1,null,2]],
 clock:[[1,null,-.75],[1,null,-.5]],
 relay:[[-2,4,-3],[-2,2,-3]],
 spare:[[-2,3,null],[-2,3,-2]],
 mystery:[[3,-4,6],[3,-4,4]],
 duration:[[-2,1,-1.5],[-4,2,-3]],
 rounding:[[-1,null,2/3],[-3,null,2]],
 gaps:[[4,null,-3],[4,null,-2]],
 claps:[[4,null,-6],[4,null,-3]]
}
const tau=2*Math.PI
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' · '+a+' ≠ '+b)
const turns=n=>Math.round(100*Math.abs(n))/100+' 圈'
const sense=n=>n===null?'—':n===0?'静止':n>0?'顺时针':'逆时针'
const teeth=[0,12,16,18,24]
let frames=0

function inspect(key,values,expected,sharedDuration){
 const label=key+' '+values.join()
 assert.equal(values.length,lab.slots.length,label)
 assert(values.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n]),label)
 const [a,b,c]=expected
 assert.deepEqual(lab.solve(values).readings,[
  ['主动轮',turns(a)],['中间轮',turns(b)],['从动轮',turns(c)],['从动轮转向',sense(c)]
 ],label)
 const counts=values.slice(0,3).map(i=>teeth[i])
 const steps=counts[0]*Math.abs(a)
 const {root,update,duration}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 near(duration,2.4*Math.abs(a),label)
 const wheels=expected.map((n,i)=>{
  const rotor=get('转轮'+i),dot=get('亮点'+i)
  assert.equal(!!rotor,n!==null,label)
  assert.equal(!!dot,n!==null,label)
  if(n===null)return null
  near(counts[i]*Math.abs(n),steps,label)
  return {rotor,dot,n}
 })
 function sample(progress){
  // The two panels share elapsed time. The shorter run holds its end pose.
  const time=Math.min(duration,sharedDuration*progress)
  update(time)
  root.updateMatrixWorld()
  frames++
  return wheels.map(w=>{
   if(!w)return null
   const {rotor,dot,n}=w
   const signed=duration?n*time/duration:0
   near(-rotor.rotation.z/tau,signed,label)
   const p=dot.getWorldPosition(new Vector3()).sub(rotor.getWorldPosition(new Vector3()))
   const r=Math.hypot(p.x,p.y)
   near(p.x/r,Math.sin(tau*signed),label)
   near(p.y/r,Math.cos(tau*signed),label)
   const hour=12+12*Math.atan2(p.x,p.y)/tau
   return Number(hour.toFixed(6))%12||12
  })
 }
 const moments=[0,.25,.5,.75,1].map(sample)
 if(key==='gaps'){
  // The orange tooth facing right at the start must occupy a blue-green
  // gap whenever the driver completes another whole turn.
  const [left,,right]=wheels.map(w=>w?.rotor.position.x)
  const x=left+(right-left)*counts[0]/(counts[0]+counts[2])
  const ray=new Raycaster(new Vector3(x,wheels[0].rotor.position.y,2),new Vector3(0,0,-1))
  for(let i=0;i<=4;i++){
   sample(i/4)
   assert(ray.intersectObject(get('齿盘0')).length>0,label)
   assert.equal(ray.intersectObject(get('齿盘2')).length,0,label)
  }
 }
 const claps=[]
 if(key==='claps'){
  for(let beat=1;beat<=12;beat++){
   const [orange,,cyan]=sample(beat/12)
   if(orange===12||cyan===12)claps.push(beat)
  }
 }
 assert.deepEqual(sample(0),moments[0],label)
 dispose(root)
 return {counts,steps,moments,claps}
}

const pairs=new Set(),results={}
assert.equal(investigations.length,12)
for(const field of ['id','title','question']){
 assert.equal(new Set(investigations.map(x=>x[field])).size,investigations.length,field)
}
for(const x of investigations){
 for(const field of ['title','question','observe','expected','explain','limit'])assert(x[field].trim(),x.id)
 assert(x.source[0].trim()&&new URL(x.source[1]).protocol==='https:',x.id)
 assert.match(x.id,/^p-geartrain-[a-z][a-z0-9-]*$/)
 const key=x.id.slice('p-geartrain-'.length)
 const answer=answers[key]
 assert(answer,x.id)
 assert.equal(x.a.filter((v,i)=>v!==x.b[i]).length,1,x.id)
 pairs.add([x.a.join(),x.b.join()].sort().join('|'))
 const sharedDuration=2.4*Math.max(...answer.map(([n])=>Math.abs(n)))
 results[key]=[x.a,x.b].map((v,i)=>inspect(key,v,answer[i],sharedDuration))
}
assert.equal(pairs.size,investigations.length)

const {mirror,start,idler,laps,clock,relay,spare,mystery,duration,rounding,gaps,claps}=results
assert.deepEqual(mirror.map(x=>x.moments[1]),[[3,null,9],[9,null,3]])
assert.deepEqual(start.map(x=>x.counts),[[0,24,12],[12,24,12]])
assert.deepEqual(idler.map(x=>x.moments[4][2]),[6,6])
assert.deepEqual(laps.map(x=>x.moments[2][2]),[6,12])
assert.deepEqual(clock.map(x=>x.moments[4][2]),[3,6])
assert.deepEqual(relay.map(x=>[x.counts[1],x.steps]),[[12,48],[24,48]])
assert.deepEqual(spare.map(x=>x.steps),[36,36])
assert.deepEqual(mystery.map(x=>[x.steps,x.counts[2]]),[[72,12],[72,18]])
assert.deepEqual(duration[0].moments.slice(0,3),duration[1].moments.slice(0,3))
assert.deepEqual(duration.map(x=>x.moments.slice(2).map(p=>p[2])),[[6,6,6],[6,9,12]])
assert.deepEqual(rounding.map(x=>[x.steps,x.moments[4][2]]),[[12,8],[36,12]])
assert.deepEqual(gaps.map(x=>x.moments.map(p=>p[2])),[[12,3,6,9,12],[12,6,12,6,12]])
assert.deepEqual(claps.map(x=>x.claps),[[2,3,4,6,8,9,10,12],[3,4,6,8,9,12]])
console.log('齿轮工坊通过 · '+pairs.size+' 项独立对照 · '+2*pairs.size+' 组读数 · '+frames+' 次亮点与转向核验')
