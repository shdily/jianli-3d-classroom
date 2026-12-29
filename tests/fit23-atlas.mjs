import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const parts=(g,name)=>g.children.filter(o=>o.userData.assembly?.name===name)
function check(id,values,step,inspect){
 const k=makeKit()
 k.glow=(p,c,r,g)=>k.group(p,g)
 atlasModels[id](k,values,step)
 const pose=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)}
 pose(0)
 try{inspect(k.root,n=>k.root.getObjectByName(n),pose)}
 finally{dispose(k.root)}
}
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
}

let digitClearance=Infinity,handClearance=Infinity,clockFrames=0
for(let h=0;h<24;h++){
 const z=h%23-10
 check('timezone',[h,z],h%4,(root,get,pose)=>{
  for(const i of [0,1]){
   const hand=get('hand-'+i),g=hand.parent,bead=get('zone-bead-'+i)
   const [base,hub]=parts(g,'指针转轴')
   const [dial]=parts(g,i?'当地时间表盘':'UTC 基准表盘')
   const [outer,inner]=parts(g,'读时内圈')
   const [arc]=parts(g,'时差弧线')
   const [shell]=parts(g,'钟壳与外框')
   const bezel=shell.children.find(o=>o.geometry.type==='LatheGeometry')
   const face=box(dial).max.z,edge=vertices(bezel).filter(v=>Math.abs(v.z-face)<1e-6)
   assert(edge.length>=64)
   const disk=vertices(dial)
   for(const v of edge)assert(disk.some(u=>u.distanceTo(v)<1e-6),'表圈和盘面共用接缝')
   const radii=o=>vertices(o).map(v=>Math.hypot(v.x-g.position.x,v.y))
   const lo=Math.max(...radii(inner)),hi=Math.min(...radii(outer))
   const digits=parts(g,'四个整点数字')
   assert.equal(digits.length,4)
   for(const mark of digits){
    near(box(mark).min.z,face)
    for(const r of radii(mark))digitClearance=Math.min(digitClearance,r-lo,hi-r)
   }
   const bottom=box(hand).min.z
   near(bottom,box(base).max.z)
   near(box(hand).max.z,box(hub).min.z)
   near(box(hand).max.z,box(get('hour-'+i)).min.z)
   assert.equal(!!arc,!!(i&&z))
   if(arc)near(box(arc).min.z,box(outer).max.z)
   const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1))
   for(let j=0;j<48;j++){
    pose((j+.5)/48)
    bead.getWorldPosition(ray.ray.origin)
    const [support]=ray.intersectObject(arc||outer)
    assert(support,'示踪球下方轨道连续')
    near(support.distance,bead.geometry.parameters.radius)
    handClearance=Math.min(handClearance,bottom-box(bead).max.z)
    clockFrames++
   }
  }
 })
}
assert(digitClearance>.005&&handClearance>.01)

// Measure from the moving sphere to actual triangles, including the
// anisotropic dome and the changing radius of the illuminated rim.
const tri=new T.Triangle(),closest=new T.Vector3(),bounds=new T.Sphere()
function separation(ball,solid){
 const {geometry:g,matrixWorld:m}=solid
 const c=ball.position,r=ball.geometry.parameters.radius
 if(!g.boundingSphere)g.computeBoundingSphere()
 bounds.copy(g.boundingSphere).applyMatrix4(m)
 if(bounds.distanceToPoint(c)>r+.04)return Infinity
 const p=g.attributes.position,ids=g.index?.array
 const vertex=(v,i)=>v.fromBufferAttribute(p,ids?ids[i]:i).applyMatrix4(m)
 let d2=Infinity
 for(let i=0;i<(ids?.length??p.count);i+=3){
  vertex(tri.a,i);vertex(tri.b,i+1);vertex(tri.c,i+2)
  d2=Math.min(d2,tri.closestPointToPoint(c,closest).distanceToSquared(c))
 }
 return Math.sqrt(d2)-r
}
let gridClearance=Infinity,pinClearance=Infinity,globeFrames=0
for(const [lat,lon] of [[0,0],[30,45],[60,-75],[-60,75]])for(const step of [0,1]){
 check('graticule',[lat,lon],step,(root,get,pose)=>{
  const pin=get('buoy'),ball=get('grid-tracer'),caps=parts(root,'南北极标记')
  const obstacles=[...pin.children,...caps.flatMap(o=>o.children)]
  const surface=root.children.filter(o=>/^(parallel|meridian)-/.test(o.name))
  assert.equal(caps.length,2)
  assert.equal(surface.length,35)
  const radius=Math.max(...surface.map(o=>Math.max(...vertices(o).map(v=>v.length()))))
  const [,flange,,halo]=pin.children
  const axis=pin.position.clone().normalize()
  const top=Math.max(...vertices(flange).map(v=>v.dot(axis)))
  for(let i=0;i<=360;i++){
   pose(i/360)
   const p=ball.position,r=ball.geometry.parameters.radius
   const a=Math.asin(p.y/p.length())*180/Math.PI,b=Math.atan2(p.x,p.z)*180/Math.PI
   near(a,step?i/2-90:lat)
   if(!step||i>0&&i<360)near(b,step?lon:i/2-90)
   gridClearance=Math.min(gridClearance,p.length()-r-radius)
   for(const o of obstacles)pinClearance=Math.min(pinClearance,separation(ball,o))
   if(i%15===0)near(Math.min(...vertices(halo).map(v=>v.dot(axis))),top)
   globeFrames++
  }
 })
}
assert(gridClearance>.002&&pinClearance>.002&&pinClearance<.005)
console.log({clockFrames,digitClearance,handClearance,globeFrames,gridClearance,pinClearance})
