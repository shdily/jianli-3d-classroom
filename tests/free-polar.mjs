// node tests/free-polar.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,trace} from '../src/free/polar.js'
import {investigations} from '../src/free/polar-lessons.js'
import {dispose} from '../src/primitives.js'

const near=(x,y)=>{if(!(Math.abs(x-y)<1e-10))assert.fail(x+' ≠ '+y)}
const angles=lab.slots[2].options.map(s=>parseFloat(s)*Math.PI/180)
const sources=[[1,0,0,0],[1,1,0,0],[1,0,1,0],[1,-1,0,0],[1,0,0,-1]]
assert.deepEqual(lab.solve(lab.presets[0].values).readings.map(r=>r[1]),['50%','50%','25%','线偏振'])
assert.equal(lab.solve([1,1,7,1,0,1,8]).headline,'第 3 座消光')
assert.equal(lab.solve([1,1,7,1,13,1,5]).readings[2][1],'0%')
assert.equal(lab.solve([1,1,7,1,14,1,5]).readings[2][1],'<0.01%')

// 独立使用斯托克斯参数和穆勒矩阵验算。圆偏振符号取 V=2 Im(Ey* Ez)。
function pass([I,Q,U,V],{kind,c,s}){
 if(!kind)return [I,Q,U,V]
 const q=c*Q+s*U,u=c*U-s*Q
 if(kind===1){
  const out=(I+q)/2
  return [out,c*out,s*out,0]
 }
 const t=kind===2?V:-u
 return [I,c*q-s*t,s*q+c*t,kind===2?-u:-V]
}
const choices=lab.slots[1].options.flatMap((_,kind)=>
 (kind?angles:[0]).map((a,index)=>({kind,index,c:Math.cos(2*a),s:Math.sin(2*a)})))
