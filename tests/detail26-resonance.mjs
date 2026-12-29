import assert from 'node:assert/strict'
import * as T from 'three'
import {resonance} from '../src/apparatus-resonance.js'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'

const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const groups=['底座与立柱','管夹与支臂','共鸣管','水柱与水面','管口标尺','声源外壳',
 '振膜与悬边','信号导线与插头','调水阀与弯管','空气柱与波节','频率与共鸣控制器','纵向位移图']
const v=(...a)=>new T.Vector3(...a),pos=o=>o.getWorldPosition(v())
const ray=new T.Raycaster(),up=v(0,1,0),front=v(0,0,1)
const error={clamp:0,valve:0,back:0,flex:0}
let probes=0,frames=0
function hit(mesh,from,direction){
 ray.set(from,direction)
 const point=ray.intersectObject(mesh,false)[0]?.point
 assert(point,'missed '+mesh.name+' '+from.toArray())
 return point
}
// Cast out of a bore or towards a saddle and back onto the mating piece.
function joint(key,a,b,origin,direction,distance){
 const p=hit(a,origin,direction)
 const q=hit(b,origin.clone().addScaledVector(direction,distance),direction.clone().negate())
 error[key]=Math.max(error[key],p.distanceTo(q))
 probes++
}
function hardware(get,all){
 const glass=get('tube').children.find(o=>o.geometry?.parameters.radiusTop===.228)
 for(const [i,band] of all('band').entries()){
  const liner=all('liner')[i],arm=all('arm')[i]
  for(let j=0;j<56;j++){
   const a=(j+.39)*Math.PI/28,d=v(-Math.sin(a),0,-Math.cos(a))
   joint('clamp',liner,glass,pos(band),d,.4)
   joint('clamp',band,liner,pos(band),d,.4)
   if(j<8)joint('clamp',arm,band,pos(band),d,.4)
  }
 }
 const barrel=get('barrel'),p=pos(barrel)
 for(let j=-4;j<4;j++){
  const a=(j+.41)*Math.PI/24
  joint('valve',get('inlet'),barrel,p,v(-Math.cos(a),Math.sin(a),0),.24)
  joint('valve',get('valve-seat'),barrel,p,v(Math.sin(a),-Math.cos(a),0),.24)
 }
 const panel=get('control'),body=panel.children[0],back=panel.children[1].children[0]
 for(const dx of [-.57,0,.57])for(const dy of [-.51,.51]){
  joint('back',body,back,pos(back).add(v(dx,dy,0)),front,.19)
 }
 const feet=panel.children.filter(o=>o.isMesh&&o.position.y<-1.9)
 assert.equal(feet.length,2)
 for(const foot of feet)for(const x of [-.08,.08])for(const z of [-.125,.125]){
  joint('back',body,foot,pos(foot).add(v(x,0,z)),up,.42)
 }
 const wires=get('wires'),jacks=wires.children.find(o=>o.material?.color.getHexString()==='bdd3e4')
 for(const lead of wires.children.filter(o=>o.geometry?.type==='TubeGeometry')){
  const p=lead.localToWorld(lead.geometry.parameters.path.getPointAt(1))
  joint('back',body,jacks,p.add(v(.034,.003,-.05)),front,.24)
 }
}
function surround(get){
 const cone=get('membrane'),edge=get('surround')
 const frame=get('source').children.find(o=>o.material?.color.getHexString()==='eda948')
 for(let i=0;i<12;i++){
  const a=(i+.22)*Math.PI/6
  const p=pos(cone).add(v(.179*Math.sin(a),-.025,.179*Math.cos(a)))
  joint('flex',edge,cone,p,up,.12)
  joint('flex',frame,edge,p,up,.12)
 }
}
const cases=[[450,2,360],[850,0,320],[500,1,340],[625,0,355],[725,2,330]]
for(const input of cases){
 const k=makeKit(),lab=resonance.build(k,input)
 try{
  const get=name=>k.root.getObjectByName('resonance-'+name)
  const all=name=>k.root.getObjectsByProperty('name','resonance-'+name)
  const tick=t=>{lab.update(t*1250/input[0]);k.root.updateMatrixWorld(true);frames++}
  const snapshot=()=>{
   const a=[]
   k.root.traverse(o=>a.push(o.visible,...o.matrixWorld.elements))
   return a
  }
  tick(.125)
  const initial=snapshot()
  const list=assemblies(k.root)
  assert.deepEqual(list.map(p=>p.name).sort(),[...groups].sort())
  assert(list.every(p=>p.note.length>25&&p.diameter>0&&p.body.children.length))
  const parts=title=>list.find(p=>p.name===title).body.children
  const names=title=>parts(title).map(o=>o.name)
  assert(names('振膜与悬边').includes('resonance-surround'))
  assert(names('水柱与水面').includes('resonance-level'))
  assert.equal(names('空气柱与波节').filter(n=>n.startsWith('resonance-node-')).length,input[1]+1)
  assert.equal(names('纵向位移图').filter(n=>n.startsWith('resonance-dot-')).length,31)
  assert.equal(parts('纵向位移图').filter(o=>o.material.map).length,6)
  assert.equal(k.controls.size,3)
  hardware(get,all)
  for(const view of [2,3,1,0]){
   lab.setView(view)
   assert.equal(assemblies(k.root).length,view===2?11:12)
   for(const t of [0,.25,.75,1,.125]){
    tick(t)
    surround(get)
    assert(Math.abs(pos(get('level')).y-pos(get('index')).y)<1e-7)
   }
  }
  assert.deepEqual(snapshot(),initial)
 }finally{dispose(k.root)}
}
console.log({groups:groups.length,cases:cases.length,frames,probes,error})
for(const [name,value] of Object.entries(error))assert(value<2e-7,name+' '+value)
