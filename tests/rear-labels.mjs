import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {models} from '../src/models.js'
import {catalog} from '../src/library.js'
import {makeKit,dispose} from '../src/primitives.js'
import {boardLabelPoint} from '../src/model-faces.js'

// Work in an independently transformed root to catch accidental use of
// a world-space z or the handle's own axes for the rear print.
const ids='line parabola derivative dotproduct argand split commonbase completequad pointdistance geosum eigen cosine'.split(' ')
const restore=geometryCanvas()
const plain=new Vector3(1,2,3)
assert.deepEqual(boardLabelPoint(plain,{},{}),new Vector3(1,2,3))
const inverse=new Matrix4()
let frames=0,anchors=0
try{
 for(const id of ids){
  const c=catalog.find(course=>course.id===id)
  let count=0
  for(const key of ['value','min','max'])for(let step=0;step<4;step++){
   const k=makeKit()
   try{
    models[id](k,c.params.map(p=>p[key]??p.value),step)
    assert(Number.isFinite(k.rearZ),id)
    k.root.rotation.set(.12,-.24,.17)
    k.root.position.set(-.75,1,.85)
    for(const t of [0,.347,.82,1]){
     k.ticks.forEach(f=>f(t));k.flush?.()
     k.root.updateMatrixWorld(true)
     inverse.copy(k.root.matrixWorld).invert()
     for(const label of k.labels){
      const original=label.anchor.getWorldPosition(new Vector3())
      const expected=original.clone().applyMatrix4(inverse)
      expected.z=label.rearZ??k.rearZ
      if(label.rearY!==undefined)expected.y=label.rearY
      const point=boardLabelPoint(original.clone(),label,k).applyMatrix4(inverse)
      assert(point.distanceTo(expected)<1e-8,id+' '+label.text)
      assert(original.equals(label.anchor.getWorldPosition(new Vector3())),id)
      if(id==='split')assert(/^(蓝框|橙框) /.test(label.text))
      count++
     }
     frames++
    }
   }finally{dispose(k.root)}
  }
  assert(count>0,id)
  anchors+=count
 }
 console.log({courses:ids.length,frames,anchors})
}finally{restore()}
