import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {bridgeworksModels as models} from '../src/bridgeworks-models.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas(),tol=2e-6
const stats={scenes:0,frames:0,probes:0,maxSeatError:0,maxSlidingError:0}
const center=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
function run(id,values,step,test){
 const k=makeKit()
 try{
  models[id](k,values,step)
  const parts=Object.fromEntries(studyParts(k,{id}).map(p=>[p.name,p.nodes]))
  test(parts,t=>{
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   stats.frames++
  })
  stats.scenes++
 }finally{dispose(k.root)}
}
function vertices(o){
 const p=o.geometry.attributes.position,points=[],world=new T.Matrix4()
 for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
  if(o.isInstancedMesh){o.getMatrixAt(i,world);world.premultiply(o.matrixWorld)}
  else world.copy(o.matrixWorld)
  for(let j=0;j<p.count;j++)points.push(new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(world))
 }
 return points
}
function hit(origin,dir,o){
 const h=new T.Raycaster(origin,dir).intersectObject(o,false)[0]
 assert(h,'missing contact on '+o.geometry.type)
 return h.distance
}
// Ray-test the whole end face against the receiving surface. A matching
// bounding box alone misses the gaps between a round sleeve and a flat cap.
function seat(end,axis,d,target){
 const normal=new T.Vector3()
 normal[axis]=d
 const points=vertices(end),limit=Math.max(...points.map(v=>d*v[axis]))
 const face=points.filter(v=>limit-d*v[axis]<tol)
 assert(face.length>=12)
 for(const v of face){
  // Avoid the floating-point seam between 0 and 2π in Three's lathe.
  const offset=new T.Vector3(1e-7,2e-7,3e-7)
  offset[axis]=0
  const gap=hit(v.add(offset).addScaledVector(normal,-.04),normal,target)-.04
  stats.maxSeatError=Math.max(stats.maxSeatError,Math.abs(gap))
  assert(Math.abs(gap)<tol,'end face gap '+gap)
  stats.probes++
 }
}
function flux(p,at){
 at(.5)
 const [axle,...supports]=p.线圈转轴,wire=p.单匝正方形线圈
 // Neighbouring wire ends must share a complete ring of world vertices.
 const sides=wire.slice(0,4).map(vertices)
 for(let i=0;i<4;i++){
  const matches=sides[i].filter(v=>sides[(i+1)%4].some(w=>v.distanceTo(w)<tol))
  assert(new Set(matches.map(v=>v.toArray().map(n=>n.toFixed(5)).join())).size>=24)
 }
 for(const [i,d] of [-1,1].entries()){
  const [bush,journal,cap,,foot,post,elbow]=supports.slice(7*i)
  seat(axle,'z',d,wire[4+i])
  seat(journal,'z',-d,wire[4+i])
  seat(journal,'z',d,cap)
  seat(post,'y',-1,foot)
  seat(elbow,'y',1,bush)
  const join=bounds(post).max.y
  const top=vertices(post).filter(v=>Math.abs(v.y-join)<tol)
  const start=vertices(elbow).filter(v=>Math.abs(v.y-join)<tol)
  assert(start.length>=12&&start.every(v=>top.some(w=>v.distanceTo(w)<tol)))
  const o=center(bush)
  for(let j=0;j<24;j++){
   const a=(j+.5)*Math.PI/12,radial=new T.Vector3(Math.cos(a),Math.sin(a),0)
   const bore=hit(o,radial,bush)
   const shaft=.05-hit(o.clone().addScaledVector(radial,.05),radial.negate(),journal)
   assert(Math.abs(bore-shaft)<tol)
  }
 }
}
function emf(p,at){
 const [panel,screws]=p.导轨安装板,posts=p.导轨支柱
 seat(screws,'z',-1,panel)
 for(let i=0;i<4;i++){
  const [base,spacer,block]=posts.slice(6*i)
  seat(base,'z',-1,panel)
  seat(spacer,'z',-1,base)
  seat(spacer,'z',1,block)
 }
 const ends=[p.下端正极[0],p.上端负极[0]]
 for(const t of [0,.13,.5,.82,1,.31,0]){
  at(t)
  for(const [i,shoe] of ends.entries()){
   const rail=p.开路平行导轨[i],o=center(shoe)
   const b=bounds(shoe),r=bounds(rail)
   assert(b.min.x>r.min.x&&b.max.x<r.max.x)
   assert(Math.abs(o.x-center(p.滑动导体棒[0]).x)<tol)
   // Probe both front facets and the remaining circumference near both
   // edges of each shoe, accounting for the actual polygonal rail.
   for(const x of [b.min.x+.002,b.max.x-.002])for(let j=0;j<24;j++){
    const a=(j+.5)*Math.PI/12,radial=new T.Vector3(0,Math.sin(a),Math.cos(a))
    const q=o.clone().setX(x)
    const bore=hit(q,radial,shoe)
    const metal=.08-hit(q.addScaledVector(radial,.08),radial.negate(),rail)
    const gap=bore-metal
    stats.probes++
    assert(gap>=-tol)
    if(j===0||j===23){
     stats.maxSlidingError=Math.max(stats.maxSlidingError,Math.abs(gap))
     assert(Math.abs(gap)<tol,'rail contact gap '+gap)
    }else assert(gap>tol)
   }
  }
 }
}
try{
 for(let i=1;i<=5;i++){
  for(let j=0;j<=6;j++)run('flux',[i/10,j*30],j%4,flux)
  for(let v=2;v<=6;v++)run('emf',[(i+1)/10,v],v%4,emf)
 }
 console.log('flux / emf',stats)
}finally{restore()}
