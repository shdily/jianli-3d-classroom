// node tests/rig25-reflectionbench.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/reflectionbench.js'
import {dispose} from '../src/primitives.js'

const V=T.Vector3,near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
const world=o=>o.getWorldPosition(new V())
const frame=(o,parent)=>parent.matrixWorld.clone().invert().multiply(o.matrixWorld)
const points=(o,parent)=>{
 const p=o.geometry.attributes.position,m=frame(o,parent)
 return Array.from({length:p.count},(_,j)=>new V().fromBufferAttribute(p,j).applyMatrix4(m))
}
const box=(o,parent)=>new T.Box3().setFromPoints(points(o,parent))
const cells=[]
globalThis.document={createElement:()=>({getContext:()=>({
 fillText(){},drawImage(image,x,y){cells.push({x,y,w:image.width,h:image.height})}
})})}
let peak=0,picks=0,layouts=0,clearance=Infinity,maxError=0

// The drawing layer must contain every source triangle in its original
// finish. Match complete instance transforms and merged vertex positions.
function verifyBatches(root){
 const sources=[],batches=[]
 let calls=0
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  if(o.userData.batchSource){
   assert.ok(o.layers.isEnabled(1)&&!o.layers.isEnabled(0))
   sources.push(o)
  }
  if(!o.layers.isEnabled(0))return
  calls+=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
  if(o.userData.helper)batches.push(o)
 })
 peak=Math.max(peak,calls)
 assert.ok(sources.length>220&&calls<90)
 const print=batches.find(o=>o.material.map)
 assert.equal(cells.length,53)
 const uv=print.geometry.attributes.uv,{width,height}=print.material.map.image
 for(const [i,{x,y,w,h}] of cells.entries()){
  const v=4*i
  near(uv.getX(v),x/width);near(uv.getX(v+1),(x+w)/width)
  near(uv.getY(v),1-y/height);near(uv.getY(v+2),1-(y+h)/height)
  assert.ok(x>=10&&y>=10&&x+w<=width-10&&y+h<=height-10)
  for(const c of cells.slice(0,i))assert.ok(x>=c.x+c.w||c.x>=x+w||y>=c.y+c.h||c.y>=y+h)
 }
 if(layouts>0)return
 const remaining=new Set(sources)
 for(const batch of batches.filter(o=>o.isInstancedMesh)){
  for(let i=0;i<batch.count;i++){
   const m=new T.Matrix4()
   batch.getMatrixAt(i,m)
   const source=sources.find(o=>remaining.has(o)&&o.material===batch.material&&
    o.matrixWorld.elements.every((x,j)=>Math.fround(x)===m.elements[j]))
   assert.ok(source)
   assert.deepEqual(source.geometry.attributes.position.array,batch.geometry.attributes.position.array)
   remaining.delete(source)
  }
 }
 for(const batch of batches.filter(o=>!o.isInstancedMesh)){
  const candidates=[...remaining].filter(o=>o.material===batch.material)
  const vertices=o=>{
   const p=o.geometry.attributes.position,idx=o.geometry.index,v=new V()
   return Array.from({length:idx?.count??p.count},(_,i)=>
    v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld).toArray().map(Math.fround).join())
  }
  assert.deepEqual(candidates.flatMap(vertices).sort(),vertices(batch).sort())
  candidates.forEach(o=>remaining.delete(o))
 }
 assert.equal(remaining.size,0)
}

for(let i=0;i<11;i++){
 cells.length=0
 const {root,update}=lab.create([1,i,i%5,i%9,i%3])
 try{
  root.updateMatrixWorld(true)
  const get=name=>root.getObjectByName(name)
  verifyBatches(root)
  const dial=get('量角尺'),base=box(get('角尺底'),dial)
  for(let j=-90;j<=90;j+=5)near(box(get('角刻'+j),dial).min.z,base.max.z)
  const trim=box(get('角尺内缘'),dial)
  near(trim.min.z,base.max.z)
  const tabs=points(get('角尺联动架'),dial).filter(p=>Math.abs(p.x)>1.58)
  clearance=Math.min(clearance,trim.min.y-Math.max(...tabs.map(p=>p.y)))
  near(box(get('靶带滑轨'),dial).max.z,box(get('靶面'),dial).min.z)
  const lamp=get('光源头'),neck=get('灯头接环'),body=get('灯壳')
  near(box(get('灯头滑座'),lamp).min.z,box(get('灯轨位'+i).children[1],lamp).max.z)
  near(box(get('出光口'),lamp).max.y,box(neck,lamp).min.y)
  const outlet=lamp.worldToLocal(world(get('光源点')))
  near(outlet.x,0);near(outlet.y,box(get('出光口'),lamp).min.y)
  // Cast through the ferrule lip into the actual rounded case. The
  // cylinder's central axis alone does not detect an overhanging rim.
  const dir=new V(0,1,0).transformDirection(lamp.matrixWorld)
  const rim=points(neck,lamp).filter(p=>p.y>neck.position.y)
  assert.ok(rim.length>40)
  for(const p of rim){
   const start=lamp.localToWorld(p).addScaledVector(dir,-.02)
   const [hit]=new T.Raycaster(start,dir).intersectObject(body)
   assert.ok(hit)
   maxError=Math.max(maxError,Math.abs(hit.distance-.02))
  }
  // The same label must pick the same detent with either raycaster.
  for(const [slot,key,count] of [[1,'方位键',11],[4,'半角键',3],[3,'靶心键',9]]){
   for(let j=0;j<count;j++)for(const both of [false,true]){
    const point=world(get(key+(slot===3?10*j:j)))
    const ray=new T.Raycaster(point.setZ(2),new V(0,0,-1))
    if(both)ray.layers.enable(1)
    let o=ray.intersectObject(root)[0].object
    while(o&&o.userData.slot===undefined)o=o.parent
    assert.equal(o?.userData.slot,slot)
    assert.equal(o.userData.value,j)
    picks++
   }
  }
  update(2.4)
  near(world(get('光点')).distanceTo(world(get('入射点'))),0)
  layouts++
 }finally{dispose(root)}
}
delete globalThis.document
assert.ok(maxError<2e-6&&clearance>.019)
console.log({layouts,picks,peak,maxError,clearance})
