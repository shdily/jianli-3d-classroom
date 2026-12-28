// node tests/free-framing.mjs [--mixed] [bench ...]
// Default: dense rotation sweep of the first preset. With --mixed also
// exercise moving assemblies, presets and combinations of slot limits.
import assert from 'node:assert/strict'
import * as T from 'three'
import {benches,loadBench} from '../src/free-catalog.js'
import {benchFrame} from '../src/free-framing.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const mixed=process.argv.includes('--mixed')
const selected=process.argv.slice(2).filter(k=>k!=='--mixed')
const keys=selected.length?selected:Object.keys(benches)
const failures=[]
let peak=0,views=0,combos=0,frames=0
function layouts(lab){
 if(!mixed)return [lab.presets[0].values]
 const setups=new Map(lab.presets.map(({values})=>[values.join(),values]))
 for(const pair of [[0,0],[1,1],[0,1],[1,0],[.25,.75],[.75,.25],[.5,.5]]){
  const values=lab.slots.map(({options},i)=>Math.round((options.length-1)*pair[i%2]))
  setups.set(values.join(),values)
 }
 return setups.values()
}
function samples(root){
 const points=[],matrix=new T.Matrix4(),p=new T.Vector3()
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{
  if(!o.isMesh&&!(mixed&&(o.isPoints||o.isLine)))return
  if(!o.layers.isEnabled(0)||o.material?.opacity<(mixed?.06:.18)||o.userData.helper)return
  const g=o.geometry,a=g.attributes.position
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)}
   else matrix.copy(o.matrixWorld)
   const start=g.drawRange.start,end=Math.min(start+g.drawRange.count,g.index?.count??a.count)
   for(let j=start;j<end;j+=Math.ceil((end-start)/(mixed?41:84))){
    p.fromBufferAttribute(a,g.index?g.index.getX(j):j).applyMatrix4(matrix)
    points.push(p.clone())
   }
  }
 })
 assert(points.length)
 return points
}
for(const key of keys){
 const {lab}=await loadBench(key)
 for(const values of layouts(lab))inspect(key,lab,values)
}
function inspect(key,lab,values){
 const k=lab.create(values.slice())
 combos++
 try{
  const pose=benches[key].pose
  const view={lab:true,scale:1,distance:16,focus:new T.Vector3(),config:benchFrame(key,pose)}
  const camera=new T.PerspectiveCamera(30,1,.04,98)
  const matrix=new T.Matrix4(),v=new T.Vector3()
  let worst=0,at
  function aim(yaw,pitch,scale=1){
   Object.assign(view,{yaw,pitch,scale})
   Museum.prototype.aim.call(view)
   return camera.projectionMatrix.elements[5]
  }
  const duration=Number.isFinite(k.duration)?k.duration:8
  const snapshots=(mixed&&duration?[0,.27,.53,.83,1]:[0]).map(f=>{
   const t=f*duration
   k.update(t);k.flush?.();frames++
   return [t,samples(k.root)]
  })
  function check(yaw,pitch){
   aim(yaw,pitch)
   matrix.multiplyMatrices(view.camera.projectionMatrix,view.camera.matrixWorldInverse)
   for(const [t,points] of snapshots){
    let edge=0
    for(const point of points){
     v.copy(point).applyMatrix4(matrix)
     edge=Math.max(edge,Math.abs(v.x),Math.abs(v.y))
    }
    if(edge>worst){worst=edge;at=[view.dimensions,yaw,pitch,t]}
    assert(Number.isFinite(edge),key)
    views++
   }
  }
  const sizes=mixed?[[871,526],[318,364],[852,335]]:[[788,380],[393,352],[300,380]]
  for(const [w,h] of sizes){
   view.dimensions=[w,h]
   view.camera=camera
   camera.aspect=w/h
   const initial=aim(...pose)
   assert(Math.abs(initial-32/(Math.max(5.7,9.3*h/w)*1.068))<1e-8,key+' 初始取景')
   assert(Math.abs(aim(pose[0]+2*Math.PI,pose[1])-initial)<1e-8,key+' 整周复位')
   const side=aim(1.68,-.94)
   assert(Math.abs(aim(1.68,-.94,1.2)/side-1.2)<1e-8,key+' 放大倍率')
   check(...pose)
   if(mixed){
    for(const [a,b] of [[.066,.066],[-.09,-.09],[.12,-.12],[-.16,.16],[.17,.03],[-.18,-.01]])check(pose[0]+a,pose[1]+b)
    for(const [a,b] of [[0,0],[0,.55],[0,1.55],[Math.PI,0],[0,-1.45],[.785,.865],[1.55,.62],
     [1.57,-.27],[2.46,-.79],[2.18,1.32],[-.943,-1.3],[-1.28,.85],[-2.76,.61],[-2,-.98]])check(a,b)
   }else{
    for(const pitch of [-1.26,-.94,-.53,-.18,0,.24,.62,1.15,1.56]){
     for(let i=0;i<16;i++)check(i*Math.PI/8,pitch)
    }
    for(const d of [-.12,-.04,.04,.12])check(pose[0]+d,pose[1]+d)
   }
   view.camera=new T.OrthographicCamera(-1,1,1,-1,.04,98)
   check(0,0)
   if(lab.setupTour)check(0,Math.PI/2)
  }
  if(worst>1)failures.push({key,values,worst,at})
  peak=Math.max(peak,worst)
 }finally{dispose(k.root)}
}
console.log({benches:keys.length,combos,frames,views,peak})
assert.deepEqual(failures,[])
