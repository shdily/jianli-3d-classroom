// node tests/fit24-life.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {lifeModels} from '../src/life-models.js'
import {lessonSheet} from '../src/lesson-parts.js'
import {catalog} from '../src/library.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas()
function frame(k,t){
 k.ticks.forEach(fn=>fn(t))
 k.root.updateMatrixWorld(true)
}
function make(id,params){
 const k=makeKit()
 lifeModels[id](k,params,3);frame(k,0)
 return k
}
function matrix(o,i=0){
 const m=new T.Matrix4()
 if(o.isInstancedMesh)o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function points(o,i=0){
 const pos=o.geometry.attributes.position,m=matrix(o,i)
 return Array.from({length:pos.count},(_,j)=>new T.Vector3().fromBufferAttribute(pos,j).applyMatrix4(m))
}
const box=(o,i)=>new T.Box3().setFromPoints(points(o,i))
const ratio=(rim,seat,i=0)=>{
 const inverse=matrix(seat,i).invert()
 return Math.max(...rim.map(p=>p.clone().applyMatrix4(inverse).length()/seat.geometry.parameters.radius))
}
const stats={}
for(const id of ['stomata','root','ecosystem','diversity']){
 const course=catalog.find(c=>c.id===id)
 stats[id]=[]
 for(let s=0;s<4;s++){
  const k=makeKit()
  lifeModels[id](k,course.params.map(p=>p.value),s);frame(k,.347)
  const sheet=lessonSheet(k,course)
  assert(sheet.list.every(p=>p.note&&p.body.children.length))
  stats[id].push(sheet.list.length)
  sheet.dispose();dispose(k.root)
 }
}
let skinGap=0
for(let d=0;d<=4;d++){
 const k=make('stomata',[d])
 for(const guard of k.root.getObjectsByProperty('name','guard')){
  const {index,attributes:{normal}}=guard.geometry,edges=new Map()
  for(let i=0;i<normal.count;i++)assert(new T.Vector3().fromBufferAttribute(normal,i).length()>.999)
  for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
   const u=index.getX(i+j),v=index.getX(i+(j+1)%3)
   assert.notEqual(u,v)
   const key=Math.min(u,v)*normal.count+Math.max(u,v)
   edges.set(key,(edges.get(key)??0)+1)
  }
  assert([...edges.values()].every(count=>count===2),'open guard-cell seam')
 }
 const surface=k.root.children[0].children
 const core=surface.filter(o=>o.geometry.type==='ExtrudeGeometry').reduce((b,o)=>b.union(box(o)),new T.Box3())
 for(const o of surface.filter(o=>o.geometry.type==='BoxGeometry')){
  const gap=o.position.y>0?box(o).min.y-core.max.y:core.min.y-box(o).max.y
  assert(gap>0&&gap<.002)
  skinGap=Math.max(skinGap,gap)
 }
 dispose(k.root)
}

const root=make('root',[4]),zone=[...root.controls.keys()].at(-1)
const hairs=zone.children.filter(o=>o.geometry.type==='TubeGeometry')
const caps=zone.children.find(o=>o.count===60),ring=zone.parent.children.find(o=>o.userData.helper)
let rootFit=0,hairCount=0,ringGap=Infinity
// In the xz projection each hair lies in a radial strip. Separation from
// those strips guarantees clearance for every height of the moving marker.
assert.equal(ring.count,14)
const strips=Array.from({length:ring.count},(_,i)=>points(ring,i))
for(const hair of hairs)for(let i=0;i<hair.count;i++){
 const vs=points(hair,i),origin=zone.getWorldPosition(new T.Vector3())
 const axis=new T.Vector3().setFromMatrixPosition(matrix(hair,i)).sub(origin)
 const tangent=new T.Vector3(axis.z,0,-axis.x).normalize()
 const offset=p=>p.dot(tangent)-origin.dot(tangent)
 const profile=[...vs,...points(caps,hairCount),...points(caps,hairCount+30)]
 const radius=Math.max(...profile.map(v=>Math.abs(offset(v))))
 for(const arc of strips){
  const span=arc.map(offset)
  ringGap=Math.min(ringGap,Math.max(Math.min(...span),-Math.max(...span))-radius)
 }
 rootFit=Math.max(rootFit,ratio(vs.slice(-9),caps,30+hairCount++))
}
assert.equal(hairCount,30)
assert(rootFit<.9&&ringGap>.01)
dispose(root.root)

const eco=make('ecosystem',[10,15])
const [stem,larva,bird]=[0,1,2].map(i=>eco.root.getObjectByName('level-'+i))
const plant=stem.children.find(o=>o.isGroup)
let ribFit=0
for(const branch of plant.children.filter(o=>o.isGroup)){
 const [leaf,ribs]=branch.children
 for(let side=0;side<2;side++){
  const vs=points(ribs,side)
  ribFit=Math.max(ribFit,ratio([...vs.slice(0,8),...vs.slice(-8)],leaf))
 }
}
assert(ribFit>0&&ribFit<.95)
const feet=larva.getObjectByName('larva-feet')
for(const group of [larva,bird]){
 const cover=group.children.find(o=>o.isInstancedMesh)
 const ground=Array.from({length:cover.count},(_,i)=>box(cover,i))
 const pads=group===larva?Array.from({length:feet.count},(_,i)=>box(feet,i)):
  group.children.filter(o=>o.name==='bird-foot'||o.geometry?.parameters.radiusTop===.023).map(o=>box(o))
 assert.equal(pads.length,group===larva?12:4)
 for(const foot of pads)assert(ground.every(b=>!b.intersectsBox(foot)),'obstructed foot')
}
for(let i=0;i<=24;i++){
 frame(eco,i/24)
 const soil=box(stem.children[1]),axis=plant.children[0]
 for(const p of points(axis).slice(0,11))assert(soil.containsPoint(p),'stem lifted out of soil')
}
dispose(eco.root)

const tanks=make('diversity',[7,7])
let stoneGap=Infinity,plantGap=Infinity
for(const tank of tanks.root.children.filter(o=>o.getObjectByName('aquatic-plant'))){
 const gravel=tank.getObjectByName('gravel'),plants=tank.getObjectByName('aquatic-plant')
 const stones=Array.from({length:gravel.count},(_,i)=>box(gravel,i))
 for(const [i,b] of stones.entries())for(const c of stones.slice(0,i))
  stoneGap=Math.min(stoneGap,Math.max(b.min.x-c.max.x,c.min.x-b.max.x,b.min.z-c.max.z,c.min.z-b.max.z))
 // The three merged stems include a round terminal cap each. A common
 // separating plane shows that their surfaces never cut across one another.
 const vs=points(plants),n=vs.length/3,base=box(tank.children[1])
 let previous=Infinity
 for(let i=0;i<3;i++){
  const stalk=vs.slice(i*n,(i+1)*n),span=stalk.map(v=>v.x+.33*v.y)
  plantGap=Math.min(plantGap,previous-Math.max(...span))
  previous=Math.min(...span)
  assert(stalk.slice(0,11).every(p=>base.containsPoint(p)))
  assert(stones.every(b=>b.min.z>Math.max(...stalk.map(p=>p.z))))
 }
}
assert(stoneGap>0&&plantGap>0&&Number.isFinite(plantGap))
dispose(tanks.root)
restore()
console.log({stats,skinGap,rootFit,ringGap,ribFit,stoneGap,plantGap})
