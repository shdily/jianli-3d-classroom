// Run with node tests/college.mjs. No WebGL context, network or page required.
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {catalog,sources,normalize} from '../src/courses.js'
import {calculations} from '../src/college.js'
import {collegeModels} from '../src/college-models.js'

const {PI,hypot,abs,sin,cos,sqrt}=Math
const near=(a,b,eps=1e-9)=>assert.ok(abs(a-b)<=eps* Math.max(1,abs(a),abs(b)),a+' ≠ '+b)
const numericChecks={
 ellipse:({b,d},a,c)=>{
  for(const theta of [0,.29,1.3,PI/2,PI]){
   const x=a*cos(theta),y=b*sin(theta)
   near(hypot(x-c,y)+hypot(x+c,y),d)
  }
  near(b*b+c*c,a*a)
 },
 projectile:({vx,vy,g,flight,range,peak},speed,angle)=>{
  near(hypot(vx,vy),speed)
  near(vy*flight-g*flight**2/2,0)
  near(range,speed*speed*sin(2*angle*PI/180)/9.8)
  near(peak,vy*flight/2-g*flight**2/8)
 },
 derivative:({px,py,qx,qy,secant,slope},a,h)=>{
  near((qy-py)/(qx-px),secant)
  near(secant-slope,h)
  near(((a-1e-5)**2-a*a)/-1e-5,slope,.000011)
 },
 disks:({width,exact,sum},L,n)=>{
  near(width,L/n)
  near(exact,PI*(L/2)**2*L/3)
  let v=0
  for(let j=1;j<=n;j++)v+=PI*(j*width/2)**2*width
  near(sum,v);assert.ok(sum>exact)
  assert.ok(calculations.disks(L,n+1).sum<sum)
 },
 cross:({a,x,y,area},theta,len)=>{
  near(hypot(x,y),len)
  const normal=new T.Vector3(a,0,0).cross(new T.Vector3(x,y,0))
  near(normal.z,area);near(normal.length(),area);assert.ok(area>0)
 },
 wave:({v,period,phase},lambda,freq)=>{
  near(phase(2.3+lambda,period)-phase(2.3,0),0)
  near(phase(1+v*.29,.29),phase(1,0))
  near(2*PI*freq,phase(0,0)-phase(0,1))
 },
 field:({magnitude,sign},q,r)=>{
  assert.ok(q!==0)
  near(magnitude*sign,8.99e9*(q*1e-9)/r**2)
  near(magnitude,4*calculations.field(q,2*r).magnitude)
 },
 orbit:({period,speed},r)=>{
  near(period*speed,2*PI*r)
  near(speed**2/r,398600/r**2)
  near(period*8,calculations.orbit(4*r).period)
 },
 flow:({volumeRate,velocity},k,m)=>{
  near(volumeRate,m*k**4)
  near(volumeRate,velocity*k**2)
  near(volumeRate,16*calculations.flow(k/2,m).volumeRate)
 },
 methane:({pair,angle},pairNum,yaw)=>{
  const dirs=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(p=>new T.Vector3(...p).applyAxisAngle(new T.Vector3(0,1,0),yaw*PI/180))
  const [a,b]=pair.map(i=>dirs[i])
  near(a.angleTo(b),angle);near(angle*180/PI,109.47122063449)
 },
 surface:({ratio,area,volume},r)=>{
  near(area/volume,ratio);near(ratio*r,3)
  near(volume,PI*(2*r)**3/6)
 }
}
const keys=['ellipse','projectile','derivative','disks','cross','wave','field','orbit','flow','methane','surface']
const expectedCorrect=[0,1,2,1,0,2,1,0,2,1,0]
assert.deepEqual(Object.keys(collegeModels).sort(),[...keys].sort())
assert.deepEqual(Object.keys(calculations).sort(),[...keys].sort())
assert.equal(new Set(Array.from({length:6},(_,i)=>calculations.methane(i+1).pair.join())).size,6)
let vectors=0,models=0,frames=0
for(const [index,id] of keys.entries()){
 const matching=catalog.filter(c=>c.id===id)
 assert.equal(matching.length,1,id)
 const course=matching[0]
 assert.equal(course.quiz[2],expectedCorrect[index])
 assert.equal(new Set(course.quiz[1]).size,3)
 assert.match(sources[course.ref][1],/^https:\/\//)
 const all=course.params.reduce((rows,p)=>rows.flatMap(row=>Array.from({length:1+Math.round((p.max-p.min)/p.step)},(_,i)=>[...row,+(p.min+i*p.step).toFixed(8)])),[[]])
 for(const v of all){
  const lesson=course.build(v)
  assert.deepEqual(normalize(course,v),v)
  assert.equal(lesson.steps.length,4)
  assert.doesNotMatch(JSON.stringify(lesson),/undefined|NaN|Infinity/)
  numericChecks[id](calculations[id](...v),...v)
  vectors++
 }
 // Check every step and representative extreme values on real Three.js meshes.
 const samples=[all.at(0),course.params.map(p=>p.value),all.at(-1)]
 for(const v of samples)for(let step=0;step<4;step++){
  const k=makeKit()
  k.glow=()=>{} // CanvasTexture is a material effect only
  collegeModels[id](k,v,step)
  assert.ok(k.controls.size>0,id)
  for(const [node,c] of k.controls){
   assert.ok(node.parent)
   if(c.project)assert.ok(Object.values(c.project(0,0)).every(Number.isFinite))
   else{const a=v.slice();a[c.index]=c.value;assert.deepEqual(normalize(course,a),a)}
  }
  assert.ok(k.labels.length>=2&&k.labels.length<=4,id+' step '+step)
  assert.ok(k.pose.every(Number.isFinite))
  for(const u of [0,.25,.5,.9,1]){
   k.ticks.forEach(tick=>tick(u))
   k.root.updateMatrixWorld(true)
   k.root.traverse(node=>{
    assert.ok(node.matrixWorld.elements.every(Number.isFinite),id+' transform')
    if(node.geometry&&(u===0||id==='wave')){
     for(const attr of Object.values(node.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),id+' normals/position')
    }
   })
   const bounds=new T.Box3().setFromObject(k.root,true)
   assert.ok(!bounds.isEmpty()&&bounds.min.y>=-2.4&&bounds.max.y<=2.4,id+' bounds '+[bounds.min.y,bounds.max.y])
   assert.ok(bounds.min.x>=-3.6&&bounds.max.x<=3.6,id+' bounds '+[bounds.min.x,bounds.max.x])
   for(const {text} of k.labels)assert.doesNotMatch(text,/NaN|undefined|Infinity/)
   frames++
  }
  dispose(k.root)
  models++
 }
}
console.log('高中与大学课程验证通过', {lessons:keys.length,vectors,models,frames})

