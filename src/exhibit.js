import {Museum,bindOrbit} from './museum.js'
import {getExhibit} from './showcase.js'
import {$,$$,icon,toast} from './ui.js'
import {layoutLabels,obstacles} from './label-layout.js'

export async function mountExhibit({items,choose,initial,chooseIndex,coverCopy}){
 const host=$('#heroViewport'),canvas=document.createElement('canvas')
 const image=$('.heroFallback')
 // Let the browser paint the selected assembly before WebGL context creation.
 // A slow or missing preview must not block interaction.
 if(!image.dataset.start)await Promise.race([image.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,60))])
 const scene=new Museum(canvas)
 const readout=$('.demoReadout')
 const pin=document.createElement('div'),field=$('#exhibit')
 pin.className='heroAnchor';pin.hidden=true;pin.setAttribute('aria-hidden','true')
 pin.innerHTML='<i></i><b></b>'
 field.append(pin)
 const stem=pin.firstChild,caption=pin.lastChild
 let tracked
 function positionLabel(){
  if(!tracked)return
  const p=tracked.project()
  if(Math.abs(p.z)>1||Math.abs(p.x)>1||Math.abs(p.y)>1){pin.hidden=true;return}
  pin.hidden=false
  if(!tracked.w){
   const base=field.getBoundingClientRect(),r=host.getBoundingClientRect()
   field.style.setProperty('--note-height',readout.offsetHeight+'px')
   Object.assign(tracked,{w:caption.offsetWidth,h:caption.offsetHeight,width:base.width,height:base.height,
    left:r.left-base.left,top:r.top-base.top,blocked:obstacles(host,'.exhibitTools,.dragIndicator,.demoReadout')})
   for(const block of tracked.blocked){
    block.left+=tracked.left;block.right+=tracked.left
    block.top+=tracked.top;block.bottom+=tracked.top
   }
  }
  const x=tracked.x=tracked.left+(p.x+1)*scene.dimensions[0]/2
  const y=tracked.y=tracked.top+(1-p.y)*scene.dimensions[1]/2
  layoutLabels([tracked],tracked.width,tracked.height,{blocked:tracked.blocked})
  const r=tracked.box
  if(!r){pin.hidden=true;return}
  pin.style.transform='translate('+x+'px,'+y+'px)'
  caption.style.transform='translate('+(r.left-x)+'px,'+(r.top-y)+'px)'
  stem.style.width=Math.hypot(r.endX-x,r.endY-y)+2+'px'
  stem.style.transform='rotate('+Math.atan2(r.endY-y,r.endX-x)+'rad)'
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let run=!reduced,prev=0,time=.22,raf=0,spread=0,goal=0,active=true,request=false
 let slide=0,sequence=0
 const loop=t=>{
  raf=0
  if(!active||document.hidden||!host.clientWidth)return
  const dt=Math.min(.075,(t-(prev||t-28))/1000)
  if(dt<.014&&!request){raf=requestAnimationFrame(loop);return}
  prev=t;request=false
  if(run&&goal===0&&spread===0)time+=dt
  spread=reduced?goal:spread+(goal-spread)*(1-Math.exp(-dt*9))
  if(Math.abs(goal-spread)<.0015)spread=goal
  scene.update(time,spread)
  positionLabel()
  if((run&&!goal)||spread!==goal)raf=requestAnimationFrame(loop)
 }
 const draw=()=>{request=true;if(!raf)raf=requestAnimationFrame(loop)}
 const resize=()=>{
  if(!host.clientWidth)return
  const w=host.clientWidth,h=host.clientHeight,dpr=Math.max(1.25,Math.min(window.devicePixelRatio||1,2))
  const old=scene.dimensions
  if(old&&w===old[0]&&h===old[1]&&dpr===old[2])return
  scene.resize(w,h,dpr)
  if(tracked)tracked.w=0
  if(scene.engine)draw()
 }
 const zoom=ratio=>{scene.scale=Math.min(3.75,Math.max(.78,scene.scale*ratio));draw()}
 const hide=()=>{readout.hidden=pin.hidden=true;tracked=null}
 $('button',readout).onclick=hide
 bindOrbit(canvas,scene,{draw,zoom,wheelZoom:false,change:hide,pick:(x,y)=>{
  const info=scene.pick(x,y)
  if(!info)return hide()
  $('.detailJump').href='./lab.html#'+items[slide].id+'/'+encodeURIComponent(info[0])
  $('strong',readout).textContent=info[0];$('span',readout).textContent=info[1];readout.hidden=false
  readout.classList.toggle('leftSide',x>.5)
  caption.textContent=info[0]
  tracked={project:info[2]}
  positionLabel()
 }})
 host.onkeydown=e=>{
  if(e.key==='+'||e.key==='=')zoom(1.22)
  if(e.key==='-')zoom(1/1.22)
  if(e.key==='0')$('.heroReset').click()
  const d={ArrowLeft:[.14,0],ArrowRight:[-.14,0],ArrowUp:[0,.14],ArrowDown:[0,-.14]}[e.key]
  if(d){e.preventDefault();scene.yaw+=d[0];scene.pitch=Math.max(-1.45,Math.min(1.45,scene.pitch+d[1]));draw();hide()}
 }
 const renderIcon=()=>{
  const b=$('.heroSpin')
  b.title=run?'暂停演示':'继续演示';b.setAttribute('aria-label',b.title)
  b.innerHTML=icon(run?'Pause':'Play')
 }
 const mode=name=>{
  if(name!==scene.mode)scene.setMode(name)
  $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===name))
  hide();draw()
 }
 const split=value=>{
  goal=value
  $('.separate').setAttribute('aria-pressed',!!value)
  $('.separate span').textContent=value?'重新组装':'拆解模型'
  hide();draw()
 }
 const changeSlide=async index=>{
  const i=(index+items.length)%items.length,order=++sequence
  const next=items[i]
  host.setAttribute('aria-busy','true')
  const config=await getExhibit(next)
  if(order!==sequence)return
  time=config.start
  scene.load(config,config.coverMode||config.alt||'cut')
  if(!canvas.isConnected){
   // Never swap a transparent, unpainted canvas for the preview. The GPU may
   // still be linking materials long after the first render call returns.
   const gl=scene.renderer.getContext()
   const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   if(fence){
    gl.flush()
    while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED&&!gl.isContextLost()){
     await new Promise(requestAnimationFrame)
    }
    gl.deleteSync(fence)
   }
   if(gl.isContextLost())throw Error('三维上下文未就绪')
   if(run&&image.dataset.start&&image.getAttribute('src').includes('/motion-')){
    time+=((performance.now()-Number(image.dataset.start))/1000)%.5
   }
   resize()
   scene.update(time,0)
   host.append(canvas)
  }
  slide=i;goal=0;spread=0
  coverCopy(i)
  host.removeAttribute('aria-busy')
  image.hidden=true
  image.onload=image.onerror=null
  image.removeAttribute('src')
  $('#exhibit').dataset.scene=config.id
  mode(scene.mode);split(0);draw()
 }
 const change=index=>changeSlide(index).catch(()=>{
  toast('未能打开场景，请检查课堂资源文件是否完整。');host.removeAttribute('aria-busy')
 })
 resize()
 try{await changeSlide(initial)}catch(error){scene.dispose();throw error}
 new ResizeObserver(resize).observe(host)
 new IntersectionObserver(entries=>{active=entries[0].isIntersecting;if(active)draw()}).observe(host)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()})
 document.addEventListener('jianli-overlay',e=>{active=!e.detail;if(active)draw()})
 $$('[data-mode]').forEach(b=>b.onclick=()=>{split(0);mode(b.dataset.mode)})
 $('.separate').onclick=()=>{if(scene.mode!=='cut'&&items[slide].id!=='watch')mode('cut');split(1-goal)}
 $('.heroSpin').onclick=()=>{if(goal)split(0);else run=!run;renderIcon();draw()}
 $('.heroReset').onclick=()=>{scene.reset();mode(items[slide].coverMode||items[slide].alt||'cut');split(0)}
 $('#shuffleScene').onclick=()=>change(chooseIndex(items[slide].id))
 $('#selectScene').onclick=()=>choose(slide,change)
 $$('.slide [data-delta]').forEach(b=>b.onclick=()=>change(slide+(+b.dataset.delta)))
 canvas.ondblclick=$('.heroReset').onclick
 window.addEventListener('pagehide',e=>{if(!e.persisted){active=false;cancelAnimationFrame(raf);scene.dispose()}})
 renderIcon()
}
