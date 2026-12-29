import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {biosphereModels} from '../src/biosphere-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const v=(...p)=>new Vector3(...p)
const world=o=>o.getWorldPosition(v())
const close=(a,b)=>assert(Math.abs(a-b)<3e-7,a+' ≠ '+b)
const hits=(o,p,d)=>new Raycaster(p,d).intersectObject(o,false)
const transforms=o=>Array.from({length:o.count},(_,i)=>{
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return o.matrixWorld.clone().multiply(m)
})
function inspect(id,n,s,check){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 try{
  biosphereModels[id](k,[n],s)
  const frame=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)}
  frame(0)
  const groups=studyParts(k,{id})
  const nodes=name=>{
   const part=groups.find(q=>q.name===name)
   assert(part?.note,name)
   return part.nodes
  }
  check(k,frame,nodes)
 }finally{dispose(k.root)}
}
let frames=0,drift=0,pigmentGap=0,headGap=0,slide=Infinity,bores=0
for(let s=0;s<4;s++)inspect('chloroplast',2,s,(k,frame,nodes)=>{
 const lift=k.root.getObjectByName('part-2')
 const disc=lift.getObjectByName('thylakoid'),rim=lift.children.find(o=>o.isMesh&&o!==disc)
 const [pigments]=nodes('光合色素'),[mark]=nodes('结构标记')
 const label=k.labels.find(o=>o.text==='类囊体膜').anchor
 const [outer]=nodes('叶绿体外膜'),[inner]=nodes('叶绿体内膜')
 for(const p of [v(0,0,-1),v(.55,.26,-1).normalize()]){
  const a=hits(outer,v(),p)[0],b=hits(inner,v(),p)[0]
  assert(a.distance-b.distance>.12)
 }
 for(let j=0;j<=16;j++){
  frame(j/16);frames++
  const c=world(disc)
  for(const o of [label,mark])drift=Math.max(drift,Math.abs(world(o).y-c.y))
  assert(new Box3().setFromObject(mark,true).min.z>new Box3().setFromObject(rim,true).max.z)
  if(j%8)continue
  for(const m of transforms(pigments)){
   const p=v().setFromMatrixPosition(m)
   const cap=new Box3().setFromBufferAttribute(pigments.geometry.attributes.position).applyMatrix4(m)
   const top=hits(disc,p,v(0,-1,0))[0].point.y
   pigmentGap=Math.max(pigmentGap,Math.abs(cap.min.y-top))
  }
  for(let i=0;i<36;i++){
   const a=(i+.5)*Math.PI/18,d=v(Math.cos(a),0,Math.sin(a))
   const edge=hits(disc,c.clone().add(d),d.clone().negate())[0]
   const band=hits(rim,c,d)[0]
   close(edge.point.distanceTo(band.point),0)
  }
 }
})
for(let n=2000;n<=2800;n+=100)inspect('sarcomere',n,(n/100)%4,(k,frame,nodes)=>{
 const sockets=nodes('细肌丝附着点')
 for(const disc of k.root.getObjectsByProperty('name','Z-disc')){
  const plate=disc.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
  const collars=sockets.find(o=>o.parent===disc)
  const d=v(-Math.sign(disc.position.x),0,0)
  for(const rod of disc.children.filter(o=>o.name==='thin')){
   const c=world(rod);c.x=disc.position.x
   // A through-hole, an annular seat and the central filament.
   const p=c.clone().addScaledVector(d,-.2)
   assert.equal(hits(plate,p,d).length,0)
   assert.equal(hits(collars,p,d).length,0)
   close(hits(rod,p,d)[0].distance,.2)
   const side=v(0,1,0),a=c.clone().addScaledVector(d,.04)
   const inner=hits(collars,a,side)[0],outer=hits(plate,a,side)[0]
   const shaft=hits(rod,a.clone().add(side),side.clone().negate())[0]
   close(shaft.point.distanceTo(inner.point),0)
   close(outer.distance,.064)
   bores++
  }
 }
 const [braces]=nodes('粗肌丝连接处')
 const shafts=nodes('粗肌丝')
 for(const rod of shafts){
  const c=world(rod),up=v(0,1,0)
  const a=hits(rod,c.clone().add(up),v(0,-1,0))[0]
  const b=hits(braces,c,up)[0]
  close(a.point.distanceTo(b.point),0)
 }
 const [heads]=nodes('肌球蛋白头部'),points=heads.geometry.attributes.position
 const beads=nodes('细肌丝').find(o=>o.isInstancedMesh)
 const beadRadius=beads.geometry.boundingSphere?.radius||1
 const extent=Math.max(...transforms(beads).map(m=>{
  const p=v().setFromMatrixPosition(m)
  return Math.abs(p.y-Math.round(p.y/.666)*.666)+v().setFromMatrixScale(m).y*beadRadius
 }))
 for(const m of transforms(heads)){
  const c=v().setFromMatrixPosition(m),rod=shafts.find(o=>world(o).setX(c.x).distanceTo(c)<1e-6)
  const d=v(0,1,0).transformDirection(m)
  for(let i=0;i<points.count;i++){
   const p=v().fromBufferAttribute(points,i).applyMatrix4(m)
   const y=Math.abs(p.y-c.y)
   slide=Math.min(slide,.333-y-extent)
   if(y>.09)continue
   const surface=hits(rod,p.clone().addScaledVector(d,.12),d.clone().negate())[0]
   headGap=Math.max(headGap,p.distanceTo(surface.point))
  }
 }
})
console.log({frames,drift,pigmentGap,bores,headGap,slide})
assert(bores===108&&slide>.008)
for(const gap of [drift,pigmentGap,headGap])close(gap,0)
