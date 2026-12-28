import {$,$$,esc,icon,read,save,download,toast} from './ui.js'
import {Museum,bindOrbit} from './museum.js'
import {dispose} from './primitives.js'
import {preferredLevel} from './levels.js'

const stages={
 p:['小学','杠杆',()=>import(/* webpackChunkName: "free-primary" */ './free/primary.js')],
 m:['初中','电路',()=>import(/* webpackChunkName: "free-middle" */ './free/middle.js')],
 h:['高中','光路',()=>import(/* webpackChunkName: "free-high" */ './free/high.js')],
 u:['大学','振子',()=>import(/* webpackChunkName: "free-college" */ './free/college.js')]
}
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>b[i]===n)
const btn=(id,pic,text)=>'<button id="'+id+'" title="'+text+'" aria-label="'+text+'">'+icon(pic)+'</button>'
const option=(t,i)=>'<option value="'+i+'">'+esc(t)+'</option>'
export async function openStudio(id){
 const key=Object.hasOwn(stages,id)?id:Object.keys(stages).find(k=>stages[k][0]===preferredLevel())||'p'
 const {lab}=await stages[key][2]()
 return shelf=>mount(shelf,key,lab)
}
function mount(shelf,key,lab){
 const {title,intro,slots,presets,source,rule,limit}=lab
 const storage='studio.v1.'+key
 const empty=lab.empty||slots.map(()=>0)
 const valid=v=>Array.isArray(v)&&v.length===slots.length&&v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<slots[i].options.length)
 const history=read(storage,[])
 const records=Array.isArray(history)?history.filter(r=>valid(r?.values)&&typeof r.note==='string'&&typeof r.date==='string'):[]
 const initial=read(storage+'.setup',null)
 let values=valid(initial)?initial:presets[0].values
 const compact=key==='p'
 shelf.innerHTML=`<div class="bread"><a href="#experiments">${icon('ChevronLeft')}实验馆</a><i>/</i>自由实验室</div>
  <section class="freeStudio" data-phase="${key}">
   <div class="freeIntro"><div><h1>${esc(title)}</h1><p>${esc(intro)}</p></div>
    <div class="freeLevels" aria-label="切换实验室">${Object.entries(stages).map(([k,[level,name]])=>
     '<a href="#experiments/free/'+k+'" aria-current="'+(key===k?'page':'false')+'">'+level+'<span>'+name+'</span></a>').join('')}</div></div>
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
     <div class="freeData" aria-live="polite"></div>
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
 const pose=key==='m'?[.18,.15]:key==='u'?[.24,.23]:key==='h'?[.30,.27]:[.37,.31]
 view.config={width:9.3,height:5.7,pose,airborne:true}
 view.reset()
 let model,elapsed=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,raf=0,last=0
 let active=true,stopped=false
 const undo=[],selectors=all('[data-slot]')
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
  if(remember&&same(values,next))return
  const nextModel=lab.create(next.slice())
  if(model){
   if(remember)undo.push(values)
   view.scene.remove(model.root);dispose(model.root)
  }
  model=view.k=nextModel
  view.scene.add(model.root)
  values=next.slice()
  save(storage+'.setup',values)
  elapsed=!playing&&Number.isFinite(duration())?duration():0;last=0
  schedule()
  selectors.forEach((s,i)=>{s.value=String(values[i])})
  all('[data-example]').forEach(b=>b.setAttribute('aria-pressed',String(same(presets[b.dataset.example].values,values))))
  q('#freeActive').textContent=presets.find(x=>same(x.values,values))?.name||(same(values,empty)?'空台':'自由搭配')
  q('#freeUndo').disabled=!undo.length
  q('#freeClear').disabled=same(values,empty)
  const {headline,detail,readings}=lab.solve(values)
  q('.freeData').innerHTML='<div class="freeMeters">'+readings.map(([label,value])=>
    '<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>').join('')+'</div>'+
    '<p><b>'+esc(headline)+'</b>'+esc(detail)+'</p>'
  draw()
 }
 function describe(v){return slots.map((s,i)=>s.name+' · '+s.options[v[i]])}
 const unpack=r=>({...r,setup:describe(r.values),result:lab.solve(r.values)})
 function list(){
  q('#freeExport').disabled=!records.length
  q('#freeRecords').innerHTML=records.length?records.map((rec,i)=>{
   const {date,setup,result,note}=unpack(rec)
   return `<details class="freeEntry"><summary>${esc(result.headline)} <small>${esc(date)}</small></summary>
    <p>${esc(setup.join('，'))}</p><p>${result.readings.map(([n,v])=>esc(n+' '+v)).join(' · ')}</p>
    <textarea data-note="${i}" rows="2" aria-label="记录 ${i+1} 的实验笔记" placeholder="我的预测、观察和解释…">${esc(note)}</textarea>
    <div class="freeLine"><button data-recall="${i}">恢复这组搭配</button><button data-remove="${i}">删除记录</button></div></details>`
  }).join(''):'<p>搭好后点“记录这次实验”，再换一种搭法试试。记录保存在这台设备上。</p>'
  all('[data-note]').forEach(el=>el.oninput=()=>{records[el.dataset.note].note=el.value;save(storage,records)})
  all('[data-recall]').forEach(b=>b.onclick=()=>{apply(records[b.dataset.recall].values);q('.freeStage').scrollIntoView({block:'center'})})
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
  records.unshift({values:values.slice(),date:new Date().toLocaleString('zh-CN'),note:''})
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
 apply(values,false);playback();list()
 q('.freeStudio').dataset.ready=key
 return ()=>{
  stopped=true;cancelAnimationFrame(raf)
  resize.disconnect();visibility.disconnect()
  document.removeEventListener('visibilitychange',schedule)
  view.dispose()
 }
}
