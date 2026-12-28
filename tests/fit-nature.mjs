import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {natureModels} from '../src/nature-models.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const xyz=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const restore=geometryCanvas(),costs={}
let scenes=0,frames=0,ringGap=Infinity
function inspect(id,values,s){
 const k=makeKit(),parts={},helpers=[]
 try{
  natureModels[id](k,values,s)
  let meshes=0,triangles=0
  k.root.traverse(o=>{
   const p=o.userData.assembly
   if(p){
    assert(p.note&&p.name)
    ;(parts[p.name]??=[]).push(o)
   }
   if(o.userData.helper)helpers.push(o)
   if(!o.isMesh)return
   assert(o.material.isMaterial)
   meshes++
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
  })
  if(!costs[id]||triangles>costs[id].triangles)costs[id]={meshes,triangles}
  const [a,b]=values
  const framesAt=[0,.125,.25,.375,.4999,.5,.75,.875,1,.125]
  if(id==='lens'){
   const [glass,frame,...edging]=parts['凸透镜和镜框'][0].children
   const profile=o=>o.geometry.parameters.points
   const outer=Math.max(...profile(glass).map(p=>p.x))
   near(outer,Math.min(...profile(frame).map(p=>p.x)))
   near(profile(glass)[0].y,-.177)
   near(profile(glass).at(-1).y,.177)
   for(const p of profile(glass)){
    const q=profile(glass).find(v=>v.x===p.x&&v.y>0)
    near(Math.abs(p.y),q.y)
   }
   assert.equal(edging.length,2)
   const bench=parts['带刻度的光具座'][0]
   const marks=bench.children.find(o=>o.isInstancedMesh)
   const coords=[[],[]]
   for(let j=0;j<marks.count;j++){
    const m=new T.Matrix4()
    marks.getMatrixAt(j,m)
    const p=xyz().setFromMatrixPosition(m)
    coords[p.z>0?1:0].push(p.x)
    near(Math.abs(p.z)-m.elements[10]/2,.335)
   }
   for(const xs of coords){
    assert.equal(xs.length,61)
    xs.forEach((x,j)=>near(x,(j-30)/10))
   }
   const ptr=bench.children.filter(o=>o.geometry?.type==='ExtrudeGeometry')
   assert.equal(ptr.length,4)
   for(const p of ptr)near(p.position.x,p.position.x<0?-a/10:a/(a-10))
   assert.equal(k.controls.size,9)
   for(const [o,c] of k.controls)if(c.project)assert.equal(c.project(-a/10)[0],a)
   else near(o.position.x,-c.value/10)
   assert(box(bench.children.at(-1)).max.y>=box(frame).min.y)
   assert.equal(helpers.length,2)
   framesAt.push((a-10)/a)
  }else if(id==='magnets'){
   assert.equal(k.controls.size,2)
   const stand=parts['磁棒支架'][0]
   for(const [i,bar] of [...k.controls.keys()].entries()){
    assert.equal(k.controls.get(bar).value,3-values[i])
    const halves=bar.children.filter(c=>c.geometry.type==='BufferGeometry')
    near(box(halves[0]).max.x,box(halves[1]).min.x)
    const inner=halves[1-i]
    assert.equal(inner.material.color.getHex(),values[i]===1?0xff2353:0x0b72fd)
    const support=stand.children.find(c=>c.position.x===bar.position.x&&c.position.z===0)
    near(box(support).max.y,box(inner).min.y)
    for(const side of [-1,1]){
     const gate=stand.children.find(c=>c.position.x===bar.position.x&&Math.sign(c.position.z)===side)
     near(side>0?box(gate).min.z-box(inner).max.z:box(inner).min.z-box(gate).max.z,.005)
     const signs=bar.children.filter(o=>o.geometry.type==='ExtrudeGeometry'&&Math.sign(o.position.z)===side)
     assert.equal(signs.length,2)
     for(const sign of signs){
      near(side>0?box(sign).min.z:box(sign).max.z,side*.455)
      near(Math.cos(sign.rotation.y),side)
     }
    }
   }
  }else{
   assert.equal(k.controls.size,8)
   for(const [p,c] of k.controls)near(p.position.x,-2.58+.811*(c.value-1))
   const [earth]=parts['地球']
   const shell=earth.children.find(o=>o.geometry?.type==='SphereGeometry')
   for(const wire of earth.children.filter(o=>o.geometry.type==='TorusGeometry')){
    const {radius,tube}=wire.geometry.parameters
    const h=Math.hypot(radius,wire.position.y)
    assert(h-tube>earth.geometry.parameters.radius)
    assert(h+tube<shell.geometry.parameters.radius)
   }
  }
  const replay=[]
  for(const t of framesAt){
   k.ticks.forEach(f=>f(t))
   k.root.updateMatrixWorld(true)
   const now=[]
   k.root.traverse(o=>{assert(o.matrixWorld.elements.every(Number.isFinite));now.push(...o.matrixWorld.elements)})
   if(t===.125){
    if(!replay.length)replay.push(...now)
    else assert.deepEqual(now,replay)
   }
   if(id==='lens'){
    const u=a/10,v=u/(u-1),x=-u+t*(u+v)
    for(const [i,dot] of helpers.entries()){
     near(dot.position.x,x)
     near(dot.position.y,i?-.64*x/u:x<0?.64:.64*(1-x))
     near(dot.position.z,0)
    }
   }else if(id==='magnets'){
    for(const [i,dot] of helpers.entries()){
     const s=i?1:-1,force=s*(a===b?1:-1)
     near(dot.position.x,s*1.89+force*(1.22*(t===1?1:2*t%1)-.61))
    }
   }else if(a===6){
    const front=parts['放大图 · 土星'][0]
    const ring=front.children[0],normal=xyz(0,0,1).transformDirection(ring.matrixWorld)
    near(Math.abs(normal.dot(xyz(0,1).transformDirection(front.matrixWorld))),1)
    const [sat]=parts['土星'],wire=helpers.find(o=>o.geometry?.type==='TorusGeometry'&&o.geometry.parameters.radius===.34)
    const vertices=sat.children[0].geometry.attributes.position
    const inv=wire.matrixWorld.clone().invert()
    for(let j=0;j<vertices.count;j++){
     const p=xyz().fromBufferAttribute(vertices,j).applyMatrix4(sat.children[0].matrixWorld).applyMatrix4(inv)
     ringGap=Math.min(ringGap,Math.hypot(p.z,Math.hypot(p.x,p.y)-.34)-.014)
    }
    assert(ringGap>0)
   }
   frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
try{
 for(let step=0;step<4;step++){
  for(let j=1;j<=8;j++)inspect('planets',[j],step)
  for(let u=15;u<=30;u++)inspect('lens',[u],step)
  for(const a of [1,2])for(const b of [1,2])inspect('magnets',[a,b],step)
 }
 console.log({scenes,frames,ringGap,costs})
}finally{restore()}
