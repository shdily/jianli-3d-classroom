import {$,$$,esc,icon,read,save} from './ui.js'
import {stages,purpose,searchIndex,createIndex} from './discovery.js'
import {preferredLevel,chooseLevel} from './levels.js'
import {diagram} from './bench-diagrams.js'

const topics=__FINDER__
const practice=__PRACTICE__
const options=entries=>entries.map(([key,title])=>`<option value="${esc(key)}">${esc(title)}</option>`).join('')
function card(row){
 const tag=row.kind==='lab'?'Layers3':row.kind==='lesson'?'BookOpen':'FlaskConical'
 return `<a data-found="${row.id}" class="lessonTile foundCard" href="${row.url}">
  <div class="tileArt"><img loading="lazy" decoding="async" alt="" src="${row.bench?diagram(row.bench):'./art/'+row.img+'.webp'}"><span>${icon(tag)}${purpose[row.kind]}</span></div>
  <div class="tileTitle"><span>${row.gradeLabel} · ${esc(row.area)} · ${esc(row.section)}</span><strong>${esc(row.title)}</strong>
   <p>${esc(row.question)}</p><div class="foundTerms">${row.terms.slice(0,3).map(t=>'<small>'+esc(t)+'</small>').join('')}</div>
  </div>${icon('ArrowUpRight')}</a>`
}
export function mountFinder({shelf,domains,cards,items,request,focus}){
 const data=createIndex(domains,cards,items,topics,practice)
 const fragment=location.hash.slice(1).split('?')[1]||''
 const params=new URLSearchParams(fragment)
 const safe=(value,list)=>list.includes(value)?value:''
 const preferred=preferredLevel()
 const state={kind:safe(params.get('kind'),Object.keys(purpose)),domain:safe(params.get('domain'),domains.map(d=>d.id)),
  stage:safe(params.get('stage')??(focus?'':preferred),stages),query:(params.get('q')||'').slice(0,90),
  grade:params.get('grade')||'',topic:params.get('topic')||'',order:params.get('order')==='asc'?'asc':'desc'}
 let list=read('listMode',false)===true
 shelf.innerHTML=`<div class="bread"><a href="#home">${icon('ChevronLeft')}返回首页</a><div class="aiNotice shelfNotice"><span>AI 生成，可能不准确</span><button id="finderFix">提交纠错</button></div></div>
 <div class="searchBand"><div><h1>知识目录</h1><p>${data.filter(r=>r.kind==='lesson').length} 节原理课 · ${practice.inquiry.length} 项模型探究 · ${cards.length} 项定量实验 · ${data.filter(r=>r.kind==='studio').length} 项自由实验 · ${items.length} 个拆件台</p></div>
 <div class="finderInput">${icon('Search')}<input type="search" autocomplete="off" maxlength="90" id="query" aria-label="搜索知识目录" placeholder="搜课名、术语、公式或器材"><button id="emptyQuery" aria-label="清空搜索">${icon('X')}</button></div></div>
 <div class="wordList"><span>可以试试</span>${['光合作用','U=IR','八年级 物理','酸碱度','太阳系','显微镜','发动机'].map(t=>'<button>'+t+'</button>').join('')}</div>
 <div class="finderPanel">
 <div class="facet"><b>学习方式</b><div id="types"></div></div>
 <div class="facet"><b>适用学段</b><div id="gradeFacet"></div></div>
 <div class="facet"><b>学科方向</b><div id="discipline"></div></div>
 <div class="extraFacets">
  <label>年级<select id="gradeSelect"></select></label>
  <label>专题<select id="topicSelect"></select></label>
  <button id="finderClear">${icon('RotateCcw')}清除筛选</button>
 </div></div>
 <div class="finderStatus">
  <h2 aria-live="polite"></h2><select id="sort" aria-label="结果排序"><option value="desc">由难到易</option><option value="asc">由易到难</option></select>
  <button class="listMode"></button>
 </div>
 <div class="tilegrid finderResults"></div>
 <button id="moreResults">查看更多 ${icon('ChevronDown')}</button>`
 $('#finderFix').onclick=()=>$('#fixHome').click()
 const input=$('#query')
 input.value=state.query
 const initialLimit=24
 let limit=initialLimit
 const selectOptions=(id,field,name,items)=>{
  const el=$(id)
  const old=state[field]
  el.innerHTML='<option value="">'+name+'</option>'+options([...new Map(items)])
  el.value=old
  if(el.selectedIndex===-1){el.selectedIndex=0;state[field]=''}
  el.onchange=()=>{state[field]=el.value;limit=initialLimit;render()}
 }
 $('#sort').value=state.order
 $('#sort').onchange=e=>{state.order=e.target.value;limit=initialLimit;render()}
 function facet(id,field,choices){
  const el=$(id)
  const pool=searchIndex(data,{stage:state.stage,kind:state.kind,domain:state.domain,[field]:''})
  el.innerHTML=[['','全部'],...choices].map(([val,name])=>{
   const count=val?pool.filter(x=>x[field]===val).length:pool.length
   return `<button data-option="${val}" aria-pressed="${state[field]===val}">${name}<small>${count}</small></button>`
  }).join('')
  el.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   state[field]=b.dataset.option;state.topic='';state.grade='';limit=initialLimit
   if(field==='stage')chooseLevel(state.stage||'全部')
   render()
   el.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
 }
 function reset(){
  Object.assign(state,{grade:'',topic:'',stage:'',kind:'',domain:''})
  limit=initialLimit;render()
 }
 let lastFilter=''
 function renderFacets(){
  facet('#types','kind',Object.entries(purpose))
  facet('#gradeFacet','stage',stages.map(x=>[x,x]))
  facet('#discipline','domain',domains.map(d=>[d.id,d.name]))
  const allowed=searchIndex(data,{kind:state.kind,stage:state.stage,domain:state.domain})
  selectOptions('#gradeSelect','grade','全部年级',allowed.map(r=>[r.gradeLabel,r.gradeLabel]))
  selectOptions('#topicSelect','topic','全部专题',allowed.filter(r=>!state.grade||state.grade===r.gradeLabel).map(r=>[r.topic,r.section]))
 }
 function render(){
  // Typing a search or requesting another page does not change the available filters.
  const filter=JSON.stringify([state.stage,state.kind,state.domain,state.grade,state.topic])
  if(filter!==lastFilter){renderFacets();lastFilter=filter}
  const matches=searchIndex(data,state)
  $('.finderStatus h2').textContent='找到 '+matches.length+' 项'
  $('.finderResults').classList.toggle('rowsMode',list)
  $('.listMode').innerHTML=icon(list?'Shapes':'ListOrdered')+(list?'卡片':'列表')
  $('.listMode').setAttribute('aria-pressed',list)
  $('#emptyQuery').hidden=!state.query
  $('#moreResults').hidden=limit>=matches.length
  if(matches.length){
   $('.finderResults').innerHTML=matches.slice(0,limit).map(card).join('')
   $('#moreResults').innerHTML='再看 '+Math.min(24,matches.length-limit)+' 项'+icon('ChevronDown')
  }else{
   const n=searchIndex(data,{query:state.query}).length
   $('.finderResults').innerHTML=`<div class="noMatches"><h3>当前筛选下没有匹配项</h3>
    ${n?'<button class="primary" id="across">在全部课程中查看 '+n+' 项</button>':'<p>换个关键词试试，或告诉我们你想学习的题目。</p>'}
    <button class="bordered" id="missing">提议新内容 ${icon('ArrowRight')}</button></div>`
   if($('#across'))$('#across').onclick=reset
   $('#missing').onclick=()=>request(state.query)
  }
  const q=new URLSearchParams()
  if(state.query)q.set('q',state.query)
  q.set('stage',state.stage)
  for(const key of ['kind','domain','grade','topic','order'])if(state[key])q.set(key,state[key])
  try{history.replaceState(null,'','#discover?'+q.toString())}catch{}
 }
 input.oninput=()=>{state.query=input.value;limit=initialLimit;render()}
 $('#emptyQuery').onclick=()=>{input.value='';input.oninput();input.focus()}
 $$('.wordList button').forEach(b=>b.onclick=()=>{input.value=state.query=b.textContent;reset()})
 $('#finderClear').onclick=reset
 $('.listMode').onclick=()=>{list=!list;save('listMode',list);render()}
 $('#moreResults').onclick=()=>{limit+=initialLimit;render()}
 render()
 if(focus)input.focus({preventScroll:true})
}
