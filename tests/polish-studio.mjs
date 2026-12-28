import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {studioModels} from '../src/studio-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const pos=o=>o.getWorldPosition(new Vector3())
const box=o=>new Box3().setFromObject(o,true)
const totals={split:0,mirror:0,signed:0}
let frames=0
function run(id,v,step,setup){
 const k=makeKit()
 studioModels[id](k,v,step)
 const tick=t=>{
  k.ticks.forEach(fn=>fn(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 tick(0)
 const check=setup(k,key=>k.root.getObjectByName(key),key=>k.root.getObjectsByProperty('name',key))
 const state=()=>{
  const rows=[]
  k.root.traverse(o=>rows.push([o.visible,o.material?.opacity,...o.matrixWorld.elements]))
  return rows
 }
 const initial=state()
 check(0)
 for(let j=1;j<=32;j++){tick(j/32);check(j/32)}
 tick(0)
 assert.deepEqual(state(),initial)
 totals[id]++
 dispose(k.root)
}

for(let n=0;n<=10;n++)for(const step of [0,1,2,3])run('split',[n],step,(k,get,all)=>{
 const stars=all('star'),rim=get('seat-lip').geometry.parameters
 assert.equal(stars.length,10)
 assert.equal(new Set(stars.map(o=>o.children[0].geometry)).size,1)
 const shell=stars[0].children[0].geometry.attributes.position
 for(let i=0;i<shell.count;i++)assert(Math.hypot(shell.getX(i),shell.getY(i))<rim.radius-rim.tube)
 const seats=stars.map(o=>{
  const {dir,index}=o.userData,find=name=>o.parent.children.filter(c=>c.name===name)[index]
  assert.equal(k.controls.get(o).value,n+dir)
  return {o,stem:find('star-stem'),base:box(find('star-seat')).max.z,lip:box(find('seat-lip')).max.z}
 })
 return t=>{
  for(const {o,stem,base,lip} of seats){
   const p=pos(o),s=pos(stem),shaft=box(stem)
   near(p.x,s.x);near(p.y,s.y)
   near(shaft.min.z,base);near(shaft.max.z,p.z)
   assert(box(o).min.z>lip)
   const active=step===0||step===3||(step===1?o.userData.dir<0:o.userData.dir>0)
   if(!active)near(p.z,.063)
   if(t===.5&&active&&[0,3].includes(step)&&o===stars[4])assert(p.z>.2)
  }
 }
})

for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(const step of [1,3])run('mirror',[a,b],step,(k,get,all)=>{
 const [left,right]=all('wing'),[fixed,folding]=all('wing-sheet'),[l,r]=all('spot')
 assert.equal(fixed.geometry,folding.geometry)
 assert.equal(all('wing-print').length,8)
 assert(box(left).max.z<0&&box(left).max.x<1e-6)
 for(const wing of [left,right]){
  const paper=box(wing.getObjectByName('wing-sheet'))
  for(const print of wing.getObjectsByProperty('name','wing-print'))assert(box(print).max.z<paper.min.z)
 }
 if(step===1)for(const mark of [l,r]){
  const {sign,value}=mark.userData
  assert.deepEqual(k.controls.get(mark).project(pos(mark).x),{[sign<0?0:1]:value})
 }
 const vertex=new Vector3()
 return t=>{
  const p=pos(r)
  near(Math.hypot(p.x,p.z),b*.549)
  if(step===1){near(p.x,b*.549);return}
  // No point on the turning wing may enter the half of the space
  // occupied by the fixed wing, even during the edge-on transition.
  right.traverseVisible(o=>{
   if(!o.isMesh)return
   const attr=o.geometry.attributes.position
   for(let i=0;i<attr.count;i++){
    vertex.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld)
    assert(vertex.x>=-1e-6||vertex.z>=-1e-6)
   }
  })
  if(t===.5)assert(p.z>0)
  if(t===1){
   near(pos(l).distanceTo(p),Math.abs(a-b)*.549)
   near(box(fixed).min.x,box(folding).min.x)
   assert(box(right).min.z-box(left).max.z>.013)
  }
 }
})

for(let a=-4;a<=4;a++)for(let b=-5;b<=5;b++)for(const step of [2,3])run('signed',[a,b],step,(k,get,all)=>{
 const cursor=get('cursor'),sleeve=get('cursor-sleeve'),rod=get('slider-rod')
 const start=get('start'),dest=get('end'),arrow=get('displacement')
 assert(k.grounded);near(box(k.root).min.y,-1.3005)
 const bore=sleeve.geometry.parameters.points
 assert(Math.min(...bore.map(p=>p.x))>rod.geometry.parameters.radiusTop)
 const dashes=all('alignment-dash').map(box)
 assert.equal(dashes.length,b===0?5:10)
 assert.deepEqual(k.controls.get(cursor).project(dest.position.x),{1:b})
 return t=>{
  const p=pos(sleeve),travel=step===2?t*t*(3-2*t):1
  near(p.x,.39*(a+b*travel));near(p.y,pos(rod).y);near(p.z,pos(rod).z)
  const range=box(sleeve),body=box(cursor)
  assert(range.min.x> -3.6385&&range.max.x<3.6385)
  assert(body.min.y>box(start).max.y)
  for(const dash of dashes)assert(dash.max.z<body.min.z)
  if(!b){assert(!arrow);return}
  const [shaft,tip]=arrow.children
  const end=o=>o.geometry.parameters.height/2
  near(shaft.localToWorld(new Vector3(0,-end(shaft),0)).x,pos(start).x)
  const edge=tip.localToWorld(new Vector3(0,end(tip),0))
  near(edge.x,b>0?box(dest).min.x:box(dest).max.x)
  near(edge.y,pos(dest).y);near(edge.z,pos(dest).z)
 }
})
totals.mean=0
const levels=Array.from({length:9},(_,i)=>[i+1,i+1,i+1])
for(const v of [...levels,[3,7,5],[3,8,5],[1,9,1]])for(const step of [2,3])run('mean',v,step,(k,get)=>{
 const frame=get('mean'),{base,unit,sum}=frame.userData
 const group=(root,name)=>root.children.filter(o=>o.userData.assembly?.name===name)
 const uprights=group(k.root,'标尺立杆'),marks=group(k.root,'层高尺')
 const parts=group(frame,'高度框定位套')
 assert.equal(marks.length,10)
 assert.equal(parts.length,4)
 for(const [j,mark] of marks.entries()){
  near(pos(mark).y,base+3*unit*j)
  assert(box(mark).max.x<box(parts[0]).min.x)
  assert(box(mark).min.x<box(parts[1]).min.x)
 }
 for(const i of [0,1]){
  const sign=i?1:-1,post=uprights[3*i+1],link=parts[2*i],sleeve=parts[2*i+1]
  const centre=pos(sleeve),r=post.geometry.parameters.radiusTop
  near(centre.x,pos(post).x);near(centre.z,pos(post).z)
  const bore=new Raycaster(centre,new Vector3(-sign,0,0)).intersectObject(sleeve)[0]
  assert(bore&&bore.distance>r+.0039)
  const arm=box(link)
  assert(arm.distanceToPoint(centre)>bore.distance)
  assert(arm.intersectsBox(box(sleeve)))
  // Cast through the opening at the actual thickness of the graduation.
  // Both exposed cheeks must be closed, with room on each side of the pin.
  const thickness=marks[1].geometry.parameters.radiusTop
  for(const dz of [-1,1]){
   const p=centre.clone().add(new Vector3(.028*sign,.007,0))
   const face=new Raycaster(p,new Vector3(0,0,dz)).intersectObject(sleeve)[0]
   assert(face&&face.distance>thickness+.003&&face.distance<.03)
   p.set(centre.x,centre.y,centre.z+dz*thickness)
   assert.equal(new Raycaster(p,new Vector3(sign,0,0)).intersectObject(sleeve).length,0)
  }
 }
 return ()=>{
  for(const part of parts)near(pos(part).y,base+sum*unit)
  if(sum%3===0)near(pos(marks[sum/3]).y,pos(parts[1]).y)
 }
})
totals.clock=0
for(const v of [[1,0],[12,55],[12,0],[3,15]])for(const step of [0,1,2,3])run('clock',v,step,(k,get,all)=>{
 const part=name=>k.root.children.find(o=>o.userData.assembly?.name===name)
 const readout=part('数字读数'),arm=get('readout-arm'),bolt=get('readout-fastener'),spacers=all('readout-spacer')
 if(step!==3){
  assert(!readout&&!arm&&!bolt&&!spacers.length)
  return ()=>{}
 }
 assert(readout&&arm&&bolt)
 assert.equal(spacers.length,2)
 assert.equal(spacers[0].geometry,spacers[1].geometry)
 const shell=part('钟壳与支脚').children[0],cover=part('后盖与调时钮').children[0],plate=readout.children[0]
 const reach=box(arm)
 assert(Math.hypot(reach.min.x,reach.max.y)>cover.geometry.parameters.radiusTop)
 near(reach.max.z,box(shell).min.z)
 near(box(bolt).max.z,reach.min.z)
 assert(pos(spacers[0]).x<pos(plate).x&&pos(spacers[1]).x>pos(plate).x)
 // Sample each footprint on the actual flat faces, including the narrow
 // annular ledge where the bolt seats outside the removable cover.
 for(const post of [bolt,...spacers]){
  assert.equal(post.parent,readout)
  const p=pos(post),r=post.geometry.parameters.radiusTop
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,origin=new Vector3(p.x+r*Math.cos(a),p.y+r*Math.sin(a),p.z)
   const surface=(o,sign)=>new Raycaster(origin,new Vector3(0,0,sign)).intersectObject(o)[0].point.z
   if(post===bolt){
    near(surface(arm,1),box(bolt).max.z)
    near(surface(shell,1),reach.max.z)
   }else{
    near(surface(arm,-1),box(post).min.z)
    near(surface(plate,1),box(post).max.z)
   }
  }
 }
 return ()=>{
  near(box(arm).max.z,box(shell).min.z)
  for(const post of spacers){
   near(box(post).min.z,box(arm).max.z)
   near(box(post).max.z,box(plate).min.z)
  }
 }
})
console.log('studio geometry passed',{totals,frames})
