import assert from 'node:assert/strict'
import {BackSide,Box3,Raycaster,Vector3} from 'three'
import {advancedModels} from '../src/advanced-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const ray=new Raycaster()
const groups=['航线图板','千米方格网','等航程弧线','航线夹角','夹角圆弧','航程三角形',
 '可调航线','基准航线','终点标记环','出发港口','终点连线','描线光点']
let scenes=0,anchors=0,frames=0,clearance=Infinity
for(let step=0;step<4;step++)for(let a=3;a<=6;a++)for(let degrees=30;degrees<=150;degrees+=5){
 const k=makeKit()
 k.glow=()=>{}
 try{
  advancedModels.cosine(k,[a,degrees],step)
  const parts=studyParts(k,{id:'cosine'})
  const expected=new Set(groups)
  if(step)expected.add('垂线与直角标')
  if(step&&degrees!==90)expected.add('水平投影')
  assert.deepEqual(new Set(parts.map(o=>o.name)),expected)
  const nodes=name=>parts.find(o=>o.name===name).nodes
  const back=k.root.children.filter(o=>o.material?.side===BackSide&&o.layers.isEnabled(0))
  assert.equal(back.length,2)
  const batch=back.find(o=>o.userData.helper),cursor=back.find(o=>o!==batch)
  const panel=new Box3().setFromObject(nodes('航线图板')[0],true)
  const print=new Box3().setFromObject(batch,true)
  clearance=Math.min(clearance,panel.min.z-print.max.z)
  assert(print.min.x> -3.15&&print.max.x<3.15&&print.min.y>panel.min.y&&print.max.y<panel.max.y)
  near(print.min.z,k.rearZ)
  const t=degrees*Math.PI/180,P=new Vector3(0,-1.58,0)
  const A=new Vector3(.57*a*Math.cos(t),.57*a*Math.sin(t)-1.58,0)
  const B=new Vector3(2.28,-1.58,0)
  const points=[A,B,P,A.clone().lerp(B,.5)]
  assert.equal(k.labels.length,step<2?3:4)
  // Probe the actual batch from both sides. Each rear caption belongs
  // on a coloured disc at the same XY as its original front anchor.
  for(const [i,label] of k.labels.entries()){
   const point=points[i]
   near(label.anchor.getWorldPosition(new Vector3()).distanceTo(point),0)
   ray.layers.set(0)
   ray.set(point.clone().setZ(-1),new Vector3(0,0,1))
   near(ray.intersectObject(batch)[0].point.z,k.rearZ)
   ray.set(point.clone().setZ(1),new Vector3(0,0,-1))
   assert.equal(ray.intersectObjects(back).length,0)
   anchors++
  }
  ray.layers.set(1)
  for(const [name,start,end] of [['可调航线',P,A],['基准航线',P,B],['终点连线',A,B]]){
   for(const w of [.15,.4,.8]){
    const p=start.clone().lerp(end,w).setZ(-1)
    ray.set(p,new Vector3(0,0,1))
    assert(ray.intersectObjects(nodes(name)).some(hit=>hit.point.z<panel.min.z),name)
   }
  }
  assert.equal(k.controls.size,1)
  const [[dot,{project}]]=k.controls
  const values=project(A.x,A.y)
  near(values[0],a);near(values[1],degrees)
  assert.equal(dot.userData.assembly.name,'可调航线')
  for(const phase of [0,.23,.5,1,.23,0]){
   k.ticks.forEach(fn=>fn(phase));k.root.updateMatrixWorld(true)
   const position=step<2?P.clone().lerp(A,phase):A.clone().lerp(B,phase)
   near(cursor.position.x,position.x);near(cursor.position.y,position.y)
   assert(cursor.position.z<k.rearZ)
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
assert(clearance>.002)
console.log('cosine rear',{scenes,anchors,frames,clearance})
