// A lesson uses the same controls and solver as free exploration. Jumping to
// any step must reconstruct that step without relying on the previous one.
export const chapters=[
 ['圆周',[1,0,0,2,0,5],'一个点能画出两种曲线吗？',
  '沿 x 轴看，动点在半径为 1 的圆上转动。它每前进 2π 就转完一圈。试着暂停在四分之一圈，此时高度为 1，向前的投影为 0。'],
 ['投影',[1,0,0,2,3,5],'同一时刻，正面和俯视各读什么？',
  '点“正面”看高度 sin x，点“俯视”看另一个分量 cos x。在 x = 0 处，一个从 0 上升，一个从 1 下降。相差的四分之一圈就是 π/2。'],
 ['振幅',[2,0,0,2,1,5],'峰顶 M(π/12, 2) 能告诉我们什么？',
  '要还原中线为 y = 0、振幅为正的正弦曲线，先量峰顶到中线的距离。它是 2，故 A = 2。现在只有半径变大，周期仍是 2π，峰的位置还没对齐。'],
 ['周期',[2,1,0,2,1,5],'峰顶右侧相邻的零点为 N(π/3, 0)。为什么只隔四分之一圈？',
  '从最高点走到下一次穿过中线，圆上的点正好转过直角。两点横坐标相差 π/3 − π/12 = π/4，因此 T = 4 × π/4 = π，ω = 2π/T = 2。'],
 ['初相',[2,1,2,2,3,8],'怎样让波峰和零点同时就位？',
  '在 M 处，2 × π/12 + φ = π/2，取 |φ| < π/2 得 φ = π/3。再把 N 的横坐标代入，2 × π/3 + π/3 = π，正弦为 0。两个条件都满足。'],
 ['平移',[2,1,3,2,1,8],'向左移多少，能让波峰落在 y 轴上？',
  '左移 θ 就把 x 换成 x + θ。相位还差 π/2 − π/3 = π/6，而横移 θ 会增加 2θ，故 θ = π/12。现在 2sin(2x + π/2) = 2cos(2x)。'],
 ['值域',[2,1,2,0,1,8],'回到原函数，只取 [0, π/2]。为什么最小值不是 −2？',
  '相位从 π/3 走到 4π/3，经过峰顶 π/2，却没到谷底 3π/2。起点为 √3，终点为 −√3。先升后降，所以整个值域为 [−√3, 2]。'],
 ['交点',[2,1,2,0,4,8],'水平线 y = m 在什么高度有两个不同的交点？',
  '左支只覆盖 [√3, 2]，右支覆盖 [−√3, 2]。在 √3 处左端点也算一个解，在 2 处两支只共用一个峰顶。因此 √3 ≤ m < 2。点下方数值试试边界。']
]

export function setupTour(stage,lab,show){
 const panel=document.createElement('section')
 panel.className='trigTour'
 panel.setAttribute('aria-label','正弦例题分步讲解')
 const side=stage.closest('.freeGrid').querySelector('.freeTools')
 const wide=matchMedia('(min-width:981px)')
 const arrange=()=>wide.matches?side.prepend(panel):stage.after(panel)
 arrange()
 wide.addEventListener('change',arrange)
 panel.innerHTML='<div class="freeLine"><strong>从螺旋到正弦</strong><button data-run>连续讲解</button></div>'+
  '<p class="tourQuestion">已知 f(x) = A sin(ωx + φ)，A、ω 均为正，|φ| &lt; π/2。峰顶 M(π/12, 2) 右侧相邻的零点是 N(π/3, 0)。能还原这条曲线吗？</p>'+
  '<div class="tourSteps">'+chapters.map(([name],i)=>'<button data-chapter="'+i+'">'+(i+1)+' '+name+'</button>').join('')+'</div>'+
  '<output></output><div class="tourPoint"></div><div class="tourProof"><b></b><p></p></div>'+
  '<div class="tourCuts" hidden>'+['0','√3','1.86','2','3'].map((s,i)=>'<button data-cut="'+[5,7,8,9,10][i]+'">m='+s+'</button>').join('')+'</div>'
 const buttons=panel.querySelectorAll('[data-chapter]'),run=panel.querySelector('[data-run]')
 const cuts=panel.querySelector('.tourCuts'),proof=panel.querySelector('.tourProof')
 const output=panel.querySelector('output')
 const point=panel.querySelector('.tourPoint')
 let continuous=false,changing=false,chapter=-1,state,sample=-1
 function setRun(enabled){
  continuous=enabled
  run.textContent=enabled?'停止连讲':'连续讲解'
  run.setAttribute('aria-pressed',String(enabled))
 }
 function go(i,play=false,values=chapters[i][1]){
  setRun(play)
  changing=true
  try{show(values)}finally{changing=false}
 }
 buttons.forEach((b,i)=>b.onclick=()=>go(i))
 run.onclick=()=>continuous?setRun(false):go(0,true)
 for(const b of cuts.children)b.onclick=()=>go(7,false,[...chapters[7][1].slice(0,5),+b.dataset.cut])
 setRun(false)
 return {
  begin:()=>go(0),
  stop:()=>setRun(false),
  close:()=>wide.removeEventListener('change',arrange),
  frame(elapsed){
   if(!state?.A)return
   const time=Math.min(elapsed,state.duration)
   if(time===sample)return
   sample=time
   const x=state.end*time/state.duration,t=state.omega*x+state.phi
   const fmt=v=>String(Math.round(v*1000)/1000)
   const y=state.A*(state.cosine?Math.cos(t):Math.sin(t))
   point.textContent='动点　x ≈ '+fmt(x)+'　'+(state.cosine?'g':'f')+'(x) ≈ '+fmt(y)
  },
  advance(){
   if(!continuous)return
   if(chapter<0||chapter===chapters.length-1)setRun(false)
   else go(chapter+1,true)
  },
  update(values){
   if(!changing)setRun(false)
   chapter=chapters.findIndex(([,v])=>v.slice(0,5).every((n,i)=>n===values[i]))
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===chapter)))
   state=lab.measure(values);sample=-1
   const {A,roots,mode}=state,{headline,readings}=lab.solve(values)
   if(!A)point.textContent=''
   const m=lab.slots[5].options[values[5]]
   output.textContent=A?headline+(mode===4?'\nm = '+m+' · '+roots.length+' 个交点':'　T = '+readings[1][1]):headline
   proof.querySelector('b').textContent=chapters[chapter]?.[2]||'自由搭配'
   proof.querySelector('p').textContent=chapters[chapter]?.[3]||
    (A?'现在的值域是 '+readings[2][1]+'。保持区间不变，改一个条件再比较。点任一步可回到例题。':'选择振幅或点上方“圆周”，从第一步开始。')
   cuts.hidden=chapter!==7
   for(const b of cuts.children)b.setAttribute('aria-pressed',String(+b.dataset.cut===values[5]))
  }
 }
}
