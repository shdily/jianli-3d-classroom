// node tests/precision-polar.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {polar} from '../src/landscape-polar.js'
import {pal} from '../src/landscape-kit.js'

const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' vs '+b)
const rad=Math.PI/180,day=new T.Color(pal.amber)
const matrix=(mesh,i=0)=>{const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m}
function deckContact(group){
 let low=Infinity
 const point=new T.Vector3()
 for(const o of group.children.filter(o=>o.isInstancedMesh)){
  const p=o.geometry.attributes.position
  for(let i=0;i<o.count;i++){
   const m=matrix(o,i).premultiply(o.matrixWorld)
   for(let v=0;v<p.count;v++)low=Math.min(low,point.fromBufferAttribute(p,v).applyMatrix4(m).y)
  }
 }
 return low
}

// Integrate the actual amber outer edge. Full-day, full-night and two
// sunrise/sunset joins all use the same angular measurement.
function daylight(band,sun){
 const {position:p,color:c}=band.attributes,index=band.index.array
 const points=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
 const r=points.map(x=>x.length()),outer=Math.max(...r)
 let angle=0,total=0
 for(let i=0;i<index.length;i+=3){
  // Opposite windings share the edge. Integrate it once going forward.
  const j=index[i],l=index[i+1]
  if(r[j]<outer-1e-5||r[l]<outer-1e-5)continue
  const a=points[j],b=points[l]
  const delta=Math.atan2(b.x*a.z-a.x*b.z,a.x*b.x+a.z*b.z)
  assert(delta>0)
  const lit=Math.abs(c.getX(j)-day.r)<1e-6
  assert.equal(lit,a.clone().add(b).dot(sun)>0)
  if(lit)angle+=delta
  total+=delta
 }
 near(total,2*Math.PI,1e-5)
 return {hours:angle*12/Math.PI,inner:Math.min(...r),outer}
}
let scenes=0,frames=0,ringGap=Infinity,sampleGap=Infinity,ballGap=Infinity,poleGap=Infinity
for(let lat=-85;lat<=85;lat+=5)for(let season=0;season<3;season++){
 const hour=lat===-85?24:((lat+85)/5+season*.5)%24
 const values=[lat,season,hour],k=makeKit(),model=polar.build(k,values)
 const get=n=>k.root.getObjectByName(n)
 const core=get('polar clock'),board=get('altitude instrument')
 const selected=get('selected solar time'),sample=get('moving solar time')
 const pointer=board.children.find(o=>o.isGroup)
 const axis=core.children.find(o=>o.userData.assembly?.name==='平行太阳光')
 const terminator=core.children.find(o=>o.userData.assembly?.name==='晨昏圈').children[0]
 const curve=get('altitude per hour'),sheet=curve.geometry.parameters
 const ballSize=g=>matrix(g.children.find(o=>o.geometry.type==='SphereGeometry')).getMaxScaleOnAxis()
 const probeRadius=ballSize(sample),redRadius=ballSize(selected)
 k.root.updateMatrixWorld(true)
 if(!scenes){
  const pieces=core.parent.children.filter(o=>o.isGroup)
  assert.equal(pieces.length,5)
  const deck=core.parent.children.find(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry'&&o.count===3)
  assert(deck)
  const top=new T.Box3().setFromObject(deck,true).max.y
  for(const group of pieces)near(deckContact(group),top)
  const meridian=core.children.find(o=>o.isInstancedMesh&&o.count===24)
  assert.equal(meridian.geometry.type,'TorusGeometry')
  const p=meridian.geometry.attributes.position,segments=meridian.geometry.parameters.tubularSegments
  for(let i=0;i<p.count;i++){
   const vertex=new T.Vector3().fromBufferAttribute(p,i)
   assert(vertex.length()>get('day night globe').geometry.parameters.radius)
   const column=i%(segments+1)
   if(column===0||column===segments){
    assert(Math.abs(vertex.y)>2.129&&Math.abs(vertex.y)<2.187)
    assert(Math.hypot(vertex.x,vertex.z)<.114)
   }
  }
 }
 const sun=new T.Vector3(1,0,0).transformDirection(axis.matrixWorld)
 near(new T.Vector3(0,0,1).transformDirection(matrix(terminator).premultiply(terminator.matrixWorld)).dot(sun),1)
 const band=daylight(get('selected parallel').children[0].geometry,sun)
 near(band.hours,polar.measure(values)[0].value,1e-5)
 const edge=matrix(terminator).getMaxScaleOnAxis()*(1+terminator.geometry.parameters.tube)
 ringGap=Math.min(ringGap,band.inner-edge)
 assert.equal(k.controls.get(selected).value,(hour+1)%24)
 assert.equal(k.controls.get(get('solar declination')).value,(season+1)%3)
 const start=sample.position.clone(),origin=pointer.position.clone()
 for(let step=0;step<=48;step++){
  model.setView(step%4);model.update(step/4)
  const h=step/2%24,direction=sample.position.clone().normalize()
  near(direction.y,Math.sin(lat*rad))
  const altitude=Math.asin(T.MathUtils.clamp(sun.dot(direction),-1,1))/rad
  near(pointer.position.x,(.103+.856*h/24-.5)*sheet.width)
  near(pointer.position.y,(.013+.327*altitude/90)*sheet.height)
  assert(pointer.position.z-ballSize(pointer)>curve.position.z)
  if(h===hour%24)near(direction.distanceTo(selected.position.clone().normalize()),0)
  sampleGap=Math.min(sampleGap,sample.position.length()-probeRadius-band.outer)
  ballGap=Math.min(ballGap,selected.position.distanceTo(sample.position)-probeRadius-redRadius)
  frames++
 }
 if(Math.abs(lat)===85){
  const rim=selected.children.find(o=>o.geometry.type==='TorusGeometry')
  const transform=matrix(rim).premultiply(selected.matrix)
  const p=rim.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   const q=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(transform)
   poleGap=Math.min(poleGap,Math.hypot(q.x,q.z)-.114,q.y+2.4205)
  }
 }
 model.update(0)
 near(sample.position.distanceTo(start),0);near(pointer.position.distanceTo(origin),0)
 dispose(k.root);scenes++
}
assert(ringGap>.003&&sampleGap>.004&&ballGap>.003&&poleGap>.002)
console.log('landscape-polar',{scenes,frames,ringGap,sampleGap,ballGap,poleGap})
