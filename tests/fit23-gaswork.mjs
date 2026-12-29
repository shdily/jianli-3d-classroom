import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {bridgeworksModels} from '../src/bridgeworks-models.js'

const box=o=>new Box3().setFromObject(o,true)
const ray=new Raycaster(),up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
function hit(nodes,p,d){
 ray.set(p,d)
 const [first]=ray.intersectObjects(nodes,false)
 assert(first,'Missing contact at '+p.toArray())
 return first.point
}
function vertex(o,i){
 return new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
}
const errors={cap:0,posts:0,stud:0,marks:0,inlet:0,piston:0}
function measure(key,gap){errors[key]=Math.max(errors[key],Math.abs(gap))}
let frames=0,minimum=Infinity,maximum=-Infinity
for(const delta of [.5,1,1.5,2,2.5]){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 try{
  bridgeworksModels.gaswork(k,[120,delta],3)
  const parts=Object.fromEntries(studyParts(k,{id:'gaswork'}).map(p=>[p.name,p.nodes]))
  const [base,wall,cap,...posts]=parts.等截面气缸
  const [face,seal]=parts.活塞与密封环,[gas]=parts.缸内气体
  const pipe=parts.压强表与导管.find(o=>o.geometry.type==='TubeGeometry')
  const origin=wall.getWorldPosition(new Vector3())
  const radial=p=>new Vector3(p.x-origin.x,0,p.z-origin.z).normalize()
  const toWall=p=>hit([wall],new Vector3(origin.x,p.y,origin.z),radial(p))
  measure('cap',box(wall).max.y-box(cap).min.y)
  for(let i=0;i<posts.length;i+=2){
   const post=box(posts[i]),head=posts[i+1]
   measure('posts',post.min.y-box(base).max.y)
   measure('posts',post.max.y-box(cap).min.y)
   const n=head.geometry.parameters.radialSegments
   for(let j=0;j<n;j++){
    const p=vertex(head,n+1+j)
    measure('stud',hit([cap],p.clone().add(up),down).y-p.y)
   }
  }
  const chart=parts.压强体积图板
  for(const i of [1,4])for(const offset of [1,2])measure('stud',box(chart[i+offset]).min.y-box(chart[i]).max.y)
  // Check the whole inlet and each graduation ring, including the chords
  // between vertices. Matching nominal radii does not guarantee a fit.
  for(let i=0;i<pipe.geometry.parameters.radialSegments;i++){
   const p=vertex(pipe,i)
   measure('inlet',p.distanceTo(toWall(p)))
  }
  for(const ring of parts.气缸体积刻度.slice(1)){
   const {radialSegments,tubularSegments:n}=ring.geometry.parameters
   const start=radialSegments/2*(n+1)
   // Stay just inside each facet to avoid ray misses on the UV seam.
   for(let j=0;j<n;j++)for(const f of [.002,.5]){
    const p=vertex(ring,start+j).lerp(vertex(ring,start+j+1),f)
    measure('marks',p.distanceTo(toWall(p)))
   }
  }
  for(const t of [0,.11,.5,.74,.999,1,.32,0]){
   k.ticks.forEach(fn=>fn(t));k.flush()
   const top=box(gas).max.y
   assert(Math.abs(top-box(base).max.y-.731*(1+delta*t))<2e-7)
   const centre=box(seal).getCenter(new Vector3())
   for(let j=0;j<64;j++){
    const angle=(j+t+.002)*Math.PI/32,d=new Vector3(Math.cos(angle),0,Math.sin(angle))
    const outside=centre.clone().add(d)
    const edge=hit([seal],outside,d.clone().negate())
    const gap=toWall(edge).sub(edge).dot(d)
    minimum=Math.min(minimum,gap);maximum=Math.max(maximum,gap)
    // The gas must touch the underside all the way out to its edge.
    for(const r of [.35,.837,.85]){
     const p=centre.clone().addScaledVector(d,r)
     p.y=top-.1
     measure('piston',hit([face,seal],p,up).y-top)
    }
   }
   frames++
  }
 }finally{dispose(k.root)}
}
console.log({frames,minimum,maximum,errors})
assert(minimum>.000998&&maximum<.001001,'Uneven piston clearance')
for(const [key,error] of Object.entries(errors))assert(error<3e-7,key+' seat error '+error)
