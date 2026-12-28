// node tests/fit-life.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {lifeModels} from '../src/life-models.js'

const restore=geometryCanvas(),near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const cost={}
function make(id,values){
 const k=makeKit()
 lifeModels[id](k,values,3)
 let meshes=0,faces=0
 k.root.traverse(o=>{
  if(!o.isMesh)return
  meshes++;faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 })
 cost[id]=[meshes,faces]
 return k
}
function frame(k,t){
 for(const f of k.ticks)f(t)
 k.root.updateMatrixWorld(true)
}
// Exact axis-aligned support of each ellipsoid including the turning tail.
function extent(fish){
 const box=new T.Box3(),m=new T.Matrix4(),center=new T.Vector3(),size=new T.Vector3()
 fish.traverse(o=>{
  if(!o.isMesh)return
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)}
   else m.copy(o.matrixWorld)
   const e=m.elements,r=j=>Math.hypot(e[j],e[j+4],e[j+8])
   size.set(r(0),r(1),r(2));center.setFromMatrixPosition(m)
   box.expandByPoint(center.sub(size));box.expandByPoint(center.addScaledVector(size,2))
  }
 })
 return box
}
let fishGap=Infinity,poreRatio=0,sealGap=Infinity
for(let n=1;n<=7;n++){
 const k=make('diversity',[n,n])
 for(let f=0;f<=48;f++){
  frame(k,f/48)
  for(let i=0;i<3;i++){
   const fish=k.root.getObjectsByProperty('name','fish-'+i)
   assert.equal(fish.length,i===2?4:n)
   const [water,base,cap]=fish[0].parent.children.slice(0,3).map(o=>new T.Box3().setFromObject(o))
   near(water.min.y,base.max.y);assert(water.max.y<cap.min.y)
   const boxes=fish.map(extent)
   for(const [j,b] of boxes.entries()){
    assert(water.containsBox(b))
    for(const c of boxes.slice(0,j))fishGap=Math.min(fishGap,Math.max(b.min.x-c.max.x,c.min.x-b.max.x,b.min.y-c.max.y,c.min.y-b.max.y))
   }
  }
 }
 dispose(k.root)
}
assert(fishGap>0)
for(let v=1;v<=6;v+=.5){
 const k=make('boyle',[v]),get=n=>k.root.getObjectByName(n)
 const piston=get('piston'),gas=get('gas'),plot=get('plot')
 const wall=piston.parent.children.find(o=>o.geometry?.parameters.openEnded)
 const R=wall.geometry.parameters.radiusTop,H=piston.position.y
 near(H,.477*v);near((plot.position.y+1.387)/.00955*v,300)
 const [lower,upper,waist,seal,,,,ring]=piston.children
 near(lower.position.y-lower.geometry.parameters.height/2,0)
 assert(waist.geometry.parameters.openEnded)
 near(upper.position.y-upper.geometry.parameters.height/2,waist.position.y+waist.geometry.parameters.height/2)
 assert(ring.position.y-ring.geometry.parameters.tube<piston.children[6].position.y+piston.children[6].geometry.parameters.height/2)
 const p=seal.geometry.parameters
 sealGap=Math.min(sealGap,R-p.radius-p.tube)
 const m=new T.Matrix4()
 for(let f=0;f<=48;f++){
  frame(k,f/48)
  assert.equal(gas.count,48)
  for(let i=0;i<gas.count;i++){
   gas.getMatrixAt(i,m)
   const {x,y,z}=new T.Vector3().setFromMatrixPosition(m),r=m.getMaxScaleOnAxis()
   assert(y>r&&y+r<H&&Math.hypot(x,z)+r<R)
  }
 }
 dispose(k.root)
}
assert(sealGap>.002)
for(let d=0;d<=4;d++){
 const k=make('stomata',[d])
 frame(k,.5)
 const guards=k.root.getObjectsByProperty('name','guard')
 assert.equal(guards.length,2)
 for(const [i,guard] of guards.entries()){
  const sign=i?1:-1,half=.605-.0485*d,center=.178*d+half
  const cell=guard.children.find(o=>o.isInstancedMesh)
  const nucleus=guard.children.find(o=>o.geometry.type==='SphereGeometry'&&!o.isInstancedMesh)
  const m=new T.Matrix4(),a=cell.geometry.attributes.position
  assert.equal(cell.count,12)
  assert.equal(k.controls.get(nucleus).project(sign*center)[0],d)
  for(let j=0;j<cell.count;j++){
   cell.getMatrixAt(j,m)
   for(let h=0;h<a.count;h++){
    const p=new T.Vector3().fromBufferAttribute(a,h).applyMatrix4(m)
    const w=(1-(p.y/1.53)**2)**.58
    poreRatio=Math.max(poreRatio,Math.hypot((sign*p.x/w-center)/half,p.z/(.45*w)))
    assert(p.sub(nucleus.position).divide(nucleus.scale).length()>1)
   }
  }
 }
 dispose(k.root)
}
restore()
assert(poreRatio<.95)
assert(cost.diversity[1]<80000&&cost.stomata[1]<45000&&cost.boyle[1]<43000)
console.log('life fit',{fishGap,poreRatio,sealGap,cost})
