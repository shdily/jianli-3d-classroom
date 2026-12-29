import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {Workbench} from '../src/parts.js'
import {buildSubmarine,parts} from '../src/abyss-models.js'

const k=makeKit(),engine=buildSubmarine(k,[3000,0],0,true)
const bench=new Workbench({k,scene:new T.Scene(),config:{width:8,height:4,parts}})
const all=name=>bench.list.filter(p=>p.name===name).map(p=>p.node)
const first=name=>all(name)[0]
const Vec=T.Vector3,box=o=>new T.Box3().setFromObject(o,true)
const stats={frames:0,seats:0,fit:0,joint:Infinity,spokes:0,restores:0}
const close=(a,b)=>{
 stats.fit=Math.max(stats.fit,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,`${a} vs ${b}`)
 stats.seats++
}
const hits=(frame,p,d,node)=>new T.Raycaster(frame.localToWorld(new Vec(...p)),
 new Vec(...d).transformDirection(frame.matrixWorld)).intersectObject(node,true)
function edge(frame,node,p,d){
 const hit=hits(frame,p,d,node)[0]
 assert(hit,node.userData.part+' '+p)
 return frame.worldToLocal(hit.point)
}
const hatch=k.root.getObjectByName('顶部舱口'),windows=k.root.getObjectByName('观察窗')
const lid=first('舱盖'),seat=first('舱口承座'),wheel=first('舱盖手轮'),guard=first('舱盖护环')
const retainer=first('观察窗压圈'),seal=first('观察窗密封圈'),pane=first('主观察窗透明件')
const joints=all('机械臂关节体'),pins=all('关节销轴')
assert.equal(bench.list.length,411)
assert.equal(joints.length,6)
function pose(mode,gap,t){
 engine.setMode(mode);engine.split(gap);engine.advanceAt(t)
 k.root.updateMatrixWorld(true);stats.frames++
}
try{
 for(const mode of ['shell','cut','flow'])for(const u of [0,.5,1]){
  pose(mode,u,u*5.8)
  assert.equal(hits(hatch,[0,.5,0],[0,-1,0],seat).length,0)
  for(let i=0;i<16;i++){
   const a=(i+.31)*Math.PI/8,x=Math.cos(a),z=Math.sin(a)
   const height=(node,r,s)=>edge(hatch,node,[x*r,.5*s,z*r],[0,-s,0]).y
   close(height(lid,.348,-1),height(seat,.348,1))
   close(height(lid,.35,1),height(guard,.35,-1))
   close(height(lid,.047,1),height(wheel,.047,-1))
   if(mode==='cut')continue
   const axial=(node,r,s)=>edge(windows,node,[x*r,z*r,2*s],[0,0,-s]).z
   close(axial(seal,.414,-1),axial(retainer,.414,1))
   close(axial(pane,.38,-1),axial(first('主观察窗支承座'),.38,1))
   // Check the tapered seat between its two end rings, including the
   // identical polygonal facets on both sides of the contact surface.
   const glass=edge(windows,pane,[x*.6,z*.6,1.018],[-x,-z,0])
   const lip=edge(windows,seal,[0,0,1.018],[x,z,0])
   close(radius(glass),radius(lip))
  }
  for(const [i,joint] of joints.entries()){
   const frame=joint.parent
   for(const s of [-1,1])assert.equal(hits(frame,[.001,.001,s*.4],[0,0,-s],joint).length,0)
   for(let j=0;j<12;j++){
    const a=(j+.27)*Math.PI/6,x=Math.cos(a),y=Math.sin(a)
    const bore=edge(frame,joint,[0,0,.02],[x,y,0])
    const pin=edge(frame,pins[i],[.18*x,.18*y,.02],[-x,-y,0])
    stats.joint=Math.min(stats.joint,radius(bore)-radius(pin))
   }
  }
 }
 assert(stats.joint>.0029&&stats.joint<.0031)
 pose('shell',0,.36)
 const [hub,rim]=wheel.children.filter(o=>o.geometry.type==='LatheGeometry')
 const spokes=wheel.children.find(o=>o.geometry.type==='BufferGeometry')
 const a=spokes.geometry.attributes.position
 for(let j=0;j<a.count;j++){
  const p=wheel.worldToLocal(new Vec().fromBufferAttribute(a,j).applyMatrix4(spokes.matrixWorld))
  const dim=Math.abs(p.x)>Math.abs(p.z)?'x':'z',s=Math.sign(p[dim])
  const inner=Math.abs(p[dim])<.1,dir=new Vec()
  dir[dim]=inner?-s:s
  const hit=edge(wheel,inner?hub:rim,p.clone().addScaledVector(dir,-.04).toArray(),dir.toArray())
  close(p[dim],hit[dim]);stats.spokes++
 }
 for(const node of [wheel,guard,lid,seat,seal,pane,...all('斜向观察窗'),...pins]){
  const part=bench.list.find(p=>p.node===node),before=box(node)
  bench.choose(part);bench.moves.set(part,1);bench.apply()
  assert(box(node).getCenter(new Vec()).distanceTo(before.getCenter(new Vec()))>.3)
  bench.restore();bench.moves.clear()
  close(box(node).min.distanceTo(before.min),0)
  stats.restores++
 }
 console.log(stats)
}finally{bench.clear();dispose(k.root)}
function radius(p){return Math.hypot(p.x,p.y)}
