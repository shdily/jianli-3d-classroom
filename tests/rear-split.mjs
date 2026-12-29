import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {studioModels} from '../src/studio-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const all=(o,key)=>o.getObjectsByProperty('name',key)
const box=o=>new Box3().setFromObject(o,true)
const matrix=new Matrix4(),point=new Vector3()
function instance(mesh,i){
 mesh.getMatrixAt(i,matrix)
 return matrix.premultiply(mesh.matrixWorld)
}
let frames=0,visible=0,edgeGap=Infinity,rimGap=Infinity
for(let n=0;n<=10;n++)for(let step=0;step<4;step++){
 const k=makeKit()
 try{
  studioModels.split(k,[n],step)
  const sample=t=>{
   for(const fn of k.ticks)fn(t)
   k.root.updateMatrixWorld(true)
   frames++
  }
  sample(0)
  const groups=studyParts(k,{id:'split'})
  const braces=groups.filter(g=>g.name==='框背支架')
  assert.equal(braces.length,1)
  assert.equal(k.controls.size,10+Number(n>0)+Number(n<10))
  for(const tray of all(k.root,'ten-frame')){
   const {count,dir}=tray.userData
   assert.equal(count,dir<0?n:10-n)
   const seats=all(tray,'star-seat'),stars=all(tray,'star')
   const rings=tray.getObjectByName('rear-wells'),marks=tray.getObjectByName('rear-stars')
   assert.equal(rings.count,10)
   assert.equal(marks?.count??0,count)
   assert(braces[0].nodes.includes(rings)&&(!marks||braces[0].nodes.includes(marks)))
   for(const part of rings.parent.children)assert.equal(k.controls.has(part),part===marks)
   const plate=tray.children[0],surface=box(plate).min.z
   const rails=rings.parent.children[0]
   rails.geometry.computeBoundingBox()
   const bounds=Array.from({length:rails.count},(_,i)=>rails.geometry.boundingBox.clone().applyMatrix4(instance(rails,i)))
   rings.geometry.computeBoundingBox()
   for(const [i,seat] of seats.entries()){
    const p=seat.getWorldPosition(new Vector3())
    const rim=rings.geometry.boundingBox.clone().applyMatrix4(instance(rings,i))
    near(rim.max.z,surface)
    near(rim.getCenter(point).x,p.x)
    near(point.y,p.y)
    for(const rail of bounds){
     const dx=Math.max(rail.min.x-rim.max.x,rim.min.x-rail.max.x,0)
     const dy=Math.max(rail.min.y-rim.max.y,rim.min.y-rail.max.y,0)
     edgeGap=Math.min(edgeGap,Math.hypot(dx,dy))
    }
    // From behind, an empty circle must expose bare board. From the
    // front the original star or seat must still win the hit test.
    const first=side=>new Raycaster(new Vector3(p.x,p.y,side*2),new Vector3(0,0,-side)).intersectObject(tray)[0]
    const rear=first(-1),front=first(1)
    assert(rear.object===(i<count?marks:plate))
    const oblique=new Vector3(.32,.1,1).normalize()
    const aim=p.clone().setZ(-.45)
    const pick=new Raycaster(aim.clone().addScaledVector(oblique,-3),oblique).intersectObjects([...k.controls.keys()],true)[0]
    if(i<count){
     assert.equal(pick?.object,marks)
     assert.equal(k.controls.get(pick.object).value,n+dir)
     assert.equal(rear.instanceId,i)
     assert(stars[i].children.includes(front.object))
     assert.equal(k.controls.get(stars[i]).value,n+dir)
    }else{
     assert(!pick)
     assert(front.object===seat)
    }
    visible++
   }
  }
  // Include every peak extension, even when one side has no stars.
  const total=step===1?n:step===2?10-n:10
  for(let f=0;f<=total+1;f++){
   sample(f/(total+1))
   for(const marks of all(k.root,'rear-stars')){
    const tray=marks.parent.parent,surface=box(tray.children[0]).min.z
    const attr=marks.geometry.attributes.position,rings=tray.getObjectByName('rear-wells')
    const {radius,tube,tubularSegments}=rings.geometry.parameters
    const bore=(radius-tube)*Math.cos(Math.PI/tubularSegments)
    for(const [i,star] of all(tray,'star').entries()){
     const p=star.getWorldPosition(new Vector3()),m=instance(marks,i)
     near(m.elements[12],p.x)
     near(m.elements[13],p.y)
     near(m.elements[5],.52+.15*(p.z-.063)/.229)
     let back=-Infinity
     for(let j=0;j<attr.count;j++){
      point.fromBufferAttribute(attr,j).applyMatrix4(m)
      back=Math.max(back,point.z)
      rimGap=Math.min(rimGap,bore-Math.hypot(point.x-p.x,point.y-p.y))
     }
     near(back,surface)
    }
   }
  }
 }finally{dispose(k.root)}
}
assert.equal(visible,880)
assert(edgeGap>.019&&rimGap>.005)
console.log('rear ten frames',{frames,visible,edgeGap,rimGap})
