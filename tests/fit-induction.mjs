import assert from 'node:assert/strict'
import * as T from 'three'
import {lab} from '../src/free/induction.js'
import {dispose} from '../src/primitives.js'
import {Museum} from '../src/museum.js'
import {geometryCanvas} from '../scripts/parts.mjs'

const restore=geometryCanvas()
const ctx=document.createElement('canvas').getContext('2d')
for(const key of ['beginPath','lineTo','moveTo','stroke','clearRect','fillText'])ctx[key]??=()=>{}
document.createElement=()=>({getContext:()=>ctx})
const box=o=>new T.Box3().setFromObject(o,true)
const world=o=>o.getWorldPosition(new T.Vector3())
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const camera=new T.PerspectiveCamera(30,930/570,.04,98),ray=new T.Raycaster()
ray.layers.enable(1)
Museum.prototype.aim.call({camera,yaw:0,pitch:1.56,dimensions:[930,570],lab:true,scale:1,distance:16,
 focus:new T.Vector3(),config:{width:9.3,height:5.7}})
// Trace in both directions so coincident end faces of two contacting parts
// are counted individually, even inside a packed mesh.
function planes(o,x,y){
 return [-1,1].flatMap(s=>new T.Raycaster(new T.Vector3(x,y,2*s),new T.Vector3(0,0,-s))
  .intersectObject(o,true).map(hit=>hit.point.z))
}
let frames=0
try{
 for(const n of [0,1,2,3,4]){
  const {root,stops,update}=lab.create([n,4-n,n%4,n,1,n%2])
  const get=name=>root.getObjectByName(name)
  root.updateMatrixWorld(true)
  const base=box(get('实验台')).min.z
  for(const s of [-1,1])for(let i=0;i<5;i++){
   const y=s*(1.029+.149*i)
   near(Math.min(...planes(root,2.797,y)),base)
   near(Math.min(...planes(root,2.797,y+.067)),base-.022)
  }
  for(const [unit,name,dy] of [['电源开关','交流电源',0],['电源开关','静触点',0],['电源开关','开关支座',0],
   ['负载电阻','负载电阻体',-.221],['负载电阻','负载电阻体',.221]]){
   const bank=get(unit),pos=world(bank),target=get(name)
   if(!target){assert(Math.max(...planes(bank,pos.x,pos.y))<-.4);continue}
   const depth=planes(bank,pos.x+.014,world(target).y+dy)
   for(const end of [-.407,-.373,box(target).min.z])
    assert(depth.filter(z=>Math.abs(z-end)<2e-6).length>=2,name+' 支座未接触')
  }
  for(const [name,side] of [['原线圈',-1],['副线圈',1]]){
   const axis=get(name+'架'),coil=get(name)
   const sleeve=axis.children.find(o=>!o.name&&o.geometry?.type==='BufferGeometry'&&box(o).max.x-box(o).min.x<.1)
   if(!coil){assert(!sleeve);continue}
   const {path,radius}=coil.geometry.parameters
   const start=path.getPointAt(0),origin=world(axis),b=box(sleeve)
   near(side<0?b.min.x:b.max.x,start.x+origin.x)
   const points=sleeve.geometry.attributes.position
   let aperture=Infinity
   for(let i=0;i<points.count;i++)if(points.getY(i)>0)
    aperture=Math.min(aperture,Math.hypot(points.getY(i)-start.y,points.getZ(i)-start.z))
   near(aperture,.071)
   for(const end of [0,1])for(let i=0;i<120;i++){
    const p=path.getPointAt(end+(end?-1:1)*i/(5*path.segments))
    if(Math.abs(p.x-start.x)<=b.max.x-b.min.x){
     const q=path.getPointAt(end)
     assert(Math.hypot(p.y-q.y,p.z-q.z)+radius<aperture,'引线碰到压接套内壁')
    }
   }
  }
  const handle=get('调压手柄'),rail=get('原边电压')
  for(let i=0;i<=32;i++){
   handle.position.lerpVectors(stops[0],stops[3],i/32)
   update(i/4);root.updateMatrixWorld(true)
   const {x,y}=handle.position
   const p=world(handle).project(camera)
   let hit=Museum.prototype.hit.call({camera,ray,k:{root}},(1+p.x)/2,(1-p.y)/2)[0]?.object
   while(hit&&!hit.userData.slide)hit=hit.parent
   assert.equal(hit,handle,'俯视时线圈遮挡调压手柄')
   near(Math.min(...planes(handle,x,y)),Math.max(...planes(rail,x,y)))
   for(const s of [-1,1]){
    const rim=y+s*.06
    near(Math.min(...planes(handle,x,rim))-Math.max(...planes(rail,x,rim)),.004)
   }
   frames++
  }
  dispose(root)
 }
}finally{restore()}
console.log('induction 通过 5 档绕组、接线护套、背板通槽、支座及',frames,'帧滑轨净空校验')
