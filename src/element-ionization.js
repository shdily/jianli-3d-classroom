import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {unit} from './workshop-units.js'
import {elements,particles,firstIE,countWithin,nistASD,periodicity} from './element-data.js'
import {palette as C,batch,bars,pads,dots,pickers,printBatch,panel,type,fasteners} from './element-tools.js'

const options=elements.slice(0,20).map(a=>a.symbol+' · '+a.zh)
const alpha='#ffb42b',beta='#ff689b',passing='#13d4b5',above='#427bea'
const y0=-1.777,scale=.165
const lintel=2.7755
const level=n=>y0+scale*n
const at=i=>(i-9.5)*.451
const supers='⁰¹²³⁴⁵⁶'
function compactConfig(i){
 const prefix=i<2?'':i<10?'[He] ':i<18?'[Ne] ':'[Ar] '
 const first=i<2?1:i<10?2:i<18?3:4
 return prefix+particles[i].orbitals.filter(o=>o.layer===first&&o.occupied).map(o=>o.label+supers[o.occupied]).join(' ')
}

function chassis(k,pick){
 const feet=[],ruler=[],rails=[],lines=[],bolts=[],panels=[]
 const yMid=(y0+lintel)/2,H=lintel-y0
 // The threshold columns and both rulers share the top face of this cap.
 k.soft([10.428,.6645,1.185],C.navy,[0,-2.20025,-.157],k.root,.074)
 k.soft([10.234,.624,.04],C.steel,[0,-2.2,.4555],k.root,.019)
 k.soft([10.497,.091,1.24],C.ink,[0,-1.8225,-.108],k.root,.037).name='datum deck'
 k.soft([10.142,.115,1.068],C.metal,[0,-2.59,-.135],k.root,.05)
 for(const sign of [-1,1]){
  feet.push([[sign*4.206,-2.76425,-.1],[1.162,.1485,.967],C.navy])
  feet.push([[sign*4.206,-2.66875,-.1],[1.024,.0425,1.003],C.metal])
  for(const q of [-1,1])bolts.push([sign*(4.887+q*.138),-2.189,.4755+.067*.185,.067])
  const x=4.801*sign
  rails.push([[x,yMid,-.141],[.488,H,.523],C.steel])
  rails.push([[x,yMid,.13825],[.45,H,.0355],C.navy])
  rails.push([[x+.298*sign,yMid,-.09],[.108,4.242,.305],C.ink])
  rails.push([[x+.298*sign,yMid,.075],[.047,4.184,.025],C.sky])
  for(let j=0;j<=25;j++){
   const y=level(j),major=j%5===0
   lines.push([[x-sign*.178,y,.162],[major?.085:.052,major?.025:.015,.012],major?C.white:C.metal])
   if(major)ruler.push({p:[x+sign*.026,y+(j===0?.119:0),.17],size:[.305,.242],label:j})
  }
 }
 for(let i=1;i<=25;i++){
  const major=i%5===0
  lines.push([[0,level(i),-.325],[9.114,major?.012:.006,.008],major?'#7ea7c0':'#d0dfe8'])
 }
 for(const s of [-1,1]){
  const x=s*5.065
  for(let i=0;i<6;i++){
   const y=level(i*5)+(i?0:.14)
   panels.push([[x,y,-.46475],[.23,.211,.1245],C.navy])
   if(i)panels.push([[s*5.099,y,-.3225],[.084,.151,.16],C.steel])
  }
 }
 // A rear channel ties all three readouts together and carries the
 // fine horizontal wires without placing opaque material behind a column.
 bars(k,'grid supports',[-4.522,0,4.522].flatMap(x=>[
  [[x,yMid,-.358],[.046,H,.058],C.steel],
  [[x,lintel+.126,-.362],[.046,.252,.048],C.steel]
 ]))
 pads(k,'isolation feet',feet)
 pads(k,'energy rulers',rails,undefined,.044)
 pads(k,'rail bridges',panels)
 bars(k,'eV grid',lines)
 fasteners(k,bolts)
 printBatch(k,'ruler numbers',ruler,6,128,100,(ctx,o)=>type(ctx,String(o.label),64,55,82,C.white))
 for(let i=0;i<=25;i++)for(const sign of [-1,1]){
  if(i<4)continue
  pick('energy graduation',[4.801*sign,level(i),.105],[.448,.163,.112],2,i)
 }
}

