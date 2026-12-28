import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/geartrain.js'

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const restore=geometryCanvas()
let clearance=Infinity,bearing=Infinity,frames=0,initial

function radii(o){
 const p=o.geometry.attributes.position
 let low=Infinity,high=0
 for(let j=0;j<p.count;j++){
  const r=Math.hypot(p.getX(j),p.getY(j))
  low=Math.min(low,r);high=Math.max(high,r)
 }
 return {low,high}
}

function check(values){
 const {root,update,duration}=lab.create(values)
 try{
  root.updateMatrixWorld(true)
  let calls=0,triangles=0
  root.traverseVisible(o=>{
   if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3}
  })
  initial??={calls,triangles}
  const wheels=[]
  for(const [i,key] of values.slice(0,3).entries()){
   const find=name=>root.getObjectByName(name+i)
   if(!key){assert(!find('轴尾')&&!find('零位标'));continue}
   const wheel=find('转轮'),plate=find('齿盘'),tail=find('轴尾'),post=find('贯通轴座')
   const front=find('螺帽'),back=find('轴尾螺帽'),index=find('零位标')
   const x=wheel.position.x,y=wheel.position.y
   close(post.getWorldPosition(new T.Vector3()).x,x)
   close(post.getWorldPosition(new T.Vector3()).y,y)
   const shaft=tail.geometry.parameters.radiusTop
   close(shaft,find('轮轴').geometry.parameters.radiusTop)
   // Through-bore chords (not only their endpoints) must clear the
   // swept cylinder of the rotating shaft.
   for(const name of ['贯通轴座','后轴承座','后轴承盖']){
    const part=find(name)
    const r=part===post?radii(post).low:part.geometry.parameters.points[0].x
    const slices=part===post?part.geometry.parameters.options.curveSegments*2:part.geometry.parameters.segments
    bearing=Math.min(bearing,r*Math.cos(Math.PI/slices)-shaft)
   }
   const rear=box(find('后压套')),cap=box(find('后轴承盖'))
   close(box(tail).max.z,box(find('轮轴')).min.z)
   close(box(tail).min.z,box(back).max.z)
   close(rear.min.z,box(back).max.z)
   close(cap.min.z-rear.max.z,.001)
   close(cap.max.z,box(find('后轴承座')).min.z)
   close(box(find('后轴承座')).max.z,box(post).min.z)
   close(box(post).max.z,box(find('轴承座')).min.z)
   close(box(index).getCenter(new T.Vector3()).x,x)
   clearance=Math.min(clearance,box(index).min.y-y-radii(plate).high)
   // Look straight into both sockets. A solid cap or unbored pedestal
   // would hide the recessed floor at the centre of the turning nut.
   for(const s of [-1,1]){
    const ray=new T.Raycaster(new T.Vector3(x,y,s*4),new T.Vector3(0,0,-s))
    const hit=ray.intersectObject(root,true)[0]
    const surface=s===1?box(front).max.z:box(back).min.z
    close((surface-hit.point.z)*s,.034)
    let target=hit.object
    while(target&&target.userData.slot===undefined)target=target.parent
    assert.equal(target?.userData.slot,i)
   }
   const arrow=find('转向箭头'),other=find('背面箭头')
   assert.equal(!!arrow,!!other)
   if(arrow){
    assert(arrow.geometry===other.geometry)
    close(arrow.quaternion.angleTo(other.quaternion),0)
    assert(box(other).max.z<box(root.getObjectByName('转向横梁')).min.z)
   }
   wheels.push({wheel,tail,back,index,initial:index.matrixWorld.clone()})
  }
  let saved
  for(const u of [0,.347,.5,.95,1,1.2,.347,-.2]){
   update(duration*u);root.updateMatrixWorld(true)
   const pose=[]
   for(const {wheel,tail,back,index,initial} of wheels){
    assert(index.matrixWorld.equals(initial))
    for(const node of [tail,back]){
     const q=node.getWorldPosition(new T.Vector3())
     close(q.x,wheel.position.x);close(q.y,wheel.position.y)
     const delta=wheel.matrixWorld.clone().invert().multiply(node.matrixWorld)
     delta.elements.forEach((v,j)=>close(v,node.matrix.elements[j]))
     pose.push(...node.matrixWorld.elements)
    }
   }
   if(u===.347){if(saved)assert.deepEqual(pose,saved);saved=pose}
   frames++
  }
 }finally{dispose(root)}
}
try{
 for(const {values} of lab.presets)check(values)
 for(const a of [1,2,3,4])for(const b of [1,2,3,4])check([a,b,5-a,b%2,4])
 check([4,4,4,1,4]);check([0,3,4,1,0])
 assert(clearance>.026&&bearing>.0017)
 console.log('geartrain',frames,'帧，零位标间隙',clearance.toFixed(5),'，轴孔径向间隙',bearing.toFixed(5),'，首帧',initial)
}finally{restore()}
