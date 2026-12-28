import assert from 'node:assert/strict'
import * as T from 'three'
import {atelierModels} from '../src/atelier-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(x,y)=>{if(!(Math.abs(x-y)<4e-7))assert.fail(x+' ≠ '+y)}
const box=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
function surface(node,origin,direction){
 const ray=new T.Raycaster(origin,direction)
 ray.layers.enableAll()
 const hit=ray.intersectObject(node,false)[0]
 assert(hit,'未找到接合面 '+node.userData.assembly?.name)
 return hit.distance
}
const peak={}
let scenes=0,frames=0
function check(id,v,verify){
 const k=makeKit()
 k.glow=(p,c,r,g)=>k.group(p,g)
 atelierModels[id](k,v,scenes++%4)
 if(id!=='eclipse')assert(k.grounded)
 const groups=new Map()
 let meshes=0,triangles=0
 k.root.traverse(o=>{
  const n=o.userData.assembly?.name
  if(n){
   if(!groups.has(n))groups.set(n,[])
   groups.get(n).push(o)
  }
  if(!o.geometry)return
  meshes++
  triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
 })
 peak[id]=[Math.max(meshes,peak[id]?.[0]||0),Math.max(triangles,peak[id]?.[1]||0)]
 const tick=t=>{
  for(const fn of k.ticks)fn(t)
  k.root.updateMatrixWorld(true)
  frames++
 }
 const state=()=>{
  const values=[]
  k.root.traverse(o=>values.push(...o.matrixWorld.elements,+o.visible))
  assert(values.every(Number.isFinite))
  return values
 }
 tick(0)
 const start=state()
 const inspect=verify(n=>k.root.getObjectByName(n),n=>groups.get(n),k)
 for(const t of [...Array.from({length:33},(_,j)=>j/32),.317,0]){
  tick(t)
  inspect(t)
 }
 assert.deepEqual(state(),start)
 dispose(k.root)
}

for(let i=1;i<=4;i++)check('weathercock',[i],(get,parts,k)=>{
 const top=box(parts('方位底盘')[1]).max.y
 const axis=parts('中心转轴'),hub=parts('风向标横杆')[0]
 near(box(axis[0]).min.y,top)
 for(const key of parts('四方位按钮'))near(box(key).min.y,top)
 for(let j=1;j<axis.length;j++)near(box(axis[j-1]).max.y,box(axis[j]).min.y)
 near(box(hub).min.y,box(axis[2]).max.y)
 near(box(hub).max.y,box(axis[4]).min.y)
 assert(hub.geometry.parameters.points[0].x*Math.cos(Math.PI/48)>axis[3].geometry.parameters.radiusTop)
 assert.equal(k.controls.get(get('vane')).value,i%4+1)
 return t=>{
  for(let j=0;j<7;j++){
   const d=get('wind-'+j).position
   assert(Math.hypot(d.x,d.y)>.286+.044*2.6)
   near(d.z,-2.121+4.242*((j/7+2*t)%1))
  }
 }
})

for(const a of [0,1])for(const b of [0,1])check('circuit',[a,b],(get,parts)=>{
 const floor=box(get('board')).max.y
 for(const [i,closed] of [a,b].entries()){
  const sw=get('switch-'+i),blade=get('blade-'+i)
  const terminal=sw.children.find(o=>o.position.z===-.548&&o.position.y===-.002)
  const seat=box(terminal).max.y
  const pin=sw.children.find(o=>o.position.y===.054&&o.geometry?.parameters?.radiusTop===.032)
  const plate=sw.children.find(o=>o.position.y===-.053)
  const swivel=box(blade.children[0])
  near(world(pin).distanceTo(world(blade)),0)
  const journal=blade.children[0].geometry.parameters
  assert(journal.points[0].x*Math.cos(Math.PI/journal.segments)>pin.geometry.parameters.radiusTop)
  for(const sign of [-1,1]){
   const cheek=sw.children.find(o=>o.position.x===sign*.148)
   const seat=box(cheek)
   near(seat.min.y,box(plate).max.y)
   assert(sign<0?seat.max.x<swivel.min.x:seat.min.x>swivel.max.x)
   const axis=world(pin).setX(world(cheek).x)
   for(let j=0;j<32;j++){
    const a=(j+.34)*Math.PI/16,d=new T.Vector3(0,Math.cos(a),Math.sin(a))
    const bore=surface(cheek,axis,d)
    const shaft=surface(pin,axis.clone().addScaledVector(d,.05),d.clone().negate())
    near(bore+shaft,.05)
   }
  }
  near(box(get('switch-foot-'+i)).min.y,floor)
  if(closed)near(box(blade.children[1]).min.y,seat)
  else assert(blade.localToWorld(new T.Vector3(0,-.042,-1.096)).y>seat+.7)
  near(world(blade.children[0]).distanceTo(world(blade)),0)
 }
 const pulses=parts('电流方向光点')||[]
 assert.equal(pulses.length,a&&b?8:0)
 return t=>{
  if(a&&b)assert.equal(new Set(pulses.map(o=>o.position.toArray().join())).size,8)
  else for(const ring of parts('断口提示圈'))near(ring.scale.x,1+.183*Math.sin(t*4*Math.PI))
 }
})

