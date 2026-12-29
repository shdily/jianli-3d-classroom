import assert from 'node:assert/strict'
import * as T from 'three'
import {lab,trace} from '../src/free/bending.js'
import {dispose} from '../src/primitives.js'

// Record the original label sizes and the atlas rectangles. The checks
// below use the final mesh's UVs and positions, not the packing algorithm.
const saved=globalThis.document
globalThis.document={createElement(){
 const cells=[]
 const ctx={fillText(){},drawImage(image,x,y){cells.push({image,x,y})}}
 return {cells,getContext:()=>ctx}
}}
const vec=(...p)=>new T.Vector3(...p),world=o=>o.getWorldPosition(vec())
const bounds=o=>new T.Box3().setFromObject(o,true)
const near=(a,b)=>assert(Math.abs(a-b)<5e-7,a+' ≠ '+b)
let maxRadius=0,seatGap=0,peak=0,picks=0,frames=0

function checkKeys(root,get){
 const print=get('控制台与角度档印字'),atlas=print.material.map.image
 const {position,uv}=print.geometry.attributes
 assert.equal(atlas.cells.length,41)
 assert.equal(position.count,4*atlas.cells.length)
 const centers=atlas.cells.map(({image,x,y},j)=>{
  for(const n of [0,1,2,3]){
   near(uv.getX(4*j+n),(x+(n%2)*image.width)/atlas.width)
   near(uv.getY(4*j+n),1-(y+(n>1?image.height:0))/atlas.height)
  }
  return vec().fromBufferAttribute(position,j*4).lerp(vec().fromBufferAttribute(position,j*4+3),.5)
 })
 for(const [slot,config] of lab.slots.entries())for(const value of config.options.keys()){
  const key=get((slot===2?'角度档':config.name+'键')+value)
  const c=world(key),label=centers.find(p=>Math.hypot(c.x-p.x,c.y-p.y)<5e-7)
  assert(label,key.name+' 缺少印字')
  const ray=new T.Raycaster(c.setZ(3),vec(0,0,-1))
  for(const layer of [0,1]){
   ray.layers.enable(layer)
   const hit=ray.intersectObject(root,true)[0]
   assert.equal(hit.object.parent,key,key.name+' 命中错误')
   assert(label.z>hit.point.z,key.name+' 印字未贴在按键前面')
   picks++
  }
 }
}

function checkSeats(get){
 const panel=get('控制台箱体'),bottom=bounds(panel).min.y
 const feet=panel.parent.children.find(m=>m.geometry?.type==='BufferGeometry'&&Math.abs(bounds(m).max.y-bottom)<1e-6)
 assert(feet,'未找到控制台下方的两只锥座')
 const points=feet.geometry.attributes.position,vertices=new Set()
 for(let i=0;i<points.count;i++){
  const p=vec().fromBufferAttribute(points,i).applyMatrix4(feet.matrixWorld)
  if(Math.abs(p.y-bottom)>1e-6)continue
  const ray=new T.Raycaster(p.clone().add(vec(0,-.02,0)),vec(0,1,0))
  const surface=ray.intersectObject(panel)[0]
  assert(surface,'锥座顶面伸出控制台')
  seatGap=Math.max(seatGap,Math.abs(surface.point.y-p.y))
  vertices.add([p.x.toFixed(5),p.z.toFixed(5)].join())
 }
 assert(vertices.size>=96&&seatGap<5e-7)
}

const cases=lab.slots[2].options.map((_,j)=>[2,0,j,j%2+1,j===5?3:j%2?2:1])
cases.push([0,1,11,2,2],[0,0,0,0,0],[1,0,7,2,3])
try{
 for(const [index,values] of cases.entries()){
  const {root,duration,update}=lab.create(values),get=n=>root.getObjectByName(n)
  const {hit}=trace(values)
  root.updateMatrixWorld(true)
  if(!index){checkSeats(get);checkKeys(root,get)}
  const center=world(get('光学量角盘')),edge=get('分度圈').geometry.parameters.outerRadius
  const lamps=get('探测信号灯').children.filter(o=>o.geometry?.type==='CylinderGeometry')
  assert.equal(lamps.length,2)
  for(const t of [0,.418/3,.43,.85,.98,.995,1,0]){
   update(duration*t)
   root.updateMatrixWorld(true)
   frames++
   let calls=0
   root.traverseVisible(o=>{
    if(!o.geometry||!o.layers.isEnabled(0))return
    calls+=o.material.transparent&&o.material.side===T.DoubleSide&&!o.material.forceSinglePass?2:1
   })
   peak=Math.max(peak,calls)
   for(const lamp of lamps)assert.equal(lamp.material.color.getHex(),hit&&t>=1/3?0xe4f5ff:0x7398b3)
   for(const n of ['反射线','折射线'])for(const end of ['光点','波头']){
    const mesh=get(n+end)
    if(!mesh?.visible)continue
    const points=mesh.geometry.attributes.position
    for(let j=0;j<points.count;j++){
     const p=vec().fromBufferAttribute(points,j).applyMatrix4(mesh.matrixWorld).sub(center)
     maxRadius=Math.max(maxRadius,Math.hypot(p.x,p.y))
    }
    assert(maxRadius<=edge,n+end+' 覆盖分度圈外读数')
    if(t===1)near(mesh.position.x,n==='反射线'&&!values[2]?1.27:1.78)
   }
  }
  dispose(root)
 }
 assert(peak<=115)
 console.log({cases:cases.length,frames,picks,seatGap,maxRadius,peak})
}finally{
 if(saved===undefined)delete globalThis.document
 else globalThis.document=saved
}
