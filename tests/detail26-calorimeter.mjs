import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../src/calorimeter.js'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const [cal]=experiments,prior=globalThis.document
function canvas(){
 const text=[]
 const ctx=new Proxy({fillText:s=>text.push(String(s))},{get:(o,k)=>o[k]??(()=>{})})
 return {text,getContext:()=>ctx}
}
const vec=(...args)=>new T.Vector3(...args)
const box=o=>new T.Box3().setFromObject(o,true)
const at=o=>o.getWorldPosition(vec())
const labels=o=>o.material?.map?.image.text??[]
const names=['热水质量旋钮','冷水质量旋钮','热水初温旋钮','热容旋钮']
const stats={layouts:0,frames:0,groups:0,contacts:0,worst:0,peak:0}
function contact(a,b){
 const gap=Math.abs(a-b)
 assert(gap<1e-6,a+' / '+b)
 stats.worst=Math.max(stats.worst,gap)
 stats.contacts++
}
function jacket(get){
 const base=get('cup-floor'),lining=get('cup-liner'),shell=get('cup-shell')
 const layer=get('cup-insulation'),pad=get('cup-underlay')
 contact(box(pad).max.y,box(base).min.y)
 contact(box(base).max.y,box(lining).min.y)
 for(let j=0;j<96;j++){
  const a=-.43+(Math.PI+.86)*(j+.37)/96
  const out=vec(Math.cos(a),0,-Math.sin(a))
  for(const y of [-1.33,-.75,.927]){
   const centre=at(layer).setY(y)
   function hit(o,inside){
    const start=inside?centre:centre.clone().addScaledVector(out,1.25)
    const [front]=new T.Raycaster(start,inside?out:out.clone().negate()).intersectObject(o,false)
    assert(front,'剖面未闭合 '+o.name)
    return front.point.distanceTo(centre)
   }
   contact(hit(y< -1.3?base:lining,false),hit(layer,true))
   contact(hit(layer,false),hit(shell,true))
  }
 }
 const lid=get('cup-lid').parent
 const seals=lid.children.find(o=>o.material?.color.getHex()===0xe8ad54)
 contact(box(seals).min.y,Math.max(...lid.getObjectsByProperty('name','cup-lid').map(o=>box(o).max.y)))
}
function panel(k,get,values){
 const body=box(get('recorder-case')),face=box(get('recorder-face'))
 const rear=box(get('recorder-rear')),plate=box(get('recorder-plate'))
 contact(body.max.z,face.min.z)
 contact(body.min.z,rear.max.z)
 contact(rear.min.z,plate.max.z)
 contact(box(get('equilibrium-reading')).min.z,face.max.z)
 contact(box(get('heat-balance').parent).min.z,face.max.z)
 assert.equal(k.controls.size,4)
 for(const [control,{index,value}] of k.controls){
  const p=cal.params[index]
  assert.equal(value,values[index]===p.max?p.min:values[index]+p.step)
  const ray=new T.Raycaster(at(control).setZ(2),vec(0,0,-1))
  let node=ray.intersectObject(k.root,true)[0].object
  while(node&&!k.controls.has(node))node=node.parent
  assert(node===control,'旋钮点选被遮挡')
  contact(box(control).min.z,face.max.z)
 }
}
function inspect(values){
 const k=makeKit(),get=name=>k.root.getObjectByName(name)
 try{
  cal.build(k,values)
  k.root.updateMatrixWorld(true)
  jacket(get)
  panel(k,get,values)
  let calls=0
  k.root.traverseVisible(o=>{
   if(o.isMesh)calls+=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
  })
  stats.peak=Math.max(stats.peak,calls)
  const reading=cal.measure(values)[0].value.toFixed(2)
  for(const t of [0,.24,.63,1.41,2*Math.PI/2.8,0]){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   const sheet=new AssemblySheet(k.root)
   try{
    const pieces=new Map(sheet.list.map(o=>[o.name,o]))
    assert.equal(pieces.size,15)
    for(const item of pieces.values())assert(item.note&&item.diameter>0&&item.name!=='其余结构')
    const nodes=name=>pieces.get(name).body.children
    assert(nodes('保温层').some(o=>o.name==='cup-insulation'))
    assert(nodes('量热器外壳').some(o=>o.name==='cup-shell'))
    assert(nodes('温度探头').some(o=>o.name==='sensor-tip'))
    assert(nodes('温度表盘').flatMap(labels).includes('每小格 1 ℃'))
    assert(pieces.get('温度表盘').note.includes(reading))
    assert(nodes('量热记录仪').flatMap(labels).includes(reading))
    assert(nodes('热量分配屏').some(o=>o.name==='heat-balance'))
    for(const [j,name] of names.entries()){
     const texts=nodes(name).flatMap(labels)
     assert.equal(texts.length,2)
     assert(texts.includes(values[j]+' '+cal.params[j].unit))
    }
    const crank=nodes('搅拌器').find(o=>o.name==='stir-crank')
    assert(crank.matrix.equals(get('stir-crank').matrixWorld))
    assert(box(get('mixed-water')).containsBox(box(get('sensor-tip'))))
    stats.groups+=pieces.size
    stats.frames++
   }finally{sheet.dispose()}
  }
  stats.layouts++
 }finally{dispose(k.root)}
}
try{
 globalThis.document={createElement:canvas}
 for(const p of cal.presets)inspect(p.values)
 for(const hot of [50,200])for(const cold of [50,200])for(const start of [40,90])for(const cap of [0,200]){
  inspect([hot,cold,start,cap])
 }
 console.log(cal.id,stats)
}finally{
 if(prior===undefined)delete globalThis.document
 else globalThis.document=prior
}
