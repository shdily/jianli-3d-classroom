import assert from 'node:assert/strict'
import * as T from 'three'
import {combustionModels} from '../src/combustion-models.js'
import {makeKit,dispose} from '../src/primitives.js'

globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}})})})}
const {PI,sin,cos,hypot,sqrt}=Math
const near=(a,b,e=1e-7)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const pos=o=>o.getWorldPosition(new T.Vector3())
const bounds=o=>new T.Box3().setFromObject(o,true)
let scenes=0,frames=0,passages=0,maxCamError=0,minPlugGap=Infinity,minRailGap=Infinity
const costs={}
function run(id,params,step,count,prepare){
 const k=makeKit()
 try{
  const model=combustionModels[id](k,params,step)
  const names=new Map()
  k.root.traverse(o=>{
   const name=o.userData.assembly?.name
   if(name&&!names.has(name))names.set(name,o)
  })
  k.root.updateMatrixWorld(true)
  const check=prepare(model,name=>names.get(name),name=>k.root.getObjectByName(name))
  let first
  for(let j=0;j<=count+1;j++){
   const t=j>count?0:j/count
   for(const tick of k.ticks)tick(t)
   k.flush?.()
   k.root.updateMatrixWorld(true)
   check(t)
   if(t===0||t===.5){
    const pose=[]
    let meshes=0,triangles=0
    k.root.traverseVisible(o=>{
     if(!o.isMesh||!o.layers.isEnabled(0))return
     meshes++
     pose.push(...o.matrixWorld.elements)
     triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1)
    })
    assert(pose.length&&pose.every(Number.isFinite))
    if(t===0){
     if(!first)first=pose
     else assert.deepEqual(pose,first,id+' 回拖后位姿变化')
    }
    const cost=costs[id]??={meshes:0,triangles:0}
    cost.meshes=Math.max(cost.meshes,meshes)
    cost.triangles=Math.max(cost.triangles,Math.round(triangles))
   }
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}

// Probe the plate on its own, as in the exploded view. Every washer must
// sit between a blind pocket and the raised rim, around a real through hole.
function checkWheel(fly,arm,dial){
 const [wheel,rim,...trim]=fly.children.filter(o=>o.userData.assembly?.name==='曲柄转盘')
 const bolts=fly.children.filter(o=>o.userData.part==='轮毂螺钉')
 const washers=fly.children.filter(o=>o.userData.part==='轮毂平垫圈')
 assert.equal(trim.length,12)
 assert.equal(bolts.length,6)
 assert.equal(washers.length,6)
 const face=bounds(wheel).max.z,ray=new T.Raycaster()
 ray.layers.enableAll()
 near(bounds(arm.children[0]).min.z,face)
 near(bounds(rim).min.z,face)
 const {radius,tube,tubularSegments}=rim.geometry.parameters
 const lip=(radius-tube)*cos(PI/tubularSegments)
 const down=new T.Vector3(0,0,-1),mid=pos(wheel).z
 for(const [i,bolt] of bolts.entries()){
  const disk=trim[2*i],bead=trim[2*i+1],washer=washers[i]
  const center=pos(bolt).setZ(mid),seat=pos(disk).setZ(mid)
  near(center.distanceTo(pos(washer).setZ(mid)),0)
  near(bounds(washer).min.z,face)
  near(bounds(washer).max.z,bolt.localToWorld(new T.Vector3()).z)
  assert(bounds(bolt).min.z>bounds(dial.children[1]).max.z+.01)
  const boreDirection=new T.Vector3(cos(PI/24),sin(PI/24),0)
  ray.set(center,boreDirection)
  const bore=ray.intersectObject(wheel)[0].distance
  const extent=o=>{
   const p=o.geometry.attributes.position
   let outer=0
   for(let j=0;j<p.count;j++){
    if(o===bolt&&p.getZ(j)>=0)continue
    outer=Math.max(outer,hypot(p.getX(j),p.getY(j))*o.scale.x)
   }
   return outer
  }
  assert(bore>extent(bolt)+.0005&&bore<.0195)
  ray.set(center.clone().add(new T.Vector3(.002,.004,.2)),down)
  assert.equal(ray.intersectObject(wheel).length,0,'螺杆通孔封堵')
  const outer=extent(washer)
  assert(center.distanceTo(pos(wheel))+outer<lip-.006,'垫圈侵入轮缘')
  assert(center.distanceTo(seat)>outer+disk.geometry.parameters.radiusTop+.005)
  ray.set(seat.clone().add(new T.Vector3(.003,.002,.2)),down)
  const hits=ray.intersectObject(wheel)
  near(hits[0].point.z,bounds(disk).min.z)
  near(hits.at(-1).point.z,bounds(wheel).min.z)
  near(bounds(bead).min.z,bounds(disk).max.z)
  assert(bounds(bead).max.z<face-.002)
 }
}

// Both journals must meet the rear faces of the moving rod bosses
// through a full revolution, even for the shortest rod and longest throw.
for(let r=30;r<=50;r+=5)for(let l=120;l<=180;l+=10)for(let step=0;step<4;step++){
 run('crank',[r,l],step,24,({rod,fly,slide,rig,scale},part,get)=>{
  const big=part('曲柄销与连杆大头'),small=part('活塞销与连杆小头')
  const lower=get('偏心销轴'),upper=get('滑块销轴')
  checkWheel(fly,part('曲柄'),part('曲柄角度盘'))
  near(bounds(lower).min.z,bounds(get('偏心销座')).max.z)
  near(bounds(upper).min.z,bounds(get('滑块本体')).max.z)
  const guide=part('导轨与支座')
  near(bounds(guide.children[1]).max.z,bounds(part('曲柄角度盘').children[0]).min.z)
  const feet=rig.children.filter(o=>o.userData.assembly?.name==='导轨与支座'&&o.position.z===-.079)
  assert.equal(feet.length,4)
  for(const foot of feet){
   const b=bounds(foot)
   near(Math.min(Math.abs(b.min.x-pos(rig).x),Math.abs(b.max.x-pos(rig).x)),.386)
   assert(b.distanceToPoint(pos(rig))>r*scale+get('偏心销座').geometry.parameters.radiusTop)
  }
  return t=>{
   const angle=(step+t)*PI/2,x=r*sin(angle),y=r*cos(angle)
   const h=y+sqrt(l*l-x*x)
   near(fly.rotation.z,-angle)
   near(rod.position.x,x*scale)
   near(rod.position.y,y*scale)
   near(slide.position.y,h*scale)
   for(const [shaft,eye] of [[lower,big],[upper,small]]){
    const a=pos(shaft),b=pos(eye)
    near(hypot(a.x-b.x,a.y-b.y),0)
    near(a.z+shaft.geometry.parameters.height/2,b.z-eye.geometry.parameters.height/2)
   }
   near(pos(big).distanceTo(pos(small)),l*scale)
   near(pos(upper).x,pos(rig).x)
   near(pos(part('滑块指针')).y,pos(upper).y)
  }
 })
}

// Measure the actual extruded contour against the follower, including
// points between profile samples. Axial lift alone cannot establish contact.
function edgeDistance(p,outline){
 let best=Infinity
 for(let i=1;i<outline.length;i++){
  const a=outline[i-1],b=outline[i],x=b.x-a.x,y=b.y-a.y
  const f=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y)))
  best=Math.min(best,hypot(p.x-a.x-f*x,p.y-a.y-f*y))
 }
 return best
}
let minForkGap=Infinity
function checkFollower({cam,roller,valve,profile},pin){
 const ears=valve.children.filter(o=>Math.abs(o.position.z)===.065)
 const plate=valve.children.find(o=>o.geometry?.parameters.radiusTop===.159)
 assert.equal(ears.length,2)
 near(pos(pin).distanceTo(pos(roller)),0)
 const ray=new T.Raycaster(),a=PI/48
 ray.layers.enableAll() // Include the individual sources of the two instanced ears.
 const radius=(obj,z)=>{
  ray.set(pos(roller).add(new T.Vector3(0,0,z)),new T.Vector3(cos(a),sin(a),0))
  return ray.intersectObject(obj,true)[0].distance
 }
 const axle=radius(pin,0)
 near(axle,.015*cos(a))
 near(radius(roller,0)-axle,.0015*cos(a))
 ray.set(pos(pin).add(new T.Vector3(.004,.001,.2)),new T.Vector3(0,0,-1))
 assert.equal(ray.intersectObjects([roller,...ears],true).length,0,'滚子或叉板封住了销孔')
 let outer=0
 for(const ear of ears){
  const side=Math.sign(ear.position.z),b=bounds(ear),r=bounds(roller)
  near(radius(ear,ear.position.z),axle)
  near(b.min.y,bounds(plate).max.y)
  near(side>0?b.min.z-r.max.z:r.min.z-b.max.z,.0035)
  assert.ok(b.max.y-bounds(pin).max.y>.004)
  // Enclose both fork cheeks by a rounded end over vertical sides.
  const p=ear.geometry.attributes.position
  for(let j=0;j<p.count;j++)outer=Math.max(outer,hypot(p.getX(j),Math.max(0,p.getY(j))))
 }
 // Subtract half a chord to cover points between sampled cam vertices.
 const halfChord=Math.max(...profile.slice(1).map((p,i)=>p.distanceTo(profile[i])))/2
 return q=>{
  const c=cos(cam.rotation.z),s=sin(cam.rotation.z)
  for(const p of profile){
   const x=p.x-q.x,y=p.y-q.y
   const d=hypot(x*c-y*s,Math.max(0,x*s+y*c))
   minForkGap=Math.min(minForkGap,d-outer-halfChord)
  }
  assert.ok(minForkGap>.008,'凸轮擦到滚子叉板')
 }
}
for(let step=0;step<4;step++){
 run('valves',[2400,1],step,360,({piston,gas},part,get)=>{
  const train=['进气','排气'].map((name,i)=>{
   const cam=part(name+'凸轮'),roller=get(name+'滚子'),seat=get(name+'阀座')
   const valve=part(name+'门'),spring=cam.parent.children.find(o=>
    o.userData.assembly?.name==='气门弹簧与底座'&&o.position.x===cam.position.x&&o.geometry.type==='TubeGeometry')
   const profile=cam.children[0].geometry.parameters.shapes.getPoints()
   const lip=seat.geometry.parameters.points[0]
   near(lip.y,.439)
   near(lip.x,.212-(lip.y-.4105)*.091/.075)
   const dots=cam.parent.children.filter(o=>o.userData.assembly?.name===name+'流向标记')
   assert.equal(dots.length,9)
   return {i,cam,roller,valve,spring,profile,dots}
  })
  const forks=train.map(t=>checkFollower(t,get(t.roller.name+'销')))
  return t=>{
   near(gas.scale.y+piston.position.y,.414)
   assert(gas.scale.y>0)
   for(const {i,cam,roller,valve,spring,profile,dots} of train){
    const lift=step===(i?3:0)?.081*1.357*sin(PI*t)**2:0
    near(valve.position.y,-lift)
    near(cam.rotation.z,-(step+t-(i?3.5:.5))*PI/2)
    const q=cam.worldToLocal(pos(roller))
    const error=Math.abs(edgeDistance(q,profile)-roller.geometry.parameters.radiusTop)
    maxCamError=Math.max(maxCamError,error)
    assert(error<.00022,'凸轮与滚子间隙 '+error)
    forks[i](q)
    const wire=spring.geometry.boundingBox
    near(spring.position.y+wire.min.y*spring.scale.y,.7675)
    near(spring.position.y+wire.max.y*spring.scale.y,1.208-lift)
    assert(.3935-lift>piston.position.y+.0225)
    for(const point of dots)if(point.visible){
     assert(lift>.009)
     const {x,y,z}=point.position,r=point.scale.x*.044
     const radial=hypot(x-valve.position.x,z)
     if(y>=.439&&y<=.497){
      assert(radial+r<Math.max(.14,.212-(y-.4105)*.091/.075))
      passages++
     }
     if(y+lift>=.3935&&y+lift<=.4855)
      assert(radial-r>Math.min(.212,.212-(y+lift-.4105)*.091/.075))
    }
   }
  }
 })
}

