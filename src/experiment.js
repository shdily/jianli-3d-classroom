import {$,$$,icon,esc,read,save,toast,download,num,drawIcons} from './ui.js'
import {loadExperiment,groups} from './experiment-packs.js'
import {align,defaults,caption,cleanedRows,format,exportRows,same,sweep} from './experiment-data.js'
import {launchFeedback} from './feedback.js'
import {plot} from './bench-chart.js'
import {BenchView} from './bench-view.js'
import {partCaption} from './part-caption.js'
import {observation,comparisonValues} from './bench-study.js'

const cards=__EXPERIMENTS__,catalog=__CATALOG__
const feedbackList=cards.map(x=>({id:x.id,title:x.name,subject:x.field,stage:x.stage,grade:0}))
const canvas=$('#benchCanvas'),reduced=matchMedia('(prefers-reduced-motion: reduce)')
const dialog=$('dialog'),close=()=>dialog.close()
const dispatch=action=>window.dispatchEvent(new CustomEvent('jianli',{detail:{action,id:exp.id}}))
drawIcons()
$('#close').onclick=close
function show(title,html){
 $('.pophead h2').textContent=title;$('.popbody').innerHTML=html
 if(!dialog.open)dialog.showModal()
}
const reportBench=initial=>launchFeedback({
 catalog:[...feedbackList,...catalog],show,course:feedbackList.find(x=>x.id===exp?.id),initial:exp?initial:'request',
 context:exp?[exp.name,exp.views[shot].name,scene?.sheet&&(scene.sheet.selected?.name||'分件总览'),parameterText(values)].filter(Boolean).join(' · '):''})
