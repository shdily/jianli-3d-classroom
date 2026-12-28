import assert from 'node:assert/strict'
import {Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {wheel} from '../src/wheel.js'
import {studyParts} from '../src/lesson-parts.js'

const tau=2*Math.PI,near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const minimum={support:Infinity,cabins:Infinity,ground:Infinity,back:Infinity,shoes:Infinity}
const record=(key,value)=>{assert(value>0,key+' '+value);minimum[key]=Math.min(minimum[key],value)}
let cost,frames=0,builds=0

// Include every instance. The whole wheel rotates in XY, so Z bounds and
// circles enclosing each cabin give clearance guarantees between samples.
function envelope(nodes,frame){
 const result={minZ:Infinity,maxZ:-Infinity,minY:Infinity,maxY:-Infinity,radius:0}
 const base=frame.matrixWorld.clone().invert(),v=new Vector3(),offset=new Matrix4()
 for(const node of nodes){
  const pos=node.geometry.attributes.position
  const local=base.clone().multiply(node.matrixWorld)
  for(let i=0;i<(node.isInstancedMesh?node.count:1);i++){
   offset.identity()
   if(node.isInstancedMesh)node.getMatrixAt(i,offset)
   offset.premultiply(local)
   for(let j=0;j<pos.count;j++){
    v.fromBufferAttribute(pos,j).applyMatrix4(offset)
    result.minZ=Math.min(result.minZ,v.z)
    result.maxZ=Math.max(result.maxZ,v.z)
    result.minY=Math.min(result.minY,v.y)
    result.maxY=Math.max(result.maxY,v.y)
    result.radius=Math.max(result.radius,Math.hypot(v.x,v.y))
   }
  }
 }
 return result
}

function inspect(k,hub,rim,cabins,r){
 const sections=studyParts(k,{id:'sine'})
 const part=(...names)=>names.flatMap(name=>sections.find(s=>s.name===name).nodes)
 assert.equal(sections.length,28)
 assert(sections.every(s=>s.note?.length>8))
 const all=sections.flatMap(s=>s.nodes)
 const unique=new Set(all.map(o=>o.geometry))
 const faces=all.reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3,0)
 cost={meshes:all.length,geometries:unique.size,triangles:faces}
 assert(all.length<326&&unique.size<77&&faces<138308)

 const stand=envelope(part('人字支架','支架横撑与斜撑'),hub)
 const rotating=part('轮架交叉撑','双层轮缘','等分辐条','观测舱半径','座舱转轴','轮缘分度灯')
 const rotor=envelope(rotating,rim)
 record('support',rotor.minZ-stand.maxZ)
 assert(rotor.minZ-stand.maxZ>.035)
 const base=envelope(part('地面基座'),hub)
 const ground=base.maxY
 near(ground,-.225*10)
 const feet=part('地脚与紧固件')
 // The foot plates project forward of the legs but stay below the entire sweep.
 record('shoes',-rotor.radius-envelope(feet,hub).maxY)
 const shoes=feet.find(o=>o.count===4),studs=feet.find(o=>o.count===16)
 near(envelope([shoes],hub).minY,ground+.193)
 near(envelope([studs],hub).minY,ground+.193)
 near(envelope(feet,hub).minY,ground)
 const arms=part('人字支架').filter(o=>o.geometry.parameters.radiusTop>.05)
 assert.equal(arms.length,4)
 for(const arm of arms){
  const bottom=arm.localToWorld(new Vector3(0,-arm.geometry.parameters.height/2,0))
  const shoe=new Matrix4()
  shoes.getMatrixAt(arms.indexOf(arm),shoe)
  near(bottom.x,shoe.elements[12]);near(bottom.z,shoe.elements[14])
  assert(Math.abs(bottom.y-shoe.elements[13])<shoes.geometry.parameters.height/2)
 }
 const size=cabins.map(g=>{
  const pieces=g.children.filter(o=>o.isMesh),extent=envelope(pieces,g)
  const rear=pieces.find(o=>o.geometry.type==='ExtrudeGeometry')
  const posts=pieces.find(o=>o.count===4)
  const yoke=envelope([rear],g),frame=envelope([posts],g)
  near(yoke.minZ,0);near(yoke.maxZ,.012)
  assert(yoke.minY<-.11&&frame.minY<-.10)
  near(extent.minZ,0)
  record('back',extent.minZ-stand.maxZ)
  record('ground',-r+extent.minY*g.scale.y-ground)
  return extent.radius*g.scale.x
 })
 for(let i=0;i<12;i++)record('cabins',2*r*Math.sin(tau/24)-size[i]-size[(i+1)%12])
 assert.equal(new Set(cabins.map(g=>g.children.find(c=>c.count===4).geometry)).size,1)
 const hinges=part('座舱转轴')
 const shaft=hinges.find(o=>o.geometry.type==='CylinderGeometry')
 const shoulder=hinges.find(o=>o.geometry.parameters.segments===20)
 assert(shaft.count===12&&shoulder.count===12)
 near(envelope([shaft],rim).maxZ,0)
 near(envelope([shoulder],rim).maxZ,-.006)
 const rails=part('双层轮缘').filter(o=>o.isInstancedMesh)
 assert.equal(rails.length,4)
 assert.equal(new Set(rails.map(o=>o.geometry)).size,2)
 assert(rails.every(o=>o.count===12))
 const lights=part('轮缘分度灯')[0]
 assert.equal(lights.count,72)
 for(let i=0;i<72;i++){
  const instance=new Matrix4()
  lights.getMatrixAt(i,instance)
  near(instance.elements[12],.84*r*Math.cos(tau*i/72))
  near(instance.elements[13],.84*r*Math.sin(tau*i/72))
 }
 // Probe the actual bores down their axes, including rays just outside
 // the axle radius. Inner rail ends, braces and spoke ends must stay out.
 const ray=new Raycaster(),metal=rotating.filter(o=>o!==shaft)
 for(const cabin of cabins){
  const center=cabin.getWorldPosition(new Vector3())
  for(let j=0;j<=8;j++){
   const offset=j?.0212:0
   ray.set(center.clone().add(new Vector3(offset*Math.cos(j*tau/8),offset*Math.sin(j*tau/8),.1)),new Vector3(0,0,-1))
   assert.equal(ray.intersectObjects(metal,false).length,0)
   if(!j)assert(ray.intersectObject(shaft,false).length>0)
  }
 }
 const bearings=part('轮轴与轴承')
 const axle=bearings.find(o=>o.geometry.parameters.points?.[0].x===0)
 const retainers=bearings.find(o=>o.count===6)
 assert(axle.parent===hub&&retainers.parent===hub)
 near(envelope([axle],hub).minZ,-1.033)
 near(envelope([retainers],hub).maxZ,-.984)
 const boss=part('轮毂与中心灯').find(o=>o.parent===rim)
 const bore=boss.geometry.parameters.points[0].x
 const shaftRadius=axle.geometry.parameters.points.findLast(p=>p.x>0).x
 assert(bore*Math.cos(Math.PI/boss.geometry.parameters.segments)>shaftRadius)
}

