// node tests/fit24-shadow.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atlasModels} from '../src/atlas-models.js'
import {studyParts} from '../src/lesson-parts.js'

const vec=(...args)=>new T.Vector3(...args),world=o=>o.getWorldPosition(vec())
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
const gaps={},counts={}
const min=(name,d)=>{gaps[name]=Math.min(gaps[name]??Infinity,d)}
let scenes=0,frames=0
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>vec().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
}
function faces(o){
 const points=vertices(o),ids=o.geometry.index.array,out=[]
 for(let i=0;i<ids.length;i+=3)out.push(new T.Triangle(points[ids[i]],points[ids[i+1]],points[ids[i+2]]))
 return out
}
function distance(mesh,p){
 const q=vec()
 let d=Infinity
 for(const f of mesh)d=Math.min(d,f.closestPointToPoint(p,q).distanceToSquared(p))
 return Math.sqrt(d)
}
function check(id,args,s,inspect){
 const k=makeKit()
 k.glow=(p,c,r,parent)=>k.group(p,parent)
 try{
  atlasModels[id](k,args,s)
  function frame(t){
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  frame(.5)
  const parts=studyParts(k,{id})
  for(const p of parts)assert(/[\u4e00-\u9fff]/.test(p.name)&&p.note?.length>9,p.name)
  counts[id]=Math.max(counts[id]??0,parts.length)
  const groups=Object.fromEntries(parts.map(p=>[p.name,p.nodes]))
  inspect(k,n=>k.root.getObjectByName(n),groups,frame,...args)
  scenes++
 }finally{dispose(k.root)}
}

function seasons(k,get,groups,frame,index){
 const pulse=get('orbit-tracer'),solar=groups['太阳光源'][0]
 assert.equal(groups['太阳表面标线'].length,3)
 for(const o of groups['太阳表面标线'])min('sunGuide',distance(faces(o),world(solar))-solar.geometry.parameters.radius)
 const rail=groups['公转轨道'].flatMap(faces)
 const nearby=[]
 for(let j=1;j<=4;j++){
  const body=get('orbit-'+j),p=world(body),spot=body.getObjectByName('subsolar')
  const axis=body.getObjectByName('north').position.clone().normalize()
  const r=groups['地球昼夜面'][j-1].geometry.parameters.radius
  near(world(spot).distanceTo(p),r)
  const spotR=Math.max(...vertices(spot).map(q=>q.distanceTo(world(spot))))
  near(spot.position.clone().normalize().dot(axis),Math.sin([0,23.5,0,-23.5][j-1]*Math.PI/180))
  min('spotSkin',distance(faces(spot),p)-r)
  min('railSkin',distance(rail,p)-r)
  const wires=[]
  for(const [tag,lat] of [['地球赤道',0],['北回归线',23.5],['南回归线',-23.5]]){
   const wire=groups[tag][j-1],mesh=faces(wire)
   const mid=world(wire).sub(p)
   near(Math.atan2(mid.dot(axis),wire.geometry.parameters.radius)*180/Math.PI,lat)
   min('wireSkin',distance(mesh,p)-r)
   min('wireSpot',distance(mesh,world(spot))-spotR)
   wires.push(...mesh)
  }
  if(j===index||j===index%4+1)nearby.push({p,wires})
 }
 for(let n=0;n<=64;n++){
  frame(n/64)
  const c=world(pulse)
  near(c.length(),2.7)
  // The centre of the moving point stays inside the orbit tube.
  assert(distance(rail,c)<.018)
  for(const {p,wires} of nearby)if(c.distanceTo(p)<.7)min('traceWire',distance(wires,c)-pulse.geometry.parameters.radius)
 }
}

function shadow(k,get,groups,frame,h,a){
 const rod=get('rod'),sun=get('sun'),end=get('tip'),trace=get('sun-tracer')
 const table=new T.Box3().setFromObject(get('shadow-table'),true).max.y
 const top=world(rod);top.y+=rod.geometry.parameters.height/2
 const r=rod.geometry.parameters.radiusTop
 const tip=world(end),start=world(sun),toward=tip.clone().sub(start).normalize()
 near(Math.atan2(-toward.y,toward.x)*180/Math.PI,a)
 near((tip.x-top.x)/(top.y-table),1/Math.tan(a*Math.PI/180))
 near(tip.y,table)
 assert.equal(groups['固定螺钉'].length,2)
 assert.equal(groups['影尖对准线'].length,2)
 for(const [name,phase] of [['整米刻度',0],['半米刻度',.5]]){
  const xs=vertices(groups[name][0]).map(p=>p.x)
  near((Math.min(...xs)+.013-top.x)*h/(top.y-table),phase)
 }
 // The concave end of the shadow must match the 33 vertices of the
 // facing half of the rod. No part of it should run through the post.
 const band=vertices(get('shadow')),foot=vertices(rod).filter(p=>Math.abs(p.y-table)<1e-6&&p.x>=top.x-1e-6)
 const edge=band.filter(p=>Math.abs(p.y-table)<1e-6&&p.x<top.x+r+.001)
 assert.equal(new Set(edge.map(p=>p.z.toFixed(6))).size,33)
 for(const q of edge)assert(foot.some(p=>p.distanceTo(q)<1e-6))
 for(const o of [groups['入射光线'][0],groups['杆顶光线'][0]]){
  const v=world(o).sub(top)
  near(v.cross(toward).length(),0)
  for(const q of vertices(o)){
   min('rayTable',q.y-table)
   if(q.y<top.y)min('rayRod',q.x-top.x-r)
  }
 }
 const arc=groups['太阳高度角'][0]
 for(const q of vertices(arc)){
  min('arcTable',q.y-table)
  min('arcRod',q.x-top.x-r)
 }
 const arcFaces=faces(arc)
 let shown=0
 for(let i=0;i<=80;i++){
  frame(i/80)
  const q=world(trace)
  near(q.distanceTo(start.clone().lerp(tip,i/80)),0)
  if(!trace.visible)continue
  shown++
  const pulse=trace.geometry.parameters.radius*trace.scale.x
  min('traceTable',q.y-table-pulse)
  if(q.y<top.y)min('traceRod',q.x-top.x-r-pulse)
  if(q.distanceTo(tip)<.6)min('traceArc',distance(arcFaces,q)-pulse)
 }
 assert(shown>30)
}
for(let s=0;s<4;s++){
 for(let i=1;i<=4;i++)check('seasons',[i],s,seasons)
 for(let h=1;h<=3;h++)for(let a=30;a<=75;a+=5)check('shadow',[h,a],s,shadow)
}
console.log({scenes,frames,counts,gaps})
near(gaps.spotSkin,0)
for(const [key,gap] of Object.entries(gaps))if(key!=='spotSkin')assert(gap>.0005,key)
