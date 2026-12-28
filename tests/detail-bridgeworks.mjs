import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {bridgeworksModels} from '../src/bridgeworks-models.js'
import {bridgeworksCalc} from '../src/bridgeworks.js'

const near=(a,b,e=3e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const vector=(a,i)=>new T.Vector3().fromBufferAttribute(a,i)
const stats={emf:{},transformer:{}}
let scenes=0,frames=0
function setup(id,values,step){
 const k=makeKit()
 bridgeworksModels[id](k,values,step)
 assert.equal(k.labels.length,id==='emf'?4:3)
 assert.deepEqual([...new Set([...k.controls.values()].map(c=>c.index))].sort(),[0,1])
 const parts=new Map(studyParts(k,{id}).map(({name,note,nodes})=>{
  assert(note?.length>10,name)
  return [name,nodes]
 }))
 assert.equal(parts.size,8)
 let draws=0,triangles=0
 k.root.traverse(o=>{
  if(!o.geometry)return
  draws++
  if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
  if(!step)for(const a of Object.values(o.geometry.attributes))assert(a.array.every(Number.isFinite))
 })
 stats[id].draws=Math.max(stats[id].draws||0,draws)
 stats[id].triangles=Math.max(stats[id].triangles||0,triangles)
 const at=t=>{
  k.ticks.forEach(tick=>tick(t))
  k.root.updateMatrixWorld(true)
  k.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
  frames++
 }
 scenes++
 at(0)
 return {k,at,part:name=>parts.get(name)}
}

// Test the real cutout using axial rays, including the vertices of the rail.
// The front wall must touch the conductor despite the clearance on the back.
function testBore(shoe,rail){
 const origin=world(shoe)
 const railRadius=rail.geometry.parameters.radiusTop
 const axis=new T.Vector3(1,0,0)
 for(let j=0;j<24;j++){
  const angle=j*Math.PI/12
  const radial=new T.Vector3(0,Math.sin(angle),Math.cos(angle))
  const along=new T.Raycaster(origin.clone().addScaledVector(radial,railRadius-.0001).addScaledVector(axis,-.22),axis)
  assert.equal(along.intersectObject(shoe).length,0)
  const hit=new T.Raycaster(origin,radial).intersectObject(shoe)[0]
  assert(hit&&hit.distance>=railRadius-1e-6&&hit.distance<railRadius+.003)
  if(!j)near(hit.distance,railRadius)
 }
}
function sliding(length,speed,step){
 const {k,at,part}=setup('emf',[length,speed],step)
 try{
  const rails=part('开路平行导轨'),bar=part('滑动导体棒')
  const ends=[part('下端正极'),part('上端负极')]
  const field=part('向外的匀强磁场')[0],panel=box(part('导轨安装板')[0])
  const posts=part('导轨支柱').filter(o=>o.geometry.constructor.name==='RoundedBoxGeometry')
  const postBoxes=posts.map(box)
  assert.equal(posts.length,4)
  assert.equal(field.count,21)
  near(box(field).min.z,panel.max.z)
  assert(box(field).max.z<box(ends[0][0]).min.z)
  const instance=new T.Matrix4()
  for(let j=0;j<field.count;j++){
   field.getMatrixAt(j,instance)
   assert(Math.abs(Math.abs(instance.elements[13])-length*4.21/2)>.17)
  }
  for(const [i,terminal] of ends.entries()){
   const rail=box(rails[i]),block=box(terminal[0])
   if(!step)testBore(terminal[0],rails[i])
   near(world(terminal[0]).y,world(rails[i]).y)
   near(postBoxes[2*i].max.x,rail.min.x)
   near(postBoxes[2*i+1].min.x,rail.max.x)
   near(i?block.min.y:block.max.y,i?box(bar[i+1]).max.y:box(bar[i+1]).min.y)
   near(i?box(bar[i+1]).min.y:box(bar[i+1]).max.y,i?box(bar[0]).max.y:box(bar[0]).min.y)
   assert(terminal.slice(2).every(o=>box(o).min.z>=box(terminal[1]).max.z-1e-7))
   assert.equal(terminal.length,i?3:5)
  }
  assert(box(part('滑动方向箭头')[0]).min.z>box(bar[0]).max.z)
  const {voltage,distance}=bridgeworksCalc.emf(length,speed)
  const force=new T.Vector3(speed,0,0).cross(new T.Vector3(0,0,.5))
  const axis=world(ends[0][0]).sub(world(ends[1][0])).divideScalar(4.21)
  near(axis.dot(force),voltage)
  for(const t of [0,.07,.25,.5,.75,.999,1,.21,0]){
   at(t)
   const x=(t-.5)*4.21*distance
   near(world(bar[0]).x,x)
   for(const [i,end] of ends.entries()){
    const point=world(end[0])
    near(point.x,x)
    near(point.y,world(rails[i]).y)
    const b=box(end[0])
    assert(b.min.x>postBoxes[i*2].max.x+.07&&b.max.x<postBoxes[i*2+1].min.x-.07)
   }
   near(world(k.labels[0].anchor).x,x)
   near(world(k.labels[1].anchor).x,x)
  }
 }finally{dispose(k.root)}
}

function ringCenter(geometry,j){
 const pos=geometry.attributes.position,n=geometry.parameters.radialSegments
 const c=new T.Vector3()
 for(let i=0;i<n;i++)c.add(vector(pos,(n+1)*j+i))
 return c.divideScalar(n)
}

function testWinding(sets,index,n,step){
 const d=index?1:-1,x=d*1.543
 const [barrel,lower,upper]=sets('绕组挡板').slice(index*3,index*3+3)
 const wire=sets(index?'副线圈':'原线圈')[0],tube=wire.geometry
 const ends=sets(index?'输出接线端':'输入接线端')
 const bends=ends.filter(o=>o.geometry.type==='TubeGeometry')
 const connections=ends.filter(o=>o.geometry.constructor.name==='RoundedBoxGeometry')
 assert.equal(bends.length,2)
 assert.equal(connections.length,2)
 const {tubularSegments:segments,radialSegments:sides,radius}=tube.parameters
 let rotation=0,previous=0
 for(let j=0;j<=segments;j++){
  const point=ringCenter(tube,j)
  near(point.y,1.852*(j/segments-.5))
  const angle=Math.atan2(point.z,d*(point.x-x))
  if(j)rotation+=Math.atan2(Math.sin(angle-previous),Math.cos(angle-previous))
  previous=angle
  // Minimum separation of adjacent turns, accounting for pitch.
  if(j>=segments/n){
   const p=ringCenter(tube,j-segments/n)
   assert(point.distanceTo(p)>2*radius+.039)
  }
 }
 near(rotation/(2*Math.PI),n)
 near(box(barrel).max.y,box(upper).min.y)
 near(box(barrel).min.y,box(lower).max.y)
 assert(box(wire).min.y>box(lower).max.y+.04)
 assert(box(wire).max.y<box(upper).min.y-.04)
 if(step)return
 const surface=tube.attributes.position
 // Test the four corners of the leg as well as the centre line. A solid
 // disk at either end of the winding would intercept all five rays.
 for(const X of [-.2423,0,.2423])for(const Z of [-.3373,0,.3373]){
  const ray=new T.Raycaster(new T.Vector3(x+X,-2,Z),new T.Vector3(0,1,0))
  assert.equal(ray.intersectObjects([barrel,lower,upper]).length,0)
 }
 for(let j=0;j<surface.count;j++){
  const r=Math.hypot(surface.getX(j)-x,surface.getZ(j))
  assert(r>.4359&&r<.563)
 }
 for(const [i,bend] of bends.entries()){
  const lead=bend.geometry,points=lead.attributes.position
  const first=segments*i*(sides+1)
  for(let j=0;j<sides;j++){
   const p=vector(points,j)
   let closest=Infinity
   for(let a=0;a<sides;a++)closest=Math.min(closest,p.distanceTo(vector(surface,first+a)))
   near(closest,0)
  }
  const pin=ringCenter(lead,lead.parameters.tubularSegments)
  const block=box(connections[i])
  near(pin.x,d<0?block.max.x:block.min.x)
  near(pin.y+world(wire).y,world(connections[i]).y)
  near(pin.z,world(connections[i]).z)
  near(i?block.max.y:block.min.y,i?box(upper).min.y:box(lower).max.y)
  assert(box(bend).min.y>box(lower).max.y)
  assert(box(bend).max.y<box(upper).min.y)
 }
}

function transformer(primary,secondary,step){
 const {k,at,part}=setup('transformer',[primary,secondary],step)
 try{
  const [bottom,left,top,right]=part('闭合铁芯')
  for(const leg of [left,right]){
   near(box(leg).min.y,box(bottom).max.y)
   near(box(leg).max.y,box(top).min.y)
  }
  const stand=part('铁芯固定座').filter(o=>o.geometry.constructor.name==='RoundedBoxGeometry')
  for(const foot of stand.slice(1)){
   near(box(foot).max.y,box(bottom).min.y)
   near(box(foot).min.y,box(stand[0]).max.y)
  }
  assert.equal(stand.length,3)
  testWinding(part,0,primary,step)
  testWinding(part,1,secondary,step)
  near(bridgeworksCalc.transformer(primary,secondary).voltage/secondary,12/primary)
  const arrows=part('交变磁通方向')
  for(const t of [0,.1,.249,.25,.26,.5,.75,.9,1,.2,0]){
   at(t)
   const flux=Math.cos(2*Math.PI*t)
   for(const o of arrows){
    assert.equal(o.parent.visible,Math.abs(flux)>.025)
    near(o.parent.scale.x,flux)
    assert(box(o).min.z>box(top).max.z)
   }
   if(Math.abs(flux)>.025){
    const direction=o=>new T.Vector3(0,1,0).transformDirection(o.matrixWorld)
    near(direction(arrows[0]).x,-Math.sign(flux))
    near(direction(arrows[2]).x,Math.sign(flux))
   }
  }
 }finally{dispose(k.root)}
}

for(let step=0;step<4;step++)for(let i=0;i<5;i++)for(let j=0;j<5;j++){
 sliding((2+i)/10,2+j,step)
 transformer(4+2*i,4+2*j,step)
}
assert(stats.emf.draws<=50&&stats.emf.triangles<7600)
assert(stats.transformer.draws<=42&&stats.transformer.triangles<31000)
console.log('emf / transformer', {scenes,frames,stats})
