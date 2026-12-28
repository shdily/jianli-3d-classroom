import assert from 'node:assert/strict'
import * as T from 'three'
import {xylophone} from '../src/xylophone-model.js'
import {barTone} from '../src/music.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const near=(a,b,d=1e-6)=>assert(Math.abs(a-b)<d,a+' ≠ '+b)
const sample=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const coords=o=>o.getWorldPosition(new T.Vector3())
const down=new T.Vector3(0,-1,0)
const ray=(o,x,z)=>new T.Raycaster(new T.Vector3(x,1,z),down).intersectObject(o,false)[0]?.point.y
let frames=0,hits=0,meshes=0,triangles=0
let minCord=Infinity,minAir=Infinity,minPin=Infinity,minPad=Infinity

// Look into each separated part from its mating side. An open shell
// can share the correct outer rim but still have no socket or end face.
function checkMalletJoint(k,head){
 const parts=studyParts(k,{id:'xylophone'})
 const cup=parts.find(p=>p.name==='圆槌头').nodes
 const stem=parts.find(p=>p.name==='琴槌').nodes
 const seat=head.worldToLocal(sample(head,head.geometry.parameters.points.length-1)).y
 for(let i=0;i<32;i++){
  const a=(i+.5)*Math.PI/16
  const point=(r,y)=>new T.Vector3(r*Math.sin(a),y,r*Math.cos(a))
  const cast=(objects,p,d)=>{
   const ray=new T.Raycaster(head.localToWorld(p),d.transformDirection(head.matrixWorld),0,.2)
   const hit=ray.intersectObjects(objects,false)[0]
   assert(hit,'missing contact surface on separated mallet')
   return head.worldToLocal(hit.point)
  }
  const top=r=>cast(cup,point(r,.21),point(0,-1)).y
  const bottom=r=>cast(stem,point(r,.02),point(0,1)).y
  near(top(.068),seat);near(bottom(.068),seat)
  near(top(.017),seat-.087);near(bottom(.017),seat-.078)
  const wall=cast(cup,point(0,seat-.04),point(1,0))
  const pin=cast(stem,point(.07,seat-.04),point(-1,0))
  near(Math.hypot(wall.x,wall.z)-Math.hypot(pin.x,pin.z),.004*Math.cos(Math.PI/32))
 }
}

// Inspect both separated parts. The cord must run through each cushion,
// with space between its skin and the inner wall all the way to both ends.
function checkThreading(k){
 const parts=studyParts(k,{id:'xylophone'})
 const cords=parts.find(p=>p.name==='支承绳').nodes.filter(o=>o.name==='wood-cord')
 const pads=parts.find(p=>p.name==='两排软支点').nodes.filter(o=>o.name==='wood-support')
 assert.equal(cords.length,2)
 assert.equal(pads.length,16)
 const distance=(o,p,d,far=.06)=>new T.Raycaster(p,d,0,far).intersectObject(o,false)[0]?.distance
 for(const pad of pads){
  const centre=coords(pad),cord=cords.find(o=>o.scale.z*centre.z>0)
  for(const side of [-1,1]){
   const axis=new T.Vector3(side,0,0)
   const start=centre.clone().addScaledVector(axis,-.3)
   assert.equal(distance(pad,start,axis,.6),undefined,'blocked cord bore')
   start.y+=.025
   near(distance(pad,start,axis,.6),.06)
  }
  for(const x of [-.239,-.12,0,.12,.239]){
   const p=centre.clone()
   p.x+=x
   for(let j=0;j<16;j++){
    const a=j*Math.PI/8,d=new T.Vector3(0,Math.cos(a),Math.sin(a))
    const bore=distance(pad,p,d)
    const radius=.03-distance(cord,p.clone().addScaledVector(d,.03),d.negate())
    assert(radius>.0165&&radius<.01801,'missing or twisted cord in cushion')
    assert(bore-radius>.0015&&bore-radius<.0041,'cord to bore clearance')
   }
  }
 }
}

