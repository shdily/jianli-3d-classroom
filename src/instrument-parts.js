import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {texture} from './primitives.js'

export const tau=2*Math.PI,rad=Math.PI/180
export const range=(count,fn)=>Array.from({length:count},(_,i)=>fn(i))
export const move=(node,p)=>{node.position.set(...p);return node}

// Bake only explicitly fixed branches. Unlike workshop.pack, this retains
// the original named meshes and control ancestry for picking. The common
// parent can move, but transforms within these branches must stay rigid.
export function batchFixed(parent,roots,name='固定件合批'){
 const buckets=new Map(),seen=new Set(),batches=[]
 parent.updateWorldMatrix(true,true)
 const inverse=parent.matrixWorld.clone().invert()
 for(const root of roots)root.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.userData.helper||
     !o.layers.isEnabled(0)||seen.has(o))return
  const {material:m,geometry:g}=o
  if(Array.isArray(m)||!m.visible||m.transparent||m.map||m.opacity<1||
     !g.attributes.position||g.drawRange.start||g.drawRange.count<(g.index?.count??g.attributes.position.count)||
     Object.keys(g.morphAttributes).length)return
  let p=o
  while(p!==parent&&p?.visible)p=p.parent
  if(p!==parent)return
  const matrix=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld)
  if(matrix.determinant()<=0)return
  const attributes=Object.keys(g.attributes).sort().map(key=>{
   const a=g.attributes[key]
   return [key,a.itemSize,a.normalized,a.array.constructor.name].join('/')
  })
  const id=[m.id,o.renderOrder,o.castShadow,o.receiveShadow,...attributes].join('|')
  if(!buckets.has(id))buckets.set(id,[])
  buckets.get(id).push({o,matrix})
  seen.add(o)
 })
 for(const entries of buckets.values()){
  if(entries.length<2)continue
  const {o:first}=entries[0]
  const parts=entries.map(({o,matrix})=>{
   const g=o.geometry.clone().applyMatrix4(matrix)
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   return g
  })
  const geo=mergeGeometries(parts,false)
  for(const g of parts)g.dispose()
  if(!geo)continue
  const batch=new T.Mesh(geo,first.material)
  batch.name=name
  batch.userData.helper=true
  batch.renderOrder=first.renderOrder
  batch.castShadow=first.castShadow
  batch.receiveShadow=first.receiveShadow
  const sources=entries.map(({o})=>o)
  for(const o of sources){o.layers.set(1);o.userData.batchSource=true}
  // Museum enables both layers. For a camera-layer-only ray forward hits
  // exactly once, with the original mesh and its original face index.
  batch.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const o of sources)o.raycast(ray,hits)
  }
  parent.add(batch)
  batches.push(batch)
 }
 return batches
}
export const named=(obj,name)=>{obj.name=name;return obj}
export const view=(name,yaw,pitch,focus,height,note)=>({name,yaw,pitch,focus,height,note})
export const val=(label,value,unit,digits=1)=>({label,value,unit,digits})
export const param=(label,min,max,step,value,unit)=>({label,min,max,step,value,unit})
export const choices=(label,options,value=0)=>({...param(label,0,options.length-1,1,value,''),options})
export const preset=(name,...values)=>({name,values})

// Local engineering coordinates. Y is up, the main viewing direction is +Z.
const up=new T.Vector3(0,1,0)
export function joinRod(rod,a,b){
 const d=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
 rod.scale.y=d.length()
 rod.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
 if(rod.scale.y>0)rod.quaternion.setFromUnitVectors(up,d.normalize())
 rod.visible=rod.scale.y>1e-7
}

