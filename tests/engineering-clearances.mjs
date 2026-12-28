// Check selected mating surfaces on the actual preview assemblies during
// movement and disassembly. Measurements are in model units.
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibits} from '../src/showcase.js'
import {dispose} from '../src/primitives.js'

const box=node=>new T.Box3().setFromObject(node,true)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const radiusX=p=>Math.hypot(p.y,p.z),radiusY=p=>Math.hypot(p.x,p.z),radiusZ=p=>Math.hypot(p.x,p.y)
function span(node,reference,project){
 const local=new T.Matrix4().copy(reference.matrixWorld).invert()
 const transform=new T.Matrix4(),instance=new T.Matrix4(),v=new T.Vector3()
 let min=Infinity,max=-Infinity
 node.traverse(o=>{
  if(!o.isMesh)return
  const vertices=o.geometry.attributes.position
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   transform.multiplyMatrices(local,o.matrixWorld)
   if(o.isInstancedMesh){o.getMatrixAt(i,instance);transform.multiply(instance)}
   for(let j=0;j<vertices.count;j++){
    const d=project(v.fromBufferAttribute(vertices,j).applyMatrix4(transform))
    min=Math.min(min,d);max=Math.max(max,d)
   }
  }
 })
 assert(Number.isFinite(min+max))
 return {min,max}
}

// A closed, consistently wound blade has one reverse for every directed edge.
function closedBlade(o){
 const ids=o.geometry.index.array,n=o.geometry.attributes.position.count,edges=new Set()
 const p=o.geometry.attributes.position,a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 let signedVolume=0
 for(let i=0;i<ids.length;i+=3){
  a.fromBufferAttribute(p,ids[i]);b.fromBufferAttribute(p,ids[i+1]);c.fromBufferAttribute(p,ids[i+2])
  signedVolume+=a.dot(b.cross(c))/6
 }
 assert(signedVolume>0,'inward-facing blade')
 for(let i=0;i<ids.length;i++){
  const a=ids[i],b=ids[i%3===2?i-2:i+1]
  assert(a!==b&&!edges.has(n*a+b),'duplicate or degenerate blade edge')
  edges.add(n*a+b)
 }
 for(const edge of edges)assert(edges.has((edge%n)*n+Math.floor(edge/n)),'open blade end')
}

function piston({engine,part}){
 const {cycles}=engine.drive
 const pan=engine.h.pan.children.find(o=>o.geometry.type==='BoxGeometry'&&Math.abs(o.position.y+1.637)<1e-5)
 assert.equal(cycles.length,4)
 for(const [i,{piston}] of cycles.entries()){
  const bore=part((i+1)+' 号缸套剖面').geometry.parameters.radiusTop
  assert(span(piston,piston,radiusY).max<bore,'piston against liner')
 }
 return ()=>{
  const top=box(pan).max.y
  for(const {rod} of cycles)assert(box(rod).min.y>top,'rod against oil pan')
 }
}

function edrive({named,part,entry}){
 const rotor=named('rotor'),iron=named('定子铁芯'),diff=named('differential')
 const half=part('右半轴组件'),joint=half.children.find(o=>o.userData.part==='内侧万向节壳体')
 const outlet=named('gear-cover').children.find(o=>o.isGroup&&o.position.y<0)
 const end=diff.children.find(o=>o.isMesh&&!o.isInstancedMesh&&box(o).max.x>1.55)
 assert(span(end,diff,radiusX).min>span(joint,diff,radiusX).max,'differential bore against CV joint')
 const lip=outlet.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&box(o).max.x>1.65)
 assert.equal(lip.length,2)
 const exitRadius=Math.min(...lip.map(o=>span(o,outlet,radiusX).min))
 assert(exitRadius>span(half,outlet,radiusX).max,'cover cannot slide over dust boot')
 return ()=>{
  near(rotor.position.y,iron.position.y);near(rotor.position.z,iron.position.z)
  near(rotor.rotation.x,-entry.value[1]*diff.rotation.x)
  near(diff.rotation.x,named('half-shafts').rotation.x)
  assert(box(lip[0]).min.x>box(part('差速器壳盖螺栓')).max.x,'cover against cap bolts')
 }
}

