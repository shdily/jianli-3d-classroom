// node tests/precision-resonance.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {resonance} from '../src/apparatus-resonance.js'

const V=T.Vector3,box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)
const gap={wires:Infinity,flex:Infinity,source:Infinity,slabs:Infinity}
let cases=0,scenes=0,frames=0,peak=0

// Opposite vertices of each swept wire recover the rendered centreline.
// Bound the distance between sample points by half the sampling interval.
function cable(o){
 const {tubularSegments:n,radialSegments:r}=o.geometry.parameters
 const point=i=>new V().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
 const path=Array.from({length:n+1},(_,j)=>{
  const i=j*(r+1)
  return point(i).lerp(point(i+r/2),.5)
 })
 return path.slice(1).map((end,i)=>new T.Line3(path[i],end))
}
function checkHardware(get){
 const [a,b]=get('wires').children.filter(o=>o.geometry?.type==='TubeGeometry').map(cable)
 for(const s of a)for(let j=0;j<=24;j++){
  const p=s.at(j/24,new V())
  for(const t of b)gap.wires=Math.min(gap.wires,t.closestPointToPoint(p,true,new V()).distanceTo(p)-.042-s.distance()/48)
 }
 for(const [s,wire] of [[-1,a],[1,b]]){
  near(wire[0].start.x,get('source').position.x+.072*s)
  near(wire.at(-1).end.x,.642+s*.174)
  near(wire.at(-1).end.z,-.36)
 }
 near(box(get('pump')).min.y,-2.106)
 const feet=get('control').children.filter(o=>o.isMesh&&box(o).min.y<-2)
 assert.equal(feet.length,2)
 for(const foot of feet)near(box(foot).min.y,-2.106)
 const plate=get('ruler')
 const back=plate.children.filter(o=>o.isMesh&&box(o).min.z<-.15)
 assert.equal(back.length,1)
 const {position}=back[0].geometry.attributes
 for(const h of [-1.547,1.251]){
  const centre=new V(plate.position.x,h,-.128-.139*(plate.position.x+1.847)/.922)
  let contact=false
  for(let i=0;i<position.count;i++){
   const p=new V().fromBufferAttribute(position,i).applyMatrix4(back[0].matrixWorld)
   if(p.distanceTo(centre)<.048)contact=true
  }
  assert.ok(contact)
 }
 // Opposite rays from inside the backing and the mounted part must
 // meet on the same plane, including the rounded end of the ruler.
 const ray=new T.Raycaster()
 function surface(parent,x,y,z,sign){
  ray.set(parent.localToWorld(new V(x,y,z)),new V(0,0,sign))
  const hit=ray.intersectObject(parent,true).find(h=>h.object.isMesh)
  assert.ok(hit)
  return hit.point.z-parent.position.z
 }
 for(let i=0;i<=100;i++){
  const y=-i*.0314
  near(surface(plate,.178,y,.1,1),.107)
  near(surface(plate,.178,y,.11,-1),.107)
 }
 const panel=get('control')
 for(const sx of [-1,1])for(const sy of [-1,1])for(let j=0;j<20;j++){
  const x=sx*.839+.041*Math.sin(j*Math.PI/10),y=sy*1.536+.041*Math.cos(j*Math.PI/10)
  near(surface(panel,x,y,.232,1),.249)
  near(surface(panel,x,y,.255,-1),.249)
 }
}
function checkSlider(get){
 const ruler=get('ruler'),index=get('index'),ray=new T.Raycaster()
 const tip=ruler.children.find(o=>o!==index&&o.material===index.material)
 const slide=ruler.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
 near(box(index).min.z,box(slide).max.z)
 near(box(index).max.z,box(tip).min.z)
 // Probe the packed rail and moving jaws from both sides. The stem
 // passes through the slot in the jaws, while the head stays captured.
 for(const dy of [-.041,.041]){
  function hits(x,z,dx,dz){
   ray.set(ruler.localToWorld(new V(x,index.position.y+dy,z)),new V(dx,0,dz))
   return ray.intersectObject(ruler,true).map(h=>h.point)
  }
  for(const x of [.218,.208]){
   const front=hits(x,.2,0,-1),rear=hits(x,0,0,1)
   assert.equal(front.length,3)
   assert.equal(rear.length,3)
   near(rear[2].z-front[1].z,.002)
   near(rear[1].z-front[2].z,.002)
  }
  for(const z of [.047,.075]){
   const left=hits(.210,z,1,0),right=hits(.239,z,-1,0)
   near(left[0].x-right[1].x,.002)
   near(left[1].x-right[0].x,.002)
  }
 }
}
function inspect(input,length){
 const [f,index]=input,k=makeKit(),lab=resonance.build(k,input)
 const get=name=>k.root.getObjectByName('resonance-'+name)
 const membrane=get('membrane'),surround=get('surround'),air=get('air'),plot=get('plot')
 const list=[],nodes=[]
 let triangles=0
 k.root.traverse(o=>{
  list.push(o)
  if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  if(o.userData.assembly){assert.ok(o.userData.assembly.note);nodes.push(o.userData.assembly.name)}
 })
 peak=Math.max(peak,triangles)
 assert.equal(new Set(nodes).size,12)
 const tick=t=>{lab.update(t);k.root.updateMatrixWorld(true);frames++}
 const snapshot=()=>list.flatMap(o=>[o.visible,...o.matrixWorld.elements])
 lab.setView(0);tick(0)
 const start=snapshot()
 if(!scenes)checkHardware(get)
 checkSlider(get)
 const Y=get('level').getWorldPosition(new V()).y
 near(Y,air.position.y)
 near(get('index').getWorldPosition(new V()).y,Y)
 const water=get('tube').children.find(o=>o.material?.opacity===.77)
 near(box(water).max.y,Y)
 const wall=get('tube').children.find(o=>o.geometry?.parameters?.openEnded)
 near((box(wall).max.y-Y)/.0314,length)
 const factor=2*index+1,n=12*factor
 const slabs=Array.from({length:n+1},(_,i)=>get('slab-'+i))
 assert.equal(new Set(slabs.map(o=>o.geometry)).size,1)
 assert.equal(slabs[0].visible,false)
 for(let j=0;j<=index;j++){
  near(get('node-'+j).position.y,length*.0314*2*j/factor)
  near(get('node-line-'+j).position.y,get('dot-30').position.y*2*j/factor)
 }
 for(let view=0;view<4;view++){
  lab.setView(view)
  assert.equal(get('ruler').visible,view!==2)
  for(let i=0;i<=16;i++){
   tick(i/16*1250/f)
   const phase=Math.cos(Math.PI*i/8),moving=box(membrane),rim=box(surround)
   near(moving.max.y,rim.min.y)
   near(rim.max.y,get('source').position.y-.086)
   gap.flex=Math.min(gap.flex,rim.max.y-rim.min.y)
   gap.source=Math.min(gap.source,moving.min.y-box(slabs.at(-1)).max.y)
   for(let j=1;j<=n;j++){
    const y=slabs[j].position.y
    near(y,length*.0314/n*(j+.57*Math.sin(j*Math.PI/24)*phase))
    gap.slabs=Math.min(gap.slabs,y-slabs[j-1].position.y-slabs[j].geometry.parameters.height)
   }
   near(get('trace').scale.x,phase)
   for(let j=0;j<=30;j++){
    const dot=get('dot-'+j)
    near(dot.position.x,.492*Math.sin(j*factor*Math.PI/60)*phase)
    assert.ok(dot.position.z-dot.geometry.parameters.radius>get('trace').position.z)
   }
   assert.ok(plot.children.filter(o=>o.isLine&&o!==get('trace')).every(o=>o.position.z<get('trace').position.z))
  }
 }
 lab.setView(0);tick(0);assert.deepEqual(snapshot(),start)
 dispose(k.root);scenes++
}
for(let f=450;f<=850;f+=25)for(let c=320;c<=360;c+=5)for(let j=0;j<3;j++){
 const input=[f,j,c],results=resonance.measure(input).map(r=>r.value)
 const wavelength=100*c/f,length=(.25+j*.5)*wavelength
 ;[length,wavelength,wavelength/2,j+1].forEach((v,i)=>near(v,results[i]))
 if([450,500,850].includes(f)&&[320,335,340,360].includes(c))inspect(input,length)
 cases++
}
assert.ok(gap.wires>.065&&gap.flex>.0029&&gap.source>.09&&gap.slabs>.016)
assert.ok(peak<55000)
console.log({cases,scenes,frames,peak,gap})
