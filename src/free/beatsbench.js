import * as T from 'three'
import {makeKit,texture} from '../primitives.js'
import {named,tau,workshop,batchFixed} from '../instrument-parts.js'
import {setupListening} from './beat-listening.js'

const frequencies=[96,98,99,100,101,102,103,104,106,108]
const amplitudes=[0,.25,.5,.75,1]
const degrees=[0,45,90,135,180,225,270,315]
const slots=[
 ...['甲','乙'].map(ch=>({name:ch+'频率',options:frequencies.map(f=>f+' Hz')})),
 ...['甲','乙'].map(ch=>({name:ch+'振幅',options:amplitudes.map(a=>a?String(a):'0 · 关')})),
 ...['甲','乙'].map(ch=>({name:ch+'初相',options:degrees.map(d=>d+'°')}))
]
const clockScale=.05,windowSeconds=.05
const clean=n=>Math.abs(n)<1e-12?0:n
const show=n=>String(+n.toFixed(4))

// The scope and the optional audio player share sine phase in radians.
// Muting a channel preserves the generator's frequency and phase settings.
export function tones(values){
 return [0,1].map(i=>({
  frequency:frequencies[values[i]],amplitude:amplitudes[values[i+2]],phase:degrees[values[i+4]]*tau/360
 }))
}

export function beats(values){
 const [a,b]=tones(values)
 const diff=b.frequency-a.frequency,offset=b.phase-a.phase
 const beat=a.amplitude&&b.amplitude?Math.abs(diff):0
 const period=beat?1/beat:null
 // The half-angle form retains precision at the deep nulls of equal tones.
 const envelope=t=>clean(Math.hypot(a.amplitude-b.amplitude,
  2*Math.sqrt(a.amplitude*b.amplitude)*Math.cos((tau*diff*t+offset)/2)))
 const high=beat?a.amplitude+b.amplitude:envelope(0)
 const low=beat?Math.abs(a.amplitude-b.amplitude):high
 const wave=(ch,t)=>clean(ch.amplitude*Math.sin(tau*ch.frequency*t+ch.phase))
 function sample(t){
  const x=wave(a,t),y=wave(b,t)
  return {a:x,b:y,sum:clean(x+y),envelope:envelope(t)}
 }
 return {a,b,beat,period,high,low,sample,envelope}
}

function solve(values){
 const {a,b,beat,period,low,high,envelope}=beats(values)
 const readings=[['拍频',beat?beat+' Hz':'—'],['拍周期',beat?show(period)+' s':'—'],
  ['包络峰值',show(high)],['包络谷值',show(low)]]
 let headline,detail
 if(!a.amplitude&&!b.amplitude){
  headline='两路都已关闭'
  detail='把甲或乙的振幅调离零，观察单独一条声波。再打开另一路，比较合波与两条输入。'
 }else if(!a.amplitude||!b.amplitude){
  headline='只有'+(a.amplitude?'甲':'乙')+'通道在振动'
  detail='合波与开着的通道相同，包络恒为 '+show(high)+'。关闭的通道即使改变频率也不产生拍。'
 }else if(!beat){
  headline=high?'同频叠加，包络恒为 '+show(high):'同频等幅反相，合波处处为零'
  detail='两路的相位差不随时间改变。改变其中一路的初相可以改变合振幅，保持同频就不会出现周期性的强弱起伏。'
 }else{
  headline='每秒 '+beat+' 拍'
  detail='相位差每 '+show(period)+' s 变化一整圈。起始包络为 '+show(envelope(0))+'，'+
   (low?'两路振幅不等，最弱时仍有 '+show(low)+'。':'两路等幅，反相时能完全相消。')+
   '白线过零只说明瞬时和为零。'
 }
 return {readings,headline,detail}
}

