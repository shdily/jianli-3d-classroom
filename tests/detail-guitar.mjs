import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {guitar} from '../src/guitar-model.js'
import {stringTone} from '../src/music.js'

const near=(x,y,tol=5e-7)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y)
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const box=o=>new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(o.matrix)
const vertex=(o,i)=>new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrix)
const center=(o,i)=>vertex(o,8*i).lerp(vertex(o,8*i+4),.5)
const last=o=>o.geometry.attributes.position.count/8-(o.geometry.groups.length>1?2:1)
const fretX=n=>-2.43+4.56/Math.pow(2,n/12)
const yAt=(i,x)=>(2.5-i)*(.113-.029*(x+2.43)/4.56)
const instance=(o,i)=>{
 const m=new T.Matrix4()
 o.getMatrixAt(i,m)
 return new T.Vector3().setFromMatrixPosition(m)
}
const join=(a,b)=>{
 for(let i=0;i<8;i++)near(vertex(a,8*last(a)+i).distanceTo(vertex(b,i)),0)
}
let meshes=0,triangles=0,frames=0,minSide=Infinity,minCrown=Infinity
// Probe the inner faces from inside each shaft. The midpoints of the
// twelve flat bore walls set the limiting clearance for a turning post.
function tunerJoints(get){
 const head=get('琴头与弦钮'),body=get('headstock-body'),face=get('headstock-face')
 const sleeves=get('post-sleeves'),collars=get('post-collars')
 const housing=head.children.find(o=>o.isInstancedMesh&&o.geometry.parameters?.radiusTop===.103)
 const ray=new T.Raycaster(),matrix=new T.Matrix4()
 function span(o,i){
  o.getMatrixAt(i,matrix)
  return new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(matrix)
 }
 near(box(body).max.z,box(face).min.z)
 for(let i=0;i<6;i++){
  const post=get('post-'+i),r=post.geometry.parameters.radiusTop
  const {x,y}=post.position
  const seat=span(housing,i),shaft=box(post),liner=span(sleeves,i),lip=span(collars,i)
  near(shaft.min.z,seat.max.z)
  near(liner.min.z,box(body).min.z)
  near(liner.min.z,seat.max.z)
  near(liner.max.z,lip.min.z)
  near(lip.min.z,box(face).max.z)
  assert(shaft.max.z>lip.max.z)
  for(const part of [seat,liner,lip]){
   const center=part.getCenter(vec())
   near(center.x,x);near(center.y,y)
  }
  for(const part of [sleeves,collars])assert.equal(part.userData.assembly.name,post.userData.assembly.name)
  for(let j=0;j<12;j++){
   const a=(j+.5)*Math.PI/6
   const direction=vec(Math.cos(a),Math.sin(a),0).transformDirection(head.matrixWorld)
   for(const [piece,bounds,bore] of [[body,box(body),.055],[face,box(face),.055],[sleeves,liner,.045],[collars,lip,.045]]){
    const z=T.MathUtils.lerp(bounds.min.z,bounds.max.z,.41)
    ray.set(head.localToWorld(vec(x,y,z)),direction)
    const hit=ray.intersectObject(piece,false)[0]
    assert(hit&&hit.distance>r+.001,'卷弦柱与轴孔干涉')
    if(piece.isInstancedMesh)assert.equal(hit.instanceId,i)
    near(hit.distance,bore*Math.cos(Math.PI/12))
   }
  }
 }
}
function neckJoints(get){
 const neck=get('琴颈与指板'),blank=get('neck-blank'),finger=get('fingerboard')
 const stock=get('headstock-body'),veneer=get('headstock-face'),rim=get('侧板与背板'),board=get('soundboard')
 assert.equal(blank.parent,neck)
 const ray=new T.Raycaster()
 function face(part,x,y,z,dx,dz){
  ray.set(neck.localToWorld(vec(x,y,z)),vec(dx,0,dz).transformDirection(neck.matrixWorld))
  const hit=ray.intersectObject(part,true)[0]
  assert(hit,'琴颈接面缺失 '+part.name)
  return neck.worldToLocal(hit.point)
 }
 // Compare opposing surfaces rather than the bounding boxes. The neck
 // has a curved heel, a narrowing bed and a full rectangular head joint.
 for(let i=-10;i<=10;i++){
  const y=i*.023
  for(let j=0;j<=21;j++){
   const z=.082+.01*j
   near(face(blank,2.2,y,z,-1,0).x,face(j===21?veneer:stock,2,y,z,1,0).x)
  }
  for(const z of [.057,.104,.203,.279]){
   near(face(blank,-.5,i*.027,z,1,0).x,face(z>.256?board:rim,.5,i*.027,z,-1,0).x)
  }
  for(const x of [-.154,-.112,0,.21,1,1.9,2.015,2.075,2.118]){
   const lateral=x<1.91?i*.027:y
   near(face(blank,x,lateral,.38,0,-1).z,face(finger,x,lateral,0,0,1).z)
  }
 }
 // The separate UV and normal islands must form one closed solid.
 const g=blank.geometry,edges=new Map()
 const points=Array.from({length:g.attributes.position.count},(_,i)=>vertex(blank,i).toArray().join(','))
 for(let i=0;i<g.index.count;i+=3)for(let j=0;j<3;j++){
  const a=points[g.index.getX(i+j)],b=points[g.index.getX(i+(j+1)%3)]
  assert.notEqual(a,b)
  const edge=a<b?a+'|'+b:b+'|'+a
  const pair=edges.get(edge)||[0,0]
  pair[Number(a<b)]++
  edges.set(edge,pair)
 }
 for(const pair of edges.values())assert.deepEqual(pair,[1,1],'琴颈截面有开口或重叠')
}
function hardware(root,get){
 const timber=get('面板与音孔').parent
 const ray=new T.Raycaster()
 function height(node,x,y){
  ray.set(timber.localToWorld(vec(x,y,1)),vec(0,0,-1))
  return ray.intersectObject(node,false)[0]?.point.z
 }
 root.traverse(o=>{
  if(!o.isMesh||o.userData.helper)return
  assert(o.geometry.attributes.position.array.every(Number.isFinite))
  triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
  meshes++
 })
 assert(meshes<=200&&triangles<55000)
 const plate=get('bridge-plate'),bridge=get('bridge'),board=get('soundboard')
 const balls=get('string-balls'),pins=get('pin-shanks'),guides=get('nut-guides')
 const layers=[plate,board,bridge]
 assert.equal(balls.count,6)
 assert.equal(pins.count,6)
 for(const part of [plate,balls,pins])assert.equal(part.parent,get('琴桥与下弦枕'))
 assert.equal(guides.parent,get('品丝与上弦枕'))
 near(box(plate).max.z,box(board).min.z)
 near(box(board).max.z,box(bridge).min.z)
 for(let i=0;i<6;i++){
  const pin=get('pin-'+i),entry=get('anchor-'+i),tie=get('tie-'+i),lead=get('lead-'+i)
  const cord=get(i===1?'vibrating-string':'string-'+i)
  const ball=instance(balls,i),peg=instance(pins,i),r=vertex(lead,0).distanceTo(center(lead,0))
  const x=pin.position.x,y=pin.position.y
  near(peg.x,x)
  near(peg.y,y)
  near(peg.z+box(pins).max.z,box(pin).min.z)
  near(ball.z+box(balls).max.z,box(plate).min.z)
  near(ball.y,y)
  near(center(entry,0).distanceTo(ball),.019)
  near(center(entry,0).x,ball.x)
  near(center(entry,0).y,y)
  assert(ball.x-.023>x+.018)
  assert.equal(entry.parent,cord.parent)
  join(entry,tie)
  join(tie,cord)
  join(cord,lead)
  for(const layer of layers){
   for(let j=0;j<24;j++){
    const a=Math.PI*j/12
    for(const [cx,radius] of [[x,.026],[ball.x,r]]){
     assert.equal(height(layer,cx+radius*Math.cos(a),y+radius*Math.sin(a)),undefined,'孔内被木板封住')
    }
   }
   for(const side of [-1,1]){
    near(height(layer,ball.x,y+side*.0225),box(layer).max.z)
    near(height(layer,x,y+side*.0335),box(layer).max.z)
   }
  }
  const start=center(lead,0),end=center(lead,1)
  near(start.z-r,box(get('nut')).max.z)
  for(let n=1;n<=9;n++){
   const x=start.x+.0062*n,y=start.y+(end.y-start.y)*(x-start.x)/(end.x-start.x)
   for(const sign of [-1,1]){
    assert.equal(height(guides,x,y+sign*r),undefined,'引弦与上弦枕槽壁重叠')
    const top=height(guides,x,y+sign*(r+.003))
    near(top-height(get('nut'),x,y),.009)
   }
  }
 }
 const dots=get('side-dots')
 assert.equal(dots.count,9)
 for(let i=0;i<dots.count;i++)near(instance(dots,i).y+box(dots).min.y,.2965)
 const crowns=new Set()
 for(let n=1;n<=20;n++){
  const wire=get('fret-'+n),x=fretX(n)
  crowns.add(wire.geometry)
  near(wire.position.x,x)
  near(box(wire).min.z,box(get('fingerboard')).max.z)
  near(height(wire,x,0),.439)
  for(const side of [-1,1]){
   assert(height(wire,x+.006*side,0)<.439)
   near(height(get('fingerboard'),x,side*.2739),.409)
  }
  for(let i=0;i<6;i++){
   near(height(wire,x,yAt(i,x)),.439)
   const clearance=.515-.073*(x+2.43)/4.56-box(wire).max.z
   assert(clearance>0)
   minCrown=Math.min(minCrown,clearance)
  }
 }
 assert.equal(crowns.size,1)
}

