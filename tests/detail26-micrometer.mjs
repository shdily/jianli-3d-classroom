import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'
import {assemblies} from '../src/bench-assembly.js'
import {micrometer} from '../src/instrument-micrometer.js'

const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new Vector3())
const groups=['弓形尺架','隔热护板','固定测砧','螺杆导套','锁紧旋钮','测微螺杆','标准量块','固定套筒','固定螺母','微分筒','滚花转柄','测力棘轮']
const ray=new Raycaster()
function probe(obj,p,d){
 ray.set(new Vector3(...p),new Vector3(...d))
 const hit=ray.intersectObject(obj,true)[0]
 assert(hit,'missed '+obj.name+' at '+p)
 return hit.point
}
let builds=0,frames=0,seats=0,sheets=0,seatError=0,labelError=0
function joint(a,b){
 near(a,b)
 seatError=Math.max(seatError,Math.abs(a-b))
 seats++
}
function inspect(values){
 const k=makeKit()
 try{
  const app=micrometer.build(k,values),get=s=>k.root.getObjectByName(s)
  const frame=get('micrometer-frame'),grips=get('micrometer-grips'),fixed=get('micrometer-anvil')
  const guide=get('micrometer-guide'),shaft=get('spindle'),block=get('gauge-block')
  const drum=get('micrometer-thimble'),barrel=get('micrometer-knurl'),tail=get('micrometer-ratchet')
  const [gap,whole,fraction]=micrometer.measure(values).map(o=>o.value)
  const [turns,div]=values
  near(gap,whole+fraction)
  k.root.updateMatrixWorld(true)
  // Compare each half of the saddle to the curved barrel above it.
  // The shared centreline alone cannot reveal a lifted rear cheek.
  for(const [part,x,y] of [[fixed,-2.865,.332],[guide,-.527,.307]]){
   for(const offset of [-.178,.023,.183])for(const z of [-.211,-.104,-.013,.037,.144,.219]){
    const u=x+offset
    const saddle=probe(frame,[u,.64,z],[0,-1,0])
    const body=probe(part,[u,.24,z],[0,1,0])
    joint(saddle.y,body.y)
    if(Math.abs(z)<.18){
     const bottom=probe(frame,[u,y-.01,z],[0,1,0])
     const top=probe(frame,[u,y+.01,z],[0,-1,0])
     joint(bottom.y,top.y)
    }
   }
  }
  for(const side of [-1,1]){
   for(const [x,y] of [[-2.481,-1.156],[-2.04,-1.46],[-1.59,-1.485],[-.931,-1.156]]){
    const metal=probe(frame,[x,y,side*.5],[0,0,-side])
    const pad=probe(grips,[x,y,0],[0,0,side])
    joint(metal.z,pad.z)
   }
   const text=k.readouts.find(o=>o.parent===grips&&Math.sign(o.position.z)===side)
   assert(text)
   const rubber=grips.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&Math.sign(o.position.z)===side)
   const {z}=probe(rubber,[-1.677,-1.392,side*.41],[0,0,-side])
   near((text.position.z-z)*side,.0006)
  }
  joint(box(drum).max.x,box(barrel).min.x)
  joint(box(barrel).max.x,box(tail).min.x)
  const face=probe(fixed,[-2.3,.656,.023],[-1,0,0]).x
  near((box(shaft).min.x-face)/.334,gap)
  // At each setting the callouts point to the actual printed line,
  // including when 49 divisions carry into the next half millimetre.
  const label=s=>k.labels.find(l=>l.text===s).anchor
  const fine=label('第 '+div+' 格'),coarse=label('完整圈 '+turns)
  assert.equal(fine.parent.uuid,get('aligned-division').uuid)
  const p=world(fine),q=world(coarse)
  const stroke=probe(fine.parent,[p.x,p.y,1],[0,0,-1])
  near(p.z,stroke.z)
  near(p.y,world(shaft).y)
  near(q.x,get('micrometer-sleeve').position.x+.167*turns-.005)
  near(q.z,probe(coarse.parent,[q.x,q.y,1],[0,0,-1]).z)
  labelError=Math.max(labelError,Math.abs(p.z-stroke.z))
  assert.equal(label('测力装置').parent.uuid,tail.uuid)
  assert.equal(label('固定测砧').parent.uuid,fixed.uuid)
  assert.equal(label('测微螺杆').parent.uuid,shaft.uuid)
  for(const view of [0,1,2,3,0]){
   app.setView(view)
   for(const t of [0,.47,Math.PI/1.625,2.8,0]){
    app.update(t)
    k.root.updateMatrixWorld(true)
    if(gap){
     const body=box(block.children[0])
     joint(body.min.x,face)
     joint(body.max.x,box(shaft).min.x)
     near(body.getCenter(new Vector3()).z,view<2?.386*(1+Math.cos(1.625*t)):0)
    }
    frames++
   }
   const list=assemblies(k.root)
   const expected=groups.filter(s=>!(s==='标准量块'&&!gap)&&
    (view===3?!['固定套筒','微分筒'].includes(s):s!=='固定螺母'))
   assert.deepEqual(list.map(o=>o.name).sort(),expected.sort())
   assert(list.every(o=>o.note.length>20&&o.diameter>0))
   sheets++
  }
  builds++
 }finally{dispose(k.root)}
}
const restore=geometryCanvas()
try{
 for(const turns of [0,1,5,6,8])for(const div of [0,1,17,25,49])inspect([turns,div])
}finally{restore()}
console.log({builds,frames,sheets,seats,seatError,labelError})
