import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {primaryModels} from '../src/foundations-primary.js'
import {middleModels} from '../src/foundations-middle.js'
import {catalog} from '../src/courses.js'
import {makeKit,dispose} from '../src/primitives.js'

const near=(a,b=0)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const find=(p,prefix)=>p.children.filter(o=>o.name.startsWith(prefix))
const get=(p,name)=>{const o=p.getObjectByName(name);assert(o,name);return o}
const pos=o=>o.getWorldPosition(new Vector3())
const limits={wheelGap:Infinity,boreGap:Infinity,socketGap:Infinity,slingGap:Infinity,baseGap:Infinity}
function geometry(o){
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 return o.geometry.boundingBox.clone()
}
function local(o){
 o.updateMatrix()
 return geometry(o).applyMatrix4(o.matrix)
}
function instance(o,i){
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return geometry(o).applyMatrix4(m)
}
function radius(o,axis,min=false){
 const p=o.geometry.attributes.position
 let result=min?Infinity:0
 for(let i=0;i<p.count;i++){
  const r=Math.hypot(p.getX(i),axis==='z'?p.getY(i):p.getZ(i))
  result=(min?Math.min:Math.max)(result,r)
 }
 return result
}

function trucks(k,[n,d]){
 const scene=get(k.root,'remaining').parent,rovers=find(scene,'rover-'),drop=get(scene,'remaining')
 assert.equal(rovers.length,Math.floor(n/d))
 const contacts=[]
 for(const truck of rovers){
  const tyres=get(truck,'tyres'),rims=get(truck,'wheel-rims'),shafts=get(truck,'axles')
  const seats=get(truck,'axle-saddles'),frame=local(get(truck,'chassis'))
  assert.deepEqual([tyres.count,rims.count,shafts.count,seats.count],[4,4,2,2])
  near(radius(tyres,'z',true),radius(rims,'z'))
  near(radius(rims,'z',true),radius(shafts,'z'))
  near(radius(tyres,'z'),.176)
  const gap=radius(seats,'z',true)-radius(shafts,'z')
  assert(gap>.001&&gap<.005)
  limits.boreGap=Math.min(limits.boreGap,gap)
  const body=truck.children.filter(o=>o.isMesh&&!o.isInstancedMesh).map(local)
  for(let j=0;j<2;j++){
   const axle=instance(shafts,j),mount=instance(seats,j)
   near(mount.max.y,frame.min.y)
   near(axle.getCenter(new Vector3()).x,mount.getCenter(new Vector3()).x)
   assert(frame.min.x<mount.min.x&&frame.max.x>mount.max.x)
   for(const index of [2*j,2*j+1]){
    const wheel=instance(tyres,index),rim=instance(rims,index)
    const center=wheel.getCenter(new Vector3())
    near(center.distanceTo(rim.getCenter(new Vector3())))
    near(center.x,axle.getCenter(new Vector3()).x)
    near(center.y,axle.getCenter(new Vector3()).y)
    assert(axle.min.z<rim.min.z&&axle.max.z>rim.max.z)
    for(const part of body){
     if(part.max.x<wheel.min.x||part.min.x>wheel.max.x||part.min.y>wheel.max.y)continue
     const clear=Math.max(wheel.min.z-part.max.z,part.min.z-wheel.max.z)
     assert(clear>.02)
     limits.wheelGap=Math.min(limits.wheelGap,clear)
    }
   }
  }
  assert.equal(find(truck,'cargo-').length,d)
  for(const cargo of find(truck,'cargo-'))contacts.push([cargo,local(get(truck,'load-bed')).max.y])
 }
 const loose=find(drop,'cargo-')
 assert.equal(loose.length,n%d)
 const pads=drop.children.filter(o=>o.isMesh&&o.position.y>.28)
 assert.equal(pads.length,d)
 loose.forEach((o,i)=>contacts.push([o,local(pads[i]).max.y]))
 assert.equal(contacts.length,n)
 return t=>{
  for(const [crate,top] of contacts){
   const bottom=crate.position.y+Math.min(...crate.children.map(o=>local(o).min.y))
   assert(bottom>=top-1e-6)
   if(t===1)near(bottom,top)
  }
 }
}

