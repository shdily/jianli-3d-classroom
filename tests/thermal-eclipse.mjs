// Measure the actual meshes and the coordinates sent to the instrument
// textures. The water lessons specify net heat supplied to the sample.
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {catalog} from '../src/courses.js'
import {experiments} from '../src/phenomena.js'
import {changesModels} from '../src/changes-models.js'
import {atelierModels} from '../src/atelier-models.js'
import {eclipseView} from '../src/atelier.js'

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const range=({min,max,step})=>Array.from({length:1+Math.round((max-min)/step)},(_,i)=>min+i*step)
const course=id=>catalog.find(o=>o.id===id)
const box=o=>new T.Box3().setFromObject(o,true)
const center=o=>o.getWorldPosition(new T.Vector3())
// Exclude the decorative glow attached to the Sun.
const width=o=>{
 o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).getSize(new T.Vector3()).x
}
const counts={gasStates:0,gasModels:0,heating:0,melting:0,eclipse:0}

// Retain each canvas's own labels, polylines and circles for calibration.
function canvas(tag){
 assert.equal(tag,'canvas')
 const text=new Map(),lines=[],arcs=[]
 const ctx={
  fillText:(s,x,y)=>text.set(String(s),{x,y}),lineTo:(x,y)=>lines.push({x,y}),arc:(x,y)=>arcs.push({x,y}),
  fillRect(){},translate(){},stroke(){},fill(){},beginPath(){},moveTo(){},
  createRadialGradient:()=>({addColorStop(){}})
 }
 return {text,lines,arcs,getContext:()=>ctx}
}
function scene(build,args,step,check){
 const k=makeKit()
 try{
  build(k,args,step)
  const advance=t=>{k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true)}
  advance(0)
  check(k,name=>{const node=k.root.getObjectByName(name);assert.ok(node,name);return node},advance)
 }finally{dispose(k.root)}
}

function gasCylinder(){
 const gas=experiments.find(e=>e.id==='gas-piston')
 const [volumes,temperatures]=gas.params.map(range)
 for(const v of volumes)for(const t of temperatures){
  const readings=gas.measure([v,t]),[p,pv,K]=readings.map(m=>m.value)
  assert.deepEqual(readings.map(m=>m.unit),['kPa','J','K'])
  const joules=.010*8.314462618*t
  near(1000*p*(v*1e-6),joules);near(pv,joules);near(K,t)
  counts.gasStates++
  if(![80,115,160,220].includes(v)||![240,300,360,400].includes(t))continue
  scene(gas.build,[v,t],0,(k,find,advance)=>{
   const faces=[]
   k.root.traverse(o=>{if(o.material?.map)faces.push(o)})
   const face=(...labels)=>faces.find(o=>labels.every(s=>o.material.map.image.text.has(s)))
   const rule=face('mL','0','20'),scale=rule.material.map.image
   const yAt=n=>rule.localToWorld(new T.Vector3(0,(.5-scale.text.get(n).y/scale.height)*rule.geometry.parameters.height,0)).y
   const bottom=yAt('0'),top=bottom+(yAt('220')-bottom)*v/220
   const piston=find('gas-piston-head')
   near(box(piston.children.find(o=>o.geometry.type==='CylinderGeometry')).min.y,top)
   near(center(piston.children.find(o=>o.geometry.type==='BoxGeometry')).y,top)
   const dial=face('kPa','80','480'),ticks=dial.material.map.image.text
   const angle=n=>Math.atan2(ticks.get(n).x,-ticks.get(n).y)
   const hand=dial.parent.children.find(o=>o.isGroup)
   near((-hand.rotation.z-angle('0'))/(angle('480')-angle('0'))*480,p)
   assert.ok(face('kPa',String(Math.round(p*10)/10))&&face('K',String(t)))
   const graph=face('mL','kPa').material.map.image
   assert.equal(graph.lines.length,141)
   const point=graph.arcs[0],sample=graph.lines[v-80]
   near(point.x,sample.x);near(point.y,sample.y)
   for(const [i,{x,y}] of graph.lines.entries()){
    near(x,graph.text.get('80').x+(graph.text.get('220').x-graph.text.get('80').x)*i/140)
    // All ordinate labels have the same baseline offset relative to the grid.
    const height=graph.text.get('0').y-graph.text.get('480').y
    near((graph.lines[0].y-y)*480/height,joules*1000*(1/(80+i)-1/80))
   }
   const particles=k.root.getObjectByProperty('isInstancedMesh',true)
   const chamber=particles.parent.children.find(o=>o.geometry?.type==='CylinderGeometry')
   near(box(chamber).min.y,bottom);near(box(chamber).max.y,top)
   const r=particles.geometry.parameters.radius,mat=new T.Matrix4(),pos=new T.Vector3()
   assert.equal(particles.count,75)
   for(const time of [0,.37,1.2,8]){
    advance(time)
    for(let i=0;i<particles.count;i++){
     particles.getMatrixAt(i,mat);pos.setFromMatrixPosition(mat)
     assert.ok(pos.y-r>=bottom&&pos.y+r<=top&&Math.hypot(pos.x,pos.z)+r<=chamber.geometry.parameters.radiusTop)
    }
   }
   counts.gasModels++
  })
 }
}

