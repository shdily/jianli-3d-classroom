import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/belt.js'
import {benches} from '../src/free-catalog.js'
import {investigations} from '../src/free/belt-lessons.js'
import {dispose} from '../src/primitives.js'

const tau=2*Math.PI,cm=.13,round=n=>Math.round(n*100)/100
const near=(a,b,tol=4e-7)=>assert(Math.abs(a-b)<=tol,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const layouts=new Map()
let cases=0,poses=0
function reference([a,b,s,d,c,on]){
 const left=4+2*a,right=4+2*b,rpm=[0,10,15,20,30][s],gap=24+6*c
 const beta=Math.asin((left-right)/gap),span=Math.sqrt(gap**2-(left-right)**2)
 const length=2*span+Math.PI*(left+right)+2*beta*(left-right)
 const speed=rpm*left*Math.PI/30,output=on*rpm*left/right
 return {left,right,rpm,gap,on,beta,span,length,speed,output,sign:d?-1:1}
}
function enumerate(v=[]){
 if(v.length<lab.slots.length){
  for(const i of lab.slots[v.length].options.keys())enumerate([...v,i])
  return
 }
 const {rpm,on,beta,speed,output,length,sign}=reference(v)
 const {headline,detail,readings}=lab.solve(v)
 assert.deepEqual(readings,[
  ['从轮转速',round(output)+' 转/分'],
  ['皮带速度',on?round(speed)+' cm/s':'—'],
  ['皮带全长',on?round(length)+' cm':'—'],
  ['色标绕行一周',on&&rpm?round(length/speed)+' s':'—']
 ])
 if(on){
  assert(detail.includes('主轮的圆弧占 '+round(180+beta*360/Math.PI)+'°'))
  assert(detail.includes('从轮的占 '+round(180-beta*360/Math.PI)+'°'))
 }
 if(rpm)assert(headline.includes(sign>0?'顺时针':'逆时针'))
 if(on&&rpm===20&&sign===(v[0]%2?-1:1))layouts.set(v.join(),v)
 cases++
}
enumerate()
assert.equal(cases,960)
assert.equal(layouts.size,48)
for(const {values} of lab.presets)layouts.set(values.join(),values)

function checkControls(root){
 const camera=new T.PerspectiveCamera(30,1.6,.1,60)
 camera.position.set(5,4,11)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 const ray=new T.Raycaster(),point=new T.Vector3()
 root.traverse(o=>{
  assert(o.matrixWorld.elements.every(Number.isFinite))
  if(!o.isMesh)return
  const attr=o.geometry.attributes.position
  for(let j=0;j<attr.count;j++){
   point.fromBufferAttribute(attr,j).applyMatrix4(o.matrixWorld).project(camera)
   assert(Math.abs(point.x)<1&&Math.abs(point.y)<1,'器材超出画面')
  }
 })
 for(const [i,slot] of lab.slots.entries()){
  const label=root.getObjectByName(slot.name)
  ray.setFromCamera(label.localToWorld(point.set(0,0,.08)).project(camera),camera)
  let hit=ray.intersectObjects(root.children,true)[0].object
  while(hit&&hit.userData.slot===undefined)hit=hit.parent
  assert.equal(hit?.userData.slot,i,slot.name)
 }
}

function checkAssembly(root,prefix){
 const get=name=>root.getObjectByName(name),rotor=get(prefix+'轮盘')
 const ptr=get(prefix+'轴距指针'),face=get('轴距尺'),shaft=get('轮轴'+(prefix==='主轮'?0:1))
 const scale=box(face),pointer=box(ptr),x=rotor.position.x
 near(pointer.min.z,scale.max.z)
 near((pointer.min.x+pointer.max.x)/2,x)
 // Trace the physical link from the bearing slide to the pointer. The
 // section below the belt and the bend over the scale need separate gaps.
 const arm=get(prefix+'指针连臂')
 assert.equal(arm.parent,ptr.parent)
 near(box(arm).getCenter(new T.Vector3()).x,x)
 const front=box(arm).min.z
 const towardsBase=new T.Raycaster(new T.Vector3(x,scale.min.y+.17,front+.05),new T.Vector3(0,0,-1))
 near(towardsBase.intersectObject(ptr.parent,true)[0].point.z,front)
 const underside=(y,z)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,1,0)).intersectObject(arm)[0].point.y
 near(underside(pointer.max.y-.01,ptr.position.z),pointer.max.y)
 near(underside(scale.max.y,face.parent.position.z)-scale.max.y,.012)
 const band=get('开口皮带')
 if(band){
  const envelope=box(band),low=envelope.min.y
  const ray=new T.Raycaster(new T.Vector3(x,low,rotor.position.z),new T.Vector3(0,-1,0))
  assert(ray.intersectObject(arm)[0].distance>.052,'皮带擦碰轴距连臂')
  const attr=arm.geometry.attributes.position,v=new T.Vector3()
  for(let i=0;i<attr.count;i++){
   v.fromBufferAttribute(attr,i).applyMatrix4(arm.matrixWorld)
   assert(v.y<low-.052||v.z>envelope.max.z+.12)
  }
 }
 const [yaw,pitch]=benches.belt.pose
 const eye=new T.Vector3().setFromSphericalCoords(16,Math.PI/2-pitch,yaw)
 // Aim through the actual scale and pointer in front and default views.
 const tick=new T.Vector3(x,face.parent.position.y,scale.max.z+.009)
 const mark=pointer.getCenter(new T.Vector3()).setZ(pointer.max.z)
 for(const target of [tick,mark])for(const origin of [eye,target.clone().setZ(16)]){
  const ray=new T.Raycaster(origin,target.clone().sub(origin).normalize())
  const hit=ray.intersectObject(root,true)[0]
  near(hit.point.distanceTo(target),0)
  if(target===mark)assert.equal(hit.object.name,ptr.name)
  else assert(hit.object.parent===face.parent,'指针盖住主刻线')
 }
 // Test both hidden mating faces: the pressure sleeve must touch the
 // hub cover and the back of the nut without cutting through either.
 const collar=box(get(prefix+'压套')),shoulder=get(prefix+'轴肩')
 near(shoulder.geometry.parameters.points[0].x,shaft.geometry.parameters.radiusTop)
 near(box(shoulder).max.z,box(get(prefix+'轮毂')).min.z)
 near(collar.max.z,box(shaft).max.z)
 const origin=collar.getCenter(new T.Vector3()).add(new T.Vector3(0,.099,0))
 for(const sign of [-1,1]){
  const ray=new T.Raycaster(origin,new T.Vector3(0,0,sign))
  const hit=ray.intersectObject(rotor,true)[0]
  near(hit.point.z,sign>0?collar.max.z:collar.min.z)
 }
}

