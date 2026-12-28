import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as rain} from '../src/free/raingauge.js'
import {lab as pour} from '../src/free/pour.js'
import {lab as buoy} from '../src/free/float.js'
import {lab as mix} from '../src/free/mixing.js'

// Include the printed scales and textured wood when running without a DOM.
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
const original=globalThis.document
globalThis.document={createElement:()=>({getContext:()=>context})}
const v=(...p)=>new T.Vector3(...p),near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' vs '+b)
let frames=0,resets=0,spills=0,landings=0,shortest=Infinity
function exercise(lab,values,inspect){
 const {root,update,duration}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 const hits=(node,p,d)=>new T.Raycaster(root.localToWorld(v(...p)),v(...d)).intersectObject(node,true)
 const hit=(node,p,d)=>root.worldToLocal(hits(node,p,d)[0].point)
 function pose(t){
  update(t*duration);root.updateMatrixWorld(true)
  inspect({get,hit,hits,root})
  frames++
 }
 function snapshot(){
  const state=[]
  root.traverseVisible(o=>{
   state.push(o.id,...o.matrixWorld.elements)
   if(o.geometry)state.push(o.geometry.drawRange.count)
   if(o.isInstancedMesh)state.push(o.count,...o.instanceMatrix.array.slice(0,16*o.count))
  })
  return state
 }
 try{
  pose(0);const start=snapshot()
  pose(.41);const mid=snapshot()
  for(let i=0;i<=32;i++)pose(i/32)
  pose(.41);assert.deepEqual(snapshot(),mid)
  pose(0);assert.deepEqual(snapshot(),start)
  resets+=2
 }finally{dispose(root)}
}
try{
 for(const a of [[5,8,4,0,4],[0,8,4,0,3],[4,8,4,3,1]]){
  exercise(rain,a,({get,hit})=>{
   const depth=get('接雨面').geometry.parameters.depth
   for(const s of [-1,1]){
    const z=s*depth*.415
    near(hit(get('屋面支架'),[-.562,.77,z],[0,-1,0]).y,
     hit(get('排水槽'),[-.562,.65,z],[0,1,0]).y)
   }
   const radius=get('主桶透明壁').geometry.parameters.radiusTop
   near(hit(get('主桶刻度'),[.711,-.52,1],[0,0,-1]).z,radius+.011)
   const overflow=get('溢流水流')
   if(!overflow.visible)return
   const geo=overflow.children.find(o=>o.geometry.type==='TubeGeometry').geometry
   const entry=Array.from({length:geo.parameters.radialSegments},(_,i)=>geo.attributes.position.getY(i))
   near(Math.min(...entry),get('主桶水面').position.y)
   const path=geo.parameters.path
   for(let i=1;i<=32;i++)assert(path.getPoint(i/32).y<=path.getPoint((i-1)/32).y+1e-8)
   spills++
  })
 }
 for(const cup of [0,1,2]){
  exercise(pour,[cup,12,4,4,cup,0],({get,hit})=>{
   for(const s of [-1,1]){
    const prefix=s<0?'左':'右',spout=get('导流槽')
    near(hit(spout,[1.04,-1.8,s*.18],[0,1,0]).y,get('量杯内腔').position.y)
    const body=get(prefix+'样块'),line=get(prefix+'吊线'),drum=get(prefix+'绕线轮')
    const top=body.position.y+body.getObjectByName('实体').geometry.parameters.height
    near(line.position.y-line.scale.y/2,top)
    const eye=hit(drum,[body.position.x+.03,2.26,0],[0,1,0])
    shortest=Math.min(shortest,eye.y-top)
    const dial=drum.getObjectByName('卷线指针')
    near(dial.rotation.z,(body.position.y-get('量杯内腔').position.y-11.3*.278)/.109)
    assert(hit(drum,[body.position.x,2.48,-1],[0,0,1]).z<-.24)
   }
  })
 }
 for(const config of [[1,1,0,2],[1,2,2,4],[2,3,2,8],[3,1,1,0]]){
  exercise(buoy,config,({get,hit})=>{
   const body=get('密封浮块'),frame=get('槽架')
   const grate=hit(frame,[-.55,0,0],[0,-1,0]).y
   near(hit(frame,[-.392,0,1.544],[0,-1,0]).y,grate)
   assert(hit(frame,[-.392,0,0],[0,-1,0]).y<grate-.1)
   assert(body.position.y>=grate-1e-6)
   if(Math.abs(body.position.y-grate)<1e-6)landings++
   const x=-.55+[1,1.5,2][config[2]]-.197
   for(const sign of [-1,1]){
    const tick=hit(body,[x,body.position.y+.6,sign*1.5],[0,0,-sign])
    assert(sign*tick.z>1.003)
   }
   near(get('液位标').position.y,get('液面').position.y)
   assert(hit(frame,[3.283,.28,-1],[0,0,1]).z<1)
  })
 }
 for(const order of [0,1,2]){
  exercise(mix,[6,0,6,8,order],({get,hit,hits})=>{
   const water=get('混合水'),surface=get('杯中液面')
   if(water.visible){
    near(water.position.y+water.scale.y/2,surface.position.y)
    assert.equal(hits(water,[.4,.2,.13],[0,-1,0]).length,0)
    near(hit(surface,[.4,.2,.13],[0,-1,0]).y,surface.position.y)
   }
   for(const [id,s] of [['甲',-1],['乙',1]]){
    const jet=get(id+'水柱'),disk=get(id+'阀片')
    for(const dir of [-1,1]){
     near(hit(get(id+'瓶'),[s*1.84,.416,dir],[0,0,-dir]).z,dir*.267)
     if(disk.visible)near(hit(disk,[s*.97+.11,.68+dir,.01],[0,-dir,0]).y,.68)
    }
    if(!jet.visible)continue
    const edge=jet.position.y-jet.scale.y/2
    assert(edge>=surface.position.y-1e-7&&jet.scale.x<.23)
    if(Math.abs(edge-surface.position.y)<1e-7)
     assert.equal(jet.geometry.drawRange.count,jet.geometry.groups[2].start)
   }
  })
 }
 assert(spills>0&&landings>0&&shortest>.044)
 console.log('raingauge pour float mixing passed',{frames,resets,spills,landings,shortest})
}finally{if(original)globalThis.document=original;else delete globalThis.document}
