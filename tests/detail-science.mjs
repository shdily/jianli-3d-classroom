import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {scienceModels} from '../src/science-models.js'

const near=(x,y,tol=2e-6)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const bounds=o=>new T.Box3().setFromObject(o,true)
const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const shape=(o,type)=>o.geometry?.type===type
const children=(o,type)=>o.children.filter(c=>shape(c,type))
const mid=o=>o.getWorldPosition(vector())
const span=(o,dir)=>bounds(o).getSize(vector())[dir]
const row=o=>o.geometry.parameters
const instanceBounds=o=>{
 o.geometry.computeBoundingBox()
 return Array.from({length:o.count},(_,i)=>{
  const m=new T.Matrix4()
  o.getMatrixAt(i,m)
  return o.geometry.boundingBox.clone().applyMatrix4(m.premultiply(o.matrixWorld))
 })
}
const costs={},stats={scenes:0,frames:0,wheelChecks:0,minStandGap:Infinity,maxTyreGap:0}
function inspect(id,settings,step,callback){
 const k=makeKit()
 // Halos alone use a canvas. Their attachment points still follow the model.
 k.glow=(p,c,s,g)=>k.group(p,g)
 try{
  scienceModels[id](k,settings,step)
  const parts={},geom=new Set()
  let meshes=0,triangles=0
  k.root.traverse(o=>{
   const info=o.userData.assembly
   if(info){
    assert(info.name&&info.note)
    ;(parts[info.name]??=[]).push(o)
   }
   if(!o.isMesh)return
   assert([o.material].flat().every(m=>m?.isMaterial&&typeof m.dispose==='function'))
   meshes++
   geom.add(o.geometry)
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
  })
  const run=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   k.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
   stats.frames++
  }
  run(0)
  if(step===2&&(id==='lever'?settings.join()==='4,2':settings.join()==='5,4')){
   costs[id]={meshes,geometries:geom.size,triangles}
   assert(meshes<=(id==='lever'?75:60))
   assert(triangles<=(id==='lever'?30836:24712))
  }
  callback(parts,run,k.labels,...settings,step)
  stats.scenes++
 }finally{dispose(k.root)}
}

