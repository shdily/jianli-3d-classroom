// Subject-specific line work. These motifs are decorative, unlike the
// measured figures that are drawn by the interactive lesson models.
const points=(list,r)=>list.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`).join('')
const paths=d=>'<path d="'+d+'"/>'
function motif(id){
 const curve=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 if(id==='math')return `<g transform="rotate(-14 240 150)">${curve(18,i=>paths('M'+(i*28-20)+' -120v560 M-100 '+(i*28-150)+'h700'))}</g>
  <g class="major"><circle cx="262" cy="168" r="143"/><circle cx="262" cy="168" r="113" stroke-dasharray="4 4"/>
  <path d="M72 246 262 25 393 230 72 246 M262 25V303M95 168H404" stroke-dasharray="5 5"/>${points([[72,246],[262,25],[393,230]],4)}</g>`
 if(id==='physics')return `<g transform="rotate(-31 277 138)" class="major">${curve(4,i=>'<ellipse cx="277" cy="138" rx="'+(118+i*32)+'" ry="'+(80+.8*i*25)+'" />')}
 ${points([[429,156],[82,80],[114,118]],4)}</g>`
 if(id==='chemistry'){
  const hex=(x,y,r)=>'<polygon points="'+Array.from({length:6},(_,i)=>[x+r*Math.cos(i*Math.PI/3),y+r*Math.sin(i*Math.PI/3)].join(',')).join(' ')+'"/>'
  return `<g transform="rotate(22 204 146)"><g class="major">${hex(88,180,33)+hex(137.5,208.58,33)+hex(240,64,43)+hex(304.5,101.24,43)}</g>
   ${hex(240,64,37)+hex(344,220,38)+hex(137.5,151.42,33)}${points([[55,180],[121,180],[170.5,208.58],[197,64],[283,64],[346,100]],4)}</g>`
 }
 if(id==='biology')return `<g transform="rotate(-14 233 109)" class="major">${curve(10,i=>paths('M80 '+(270-i*6)+'Q162 '+(119-i*6)+' 246 '+(122-i*6)+'T460 '+(27-i*6)))}</g>`
 if(id==='engineering')return `<g class="major">${curve(7,i=>paths('M'+(40+i*16)+' 380V'+(243+i*15)+'l'+(120-i*5)+' -'+(120-i*5)+'h112l66 -66h120'))}
 ${points([[160,123],[171,143],[182,163],[193,183],[204,203]],3)}</g>`
 return `<g class="major" transform="rotate(-22 261 144)">${curve(3,i=>'<ellipse cx="261" cy="144" rx="'+(194+i*48)+'" ry="'+(65+i*29)+'" stroke-dasharray="'+(i===1?'6 6':'none')+'"/>')}${points([[54,93],[92,178],[407,211]],4)}</g>`
}
export function subjectArt(field,alternate=false){
 return `<div class="fieldIllustration${alternate?' alternate':''}" aria-hidden="true">
 <svg class="subjectLines" viewBox="0 0 420 280" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="1">${motif(field.id)}</svg>
 <img alt="" decoding="async" src="./art/subject-${field.id}${alternate?'-alt':''}.webp"></div>`
}