// Inspect the actual inside and outside strips, including the closing
// seam, not just the ideal radii used by the numeric solution.
function checkStrip(root,m){
 const {left,right,gap,span,length,beta}=m
 const get=name=>root.getObjectByName(name),belt=get('开口皮带')
 const {position,normal,uv}=belt.geometry.attributes
 const n=position.count/8,half=(n-1)/2
 assert(Number.isInteger(half)&&half>90)
 const vertex=(i,k)=>new T.Vector3().fromBufferAttribute(position,8*i+k).applyMatrix4(belt.matrixWorld)
 const pitch=i=>vertex(i,0).lerp(vertex(i,4),.5)
 const main=get('主轮轮盘').position,second=get('从轮轮盘').position
 const steps=[0,1,half,half+1,n-1]
 const offsets=[0,span,span+(Math.PI-2*beta)*right,2*span+(Math.PI-2*beta)*right,length]
 for(const [j,i] of steps.entries())near(uv.getX(8*i),offsets[j]/length)
 for(let k=0;k<8;k++)near(vertex(0,k).distanceTo(vertex(n-1,k)),0)
 for(let i=0;i<n;i++){
  for(const j of [0,2,4,6])near(vertex(i,j).distanceTo(vertex(i,(j+7)%8)),0)
  near(vertex(i,0).z-main.z,.14)
  near(vertex(i,1).z-main.z,-.14)
  near(vertex(i,0).distanceTo(vertex(i,6)),.09)
  const j=i*8,radial=new T.Vector3().fromBufferAttribute(normal,j)
  const center=i>0&&i<=half?second:main
  const delta=pitch(i).sub(center),r=cm*(center===main?left:right)
  near(delta.length(),r)
  near(delta.dot(radial),r)
  if(i){
   assert(uv.getX(j)>uv.getX(j-8))
   const dir=pitch(i).sub(pitch(i-1))
   // The measured winding must show the outside face, not cull it.
   assert(dir.cross(vertex(i,1).sub(vertex(i,0))).dot(radial)>0)
  }
 }
 for(const i of [0,half]){
  const dir=pitch(i+1).sub(pitch(i))
  near(dir.length(),span*cm)
  near(dir.dot(pitch(i).sub(i?second:main)),0,1.3e-6)
  near(dir.dot(pitch(i+1).sub(i?main:second)),0,1.3e-6)
  near(dir.normalize().y,-Math.sin(beta))
 }
 // The two wheel axes must remain outside every inside belt segment.
 for(const [name,center,radius] of [['主轮',main,left],['从轮',second,right]]){
  const rim=get(name+'轮缘'),hub=get(name+'轮毂')
  const innerRim=rim.geometry.parameters.points[0].x
  const outerRim=rim.geometry.parameters.points[1].x
  near(outerRim,radius*cm-.045,.00025)
  near(hub.geometry.parameters.points[0].x,.091)
  assert(innerRim>hub.geometry.parameters.points[1].x)
  assert(box(rim).min.z<box(belt).min.z&&box(rim).max.z>box(belt).max.z)
  for(let i=1;i<n;i++){
   const side=new T.Line3(vertex(i-1,4),vertex(i,4))
   const point=side.closestPointToPoint(center,true,new T.Vector3())
   assert(point.setZ(center.z).distanceTo(center)>=outerRim-4e-7,'带内侧穿入'+name)
  }
 }
 near(main.distanceTo(second),gap*cm)
 assert(box(belt).min.y>box(get('轴距尺')).max.y)
 assert(box(belt).max.y<box(get('仪表横梁')).min.y)
 const tex=belt.material.map
 assert.equal(tex.wrapS,T.RepeatWrapping)
 assert.deepEqual([...tex.image.data.slice(0,4)],[255,198,40,255])
 assert.deepEqual([...tex.image.data.slice(-4)],[255,198,40,255])
}
function inspect(v){
 const {root,update,duration}=lab.create(v),m=reference(v)
 const {gap,rpm,output,span,speed,length,sign,on}=m
 const get=name=>root.getObjectByName(name)
 root.updateMatrixWorld()
 const main=get('主轮轮盘'),second=get('从轮轮盘'),belt=get('开口皮带')
 near(get('从轮轴距指针').getWorldPosition(new T.Vector3()).x-get('主轮轴距指针').getWorldPosition(new T.Vector3()).x,gap*cm)
 assert.equal(!!belt,!!on)
 assert.equal(duration===0,!rpm)
 assert.equal(!!get('上带方向'),!!(rpm&&on))
 if(get('上带方向'))near(Math.cos(get('上带方向').rotation.z),sign)
 checkControls(root)
 for(const prefix of ['主轮','从轮'])checkAssembly(root,prefix)
 if(on)checkStrip(root,m)
 for(const t of [0,.25,2,4,12,39.8,...(speed?[span/speed,length/speed]:[]),0]){
  update(t)
  root.updateMatrixWorld()
  near(main.rotation.z,-sign*rpm*tau*t/60)
  near(second.rotation.z,-sign*output*tau*t/60)
  if(on){
   const phase=belt.material.map.offset.x+sign*t*speed/length
   near(phase,Math.round(phase))
   near(-main.rotation.z*m.left,sign*speed*t)
   near(-second.rotation.z*m.right,sign*speed*t)
  }
  for(const [name,rotor] of [['主轮',main],['从轮',second]]){
   const spoke=get(name+'白辐条'),r=.24
   const tip=spoke.localToWorld(new T.Vector3(0,r,0)).sub(rotor.position)
   near(tip.x,-Math.sin(rotor.rotation.z)*r)
   near(tip.y,Math.cos(rotor.rotation.z)*r)
   const shaft=get('轮轴'+(rotor===main?0:1))
   const edge=shaft.localToWorld(new T.Vector3(.09,0,0)).sub(rotor.position)
   near(edge.x,.09*Math.cos(rotor.rotation.z))
   near(edge.y,.09*Math.sin(rotor.rotation.z))
  }
  poses++
 }
 dispose(root)
}

