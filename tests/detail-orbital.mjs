// node tests/detail-orbital.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibitFor} from '../src/showcase.js'
import {makeKit,dispose} from '../src/primitives.js'
import {orbitalCampus} from '../src/orbital-models.js'
import {Workbench} from '../src/parts.js'

const near=(x,y,tol=1e-6)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const {PI}=Math
const restore=geometryCanvas()
let gap=Infinity,seam=Infinity,frames=0

// Measure every instance in its own assembly coordinates. The radial
// envelopes are invariant under the two independent axial rotations.
function rows(host){
 const inv=host.matrixWorld.clone().invert(),p=new T.Vector3(),rows=[]
 const transform=new T.Matrix4(),local=new T.Matrix4()
 host.traverse(o=>{
  // Exclude lesson-only arrows, the point marker and its guide line.
  if(!o.isMesh||o.parent!==host&&!o.parent.userData.part)return
  const pos=o.geometry.attributes.position
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   transform.multiplyMatrices(inv,o.matrixWorld)
   if(o.isInstancedMesh){o.getMatrixAt(i,local);transform.multiply(local)}
   let min=Infinity,max=-Infinity,inside=Infinity,outside=0
   for(let j=0;j<pos.count;j++){
    p.fromBufferAttribute(pos,j).applyMatrix4(transform)
    const r=Math.hypot(p.x,p.y)
    min=Math.min(min,p.z);max=Math.max(max,p.z)
    inside=Math.min(inside,r);outside=Math.max(outside,r)
   }
   assert(Number.isFinite(min+max+inside+outside))
   rows.push({o,min,max,inside,outside})
  }
 })
 return rows
}

// Ends of open lattice members terminate on chords or saddle shoes.
function truss(host,expected){
 const chords=[],shoes=[],ends=[]
 const tip=(m,z)=>new T.Vector3(0,0,z).applyMatrix4(m)
 for(const row of host.children.filter(o=>o.isInstancedMesh)){
  const m=new T.Matrix4(),size=new T.Vector3()
  for(let j=0;j<row.count;j++){
   row.getMatrixAt(j,m)
   size.setFromMatrixScale(m)
   if(row.name.startsWith('web.'))ends.push(tip(m,-.5),tip(m,.5))
   if(row.name.startsWith('pipe.')&&size.z>.9&&size.x<.03)
    chords.push(new T.Line3(tip(m,-.5),tip(m,.5)))
   if(row.name==='box.gray'&&Math.abs(size.z-.25)<1e-6)shoes.push(m.clone().invert())
  }
 }
 assert.equal(ends.length,expected*2)
 const q=new T.Vector3()
 for(const p of ends){
  const onBar=chords.some(line=>line.closestPointToPoint(p,true,q).distanceTo(p)<1e-6)
  const onShoe=shoes.some(m=>{
   q.copy(p).applyMatrix4(m)
   return Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<.5
  })
  assert(onBar||onShoe,'桁架腹杆端点没有落到弦杆或鞍座')
 }
}

function rotor(host,items){
 const rings=items.filter(r=>r.o.name==='回转套环').sort((a,b)=>a.min-b.min)
 assert.equal(rings.length,5)
 for(let j=1;j<rings.length;j++)near(rings[j-1].max,rings[j].min)
 // Adjacent ends must clear even with the outer bevel vertices included.
 for(const o of host.children.filter(c=>c.geometry?.type==='ExtrudeGeometry')){
  const p=o.geometry.attributes.position
  let closest=Infinity
  for(let j=0;j<p.count;j++){
   const d=p.getX(j)*Math.sin(PI/o.count)-Math.abs(p.getY(j))*Math.cos(PI/o.count)
   closest=Math.min(d,closest)
  }
  assert(closest>0,'相邻舱段倒角搭接')
  seam=Math.min(seam,2*closest*host.scale.x)
 }
}

function movingEnvelope(root,items){
 const sleeves=items.filter(({o})=>o.geometry.type==='LatheGeometry')
 const bore=Math.min(...sleeves.map(({o,inside})=>inside*Math.cos(PI/o.geometry.parameters.segments)))
 for(const row of items)assert(row.inside>bore,'有构件侵入轴孔')
 const start=Math.min(...items.map(r=>r.min))*root.scale.z
 const end=Math.max(...items.map(r=>r.max))*root.scale.z
 return ()=>({min:root.position.z+start,max:root.position.z+end,bore:root.scale.x*bore})
}

