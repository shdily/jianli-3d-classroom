import * as T from 'three'
import {Museum,visibleLineage,bindOrbit} from './museum.js'
import {makeKit,dispose} from './primitives.js'
import {AssemblySheet} from './bench-assembly.js'

const clamp=T.MathUtils.clamp
// The exact same camera and materials are used for the live bench and card renders.
export class BenchView extends Museum {
 constructor(canvas,overlay=null){
  super(canvas,true)
  this.plane.visible=false
  this.camera.fov=32
  this.overlay=overlay
  this.tags=true
  this.scale=1
  this.frameTime=0
  this.nodes=[]
  this.camera.far=240
 }
 present(exp,values,view=0,retain=false){
  const next=makeKit()
  let model
  try{model=exp.build(next,[...values])||{}}
  catch(e){dispose(next.root);throw e}
  const saved=retain&&this.sheet?{name:this.sheet.selected?.name,time:this.sheet.time,yaw:this.yaw,pitch:this.pitch,scale:this.scale}:null
  this.assemble()
  if(this.k){this.model?.dispose?.();this.scene.remove(this.k.root);dispose(this.k.root)}
  this.experiment=exp
  this.k=next;this.model=model
  this.scene.add(next.root)
  if(this.overlay){
   this.nodes=next.labels.map(l=>{
    const el=document.createElement('span')
    el.style.setProperty('--tag',l.color)
    return el
   })
   this.overlay.replaceChildren(...this.nodes)
  }
  if(!retain)this.look(view,true)
  else model.setView?.(view)
  this.sample(this.frameTime)
  if(saved){
   this.separate()
   const i=this.sheet.list.findIndex(p=>p.name===saved.name)
   this.sheet.index=i;this.sheet.time=saved.time
   this.yaw=saved.yaw;this.pitch=saved.pitch;this.scale=i<0?1:saved.scale
  }
 }
 look(n,instant=false){
  this.assemble()
  const v=this.experiment.views[n]
  this.model.setView?.(n)
  this.frame=n
  this.moveTo(v,instant)
 }
 separate(){
  if(this.sheet)return
  // Finish an in-flight camera move so reassembly returns to the requested shot.
  this.progress(1)
  this.k.flush?.()
  this.beforeSplit={yaw:this.yaw,pitch:this.pitch,scale:this.scale}
  this.sheet=new AssemblySheet(this.k.root)
  this.scene.add(this.sheet.layer);this.k.root.visible=false
  this.scale=1
 }
 assemble(){
  if(!this.sheet)return
  this.sheet.dispose();this.sheet=null
  this.k.root.visible=true
  Object.assign(this,this.beforeSplit)
 }
 moveTo({yaw,pitch,focus,height},instant=false){
  if(instant||!this.height){
   this.motion=null;this.yaw=yaw;this.pitch=pitch;this.focus.fromArray(focus)
   this.height=height;this.scale=1
   return
  }
  const delta=Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw))
  this.motion={time:0,start:this.focus.clone(),end:new T.Vector3(...focus),yaw:this.yaw,dy:delta,pitch:this.pitch,dp:pitch-this.pitch,h0:this.height/this.scale,h1:height}
  this.scale=1
 }
 progress(dt){
  const m=this.motion
  if(!m)return
  m.time+=dt
  const u=Math.min(1,m.time/.72),t=u*u*(3-2*u)
  this.yaw=m.yaw+m.dy*t;this.pitch=m.pitch+m.dp*t
  this.focus.lerpVectors(m.start,m.end,t)
  this.height=m.h0*Math.pow(m.h1/m.h0,t)
  if(t>=1)this.motion=null
 }
 sample(time){
  if(this.sheet)return
  this.frameTime=time
  for(const tick of this.k.ticks)tick(time)
  this.model.update?.(time)
 }
 aim(){
  const {camera,focus,yaw,pitch,height}=this
  const h=height*Math.max(1,1.51/camera.aspect)/this.scale
  const d=h/(2*Math.tan(Math.PI*camera.fov/360))
  camera.near=Math.max(d*.002,.004);camera.far=Math.max(240,d*4)
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(d).add(focus)
  camera.lookAt(focus);camera.updateMatrixWorld();camera.updateProjectionMatrix()
 }
 draw(){
  if(!this.k||!this.dimensions)return
  if(this.sheet){
   if(this.overlay)this.overlay.hidden=true
   this.sheet.arrange(this.dimensions,this.yaw,this.pitch,this.scale)
   this.renderer.render(this.scene,this.sheet.camera)
   return
  }
  this.aim()
  this.k.flush?.()
  this.renderer.render(this.scene,this.camera)
  if(this.overlay)this.placeLabels()
 }
 placeLabels(){
  this.overlay.hidden=!this.tags
  if(!this.tags)return
  const [w,h]=this.dimensions,pt=new T.Vector3(),occupied=[],nodes=this.nodes
  const top=w<580?22:28,bottom=h-(w<580?23:34)
  this.k.labels.forEach((label,i)=>{
   const el=nodes[i],o=label.anchor
   if(!el)return
   const {x,y,z}=o.getWorldPosition(pt).project(this.camera)
   if(z>1||z< -1||Math.abs(x)>.99||Math.abs(y)>.98||!visibleLineage(o)||!label.text){el.hidden=true;return}
   if(el.textContent!==label.text)el.textContent=label.text
   const half=Math.min(105,16+[...String(label.text)].reduce((a,c)=>a+(c.charCodeAt(0)>255?6:3.8),0))
   const cx=clamp(Math.round((1+x)*.5*w),half+5,w-half-5),cy=Math.round((1-y)*.5*h)
   const sy=[cy-26,cy+24,cy-52,cy+50].find(v=>v>=top&&v<=bottom&&!occupied.some(([tx,ty,r])=>Math.abs(ty-v)<29&&Math.abs(cx-tx)<r+half+5))
   el.hidden=sy===undefined
   if(!el.hidden){el.style.transform='translate('+cx+'px,'+sy+'px) translate(-50%,-50%)';occupied.push([cx,sy,half])}
  })
 }
 target(x,y){
  for(const hit of this.hit(x,y)){
   for(let o=hit.object;o;o=o.parent){
    const control=this.k.controls.get(o)
    if(control&&Number.isInteger(control.index)&&Number.isFinite(control.value))return control
   }
  }
 }
 interact({redraw,change,select,recenter,inspect}){
  const canvas=this.canvas
  const begin=()=>{this.motion=null;change()}
  const zoom=v=>{
   if(this.sheet&&!this.sheet.selected)return
   begin();this.scale=clamp(this.scale*v,.42,4.6);redraw()
  }
  bindOrbit(canvas,this,{draw:redraw,zoom,change:begin,pick:(x,y)=>{
   if(this.sheet){
    const index=this.sheet.pick(x,y)
    if(index>=0)inspect(index)
    return
   }
   const target=this.target(x,y)
   if(target)select(target)
  }})
  canvas.addEventListener('dblclick',recenter)
  canvas.addEventListener('keydown',e=>{
   const step={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key]
   if(step){
    e.preventDefault();begin()
    this.yaw+=step[0];this.pitch=clamp(this.pitch+step[1],-1.515,1.515);redraw()
   }else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.83:1.2)}
   else if(e.key==='Home'){e.preventDefault();recenter()}
  })
  return zoom
 }
 dispose(){
  this.assemble()
  this.model?.dispose?.()
  super.dispose()
 }
}