function speed(parts,run,labels,v,seconds,step){
 const [car]=parts['车身'],wheels=parts['车轮'],[line]=parts['已行路程']
 const [base,,lanes]=parts['直线跑道']
 const marks=parts['整秒位置刻线'].filter(o=>shape(o,'BoxGeometry'))
 const stripes=instanceBounds(lanes),deck=bounds(marks[0]).max.y
 const distance=5.35,start=-distance/2,range=step===0?1/seconds:1
 const markX=i=>start+distance*i/seconds
 assert.equal(marks.length,seconds+1)
 assert.equal(stripes.length,2*(marks.length+1))
 assert.equal(wheels.length,4)
 assert.equal(new Set(wheels.map(w=>w.children[0].geometry)).size,1)
 for(const side of [-1,1]){
  const sections=stripes.filter(b=>Math.sign(b.getCenter(vector()).z)===side)
  for(const [i,mark] of marks.entries()){
   near(mark.position.x,markX(i))
   const box=bounds(mark)
   near(sections[i].max.x,box.min.x)
   near(sections[i+1].min.x,box.max.x)
   near(box.max.y,deck)
  }
  for(const strip of sections){
   near(strip.max.y,deck)
   near(strip.min.y,bounds(base).max.y)
  }
 }
 const axles=children(car,'CylinderGeometry')
 const sill=children(car,'ExtrudeGeometry').find(o=>row(o).shapes.holes.length)
 const pointers=children(car,'ExtrudeGeometry').filter(o=>o!==sill)
 assert.equal(pointers.length,2)
 assert.equal(axles.length,2)
 for(const [i,shaft] of axles.entries()){
  const hole=row(sill).shapes.holes[i]
  const points=hole.getPoints(20)
  for(const p of points)assert(Math.hypot(p.x-shaft.position.x,p.y-shaft.position.y)>row(shaft).radiusTop)
  const pair=wheels.filter(w=>w.position.x===shaft.position.x)
  assert.equal(pair.length,2)
  for(const wheel of pair){
   near(wheel.position.y,shaft.position.y)
   const tyre=children(wheel,'LatheGeometry')[0]
   const rim=children(wheel,'CylinderGeometry')[0]
   const dir=Math.sign(wheel.position.z)
   const hubIn=dir>0?bounds(rim).min.z:-bounds(rim).max.z
   near(hubIn,span(shaft,'z')/2)
   assert(hubIn>span(sill,'z')/2)
   const r=Math.max(...row(tyre).points.map(p=>p.x))
   near(mid(wheel).y-r,deck)
   assert(2*r<span(car,'x'))
   const strip=stripes.find(b=>Math.sign(b.getCenter(vector()).z)===dir)
   near(strip.getCenter(vector()).z,wheel.position.z)
   assert(strip.getSize(vector()).z>span(tyre,'z'))
   assert(bounds(pointers[0]).min.y>deck)
   assert(Math.abs(wheel.position.x)-r>span(pointers[0],'x')/2)
  }
 }
 const velocity=labels.find(l=>l.text===v+' m/s')
 assert(velocity)
 near(labels.find(l=>l.text==='0 m').anchor.position.x,start)
 const goal=labels.find(l=>l.text===(step===0?v:v*seconds)+' m')
 near(goal.anchor.position.x,start+distance*range)
 const roadBounds=bounds(base),supports=[...stripes,...marks.map(bounds)]
 const samples=Array.from({length:33},(_,i)=>i/32)
 samples.push(...Array.from({length:seconds+1},(_,i)=>i/seconds),.375,.91,.375,0)
 for(const t of samples){
  run(t)
  const f=step===3?1:t*range,expected=start+distance*f
  near(car.position.x,expected)
  near(mid(velocity.anchor).x,expected)
  for(const p of pointers)near(mid(p).x,expected)
  if(step===3)near(parts['路程核对点'][0].position.x,start+t*distance)
  if(step===1||step===2){
   const j=t*seconds
   if(Number.isInteger(j))near(car.position.x,marks[j].position.x)
  }
  if(f){
   near(line.localToWorld(vector(0,-.5)).x,start)
   near(line.localToWorld(vector(0,.5)).x,expected)
   near(span(line,'x'),distance*f)
  }else assert(!line.visible||line.scale.y===0)
  for(const wheel of wheels){
   const tyre=children(wheel,'LatheGeometry')[0],radius=mid(wheel).y-deck
   near(-wheel.rotation.z*radius,distance*f)
   // Inspect actual polygon vertices as the wheel rolls between two marks.
   const box=bounds(tyre),gap=box.min.y-deck,p=mid(wheel)
   assert(gap>=-1e-6&&gap<.0002)
   stats.maxTyreGap=Math.max(stats.maxTyreGap,gap)
   assert(box.min.x>roadBounds.min.x&&box.max.x<roadBounds.max.x)
   assert(supports.some(b=>p.x>=b.min.x-1e-6&&p.x<=b.max.x+1e-6&&p.z>=b.min.z&&p.z<=b.max.z))
   stats.wheelChecks++
  }
 }
}

