import {mountGallery,featured} from './bench-gallery.js'
import {nextModel} from './rotation.js'
import {coverCopy as writeCover,preview} from './hero-cover.js'
import {availableExhibits,sceneUrl} from './showcase.js'
import {subjectArt} from './subject-design.js'
import {$,$$,drawIcons,icon,esc,read,save} from './ui.js'
import {groupCatalog} from './subjects.js'
import {studyStart} from './study-start.js'
import {launchFeedback} from './feedback.js'

const catalog=__CATALOG__.sort((a,b)=>b.grade-a.grade)
const domains=groupCatalog(catalog)
const items=availableExhibits(catalog),cards=__EXPERIMENTS__
import {levels,preferredLevel,chooseLevel} from './levels.js'
const dialog=$('dialog'),body=$('.popbody'),shelf=$('.shelf')
const stats=read('history',{})
const brand=read('prefs',{})?.brand
if(typeof brand==='string'&&brand){$('.markTitle').textContent=brand.slice(0,12);document.title=brand+' 3D · 互动课堂'}
const oldLink=location.hash.slice(1)
if(catalog.some(c=>c.id===oldLink))location.replace('./lesson.html#'+oldLink)
drawIcons()
const compact=matchMedia('(max-width:740px)')
function layoutCoverControls(){
 const row=compact.matches?$('.mobileCovers'):$('.slide')
 row.append($('#selectScene'),$('#shuffleScene'))
}
compact.addEventListener('change',layoutCoverControls);layoutCoverControls()
function close(){
 if(dialog.open)dialog.close()
 body.replaceChildren()
}
function show(title,html,wide=false){
 close();$('h2',dialog).textContent=title;body.innerHTML=html
 dialog.classList.toggle('wide',wide);dialog.showModal();body.scrollTop=0;document.dispatchEvent(new CustomEvent('jianli-overlay',{detail:true}))
}
dialog.addEventListener('close',()=>{if(!dialog.open)document.dispatchEvent(new CustomEvent('jianli-overlay',{detail:false}))})
$('#close').onclick=close
dialog.addEventListener('click',e=>{
 if(e.target===dialog){
  const b=dialog.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()
 }
})
const art=id=>'./art/'+id+'.webp'
const tile=c=>`<a class="lessonTile" href="./lesson.html#${c.id}" data-lesson="${c.id}"><div class="tileArt"><img alt="" loading="lazy" decoding="async" src="${art(c.id)}"><span>${icon('Box')}3D</span></div>
 <div class="tileTitle"><span>${c.gradeLabel} · ${c.subject}${stats[c.id]?.mission?'　✓ 挑战通过':''}</span><strong>${esc(c.title)}</strong>
 <p>${esc(c.question)}</p></div></a>`
