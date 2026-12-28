import assert from 'node:assert/strict'
import * as T from 'three'
import {scope} from '../src/instrument-scope.js'
import {makeKit,dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const vector=(...xyz)=>new T.Vector3(...xyz)
const close=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' vs '+b)
const restore=geometryCanvas()
const bounds=o=>new T.Box3().setFromObject(o)
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>vector().fromBufferAttribute(p,i).applyMatrix4(o.matrix))
}
function limits(group){
 return group.children.filter(o=>o.isMesh).map(o=>{
  const positions=vertices(o)
  return {...new T.Box3().setFromPoints(positions),positions,o}
 })
}
const dir=vector(0,0,-1)
const front=(root,x,y)=>new T.Raycaster(vector(x,y,3),dir).intersectObject(root,true)[0].point.z

function traceFit(screen,[frequency,amplitude,time,gain]){
 const core=screen.getObjectByName('scope-curve')
 const glow=screen.children.find(o=>o.material?.opacity===.15)
 const point=vector(),ray=new T.Raycaster(point,dir)
 for(const trace of [core,glow]){
  const {index,attributes:{position}}=trace.geometry
  const a=vector(),b=vector(),c=vector()
  for(let i=0;i<index.count;i+=3){
   a.fromBufferAttribute(position,index.getX(i))
   b.fromBufferAttribute(position,index.getX(i+1))
   c.fromBufferAttribute(position,index.getX(i+2))
   assert(b.sub(a).cross(c.sub(a)).z>0,'波峰或波谷处的线带翻面')
  }
  // Sample between mesh stations, avoiding rays on shared triangle edges.
  // Each sinusoidal point must be covered exactly once by each layer.
  for(let i=0;i<500;i++){
   const u=(i+.137)/50,angle=2*Math.PI*frequency*[.2,.5,1][time]*u
   point.set(.338*(u-5),.338*amplitude*Math.sin(angle)/(1+gain),1)
   screen.localToWorld(point)
   ray.set(point,dir)
   assert.equal(ray.intersectObject(trace,false).length,1,'波形断裂或重叠，横格 '+u)
  }
 }
 // Probe the exposed translucent fringe on both sides of all 40 turns
 // at the tightest setting, clear of the opaque centre of the trace.
 if(frequency===2&&amplitude===3&&time===2&&gain===0){
  for(let i=0;i<40;i++)for(const side of [-1,1]){
   point.set(.338*((2*i+1)/8-5)+side*.0175,(i%2?-1:1)*(.338*3-.0055),1)
   ray.set(screen.localToWorld(point),dir)
   assert.equal(ray.intersectObject(core,false).length,0)
   assert.equal(ray.intersectObject(glow,false).length,1)
  }
 }
}

function controls(find,v){
 for(const x of [1.435,2.489]){
  // A ray down the axis must traverse the bore to the black seat. The
  // annular metal contact, dielectric and outer lip have distinct depths.
  const socket=find('scope-inputs')
  for(const [radius,z] of [[0,1.536],[.036,1.666],[.076,1.661],[.143,1.712]]){
   close(front(socket,x+radius,-1.218),z)
  }
  for(const side of [-1,1])close(front(socket,x+side*.182,-1.218),1.638)
 }
 const fasteners=limits(find('scope-housing')).flatMap(s=>s.positions)
 for(const s of [-1,1])for(const y of [-1.451,1.451])for(const z of [-1.733,.923]){
  const local=fasteners.filter(p=>Math.abs(p.y-y)<.08&&Math.abs(p.z-z)<.08&&s*p.x>3.147)
  close(Math.max(...local.map(p=>s*p.x)),3.1795)
 }
 for(const [index,setting] of [2*v[0]-1,2*v[1]-2,v[2],v[3]].entries()){
  const count=[4,5,3,2][index],dial=find('scope-knob-'+index)
  const pts=limits(dial).flatMap(o=>o.positions)
  const notches=pts.filter(p=>Math.abs(p.z+.017)<1e-5&&Math.hypot(p.x,p.y)>.42)
  const angle=p=>Math.atan2(p.x,p.y)
  const indices=new Set(notches.map(p=>Math.round((angle(p)+2.143)*24/4.286)))
  assert.deepEqual([...indices].sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i*24/(count-1)))
  const pointer=pts.filter(p=>p.z>.27)
  const centre=pointer.reduce((s,p)=>s.add(p),vector())
  close(angle(centre),-2.143+4.286*setting/(count-1))
 }
}

