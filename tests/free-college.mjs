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
for(const values of scenes){
 const {root,update}=lab.create(values),{at}=modes(values)
 const left=root.getObjectByName('左车'),right=root.getObjectByName('右车')
 const screen=root.getObjectByName('位移记录屏')
 const dots=screen.children.filter(o=>o.geometry?.type==='SphereGeometry')
 assert.equal(dots.length,2)
 const slots=new Set()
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
  })
  const bounds=new T.Box3().setFromObject(root,true)
  assert.ok(new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1)).containsBox(bounds))
 }
 dispose(root)
}
console.log('大学耦合振子通过',all.length,'组动力学校验，',scenes.length,'种三维装配与回放校验')
