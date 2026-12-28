import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new T.Box3().setFromObject(o,true)
const meet=(lower,upper)=>near(box(lower).max.y,box(upper).min.y)
const rows={}
function check(id,values,inspect){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 atlasModels[id](k,values,2)
 const get=n=>k.root.getObjectByName(n)
 const all=n=>k.root.getObjectsByProperty('name',n)
 function pose(t){
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  const state=[]
  k.root.traverse(o=>state.push(...o.matrixWorld.elements))
  assert(state.every(Number.isFinite))
  return state
 }
 const initial=pose(0)
 const entries=studyParts(k,{id})
 assert(entries.length>3&&entries.every(p=>p.note))
 let calls=0,triangles=0
 k.root.traverse(o=>{
  if(!o.geometry)return
  calls++
  triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 })
 rows[id]={calls,triangles}
 inspect(k,get,all,pose)
 assert.deepEqual(pose(0),initial)
 dispose(k.root)
}

for(let x=2;x<=10;x++)check('bridge',[x,36],(k,get,all)=>{
 const cart=get('cart')
 assert.deepEqual(k.controls.get(cart).project(cart.position.x,0),{0:x})
 assert.equal(all('tyre').length,4)
 const braces=k.root.children.find(o=>o.isInstancedMesh&&o.count===24)
 for(let i=0;i<24;i++){
  const m=new T.Matrix4()
  braces.getMatrixAt(i,m)
  for(const end of [0,1]){
   const p=new T.Vector3(0,(end-.5)*braces.geometry.parameters.height,0).applyMatrix4(m)
   near(p.x,-3+((i%12)+end)*.5)
   near(p.y,(i+end)%2?-.48:-.1235)
  }
 }
 for(const tyre of all('tyre')){
  meet(get('road'),tyre)
  assert(!box(tyre).intersectsBox(box(get('chassis'))))
  assert(box(tyre).max.y<box(get('cargo')).min.y)
  assert(Math.max(Math.abs(box(tyre).min.z),Math.abs(box(tyre).max.z))<.523-.035)
 }
 for(const axle of all('axle'))meet(axle,get('chassis'))
 for(const sign of [-1,1]){
  const bearing=get(sign<0?'hinge-bearing':'roller-bearing')
  meet(get('pier-cap-'+sign),bearing)
  meet(bearing,get('bearing-beam-'+sign))
  near(box(bearing).getCenter(new T.Vector3()).x,sign*3)
 }
})

for(let ratio=2;ratio<=5;ratio++)check('hydraulics',[ratio,30],(k,get,all,pose)=>{
 for(const name of ['pipe-wall','pipe-water']){
  const p=get(name).geometry.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i)
   near(Math.hypot(1.51-Math.abs(x),z),.436*Math.sqrt(x>0?ratio:1)+(name==='pipe-wall'?.012:0))
  }
 }
 const water=[get('water-0'),get('water-1')]
 for(const i of [0,1]){
  const sign=i?1:-1
  const ray=new T.Raycaster(new T.Vector3(sign*1.51,-1.409+.246,0),new T.Vector3(-sign,0,0))
  const sleeve=get('sleeve-'+i)
  assert.equal(ray.intersectObject(sleeve).length,0,'管口应畅通')
  ray.ray.origin.y+=.18
  assert(ray.intersectObject(sleeve).length,'管口上方缸壁应连续')
 }
 const volume=()=>water.reduce((sum,o)=>sum+o.geometry.parameters.radiusTop**2*o.scale.y,0)
 const initial=volume()
 for(let j=0;j<=32;j++){
  pose(j/32)
  near(volume(),initial)
  for(const i of [0,1]){
   const piston=get('piston-'+i),r=water[i].geometry.parameters.radiusTop
   const [bottom,top]=piston.getObjectsByProperty('name','piston-plate')
   const seal=piston.getObjectByName('seal'),rod=piston.getObjectByName('ram')
   const plate=piston.getObjectByName('platform')
   near(piston.position.y,i?-.232+.91*j/(32*ratio):.441-.91*j/32)
   meet(water[i],bottom);meet(bottom,seal);meet(seal,top);meet(top,rod)
   meet(rod,plate);meet(plate,piston.getObjectByName('pad'))
   assert(box(bottom).min.y>box(get('pipe-wall')).max.y)
   const rings=all('collar-'+i)
   const bore=rings[1].geometry.parameters.points[0].x
   near(bore-r,.006)
   assert(bore>seal.geometry.parameters.radiusTop)
   assert(box(plate).min.y>box(rings[1]).max.y)
   meet(rings[0],get('sleeve-'+i));meet(get('sleeve-'+i),rings[1])
  }
 }
})

for(const [h,z] of [[0,-10],[23,12],[16,3],[6,0],[4,-8]])check('timezone',[h,z],(k,get,all,pose)=>{
 assert.equal(k.controls.size,24)
 for(const [tick] of k.controls)near(box(tick.children[0]).min.z,.148)
 for(let j=0;j<=48;j++){
  pose(j/48)
  for(const i of [0,1]){
   const bead=get('zone-bead-'+i),tip=get('hour-'+i),hand=get('hand-'+i)
   const angle=(i?h+z*j/48:h*j/48)*Math.PI/12
   if(j===0){
    const eye=tip.getWorldPosition(new T.Vector3())
    eye.z=.6
    assert(new T.Raycaster(eye,new T.Vector3(0,0,-1)).intersectObject(hand).length,'针尖下方有支承')
   }
   near(bead.position.x,.959*Math.sin(angle));near(bead.position.y,.959*Math.cos(angle))
   near(tip.position.x,-1.29*Math.sin(hand.rotation.z));near(tip.position.y,1.29*Math.cos(hand.rotation.z))
   assert(box(bead).max.z<box(hand).min.z)
   near(box(hand).max.z,box(tip).min.z)
  }
 }
})
console.table(rows)
