import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {makeKit,texture} from '../primitives.js'
import {batchRigidParts} from '../batches.js'

const frequencies=[0,1,2,3,4,5,6,7,8,9,10,12,14,16]
const peaks=[.1,.25,.5,.8,1,1.2],phases=[0,30,45,60,90,150,180,270]
const cutoffs=[0,3,5,7,10],rates=[8,12,16,20,24,32],depths=[0,2,3,4,6,8]
const slots=[
 {name:'正弦信号源',options:frequencies.map(f=>f?f+' Hz':'关')},
 {name:'峰值',options:peaks.map(v=>v+' V')},
 {name:'初相',options:phases.map(p=>p+'°')},
 {name:'前置低通',options:cutoffs.map(f=>f?f+' Hz':'旁路')},
 {name:'采样率',options:rates.map(f=>f+' 次/s')},
 {name:'量化',options:depths.map(b=>b?b+' 位':'不量化')}
]
export const lab={
 title:'采样与混叠',
 intro:'点旋钮换信号源和采样率。黄线是滤波前的信号，青虚线通过量化前的样本，红点是输出。暂停演示，核对白圈处的两项电压。',
 rule:'在 t=n/fₛ 处采集 A sin(2πft+φ)。每两个采样时刻之间多转整数圈，样本不变，所以 f 与 f−kfₛ 给出同一序列。取离 f 最近的整数倍 kfₛ，带内等效频率为 |f−kfₛ|。差为负时，等效波的相位反向变化。恰好在 fₛ/2 处，样本只有 (−1)ⁿA sin φ，不能由它单独确定幅度和初相。',
 limit:'理想低通保留不高于截止频率的成分，忽略过渡带、时延与时钟抖动。青线按已知单频输入计算，同一组红点也可能来自其他信号。每屏采集 [0, 1 s) 内的点，每点回放 0.4 s。B 位量化器把 ±1 V 量程等分成 2ᴮ 个区间，输出区间中点，内部分界归上档，超量程取最外档。最大误差只比较同一时刻量化前后的电压。',
 source:['麻省理工学院 · 奥本海姆《信号与系统》第 16 讲，采样与混叠','https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/8708ec068ebdea2c4ee2f38fad39fb83_MITRES_6_007S11_lec16.pdf'],
 slots,
 presets:[
  {name:'混叠慢波',values:[6,3,0,0,0,0]},
  {name:'密集采样',values:[2,3,1,0,4,0]},
  {name:'临界过零',values:[4,4,0,0,0,0]},
  {name:'前置滤波',values:[7,3,4,1,0,0]},
  {name:'两位量化',values:[2,3,0,0,2,1]},
  {name:'超量程',values:[2,5,4,0,3,3]}
 ],solve,create
}

const turn=2*Math.PI
const zero=v=>Math.abs(v)<1e-12?0:v
const volt=v=>Number(v.toFixed(4))+' V'
const span=values=>Math.max(...values)-Math.min(...values)
const labels=['带内等效频率','样本峰峰值','输出峰峰值','最大绝对误差']

// Mid-rise quantizer. Snap exact decision thresholds before flooring so
// roundoff in sin(nπ), in particular, cannot make the zero code alternate.
function quantize(v,step){
 if(!step)return v
 const p=v/step,nearest=Math.round(p)
 const bin=Math.abs(p-nearest)<1e-10?nearest:Math.floor(p)
 return Math.min(1-step/2,Math.max(-1+step/2,(bin+.5)*step))
}