function mounting(root,boards){
 const named=name=>root.getObjectByName(name)
 const pins=named('wood-pins'),rack=named('wood-rack')
 assert.equal(pins.count,18)
 const positions=Array.from({length:18},(_,i)=>{
  const m=new T.Matrix4()
  pins.getMatrixAt(i,m)
  return new T.Vector3().setFromMatrixPosition(m)
 })
 for(const [j,b] of boards.entries()){
  const x=coords(b).x,pipe=named('wood-resonator-'+(j+1))
  const bounds=new T.Box3().setFromObject(pipe)
  near(bounds.getCenter(new T.Vector3()).x,x)
  near(bounds.max.y,-.164)
  near((bounds.max.y-bounds.min.y)*barTone(j+1,1).frequency,.608*barTone(1,1).frequency,.0001)
  assert(bounds.min.y>-.878&&Math.abs(x)+.237<3.39-.1625)
  // Rays through the mouth reach the inside floor, with a wall below.
  // The narrower body passes through the plate; the flange cannot.
  near(ray(pipe,x,.03),bounds.min.y+.023)
  near(ray(pipe,x,.196),bounds.max.y)
  for(let i=0;i<12;i++){
   const a=2*Math.PI*i/12
   const at=r=>ray(rack,x+r*Math.sin(a),r*Math.cos(a))
   assert.equal(at(.204),undefined)
   near(at(.22),-.295)
  }
  const p=b.geometry.attributes,uv=p.uv
  for(let i=0;i<uv.count;i++){
   if(Math.abs(p.normal.getZ(i))>.99)assert(uv.getY(i)<32/384)
   if(p.normal.getY(i)>.99)assert(uv.getY(i)>32/384)
  }
  for(const post of positions)minPin=Math.min(minPin,Math.abs(post.x-x)-.708/2-.05)
 }
 const pads=root.getObjectsByProperty('name','wood-support')
 const cords=root.getObjectsByProperty('name','wood-cord')
 assert.equal(pads.length,16)
 assert.equal(cords.length,2)
 assert.equal(cords[0].geometry,cords[1].geometry)
 for(const cord of cords){
  const side=Math.sign(cord.scale.z)
  const row=pads.map(coords).filter(c=>c.z*side>0).sort((a,b)=>a.x-b.x)
  assert.equal(row.length,8)
  // Each of the nine visible spans has thirteen octagonal cross sections.
  // Check attachment and the distance of every straight piece to the pin.
  const ring=i=>{
   const p=new T.Vector3()
   for(let n=0;n<8;n++)p.add(sample(cord,9*i+n))
   return p.divideScalar(8)
  }
  for(let j=0;j<9;j++){
   const start=j*13,pin=positions[(side<0?0:9)+j].clone()
   pin.y=ring(start).y
   if(j)near(ring(start).distanceTo(row[j-1].clone().add(new T.Vector3(.24,0,0))),0)
   if(j<8)near(ring(start+12).distanceTo(row[j].clone().add(new T.Vector3(-.24,0,0))),0)
   for(let i=0;i<12;i++){
    const line=new T.Line3(ring(start+i),ring(start+i+1))
    const closest=line.closestPointToPoint(pin,true,new T.Vector3())
    minCord=Math.min(minCord,closest.distanceTo(pin)-.036-.018)
   }
  }
 }
 assert(minPin>.019&&minCord>.03)
 const mallet=named('wood-mallet'),handle=named('wood-handle')
 assert.equal(mallet.parent,handle.parent)
 // Coincident rim of the spherical striking head and the flared socket.
 for(let i=0;i<=32;i++){
  const tip=i*mallet.geometry.parameters.points.length+mallet.geometry.parameters.points.length-1
  near(sample(mallet,tip).distanceTo(sample(handle,i*handle.geometry.parameters.points.length)),0)
 }
 const tags=new Set()
 root.traverse(o=>{
  if(!o.isMesh)return
  const tag=o.parent.userData.assembly||o.parent.parent?.userData.assembly
  assert(tag?.name&&tag.note)
  tags.add(tag.name)
  meshes++
  triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
 })
 assert.equal(tags.size,12)
 assert(meshes<=137&&triangles<=56880)
}

