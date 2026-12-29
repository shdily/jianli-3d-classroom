import assert from 'node:assert/strict'
import * as T from 'three'
import {lab as pipes} from '../src/free/pipes.js'
import {lab as beats} from '../src/free/beatsbench.js'
import {dispose} from '../src/primitives.js'

const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const v=(...args)=>new T.Vector3(...args),ray=new T.Raycaster()
const pos=o=>o.getWorldPosition(v()),box=o=>new T.Box3().setFromObject(o,true)
const errors={blank:0,tick:0,seat:0,grip:0,air:0}
let probes=0,labelGap=Infinity
function measure(key,delta){
 errors[key]=Math.max(errors[key],Math.abs(delta))
 probes++
}
// Hit the actual triangles, not the picking callback that maps a merged
// surface to its original control.
function hit(target,origin,direction){
 const found=[]
 ray.set(origin,direction)
 for(const o of [].concat(target))T.Mesh.prototype.raycast.call(o,ray,found)
 assert(found.length,'missed '+[].concat(target).map(o=>o.name))
 return found.sort((a,b)=>a.distance-b.distance)[0].point
}
function scene(lab,values,run){
 const model=lab.create(values),{root}=model
 try{
  root.updateMatrixWorld(true)
  run(model,name=>root.getObjectByName(name))
 }finally{dispose(root)}
}
scene(pipes,[7,0,5,0,1,1,3],({root},get)=>{
 const batches=root.getObjectsByProperty('name','管架与管口装饰')
 assert(batches.length>0)
 for(const i of [1,3]){
  const slot=get('slot-'+i),saddle=get('管托'+i),support=get('空位按钮支座'+i)
  const cast=support.layers.isEnabled(0)?support:batches.filter(b=>b.material===support.material)
  for(let j=-7;j<=7;j++){
   const p=slot.localToWorld(v(.01*j,-.778,0))
   const seat=hit(saddle,p,v(0,0,-1))
   // Start just behind the saddle but ahead of the horizontal beam.
   const face=hit(cast,p.clone().add(v(0,0,-.51)),v(0,0,1))
   measure('blank',seat.z-face.z)
  }
 }
 for(const [i,n] of [[0,9],[4,3]]){
  const pipe=get('pipe-'+i)
  const wall=pipe.children.find(o=>o.geometry?.type==='LatheGeometry')
  const ticks=pipe.children.find(o=>o.material?.color.getHexString()==='ffedc9')
  const paint=ticks.layers.isEnabled(0)?ticks:batches.filter(b=>b.material===ticks.material)
  for(let j=1;j<=n;j++)for(const a of [2.2,3.4,4.75]){
   const angle=a*Math.PI/32,d=v(Math.sin(angle),0,Math.cos(angle))
   const p=pipe.localToWorld(v(0,-j*.35,0))
   const wallPoint=hit(wall,p.clone().addScaledVector(d,.6),d.clone().negate())
   const back=hit(paint,p,d)
   measure('tick',wallPoint.distanceTo(back))
  }
 }
})
for(const closed of [0,1])scene(pipes,[7,6,5,3,1,closed,1],({root,update},get)=>{
 const instances=get('空气柱标记'),air=get('air')
 assert.equal(instances.count,air.children.length)
 for(const t of [0,.27,.56,1.01,4,.27,0]){
  update(t)
  root.updateMatrixWorld(true)
  for(const [i,row] of air.children.entries()){
   const m=new T.Matrix4(),c=new T.Color()
   instances.getMatrixAt(i,m);instances.getColorAt(i,c)
   const source=row.children[0]
   assert.equal(source.geometry,instances.geometry)
   assert.equal(c.getHex(),source.material.color.getHex())
   measure('air',v().setFromMatrixPosition(m.premultiply(instances.matrixWorld)).distanceTo(pos(source)))
  }
 }
})

for(let i=0;i<10;i++)scene(beats,[i,9-i,i%5,(i+2)%5,i%8,(i+4)%8],({root},get)=>{
 const merged=root.getObjectsByProperty('name','机箱与控制台')
 assert(merged.length)
 const grip=get('调频握块'),post=get('手柄支柱'),seat=get('调频滑座'),collar=get('手柄套环')
 const surface=o=>o.layers.isEnabled(0)?o:merged.filter(b=>b.material===o.material)
 for(const [key,base,shaft,side] of [['seat',seat,post,-1],['grip',grip,collar,1]]){
  const p=shaft.geometry.attributes.position
  for(let j=0;j<p.count;j++){
   if(p.getY(j)*side<=0)continue
   const pt=shaft.localToWorld(v().fromBufferAttribute(p,j))
   const q=pt.clone().add(v(0,0,-side*.011))
   measure(key,pt.z-hit(surface(base),q,v(0,0,side)).z)
  }
 }
 for(let j=0;j<6;j++){
  const dot=get('指示点'+j)
  const text=dot.parent.children.find(o=>o.material?.map&&o.position.z>.22)
  const p=pos(dot).setZ(pos(text).z)
  labelGap=Math.min(labelGap,box(text).distanceToPoint(p)-dot.geometry.parameters.radiusTop)
 }
})
console.log({probes,errors,labelGap})
for(const [name,error] of Object.entries(errors))assert(error<3e-7,name+' '+error)
assert(labelGap>.002&&Number.isFinite(labelGap))
