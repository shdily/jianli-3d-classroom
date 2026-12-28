// node tests/precision-hydro.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../src/energy-campus.js'
import {dispose,makeKit} from '../src/primitives.js'

const hydro=experiments.find(x=>x.id==='energy-hydro')
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const radial=v=>Math.hypot(v.x,v.z)
const min=(items,fn)=>Math.min(...items.map(fn))
const max=(items,fn)=>Math.max(...items.map(fn))
const at=(a,b)=>Math.abs(a-b)<1e-6

// Static vertices are measured in the reference assembly's coordinates.
// In particular, the generator rotor inherits the runner's vertical offset.
function rows(parent,reference=parent){
 const inv=reference.matrixWorld.clone().invert(),m=new T.Matrix4()
 const out=[]
 parent.traverse(o=>{
  if(!o.isInstancedMesh||o.instanceMatrix.usage===T.DynamicDrawUsage)return
  const position=o.geometry.attributes.position
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);m.premultiply(o.matrixWorld).premultiply(inv)
   const p=new T.Vector3().setFromMatrixPosition(m),s=new T.Vector3().setFromMatrixScale(m)
   const pts=Array.from({length:position.count},(_,j)=>new T.Vector3().fromBufferAttribute(position,j).applyMatrix4(m))
   out.push({type:o.geometry.type,p,s,pts,low:min(pts,v=>v.y),high:max(pts,v=>v.y),outer:max(pts,radial)})
  }
 })
 return out
}

function inspectGenerator(find){
 const runner=find('runner'),station=runner.parent,alternator=find('alternator')
 const moving=rows(find('generator rotor'),station),fixed=rows(alternator,station)
 const rotorR=max(moving,o=>o.outer)
 const windings=fixed.filter(o=>o.low>1.88&&o.high<2.86)
 // A supporting plane normal to each coil's own radius bounds its
 // closest face, even where the nearest point is between vertices.
 const inside=o=>min(o.pts,v=>(v.x*o.p.x+v.z*o.p.z)/radial(o.p))
 const gap=min(windings.filter(o=>radial(o.p)>.5),inside)-rotorR
 assert(gap>.014,'绕组侵入旋转包络')
 const bars=fixed.filter(o=>o.type==='CylinderGeometry'&&at(o.s.x,.052))
 assert.equal(bars.length,6)
 const disk=moving.filter(o=>o.outer>.3)
 const ledge=fixed.find(o=>o.type==='TorusGeometry'&&at(o.s.x,.378))
 assert(ledge.low>max(disk,o=>o.high))
 // The inclined spider has a small radius at the shaft and a larger
 // one at the rim. Compare along the actual slope, not a flat slab.
 const slope=(2.945-2.882)/(.91-.201)
 const sweep=max(disk,o=>max(o.pts,v=>v.y+slope*radial(v)))
 const clearance=min(bars,o=>min(o.pts,v=>v.y+slope*(o.p.x*v.x+o.p.z*v.z)/radial(o.p)))-sweep
 assert(clearance>.013)
 const lower=rows(runner,station).filter(o=>at(o.s.x,.107))
 const upper=moving.find(o=>at(o.s.x,.107))
 near(max(lower.filter(o=>o.high<=upper.low+1e-6),o=>o.high),upper.low)
 for(const [h,r] of [[1.812,.107],[2.969,.137]]){
  const shell=alternator.children.find(o=>o.isGroup&&at(o.position.y,h))
  const bore=min(rows(shell),o=>o.outer)*Math.cos(Math.PI/48)
  assert(bore-r>.013)
 }
 const blades=rows(runner,station).filter(o=>o.type==='BufferGeometry')
 const guides=rows(station).filter(o=>o.type==='BoxGeometry'&&at(o.s.y,.328))
 assert.equal(blades.length,13);assert.equal(guides.length,20)
 const runnerGap=min(guides,inside)-max(blades,o=>o.outer)
 assert(runnerGap>.04)
 const feet=fixed.filter(o=>at(o.s.y,.03)&&at(o.s.z,.246))
 assert.equal(feet.length,18)
 for(const foot of feet)near(foot.low,1.81)
 return [gap,clearance,runnerGap]
}