export function sampling([source,peak,phase,filter,rate,depth]){
 const f=frequencies[source],A=peaks[peak],phi=phases[phase]*turn/360
 if(!f)return null
 const cutoff=cutoffs[filter],fs=rates[rate],bits=depths[depth],step=bits?2/2**bits:0
 const blocked=cutoff!==0&&f>cutoff
 const signed=f-Math.round(f/fs)*fs,fold=Math.abs(signed)
 const boundary=fold===fs/2
 const wave=(freq,t)=>zero(A*Math.sin(turn*freq*t+phi))
 const input=t=>wave(f,t)
 // At the Nyquist frequency the quadrature component is unobservable.
 // Choose the cosine matching the samples, not an arbitrary full-scale sine.
 const equivalent=t=>blocked?0:boundary?zero(input(0)*Math.cos(Math.PI*fs*t)):wave(signed,t)
 const points=Array.from({length:fs},(_,n)=>{
  const t=n/fs,v=blocked?0:input(t),out=quantize(v,step)
  return {n,t,v,out,error:zero(out-v)}
 })
 const samples=points.map(p=>p.v),outputs=points.map(p=>p.out)
 const silent=samples.every(v=>v===0),alias=silent?null:fold
 const overload=bits>0&&samples.some(v=>Math.abs(v)>1)
 const maxError=Math.max(...points.map(p=>Math.abs(p.error)))
 return {f,A,phi,cutoff,fs,bits,step,blocked,signed,fold,boundary,input,equivalent,points,
  silent,alias,overload,maxError,samplePP:zero(span(samples)),outputPP:zero(span(outputs))}
}

function solve(values){
 const q=sampling(values)
 if(!q)return {headline:'信号源已关',detail:'接通正弦信号源后开始采样。',readings:labels.map(s=>[s,'—'])}
 const {f,fs,blocked,boundary,alias,fold,silent,step,bits,overload}=q
 const headline=blocked?'低通滤除了输入':boundary?'位于奈奎斯特边界':!fold?'每次都采到同一相位':
  f>fs/2?'发生混叠，等效为 '+fold+' Hz':'输入低于奈奎斯特频率'
 let detail='每隔 '+Number((1000/fs).toFixed(3))+' ms 取一点，奈奎斯特频率为 '+fs/2+' Hz。'
 if(blocked)detail+=f+' Hz 高于截止频率 '+q.cutoff+' Hz。'
 else if(boundary)detail+='每次相差奇数个半周，只能看到初值交替变号。'
 else if(!fold)detail+='两次采样间恰好经过 '+f/fs+' 个整周期。'
 else if(q.signed<0)detail+='等效波的相位每秒倒退 '+fold+' 圈。'
 if(silent)detail+='量化前样本全零，没有可辨认的频率。'
 else if(!fold)detail+='采得直流 '+volt(q.points[0].v)+'。'
 else detail+='前两个样本依次为 '+volt(q.points[0].v)+'、'+volt(q.points[1].v)+'。'
 if(bits){
  detail+='量化间隔 '+step+' V。'
  if(q.points.some(p=>p.v===0))detail+='零电压归入正侧首档 '+volt(step/2)+'。'
  if(overload)detail+='样本超出 ±1 V，输出饱和。'
  detail+='背面灯列显示从零起算的二进制档号，最低位在下。'
 }
 const readings=[alias===null?'—':alias+' Hz',volt(q.samplePP),volt(q.outputPP),volt(q.maxError)]
 return {headline,detail,readings:labels.map((name,i)=>[name,readings[i]])}
}