function lever(parts,run,labels,a,b,step){
 const [stand]=parts['支架与底座'],[axle]=parts['支点转轴'],[beam]=parts['带刻度横杆']
 const shaft=children(axle,'CylinderGeometry')[0]
 const pi=mid(shaft),r=row(shaft).radiusTop
 near(pi.x,0)
 near(pi.y,.36)
 near(pi.z,0)
 const [bar,bush]=children(beam,'ExtrudeGeometry')
 const bearings=children(stand,'ExtrudeGeometry')
 assert.equal(bearings.length,2)
 const boundary=o=>row(o).shapes.holes[0].getPoints(20).map(p=>Math.hypot(p.x,p.y))
 for(const o of [bush,...bearings]){
  near(mid(o).x,pi.x)
  near(mid(o).y,pi.y)
  const bore=boundary(o)
  assert(Math.min(...bore)*Math.cos(Math.PI/40)>r)
 }
 near(span(bush,'x')/2,Math.max(...boundary(bar)))
 const struts=children(stand,'CylinderGeometry').filter(s=>row(s).height>1)
 assert.equal(struts.length,4)
 const tops=[]
 for(const leg of struts){
  const p=leg.localToWorld(vector(0,row(leg).height/2))
  const sleeve=bearings.find(o=>Math.sign(bounds(o).getCenter(vector()).z)===Math.sign(p.z))
  const d=Math.hypot(p.x,p.y-pi.y)
  assert(d>r+row(leg).radiusTop&&d<span(sleeve,'x')/2)
  assert(span(sleeve,'z')/2>row(leg).radiusTop)
  assert(Math.abs(p.z)-span(sleeve,'z')/2>span(bush,'z')/2)
  tops.push(p)
 }
 const ticks=instanceBounds(beam.children.find(o=>o.isInstancedMesh))
 assert.equal(ticks.length,100)
 for(const side of [-1,1]){
  const face=ticks.filter(t=>Math.sign(t.getCenter(vector()).z)===side)
  const xs=new Set()
  for(const t of face){
   const p=t.getCenter(vector()),j=Math.round(p.x/.116)
   xs.add(j)
   near(p.x,j*.116)
   near(Math.abs(side>0?t.min.z:t.max.z),span(bar,'z')/2)
   assert(t.distanceToPoint(pi)>0)
   assert(Math.hypot(Math.abs(p.x)-t.getSize(vector()).x/2,t.min.y-pi.y)>span(bush,'x')/2)
   assert.equal(t.getSize(vector()).y>.2,j%5===0)
  }
  assert.equal(xs.size,50)
  for(let j=1;j<=25;j++)assert(xs.has(side*j))
 }
 const arrows=parts['向下的力']
 assert.equal(arrows.length,2)
 for(const [i,name] of ['左侧挂块','右侧挂块'].entries()){
  const x=(i?b:-a)*.58,[weight]=parts[name],hanger=weight.getObjectByName('挂环')
  const [seat]=children(weight,'ExtrudeGeometry')
  near(mid(hanger).x,x)
  near(bounds(arrows[i]).getCenter(vector()).x,x)
  near(bounds(seat).getCenter(vector()).x,x)
  near(bounds(seat).min.y,bounds(bar).max.y)
  near(bounds(seat).max.y,hanger.position.y+row(hanger).radius-row(hanger).tube)
  const link=children(weight,'TorusGeometry').find(o=>row(o).radius<.1)
  near(mid(link).x,x)
  near(mid(link).y+row(link).radius-row(link).tube,mid(hanger).y-row(hanger).radius+row(hanger).tube)
  const stem=children(weight,'CylinderGeometry').find(o=>row(o).radiusTop===.027)
  assert(bounds(stem).max.y>=bounds(link).min.y)
  const metal=children(weight,'CylinderGeometry')
  for(const o of metal)near(mid(o).x,x)
  const lowerZ=Math.max(...weight.children.filter(o=>o!==hanger).map(o=>bounds(o).max.z))
  const gap=Math.abs(tops[0].z)-row(struts[0]).radiusTop-lowerZ
  assert(gap>.012)
  stats.minStandGap=Math.min(stats.minStandGap,gap)
  assert(bounds(weight).min.y>bounds(stand.children[3]).max.y)
  assert(ticks.some(t=>Math.abs(t.getCenter(vector()).x-x)<1e-5&&t.getSize(vector()).y>.2))
 }
 const rhs=labels.find(l=>l.text.startsWith('F₂'))
 near(mid(rhs.anchor).x,b*.58)
 if(step===3){
  const value=Number(rhs.text.match(/[0-9.]+/)[0])
  near(value*b,2*a,.0051*b)
 }else assert.equal(rhs.text,'F₂ = ?')
 const beads=beam.parent.children.filter(o=>o.userData.helper)
 assert.equal(beads.length,step===1?1:2)
 const snapshot=[]
 for(const t of [0,.11,.273,.499999,.5,.64,.75,.999999,1,.273]){
  run(t)
  for(const [index,o] of beads.entries())near(o.position.x,(index?b:-a)*.58*(2*t%1))
  const v=[]
  beam.parent.traverse(o=>v.push(...o.matrixWorld.elements))
  if(t===.273){
   if(snapshot.length)assert.deepEqual(v,snapshot)
   else snapshot.push(...v)
  }
 }
}
for(let step=0;step<4;step++){
 for(let t=1;t<=10;t++)inspect('speed',[t===4?5:t%2?1:12,t],step,speed)
 for(let a=1;a<=5;a++)for(let b=1;b<=5;b++)inspect('lever',[a,b],step,lever)
}
console.log('lever / speed',stats,costs)
