import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/hoist.js'
import {investigations} from '../src/free/hoist-lessons.js'
import {dispose} from '../src/primitives.js'

const near=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<=tol,x+' ≠ '+y)
const point=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const bounds=o=>new T.Box3().setFromObject(o,true)
const cm=.027,radius=18*cm
let cases=0,motions=0,poses=0

function controls(root){
 const camera=new T.PerspectiveCamera(30,1.6,.1,60)
 camera.position.set(5,4,11)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 const ray=new T.Raycaster(),v=new T.Vector3()
 root.traverse(o=>{
  assert(o.matrixWorld.elements.every(Number.isFinite))
  if(!o.isMesh)return
  const attr=o.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
   v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld).project(camera)
   assert(Math.abs(v.x)<1&&Math.abs(v.y)<1,'初始视角裁切器材')
  }
 })
 for(const [i,slot] of lab.slots.entries()){
  const label=root.getObjectByName(slot.name)
  ray.setFromCamera(label.localToWorld(v.set(0,0,.09)).project(camera),camera)
  let picked
  for(const hit of ray.intersectObjects(root.children,true)){
   for(let o=hit.object;o;o=o.parent){
    if(o.userData.slot!==undefined){picked=o.userData.slot;break}
   }
   if(picked!==undefined)break
  }
  assert.equal(picked,i,slot.name)
 }
}

// Compare actual joining polygons, including their outer surfaces. A
// centreline-only check would miss a mismatched tube radius or tessellation.
function seam(arc,run,u,upper){
 const {tubularSegments:n,radialSegments:m}=arc.geometry.parameters
 assert.equal(m,run.geometry.parameters.radialSegments)
 const vertex=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
 const ring=Array.from({length:m},(_,i)=>vertex(run,(upper?0:m+1)+i))
 for(let j=0;j<m;j++){
  const p=vertex(arc,j*(n+1)+u*n)
  assert(ring.some(q=>q.distanceTo(p)<1e-7),arc.name+' 与 '+run.name+' 的表面没有闭合')
 }
}

// Project the pin's actual end rings onto the empty hanger or strap and
// the back of the pointer. Matching bounding boxes alone permits a half
// supported joint when the pin is centred exactly on the edge of a plate.
function pinContact(pin,seat,z,sign,radius){
 const vertices=pin.geometry.attributes.position,origin=point(pin)
 const p=new T.Vector3(),ray=new T.Raycaster(),axis=new T.Vector3(0,0,sign)
 let samples=0
 for(let i=0;i<vertices.count;i++){
  p.fromBufferAttribute(vertices,i).applyMatrix4(pin.matrixWorld)
  if(Math.abs(p.z-z)>1e-7)continue
  const r=Math.hypot(p.x-origin.x,p.y-origin.y)
  if(r<1e-7)continue
  near(r,radius)
  ray.set(p.addScaledVector(axis,-.003),axis)
  const hit=ray.intersectObject(seat,true)[0]
  assert(hit,'高度连杆端面超出承托面')
  near(hit.distance,.003)
  samples++
 }
 assert(samples>=32)
}

