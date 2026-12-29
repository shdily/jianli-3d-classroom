import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {cosmosModels} from '../src/cosmos-models.js'
import {makeKit,dispose} from '../src/primitives.js'
import {studyParts} from '../src/lesson-parts.js'

const ray=new Raycaster(),right=new Vector3(1,0,0),up=new Vector3(0,1,0)
ray.layers.enableAll()
const hit=(mesh,p,d)=>{
 ray.set(p,d)
 const face=ray.intersectObject(mesh,false)[0]
 assert(face,'缺少接合面 '+p.toArray())
 return face.point
}
// Exclude attached children, in particular the tail on the card back.
function bounds(o,local){
 const m=o.matrixWorld.clone()
 if(local)m.premultiply(local.matrixWorld.clone().invert())
 return new Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(m)
}
function vertex(o,i){
 return new Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld)
}
let frames=0,scenes=0,slotMin=Infinity,slotMax=0
const errors={}
function seat(id,delta){
 errors[id]=Math.max(errors[id]??0,Math.abs(delta))
 assert(Math.abs(delta)<3e-7,id+' '+delta)
}
function inspect(id,args,step,verify){
 const k=makeKit()
 try{
  cosmosModels[id](k,args,step)
  const p=Object.fromEntries(studyParts(k,{id}).map(({name,note,nodes})=>{
   assert(note&&nodes.length&&/[一-龥]/.test(name))
   return [name,nodes]
  }))
  const tick=t=>{
   k.ticks.forEach(f=>f(t));k.flush?.();k.root.updateMatrixWorld(true)
   frames++
  }
  verify(k,p,tick,...args)
  scenes++
 }finally{dispose(k.root)}
}
function records(k,p,tick,w,n){
 const [board,beam]=p.原始像素行,[rail,left,,rightPost]=p.编码记录行
 const [slide]=p.扫描滑座
 for(const post of [left,rightPost]){
  seat('post',bounds(post).max.y-bounds(board).min.y)
  seat('post',bounds(post).min.y-bounds(rail).max.y)
 }
 for(const pixel of p.索引色像素)seat('pixel',bounds(pixel).min.z-bounds(board).max.z)
 for(const [j,line] of p.游程对应线.entries()){
  const a=bounds(p.同色段压条[j]),b=bounds(p.记录卡接线座[j])
  const {radialSegments:r}=line.geometry.parameters
  for(let i=0;i<=r;i++){
   seat('wire',vertex(line,i).y-a.min.y)
   seat('wire',vertex(line,line.geometry.attributes.position.count-1-i).y-b.max.y)
  }
 }
 // Sample both sides of each selection change, then rewind.
 for(const t of [0,...Array.from({length:n},(_,i)=>[(i+1)/n-1e-6,(i+1)/n]).flat(),.31,0]){
  tick(t)
  seat('slide',bounds(slide).min.z-bounds(beam).max.z)
  for(const [j,card] of p.游程记录卡.entries()){
   const tail=p.记录卡滑块[j],face=bounds(card),rear=bounds(tail),count=bounds(p.游程长度牌[j])
   seat('slider',rear.max.z-face.min.z)
   seat('plate',count.min.z-face.max.z)
   seat('plate',bounds(p.颜色索引牌[j]).min.z-face.max.z)
   seat('socket',bounds(p.记录卡接线座[j]).min.z-face.max.z)
   for(let i=0;i<w;i++)seat('pip',bounds(p.游程计数点[j*w+i]).min.z-count.max.z)
   assert(rear.min.z>bounds(p.卡槽背板[0]).max.z)
   const active=j===Math.min(n-1,Math.floor(t*n))
   seat('travel',face.min.z-bounds(rail).max.z-(active?.178:0))
   // From inside the aperture find all four walls and the opposed faces
   // on the sliding block. A solid board fails these rays.
   const o=rear.getCenter(new Vector3()).setZ(-.165)
   for(const v of [right,up])for(const sign of [-1,1]){
    const d=v.clone().multiplyScalar(sign),wall=hit(rail,o,d)
    const side=hit(tail,o.clone().addScaledVector(d,.5),d.clone().negate())
    const gap=wall.sub(side).dot(d)
    slotMin=Math.min(slotMin,gap);slotMax=Math.max(slotMax,gap)
    assert(Math.abs(gap-.008)<3e-7)
   }
  }
 }
}
function voxels(k,p,tick,n,l,bits){
 const [base,deck,arm]=p.切片堆叠底座,[body]=p.单格位数面板,panel=body.parent
 const face=bounds(body,panel),cover=bounds(p.位灯后盖[0],panel)
 seat('deck',bounds(base).max.y-bounds(deck).min.y)
 // Probe both edges of the slanted end. Axis-aligned bounds overlap
 // even when the tip penetrates the rotated panel.
 for(let i=0;i<arm.geometry.attributes.position.count;i++){
  const a=vertex(arm,i)
  const left=arm.geometry.attributes.position.getX(i)===0
  const d=right.clone().multiplyScalar(left?-1:1)
  const surface=hit(left?base:body,a.clone().addScaledVector(d,-.1),d)
  seat('arm',a.x-surface.x)
 }
 seat('cover',face.min.z-cover.max.z)
 const lamps=[...p.首字节位灯,...p.扩展字节位灯]
 assert.equal(lamps.filter(o=>o.material.color.getHex()!==0x35546d).length,bits)
 for(const o of [...lamps,...p.位灯分栏线])seat('lamp',bounds(o,panel).min.z-face.max.z)
 const local=new Matrix4()
 for(const [j,dots] of p.层号圆点.entries()){
  assert.equal(dots.count,j+1)
  const tag=bounds(dots.parent,dots.parent)
  for(let i=0;i<dots.count;i++){
   dots.getMatrixAt(i,local)
   const mark=new Box3().setFromBufferAttribute(dots.geometry.attributes.position).applyMatrix4(local)
   seat('dot',mark.min.z-tag.max.z)
  }
 }
 for(const t of [0,.29,.5,.8,1,0]){
  tick(t)
  let top=-Infinity
  for(const tray of p.透明切片托板){
   const a=bounds(tray)
   assert(a.min.y-top>.0379)
   const cells=tray.parent.children.filter(o=>o.name.startsWith('voxel-'))
   assert.equal(cells.length,n*n)
   for(const cell of cells)seat('tray',bounds(cell).min.y-a.max.y)
   top=bounds(cells[0]).max.y
  }
 }
}
for(let w=1;w<=6;w++)for(let n=2;n<=6;n++)inspect('runlength',[w,n],3,records)
for(const step of [0,3])for(let n=3;n<=6;n++)for(let l=2;l<=6;l++){
 for(const bits of [8,16])inspect('voxels',[n,l,bits],step,voxels)
}
console.log({scenes,frames,slotMin,slotMax,errors})
