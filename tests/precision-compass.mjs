import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {compass} from '../src/apparatus-compass.js'

const restore=geometryCanvas()
const tau=2*Math.PI,R=1.461
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const vertex=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i)
const end=o=>new T.Vector3(0,o.geometry.parameters.height/2,0).applyMatrix4(o.matrix)
let combinations=0,scenes=0,frames=0,wireGap=Infinity,lightGap=Infinity,triangles=0

// Conservative distance from the entire circular tracer path to fixed
// hardware. Each triangle is enclosed in a radial interval and a z interval.
function checkHardware(rim,n){
 const turns=rim.children.filter(o=>o.name.startsWith('turn-'))
 assert.equal(turns.length,n)
 assert.equal(new Set(turns.map(o=>o.geometry)).size,1)
 const p=turns[0].geometry.attributes.position
 const width=6
 let zMin=Infinity,zMax=-Infinity,previous
 for(const turn of turns){
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<p.count;i++){
   const v=vertex(turn,i).applyMatrix4(turn.matrix)
   const radial=Math.hypot(v.x,v.y)
   assert.ok(radial>R-.019&&radial<R+.019)
   if(i<width){
    lo=Math.min(lo,v.z);hi=Math.max(hi,v.z)
    if(previous)near(v.distanceTo(vertex(previous,p.count-width+i).applyMatrix4(previous.matrix)),0)
   }
   zMin=Math.min(zMin,v.z);zMax=Math.max(zMax,v.z)
  }
  if(previous)wireGap=Math.min(wireGap,lo-previous.hi)
  previous={matrix:turn.matrix,geometry:turn.geometry,hi}
 }
 assert.ok(zMin>-.156&&zMax<.156)
 let count=0
 rim.traverse(o=>{
  if(!o.isMesh)return
  count+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  if(o.name.startsWith('current-'))return
  const toRim=rim.matrixWorld.clone().invert().multiply(o.matrixWorld)
  const g=o.geometry,pts=Array.from({length:g.attributes.position.count},(_,i)=>vertex(o,i).applyMatrix4(toRim))
  for(let j=0;j<(g.index?.count??pts.length);j+=3){
   const [a,b,c]=[0,1,2].map(i=>pts[g.index?g.index.getX(j+i):j+i])
   const interval=(axis)=>[Math.min(a[axis],b[axis],c[axis]),Math.max(a[axis],b[axis],c[axis])]
   const [x,X]=interval('x'),[y,Y]=interval('y'),[z,Z]=interval('z')
   const low=Math.hypot(Math.max(x,-X,0),Math.max(y,-Y,0))
   const high=Math.hypot(Math.max(-x,X),Math.max(-y,Y))
   lightGap=Math.min(lightGap,Math.hypot(Math.max(low-R,R-high,0),Math.max(z-.263,.263-Z,0))-.036)
  }
 })
 assert.ok(count<29000)
}
function checkScale(dial){
 // Locate the packed box graduations by their physical length and radius.
 const marks=[]
 for(const o of dial.children){
  if(!o.isMesh||o.geometry.attributes.position.count%24)continue
  for(let i=0;i<o.geometry.attributes.position.count;i+=24){
   const center=new T.Vector3()
   for(let j=0;j<24;j++)center.add(vertex(o,i+j))
   center.divideScalar(24)
   const r=Math.hypot(center.x,center.z)
   if(Math.min(Math.abs(r-.7725),Math.abs(r-.7985))>1e-6)continue
   const angle=(Math.atan2(center.z,center.x)*180/Math.PI+360)%360
   near(angle/2,Math.round(angle/2),1e-5)
   const slot=Math.round(angle/2)%180
   near(r,slot%5?.7985:.7725)
   marks.push(slot)
  }
 }
 assert.equal(marks.length,180)
 assert.equal(new Set(marks).size,180)
}
function scene(values,east,north,theta){
 const k=makeKit(),unit=compass.build(k,values),find=name=>k.root.getObjectByName(name)
 try{
  const [I,idx]=values,n=4*(idx+1)
  const loop=find('tangent-loop'),dial=find('tangent-dial'),needle=find('tangent-needle')
  const net=find('field-net'),eastArrow=find('field-east'),northArrow=find('field-north')
  k.root.updateMatrixWorld(true)
  const plate=bounds(find('machine-base'))
  near(bounds(loop).min.y,-1.413)
  near(bounds(find('tangent-control')).min.y,-1.413)
  assert.ok(plate.max.y>=-1.413)
  assert.deepEqual([...new Set([...k.controls.values()].map(c=>c.index))].sort(),[0,1])
  if(I===1&&north===25){
   checkHardware(loop,n)
   checkScale(dial)
   let cost=0
   k.root.traverse(o=>{
    if(!o.isMesh)return
    let a=o
    while(a&&!a.userData.assembly)a=a.parent
    assert.ok(a?.userData.assembly?.note)
    cost+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
   })
   triangles=Math.max(triangles,cost)
  }
  const [tail,tip,bearing]=needle.children
  const red=end(tip).applyMatrix4(needle.matrix),back=end(tail).applyMatrix4(needle.matrix)
  near(Math.atan2(red.z,red.x),theta)
  near(Math.hypot(red.x,red.z),.796)
  near(red.x,-back.x);near(red.z,-back.z)
  assert.ok(bounds(tip).min.y>dial.position.y+.025)
  const bore=Array.from({length:bearing.geometry.attributes.position.count},(_,i)=>{
   const p=vertex(bearing,i)
   return Math.hypot(p.x,p.z)
  })
  const shaft=dial.children.find(o=>o.geometry?.parameters.radiusTop===.021)
  near(Math.min(...bore)-shaft.geometry.parameters.radiusTop,.004)
  assert.ok(bounds(shaft).max.y>bounds(bearing).min.y)
  const blue=end(northArrow.children[1]),green=end(net.children[1])
  near(blue.x,green.x);near(blue.z,0)
  near(green.z/blue.x,east/north)
  near(Math.atan2(green.z,green.x),theta)
  assert.ok(bounds(net).min.y-bounds(northArrow).max.y>.01)
  assert.equal(eastArrow.visible,I!==0)
  if(I){
   const orange=end(eastArrow.children[1])
   near(orange.x,green.x);near(orange.z,green.z)
   const [rod,head]=eastArrow.children
   assert.ok(rod.geometry.parameters.radiusTop<head.geometry.parameters.radiusBottom)
  }
  const snapshot=()=>loop.children.filter(o=>o.name.startsWith('current-')).map(o=>[o.visible,...o.position.toArray()])
  const initial=snapshot()
  assert.equal(initial.length,6)
  for(const i of [0,1,2,3]){
   unit.setView(i)
   assert.equal(loop.visible,i===0||i===3)
   assert.equal(find('field-vectors').visible,i===2)
   for(const t of [0,.26,1.12,2.45,12,0]){
    unit.update(t);k.root.updateMatrixWorld(true)
    for(let j=0;j<6;j++){
     const light=find('current-'+j),a=.95*t*Math.sign(I)+j*tau/6
     assert.equal(light.visible,I!==0)
     near(light.position.x,R*Math.cos(a))
     near(light.position.y,R*Math.sin(a))
     near(light.position.z,.263)
    }
    frames++
   }
  }
  unit.setView(0)
  assert.deepEqual(snapshot(),initial)
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(let i=-10;i<=10;i++)for(let idx=0;idx<3;idx++)for(let north=20;north<=40;north+=5){
  const values=[i/10,idx,north]
  const [angle,field,mag,tan]=compass.measure(values).map(m=>m.value)
  const east=(4*Math.PI/3)*4*(idx+1)*i/10,theta=Math.atan(east/north)
  near(angle,theta*180/Math.PI);near(field,east)
  near(mag,Math.hypot(east,north));near(tan,east/north)
  if(north===25||([20,40].includes(north)&&[0,1,10].includes(Math.abs(i))))scene(values,east,north,theta)
  combinations++
 }
 assert.ok(Number.isFinite(wireGap)&&wireGap>.0019)
 assert.ok(Number.isFinite(lightGap)&&lightGap>.009)
 assert.ok(triangles<55000)
 console.log('apparatus-compass',{combinations,scenes,frames,wireGap,lightGap,triangles})
}finally{restore()}
