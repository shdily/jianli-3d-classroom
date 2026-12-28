import {$,$$,download,esc,icon,read,save} from './ui.js'

// Keep students' observations separate from the explanation and from
// the original free-form note. Both can be exported together offline.
const prompts={
 p:['观察单','我猜会怎样','换成 B 后，我猜……','画面里什么动了？数一数，写下来。','我发现了什么','我原来猜……，后来看到……'],
 m:['实验记录','我的预测','只改变一个条件，结果会怎样？为什么？','写下现象或读数，有单位的要带上单位。','证据与结论','比较两次记录。哪一点支持或推翻了你的预测？'],
 h:['实验记录','预测与依据','写出你的假设和据以判断的关系式或规律。','记录观察量、单位和取值条件。','分析与误差','比较两组证据，说明变化规律和可能影响判断的因素。'],
 u:['实验手记','可检验的假设','给出模型假设、预期关系，以及什么证据会推翻它。','记录量值、单位、观测方法与分辨能力。','推导与适用范围','说明证据是否支持推导，以及哪些因素限制了结论。']
}

export function notebook(task,conditions,fixed,noteKey){
 const phase=task.id[0],storage=noteKey+'.record'
 const [title,prediction,hint,measurement,conclusion,reason]=prompts[phase]
 const fields=[
  ['prediction',prediction,hint],['a',conditions[0],measurement],
  ['b',conditions[1],measurement],['result',conclusion,reason]
 ]
 const record={}
 function load(){
  const saved=read(storage,null)
  for(const [name] of fields)record[name]??=typeof saved?.[name]==='string'?saved[name]:''
 }
 function summary(){
  load()
  const items=fields.filter(([name])=>record[name].trim())
  if(!items.length)return ''
  return '<details class="trialNotes" open><summary>我的'+title+'</summary><dl>'+
   items.map(([name,label])=>'<dt>'+esc(label)+'</dt><dd>'+esc(record[name])+'</dd>').join('')+'</dl></details>'
 }
 function open(show,current){
  load()
  const field=([name,label,placeholder])=>'<label class="trialField" data-field="'+name+'"><span>'+esc(label)+'</span>'+
   '<textarea rows="2" maxlength="1200" name="'+name+'" placeholder="'+esc(placeholder)+'"></textarea></label>'
  show(title+' · '+task.title,
   '<section class="trialBook" data-phase="'+phase+'"><p>'+esc(task.question)+'</p>'+
   (fixed?'<p class="trialFixed">'+(phase==='p'?'两次都一样的条件':'保持不变的条件')+'　'+esc(fixed)+'</p>':'')+
   field(fields[0])+'<div class="trialPair">'+field(fields[1])+field(fields[2])+'</div>'+field(fields[3])+
   '<div class="trialActions"><small>记录保存在本机，可随时回来补充。</small>'+
   '<button class="bordered" id="trialDownload">'+icon('Download')+'导出记录</button>'+
   '<button class="primary" id="trialBack">回到模型</button></div></section>',true)
  const book=$('.trialBook')
  if(current>=0)$('[data-field="'+['a','b'][current]+'"]',book).setAttribute('aria-current','true')
  for(const input of $$('textarea',book)){
   input.value=record[input.name]
   input.oninput=()=>{
    record[input.name]=input.value
    save(storage,record)
   }
  }
  $('#trialBack',book).onclick=()=>$('#close').click()
  $('#trialDownload',book).onclick=()=>{
   const lines=[task.title,task.question,task.observe]
   if(fixed)lines.push('固定条件　'+fixed)
   for(const [name,label] of fields)lines.push(label+'\n'+(record[name]||'（未填写）'))
   const note=read(noteKey,'')
   if(typeof note==='string'&&note.trim())lines.push('核对笔记\n'+note)
   lines.push(task.source.join('\n'),task.id)
   download(task.id+'.txt','\ufeff'+lines.join('\n\n'),'text/plain;charset=utf-8')
  }
 }
 return {title,open,summary}
}
