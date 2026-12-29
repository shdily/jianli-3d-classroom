import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/energy-campus.js'
import {assemblies} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'

const cycle=experiments.find(c=>c.id==='energy-cycle')
const names=['机座与能量分配条','主轴轴承与轴座','汽轮机静叶与导向环','汽轮机分段机壳',
 '动叶与同轴转子','发电机定子与绕组','锅炉外壳与检修梯','热源与受热盘管','蒸汽与排汽管路',
 '凝汽器壳体与凝结水','换热管束与水室','给水泵与回水管','独立冷却回路','风冷器与风扇']
const owner=o=>inherited(o,'assembly')?.name
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const matrix=(o,i)=>{const m=new T.Matrix4();o.getMatrixAt(i,m);return m.premultiply(o.matrixWorld)}
function bounds(o,i){
 const v=o.geometry.attributes.position,m=matrix(o,i),p=new T.Vector3(),box=new T.Box3()
 for(let j=0;j<v.count;j++)box.expandByPoint(p.fromBufferAttribute(v,j).applyMatrix4(m))
 return box
}
function instances(o){return Array.from({length:o.count},(_,i)=>bounds(o,i))}
function hit(items,p,d,far=2){
 return new T.Raycaster(new T.Vector3(...p),new T.Vector3(...d),0,far).intersectObjects(items,false)[0]?.point
}
let builds=0,frames=0,maxJointError=0,minPortGap=1
const peakCalls=[0,0],peakTriangles=[0,0]
function joint(a,b){near(a,b);maxJointError=Math.max(maxJointError,Math.abs(a-b))}
function checkBearing(meshes){
 const group=meshes.filter(o=>owner(o)===names[1])
 const ring=group.find(o=>o.geometry.type==='LatheGeometry'&&o.count===3)
 const bushes=instances(group.find(o=>o.geometry.type==='LatheGeometry'&&o.count===6))
 const seat=group.find(o=>o.geometry.type==='ExtrudeGeometry')
 const deck=Math.max(...meshes.filter(o=>owner(o)===names[0]&&o.geometry.type==='BoxGeometry')
  .flatMap(instances).filter(b=>b.max.x-b.min.x>7&&b.min.y>0).map(b=>b.max.y))
 for(const [i,r] of instances(ring).entries()){
  const center=r.getCenter(new T.Vector3())
  joint(r.min.x,bushes[2*i].max.x);joint(r.max.x,bushes[2*i+1].min.x)
  joint(bounds(seat,i).min.y,deck)
  for(const dx of [-.14,0,.14])for(let j=-12;j<=12;j++){
   const x=center.x+dx,z=center.z+j*.021
   const bottom=hit([ring],[x,deck,z],[0,1,0])
   const support=hit([seat],[x,center.y,z],[0,-1,0])
   joint(bottom.y,support.y)
  }
 }
}
function checkBoiler(root,meshes,closed){
 const boiler=root.getObjectByName('boiler')
 const skin=meshes.filter(o=>owner(o)===names[6]&&o.geometry.parameters?.openEnded)
 const brackets=boiler.children.find(o=>o.geometry?.type==='BoxGeometry'&&o.count===8)
 const rails=boiler.children.filter(o=>o.geometry?.type==='BoxGeometry').flatMap(instances)
  .filter(b=>b.max.y-b.min.y>4).sort((a,b)=>a.min.x-b.min.x)
 assert.equal(rails.length,2)
 const drums=boiler.children.filter(o=>o.geometry?.type==='CylinderGeometry')
 const base=drums.flatMap(instances).find(b=>b.min.y<.01)
 for(const rail of rails)joint(rail.min.y,base.max.y)
 for(const rung of instances(drums.find(o=>o.count===18))){
  joint(rung.min.x,rails[0].max.x);joint(rung.max.x,rails[1].min.x)
  assert(rung.min.z>rails[0].min.z&&rung.max.z<rails[0].max.z)
 }
 for(const b of instances(brackets)){
  const p=b.getCenter(new T.Vector3())
  joint(b.min.z,rails[p.x<-4?0:1].max.z)
  for(const dx of [-.019,0,.019]){
   const wall=hit(skin,[p.x+dx,p.y,-1.18],[0,0,1])
   const end=hit([brackets],[p.x+dx,p.y,-.95],[0,0,-1])
   joint(end.z,wall.z)
  }
 }
 const tube=r=>meshes.find(o=>o.geometry.type==='TubeGeometry'&&o.geometry.parameters.radius===r)
 const tip=(o,t)=>o.geometry.parameters.path.getPointAt(t).applyMatrix4(matrix(o,0))
 const feed=tube(.087),coil=tube(.083),steam=tube(.132)
 joint(tip(feed,1).distanceTo(tip(coil,0)),0);joint(tip(coil,1).distanceTo(tip(steam,0)),0)
 const top=boiler.children.filter(o=>['ExtrudeGeometry','LatheGeometry'].includes(o.geometry?.type))
 const front=meshes.filter(o=>owner(o)===names[6]&&o.geometry.type==='BufferGeometry')
 assert.equal(top.length,2);assert.equal(front.length,closed?3:0)
 // Fire rays along each pipe, inside and outside the moving tracer.
 for(const [pipe,walls,t] of [[steam,top,0],[feed,front,1]]){
  if(!walls.length)continue
  const p=tip(pipe,t),r=pipe.geometry.parameters.radius*1.07*1.22
  for(let j=0;j<48;j++){
   const a=2*Math.PI*(j+.3)/48
   const test=d=>{
    const u=d*Math.cos(a),v=d*Math.sin(a)
    return t?hit(walls,[p.x+u,p.y+v,p.z],[0,0,1],.4):hit(walls,[p.x+u,p.y,p.z+v],[0,1,0],.25)
   }
   let lo=r,hi=r+.03
   assert(!test(lo)&&test(hi))
   for(let i=0;i<10;i++){const m=(lo+hi)/2;if(test(m))hi=m;else lo=m}
   minPortGap=Math.min(minPortGap,lo-r)
  }
 }
 assert(minPortGap>.008)
}
const samples=[...cycle.presets.map(p=>p.values),cycle.params.map(p=>p.min),cycle.params.map(p=>p.max),
 [30,85,600,1],[5,100,2400,0]]