function inspectWater(k,find){
 const feed=k.root.children.find(o=>o.userData.assembly?.name==='压力引水管')
 const path=feed.children.find(o=>o.geometry?.type==='TubeGeometry').geometry.parameters.path
 const supports=rows(feed),flanges=feed.children.filter(o=>o.isGroup)
 assert.equal(flanges.length,4)
 for(const flange of flanges){
  const {x,y,z}=flange.position
  const land=path.curves.find(c=>c.isLineCurve3&&c.v1.x<x-.04&&c.v2.x>x+.04)
  near(land.v1.y,y);near(land.v2.y,y);near(land.v1.z,z);near(land.v2.z,z)
  const wall=min(rows(flange),o=>o.outer)
  assert(wall*Math.cos(Math.PI/48)>.214)
 }
 const saddles=supports.filter(o=>o.type==='ExtrudeGeometry')
 assert.equal(saddles.length,3)
 for(const seat of saddles){
  const same=supports.filter(o=>at(o.p.x,seat.p.x)&&o.type==='BoxGeometry').sort((a,b)=>a.low-b.low)
  near(same[0].low,.109);near(same[0].high,same[1].low);near(same[1].high,seat.low)
  for(const p of seat.pts)if(p.y>seat.low+1e-5)near(Math.hypot(p.y-seat.p.y,p.z-seat.p.z),.267)
 }
 const outlet=find('runner').parent.children.find(o=>o.userData.assembly?.name==='尾水管与下游')
 const pipe=outlet.children.find(o=>o.geometry?.type==='TubeGeometry').geometry
 const {path:curve,tubularSegments:n,radialSegments:m}=pipe.parameters
 const p=pipe.attributes.position,a=new T.Vector3(),b=new T.Vector3()
 let advance=Infinity
 for(let i=0;i<n;i++){
  const tangent=curve.getTangentAt((i+.5)/n)
  for(let j=0;j<m;j++){
   a.fromBufferAttribute(p,i*(m+1)+j);b.fromBufferAttribute(p,(i+1)*(m+1)+j)
   advance=Math.min(advance,b.sub(a).dot(tangent))
  }
 }
 assert(advance>0,'尾水弯管内壁折返')
 const cone=rows(outlet).find(o=>o.type==='CylinderGeometry'&&at(o.p.z,1.626))
 near(min(cone.pts,v=>v.z),curve.getPoint(1).z)
 const crane=rows(find('service crane'),k.root)
 const plates=crane.filter(o=>at(o.s.y,.0405))
 assert.equal(plates.length,2)
 for(const plate of plates){
  near(plate.low,.109)
  near(plate.high,crane.find(o=>at(o.p.x,plate.p.x)&&at(o.s.y,.271)).low)
 }
 return advance
}

let frames=0
for(const values of [[20,1,80,3500],[10,0,60,500],[40,2,90,6000],[25,.1,75,1500]]){
 const k=makeKit(),scene=hydro.build(k,values),find=n=>k.root.getObjectByName(n)
 try{
  scene.update(0);k.root.updateMatrixWorld(true)
  const gauge=find('head scale')
  const indicator=gauge.children.find(o=>k.controls.has(o))
  near(indicator.position.y,.31+values[0]*.096)
  if(!frames){
   const gaps=inspectGenerator(find),advance=inspectWater(k,find)
   let calls=0,triangles=0
   k.root.traverseVisible(o=>{
    if(!o.isMesh)return
    calls++
    triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
   })
   console.log('定转子、支臂、导叶净距',gaps.map(x=>x.toFixed(5)),'弯管最小前进量',advance.toFixed(5),{calls,triangles})
  }
  const wheel=find('runner'),rotor=find('generator rotor')
  const spin=values[1]>0
  const markers=wheel.parent.children.find(o=>o.geometry?.type==='TorusGeometry'&&o.instanceMatrix?.count===11)
  assert.equal(!!markers,spin)
  for(const view of [0,1,2,3,4,0]){
   scene.setView(view)
   const saved=new Map()
   for(const t of [0,.351,1.772,3.632,8.4,.351,0]){
    scene.update(t);k.root.updateMatrixWorld(true)
    near(wheel.rotation.y,spin?1.73*t:0)
    assert(wheel.matrixWorld.equals(rotor.matrixWorld))
    assert.equal(rotor.visible,view!==2)
    assert.equal(find('runner casing').visible,view!==2)
    assert.equal(find('upper casing').visible,view!==3)
    if(spin)assert(view===2?markers.count>=6&&markers.count<=7:markers.count===11)
    const state=[]
    k.root.traverseVisible(o=>{
     state.push(...o.matrixWorld.elements)
     if(o.isInstancedMesh&&o.instanceMatrix.usage===T.DynamicDrawUsage)
      state.push(o.count,...o.instanceMatrix.array.subarray(0,o.count*16))
    })
    assert(state.every(Number.isFinite))
    if(saved.has(t))assert.deepEqual(state,saved.get(t))
    else saved.set(t,state)
    frames++
   }
  }
 }finally{dispose(k.root)}
}
console.log('energy-hydro',frames,'帧工况、拆分与复位通过')