for(const cm of [25,50,75,100])check('pendulum',[cm],(get,parts)=>{
 const pairs=[25,cm].map((length,i)=>{
  const arm=get('arm-'+i),bob=get('bob-'+i),eye=arm.children.find(o=>o.geometry?.type==='LatheGeometry')
  const [shoulder,,socket]=parts(i?'可调摆线':'对照摆线')
  return ()=>{
   const up=new T.Vector3(0,1,0).applyQuaternion(arm.quaternion),down=up.clone().negate()
   const point=(x,y,z)=>arm.localToWorld(new T.Vector3(x,y,z))
   // Test both flanks of the cylindrical pivot and two latitude bands
   // of the bob, in the moving arm's coordinates.
   for(const sign of [-1,1]){
    for(const x of [.014,.033])near(
     surface(eye,point(sign*x,-.16,.009),up)+surface(shoulder,point(sign*x,-.105,.009),down),.055)
    for(const x of [.016,.03,.05])near(
     surface(bob,point(sign*x,.23-length*.029,.003),down)+
     surface(socket,point(sign*x,.18-length*.029,.003),up),.05)
   }
  }
 })
 return ()=>pairs.forEach(test=>test())
})

for(const a of [10,20,30,40])for(const b of [10,20,30,40])check('watershed',[a,b],(get,parts)=>{
 const bottom=box(parts('水池底座')[1]).max.y
 const water=get('water'),stream=parts('入池水流')[0],walls=parts('竖直池壁')
 const [mouth]=parts('入水管').slice(-1)
 for(const i of [0,1]){
  const side=walls[2*i+1],port=side.geometry.parameters.shapes.holes[0]
  const pipe=parts(i?'出水管':'入水管')[0]
  const r=Math.max(...pipe.geometry.parameters.points.map(p=>p.x))
  for(const p of port.getPoints(24)){
   const centre=world(pipe)
   near(Math.hypot(p.x,p.y+bottom-centre.y),.163)
   assert(.163*Math.cos(Math.PI/48)>r)
  }
  assert(Math.abs(world(side).x)-.023>water.geometry.parameters.width/2)
 }
 assert.equal(parts('进出水量光点').length,(a+b)/10)
 return t=>{
  near(box(water).min.y,bottom)
  near(water.scale.y/.024,50+(a-b)*t)
  near(box(stream).min.y,box(water).max.y)
  near(box(stream).max.y,box(mouth).min.y)
  assert(stream.scale.y>0)
 }
})

for(const d of [34,68,102,136,170])check('echo',[d],(get,parts)=>{
 const horn=get('horn'),wall=get('wall'),ground=box(parts('谷底地面')[1]).max.y
 const [post,foot,cradle]=parts('喇叭支架')
 near(box(foot).min.y,ground)
 near(box(post).min.y,box(foot).max.y)
 near(box(post).max.y,box(cradle).min.y)
 near(box(wall.children[4]).min.y,ground)
 near(box(wall.children[4]).min.x,wall.position.x)
 const lip=horn.children.find(o=>o.geometry?.type==='LatheGeometry'&&o.position.x===-.0205)
 near(box(lip).max.x,horn.position.x)
 assert(Math.min(...lip.geometry.parameters.points.map(p=>p.x))>.4)
 return t=>near(get('packet').position.x-horn.position.x,.029*d*(1-Math.abs(1-2*t)))
})

for(const a of [20,30,40])for(const b of [10,20,30,40])check('pinhole',[a,b],(get,parts)=>{
 const plate=get('aperture'),screen=parts('接像光屏')[0]
 const rail=parts('光具座导轨')[1],feet=parts('器材底座').filter(o=>o.geometry.type==='BoxGeometry')
 assert.equal(feet.length,3)
 for(const foot of feet)near(box(foot).min.y,box(rail).max.y)
 near(box(plate).min.y,box(feet[1]).max.y)
 for(const image of parts('屏上倒像'))near(box(image).max.x,box(screen).min.x)
 const f=get('object').position.x,hole=plate.position.x+.027,span=get('screen').position.x-f
 const photon=parts('尖端光路')[1],slope=4/a
 const rim=parts('小孔边框')[1]
 assert(.071*Math.cos(Math.PI/48)>photon.geometry.parameters.radius*Math.hypot(1,slope)+(box(rim).max.x-hole)*slope)
 return t=>{
  near(photon.position.x,f+span*t)
  near(photon.position.y,(hole-photon.position.x)*slope)
 }
})

