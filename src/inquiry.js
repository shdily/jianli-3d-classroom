import {$,$$,esc,icon,read,save} from './ui.js'
import {preferredLevel} from './levels.js'
import {notebook} from './inquiry-notebook.js'
import {list,units,courseUnit} from 'virtual:inquiry-loaders'

const labels={p:'小学',m:'初中',h:'高中',u:'大学'}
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
 list[phase]().then(({default:activities})=>{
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
  // The gallery needs only the prompts. Reuse the same lesson chunks for
  // full-text search, and build the searchable text once per open gallery.
  let index
  async function buildIndex(){
   const ids=new Set(activities.map(x=>courseUnit[x.course]))
   const chunks=await Promise.all([...ids].map(i=>units[i]()))
   const entries=new Map()
   for(const chunk of chunks)for(const x of chunk.default){
    const c=courses.get(x.course)
    entries.set(x.id,[x.title,x.question,c.title,c.subject,x.observe,x.explain].join(' ').toLowerCase())
   }
   return entries
  }
  const filterList=async()=>{
   const query=search.value.trim().toLowerCase()
   if(query){
    total.textContent='正在检索'+labels[phase]+'探究…'
    let entries
    try{entries=await(index??=buildIndex())}
    catch{
     index=null
     if(area.isConnected&&search.value.trim().toLowerCase()===query)total.textContent='未能载入探究正文，请检查课堂文件夹是否完整。'
     return
    }
    if(!area.isConnected||search.value.trim().toLowerCase()!==query)return
    const words=query.split(/\s+/)
    match=activities.filter(x=>words.every(w=>entries.get(x.id).includes(w)))
   }else match=activities
   offset=0;area.replaceChildren()
   total.textContent=labels[phase]+' · '+match.length+' 个探究问题'+(match.length?'':'，试试其他关键词')
   add()
  }
  more.onclick=add;search.oninput=filterList;filterList()
 }).catch(()=>{total.textContent='未能打开探究目录，请检查课堂文件夹是否完整。'})
}

export async function openInquiry(id,course){
 if(!Object.hasOwn(labels,id[0])||!Object.hasOwn(courseUnit,course.id))return
 const {default:activities}=await units[courseUnit[course.id]]()
 const x=activities.find(x=>x.id===id&&x.course===course.id)
 if(!x)return
 const index=x.a.findIndex((v,i)=>v!==x.b[i]),param=course.params[index]
 const fixed=course.params.flatMap((p,i)=>i===index?[]:[p.label+' '+x.a[i]+p.unit]).join('，')
 const noteKey='inquiry.'+id
 const sample=(v,i)=>['A','B'][i]+' · '+param.label+' '+v[index]+param.unit
 const sets=[x.a,x.b]
 const table=sets.map((v,i)=>'<div><strong>'+esc(sample(v,i))+'</strong><p>'+esc(course.build(v).steps[x.step].formula)+'</p></div>').join('')
 const key=id[0]
 const book=notebook(x,sets.map(sample),fixed,noteKey)
 const guide=()=>'<div class="inquiryGuide"><p>'+esc(x.question)+'</p>'+book.summary()+'<div class="readingPair">'+table+'</div>'+
  '<h3>核对观察</h3><p>'+esc(x.expected)+'</p><h3>'+({p:'为什么会这样',m:'从现象到原理',h:'数量关系与解释',u:'模型与推导'})[key]+'</h3><p>'+esc(x.explain)+'</p>'+
  '<h3>适用条件与易错点</h3><p>'+esc(x.limit)+'</p><label for="inquiryNote">我的预测与证据</label><textarea id="inquiryNote" rows="3" maxlength="2400" placeholder="写下我看到了什么，能解释什么。记录保存在这台设备。"></textarea>'+
  '<p><a target="_blank" rel="noreferrer" href="'+esc(x.source[1])+'">'+esc(x.source[0])+' '+icon('ArrowUpRight')+'</a></p></div>'
 function render(board,values,step,choose,show){
  const current=step===x.step?sets.findIndex(v=>v.every((n,i)=>values[i]===n)):-1
  board.innerHTML='<div class="inquiryMain"><div class="talk"><strong>'+esc(x.title)+'</strong><p>'+esc(x.observe)+'</p></div>'+
   '<div class="inquiryControls">'+sets.map((v,i)=>'<button class="bordered" data-trial="'+i+'" aria-pressed="'+(current===i)+'">'+esc(sample(v,i))+'</button>').join('')+
   '<button class="bordered" id="inquiryBook">'+icon('NotebookPen')+book.title+'</button>'+
   '<button class="primary" id="inquiryGuide">核对与讲解</button>'+
   '<a href="./index.html'+route(key)+'">更多探究 '+icon('ArrowRight')+'</a></div></div>'+
   '<div class="formula" aria-live="polite"><small>'+esc(current<0?'自由观察':'条件 '+['A','B'][current])+(fixed&&current>=0?' · 固定'+esc(fixed):'')+'</small>'+esc(course.build(values).steps[step].formula)+'</div>'
  $$('[data-trial]',board).forEach((b,i)=>b.onclick=()=>choose(sets[i],x.step,i))
  $('#inquiryBook',board).onclick=()=>book.open(show,current)
  $('#inquiryGuide',board).onclick=()=>{
   show('实验对比 · '+x.title,guide(),true)
   const note=$('#inquiryNote')
   note.value=read(noteKey,'')
   note.oninput=()=>save(noteKey,note.value)
  }
 }
 return {x,render}
}
