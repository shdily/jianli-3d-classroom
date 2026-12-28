import {$,$$,esc,icon,read,save,download,toast} from './ui.js'
import {Museum,bindOrbit} from './museum.js'
import {dispose} from './primitives.js'
import {preferredLevel} from './levels.js'

import {benches,levels,loadBench} from './free-catalog.js'
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>b[i]===n)
const btn=(id,pic,text)=>'<button id="'+id+'" title="'+text+'" aria-label="'+text+'">'+icon(pic)+'</button>'
const option=(t,i)=>'<option value="'+i+'">'+esc(t)+'</option>'
export async function openStudio(id){
 const key=Object.hasOwn(benches,id)?id:Object.keys(levels).find(k=>levels[k]===preferredLevel())||'p'
 const [{lab,investigations},audio]=await Promise.all([loadBench(key),key==='pipes'&&import(/* webpackChunkName: "instrument-sound" */ './instrument-sound.js')])
 return shelf=>mount(shelf,key,lab,investigations,audio)
}
function mount(shelf,key,lab,investigations,audio){
 const {level,pose}=benches[key]
 const choices=Object.entries(benches).filter(([,entry])=>entry.level===level)
 const direct=new URLSearchParams(location.hash.split('?')[1]).get('task')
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
 shelf.innerHTML=`<div class="bread"><a href="#experiments">${icon('ChevronLeft')}实验馆</a><i>/</i>自由实验室</div>
  <section class="freeStudio" data-phase="${level}">
   <div class="freeIntro"><div><h1>${esc(title)}</h1><p>${esc(intro)}</p></div>
    <div class="freeLevels" aria-label="切换实验室">${Object.entries(levels).map(([k,label])=>
     '<a href="#experiments/free/'+k+'" aria-current="'+(level===k?'page':'false')+'">'+label+'</a>').join('')}</div></div>
   <div class="freePicker">
    ${choices.length>1?'<div class="freeBenches">'+choices.map(([k,b])=>'<a href="#experiments/free/'+k+'" aria-current="'+(key===k?'page':'false')+'">'+esc(b.title)+'</a>').join('')+'</div>':''}
    <label>${icon('FlaskConical')}<select id="freeTask" aria-label="选择对照探究"><option value="">自由搭配 · 可选 ${investigations.length} 项探究</option>${investigations.map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join('')}</select></label>
   </div>
   <div class="freeGrid">
    <div class="freeMain">
     <div class="freeStage">
      <div class="freeBar"><span>${icon('Rotate3D')}拖动旋转 · 点选器材</span><div>
       ${btn('freeOut','Minus','缩小')}${btn('freeIn','Plus','放大')}${btn('freeReset','Focus','恢复视角')}
      </div></div>
      <canvas aria-label="${esc(title)}三维装置，所有选择也可在器材面板完成"></canvas>
      <div class="freeBar freeTransport"><div><button id="freePlay"></button>${btn('freeReplay','RotateCcw','从头演示')}</div>
       <span id="freeActive"></span><div><button id="freeFront">正面</button><button id="freeTop">俯视</button></div></div>
     </div>
     ${audio?'<div class="freeKeys"><div>'+slots.slice(0,5).map((s,i)=>'<button data-pipe="'+(i+1)+'">'+(i+1)+' 号</button>').join('')+'</div>'+btn('freeMute','Volume2','关闭管乐器声音')+'</div>':''}
     <div id="freeCompare" hidden></div>
     <div class="freeData" aria-live="polite"></div>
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
     <a href="${esc(source[1])}" target="_blank" rel="noreferrer">${esc(source[0])} ${icon('ArrowUpRight')}</a></section>
    <section><div class="freeLine"><h2>${icon('NotebookPen')}对比记录</h2><button id="freeExport">${icon('Download')}导出记录</button></div>
     <div id="freeRecords"></div></section>
   </div>
  </section>`
 const q=s=>$(s,shelf),all=s=>$$(s,shelf)
 const canvas=q('canvas'),view=new Museum(canvas,true)
 view.config={width:9.3,height:5.7,pose,airborne:true}
 view.reset()
 let model,elapsed=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,raf=0,last=0
 let active=true,stopped=false
 const undo=[],selectors=all('[data-slot]')
 let ctx,release,muted=false,sequence=0
 function silence(){sequence++;release?.();release=null}
 async function playPipe(){
  if(!audio)return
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
  if(!stopped&&model){model.update(elapsed);view.draw()}
 }
 function tick(now){
  if(last)elapsed+=Math.min(.09,(now-last)/1000)
  last=now;draw()
  if(elapsed<duration())raf=requestAnimationFrame(tick)
 }
 const duration=()=>model?.duration??Infinity
 function schedule(){
  cancelAnimationFrame(raf);last=0
  if(playing&&active&&!document.hidden&&!stopped&&elapsed<duration())raf=requestAnimationFrame(tick)
 }
 function playback(){
  q('#freePlay').innerHTML=playing?icon('Pause')+'暂停':icon('Play')+'播放'
  q('#freePlay').setAttribute('aria-pressed',String(playing))
  schedule()
 }
 function zoom(n){view.scale=Math.min(4,Math.max(.55,view.scale*n));draw()}
 const pick=(x,y)=>{
  for(const hit of view.hit(x,y))for(let o=hit.object;o;o=o.parent){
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
 bindOrbit(canvas,view,{draw,pick,zoom})
 q('#freeIn').onclick=()=>zoom(1.2)
 q('#freeOut').onclick=()=>zoom(1/1.2)
 q('#freeReset').onclick=()=>{view.reset();draw()}
 q('#freeFront').onclick=()=>{view.yaw=0;view.pitch=0;draw()}
 q('#freeTop').onclick=()=>{view.yaw=0;view.pitch=1.56;draw()}
 q('#freePlay').onclick=()=>{playing=!playing;playback()}
 q('#freeReplay').onclick=()=>{playing=true;elapsed=0;playback();draw()}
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
  elapsed=!playing&&Number.isFinite(duration())?duration():0;last=0
  schedule()
  selectors.forEach((s,i)=>{s.value=String(values[i])})
  all('[data-example]').forEach(b=>b.setAttribute('aria-pressed',String(same(presets[b.dataset.example].values,values))))
  q('#freeActive').textContent=presets.find(x=>same(x.values,values))?.name||(same(values,empty)?'空台':'自由搭配')
  q('#freeUndo').disabled=!undo.length
  q('#freeClear').disabled=same(values,empty)
  markTrial()
  const {headline,detail,readings}=lab.solve(values)
  q('.freeData').innerHTML='<div class="freeMeters">'+readings.map(([label,value])=>
    '<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>').join('')+'</div>'+
    '<p><b>'+esc(headline)+'</b>'+esc(detail)+'</p>'
  draw()
 }
 function markTrial(){
  if(!current)return
  for(const b of all('[data-setup]'))b.setAttribute('aria-pressed',String(same(values,current[b.dataset.setup])))
 }
 function renderTask(){
  const prompt=q('#freeCompare'),reason=q('#freeReason')
  q('#freeTask').value=current?.id||''
  prompt.hidden=reason.hidden=!current
  reason.open=false
  prompt.replaceChildren()
  if(!current)return
  const {question,a,b,observe,expected,explain,limit,source}=current
  const axis=a.findIndex((n,i)=>n!==b[i]),slot=slots[axis]
  const setup=(v,key)=>'<button data-setup="'+key+'">'+key.toUpperCase()+' · '+esc(slot.options[v[axis]])+'</button>'
  prompt.innerHTML='<strong>'+esc(question)+'</strong><div><span>'+esc(slot.name)+'</span>'+setup(a,'a')+setup(b,'b')+'</div><p>'+esc(observe)+'</p>'
  for(const control of all('[data-setup]'))control.onclick=()=>{
   const next=current[control.dataset.setup]
   apply(next)
   if(playing){elapsed=0;last=0;draw();schedule()}
  }
  q('#freeReason div').innerHTML=[[compact?'看到了什么':'结果与证据',expected],[compact?'为什么':'原理与推导',explain],['适用条件',limit]]
   .map(([heading,text])=>'<h3>'+heading+'</h3><p>'+esc(text)+'</p>').join('')+
   '<a href="'+esc(source[1])+'" target="_blank" rel="noreferrer">'+esc(source[0])+' '+icon('ArrowUpRight')+'</a>'
  markTrial()
 }
 const setTask=x=>{
  current=x
  history.replaceState(null,'','#experiments/free/'+key+(x?'?task='+x.id:''))
  renderTask()
 }
 q('#freeTask').onchange=()=>{
  setTask(investigations.find(x=>x.id===q('#freeTask').value))
  if(current)apply(current.a)
 }
 function describe(v){return slots.map((s,i)=>s.name+' · '+s.options[v[i]])}
 const unpack=r=>({...r,topic:investigations.find(x=>x.id===r.task)?.title,setup:describe(r.values),result:lab.solve(r.values)})
 function list(){
  q('#freeExport').disabled=!records.length
  q('#freeRecords').innerHTML=records.length?records.map((rec,i)=>{
   const {date,setup,result,note,topic}=unpack(rec)
   return `<details class="freeEntry"><summary>${esc(result.headline)} <small>${esc(date)}</small></summary>
    ${topic?'<strong>'+esc(topic)+'</strong>':''}<p>${esc(setup.join('，'))}</p><p>${result.readings.map(([n,v])=>esc(n+' '+v)).join(' · ')}</p>
    <textarea data-note="${i}" rows="2" aria-label="记录 ${i+1} 的实验笔记" placeholder="我的预测、观察和解释…">${esc(note)}</textarea>
    <div class="freeLine"><button data-recall="${i}">恢复这组搭配</button><button data-remove="${i}">删除记录</button></div></details>`
  }).join(''):'<p>搭好后点“记录这次实验”，再换一种搭法试试。记录保存在这台设备上。</p>'
  all('[data-note]').forEach(el=>el.oninput=()=>{records[el.dataset.note].note=el.value;save(storage,records)})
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
  records.unshift({task:current?.id,values:values.slice(),date:new Date().toLocaleString('zh-CN'),note:''})
  save(storage,records);list()
  q('.freeEntry').open=true
  toast('已记录这次搭配和读数，可在下方补充笔记。')
 }
 q('#freeExport').onclick=()=>download(title+'-对比记录.json',{title,rule,limit,source,records:records.map(unpack)})
 const resize=new ResizeObserver(()=>{
  if(stopped)return
  view.resize(canvas.clientWidth,canvas.clientHeight,devicePixelRatio);draw()
 })
 const visibility=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;schedule()})
 resize.observe(canvas);visibility.observe(canvas)
 document.addEventListener('visibilitychange',schedule)
 renderTask();apply(values,false);playback();list()
 q('.freeStudio').dataset.ready=key
 return ()=>{
  stopped=true;cancelAnimationFrame(raf)
  resize.disconnect();visibility.disconnect()
  document.removeEventListener('visibilitychange',schedule)
  if(audio){
   silence();ctx?.close()
   window.removeEventListener('pagehide',silence)
   document.removeEventListener('visibilitychange',silence)
  }
  view.dispose()
 }
}
