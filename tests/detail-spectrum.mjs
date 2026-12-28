import assert from 'node:assert/strict'
import {Box3,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {spectrumModels} from '../src/spectrum-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(x,y,e=1e-6)=>assert(Math.abs(x-y)<e,x+' ≠ '+y)
const meshes=(obj,test=()=>true)=>{
 const list=[]
 obj.traverse(n=>{if(n.isMesh&&test(n))list.push(n)})
 return list
}
function part(k,name){
 let hit
 k.root.traverse(o=>{if(!hit&&o.userData.assembly?.name===name)hit=o})
 assert(hit,name)
 return hit
}
const bounds=o=>new Box3().setFromObject(o,true)
const width=(o,x)=>o.isMesh&&Math.abs(bounds(o).getSize(new Vector3()).x-x)<1e-6
const batchCount=(k,name)=>meshes(k.root,o=>o.userData.assembly?.name===name)
 .reduce((sum,o)=>sum+(o.count||1),0)
const costs={}
let frames=0,gap=0,margin=Infinity,stopClearance=Infinity,viewExtent=0
const point=new Vector3(),matrix=new Matrix4(),instance=new Matrix4()
// Check the actual vertices of copies too. Their untransformed bounding
// boxes would put all the tread ribs and graduations at the origin.
function vertices(root,fn){
 for(const m of meshes(root)){
  const pos=m.geometry.attributes.position
  for(let j=0;j<(m.count||1);j++){
   if(m.isInstancedMesh){
    m.getMatrixAt(j,instance)
    matrix.multiplyMatrices(m.matrixWorld,instance)
   }else matrix.copy(m.matrixWorld)
   for(let i=0;i<pos.count;i++)fn(point.fromBufferAttribute(pos,i).applyMatrix4(matrix))
  }
 }
}
function fit(k){
 const [a,b,z]=k.pose,cam=new PerspectiveCamera()
 cam.position.set(14.7*Math.sin(a)*Math.cos(b),14.7*Math.sin(b),14.7*Math.cos(a)*Math.cos(b))
 cam.lookAt(0,0,0)
 cam.updateMatrixWorld(true)
 vertices(k.root,p=>{
  p.applyMatrix4(cam.matrixWorldInverse)
  viewExtent=Math.max(viewExtent,Math.max(Math.abs(p.x)/4.25,Math.abs(p.y)/2.46)*z*14.7/-p.z)
 })
 assert(viewExtent<1)
}
function scene(key,parameters,step){
 const k=makeKit()
 spectrumModels[key](k,parameters,step)
 const all=meshes(k.root)
 const tris=all.reduce((sum,o)=>sum+(o.count||1)*(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0)
 const calls=all.length
 if(!costs[key]||costs[key].calls<calls)costs[key]={calls,tris}
 assert(key==='rolling'?calls<100&&tris<30000:calls<130&&tris<45000)
 k.set=t=>{for(const tick of k.ticks)tick(t)}
 k.set(0)
 k.root.updateMatrixWorld(true)
 return k
}

function wheelScene(R,v,step){
 const k=scene('rolling',[R,v],step)
 try{
  const hub=k.root.getObjectByName('centre'),wheel=k.root.getObjectByName('wheel')
  const road=part(k,'固定路面')
  const r=1.795*R,ground=Math.max(...road.children.filter(o=>!o.userData.assembly).map(o=>bounds(o).max.y))
  near(hub.position.y-r,ground)
  assert.deepEqual(k.pose,[.025,.047,1.018])
  assert.equal(k.controls.get(wheel).index,0)
  assert.equal(batchCount(k,'位移刻度'),49)
  const face=meshes(k.root,o=>o.userData.assembly?.name==='位移刻度')
  const front=Math.max(...face.map(o=>bounds(o).max.z))
  if(step===2)for(const key of ['瞬时接触点','底点平移分量','底点转动分量']){
   const d=bounds(part(k,key)).min.z-front
   assert(d>.02,key)
   margin=Math.min(margin,d)
  }
  const axle=bounds(part(k,'轮毂与轴心'))
  near(axle.min.z,-axle.max.z)
  assert(axle.max.z>.25*r)
  assert.equal(wheel.children.filter(n=>n.userData.assembly?.name==='径向轮辐').length,8)
  const contact=[]
  vertices(wheel,p=>{
   const x=p.x-hub.position.x,y=p.y-hub.position.y,rho=Math.hypot(x,y)
   assert(rho<=r+1e-6)
   if(Math.abs(rho-r)<1e-6&&p.z>0)contact.push([x,y])
   if(Math.abs(p.z)>.145)assert(r-rho>.01)
  })
  assert(contact.length>=288)
  const x0=hub.position.x
  const sample=t=>{
   k.set(t)
   const a=wheel.rotation.z
   near(hub.position.x-x0,1.795*v*t/2)
   near(hub.position.x-x0,-r*a)
   near(a,-v*t/(2*R))
   let low=Infinity
   const c=Math.cos(a),s=Math.sin(a)
   for(const [x,y] of contact)low=Math.min(low,hub.position.y+s*x+c*y-ground)
   assert(low>=-1e-6&&low<.00035)
   gap=Math.max(gap,low)
   if(v===4&&R===.8&&(t===0||t===.5||t===1)){
    k.root.updateMatrixWorld(true)
    fit(k)
   }
   frames++
   return [hub.position.x,a]
  }
  const initial=sample(0)
  for(let j=1;j<=64;j++)sample(j/64)
  assert.deepEqual(sample(0),initial)
 }finally{dispose(k.root)}
}

function rotorScene(rf,w,step){
 const k=scene('spinmoment',[rf,w],step)
 try{
  const rotor=k.root.getObjectByName('rotor'),weights=rotor.children.filter(o=>o.name==='weight')
  assert.deepEqual(k.pose,[.227,.641,1.049])
  assert.equal(batchCount(k,'固定角度刻度'),72)
  assert.equal(weights.length,2)
  // Compare dimensions in the rotating frame.
  rotor.rotation.y=0
  k.root.updateMatrixWorld(true)
  const road=part(k,'径向滑轨'),top=bounds(road).max.y
  const bed=rotor.children.filter(n=>n.isMesh&&!n.userData.assembly&&n.geometry.type==='CylinderGeometry')
  const deck=Math.max(...bed.map(n=>bounds(n).max.y))
  const marker=bounds(part(k,'转角指示条'))
  assert(marker.min.y<=deck&&marker.max.y>deck)
  for(const key of ['盘面固定螺钉','离轴距离刻度']){
   const heads=meshes(rotor,o=>o.userData.assembly?.name===key&&o.geometry.type==='CylinderGeometry')
   assert.equal(heads.length,key==='盘面固定螺钉'?12:16)
   for(const n of heads){
    const b=bounds(n)
    assert(b.min.y<=deck&&b.max.y>deck)
   }
  }
  const rails=meshes(rotor,o=>o.userData.assembly?.name==='径向滑轨')
  const rods=rails.filter(o=>o.geometry.parameters?.height>1.8&&o.geometry.type==='CylinderGeometry')
  const stops=rails.filter(o=>width(o,.092))
  assert.equal(stops.length,4)
  assert.equal(rods.length,4)
  for(const weight of weights){
   assert.equal(k.controls.get(weight).index,0)
   const sleeves=weight.children.filter(o=>o.geometry?.type==='LatheGeometry')
   assert.equal(sleeves.length,2)
   for(const b of sleeves){
    const sign=weight.userData.sign
    const shaft=rods.find(o=>Math.sign(o.position.x)===sign&&o.position.z===b.position.z)
    near(b.position.y,shaft.position.y)
    const bore=Math.min(...b.geometry.parameters.points.map(p=>p.x))
    near(bore-shaft.geometry.parameters.radiusTop,.004)
    assert(bounds(b).min.y>top)
    const span=bounds(shaft),half=bounds(b).getSize(new Vector3()).x/2
    const plain=weight.children.find(o=>width(o,.444))
    const edge=bounds(plain).getSize(new Vector3()).x/2
    assert(bounds(plain).min.y<=bounds(b).max.y)
    const index=weight.children.filter(o=>o.geometry?.parameters?.width===.035)
    assert.equal(index.length,2)
    for(const n of index){
     near(n.position.x,0)
     assert(bounds(n).max.z<bounds(road).min.z)
     assert(bounds(n).min.y>bounds(part(k,'离轴距离刻度')).max.y)
    }
    const endStops=stops.filter(o=>Math.sign(o.position.x)===sign).map(bounds)
    const [low,high]=endStops.sort((a,b)=>a.min.x-b.min.x)
    for(const x of [sign*.4*rotor.userData.radius,sign*rotor.userData.radius]){
     assert(x-half>=span.min.x&&x+half<=span.max.x)
     const clearance=Math.min(x-edge-low.max.x,high.min.x-x-edge)
     assert(clearance>.01)
     stopClearance=Math.min(stopClearance,clearance)
    }
   }
  }
  const dt=step===0||step===3?.5:1
  const sample=t=>{
   const e=1e-5
   k.set(t-e)
   const lo=rotor.rotation.y
   k.set(t+e)
   const hi=rotor.rotation.y
   k.set(t)
   const r=1-(1-rf)*[0,t/2,(1+t)/2,1][step]
   near((hi-lo)/(2*e*dt)*(1+2*r*r),3*w,2e-6)
   for(const weight of weights)near(weight.position.x,weight.userData.sign*r*2.003)
   if(w===4&&(rf===1||rf===.4)&&t*4%1===0){
    k.root.updateMatrixWorld(true)
    fit(k)
   }
   frames++
   return [rotor.rotation.y,weights[0].position.x]
  }
  const initial=sample(0)
  for(let j=1;j<=64;j++)sample(j/64)
  const last=sample(1)
  assert.deepEqual(sample(0),initial)
  return [initial,last]
 }finally{dispose(k.root)}
}
for(let w=1;w<=4;w++){
 for(let r=3;r<=8;r++)for(let j=0;j<4;j++)wheelScene(r/10,w,j)
 for(let r=4;r<=10;r++){
  let previous
  for(let j=0;j<4;j++){
   const [first,last]=rotorScene(r/10,w,j)
   if(previous)first.forEach((v,i)=>near(v,previous[i]))
   previous=last
  }
 }
}
console.log({frames,costs,gap,margin,stopClearance,viewExtent})
