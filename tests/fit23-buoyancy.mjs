import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from '../src/courses.js'
import {makeKit,dispose} from '../src/primitives.js'
import {scienceModels} from '../src/science-models.js'

const V=T.Vector3,box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
function points(o,m=o.matrixWorld){
 const a=o.geometry.attributes.position
 return Array.from({length:a.count},(_,i)=>new V().fromBufferAttribute(a,i).applyMatrix4(m))
}
const [density]=catalog.find(c=>c.id==='buoyancy').params
const min={water:Infinity,shafts:Infinity,headToShaft:Infinity,ripple:Infinity}
let scenes=0,marks=0,frames=0
for(let rho=density.min;rho<=density.max;rho+=density.step)for(let step=0;step<4;step++){
 const k=makeKit()
 try{
  scienceModels.buoyancy(k,[rho],step)
  k.root.updateMatrixWorld(true)
  const parts=name=>k.root.children.filter(o=>o.userData.assembly?.name===name)
  const below=box(parts('方块浸入部分')[0]),above=box(parts('方块露出部分')[0])
  const water=parts('排水后的水体')[0].children[0],surface=box(water).max.y
  const front=Math.min(...points(water).map(p=>p.z).filter(z=>z>0))
  const height=above.max.y-below.min.y
  near(below.max.y,surface);near(above.min.y,surface)
  const ticks=parts('方块高度刻度').flatMap(o=>Array.from({length:o.isInstancedMesh?o.count:1},(_,i)=>{
   const m=new T.Matrix4()
   if(o.isInstancedMesh)o.getMatrixAt(i,m)
   return new T.Box3().setFromPoints(points(o,m.premultiply(o.matrixWorld)))
  })).sort((a,b)=>a.min.y-b.min.y)
  assert.equal(ticks.length,19)
  const [yaw,pitch]=k.pose,camera=new T.PerspectiveCamera(90,1,.1,65)
  camera.position.setFromSphericalCoords(14.7,Math.PI/2-pitch,yaw)
  camera.lookAt(0,0,0);camera.updateMatrixWorld()
  const ray=new T.Raycaster(),rails=[...parts('水槽边框'),...parts('水面基准线')]
  const screen=p=>p.project(camera).multiplyScalar(14.7)
  const reading=new T.Box2().setFromPoints(k.labels.find(l=>l.text==='水面').reading.map(screen))
  for(const [i,tick] of ticks.entries()){
   const center=tick.getCenter(new V())
   near(center.y,below.min.y+height*(i+1)/20)
   near(tick.min.z,below.max.z);near(tick.min.z,above.max.z)
   if(tick.min.y<surface)min.water=Math.min(min.water,front-tick.max.z)
   assert(reading.containsPoint(screen(tick.min.clone())))
   assert(reading.containsPoint(screen(tick.max.clone())))
   // A solid rail between the initial camera and a graduation hides it.
   ray.set(camera.position,center.clone().sub(camera.position).normalize())
   ray.far=camera.position.distanceTo(center)
   for(const hit of ray.intersectObjects(rails,true))assert(hit.object.material.opacity<.3)
   marks++
  }
  const longest=ticks.reduce((a,b)=>a.getSize(new V()).x>b.getSize(new V()).x?a:b)
  near(longest.getCenter(new V()).y,surface)
  near((ticks.indexOf(longest)+1)/20,rho/1000)
  scenes++
  if(step!==1&&step!==2)continue
  const [gs,gh]=parts('方块的重力')[0].children,[fs,fh]=parts('水的浮力')[0].children
  near(box(gs).max.y,(above.max.y+below.min.y)/2)
  near(box(fs).min.y,(below.min.y+surface)/2)
  near(box(gs).max.y-box(gh).min.y,box(fh).max.y-box(fs).min.y)
  // Project actual vertices onto a plane through the scene origin.
  const project=o=>points(o).map(p=>screen(p).x)
  const gap=(a,b)=>Math.min(...project(a))-Math.max(...project(b))
  min.shafts=Math.min(min.shafts,gap(gs,fs))
  min.headToShaft=Math.min(min.headToShaft,gap(gh,fs),gap(gs,fh))
  const ripple=k.root.children.find(o=>o.userData.helper)
  for(const t of [0,.125,.25,.375,.499999,.5,.875,1]){
   k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)
   const strip=points(ripple).filter(p=>p.z>0&&Math.abs(p.x)<.2).map(p=>p.z)
   assert(strip.length)
   min.ripple=Math.min(min.ripple,Math.min(...strip)-box(gs).max.z,box(fh).min.z-Math.max(...strip))
   assert(box(gh).max.y<box(ripple).min.y)
   frames++
  }
 }finally{dispose(k.root)}
}
assert(min.water>.00029&&min.shafts>.06&&min.headToShaft>.015&&min.ripple>.01)
console.log({id:'buoyancy',scenes,marks,frames,min})
