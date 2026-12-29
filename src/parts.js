// Selection, local-axis displacement and inspection are independent of the
// lesson animation. Restore transforms before each kinematic frame to avoid drift.
import * as T from 'three'
import {visibleLineage,inherited} from './museum.js'
import {assemblyFrame} from './bench-framing.js'
import {surfaceAnchor} from './part-anchor.js'
const vec=a=>new T.Vector3(...a)
const dirty=object=>{
 object.instanceMatrix.needsUpdate=true
 object.boundingSphere=null;object.boundingBox=null
}
const kindOf=(name,kind)=>{
 if(kind&&kind!=='piece')return kind
 if(/(?:螺栓|螺钉|紧固螺丝|螺丝钉)$/.test(name))return 'bolt'
 if(/(?:平垫圈|垫片|垫圈)$/.test(name))return 'washer'
 if(/螺母/.test(name))return 'nut'
 return 'piece'
}
function baseMatrix(part){
 const {node,index}=part
 node.updateWorldMatrix(true,false)
 const matrix=node.matrixWorld.clone()
 if(index>=0){
  const instance=new T.Matrix4()
  node.getMatrixAt(index,instance);matrix.multiply(instance)
 }
 return matrix
}
export function bounds(part){
 const {node,index}=part
 if(index<0){
  node.updateWorldMatrix(true,true)
  return new T.Box3().setFromObject(node)
 }
 const g=node.geometry
 if(!g.boundingBox)g.computeBoundingBox()
 return g.boundingBox.clone().applyMatrix4(baseMatrix(part))
}
const pointOf=p=>bounds(p).getCenter(new T.Vector3())
function localAxis(p){
 const direction=vec(p.outward)
 if(!direction.lengthSq())direction.set(0,0,1)
 if(p.index<0)return direction.normalize()
 const q=new T.Matrix4();p.node.getMatrixAt(p.index,q)
 return direction.transformDirection(q)
}
export function enumerate(root,definitions={}){
 const list=[],map=new Map(),counts=new Map()
 root.traverse(node=>{
  if(!node.userData.part||node.userData.helper)return
  const name=node.userData.part,group=inherited(node,'concept')||'结构件'
  const perInstance=node.isInstancedMesh?node.count:1
  const items=[]
  for(let i=0;i<perInstance;i++){
   const order=(counts.get(name)||0)+1;counts.set(name,order)
   const key=name+'@'+order
   const p={node,name,index:node.isInstancedMesh?i:-1,group,order,key,
    description:node.userData.assemblyNote||definitions[group]||definitions[name]||'观察它在总成中的相对位置。',
    kind:kindOf(name,node.userData.kind),outward:node.userData.outward||[0,0,1],
    code:'P'+String(list.length+1).padStart(3,'0')}
   list.push(p);items.push(p)
  }
  map.set(node,items)
 })
 for(const p of list)p.total=counts.get(p.name)
 const find=hits=>{
  for(const {object,instanceId} of hits){
   if(inherited(object,'helper'))continue
   for(let n=object;n;n=n.parent){
    if(map.has(n))return map.get(n)[n===object?instanceId??0:0]
   }
   const concept=inherited(object,'concept')
   const related=concept&&list.find(p=>p.group===concept&&p.kind==='piece'&&visibleLineage(p.node))
   if(related)return related
  }
 }
 return {list,find}
}
// Clone the chosen object without cloning shared GPU materials. Only the new
// instanced buffers and the temporary highlight materials belong to this view.
function replica(part,isolated){
 const {node,index}=part
 const copy=index>=0?new T.Mesh(node.geometry,node.material):node.clone(true)
 const created=new Set()
 copy.visible=true;copy.matrixAutoUpdate=false
 const mats=new Map()
 copy.traverse(o=>{
  if(o.userData.batchSource)o.layers.set(0)
  if(o.isSprite||o.userData.helper){o.visible=false;return}
  if(o.isInstancedMesh)created.add(o)
  if(!o.material)return
  const decorate=m=>{
   if(!mats.has(m)){
    const color=isolated?null:new T.Color('#09a3f7')
    const out=isolated?m.clone():new T.MeshBasicMaterial({color,opacity:.37,transparent:true,side:T.DoubleSide,depthTest:false,depthWrite:false,toneMapped:false})
    if(isolated&&index>=0&&node.instanceColor){const tint=new T.Color();node.getColorAt(index,tint);out.color?.multiply(tint)}
    mats.set(m,out);created.add(out)
   }
   return mats.get(m)
  }
  o.material=Array.isArray(o.material)?o.material.map(decorate):decorate(o.material)
  o.renderOrder=isolated?o.renderOrder:800
 })
 // A selected housing can stay still while a shaft turns inside it.
 // Keep the cloned tree for its highlight materials, but read the real
 // local transforms after each animation and disassembly update.
 const links=[]
 function link(source,target){
  for(let i=0;i<source.children.length;i++){
   const a=source.children[i],b=target.children[i]
   if(a.isSprite||a.userData.helper)continue
   b.matrixAutoUpdate=false
   links.push({a,b,version:a.instanceMatrix?.version})
   link(a,b)
  }
 }
 if(index<0)link(node,copy)
 function sync(){
  copy.matrix.copy(baseMatrix(part));copy.matrixWorldNeedsUpdate=true
  for(const pair of links){
   const {a,b}=pair
   b.visible=a.visible
   b.matrix.copy(a.matrix)
   if(a.isInstancedMesh&&(pair.version!==a.instanceMatrix.version||a.count!==b.count)){
    b.count=a.count
    b.instanceMatrix.array.set(a.instanceMatrix.array)
    dirty(b)
    pair.version=a.instanceMatrix.version
   }
  }
 }
 return {copy,sync,dispose:()=>{copy.removeFromParent();for(const it of created)it.dispose()}}
}
export class Workbench{
 constructor(view){
  this.view=view
  this.frameHeight=assemblyFrame(view)
  const {list,find}=enumerate(view.k.root,view.config.parts)
  this.list=list;this.find=find
  this.moves=new Map();this.undo=[]
  this.center=new T.Vector3();this.box=new T.Box3()
  this.unit=Math.max(view.config.height,view.config.width*.68)
  this.path=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),
   new T.LineDashedMaterial({color:0x176ddd,dashSize:.052,gapSize:.031,depthTest:false,depthWrite:false,transparent:true,opacity:.92}))
  this.path.frustumCulled=false;this.path.visible=false;this.path.renderOrder=900;view.scene.add(this.path)
 }
 choose(part,isolated=false){
  this.view.k.root.visible=true
  this.overlay?.dispose()
  this.overlay=null;this.selected=part;this.isolated=!!part&&isolated
  if(part){
   const overlay=this.overlay=replica(part,this.isolated)
   this.view.scene.add(overlay.copy)
   this.view.k.root.visible=!this.isolated
  }
  this.refresh()
 }
 restore(){
  for(const [p,t] of this.undo){
   if(p.index>=0){p.node.setMatrixAt(p.index,t);dirty(p.node)}
   else p.node.position.copy(t)
  }
  this.undo.length=0
 }
 apply(){
  const selected=this.selected
  const anchor=selected&&this.moves.has(selected)?pointOf(selected):null
  for(const [p,value] of this.moves){
   const {node,index}=p
   const axis=localAxis(p)
   const parent=index>=0?node:node.parent
   parent.updateWorldMatrix(true,false)
   // Convert world travel to the coordinate system of the animated parent.
   const scale=axis.clone().applyMatrix3(new T.Matrix3().setFromMatrix4(parent.matrixWorld)).length()
   const distance=this.unit*(p.kind==='bolt'?.262:p.kind==='washer'?.16:p.kind==='nut'?.19:.224)
   const shift=axis.multiplyScalar(value*distance/Math.max(scale,1e-5))
   if(index<0){
    this.undo.push([p,node.position.clone()]);node.position.add(shift)
   }else{
    const mat=new T.Matrix4();node.getMatrixAt(index,mat)
    this.undo.push([p,mat.clone()])
    const v=mat.elements;v[12]+=shift.x;v[13]+=shift.y;v[14]+=shift.z
    node.setMatrixAt(index,mat);dirty(node)
   }
  }
  this.anchor=anchor
  this.refresh()
 }
 refresh(){
  const p=this.selected
  this.path.visible=false
  if(!p)return
  // bounds updates the full subtree before the overlay reads its pose.
  this.box.copy(bounds(p))
  this.overlay.sync()
  this.box.getCenter(this.center)
  if(!this.isolated&&this.anchor&&this.moves.has(p)){
   const pos=this.path.geometry.attributes.position
   pos.setXYZ(0,...this.anchor.toArray());pos.setXYZ(1,...this.center.toArray());pos.needsUpdate=true
   this.path.computeLineDistances();this.path.visible=true
  }
 }
 focus(){
  const {view,overlay}=this
  const zoom=view.scale/this.fitScale
  view.focus.copy(this.center)
  if(!this.isolated||!(zoom>1))return
  const {copy}=overlay
  if(!overlay.anchor){
   const meshes=[]
   copy.updateWorldMatrix(true,true)
   copy.traverseVisible(o=>{
    if(o.isMesh&&o.layers.isEnabled(0)&&o.geometry.drawRange.count&&
     [].concat(o.material).some(m=>m.visible&&m.opacity>0))meshes.push(o)
   })
   // Keep the target in part space so that a moved bearing or crown
   // carries the focus with it. Orbiting must not change the chosen side.
   overlay.anchor=surfaceAnchor(meshes,null,this.center).applyMatrix4(copy.matrix.clone().invert())
  }
  view.focus.copy(overlay.anchor).applyMatrix4(copy.matrix).lerp(this.center,1/(zoom*zoom))
 }
 fit({orient=true,keepZoom=false}={}){
  const {view,selected:p}=this
  if(!p)return
  const zoom=keepZoom&&this.fitScale?view.scale/this.fitScale:1
  const [w,h]=view.dimensions
  const height=Math.max(view.config.height,view.config.width*h/w)*1.068
  const diameter=Math.max(.0001,this.box.getSize(new T.Vector3()).length())
  this.fitScale=T.MathUtils.clamp(height*Math.min(1,w/h)*.84/diameter,.43,600)
  view.scale=this.isolated?this.fitScale*zoom:Math.max(1,Math.min(2.43,this.fitScale*.83))
  this.focus()
  if(orient&&this.isolated&&p.kind!=='piece'){
   const axis=localAxis(p)
   const node=p.index<0?p.node.parent:p.node
   axis.transformDirection(node.matrixWorld)
   view.yaw=Math.atan2(axis.x,axis.z)+.89
   view.pitch=T.MathUtils.clamp(Math.asin(axis.y)*.46+.33,-1.38,1.38)
  }
 }
 clear(){
  this.restore();this.moves.clear();this.choose(null);this.path.removeFromParent()
  this.path.geometry.dispose();this.path.material.dispose()
 }
}

