// node tests/fit23-cylinder.mjs
import assert from 'node:assert/strict'
import {Box3,Line3,Matrix4,Vector3} from 'three'
import {makeKit,dispose} from '../src/primitives.js'
import {mathModels} from '../src/math-models.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const bounds=o=>new Box3().setFromObject(o,true)
const point=(o,i)=>new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
const centre=o=>new Vector3().setFromMatrixPosition(o.matrixWorld)
function extent(o,i){
 const m=new Matrix4()
 o.getMatrixAt(i,m)
 return new Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(m.premultiply(o.matrixWorld))
}
let frames=0,scaleError=0,strokeError=0,cursorGap=Infinity,dashGap=Infinity,joinError=0
function inspect(id,v,step,check){
 const k=makeKit(),nodes=[]
 mathModels[id](k,v,step)
 k.root.traverse(o=>nodes.push(o))
 const part=name=>nodes.find(o=>o.userData.assembly?.name===name)
 for(const t of [0,.25,.5,.725,.75,.99,1,.5,0]){
  k.ticks.forEach(f=>f(t));k.root.updateMatrixWorld(true)
  check(k,nodes,part,t);frames++
 }
 dispose(k.root)
}
for(const v of [[1,1],[1,12],[8,1],[8,12],[3,5]])for(let step=0;step<4;step++){
 inspect('cylinder',v,step,(k,nodes,part)=>{
  const top=k.root.getObjectByName('top-plane'),ruler=part('圆柱高度尺')
  const cursor=top.getObjectByName('测量光标')
  if(cursor){
   const grip=top.children.find(o=>o.isGroup&&o!==cursor)
   cursorGap=Math.min(cursorGap,bounds(cursor).min.y-bounds(grip).max.y)
  }
  const pointer=k.root.children.find(o=>o.name==='测量光标')
  if(pointer)cursorGap=Math.min(cursorGap,bounds(pointer).min.z-bounds(ruler).max.z)
  if(step<2||v[1]===1)return
  const layers=nodes.filter(o=>o.name==='centimetre-layer')
  const bars=ruler.getObjectByName('layer-ruler'),ticks=ruler.getObjectByName('layer-stops')
  let length=0,prev
  for(const [i,layer] of layers.entries()){
   const slab=bounds(layer.children[0]),bar=extent(bars,2*i)
   for(const [j,end] of ['min','max'].entries()){
    const y=slab[end].y,tick=extent(ticks,2*i+j).getCenter(new Vector3())
    scaleError=Math.max(scaleError,Math.abs(bar[end].y-y),Math.abs(tick.y-y))
   }
   if(i){
    const gap=extent(bars,2*i-1)
    near(gap.min.y,prev);near(gap.max.y,slab.min.y)
    assert(gap.max.x-gap.min.x<bar.max.x-bar.min.x)
   }
   length+=bar.max.y-bar.min.y;prev=slab.max.y
  }
  near(length,layers.length*layers[0].children[0].userData.lengthPerUnit)
 })
 inspect('cone',v,step,(k,nodes,part)=>{
  const slice=part('平行截面圆周'),rim=slice.children.find(o=>o.geometry.type==='TorusGeometry')
  const disk=slice.children.find(o=>o.geometry.type==='CircleGeometry')
  const radius=bounds(disk).max.x,y=centre(disk).y
  // Measure the circular cross-section of the stroke, including at the apex end.
  for(let i=0;i<rim.geometry.attributes.position.count;i++){
   const p=point(rim,i),d=Math.hypot(Math.hypot(p.x,p.z)-radius,p.y-y)
   strokeError=Math.max(strokeError,Math.abs(d-rim.geometry.parameters.tube))
  }
  if(!step)return
  const grip=part('圆锥底面').children.find(o=>o.isGroup)
  const dashes=nodes.find(o=>o.isLineSegments&&o.userData.assembly?.name==='同底等高的圆柱')
  const p=centre(grip),size=bounds(grip).getSize(new Vector3()).x/2
  for(let i=0;i<dashes.geometry.attributes.position.count;i+=2){
   const dash=new Line3(point(dashes,i),point(dashes,i+1))
   dashGap=Math.min(dashGap,p.distanceTo(dash.closestPointToPoint(p,true,new Vector3()))-size)
  }
 })
}
for(let n=8;n<=64;n+=8)for(let step=0;step<4;step++){
 inspect('circle',[3,n],step,(k,nodes,part)=>{
  const handle=part('半径调节钮'),[knob,trim]=handle.children,rod=part('半径标线')
  const seat=handle.parent.children[0],cursor=k.root.getObjectByName('测量光标')
  near(bounds(knob).min.y,bounds(seat).max.y)
  near(bounds(trim).min.y,bounds(knob).max.y)
  if(cursor)cursorGap=Math.min(cursorGap,bounds(cursor).min.y-bounds(handle).max.y)
  // Project both meshes onto the moving radius. Their support planes must touch.
  const direction=centre(handle).sub(centre(handle.parent)).setY(0).normalize()
  const projection=o=>Array.from({length:o.geometry.attributes.position.count},(_,i)=>point(o,i).dot(direction))
  joinError=Math.max(joinError,Math.abs(Math.max(...projection(rod))-Math.min(...projection(knob))))
 })
}
assert(cursorGap>.02&&dashGap>.02)
assert(scaleError<1e-6&&strokeError<1e-6&&joinError<1e-6)
console.log('cylinder cone circle',{frames,scaleError,strokeError,cursorGap,dashGap,joinError})
