import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/raingauge.js'
import {dispose} from '../src/primitives.js'

globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})}
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const box=o=>new T.Box3().setFromObject(o,true)
const join=(a,b,axis='y')=>near(box(a).max[axis],box(b).min[axis])
const triangles=g=>(g.index?.count??g.attributes.position.count)/3
let fixedCount=0,lanes=0,digitChecks=0,peak=0,roofGap=Infinity,frames=0

function batches(root){
 const merged=root.getObjectsByProperty('name','集水台固定件')
 assert(merged.length>=6)
 for(const batch of merged){
  let n=0
  root.traverse(o=>{
   if(o.material!==batch.material||!o.userData.batchSource||o.parent.name.endsWith('读数'))return
   assert(!o.layers.isEnabled(0)&&o.layers.isEnabled(1))
   n+=triangles(o.geometry)
   fixedCount++
  })
  near(triangles(batch.geometry),n)
 }
}

function meter(m){
 const lit=m.children.find(o=>o.isInstancedMesh),mat=new T.Matrix4()
 const bars=m.children.filter(o=>o.userData.batchSource&&o.visible)
 assert.equal(lit.count,bars.length)
 for(const [i,o] of bars.entries()){
  lit.getMatrixAt(i,mat)
  mat.elements.forEach((x,j)=>near(x,o.matrix.elements[j]))
  digitChecks++
 }
}

function tank(get,name){
 const tank=get(name),gauge=get(name+'刻度')
 const [bottom,lip]=tank.children.filter(o=>o.geometry?.type==='LatheGeometry')
 const trim=tank.children.find(o=>o.geometry?.type==='TorusGeometry')
 join(tank.getObjectByName('桶底'),bottom);join(trim,lip)
 const [bridge,strip,foot]=[.279,.324,.132].map(w=>gauge.children.find(o=>o.geometry?.parameters?.width===w))
 join(foot,strip);join(bridge,strip,'x');join(bridge,get(name+'刻度0'),'z')
 near(box(foot).min.y,box(tank.getObjectByName('桶底')).min.y)
 assert(box(strip).min.z>box(tank.getObjectByName('桶底')).max.z)
}

function seam(flow){
 const jet=flow.children.find(o=>o.geometry.type==='CylinderGeometry')
 const wet=flow.children.find(o=>o.geometry.type==='TubeGeometry')
 const n=wet.geometry.parameters.radialSegments
 const end=wet.geometry.attributes.position,top=jet.geometry.attributes.position
 const rim=Array.from({length:n},(_,i)=>new T.Vector3().fromBufferAttribute(top,i).applyMatrix4(jet.matrixWorld))
 for(let i=end.count-n-1;i<end.count;i++){
  const p=new T.Vector3().fromBufferAttribute(end,i).applyMatrix4(wet.matrixWorld)
  assert(rim.some(q=>q.distanceTo(p)<1e-6),'弯管出水与竖直水柱整圈相接')
 }
}

function runoff(get){
 const tile=get('接雨面'),water=box(get('槽内积水')),fall=get('檐口落水')
 const {width,height}=tile.geometry.parameters
 const inv=tile.matrixWorld.clone().invert(),v=new T.Vector3(),m=new T.Matrix4()
 const p=fall.geometry.attributes.position,n=fall.geometry.parameters.radialSegments
 for(let i=0;i<fall.count;i++){
  fall.getMatrixAt(i,m)
  m.premultiply(fall.matrixWorld)
  let gap=Infinity
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(m)
   if(j>=p.count-n-1)assert(water.containsPoint(v),'檐口落水末端落在槽内')
   v.applyMatrix4(inv)
   if(v.x<=width/2)gap=Math.min(gap,v.y-height/2)
  }
  near(gap,0)
  roofGap=Math.min(gap,roofGap)
  lanes++
 }
 const drop=get('雨滴'),nozzle=get('布雨器').children.find(o=>o.geometry?.parameters?.radiusBottom===.03)
 drop.getMatrixAt(0,m)
 drop.geometry.computeBoundingBox()
 near(drop.geometry.boundingBox.clone().applyMatrix4(m).max.y,box(nozzle).min.y)
}

for(let area=0;area<6;area++){
 const {root,update}=lab.create([area,8,4,area%4,4])
 const get=name=>root.getObjectByName(name)
 try{
  for(const time of [0,2.3,5.8,8.9,9.99,10,2.3]){
   update(time);root.updateMatrixWorld(true)
   if(!time){
    batches(root);runoff(get)
    for(const name of ['主桶','回收桶'])tank(get,name)
    const socket=get('进水弯管').children.find(o=>o.geometry.type==='LatheGeometry')
    join(get('排水槽').children[0],socket,'x')
   }
   for(const name of ['主桶读数','回收桶读数'])meter(get(name))
   for(const name of ['入桶水流','溢流水流'])if(get(name).visible)seam(get(name))
   let calls=0
   root.traverseVisible(o=>{
    if(!o.isMesh||!o.layers.isEnabled(0)||!o.material.visible||o.count===0)return
    calls+=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
   })
   peak=Math.max(peak,calls);frames++
  }
 }finally{dispose(root)}
}
assert(peak<=125)
console.log({frames,lanes,roofGap,fixedCount,digitChecks,peak})