function towers(k,[a,b,energy,selection],pick){
 const wells=[],columns=[],sleeves=[],filaments=[],hats=[],dotsAt=[],tags=[],ties=[],locks=[],flags=[]
 const within=[]
 for(const [i,threshold] of firstIE.entries()){
  const x=at(i),top=level(threshold),h=top-y0,ok=threshold<=energy
  const inA=i===a,inB=i===b,contrast=inA&&inB?C.lilac:inA?alpha:inB?beta:null
  const color=contrast||(ok?passing:above)
  const windowColor=ok?passing:above
  wells.push([[x,-2.163,.51425],[.418,.562,.0775],contrast||C.navy])
  tags.push({p:[x,-2.165,.562],size:[.416,.545],symbol:elements[i].symbol,z:i+1,contrast})
  const control=pick('energy column',[x,(y0+top)/2,.044],[.371,h+.076,.39],selection,i)
  control.userData={z:i+1,ev:threshold,top,reached:ok}
  pick('energy key',[x,-2.163,.494],[.419,.582,.162],selection,i)
  const mid=y0+h/2
  // Every column and its central cap share this physical zero and scale.
  columns.push([[x,mid,0],[.131,h,.131],color])
  const clear=h-.166
  sleeves.push([[x,mid,0],[.179,clear,.179],color])
  for(const side of [-1,1]){
   filaments.push([[x+.128*side,mid,.082],[.013,clear,.018],C.ice])
   filaments.push([[x+.156*side,mid,-.044],[.012,clear,.019],C.navy])
  }
  // Sleeves and terminal collars meet at the same two shoulders. The
  // measured central prism runs through every bore up to the exact top.
  hats.push([[x,y0+.011,0],[.19,.022,.19],C.metal])
  hats.push([[x,y0+.0525,0],[.183,.061,.183],C.navy])
  hats.push([[x,top-.0525,0],[.183,.061,.183],C.navy])
  dotsAt.push([[x,top-.011,0],[.19,.022,.19],windowColor])
  locks.push([[x,-2.475,.497],[.34,.047,.043],windowColor])
  if(ok)within.push({x,top,i,h})
  if(contrast){
   // Directional marks remain separate even when both selectors coincide.
   if(inA)flags.push([[x-.092,top+.146,.047],[.081,.142,.071],alpha,Math.PI])
   if(inB)flags.push([[x+.092,top+.146,.047],[.081,.142,.071],beta,Math.PI])
  }
  for(let n=5;level(n)+.011<top-.083;n+=5)ties.push([[x,level(n),0],[.138,.022,.138],C.ice])
 }
 const keys=unit(k.group(),'元素键与阈值灯','每个键对应一根数据柱。灯亮表示该元素的第一电离能不高于标尺读数。')
 pads(k,'element switches',wells,keys)
 batch(k,'first ionization energy',new T.CylinderGeometry(1,1,1,12),columns,k.root,k.mat('#ffffff',1,.18,.247))
 batch(k,'prismatic sleeves',new T.CylinderGeometry(1,1,1,12,1,true),sleeves,k.root,k.mat('#ffffff',.225,.016,.123))
 bars(k,'vertical electrode lines',filaments)
 const ring=inner=>{
  const profile=[[inner,-.5],[1,-.5],[1,.5],[inner,.5],[inner,-.5]]
  return new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),12)
 }
 const collar=ring(.722)
 batch(k,'column end stops',collar,hats)
 batch(k,'five eV bands',ring(.96),ties)
 batch(k,'comparison flags',new T.ConeGeometry(1,1,10),flags)
 batch(k,'threshold caps',collar,dotsAt)
 bars(k,'threshold lamps',locks,keys,k.basic('#ffffff'))
 printBatch(k,'element symbols',tags,10,136,170,(ctx,o)=>{
  const ink=o.contrast?C.ink:C.white
  type(ctx,o.symbol,68,62,83,ink,780,'center',129)
  type(ctx,String(o.z),68,133,48,o.contrast?C.ink:C.ice)
 },keys)
 if(!within.length)return ()=>{}
 // Moving light belongs to the meter, not a path followed by an electron.
 const pulses=dots(k,'detector pulses',within.map(o=>[[o.x,y0,.151],.039,C.white]),k.root,k.basic('#ffffff'))
 pulses.frustumCulled=false
 const dot=new T.Object3D()
 return t=>{
  within.forEach(({x,h,i},j)=>{
   const u=(t*.39+i*.111)%1
   dot.position.set(x,y0+.134+(h-.268)*u,.222)
   dot.scale.set(.027,.064*Math.sin(Math.PI*u),.03)
   dot.updateMatrix()
   pulses.setMatrixAt(j,dot.matrix)
  })
  pulses.instanceMatrix.needsUpdate=true
 }
}

