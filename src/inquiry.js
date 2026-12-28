import {$,$$,esc,icon,read,save} from './ui.js'
import {preferredLevel} from './levels.js'

const labels={p:'小学',m:'初中',h:'高中',u:'大学'}
const load={
 p:()=>import(/* webpackChunkName: "inquiry-primary" */ './activities/primary-index.js'),
 m:()=>import(/* webpackChunkName: "inquiry-middle" */ './activities/middle-index.js'),
 h:()=>import(/* webpackChunkName: "inquiry-high" */ './activities/high-index.js'),
 u:()=>import(/* webpackChunkName: "inquiry-college" */ './activities/college-index.js')
}
const route=key=>'#experiments/inquiry/'+key
export function inquiryGallery(shelf,catalog,filter){
 const phase=Object.hasOwn(labels,filter)?filter:Object.keys(labels).find(k=>labels[k]===preferredLevel())||'p'
 shelf.innerHTML='<div class="bread"><a href="#experiments">'+icon('ChevronLeft')+'实验馆</a></div>'+
  '<div class="shelfTitle"><div><h1>模型探究</h1><p>先预测，再切换两个条件。看清哪个量变了，记下判断的依据。</p></div></div>'+
  '<div class="inquiryFilters"><div class="filters">'+Object.entries(labels).map(([k,v])=>
    '<a href="'+route(k)+'" aria-current="'+(k===phase?'page':'false')+'">'+v+'</a>').join('')+
  '</div><label class="search">'+icon('Search')+'<input id="inquirySearch" type="search" aria-label="搜索本学段探究" placeholder="搜知识点、学科或现象"></label></div>'+
  '<p class="inquiryTotal" role="status">正在打开'+labels[phase]+'探究…</p><div class="tilegrid" id="inquiries"></div><button class="bordered" id="inquiryMore" hidden>显示更多</button>'
 const area=$('#inquiries'),search=$('#inquirySearch'),more=$('#inquiryMore'),total=$('.inquiryTotal')
 load[phase]().then(({activities})=>{
  if(!area.isConnected)return
  const courses=new Map(catalog.map(c=>[c.id,c]))
  let match,offset
  const add=()=>{
   const batch=match.slice(offset,offset+16)
   area.insertAdjacentHTML('beforeend',batch.map(x=>{
    const c=courses.get(x.course)
    return '<a class="lessonTile experimentCard" data-inquiry="'+x.id+'" href="./lesson.html?activity='+x.id+'#'+c.id+'">'+
     '<div class="tileArt"><img loading="lazy" decoding="async" alt="" src="./art/'+c.id+'.webp"><span>'+icon('FlaskConical')+'探究</span></div>'+
     '<div class="tileTitle"><span>'+esc(c.stage+' · '+c.subject)+'</span><strong>'+esc(x.title)+'</strong><p>'+esc(x.question)+'</p></div></a>'
   }).join(''))
   offset+=batch.length
   more.hidden=offset>=match.length
  }
  const filterList=()=>{
   const words=search.value.trim().toLowerCase().split(/\s+/)
   match=activities.filter(x=>{
    const c=courses.get(x.course)
    const text=[x.title,x.question,c.title,c.subject,x.observe,x.explain].join(' ').toLowerCase()
    return words.every(w=>text.includes(w))
   })
   offset=0;area.replaceChildren()
   total.textContent=labels[phase]+' · '+match.length+' 个探究问题'+(match.length?'':'，试试其他关键词')
   add()
  }
  more.onclick=add;search.oninput=filterList;filterList()
 }).catch(()=>{total.textContent='未能打开探究目录，请检查课堂文件夹是否完整。'})
}

export async function openInquiry(id,course){
 if(!Object.hasOwn(load,id[0]))return
 const {activities}=await load[id[0]]()
 const x=activities.find(x=>x.id===id&&x.course===course.id)
 if(!x)return
 const index=x.a.findIndex((v,i)=>v!==x.b[i]),param=course.params[index]
 const fixed=course.params.flatMap((p,i)=>i===index?[]:[p.label+' '+x.a[i]+p.unit]).join('，')
 const noteKey='inquiry.'+id
 const sample=(v,i)=>['A','B'][i]+' · '+param.label+' '+v[index]+param.unit
 const sets=[x.a,x.b]
 const table=sets.map((v,i)=>'<div><strong>'+esc(sample(v,i))+'</strong><p>'+esc(course.build(v).steps[x.step].formula)+'</p></div>').join('')
 const key=id[0]
 const guide='<div class="inquiryGuide"><p>'+esc(x.question)+'</p><div class="readingPair">'+table+'</div>'+
  '<h3>核对观察</h3><p>'+esc(x.expected)+'</p><h3>'+({p:'为什么会这样',m:'从现象到原理',h:'数量关系与解释',u:'模型与推导'})[key]+'</h3><p>'+esc(x.explain)+'</p>'+
  '<h3>适用条件与易错点</h3><p>'+esc(x.limit)+'</p><label for="inquiryNote">我的预测与证据</label><textarea id="inquiryNote" rows="3" maxlength="2400" placeholder="写下我看到了什么，能解释什么。记录保存在这台设备。"></textarea>'+
  '<p><a target="_blank" rel="noreferrer" href="'+esc(x.source[1])+'">'+esc(x.source[0])+' '+icon('ArrowUpRight')+'</a></p></div>'
 function render(board,values,step,choose,show){
  const current=step===x.step?sets.findIndex(v=>v.every((n,i)=>values[i]===n)):-1
  board.innerHTML='<div class="inquiryMain"><div class="talk"><strong>'+esc(x.title)+'</strong><p>'+esc(x.observe)+'</p></div>'+
   '<div class="inquiryControls">'+sets.map((v,i)=>'<button class="bordered" data-trial="'+i+'" aria-pressed="'+(current===i)+'">'+esc(sample(v,i))+'</button>').join('')+
   '<button class="primary" id="inquiryGuide">核对与记录 '+icon('NotebookPen')+'</button>'+
   '<a href="./index.html'+route(key)+'">更多探究 '+icon('ArrowRight')+'</a></div></div>'+
   '<div class="formula" aria-live="polite"><small>'+esc(current<0?'自由观察':'条件 '+['A','B'][current])+(fixed&&current>=0?' · 固定'+esc(fixed):'')+'</small>'+esc(course.build(values).steps[step].formula)+'</div>'
  $$('[data-trial]',board).forEach((b,i)=>b.onclick=()=>choose(sets[i],x.step,i))
  $('#inquiryGuide',board).onclick=()=>{
   show('实验对比 · '+x.title,guide,true)
   const note=$('#inquiryNote')
   note.value=read(noteKey,'')
   note.oninput=()=>save(noteKey,note.value)
  }
 }
 return {x,render}
}
