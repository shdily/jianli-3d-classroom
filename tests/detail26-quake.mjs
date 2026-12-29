import assert from 'node:assert/strict'
import {Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {quake,network,rayTimes} from '../src/landscape-quake.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {inherited} from '../src/museum.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const world=o=>o.getWorldPosition(new Vector3())
const framesByView=[0,0,0,0],counts=[]
const stationNames=['A 台站','B 台站','C 台站']
const common=['实验底座','方位与地标','地表方格网','定位圆弧','震中标记',...stationNames]
const assembly=o=>inherited(o,'assembly')?.name
let peak=0,triangles=0,scenes=0,contactError=0,contacts=0
function seated(a,b){
 contactError=Math.max(contactError,Math.abs(a-b))
 near(a,b);contacts++
}
function rows(group){
 return group.children.filter(o=>o.isInstancedMesh).flatMap(o=>Array.from({length:o.count},(_,i)=>{
  const m=new Matrix4()
  o.getMatrixAt(i,m)
  const shape=o.geometry,pos=shape.attributes.position
  return {o,m,shape,p:new Vector3().setFromMatrixPosition(m),s:new Vector3().setFromMatrixScale(m),
   points:()=>Array.from({length:pos.count},(_,j)=>new Vector3().fromBufferAttribute(pos,j).applyMatrix4(m))}
 }))
}
function snapshot(k,view){
 let calls=0,faces=0
 k.root.traverseVisible(o=>{
  if(!o.isMesh)return
  assert(assembly(o),'unassigned mesh '+o.parent.name)
  calls++
  faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1)
 })
 peak=Math.max(peak,calls);triangles=Math.max(triangles,faces)
 const sheet=new AssemblySheet(k.root)
 try{
  const names=sheet.list.map(item=>item.name)
  const expected=[...common]
  if(view===2)expected.push('地下震源','地震波路径')
  else expected.push('地层剖面')
  if(view===0||view===3)expected.push('到时差记录板','台站读数窗')
  assert.deepEqual(names.sort(),expected.sort())
  assert(sheet.list.every(item=>item.note?.length>=25&&item.diameter>0&&item.body.children.length>0))
  assert.equal(sheet.list.reduce((n,item)=>n+item.body.children.length,0),calls)
  counts[view]??=names.length
  assert.equal(names.length,counts[view])
  framesByView[view]++
 }finally{sheet.dispose()}
}

