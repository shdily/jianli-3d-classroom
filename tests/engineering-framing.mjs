// Check assembled, partially extended and fully extended engineering models
// during motion, including both limits of the station's docking path.
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {Workbench} from '../src/parts.js'
import {dispose} from '../src/primitives.js'
import {Museum,modes} from '../src/museum.js'

const restore=geometryCanvas(),failed=[]
let samples=0,clipped=0
const p=new T.Vector3(),matrix=new T.Matrix4()
function positions(root){
 const points=[]
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.isEnabled(0)||o.material?.visible===false||o.material?.opacity<.02)return
  const g=o.geometry,a=g.attributes.position
  const start=g.drawRange.start,end=Math.min(start+g.drawRange.count,g.index?.count??a.count)
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)}
   else matrix.copy(o.matrixWorld)
   for(let j=start;j<end;j+=Math.ceil((end-start)/36)){
    p.fromBufferAttribute(a,g.index?g.index.getX(j):j).applyMatrix4(matrix)
    points.push(p.x,p.y,p.z)
   }
  }
 })
 assert(points.length>0)
 return points
}
try{
 for(const item of exhibits)for(const mode of modes){
  const {k,config,engine,scene}=await inspectScene(item,mode)
  const camera=new T.PerspectiveCamera(30,1.55,.04,98)
  const view=Object.assign(Object.create(Museum.prototype),{k,config,engine,scene,camera,mode,scale:1,lab:true,
   focus:new T.Vector3(),distance:16,dimensions:[775,500]})
  const bench=new Workbench(view)
  try{
   let peak=0,at
   for(const spread of [0,.5,1]){
    let start
    const times=[config.start,config.start+1.43]
    if(item.id==='station'&&mode==='shell')times.push(Math.PI/(2*.66),3*Math.PI/(2*.66))
    for(const time of times){
     bench.restore();engine.split(spread);engine.advanceAt(time)
     bench.apply();k.flush?.()
     const points=positions(k.root)
     function check(yaw,pitch,w,h){
      view.yaw=yaw;view.pitch=pitch;view.dimensions=[w,h];camera.aspect=w/h
      view.aim(bench.frameHeight(spread))
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      let edge=0
      for(let i=0;i<points.length;i+=3){
       p.fromArray(points,i).applyMatrix4(matrix)
       edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
      }
      assert(Number.isFinite(edge))
      if(edge>peak){peak=edge;at={time,spread,yaw,pitch,w,h}}
      if(edge>1)clipped++
      samples++
     }
     check(...config.pose,775,500)
     start??=camera.fov
     assert(Math.abs(camera.fov-start)<1e-6,config.id+' 动画中全景变焦')
     for(const pitch of [-1.39,-.84,-.45,0,.43,.93,1.36]){
      for(let i=0;i<12;i++)check(Math.PI*i/6,pitch,775,500)
      check(1.73,pitch,344,456)
     }
     const before=camera.projectionMatrix.elements[5]
     view.scale=1.2;view.aim(bench.frameHeight(spread))
     assert(Math.abs(camera.projectionMatrix.elements[5]/before-1.2)<1e-6)
     view.reset()
    }
   }
   if(peak>1)failed.push({id:config.id,mode,peak,...at})
   view.focus.set(.1,0,0)
   assert.equal(bench.frameHeight(0),0)
  }finally{bench.clear();dispose(k.root)}
 }
}finally{restore()}
console.log({samples,clipped})
assert.deepEqual(failed,[])
