import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {cosmosModels} from '../src/cosmos-models.js'

const near=(x,y)=>assert(Math.abs(x-y)<3e-7,x+' ≠ '+y)
const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
function copies(mesh){
 return Array.from({length:mesh.count},(_,i)=>{
  const m=new T.Matrix4(),p=mesh.geometry.attributes.position
  mesh.getMatrixAt(i,m)
  m.premultiply(mesh.matrixWorld)
  return Array.from({length:p.count},(_,j)=>new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(m))
 })
}
const box=points=>new T.Box3().setFromPoints(points)
let scenes=0,arcFit=Infinity,trackError=0,centreGap=Infinity,seatError=0,haloGap=Infinity
function run(id,args,step,check){
 const k=makeKit()
 cosmosModels[id](k,args,step)
 const tick=u=>{k.ticks.forEach(f=>f(u));k.root.updateMatrixWorld(true)}
 const part=name=>k.root.children.find(o=>o.userData.assembly?.name===name)
 tick(0)
 check({tick,part,find:name=>k.root.getObjectByName(name)})
 dispose(k.root)
 scenes++
}
function parallax({part}){
 const arc=part('周年视差角'),p=arc.geometry.attributes.position
 // Opposing vertices of the first tube section locate the arc's foot.
 const opposite=arc.geometry.parameters.radialSegments/2
 const foot=new T.Vector3().fromBufferAttribute(p,0)
  .lerp(new T.Vector3().fromBufferAttribute(p,opposite),.5).applyMatrix4(arc.matrixWorld)
 const dashes=copies(part('日星距离线')).map(box)
 const joint=dashes.find(b=>b.containsPoint(foot))
 assert(joint,'角标落在日星距离线的空隙中')
 near(joint.getCenter(new T.Vector3()).distanceTo(foot),0)
 arcFit=Math.min(arcFit,joint.max.y-foot.y-arc.geometry.parameters.radius)
}
function transit({part,find,tick}){
 const marks=copies(part('行星投影轨迹')).map(box).sort((a,b)=>a.min.x-b.min.x)
 const centre=bounds(part('星心与偏移量')),planet=find('planet')
 for(const m of marks){
  const gap=Math.max(centre.min.x-m.max.x,m.min.x-centre.max.x)
  centreGap=Math.min(centreGap,gap)
  near(m.getCenter(new T.Vector3()).y,planet.position.y)
  assert(m.max.z<bounds(planet).min.z)
 }
 for(const u of [0,1]){
  tick(u)
  const edge=u?marks.at(-1).max.x:marks[0].min.x
  trackError=Math.max(trackError,Math.abs(edge-world(planet).x))
 }
}
function binary({part,find,tick}){
 const plate=part('公转方位盘'),body=find('companion')
 const deck=plate.children.filter(o=>o.geometry.type==='LatheGeometry')
 const tabs=copies(plate.children.find(o=>o.isInstancedMesh&&o.geometry.type==='ExtrudeGeometry'))
 assert.equal(tabs.length,4)
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
 for(const tab of tabs){
  const base=box(tab).min.y
  for(const p of tab.filter(v=>Math.abs(v.y-base)<1e-7)){
   ray.set(p.clone().setY(1),down)
   const [hit]=ray.intersectObjects(deck,false)
   assert(hit,'尖标底面悬空')
   seatError=Math.max(seatError,Math.abs(p.y-hit.point.y))
  }
 }
 // Run the longest orbit through all four indices. Probe the actual
 // outer halo mesh from its centre towards the nearest tab vertex.
 const halo=body.children.filter(o=>o.material?.transparent)
  .sort((a,b)=>b.geometry.parameters.radius-a.geometry.parameters.radius)[0]
 const start=find('arms').rotation.y
 for(let i=0;i<4;i++){
  tick((i*Math.PI/2-start)/(2*Math.PI))
  const c=world(body),tip=tabs.flat().sort((a,b)=>a.distanceTo(c)-b.distanceTo(c))[0]
  near(tip.x*c.z-tip.z*c.x,0)
  ray.set(c,tip.clone().sub(c).normalize())
  const [hit]=ray.intersectObject(halo,false)
  haloGap=Math.min(haloGap,tip.distanceTo(c)-hit.distance)
 }
}
for(let step=0;step<4;step++){
 for(let q=25;q<=200;q+=25)run('parallax',[q],step,parallax)
 for(let r=5;r<=20;r+=5)for(let b=0;b<=60;b+=20)run('transit',[r,b],step,transit)
 run('binarystars',[5,1],step,binary)
}
assert(arcFit>.003&&centreGap>.003&&haloGap>.018)
near(trackError,0)
near(seatError,0)
console.log({scenes,arcFit,trackError,centreGap,seatError,haloGap})
