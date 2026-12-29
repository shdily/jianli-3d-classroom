import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {lab as hoist} from '../src/free/hoist.js'
import {lab as belt} from '../src/free/belt.js'
import {dispose} from '../src/primitives.js'

const v=(...p)=>new Vector3(...p)
const world=o=>o.getWorldPosition(v())
const pi=Math.PI
const stats=()=>({samples:0,penetration:0,gap:0})
const rope=stats(),strip=stats()
function contact(metrics,band,wheel,centre,angle,r){
 const d=v(Math.cos(angle),Math.sin(angle),0)
 const a=new Raycaster(centre,d).intersectObject(band,false)[0]
 const b=new Raycaster(centre.clone().addScaledVector(d,r),d.clone().negate()).intersectObjects(wheel,false)[0]
 assert(a&&b,'Missing contact at '+angle)
 const gap=a.point.sub(b.point).dot(d)
 metrics.penetration=Math.max(metrics.penetration,-gap)
 metrics.gap=Math.max(metrics.gap,gap)
 metrics.samples++
}
function motion(lab,values,test){
 const {root,duration,update}=lab.create(values)
 try{
  for(const q of [0,.019,.077,.25,.41,.673,.8,1,.077,0]){
   update(q*(duration??4))
   root.updateMatrixWorld(true)
   test(name=>root.getObjectByName(name))
  }
 }finally{dispose(root)}
}
for(const route of [1,2,3])motion(hoist,[route,5,2,2,2],get=>{
 for(const prefix of ['动轮','定轮']){
  const wrap=get(prefix+'包绳')
  if(!wrap)continue
  const {radius,tubularSegments:n}=wrap.geometry.parameters
  const wheel=[get(prefix+'绳槽'),get(prefix+'槽衬')].filter(Boolean)
  for(const i of [.002,.5,12.5,27.01,48.5,71.998,87.5,n-.002])
   contact(rope,wrap,wheel,world(wrap),wrap.rotation.z+pi*i/n,radius)
 }
})
for(const [a,b] of [[0,3],[3,0],[3,3],[1,2]])for(const c of [0,1,2]){
 motion(belt,[a,b,4,a>b?1:0,c,1],get=>{
  const band=get('开口皮带'),p=band.geometry.attributes.position
  const count=(p.count/8-3)/2
  for(const prefix of ['主轮','从轮']){
   const wheel=[get(prefix+'轮缘'),get(prefix+'带面')].filter(Boolean)
   const centre=world(get(prefix+'轮盘'))
   for(const j of [0,1,21,42,56,90,count-1]){
    const i=(prefix==='主轮'?count+2:1)+j
    const edge=k=>v().fromBufferAttribute(p,k*8+4).applyMatrix4(band.matrixWorld).sub(centre)
    for(const t of [.003,.5]){
     const u=edge(i).lerp(edge(i+1),t)
     for(const z of [0,.139,-.139]){
      const origin=centre.clone().add(v(0,0,z))
      contact(strip,band,wheel,origin,Math.atan2(u.y,u.x),Math.hypot(u.x,u.y)+.04)
     }
    }
   }
  }
 })
}
console.log({rope,strip})
for(const test of [rope,strip]){
 assert(test.samples>300)
 assert(test.penetration<5e-7&&test.gap<5e-7)
}
