// node tests/detail-changes.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {changesModels} from '../src/changes-models.js'

const box=o=>new T.Box3().setFromObject(o,true)
const center=o=>box(o).getCenter(new T.Vector3())
const near=(a,b)=>assert.ok(Math.abs(a-b)<3e-6,`${a} ≠ ${b}`)
const type=(o,t)=>o.geometry?.constructor.name===t+'Geometry'
const clear={rim:Infinity,coil:Infinity,stem:Infinity,ceiling:Infinity}
const costs={}
function checkCost(k,id){
 let meshes=0,faces=0
 const geometry=new Set()
 k.root.traverse(o=>{
  if(!o.isMesh)return
  meshes++;geometry.add(o.geometry)
  faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
 })
 const peak=costs[id]??={scenes:0,meshes:0,faces:0,geometry:0}
 peak.scenes++
 peak.meshes=Math.max(peak.meshes,meshes)
 peak.faces=Math.max(peak.faces,faces)
 peak.geometry=Math.max(peak.geometry,geometry.size)
 assert.ok(meshes<130&&faces<26000&&geometry.size<50)
}
function heat(k,m,q){
 const find=name=>k.root.getObjectByName(name)
 const gauge=find('刻度筒'),level=find('液面'),liquid=find('液柱')
 const wall=gauge.children.find(o=>o.geometry?.parameters?.openEnded)
 const rim=gauge.children.filter(o=>type(o,'Torus')&&!o.isInstancedMesh).sort((a,b)=>b.position.y-a.position.y)[0]
 const water=box(liquid),bore=box(wall),coil=find('热量示意线')
 near(water.min.y,bore.min.y)
 near(water.max.y,center(level).y)
 near((water.max.y-water.min.y)/(bore.max.y-bore.min.y),m/5)
 const gap=bore.max.x-water.max.x
 assert.ok(gap>0&&gap<.004)
 clear.rim=Math.min(clear.rim,box(rim).min.y-box(level).max.y)
 assert.equal(k.controls.get(level).value,m===5?1:m+1)
 const marks=gauge.children.filter(o=>o.isInstancedMesh&&type(o,'Torus')).flatMap(o=>
  Array.from({length:o.count},(_,i)=>{const t=new T.Matrix4();o.getMatrixAt(i,t);return t.elements[13]}))
 assert.equal(marks.length,10)
 marks.sort((a,b)=>a-b).forEach((h,i)=>near(h,(i+1)*(bore.max.y-bore.min.y)/10))
 for(const f of [0,1]){
  const p=coil.geometry.parameters.path.getPoint(f)
  const feet=coil.children.filter(o=>o.position.y<p.y&&Math.hypot(o.position.x-p.x,o.position.z-p.z)<.001)
  assert.ok(feet.some(o=>box(o).min.y<water.min.y&&box(o).max.y>water.min.y+p.y))
 }
 const panel=find('温标'),pointer=find('刻度指针'),column=find('末温柱')
 const ticks=panel.children.filter(o=>o.isMesh&&k.controls.has(o))
 const lines=ticks.map(o=>center(o).y).sort((a,b)=>a-b)
 assert.equal(lines.length,6)
 for(const tick of ticks)assert.ok(Math.abs(box(tick).max.z-box(column).max.z)<.025)
 const degree=(lines[5]-lines[0])/50,top=box(column).max.y
 near((top-lines[0])/degree,q/(4.2*m))
 near(top,center(pointer).y)
 assert.equal(k.controls.get(pointer).project(0,top)[1],q)
 const back=Math.max(...panel.children.filter(o=>type(o,'RoundedBox')&&box(o).max.y>1&&box(o).min.x<box(column).min.x).map(o=>box(o).max.z))
 assert.ok(Number.isFinite(back))
 clear.stem=Math.min(clear.stem,box(column).min.z-back)
 const dots=k.root.getObjectsByProperty('name','热量标记'),heater=box(coil)
 assert.equal(dots.length,q/21)
 return ()=>{
  for(const dot of dots){
   const p=dot.getWorldPosition(new T.Vector3()),r=dot.scale.x
   clear.coil=Math.min(clear.coil,p.y-r-heater.max.y)
   assert.ok(p.y+r<water.max.y&&Math.hypot(dot.position.x,dot.position.z)+r<liquid.geometry.parameters.radiusTop)
  }
 }
}
function melt(k,m,q){
 const all=name=>k.root.getObjectsByProperty('name',name)
 const cubes=all('冰块'),drops=all('水滴'),dial=all('刻度指针')[0]
 assert.equal(cubes.length+drops.length,2*m)
 assert.equal(drops.length,q/167)
 assert.equal(k.controls.get(dial).value,m===6?3:m+1)
 const rack=o=>o.children.filter(c=>type(c,'RoundedBox')&&box(c).max.y-box(c).min.y<.04&&box(c).max.z-box(c).min.z>.6).map(box)
 const shelves=new Map([all('冰的质量标记')[0],all('水的质量标记')[0]].map(o=>[o,rack(o)]))
 for(const list of shelves.values())assert.equal(list.length,5)
 const slots=[...cubes,...drops].map(o=>{
  const list=shelves.get(o.parent),i=Math.floor(o.position.y/.693),solid=o.name==='冰块'
  const token=o.children.find(p=>type(p,solid?'RoundedBox':'Lathe'))
  const support=o.children.find(p=>type(p,solid?'Box':'Cylinder'))
  assert.equal(k.controls.get(o).value,Math.max(0,Math.min(1002,q+(solid?167:-167))))
  return {token,support,floor:list[i].max.y,ceiling:list[i+1].min.y}
 })
 return ()=>{
  for(const {token,support,floor,ceiling} of slots){
   const foot=box(support),body=box(token)
   near(foot.min.y,floor);near(foot.max.y,body.min.y)
   clear.ceiling=Math.min(clear.ceiling,ceiling-body.max.y)
  }
  assert.ok(box(dial).min.z>.37&&box(dial).max.x<0)
 }
}
for(const id of ['heatcap','melting']){
 const hot=id==='heatcap'
 for(let m=hot?1:3;m<=(hot?5:6);m++)for(let q=hot?21:0;q<=(hot?210:1002);q+=hot?21:167)for(let step=0;step<4;step++){
  const k=makeKit()
  changesModels[id](k,[m,q],step)
  k.root.updateMatrixWorld(true);checkCost(k,id)
  const inspect=(hot?heat:melt)(k,m,q),frames=step===0?64:8
  for(let i=0;i<=frames;i++){
   k.ticks.forEach(run=>run(i/frames));k.root.updateMatrixWorld(true);inspect()
  }
  dispose(k.root)
 }
}
assert.ok(clear.rim>.04&&clear.coil>.015&&clear.stem>.1&&clear.ceiling>.02)
console.log({costs,clear})
