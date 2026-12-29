import assert from 'node:assert/strict'
import * as T from 'three'
import {primaryModels} from '../src/foundations-primary.js'
import {makeKit,dispose} from '../src/primitives.js'
import {supportHeight} from '../src/studio-light.js'

const vec=(...p)=>new T.Vector3(...p)
const get=(o,name)=>o.getObjectByName(name)
const parts=(o,name)=>o.children.filter(c=>c.userData.assembly?.name===name)
const range=n=>Array.from({length:n},(_,i)=>i)
const errors={},eps=1e-6
let scenes=0,frames=0,markerGap=Infinity,roll=0
function contact(key,gap){
 errors[key]=Math.max(errors[key]??0,Math.abs(gap))
 assert(Math.abs(gap)<eps,key+' '+gap)
}
function vertices(o,i=0){
 const m=new T.Matrix4(),p=o.geometry.attributes.position
 if(o.isInstancedMesh)o.getMatrixAt(i,m)
 m.premultiply(o.matrixWorld)
 return range(p.count).map(j=>vec().fromBufferAttribute(p,j).applyMatrix4(m))
}
const bounds=(o,i)=>new T.Box3().setFromPoints(vertices(o,i))
function probe(key,point,normal,surface){
 const origin=point.clone().addScaledVector(normal,.15)
 const [hit]=new T.Raycaster(origin,normal.clone().negate()).intersectObject(surface,false)
 assert(hit,key+' 缺少支承')
 contact(key,hit.distance-.15)
}
function fence(root,[a,b],step){
 const n=2*(a+b),walker=get(root,'walker'),[ring,core,badge]=walker.children
 const xy=p=>p.clone().sub(walker.getWorldPosition(vec())).setZ(0)
 const edge=vertices(core).map(xy).filter(p=>p.length()>eps)
 const hole=vertices(ring).map(xy)
 // Identical radial vertices prevent a solid hub or a mismatched chord.
 for(const p of edge)contact('ring',Math.min(...hole.map(q=>p.distanceTo(q))))
 contact('bore',Math.min(...hole.map(p=>p.length()))-edge[0].length())
 contact('badge',bounds(badge).min.z-bounds(core).max.z)
 for(const cell of get(root,'garden').children.filter(o=>o.name.startsWith('lawn-'))){
  for(const mesh of cell.children)for(const i of range(mesh.count??1)){
   const points=vertices(mesh,i),base=Math.min(...points.map(p=>p.y))
   for(const p of points.filter(p=>p.y-base<eps))probe('flower',p,vec(0,1,0),cell)
  }
 }
 const posts=range(n).map(i=>get(root,'post-'+i).children)
 const shoeTop=bounds(posts[0][0]).max.y,capHeight=bounds(posts[0][2]).getSize(vec()).y
 const lower=bounds(get(root,'rail-0').children[0]).min.y
 return ()=>{
  if(step===1){
   const bottom=bounds(ring).min.y
   for(const [foot,body,cap] of posts){
    const post=bounds(body),head=bounds(cap)
    contact('foot',bounds(foot).max.y-shoeTop)
    contact('shaft',post.min.y-shoeTop)
    contact('cap',head.min.y-post.max.y)
    contact('capHeight',head.max.y-head.min.y-capHeight)
    assert(post.min.y<lower)
    markerGap=Math.min(markerGap,bottom-head.max.y)
   }
  }
  if(step>=2)for(let j=0;j<b;j++)assert(bounds(get(root,'lawn-'+j*a)).max.y<lower)
 }
}
function share(root,[n,d],step,floor){
 const drop=get(root,'remaining'),rovers=range(Math.floor(n/d)).map(i=>get(root,'rover-'+i))
 const [feet,tray,liner]=drop.children
 for(let i=0;i<feet.count;i++){
  contact('stand',bounds(feet,i).min.y-floor)
  contact('support',bounds(feet,i).max.y-bounds(tray).min.y)
 }
 contact('liner',bounds(tray).max.y-bounds(liner).min.y)
 for(const truck of rovers){
  const [cab,glass,back,left,right,roof,lamp]=parts(truck,'驾驶室').map(o=>bounds(o))
  contact('glass',glass.min.z-cab.max.z)
  contact('back',cab.min.z-back.max.z)
  for(const eye of [left,right])contact('eye',eye.min.z-glass.max.z)
  contact('roof',roof.min.y-cab.max.y)
  contact('lamp',lamp.min.y-roof.max.y)
 }
 for(const i of range(n)){
  const [side,belt,strip,tag]=get(root,'cargo-'+i).children
  contact('leftHalf',bounds(side,0).max.x-bounds(belt).min.x)
  contact('rightHalf',bounds(side,1).min.x-bounds(belt).max.x)
  contact('band',bounds(strip).min.z-bounds(belt).max.z)
  contact('tag',bounds(tag).min.z-bounds(strip).max.z)
 }
 const start=rovers[0].position.x
 let previous
 return ()=>{
  for(const truck of rovers){
   const tyres=get(truck,'tyres')
   for(let i=0;i<tyres.count;i++){
    const points=vertices(tyres,i)
    const low=points.reduce((p,q)=>p.y<q.y?p:q)
    contact('ground',low.y-floor)
    if(i||truck!==rovers[0])continue
    // During the first part of a roll, the same vertex stays planted.
    const index=points.indexOf(low)
    if(previous&&index===previous.index)contact('slip',low.x-previous.x)
    previous={index,x:low.x}
   }
  }
  if(step===3)roll=Math.max(roll,Math.abs(rovers[0].position.x-start))
 }
}
function ratio(root,[,r],step,floor){
 const packs=range(r+1).map(i=>get(root,'pack-'+i))
 for(const [i,g] of packs.entries()){
  const [base,liner,bed]=g.children
  contact('tray',bounds(base).max.y-bounds(liner).min.y)
  contact('bed',bounds(liner).max.y-bounds(bed).min.y)
  const [plate,tally]=parts(g,'每份节数')
  const normal=vec(0,0,1).transformDirection(tally.matrixWorld)
  for(const point of vertices(tally.children[0]))probe('digits',point,normal,plate)
  const back=bounds(plate).min.z
  for(const p of vertices(plate))if(p.z-back<eps)probe('plate',p,vec(0,0,1),base)
  const cell=get(g,'batteries-'+i),dash=get(g,'negative-marks')
  // Probe the inside of the embossed minus midway along each wall facet.
  const center=bounds(cell).getCenter(vec()),points=vertices(dash)
  const radius=p=>Math.hypot(p.x-center.x,p.z-center.z)
  const inner=Math.min(...points.map(radius))
  const line=[...new Map(points.filter(p=>radius(p)-inner<eps).map(p=>[p.x,p])).values()].sort((a,b)=>a.x-b.x)
  assert(line.length>=3)
  for(let j=1;j<line.length;j++){
   const point=line[j-1].clone().lerp(line[j],.5)
   probe('minus',point,point.clone().sub(center).setY(0).normalize(),cell)
  }
 }
 return ()=>{
  let end=-Infinity
  for(const pack of packs){
   const tray=bounds(pack.children[0])
   contact('trayGround',tray.min.y-floor)
   assert(tray.min.x>end)
   end=tray.max.x
  }
 }
}
for(const [id,inspect,cases] of [
 ['fence',fence,[[2,2],[6,4],[8,6]]],
 ['share',share,[[8,5],[17,4],[22,5],[24,2]]],
 ['ratio',ratio,[[24,2],[24,3],[36,2],[60,2],[60,3]]]
])for(const values of cases)for(const step of range(4)){
 const k=makeKit()
 try{
  primaryModels[id](k,values,step)
  k.root.updateMatrixWorld(true)
  const check=inspect(k.root,values,step,supportHeight(k)+.012)
  const count=id==='fence'?4*(values[0]+values[1]):24
  for(const t of [...range(count+1).map(j=>j/count),.39,0,1]){
   k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)
   check();frames++
  }
  scenes++
 }finally{dispose(k.root)}
}
assert(roll>.05&&markerGap>0&&markerGap<Infinity)
console.log({scenes,frames,roll,markerGap,errors})
