import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {balance} from '../src/instrument-balance.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const xyz=o=>o.getWorldPosition(new Vector3())
const clearances={}
let cases=0,builds=0,frames=0
function clearance(key,d){
 assert(d>0,key+' '+d)
 clearances[key]=Math.min(clearances[key]??Infinity,d)
}

function vertices(mesh,frame,fn){
 const matrix=frame.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
 const pos=mesh.geometry.attributes.position,v=new Vector3()
 for(let i=0;i<pos.count;i++)fn(v.fromBufferAttribute(pos,i).applyMatrix4(matrix))
}

// Probe the actual pierced castings from inside their openings. Every
// brace end must sit in the wall over its whole rim, including the two
// ribs closest to the fulcrum. The ray follows the beam as it tilts.
function checkBracing(beam){
 const webs=beam.children.filter(o=>o.geometry?.parameters?.shapes?.holes?.length===1)
 assert.equal(webs.length,2)
 const ray=new Raycaster(),joints=new Map()
 for(const mesh of beam.children)if(mesh.geometry?.type==='BufferGeometry')vertices(mesh,beam,v=>{
  const x=Math.abs(v.x)
  if(x<.28||x>1.7)return
  const section=[.61,1,1.4,1.71].findIndex(end=>x<end)
  const sign=Math.sign(v.y-.017)
  const key=[Math.sign(v.x),section,sign].join()
  if(!joints.has(key))joints.set(key,new Set())
  const rim=joints.get(key),sample=v.toArray().map(n=>Math.round(n*1e6)).join()
  if(rim.has(sample))return
  rim.add(sample)
  ray.ray.origin.set(v.x,.017,v.z).applyMatrix4(beam.matrixWorld)
  ray.ray.direction.set(0,sign,0).transformDirection(beam.matrixWorld)
  const hit=ray.intersectObjects(webs,false)[0]
  assert(hit,'横梁斜撑未对准孔壁 '+key)
  const depth=Math.abs(v.y-.017)-hit.distance
  clearance('brace seat',depth)
  assert(depth<.0011,'斜撑端部过深 '+key)
 })
 assert.equal(joints.size,16)
 for(const rim of joints.values())assert(rim.size>=13)
}

// Check each mesh at its own highest plane. In particular the wide label
// is halfway down the load, not at the height of the narrow top cap.
// The wires spread radially below every such plane.
function wireCheck(pan,items){
 if(!items.length)return
 const wires=pan.children.find(o=>o.geometry?.type==='BufferGeometry'&&o.geometry.index)
 const points=[]
 vertices(wires,pan,v=>points.push(v.clone()))
 const ids=wires.geometry.index.array
 for(const root of items)root.traverse(o=>{
  if(!o.isMesh)return
  let top=-Infinity,radius=0,cuts=0
  vertices(o,pan,p=>{
   top=Math.max(top,p.y)
   radius=Math.max(radius,Math.hypot(p.x,p.z))
  })
  for(let i=0;i<ids.length;i+=3)for(let j=0;j<3;j++){
   const a=points[ids[i+j]],b=points[ids[i+(j+1)%3]]
   if(a.y<=top&&b.y>top){
    const p=a.clone().lerp(b,(top-a.y)/(b.y-a.y))
    clearance('cable',Math.hypot(p.x,p.z)-radius-.002)
    cuts++
   }
  }
  assert(cuts>=3)
 })
}

