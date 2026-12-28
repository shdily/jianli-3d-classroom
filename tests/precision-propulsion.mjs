import assert from 'node:assert/strict'
import * as T from 'three'
import {buildEngine} from '../src/propulsion-models.js'
import {dispose,makeKit} from '../src/primitives.js'

const V=(...v)=>new T.Vector3(...v)
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
function matrix(mesh,i){
 const m=new T.Matrix4()
 mesh.getMatrixAt(i,m)
 return m.premultiply(mesh.matrixWorld)
}
function range(mesh){
 const g=mesh.geometry
 if(!g.boundingBox)g.computeBoundingBox()
 return g.boundingBox
}
// Intersect the actual faceted support, including its outward taper
// and the radial expansion used by the exploded view.
function seatDepth(under,matrix,axis,depth){
 const top=axis.clone().multiplyScalar(depth.max).applyMatrix4(matrix)
 const bottom=axis.clone().multiplyScalar(depth.min).applyMatrix4(matrix)
 const ray=new T.Raycaster(top,bottom.clone().sub(top).normalize())
 const hit=ray.intersectObject(under,false)[0]
 assert(hit&&hit.distance>.001&&hit.distance<top.distanceTo(bottom)-.0005)
}
let placements=0,locks=0,frames=0,gap=0,joins=0
function bolts(casing,lands){
 const select=name=>casing.children.filter(o=>o.userData.part?.endsWith(name))
 const washers=select('平垫圈'),screws=select('螺钉')
 const seats=casing.children.filter(o=>o.name==='机匣螺钉座')
 assert.equal(seats.length,lands.length)
 for(const [j,pad] of seats.entries()){
  const washer=washers[j],screw=screws[j]
  assert.equal(washer.count,pad.count);assert.equal(screw.count,pad.count)
  const p=range(pad),w=range(washer)
  for(let i=0;i<pad.count;i++){
   const base=matrix(pad,i),ring=matrix(washer,i),cap=matrix(screw,i)
   const error=V(0,p.max.y,0).applyMatrix4(base).distanceTo(V(0,0,w.min.z).applyMatrix4(ring))
   gap=Math.max(gap,error)
   near(error,0)
   near(V(0,0,w.max.z).applyMatrix4(ring).distanceTo(V().applyMatrix4(cap)),0)
   seatDepth(lands[j],base,V(0,1,0),{min:p.min.y,max:p.max.y})
   // Every washer vertex must project within the pad's inscribed disk.
   const local=base.clone().invert().multiply(ring),g=pad.geometry.parameters
   const pnt=V(),pos=washer.geometry.attributes.position
   for(let k=0;k<pos.count;k++){
    pnt.fromBufferAttribute(pos,k).applyMatrix4(local)
    assert(Math.hypot(pnt.x,pnt.z)<g.radiusTop*Math.cos(Math.PI/g.radialSegments))
   }
   placements++
  }
 }
}
function panels(get,all){
 const rests=get('外涵面板锁座'),tabs=get('外涵面板锁舌'),doors=all('外涵检修面板')
 assert.equal(rests.count,doors.length*2)
 for(let i=0;i<rests.count;i++){
  const rest=matrix(rests,i),tab=matrix(tabs,i),box=range(rests)
  near(V(0,box.max.y,0).applyMatrix4(rest).distanceTo(V(0,range(tabs).min.y,0).applyMatrix4(tab)),0)
  seatDepth(doors[Math.floor(i/2)],rest,V(0,1,0),{min:box.min.y,max:box.max.y})
  locks++
 }
}
function checkStrap(ring,skin){
 const profile=skin.geometry.parameters.points
 const p=ring.geometry.attributes.position,n=ring.geometry.parameters.points.length
 for(let j=0;j<n;j++){
  const x=p.getX(j),r=Math.hypot(p.getY(j),p.getZ(j))
  let parent=-Infinity
  for(let i=1;i<profile.length;i++){
   const a=profile[i-1],b=profile[i]
   if(a.y<=x&&x<=b.y&&a.y<b.y)parent=Math.max(parent,a.x+(b.x-a.x)*(x-a.y)/(b.y-a.y))
  }
  assert(Number.isFinite(parent))
  if(j===0||j===n-1)near(r,parent)
  else assert(r>parent+.008)
 }
 joins++
}

