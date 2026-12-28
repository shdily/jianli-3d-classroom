// node tests/free-college.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,modes} from '../src/free/college.js'
import {dispose} from '../src/primitives.js'

const near=(actual,expected,tolerance=1e-10)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' ≠ '+expected)
const all=lab.slots.reduce((rows,s)=>rows.flatMap(row=>s.options.map((_,i)=>[...row,i])),[[]])
assert.equal(all.length,7168)
assert.match(lab.source[1],/^https:\/\/web\.mit\.edu\//)
assert.equal(lab.solve([0,0,0,0,0,0]).headline,'两车没有回复力')
assert.equal(lab.solve([0,3,0,1,0,5]).headline,'弹簧都处于原长')
assert.match(lab.solve([1,1,1,1,1,1]).detail,/4\.28 s/)
assert.deepEqual(lab.solve([1,1,1,1,1,1]).readings.map(r=>r[1]),['0.520 Hz','0.637 Hz','18.00 mJ'])

for(const row of all){
 const [i,j,l,c,r,start]=row
 const m=.5+i*.25,n=.5+j*.25,k=8*l,g=[0,2,6,12][c],h=8*r
 const {slow,fast,energy,at}=modes(row)
 const result=lab.solve(row)
 assert.ok(result.headline&&result.detail&&result.readings.length===3)
 assert.doesNotMatch(JSON.stringify(result),/NaN|Infinity|undefined/)
 assert.ok(fast>=slow&&slow>=0)
 // Both eigenfrequencies must satisfy the force determinant, including zero modes.
 for(const w of [slow,fast])near((k+g-m*w*w)*(h+g-n*w*w),g*g)
 const [x,y]=at(0)
 if(start<5){
  const [a,b]=[[0,0],[.06,0],[0,-.06],[.06,.06],[.06,-.06]][start]
  near(x,a);near(y,b)
 }else{
  near(Math.max(Math.abs(x),Math.abs(y)),.06)
  const w=start===5?slow:fast
  for(const t of [.37,7.13]){
   const [X,Y]=at(t)
   near(X,x*Math.cos(w*t));near(Y,y*Math.cos(w*t))
  }
 }
 const potential=(X,Y)=>(k*X*X+h*Y*Y+g*(Y-X)**2)/2
 near(energy,potential(x,y))
 // Mass-weighted modal rotation gives a bound for every time, including
 // between samples. The connected faces are 1.59, 1.60 and 1.59 apart.
 const radius=Math.sqrt(m*x*x+n*y*y)
 assert.ok(1.59-8*radius/Math.sqrt(Math.min(m,n))>.68)
 assert.ok(1.60-8*radius*Math.sqrt(1/m+1/n)>.53)
 for(const t of [0,.137,1.3907,8.333]){
  const dt=.0001,[X,Y]=at(t),[a,b]=at(t-dt),[A,B]=at(t+dt)
  const vx=(A-a)/(2*dt),vy=(B-b)/(2*dt)
  near(m*(A-2*X+a)/(dt*dt),-k*X+g*(Y-X),.000002)
  near(n*(B-2*Y+b)/(dt*dt),-h*Y-g*(Y-X),.000002)
  near(potential(X,Y)+(m*vx*vx+n*vy*vy)/2,energy,1e-7)
  if(!g){
   near(X,x*Math.cos(Math.sqrt(k/m)*t));near(Y,y*Math.cos(Math.sqrt(h/n)*t))
  }
  if(!k&&!h)near(m*X+n*Y,m*x+n*y)
 }
}

const scenes=[...lab.presets.map(p=>p.values),[0,0,0,0,0,0],[0,0,3,3,3,4],[0,3,3,3,1,4],[3,0,0,1,3,5],[3,3,3,3,3,6]]
// This mass ratio and release bring the thick centre spring close to
// its minimum possible span at 23.321 s.
scenes.push([3,0,2,3,0,4])
let shortest=Infinity
function checkClips(link,index,from,to,seats){
 const clips=link.getObjectByName('簧端固定片'+index),wire=link.children[0]
 const position=wire.geometry.attributes.position
 const point=j=>new T.Vector3().fromBufferAttribute(position,j).applyMatrix4(wire.matrixWorld)
 clips.geometry.computeBoundingBox()
 const boxes=[]
 for(const i of [0,1]){
  const transform=new T.Matrix4()
  clips.getMatrixAt(i,transform)
  const world=transform.premultiply(clips.matrixWorld)
  const b=clips.geometry.boundingBox.clone().applyMatrix4(world)
  boxes.push(b)
  const d=i?-1:1,x=i?to:from
  near(i?b.max.x:b.min.x,x,3e-7)
  near(b.max.x-b.min.x,.055,3e-7)
  // Both the tangent cut end and a patch of the round mounting plate
  // must bear on the lug, including after a seek back to the beginning.
  const base=new T.Vector3(.012,.11,-.016).applyMatrix4(world)
  const contact=new T.Raycaster(base,new T.Vector3(-d,0,0)).intersectObject(seats[i],true)[0]
  near(contact.point.x,x,3e-7)
  const n=i?position.count-12:0,centre=point(n).lerp(point(n+6),.5)
  const endRay=new T.Raycaster(centre.clone().add(new T.Vector3(0,-.002,d*.008)),new T.Vector3(0,0,-d))
  near(endRay.intersectObject(clips)[0].point.z,centre.z,3e-7)
 }
 // Conservative bounds for every segment except those touching a lug.
 const last=new T.Box3(),v=new T.Vector3()
 for(let j=1;j<position.count/12-1;j++){
  const ring=new T.Box3()
  for(let l=0;l<12;l++)ring.expandByPoint(v.fromBufferAttribute(position,j*12+l).applyMatrix4(wire.matrixWorld))
  if(j>1)for(const b of boxes)assert(!b.intersectsBox(last.clone().union(ring)),'相邻簧圈擦到固定片')
  last.copy(ring)
 }
 if(index===1)shortest=Math.min(shortest,to-from)
}
for(const values of scenes){
 const {root,update}=lab.create(values),{at}=modes(values)
 const left=root.getObjectByName('左车'),right=root.getObjectByName('右车')
 const screen=root.getObjectByName('位移记录屏')
 const dots=screen.children.filter(o=>o.geometry?.type==='SphereGeometry')
 assert.equal(dots.length,2)
 const slots=new Set()
 const supports=root.children.filter(o=>o.name==='端簧座')
 const seats=[[supports[0],left],[left,right],[right,supports[1]]]
 root.traverse(o=>{if(o.userData.slot!==undefined)slots.add(o.userData.slot)})
 assert.deepEqual(slots,new Set([0,1,2,3,4,5]))
 for(const t of [0,.61,4.28,10,16,1300.2,0]){
  update(t)
  const [x,y]=at(t)
  near(left.position.x,-1.32+8*x);near(right.position.x,1.32+8*y)
  near(dots[0].position.y,.4+x/.3);near(dots[1].position.y,-.4+y/.3)
  const faces=[[-3.43,left.position.x-.52],[left.position.x+.52,right.position.x-.52],[right.position.x+.52,3.43]]
  faces.forEach(([from,to],i)=>{
   const spring=root.getObjectByName('弹簧'+i)
   assert.equal(Boolean(spring),values[i+2]!==0)
   assert.ok(to-from>.53)
   if(!spring)return
   assert.equal(spring.userData.slot,i+2)
   near(spring.position.x,from);near(spring.position.x+1.35*spring.scale.x,to)
   root.updateMatrixWorld(true)
   checkClips(spring,i,from,to,seats[i])
  })
  const bounds=new T.Box3().setFromObject(root,true)
  assert.ok(new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1)).containsBox(bounds))
 }
 update(23.321);root.updateMatrixWorld(true)
 const link=root.getObjectByName('弹簧1')
 if(link)checkClips(link,1,left.position.x+.52,right.position.x-.52,seats[1])
 dispose(root)
}
assert(shortest>.53&&shortest<.539)
console.log('大学耦合振子通过',all.length,'组动力学校验，',scenes.length,'种三维装配与回放校验')
