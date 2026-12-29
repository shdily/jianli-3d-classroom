import * as T from 'three'
import {studioEnvironment} from './studio-reflections.js'
import {createFootprint} from './studio-light.js'

import {dispose,makeKit} from './primitives.js'
import {handLabel,layoutLabels,obstacles} from './label-layout.js'
import {makeGizmo} from './gizmo.js'
import {boardLabelPoint,facePoint,lessonBack} from './model-faces.js'
import {lessonFrame} from './bench-framing.js'

const clamp=(v,m,M)=>Math.max(m,Math.min(v,M))
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
export class Stage {
 constructor(host,onUse,update,models={}){
  this.models=models
  this.update=update
  this.host=host;this.onUse=onUse
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
  this.renderer=renderer;renderer.setClearColor(0x000000,0);renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.025
  this.canvas=renderer.domElement;this.canvas.tabIndex=0
  this.canvas.setAttribute('aria-label','三维模型。拖动旋转，右键拖动平移，滚轮或双指缩放。方向键旋转，Home 键复位。')
  this.pan=[0,0]
  host.prepend(this.canvas)
  this.labels=host.querySelector('.labels')
  const scene=this.scene=new T.Scene()
  scene.fog=null
  this.camera=new T.PerspectiveCamera(30,1,.1,65)
  scene.environment=studioEnvironment()
  scene.environmentIntensity=.46
  scene.add(new T.HemisphereLight(0xfffcf7,0xa0a0a2,.74))
  const light=new T.DirectionalLight(0xffffff,1.24);light.position.set(-3,6,5);scene.add(light)
  const rim=new T.DirectionalLight(0xfff5ec,1.12);rim.position.set(2,4,-4);scene.add(rim)
  const point=new T.PointLight(0xc1e6ff,6,8);point.position.set(-3,1.7,1);scene.add(point)
  this.footprint=createFootprint(scene,renderer,()=>this.ask());this.lamps=[light,rim,point];this.applyTheme(document.documentElement.dataset.theme||'amber')

  this.pose=this.target=[0,.3,1];this.showLabels=true
  this.updateGizmo=makeGizmo(document.querySelector('.gizmo'),this);this.zoomLabel=document.querySelector('#scale');this.u=0;this.pointers=new Map();this.bind()
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host)
  if(document.querySelector('.dock'))this.observer.observe(document.querySelector('.dock'))
  this.resize()
 }
 applyTheme(name){
  this.theme=name
  const warm=name==='amber'
  this.lamps[0].color.set(warm?'#fff8e8':'#ffffff')
  this.lamps[1].color.set(warm?'#ffcd90':'#ecf4ff')
  this.lamps[2].color.set(warm?'#fff4eb':'#c1e6ff')
  this.ask()
 }
 resize(){
  const w=this.host.clientWidth,h=this.host.clientHeight
  if(!w||!h)return
  this.w=w;this.h=h;this.labelObstacles=null
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,w*h>1150000?1.26:1.65))
  this.renderer.setSize(w,h,false)
  const dock=document.querySelector('.dock')
  this.dock=dock?dock.offsetHeight+(parseFloat(getComputedStyle(dock).bottom)||0):0
  this.ask()
 }
 load(course,values,step,{fit=true}={}){
  const previousScale=this.k?.pose[2]
  this.course=course;this.step=step;this.u=0
  const k=makeKit()
  if(!this.models[course.id])throw Error('缺少三维课程 '+course.id)
  this.models[course.id](k,values,step)
  if(this.k){this.scene.remove(this.k.root);dispose(this.k.root)}
  this.k=k;this.scene.add(k.root)
  this.frame=null
  this.backLabels=null
  this.labelObstacles=null
  this.showMarkers(k.labels)
  // Each step has its own overview lens. Carry the user's magnification
  // across a rebuild, including any zoom still easing towards its target.
  if(fit){
   this.pan=[0,0]
   this.pose=[this.pose[0],this.pose[1],k.pose[2]]
   this.change(k.pose,!this.ready)
  }else if(previousScale&&previousScale!==k.pose[2]){
   const rebase=([yaw,pitch,z])=>[yaw,pitch,clamp(z/previousScale*k.pose[2],.45,5)]
   this.pose=rebase(this.pose)
   this.target=rebase(this.target)
  }
  this.ready=true
  this.ask()
 }
 showMarkers(rows){
  this.labelRows=rows
  this.labels.replaceChildren()
  for(const l of rows){
   if(l.el){this.labels.append(l.el);continue}
   const el=document.createElement('span');el.className='tag';el.style.setProperty('--t',l.color)
   const txt=document.createElement('b');txt.textContent=l.text;el.append(txt)
   l.el=el;this.labels.append(el)
  }
 }
 change(pose,jump=false){
  this.target=[...pose]
  if(this.inspection&&!this.inspection.selected)this.target[2]=1
  // Recenter yaw along the shorter arc, even after many revolutions.
  this.target[0]=this.pose[0]+Math.atan2(Math.sin(pose[0]-this.pose[0]),Math.cos(pose[0]-this.pose[0]))
  if(jump||reduced)this.pose=[...this.target]
  this.ask()
 }
 zoom(factor){
  if(!this.k)return
  const [a,b,z]=this.target
  this.change([a,b,factor?clamp(z*factor,.45,5):(this.inspection?1:this.k.pose[2])])
 }
 reset(){
  this.pan=[0,0]
  if(this.k)this.change(this.inspection?[this.k.pose[0],this.k.pose[1],1]:this.k.pose)
 }
 setTime(t){this.u=clamp(t,0,1);this.ask()}

 ask(){
  if(!this.raf)this.raf=requestAnimationFrame(t=>{
   this.raf=0
   // A wrapped caption can grow the stage. Resize outside ResizeObserver
   // and position camera controls before measuring label obstacles.
   if(this.controlsHeight!==this.dock){
    this.controlsHeight=this.dock
    this.host.parentElement?.style.setProperty('--controls-height',this.dock+'px')
   }
   this.draw(t)
  })
 }
 draw(t){
  if(!this.k||!this.w)return
  const dt=clamp(t-(this.last||t-16),5,48);this.last=t
  const w=this.w,h=this.h,k=this.k,c=this.camera
  let changed=false
  const move=(x,y)=>{
   if(reduced||Math.abs(x-y)<.0006)return y
   changed=true;return x+(y-x)*(1-Math.exp(-dt*.011))
  }

  this.pose=this.pose.map((x,i)=>move(x,this.target[i]))

  const [yaw,pitch,z]=this.pose
  if(this.inspection){
   this.inspection.draw()
   if(changed)this.ask()
   return
  }
  const angle=yaw,el=pitch
  const goal=new T.Vector3()
  const radius=14.7
  c.position.set(radius*Math.sin(angle)*Math.cos(el),radius*Math.sin(el),radius*Math.cos(angle)*Math.cos(el)).add(goal)
  c.lookAt(goal)
  const available=this.dock?Math.max(h*.47,h-this.dock-58):h-22
  // Building the frame already restores the requested time. A paused
  // orbit, resize or part preview only needs the existing transforms.
  if(!this.frame)this.frame=lessonFrame(k,radius,this.u)
  else if(this.sampledTime!==this.u){k.ticks.forEach(fn=>fn(this.u));k.flush?.()}
  this.sampledTime=this.u
  const sine=this.course.id==='sine'
  const height=Math.max(sine?4.51:4.92,(sine?9.14:8.5)*available/w,
   this.frame(yaw,pitch,w/available)*k.pose[2])*h/available/z
  c.fov=2*Math.atan(height/(2*radius))*180/Math.PI
  c.aspect=w/h
  c.setViewOffset(w,h,-this.pan[0],(this.dock?(this.dock-48)*.5:0)-this.pan[1],w,h)
  c.updateProjectionMatrix();c.updateMatrixWorld()
  if(!this.gizmoPose||this.gizmoPose[0]!==yaw||this.gizmoPose[1]!==pitch){this.updateGizmo(c);this.gizmoPose=[yaw,pitch]}
  if(this.zoomLabel){
   const pct=Math.round(100*z/this.k.pose[2])+'%'
   if(this.zoomLabel.textContent!==pct)this.zoomLabel.textContent=pct
  }
  this.footprint(k,t,this.u,el,this.theme)
  this.renderer.render(this.scene,c)
  this.labels.hidden=!this.showLabels
  if(!this.labels.hidden)this.locate()
  if(changed)this.ask()
 }
 locate(){
  const v=new T.Vector3(),w=this.w,h=this.h,points=[],clear=[]
  const bottom=h-this.dock-7
  // Defer the single part lookup until the model is first turned over.
  const yaw=this.pose[0],rear=Math.cos(yaw)<0
  if(rear)this.backLabels??=lessonBack(this.course.id,this.k.root)
  const rows=rear&&this.backLabels.length?this.backLabels:this.k.labels
  if(this.labelRows!==rows)this.showMarkers(rows)
  let readings
  for(const label of rows){
   const el=label.el
   if(label.offset)v.copy(facePoint(label.text,label.offset,yaw,label.anchor)).applyMatrix4(label.anchor.matrixWorld)
   else label.anchor.getWorldPosition(v)
   if(rear)boardLabelPoint(v,label,this.k)
   v.project(this.camera)
   const x=(1+v.x)*w/2,y=(1-v.y)*h/2
   let show=Math.abs(v.x)<1&&Math.abs(v.z)<1&&y>0&&y<bottom+3
   for(let o=label.anchor;o&&show;o=o.parent)if(!o.visible)show=false
   el.hidden=!show
   if(!show)continue
   const b=el.firstChild
   if(b.textContent!==String(label.text)){b.textContent=label.text;label.w=0}
   label.x=x;label.y=y
   // Reading corners are in the anchor parent's frame. Reproject with
   // the camera without adding them to the cached toolbar rectangles.
   if(label.reading){
    let left=Infinity,right=-Infinity,top=Infinity,lower=-Infinity
    for(const corner of label.reading){
     v.copy(corner).applyMatrix4(label.anchor.parent.matrixWorld).project(this.camera)
     const px=(1+v.x)*w/2,py=(1-v.y)*h/2
     left=Math.min(left,px);right=Math.max(right,px)
     top=Math.min(top,py);lower=Math.max(lower,py)
    }
    readings??=[]
    readings.push({left,right,top,bottom:lower})
   }
   if(this.course.id==='watch'&&label.text.endsWith('针')){
    label.anchor.parent.getWorldPosition(v).project(this.camera)
    handLabel(label,(1+v.x)*w/2,(1-v.y)*h/2,label.anchor.position.y,w,clear)
   }
   points.push(label)
  }
  // Batch measurements before updating transforms. Reuse the measured
  // boxes throughout playback and invalidate on resize or lesson change.
  this.labelObstacles??=obstacles(this.host,'.status,#operation,.viewtools,.zooming,.gizmo')
  for(const p of points)if(!p.w||p.measuredAt!==w){
   const b=p.el.firstChild
   p.w=b.offsetWidth;p.h=b.offsetHeight;p.measuredAt=w
  }
  const blocked=readings?this.labelObstacles.concat(readings):this.labelObstacles
  layoutLabels(points,w,h,{blocked,clear,bottom,top:9})
  for(const {el,box,x,y} of points){
   if(!box){el.hidden=true;continue}
   el.style.transform='translate('+x+'px,'+y+'px)'
   const dx=box.endX-x,dy=box.endY-y
   el.style.setProperty('--len',Math.hypot(dx,dy)+3+'px')
   el.style.setProperty('--ang',Math.atan2(dy,dx)+'rad')
   el.firstChild.style.transform='translate('+(box.left-x)+'px,'+(box.top-y)+'px)'
  }
 }
 bind(){
  const el=this.canvas,map=this.pointers
  const ray=new T.Raycaster();ray.layers.enable(1)
  // A decorative line on the back of a ruler must not intercept a drag
  // a whole model unit away on its front handle.
  ray.params.Line.threshold=.025
  const setRay=e=>{
   const rect=el.getBoundingClientRect()
   ray.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},this.camera)
  }
  const hit=e=>{
   if(this.inspection||!this.k?.controls.size||this.host.hasAttribute('aria-busy'))return null
   setRay(e)
   for(const entry of ray.intersectObjects([...this.k.controls.keys()],true)){
    let o=entry.object
    while(o&&!this.k.controls.has(o))o=o.parent
    let visible=true
    for(let node=entry.object;node;node=node.parent)if(!node.visible)visible=false
    if(o&&visible)return this.k.controls.get(o)
   }
  }
  const plane=new T.Plane(new T.Vector3(0,0,1),0)
  let target=null,down=[0,0],panning=false,tap=false
  const pan=(x,y)=>{
   if(this.inspection&&!this.inspection.selected)return
   this.pan=[clamp(this.pan[0]+x,-this.w*.8,this.w*.8),clamp(this.pan[1]+y,-this.h*.8,this.h*.8)]
   this.ask()
  }
  const drag=e=>{
   setRay(e)
   if(Math.abs(ray.ray.direction.z)<.06)return
   // Each draggable point can occupy its own XY plane.
   plane.constant=-(target.project.planeZ??0)
   const p=ray.ray.intersectPlane(plane,new T.Vector3())
   if(p){
    const vals=target.project(p.x,p.y)
    if(vals)this.update(vals)
    // A drag that scrubs the clock may legitimately cross a chapter.
    if(Number.isFinite(vals?.seek)&&target?.course===this.course)target.step=this.step
   }
  }
  const dist=()=>{const [a,b]=[...map.values()];return a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):0}
  el.addEventListener('contextmenu',e=>e.preventDefault())
  el.addEventListener('pointerdown',e=>{
   if(e.button!==0&&e.button!==2)return
   el.setPointerCapture(e.pointerId);map.set(e.pointerId,[e.clientX,e.clientY])
   panning=e.button===2||e.shiftKey
   tap=map.size===1&&!panning
   target=tap?hit(e):null
   if(target)target={...target,course:this.course,step:this.step}
   down=[e.clientX,e.clientY]
   el.classList.add('moving')
  })
  el.addEventListener('pointermove',e=>{
   if(!map.has(e.pointerId)){
    if(e.pointerType==='mouse')el.style.cursor=(this.inspection&&!this.inspection.selected)||hit(e)?'pointer':'grab'
    return
   }
   if(target&&(target.course!==this.course||target.step!==this.step||this.host.hasAttribute('aria-busy')))target=null
   if(target?.project){drag(e);return}
   if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>6){target=null;tap=false}
   const [x,y]=map.get(e.pointerId),old=dist()
   map.set(e.pointerId,[e.clientX,e.clientY])
   const [a,b,z]=this.target
   if(map.size>1&&old>0){
    pan((e.clientX-x)/2,(e.clientY-y)/2)
    this.change([a,b,clamp(z*dist()/old,.45,5)],true)
   }else if(panning)pan(e.clientX-x,e.clientY-y)
   else this.change([a-(e.clientX-x)*.008,clamp(b+(e.clientY-y)*.008,-1.565,1.565),z],true)
   this.onUse()
  })
  const up=e=>{
   if(tap&&this.inspection&&e.type==='pointerup'&&map.has(e.pointerId))this.inspection.pick(e.clientX,e.clientY)
   if(target&&target.course===this.course&&target.step===this.step&&!this.host.hasAttribute('aria-busy')&&e.type==='pointerup'&&map.has(e.pointerId)){
    if(target.project)drag(e)
    else this.update({[target.index]:target.value})
   }
   map.delete(e.pointerId);target=null;tap=false
   if(!map.size)el.classList.remove('moving')
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,up)
  el.addEventListener('wheel',e=>{
   e.preventDefault();
   const [a,b,z]=this.target
   this.change([a,b,clamp(z*Math.exp(-e.deltaY*.0016),.45,5)])
   this.onUse()
  },{passive:false})
  el.addEventListener('keydown',e=>{
   const step={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key]
   if(step){
    const [a,b,z]=this.target
    if(e.shiftKey)pan(step[0]*200,-step[1]*200)
    else this.change([a+step[0],clamp(b+step[1],-1.57,1.57),z])
   }else if(['+','=','-'].includes(e.key))this.zoom(e.key==='-'?.85:1.18)
   else if(e.key==='Home')this.reset()
   else return
   e.preventDefault();e.stopPropagation();this.onUse()
  })
 }
}
