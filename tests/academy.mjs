// Direct numerical checks, all slider combinations, interactive scene boundaries.
import assert from 'node:assert/strict'
import {catalog,sources,normalize} from '../src/courses.js'
import {academyCalc as calc} from '../src/academy.js'
import {academyModels,coasterTrack} from '../src/academy-models.js'
import {academyMissions} from '../src/academy-missions.js'
import {makeKit,dispose} from '../src/primitives.js'
import * as T from 'three'

const {PI,abs,hypot}=Math
const near=(a,b,eps=1e-8)=>assert.ok(abs(a-b)<eps*Math.max(1,abs(a),abs(b)),a+' ≠ '+b)
const solutions={
 spherecut:[5,3],dotproduct:[4,120],argand:[2,90],centripetal:[4,6],coaster:[7,2],standing:[1.5,3],
 helix:[4,4],tangentplane:[1,-1],doubleint:[3,2],eigen:[1,3],cyclotron:[-1,4],inertia:[1.5,3]
}
const checks={
 spherecut:({r,area},R,d)=>{
  near(hypot(r,d),R);near(area,PI*r*r)
  assert.ok(r>0&&r<=R)
 },
 dotproduct:({projection:p,height:h,dot},b,angle)=>{
  near(hypot(p,h),b);near(Math.atan2(h,p)*180/PI,angle)
  // Polarization identity, using the length of the side between the two tips.
  near((9+b*b-hypot(p-3,h)**2)/2,dot)
 },
 argand:({x,y,modulus,arg},k,t)=>{
  // Divide by the original complex number 1+i and recover the multiplier.
  near(hypot(x,y),modulus)
  near((x+y)/2,k*Math.cos(PI*t/180));near((y-x)/2,k*Math.sin(PI*t/180))
  assert.ok(arg>=0&&arg<360)
  near(x,modulus*Math.cos(PI*arg/180));near(y,modulus*Math.sin(PI*arg/180))
 },
 centripetal:({acc,omega,period},r,v)=>{
  near(omega*period,2*PI);near(v*period,2*PI*r)
  const h=1e-5
  near(acc,v*Math.sin(h*omega)/h)
 },
 coaster:({drop,g,speed,energy,checkX},H,h)=>{
  near(H*checkX**2/81,h);near(g,9.8);near(drop+h,H)
  near(g*h+energy,g*H);near(speed**2/2,energy)
  const {duration,position}=coasterTrack(H)
  near(position(0)[0],-9);near(position(.5)[1],0);near(position(1)[0],9)
  // Independent finite-speed estimate along the moving cart.
  for(const t of [.1,.37,.5,.71,.93]){
   const [x,y]=position(t),dt=.002
   const [x0,y0]=position(t-dt),[x1,y1]=position(t+dt)
   near(y,H*x*x/81)
   const speed=hypot(x1-x0,y1-y0)/(2*dt*duration)
   near(g*y+speed**2/2,g*H,8e-4)
  }
 },
 standing:({frequency,wavelength,nodes,shape},L,n)=>{
  assert.equal(nodes,n+1);near(frequency*wavelength,60)
  for(let i=0;i<=n;i++){
   near(shape(L*i/n),0)
   if(i<n)near(shape((i+.5)*wavelength/2),(-1)**i)
  }
 },
 helix:({point,plan,length},R,H)=>{
  near(plan,2*PI*R)
  const start=point(0),end=point(2*PI)
  near(start[0],end[0]);near(start[1],end[1]);near(end[2]-start[2],H)
  // Approximate the actual 3D path by 4096 chords.
  let previous=start,sum=0
  for(let i=1;i<=4096;i++){
   const p=point(i*2*PI/4096)
   near(hypot(p[0],p[1]),R);near(p[2],i*H/4096)
   sum+=hypot(...p.map((x,j)=>x-previous[j]));previous=p
  }
  near(sum,length,2e-7)
 },
 tangentplane:({z,height,plane},a,b)=>{
  near(z,height(a,b));near(z,plane(a,b))
  for(const [dx,dy] of [[.125,0],[0,-.25],[.43,-.33]]){
   near(plane(a+dx,b+dy),z+a*dx+b*dy)
   near(height(a+dx,b+dy)-plane(a+dx,b+dy),(dx**2+dy**2)/2)
  }
 },
 doubleint:({volume,base,height},a,b)=>{
  near(base,a*b)
  let sum=0
  for(let x=0;x<a;x++)for(let y=0;y<b;y++)sum+=height(x+.5,y+.5)
  near(sum,volume)
 },
 eigen:({x,y,difference,matches},b,l)=>{
  const A=new T.Matrix3().set(2,1,0,1,2,0,0,0,1)
  const v=new T.Vector3(1,b,0),Av=v.clone().applyMatrix3(A)
  near(x,Av.x);near(y,Av.y);near(difference,Av.distanceTo(v.multiplyScalar(l)))
  assert.equal(matches,b===1&&l===3||b===-1&&l===1)
 },
 cyclotron:({sign,v,ratio,B,omega,r,period},s,field)=>{
  assert.equal(sign,s);near(B,field/100);near(omega*period,2*PI)
  near(v*period,2*PI*r)
  const magnetic=new T.Vector3(0,-s*v,0).cross(new T.Vector3(0,0,B)).multiplyScalar(s*ratio)
  near(magnetic.x,-v*v/r);near(magnetic.y,0);near(magnetic.z,0)
 },
 inertia:({I,energy},r,m)=>{
  near(I,2*m*r*r);near(energy,2*.5*m*(3*r)**2)
  near(.5*I*9,energy)
 }
}
const keys=Object.keys(solutions).sort()
for(const mod of [checks,calc,academyModels,academyMissions])assert.deepEqual(Object.keys(mod).sort(),keys)
let vectors=0,frames=0,models=0
for(const id of keys){
 const lessons=catalog.filter(c=>c.id===id),d=lessons[0],m=academyMissions[id]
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
  academyModels[id](k,v,step);models++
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
    if(node.geometry&&(!t||id==="standing"))for(const a of Object.values(node.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
   })
   const bounds=new T.Box3().setFromObject(k.root,true)
   assert.ok(bounds.min.y>-2.35&&bounds.max.y<2.4&&bounds.min.x>-3.65&&bounds.max.x<3.65&&bounds.min.z>-3.2&&bounds.max.z<3.2,id+' '+JSON.stringify(bounds))
   frames++
  }
  dispose(k.root)
 }
}
console.log('高中大学专题挑战与三维验证通过',{lessons:keys.length,vectors,models,frames})

