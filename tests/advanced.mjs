// Direct numerical checks, all slider combinations, interactive scene boundaries.
import assert from 'node:assert/strict'
import {catalog,sources,normalize} from '../src/courses.js'
import {advancedCalc as calc} from '../src/advanced.js'
import {advancedModels} from '../src/advanced-models.js'
import {advancedMissions} from '../src/advanced-missions.js'
import {makeKit,dispose} from '../src/primitives.js'
import * as T from 'three'

const {PI,sqrt,abs,hypot}=Math
const near=(a,b,eps=1e-8)=>assert.ok(abs(a-b)<eps*Math.max(1,abs(a),abs(b)),a+' ≠ '+b)
const solutions={
 cosine:[4,120],incline:[30,3],capacitor:[400,4],determinant:[1,-1],saddle:[1,-1],torus:[4,2],spring:[3,12],crystal:[2]
}
const checks={
 cosine:({x,y,c},a,t)=>{
  near(hypot(x,y),a);near(hypot(4-x,y),c)
  near(Math.atan2(y,x)*180/PI,t)
 },
 incline:({along,normal,weight,acc},t,m)=>{
  near(hypot(along,normal),9.8*m)
  near(acc*m,along);near(Math.atan2(along,normal)*180/PI,t)
  near(weight,m*9.8)
 },
 capacitor:({side,pf},A,d)=>{
  near(side**2,A);near(pf,.885*A/d)
 },
 determinant:({det,area},b,d)=>{
  const cross=new T.Vector3(2,1,0).cross(new T.Vector3(b,d,0))
  near(det,cross.z);near(area,cross.length())
 },
 saddle:({z},x,y)=>near(z,(x-y)*(x+y)),
 torus:({volume,hole,area,path},R,r)=>{
  assert.ok(hole>0)
  near(area,PI*r**2);near(path,2*PI*R)
  // Independent washer integration, z = r sin(t).
  let total=0
  for(let j=0;j<96;j++){
   const angle=PI*((j+.5)/96-.5),w=r*Math.cos(angle)
   total+=PI*((R+w)**2-(R-w)**2)*w*PI/96
  }
  near(total,volume)
 },
 spring:({period,x,v,omega,A},mass,k)=>{
  near(omega*period,2*PI);near(x(0),A);near(x(period/2),-A)
  for(const t of [0,period*.07,period/4,period]){
   near(mass*v(t)**2+k*x(t)**2,k*A*A)
   near(mass*(v(t+1e-5)-v(t-1e-5))/(2e-5),-k*x(t))
  }
 },
 crystal:({atoms,corner,face},n)=>{
  // Sum shares of distinct sites on a half-lattice, counting internal faces once.
  let corners=0,faces=0
  for(let i=0;i<=2*n;i++)for(let j=0;j<=2;j++)for(let l=0;l<=2;l++){
   if((i+j+l)%2)continue
   const share=(i===0||i===2*n?.5:1)*(j===1?1:.5)*(l===1?1:.5)
   if(i%2||j%2||l%2)faces+=share;else corners+=share
  }
  near(atoms,corners+faces);near(corners,corner);near(faces,face)
 }
}
const keys=Object.keys(solutions).sort()
for(const mod of [checks,calc,advancedModels,advancedMissions])assert.deepEqual(Object.keys(mod).sort(),keys)
let vectors=0,frames=0,models=0
for(const id of keys){
 const lessons=catalog.filter(c=>c.id===id),d=lessons[0],m=advancedMissions[id]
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
 for(const v of [domain[0],defaultValues,solutions[id],domain.at(-1)])for(let step=0;step<4;step++){
  const k=makeKit();k.glow=()=>{}
  advancedModels[id](k,v,step);models++
  assert.ok(k.controls.size>0,id)
  for(const [node,control] of k.controls){
   assert.ok(node.parent)
   if(control.project)assert.ok(Object.values(control.project(0,0)).every(Number.isFinite))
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
    if(!t&&node.geometry)for(const a of Object.values(node.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
   })
   const bounds=new T.Box3().setFromObject(k.root,true)
   assert.ok(bounds.min.y>-2.35&&bounds.max.y<2.4&&bounds.min.x>-3.65&&bounds.max.x<3.65,id+' '+JSON.stringify(bounds))
   frames++
  }
  dispose(k.root)
 }
}
console.log('理工进阶挑战与三维验证通过',{lessons:keys.length,vectors,models,frames})
