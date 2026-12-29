import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab as p} from '../src/free/primary.js'
import {lab as odometer} from '../src/free/odometer.js'
import {lab as footprint} from '../src/free/footprint.js'

const restore=geometryCanvas(),box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
const pos=o=>o.getWorldPosition(new T.Vector3())
function hit(root,origin,direction){
 const ray=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction))
 const first=ray.intersectObject(root,true)[0]
 assert.ok(first,'missing surface '+origin)
 return first.point
}
let scenes=0,frames=0
function run(lab,values,check){
 const {root,duration,update}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 scenes++
 let start
 for(const t of [...Array.from({length:17},(_,i)=>i/16),.4,.347,0]){
  update(t*duration);root.updateMatrixWorld(true)
  const pose=check(get,t)
  if(!start)start=pose
  else if(!t)assert.deepEqual(pose,start)
  frames++
 }
 dispose(root)
}
try{
 for(const values of [[5,5,5,0,0,0],[0,0,0,5,5,5],[1,0,0,3,0,0]])run(p,values,(get,t)=>{
  const stand=get('stand'),beam=get('seesaw')
  for(const s of [-1,1]){
   const needle=box(get('needle-'+s)),tick=hit(stand,[0,-1.23,s],[0,0,-s])
   near((s>0?needle.min.z:-needle.max.z)-Math.abs(tick.z),.021)
   near(hit(stand,[0,0,s*.73],[1,0,0]).x,.096)
   const angle=beam.rotation.z+Math.PI/48,x=Math.cos(angle),y=Math.sin(angle)
   const shaft=hit(beam,[.14*x,.14*y,s*.73],[-x,-y,0])
   near(Math.hypot(shaft.x,shaft.y),.09*Math.cos(Math.PI/48))
   const stop=get('stop-'+s),c=pos(stop)
   near(hit(stand,[c.x,c.y,-1],[0,0,1]).z,-.4515)
   const gap=-beam.worldToLocal(c).y-.2-stop.geometry.parameters.radiusTop
   assert.ok(gap>=-1e-6)
   if(t===1&&Math.sign(beam.rotation.z)===-s)near(gap,0)
  }
  return [beam.rotation.z]
 })

 for(const d of [1,2,3,4])for(const side of [0,1])run(odometer,[d,7,2,side,0],(get,t)=>{
  const wheel=get('滚轮'),hub=pos(get('轮心')),road=box(get('路面')),r=wheel.scale.x
  const cursor=box(get('读尺针')),rail=box(get('指针导轨'))
  // The shoe surrounds the rail. Check its inner walls and the two
  // supporting chamfers where they meet the upper corners of the rail.
  const shoe=get('读尺针').children.find(o=>o.geometry?.parameters?.shapes?.holes?.length)
  const center=rail.getCenter(new T.Vector3())
  for(const x of [hub.x-.09,hub.x+.09]){
   const inside=[x,center.y,center.z]
   near(rail.min.z-hit(shoe,inside,[0,0,-1]).z,.001)
   near(hit(shoe,inside,[0,0,1]).z-rail.max.z,.001)
   near(rail.min.y-hit(shoe,inside,[0,-1,0]).y,.001)
   for(const z of [rail.min.z,rail.max.z])near(hit(shoe,[x,center.y,z],[0,1,0]).y,rail.max.y)
  }
  assert.ok(cursor.max.y>rail.max.y&&cursor.min.y<rail.min.y)
  assert.ok(cursor.min.x>rail.min.x&&cursor.max.x<rail.max.x)
  near(pos(get('读尺针')).x,hub.x)
  near(hub.x-pos(get('出发线')).x,-wheel.rotation.z*r)
  near(wheel.rotation.z,(side?1:-1)*t*4*Math.PI)
  assert.ok(box(wheel).min.y>=road.max.y-1e-6,'wheel detail below road')
  const p=hit(get('滑车'),[hub.x+r*.112,hub.y,-.18],[1,0,0])
  near(p.x-hub.x,.116*r)
  const axle=get('车轮轴').geometry.parameters.radiusTop
  assert.ok(axle<.116*r*Math.cos(Math.PI/40))
  return [hub.x,cursor.min.x,wheel.rotation.z]
 })

 for(const b of [1,4])for(const o of [0,1,2])for(const c of [0,1,2,3]){
  const v=[b,o,c,6,0,0],data=footprint.measure(v)
  run(footprint,v,(get,t)=>{
   const pan=box(get('承重板')),floor=box(c?get('支脚0'):get('方块')).min.y
   if(t<.4)assert.ok(floor>pan.max.y)
   else near(floor,pan.max.y)
   const meter=get('压强表'),center=pos(meter)
   const shaft=hit(meter,[center.x+.095,center.y,center.z+.18],[-1,0,0])
   near(center.x+.044,shaft.x)
   const pressure=box(get('压力指针')),guide=get('压力尺')
   const tip=pos(get('压力指针')),x=pos(guide).x+.25
   near(hit(guide,[x,tip.y+.081,0],[0,0,-1]).z,pressure.min.z)
   const grid=get('底面轮廓'),origin=pos(grid)
   const u=origin.x-data.width*.103/2,w=origin.y-data.depth*.103/2
   const row=hit(grid,[u+.05,w,1],[0,0,-1]),col=hit(grid,[u,w+.05,1],[0,0,-1])
   near(col.z-row.z,.006)
   near(box(get('接触扫描线')).min.z-col.z,.0045)
   const knob=box(get('slider-footprint-load')),track=get('砝码滑轨')
   near(hit(track,[pos(get('slider-footprint-load')).x,pos(track).y,2],[0,0,-1]).z,knob.min.z)
   let top=box(get('方块')).max.y
   for(let j=0;j<6;j++){
    const mass=box(get('砝码'+j))
    near(mass.min.y,top);near(mass.max.y-mass.min.y,.102)
    near(mass.max.x-mass.min.x,.686)
    top=mass.max.y
   }
   return [top,tip.y,get('压强表针').rotation.z,get('接触扫描线').position.x]
  })
 }
 console.log('p odometer footprint', {scenes,frames})
}finally{restore()}
