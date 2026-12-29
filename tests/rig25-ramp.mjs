import assert from 'node:assert/strict'
import * as T from 'three'
import {lab as inertia,rolling} from '../src/free/inertiabench.js'
import {lab as ramp} from '../src/free/ramp.js'
import {dispose} from '../src/primitives.js'

const vec=(...p)=>new T.Vector3(...p)
const errors={},tau=2*Math.PI
let frames=0,scenes=0,merged=0,flashes=0
function near(name,value){
 errors[name]=Math.max(errors[name]??0,Math.abs(value))
 assert(Math.abs(value)<1e-6,name+' '+value)
}
function vertices(o,relative,visit){
 const p=o.geometry.attributes.position,m=relative.matrixWorld.clone().invert().multiply(o.matrixWorld),v=vec()
 for(let j=0;j<p.count;j++)visit(v.fromBufferAttribute(p,j).applyMatrix4(m))
}
function bounds(o,relative){
 const b=new T.Box3()
 vertices(o,relative,p=>b.expandByPoint(p))
 return b
}
// Each merged vertex must still occupy the exact location of its original
// picking mesh. Test both the empty and fully fitted configurations.
function batches(root){
 const source=new Map()
 root.traverse(o=>{
  if(!o.userData.batchSource||o.name.startsWith('频闪点'))return
  if(!source.has(o.material))source.set(o.material,[])
  source.get(o.material).push(o)
 })
 assert(source.size>4)
 for(const [material,parts] of source){
  const batch=root.children.find(o=>o.userData.helper&&o.material===material)
  assert(batch)
  const p=batch.geometry.attributes.position,v=vec()
  let j=0
  for(const part of parts)vertices(part,root,point=>{
   near('fixed',point.distanceTo(v.fromBufferAttribute(p,j++)))
  })
  assert.equal(j,p.count)
  merged+=parts.length
 }
}
function inspect(lab,values,check){
 const model=lab.create(values),{root,duration}=model
 try{
  const pose=t=>{
   model.update(duration*t)
   root.updateMatrixWorld(true)
   frames++
  }
  pose(0)
  batches(root)
  check?.(name=>root.getObjectByName(name),pose)
  scenes++
 }finally{dispose(root)}
}
inspect(ramp,[0,0,0,0,0])
inspect(inertia,[0,0,0,0,0])
for(const values of [[1,1,1,0,0],[3,2,4,3,1],[6,3,2,3,2],[10,1,4,3,1]]){
 inspect(ramp,values,(get,pose)=>{
  const rail=get('斜面'),block=get('橙块'),shoe=get('滑块底面'),face=get('接触层')
  for(const jack of [get('高支架'),get('低支架')]){
   const pads=jack.getObjectsByProperty('name','横撑螺钉座')
   assert.equal(pads.length,2)
   for(const pad of pads){
    const side=Math.sign(pad.position.z)
    const cast=new T.Raycaster()
    for(const x of [-.034,-.031,-.017,0,.017,.031,.034]){
     const at=pad.getWorldPosition(vec()).add(vec(x,0,0))
     cast.set(at.clone().setZ(side*.398),vec(0,0,-side))
     const post=cast.intersectObject(jack).find(hit=>hit.object!==pad)
     cast.set(at,vec(0,0,side))
     const back=cast.intersectObject(pad)[0]
     assert(post&&back)
     near('saddle',post.point.z-back.point.z)
    }
   }
  }
  const dots=rail.children.filter(o=>/^频闪点\d+$/.test(o.name))
  const row=rail.children.find(o=>o.isInstancedMesh&&o.userData.slot===4)
  assert.equal(!!row,dots.length>0)
  for(const t of [0,.03,.25,.72,1,.47,0,.97,1]){
   pose(t)
   vertices(shoe,rail,p=>{
    const top=p.y>.01
    const ray=new T.Raycaster(rail.localToWorld(p.clone().setY(.019)),vec(0,top?1:-1,0).transformDirection(rail.matrixWorld))
    ray.layers.enableAll()
    const [hit]=ray.intersectObject(top?block:face,false)
    assert(hit,'滑块底面的整片接触面必须有支承')
    near(top?'block':'shoe',rail.worldToLocal(hit.point).y-p.y)
   })
   if(!row)continue
   assert.equal(row.count,dots.filter(o=>o.visible).length)
   for(let j=0;j<row.count;j++){
    assert(dots[j].visible)
    const m=new T.Matrix4()
    row.getMatrixAt(j,m)
    for(let n=0;n<16;n++)near('flash',m.elements[n]-dots[j].matrix.elements[n])
    flashes++
   }
  }
 })
}
for(let shape=1;shape<=4;shape++)for(const values of [[shape,5,5,5,3],[shape,0,1,0,6]]){
 const q=rolling(values)
 inspect(inertia,values,(get,pose)=>{
  const rail=get('滚道'),track=get('接触面'),body=get('滚动物体')
  const tread=get(inertia.slots[0].options[shape])
  const flange=get('导轨压条'),shoe=get('测距滑靴')
  const claws=shoe.getObjectsByProperty('name','滑靴压爪')
  assert.equal(claws.length,2)
  const phases=[0,.23,.97,1,.36,0]
  // Include facet midpoints and both sides of every painted seam.
  for(let j=0;j<96;j++)phases.push(Math.sqrt((j+.5)*tau/96*q.radius/q.length))
  for(const column of [0,20,28,66,68,76,78])for(const side of [-.01,0,.01]){
   const advance=(column-24+side+96)%96
   phases.push(Math.sqrt(advance*tau/96*q.radius/q.length))
  }
  for(const t of phases){
   pose(t)
   const center=rail.worldToLocal(body.getWorldPosition(vec()))
   const floor=bounds(track,rail).max.y
   const low=vec(0,Infinity,0)
   vertices(tread,rail,p=>{if(p.y<low.y)low.copy(p)})
   near(tread.name,low.y-floor)
   near('contactX',low.x-center.x)
   near('angle',center.x+body.scale.x*body.rotation.z+q.length*body.scale.x/(2*q.radius))
   const bed=bounds(flange,rail)
   for(const clip of claws){
    const contact=bounds(clip,rail)
    near('lip',contact.min.y-bed.max.y)
    assert(contact.min.z<bed.max.z&&contact.max.z>bed.min.z)
   }
   near('follower',bounds(shoe,rail).getCenter(vec()).x-center.x)
  }
 })
}
assert(flashes>0)
console.log({scenes,frames,merged,flashes,errors})