function wheel(get,prefix,left,right){
 const fixed=prefix==='定轮',rotor=get(prefix+'轮盘'),arc=get(prefix+'包绳')
 const {radius:r,tube,arc:angle,tubularSegments}=arc.geometry.parameters
 near(r,radius)
 near(angle,Math.PI)
 near(arc.rotation.z,fixed?0:Math.PI)
 seam(arc,left,fixed?1:0,fixed)
 seam(arc,right,fixed?0:1,fixed)
 const lip=bounds(get(prefix+'前轮缘')),rear=bounds(get(prefix+'后轮缘'))
 const support=bounds(get(prefix+'轴架')),shaft=get(prefix+'轮轴')
 const groove=get(prefix+'绳槽').geometry.parameters
 const hub=get(prefix+'轴套').geometry.parameters
 const center=point(rotor)
 near(center.distanceTo(point(arc)),0)
 near(center.distanceTo(point(shaft)),0)
 // Minimum polygon inradius, valid at all relative wheel angles.
 const bore=Math.min(...hub.points.map(p=>p.x))*Math.cos(Math.PI/hub.segments)
 assert(bore>shaft.geometry.parameters.radiusTop)
 const outer=Math.max(...groove.points.map(p=>p.x))
 const clearance=(r-tube)*Math.cos(angle/(2*tubularSegments))-outer
 assert(clearance>=-1e-8&&clearance<.0001,'绳子陷入绳槽或脱离轮面')
 assert(rear.max.z < -tube && lip.min.z>tube,'轮缘夹绳')
 assert(support.max.z<bounds(rotor).min.z,'轮盘擦到轴架')
 if(fixed)near(support.max.y,bounds(get('横梁')).min.y)
 else near(support.min.y,bounds(get('承重板')).max.y)
 // Verify the witness spoke is in front of the support, including at 12.
 const spoke=get(prefix+'白辐条')
 const ray=new T.Raycaster(center.clone().add(new T.Vector3(0,.26,2)),new T.Vector3(0,0,-1))
 assert.equal(ray.intersectObjects(rotor.parent.children,true)[0]?.object.name,spoke.name)
 return {rotor,arc,left,right,fixed,r,extent:Math.max(r+tube,lip.max.x-center.x)}
}

