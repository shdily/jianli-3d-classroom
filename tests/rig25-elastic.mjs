import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {lab as elastic} from '../src/free/elastic.js'
import {lab as swing} from '../src/free/swing.js'
import {dispose} from '../src/primitives.js'

const stats={},ray=new Raycaster()
ray.layers.enable(1)
const world=o=>o.getWorldPosition(new Vector3())
const bounds=o=>new Box3().setFromObject(o,true)
function record(name,gap){
 const row=stats[name]??={samples:0,min:Infinity,max:-Infinity}
 row.samples++
 row.min=Math.min(row.min,gap)
 row.max=Math.max(row.max,gap)
}
function probe(object,local,p,d){
 ray.set(new Vector3(...p).applyMatrix4(local.matrixWorld),new Vector3(...d).transformDirection(local.matrixWorld))
 const result=ray.intersectObject(object,true).find(hit=>hit.object.material.visible)
 assert(result,'Missing surface '+object.name+' '+p)
 return local.worldToLocal(result.point)
}
const up=[0,1,0],down=[0,-1,0],front=[0,0,1],back=[0,0,-1]
const times=[0,.125,.25,.5,.75,1,.25,0]
function inspect(lab,values,verify){
 const {root,duration,update}=lab.create(values)
 const frame=t=>{update(t*duration);root.updateMatrixWorld(true)}
 try{
  frame(0)
  verify(root,name=>root.getObjectByName(name),frame)
 }finally{dispose(root)}
}
for(const values of [[1,4,0,9],[2,1,1,4],[2,4,2,7],[3,1,4,9],[3,4,1,9],[2,1,2,9]]){
 inspect(elastic,values,(root,get,frame)=>{
  const top=world(get('横梁')).y,bottom=bounds(get('底座')).max.y
  for(const d of [-1,1]){
   const shell=get(d<0?'分簧表壳':'储能表壳')
   for(const y of [bottom+.096,bounds(get('横梁')).min.y-.096]){
    for(const z of [-.024,-.01,0]){
     const body=probe(shell,root,[3.45*d,y,z],[-d,0,0])
     const collar=probe(root,root,[3.3*d,y,z],[d,0,0])
     record('elastic collar',d*(collar.x-body.x))
    }
   }
   // Check the full washer footprint rather than just the centre stripe.
   for(const dx of [-.03,.03])for(const dy of [-.035,.035]){
    const x=d*3.58+dx,y=top+dy
    const washer=probe(root,root,[x,y,.40],front)
    const pad=probe(root,root,[x,y,.410],back)
    record('elastic washer',washer.z-pad.z)
   }
  }
  for(const spring of ['甲','乙'])for(const end of ['上','下']){
   const clip=get(spring+end+'压片')
   if(!clip)continue
   // Both feet must have a complete footprint, not a single edge.
   const pos=clip.geometry.attributes.position,feet=[new Set(),new Set()]
   for(let j=0;j<pos.count;j++)if(Math.abs(pos.getY(j))<1e-7){
    const x=pos.getX(j),z=pos.getZ(j)
    feet[Number(x>.193)].add([x,z].join())
   }
   assert.deepEqual(feet.map(f=>f.size),[4,4])
  }
  for(const t of times){
   frame(t)
   const beam=get('下座'),tip=get('指针'),car=beam.parent
   for(const z of [.041,.073])for(const y of [-.02,.02]){
    const x=bounds(beam).max.x
    const base=probe(beam,car,[x+.02,y,z],[-1,0,0])
    const pointer=probe(tip,car,[x-.02,y,z],[1,0,0])
    record('elastic pointer',pointer.x-base.x)
   }
   record('elastic readout',bounds(tip).min.z-bounds(get('伸长尺')).max.z)
  }
 })
}
for(const length of [1,3,5,6])for(const mass of [0,1,2]){
 inspect(swing,[length,length,4,9,mass,2,0],(root,get,frame)=>{
  for(const name of ['左','右']){
   const arm=get(name+'摆'),wire=get(name+'摆线'),ball=get(name+'球')
   const hub=arm.children.find(o=>o.geometry?.type==='LatheGeometry')
   const scale=bounds(get(name+'弧尺'))
   // The sphere and the two machined caps must use matching polygonal
   // rims, even after fixed parts have been merged by material.
   for(const y of [-.236,.236]){
    const rims=ball.children.map(o=>{
     const pos=o.geometry.attributes.position,points=[]
     for(let j=0;j<pos.count;j++){
      const p=new Vector3().fromBufferAttribute(pos,j).applyMatrix4(o.matrix)
      if(Math.abs(p.y-y)<1e-6&&Math.hypot(p.x,p.z)>.06)points.push(p)
     }
     return points
    }).filter(a=>a.length)
    assert.equal(rims.length,2)
    for(const [i,rim] of rims.entries())for(const p of rim)
     record('swing cap',Math.min(...rims[1-i].map(q=>p.distanceTo(q))))
   }
   for(const t of times){
    frame(t)
    // Opposed rays start inside the hub and inside the cord or its ferrule.
    for(const x of [-.033,-.018,0,.018,.033]){
     const saddle=probe(hub,arm,[x,-.16,.004],up)
     const terminal=probe(Math.abs(x)<.02?wire:arm,arm,[x,-.095,.004],down)
     record('swing mount',saddle.y-terminal.y)
    }
    record('swing dial',bounds(ball).min.z-scale.max.z)
    record('swing deck',bounds(ball).min.y-bounds(get('台面')).max.y)
   }
  }
  const keys=get('按键边框')
  for(const [i,{name}] of swing.slots.entries()){
   const plate=get(name)
   const instance=keys.matrix.clone()
   keys.getMatrixAt(i,instance)
   const profile=keys.geometry.attributes.position
   let rear=Infinity
   for(let j=0;j<profile.count;j++){
    const p=new Vector3().fromBufferAttribute(profile,j).applyMatrix4(instance).applyMatrix4(keys.matrixWorld)
    rear=Math.min(rear,plate.worldToLocal(p).z)
   }
   for(const y of [-.177,.177]){
    const base=probe(get('底座'),plate,[0,y,.03],back)
    record('swing key',rear-base.z)
   }
  }
 })
}
console.table(stats)
for(const name of ['elastic washer','elastic pointer','swing mount','swing cap','swing key']){
 const {min,max}=stats[name]
 assert(Math.max(Math.abs(min),Math.abs(max))<1e-6,name)
}
for(const name of ['elastic collar','elastic readout','swing dial','swing deck'])assert(stats[name].min>.002,name)
