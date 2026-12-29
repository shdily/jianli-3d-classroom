import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {lab as fringe,trace} from '../src/free/fringe.js'
import {lab as michelson} from '../src/free/michelson.js'
import {dispose} from '../src/primitives.js'

const V=(...a)=>new Vector3(...a),world=o=>o.getWorldPosition(V())
const box=o=>new Box3().setFromObject(o,true)
const rows={}
function sample(key,d,lo=-5e-7,hi=5e-7){
 const r=rows[key]??={n:0,min:Infinity,max:-Infinity}
 r.n++
 r.min=Math.min(r.min,d)
 r.max=Math.max(r.max,d)
 assert(d>=lo&&d<=hi,key+' '+d)
}
function instance(o,i){
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function points(o,m=o.matrixWorld){
 const v=o.geometry.attributes.position
 return Array.from({length:v.count},(_,i)=>V().fromBufferAttribute(v,i).applyMatrix4(m))
}
function slit(values){
 const {root}=fringe.create(values),t=trace(values)
 try{
  root.updateMatrixWorld(true)
  const get=name=>root.getObjectByName(name)
  const plate=get('缝片'),screen=get('接收屏')
  for(const station of [get('光源'),plate,screen]){
   const top=box(station.getObjectByName('滑座')).max.y
   const hardware=station.children.filter(o=>o.isInstancedMesh)
   assert.equal(hardware.reduce((n,o)=>n+o.count,0),4)
   for(const batch of hardware)for(let i=0;i<batch.count;i++){
    sample('station screws',Math.min(...points(batch,instance(batch,i)).map(p=>p.y))-top)
   }
  }
  if(!t.lambda||!t.L)return
  const detector=world(get('入射面')),target=world(get('探针'))
  const probe=new Raycaster(detector.clone().add(V(-.05,.01,.037)),V(1,0,0))
  const backing=probe.intersectObjects(screen.children.filter(o=>o.isMesh&&o!==get('入射面')),false)[0]
  assert(backing)
  sample('screen backing',detector.x-backing.point.x)
  const incoming=root.children.filter(o=>o.name==='入射线')
  if(!t.mask){
   sample('unmasked',box(incoming[0]).max.x-detector.x)
   return
  }
  const edge=box(get('遮光区')).max.x,film=get('调制片')
  const outgoing=root.children.filter(o=>o.name==='出射线')
  assert.equal(outgoing.length,incoming.length)
  for(const [i,line] of outgoing.entries()){
   const front=box(incoming[i]),filtered=film&&i===1
   sample('opening',front.max.x-(filtered?box(film).min.x:edge))
   if(filtered){
    const tail=box(get('调制片后光线'))
    sample('film exit',tail.min.x-box(film).max.x)
    sample('film exit',tail.max.x-edge)
   }
   // Check every vertex of both end caps, including the outer rim.
   const caps=[new Box3(),new Box3()]
   for(const p of points(line)){
    const side=Number(p.x>line.position.x)
    sample('cut plane',p.x-(side?detector.x:edge))
    caps[side].expandByPoint(p)
   }
   const start=caps[0].getCenter(V()),end=caps[1].getCenter(V())
   sample('slit axis',start.y-front.getCenter(V()).y)
   sample('probe',end.y-target.y)
   sample('probe',end.z-detector.z)
  }
 }finally{dispose(root)}
}

function interferometer(a,b){
 const model=michelson.create([1,18,a,b]),{root}=model,get=name=>root.getObjectByName(name)
 try{
  root.updateMatrixWorld(true)
  const origin=world(get('分光膜')),arrows=get('光路方向箭头')
  assert(arrows.isInstancedMesh)
  const gates=['动臂','定臂'].map(name=>box(get(name+'通光孔')))
  const [x,y]=[V(1,0,0),V(0,1,0)]
  const normal=V(0,1,0).transformDirection(get('分光膜').matrixWorld)
  sample('splitter',x.clone().reflect(normal).distanceTo(y))
  const halo=get('入射光').children.find(o=>o.material.transparent)
  const radius=box(halo).max.y-origin.y
  // Sample near both ends of a stroke as well as throughout mirror travel.
  for(const t of [...Array.from({length:49},(_,i)=>i/8),.6380952,.6380953,0]){
   model.update(t)
   root.updateMatrixWorld(true)
   for(const [slot,name,axis,dir] of [[a,'动臂','x',x],[b,'定臂','y',y]]){
    const stop=get(slot?name[0]+'镜反射面':name+'滤片')
    const ray=new Raycaster(origin.clone().add(V(0,0,.013)),dir)
    const hit=ray.intersectObject(stop,false)[0]
    assert(hit)
    const light=get(name+(slot?'镜前光':'入光'))
    sample('light stop',box(light).max[axis]-hit.point[axis])
   }
   for(let i=0;i<arrows.count;i++){
    const m=instance(arrows,i),horizontal=Math.abs(m.elements[0])>.5
    const [u,v,gate]=horizontal?['x','y',gates[0]]:['y','x',gates[1]]
    const vertices=points(arrows,m)
    const radial=Math.min(...vertices.map(p=>Math.abs(p[v]-origin[v])))
    sample('halo clearance',radial-radius,.013,.015)
    const along=vertices.map(p=>p[u])
    sample('gate clearance',Math.max(gate.min[u]-Math.max(...along),Math.min(...along)-gate.max[u]),.007,3)
   }
  }
 }finally{dispose(root)}
}
for(const {values} of fringe.presets)slit(values)
for(const m of [0,1,2,3,4])for(const d of [0,3])for(const p of [15,23])slit([4,m,d,0,1,p])
for(const a of [0,1,2])for(const b of [0,1,2])interferometer(a,b)
console.table(rows)
