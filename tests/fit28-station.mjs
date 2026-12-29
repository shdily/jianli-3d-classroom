import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibitFor} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'
import {Workbench} from '../src/parts.js'

let joints=0,worst=0,backs=0,frames=0,studGap=Infinity,sweptGap=Infinity
function touch(a,b){
 const err=Math.abs(a-b)
 assert(err<1e-6,a+' ≠ '+b)
 worst=Math.max(worst,err);joints++
}
const V=(...p)=>new T.Vector3(...p)
function rows(host){
 const result=[]
 for(const o of host.children.filter(c=>c.isInstancedMesh)){
  const p=o.geometry.attributes.position
  for(let i=0;i<o.count;i++){
   const m=new T.Matrix4()
   o.getMatrixAt(i,m)
   const points=Array.from({length:p.count},(_,j)=>V().fromBufferAttribute(p,j).applyMatrix4(m))
   result.push({o,m,points,box:new T.Box3().setFromPoints(points),
    center:V().setFromMatrixPosition(m),size:V().setFromMatrixScale(m)})
  }
 }
 return result
}

// Six coaxial sections per hatch. Compare the actual end planes, then
// check the edge of each stud against the inscribed support polygon.
function hatches(hub){
 const all=rows(hub),result=[]
 for(const z of [-.266,1.434])for(const sign of [-1,1]){
  const side=all.filter(r=>Math.sign(r.center.x)===sign&&Math.abs(r.center.z-z)<.18)
  const stack=side.filter(r=>r.o.name.startsWith('cylinder.')&&Math.abs(r.center.x)>.3&&Math.abs(r.center.z-z)<1e-6)
   .sort((a,b)=>sign*(a.center.x-b.center.x))
  assert.equal(stack.length,6)
  const axial=r=>r.points.map(v=>sign*v.x)
  for(let i=1;i<stack.length;i++)touch(Math.min(...axial(stack[i])),Math.max(...axial(stack[i-1])))
  const [,rim,,jamb,visor]=stack
  const cap=side.find(r=>r.o.name==='box.lapis'&&Math.abs(Math.abs(r.center.x)-.548)<1e-6)
  touch(cap.box.min.z,rim.box.max.z)
  const radius=p=>Math.hypot(p.y,p.z-z)
  const inner=Math.max(...visor.points.map(radius))
  const outer=Math.max(...jamb.points.map(radius))*Math.cos(Math.PI/32)
  const studs=side.filter(r=>r.o.name.startsWith('pipe.')&&Math.abs(Math.abs(r.center.x)-.76925)<1e-6)
  assert.equal(studs.length,8)
  for(const stud of studs){
   touch(Math.min(...axial(stud)),Math.max(...axial(jamb)))
   for(const p of stud.points)studGap=Math.min(studGap,radius(p)-inner,outer-radius(p))
  }
  result.push(new T.Box3().setFromPoints([...stack,...studs,cap].flatMap(r=>r.points)))
 }
 assert(studGap>.0003)
 return result
}

function aft(host,expected){
 const all=rows(host)
 const vents=all.filter(r=>r.o.name==='box.dark'&&Math.abs(r.size.z-.022)<1e-6)
 const panel=all.find(r=>r.o.geometry.type==='ExtrudeGeometry'&&Math.abs(r.center.z+.17)<1e-6).o
 assert.equal(vents.length,expected)
 for(const vent of vents){
  const front=vent.box.max.z
  for(const p of vent.points){
   if(Math.abs(p.z-front)>1e-6)continue
   const start=host.localToWorld(p.clone().add(V(0,0,-.05)))
   const hit=new T.Raycaster(start,V(0,0,1).transformDirection(host.matrixWorld)).intersectObject(panel)[0]
   assert(hit,'后通风板边角没有支承')
   touch(host.worldToLocal(hit.point).z,front)
   backs++
  }
 }
 const extent=new T.Box3()
 for(const row of all)extent.union(row.box)
 return extent
}

const restore=geometryCanvas()
try{
 const {engine,k,config,list}=await inspectScene(exhibitFor('station'))
 const [main,aux,hub]=engine.components
 const work=new Workbench({k,config,scene:new T.Scene()})
 try{
  assert.equal(list.length,162)
  const ports=hatches(hub),envelopes=[aft(main,48),aft(aux,32)]
  for(let i=0;i<=96;i++){
   const split=1-Math.abs(1-i/48)
   engine.split(split);engine.advanceAt(i*.91);k.root.updateMatrixWorld(true)
   for(const [j,body] of [main,aux].entries()){
    const m=hub.matrixWorld.clone().invert().multiply(body.matrixWorld)
    const rotor=envelopes[j].clone().applyMatrix4(m)
    for(const port of ports)sweptGap=Math.min(sweptGap,Math.max(port.min.z-rotor.max.z,rotor.min.z-port.max.z))
   }
   frames++
  }
  assert(sweptGap>.0029)
  const panels=work.list.filter(p=>p.name==='太阳电池板')
  assert.equal(panels.length,16)
  for(const p of panels){
   const before=p.node.position.clone()
   work.moves.set(p,.45);work.apply()
   assert(Math.abs(p.node.position.y)>Math.abs(before.y))
   work.restore();work.moves.clear()
   assert.deepEqual(p.node.position,before)
  }
  console.log({joints,worst,backs,frames,studGap,sweptGap})
 }finally{work.clear();dispose(k.root)}
}finally{restore()}
