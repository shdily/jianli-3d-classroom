import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {spectrumModels} from '../src/spectrum-models.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const box=o=>new Box3().setFromObject(o,true)
const range=(n,x=0,d=1)=>Array.from({length:n},(_,i)=>x+d*i)
const ease=t=>t*t*(3-2*t)
let frames=0,builds=0
const minimum={}
function gap(name,d){
 assert(d>0,name+' '+d)
 minimum[name]=Math.min(minimum[name]??Infinity,d)
}
function check(id,params,step,fn){
 const k=makeKit(),all=[]
 try{
  spectrumModels[id](k,params,step)
  k.root.traverse(o=>all.push(o))
  const nodes=name=>all.filter(n=>n.name===name)
  const part=name=>all.filter(n=>n.userData.assembly?.name===name)
  const one=name=>k.root.getObjectByName(name)
  function tick(u){
   k.ticks.forEach(f=>f(u));k.root.updateMatrixWorld(true)
   assert(all.every(o=>o.matrixWorld.elements.every(Number.isFinite)))
   frames++
  }
  tick(0)
  const start=all.map(o=>o.matrixWorld.clone())
  fn({tick,nodes,part,one,k})
  tick(0)
  all.forEach((o,i)=>o.matrixWorld.elements.forEach((v,j)=>near(v,start[i].elements[j])))
  builds++
 }finally{dispose(k.root)}
}
for(const a of range(5,2))for(const b of range(4,1))for(const step of range(4)){
 check('squarelaw',[a,b],step,({nodes,part,tick})=>{
  const tiles=nodes('tile'),[tray,face]=part('正方形拼板底座')
  near(box(tray).max.z,box(face).min.z)
  const blocks=tiles.map(o=>o.children[0])
  for(const t of [0,.18,.5,.91,1,.21]){
   tick(t)
   const bounds=blocks.map(box)
   const split=[0,ease(t),1,1-ease(t)][step]
   near(bounds[2].min.x-bounds[0].max.x,.352*split)
   near(bounds[1].min.y-bounds[0].max.y,.352*split)
   for(const [i,bound] of bounds.entries()){
    const {width,height,u}=tiles[i].userData
    near(bound.max.x-bound.min.x,width*u);near(bound.max.y-bound.min.y,height*u)
    assert(bound.min.z>=box(face).max.z-1e-6)
    if(!split&&(t===0||t===1))near(bound.min.z,box(face).max.z)
   }
  }
 })
}
for(const a of range(8,40,20))for(const q of range(9,-60,15)){
 check('inscribed',[a,q],2,({tick,part,one,k})=>{
  const [A,B,P]=['A','B','P'].map(key=>new Vector3(...one('arc').userData[key]))
  const chords=part('弦 PA、PB'),centre=box(part('圆心 O')[0])
  near(A.clone().sub(P).angleTo(B.clone().sub(P)),a*Math.PI/360)
  for(const [i,c] of chords.entries()){
   gap('chord',box(c).min.z-centre.max.z)
   const end=c.localToWorld(new Vector3(0,c.geometry.parameters.height/2,0))
   near(end.x,P.x);near(end.y,P.y)
   near(c.geometry.parameters.height,P.distanceTo(i?B:A))
  }
  const pin=part('圆周动点 P')[0],post=pin.children.at(-1)
  near(k.controls.get(pin).project(P.x,P.y)[1],q)
  for(const u of [0,.5,1,.97]){
   tick(u)
   near(box(post).min.z,-.031)
   const light=part('沿弧光点')[0].position,angle=-Math.PI/2+(ease(u)-.5)*a*Math.PI/180
   near(light.x,1.84*Math.cos(angle));near(light.y,1.84*Math.sin(angle))
  }
 })
}
for(const T of [1,2,3,4])for(const t of range(7))for(const step of range(4)){
 check('expo',[T,t],step,({tick,nodes,part,one,k})=>{
  const [base,rests]=part('小时刻度座')
  assert(k.grounded&&rests.count===7)
  near(box(rests).min.y,box(base).max.y)
  gap('reader',box(one('reading')).min.y-box(base).max.y)
  for(const [j,col] of nodes('sample').entries()){
   near(box(col).min.y,box(rests).max.y)
   near(box(col).max.y,-1.435+3.012*2**((j-6)/T))
  }
  for(const u of [0,.3,.77,1,.5]){
   tick(u)
   const hour=ease(u)*[6,T,6,t][step],p=part('增长轨迹光点')[0].position
   near(p.x,-2.948+.984*hour);near(p.y,-1.435+3.012*2**((hour-6)/T))
  }
 })
}
for(const a of [1,2,3])for(const c of [4,5,6])for(const step of range(4)){
 check('hyperbola',[a,c],step,({tick,part,one,nodes})=>{
  const point=one('point'),bars=nodes('distance'),rails=part('等起点标尺')
  gap('vertex',box(point).min.z-box(part('实轴顶点')[1]).max.z)
  for(const t of [0,.2,.5,.73,1,.11]){
   tick(t)
   near(Math.abs(bars[0].scale.y-bars[1].scale.y),2*a*.429)
   for(const [i,bar] of bars.entries()){
    const F=part('焦点 F₁、F₂')[i]
    near(bar.scale.y,F.position.distanceTo(point.position))
    near(box(bar).max.x,part('末端对齐线')[i].position.x)
    gap('scale',box(bar).min.z-box(rails[1+2*i]).max.z)
    gap('guide',box(part('末端对齐线')[i]).min.z-box(bar).max.z)
   }
  }
 })
}
// Read the end fittings in wheel coordinates, including the mirrored
// instances. Matching faces must stay seated throughout the roll.
for(const [R,v] of [[.3,1],[.8,4]])for(const step of range(4)){
 check('rolling',[R,v],step,({tick,part,one})=>{
  const wheel=one('wheel'),axle=part('轮毂与轴心')[0]
  const [hub,bearing,washer,nut,shaft]=axle.children
  const web=part('轮辋与轮盘')[0].children.find(o=>o.material.transparent)
  const spoke=part('径向轮辐')[0].children[0]
  function vertices(mesh,i=0){
   const m=wheel.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
   if(mesh.isInstancedMesh){
    const instance=m.clone()
    mesh.getMatrixAt(i,instance);m.multiply(instance)
   }
   const p=mesh.geometry.attributes.position
   return range(p.count).map(j=>new Vector3().fromBufferAttribute(p,j).applyMatrix4(m))
  }
  const radius=p=>Math.hypot(p.x,p.y),span=points=>new Box3().setFromPoints(points)
  const spokeBox=span(vertices(spoke)),shell=vertices(hub)
  near(Math.min(...shell.map(radius)),spokeBox.min.x)
  const shoulder=shell.filter(p=>Math.abs(radius(p)-.238)<1e-6)
  near(Math.min(...shoulder.map(p=>Math.abs(p.z))),spokeBox.max.z)
  assert.equal(web.count,8)
  for(const p of vertices(web)){
   assert(radius(p)>.18)
   assert(p.y>=spokeBox.max.y-1e-6&&(p.x-p.y)*Math.SQRT1_2>=spokeBox.max.y-1e-6)
  }
  // All exposed edges of the three profiles must pair on both faces,
  // including the seam inside the through bore.
  const edges=new Map()
  for(const mesh of [hub,bearing,washer])for(let i=0;i<(mesh.count??1);i++){
   const keys=vertices(mesh,i).map(p=>p.toArray().map(x=>Math.round(x*1e6)).join(','))
   const indices=mesh.geometry.index.array
   for(let j=0;j<indices.length;j+=3)for(let h=0;h<3;h++){
    const a=keys[indices[j+h]],b=keys[indices[j+(h+1)%3]],key=a<b?a+'|'+b:b+'|'+a
    edges.set(key,(edges.get(key)??0)+1)
   }
  }
  assert(edges.size>0&&[...edges.values()].every(n=>n===2))
  for(const t of [0,.25,.5,.895,1,0]){
   tick(t)
   const spindle=vertices(shaft),r=Math.max(...spindle.map(radius))
   near(span(spindle).getCenter(new Vector3()).length(),0)
   for(let i=0;i<2;i++){
    const side=i?1:-1
    const depths=item=>vertices(item,i).map(p=>side*p.z)
    near(Math.min(...depths(bearing)),Math.max(...vertices(hub).map(p=>side*p.z)))
    near(Math.min(...depths(nut)),Math.max(...depths(washer)))
    near(Math.min(...vertices(nut,i).map(radius)),r)
    near(Math.max(...depths(nut))-Math.max(...spindle.map(p=>side*p.z)),.006)
    const bore=Math.min(...vertices(washer,i).map(radius))
    gap('axle',bore*Math.cos(Math.PI/washer.geometry.parameters.segments)-r)
   }
  }
 })
}
function localPoints(o,frame,i=0){
 const matrix=frame.matrixWorld.clone().invert().multiply(o.matrixWorld)
 if(o.isInstancedMesh){
  const instance=matrix.clone()
  o.getMatrixAt(i,instance)
  matrix.multiply(instance)
 }
 const p=o.geometry.attributes.position
 return range(p.count).map(j=>new Vector3().fromBufferAttribute(p,j).applyMatrix4(matrix))
}
const minOf=(points,fn)=>Math.min(...points.map(fn))
const maxOf=(points,fn)=>Math.max(...points.map(fn))
const radial=p=>Math.hypot(p.x,p.z)
for(const rf of [.4,1])for(const w of [1,4])for(const step of range(4)){
 check('spinmoment',[rf,w],step,({tick,part,one})=>{
  const rotor=one('rotor'),[bar,struts,pointer]=part('转角指示条')[0].children
  const rings=rotor.children.filter(o=>o.geometry?.type==='TorusGeometry')
  const deck=rotor.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&!o.userData.assembly)
  const plate=Math.max(...deck.map(m=>box(m).max.y))
  const outer=Math.max(...deck.map(m=>maxOf(localPoints(m,rotor),radial)))
  const innerEdges=rings.map(m=>localPoints(m,rotor))
  gap('raised strip',box(bar).min.y-Math.max(...rings.map(r=>box(r).max.y)))
  for(let i=0;i<struts.count;i++){
   const support=localPoints(struts,rotor,i)
   near(maxOf(support,p=>p.y),box(bar).min.y)
   if(i<3){
    near(minOf(support,p=>p.y),plate)
    for(const ring of innerEdges)assert(maxOf(support,radial)<minOf(ring,radial)||minOf(support,radial)>maxOf(ring,radial))
   }else{
    near(minOf(support,p=>p.y),box(pointer).max.y)
    gap('elbow',minOf(support,radial)-outer)
   }
  }
  const ticks=part('固定角度刻度')
  const points=localPoints(pointer,rotor)
  gap('pointer rim',minOf(points,radial)-outer)
  const tip=points.reduce((p,q)=>p.z>q.z?p:q)
  near(tip.x,0)
  for(const batch of ticks){
   const mark=localPoints(batch,batch.parent)
   assert(minOf(mark,radial)<tip.z&&tip.z<maxOf(mark,radial))
  }
  for(const t of [0,.17,.5,.87,1,.23]){
   tick(t)
   const end=pointer.localToWorld(new Vector3().fromBufferAttribute(pointer.geometry.attributes.position,points.indexOf(tip)))
   near(end.x,tip.z*Math.sin(rotor.rotation.y))
   near(end.z,tip.z*Math.cos(rotor.rotation.y))
   for(const batch of ticks)near(box(pointer).min.y-box(batch).max.y,.012)
  }
 })
}
function checkPhasors(part,hands){
 const [plate,rim,unitRing]=part('相量盘'),clock=plate.parent,z=box(plate).max.z
 for(const [i,ring] of [rim,unitRing].entries()){
  // The bezel can wrap around the outside but must not enter the dial.
  const profile=localPoints(ring,clock)
  for(const p of profile)if(p.z<z-1e-6)assert(Math.hypot(p.x,p.y)>plate.geometry.parameters.radiusTop)
  const p=clock.localToWorld(new Vector3(i?1.045:1.32,0,-.1))
  near(new Raycaster(p,new Vector3(0,0,1)).intersectObject(ring)[0].point.z,z)
 }
 const [shaft,sleeves]=part('相量共用轴心')
 for(const [i,hand] of hands.entries()){
  const barrel=hand.children[0],stem=hand.children[1]
  const spacer=localPoints(sleeves,clock,i)
  near(minOf(spacer,p=>p.z),i?box(hands[0].children[0]).max.z+.003:z)
  near(box(barrel).min.z-maxOf(spacer,p=>p.z),.003)
  gap('hand bore',minOf(localPoints(barrel,hand),p=>Math.hypot(p.x,p.y))*Math.cos(Math.PI/32)-shaft.geometry.parameters.radiusTop)
  // Cast back toward the collar from every vertex of the shaft's end cap.
  const axis=new Vector3(1,0,0).transformDirection(hand.matrixWorld)
  const shaftPoints=localPoints(stem.children[0],hand),rootX=minOf(shaftPoints,p=>p.x)
  for(const point of shaftPoints.filter(p=>p.x<rootX+1e-6)){
   const face=hand.localToWorld(point)
   const rear=new Raycaster(face.clone().addScaledVector(axis,.1),axis.clone().negate()).intersectObject(barrel)[0].point
   near(face.distanceTo(rear),0)
  }
 }
}
for(const f of range(4,220))for(const g of range(5,224)){
 check('beats',[f,g],3,({tick,part,one,nodes,k})=>{
  const [a,b]=nodes('phasor'),dot=one('envelope'),peaks=part('拍峰与时刻标记')
  assert(k.grounded)
  const dial=box(part('相量盘')[0])
  near(dial.max.z,box(part('相量共用轴心')[0]).min.z)
  for(const j of range((g-f)*4+1)){
   const t=j/(4*(g-f))
   tick(t)
   if(j===0||j===(g-f)*2||j===(g-f)*4)checkPhasors(part,[a,b])
   gap('hands',box(b).min.z-box(a).max.z)
   gap('dial',box(a).min.z-dial.max.z)
   near(a.rotation.z,-Math.PI*(g-f)*t);near(b.rotation.z,-a.rotation.z)
   near(dot.position.y,-.736+1.592*Math.abs(Math.cos(b.rotation.z)))
   if(j%4===0){
    const peak=peaks[j/2+1]
    near(peak.position.x,dot.position.x);near(peak.position.y,dot.position.y)
    gap('peak',box(dot).min.z-box(peak).max.z)
   }
  }
 })
}
console.log({builds,frames,minimum})
