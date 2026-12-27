import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {texture} from './primitives.js'

export const palette={
 ink:'#10253e',navy:'#193654',marine:'#235377',ice:'#dceef2',
 white:'#fbfefd',metal:'#84a6b9',steel:'#536c82',slate:'#526a86',
 aqua:'#12d4bf',sky:'#21baf4',blue:'#477ae9',lilac:'#a986fc',
 pink:'#fd6f9e',gold:'#ffbf27',orange:'#ff8241',lime:'#9ce258'
}
export const tau=Math.PI*2
export const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
export const polar=(r,u,z=0)=>[r*Math.cos(u),r*Math.sin(u),z]
export const rgb=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t)

export function batch(k,name,geometry,items,parent=k.root,material=k.mat('#ffffff',1,.26,.32)){
 if(!items.length){geometry.dispose();return}
 const mesh=new T.InstancedMesh(geometry,material,items.length)
 mesh.name=name
 const part=new T.Object3D()
 items.forEach(([p,s,color,angle=0],i)=>{
  part.position.set(...p)
  if(Array.isArray(s))part.scale.set(...s)
  else part.scale.setScalar(s)
  if(Array.isArray(angle))part.rotation.set(...angle)
  else part.rotation.set(0,0,angle)
  part.updateMatrix()
  mesh.setMatrixAt(i,part.matrix)
  if(color)mesh.setColorAt(i,color.isColor?color:new T.Color(color))
 })
 parent.add(mesh)
 return mesh
}
export const bars=(k,name,items,parent,material)=>batch(k,name,new T.BoxGeometry(),items,parent,material)
export const pads=(k,name,items,parent,r=.12,material)=>batch(k,name,new RoundedBoxGeometry(1,1,1,1,r),items,parent,material)
export const dots=(k,name,items,parent,material)=>batch(k,name,new T.SphereGeometry(1,20,14),items,parent,material)
export const disks=(k,name,items,parent,material)=>batch(k,name,new T.CylinderGeometry(1,1,1,24).rotateX(Math.PI/2),items,parent,material)
export function hoop(k,r,w,color,p,parent){
 const o=k.ring(r,w,color,p,parent);o.rotation.x=0;return o
}

// The visible key faces are batched. Lightweight, material-invisible pick
// proxies preserve one unambiguous parameter value per key in a raycast.
export function pickers(k){
 const box=new T.BoxGeometry(),mat=k.basic('#ffffff')
 mat.visible=false
 return (name,p,size,index,value,parent)=>{
  const target=k.mesh(box,mat,p,parent)
  target.name=name;target.scale.set(...size)
  k.bind(target,index,value)
  return target
 }
}
export function type(ctx,text,x,y,size,color,weight=700,align='center',width){
 ctx.font=weight+' '+size+'px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif'
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color
 if(width)ctx.fillText(text,x,y,width)
 else ctx.fillText(text,x,y)
}
function paint(width,height,draw){
 // The public geometry tests also run in Node without a canvas.
 if(typeof document==='undefined')return null
 const map=texture(width,height,draw)
 map.anisotropy=4
 return map
}
export function panel(k,name,p,size,resolution,draw,parent){
 const map=paint(...resolution,draw)
 const mat=new T.MeshBasicMaterial({map,color:map?'#ffffff':palette.navy,toneMapped:false})
 const o=k.mesh(new T.PlaneGeometry(...size),mat,p,parent)
 o.name=name
 return o
}

// A single texture and draw call for hundreds of individually placed faces.
// Independent front quads preserve every key's exact depth and hit location.
export function printBatch(k,name,entries,columns,w,h,draw,parent=k.root){
 const rows=Math.ceil(entries.length/columns)
 const map=paint(w*columns,h*rows,ctx=>{
  entries.forEach((entry,i)=>{
   ctx.save()
   ctx.translate(w*(i%columns),h*Math.floor(i/columns))
   ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
   draw(ctx,entry,w,h,i)
   ctx.restore()
  })
 })
 const pts=[],uv=[],index=[]
 entries.forEach(({p:[x,y,z],size:[a,b]},i)=>{
  const col=i%columns,row=Math.floor(i/columns),v=i*4
  pts.push(x-a/2,y-b/2,z,x+a/2,y-b/2,z,x+a/2,y+b/2,z,x-a/2,y+b/2,z)
  const left=col/columns,right=(col+1)/columns,top=1-row/rows,bottom=1-(row+1)/rows
  uv.push(left,bottom,right,bottom,right,top,left,top)
  index.push(v,v+1,v+2,v,v+2,v+3)
 })
 const geo=new T.BufferGeometry()
 geo.setIndex(index)
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const mat=new T.MeshBasicMaterial({map,transparent:true,opacity:map?1:0,toneMapped:false,depthWrite:false})
 const face=k.mesh(geo,mat,[0,0,0],parent)
 face.name=name
 return face
}
export function fasteners(k,centers,parent){
 const bolts=[],slots=[],wells=[]
 for(const [x,y,z,r=.061] of centers){
  wells.push([[x,y,z],[r*1.32,r*1.32,r*.37],palette.ink])
  bolts.push([[x,y,z+r*.18],[r,r,r*.55],palette.metal])
  slots.push([[x,y,z+r*.493],[r*1.44,r*.241,r*.12],palette.ink,(x+y)*1.6])
 }
 disks(k,'bolt wells',wells,parent)
 batch(k,'hex bolts',new T.CylinderGeometry(1,.87,1,6).rotateX(Math.PI/2),bolts,parent,k.mat('#ffffff',1,.72,.29))
 bars(k,'screw slots',slots,parent)
}

