import assert from 'node:assert/strict'
import * as T from 'three'
import {collision,lab} from '../src/free/collision.js'
import {investigations} from '../src/free/collision-lessons.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=1e-8)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' ≠ '+b)
const readings=values=>lab.solve(values).readings.map(([,value])=>parseFloat(value))
const speeds=[0,.2,.4,.8,-.2,-.4,-.8]
const valid=v=>v.length===lab.slots.length&&v.every((n,i)=>Number.isInteger(n)&&lab.slots[i].options[n])
assert.deepEqual(lab.slots.map(slot=>slot.options.length),[4,4,3,3,7,7])
assert.deepEqual(readings(lab.presets[0].values),[-.24,.56,.2,0])
assert.match(lab.solve([0,0,0,0,0,0]).headline,/静止/)
assert.match(lab.solve([0,0,0,0,5,5]).headline,/同速/)
assert.match(lab.solve([1,3,2,0,6,1]).headline,/间距增大/)
assert.match(lab.solve([1,1,0,0,4,6]).headline,/追及/)
assert.deepEqual(readings([1,1,0,0,4,6]),[-.8,-.2,-1,0])
assert.deepEqual(readings([1,1,0,0,0,6]),[-.8,0,-.8,0])
assert.deepEqual(readings([1,1,2,1,3,6]),[0,0,0,.64])

// Check the model against the impulse equation and the energy lost in the
// centre-of-mass frame, including every pair of independently selected heads.
let cases=0
for(let a=0;a<4;a++)for(let b=0;b<4;b++)
for(let i=0;i<3;i++)for(let j=0;j<3;j++)
for(let k=0;k<7;k++)for(let l=0;l<7;l++){
 const values=[a,b,i,j,k,l], run=collision(values)
 const m=(1+a)/2,n=(1+b)/2, u=speeds[k],w=speeds[l]
 const e=i===2||j===2 ? 0 : i||j ? .5 : 1
 const reduced=m*n/(m+n)
 const impulse=(1+e)*reduced*Math.max(0,u-w)
 const loss=.5*reduced*(1-e**2)*Math.max(0,u-w)**2
 assert.equal(run.hit,u>w)
 assert.equal(run.e,e)
 near(m*(u-run.v[0]),impulse)
 near(n*(run.v[1]-w),impulse)
 near(run.p,m*u+n*w)
 near(m*run.v[0]+n*run.v[1],run.p)
 near(run.before-run.after,loss)
 const expected=[u-impulse/m,w+impulse/n,m*u+n*w,loss]
 readings(values).forEach((v,id)=>near(v,expected[id],.000501))
 assert.ok(Number.isFinite(run.duration)&&run.duration>=0)
 const start=run.at(0)
 near(start.x[1]-start.x[0],1.92+.4*3.5)
 if(u>w){
  near(run.time,.4/(u-w))
  const impact=run.at(run.impact)
  assert.ok(impact.freeze)
  near(impact.x[1]-impact.x[0],1.92)
  near(impact.center,start.center+run.time*3.5*run.p/(m+n))
  if(!e)near(run.at(run.duration).x[1]-run.at(run.duration).x[0],1.92)
 }else{
  assert.equal(run.time,null)
  assert.deepEqual(run.v,[u,w])
 }
 for(let f=0;f<=12;f++){
  const {x,center}=run.at(run.duration*f/12)
  assert.ok(x[1]-x[0]>=1.92-1e-9)
  assert.ok(x[0]>=-2.88-1e-9&&x[1]<=2.88+1e-9)
  near(center,(m*x[0]+n*x[1])/(m+n))
 }
 assert.deepEqual(run.at(1e6),run.at(run.duration))
 cases++
}
assert.equal(cases,7056)

const results={
 catch:[[.4,.4,.8,0],[.2,.4,.6,0]],
 exchange:[[0,.4,.4,0],[-.2,.4,.2,0]],
 rebound:[[-.133,.267,.2,0],[.08,.48,.6,0]],
 buffer:[[-.4,.4,0,0],[-.2,.2,0,.12]],
 stick:[[0,0,0,.06],[.133,.133,.2,.107]],
 center:[[-.2,.4,.2,0],[-.4,.2,0,0]],
 impulse:[[.3,.3,.6,.03],[.2,.6,.6,0]],
 transfer:[[.133,.533,.4,0],[-.133,.267,.4,0]]
}
assert.equal(new Set(investigations.map(x=>x.id)).size,8)
for(const {id,a,b} of investigations){
 assert.match(id,/^h-collision-/)
 assert.ok(valid(a)&&valid(b))
 assert.equal(a.filter((value,i)=>value!==b[i]).length,1)
 assert.deepEqual([readings(a),readings(b)],results[id.slice('h-collision-'.length)])
}

