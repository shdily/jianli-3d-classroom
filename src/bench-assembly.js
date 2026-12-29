import * as T from 'three'
import {inherited} from './museum.js'
import {framePart} from './part-caption.js'

const rest={name:'其余结构',note:'这组保留画面中未单列的结构和辅助图示。合拢后，观察它与各组件的相对位置。'}

// The centre of a ring or a pair of uprights is empty. On the first
// magnification choose a real point near the centre in part coordinates.
// Reuse it through rotation instead of jumping between opposite sides.
function surfaceAnchor({body}){
 const frame=new T.Matrix4(),matrix=new T.Matrix4()
 const triangle=new T.Triangle(),origin=new T.Vector3(),point=new T.Vector3(),anchor=new T.Vector3()
 const solid=body.children.some(o=>o.isMesh)
 const segment=new T.Line3()
 let best=Infinity
 body.updateMatrix()
 for(const mesh of body.children){
  // A guide line through a ring is not part of its rim. A standalone
  // wave or field, however, needs an actual sample to follow.
  if(solid&&!mesh.isMesh)continue
  const {index,attributes,drawRange,groups}=mesh.geometry
  const p=attributes.position,end=Math.min(index?.count??p.count,drawRange.start+drawRange.count)
  frame.multiplyMatrices(body.matrix,mesh.matrix)
  const vertex=(v,j)=>v.fromBufferAttribute(p,index?index.getX(j):j).applyMatrix4(matrix)
  const ranges=Array.isArray(mesh.material)?groups.filter(g=>{
   const m=mesh.material[g.materialIndex]
   return m?.visible&&m.opacity>0
  }):[drawRange]
  for(let n=0;n<(mesh.isInstancedMesh?mesh.count:1);n++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(n,matrix);matrix.premultiply(frame)}
   else matrix.copy(frame)
   for(const range of ranges){
    const stop=Math.min(end,range.start+range.count)
    const stride=mesh.isMesh?3:mesh.isLineSegments?2:1
    for(let j=Math.max(drawRange.start,range.start);j+stride<=stop;j+=stride){
     if(mesh.isMesh){
      vertex(triangle.a,j);vertex(triangle.b,j+1);vertex(triangle.c,j+2)
      if(!triangle.getArea())continue
      triangle.closestPointToPoint(origin,point)
     }else if(mesh.isLine&&j+1<stop){
      vertex(segment.start,j);vertex(segment.end,j+1)
      segment.closestPointToPoint(origin,true,point)
     }else vertex(point,j)
     const d=point.lengthSq()
     if(d<best){best=d;anchor.copy(point)}
     if(!best)return anchor
    }
   }
  }
 }
 return anchor
}

const projectedAnchor=new T.Vector3()

// In an exact side view a sheet, or a pipe seen along its axis, can
// project to lines only. Test the drawn triangles in part coordinates.
// Closed solids usually exit as soon as we see their first facing patch.
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),local=new T.Matrix4()
function edgeOn(mesh,axis){
 const {index,attributes,drawRange}=mesh.geometry
 const p=attributes.position,end=Math.min(index?.count??p.count,drawRange.start+drawRange.count)
 const vertex=(v,i)=>v.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(local)
 let seen=false
 for(let n=0;n<(mesh.isInstancedMesh?mesh.count:1);n++){
  if(mesh.isInstancedMesh){mesh.getMatrixAt(n,local);local.premultiply(mesh.matrix)}
  else local.copy(mesh.matrix)
  for(let i=drawRange.start;i+2<end;i+=3){
   vertex(a,i);vertex(b,i+1);vertex(c,i+2)
   b.sub(a).cross(c.sub(a))
   if(!b.lengthSq())continue
   if(b.getComponent(axis)**2>1e-12*b.lengthSq())return false
   seen=true
  }
 }
 return seen
}

// The gizmo stops just short of the poles. Use the same profile there.
// Only an isolated part needs the extra check. Reuse its line material
// on repeated zooms and restore the original as soon as the orbit changes.
function viewingAxis({x,y}){
 if(Math.abs(Math.cos(x))<.0011)return 1
 if(Math.abs(Math.sin(x))>1e-6)return -1
 if(Math.abs(Math.cos(y))<1e-6)return 0
 return Math.abs(Math.sin(y))<1e-6?2:-1
}
function profile(item,solo,lines){
 const axis=solo?viewingAxis(item.pivot.rotation):-1
 if(axis===(item.profileAxis??-1))return
 item.profiles??=[]
 for(const {mesh,m} of item.profiles[item.profileAxis]??[])mesh.material=m
 item.profileAxis=axis
 if(axis<0)return
 const edges=item.profiles[axis]??=item.body.children.filter(mesh=>
  mesh.isMesh&&!Array.isArray(mesh.material)&&!mesh.material.wireframe&&edgeOn(mesh,axis)
 ).map(mesh=>({mesh,m:mesh.material}))
 for(const {mesh,m} of edges){
  if(!lines.has(m))lines.set(m,new T.MeshBasicMaterial({color:m.color??0x497bac,wireframe:true}))
  mesh.material=lines.get(m)
 }
}