console.log({minForkGap})

// Inspect the visible cylinders independently of the motor's hidden head.
const order=[1,3,4,2]
for(const selected of order)for(let step=0;step<4;step++){
 run('firing',[1800,selected],step,24,({drive,center},part,get)=>{
  const active=order[(order.indexOf(selected)+step)%4]
  const rails=center.children.filter(o=>o.userData.assembly?.name==='气缸轮廓线')
  assert.equal(rails.length,8)
  const lamps=drive.cycles.map(({piston,gas},i)=>{
   const lens=get('点火指示'+(i+1)),rim=get('缸口标记'+(i+1)),post=lens.parent
   near(post.position.x,piston.position.x)
   assert.equal(post===part('做功缸标记'),active===i+1)
   for(const rail of rails.slice(i*2,i*2+2)){
    const offset=Math.abs(rail.position.x-piston.position.x)
    near(offset,rim.geometry.parameters.radius)
    near(rail.position.y+rail.geometry.parameters.height/2,
     post.position.y+rim.position.y-rim.geometry.parameters.tube)
    minRailGap=Math.min(minRailGap,offset-rail.geometry.parameters.radiusTop-.410)
   }
   const tip=post.children.find(o=>o.geometry?.type==='CylinderGeometry')
   return {lens,piston,gas,tipY:post.position.y+tip.position.y-tip.geometry.parameters.height/2}
  })
  return t=>{
   const a=(order.indexOf(selected)+2+step+Math.min(t,1-1e-9))*PI
   near(drive.shaft.rotation.x,a)
   for(const [i,{lens,piston,gas,tipY}] of lamps.entries()){
    assert.equal(gas.children.find(o=>o.isSprite).visible,active===i+1)
    const theta=a-PI*order.indexOf(i+1)
    near(piston.position.y,-1.097+.431*cos(theta)+sqrt(1.043**2-(.431*sin(theta))**2))
    minPlugGap=Math.min(minPlugGap,tipY-piston.position.y-.2795)
    near(lens.position.y-lens.geometry.parameters.radius*lens.scale.y,-lens.geometry.parameters.radius)
   }
  }
 })
}
assert(passages>0&&minRailGap>.01&&minPlugGap>.02)
console.log({scenes,frames,passages,maxCamError,minRailGap,minPlugGap,costs})
