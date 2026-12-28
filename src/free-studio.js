import {$,$$,esc,icon,read,save,download,toast} from './ui.js'
import {Museum,bindOrbit} from './museum.js'
import {dispose} from './primitives.js'
import {preferredLevel} from './levels.js'
import {dualView} from './free-dual.js'
import {benchFrame} from './free-framing.js'
import {setupSeries} from './free-series.js'
import {walkthrough} from './bench-walkthrough.js'
import {OrthographicCamera} from 'three'

import {benches,levels,loadBench} from './free-catalog.js'
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>b[i]===n)
const btn=(id,pic,text)=>'<button id="'+id+'" title="'+text+'" aria-label="'+text+'">'+icon(pic)+'</button>'
const option=(t,i)=>'<option value="'+i+'">'+esc(t)+'</option>'
const prompts={
 p:['猜一猜','从 A 换到 B，我猜会看到……'],
 m:['写下预测','只改这个条件，哪个现象会变？为什么？'],
 h:['预测与依据','估计读数怎样变化，写下依据或计算过程。'],
 u:['可检验的假设','预测量值或趋势，指出前提和能推翻假设的证据。']
}
export async function openStudio(id){
 const key=Object.hasOwn(benches,id)?id:Object.keys(levels).find(k=>levels[k]===preferredLevel())||'p'
 const [{lab,investigations,guide},audio]=await Promise.all([loadBench(key),key==='pipes'&&import(/* webpackChunkName: "instrument-sound" */ './instrument-sound.js')])
 return shelf=>mount(shelf,key,lab,investigations,audio,guide)
}
function mount(shelf,key,lab,investigations,audio,guide){
 const {level,pose}=benches[key]
 const choices=Object.entries(benches).filter(([,entry])=>entry.level===level)
 const params=new URLSearchParams(location.hash.split('?')[1])
 const direct=params.get('task')
 let current=investigations.find(x=>x.id===direct)
 const {title,intro,slots,presets,source,rule,limit}=lab
 const storage='studio.v1.'+key
 const empty=lab.empty||slots.map(()=>0)
 const valid=v=>Array.isArray(v)&&v.length===slots.length&&v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<slots[i].options.length)
 const stored=read(storage,[])
 const records=Array.isArray(stored)?stored.filter(r=>valid(r?.values)&&typeof r.note==='string'&&typeof r.date==='string'):[]
 const initial=read(storage+'.setup',null)
 let values=current?.a||(valid(initial)?initial:presets[0].values)
 const compact=level==='p'
 const related=__LINKED_LESSONS__[key]
 shelf.innerHTML=`<div class="bread"><a href="#experiments">${icon('ChevronLeft')}实验馆</a><i>/</i><a href="#experiments/benches?stage=${levels[level]}">装置目录</a><i>/</i>自由实验室</div>
  <section class="freeStudio" data-phase="${level}">
   <div class="freeIntro"><div><h1>${esc(title)}</h1><p>${esc(intro)}</p></div>
    <div class="freeLevels" aria-label="切换实验室">${Object.entries(levels).map(([k,label])=>
     '<a href="#experiments/free/'+k+'" aria-current="'+(level===k?'page':'false')+'">'+label+'</a>').join('')}</div></div>
   <div class="freePicker">
    <label class="benchSelect">换装置<select id="freeBench" aria-label="切换同学段装置">${choices.map(([k,b])=>'<option value="'+k+'"'+(key===k?' selected':'')+'>'+esc(b.title)+'</option>').join('')}</select></label>
    ${choices.length>1?'<div class="freeBenches">'+choices.map(([k,b])=>'<a href="#experiments/free/'+k+'" aria-current="'+(key===k?'page':'false')+'">'+esc(b.title)+'</a>').join('')+'</div>':''}
    <label>${icon('FlaskConical')}<select id="freeTask" aria-label="选择对照探究"><option value="">自由搭配 · 可选 ${investigations.length} 项探究</option>${investigations.map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join('')}</select></label>
   </div>
   <div class="freeGrid">
    <div class="freeMain">
     <div class="freeStage">
      <div class="freeBar"><span>${icon('Rotate3D')}拖动旋转 · 点选器材</span><div>
       <button id="freeTwin" aria-pressed="false">同屏对照</button>
       ${btn('freeOut','Minus','缩小')}${btn('freeIn','Plus','放大')}${btn('freeReset','Focus','恢复视角')}
      </div></div>
      <div class="freeFrame">
       <canvas aria-label="${esc(title)}三维装置，所有选择也可在器材面板完成"></canvas>
       <div class="freeCaptions" hidden aria-live="polite"><span></span><span></span></div>
      </div>
      <label class="freeSeek" hidden>
       <span>${lab.clockScale?'模拟时间':'演示进度'}</span>
       <input type="range" min="0" id="freeSeek" value="0" aria-label="拖动并暂停演示">
       <span id="freeClock" aria-hidden="true"></span>
      </label>
      <div class="freeBar freeTransport"><div><button id="freePlay"></button>${btn('freeReplay','RotateCcw','从头演示')}</div>
       <span id="freeActive"></span><div><button id="freeFront">正面</button><button id="freeTop">俯视</button></div></div>
     </div>
     ${audio?'<div class="freeKeys"><div>'+slots.slice(0,5).map((s,i)=>'<button data-pipe="'+(i+1)+'">'+(i+1)+' 号</button>').join('')+'</div>'+btn('freeMute','Volume2','关闭管乐器声音')+'</div>':''}
     <div id="freeCompare" hidden></div>
     <div class="freeData" aria-live="polite"></div>
     <div class="freeReference">
      <div class="freeLine"><button id="freePin" aria-controls="freeResults" aria-pressed="false">${icon('Layers3')}固定这组读数</button>
       <span id="freeHint" role="status"></span></div>
      <div id="freeResults" hidden></div>
     </div>
     <details id="freeSeries"></details>
     <details id="freeReason" hidden><summary>核对结果与原理</summary><div></div></details>
    </div>
    <section class="freeTools"><div class="freeLine"><h2>${icon('SlidersHorizontal')}${compact?'动手搭一搭':'器材与条件'}</h2><button id="freeUndo" disabled>${icon('RotateCcw')}撤销</button></div>
     <div class="freePresets">${presets.map(({name,values},i)=>same(values,empty)?'':'<button data-example="'+i+'">'+esc(name)+'</button>').join('')}</div>
     <div class="freeSlots">${slots.map(({name,options},i)=>'<label><span>'+esc(name)+'</span><select data-slot="'+i+'">'+options.map(option).join('')+'</select></label>').join('')}</div>
     <div class="freeActions"><button id="freeClear">${icon('Trash2')}清空</button><button id="freeRecord" class="primary">${icon('NotebookPen')}记录这次实验</button></div>
    </section>
   </div>
   <div class="freeAfter">
    <section><h2>${icon('BookOpen')}${compact?'想一想，为什么':'实验原理'}</h2><p>${esc(rule)}</p><p class="freeLimit">${esc(limit)}</p>
     <a href="${esc(source[1])}" target="_blank" rel="noreferrer">${esc(source[0])} ${icon('ArrowUpRight')}</a>
     ${related?`<p><a class="benchLesson" href="./lesson.html#${related[0]}">${icon('BookOpen')} ${related[1]}原理课 · ${esc(related[2])}</a></p>`:''}</section>
    <section><div class="freeLine"><h2>${icon('NotebookPen')}对比记录</h2><button id="freeExport">${icon('Download')}导出记录</button></div>
     <div id="freeRecords"></div></section>
   </div>
  </section>`
 const q=s=>$(s,shelf),all=s=>$$(s,shelf)
 q('#freeBench').onchange=e=>{location.hash='experiments/free/'+e.target.value}
 const listening=lab.setupListening?.(q('.freeStage'),lab.tones,toast)
 const series=setupSeries(q('#freeSeries'),lab,compact,()=>values,apply)
 const canvas=q('canvas'),view=new Museum(canvas,true)
 const dual=dualView(view,q('.freeFrame'),lab)
 const seek=q('#freeSeek'),clock=q('#freeClock')
 view.config=benchFrame(key,pose)
 view.reset()
 let model,elapsed=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,raf=0,last=0
 let active=true,stopped=false,reference=null
 const undo=[],selectors=all('[data-slot]'),drafts=new Map()
 let ctx,release,muted=false,sequence=0
 function silence(){sequence++;release?.();release=null}
 async function playPipe(){
  if(!audio||openingWalk)return
  silence()
  const {frequency}=lab.solve(values),token=sequence
  if(!frequency||muted||document.hidden||stopped)return
  try{
   ctx??=new AudioContext()
   if(ctx.state!=='running')await ctx.resume()
   if(sequence===token&&!document.hidden&&!stopped)
    release=audio.measuredTone(ctx,'panpipes',{frequency,closed:Boolean(values[5])})
  }catch{if(!stopped)toast('浏览器暂时无法播放合成音，仍可查看基频与振动。')}
 }
 if(audio){
  all('[data-pipe]').forEach(b=>b.onclick=()=>{const next=values.slice();next[6]=+b.dataset.pipe;apply(next)})
  const mute=q('#freeMute')
  mute.setAttribute('aria-pressed','false')
  mute.onclick=()=>{
   muted=!muted
   mute.innerHTML=icon(muted?'VolumeX':'Volume2')
   mute.title=muted?'打开管乐器声音':'关闭管乐器声音'
   mute.setAttribute('aria-label',mute.title)
   mute.setAttribute('aria-pressed',String(muted))
   if(muted)silence()
   else playPipe()
  }
  document.addEventListener('visibilitychange',silence)
  window.addEventListener('pagehide',silence)
 }
 function draw(){
  if(stopped||!model)return
  dual.draw(elapsed)
  tour?.frame?.(elapsed)
  if(seek.parentNode.hidden)return
  const n=Math.round(elapsed*seekUnits())
  const value=lab.clockScale?(n/1000).toFixed(3)+' s':Math.round(n/10)+'%'
  seek.value=String(n)
  seek.style.setProperty('--fill',100*n/Number(seek.max)+'%')
  if(clock.textContent!==value){
   clock.textContent=value
   seek.setAttribute('aria-valuetext',value)
  }
 }
 function tick(now){
  if(last)elapsed=Math.min(duration(),elapsed+Math.min(.09,(now-last)/1000))
  last=now;draw()
  if(elapsed<duration())raf=requestAnimationFrame(tick)
  else{playback();tour?.advance?.()}
 }
 const duration=()=>Math.max(model?.duration??Infinity,dual.duration)
 const startTime=()=>!playing&&Number.isFinite(duration())?duration():0
 // Some animations deliberately pause on impact or stretch their final
 // segment. Show physical time only for a calibrated constant time scale.
 const seekUnits=()=>lab.clockScale?1000*lab.clockScale:1000/duration()
 seek.oninput=()=>{
  playing=false
  elapsed=seek.value===seek.max?duration():seek.valueAsNumber/seekUnits()
  playback();draw()
 }
 function twinStatus(){
  const trial=current&&!reference
  const b=q('#freeTwin')
  b.textContent=dual.active?'回到单屏':trial?'A/B 同屏':'同屏对照'
  b.title=dual.active?'保留当前搭配，回到单屏':trial?'同时观察 A 和 B':reference?'同时观察固定和当前两组':'固定当前搭配，在另一个画面换器材'
  b.setAttribute('aria-pressed',String(dual.active))
  dual.describe(values,trial&&same(values,current.b))
 }
 function stopTwin(){
  dual.close()
  elapsed=Math.min(elapsed,duration())
  twinStatus();playback();draw()
 }
 q('#freeTwin').onclick=()=>{
  tour?.stop()
  if(dual.active)return stopTwin()
  if(!reference&&!current)pin(values)
  dual.open(reference||current.a)
  if(!reference&&!same(values,current.b))apply(current.b)
  else{
   elapsed=startTime()
   twinStatus();playback();draw()
  }
 }
 function schedule(){
  cancelAnimationFrame(raf);last=0
  if(playing&&active&&!document.hidden&&!stopped&&elapsed<duration())raf=requestAnimationFrame(tick)
 }
 function playback(){
  // Keep the user's autoplay preference when a single run reaches its end.
  const idle=duration()===0,ended=elapsed>=duration(),running=playing&&!ended
  const play=q('#freePlay'),replay=q('#freeReplay')
  play.disabled=idle
  play.innerHTML=idle?'静止':ended?icon('RotateCcw')+'重播':running?icon('Pause')+'暂停':icon('Play')+'播放'
  play.setAttribute('aria-pressed',String(running))
  replay.hidden=ended
  seek.parentNode.hidden=idle||!Number.isFinite(duration())
  if(!seek.parentNode.hidden)seek.max=String(Math.round(duration()*seekUnits()))
  schedule()
 }
 function zoom(n){view.scale=Math.min(4,Math.max(.55,view.scale*n));draw()}
 const pick=(x,y)=>{
  const point=dual.local(x,y)
  if(!point)return toast('这组搭配已固定，请在另一组点选器材。')
  for(const hit of view.hit(...point))for(let o=hit.object;o;o=o.parent){
   const sel=selectors[o.userData.slot]
   if(!sel)continue
   if(Number.isInteger(o.userData.value)&&sel.options[o.userData.value]){
    sel.value=String(o.userData.value)
    sel.onchange()
    return
   }
   sel.focus({preventScroll:true})
   if(sel.getBoundingClientRect().bottom>innerHeight)sel.scrollIntoView({block:'center'})
   try{sel.showPicker?.()}catch{}
   return
  }
 }
 const orbitCamera=view.camera,frontCamera=new OrthographicCamera(-1,1,1,-1,.04,98)
 const perspective=()=>{
  view.camera=orbitCamera
  q('#freeFront').setAttribute('aria-pressed','false')
  q('#freeTop').setAttribute('aria-pressed','false')
 }
 // Project the handle stops once per gesture. A replacement assembly
 // can then be drawn at each detent without losing the grab or camera.
 function grab(x,y){
  if(!model?.stops||!view.dimensions)return
  const uv=dual.local(x,y)
  if(!uv)return
  let handle=view.hit(...uv)[0]?.object
  while(handle&&!handle.userData.slide)handle=handle.parent
  if(!handle)return
  const slot=handle.userData.slot
  const [width,height]=dual.panelSize
  const stops=model.stops.map(v=>v.clone().applyMatrix4(model.root.matrixWorld).project(view.camera))
  const original=values,initial=original[slot],start=stops[initial]
  let positions=stops.map(p=>[(p.x-start.x)*width/2,(start.y-p.y)*height/2])
  // Looking down a rail can collapse its whole travel to a few pixels.
  // Fall back to the front scale's direction, one step per 12 px.
  if(positions.every(([x,y])=>Math.hypot(x,y)<14)){
   const a=model.stops[0],b=model.stops.at(-1)
   const dx=Math.sign(b.x-a.x),dy=Math.sign(a.y-b.y)
   if(!model.stops.every(p=>p.z===a.z&&(dx?p.y===a.y:p.x===a.x))||(!dx&&!dy))return
   positions=model.stops.map((_,i)=>[dx*(i-initial)*12,dy*(i-initial)*12])
  }
  // A single detent on a phone may be much closer than the usual
  // seven-pixel tap tolerance. Keep stationary taps available to pick.
  const adjacent=[positions[initial-1],positions[initial+1]].filter(Boolean)
  const threshold=Math.max(1.5,Math.min(7,...adjacent.map(([x,y])=>.7*Math.hypot(x,y))))
  let first=true
  function move(dx,dy){
   if(stopped||(!first&&undo.at(-1)!==original))return
   const distances=positions.map(([x,y])=>(x-dx)**2+(y-dy)**2)
   const nearest=distances.indexOf(Math.min(...distances))
   if(nearest===values[slot])return
   // Returning to the start in the same gesture leaves no undo entry.
   if(!first&&nearest===initial){
    apply(undo.pop(),false)
    first=true
    return
   }
   const next=values.slice()
   next[slot]=nearest
   apply(next,first)
   first=false
  }
  return {move,threshold}
 }
 bindOrbit(canvas,view,{draw,pick,zoom,change:perspective,grab})
 q('#freeIn').onclick=()=>zoom(1.2)
 q('#freeOut').onclick=()=>zoom(1/1.2)
 q('#freeReset').onclick=()=>{perspective();view.reset();draw()}
 q('#freeFront').title='正面读数，消除前后刻度的视差'
 q('#freeFront').onclick=()=>{
  view.camera=frontCamera;view.yaw=0;view.pitch=0
  q('#freeTop').setAttribute('aria-pressed','false')
  q('#freeFront').setAttribute('aria-pressed','true')
  draw()
 }
 q('#freeTop').onclick=()=>{
  perspective();view.yaw=0;view.pitch=1.56
  if(lab.setupTour){
   // Orthographic projection onto the xz-plane, with -z pointing up.
   view.camera=frontCamera;view.pitch=Math.PI/2
  }
  q('#freeTop').setAttribute('aria-pressed','true')
  draw()
 }
 const restart=()=>{playing=true;elapsed=0;playback();draw()}
 q('#freePlay').onclick=()=>{
  if(elapsed>=duration())return restart()
  playing=!playing;playback()
 }
 q('#freeReplay').onclick=restart
 function apply(next,remember=true){
  if(remember&&same(values,next)){markTrial();playPipe();return}
  const changed=!!model
  const nextModel=lab.create(next.slice())
  if(model){
   if(remember)undo.push(values)
   view.scene.remove(model.root);dispose(model.root)
  }
  model=view.k=nextModel
  view.scene.add(model.root)
  values=next.slice()
  listening?.update(values)
  tour?.update(values)
  if(audio){
   for(const b of all('[data-pipe]')){
    const n=+b.dataset.pipe
    b.disabled=!values[n-1]
    b.setAttribute('aria-pressed',String(n===values[6]))
    b.setAttribute('aria-label',n+' 号管 · '+slots[n-1].options[values[n-1]])
   }
   if(changed)playPipe()
  }
  save(storage+'.setup',values)
  elapsed=startTime();last=0
  twinStatus()
  playback()
  selectors.forEach((s,i)=>{s.value=String(values[i])})
  all('[data-example]').forEach(b=>b.setAttribute('aria-pressed',String(same(presets[b.dataset.example].values,values))))
  q('#freeActive').textContent=presets.find(x=>same(x.values,values))?.name||(same(values,empty)?'空台':'自由搭配')
  q('#freeUndo').disabled=!undo.length
  q('#freeClear').disabled=same(values,empty)
  markTrial()
  const result=lab.solve(values)
  const {headline,detail,readings}=result
  const note=Number.isFinite(model.duration)&&model.duration>0
   ?'<div class="freeSummary">本组计算结果<span>改变条件时更新，拖动进度只回看演示</span></div>':''
  q('.freeData').innerHTML=note+'<div class="freeMeters">'+readings.map(([label,value])=>
    '<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>').join('')+'</div>'+
    '<p><b>'+esc(headline)+'</b>'+esc(detail)+'</p>'
  compare(result)
  series.update()
  draw()
 }
 function pin(v){
  if(dual.active)stopTwin()
  reference=v?.slice()||null
  twinStatus()
  const b=q('#freePin')
  b.setAttribute('aria-pressed',String(!!reference))
  b.innerHTML=reference?icon('X')+'结束对比':icon('Layers3')+'固定这组读数'
  compare(lab.solve(values))
 }
 q('#freePin').onclick=()=>pin(reference?null:values)
 const differences=(a,b)=>slots.flatMap(({name,options},i)=>a[i]===b[i]?[]:[[name,options[a[i]],options[b[i]]]])
 function compare(now){
  const output=q('#freeResults'),hint=q('#freeHint')
  output.hidden=!reference
  output.replaceChildren()
  if(!reference){
   hint.textContent=compact?'留住这一次，再换一样器材。':'固定后改动一个条件，对照两次读数。'
   return
  }
  const changes=differences(reference,values)
  hint.textContent=!changes.length?'已固定。试着改动一个条件。':changes.length===1
   ?'只改了「'+changes[0][0]+'」，其余条件相同。'
   :compact?'换了 '+changes.length+' 处。一次只换一处，更容易找到原因。':'已改动 '+changes.length+' 个条件，无法单独判断某一项的作用。'
  output.innerHTML=table(changes,lab.solve(reference),now,'固定','当前')+
   '<button id="freeRestore">还原固定搭配</button>'
  q('#freeRestore').disabled=!changes.length
  q('#freeRestore').onclick=()=>apply(reference)
 }
 function table(changes,before,now,left,right){
  // When an instrument changes modes a meter may show a different quantity.
  const a=new Map(before.readings),b=new Map(now.readings)
  const row=([key,left,right])=>'<tr><th scope="row">'+esc(key)+'</th><td>'+esc(left??'—')+
   '</td><td'+(left===right?'':' class="changed"')+'>'+esc(right??'—')+'</td></tr>'
  return '<table class="freeReadings" aria-label="'+left+'读数与'+right+'读数"><thead><tr><th scope="col">对照项</th>'+
   '<th scope="col">'+left+'</th><th scope="col">'+right+'</th></tr></thead><tbody>'+
   changes.map(row).join('')+[...new Set([...a.keys(),...b.keys()])].map(n=>row([n,a.get(n),b.get(n)])).join('')+
   row(['现象',before.headline,now.headline])+'</tbody></table>'
 }
 function markTrial(){
  if(!current)return
  for(const b of all('[data-setup]'))b.setAttribute('aria-pressed',String(same(values,current[b.dataset.setup])))
 }
 function renderTask(){
  series.reset(current)
  const prompt=q('#freeCompare'),reason=q('#freeReason')
  q('#freeTask').value=current?.id||''
  prompt.hidden=reason.hidden=!current
  reason.open=false
  prompt.replaceChildren()
  if(!current)return
  const {question,a,b,observe,expected,explain,limit,source}=current
  const axis=a.findIndex((n,i)=>n!==b[i]),slot=slots[axis]
  const setup=(v,key)=>'<button data-setup="'+key+'">'+key.toUpperCase()+' · '+esc(slot.options[v[axis]])+'</button>'
  const [label,hint]=prompts[level]
  prompt.innerHTML='<strong>'+esc(question)+'</strong><div><span>'+esc(slot.name)+'</span>'+setup(a,'a')+setup(b,'b')+'</div><p>'+esc(observe)+'</p>'+
   '<label for="freePrediction">'+label+'<small>选填，记录实验时一起保存</small></label>'+
   '<textarea id="freePrediction" rows="2" placeholder="'+hint+'"></textarea>'+
   '<details id="freePair"><summary>对照 A、B 两组读数</summary></details>'
  const field=q('#freePrediction'),pair=q('#freePair'),id=current.id
  field.value=drafts.get(id)||''
  field.oninput=()=>drafts.set(id,field.value)
  // Opening the guided comparison must not replace a learner’s pinned setup.
  pair.ontoggle=()=>{
   if(pair.open&&!pair.querySelector('table'))pair.insertAdjacentHTML('beforeend',table(differences(a,b),lab.solve(a),lab.solve(b),'A','B'))
  }
  for(const control of all('[data-setup]'))control.onclick=()=>{
   const next=current[control.dataset.setup]
   apply(next)
   if(playing)restart()
  }
  q('#freeReason div').innerHTML=[[compact?'看到了什么':'结果与证据',expected],[compact?'为什么':'原理与推导',explain],['适用条件',limit]]
   .map(([heading,text])=>'<h3>'+heading+'</h3><p>'+esc(text)+'</p>').join('')+
   '<a href="'+esc(source[1])+'" target="_blank" rel="noreferrer">'+esc(source[0])+' '+icon('ArrowUpRight')+'</a>'
  markTrial()
 }
 const setTask=x=>{
  if(dual.active&&!reference)stopTwin()
  current=x
  twinStatus()
  history.replaceState(null,'','#experiments/free/'+key+(x?'?task='+x.id:''))
  renderTask()
 }
 q('#freeTask').onchange=()=>{
  tour?.stop()
  setTask(investigations.find(x=>x.id===q('#freeTask').value))
  if(current)apply(current.a)
 }
 function describe(v){return slots.map((s,i)=>s.name+' · '+s.options[v[i]])}
 const unpack=r=>({...r,topic:investigations.find(x=>x.id===r.task)?.title,setup:describe(r.values),result:lab.solve(r.values)})
 function list(){
  q('#freeExport').disabled=!records.length
  q('#freeRecords').innerHTML=records.length?records.map((rec,i)=>{
   const {date,setup,result,note,topic,prediction}=unpack(rec)
   return `<details class="freeEntry"><summary>${esc(result.headline)} <small>${esc(date)}</small></summary>
    ${topic?'<strong>'+esc(topic)+'</strong>':''}${prediction?'<p class="freeGuess">我的预测 · '+esc(prediction)+'</p>':''}<p>${esc(setup.join('，'))}</p><p>${result.readings.map(([n,v])=>esc(n+' '+v)).join(' · ')}</p>
    <textarea data-note="${i}" rows="2" aria-label="记录 ${i+1} 的实验笔记" placeholder="我的预测、观察和解释…">${esc(note)}</textarea>
    <div class="freeLine"><button data-recall="${i}">恢复这组搭配</button><button data-pin="${i}">与当前对比</button><button data-remove="${i}">删除记录</button></div></details>`
  }).join(''):'<p>搭好后点“记录这次实验”，再换一种搭法试试。记录保存在这台设备上。</p>'
  all('[data-note]').forEach(el=>el.oninput=()=>{records[el.dataset.note].note=el.value;save(storage,records)})
  all('[data-pin]').forEach(b=>b.onclick=()=>{
   pin(records[b.dataset.pin].values)
   q('#freePin').focus({preventScroll:true})
   q('.freeReference').scrollIntoView({block:'center'})
  })
  all('[data-recall]').forEach(b=>b.onclick=()=>{const rec=records[b.dataset.recall];setTask(investigations.find(x=>x.id===rec.task));apply(rec.values);q('.freeStage').scrollIntoView({block:'center'})})
  all('[data-remove]').forEach(b=>b.onclick=()=>{
   if(!confirm('删除这次搭配、读数与笔记？'))return
   records.splice(+b.dataset.remove,1);save(storage,records);list()
  })
 }
 selectors.forEach((s,i)=>s.onchange=()=>{const next=values.slice();next[i]=Number(s.value);apply(next)})
 all('[data-example]').forEach(b=>b.onclick=()=>apply(presets[b.dataset.example].values))
 q('#freeClear').onclick=()=>apply(empty)
 q('#freeUndo').onclick=()=>{if(undo.length)apply(undo.pop(),false)}
 q('#freeRecord').onclick=()=>{
  const prediction=current?drafts.get(current.id)?.trim()||undefined:undefined
  records.unshift({task:current?.id,prediction,values:values.slice(),date:new Date().toLocaleString('zh-CN'),note:''})
  save(storage,records);list()
  q('.freeEntry').open=true
  toast('已记录这次搭配和读数，可在下方补充笔记。')
 }
 q('#freeExport').onclick=()=>download(title+'-对比记录.json',{title,rule,limit,source,records:records.map(unpack),
  comparison:reference?{reference:unpack({values:reference}),current:unpack({values})}:undefined})
 const resize=new ResizeObserver(()=>{
  if(stopped)return
  view.resize(canvas.clientWidth,canvas.clientHeight,devicePixelRatio);draw()
 })
 const visibility=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;schedule()})
 resize.observe(canvas);visibility.observe(canvas)
 document.addEventListener('visibilitychange',schedule)
 let priorTask,openingWalk=false
 function showStep(next,restore=false){
  if(dual.active)stopTwin()
  if(restore&&priorTask)setTask(priorTask)
  else if(current)setTask()
  perspective();view.reset()
  if(same(next,values)){
   tour.update(values)
   if(audio)playPipe()
  }else apply(next)
  if(!openingWalk||!matchMedia('(prefers-reduced-motion: reduce)').matches)restart()
 }
 const stage=q('.freeStage')
 const tour=guide?walkthrough(stage,lab,guide,showStep,()=>{priorTask=current}):lab.setupTour?.(stage,lab,showStep)
 renderTask();apply(values,false);list()
 if(!direct&&params.get('walk')==='1'){
  openingWalk=true
  try{tour.begin()}finally{openingWalk=false}
  history.replaceState(null,'','#experiments/free/'+key)
 }
 q('.freeStudio').dataset.ready=key
 return ()=>{
  stopped=true;cancelAnimationFrame(raf)
  tour?.close()
  listening?.close()
  resize.disconnect();visibility.disconnect()
  document.removeEventListener('visibilitychange',schedule)
  if(audio){
   silence();ctx?.close()
   window.removeEventListener('pagehide',silence)
   document.removeEventListener('visibilitychange',silence)
  }
  dual.close();view.dispose()
 }
}
