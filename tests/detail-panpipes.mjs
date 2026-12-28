import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {panpipes} from '../src/panpipes-model.js'
import {pipeTone} from '../src/music.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
function hits(root,origin,dir){
 const ray=new Raycaster(root.localToWorld(new Vector3(...origin)),new Vector3(...dir))
 return ray.intersectObject(root,true).filter(hit=>hit.object.isMesh)
}
const down=[0,-1,0],rear=[0,0,-1]
const reference=pipeTone(1,1)
let seats=0,frames=0,minGap=Infinity,minBolt=Infinity,maxMeshes=0,maxTris=0

function checkCutContacts(k,cut,L){
 const parts=studyParts(k,{id:'panpipes'})
 const [wall,trim,foot,stop]=['选中管的纵剖面','剖面管口与护箍','剖面底箍与铜托','剖面封底塞'].map(name=>parts.find(p=>p.name===name))
 // An isolated trim must not include unrelated hardware at the opposite end.
 for(const group of [trim,foot]){
  const box=new Box3()
  for(const node of group.nodes)box.expandByObject(node)
  assert(!box.isEmpty()&&box.max.y-box.min.y<.34,group.name)
 }
 // Cast separately against each detached group so the assembled wall
 // cannot stand in for a missing back face on a ferrule or plug.
 function contact(first,second,point,normal){
  for(const part of [first,second]){
   const dir=normal.clone().multiplyScalar(part===first?1:-1)
   const origin=cut.localToWorld(point.clone().addScaledVector(dir,-.01))
   const [hit]=new Raycaster(origin,dir,0,.015).intersectObjects(part.nodes,false)
   assert.ok(hit,part.name+' 未封闭的接触面 '+point.toArray())
   near(hit.distance,.01)
  }
 }
 for(let j=0;j<32;j++){
  const a=(j+.5)*Math.PI/32,radial=new Vector3(Math.cos(a),0,-Math.sin(a))
  const at=(r,y)=>radial.clone().multiplyScalar(r).setY(y)
  const axial=new Vector3(0,-1,0),apothem=Math.cos(Math.PI/64)
  contact(wall,trim,at(.332,L-.056),axial)
  contact(stop,wall,at(.332,-.06),axial)
  contact(foot,stop,at(.093,-.095),axial)
  contact(stop,foot,at(.093,-.112),axial)
  contact(wall,stop,at(.292*apothem,-.03),radial)
  for(const y of [L-.13,L-.2])contact(trim,wall,at(.37*apothem,y),radial)
  for(const y of [.12,.042,.198])contact(foot,wall,at(.37*apothem,y),radial)
 }
}

function checkThroughBolts(frame){
 // Probe the brass beside the slot from both sides of each joint. The
 // shaft must meet the underside of the head through the entire rail.
 for(const y of [.39,.99])for(let j=-4;j<=4;j++)for(const sign of [-1,1]){
  const x=-1.0975+j*.555
  const dx=-.015*Math.sin(.64),dy=.015*Math.cos(.64)
  const [under]=hits(frame,[x+dx,y+dy,0],[0,0,sign])
  const [head,shaft]=hits(frame,[x+dx,y+dy,.6*sign],[0,0,-sign])
  near(under.distance,.361)
  assert.equal(under.object,head.object)
  assert.notEqual(shaft.object,head.object)
  near(shaft.point.z,under.point.z)
  // A narrow annular clearance separates the tie and the bore. It must
  // run through the beam, while the outer rim still bears on solid wood.
  for(const r of [-1,1]){
   const inside=[x+r*.0245,y,.3125*sign]
   const [rod]=hits(frame,inside,[-r,0,0])
   const [wall]=hits(frame,inside,[r,0,0])
   assert.equal(rod.object,shaft.object)
   near(rod.distance,.0005)
   near(wall.distance,.001)
   near(hits(frame,[x+r*.025,y,0],[0,0,sign])[0].distance,.361)
   near(hits(frame,[x+r*.033,y,0],[0,0,sign])[0].distance,.264)
  }
  const [slot]=hits(frame,[x,y,.6*sign],[0,0,-sign])
  near(head.point.z*sign,.377)
  near(slot.distance-head.distance,.004)
 }
}

