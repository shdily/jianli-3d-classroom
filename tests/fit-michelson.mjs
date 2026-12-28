import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {Museum} from '../src/museum.js'
import {lab,trace} from '../src/free/michelson.js'
import {dispose} from '../src/primitives.js'

const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const tau=2*Math.PI,restore=geometryCanvas()
document.createElement('canvas').getContext('2d').clearRect=()=>{}
const box=o=>new Box3().setFromObject(o,true)
const point=o=>o.getWorldPosition(new Vector3())
const vertices=o=>o.geometry.attributes.position
let frames=0,clearance=Infinity

function inspect(values){
 const {root,duration,update}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 try{
  root.updateMatrixWorld(true)
  const guide=get('动镜导轨'),seat=get('动镜滑座'),nut=get('动镜传动螺母')
  const shaft=get('动镜微调丝杠'),scale=get('动镜行程尺'),pointer=get('动镜位移指针')
  for(const g of [nut,shaft,scale,pointer,get('观察仪背盖')])assert(g.userData.assembly.note)
  near(box(get('观察仪背盖')).max.z,box(get('底座')).min.z)
  const bearings=guide.children.filter(o=>o.geometry?.type==='ExtrudeGeometry').map(box)
  assert.equal(bearings.length,2)
  const guides=vertices(guide.children.find(o=>o.geometry?.type==='BufferGeometry'))
  const gap=Math.min(...Array.from({length:guides.count},(_,i)=>Math.abs(guides.getY(i))))-box(seat).max.y
  near(gap,.0135)
  const axis=point(shaft),origin=point(nut)
  // Recover the lead and the crest phase from the two actual thread meshes.
  const thread=g=>vertices(g.children.find(o=>o.geometry?.type==='BufferGeometry'&&!o.geometry.attributes.uv))
  const male=thread(shaft),female=thread(nut)
  const lead=male.getX(49)-male.getX(1)
  near(lead,.042)
  const angle=(v,j)=>Math.atan2(v.getZ(j),v.getY(j))
  near(Math.hypot(male.getY(4),male.getZ(4)),.037)
  near(Math.hypot(female.getY(4),female.getZ(4)),.027)
  const ticks=[]
  for(const o of scale.children.filter(o=>o.geometry.type==='BufferGeometry')){
   const pos=vertices(o)
   for(let j=0;j<pos.count;j+=24){
    const xs=Array.from({length:24},(_,n)=>pos.getX(j+n))
    ticks.push(point(scale).x+(Math.max(...xs)+Math.min(...xs))/2)
   }
  }
  ticks.sort((a,b)=>a-b)
  assert.equal(ticks.length,13)
  ticks.forEach((x,i)=>near(x,origin.x+i*.07))
  for(const [slot,name] of [[2,'动臂'],[3,'定臂']]){
   const gate=get(name+'挡片')
   const lips=get(name+'滤片压圈')
   if(values[slot]===2){assert(!lips);continue}
   const insert=get(name+'滤片')
   const axis=new Vector3(1,0,0).transformDirection(gate.matrixWorld)
   for(const sign of [-1,1]){
    const p=gate.localToWorld(new Vector3(sign*.3,.178,0))
    const ray=new Raycaster(p,axis.clone().multiplyScalar(-sign))
    const hit=ray.intersectObject(lips)[0]
    assert(hit)
    near(hit.distance,.3-.0705)
    near(ray.intersectObject(insert)[0].distance,.3-.0225)
    ray.ray.origin.copy(gate.localToWorld(new Vector3(sign*.3,.081,0)))
    assert.equal(ray.intersectObject(lips).length,0)
   }
  }
  for(const t of [...Array.from({length:121},(_,i)=>i/120),.431,0]){
   update(t*duration);root.updateMatrixWorld(true)
   const d=trace(values,t).d,now=point(nut),b=box(seat)
   near(now.y,axis.y);near(now.z,axis.z)
   near(now.x-origin.x,d*.84/1500)
   near(now.x,point(pointer).x)
   near(box(pointer).min.y,point(scale).y)
   assert(box(pointer).min.z>box(scale).max.z)
   near(b.min.z,box(get('导轨台面')).max.z)
   clearance=Math.min(clearance,b.min.x-bearings[0].max.x,bearings[1].min.x-b.max.x)
   near(shaft.rotation.x*lead/tau,origin.x-now.x)
   const x=now.x+female.getX(4)-axis.x
   const malePhase=angle(male,4)+tau*(x-male.getX(4))/lead+shaft.rotation.x
   near(Math.cos(malePhase-angle(female,4)),-1)
   if(get('动臂镜前光'))near(box(get('动臂镜前光')).max.x,box(get('动镜反射面')).min.x)
   frames++
  }
 }finally{dispose(root)}
}
function overhead(){
 const camera=new PerspectiveCamera(30,930/570,.04,98),ray=new Raycaster()
 ray.layers.enable(1)
 Museum.prototype.aim.call({camera,yaw:0,pitch:1.56,dimensions:[930,570],lab:true,
  scale:1,distance:16,focus:new Vector3(),config:{width:9.3,height:5.7}})
 let probes=0
 for(const index of lab.slots[1].options.keys()){
  const model=lab.create([2,index,2,2]),{root,duration,stops}=model
  try{
   const grip=root.getObjectByName('滑块握把'),handle=root.getObjectByName('目标滑块')
   assert(handle.userData.slide)
   assert.equal(grip.parent,handle)
   root.updateMatrixWorld(true)
   near(box(handle).min.z,box(root.getObjectByName('动镜位移 d')).max.z)
   const p=stops[index].clone().applyMatrix4(root.matrixWorld).project(camera)
   for(let i=0;i<=(duration?20:0);i++){
    model.update(duration*i/20)
    root.updateMatrixWorld(true)
    const hit=Museum.prototype.hit.call({camera,ray,k:model},(1+p.x)/2,(1-p.y)/2)[0]
    assert(hit?.object===grip,'俯视拖柄被遮挡，档位 '+index+'，进度 '+i/20)
    probes++
   }
  }finally{dispose(root)}
 }
 return probes
}
try{
 for(const args of [[1,18,1,1],[2,16,0,0],[3,0,2,2],[0,18,1,0]])inspect(args)
 near(clearance,.0345)
 console.log('michelson',frames,'frames, minimum end clearance',clearance.toFixed(4),overhead(),'overhead grip hits')
}finally{restore()}
