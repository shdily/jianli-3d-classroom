import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'
import {lab as clock} from '../src/free/clockwork.js'
import {lab as gears} from '../src/free/geartrain.js'

const ray=new T.Raycaster()
ray.layers.enable(1)
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
const camera=new T.PerspectiveCamera(30,1.6,.04,98)
Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:.09,pitch:.09,lab:true,
 distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
const calls=root=>{
 let n=0
 root.traverseVisible(o=>{if(o.isMesh&&o.layers.isEnabled(0)&&(!o.isInstancedMesh||o.count))n++})
 return n
}
// Project triangle edges into the rear cover plane. Sampling vertices
// alone misses the innermost midpoint of a rib or a polygonal ring.
function radial(mesh,centre){
 const {index,attributes:{position}}=mesh.geometry
 const points=Array.from({length:position.count},(_,i)=>
  new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).sub(centre).setZ(0))
 const origin=new T.Vector3(),closest=new T.Vector3(),edge=new T.Line3()
 let inner=Infinity,outer=0
 for(let i=0;i<index.count;i++){
  const a=points[index.getX(i)],b=points[index.getX(i%3===2?i-2:i+1)]
  if(a.equals(b))continue
  edge.set(a,b).closestPointToPoint(origin,true,closest)
  inner=Math.min(inner,closest.length())
  outer=Math.max(outer,a.length())
 }
 return {inner,outer}
}
let missed=0,picks=0,boltError=0,clockDraws=0,gearDraws=0
const restore=geometryCanvas()
try{
 const {root,update,duration}=clock.create([0,0,0,4,0])
 const get=s=>root.getObjectByName(s)
 const scale=get('分度圈')
 root.updateMatrixWorld(true)
 const hub=get('钟背轴座'),ring=get('检修盖压圈'),ribs=get('检修盖加强筋').children[0]
 assert(radial(ribs,world(hub)).inner-radial(hub,world(hub)).outer>.006)
 assert(radial(ring,world(ring)).inner-radial(ribs,world(ring)).outer>.006)
 assert(Math.abs(bounds(ribs).max.z-bounds(hub).max.z)<1e-7)
 // Aiming at the centre of a stationary five-minute mark should always
 // select that mark, even as the second hand passes in front of it.
 for(let j=0;j<12;j++)for(let r=-30;r<=30;r++){
  const t=(j*5+r*.01+60)%60
  update(duration*t/60)
  root.updateMatrixWorld(true)
  const mark=scale.getObjectByName('分度'+j*5)
  ray.setFromCamera(world(mark).project(camera),camera)
  let o=ray.intersectObject(root,true).find(hit=>visibleLineage(hit.object))?.object
  while(o&&o.userData.slot===undefined)o=o.parent
  if(o!==mark)missed++
  picks++
 }
 // Rewind through a carry. Match every lit logical bar against its
 // submitted instance transform, not just the display's time string.
 const display=get('现在')
 for(const t of [0,.5,.998,1,.347,0]){
  update(duration*t)
  root.updateMatrixWorld(true)
  clockDraws=Math.max(clockDraws,calls(root))
  const bars=[],matrices=[]
  display.traverseVisible(o=>{
   if(o.parent?.name.startsWith('数位'))bars.push(o.matrixWorld)
   if(o.isInstancedMesh)for(let i=0;i<o.count;i++){
    const m=new T.Matrix4()
    o.getMatrixAt(i,m)
    matrices.push(m.premultiply(o.matrixWorld))
   }
  })
  assert.equal(matrices.length,bars.length)
  for(const m of bars)assert(matrices.some(n=>m.elements.every((x,i)=>Math.abs(x-n.elements[i])<1e-6)))
 }
 dispose(root)

 for(const values of [[1,0,4,0,2],[1,3,4,0,2],[4,4,4,1,4],[0,0,0,0,0]]){
  const {root,update,duration}=gears.create(values)
  const get=s=>root.getObjectByName(s)
  update(duration*.347)
  root.updateMatrixWorld(true)
  gearDraws=Math.max(gearDraws,calls(root))
  // Probe the three cylindrical faces at three radial offsets. The
  // washer, head and insert should form a continuous stack on the deck.
  const top=bounds(get('台面')).max.y
  for(const side of [-1,1])for(const [dx,h] of [[.081,.012],[.049,.039],[.004,.042]]){
   ray.set(new T.Vector3(side*3.562+dx,top+.2,.623),new T.Vector3(0,-1,0))
   const hit=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))
   boltError=Math.max(boltError,Math.abs(hit.point.y-top-h))
  }
  for(let i=0;i<3;i++)if(values[i]){
   const support=get('贯通轴座'+i),center=world(support)
   ray.set(new T.Vector3(center.x+.23,center.y-.51,-2),new T.Vector3(0,0,1))
   let node=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
   while(node&&node.userData.slot===undefined)node=node.parent
   assert.equal(node?.userData.slot,i)
  }
  dispose(root)
 }
}finally{restore()}
console.log({picks,missed,boltError,gearDraws,clockDraws})
assert(!missed&&boltError<3e-7)
assert(gearDraws<120&&clockDraws<165)
