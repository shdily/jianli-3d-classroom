import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {atwood} from '../src/apparatus-atwood.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new Box3().setFromObject(o,true)
const restore=geometryCanvas(),R=.681,Y=1.224,U=3.264,H=-.341
let frames=0,floorGap=Infinity,tipGap=Infinity,wheelGap=Infinity
const vertex=new Vector3()
function radialLimits(node,keep=()=>true){
 const p=node.geometry.attributes.position
 let low=Infinity,high=0
 for(let j=0;j<p.count;j++){
  vertex.fromBufferAttribute(p,j).applyMatrix4(node.matrixWorld)
  if(!keep(vertex))continue
  const rho=Math.hypot(vertex.x,vertex.y-Y)
  low=Math.min(low,rho);high=Math.max(high,rho)
 }
 assert(Number.isFinite(low))
 return [low,high]
}
function scene(values){
 const [ml,mr,T]=values,k=makeKit(),sim=atwood.build(k,values)
 const acceleration=9.8*(mr-ml)/(ml+mr)
 const find=name=>{
  const item=k.root.getObjectByName('atwood-'+name)
  assert(item,name)
  return item
 }
 try{
  sim.update(0);k.root.updateMatrixWorld(true)
  const wheel=find('wheel'),wrap=find('wrap'),shaft=find('axle'),groove=find('groove')
  const ruler=find('ruler'),start=find('start'),end=find('end')
  const pointer=find('pointer'),loads=[find('mass-0'),find('mass-1')]
  const cables=[find('cable-0'),find('cable-1')]
  assert.equal(k.controls.size,4)
  assert.equal(wheel.children.includes(shaft),false)
  near(radialLimits(find('hub'))[0]-radialLimits(shaft)[1],.005)
  const [cableLow,cableHigh]=radialLimits(wrap)
  near((cableLow+cableHigh)/2,R)
  near(cableHigh-cableLow,.024)
  near(radialLimits(groove,p=>Math.abs(p.z)<=.0051)[1],cableLow)
  for(const side of [-1,1])assert(radialLimits(groove,p=>side*p.z>.015)[1]>R)
  const arc=wrap.geometry.attributes.position
  for(const i of [0,64]){
   const centre=new Vector3()
   for(let j=0;j<12;j++)centre.add(vertex.fromBufferAttribute(arc,i+j*65))
   centre.divideScalar(12).applyMatrix4(wrap.matrixWorld)
   near(centre.x,i?-R:R);near(centre.y,Y);near(centre.z,0)
  }
  const fixed=shaft.matrixWorld.clone()
  const names=new Set()
  k.root.traverse(o=>{
   if(!o.isMesh)return
   let parent=o
   while(parent&&!parent.userData.assembly)parent=parent.parent
   assert(parent?.userData.assembly.note)
   names.add(parent.userData.assembly.name)
  })
  assert.equal(names.size,12)
  for(const [i,load] of loads.entries()){
   assert.equal(k.controls.get(load).index,i)
   const stack=find('stack-'+i),m=new Matrix4()
   assert.equal(stack.parent,load)
   assert.equal(stack.count*25,values[i])
   stack.geometry.computeBoundingBox()
   let top=.139
   for(let j=0;j<stack.count;j++){
    stack.getMatrixAt(j,m)
    const plate=stack.geometry.boundingBox.clone().applyMatrix4(m)
    near(plate.max.y,top)
    top=plate.min.y
   }
   near(top,.139-.038*stack.count)
   // Shoot outward from the centre of the fourth plate and back from
   // outside it. Each shoe must touch all four flats, not just one edge.
   const seats=find('seats-'+i),ray=new Raycaster()
   assert.equal(seats.count,i+1)
   stack.getMatrixAt(3,m)
   const centre=new Vector3().setFromMatrixPosition(m).applyMatrix4(stack.matrixWorld)
   for(let j=0;j<seats.count;j++)for(const h of [-.011,.011]){
    for(const offset of [-1.5,-.5,.5,1.5]){
     const a=j*Math.PI/2+offset*Math.PI/14
     const dir=new Vector3(Math.sin(a),0,Math.cos(a))
     const origin=centre.clone().add(new Vector3(0,h,0))
     ray.set(origin,dir)
     const shoe=ray.intersectObject(seats,false).find(hit=>hit.instanceId===j)
     ray.set(origin.addScaledVector(dir,.35),dir.negate())
     const rim=ray.intersectObject(stack,false).find(hit=>hit.instanceId===3)
     assert(shoe&&rim)
     near(shoe.point.distanceTo(rim.point),0)
    }
   }
  }
  const deck=k.root.getObjectByName('machine-base')
  // The ruler flags sit on the face, outside the digit column and below
  // the front edge of the pointer throughout the descent.
  near(start.position.y,H)
  const scale=bounds(ruler)
  assert(bounds(start).max.x<bounds(end).min.x)
  assert(bounds(start).min.x>=scale.min.x&&bounds(end).max.x<=scale.max.x+1e-6)
  for(const n of ruler.children.filter(o=>o.material?.map)){
   const b=bounds(n)
   assert(b.max.x<bounds(end).min.x)
  }
  const cycle=8*T+1.22
  for(const view of [0,1,2,3]){
   sim.setView(view)
   for(const t of [0,...Array.from({length:32},(_,j)=>8*T*(j+1)/32),cycle-.01,cycle,0]){
    const dt=view===1?T:Math.min(T,t%cycle/8),delta=acceleration*dt**2*U/2
    sim.update(t);k.root.updateMatrixWorld(true)
    assert(shaft.matrixWorld.equals(fixed))
    near(-wheel.rotation.z*R,delta)
    near(cables[0].scale.y+cables[1].scale.y,2*(Y-H-.365))
    for(const [j,load] of loads.entries()){
     const cable=cables[j],sign=j?1:-1
     near(load.position.y,H-sign*delta)
     near(cable.position.x,sign*R)
     near(cable.position.y+cable.scale.y/2,Y)
     near(cable.position.y-cable.scale.y/2,load.position.y+.365)
     const box=bounds(load)
     floorGap=Math.min(floorGap,box.min.y-deck.position.y)
     const seat=bounds(find('seats-'+j))
     const plate=bounds(load.children.find(o=>o.geometry?.type==='BoxGeometry'))
     near(plate.min.z-seat.max.z,0)
     near(plate.min.z-bounds(find('stack-'+j)).max.z,.019)
     near((seat.min.y+seat.max.y)/2,load.position.y+.006)
     if(values[j]===100){
      const washer=load.children.find(o=>o.isMesh&&!o.isInstancedMesh&&bounds(o).min.z<-.24)
      near(plate.min.z-bounds(washer).max.z,.006)
     }
     if(j){
      const arm=bounds(pointer)
      near(arm.min.x,seat.max.x)
      near(arm.max.x-load.position.x,.4865)
     }
     // Test all surfaces of the sliding stack, clamp and eye against
     // the wheel wherever a load can reach its closest approach.
     if(t===8*T||t===0){
      load.traverse(o=>{
       if(!o.isMesh||o.material.map)return
       if(!o.isInstancedMesh)wheelGap=Math.min(wheelGap,radialLimits(o)[0]-.687)
       else{
        const stack=bounds(o)
        wheelGap=Math.min(wheelGap,Math.hypot(Math.min(Math.abs(stack.min.x),Math.abs(stack.max.x)),Y-stack.max.y)-.687)
       }
      })
     }
    }
    near(pointer.getWorldPosition(new Vector3()).y,H-delta)
    const tip=bounds(pointer)
    tipGap=Math.min(tipGap,tip.min.z-bounds(start).max.z)
    assert(tip.max.x>scale.min.x)
    near(end.position.y,H-acceleration*T**2*U/2)
    const digits=[0,1].map(i=>{
     const c=k.root.getObjectByName('timer-'+i).children
     assert.equal(c.filter(o=>o.visible).length,1)
     return c.findIndex(o=>o.visible)
    })
    assert.equal(10*digits[0]+digits[1],Math.round(dt*100))
    frames++
   }
  }
 }finally{dispose(k.root)}
}
try{
 for(const v of [[100,300,.3],[300,100,.3],[100,150,.3],[150,150,.2],
  [250,300,.25],[300,300,.3],[125,175,.1],[225,200,.15],[275,100,.3]])scene(v)
 assert(floorGap>.36&&tipGap>.009&&wheelGap>.08)
 console.log('apparatus-atwood',{frames,floorGap,tipGap,wheelGap})
}finally{restore()}
