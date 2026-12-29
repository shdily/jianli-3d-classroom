import assert from 'node:assert/strict'
import * as T from 'three'
import {dispose} from '../src/primitives.js'
import {lab as floating} from '../src/free/float.js'
import {lab as pressing} from '../src/free/footprint.js'

const original=globalThis.document,context=new Proxy({},{get:()=>()=>({addColorStop(){}})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const V=T.Vector3,ray=new T.Raycaster()
const bounds=o=>new T.Box3().setFromObject(o,true)
const stats={seam:0,waterFrames:0,emergences:0,contacts:0,stops:0,labels:0}
const contact=(a,b)=>{
 stats.seam=Math.max(stats.seam,Math.abs(a-b))
 assert(Math.abs(a-b)<2e-6,`${a} vs ${b}`)
}
function hit(root,o,p,d){
 ray.set(root.localToWorld(new V(...p)),new V(...d))
 const first=ray.intersectObject(o,true)[0]
 assert(first,'射线未命中 '+o.name+' '+p)
 return root.worldToLocal(first.point)
}
function area(mesh){
 const {index,attributes:{position}}=mesh.geometry
 const vertex=j=>new V().fromBufferAttribute(position,index.getX(j)).applyMatrix4(mesh.matrixWorld)
 let sum=0
 for(let i=0;i<index.count;i+=3)sum+=new T.Triangle(vertex(i),vertex(i+1),vertex(i+2)).getArea()
 return sum
}
try{
 for(const v of [[0,0,0,0],[0,2,0,8],[1,2,2,4],[2,3,2,8],[3,1,0,0],[3,2,1,2],[1,1,2,3],[3,0,2,0]]){
  const {root,update,duration}=floating.create(v),get=name=>root.getObjectByName(name)
  try{
   root.updateMatrixWorld(true)
   const frame=get('槽架'),base=bounds(get('槽底围框')),rim=bounds(get('槽口围框'))
   for(const name of ['前槽壁','后槽壁']){
    const pane=bounds(get(name))
    contact(pane.min.y,base.max.y);contact(pane.max.y,rim.min.y)
   }
   const deck=hit(root,frame,[-.392,0,0],[0,-1,0])
   contact(root.localToWorld(deck).y,base.min.y)
   for(const slot of floating.slots){
    const plate=get(slot.name),rear=bounds(plate.children[0])
    const z=hit(root,frame,[plate.position.x,plate.position.y,2.1],[0,0,-1]).z
    contact(rear.min.z,z*root.scale.z)
    contact(rear.max.z,bounds(plate.children[1]).min.z)
   }
   const surface=get('液面'),hull=get('块体'),line=get('吃水线')
   const check=t=>{
    update(t);root.updateMatrixWorld(true)
    if(!v[0])return
    const y=surface.getWorldPosition(new V()).y
    const exposed=hull&&bounds(hull).max.y>y+1e-7
    const panels=surface.children.filter(o=>o.visible&&o.geometry.type==='ShapeGeometry')
    const displaced=exposed?(2+v[2])*2:0
    contact(panels.reduce((n,o)=>n+area(o),0)/root.scale.x**2,6.2*3.2-displaced)
    if(hull){
     const body=bounds(hull),label=bounds(get('体积铭牌'))
     assert(label.max.y<body.max.y)
     contact(label.min.y,body.max.y-.004*root.scale.y)
     if(line.visible){
      const strip=bounds(line)
      contact(strip.getCenter(new V()).y,y)
      assert(strip.max.y<body.max.y+1e-6&&strip.min.y>body.min.y-1e-6)
      assert.equal(line.children.length,1)
     }
    }
    stats.waterFrames++
   }
   for(let j=0;j<=24;j++)check(duration*j/24)
   if(line.visible){
    let a=0,b=duration
    for(let j=0;j<30;j++){
     const m=(a+b)/2
     update(m)
     if(line.visible)b=m
     else a=m
    }
    check(a-.0001);check(b+.0001)
    stats.emergences++
   }
  }finally{dispose(root)}
 }

 for(let c=0;c<4;c++)for(const [b,o,w] of [[1,2,0],[4,2,6],[4,0,6]]){
  const {root,update,duration,stops}=pressing.create([b,o,c,w,3,0])
  try{
   const get=name=>root.getObjectByName(name)
   update(duration);root.updateMatrixWorld(true)
   const carrier=get('载物台').children.find(o=>!o.name&&o.geometry.type==='BoxGeometry')
   const plate=bounds(get('承重板')),tray=bounds(carrier)
   contact(tray.max.y,plate.min.y)
   for(const x of [-1,1])for(const z of [-1,1]){
    const p=tray.getCenter(new V())
    const support=hit(root,get('底架'),[p.x+x*1.501,0,p.z+z*.836],[0,-1,0])
    contact(support.y,tray.min.y)
   }
   const block=get('方块'),bare=block.geometry.attributes.position
   const footY=Math.min(...Array.from({length:bare.count},(_,j)=>new V().fromBufferAttribute(bare,j).applyMatrix4(block.matrixWorld).y))
   for(let i=0;i<[1,2,4,4][c];i++){
    if(c){
     const pad=bounds(get('支脚'+i))
     contact(pad.min.y,plate.max.y);contact(pad.max.y,footY)
    }else contact(footY,plate.max.y)
    stats.contacts++
   }
   const track=get('砝码滑轨'),rail=bounds(track.children[0])
   for(const [i,p] of stops.entries()){
    const key=get('质量档'+i)
    const button=bounds(key.children[0]),mark=bounds(key.children[1])
    contact(mark.max.y,rail.min.y);contact(mark.min.y,button.max.y)
    contact(mark.getCenter(new V()).x,p.x)
    stats.stops++
   }
   const lamp=hit(root,track,[1.725,track.position.y-.107,2],[0,0,-1])
   assert(lamp.x-.034>bounds(get('质量档6')).max.x)
   const dial=get('压强表')
   const flag=bounds(get('限值红标'))
   contact(flag.min.z,dial.getWorldPosition(new V()).z+.162)
   assert(flag.max.z<bounds(get('压强表针')).min.z)
   for(const name of ['高度尺','压力尺','压强表']){
    const sheet=get(name).children.filter(o=>o.material?.map)
    assert.equal(sheet.length,1)
    const {uv}=sheet[0].geometry.attributes
    assert(uv.count>=24&&uv.array.every(n=>n>=0&&n<=1))
    stats.labels+=uv.count/4
   }
  }finally{dispose(root)}
 }
 assert.equal(stats.emergences,3)
 console.log(stats)
}finally{if(original)globalThis.document=original;else delete globalThis.document}
