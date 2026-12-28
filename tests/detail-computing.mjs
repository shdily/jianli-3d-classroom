import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {computingModels} from '../src/computing-models.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b,e=2e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const bounds=o=>new T.Box3().setFromObject(o,true)
const meshes=(group,type)=>group.children.filter(o=>o.geometry?.type===type)
const position=o=>o.getWorldPosition(new T.Vector3())
const maxCost={binary:[0,0],logic:[0,0]}
let scenes=0,frames=0,wireGap=Infinity,ringGap=Infinity
function build(id,v,step){
 const k=makeKit()
 k.glow=(p,c,s,parent)=>k.group(p,parent)
 computingModels[id](k,v,step)
 k.root.updateMatrixWorld(true)
 const parts=studyParts(k,{id})
 assert(parts.every(p=>p.name&&p.note&&p.nodes.length),id)
 const assigned=new Set(parts.flatMap(p=>p.nodes))
 const cost=[0,0]
 k.root.traverse(o=>{
  if(!o.isMesh)return
  assert(assigned.has(o))
  const g=o.geometry
  cost[0]++
  cost[1]+=(g.index?.count||g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 })
 const peak=maxCost[id]
 cost.forEach((v,i)=>peak[i]=Math.max(peak[i],v))
 scenes++
 return k
}
function play(k,check){
 const sample=t=>{
  for(const tick of k.ticks)tick(t)
  check()
  frames++
 }
 const signature=()=>k.root.children.flatMap(o=>[o,...o.children]).flatMap(o=>[...o.position,...o.scale])
 sample(.347)
 const saved=signature()
 for(let n=0;n<=64;n++)sample(n/64)
 sample(.347)
 assert.deepEqual(signature(),saved)
 dispose(k.root)
}
function lens(shell,bit,glass){
 const glyph=shell.children.find(o=>o.name==='glyph-'+bit)
 assert(glyph?.isMesh)
 const {attributes,index}=glyph.geometry
 const r=glass.geometry.parameters.radius
 near(glyph.position.y,glass.position.y)
 // Verify the actual triangles as well as their vertices. A large flat stroke
 // can cut into a sphere even if all of its vertices lie above the surface.
 const vertex=j=>new T.Vector3().fromBufferAttribute(attributes.position,index.getX(j))
 for(let j=0;j<index.count;j+=3){
  const p=vertex(j),q=vertex(j+1),s=vertex(j+2)
  near(p.length(),r+.006)
  assert(p.add(q).add(s).multiplyScalar(1/3).length()>r+.003)
 }
 const ring=meshes(shell,'TorusGeometry').find(o=>o.rotation.x===0)
 const {radius,tube}=ring.geometry.parameters
 return ()=>{
  const gap=Math.hypot(radius*ring.scale.x,ring.position.z)-tube*ring.scale.x-r
  assert(gap>.006)
  ringGap=Math.min(ringGap,gap)
 }
}
function back(group,body){
 const hatch=group.children.find(n=>n.children.some(o=>o.isInstancedMesh&&o.count===4))
 assert(hatch)
 const [panel,bolts]=hatch.children
 near(bounds(panel).max.z,bounds(body).min.z+.001)
 near(bounds(bolts).max.z,bounds(panel).min.z)
}
for(let n=0;n<32;n++)for(let step=0;step<4;step++){
 const k=build('binary',[n],step),checks=[]
 assert.deepEqual(k.pose,[step===1?.16:-.09,.25,1.04])
 assert.equal(k.controls.size,5)
 const top=bounds(k.root.children[0].children[1]).max.y
 let total=0
 for(const [i,w] of [16,8,4,2,1].entries()){
  const lamp=k.root.getObjectByName('bit-'+w),bit=(n&w)?1:0
  assert.deepEqual(k.controls.get(lamp),{index:0,value:n^w})
  const glass=lamp.getObjectByName(bit?'lit':'dark')
  assert(glass)
  const seat=lamp.children.find(o=>o.userData.assembly?.name==='位权灯座')
  const [body,face,weight,track,slider]=seat.children
  assert.equal(weight.name,'glyph-'+w)
  near(position(slider).x,position(track).x)
  const sign=slider.position.y>track.position.y?1:0
  assert.equal(sign,bit)
  total+=w*sign
  assert(bounds(track).min.y<bounds(slider).min.y&&bounds(track).max.y>bounds(slider).max.y)
  assert(bounds(slider).min.z<bounds(track).max.z&&bounds(track).min.z<bounds(face).max.z)
  assert(bounds(weight).max.x<bounds(track).min.x)
  back(seat,body)
  const [foot,socket]=meshes(lamp,'LatheGeometry')
  near(bounds(body).min.y,top)
  near(bounds(foot).min.y,bounds(body).max.y)
  near(bounds(foot).max.y,bounds(socket).min.y)
  near(bounds(socket).max.y,bounds(glass).min.y)
  near(lamp.position.x,1.35*(i-2))
  const threads=meshes(lamp,'TorusGeometry').filter(o=>o.rotation.x!==0)
  assert.equal(threads.length,2)
  assert(bounds(threads[0]).max.y<bounds(threads[1]).min.y)
  for(const t of threads){
   const {radius,tube}=t.geometry.parameters
   near(radius-tube,socket.geometry.parameters.points[0].x)
  }
  checks.push(lens(lamp,bit,glass))
 }
 assert.equal(total,n)
 play(k,()=>checks.forEach(f=>f()))
}

const tint=value=>value?0x40f9bb:0x49658a
const state=(obj,v)=>assert.equal(obj.material.color.getHex(),tint(v))
for(const a of [0,1])for(const b of [0,1])for(const g of [1,2,3])for(let step=0;step<4;step++){
 const out=[a&b,a|b,a^b][g-1],k=build('logic',[a,b,g],step)
 assert.deepEqual(k.pose,[step===2?-.19:.12,.19,1.03])
 const chip=k.root.getObjectByName('gate-'+g),lamp=k.root.getObjectByName('output-'+out)
 assert(lamp&&chip)
 assert.deepEqual(k.controls.get(chip),{index:2,value:g%3+1})
 back(chip,chip.children[0])
 const pins=chip.children.find(o=>o.isInstancedMesh&&o.count===14)
 assert(pins)
 const cover=chip.children.find(n=>n.children.some(o=>o.isInstancedMesh))
 const traces=meshes(cover,'CylinderGeometry').filter(o=>!o.isInstancedMesh)
 assert.equal(traces.length,6)
 const ports=meshes(chip,'LatheGeometry')
 const paths=meshes(k.root,'TubeGeometry')
 const dots=meshes(k.root,'SphereGeometry')
 assert.equal(paths.length,3)
 assert.equal(dots.length,a+b+out)
 const tests=[lens(lamp,out,meshes(lamp,'SphereGeometry')[0])]
 for(const [i,val] of [a,b,out].entries()){
  const path=paths[i].geometry.parameters.path,from=path.getPoint(0),to=path.getPoint(1)
  const jack=ports[i],onLeft=i<2
  state(paths[i],val)
  state(jack,val)
  state(traces[i*2],val)
  state(traces[i*2+1],val)
  const end=onLeft?to:from
  near(end.x,onLeft?bounds(jack).min.x:bounds(jack).max.x)
  near(end.y,jack.position.y)
  near(end.z,0)
  const matrix=new T.Matrix4()
  pins.getMatrixAt([5,1,10][i],matrix)
  const pin=new T.Box3().setFromBufferAttribute(pins.geometry.attributes.position).applyMatrix4(matrix)
  near(jack.position.x,onLeft?pin.min.x:pin.max.x)
  near(pin.getCenter(new T.Vector3()).y,jack.position.y)
  if(onLeft){
   const button=k.root.getObjectByName('input-'+i)
   assert.deepEqual(k.controls.get(button),{index:i,value:1-val})
   back(button,button.children[0])
   const [bezel,plug]=meshes(button,'LatheGeometry')
   state(plug,val)
   near(from.x,bounds(plug).max.x)
   near(from.y,position(plug).y)
   near(from.z,position(plug).z)
   near(plug.position.x+button.position.x,bounds(button.children[0]).max.x)
   const [key]=meshes(button,'CylinderGeometry')
   state(key,val)
   const face=bounds(key).max.z
   near(face-bounds(bezel).max.z,val?.03:.126)
   assert(key.geometry.parameters.radiusBottom<Math.min(...bezel.geometry.parameters.points.map(p=>p.x)))
   assert(bounds(button.getObjectByName('glyph-'+val)).min.z>face)
  }else{
   const [socket]=meshes(lamp,'LatheGeometry')
   state(socket,val)
   near(bounds(socket).min.x,to.x)
   near(bounds(socket).max.x,bounds(meshes(lamp,'SphereGeometry')[0]).min.x)
  }
  const dot=dots.find(o=>o.position.x>=from.x&&o.position.x<=to.x&&Math.abs(o.position.y-from.y)<.5)
  assert.equal(!!dot,!!val)
  if(dot){
   const samples=path.getPoints(paths[i].geometry.parameters.tubularSegments)
   const sections=samples.slice(1).map((p,j)=>new T.Line3(samples[j],p))
   const q=new T.Vector3()
   tests.push(()=>{
    const p=dot.position
    const gap=Math.min(p.x-from.x,to.x-p.x)-dot.geometry.parameters.radius
    wireGap=Math.min(gap,wireGap)
    assert(gap>.006)
    assert(sections.some(line=>line.closestPointToPoint(p,true,q).distanceTo(p)<.007))
   })
  }
 }
 play(k,()=>tests.forEach(f=>f()))
}
assert.equal(scenes,176)
assert(maxCost.binary[0]<120&&maxCost.binary[1]<51000)
assert(maxCost.logic[0]<80&&maxCost.logic[1]<21000)
console.log({scenes,frames,wireGap,ringGap,maxCost})
