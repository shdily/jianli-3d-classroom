import {$,$$,esc,icon} from './ui.js'
import {levels,isLevel,preferredLevel,chooseLevel} from './levels.js'
import {apparatus,normalizeTerm} from './bench-terms.js'
import {diagram} from './bench-diagrams.js'

const benches=__BENCH_DIRECTORY__
const subjects=['全部',...new Set(benches.map(b=>b.topic))]
const stages=['全部',...levels.slice().reverse()]
for(const b of benches){
 b.words=[b.title,b.question,b.topic,b.stage,apparatus[b.key][1],...b.slots,...b.walk].map(normalizeTerm).join(' ')
}
const tile=({key,stage,title,topic,question,count,walk})=>`<article data-bench="${key}">
 <a class="benchStart" href="#experiments/free/${key}">
  <img width="118" height="86" alt="" src="${diagram(key)}">
  <div><small>${stage} · ${topic}</small><h3>${esc(title)}</h3></div>
  <p>${esc(question)}</p><strong>自由搭建 ${icon('ArrowRight')}</strong>
 </a>
 <a class="benchTour" href="#experiments/free/${key}?walk=1" title="${esc(walk[0])}" aria-label="跟着做 · ${esc(walk[0])}">${icon('Play')}跟着做</a>
 <a class="benchTrials" href="#discover?kind=studio&amp;stage=${stage}&amp;topic=bench-${key}" aria-label="${esc(title)}的${count}项探究">${count} 项探究 ${icon('ChevronRight')}</a></article>`

export function mountDirectory(host){
 const q=s=>$(s,host)
 const params=new URLSearchParams(location.hash.split('?')[1])
 let stage=isLevel(params.get('stage'))?params.get('stage'):preferredLevel()
 let topic=subjects.includes(params.get('topic'))?params.get('topic'):'全部'
 host.innerHTML=`<div class="searchBand"><div><h1>装置目录</h1>
  <p>选「跟着做」，先预测，再看演示。</p></div>
  <label class="finderInput">`+icon('Search')+`<input type="search" aria-label="搜索装置" maxlength="60" placeholder="搜知识点或器材，如正弦"></label>
 </div>
 <div class="finderPanel">
  <div class="facet"><b>适用学段</b><div role="group" aria-label="适用学段" id="benchStage"></div></div>
  <div class="facet"><b>想学什么</b><div role="group" aria-label="想学什么" id="benchTopic"></div></div>
 </div>
 <div class="finderStatus"><h2 aria-live="polite"></h2><button>`+icon('RotateCcw')+`重置筛选</button></div>
 <div class="benchTiles"></div><p class="benchEmpty" hidden>没有符合条件的装置。<button></button></p>`
 const input=q('input')
 input.value=(params.get('q')||'').slice(0,60)
 function setup(selector,options,select){
  const group=q(selector)
  group.innerHTML=options.map(name=>'<button data-choice="'+name+'">'+name+'<small></small></button>').join('')
  const buttons=$$('button',group)
  for(const b of buttons)b.onclick=()=>{select(b.dataset.choice);render()}
  return (selected,rows,field)=>{
   for(const b of buttons){
    const value=b.dataset.choice
    const count=value==='全部'?rows.length:rows.filter(r=>r[field]===value).length
    b.setAttribute('aria-pressed',selected===value)
    $('small',b).textContent=count
    b.disabled=!count&&value!=='全部'&&value!==selected
   }
  }
 }
 const gradeCounts=setup('#benchStage',stages,v=>stage=chooseLevel(v))
 const topicCounts=setup('#benchTopic',subjects,v=>topic=v)
 function render(){
  const terms=input.value.trim().split(/\s+/).map(normalizeTerm)
  const matches=benches.filter(b=>terms.every(t=>b.words.includes(t)))
  const byTopic=b=>topic==='全部'||b.topic===topic
  const byGrade=b=>stage==='全部'||b.stage===stage
  gradeCounts(stage,matches.filter(byTopic),'stage')
  topicCounts(topic,matches.filter(byGrade),'topic')
  const shown=matches.filter(byGrade).filter(byTopic)
  q('h2').textContent=shown.length+' 台装置 · '+shown.reduce((n,b)=>n+b.count,0)+' 项探究'
  q('.benchTiles').innerHTML=shown.map(tile).join('')
  q('.benchEmpty').hidden=shown.length>0
  if(!shown.length){
   const more=matches.length&&input.value.trim()
   q('.benchEmpty button').textContent=more?'在全部学段和主题中查看 '+matches.length+' 台装置':'查看全部装置'
   q('.benchEmpty button').onclick=()=>reset(more)
  }
  const query=new URLSearchParams({stage})
  if(topic!=='全部')query.set('topic',topic)
  if(input.value)query.set('q',input.value)
  try{history.replaceState(history.state,'','#experiments/benches?'+query)}catch{} // Local readers may prohibit history changes.
 }
 input.oninput=render
 function reset(keepQuery){
  stage=chooseLevel('全部');topic='全部'
  if(!keepQuery)input.value=''
  render();input.focus()
 }
 q('.finderStatus button').onclick=()=>reset(false)
 render()
}
