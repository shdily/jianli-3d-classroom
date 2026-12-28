import {esc,icon} from './ui.js'
import {preferredLevel,chooseLevel} from './levels.js'

// Keep the search index, question bodies and WebGL dependencies off this path.
export function studyStart(host,domains){
 const select=(name,label,items)=>'<select name="'+name+'" aria-label="'+label+'"><option value="">'+label+'</option>'+
  items.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select>'
 host.insertAdjacentHTML('afterbegin',`<form class="wrap" id="studyStart" role="search" aria-label="按学段找内容">
  <strong>我想学</strong>
  ${select('stage','全部学段',['小学','初中','高中','大学'].map(s=>[s,s]))}
  ${select('domain','全部学科',domains.map(d=>[d.id,d.name]))}
  ${select('kind','学习方式',[['lesson','看原理'],['inquiry','做探究'],['studio','自由搭建'],['experiment','测数据'],['lab','拆结构']])}
  <input type="search" name="q" maxlength="90" autocomplete="off" aria-label="想学什么" placeholder="输入课名、公式或器材，也可直接筛选">
  <button type="submit">${icon('Search')}查找</button>
 </form>`)
 const form=host.querySelector('#studyStart')
 const prompts={小学:'试试分数、影子或太阳系',初中:'试试杠杆、电路或光的反射',高中:'试试正弦函数、平抛或电磁感应',大学:'试试微积分、拍频或航空发动机'}
 const {stage,q}=form.elements
 const hint=q.placeholder
 function reflect(){
  stage.value=preferredLevel().replace('全部','')
  q.placeholder=prompts[stage.value]||hint
 }
 stage.onchange=()=>{chooseLevel(stage.value||'全部');reflect()}
 form.onsubmit=e=>{
  e.preventDefault()
  const params=new URLSearchParams(new FormData(form))
  params.set('q',q.value.trim())
  for(const key of ['q','kind','domain'])if(!params.get(key))params.delete(key)
  location.hash='discover?'+params
 }
 reflect()
 return reflect
}
