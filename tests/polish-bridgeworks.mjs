import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'
import {bridgeworksModels as models} from '../src/bridgeworks-models.js'
import {catalog} from '../src/courses.js'

const restore=geometryCanvas()
const bounds=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const close=(x,y,e=3e-6)=>assert(Math.abs(x-y)<e,x+' ≠ '+y)
const checks={
 binomial(parts,[p,j],t){
  const ball=parts.示范小球[0],post=parts.分路钉[0],bar=parts.目标槽概率柱[0]
  const n=Math.min(6,Math.floor(7*t)),f=t*7-n
  const x=m=>(Math.round(j*m/6)-m/2)*.856
  close(world(ball).x,n===6?x(6):x(n)*(1-f)+x(n+1)*f)
  if(t<=6/7)assert(bounds(ball).min.z>bounds(post).max.z)
  if(t===1)close(bounds(ball).min.y,bounds(bar).max.y)
  close(bounds(bar).max.y+1.818,2.96*[1,6,15,20,15,6,1][j]*p**j*(1-p)**(6-j))
  close(bounds(post).min.z,bounds(parts.六层分路板[0]).max.z)
 },
 normalcurve(parts,[s,h],t){
  const [sweep,dot]=parts.密度扫描线,pt=world(dot),x=h*(2*t-1)
  close(pt.x,x*.698)
  close(pt.y+1.38,5.89*Math.exp(-.5*(x/s)**2)/(s*Math.sqrt(2*Math.PI)))
  close(bounds(sweep).min.y,-1.38)
  const base=bounds(parts.密度图底座[0])
  for(const handle of parts.对称区间边界.filter(o=>o.geometry.type==='SphereGeometry')){
   assert(bounds(handle).min.y>base.max.y)
   assert(bounds(dot).min.z>bounds(handle).max.z)
  }
  assert.equal(parts.正态密度曲线.length,2)
 },
 dihedral(parts,[r,angle],t){
  const hinges=parts.公共棱与铰链,shaft=hinges[0].geometry.parameters.radiusTop
  const sleeves=hinges.filter(o=>o.geometry.type==='LatheGeometry')
  assert.equal(sleeves.length,7)
  for(const [i,o] of sleeves.entries()){
   assert(o.geometry.parameters.points.every(p=>p.x>shaft))
   if(i)assert(bounds(sleeves[i-1]).max.z<bounds(o).min.z)
  }
  if(!t){
   const caps=hinges.filter(o=>o.geometry.type==='ExtrudeGeometry')
   assert.equal(caps.length,2)
   const center=world(hinges[0])
   for(const face of caps){
    const sign=Math.sign(face.position.z)
    const depthAt=y=>{
     const start=center.clone().add(new T.Vector3(0,y,2*sign))
     const ray=new T.Raycaster(start,new T.Vector3(0,0,-sign))
     return sign*ray.intersectObjects(hinges,false)[0].point.z
    }
    close(depthAt(0),1.63)
    close(depthAt(.052),1.649)
   }
  }
  const A=world(parts['固定页端点 A'][0]),B=world(parts['活动端点 B'][0])
  close(A.distanceTo(B),2*r*.713*Math.sin(angle*Math.PI/360))
  close(A.lerp(B,t).distanceTo(world(parts['外缘间距 AB'][1])),0)
 },
 lineplane(parts,[d,h],t){
  const P=world(parts.无人机机身[0]),point=world(parts['视线 OP'][1])
  close(P.x,-2.04+.64*d);close(P.y,-1.214+.64*h)
  close(point.x,-2.04+.64*d*t);close(point.y,-1.214+.64*h*t)
  const arms=parts.机臂与旋翼
  const guards=arms.filter(o=>o.geometry.type==='TorusGeometry')
  assert.equal(guards.length,4)
  for(const guard of guards){
   const [arm,motor,shaft,,...siblings]=guard.parent.children
   assert(bounds(arm).max.y<bounds(guard).min.y)
   close(bounds(motor).max.y,bounds(shaft).min.y)
   for(const blade of siblings.filter(b=>b.geometry.type==='BoxGeometry')){
    assert(bounds(motor).max.y<bounds(blade).min.y)
    const extent=blade.geometry.attributes.position
    for(let i=0;i<extent.count;i++){
     const p=new T.Vector3().fromBufferAttribute(extent,i).applyMatrix4(blade.matrix)
     assert(Math.hypot(p.x,p.z)<.19)
    }
   }
  }
 },
 twoslit(parts,[nm,d],t){
  const screen=bounds(parts.接收屏与边框[0]),carrier=bounds(parts.光具滑座[8])
  close(screen.min.x,bounds(parts.明暗干涉条纹[0]).max.x)
  assert(screen.max.x<carrier.min.x&&screen.min.y>bounds(parts.光学导轨[6]).max.y)
  if(!t){
   const frame=parts.接收屏与边框,strip=parts.明暗干涉条纹[0]
   // The strip's front edge is flush with the rim, but there must not
   // be a second surface at the same depth across the stripes.
   for(const y of [-1.535,0,1.535])for(const z of [-.982,0,.982]){
    const start=world(strip).add(new T.Vector3(-.2,y,z))
    const ray=new T.Raycaster(start,new T.Vector3(1,0,0))
    const plate=ray.intersectObject(frame[0],true)[0]
    close(plate.distance-ray.intersectObject(strip)[0].distance,.026)
   }
   const post=frame.find(o=>o.geometry.parameters?.radiusTop===.073)
   const seat=frame.find(o=>o.geometry.type==='BoxGeometry'&&o.position.y===-.731)
   for(let i=0;i<post.geometry.parameters.radialSegments;i++){
    const top=new T.Vector3().fromBufferAttribute(post.geometry.attributes.position,i).applyMatrix4(post.matrixWorld)
    const probe=new T.Raycaster(top.clone().add(new T.Vector3(0,-.01,0)),new T.Vector3(0,1,0))
    close(probe.intersectObject(seat)[0].point.distanceTo(top),0)
   }
  }
  const slit=parts.双缝挡板.slice(0,3).map(bounds)
  for(const i of [0,1]){
   const gap=slit[i+1].min.y-slit[i].max.y
   close(gap,.1)
   const from=(slit[i+1].min.y+slit[i].max.y)/2
   const dot=parts[i?'上缝到屏的光路':'下缝到屏的光路'][1]
   close(world(dot).y,from*(1-t)+(.122+.256*nm*.001/d)*t)
   assert(bounds(dot).max.x<screen.min.x)
  }
 },
 polarizer(parts,[input,angle],t){
  if(t)return
  for(const meter of [parts.入射光强表,parts.透射光强表]){
   const level=meter===parts.入射光强表?input:input*Math.cos(angle*Math.PI/180)**2
   const bands=meter.filter(o=>o.geometry.parameters?.radius===1.036)
   assert.equal(bands.length,level>.0001?2:0)
   for(const band of bands){
    const {arc,radius}=band.geometry.parameters
    close(arc,Math.PI*level/10)
    if(level===20)continue
    // Probe both ends along the tangent, across the centre and both
    // edges of the illuminated band, on each side of the meter.
    for(const phi of [0,arc])for(const off of [-.017,0,.017]){
     const x=Math.cos(phi),y=Math.sin(phi)
     const center=new T.Vector3(x,y,0).multiplyScalar(radius+off).applyMatrix4(band.matrixWorld)
     const inward=new T.Vector3(-y,x,0).multiplyScalar(phi?-1:1).transformDirection(band.matrixWorld)
     const ray=new T.Raycaster(center.clone().addScaledVector(inward,-.01),inward,0,.02)
     const [hit]=ray.intersectObject(band,false)
     assert(hit,'光强亮弧端面开口')
     close(hit.distance,.01)
    }
   }
  }
 },
 doppler(parts,[f,v],t){
  const source=world(parts.发声器[0]),track=bounds(parts.声源导轨[6])
  const [sleeve,body]=parts.声源滑车
  close(source.x,.456*v*(5*t-2.5)/f)
  close(world(sleeve).x,source.x)
  assert(bounds(body).min.y>track.max.y)
  close(bounds(body).min.y,bounds(sleeve).max.y)
  close(world(sleeve).y+.046,track.max.y)
  const deck=bounds(parts.声源导轨[0])
  for(const crest of parts.球面波峰截线){
   if(!crest.visible)continue
   const dt=crest.scale.x/(.456*340)
   close(world(crest).x,source.x-.456*v*dt)
   assert(bounds(crest).min.y>deck.max.y)
  }
 },
 grating(parts,[nm,m],t){
  const panel=bounds(parts.衍射测角板[0])
  const beam=bounds(parts.垂直入射光[0])
  close(beam.min.x,bounds(parts.单色光源.at(-1)).max.x)
  if(!t){
   const [barrel,left,middle,right,leftSeat,leftNut,rightSeat,rightNut]=parts.单色光源
   const hit=(origin,direction,node)=>{
    const point=new T.Raycaster(origin,direction).intersectObject(node)[0]?.point
    assert(point,'Missing contact surface on the grating light source')
    return point
   }
   // Compare the opposed surfaces, including the flanks of each saddle.
   // A flat seat against a round band passes a centre-line check alone.
   for(const [band,seat,nut] of [[left,leftSeat,leftNut],[right,rightSeat,rightNut]]){
    close(bounds(seat).min.z,panel.max.z)
    close(bounds(nut).max.z,panel.min.z)
    close(bounds(seat).min.x,bounds(band).min.x)
    close(bounds(seat).max.x,bounds(band).max.x)
    for(const dx of [-.022,0,.022])for(const y of [-.076,-.052,-.021,0,.021,.052,.076]){
     const axis=world(band).add(new T.Vector3(dx,y,0))
     const back=axis.clone().add(new T.Vector3(0,0,-.4))
     close(hit(axis,new T.Vector3(0,0,-1),seat).z,hit(back,new T.Vector3(0,0,1),band).z)
    }
   }
   for(const band of [left,middle,right])for(let j=0;j<64;j++){
    const a=2*Math.PI*(j+.5)/64,radial=new T.Vector3(0,Math.sin(a),Math.cos(a))
    const inside=world(band),outside=inside.clone().addScaledVector(radial,.4)
    close(hit(inside,radial,band).distanceTo(hit(outside,radial.clone().negate(),barrel)),0)
   }
  }
  assert(bounds(parts.等间距光栅[0]).min.z>panel.max.z)
  const gate=bounds(parts.等间距光栅[1])
  for(const pulse of parts.选级方向指示点){
   const p=world(pulse)
   close(Math.hypot(p.x+.998,p.y),1.976*t)
   close(Math.abs(p.y),1.976*t*nm*m/2000)
   assert(bounds(pulse).min.z>gate.max.z)
  }
 }
}
let scenes=0,frames=0
try{
 for(const [id,check] of Object.entries(checks)){
  const course=catalog.find(c=>c.id===id)
  const parameters=course.params.map(p=>Array.from({length:1+Math.round((p.max-p.min)/p.step)},(_,i)=>+(p.min+i*p.step).toFixed(5)))
  for(const a of parameters[0])for(const b of parameters[1]){
   const k=makeKit()
   try{
    models[id](k,[a,b],3)
    const parts=Object.fromEntries(studyParts(k,course).map(p=>[p.name,p.nodes]))
    const frame=t=>{
     k.ticks.forEach(fn=>fn(t))
     k.root.updateMatrixWorld(true)
     check(parts,[a,b],t)
     const matrices=[]
     k.root.traverse(o=>matrices.push(...o.matrixWorld.elements,+o.visible))
     assert(matrices.every(Number.isFinite))
     frames++
     return matrices
    }
    const initial=frame(0)
    for(let j=1;j<=14;j++)frame(j/14)
    frame(.29)
    assert.deepEqual(frame(0),initial)
    scenes++
   }finally{dispose(k.root)}
  }
 }
 console.log('bridgeworks',Object.keys(checks).length,'IDs',scenes,'setups',frames,'frames')
}finally{restore()}
