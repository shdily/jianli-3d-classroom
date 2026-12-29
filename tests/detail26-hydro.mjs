import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../src/energy-campus.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'

const hydro=experiments.find(o=>o.id==='energy-hydro')
const ids=['河谷与地基','水库与水头尺','大坝与坝顶桥','压力引水管','蜗壳与分水管','固定导叶','转轮与主轴',
 '尾水管与下游','检修起重机','山城负载','发电机座','定子与线圈','发电机转子']
const at=(a,b)=>Math.abs(a-b)<1e-6
let worst=0,frames=0,seats=0,peak=0
function meet(a,b){
 worst=Math.max(worst,Math.abs(a-b))
 assert(at(a,b),a+' ≠ '+b)
 seats++
}
// The inspection sheet stores every copy's actual world transform before
// centring it for presentation. Inspect the mounted, uncentred positions.
function solids(part){
 const rows=[]
 for(const o of part.body.children){
  if(!o.isInstancedMesh||o.instanceMatrix.usage===T.DynamicDrawUsage)continue
  for(let i=0;i<o.count;i++){
   const m=new T.Matrix4()
   o.getMatrixAt(i,m)
   m.premultiply(o.matrix)
   const p=new T.Vector3().setFromMatrixPosition(m),s=new T.Vector3().setFromMatrixScale(m)
   const pos=o.geometry.attributes.position
   const v=Array.from({length:pos.count},(_,j)=>new T.Vector3().fromBufferAttribute(pos,j).applyMatrix4(m))
   const bounds=new T.Box3().setFromPoints(v)
   rows.push({p,s,v,lo:bounds.min,hi:bounds.max,type:o.geometry.type})
  }
 }
 return rows
}
function bearings(parts){
 const fixed=solids(parts.发电机座),deck=fixed.filter(o=>o.type==='RingGeometry'&&o.hi.x-o.lo.x>2.5)
 const caps=fixed.filter(o=>at(o.s.x,.331))
 assert.equal(caps.length,4)
 assert.equal(deck.length,2)
 const wall=fixed.find(o=>o.type==='CylinderGeometry'&&o.hi.x-o.lo.x>2.5)
 for(const cap of caps){
  meet(cap.hi.y,wall.lo.y)
  const post=fixed.find(o=>at(o.p.x,cap.p.x)&&at(o.p.z,cap.p.z)&&at(o.s.y,1.312))
  meet(cap.lo.y,post.hi.y)
 }
 for(const face of deck){
  const outside=face.v.filter(v=>Math.hypot(v.x-face.p.x,v.z-face.p.z)>1)
  assert(outside.length>=48)
  for(const v of outside)meet(Math.min(...wall.v.map(p=>p.distanceTo(v))),0)
 }
 const stator=solids(parts.定子与线圈)
 const ring=stator.find(o=>o.type==='TorusGeometry'&&at(o.s.x,.911)&&o.p.y>2)
 const teeth=stator.filter(o=>at(o.s.y,.825))
 assert.equal(teeth.length,18)
 for(const t of teeth)meet(t.hi.y,ring.lo.y)
}
function guides(parts){
 const fixed=solids(parts.固定导叶)
 const blades=fixed.filter(o=>o.type==='BoxGeometry')
 const hoops=fixed.filter(o=>o.type==='TorusGeometry').sort((a,b)=>a.p.y-b.p.y)
 const bolts=fixed.filter(o=>o.type==='CylinderGeometry')
 assert.equal(blades.length,20)
 assert.equal(hoops.length,2)
 assert.equal(bolts.length,40)
 for(const blade of blades){
  meet(blade.lo.y,hoops[0].hi.y)
  meet(blade.hi.y,hoops[1].lo.y)
 }
 for(const bolt of bolts){
  if(bolt.p.y<blades[0].p.y)meet(bolt.hi.y,hoops[0].lo.y)
  else meet(bolt.lo.y,hoops[1].hi.y)
 }
 const crane=solids(parts.检修起重机)
 const legs=crane.filter(o=>at(o.s.y,3))
 assert.equal(legs.length,6)
 const rail=crane.find(o=>at(o.s.x,3.932)&&o.p.y<3.5)
 for(const leg of legs){
  const base=crane.find(o=>at(o.p.x,leg.p.x)&&at(o.s.y,.271))
  meet(base.hi.y,leg.lo.y)
  meet(leg.hi.y,rail.lo.y)
  if(at(leg.s.x,.114))continue
  const web=legs.find(o=>at(o.p.x,leg.p.x)&&at(o.s.x,.114))
  if(leg.p.z<web.p.z)meet(leg.hi.z,web.lo.z)
  else meet(leg.lo.z,web.hi.z)
 }
}
function rotor(parts){
 const moving=solids(parts.发电机转子)
 const core=moving.find(o=>o.type==='CylinderGeometry'&&at(o.s.x,.492))
 const poles=moving.filter(o=>o.type==='BoxGeometry'&&at(o.s.x,.207))
 assert.equal(poles.length,12)
 for(const pole of poles){
  const radial=pole.p.clone().sub(core.p).normalize()
  const outside=Math.max(...core.v.map(p=>p.dot(radial)))
  const inside=Math.min(...pole.v.map(p=>p.dot(radial)))
  meet(outside,inside)
  // Two edges of the iron, spanning the pole width, must be flush.
  const tangent=new T.Vector3(radial.z,0,-radial.x)
  const contacts=core.v.filter(p=>at(p.dot(radial),outside)).map(v=>v.dot(tangent))
  assert(Math.min(...contacts)<Math.min(...pole.v.map(p=>p.dot(tangent))))
  assert(Math.max(...contacts)>Math.max(...pole.v.map(p=>p.dot(tangent))))
  meet(pole.lo.y,core.lo.y)
  meet(pole.hi.y,core.hi.y)
 }
}
for(const settings of [[10,0,60,500],[20,1,80,3500],[35,.1,70,5500],[40,2,90,6000]]){
 const k=makeKit(),scene=hydro.build(k,settings)
 try{
  for(const view of [0,1,2,3,4,0])for(const time of [0,.35,1.47,4.13,.35]){
   scene.setView(view)
   scene.update(time)
   const list=assemblies(k.root)
   try{
    const parts=Object.fromEntries(list.map(item=>[item.name,item]))
    assert.deepEqual(Object.keys(parts).sort(),ids.slice(0,view===2?10:13).sort())
    assert(list.every(p=>p.note?.length>=20&&Number.isFinite(p.diameter)&&p.diameter>0))
    const pulses=list.filter(p=>p.body.children.some(o=>o.instanceMatrix?.usage===T.DynamicDrawUsage))
    assert.deepEqual(pulses.map(p=>p.name).sort(),settings[1]?['压力引水管','蜗壳与分水管','尾水管与下游','山城负载'].sort():[])
    const groups=new Map()
    k.root.traverseVisible(o=>{
     if(!o.isMesh)return
     let p=o
     while(p&&!p.userData.assembly)p=p.parent
     const name=p?.userData.assembly.name
     const index=groups.get(name)??0
     const copy=parts[name].body.children[index]
     assert.equal(copy.geometry,o.geometry)
     assert(copy.matrix.equals(o.matrixWorld))
     if(o.isInstancedMesh){
      assert.equal(copy.count,o.count)
      if(o.instanceMatrix.usage===T.DynamicDrawUsage)assert.deepEqual(copy.instanceMatrix.array,o.instanceMatrix.array)
     }
     groups.set(name,index+1)
    })
    peak=Math.max(peak,list.reduce((n,o)=>n+o.body.children.length,0))
    if(view===0&&!time){guides(parts);bearings(parts)}
    if(view!==2)rotor(parts)
    frames++
   }finally{
    for(const p of list)for(const o of p.body.children)if(o.isInstancedMesh)o.dispose()
   }
  }
 }finally{dispose(k.root)}
}
console.log('energy-hydro',{frames,parts:ids.length,peak,seats,worst})
