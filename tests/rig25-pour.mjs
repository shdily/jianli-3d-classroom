import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/pour.js'

const restore=geometryCanvas(),near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' / '+b)
let intrusion=0,rulerGap=Infinity,peak=0,busiest=0,frames=0,rayCount=0,instances=0,holes=0
const both=[-1,1]
function checkBatch(batch,objects){
 assert.equal(batch.count,objects.length)
 const m=new T.Matrix4()
 for(const [i,o] of objects.entries()){
  assert(!o.layers.isEnabled(0)&&batch.layers.isEnabled(0))
  assert.equal(batch.geometry,o.geometry)
  assert.equal(batch.material,o.material)
  batch.getMatrixAt(i,m)
  m.premultiply(batch.matrixWorld)
  m.elements.forEach((v,j)=>near(v,o.matrixWorld.elements[j]))
  instances++
 }
}
function measureCup(root,name,w,d,rim,scales){
 const vessel=root.getObjectByName(name),scale=root.scale.x
 const shell=new T.Box3().setFromObject(vessel,true)
 for(const id of scales){
  const plate=root.getObjectByName(id).children[0]
  const back=new T.Box3().setFromObject(plate,true).min.z
  rulerGap=Math.min(rulerGap,(back-shell.max.z)/scale)
  const marks=plate.parent.getObjectByName('刻线').children
  const arrays=plate.parent.getObjectsByProperty('name','刻线阵列')
  assert.equal(arrays.reduce((n,o)=>n+o.count,0),marks.length)
  for(const batch of arrays)checkBatch(batch,marks.filter(o=>o.geometry===batch.geometry))
 }
 for(const y of [.028,.06,.24,rim-.046]){
  const origin=vessel.localToWorld(new T.Vector3(0,y,0))
  for(const sx of both)for(const sz of both){
   // Aim at the bottom rail, corner collars, posts and retaining lip.
   for(const [x,z] of [[0,sz*d/2],[sx*w/2,sz*(d/2-.005)]]){
    const v=new T.Vector3(x,0,z),expected=v.length()
    const [hit]=new T.Raycaster(origin,v.normalize()).intersectObject(vessel)
    assert(hit,name+' 杯壁开口')
    intrusion=Math.max(intrusion,expected-hit.distance/scale)
    rayCount++
   }
  }
 }
}
function wetCuts(surface,blocks){
 if(!surface.parent.visible)return
 const y=surface.getWorldPosition(new T.Vector3()).y
 for(const block of blocks){
  const bounds=new T.Box3().setFromObject(block,true)
  if(y<=bounds.min.y+1e-6||y>=bounds.max.y-1e-6)continue
  const test=x=>new T.Raycaster(new T.Vector3(x,y+1,0),new T.Vector3(0,-1,0)).intersectObject(surface)
  for(const [x,d] of [[bounds.min.x,-1],[bounds.max.x,1]]){
   assert.equal(test(x-d*.005).length,0,'液面挡住浸入的样块')
   assert(test(x+d*.005).length>0,'水面与样块之间有缝')
   holes++
  }
 }
}
function cost(root){
 let n=0
 root.traverseVisible(o=>{
  if(!o.geometry||!o.layers.isEnabled(0)||o.count===0)return
  const m=o.material
  n+=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?2:1
 })
 return n
}
const cases=[...lab.presets.map(p=>p.values),[0,12,4,4,0,0],[0,12,3,3,2,0],[1,3,3,3,0,0],[2,12,4,3,1,0]]
try{
 for(const v of cases){
  const {root,update,duration}=lab.create(v)
  try{
   root.updateMatrixWorld(true)
   measureCup(root,'量杯内腔',2.78,(v[0]===1?6:5)*.278,(v[0]===2?12:10)*.278+.17,['毫升尺','高度尺'])
   measureCup(root,'接水内腔',1.39,1.112,6*.278+.17,['溢水尺'])
   const dots=root.getObjectsByProperty('name','水滴')
   const stream=root.getObjectByName('溢水滴阵列')
   const blocks=root.getObjectsByProperty('name','实体')
   const surface=root.getObjectByName('量杯水体').getObjectByName('水面')
   for(const t of [0,...Array.from({length:100},(_,i)=>duration*(i+1)/100),duration/2,0]){
    update(t)
    root.updateMatrixWorld(true)
    const shown=dots.filter(o=>o.visible)
    if(dots.length){
     checkBatch(stream,shown)
     assert.equal(stream.visible,shown.length>0)
    }
    wetCuts(surface,blocks)
    busiest=Math.max(busiest,shown.length)
    peak=Math.max(peak,cost(root))
    frames++
   }
  }finally{dispose(root)}
 }
 console.log('pour',{frames,rayCount,intrusion,rulerGap,peak,busiest,instances,holes})
 assert(intrusion<1e-6,'杯框侵占标称容积')
 assert(Math.abs(rulerGap)<1e-6,'尺背与前角套未贴合')
 assert(peak<=140&&busiest>=50&&holes>0)
}finally{restore()}
