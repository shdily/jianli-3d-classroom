import assert from 'node:assert/strict'
import * as T from 'three'
import {photometer} from '../src/apparatus-photometer.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas()
const near=(a,b,tol=2e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const vec=()=>new T.Vector3()
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(vec())
const meshes=(parent,type)=>parent.children.filter(o=>o.geometry?.type===type)
const vertices=o=>{
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>vec().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
}
const stats={scenes:0,frames:0,slideGap:Infinity,endGap:Infinity,pulseGap:Infinity,draws:0,triangles:0}

function scene(values){
 const [L,R,d]=values,k=makeKit()
 try{
  const {update}=photometer.build(k,values)
  update(0)
  k.root.updateMatrixWorld(true)
  const find=name=>{
   const o=k.root.getObjectByName(name)
   assert(o,name)
   return o
  }
  const groups=new Set()
  let draws=0,triangles=0
  k.root.traverse(o=>{
   if(!o.isMesh)return
   assert(o.material.isMaterial)
   let part=o
   while(part&&!part.userData.assembly)part=part.parent
   assert(part?.userData.assembly.note)
   groups.add(part.userData.assembly.name)
   draws++
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  })
  stats.draws=Math.max(stats.draws,draws)
  stats.triangles=Math.max(stats.triangles,triangles)
  assert.equal(groups.size,12)
  assert.equal(k.controls.size,4)
  const [left,right]=[0,1].map(i=>find('lux-source-'+i))
  const [u,v]=[left,right].map(o=>world(o).x)
  const probe=find('photometer-probe'),rule=find('lux-rule')
  const x=u+(v-u)*d/2
  near(v-u,4.846)
  near(world(probe).x,x)
  const commands=[...k.controls.values()].filter(c=>c.index===2)
  assert.equal(commands.length,2)
  near(commands[0].value,Math.max(.4,d-.05))
  near(commands[1].value,Math.min(1.6,d+.05))

  // The engraved scale and the two rails belong to one assembly.
  const bed=bounds(meshes(k.root,'BoxGeometry')[0])
  const caps=meshes(k.root,'BufferGeometry').filter(o=>o.material.color.getHex()===0xeda948)
  assert.equal(caps.length,1)
  near(bounds(caps[0]).max.y,bed.min.y)
  const scale=bounds(meshes(rule,'BoxGeometry')[0]),brackets=meshes(rule,'ExtrudeGeometry')
  near(scale.min.z,bed.max.z)
  assert.equal(brackets.length,2)
  for(const side of [-1,1]){
   const stem=find('lux-rail-'+side),guide=find('lux-sleeve-'+side)
   const rail=world(stem),slide=world(guide),shaft=stem.geometry.parameters.radiusTop
   near(rail.y,slide.y)
   near(rail.z,slide.z)
   near(slide.x,x)
   const turns=guide.geometry.parameters.segments
   const bore=Math.min(...guide.geometry.parameters.points.map(p=>p.x))
   const gap=bore*Math.cos(Math.PI/turns)-shaft
   assert(gap>.005)
   stats.slideGap=Math.min(stats.slideGap,gap)
   near(bounds(guide).max.y,bounds(meshes(probe,'BoxGeometry')[0]).min.y)
   for(const bracket of brackets){
    const b=bounds(bracket),g=bounds(guide),track=bounds(stem)
    near(b.min.y,bed.max.y)
    assert(track.min.x<b.min.x&&track.max.x>b.max.x)
    const clearance=Math.max(b.min.x-g.max.x,g.min.x-b.max.x)
    assert(clearance>.48)
    stats.endGap=Math.min(stats.endGap,clearance)
    const contour=vertices(bracket).map(p=>Math.hypot(p.y-rail.y,p.z-rail.z))
    near(Math.min(...contour),.0525)
    assert(.0525*Math.cos(Math.PI/36)>shaft)
   }
  }
  const [ticks]=meshes(rule,'BufferGeometry').filter(o=>o.material.color.getHex()===0x18324b)
  const marks=vertices(ticks)
  near(Math.min(...marks.map(p=>p.z)),scale.max.z)
  for(let i=0;i<=40;i++){
   const a=u+(v-u)*i/40
   const points=marks.filter(p=>Math.abs(p.x-a)<.01)
   assert.equal(points.length,24)
   near(new T.Box3().setFromPoints(points).getCenter(vec()).x,a)
  }
  const red=meshes(probe,'BufferGeometry').find(o=>o.material.color.getHex()===0xfe522c)
  const tip=vertices(red).sort((a,b)=>a.y-b.y)[0]
  near(tip.x,x)
  const under=marks.filter(p=>Math.abs(p.x-tip.x)<.01)
  assert(under.some(p=>p.y>tip.y)&&under.some(p=>p.y<tip.y))
  assert(tip.z>Math.max(...marks.map(p=>p.z)))

  // The pointer attaches to the front face. Its return flange runs
  // below the carriage without a shared patch on the underside.
  const slide=bounds(meshes(probe,'BoxGeometry')[0]),pointer=vertices(red)
  const tab=new T.Box3().setFromPoints(pointer.filter(p=>Math.abs(p.z-slide.max.z)<1e-6))
  assert(tab.max.x-tab.min.x>.09&&tab.max.y-tab.min.y>.017)
  near(tab.getCenter(vec()).x,x)
  assert(tab.min.y>slide.min.y+.016&&tab.max.y<slide.max.y-.016)
  const tucked=pointer.filter(p=>p.z<slide.max.z-1e-6)
  const clearance=slide.min.y-Math.max(...tucked.map(p=>p.y))
  assert(clearance>.005&&clearance<.007)

  // Check both edges of the saddle against the actual curved housing.
  const housing=meshes(probe,'BoxGeometry').find(o=>bounds(o).max.y-bounds(o).min.y>.6)
  const shell=vertices(housing),floor=bounds(housing).min.y
  const metal=meshes(probe,'BufferGeometry')
  const post=new T.Box3().setFromPoints(vertices(metal.find(o=>o.material.color.getHex()===0xebf5ff)).filter(p=>p.y<.18))
  const saddle=vertices(metal.find(o=>o.material.color.getHex()===0xbdd3e4)).filter(p=>p.y>0&&p.y<.18)
  const foot=new T.Box3().setFromPoints(saddle.filter(p=>p.y<floor-1e-6))
  near(foot.min.y,post.max.y);near(foot.max.y,post.max.y)
  for(const dir of ['x','z'])assert(foot.min[dir]<post.min[dir]&&foot.max[dir]>post.max[dir])
  for(const z of [foot.min.z,foot.max.z]){
   const lip=saddle.filter(p=>Math.abs(p.z-z)<1e-6&&p.y>foot.max.y+1e-6)
   const span=new T.Box3().setFromPoints(lip)
   assert(span.max.x-span.min.x>.11)
   for(const p of lip)assert(shell.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<1e-6))
  }

  // Verify the actual emitter and receiver planes, including both lamps'
  // reversed local coordinates. Check the hardware kept out of the beam.
  const rays=find('lux-paths'),cones=meshes(rays,'CylinderGeometry').filter(o=>o.geometry.parameters.radiusTop>.05)
  const pulses=meshes(rays,'SphereGeometry')
  assert.equal(pulses.length,6)
  const ranges=[]
  for(const [index,head] of [left,right].entries()){
   const sign=index?1:-1
   near(bounds(head).min.y,bed.max.y)
   const body=head.children.find(o=>meshes(o,'ExtrudeGeometry').length===2)
   const seats=meshes(body,'ExtrudeGeometry')
   assert.equal(seats.length,2)
   for(const seat of seats){
    const radius=vertices(seat).map(p=>Math.hypot(p.y-head.position.y,p.z-head.position.z))
    near(Math.min(...radius),.386)
   }
   const lamp=meshes(body,'CylinderGeometry').find(o=>o.material.isMeshBasicMaterial)
   const face=meshes(probe,'CylinderGeometry').find(o=>Math.sign(o.position.x)===sign)
   const cone=cones[index],beam=bounds(cone),emitter=bounds(lamp),sensor=bounds(face)
   const start=sign<0?emitter.max.x:emitter.min.x
   const finish=sign<0?sensor.min.x:sensor.max.x
   near(beam.min.x,Math.min(start,finish))
   near(beam.max.x,Math.max(start,finish))
   for(const node of [cone,face,lamp]){
    near(world(node).y,head.position.y)
    near(world(node).z,head.position.z)
   }
   const strips=vertices(meshes(probe,'BufferGeometry').find(o=>o.material.color.getHex()===0xebf5ff))
    .filter(p=>Math.abs(p.x-finish)<.007)
   assert.equal(strips.length,8*24)
   assert(strips.every(p=>Math.hypot(p.y-head.position.y,p.z-head.position.z)>.155))
   ranges.push({start,finish,sign})
  }

  const panel=find('photometer-comparison'),zero=find('photometer-zero')
  const [delta,el,er]=photometer.measure(values).map(x=>x.value)
  near(el*d*d,L)
  near(er*(2-d)**2,R)
  near(zero.position.x,.95*(L*(2-d)**2-R*d*d)/(L*(2-d)**2+R*d*d))
  near(delta,el-er)
  const cursor=meshes(panel,'BoxGeometry').find(o=>o.position.y<0)
  near(world(cursor).x,world(zero).x)
  near(bounds(cursor).min.y,bounds(zero).max.y)
  near(bounds(panel).min.y,bounds(find('machine-base')).max.y-.0275)
  const first=[]
  for(const t of [0,.17,1/3/.65-.000001,1/3/.65,.801,1/.65-.000001,1/.65,12,0]){
   update(t)
   k.root.updateMatrixWorld(true)
   k.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
   const pos=pulses.map((o,j)=>{
    const {start,finish,sign}=ranges[Math.floor(j/3)]
    const f=(.65*t+j%3/3)%1
    const p=world(o),a=start-sign*.04,b=finish+sign*.04
    near(p.x,a+(b-a)*f)
    near(p.y,world(left).y)
    near(p.z,world(right).z)
    const gap=Math.min(Math.abs(start-p.x),Math.abs(p.x-finish))-o.geometry.parameters.radius
    assert(gap>.0029)
    stats.pulseGap=Math.min(stats.pulseGap,gap)
    return p.toArray()
   })
   if(!t){
    if(first.length)assert.deepEqual(first,pos)
    else first.push(...pos)
   }
   stats.frames++
  }
  stats.scenes++
 }finally{dispose(k.root)}
}
try{
 for(let i=8;i<=32;i++)scene([i%2?4:64,i%2?64:4,i/20])
 for(const p of photometer.presets)scene(p.values)
 console.log(photometer.id,stats)
}finally{restore()}