$('#benchFeedback').onclick=()=>reportBench('feedback')
$('#correctContent').onclick=()=>reportBench('correction')
$('#partCorrection').onclick=()=>reportBench('correction')
let exp,card,scene,zoom,shot=0,values,rows=[],axis=0,outcome=0,mode='control',pending=false,gesture=false,revision=0
let active=false,playing=!reduced.matches,clock=0,last=0,frame=0,dirty=false,frozen=false
let hoverDesk=true,placedCells,probe=0,spinning=false
const isPlaying=()=>scene?.sheet?spinning:playing
const parameterText=vs=>exp.params.map((p,i)=>p.label+' '+caption(p,vs[i])).join(' · ')
const storageKey=()=> 'experiment.'+__VERSION__+'.'+exp.id
const recordThis=()=>{if(!gesture){dispatch('interact');gesture=true}}
function updatePlayback(){
 const label=scene?.sheet?(spinning?'暂停转动':'转动组件'):(playing?'暂停动画':'播放动画')
 $('#run').innerHTML=icon(isPlaying()?'Pause':'Play')
 $('#run').title=label;$('#run').setAttribute('aria-label',label)
}
function redraw(){
 dirty=true
 if(!frame&&active&&scene&&!frozen&&!document.hidden&&hoverDesk)frame=requestAnimationFrame(paint)
}
function paint(now){
 frame=0
 if(!active||!scene||frozen||document.hidden||!hoverDesk)return
 const dt=last?Math.max(0,Math.min((now-last)*.001,.062)):0
 last=now
 if(pending){
  pending=false
  try{scene.present(exp,values,shot,true);if(scene.sheet)partUI()}
  catch(e){fallback(e);return}
 }
 if(isPlaying()){
  const elapsed=dt*Number($('#rate').value)
  if(scene.sheet)scene.sheet.time+=elapsed
  else clock+=elapsed
 }
 if(isPlaying()||dirty||scene.motion){
  scene.progress(dt)
  scene.sample(clock);scene.draw();placeParts();dirty=false
 }
 if(isPlaying()||scene.motion)frame=requestAnimationFrame(paint)
 else last=0
}
function fallback(e){
 console.error(e)
 scene?.dispose();scene=null;zoom=null
 partUI()
 $('#still').src='./art/exp-'+exp.id+'.webp';$('#still').alt=exp.name;$('#still').hidden=false
 canvas.hidden=true;$('.benchTags').hidden=true
 $('#gesture').textContent='当前设备显示静态预览，仍可计算并记录数据'
 $$('.toolRow button,.toolRow select').forEach(b=>b.disabled=true)
 $('.frameNumber').textContent='预览'
}
function resize(){
 if(!scene)return
 const {width,height}=$('.visual').getBoundingClientRect()
 if(width>0&&height>0)scene.resize(width,height,Math.min(devicePixelRatio,1.8,Math.sqrt(3000000/(height*width))))
 redraw()
}
new ResizeObserver(resize).observe($('.visual'))
new IntersectionObserver(([entry])=>{hoverDesk=entry.isIntersecting;last=0;redraw()}).observe($('.sceneBox'))
document.addEventListener('visibilitychange',()=>{last=0;redraw()})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();frozen=true;toast('显示设备暂时不可用，数据操作可以继续。')})
canvas.addEventListener('webglcontextrestored',()=>{frozen=false;last=0;redraw()})
function focusShot(i,click=true){
 shot=i
 if(click)recordThis()
 if(scene){
  scene.look(i,!click||reduced.matches)
  redraw()
 }
 partUI()
}
function partUI(){
 const sheet=scene?.sheet,part=sheet?.selected,grid=!!sheet&&!part
 $('#bench').dataset.inspect=part?'solo':grid?'grid':'whole'
 const toggle=$('#splitBench')
 toggle.hidden=!scene
 toggle.innerHTML=icon('Layers3')+(sheet?'合拢':'拆分组件')
 toggle.setAttribute('aria-pressed',!!sheet)
 $('#benchTags').disabled=!scene||!!sheet
 $('#zoomDown').disabled=$('#zoomUp').disabled=!scene||grid
 $('#gesture').hidden=!!sheet
 $('#splitHint').hidden=!grid
 $('#partNav').hidden=!part
 $('#partNotice').hidden=!sheet
 $('#partLabels').hidden=!grid
 if(part)$('.hintRow').after($('.director'))
 else $('.cameraRow').after($('.director'))
 $('.hintRow .modelKind').textContent=sheet?'定格分件':'模型演示'
 $$('.cameraRow button').forEach((b,n)=>b.setAttribute('aria-pressed',!sheet&&shot===n))
 $('.frameNumber').textContent=!scene?'预览':sheet?
  (part?num(sheet.index+1)+' / '+num(sheet.list.length)+' · '+part.name:'共 '+sheet.list.length+' 组'):
  '视角 '+num(shot+1)+' / '+num(exp.views.length)
 $('#viewNote').innerHTML=part?'<strong>'+esc(part.name)+'</strong>　'+esc(part.note):
  grid?'按当前画面分组展示，各组单独缩放。实验已定格，拖动可旋转组件。合拢后回到原视角。':esc(exp.views[shot].note)
 updatePlayback()
 if(!sheet){placedCells=null;$('#partLabels').replaceChildren()}
}
function placeParts(){
 const sheet=scene.sheet
 if(!sheet||sheet.selected)return
 const panel=$('#partLabels')
 if(sheet.cells!==placedCells){
  placedCells=sheet.cells
  panel.replaceChildren(...sheet.list.map(({name},i)=>{
   const btn=document.createElement('button')
   btn.textContent=name;btn.title=name;btn.dataset.part=i
   btn.setAttribute('aria-label','单独观察'+name)
   btn.style.maxWidth=(sheet.cells[i].w-6)+'px'
   return btn
  }))
 }
 const buttons=Array.from(panel.children)
 const positions=buttons.map((b,i)=>partCaption(sheet,i,b.offsetWidth,b.offsetHeight))
 buttons.forEach((b,i)=>{
  const {left,top}=positions[i]
  b.style.left=left+'px';b.style.top=top+'px'
 })
}
function inspect(i){
 const sheet=scene?.sheet
 if(!sheet)return
 recordThis()
 const prev=sheet.index
 sheet.index=i;scene.scale=1
 partUI();redraw()
 if(i<0)$('#partLabels button[data-part="'+prev+'"]')?.focus({preventScroll:true})
 else if(prev<0)$('#partAll').focus({preventScroll:true})
}
$('#partLabels').onclick=e=>{
 const b=e.target.closest('[data-part]')
 if(b)inspect(+b.dataset.part)
}
$('#partAll').onclick=()=>inspect(-1)
$('#partPrev').onclick=()=>inspect((scene.sheet.index+scene.sheet.list.length-1)%scene.sheet.list.length)
$('#partNext').onclick=()=>inspect((scene.sheet.index+1)%scene.sheet.list.length)
$('#splitBench').onclick=()=>{
 if(!scene)return
 recordThis()
 if(scene.sheet)scene.assemble()
 else{scene.separate();spinning=playing}
 last=0
 partUI();redraw()
}
function recenter(){
 if(!scene?.sheet)return focusShot(shot)
 scene.yaw=scene.beforeSplit.yaw;scene.pitch=scene.beforeSplit.pitch
 scene.scale=1;scene.sheet.time=0;recordThis();redraw()
}
$('#fitView').onclick=recenter
$('#run').onclick=()=>{
 if(scene?.sheet)spinning=!spinning
 else playing=!playing
 updatePlayback()
 if(isPlaying())dispatch('play')
 last=0;redraw()
}
$('#rate').onchange=recordThis
$('#zoomDown').onclick=()=>zoom?.(.84)
$('#zoomUp').onclick=()=>zoom?.(1.2)
$('#benchTags').onclick=()=>{
 scene.tags=!scene.tags;$('#benchTags').setAttribute('aria-pressed',scene.tags)
 recordThis();redraw()
}
function expand(value){
 document.body.classList.toggle('focused',value)
 const btn=$('#expand')
 btn.setAttribute('aria-pressed',value)
 btn.innerHTML=icon(value?'Minimize':'Maximize2')
 btn.title=value?'退出专注观察':'专注观察';btn.setAttribute('aria-label',btn.title)
 resize()
}
$('#expand').onclick=()=>expand(!document.body.classList.contains('focused'))
document.addEventListener('keydown',e=>{
 if(!exp||dialog.open)return
 if(e.key==='Escape'&&scene?.sheet){
  if(scene.sheet.selected)inspect(-1)
  else{$('#splitBench').click();$('#splitBench').focus({preventScroll:true})}
  return
 }
 if(e.key==='Escape'&&document.body.classList.contains('focused'))expand(false)
 if(e.target.closest('input,select,textarea,button,a,summary'))return
 if(e.key===' '){e.preventDefault();$('#run').click()}
 if(/^[1-6]$/.test(e.key)&&exp.views[+e.key-1])focusShot(+e.key-1)
})
function controls(){
 const task=observation(exp),primary=exp.stage==='小学'
 $('#bench').dataset.stage=exp.stage
 $('#controlLead h2').textContent=task.title
 $('#controlLead p').textContent=task.note
 $('#conditions h2').textContent=primary?'选一组，再调一调':'实验条件'
 $('#readouts h2').textContent=primary?'看看结果':'模型读数'
 $('[data-mode="theory"]').textContent=primary?'找原因':'读原理'
 $('#compare').innerHTML=icon('Activity')+(primary?'多试几组':'单变量采样')
 if(exp.stage==='大学')$('#conditions').before($('#readouts'))
 else $('#conditions').after($('#readouts'))
 probe=task.index
 $('#seePair').onclick=()=>{
  probe=task.index
  $('#probe').value=probe
  modeTab('theory')
  $('#probe').focus({preventScroll:true})
  $('#comparison').scrollIntoView({block:'nearest'})
 }
 $('.presets').innerHTML=exp.presets.map((s,i)=>`<button data-start="${i}">${esc(s.name)}</button>`).join('')
 $$('[data-start]').forEach(b=>b.onclick=()=>replaceValues(exp.presets[+b.dataset.start].values))
 $('.paramList').innerHTML=exp.params.map((p,i)=>`<div class="benchParam">
  <div><label for="val-${i}">${esc(p.label)}</label><output id="out-${i}" for="val-${i}"></output></div>
  <div class="paramRow"><button data-by="-1" aria-label="减小${esc(p.label)}">${icon('Minus')}</button>
  ${p.options?`<select id="val-${i}">${p.options.map((s,j)=>'<option value="'+j+'">'+esc(s)+'</option>').join('')}</select>`:
  `<input type="range" min="${p.min}" max="${p.max}" step="${p.step}" id="val-${i}">`}
  <button data-by="1" aria-label="增加${esc(p.label)}">${icon('Plus')}</button></div>
 </div>`).join('')
 $$('.benchParam').forEach((el,i)=>{
  const input=$('input,select',el)
  input.oninput=()=>setValue(i,Number(input.value))
  $$('[data-by]',el).forEach(b=>b.onclick=()=>setValue(i,values[i]+Number(b.dataset.by)*exp.params[i].step))
 })
}
function setValue(i,n){
 const next=[...values];next[i]=align(exp.params[i],n)
 replaceValues(next)
}
function replaceValues(vs){
 if(same(vs,values))return
 recordThis();values=vs.slice();pending=true
 readings();redraw()
 if(mode==='record')drawRecords()
 if(mode==='theory')comparison()
}
function readings(){
 $$('.benchParam').forEach((el,i)=>{
  const p=exp.params[i],n=values[i],input=$('input,select',el)
  input.value=n
  input.style.setProperty('--amount',100*(n-p.min)/(p.max-p.min)+'%')
  $('#out-'+i).textContent=p.options?'':caption(p,n)
  $('[data-by="-1"]',el).disabled=n<=p.min
  $('[data-by="1"]',el).disabled=n>=p.max
 })
 $$('[data-start]').forEach((b,i)=>b.setAttribute('aria-pressed',same(exp.presets[i].values,values)))
 $('.measureList').innerHTML=exp.measure(values).map(m=>`<div><span>${esc(m.label)}</span><strong>${format(m.value,m.digits)}<small>${esc(m.unit)}</small></strong></div>`).join('')
 showCount()
}
function showCount(){
 $('#count').textContent=rows.length||''
 const index=rows.findIndex(r=>same(r,values))
 $('#stamp').disabled=index>=0
 $('#stamp').innerHTML=icon(index<0?'Plus':'Check')+(index<0?'记录此组':'已记第 '+(index+1)+' 组')
 $('#latest').textContent=rows.length?'已保存 '+rows.length+' 组条件 · 在「看记录」中比较和导出':'记录一组读数，再改变一个条件试试。'
}
function storeRows(){
 save(storageKey(),rows);showCount()
 if(mode==='record')drawRecords()
}
function addRows(next){
 const extra=next.filter(r=>!rows.some(v=>same(r,v)))
 if(extra.length+rows.length>80){toast('每个实验最多保留 80 组。请先导出并整理旧记录。');return}
 recordThis();rows.push(...extra.map(r=>r.slice()));storeRows()
 toast(extra.length?'新增 '+extra.length+' 组模拟读数':'同样的条件已有记录。')
}
$('#resetAll').onclick=()=>replaceValues(defaults(exp))
$('#stamp').onclick=()=>addRows([values])
$('#compare').onclick=()=>{modeTab('record');$('#vary').focus({preventScroll:true})}

