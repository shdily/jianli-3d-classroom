// node tests/precision-planetary.mjs
import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {planetary} from '../src/machine-planetary.js'
import {geometryCanvas} from '../scripts/parts.mjs'
import {makeKit,dispose} from '../src/primitives.js'
import {assemblies} from '../src/bench-assembly.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new Box3().setFromObject(o,true)
const gap={track:Infinity,pin:Infinity,shoulder:Infinity,shaft:Infinity}
function record(key,d,limit){
 assert(d>0&&d<limit,key+' clearance '+d)
 gap[key]=Math.min(gap[key],d)
}
// Read revolved profiles in shaft coordinates, including the innermost
// chord of each polygonal bore. The three carrier pins form one packed mesh.
function radial(o,axis,index,limit=Infinity){
 const m=axis.matrixWorld.clone().invert().multiply(o.matrixWorld)
 if(o.isInstancedMesh){
  const local=new Matrix4()
  o.getMatrixAt(index,local);m.multiply(local)
  near(Math.hypot(m.elements[12],m.elements[13]),0)
 }
 let outer=0,inner=Infinity,min=Infinity,max=-Infinity
 const p=o.geometry.attributes.position,q=new Vector3()
 for(let i=0;i<p.count;i++){
  q.fromBufferAttribute(p,i).applyMatrix4(m)
  const r=Math.hypot(q.x,q.y)
  if(r>limit)continue
  inner=Math.min(inner,r);outer=Math.max(outer,r)
  min=Math.min(min,q.z);max=Math.max(max,q.z)
 }
 if(o.geometry.type==='LatheGeometry')inner*=Math.cos(Math.PI/o.geometry.parameters.segments)
 assert(outer>0&&max>min)
 return {outer,inner,min,max}
}
const restore=geometryCanvas()
const states=[...planetary.presets.map(p=>p.values),[-120,-60],[-120,60],[120,-60],[120,60],[0,0]]
let frames=0,triangles=0,meshes=0
try{
 for(const values of states){
  const k=makeKit(),model=planetary.build(k,values),find=name=>k.root.getObjectByName(name)
  const sun=find('sun'),ring=find('annulus'),carrier=find('carrier'),front=find('front-plate')
  const wheels=[0,1,2].map(i=>find('planet-'+i))
  assert.equal(new Set(wheels.map(w=>w.children[0].geometry)).size,1)
  const shaft=sun.children.find(o=>o.geometry?.type==='CylinderGeometry')
  const pins=carrier.children.find(o=>o.geometry?.type==='BufferGeometry')
  const [s,r]=values,[c,p]=planetary.measure(values).map(v=>v.value)
  const transforms=()=>[sun,ring,carrier,...wheels].map(o=>o.matrixWorld.toArray())
  let initial
  for(const [i,t] of [0,.025,.33,1.8,4.2,7.75,14,.33,0].entries()){
   model.setView(i%4);model.update(t);k.root.updateMatrixWorld(true);frames++
   if(!initial)initial=transforms()
   else if(!t)assert.deepEqual(transforms(),initial)
   assert.equal(front.visible,i%4<2)
   const dt=t*Math.PI/120
   near(sun.rotation.z,s*dt);near(ring.rotation.z,r*dt);near(carrier.rotation.z,c*dt)
   const guide=radial(find('annulus guide'),sun),runner=radial(find('annulus runner'),sun)
   record('track',runner.inner-guide.outer,.007)
   assert(guide.max-runner.min>.04)
   near(runner.max,bounds(ring.children[0]).min.z)
   near(guide.min,Math.max(...find('back support').children.filter(o=>o.geometry?.type==='ExtrudeGeometry').map(o=>bounds(o).max.z)))
   const main=radial(shaft,sun)
   for(const name of ['fixed bearing liner','carrier liner']){
    const bore=radial(find(name),sun)
    record('shaft',bore.inner-main.outer,.004)
    assert(main.min<bore.min&&main.max>bore.max)
   }
   for(const [j,w] of wheels.entries()){
    near(w.rotation.z+carrier.rotation.z,Math.PI/18+p*dt)
    const pin=radial(pins,w,undefined,.2),bush=radial(w.getObjectByName('planet bush'),w)
    const rear=radial(find('rear pin seats'),w,j),face=radial(find('front pin seats'),w,j)
    for(const o of [bush,rear,face])record('pin',o.inner-pin.outer,.002)
    record('shoulder',bush.min-rear.max,.01)
    record('shoulder',face.min-bush.max,.01)
    near(pin.min,rear.min);near(pin.max,face.max)
    for(const [name,seat] of [['rear arms',rear],['front arms',face]]){
     const link=find(name),m=new Matrix4()
     link.getMatrixAt(j,m)
     const point=new Vector3()
     link.geometry.computeBoundingBox()
     point.set(link.geometry.boundingBox.max.x,0,0).applyMatrix4(m).applyMatrix4(link.matrixWorld)
     const q=w.worldToLocal(point),radius=Math.hypot(q.x,q.y)
     assert(q.z>seat.min&&q.z<seat.max&&radius>seat.inner&&radius<seat.outer)
    }
   }
   if(i===0||i===2){
    const groups=assemblies(k.root)
    assert.equal(groups.length,6)
    assert(groups.every(g=>g.note&&g.name!=='其余结构'))
    for(const g of groups)g.body.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
   }
  }
  const panel=find('speed console')
  const bridge=panel.children.find(o=>o.isMesh&&o.position.y===-.928)
  for(const [knob,{index}] of k.controls){
   near(bounds(knob).min.z,bounds(bridge).max.z)
   near(knob.rotation.z,Math.PI/2+values[index]/planetary.params[index].max*Math.PI*.72)
  }
  if(!meshes)k.root.traverseVisible(o=>{
   if(o.isMesh){meshes++;triangles+=(o.geometry.index||o.geometry.attributes.position).count/3*(o.isInstancedMesh?o.count:1)}
  })
  dispose(k.root)
 }
}finally{restore()}
console.log('machine-planetary',{states:states.length,frames,meshes,triangles,gap})