export const lab={
 title:'双音拍频台',
 intro:'甲为黄线，乙为青线，白线是两路之和，粉线给出包络。拖动下方手柄改变乙频率，点旋钮换档。暂停后对照左端三个圆点和底部游标。',
 rule:'每路按 A sin(2πft＋φ) 振动，合波等于两路瞬时值之和。以乙减甲得到相位差 Δ＝2π(f乙−f甲)t＋φ乙−φ甲。包络 E＝√(A甲²＋A乙²＋2A甲A乙 cosΔ)。两路振幅都非零且频率不同时，相位差每转一圈出现一次包络峰，拍频为 |f乙−f甲|，峰谷分别为两振幅之和与差的绝对值。',
 limit:'同一测点的理想正弦信号线性叠加，振幅为相对值，不表示听感响度。演示用 20 秒走完模拟的 1 秒。上三行从当前时刻向右看 50 ms，合波的粉线为 ±E。底行固定显示 0 到 1 s 的 E，若首尾同时为峰，数拍时只计一端。无拍时不列拍频与拍周期。',
 source:['伊利诺伊大学厄巴纳－香槟分校 PHYS 406 · 双音的线性叠加、相位差与拍频','https://courses.physics.illinois.edu/phys406/sp2017/Lecture_Notes/P406POM_Lecture_Notes/Beats_Phenomenon.pdf#page=1'],
 slots,clockScale,tones,solve,create,setupListening,
 presets:[
  {name:'每秒四拍',values:[3,7,4,4,0,0]},
  {name:'慢拍',values:[3,4,4,4,0,0]},
  {name:'谷底不为零',values:[3,7,4,2,0,0]},
  {name:'乙超前四分之一周',values:[3,7,4,4,0,2]},
  {name:'同频相消',values:[3,3,4,4,0,4]},
  {name:'空台',values:[0,0,0,0,0,0]}
 ]
}

const amber='#ffd25a',aqua='#55f1df',ivory='#f1fbff',rose='#ff7498'
const front=.798,screenZ=.884
function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

