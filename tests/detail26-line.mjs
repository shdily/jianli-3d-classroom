import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/energy-campus.js'
import {assemblies} from '../src/bench-assembly.js'

const line=experiments.find(e=>e.id==='energy-line')
const overview=['跨谷地形与基座','塔基与塔身','横担与拉杆','绝缘子串与线夹','去线','回线','送端发电机','发电机转子','送端换流站','受端换流站','受端山城','输电功率条']
const section=['导线支架与底座','中心股','六根外股','电流与发热指示','输电功率条']
const V=(...v)=>new T.Vector3(...v)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
let frames=0,joints=0,barSeats=0,maxError=0
function contact(a,b){
 maxError=Math.max(maxError,Math.abs(a-b))
 near(a,b);joints++
}
// Inspect the actual vertices of each instance, in its own assembly frame.
function members(parent,type){
 const out=[]
 for(const o of parent.children){
  if(!o.isInstancedMesh||o.geometry.type!==type)continue
  const p=o.geometry.attributes.position,v=V()
  for(let j=0;j<o.count;j++){
   const m=new T.Matrix4(),b=new T.Box3()
   o.getMatrixAt(j,m)
   for(let i=0;i<p.count;i++)b.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m))
   out.push({o,j,m,b,at:V().setFromMatrixPosition(m)})
  }
 }
 return out
}
const aligned=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)<1e-6
function stack(parts,n){
 assert.equal(parts.length,n)
 parts.sort((a,b)=>a.b.min.y-b.b.min.y)
 for(let i=1;i<n;i++)contact(parts[i-1].b.max.y,parts[i].b.min.y)
}
function strings(arms,hangers){
 const seats=members(arms,'BoxGeometry').filter(s=>Math.abs(s.at.z)>1)
 const parts=members(hangers,'CylinderGeometry')
 const clamps=members(hangers,'LatheGeometry')
 assert.equal(seats.length,6)
 for(const seat of seats){
  const bottom=clamps.find(c=>aligned(c.at,seat.at))
  const links=parts.filter(p=>aligned(p.at,seat.at))
  stack([bottom,...links,seat],17)
  // A tangency to an ideal cylinder can still leave the polygon hovering.
  // Cast on both edges of the bearing land, at both ends of the plate.
  for(const s of [-1,1])for(const dx of [-.01,.01])for(const dz of [-.065,.065]){
   const {x,z}=seat.at
   const point=V(x+s*(.162-.054*(z+dz)/(1.153*z))+dx,seat.b.max.y-.01,z+dz)
   const hit=new T.Raycaster(point,V(0,1,0)).intersectObject(arms,true)
    .find(h=>h.object.geometry.type==='CylinderGeometry')
   assert(hit)
   contact(hit.distance,.01)
  }
 }
}
function station(group,button){
 assert.equal(group,button.parent)
 const blocks=members(group,'BoxGeometry')
 const building=blocks.find(p=>Math.abs(p.at.y-1.17825)<1e-6&&Math.abs(p.at.x-button.position.x)<1e-6)
 const panel=new T.Box3().setFromObject(button,true)
 contact(building.b.max.z,panel.min.z)
 const vents=blocks.filter(p=>p.at.z<-1.5)
 assert.equal(vents.length,5)
 for(const v of vents)contact(v.b.max.z,building.b.min.z)
 const lights=blocks.filter(p=>p.at.z>1.55)
 assert.equal(lights.length,4)
 for(const p of lights)contact(panel.max.z,p.b.min.z)
 const roof=blocks.find(p=>Math.abs(p.at.y-1.532)<1e-6)
 const parts=members(group,'CylinderGeometry')
 const caps=members(group,'SphereGeometry')
 assert.equal(caps.length,2)
 for(const end of caps){
  const run=parts.filter(p=>aligned(p.at,end.at))
  stack([roof,...run,end],14)
 }
}
function rotorSeats(rotor,bars,barrel){
 for(const {m} of bars)for(const x of [-.0535,.0535]){
  const p=V(Math.sign(x)*.5,0,-.5).applyMatrix4(m)
  const n=V(0,0,1).transformDirection(m)
  const out=n.transformDirection(rotor.matrixWorld)
  const start=rotor.localToWorld(p).addScaledVector(out,.03)
  const hit=new T.Raycaster(start,out.negate()).intersectObject(barrel.o,false)[0]
  assert(hit)
  contact(hit.distance,.03)
  barSeats++
 }
}
for(const values of [[10,200,1],[40,100,8],[40,200,8],[60,50,12]]){
 const k=makeKit(),model=line.build(k,values),byName=new Map()
 try{
  k.root.updateMatrixWorld(true)
  k.root.traverse(o=>{if(o.userData.assembly)byName.set(o.userData.assembly.name,o)})
  const get=name=>byName.get(name)
  strings(get('横担与拉杆'),get('绝缘子串与线夹'))
  assert.equal(k.controls.size,2)
  for(const [o,binding] of k.controls){
   assert.deepEqual(binding,{index:1,value:values[1]===200?100:200})
   station(get(o.position.x<0?'送端换流站':'受端换流站'),o)
  }
  const rotor=get('发电机转子'),bars=members(rotor,'BoxGeometry')
  const drums=members(rotor,'CylinderGeometry')
  const barrel=drums.find(p=>p.o.geometry.parameters.radialSegments===16)
  assert.equal(bars.length,16)
  const axial=drums.filter(p=>Math.hypot(p.at.x,p.at.z)<1e-6)
  stack(axial,6)
  const rear=drums.filter(p=>Math.abs(p.at.y+1.083)<1e-6)
  assert.equal(rear.length,6)
  for(const bolt of rear)contact(bolt.b.max.y,axial[1].b.min.y)
  for(let view=0;view<5;view++){
   model.setView(view)
   const expected=view===3?section:overview
   for(const t of [0,.19,1.7,4.01,0]){
    model.update(t);k.root.updateMatrixWorld(true)
    const list=assemblies(k.root)
    assert.deepEqual(list.map(p=>p.name).sort(),[...expected].sort())
    for(const p of list){
     assert(p.note.length>18&&p.body.children.length>0)
     p.body.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
    }
    for(const {anchor} of k.labels)if(anchor.visible){
     assert(expected.includes(anchor.parent.userData.assembly.name))
     assert(anchor.getWorldPosition(V()).toArray().every(Number.isFinite))
    }
    near(rotor.rotation.y,t*1.74)
    if(view!==3)rotorSeats(rotor,bars,barrel)
    frames++
   }
  }
 }finally{dispose(k.root)}
}
console.log({frames,overview:overview.length,section:section.length,joints,barSeats,maxError})
