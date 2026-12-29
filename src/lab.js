import {resolvePart} from './part-route.js'
import {Museum,bindOrbit,visibleLineage} from './museum.js'
import {callouts} from './lab-labels.js'
import {Workbench} from './parts.js'
import {availableExhibits,getExhibit,sceneUrl} from './showcase.js'
import {$,$$,icon,esc,drawIcons,toast,download,num} from './ui.js'
import {detailFor,evidenceHTML} from './evidence.js'
import {launchFeedback} from './feedback.js'
import {strokeAt,phases4} from './motor.js'

const catalog=__CATALOG__,items=availableExhibits(catalog)
const dialog=$('dialog'),body=$('.popbody'),host=$('#labVisual'),canvas=$('canvas',host)
const small=matchMedia('(max-width:860px)'),quiet=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const deg=Math.PI/180,views=['cut','flow','shell']
const tours={
 piston:[
  ['单缸剖视','活塞、连杆和曲柄销','只留下一个气缸的运动件。活塞沿直线运动，金色连杆下端跟着偏心的曲柄销走圆。拖动角度条，看两个止点在哪里。'],
  ['四缸联动','四缸与曲轴','观察 1、4 号缸同上同下，2、3 号缸运动方向相反。活塞的位置相同，所处冲程可能不同。点下方缸号可以切换到该缸。'],
  ['配气机构','双顶置凸轮轴','蓝色标出进气侧，橙色标出排气侧。凸轮随轴转动，气门下移时弹簧缩短。每根凸轮轴转一圈，曲轴转两圈。'],
  ['正时传动','从曲轴到凸轮轴','观察黄色传动标记沿带移动。下方 16 齿轮转两圈，带动上方两只 32 齿轮各转一圈。'],
  ['飞轮','飞轮与起动齿圈','观察曲轴末端的飞轮。外圈齿用于起动传动；较大的转动惯量有助于减小转速起伏。这里按匀速演示。']
 ],
 edrive:['定子绕组','永磁转子','支承轴承','从动大齿轮','驱动半轴'],
 watch:['发条盒','走时轮系','擒纵机构','摆轮与游丝','宝石轴承'],
 drone:['旋翼与桨毂','电机与支座','能源与电子模块','科考相机','着陆架'],
 submarine:['球形耐压舱','观察窗','双推进器','机械臂','顶部舱口'],
 station:['旋转居住环','中央轴舱','太阳翼','接驳飞船'],
 turbofan:['风扇','轴流压气机','环形燃烧室','双转子涡轮','尾喷管']
}
const descriptions={
 watch:'点选时、分、秒或拖动滑杆拨时。1× 时一秒走一小格，点速度可加快演示。试试从 11:59:59 开始，观察三根指针怎样越过 12 点。',
 piston:'从上往下看，红色罩盖下面是配气机构，中间四个活塞靠金色连杆连接深蓝曲轴。试试单缸剖视，拖动曲轴看一次完整循环。',
 turbofan:'从左到右沿轴向观察。风扇后的空气分为两股，一股绕过核心机，一股流经压气机、燃烧室和涡轮。切到气流视图可追踪这两条路径。',
 station:'点选旋转的舱环，再看中央轴舱的对接口。环舱、桁架和电池板的连接关系可以通过底部的展开滑杆观察。'
}
let scene,bench,config,token=0,sent=false,time=0,angle=0,speed=1,run=false,spread=0,goal=0
let tour=0,cylinder=1,frame=0,prev=0,changing=new Map(),needed=false,tags=null
let filter='',listed=[],limit=70,lastStroke='',lastDegree=-1,playBefore=false
const send=action=>window.dispatchEvent(new CustomEvent('jianli',{detail:{action,id:config.id}}))
const use=()=>{if(config&&!sent){sent=true;send('interact')}}
const status=text=>{const el=$('.benchStatus');el.hidden=!text;el.textContent=text}
function show(title,html,wide=false){
 playBefore=run;stop()
 $('h2',dialog).textContent=title;body.innerHTML=html;dialog.classList.toggle('wide',wide)
 if(title.endsWith('结构与依据')){
  const notice=$('#workbench .aiNotice').cloneNode(true)
  const btn=$('button',notice);btn.removeAttribute('id');btn.onclick=()=>labFeedback('correction')
  body.prepend(notice)
 }
 if(!dialog.open)dialog.showModal()
 body.scrollTop=0
}
const hide=()=>dialog.close()
$('#close').onclick=hide
dialog.addEventListener('close',()=>{body.replaceChildren();if(playBefore)play();playBefore=false})
dialog.addEventListener('click',e=>{
 if(e.target!==dialog)return
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)hide()
})
$('#evidence').onclick=async()=>{
 use()
 const current=config
 const entry=await detailFor(current.id)
 if(current===config)show(current.name+' · 结构与依据',evidenceHTML(entry))
}
function labFeedback(initial){
 if(!config)return
 const p=bench?.selected
 const context=['拆件台',config.name,p?.code,p?.name,scene?.mode,config.id==='piston'?'曲轴 '+Math.round(angle)+'°':''].filter(Boolean).join(' · ')
 launchFeedback({catalog,show,context,subject:'工程',initial,course:catalog.find(c=>c.id===config.id)})
}
$('#suggest').onclick=()=>labFeedback('request')
$('#correctContent').onclick=()=>labFeedback('correction')
const select=$('#machine')
select.innerHTML=items.map(i=>'<option value="'+i.id+'">'+i.name+'</option>').join('')
select.onchange=()=>location.hash=select.value
function zoom(f){
 if(!bench)return
 const base=bench.isolated?bench.fitScale:1
 scene.scale=clamp(scene.scale*f,base*.45,base*(bench.isolated?5:18))
 use();drawView()
}
function resize(){
 if(!host.clientWidth||!scene)return
 scene.resize(host.clientWidth,host.clientHeight,Math.max(1.18,Math.min(devicePixelRatio||1,2)))
 if(bench?.isolated)bench.fit({orient:false,keepZoom:true})
 drawView()
}
// Camera input can share a frame with a pending change to a joint.
// Keep the latter dirty until its instance buffers have been updated.
let modelDirty=true
const drawView=()=>{needed=true;if(!frame)frame=requestAnimationFrame(tick)}
const draw=()=>{modelDirty=true;drawView()}
// The movement uses elapsed seconds from 10:10:00, including fractions.
// Wrap only the readout. Dropping fractions here would make the hands jump.
const origin=10*3600+10*60,cycle=12*3600
const digits=$$('.watchDigits select'),watchDial=$('#watchDial')
let lastWatch=-1
function watchSeconds(){
 return Math.floor(origin+time)%cycle
}
function showWatch(){
 const s=watchSeconds()
 if(lastWatch===s)return
 lastWatch=s
 const reading=[Math.floor(s/3600)||12,Math.floor(s/60)%60,s%60]
 digits.forEach((el,i)=>{
  if(!el.options.length){
   for(let j=0;j<(i?60:12);j++){
    const n=i?j:j+1
    el.add(new Option(num(n),n))
   }
  }
  el.value=reading[i]
 })
 watchDial.value=s
 watchDial.setAttribute('aria-valuetext',reading.map(num).join(':'))
 watchDial.style.setProperty('--fill',s*100/watchDial.max+'%')
}
function setWatch(seconds){
 if(config?.id!=='watch')return
 use()
 if(run)stop()
 time=(seconds-origin+cycle)%cycle
 showWatch();draw()
}
function tick(t){
 frame=0
 if(!bench||document.hidden)return
 const elapsed=prev?Math.max(0,(t-prev)/1000):0
 const dt=prev?Math.min(.08,elapsed):.033
 if(dt<.014&&!needed){frame=requestAnimationFrame(tick);return}
 prev=t;needed=false
 const update=modelDirty||run||changing.size>0||spread!==goal
 modelDirty=false
 if(run){
  time+=(config.id==='watch'?elapsed:dt)*speed
  angle=(angle+dt*speed*84)%720
 }
 spread=quiet.matches?goal:spread+(goal-spread)*(1-Math.exp(-dt*8))
 if(Math.abs(spread-goal)<.001)spread=goal
 for(const [p,dst] of changing){
  const v=bench.moves.get(p)||0
  let next=quiet.matches?dst:v+(dst-v)*(1-Math.exp(-dt*9.5))
  if(Math.abs(next-dst)<.002){next=dst;changing.delete(p)}
  if(next)bench.moves.set(p,next);else bench.moves.delete(p)
 }
 if(update){
  bench.restore()
  scene.engine.split(spread)
  if(config.id==='piston'){
   scene.engine.driveAt(angle*deg)
   displayAngle();motorLayers()
  }else{
   scene.engine.advanceAt(time)
   if(config.id==='watch')showWatch()
  }
  bench.apply()
 }
 if(bench.isolated)bench.focus()
 scene.draw(tour||bench.isolated?null:bench.frameHeight,spread,update)
 tags?.update(tour,cylinder)
 $('#fit').textContent=Math.round(100*scene.scale/(bench.isolated?bench.fitScale:1))+'%'
 if(run||changing.size||spread!==goal)frame=requestAnimationFrame(tick)
}
function play(){
 if(bench?.isolated||!bench||bench.moves.size||changing.size||goal>0)return
 run=true;prev=0;playIcon();draw()
}
function stop(){run=false;playIcon()}
function playIcon(){
 const el=$('#demo')
 el.innerHTML=icon(run?'Pause':'Play')
 el.title=run?'暂停运动':'播放运动';el.setAttribute('aria-label',el.title)
}
function togglePlay(){
 if(!bench)return
 use()
 if(run)return stop()
 if(bench.isolated)leavePiece()
 if(bench.moves.size||changing.size||goal>0){
  restore(false)
  toast('已装回部件，开始演示。')
 }
 play()
}
function displayAngle(){
 const a=Math.floor(angle+.00001)
 if(a===lastDegree)return
 lastDegree=a
 $('#degree').textContent=a+'°';$('#crank').value=a;$('#crank').style.setProperty('--fill',(a/7.2)+'%')
 const key=Array.from({length:4},(_,i)=>strokeAt(angle*deg,i+1).stroke).join('')
 if(lastStroke===key)return
 lastStroke=key
 $$('.states button').forEach((b,i)=>{
  b.textContent=(i+1)+'缸 '+phases4[+key[i]]
  b.style.setProperty('--t',['#0066ac','#5145be','#c45300','#944043'][+key[i]])
  b.title='查看 '+(i+1)+' 号缸'
 })
}
function motorLayers(){
 const {drive,h,head,power}=scene.engine
 const one=tour===1,train=tour===2,cam=tour===3,belt=tour===4,fly=tour===5
 if(!tour)return
 const show=one||train
 h.body.visible=h.lid.visible=h.pan.visible=head.lid.visible=power.acc.visible=false
 head.assembly.visible=cam;head.intake.visible=head.exhaust.visible=false
 power.timing.visible=belt;power.rear.visible=fly
 drive.shaft.visible=show
 drive.cycles.forEach(({piston,gas,rod,pair},i)=>{
  const on=train||one&&i===cylinder-1
  piston.visible=gas.visible=rod.visible=pair.visible=on
 })
 for(const child of drive.shaft.children)if(!child.isGroup)child.visible=train
 for(const child of scene.engine.center.children)if(child.userData.part?.includes('主轴瓦'))child.visible=train
}
function clearMotor(){
 if(config.id!=='piston')return
 const {drive,power,center}=scene.engine
 drive.shaft.visible=power.rear.visible=true
 drive.cycles.forEach(({piston,rod,pair})=>{piston.visible=rod.visible=pair.visible=true})
 for(const child of drive.shaft.children)child.visible=true
 for(const child of center.children)if(child.userData.part?.includes('主轴瓦'))child.visible=true
}
function tourPose(){
 scene.reset()
 if(tour&&config.id==='piston'){
  const f=(cylinder-2.5)*1.019,aspect=host.clientWidth/host.clientHeight
  const [yaw,pitch,focus,diam]=[
   [],[-.66,.153,[f,-.446,0],2.93],[-.236,.152,[0,-.465,0],Math.max(2.98,5.39/aspect)],
   [-.381,.348,[0,1.19,0],Math.max(2.29,5.24/aspect)],[-1.42,.041,[-2.324,.085,0],3.99],[1.16,.232,[2.416,-1.06,0],2.26]
  ][tour]
  scene.yaw=yaw;scene.pitch=pitch;scene.focus.set(...focus)
  scene.scale=Math.max(config.height,config.width/aspect)*1.068/(diam*(small.matches?1.19:1.065))
 }
 draw()
}
function refreshButtons(){
 $$('#modes button').forEach(b=>b.setAttribute('aria-pressed',scene.mode===b.dataset.mode&&!tour))
 $$('#focuses button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tour===tour))
}
function renderToolbars(){
 $('#modes').innerHTML=views.map((m,i)=>'<button data-mode="'+m+'">'+config.modes[i]+'</button>').join('')
 $('#focuses').innerHTML=['全貌',...tours[config.id]].map((t,i)=>'<button data-tour="'+i+'">'+(Array.isArray(t)?t[0]:t)+'</button>').join('')
 refreshButtons()
 $('.engineMotion').hidden=config.id!=='piston'
 $('#watchMotion').hidden=config.id!=='watch'
 if(config.id==='watch')showWatch()
 $('.states').innerHTML=[1,2,3,4].map(i=>'<button data-cyl="'+i+'"></button>').join('')
 lastStroke='';lastDegree=-1
}
function chooseTour(index){
 if(!bench)return
 use()
 if(bench.isolated||bench.selected)release()
 if(scene.mode!=='cut'&&index>0)mode('cut')
 if(!index)return mode(config.alt||'cut')
 tour=index;setSpread(0);clearMotor()
 scene.setMode('cut');scene.engine.split(0)
 if(config.id==='piston'){
  motorLayers();tourPose()
  const systems=['','活塞与活塞环','曲轴','缸盖和凸轮轴','正时传动','飞轮']
  $('#system').value=systems[index];$('#searchPart').value='';filter=''
  renderList();readPart()
 }else{
  const group=tours[config.id][index-1]
  $('#system').value=group
  if(!$('#system').value)$('#system').value=''
  $('#searchPart').value='';filter='';renderList()
  const related=bench.list.filter(p=>p.kind==='piece'&&p.group===group)
  const p=related.find(p=>visibleLineage(p.node))||related[0]||bench.list.find(p=>p.name.includes(group))
  if(p)pick(p,true,false)
  else{readPart();tourPose()}
 }
 refreshButtons();draw()
}
function mode(name){
 if(!bench)return
 use();release();clearMotor()
 tour=0;goal=spread=0;spreadTools()
 const reload=config.id==='turbofan'&&((name==='shell')!==(scene.mode==='shell'))
 if(reload){
  bench.clear();changing.clear()
  if(scene.mode==='shell'||name==='shell')toast('已按剖面更新零件清单，所有零件回到原位。')
 }
 scene.setMode(name)
 if(reload){bench=new Workbench(scene);prepareLabels()}
 scene.engine.split(0);scene.reset();refreshButtons()
 initList();readPart();draw()
}
function setSpread(value){
 if(!bench)return
 if(bench.isolated)release()
 if(value&&tour){tour=0;clearMotor();scene.setMode('cut');scene.reset();refreshButtons();readPart()}
 if(value)stop()
 goal=value;spreadTools();draw()
}
function spreadTools(){
 $('#spread').value=Math.round(goal*100);$('#spread').style.setProperty('--fill',goal*100+'%');$('#percent').textContent=Math.round(goal*100)+'%'
 $('#explode').innerHTML=icon('Layers3')+(goal?'合拢':'展开')
 $('#explode').setAttribute('aria-pressed',Boolean(goal))
}
function restore(resetView=true){
 stop();bench.restore();bench.moves.clear();changing.clear()
 goal=spread=0;spreadTools()
 if(resetView)mode(config.alt||'cut')
 readPart();renderList();draw()
}
function isolate(){
 if(!bench.selected)return
 use();stop()
 if(bench.isolated)return leavePiece()
 bench.choose(bench.selected,true)
 scene.yaw=-.495;scene.pitch=.24
 bench.fit();readPart();draw()
 if(small.matches)$('#workbench').scrollIntoView({block:'start',behavior:'instant'})
}
function leavePiece(){
 if(!bench?.selected)return
 bench.choose(bench.selected,false);tourPose();readPart();draw()
}
function release(){
 bench.choose(null);tourPose()
 $('#pieceSummary').hidden=true
 readPart()
}
function revealWatchPart(p){
 const exterior=['表壳与表链','表盘与刻度','上链表冠'].includes(p.group)||['时针','分针','秒针'].includes(p.name)
 const obscured=scene.mode==='shell'&&!exterior&&goal===0
 if(!obscured&&visibleLineage(p.node))return
 const next=exterior?'shell':'cut'
 tour=0;scene.setMode(next);refreshButtons()
 toast('已切换到'+config.modes[views.indexOf(next)]+'，方便查看'+p.name+'。')
}
function pick(p,center=true,fromList=false,hit){
 if(!p)return
 use();stop()
 tags?.track(hit)
 if(config.id==='watch')revealWatchPart(p)
 const isolated=bench.isolated
 bench.choose(p,isolated)
 if(center||isolated)bench.fit()
 $('#atPoint span').textContent=p.code+' · '+p.name
 readPart()
 const idx=listed.indexOf(p)
 if(idx>=limit){limit=idx+15;renderList(false)}
 $$('.itemRow[aria-current=true]').forEach(b=>b.setAttribute('aria-current','false'))
 const row=$('.itemRow[data-key="'+p.code+'"]')
 if(row){
  row.setAttribute('aria-current','true')
  if(!fromList)$('#partsList').scrollTop=row.offsetTop-$('#partsList').offsetTop-50
 }
 draw()
 if(fromList&&small.matches)$('#workbench').scrollIntoView({block:'start',behavior:'instant'})
}
function isOut(p){return changing.has(p)?changing.get(p)===1:bench.moves.has(p)}
function movePiece(){
 const p=bench.selected
 if(!p)return
 stop();use()
 if(bench.isolated)leavePiece()
 changing.set(p,isOut(p)?0:1)
 tourPose();scene.scale*=.816
 readPart();renderList(false);draw()
}

function readPart(){
 const p=bench.selected,box=$('#readPart'),isolated=bench.isolated,detail=$('#pieceSummary')
 $('#modes').hidden=isolated;detail.hidden=!isolated
 if(isolated){
  $('b',detail).textContent=p.name
  $('small',detail).textContent=p.code+' / '+p.group+' · 独立观察'
 }
 if(p){
  const out=isOut(p),hidden=!isolated&&!visibleLineage(p.node)
  box.innerHTML='<div class="pieceMeta">'+icon('Box')+esc(p.code+' · '+p.group)+(out?' · 已移出':hidden?' · 剖面隐藏件':'')+'<button id="cancelPart" title="取消选择" aria-label="取消选择">'+icon('X')+'</button></div>'+
  '<h1>'+esc(p.name)+(p.total>1?'<small>'+p.order+' / '+p.total+'</small>':'')+'</h1><p>'+esc(p.description)+'</p>'+
  '<div class="actions"><button class="action" id="solo">'+icon(isolated?'Layers3':'Focus')+(isolated?'回到整机':'单件放大')+
  '</button><button id="detach">'+icon(out?'RotateCcw':'Move3D')+(out?'装回原位':'移出观察')+
  '</button><button id="locate" title="定位到安装处" aria-label="定位到安装处">'+icon('MousePointer2')+'</button></div>'
  $('#cancelPart').onclick=()=>{release();renderList(false)}
  $('#solo').onclick=isolate;$('#detach').onclick=movePiece
  $('#locate').onclick=()=>{
   if(bench.isolated)leavePiece()
   if(!visibleLineage(p.node)&&config.id!=='turbofan'){
    clearMotor();tour=0;scene.setMode('shell');scene.engine.split(spread)
    if(!visibleLineage(p.node))scene.setMode('cut')
    refreshButtons();readPart()
   }
   if(isOut(p)){changing.set(p,0);readPart();renderList(false)}
   bench.restore();bench.refresh();bench.fit();draw()
  }
  return
 }
 const route=tours[config.id][tour-1]
 const [title,note]=!route?[config.name,descriptions[config.id]||config.prompt]:Array.isArray(route)?route.slice(1):[route,config.parts[route]]
 box.innerHTML='<div class="pieceMeta">'+icon('Layers3')+esc(config.subject)+' · '+(tour?'局部观察':'结构导览')+'</div>'+
 '<h1>'+esc(title)+'</h1><p>'+esc(note||config.prompt)+'</p><div class="actions"><button class="action" id="firstLook">'+icon('Focus')+
 (tour?'下一个系统':'分系统观察')+'</button><button id="tryBolt">'+icon('Search')+'找一颗螺钉</button></div>'
 $('#firstLook').onclick=()=>chooseTour(tour%tours[config.id].length+1)
 $('#tryBolt').onclick=()=>{
  const bolts=bench.list.filter(p=>p.kind==='bolt')
  const bolt=bolts.find(p=>visibleLineage(p.node))||bolts[0]
  if(!bolt)return toast('当前视图没有单独标注的螺钉。')
  clearFilter();filter='hardware';renderList()
  pick(bolt,true,true);isolate()
 }
}
function clearFilter(){
 $('#system').value='';$('#searchPart').value='';filter=''
}
function initList(){
 const groups=[...new Set(bench.list.map(p=>p.group))]
 $('#system').innerHTML='<option value="">全部系统</option>'+groups.map(x=>'<option>'+esc(x)+'</option>').join('')
 clearFilter();renderList()
}
function renderList(reset=true){
 const list=$('#partsList'),q=$('#searchPart').value.toLowerCase().replace(/\s/g,''),group=$('#system').value
 const count=bench.list.filter(isOut).length
 $('#removed span').textContent=count
 $('#removed').setAttribute('aria-pressed',filter==='out')
 $('#onlyHardware').setAttribute('aria-pressed',filter==='hardware')
 if(reset){list.scrollTop=0;limit=70}
 listed=bench.list.filter(p=>{
  if(group&&p.group!==group)return false
  if(filter==='out'&&!isOut(p))return false
  if(filter==='hardware'&&p.kind==='piece')return false
  return !q||(p.name+p.code+p.group+(p.kind==='bolt'?'螺丝螺钉螺栓':'')).replace(/\s/g,'').toLowerCase().includes(q)
 })
 $('#numbers').textContent=(listed.length===bench.list.length?'':listed.length+' / ')+bench.list.length+' 项'
 if(!listed.length){
  list.innerHTML='<div class="labEmpty">'+(filter==='out'&&!count?'还没有移出零件。':'没有匹配的部件。')+'<br><button id="clearFilter">查看全部零件</button></div>'
  $('#clearFilter').onclick=()=>{clearFilter();renderList()};return
 }
 const start=list.scrollTop
 list.innerHTML=listed.slice(0,limit).map(p=>'<button class="itemRow'+(isOut(p)?' out':'')+'" data-key="'+p.code+'" aria-current="'+(p===bench.selected)+'" title="'+esc(p.group+' / '+p.name)+'">'+
  '<code>'+p.code+'</code><b>'+esc(p.name)+'</b><small>'+(isOut(p)?'已移出':p.total>1?p.order+' / '+p.total:'')+'</small>'+icon('ChevronRight')+'</button>').join('')+
  (listed.length>limit?'<div class="labEmpty"><button id="moreRows">加载更多零件 '+icon('ChevronDown')+'</button></div>':'')
 list.scrollTop=start
}
function exportList(){
 const csv=rows=>'\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const data=bench.list.map(p=>[config.name,config.modes[views.indexOf(scene.mode)],p.code,p.name,p.group,p.order,p.total,p.description,isOut(p)?'移出':'原位'])
 download('见理-'+config.name+'-教学分件.csv',csv([['展品','结构视图','编号','单件或总成','所属系统','同名序号','同名总数','用途与简化','观察状态'],...data]),'text/csv;charset=utf-8')
}
function prepareLabels(){
 tags=callouts(scene,bench,(part,hit)=>pick(part,false,false,hit))
}
function bind(){
 $('#labelToggle').onclick=()=>{
  const button=$('#labelToggle')
  button.setAttribute('aria-pressed',button.getAttribute('aria-pressed')!=='true');draw()
 }
 bindOrbit(canvas,scene,{draw:drawView,zoom,change:use,pick:(x,y)=>{
  if(!bench||bench.isolated)return
  for(const hit of scene.hit(x,y)){
   const p=bench.find([hit])
   if(p)return pick(p,false,false,hit)
  }
 }})
 const ro=new ResizeObserver(()=>{resize();if(tour&&!bench?.isolated)tourPose()});ro.observe(host)
 host.onkeydown=e=>{
  if(!bench)return
  const dir={ArrowLeft:[.14,0],ArrowRight:[-.14,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key]
  if(dir){scene.yaw+=dir[0];scene.pitch=clamp(scene.pitch+dir[1],-1.48,1.48);drawView()}
  else if(e.key==='='||e.key==='+')zoom(1.2)
  else if(e.key==='-')zoom(1/1.2)
  else if(e.key==='0')$('#resetView').click()
  else if(e.code==='Space')togglePlay()
  else return
  e.preventDefault();use()
 }
 $('#near').onclick=()=>zoom(1.3)
 $('#far').onclick=()=>zoom(1/1.3)
 $('#fit').onclick=()=>{if(bench.selected)bench.fit({orient:false});else tourPose();drawView()}
 $('#resetView').onclick=()=>{
  if(bench.isolated){scene.yaw=-.43;scene.pitch=.25;bench.fit();draw()}
  else tourPose()
 }
 $('#modes').onclick=e=>{const b=e.target.closest('button');if(b)mode(b.dataset.mode)}
 $('#focuses').onclick=e=>{const b=e.target.closest('button');if(b)chooseTour(+b.dataset.tour)}
 $('#demo').onclick=togglePlay
 $('#speed').onclick=()=>{
  const speeds=config?.id==='watch'?[1,6,30,.5]:[1,.5,.25,2]
  speed=speeds[(speeds.indexOf(speed)+1)%speeds.length];$('#speed').textContent=speed+'×'
 }
 $('#explode').onclick=()=>{use();setSpread(goal?0:1)}
 $('#restore').onclick=()=>{use();restore();toast('已恢复完整装配。')}
 $('#spread').oninput=e=>{use();setSpread(e.target.value/100)}
 $('#crank').oninput=e=>{use();stop();angle=Number(e.target.value);draw()}
 for(const el of digits){
  el.onfocus=el.onpointerdown=stop
  el.onchange=()=>setWatch(digits[0].value%12*3600+digits[1].value*60+Number(digits[2].value))
 }
 watchDial.onpointerdown=stop
 watchDial.oninput=()=>setWatch(watchDial.valueAsNumber)
 $('#watchPlusMinute').onclick=()=>setWatch(watchSeconds()+60)
 $('#watchPlusHour').onclick=()=>setWatch(watchSeconds()+3600)
 $('.states').onclick=e=>{const b=e.target.closest('button');if(b){cylinder=+b.dataset.cyl;chooseTour(1)}}
 $('#backAssembly').onclick=leavePiece
 $('#partsCSV').onclick=exportList
 $('#searchPart').oninput=()=>renderList()
 $('#system').onchange=()=>renderList()
 $('#onlyHardware').onclick=()=>{filter=filter==='hardware'?'':'hardware';renderList()}
 $('#removed').onclick=()=>{filter=filter==='out'?'':'out';if(filter){$('#searchPart').value='';$('#system').value=''}renderList()}
 $('#partsList').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.id==='moreRows'){limit+=80;renderList(false);return}
  if(b.dataset.key)pick(bench.list.find(p=>p.code===b.dataset.key),true,true)
 }
 $('#fullField').onclick=()=>{
  const big=document.body.classList.toggle('big')
  $('#fullField').innerHTML=icon(big?'Minimize':'Maximize')
  $('#workbench').scrollIntoView({block:'nearest'});resize()
 }
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||dialog.open)return
  if(document.body.classList.contains('big'))$('#fullField').click()
  else if(bench?.isolated)leavePiece()
  else if(bench?.selected){release();renderList(false)}
 })
 document.addEventListener('visibilitychange',()=>{prev=0;if(!document.hidden)draw()})
 window.addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(frame);bench?.clear();scene.dispose()}})
 window.addEventListener('pageshow',e=>{if(e.persisted)draw()})
}
async function load(){
 const current=++token
 const [id,part,mode]=location.hash.slice(1).split('/')
 const cfg=items.find(x=>x.id===id)||items[0]
 select.value=cfg.id;document.title=cfg.name+' · 见理 3D 拆件台'
 $('.lecture').href='./lesson.html#'+cfg.id
 stop();status('正在装配'+cfg.name+'…');delete host.dataset.ready
 try{
  const data=await getExhibit(cfg)
  if(token!==current)return
  config=data;sent=false
  bench?.clear();bench=null;changing.clear()
  scene.load(config,config.id==='turbofan'&&mode==='shell'?'shell':config.alt||'cut')
  bench=new Workbench(scene);prepareLabels()
  cylinder=1;time=config.start;angle=90;tour=0;goal=spread=0;speed=1
  $('#speed').textContent='1×'
  renderToolbars();initList();readPart();spreadTools()
  send('open')
  let target=''
  try{target=part?decodeURIComponent(part):''}catch{}
  if(target){
   const p=resolvePart(bench.list,target)
   if(p){pick(p);isolate()}
  }else if(!quiet.matches)play()
  status('');host.dataset.ready=cfg.id;draw()
 }catch(error){
  console.error(error);status('展品未能装入。请检查 assets 和 art 目录是否完整。')
 }
}
drawIcons()
try{
 // Fetch in parallel with WebGL setup. load() owns retries and the error UI.
 const requested=location.hash.slice(1).split('/')[0]
 ;(items.find(x=>x.id===requested)||items[0]).load().catch(()=>{})
 scene=new Museum(canvas,true)
 resize();bind()
 window.addEventListener('hashchange',load);load()
}catch{
 const id=items.find(c=>c.id===location.hash.slice(1))?.id||items[0].id
 status('当前浏览器未能启动 WebGL 2。可先打开互动讲解，或在开启硬件加速后重试。')
 host.style.background='url("'+sceneUrl(id)+'") center / contain no-repeat';$('.lecture').href='./lesson.html#'+id
 select.value=id;select.onchange=()=>{location.hash=select.value;location.reload()}
}

