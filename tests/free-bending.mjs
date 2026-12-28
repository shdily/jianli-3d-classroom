import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,trace} from '../src/free/bending.js'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,e=2e-7)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const rad=Math.PI/180
const fmt=x=>x===null?'—':Math.round(x*100)/100+'°'
const n=[1,4/3,1.5,2.42]
const angles=[0,10,20,30,40,Math.atan(2/Math.sqrt(5))/rad,45,Math.atan(3/Math.sqrt(7))/rad,50,60,70,80]
const {presets,slots}=lab
assert.equal(lab.title,'折射与全反射')
assert(!('clockScale' in lab))
assert.deepEqual(slots.map(s=>s.options.length),[4,4,12,3,4])
assert.deepEqual(slots[2].options,angles.map(fmt))
assert.deepEqual(presets.at(-1).values,[0,0,0,0,0])
assert.deepEqual(presets.slice(0,2).map(p=>p.values),[[2,0,4,1,2],[2,0,6,1,2]])
assert.match(lab.source[1],/^https:\/\//)

// A unit transmitted wave vector is real only if the square of the
// normal component is nonnegative. Use atan2, independently of asin.
function reference([a,b,j,light,sensor]){
 const i=angles[j],x=n[a]/n[b]*Math.sin(i*rad),y2=1-x*x
 const c=a>b?Math.atan2(n[b],Math.sqrt(n[a]**2-n[b]**2))/rad:null
 const critical=!!light&&Math.abs(y2)<1e-12
 const total=!!light&&y2 < -1e-12
 const r=!light||total?null:critical?90:Math.atan2(x,Math.sqrt(y2))/rad
 const reflected=light&&a!==b?i:null
 const hit=sensor===1?reflected!==null:sensor===2?r!==null&&r<90:sensor===3&&critical
 return {i,c,critical,total,r,reflected,hit}
}

let cases=0,frames=0,picks=0,criticalCount=0
const layouts=new Map()
const add=v=>layouts.set(v.join(),v)
for(const p of presets)add(p.values)
for(let a=0;a<n.length;a++)for(let b=0;b<n.length;b++)for(const j of angles.keys()){
 for(let light=0;light<3;light++)for(let sensor=0;sensor<4;sensor++){
  const v=[a,b,j,light,sensor],expected=reference(v),actual=trace(v)
  const {i,c,critical,total,r,reflected,hit}=expected
  for(const [key,value] of Object.entries(expected)){
   if(typeof value==='number'){assert.notEqual(actual[key],null);near(actual[key],value)}
   else assert.equal(actual[key],value)
  }
  const {headline,readings,detail}=lab.solve(v)
  assert.deepEqual(readings,[
   ['反射角',fmt(reflected)],['折射角',fmt(r)],['临界角',fmt(c)],
   ['探测结果',!sensor?'未安装':!hit?'未命中':light===1?'红光命中':'绿光命中']
  ],v.join())
  assert(!/NaN|undefined|Infinity/.test(headline+detail))
  if(!light)assert.match(headline,/关闭/)
  else if(total)assert.match(headline,/全反射/)
  else if(critical){
   assert.match(headline,/临界角/)
   assert.equal(r,90)
   near(i,c)
   criticalCount++
  }else if(a===b)assert.match(headline,/直行/)
  else if(!j)assert.match(headline,/垂直入射/)
  else assert.equal(Math.sign(r-i),Math.sign(a-b))
  cases++
 }
}
assert.deepEqual([cases,criticalCount],[2304,16])
for(const j of angles.keys())add([2,0,j,1,2])
for(const [a,b,j] of [[0,1,11],[3,2,3],[3,0,0],[1,0,7],[1,0,8],[2,1,9],[1,1,11],[0,0,0]]){
 add([a,b,j,2,1]);add([a,b,j,1,3])
}
add([0,3,1,2,2])
add([3,2,4,0,1])
add([2,0,5,1,0])

const world=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
function view(yaw,pitch,front=false){
 const camera=front?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,dimensions:[960,600],yaw,pitch,config:{width:9.3,height:5.7},
  distance:16,lab:true,scale:1,focus:new T.Vector3()})
 return camera
}
const views=[view(.17,.13),view(0,0,true),view(0,1.56)]
function pick(root,target,slot,value,slide=false){
 for(const camera of slide?views:views.slice(0,2)){
  const point=target.clone().project(camera),ray=new T.Raycaster()
  assert(Math.max(Math.abs(point.x),Math.abs(point.y))<1,'镜头外 '+target.toArray())
  ray.setFromCamera(point,camera)
  let node=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
  while(node&&node.userData.slot===undefined)node=node.parent
  assert.equal(node?.userData.slot,slot,'错误点选 '+node?.name)
  assert.equal(node.userData.value,value,node.name)
  assert.equal(!!node.userData.slide,slide,node.name)
  picks++
 }
}

