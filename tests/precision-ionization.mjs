import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {AssemblySheet} from '../src/bench-assembly.js'
import {ionization} from '../src/element-ionization.js'
import {firstIE} from '../src/element-data.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const ray=new Raycaster()
function extents(mesh,i){
 const matrix=new Matrix4()
 mesh.getMatrixAt(i,matrix)
 return new Box3().setFromBufferAttribute(mesh.geometry.attributes.position)
  .applyMatrix4(matrix.premultiply(mesh.matrixWorld))
}
function face(mesh,i,p,d){
 ray.set(p,d)
 const hit=ray.intersectObject(mesh).find(h=>h.instanceId===i)
 assert(hit,mesh.name+'['+i+'] 缺失接合面 '+p.toArray())
 return hit.point
}
const up=new Vector3(0,1,0),back=new Vector3(0,0,-1)
const down=up.clone().negate(),front=back.clone().negate()
let supports=0,joints=0,corners=0,frames=0,sheets=0

// In headless mode printBatch normally makes labels transparent, excluding
// them from the assembly snapshot. Exercise the canvas path used in class.
const ctx=new Proxy({},{get:()=>()=>{}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
function checkColumns(root,view){
 const sheet=new AssemblySheet(root)
 try{
  const columns=sheet.list.filter(p=>p.name==='第一电离能柱')
  assert.equal(columns.length,1)
  const {body,note}=columns[0]
  assert(body.getObjectByName('first ionization energy'))
  assert.equal(!!body.getObjectByName('column top key'),view===3)
  assert.match(note,/最低能量/)
  assert.match(note,/2s.*2p/)
  if(view===3)assert.match(note,/柱顶符号.*元素/)
  for(const part of body.children)assert.equal(part.userData.assembly.note,note)
  sheets++
 }finally{sheet.dispose()}
}

function seating(root,controls){
 const get=name=>root.getObjectByName(name)
 const housings=get('overhead displays'),screens=get('inlaid windows'),posts=get('energy rulers')
 const selectors=[...controls.keys()].filter(o=>o.name==='select channel')
 assert.equal(selectors.length,2)
 // Sample both actual surfaces. A common bounding plane is insufficient
 // where the edge of a long moulding rolls away from its support.
 function join(inner,j,outer,l){
  const b=extents(outer,l)
  for(const x of [b.min.x+.043,b.max.x-.043])for(const y of [b.min.y+.043,b.max.y-.043]){
   const rear=face(outer,l,new Vector3(x,y,-1),front)
   const land=face(inner,j,new Vector3(x,y,1),back)
   near(rear.z,land.z)
   joints++
  }
 }
 for(const [i,name] of ['channel A','channel B','cutoff readout'].entries()){
  const display=new Box3().setFromObject(get(name))
  const center=display.getCenter(new Vector3())
  for(const x of [display.min.x+.002,center.x,display.max.x-.002]){
   for(const y of [display.min.y+.002,center.y,display.max.y-.002]){
    const backing=face(screens,i,new Vector3(x,y,1),back)
    near(center.z-backing.z,.001)
    corners++
   }
  }
  join(housings,i===2?4:2*i+1,screens,i)
  if(i===2)continue
  join(housings,2*i,housings,2*i+1)
  ray.set(center.clone().setZ(1),back)
  const picked=ray.intersectObjects(selectors)[0].object
  assert.deepEqual(controls.get(picked),{index:3,value:i})
  assert(new Box3().setFromObject(picked).containsBox(display))
  for(const z of [-.225,-.076,.086])for(let j=0;j<40;j++){
   const x=(i?1:-1)*(4.58+.011*j)
   const ledge=face(housings,i*2,new Vector3(x,0,z),up)
   const post=face(posts,i*4,new Vector3(x,4,z),down)
   near(ledge.y,post.y)
   supports++
  }
 }
}

const states=[...ionization.presets.map(p=>p.values),[0,19,4,0],[1,1,25,1]]
for(const values of states){
 const k=makeKit()
 try{
  const model=ionization.build(k,values)
  const count=firstIE.filter(e=>e<=values[2]).length
  const snapshots=[]
  for(const [time,view] of [[0,0],[1.228,1],[4.76,3],[1.228,2],[0,0]]){
   model.setView(view)
   model.update(time)
   k.root.updateMatrixWorld(true)
   checkColumns(k.root,view)
   const pulses=k.root.getObjectByName('detector pulses')
   assert.equal(pulses?.count??0,count)
   snapshots.push(pulses?.instanceMatrix.array.slice())
   frames++
  }
  assert.deepEqual(snapshots[1],snapshots[3])
  assert.deepEqual(snapshots[0],snapshots[4])
  seating(k.root,k.controls)
 }finally{dispose(k.root)}
}
console.log('element-ionization',{states:states.length,frames,supports,joints,corners,sheets})
