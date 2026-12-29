import assert from 'node:assert/strict'
import * as T from 'three'
import {AssemblySheet} from '../src/bench-assembly.js'

// Two edge-on instances can share a stroke. A face-on instance in the
// same draw must keep its surface. None of the source materials may change.
const root=new T.Group()
const plate=new T.PlaneGeometry(1,2)
const paint=new T.MeshBasicMaterial({color:0x2855b1,side:T.DoubleSide})
const pair=new T.InstancedMesh(plate,paint,2)
pair.setMatrixAt(0,new T.Matrix4().makeTranslation(-1,0,0))
pair.setMatrixAt(1,new T.Matrix4().makeTranslation(1,0,0))
const crossing=new T.InstancedMesh(plate,paint,2)
crossing.setMatrixAt(1,new T.Matrix4().makeRotationY(Math.PI/2))
const third=new T.Mesh(plate,paint)
third.position.y=3
root.add(pair,crossing,third)
const sheet=new AssemblySheet(root,()=>({name:'薄片'}))
const [isolated,angled,extra]=sheet.list[0].body.children
let disposed=0
try{
 const show=(yaw,zoom=1)=>sheet.arrange([326,252],yaw,0,zoom)
 sheet.index=0
 show(0)
 assert.equal(isolated.material,paint)
 show(Math.PI/2)
 const profile=isolated.material
 assert(profile.wireframe)
 assert.equal(extra.material,profile)
 assert.equal(angled.material,paint)
 assert(profile.color.equals(paint.color))
 profile.addEventListener('dispose',()=>disposed++)
 show(Math.PI/2,5)
 assert.equal(isolated.material,profile)
 show(Math.PI/2-.02,5)
 assert.equal(isolated.material,paint)
 show(-Math.PI/2)
 assert.equal(isolated.material,profile)
 sheet.index=-1
 show(-Math.PI/2)
 assert.equal(isolated.material,paint)
 assert.equal(extra.material,paint)
 assert.equal(paint.wireframe,false)
 assert.equal(pair.material,paint)
 assert.equal(disposed,0)
}finally{
 sheet.dispose()
 pair.dispose();crossing.dispose();paint.dispose();plate.dispose()
}
assert.equal(disposed,1)
console.log('薄片轮廓、混合朝向实例、视角复原和材质释放通过')
