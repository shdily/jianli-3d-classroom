import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/courses.js'
import {lessonSheet} from '../src/lesson-parts.js'
import {makeKit,dispose} from '../src/primitives.js'
import {scienceModels} from '../src/science-models.js'

const course=catalog.find(c=>c.id==='moon')
const near=(a,b)=>assert(Math.abs(a-b)<1e-4,`${a} vs ${b}`)
const sizes=new Set()
let scenes=0,frames=0
// Project the actual billboard rim in CSS pixels from the inspection
// camera and its frozen mesh. Shader execution is checked on screen.
function diameter(node,camera,w,h){
 const {vertexShader}=node.material
 assert.match(vertexShader,/isOrthographic\s*\?\s*length\(modelViewMatrix\[0\]\.xyz\)\s*:\s*1\./)
 assert.match(vertexShader,/vec4\(position\s*\*\s*scale,\s*0\./)
 const matrix=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,node.matrixWorld)
 const scale=camera.isOrthographicCamera?new T.Vector3().setFromMatrixColumn(matrix,0).length():1
 const center=new T.Vector3().setFromMatrixPosition(matrix)
 const bounds=new T.Box3(),positions=node.geometry.attributes.position
 for(let j=0;j<positions.count;j++){
  const p=new T.Vector3().fromBufferAttribute(positions,j)
  bounds.expandByPoint(p.multiplyScalar(scale).add(center).applyMatrix4(camera.projectionMatrix))
 }
 const size=bounds.getSize(new T.Vector3())
 near(size.x*w,size.y*h)
 return size.x*w/2
}

for(let step=0;step<4;step++)for(let phase=1;phase<=8;phase++){
 const k=makeKit()
 k.glow=(p,c,s,parent)=>k.group(p,parent)
 scienceModels.moon(k,[phase],step)
 k.root.updateMatrixWorld(true)
 const part=name=>k.root.children.find(o=>o.userData.assembly?.name===name)
 const inset=part('月相小窗'),moon=part('月球')
 const original=inset.matrixWorld.clone()
 const sun=inset.material.uniforms.sun
 assert.equal(sun,moon.material.uniforms.lightDir)
 const angle=(phase-1)*Math.PI/4
 near(sun.value.x,Math.sin(angle));near(sun.value.z,-Math.cos(angle))
 const [yaw,pitch]=k.pose,camera=new T.PerspectiveCamera(30,1.6,.1,65)
 camera.position.setFromSphericalCoords(14.7,Math.PI/2-pitch,yaw)
 camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const width=diameter(inset,camera,960,600)
 const center=inset.position.clone().applyMatrix4(camera.matrixWorldInverse)
 near(width,.948*600*camera.projectionMatrix.elements[5]/-center.z)
 const sheet=lessonSheet(k,course)
 try{
  const item=sheet.list.find(o=>o.name==='月相小窗')
  assert(item.faceCamera)
  const mesh=item.body.children[0]
  assert.equal(mesh.material.uniforms.sun,sun)
  for(const [w,h] of [[300,205],[960,540]]){
   const length=w<560?4:6,index=sheet.snapshots.indexOf(item)
   const first=index-index%length
   sheet.list=sheet.snapshots.slice(first,first+length)
   sheet.index=-1
   sheet.arrange([w,h],yaw,pitch,1)
   sheet.camera.updateMatrixWorld();sheet.layer.updateMatrixWorld(true)
   const cell=sheet.cells[index-first]
   const tile=diameter(mesh,sheet.camera,w,h)
   assert(tile>.6*Math.min(cell.w,cell.h-cell.foot)&&tile<Math.min(cell.w,cell.h-cell.foot))
   sheet.index=index-first
   for(const [a,b] of [[yaw,pitch],[Math.PI,0],[Math.PI/2,1.51]])for(const zoom of [.5,1,2]){
    sheet.time+=.31
    sheet.arrange([w,h],a,b,zoom)
    sheet.layer.updateMatrixWorld(true)
    const d=diameter(mesh,sheet.camera,w,h)
    near(d,.86*Math.min(w,h)*zoom)
    near(item.pivot.quaternion.angleTo(new T.Quaternion()),0)
    if(zoom===1)sizes.add(+d.toFixed(2))
    frames++
   }
  }
  assert(inset.matrixWorld.equals(original))
  scenes++
 }finally{sheet.dispose();dispose(k.root)}
}
console.log({scenes,frames,diametersAt100:[...sizes]})
