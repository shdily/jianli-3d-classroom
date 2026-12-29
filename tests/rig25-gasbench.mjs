import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {lab as gas,gasState} from '../src/free/gasbench.js'
import {lab as cars,collision} from '../src/free/collision.js'
import {dispose} from '../src/primitives.js'

const ray=new Raycaster(),box=o=>new Box3().setFromObject(o,true)
ray.layers.enableAll()
const hit=(mesh,origin,direction)=>{
 ray.set(origin,direction)
 const surface=ray.intersectObject(mesh,false)[0]
 assert(surface,'missing surface at '+origin.toArray())
 return surface.point
}
const errors={}
let frames=0,minimum=Infinity,maximum=0
function near(id,delta){
 errors[id]=Math.max(errors[id]??0,Math.abs(delta))
 assert(Math.abs(delta)<3e-7,id+' '+delta)
}
function test(lab,values,inspect){
 const model=lab.create(values)
 try{
  const frame=t=>{
   model.update(t);model.flush?.();model.root.updateMatrixWorld(true)
   frames++
  }
  frame(0)
  inspect(model.root,n=>model.root.getObjectByName(n),frame,model.duration)
 }finally{dispose(model.root)}
}
for(const mode of [0,1,2])for(const factor of [0,6]){
 const v=[4,4,factor?5:1,mode,factor]
 test(gas,v,(root,get,frame,duration)=>{
  const shell=get('测量箱壳'),feet=root.getObjectsByProperty('name','支脚座')
  assert.equal(feet.length,2)
  // A box touching a filleted case at a nominal corner can still float.
  // Cast through their actual flat patches at three lateral positions.
  for(const foot of feet)for(const dx of [-.242,0,.242])for(const dy of [.115,.137]){
   const p=box(foot).getCenter(new Vector3())
   p.x+=dx;p.y=box(foot).min.y+dy
   const z=hit(shell,p,new Vector3(0,0,-1)).z
   near('foot',hit(foot,p.add(new Vector3(0,0,-.6)),new Vector3(0,0,1)).z-z)
  }
  const trim=get('表盘镶边')
  const rim=trim.parent.children.find(o=>o.geometry?.type==='LatheGeometry')
  near('trim',box(trim).min.z-box(rim).max.z)
  const glass=get('玻璃筒'),seals=[get('活塞下密封圈'),get('活塞上密封圈')]
  for(const phase of [0,.11,.5,.83,1,.25,0]){
   frame(phase*duration)
   const bottom=box(get('活塞下沿'))
   near('piston',bottom.min.y-box(glass).min.y-.4*gasState(v,phase).V)
   near('seal',bottom.max.y-box(seals[0]).min.y)
   near('scale',get('容积指针').getWorldPosition(new Vector3()).y-bottom.min.y)
   for(const seal of seals){
    const centre=seal.getWorldPosition(new Vector3())
    // Include mid-facet samples. Equal analytic radii alone miss the
    // extra clearance between shells with different tessellations.
    for(let j=0;j<96;j++){
     const a=(j+.002+phase*.5)*Math.PI/48,d=new Vector3(Math.sin(a),0,Math.cos(a))
     const wall=hit(glass,centre,d)
     const edge=hit(seal,centre.clone().add(d),d.clone().negate())
     const gap=wall.sub(edge).dot(d)
     minimum=Math.min(minimum,gap);maximum=Math.max(maximum,gap)
    }
   }
  }
 })
}
assert(minimum>.005996&&maximum<.006001,'活塞与缸筒间隙不均')
for(let a=0;a<3;a++)for(let b=0;b<3;b++){
 const v=[3,2,a,b,3,6],run=collision(v)
 test(cars,v,(root,get,frame,duration)=>{
  const rail=box(get('轮轨1'))
  const tires=root.children.find(o=>o.isInstancedMesh&&o.geometry===get('滚轮外圈').geometry)
  assert.equal(tires.count,8)
  const transform=new Matrix4(),point=new Vector3(),p=tires.geometry.attributes.position
  const wheels=root.getObjectsByProperty('name','wheel')
  for(const t of [0,.057,.23,run.impact-.0001,run.impact,run.impact+.51,duration,.057,0]){
   frame(t)
   const {x}=run.at(t)
   near('impact',box(get('bumper-1')).min.x-box(get('bumper-0')).max.x-(x[1]-x[0]-1.92))
   for(let i=0;i<8;i++){
    const wheel=wheels[i],mark=wheel.getObjectByName('滚动标线'),hub=wheel.getObjectByName('轮毂面')
    const sign=Math.sign(mark.position.z),out=new Vector3(0,0,sign)
    for(const offset of [-.032,0,.032]){
     const q=mark.localToWorld(new Vector3(.004,offset,0))
     const plate=hit(hub,q,out.clone().negate())
     const back=hit(mark,q.clone().addScaledVector(out,-.05),out)
     near('stripe',plate.z-back.z)
    }
    // Check the submitted instances after a seek, including sub-facet
    // rotations. Measuring only wheel centres would miss a hovering tire.
    tires.getMatrixAt(i,transform)
    transform.premultiply(tires.matrixWorld)
    let bottom=Infinity
    for(let j=0;j<p.count;j++)bottom=Math.min(bottom,point.fromBufferAttribute(p,j).applyMatrix4(transform).y)
    near('rail',bottom-rail.max.y)
    near('batch',new Vector3().setFromMatrixPosition(transform).distanceTo(wheel.getWorldPosition(point)))
    near('roll',wheel.rotation.z*.215+wheel.parent.position.x)
   }
  }
 })
}
console.log({frames,minimum,maximum,errors})
