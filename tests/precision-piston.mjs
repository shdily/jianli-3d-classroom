import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {experiments} from '../src/phenomena.js'
import {assemblies} from '../src/bench-assembly.js'

const original=globalThis.document
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
const vec=(...p)=>new T.Vector3(...p),bounds=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<3e-7,a+' vs '+b)
const hits=(node,p,d)=>new T.Raycaster(p,d).intersectObject(node,true)
let frames=0,models=0,radial=Infinity,axial=Infinity,gripGap=Infinity,bladeGap=Infinity
function scene(id,args,check){
 const k=makeKit(),{root}=k
 try{
  experiments.find(exp=>exp.id===id).build(k,args)
  const get=name=>root.getObjectByName(name)
  function tick(t){
   k.ticks.forEach(fn=>fn(t))
   root.updateMatrixWorld(true)
   frames++
  }
  function state(){
   const m=[]
   root.traverse(o=>{
    m.push(...o.matrixWorld.elements)
    if(o.isInstancedMesh)m.push(...o.instanceMatrix.array)
   })
   return m
  }
  tick(0)
  const start=state(),parts=assemblies(root)
  assert.equal(parts.length,id==='gas-piston'?13:15)
  assert(parts.every(p=>p.note&&p.name!=='其余结构'&&p.diameter>0))
  tick(.41);const mid=state()
  check({get,tick,root})
  tick(.41);assert.deepEqual(state(),mid)
  tick(0);assert.deepEqual(state(),start)
  models++
 }finally{dispose(root)}
}
try{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 for(let volume=80;volume<=220;volume+=5){
  scene('gas-piston',[volume,volume%10?400:240],({get,tick,root})=>{
   const wall=get('gas-barrel'),head=get('gas-piston-head'),lid=get('gas-lid'),port=get('gas-port')
   const x=wall.parent.position.x,top=bounds(lid).min.y
   const shell=bounds(wall)
   near(shell.max.y,top)
   near(shell.min.y+volume*.0128,head.position.y)
   const bands=root.getObjectsByProperty('name','gas-end-band')
   assert.equal(bands.length,2)
   const foot=wall.parent.children.find(o=>o.geometry?.parameters?.radiusTop===.856)
   for(const [j,band] of bands.entries()){
    const y=j?1.627:-1.276,plate=j?lid:foot,vertical=vec(0,j?1:-1,0)
    const support=vec(x+.784,y,0)
    const seat=hits(band,support.clone().addScaledVector(vertical,.14),vertical.clone().negate())[0]
    near(seat.point.y,hits(plate,support,vertical)[0].point.y)
    // Offset rays from shared edges to probe the facets behind the outer bead.
    const n=volume===220?256:16
    for(let i=0;i<n;i++){
     const a=(i+.25)*2*Math.PI/n,d=vec(Math.cos(a),0,Math.sin(a)),p=vec(x,y,0)
     const glass=Math.max(...hits(wall,p,d).map(h=>h.distance))
     const clearance=hits(band,p,d)[0].distance-glass
     assert(clearance>.00099&&clearance<.002,'金属箍与玻璃缸壁间隙 '+clearance)
    }
   }
   // The pressure fitting can be inspected separately. Ray through the
   // thickness of the glass, midway between the two ends of the bore.
   for(let i=0;i<24;i++){
    const angle=(i+.5)*Math.PI/12,d=vec(0,-Math.cos(angle),Math.sin(angle))
    const p=vec(x+.7585,port.position.y,0)
    const [bore]=hits(wall,p,d)
    assert(bore,'气缸侧孔缺少孔壁')
    near(bore.distance,.065*Math.cos(Math.PI/24))
    const [fitting]=hits(port,p.clone().addScaledVector(d,.074),d.clone().negate())
    near(bore.distance-fitting.point.distanceTo(p),.001*Math.cos(Math.PI/24))
   }
   const parts=head.children.filter(o=>o.geometry.type==='CylinderGeometry')
   const maxR=Math.max(...parts.map(o=>o.geometry.parameters.radiusTop))
   for(const o of parts)if(o.geometry.parameters.radiusTop>.278)axial=Math.min(axial,top-bounds(o).max.y)
   assert(bounds(get('gas-guide')).min.y>bounds(head).max.y+.019)
   assert.equal(hits(wall,vec(x,2,.05),vec(0,-1,0)).length,0)
   for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/32,c=Math.cos(a),s=Math.sin(a)
    const p=vec(x,head.position.y+.155,0)
    radial=Math.min(radial,hits(wall,p,vec(c,0,s))[0].distance-maxR)
    const hole=(node,r)=>hits(node,vec(x,port.position.y+c*r,s*r),vec(1,0,0)).length
    assert(!hole(wall,.05)&&!hole(port,.033)&&hole(port,.05)&&hole(wall,.07))
   }
   const dots=root.getObjectByProperty('isInstancedMesh',true),m=new T.Matrix4(),p=vec()
   const r=dots.geometry.parameters.radius
   for(const t of [0,.37,1.7,4.71,9]){
    tick(t)
    for(let i=0;i<dots.count;i++){
     dots.getMatrixAt(i,m);p.setFromMatrixPosition(m)
     assert(p.y-r>shell.min.y&&p.y+r<head.position.y&&Math.hypot(p.x,p.z)+r<.738)
    }
   }
  })
 }
 for(const mass of [50,125,200]){
  scene('thermal-calorimeter',[mass,mass,90,200],({get,root,tick})=>{
   const water=bounds(get('mixed-water')),top=get('cup-waterline'),window=get('cup-window')
   const center=water.getCenter(vec())
   near(bounds(top).max.y,water.max.y)
   for(const sign of [-1,1]){
    // The old opening left a strip of air along each vertical reveal.
    const d=vec(Math.sin(1.138)*sign,0,Math.cos(1.138))
    const point=center.clone().addScaledVector(d,1.2)
    assert(hits(window,point,d.negate()).length>0)
   }
   const bushings=root.getObjectsByProperty('name','cup-bushing')
   for(const [i,name] of ['stir-shaft','sensor'].entries()){
    const shaft=get(name),r=shaft.geometry.parameters.radiusTop
    const down=(node,off)=>hits(node,shaft.getWorldPosition(vec()).setY(2).add(vec(off,0,0)),vec(0,-1,0))
    assert(!down(top,r).length&&down(top,r+.005).length)
    assert(!down(bushings[i],r+.003).length&&down(bushings[i],r+.019).length)
   }
   const face=bounds(get('temperature-dial')),tip=bounds(get('sensor-tip'))
   assert(bounds(get('sensor-socket')).intersectsBox(face))
   const blades=root.getObjectsByProperty('name','stir-blade')
   for(let i=0;i<=96;i++){
    tick(i*Math.PI*2/(96*2.8))
    gripGap=Math.min(gripGap,face.min.x-bounds(get('stir-grip')).max.x)
    for(const blade of blades){
     const b=bounds(blade)
     bladeGap=Math.min(bladeGap,b.min.y-water.min.y,water.max.y-b.max.y,tip.min.x-b.max.x)
     const attr=blade.geometry.attributes.position,p=vec()
     for(let j=0;j<attr.count;j++){
      p.fromBufferAttribute(attr,j).applyMatrix4(blade.matrixWorld)
      bladeGap=Math.min(bladeGap,.87-Math.hypot(p.x-center.x,p.z-center.z))
     }
    }
   }
  })
 }
 assert(radial>.002&&axial>.0014&&gripGap>.014&&bladeGap>.05)
 console.log('gas-piston thermal-calorimeter passed',{models,frames,radial,axial,gripGap,bladeGap})
}finally{if(original)globalThis.document=original;else delete globalThis.document}