function inspect(values){
 const [route,l,b,h,v]=values
 const {readings,headline,detail}=lab.solve(values)
 assert(!/NaN|undefined|Infinity/.test(headline+detail+JSON.stringify(readings)))
 assert.deepEqual(readings.map(([key])=>key),['绳端拉力','拉绳距离','提升用时','机械效率'])
 // Compute independently from the work to raise each mass, in SI units.
 const cargo=4*l,frame=4*b,height=(h+1)/10,speed=[.05,.1,.2][v]
 const useful=cargo*height,extra=frame*height,input=useful+extra
 const moving=route===2||route===3,fixed=route===1||route===3
 const direction=route===2?1:-1,distance=height*(moving?2:1)
 const force=input/distance,seconds=distance/speed
 const {root,update,duration}=lab.create(values)
 root.updateMatrixWorld(true)
 const names=new Map()
 root.traverse(o=>{if(o.name)names.set(o.name,o)})
 const get=name=>{assert(names.has(name),'缺少 '+name);return names.get(name)}
 const preset=lab.presets.some(p=>p.values.every((x,i)=>values[i]===x))
 if(preset){
  controls(root)
  for(const s of ['左','右'])for(const d of ['上','下']){
   assert(!bounds(get(s+'表壳')).intersectsBox(bounds(get(s+d+'套环'))))
  }
 }
 cases++
 if(!route||!input){
  assert.deepEqual(readings.map(([,n])=>n),Array(4).fill('—'))
  assert.match(headline,route?/没有负载/:/等待安装/)
  assert.equal(duration,0)
  update(1e6)
  for(const name of ['吊架','货箱','手柄','拉力指针','效率指针','动轮轮盘','定轮轮盘'])assert(!names.has(name))
  dispose(root)
  return
 }
 motions++
 near(duration,seconds)
 const efficiency=useful/input
 const expected=[force,distance*100,seconds,efficiency*100]
 readings.forEach(([,value],i)=>{
  assert(value.endsWith([' N',' cm',' s','%'][i]))
  near(parseFloat(value),expected[i],i===3?.050001:1e-7)
 })
 assert.equal(headline,(moving?'2':'1')+' 段绳承重，向'+(direction>0?'上':'下')+'拉')
 const numbers=detail.match(/[\d.]+/g).map(Number)
 const physical=[cargo+frame,height/seconds*100,input,useful,extra,input/seconds]
 assert.equal(numbers.length,physical.length)
 physical.forEach((n,i)=>near(n,numbers[i]))
 for(const [name,fraction] of [['拉力指针',force/30],['效率指针',efficiency]]){
  near(.5-get(name).rotation.z/(1.46*Math.PI),fraction)
 }
 const carriage=get('吊架'),box=get('货箱'),grip=get('手柄'),plate=get('承重板')
 const hands=get('手柄主体'),start=point(box),initial=point(grip)
 const beam=bounds(get('横梁')).min.y,deck=bounds(get('底座台面')).max.y
 const body=bounds(box),carrier=bounds(plate),handle=bounds(grip)
 near(body.max.y,carrier.min.y)
 assert(body.min.y>deck)
 assert.equal(names.has('动轮轮盘'),moving)
 assert.equal(names.has('定轮轮盘'),fixed)
 const left=get(moving?'锚绳':'货侧绳'),middle=moving?get('右承重绳'):left
 const wheels=[],path=[]
 if(moving){
  wheels.push(wheel(get,'动轮',left,middle))
  path.push([left,-1],[get('动轮包绳'),1])
 }
 path.push([middle,1])
 if(fixed){
  const right=get('手侧绳')
  wheels.push(wheel(get,'定轮',middle,right))
  path.push([get('定轮包绳'),-1],[right,-1])
 }
 const anchor=get(moving?'绳锚':'吊架绳头')
 const endOffset=(o,sign)=>point(o).y+sign*o.geometry.parameters.height*o.scale.y/2
 const leftScale=bounds(get('高度尺')),rightScale=bounds(get('行程尺'))
 const heightPointer=get('高度指针'),pullPointer=get('行程指针')
 const link=get('高度连杆'),pin=bounds(link),blade=bounds(heightPointer)
 near(pin.min.z,body.max.z)
 near(pin.max.z,blade.min.z)
 near(blade.min.x,point(carriage).x-.765)
 assert.equal(link.parent.userData.slot,3)
 // The bracket must meet the cap and pointer, not pierce the arrow on the
 // front of the orange grip. All three move as one rigid assembly.
 const cap=bounds(get('手柄右端盖')),stem=bounds(get('行程连杆')),bar=bounds(pullPointer)
 near(cap.max.x,stem.min.x)
 near(stem.max.z,bar.min.z)
 near(stem.min.x,bar.min.x)
 assert(stem.min.x>bounds(hands).max.x)
 if(preset){
  const ray=new T.Raycaster()
  for(const x of [-.074,0,.074]){
   ray.set(initial.clone().add(new T.Vector3(x,0,2)),new T.Vector3(0,0,-1))
   assert.equal(ray.intersectObject(grip,true)[0]?.object.name,'手柄主体','行程指针遮挡方向标记')
  }
 }
 const goal=point(get('高度目标')),limit=point(get('行程目标'))
 near(goal.y,start.y+height*100*cm)
 near(limit.y,initial.y+direction*distance*100*cm)
 for(const id of ['高度','行程']){
  const pointer=bounds(get(id+'指针')),marker=bounds(get(id+'目标'))
  assert(pointer.min.z>marker.max.z && pointer.min.x<marker.max.x && pointer.max.x>marker.min.x)
 }
 const halfGrip=(bounds(hands).max.y-bounds(hands).min.y)/2
 let originalLength
 function pose(t){
  update(t)
  root.updateMatrixWorld(true)
  const f=Math.min(1,Math.max(0,t/seconds)),rise=f*height*100*cm,pull=f*distance*100*cm
  near(point(box).y,start.y+rise)
  near(point(grip).y,initial.y+direction*pull)
  near(point(heightPointer).y,point(box).y)
  near(point(link).y,point(heightPointer).y)
  if((preset||l<=1&&b===1&&h===2&&v===2)&&(t===0||t===seconds/2||t===duration||t<0)){
   pinContact(link,box,pin.min.z,-1,.032)
   pinContact(link,heightPointer,pin.max.z,1,.016)
  }
  near(point(pullPointer).y,point(grip).y)
  near(point(box).x,point(carriage).x)
  const low=handle.min.y+direction*pull,high=handle.max.y+direction*pull
  assert(low>deck&&high<beam)
  near(point(anchor).x,point(left).x)
  near(endOffset(anchor,moving?-1:1),endOffset(left,moving?1:-1))
  const last=path.at(-1)[0]
  near(point(last).x,point(grip).x)
  near(endOffset(last,direction),point(grip).y-direction*halfGrip)
  const centers=[]
  for(const {rotor,arc,left,right,fixed,r,extent} of wheels){
   const p=point(rotor)
   centers.push(p)
   near(p.distanceTo(point(arc)),0)
   near(rotor.rotation.z*r,fixed?-pull:rise)
   near(point(left).x,p.x-r)
   near(point(right).x,p.x+r)
   near(endOffset(left,fixed?1:-1),p.y)
   near(endOffset(right,fixed?1:-1),p.y)
   if(!fixed)near(p.y,point(carriage).y)
   assert(p.y+extent<beam&&p.y-extent>carrier.max.y+rise)
   assert(p.x-extent>leftScale.max.x&&p.x+extent<rightScale.min.x)
   const dx=Math.max(0,handle.min.x-p.x,p.x-handle.max.x),dy=Math.max(0,low-p.y,p.y-high)
   assert(Math.hypot(dx,dy)>extent,'手柄与滑轮相撞')
  }
  if(wheels.length===2)assert(centers[0].distanceTo(centers[1])>wheels[0].extent+wheels[1].extent)
  // The material coordinate must agree on both sides of every tangent,
  // independently of the mesh UV direction. Each repeat is exactly 10 cm.
  let length=0
  for(const [o,sign] of path){
   const arc=o.geometry.type==='TorusGeometry',axis=arc?'x':'y'
   const len=arc?Math.PI*radius:endOffset(o,1)-endOffset(o,-1)
   assert(len>0)
   const {repeat,offset}=o.material.map
   near(repeat[axis]*10*cm,sign*len)
   near((offset[axis]+(sign<0?repeat[axis]:0))*10*cm,length)
   length+=len
  }
  originalLength??=length
  near(length,originalLength)
  poses++
  return [point(carriage).y,point(grip).y,length]
 }
 const beginning=pose(0)
 for(let i=1;i<32;i++)pose(seconds*i/32)
 const end=pose(duration)
 near(point(heightPointer).y,goal.y)
 near(point(pullPointer).y,limit.y)
 assert.deepEqual(pose(1e6),end)
 assert.deepEqual(pose(-10),beginning)
 dispose(root)
}

