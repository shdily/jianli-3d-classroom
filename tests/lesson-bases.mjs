import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/library.js'
import {models} from '../src/models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {supportHeight} from '../src/studio-light.js'
import {geometryCanvas} from '../scripts/parts.mjs'
import {facePoint,lessonBack} from '../src/model-faces.js'

const ids='mean lens magnets helix standing hydraulics bridge flux pendulum pixel stack bubble sinerule fence boyle projectile wave gaswork polarizer displacement regroup canopy magnitude parallax voxels arithmetic'.split(' ')
const restore=geometryCanvas()
// Test contact against transformed vertices, independently of the box
// approximation used by the renderer. Include the feet of instanced bases.
function bottom(root){
 let low=Infinity
 const v=new T.Vector3(),m=new T.Matrix4()
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.layers.isEnabled(0)||o.material?.opacity<.27)return
  const pos=o.geometry.attributes.position
  for(let n=0;n<(o.isInstancedMesh?o.count:1);n++){
   if(o.isInstancedMesh){o.getMatrixAt(n,m);m.premultiply(o.matrixWorld)}
   else m.copy(o.matrixWorld)
   for(let i=0;i<pos.count;i++)low=Math.min(low,v.fromBufferAttribute(pos,i).applyMatrix4(m).y)
  }
 })
 return low
}
let frames=0
try{
 for(const id of ids){
  const {params}=catalog.find(c=>c.id===id)
  for(const key of ['min','value','max'])for(let step=0;step<4;step++){
   const k=makeKit()
   try{
    models[id](k,params.map(p=>p[key]??p.value),step)
    let floor
    for(const t of [0,.37,1]){
     k.ticks.forEach(f=>f(t));k.flush?.();k.root.updateMatrixWorld(true)
     const y=supportHeight(k)
     floor??=y
     assert.equal(y,floor,id+' 阴影随时间漂移')
     const gap=bottom(k.root)-(y+.01)
     assert(gap>0&&gap<.003,[id,key,step,t,gap].join(' '))
     frames++
    }
   }finally{dispose(k.root)}
  }
 }
 const k=makeKit()
 try{
  models.station(k,[100,2],0)
  const rims=lessonBack('station',k.root).filter(l=>l.text.endsWith('环'))
  assert.equal(rims.length,2)
  for(let i=0;i<=60;i++){
   k.ticks.forEach(f=>f(i/60));k.root.updateMatrixWorld(true)
   for(const l of rims){
    const point=facePoint(l.text,l.offset,Math.PI,l.anchor).clone().applyMatrix4(l.anchor.matrixWorld)
    l.start??=point
    assert(point.distanceTo(l.start)<1e-6,l.text+' 标记不应随舱段绕转')
   }
  }
 }finally{dispose(k.root)}
}finally{restore()}
console.log(ids.length,'个底座，',frames,'帧贴合与 61 个舱环位置通过')
