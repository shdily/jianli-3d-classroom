import {$,$$,esc,icon,download} from './ui.js'
const labels={vote:'想学更多',request:'点个新题',feedback:'使用建议',correction:'内容勘误'}
const requests=[['物理','引力透镜'],['生物','鸟类飞行的翅膀'],['数学','傅里叶级数'],['工程','行星齿轮箱'],['地理','洋流的形成'],['化学','分子的手性']]
import {proofSection} from './errata.js'
let serial=0
function hostReady(){
 let ready=false
 const listener=e=>{ready=e.detail?.version===1}
 window.addEventListener('jianli-feedback-ready',listener)
 window.dispatchEvent(new Event('jianli-feedback-check'))
 window.removeEventListener('jianli-feedback-ready',listener)
 return ready
}
function submit(body){
 const requestId='ask-'+Date.now()+'-'+(++serial)
 return new Promise(resolve=>{
  const end=reply=>{window.removeEventListener('jianli-feedback-result',listener);clearTimeout(timer);resolve(reply)}
  const listener=e=>{if(e.detail?.requestId===requestId)end(e.detail)}
  const timer=setTimeout(()=>end({ok:false,message:'暂时无法确认是否送达，请稍后核对。'}),30000)
  window.addEventListener('jianli-feedback-result',listener)
  window.dispatchEvent(new CustomEvent('jianli-feedback-submit',{detail:{...body,requestId}}))
 })
}
export function launchFeedback({catalog,show,course,subject='',initial,issue='',context=''}) {
 const hosted=hostReady()
 const all=[...catalog].sort((a,b)=>b.grade-a.grade||a.subject.localeCompare(b.subject,'zh-CN'))
 const subjects=[...new Set(all.map(c=>c.subject))]
 let type=initial||'vote',selected=course?.id||'',choice=-1
 const drafts={},proofDraft={}
 let getProof
 show('选题与反馈',`<div class="chips feedbackTabs">${Object.entries(labels).map(([id,s])=>'<button data-kind="'+id+'">'+s+'</button>').join('')}</div><section id="feedbackBody"></section>
 <p class="desc reportNote">${hosted?'主动提交后，说明、选定内容和所附证明将存入课堂服务，供管理端核查，最长保留 180 天。':'目前是独立版，可将内容保存成文件。连接课堂服务后，才可直接提交。'}请勿填写姓名、电话、账号、学校或其他个人资料。</p>
 <div class="actions"><span id="reply" role="status"></span><button class="primary" id="sendIdea"></button></div>`)
 function render(){
  const previous=drafts[type]||{}
  const vote=type==='vote',request=type==='request',correction=type==='correction'
  $$('.feedbackTabs button').forEach(b=>{b.classList.toggle('active',b.dataset.kind===type);b.setAttribute('aria-pressed',b.dataset.kind===type)})
  $('#feedbackBody').innerHTML=`
  <h3>${vote?'最想看哪个主题的更新？':request?'你想把哪个知识点变成三维实验？':correction?'哪一步需要重新核对？':'你的使用体验怎么样？'}</h3>
  ${vote?`<div class="proposals">${requests.map(([,title],i)=>'<button data-proposal="'+i+'">'+icon('Plus')+title+'</button>').join('')}</div>`:''}
  ${!request?`<label class="field">${vote?'或为现有课程投一票':'相关课程'}<select id="ideaCourse"><option value="">${correction||vote?'请选择一课':'整个课堂'}</option>${all.map(c=>'<option value="'+c.id+'">'+esc(c.subject)+' · '+esc(c.title)+'</option>').join('')}</select></label>`:
   `<label class="field">学科<select id="ideaSubject"><option value="">暂不确定</option>${subjects.map(s=>'<option>'+esc(s)+'</option>').join('')}</select></label>
   <label class="field">希望新增的知识点<input id="ideaTitle" maxlength="80" placeholder="例如，光线为什么会形成彩虹"></label>`}
  <label class="field">${vote||request?'补充说明（选填）':correction?'哪里有误？建议如何更正？':'问题或建议'}
  <textarea id="ideaText" maxlength="1000" rows="3" placeholder="${correction?'例如，第二步图中的单位和文字不同……':vote?'特别希望能拖动哪一处，或多讲哪一层？':request?'你最想看清什么变化？':'例如，平板上转动模型时……'}"></textarea></label>${correction?'<div id="errataFields"></div>':''}`
  if($('#ideaSubject'))$('#ideaSubject').value=previous.subject??(subject||course?.subject||'')
  if($('#ideaCourse'))$('#ideaCourse').value=selected
  if($('#ideaTitle'))$('#ideaTitle').value=previous.title||''
  $('#ideaText').value=previous.text??(correction?issue:'')
  function update(){
   const b=$('#sendIdea')
   b.disabled=!!(correction&&proofDraft.busy)
   b.innerHTML=icon(hosted?'ArrowRight':'Download')+(hosted?(vote?'投出一票':correction?'提交纠错':'提交'+labels[type]):'导出本次内容')
   $('#reply').textContent=''
   $$('[data-proposal]').forEach(el=>{
    const on=+el.dataset.proposal===choice
    el.setAttribute('aria-pressed',on);el.classList.toggle('active',on)
   })
   drafts[type]={title:$('#ideaTitle')?.value,subject:$('#ideaSubject')?.value,text:$('#ideaText').value}
  }
  const addFields=()=>{if(correction)getProof=proofSection(proofDraft,course?.id===selected?context:'',update)}
  addFields()
  if($('#ideaCourse'))$('#ideaCourse').onchange=e=>{selected=e.target.value;choice=-1;update();addFields()}
  if($('#ideaSubject'))$('#ideaSubject').onchange=update
  $$('#feedbackBody input:not(#proofFiles):not(#proofURL),#feedbackBody textarea:not(#proofText)').forEach(input=>input.oninput=update)
  $$('[data-proposal]').forEach(el=>el.onclick=()=>{choice=+el.dataset.proposal;selected='';$('#ideaCourse').value='';update()})
  update()
  $('#sendIdea').onclick=async()=>{
   const c=!request&&all.find(c=>c.id===selected),option=vote?requests[choice]:null
   const payload={type,courseId:c?.id||'',subject:request?$('#ideaSubject').value:c?.subject||option?.[0]||'',title:request?$('#ideaTitle').value.trim():option?.[1]||'',text:$('#ideaText').value.trim()}
   const status=$('#reply'),b=$('#sendIdea')
   if((vote||correction)&&!c&&!option){status.textContent='请先选择主题或课程。';return}
   if(request&&!payload.title){status.textContent='请写下想学习的主题。';return}
   if(!vote&&!request&&!payload.text){status.textContent='请写下具体说明。';return}
   if(correction){
    try{payload.evidence=getProof()}catch(e){status.textContent=e.message;return}
   }
   if(!hosted){download('见理-'+labels[type]+'.json',payload);status.textContent='已导出，未联网发送。';return}
   const controls=$$('.feedbackTabs button,#feedbackBody select,#feedbackBody input,#feedbackBody textarea,#feedbackBody button,#sendIdea')
   controls.forEach(el=>el.disabled=true)
   status.textContent='正在提交…'
   const result=await submit(payload)
   controls.forEach(el=>el.disabled=false)
   status.textContent=result.message
   if(result.ok){
    b.disabled=true;b.innerHTML=icon('Check')+'已提交'
    delete drafts[type]
   }
  }
  $('#sendIdea').disabled=!!(correction&&proofDraft.busy)
 }
 $$('.feedbackTabs button').forEach(b=>b.onclick=()=>{type=b.dataset.kind;render()})
 render()
}