const gold='#ffc251',mint='#4af6eb',coral='#ff7968',navy='#071e2c',ice='#d8edf8'
const plot={w:1400,h:482,left:94,right:1342,zero:248,unit:144}
const px=t=>plot.left+(plot.right-plot.left)*t,py=v=>plot.zero-plot.unit*v
function text(g,label,x,y,color,size,align='left'){
 g.fillStyle=color;g.textAlign=align;g.font='bold '+size+'px sans-serif'
 g.fillText(label,x,y)
}
function traces(g,q){
 const {w,h,left,right}=plot
 g.fillStyle=navy;g.fillRect(0,0,w,h)
 function line(x,y,X,Y,color,width=2){
  g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=width;g.stroke()
 }
 for(let i=0;i<=16;i++)line(px(i/16),65,px(i/16),431,i%4?'#17374a':'#385669')
 for(let i=-4;i<=4;i++)line(left,py(i/4),right,py(i/4),i?'#25475a':'#89a7bc',i?2:3)
 for(const y of [-1,0,1])text(g,y+' V',left-13,py(y)+11,ice,31,'right')
 for(let i=0;i<=4;i++)text(g,i/4+' s',px(i/4),470,ice,30,'center')
 if(!q){text(g,'等待信号源',w/2,196,ice,52,'center');return}
 text(g,'源信号  '+q.f+' Hz',left,46,gold,39)
 text(g,q.blocked?'低通已阻断':q.silent?'全零样本':'等效波  '+q.alias+' Hz',w/2,46,mint,39,'center')
 text(g,'输出点  '+q.fs+' 次/s',right,46,coral,39,'right')
 if(q.bits&&q.bits<=4){
  for(let v=-1+q.step/2;v<1;v+=q.step)line(left,py(v),right,py(v),'#673f49',2)
 }
 for(const p of q.points)line(px(p.t),py(0),px(p.t),py(p.out),'#b36d69',3)
 for(const input of [true,false]){
  g.beginPath();g.lineJoin='round';g.lineWidth=input?8:5
  g.strokeStyle=input?gold:mint
  g.setLineDash(input?[]:[16,9])
  const signal=input?q.input:q.equivalent
  for(let i=0;i<=1536;i++){
   const t=i/1536
   if(i)g.lineTo(px(t),py(signal(t)))
   else g.moveTo(px(0),py(signal(0)))
  }
  g.stroke()
 }
 g.setLineDash([])
 for(const {t,v,out} of q.points){
  const x=px(t),Y=py(out)
  line(x,py(v),x,Y,coral,6)
  g.beginPath();g.arc(x,Y,10,0,turn)
  g.fillStyle=coral;g.fill();g.strokeStyle=navy;g.lineWidth=2;g.stroke()
 }
}
function strip(g,p){
 g.fillStyle='#10384b';g.fillRect(0,0,1400,72)
 if(!p){text(g,'未采集',700,51,ice,42,'center');return}
 text(g,'n = '+p.n,32,51,ice,42)
 text(g,Number((p.t*1000).toFixed(2))+' ms',228,51,ice,42)
 text(g,'样本  '+volt(p.v),557,51,mint,42)
 text(g,'输出  '+volt(p.out),1002,51,coral,42)
}

