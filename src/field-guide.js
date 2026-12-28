import {$,$$,icon,esc,toast} from './ui.js'
// The index contains just course → chunk names. Explanation texts are
// loaded on demand, without a request to a server in the offline edition.
export async function guideFor(id){
 const group=__GUIDE_FILES__[id]
 if(!group)return null
 const pack=await import(/* webpackChunkName: "guide-[request]" */ './guides/'+group+'.js')
 return pack.guides[id]
}
const activities=['部件与概念','对照实验','判断误区','举一反三']
const suggested={place:2,net:1,cylinder:2,array:2,box:3,angle:3,fraction:3,circle:2,cone:2,line:2,pythagoras:2,parabola:2,sine:3,crank:0,piston:3,valves:0,firing:3,station:3,turbofan:2,hover:1,attitude:2,drone:3,submarine:2}
const chapterTime={net:1,crank:1,circle:1,angle:1,place:1,box:1,grid:1}
export function fieldGuide({current,stop,show,save,locate,twin,close,openSource}){
 let seq=0
 async function open(initial=0){
  const {course:c,values,record}=current()
  const order=++seq
  stop()
  show('原理图鉴 · '+c.title,'<div class="guidePanel"><p class="desc">正在打开图鉴…</p></div>',true)
  const host=$('.guidePanel')
  const guide=await guideFor(c.id).catch(()=>null)
  if(!host.isConnected||seq!==order)return
  if(!guide){
   host.innerHTML='<p class="desc">未能打开本课图鉴，可以先阅读知识档案。</p><button id="guideSource" class="bordered">查看知识档案</button>'
   $('#guideSource').onclick=openSource;return
  }
  const {terms,why,compare,check,apply}=guide
  let testStep=suggested[c.id]??3
  let moment=chapterTime[c.id]??.79
  let trialAnswer,expanded=false,page=initial
  host.innerHTML='<div class="guideNav">'+activities.map((title,i)=>'<button data-guide="'+i+'">'+title+'</button>').join('')+'</div><div id="studyContent"></div>'
  const detail=$('#studyContent')
  function make(){
   for(const b of $$('[data-guide]',host))b.setAttribute('aria-pressed',+b.dataset.guide===page)
   if(page===0){
    detail.innerHTML='<div class="cause"><h3>'+icon('Lightbulb')+'原理</h3><p>'+esc(why)+'</p></div>'+
     '<h3>在三维模型里找一找</h3><div class="termGrid">'+terms.map(([label,hint,index],i)=>'<button class="termCard" data-term="'+i+'"><strong>'+esc(label)+'</strong><p>'+esc(hint)+'</p><small>第 '+(index+1)+' 步 · '+esc(c.build(values).steps[index].title)+icon('ArrowUpRight')+'</small></button>').join('')+'</div>'+
     (__LINKED_BENCHES__[c.id]||[]).map(([key,stage,title])=>'<a class="guideBench" href="./index.html#experiments/free/'+key+'">'+icon('FlaskConical')+'动手试一试 · '+stage+' · '+esc(title)+icon('ArrowRight')+'</a>').join('')+
     '<div class="studyFooter"><button class="bordered" id="guideSource">'+icon('BookOpenCheck')+'适用条件与依据</button><button class="primary" data-forward>做对照实验 '+icon('ArrowRight')+'</button></div>'
    $('#guideSource').onclick=openSource
    for(const b of $$('.termCard'))b.onclick=()=>{
     const i=+b.dataset.term
     record.terms=[...new Set([...(Array.isArray(record.terms)?record.terms:[]),i])]
     save();close();locate(values,terms[i][2],.52)
    }
   }else if(page===1){
    const [a,b,insight]=compare
    const variable=a.findIndex((x,k)=>x!==b[k])
    const param=p=>c.params.map(({label,unit},i)=>'<span class="'+(i===variable?'changed':'')+'">'+esc(label+' '+p[i]+unit)+'</span>').join('')
    detail.innerHTML='<div class="testHeader"><h3>只改变「'+esc(c.params[variable].label)+'」</h3><select aria-label="选择对照步骤" id="testChapter">'+c.build(values).steps.map((s,i)=>'<option value="'+i+'" '+(i===testStep?'selected':'')+'>'+(i+1)+' · '+esc(s.title)+'</option>').join('')+'</select></div>'+
    '<div class="twin">'+[a,b].map((p,i)=>'<div class="trial"><div class="trialValues"><b>'+(i?'B':'A')+'</b>'+param(p)+'</div><div class="capture" id="image'+i+'">正在绘制…</div><div class="modelFormula">'+esc(c.build(p).steps[testStep].formula)+'</div><button class="bordered" data-trial="'+i+'">载入实验 '+(i?'B':'A')+icon('ArrowUpRight')+'</button></div>').join('')+'</div>'+
    '<label class="both">同步进度<input aria-label="同步对照进度" type="range" min="0" max="100" step="1" value="'+Math.round(moment*100)+'"><output></output></label>'+
    '<details class="reveal" id="comparisonHint" '+(expanded?'open':'')+'><summary>你发现了什么？展开对照结论</summary><p>'+esc(insight)+'</p></details>'+
    '<div class="studyFooter"><small>使用同一步骤和演示进度。不同尺寸的模型可能自动取景。</small><button class="primary" data-forward>判断误区 '+icon('ArrowRight')+'</button></div>'
    const slider=$('.both input'),output=$('.both output')
    const request=twin(a,b,testStep)
    const paint=()=>{
     moment=Number(slider.value)/100
     output.textContent=slider.value+'%'
     slider.style.setProperty('--fill',slider.value+'%')
     request(moment,(url,i)=>{
      const panel=$('#image'+i,detail)
      if(!panel||page!==1||!slider.isConnected)return
      if(!url){panel.textContent='可用下方按钮载入这组参数。';return}
      let img=$('img',panel)
      if(!img){img=document.createElement('img');img.alt='实验 '+(i?'B':'A')+' 三维取景';panel.replaceChildren(img)}
      img.src=url
     })
    }
    slider.oninput=paint;paint()
    $('#testChapter').onchange=e=>{testStep=+e.target.value;make()}
    for(const button of $$('[data-trial]'))button.onclick=()=>{
     close();locate(compare[+button.dataset.trial],testStep,moment)
     toast('已载入实验 '+(+button.dataset.trial?'B':'A')+'，可以继续旋转或调整条件。')
    }
    $('#comparisonHint').ontoggle=e=>{
     expanded=e.target.open
     if(expanded){record.compared=true;save()}
    }
   }else if(page===2){
    const [claim,valid,note]=check
    const done=typeof trialAnswer==='boolean'
    detail.innerHTML='<div class="guideQuiz"><small>先独立判断，再看原因</small><h3>'+esc(claim)+'</h3><div class="verdict">'+[true,false].map((v,i)=>'<button data-verdict="'+i+'" aria-pressed="'+(trialAnswer===v)+'">'+(v?'成立':'不成立')+'</button>').join('')+'</div>'+
     (done?'<div role="status" class="reason"><strong>'+(trialAnswer===valid?'判断正确':'再想一想')+' · '+(valid?'成立':'不成立')+'</strong><p>'+esc(note)+'</p></div>':'')+'</div>'+
     '<div class="studyFooter"><button class="bordered" id="reviewTerm">回顾原理</button><button class="primary" data-forward>举一反三 '+icon('ArrowRight')+'</button></div>'
    for(const b of $$('[data-verdict]'))b.onclick=()=>{
     trialAnswer=+b.dataset.verdict===0
     record.judgments=(Number(record.judgments)||0)+1
     if(trialAnswer===valid)record.judged=true
     save();make()
    }
    $('#reviewTerm').onclick=()=>{page=0;make()}
   }else{
    detail.innerHTML='<div class="guideQuiz"><small>把原理用在新的情境里</small><h3>'+esc(apply[0])+'</h3><label class="field">我的推理<textarea id="guideNotes" maxlength="800" rows="3" placeholder="先写下你的想法，内容只保存在当前浏览器。"></textarea></label>'+
    '<details class="reveal" id="applyReason"><summary>查看推理过程</summary><p>'+esc(apply[1])+'</p></details></div>'+
    '<div class="studyFooter"><button class="bordered" id="guideSource">知识档案</button><button class="primary" id="endStudy">回到课堂 '+icon('ArrowRight')+'</button></div>'
    const notes=$('#guideNotes');notes.value=record.transfer||''
    notes.oninput=()=>{record.transfer=notes.value;save()}
    $('#guideSource').onclick=openSource;$('#endStudy').onclick=close
    $('#applyReason').ontoggle=e=>{if(e.target.open){record.applied=true;save()}}
   }
   const next=$('[data-forward]',host)
   if(next)next.onclick=()=>{page++;make();host.parentElement.scrollTop=0}
  }
  $('.guideNav').onclick=e=>{
   const btn=e.target.closest('[data-guide]')
   if(!btn)return
   page=+btn.dataset.guide;make();host.parentElement.scrollTop=0
  }
  make()
 }
 return {open}
}