// Measure where the actual facets meet, halfway between two lathe
// samples. Inlet trim sits outside the case but inside the wear liner.
function checkInlet(intake){
 const [lip,white,steel,liner,teal,blue,fins,wall,wide,front,aft,ribs]=intake.children
 const seat=(part,point,sign)=>{
  const n=V(0,point.y,point.z).normalize().multiplyScalar(sign)
  const ray=new T.Raycaster(point.clone().addScaledVector(n,.06),n.negate(),0,.12)
  const hit=ray.intersectObject(part,false)[0]
  assert(hit,'进气口支承面缺失')
  return hit.distance-.06
 }
 const point=(mesh,i)=>V().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld)
 // Both sides of the rolled lip close on the next skin. The liner
 // backing meets the housing at its front and rear seats.
 const shared=(mesh,other)=>geometryPoints(mesh).filter(v=>geometryPoints(other).some(w=>v.distanceTo(w)<1e-6))
 function geometryPoints(mesh){
  return mesh.geometry.parameters.points.slice(0,-1).map((_,i)=>point(mesh,i))
 }
 assert.equal(shared(lip,wall).length,1)
 assert.equal(shared(lip,liner).length,1)
 assert.equal(shared(wall,liner).length,2)
 for(const [wallPart,sign,bands] of [[lip,1,[white,steel]],[liner,-1,[teal,blue]],[wall,1,[wide,front,aft]]]){
  for(const band of bands){
   const {points,segments}=band.geometry.parameters
   assert.equal(segments,wallPart.geometry.parameters.segments)
   for(let j=0;j<points.length;j++){
    const mid=point(band,j).lerp(point(band,j+points.length),.5)
    const h=seat(wallPart,mid,sign)
    if(j===0||j===points.length-1)near(h,0)
    else assert(h>.002,'进气口箍带埋入支承面')
   }
  }
 }
 // The two trim rings must end before the first strip of the liner.
 assert(range(teal).max.x<range(blue).min.x)
 const strip=new T.Matrix4()
 fins.getMatrixAt(0,strip)
 assert(range(blue).max.x<range(fins).min.x+strip.elements[12])
 assert.equal(ribs.count,90)
 for(let i=0;i<ribs.count;i++){
  const m=matrix(ribs,i),p=ribs.geometry.attributes.position
  // Test both edges of the sloped foot, not just its centre.
  const normal=ribs.geometry.attributes.normal
  let corners=0
  for(let j=0;j<p.count;j++)if(normal.getY(j)<-.99){
   const h=seat(wall,V().fromBufferAttribute(p,j).applyMatrix4(m),1)
   assert(h<-.0005&&h>-.003,'进气机匣纵肋悬空或埋入过深')
   corners++
  }
  assert.equal(corners,4)
 }
}

// Check the complete blade skins against the actual cut in the nacelle.
// A shaft centreline or a vane's instance origin misses the swept tips.
function checkStators(rows,wall){
 const {phiStart,phiLength}=wall.geometry.parameters
 const start=phiStart+Math.PI/2,turn=2*Math.PI
 const m=new T.Matrix4(),v=V()
 assert.equal(rows.length,14)
 for(const row of rows){
  if(phiLength===turn){
   row.getMatrixAt(0,m)
   v.set(0,1,0).transformDirection(m.premultiply(row.matrixWorld))
   near(v.y,Math.cos(start));near(v.z,Math.sin(start))
   continue
  }
  const p=row.geometry.attributes.position
  let first=Infinity,last=-Infinity
  for(let i=0;i<row.count;i++){
   row.getMatrixAt(i,m)
   m.premultiply(row.matrixWorld)
   for(let j=0;j<p.count;j++){
    v.fromBufferAttribute(p,j).applyMatrix4(m)
    const phase=(Math.atan2(v.z,v.y)-start+2*turn)%turn
    first=Math.min(first,phase);last=Math.max(last,phase)
   }
  }
  assert(first>.008&&phiLength-last>.008,row.userData.part+' 越过机匣剖边')
  near(first,phiLength-last)
 }
}

const cuts=[174,...Array.from({length:17},(_,i)=>15*i)]
for(const cut of cuts){
 const k=makeKit(),e=buildEngine(k,cut%2?[10,2,cut]:[50,10,cut],1,true)
 const get=n=>k.root.getObjectByName(n),all=n=>k.root.getObjectsByProperty('name',n)
 const cold=e.components[2],hot=get('涡轮机匣外壁').parent
 const stators=[]
 k.root.traverse(o=>{if(o.isInstancedMesh&&/静叶|导向叶片/.test(o.userData.part))stators.push(o)})
 const snapshot=()=>[cold,hot,...all('机匣螺钉座'),e.high,e.low].flatMap(o=>o.matrixWorld.toArray())
 const pose=(t,u)=>{e.split(u);e.advanceAt(t);k.root.updateMatrixWorld(true)}
 pose(0,0)
 checkInlet(e.components[0])
 const initial=snapshot()
 for(const [name,parent,n] of [['外涵道箍带','外涵道壁',7],['压气机箍带','压气机外壁',8],
  ['燃烧室内箍','燃烧室内衬',6],['燃烧室外箍','燃烧室外壁',6],['涡轮机匣连接环','涡轮机匣外壁',5]]){
  assert.equal(all(name).length,n)
  for(const band of all(name))checkStrap(band,get(parent))
 }
 for(let i=0;i<=8;i++){
  const u=1-Math.abs(1-i/4)
  pose(i*.57,u)
  if(cut===174&&(i===2||i===4||i===8))checkInlet(e.components[0])
  near(e.high.rotation.x,-1.642*i*.57);near(e.low.rotation.x,-1.07*i*.57)
  near(hot.scale.y,1+.21*u);near(cold.position.x,-.31*u)
  bolts(cold,[get('外涵道壁')]);bolts(hot,all('涡轮机匣连接环'))
  panels(get,all)
  checkStators(stators,get('外涵道壁'))
  frames++
 }
 pose(0,0);assert.deepEqual(snapshot(),initial)
 dispose(k.root)
}
console.log('turbofan',{cuts:cuts.length,frames,placements,locks,joins,gap})