function cells(k,[n,r]){
 const packs=find(get(k.root,'supply'),'pack-')
 assert.equal(packs.length,r+1)
 let total=0
 for(const [j,pack] of packs.entries()){
  assert.equal(pack.userData.team,j?'乙':'甲')
  const seat=get(pack,'cell-sockets'),dash=get(pack,'negative-marks')
  const stack=['negative-ends','batteries-'+j,'cell-collars','insulating-discs','positive-ends','positive-marks'].map(id=>get(pack,id))
  const [negative,body,,,stud,plus]=stack
  total+=body.count
  for(const layer of [seat,dash,...stack])assert.equal(layer.count,n/(r+1))
  const bed=local(get(pack,'cell-bed'))
  const clearance=radius(seat,'y',true)*Math.cos(Math.PI/seat.geometry.parameters.segments)-radius(body,'y')
  assert(clearance>.001)
  limits.socketGap=Math.min(limits.socketGap,clearance)
  assert(radius(dash,'y')>radius(body,'y')&&radius(plus,'y')<radius(stud,'y'))
  assert(radius(negative,'y')>radius(stud,'y'))
  const places=[]
  for(let i=0;i<body.count;i++){
   const socket=instance(seat,i),p=socket.getCenter(new Vector3())
   near(socket.min.y,bed.max.y)
   for(const other of places)assert(other.distanceTo(p)>2*radius(seat,'y'))
   places.push(p)
   let y=bed.max.y
   for(const layer of stack){
    const item=instance(layer,i),center=item.getCenter(new Vector3())
    near(center.x,p.x);near(center.z,p.z)
    near(item.min.y,y)
    y=item.max.y
   }
   assert(instance(dash,i).min.y>socket.max.y)
   assert(instance(dash,i).max.y<instance(body,i).max.y)
  }
 }
 assert.equal(total,n)
 return ()=>{
  for(let i=1;i<packs.length;i++){
   const left=get(packs[i-1],'cell-bed'),right=get(packs[i],'cell-bed')
   assert(pos(right).x-pos(left).x>geometry(left).getSize(new Vector3()).x*left.parent.parent.scale.x)
  }
 }
}

