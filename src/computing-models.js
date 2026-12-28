import * as T from 'three'
import {gold,mint,peach,ivory} from './primitives.js'
import {bitWeights,bitsOf,rgbCode,gates,output,contents,bubbleState,traversal,names,routes,work} from './computing.js'
const {cos,sin,PI}=Math,tau=PI*2
const navy='#193760',shell='#2c5585',base='#0a1838',ice='#7ddafa',lilac='#b396ff',yellow='#ffe68d',dim='#49658a',signal='#40f9bb'
const palette=[ice,lilac,peach,mint,gold]
const range=n=>Array.from({length:n},(_,i)=>i)
const midpoint=(a,b,t)=>a.map((f,i)=>f+(b[i]-f)*t)
const led=(k,c,amount=.22)=>{
 const m=k.mat(c,1,.23,.25)
 m.emissive.set(c);m.emissiveIntensity=amount
 return m
}
// Seven-segment meshes, so the numbers remain attached to their 3D objects
// when camera labels are turned off. Letter glyphs use their own strokes.
const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const bars={a:[0,.5,.46,.08],b:[.24,.25,.08,.44],c:[.24,-.25,.08,.44],d:[0,-.5,.46,.08],
 e:[-.24,-.25,.08,.44],f:[-.24,.25,.08,.44],g:[0,0,.46,.08]}
