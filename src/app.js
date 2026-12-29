import {catalog,sources,stageOf,gradeOf,normalize,sineFormula} from './library.js'
import {missions} from './missions.js'
import {preferredLevel,chooseLevel} from './levels.js'
import {explore} from './explore.js'
import {classroom} from './classroom.js'
import {loadModel,loadedModels} from './lazy-models.js'
import {fieldGuide} from './field-guide.js'
import {makeComparison} from './trials.js'
import {detailFor,evidenceHTML} from './evidence.js'
import {launchFeedback} from './feedback.js'
import {Stage} from './stage.js'
import {installInspection} from './lesson-inspection.js'
import {createPlayer} from './instrument-sound.js'
import {$,$$,icon,drawIcons,esc,read,save,num,download,toast} from './ui.js'
drawIcons()
const app=$('#app'),dialog=$('dialog'),body=$('.popbody'),board=$('.board'),play=$('#play')
const saved=read('history',{}),savedPref=read('prefs',{})
const data={},prefs={brand:typeof savedPref.brand==='string'?savedPref.brand.slice(0,12):'见理',playlist:[]}
for(const c of catalog){
 if(Array.isArray(savedPref.playlist)&&savedPref.playlist.includes(c.id))prefs.playlist.push(c.id)
 const entry=saved?.[c.id]
 if(entry&&Array.isArray(entry.seen)&&typeof entry.notes==='string')data[c.id]={...entry,
   seen:[...new Set(entry.seen.filter(i=>[0,1,2,3].includes(i)))],step:[0,1,2,3].includes(entry.step)?entry.step:0}
}
prefs.playlist.sort((a,b)=>savedPref.playlist.indexOf(a)-savedPref.playlist.indexOf(b))
const find=id=>catalog.find(c=>c.id===id)
const lessons=[...catalog].sort((a,b)=>b.grade-a.grade||a.subject.localeCompare(b.subject,'zh-CN'))
const send=action=>window.dispatchEvent(new CustomEvent('jianli',{detail:{action,id:course.id}}))
let course,values,lesson,record,step=0,u=0,tab=0,playing=false,speed=1,view=0,snapshot
let missionState='',answer=-1,stage,timer=0,previous,used=false,finished=false,speech=false,voice
let sheetSeconds=10,raf=0,comparison
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let preview=false,inView=true,customView=false
const tts=window.speechSynthesis
const player=createPlayer(updateParams)
let strikeFrame=0
function interact(){if(!used){send('interact');used=true}}
function aim(){if(!stage?.inspection)customView=true;interact()}
const initial=location.hash.slice(1)
const inquiryId=new URLSearchParams(location.search).get('activity')
const currentLesson=find(initial)||find(read('lastLesson',''))||find('turbofan')
let pendingLanding=['history','classroom','paths','settings','catalog','suggest'].includes(initial)
// Share the in-flight model request with loadScene while the GPU starts up.
if(!pendingLanding)loadModel(currentLesson.id).catch(()=>{})
try{stage=new Stage($('#viewport'),aim,updateParams,loadedModels)}catch(e){console.error(e);$('#fallback').hidden=false}
const inspection=installInspection(stage,{
 interact,operation:showOperation,
 pause:()=>{const saved={playing,preview,view,customView};stop();view=0;return saved},
 resume:s=>{
  view=s.view;customView=s.customView
  if(s.playing&&!(s.preview&&reduced.matches))start(s.preview,false)
 }
})
let request=0
function loadScene(fit=true){
 if(!stage)return
 inspection.close()
 $('#disassemble').disabled=true
 const seq=++request
 const c=course
 const mount=()=>{
  $('#stageLoading').hidden=true;$('#fallback').hidden=true
  stage.load(c,values,step,{fit:fit||stage.course!==c})
  stage.setTime(u)
  $('#viewport').removeAttribute('aria-busy')
  $('#viewport').dataset.ready=c.id
  $('#disassemble').disabled=false
  schedule()
 }
 delete $('#viewport').dataset.ready
 if(loadedModels[c.id]){mount();return}
 $('#stageLoading').hidden=false
 $('#viewport').setAttribute('aria-busy','true')
 loadModel(c.id).then(()=>{
  if(request!==seq)return
  mount()
  showOperation()
 }).catch(err=>{
  if(request!==seq)return
  stop();console.error(err);$('#stageLoading').hidden=true
  $('#viewport').removeAttribute('aria-busy')
  $('#fallback').hidden=false;$('#fallback').textContent='此课模型未能加载，请保留整个课堂文件夹，刷新后重试。讲解和练习仍可使用。'
 })
}
function brand(){
 $('#brandName').textContent=prefs.brand||'见理';document.title=(prefs.brand||'见理')+' 3D · 互动课堂'
}
brand()
const themes={amber:'琥珀暖光',ivory:'纯白展台',charcoal:'石墨灰'}
function applyTheme(name){
 document.documentElement.dataset.theme=name
 stage?.applyTheme(name)
 $('#theme').title=themes[name]+' · 点击切换展台底色'
}
applyTheme(Object.hasOwn(themes,read('theme',''))?read('theme','ivory'):'ivory')
$('#theme').onclick=()=>{
 const ids=Object.keys(themes)
 const next=ids[(ids.indexOf(document.documentElement.dataset.theme)+1)%ids.length]
 save('theme',next);applyTheme(next);toast(themes[next])
}
let inquiry
function go(id,params,at=0,task=null){
 const next=find(id);if(!next)return
 pendingLanding=false
 cancelAnimationFrame(raf)
 close();stop();snapshot=null;$('#snap').removeAttribute('aria-pressed');$('#snap span').textContent='拍快照'
 course=next;missionState='';used=finished=customView=false;answer=-1;tab=0;step=-1
 inquiry=task
 $('#inquiryTab').hidden=!task
 if(task)tab=4
 app.dataset.level=stageOf(course.grade)
 player.load(course)
 app.classList.toggle('musical',!!player.hint)
 values=normalize(course,params||[])
 record=data[id]??={seen:[],notes:'',attempts:0,correct:false}
 record.last=Date.now()
 if(location.hash!=='#'+id||!task&&location.search.includes('activity='))try{
  const destination=new URL(location.href)
  if(!task)destination.searchParams.delete('activity')
  destination.hash=id
  history.replaceState(null,'',destination.href)
 }catch{}
 $('#subject').textContent=(course.grade>12?'大学':gradeOf(course.grade))+'  ·  '+course.subject
 $('h1').textContent=course.title
 const lab=({piston:'piston',crank:'piston',valves:'piston',firing:'piston',drone:'drone',hover:'drone',attitude:'drone',yaw:'drone',watch:'watch',edrive:'edrive',station:'station',turbofan:'turbofan',submarine:'submarine'})[id]
 const linked=__EXPERIMENTS__.filter(x=>x.related.includes(id))
 $('#lessonLab').hidden=!lab&&!linked.length
 if(lab||linked.length){
  $('#lessonLab').href=lab?'./lab.html#'+lab:'./experiment.html#'+linked[0].id
  $('#lessonLab').innerHTML=icon(lab?'Layers3':'FlaskConical')+(lab?'拆件台':'做实验')+icon('ArrowUpRight')
  $('#lessonLab').title=lab?'进入工程拆件台':linked[0].name
 }
 $('#guide').hidden=!__GUIDE_FILES__[id]
 const paramsEl=$('.params')
 paramsEl.classList.toggle('trio',values.length===3)
 paramsEl.hidden=!values.length
 paramsEl.innerHTML=course.params.map(({label,min,max,step},i)=>
  '<label class="param"><span>'+esc(label)+'</span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" aria-label="'+esc(label)+'" data-idx="'+i+'"><output></output></label>').join('')
 routes.refresh(course);room.badge()
 refresh()
 seek(at)
 save('lastLesson',course.id);send('open')
 if(stage&&!reduced.matches)start(true)
 if(window.innerWidth<=940)window.scrollTo({top:0,behavior:'instant'})
}
function refresh(){
 lesson=course.build(values)
 player.refresh(values)
 sheetSeconds=Math.max(9,Math.ceil(Math.max(...lesson.steps.map(s=>s.body.length))/4.8))
 $('#question').textContent=tab===4?inquiry.x.question:lesson.question

 $$('.param').forEach((el,i)=>{
  const input=$('input',el);const spec=course.params[i]
  if(course.id==='fraction'&&i===1)input.max=values[0]
  input.style.setProperty('--period',100/Math.min(24,Math.max(1,Math.round((input.max-input.min)/spec.step)))+'%')
  input.value=values[i]
  setRange(input);$('output',el).textContent=values[i]+(spec.unit&&spec.unit!=='°'&&spec.unit!=='%'?' ':'')+spec.unit
 })
 record.values=values.slice();save('history',data)
}
$('.params').oninput=e=>{
 if(!e.target.matches('input'))return
 updateParams({[e.target.dataset.idx]:+e.target.value})
}
function updateParams(changes){
 inspection.close()
 if(Number.isFinite(changes?.seek)){interact();stop();seek(changes.seek,false);return}
 const newValues=Object.assign([...values],changes)
 const same=newValues.every((v,i)=>v===values[i])
 if(same&&!player.hint)return
 interact();missionState=''
 if(course.id==='line'&&!newValues[0])newValues[0]=values[0]>0?-1:1
 if(!same){values=normalize(course,newValues);refresh()}
 if(playing&&speech)stop()
 if(player.hint){
  player.play(values)
  cancelAnimationFrame(strikeFrame)
  if(!reduced.matches){
   u=0;progress()
   if(!playing){
    const start=performance.now()
    const strike=t=>{
     u=Math.min(.25,(t-start)/3200)
     progress()
     if(u<.25)strikeFrame=requestAnimationFrame(strike)
    }
    strikeFrame=requestAnimationFrame(strike)
   }
  }
  if(same)return
 }
 cancelAnimationFrame(raf)
 raf=requestAnimationFrame(()=>{loadScene(false);displayStep();progress()})
}
function setRange(input){input.style.setProperty('--fill',100*(input.value-input.min)/Math.max(.000001,input.max-input.min)+'%')}
function showOperation(){
 const modes=stage?.k&&stage.course===course?[...stage.k.controls.values()]:[]
 const op=course.id==='sine'?'拖动座舱或曲线圆点':modes.some(m=>m.project)?'可拖动标记调整':'可点选模型调整'
 $('#operation').textContent=player.hint||(modes.length?op:'拖动旋转 · 滚轮缩放')
}
function displayStep(){
 const s=lesson.steps[step]
 $('#live').textContent=course.id==='sine'?sineFormula(values):
  course.id==='cylinder'?'V = πr²h':course.id==='cone'?'V = πr²h / 3':course.id==='pythagoras'?'a² + b² = c²':s.title
 showOperation()
 $('#segment').innerHTML='<em>'+num(step+1)+' / 04</em>'+esc(s.title)
 $('.caption').textContent=s.body
 renderTab()
}
// Load the extended explanations only when requested. Keep the original
// parameter vector while the learner toggles between the two observations.
const readingLevels={
 小学:['动手试一试','先看一看','为什么呢','换一换'],
 初中:['观察与原理','观察现象','原因','改变一个量'],
 高中:['原理与对照','观察重点','数量关系','控制变量'],
 大学:['模型与推导','观察对象','原理与推导','单变量检验']
}
let reading
async function openReading(button,panel){
 const state=reading
 panel.hidden=false
 button.setAttribute('aria-expanded','true')
 panel.textContent='正在打开原理卡…'
 let api
 try{api=await import(/* webpackChunkName: "principle-guide" */ './principle-guide.js')}
 catch{
  if(panel.isConnected)panel.textContent='原理卡加载失败，请检查课堂文件是否完整。收起后可再试。'
  return
 }
 if(!panel.isConnected||state!==reading)return
 const level=app.dataset.level,[,focus,why,tryIt]=readingLevels[level]
 const simple=level==='小学',advanced=course.grade>9
 const same=vector=>vector?.every((n,i)=>n===values[i])
 if(!same(state.a)&&!same(state.b))Object.assign(state,api.comparisonFor(course,values))
 const {a,b,index}=state
 const inB=same(b)
 const {observe,explain,check}=api.principleGuide(course,a,step)
 const param=course.params[index]
 const print=v=>esc(v[index]+param.unit)
 let pair=''
 if(advanced){
  const samples=[a,b].map(v=>course.build(v).steps)
  // Some steps only state a fixed condition. Identify the step that
  // actually shows a change, keeping the current lesson frame intact.
  const n=[step,3,2,1,0].find(j=>samples[0][j].formula!==samples[1][j].formula)
  // The organelle selector indexes the four structures. Rotating a
  // molecule changes its projection, leaving the measured angle invariant.
  const structure=course.id==='chloroplast'
  const caption=structure?'按所选结构对照':course.id==='methane'?'视角改变，实际键角保持不变':
   n==null?'观察模型的变化，公式保持不变':n!==step?'对照第 '+(n+1)+' 步的结果':''
  const result=(v,i)=>samples[i][structure?v[index]-1:course.id==='methane'?3:n??step].formula
  pair=(caption?'<small>'+caption+'</small>':'')+'<div class="readingPair">'+[a,b].map((v,i)=>
   '<div'+(same(v)?' aria-current="true"':'')+'><b>'+(i?'B':'A')+' · '+esc(param.label)+' '+print(v)+'</b><span>'+esc(result(v,i))+'</span></div>').join('')+'</div>'
 }
 const limits=level==='大学'?'<details'+(state.showLimits?' open':'')+'><summary>模型假设与适用范围</summary><p>'+esc(course.limit)+'</p></details>':''
 const reason='<div class="readingWhy"><b>'+why+'</b><p>'+esc(explain)+'</p>'+limits+'</div>'
 const action='<div class="readingAction"><b>'+tryIt+'</b><p>'+esc(check)+'</p>'+pair+
  '<button id="switchReading" class="bordered" data-sample="'+(inB?'B':'A')+'">'+icon(inB?'RotateCcw':'SlidersHorizontal')+
  (inB?(simple?'换回原来':'恢复原值'):(simple?'试一试':'换成对照值'))+' · '+print(inB?a:b)+'</button></div>'
 panel.innerHTML='<p class="readingCue"><b>'+focus+'</b>'+esc(observe)+'</p>'+(simple?action+reason:reason+action)
 const details=$('details',panel)
 if(details)details.ontoggle=()=>{state.showLimits=details.open}
 const swap=$('#switchReading',panel)
 swap.onclick=()=>{
  if(state!==reading||!same(inB?b:a))return
  stop();state.refocus=true
  updateParams({[index]:(inB?a:b)[index]})
 }
 if(state.refocus){state.refocus=false;swap.focus({preventScroll:true})}
}
// A trial runs one complete observation. Stay on its last frame until
// the learner repeats it or switches conditions. No chapter is completed.
function trialMoment(task=inquiry){return reduced.matches?(task.x.course==='watch'?.999999:.68):0}
function chooseTrial(vector,n,i){
 stop();inspection.close();interact();cancelAnimationFrame(raf)
 values=normalize(course,vector);missionState='';refresh()
 const refit=step!==n
 step=-1;seek(n+trialMoment(),refit)
 if(!reduced.matches)start(true)
 if(player.hint)player.play(values)
 board.querySelector('[data-trial="'+i+'"]')?.focus({preventScroll:true})
}
$('#inquiryTab').onclick=()=>{
 if(!inquiry)return
 setTab(4)
 if(step!==inquiry.x.step)chooseTrial(inquiry.x.a,inquiry.x.step,0)
}
function renderTab(){
 if(inquiry){
  $('#question').textContent=tab===4?inquiry.x.question:lesson.question
  $('#inquiryTab').setAttribute('aria-pressed',tab===4)
 }
 $('aside').classList.toggle('trialBoard',tab===4)
 $$('[data-tab]').forEach(el=>{const on=+el.dataset.tab===tab;el.classList.toggle('active',on);el.setAttribute('aria-pressed',on)})
 $('.back').disabled=step===0&&!tab
 $('.back').innerHTML=icon('ChevronLeft')+(tab?'返回讲解':'上一步')
 const nextText=room.currentTask()&&(tab===1||tab===3)?(tab===3?'做随堂练习':'查看任务'):routes.atEnd()?'回顾路线':'下一课'
 $('.next').innerHTML=(tab===3?(missionState==='ok'?nextText:'验证结果'):tab?nextText:step===3?'做随堂练习':'下一步')+icon('ArrowRight')
 $('#stepCount').textContent=num(step+1)+' / 04'
 $('#chapters').innerHTML=lesson.steps.map((s,i)=>{
  const state=i===step?'active':i<step&&record.seen.includes(i)?'done':''
  return '<button class="step '+state+'" data-step="'+i+'" aria-current="'+(i===step?'step':'false')+'"><span class="num">'+(state==='done'?icon('Check'):num(i+1))+'</span><span>'+esc(s.title)+'</span></button>'
 }).join('')
 $('aside').classList.toggle('activity',tab===1||tab===2)
 if(tab||reading?.course!==course||reading?.step!==step)reading=null
 if(tab===0){
  const s=lesson.steps[step]
  board.innerHTML='<div class="talk"><div class="stepHeading"><strong><span>'+num(step+1)+'</span>'+esc(s.title)+'</strong>'+
   '<button id="whyStep" aria-controls="stepReading" aria-expanded="false">'+readingLevels[app.dataset.level][0]+icon('ChevronDown')+'</button></div><p>'+esc(s.body)+'</p></div>'+
   '<div class="formula">'+esc(s.formula)+'</div><div id="stepReading" hidden></div>'
  const button=$('#whyStep',board),panel=$('#stepReading',board)
  if(reading)openReading(button,panel)
  button.onclick=()=>{
   if(reading){
    reading=null;panel.hidden=true;button.setAttribute('aria-expanded','false')
   }else{
    stop();interact()
    reading={course,step}
    openReading(button,panel)
   }
  }
 }else if(tab===4&&inquiry){
  inquiry.render(board,values,step,chooseTrial,show)
 }else if(tab===3){
  const m=missions[course.id]
  const title=missionState==='ok'?'挑战成功':'调节滑块完成挑战'
  const message=missionState==='ok'?m.why:missionState==='try'?'条件还没有全部满足。'+m.hint:missionState==='hint'?m.hint:m.prompt
  board.innerHTML='<div class="talk challenge"><strong>'+icon(missionState==='ok'?'CircleCheckBig':'Orbit')+title+'</strong><p role="status">'+esc(message)+'</p></div><button class="bordered" id="hint">'+(missionState?'看目标':'提示')+'</button>'
  $('#hint').onclick=()=>{missionState=missionState?'':'hint';renderTab()}
 }else if(tab===1){
  const [q,opts,key,reason]=course.quiz
  board.innerHTML='<div class="quiz"><h3>'+esc(q)+'</h3>'+opts.map((v,i)=>'<button class="choice '+(answer===i?i===key?'correct':'retry':'')+'" data-answer="'+i+'"><b>'+'ABC'[i]+'</b>'+esc(v)+'</button>').join('')+
   (answer<0?'<p class="muted">选一个答案，看看刚才观察到的规律能否用在新问题上。</p>':'<div role="status" class="explain"><strong>'+(answer===key?'答对了！':'再想一想')+'</strong><p>'+esc(reason)+'</p></div>')+'</div>'
 }else{
  board.innerHTML='<div class="notes"><h3>我的观察</h3><p>留在这台设备上，随输入自动保存。</p><textarea rows="6" maxlength="2400" placeholder="我改变了什么？图形怎么变？还有哪些疑问？" aria-label="课程笔记"></textarea><button class="bordered" id="clip">'+icon('NotebookPen')+'记下本步算式</button></div>'
  const note=$('textarea',board);note.value=record.notes
  note.oninput=()=>{record.notes=note.value;save('history',data)}
  $('#clip').onclick=()=>{note.value=(note.value+(note.value?'\n':'')+lesson.steps[step].formula).slice(0,2400);note.oninput()}
 }
}
function setTab(i){inspection.close();if(i||tab===4)stop();missionState='';tab=i;board.scrollTop=0;renderTab()}
$('nav').onclick=e=>{const el=e.target.closest('[data-tab]');if(el)setTab(+el.dataset.tab)}
$('#chapters').onclick=e=>{
 const b=e.target.closest('[data-step]')
 if(!b)return
 stop();interact();if(tab)setTab(0);selectStep(+b.dataset.step)
}
board.onclick=e=>{
 const pick=e.target.closest('[data-answer]')

 if(pick){
  answer=+pick.dataset.answer;record.attempts++;send('quiz');room.record('answer',answer)
  if(answer===course.quiz[2]){record.correct=true;send('correct')}
  save('history',data);renderTab()
 }
}
function nextCourse(){
 if(routes.next())return
 const list=prefs.playlist.includes(course.id)?prefs.playlist.map(find):lessons
 const idx=list.indexOf(course);go(list[(idx+1)%list.length].id)
}
function selectStep(index){
 seek(index)
 if(player.hint)player.play(values)
}
$('.back').onclick=()=>{if(tab)return setTab(0);interact();stop();selectStep(Math.max(step-1,0))}
$('.next').onclick=()=>{
 if(tab===3&&missionState!=='ok'){
  interact()
  missionState=missions[course.id].test(values)?'ok':'try'
  if(missionState==='ok'){
   record.mission=true;room.record('values',[...values])
   record.evidence={values:[...values],version:course.version,checkedAt:Date.now(),task:missions[course.id].prompt,reason:missions[course.id].why}
   save('history',data)
  }
  renderTab();return
 }
 if(room.currentTask()&&tab===3)return setTab(1)
 if(room.currentTask()&&tab===1)return room.report()
 if(tab)return nextCourse()
 stop();interact()
 if(step===3){seek(4);setTab(1)}
 else selectStep(step+1)
}
function clock(n){return num(Math.floor(n/60))+':'+num(Math.floor(n%60))}
function progress(){
 const f=step+u,slider=$('#timeline')
 slider.value=Math.round(f*1000);setRange(slider)
 document.documentElement.style.setProperty('--elapsed',(25*f)+'%')
 const stamp=clock(f*sheetSeconds)+' / '+clock(4*sheetSeconds)
 if($('#time').textContent!==stamp)$('#time').textContent=stamp
 stage?.setTime(u)
}
function seek(time,fit=true,automatic=false){
 inspection.close()
 time=Math.min(4,Math.max(time,0))
 const i=Math.min(3,Math.floor(time));u=time-i
 if(i!==step){
  step=i
  if(fit){view=0;customView=false}
  if(!automatic){
   if(!record.seen.includes(i))record.seen.push(i)
   record.step=i;save('history',data)
  }
  loadScene(fit)
  displayStep()
  if(playing&&!automatic){
   if(player.hint)player.play(values)
   if(speech)speak()
  }
 }
 progress()
 if(time===4){
  if(!finished&&record.seen.length===4){finished=true;record.finished=true;save('history',data);send('finish')}
  stop()
 }
}
function speak(){
 if(!speech||!voice||!tts)return
 tts.cancel()
 const msg=new SpeechSynthesisUtterance(lesson.steps[step].body.replace(/π/g,'派').replace(/cm/g,'厘米').replace(/θ/g,'西塔').replace(/°/g,'度'))
 msg.voice=voice;msg.lang=voice.lang;msg.rate=Math.min(2,speed*1.04)
 tts.speak(msg)
}
function stop(){
 cancelAnimationFrame(strikeFrame);player.silence()
 cancelAnimationFrame(timer);timer=0
 if(speech)tts?.cancel()
 playing=preview=false
 playbackIcon()
}
function playbackIcon(){
 play.innerHTML=icon(playing?'Pause':'Play')
 play.title=playing?(preview?'暂停自动演示':'暂停讲解'):'播放讲解'
 play.setAttribute('aria-label',play.title)
 play.dataset.state=preview?'preview':playing?'play':'paused'
}
// A silent loop shows the motion on entry. Only an explicit playback,
// chapter selection or seek may advance the learner's saved progress.
function schedule(){
 if(!playing||timer||document.hidden||!inView||$('#stageLoading').hidden===false)return
 previous=performance.now()
 timer=requestAnimationFrame(advance)
}
function start(auto,report=true){
 cancelAnimationFrame(strikeFrame)
 playing=true;preview=auto
 playbackIcon()
 if(!auto){
  if(report){
   send('play')
   if(player.hint)player.play(values)
  }
  speak()
 }
 schedule()
}
function advance(t){
 if(!playing||document.hidden||!inView){timer=0;return}
 if(t-previous>=14){
  const delta=Math.min((t-previous)/1000,.25);previous=t
  const next=step+u+delta*speed/sheetSeconds
  if(tab===4&&step===inquiry.x.step){
   u=Math.min(1,next-step);progress()
   if(u===1)stop()
  }else seek(preview?next%4:next,!customView,preview)
 }
 timer=playing?requestAnimationFrame(advance):0
}
play.onclick=()=>{
 if(playing)return stop()
 if(tab===4){
  if(step!==inquiry.x.step)seek(inquiry.x.step)
  else if(u>=.99999){u=0;progress()}
  start(false);return
 }
 if(tab&&tab!==3)setTab(0)
 if(step+u>=4){seek(0);finished=false}
 start(false)
}
$('#timeline').oninput=e=>{stop();interact();seek(+e.target.value/1000)}
// Audition the final position once, not every pixel of a scrub.
$('#timeline').onchange=()=>{if(player.hint)player.play(values)}
$('#rate').onclick=()=>{const speeds=[1,1.25,1.5,2,.75];speed=speeds[(speeds.indexOf(speed)+1)%speeds.length];$('#rate').textContent=speed+'×';if(playing)speak()}
$('#voice').onclick=()=>{
 voice=tts?.getVoices().find(v=>/^zh[-_]CN/i.test(v.lang)&&v.localService)||tts?.getVoices().find(v=>/^zh/i.test(v.lang)&&v.localService)
 if(!voice){$('.caption').hidden=false;$('#cc').setAttribute('aria-pressed',true);toast('本机没有可用的离线中文语音，已开启字幕。');return}
 speech=!speech;$('#voice').setAttribute('aria-pressed',speech)
 $('#voice').innerHTML=icon(speech?'Volume2':'VolumeX')
 if(!speech)tts.cancel();else if(playing){preview=false;playbackIcon();speak()}else toast('已开启本机中文朗读，点击播放开始。')
}
tts?.getVoices()
$('#cc').onclick=()=>{const cc=$('.caption');cc.hidden=!cc.hidden;$('#cc').setAttribute('aria-pressed',!cc.hidden)}
$('#cam').onclick=()=>{
 if(!stage?.k)return
 const z=stage.inspection?1:stage.k.pose[2]
 const poses=[stage.k.pose,[0,0,z],[0,Math.PI/2-.001,z],[Math.PI/2,0,z],[Math.PI,0,z],[-Math.PI/2,0,z],[0,-Math.PI/2+.001,z]]
 view=(view+1)%poses.length
 stage.change(poses[view]);aim();toast(['初始视角','正视图','俯视图','右视图','后视图','左视图','仰视图'][view])
}
$('#reset').onclick=()=>{stage?.reset();view=0;customView=false}
$('#in').onclick=()=>{stage?.zoom(1.16);aim()}
$('#out').onclick=()=>{stage?.zoom(1/1.16);aim()}
$('#scale').onclick=()=>stage?.zoom(0)
$('#viewport').ondblclick=()=>$('#reset').click()
$('#tags').onclick=()=>{if(stage){stage.showLabels=!stage.showLabels;$('#tags').setAttribute('aria-pressed',stage.showLabels);stage.ask()}}
$('#full').onclick=()=>{
 const full=app.classList.toggle('expanded');$('#full').innerHTML=icon(full?'Minimize':'Maximize')
 if(full)window.scrollTo(0,0)
}
function visibility(){
 if(!document.hidden&&inView)return schedule()
 cancelAnimationFrame(strikeFrame);player.silence()
 cancelAnimationFrame(timer);timer=0
 if(speech&&playing&&!preview)stop()
}
document.addEventListener('visibilitychange',visibility)
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;visibility()}).observe($('#viewport'))
reduced.addEventListener('change',()=>{if(reduced.matches&&preview)stop()})
window.addEventListener('keydown',e=>{
 if(dialog.open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return
 if(e.key==='Escape'&&inspection.key(e))return
 if(e.target.tagName==='BUTTON'||inspection.key(e))return
 if(e.key==='Escape'){if(app.classList.contains('expanded'))$('#full').click()}
 if(e.code==='Space'){e.preventDefault();play.click()}
 if(e.key==='ArrowRight'&&step<3){stop();selectStep(step+1)}
 if(e.key==='ArrowLeft'&&step>0){stop();selectStep(step-1)}
})
function close(){
 comparison?.clear();comparison=null
 if(dialog.open)dialog.close()
 const toastEl=$('#toast')
 if(toastEl&&dialog.contains(toastEl)){toastEl.hidden=true;document.body.append(toastEl)}
 body.replaceChildren()
 // Do not load a lesson in between two consecutive dialogs.
 if(pendingLanding)queueMicrotask(()=>{
  if(pendingLanding&&!dialog.open)go(course.id,values,step)
 })
}
function show(title,html,wide=false){
 inspection.close();stop();close()
 $('#toast').hidden=true;dialog.append($('#toast'))
 $('h2').textContent=title;body.innerHTML=html;dialog.classList.toggle('wide',wide);dialog.showModal();body.scrollTop=0
 if(/^(原理图鉴|知识档案|实验对比)/.test(title)){
  const notice=$('.question .aiNotice').cloneNode(true)
  const btn=$('button',notice);btn.removeAttribute('id')
  btn.onclick=()=>{
   const section=$('[data-guide][aria-pressed=true]',body)?.textContent||title
   launchFeedback({catalog,course,show,initial:'correction',context:section+' · '+lessonContext()})
  }
  body.prepend(notice)
 }
}
$('#close').onclick=close
dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}})
const cover=id=>'art/'+id+'.webp'
const routes=explore({go,find,show,data,current:()=>course,cover})
const room=classroom({current:()=>({course,values}),find,go,show,close,setTab,clearRoute:routes.clear})
const study=fieldGuide({
 current:()=>({course,values,record,step}),stop,close,show,
 save:()=>save('history',data),
 locate:(params,n,t)=>{
  stop();interact();cancelAnimationFrame(raf)
  values=normalize(course,params);refresh();tab=0;step=-1
  seek(n+Math.min(.999999,t))
 },
 twin:(a,b,index)=>{
  comparison?.clear()
  comparison=makeComparison(stage,course,[a,b],index,capture)
  return comparison.request
 },
 openSource:()=>$('#source').click()
})
$('#guide').onclick=()=>{interact();study.open()}
// Tool entry points defer the model, history and open event.
if(pendingLanding){
 course=currentLesson
 const prev=data[course.id]
 values=normalize(course,prev?.values||[])
 step=prev?.step||0
 lesson=course.build(values)
 queueMicrotask(()=>$('#'+initial).click())
}else if(inquiryId&&currentLesson.id===initial){
 // The course pack is already in flight. Request only the chosen stage's
 // activities, and never let a delayed response undo a course switch.
 course=currentLesson
 values=normalize(course,[])
 lesson=course.build(values)
 $('main').inert=true
 import(/* webpackChunkName: "inquiry" */ './inquiry.js')
  .then(api=>api.openInquiry(inquiryId,currentLesson)).catch(()=>null).then(task=>{
   $('main').inert=false
   if(course!==currentLesson||location.hash!=='#'+initial)return
   if(task)go(currentLesson.id,task.x.a,task.x.step+trialMoment(task),task)
   else{go(currentLesson.id);toast('未找到这项探究，已打开对应课程。')}
  })
}else{
 go(currentLesson.id)
 if(initial==='source')queueMicrotask(()=>$('#source').click())
}
window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(find(id)&&(pendingLanding||course.id!==id))go(id)})

