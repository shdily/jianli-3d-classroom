import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas,inspectScene} from '../scripts/parts.mjs'
import {exhibitFor} from '../src/showcase.js'
import {makeKit,dispose} from '../src/primitives.js'
import {orbitalCampus} from '../src/orbital-models.js'

const restore=geometryCanvas()
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const V=(...p)=>new T.Vector3(...p)
function matrix(mesh,i){
 const m=new T.Matrix4()
 mesh.getMatrixAt(i,m)
 return m
}
function vertices(mesh,m=new T.Matrix4()){
 const p=mesh.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>V().fromBufferAttribute(p,i).applyMatrix4(m))
}
function ray(node,origin,direction){
 return new T.Raycaster(node.localToWorld(origin),direction.transformDirection(node.matrixWorld))
}
function minZ(node){
 let z=Infinity
 node.traverse(o=>{
  if(!o.isMesh)return
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   const world=o.isInstancedMesh?o.matrixWorld.clone().multiply(matrix(o,j)):o.matrixWorld
   for(const p of vertices(o,world))z=Math.min(z,p.z)
  }
 })
 return z
}

function antenna(hub,find){
 const dish=hub.children.find(c=>c.userData.part==='抛物面通信天线')
 const shell=dish.getObjectByName('天线反射面'),feed=dish.getObjectByName('天线馈源')
 const profile=vertices(shell)
 const r=Math.max(...profile.map(p=>Math.hypot(p.x,p.y))),h=Math.max(...profile.map(p=>p.z))
 const f=r*r/(4*h)
 near(feed.position.distanceTo(V(0,0,f)),0)
 for(const p of profile){
  const err=p.z-(p.x*p.x+p.y*p.y)/(4*f)
  near(Math.min(Math.abs(err),Math.abs(err+.011)),0)
 }
 // Test the rendered front face and specular reflection, not just its rim.
 for(const u of [.25,.5,.75,.875]){
  const hit=ray(dish,V(r*u,0,.55),V(0,0,-1)).intersectObject(shell)[0]
  assert(hit,'reflector faces away from incoming rays')
  const point=dish.worldToLocal(hit.point)
  const normal=V(-point.x,-point.y,2*f).normalize()
  const reflected=V(0,0,-1).reflect(normal)
  near(reflected.distanceTo(feed.position.clone().sub(point).normalize()),0)
 }
 const mast=hub.getObjectByName('天线支杆')
 const local=dish.matrixWorld.clone().invert().multiply(mast.matrixWorld)
 assert(vertices(mast,local).every(p=>p.z<-.075),'mast in aperture')
 const braces=dish.getObjectByName('pin.dark')
 for(let i=1;i<braces.count;i++){
  const m=matrix(braces,i),foot=V(0,0,-.5).applyMatrix4(m)
  near(foot.z,(foot.x**2+foot.y**2)/(4*f))
  near(V(0,0,.5).applyMatrix4(m).distanceTo(feed.position),0)
 }
 assert.equal(find([{object:feed}]).code,'P112')
 return minZ(dish)
}

