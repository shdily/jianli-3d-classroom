import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/hydraulic.js'

const restore=geometryCanvas(),v=(...p)=>new T.Vector3(...p),ray=new T.Raycaster()
ray.layers.enableAll()
const box=o=>new T.Box3().setFromObject(o,true)
function hit(o,p,d){
 ray.set(p,d)
 const h=ray.intersectObject(o,true)[0]
 assert(h,'未击中 '+o.name+' '+p.toArray())
 return h.point
}
let frames=0,peak=0,instances=0,worstFit=0,worstCopy=0,minClearance=Infinity
function contact(p,q){worstFit=Math.max(worstFit,p.distanceTo(q))}
function fittings(get){
 const up=v(0,1,0),down=v(0,-1,0)
 for(const z of [-.79,-.67,-.55])for(let i=-8;i<=8;i++){
  const p=v(i*.021,.26,z),q=v(i*.021,.46,z)
  contact(hit(get('后表盘壳'),p,up),hit(get('测压接头座'),q,down))
 }
 for(const x of [-.06,0,.06]){
  const p=v(x,.25,-.67),q=v(x,.4,-.67)
  contact(hit(get('测压接头座'),p,up),hit(get('测压接头'),q,down))
 }
 for(const y of [-1.05,-.988,-.926])for(let i=-4;i<=4;i++){
  const p=v(i*.011,y,-.8),q=v(i*.011,y,-.4)
  contact(hit(get('抱箍支座'),p,v(0,0,1)),hit(get('测压管抱箍'),q,v(0,0,-1)))
 }
}
// Compare each rendered instance with the original pick mesh. Test actual
// vertices both on the stationary frame and on the travelling tray.
function copies(root){
 const sources=[],batches=[]
 let draws=0
 root.traverseVisible(o=>{
  if(o.userData.batchSource){
   assert(!o.layers.isEnabled(0)&&o.layers.isEnabled(1))
   sources.push(o)
  }
  if(!o.isMesh||!o.layers.isEnabled(0))return
  if(o.isInstancedMesh)batches.push(o)
  draws+=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
 })
 peak=Math.max(peak,draws)
 const m=new T.Matrix4()
 for(const batch of batches){
  const nodes=sources.filter(o=>o.geometry===batch.geometry&&o.material===batch.material)
  assert.equal(nodes.length,batch.count)
  for(let i=0;i<batch.count;i++){
   batch.getMatrixAt(i,m)
   m.premultiply(batch.matrixWorld)
   const j=nodes.findIndex(o=>o.matrixWorld.elements.every((x,k)=>Math.abs(x-m.elements[k])<1e-6))
   assert(j>=0,batch.name+' 实例与拾取位置不一致')
   const [o]=nodes.splice(j,1),p=o.geometry.attributes.position
   for(let n=0;n<p.count;n+=7){
    const a=v().fromBufferAttribute(p,n)
    worstCopy=Math.max(worstCopy,a.clone().applyMatrix4(m).distanceTo(a.applyMatrix4(o.matrixWorld)))
   }
   instances++
  }
 }
 assert.equal(sources.length,batches.reduce((n,b)=>n+b.count,0))
 assert(sources.length>=30)
}
try{
 for(const values of [[0,0,0,0,0],[1,0,4,3,2],[0,4,1,1,2],[1,4,0,3,0],[2,3,2,3,1],[3,1,4,3,2]]){
  const {root,duration,update}=lab.create(values)
  const get=name=>root.getObjectByName(name)
  try{
   root.updateMatrixWorld(true)
   fittings(get)
   for(const t of duration?[0,.125,.25,.5,.875,1,.34,0]:[0]){
    update(t*duration)
    root.updateMatrixWorld(true)
    copies(root)
    for(const [s,side] of [[-1,'左'],[1,'右']]){
     const needle=get(side+'针')
     if(!needle)continue
     const mount=get(side+'针座'),plate=get(side+'平台'),d=v(s,0,0),back=v(-s,0,0)
     const tip=needle.getWorldPosition(v())
     for(const z of [-.02,0,.02])for(const y of [-.023,0,.023]){
      const p=tip.clone().add(v(0,y,z))
      contact(hit(mount,p,back),hit(needle,p.clone().addScaledVector(back,.37),d))
     }
     const middle=tip.clone().add(v(0,-.02,0))
     contact(hit(plate,middle,back),hit(mount,middle.clone().addScaledVector(back,.4),d))
     minClearance=Math.min(minClearance,box(get(side+'缸壁高光')).min.y-box(get(side+'压圈')).max.y,
      box(needle).min.z-box(get(side+'刻0')).max.z)
    }
    frames++
   }
  }finally{dispose(root)}
 }
}finally{restore()}
assert(worstFit<5e-7&&worstCopy<5e-7&&minClearance>.0059)
assert(peak<=195)
console.log('hydraulic',{frames,peak,instances,worstFit,worstCopy,minClearance})
