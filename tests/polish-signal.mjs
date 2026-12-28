import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {lab as rc,circuit} from '../src/free/transient.js'
import {lab as adc,sampling} from '../src/free/sampling.js'
import {lab as rlc,measure} from '../src/free/rlcbench.js'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new Box3().setFromObject(o,true)
const camera=new PerspectiveCamera(30,930/570,.04,98)
Museum.prototype.aim.call({camera,yaw:0,pitch:1.56,focus:new Vector3(),distance:16,lab:true,
 dimensions:[930,570],scale:1,config:{width:9.3,height:5.7}})
const ray=new Raycaster()
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
let frames=0,hits=0

function scene(lab,v,check){
 const {root,update,stops}=lab.create(v)
 const get=name=>root.getObjectByName(name)
 root.updateMatrixWorld(true)
 try{check(get,root,stops,t=>{update(t);root.updateMatrixWorld(true);frames++})}
 finally{dispose(root)}
}

for(let i=0;i<5;i++){
 const v=[5,2,4,1,i%4,i],q=circuit(v)
 scene(rc,v,(get,root,stops,set)=>{
  for(let j=0;j<4;j++){
   const [upper,lower,plate,legend]=get('铭牌'+j).children.map(box)
   near(upper.min.z,box(get('线路板')).max.z)
   near(lower.min.z,1.48)
   near(upper.max.z,plate.min.z);near(lower.max.z,plate.min.z)
   near(legend.min.z-plate.max.z,.001)
  }
  for(const [name,index] of [['时基旋钮',4],['游标旋钮',5]]){
   const knob=get(name),pointer=knob.children.find(o=>o.geometry.type==='BoxGeometry')
   near(pointer.rotation.z,-(v[index]/(rc.slots[index].options.length-1)-.5)*Math.PI*1.4)
   near(box(pointer).min.z,knob.position.z+.242)
  }
  for(const t of [0,.625,1.25,2.5,4.9999,5,0]){
   set(t)
   const p=t%5/5,dot=get('回放点')
   near(dot.position.x,get('扫描线').position.x)
   near(dot.position.y,2.48*(.5-(424-68*q.sample(q.span*p).v)/536))
  }
 })
}
for(let i=0;i<14;i++){
 const v=[i||1,i%6,i%8,i%5,i%6,5],q=sampling(v)
 scene(adc,v,(get,root,stops,set)=>{
  for(const [j,slot] of adc.slots.entries()){
   const knob=get(slot.name+'旋钮')
   const tick=knob.children.filter(o=>o.geometry.parameters.radiusTop===.017)[v[j]]
   const needle=knob.children.find(o=>o.geometry.type==='BoxGeometry')
   near(needle.rotation.z,-Math.atan2(tick.position.x,tick.position.y))
   const p=tick.getWorldPosition(new Vector3())
   // Fire through the plate side of the scale dot, including its upper edge.
   ray.set(new Vector3(p.x,p.y+.016,.839),new Vector3(0,0,1))
   near(ray.intersectObject(tick)[0].point.z,.84)
   ray.set(new Vector3(p.x,p.y+.016,.8405),new Vector3(0,0,-1))
   near(ray.intersectObject(root,true)[0].point.z,.84)
  }
  for(let k=0;k<=q.fs;k++){
   set(k*.4)
   const p=q.points[k%q.fs]
   near(get('输出光圈').position.x,6.86*((94+1248*p.t)/1400-.5))
   let code=0
   for(let bit=0;bit<8;bit++){
    const led=get('量化码位'+bit)
    if(!k){
     near(box(led).max.z,box(get('采样仪机身')).min.z)
     ray.set(new Vector3(.016,led.position.y,-3),new Vector3(0,0,1))
     assert.equal(ray.intersectObject(root,true)[0].object,led)
    }
    if(led.material.isMeshBasicMaterial)code+=1<<bit
   }
   near((code+.5)*q.step-1,p.out)
  }
 })
}

// Free Studio uses a projected stop as the grab point, and replaces the
// assembly at every detent. Test the first hit, even near both end blocks.
let lastX
for(const i of [0,1,2,3,4,5,6,7,8,0]){
 const v=[2,2,3,2,i]
 scene(rlc,v,(get,root,stops,set)=>{
  const knob=get('slider-rlcbench-omega'),body=get('调频握把')
  near(knob.position.distanceTo(stops[i]),0)
  near(box(knob).min.z,box(get('调频轨')).max.z)
  near(box(body).min.z,box(get('调频轨')).max.z+.036)
  if(i)near(knob.position.x-lastX,.736)
  lastX=knob.position.x
  const projected=stops.map(p=>p.clone().project(camera))
  assert.ok((projected[8].x-projected[0].x)*130>14)
  for(const dx of [-.134,0,.134]){
   const pt=stops[i].clone();pt.x+=dx
   ray.setFromCamera(pt.project(camera),camera)
   let node=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
   while(node&&!node.userData.slide)node=node.parent
   assert.equal(node,knob)
   assert.equal(node.userData.slot,4)
   hits++
  }
  for(const t of [...Array.from({length:65},(_,n)=>n/8),0]){
   set(t)
   const q=measure(v,t/8)
   for(const [name,angle] of [['电压',q.theta+q.phi],['电流',q.theta]]){
    const hand=get(name+'相量'),needle=get(name+'指针')
    near(hand.rotation.z,angle)
    near(get(name+'光点').position.y,.246*Math.cos(angle))
    // The rotating hub must surround, but never enter, the spindle.
    const origin=hand.getWorldPosition(new Vector3())
    ray.set(origin,new Vector3(1,0,0))
    const inner=ray.intersectObject(needle)[0].distance
    assert.ok(inner>.048&&inner<.04831)
   }
  }
 })
}
delete globalThis.document
console.log('transient、sampling、rlcbench 通过，'+frames+' 帧，'+hits+' 次俯视拖柄首命中')