function card(c){
 const r=data[c.id],art=cover(c.id)
 return '<button class="card" data-id="'+c.id+'">'+(art?'<img loading="lazy" decoding="async" alt="" src="'+art+'">':'<span class="mock">'+icon(({数学:'Shapes',化学:'FlaskConical',生物:'Sprout',科学:'Globe',物理:'Atom'})[c.subject]||'Orbit')+'</span>')+'<span class="details"><span>'+gradeOf(c.grade)+' · '+c.subject+(r?.mission?'　✓ 挑战成功':r?.correct?'　✓ 练习通过':r?'　已看 '+r.seen.length+'/4':'')+'</span><strong>'+esc(c.title)+'</strong></span></button>'
}
function catalogView(){
 let active=preferredLevel(),subject='全部学科'
 show('课程目录',`<div class="directory"><div class="bar">
 <label class="search">${icon('Search')}<input type="search" placeholder="搜索课程或知识点" aria-label="搜索课程"></label>
 <select id="area" aria-label="按学科选择">${['全部学科',...new Set(lessons.map(c=>c.subject))].map(s=>'<option>'+s+'</option>').join('')}</select>
 <button class="bordered" id="draw">${icon('Shuffle')}随机探索</button></div>
 <div class="chips" id="stages">${['全部','大学','高中','初中','小学',...(prefs.playlist.length?['自选课单']:[])].map(x=>'<button>'+x+'</button>').join('')}<small></small></div>
 <div id="list" class="cards"></div></div>`,true)
 let found=[]
 function filtered(){
  const query=$('.search input').value.toLowerCase().trim()
  found=(active==='自选课单'?prefs.playlist.map(find):lessons).filter(c=>{
   const corpus=[gradeOf(c.grade),c.title,c.subject,c.id,c.build().question,...c.build().steps.map(s=>s.title+' '+s.formula)].join(' ').toLowerCase()
   return (active==='全部'||active==='自选课单'||active===stageOf(c.grade))&&(subject==='全部学科'||c.subject===subject)&&corpus.includes(query)
  })
  $$('#stages button').forEach(b=>b.classList.toggle('active',b.textContent===active))
  $('#stages small').textContent=found.length+' 课'
  $('#draw').disabled=!found.length
  $('#list').innerHTML=found.map(card).join('')||'<p class="desc">没有找到课程。试试其他关键词或学段。</p>'
 }
 $('#draw').onclick=()=>{const choices=found.filter(c=>c!==course);go((choices.length?choices[Math.floor(Math.random()*choices.length)]:found[0]).id)}
 $$('#stages button').forEach(b=>b.onclick=()=>{active=chooseLevel(b.textContent);filtered()})
 $('.search input').oninput=filtered
 $('#area').onchange=e=>{subject=e.target.value;filtered()}
 $('#list').onclick=e=>{const b=e.target.closest('[data-id]');if(b){routes.clear();go(b.dataset.id)}}
 filtered()
}
$('#catalog').onclick=catalogView
$('#brand').onclick=()=>{location.href='./index.html'}
function lessonContext(){
 return '原理课 · 第 '+(step+1)+' 步 · '+course.params.map((p,i)=>p.label+' '+values[i]+(p.unit||'')).join(' · ')
}
$('#suggest').onclick=()=>launchFeedback({catalog,course,show,context:lessonContext()})
$('#correctContent').onclick=()=>launchFeedback({catalog,course,show,context:lessonContext(),initial:'correction'})
$('#source').onclick=()=>{
 const c=course,ref=sources[c.ref]
 show('知识档案',`<h3>${esc(c.title)}</h3>
 <p class="desc">${c.id} · v${c.version} · 教学试用，待学科教师复核</p>
 <div class="explain"><strong>模型适用条件</strong><p>${esc(c.limit)}</p></div>
 <h3>本次推导</h3>
 <ol class="derivation">${lesson.steps.map(s=>'<li>'+esc(s.title)+'<p>'+esc(s.formula)+'</p></li>').join('')}</ol>
 <h3>核对依据</h3><p class="desc">${[ref,...(c.grade<=9?[sources.moe]:[])].map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+' '+icon('ArrowUpRight')+'</a>').join('<br>')}</p>
 <p class="desc">学段为推荐学习顺序。外部参考资料需要联网，模型和数值可离线查看。</p>
 <div id="technical"></div>
 <label class="field">记录疑问或勘误<textarea id="issue" rows="2" maxlength="1200" placeholder="例如，哪一步的条件或图形需要再核对？"></textarea></label>
 <div class="bar"><button id="report" class="bordered">${icon('Download')}导出核对记录</button><button id="sendIssue" class="primary">${icon('MessageSquarePlus')}反馈勘误</button></div>`)
 const technical=$('#technical')
 detailFor(c.id).then(detail=>{if(detail&&technical.isConnected)technical.innerHTML=evidenceHTML(detail)}).catch(()=>{technical.textContent='补充资料暂时未能载入。'})
 $('#sendIssue').onclick=()=>launchFeedback({catalog,show,course:c,subject:c.subject,initial:'correction',issue:issue.value.slice(0,1000),context:lessonContext()})
 const issue=$('#issue');issue.value=record.issue||''
 issue.oninput=()=>{record.issue=issue.value;save('history',data)}
 $('#report').onclick=()=>download(c.id+'-核对.json',{id:c.id,version:c.version,params:values,step:step+1,...lesson,limit:c.limit,source:ref,issue:issue.value})
}
$('#history').onclick=()=>{
 const seen=lessons.filter(c=>data[c.id]).sort((a,b)=>data[b.id].last-data[a.id].last)
 show('学习记录',`<div class="summary">${[['打开课程',seen.length],['看完讲解',seen.filter(c=>data[c.id].finished).length],['练习通过',seen.filter(c=>data[c.id].correct).length],['挑战成功',seen.filter(c=>data[c.id].mission).length]].map(([t,n])=>'<span><b>'+n+'</b>'+t+'</span>').join('')}</div>
 <p class="desc">仅保存在当前浏览器，点击课程可回到上次查看的步骤和参数。导出文件含笔记与勘误，请妥善保管。</p>
 <div class="recent">${seen.map(c=>'<button data-resume="'+c.id+'"><span><strong>'+esc(c.title)+'</strong><small>'+gradeOf(c.grade)+' · '+c.subject+'　已看 '+data[c.id].seen.length+'/4　'+(data[c.id].correct?'✓ 练习通过':'')+(data[c.id].compared?'　✓ 对照':'')+(data[c.id].judged?'　✓ 判断':'')+'</small></span>'+icon('ArrowRight')+'</button>').join('')}</div>
 <button class="bordered" id="exportLog">${icon('Download')}导出学习记录</button>`)
 $$('.recent button').forEach(b=>b.onclick=()=>{const id=b.dataset.resume;go(id,data[id].values,data[id].step)})
 $('#exportLog').onclick=()=>download('我的学习记录.json',seen.map(c=>({id:c.id,title:c.title,...data[c.id]})))
}
$('#settings').onclick=()=>{
 show('课堂定制',`<div id="host-options"></div>
 <label class="field">课堂名称<input id="school" maxlength="12" type="text" placeholder="见理"></label>
 <div class="bar"><h3>自选课单</h3><button id="clearList">清空选择</button></div>
 <p class="desc">按勾选顺序编排。可从课程目录打开自选课单，点击“下一课”按顺序学习。</p>
 <div class="checklist">${lessons.map(c=>'<label><input type="checkbox" value="'+c.id+'">'+gradeOf(c.grade)+' · '+esc(c.title)+'<b></b></label>').join('')}</div>
 <div class="bar"><button class="bordered" id="import">${icon('Upload')}导入课单</button><input id="loadfile" hidden type="file" accept=".json"><button class="bordered" id="export">${icon('Download')}导出课单</button><button id="savePref" class="primary">保存</button></div>
 <p class="desc">开源课堂 v${__VERSION__} · 纯代码建模。导出的课单只包含名称和课程编号。按空格播放，左右键切换步骤。</p>`)
 const school=$('#school');school.value=prefs.brand
 let ids=[...prefs.playlist];const boxes=$$('.checklist input')
 const render=()=>boxes.forEach(b=>{b.checked=ids.includes(b.value);b.nextElementSibling.textContent=b.checked?ids.indexOf(b.value)+1:''})
 boxes.forEach(b=>b.onchange=()=>{ids=b.checked?[...ids,b.value]:ids.filter(id=>id!==b.value);render()})
 render()
 $('#clearList').onclick=()=>{ids=[];render()}
 const pref=()=>({brand:school.value.trim()||'见理',playlist:ids})
 $('#export').onclick=()=>download('见理课单.json',pref())
 $('#import').onclick=()=>$('#loadfile').click()
 $('#loadfile').onchange=async e=>{
  try{
   const f=e.target.files[0];if(!f||f.size>10000)throw Error()
   const {brand,playlist}=JSON.parse(await f.text())
   if(typeof brand!=='string'||brand.length>12||!Array.isArray(playlist)||playlist.some(id=>!find(id))||new Set(playlist).size!==playlist.length)throw Error()
   ids=playlist;school.value=brand;render();toast('课单已载入，保存后生效。')
  }catch{toast('无法导入，请选择本版本导出的有效课单。')}
 }
 $('#savePref').onclick=()=>{Object.assign(prefs,pref());save('prefs',prefs);brand();close();toast('课堂定制已保存到本机。')}
 window.dispatchEvent(new Event('jianli-options'))
}