function enumerate(values){
 if(values.length===lab.slots.length)return inspect(values)
 for(const index of lab.slots[values.length].options.keys())enumerate([...values,index])
}
enumerate([])
assert.equal(cases,648)
assert.equal(motions,459)

// Check both conditions against the lesson numbers, including non-meter
// observations such as the ceiling reaction and the two angular travels.
const checks={
 redirect:[[10,60,6,80],[10,60,6,80]],
 pacing:[[12,30,3,100],[6,60,6,100]],
 tare:[[8,40,4,75],[10,40,4,60]],
 overhead:[[2,40,4,100],[6,40,4,33.3]],
 empty:[[4,60,12,0],[8,60,12,50]],
 fraction:[[8,20,2,50],[20,20,2,80]],
 power:[[12,40,4,83.3],[12,40,2,83.3]],
 travel:[[4,40,8,100],[4,60,12,100]],
 beam:[[16,20,4,75],[8,40,8,75]],
 spin:[[8,20,4,100],[8,60,12,100]]
}
assert.deepEqual(investigations.map(x=>x.id),Object.keys(checks).map(k=>'m-hoist-'+k))
for(const {a,b,id,source,expected} of investigations){
 const key=id.slice(8)
 assert.equal(a.filter((v,i)=>v!==b[i]).length,1)
 assert.equal(new URL(source[1]).hostname,'openstax.org')
 const data=[a,b].map(v=>lab.solve(v).readings.map(([,x])=>parseFloat(x)))
 assert.deepEqual(data,checks[key],key)
 if(key==='beam')for(const [i,[force]] of data.entries())assert(expected.includes(force*(2+i)+' N'))
 if(key==='spin')for(const [,draw] of data)for(const n of [1,2])assert(expected.includes(Math.round(draw/(n*18)*180/Math.PI)+'°'))
}
console.log('滑轮与提升通过 · '+cases+' 种搭配 · '+motions+' 组运动 · '+poses+' 次绳路、切点与间隙检查 · '+investigations.length+' 项对照探究')
