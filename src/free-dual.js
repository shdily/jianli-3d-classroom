import {dispose} from './primitives.js'

// Both assemblies use the same WebGL context, camera pose and elapsed
// demonstration time. Only an explicit comparison builds the second model.
export function dualView(view,frame,lab){
 const labels=frame.querySelector('.freeCaptions')
 const {renderer,scene}=view
 const captionHeight=28
 let fixed,setup,region
 // Time drives the mechanism, while rotation and zoom only move the
 // camera. A shorter run in a comparison can also finish before its peer.
 const drawnAt=new WeakMap()
 function update(model,time){
  const t=Math.min(time,model.duration??Infinity)
  if(drawnAt.get(model)===t)return false
  model.update(t)
  drawnAt.set(model,t)
  return true
 }
 function close(){
  if(!fixed)return
  scene.remove(fixed.root)
  dispose(fixed.root)
  fixed=setup=region=null
  labels.hidden=true
  frame.classList.remove('dual')
 }
 function open(values){
  const next=lab.create(values.slice())
  close()
  fixed=next;setup=values.slice()
  scene.add(fixed.root)
  fixed.root.visible=false
  frame.classList.add('dual')
  labels.hidden=false
 }
 function describe(values,isTask){
  if(!fixed)return
  const changes=lab.slots.flatMap((s,i)=>setup[i]===values[i]?[]:[i])
  const suffix=(group,i)=>{
   const s=lab.slots[i]
   return s.name+' · '+s.options[group[i]]
  }
  const [a,b]=labels.children
  a.textContent=(isTask?'A':'固定')+'　'+(changes.length===1?suffix(setup,changes[0]):'原有搭配')
  b.textContent=(isTask?'B':'当前')+'　'+(changes.length===1?suffix(values,changes[0]):changes.length?'改动 '+changes.length+' 处':'搭配相同')
  a.title=a.textContent;b.title=b.textContent
 }
 function draw(time){
  const current=view.k,full=view.dimensions,camera=view.camera
  if(!full)return
  const [width,height,dpr]=full
  if(!fixed){
   camera.aspect=width/height
   view.draw(undefined,undefined,update(current,time))
   return
  }
  const stack=width<=620
  const w=stack?width:Math.floor(width/2)
  const h=(stack?Math.floor(height/2):height)-captionHeight
  if(w<=0||h<=0)return
  region={left:stack?0:width-w,top:height-h,w,h}
  view.dimensions=[w,h,dpr]
  camera.aspect=w/h
  renderer.clear()
  renderer.setScissorTest(true)
  try{
   function panel(model,x,y){
    view.k=model
    fixed.root.visible=model===fixed
    current.root.visible=model===current
    renderer.setViewport(x,y,w,h)
    renderer.setScissor(x,y,w,h)
    // A paused camera move can reuse this model's instance transforms.
    // Refresh each panel independently, once its root is visible.
    view.draw(undefined,undefined,update(model,time))
   }
   panel(fixed,0,stack?height-h-captionHeight:0)
   panel(current,region.left,0)
  }finally{
   fixed.root.visible=false;current.root.visible=true
   view.k=current;view.dimensions=full
   renderer.setScissorTest(false)
   renderer.setViewport(0,0,width,height)
  }
 }
 function local(x,y){
  if(!fixed)return [x,y]
  if(!region)return
  const [width,height]=view.dimensions
  const u=(x*width-region.left)/region.w,v=(y*height-region.top)/region.h
  if(u>=0&&v>=0&&u<=1&&v<=1)return [u,v]
 }
 return {open,close,draw,describe,local,get active(){return !!fixed},
  get panelSize(){return region?[region.w,region.h]:view.dimensions},
  get duration(){return fixed?(fixed.duration??Infinity):0}}
}