export function workshop(k){
 const {group,mesh,box,soft,ball,mat,basic}=k
 const steel=mat('#bdd3e4',1,.87,.25),chrome=mat('#ebf5ff',1,.91,.14)
 const black=mat('#152237',1,.46,.32),rubber=mat('#0d1a26',1,.02,.64),ink=basic('#0c223e')
 const white=mat('#f4f9f6',1,.19,.29),silver=mat('#adc4d3',1,.56,.30)
 const gold=mat('#eda948',1,.74,.26),brass=mat('#ca8039',1,.72,.33)
 const marine=mat('#126b80',1,.39,.29),mint=mat('#00bda7',1,.31,.23)
 const red=mat('#fe522c',1,.27,.31),blue=mat('#2357ae',1,.37,.29)
 const lens=mat('#2da4cd',.48,.44,.12)
 function cyl(axis,r,h,m,p,g,end=r,n=48){
  const a=mesh(new T.CylinderGeometry(end,r,h,n),m,p,g)
  if(axis==='z')a.rotation.x=Math.PI/2
  if(axis==='x')a.rotation.z=-Math.PI/2
  return a
 }
 // A closed annular section leaves a real bore for a translating shaft.
 function sleeve(axis,inner,r,length,m,p,g,end=r){
  const edge=length/2
  const section=[[inner,-edge],[r,-edge],[end,edge],[inner,edge],[inner,-edge]]
  const o=mesh(new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x,y)),96),m,p,g)
  if(axis==='z')o.rotation.x=Math.PI/2
  if(axis==='x')o.rotation.z=-Math.PI/2
  return o
 }
 function ring(axis,r,size,m,p,g,n=64){
  const o=mesh(new T.TorusGeometry(r,size,8,n),m,p,g)
  if(axis==='x')o.rotation.y=Math.PI/2
  if(axis==='y')o.rotation.x=-Math.PI/2
  return o
 }
 function turn(node,axis){
  if(axis==='x')node.rotation.y=Math.PI/2
  if(axis==='y')node.rotation.x=-Math.PI/2
  return node
 }
 function fluted(axis,r,length,m,p,g,n=40,accent=m){
  const o=turn(group(p,g),axis)
  cyl('z',r*.967,length,m,[0,0,0],o)
  const rib=.09*Math.min(.33,r)
  for(let j=0;j<n;j++){
   const a=tau*j/n
   box([rib,r*.092,length*.866],accent,[r*.965*Math.sin(a),r*.965*Math.cos(a),0],o).rotation.z=-a
  }
  return o
 }
 function bolt(p,g,r=.04,axis='z'){
  const o=turn(group(p,g),axis)
  cyl('z',r*1.26,.012,black,[0,0,0],o,r*1.26,20)
  cyl('z',r,.027,chrome,[0,0,.012],o,r*.88,18)
  cyl('z',r*.48,.003,ink,[0,0,.026],o,r*.48,6)
  return o
 }
 function shape(s,depth,m,p,g,bevel=.025){
  const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:20})
  geo.translate(0,0,-depth/2)
  return mesh(geo,m,p,g)
 }
 function face(w,h,draw,p,g,rx=0,ry=0,rz=0,dpi=216){
  if(typeof document==='undefined')return null
  const map=texture(Math.ceil(w*dpi),Math.ceil(h*dpi),draw)
  map.anisotropy=4
  const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
  const o=mesh(new T.PlaneGeometry(w,h),m,p,g)
  o.rotation.set(rx,ry,rz)
  return o
 }
 function text(str,w,h,p,g,color='#ecf8fa',rx=0,ry=0,rz=0){
  const mark=face(w,h,(c,W,H)=>{
   c.font='700 '+Math.floor(.81*H)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
   c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
   c.fillText(str,W/2,H*.53,W*.98)
  },p,g,rx,ry,rz,420)
  if(mark)(k.readouts??=[]).push(mark)
  return mark
 }
 function line(points,r,m,g,sides=8){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(new T.TubeGeometry(path,Math.max(36,points.length*3),r,sides,false),m,[0,0,0],g)
 }
 function spark(color,r,p,g){
  const o=ball(r,basic(color),p,g)
  return o
 }
 // Merge only fixed subassemblies. Named moving joints, picking groups,
 // translucent optics and textured markings keep independent transforms.
 const fixed=new Set()
 function pack(parent=k.root){
  const buckets=new Map()
  function walk(node,relative){
   for(const o of [...node.children]){
    if(o.name||!o.visible||k.controls.has(o)||fixed.has(o))continue
    o.updateMatrix()
    const matrix=new T.Matrix4().multiplyMatrices(relative,o.matrix)
    if(o.isGroup){walk(o,matrix);continue}
    if(!o.isMesh||o.material.transparent||o.material.map||o.isInstancedMesh)continue
    const geo=o.geometry
    if(!geo.index||!geo.attributes.uv||!geo.attributes.normal)continue
    if(!buckets.has(o.material))buckets.set(o.material,[])
    buckets.get(o.material).push([o,matrix])
   }
  }
  walk(parent,new T.Matrix4())
  for(const [m,entries] of buckets)if(entries.length>=2){
   const parts=entries.map(([o,matrix])=>o.geometry.clone().applyMatrix4(matrix))
   const geo=mergeGeometries(parts,false)
   for(const part of parts)part.dispose()
   if(!geo)continue
   for(const [o] of entries){o.removeFromParent();o.geometry.dispose()}
   fixed.add(mesh(geo,m,[0,0,0],parent))
  }
  if(parent!==k.root)fixed.add(parent)
  return parent
 }
 return {group,mesh,box,soft,ball,mat,basic,steel,chrome,black,rubber,ink,white,silver,gold,brass,
  marine,mint,red,blue,lens,cyl,sleeve,ring,fluted,bolt,shape,face,text,line,spark,pack}
}