function drone({all}){
 const blades=all('三叶旋翼'),guards=all('旋翼防护外环'),fixed=all('电机固定部分'),rotors=all('电机转动部分')
 assert.equal(blades.length,4)
 const starts=blades.map(b=>b.parent.rotation.y)
 for(const blade of blades){
  const sets=blade.children.filter(o=>o.isInstancedMesh)
  assert.equal(sets.length,3)
  for(const o of sets){assert.equal(o.count,3);closedBlade(o)}
 }
 return t=>{
  for(const [i,b] of blades.entries()){
   const center=b.parent.parent.position
   if(t>0)assert((b.parent.rotation.y-starts[i])*center.x*center.z<0,'rotor handedness')
   assert(span(b,guards[i],radiusY).max<span(guards[i],guards[i],radiusY).min,'blade against guard')
   assert(box(rotors[i]).min.y>box(fixed[i]).max.y,'motor rotor against stator')
  }
 }
}

function submarine({all}){
 const props=all('螺旋桨与桨毂'),liners=all('导管内衬'),pads=all('夹指衬垫')
 assert.equal(props.length,2);assert.equal(pads.length,4)
 const starts=props.map(p=>p.parent.rotation.z)
 for(const p of props)closedBlade(p.children[0])
 return t=>{
  const angles=props.map((p,i)=>p.parent.rotation.z-starts[i])
  near(angles[0],-angles[1])
  if(t>0)assert(angles[0]!==0)
  for(const [i,p] of props.entries()){
   const duct=liners[i].parent
   assert(span(p,duct,radiusZ).max<span(liners[i],duct,radiusZ).min,'propeller against duct')
  }
  for(const pad of pads){
   const finger=pad.parent,sign=Math.sign(finger.position.y)
   assert(span(finger,finger.parent,v=>sign*v.y).min>0,'opposing gripper jaws')
  }
 }
}

function station({engine,namedAll}){
 const [outer,inner,hub,,ship]=engine.components
 const collars=namedAll('回转套环')
 assert.equal(collars.length,10)
 const spine=[],m=new T.Matrix4(),center=new T.Vector3(),size=new T.Vector3()
 for(const row of hub.children.filter(o=>o.name.startsWith('cylinder.'))){
  for(let i=0;i<row.count;i++){
   row.getMatrixAt(i,m);center.setFromMatrixPosition(m);size.setFromMatrixScale(m)
   if(Math.hypot(center.x,center.y)<1e-6)spine.push({min:center.z-size.z/2,max:center.z+size.z/2,r:size.x})
  }
 }
 assert(spine.length>0)
 const a=outer.rotation.z,b=inner.rotation.z
 return (t,u)=>{
  if(t>0)assert((outer.rotation.z-a)*(inner.rotation.z-b)<0,'counter-rotating habitats')
  for(const collar of collars){
   const z=span(collar,hub,v=>v.z),bore=span(collar,hub,radiusZ).min
   const stack=spine.filter(c=>c.max>=z.min&&c.min<=z.max)
   if(t===0)assert(stack.length,'assembled collar lacks central support')
   assert(stack.every(c=>c.r<bore),'collar against pressure vessel')
  }
  // The six feet land on alternating raised pads and exposed rim sectors.
  // Measure every vertex behind the tallest pad against the face beneath it.
  const front=span(hub,hub,v=>v.z).max,travel=1.208*u
  const down=new T.Vector3(0,0,-1).transformDirection(hub.matrixWorld)
  const gap=span(ship,hub,v=>{
   if(v.z>front+travel+1e-6)return v.z-front
   const origin=hub.localToWorld(new T.Vector3(v.x,v.y,front+.1))
   const hit=new T.Raycaster(origin,down).intersectObject(hub)[0]
   assert(hit,'unsupported docking face')
   return v.z-hub.worldToLocal(hit.point).z
  })
  near(gap.min,travel)
 }
}

