import assert from 'node:assert/strict'
import * as T from 'three'
import {microscope} from '../src/instrument-microscope.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'

const vec=(...p)=>new T.Vector3(...p)
const world=o=>o.getWorldPosition(vec())
const box=o=>new T.Box3().setFromObject(o,true)
const ray=new T.Raycaster()
ray.layers.enableAll()
const errors={},counts=[],calls=[0,0,0,0]
let scenes=0,frames=0,minGap=Infinity
function near(key,d){
 errors[key]=Math.max(errors[key]??0,Math.abs(d))
 assert(Math.abs(d)<5e-7,key+' '+d)
}
function hit(m,p,d){
 ray.set(p,d)
 const face=ray.intersectObject(m,false)[0]
 assert(face,'缺少接合面 '+(m.name||m.geometry.type))
 return face.point
}
function checkFrame(get,root){
 const arm=get('microscope-arm'),bridge=get('head-bridge')
 const cover=get('base-cover'),shaft=get('focus-shaft')
 near('底座分层',box(cover).min.y-box(get('base-trim')).max.y)
 near('镜臂落座',box(arm).min.y-box(cover).max.y)
 near('镜臂与上托',box(arm).max.z-box(bridge).min.z)
 const [support,lower,upper]=get('stage').children
 near('镜臂与台托',box(support).min.z-box(arm).max.z)
 near('台托与载物台',box(support).max.z-box(lower).min.z)
 near('台板接合',box(lower).max.y-box(upper).min.y)
 for(const rib of root.getObjectsByProperty('name','arm-rib')){
  const sign=Math.sign(world(rib).z-world(arm).z),d=vec(0,0,-sign)
  const contact=sign>0?box(rib).min.z:box(rib).max.z
  const points=rib.geometry.attributes.position
  for(let i=0;i<points.count;i++){
   const p=vec().fromBufferAttribute(points,i).applyMatrix4(rib.matrixWorld)
   if(Math.abs(p.z-contact)>1e-7)continue
   const q=p.clone().addScaledVector(d,-.08)
   near('镜臂双面饰条',hit(arm,q,d).z-p.z)
  }
 }
 const center=world(shaft)
 for(const bearing of root.getObjectsByProperty('name','focus-bearing')){
  const direction=Math.sign(world(bearing).z-center.z)
  near('轴套与镜臂',direction>0?box(bearing).min.z-box(arm).max.z:box(arm).min.z-box(bearing).max.z)
  near('轴端与轴套',direction>0?box(bearing).max.z-box(shaft).max.z:box(bearing).min.z-box(shaft).min.z)
 }
 // Probe both bearings and the hole in the arm, from inside each bore
 // and from the outside of the steel shaft, at matching angles.
 for(const z of [-.347,-.27,0,.27,.347]){
  const p=center.clone().add(vec(0,0,z))
  const wall=Math.abs(z)<.31?arm:root.getObjectsByProperty('name','focus-bearing').find(b=>Math.abs(world(b).z-p.z)<.01)
  for(let i=0;i<96;i++){
   const a=2*Math.PI*(i+.37)/96,d=vec(Math.cos(a),Math.sin(a),0)
   const inside=hit(wall,p,d)
   const outside=hit(shaft,p.clone().addScaledVector(d,.2),d.clone().negate())
   const gap=inside.distanceTo(p)-outside.distanceTo(p)
   minGap=Math.min(minGap,gap)
   assert(gap>.002&&gap<.005)
  }
 }
 const shell=get('microscope-shell'),eye=get('eyepiece')
 const cradle=shell.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
 const tube=shell.children.find(o=>o.geometry?.type==='BufferGeometry')
 const stripe=shell.children.find(o=>o.geometry?.parameters?.radiusTop===.374)
 near('接座与上托',box(cradle).min.z-box(bridge).max.z)
 near('镜筒与目镜',box(tube).max.y-box(eye).min.y)
 for(const y of [1.05,1.265,1.39])for(let i=-24;i<24;i++){
  const a=(i+.5)*Math.PI/48,d=vec(Math.sin(a),0,-Math.cos(a))
  const p=vec(world(cradle).x,y,0),q=p.clone().addScaledVector(d,.45)
  near('镜筒弧面',hit(cradle,p,d).distanceTo(hit(y===1.265?stripe:tube,q,d.clone().negate())))
 }
}

const saved=globalThis.document
const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
try{
 for(const [index,mag] of [4,10,40].entries())for(const spacing of [50,100,150,200])for(const shift of [-100,0,100]){
  const k=makeKit(),values=[index,spacing,shift],model=microscope.build(k,values)
  const get=n=>k.root.getObjectByName(n)
  const [diameter,power,ticks]=microscope.measure(values).map(m=>m.value)
  near('标尺换算',ticks*spacing-18000/mag)
  near('总倍率',power-10*mag)
  for(const view of [0,1,2,3]){
   model.setView(view)
   for(const t of [0,.42,1.17,3.85,0]){
    model.update(t)
    k.root.updateMatrixWorld(true)
    const pieces=assemblies(k.root)
    const part=name=>pieces.find(p=>p.name===name)
    counts[view]=pieces.length
    assert.equal(pieces.length,[12,11,12,11][view])
    assert(pieces.every(p=>p.note?.length>=20&&p.name!=='其余结构'&&p.diameter>0))
    const cost=pieces.reduce((sum,p)=>sum+p.body.children.reduce((s,o)=>s+(o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1),0),0)
    calls[view]=Math.max(calls[view],cost)
    assert(part('目镜').note.includes(power+' 倍'))
    assert(part('测微标尺玻片').note.includes(spacing+' μm'))
    assert(part('工作物镜').note.includes(mag+'×'))
    assert.equal(part('备用物镜').body.children.filter(o=>o.material.map).length,2)
    if(view===3){
     const lights=part('透射光源').body.children
     assert(lights.some(o=>o.name==='transmission-beams'))
     assert.equal(lights.filter(o=>o.geometry.type==='SphereGeometry').length,7)
    }else{
     const light=part('工作物镜').body.getObjectByName('objective-light')
     near('物镜光点跟随',vec().setFromMatrixPosition(light.matrix).distanceTo(world(get('objective-light'))))
    }
    const scope=part('圆形视野')
    assert.equal(!!scope,view===0||view===2)
    if(scope){
     const marker=scope.body.getObjectByName('field-probe')
     const p=vec().setFromMatrixPosition(marker.matrix).sub(world(get('ocular-field')))
     near('倒像横移',p.x+2*1.115*shift*mag/18000)
     near('零点追踪',p.y-.573*Math.cos(2.2*t))
     assert(scope.note.includes(diameter+' mm')&&scope.note.includes(ticks+' 格'))
    }
    if(!scenes&&!view&&!frames)checkFrame(get,k.root)
    frames++
   }
  }
  dispose(k.root)
  scenes++
 }
 assert(Math.max(...calls)<=83)
 console.log({scenes,frames,counts,calls,minGap,errors})
}finally{
 if(saved===undefined)delete globalThis.document
 else globalThis.document=saved
}
