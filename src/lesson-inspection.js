import {$,icon,toast} from './ui.js'
import {lessonSheet,LessonInspection} from './lesson-parts.js'
import {assemblyNotes} from './lazy-models.js'
import {guideFor} from './field-guide.js'

export function installInspection(stage,{interact,pause,resume,operation}){
 const button=$('#disassemble'),shelf=$('#partShelf'),bar=$('#partBar'),panel=$('.stage')
 // Immediately after a two-finger gesture Chromium may deliver the reset
 // tap without a click. Forward only a short, stationary, single tap.
 const reset=$('#reset')
 let tap
 reset.addEventListener('touchstart',e=>{
  tap=stage?.inspection?.selected&&e.touches.length===1?{point:e.touches[0],time:e.timeStamp}:null
 },{passive:true})
 reset.addEventListener('touchmove',e=>{
  const finger=e.touches[0]
  if(tap&&(e.touches.length!==1||Math.hypot(finger.clientX-tap.point.clientX,finger.clientY-tap.point.clientY)>8))tap=null
 },{passive:true})
 reset.addEventListener('touchcancel',()=>{tap=null})
 reset.addEventListener('touchend',e=>{
  const start=tap
  tap=null
  if(!start||!stage?.inspection?.selected||e.touches.length||e.timeStamp-start.time>500)return
  const end=e.changedTouches[0]
  if(end.identifier!==start.point.identifier||Math.hypot(end.clientX-start.point.clientX,end.clientY-start.point.clientY)>8)return
  if(!reset.contains(document.elementFromPoint(end.clientX,end.clientY)))return
  e.preventDefault()
  reset.click()
 },{passive:false})
 let playback=null,terms=[]
 const observer=new ResizeObserver(()=>stage?.ask())
 observer.observe(shelf)
 const pressed=on=>{
  shelf.hidden=bar.hidden=!on
  panel.classList.toggle('inspecting',on)
  button.setAttribute('aria-pressed',on)
  button.title=on?'合拢模型并返回刚才的时刻':'拆分当前模型'
  $('span',button).textContent=on?'合拢':'拆分'
 }
 function describe(){
  const s=stage.inspection
  const solo=s.selected
  const name=solo?.name
  const term=name&&terms.find(([n])=>n===name||n.length>=2&&name.includes(n))
  $('#partTitle').textContent=name||'拆分观察 · '+s.items.length+' 组'
  $('#partNote').textContent=solo?(solo.note||term?.[1]||'拖动看背面，双指或滚轮放大。合拢可回到刚才的位置。'):'点选一组单独观察。各组分别缩放，大小请以合拢视图为准。'
  $('#partPage').textContent=solo?(s.index+1)+' / '+s.items.length:(s.page+1)+' / '+s.totalPages
  $('.partText',bar).scrollTop=0
  $('#allPieces').hidden=!solo
  const pages=!!solo||s.totalPages>1
  $('.partNav').hidden=!pages
  for(const [id,where] of [['#prevPiece','上一'],['#nextPiece','下一']]){
   $(id).setAttribute('aria-label',where+(solo?'组':'页'))
   $(id).title=where+(solo?'组':'页')
  }
  panel.classList.toggle('singlePiece',!!solo)
  $('#operation').textContent=solo?'拖动旋转 · 滚轮缩放':'分组展示 · 拖动旋转'
 }
 function select(i,page){
  if(!stage.inspection)return
  stage.inspection.show(i,page)
  describe()
 }
 function move(delta){
  const s=stage.inspection
  if(!s)return
  const loop=(i,max)=>(i+delta+max)%max
  if(s.selected)select(loop(s.index,s.items.length))
  else select(-1,loop(s.page,s.totalPages))
 }
 function close(restore=false){
  if(!stage?.inspection)return
  stage.inspection.dispose()
  stage.inspection=null
  pressed(false)
  panel.classList.remove('singlePiece')
  operation()
  if(restore)resume(playback)
  playback=null
 }
 button.onclick=()=>{
  if(!stage?.k||!stage.host.dataset.ready)return
  if(stage.inspection)return close(true)
  interact()
  const state=pause()
  // Freeze exactly the frame the slider displays, including animated batches.
  stage.draw(performance.now())
  const sheet=lessonSheet(stage.k,stage.course,assemblyNotes[stage.course.id])
  if(!sheet.list.length){
   sheet.dispose();resume(state)
   return toast('这一帧没有可见部件，请更换观察进度。')
  }
  playback=state
  terms=[];pressed(true)
  const view=stage.inspection=new LessonInspection(stage,sheet,shelf,select)
  describe()
  guideFor(stage.course.id).then(g=>{
   if(stage.inspection===view){terms=g?.terms||[];describe()}
  }).catch(()=>{})
 }
 $('#prevPiece').onclick=()=>move(-1)
 $('#nextPiece').onclick=()=>move(1)
 $('#allPieces').onclick=()=>select(-1)
 function key(e){
  if(!stage?.inspection)return false
  if(e.key==='Escape')stage.inspection.selected?select(-1):close(true)
  else if(e.key==='ArrowLeft')move(-1)
  else if(e.key==='ArrowRight')move(1)
  else if(e.code==='Space')close(true)
  else return false
  e.preventDefault()
  return true
 }
 return {close,key}
}
