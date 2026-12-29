import * as T from 'three'
import {Museum,visibleLineage,bindOrbit} from './museum.js'
import {makeKit,dispose} from './primitives.js'
import {layoutLabels} from './label-layout.js'
import {AssemblySheet} from './bench-assembly.js'
import {overviewBounds} from './bench-framing.js'

const clamp=T.MathUtils.clamp
// Two lines of text plus button padding and border in experiment.css.
const captionHeight=()=>34
// Project the actual text surfaces, including numbers wrapped around a
// micrometer drum. No extra meshes, raycasts or DOM measurements are needed.
function readoutBoxes(marks,camera,w,h){
 const boxes=[]
 if(!marks?.length)return boxes
 const projection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const m=new T.Matrix4(),point=new T.Vector3()
 for(const mark of marks){
  if(!visibleLineage(mark)||!mark.material.visible||!mark.material.opacity)continue
  m.multiplyMatrices(projection,mark.matrixWorld)
  const vertices=mark.geometry.attributes.position
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(let i=0;i<vertices.count;i++){
   point.fromBufferAttribute(vertices,i).applyMatrix4(m)
   if(point.z< -1||point.z>1)continue
   const x=(1+point.x)*w/2,y=(1-point.y)*h/2
   left=Math.min(left,x);right=Math.max(right,x)
   top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  if(left<w&&top<h&&right>0&&bottom>0)boxes.push({left,right,top,bottom})
 }
 return boxes
}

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
  this.overview=null
  this.poseReady=false
  this.k=next;this.model=model
  this.scene.add(next.root)
  if(this.overlay){
   this.nodes=next.labels.map(l=>{
    const el=document.createElement('span')
    el.style.setProperty('--tag',l.color)
    return el
   })
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
   this.leaders=next.labels.map(l=>{
    const g=document.createElementNS(svg.namespaceURI,'g')
    const line=document.createElementNS(svg.namespaceURI,'line')
    const dot=document.createElementNS(svg.namespaceURI,'circle')
    dot.setAttribute('r','3');dot.setAttribute('fill',l.color)
    g.append(line,dot);svg.append(g)
    return {g,line,dot}
   })
   this.overlay.replaceChildren(svg,...this.nodes)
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
  this.poseReady=false
  this.frame=n
  this.moveTo(v,instant)
 }
 separate(){
  if(this.sheet)return
  // Finish an in-flight camera move so reassembly returns to the requested shot.
  this.progress(1)
  // Some close-ups stop the mechanism at a reading. Freeze that pose
  // even if split was requested before the next animation frame.
  this.sample(this.frameTime)
  this.k.flush?.()
  this.beforeSplit={yaw:this.yaw,pitch:this.pitch,scale:this.scale}
  this.sheet=new AssemblySheet(this.k.root)
  // Invisible meshes are still visited by updateMatrixWorld. Keep the
  // frozen model off the render tree until it is assembled again.
  this.scene.remove(this.k.root)
  this.scene.add(this.sheet.layer);this.k.root.visible=false
  this.scale=1
 }
 assemble(){
  if(!this.sheet)return
  this.sheet.dispose();this.sheet=null
  this.scene.add(this.k.root)
  this.k.root.visible=true
  Object.assign(this,this.beforeSplit)
 }
 moveTo({yaw,pitch,focus,height},instant=false){
  const fit=this.frame===0?1:0
  if(instant||!this.height){
   this.fit=fit
   this.motion=null;this.yaw=yaw;this.pitch=pitch;this.focus.fromArray(focus)
   this.height=height;this.scale=1
   return
  }
  const delta=Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw))
  this.motion={time:0,start:this.focus.clone(),end:new T.Vector3(...focus),yaw:this.yaw,dy:delta,
   pitch:this.pitch,dp:pitch-this.pitch,h0:this.height,h1:height,zoom:this.scale,fromFit:this.fit,toFit:fit}
 }
 progress(dt){
  const m=this.motion
  if(!m)return
  m.time+=dt
  const u=Math.min(1,m.time/.72),t=u*u*(3-2*u)
  this.yaw=m.yaw+m.dy*t;this.pitch=m.pitch+m.dp*t
  this.focus.lerpVectors(m.start,m.end,t)
  this.height=m.h0*Math.pow(m.h1/m.h0,t)
  this.scale=Math.pow(m.zoom,1-t)
  this.fit=m.fromFit+(m.toFit-m.fromFit)*t
  if(t>=1)this.motion=null
 }
 sample(time){
  if(this.sheet||(this.poseReady&&time===this.frameTime))return
  this.frameTime=time
  for(const tick of this.k.ticks)tick(time)
  this.model.update?.(time)
  this.poseReady=true
 }
 aim(){
  const {camera,focus,yaw,pitch,height}=this
  const tan=Math.tan(Math.PI*camera.fov/360)
  const base=height*Math.max(1,1.51/camera.aspect)/(2*tan)
  const fit=this.fit
  if(fit&&!this.overview)this.overview=overviewBounds(this.k.root)
  const d=(base+(fit?fit*Math.max(0,this.overview(this,tan)-base):0))/this.scale
  camera.near=Math.max(d*.002,.004);camera.far=Math.max(240,d*4)
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(d).add(focus)
  camera.lookAt(focus);camera.updateMatrixWorld();camera.updateProjectionMatrix()
 }
 draw(){
  if(!this.k||!this.dimensions)return
  if(this.sheet){
   if(this.overlay)this.overlay.hidden=true
   const sheet=this.sheet
   if(sheet.displayed!==sheet.selected){
    sheet.displayed=sheet.selected
    sheet.layer.clear()
    if(sheet.selected)sheet.layer.add(sheet.selected.pivot)
    else for(const part of sheet.list)sheet.layer.add(part.pivot)
   }
   sheet.arrange(this.dimensions,this.yaw,this.pitch,this.scale,captionHeight)
   this.renderer.render(this.scene,sheet.camera)
   return
  }
  this.k.flush?.()
  this.aim()
  this.renderer.render(this.scene,this.camera)
  if(this.overlay)this.placeLabels()
 }
 placeLabels(){
  this.overlay.hidden=!this.tags
  if(!this.tags)return
  const [w,h]=this.dimensions,pt=new T.Vector3(),points=[]
  this.k.labels.forEach((p,i)=>{
   const el=this.nodes[i],o=p.anchor,leader=this.leaders[i]
   const {x,y,z}=o.getWorldPosition(pt).project(this.camera)
   if(z>1||z< -1||Math.abs(x)>.99||Math.abs(y)>.98||!visibleLineage(o)||!p.text){
    el.hidden=true;leader.g.style.display='none';return
   }
   if(el.textContent!==String(p.text)){el.textContent=p.text;p.w=0}
   el.hidden=false
   p.x=(1+x)*.5*w;p.y=(1-y)*.5*h
   p.el=el;p.leader=leader
   points.push(p)
  })
  for(const p of points)if(!p.w||p.measuredAt!==w){
   p.w=p.el.offsetWidth;p.h=p.el.offsetHeight;p.measuredAt=w
  }
  if(!points.length)return
  const blocked=readoutBoxes(this.k.readouts,this.camera,w,h)
  layoutLabels(points,w,h,{gap:w<580?8:11,blocked})
  for(const {x,y,el,leader:{line,dot,g},box} of points){
   el.hidden=!box;g.style.display=box?'':'none'
   if(!box)continue
   el.style.transform='translate('+box.left+'px,'+box.top+'px)'
   line.setAttribute('x1',x);line.setAttribute('y1',y)
   line.setAttribute('x2',box.endX);line.setAttribute('y2',box.endY)
   dot.setAttribute('cx',x);dot.setAttribute('cy',y)
  }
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
