import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {spring} from '../src/apparatus-spring.js'
import {AssemblySheet} from '../src/bench-assembly.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)
const box=o=>new T.Box3().setFromObject(o)
const V=(...v)=>new T.Vector3(...v)
const hit=(o,p,d)=>new T.Raycaster(V(...p),V(...d)).intersectObject(o,true)[0].point
function instance(o,i){
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.clone().applyMatrix4(m.premultiply(o.matrixWorld))
}
let scenes=0,frames=0,readings=0,sheets=0
let pitchGap=Infinity,jawGap=Infinity,baseGap=Infinity
function checkWinding(coil,collar,car){
 const g=coil.geometry,{tubularSegments:n,radialSegments:s}=g.parameters
 const span=n/16,turns=[],axis=car.position
 const hole=collar.geometry.attributes.position
 let radius=Infinity
 for(let j=0;j<hole.count;j++)radius=Math.min(radius,Math.hypot(hole.getX(j),hole.getZ(j)))
 // Cast through the lip of each jaw. These faces are packed with the
 // fixed support and the moving carriage respectively.
 const x=axis.x+.163
 const top=hit(coil.parent,[x,1.795,-.028],[0,1,0]).y
 const bottom=hit(car,[x,axis.y+.122,.028],[0,-1,0]).y
 near(top,1.815);near(bottom,axis.y+.0835)
 for(let j=0;j<=n;j++){
  const section=new T.Box3()
  for(let d=0;d<s;d++){
   const p=V().fromBufferAttribute(g.attributes.position,j*(s+1)+d).applyMatrix4(coil.matrixWorld)
   section.expandByPoint(p)
   assert(Math.hypot(p.x-axis.x,p.z)<radius-.037)
   if(Math.abs(p.x-x)<.0345&&p.z>-.047&&p.z<0&&j>0)jawGap=Math.min(jawGap,top-p.y)
   if(Math.abs(p.x-x)<.0345&&p.z>0&&p.z<.047&&j<n)jawGap=Math.min(jawGap,p.y-bottom)
  }
  if(j>=span)pitchGap=Math.min(pitchGap,turns[j-span].min.y-section.max.y)
  turns.push(section)
 }
 const start=turns[0],end=turns[n]
 near(start.min.z,0);near(start.max.z,0)
 near(end.min.z,0);near(end.max.z,0)
 assert(start.min.y>top&&start.max.y<1.8765)
 assert(end.max.y<bottom&&end.min.y>axis.y+.022)
 assert(box(needleOf(car)).max.y<box(collar).min.y)
}
const needleOf=car=>car.getObjectByName('spring-pointer')
function checkScale(ticks,pointer,y,interval,sign){
 assert.equal(ticks.count,51)
 for(let j=0;j<ticks.count;j++){
  const tick=instance(ticks,j)
  near(tick.getCenter(V()).y,.967-j*interval)
  assert(pointer.min.z-tick.max.z>.016)
  const tip=sign>0?pointer.max.x:pointer.min.x
  assert(tick.min.x<tip&&tip<tick.max.x)
 }
 near(pointer.getCenter(V()).y,y)
 const a=instance(ticks,0).getCenter(V()),b=instance(ticks,50).getCenter(V())
 assert(y<=a.y+1e-6&&y>=b.y-1e-6)
}
function checkSeats(root){
 // A tangent box also looks attached on the centreline. Compare opposing
 // surfaces away from that line, across both sides of each curved seat.
 for(const [y,flat,width] of [[2.117,-1.686,.075],[1.145,-1.736,.054],[-.73,-1.736,.054]]){
  for(const fraction of [-1,-.5,.5,1]){
   const z=-.464+width*fraction
   const socket=hit(root,[-1.886,y,z],[1,0,0]).x
   const post=hit(root,[flat-.01,y,z],[-1,0,0]).x
   near(socket,post)
   near(hit(root,[flat-.01,y,z],[1,0,0]).x,flat)
   near(hit(root,[flat+.01,y,z],[-1,0,0]).x,flat)
  }
 }
 for(const centre of [.488,1.718])for(const y of [-1.075,1.075]){
  for(const dx of [-.056,-.027,.027,.056]){
   const x=centre+dx
   // Begin within the metal of the hollow collar, clear of its bore.
   const z=-.512+Math.sqrt(.078**2-dx**2)
   const socket=hit(root,[x,y,z],[0,0,1]).z
   const collar=hit(root,[x,y,-.37],[0,0,-1]).z
   near(socket,collar)
   near(hit(root,[x,y,-.37],[0,0,1]).z,-.3005)
   near(hit(root,[x,y,-.28],[0,0,-1]).z,-.3005)
  }
 }
}
function inspect(m,index,g){
 const values=[m,index,g],force=m*g/1000,extension=m*g/(index?100:50),y=.967-.01571*extension
 const k=makeKit(),get=name=>k.root.getObjectByName(name)
 try{
  const api=spring.build(k,values)
  api.setView(0);api.update(0);k.root.updateMatrixWorld(true)
  if([0,300,500].includes(m)&&g===10)checkSeats(k.root)
  const car=get('spring-slider'),coil=get('spring-coil'),pointer=box(needleOf(car))
  const stack=get('spring-weights'),guide=get('spring-guide')
  near(car.position.y,y)
  near(get('dial-hand').rotation.z,-Math.PI*1.35*(force/5-.5))
  assert.deepEqual(k.controls.get(coil),{index:1,value:1-index})
  assert.deepEqual(k.controls.get(get('dial-hand').parent),{index:1,value:1-index})
  for(const sign of [-1,1]){
   const target=Math.min(500,Math.max(0,m+sign*25))
   assert.deepEqual(k.controls.get(get('select-0-'+target)),{index:0,value:target})
  }
  checkWinding(coil,get('spring-collar'),car)
  checkScale(get('spring-mm'),pointer,y,.03142,-1)
  checkScale(get('spring-N'),pointer,y,index?.01571:.03142,1)
  assert.equal(!!stack,m>0)
  if(stack){
   const discs=get('spring-discs'),center=stack.getWorldPosition(V())
   assert.equal(discs.count,m/25)
   assert.deepEqual(k.controls.get(stack),{index:0,value:m-25})
   // The inner crown of the hanging eye bears on the hook trough.
   const crown=hit(stack,center.toArray(),[0,1,0])
   const trough=hit(get('spring-hook'),[center.x,center.y+.114,0],[0,-1,0])
   near(crown.y,trough.y)
   for(let i=1;i<discs.count;i++)near(instance(discs,i-1).min.y,instance(discs,i).max.y)
   const foot=stack.children.find(o=>o.geometry?.type==='CylinderGeometry')
   near(instance(discs,discs.count-1).min.y,box(foot).max.y)
   const deck=hit(get('machine-base'),[center.x,-1.97,0],[0,-1,0])
   baseGap=Math.min(baseGap,box(stack).min.y-deck.y)
   for(const ticks of [get('spring-mm'),get('spring-N')])assert(!box(stack).intersectsBox(box(ticks.parent)))
  }
  const initial=car.matrixWorld.clone()
  for(const i of [0,1,2,3,0]){
   api.setView(i)
   for(const t of [0,.41,1.25,2.49999,2.5,12,0]){
    api.update(t);k.root.updateMatrixWorld(true)
    near(guide.position.y,.967-(t%2.5)/2.5*(.967-y))
    assert.equal(guide.visible,i!==2&&m>0)
    assert.equal(get('spring-shield').visible,i!==2)
    assert.equal(get('spring-scales').visible,i!==2)
    assert(box(guide).min.z>pointer.max.z)
    assert(car.matrixWorld.equals(initial))
    frames++
   }
   if([0,300,500].includes(m)&&g===10){
    const sheet=new AssemblySheet(k.root)
    assert.equal(sheet.list.length,(m?12:11)-(i===2?3:0))
    sheet.arrange([380,320],-.35,.42,1)
    sheet.layer.updateMatrixWorld(true)
    for(const item of sheet.list)assert(item.note.length>5&&item.diameter>0&&!box(item.pivot).isEmpty())
    sheet.dispose();sheets++
    k.root.updateMatrixWorld(true)
    assert(car.matrixWorld.equals(initial))
   }
  }
  scenes++
 }finally{dispose(k.root)}
}
const restore=geometryCanvas()
try{
 for(let m=0;m<=500;m+=25)for(let index=0;index<2;index++)for(let i=0;i<=40;i++){
  const g=2+i/5,[extension,force,energy]=spring.measure([m,index,g]).map(item=>item.value)
  near(extension,m*g/(index?100:50));near(force,m*g/1000)
  near(energy,(index?100:50)*(extension/1000)**2*500)
  readings++
  if(i===40||([0,39].includes(i)&&[25,300,500].includes(m)))inspect(m,index,g)
 }
}finally{restore()}
assert(pitchGap>.005&&jawGap>.001)
near(baseGap,.182)
console.log(`弹簧测力计 · ${readings} 组参数 · ${scenes} 次构建 · ${frames} 帧 · ${sheets} 次分件复位 · 圈隙 ${pitchGap.toFixed(5)} · 夹口间隙 ${jawGap.toFixed(5)} · 底座间隙 ${baseGap.toFixed(3)}`)
