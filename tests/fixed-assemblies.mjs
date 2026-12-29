// A rendered batch may span controls on different branches. A click has
// to resolve to the original knob even after a hinge moves the assembly.
import assert from 'node:assert/strict'
import * as T from 'three'
import {batchFixed} from '../src/instrument-parts.js'
import {dispose} from '../src/primitives.js'

const root=new T.Group(),parent=new T.Group(),mount=new T.Group()
root.add(parent);parent.add(mount)
root.position.set(3,1,-2)
parent.position.y=.8
parent.rotation.y=.6
mount.scale.set(1.1,.8,1.4)
mount.position.set(.5,.125,0)
const metal=new T.MeshStandardMaterial()
function block(owner,x,material=metal,geometry=new T.BoxGeometry(.3,.3,.3)){
 const m=new T.Mesh(geometry,material)
 m.position.x=x
 owner.add(m)
 return m
}
const a=block(parent,-.5),b=block(mount,0,metal,a.geometry.toNonIndexed())
const glass=block(parent,2,new T.MeshBasicMaterial({transparent:true,opacity:.3}))
const label=block(parent,3,new T.MeshBasicMaterial({map:new T.Texture()}))
const hidden=block(parent,4);hidden.visible=false
const moving=block(parent,5);moving.geometry.setDrawRange(0,6)
const flipped=block(parent,6);flipped.scale.x=-1
const part=block(parent,7);part.renderOrder=3
const foreign=block(root,8)
const before=Array.from(a.geometry.attributes.position.array)
const batches=batchFixed(parent,[parent,mount,a,foreign])
assert.equal(batches.length,1)
const [batch]=batches
assert.equal(batch.geometry.index.count,72)
assert.deepEqual(Array.from(a.geometry.attributes.position.array),before)
for(const o of [glass,label,hidden,moving,flipped,part,foreign])assert.equal(o.layers.mask,1)
for(const o of [a,b])assert.equal(o.layers.mask,2)
assert.equal(batchFixed(parent,[parent]).length,0)
let rays=0
for(const angle of [0,.53,1.9,-.75]){
 parent.rotation.set(.23,angle,.1)
 root.updateMatrixWorld(true)
 for(const source of [a,b]){
  const at=p=>source.localToWorld(new T.Vector3(0,0,p))
  const origin=at(1),normal=at(0).sub(origin).normalize()
  const ray=new T.Raycaster(origin,normal)
  const direct=[]
  source.raycast(ray,direct)
  const visible=[]
  T.Mesh.prototype.raycast.call(batch,ray,visible)
  assert(direct.length&&visible.length)
  const closest=hits=>hits.sort((a,b)=>a.distance-b.distance)[0]
  assert(closest(visible).point.distanceTo(closest(direct).point)<1e-6)
  for(const both of [false,true]){
   if(both)ray.layers.enable(1)
   const hits=ray.intersectObject(parent,true)
   assert.equal(hits.length,direct.length)
   assert.equal(hits[0].object,source)
   assert.equal(hits[0].faceIndex,direct[0].faceIndex)
   rays++
  }
 }
}
dispose(root)
console.log({rays})
