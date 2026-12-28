import {esc,download,icon} from './ui.js'

// Use the displayed precision. A mode change or mixed units must not imply a scale.
function scale(readings){
 const parsed=readings.map(text=>text==='—'?null:/^([+\-−]?\d+(?:\.\d+)?)\s*([\p{L}°%Ωµ·/²³⁻¹]*)$/u.exec(text))
 const unit=parsed.find(Boolean)?.[2]
 if(unit===undefined||parsed.some((p,i)=>p?p[2]!==unit:readings[i]!=='—'))return []
 const values=parsed.map(p=>p?Number(p[1].replace('−','-')):0)
 const min=Math.min(0,...values),span=Math.max(0,...values)-min
 if(!span||!Number.isFinite(span))return []
 const zero=-100*min/span
 return values.map((v,i)=>parsed[i]?'<i aria-hidden="true" style="--zero:'+zero+'%;--start:'+
  (zero+100*Math.min(v,0)/span)+'%;--size:'+100*Math.abs(v)/span+'%"></i>':'')
}

export function setupSeries(panel,lab,compact,getValues,apply){
 const {slots,title,source,limit,rule}=lab
 const options=labels=>labels.map((n,i)=>'<option value="'+i+'">'+esc(n)+'</option>').join('')
 panel.innerHTML='<summary>'+(compact?'换一样，看看读数怎么变':'逐档比较一个条件')+'</summary>'+
  '<div class="seriesControls"><label>'+(compact?'只换':'只改变')+'<select>'+options(slots.map(s=>s.name))+'</select></label>'+
  '<label>观察<select></select></label><button>'+icon('Download')+'导出对照</button></div>'+
  '<p></p><div class="seriesRows"></div><small>这里是模型推算值。点一行试试这组搭配，横条从零开始，横线「—」表示没有这项读数。</small>'
 const [axis,meter]=panel.querySelectorAll('select')
 const rows=panel.querySelector('.seriesRows')
 let signature,series,labels,fixed
 function highlight(){
  const selected=getValues()[axis.value]
  Array.from(rows.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)))
 }
 function render(){
  const label=labels[meter.value]
  const displayed=series.map(r=>String(r.readings.find(([n])=>n===label)?.[1]??'—'))
  const bars=scale(displayed)
  rows.innerHTML=series.map(({option},i)=>'<button data-series="'+i+'"><span>'+esc(option)+'</span>'+
   (bars[i]||'')+'<strong>'+esc(displayed[i])+'</strong></button>').join('')
  highlight()
 }
 function update(){
  if(!panel.open)return
  const index=+axis.value,values=getValues()
  const key=values.map((n,i)=>i===index?'*':n).join(',')
  if(key===signature)return highlight()
  signature=key
  const previous=labels?.[meter.value]
  fixed=slots.flatMap((s,i)=>i===index?[]:[[s.name,s.options[values[i]]]])
  panel.querySelector('p').textContent='保持不变 · '+fixed.map(pair=>pair.join(' ')).join('，')
  series=slots[index].options.map((option,n)=>{
   const next=values.slice()
   next[index]=n
   const {headline,readings}=lab.solve(next)
   return {option,values:next,headline,readings}
  })
  labels=[...new Set(series.flatMap(r=>r.readings.map(([n])=>n)))]
  meter.innerHTML=options(labels)
  // Start with a changing reading when one is available for this condition.
  const varying=labels.findIndex(label=>new Set(series.flatMap(r=>r.readings.filter(([n])=>n===label).map(([,v])=>v))).size>1)
  meter.selectedIndex=labels.includes(previous)?labels.indexOf(previous):Math.max(0,varying)
  rows.scrollTop=0
  render()
 }
 panel.ontoggle=axis.onchange=update
 meter.onchange=render
 rows.onclick=e=>{
  const row=e.target.closest('button')
  if(row)apply(series[row.dataset.series].values.slice())
 }
 panel.querySelector('button').onclick=()=>download(title+'-逐档对照.json',{
  title,kind:'模型推算值',variable:slots[axis.value].name,observe:labels[meter.value],
  fixed,selected:getValues()[axis.value],series,rule,limit,source
 })
 return {update,reset(task){
  signature=labels=undefined
  axis.selectedIndex=task?task.a.findIndex((n,i)=>n!==task.b[i]):0
  update()
 }}
}