function cabinet(k,p){
 const {group,soft,box,cyl,text,pack,mat,silver,rubber,steel,chrome}=k
 const chassis=named(group(),'双音示波器')
 named(soft([8.2,4.88,1.75],p.shell,[0,0,-.175],chassis,.136),'机壳')
 named(soft([8.05,4.74,.098],silver,[0,0,.749],chassis,.046),'前面板')
 const handle=named(group([0,2.44,-.17],chassis),'提手')
 for(const sign of [-1,1]){
  const side=named(group([sign*4.21,0,-.145],chassis),sign<0?'左护套':'右护套')
  soft([.22,4.9,1.9],rubber,[0,0,0],side,.094)
  soft([.022,4.4,1.42],p.shell,[sign*.121,0,0],side,.01)
  for(let j=-8;j<=8;j++)box([.018,.073,1.12],p.vent,[sign*.141,j*.216,0],side)
  pack(side)
  // Keep both mounting plates inside the flat underside between the fillets.
  for(const z of [-.715,.365]){
   const foot=named(group([sign*3.34,-2.44,z],chassis),'机脚')
   soft([.788,.052,.388],steel,[0,-.026,0],foot,.025)
   soft([.763,.146,.367],rubber,[0,-.125,0],foot,.043)
   for(let j=-2;j<=2;j++)box([.098,.012,.253],p.vent,[j*.129,-.204,0],foot)
   pack(foot)
  }
  for(let j=0;j<10;j++)box([.066,.012,1.15],p.vent,[sign*(2.16+j*.155),2.446,-.175],chassis)
  soft([.392,.054,.466],p.dark,[sign*1.36,.027,0],handle,.024)
  soft([.274,.204,.287],chrome,[sign*1.36,.156,0],handle,.039)
  soft([.348,.167,.32],p.dark,[sign*1.36,.3415,0],handle,.053)
 }
 soft([2.372,.167,.302],rubber,[0,.3415,0],handle,.059)
 for(let j=-5;j<=5;j++)box([.04,.009,.154],p.dark,[j*.18,.4295,0],handle)
 pack(handle)
 // Ports, socket liners and pins sit on concentric, non-overlapping shells.
 const back=named(group([0,0,-1.05],chassis),'后面板')
 back.rotation.y=Math.PI
 soft([7.77,4.38,.068],p.dark,[0,0,.034],back,.032)
 const portBank=named(group([-2.85,-1.075,.068],back),'信号接口')
 soft([1.45,1.45,.06],silver,[0,0,.03],portBank,.027)
 for(const i of [0,1]){
  const port=control(named(group([i?.343:-.343,0,.06],portBank),'输入'+i),i)
  cyl('z',.292,.046,p.vent,[0,0,.023],port,.292,6)
  k.sleeve('z',.176,.238,.204,chrome,[0,0,.148],port)
  k.sleeve('z',.065,.17,.186,p.signal[i],[0,0,.139],port)
  cyl('z',.046,.175,k.gold,[0,0,.1335],port)
  text(i?'乙':'甲',.37,.255,[0,.48,.004],port,'#17384d')
 }
 text('信号输入',1.1,.215,[0,-.478,.065],portBank,'#17384d')
 for(let j=0;j<8;j++){
  for(const x of [-2.45,0,2.45])box([2.062,.073,.02],p.vent,[x,.333+j*.192,.078],back)
 }
 soft([3.3,1.45,.051],p.shell,[.423,-1.075,.0935],back,.024)
 text('双通道示波器',2.57,.377,[.423,-.73,.124],back)
 text('96 – 108 Hz',2.12,.28,[.423,-1.124,.124],back,aqua)
 text('甲  ＋  乙',2.04,.255,[.423,-1.491,.124],back,amber)
 const socket=group([2.956,-1.075,.068],back)
 soft([1.108,1.45,.113],rubber,[0,0,.0565],socket,.049)
 k.sleeve('z',.185,.284,.105,steel,[0,.134,.1655],socket)
 cyl('z',.067,.089,chrome,[0,.134,.1575],socket)
 text('DC  12 V',.922,.2,[0,-.424,.119],socket)
 for(const x of [-3.696,3.696])for(const y of [-1.964,1.964]){
  cyl('z',.082,.017,chrome,[x,y,.0765],back)
  cyl('z',.04,.004,p.vent,[x,y,.087],back,.04,6)
 }
 pack(back);pack(chassis)
 // Preserve the chassis and foot plates as individual bearing surfaces.
 return chassis.children.filter(o=>o.name!=='机壳'&&o.name!=='机脚')
}

function rotaryBank(k,p,values){
 const {group,box,soft,cyl,text,pack,silver,steel}=k
 const panel=named(group([2.927,.374,front]),'信号源')
 soft([2.107,3.73,.086],p.dark,[0,0,.043],panel,.039)
 for(const [i,{name,options}] of slots.entries()){
  const col=i%2,row=Math.floor(i/2),index=values[i],count=options.length
  const dial=control(named(group([col?.51:-.51,1.129-row*1.202,.086],panel),name),i,(index+1)%count)
  const tint=col?aqua:amber,glow=p.signal[col]
  const theta=j=>(j/(count-1)-.5)*Math.PI*1.5
  const point=(r,j,z)=>[r*Math.sin(theta(j)),r*Math.cos(theta(j)),z]
  const label=(col?'乙':'甲')+['  Hz','振幅','初相'][row]
  text(label,.891,.242,[0,.526,.006],dial,tint)
  cyl('z',.425,.032,p.vent,[0,0,.016],dial)
  for(let j=0;j<count;j++){
   const tick=box([.02,.052,.008],index===j?glow:silver,point(.379,j,.036),dial)
   tick.rotation.z=-theta(j)
  }
  cyl('z',.321,.062,steel,[0,0,.063],dial,.304)
  cyl('z',.296,.085,p.shell,[0,0,.1365],dial,.275)
  cyl('z',.272,.025,glow,[0,0,.1915],dial)
  cyl('z',.244,.016,p.dark,[0,0,.212],dial)
  const dot=named(cyl('z',.028,.013,glow,point(.207,index,.2265),dial),'指示点'+i)
  dot.userData.index=index
  const value=row===0?frequencies[index]:row===1?amplitudes[index]:degrees[index]+'°'
  text(String(value),.316,.154,[0,0,.226],dial,ivory)
  dial.userData.label=options[index]
  pack(dial)
 }
 for(const x of [-.946,.946])for(const y of [-1.755,1.755]){
  cyl('z',.045,.014,steel,[x,y,.093],panel)
  box([.046,.01,.004],p.vent,[x,y,.102],panel)
 }
 pack(panel)
 return panel
}

