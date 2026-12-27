import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {catalog,normalize,sources} from '../src/courses.js'
import {parsecs,transitDepth,systemMass,fluxRatio,geoSpeed,parcelTemperature,riverSlope,coastShift,runData,storage} from '../src/cosmos.js'
import {cosmosModels,obscured} from '../src/cosmos-models.js'
import {cosmosMissions} from '../src/cosmos-missions.js'
import {guides} from '../src/guides/cosmos.js'
const answers={parallax:[125],transit:[15,40],binarystars:[4,2],magnitude:[0,5],geowind:[6,60],dryparcel:[24,1500],rivergrade:[160,80],tideline:[1,10],runlength:[5,3],voxels:[4,6,16]}
const ids=Object.keys(answers)
for(const d of [cosmosModels,cosmosMissions,guides])assert.deepEqual(Object.keys(d),ids)
const close=(x,y,e=1e-7)=>assert.ok(Math.abs(x-y)<e,x+' ≠ '+y)
const all=params=>params.reduce((vs,p)=>vs.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,j)=>v.concat(p.min+j*p.step))),[[]])
const maxes={}
let vectors=0,scenes=0
// Project actual vertices using the lesson camera's narrowest unobstructed
// width and height. Include the samples at both animation endpoints.
function frame(k,id){
 const [yaw,pitch,z]=k.pose,r=14.7
 const camera=new T.PerspectiveCamera(2*Math.atan(4.92/z/(2*r))*180/Math.PI,8.5/4.92,.1,65)
 camera.position.set(Math.sin(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r,Math.cos(yaw)*Math.cos(pitch)*r)
 camera.lookAt(0,0,0);camera.updateMatrixWorld()
 const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const point=new T.Vector3(),m=new T.Matrix4()
 k.root.traverseVisible(o=>{
  if(!o.geometry)return
  const pos=o.geometry.getAttribute('position')
  m.multiplyMatrices(view,o.matrixWorld)
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i).applyMatrix4(m)
   maxes[id]=Math.max(maxes[id]||0,Math.abs(point.x),Math.abs(point.y))
  }
 })
}
for(const id of ids){
 const course=catalog.find(c=>c.id===id),vset=all(course.params),m=cosmosMissions[id]
 const guide=guides[id],{terms,why,compare:[A,B,diff],check,apply}=guide
 const initial=course.params.map(p=>p.value)
 assert.equal(new URL(sources[course.ref][1]).protocol,'https:')
 assert.equal(m.test(initial),false)
 assert.deepEqual(vset.filter(m.test),[answers[id]])
 assert.deepEqual(terms.map(t=>t[2]),[0,1,2,3])
 assert.ok(why.length>=60&&why.length<=140&&diff.length>20)
 assert.ok(check[0]&&check[2]&&typeof check[1]==='boolean'&&apply[0]&&apply[1].length>20)
 assert.deepEqual(normalize(course,A),A);assert.deepEqual(normalize(course,B),B)
 assert.equal(A.filter((x,i)=>x!==B[i]).length,1)
 const [question,choices,index,explanation]=course.quiz
 assert.ok(question&&new Set(choices).size===3&&choices[index]&&explanation)
 for(const vals of vset){
  const lesson=course.build(vals)
  const [a,b,c]=vals
  vectors++
  assert.equal(lesson.steps.length,4)
  assert(!/NaN|Infinity|undefined/.test(JSON.stringify(lesson)))
  for(const s of [0,1,2,3]){
   scenes++
   const k=makeKit()
   cosmosModels[id](k,vals,s)
   assert(k.ticks.length&&k.controls.size&&k.labels.length>=2&&k.labels.length<=4)
   for(const control of k.controls.values()){
    if(control.project){
     for(const y of [-10,0,8]){
      const to=Object.assign([...vals],control.project(0,y));assert.deepEqual(normalize(course,to),to)
     }
    }else{
     const to=vals.slice();to[control.index]=control.value;assert.deepEqual(normalize(course,to),to)
    }
   }
   const find=name=>k.root.getObjectByName(name)
   const count=prefix=>{let total=0;k.root.traverse(o=>{if(o.name.startsWith(prefix))total++});return total}
   const tick=u=>{k.ticks.forEach(f=>f(u));k.root.updateMatrixWorld(true)}
   const snapshot=()=>{const positions=[];k.root.traverse(o=>{if(o.name)positions.push(...o.matrixWorld.elements)});return positions}
   tick(.321);const before=snapshot();tick(.873);tick(.321);assert.deepEqual(snapshot(),before)
   for(const u of [0,.5,1]){
    tick(u)
    if(s===0||s===3)frame(k,id)
    k.root.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))assert.fail('nonfinite matrix '+id+' '+vals)})
    if(id==='parallax'){
     close(parsecs(a)*a,1000)
     const earth=find('earth'),star=find('target'),ray=find('sightline')
     close(earth.position.lengthSq()-earth.position.y**2,2.23**2)
     close(earth.position.distanceTo(star.position),ray.scale.y)
    }else if(id==='transit'){
     const r=a/100,d=b/100,x=(u*2-1)*1.32
     close(find('planet').geometry.parameters.radius,1.39*r)
     close(find('planet').position.y,1.39*d)
     const fraction=obscured(r,Math.hypot(d,x))
     close(fraction,u===.5?transitDepth(a)/100:0)
     close(find('cursor').position.y,.72-33*fraction)
    }else if(id==='binarystars'){
     const p=find('primary').getWorldPosition(new T.Vector3()),q=find('companion').getWorldPosition(new T.Vector3())
     close(p.distanceTo(q),.817*a);close(p.multiplyScalar(2).add(q).length(),0)
     close(find('arms').rotation.y+.195,2*Math.PI*u/b)
     close(systemMass(a,b)*b*b,a**3)
    }else if(id==='magnitude'){
     const height=i=>find('column-'+i).geometry.parameters.height
     close(height(0)/height(1),fluxRatio(a,b))
     close(Math.log10(height(0)/height(1))*2.5,b-a)
    }else if(id==='geowind'){
     const vector=key=>{
      const [shaft,tip]=find(key).children
      return new T.Vector3(0,shaft.geometry.parameters.height+tip.geometry.parameters.height,0).applyQuaternion(shaft.quaternion)
     }
     close(vector('gradient').add(vector('deflection')).length(),0)
     close(vector('gradient').z,-a*.151)
     close(vector('wind').x/.175,geoSpeed(a,b))
     close(geoSpeed(a,b)*1.2*2*7.292e-5*Math.sin(b*Math.PI/180)*5e5,100*a)
     assert.equal(count('isobar-'),a+1)
    }else if(id==='dryparcel'){
     close((find('parcel').position.y+1.215)/.000903,b*u)
     close(find('temperature').scale.y/.056-20,parcelTemperature(a,b*u))
     close(parcelTemperature(a,b*u),a-.0098*b*u)
    }else if(id==='rivergrade'){
     close(riverSlope(a,b)*b,a)
     const p=find('river').geometry.attributes.position
     let length=0
     const slopes=[]
     for(let i=2;i<p.count;i+=2){
      const dl=Math.hypot(p.getX(i)-p.getX(i-2),p.getZ(i)-p.getZ(i-2))
      length+=dl;slopes.push((p.getY(i-2)-p.getY(i))/dl)
     }
     close(p.getY(0)-p.getY(p.count-1),a*.0092,1e-6)
     assert(length>p.getX(p.count-1)-p.getX(0))
     for(const slope of slopes)close(slope*length,a*.0092,3e-5)
    }else if(id==='tideline'){
     const tide=find('tide'),line=find('shore')
     close(tide.position.x+tide.scale.x,line.position.x)
     close(tide.position.y+tide.scale.y,line.position.y-.016)
     close((line.position.x+1.962)/.094,coastShift(a,b)*u)
     close((line.position.y-.016+.298)/.48,a*u)
     close(coastShift(a,b)*b/100,a)
    }else if(id==='runlength'){
     assert.equal(count('pixel-'),a*b)
     assert.equal(count('pair-'),b)
     const decoded=[]
     for(let i=0;i<b;i++){
      const pair=find('pair-'+i)
      assert.equal(count('pip-'+i),a)
      const color=pair.children[2].material.color.getHex()
      for(let j=0;j<a;j++){
       assert.equal(find('pixel-'+(i*a+j)).material.color.getHex(),color)
       decoded.push(i%2)
      }
     }
     assert.deepEqual(decoded,runData(a,b))
    }else if(id==='voxels'){
     assert.equal(count('slice-'),b)
     assert.equal(count('voxel-'),a*a*b)
     const slots=Array.from({length:16},(_,j)=>find('bit-'+j).material.color.getHex())
     assert.equal(slots.filter(x=>x!==0x35546d).length,c)
     close(count('voxel-')*c,8*storage(a,b,c))
    }
   }
   dispose(k.root)
  }
 }
}
// Compare partial disk overlap to an independent numerical area integral.
for(const r of [.05,.1,.15,.2])for(const d of [1-r,1-r/2,1,1+r/2,1+r]){
 const n=24000,dx=2*r/n
 let area=0
 for(let i=0;i<n;i++){
  const x=d-r+(i+.5)*dx
  area+=2*Math.sqrt(Math.max(0,Math.min(1-x*x,r*r-(x-d)**2)))*dx
 }
 close(obscured(r,d),area/Math.PI,1e-7)
}
for(const id of ids)assert(maxes[id]<1,id+' exceeds camera bounds '+maxes[id])
console.log('cosmos ✓ '+ids.length+' 课，'+vectors+' 组参数，'+scenes+' 个场景，挑战唯一解、图鉴、几何、动画与相机校验通过')
