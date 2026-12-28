// Shared by the early, dependency-free entry and the interactive gallery.
export function coverCopy(config,index,count){
 const q=s=>document.querySelector(s)
 const {id,name,prompt,subject,modes}=config
 q('.intro h1').textContent=name
 q('.feature b').textContent=config.stage+' · '+subject
 q('.intro p').textContent=prompt
 q('.launch').href='./lesson.html#'+id
 q('.partsLink').href='./lab.html#'+id
 q('.slideCount').textContent=String(index+1).padStart(2,'0')+' / '+String(count).padStart(2,'0')
 document.querySelectorAll('.modeSwitch button').forEach((b,j)=>b.textContent=modes[j])
 q('#heroViewport').setAttribute('aria-label',name+'，可拖动或用方向键旋转模型')
 q('#exhibit').dataset.scene=id
}

export function preview(config,moving=true){
 const img=document.querySelector('.heroFallback')
 const motion=moving&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData
 const source='./art/'+(motion?'motion-':'show-')+config.id+'.webp'
 if(img.getAttribute('src')===source&&!img.hidden)return
 img.alt=config.name
 img.style.setProperty('--frame-ratio',config.height/config.width)
 img.onload=()=>{img.dataset.start=String(performance.now())}
 img.onerror=motion?()=>preview(config,false):null
 img.src=source
 img.hidden=false
}