function slider(k,p,index){
 const {group,box,soft,text,steel,pack}=k
 const rail=control(named(group([0,-1.864,front]),'乙频率滑轨'),1)
 named(soft([7.93,.71,.066],p.dark,[0,-.043,.033],rail,.031),'滑轨底板')
 soft([1.35,.517,.021],p.vent,[-3.163,-.04,.0765],rail,.01)
 text('乙频率',.98,.206,[-3.163,.081,.094],rail,aqua)
 text(frequencies[index]+' Hz',1.16,.251,[-3.163,-.146,.094],rail,ivory)
 const at=i=>-2.103+i*.633
 named(box([6.062,.132,.038],p.vent,[.7455,.077,.085],rail),'槽')
 named(box([5.996,.048,.029],steel,[.7455,.077,.1185],rail),'轨')
 for(const [i,f] of frequencies.entries()){
  const mark=control(named(group([at(i),-.226,.066],rail),'乙频档'+i),1,i)
  soft([.574,.266,.022],index===i?p.signal[1]:p.shell,[0,0,.011],mark,.01)
  text(String(f),.51,.219,[0,0,.026],mark,index===i?'#12293c':ivory)
 }
 // The recessed thumb pad was hidden by the display in plan view. Keep
 // the carriage on the rail and bring the grip out past both dial banks.
 const grip=.61
 const handle=control(named(group([at(index),.077,grip],rail),'调频手柄'),1)
 handle.userData.slide=true
 // Both ends of the spindle sit on flats, clear of the rounded edges.
 named(soft([.344,.224,.064],k.silver,[0,0,.165-grip],handle,.026),'调频滑座')
 named(k.cyl('z',.082,.276,steel,[0,0,.335-grip],handle,.063,24),'手柄支柱')
 named(k.cyl('z',.099,.042,p.dark,[0,0,.494-grip],handle,.09,24),'手柄套环')
 named(soft([.409,.292,.19],p.signal[1],[0,.006,0],handle,.048),'调频握块')
 for(const x of [-.097,0,.097]){
  box([.027,.176,.012],p.dark,[x,.006,.101],handle)
  box([.024,.009,.08],p.dark,[x,.1565,0],handle)
 }
 pack(handle)
 rail.updateWorldMatrix(true,false)
 const stops=frequencies.map((_,i)=>new T.Vector3(at(i),.077,grip).applyMatrix4(rail.matrixWorld))
 pack(rail)
 return {rail,stops}
}

const screenWidth=5.53,screenHeight=3.52
const left=-1.864,right=2.556,span=right-left
const yA=1.181,yB=.562,ySum=-.336,base=-1.492,gain=.245
const colors=[amber,aqua,ivory,rose]
const labels=['甲','乙','和','包络']
const rows=[yA,yB,ySum,-1.215]