for(let i=1;i<=8;i++)for(let mode=1;mode<=3;mode++){
 const k=makeKit()
 panpipes(k,[i,mode],3)
 k.root.updateMatrixWorld(true)
 const named=n=>k.root.getObjectByName(n)
 const assembly=n=>k.root.children.find(c=>c.userData.assembly?.name===n)
 const tube=named('pipe-'+i),frame=assembly('束带与横梁'),cut=assembly('选中管的纵剖面')
 assert.deepEqual(k.controls.get(cut),{index:0,value:i})
 const voice=pipeTone(i,mode),L=3.56*voice.length/reference.length
 near(cut.position.y,-L/2)
 const collar=tube.children.find(o=>o.geometry?.type==='TorusGeometry')
 const wave=cut.children.find(o=>o.userData.assembly?.name==='空气位移与驻波')
 const air=Array.from({length:21},(_,j)=>named('air-'+j))
 if(mode===1&&(i===1||i===8))checkThroughBolts(frame)
 if(mode===1){
  checkCutContacts(k,cut,L)
  // Probe both walls below the rolled lip. Neither the rim nor the shoe
  // may change the acoustic length, even at the edge of the open bore.
  for(const side of [-1,1]){
   near(hits(tube,[side*.217,.1,0],down)[0].distance,.1)
   near(hits(tube,[0,-.075,0],[side,0,0])[0].distance,.191)
   near(hits(tube,[side*.4,-.075,0],[-side,0,0])[0].distance,.4-.248)
   for(const x of [.03,.18,.19]){
    const [hit]=hits(tube,[side*x,.2,0],down)
    assert.equal(hit.object.name,'closed-foot')
    near(hit.distance,.2+L)
   }
   // The section must be flush all the way from the lip across the old
   // triangular opening and down through the inset plug and its heel.
   for(const [x,y] of [[.325,L-.01],[.346,L-.04],[.313,L/2],[.318,-.033],[.23,-.03],[.13,-.102],[.08,-.118]]){
    const [hit]=hits(cut,[side*x,y,.5],rear)
    near(hit.point.z,0)
   }
   for(const y of [.39,.99]){
    const x=tube.position.x
    for(const dx of [-.12,.12]){
     const [seat,rail]=hits(frame,[x+dx,y,0],[0,0,side])
     const [shell]=hits(tube,[dx,y-tube.position.y,side*.5],[0,0,-side])
     const [back]=hits(seat.object,[x+dx,y,side*.5],[0,0,-side])
     near(seat.distance+shell.distance,.5)
     near(rail.distance+back.distance,.5)
     assert.ok(rail.distance-seat.distance>.015)
     seats++
    }
    const [bolt]=hits(frame,[x,y,0],[side,0,0])
    const [wall]=hits(tube,[side*.26,y-tube.position.y,0],[-side,0,0])
    const gap=bolt.distance+wall.distance-.26
    assert.ok(gap>.005)
    minBolt=Math.min(minBolt,gap)
   }
  }
  // Use the rear half of the cut to avoid the moving diagram.
  near(hits(cut,[0,L/2,-.1],rear)[0].distance,.292-.1)
  const [stop]=hits(cut,[.035,L+.2,-.27],down)
  assert.equal(stop.object.name,'closed-foot')
  near(stop.distance,.2+L)
  for(const [x,depth] of [[.07,.124],[.134,.112],[.192,.095]]){
   near(hits(tube,[x,-L-.2,0],[0,1,0])[0].distance,.2-depth)
  }
 }
 const start=[collar,...air].map(o=>o.position.y)
 const nodes=wave.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&o.position.z>0)
 assert.equal(nodes.length,mode)
 nodes.forEach((node,j)=>{
  near(node.position.y,2*j*L/(2*mode-1))
  assert.ok(air[0].position.z-node.position.z>node.geometry.parameters.radiusTop+air[0].geometry.parameters.radius)
 })
 for(let n=0;n<=240;n++){
  const u=n/240,phase=Math.cos(3*Math.PI*voice.frequency/reference.base*u)
  k.ticks.forEach(fn=>fn(u))
  assert.ok(collar.position.y-collar.geometry.parameters.tube>.011)
  near(air[0].position.y,0)
  near(air[20].position.y,L*(1+.044*(-1)**(mode-1)*phase/Math.sqrt(2*mode-1)))
  for(let j=1;j<air.length;j++){
   const gap=air[j].position.y-air[j-1].position.y
   assert.ok(gap>2*air[j].geometry.parameters.radius)
   minGap=Math.min(minGap,gap)
  }
  frames++
 }
 k.ticks.forEach(fn=>fn(0))
 assert.deepEqual([collar,...air].map(o=>o.position.y),start)
 let meshes=0,tris=0
 k.root.traverse(o=>{
  if(!o.isMesh)return
  meshes++
  tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 })
 maxMeshes=Math.max(maxMeshes,meshes)
 maxTris=Math.max(maxTris,tris)
 dispose(k.root)
}
assert.ok(maxMeshes<321&&maxTris<71700)
console.log('排箫 8 管 × 3 模态，'+seats+' 处承托贴合，'+frames+' 帧，气点最小中心距 '+minGap.toFixed(5)+'，拉杆最小净空 '+minBolt.toFixed(5)+'，最多 '+maxMeshes+' 网格、'+maxTris+' 三角形')