function cursor(k,energy){
 const y=level(energy)
 const gauge=k.group([0,y,0]);gauge.name='comparison energy'
 const accent='#ff632f'
 // Draw exactly one stroke through the columns' central measuring plane.
 const stripe=k.basic(accent,.88)
 stripe.depthTest=false
 const beam=k.rod([-4.523,0,0],[4.523,0,0],.012,stripe,gauge)
 beam.renderOrder=4
 const cursors=[],shoes=[]
 for(const side of [-1,1]){
  // Ride the inner vertical face of the ruler. The arrow tips pass in
  // front of the end columns even at the very lowest energy setting.
  shoes.push([[side*4.54,0,.184],[.034,.228,.46],C.metal])
  cursors.push([[side*4.464,0,.308],[.103,.118,.092],accent,side*Math.PI/2])
 }
 bars(k,'ruler shoes',shoes,gauge)
 batch(k,'threshold cursors',new T.ConeGeometry(1,1,12),cursors,gauge)
 return gauge
}

function dataBar(k,[a,b,energy,selection],pick){
 const y=lintel+.4285,plates=[]
 const links=[]
 const screens=[]
 for(const [i,z] of [a,b].entries()){
  const x=i?3.375:-3.375,color=i?beta:alpha
  plates.push([[x,y,-.066],[3.442,.857,.543],C.navy])
  plates.push([[x,y,.22475],[3.348,.763,.0385],selection===i?color:C.steel])
  screens.push([[x,y,.2625],[3.223,.654,.037],C.ink])
  for(const dy of [-.214,.214])links.push([[Math.sign(x)*1.63325,y+dy,-.034],[.0415,.143,.226],C.metal])
  pick('select channel',[x,y,.219],[3.442,.823,.128],3,i)
  panel(k,'channel '+(i?'B':'A'),[x,y,.282],[3.166,.631],[950,196],ctx=>{
   ctx.fillStyle=C.ink;ctx.fillRect(0,0,950,196)
   type(ctx,(i?'乙':'甲')+'  '+elements[z].symbol,34,69,93,color,740,'left',334)
   type(ctx,firstIE[z].toFixed(3)+' eV',917,69,93,C.white,740,'right',520)
   type(ctx,compactConfig(z),34,155,55,C.ice,680,'left',576)
   type(ctx,selection===i?'点柱换选':'点此切换',914,154,46,selection===i?color:C.metal,710,'right')
  })
 }
 plates.push([[0,y,-.021],[3.225,.857,.44],C.marine])
 screens.push([[0,y,.224],[3.115,.724,.05],C.ink])
 bars(k,'readout links',links)
 bars(k,'rear bus',[[[0,y,-.38],[9.56,.353,.085],C.steel],[[0,y,-.28925],[2.697,.279,.0965],C.navy]])
 panel(k,'cutoff readout',[0,y,.25],[3.045,.667],[910,200],ctx=>{
  ctx.fillStyle=C.ink;ctx.fillRect(0,0,910,200)
  type(ctx,'标尺   '+energy.toFixed(2)+' eV',455,65,96,'#ff966c',760,'center',838)
  type(ctx,'不高于标尺   '+countWithin(energy)+' / 20',455,155,63,C.aqua,710,'center',858)
 })
 // Cut the bevel in housing dimensions. Stretching a rounded cube
 // rolls the landing faces away from the uprights and the screen edges.
 function casings(name,items,r){
  const [w,h,d]=items[0][1]
  const shape=new RoundedBoxGeometry(w,h,d,1,r).scale(1/w,1/h,1/d)
  batch(k,name,shape,items)
 }
 casings('overhead displays',plates,.04)
 casings('inlaid windows',screens,.012)
}

function build(k,values){
 const pick=pickers(k)
 unit(k.root,'标尺与底座','纵轴共用一个零点，单位是电子伏特。每隔五格的粗线便于横向比较柱高。')
 chassis(k,pick)
 const displayStart=k.root.children.length
 dataBar(k,values,pick)
 for(const node of k.root.children.slice(displayStart)){
  unit(node,'对照读数窗','甲、乙分别列出基态最外层排布和第一电离能。中间给出标尺值和不高于该值的元素个数。')
 }
 const towerStart=k.root.children.length
 const tick=towers(k,values,pick)
 const gauge=cursor(k,values[2])
 unit(gauge,'比较游标','橙色线是能量阈值的叠加参考线。调高标尺，达到条件的柱会亮起。')
 const markers=firstIE.map((energy,i)=>({p:[at(i),level(energy)+.349,.02],size:[.345,.238],symbol:elements[i].symbol}))
 const symbols=printBatch(k,'column top key',markers,10,155,108,(ctx,o)=>{
  type(ctx,o.symbol,77,56,92,C.ink,790,'center',150)
 })
 symbols.visible=false
 // The optional symbols belong to their columns in the assembly view.
 // The selector keys and cursor already have independent captions.
 for(const node of k.root.children.slice(towerStart)){
  if(!node.userData.assembly)unit(node,'第一电离能柱','柱越高，从气态基态原子移去一个电子所需的最低能量越大。切到“柱顶比较”，可从柱顶符号认出元素。首次电离时，Be 失去 2s 电子，B 失去 2p 电子。')
 }
 return {setView(index){symbols.visible=index===3},update(t){
  tick(t)
  gauge.children[0].material.opacity=.72+.26*Math.sin(3.06*t)**2
 }}
}

