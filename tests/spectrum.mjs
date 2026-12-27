import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize,sources} from '../src/courses.js'
import {lawDistance,arithmeticValue,hyperPoint,spinState,beatState} from '../src/spectrum.js'
import {spectrumMissions} from '../src/spectrum-missions.js'
import {spectrumModels} from '../src/spectrum-models.js'
import {guides} from '../src/guides/spectrum.js'
import {makeKit,dispose} from '../src/primitives.js'
const {sin,cos,abs,PI,hypot,log10}=Math
const near=(x,y=0,e=1e-6)=>assert(abs(x-y)<e,x+' ≠ '+y)
const counts={},projected={},solutions={
 squarelaw:[5,3],inscribed:[140,0],expo:[3,6],logscale:[7,6],sinerule:[70,60],
 arithmetic:[7,2],hyperbola:[3,5],spinmoment:[.5,3],rolling:[.6,3],beats:[223,226]
}
let parameters=0,models=0,frames=0
const v3=new T.Vector3(),matrix=new T.Matrix4()
function fit(k,id,nodes){
 const [a,b,z]=k.pose,cam=new T.PerspectiveCamera()
 cam.position.set(14.7*sin(a)*cos(b),14.7*sin(b),14.7*cos(a)*cos(b))
 cam.lookAt(0,0,0);cam.updateMatrixWorld(true)
 let high=0
 for(const o of nodes)if(o.geometry&&o.visible){
  const attr=o.geometry.attributes.position
  matrix.multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld)
  for(let i=0;i<attr.count;i++){
   v3.fromBufferAttribute(attr,i).applyMatrix4(matrix)
   high=Math.max(high,Math.max(abs(v3.x)/4.25,abs(v3.y)/2.46)*z*14.7/-v3.z)
  }
 }
 assert(high<1,id+' exceeds framing '+high)
 projected[id]=Math.max(high,projected[id]||0)
}
function dist(a,b){return hypot(...a.map((x,i)=>x-b[i]))}
function angle(p,q,v){
 const u=new T.Vector3(...p).sub(new T.Vector3(...q)),w=new T.Vector3(...v).sub(new T.Vector3(...q))
 return u.angleTo(w)
}
assert.deepEqual(Object.keys(guides),Object.keys(spectrumModels))
assert.deepEqual(Object.keys(solutions),Object.keys(spectrumMissions))
for(const [id,build] of Object.entries(spectrumModels)){
 const d=catalog.find(c=>c.id===id),m=spectrumMissions[id],guide=guides[id]
 const domain=d.params.reduce((all,p)=>all.flatMap(v=>Array.from({length:1+Math.round((p.max-p.min)/p.step)},(_,i)=>[...v,+(p.min+i*p.step).toFixed(8)])),[[]])
 assert.deepEqual(domain.filter(m.test),[solutions[id]])
 assert(!m.test(d.params.map(p=>p.value)))
 counts[id]=domain.length
 assert(sources[d.ref][1].startsWith('https://'))
 assert.equal(d.quiz[1].length,3)
 assert(d.quiz[1][d.quiz[2]]&&d.quiz[3])
 const [u,w]=guide.compare
 assert.deepEqual(normalize(d,u),u)
 assert.deepEqual(normalize(d,w),w)
 assert.equal(u.filter((x,i)=>x!==w[i]).length,1)
 assert(guide.why.length>=60&&guide.why.length<=140,id+' guide '+guide.why.length)
 assert(guide.terms.length>=3&&guide.terms.every(([name,desc,step])=>name&&desc&&Number.isInteger(step)&&step>=0&&step<4))
 assert(typeof guide.check[1]==='boolean'&&guide.check[2]&&guide.apply[1])
 for(const v of domain){
  parameters++
  const [a,b]=v
  assert.equal(d.build(v).steps.length,4)
  assert(!/(NaN|undefined|Infinity)/.test(JSON.stringify(d.build(v))))
  if(id==='arithmetic'){
   const terms=Array.from({length:a},(_,i)=>2+b*i)
   assert.deepEqual(arithmeticValue(a,b),{last:terms.at(-1),sum:terms.reduce((s,z)=>s+z)})
  }
  for(let step=0;step<4;step++){
   const k=makeKit(),nodes=[]
   build(k,v,step)
   models++;k.root.traverse(o=>nodes.push(o))
   const all=key=>nodes.filter(o=>o.name===key),one=key=>all(key)[0]
   assert(k.labels.length>=2&&k.labels.length<=4)
   assert(k.controls.size&&k.ticks.length,id)
   for(const [o,m] of k.controls){
    assert(o.parent)
    for(const [x,y] of [[-9,-6],[.05,.36],[0,0],[7,5]]){
     const vals=[...v]
     if(m.project)Object.assign(vals,m.project(x,y))
     else vals[m.index]=m.value
     vals.forEach((n,i)=>near(n,normalize(d,vals)[i]))
    }
   }
   if(id==='squarelaw'){
    assert.equal(all('tile').length,4)
    assert.equal(all('tile').map(o=>o.userData.width*o.userData.height).reduce((x,y)=>x+y),(a+b)**2)
   }
   if(id==='inscribed'){
    const {A,B,P}=one('arc').userData
    near(dist(A,[0,0,0]),dist(B,[0,0,0]));near(dist(P,[0,0,0]),dist(A,[0,0,0]))
    near(angle(A,P,B),a*PI/360)
    near(Math.atan2(-P[0],P[1]),b*PI/180)
    near(all('wedge')[1].userData.span,angle(A,P,B))
    near(all('wedge')[0].userData.span,angle(A,[0,0,0],B))
   }
   if(id==='expo'){
    const samples=all('sample').map(o=>o.userData.h)
    assert.equal(samples.length,7)
    near(samples[b]/samples[0],2**(b/a))
    for(let j=0;j+a<=6;j++)near(samples[j+a]/samples[j],2)
    const reading=one('reading')
    near(k.controls.get(reading).project(reading.position.x)[1],b)
   }
   if(id==='sinerule'){
    const {a:A,b:B,c:C,unit}=one('survey').userData
    near(angle(B,A,C)*180/PI,b);near(angle(A,B,C)*180/PI,60)
    near(dist(A,B)/unit,a);near(dist(A,C)/unit,lawDistance(a,b))
   }
   if(id==='arithmetic'){
    const cols=all('column')
    assert.equal(cols.length,a*(step?2:1))
    for(const col of cols){
     const {i,count,layer,unit,base}=col.userData
     near(count,2+(layer?a-i-1:i)*b)
     if(!layer)near(col.position.y,base)
     assert(unit>0)
    }
   }
   for(const t of [0,.19,.5,.822,1]){
    k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true);frames++
    assert(nodes.every(o=>o.matrixWorld.elements.every(Number.isFinite)))
    if(id==='logscale'&&(step===3||step===2&&t===1)){
     near(one('slider').position.x,3.061*(log10(a)-1))
     near(one('cursor').position.x,3.061*(log10(a*b)-1))
     near(k.controls.get(one('cursor')).project(one('cursor').position.x)[1],b)
    }
    if(id==='squarelaw'&&(step===0||step===3&&t===1)){
     for(const o of all('tile')){
      const {i,j,u}=o.userData
      near(o.position.x,u*(i?a:-b)/2)
      near(o.position.y,u*(j?a:-b)/2)
     }
    }
    if(id==='arithmetic'&&(step===3||step===2&&t===1)){
     for(const o of all('column')){
      const {count,layer,unit,base}=o.userData
      if(layer)near(o.position.y+unit*count,base+(4+(a-1)*b)*unit)
     }
    }
    if(id==='hyperbola'){
     const marker=one('point'),{s,oy}=marker.userData,x=marker.position.x/s,y=(marker.position.y-oy)/s
     const {x:p,b2}=hyperPoint(a,b,y,step===3?-1:1)
     near(x,p);near(x*x/(a*a)-y*y/b2,1)
     const [l,r]=all('distance').map(o=>o.scale.y/s)
     near(l,hypot(x+b,y));near(r,hypot(x-b,y));near(l-r,(step===3?-2:2)*a)
    }
    if(id==='spinmoment'){
     const u=[0,t/2,(1+t)/2,1][step],state=spinState(a,b,u)
     near(state.I*state.omega,3*b)
     near(state.rotationalEnergy,4.5*b*b/state.I)
     const e=1e-5
     near((spinState(a,b,u+e).angle-spinState(a,b,u-e).angle)/(4*e),state.omega)
     const rotor=one('rotor')
     near(rotor.rotation.y,state.angle+(step===0?(t-1)*b/2:step===3?t*state.omega/2:0))
     for(const w of all('weight'))near(w.position.x,w.userData.sign*state.r*rotor.userData.radius)
    }
    if(id==='rolling'){
     const hub=one('centre'),{s,r,ground}=hub.userData
     near(hub.position.y-r,ground)
     near(r/s,a);near(hub.position.x/s,(t-.5)*b/2)
     near(hub.position.x+b*s/4,-one('wheel').rotation.z*r)
    }
    if(id==='beats'){
     const {wave,envelope,alpha}=beatState(a,b,t)
     near(wave,cos(2*PI*a*t)+cos(2*PI*b*t))
     const sample=one('envelope'),{x0,x1,axis}=sample.userData
     near(sample.position.x,x0+t*(x1-x0));near(sample.position.y,axis+.796*envelope)
     const [l,r]=all('phasor').map(o=>o.rotation.z)
     near(l,-alpha);near(r,alpha)
     near(hypot(cos(l)+cos(r),sin(l)+sin(r)),envelope)
     for(let j=0;j<b-a;j++){
      near(beatState(a,b,j/(b-a)).envelope,2)
      near(beatState(a,b,(j+.5)/(b-a)).envelope,0)
     }
    }
    fit(k,id,nodes)
   }
   dispose(k.root)
  }
 }
}
assert.equal(Object.keys(counts).length,10)
console.log('spectrum passed',{counts,parameters,models,frames,projected})
