import * as T from 'three'
import {makeKit,texture} from '../primitives.js'
import {workshop,named} from '../instrument-parts.js'

// Densities in g/cm³ refer to the complete sealed block before ballasting.
const liquids=[null,
 {name:'清水',rho:1,color:'#149de0'},
 {name:'植物油',rho:.9,color:'#eba01a'},
 {name:'浓盐水',rho:1.2,color:'#0cb7a1'}
]
const blocks=[null,
 {name:'松木',rho:.5,color:'#f4b54c'},
 {name:'硬木',rho:.8,color:'#bd5d2d'},
 {name:'树脂',rho:1.1,color:'#ed5541'}
]
const volumes=[500,750,1000]
const density=part=>part?part.name+' '+part.rho.toFixed(2)+' g/cm³':'空'
const slots=[
 {name:'液体',options:liquids.map(density)},
 {name:'浮块材料',options:blocks.map(density)},
 {name:'浮块体积',options:volumes.map(v=>v+' cm³')},
 {name:'内置配重',options:Array.from({length:9},(_,i)=>i?i+' 枚 · '+50*i+' g':'无')}
]
const g=10
const force=m=>m*g/1000
const fmt=(value,unit)=>Math.round(value*100)/100+(unit==='%'?'':' ')+unit
const N=m=>fmt(force(m),'N')
function measure([l,b,v,count]){
 const liquid=liquids[l],block=blocks[b],volume=volumes[v]
 const mass=block?Math.round(block.rho*volume)+count*50:0
 const capacity=liquid?Math.round(liquid.rho*volume):0
 const displaced=liquid?Math.min(volume,mass/liquid.rho):0
 return {liquid,block,volume,count,mass,capacity,displaced}
}

function solve(values){
 const {liquid,block,volume,mass,capacity,displaced}=measure(values)
 const readings=[['总重力',N(mass)],['静止时浮力',N(Math.min(mass,capacity))],
  ['排液体积',fmt(displaced,'cm³')],['浸入比例',fmt(100*displaced/volume,'%')]]
 const show=(headline,detail)=>({headline,detail,readings})
 if(!block)return show('等待放入浮块','选好材料和体积后，配重会装入浮块内部。每枚质量 50 g，浮块外形保持不变。')
 if(!liquid)return show('空槽内没有液体','浮块和配重的总质量为 '+mass+' g。选一种液体，从液面下松手试试。')
 const info='总质量 '+mass+' g，完全浸没时最多能排开 '+capacity+' g '+liquid.name+'。'
 if(mass>capacity)return show('下沉，落在格栅上',info+'浮力小于重力，格栅提供 '+N(mass-capacity)+' 的支持力。')
 if(mass===capacity)return show('悬浮在液体中',info+'浮力与重力平衡，浮块停在松手的深度。')
 return show('上浮后漂在液面',info+'静止时浮力等于重力，吃水深度为 '+fmt(5*displaced/volume,'cm')+'。')
}

export const lab={
 title:'浮沉与载重',
 intro:'每次加一枚配重，观察水线沿木块升高多少。换成浓盐水，同样的载重会让木块沉得更深吗？',
 rule:'浮力等于排开液体的重力，F浮 = ρ液 g V排。浮块从液面下静止释放。右侧两柱显示运动中的浮力和重力，下方读数对应最终静止状态。',
 limit:'取 g = 10 N/kg。密封浮块高 5 cm，标注的是空载平均密度。配重装在内部，浮块只做竖直运动。阻力和运动速度作示意，底部格栅允许液体流通。',
 source:['OpenStax《大学物理Ⅰ》14.4 阿基米德原理与浮力','https://openstax.org/books/university-physics-volume-1/pages/14-4-archimedes-principle-and-buoyancy'],
 slots,
 presets:[
  {name:'松木载重',values:[1,1,2,3]},
  {name:'恰好悬浮',values:[1,2,2,4]},
  {name:'再加一枚',values:[1,2,2,5]},
  {name:'换成盐水',values:[3,2,2,5]},
  {name:'空台',values:[0,0,0,0]}
 ],
 solve,create
}