function grid(c,w,h){
 c.scale(w/screenWidth,h/screenHeight)
 c.translate(screenWidth/2,screenHeight/2)
 c.fillStyle='#071b32';c.fillRect(-screenWidth/2,-screenHeight/2,screenWidth,screenHeight)
 function line(x,y,X,Y,color,width=.009){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath()
  c.moveTo(x,-y);c.lineTo(X,-Y);c.stroke()
 }
 function text(str,x,y,color,size){
  c.fillStyle=color;c.font='bold '+size+'px sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  c.fillText(str,x,-y)
 }
 c.fillStyle='#0e2b44';c.fillRect(-2.742,-1.48,.773,3.002)
 for(const [i,label] of labels.entries())text(label,-2.347,rows[i]+.119,colors[i],.202)
 for(const y of [.868,.244,-.898])line(-2.742,y,right,y,'#3b5b73',.013)
 for(let j=0;j<=40;j++){
  const x=left+j*span/40
  line(x,1.47,x,-.863,j%8?'#16344b':'#365569',j%8?.008:.012)
  if(j%8===0)text(j? '+'+j*1.25+(j===40?' ms':''):'0',j===40?x-.083:x,1.621,'#bcdbec',.161)
 }
 for(const [y,n] of [[yA,1],[yB,1],[ySum,2]]){
  for(let j=-n;j<=n;j++)line(left,y+j*gain,right,y+j*gain,j?'#203f54':'#658193',j?.01:.013)
 }
 for(let j=0;j<=20;j++){
  const x=left+span*j/20
  line(x,-.952,x,base,j%5?'#1b3a52':'#42647a')
  if(!(j%5))text(j===20?'1 s':String(j/20),x,-1.635,'#c6deef',.166)
 }
 for(let j=0;j<=2;j++)line(left,base+j*gain,right,base+j*gain,j?'#25475c':'#658193')
 line(left,1.468,left,-.86,'#dbeafd',.018)
}

// A narrow strip of digits changes each frame. The grid and its time
// scales stay on the static screen, including when playback is scrubbed.
function digits(k,scope){
 let draw
 const screen=k.face(.774,3,(g,w,h)=>{
  draw=point=>{
   g.clearRect(0,0,w,h)
   g.font='bold '+Math.floor(.056*h)+'px monospace'
   g.textAlign='center';g.textBaseline='middle'
   const values=[point.a,point.b,point.sum,point.envelope]
   for(const [i,y] of rows.entries()){
    const v=+values[i].toFixed(2)
    g.fillStyle=colors[i]
    g.fillText(v.toFixed(2),w/2,(1.48-y+.128)*h/3,w*.96)
   }
  }
 },[-2.347,-.02,.006],scope,0,0,0,190)
 if(!screen)return ()=>{}
 screen.name='游标读数'
 screen.material.map.generateMipmaps=false
 screen.material.map.minFilter=T.LinearFilter
 return point=>{draw(point);screen.material.map.needsUpdate=true}
}

// Center the stroke on the sampled trace. Adjacent samples define the
// tangent, so steep segments and nearly flat ones have equal ink width.
function trace(k,parent,name,pigment,z,count,width){
 const geo=new T.BufferGeometry(),ids=[]
 const p=new T.BufferAttribute(new Float32Array(6*(count+1)),3)
 p.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<count;i++){
  const j=2*i
  ids.push(j,j+1,j+2,j+2,j+1,j+3)
 }
 geo.setAttribute('position',p);geo.setIndex(ids)
 const band=named(k.mesh(geo,pigment,[0,0,z],parent),name)
 const ys=new Float64Array(count+1)
 const dx=span/count
 function paint(){
  for(let i=0;i<=count;i++){
   const first=Math.max(i-1,0),last=Math.min(i+1,count)
   const vx=(last-first)*dx,vy=ys[last]-ys[first]
   const r=.5*width/Math.hypot(vx,vy)
   const x=left+dx*i,y=ys[i]
   p.setXYZ(2*i,x-vy*r,y+vx*r,0)
   p.setXYZ(2*i+1,x+vy*r,y-vx*r,0)
  }
  p.needsUpdate=true
  geo.computeBoundingBox();geo.computeBoundingSphere()
 }
 return {ys,paint,band}
}

