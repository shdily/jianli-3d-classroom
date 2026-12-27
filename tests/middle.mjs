import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize} from '../src/courses.js'
import {middleModels} from '../src/foundations-middle.js'
import {foundationsMissions} from '../src/foundations-missions.js'
import {makeKit,dispose} from '../src/primitives.js'
import {guides} from '../src/guides/middle.js'

const {PI,abs,sin,cos,hypot}=Math,near=(a,b=0,tol=1e-6)=>assert(abs(a-b)<tol,a+' ≠ '+b)
const dist=(u,v=[0,0])=>hypot(u[0]-v[0],u[1]-v[1])
const sub=(u,v)=>u.map((x,i)=>x-v[i])
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]
const triangleArea=([A,B,C])=>abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))/2
const readPoints=o=>{
 const a=o.geometry.attributes.position
 return Array.from({length:a.count},(_,i)=>[a.getX(i),a.getY(i)])
}
const origin=new T.Vector3(),matrix=new T.Matrix4(),reports={}
let models=0,vectors=0,frames=0
function fits(k,id,nodes){
 const [a,b,z]=k.pose,camera=new T.PerspectiveCamera()
 camera.position.set(14.7*sin(a)*cos(b),14.7*sin(b),14.7*cos(a)*cos(b))
 camera.lookAt(0,0,0);camera.updateMatrixWorld(true)
 let peak=0
 for(const n of nodes){
  if(!n.geometry||!n.visible)continue
  const points=n.geometry.attributes.position
  matrix.multiplyMatrices(camera.matrixWorldInverse,n.matrixWorld)
  for(let j=0;j<points.count;j++){
   origin.fromBufferAttribute(points,j).applyMatrix4(matrix)
   peak=Math.max(peak,Math.max(abs(origin.x)/4.25,abs(origin.y)/2.46)*z*14.7/(-origin.z))
  }
 }
 assert(peak<1,id+' projection '+peak)
 reports[id]=Math.max(reports[id]||0,peak)
}
for(const [id,build] of Object.entries(middleModels)){
 const d=catalog.find(c=>c.id===id),mission=foundationsMissions[id],guide=guides[id]
 const all=d.params.reduce((list,p)=>list.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>[...v,p.min+i*p.step])),[[]])
 assert.equal(all.filter(mission.test).length,1)
 assert(!mission.test(d.params.map(p=>p.value)))
 assert(guide.terms.length>=3&&guide.terms.every(([,def,i])=>def&&i>=0&&i<=3))
 assert(guide.why.length>=60&&guide.why.length<=140,id+' '+guide.why.length)
 const [v1,v2]=guide.compare
 assert.deepEqual(normalize(d,v1),v1);assert.deepEqual(normalize(d,v2),v2)
 assert.equal(v1.filter((v,i)=>v!==v2[i]).length,1)
 for(const v of all){
  vectors++
  const [a,b,c]=v
  for(let step=0;step<4;step++){
   const k=makeKit(),nodes=[]
   build(k,v,step)
   models++
   k.root.traverse(o=>nodes.push(o))
   const named=name=>nodes.filter(o=>o.name===name)
   assert(k.labels.length>=2&&k.labels.length<=4&&k.controls.size&&k.ticks.length)
   for(const [o,m] of k.controls){
    assert(o.parent)
    for(const [x,y] of [[-10,-10],[0,0],[.142,.471],[9,8]]){
     const values=[...v]
     if(m.project)Object.assign(values,m.project(x,y))
     else values[m.index]=m.value
     values.forEach((val,i)=>near(normalize(d,values)[i],val))
    }
   }
   if(id==='equation'){
    assert.equal(named('box').length,step===2?1:2)
    const groups=named('unit')
    assert.equal(groups.filter(o=>o.userData.sign<0).length,step===2?0:3)
    assert.equal(groups.filter(o=>o.userData.sign>0).length,step===2?(a-3)/2:a)
    assert.equal(named('beam')[0].userData.delta,step===0||step===3?2*b+3-a:0)
   }else if(id==='triangle'){
    const [A,B,C]=readPoints(named('triangle')[0])
    near(Math.atan2(C[1]-A[1],C[0]-A[0]),a*PI/180)
    near(Math.atan2(C[1]-B[1],B[0]-C[0]),b*PI/180)
    near(named('sector').reduce((n,o)=>n+o.userData.span,0),PI)
   }else if(id==='system'){
    const {origin,s}=named('plotter')[0].userData
    for(const [key,sign] of [['sum',1],['difference',-1]])for(const node of named(key)){
     const {p,q}=node.userData
     for(const tip of [p,q]){
      const [x,y]=sub(tip,origin)
      near((x+sign*y)/s,sign===1?a:b)
     }
    }
    if(step){
     const o=named('intersection')[0],{x,y}=o.userData
     near(x+y,a);near(x-y,b)
     const changed=k.controls.get(o).project(...o.position.toArray())
     near(changed[0],a);near(changed[1],b)
    }
   }else if(id==='similar'){
    const [small,big]=['original','enlarged'].map(s=>named(s)[0].userData)
    near(triangleArea(small.points)/small.unit**2,a*b/2)
    near(triangleArea(big.points)/triangleArea(small.points),c*c)
    assert.equal(named('tile').length,step<2?0:c*c)
    for(const tile of named('tile'))near(triangleArea(readPoints(tile.children[0])),triangleArea(small.points),1e-5)
   }else if(id==='inverse'){
    const {origin,s}=named('plotter')[0].userData
    const [A,B,C,D]=readPoints(named('rectangle')[0])
    near(dist(A,B)*dist(A,D)/s**2,a,1e-5)
    near(dist(A,B)/s,b)
    near(k.controls.get(named('point')[0]).project(...C)[1],b)
    assert.equal(named('hyperbola').length,step<2?0:step-1)
    for(const {userData:{curve,sign}} of named('hyperbola'))for(const v of curve){
     const [x,y]=sub(v,origin)
     near(x*y/(s*s),a);assert.equal(Math.sign(x),sign)
    }
   }else if(id==='tangent'){
    const {P,Q,R,s,unit}=named('disk')[0].userData
    near(dist(P)/s,a);near(dist(Q,P)/s,2)
    near(dist(Q)**2/s**2,a*a+4);near(dot(P,unit))
    near(k.controls.get(named('contact')[0]).project(...P)[1],b)
    if(step===3){
     const {S,F}=named('secant')[0].userData
     near(dist(S),R);near(dot(F,sub(P,S)));assert(dist(F)<R&&dist(S,P)>0)
    }
   }
   for(const t of [0,.249,.5,.84,1]){
    k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true);frames++
    assert(nodes.every(o=>o.matrixWorld.elements.every(Number.isFinite)))
    if(id==='equation'){
     const beam=named('beam')[0]
     near(Math.sign(beam.rotation.z),Math.sign(beam.userData.delta))
     for(const tray of named('pan'))near(beam.rotation.z+tray.rotation.z)
    }
    if(id==='triangle'&&(step===3||step===2&&t===1)){
     const [p,q,r]=named('sector')
     near(p.position.distanceTo(r.position));near(q.position.distanceTo(r.position))
     const start=o=>o.rotation.z+o.userData.start
     near(start(p),PI)
     near(start(p)+p.userData.span,start(r))
     near(start(r)+r.userData.span,start(q)+2*PI)
     near(start(q)+q.userData.span,0)
    }
    fits(k,id,nodes)
   }
   dispose(k.root)
  }
 }
}
console.log('middle passed',{models,vectors,frames,reports})

