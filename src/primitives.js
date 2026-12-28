import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const v=a=>a?.isVector3?a.clone():new T.Vector3(...a)
export const gold='#ffbc52',mint='#52ddd3',ivory='#fff1d2',peach='#ff8267'
export function texture(w,h,draw){
 const canvas=document.createElement('canvas'); canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex
}
export function dispose(root){
 const items=new Set()
 root.traverse(o=>{
  if(o.isInstancedMesh)items.add(o)
  if(o.geometry&&!o.isSprite)items.add(o.geometry)
  if(o.material)for(const m of [].concat(o.material)){items.add(m);if(m.map)items.add(m.map)}
 })
 items.forEach(x=>x.dispose());root.clear()
}
export function makeKit(root=new T.Group()){
 const labels=[],ticks=[],materials=new Map(),controls=new Map()
 function mat(color,opacity=1,metalness=.22,roughness=.3){
  return new T.MeshStandardMaterial({color,metalness,roughness,opacity,transparent:opacity<1,depthWrite:opacity>=1,side:opacity<1?T.DoubleSide:T.FrontSide})
 }
 function get(m){
  if(m?.isMaterial||Array.isArray(m))return m
  if(!materials.has(m))materials.set(m,mat(m))
  return materials.get(m)
 }
 const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity>=1,side:T.DoubleSide})
 function put(o,pos=[0,0,0],parent=root){o.position.copy(v(pos));parent.add(o);return o}
 const group=(pos,parent)=>put(new T.Group(),pos,parent)
 const mesh=(geo,m,pos,parent)=>put(new T.Mesh(geo,get(m)),pos,parent)
 // Standard solids are immutable within one build. Each kit owns its GPU
 // resources, so disposing a course never invalidates another live view.
 const geometry=new Map()
 function solid(Type,args,m,pos,parent){
  const key=Type.name+':'+args.join(',')
  if(!geometry.has(key))geometry.set(key,new Type(...args))
  return mesh(geometry.get(key),m,pos,parent)
 }
 const box=(size,m,pos,parent)=>solid(T.BoxGeometry,size,m,pos,parent)
 const soft=(size,m,pos,parent,rad=.055)=>solid(RoundedBoxGeometry,[...size,2,rad],m,pos,parent)
 const ball=(r,m,pos,parent)=>solid(T.SphereGeometry,[r,32,22],m,pos,parent)
 const cyl=(rt,rb,h,m,pos,parent)=>solid(T.CylinderGeometry,[rt,rb,h,64],m,pos,parent)
 function rod(a,b,r,m,parent){
  const d=v(b).sub(v(a)),l=d.length()
  const o=solid(T.CylinderGeometry,[r,r,Math.max(l,1e-6),12],m,v(a).lerp(v(b),.5),parent)
  if(l)o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  o.visible=l>1e-7;return o
 }
 function tube(pts,r,m,parent){
  const c=new T.CatmullRomCurve3(pts.map(v))
  return mesh(new T.TubeGeometry(c,Math.max(16,pts.length*2),r,10),m,[0,0,0],parent)
 }
 function ring(r,t,m,pos,parent){
  const o=solid(T.TorusGeometry,[r,t,10,112],m,pos,parent);o.rotation.x=-Math.PI/2;return o
 }
 function arrow(a,b,color,r=.035,parent){
  const d=v(b).sub(v(a)),l=d.length(),len=Math.min(l*.32,r*6),g=group([0,0,0],parent)
  d.normalize(); const end=v(b).addScaledVector(d,-len)
  rod(a,end,r,color,g)
  const tip=cyl(0,2.6*r,len,color,end.addScaledVector(d,len*.5),g)
  if(l)tip.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d)
  return g
 }
 function label(text,pos,color='#ffe3a0',parent=root){
  const anchor=put(new T.Object3D(),pos,parent); const obj={text,anchor,color:'#'+new T.Color(color).getHexString()}
  labels.push(obj);return obj
 }
 function glow(pos,color,size=.76,parent){
  if(!materials.has('halo'))materials.set('halo',texture(128,128,c=>{
   const g=c.createRadialGradient(64,64,0,64,64,64)
   ;[[0,1],[.11,.85],[.24,.44],[.54,.14],[1,0]].forEach(([f,o])=>g.addColorStop(f,'rgba(255,255,255,'+o+')'))
   c.fillStyle=g;c.fillRect(0,0,128,128)
  }))
  const s=new T.Sprite(new T.SpriteMaterial({map:materials.get('halo'),color,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
  s.scale.set(size,size,1);return put(s,pos,parent)
 }
 function bind(node,index,value){controls.set(node,{index,value});return node}
 function dragXY(node,project){controls.set(node,{project});return node}
 const kit={root,controls,bind,dragXY,mat,basic,mesh,box,soft,ball,cyl,rod,tube,ring,group,arrow,label,labels,glow,ticks,
  tick:fn=>ticks.push(fn),pose:[.26,.34,1],view:(yaw,pitch,zoom=1)=>kit.pose=[yaw,pitch,zoom]}
 return kit
}
