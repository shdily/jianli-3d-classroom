// Test the unzoomed overview against actual mesh vertices, including motion
// after the initial framing pass, plus the manually selected close-ups.
import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../scripts/workshops.mjs'
import {BenchView} from '../src/bench-view.js'
import {makeKit,dispose} from '../src/primitives.js'
import {defaults} from '../src/experiment-data.js'

const ctx=new Proxy({measureText:t=>({width:String(t).length*12})},{get:(o,p)=>o[p]||(()=>({addColorStop(){}}))})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const ids=process.argv.slice(2)
const selected=experiments.filter(e=>!ids.length||ids.includes(e.id))
assert(selected.length)
let states=0,poses=0,details=0,clipped=0
const misses=[]
function vertices(root){
 const points=[],matrix=new T.Matrix4(),p=new T.Vector3()
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.isEnabled(0)||o.material?.visible===false||o.material?.opacity<.02)return
  const g=o.geometry,a=g.attributes.position
  const start=g.drawRange.start,end=Math.min(start+g.drawRange.count,g.index?.count??a.count)
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)}
   else matrix.copy(o.matrixWorld)
   for(let j=start;j<end;j+=Math.ceil((end-start)/48)){
    p.fromBufferAttribute(a,g.index?g.index.getX(j):j).applyMatrix4(matrix)
    points.push(p.x,p.y,p.z)
   }
  }
 })
 assert(points.length>0)
 return points
}
for(const exp of selected){
 const cases=[defaults(exp),...exp.presets.map(p=>p.values),...['min','max'].map(end=>exp.params.map(p=>p[end]))]
 const seen=new Set()
 let peak=0,where
 for(const values of cases){
  if(seen.has(values.join()))continue
  seen.add(values.join());states++
  const camera=new T.PerspectiveCamera(32,1.51,.04,240)
  const view=Object.assign(Object.create(BenchView.prototype),{camera,focus:new T.Vector3(),frameTime:0,scene:new T.Scene()})
  view.present(exp,values)
  try{
   const matrix=new T.Matrix4(),p=new T.Vector3()
   function update(time){
    view.sample(time);view.k.flush?.();view.k.root.updateMatrixWorld(true)
   }
   update(0);view.aim()
   const distance=camera.position.distanceTo(view.focus)
   for(const time of [0,1.228,4.76]){
    update(time)
    const points=vertices(view.k.root)
    function check(yaw,pitch,aspect){
     view.yaw=yaw;view.pitch=pitch;camera.aspect=aspect
     view.aim()
     matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
     let edge=0
     for(let i=0;i<points.length;i+=3){
      p.fromArray(points,i).applyMatrix4(matrix)
      edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))
     }
     assert(Number.isFinite(edge),exp.id)
     if(edge>1)clipped++
     if(edge>peak){peak=edge;where={values,time,yaw,pitch,aspect}}
     poses++
    }
    check(exp.views[0].yaw,exp.views[0].pitch,1.51)
    assert(Math.abs(camera.position.distanceTo(view.focus)-distance)<1e-6,exp.id+' 动画导致取景漂移')
    for(const pitch of [-1.39,-.79,0,.53,1.18]){
     for(let n=0;n<8;n++)check(n*Math.PI/4,pitch,n%2?.76:1.64)
    }
   }
   view.scale=2;view.aim()
   const zoom=camera.position.clone()
   view.look(1);view.progress(0);view.aim()
   assert(zoom.distanceTo(camera.position)<1e-6,exp.id+' 切换镜头时放大倍率跳变')
   view.progress(1)
   for(let i=1;i<exp.views.length;i++){
    view.look(i,true);view.aim()
    const d=exp.views[i].height*Math.max(1,1.51/camera.aspect)/(2*Math.tan(16*Math.PI/180))
    assert(Math.abs(camera.position.distanceTo(view.focus)-d)<1e-6,exp.id+' 特写比例改变')
    details++
   }
   view.look(0);view.progress(1);camera.aspect=1.51;view.aim()
   assert(Math.abs(camera.position.distanceTo(view.focus)-distance)<1e-6,exp.id+' 全景复位偏移')
  }finally{view.model.dispose?.();dispose(view.k.root)}
 }
 if(peak>1)misses.push({id:exp.id,peak,...where})
}
console.log({states,poses,clipped,details})
assert.deepEqual(misses,[])
