import * as T from 'three'
import {makeKit} from '../primitives.js'
import {workshop,named} from '../instrument-parts.js'

const marks=[-3,-2,-1,1,2,3]
const options=['空','黄积木 1 块 · 100 克','黄积木 2 块 · 200 克','黄积木 3 块 · 300 克','蓝积木 · 200 克','红砝码 · 500 克']
const units=[0,1,2,3,2,5]
const sides=[-1,1],step=1.04,angle=17*Math.PI/180,halfHeight=.20

function measure(values){
 const left={mass:0,score:0,terms:[]},right={mass:0,score:0,terms:[]}
 // In units of 100 g and one division. Model the board as a uniform rod.
 let inertia=3*7.36**2/(12*step**2)
 for(const [i,mark] of marks.entries()){
  const n=units[values[i]],d=Math.abs(mark),side=mark<0?left:right
  if(!n)continue
  side.mass+=n*100
  side.score+=n*d
  side.terms.push(n+'×'+d)
  inertia+=n*d*d
 }
 return {left,right,delta:left.score-right.score,inertia}
}

function solve(values){
 const {left,right,delta}=measure(values)
 const line=s=>s.terms.length?s.terms.join('＋')+'＝'+s.score+' 分':'0 分'
 const empty=!left.mass&&!right.mass
 const headline=empty?'空板保持水平':delta===0?'两边平衡':delta>0?'左边下沉':'右边下沉'
 const note=delta===0?'两边得分相同，指针正对中间。':
  (delta>0?'左':'右')+'边多 '+Math.abs(delta)+' 分。怎样换一换，让两边平衡？'
 return {
  headline,
  detail:empty?'先在左边第 2 格放一块黄积木。右边第 1 格要放几块才能平衡？':
   '左边 '+line(left)+'，右边 '+line(right)+'。'+note,
  readings:[['左边质量',left.mass+' 克'],['右边质量',right.mass+' 克'],['左边得分',left.score+' 分'],['右边得分',right.score+' 分']]
 }
}

// Every load, plaque and pad moves rigidly with the beam. Keep the logical
// slot hierarchy for hit testing, including the two printed faces.
function batchSlots(beam){
 const groups=new Map()
 beam.updateWorldMatrix(true,true)
 const inverse=beam.matrixWorld.clone().invert(),matrix=new T.Matrix4()
 for(const slot of beam.children)if(Number.isInteger(slot.userData.slot))slot.traverse(o=>{
  if(!o.isMesh)return
  const key=o.geometry.uuid+o.material.uuid
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(o)
 })
 for(const pieces of groups.values()){
  if(pieces.length<2)continue
  const copies=named(new T.InstancedMesh(pieces[0].geometry,pieces[0].material,pieces.length),'格位阵列')
  pieces.forEach((piece,i)=>{
   copies.setMatrixAt(i,matrix.multiplyMatrices(inverse,piece.matrixWorld))
   piece.layers.set(1);piece.userData.batchSource=true
  })
  // A normal workshop ray already visits layer 1. For a layer-0-only
  // ray delegate each intersection to the corresponding slot mesh.
  copies.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const piece of pieces)piece.raycast(ray,hits)
  }
  beam.add(copies)
 }
}