let vertical=Infinity,horizontal=Infinity,glass=Infinity,frames=0,meshes=0,triangles=0
const cases=[[.5,3,0,0],[1,2,0,0],[1.5,1.5,1,1],[2,3,2,0],[2,1,0,1],[.5,2.5,1,1]]
try{
 for(const values of cases){
  const k=makeKit(),model=scope.build(k,values),find=id=>k.root.getObjectByName(id)
  const run=t=>{model.update(t);k.root.updateMatrixWorld(true);frames++}
  model.setView(0);run(0)
  controls(find,values)
  traceFit(find('scope-screen'),values)
  assert(!find('scope-crt').visible&&find('scope-housing').visible)
  model.setView(3)
  const crt=find('scope-crt'),screen=find('scope-screen'),beam=[0,1,2].map(i=>find('beam-link-'+i))
  assert(crt.visible&&!find('scope-housing').visible)
  const gun=limits(find('scope-gun')),pair=limits(find('scope-plates'))
  const emitter=gun.find(g=>g.o.geometry.type==='CylinderGeometry')
  const aperture=gun.find(g=>Math.abs(g.max.x-.159)<1e-5)
  const rails=gun.find(g=>g.max.z> -1.41)
  const target=screen.children.find(o=>o.geometry?.type==='BoxGeometry')
  const endPlane=bounds(target).min.z
  const yPlates=pair.find(g=>Math.abs(g.max.x-.231)<1e-5)
  const xPlates=pair.find(g=>Math.abs(g.max.x-.2265)<1e-5)
  const ceramic=pair.find(g=>g.min.z< -1.4)
  close(rails.max.z,ceramic.min.z)
  close(emitter.min.z,bounds(crt.children.find(o=>o.geometry?.type==='CylinderGeometry')).max.z)
  const minAbs=(part,axis)=>Math.min(...part.positions.map(v=>Math.abs(v[axis])))
  const minAperture=Math.min(...aperture.positions.map(p=>Math.hypot(p.x,p.y)))
  assert(minAperture-beam[0].geometry.parameters.radiusTop>.038)
  close(minAbs(yPlates,'y'),.134)
  close(minAbs(xPlates,'x'),.1815)
  const screenSpot=find('scope-spot')
  const initial=beam.map(o=>o.matrix.clone())
  for(let j=0;j<=640;j++){
   const u=j/64
   run(u/2.34)
   const ends=beam.map(o=>[-.5,.5].map(y=>vector(0,y,0).applyMatrix4(o.matrix)))
   const [[start,a],[b,c],[d,e]]=ends
   close(start.z,emitter.max.z);close(a.distanceTo(b),0);close(c.distanceTo(d),0)
   close(e.z,endPlane)
   close(screenSpot.position.x,e.x);close(screenSpot.position.y,e.y)
   close(e.x,.338*((u%10)-5))
   close(e.y,.338*values[1]*Math.sin(2*Math.PI*values[0]*[.2,.5,1][values[2]]*(u%10))/(values[3]+1))
   // At the plate exit a tilted circular beam cuts an ellipse.
   const clearance=(p,q,tube,pair,axis)=>{
    const slope=(q[axis]-p[axis])/(q.z-p.z),outer=Math.abs(p[axis]+slope*(pair.max.z-p.z))
    return minAbs(pair,axis)-outer-tube.geometry.parameters.radiusTop*Math.hypot(1,slope)
   }
   vertical=Math.min(vertical,clearance(b,c,beam[1],yPlates,'y'))
   horizontal=Math.min(horizontal,clearance(d,e,beam[2],xPlates,'x'))
  }
  run(0)
  for(let i=0;i<3;i++)assert.deepEqual(beam[i].matrix.elements,initial[i].elements)
  if(!meshes){
   // A conservative corner ray combines the largest vertical deflection
   // and the last column even if the current sine never reaches both.
   const envelope=find('scope-envelope').geometry
   const facets=[]
   for(let i=0;i<envelope.index.count;i+=3){
    const vertex=j=>vector().fromBufferAttribute(envelope.attributes.position,envelope.index.getX(i+j))
    facets.push(new T.Triangle(vertex(0),vertex(1),vertex(2)))
   }
   const nearest=vector()
   for(const sign of [-1,1])for(const side of [-1,1])for(let j=0;j<=100;j++){
    const z=-.464+(endPlane+.464)*j/100
    const p=vector(1.69*sign*(z+.464)/(endPlane+.464),1.014*side*(z+1.136)/(endPlane+1.136),0)
    const ray=new T.Raycaster(vector(crt.position.x,crt.position.y,z),p.clone().normalize())
    const hit=ray.intersectObject(find('scope-envelope'))[0]
    assert(hit.distance>p.length())
    p.z=z
    for(const face of facets){
     face.closestPointToPoint(p,nearest)
     glass=Math.min(glass,p.distanceTo(nearest)-beam[2].geometry.parameters.radiusTop)
    }
   }
   k.root.traverse(o=>{
    if(!o.isMesh)return
    let owner=o
    while(owner&&!owner.userData.assembly)owner=owner.parent
    assert(owner?.userData.assembly.note)
    meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
   })
  }
  dispose(k.root)
 }
}finally{restore()}
assert(vertical>.024&&horizontal>.019&&glass>.003)
assert(triangles<37500)
console.log({frames,vertical,horizontal,glass,meshes,triangles})