// The raised pads, exposed rim and central seal have different heights.
// Project the actual foot corners and both seal edges onto their own
// landing, then compare in hub coordinates throughout the split.
function dockingContacts(ship,hub){
 const probes=[],m=new T.Matrix4(),down=new T.Vector3(0,0,-1).transformDirection(hub.matrixWorld)
 function probe(v){
  const p=hub.worldToLocal(ship.localToWorld(v.clone()))
  const ray=new T.Raycaster(hub.localToWorld(p.setZ(2.1)),down)
  const face=ray.intersectObject(hub)[0]
  assert(face,'对接脚或密封套悬空')
  probes.push({v,contact:hub.worldToLocal(face.point)})
 }
 for(const finish of ['amber','titanium']){
  const feet=ship.getObjectByName('box.'+finish)
  let n=0
  for(let i=0;i<feet.count;i++){
   feet.getMatrixAt(i,m)
   if(m.elements[14]>=0)continue
   for(const x of [-.5,0,.5])for(const y of [-.5,0,.5])probe(new T.Vector3(x,y,-.5).applyMatrix4(m))
   n++
  }
  assert.equal(n,3)
 }
 const seal=ship.children.find(o=>o.geometry?.type==='LatheGeometry')
 const {points,segments}=seal.geometry.parameters
 for(let i=0;i<segments;i++)for(const r of [points[0].x,points[1].x]){
  const a=2*PI*i/segments
  probe(new T.Vector3(r*Math.sin(a),-r*Math.cos(a),points[0].y))
 }
 const p=new T.Vector3()
 return travel=>{
  m.copy(hub.matrixWorld).invert().multiply(ship.matrixWorld)
  for(const {v,contact} of probes){
   p.copy(v).applyMatrix4(m).sub(contact)
   near(p.x,0);near(p.y,0);near(p.z,travel,1e-7)
  }
 }
}

function motion(engine,k,radius,rpm,preview){
 const [outer,inner,hub,wings,ship]=engine.components
 const state=()=>{
  const values=[]
  k.root.updateMatrixWorld(true)
  k.root.traverse(o=>values.push(...o.matrixWorld.elements))
  assert(values.every(Number.isFinite))
  return values
 }
 const pose=(u,t)=>{engine.split(u);engine.advanceAt(t);return state()}
 const initial=pose(0,0),fixed=rows(hub)
 const moving=[outer,inner,wings].map(o=>{
  const elements=rows(o)
  if(o!==wings)rotor(o,elements)
  return movingEnvelope(o,elements)
 })
 const contact=dockingContacts(ship,hub)
 const speed=rpm*PI/30
 near(engine.actual.acceleration,radius*speed**2)
 near(engine.actual.period,60/rpm)
 for(let j=0;j<=64;j++){
  const u=1-Math.abs(j/32-1),t=engine.actual.period*j/32
  pose(u,t)
  near(outer.rotation.z,.048+t*(preview?.098:speed))
  near(inner.rotation.z,.29-.116*t)
  near(hub.rotation.z,0);near(wings.rotation.z,.029)
  const [front,rear,solar]=moving.map(read=>read())
  assert(front.min>rear.max&&rear.min>solar.max,'相邻总成轴向间距不足')
  for(const part of [front,rear,solar]){
   for(const r of fixed){
    if(part.min>r.max||part.max<r.min)continue
    const clearance=part.bore-r.outside
    assert(clearance>0,'回转或轴向拆分过程中擦碰中央轴舱 '+clearance)
    gap=Math.min(gap,clearance)
   }
  }
  contact(1.208*u)
  frames++
 }
 assert.deepEqual(pose(0,0),initial)
 if(preview){
  engine.setMode('shell')
  for(const t of [1.5*PI/.66,.5*PI/.66]){
   pose(0,t)
   near(ship.position.z,2.046+.39*(1+.941*Math.sin(t*.66)))
   contact(.39*(1+.941*Math.sin(t*.66)))
  }
  engine.setMode('flow')
  assert(!inner.visible&&!ship.visible&&!wings.visible&&outer.visible&&hub.visible)
  engine.setMode('cut')
  assert(engine.components.every(o=>o.visible))
  pose(0,0)
 }
}

