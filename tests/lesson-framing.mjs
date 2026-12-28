// Exercise the production lesson camera with real mesh samples. The test
// projects vertices independently of the silhouette used to choose the lens.
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'

globalThis.matchMedia=()=>({matches:true})
const {Stage}=await import('../src/stage.js')
const ctx=new Proxy({measureText:t=>({width:String(t).length*12})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>ctx})}

function vertices(root){
 const points=[],matrix=new T.Matrix4(),p=new T.Vector3()
 root.traverseVisible(o=>{
  if(!(o.isMesh||o.isLine||o.isPoints)||!o.layers.isEnabled(0)||o.material?.visible===false||o.material?.opacity<.02)return
  const g=o.geometry,a=g.attributes.position
  const start=g.drawRange.start,end=Math.min(start+g.drawRange.count,g.index?.count??a.count)
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)}
   else matrix.copy(o.matrixWorld)
   for(let j=start;j<end;j+=Math.ceil((end-start)/69)){
    p.fromBufferAttribute(a,g.index?g.index.getX(j):j).applyMatrix4(matrix)
    points.push(p.x,p.y,p.z)
   }
  }
 })
 assert(points.length>0)
 return points
}

// Start with the requested timestamp, as when scrubbing directly into a
// lesson. Keep the original full playback sweep as the default.
const extremes=process.argv.includes('--extremes'),reverse=process.argv.includes('--reverse')
const times=reverse?[1,.75,.44,.22,0]:extremes?[.55,.89,1,0,.16]:[0,.21,.37,.46,.65,.8,.91,1]
const sizes=extremes?[[1096,536,143],[304,380,151]]:[[1017,561,112],[344,460,122]]
function presets(c){
 const sets=[c.params.map(p=>p.value)]
 if(extremes)for(const keys of [['min','min'],['max','max'],['min','max'],['max','min']]){
  sets.push(normalize(c,c.params.map((p,i)=>p[keys[i%2]])))
 }
 return [...new Map(sets.map(v=>[v.join(),v])).values()]
}
const ids=process.argv.slice(2).filter(id=>!['--extremes','--reverse'].includes(id))
const selected=catalog.filter(c=>!ids.length||ids.includes(c.id))
assert(selected.length)
let poses=0,frames=0,combos=0
const failures=[]
for(const course of selected)for(const values of presets(course))for(let step=0;step<4;step++){
 if(step===0)combos++
 const k=makeKit()
 try{
  models[course.id](k,values,step)
  const camera=new T.PerspectiveCamera(30,1,.1,65)
  const view=Object.assign(Object.create(Stage.prototype),{
   k,camera,course,step,pan:[0,0],renderer:{render(){}},footprint(){},labels:{},showLabels:false,updateGizmo(){}
  })
  const matrix=new T.Matrix4(),point=new T.Vector3(),[a,b,z]=k.pose
  const angles=[[a,b],[0,0],[.7,.64],[1.57,.9],[2.35,1.32],[Math.PI,-.27],[-1.57,-1.2],
   [1.57,1.57],[0,1.57],[.52,-.75],[-2.3,-1.1],[-1.25,.88],[1.3,-.48],[2.75,.82],[-2.99,.6],[.95,1.55]]
  const lenses=new Map()
  for(const u of times){
   Object.assign(view,{u,w:1017,h:561,dock:112})
   view.pose=view.target=[...k.pose]
   view.draw(16);k.root.updateMatrixWorld(true);frames++
   const vs=vertices(k.root),ticks=k.ticks
   // Freeze one sampled pose while rotating the observer around it.
   k.ticks=[]
   for(const [w,h,dock] of sizes){
    Object.assign(view,{w,h,dock})
    for(const [yaw,pitch] of angles){
     view.pose=view.target=[yaw,pitch,z]
     view.draw(16);poses++
     const key=[w,yaw,pitch].join()
     if(u===times[0])lenses.set(key,camera.fov)
     assert.equal(camera.fov,lenses.get(key),course.id+' camera moved during playback')
     matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
     let edge=-Infinity
     for(let i=0;i<vs.length;i+=3){
      point.fromArray(vs,i).applyMatrix4(matrix)
      edge=Math.max(edge,(Math.abs(point.x)-1)*w/2,(point.y-1)*h/2,-(point.y+1)*h/2+dock)
     }
     if(!(edge<=.1))failures.push({id:course.id,values,step,u,w,yaw,pitch,edge})
    }
   }
   k.ticks=ticks
  }
  // Explicit magnification remains relative to the framed overview.
  view.pose=view.target=[a,b,z];view.draw(16)
  const scale=camera.projectionMatrix.elements[5]
  view.pose=view.target=[a,b,z*1.5];view.draw(16)
  assert(Math.abs(camera.projectionMatrix.elements[5]/scale-1.5)<1e-6,course.id+' zoom')
 }finally{dispose(k.root)}
}
console.log({courses:selected.length,combos,frames,poses,clipped:failures.length})
assert.deepEqual(failures.slice(0,10),[])
