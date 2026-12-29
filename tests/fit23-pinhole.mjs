import assert from 'node:assert/strict'
import * as T from 'three'
import {atelierModels} from '../src/atelier-models.js'
import {makeKit,dispose} from '../src/primitives.js'

const vec=(...v)=>new T.Vector3(...v)
const box=o=>new T.Box3().setFromObject(o,true)
const ray=new T.Raycaster(),errors={}
let scenes=0,frames=0
function hit(mesh,p,d){
 ray.set(p,d)
 const surface=ray.intersectObject(mesh,false)[0]
 assert(surface,'未命中接合面 '+mesh.geometry.type)
 return surface.point
}
function check(key,error){
 errors[key]=Math.max(errors[key]??0,Math.abs(error))
 assert(Math.abs(error)<4e-7,key+' '+error)
}
function scene(id,values,run){
 const k=makeKit(),parts={}
 k.glow=()=>{}
 atelierModels[id](k,values,scenes++%4)
 k.root.traverse(o=>{
  const n=o.userData.assembly?.name
  if(n)(parts[n]??=[]).push(o)
 })
 const tick=t=>{
  k.ticks.forEach(f=>f(t))
  k.root.updateMatrixWorld(true)
  frames++
 }
 tick(0)
 run(parts,n=>k.root.getObjectByName(n),tick)
 dispose(k.root)
}

for(const a of [20,30,40])for(const b of [10,20,30,40])scene('pinhole',[a,b],(parts,get,tick)=>{
 const track=parts['光具座导轨'],bed=track[0]
 for(const [i,j] of [[1,2],[1,3],[4,5],[4,6]]){
  const rail=track[i],stop=track[j],sign=Math.sign(stop.position.x),d=vec(sign,0,0)
  for(const [y,z] of [[-.049,.001],[.006,-.041],[.04,.004]]){
   const p=vec(sign*3.3,rail.position.y+y,rail.position.z+z)
   const q=p.clone().addScaledVector(d,.05)
   check('导轨端面',hit(stop,p,d).distanceTo(hit(rail,q,d.clone().negate())))
  }
  for(const z of [-.076,.076]){
   const p=stop.position.clone().add(vec(0,0,z))
   check('端座下缘',box(stop).min.y-hit(bed,p,vec(0,-1,0)).y)
  }
 }
 const mask=get('aperture'),hole=box(mask).getCenter(vec()),glass=box(parts['接像光屏'][0])
 for(let j=0;j<48;j++){
  const angle=(j+.1)*Math.PI/24,d=vec(0,Math.cos(angle),Math.sin(angle))
  const radius=hit(mask,hole,d).distanceTo(hole)
  for(const rim of parts['小孔边框']){
   check('孔圈与孔板',hit(rim,rim.position,d).distanceTo(rim.position)-radius)
  }
 }
 for(const t of [0,a/(a+b),.99,.995,.999,1,0]){
  tick(t)
  for(const name of ['尖端光路','底端光路']){
   const spot=parts[name][1],extents=box(spot)
   assert(extents.max.x<=glass.min.x+1e-7)
   if(t===1)check('光点接屏',extents.max.x-glass.min.x)
   if(t===a/(a+b))check('光点过孔',spot.position.distanceTo(hole))
  }
 }
})

for(let i=1;i<=4;i++)scene('weathercock',[i],(parts,get)=>{
 const [base,dial,outer,inner]=parts['方位底盘'].map(box)
 check('外圈落座',outer.min.y-base.max.y)
 for(const line of [inner,...parts['方位分格线'].map(box)])check('盘面刻线',line.min.y-dial.max.y)
 for(const digit of parts['方位编号'])check('按钮字面',box(digit).min.y-box(digit.parent.children[0]).max.y)
 const [hub,rear,front]=parts['风向标横杆'],vane=get('vane')
 const point=(x,y,z)=>vane.localToWorld(vec(x,y,z))
 for(const [sign,arm,tip] of [[1,rear,parts['宽尾片'][0]],[-1,front,get('nose')]]){
  const d=vec(0,0,sign).transformDirection(vane.matrixWorld),back=d.clone().negate()
  for(const x of [-.059,-.037,-.018,.001,.024,.042,.057])for(const y of [-.055,.004,.055]){
   const seat=hit(arm,point(x,y,0),d),rim=hit(hub,point(x,y,sign*.21),back)
   check('横杆与转套',seat.distanceTo(rim))
  }
  for(const x of [-.046,.002,.046]){
   const cap=hit(arm,point(x,.005,sign*1.2),back),root=hit(tip,point(x,.005,sign*.8),d)
   check('横杆两端',cap.distanceTo(root))
  }
 }
})

for(const v of [2,3,4])for(const f of [2,3,4,5])scene('braking',[v,f],(parts,get,tick)=>{
 const block=get('block'),[body,...straps]=block.children.slice(0,3)
 const base=parts['水平轨道底座'][0],floor=box(parts['粗糙接触面'][0]).max.y
 for(const digit of parts['路程刻度尺'].slice(0,5)){
  const bounds=box(digit)
  for(const y of [bounds.min.y,bounds.max.y]){
   const surface=hit(base,vec(digit.position.x,y,1.3),vec(0,0,-1))
   check('尺面数字',bounds.min.z-surface.z)
  }
 }
 for(const t of [0,.24,.81,.97,.999,1,0]){
  tick(t)
  const speed=box(get('speed')).getSize(vec())
  check('速度箭长',speed.x-.352*v*(1-t))
  assert(speed.y<=speed.x*.56+1e-7)
  for(const shoe of straps){
   check('鞋底贴轨',box(shoe).min.y-floor)
   if(t!==.81)continue
   for(const offset of [-.047,0,.047])for(let j=0;j<96;j++){
    const a=(j+.31)*Math.PI/48,d=vec(0,Math.sin(a),Math.cos(a))
    const p=block.localToWorld(vec(shoe.position.x+offset,body.position.y,0))
    const q=p.clone().addScaledVector(d,.8)
    check('箍带贴合',hit(shoe,p,d).distanceTo(hit(body,q,d.negate())))
   }
  }
 }
})
console.log({scenes,frames,errors})