function oscilloscope(k,p,source){
 const {group,mesh,soft,basic,cyl}=k
 const frame=named(group([-1.08,.374,front]),'示波器屏框')
 named(soft([5.72,3.73,.086],p.dark,[0,0,.043],frame,.042),'屏幕底板')
 const scope=named(group([0,0,screenZ-front],frame),'波形显示')
 const bg=basic('#071b32')
 if(typeof document!=='undefined'){
  bg.color.set('#ffffff')
  bg.map=texture(1382,880,grid)
 }
 bg.toneMapped=false
 named(mesh(new T.PlaneGeometry(screenWidth,screenHeight),bg,[0,0,.002],scope),'示波刻度')
 const read=digits(k,scope),ink=p.signal
 const n=320
 const a=trace(k,scope,'甲波形',ink[0],.012,n,.034)
 const b=trace(k,scope,'乙波形',ink[1],.012,n,.034)
 const sum=trace(k,scope,'叠加波形',ink[2],.029,n,.031)
 const upper=trace(k,scope,'上包络',ink[3],.017,n,.022)
 const lower=trace(k,scope,'下包络',ink[3],.011,n,.022)
 const all=trace(k,scope,'一秒包络',ink[3],.014,800,.032)
 for(let j=0;j<=800;j++)all.ys[j]=base+gain*source.envelope(j/800)
 all.paint()
 const markers=[a,b,sum].map(({band},i)=>named(cyl('z',.049,.008,ink[i],[left,0,.042],scope,.049,24),band.name+'游标'))
 const cursor=named(k.box([.023,.56,.005],ink[2],[0,-1.22,.023],scope),'时间游标')
 const ring=named(group([0,0,.033],scope),'包络游标')
 cyl('z',.073,.006,ink[2],[0,0,0],ring,.073,24)
 cyl('z',.044,.005,ink[3],[0,0,.0055],ring,.044,24)
 return t=>{
  const now=source.sample(t)
  scope.userData.time=t
  scope.userData.sample=now
  read(now)
  for(let j=0;j<=n;j++){
   const {a:x,b:y,sum:s,envelope:e}=j?source.sample(t+j*windowSeconds/n):now
   a.ys[j]=yA+gain*x
   b.ys[j]=yB+gain*y
   sum.ys[j]=ySum+gain*s
   upper.ys[j]=ySum+gain*e
   lower.ys[j]=ySum-gain*e
  }
  for(const [i,curve] of [a,b,sum,upper,lower].entries()){
   curve.paint()
   if(i<3)markers[i].position.y=curve.ys[0]
  }
  cursor.position.x=ring.position.x=left+t*span
  ring.position.y=base+gain*now.envelope
 }
}

function create(values){
 const k=makeKit(),parts=workshop(k),{root}=k
 const paint={
  dark:k.mat('#122d43',1,.28,.34),shell:k.mat('#1b6076',1,.32,.34),
  vent:k.basic('#071627'),signal:colors.map(color=>{
   const m=k.basic(color);m.toneMapped=false;return m
  })
 }
 const source=beats(values)
 const casing=cabinet(parts,paint)
 const bank=rotaryBank(parts,paint,values)
 const {rail,stops}=slider(parts,paint,values[1])
 // The control positions are fixed for this setting. Exclude the scope
 // and its live traces from the combined geometry.
 batchFixed(root,[...casing,bank,rail],'机箱与控制台')
 const display=oscilloscope(parts,paint,source)
 const duration=source.a.amplitude||source.b.amplitude?1/clockScale:0
 let previous=-1
 function update(seconds){
  const t=T.MathUtils.clamp(seconds,0,duration)*clockScale
  if(t===previous)return
  previous=t;display(t)
 }
 update(0)
 return {root,duration,stops,update}
}
