import assert from 'node:assert/strict'
import * as T from 'three'
import {activities} from '../src/activities.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'

// Reuse the lesson camera, animation clock and batch flush. Only the texture
// painters and GPU output are stubbed, as this test runs without a browser.
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
globalThis.matchMedia=()=>({matches:true})
const {Stage}=await import('../src/stage.js')
const same=(a,b)=>a===b||a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<1e-6)
const visible=m=>m?.visible&&m.opacity>.005
const inFrame=(v,s)=>Math.abs(v.z)<1&&Math.abs(v.x)<1&&v.y<1&&v.y>2*s.dock/s.h-1

// Three uploads a buffer again when its version changes. Keep the values,
// so rewriting identical vertices or replacing a buffer cannot fake motion.
const buffers=new WeakMap(),empty=[]
function snapshot(attr,id,limit){
 if(!attr)return empty
 const data=attr.data??attr,prev=buffers.get(data)
 if(prev&&prev.version===data.version&&prev.limit===limit)return prev.values
 if(limit===undefined)assert.ok(data.array.every(Number.isFinite),id+' 无效顶点')
 else assert.ok(data.array.every(i=>i>=0&&i<limit),id+' 顶点索引越界')
 const values=data.array.slice()
 buffers.set(data,{version:data.version,limit,values})
 return values
}

// Pick rendered meshes, including layer-0 instances whose regular picking
// is disabled in favour of layer-1 controls. Aim at triangle interiors so
// hollow parts (e.g. the expanding wavefronts) are sampled on the surface.
function motionInView(meshes,moving,s){
 const ray=new T.Raycaster(),v=new T.Vector3(),vertex=new T.Vector3()
 for(const mesh of moving){
  const g=mesh.geometry
  const {start,count}=g.drawRange,pos=g.attributes.position
  const triangles=Math.floor(Math.min(count,(g.index?.count??pos.count)-start)/3)
  if(!triangles)continue
  for(const f of [.17,.39,.64,.82,.96]){
   const corner=start+3*Math.floor(f*triangles)
   v.set(0,0,0)
   for(let i=corner;i<corner+3;i++)v.add(vertex.fromBufferAttribute(pos,g.index?g.index.getX(i):i))
   v.divideScalar(3).applyMatrix4(mesh.matrixWorld).project(s.camera)
   if(!inFrame(v,s))continue
   ray.setFromCamera(v,s.camera)
   for(const hit of ray.intersectObjects(meshes,false)){
    const m=Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material
    if(!visible(m))continue
    if(moving.has(hit.object))return true
    if(!m.transparent&&m.depthWrite)break
   }
  }
 }
 return false
}

// A point cloud can have just one moving vertex. Compare the same drawn
// vertex in both uploaded buffers, then cast only as far as its new centre.
function pointMotionInView(meshes,points,s){
 const ray=new T.Raycaster(),before=new T.Vector3(),now=new T.Vector3(),ndc=new T.Vector3()
 for(const {o,prev,vertices,index,start,end} of points){
  const g=o.geometry,pos=g.attributes.position,m=o.material
  if(Array.isArray(m)||!m.colorWrite||m.size<=0||pos.isInterleavedBufferAttribute||pos.normalized||pos.itemSize!==3)continue
  const original=new T.Matrix4().fromArray(prev.pose)
  for(let i=Math.max(start,prev.pose[16]);i<Math.min(end,prev.pose[17]);i++){
   const j=index.length?index[i]:i
   if(j!==(prev.index.length?prev.index[i]:i)||g.attributes.diameter?.getX(j)<=0)continue
   before.fromArray(prev.vertices,3*j).applyMatrix4(original)
   now.fromArray(vertices,3*j).applyMatrix4(o.matrixWorld)
   if(before.distanceToSquared(now)<=1e-12)continue
   ndc.copy(now).project(s.camera)
   if(!inFrame(ndc,s))continue
   before.project(s.camera)
   if(Math.hypot((ndc.x-before.x)*s.w,(ndc.y-before.y)*s.h)<2)continue
   ray.setFromCamera(ndc,s.camera)
   ray.far=ray.ray.origin.distanceTo(now)
   const blocked=ray.intersectObjects(meshes,false).some(hit=>{
    const mat=hit.object.material
    const surface=Array.isArray(mat)?mat[hit.face.materialIndex]:mat
    return visible(surface)&&!surface.transparent&&surface.depthWrite
   })
   if(!blocked)return true
  }
 }
 return false
}