function inspect(v){
 const {root,stops,duration,update}=lab.create(v)
 const {i,r,reflected,hit}=reference(v)
 const [,,j,light,sensor]=v
 const get=name=>root.getObjectByName(name)
 const box=name=>bounds(get(name))
 assert.equal(duration,light?7.5:0)
 root.updateMatrixWorld(true)
 const handle=get('slider-bending-angle')
 assert.equal(stops.length,angles.length)
 near(world(handle).distanceTo(stops[j]),0)
 near(box('金色握把').min.z,box('入射角滑轨').max.z)
 pick(root,stops[j],2,undefined,true)
 const base=box('仪器底座'),dial=box('光学量角盘'),panel=box('测角控制台')
 assert(dial.max.x<panel.min.x&&dial.min.y>base.max.y)
 near(panel.min.y,base.max.y)
 assert(box('上半介质片').min.z>box('量角盘背板').max.z)
 near(box('上半介质片').min.y,box('下半介质片').max.y)
 assert(box('分度圈').min.z>box('上半介质片').max.z)
 // The rail bridges the normal markings. Both sides of the shoe must
 // stay supported and clear of the lips at every incidence setting.
 const down=xy=>new T.Raycaster(xy.setZ(1),new T.Vector3(0,0,-1))
 const foot=box('弧轨支座'),rail=box('光源弧轨'),shoe=box('弧轨滑靴')
 near(foot.min.z,box('上半介质片').max.z)
 near(foot.max.z,rail.min.z)
 near(rail.max.z,shoe.min.z)
 near(rail.max.z,box('弧轨挡边').min.z)
 assert(box('弧轨挡边').max.z<box('光源弧托').min.z)
 const probe=(name,x,y)=>down(get(name).localToWorld(new T.Vector3(x,y,0)))
 for(const x of [-.04,.04]){
  const ray=probe('弧轨滑靴',x,0)
  near(ray.intersectObject(get('弧轨支座'))[0].point.z,rail.min.z)
  near(ray.intersectObject(get('光源弧轨'))[0].point.z,shoe.min.z)
 }
 const origin=world(get('光学量角盘'))
 const points=get('弧轨滑靴').geometry.attributes.position
 for(let k=0;k<points.count;k++){
  const vertex=get('弧轨滑靴').localToWorld(new T.Vector3().fromBufferAttribute(points,k)).sub(origin)
  const radius=Math.hypot(vertex.x,vertex.y)
  assert(radius>1.359&&radius<1.532*Math.cos(Math.PI/180))
 }
 const dashed=probe('光学量角盘',0,1.435)
 assert.equal(dashed.intersectObject(get('弧轨支座')).length,0)
 assert(dashed.intersectObject(get('角度尺'))[0].point.z<rail.min.z)
 const keys=[]
 for(const [slot,{name,options}] of slots.entries()){
  for(const k of options.keys()){
   const button=get(slot===2?'角度档'+k:name+'键'+k)
   const extent=bounds(button)
   if(slot===2){
    near(world(button).x,stops[k].x)
    near(stops[k].y,stops[j].y)
    near(stops[k].z,stops[j].z)
    // Only the short tick extends behind the knob, with room in depth.
    assert(extent.max.z<box('金色握把').min.z)
    assert(bounds(button.children[0]).max.y<box('金色握把').min.y)
   }
   for(const other of keys)assert(!extent.intersectsBox(other),'键位重叠 '+button.name)
   keys.push(extent)
   pick(root,extent.getCenter(new T.Vector3()).setZ(extent.max.z),slot,k)
  }
 }
 // Both faces and the discrete light/detector keys must remain pickable.
 for(const [slot,x,y] of [i<45?[0,-1.13,.32]:[0,-.32,1.13],[1,-.93,-.84]]){
  pick(root,get('光学量角盘').localToWorld(new T.Vector3(x,y,.002)),slot)
 }
 assert.equal(!!get('探测范围'),!!sensor)
 assert.equal(!!get('探测亮点'),hit)
 assert.equal(!!get('入射线'),!!light)
 assert.equal(!!get('反射线'),reflected!==null)
 assert.equal(!!get('折射线'),r!==null)
 const O=world(get('光学量角盘')).setZ(.18)
 function checkRay(name,dx,dy,length,shared=false){
  const path=get(name)
  near(world(path).distanceTo(O),0)
  const tip=path.localToWorld(new T.Vector3(length,0,0))
  near(tip.x-O.x,dx*length);near(tip.y-O.y,dy*length);near(tip.z,O.z)
  const beam=path.children.find(o=>o.geometry?.type==='CylinderGeometry')
  if(shared)assert(!beam)
  else{
   near(beam.geometry.parameters.height,length)
   near(world(beam).distanceTo(O),length/2)
   assert(bounds(beam).min.z>box('分度圈').max.z)
  }
  return tip
 }
 if(light){
  const emitter=checkRay('入射线',-Math.sin(i*rad),Math.cos(i*rad),1.27)
  near(emitter.distanceTo(world(get('出光口'))),.008)
  if(reflected!==null)checkRay('反射线',Math.sin(i*rad),Math.cos(i*rad),i?1.78:1.27,!i)
  if(r!==null)checkRay('折射线',Math.sin(r*rad),-Math.cos(r*rad),1.78)
  if(hit){
   const lamp=get('探测亮点'),mount=box('探测亮点座')
   const face=down(world(lamp)).intersectObject(get('方向探测器'))[0]
   near(mount.min.z,face.point.z)
   near(mount.max.z,world(lamp).z-lamp.geometry.parameters.height/2)
   near(box('探测范围').min.z,.0185)
   const dir=world(get('探测亮点')).sub(O).setZ(0)
   near(dir.length(),2.001)
   const ray=get(sensor===1?'反射线':'折射线')
   near(dir.normalize().distanceTo(new T.Vector3(1,0,0).applyQuaternion(ray.quaternion)),0)
  }
 }
 const frame=fraction=>{
  update(duration*fraction)
  root.updateMatrixWorld(true)
  root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),o.name))
  const cycle=3*Math.max(0,Math.min(fraction,1)),t=cycle===3?1:cycle%1
  const result=[]
  for(const name of ['入射线','反射线','折射线']){
   const pulse=get(name+'光点')
   if(!pulse)continue
   const enter=name==='入射线'
   assert.equal(pulse.visible,enter?t<=.418:t>.418)
   const distance=enter?1.27*Math.max(0,1-t/.418):(name==='反射线'&&!i?1.27:1.78)*Math.max(0,(t-.418)/.582)
   near(world(pulse).distanceTo(O),distance)
   const trail=get(name+'光迹'),front=get(name+'波头')
   const span=enter?1.27-distance:distance
   assert.equal(front.visible,pulse.visible)
   near(front.position.x,distance)
   assert.equal(trail.visible,span>0)
   if(trail.visible){
    near(trail.scale.x,span)
    near(trail.position.x+(enter?-1:1)*span/2,distance)
    near(trail.position.x+(enter?1:-1)*span/2,enter?1.27:0)
    const [halo,core]=trail.children
    assert(halo.geometry.parameters.height>core.geometry.parameters.height)
    assert(core.material.opacity>.85&&halo.material.vertexColors)
    const alpha=halo.geometry.attributes.color
    near(alpha.getW(0),0)
    near(alpha.getW(alpha.count/2),1)
   }
   result.push(pulse.visible,...world(pulse).toArray(),trail.visible,trail.scale.x,trail.position.x)
  }
  if(hit)assert.equal(get('探测亮点').visible,cycle>=1)
  frames++
  return result
 }
 const start=frame(0),split=frame(.418/3),middle=frame(.6),end=frame(1)
 const half=frame(.5)
 if(light){
  near(get('入射线光迹').scale.x,1.27)
  for(const name of ['反射线光迹','折射线光迹']){
   const branch=get(name)
   if(branch)assert(branch.visible&&branch.scale.x>.17)
  }
 }
 if(light){assert.notDeepEqual(start,split);assert.notDeepEqual(start,end)}
 else assert.deepEqual(start,end)
 assert.deepEqual(frame(1.2),end)
 assert.deepEqual(frame(-.1),start)
 assert.deepEqual(frame(.6),middle)
 assert.deepEqual(frame(1/3),start)
 assert.deepEqual(frame(.5),half)
 dispose(root)
}
for(const v of layouts.values())inspect(v)
console.log('折射与全反射通过 · '+cases+' 种组合 · '+layouts.size+' 套装置 · '+frames+' 帧 · '+picks+' 次点选')