function create(values){
 const q=sampling(values)
 const {root,group,mesh,mat,basic,soft,box,cyl}=makeKit()
 const shell=mat('#115774'),dark=mat('#10283a'),rubber=mat('#142333')
 const steel=mat('#b9d1db',1,.68,.24),ivory=mat('#d6e8eb'),graphite=mat('#355265',1,.58)
 const accents=[gold,gold,gold,mint,mint,coral]
 const lamp=basic(mint),off=mat('#376179'),inks=new Map([[mint,lamp],[gold,basic(gold)],[coral,basic(coral)]])
 function front(x,y,z,r,d,m,parent=root){
  const part=cyl(r,r,d,m,[x,y,z],parent)
  part.rotation.x=Math.PI/2
  return part
 }
 const plates=new Map()
 function display(name,parent,pos,w,h,W,H,paint){
  const m=basic(navy)
  let ctx
  if(typeof document!=='undefined'){
   m.color.set('#ffffff');m.toneMapped=false
   m.map=texture(W,H,g=>{ctx=g;paint(g)})
  }
  // Leave the calibrated face at its original depth. The rim reaches
  // the panel, with the dark margin wrapping around the four edges.
  const key=w+'x'+h
  if(!plates.has(key)){
   const plate=new T.BoxGeometry(w,h,.004).translate(0,0,-.002)
   const {normal,uv}=plate.attributes
   for(let i=0;i<uv.count;i++)if(normal.getZ(i)!==1)uv.setXY(i,.005,.995)
   plates.set(key,plate)
  }
  const face=mesh(plates.get(key),m,pos,parent)
  face.name=name
  return draw=>{if(ctx){draw(ctx);m.map.needsUpdate=true}}
 }
 // Die-cast shell with side guards, rubber feet and rear ventilation slots.
 soft([7.36,4.24,1.9],shell,[0,.045,-.31],root,.15).name='采样仪机身'
 soft([7.24,4.12,.12],ivory,[0,.045,.7],root,.054)
 soft([7.03,2.86,.08],dark,[0,.575,.8],root,.038)
 // Keep the topmost scale dots and the six legends on the flat face.
 soft([7.03,1.096,.08],graphite,[0,-1.431,.8],root,.038)
 // A slotted cover stands over a dark baffle. Both halves share the
 // same cut-outs; the rear pair leaves the code lamps unobstructed.
 function grille(height,width){
  const plate=new T.Shape([[-1.34,-height/2],[1.34,-height/2],[1.34,height/2],[-1.34,height/2]]
   .map(p=>new T.Vector2(...p)))
  const w=width/2,h=height/2-.087
  for(let i=0;i<12;i++){
   const x=.222*(i-5.5)
   plate.holes.push(new T.Path([[-w,-h+.028],[-w,h-.028],[0,h],[w,h-.028],[w,-h+.028],[0,-h]]
    .map(([dx,y])=>new T.Vector2(x+dx,y))))
  }
  return new T.ExtrudeGeometry(plate,{depth:.039,bevelEnabled:false})
 }
 const lid=grille(1.334,.098).rotateX(-Math.PI/2)
 const rear=grille(1.834,.104).rotateY(Math.PI)
 const feet=new T.InstancedMesh(new RoundedBoxGeometry(.75,.22,.51,2,.061),rubber,4)
 const matrix=new T.Matrix4()
 let foot=0
 root.add(feet)
 for(const s of [-1,1]){
  soft([.235,4.12,1.91],rubber,[s*3.7975,.045,-.26],root,.1)
  soft([.025,3.55,.37],graphite,[s*3.9275,.045,-.24],root,.012)
  for(const z of [-.84,.22])feet.setMatrixAt(foot++,matrix.makeTranslation(s*2.88,-2.185,z))
  for(const y of [-1.71,1.8]){
   front(s*3.25,y,-1.275,.079,.03,steel)
   box([.099,.019,.006],dark,[s*3.25,y,-1.293])
  }
  const x=s*1.911
  box([2.68,.006,1.334],dark,[x,2.168,-.33])
  mesh(lid,graphite,[x,2.171,-.33])
  box([2.68,1.834,.006],rubber,[x,.61,-1.263])
  mesh(rear,graphite,[x,.61,-1.266])
 }
 const grip=new T.CylinderGeometry(.281,.281,.172,72)
 const pos=grip.attributes.position
 for(let i=0;i<pos.count;i++){
  const phase=Math.round(72*Math.atan2(pos.getX(i),pos.getZ(i))/turn)
  if(phase%3===0)pos.setXYZ(i,.947*pos.getX(i),pos.getY(i),.947*pos.getZ(i))
 }
 grip.computeVertexNormals()
 grip.rotateX(Math.PI/2)
 for(let i=0;i<6;i++){
  const knob=group([(i-2.5)*1.145,-1.338,.84])
  knob.userData.slot=i;knob.name=slots[i].name+'旋钮'
  const ink=inks.get(accents[i]),count=slots[i].options.length
  front(0,0,.031,.351,.062,rubber,knob)
  front(0,0,.078,.307,.032,ink,knob)
  mesh(grip,steel,[0,0,.18],knob)
  front(0,0,.285,.245,.038,dark,knob)
  for(let k=0;k<count;k++){
   const a=(k/(count-1)-.5)*Math.PI*1.38
   const x=Math.sin(a),y=Math.cos(a)
   front(.386*x,.386*y,.011,.017,.022,k===values[i]?ink:ivory,knob)
   if(k===values[i]){
    const indicator=box([.043,.172,.011],ink,[.126*x,.126*y,.3095],knob)
    indicator.rotation.z=-a
   }
  }
  const title=['信号源','峰值','初相','低通','采样率','量化'][i]
  display(title,knob,[0,-.49,.004],1.047,.214,310,64,g=>{
   g.fillStyle=navy;g.fillRect(0,0,310,64)
   text(g,title,155,50,accents[i],51,'center')
  })
 }
 // Only views that draw the instrument need the instance buffers. Build
 // these once at first draw, keeping the individual knobs for picking.
 // Neither the moving cursor nor the switched rear lamps are rigid parts.
 let hardware=root.children.slice()
 function flush(){
  if(!hardware)return
  batchRigidParts({root},{traverse:visit=>hardware.forEach(o=>o.traverse(visit))})
  hardware=null
 }
 const screen=group([0,.746,.844])
 screen.name='采样屏';screen.userData.slot=4
 const w=6.86,h=2.36
 display('波形',screen,[0,0,0],w,h,plot.w,plot.h,g=>traces(g,q))
 const refresh=display('逐点读数',screen,[0,-1.36,0],w,.341,1400,72,g=>strip(g,q?.points[0]))
 // Rear ADC LEDs display the unsigned bin index, least significant bit below.
 const lens=new T.LatheGeometry([[0,0],[.071,0],[.071,.017],[.058,.024],
  [.058,.055],[.043,.072],[.023,.081],[0,.084]].map(p=>new T.Vector2(...p)),24)
 lens.rotateX(-Math.PI/2)
 const marks=new T.InstancedMesh(new T.BoxGeometry(1,.024,.016),ivory,8)
 root.add(marks)
 const lights=Array.from({length:8},(_,i)=>{
  const y=1.766-i*.38
  const led=mesh(lens,off,[0,y,-1.26])
  const w=i%4===3?.238:.116
  marks.setMatrixAt(i,matrix.makeScale(w,1,1).setPosition(.127+w/2,y,-1.268))
  led.name='量化码位'+(7-i)
  return led
 })
 if(!q)return {root,duration:0,update(){},flush}
 const mark=mesh(new T.RingGeometry(.062,.082,48),basic('#ffffff'),[0,0,.012],screen)
 mark.name='输出光圈'
 // Stop on either side of the output ring so the vertical line never
 // washes out the red sample. At full scale one side may leave the grid.
 const guide=new T.InstancedMesh(new T.BoxGeometry(.014,1,.004),basic('#ffffff',.65),2)
 guide.position.set(0,h*(.5-plot.zero/plot.h),.005)
 guide.instanceMatrix.setUsage(T.DynamicDrawUsage)
 screen.add(guide)
 guide.name='采样时刻'
 let last=-1
 function update(elapsed){
  const n=Math.floor(elapsed/.4+1e-9)%q.fs
  if(last===n)return
  const p=q.points[n]
  guide.position.x=w*(px(p.t)/plot.w-.5)
  mark.position.set(guide.position.x,h*(.5-py(p.out)/plot.h),.012)
  guide.count=0
  for(const side of [-1,1]){
   const edge=mark.position.y-guide.position.y+side*.092,end=side*h*183/plot.h
   const length=side*(end-edge)
   if(length>0)guide.setMatrixAt(guide.count++,matrix.makeScale(1,length,1).setPosition(0,(edge+end)/2,0))
  }
  guide.instanceMatrix.needsUpdate=true
  guide.boundingSphere=guide.boundingBox=null
  if(last>=0||n!==0)refresh(g=>strip(g,p))
  const code=q.bits?(p.out+1)/q.step-.5:0
  lights.forEach((m,i)=>{m.material=(code>>(7-i))&1?lamp:off})
  last=n
 }
 update(0)
 return {root,duration:Infinity,update,flush}
}
