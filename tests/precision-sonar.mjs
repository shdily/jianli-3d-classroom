import assert from 'node:assert/strict'
import * as T from 'three'
import {sonar} from '../src/landscape-sonar.js'
import {makeKit,dispose} from '../src/primitives.js'

const world=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
let clearance=Infinity,vertical=Infinity,heading=0,frames=0

// Bound every fish about its own pivot using the actual body, eye and
// tapered tail vertices. Rotation and tail swing preserve this radius.
function envelope(fish){
 let radius=0,low=Infinity,high=-Infinity
 const m=new T.Matrix4(),p=new T.Vector3()
 for(const mesh of fish.children){
  const vertex=mesh.geometry.attributes.position
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m)
   for(let j=0;j<vertex.count;j++){
    p.fromBufferAttribute(vertex,j).applyMatrix4(m)
    radius=Math.max(radius,p.length())
    low=Math.min(low,p.y)
    high=Math.max(high,p.y)
   }
  }
 }
 assert(radius>.29&&low<-.08&&high>.08)
 return {radius,low,high}
}

const cases=[[60,1450,6],[210,1550,12],...sonar.presets.map(p=>p.values)]
for(const values of cases){
 const k=makeKit(),model=sonar.build(k,values),find=n=>k.root.getObjectByName(n)
 const pool=k.root.children.find(o=>o.userData.assembly?.name==='海水与海面')
 const school=pool.children.find(o=>o.children.filter(child=>child.isGroup).length===7)
 const fish=school.children,limits=fish.map(envelope)
 function sample(t,view=0){
  model.setView(view)
  model.update(t)
  k.root.updateMatrixWorld(true)
  frames++
  return fish.map(world)
 }
 try{
  sample(0)
  const water=new T.Box3().setFromObject(pool.children.find(o=>o.geometry?.type==='BoxGeometry'),true)
  const reef=new T.Box3().setFromObject(find('terrain surface'),true)
  const dt=.0001
  for(let j=0;j<=160;j++){
   const t=j*2*Math.PI/(160*.564)
   const before=sample(t-dt),after=sample(t+dt),centres=sample(t)
   for(const [i,p] of centres.entries()){
    const {radius,low,high}=limits[i]
    for(let n=0;n<i;n++){
     const gap=p.distanceTo(centres[n])-radius-limits[n].radius
     clearance=Math.min(clearance,gap)
     assert(gap>.01,'fish envelope intersection')
    }
    vertical=Math.min(vertical,p.y+low-reef.max.y)
    assert(p.y+low>reef.max.y&&p.y+high<water.max.y)
    for(const axis of ['x','z'])assert(p[axis]-radius>water.min[axis]&&p[axis]+radius<water.max[axis])
    // Independent finite difference checks each heading in world space,
    // including turns where the centre of the school changes direction.
    const velocity=after[i].sub(before[i]).divideScalar(2*dt)
    assert(velocity.length()>.1)
    const forward=new T.Vector3(1,0,0).transformDirection(fish[i].matrixWorld)
    heading=Math.max(heading,forward.angleTo(velocity))
    assert(heading<.197)
   }
  }
  const [ms,c,draft]=values
  const tx=world(find('acoustic centre')),bed=world(find('reflection point'))
  near(tx.distanceTo(bed),ms*c/2000*.0255)
  near(world(find('depth gauge')).y-tx.y,draft*.0255)
  const snapshot=()=>fish.flatMap(o=>o.matrixWorld.toArray())
  sample(2.92)
  const pose=snapshot()
  for(const f of [0,.25,.5,.75,1]){
   sample(f*ms/46,1)
   assert(!pool.visible)
   const pulse=find(f<.5?'downward pulse':'upward pulse')
   assert.equal(pulse.visible,f<1)
   if(f<1)near(world(pulse).distanceTo(bed),Math.abs(1-2*f)*tx.distanceTo(bed))
  }
  sample(.143,2)
  sample(2.92)
  assert(pool.visible)
  assert.deepEqual(snapshot(),pose)
 }finally{dispose(k.root)}
}
console.log('landscape-sonar',{scenes:cases.length,frames,clearance,vertical,maxHeadingDegrees:heading*180/Math.PI})
