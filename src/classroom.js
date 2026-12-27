import {missions} from './missions.js'
import {makeTask,parseTask,assess,makeWork,readObservation} from './assignment.js'
import {$,$$,icon,esc,download,toast,save,read} from './ui.js'
const paramText=(c,v)=>c.params.map((p,i)=>esc(p.label+' '+v[i]+p.unit)).join('　')
const remaining='当前课堂只在本机处理文件。请用代号，勿填写真实姓名、联系方式或其他个人信息。'
export function classroom({current,find,go,show,close,setTab,clearRoute}){
 let task,draft,reports=[]
 try{task=parseTask(read('task',null));draft=read('draft',{})}catch{task=null}
 const persist=()=>{save('task',task);save('draft',draft)}
 const currentTask=()=>task&&task.course===current().course.id
 function badge(){
  const b=$('#assignment')
  b.hidden=!task
  if(task){
   b.textContent=currentTask()?'查看任务':'返回任务'
   b.title=find(task.course).title
   b.onclick=()=>currentTask()?report():resume()
  }
 }
 function resume(){
  const t=task
  clearRoute()
  go(t.course,draft?.values||t.values)
  setTab(3)
  if(t.question)toast('还有一道补充问题，可在“查看任务”中填写。')
 }
 function start(t){
  task=t;draft={alias:'',note:'',answer:-1}
  persist();resume()
 }
 function submit(t){
  show('接收课堂任务',`<p class="desc">${esc(t.key||'本机任务')}</p><h3>${esc(find(t.course).title)}</h3>
   <p class="desc">起始条件　${paramText(find(t.course),t.values)}</p>
   <div class="explain"><strong>动手挑战</strong><p>${esc(missions[t.course].prompt)}</p></div>
   <p>调节参数并验证结果，再完成随堂练习。${t.question?'补充问题如下。':''}</p>
   ${t.question?'<p class="desc">'+esc(t.question)+'</p>':''}
   ${task?'<p class="desc">开始将替换当前任务草稿，原有学习记录保留。</p>':''}
   <div class="actions"><button class="bordered" id="cancelTask">返回</button><button class="primary" id="startTask">开始任务${icon('ArrowRight')}</button></div>`)
  $('#startTask').onclick=()=>start(t)
  $('#cancelTask').onclick=home
 }
 function create(){
  const {course:c,values}=current()
  show('编排课堂任务',`<h3>${esc(c.title)}</h3><p class="desc">从当前参数开始　${paramText(c,values)}</p>
   <div class="explain"><strong>动手挑战</strong><p>${esc(missions[c.id].prompt)}</p>
   <strong>随堂练习</strong><p>${esc(c.quiz[0])}</p></div>
   <label class="field">任务代号<input id="taskkey" maxlength="40" value="${esc(c.title)}"></label>
   <label class="field">补充问题（选填，交由教师阅读）<textarea id="extra" maxlength="320" rows="3" placeholder="试着改变一个量，记录你的预测、观察和解释。"></textarea></label>
   <p class="desc">把任务文件和相同版本的课堂 HTML 发给学生。文件包含当前参数、代号和补充问题。</p>
   <div class="actions"><button id="tryTask" class="bordered">本机试做</button><button id="newTask" class="primary">${icon('Download')}导出任务</button></div>`)
  const make=()=>makeTask(c,values,$('#extra').value.trim(),$('#taskkey').value.trim())
  $('#newTask').onclick=()=>download(c.id+'-任务.json',make())
  $('#tryTask').onclick=()=>submit(make())
 }
 function report(){
  if(!task)return home()
  const c=find(task.course)
  const valid=draft.values&&missions[c.id].test(draft.values)
  const answered=Number.isInteger(draft.answer)&&draft.answer>=0
  show('我的观察报告',`<div class="pathbar"><button id="home">${icon('ChevronLeft')}互动课堂</button><small>${esc(task.key)}</small></div>
   <h3>${esc(c.title)}</h3>
   <p class="desc">起始条件　${paramText(c,task.values)}</p>
   <div class="taskSteps"><button id="doMission"><b>${valid?icon('Check'):'01'}</b><span>验证挑战参数<small>${valid?paramText(c,draft.values):esc(missions[c.id].prompt)}</small></span>${icon('ChevronRight')}</button>
   <button id="doQuiz"><b>${answered?icon('Check'):'02'}</b><span>选择随堂练习答案<small>${answered?'已选 '+esc(c.quiz[1][draft.answer]):esc(c.quiz[0])}</small></span>${icon('ChevronRight')}</button></div>
   <label class="field">观察说明（选填）${task.question?'<span>'+esc(task.question)+'</span>':''}<textarea id="response" rows="3" maxlength="1000" placeholder="我观察到……我认为原因是……"></textarea></label>
   <label class="field">学生代号（选填）<input id="alias" maxlength="32" placeholder="例如 海星 07"></label>
   <p class="desc">${remaining} 报告包含本次任务、通过验证的参数、最后一次选项和上述填写内容。</p>
   <div class="actions">${valid&&answered?'':'<small>完成两项后可导出</small>'}<button id="sendWork" class="primary" ${valid&&answered?'':'disabled'}>${icon('Download')}导出观察报告</button></div>`)
  $('#home').onclick=home
  for(const [id,key] of [['response','note'],['alias','alias']]){
   const input=$('#'+id);input.value=draft[key]||''
   input.oninput=()=>{draft[key]=input.value;persist()}
  }
  const to=i=>{if(!currentTask())resume();close();setTab(i)}
  $('#doMission').onclick=()=>to(3);$('#doQuiz').onclick=()=>to(1)
  $('#sendWork').onclick=()=>download(c.id+'-观察报告.json',makeWork(task,draft))
 }
 async function load(e){
  const files=[...e.target.files];e.target.value=''
  if(!files.length)return
  if(files.length>100)return toast('每批最多可读取 100 份报告。')
  const list=[]
  for(const file of files){
   try{
    if(file.size>64000)throw new Error('文件过大，请使用课堂生成的 JSON 文件。')
    const result=readObservation(JSON.parse(await file.text()))
    if(result.task&&files.length===1)return submit(result.task)
    if(!result.report)throw new Error('请单独导入任务文件。')
    list.push({file:file.name,...result.report})
   }catch(error){list.push({file:file.name,error:error instanceof SyntaxError?'文件格式有误。':error.message})}
  }
  reports=list
  review()
 }
 function review(){
  const valid=reports.filter(r=>!r.error)
  const groups=new Set(valid.map(r=>JSON.stringify(r.work.task)))
  show('复核观察报告',`<div class="pathbar"><button id="home">${icon('ChevronLeft')}互动课堂</button><small>${valid.length} 份可读取 · ${groups.size} 个任务</small></div>
   <p class="desc">按本机对应课程版本重新计算挑战和练习。结果按文件统计，可能包含同一人的多份作业。补充说明需人工阅读。报告只在本次打开期间保留。</p>
   <div class="reports">${reports.map((r,i)=>{
    if(r.error)return '<div class="explain"><strong>'+esc(r.file)+'</strong><p>'+esc(r.error)+'</p></div>'
    const {work:w,course:c,correct,challenge}=r
    return `<details><summary><b>${esc(w.alias||'未署代号')}</b><span>${esc(c.title)} · ${esc(w.task.key)}</span><small>挑战${challenge?'通过':'待调整'}　练习${correct?'正确':'待订正'}</small></summary>
     <p>原始文件　${esc(r.file)}</p>
     <p>起始条件　${paramText(c,w.task.values)}</p><p>提交参数　${paramText(c,w.values)}</p><p>${esc(missions[c.id].prompt)}</p><p>${esc(c.quiz[0])}　选择了“${esc(c.quiz[1][w.answer])}”</p>
     <p>${esc(w.task.question)}</p><p class="answer">${esc(w.note||'未填写观察说明')}</p>
     <button class="bordered" data-replay="${i}">${icon('RefreshCcw')}重现提交参数</button></details>`
   }).join('')}</div><div class="actions"><button class="bordered" id="clearReports">清空本批报告</button></div>`,true)
  $$('#home').forEach(b=>b.onclick=home)
  $('#clearReports').onclick=()=>{reports=[];home()}
  $$('[data-replay]').forEach(b=>b.onclick=()=>{
   const {course,work}=reports[b.dataset.replay]
   clearRoute();go(course.id,work.values);setTab(3)
  })
 }
 function home(){
  show('互动课堂',`<p class="desc">老师可以保存一组起始条件，学生在自己的设备上完成挑战、练习和观察报告。</p>
   ${task?`<div class="explain"><strong>当前任务 · ${esc(find(task.course).title)}</strong><p>${esc(task.question||missions[task.course].prompt)}</p><div class="actions"><button id="endTask" class="bordered">结束任务</button><button id="toReport" class="primary">查看报告</button></div></div>`:''}
   <div class="taskSteps">
   <button id="assign">${icon('GraduationCap')}<span>编排当前课的任务<small>${esc(current().course.title)} · 使用当前参数</small></span>${icon('ChevronRight')}</button>
   <button id="loadTask">${icon('FolderOpen')}<span>打开任务或复核报告<small>选择一份任务，或同时选择多份学生报告</small></span>${icon('Upload')}</button>
   ${reports.length?'<button id="review">'+icon('ClipboardCheck')+'<span>继续复核本批报告</span>'+icon('ChevronRight')+'</button>':''}</div>
   <input type="file" multiple accept=".json,application/json" id="taskfile" hidden><p class="desc">${remaining}</p>`)
  $('#assign').onclick=create
  $('#loadTask').onclick=()=>$('#taskfile').click()
  $('#taskfile').onchange=load
  if(task){
   $('#toReport').onclick=report
   $('#endTask').onclick=()=>{
    show('结束任务',`<p class="desc">将移除本机的任务草稿。请先导出需要保留的观察报告。课程笔记和学习记录会保留。</p><div class="actions"><button class="bordered" id="stay">返回</button><button class="primary" id="finish">确认结束</button></div>`)
    $('#stay').onclick=home
    $('#finish').onclick=()=>{task=null;draft={};persist();badge();home()}
   }
  }
  if(reports.length)$('#review').onclick=review
 }
 $('#classroom').onclick=home
 return {badge,currentTask,report,record(field,value){
  if(currentTask()){
   draft[field]=value;persist()
   if(field==='values'&&draft.answer<0)toast('已保存挑战参数，打开“查看任务”继续随堂练习。')
   if(draft.values&&draft.answer>=0)toast('两项已完成，点击“查看任务”可导出报告。')
  }
 }}
}