let count=0
for(const [source,initial] of sources.entries())for(const a of choices){
 const first=pass(initial,a)
 for(const b of choices){
  const second=pass(first,b)
  for(const c of choices){
   const values=[source,a.kind,a.index,b.kind,b.index,c.kind,c.index]
   const path=trace(values)
   const [I,Q,U,V]=pass(second,c)
   const out=path[3]
   near(path[1].I,first[0]);near(path[2].I,second[0]);near(out.I,I)
   assert.ok(out.I>=0&&out.I<=path[2].I)
   if(out.e){
    const [r,s,t,u]=out.e
    near(r*r+s*s+t*t+u*u,1)
    near(I*(r*r+t*t-s*s-u*u),Q)
    near(2*I*(r*s+t*u),U)
    near(2*I*(r*u-s*t),V)
    if(Math.abs(V)<1e-10)assert.equal(out.type,'线偏振')
    else if(Math.hypot(Q,U)<1e-10)assert.equal(out.type,'圆偏振')
    else assert.equal(out.type,'椭圆偏振')
   }else{
    near(Math.hypot(Q,U,V),0)
    assert.equal(out.type,I<1e-10?'消光':'非偏振')
   }
   count++
  }
 }
}
assert.equal(count,588245)
const outputs={
 order:[1,.5],'double-angle':[.75,1],delay:[.5,0],cancel:[1,0],ellipse:[.75,.25],
 sense:[1,1],product:[1,1],offset:[Math.sin(Math.PI/12)**2,Math.sin(Math.PI/12)**2],discriminate:[.5,0]
}
assert.equal(investigations.length,Object.keys(outputs).length)
assert.equal(new Set(investigations.map(x=>x.id)).size,investigations.length)
for(const x of investigations){
 assert.match(x.id,/^u-polar-/)
 const [a,b]=outputs[x.id.slice(8)]
 near(trace(x.a)[3].I,a);near(trace(x.b)[3].I,b)
 assert.match(x.source[1],/^https:\/\//)
 assert.equal(x.a.filter((n,i)=>n!==x.b[i]).length,1)
 for(const key of ['title','question','observe','explain','expected','limit'])assert.ok(x[key].length)
}
const sense=investigations.find(x=>x.id==='u-polar-sense')
const rotation=([a,b,c,d])=>a*d-b*c
near(rotation(trace(sense.a)[3].e),-rotation(trace(sense.b)[3].e))
assert.notEqual(trace(sense.a)[3].turn,trace(sense.b)[3].turn)

// 从面向原点的默认镜头发射拾取射线，确保镜座、光源和调角旋钮均可独立点选。
const camera=new T.PerspectiveCamera(24,1.7,.01,100)
camera.position.set(5,4,11)
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
function pick(root,name){
 const p=root.getObjectByName(name).getWorldPosition(new T.Vector3())
 if(name.startsWith('镜座'))p.y+=.2
 const ray=new T.Raycaster()
 ray.setFromCamera(p.project(camera),camera)
 for(const {object} of ray.intersectObjects(root.children,true)){
  for(let o=object;o;o=o.parent)if(o.userData.slot!==undefined)return o.userData.slot
 }
}

const scenes=[...lab.presets.map(x=>x.values),...investigations.flatMap(x=>[x.a,x.b]),[0,0,0,0,0,0,0],[4,3,15,3,15,3,15]]
const limits=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
const bounds=o=>new T.Box3().setFromObject(o,true)
const flush=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,'装配接触面存在重叠或间隙 '+(a-b))
// Probe the actual bearing faces at the centre and near both outer corners.
// Measuring bounding boxes alone misses the gap under a round barrel.
function bearing(parent,name,x,z){
 const seat=parent.getObjectByName(name),base=bounds(seat)
 const centre=base.getCenter(new T.Vector3())
 for(const dx of [-x,0,x])for(const dz of [-z,-.03,.03,z]){
  const p=new T.Vector3(centre.x+dx,base.max.y,centre.z+dz)
  assert.ok(Math.hypot(dx,dz)<base.max.x-centre.x)
  const lower=new T.Raycaster(p.clone().setY(p.y+.03),new T.Vector3(0,-1,0),0,.06)
   .intersectObject(parent).find(hit=>hit.object.material===seat.material)
  const upper=new T.Raycaster(p.clone().setY(p.y-.03),new T.Vector3(0,1,0),0,.06)
   .intersectObject(parent).find(hit=>hit.object.material!==seat.material)
  assert.ok(lower&&upper,parent.name+' 承托面缺失')
  flush(upper.point.y,lower.point.y)
 }
}
for(const values of scenes){
 values.forEach((v,i)=>assert.ok(lab.slots[i].options[v]))
 const path=trace(values)
 const {root,update}=lab.create(values)
 root.updateMatrixWorld()
 assert.equal(pick(root,'光源'),0)
 // Probe the aperture itself, ignoring the separate translucent beam.
 const lamp=root.getObjectByName('光源'),emitter=lamp.getObjectByName('出光面')
 bearing(lamp,'固定鞍座',.071,.103)
 const mask=lamp.getObjectByName('光源遮光面')
 flush(bounds(mask).max.x,bounds(emitter).min.x)
 flush(bounds(emitter).max.x,bounds(root.getObjectByName('光束0')).min.x)
 for(const [y,z] of [[.05,0],[0,.071],[.064,-.033]]){
  const from=lamp.localToWorld(new T.Vector3(.68,y,z))
  const hits=new T.Raycaster(from,new T.Vector3(-1,0,0)).intersectObject(lamp)
  assert.equal(hits[0].object,emitter)
  assert.ok(hits.find(h=>h.object===mask).distance-hits[0].distance>.003)
 }
 const slots=new Set()
 root.traverse(o=>{if(o.userData.slot!==undefined)slots.add(o.userData.slot)})
 assert.deepEqual(slots,new Set(lab.slots.map((_,i)=>i)))
 for(const i of [1,2,3]){
  const mount=root.getObjectByName('镜座'+i)
  const axis=mount.getObjectByName('光轴标线')
  assert.equal(Boolean(axis),Boolean(values[2*i-1]))
  const knob=mount.getObjectByName('旋钮'+i)
  const base=bounds(mount.getObjectByName('滑座'))
  const bracket=bounds(mount.getObjectByName('旋钮托架'))
  const support=bounds(mount.getObjectByName('镜杆托架'))
  flush(base.max.y,bracket.min.y);flush(base.max.y,support.min.y)
  flush(support.max.z,bracket.min.z)
  flush(bounds(knob).min.z,base.max.z);flush(bounds(knob).min.z,bracket.max.z)
  flush(bounds(knob.children[1]).max.z,bounds(knob.children[2]).min.z)
  near(knob.children[2].rotation.z,angles[values[2*i]])
  assert.equal(pick(root,'旋钮'+i),2*i)
  if(axis){
   bearing(mount,'压座',.05,.087)
   near(axis.rotation.x,angles[values[2*i]])
   assert.equal(pick(root,'镜座'+i),2*i-1)
  }
  const box=new T.Box3().setFromObject(mount,true)
  assert.ok(box.min.x>mount.position.x-.72&&box.max.x<mount.position.x+.72)
 }
 for(const t of [0,.44,1.54,3500,0]){
  update(t)
  assert.ok(limits.containsBox(new T.Box3().setFromObject(root,true)))
  for(const [i,{I,e}] of path.entries()){
   const ray=root.getObjectByName('光束'+i)
   const dot=root.getObjectByName('电场端点'+i)
   assert.equal(Boolean(ray),Boolean(I))
   assert.equal(Boolean(dot),Boolean(e))
   if(ray)for(const pulse of ray.children.filter(o=>o.geometry.type==='SphereGeometry')){
    const r=pulse.geometry.parameters.radius
    assert.ok(pulse.position.x>r&&pulse.position.x+r<1.48)
   }
   if(dot){
    const c=Math.cos(2.6*t),s=Math.sin(2.6*t)
    near(dot.position.x,.416*(e[3]*s-e[1]*c))
    near(dot.position.y,.416*(e[0]*c-e[2]*s))
   }
  }
 }
 dispose(root)
}
console.log('偏振光实验通过',count,'种光路的独立斯托克斯验算，',scenes.length,'组三维装配与回放，',investigations.length,'项对照探究')