let gap=0
function tender(ship,find){
 const body=ship.getObjectByName('box.lapis')
 const inserts=ship.getObjectByName('box.visor'),bars=ship.getObjectByName('box.teal')
 const backs=ship.getObjectByName('box.titanium'),rim=ship.getObjectByName('pipe.amber')
 const rails=Array.from({length:backs.count},(_,j)=>matrix(backs,j))
  .filter(m=>Math.abs(V().setFromMatrixScale(m).x-.023)<1e-6)
 assert.equal(rails.length,8)
 for(let i=0;i<2;i++){
  const panel=matrix(body,i),p=V(),q=new T.Quaternion(),size=V()
  panel.decompose(p,q,size)
  const inv=new T.Matrix4().compose(p,q,V(1,1,1)).invert()
  assert(vertices(body,panel).every(v=>Math.abs(v.x)>.37),'panel enters the cabin')
  const box=(o,m)=>new T.Box3().setFromPoints(vertices(o,inv.clone().multiply(m)))
  near(box(rim,matrix(rim,i)).max.z,-size.z/2)
  let end=-size.x/2
  for(let j=0;j<4;j++){
   const k=4*i+(i?j:3-j)
   const cell=box(inserts,matrix(inserts,k)),strip=box(bars,matrix(bars,k)),rib=box(backs,rails[k])
   assert(cell.min.x>end&&cell.max.x<size.x/2)
   assert(cell.min.z>-size.z/2&&cell.max.z<size.z/2)
   end=cell.max.x
   gap=Math.max(gap,Math.abs(cell.min.y-size.y/2))
   near(cell.min.y,size.y/2);near(strip.min.y,cell.max.y);near(rib.max.y,-size.y/2)
   near(strip.getCenter(V()).x,cell.getCenter(V()).x)
  }
 }
 const bells=ship.getObjectByName('bell.carbon')
 assert.equal(bells.count,6)
 for(let j=0;j<6;j++){
  const center=V().setFromMatrixPosition(matrix(bells,j))
  const hit=ray(ship,V(center.x,center.y,1.15),V(0,0,-1)).intersectObject(ship)[0]
  assert.equal(hit.object.name,'pin.teal','closed nozzle')
  near(ship.worldToLocal(hit.point).z,.963)
  near(center.z,.95)
  assert.equal(find([{object:bells,instanceId:j}]).code,'P162')
 }
}

// Cast from each mating surface in its own frame. The six feet alternate
// between raised pads and the exposed rim. Their tips and the central seal
// must all lift off by the same amount, including during reassembly.
function docking(hub,ship,travel){
 const collar=ship.children.find(o=>o.geometry?.type==='LatheGeometry')
 const flange=ship.getObjectByName('cylinder.amber')
 const radius=Math.max(...vertices(collar).map(p=>Math.hypot(p.x,p.y)))
 function landing(tip){
  const p=hub.worldToLocal(ship.localToWorld(tip.clone()))
  const contact=ray(hub,V(p.x,p.y,2.1),V(0,0,-1)).intersectObject(hub)[0]
  near(p.z-hub.worldToLocal(contact.point).z,travel)
  return contact.object
 }
 for(const color of ['titanium','amber']){
  const feet=ship.getObjectByName('box.'+color)
  let count=0
  for(let j=0;j<feet.count;j++){
   const m=matrix(feet,j)
   if(V().setFromMatrixPosition(m).z>=0)continue
   count++
   for(const x of [-.5,0,.5])for(const y of [-.5,0,.5]){
    const tip=V(x,y,-.5).applyMatrix4(m),root=V(x,y,.5).applyMatrix4(m)
    assert(Math.hypot(tip.x,tip.y)>radius+.002,'对接脚穿入密封套')
    const face=landing(tip)
    if(color==='titanium')assert.equal(face.name,'box.amber')
    else assert.equal(face.geometry.type,'LatheGeometry')
    const shoulder=ray(ship,tip,V(0,0,1)).intersectObject(flange)[0]
    near(root.distanceTo(ship.worldToLocal(shoulder.point)),0)
   }
  }
  assert.equal(count,3)
 }
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6+.037 // avoid the seam of the revolved face
  const hit=ray(ship,V(.101*Math.cos(a),.101*Math.sin(a),-.25),V(0,0,1)).intersectObject(collar)[0]
  assert.equal(landing(ship.worldToLocal(hit.point)).name,'cylinder.dark')
 }
}

