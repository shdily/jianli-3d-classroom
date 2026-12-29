import * as T from 'three'
import {makeKit} from '../primitives.js'
import {batchFixed,named,workshop} from '../instrument-parts.js'

// Use centimetres for exact comparisons at the two detection thresholds.
const media=['未接通','空气','水','氦气'],speeds=[0,340,1500,1000]
const ranges=[85,170,255,340,425,510,595,680],gaps=[0,34,85,170,255,340]
const widths=[1,2,5,10,15,20],delays=[0,1,3,5,10]
const unit=(x,u)=>Math.round(x*1000)/1000+' '+u
const metres=x=>unit(x/100,'m'),ms=x=>unit(x,'ms')
const slots=[
 {name:'传播介质',options:media.map((m,i)=>i?m+' '+speeds[i]+' m/s':m)},
 {name:'近靶距离',options:ranges.map(metres)},
 {name:'发射脉宽',options:widths.map(ms)},
 {name:'恢复时间',options:delays.map(ms)},
 {name:'两靶间距',options:gaps.map(x=>x?metres(x):'仅一靶')}
]
function measure([m,d,w,r,g]){
 const c=speeds[m],near=ranges[d],gap=gaps[g],width=widths[w],delay=delays[r]
 const gate=width+delay,blind=c*gate/20,resolution=c*width/20
 const targets=gap?[near,near+gap]:[near]
 const starts=targets.map(x=>c?20*x/c:0)
 const overlap=gap>0&&gap<resolution
 const found=targets.map((x,i)=>!!c&&x>=blind&&(!i||!overlap))
 const end=Math.max(starts.at(-1)+width,gate)
 const span=end<=5?5:10*Math.ceil(end/10)
 return {c,near,gap,width,delay,gate,blind,resolution,targets,starts,overlap,found,span}
}
function solve(values){
 const {c,gap,gate,blind,resolution,targets,starts,found,overlap}=measure(values)
 const hits=targets.filter((_,i)=>found[i]).map(metres)
 const readings=[['近靶往返',c?ms(starts[0]):'—'],['远靶往返',c&&gap?ms(starts[1]):'—'],
  ['盲区边界',c?metres(blind):'—'],['测得距离',c?hits.join('、')||'未测得':'—']]
 if(!c)return {readings,headline:'探头未接通',detail:'选一种传播介质接通探头，拖动手柄调节近靶距离。选择非零间距可加装远靶。'}
 const headline=!gap?(found[0]?'测到近靶':'近靶落在盲区'):
  overlap?(found[0]?'回波重叠，只认出近靶':'回波重叠，首个前沿被屏蔽'):
  found[0]?'分辨出两个目标':found[1]?'近靶在盲区，只测到远靶':'两靶都在盲区'
 const detail='发射开始后 '+ms(gate)+' 开启接收。脉冲列长 '+metres(2*resolution)+
  '，两靶至少相隔 '+metres(resolution)+' 才能分开回波。'+
  (gap?'远靶在 '+metres(targets[1])+' 处，两回波前沿相隔 '+ms(20*gap/c)+'。':'只装了近靶。')
 return {readings,headline,detail}
}
export const lab={
 title:'回声测距',
 intro:'拖动橙色手柄移动近靶。青色脉冲从左端发出，金色和粉色回波分别从近靶和远靶返回。上方示波屏分行显示理论包络，红色阴影内暂停接收，白点标记认出的回波前沿。下方米尺的红条标出盲区，最长画到尺末。',
 rule:'从发射开始到回波前沿返回，声音走了两倍的靶距。用秒计时，距离＝声速×往返时间÷2。脉宽加恢复时间决定接收开启时刻，早于此刻的前沿会漏掉。两回波前沿相隔至少一个脉宽才分开，否则只检查首个前沿。',
 limit:'声速取近似值，介质均匀，收发同处。近靶可透声，只画各靶的一次回波，忽略衰减、多次反射和噪声。去返路径错开显示，接收器按前沿判读。往返时间是理论值，未必能测得。示波横轴按毫秒自动换挡，动画慢放，判定用未舍入的数值。',
 source:['OpenStax《大学物理》17.7 超声波与回波测距','https://pressbooks.bccampus.ca/collegephysics/chapter/ultrasound/'],
 slots,presets:[
  {name:'双靶回声',values:[1,3,2,1,3]},
  {name:'拉远两靶',values:[1,7,2,1,3]},
  {name:'回波重叠',values:[1,3,2,1,1]},
  {name:'只见远靶',values:[2,3,1,2,3]},
  {name:'近靶临界',values:[1,0,2,0,0]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const front=1.10,deck=-1.31,axis=-.33,origin=-3.25,scale=.00655
const X=cm=>origin+cm*scale
function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

function makeConsole(p,paint,values){
 const {group,soft,box,cyl,steel,chrome,rubber,bolt,text,pack}=p
 const {navy,rim,ink,ice,cyan,orange,pink,red}=paint
 const base=named(group(),'仪器底座')
 soft([8.04,.96,2.44],navy,[0,deck-.48,front-1.22],base,.08)
 soft([7.97,.055,2.37],rim,[0,deck+.0275,front-1.22],base,.024)
 for(const sign of [-1,1]){
  for(const z of [-1.02,.78]){
   cyl('y',.183,.044,steel,[sign*3.59,deck-.982,z],base)
   cyl('y',.169,.078,rubber,[sign*3.59,deck-1.043,z],base,.18)
  }
  for(const y of [-1.507,-2.067])bolt([sign*3.89,y,front+.006],base,.052)
  // Recess the grille between the two side rails. The eleven vent slots
  // share one box mesh instead of eleven fully rounded housings.
  for(let i=-5;i<=5;i++)box([.014,.525,.062],ink,[sign*4.027,-1.79,i*.157-.12],base)
  for(const s of [-1,1])box([.024,.032,1.718],rim,[sign*4.032,-1.79+s*.2785,-.12],base)
  const rear=group([sign*3.72,-1.79,-1.34],base)
  rear.rotation.y=Math.PI
  for(const y of [-.27,.27])bolt([0,y,.006],rear,.062)
 }
 for(let i=-12;i<=12;i++)box([.074,.4,.01],ink,[i*.134,-1.78,-1.345],base)
 pack(base)
 p.fixed.push(base)

 // Each fascia opens the matching selector. The range lever protrudes
 // farther than the keys so its centre is also reachable straight down.
 for(const [i,slot,color,caption] of [
  [0,0,cyan,media[values[0]]+(values[0]?' '+speeds[values[0]]+' m/s':'')],
  [1,2,cyan,'脉宽 '+ms(widths[values[2]])],
  [2,3,red,'恢复 '+ms(delays[values[3]])],
  [3,4,pink,values[4]?'间隔 '+metres(gaps[values[4]]):'仅一靶']
 ]){
  const button=control(named(group([(i-1.5)*1.87,-1.58,front]),slots[slot].name),slot)
  soft([1.805,.402,.06],rim,[0,0,.03],button,.028)
  soft([1.751,.353,.038],ink,[0,0,.079],button,.017)
  box([.06,.226,.011],color,[-.768,0,.1035],button)
  text(caption,1.431,.233,[.057,0,.103],button)
  p.fixed.push(button)
 }
 const drive=control(named(group([0,-2.012,front]),'近靶调节轨'),1)
 const label=control(named(group([-2.768,0,.034],drive),slots[1].name),1)
 soft([1.86,.33,.068],ink,[0,0,0],label,.033)
 text('近靶 '+metres(ranges[values[1]]),1.70,.233,[0,0,.041],label,'#ffcf78')
 const stops=ranges.map((_,i)=>new T.Vector3(-1.48+.70*i,drive.position.y,front+.234))
 box([5.43,.104,.045],steel,[.97,0,.0225],drive)
 box([5.43,.058,.045],ink,[.97,0,.0675],drive)
 for(const [i,point] of stops.entries()){
  const marker=control(named(group([point.x,0,0],drive),'近靶档位'+i),1,i)
  for(const sign of [-1,1])box([.056,.074,.016],ice,[0,sign*.112,.008],marker)
 }
 const handle=control(named(group(stops[values[1]].toArray()),'slider-echolab-range'),1)
 handle.userData.slide=true
 soft([.47,.326,.288],orange,[0,0,0],handle,.049)
 for(const x of [-.084,0,.084]){
  box([.027,.19,.009],ink,[x,0,.1485],handle)
  box([.027,.01,.159],ink,[x,.168,0],handle)
 }
 pack(drive);pack(handle)
 p.fixed.push(drive)
 return stops
}

// A concave saddle contacts the actual tessellated barrel instead of
// supporting a round object at a single tangent point. X is the beam axis.
function saddle(p,parent,x,width,bottom,radius,segments,steps){
 const curve=new T.Shape()
 const angle=2*Math.PI/segments,edge=radius*Math.sin(steps*angle)
 curve.moveTo(-edge,bottom)
 for(let j=-steps;j<=steps;j++)curve.lineTo(radius*Math.sin(j*angle),-radius*Math.cos(j*angle))
 curve.lineTo(edge,bottom)
 curve.closePath()
 const seat=named(p.shape(curve,width,p.steel,[x,0,0],parent,0),'弧形托座')
 seat.rotation.y=Math.PI/2
}

function makeTrack(p,paint,data){
 const {group,soft,box,cyl,ring,sleeve,bolt,chrome,steel,black,text,pack}=p
 const {navy,rim,ink,ice,grid,cyan,amber,pink,red}=paint
 const track=named(group(),'测距导轨')
 soft([7.82,.345,1.37],navy,[0,-1.0825,.095],track,.044)
 named(box([7.39,.04,.70],steel,[-.04,-.89,.13],track),'滑靴导板')
 soft([7.76,1.315,.07],rim,[0,-.2525,-.51],track,.031)
 soft([7.606,1.196,.02],ink,[0,-.2525,-.465],track,.009)
 for(const y of [-.24,0,.24]){
  box([6.91,.012,.005],grid,[.152,axis+y,-.4525],track)
 }
 for(const x of [-3.79,3.79]){
  bolt([x,-1.083,.786],track,.046)
  for(const y of [-.697,.187])bolt([x,y,-.469],track,.043)
 }
 // Ticks are ten centimetres apart. The warning bar clips at the
 // physical end of the scale, not at the currently selected reflector.
 const ruler=control(named(group([0,-1.0825,.78],track),'米尺'),1)
 for(let j=0;j<=102;j++){
  const h=j%10===0?.103:j%5===0?.082:.046
  box([j%5===0?.021:.011,h,.008],j%5===0?ice:grid,[X(10*j),.151-h/2,.004],ruler)
  if(j%10===0)text(String(j/10),.309,.169,[X(10*j),-.038,.007],ruler)
 }
 text('m',.224,.202,[3.606,-.011,.007],ruler,'#9deaf5')
 if(data.c){
  const w=scale*Math.min(data.blind,1020)
  control(named(box([w,.023,.009],red,[origin+w/2,-.135,.0045],ruler),'盲区标带'),3)
 }
 pack(ruler)
 pack(track)
 // The metre scale and each sliding target retain local meshes so
 // individual sight lines can be tested in their own coordinate frames.
 p.fixed.push(...track.children.filter(o=>o!==ruler))

 const head=control(named(group([origin,axis,.13]),'收发探头'),0)
 named(soft([.475,.06,.473],black,[-.182,-.51,0],head,.029),'探头底脚')
 // Match the 96 facets of the illuminated sleeve, including the
 // underside of the barrel that bears on the two saddles.
 saddle(p,head,-.26,.044,-.48,.47,96,6)
 saddle(p,head,-.152,.04,-.48,.47,96,6)
 for(const s of [-1,1])cyl('y',.028,.019,chrome,[-.061,-.4705,s*.169],head,.028,6)
 named(cyl('x',.47,.293,navy,[-.2705,0,0],head,.47,96),'探头筒体')
 cyl('x',.441,.108,steel,[-.471,0,0],head,.47,96)
 cyl('x',.314,.046,rim,[-.548,0,0],head,.35)
 cyl('x',.074,.054,chrome,[-.598,0,0],head,.087)
 named(cyl('x',.044,.034,black,[-.642,0,0],head),'探头出线口')
 // Straight terminal runs put the complete cable end on each socket.
 named(p.line([[-.659,0,0],[-.675,0,0],[-.691,0,0],[-.729,-.042,0],[-.740,-.197,0],
  [-.691,-.306,.033],[-.571,-.414,.078],[-.554,-.453,.078],[-.554,-.47,.078],
  [-.554,-.487,.078]],.025,p.rubber,head),'探头引线')
 cyl('y',.054,.055,chrome,[-.554,-.5525,.078],head)
 named(cyl('y',.041,.038,black,[-.554,-.506,.078],head),'底座进线口')
 cyl('x',.428,.056,black,[-.096,0,0],head)
 sleeve('x',.39,.46,.068,chrome,[-.034,0,0],head)
 cyl('x',.387,.068,ink,[-.034,0,0],head)
 for(const r of [.153,.255,.335])ring('x',r,.009,grid,[.009,0,0],head)
 named(sleeve('x',.47,.48,.048,data.c?cyan:grid,[-.205,0,0],head),'探头指示环')
 for(let i=0;i<12;i++){
  if(i===6)continue
  const a=i*Math.PI/6
  const rib=box([.103,.016,.052],rim,[-.324,.478*Math.cos(a),.478*Math.sin(a)],head)
  rib.rotation.x=a
 }
 pack(head)
 p.fixed.push(head)
 if(!data.c)return

 // Register the pointer on the reflecting plane. Its tip meets the top
 // of the graduations with a narrow stand-off for a sliding target.
 const pointerBack=.789,reach=pointerBack-.13-.316
 const tip=ruler.position.y+.151-axis
 const outline=[[-.0155,-.4615],[.0155,-.4615],[.0155,-.54],[.04,-.54],
  [0,tip],[-.04,-.54],[-.0155,-.54]]
 const pointer=new T.ExtrudeGeometry(new T.Shape(outline.map(xy=>new T.Vector2(...xy))),
  {depth:.009,bevelEnabled:false})
 // Both sliding shoes fit on the rail even at the 34 cm minimum gap.
 for(const [i,distance] of data.targets.entries()){
  const color=i?pink:amber
  const target=control(named(group([X(distance),axis,.13]),i?'远靶':'近靶'),i?4:1)
  named(soft([.16,.053,.632],black,[.057,-.5135,0],target,.012),'滑靴')
  saddle(p,target,.054,.056,-.487,.468,96,8)
  for(const sign of [-1,1])cyl('y',.024,.016,chrome,[.054,-.479,.269*sign],target,.024,6)
  box([.109,.048,reach],steel,[.0545,-.516,.316+reach/2],target)
  named(p.mesh(pointer,color,[0,0,pointerBack-.13],target),'靶距指针')
  sleeve('x',.41,.46,.108,steel,[.054,0,0],target)
  sleeve('x',.382,.41,.031,black,[.0155,0,0],target)
  sleeve('x',.46,.468,.058,color,[.054,0,0],target)
  // The translucent diaphragm represents partial transmission.
  cyl('x',.382,.012,i?rim:paint.membrane,[.006,0,0],target,.382,96)
  for(const r of [.162,.298])ring('x',r,.007,color,[-.007,0,0],target)
  target.userData.distance=distance/100
  pack(target)
 }
}

const left=-2.82,screenWidth=5.10
function makeClock(p,paint,screen,data){
 const {group,soft,box,cyl,text,pack}=p
 const {ink,grid,ice,cyan}=paint
 const module=named(group([3.09,0,0],screen),'计时与接收')
 const face=.04
 p.fixed.push(soft([1.237,1.752,face],ink,[0,0,face/2],module,.018))
 text('时间  ms',1.01,.218,[0,.62,.048],module,'#b1e7ff')
 const glyphs=[63,6,91,79,102,109,125,7,127,111]
 // Store the 21 seats once. Only lit segments occupy entries in the
 // instance buffer, and every digit bears on the front of the panel.
 const display=named(new T.InstancedMesh(new T.BoxGeometry(),ice,21),'计时数码管')
 display.instanceMatrix.setUsage(T.DynamicDrawUsage)
 module.add(display)
 const segments=[[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]]
 const digits=[-.379,-.029,.375].map(x=>segments.map(([u,v])=>
  new T.Matrix4().makeScale(u?.036:.157,u?.14:.036,.009).setPosition(x+.105*u,.215+.18*v,face+.0045)))
 p.fixed.push(cyl('z',.026,.008,ice,[.17,.035,face+.004],module),
  box([.959,.013,.01],grid,[0,-.135,face+.005],module))
 const receiver=control(named(group([0,-.34,face+.007],module),'接收指示'),3)
 text('接收',.573,.22,[.095,0,.004],receiver)
 p.fixed.push(cyl('z',.072,.014,grid,[-.327,0,0],receiver))
 const light=named(cyl('z',.061,.008,cyan,[-.327,0,.011],receiver),'接收灯')
 text(data.c?ms(data.gate)+' 开启':'未接通',1.039,.202,[0,-.651,.05],module,'#b6def2')
 pack(module)
 return time=>{
  light.visible=!!data.c&&time+1e-10>=data.gate
  const tenths=Math.round(time*10)
  if(module.userData.tenths===tenths)return
  module.userData.tenths=tenths
  let count=0
  for(const [i,segments] of digits.entries()){
   const mask=data.c?glyphs[Math.floor(tenths/10**(2-i))%10]:64
   for(const [j,segment] of segments.entries())if(mask&1<<j)display.setMatrixAt(count++,segment)
  }
  display.count=count
  display.boundingSphere=null
  display.instanceMatrix.needsUpdate=true
 }
}

// An ideal envelope is zero at both ends. Reveal its area and upper
// edge from left to right, without rebuilding either mesh on a seek.
function envelope(p,row,name,color,width){
 const n=160,positions=[],index=[]
 for(let i=0;i<=n;i++){
  const x=width*i/n,y=.288*Math.sin(Math.PI*i/n)
  positions.push(x,0,0,x,y,0,x,y,.003,x,y+.026,.003)
  if(i)for(const k of [4*i-4,4*i-2])index.push(k,k+4,k+1,k+1,k+4,k+5)
 }
 const geometry=new T.BufferGeometry()
 const vertices=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',vertices)
 geometry.setIndex(index)
 geometry.computeBoundingSphere()
 // A bright rim keeps the trace legible even for 1 ms pulses.
 const rgb=[],bright=color.color.clone(),dim=bright.clone().multiplyScalar(.38)
 for(let i=0;i<=n;i++)rgb.push(...dim.toArray(),...dim.toArray(),...bright.toArray(),...bright.toArray())
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 named(p.mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),[0,0,0],row),name)
 // Clip the leading strip at the scan line. Restore its original end
 // before any later seek, including a jump backwards within this strip.
 let partial=0
 return ratio=>{
  const u=T.MathUtils.clamp(ratio,0,1),step=Math.max(0,Math.ceil(n*u-1e-10))
  if(partial)for(let j=12*partial;j<12*partial+12;j++)vertices.array[j]=positions[j]
  const previous=partial
  partial=step>n*u+1e-10?step:0
  if(partial){
   const x=width*u,y=.288*Math.sin(Math.PI*u),i=4*partial
   vertices.setX(i,x)
   vertices.setXY(i+1,x,y)
   vertices.setXY(i+2,x,y)
   vertices.setXY(i+3,x,y+.026)
  }
  if(previous||partial)vertices.needsUpdate=true
  geometry.setDrawRange(0,step*12)
 }
}

function makeScope(p,paint,data){
 const {group,box,soft,cyl,steel,chrome,text,pack,bolt}=p
 const {rim,navy,ink,grid,muted,cyan,amber,pink,ice,red}=paint
 const {c,span,width,gate,starts,found}=data
 const screen=named(group([0,1.415,-.61]),'示波屏')
 const frame=group([0,0,0],screen)
 soft([8.02,2.02,.514],navy,[0,0,-.329],frame,.087)
 soft([7.93,1.958,.072],rim,[0,0,-.036],frame,.034)
 for(const s of [-1,1]){
  soft([.65,.11,.541],navy,[s*3.371,-2.615,-.328],frame,.046)
  cyl('y',.156,1.55,steel,[s*3.371,-1.785,-.328],frame)
  for(const y of [-2.489,-1.081])p.sleeve('y',.156,.184,.142,chrome,[s*3.371,y,-.328],frame)
  for(const y of [-.829,.829]){
   bolt([s*3.837,y,.006],frame,.053)
   const rear=group([s*3.773,y,-.592],frame)
   rear.rotation.y=Math.PI
   bolt([0,0,0],rear,.067)
  }
  for(let j=-5;j<=5;j++)box([.068,.58,.01],ink,[s*2.49+.138*j,.38,-.591],frame)
  // Upper post clamps transfer the display load to the two back legs.
  box([.52,.227,.023],rim,[s*3.371,-.811,-.5975],frame)
  for(const dx of [-.155,.155]){
   cyl('z',.047,.013,steel,[s*3.371+dx,-.811,-.6155],frame,.047,18)
   cyl('z',.028,.007,ink,[s*3.371+dx,-.811,-.6255],frame,.028,6)
  }
 }
 soft([5.99,1.754,.039],ink,[-.64,0,.0195],frame,.017)
 const d=screenWidth/span,zero=x=>left+x*d
 if(c){
  const shade=control(named(box([gate*d,1.347,.007],paint.shade,[left+gate*d/2,.092,.043],frame),'屏蔽时间窗'),3)
  shade.userData.until=gate
  box([.013,1.347,.006],red,[zero(gate),.092,.050],frame)
 }
 for(let j=0;j<=25;j++){
  const x=left+j*screenWidth/25
  box([j%5?.006:.011,1.371,.004],j%5?muted:grid,[x,.08,.057],frame)
  if(j%5===0)text(String(j*span/25),.355,.186,[x,-.723,.068],frame,'#c1e8ff')
 }
 text('ms',.376,.18,[-3.247,-.723,.068],frame,'#c1e8ff')
 const updaters=[]
 for(const [i,label] of ['发射','近靶','远靶'].entries()){
  const y=.397-i*.466,color=[cyan,amber,pink][i]
  const enabled=!!c&&i<=starts.length
  const row=control(named(group([left,y,.071],screen),label+'通道'),[2,1,4][i])
  text(label,.512,.23,[-.44,.155,0],row,enabled?['#43ffdf','#ffca54','#ff86b1'][i]:'#7493a8')
  p.fixed.push(box([screenWidth,.01,.005],grid,[screenWidth/2,0,0],row))
  if(!enabled)continue
  const start=i===0?0:starts[i-1]
  const signal=group([start*d,0,.011],row)
  const reveal=envelope(p,signal,label+'包络',color,width*d)
  const mark=i?named(cyl('z',.042,.008,ice,[0,0,.012],signal),label+'前沿标记'):null
  updaters.push(time=>{
   reveal((time-start)/width)
   if(mark)mark.visible=found[i-1]&&time+1e-10>=start
  })
 }
 const scan=named(group([left,.09,.112],screen),'扫描光标')
 box([.016,1.3725,.009],ice,[0,-.01025,0],scan)
 box([.068,.04,.009],ice,[0,.696,0],scan)
 scan.visible=!!c
 pack(frame);pack(scan)
 p.fixed.push(frame)
 const clock=makeClock(p,paint,screen,data)
 return time=>{
  screen.userData.time=time
  scan.position.x=zero(time)
  for(const draw of updaters)draw(time)
  clock(time)
 }
}

// The three display lanes share the same longitudinal coordinate. Clip
// both ends of each packet to the active path, even when cτ exceeds 2d.
function makePacket(p,data,lane,color){
 const {group,cyl,mesh,basic}=p
 const {c,width,targets}=data
 const out=lane===0,range=out?targets.at(-1):targets[lane-1]
 const packet=named(group([0,axis+.24*(1-lane),.13+.135*(lane-1)]),['发射脉冲','近靶回波','远靶回波'][lane])
 const tint=color.color
 const shell=cyl('x',.094,1,basic(tint,.36),[0,0,0],packet,.094,24)
 const core=cyl('x',.037,1,basic(tint,.78),[0,0,0],packet,.037,16)
 // Front and back of each unlit, uniform tint blend identically in
 // either order. Keep both faces, but submit each cylinder only once.
 shell.material.forceSinglePass=core.material.forceSinglePass=true
 // The discs illustrate motion within a pulse, not carrier wavelength.
 const length=c*width/10,divisions=Math.max(2,Math.ceil(length*scale/.132))
 const count=Math.min(divisions+1,Math.ceil(range*scale/.069)+2)
 const bands=new T.InstancedMesh(new T.RingGeometry(.041,.096,28),color,count)
 bands.frustumCulled=false
 bands.instanceMatrix.setUsage(T.DynamicDrawUsage)
 named(bands,'脉冲截面')
 packet.add(bands)
 const matrix=new T.Matrix4().makeRotationY(Math.PI/2)
 function marker(x,i){
  matrix.setPosition(X(x),0,0)
  bands.setMatrixAt(i,matrix)
 }
 return time=>{
  const distance=c*time/10
  const low=out?distance-length:2*range-distance
  const a=T.MathUtils.clamp(low,0,range),b=T.MathUtils.clamp(low+length,0,range)
  packet.visible=b-a>1e-8
  packet.userData.start=a/100
  packet.userData.end=b/100
  for(const body of [shell,core]){
   body.position.x=X((a+b)/2)
   body.scale.y=Math.max(1e-9,(b-a)*scale)
  }
  let n=0
  if(packet.visible){
   const first=Math.max(0,Math.ceil((a-low)*divisions/length-1e-10))
   for(let i=first;i<=divisions;i++){
    const x=low+i*length/divisions
    if(x>b+1e-8)break
    marker(x,n++)
   }
  }
  bands.count=n
  bands.instanceMatrix.needsUpdate=true
 }
}

function create(values){
 const data=measure(values),duration=data.c?8:0
 const k=makeKit(),p=workshop(k),{mat,basic}=p
 p.fixed=[]
 const paint={
  navy:mat('#163353',1,.38,.27),rim:mat('#146b7d',1,.38,.32),ink:basic('#071a2e'),
  grid:basic('#53748e'),muted:basic('#254359'),shade:basic('#502836'),
  cyan:basic('#24f5d0'),amber:basic('#ffbf44'),pink:basic('#ff659c'),
  ice:basic('#eafaef'),orange:mat('#ff8521',1,.12,.29),red:basic('#ff635f'),
  membrane:mat('#ffcc7a',.22,.31,.15)
 }
 const stops=makeConsole(p,paint,values)
 makeTrack(p,paint,data)
 const screen=makeScope(p,paint,data)
 batchFixed(k.root,p.fixed,'回声测距台固定件')
 const packets=data.c?[paint.cyan,paint.amber,paint.pink].slice(0,1+data.targets.length)
  .map((color,i)=>makePacket(p,data,i,color)):[]
 function update(seconds){
  const time=duration?T.MathUtils.clamp(seconds/duration,0,1)*data.span:0
  screen(time)
  for(const show of packets)show(time)
 }
 update(0)
 return {root:k.root,duration,stops,update,span:data.span}
}