function inspect(params){
 const k=makeKit(),model=balance.build(k,params),get=name=>k.root.getObjectByName(name)
 const beam=get('balance-beam'),left=get('balance-left'),right=get('balance-right'),hub=get('beam-hub')
 const [m,n,s]=params,delta=m-10*n-5*s
 function tick(t){
  model.update(t);k.root.updateMatrixWorld(true)
  k.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
  frames++
 }
 try{
  tick(0)
  const start=new Map(),parts=new Set()
  k.root.traverse(o=>{
   start.set(o,o.matrixWorld.clone())
   if(!o.isMesh)return
   let parent=o
   while(parent&&!parent.userData.assembly)parent=parent.parent
   assert(parent?.userData.assembly.note)
   parts.add(parent.userData.assembly.name)
  })
  assert.equal(parts.size,12)
  const pivot=get('balance-pivot'),pointer=get('balance-pointer')
  near(xyz(pivot).x,xyz(beam).x);near(xyz(pivot).y,xyz(beam).y)
  const bore=hub.geometry.parameters
  clearance('pivot',bore.points[0].x*Math.cos(Math.PI/bore.segments)-pivot.geometry.parameters.radiusTop)
  let highestBolt=-Infinity,front=-Infinity
  for(const o of k.root.children)if(o.isMesh)vertices(o,k.root,p=>{
   if(Math.abs(p.x)>1.1)highestBolt=Math.max(highestBolt,p.y)
   if(Math.abs(p.x)<.57&&p.y>-.5&&p.y<.24)front=Math.max(front,p.z)
  })
  assert(Number.isFinite(highestBolt)&&Number.isFinite(front))
  clearance('scale',box(pointer).min.z-front)
  const dishes=[]
  for(const [side,pan] of [[-1,left],[1,right]]){
   const shaft=get('end-pin-'+side),dish=get('balance-dish-'+side)
   dishes.push(dish)
   near(pan.position.x,side*2.025)
   near(pan.position.distanceTo(shaft.position),0)
   const eye=pan.children.find(o=>o.isInstancedMesh)
   assert.equal(eye.count,3)
   for(let i=0;i<3;i++){
    const matrix=new Matrix4()
    eye.getMatrixAt(i,matrix)
    const p=new Vector3().setFromMatrixPosition(matrix)
    near(Math.hypot(p.x,p.z),.787)
    const bottom=p.y-eye.geometry.parameters.radius-eye.geometry.parameters.tube
    assert(bottom<.13+dish.position.y&&bottom>.107+dish.position.y)
   }
   for(const face of [-1,1]){
    const bearing=get('hanger-bearing-'+side+'-'+face),params=bearing.geometry.parameters
    const {min,max}=box(bearing)
    const inner=Math.min(Math.abs(min.z),Math.abs(max.z)),outer=Math.max(Math.abs(min.z),Math.abs(max.z))
    const profile=shaft.geometry.parameters.points
    const journal=profile.filter(p=>p.x===.065).map(p=>Math.abs(p.y))
    clearance('shoulder',inner-Math.min(...journal))
    clearance('retainer',Math.max(...journal)-outer)
    clearance('bearing',Math.min(...params.points.map(p=>p.x))*Math.cos(Math.PI/params.segments)-.065)
   }
  }
  assert.equal(dishes[0].geometry,dishes[1].geometry)
  const weights=right.children.filter(o=>o.name.startsWith('weight-')),chip=get('fine-weight'),sample=get('balance-specimen')
  assert.equal(weights.length,n);assert.equal(Boolean(chip),Boolean(s))
  assert.equal(new Set(weights.map(w=>w.children[0].geometry)).size,n?1:0)
  const seat=d=>xyz(d).y+d.geometry.parameters.points.at(-1).y
  near(box(sample).min.y,seat(dishes[0]))
  if(chip)near(box(chip).min.y,seat(dishes[1]))
  for(const [i,w] of weights.entries()){
   const solid=box(w.children[0])
   near(solid.min.y,i<5?seat(dishes[1]):box(weights[i-5].children[0]).max.y)
   near(k.controls.get(w).value,n-1)
   if(i>=5){
    near(w.position.x,weights[i-5].position.x);near(w.position.z,weights[i-5].position.z)
    clearance('stack print',solid.min.y-box(weights[i-5].children[1]).max.y)
   }
  }
  wireCheck(left,[sample]);wireCheck(right,chip?[...weights,chip]:weights)
  // The first stationary point of the damped sine gives its greatest
  // excursion. Also check the return, both guide endpoints and settling.
  const peak=Math.atan(5.3/1.085)/5.3
  for(const t of [0,.081,peak,.5,peak+Math.PI/5.3,1.04,Math.PI/1.8,2.08,3.1,6,12,.16]){
   tick(t)
   if(t===peak||t===.16)checkBracing(beam)
   assert.equal(Math.sign(beam.rotation.z),Math.sign(delta))
   if(t===12)assert(Math.abs(500*Math.tan(beam.rotation.z)-delta)<.0001)
   for(const [index,pan] of [left,right].entries()){
    const up=new Vector3(0,1,0).transformDirection(pan.matrixWorld)
    near(up.y,1);near(up.x,0)
    near(xyz(pan).distanceTo(xyz(beam)),2.025)
    clearance('base',box(dishes[index]).min.y-highestBolt)
    const side=index?1:-1
    const guide=get('arm-guide-'+side)
    near(guide.position.x,side*(.18+1.845*(1-Math.cos(t*1.8))/2))
    for(const f of [-1,1]){
     const offset=xyz(get('hanger-bearing-'+side+'-'+f)).sub(xyz(get('end-pin-'+side)))
     near(offset.x,0);near(offset.y,0);near(offset.z,f*.145)
    }
   }
  }
  tick(0)
  for(const [o,matrix] of start)matrix.elements.forEach((v,i)=>near(v,o.matrixWorld.elements[i]))
  builds++
 }finally{dispose(k.root)}
}

const restore=geometryCanvas()
try{
 for(let m=10;m<=100;m+=5)for(let n=0;n<=10;n++)for(const s of [0,1]){
  assert.deepEqual(balance.measure([m,n,s]).map(reading=>reading.value),[m-10*n-5*s,10*n+5*s,m])
  cases++
  if([10,65,100].includes(m)&&[0,1,5,6,10].includes(n))inspect([m,n,s])
 }
}finally{restore()}
console.log({cases,builds,frames,clearances})
