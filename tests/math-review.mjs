import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {catalog,wheelHeight} from '../src/library.js'
import {wheel} from '../src/wheel.js'
import {makeKit,dispose} from '../src/primitives.js'
import {calculations} from '../src/college.js'
import {academyCalc} from '../src/academy.js'
import {registered,conditions,verifyCourse,verifyGuide} from '../scripts/quality.mjs'

const {sin,cos,abs,PI}=Math,tau=2*PI
const near=(a,b,eps=1e-7)=>assert.ok(abs(a-b)<eps,`${a} ≠ ${b}`)
const guides=await registered('guides','guides')
const lessons=catalog.filter(c=>c.subject==='数学')
let vectors=0,frames=0
const scalar=(x,n=2)=>+x.toFixed(n)
function wheelFrame(k,step,u,[radius,period]){
 const times=[0,period/4,3*period/4,period,90]
 const t=times[step]+u*(times[step+1]-times[step])
 const theta=t*tau/period,h=10+radius*sin(theta)
 const x=.012+(3.95-.012)*t/90,y=.16+.225*(h-10)
 const node=name=>k.root.getObjectByName(name)
 const point=node('sine-live'),cabin=node('observed-cabin'),link=node('sine-link')
 k.ticks.forEach(f=>f(u));k.root.updateMatrixWorld(true)
 near(wheelHeight(radius,period,t),h)
 near(point.position.x,x);near(point.position.y,y)
 const cabinTip=cabin.localToWorld(new Vector3(0,0,.388))
 near(cabinTip.x,-2.19+.225*radius*cos(theta));near(cabinTip.y,y)
 near(cabin.localToWorld(new Vector3(0,1,0)).x,cabinTip.x)
 near(link.localToWorld(new Vector3(0,-.5,0)).distanceTo(cabinTip),0)
 near(link.localToWorld(new Vector3(0,.5,0)).distanceTo(point.position),0)
 // Dragging an already selected point must not switch to a different cycle.
 for(const [handle,p] of [[cabin,cabinTip],[point,point.position]]){
  const {project}=k.controls.get(handle)
  near(project.planeZ,p.z);near(project(p.x,p.y).seek,step+u)
 }
 const label=k.labels.find(l=>l.anchor.parent===point).text
 const [time,height]=label.match(/[\d.]+/g).map(Number)
 near(time,scalar(t,3));near(height,scalar(h))
 if(abs(height-h)>1e-9)assert.ok(label.includes('≈'+height+' m'))
 // Each cross-section has eight vertices and contributes 8 × 2 triangles.
 // Check the exact endpoint AND the ring behind it after skipping backwards.
 const {attributes,drawRange,index}=node('sine-trace').geometry
 const end=drawRange.count/48,pos=attributes.position
 assert.equal(end,Math.ceil(t*8))
 assert.ok(drawRange.count<=index.count)
 function ring(i,at){
  const p=new Vector3()
  for(let j=0;j<8;j++)p.add(new Vector3().fromBufferAttribute(pos,i*8+j))
  p.multiplyScalar(1/8)
  near(p.x,.012+(3.95-.012)*at/90,1e-6)
  near(p.y,.16+.225*radius*sin(at*tau/period),1e-6)
  near(p.z,.24)
 }
 ring(end,t)
 if(end)ring(end-1,(end-1)/8)
 frames++
}
for(const c of lessons){
 const id=c.id
 vectors+=verifyCourse(c).states
 verifyGuide(c,guides[id])
 for(const v of conditions(c)){
  const [a,b]=v,{question,steps}=c.build(v)
  const formula=steps.map(s=>s.formula)
  assert.doesNotMatch([question,...steps.flatMap(s=>[s.body,s.formula])].join(' '),/\.\d{7}|[+×−] *[-−]/,id+' '+v)
  if(id==='array'){
   assert.deepEqual(formula[1].split(' + ').map(Number),Array(a).fill(b))
   assert.equal(formula[2],a+' × '+b+' = '+a*b)
   assert.equal(formula[3],b+' × '+a+' = '+b*a)
  }else if(id==='fraction'){
   assert.ok(formula[2].includes(b+'/'+a))
   assert.equal(formula[3],b+'/'+a+' + '+(a-b)+'/'+a+' = 1')
   if(a===b)assert.match(steps[3].body,/剩下 0 份/)
  }else if(id==='sine'){
   near(wheelHeight(a,b,b/4),10+a);near(wheelHeight(a,b,b*.75),10-a)
   near(wheelHeight(a,b,b),10)
   for(let step=0;step<4;step++){
    const k=makeKit();k.glow=()=>{}
    wheel(k,v,step)
    for(const u of [0,.001,.0625,.1234567,.25,.5,.754,.99999,1,.333,.113,.9,.90001,.003,0])wheelFrame(k,step,u,v)
    const project=k.controls.get(k.root.getObjectByName('sine-live')).project
    near(project(-1).seek,0);near(project(5).seek,4)
    dispose(k.root)
   }
  }else if(id==='derivative'){
   for(const h of [b,-b]){
    const {secant,slope}=calculations.derivative(a,h)
    near(secant,((a+h)**2-a**2)/h)
    near(slope,((a+h)**2-(a-h)**2)/(2*h))
   }
   assert.equal(formula[3].split(' = ').at(-1),String(2*a))
  }else if(id==='disks'){
   const {sum,exact}=calculations.disks(a,b)
   let upper=0
   for(let i=1;i<=b;i++)upper+=PI*(i*a/b/2)**2*a/b
   near(sum,upper);near(exact,PI*(a/2)**2*a/3)
   assert.ok(sum>exact&&calculations.disks(a,2*b).sum<sum)
  }else if(id==='tangentplane'){
   const {height,plane}=academyCalc.tangentplane(a,b)
   for(const dx of [-.125,0,.5])for(const dy of [-.375,0,.25]){
    const diff=height(a+dx,b+dy)-plane(a+dx,b+dy)
    near(diff,(dx**2+dy**2)/2)
    assert.equal(diff===0,dx===0&&dy===0)
   }
  }else if(id==='doubleint'){
   const {height,volume}=academyCalc.doubleint(a,b)
   let total=0
   for(let i=0;i<7;i++)for(let j=0;j<5;j++)total+=height(a*(i+.5)/7,b*(j+.5)/5)*a*b/35
   near(total,volume)
  }
 }
}
console.log('数学课程与正弦轨迹核对通过',{lessons:lessons.length,vectors,wheelFrames:frames})
