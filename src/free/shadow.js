import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {named,workshop} from '../instrument-parts.js'

// Distances and offsets are in centimetres. Both planes face the lamp.
const lights=[null,0,6,-6],cards=['空','圆片','方片','圆环']
const positions=[15,20,30],offsets=[0,4,-4,10],screens=[null,40,50,60]
const W=36,H=32,R=4,unit=.09,x0=-2.7,y0=.28
const cm=n=>Math.round(100*n)/100+' cm'
const direction=n=>n===0?'居中':(n>0?'上移 ':'下移 ')+cm(Math.abs(n))
const slots=[
 {name:'光源',options:['空','居中灯','高灯 · 上移 6 cm','低灯 · 下移 6 cm']},
 {name:'遮光片',options:['空','圆片 · 直径 8 cm','方片 · 边长 8 cm','圆环 · 外径 8 cm']},
 {name:'灯到片',options:positions.map(cm)},
 {name:'片的高度',options:offsets.map(direction)},
 {name:'灯到幕',options:screens.map(n=>n?cm(n):'空')}
]

function measure([l,card,d,h,s]){
 const light=lights[l],offset=offsets[h],distance=positions[d],screen=screens[s]
 const active=light!==null&&!!card&&screen!==null
 const scale=active?screen/distance:0
 // Compute each edge before rounding. Keeping the numerator integral also
 // distinguishes exact tangency at the top of the screen from a thin strip.
 const project=p=>active?((distance-screen)*light+screen*p)/distance:0
 const center=project(offset)
 const radius=R*scale
 const top=project(offset+R),bottom=project(offset-R)
 // These shapes never extend past the left or right edge (R * 60/15 = 16).
 const visible=Math.max(0,Math.min(H/2,top)-Math.max(-H/2,bottom))
 const tangent=bottom===H/2||top===-H/2
 return {light,offset,card,distance,screen,active,scale,center,radius,visible,tangent}
}

function solve(values){
 const {light,offset,card,distance,screen,active,scale,center,radius,visible,tangent}=measure(values)
 const readings=[
  ['放大倍数',active?Math.round(scale*100)/100+' 倍':'—'],
  ['整影高度',active?cm(2*radius):'—'],
  ['幕上高度',active?cm(visible):'—'],
  ['影心位置',active?direction(center):'—']
 ]
 const show=(headline,detail)=>({headline,detail,readings})
 if(light===null)return show('先装一盏小灯','没有这盏灯的照明，不能在幕上分辨出它照出的影子。')
 if(!screen)return show('还没有幕布',card?'挡片仍会挡住一部分光。在右边装一块幕布，才能量到这个位置的影子。':'装上幕布，再插入一张遮光片。看看幕布上哪一块会变暗。')
 if(!card)return show('整块幕布亮了','光能直接到达幕布。选一张遮光片，试试看能不能让幕布中央变暗。')
 const route='灯到幕 '+cm(screen)+'，灯到片 '+cm(distance)+'。'
 if(tangent)return show('影子刚好碰到幕边',route+'影子从幕布'+(center>0?'上':'下')+'边开始向外伸，幕内没有暗区，所以幕上高度是 0 cm。把遮光片往中间移一移。')
 if(!visible)return show('影子没有落到幕内',route+'影子中心会在幕心'+(center>0?'上':'下')+'方 '+cm(Math.abs(center))+'，连最近的影边也没有进入幕内。把遮光片往中间移一移。')
 if(visible<2*radius-1e-8)return show('幕边裁掉了一截',route+'整影高 '+cm(2*radius)+'，其中 '+cm(2*radius-visible)+' 在幕布'+(center>0?'上':'下')+'边以外。幕上高度只量留在幕内的部分。')
 const opening=card===3?'中间的孔直径 4 cm，亮圆直径 '+cm(radius)+'。':''
 return show(cards[card]+'的影子完整落在幕上',route+'用前一个距离除以后一个，再乘挡片高度 8 cm，就能算出整影高度。'+opening+(offset===light?'':'影心位置从幕布中线量起。'))
}

