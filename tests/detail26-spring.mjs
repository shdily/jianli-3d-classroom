import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {AssemblySheet} from '../src/bench-assembly.js'
import {makeKit,dispose} from '../src/primitives.js'
import {spring} from '../src/apparatus-spring.js'

const box=o=>new Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const restore=geometryCanvas(),stats={},counts=new Set()
const labels=[]
document.createElement('canvas').getContext('2d').fillText=t=>labels.push(t)
const hit=(o,x,y,z,dz)=>new Raycaster(new Vector3(x,y,z),new Vector3(0,0,dz)).intersectObject(o,true)[0]
let frames=0,sheets=0,draws=0
function contact(name,gap){
 const row=stats[name]??={n:0,min:Infinity,max:-Infinity}
 row.n++;row.min=Math.min(row.min,gap);row.max=Math.max(row.max,gap)
}
function inspect(mass,index,g){
 const k=makeKit(),get=name=>k.root.getObjectByName(name)
 try{
  labels.length=0
  const model=spring.build(k,[mass,index,g])
  model.setView(0);model.update(0)
  k.root.updateMatrixWorld(true)
  const hand=get('dial-hand'),dial=hand.parent,panel=dial.parent
  const plates=dial.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&o.geometry.parameters.radiusTop>.5)
  assert.equal(plates.length,3)
  contact('dial rim',box(plates[1]).min.z-box(plates[0]).max.z)
  contact('dial face',box(plates[2]).min.z-box(plates[1]).max.z)
  const lcd=panel.children.find(o=>o.isGroup&&Math.abs(o.position.y+.793)<1e-6)
  const layers=unit=>unit.children.filter(o=>o.geometry?.type==='BoxGeometry').map(box)
  const [screen,glass]=layers(lcd)
  contact('LCD',glass.min.z-screen.max.z)
  const [body,front]=layers(panel)
  contact('panel face',front.min.z-body.max.z)
  contact('case to dial',box(plates[0]).min.z-front.max.z)
  contact('case to LCD',screen.min.z-front.max.z)
  const [needle,cap]=hand.children,axle=dial.children.find(o=>o.geometry?.parameters?.radiusTop===.034)
  contact('axle',box(axle).max.z-box(needle).min.z)
  contact('needle cap',box(cap).min.z-box(needle).max.z)
  const rear=get('spring-rear'),[cover,sign]=layers(rear)
  contact('case back',body.min.z-cover.max.z)
  contact('calibration plate',cover.min.z-sign.max.z)
  const marks=rear.children.filter(o=>o.material?.map)
  assert.equal(marks.length,2)
  for(const mark of marks){
   const p=mark.getWorldPosition(new Vector3())
   near(new Vector3(0,0,1).transformDirection(mark.matrixWorld).z,-1)
   assert.equal(hit(k.root,p.x,p.y,-2,1).object,mark)
  }
  assert(labels.includes('1 N → '+(index?10:20)+' mm'))
  assert(labels.includes('2 mm / 格')&&labels.includes('0.1 N / 格'))
  for(const d of [-25,25]){
   const key=get('select-0-'+Math.max(0,Math.min(500,mass+d)))
   const [pad,button]=layers(key)
   contact('case to keys',pad.min.z-front.max.z)
   contact('key',button.min.z-pad.max.z)
  }
  // Probe both sides of the curved nameplate support on the mass stack.
  // A flat foot touching only at its centre fails both of these samples.
  if(mass){
   const stack=get('spring-weights'),p=stack.getWorldPosition(new Vector3())
   const y=p.y-.1775-.028*mass/25
   const foot=stack.children.find(o=>o.geometry?.type==='CylinderGeometry')
   for(const dx of [-.031,-.025,.025,.031]){
    const x=p.x+dx
    contact('weight bracket',hit(stack,x,y,.28,1).point.z-hit(foot,x,y,.32,-1).point.z)
   }
  }
  const force=mass*g/1000,drop=force*(index?10:20)*.01571
  near(hand.rotation.z,-Math.PI*1.35*(force/5-.5))
  near(get('spring-slider').position.y,.967-drop)
  const original=get('spring-slider').matrixWorld.clone()
  for(const view of [0,1,2,3,0]){
   model.setView(view)
   for(const t of [0,.5,1.25,2.4999,2.5,5.75,0]){
    model.update(t);k.root.updateMatrixWorld(true)
    const guide=get('spring-guide')
    near(guide.position.y,.967-(t*.4%1)*drop)
    assert.equal(guide.visible,mass>0&&view!==2)
    assert(get('spring-slider').matrixWorld.equals(original))
    frames++
   }
   const sheet=new AssemblySheet(k.root)
   counts.add(sheet.list.length)
   const expected=['支架与上固定端','弹簧内芯','滑块与横针','挂钩','表壳与支座','牛顿表盘','伸长量数显','钩码调节键']
   if(view!==2)expected.push('伸长量尺','力值标尺','护罩与导向环')
   if(mass)expected.push('钩码组')
   assert.deepEqual(sheet.list.map(p=>p.name).sort(),expected.sort())
   const belongs=(part,name)=>sheet.list.find(o=>o.name===part)?.body.getObjectByName(name)
   assert(belongs('滑块与横针','spring-pointer'))
   assert.equal(!!belongs('钩码组','spring-discs'),mass>0)
   assert.equal(!!belongs('伸长量尺','spring-mm'),view!==2)
   assert.equal(!!belongs('力值标尺','spring-N'),view!==2)
   for(const name of ['spring-guide','spring-guide-path'])
    assert.equal(!!belongs('伸长量尺',name),view!==2&&mass>0)
   sheet.arrange([380,320],-.41,.24,1)
   for(const part of sheet.list)assert(part.note.length>=18&&part.diameter>0&&!box(part.pivot).isEmpty())
   sheet.dispose()
   sheets++
  }
  let count=0
  k.root.traverseVisible(o=>{if(o.isMesh&&o.layers.isEnabled(0))count++})
  draws=Math.max(draws,count)
 }finally{dispose(k.root)}
}
try{
 for(const m of [0,25,300,500])for(const i of [0,1])for(const g of [2,9.8,10])inspect(m,i,g)
}finally{restore()}
console.table(stats)
console.log({frames,sheets,counts,draws})
assert(draws<=103)
for(const [name,{min,max}] of Object.entries(stats))assert(Math.max(Math.abs(min),Math.abs(max))<1e-6,name)
