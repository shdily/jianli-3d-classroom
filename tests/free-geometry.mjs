// node tests/free-geometry.mjs [bench ...]
// Sample the same camera and picking rules as free-studio. This is neither
// a collision detector nor a measurement of GPU time or label legibility.
import assert from 'node:assert/strict'
import * as T from 'three'
import {benches,loadBench} from '../src/free-catalog.js'
import {Museum} from '../src/museum.js'
import {benchFrame} from '../src/free-framing.js'
import {dispose} from '../src/primitives.js'

const keys=process.argv.length>2?[...new Set(process.argv.slice(2))]:Object.keys(benches)
for(const key of keys)assert(Object.hasOwn(benches,key),'未知装置 '+key)
// Keep the label planes for framing, geometry cost and pointer occlusion.
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}

function camera(key,yaw,pitch,front=false){
 const camera=front?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,930/570,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[930,570],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:benchFrame(key,benches[key].pose)})
 return camera
}
function layouts(lab){
 const cases=new Map()
 const add=v=>cases.set(v.join(','),v)
 for(const p of lab.presets)add(p.values)
 for(const [i,slot] of lab.slots.entries())for(const j of slot.options.keys()){
  const v=lab.presets[0].values.slice()
  v[i]=j
  add(v)
 }
 return [...cases.values()]
}
function finite(array,what){
 for(let i=0;i<array.length;i++)if(!Number.isFinite(array[i]))throw Error(what+' 第 '+i+' 项非有限')
}
function same(a,b){
 if(a.length!==b.length)return false
 for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>1e-6)return false
 return true
}
const equal=(a,b)=>same(a.pose,b.pose)&&a.buffers.length===b.buffers.length&&a.buffers.every((v,i)=>same(v,b.buffers[i]))
const snapshot=({pose,buffers})=>({pose,buffers:buffers.map(v=>v.slice())})

function frame(model,t,projection){
 const {root}=model
 model.update(t)
 model.flush?.()
 root.updateMatrixWorld(true)
 const checked=new Set(),shown=new Set(),pose=[],buffers=[]
 root.traverse(o=>{
  finite(o.matrix.elements,o.name+' 局部矩阵')
  finite(o.matrixWorld.elements,o.name+' 世界矩阵')
  const g=o.geometry
  if(!g)return
  if(o.isInstancedMesh){
   assert(Number.isInteger(o.count)&&o.count>=0&&o.count<=o.instanceMatrix.count,o.name+' 实例数无效')
   finite(o.instanceMatrix.array,o.name+' 实例矩阵')
  }
  if(checked.has(g))return
  checked.add(g)
  for(const [key,a] of Object.entries(g.attributes))finite(a.array,o.name+' '+key)
  if(g.index)for(const i of g.index.array){
   if(!Number.isInteger(i)||i<0||i>=g.attributes.position.count)throw Error(o.name+' 顶点索引越界')
  }
 })

 const clip=new T.Box3(),p=new T.Vector3(),world=new T.Matrix4(),mvp=new T.Matrix4()
 let calls=0,triangles=0,outside=''
 root.traverseVisible(o=>{
  const g=o.geometry,pos=g?.attributes.position
  if(!pos?.count||!o.layers.isEnabled(0))return
  const instances=o.isInstancedMesh?o.count:1
  const n=g.index?.count??pos.count
  const {start,count}=g.drawRange,end=Math.min(n,start+count)
  if(!instances||end<=start)return
  const groups=Array.isArray(o.material)?g.groups:[{start:0,count:n,materialIndex:0}]
  for(const group of groups){
   const material=Array.isArray(o.material)?o.material[group.materialIndex]:o.material
   const a=Math.max(start,group.start),b=Math.min(end,group.start+group.count)
   if(!material?.visible||b<=a)continue
   const passes=material.transparent&&material.side===T.DoubleSide&&!material.forceSinglePass?2:1
   calls+=passes
   if(o.isMesh)triangles+=passes*instances*Math.floor((b-a)/3)
   if(material.opacity<=0)continue
   pose.push(...o.matrixWorld.elements,a,b,instances,material.opacity)
   if(material.color)pose.push(...material.color.toArray())
   if(!shown.has(g)){
    shown.add(g)
    if(g.index){
     const indices=g.index.array.subarray(start,end)
     buffers.push(indices)
     // Indexed meshes can retain vertices from a longer trajectory in
     // unused storage. Compare only the positions selected by drawRange.
     if(start||end<n){
      const active=new Float64Array(indices.length*3)
      for(let k=0;k<indices.length;k++)p.fromBufferAttribute(pos,indices[k]).toArray(active,3*k)
      buffers.push(active)
     }else buffers.push(pos.array)
    }else buffers.push(pos.array.subarray(start*pos.itemSize,end*pos.itemSize))
   }
   if(o.isInstancedMesh)buffers.push(o.instanceMatrix.array.subarray(0,16*instances))
   for(let j=0;j<instances;j++){
    if(o.isInstancedMesh){
     o.getMatrixAt(j,world)
     world.premultiply(o.matrixWorld)
    }else world.copy(o.matrixWorld)
    mvp.multiplyMatrices(projection,world)
    for(let i=a;i<b;i++){
     p.fromBufferAttribute(pos,g.index?g.index.getX(i):i).applyMatrix4(mvp)
     clip.expandByPoint(p)
     if(!outside&&Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1.00001)
      outside=o.name||o.parent?.name||g.type
    }
   }
  }
 })
 assert(!clip.isEmpty(),'没有可见几何')
 finite([...clip.min.toArray(),...clip.max.toArray(),...pose],'投影或材质')
 return {pose,buffers,calls,triangles,outside,span:clip.getSize(new T.Vector3()).multiplyScalar(.5)}
}

