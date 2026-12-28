// node tests/fit-science.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {scienceModels} from '../src/science-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {catalog} from '../src/courses.js'

const bounds=o=>new T.Box3().setFromObject(o,true)
const near=(v,w)=>assert.ok(Math.abs(v-w)<2e-6,`${v} vs ${w}`)
const ends=o=>[-1,1].map(s=>new T.Vector3(0,s*o.geometry.parameters.height/2,0).applyMatrix4(o.matrixWorld))
const instances=o=>Array.from({length:o.count},(_,i)=>{
 const t=new T.Matrix4()
 o.getMatrixAt(i,t)
 return t.premultiply(o.matrixWorld)
})
const stats={}
let clearance=Infinity,frames=0
function scene(id,values,step){
 const k=makeKit()
 k.glow=(p,c,s,parent)=>k.group(p,parent)
 scienceModels[id](k,values,step)
 k.root.updateMatrixWorld(true)
 const groups=re=>k.root.children.filter(o=>re.test(o.userData.assembly?.name||''))
 const [source]=groups(/^直流电源$/),[wires]=groups(/^导线与绝缘层$/),[nodes]=groups(/^接线柱$/)
 const resistors=groups(/^(定值)?电阻/),parallel=id==='parallel'
 assert.equal(resistors.length,id==='ohm'?1:2)
 const sockets=nodes.children.find(o=>o.geometry?.type==='LatheGeometry')
 const ferrules=[nodes,source,...resistors].flatMap(g=>g.children.filter(o=>o.geometry===sockets.geometry).flatMap(instances))
 const pins=nodes.children.filter(o=>o.geometry?.parameters.radiusTop===.169)
 assert.equal(pins.length,parallel?6:4)
 const wiresByPin=pins.map(()=>0)
 const metal=wires.children.filter(o=>o.material.isMeshStandardMaterial)
 const insulation=wires.children.filter(o=>o.material.isShaderMaterial)
 assert.equal(metal.length,parallel?10:id==='series'?7:6)
 assert.equal(ferrules.length,2*metal.length)
 assert.equal(insulation.length,metal.length)
 // Every end is seated in one crimp. A branch junction has three runs,
 // while each right-angle corner has two. No wire bypasses a resistor.
 for(const [i,wire] of metal.entries()){
  const tips=ends(wire),jacket=ends(insulation[i])
  for(const [s,p] of tips.entries()){
   const index=pins.findIndex(o=>bounds(o).containsPoint(p))
   if(index>=0)wiresByPin[index]++
   const dir=tips[1-s].clone().sub(p).normalize()
   const matches=ferrules.filter(t=>{
    const axis=new T.Vector3(0,1,0).transformDirection(t)
    const shoulder=new T.Vector3(0,.082,0).applyMatrix4(t)
    return axis.dot(dir)>.99999&&shoulder.distanceTo(jacket[s])<.002
   })
   assert.equal(matches.length,1)
   assert.ok(jacket[s].distanceTo(p)>.05)
  }
 }
 assert.deepEqual(wiresByPin.sort(),parallel?[2,2,2,2,3,3]:[2,2,2,2])
 for(const part of resistors){
  const pins=part.children.filter(o=>o.geometry?.parameters.radiusTop===.14)
  const body=part.children.find(o=>o.geometry?.parameters.radiusTop===.238)
  assert.equal(pins.length,2)
  for(const p of pins)assert.ok(metal.some(w=>ends(w).some(q=>q.distanceTo(ends(p)[1])<1e-6)))
  assert.ok(metal.every(o=>!bounds(o).intersectsBox(bounds(body))))
  const fins=part.children.find(o=>o.count===11)
  const centers=instances(fins).map(t=>t.elements[12])
  for(let i=1;i<centers.length;i++)assert.ok(centers[i]-centers[i-1]>.031)
 }
 const face=Math.max(...source.children.filter(o=>o.geometry?.constructor.name==='RoundedBoxGeometry').map(o=>bounds(o).max.z))
 const digits=source.children.find(o=>o.isInstancedMesh&&o.material.isMeshBasicMaterial)
 assert.ok(bounds(digits).min.z<face&&bounds(digits).max.z>face)
 const arrows=groups(/^电流方向$/)
 assert.equal(arrows.length,2)
 for(const arrow of arrows){
  const [a,b]=ends(arrow.children[0])
  assert.ok(a.x*(b.y-a.y)<0)
  clearance=Math.min(clearance,bounds(arrow).min.z-Math.max(...insulation.map(o=>bounds(o).max.z)))
 }
 const [a,b]=values,U=id==='ohm'?a:6
 assert.ok(k.labels.some(l=>l.text===U+' V'))
 if(step){
  const volts=id==='series'&&step===3
  const expected=volts?6*a/(a+b):id==='ohm'?a/b:parallel?[0,6/a,6/b,6/a+6/b][step]:6/(a+b)
  const output=k.labels.at(-1).text.match(/([\d.]+) ([VA])$/)
  assert.equal(output[2],volts?'V':'A')
  assert.ok(Math.abs(+output[1]-expected)<.005001)
 }
 const dots=k.root.children.filter(o=>o.userData.helper)
 assert.equal(dots.length,parallel?19:14)
 const high=parallel?1.31:1
 for(let i=0;i<=128;i++){
  k.ticks.forEach(fn=>fn(i/128))
  for(const dot of dots){
   const {x,y,z}=dot.position
   near(z,0)
   assert.ok(Math.abs(x)<=2.420001&&y>=-1.240001&&y<=high+.000001)
   assert.ok(Math.abs(Math.abs(x)-2.42)<1e-6||Math.abs(y-high)<1e-6||
    (parallel&&Math.abs(y-.06)<1e-6)||(Math.abs(y+1.24)<1e-6&&Math.abs(x)>=1.007499))
  }
  if(i===0||i===128)near(dots[0].position.x,-1.0075)
  if(i===1)assert.ok(dots[0].position.x<-1.0075)
  frames++
 }
 const cost=stats[id]??={scenes:0,meshes:0,triangles:0}
 let triangles=0,meshes=0
 k.root.traverse(o=>{
  if(!o.isMesh)return
  triangles+=(o.count||1)*(o.geometry.index?.count||o.geometry.attributes.position.count)/3
  meshes++
 })
 assert.ok(triangles<(parallel?61672:id==='ohm'?43976:45560))
 cost.scenes++;cost.triangles=Math.max(cost.triangles,triangles);cost.meshes=Math.max(cost.meshes,meshes)
 dispose(k.root)
}
for(const id of ['ohm','series','parallel'])for(const key of ['min','value','max']){
 const v=catalog.find(o=>o.id===id).params.map(o=>o[key])
 for(let step=0;step<4;step++)scene(id,v,step)
}
assert.ok(clearance>.016)
console.log({stats,frames,clearance})