const filters=(items,active)=>items.map(x=>`<button data-level="${x}" aria-pressed="${x===active}">${x}</button>`).join('')
const titles={大学:['turbofan','kepler','membrane','torus'],高中:['polarizer','twoslit','coaster','sine','chloroplast','vsepr'],初中:['heart','gears','lens','plant'],小学:['planets','butterfly','displacement','net']}
function ranked(list,stage){
 const first=titles[stage]||[]
 const score=c=>first.includes(c.id)?first.indexOf(c.id):5000
 return list.slice().sort((a,b)=>b.grade-a.grade||score(a)-score(b))
}
let level=preferredLevel('大学')
const syncStart=studyStart($('.homePanel'),domains)
function spotlight(l){
 syncStart()
 level=l;$('#levelBar').innerHTML=filters([...levels,'全部'],level)
 const list=catalog.filter(c=>l==='全部'||c.stage===l),chosen=(titles[l]||titles.大学).map(id=>list.find(c=>c.id===id)).filter(Boolean)
 $('#gradeLessons').innerHTML=[...new Set([...chosen,...list])].slice(0,4).map(tile).join('')
 $('.moreCourses').innerHTML='查看'+(l==='全部'?'所有学段':l+'全部')+' '+list.length+' 课'+icon('ChevronRight')
}
$('.moreCourses').onclick=()=>location.hash=level==='全部'?'grade/all':'grade/'+levels.indexOf(level)
$('#levelBar').onclick=e=>{const el=e.target.closest('[data-level]');if(el)spotlight(chooseLevel(el.dataset.level))}
$('#studyStart select[name=stage]').addEventListener('change',()=>spotlight(preferredLevel()))
$('#counts').textContent=domains.length+' 个学科方向　/　'+catalog.length+' 节互动课'
let alt=read('artEdition',Math.random()>.5)
if(!location.hash||oldLink==='home'){
 alt=!alt;save('artEdition',alt)
}
function paintDomains(){
 $('.fieldCards').dataset.art=alt?'b':'a'
 $('.fieldCards').innerHTML=domains.map(d=>`<a class="fieldCard ${d.id}" style="--accent:${d.color}" href="#subject/${d.id}">
 ${subjectArt(d,alt)}
 <div class="fName"><strong>${d.name}</strong><span>${d.topics.length} 个专题 · ${d.lessons.length} 课</span></div>
 <span class="openField">${icon('ArrowUpRight')}</span></a>`).join('')
}
paintDomains()
$('#labHighlights').innerHTML=featured(cards)
$('#allExperiments').innerHTML='查看实验馆 '+icon('ArrowRight')
$('#newArt').onclick=()=>{
 alt=!alt;save('artEdition',alt);paintDomains()
}
function feedback(initial,subject=''){launchFeedback({catalog:[...catalog,...cards.map(x=>({id:x.id,title:x.name,subject:x.field,grade:0}))],show,subject,initial})}
$('#feedback').onclick=()=>feedback('vote')
$('#fixHome').onclick=()=>feedback('correction')
$('#correctHero').onclick=()=>launchFeedback({catalog,show,course:catalog.find(c=>c.id===$('#exhibit').dataset.scene),initial:'correction',context:'首页展品 · '+$('.intro h1').textContent})
$('#footerIdea').onclick=()=>feedback('request')
$('.mastMenu').onclick=()=>show('课堂导航',`<div class="mobileLinks">${$('.mainLinks').innerHTML}<a href="lesson.html#history">学习记录</a><a href="lesson.html#settings">课堂定制</a></div>`)
let focusFinder=false
function search(){
 if(location.hash.startsWith('#discover')&&$('#query')){
  $('#query').focus();$('#query').select();return
 }
 focusFinder=true
 location.hash='discover?stage='
}
function openFinder(){
 const focus=focusFinder
 focusFinder=false
 shelf.innerHTML='<div class="bread">正在打开知识目录…</div>'
 import(/* webpackChunkName: "search-index" */ './finder-page.js').then(({mountFinder})=>{
  if(!location.hash.startsWith('#discover'))return
  mountFinder({shelf,domains,cards,items,focus,request:q=>{feedback('request');$('#ideaTitle').value=q.slice(0,80)}})
 }).catch(err=>{console.error(err);shelf.innerHTML='<div class="bread"><a href="#home">返回首页</a>目录加载失败，请检查课堂包是否完整。</div>'})
}
$('.findCourse').onclick=search
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
})
function browse(field,topic,grade){
 const set=field?.lessons||catalog
 const lessons=topic?.lessons||set
 const preferred=preferredLevel()
 const active=grade||(lessons.some(c=>c.stage===preferred)?preferred:'全部')
 shelf.innerHTML=`<div class="bread"><a href="#home">${icon('ChevronLeft')}返回首页</a>${field?'<i>/</i><a href="#subject/'+field.id+'">'+field.name+'</a>':''}${topic?'<i>/</i>'+topic.name:''}</div>
  <div class="shelfTitle ${field?'subjectIntro '+field.id:''}" style="--accent:${field?.color||'#2863ec'}">${field?subjectArt(field,alt):''}<div class="subjectName"><h1>${topic?.name||field?.name||(grade+'课程')}</h1><p>${field?.caption||'全部学科'} · ${lessons.filter(c=>!grade||grade==='全部'||c.stage===grade).length} 节互动课</p></div>
  <button class="ideaLink">${icon('Lightbulb')}希望新增内容</button></div>
  ${field?`<div class="topics">${field.topics.map(t=>`<a class="topicTile" href="#subject/${field.id}/${t.id}" aria-current="${t===topic?'page':'false'}">
    <img alt="" src="${art(t.lessons[0].id)}"><span>${t.name}<small>${t.lessons.length} 节课</small></span>${icon('ChevronRight')}</a>`).join('')}</div>`:''}
  <div class="headingRow"><h2 id="filteredCount">课程</h2>
  <div class="filters" id="subjectFilter">${filters(field?['全部',...levels.filter(l=>lessons.some(c=>c.stage===l))]:[...levels,'全部'],active)}</div></div><div id="allLessons" class="tilegrid"></div>`
 $('.ideaLink').onclick=()=>feedback('request',field?.lessons[0]?.subject)
 function display(l){
  const list=ranked(lessons.filter(c=>l==='全部'||c.stage===l),l)
  $('#filteredCount').textContent=(topic?.name||'全部课程')+' · '+list.length
  $$('#subjectFilter button').forEach(b=>b.setAttribute('aria-pressed',l===b.dataset.level))
  $('#allLessons').innerHTML=list.map(tile).join('')
 }
 $('#subjectFilter').onclick=e=>{
  const b=e.target.closest('[data-level]')
  if(b){
   level=chooseLevel(b.dataset.level)
   if(field)display(level)
   else location.hash='grade/'+(level==='全部'?'all':levels.indexOf(level))
  }
 }
 display(active)
}
function allScenes(selected,change){
 show('选择首页模型',`<p class="desc">首次打开从机械腕表开始，随后随机轮换，一轮内不重复。也可以点选任意模型立即预览。</p><div class="exhibitChoice">${items.map((model,i)=>`<button data-pick="${i}" aria-pressed="${selected===i}">
 <img alt="" src="${sceneUrl(model.id)}"><strong>${model.name}${icon(selected===i?'Check':'ArrowUpRight')}</strong>
 <small>${model.subject}</small></button>`).join('')}</div>`,true)
 $$('.exhibitChoice button').forEach(b=>b.onclick=()=>{close();change(+b.dataset.pick)})
}
function laboratories(){
 shelf.innerHTML=`<div class="bread"><a href="#home">${icon('ChevronLeft')}返回首页</a></div><div class="shelfTitle"><div><h1>工程实验室</h1><p>拆看结构，验证机理。所有旋转、零件和实验都由代码实时驱动。</p></div><button class="ideaLink">${icon('Lightbulb')}提议新实验室</button></div>
 <div class="labList">${items.map(m=>`<article><a class="labVisual" href="./lab.html#${m.id}"><img src="${sceneUrl(m.id)}" alt="${esc(m.name)}"></a>
 <div class="labSummary"><small>${m.subject}</small><h2>${m.id==='drone'?'无人机实验室':m.name}</h2><p>${m.prompt}</p>
 <a class="openLab" href="./lab.html#${m.id}">${icon('Layers3')}进入拆件台${icon('ArrowRight')}</a>
 ${(m.courses||[m.id]).map(id=>'<a class="experimentLink" href="./lesson.html#'+id+'">'+icon('BookOpen')+esc(catalog.find(c=>c.id===id)?.title||'进入讲解')+'</a>').join('')}</div></article>`).join('')}</div>`
 $('.ideaLink').onclick=()=>feedback('request','工程')
}
let mounted=false
let rotation=read('coverRoll',null)
function chooseIndex(last){
 const host=$('#heroViewport')
 rotation=host.openingRoll||nextModel(items.map(x=>x.id),rotation,last)
 delete host.openingRoll
 save('coverRoll',rotation)
 return Math.max(0,items.findIndex(x=>x.id===rotation.id))
}
function coverCopy(i){
 const item=items[i]
 writeCover({...item,stage:catalog.find(c=>c.id===item.id).stage},i,items.length)
}
function still(i){
 preview(items[i],false)
 coverCopy(i)
}
function staticCovers(initial){
 let i=initial
 const change=index=>{i=(index+items.length)%items.length;still(i)}
 $('#selectScene').onclick=()=>allScenes(i,change)
 $('#shuffleScene').onclick=()=>change(chooseIndex(items[i].id))
 $$('.slide [data-delta]').forEach(b=>b.onclick=()=>change(i+Number(b.dataset.delta)))
 change(initial)
}
let stopStudio
function shelfNotice(){
 if(shelf.hidden||shelf.querySelector('.shelfNotice'))return
 const note=document.createElement('div');note.className='aiNotice shelfNotice'
 note.innerHTML='<span>AI 生成，可能不准确</span><button>提交纠错</button>'
 $('button',note).onclick=()=>feedback('correction')
 $('.bread',shelf)?.append(note)
}
function render(){
 stopStudio?.();stopStudio=null
 close()
 const [page,key,id]=location.hash.slice(1).split('?')[0].split('/')
 if(catalog.some(c=>c.id===page)){location.replace('./lesson.html#'+page);return}
 const domain=page==='subject'&&domains.find(d=>d.id===key)
 const grade=page==='grade'&&(key==='all'?'全部':levels[Number(key)])
 const home=!domain&&!grade&&!['labs','experiments','discover'].includes(page)
 $$('.mainLinks a').forEach(b=>b.classList.toggle('current',b.hash===(['labs','experiments','discover'].includes(page)?'#'+page:'#home')))
 $('.homePanel').hidden=!home;shelf.hidden=home
 if(home){
  spotlight(preferredLevel(level))
  if(!mounted){
   mounted=true
   const initial=chooseIndex()
   preview(items[initial]);coverCopy(initial)
   // Start just the chosen model alongside the viewer and WebGL runtime.
   items[initial].load().catch(()=>{})
   import(/* webpackChunkName: "exhibit" */ './exhibit.js').then(m=>m.mountExhibit({items,choose:allScenes,initial,chooseIndex,coverCopy})).catch(()=>{
    staticCovers(initial)
    $('.dragIndicator').textContent='当前浏览器使用静态预览'
    $('.exhibitTools').hidden=true;$('.separate').hidden=true
   })
  }
 }else if(page==='labs')laboratories()
 else if(page==='discover')openFinder()
 else if(page==='experiments'&&key==='free'){
  const pending=document.createElement('div')
  pending.textContent='正在准备自由实验室…'
  shelf.replaceChildren(pending)
  let mounting=false
  // Resolve the selected assembly without waiting for Three.js to parse.
  Promise.all([
   import(/* webpackChunkName: "free-studio" */ './free-studio.js'),
   import(/* webpackChunkName: "bench-catalog" */ './free-catalog.js').then(m=>m.prepareBench(id,preferredLevel()))
  ]).then(([{mountStudio},setup])=>{
   if(!pending.isConnected||shelf.hidden)return
   mounting=true
   stopStudio=mountStudio(shelf,setup)
   shelfNotice()
  }).catch(error=>{
   if(!mounting&&!pending.isConnected||shelf.hidden||!location.hash.startsWith('#experiments/free'))return
   console.error(error)
   shelf.innerHTML='<div class="bread"><a href="#experiments">返回实验馆</a>未能打开自由实验室，请检查浏览器的三维加速与课堂文件。</div>'
  })
 }
 else if(page==='experiments'&&key==='inquiry'){
  const pending=document.createElement('div')
  pending.textContent='正在打开模型探究…'
  shelf.replaceChildren(pending)
  import(/* webpackChunkName: "inquiry" */ './inquiry.js').then(({inquiryGallery})=>{
   if(pending.isConnected&&!shelf.hidden){inquiryGallery(shelf,catalog,id);shelfNotice()}
  }).catch(()=>{pending.textContent='探究目录未能加载，请检查课堂文件夹是否完整。'})
 }
 else if(page==='experiments')mountGallery({shelf,key,cards,request:()=>feedback('request')})
 else browse(domain,domain&&domain.topics.find(t=>t.id===id),grade)
 shelfNotice()
 window.scrollTo({top:0,behavior:'instant'})
}
window.addEventListener('hashchange',render)
window.addEventListener('pageshow',e=>{if(e.persisted)render()})
window.addEventListener('storage',e=>{if(e.key==='jl3.level'&&!dialog.open)render()})
if(!catalog.some(c=>c.id===oldLink)){
 render()
 window.dispatchEvent(new CustomEvent('jianli',{detail:{action:'home'}}))
}