// Raycast directly against the machined surfaces, including the rounded
// backing plates. Their enclosing boxes also cover space outside the bevel.
function checkScreen(g){
 const items=rows(g),back=items.find(item=>item.p.length()<1e-7)
 const face=items.find(item=>item.s.x>.8*back.s.x&&item.p.z>0)
 seated(back.s.z/2,face.p.z-face.s.z/2)
 const direction=new Vector3(0,0,1).transformDirection(g.matrixWorld)
 const fasteners=items.filter(item=>Math.abs(item.s.x-.032)<1e-6||Math.abs(item.s.x-.04)<1e-6)
 assert.equal(fasteners.length,4)
 for(const bolt of fasteners){
  const front=Math.max(...bolt.points().map(p=>p.z))
  const from=g.localToWorld(new Vector3(bolt.p.x,bolt.p.y,front-.08))
  const hit=new Raycaster(from,direction).intersectObject(back.o)
   .find(h=>h.distance>.079999)
  assert(hit)
  seated(hit.distance,.08)
 }
}
function checkReceiver(station,i,k){
 const members=rows(station)
 const cabinet=members.find(o=>Math.abs(o.s.x-.551)<1e-6)
 const roof=members.find(o=>Math.abs(o.s.x-.588)<1e-6)
 const vents=members.filter(o=>Math.abs(o.s.x-.379)<1e-6)
 const windows=members.filter(o=>Math.abs(o.s.x-.047)<1e-6)
 const pads=members.filter(o=>Math.abs(o.s.x-.083)<1e-6)
 assert.deepEqual([vents.length,windows.length,pads.length],[3,5,4])
 for(const vent of vents)seated(Math.max(...vent.points().map(p=>p.z)),-cabinet.s.z/2)
 for(const window of windows)seated(Math.min(...window.points().map(p=>p.z)),cabinet.s.z/2)
 for(const pad of pads)seated(Math.min(...pad.points().map(p=>p.y)),roof.p.y+roof.s.y/2)
 const sign=station.getObjectByName('station letter '+i)
 checkScreen(sign)
 const support=members.find(o=>o.s.x===1),mast=members.find(o=>Math.abs(o.s.x-.026)<1e-6)
 const forward=new Vector3(0,0,1)
 // Both ends of the saddle are cut to the actual contacting faces.
 for(const p of support.points()){
  if(p.z>.1){
   const local=sign.worldToLocal(station.localToWorld(p))
   seated(local.z,-.0495)
   assert(Math.abs(local.x)<.17&&Math.abs(local.y)<.16)
  }else{
   const from=station.localToWorld(new Vector3(p.x,p.y,.06))
   const hit=new Raycaster(from,forward.clone().negate()).intersectObject(mast.o)[0]
   assert(hit)
   seated(.06-hit.distance,p.z)
  }
 }
 assert.deepEqual(k.controls.get(station),{index:3,value:i})
 station.traverse(o=>assert.equal(assembly(o),stationNames[i]))
}
function scene(values){
 const k=makeKit()
 try{
  const model=quake.build(k,values),get=name=>k.root.getObjectByName(name)
  const [east,north,depth,index]=values
  const receivers=network.map((_,i)=>get('receiver '+'ABC'[i]))
  const times=rayTimes(values),lag=times[index]
  const source=get('hypocentre'),epic=get('epicentre'),chart=get('lag chart'),window=get('selected gap')
  const clock=chart.children.find(o=>o.isGroup)
  const fronts=source.parent.children.filter(o=>o.isGroup&&o!==source)
  k.root.updateMatrixWorld(true)
  receivers.forEach((station,i)=>checkReceiver(station,i,k))
  checkScreen(chart);checkScreen(window)
  assert.equal(assembly(get('station times')),'到时差记录板')
  assert.equal(assembly(get('selected gap face')),'台站读数窗')
  assert.deepEqual(k.labels.map(o=>o.anchor.parent),[...receivers,source,epic])
  near(world(source).x,east*.167);near(world(source).z,-north*.167)
  near(world(epic).x,world(source).x);near(world(epic).z,world(source).z)
  near(world(receivers[index]).y-world(source).y,depth*.167)
  assert.equal(fronts.length,6)
  for(let view=0;view<4;view++)for(const t of [0,lag.p/2,lag.p,lag.s,lag.s+.47,8.99,9.03,.24]){
   model.setView(view);model.update(t);k.root.updateMatrixWorld(true)
   near(clock.position.x,5.049*(.091*(t%9)-.39))
   for(const [i,station] of receivers.entries()){
    const rings=station.children.filter(o=>o.isGroup&&o.children.some(n=>n.geometry?.type==='TorusGeometry'))
    assert.equal(rings.length,2)
    for(const [j,eta] of [times[i].p,times[i].s].entries()){
     const front=fronts[2*i+j],u=t%9
     assert.equal(assembly(front),'地震波路径')
     assert.equal(front.visible,u+1e-10<eta)
     assert.equal(rings[j].visible,u+1e-10>=eta&&u+1e-10<eta+.47)
     near(world(front).distanceTo(world(source).lerp(world(station),Math.min(1,u/eta))),0)
    }
   }
   snapshot(k,view)
  }
  scenes++
 }finally{dispose(k.root)}
}
for(const values of quake.presets.map(p=>p.values))scene(values)
for(const east of [-6,6])for(const north of [-6,6])for(const depth of [4,12])for(let i=0;i<3;i++)scene([east,north,depth,i])
assert(peak<=55&&triangles<22000)
console.log({scenes,framesByView,counts,peak,triangles,contacts,contactError})
