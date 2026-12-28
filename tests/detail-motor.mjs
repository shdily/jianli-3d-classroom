import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new T.Vector3())
const restore=geometryCanvas()
const scene=await inspectScene(exhibits.find(e=>e.id==='piston'),'cut')
const {k,engine,list,find}=scene
const {drive,h}=engine
const part=name=>list.find(p=>p.name===name).node
const axis=-1.097,arm=.431,length=1.043
const vector=new T.Vector3(),matrix=new T.Matrix4()
function vertices(node,reference,fn){
 const inv=reference.matrixWorld.clone().invert()
 node.traverse(o=>{
  if(!o.isMesh)return
  matrix.multiplyMatrices(inv,o.matrixWorld)
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++)fn(vector.fromBufferAttribute(p,i).applyMatrix4(matrix),o)
 })
}
function cost(){
 let draws=0,triangles=0
 k.root.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.isEnabled(0))return
  draws++
  const {index,attributes}=o.geometry
  triangles+=(index?.count??attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
 })
 return {draws,triangles}
}
// Intersect the actual surfaces, not just the vertices of their bounding
// boxes. An intact cylinder wall across a wrist-pin hole fails this test.
const ray=new T.Raycaster()
ray.layers.enable(1)
let shafts=0
function passage(root,centre,radius,omit){
 for(let i=-1;i<48;i++){
  const a=i*Math.PI/24,r=i<0?0:radius
  const p=new T.Vector3(-1,centre+r*Math.sin(a),r*Math.cos(a)).applyMatrix4(root.matrixWorld)
  ray.set(p,new T.Vector3(1,0,0).transformDirection(root.matrixWorld))
  const found=ray.intersectObject(root,true).find(h=>h.object!==omit)
  assert.ok(!found,'轴孔被挡 '+(found?.object.name||found?.object.geometry.type))
  shafts++
 }
}
try{
 // The new webs, bosses and liner edges must select the original owner.
 const ledger=readFileSync(new URL('../docs/零件核对表.csv',import.meta.url),'utf8')
 const entries=ledger.split(/\r?\n/).filter(s=>s.startsWith('"piston",'))
 assert.equal(entries.length,270)
 assert.deepEqual(list.map(p=>[p.code,p.name]),entries.map(r=>r.split('","').slice(3,5)))
 const draw=cost()
 assert.ok(draw.triangles<420000&&draw.draws<225,JSON.stringify(draw))
 const seats=h.body.getObjectsByProperty('name','主轴承座剖面')
 assert.equal(seats.length,5)
 for(const [i,seat] of seats.entries()){
  const bearing=part('第 '+(i+1)+' 道主轴瓦示意环')
  near(world(seat).distanceTo(world(bearing)),0)
  assert.equal(find([{object:seat}]).name,'缸体剖视件')
  let inner=Infinity,meeting=0
  vertices(seat,seat,p=>{
   inner=Math.min(inner,Math.hypot(p.x,p.y))
   if(Math.abs(Math.hypot(p.x,p.y)-.183)<1e-7)meeting++
  })
  near(inner,.183)
  assert.ok(meeting>=56)
  // During separation the seat opens to the front and retreats to the rear.
  for(const spread of [0,.125,.25,.5,.75,1]){
   engine.split(spread);k.flush()
   const local=world(bearing).applyMatrix4(seat.matrixWorld.clone().invert())
   near(local.x,-.878*spread)
   near(local.y,0)
   vertices(seat,seat,p=>assert.ok(Math.hypot(p.x-local.x,p.y)>.18299))
  }
  engine.split(0);k.flush()
 }
 let maxReach=0,minBore=Infinity
 const rodBounds=[]
 for(const [i,{rod,piston,pair}] of drive.cycles.entries()){
  const label=(i+1)+' 号缸',wrist=part(label+'活塞销')
  const sleeve=part(label+'套剖面')
  const skirt=piston.getObjectByName('活塞裙与销座')
  assert.equal(find([{object:skirt}]).node,piston)
  assert.equal(find([{object:sleeve.getObjectByName('缸套下口')}]).node,sleeve)
  const bore=sleeve.geometry.parameters.radiusTop
  const bottom=new T.Box3().setFromObject(sleeve,true).min.y-world(engine.center).y
  near(bottom,-.553)
  passage(piston,0,.081,wrist)
  passage(rod,length,.081)
  passage(rod,0,.121)
  vertices(piston,piston,p=>{minBore=Math.min(minBore,bore-Math.hypot(p.x,p.z))})
  const bearing=part(label+'连杆轴瓦示意环')
  let width=0
  vertices(bearing,rod,p=>{width=Math.max(width,Math.abs(p.x))})
  near(width,.183)
  const stops=pair.getObjectsByProperty('name','曲柄销止推面')
  assert.equal(stops.length,2)
  for(const face of stops){
   let gap=Infinity
   vertices(face,pair,p=>{
    gap=Math.min(gap,Math.abs(p.x)-width)
    assert.ok(Math.hypot(p.y-arm,p.z)>.121)
   })
   near(gap,.001)
  }
  // For every rotating cheek vertex, intersect its full circular sweep
  // with the lowest plane of the sleeve. Higher planes have less reach.
  vertices(pair,pair,p=>{
   const q=p.y*p.y+p.z*p.z-(bottom-axis)**2
   if(q>=0)maxReach=Math.max(maxReach,Math.sqrt(p.x*p.x+q))
  })
  const extents=[]
  vertices(rod,rod,p=>extents.push([p.x,p.y,p.z]))
  rodBounds.push(extents)
 }
 near(minBore,.01)
 assert.ok(maxReach<.419,'曲柄扫入缸套 '+maxReach)
 const pan=h.pan.children.find(o=>Math.abs(o.position.y+1.637)<1e-7)
 const panTop=new T.Box3().setFromObject(pan,true).max.y-world(engine.center).y
 let minPan=Infinity,minValve=Infinity,minRod=Infinity
 const limits=drive.cycles.map(()=>[Infinity,-Infinity])
 for(let deg=0;deg<=720;deg++){
  const theta=deg*Math.PI/180
  engine.driveAt(theta)
  near(drive.shaft.rotation.x,theta)
  for(const cam of engine.head.cams)near(cam.rotation.x,theta/2)
  for(const [i,{pair,rod,piston,gas}] of drive.cycles.entries()){
   const pin=new T.Vector3(0,arm,0).applyQuaternion(pair.quaternion).add(pair.position)
    .applyQuaternion(drive.shaft.quaternion).add(drive.shaft.position)
   const end=new T.Vector3(0,length,0).applyQuaternion(rod.quaternion).add(rod.position)
   near(pin.distanceTo(rod.position),0)
   near(pin.distanceTo(end),length)
   near(end.distanceTo(piston.position),0)
   near(gas.position.y-gas.scale.y,piston.position.y+.2795)
   limits[i][0]=Math.min(limits[i][0],end.y)
   limits[i][1]=Math.max(limits[i][1],end.y)
   // The four rods share the same solid and the same path, offset in phase.
   if(i===0&&deg<360){
    const c=Math.cos(rod.rotation.x),s=Math.sin(rod.rotation.x)
    for(const [x,y,z] of rodBounds[i]){
     const h=rod.position.y+y*c-z*s
     minPan=Math.min(minPan,h-panTop)
     if(h>=-.553)minRod=Math.min(minRod,.42-Math.hypot(x,rod.position.z+y*s+z*c))
    }
   }
  }
  for(const f of engine.head.fittings){
   const crown=drive.cycles[f.cylinder-1].piston.position.y+.2795
   minValve=Math.min(minValve,.72+f.g.position.y-crown)
  }
 }
 for(const [lo,hi] of limits)near(hi-lo,2*arm)
 assert.ok(minPan>0&&minValve>0&&minRod>0,[minPan,minValve,minRod].join())
 function pose(mode,spread,angle){
  engine.setMode(mode);engine.split(spread);engine.driveAt(angle);k.flush()
  const state=[]
  engine.center.traverse(o=>state.push(...o.matrixWorld.elements))
  assert.ok(state.every(Number.isFinite))
  return state
 }
 const start=pose('cut',0,1.04)
 for(const mode of ['shell','flow','cut'])for(const s of [0,.5,1])pose(mode,s,2.91+s)
 assert.deepEqual(pose('cut',0,1.04),start)
 console.log({parts:list.length,...draw,shafts,maxReach,minPan,minRod,minValve,stroke:2*arm})
}finally{
 dispose(k.root)
 restore()
}
