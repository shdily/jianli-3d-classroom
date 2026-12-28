import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,rolling} from '../src/free/inertiabench.js'
import {dispose} from '../src/primitives.js'
import {Museum,visibleLineage} from '../src/museum.js'

const near=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b)
const settings=[[0,1/2,1,2/5,2/3],[8,10,12,15,18,20],[.5,1,1.5,2,3,4],[5,10,15,20,25,30],[1,1.2,1.5,1.8,2,2.4,3]]
assert.equal(lab.title,'转动惯量滚落实验')
assert.equal(lab.clockScale,undefined)
assert.deepEqual(lab.slots.map(x=>x.options.length),settings.map(x=>x.length))
for(let i=1;i<settings.length;i++)assert.deepEqual(lab.slots[i].options.map(parseFloat),settings[i])
const [first,second]=lab.presets
assert.equal(first.values.filter((x,i)=>x!==second.values[i]).length,1)
assert.deepEqual(lab.presets.at(-1).values,[0,0,0,0,0])
assert.match(lab.source[1],/^https:\/\//)

// Independent endpoint reference from potential energy and mean velocity.
let cases=0,empty=0,frames=0,grabs=0
function checkPhysics(values){
 const [k,cm,mass,deg,L]=values.map((n,i)=>settings[i][n])
 const q=rolling(values),{readings,headline,detail}=lab.solve(values)
 assert.equal(readings.length,4)
 assert(!/NaN|Infinity|undefined/.test(headline+detail))
 cases++
 if(!k){
  empty++
  assert(readings.every(([,v])=>v==='—'))
  assert.equal(q.time,0)
  assert(Object.values(q.sample(1)).every(v=>v===0))
  return
 }
 const R=cm/100,h=L*Math.sin(deg*Math.PI/180),E=mass*9.8*h,I=mass*k*R*R
 const speed=Math.sqrt(2*E/(mass+I/R**2)),time=2*L/speed,omega=speed/R
 const expected=[time,speed,omega,.5*I*omega**2]
 assert.deepEqual(readings.map(([key])=>key),['滚落时间','末速度','末角速度','转动动能'])
 for(const [i,[,value]] of readings.entries()){
  assert.equal(value.split(' ')[1],['s','m/s','rad/s','J'][i])
  near(parseFloat(value),expected[i],.00050001)
 }
 near(q.time,time);near(q.inertia,I)
 near(q.acceleration,speed/time)
 near(q.friction*R,I*omega/time)
 near(q.friction,q.minimum*mass*9.8*Math.cos(q.theta))
 near(q.friction+mass*q.acceleration,mass*9.8*h/L)
 for(const ratio of [0,.37,.5,1]){
  const s=q.sample(time*ratio)
  near(s.distance,L*ratio**2)
  near(s.speed,speed*ratio)
  near(s.angle,s.distance/R)
  near(s.speed,s.omega*R)
  near(s.rotational,k*s.linear)
  near(s.linear+s.rotational,E*ratio**2)
 }
}
for(const a of settings[0].keys())for(const r of settings[1].keys())for(const m of settings[2].keys())
 for(const theta of settings[3].keys())for(const l of settings[4].keys())checkPhysics([a,r,m,theta,l])
assert.deepEqual([cases,empty],[7560,1512])

function camera(yaw,pitch,ortho=false){
 const camera=ortho?new T.OrthographicCamera(-1,1,1,-1,.04,98):new T.PerspectiveCamera(30,1.6,.04,98)
 Museum.prototype.aim.call({camera,yaw,pitch,dimensions:[960,600],lab:true,scale:1,distance:16,
  focus:new T.Vector3(),config:{width:9.3,height:5.7}})
 return camera
}
const front=camera(0,0,true),above=camera(0,1.56),normal=camera(.09,.13)
const world=node=>node.getWorldPosition(new T.Vector3())
const probe=new T.Raycaster()
function hit(root,camera,point){
 const pos=point.clone().project(camera)
 assert(Math.max(Math.abs(pos.x),Math.abs(pos.y))<1)
 probe.setFromCamera(pos,camera)
 let node=probe.intersectObject(root,true).find(i=>visibleLineage(i.object))?.object
 while(node&&node.userData.slot===undefined)node=node.parent
 return node
}
function localBox(o,parent){
 const m=parent.matrixWorld.clone().invert().multiply(o.matrixWorld)
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.clone().applyMatrix4(m)
}
function checkFixings(slider){
 const rail=slider.parent
 const strip=rail.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
 const heads=rail.children.filter(o=>o.geometry?.type==='CylinderGeometry')
 assert(strip&&heads.length===2)
 const track=localBox(strip,rail),grip=localBox(slider.children[0],rail)
 near(grip.min.z,track.max.z)
 const direction=new T.Vector3(0,0,-1).transformDirection(rail.matrixWorld)
 for(const head of heads){
  const fixing=localBox(head,rail)
  near(fixing.min.z,track.min.z)
  assert(grip.min.z-fixing.max.z>.0039)
  // Check that each head sits in a hole, with steel left around the rim.
  const ray=new T.Raycaster(rail.localToWorld(new T.Vector3(head.position.x,0,.4)),direction)
  assert(ray.intersectObject(head).length)
  assert.equal(ray.intersectObject(strip).length,0)
  ray.ray.origin.copy(rail.localToWorld(new T.Vector3(head.position.x,.045,.4)))
  assert(ray.intersectObject(strip).length)
 }
}
function checkFollower(root,ramp,x){
 const shoe=root.getObjectByName('测距滑靴'),guide=root.getObjectByName('测距导轨')
 const arm=root.getObjectByName('测距指针臂')
 const seat=localBox(shoe,ramp),track=localBox(guide,ramp),link=localBox(arm,ramp)
 near((seat.min.x+seat.max.x)/2,x)
 assert(seat.min.x>track.min.x&&seat.max.x<track.max.x)
 near(seat.max.z,link.min.z)
 assert(seat.max.y>link.min.y)
 // Probe each lip from underneath and the matching flange from above.
 // Under the stem the shoe must clear the bottom of the T section.
 function surfaces(mesh,dz,sign){
  const origin=ramp.localToWorld(new T.Vector3(x,sign>0?-.3:-.23,guide.position.z+dz))
  const ray=new T.Raycaster(origin,new T.Vector3(0,sign,0).transformDirection(ramp.matrixWorld))
  return ray.intersectObject(mesh).map(hit=>ramp.worldToLocal(hit.point).y)
 }
 for(const dz of [-.0125,.0125]){
  const lip=surfaces(shoe,dz,1),flange=surfaces(guide,dz,-1)
  assert(lip.length>=2&&flange.length)
  near(lip.at(-1),flange[0])
 }
 near(surfaces(guide,0,1)[0]-surfaces(shoe,0,-1)[0],.002)
}
function checkControls(root,stops,values){
 const slider=root.getObjectByName('slider-inertiabench-倾角')
 checkFixings(slider)
 assert.equal(stops.length,6)
 near(stops[values[3]].distanceTo(world(slider)),0)
 assert.equal(slider.userData.slot,3)
 assert.equal(slider.userData.slide,true)
 for(const camera of [normal,front,above]){
  assert.equal(hit(root,camera,world(slider))?.name,slider.name)
  grabs++
 }
 for(let i=0;i<6;i++){
  if(i)assert(stops[i].x>stops[i-1].x)
  const mark=root.getObjectByName('倾角'+settings[3][i])
  near(world(mark).x,stops[i].x)
  for(const camera of [normal,front]){
   const detent=hit(root,camera,world(mark))
   assert.equal(detent?.userData.slot,3)
   assert.equal(detent.userData.value,i)
  }
 }
 for(const i of [0,1,2,4]){
  const dial=root.getObjectByName(lab.slots[i].name+'旋钮')
  assert(dial)
  for(const camera of [normal,front])assert.equal(hit(root,camera,world(dial))?.userData.slot,i)
 }
}

function checkFraming(root){
 const point=new T.Vector3()
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const vertices=o.geometry.attributes.position
  for(const camera of [normal,front,above]){
   const transform=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).multiply(o.matrixWorld)
   for(let i=0;i<vertices.count;i++){
    point.fromBufferAttribute(vertices,i).applyMatrix4(transform)
    assert(Math.max(Math.abs(point.x),Math.abs(point.y))<.99,'超出视野 '+(o.name||o.parent.name))
   }
  }
 })
}

