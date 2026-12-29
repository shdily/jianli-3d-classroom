import * as T from 'three'
import {studioEnvironment} from './studio-reflections.js'
import {makeKit,dispose,texture} from './primitives.js'

export const modes=['cut','flow','shell']
export const visibleLineage=o=>{
 for(let n=o;n;n=n.parent)if(!n.visible)return false
 return true
}
export function inherited(node,key){
 for(let n=node;n;n=n.parent)if(n.userData[key])return n.userData[key]
 return ''
}
// This viewer and the preview generator share geometry, lighting and poses.
export class Museum {
 constructor(canvas,lab=false){
  this.lab=lab;this.canvas=canvas
  const r=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
  r.setClearColor(0xffffff,0);r.toneMapping=T.NeutralToneMapping;r.toneMappingExposure=1.014
  const scene=this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(30,2,.04,98)
  this.env=scene.environment=studioEnvironment()
  scene.environmentIntensity=.65
  scene.add(new T.HemisphereLight(0xf9fcff,0x90aaca,.67))
  for(const [x,y,z,c,i] of [[-4,7,5,0xfffaf3,1.41],[1,3,-4,0xc6dcff,2.19],[4,-2.5,3,0xd3eaff,.91]]){
   const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)
  }
  const shade=texture(256,256,ctx=>{
   const g=ctx.createRadialGradient(128,128,1,128,128,128)
   for(const [p,v] of [[0,.286],[.4,.17],[.78,.047],[1,0]])g.addColorStop(p,'rgba(21,43,74,'+v+')')
   ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
  })
  const plane=this.plane=new T.Mesh(new T.PlaneGeometry(8.54,4.185),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,toneMapped:false}))
  plane.rotation.x=-Math.PI/2;scene.add(plane)
  this.distance=16;this.focus=new T.Vector3();this.scale=1;this.yaw=0;this.pitch=.2
  this.ray=new T.Raycaster();this.ray.layers.enable(1)
 }
 load(config,mode='cut'){
  const k=makeKit(),values=[...config.value]
  if(config.id==='turbofan')values[2]=mode==='shell'?0:174
  const engine=config.build(k,values,0,true)
  if(this.k){this.scene.remove(this.k.root);dispose(this.k.root)}
  this.k=k;this.engine=engine;this.config=config;this.mode=mode
  this.scene.add(k.root)
  this.plane.position.y=config.id==='piston'?-2.1:config.id==='turbofan'?-1.84:config.id==='watch'?-3.29:-1.777
  this.reset();this.setMode(mode,true)
  this.update(config.start,0)
 }
 setMode(mode,init=false){
  const selected=this.config
  if(selected.id==='turbofan'){
   if(!init&&(this.mode==='shell')!==(mode==='shell')){
    const p=[this.yaw,this.pitch,this.scale]
    this.load(selected,mode);[this.yaw,this.pitch,this.scale]=p
   }
   this.engine.setFlow(mode==='flow')
  }else this.engine.setMode(mode)
  this.mode=mode
 }
 reset(){
  ;[this.yaw,this.pitch]=this.config.pose
  this.scale=1;this.focus.set(0,0,0)
 }
 resize(w,h,dpr=1){
  if(!w||!h)return
  this.dimensions=[w,h,dpr]
  this.renderer.setPixelRatio(Math.min(dpr,2));this.renderer.setSize(w,h,false)
  this.camera.aspect=w/h
 }
 aim(minHeight=0){
  const {yaw,pitch,config,camera:c,focus,distance}=this
  const [w,h]=this.dimensions
  c.position.set(distance*Math.sin(yaw)*Math.cos(pitch),distance*Math.sin(pitch),distance*Math.cos(yaw)*Math.cos(pitch)).add(focus)
  c.lookAt(focus);c.updateMatrixWorld()
  const whole=this.lab&&!c.isOrthographicCamera&&!focus.lengthSq()
  const base=Math.max(config.height,config.width*h/w)*(this.lab?1.068:1)
  const fit=whole?(this.engine?.fitHeight?.(c,distance)??config.fitHeight?.(c,distance,base)??0):0
  const height=Math.max(fit,base,minHeight)/this.scale
  if(c.isOrthographicCamera){
   // A measurement shown on the back panel must line up with a scale
   // printed on the nearer front lip at every zoom level.
   c.top=height/2;c.bottom=-c.top
   c.right=c.top*w/h;c.left=-c.right
  }else{
   c.fov=2*Math.atan(height/(2*distance))*180/Math.PI
   if(this.lab)c.clearViewOffset()
   else c.setViewOffset(w,h,-w*.012,config.id==='watch'?-h*.024:h*.04,w,h)
  }
  c.updateProjectionMatrix()
 }
 draw(frameHeight,spread,syncInstances=true){
  if(!this.dimensions||!this.config)return
  if(syncInstances)this.k.flush?.()
  this.aim(frameHeight?.(spread))
  this.plane.visible=this.pitch>.04&&!this.config.airborne&&this.scale<2
  this.renderer.render(this.scene,this.camera)
 }
 update(seconds,spread){
  if(!this.engine)return
  this.engine.split(spread)
  this.engine.advanceAt(seconds)
  this.draw()
 }
 hit(x,y){
  const hits=[],ray=this.ray
  if(!this.k||!visibleLineage(this.k.root))return hits
  ray.setFromCamera({x:x*2-1,y:1-y*2},this.camera)
  // Skip hidden assemblies before testing their triangles. A layer mask
  // applies only to this node, while a custom raycast can prune its children.
  function visit(node){
   if(!node.visible)return
   if(node.layers.test(ray.layers)&&node.raycast(ray,hits)===false)return
   for(let i=0;i<node.children.length;i++)visit(node.children[i])
  }
  for(const child of this.k.root.children)visit(child)
  // Display batches may forward a hit to a different, hidden source.
  let n=0
  for(const hit of hits)if(!hit.object.isSprite&&visibleLineage(hit.object))hits[n++]=hit
  hits.length=n
  return hits.sort((a,b)=>a.distance-b.distance)
 }
 // Store the surface point in the moving part's local coordinates. Each
 // instance has a second transform, including during disassembly.
 projectHit({object,instanceId,point}){
  const local=object.worldToLocal(point.clone()),matrix=new T.Matrix4(),p=new T.Vector3()
  const instanced=object.isInstancedMesh&&instanceId>=0
  if(instanced){object.getMatrixAt(instanceId,matrix);local.applyMatrix4(matrix.invert())}
  return ()=>{
   p.copy(local)
   if(instanced){object.getMatrixAt(instanceId,matrix);p.applyMatrix4(matrix)}
   return p.applyMatrix4(object.matrixWorld).project(this.camera)
  }
 }
 pick(x,y){
  for(const hit of this.hit(x,y)){
   const o=hit.object
   const name=inherited(o,'concept'),part=inherited(o,'part')
   const text=inherited(o,'assemblyNote')||this.config.parts[name]||this.config.parts[part]
   if(text)return [part||name,text,this.projectHit(hit)]
  }
 }
 dispose(){
  if(this.k)dispose(this.k.root)
  this.plane.geometry.dispose();this.plane.material.map.dispose();this.plane.material.dispose()
  this.env.dispose();this.renderer.dispose()
 }
}
export function bindOrbit(canvas,view,{draw,pick,zoom,change,grab,wheelZoom=true}){
 const points=new Map()
 let held
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId,[e.clientX,e.clientY])
  held={id:e.pointerId,dist:points.size===1?0:10}
  if(grab&&points.size===1){
   const {left,top,width,height}=canvas.getBoundingClientRect()
   held.handle=grab((e.clientX-left)/width,(e.clientY-top)/height)
   held.startX=e.clientX;held.startY=e.clientY
  }
 })
 function dist(){
  const [a,b]=[...points.values()]
  return a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):0
 }
 canvas.addEventListener('pointermove',e=>{
  if(!points.has(e.pointerId))return
  const [x,y]=points.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y,old=dist()
  if(held)held.dist+=Math.abs(dx)+Math.abs(dy)
  points.set(e.pointerId,[e.clientX,e.clientY])
  if(zoom&&points.size>1&&old>.5)zoom(dist()/old)
  else if(points.size===1){
   if(held?.handle){
    const x=e.clientX-held.startX,y=e.clientY-held.startY
    if(Math.hypot(x,y)>=held.handle.threshold)held.dragging=true
    if(held.dragging)held.handle.move(x,y)
    return
   }
   view.yaw-=dx*.008
   view.pitch=T.MathUtils.clamp(view.pitch+dy*.008,-1.515,1.515)
   change?.();draw()
  }
 })
 const up=e=>{
  if(e.type==='pointerup'&&held?.id===e.pointerId&&!held.dragging&&held.dist<7){
   const rect=canvas.getBoundingClientRect()
   pick((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
  }
  points.delete(e.pointerId);held=null
 }
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,up)
 if(zoom&&wheelZoom)canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-.00165*e.deltaY))},{passive:false})
}
