import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize} from '../src/courses.js'
import {mathModels} from '../src/math-models.js'
import {mathMissions} from '../src/math-missions.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps, a+' ≠ '+b)
const MathIDs=Object.keys(mathModels).filter(id=>id!=='sine')
const {abs,sin,cos,max,PI}=Math
let vectors=0,models=0,frames=0
const exact=new T.Vector3(),mat=new T.Matrix4()
const reports={}
function checkProjection(k,nodes,id,v,step,t){
 const [yaw,pitch,zoom]=k.pose
 const camera=new T.PerspectiveCamera()
 camera.position.set(14.7*sin(yaw)*cos(pitch),14.7*sin(pitch),14.7*cos(yaw)*cos(pitch))
 camera.lookAt(0,0,0);camera.updateMatrixWorld(true)
 let maxRatio=0
 // In the stage, the available field spans at least 8.5×4.92 at unit zoom.
 function point(p){
  maxRatio=max(maxRatio,max(abs(p.x)/4.25,abs(p.y)/2.46)*zoom*14.7/(-p.z))
 }
 for(const node of nodes){
  if(!node.geometry||!node.visible)continue
  mat.multiplyMatrices(camera.matrixWorldInverse,node.matrixWorld)
  if(node.isInstancedMesh){
   if(!node.boundingBox)node.computeBoundingBox()
   const {min,max}=node.boundingBox
   for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])point(exact.set(x,y,z).applyMatrix4(mat))
  }else{
   const p=node.geometry.attributes.position
   for(let i=0;i<p.count;i++)point(exact.fromBufferAttribute(p,i).applyMatrix4(mat))
  }
 }
 if(!reports[id]||reports[id][0]<maxRatio)reports[id]=[maxRatio,v,step,t]
}
function meshArea(o){
 const p=o.geometry.attributes.position
 const a=new T.Vector3().fromBufferAttribute(p,0),b=new T.Vector3(),c=new T.Vector3()
 let area=0
 for(let i=2;i<p.count;i++)area+=.5*b.fromBufferAttribute(p,i-1).sub(a).cross(c.fromBufferAttribute(p,i).sub(a)).length()
 return area
}
for(const id of MathIDs){
 const d=catalog.find(c=>c.id===id),m=mathMissions[id]
 const domain=d.params.reduce((prev,p)=>prev.flatMap(v=>Array.from({length:Math.round((p.max-p.min)/p.step)+1},(_,i)=>[...v,p.min+i*p.step])),[[]]).filter(v=>normalize(d,v).every((x,i)=>x===v[i]))
 const defaults=d.params.map(p=>p.value)
 assert.ok(domain.some(m.test)&&!m.test(defaults))
 for(const v of domain){
  const [a,b,c]=v
  assert.equal(d.build(v).steps.length,4)
  vectors++
  for(let step=0;step<4;step++){
   const k=makeKit(),nodes=[];k.glow=()=>{}
   mathModels[id](k,v,step)
   k.root.traverse(node=>nodes.push(node))
   const named=name=>nodes.filter(n=>n.name===name)
   assert.ok(k.labels.length>=2&&k.labels.length<=4&&k.controls.size>0,id)
   assert.ok(k.ticks.length>0,id)
   assert.ok(k.pose.every(Number.isFinite))
   for(const [node,ctrl] of k.controls){
    assert.ok(node.parent)
    if(ctrl.project)assert.ok(Object.values(ctrl.project(.037,.455)).every(Number.isFinite))
    else{
     const x=v.slice();x[ctrl.index]=ctrl.value
     assert.equal(normalize(d,x)[ctrl.index],ctrl.value,id+' control')
    }
   }
   if(id==='fraction'){
    const parts=named('fraction-piece')
    assert.equal(parts.length,a)
    assert.deepEqual(parts.map(n=>k.controls.get(n).value),Array.from({length:a},(_,i)=>i+1))
    assert.equal(new Set(parts.map(g=>g.children[0].geometry)).size,1)
    assert.equal(parts.filter(g=>g.children[0].material.color.getHexString()==='ff9118').length,b)
    for(let i=1;i<a;i++)near(parts[i-1].rotation.y-parts[i].rotation.y,2*PI/a)
   }
   if(id==='array'){
    const beads=named('counting-bead')
    assert.equal(beads.length,a*b)
    for(const [key,n,each] of [['z',a,b],['x',b,a]]){
     const values=new Set(beads.map(o=>o.position[key]))
     assert.equal(values.size,n)
     for(const x of values)assert.equal(beads.filter(o=>o.position[key]===x).length,each)
    }
   }
   if(id==='place')assert.equal(named('unit-block').length,a)
   if(id==='circle')assert.equal(named('rearranged-sector').length,b)
   if(id==='pythagoras'){
    const [x,y,z]=named('outward-square').map(n=>n.userData.area)
    assert.equal(x+y,z)
    if(step>=2)near(meshArea(named('a-projection')[0])/meshArea(named('b-projection')[0]),a*a/(b*b),.00025)
   }
   if(id==='box'){
    const rows=named('voxel-layer')
    assert.equal(rows.length,c);assert.ok(nodes.filter(n=>n.isMesh).length<=32)
    const pitch=rows[0].userData.pitch
    for(const layer of rows){
     assert.equal(layer.count,a*b)
     for(let i=0;i<layer.count;i++){
      layer.getMatrixAt(i,mat)
      near(mat.elements[12],pitch*((i%a)-(a-1)/2));near(mat.elements[14],pitch*(Math.floor(i/a)-(b-1)/2))
     }
    }
   }
   for(const t of [0,.25,.5,.802,1]){
    k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)
    assert.ok(nodes.every(node=>node.matrixWorld.elements.every(Number.isFinite)),id)
    if(id==='box'&&step!==2){
     const rows=named('voxel-layer')
     for(let j=1;j<c;j++)near(rows[j].position.y-rows[j-1].position.y,rows[j].userData.pitch)
    }
    if(id==='angle'){
     const phi=named('moving-ray')[0].rotation.z
     const p=named('angle-sector')[0].geometry.attributes.position
     near(p.getX(p.count-1),1.711*cos(phi));near(p.getY(p.count-1),1.711*sin(phi))
    }
    if(id==='cylinder'){
     const layers=named('centimetre-layer')
     assert.equal(layers.length,b)
     const d=layers[0].children[0].userData.lengthPerUnit
     near(layers[0].position.y-d/2,named('base-plane')[0].position.y)
     near(layers.at(-1).position.y+d/2,named('top-plane')[0].position.y)
    }
    if(id==='net'){
     const faces=named('cube-face')
     assert.equal(faces.length,6)
     if(b===90&&step>0&&t===1){
      const centres=faces.map(o=>o.getWorldPosition(new T.Vector3()))
      const edge=centres[0].distanceTo(centres[1])*Math.SQRT2
      for(const x of centres)assert.equal(centres.filter(y=>abs(x.distanceTo(y)-edge)<1e-5).length,1)
     }
    }
    if(id==='line'||id==='parabola')for(const [node,c] of k.controls){
     const {x,y,z}=node.getWorldPosition(exact)
     near(c.project.planeZ,z)
     if(id==='line')near(y,a*x+b*.306)
     else{near(x,a*.306);near(y,b*.306)}
     assert.deepEqual(normalize(d,Object.assign(v.slice(),c.project(x,y))),v)
    }
    if(id==='fraction'&&step===2)assert.equal(named('fraction-piece').filter(g=>g.position.y>.3).length,b)
    if(t===0||id==='box'||id==='net'||id==='circle'||id==='cylinder'||id==='fraction'||id==='angle')checkProjection(k,nodes,id,v,step,t)
    frames++
   }
   dispose(k.root);models++
  }
 }
}
if(process.env.MATH_CAMERA_REPORT)console.log(reports)
for(const [id,r] of Object.entries(reports))assert.ok(r[0]<=1.004,id+JSON.stringify(r))
console.log('基础数学三维验证通过',{lessons:MathIDs.length,vectors,models,frames})

