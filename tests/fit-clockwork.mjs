import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {Museum,visibleLineage} from '../src/museum.js'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/clockwork.js'

const box=o=>new T.Box3().setFromObject(o,true)
const pos=o=>o.getWorldPosition(new T.Vector3())
const near=(a,b)=>assert(Math.abs(a-b)<2e-6,a+' ≠ '+b)
const camera=new T.PerspectiveCamera(30,1.6,.04,98)
Museum.prototype.aim.call({camera,dimensions:[960,600],yaw:.09,pitch:.09,lab:true,
 distance:16,focus:new T.Vector3(),scale:1,config:{width:9.3,height:5.7}})
const ray=new T.Raycaster()
ray.layers.enable(1)
let frames=0,picks=0,calls=0,triangles=0,minGap=Infinity
const restore=geometryCanvas()
try{
 for(let span=0;span<lab.slots[3].options.length;span++){
  const values=span===6?lab.presets[0].values:[11,12,9,span,span%2]
  const {root,update,duration,stops}=lab.create(values)
  const get=s=>root.getObjectByName(s)
  try{
   root.updateMatrixWorld(true)
   const tick=get('档位'+span),handle=get('走时手柄')
   assert(box(tick).max.y<box(handle).min.y)
   near(pos(handle).distanceTo(stops[span]),0)
   for(const item of [tick,handle,...Array.from({length:12},(_,j)=>get('分度'+j*5))]){
    ray.setFromCamera(pos(item).project(camera),camera)
    let node=ray.intersectObject(root,true).find(h=>visibleLineage(h.object))?.object
    while(node&&node.userData.slot===undefined)node=node.parent
    assert.equal(node,item,item.name+' hit '+node?.name)
    picks++
   }
   if(span===6){
    root.traverseVisible(o=>{
     if(!o.isMesh||!o.layers.isEnabled(0))return
     calls++
     triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
    })
    assert(calls<225&&triangles<=21584)
    near(box(get('钟背检修盖')).max.z,box(get('钟背')).min.z)
    assert(box(get('钟背检修盖')).min.y>box(get('后支柱')).max.y)
    near(box(get('面板后盖')).max.z,box(get('面板背壳')).min.z)
    const plate=box(get('表盘'))
    for(let i=0;i<12;i++){
     const band=get('分钟键'+i*5),cap=get('小时键'+(i||12))
     const sector=band.children[0],label=band.children[1]
     near(box(sector).min.z,plate.max.z)
     near(box(cap).min.z,plate.max.z)
     assert(box(label).min.z>box(sector).max.z)
     near(box(sector).max.z-box(sector).min.z,.014)
    }
   }
   const spindle=get('表轴'),axis=pos(spindle)
   const names=['时针','分针','秒针']
   for(const key of names){
    const mount=get(key+'轴套'),{segments,points}=mount.geometry.parameters
    assert.equal(mount.parent,get(key))
    assert(Math.min(...points.map(p=>p.x))*Math.cos(Math.PI/segments)>spindle.geometry.parameters.radiusTop)
    const needle=box(get(key+'针身')),seat=box(mount)
    assert(seat.min.z<needle.min.z&&seat.max.z>needle.max.z)
   }
   near(box(get('秒针尾配重')).min.z,box(get('秒针针身')).max.z)
   const start=span===6?8*3600+55*60:43199
   const elapsed=[0,1,10,30,60,300,600,900,1800,2700,3600][span]
   for(const phase of [0,.5,1,.184,...Array.from({length:61},(_,i)=>i/60),.5,0]){
    update(phase*duration)
    root.updateMatrixWorld(true)
    let front=box(get('轴座')).max.z
    for(const [i,name] of names.entries()){
     const hand=get(name),b=box(hand),hub=get(name+'轴套')
     const angle=(start+phase*elapsed)*Math.PI*2/[43200,3600,60][i]
     const dir=new T.Vector3(0,1,0).transformDirection(hand.matrixWorld)
     near(dir.x,Math.sin(angle));near(dir.y,Math.cos(angle))
     near(pos(hub).x,axis.x);near(pos(hub).y,axis.y)
     minGap=Math.min(minGap,b.min.z-front)
     front=b.max.z
    }
    minGap=Math.min(minGap,box(get('轴帽')).min.z-front)
    frames++
   }
  }finally{dispose(root)}
 }
}finally{restore()}
assert(minGap>.008)
console.log('clockwork',{frames,picks,minGap,calls,triangles})