function controls(model,lab,values,views,drag,warn){
 const {root,stops}=model,targets=lab.slots.map(()=>[]),handles=[]
 root.traverseVisible(o=>{
  const {slot,value,slide}=o.userData
  if(slot===undefined&&!slide)return
  assert(Number.isInteger(slot)&&lab.slots[slot],o.name+' 槽位无效')
  if(value!==undefined)assert(Number.isInteger(value)&&value>=0&&value<lab.slots[slot].options.length,o.name+' 选项无效')
  targets[slot].push(o)
  if(slide)handles.push(o)
 })
 const ray=new T.Raycaster()
 ray.layers.enable(1)
 function hits(camera,world){
  const p=world.clone().project(camera)
  if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1)return []
  return Museum.prototype.hit.call({camera,ray,k:model},(1+p.x)/2,(1-p.y)/2)
 }
 function picked(camera,point){
  // A click skips decoration. A drag must start on the foremost handle.
  for(const hit of hits(camera,point))for(let o=hit.object;o;o=o.parent)
   if(Number.isInteger(o.userData.slot))return o.userData.slot
 }
 let covered=0
 for(const [slot,nodes] of targets.entries()){
  if(!nodes.length){warn('没有点选标记 '+lab.slots[slot].name);continue}
  const hit=nodes.some(o=>{
   const origin=o.getWorldPosition(new T.Vector3())
   if(picked(views.初始,origin)===slot)return true
   return picked(views.初始,new T.Box3().setFromObject(o).getCenter(new T.Vector3()))===slot
  })
  if(hit)covered++
  else warn('初始视角未采到点选 '+lab.slots[slot].name)
 }
 if(!handles.length)warn('没有可见拖柄')
 for(const handle of handles){
  const slot=handle.userData.slot
  assert(Array.isArray(stops)&&stops.length===lab.slots[slot].options.length,'拖柄档位数不符')
  const points=stops.map(v=>v.clone().applyMatrix4(root.matrixWorld))
  for(const p of points)finite(p.toArray(),'拖柄档位')
  for(const [label,view] of Object.entries(views)){
   drag[label].probes++
   const start=points[values[slot]]
   let o=hits(view,start)[0]?.object
   while(o&&!o.userData.slide)o=o.parent
   if(o!==handle)warn(label+'视角未命中拖柄 '+handle.name)
   else drag[label].hits++
   const p=start.clone().project(view)
   const distances=points.map(q=>{
    const d=q.clone().project(view).sub(p)
    return Math.hypot(d.x*130,d.y*80)
   })
   if(Math.max(...distances)<14)warn(label+'视角约 260 px 画布上拖动距离不足 14 px')
  }
 }
 return covered
}