const stations={
 A:[[-.35,-.5],[0,.5],[.35,-.5],null,[-.21,-.1],[.21,-.1]],
 B:[[-.26,-.5],[-.26,.5],[.15,.5],[.29,.36],[.29,.15],[.13,0],[-.26,0],null,[.13,0],[.29,-.15],[.29,-.36],[.15,-.5],[-.26,-.5]],
 C:[[.27,.36],[.13,.5],[-.15,.5],[-.29,.36],[-.29,-.36],[-.15,-.5],[.13,-.5],[.27,-.36]],
 D:[[-.25,-.5],[-.25,.5],[.04,.5],[.29,.24],[.29,-.24],[.04,-.5],[-.25,-.5]]
}
function write(k,parent,value,pos,size,color=ivory){
 const group=k.group(pos,parent),m=k.basic(color)
 group.name='glyph-'+value
 group.scale.setScalar(size)
 if(stations[value]){
  let previous
  for(const pt of stations[value]){
   const a=pt&&[...pt,0]
   if(previous&&a)k.rod(previous,a,.056,m,group)
   previous=a
  }
 }else{
  const text=String(value)
  for(const [i,n] of [...text].entries())for(const name of digits[+n]){
   const [x,y,w,h]=bars[name]
   k.box([w,h,.05],m,[x+(i-(text.length-1)/2)*.75,y,0],group)
  }
 }
 return group
}
function plinth(k,x,y,w,d=1.8,color=ice){
 const g=k.group([x,y,0])
 k.soft([w,.24,d],navy,[0,0,0],g,.085)
 k.soft([w-.14,.052,d-.14],shell,[0,.139,0],g)
 k.box([w-.24,.026,.035],k.basic(color),[0,-.017,d/2],g)
 for(const s of [-1,1])k.cyl(.054,.054,.032,k.basic(color),[s*(w/2-.18),.177,d/2-.19],g)
 return g
}
function pulse(k,parent,r,pos,c,phase=0){
 const ring=k.ring(r,.024,k.basic(c,.87),pos,parent)
 k.tick(t=>ring.scale.setScalar(1+.06*cos(t*tau*2+phase)))
 return ring
}
function movingLight(k,points,color,delay=0){
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
 k.tube(points,.044,led(k,color,.23))
 const dot=k.ball(.074,k.basic('#fff'),points[0])
 k.glow([0,0,0],color,.64,dot)
 k.tick(t=>dot.position.copy(curve.getPoint((t*2+delay)%1)))
}
function pixel(k,v,step){
 const channels=['#ff3657','#32f599','#337bff']
 const code=rgbCode(v)
 const display='#'+code.map(c=>c.toString(16).padStart(2,'0')).join('')
 k.view(step===1?.22:-.085,.22,1.03)
 plinth(k,-1.9,-1.56,3.64)
 for(const [i,a] of v.entries()){
  const x=-3+i*1.1,c=channels[i]
  const tower=k.bind(k.group([x,-.93,0]),i,(a+1)%4)
  tower.name='channel-'+i
  k.soft([.89,.75,.92],base,[0,-.07,0],tower,.095)
  write(k,tower,a,[0,-.075,.479],.39,c)
  for(let h=1;h<=3;h++){
   const lit=h<=a
   const tile=k.soft([.87,.59,.87],lit?led(k,c):navy,[0,.07+.67*h,0],tower,.09)
   tile.name=lit?'on':'off'
   k.box([.58,.043,.025],k.basic(lit?'#ffffff':dim),[0,.21,.435],tile)
   if(lit)k.glow([0,.06,.461],c,.54,tile)
  }
  k.soft([.88,.12,.91],k.basic(c),[0,2.48,0],tower,.05)
  const cable=[[x,1.54,0],[x,1.77,-.45],[.1,1.48-i*.2,-.88],[.62,.75-i*.35,-.42]]
  if(a)movingLight(k,cable,c,.3*i)
  else k.tube(cable,.034,dim)
 }
 const screen=k.group([1.82,0,0])
 k.soft([2.77,2.77,1.02],shell,[0,0,0],screen,.19)
 k.soft([2.57,2.57,.33],base,[0,0,.43],screen,.15)
 const panel=k.soft([2.33,2.33,.21],k.basic(display),[0,0,.55],screen,.125)
 panel.name='rgb-pixel'
 // Keep the encoded sRGB swatch independent of the scene exposure.
 panel.material.toneMapped=false
 for(const side of [-1,1])for(const top of [-1,1])k.ball(.036,k.basic(ice),[1.19*side,1.19*top,.592],screen)
 plinth(k,1.82,-1.56,3.1,1.86,display)
 k.label('RGB '+code.join(' · '),[1.85,.83,.71],ivory)
 k.label('点击灯柱调档',[-2.11,1.45,.47],mint)
 if(step===2)k.label('每个通道 2 位',[-2.9,-.86,.47],gold)
 k.tick(t=>{panel.position.z=.55+.022*sin(t*tau)})
}
function binary(k,[n],step){
 k.view(step===1?.16:-.09,.25,1.04)
 const bits=bitsOf(n)
 plinth(k,0,-1.29,7.1,2.05)
 for(const [i,w] of bitWeights.entries()){
  const on=bits[i],color=on?gold:ice
  const x=(i-2)*1.35
  const node=k.bind(k.group([x,0,0]),0,on?n-w:n+w)
  node.name='bit-'+w
  k.soft([1.14,.88,1.31],navy,[0,-.68,0],node,.125)
  k.soft([.88,.59,.05],base,[0,-.7,.658],node)
  write(k,node,w,[0,-.7,.695],.39,color)
  k.cyl(.53,.58,.145,shell,[0,-.195,0],node)
  for(const y of [-.08,.03])k.ring(.435,.048,k.basic(on?gold:dim),[0,y,0],node)
  k.cyl(.37,.41,.35,navy,[0,.1,0],node)
  const globe=k.ball(.556,k.mat(on?'#ffcd3d':'#6395c8',on?.28:.16,.25,.18),[0,.72,0],node)
  globe.name=on?'lit':'dark'
  k.cyl(.105,.13,.52,led(k,color),[0,.24,0],node)
  k.ball(.26,on?led(k,'#ffb431',1.05):navy,[0,.72,0],node)
  if(on)k.glow([0,.72,.13],gold,1.95,node)
  const ring=pulse(k,node,.55,[0,.72,0],on?yellow:dim,i)
  ring.rotation.x=0
  write(k,node,on,[0,.72,.6],.45,on?base:ice)
 }
 k.label(bits.join(' ')+'  →  '+n,[0,1.35,0],yellow)
 k.label(step===2?'只加亮灯的位权':'点击任意灯',[2.71,-.63,.72],ice)
}
function logic(k,[a,b,g],step){
 const out=output(a,b,g)
 k.view(step===2?-.19:.12,.19,1.03)
 for(const [i,val] of [a,b].entries()){
  const y=(1-i*2)*.97,c=val?signal:dim
  const button=k.bind(k.group([-2.78,y,.16]),i,1-val)
  button.name='input-'+i
  k.soft([1.53,1.25,.88],shell,[0,0,0],button,.18)
  k.soft([1.34,1,.16],base,[0,0,.45],button,.085)
  const disk=k.cyl(.407,.4,.22,led(k,c),[.206,0,.605],button)
  disk.rotation.x=PI/2
  write(k,button,i?'B':'A',[-.38,0,.572],.35,ice)
  write(k,button,val,[.205,0,.735],.45,val?base:ivory)
  const wire=[[-2.07,y,.1],[-1.55,y,.1],[-1.18,y*.48,.1],[-.81,y*.48,.1]]
  if(val)movingLight(k,wire,signal,i*.42)
  else k.tube(wire,.04,dim)
 }
 const chip=k.bind(k.group(),2,g%3+1)
 chip.name='gate-'+g
 k.soft([1.73,2.16,.91],navy,[0,0,0],chip,.17)
 k.soft([1.43,1.87,.17],base,[0,0,.466],chip,.1)
 for(const side of [-1,1])for(const i of range(7))
  k.box([.3,.11,.25],shell,[side*.93,i*.26-.78,0],chip)
 for(const i of [1,2,3]){
  const selected=g===i
  k.soft([1.18,.43,.12],selected?led(k,lilac):navy,[0,1.16-.58*i,.59],chip)
  write(k,chip,i,[0,1.16-.58*i,.668],.26,selected?base:ice)
 }
 const wire=[[.83,0,0],[1.56,0,0],[2.18,0,0]]
 if(out)movingLight(k,wire,signal,.36)
 else k.tube(wire,.052,dim)
 const disk=k.group([2.76,0,0])
 disk.name='output-'+out
 k.ball(.786,k.mat(out?mint:ice,.16),[0,0,0],disk)
 k.ball(.57,out?led(k,signal,.5):navy,[0,0,0],disk)
 if(out)k.glow([0,0,.56],mint,1.87,disk)
 const ring=pulse(k,disk,.805,[0,0,0],out?signal:dim)
 ring.rotation.x=0
 write(k,disk,out,[0,0,.79],.61,out?base:ice)
 k.label(gates[g-1]+'门 · 点击切换',[0,1.12,.06],lilac)
 k.label('输出 '+out,[2.79,.66,.12],out?signal:ice)
 if(step===0)k.label('点击输入',[-2.8,1.49,.43],mint)
}
function stack(k,[popped],step){
 k.view(step===1?.22:-.1,.18,1.04)
 const count=contents(popped).length
 const x=-2.1
 plinth(k,x,-1.57,2.31,1.94)
 plinth(k,1.43,-1.57,4.5,1.47,lilac)
 for(const dir of [-1,1]){
  k.rod([x+dir*.969,-1.39,-.45],[x+dir*.969,1.84,-.45],.064,shell)
  k.ball(.109,k.basic(ice),[x+dir*.969,1.84,-.45])
  k.rod([x+dir*.984,-1.36,.28],[x+dir*.984,1.72,.28],.017,k.basic(ice,.7))
 }
 for(let i=1;i<=5;i++){
  const here=i<=count,top=i===count
  const y=here?-1.088+.59*(i-1):-.965
  const g=k.group([here?x:1.43+(3-i)*.842,y,0])
  g.name=(here?'inside-':'removed-')+i
  k.soft([here?1.73:.73,here?.518:.764,here?1.29:.87],led(k,palette[i-1],.09),[0,0,0],g,.102)
  k.soft([here?.78:.49,here?.45:.61,.055],base,[0,0,here?.641:.426],g)
  write(k,g,i,[0,0,here?.684:.464],here?.31:.375,ivory)
  if(top){
   k.bind(g,0,popped+1)
   const halo=pulse(k,g,.8,[0,.296,0],yellow)
   halo.scale.z=.73
  }
  if(i===count+1)k.bind(g,0,popped-1)
 }
 if(count){
  const tip=k.arrow([x,-.57+.59*(count-1),0],[x,-.12+.59*(count-1),0],gold,.044)
  k.tick(t=>tip.position.y=.07*sin(t*tau*2))
 }
 // This arrow marks order, not another move in the operation history.
 k.arrow([-.45,-.21,0],[3.42,-.21,0],lilac,.022)
 const cue=k.ball(.067,k.basic(yellow),[-.45,-.21,0])
 k.tick(t=>cue.position.x=-.45+3.77*t)
 k.label(count?'栈顶 '+count+' · 点击取出':'空栈',[x,-1.09+.59*Math.max(0,count-1),.71],yellow)
 k.label('取出记录 · '+popped+' 块',[1.41,-.22,.07],lilac)
 if(popped&&step>1)k.label('点最后一块可回退',[1.43+(2-count)*.842,-.946,.49],ice)
}
function bubble(k,[n],step){
 const {row,next,fixed}=bubbleState(n)
 k.view(step===2?-.18:.156,.22,1.01)
 plinth(k,0,-1.66,7.41,1.98)
 for(const [i,num] of row.entries()){
  const focus=next!==null&&(i===next||i===next+1)
  const done=i>=row.length-fixed
  const x=(i-2)*1.42,c=focus?gold:done?signal:dim
  const g=k.group([x,-1.49,0]);g.name='tower-'+num
  if(focus)k.bind(g,0,n+1)
  k.soft([1.32,.19,1.48],led(k,c),[0,.103,0],g)
  for(let j=0;j<num;j++){
   const unit=k.soft([1.083,.511,1.15],led(k,palette[num-1],.13),[0,.5+j*.555,0],g,.083)
   unit.name='unit'
   k.box([.665,.032,.01],k.basic(whiteTint(palette[num-1])),[0,-.128,.578],unit)
  }
  k.soft([.74,.417,.075],base,[0,.5+(num-1)*.555,.582],g)
  write(k,g,num,[0,.5+(num-1)*.555,.628],.27,ivory)
 }
 if(next!==null){
  const x=(next-2)*1.42,y=1.995
  const brace=k.group([x,y,.05])
  k.rod([0,0,0],[1.42,0,0],.026,gold,brace)
  for(const dx of [0,1.42]) k.arrow([dx,0,0],[dx,-.34,0],gold,.029,brace)
  k.tick(t=>brace.position.y=y+.047*sin(t*tau*2))
  k.label(row[next]>row[next+1]?'下一次 · 交换':'下一次 · 不交换',[x+.7,y,0],gold)
 }else{
  const light=k.ball(.099,k.basic(signal),[-2.84,1.68,0])
  k.tick(t=>light.position.x=-2.84+5.68*t)
  k.label('全部排好',[0,1.57,0],signal)
 }
 k.label('比较 '+n+' 次',[0,-1.46,.84],ice)
}
function whiteTint(c){return new T.Color(c).lerp(new T.Color(0xffffff),.44)}
// Thick discs lie on an upright plane. Their faces are physical number plates.
function token(k,id,pos,c,r=.396){
 const g=k.group(pos);g.name='node-'+id
 const rear=k.cyl(r*1.15,r*1.07,.39,shell,[0,0,0],g)
 rear.rotation.x=PI/2
 const front=k.cyl(r,r,.178,base,[0,0,.233],g)
 front.rotation.x=PI/2
 const ring=k.ring(r,.048,k.basic(c),[0,0,.32],g)
 ring.rotation.x=0
 write(k,g,id,[0,0,.344],r*1.06,c)
 return g
}
function tree(k,[mode,j],step){
 k.view(step===1?-.17:.095,.125,1.02)
 const row=traversal(mode),selected=row[j-1]
 const pos=[null,[0,1.58,-.37],[-1.89,.04,-.06],[1.89,.04,-.06],[-2.98,-1.48,.4],[-.83,-1.48,.4],[.83,-1.48,.4],[2.98,-1.48,.4]]
 for(let i=2;i<=7;i++)k.rod(pos[i],pos[Math.floor(i/2)],.068,shell)
 for(let i=1;i<=7;i++){
  const rank=row.indexOf(i)+1,active=rank===j
  const node=token(k,i,pos[i],active?gold:rank<j?mint:'#95aed4',.42)
  k.bind(node,1,rank)
  if(active){
   const ring=pulse(k,node,.586,[0,0,.29],yellow)
   ring.rotation.x=0
  }
 }
 k.label(names[mode-1]+' · 第 '+j+' 个',pos[selected],gold)
 const next=row[j]??row[0]
 k.label(j<7?'下一站 '+next:'起点 '+next,pos[next],ice)
}
function shortest(k,[x,y],step){
 k.view(step===1?-.12:.1,.02,1.015)
 const pos={A:[-3.12,0,.14],B:[0,1.58,-.34],C:[0,-1.58,.22],D:[3.12,0,.14]}
 const {cost,best}=routes(x,y)
 const edges=[['AB',2],['BD',4],['AC',y,1,7],['CD',2],['BC',x,0,6]]
 for(const [edge,minutes,index,max] of edges){
  const [a,b]=[...edge].map(name=>pos[name])
  const pass=best.some(r=>r.includes(edge)),c=pass?signal:'#7f9dca'
  const g=k.group();g.name='edge-'+edge
  k.arrow(midpoint(a,b,.143),midpoint(a,b,.853),c,.051,g)
  if(pass){
   const dot=k.ball(.078,k.basic(whiteTint(signal)),a,g)
   k.tick(t=>dot.position.set(...midpoint(a,b,.14+.68*t)))
  }
  const label=token(k,minutes,midpoint(a,b,.48).map((v,i)=>i===2?v+.33:v),index===undefined?ivory:gold,.298)
  label.name='cost-'+edge
  if(index!==undefined)k.bind(label,index,minutes%max+1)
 }
 for(const [id,p] of Object.entries(pos))token(k,id,p,['A','D'].includes(id)?ivory:ice,.413)
 k.label('A · 出发',pos.A,ice)
 k.label('D · '+cost+' 分钟',pos.D,signal)
 if(step===0)k.label('点击金色数字改用时',[0,0,.31],yellow)
}
function growth(k,[n],step){
 k.view(step===1?.07:.34,step===1?.72:.477,.998)
 const counts=work(n),w=2.08,size=w/n
 for(const [i,count] of counts.entries()){
  const x=(i-1)*2.64,c=[gold,mint,lilac][i]
  plinth(k,x,-1.225,2.37,2.43,c)
  const geo=new T.BoxGeometry(size*.908,size*.908,size*.908)
  const blocks=new T.InstancedMesh(geo,k.mat('#ffffff',1,.17,.28),count)
  blocks.name='loop-'+(i+1)
  const m=new T.Matrix4()
  for(let j=0;j<count;j++){
   const col=j%n,row=Math.floor(j/n)%n,level=Math.floor(j/(n*n))
   m.makeTranslation(x+size*(col-(n-1)/2),-1.05+size*(level+.5),i?size*(row-(n-1)/2):0)
   blocks.setMatrixAt(j,m)
   blocks.setColorAt(j,new T.Color(c).multiplyScalar(.75+.24*((col+row+level)%2)))
  }
  geo.addEventListener('dispose',()=>blocks.dispose())
  k.root.add(blocks)
  const top=-1.05+(i===2?w:size)
  k.label(['n','n²','n³'][i]+' = '+count,[x,top+.16,0],c)
  // A scanning line illustrates the extent of one row, plane or volume.
  const scan=k.box(i?[w,.04,.046]:[.046,.04,size],k.basic(c),[x,top+.034,0])
  scan.userData.helper=true
  blocks.userData.assembly={name:['一层循环','两层循环','三层循环'][i],note:'每层都循环 '+n+' 次，最内层语句共执行 '+count+' 次。'}
  k.tick(t=>{
   scan.position[i?'z':'x']=(i?0:x)+w*(t-.5)
   scan.visible=step===i||step===3
  })
  k.bind(blocks,0,n===10?2:n+1)
 }
}
export const computingModels={pixel,binary,logic,stack,bubble,tree,shortest,growth}