for(const i of [1,2,3])check('eclipse',[i],(get,parts)=>{
 const station=get('observer-'+i),earth=get('earth'),ring=parts('当前站标记')[0]
 const n=station.position.clone().sub(earth.position).normalize()
 near(n.dot(new T.Vector3(0,0,1).applyQuaternion(ring.quaternion)),1)
 const {radius,tube}=ring.geometry.parameters
 near(Math.hypot(ring.position.distanceTo(earth.position),radius)-tube,earth.geometry.parameters.radius)
 assert(box(get('sun-image')).max.z<box(get('moon-image')).min.z)
 const [ray,light]=parts('本影边界光线')
 const vec=new T.Vector3(0,ray.geometry.parameters.height,0).applyQuaternion(ray.quaternion)
 return t=>near(light.position.distanceTo(ray.position.clone().addScaledVector(vec,t-.5)),0)
})

for(const v of [2,3,4])for(const f of [2,3,4,5])check('braking',[v,f],(get,parts)=>{
 const rail=box(parts('粗糙接触面')[0]),block=get('block')
 near(rail.min.y,box(parts('水平轨道底座')[0]).max.y)
 near(box(parts('滑块中心标记')[0]).min.y,box(block.children[0]).max.y)
 for(const n of ['松手起点线','停止位置线'])near(box(parts(n)[0]).max.y,rail.max.y)
 return t=>{
  for(const shoe of block.children.slice(1,3)){
   const b=box(shoe)
   near(b.min.y,rail.max.y)
   assert(b.min.x>rail.min.x&&b.max.x<rail.max.x)
  }
  near(block.position.x,-2.703+1.344*v*v/(2*f)*(2*t-t*t))
  near(get('speed').scale.x,.352*v*(1-t))
  assert.equal(get('friction').visible,t<1)
 }
})
console.log(scenes,'套装配',frames,'帧，全部复位，网格与三角形峰值',peak)

// Probe both crank bores from inside, including just behind each end
// face. The shafts must fill the bores, not just touch the lever faces.
for(const r of [20,30,40,50])for(const w of [60,180]){
 const k=makeKit()
 atelierModels.winch(k,[r,w],0)
 const arm=k.root.getObjectByName('crank'),L=.309*r/10
 const parts=studyParts(k,{id:'winch'})
 const section=name=>parts.find(p=>p.name===name).nodes
 const [web,driveHead]=section('摇臂'),[shaft]=section('绞盘转轴')
 const [pin,grip,stop]=section('握柄')
 const ray=new T.Raycaster()
 for(const t of [0,.25,.5,.75,1,.317,0]){
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  const width=box(web)
  near(width.max.x-width.min.x,.174)
  near(box(shaft).min.x,width.min.x)
  near(box(driveHead).max.x,width.min.x)
  near(box(pin).max.x,width.max.x)
  near(box(grip).max.x,width.min.x)
  near(box(pin).min.x,box(stop).max.x)
  near(box(grip).min.x-box(stop).max.x,.018)
  assert(box(section('轴承座')[0]).min.x-width.max.x>.19)
  near(world(grip).y,.249+L*Math.sin(t*Math.PI/2))
  near(world(grip).z,L*Math.cos(t*Math.PI/2))
  for(const [z,axis,head] of [[0,shaft,driveHead],[L,pin,stop]]){
   const radius=axis.geometry.parameters.radiusTop
   for(let j=0;j<48;j+=5){
    const a=(j+.5)*Math.PI/24
    const direction=new T.Vector3(0,Math.cos(a),Math.sin(a)).transformDirection(arm.matrixWorld)
    for(const x of [-.086,0,.086]){
     const centre=arm.localToWorld(new T.Vector3(x,0,z))
     ray.set(centre,direction)
     const seat=ray.intersectObject(web)[0]
     near(seat.distance,radius*Math.cos(Math.PI/48))
     ray.set(centre.clone().addScaledVector(direction,.2),direction.clone().negate())
     near(seat.point.distanceTo(ray.intersectObject(axis)[0].point),0)
    }
    const edge=arm.localToWorld(new T.Vector3(-.7,0,z)).addScaledVector(direction,radius+.004)
    ray.set(edge,new T.Vector3(1,0,0))
    assert(ray.intersectObject(head).length,'轴端挡头必须盖住轴孔边缘')
   }
  }
 }
 dispose(k.root)
}
