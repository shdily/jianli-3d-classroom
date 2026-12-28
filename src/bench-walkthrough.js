import {$,$$,esc,icon} from './ui.js'

// A checkpoint always starts with the preceding setup, even on a direct
// jump. Only the answer triggers the new experiment and reveals its reading.
export function walkthrough(stage,lab,lesson,show,remember){
 const {title,question,steps,source}=lesson
 const panel=document.createElement('section')
 panel.className='benchWalk'
 panel.setAttribute('aria-label','分步实验')
 const tools=stage.closest('.freeGrid').querySelector('.freeTools')
 const wide=matchMedia('(min-width:981px)')
 function arrange(){
  if(wide.matches)tools.prepend(panel)
  else stage.after(panel)
 }
 arrange()
 wide.addEventListener('change',arrange)
 panel.innerHTML=`<div class="walkIntro">
   <button class="walkStart">${icon('Play')}<span><small>跟着做 · ${steps.length} 步</small><strong>${esc(title)}</strong></span>${icon('ChevronRight')}</button>
  </div>
  <div class="walkBody" hidden>
   <div class="freeLine"><strong>${esc(title)}</strong><button class="walkExit">还原搭配</button></div>
   <p class="tourQuestion">${esc(question)}</p>
   <div class="walkSteps" role="group" aria-label="选择讲解步骤">${steps.map(([name],i)=>`<button data-walk="${i}">${i+1} ${esc(name)}</button>`).join('')}</div>
   <div class="walkPrompt" aria-live="polite"></div>
   <div class="walkAnswers"></div>
   <div class="walkCompare" role="group" hidden></div>
   <div class="walkResult" aria-live="polite"></div>
   <div class="walkNav">
    <button class="walkPrev">${icon('ChevronLeft')}上一步</button>
    <button class="walkNext"></button>
   </div>
   <a class="walkSource" target="_blank" rel="noreferrer" href="${esc(source[1])}">${esc(source[0])} ${icon('ArrowUpRight')}</a>
  </div>`
 const q=s=>$(s,panel),tabs=$$('[data-walk]',panel)
 const choices=q('.walkAnswers'),result=q('.walkResult'),next=q('.walkNext')
 const compare=q('.walkCompare')
 const intro=q('.walkIntro'),body=q('.walkBody'),start=q('.walkStart')
 let step=-1,changing=false,current,original
 function display(values,restore=false){
  changing=true
  try{show(values,restore)}finally{changing=false}
 }
 function stop(){
  if(changing||step<0)return
  step=-1;intro.hidden=false;body.hidden=true
 }
 function finish(restore){
  if(restore)display(original,true)
  stop()
  start.focus({preventScroll:true})
 }
 function reveal(index,moveFocus){
  const [,values,meter,,why,quiz]=steps[step]
  display(values)
  const [label,reading]=lab.solve(values).readings[meter]
  let feedback=''
  if(quiz){
   const correct=index===quiz[2]
   feedback=`<b class="walkFeedback">${correct?'预测正确':'再看一次，答案是「'+esc(quiz[quiz[2]])+'」'}</b>`
   for(const [i,b] of [...choices.children].entries()){
    b.disabled=true
    b.setAttribute('aria-pressed',String(i===index))
    b.classList.toggle('walkCorrect',i===quiz[2])
   }
  }
  result.innerHTML=`${feedback}<output>${esc(label)} · ${esc(reading)}</output><p>${esc(why)}</p>`
  // Use this step's measurement on both setups. Consecutive steps may
  // highlight different meters, even when the readings are unchanged.
  if(step>0){
   const before=steps[step-1][1]
   const axis=values.findIndex((n,i)=>n!==before[i])
   const {name,options}=lab.slots[axis]
   const previous=lab.solve(before).readings.find(([key])=>key===label)
   const setups=[before,values]
   compare.setAttribute('aria-label','切换'+name+'并重放')
   compare.innerHTML='<span>只改'+esc(name)+' · 点选重放</span>'+setups.map((v,i)=>
    '<button aria-pressed="'+(i===1)+'">'+(i?'这一步':'上一步')+'<strong>'+esc(options[v[axis]])+'</strong></button>'
   ).join('')
   compare.hidden=false
   const buttons=$$('button',compare)
   buttons.forEach((button,i)=>button.onclick=()=>{
    display(setups[i])
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    $('output',result).textContent=label+' · '+(i?reading:previous?.[1]??'上一步无此读数')
    $('p',result).textContent=i?why:'正在回看上一步。点「这一步」再看变化和原理。'
   })
  }
  next.disabled=false
  if(moveFocus)next.focus({preventScroll:true})
 }
 function jump(i){
  if(i<0||i>=steps.length)return
  if(step<0){original=current.slice();remember()}
  step=i;intro.hidden=true;body.hidden=false
  const [,,,prompt,,quiz]=steps[i]
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  q('.walkPrev').disabled=i===0
  next.textContent=i===steps.length-1?'接着自由搭建':'下一步'
  next.disabled=!!quiz
  q('.walkPrompt').textContent=prompt
  choices.replaceChildren();result.replaceChildren()
  compare.hidden=true;compare.replaceChildren()
  if(quiz){
   display(steps[i-1][1])
   result.textContent='先选一个答案，再看装置怎样变化。'
   for(const [choice,text] of quiz.slice(0,2).entries()){
    const button=document.createElement('button')
    button.textContent=text
    button.onclick=()=>reveal(choice,true)
    choices.append(button)
   }
  }else reveal()
  tabs[i].focus({preventScroll:true})
 }
 start.onclick=()=>jump(0)
 q('.walkExit').onclick=()=>finish(true)
 tabs.forEach((b,i)=>b.onclick=()=>jump(i))
 q('.walkPrev').onclick=()=>jump(step-1)
 next.onclick=()=>step===steps.length-1?finish(false):jump(step+1)
 return {
  begin:()=>jump(0),
  update(values){current=values;stop()},
  stop,
  close:()=>wide.removeEventListener('change',arrange)
 }
}
