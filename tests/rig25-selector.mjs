import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {lab as selector,trace} from '../src/free/selector.js'
import {lab as plates} from '../src/free/plates.js'
import {dispose} from '../src/primitives.js'

const V=(...p)=>new Vector3(...p),bounds=o=>new Box3().setFromObject(o,true)
const center=o=>o.getWorldPosition(V())
const near=(a,b)=>assert(Math.abs(a-b)<5e-7,a+' ≠ '+b)
let frames=0,shoeGap=1,travel=1,bore=1,pitch=1,drift=0

// Compare the actual triangle counts in each opaque batch with the named
// geometry on the picking layer. No moving hardware should enter a batch.
function fixed(root,name){
 const sources=new Map(),batches=root.children.filter(o=>o.name===name)
 assert(batches.length>0)
 const size=o=>o.geometry.index?.count??o.geometry.attributes.position.count
 root.traverse(o=>{
  if(!o.userData.batchSource||o.parent.name==='电场')return
  assert(o.layers.isEnabled(1)&&!o.layers.isEnabled(0))
  sources.set(o.material,(sources.get(o.material)??0)+size(o))
 })
 for(const o of batches)sources.set(o.material,sources.get(o.material)-size(o))
 for(const n of sources.values())assert.equal(n,0)
}

function selectorRig(values){
 const {root,update,duration}=selector.create(values),get=n=>root.getObjectByName(n)
 try{
  root.updateMatrixWorld(true)
  fixed(root,'选择器固定件')
  const pointer=get('偏移指针'),shoe=pointer.children[0]
  const track=get('出射半宽').children.find(o=>o.geometry?.parameters.width===.052)
  const rail=bounds(track),gate=bounds(get('上挡板'))
  const zero=center(get('纵刻0')).y,mm=(center(get('纵刻30')).y-zero)/30
  const handle=get('速率手柄'),speed=get('入射速率')
  const guide=speed.children.flatMap(o=>o.children).find(o=>o.geometry?.parameters.width===3.62)
  const ends=bounds(guide),knob=bounds(handle)
  assert(knob.min.x>ends.min.x&&knob.max.x<ends.max.x)
  // The shoe runs outside the slit and never passes through the ticks.
  const ticks=bounds(get('纵刻0'))
  for(const u of [0,.03,.272,.738,.995,1,.272,0]){
   update(u*duration)
   root.updateMatrixWorld(true)
   const body=bounds(shoe),tip=center(pointer)
   const flag=new Box3().setFromBufferAttribute(pointer.geometry.attributes.position).applyMatrix4(pointer.matrixWorld)
   near(tip.y,zero+trace(values,u).y*mm)
   near(body.min.z,rail.max.z)
   near(body.max.z,flag.min.z)
   assert(body.min.x>=rail.min.x&&body.max.x<=rail.max.x)
   assert(body.min.y>rail.min.y&&body.max.y<rail.max.y)
   shoeGap=Math.min(shoeGap,ticks.min.x-body.max.x,flag.min.x-gate.max.x)
   assert(pointer.layers.isEnabled(0)&&shoe.layers.isEnabled(0))
   frames++
  }
 }finally{dispose(root)}
}

function plateRig(values){
 const {root,update}=plates.create(values),get=n=>root.getObjectByName(n)
 try{
  fixed(root,'电容器固定件')
  for(const t of [0,.2,1,1.5,2,2.9,4.1,5.93,6,2.9,0]){
   update(t)
   root.updateMatrixWorld(true)
   for(const [side,sign] of [['左',-1],['右',1]]){
    const arm=get(side+'伸缩杆'),tube=arm.children[0],p=center(arm)
    const guide=arm.parent.children.find(o=>o.geometry?.type==='LatheGeometry'&&o.position.x*sign>0)
    const a=bounds(tube),b=bounds(guide)
    travel=Math.min(travel,sign<0?a.min.x-b.max.x:b.min.x-a.max.x)
    // Compare the inscribed bore of the polygonal sleeves with the
    // shaft's circumradius, even where their facets are out of phase.
    const radius=bounds(arm.children[0]).max.y-p.y
    assert(radius>.1)
    for(const piece of [tube,guide]){
     const points=piece.geometry.attributes.position
     let inner=Infinity
     for(let i=0;i<points.count;i++){
      const q=V().fromBufferAttribute(points,i).applyMatrix4(piece.matrixWorld)
      inner=Math.min(inner,Math.hypot(q.y-p.y,q.z-p.z))
     }
     bore=Math.min(bore,inner*Math.cos(Math.PI/piece.geometry.parameters.segments)-arm.geometry.parameters.radiusTop)
    }
   }
   const left=bounds(get('左极板')),right=bounds(get('右极板'))
   let bottom=left.min.y
   for(let i=0;i<7;i++){
    const [shaft,tip]=['场线','箭头'].map(name=>{
     const row=get(name+'列'),source=get(name+i),world=new Matrix4()
     row.getMatrixAt(i,world)
     world.premultiply(row.matrixWorld)
     assert.equal(row.geometry,source.geometry)
     for(let j=0;j<16;j++)drift=Math.max(drift,Math.abs(world.elements[j]-source.matrixWorld.elements[j]))
     return new Box3().setFromBufferAttribute(row.geometry.attributes.position).applyMatrix4(world)
    })
    near(shaft.max.x,tip.min.x)
    near(shaft.min.x-left.max.x,.066)
    near(right.min.x-tip.max.x,.066)
    pitch=Math.min(pitch,tip.min.y-bottom,left.max.y-tip.max.y,tip.min.z-left.min.z,left.max.z-tip.max.z)
    bottom=tip.max.y
   }
   frames++
  }
 }finally{dispose(root)}
}

for(let j=0;j<9;j++){
 selectorRig([1+j%2,j,(j*3)%7,(j+3)%6,j%4])
 selectorRig([2-j%2,j,0,0,j%4])
}
for(let s=1;s<=4;s++)for(let d=0;d<4;d++)for(const off of [0,1])plateRig([s,d,4,d,off])
assert(shoeGap>.02&&travel>.01&&bore>.0005&&pitch>.01&&drift<2e-7)
console.log({frames,shoeGap,travel,bore,pitch,drift})