const answers={
 link:([a,b])=>{near(a.output,0);near(b.output,11.25);assert(!a.on&&b.on)},
 reverse:([a,b])=>{near(a.sign,1);near(b.sign,-1);near(a.speed,b.speed);near(b.output,20)},
 reduction:([a,b])=>{near(a.output,20);near(b.output,10);near(a.speed,b.speed)},
 feed:([a,b])=>{near(round(a.speed),6.28);near(round(b.speed),12.57)},
 spacing:([a,b])=>{near(round(a.length),85.70);near(b.length-a.length,24);near(a.output,b.output)},
 contact:([a,b])=>{near(round(180+a.beta*360/Math.PI),151.04);near(round(180+b.beta*360/Math.PI),160.81)},
 lap:([a,b])=>{near(round(a.length/a.speed),14.57);near(round(b.length/b.speed),7.29)},
 counter:([a,b])=>{near(Math.floor(a.output/15),1);near(Math.floor(b.output/15),3)},
 phase:([a,b])=>{
  const sync=m=>[1,2,3,4].find(n=>Number.isInteger(n*m.output/m.rpm))*60/m.rpm
  near(sync(a),12);near(sync(b),3)
 },
 infer:([a,b])=>{near(160/a.output,12);near(160/b.output,8);near(a.speed,b.speed)}
}
const pairs=new Set(),ids=new Set()
assert.equal(investigations.length,Object.keys(answers).length)
for(const x of investigations){
 const {a,b}=x
 assert.equal(a.filter((e,i)=>e!==b[i]).length,1)
 for(const v of [a,b]){
  assert.equal(v.length,lab.slots.length)
  assert(v.every((n,i)=>lab.slots[i].options[n]))
  layouts.set(v.join(),v)
 }
 pairs.add([a.join(),b.join()].sort().join('|'))
 for(const key of ['title','question','observe','expected','explain','limit'])assert(x[key].trim())
 assert.equal(new URL(x.source[1]).protocol,'https:')
 assert.match(x.id,/^m-belt-/)
 const key=x.id.slice(7)
 answers[key]([reference(a),reference(b)])
 ids.add(key)
}
assert.equal(ids.size,investigations.length)
assert.equal(pairs.size,investigations.length)
for(const v of layouts.values())inspect(v)
console.log('皮带传动通过 · '+cases+' 种搭配 · '+layouts.size+' 组装配 · '+poses+' 次联动与复位 · '+investigations.length+' 项对照探究')
