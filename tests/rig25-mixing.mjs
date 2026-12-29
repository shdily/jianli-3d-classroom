import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/mixing.js'
import {dispose} from '../src/primitives.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const vec=(...p)=>new T.Vector3(...p)
const bounds=o=>new T.Box3().setFromObject(o,true)
const stats={frames:0,peak:0,vertices:0,segments:0,ripples:0,contacts:0,fixedError:0,seatError:0}
function near(a,b){
 stats.seatError=Math.max(stats.seatError,Math.abs(a-b))
 assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
}

// Compare the rendered buffers to the physical parts used for picking.
function fixtures(root){
 // The local bottle subtree must still expose both faces without a global
 // batch or an extra pick layer. Sample the middle of each bearing web.
 for(const [id,side] of [['甲',-1],['乙',1]])for(const sign of [-1,1]){
  const bottle=root.getObjectByName(id+'瓶')
  const web=bottle.getObjectByName(id+(sign<0?'后':'前')+'瓶托加强板')
  for(const dx of [.82,.87,.96]){
   const ray=new T.Raycaster(vec(side*(.97+dx),.416,sign),vec(0,0,-sign))
   const [hit]=ray.intersectObject(bottle,true)
   assert(web&&hit?.object===web,'瓶托加强板无法从瓶组单独命中')
   near(hit.point.z,sign*.267)
  }
 }
 const batches=root.getObjectsByProperty('name','混温台固定件')
 assert(batches.length>5)
 for(const batch of batches){
  const dst=batch.geometry.attributes.position
  let index=0
  root.traverse(o=>{
   if(o.material!==batch.material||!o.userData.batchSource)return
   assert(!o.layers.isEnabled(0)&&o.layers.isEnabled(1))
   const p=o.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    const a=vec().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
    const b=vec().fromBufferAttribute(dst,index++).applyMatrix4(batch.matrixWorld)
    stats.fixedError=Math.max(stats.fixedError,a.distanceTo(b))
   }
  })
  assert.equal(index,dst.count)
  stats.vertices+=index
 }
 const strip=root.getObjectByName('温度色标')
 assert.equal(strip.count,16)
 assert.equal(strip.instanceColor.count,16)
 const color=new T.Color()
 strip.getColorAt(0,color);assert.equal(color.getHex(),0x158cf8)
 strip.getColorAt(15,color);assert.equal(color.getHex(),0xf05335)
}

function display(panel){
 const lit=panel.getObjectByName('发光笔段'),m=new T.Matrix4()
 assert(lit.isInstancedMesh&&lit.layers.isEnabled(0))
 let count=0
 for(const digit of panel.children.filter(o=>o.isGroup))for(const bar of digit.children){
  assert(!bar.layers.isEnabled(0))
  if(!bar.visible)continue
  lit.getMatrixAt(count++,m)
  m.premultiply(lit.matrixWorld)
  for(let i=0;i<16;i++)near(m.elements[i],bar.matrixWorld.elements[i])
 }
 assert(count>0)
 assert.equal(count,lit.count)
 stats.segments+=count
}

function gauge(tower,bar){
 const lamp=tower.getObjectByName('指示柱底灯'),track=tower.getObjectByName('指示柱背板')
 if(!bar.visible)return
 const head=bounds(lamp).max.y
 near(head,bounds(bar).min.y)
 const ends=[]
 for(const mesh of [lamp,bar]){
  const p=mesh.geometry.attributes.position,back=bounds(mesh).min.z
  for(let i=0;i<p.count;i++){
   const v=vec().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
   if(v.z>back+1e-6)continue
   if(mesh===lamp&&Math.abs(v.y-head)<1e-6)ends.push(v.x)
   const [hit]=new T.Raycaster(vec(v.x,v.y,1),vec(0,0,-1)).intersectObject(track,false)
   assert(hit,'指示柱背板未托住底灯或液柱')
   near(hit.point.z,v.z)
   stats.contacts++
  }
 }
 near(Math.min(...ends),bounds(bar).min.x)
 near(Math.max(...ends),bounds(bar).max.x)
}

const restore=geometryCanvas()
try{
 for(const values of [...lab.presets.map(p=>p.values),[6,0,6,8,0],[1,1,6,7,2]]){
  const {root,update,duration}=lab.create(values)
  const get=name=>root.getObjectByName(name)
  try{
   root.updateMatrixWorld(true)
   fixtures(root)
   for(const i of [...Array(81).keys(),40,10,0]){
    update(i*duration/80)
    root.updateMatrixWorld(true)
    let calls=0
    root.traverseVisible(o=>{
     if(!o.isMesh||!o.layers.isEnabled(0))return
     calls+=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
    })
    stats.peak=Math.max(stats.peak,calls)
    stats.frames++
    display(get('杯量数字'));display(get('杯温数字'))
    if(i===40||i===80){
     gauge(get('甲仪表架'),get('水量指示柱'))
     gauge(get('乙仪表架'),get('温度计液柱'))
    }
    const y=bounds(get('杯中液面')).max.y
    for(const id of ['甲','乙']){
     const ripple=get('水纹'+id)
     if(!ripple.visible)continue
     const b=bounds(ripple)
     near(b.min.y,y)
     assert(b.max.y>y&&b.max.z<bounds(get('杯前壁')).min.z)
     stats.ripples++
    }
   }
  }finally{dispose(root)}
 }
 assert(stats.fixedError<1e-6&&stats.peak<=135&&stats.contacts&&stats.ripples)
 console.log(stats)
}finally{restore()}
