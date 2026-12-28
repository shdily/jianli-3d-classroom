// node tests/free-framing.mjs [bench ...]
// Rotate the first preset, including the intermediate views a drag crosses.
import assert from 'node:assert/strict'
import * as T from 'three'
import {benches,loadBench} from '../src/free-catalog.js'
import {benchFrame} from '../src/free-framing.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const keys=process.argv.length>2?process.argv.slice(2):Object.keys(benches)
const failures=[]
let peak=0,views=0
function samples(root){
 const points=[],matrix=new T.Matrix4(),p=new T.Vector3()
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.isEnabled(0)||o.material?.opacity<.18||o.userData.helper)return
  const g=o.geometry,a=g.attributes.position
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)}
   else matrix.copy(o.matrixWorld)
   const start=g.drawRange.start,end=Math.min(start+g.drawRange.count,g.index?.count??a.count)
   for(let j=start;j<end;j+=Math.ceil((end-start)/84)){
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
 const k=lab.create(lab.presets[0].values.slice())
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
  k.update(0);k.flush?.()
  const points=samples(k.root)
  function check(yaw,pitch){
   aim(yaw,pitch)
   matrix.multiplyMatrices(view.camera.projectionMatrix,view.camera.matrixWorldInverse)
   let edge=0
   for(const point of points){
    v.copy(point).applyMatrix4(matrix)
    edge=Math.max(edge,Math.abs(v.x),Math.abs(v.y))
   }
   if(edge>worst){worst=edge;at=[view.dimensions,yaw,pitch]}
   assert(Number.isFinite(edge),key)
   views++
  }
  for(const [w,h] of [[788,380],[393,352],[300,380]]){
   view.dimensions=[w,h]
   view.camera=camera
   camera.aspect=w/h
   const initial=aim(...pose)
   assert(Math.abs(initial-32/(Math.max(5.7,9.3*h/w)*1.068))<1e-8,key+' 初始取景')
   assert(Math.abs(aim(pose[0]+2*Math.PI,pose[1])-initial)<1e-8,key+' 整周复位')
   const side=aim(1.68,-.94)
   assert(Math.abs(aim(1.68,-.94,1.2)/side-1.2)<1e-8,key+' 放大倍率')
   check(...pose)
   for(const pitch of [-1.26,-.94,-.53,-.18,0,.24,.62,1.15,1.56]){
    for(let i=0;i<16;i++)check(i*Math.PI/8,pitch)
   }
   for(const d of [-.12,-.04,.04,.12])check(pose[0]+d,pose[1]+d)
   view.camera=new T.OrthographicCamera(-1,1,1,-1,.04,98)
   check(0,0)
   if(lab.setupTour)check(0,Math.PI/2)
  }
  if(worst>1)failures.push({key,worst,at})
  peak=Math.max(peak,worst)
 }finally{dispose(k.root)}
}
console.log({benches:keys.length,views,peak})
assert.deepEqual(failures,[])
