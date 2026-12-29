import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {advancedModels} from '../src/advanced-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const stats={}
function contact(name,gap){
 const row=stats[name]??={samples:0,min:Infinity,max:-Infinity}
 row.samples++
 row.min=Math.min(row.min,gap)
 row.max=Math.max(row.max,gap)
}
function scene(id,params,step,verify){
 const k=makeKit(),nodes=[]
 k.glow=()=>{}
 try{
  advancedModels[id](k,params,step)
  k.root.traverse(o=>nodes.push(o))
  const parts=name=>nodes.filter(o=>o.userData.assembly?.name===name)
  const frame=t=>{
   for(const fn of k.ticks)fn(t)
   k.root.updateMatrixWorld(true)
  }
  frame(0)
  verify(parts,frame)
 }finally{dispose(k.root)}
}
const ray=new Raycaster()
function hit(part,local,point,direction){
 const origin=new Vector3(...point).applyMatrix4(local.matrixWorld)
 ray.set(origin,new Vector3(...direction).transformDirection(local.matrixWorld))
 const result=ray.intersectObject(part,true)[0]
 assert(result,'Missing contact surface')
 return local.worldToLocal(result.point)
}
const up=[0,1,0],down=[0,-1,0]
for(let angle=15;angle<=60;angle+=5)scene('incline',[angle,2],3,(parts,frame)=>{
 const [deck]=parts('光滑斜面'),ramp=deck.parent,[stand]=parts('斜面支架')
 // Probe opposing faces in deck coordinates, even when both faces belong
 // to packed metalwork. Starting inside a part skips its back faces.
 for(const x of [-1.93,1.93])for(const z of [-.372,.372]){
  for(const dx of [-.029,-.017,0,.017,.029]){
   const seat=hit(stand,ramp,[x+dx,-.192,z],up)
   const shaft=hit(stand,ramp,[x+dx,-.142,z],down)
   const cap=hit(stand,ramp,[x+dx,-.11,z],down)
   const underside=hit(deck,ramp,[x+dx,-.15,z],up)
   contact('incline axle',seat.y-shaft.y)
   contact('incline deck',underside.y-cap.y)
  }
 }
 const [,shoe]=parts('斜面滑块').filter(o=>o.isMesh)
 for(const t of [0,.24,.5,.76,1,.3,0]){
  frame(t)
  for(const dx of [-.35,.35])for(const z of [-.38,.38]){
   const x=shoe.parent.position.x+dx
   contact('incline shoe',hit(shoe,ramp,[x,-.05,z],up).y-hit(deck,ramp,[x,.05,z],down).y)
  }
 }
})
for(let step=0;step<4;step++)scene('spring',[1+step,4+8*step],step,(parts,frame)=>{
 const [block]=parts('振动滑块'),[shell,details]=block.children
 const guides=parts('水平导轨'),world=block.parent
 const rails=guides.filter(o=>o.isMesh),bearers=guides.find(o=>o.isGroup)
 assert.equal(rails.length,2)
 for(const rail of rails){
  for(const x of [-2.556,2.997])for(const dx of [-.032,0,.032]){
   const cap=hit(bearers,world,[x+dx,-.403,rail.position.z],up)
   const stop=hit(bearers,world,[x+dx,-.386,rail.position.z],down)
   contact('spring end stop',cap.y-stop.y)
  }
  for(const x of [-2.429,-1.631,-.54,.68,1.631,2.823])for(const dz of [-.03,-.015,0,.015,.03]){
   const z=rail.position.z+dz
   const saddle=hit(bearers,world,[x,-.5,z],down)
   const bottom=hit(rail,world,[x,-.55,z],up)
   contact('spring rail',bottom.y-saddle.y)
  }
 }
 for(const t of [0,.125,.25,.5,.625,.75,1,.36,0]){
  frame(t)
  for(const x of [-.02,0,.02])for(const y of [-.31,-.324,-.34]){
   const arm=hit(details,block,[x,y,.48],[0,0,1])
   const wall=hit(shell,block,[x,y,.62],[0,0,-1])
   contact('spring indicator',arm.z-wall.z)
  }
  for(const rail of rails)for(const dx of [-.36,0,.36]){
   const x=block.position.x+dx,z=rail.position.z
   const shoe=hit(details,world,[x,-.47,z],up)
   const top=hit(rail,world,[x,-.45,z],down)
   contact('spring shoe',shoe.y-top.y)
  }
 }
})
console.table(stats)
for(const [name,{min,max}] of Object.entries(stats))assert(Math.max(Math.abs(min),Math.abs(max))<1e-6,name)
