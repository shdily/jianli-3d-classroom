import {$,$$,esc,icon} from './ui.js'
import {levels,preferredLevel,chooseLevel} from './levels.js'
import {groups} from './experiment-packs.js'
export const experimentCard=x=>`<a class="lessonTile experimentCard" data-exp="${x.id}" href="./experiment.html#${x.id}">
 <div class="tileArt"><img loading="lazy" decoding="async" alt="" src="./art/exp-${x.id}.webp"><span>${icon('FlaskConical')}实验</span></div>
 <div class="tileTitle"><span>${x.stage} · ${esc(x.field)}</span><strong>${esc(x.name)}</strong>
 <p>${esc(x.question)}</p></div></a>`
export function featured(cards){
 const groups=[...new Set(cards.map(c=>c.group))]
 const best=['energy-cycle','element-atlas','instrument-microscope','gas-piston','landscape-lock']
 return groups.map(g=>cards.find(x=>x.group===g&&best.includes(x.id))||cards.find(x=>x.group===g)).slice(0,4).map(experimentCard).join('')
}
export function mountGallery({cards,shelf,key,request}){
 if(key==='benches'){
  shelf.innerHTML='<div class="bread"><a href="#experiments">'+icon('ChevronLeft')+'实验馆</a><i>/</i>装置目录</div><section class="benchDirectory">正在打开装置目录…</section>'
  const host=$('.benchDirectory',shelf)
  import(/* webpackChunkName: "bench-finder" */ './bench-finder.js').then(({mountDirectory})=>{
   if(host.isConnected&&!shelf.hidden)mountDirectory(host)
  }).catch(()=>{host.innerHTML='<a href="#experiments">目录暂时无法打开，返回实验馆</a>'})
  return
 }
 const group=Object.hasOwn(groups,key)?key:''
 const chosen=cards.filter(x=>!group||x.group===group)
 let level=preferredLevel()
 if(!chosen.some(x=>x.stage===level))level='全部'
 const activeGroups=Object.entries(groups).filter(([k])=>cards.some(c=>c.group===k))
 const counts=key=>cards.filter(x=>!key||x.group===key).length
 shelf.innerHTML=`<div class="bread"><a href="#home">${icon('ChevronLeft')}返回首页</a></div>
 <div class="shelfTitle galleryHeading"><div><h1>实验馆</h1>
 <p>挑一台装置，控制一个变量，用记录的读数验证你的预测。</p></div>
 <button class="ideaLink">${icon('Lightbulb')}提议新实验</button></div>
 <div class="experimentDoors">
 <a class="directoryLink" href="#experiments/benches">${icon('Search')}<span><strong>按主题选装置</strong>从想弄懂的问题出发，找到合适的实验。</span>${icon('ArrowRight')}</a>
 <a class="studioLink" href="#experiments/free">${icon('Box')}<span><strong>自由实验室</strong>选器材、搭装置，观察每次改装的结果。</span>${icon('ArrowRight')}</a>
 <a class="inquiryLink" href="#experiments/inquiry">${icon('FlaskConical')}<span><strong>模型探究</strong>选一门课，切换条件 A 和 B，核对你的预测。</span>${icon('ArrowRight')}</a>
 </div>
 <div class="galleryTabs">${[['',{title:'全部实验',caption:'按难度发现问题',color:'#215ce8'}],...activeGroups].map(([id,info])=>`<a href="#experiments${id?'/'+id:''}" style="--accent:${info.color}" aria-current="${group===id?'page':'false'}">
  <strong>${info.title}<small>${counts(id)}</small></strong><span>${info.caption}</span></a>`).join('')}</div>
 <div class="headingRow"><h2 id="experimentCount"></h2><div class="filters" id="galleryLevel"></div></div>
 <div class="tilegrid" id="experimentList"></div>
 <a class="catalogLink" href="#discover?kind=experiment&stage=">按学科、专题或器材查找 ${icon('Search')}</a>`
 $('.ideaLink').onclick=request
 function display(){
  const matches=chosen.filter(x=>level==='全部'||x.stage===level)
  $('#experimentCount').textContent=(group?groups[group].title:'全部实验')+' · '+matches.length
  $('#galleryLevel').innerHTML=['全部',...levels.filter(l=>chosen.some(x=>x.stage===l))].map(l=>`<button data-level="${l}" aria-pressed="${level===l}">${l}</button>`).join('')
  $('#experimentList').innerHTML=matches.map(experimentCard).join('')
  $$('#galleryLevel button').forEach(b=>b.onclick=()=>{level=chooseLevel(b.dataset.level);display()})
 }
 display()
}