// One centimetre is 0.2 scene units. The tank has a 31 × 16 cm bore.
// The grate is open below the block so the liquid still wets its underside.
const cm=.2,W=31*cm,D=16*cm,H=5*cm,B=10*cm
const floor=-1.45,grate=-1.29,level=.81,release=-.64
function motion({mass,capacity,volume,displaced}){
 const rise=volume*cm/(31*16)
 // Conservation of liquid volume: surface = level + rise × submerged fraction.
 const fraction=y=>T.MathUtils.clamp((level-y)/(H-rise),0,1)
 const end=mass>capacity?grate:mass===capacity?release:level-(H-rise)*displaced/volume
 const steps=[mass&&capacity?release:grate]
 // Integrate once at a fixed time step, then play the path in slow motion.
 // Linear and quadratic drag oppose the velocity. The grate absorbs impact.
 const hz=180,slow=3
 if(mass&&capacity&&mass!==capacity){
  let y=release,v=0
  for(let i=0;i<6*hz;i++){
   const a=g*100*cm*(capacity*fraction(y)/mass-1)-v*(12+4*Math.abs(v))
   v+=a/hz
   y+=v/hz
   if(y<=grate||Math.abs(v)<.001&&Math.abs(y-end)<.0001)break
   steps.push(y)
  }
  steps.push(end)
 }
 const duration=(steps.length-1)*slow/hz
 function frame(t){
  const p=t>=duration?steps.length-1:Math.max(0,t*hz/slow)
  const y=T.MathUtils.lerp(steps[Math.floor(p)],steps[Math.ceil(p)],p%1)
  const f=mass&&capacity?fraction(y):0
  return {y,f,surface:level+rise*f}
 }
 return {frame,duration}
}

