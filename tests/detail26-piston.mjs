import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/phenomena.js'
import {assemblies} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'

const experiment=experiments.find(e=>e.id==='gas-piston')
const original=globalThis.document
globalThis.document={createElement(){
 const words=new Map(),dots=[]
 const ctx=new Proxy({
  fillText:(s,x,y)=>words.set(String(s),{x,y}),
  arc:(x,y)=>dots.push({x,y})
 },{get:(o,key)=>o[key]??(()=>{})})
 return {words,dots,getContext:()=>ctx}
}}
const box=o=>new Box3().setFromObject(o,true)
const vec=(...v)=>new Vector3(...v)
const vertex=(o,i)=>vec().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const ray=new Raycaster()
function seat(piece,point,normal){
 ray.set(point.clone().addScaledVector(normal,.02),normal.clone().negate())
 const hit=ray.intersectObject(piece,true)[0]
 assert(hit,'missing face on '+piece.name)
 near(piece.name,point.distanceTo(hit.point))
}
const errors={}
function near(id,error){
 errors[id]=Math.max(errors[id]??0,Math.abs(error))
 assert(Math.abs(error)<3e-7,id+' '+error)
}
let scenes=0,frames=0,draws=0
function verify(k,v,t){
 experiment.build(k,[v,t])
 const root=k.root,get=n=>root.getObjectByName(n)
 const tick=s=>{k.ticks.forEach(fn=>fn(s));root.updateMatrixWorld(true);frames++}
 tick(0)
 const parts=assemblies(root),byName=Object.fromEntries(parts.map(p=>[p.name,p.body.children]))
 assert.equal(parts.length,13)
 for(const p of parts){
  assert(p.name!=='其余结构'&&p.note.length>20&&p.diameter>0)
  for(const m of p.body.children)assert(m.matrix.elements.every(Number.isFinite))
 }
 let calls=0
 root.traverseVisible(o=>{if(o.isMesh)calls++})
 draws=Math.max(draws,calls)
 for(const [name,id] of Object.entries({
  'gas-index':'容积标尺与指示条','gas-stem':'活塞与活塞杆','gas-grip':'调节手轮',
  'gas-pipe':'导压管与接头','gas-rear-cover':'压力表外壳','gas-hand':'压力表盘与指针',
  'gas-chart':'等温曲线','gas-panel':'温控与数显','gas-guide':'端盖与导向套'
 }))assert.equal(inherited(get(name),'assembly').name,id)
 const ink=name=>byName[name].filter(o=>o.material.map).map(o=>o.material.map.image)
 const [chart]=ink('等温曲线'),[face]=ink('压力表盘与指针')
 const p=.01*8.314462618*t/(v*1e-6)/1000
 const scale=face.words,angle=s=>Math.atan2(scale.get(s).x,-scale.get(s).y)
 near('dial',(-get('gas-hand').rotation.z-angle('0'))/(angle('480')-angle('0'))*480-p)
 const [dot]=chart.dots
 near('plotX',dot.x-chart.words.get('80').x-(chart.words.get('220').x-chart.words.get('80').x)*(v-80)/140)
 near('plotY',dot.y-chart.words.get('0').y+16+(chart.words.get('0').y-chart.words.get('480').y)*p/480)
 assert(ink('温控与数显').some(c=>c.words.has('K')&&c.words.has(String(t))))
 assert(ink('温控与数显').some(c=>c.words.has('kPa')&&c.words.has(String(Math.round(p*10)/10))))
 assert.deepEqual([...k.controls.values()].map(o=>o.index),[0,0,1])
 assert.equal(k.labels[0].anchor.parent,get('gas-volume').parent)
 assert.equal(k.labels[1].anchor.parent,get('gas-dial'))
 const wall=get('gas-barrel'),head=get('gas-piston-head'),shaft=get('gas-stem'),hub=get('gas-hub')
 near('volume',box(get('gas-volume')).max.y-box(head.children[0]).min.y)
 near('cursor',box(get('gas-index')).getCenter(vec()).y-box(wall).min.y-v*.0128)
 near('boss',box(head).max.y-box(shaft).min.y)
 near('wheel',box(shaft).max.y-box(hub).min.y)
 const brackets=root.getObjectsByProperty('name','gas-rule-bracket')
 assert.equal(brackets.length,2)
 for(const bracket of brackets)for(let i=0;i<bracket.geometry.attributes.position.count;i++){
  const p=vertex(bracket,i)
  if(p.z<.6)seat(get('gas-ties'),p,vec(-1,0,1).normalize())
  else seat(get('gas-ruler'),p,vec(0,0,-1))
 }
 // Probe the complete end rings of the spokes, not just their axes.
 const spokes=root.getObjectsByProperty('name','gas-spoke')
 assert.equal(spokes.length,3)
 for(const spoke of spokes){
  const direction=vec(0,1,0).transformDirection(spoke.matrixWorld)
  const n=spoke.geometry.parameters.radialSegments
  for(let i=0;i<n;i++){
   seat(hub,vertex(spoke,n+1+i),direction)
   seat(get('gas-rim'),vertex(spoke,i),direction.clone().negate())
  }
 }
 const grip=get('gas-grip'),gripBottom=box(grip).min.y
 for(let i=0;i<grip.geometry.attributes.position.count;i++){
  const p=vertex(grip,i)
  if(Math.abs(p.y-gripBottom)<1e-7)seat(get('gas-rim'),p,vec(0,1,0))
 }
 // Both open pipe ends must meet a fitting all the way around.
 const pipe=get('gas-pipe'),housing=get('gas-case')
 const n=pipe.geometry.parameters.radialSegments
 for(let i=0;i<n;i++){
  seat(get('gas-port'),vertex(pipe,i),vec(1,0,0))
  seat(housing,vertex(pipe,pipe.geometry.attributes.position.count-1-i),vec(-1,0,0))
 }
 near('union',box(get('gas-union')).max.x-box(housing).min.x)
 near('rear',box(housing).min.z-box(get('gas-rear-flange')).max.z)
 near('cover',box(get('gas-rear-flange')).min.z-box(get('gas-rear-cover')).max.z)
 near('console',box(get('gas-console')).max.y-box(housing).min.y)
 near('chart',box(get('gas-panel')).max.z-box(get('gas-chart')).min.z)
 const dial=get('gas-dial')
 for(let i=0;i<4;i++)near('layers',box(dial.children[i]).min.z-box(i?dial.children[i-1]:housing).max.z)
 assert(box(get('gas-hand')).min.z>box(dial.children[4]).max.z)
 const particles=root.getObjectByProperty('isInstancedMesh',true)
 const initial=particles.instanceMatrix.array.slice()
 for(const s of [.35,1.51,5,.35,0]){
  tick(s)
  const copy=assemblies(root)
  assert.deepEqual(copy.map(o=>o.name),parts.map(o=>o.name))
  const cloud=copy.find(o=>o.name==='气体粒子示意').body.children.find(o=>o.isInstancedMesh)
  assert.equal(cloud.count,75)
  assert.deepEqual(cloud.instanceMatrix.array,particles.instanceMatrix.array)
  if(s)assert.notDeepEqual(initial,particles.instanceMatrix.array)
  else assert.deepEqual(initial,particles.instanceMatrix.array)
  cloud.dispose()
 }
 for(const nodes of Object.values(byName))for(const m of nodes)if(m.isInstancedMesh)m.dispose()
 scenes++
}
try{
 for(const v of [80,85,115,160,205,220])for(const t of [240,300,360,400]){
  const k=makeKit()
  try{verify(k,v,t)}finally{dispose(k.root)}
 }
 console.log({scenes,frames,groups:13,draws,errors})
}finally{if(original)globalThis.document=original;else delete globalThis.document}
