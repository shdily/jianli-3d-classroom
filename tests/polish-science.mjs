// node tests/polish-science.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {scienceModels} from '../src/science-models.js'
import {catalog} from '../src/courses.js'

const V=T.Vector3,box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
const points=(o,m=o.matrixWorld)=>{
 const a=o.geometry.attributes.position
 return Array.from({length:a.count},(_,i)=>new V().fromBufferAttribute(a,i).applyMatrix4(m))
}
const instances=o=>Array.from({length:o.count},(_,i)=>{
 const m=new T.Matrix4();o.getMatrixAt(i,m)
 return new V().setFromMatrixPosition(m)
})
const ids=['reflection','refraction','buoyancy','plant','animal','lungs','water','co2','conserve']
let frames=0,scenes=0
const gap={scale:Infinity,ripple:Infinity,wall:Infinity,end:Infinity,sleeve:Infinity}
function sample(id,value,step){
 const k=makeKit()
 k.glow=(p,c,s,parent)=>k.group(p,parent)
 scienceModels[id](k,[value],step)
 const all=[];k.root.traverse(o=>all.push(o))
 const part=name=>all.filter(o=>o.userData.assembly?.name===name)
 const get=name=>k.root.getObjectByName(name)
 const tick=t=>{k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true);frames++}
 const snapshot=()=>all.flatMap(o=>[...o.matrixWorld.elements,o.material?.opacity,o.material?.uniforms?.emphasis?.value])
 tick(0);const start=snapshot()
 let motion
 if(id==='reflection'||id==='refraction'){
  const water=id==='refraction',plane=part(water?'水体':'平面镜')[0]
  near(box(plane).min.y,box(part(water?'水槽底座':'镜座与边框')[0]).max.y)
  const dot=part('光路示踪点')[0]
  const scale=part('角度刻度').find(o=>o.isInstancedMesh)
  gap.scale=Math.min(gap.scale,-dot.children[0].geometry.parameters.radius-box(scale).max.z)
  const segments=[.024,.025].map(r=>{
   const ray=all.find(o=>o.geometry?.parameters.radiusTop===r),h=ray.geometry.parameters.height/2
   return new T.Line3(...[-h,h].map(y=>new V(0,y,0).applyMatrix4(ray.matrixWorld)))
  })
  near(segments[0].end.y,box(plane).max.y)
  near(segments[0].end.distanceTo(segments[1].start),0)
  motion=()=>near(Math.min(...segments.map(l=>l.closestPointToPoint(dot.position,true,new V()).distanceTo(dot.position))),0)
 }else if(id==='buoyancy'){
  const fluid=points(part('排水后的水体')[0].children[0])
  let volume=0
  for(let i=0;i<fluid.length;i+=3)volume+=fluid[i].dot(new V().crossVectors(fluid[i+1],fluid[i+2]))/6
  near(volume,5.28*2.49*1.815-2.602*1.602*1.75*value/1000)
  if(step===1||step===2){
   const g=box(part('方块的重力')[0]),f=box(part('水的浮力')[0])
   assert.ok(g.min.z>.8&&g.max.z<f.min.z&&f.max.z<1.239)
   near(g.max.y-g.min.y,f.max.y-f.min.y)
  }
  const ripple=all.find(o=>o.userData.helper)
  motion=()=>{for(const p of points(ripple)){
   assert.ok(p.y>0&&Math.abs(p.z)<1.22)
   gap.ripple=Math.min(gap.ripple,Math.max(Math.abs(p.x)-1.3,Math.abs(p.z)-.8))
  }}
 }else if(id==='plant'||id==='animal'){
  for(const m of all.filter(o=>o.name==='mitochondrion')){
   const [outer,fold,inner]=m.children
   const radius=points(fold,fold.matrix).map(p=>p.divide(inner.scale).length())
   assert.ok(Math.max(...radius)>1&&Math.min(...radius)<.8)
   assert.ok(inner.scale.x<outer.scale.x)
  }
  if(id==='plant'){
   const stacks=instances(get('thylakoids')),links=instances(part('叶绿体基质片层')[0])
   assert.equal(links.length,14)
   for(const p of links)assert.equal(stacks.filter(q=>p.distanceTo(q)<.1).length,2)
  }else{
   const rib=instances(part('附着的核糖体')[0])
   const folds=all.filter(o=>o.name==='rough-er')
   assert.equal(rib.length,folds.length*9)
   for(const [i,p] of rib.entries()){
    const fold=folds[Math.floor(i/9)],axis=fold.geometry.parameters.path.getPoint((i%9*2+1)/18)
    const d=p.divide(fold.scale).distanceTo(axis)
    assert.ok(d>.06&&d<.07)
   }
  }
  motion=t=>near(get('cytoplasm-granules').position.z,.015*Math.sin(t*4*Math.PI))
 }else if(id==='lungs'){
  const cells=part('红细胞')
  assert.equal(cells.length,7)
  for(const name of ['氧气示踪点','二氧化碳示踪点']){
   const dot=part(name)[0]
   assert.equal(k.controls.get(dot).project(dot.position.x)[0],value)
  }
  motion=()=>{
   for(const cell of cells)for(const p of points(cell.children[0])){
    const r=Math.hypot(p.x+.326,p.y),a=Math.atan2(p.y,p.x+.326)
    gap.wall=Math.min(gap.wall,.398-Math.hypot(r-1.814,p.z))
    gap.end=Math.min(gap.end,Math.asin(1.602/1.814)-Math.abs(a))
   }
  }
 }else{
  const bonds=all.filter(o=>o.name==='单键'||o.name==='双键')
  assert.equal(bonds.length,(id==='conserve'?7:2)*value)
  for(const bond of bonds){
   const atoms=bond.parent.children.filter(o=>o.name.startsWith('atom-'))
   for(const sleeve of bond.children.filter(o=>o.name!=='键杆')){
    for(const p of points(sleeve,sleeve.matrix))for(const atom of atoms){
     gap.sleeve=Math.min(gap.sleeve,p.distanceTo(atom.position)-atom.geometry.parameters.radius)
    }
   }
  }
  const angles=all.filter(o=>o.name==='键角刻度')
  const atoms=all.filter(o=>o.name.startsWith('atom-'))
  motion=()=>{
   for(const a of angles)assert.ok(box(a).min.z>.14*a.parent.parent.scale.z)
   for(const a of atoms){
    const p=a.getWorldPosition(new V()),q=a.parent.getWorldPosition(new V())
    near(p.distanceTo(q),a.position.length()*a.parent.scale.x)
   }
  }
 }
 for(let i=0;i<=32;i++){tick(i/32);motion(i/32)}
 tick(0);assert.deepEqual(snapshot(),start)
 dispose(k.root);scenes++
}
for(const id of ids)for(const which of ['min','value','max'])for(let step=0;step<4;step++){
 sample(id,catalog.find(c=>c.id===id).params[0][which],step)
}
assert.ok(gap.scale>.02&&gap.ripple>.035&&gap.wall>.12&&gap.end>.04&&gap.sleeve>.019)
console.log({ids,scenes,frames,gap})
