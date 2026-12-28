import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,normalize} from '../src/courses.js'
import {studioMissions,favorable,timeText} from '../src/studio.js'
import {studioModels,distribution} from '../src/studio-models.js'
import {guides} from '../src/guides/studio.js'
import {makeKit,dispose} from '../src/primitives.js'
const {sin,cos,abs,PI}=Math
const near=(a,b=0,eps=1e-6)=>assert(abs(a-b)<eps,a+' ≠ '+b)
const counts={},projected={}
let parameters=0,models=0,frames=0
const v3=new T.Vector3(),matrix=new T.Matrix4()
function fit(k,id,nodes){
 const [a,b,z]=k.pose,cam=new T.PerspectiveCamera()
 cam.position.set(14.7*sin(a)*cos(b),14.7*sin(b),14.7*cos(a)*cos(b))
 cam.lookAt(0,0,0);cam.updateMatrixWorld(true)
 let high=0
 for(const o of nodes)if(o.geometry&&o.visible){
  const attr=o.geometry.attributes.position
  matrix.multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld)
  for(let i=0;i<attr.count;i++){
   v3.fromBufferAttribute(attr,i).applyMatrix4(matrix)
   high=Math.max(high,Math.max(abs(v3.x)/4.25,abs(v3.y)/2.46)*z*14.7/-v3.z)
  }
 }
 assert(high<1,id+' exceeds framing '+high)
 projected[id]=Math.max(high,projected[id]||0)
}
for(const [id,build] of Object.entries(studioModels)){
 const d=catalog.find(c=>c.id===id),m=studioMissions[id],guide=guides[id]
 const domain=d.params.reduce((all,p)=>all.flatMap(v=>Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>[...v,p.min+i*p.step])),[[]])
 const initial=d.params.map(p=>p.value)
 assert(!m.test(initial)&&domain.some(m.test))
 counts[id]=domain.length
 const [u,w]=guide.compare
 assert.deepEqual(normalize(d,u),u)
 assert.deepEqual(normalize(d,w),w)
 assert.equal(u.filter((x,i)=>x!==w[i]).length,1)
 assert(guide.why.length>=60&&guide.why.length<=140,id+' guide '+guide.why.length)
 assert(guide.terms.length>=3&&guide.terms.every(([name,desc,step])=>name&&desc&&Number.isInteger(step)&&step>=0&&step<4))
 for(const v of domain){
  parameters++
  const [a,b,c]=v
  assert.equal(d.build(v).steps.length,4)
  assert(!/(NaN|undefined|Infinity)/.test(JSON.stringify(d.build(v))))
  if(id==='mean'){
   const slices=distribution(v)
   assert.equal(slices.length,(a+b+c)*3)
   for(let i=0;i<3;i++)assert.deepEqual(slices.filter(x=>x.dest===i).map(x=>x.level).sort((x,y)=>x-y),Array.from({length:a+b+c},(_,i)=>i))
  }
  for(let step=0;step<4;step++){
   const k=makeKit(),nodes=[]
   build(k,v,step)
   models++;k.root.traverse(o=>nodes.push(o))
   const all=key=>nodes.filter(o=>o.name===key),one=key=>all(key)[0]
   assert(k.labels.length>=2&&k.labels.length<=4)
   assert(k.controls.size&&k.ticks.length,id)
   for(const [o,m] of k.controls){
    assert(o.parent)
    for(const [x,y] of [[-9,-6],[.05,.36],[0,0],[7,5]]){
     const vals=[...v]
     if(m.project)Object.assign(vals,m.project(x,y))
     else vals[m.index]=m.value
     vals.forEach((n,i)=>near(n,normalize(d,vals)[i]))
    }
   }
   if(id==='split'){
    assert.equal(all('star').length,10)
    assert.equal(all('star').filter(o=>o.userData.dir<0).length,a)
    for(const o of all('star'))assert.equal(k.controls.get(o).value,a+o.userData.dir)
   }
   if(id==='clock'){
    assert.equal(all('minute-tick').length,60)
    assert.equal(all('second-hand').length,1)
    const domes=nodes.filter(o=>o.geometry?.type==='LatheGeometry')
    assert.equal(domes.length,2)
    for(const o of domes){
     const {points}=o.geometry.parameters
     assert.ok(points[0].equals(points.at(-1)))
     const outer=points.findIndex(p=>p.x===.478)
     assert.ok(o.geometry.attributes.normal.getZ(outer)>0)
    }
    for(const [i,key] of ['hour-hand','minute-hand'].entries()){
     const hand=one(key)
     const angle=i?b*PI/30:(a%12+b/60)*PI/6
     near(hand.rotation.z,-angle)
     assert.equal(k.controls.get(hand).project(sin(angle),cos(angle))[i],v[i])
     assert.equal(k.controls.get(hand).project(0,0)[i],v[i])
    }
    assert.equal(d.build(v).steps[3].formula,timeText(a,b))
   }
   if(id==='grid'){
    const field=one('coordinate-field')
    const read=k.controls.get(field).project
    assert.equal(all('station').length,35)
    for(const cell of all('station')){
     const {i,j}=cell.userData
     assert.deepEqual(read(cell.position.x,cell.position.y),{0:i,1:j})
    }
    assert.deepEqual(read(...one('probe').position.toArray()),{0:a,1:b})
   }
   if(id==='chance'){
    assert.equal(all('outcome').length,36)
    assert.equal(all('outcome').filter(o=>o.userData.active).length,favorable(a))
    for(const o of all('outcome'))assert.equal(k.controls.get(o).value,o.userData.i+o.userData.j)
    assert.equal(all('example').length,favorable(a))
   }
   if(id==='scale'){
    const ruler=one('map-ruler').userData
    assert.equal(all('mark').length,a+1)
    const buildings=all('building')
    near(buildings[1].position.x-buildings[0].position.x,a*ruler.u)
    near(a*b/100,a*ruler.f/100)
   }
   if(id==='signed'){
    assert.equal(all('tick').length,19)
    assert.equal(all('displacement').length,b===0?0:1)
    near(one('end').position.x,(a+b)*.39)
    near(k.controls.get(one('end')).project(one('end').position.x)[1],b)
   }
   for(const t of [0,.19,.51,.822,1]){
    k.ticks.forEach(fn=>fn(t));k.root.updateMatrixWorld(true);frames++
    assert(nodes.every(o=>o.matrixWorld.elements.every(Number.isFinite)))
    if(id==='clock'){
     const [hour,minute,second]=['hour-hand','minute-hand','second-hand'].map(one)
     near(hour.rotation.z,-(a%12+b/60)*PI/6)
     near(minute.rotation.z,-b*PI/30)
     near(second.rotation.z,-2*PI*(step+t))
     const p=second.localToWorld(new T.Vector3(0,1,0))
     near(p.x,sin(2*PI*t));near(p.y,cos(2*PI*t))
     if(a===12&&b===0){
      // At twelve, both grips must remain independently draggable even
      // though the minute hand is in front of the hour hand.
      const ray=new T.Raycaster()
      ray.layers.enable(1)
      for(const [hand,length] of [[hour,.917],[minute,1.459]]){
       ray.set(new T.Vector3(0,length*.806,10),new T.Vector3(0,0,-1))
       assert.equal(ray.intersectObjects([...k.controls.keys()],true)[0].object.parent,hand)
      }
      const [marks,short,long,seconds]=[one('minute-tick').parent,hour,minute,second].map(group=>{
       const bounds=new T.Box3()
       group.traverse(o=>{if(o.geometry&&o.layers.isEnabled(0))bounds.expandByObject(o)})
       return bounds
      })
      assert(marks.max.z<short.min.z&&short.max.z<long.min.z&&long.max.z<seconds.min.z)
     }
    }
    if(id==='mirror'){
     assert.equal(all('socket').length,8)
     if(step===3&&t===1){
      const [l,r]=all('spot').map(o=>o.getWorldPosition(new T.Vector3()))
      near(l.distanceTo(r),.549*abs(a-b));near(l.z,r.z)
     }
    }
    if(id==='mean'){
     const {base,unit,sum}=one('mean').userData
     near(one('mean').position.y,base+unit*sum)
     assert.equal(all('third').length,3*sum)
     if(step===3||step===2&&t===1)for(const piece of all('third')){
      near(piece.position.x,(piece.userData.dest-1)*1.825)
      near(piece.position.y,base+(piece.userData.level+.5)*unit)
     }
    }
    if(id==='signed'&&(step===3||step===2&&t===1))near(one('cursor').position.x,(a+b)*.39)
    if(id==='chance'){
     const visible=all('example').filter(o=>o.visible)
     assert.equal(visible.length,1)
     const [x,y]=visible[0].userData.pair
     assert.equal(x+y,a)
    }
    if(id!=='mean'||v.every(x=>x===1||x===9)||t===.51)fit(k,id,nodes)
   }
   dispose(k.root)
  }
 }
}
assert.equal(Object.keys(counts).length,8)
console.log('studio passed',{counts,parameters,models,frames,projected})