// Sample the two rows of live readings without requiring canvas textures.
function checkVisibility(root,display){
 for(const camera of [front,normal])for(const x of [-1.798,-.601,.596,1.797])for(const y of [-.408,.399]){
  const target=display.localToWorld(new T.Vector3(x,y,.098))
  probe.setFromCamera(target.project(camera),camera)
  let node=probe.intersectObject(root,true)[0]?.object
  while(node&&node!==display)node=node.parent
  assert(node,'滚动物体遮住了读数')
 }
}

function checkLayout(values){
 const q=rolling(values),{root,stops,duration,update}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 near(duration,q.time*6)
 if(values===first.values)assert(duration>=6&&duration<=12)
 root.updateMatrixWorld(true)
 checkControls(root,stops,values)
 checkFraming(root)
 const ramp=get('滚道'),bed=get('接触面'),body=get('滚动物体')
 const pointer=get('转角指针'),display=get('动能与运动读数')
 const half=(bed.geometry.parameters.width-.61)/2,unit=half*2/q.length
 near(ramp.rotation.z,-q.theta)
 near(bed.position.y+bed.geometry.parameters.height/2,0)
 assert.equal(!!body,!!q.shape)
 assert(Number.isFinite(duration))
 const startHeight=body?world(body).y:0
 for(const percentage of [0,.31,.745,.82,1,1.2,.5,-.2,.31]){
  update(duration*percentage);root.updateMatrixWorld(true)
  const expected=q.sample(q.time*percentage)
  const current=display.userData.reading
  for(const key in expected)near(current[key],expected[key])
  near(pointer.rotation.z,-expected.angle)
  if(q.theta>0.5&&q.radius===.2)checkVisibility(root,display)
  root.traverseVisible(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
  if(body){
   const at=ramp.worldToLocal(world(body))
   near(at.x,expected.distance*unit-half)
   checkFollower(root,ramp,at.x)
   near(at.y,q.radius*unit)
   near(at.z,0)
   near(body.rotation.z,-expected.angle)
   near(at.x+half,-body.scale.x*body.rotation.z)
   near(startHeight-world(body).y,expected.distance*unit*Math.sin(q.theta))
   // Check all vertices in track coordinates. Decorative markers must not
   // penetrate the tread surface during arbitrary backward seeks.
   const railInverse=ramp.matrixWorld.clone().invert(),matrix=new T.Matrix4(),point=new T.Vector3()
   let gap=Infinity
   body.traverseVisible(o=>{
    if(!o.isMesh)return
    matrix.multiplyMatrices(railInverse,o.matrixWorld)
    const pos=o.geometry.getAttribute('position')
    for(let i=0;i<pos.count;i++){
     point.fromBufferAttribute(pos,i).applyMatrix4(matrix)
     gap=Math.min(gap,point.y)
    }
   })
   near(gap,0,.001)
  }
  frames++
 }
 dispose(root)
}
for(const preset of lab.presets)checkLayout(preset.values)
for(const angle of settings[3].keys()){
 for(const shape of [1,2,3,4])checkLayout([shape,5,5,angle,3])
 checkLayout([3,0,0,angle,6])
}
checkLayout([0,5,5,5,6])
console.log({cases,empty,frames,grabs})
