import * as T from 'three'
import {inherited} from './museum.js'

const rest={name:'其余结构',note:'这组保留画面中未单列的结构和辅助图示。合拢后，观察它与各组件的相对位置。'}

// A snapshot owns its instance buffers. Geometry, materials and textures still
// belong to the live model. Never reparent or offset a moving joint to inspect it.
export function assemblies(root,resolve){
 const parts=new Map()
 root.updateWorldMatrix(true,true)
 root.traverseVisible(node=>{
  if(!(node.isMesh||node.isLine||node.isPoints))return
  if(!node.layers.isEnabled(0)&&!(resolve&&node.userData.batchSource))return
  if(![node.material].flat().some(m=>m.visible&&m.opacity>0))return
  const info=resolve?resolve(node):inherited(node,'assembly')||rest
  if(!info)return
  const {name,note}=info
  if(!parts.has(name)){
   const pivot=new T.Group(),body=new T.Group()
   pivot.add(body)
   parts.set(name,{name,note,pivot,body})
  }
  const copy=node.clone(false)
  copy.layers.set(0)
  copy.matrixAutoUpdate=false
  copy.matrix.copy(node.matrixWorld)
  if(copy.isInstancedMesh){
   // A dynamic instance batch may still cache the bounds of an earlier frame.
   copy.boundingBox=null;copy.boundingSphere=null
  }
  parts.get(name).body.add(copy)
 })
 const result=[]
 for(const item of parts.values()){
  const bounds=new T.Box3().setFromObject(item.body)
  item.diameter=bounds.getSize(new T.Vector3()).length()
  if(!(item.diameter>1e-7))continue
  bounds.getCenter(item.body.position).negate()
  result.push(item)
 }
 return result.sort((a,b)=>Number(a.name===rest.name)-Number(b.name===rest.name))
}

// The same CSS-pixel cells drive drawing, caption placement and pointer picking.
// Fit each assembly's enclosing sphere above its caption, for any orbit angle.
export function partition(count,width,height,captionHeight){
 const base=height<300?26:32
 let cols=1,score=-Infinity,foot=base
 for(let c=1;c<=count;c++){
  const rows=Math.ceil(count/c)
  const balance=.8+.2*count/(rows*c)
  // Measuring wrapped text can force a reflow. Skip layouts whose best
  // possible size already loses to a previously measured arrangement.
  if(Math.min(width/c,height/rows-base)*balance<=score)continue
  const needed=captionHeight?Math.max(base,captionHeight(width/c)+4):base
  const size=Math.min(width/c,height/rows-needed)
  const value=size*balance-(needed-base)*.35
  if(value>score){cols=c;score=value;foot=needed}
 }
 const w=width/cols,h=height/Math.ceil(count/cols)
 return Array.from({length:count},(_,i)=>{
  const row=Math.floor(i/cols),length=Math.min(cols,count-row*cols)
  return {x:width/2+(i%cols-(length-1)/2)*w,y:(row+.5)*h,w,h,foot}
 })
}

export class AssemblySheet{
 constructor(root,resolve){
  this.list=assemblies(root,resolve)
  this.layer=new T.Group()
  for(const p of this.list)this.layer.add(p.pivot)
  this.camera=new T.OrthographicCamera()
  this.index=-1;this.time=0
 }
 get selected(){return this.list[this.index]}
 pick(x,y){
  if(this.selected||!this.cells)return -1
  return this.cells.findIndex(c=>Math.abs(x*this.width-c.x)<=c.w/2&&Math.abs(y*this.height-c.y)<=c.h/2)
 }
 arrange([w,h],yaw,pitch,zoom,captionHeight){
  const camera=this.camera,solo=this.selected
  if(w!==this.width||h!==this.height){
   this.width=w;this.height=h
   this.cells=partition(this.list.length,w,h,captionHeight)
   const depth=Math.max(w,h)*4
   Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2,near:.1,far:2*depth})
   camera.position.z=depth;camera.updateProjectionMatrix()
  }
  const turn=yaw+.24*Math.sin(this.time*.86)
  this.list.forEach((item,i)=>{
   const p=item.pivot
   p.visible=!solo||item===solo
   if(!p.visible)return
   const cell=this.cells[i]
   const size=solo?Math.min(w,h)*zoom:Math.min(cell.w,cell.h-cell.foot)
   p.position.set(solo?0:cell.x-w/2,solo?0:h/2-cell.y+cell.foot/2,0)
   p.rotation.set(pitch,-turn,0,'XYZ')
   p.scale.setScalar(.94*size/item.diameter)
  })
 }
 dispose(){
  this.layer.removeFromParent()
  this.layer.traverse(node=>{if(node.isInstancedMesh)node.dispose()})
 }
}
