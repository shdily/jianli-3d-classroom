import assert from 'node:assert/strict'
import * as T from 'three'
import {biosphereModels} from '../src/biosphere-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const v=(...a)=>new T.Vector3(...a),pos=o=>o.getWorldPosition(v())
const ray=new T.Raycaster()
let markerGap=Infinity,drift=0,wingGap=Infinity,stripeError=0,socketError=0,frames=0
const groups={}
function run(id,n,prepare){
 const k=makeKit()
 try{
  biosphereModels[id](k,[n],0)
  const tick=t=>{k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true);frames++}
  tick(0)
  const parts=studyParts(k,{id})
  groups[id]=parts.length
  const nodes=name=>{
   const part=parts.find(p=>p.name===name)
   assert(part?.nodes.length&&part.note,name)
   return part.nodes
  }
  prepare(name=>k.root.getObjectByName(name),nodes,tick)
 }finally{dispose(k.root)}
}

// Probe the actual cut faces from the front and track each marker in
// its own organ's frame, including the rotating plane on the right.
for(let n=1;n<=5;n++)run('bean',n,(one,nodes,tick)=>{
 assert.equal(nodes('胚芽的幼叶').length,9)
 assert.equal(nodes('种皮斑纹')[0].count,24)
 const [ring]=nodes('部位标记'),p=ring.geometry.attributes.position
 const organ=n===2?one('part-2').children[1]:one('part-'+n)
 const reference=organ.worldToLocal(pos(ring))
 const surfaces=[]
 organ.traverse(o=>{if(o.isMesh&&o!==ring)surfaces.push(o)})
 const direction=organ.getWorldDirection(v())
 for(let j=0;j<=8;j++){
  tick(j/8)
  drift=Math.max(drift,reference.distanceTo(organ.worldToLocal(pos(ring))))
  let contacts=0
  for(let i=0;i<p.count;i+=7){
   const q=ring.localToWorld(v().fromBufferAttribute(p,i)).addScaledVector(direction,2)
   ray.set(q,direction.clone().negate())
   const hit=ray.intersectObjects(surfaces,false)[0]
   if(!hit)continue
   contacts++
   markerGap=Math.min(markerGap,hit.distance-2)
  }
  assert(contacts>8,'金环偏离所选部位 '+n)
 }
})

run('butterfly',4,(one,nodes,tick)=>{
 assert.equal(nodes('成虫的足').length,6)
 assert.equal(nodes('成虫的触角').length,4)
 assert.equal(nodes('幼虫的足').length,8)
 assert(nodes('翅脉').length>=20)
 const [ring]=nodes('阶段标记'),[body]=nodes('蛹'),stripes=nodes('蛹体纹路')
 const wings=[...nodes('前翅'),...nodes('后翅')].filter(o=>o.geometry.type==='ExtrudeGeometry')
 assert.equal(wings.length,4)
 const rim=ring.geometry.attributes.position
 let inner=Infinity
 for(let i=0;i<rim.count;i++)inner=Math.min(inner,Math.hypot(rim.getX(i),rim.getY(i)))
 for(let j=0;j<=48;j++){
  tick(j/48)
  const center=pos(ring)
  for(const wing of wings){
   const p=wing.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    const q=wing.localToWorld(v().fromBufferAttribute(p,i)).sub(center)
    wingGap=Math.min(wingGap,inner*ring.scale.x-Math.hypot(q.x,q.y))
   }
  }
  assert(new T.Box3().setFromObject(ring).max.x<4.1)
  if(j%12)continue
  for(const stripe of stripes){
   const {radius,path}=stripe.geometry.parameters
   for(let i=0;i<=40;i++){
    const a=Math.PI*(i+.35)/20
    const p=path?path.getPointAt(i/40):v(radius*Math.cos(a),radius*Math.sin(a),0)
    const point=stripe.localToWorld(p),local=body.worldToLocal(point.clone())
    const d=local.setY(0).transformDirection(body.matrixWorld)
    ray.set(point.addScaledVector(d,1),d.clone().negate())
    const hit=ray.intersectObject(body,false)[0]
    assert(hit)
    stripeError=Math.max(stripeError,Math.abs(hit.distance-1))
   }
  }
 }
})

run('leaf',4,(one,nodes,tick)=>{
 assert.equal(nodes('木质部导管').length,2)
 assert.equal(nodes('韧皮部细胞').length,3)
 assert.equal(nodes('角质层').length,1)
 const [socket]=nodes('气孔周围的表皮'),guards=nodes('保卫细胞')
 const bottom=one('part-4')
 for(const t of [0,.5,1]){
  tick(t)
  // Shoot from the opening to the surrounding epidermis and back in
  // from the other side to the outermost guard-cell wall.
  const center=pos(guards[0]).setY(pos(bottom).y)
  for(const side of [-1,1])for(let j=-24;j<=24;j++){
   const p=center.clone().add(v(0,.031,j*.011)),d=v(side,0,0)
   ray.set(p,d)
   const socketHit=ray.intersectObject(socket,false)[0]
   ray.set(p.clone().addScaledVector(d,.5),d.clone().negate())
   const guardHit=ray.intersectObjects(guards,false)[0]
   assert(socketHit&&guardHit)
   socketError=Math.max(socketError,guardHit.point.distanceTo(socketHit.point))
  }
  for(const z of [-.15,0,.15]){
   ray.set(center.clone().add(v(0,-1,z)),v(0,1,0))
   assert.equal(ray.intersectObjects([bottom,one('part-3')],true).length,0,'气孔被封住')
  }
 }
})
console.log({groups,frames,markerGap,drift,wingGap,stripeError,socketError})
assert(markerGap>.02&&drift<1e-6,'菜豆标记贴合')
assert(wingGap>.03&&stripeError<.004,'成虫金环或蛹体纹路')
assert(socketError<1e-6,'保卫细胞与周围表皮接合')