let frames=0,groups=0,views=0,pointViews=0
const review=[]
for(const x of activities)for(const [trial,values] of [['A',x.a],['B',x.b]]){
 const id=x.id+' / '+x.course+' 第 '+(x.step+1)+' 步 '+trial
 const k=makeKit()
 try{
  models[x.course](k,values,x.step)
  assert.ok(k.ticks.length,id+' 没有动画')
  const s={k,course:{id:x.course},pose:k.pose,target:k.pose,pan:[0,0],labels:{},
   camera:new T.PerspectiveCamera(30,1,.1,65),updateGizmo(){},footprint(){},
   renderer:{render:()=>k.root.updateMatrixWorld(true)}}
  const initial=new Map(),frustum=new T.Frustum(),sphere=new T.Sphere(),projection=new T.Matrix4()
  let moved=false,seen=false
  function sample(t,first=false,checkPoints=false){
   s.u=t
   Stage.prototype.draw.call(s,frames*16)
   frames++
   frustum.setFromProjectionMatrix(projection.multiplyMatrices(s.camera.projectionMatrix,s.camera.matrixWorldInverse))
   const meshes=[],moving=new Set(),points=[]
   let count=0,changed=false,inView=false
   k.root.traverseVisible(o=>{
    const g=o.geometry
    if(!g||!o.layers.isEnabled(0)||!g.drawRange.count||![].concat(o.material).some(visible))return
    const pos=g.attributes.position,vertices=snapshot(pos,id),index=snapshot(g.index,id,pos.count)
    const start=g.drawRange.start,end=Math.min(g.drawRange.count+start,g.index?.count??pos.count)
    if(start>=end)return
    const n=o.isInstancedMesh?o.count:1
    assert.ok(Number.isInteger(n)&&n>=0&&(!o.isInstancedMesh||n<=o.instanceMatrix.count),id+' 实例数量无效')
    for(let i=0;i<n;i++){
     const world=o.isInstancedMesh?new T.Matrix4().fromArray(o.instanceMatrix.array,i*16).premultiply(o.matrixWorld):o.matrixWorld
     const key=o.id+'/'+i,pose=[...world.elements,start,end],prev=initial.get(key)
     assert.ok(pose.every(Number.isFinite),id+' 变换无效 t='+t)
     if(!inView&&o.isMesh){
      if(!g.boundingSphere)g.computeBoundingSphere()
      sphere.copy(g.boundingSphere).applyMatrix4(world)
      inView=sphere.radius>0&&frustum.intersectsSphere(sphere)
     }
     const diff=!prev||!same(prev.pose,pose)||!same(prev.vertices,vertices)||!same(prev.index,index)
     if(first)initial.set(key,{pose,vertices,index})
     else changed ||= diff
     if(!seen&&t>0&&o.isMesh){
      const mesh=new T.Mesh(g,o.material)
      mesh.matrixWorld.copy(world)
      meshes.push(mesh)
      if(diff)moving.add(mesh)
     }else if(checkPoints&&o.isPoints&&prev&&diff){
      points.push({o,prev,vertices,index,start,end})
     }
     count++
    }
   })
   assert.ok(inView,id+' 视野内无实体模型 t='+t)
   for(const {anchor,text} of k.labels){
    let shown=true
    for(let node=anchor;node;node=node.parent)if(!node.visible)shown=false
    if(!shown)continue
    const point=anchor.getWorldPosition(new T.Vector3()).project(s.camera)
    assert.ok(inFrame(point,s),id+' 标注锚点越界 '+text+' t='+t+' 宽 '+s.w)
   }
   if(!first&&t===0)assert.ok(!changed&&count===initial.size,id+' 复位后几何漂移')
   if(t>0){
    moved ||= changed||count!==initial.size
    seen ||= checkPoints?pointMotionInView(meshes,points,s):motionInView(meshes,moving,s)
   }
  }
  for(const [w,h,dock] of [[1000,700,100],[360,430,105]]){
   Object.assign(s,{w,h,dock})
   seen=false
   sample(0,!initial.size)
   const times=[.0932,.291,.437,.677,.879,1]
   for(const t of times)sample(t)
   sample(0)
   // Retry only after the full sequence has missed every moving mesh.
   if(!seen){
    for(const t of times){
     sample(t,false,true)
     if(seen)break
    }
    if(seen)pointViews++
    sample(0)
   }
   views++
   // A sparse ray sample cannot rule out visible edges, lines or sprites.
   if(!seen)review.push(id+' 宽 '+w)
  }
  assert.ok(moved,id+' 只有颜色变化或完全静止')
  groups++
 }finally{dispose(k.root)}
}
assert.ok(groups,'没有模型探究')
if(review.length)console.warn('未射中可见运动网格或粒子，需复核默认视角',review)
console.log('模型探究运动、复位与标注投影通过 · '+activities.length+' 项 · '+groups+' 组 · '+frames+' 帧 · '+(views-review.length)+'/'+views+' 个视图射中运动部件，其中 '+pointViews+' 个由移动粒子确认')
