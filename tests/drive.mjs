import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize,sources} from '../src/courses.js'
import {driveOutput} from '../src/drive.js'
import {buildDrive,driveModels,parts} from '../src/drive-models.js'
import {driveMissions} from '../src/drive-missions.js'
import {guides} from '../src/guides/drive.js'
import {evidence} from '../src/evidence/drive.js'
import {makeKit,dispose} from '../src/primitives.js'

const c=catalog.find(x=>x.id==='edrive'),mission=driveMissions.edrive,guide=guides.edrive
assert.equal(c.grade,13)
assert.equal(c.quiz[2],2)
assert.equal(driveModels.edrive,buildDrive)
assert.match(sources[c.ref][1],/^https:/)
const initial=c.params.map(x=>x.value)
assert.deepEqual(initial,[3000,3])
const all=c.params.reduce((rows,p)=>rows.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>v.concat(p.min+i*p.step))),[[]])
assert.equal(all.length,27)
assert.equal(mission.test(initial),false)
assert.deepEqual(all.filter(mission.test),[[4800,4]])
assert.deepEqual(guide.compare.slice(0,2),[[3000,2],[3000,3]])
assert.equal(guide.check[1],false)
assert.ok(guide.terms.length===4&&guide.why.length>=60&&guide.why.length<=140)
for(const [name,url,what] of evidence.edrive.sources)assert.ok(name&&new URL(url).protocol==='https:'&&what.length>14)
assert.ok(evidence.edrive.assembly.length>=6&&evidence.edrive.scope.includes('高压'))
const tau=2*Math.PI,close=(actual,expected,eps=1e-7)=>assert.ok(Math.abs(actual-expected)<eps,actual+' ≠ '+expected)
function toothShape(mesh,z){
 const g=mesh.geometry.attributes.position,{teeth,pitchRadius:r}=mesh.userData
 assert.equal(z,teeth)
 const module=2*r/z,tip=r+module,angles=new Set()
 let max=0
 for(let j=0;j<g.count;j++){
  const y=g.getY(j),w=g.getZ(j),radius=Math.hypot(y,w)
  max=Math.max(max,radius)
  if(Math.abs(radius-tip)<2e-6){
   const q=Math.atan2(w,y)*teeth/tau
   angles.add((Math.round(q)+teeth)%teeth)
  }
 }
 close(max,tip,2e-6)
 assert.equal(angles.size,z,'actual tooth tips')
 return {module,r,tip,root:r-1.25*module}
}
function checkFasteners(root){
 let bolts=0,washers=0,supports=0
 const placements=new Set()
 root.updateMatrixWorld()
 root.traverse(o=>{
  if(!o.userData.part)return
  const {outward,part,assemblyNote,joint}=o.userData
  assert.ok(assemblyNote?.length>8,part)
  close(Math.hypot(...outward),1)
  if(part==='电机安装支座')supports++
  if(part.endsWith('平垫圈'))washers+=o.count
  if(!/螺栓|螺钉/.test(part))return
  const pad=o.parent.children.find(n=>n.userData.joint===joint&&n.userData.part.endsWith('平垫圈'))
  assert.ok(o.isInstancedMesh&&pad.isInstancedMesh)
  assert.equal(o.count,pad.count)
  assert.deepEqual(outward,pad.userData.outward)
  o.geometry.computeBoundingBox();pad.geometry.computeBoundingBox()
  const end=outward[0]===1?'max':'min',other=end==='max'?'min':'max'
  assert.ok(Math.abs(o.geometry.boundingBox[other].x)>.108,'threaded shank length')
  assert.ok(o.geometry.attributes.position.count>1000,'hex head and pitched helical turns')
  const a=new T.Matrix4(),b=new T.Matrix4()
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,a);pad.getMatrixAt(i,b)
   const diff=new T.Vector3().setFromMatrixPosition(a).sub(new T.Vector3().setFromMatrixPosition(b))
   close(diff.y,0);close(diff.z,0);close(diff.x,pad.geometry.boundingBox[end].x,2e-7)
   const xyz=new T.Vector3().setFromMatrixPosition(a.premultiply(o.matrixWorld)).toArray().map(x=>x.toFixed(5))
   placements.add(xyz.join(','))
  }
  bolts+=o.count
 })
 assert.equal(supports,2)
 assert.equal(bolts,87)
 assert.equal(placements.size,bolts)
 assert.equal(washers,bolts)
}
let scenes=0
for(const v of all){
 const [n,i]=v,out=driveOutput(n,i)
 assert.equal(out.teeth,18*i)
 close(18*n,out.teeth*out.rpm)
 close(out.kw*1000,out.torque*tau*out.rpm/60)
 close(out.torque*18,120*out.teeth)
 const lesson=c.build(v)
 assert.equal(lesson.steps.length,4)
 assert.equal(/NaN|Infinity|undefined/.test(JSON.stringify(lesson)),false)
 assert.ok(lesson.steps[2].formula.endsWith('= '+out.rpm+' 转/分'))
 assert.ok(lesson.steps[3].formula.endsWith('= '+out.torque+' 牛·米'))
 for(const step of [0,1,2,3]){
  const k=makeKit(),control=buildDrive(k,v,step)
  assert.ok(k.pose.every(Number.isFinite))
  assert.equal(k.labels.length,3)
  assert.equal(k.controls.size,3)
  for(const {index,value} of k.controls.values()){
   const next=v.slice();next[index]=value
   assert.notDeepEqual(v,next);assert.deepEqual(normalize(c,next),next)
  }
  const object=id=>k.root.getObjectByName(id),a=object('pinion'),b=object('driven')
  const distance=a.position.distanceTo(b.position)
  const A=toothShape(a.getObjectByName('tooth-profile'),18),B=toothShape(b.getObjectByName('tooth-profile'),out.teeth)
  close(A.module,B.module);close(A.r+B.r,distance)
  close(distance-A.tip-B.root,A.module/4)
  close(distance-B.tip-A.root,A.module/4)
  assert.ok(A.tip<.601&&B.tip<1.305,'clearance to shell')
  close(a.position.distanceTo(object('shaft').position),0)
  close(b.position.distanceTo(object('differential').position),0)
  const angle=Math.atan2(b.position.z-a.position.z,b.position.y-a.position.y)
  close(a.rotation.x,angle)
  close(b.rotation.x,angle+Math.PI+Math.PI/out.teeth)
  const start=a.rotation.x,end=b.rotation.x
  for(const t of [0,.173,1.2,5.1]){
   for(const tick of k.ticks)tick(t)
   const omega=n*tau/6000
   close(a.rotation.x-start,omega*t)
   close((b.rotation.x-end)*i,-omega*t)
   close(object('rotor').rotation.x,omega*t)
   close(object('differential').rotation.x,-omega*t/i)
   close(object('half-shafts').rotation.x,-omega*t/i)
  }
  if(n===3000&&step===0){
   checkFasteners(k.root)
   k.root.traverse(o=>{
    if(o.userData.concept)assert.ok(parts[o.userData.concept])
    if(o.geometry)for(const key of ['position','normal'])assert.ok(o.geometry.attributes[key].array.every(Number.isFinite))
   })
  }
  control.advanceAt(0)
  dispose(k.root);scenes++
 }
}
const k=makeKit(),model=buildDrive(k,initial,0,true)
assert.equal(k.labels.length+k.controls.size+k.ticks.length,0)
const start=k.root.children.map(o=>o.position.clone())
for(const mode of ['cut','flow','shell','cut']){
 model.setMode(mode)
 const cover=k.root.getObjectByName('gear-cover'),driven=k.root.getObjectByName('driven')
 assert.equal(cover.visible,mode==='shell')
 assert.equal(driven.visible,mode!=='shell')
 model.split(1);assert.ok(cover.position.x>1.6)
 model.split(0)
 k.root.children.forEach((o,j)=>close(o.position.distanceTo(start[j]),0))
}
const size=new T.Box3().setFromObject(k.root,true).getSize(new T.Vector3())
assert.ok(size.x>6.4&&size.x<6.7&&size.y>3.5&&size.y<3.8)
dispose(k.root)
console.log('电驱通过 '+all.length+' 组参数、'+scenes+' 个课堂场景、3 种展览模式、87 对紧固件与平垫圈的几何校验。')