async function inspect(key){
 const {lab}=await loadBench(key),cases=layouts(lab)
 const views={初始:camera(key,...benches[key].pose),正面:camera(key,0,0,true),俯视:camera(key,0,lab.setupTour?Math.PI/2:1.56,!!lab.setupTour)}
 const drag=Object.fromEntries(Object.keys(views).map(k=>[k,{hits:0,probes:0}]))
 const projection=new T.Matrix4().multiplyMatrices(views.初始.projectionMatrix,views.初始.matrixWorldInverse)
 const warnings=new Map(),low=new T.Vector3(Infinity,Infinity,Infinity),high=new T.Vector3()
 let frames=0,rewinds=0,calls=0,triangles=0,picks=0,location,initialCost
 function warn(message){
  if(!warnings.has(message))warnings.set(message,{first:location,count:0})
  warnings.get(message).count++
 }
 for(const [i,values] of cases.entries()){
  location=values.join(',')
  const model=lab.create(values.slice())
  try{
   const duration=model.duration??Infinity
   assert(typeof duration==='number'&&duration>=0,'演示时长无效')
   if(!Number.isFinite(duration))warn('没有有限终点，按前 8 秒采样')
   if(!i&&!duration)warn('首套预设静止')
   const end=duration===Infinity?8:duration
   const saved=new Map()
   let moved=false
   for(const phase of end?[0,.347,.5,.837,1,.347,0]:[0]){
    location=values.join(',')+' @ '+phase
    const state=frame(model,end*phase,projection)
    initialCost??={calls:state.calls,triangles:state.triangles}
    if(state.calls>2*initialCost.calls||state.triangles>2*initialCost.triangles)
     warn('提交次数或三角形数超过首预设首帧的两倍')
    frames++
    calls=Math.max(calls,state.calls)
    triangles=Math.max(triangles,state.triangles)
    low.min(state.span);high.max(state.span)
    if(state.outside)warn('初始视角顶点出框 '+state.outside)
    if(saved.has(phase)){
     assert(equal(saved.get(phase),state),'回拖后可见变换、绘制范围或顶点不一致')
     rewinds++
    }else if(phase===0||phase===.347){
     saved.set(phase,snapshot(state))
     if(phase===0)picks+=controls(model,lab,values,views,drag,warn)
    }
    if(phase&&!moved)moved=!equal(saved.get(0),state)
   }
   if(end&&!moved)warn('有时长但未采到画面变化')
  }catch(error){
   throw new Error(key+' '+location+' '+error.message,{cause:error})
  }finally{dispose(model.root)}
 }
 const span=k=>Math.round(low[k]*100)+'–'+Math.round(high[k]*100)+'%'
 console.log(key,lab.title,cases.length+' 套',frames+' 帧',rewinds+' 次回拖',
  '首视角宽 '+span('x')+'，高 '+span('y'),'点选 '+picks+'/'+cases.length*lab.slots.length,
  '拖柄 '+Object.entries(drag).map(([view,n])=>view+' '+n.hits+'/'+n.probes).join('、'),
  '单屏估算峰值 '+calls+' 次提交、'+triangles+' 个三角形')
 for(const [message,{first,count}] of warnings)console.warn(key,message,'×'+count,'首例 '+first)
}
for(const key of keys)await inspect(key)
delete globalThis.document
console.log('仅抽查预设与首预设单槽替换。射线采样和几何投影无法确认文字可读性、部件间碰撞或穿模。绘制量为估算，未测 GPU 帧率。')
