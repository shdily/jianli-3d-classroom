// A camera-only draw should never upload instance matrices again. Use the
// real Museum.draw and read back the instance at render time in both panels.
import assert from 'node:assert/strict'
import * as T from 'three'
import {dualView} from '../src/free-dual.js'
import {batchRigidParts} from '../src/batches.js'
import {Museum} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

let updates=0,uploads=0,draws=0
const m=new T.Matrix4()
function create([base,duration]){
 const root=new T.Group(),model={root,duration}
 const a=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial())
 root.add(a,a.clone())
 batchRigidParts(model,root)
 const flush=model.flush
 model.flush=()=>{assert(root.visible);uploads++;flush()}
 model.update=t=>{updates++;model.expected=base+t;a.position.x=base+t}
 return model
}
const frame={querySelector:()=>({}),classList:{add(){},remove(){}}}
const scene=new T.Scene()
const renderer={
 clear(){},setScissorTest(){},setScissor(){},setViewport(){},
 render(){
  ++draws
  const {root,expected}=view.k
  assert(root.visible)
  root.children.find(c=>c.isInstancedMesh).getMatrixAt(0,m)
  assert.equal(m.elements[12],expected)
 }
}
const view={k:create([2,5]),scene,renderer,plane:{},camera:{},config:{},dimensions:[700,420,1],
 aim(){},draw:Museum.prototype.draw}
scene.add(view.k.root)
const dual=dualView(view,frame,{create})
dual.draw(0)
dual.open([7,1])
for(const t of [0,.5,1,1.5,2]){
 for(let i=0;i<12;i++){
  view.yaw=i*.12
  view.dimensions=[i%2?360:710,420,1]
  dual.draw(t)
 }
}
assert.equal(draws,121)
assert.equal(uploads,8)
// An invalid comparison size must not consume a time change.
view.dimensions=[352,32,1];dual.draw(.25)
assert.equal(updates,8)
view.dimensions=[700,420,1];dual.draw(.25)
assert.equal(uploads,10)
dual.close()
dual.draw(.25)
scene.remove(view.k.root);dispose(view.k.root)
view.k=create([13,1]);scene.add(view.k.root)
dual.draw(.25)
assert.equal(uploads,11)
assert.equal(updates,uploads)
dispose(view.k.root)
console.log({draws,updates,uploads})
