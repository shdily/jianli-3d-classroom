import assert from 'node:assert/strict'
import * as T from 'three'
import {experiments} from '../src/calorimeter.js'
import {makeKit,dispose} from '../src/primitives.js'

const [cal]=experiments,V=T.Vector3
const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
const previous=globalThis.document
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new V())
const layouts=[...cal.presets.map(p=>p.values),...['min','max'].map(key=>cal.params.map(p=>p[key])),
 [200,50,90,0],[50,200,40,200]]
let contacts=0,frames=0,worst=0,minGap=Infinity

// Opposing rays find the actual mating surfaces. A box intersection alone
// cannot tell a flush joint from the socket cutting into the gauge barrel.
function contact(lower,upper,point){
 const height=(node,sign)=>{
  const ray=new T.Raycaster(point.clone().setY(point.y-sign*.5),new V(0,sign,0))
  const hit=ray.intersectObject(node,true)[0]
  assert(hit,'未接触 '+node.name)
  return hit.point.y
 }
 const gap=height(upper,1)-height(lower,-1)
 assert(Math.abs(gap)<2e-7,lower.name+' / '+upper.name+' '+gap)
 worst=Math.max(worst,Math.abs(gap))
 contacts++
}

function inspect(values){
 const k=makeKit(),get=name=>k.root.getObjectByName(name)
 try{
  cal.build(k,values)
  function frame(t){
   for(const tick of k.ticks)tick(t)
   k.root.updateMatrixWorld(true)
   frames++
  }
  frame(0)
  const dial=get('temperature-dial'),sensor=get('sensor'),socket=get('sensor-socket')
  const edge=bounds(dial).min.x,seat=world(sensor).setY(bounds(sensor).max.y)
  // The whole sensor end lands on the socket. The opposite side wraps
  // the curved face across four facets, clear of the larger front bezel.
  for(let i=0;i<16;i++){
   const a=(i+.2)*Math.PI/8
   contact(sensor,socket,seat.clone().add(new V(.06*Math.sin(a),0,.06*Math.cos(a))))
  }
  for(const x of [-.103,-.037,.037,.103])for(const z of [-.085,.003,.071])
   contact(socket,dial,seat.clone().add(new V(x,0,z)))
  assert(bounds(socket).max.z<bounds(dial.children[1]).min.z)
  const bushing=k.root.getObjectsByProperty('name','cup-bushing').find(o=>Math.abs(world(o).x-seat.x)<1e-7)
  assert(bounds(socket).min.y>bounds(bushing).max.y)
  assert(bounds(get('mixed-water')).containsBox(bounds(get('sensor-tip'))))

  const wheel=get('stir-wheel'),pad=get('stir-saddle'),crank=get('stir-crank'),grip=get('stir-grip')
  const start=world(crank)
  // Check the swept volume between frames as well as the contact patches.
  const pos=pad.geometry.attributes.position,p=new V()
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).applyMatrix4(pad.matrix)
   minGap=Math.min(minGap,edge-world(wheel).x-Math.hypot(p.x,p.z))
  }
  assert(minGap>.004)
  for(const j of [...Array.from({length:25},(_,i)=>i),13,0]){
   frame(j*2*Math.PI/(24*2.8))
   if(j===12)assert(world(crank).distanceTo(start)>.53)
   if(j===0)assert(world(crank).distanceTo(start)<1e-9)
   for(const dx of [-.007,.003])for(const z of [-.051,.001,.051]){
    const point=new V(crank.position.x+dx,wheel.position.y,z)
    contact(wheel,pad,wheel.parent.localToWorld(point))
   }
   for(let i=0;i<8;i++){
    const a=(i+.23)*Math.PI/4
    const point=world(crank).add(new V(.048*Math.sin(a),0,.048*Math.cos(a)))
    contact(pad,crank,point)
    contact(crank,grip,point)
   }
  }
 }finally{dispose(k.root)}
}
try{
 for(const values of layouts)inspect(values)
 console.log(cal.id,{layouts:layouts.length,frames,contacts,worst,minGap})
}finally{
 if(previous===undefined)delete globalThis.document
 else globalThis.document=previous
}