function create(values){
 const state=measure(values)
 const {liquid,block,volume,count,mass,capacity}=state
 const {frame,duration}=motion(state)
 const k=makeKit(),{root}=k
 root.position.y=.29
 root.scale.setScalar(.95)
 const {group,box,soft,mat,basic,cyl,mesh,bolt,pack,text,chrome,rubber,gold,white}=workshop(k)
 const navy=mat('#143550',1,.44,.29),ocean=mat('#13778c'),pale=mat('#8acada')
 const aqua=basic('#55f4dd'),coral=basic('#ff8969')
 const tag=(o,i)=>{o.userData.slot=i;return o}
 const frameGroup=named(group(),'槽架')
 const tank=group([-.55,0,0],frameGroup)
 const rim=1.91,lo=floor+.06,hi=rim-.117/2,mid=(lo+hi)/2,wallH=hi-lo
 const width=volume/50*cm
 const sides=[-1,1]

 // Four selector plates run along the front edge of the instrument.
 soft([7.84,.648,3.79],navy,[0,floor-.386,0],frameGroup,.078)
 soft([7.7,.062,3.67],ocean,[0,floor-.031,0],frameGroup,.03)
 for(const s of sides)for(const t of sides){
  cyl('y',.225,.125,rubber,[s*3.43,floor-.7725,t*1.49],frameGroup)
 }
 const captions=[liquid?.name||'加液体',block?.name||'选浮块',volume+' cm³','+'+count*50+' g']
 const accents=[liquid?.color,block?.color,'#8bcde0','#f8bb5c']
 for(const [i,label] of captions.entries()){
  const plate=tag(named(group([(i-1.5)*1.84,-1.805,1.931]),slots[i].name),i)
  soft([1.72,.479,.072],ocean,[0,0,0],plate,.036)
  soft([1.674,.425,.034],navy,[0,0,.053],plate,.017)
  soft([.072,.27,.017],accents[i]||white,[-.706,0,.0785],plate,.008)
  text(label,1.19,.293,[.047,0,.072],plate)
 }

 // The tank has four clear panes, a metal edge and a perforated support.
 const glass=mat('#a3deeb',.073,.18,.12)
 // Cut out the inner quarter of both the post and its end fittings.
 // The two flat faces seat against the outside of the glass corner.
 function cornerSection(r,h,m){
  const arc=new T.CylinderGeometry(r,r,h,48,1,false,-Math.PI/2,1.5*Math.PI)
  const flat=new T.PlaneGeometry(r,h)
  return (post,y)=>{
   mesh(arc,m,[0,y,0],post)
   mesh(flat,m,[-r/2,y,0],post).rotation.y=Math.PI
   mesh(flat,m,[0,y,-r/2],post).rotation.y=-Math.PI/2
  }
 }
 // A continuous ring leaves the bore open. Both panes and the corner
 // fittings seat between the rings, with no glass buried in the frame.
 const rectangle=(x,z)=>[[-x,-z],[x,-z],[x,z],[-x,z]].map(p=>new T.Vector2(...p))
 const border=new T.Shape(rectangle(W/2+.162,D/2+.162))
 border.holes.push(new T.Path(rectangle(W/2,D/2)))
 const rail=new T.ExtrudeGeometry(border,{depth:1,bevelEnabled:false})
 rail.rotateX(-Math.PI/2)
 for(const [name,y,h] of [['槽底围框',floor,lo-floor],['槽口围框',hi,.117]]){
  named(mesh(rail,ocean,[0,y,0],tank),name).scale.y=h
  for(const s of sides)box([W+.19,.024,.014],chrome,[0,y+h/2,s*(D/2+.169)],tank)
 }
 const cuffH=.13
 const shaft=cornerSection(.061,hi-lo-2*cuffH,chrome)
 const cuff=cornerSection(.094,cuffH,navy)
 for(const s of sides){
  named(box([W,wallH,.047],glass,[0,mid,s*(D/2+.0235)],tank),s>0?'前槽壁':'后槽壁')
  box([.047,wallH,D+.094],glass,[s*(W/2+.0235),mid,0],tank)
  for(const t of sides){
   const x=s*(W/2+.047),z=t*(D/2+.047)
   const post=group([x,0,z],tank)
   post.rotation.y=Math.atan2(s,t)-Math.PI/4
   shaft(post,(lo+hi)/2)
   for(const y of [lo+cuffH/2,hi-cuffH/2])cuff(post,y)
   bolt([x,rim+.117/2+.006,z],tank,.061,'y')
  }
 }
 for(const s of sides){
  box([5.9,.087,.159],ocean,[0,floor+.0435,s*1.296],tank)
  // The perimeter ties both ends of the slats to the bearing rails.
  // Leave the centre slots open, with no lip above the landing plane.
  box([5.9,.073,.08],ocean,[0,grate-.0365,s*(D/2-.055)],tank)
  box([.119,.073,D-.03],ocean,[s*3.0095,grate-.0365,0],tank)
 }
 for(let i=-9;i<=9;i++)box([.17,.073,D-.19],pale,[i*.316,grate-.0365,0],tank)
 // Half-centimetre divisions above the grate. The moving pointer is
 // connected to the free surface, not the block's centre.
 soft([.415,3.14,.06],navy,[-2.762,grate+1.47,1.677],tank,.02)
 for(let j=0;j<=30;j++){
  const major=j%5===0
  box([major?.218:.10,.016,.008],white,[-2.56-(major?.109:.05),grate+j*.10,1.711],tank)
  if(j%10===0)text(String(j/2),.19,.177,[-2.869,grate+j*.10,1.72],tank)
 }
 // A rail along the ruler's right edge bridges the pane and the slider.
 // Keep the arm short enough to leave the divisions visible.
 const paneZ=D/2+.047,sliderZ=1.72
 named(box([.04,3.04,sliderZ-paneZ],ocean,[-2.5345,grate+1.50,(sliderZ+paneZ)/2],tank),'液位标导轨')
 const pointer=tag(named(group([tank.position.x-2.42,0,sliderZ+.02]),'液位标'),0)
 pointer.visible=!!liquid
 soft([.34,.050,.04],gold,[0,0,0],pointer,.018)
 cyl('z',.076,.035,gold,[.143,0,.0375],pointer)

 // Live force meters share one scale and one zero. The lower numeric
 // readouts in the surrounding studio report equilibrium only.
 const gauge=group([3.283,0,1.278],frameGroup)
 soft([1.027,3.337,.446],navy,[0,.3415,-.015],gauge,.059)
 // A flanged foot and rear service panel stay behind the force scales.
 soft([1.102,.123,.611],ocean,[0,floor+.0615,0],gauge,.028)
 box([.836,3.027,.035],ocean,[0,.317,-.2555],gauge)
 box([.682,2.881,.019],navy,[0,.317,-.2825],gauge)
 for(const x of [-.381,.381])for(const y of [-1.148,1.782])
  bolt([x,y,-.279],gauge,.026).rotation.y=Math.PI
 soft([.931,3.248,.048],ocean,[0,.321,.232],gauge,.024)
 soft([.883,3.189,.036],rubber,[0,.3175,.274],gauge,.018)
 const unit=.162,zero=-.82
 for(let i=0;i<=15;i++){
  const y=zero+i*unit
  box([i%5?.059:.154,.017,.007],pale,[0,y,.2955],gauge)
  if(i%5===0)text(String(i),.207,.153,[0,y+.084,.307],gauge)
 }
 const bars=sides.map(s=>{
  const x=s*.27,color=s<0?aqua:coral
  soft([.18,15*unit,.027],navy,[x,zero+7.5*unit,.3055],gauge,.013)
  text(s<0?'浮力':'重力',.399,.229,[x,-1.063,.326],gauge,s<0?'#63ffeb':'#ffa07c')
  return named(box([.166,1,.018],color,[x,zero,.328],gauge),s<0?'浮力柱':'重力柱')
 })
 text('N',.18,.16,[0,-1.176,.32],gauge)
 pack(frameGroup)

 // The central surface patch disappears as the block breaks through.
 const water=group([-.55,0,0])
 const walls=group([0,floor,0],water)
 const surface=named(group(undefined,water),'液面')
 let lid
 if(liquid){
  const side=basic(liquid.color,.36),top=mat(liquid.color,.4,.12,.16)
  if(typeof document!=='undefined'){
   side.map=texture(8,256,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,0,h)
    gradient.addColorStop(0,'#ffffffb0')
    gradient.addColorStop(.22,'#ffffff73')
    gradient.addColorStop(.93,'#aec8dfd1')
    gradient.addColorStop(1,'#759fbd')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,w,h)
   })
  }
  side.forceSinglePass=top.forceSinglePass=true
  const strips=[],ends=[],edges=[]
  const tile=(w,d,x,z)=>new T.Shape(rectangle(w/2,d/2).map(p=>p.add(new T.Vector2(x,-z))))
  // Pick liquid on the rear pane and outer surface. Leave the front pane
  // and centre clear for the immersed block and its ballast indicators.
  for(const s of sides){
   const pane=mesh(new T.PlaneGeometry(W,1),side,[0,.5,s*D/2],walls)
   if(s<0)tag(pane,0)
   mesh(new T.PlaneGeometry(D,1),side,[s*W/2,.5,0],walls).rotation.y=Math.PI/2
   // Keep the front highlights beside the block, clear of its indicators.
   if(s<0||!block)strips.push(tile(W-.036,.016,0,s*(D/2-.01)))
   if(block)strips.push(tile((W-width)/2-.018,.016,s*((W+width)/4-.009),D/2-.01))
   strips.push(tile(.016,D-.004,s*(W/2-.01),0))
   ends.push(tile(W,(D-B)/2,0,s*(D+B)/4))
   edges.push(tile((W-width)/2,B,s*(W+width)/4,0))
  }
  const borderLight=new T.ExtrudeGeometry(strips,{depth:.018,bevelEnabled:false})
  mesh(borderLight.rotateX(-Math.PI/2),basic('#e1ffff',.35),[0,-.009,0],surface)
  const patch=tiles=>mesh(new T.ShapeGeometry(tiles).rotateX(-Math.PI/2),top,[0,0,0],surface)
  patch(ends)
  tag(patch(edges),0)
  lid=named(patch(tile(width,B,0,0)),'浮块上方液面')
 }

 const body=named(group([-.55,0,0]),'密封浮块')
 const waterline=named(group(undefined,body),'吃水线')
 if(block){
  const skin=mat(block.color,1,.06,.48)
  if(values[1]!==3&&typeof document!=='undefined'){
   skin.map=texture(768,288,(ctx,w,h)=>{
    ctx.fillStyle='white'
    ctx.fillRect(0,0,w,h)
    for(let i=0;i<82;i++){
     ctx.strokeStyle=i%4?'#88300035':'#88300016'
     ctx.lineWidth=1+(i%5===0?2:0)
     ctx.beginPath()
     for(let x=0;x<=w;x+=8)ctx.lineTo(x,i*h/81+Math.sin(.011*x+i*.13)*5+Math.sin(.028*x+i*.3)*2)
     ctx.stroke()
    }
   })
  }
  const hull=tag(named(group(undefined,body),'块体'),1)
  // Recess the volume label below the upper face so the free surface
  // can close over the entire block at the instant of full immersion.
  const inset=.004,core=width-.642,trim=new T.Shape(rectangle(core/2,B/2))
  trim.holes.push(new T.Path(rectangle(1.211/2,.459/2)))
  box([core,H-inset,B],skin,[0,(H-inset)/2,0],hull)
  const cover=new T.ExtrudeGeometry(trim,{depth:inset,bevelEnabled:false})
  mesh(cover.rotateX(-Math.PI/2),skin,[0,H-inset,0],hull)
  const whiteLine=basic('#efffff')
  // Leave the ballast window clear, including when a row of lights is
  // exactly at the free surface. Both draft scales still meet the line.
  const dialWidth=1.211,span=width+.007,segment=(span-dialWidth)/2-.01
  box([span,.028,.003],whiteLine,[0,0,-B/2-.008],waterline)
  for(const s of sides){
   const x=s*(width/2-.197)
   box([.248,H,B],navy,[x,H/2,0],hull)
   soft([.073,H,B],skin,[s*(width/2-.0365),H/2,0],hull,.025)
   // Read the same draft from either pane. The moving white line is
   // in front of both engraved scales, including at exact divisions.
   for(let i=1;i<=9;i++)for(const face of sides)
    box([i%2?.09:.211,.019,.0045],white,[x,i/10,face*(B/2+.00225)],body)
   box([segment,.028,.003],whiteLine,[s*(span-segment)/2,0,B/2+.008],waterline)
   box([.003,.028,B+.013],whiteLine,[s*(width/2+.002),0,0],waterline)
  }
  const size=tag(named(group([0,H-inset,0],body),'体积铭牌'),2)
  size.scale.y=.25
  soft([1.211,.011,.459],navy,[0,.0055,0],size,.005)
  text(volume+' cm³',1.056,.29,[0,.015,0],size,'#fff8ed',-Math.PI/2)
  const dials=tag(named(group([0,.5,B/2],body),'配重指示窗'),3)
  dials.scale.z=.1
  soft([dialWidth,.655,.022],navy,[0,0,.011],dials,.011)
  const lamp=new T.CylinderGeometry(.12,.12,.012,32)
  const lens=new T.CylinderGeometry(.076,.076,.01,28)
  for(let i=0;i<8;i++){
   const x=(i%4-1.5)*.28,y=i<4?-.151:.151
   mesh(lamp,i<count?gold:ocean,[x,y,.028],dials).rotation.x=Math.PI/2
   if(i<count)mesh(lens,'#ffcf69',[x,y,.039],dials).rotation.x=Math.PI/2
  }
  pack(waterline)
  pack(hull)
  pack(body)
 }
 function update(t){
  const {y,f,surface:h}=frame(t)
  body.position.y=y
  walls.scale.y=h-floor
  pointer.position.y=surface.position.y=h
  if(lid)lid.visible=f===1||!block
  waterline.visible=f>0&&f<1
  waterline.position.y=f*H
  waterline.scale.y=waterline.visible?Math.min(1,f*H/.014,(1-f)*H/.014):1
  bars.forEach((bar,i)=>{
   const n=force(i?mass:f*capacity)
   bar.visible=n>0
   bar.scale.y=n*unit
   bar.position.y=zero+n*unit/2
  })
 }
 update(0)
 return {root,update,duration}
}