for(const radius of [4,5,6,7,8])for(const period of [20,30,40,50,60])for(let step=0;step<4;step++){
 const k=makeKit(),r=radius*.225
 k.glow=()=>{}
 try{
  wheel(k,[radius,period],step)
  const node=name=>k.root.getObjectByName(name)
  const red=node('observed-cabin'),rim=red.parent,hub=rim.parent
  const cabins=rim.children.filter(o=>o.isGroup)
  const dot=node('sine-live'),link=node('sine-link'),stops=[0,period/4,.75*period,period,90]
  assert.equal(cabins.length,12)
  assert.equal(k.controls.size,4)
  for(const u of [0,.01,.125,.333,.5,.77,.999,1,.252,.99,.01,0]){
   k.ticks.forEach(f=>f(u));k.root.updateMatrixWorld(true)
   const time=stops[step]+u*(stops[step+1]-stops[step])
   const theta=tau*time/period
   cabins.forEach((g,i)=>{
    const point=g.getWorldPosition(new Vector3())
    near(point.x,-2.19+r*Math.cos(theta+i*tau/12))
    near(point.y,.16+r*Math.sin(theta+i*tau/12))
    near(point.z,.24)
    const up=g.localToWorld(new Vector3(0,1,0)).sub(point).normalize()
    near(up.x,0);near(up.y,1);near(up.z,0)
   })
   const marker=red.localToWorld(new Vector3(0,0,.388))
   near(marker.y,dot.position.y)
   near(link.localToWorld(new Vector3(0,-.5,0)).distanceTo(marker),0)
   near(link.localToWorld(new Vector3(0,.5,0)).distanceTo(dot.position),0)
   near(k.controls.get(red).project(marker.x,marker.y).seek,step+u)
   near(k.controls.get(dot).project(dot.position.x,dot.position.y).seek,step+u)
   if(period===20&&step===0&&u===.5)inspect(k,hub,rim,cabins,r)
   frames++
  }
  builds++
 }finally{dispose(k.root)}
}
console.log({builds,frames,cost,minimum})