const layouts=[
 ...lab.presets.map(p=>p.values),[0,0,0,0,0,0],[3,3,2,2,6,6],
 [3,0,1,0,4,6],[1,1,2,2,3,6],[3,0,0,0,3,6],
 ...Array.from({length:9},(_,k)=>[0,3,Math.floor(k/3),k%3,3,6])
]
const bounds=obj=>new T.Box3().setFromObject(obj,true)
function closedSpring(coil){
 const {index,attributes:{position}}=coil.geometry
 const vertices=Array.from({length:position.count},(_,i)=>new T.Vector3().fromBufferAttribute(position,i))
 // Hard end faces have separate shading normals. Count edges by location.
 const keys=vertices.map(p=>p.toArray().map(x=>Math.round(1e6*x)).join(','))
 const edges=new Map(),areas=[0,0]
 const face=[.657,.89]
 for(let i=0;i<index.count;i+=3){
  const [a,b,c]=index.array.subarray(i,i+3)
  const area=new T.Triangle(vertices[a],vertices[b],vertices[c]).getArea()
  assert(area>1e-10)
  for(const [n,x] of face.entries()){
   if([a,b,c].every(j=>Math.abs(vertices[j].x-x)<1e-7))areas[n]+=area
  }
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   const key=[keys[u],keys[v]].sort().join('/')
   edges.set(key,(edges.get(key)||0)+1)
  }
 }
 assert([...edges.values()].every(n=>n===2),'弹簧钢丝端面未封闭')
 assert(areas.every(a=>a>.0005),'两端都需要贴住座面，不能只靠单点接触')
 assert(vertices.every(v=>Math.hypot(v.y,v.z)>.052),'弹簧与中心杆相交')
}
// Enable texture planes to check the face-on sightline at equal masses.
// A stationary centre of mass puts the pointer directly below "100".
globalThis.document={createElement:()=>({
 getContext(){return {fillText:t=>{this.text=t}}}
})}
try{
 const {root}=lab.create([0,0,0,0,0,0])
 root.updateMatrixWorld(true)
 const pointer=root.getObjectByName('center-of-mass')
 const marks=root.children.filter(o=>/^\d+$/.test(o.material?.map?.image?.text))
 assert.equal(marks.length,11)
 const top=bounds(pointer).max.y
 for(const mark of marks)assert(top<bounds(mark).min.y,'质心指针挡住轨道刻度数字')
 const hundred=marks.find(o=>o.material.map.image.text==='100')
 near(pointer.position.x,hundred.position.x)
 const eye=new T.Vector3(pointer.position.x,bounds(hundred).min.y+.025,3)
 const ray=new T.Raycaster(eye,new T.Vector3(0,0,-1))
 assert.equal(ray.intersectObject(root)[0].object,hundred)
 dispose(root)
}finally{delete globalThis.document}
for(const values of layouts){
 assert.ok(valid(values))
 const model=lab.create(values), run=collision(values)
 const {root,duration,update}=model
 const carts=[0,1].map(i=>root.getObjectByName('cart-'+i))
 const heads=[0,1].map(i=>root.getObjectByName('bumper-'+i))
 const pointer=root.getObjectByName('center-of-mass')
 for(const i of [0,1]){
  assert.equal(carts[i].userData.slot,i)
  assert.equal(heads[i].userData.slot,2+i)
  assert.equal(carts[i].getObjectByName('velocity-'+i).userData.slot,4+i)
  assert.equal(carts[i].children.filter(o=>o.name==='weight').length,values[i])
  if(!values[2+i])closedSpring(heads[i].getObjectByName('碰头弹簧'))
 }
 for(const t of [0,.1,...(run.hit?[run.impact-.001,run.impact,run.impact+.5]:[]),duration,1e5,0]){
  update(t)
  root.updateMatrixWorld(true)
  const {x,center}=run.at(t)
  const box=bounds(root)
  assert.ok(box.min.x>=-4&&box.max.x<=4)
  assert.ok(box.min.y>=-2.45&&box.max.y<=2.45)
  assert.ok(box.min.z>=-2.1&&box.max.z<=2.1)
  const gap=bounds(heads[1]).min.x-bounds(heads[0]).max.x
  assert.ok(bounds(carts[0]).max.x<=bounds(carts[1]).min.x+1e-7)
  near(gap,x[1]-x[0]-1.92,1e-7)
  if(t===run.impact)near(gap,0,1e-7)
  near(pointer.position.x,center)
  for(const i of [0,1]){
   near(carts[i].position.x,x[i])
   near(carts[i].getObjectByName('wheel').rotation.z,-x[i]/.215)
   if(!values[2+i]){
    const seat=r=>bounds(heads[i].children.find(o=>o.geometry?.parameters?.radiusTop===r))
    const coil=bounds(heads[i].getObjectByName('碰头弹簧'))
    near(coil.min.x,seat(i?.18:.152).max.x,1e-7)
    near(coil.max.x,seat(i?.152:.18).min.x,1e-7)
   }
  }
 }
 dispose(root)
}
console.log('碰撞与动量通过 '+cases+' 组物理计算、'+layouts.length+' 组三维间隙与回放、'+investigations.length+' 项对照探究检查。')