function create(values){
 const k=makeKit(),{root}=k
 const {group,box,soft,mat,cyl,shape,text,bolt,gold,rubber,pack,mesh}=workshop(k)
 const navy=mat('#173957'),jade=mat('#058980'),maple=mat('#efad63'),cream=mat('#fff0cb')
 const yellow=mat('#ffb515'),blue=mat('#3886ed'),red=mat('#ed5135')
 const beam=named(group(),'seesaw'),base=named(group(),'stand')
 const deck=-1.70
 soft([7.64,.22,2.05],navy,[0,deck-.17,0],base,.11)
 soft([7.52,.06,1.93],maple,[0,deck-.03,0],base,.03)
 // The board lands on the tyre. Carry the two journals in pierced cheeks
 // outside the tyre so its underside clears the pedestal.
 const x=3.12,r=.20,y=-(halfHeight+r+x*Math.sin(angle))/Math.cos(angle)
 const saddle=new T.Shape(),bore=new T.Path(),journal=.126
 saddle.absarc(0,0,.166,0,Math.PI,false)
 saddle.lineTo(-.166,-.212)
 saddle.lineTo(.166,-.212)
 saddle.closePath()
 bore.absarc(0,0,journal+.009,0,Math.PI*2,true)
 saddle.holes.push(bore)
 const support=new T.ExtrudeGeometry(saddle,{depth:.062,curveSegments:24,
  bevelSize:.006,bevelThickness:.005,bevelSegments:1})
 support.translate(0,0,-.031)
 support.computeBoundingBox()
 const seat=y+support.boundingBox.min.y
 const bearings=new T.InstancedMesh(support,jade,4)
 base.add(bearings)
 // A shallow socket keeps the screw below the journal rim. The solid
 // section still runs from the tyre past the middle of the bearing.
 const shoulder=.4381,headScale=.4
 const journalEnd=new T.LatheGeometry([[0,.395],[journal,.395],[journal,.474],
  [.084,.474],[.084,shoulder],[0,shoulder]].map(p=>new T.Vector2(...p)),48)
 let index=0
 for(const s of sides){
  for(const z of [-.71,.71]){
   cyl('y',.17,.10,rubber,[s*3.28,deck-.33,z],base)
   bolt([s*3.46,deck+.006,z],base,.054,'y')
  }
  soft([.53,seat-deck,1.052],jade,[s*x,(deck+seat)/2,0],base,.045)
  // Align a tyre vertex with the beam normal at the limiting angle.
  const stop=named(cyl('z',r,.79,rubber,[s*x,y,0],base),'stop-'+s)
  stop.rotation.order='ZXY';stop.rotation.z=-s*angle
  for(const end of sides){
   bearings.setMatrixAt(index++,new T.Matrix4().makeTranslation(s*x,y,end*.435))
   mesh(journalEnd,maple,[s*x,y,0],base).rotation.x=end*Math.PI/2
   const screw=bolt([s*x,y,end*(shoulder+.006*headScale)],base,.059)
   screw.rotation.y=end<0?Math.PI:0
   screw.scale.z=headScale
  }
 }

 // Two stationary flanged bushings and two rotating shaft ends. Each
 // needle has its own pierced hub and clears both the scale and flange.
 const sleeve=new T.LatheGeometry([[.096,-.14],[.14,-.14],[.14,-.1],
  [.128,-.1],[.128,.1],[.26,.1],[.26,.121],[.247,.134],[.096,.134],
  [.096,-.14]].map(v=>new T.Vector2(...v)),40)
 const pivot=new T.Path()
 pivot.absarc(0,0,.16,0,2*Math.PI,true)
 const pointer=new T.Shape(),hubHole=new T.Path()
 const cut=Math.asin(.028/.183)
 pointer.absarc(0,0,.183,cut-Math.PI/2,1.5*Math.PI-cut)
 pointer.lineTo(-.065,-.99)
 pointer.lineTo(0,-1.15)
 pointer.lineTo(.065,-.99)
 pointer.closePath()
 hubHole.absarc(0,0,.092,0,Math.PI*2,true)
 pointer.holes.push(hubHole)
 for(const s of sides){
  const face=group([0,0,s*.70],base)
  if(s<0)face.rotation.y=Math.PI
  const cheek=new T.Shape()
  cheek.moveTo(-.76,deck+.17)
  cheek.lineTo(-.288,.08)
  cheek.quadraticCurveTo(-.23,.30,0,.30)
  cheek.quadraticCurveTo(.23,.30,.288,.08)
  cheek.lineTo(.76,deck+.17)
  cheek.closePath()
  cheek.holes.push(pivot)
  const plate=shape(cheek,.14,jade,[0,0,0],face,.03)
  plate.geometry.computeBoundingBox()
  const plinth=plate.geometry.boundingBox.min.y-deck
  soft([1.68,plinth,.37],navy,[0,deck+plinth/2,0],face,.055)
  mesh(sleeve,navy,[0,0,0],face).rotation.x=Math.PI/2
  const shaft=group([0,0,.56*s],beam)
  if(s<0)shaft.rotation.y=Math.PI
  cyl('z',.09,.312,gold,[0,0,.156],shaft)
  cyl('z',.198,.046,gold,[0,0,.335],shaft,.179)
  bolt([0,0,.364],shaft,.108)
  for(const x of [-.565,.565])bolt([x,-1.41,.106],face,.061)
  // Fixed scale with a longer middle mark. Its needle turns with the beam.
  for(let j=-3;j<=3;j++){
   const a=j*angle/3
   box([j?.036:.055,j?.121:.18,.023],cream,[1.23*Math.sin(a),-1.23*Math.cos(a),.1115],face).rotation.z=a
  }
  shape(pointer,.028,red,[0,0,s*.858],beam,0).name='needle-'+s
 }
 soft([7.36,2*halfHeight,1.12],navy,[0,0,0],beam,.07).name='board'
 for(const s of sides){
  soft([.092,.37,1.07],maple,[3.726*s,0,0],beam,.046)
  for(const x of [-.52,.52,-1.56,1.56,-2.60,2.60]){
   box([.028,.166,.014],cream,[x,.046,.567*s],beam)
  }
 }

 const prints=new Map()
 function stamp(label,w,h,p,parent,color,rx=0,ry=0){
  const key=label+color
  if(!prints.has(key))prints.set(key,text(label,w,h,p,parent,color,rx,ry))
  else if(prints.get(key)){
   const copy=prints.get(key).clone()
   copy.position.set(...p);copy.rotation.set(rx,ry,0);parent.add(copy)
  }
 }
 function block(slot,y,h,m,label){
  const piece=named(group([0,y,0],slot),'load')
  soft([.72,h,.71],m,[0,h/2,0],piece,.055)
  for(const s of sides){
   stamp(label,.54,.222,[0,h/2,s*.357],piece,m===yellow?'#552d10':'#fffaf1',0,s<0?Math.PI:0)
  }
  return piece
 }
 for(const [i,mark] of marks.entries()){
  const slot=named(group([step*mark,0,0],beam),'slot-'+i)
  slot.userData.slot=i
  const side=mark<0?maple:jade
  soft([.89,.07,.92],side,[0,.235,0],slot,.035)
  for(const s of sides){
   soft([.82,.316,.044],side,[0,0,.582*s],slot,.022)
   stamp(String(Math.abs(mark)),.28,.317,[0,0,.606*s],slot,mark<0?'#472710':'#ffffff',0,s<0?Math.PI:0)
  }
  const id=values[i]
  if(!id){
   stamp('＋',.55,.53,[0,.272,0],slot,mark<0?'#623412':'#edfffa',-Math.PI/2)
  }else if(id<=3){
   for(let j=0;j<id;j++)block(slot,.27+j*.30,.30,yellow,'100 g')
  }else if(id===4){
   block(slot,.27,.50,blue,'200 g')
  }else{
   const weight=block(slot,.27,.59,red,'500 g')
   cyl('y',.118,.121,gold,[0,.6505,0],weight)
   cyl('y',.211,.103,red,[0,.7625,0],weight,.19)
  }
  pack(slot)
 }
 pack(base)
 pack(beam)
 batchSlots(beam)

 const {delta,inertia}=measure(values)
 // Constant initial torque in slow motion, then a perfectly inelastic stop.
 const duration=delta ? .225*Math.sqrt(inertia/Math.abs(delta)) : 1
 function update(t){
  const u=T.MathUtils.clamp(t/duration,0,1)
  beam.rotation.z=Math.sign(delta)*angle*u*u
 }
 return {root,update,duration:delta?duration:0}
}

export const lab={
 title:'积木跷跷板',
 intro:'轻的一边也能压下去吗？从中间的支点往外数，点选格子放上积木或砝码。',
 rule:'每 100 克算 1 份。每格的得分＝份数 × 离支点的格数。把同一边的得分相加，哪边分高哪边下沉，两边分数相等就平衡。',
 limit:'空板已调平，重物固定在格子上。得分只用来比较水平起步时的力矩。动画放慢，忽略摩擦和反弹，碰到挡轮就停。',
 source:['湖南省教育厅《探究杠杆的平衡条件》','https://jyt.hunan.gov.cn/jyt/sjyt/jyzbc/zbczcwj/syjx/202503/t20250303_33600704.html'],
 slots:marks.map(mark=>({name:(mark<0?'左':'右')+'边第 '+Math.abs(mark)+' 格',options})),
 presets:[
  {name:'轻的能赢吗',values:[1,0,0,4,0,0]},
  {name:'一块抵三块',values:[1,0,0,3,0,0]},
  {name:'合力平衡',values:[1,1,0,5,0,0]},
  {name:'一样重，放得远',values:[0,2,0,0,0,4]},
  {name:'空板',values:[0,0,0,0,0,0]}
 ],
 solve,create
}