// Trajectories and swept surfaces keep spare vertices for the rest of the
// animation. Bound only this snapshot's drawn range. The shared geometry
// must retain its full bounds for the next frame of the live model.
function snapshotBounds(copy){
 const {index,attributes,drawRange}=copy.geometry
 const p=attributes.position,total=index?.count??p.count
 const {start,count}=drawRange
 if(!start&&count>=total)return
 const local=new T.Box3(),v=new T.Vector3(),end=Math.min(total,start+count)
 for(let i=start;i<end;i++)local.expandByPoint(v.fromBufferAttribute(p,index?index.getX(i):i))
 if(copy.isInstancedMesh){
  const m=new T.Matrix4(),box=new T.Box3()
  copy.boundingBox=new T.Box3()
  for(let i=0;i<copy.count;i++){
   copy.getMatrixAt(i,m)
   copy.boundingBox.union(box.copy(local).applyMatrix4(m))
  }
 }else copy.boundingBox=local
 copy.boundingSphere=copy.boundingBox.getBoundingSphere(new T.Sphere())
}

// A snapshot owns its instance buffers. Geometry, materials and textures still
// belong to the live model. Never reparent or offset a moving joint to inspect it.
export function assemblies(root,resolve){
 const parts=new Map()
 root.updateWorldMatrix(true,true)
 root.traverseVisible(node=>{
  if(!(node.isMesh||node.isLine||node.isPoints))return
  if(!node.geometry.drawRange.count||node.isInstancedMesh&&!node.count)return
  if(!node.layers.isEnabled(0)&&!(resolve&&node.userData.batchSource))return
  if(![node.material].flat().some(m=>m.visible&&m.opacity>0))return
  const info=resolve?resolve(node):inherited(node,'assembly')||rest
  if(!info)return
  const {name,note,readFromBack,faceCamera}=info
  if(!parts.has(name)){
   const pivot=new T.Group(),body=new T.Group()
   pivot.add(body)
   parts.set(name,{name,note,readFromBack,faceCamera,pivot,body})
  }
  const copy=node.clone(false)
  copy.layers.set(0)
  copy.matrixAutoUpdate=false
  copy.matrix.copy(node.matrixWorld)
  if(copy.isInstancedMesh){
   // A dynamic instance batch may still cache the bounds of an earlier frame.
   copy.boundingBox=null;copy.boundingSphere=null
  }
  snapshotBounds(copy)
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
  // Paint and cut faces lose their backing when isolated. Only override
  // the marked snapshots, keeping live materials and shared maps intact.
  this.finishes=new Map()
  if(resolve)this.lines=new Map()
  if(resolve)for(const {body} of this.list)for(const mesh of body.children){
   const m=mesh.material,finish=mesh.userData.detached??m.userData?.detached
   if(!finish||Array.isArray(m))continue
   const key=mesh.userData.detached?mesh:m
   if(!this.finishes.has(key))this.finishes.set(key,Object.assign(m.clone(),finish))
   mesh.material=this.finishes.get(key)
  }
  // A paged view can detach any pivot, including one with GPU buffers.
  this.snapshots=this.list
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
   const depth=Math.max(w,h)*24
   Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2,near:.1,far:2*depth})
   camera.position.z=depth;camera.updateProjectionMatrix()
  }
  const turn=yaw+.24*Math.sin(this.time*.86)
  this.list.forEach((item,i)=>{
   const p=item.pivot
   // A detached rear panel should initially show its markings. Pick the
   // offset just once so subsequent drags can freely reveal both faces.
   if(item.readFromBack)item.offset??=Math.cos(yaw)>0?Math.PI:0
   p.visible=!solo||item===solo
   if(!p.visible)return
   if(item.faceCamera)p.rotation.set(0,0,0)
   else p.rotation.set(pitch,(item.offset??0)-turn,0,'XYZ')
   if(this.lines&&!item.faceCamera)profile(item,solo,this.lines)
   if(solo){
    framePart(item,w,h,zoom)
    if(zoom>1){
     const anchor=item.anchor??=surfaceAnchor(item)
     projectedAnchor.copy(anchor).multiply(p.scale).applyQuaternion(p.quaternion).add(p.position)
     const correction=1-1/(zoom*zoom)
     p.position.x-=correction*projectedAnchor.x
     p.position.y-=correction*projectedAnchor.y
    }
    return
   }
   const cell=this.cells[i],size=Math.min(cell.w,cell.h-cell.foot)
   p.position.set(cell.x-w/2,h/2-cell.y+cell.foot/2,0)
   p.scale.setScalar(.94*size/item.diameter)
  })
 }
 dispose(){
  this.layer.removeFromParent()
  for(const m of this.finishes.values())m.dispose()
  this.finishes.clear()
  this.lines?.forEach(m=>m.dispose())
  this.lines?.clear()
  for(const {pivot} of this.snapshots)pivot.traverse(node=>{if(node.isInstancedMesh)node.dispose()})
 }
}
