import * as T from 'three'
import {hardware,palette as c,tau} from './bench-parts.js'
import {assemblies} from './instrument-assemblies.js'
import {workshop} from './instrument-parts.js'

const param=(label,min,max,step,value,unit)=>({label,min,max,step,value,unit})
const view=(name,yaw,pitch,focus,height,note)=>({name,yaw,pitch,focus,height,note})
const reading=(label,value,unit)=>({label,value,unit,digits:2})
const specificHeat=4.2,coldStart=20

// Masses in grams. The cold water and the cup start in thermal equilibrium.
function balance([hot,cold,start,capacity]){
 const a=hot*specificHeat,b=cold*specificHeat
 const rise=a*(start-coldStart)/(a+b+capacity)
 const end=coldStart+rise
 return {end,lost:a*(start-end)/1000,gained:b*rise/1000,cup:capacity*rise/1000}
}

const calorimeter={
 id:'thermal-calorimeter',name:'绝热量热器',field:'热力学',stage:'初中',
 question:'等量的冷水和热水混合，平衡温度为什么会低于两者初温的平均值？',
 params:[param('热水质量',50,200,25,100,'g'),param('冷水质量',50,200,25,100,'g'),param('热水初温',40,90,5,80,'℃'),param('量热器热容',0,200,20,100,'J/K')],
 views:[
  view('混合量热',.24,.19,[0,-.055,0],6.03,'冷水和量热器起初都是 20 ℃。把两份水各设为 100 g，比较量热器热容为 100 J/K 和 0 J/K 时的表针位置。'),
  view('杯体剖面',-.23,.16,[-1.39,0,.06],3.95,'外壳和保温层减少与环境的热交换。铜色内杯直接接触水，升温时也要吸热。改变两份水的质量，检查液面与探头的位置。'),
  view('平衡温度',0,0,[-.9,2.08,.17],1.64,'表盘每小格 1 ℃，读数对应充分混合后的共同温度。等量混合时，只有忽略量热器吸热，表针才恰好指向两份水初温的中点。'),
  view('热量分配',0,0,[1.43,-.11,.86],3.42,'上条表示热水放出的全部热量，下条按比例分给冷水和量热器。点击最右侧旋钮增加热容，观察黄色部分怎样变化。')
 ],
 presets:[
  {name:'等量混合',values:[100,100,80,100]},
  {name:'忽略杯子吸热',values:[100,100,80,0]},
  {name:'冷水加倍',values:[100,200,80,100]}
 ],
 measure(values){
  const {end,lost,gained,cup}=balance(values)
  return [reading('平衡温度',end,'℃'),reading('热水放热',lost,'kJ'),reading('冷水吸热',gained,'kJ'),reading('量热器吸热',cup,'kJ')]
 },
 formula:'cm热(T热 − T) = cm冷(T − 20) + C杯(T − 20)',
 explain:'热水放出的热量，一部分使冷水升温，另一部分使量热器升温。T 是共同的平衡温度，C杯 表示量热器升高 1 ℃ 所需的热量。100 g 的 80 ℃ 热水与 100 g 的 20 ℃ 冷水混合，若忽略杯子吸热，T 为 50 ℃。热容为 100 J/K 的杯子会吸收约 2.68 kJ，T 降至约 46.81 ℃。',
 limit:'冷水与量热器初温均为 20 ℃，水的比热容 c 取 4.2 J/(g·K)。假设对外绝热，无蒸发，忽略搅拌做功。杯、盖、探头等的有效热容合计为 C杯。只计算平衡态，搅拌动画不表示达到平衡所需的时间。三项热量均取正值或零，分别四舍五入。',
 challenge:{question:'冷水加倍到 200 g，其他条件保持默认。量热器吸收的热量会增加吗？',answer:'会减少。更多冷水使平衡温度降至约 38.53 ℃。杯子只升高约 18.53 ℃，吸热约 1.85 kJ，低于原来的 2.68 kJ。'},
 sources:[
  ['波士顿大学 · 混合量热与量热器常数（第 3 页）','https://www.bu.edu/quantum/courses/ch131-summer-1-2018/lab/exp06-Calorimetry.pdf#page=3'],
  ['OpenStax · 比热容与量热法','https://openstax.org/books/university-physics-volume-2/pages/1-4-heat-transfer-specific-heat-and-calorimetry']
 ],
 related:['heatcap','thermometer','melting'],
 build(k,values){
  const {group,mesh,cyl,ring,soft,mat,rod}=k
  const {pack}=workshop(k)
  const {metal,satin,coated,carbon,gold,alloy,deck,bolt,face,font,knob,print,gauge,readout}=hardware(k)
  const {end,lost,gained,cup}=balance(values),mass=values[0]+values[1]
  const base=deck(6.32,3.07,-1.62,'02   /   THERMAL',c.teal)
  const vessel=group([-1.39,0,0]),liner=group(undefined,vessel),lid=group(undefined,vessel)
  const fluid=group(undefined,vessel),probe=group([.49,0,0],vessel),mixer=group([-.463,0,0],vessel)
  const copper=mat('#dd884e',1,.58,.28),jacket=mat('#176c83',1,.46,.28)
  const low=-1.3,high=1.16,waterBase=low+.001,level=waterBase+.0058*mass
  const halfWindow=Math.PI/2-.43
  const a=halfWindow-Math.PI/2,b=tau/2-a
  // Extrusions use local (x,-z) as the horizontal plane. Leave a cutaway
  // facing the observer, with solid edges on all three nested walls.
  function slab(shape,bottom,top,m,parent){
   const geo=new T.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false,curveSegments:48})
   const part=mesh(geo,m,[0,bottom,0],parent)
   part.rotation.x=-Math.PI/2
   return part
  }
  function wall(inside,outside,bottom,top,m,parent){
   const shape=new T.Shape().absarc(0,0,outside,a,b,false)
   shape.absarc(0,0,inside,b,a,true)
   shape.closePath()
   return slab(shape,bottom,top,m,parent)
  }
  cyl(1.127,1.127,.13,carbon,[0,-1.555,0],vessel)
  const underlay=cyl(1.085,1.085,.129,coated,[0,-1.4255,0],vessel)
  underlay.name='cup-underlay'
  // Continue the same arc across the copper floor and the liner wall.
  // A regular polygon here leaves slivers along the insulating layer.
  const floor=new T.Shape().absarc(0,0,.933,a,b,false)
  for(let j=1;j<56;j++){
   const angle=b+(tau+a-b)*j/56
   floor.lineTo(.933*Math.cos(angle),.933*Math.sin(angle))
  }
  floor.closePath()
  slab(floor,-1.361,low,copper,liner).name='cup-floor'
  wall(1.032,1.085,-1.361,high,jacket,vessel).name='cup-shell'
  const insulation=wall(.933,1.032,-1.361,high,coated,vessel)
  insulation.name='cup-insulation'
  wall(.877,.933,low,high,copper,liner).name='cup-liner'
  for(const y of [-1.29,.997])wall(1.085,1.105,y,y+.069,metal,vessel)
  const glass=mat('#b4edff',.11,.02,.1)
  mesh(new T.CylinderGeometry(.895,.895,high-low,56,1,true,-halfWindow,2*halfWindow),glass,
   [0,(high+low)/2,0],liner).name='cup-window'
  // The rails bridge the glazing to the cut faces, outside the wetted
  // radius. Their inner edges follow the same radial planes as the liner.
  for(const s of [-1,1]){
   const a=s*(halfWindow-.012)
   k.box([.024,high-low,.046],gold,[.903*Math.sin(a),(high+low)/2,.903*Math.cos(a)],liner).rotation.y=a
  }
  // Uniform cross-section, total water mass indicated by the meniscus.
  const water=mat('#16b2dc',.48,.04,.23)
  mesh(new T.CylinderGeometry(.87,.87,level-waterBase,96,1,true),water,
   [0,(waterBase+level)/2,0],fluid).name='mixed-water'
  const surface=new T.Shape().absarc(0,0,.87,0,tau,false)
  for(const [x,r] of [[mixer.position.x,.049],[probe.position.x,.062]])
   surface.holes.push(new T.Path().absarc(x,0,r,0,tau,true))
  const top=mesh(new T.ShapeGeometry(surface,48),water,[0,level,0],fluid)
  top.rotation.x=-Math.PI/2
  top.name='cup-waterline'
  mesh(new T.CircleGeometry(.87,96),water,[0,waterBase,0],fluid).rotation.x=Math.PI/2
  ring(.857,.012,'#69edff',[0,level,0],fluid).name='meniscus'

  // Separate through-bores for the rotating shaft and the stationary sensor.
  for(const [r,y,top,m] of [[1.108,high,1.213,carbon],[1.13,1.213,1.304,metal],[1.064,1.304,1.349,jacket]]){
   const shape=new T.Shape().absarc(0,0,r,0,tau,false)
   for(const [x,hole] of [[mixer.position.x,.067],[probe.position.x,.077]])shape.holes.push(new T.Path().absarc(x,0,hole,0,tau,true))
   slab(shape,y,top,m,lid).name='cup-lid'
  }
  // Stepped through-sleeves guide the spindle and the separate probe.
  // They stay with the lid when the assemblies are separated.
  const lip=new T.TorusGeometry(.11,.035,10,40)
  for(const [x,r] of [[mixer.position.x,.055],[probe.position.x,.068]]){
   mesh(lip,gold,[x,1.349+.035*Math.cos(Math.PI/10),0],lid).rotation.x=-Math.PI/2
   const points=[[r,0],[.074,0],[.074,.077],[.096,.077],[.096,.094],[.087,.103],[r,.103],[r,0]]
   mesh(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),32),alloy,[x,1.349,0],lid).name='cup-bushing'
  }
  for(let i=0;i<6;i++)bolt([.971*Math.sin(tau*i/6),1.349+.055*.115,.971*Math.cos(tau*i/6)],lid,.055)
  pack(base);pack(lid)
  const seatY=1.4545,tipY=-1.103,dialR=.613
  cyl(.061,.061,seatY-tipY,metal,[0,(seatY+tipY)/2,0],probe).name='sensor'
  cyl(.073,.073,.132,alloy,[0,-1.169,0],probe).name='sensor-tip'
  const dial=gauge(dialR,90,end,[0,2.08,.095],probe,'℃',90)
  dial.name='temperature-dial'
  // Fit the socket to four actual facets of the gauge barrel. Stop short
  // of the projecting front bezel and leave a flat seat for the probe.
  const saddle=new T.Shape().moveTo(-.078,0).lineTo(.078,0).lineTo(.107,.007)
  const sides=dial.children[0].geometry.parameters.radialSegments
  for(let i=2;i>=-2;i--){
   const a=tau*i/sides
   saddle.lineTo(dialR*Math.sin(a),dial.position.y-seatY-dialR*Math.cos(a))
  }
  saddle.lineTo(-.107,.007).closePath()
  const socket=new T.ExtrudeGeometry(saddle,{depth:.162,bevelEnabled:false})
  mesh(socket,satin,[0,seatY,-.089],probe).name='sensor-socket'
  cyl(.471,.511,.042,satin,[0,0,-.23555],dial).rotation.x=Math.PI/2
  cyl(.386,.386,.018,carbon,[0,0,-.26555],dial).rotation.x=Math.PI/2
  print('每小格 1 ℃',.613,.144,[0,0,-.27555],c.white,dial).rotation.y=Math.PI
  cyl(.048,.048,2.7,satin,[0,.23,0],mixer).name='stir-shaft'
  cyl(.078,.078,.212,gold,[0,-1.121,0],mixer)
  for(const y of [-1.236,-1.006])cyl(.081,.081,.018,alloy,[0,y,0],mixer)
  for(const side of [-1,1]){
   const blade=soft([.27,.181,.046],coated,[side*.208,-1.121,0],mixer,.017)
   blade.rotation.x=side*.36
   blade.name='stir-blade'
  }
  cyl(.105,.105,.123,carbon,[0,1.58,0],mixer)
  const wheel=ring(.267,.032,c.orange,[0,1.581,0],mixer)
  wheel.name='stir-wheel'
  for(let i=0;i<3;i++){
   const a=tau*i/3
   rod([.093*Math.cos(a),1.58,.093*Math.sin(a)],[.261*Math.cos(a),1.58,.261*Math.sin(a)],.024,metal,mixer)
  }
  // The flat on the ten-sided rim is narrower than the crank. A flared
  // saddle rests on that flat and supports the full handle footprint.
  const rimY=wheel.position.y+.032*Math.cos(Math.PI/wheel.geometry.parameters.radialSegments)
  const foot=new T.Shape().moveTo(-.008,0).lineTo(.004,0)
   .lineTo(.055,.013).lineTo(.055,.022).lineTo(.051,.026)
   .lineTo(-.051,.026).lineTo(-.055,.022).lineTo(-.055,.013).closePath()
  const pad=new T.ExtrudeGeometry(foot,{depth:.106,bevelEnabled:false})
  mesh(pad,alloy,[.267,rimY,-.053],mixer).name='stir-saddle'
  const crankY=rimY+.026
  cyl(.049,.049,1.7925-crankY,carbon,[.267,(crankY+1.7925)/2,0],mixer).name='stir-crank'
  cyl(.05,.05,.043,c.orange,[.267,1.814,0],mixer).name='stir-grip'
  k.tick(t=>{mixer.rotation.y=t*2.8})

  const panel=group([1.43,0,0]),front=.785+.095,display=group([0,0,front],panel)
  soft([2.815,3.04,1.57],satin,[0,-.1,0],panel,.145).name='recorder-case'
  soft([2.729,2.962,.095],coated,[0,-.1,front-.0475],panel,.041).name='recorder-face'
  for(const x of [-1.238,1.238])for(const y of [-1.453,1.252])bolt([x,y,front+.044*.115],panel,.044,true)
  print('平衡温度',.729,.216,[-.729,1.023,front+.001],c.navy,panel)
  readout(end.toFixed(2),'℃',[.508,1.019,front+.125],1.179,.375,panel).name='equilibrium-reading'
  // A rear reference plate faces the back of the instrument. Keep its
  // printing and its fasteners together when inspecting the recorder.
  const rear=group([0,-.1,-.785],panel)
  rear.rotation.y=Math.PI
  soft([2.412,2.572,.046],carbon,[0,0,.023],rear,.021).name='recorder-rear'
  soft([2.324,2.484,.028],coated,[0,0,.06],rear,.013).name='recorder-plate'
  for(const x of [-1.01,1.01])for(const y of [-1.09,1.09])bolt([x,y,.074+.046*.115],rear,.046,true)
  print('冷水和量热器初温均为 20 ℃',2.047,.224,[0,.355,.075],c.slate,rear)
  print('热水放热',1.42,.282,[0,0,.075],c.red,rear)
  print('＝ 冷水吸热 ＋ 量热器吸热',2.104,.222,[0,-.343,.075],c.navy,rear)
  pack(rear)
  soft([2.446,1.336,.094],carbon,[0,.048,.047],display,.046)
  face(2.355,1.25,(g,w,h)=>{
   const hot='#ff935d',cold='#5fd7ff',brass='#ffd063'
   g.fillStyle='#0d263c';g.fillRect(0,0,w,h)
   const label=(s,x,y,col,right=false)=>{
    g.fillStyle=col;g.font=font(w*.057);g.textBaseline='middle';g.textAlign=right?'right':'left'
    g.fillText(s,x*w,y*h)
   }
   const amount=q=>q.toFixed(2)+' kJ'
   label('热水放热',.052,.135,hot);label(amount(lost),.948,.135,hot,true)
   const bar=(start,y,share,color)=>{
    g.fillStyle=color;g.fillRect(w*(.052+start*.896),y*h,w*.896*share,.103*h)
   }
   bar(0,.25,1,hot)
   bar(0,.413,gained/lost,cold);bar(gained/lost,.413,cup/lost,brass)
   label('冷水吸热',.052,.663,cold);label(amount(gained),.948,.663,cold,true)
   label('量热器吸热',.052,.87,brass);label(amount(cup),.948,.87,brass,true)
  },[0,.048,.097],display).name='heat-balance'
  const dials=group(undefined,panel),knobs=[]
  for(const [i,p] of calorimeter.params.entries()){
   const x=(i-1.5)*.61,value=values[i],angle=4.2*((value-p.min)/(p.max-p.min)-.5)
   const setting=group([x,0,0],dials),r=.176
   const control=knob([0,-.943,front+.14*r],r,setting,angle,[c.orange,c.azure,c.red,c.brass][i])
   pack(control)
   k.bind(control,i,value===p.max?p.min:value+p.step)
   print(['热水','冷水','初温','热容'][i],.43,.147,[0,-1.257,front+.001],c.navy,setting)
   print(value+' '+p.unit,.519,.136,[0,-1.421,front+.001],c.slate,setting)
   knobs.push(setting)
  }
  k.label('混合水 · '+mass+' g',[0,level,.734],c.azure,fluid)
  k.label('热量分配',[0,1.389,.47],c.teal,panel)
  assemblies(k,['量热记录仪','数字窗显示混合后的平衡温度，保留两位小数。转到背面，按铭牌上的等式核对三项热量。'],
   [base,'仪器底座','底座支撑量热器和记录仪，使内杯保持直立，液面保持水平。'],
   [vessel,'量热器外壳','蓝色外壳支撑内杯和杯盖。转到剖口一侧，可以看到内杯与外壳之间留给保温层的空间。'],
   [[insulation,underlay],'保温层','白色夹层包住内杯的侧面和底部，减慢热量向外传递。计算时假设量热器与外界没有热交换。'],
   [liner,'内杯与观察窗','铜色内杯接触混合水。透明窗口用来观察水位和探头。量热器的热容越大，升高相同温度吸收的热量越多。'],
   [fluid,'混合水','液面高度随两份水的总质量变化。充分混合后，水和量热器达到相同的温度。'],
   [lid,'双孔保温盖','保温盖减少蒸发。两个独立的孔分别容纳温度探头和搅拌轴。'],
   [probe,'温度探头','感温端浸在水里，避开杯底、内壁和搅拌桨。改变水量，检查最低液面能否盖住感温端。'],
   [dial,'温度表盘','正对表盘，按每小格 1 ℃ 估读红针指示的温度，再与记录仪的 '+end.toFixed(2)+' ℃ 比较。'],
   [mixer,'搅拌器','手轮带动桨叶，使水温趋于均匀。模型忽略搅拌器对水做的功。'],
   [display,'热量分配屏','橙色条代表热水的全部放热。蓝色和黄色两段合起来等长，分别代表冷水与量热器吸收的热量。'],
   [knobs[0],'热水质量旋钮','热水有 '+values[0]+' g。保持其他条件不变，增加热水质量，平衡温度会更接近热水初温。'],
   [knobs[1],'冷水质量旋钮','冷水有 '+values[1]+' g，初温为 20 ℃。保持其他条件不变，增加冷水质量，平衡温度会降低。'],
   [knobs[2],'热水初温旋钮','热水起初为 '+values[2]+' ℃。合拢后点一次增加 5 ℃，超过 90 ℃ 会回到 40 ℃。对照热量分配屏看放热量的变化。'],
   [knobs[3],'热容旋钮','当前热容为 '+values[3]+' J/K，表示量热器每升高 1 ℃ 吸收 '+values[3]+' J 热量。调到 0 时，热水放出的热量全部由冷水吸收。'])
 }
}

export const experiments=[calorimeter]
