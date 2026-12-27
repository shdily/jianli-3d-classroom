// Direct numerical checks, all slider combinations, interactive scene boundaries.
import assert from 'node:assert/strict'
import {catalog,sources,normalize} from '../src/courses.js'
import {bridgeworksCalc as calc} from '../src/bridgeworks.js'
import {bridgeworksModels} from '../src/bridgeworks-models.js'
import {bridgeworksMissions} from '../src/bridgeworks-missions.js'
import {makeKit,dispose} from '../src/primitives.js'
import * as T from 'three'

const {PI,abs,hypot}=Math
const near=(a,b,eps=1e-8)=>assert.ok(abs(a-b)<eps*Math.max(1,abs(a),abs(b)),a+' ≠ '+b)
const solutions={
 binomial:[.75,5],normalcurve:[1.5,3],dihedral:[3,120],lineplane:[4,3],
 flux:[.4,120],emf:[.4,5],transformer:[6,12],twoslit:[600,.4],
 doppler:[500,68],gaswork:[120,2],polarizer:[16,60],grating:[500,2]
}

const checks={
 binomial:({dist,mean,prob,count},p,k)=>{
  // Enumerate all 64 paths independently of the binomial coefficient table.
  const paths=Array(7).fill(0),mass=Array(7).fill(0)
  function branch(depth,j,weight){
   if(depth===6){paths[j]++;mass[j]+=weight;return}
   branch(depth+1,j,weight*(1-p));branch(depth+1,j+1,weight*p)
  }
  branch(0,0,1)
  near(paths[k],count);near(mass[k],prob)
  for(let i=0;i<=6;i++)near(dist[i],mass[i])
  near(1,dist.reduce((a,b)=>a+b,0));near(mean,dist.reduce((a,b,i)=>a+i*b,0))
 },
 normalcurve:({z,prob,density},s,h)=>{
  near(z,h/s)
  assert.ok(prob>0&&prob<1)
  const reference={1:.6826894921370859,2:.9544997361036416,3:.9973002039367398}
  if(reference[z])near(prob,reference[z])
  // Midpoint rule in the original coordinates, independent of implementation.
  let mass=0
  for(let i=0;i<16384;i++)mass+=density(-h+2*h*(i+.5)/16384)
  near(mass*2*h/16384,prob)
  near(density(-h),density(h));near(density(s)/density(0),Math.exp(-.5))
 },
 dihedral:({x,y,span},r,t)=>{
  near(hypot(x,y),r);near(hypot(x-r,y),span)
  near(Math.atan2(y,x)*180/PI,t)
 },
 lineplane:({length,angle},d,h)=>{
  assert.ok(angle>0&&angle<90)
  near(length*Math.cos(angle*PI/180),d);near(length*Math.sin(angle*PI/180),h)
 },
 flux:({peak,flux},B,t)=>{
  // Signed flux from the cross product of two oriented wire edges.
  const angle=t*PI/180
  const u=new T.Vector3(0,0,.2),v=new T.Vector3(.2*Math.cos(angle),-.2*Math.sin(angle),0)
  const area=u.cross(v)
  near(peak/1000,B*area.length());near(flux/1000,area.dot(new T.Vector3(0,B,0)))
 },
 emf:({distance,voltage},l,v)=>{
  const along=new T.Vector3(0,-l,0)
  const force=new T.Vector3(v,0,0).cross(new T.Vector3(0,0,.5))
  near(force.dot(along),voltage);near(.5*l*distance,.2*voltage)
 },
 transformer:({ratio,voltage},n,m)=>{
  near(voltage/m,12/n);near(ratio,voltage/12)
 },
 twoslit:({spacing,contrast},nm,d)=>{
  near(contrast(0),1);near(contrast(spacing),1);near(contrast(spacing/2),0)
  // Verify that the small-angle result lies close to the exact first fringe.
  const y=spacing*1e-3,s=d*1e-3
  const pathDifference=hypot(1,y+s/2)-hypot(1,y-s/2)
  near(pathDifference/(nm*1e-9),1,6e-6)
 },
 doppler:({c,front,back,high,low},f,u)=>{
  near(high*front,c);near(low*back,c)
  near((front+back)/2,c/f);near((back-front)/2,u/f)
  assert.ok(low<=f&&f<=high)
  near((1/high+1/low)/2,1/f)
 },
 gaswork:({end,work},p,d)=>{
  near(end-1,d)
  // Work by a piston of arbitrary cross-section, computed in SI units.
  const area=.025,F=p*1000*area,dx=(end-1)*1e-3/area
  near(F*dx,work)
 },
 polarizer:({output,factor,transmission},input,t)=>{
  const a=t*PI/180
  const E=new T.Vector3(0,Math.sqrt(input),0),axis=new T.Vector3(0,Math.cos(a),Math.sin(a))
  near(E.clone().projectOnVector(axis).lengthSq(),output)
  near(factor,Math.sqrt(output/input));near(transmission+Math.sin(a)**2,1)
  assert.ok(output>=0&&output<=input)
 },
 grating:({angle,sine},nm,m)=>{
  near(2000*Math.sin(angle*PI/180),m*nm)
  near(Math.sin(angle*PI/180),sine);assert.ok(angle>0&&angle<90)
 }
}
const keys=Object.keys(solutions).sort()
for(const mod of [checks,calc,bridgeworksModels,bridgeworksMissions])assert.deepEqual(Object.keys(mod).sort(),keys)
let vectors=0,frames=0,models=0
for(const id of keys){
 const lessons=catalog.filter(c=>c.id===id),d=lessons[0],m=bridgeworksMissions[id]
 assert.equal(lessons.length,1,id);assert.match(sources[d.ref][1],/^https:\/\//)
 const defaultValues=d.params.map(p=>p.value)
 assert.equal(m.test(defaultValues),false)
 const domain=d.params.reduce((prev,p)=>prev.flatMap(v=>Array.from({length:Math.round((p.max-p.min)/p.step)+1},(_,i)=>[...v,+(p.min+i*p.step).toFixed(8)])),[[]])
 let wins=0
 for(const v of domain){
  assert.deepEqual(normalize(d,v),v)
  const lesson=d.build(v)
  assert.equal(lesson.steps.length,4)
  assert.doesNotMatch(JSON.stringify(lesson),/NaN|Infinity|undefined/)
  checks[id](calc[id](...v),...v)
  assert.equal(m.test(v),solutions[id].every((x,i)=>x===v[i]),id+' '+v)
  wins+=Number(m.test(v));vectors++
 }
 assert.equal(wins,1)
 for(const v of domain)for(let step=0;step<4;step++){
  const k=makeKit();k.glow=()=>{}
  bridgeworksModels[id](k,v,step);models++
  assert.ok(k.controls.size>0,id)
  for(const [node,control] of k.controls){
   assert.ok(node.parent)
   if(control.project){
    assert.ok(Object.values(control.project(0,0)).every(Number.isFinite))
    const {x,y}=node.getWorldPosition(new T.Vector3())
    const recovered=Object.assign(v.slice(),control.project(x,y))
    assert.deepEqual(normalize(d,recovered),v,'dragging the selected handle must preserve its own values')
   }
   else{
    const a=v.slice();a[control.index]=control.value
    assert.deepEqual(normalize(d,a),a)
   }
  }
  assert.ok(k.labels.length>=2&&k.labels.length<=4,id)
  for(const t of [0,.25,.51,.93,1]){
   k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true)
   k.root.traverse(node=>{
    assert.ok(node.matrixWorld.elements.every(Number.isFinite),id)
    if(node.geometry&&(!t||id==="polarizer"))for(const a of Object.values(node.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
   })
   const bounds=new T.Box3().setFromObject(k.root,true)
   assert.ok(bounds.min.y>-2.35&&bounds.max.y<2.4&&bounds.min.x>-3.65&&bounds.max.x<3.65&&bounds.min.z>-3.2&&bounds.max.z<3.2,id+' '+JSON.stringify(bounds))
   frames++
  }
  dispose(k.root)
 }
}
console.log('高三与大学光学专题挑战与三维验证通过',{lessons:keys.length,vectors,models,frames})


