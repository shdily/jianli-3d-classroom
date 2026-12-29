import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {changesModels} from '../src/changes-models.js'

const world=o=>o.getWorldPosition(new T.Vector3())
const ray=new T.Raycaster(),eps=1e-6
function hit(mesh,p,d){
 ray.set(p,d)
 const [h]=ray.intersectObject(mesh,false)
 assert(h,mesh.parent.name+' 缺少接合面')
 return h.distance
}
let frames=0
function scene(id,args,step,check){
 const k=makeKit()
 changesModels[id](k,args,step)
 const frame=t=>{
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 frame(0)
 check(k,n=>k.root.getObjectByName(n),n=>k.root.getObjectsByProperty('name',n),frame)
 dispose(k.root)
}

// Project at the classroom camera distance. Measure clearance along the
// line between each pair of centres using the actual ball and band meshes.
let beadGap=Infinity,loopError=0,rimError=0
for(let step=0;step<4;step++)for(let n=1;n<=6;n++)for(let V=1;V<=5;V++){
 scene('molarity',[n,V],step,(k,one,all,frame)=>{
  const [yaw,pitch]=k.pose,eye=new T.PerspectiveCamera(90,1,.1,50)
  eye.position.setFromSphericalCoords(14.7,Math.PI/2-pitch,yaw)
  eye.lookAt(0,0,0)
  eye.updateMatrixWorld()
  const m=new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  const measure=one('每升浓度'),bar=measure.children.find(o=>o.userData.concentration)
  const rim=measure.children.find(o=>o.userData.assembly?.name==='浓度指示环')
  for(let j=0;j<72;j++){
   const d=new T.Vector3(Math.sin(j*.21),0,Math.cos(j*.21)),p=world(rim)
   p.y-=.007
   const outer=.5-hit(bar,p.clone().addScaledVector(d,.5),d.clone().negate())
   rimError=Math.max(rimError,Math.abs(hit(rim,p,d)-outer))
  }
  const beads=all('溶质计数珠'),start=beads.map(world)
  for(let j=0;j<=32;j++){
   frame(j/32)
   const views=beads.map(o=>{
    const center=world(o).applyMatrix4(m).setZ(0)
    let radius=0
    for(const mesh of o.children){
     const transform=new T.Matrix4().multiplyMatrices(m,mesh.matrixWorld)
     const p=new T.Vector3(),attr=mesh.geometry.attributes.position
     for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(transform).setZ(0)
      radius=Math.max(radius,p.distanceTo(center))
     }
    }
    return {center,radius}
   })
   for(const [i,a] of views.entries())for(const b of views.slice(0,i)){
    beadGap=Math.min(beadGap,14.7*(a.center.distanceTo(b.center)-a.radius-b.radius))
   }
  }
  beads.forEach((o,i)=>loopError=Math.max(loopError,world(o).distanceTo(start[i])))
 })
}

// At every vertex of each bond end, cast from the middle of the bond to
// its atom. Include the offset double bonds on the two linear molecules.
let bondError=0,bonds=0,slip=0
for(let i=1;i<=4;i++)scene('mole',[6,i],2,(k,one,all,frame)=>{
 for(const model of all('单个实体')){
  const atoms=model.children.filter(o=>o.geometry.type==='SphereGeometry')
  const rods=model.children.filter(o=>o.geometry.type==='CylinderGeometry'&&o.geometry.parameters.radiusTop>.03)
  for(const rod of rods){
   const attr=rod.geometry.attributes.position
   for(let j=0;j<2*(rod.geometry.parameters.radialSegments+1);j++){
    const p=new T.Vector3().fromBufferAttribute(attr,j)
    const d=new T.Vector3(0,Math.sign(p.y),0).transformDirection(rod.matrixWorld)
    const origin=rod.localToWorld(p.clone().setY(0))
    const length=rod.localToWorld(p).distanceTo(origin)
    ray.set(origin,d)
    const [contact]=ray.intersectObjects(atoms,false)
    assert(contact,JSON.stringify([i,rod.geometry.parameters,j,p.toArray()]))
    bondError=Math.max(bondError,Math.abs(length-contact.distance))
   }
   bonds++
  }
 }
 const stand=one('实体托座').children[2],zoom=one('实体观察台').getObjectByName('单个实体')
 const feet=zoom.children.filter(o=>o.geometry.parameters.radiusTop===.03)
 const start=feet.map(o=>stand.worldToLocal(world(o)))
 for(let j=0;j<=32;j++){
  frame(j/32)
  feet.forEach((o,index)=>slip=Math.max(slip,stand.worldToLocal(world(o)).distanceTo(start[index])))
 }
})

let boreError=0,restError=0,pulseGap=Infinity,stemGap=Infinity
for(const values of [[1,1],[6,12],[3,6]])scene('dynamicbalance',values,1,(k,one,all,frame)=>{
 for(const name of ['A','B']){
  const shaft=one('浓度 '+name).children[1]
  for(const disk of [...all('浓度片 '+name),...all('空位 '+name)]){
   const stop=disk.children.at(-1),p=world(stop)
   for(let j=0;j<72;j++){
    const d=new T.Vector3(Math.sin(j*.21),0,Math.cos(j*.21))
    const outer=.1-hit(shaft,p.clone().addScaledVector(d,.1),d.clone().negate())
    boreError=Math.max(boreError,Math.abs(hit(stop,p,d)-outer))
   }
   const load=disk.name.startsWith('空位')?disk.children[1]:disk.children[0]
   const at=p.clone().add(new T.Vector3(0,0,-.06)),up=new T.Vector3(0,1,0)
   restError=Math.max(restError,Math.abs(hit(load,at,up)+hit(stop,at.addScaledVector(up,.05),up.negate())-.05))
  }
 }
 for(let j=0;j<=32;j++){
  frame(j/32)
  for(const name of ['正反应','逆反应']){
   const lane=one(name),track=lane.children[0]
   const back=new T.Vector3(0,0,-1)
   for(const ball of lane.children.filter(o=>o.geometry?.type==='SphereGeometry')){
    const p=world(ball)
    pulseGap=Math.min(pulseGap,hit(track,p.clone().addScaledVector(back,-.3),back)-.3-ball.geometry.parameters.radius)
   }
  }
 }
 // Sample immediately before the wrap, when the first sphere is closest
 // to the end cap of the sloping arrow stem.
 frame(.5-1e-8)
 for(const name of ['正反应','逆反应']){
  const lane=one(name),ball=lane.children.find(o=>o.geometry?.type==='SphereGeometry')
  const p=world(ball),tri=new T.Triangle(),closest=new T.Vector3()
  for(const part of lane.children[1].children){
   const {index,attributes}=part.geometry
   for(let i=0;i<index.count;i+=3){
    tri.a.fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(part.matrixWorld)
    tri.b.fromBufferAttribute(attributes.position,index.getX(i+1)).applyMatrix4(part.matrixWorld)
    tri.c.fromBufferAttribute(attributes.position,index.getX(i+2)).applyMatrix4(part.matrixWorld)
    tri.closestPointToPoint(p,closest)
    stemGap=Math.min(stemGap,closest.distanceTo(p)-ball.geometry.parameters.radius)
   }
  }
 }
})
console.log({frames,beadGap,loopError,rimError,bondError,bonds,slip,boreError,restError,pulseGap,stemGap})
assert(beadGap>.01&&loopError<eps&&rimError<eps,'计数珠与指示环')
assert(bonds===40&&bondError<eps&&slip<eps,'原子接合面与转台')
assert(boreError<eps&&restError<eps&&pulseGap>.005&&stemGap>.005,'浓度架与反应光点')
