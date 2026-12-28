// node tests/polish-mathbench.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab as fractionbar} from '../src/free/fractionbar.js'
import {lab as cuboids} from '../src/free/cuboids.js'
import {lab as tileyard} from '../src/free/tileyard.js'

const box=node=>new T.Box3().setFromObject(node,true)
const near=(x,y)=>assert(Math.abs(x-y)<6e-7,x+' ≠ '+y)
const restore=geometryCanvas()
function fraction(get,u){
 const rear=box(get('背框')),path=box(get('磁条衬板'))
 near(path.min.z,box(get('磁板')).max.z)
 for(const side of [-1,1])near(box(get('背撑'+side)).max.z,rear.min.z)
 for(const color of ['橙','蓝']){
  const row=get(color+'条'),rail=box(get(color+'条滑道'))
  near(path.max.z,rail.min.z)
  if(!row)continue
  for(const piece of row.children){
   const pad=box(piece.getObjectByName('磁性底片')),body=box(piece.getObjectByName('块体'))
   near(pad.max.z,body.min.z)
   assert(pad.min.z>=rail.max.z-1e-7)
   if(u===1){
    near(pad.min.z,rail.max.z)
    const lane=box(get(pad.min.y>0?'橙条滑道':'蓝条滑道'))
    assert(pad.min.x>lane.min.x&&pad.max.x<lane.max.x)
    assert(pad.min.y<lane.min.y&&pad.max.y>lane.max.y)
   }
  }
 }
 const result=get('结果标线')
 if(result.visible){
  const line=get('标线'),mark=box(get('左标'))
  for(const pin of result.children.filter(o=>o.name==='标线支点')){
   near(box(pin).max.z,line?box(line).min.z:mark.min.z)
   near(box(pin).min.z,mark.min.y>1?box(get('磁板')).max.z:box(get('蓝条滑道')).max.z)
  }
  if(line)near(box(line).max.z,mark.min.z)
 }
}

function warehouse(get,u){
 const a=box(get('货台')),b=box(get('操作台'))
 near(a.max.x,b.min.x)
 for(const s of [-1,1]){
  const tie=box(get('台底连接件'+s))
  near(tie.max.y,a.min.y);near(tie.max.y,b.min.y)
  assert(tie.min.x<a.max.x&&tie.max.x>b.min.x)
  const stop=box(get('轨端挡块'+s))
  near(stop.min.z,box(get('层数导轨')).max.z)
  assert(!stop.intersectsBox(box(get('层数手柄'))))
 }
 const support=box(get('面板后支承'))
 near(support.max.z,box(get('面板背壳')).min.z)
 near(support.min.y,box(get('面板支座')).max.y)
 const layers=get('入库队列').children,bays=get('方格底板').children
 const count=get('已放').userData.count
 const tops=new Map()
 for(const bay of bays){
  const [pad,cross]=bay.children
  near(box(pad).max.y,box(cross).min.y)
  const p=pad.getWorldPosition(new T.Vector3())
  tops.set([p.x,p.z].join(),{top:box(pad).max.y,cross})
 }
 for(const [i,o] of layers.entries())if(o.visible){
  const col=tops.get([o.position.x,o.position.z].join()),bounds=box(o)
  assert(!col.cross.visible)
  if(i<count)near(bounds.min.y,col.top)
  else assert(bounds.min.y>col.top)
  col.top=bounds.max.y
 }
 if(u===1)assert.equal(count,layers.length)
}

function instance(mesh,i){
 const matrix=new T.Matrix4()
 mesh.getMatrixAt(i,matrix)
 matrix.premultiply(mesh.matrixWorld)
 if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
 return mesh.geometry.boundingBox.clone().applyMatrix4(matrix)
}
function garden(get,u){
 const tiles=get('地砖阵列')
 if(!tiles)return
 const [body,glaze]=tiles.children
 for(let j=0;j<body.count;j++){
  const top=instance(glaze,j)
  near(top.min.y,instance(body,j).max.y)
  near(top.max.y-top.min.y,.004)
 }
 for(const loop of ['内圈','外圈']){
  const posts=get(loop+'柱阵列')
  if(!posts)continue
  const [shaft,cap]=posts.children
  const [upper,strip,lower]=get(loop+'栏阵列').children
  for(let j=0;j<shaft.count;j++){
   const foot=instance(shaft,j)
   near(foot.max.y,instance(cap,j).min.y)
   if(u===1){
    const meets=Array.from({length:glaze.count},(_,k)=>instance(glaze,k))
     .some(t=>Math.abs(t.max.y-foot.min.y)<1e-6&&t.max.x>foot.min.x&&t.min.x<foot.max.x&&t.max.z>foot.min.z&&t.min.z<foot.max.z)
    assert(meets,'柱脚未落到任何一块釉面上')
   }
  }
  for(let j=0;j<upper.count;j++){
   near(instance(upper,j).min.y,instance(lower,j).max.y)
   near(instance(upper,j).max.y,instance(strip,j).min.y)
  }
 }
}

try{
 for(const [lab,check,extra] of [
  [fractionbar,fraction,[[3,6,4,6,1],[0,6,0,6,1],[1,0,3,5,0]]],
  [cuboids,warehouse,[[5,4,5,0,2],[3,3,3,3,0],[0,0,5,4,1]]],
  [tileyard,garden,[[4,5,3,0,2],[5,5,3,1,2],[6,0,0,2,1],[2,5,3,1,0]]]
 ]){
  let frames=0
  for(const values of [...lab.presets.map(p=>p.values),...extra]){
   const {root,update,duration}=lab.create(values),get=name=>root.getObjectByName(name)
   try{
    const saved=new Map()
    for(const u of [0,.044,.347,.58,.703,.78,.861,.913,1,.347,0]){
     update(u*duration);root.updateMatrixWorld(true)
     check(get,u)
     const state=[]
     root.traverse(o=>{
      state.push(+o.visible,...o.matrixWorld.elements)
      if(o.isInstancedMesh)state.push(o.count,...o.instanceMatrix.array.subarray(0,16*o.count))
     })
     assert(state.every(Number.isFinite))
     if(saved.has(u))assert.deepEqual(state,saved.get(u))
     if(!u||u===.347)saved.set(u,state)
     frames++
    }
   }finally{dispose(root)}
  }
  console.log(lab.title,frames,'帧贴合和复位通过')
 }
}finally{restore()}