function ends(rod){
 return [-1,1].map(s=>new Vector3(0,s*rod.geometry.parameters.height/2,0).applyQuaternion(rod.quaternion).add(rod.position))
}
function balance(k,[n,x],step){
 const beam=get(k.root,'beam'),pans=find(beam,'pan')
 const delta=step===0||step===3?2*x+3-n:0
 assert.equal(beam.userData.delta,delta)
 assert.equal(pans.length,2)
 const support=k.root.children.find(o=>o.userData.assembly?.name==='天平底座与支柱')
 const baseTop=Math.max(...support.children.filter(o=>o.geometry?.type==='BoxGeometry').map(o=>local(o).max.y))+support.position.y
 assert(Number.isFinite(baseTop))
 const checks=pans.map(pan=>{
  const floor=get(pan,'pan-frame'),liner=local(get(floor,'pan-liner')),sign=pan.userData.sign
  const rails=find(floor,'sling-upright'),arms=find(floor,'sling-shoulder')
  assert.deepEqual([rails.length,arms.length,find(pan,'pan-fork').length],[3,3,2])
  const cap=get(pan,'sling-cap'),capBox=local(cap)
  const panBottom=Math.min(...floor.children.filter(o=>o.isMesh).map(o=>local(o).min.y))
  const boxes=[],weights=[]
  floor.traverse(o=>{
   if(o.name==='box')boxes.push(o)
   if(o.name==='unit')weights.push(o)
  })
  assert.equal(boxes.length,sign<0?(step===2?1:2):0)
  assert.equal(weights.length,sign<0?(step===2?0:3):(step===2?(n-3)/2:n))
  const stacks=[...new Set(weights.map(o=>o.parent))]
  for(const stack of stacks){
   let y=0
   for(const unit of find(stack,'unit')){
    const [body,lip]=unit.children.map(local)
    near(body.max.y,lip.min.y)
    near(unit.position.y+body.min.y,y)
    y=unit.position.y+lip.max.y
   }
  }
  const hangers=rails.map((rail,i)=>{
   const [bottom,elbow]=ends(rail),[joint,head]=ends(arms[i])
   near(elbow.distanceTo(joint))
   near(Math.hypot(bottom.x,bottom.z),.888)
   assert(capBox.containsPoint(head.clone().add(floor.position)))
   return {bottom,elbow,head}
  })
  // Bounds in the pan's own (level) frame; the front weights leave it
  // during step 1. Check their swept path as well as the static loads.
  const loads=[...boxes,...stacks].map(node=>{
   const bounds=new Box3()
   for(const part of node.children){
    if(part.isMesh)bounds.union(local(part))
    else for(const o of part.children)bounds.union(local(o).translate(part.position))
   }
   return {node,bounds}
  })
  return t=>{
   const pivot=pos(pan),deck=pos(floor)
   near(pivot.distanceTo(pos(beam)),1.784)
   near(pivot.x,deck.x);near(pivot.y-deck.y,1.728)
   near(pan.rotation.z+beam.rotation.z)
   const gap=deck.y+panBottom-baseTop
   assert(gap>.02)
   limits.baseGap=Math.min(limits.baseGap,gap)
   for(const {node,bounds} of loads){
    if(t!==0&&!(step===1&&node.name==='extras'))continue
    const box=bounds.clone().translate(node.position)
    if(node.parent!==floor)box.translate(node.parent.position)
    if(!t)near(box.min.y,liner.max.y)
    for(const {bottom,elbow,head} of hangers){
     // Bound the whole vertical post by its projection. The swept wire
     // above it is sampled with a conservative half-step margin.
     const p=bottom.clone()
     p.y=box.min.y
     const upright=box.distanceToPoint(p)-.052
     assert(upright>0)
     limits.slingGap=Math.min(limits.slingGap,upright)
     for(let i=0;i<=32;i++){
      const gap=box.distanceToPoint(p.lerpVectors(elbow,head,i/32))-.032-elbow.distanceTo(head)/64
      assert(gap>0)
      limits.slingGap=Math.min(limits.slingGap,gap)
     }
    }
   }
  }
 })
 return t=>{
  checks.forEach(check=>check(t))
  near((pos(pans[0]).y+pos(pans[1]).y)/2,pos(beam).y)
  assert.equal(Math.sign(pos(pans[1]).y-pos(pans[0]).y),Math.sign(delta))
 }
}

for(const [id,build,inspect] of [['share',primaryModels.share,trucks],['ratio',primaryModels.ratio,cells],['equation',middleModels.equation,balance]]){
 const course=catalog.find(c=>c.id===id)
 const all=course.params.reduce((rows,p)=>rows.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>[...v,p.min+i*p.step])),[[]])
 let draws=0,triangles=0,frames=0
 for(const pair of all)for(let step=0;step<4;step++){
  const k=makeKit()
  try{
   build(k,pair,step)
   const check=inspect(k,pair,step)
   let calls=0,tris=0
   const tracked=[]
   k.root.traverse(o=>{
    if(o.name)tracked.push(o)
    if(!o.isMesh)return
    calls++;tris+=(o.geometry.index||o.geometry.attributes.position).count/3*(o.count||1)
   })
   draws=Math.max(draws,calls);triangles=Math.max(triangles,tris)
   const phases=id==='equation'?64:8
   const frame=t=>{
    for(const tick of k.ticks)tick(t)
    k.root.updateMatrixWorld(true)
    check(t);frames++
   }
   frame(0)
   const initial=tracked.map(o=>o.matrixWorld.clone())
   for(let i=1;i<=phases;i++)frame(i/phases)
   frame(0)
   tracked.forEach((o,i)=>assert(o.matrixWorld.equals(initial[i])))
  }finally{dispose(k.root)}
 }
 console.log(id,{scenes:all.length*4,frames,draws,triangles})
}
console.log(limits)
