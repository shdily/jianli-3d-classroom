import assert from 'node:assert/strict'
import * as T from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {atelierModels} from '../src/atelier-models.js'
import {studyParts} from '../src/lesson-parts.js'

const v=(...p)=>new T.Vector3(...p),up=v(0,1,0),down=v(0,-1,0)
const box=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<5e-7,a+' ≠ '+b)
const ray=new T.Raycaster()
ray.layers.enableAll()
function hit(o,p,d){
 ray.set(p,d)
 return ray.intersectObject(o,false)[0]?.point
}
function vertices(o){
 const p=o.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>v().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
}
function volume(o){
 const pts=vertices(o),idx=o.geometry.index,at=i=>pts[idx?idx.getX(i):i]
 let sum=0
 for(let i=0;i<(idx?.count??pts.length);i+=3)sum+=at(i).dot(v().crossVectors(at(i+1),at(i+2)))
 return Math.abs(sum)/6
}
let frames=0,volumeError=0,seatError=0,jetError=0,guideClearance=Infinity
function inspect(id,values,step,check){
 const k=makeKit()
 k.glow=(p,c,r,g)=>k.group(p,g)
 try{
  atelierModels[id](k,values,step)
  const pose=t=>{
   k.ticks.forEach(fn=>fn(t))
   k.root.updateMatrixWorld(true)
   frames++
  }
  pose(0)
  const parts=studyParts(k,{id})
  assert(parts.every(p=>p.note&&/[一-龥]/.test(p.name)))
  check(n=>parts.find(p=>p.name===n).nodes,pose,k)
 }finally{dispose(k.root)}
}
for(const w of [40,50,60])for(const amount of [10,15,20,25]){
 inspect('displacement',[w,amount],amount/5-2,(part,pose)=>{
  const [before]=part('起初的水位'),[after]=part('放入后的水位'),[stone]=part('小石块')
  const displaced=volume(after)-volume(before),unit=volume(before)/w
  volumeError=Math.max(volumeError,Math.abs(displaced-volume(stone))/unit)
  assert(box(stone).max.y<box(after).max.y)
  const axis=after.getWorldPosition(v()),floor=box(after).min.y
  // The stone has a bearing patch around its axis, not a single low vertex.
  for(const dx of [-.04,.04])for(const z of [-.04,.04]){
   near(hit(stone,v(axis.x+dx,floor-.1,z),up).y,floor)
  }
  for(const [i,water] of [before,after].entries()){
   const [wall,lip]=part('透明筒壁').slice(2*i,2*i+2)
   const top=box(wall).max.y,rim=vertices(lip)
   const edge=vertices(wall).filter(p=>Math.abs(p.y-top)<1e-6)
   for(const p of edge)assert(rim.some(q=>q.distanceTo(p)<1e-6))
   const center=water.getWorldPosition(v())
   for(const p of vertices(water)){
    const d=p.clone().sub(center).setY(0)
    if(d.length()<.01)continue
    const radius=d.length()
    assert(hit(wall,center,d.normalize()).distanceTo(center)>radius)
   }
  }
  const [rail]=part('液面差标尺'),[lo]=part('放入前水位线'),[hi]=part('放入后水位线')
  near(box(rail).min.y,box(lo).max.y)
  near(box(rail).max.y,box(hi).min.y)
  for(const t of [0,.23,.5,.91,1,0]){
   pose(t)
   const guide=box(part('上升引导点')[0])
   near(guide.getCenter(v()).y,box(before).max.y+amount*.03*t)
   guideClearance=Math.min(guideClearance,guide.min.z-box(rail).max.z)
  }
 })
}
for(const a of [10,20,30,40])for(const b of [10,20,30,40]){
 inspect('watershed',[a,b],b/10-1,(part,pose,k)=>{
  const [water]=part('池中蓄水'),[stream]=part('入池水流'),mouth=part('入水管').at(-1)
  const floor=box(part('水池底座')[1]).max.y,top=box(part('满水池沿')[0]).min.y
  const marks=part('水量刻度')
  near(box(marks[0]).min.y,floor)
  near(box(marks.at(-1)).max.y,top)
  near(box(part('半池基准线')[0]).getCenter(v()).y,box(water).max.y)
  near(box(part('出水管')[0]).min.x,box(water).max.x)
  for(const i of [0,1]){
   const [body]=part(i?'出水阀门':'入水阀门'),[wheel]=part(i?'出水手轮':'入水手轮')
   const [seat,stem]=part('阀杆和支座').slice(i*2,i*2+2)
   assert.equal(k.controls.get(wheel.parent).index,i)
   near(box(seat).max.y,box(stem).min.y)
   near(box(stem).max.y,box(wheel).min.y)
   const center=body.getWorldPosition(v())
   for(let j=0;j<8;j++){
    const angle=Math.PI*j/4
    const p=center.clone().add(v(.18*Math.cos(angle),1,.18*Math.sin(angle)))
    assert.equal(!!hit(wheel,p,down),j%2===0,'四根轮辐之间应透空')
   }
   for(const x of [-.07,0,.07])for(let j=-5;j<=5;j++){
    const p=center.clone().add(v(x,0,.017*j))
    const q=hit(seat,p,up),r=hit(body,p.addScaledVector(up,.3),down)
    seatError=Math.max(seatError,q.distanceTo(r))
   }
   const gasket=part('穿墙密封圈')[2*i],wall=part('竖直池壁')[2*i+1],pipe=part(i?'出水管':'入水管')[0]
   const axis=gasket.getWorldPosition(v())
   for(let j=0;j<48;j++){
    const angle=(j+.5)*Math.PI/24,d=v(0,Math.cos(angle),Math.sin(angle))
    const p=axis.clone().addScaledVector(d,.25),reverse=d.clone().negate()
    near(hit(wall,axis,d).distanceTo(hit(gasket,p,reverse)),0)
    near(hit(pipe,p,reverse).distanceTo(hit(gasket,axis,d)),0)
   }
  }
  const rim=vertices(mouth),start=box(mouth).min.y
  const streamEdge=vertices(stream).filter(p=>Math.abs(p.y-start)<1e-6)
  assert(streamEdge.length>=48)
  for(const p of streamEdge){
   jetError=Math.max(jetError,Math.min(...rim.map(q=>q.distanceTo(p))))
  }
  const arrows=Math.max(...part('水流方向箭头').map(o=>box(o).max.z))
  for(const t of [0,.1,.38,.5,.68,.91,1,.27,0]){
   pose(t)
   near(box(stream).max.y,start)
   near(box(stream).min.y,box(water).max.y)
   near(box(water).max.y,floor+.024*(50+(a-b)*t))
   for(const p of part('进出水量光点'))guideClearance=Math.min(guideClearance,box(p).min.z-arrows)
  }
 })
}
assert(volumeError<1e-5&&seatError<1e-6&&jetError<1e-6&&guideClearance>.01)
console.log('displacement · watershed',{frames,volumeError,seatError,jetError,guideClearance})