function panelCouplings({engine,k,config,list,find}){
 const boom=engine.components[3],boards=list.filter(p=>p.name==='太阳电池板')
 assert.equal(list.length,162)
 for(const [index,name] of [[1,'旋转居住环'],[2,'居住环舱段'],[26,'环舱观察带'],
  [50,'辅助舱环'],[83,'中央轴舱'],[112,'抛物面通信天线'],[113,'太阳翼'],[114,'太阳电池板'],[162,'接驳飞船']]){
  assert.equal(list[index-1].name,name)
 }
 assert.equal(boards.length,16)
 const frames=new Set(),axis=new T.Vector3(),p=new T.Vector3()
 const brackets=boom.children.find(c=>c.name==='pipe.foil')
 const pivots=boom.children.find(c=>c.name==='pipe.amber')
 assert.equal(brackets.count,32);assert.equal(pivots.count,32)
 const m=new T.Matrix4()
 for(const item of boards){
  const board=item.node
  const skin=board.children.find(c=>c.material.map)
  const rear=board.children.find(c=>c.material.vertexColors)
  for(const child of [skin,rear])assert.equal(find([{object:child}]).code,item.code)
  frames.add(rear.geometry)
  const s=Math.sign(board.position.y),local=board.matrix.clone().invert()
  const halfHeight=skin.geometry.parameters.height/2
  let attachments=0
  for(let j=0;j<brackets.count;j++){
   brackets.getMatrixAt(j,m)
   axis.set(0,0,.5).applyMatrix4(m)
   if(Math.abs(axis.x-board.position.x)>.1||Math.sign(axis.y)!==s)continue
   axis.applyMatrix4(local)
   attachments++
   near(Math.abs(axis.x),.048)
   pivots.getMatrixAt(j,m)
   near(p.set(0,0,-.5).applyMatrix4(m).applyMatrix4(local).distanceTo(axis),0)
   const contact=p.set(0,0,.5).applyMatrix4(m).applyMatrix4(local)
   const bearing=new T.Vector3(axis.x,-s*.507,0)
   near(contact.distanceTo(bearing),.017)
   near(axis.distanceTo(bearing),.035)
   const pins=rear.geometry.attributes.position
   let support=-Infinity
   const outward=contact.clone().sub(bearing).normalize()
   for(let n=0;n<pins.count;n++){
    const v=new T.Vector3().fromBufferAttribute(pins,n)
    // Omit the wider retaining caps that begin at the same axial plane.
    if(Math.abs(Math.abs(v.x)-.106)<1e-6&&Math.hypot(v.y-bearing.y,v.z)<.02)
     support=Math.max(support,v.sub(bearing).dot(outward))
   }
   near(support,.017)
   // All vertices of both support arms must stay on the inward
   // side of the active rectangle, including the wide clevis ends.
   for(const row of [brackets,pivots]){
    row.getMatrixAt(j,m)
    const pos=row.geometry.attributes.position
    for(let n=0;n<pos.count;n++){
     p.fromBufferAttribute(pos,n).applyMatrix4(m).applyMatrix4(local)
     assert(s*p.y< -halfHeight)
    }
   }
  }
  assert.equal(attachments,2)
 }
 assert.equal(frames.size,2)
 const work=new Workbench({k,config,scene:new T.Scene()})
 const panel=work.list.find(p=>p.code==='P114')
 const before=panel.node.position.clone()
 work.moves.set(panel,.37);work.apply()
 assert(panel.node.position.distanceTo(before)>.1)
 work.restore()
 assert.deepEqual(panel.node.position,before)
 work.clear()
}

try{
 const scene=await inspectScene(exhibitFor('station'))
 const {engine,k}=scene
 try{
  motion(engine,k,100,2,true)
  truss(engine.components[0],132)
  truss(engine.components[1],88)
  truss(engine.components[3],144)
  panelCouplings(scene)
  let calls=0,triangles=0
  k.root.traverseVisible(o=>{
   if(!o.isMesh)return
   calls++
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
  })
  assert(calls<275&&triangles<202500)
  console.log('station',scene.list.length,'个可拆项，初始几何',calls,'次提交，',triangles,'个三角形')
 }finally{dispose(k.root)}
 for(const radius of [60,100,140]){
  const rpm=radius===60?1:radius===100?2:4
  const kit=makeKit(),campus=orbitalCampus(kit,[radius,rpm],3)
  try{
   const [hull,,hub]=campus.components
   assert.equal(kit.controls.get(hull).index,1)
   assert.equal(kit.controls.get(hub).index,0)
   motion(campus,kit,radius,rpm,false)
   kit.ticks[0](.25)
   near(hull.rotation.z,.048+16*(3+.25)*rpm*PI/30)
  }finally{dispose(kit.root)}
 }
 console.log(frames,'帧，最小轴系径向间隙',gap.toFixed(5),'，最小舱段缝宽',seam.toFixed(5))
}finally{restore()}
