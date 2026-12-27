import {catalog,gradeOf,stageOf} from './library.js'
import {preferredLevel,chooseLevel} from './levels.js'
import {pathways} from './routes.js'
import {$,$$,icon,esc,num,read,save} from './ui.js'

export function explore({go,find,show,data,current,cover}){
 const routes=pathways(catalog)
 let route=routes.find(x=>x.id===read('trail',''))
 const passed=id=>data[id]?.mission&&data[id]?.correct
 const done=r=>r.ids.filter(passed).length
 const link=(id,trail)=>{
  route=trail;save('trail',trail?.id||'')
  go(id,data[id]?.values,data[id]?.step)
 }
 function refresh(c){
  if(route&&!route.ids.includes(c.id)){route=null;save('trail','')}
  const el=$('#trail')
  el.hidden=!route
  if(!route)return
  el.innerHTML=icon('Route')+'<span>'+esc(route.title)+'</span><b>'+num(route.ids.indexOf(c.id)+1)+' / '+num(route.ids.length)+'</b>'
  el.onclick=()=>detail(route)
 }
 function detail(r,end=false){
  const n=done(r),to=r.ids.find(id=>!passed(id))||r.ids[0]
  show(end?'路线回顾':'探索路线',`<div class="pathbar"><button id="allPaths">${icon('ChevronLeft')}全部路线</button><small>${r.project?'跨学科任务':'主题学习'} · ${n} / ${r.ids.length} 已通过</small></div>
  <div class="trailhead"><div><h3>${esc(r.title)}</h3><p>${esc(r.question)}</p></div>
  <button id="startPath" class="primary">${n===r.ids.length?'再次探索':n?'接着探索':'开始探索'}${icon('ArrowRight')}</button></div>
  <p class="desc">可从任一站开始。完成动手挑战并答对随堂练习后，这一站会标为通过。下次会保留你的参数和步骤。</p>
  <div class="stations">${r.ids.map((id,i)=>{
    const c=find(id),v=cover(id),d=data[id]
    return `<button data-station="${id}" class="station ${passed(id)?'passed':''}">
    <b>${passed(id)?icon('Check'):num(i+1)}</b>
    ${v?'<img loading="lazy" decoding="async" alt="" src="'+v+'">':''}
    <span><small>${gradeOf(c.grade)} · ${c.subject}</small><strong>${esc(c.title)}</strong><small>${esc(c.build().question)}</small></span>
    <span class="stationState">${d?.mission?'✓ 挑战':'挑战'} · ${d?.correct?'✓ 练习':'练习'}</span>${icon('ChevronRight')}</button>`
   }).join('')}</div>${r===route?'<button class="bordered" id="exitPath">退出当前路线</button>':''}`,true)
  $('#allPaths').onclick=()=>open(r.project?'跨学科':'全部')
  $('#startPath').onclick=()=>link(to,r)
  $$('.station').forEach(b=>b.onclick=()=>link(b.dataset.station,r))
  if($('#exitPath'))$('#exitPath').onclick=()=>{route=null;save('trail','');refresh(current());open()}
 }
 function open(filter=preferredLevel()){
  show('探索路线',`<div class="pathbar"><div class="chips" id="filters">${['全部','大学','高中','初中','小学','跨学科'].map(s=>'<button>'+s+'</button>').join('')}</div><small id="pathCount"></small></div><div class="pathsGrid"></div>`,true)
  function draw(){
   $$('#filters button').forEach(b=>b.classList.toggle('active',b.textContent===filter))
   const group=routes.filter(r=>filter==='全部'||(filter==='跨学科'?r.project:!r.project&&r.ids.some(id=>stageOf(find(id).grade)===filter)))
   if(route&&group.includes(route))group.unshift(...group.splice(group.indexOf(route),1))
   $('#pathCount').textContent=group.length+' 条路线'
   $('.pathsGrid').innerHTML=group.map(r=>{
    const n=done(r),v=cover(r.ids[Math.floor(r.ids.length/2)])
    return `<button class="trailCard" data-trail="${r.id}">
     <div class="trailArt">${v?'<img loading="lazy" decoding="async" alt="" src="'+v+'">':icon('Orbit')}<span>${r===route?'正在学习':r.project?'跨学科':Array.from(new Set(r.ids.map(id=>stageOf(find(id).grade)))).join(' / ')}</span></div>
     <strong>${esc(r.title)}</strong><p>${esc(r.question)}</p>
     <div class="pathCount"><b>${n} / ${r.ids.length}</b> 站通过 ${icon('ArrowRight')}</div>
     <i style="--done:${100*n/r.ids.length}%"></i></button>`
   }).join('')
   $$('.trailCard').forEach(b=>b.onclick=()=>detail(routes.find(r=>r.id===b.dataset.trail)))
  }
  $$('#filters button').forEach(b=>b.onclick=()=>{filter=chooseLevel(b.textContent);draw()})
  draw()
 }
 $('#paths').onclick=()=>open()
 return {
  refresh,
  clear(){route=null;save('trail','');refresh(current())},
  next(){
   if(!route)return false
   const i=route.ids.indexOf(current().id)
   if(i===route.ids.length-1)detail(route,true)
   else link(route.ids[i+1],route)
   return true
  },
  atEnd:()=>route&&route.ids.at(-1)===current().id
 }
}
