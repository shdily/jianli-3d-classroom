import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize} from '../src/courses.js'
import {keplerCalc} from '../src/kepler.js'
import {keplerModels} from '../src/kepler-models.js'
import {keplerMissions} from '../src/kepler-missions.js'
import {makeKit,dispose} from '../src/primitives.js'

const {PI,abs,hypot,sin}=Math
const near=(a,b,tol=1e-9)=>assert.ok(abs(a-b)<tol*Math.max(1,abs(a),abs(b)),a+' ≠ '+b)
const d=catalog.find(c=>c.id==='kepler'),mission=keplerMissions.kepler
assert.ok(d)
assert.equal(mission.test(d.params.map(p=>p.value)),false)
const domain=d.params.reduce((all,p)=>all.flatMap(v=>Array.from({length:Math.round((p.max-p.min)/p.step)+1},(_,i)=>[...v,+(p.min+i*p.step).toFixed(6)])),[[]])
assert.deepEqual(domain.filter(mission.test),[[.5,10]])
let frames=0,models=0
for(const v of domain){
 const [e,n]=v,q=keplerCalc(e,n),a=q.a,b=q.b,F=q.c
 assert.deepEqual(normalize(d,v),v)
 assert.equal(d.build(v).steps.length,4)
 assert.doesNotMatch(JSON.stringify(d.build(v)),/NaN|Infinity|undefined/)
 const nearEnd=q.window(false,.5),farEnd=q.window(true,.5)
 near(nearEnd.r,q.pericentre);near(farEnd.r,q.apocentre)
 near(q.speedRatio,abs(nearEnd.vy/farEnd.vy))
 // Check the equation of motion in period units and both focus distances.
 for(let j=-8;j<=80;j++){
  const t=j/64,state=q.state(t),{x,y,vx,vy,r,E}=state
  near(E-e*sin(E),2*PI*t)
  near(hypot(x-F,y),r);near(hypot(x+F,y)+r,2*a)
  near(x*x/a**2+y*y/b**2,1)
  near((x-F)*vy-y*vx,2*PI*a*b)
  const h=1e-6,left=q.state(t-h),right=q.state(t+h)
  near((right.x-left.x)/(2*h),vx,1e-8)
  near((right.y-left.y)/(2*h),vy,1e-8)
  const factor=-4*PI*PI*a**3/r**3
  near((right.vx-left.vx)/(2*h),factor*(x-F),2e-7)
  near((right.vy-left.vy)/(2*h),factor*y,2e-7)
 }
 for(const far of [false,true]){
  // Independent polygon area from short chords, without a sector shortcut.
  const N=2048
  let previous=q.window(far,0),area=0
  for(let j=1;j<=N;j++){
   const p=q.window(far,j/N)
   area+=((previous.x-F)*p.y-(p.x-F)*previous.y)/2;previous=p
  }
  near(area,q.swept,6e-7);near(q.swept*n,PI*a*b)
 }
 for(let step=0;step<4;step++){
  const k=makeKit();k.glow=()=>{}
  keplerModels.kepler(k,v,step)
  assert.equal(k.root.children.length,step===1||step===2?2:1)
  assert.ok(k.labels.length>=2&&k.labels.length<=4)
  assert.deepEqual([...new Set([...k.controls.values()].map(c=>c.index))].sort(),[0,1])
  for(const c of k.controls.values()){
   const changed=v.slice();changed[c.index]=c.value
   assert.deepEqual(normalize(d,changed),changed)
  }
  for(const t of [0,.13,.5,.82,1]){
   k.ticks.forEach(tick=>tick(t));k.root.updateMatrixWorld(true)
   const bounds=new T.Box3().setFromObject(k.root,true)
   assert.ok(bounds.min.x>-3.61&&bounds.max.x<3.61&&bounds.min.y>-2.4&&bounds.max.y<2.4)
   const fans=[]
   k.root.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    if(!o.geometry)return
    if(t===0)for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
    if(o.material.opacity===.452)fans.push(o.geometry.attributes.position)
   })
   assert.equal(fans.length,2)
   for(const p of fans){
    let world=0
    const F=p.getX(0)
    for(let i=2;i<p.count;i++)world+=((p.getX(i)-F)*p.getZ(i-1)-(p.getX(i-1)-F)*p.getZ(i))/2
    const scale=step===1||step===2?.253:.527
    near(world/scale**2,t*q.swept,1.6e-4)
   }
   frames++
  }
  dispose(k.root);models++
 }
}
console.log('开普勒双视角与扫面积分验证通过',{vectors:domain.length,models,frames})

