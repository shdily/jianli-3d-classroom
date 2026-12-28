import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {biosphereModels} from '../src/biosphere-models.js'

const V=(...args)=>new Vector3(...args),pos=m=>V().setFromMatrixPosition(m)
const close=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' ≠ '+b)
const instances=o=>Array.from({length:o.count},(_,i)=>{
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return o.matrixWorld.clone().multiply(m)
})
const cost={}
let gap=Infinity,worst=0,frames=0,scenes=0

function membrane(get){
 const heads=instances(get('polar-heads')).map(pos)
 const oxy=instances(get('water-O')).map(pos),hyd=instances(get('water-H')).map(pos)
 for(const [i,o] of oxy.entries()){
  const [a,b]=hyd.slice(2*i,2*i+2).map(p=>p.clone().sub(o))
  close(a.length(),.12)
  close(b.length(),.12)
  close(a.angleTo(b),104.5*Math.PI/180)
 }
 for(const [atoms,r] of [[oxy,.092],[hyd,.056]])for(const p of atoms)for(const h of heads){
  gap=Math.min(gap,p.distanceTo(h)-r-.241)
 }
}
function forks(get){
 const neck=get('part-2').children
 const bridges=instances(neck.find(o=>o.count===240))
 const links=instances(neck.find(o=>o.count===120&&o.geometry.type==='CylinderGeometry'))
 const tails=[0,1].map(i=>instances(get('tail-beads-'+i)))
 assert.equal(links.length,120)
 for(const [i,m] of links.entries())for(let j=0;j<2;j++){
  const start=pos(tails[j][i*9])
  close(start.distanceTo(V(0,j-.5,0).applyMatrix4(m)),0)
  close(start.distanceTo(V(0,.5,0).applyMatrix4(bridges[i*2+j])),0)
  if(i<60)assert(pos(tails[j][9*i+8]).distanceTo(pos(tails[j][9*(i+60)+8]))>.126)
 }
}
function chloroplast(k,get,t,n,s){
 const plates=k.root.getObjectsByProperty('name','thylakoid')
 assert.equal(plates.length,30)
 close(get('part-2').position.y,(s===1||n===2?.223:.046)*Math.sin(t*Math.PI)**2)
 const lift=pos(plates.find(o=>o.parent===get('part-2')).matrixWorld)
 const pigments=get('part-2').children.find(o=>o.isInstancedMesh)
 for(const m of instances(pigments)){
  const p=pos(m).sub(lift)
  close(p.y,.073)
  close(Math.hypot(p.x,p.z),.386)
 }
 if(t!==0&&t!==.5)return
 const radii=get('part-1').children.filter(o=>o.geometry.type==='SphereGeometry')[1].scale
 for(const plate of plates){
  const a=plate.geometry.attributes.position
  for(let i=0;i<a.count;i++){
   const p=V().fromBufferAttribute(a,i).applyMatrix4(plate.matrixWorld)
   worst=Math.max(worst,p.divide(radii).length())
  }
 }
 const sheets=get('part-3').children.find(o=>o.userData.assembly?.name==='基质片层')
 assert.equal(sheets.count,10)
 for(const m of instances(sheets)){
  const owners=[-.5,.5].map(x=>{
   const endpoint=V(x,0,0).applyMatrix4(m)
   const overlap=plates.filter(o=>{
    const local=o.worldToLocal(endpoint.clone())
    return Math.abs(local.y)<.05&&Math.hypot(local.x,local.z)<.46
   })
   assert.equal(overlap.length,1)
   return overlap[0].parent
  })
  assert(owners.every(o=>o.name==='granum')&&owners[0]!==owners[1])
 }
}
function sarcomere(k,n,t){
 const all=name=>k.root.getObjectsByProperty('name',name)
 const [a,b]=all('Z-disc'),length=n*.00231,h=(n-2000)*.00231
 close(b.position.x-a.position.x,length)
 const marks=[],beads=[]
 k.root.traverse(o=>{
  const name=o.userData.assembly?.name
  if(name==='H 带宽度')marks.push(o)
  if(name==='细肌丝'&&o.isInstancedMesh)beads.push(...instances(o))
  if(name==='肌节长度尺'&&o.isGroup)close(o.position.x,(t-.5)*length)
 })
 assert.equal(marks.length,h===0?1:4)
 assert.equal(beads.length,276)
 for(const m of beads){
  const p=pos(m),r=V().setFromMatrixScale(m).x
  assert(Math.abs(p.x)-r>h/2&&Math.abs(p.x)+r<length/2)
 }
 for(const disc of [a,b]){
  const anchors=instances(disc.children.find(o=>o.isInstancedMesh))
  const threads=disc.children.filter(o=>o.name==='thin')
  assert.equal(anchors.length,12)
  for(const p of anchors.map(pos)){
   assert(threads.some(o=>Math.hypot(o.position.y-p.y,o.position.z-p.z)<1e-6))
  }
 }
 for(const x of all('thick'))close(x.geometry.parameters.height,1600*.00231)
 for(const x of all('thin'))close(x.geometry.parameters.height,1000*.00231)
}
const restore=geometryCanvas()
try{
 for(const [id,first,last,step] of [['membrane',1,3,1],['chloroplast',1,4,1],['sarcomere',2000,2800,100]]){
  for(let n=first;n<=last;n+=step)for(let s=0;s<4;s++){
   const k=makeKit(),get=name=>k.root.getObjectByName(name)
   biosphereModels[id](k,[n],s)
   scenes++
   let meshes=0,faces=0
   k.root.traverse(o=>{
    if(!o.isMesh)return
    meshes++
    faces+=(o.geometry.index||o.geometry.attributes.position).count/3*(o.isInstancedMesh?o.count:1)
   })
   cost[id]=[Math.max(meshes,cost[id]?.[0]||0),Math.max(faces,cost[id]?.[1]||0)]
   const steps=id==='membrane'&&n===1&&!s?64:8
   for(let i=0;i<=steps;i++){
    const t=i/steps
    k.ticks.forEach(f=>f(t))
    k.root.updateMatrixWorld(true)
    frames++
    if(id==='membrane'){
     membrane(get)
     if(!i)forks(get)
    }else if(id==='chloroplast')chloroplast(k,get,t,n,s)
    else sarcomere(k,n,t)
   }
   dispose(k.root)
  }
 }
}finally{restore()}
assert(gap>.03&&gap<1&&worst>.8&&worst<.99)
console.log({scenes,frames,gap,worst,cost})
