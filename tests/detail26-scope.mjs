import assert from 'node:assert/strict'
import * as T from 'three'
import {scope} from '../src/instrument-scope.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const screens=['荧光屏与格线','波形与测量标记']
const dials=['频率旋钮','峰值旋钮','水平时基旋钮','垂直档位旋钮']
const front=['仪器外壳','屏幕遮光框','提手与支座','后盖与散热窗',...dials,'信号输入端','同步触发端',...screens]
const cut=['显像管与电子束','电子枪','水平偏转板','垂直偏转板',...screens]
const V=(...a)=>new T.Vector3(...a)
const box=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(V())
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
let joints=0,seatError=0,ventDepth=Infinity,rimGap=Infinity,frames=0,sheets=0
function seat(a,b){
 near(a,b)
 seatError=Math.max(seatError,Math.abs(a-b))
 joints++
}
const ray=new T.Raycaster()
function hits(o,p,d){
 ray.set(p,d)
 const all=ray.intersectObject(o,true)
 assert(all.length,'missing surface on '+o.name)
 return all
}
function cabinet(get){
 const housing=get('scope-housing'),body=box(get('scope-case')),panel=box(get('scope-panel'))
 const trim=box(get('scope-trim'))
 seat(body.max.z,trim.min.z)
 seat(trim.max.z,panel.min.z)
 const [back,rim]=get('scope-bezel').children
 const screen=get('scope-screen'),glass=screen.children.find(o=>o.geometry?.type==='BoxGeometry')
 seat(box(back).min.z,panel.max.z)
 seat(box(glass).min.z,box(back).max.z)
 seat(box(rim).min.z,box(back).max.z)
 // Measure the window rather than its outside bounding box.
 for(const d of [V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0)]){
  const origin=world(glass)
  const opening=hits(rim,origin,d)[0].point
  const side=hits(glass,origin.clone().addScaledVector(d,2),d.clone().negate())[0].point
  const gap=opening.sub(side).dot(d)
  near(gap,.006)
  rimGap=Math.min(rimGap,gap)
 }
 const [mounts,risers,grip]=get('scope-handle').children
 seat(box(mounts).min.y,body.max.y)
 seat(box(mounts).max.y,box(risers).min.y)
 seat(box(risers).max.y,box(grip).min.y)
 seat(box(housing.children.find(o=>o.isInstancedMesh)).max.y,body.min.y)
 const rear=get('scope-rear'),cover=get('scope-vents'),baffle=get('scope-baffle')
 seat(box(baffle).max.z,body.min.z)
 seat(box(cover).max.z,box(baffle).min.z)
 for(const x of [-1.82,0,1.82])for(let j=0;j<13;j++){
  const at=dy=>hits(rear,V(x+.019,.993-.138*j+dy,-3),V(0,0,1))[0]
  const open=at(-.007),land=at(.063),lip=at(.042)
  assert.equal(open.object,baffle)
  assert.equal(land.object,cover)
  assert(lip.point.z<land.point.z)
  seat(box(lip.object).max.z,land.point.z)
  const depth=open.point.z-land.point.z
  near(depth,.036)
  ventDepth=Math.min(ventDepth,depth)
 }
 const plate=box(get('scope-inputs').children[0])
 seat(plate.min.z,panel.max.z)
 for(const name of ['scope-input','scope-sync']){
  const port=get(name),base=box(port.children[0])
  seat(base.min.z,plate.max.z)
  for(const m of port.children.filter(o=>o.geometry?.type==='LatheGeometry'))seat(box(m).min.z,base.max.z)
 }
}
function knobs(k,get,values){
 const face=box(get('scope-panel')).max.z
 for(let i=0;i<4;i++){
  const knob=get('scope-knob-'+i),p=scope.params[i]
  assert.equal(k.controls.get(knob).index,i)
  const a=-2.143+4.286*(values[i]-p.min)/(p.max-p.min)
  // Shoot through the pointer, clear of the cap centre and triangle
  // diagonals. Find all six front and rear surfaces independently.
  const q=world(knob)
  q.x+=.102*Math.sin(a)+.003*Math.cos(a)
  q.y+=.102*Math.cos(a)-.003*Math.sin(a)
  const depths=s=>hits(knob,q.clone().setZ(3*s),V(0,0,-s))
   .map(h=>h.point.z).sort((a,b)=>a-b).filter((x,i,v)=>!i||x-v[i-1]>1e-6)
  const lower=depths(-1),upper=depths(1)
  assert.equal(lower.length,6)
  assert.equal(upper.length,6)
  for(let n=0;n<6;n++){
   seat(lower[n],n?upper[n-1]:face)
   assert(upper[n]>lower[n])
  }
  assert.equal(k.readouts.filter(o=>o.parent===knob).length,2)
 }
}
function inspect(values){
 const k=makeKit(),model=scope.build(k,values),get=n=>k.root.getObjectByName(n)
 const [period,peak,xDiv,yDiv]=scope.measure(values).map(o=>o.value)
 near(period,1/values[0]);near(peak,2*values[1])
 const measures=get('scope-measures'),spot=get('scope-spot')
 const marks=measures.children.filter(o=>o.isMesh)
 try{
  for(const view of [0,1,2,3,0]){
   model.setView(view)
   for(const t of [0,.241,1.7,4.27,7.8,.241]){
    model.update(t)
    k.root.updateMatrixWorld(true)
    const tip=V(0,.5,0).applyMatrix4(get('beam-link-2').matrixWorld)
    near(world(spot).x,tip.x);near(world(spot).y,tip.y)
    for(const mark of marks)if(!mark.material.map)assert(box(get('scope-glow')).min.z>box(mark).max.z)
    frames++
   }
   const list=assemblies(k.root)
   assert.deepEqual(list.map(p=>p.name).sort(),[...(view===3?cut:front)].sort())
   assert(list.every(p=>p.diameter>0&&p.note.length>20))
   const partOf=mesh=>list.find(p=>p.body.children.some(c=>c.geometry===mesh.geometry&&c.matrix.equals(mesh.matrixWorld)))?.name
   for(const name of ['scope-curve','scope-spot','scope-glow'])assert.equal(partOf(get(name)),screens[1])
   for(const o of marks)assert.equal(partOf(o),screens[1])
   if(view===3){
    for(const o of get('scope-plates').children)if(o.isMesh)assert(cut.slice(2,4).includes(partOf(o)))
   }else for(const o of k.readouts){
    const i=dials.findIndex((_,i)=>o.parent===get('scope-knob-'+i))
    if(i>=0)assert.equal(partOf(o),dials[i])
    if(o.parent===get('scope-input'))assert.equal(partOf(o),'信号输入端')
    if(o.parent===get('scope-sync'))assert.equal(partOf(o),'同步触发端')
   }
   for(const p of list)p.body.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
   sheets++
  }
  const bars=marks.filter(o=>!o.material.map).map(box)
  const length=bars.find(b=>b.max.y-b.min.y<.12),height=bars.find(b=>b!==length)
  near(length.max.x-length.min.x,.338*xDiv+.012)
  near(height.max.y-height.min.y,.338*yDiv+.011)
  for(const name of ['一周期','峰峰值']){
   const anchor=k.labels.find(o=>o.text===name).anchor
   assert.equal(anchor.parent,measures)
   const p=world(anchor)
   near(hits(measures,p.clone().setZ(3),V(0,0,-1))[0].point.z,p.z)
  }
  knobs(k,get,values)
  cabinet(get)
 }finally{dispose(k.root)}
}
const restore=geometryCanvas()
try{
 for(const v of [[.5,1,0,0],[1,1.5,1,1],[1.5,2,2,0],[2,2.5,1,1],[2,3,2,0],[.5,3,0,1]])inspect(v)
}finally{restore()}
console.log({frames,sheets,joints,seatError,rimGap,ventDepth})