function heat(k,find,m,q){
 const gauge=find('温标'),column=find('末温柱'),pointer=find('刻度指针')
 const major=gauge.children.filter(o=>o.isMesh&&k.controls.has(o)).map(o=>center(o).y).sort((a,b)=>a-b)
 assert.equal(major.length,6)
 const unit=(major[5]-major[0])/50
 assert.ok(unit>0)
 major.forEach((y,i)=>near((y-major[0])/unit,10*i))
 const height=box(column).max.y
 near(height,center(pointer).y)
 near((height-major[0])/unit,q/(4.2*m),3e-6)
 assert.equal(k.controls.get(pointer).project(0,height)[1],q)
 const wall=find('刻度筒').children.find(o=>o.geometry?.parameters?.openEnded)
 const liquid=box(find('液柱')),vessel=box(wall)
 near(liquid.min.y,vessel.min.y);near(liquid.max.y,center(find('液面')).y)
 near((liquid.max.y-liquid.min.y)/(vessel.max.y-vessel.min.y),m/5)
 counts.heating++
}
function melting(k,m,q){
 const parts=name=>k.root.getObjectsByProperty('name',name)
 const drops=parts('水滴'),blocks=parts('冰块')
 near((drops.length+blocks.length)*.5,m)
 near(drops.length*.5*334,q)
 for(const item of [...drops,...blocks]){
  const solid=item.name==='冰块'
  assert.ok((solid?box(item).max.x<0:box(item).min.x>0)&&!box(item).isEmpty())
  assert.deepEqual(k.controls.get(item),{index:1,value:Math.min(1002,Math.max(0,q+(solid?167:-167)))})
 }
 assert.ok(k.labels.some(l=>l.text==='水 '+q/334+' kg'))
 assert.ok(k.labels.some(l=>l.text==='剩冰 '+(m-q/334)+' kg'))
 counts.melting++
}

// Compute angular diameters from the tangent triangles of the rendered
// spheres. The two disks must have one common angular scale at all stations.
let scale
function eclipse(k,find,station){
 const observer=center(find('observer-'+station)),sun=find('sun'),moon=find('moon'),earth=find('earth')
 const ray=o=>center(o).sub(observer)
 const diameter=o=>{
  const r=width(o)/2
  return 2*Math.atan2(r,Math.sqrt(ray(o).lengthSq()-r*r))
 }
 const a=diameter(sun),b=diameter(moon),separation=ray(sun).angleTo(ray(moon))
 near(ray(earth).length(),width(earth)/2)
 assert.ok(ray(sun).dot(ray(earth))<0)
 const view=eclipseView(station)
 near(2*view.bs,a);near(2*view.bm,b);near(view.delta,separation)
 const kind=separation+a/2<b/2?0:separation<(a+b)/2?1:2
 assert.equal(kind,station-1);assert.equal(view.kind,kind)
 const label=station+' 号站 · '+['日全食','日偏食','看不到日食'][kind]
 assert.ok(k.labels.some(l=>l.text===label))
 assert.equal(course('eclipse').build([station]).steps[2].formula,label)
 const solar=find('sun-image'),lunar=find('moon-image')
 scale??=width(solar)/a
 near(width(solar),scale*a);near(width(lunar),scale*b)
 near(center(lunar).x-center(solar).x,scale*separation)
 near(center(lunar).y,center(solar).y)
 assert.ok(box(lunar).min.z>box(solar).max.z)
 // Cast through the Sun's front cap from each lesson's initial camera.
 const [yaw,pitch]=k.pose,eye=new T.Vector3().setFromSphericalCoords(14.7,Math.PI/2-pitch,yaw)
 const caster=new T.Raycaster(),target=center(solar),r=width(solar)/2
 target.z=box(solar).max.z
 let blocked=0
 for(let i=0;i<64;i++){
  const theta=i*Math.PI/32
  const point=target.clone().add(new T.Vector3(.99*r*Math.cos(theta),.99*r*Math.sin(theta),0))
  caster.set(eye,point.sub(eye).normalize())
  const hits=caster.intersectObjects([lunar,solar],false)
  assert.ok(hits.some(h=>h.object===solar))
  if(hits[0].object===lunar)blocked++
 }
 assert.equal(blocked===64?0:blocked?1:2,kind)
 counts.eclipse++
}

const original=globalThis.document
try{
 globalThis.document={createElement:canvas}
 gasCylinder()
 for(const id of ['heatcap','melting']){
  const [masses,heats]=course(id).params.map(range)
  for(const m of masses)for(const q of heats)for(let step=0;step<4;step++){
   scene(changesModels[id],[m,q],step,(k,find,advance)=>{
    advance(.37)
    if(id==='heatcap')heat(k,find,m,q)
    else melting(k,m,q)
   })
  }
 }
 for(const i of range(course('eclipse').params[0]))for(let step=0;step<4;step++){
  scene(atelierModels.eclipse,[i],step,(k,find)=>eclipse(k,find,i))
 }
 assert.deepEqual(counts,{gasStates:493,gasModels:16,heating:200,melting:112,eclipse:12})
 console.log('热力学读数、热学课程与日食视直径核对通过',counts)
}finally{
 if(original===undefined)delete globalThis.document
 else globalThis.document=original
}