export const ionization={
 id:'element-ionization',name:'第一电离能观测台',field:'元素化学',stage:'大学',
 question:'从锂到氖，第一电离能为何在硼和氧处出现回落？',
 params:[{label:'甲元素',min:0,max:19,step:1,value:3,unit:'',options},
  {label:'乙元素',min:0,max:19,step:1,value:4,unit:'',options},
  {label:'能量标尺',min:4,max:25,step:.25,value:8.5,unit:'eV'},
  {label:'点柱改变',min:0,max:1,step:1,value:1,unit:'',options:['甲元素','乙元素']}],
 views:[
  {name:'同一零点',yaw:.015,pitch:.082,focus:[0,.255,.04],height:7.221,note:'每根柱高表示一个原子的第一电离能。点甲或乙的显示窗，再点一根柱。点两侧的整数刻度移动橙色标尺。'},
  {name:'第二周期',yaw:-.094,pitch:.065,focus:[-1.999,.088,.1],height:5.71,note:'从 Li 看向 Ne。比较 Be 与 B、N 与 O。选中柱下的窄灯为青色时，读数不高于标尺。'},
  {name:'第三周期',yaw:.081,pitch:.109,focus:[2.115,.058,.096],height:5.704,note:'观察 Mg 到 Al、P 到 S 两个小幅回落。将乙改为 K，可看到进入下一周期时更大的落差。'},
  {name:'柱顶比较',yaw:.295,pitch:.287,focus:[-2.053,.261,.064],height:3.821,note:'箭头标记所选的两根柱。选氮和氧，标尺调到 14 eV，可以把两个读数分开。精确比较以数字窗为准。'}
 ],
 measure([a,b,energy]){
  return [{label:'乙减甲',value:firstIE[b]-firstIE[a],unit:'eV',digits:3},
    {label:'甲第一电离能',value:firstIE[a],unit:'eV',digits:3},
    {label:'乙第一电离能',value:firstIE[b],unit:'eV',digits:3},
    {label:'不高于标尺',value:countWithin(energy),unit:'种',digits:0}]
 },
 presets:[{name:'铍与硼',values:[3,4,8.5,1]},{name:'氮与氧',values:[6,7,14,1]},
  {name:'磷与硫',values:[14,15,10.5,1]},{name:'氩到钾',values:[17,18,9,0]}],
 explain:'第一电离能是气相基态中性原子失去一个电子所需的最低能量。同一周期内，有效核电荷通常增大，但还要考虑亚层和电子配对。Be 移去 2s 电子，B 移去穿透能力较弱、能量较高的 2p 电子。N 的 2p³ 有三个单占轨道，O 的 2p⁴ 出现配对。O 移去配对电子后，减小了同一轨道内的电子排斥，并留下半充满的 2p³ 排布。两处都出现回落。',
 formula:'X(g) → X⁺(g) + e⁻。阈值为 I₁，差值 ΔI₁ = I₁(乙) − I₁(甲)。青色窄灯表示 I₁ ≤ 标尺读数。',
 limit:'取 NIST 原子光谱数据库 5.12 的 H 至 Ca 中性基态数据，单位为每个原子的电子伏特。H 采用库中括号标出的理论值。显示值取三位小数，比较使用源数据。柱和光点用于读数，不表示电离概率、光谱强度或电子路径。',
 challenge:{question:'在标尺 8.50 eV 下，B 与 Be 哪一个的第一电离能不高于标尺？按 B 减 Be 算，差值是多少？',answer:'B 约为 8.298 eV，Be 约为 9.323 eV。只有 B 不高于标尺，差值约为 −1.025 eV。'},
 sources:[nistASD,['NIST · 电离能数据的括号与不确定度说明','https://physics.nist.gov/PhysRefData/ASD/Html/iehelp.html'],
  ['IUPAC 金皮书 · 电离能定义','https://goldbook.iupac.org/terms/view/I03199'],periodicity],
 related:['shells','ions','isotopes'],build
}