for(let bar=1;bar<=8;bar++)for(let force=1;force<=3;force++){
 const k=makeKit()
 try{
  xylophone(k,[bar,force],(bar+force)%4)
  const {root}=k
  root.updateMatrixWorld(true)
  const boards=Array.from({length:8},(_,i)=>root.getObjectByName('wood-bar-'+(i+1)))
  if(!meshes){mounting(root,boards);checkThreading(k)}
  const head=root.getObjectByName('wood-mallet'),body=boards[bar-1],origin=coords(body)
  assert.equal(k.controls.get(head.parent).value,bar)
  assert.deepEqual(boards.map(o=>k.controls.get(o.parent).value),[1,2,3,4,5,6,7,8])
  const pads=root.getObjectsByProperty('name','wood-support').filter(o=>Math.abs(coords(o).x-origin.x)<1e-6)
  const p=body.geometry.attributes.position
  const rest=p.array.slice(),length=barTone(bar,force).length*12
  const idles=boards.filter(o=>o!==body).map(o=>o.geometry.attributes.position)
  const ends=[]
  const line=[]
  for(let i=0;i<p.count;i++){
   if(Math.abs(p.getX(i))>1e-7)continue
   if(Math.abs(p.getY(i)+.091)<1e-6)line.push(i)
   if(Math.abs(p.getY(i))<1e-7&&Math.abs(Math.abs(p.getZ(i))-length/2)<1e-6)ends.push(i)
  }
  assert.equal(ends.length,2)
  line.sort((i,j)=>p.getZ(i)-p.getZ(j))
  const centre=line.find(i=>Math.abs(p.getZ(i))<1e-6)
  const top=()=>origin.y+p.getY(centre)+.182
  const contacts=[]
  for(const pad of pads){
   const z=coords(pad).z
   near(Math.abs(z)/length,.275842477)
   const box=new T.Box3().setFromObject(pad)
   near(box.min.y,-.146)
   const crest=line.find(i=>Math.abs(p.getZ(i)-z)<1e-6)
   assert(crest!==undefined)
   contacts.push([crest,box.max.y])
  }
  assert.equal(contacts.length,2)
  // Interpolate the underside faces at each shoulder and cord vertex.
  const supports=[]
  for(const o of [...pads,...root.getObjectsByProperty('name','wood-cord')]){
   for(let i=0;i<o.geometry.attributes.position.count;i++){
    const v=sample(o,i)
    if(Math.abs(v.x-origin.x)>.354)continue
    const j=line.findIndex(idx=>p.getZ(idx)>v.z)
    assert(j>0)
    const l=line[j-1],r=line[j]
    supports.push([l,r,(v.z-p.getZ(l))/(p.getZ(r)-p.getZ(l)),v.y])
   }
  }
  // All four strikes use the same clock, with no movement in idle bars.
  let first
  for(let f=0;f<=192;f++){
   const t=f/192,phase=f%48/48
   k.ticks.forEach(tick=>tick(t))
   const h=coords(head)
   near(h.x,origin.x)
   if(f===0||f===24||f===192)checkMalletJoint(k,head)
   const gap=h.y-.178-top()
   if(f%48===0){
    near(gap,0);near(h.z,0)
    near(sample(head,10).y,top())
    assert.deepEqual(p.array,rest)
    hits++
   }else assert(gap>0)
   for(const [i,y] of contacts)near(origin.y+p.getY(i),y)
   for(const [l,r,u,y] of supports){
    minPad=Math.min(minPad,origin.y+T.MathUtils.lerp(p.getY(l),p.getY(r),u)-y)
   }
   const amplitude=.027*force*Math.exp(-3.8*phase)*(1-phase)**2*
    Math.sin(2*Math.PI*2.45*barTone(bar,force).frequency/barTone(1,1).frequency*phase)
   for(const i of ends)near(p.getY(i)-rest[3*i+1],amplitude)
   assert(idles.every(attr=>attr.version===0))
   minAir=Math.min(minAir,origin.y+p.getY(centre)+.164)
   if(f===1)first=p.array.slice()
   frames++
  }
  k.ticks.forEach(tick=>tick(1/192))
  assert.deepEqual(p.array,first)
 }finally{dispose(k.root)}
}
assert(minPad>=-1e-6&&minAir>.06)
console.log('木琴专项', {meshes,triangles,frames,hits,minPin,minCord,minPad,minAir})