// Inspect the assembled seats from the screw axes, even after the wing
// has translated and the surrounding model has changed scale.
function solarMounts(wing){
 const seats=wing.getObjectByName('clamp.titanium'),base=wing.getObjectByName('rounded.white')
 const screws=wing.children.filter(o=>o.userData.part==='太阳翼支座螺钉')
 const washers=wing.children.filter(o=>o.userData.part==='太阳翼支座平垫圈')
 assert.equal(seats.count,8);assert.equal(screws.length,16);assert.equal(washers.length,16)
 const truss=wing.children.filter(o=>o.name.startsWith('web.')||['pipe.titanium','pipe.tile'].includes(o.name))
 let front=-Infinity
 for(const row of truss)for(let i=0;i<row.count;i++){
  for(const p of vertices(row,matrix(row,i)))front=Math.max(front,p.z)
 }
 assert(Number.isFinite(front))
 for(const screw of screws){
  const {x,y}=screw.position
  const pad=washers.find(w=>w.position.x===x&&w.position.y===y)
  const ring=vertices(pad,pad.matrix),bolt=vertices(screw,screw.matrix)
  const bottom=Math.min(...ring.map(p=>p.z)),tip=Math.min(...bolt.map(p=>p.z))
  const radius=p=>Math.hypot(p.x-x,p.y-y)
  const thread=Math.max(...bolt.filter(p=>p.z<bottom).map(radius))
  assert(tip-front>.0107,'太阳翼支座螺钉侵入桁架')
  const down=(u,v)=>ray(wing,V(u,v,bottom+.01),V(0,0,-1)).intersectObjects([seats,base])[0]
  const floor=down(x,y)
  assert.equal(floor.object.name,base.name,'支座没有留出螺孔')
  const seatZ=wing.worldToLocal(floor.point).z
  assert(seatZ>front&&tip-seatZ>.0077,'螺钉抵到孔底')
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,r=thread+.0003
   assert.equal(down(x+r*Math.cos(a),y+r*Math.sin(a)).object.name,base.name,'螺纹碰到孔壁')
  }
  const rim=ring.filter(p=>Math.abs(p.z-bottom)<1e-6&&radius(p)>.02)
  assert(rim.length>=6)
  for(const p of rim){
   const face=down(p.x,p.y)
   assert.equal(face.object.name,seats.name)
   near(wing.worldToLocal(face.point).z,p.z)
  }
 }
}

let frames=0
try{
 const {k,engine,find,list}=await inspectScene(exhibitFor('station'))
 try{
  const [, ,hub,,ship]=engine.components
  engine.split(0);engine.advanceAt(0);k.root.updateMatrixWorld(true)
  const z=antenna(hub,find)
  assert(z>1)
  tender(ship,find)
  solarMounts(engine.components[3])
  assert.equal(find([{object:engine.components[3].getObjectByName('clamp.titanium'),instanceId:0}]).code,'P113')
  for(const {node} of list.filter(item=>item.name==='太阳电池板')){
   const [skin,frame]=node.children
   const surface=vertices(frame).filter(p=>Math.abs(p.x)<=.32751&&Math.abs(p.y)<=.46601)
   for(const p of vertices(skin,skin.matrix))assert(surface.some(v=>v.distanceTo(p)<1e-6),'detached photovoltaic sheet')
  }
  engine.setMode('shell')
  for(const a of [-Math.PI/2,0,Math.PI/2]){
   engine.advanceAt(a/.66);k.root.updateMatrixWorld(true)
   docking(hub,ship,.39*(1+.941*Math.sin(a)))
  }
 }finally{dispose(k.root)}
 for(const [r,n] of [[60,1],[100,2],[140,4]]){
  const kit=makeKit(),station=orbitalCampus(kit,[r,n],3)
  try{
   const [outer,inner,hub,,ship]=station.components
   const pose=(u,t)=>{
    station.split(u);station.advanceAt(t);kit.root.updateMatrixWorld(true)
    const state=[]
    kit.root.traverse(o=>state.push(...o.matrixWorld.elements))
    return state
   }
   const start=pose(0,0),dish=hub.children.find(o=>o.userData.part==='抛物面通信天线')
   const front=Math.max(...outer.children.filter(o=>o.isMesh).map(o=>new T.Box3().setFromObject(o,true).max.z))-outer.position.z
   const back=minZ(dish)
   for(let j=0;j<=48;j++){
    const t=j*station.actual.period/24,u=1-Math.abs(j/24-1)
    pose(u,t)
    if(j%12===0)solarMounts(station.components[3])
    if(j%12===0)docking(hub,ship,1.208*u)
    near(outer.rotation.z,.048+t*n*Math.PI/30);near(inner.rotation.z,.29-.116*t)
    assert(outer.position.z+front<back,'spinning rim against antenna')
    near(ship.position.z,2.046+1.208*u)
    frames++
   }
   assert.deepEqual(pose(0,0),start)
  }finally{dispose(kit.root)}
 }
 console.log('station',frames,'帧复位与净空，天线反射、6 个喷口、16 块电池板、接驳翼最大贴合误差',gap.toExponential(2))
}finally{restore()}