for(let fret=0;fret<=12;fret++)for(const tension of [48,64,80]){
 const k=makeKit()
 guitar(k,[fret,tension],1)
 k.root.updateMatrixWorld(true)
 const get=name=>{const node=k.root.getObjectByName(name);assert(node,name);return node}
 if(!fret&&tension===64)hardware(k.root,get)
 if(fret===0||fret===6||fret===12)neckJoints(get)
 if(fret===0||fret===6||fret===12)tunerJoints(get)
 const length=.65/2**(fret/12),frequency=110*.65/length*Math.sqrt(tension/64)
 const tone=stringTone(fret,tension)
 near(tone.frequency,frequency)
 near(tone.length,length)
 assert(k.labels.some(a=>a.text==='有效弦长 '+(length*100).toFixed(1)+' cm'))
 assert(k.labels.some(a=>a.text==='第五弦 · '+frequency.toFixed(1)+' Hz'))
 const pads=[...k.controls].filter(([o])=>o.userData.helper)
 assert.equal(pads.length,13)
 for(const [pad,{index,value:n}] of pads){
  assert.equal(index,0)
  near(box(pad).min.x,fretX(n))
  near(box(pad).max.x,n?fretX(n-1):2.275)
 }
 const string=get('vibrating-string'),stop=fretX(fret)
 const start=center(string,0),end=center(string,last(string))
 near(start.x,-2.43)
 near(end.x,stop)
 near((end.x-start.x)*.65/4.56,length)
 near(end.z-.012,box(get(fret?'fret-'+fret:'nut')).max.z)
 if(fret){
  join(string,get('stopped-string'))
  join(get('stopped-string'),get('lead-1'))
 }
 const guides=get('length-guides')
 assert.equal(guides.count,18)
 for(let i=0;i<18;i++)near(instance(guides,i).x,i<9?start.x:end.x)
 let snapshot
 for(const t of [0,.021,.043,.067,.103,.221,.25,.347,.431,.5,.719,.75,.929,1,.043]){
  for(const tick of k.ticks)tick(t)
  near(center(string,0).distanceTo(start),0)
  near(center(string,last(string)).distanceTo(end),0)
  for(let i=0;i<=last(string);i++){
   const p=center(string,i)
   const gap=Math.min(yAt(0,p.x)-p.y-.0095,p.y-yAt(2,p.x)-.0079)-.012
   assert(gap>0)
   minSide=Math.min(minSide,gap)
  }
  if(t===.043){
   const points=string.geometry.attributes.position.array
   if(snapshot)assert.deepEqual(points,snapshot)
   else snapshot=points.slice()
  }
  frames++
 }
 dispose(k.root)
}
console.log('guitar',{meshes,triangles,frames,minSide,minCrown})
