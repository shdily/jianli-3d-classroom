import {$,esc,icon,read,save} from './ui.js'
import {stages,purpose,rankQuery,createIndex} from './discovery.js'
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
 <div class="wordList"></div>
 <div class="finderPanel">
 <div class="facet"><b>适用学段</b><div id="gradeFacet" role="group" aria-label="适用学段"></div></div>
 <div class="facet"><b>学科方向</b><div id="discipline" role="group" aria-label="学科方向"></div></div>
 <div class="facet"><b>学习方式</b><div id="types" role="group" aria-label="学习方式"></div></div>
 <div class="extraFacets">
  <label>年级<select id="gradeSelect"></select></label>
  <label>专题<select id="topicSelect"></select></label>
  <button id="finderClear">${icon('RotateCcw')}清除筛选</button>
 </div></div>
 <div class="finderStatus">
  <h2 aria-live="polite"></h2><select id="sort" aria-label="结果排序"><option value="desc">由难到易</option><option value="asc">由易到难</option></select>
  <button class="listMode"></button>
 </div>
 <nav class="foundBenches" aria-label="匹配的自由实验装置" hidden></nav>
 <div class="tilegrid finderResults"></div>
 <button id="moreResults">查看更多 ${icon('ChevronDown')}</button>`
 $('#finderFix').onclick=()=>$('#fixHome').click()
 const input=$('#query')
 input.value=state.query
 const initialLimit=24,examples={
  小学:['分数','太阳系','影子','长方体','木琴'],
  初中:['光的反射','浮力','电路','勾股定理','光合作用'],
  高中:['正弦函数','平抛运动','变压器','概率','吉他'],
  大学:['微积分','拍频','电桥','机械手表','发动机']
 }
 let limit=initialLimit
 const selectOptions=(id,field,name,items)=>{
  const el=$(id)
  const old=state[field]
  el.innerHTML='<option value="">'+name+'</option>'+options([...new Map(items)])
  el.value=old
  if(el.selectedIndex===-1){el.selectedIndex=0;state[field]=''}
  el.onchange=()=>{state[field]=el.value;if(field==='grade')state.topic='';limit=initialLimit;render()}
 }
 $('#sort').value=state.order
 $('#sort').onchange=e=>{state.order=e.target.value;limit=initialLimit;render()}
 function facet(id,field,choices,pool){
  const el=$(id)
  const counts=new Map()
  for(const r of pool)counts.set(r[field],(counts.get(r[field])||0)+1)
  el.innerHTML=[['','全部'],...choices].map(([val,name])=>{
   const count=val?counts.get(val)||0:pool.length
   return `<button data-option="${val}" aria-label="${name}，${count} 项" aria-pressed="${state[field]===val}"${val&&!count&&val!==state[field]?' disabled':''}>${name}<small>${count}</small></button>`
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
 let lastQuery,lastOrder,ranked,matches
 const matchesMain=(r,except)=> (except==='stage'||!state.stage||r.stage===state.stage)&&
  (except==='kind'||!state.kind||r.kind===state.kind)&&(except==='domain'||!state.domain||r.domain===state.domain)
 function renderFacets(){
  // Switching a main facet clears the two detailed selections. The number
  // on each button predicts exactly what will be shown after that click.
  facet('#types','kind',Object.entries(purpose),ranked.filter(r=>matchesMain(r,'kind')))
  facet('#gradeFacet','stage',stages.slice().reverse().map(x=>[x,x]),ranked.filter(r=>matchesMain(r,'stage')))
  facet('#discipline','domain',domains.map(d=>[d.id,d.name]),ranked.filter(r=>matchesMain(r,'domain')))
  const allowed=ranked.filter(r=>matchesMain(r))
  const choices=(field,label,selected,rows)=>{
   const options=new Map(rows.map(r=>[r[field],r[label]]))
   if(selected&&!options.has(selected)){
    const saved=data.find(r=>matchesMain(r)&&r[field]===selected)
    if(saved)options.set(selected,saved[label]+'（0 项）')
   }
   return [...options]
  }
  selectOptions('#gradeSelect','grade','全部年级',choices('gradeLabel','gradeLabel',state.grade,allowed))
  const byGrade=allowed.filter(r=>!state.grade||state.grade===r.gradeLabel)
  selectOptions('#topicSelect','topic','全部专题',choices('topic','section',state.topic,byGrade))
  const words=examples[state.stage]||['小学分数','八年级物理','正弦函数','微积分','发动机']
  $('.wordList').innerHTML='<span>试试'+(state.stage||'这些')+'主题</span>'+words.map(t=>'<button>'+t+'</button>').join('')
  return state.topic?byGrade.filter(r=>r.topic===state.topic):byGrade
 }
 function render(append=false){
  if(lastQuery!==state.query||lastOrder!==state.order){
   ranked=rankQuery(data,state.query,state.order)
   lastQuery=state.query;lastOrder=state.order
  }
  if(!append){
   matches=renderFacets()
   // A bench has many individual trials. Offer the apparatus itself once,
   // separately from the counted results, without loading any model code.
   const direct=new Map()
   if(state.query.trim()||state.topic)for(const r of matches){
    if(r.bench)direct.set(r.bench,r.section)
    if(direct.size===3)break
   }
   const links=$('.foundBenches')
   links.hidden=!direct.size
   links.innerHTML='<span>直接动手</span>'+[...direct].map(([id,title])=>
    '<a href="#experiments/free/'+id+'">'+icon('Box')+esc(title)+icon('ArrowUpRight')+'</a>').join('')
  }
  $('.finderStatus h2').textContent='找到 '+matches.length+' 项'
  $('.finderResults').classList.toggle('rowsMode',list)
  $('.listMode').innerHTML=icon(list?'Shapes':'ListOrdered')+(list?'卡片':'列表')
  $('.listMode').setAttribute('aria-pressed',list)
  $('#emptyQuery').hidden=!state.query
  $('#moreResults').hidden=limit>=matches.length
  if(matches.length){
   const results=$('.finderResults')
   if(!append)results.replaceChildren()
   results.insertAdjacentHTML('beforeend',matches.slice(results.childElementCount,limit).map(card).join(''))
   $('#moreResults').innerHTML='再看 '+Math.min(24,matches.length-limit)+' 项'+icon('ChevronDown')
  }else{
   const n=ranked.length
   $('.finderResults').innerHTML=`<div class="noMatches"><h3>当前筛选下没有匹配项</h3>
    ${n?'<button class="primary" id="across">在全部内容中查看 '+n+' 项</button>':'<p>换个关键词试试，或告诉我们你想学习的题目。</p>'}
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
 $('.wordList').onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  input.value=button.textContent
  Object.assign(state,{grade:'',topic:'',kind:'',domain:''})
  input.oninput()
 }
 $('#finderClear').onclick=reset
 $('.listMode').onclick=()=>{list=!list;save('listMode',list);render()}
 $('#moreResults').onclick=()=>{limit+=initialLimit;render(true)}
 render()
 if(focus)input.focus({preventScroll:true})
}
