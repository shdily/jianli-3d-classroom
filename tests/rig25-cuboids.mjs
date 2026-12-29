// node tests/rig25-cuboids.mjs
import assert from 'node:assert/strict'
import {Box3,Color,Matrix4,Mesh,Raycaster,Vector3} from 'three'
import {lab as cuboids} from '../src/free/cuboids.js'
import {lab as tileyard} from '../src/free/tileyard.js'
import {dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas()
let error=0,frames=0,blocks=0,segments=0
const near=(a,b)=>{
 error=Math.max(error,Math.abs(a-b))
 assert(Math.abs(a-b)<5e-7,a+' ≠ '+b)
}
function compare(actual,expected){
 for(let j=0;j<16;j++)near(actual.elements[j],expected.elements[j])
}
function instance(o,i){
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return m.premultiply(o.matrixWorld)
}
function checkWarehouse(get,nodes){
 const rear=new Box3().setFromObject(get('面板后支承'),true)
 for(const side of [-1,1])for(const dx of [-.135,0,.135]){
  const p=new Vector3(2.59+side*1.308+dx,rear.min.y+.09,rear.min.z+.00001)
  const ray=new Raycaster(p,new Vector3(0,-1,0))
  near(ray.intersectObject(get('面板支座'))[0].point.y,rear.min.y)
 }
 const logical=get('入库队列').children.filter(o=>o.visible)
 let count=0
 for(const batch of nodes.filter(o=>o.name==='入库方块阵列')){
  assert(batch.material.map.isDataTexture)
  for(let i=0;i<batch.count;i++){
   const brick=logical[count++]
   assert.equal(brick.material,batch.material)
   assert(!brick.layers.isEnabled(0))
   compare(instance(batch,i),brick.matrixWorld);blocks++
  }
 }
 assert.equal(count,logical.length)
 const guides=get('方格底板').children.flatMap(o=>o.children[1].visible?o.children[1].children:[])
 const crosses=nodes.filter(o=>o.name==='定位标记阵列')
 for(const batch of crosses){
  const sources=guides.filter(o=>o.material===batch.material)
  assert.equal(batch.count,sources.length)
  sources.forEach((o,i)=>compare(instance(batch,i),o.matrixWorld))
 }
 assert.equal(crosses.reduce((n,o)=>n+o.count,0)+guides.filter(o=>o.layers.isEnabled(0)).length,guides.length)
 for(const batch of nodes.filter(o=>o.name==='数码段阵列')){
  const bars=[0,1,2].flatMap(i=>get('计数位'+i).children).filter(o=>o.geometry===batch.geometry)
  assert.equal(bars.length,batch.count)
  bars.forEach((bar,i)=>{
   compare(instance(batch,i),bar.matrixWorld)
   const color=new Color()
   batch.getColorAt(i,color);assert.equal(color.getHex(),bar.material.color.getHex());segments++
  })
 }
}
function checkFasteners(nodes){
 // Probe the actual merged solids, bypassing selection proxies. Both sides of
 // every interface must meet, including on the horizontal mounting bolts.
 for(const side of [-1,1])for(const end of [-1,1])for(const top of [true,false]){
  const p=top?new Vector3(-1.48+side*2.337+.003,-.157,end*1.914+.002):
   new Vector3(4.03*side,-.579+.003,end*1.77+.002)
  const axis=top?new Vector3(0,1,0):new Vector3(side,0,0)
  for(const sign of [1,-1]){
   const ray=new Raycaster(p.clone().addScaledVector(axis,.08*sign),axis.clone().multiplyScalar(-sign),0,.15)
   const hits=[]
   for(const o of nodes)if(o.isMesh&&!o.isInstancedMesh&&o.layers.isEnabled(0))Mesh.prototype.raycast.call(o,ray,hits)
   const heights=hits.map(h=>h.point.sub(p).dot(axis))
   for(const d of sign===1?[0,.012,.039,.042]:[0,.012,.039]){
    assert(heights.length)
    near(Math.min(...heights.map(x=>Math.abs(x-d))),0)
   }
  }
 }
}
function checkMeters(get){
 for(const name of ['已铺','已围']){
  const screen=get(name+'数码段阵列')
  assert.equal(screen.count,14)
  for(let i=0;i<14;i++){
   const bar=get(name+'数位'+Math.floor(i/7)).children[i%7]
   const {width,height,depth}=bar.geometry.parameters
   compare(instance(screen,i),bar.matrixWorld.clone().scale(new Vector3(width,height,depth)))
   const color=new Color()
   screen.getColorAt(i,color);assert.equal(color.getHex(),bar.material.color.getHex());segments++
  }
 }
}

const peaks=[]
try{
 for(const [lab,configs] of [[cuboids,[[5,4,5,0,2],[4,4,4,4,0],[4,2,5,5,0]]],
  [tileyard,[[5,5,3,1,2],[4,5,3,0,2],[6,0,0,2,1]]]]){
  let peak=0
  for(const v of configs){
   const {root,update,duration}=lab.create(v)
   const get=n=>root.getObjectByName(n),nodes=[]
   root.traverse(o=>nodes.push(o))
   try{
    for(const t of [0,.002,.09,.347,.5,.83,.999,1,.347,.002,0]){
     update(t*duration);root.updateMatrixWorld(true);frames++
     let draws=0
     root.traverseVisible(o=>{
      if(o.isMesh&&o.layers.isEnabled(0)&&(!o.isInstancedMesh||o.count))draws++
     })
     peak=Math.max(peak,draws)
     if(lab===cuboids)checkWarehouse(get,nodes)
     else{
      if(t===1)checkFasteners(nodes)
      checkMeters(get)
     }
    }
   }finally{dispose(root)}
  }
  assert(peak<95,lab.title+' '+peak)
  peaks.push(peak)
 }
}finally{restore()}
console.log('cuboids tileyard',{frames,blocks,segments,peaks,error})