for(const params of samples){
 const k=makeKit(),model=cycle.build(k,params),root=k.root,closed=params[3],meshes=[]
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 assert.equal(k.controls.size,8)
 for(const o of meshes)assert(names.includes(owner(o)))
 const triangles=meshes.reduce((s,o)=>s+(o.count||1)*(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0)
 peakCalls[closed]=Math.max(peakCalls[closed],meshes.length)
 peakTriangles[closed]=Math.max(peakTriangles[closed],triangles)
 assert(meshes.length<=[167,203][closed]&&triangles<=[151256,173292][closed])
 checkBearing(meshes);checkBoiler(root,meshes,closed)
 const dynamic=meshes.filter(o=>o.instanceMatrix?.usage===T.DynamicDrawUsage)
 assert.deepEqual(dynamic.map(o=>[names.indexOf(owner(o)),o.count]).sort(),
  [[7,23],[8,10],[8,5],[9,11],[10,5],[10,5],[10,5],[11,6],[11,4],[12,15],[12,5]].sort())
 const drops=dynamic.find(o=>o.geometry.type==='SphereGeometry')
 const vessel=root.getObjectByName('condenser')
 const initial=dynamic.map(o=>o.instanceMatrix.array.slice())
 for(const view of cycle.views.keys()){
  model.setView(view)
  assert.equal(k.labels.filter(l=>l.anchor.visible).length,view?2:6)
  for(const t of [.09,.212,.427,.89,1.285,2.356,5.975,0]){
   model.update(t);root.updateMatrixWorld(true)
   for(const [i,o] of dynamic.entries()){
    assert(o.instanceMatrix.array.every(Number.isFinite))
    if(!t)assert.deepEqual(o.instanceMatrix.array,initial[i])
    else assert.notDeepEqual(o.instanceMatrix.array,initial[i])
   }
   for(const [i,b] of instances(drops).entries()){
    const p=vessel.worldToLocal(b.getCenter(new T.Vector3()))
    near(p.x,-1.39+i*.277);near(p.y,.263-.526*((.25*i+(.45+params[0]*.033)*t)%1));near(p.z,.394)
    assert(Math.hypot(Math.abs(p.y)+.043,p.z+.026)<.537&&p.z-.026>.292+.046)
   }
   frames++
  }
  model.update((view+1)*.143)
  const parts=assemblies(root)
  assert.deepEqual(parts.map(p=>p.name).sort(),names.slice().sort())
  assert(parts.every(p=>p.note.length>=25&&p.diameter>0))
  assert.equal(parts.reduce((s,p)=>s+p.body.children.length,0),meshes.length)
  for(const source of dynamic){
   const copies=parts.find(p=>p.name===owner(source)).body.children
   const copy=copies.find(o=>o.geometry===source.geometry&&o.count===source.count&&
    o.instanceMatrix.array.every((v,i)=>v===source.instanceMatrix.array[i]))
   assert(copy&&copy.matrix.equals(source.matrixWorld),'分件图应保留本帧的示踪位置和主体变换')
   assert.notEqual(copy.instanceMatrix.array,source.instanceMatrix.array)
  }
  for(const part of parts)for(const o of part.body.children)if(o.isInstancedMesh)o.dispose()
 }
 dispose(root);builds++
}
console.log({builds,frames,groups:names.length,maxJointError,minPortGap,peakCalls,peakTriangles})
