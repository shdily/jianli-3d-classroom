import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'
import {assemblies} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'
import {compass} from '../src/apparatus-compass.js'

const restore=geometryCanvas(),epsilon=2e-6
const stats={scenes:0,frames:0,contacts:0,maxError:0,minChannel:Infinity,minSaddle:Infinity}
const point=o=>o.getWorldPosition(new T.Vector3())
const box=o=>new T.Box3().setFromObject(o,true)
const vertex=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const part=o=>inherited(o,'assembly').name
const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),back=new T.Vector3(0,0,-1)
function near(a,b){
 const diff=Math.abs(a-b)
 assert(diff<epsilon,a+' ≠ '+b)
 stats.maxError=Math.max(stats.maxError,diff)
 stats.contacts++
}
function contact(p,dir,target){
 const ray=new T.Raycaster(p.clone().addScaledVector(dir,-.013),dir,0,.026)
 const [hit]=ray.intersectObject(target,true)
 assert(hit,'missing joint '+target.name+' '+p.toArray())
 near(hit.distance,.013)
}
function ring(tube,end){
 const {radialSegments:n,tubularSegments:m}=tube.geometry.parameters
 return Array.from({length:n},(_,j)=>vertex(tube,end*m*(n+1)+j))
}
function wiring(get,N){
 const leads=get('tangent-leads'),rim=get('tangent-loop')
 for(const sign of [-1,1]){
  const rear=sign<0
  const turn=get('turn-'+(rear?0:N-1)),wire=get(rear?'coil-entry':'coil-return')
  const pin=get('coil-terminal-'+sign),cable=get('terminal-wire-'+sign)
  assert.equal(part(wire),part(turn))
  assert.equal(part(get('current-0')),part(turn))
  assert.equal(part(pin),part(cable))
  const start=ring(wire,0),n=turn.geometry.attributes.position.count
  // Check the entire hexagonal seam, including the face order.
  for(let j=0;j<6;j++)near(start[j].distanceTo(vertex(turn,rear?(6-j)%6:n-6+j)),0)
  for(const v of ring(wire,1))contact(v,back,pin)
  for(let i=0;i<wire.geometry.attributes.position.count;i++){
   const v=rim.worldToLocal(vertex(wire,i)),r=Math.hypot(v.x,v.y)-1.461
   if(r>.019&&r<.145||r<-.019&&r>-.11)stats.minChannel=Math.min(stats.minChannel,Math.abs(v.z)-.159)
   if(v.y< -1.501)stats.minSaddle=Math.min(stats.minSaddle,.191-Math.abs(v.z))
  }
  for(const end of [0,1])for(const v of ring(cable,end))contact(v,down,leads)
  for(const d of [1,-1]){
   const v=point(pin).add(new T.Vector3(.014,d*.039,.004))
   contact(v,d>0?up:down,leads)
  }
 }
}
function joints(root,get){
 const needle=get('tangent-needle'),dial=get('tangent-dial')
 const [tail,head,hub]=needle.children
 for(const [i,blade] of [tail,head].entries()){
  const dir=new T.Vector3(i?-1:1,0,0).transformDirection(needle.matrixWorld)
  const {radialSegments:n,heightSegments:m}=blade.geometry.parameters
  for(let j=0;j<n;j++)contact(vertex(blade,m*(n+1)+j),dir,hub)
 }
 const controller=get('tangent-control'),[shell,rear,front]=controller.children
 near(box(rear.children[0]).max.z,box(shell).min.z)
 near(box(shell).max.z,box(front).min.z)
 near(box(get('tangent-meters')).min.z,box(front).max.z)
 for(const o of controller.children.filter(o=>o.name.startsWith('select-')))near(box(o).min.z,box(front).max.z)
 // Opposite rays through the packed support show the mating planes of
 // every step, even if neighbouring pieces share a finish.
 for(const d of [-1,1]){
  const p=point(dial).add(new T.Vector3(.031,0,.663*d+.007))
  const support=root.children.filter(o=>o.isMesh)
  const planes=[up,down].flatMap(dir=>new T.Raycaster(p.clone().setY(-.7-dir.y),dir)
   .intersectObjects(support,false).map(h=>h.point.y))
  for(const y of [-1.331,-1.288,-1.273,-1.2555,-1.1705,-.081]){
   assert(planes.filter(h=>Math.abs(h-y)<epsilon).length>=2,'open support '+y)
  }
  const bottom=Math.min(...planes),top=Math.max(...planes)
  contact(p.clone().setY(bottom),down,get('machine-base'))
  contact(p.clone().setY(top),up,dial)
 }
}
function scene(values){
 const k=makeKit(),unit=compass.build(k,values),get=name=>k.root.getObjectByName(name)
 try{
  k.root.updateMatrixWorld(true)
  const [I,idx]=values
  assert.equal(k.controls.size,6)
  assert.deepEqual([...k.controls.values()].filter(c=>c.index===1).map(c=>c.value),[0,1,2])
  wiring(get,4*(idx+1))
  joints(k.root,get)
  const turn=get('turn-0'),needle=get('tangent-needle'),net=get('field-net')
  assert.equal(part(net),part(needle))
  for(const view of [0,1,2,3,0]){
   unit.setView(view)
   const show=view===0||view===3
   const list=assemblies(k.root)
   assert.equal(list.length,show?12:10)
   assert.equal(list.some(p=>p.name===part(turn)),show)
   assert(list.every(p=>p.name!=='其余结构'&&p.note.length>=24&&p.diameter>0))
   assert.equal(net.parent.visible,view===2)
   for(const t of [0,.16,1.4,6,0]){
    unit.update(t)
    k.root.updateMatrixWorld(true)
    const mark=get('current-0'),a=t*.95*Math.sign(I)
    assert.equal(mark.visible,!!I)
    const rel=point(mark).sub(point(get('tangent-loop')))
    assert(Math.abs(rel.x-1.461*Math.cos(a))<epsilon&&Math.abs(rel.y-1.461*Math.sin(a))<epsilon)
    const dir=new T.Vector3(1,0,0).transformDirection(needle.matrixWorld)
    const field=new T.Vector3(0,1,0).transformDirection(net.children[1].matrixWorld)
    assert(dir.dot(field)>1-epsilon)
    stats.frames++
   }
  }
  stats.scenes++
 }finally{dispose(k.root)}
}
try{
 for(let idx=0;idx<3;idx++)for(const I of [-1,-.2,0,.6,1])for(const north of [20,40])scene([I,idx,north])
 assert(stats.minSaddle>.004&&stats.minChannel>.004)
 console.log('compass 12 / 10 assemblies',stats)
}finally{restore()}