function capture(width=990){
 const canvas=stage.canvas,output=document.createElement('canvas')
 const crop=1-stage.dock/stage.h
 output.width=width;output.height=Math.round(width*canvas.height*crop/canvas.width)
 const ctx=output.getContext('2d')
 const g=ctx.createLinearGradient(0,0,output.width,output.height)
 const bg={amber:['#894d25','#4a2916','#1e0e07'],ivory:['#ffffff','#ffffff','#ffffff'],charcoal:['#575752','#383936','#1b1c1b']}[stage.theme]
 bg.forEach((c,i)=>g.addColorStop(i*.5,c))
 ctx.fillStyle=g;ctx.fillRect(0,0,output.width,output.height)
 stage.draw(performance.now())
 ctx.drawImage(canvas,0,0,canvas.width,canvas.height*crop,0,0,output.width,output.height)
 return {img:output.toDataURL('image/webp',.92),values:[...values],step,u,pose:[...stage.pose],pan:[...stage.pan],formula:lesson.steps[step].formula}
}
$('#snap').onclick=()=>{
 if(!stage?.k||stage.course!==course)return toast('三维模型尚未准备好。')
 stop();interact()
 if(!snapshot){
  snapshot=capture()
  $('#snap span').textContent='对比快照';$('#snap').setAttribute('aria-pressed','true')
  toast('已记录第一次实验。试着调节参数，再点此处对比。');return
 }
 const now=capture(),a=snapshot
 show('实验对比 · '+course.title,`<div class="compare">${[a,now].map((x,i)=>'<section><h3>'+(i?'当前实验':'上次快照')+'　·　'+lesson.steps[x.step].title+'</h3><img src="'+x.img+'" alt="实验模型"><p>'+course.params.map((p,n)=>esc(p.label+' '+x.values[n]+p.unit)).join('　')+'</p><b>'+esc(x.formula)+'</b></section>').join('')}</div>
 <p class="desc">比较两次观察时，尽量保持相同的时间点和视角，一次只改变一个量。快照在切换课程时清除。</p>
 <div class="bar"><button id="restore" class="bordered">恢复上次快照</button><button id="replace" class="primary">用当前状态替换快照</button></div>`,true)
 $('#replace').onclick=()=>{snapshot=now;close();toast('快照已更新。')}
 $('#restore').onclick=()=>{
  close();missionState='';values=[...a.values];refresh();step=-1;seek(a.step+a.u);stage.pan=a.pan;stage.change(a.pose,true)
 }
}
