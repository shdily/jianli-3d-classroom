import assert from 'node:assert/strict'
import * as T from 'three'
import {geometryCanvas} from '../scripts/parts.mjs'
import {dispose} from '../src/primitives.js'
import {lab} from '../src/free/hoist.js'

const restore=geometryCanvas(),box=o=>new T.Box3().setFromObject(o,true)
const at=o=>o.getWorldPosition(new T.Vector3())
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
let frames=0,play=Infinity,gripGap=Infinity,deckGap=Infinity
function inspect(values){
 const {root,update,duration}=lab.create(values)
 const get=name=>root.getObjectByName(name)
 const probe=(origin,direction,part=root)=>{
  const hit=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction)).intersectObject(part,true)[0]
  assert.ok(hit,'No supporting surface at '+origin)
  return hit.point
 }
 root.updateMatrixWorld(true)
 // Inspect the actual merged rear covers, not a count of decorations.
 for(const s of [-1,1]){
  near(probe([s*2.59,.44,-1],[0,0,1]).z,-.359)
  near(probe([s*2.59,-1.012,-1],[0,0,1]).z,-.311)
 }
 if(!duration){dispose(root);return}
 const [route,load]=values,sign=route===2?-1:1
 const grip=get('手柄'),cargo=get('货箱'),floor=box(get('底座台面')).max.y
 const wheels=['定轮','动轮'].filter(key=>get(key+'轮盘'))
 for(const t of [...Array.from({length:33},(_,i)=>i/32),.347,0]){
  update(t*duration);root.updateMatrixWorld(true);frames++
  const body=box(cargo),handle=box(grip)
  near(body.max.y,box(get('承重板')).min.y)
  deckGap=Math.min(deckGap,body.min.y-floor)
  if(load){
   const c=at(cargo)
   for(const s of [-1,1]){
    const x=c.x+s*.264
    near(probe([x,c.y-.25,0],[0,1,0],cargo).y,c.y-.193)
    for(const d of [-1,1])near(probe([x,c.y,d*.3],[0,0,-d],cargo).z,d*.245)
   }
  }
  const stop=get(route===1?'吊架绳头':'绳锚'),a=at(stop),g=at(grip)
  a.y+=(route===1?1:-1)*(stop.geometry.parameters.height/2+.027)
  g.y+=sign*(.1315+.027)
  for(const p of [a,g])near(probe([p.x+.12,p.y,0],[-1,0,0]).x,p.x+.049)
  for(const key of wheels){
   const c=at(get(key+'轮盘')),hub=box(get(key+'轴套'))
   const radius=get(key+'轮轴').geometry.parameters.radiusTop
   // Rays start in the running clearance and hit each fixed thrust face.
   for(const s of [-1,1]){
    const p=probe([c.x+.087,c.y,s*.068],[0,0,s])
    const gap=s*(p.z-(s>0?hub.max.z:hub.min.z))
    near(gap,.003);play=Math.min(play,gap)
    const bore=probe([c.x+radius+.0005,c.y,s*.078],[1,0,0]).x-c.x
    near(bore,.074)
    assert.ok(radius<bore*Math.cos(Math.PI/32))
   }
   const dy=Math.max(0,c.y-handle.max.y,handle.min.y-c.y)
   const dx=Math.max(0,c.x-handle.max.x,handle.min.x-c.x)
   gripGap=Math.min(gripGap,Math.hypot(dx,dy)-.52)
   const bracket=box(get(key+'轴架'))
   near(bracket.max.x-bracket.min.x,.488)
  }
 }
 dispose(root)
}
try{
 inspect([0,0,0,0,0])
 for(const r of [1,2,3])for(const g of [0,5])inspect([r,g,2,2,g?2:0])
 assert.ok(deckGap>.13&&gripGap>.005)
 console.log({frames,play,gripGap,deckGap})
}finally{restore()}
