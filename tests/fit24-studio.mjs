import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studioModels} from '../src/studio-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const all=(o,key)=>o.getObjectsByProperty('name',key)
const parts=(o,label)=>o.children.filter(p=>p.userData.assembly?.name===label)
const point=new Vector3()
let frames=0,ringHits=0,tipError=0,stopGap=Infinity,beadGap=Infinity
function run(id,v,step,check){
 const k=makeKit()
 try{
  studioModels[id](k,v,step)
  const sample=t=>{
   k.ticks.forEach(tick=>tick(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  sample(0)
  check(k.root,sample,key=>k.root.getObjectByName(key))
 }finally{dispose(k.root)}
}

for(const n of [0,4,10])run('split',[n],0,(root,sample)=>{
 const stars=[]
 for(const tray of all(root,'ten-frame')){
  const [back,band,panel]=tray.children.slice(0,3).map(box)
  near(back.max.z,band.min.z)
  near(band.max.z,panel.min.z)
  near(box(parts(tray,tray.userData.dir<0?'蓝框数字牌':'橙框数字牌')[0]).min.z,panel.max.z)
  assert.equal(parts(tray,'框背支架').length,1)
  const seats=all(tray,'star-seat'),lips=all(tray,'seat-lip')
  for(const [j,seat] of seats.entries()){
   near(panel.max.z,box(seat).min.z)
   near(box(seat).max.z,box(lips[j]).min.z)
  }
  for(const [j,star] of all(tray,'star').entries()){
   const shell=star.children[0]
   shell.geometry.computeBoundingBox()
   stars.push({star,stem:all(tray,'star-stem')[j],joint:all(tray,'star-joint')[j],
    plane:shell.position.z+shell.geometry.boundingBox.min.z})
  }
 }
 assert.equal(stars.length,10)
 // Transform every vertex of the fixed hemispherical tip into the tilted
 // star's coordinates. It must touch the flat back without breaking through.
 const mat=new Matrix4()
 for(let f=0;f<=48;f++){
  sample(f/48)
  for(const {star,stem,joint,plane} of stars){
   near(box(stem).max.z,box(joint).min.z)
   mat.copy(star.matrixWorld).invert().multiply(joint.matrixWorld)
   let top=-Infinity
   const attr=joint.geometry.attributes.position
   for(let i=0;i<attr.count;i++)top=Math.max(top,point.fromBufferAttribute(attr,i).applyMatrix4(mat).z)
   assert(top<=plane+1e-6)
   tipError=Math.max(tipError,plane-top)
  }
 }
})
assert(tipError<.0002)

run('mirror',[1,4],3,(root,sample,get)=>{
 const guide=get('fold-bead'),[pin]=parts(root,'中间折痕')
 const shaft=box(pin),attr=guide.geometry.attributes.position
 for(let i=0;i<attr.count;i++){
  const r=Math.hypot(attr.getX(i),attr.getZ(i))
  beadGap=Math.min(beadGap,r-pin.geometry.parameters.radiusTop)
 }
 assert(beadGap>.0039)
 for(let f=0;f<=32;f++){
  sample(f/32)
  assert(box(guide).max.y<shaft.max.y&&box(guide).min.y>shaft.min.y)
 }
 sample(0)
 for(const wing of all(root,'wing')){
  const patterns=all(wing,'wing-pattern'),paper=box(wing.getObjectByName('wing-sheet'))
  const marks=all(wing,'wing-freckle'),segments=all(wing,'wing-measure').map(box)
  assert.equal(marks.length,5)
  assert.equal(segments.length,5)
  for(const face of patterns)near(box(face).min.z,paper.max.z)
  // Probe each actual rim vertex rather than just the disk centre. A
  // contact on the bevel, on bare paper or across two colours fails.
  for(const [j,spot] of marks.entries()){
   const vertices=spot.geometry.attributes.position,foot=box(spot).min.z
   const ray=new Raycaster(new Vector3(),new Vector3(0,0,-1))
   for(let i=0;i<vertices.count;i++){
    point.fromBufferAttribute(vertices,i).applyMatrix4(spot.matrixWorld)
    if(point.z>foot+1e-6)continue
    ray.ray.origin.set(point.x,point.y,1)
    const hit=ray.intersectObjects(patterns)[0]
    assert(hit?.object===patterns[j<3?0:2])
    near(hit.point.z,foot)
    ringHits++
   }
  }
  for(const [j,socket] of all(wing,'socket').entries()){
   const [pad,lip]=socket.children.map(box)
   near(pad.min.z,paper.max.z)
   near(pad.max.z,lip.min.z)
   const [left,right]=wing.scale.x>0?[segments[j],segments[j+1]]:[segments[j+1],segments[j]]
   near(left.max.x,pad.min.x)
   near(right.min.x,pad.max.x)
   const marker=wing.getObjectByName('spot')
   if(socket.userData.j===marker.userData.value)near(lip.max.z,box(marker.children[0]).min.z)
  }
 }
})
assert(ringHits>=240)

for(const v of [[-4,-5],[4,5],[-1,3],[0,0]])run('signed',v,2,(root,sample,get)=>{
 const face=box(get('axis-face')),axis=box(get('positive-axis')),rod=box(get('slider-rod'))
 near(face.max.z,axis.min.z)
 for(const tick of all(root,'tick')){
  const b=box(tick)
  near(b.min.z,face.max.z)
  const ray=new Raycaster(b.getCenter(new Vector3()),new Vector3(0,-1,0))
  near(b.min.y,ray.intersectObject(get('positive-axis'))[0].point.y)
  assert(b.max.y<face.max.y)
  if(tick.userData.i===v[0])near(b.max.z,box(get('start-stem')).min.z)
 }
 const [left,right]=all(root,'rail-stop').map(box)
 near(left.max.x,rod.min.x)
 near(right.min.x,rod.max.x)
 for(let i=0;i<=32;i++){
  sample(i/32)
  const [body,visor,...lights]=get('cursor').children.slice(0,4).map(box)
  const [sleeve,link]=get('cursor-carriage').children.map(box)
  near(sleeve.max.z,link.min.z)
  near(link.max.z,body.min.z)
  assert(link.max.y>body.min.y&&link.min.y<body.max.y)
  near(body.max.z,visor.min.z)
  for(const light of lights)near(visor.max.z,light.min.z)
  near(box(get('cursor-tip')).max.y,body.min.y)
  stopGap=Math.min(stopGap,sleeve.min.x-left.max.x,right.min.x-sleeve.max.x)
 }
})
assert(stopGap>.012)
console.log('studio contact checks',{frames,ringHits,tipError,beadGap,stopGap})