export const lab={
 title:'光影剧场',
 intro:'把圆环放在灯和幕布之间。挪一挪灯，看看能不能让影子碰到幕边。拖动装置，从幕布背面也能看影子。',
 rule:'光在这里沿直线走。挡片拦住的光到不了幕布，对应的位置就变暗了。橙线和亮点帮你追踪光路。灯到片、灯到幕都沿底座上的尺子量。幕上每格边长 2 cm，横线经过幕心。整影高度按幕布足够大来算。',
 limit:'幕布宽 36 cm、高 32 cm。小灯看成一个发光点，挡片薄且与幕布平行。忽略夹具、透明片、反光和环境光的影响。亮点的速度和幕布明暗只作示意，读数最多保留两位小数。',
 source:['肯塔基大学物理系 · 怎样改变影子的大小','https://www.pa.uky.edu/sciworks/courses/light/sh3.htm'],
 slots,
 presets:[
  {name:'光环',values:[1,3,1,0,3]},
  {name:'碰到幕边',values:[1,2,0,0,3]},
  {name:'高处的灯',values:[2,1,1,0,2]},
  {name:'影子出界',values:[1,1,0,3,3]},
  {name:'空台',values:[0,0,0,0,0]}
 ],
 solve,create
}

// Draw the transmission screen once per assembly. The map is shared by
// both sides. Its lower-left pixel corresponds to z = −18 and y = −16 cm.
function screenMaterial(basic,{light,visible,card,center,radius}){
 const dpi=16,w=W*dpi,h=H*dpi,bytes=new Uint8Array(4*w*h)
 const lit=light===null?[73,108,134]:[255,241,195]
 const dark=[34,53,98],grid=[78,149,153]
 const clamp=x=>Math.max(0,Math.min(1,x))
 for(let j=0;j<h;j++){
  const y=(j+.5)/dpi-H/2
  for(let i=0;i<w;i++){
   const z=(i+.5)/dpi-W/2
   let shadow=0
   if(visible){
    const r=card===2?Math.max(Math.abs(y-center),Math.abs(z)):Math.hypot(y-center,z)
    shadow=clamp((radius-r)*dpi+.5)*(card===3?clamp((r-radius/2)*dpi+.5):1)
   }
   const minor=i%(2*dpi)<2||j%(2*dpi)<2
   const line=Math.abs(y)<.072?.85:minor?.23:0
   const k=4*(j*w+i)
   for(let c=0;c<3;c++)bytes[k+c]=(lit[c]*(1-shadow)+dark[c]*shadow)*(1-line)+grid[c]*line
   bytes[k+3]=255
  }
 }
 const map=new T.DataTexture(bytes,w,h)
 map.colorSpace=T.SRGBColorSpace
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 const m=basic('#ffffff')
 m.map=map;m.toneMapped=false
 return m
}
function create(values){
 const state=measure(values)
 const {light,offset,card,distance,screen}=state
 const k=makeKit(),{root}=k
 root.scale.setScalar(.874)
 root.position.y=.415
 const {group,box,soft,mat,basic,cyl,sleeve,mesh,ball,text,face,pack,chrome,rubber,marine,mint,gold,white,steel}=workshop(k)
 const navy=mat('#153457',1,.38,.3),jade=mat('#087875'),coral=mat('#eb5456')
 const ice=basic('#9cf9e4'),lemon=basic('#ffdc74'),sides=[-1,1]
 const tag=(o,i)=>{o.userData.slot=i;return o}
 const actor=(name,i,x,y=0)=>tag(named(group([x,y,0]),name),i)
 const bolt=(x,y,z,g)=>{
  cyl('y',.069,.012,chrome,[x,y+.006,z],g,.069,24)
  cyl('y',.035,.003,rubber,[x,y+.0135,z],g,.035,6)
 }

 // The carriages sit on twin rails. Front panels remain selectable even
 // if an empty slot has no optical element to pick.
 const base=group()
 soft([7.78,.5,3.88],navy,[0,-1.83,0],base,.125)
 soft([7.64,.076,3.74],jade,[0,-1.542,0],base,.037)
 for(const side of sides){
  named(soft([6.96,.064,.16],steel,[0,-1.472,side*.94],base,.025),'底座钢轨')
  for(const x of [-3.53,3.53]){
   cyl('y',.197,.116,rubber,[x,-2.138,side*1.55],base)
   bolt(x,-1.504,side*1.63,base)
  }
 }
 for(let i=0;i<=60;i++){
  const x=x0+i*unit,major=i%5===0
  box([major?.027:.014,.006,major?.173:.082],major?lemon:white,[x,-1.501,1.283],base)
 }
 const ruler=face(5.701,.204,(ctx,w,h)=>{
  ctx.font='700 '+Math.floor(.81*h)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f8fffd'
  for(let i=0;i<=60;i+=10)ctx.fillText(String(i),w*(.5+(x0+i*unit)/5.701),h*.53,.301*420*.98)
 },[0,-1.492,1.563],base,-Math.PI/2,0,0,420)
 if(ruler)ruler.raycast=()=>{}
 text('cm',.351,.207,[3.19,-1.492,1.563],base,'#ebfffe',-Math.PI/2)
 pack(base)
 const labels=[slots[0].options[values[0]].split(' ·')[0],cards[card],cm(distance),direction(offset),screen?cm(screen):'空']
 // Render the repeated fascias once per material while the local solids
 // retain their exact pick area, even with no text or optical components.
 const buttons=new Map(),hit=new T.MeshBasicMaterial({visible:false})
 for(const [i,label] of labels.entries()){
  const key=actor(slots[i].name,i,(i-2)*1.47,-1.83)
  key.position.z=1.94
  for(const [color,node] of [[marine,soft([1.389,.386,.056],hit,[0,0,.028],key,.028)],
                           [navy,soft([1.328,.336,.018],hit,[0,0,.065],key,.009)]]){
   if(!buttons.has(color)){
    const batch=new T.InstancedMesh(node.geometry,color,labels.length)
    batch.raycast=()=>{}
    buttons.set(color,batch)
    root.add(batch)
   }
   buttons.get(color).setMatrixAt(i,new T.Matrix4().makeTranslation(key.position.clone().add(node.position)))
  }
  box([.052,.204,.012],[lemon,coral,ice,mint,ice][i],[-.581,0,.08],key)
  text(label,1.064,.238,[.045,0,.078],key)
 }

 function carriage(x,i,color){
  const part=actor(slots[i].name+'滑座',i,x)
  named(soft([.52,.156,2.272],navy,[0,-1.362,0],part,.052),'滑座横梁')
  // Opposed guide lips straddle each rail. Keep the shoe clear of the deck.
  const jaws=named(group([0,-1.464,0],part),'滑座导向爪')
  jaws.userData.assembly={name:jaws.name,note:'导向爪分列两条钢轨两侧，使滑座沿底尺方向移动。'}
  for(const side of sides)for(const dz of [-.108,.108]){
   box([.358,.048,.044],steel,[0,0,side*.94+dz],jaws)
  }
  pack(jaws)
  soft([.426,.049,1.538],color,[0,-1.2595,0],part,.023)
  for(const z of [-.948,.948])bolt(0,-1.284,z,part)
  box([.048,.079,.017],lemon,[0,-1.362,1.1445],part)
  pack(part)
  return part
 }
 const lamp=carriage(x0,0,gold)
 if(light!==null){
  const y=y0+light*unit
  const top=y-.464,bottom=-1.095
  cyl('y',.095,top-bottom,chrome,[0,(top+bottom)/2,0],lamp)
  cyl('y',.187,.14,marine,[0,bottom-.07,0],lamp)
  const head=actor('点光源',0,x0,y)
  // The lamp is cantilevered backward so only the emitter reaches x0.
  soft([.492,.094,.208],navy,[-.142,-.417,0],head,.034)
  // Match the bottom quarter of the barrel facet for facet. The flat
  // heel meets the post between the last cooling fin and the reflector.
  const barrelR=.232,facets=48,seatX=-.316,seatWidth=.134
  const cradle=new T.Shape()
  const arcPoint=(i,r)=>[r*Math.sin(i*2*Math.PI/facets),-r*Math.cos(i*2*Math.PI/facets)]
  cradle.moveTo(...arcPoint(-6,barrelR))
  for(let i=-5;i<=6;i++)cradle.lineTo(...arcPoint(i,barrelR))
  for(let i=6;i>=2;i--)cradle.lineTo(...arcPoint(i,.268))
  cradle.lineTo(.061,-.278);cradle.lineTo(-.061,-.278)
  for(let i=-2;i>=-6;i--)cradle.lineTo(...arcPoint(i,.268))
  cradle.closePath()
  const saddle=new T.ExtrudeGeometry(cradle,{depth:seatWidth,bevelEnabled:false})
  mesh(saddle.translate(0,0,-seatWidth/2),navy,[seatX,0,0],head).rotation.y=Math.PI/2
  cyl('y',.037,.092,chrome,[seatX,-.324,0],head,.051)
  cyl('x',barrelR,.55,marine,[-.486,0,0],head,barrelR,facets)
  cyl('x',.172,.062,navy,[-.792,0,0],head)
  for(let i=0;i<5;i++)sleeve('x',.232,.267,.033,chrome,[-.711+.076*i,0,0],head)
  cyl('x',.232,.146,gold,[-.138,0,0],head,.349)
  sleeve('x',.106,.349,.038,navy,[-.046,0,0],head)
  sleeve('x',.106,.289,.016,lemon,[-.019,0,0],head)
  cyl('x',.105,.065,basic('#fff4bd'),[-.0325,0,0],head)
  if(typeof document!=='undefined')k.glow([.04,0,0],'#ffe6a6',.95,head)
  pack(head)
 }

 const xCard=x0+distance*unit
 carriage(xCard,2,mint)
 if(card){
  const y=y0+offset*unit,r=R*unit
  const slide=actor('透明夹片',3,xCard)
  // An opaque mask on a clear upright slide. The frame only carries the
  // slide at the base, below the lowest useful ray, so it casts no false bar.
  const glass=named(box([.024,2.682,.982],mat('#99d6eb',.115,.12,.25),[.012,.242,0],slide),'透明片')
  glass.raycast=()=>{} // The mask can be picked through the glass from either side.
  for(const z of [-.48,.48])box([.008,2.65,.009],basic('#5589b4',.34),[-.004,.24,z],slide)
  soft([.072,.086,1.057],mint,[.012,1.626,0],slide,.028)
  soft([.125,.136,1.146],navy,[.012,-1.167,0],slide,.032)
  for(const side of sides){
   const handle=actor('调节钮'+side,3,xCard+.012,y)
   const clip=named(group([0,0,0],handle),'夹片边卡')
   clip.userData.assembly={name:clip.name,note:'边卡夹在透明片的边缘，两侧调节钮对齐遮光轮廓的中心高度。'}
   box([.102,.158,.036],marine,[0,0,side*.509],clip)
   // The recess on the lamp side clears the narrow raised edge stripe.
   box([.024,.158,.069],marine,[.024,0,side*.4565],clip)
   box([.016,.158,.069],marine,[-.028,0,side*.4565],clip)
   box([.008,.158,.048],marine,[-.016,0,side*.446],clip)
   pack(clip)
   cyl('z',.073,.074,gold,[0,0,side*.564],handle,.073,24)
   cyl('z',.058,.036,navy,[0,0,side*.619],handle)
  }
  const mask=actor('遮光轮廓',1,xCard,y)
  // The film lies on the lamp-facing surface with a real open centre.
  const polygon=card===2?new T.PlaneGeometry(2*r,2*r):
   card===3?new T.RingGeometry(r/2,r,96):new T.CircleGeometry(r,96)
  const dye=mat('#e54845',1,.18,.35)
  dye.side=T.DoubleSide
  // The mask is printed on the glass. Bias the depth samples, not the
  // physical mask plane, so even the steepest ray meets its actual edge.
  dye.polygonOffset=true;dye.polygonOffsetFactor=-1;dye.polygonOffsetUnits=-1
  mesh(polygon,dye,[0,0,0],mask).rotation.y=-Math.PI/2
  if(card===2){
   for(const side of sides){
    box([.002,.031,2*r],gold,[-.001,side*(r-.0155),0],mask)
    box([.002,2*r-.062,.031],gold,[-.001,0,side*(r-.0155)],mask)
   }
   pack(mask)
  }else{
   const border=lemon.clone()
   border.polygonOffset=true;border.polygonOffsetFactor=-2;border.polygonOffsetUnits=-2
   mesh(new T.RingGeometry(r-.025,r,96),border,[0,0,0],mask).rotation.y=-Math.PI/2
  }
 }

 if(screen){
  const x=x0+screen*unit,w=W*unit,h=H*unit
  const cloth=actor('投影幕',4,x,y0)
  named(mesh(new T.PlaneGeometry(w,h),screenMaterial(basic,state),[0,0,0],cloth),'幕面').rotation.y=-Math.PI/2
  // The frame is outside the active window. The lower crossbar rests on
  // the carriage cap, allowing the same support at every station.
  const foot=carriage(x,4,jade)
  box([.242,.041,1.408],navy,[0,-1.2145,0],foot)
  const divisions=named(group([0,0,0],cloth),'幕边双面刻度')
  divisions.userData.assembly={name:divisions.name,note:'正反两面共用幕心基准，每一格表示 2 cm。沿幕边数格可以量取幕内的影高。'}
  for(const side of sides){
   const z=side*(w/2+.061)
   soft([.145,h+.034,.122],jade,[0,-.017,z],cloth,.025)
   for(const face of sides){
    for(let j=-7;j<=7;j++){
     box([.009,.016,j%4?.046:.07],j%4?white:lemon,[face*.077,j*2*unit,z],divisions)
    }
    for(const end of sides)cyl('x',.028,.015,chrome,[face*.08,end*(h/2-.071),z],cloth,.028,16)
   }
  }
  pack(divisions)
  box([.146,.034,w],marine,[0,-h/2-.017,0],cloth)
  soft([.159,.106,w+.288],navy,[0,h/2+.053,0],cloth,.045)
  soft([.031,.043,w*.67],gold,[-.095,h/2+.05,0],cloth,.015)
  pack(cloth)
 }

 // Show rays grazing the edges of the ideal sheet. Terminate the guides
 // at the edge of the viewing window even if the projected point is outside.
 const rays=[],dotRadius=.038
 let pulses
 if(light!==null){
  const y=y0+light*unit
  const start=new T.Vector3(x0,y,0)
  const line=basic('#f39b16',.75),spark=basic('#ffbf18'),segments=[]
  function guide(dy,dz){
   const slope=(offset+dy-light)/distance,zSlope=dz/distance
   const t=Math.min(screen||60,slope?(Math.sign(slope)*H/2-light)/slope:Infinity)
   const point=x=>new T.Vector3(x0+x,y+x*slope,x*zSlope)
   const guide=named(group(),'光路')
   // Leave clearance for the thickness of the guides around the rim and
   // clamps. Only the central ray through the ring passes through the slide.
   const edge=!!(card&&(dy||dz))
   const tail=Math.min(t*unit-.012,slope?(Math.sign(slope)*(H/2*unit-.012)-light*unit)/slope:Infinity)
   const segment=(a,b)=>{
    const rod=k.rod(point(a),point(b),.009,line,guide)
    rod.layers.set(1)
    rod.updateMatrix()
    segments.push(rod.geometry.clone().applyMatrix4(rod.matrix))
   }
   if(edge)segment(.012,distance*unit-.036)
   segment(edge?distance*unit+.06:.012,tail)
   const dot=named(ball(dotRadius,spark,[0,0,0],guide),'追光点')
   dot.layers.set(1)
   rays.push({dot,start,stop:point(t*unit),edge})
  }
  if(!card){
   for(const dy of [-10,10])for(const dz of [-12,12]){
    const t=distance/(screen||60)
    guide(light-offset+(dy-light)*t,dz*t)
   }
  }else if(card===2){
   for(const dy of [-R,R])for(const dz of [-R,R])guide(dy,dz)
  }else{
   for(const side of sides){guide(side*R,0);guide(0,side*R)}
   if(card===3)guide(0,0)
  }
  // The calibrated centre lines remain available for picking. Their
  // transparent cylinders share the same two passes in the camera.
  const beams=named(mesh(mergeGeometries(segments),line),'光路描线')
  beams.raycast=()=>{}
  for(const g of segments)g.dispose()
  pulses=new T.InstancedMesh(rays[0].dot.geometry,spark,rays.length)
  pulses.name='追光点组'
  pulses.raycast=()=>{}
  pulses.frustumCulled=false
  pulses.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(pulses)
 }
 function update(t){
  const phase=(t%2.4)/2.4
  let count=0
  for(const [i,{dot,start,stop,edge}] of rays.entries()){
   const p=dot.position.lerpVectors(start,stop,(phase+(i+.5)/rays.length)%1)
   const clearance=Math.min(p.x-x0,stop.x-p.x,H/2*unit-Math.abs(p.y-y0),
    edge?Math.max(xCard-.024-p.x,p.x-xCard-.048):Infinity)
   dot.visible=clearance>0
   dot.scale.setScalar(Math.max(0,Math.min(1,clearance/dotRadius)))
   if(dot.visible){
    dot.updateMatrix()
    pulses.setMatrixAt(count++,dot.matrix)
   }
  }
  if(pulses){pulses.count=count;pulses.instanceMatrix.needsUpdate=true}
 }
 update(0)
 return {root,update,duration:rays.length?Infinity:0}
}