function turbofan({engine,part,list,named,namedAll}){
 const {low,lowComp,lowTurbine,high,highTurbine,center}=engine
 const rows=[...new Set(list.filter(p=>/叶/.test(p.name)).map(p=>p.node))].sort((a,b)=>box(a).min.x-box(b).min.x)
 assert.equal(rows.length,28)
 for(const row of rows)closedBlade(row)
 const discs=[]
 for(const [spool,n] of [['低压',7],['高压',7]]){
  const shaft=part(spool==='低压'?'低压轴':'高压空心轴')
  const hubs=namedAll(spool+'轮盘')
  assert.equal(hubs.length,n)
  const seat=span(shaft,center,radiusX).max,axial=box(shaft)
  for(const hub of hubs){
   near(span(hub,center,radiusX).min,seat)
   assert(box(hub).min.x>=axial.min.x&&box(hub).max.x<=axial.max.x,'unsupported disc')
   discs.push(hub)
  }
 }
 const guide=named('风扇导叶支承环'),outer=named('燃烧室外衬'),inner=named('燃烧室内衬')
 const inlet=part('高压压气机第 6 级静叶'),outlet=part('高压涡轮导向叶片')
 const stators=rows.filter(o=>/静叶|导向叶片/.test(o.userData.part))
 return t=>{
  if(t>0)assert(high.rotation.x<low.rotation.x&&low.rotation.x<0,'two spool speeds')
  near(low.rotation.x,lowComp.rotation.x);near(low.rotation.x,lowTurbine.rotation.x)
  near(high.rotation.x,highTurbine.rotation.x)
  assert(span(part('低压轴'),center,radiusX).max<span(part('高压空心轴'),center,radiusX).min,'concentric shafts')
  const limits=rows.map(box)
  for(let i=1;i<rows.length;i++)assert(limits[i-1].max.x<limits[i].min.x,rows[i].userData.part+' axial clearance')
  assert(limits[0].max.x<box(guide).min.x,'fan against guide mount')
  assert(box(inlet).max.x<box(outer).min.x&&box(outer).max.x<box(outlet).min.x,'combustor against vanes')
  const fixed=stators.map(box),inside=box(inner)
  for(const disc of discs){
   const d=box(disc)
   assert(fixed.every(v=>v.min.x>d.max.x||v.max.x<d.min.x),'rotating disc against stator')
   assert(inside.min.x>d.max.x||inside.max.x<d.min.x,'rotating disc against combustion liner')
  }
 }
}

function watch({part}){
 const stack=['时针','分针','秒针','表镜'].map(part)
 return ()=>{
  for(let i=1;i<stack.length;i++)assert(box(stack[i-1]).max.z<box(stack[i]).min.z,stack[i].userData.part+' clearance')
 }
}

const checks={piston,edrive,drone,submarine,station,turbofan,watch}
const restore=geometryCanvas()
try{
 for(const id of Object.keys(checks)){
  const entry=exhibits.find(e=>e.id===id)
  const {engine,k,list}=await inspectScene(entry,id==='watch'?'shell':entry.alt||'cut')
  try{
   function pose(t,u){
    engine.split(u);engine.advanceAt(t);k.flush?.();k.root.updateMatrixWorld(true)
   }
   function state(){
    const matrices=[]
    k.root.traverse(o=>matrices.push(...o.matrixWorld.elements))
    assert(matrices.every(Number.isFinite))
    return matrices
   }
   const named=name=>k.root.getObjectByName(name),namedAll=name=>k.root.getObjectsByProperty('name',name)
   const all=name=>[...new Set(list.filter(p=>p.name===name).map(p=>p.node))]
   const part=name=>{const [node]=all(name);assert(node,name);return node}
   pose(0,0)
   const start=state(),check=checks[id]({engine,entry,list,part,all,named,namedAll})
   for(let i=0;i<=32;i++){
    const t=i/4,u=1-Math.abs(1-i/16)
    pose(t,u);check(t,u)
    if(i===16)assert.notDeepEqual(state(),start,id+' disassembly')
   }
   if(id==='piston')for(let i=0;i<32;i++){
    engine.driveAt(i*Math.PI/16);k.root.updateMatrixWorld(true);check()
   }
   if(id==='submarine')for(const side of [-1,1]){
    const t=(1.5*Math.PI-side)/1.21
    pose(t,0);check(t)
   }
   pose(0,0)
   assert.deepEqual(state(),start,id+' reset')
   console.log(id,'motion, selected clearances and reset OK')
  }finally{dispose(k.root)}
 }
}finally{restore()}
