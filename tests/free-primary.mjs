import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/primary.js'
import {dispose} from '../src/primitives.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const masses=[0,100,200,300,200,500]
const mark=[-3,-2,-1,1,2,3]
assert.equal(lab.slots.length,6)
assert.ok(lab.presets.length>=3)
assert.ok(lab.presets.some(p=>p.values.every(id=>id===0)))
for(const slot of lab.slots){
 assert.equal(slot.options[0],'空')
 assert.equal(slot.options.length,masses.length)
 for(let i=1;i<masses.length;i++)assert.ok(slot.options[i].includes(masses[i]+' 克'))
}

// Compare every configuration against a direct mass × distance calculation.
const count=masses.length**mark.length
for(let n=0;n<count;n++){
 const values=mark.map((_,i)=>Math.floor(n/6**i)%6)
 const [a,b,c,d,e,f]=values.map(i=>masses[i])
 const left=(a*3+b*2+c)/100,right=(d+e*2+f*3)/100
 const {headline,readings}=lab.solve(values)
 const result=left>right?'左边下沉':left<right?'右边下沉':left?'两边平衡':'空板保持水平'
 assert.equal(headline,result)
 assert.deepEqual(readings.map(r=>r[1]),[a+b+c+' 克',d+e+f+' 克',left+' 分',right+' 分'])
}

const scenes=[...lab.presets.map(p=>p.values),
 [5,5,5,0,0,0],[0,0,0,5,5,5],[5,5,5,5,5,5],[3,3,3,3,3,3],
 [5,5,5,5,5,3],[3,5,5,5,5,5],[5,5,1,2,5,5],[5,5,2,1,5,5]]
const camera=new T.Vector3(5,4,11)
const limits=new T.Box3(new T.Vector3(-4,-2.45,-2.1),new T.Vector3(4,2.45,2.1))
for(const values of scenes){
 const {root,update}=lab.create(values)
 root.updateMatrixWorld(true)
 const beam=root.getObjectByName('seesaw')
 const stand=root.getObjectByName('stand')
 const faces=stand.children.filter(o=>o.children.some(g=>g.geometry?.type==='ExtrudeGeometry'))
 assert.equal(faces.length,2)
 for(const face of faces){
  const plate=face.children.find(g=>g.geometry?.type==='ExtrudeGeometry')
  const plinth=face.children.find(g=>g.geometry?.type==='BoxGeometry')
  close(new T.Box3().setFromObject(plate).min.y,new T.Box3().setFromObject(plinth).max.y)
 }
 const bearings=stand.children.find(o=>o.isInstancedMesh)
 assert.equal(bearings.count,4)
 const supports=[]
 for(let i=0;i<bearings.count;i++){
  const m=new T.Matrix4()
  bearings.getMatrixAt(i,m)
  m.premultiply(bearings.matrixWorld)
  const axis=new T.Vector3().setFromMatrixPosition(m)
  const wheel=root.getObjectByName('stop-'+Math.sign(axis.x))
  close(axis.x,wheel.position.x);close(axis.y,wheel.position.y)
  const housing=bearings.geometry.boundingBox.clone().applyMatrix4(m)
  assert(Math.abs(axis.z)-housing.getSize(new T.Vector3()).z/2>wheel.geometry.parameters.height/2)
  // Slice through the middle of each cheek, a little off the triangle seam.
  // The ray must meet the crown, journal, inner bore and pedestal in order.
  const probe=new T.Raycaster(axis.clone().add(new T.Vector3(.0127,.19,0)),new T.Vector3(0,-1,0),0,.425)
  const [crown,shaft,bore,foot]=probe.intersectObject(stand,true)
  assert.equal(crown.instanceId,i);assert.equal(bore.instanceId,i)
  const play=axis.y-bore.point.y-(shaft.point.y-axis.y)
  assert(play>.001&&play<.005,'挡轮轴与轴孔的间隙')
  close(foot.point.y,housing.min.y)
  assert(foot.point.y<axis.y-wheel.geometry.parameters.radiusTop-.015)
  supports.push(m)
 }
 const dir=-Math.sign(values.reduce((sum,id,i)=>sum+masses[id]*mark[i],0))
 const slots=beam.children.filter(o=>Number.isInteger(o.userData.slot))
 assert.deepEqual(slots.map(o=>o.userData.slot),[0,1,2,3,4,5])
 for(const [i,slot] of slots.entries()){
  close(slot.position.x,mark[i]*1.04)
  const loads=slot.children.filter(o=>o.name==='load')
  assert.equal(loads.length,[0,1,2,3,1,1][values[i]])
  let top=.27
  for(const load of loads){
   const bounds=new T.Box3().setFromObject(load)
   close(bounds.min.y,top)
   top=bounds.max.y
   assert.ok(bounds.min.x>slot.position.x-.445&&bounds.max.x<slot.position.x+.445)
  }
 }
 let prev=0
 for(const t of [0,.12,.25,.5,.75,1,1.5,2,3,5,60]){
  update(t)
  root.updateMatrixWorld(true)
  const a=beam.rotation.z
  if(!dir||!t)close(a,0)
  else assert.ok(a*dir>0)
  assert.ok(Math.abs(a)>=prev)
  prev=Math.abs(a)
  assert.ok(limits.containsBox(new T.Box3().setFromObject(root)))
  const vertices=bearings.geometry.attributes.position,point=new T.Vector3()
  for(const m of supports){
   const local=beam.matrixWorld.clone().invert().multiply(m)
   for(let i=0;i<vertices.count;i++){
    point.fromBufferAttribute(vertices,i).applyMatrix4(local)
    assert(point.y<-.225,'支架先于挡轮碰板')
   }
  }
  for(const s of [-1,1]){
   const roller=root.getObjectByName('stop-'+s)
   const center=beam.worldToLocal(roller.getWorldPosition(new T.Vector3()))
   const clearance=-center.y-.2-roller.geometry.parameters.radiusTop
   assert.ok(clearance>=-1e-6)
   if(t>=5&&dir===-s)close(clearance,0)
   const needle=new T.Box3().setFromObject(root.getObjectByName('needle-'+s))
   assert.ok(s>0?needle.min.z>.812:needle.max.z<-.812)
  }
 }
 close(beam.rotation.z,dir*17*Math.PI/180)
 // Verify that all six pads, including empty ones, can be picked from the initial camera.
 for(const slot of slots){
  const target=slot.localToWorld(new T.Vector3(0,0,.604))
  const ray=new T.Raycaster(camera,target.sub(camera).normalize())
  let hit=ray.intersectObject(root)[0]?.object
  while(hit&&hit.userData.slot===undefined)hit=hit.parent
  assert.equal(hit?.userData.slot,slot.userData.slot)
 }
 update(.2)
 const repeated=beam.rotation.z
 update(0)
 close(beam.rotation.z,0)
 update(.2)
 close(beam.rotation.z,repeated)
 dispose(root)
}
console.log('小学跷跷板通过 · '+count+' 种搭配，'+scenes.length+' 组姿态、挡轮接触、选取和回放')