function drawRecords(){
 const obs=exp.measure(values),params=exp.params
 const select=(list,n)=>list.map((p,i)=>`<option value="${i}" ${i===n?'selected':''}>${esc(p.label)}${p.unit?' / '+esc(p.unit):''}</option>`).join('')
 const sample=sweep(exp,values,axis)
 const fixed=params.flatMap((p,i)=>i===axis?[]:[p.label+' '+caption(p,values[i])])
 const result=rows.length&&plot(exp,rows,values,axis,outcome)
 $('#record').innerHTML=`<div class="chartChoice">
  <label>改变横轴<select id="vary">${select(params,axis)}</select></label>
  <label>观察纵轴<select id="monitor">${select(obs,outcome)}</select></label></div>
  <p class="benchSmall">${fixed.length?'保持 '+esc(fixed.join('、'))+' 不变。':'选取不同条件，比较模型读数。'}</p>
  <button class="sweep" id="sweep">${icon('Activity')}采样 ${sample.length} 组条件</button>
  ${rows.length?`<div class="plot">${result.svg}</div><p class="benchSmall legend"><i></i>同条件 ${result.count} 组 <i></i>当前记录 <i></i>其他条件</p>
  <p class="benchSmall">数值来自模型计算。${params[axis].options?'各选项独立显示。':'蓝线只连接其余条件相同的记录，供观察趋势。'}</p>
  <div class="deskLine"><h2>本机记录 · ${rows.length}</h2><button id="csv">${icon('Download')}导出 CSV</button></div>
  <div class="recordScroll">${rows.map((v,i)=>`<div class="logRow"><button data-recall="${i}" aria-label="恢复第${i+1}组条件">
  <b>${num(i+1)}</b><span>${esc(parameterText(v))}<strong>${esc(obs[outcome].label)} ${format(exp.measure(v)[outcome].value,obs[outcome].digits)} ${esc(obs[outcome].unit)}</strong></span>
  ${icon('RotateCcw')}</button><button data-erase="${i}" aria-label="删除第${i+1}组条件">${icon('Trash2')}</button></div>`).reverse().join('')}</div>
  <button id="clear" class="clearRows">清空本实验记录</button>`:`<div class="emptyNote">${icon('NotebookPen')}<strong>还没有记录</strong><p>点击上方采样，或去「调条件」手动记录。相同条件会自动合并，最多保存 80 组。</p></div>`}`
 $('#vary').onchange=e=>{axis=+e.target.value;drawRecords();$('#vary').focus({preventScroll:true})}
 $('#monitor').onchange=e=>{outcome=+e.target.value;drawRecords();$('#monitor').focus({preventScroll:true})}
 $('#sweep').onclick=()=>addRows(sample)
 if(!rows.length)return
 $('#csv').onclick=()=>download(exp.name+'·模拟读数.csv',exportRows(exp,rows,__VERSION__),'text/csv;charset=utf-8')
 $$('[data-recall]').forEach(b=>b.onclick=()=>{replaceValues(rows[+b.dataset.recall]);modeTab('control')})
 $$('[data-erase]').forEach(b=>b.onclick=()=>{rows.splice(+b.dataset.erase,1);storeRows()})
 $('#clear').onclick=()=>{
  show('清空本实验记录？',`<p>仅清空「${esc(exp.name)}」的 ${rows.length} 组条件。清空后无法找回。</p><div class="actions"><button class="bordered" id="cancelClear">取消</button><button class="primary" id="confirmClear">确认清空</button></div>`)
  $('#cancelClear').onclick=close
  $('#confirmClear').onclick=()=>{rows=[];storeRows();close()}
 }
}
function theory(){
 const primary=exp.stage==='小学',formula='<div class="benchFormula">'+esc(exp.formula)+'</div>'
 const explain='<h2>为什么会这样</h2><p>'+esc(exp.explain)+'</p>'
 const pair=`<h2>${primary?'两次结果比一比':'用读数验证'}</h2>
 <label class="probeLabel" for="probe">只改变<select id="probe">${exp.params.map((p,i)=>'<option value="'+i+'">'+esc(p.label)+'</option>').join('')}</select></label>
 <div id="comparison"></div>`
 $('#theory').innerHTML=(primary?pair+explain+formula:exp.stage==='大学'?formula+explain+pair:explain+formula+pair)+`
 <details><summary>${icon('Lightbulb')}${esc(exp.challenge.question)}</summary><p>${esc(exp.challenge.answer)}</p></details>
 <h2>模型边界</h2><p>${esc(exp.limit)}</p>
 <h2>查阅依据</h2>${exp.sources.map(([name,url])=>`<a rel="noreferrer" href="${esc(url)}" target="_blank">${esc(name)} ${icon('ArrowUpRight')}</a>`).join('')}
 <p class="benchSmall">外部资料需要联网。课堂试用版，欢迎反馈需要核对的内容。</p>`
 $('#probe').value=probe
 $('#probe').onchange=e=>{probe=+e.target.value;comparison()}
}
function comparison(){
 const p=exp.params[probe],v=values[probe],other=comparisonValues(exp,values,probe)
 const fixed=exp.params.flatMap((a,i)=>i===probe?[]:[a.label+' '+caption(a,values[i])])
 const current=exp.measure(values),reference=exp.measure(other)
 const row=(a,b,c)=>'<tr><th scope="row">'+esc(a)+'</th><td>'+esc(b)+'</td><td>'+esc(c)+'</td></tr>'
 $('#comparison').innerHTML=`<p class="benchSmall">${fixed.length?'保持'+esc(fixed.join('、'))+'不变。':''}比较两组模型读数。</p>
  <table><thead><tr><th scope="col">观测量</th><th scope="col">当前</th><th scope="col">对照</th></tr></thead>
  <tbody>${row(p.label,caption(p,v),caption(p,other[probe]))}
  ${current.map((m,i)=>row(m.label+(m.unit?' / '+m.unit:''),format(m.value,m.digits),format(reference[i].value,reference[i].digits))).join('')}</tbody></table>
  <div class="command"><button id="testProbe">${icon('RefreshCcw')}试用对照</button><button id="saveProbe">${icon('NotebookPen')}记录两组</button></div>`
 $('#testProbe').onclick=()=>{replaceValues(other);$('#testProbe').focus({preventScroll:true})}
 $('#saveProbe').onclick=()=>{axis=probe;addRows([values,other])}
}
function modeTab(next){
 mode=next
 $$('.deskTabs button').forEach(b=>{
  const visible=mode===b.dataset.mode
  $('#'+b.dataset.mode).hidden=!visible
  b.setAttribute('aria-pressed',visible)
 })
 if(mode==='record')drawRecords()
 if(mode==='theory')comparison()
 $('.controlsDesk').scrollTop=0
}
$$('.deskTabs button').forEach(b=>b.onclick=()=>modeTab(b.dataset.mode))
function related(){
 $('#recommend').innerHTML=`<h2>沿着这个问题继续学</h2><div>${exp.related.map(id=>{
  const c=catalog.find(x=>x.id===id)
  return `<a href="./lesson.html#${id}"><img alt="" loading="lazy" src="./art/${id}.webp"><span><small>${c.stage} · ${c.subject}</small>${esc(c.title)}</span>${icon('ArrowUpRight')}</a>`
 }).join('')}</div>`
}
async function open(){
 const key=location.hash.slice(1)
 const current=cards.find(x=>x.id===key)
 if(!current){location.replace('./index.html#experiments');return}
 const rev=++revision
 active=false;exp=null;pending=false;gesture=false
 if(frame)cancelAnimationFrame(frame)
 frame=0;last=0;clock=0;shot=axis=outcome=probe=0
 $('#benchLoading').hidden=false;$('#bench').hidden=true
 close();expand(false)
 const next=await loadExperiment(current)
 if(rev!==revision)return
 exp=next;card=current;values=defaults(exp)
 rows=cleanedRows(exp,read(storageKey(),[]))
 const family=groups[card.group]
 document.title=exp.name+' · 见理 3D 实验馆'
 $('#family').textContent=family.title;$('#family').href='./index.html#experiments/'+card.group
 const adjacent=[...cards.slice(cards.indexOf(card)+1),...cards.slice(0,cards.indexOf(card))]
 $('#nextExperiment').href='#'+(adjacent.find(c=>c.group===card.group)||adjacent[0]||card).id
 $('h1').textContent=exp.name;$('#benchSubject').textContent=exp.stage+' · '+exp.field;$('#prompt').textContent=exp.question
 $('.cameraRow').innerHTML=exp.views.map((v,i)=>`<button data-view="${i}"><b>${num(i+1)}</b>${esc(v.name)}</button>`).join('')
 $$('[data-view]').forEach(b=>b.onclick=()=>focusShot(+b.dataset.view))
 controls();readings();theory();related();modeTab('control')
 $('#benchLoading').hidden=true;$('#bench').hidden=false;active=true
 playing=!reduced.matches;updatePlayback()
 $('#rate').value='1'
 try{
  if(!scene){
   scene=new BenchView(canvas,$('.benchTags'))
   zoom=scene.interact({redraw,recenter,inspect,select:({index,value})=>setValue(index,value),change:()=>{
    if(scene.sheet&&spinning){spinning=false;updatePlayback()}
    recordThis()
   }})
   scene.tags=false;$('#benchTags').setAttribute('aria-pressed','false')
   $$('.toolRow button,.toolRow select').forEach(b=>b.disabled=false)
   canvas.hidden=false;$('#still').hidden=true
  }
  resize();scene.frameTime=0
  scene.present(exp,values);scene.draw()
 }catch(e){fallback(e)}
 focusShot(0,false)
 $('#bench').dataset.ready=exp.id
 window.scrollTo({top:0,behavior:'instant'})
 dispatch('open')
}
function start(){
 $('#bench').removeAttribute('data-ready')
 open().catch(e=>{
  console.error(e)
  $('#benchLoading').hidden=false
  $('#benchLoading').innerHTML='<p>实验未能加载，请检查课堂包是否完整。</p><a href="./index.html#experiments">返回实验馆</a>'
 })
}
window.addEventListener('hashchange',start)
window.addEventListener('pageshow',e=>{if(e.persisted){last=0;redraw()}})
start()
