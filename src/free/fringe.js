import * as T from 'three'
import {makeKit,texture} from '../primitives.js'

const colors=['#738897','#5d89ff','#18ebbd','#ffad36','#ff4f40']
const wavelengths=[0,450,500,600,650] // nm
const separations=[.1,.125,.15,.2],widths=[.025,.04,.05,.075] // mm
const distances=[0,1,1.5,2,2.5,3] // m
const probes=[0,1.25,2.5,3,4,5,6,7.5,8,10,12,15,16,18,20,24,-1.25,-2.5,-5,-7.5,-10,-15,-20,-24]
const names=['空座','单缝','等强双缝','上缝半振幅','上缝反相']
const mm=n=>Number(n.toFixed(3))+' mm'
const pct=n=>n>0&&n<.0001?'<0.01%':Number((100*n).toFixed(2))+'%'
const plane=24
export const lab={
 title:'双缝干涉',
 intro:'亮纹为什么会消失？换一块缝片，沿屏移动黄标，对照彩色条纹、白色虚线和探针光强。',
 rule:'用同一长度单位表示波长 λ、屏距 L、缝宽 a 和缝心距 d。单缝第一暗纹距中心 b=λL/a。白色虚线表示单缝衍射包络 [sin(πy/b)/(πy/b)]²，中心取 1。双缝的干涉周期 p=λL/d。探针在中央上方时，上缝的光路较短，橙针相对下缝蓝针超前 2πy/p。上缝反相时再加 π。把包络乘以干涉因子就得到相对光强。等强双缝的因子为 cos²(πy/p)，上缝反相时为 sin²(πy/p)，上缝振幅减半时为 [1.25+cos(2πy/p)]/2.25。',
 limit:'相干单色平面波正入射，采用长缝、远场和小角近似。显示范围为 ±24 mm，光屏向上、图表向右为正。双缝以各自振幅不变且同相时的中心光强为 100%，单缝以自身中心为准。条纹按光强的平方根着色以显示弱光，比较读数请看彩色曲线。缝片与光屏分别放大，光点只示意传播方向。转针已放慢，长度表示相对振幅，逆时针为相位超前方向。',
 source:['OpenStax《大学物理》第三卷 §4.3 · 双缝衍射与缺级','https://openstax.org/books/university-physics-volume-3/pages/4-3-double-slit-diffraction'],
 slots:[
  {name:'光源',options:['空座','蓝光 450 nm','青光 500 nm','橙光 600 nm','红光 650 nm']},
  {name:'缝片',options:names},
  {name:'缝心距 d',options:separations.map(mm)},
  {name:'缝宽 a',options:widths.map(mm)},
  {name:'屏距 L',options:distances.map(d=>d?d+' m':'移走光屏')},
  {name:'探针 y',options:probes.map(mm)}
 ],
 presets:[
  {name:'双缝亮纹',values:[2,2,3,2,2,7]},
  {name:'单缝衍射',values:[3,1,0,3,2,10]},
  {name:'缺级',values:[2,2,2,2,2,11]},
  {name:'反相',values:[2,4,1,1,1,0]},
  {name:'不等强',values:[2,3,3,2,1,1]}
 ],
 solve,create
}

// λ(nm) × L(m) × 10⁻³ → mm²。先求探针处两缝的振幅和相差，
// 再按最大可能同相中心强度归一化，同一函数同时驱动光屏、曲线和表计。
export function trace([lamp,mask,sep,width,screen,probe]){
 const lambda=wavelengths[lamp],d=separations[sep],a=widths[width],L=distances[screen],y=probes[probe]
 const state={lambda,d,a,L,y,mask}
 if(!lambda||!mask||!L)return {...state,measurable:false}
 const b=lambda*L*.001/a,p=mask>1?lambda*L*.001/d:null
 const ratio=mask===1?0:mask===3?.5:1
 function sample(position){
  const beta=Math.PI*position/b
  const amp=beta===0?1:Math.sin(beta)/beta
  const phase=p?2*position/p+(mask===4?1:0):0 // 单位 π
  const envelope=Math.abs(amp)<1e-12?0:amp*amp
  const factor=(1+ratio*ratio+2*ratio*Math.cos(Math.PI*phase))/(1+ratio)**2
  return {phase,envelope,factor,I:factor*envelope}
 }
 return {...state,measurable:true,b,p,ratio,sample,...sample(y)}
}
function solve(values){
 const t=trace(values)
 const readings=[
  ['干涉周期',t.p?mm(t.p):'—'],
  ['包络首暗',t.b?mm(t.b):'—'],
  ['探针包络',t.measurable?pct(t.envelope):'—'],
  ['探针光强',t.measurable?pct(t.I):'—']
 ]
 const result=(headline,detail)=>({headline,detail,readings})
 if(!t.lambda)return result('尚未点亮光源','选择一种单色光，装上缝片和光屏。没有入射光时无法测量相对光强。')
 if(!t.mask)return result('缺少缝片','光沿原方向前进。装上单缝先看衍射包络，再换双缝，找出新增的细纹。')
 if(!t.L)return result('尚未放置光屏','选择一个屏距接收光。没有接收面，探针无法读出条纹的位置和光强。')
 const intro='探针在 '+mm(t.y)+'。'
 const detail=t.b>plane?'包络第一条暗纹在显示范围外，可缩短屏距或加宽狭缝。':'白色虚线在 ±'+mm(t.b)+' 首次降到零。'
 if(!t.envelope){
  const dark=intro+'每条缝内各处的光在这个方向上恰好抵消，合振幅为零。'
  if(t.p&&t.factor===1)return result('这个同相方向出现缺级',dark+'即使干涉因子为 100%，光强仍然为零。')
  return result('探针落在衍射零点',dark+detail)
 }
 if(!t.p)return result('单缝只留下衍射包络',intro+'缝心距只对双缝有意义。'+detail)
 // 以蓝针为基准，整周折回到 (−π, π]。先舍入再判断边界，避免同相显示成 2π。
 const delta=Number((t.phase-2*Math.round(t.phase/2)).toFixed(3))
 const angle=Math.abs(delta)===1?'π':delta?delta+'π':'0'
 const phase='上缝相对下缝的相位差为 '+angle+'（略去整周期），干涉因子 '+pct(t.factor)+'。'
 const title=t.factor===0?'两束光在探针处相消':t.factor===1?'两束光在探针处同相':t.mask===3?'两束光振幅不等':'包络和干涉共同决定亮度'
 return result(title,intro+phase+detail)
}

const at=(position,span)=>span*.5*(1+position/plane)
// Only pool identical stationary fittings on the same selectable part.
function fittings(items){
 const {geometry,material,parent}=items[0]
 const batch=new T.InstancedMesh(geometry,material,items.length)
 items.forEach((part,i)=>{
  part.updateMatrix()
  batch.setMatrixAt(i,part.matrix)
  part.removeFromParent()
 })
 parent.add(batch)
}
function displayFace(k,color){
 // Print flush with the bezel. A depth bias keeps the coplanar image
 // readable at grazing angles without a floating gap around the edge.
 const face=k.basic(color)
 face.polygonOffset=true
 face.polygonOffsetFactor=-1
 face.polygonOffsetUnits=-1
 return face
}
function monitor(k,t,color,moves,navy,steel){
 const {root,group,mesh,box,soft,basic,ball}=k
 const panel=group([0,1.275,-1.035])
 panel.name='强度分析仪'
 panel.userData.slot=5
 const feet=[],posts=[],clips=[],screws=[]
 for(const side of [-1,1]){
  feet.push(soft([.57,.087,.56],navy,[side*3.12,-1.605,-1.035],root,.038))
  posts.push(soft([.16,1.8165,.17],steel,[side*3.12,-.65325,-1.035],root,.034))
  // Clamp the rear of the analyser to the posts below the panel seam.
  clips.push(box([.133,.19,.0325],steel,[side*3.12,.16,-1.13625],root))
  box([.214,.559,.045],navy,[side*3.12,.3445,-1.175],root)
  for(const y of [.16,.528])screws.push(box([.092,.053,.012],steel,[side*3.12,y,-1.2035],root))
 }
 for(const set of [feet,posts,clips,screws])fittings(set)
 soft([7.65,2.04,.235],navy,[0,0,0],panel,.095)
 soft([7.49,1.91,.052],steel,[0,0,.1435],panel,.024)
 fittings([-.63,.63].map(y=>box([5.65,.071,.039],steel,[0,y,-.137],panel)))
 const face=displayFace(k,'#0b2139')
 if(typeof document!=='undefined'){
  face.color.set('#ffffff')
  face.map=texture(1480,360,(g,w,h)=>{
   g.fillStyle='#06162b';g.fillRect(0,0,w,h)
   g.fillStyle='#adcee5';g.textAlign='center';g.font='bold 36px sans-serif'
   if(!t.measurable){
    g.fillText(!t.lambda?'请选择光源':!t.mask?'请装入缝片':'请放上光屏',w/2,190)
    return
   }
   const W=1024,x0=73
   const draw=(last,line,width)=>{
    g.lineWidth=width;g.strokeStyle=line;g.beginPath()
    for(let x=0;x<=W;x++){
     const s=t.sample((x*2/W-1)*plane)
     g.lineTo(x+x0,245-136*s[last])
    }
    g.stroke()
   }
   for(let x=0;x<W;x++){
    const s=t.sample(((x+.5)*2/W-1)*plane)
    g.fillStyle=color;g.globalAlpha=Math.sqrt(s.I)
    g.fillRect(x+x0,17,1,68)
   }
   g.globalAlpha=1
   for(let i=-24;i<=24;i+=2){
    const x=x0+at(i,W)
    g.fillStyle='#375675';g.fillRect(x-1,98,2,i%8?156:164)
    if(i%8)continue
    g.fillStyle='#bad8eb';g.fillText(String(i),x,301)
   }
   g.font='600 32px sans-serif'
   g.fillText('y  /  mm',x0+W/2,345)
   g.fillStyle='#365477';g.fillRect(x0,244,W,2)
   g.font='600 25px sans-serif';g.fillStyle='#bad8eb'
   g.fillText('100%',35,119,66);g.fillText('0%',35,253)
   draw('I',color,6)
   g.setLineDash([15,8]);draw('envelope','#e9f9ff',3);g.setLineDash([])
   const pointer=x0+at(t.y,W)
   g.fillStyle='#ffc451';g.fillRect(pointer-2,11,4,241)
   g.beginPath();g.arc(pointer,245-136*t.I,9,0,Math.PI*2);g.fill()
   g.font='bold 39px sans-serif'
   g.fillText(mm(t.y),1300,57)
   g.fillStyle='#ffffff';g.font='bold 47px sans-serif'
   g.fillText(pct(t.I),1300,339)
   g.strokeStyle='#446179';g.lineWidth=3
   g.beginPath();g.arc(1300,180,102,0,Math.PI*2);g.stroke()
  })
 }
 const surface=.1435+.052/2
 mesh(new T.PlaneGeometry(7.4,1.8),face,[0,0,surface],panel).name='条纹图'
 if(!t.measurable)return
 // 表针依次贴合表盘，轴帽随实际针数落在最上层，斜视时也共用同一读数原点。
 const origin=group([2.8,0,surface],panel),thickness=.006
 let depth=0
 for(const i of t.p?[0,1]:[0]){
  const amplitude=Math.sqrt(t.envelope)*(i?t.ratio:1)
  if(!amplitude)continue
  const pointer=group([0,0,depth+thickness/2],origin)
  pointer.name='相位指针'+i
  const length=.476*amplitude
  box([length,i?.025:.051,thickness],basic(i?'#ffad44':'#6fdfff'),[length*.5,0,0],pointer)
  depth+=thickness
  moves.push(time=>{pointer.rotation.z=time*2.3+(i?t.phase*Math.PI:0)})
 }
 ball(.016,basic('#f2feff'),[0,0,depth+.016],origin).name='表针轴帽'
}

function create(values){
 const t=trace(values),k=makeKit(),moves=[]
 const {root,group,box,soft,cyl,mat,basic,mesh,ball,rod}=k
 const navy=mat('#152d46',1,.35,.33),blue=mat('#04639f',1,.36,.26)
 const steel=mat('#c1d6e9',1,.61,.26),ivory=mat('#eff5ed',1,.14,.31),brass=mat('#eba44c',1,.52,.28)
 const color=colors[values[0]],signal=basic(color),gold=basic('#ffc451')
 const peg=new T.CylinderGeometry(1,1,1,16)
 function cap(parent,x,y,z,r,h,m){
  const o=mesh(peg,m,[x,y,z],parent)
  o.scale.set(r,h,r)
  return o
 }
 const Y=-.52,Z=.375,X=-1.79,detector=X+1.645*(t.L||3)
 // The shoe bears on the crowns of the round rails. Two guide faces
 // below it leave .003 running clearance at the widest part of each rail.
 const railOffset=.295,railRadius=.05725,half=railOffset-railRadius-.003
 const flank=[[half-.012,0],[half,-.012],[half,-.081],[half-.017,-.098],
  [.166,-.098],[.146,-.078],[.146,-.046],[.134,-.034]]
 const outline=[...flank,...flank.slice().reverse().map(([z,y])=>[-z,y])]
 const section=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)))
 const guide=new T.ExtrudeGeometry(section,{depth:.71,bevelEnabled:false})
 guide.translate(0,0,-.355).rotateY(Math.PI/2)
 const station=(name,slot,x)=>{
  const g=group([x,Y,Z])
  g.name=name;g.userData.slot=slot
  soft([.815,.184,.88],blue,[0,-.878,0],g,.032).name='滑座'
  mesh(guide,brass,[0,-.97,0],g).name='滑座导向块'
  for(const z of [-.28,.28])fittings([-1,1].map(side=>cap(g,side*.29,-.7725,z,.053,.027,brass)))
  cyl(.114,.132,.103,navy,[0,-.7345,0],g)
  return g
 }
 function mount(parent,top){
  if(top)rod([0,-.683,0],[0,top,0],.075,steel,parent)
  else{
   box([.145,.012,.025],gold,[0,-.677,0],parent)
   for(const s of [-1,1])box([.025,.012,.06],gold,[0,-.677,s*.0425],parent)
  }
 }
 function barrel(g,r,x,len,material){
  const part=cyl(r,r,len,material,[x,0,0],g)
  part.rotation.z=-Math.PI/2
 }
 // 左、右两个支脚和后立柱都落在同一块台面上，轨道与滑座相切。
 soft([7.84,.231,2.82],navy,[0,-1.824,0],root,.06)
 soft([7.89,.06,2.86],ivory,[0,-1.6785,0],root,.026)
 const feet=[],endCaps=[[],[]]
 for(const s of [-1,1]){
  for(const z of [-1.01,1.01])feet.push(cyl(.179,.197,.133,navy,[s*3.33,-2.006,z]))
  box([7.47,.044,.135],blue,[0,-1.6265,Z+s*railOffset])
  rod([-3.74,-1.54725,Z+s*railOffset],[3.74,-1.54725,Z+s*railOffset],railRadius,steel).name='滑轨'+s
  for(const sign of [-1,1]){
   box([.112,.211,.173],navy,[sign*3.796,-1.543,Z+s*railOffset]).name='挡块'+sign+'／'+s
   endCaps[sign<0?0:1].push(cap(root,sign*3.796,-1.4295,Z+s*railOffset,.04,.016,brass))
  }
 }
 for(const set of [feet,...endCaps])fittings(set)
 const dial=(id,x,option,position)=>{
  const g=group([x,-1.824,1.41])
  g.userData.slot=id;g.name=lab.slots[id].name
  for(const [r,z,d,m] of [[.107,.021,.042,steel],[.087,.054,.024,blue]]){
   cap(g,0,0,z,r,d,m).rotation.x=Math.PI/2
  }
  const index=group([0,0,.069],g)
  index.rotation.z=2.22-4.44*position
  box([.017,.072,.006],gold,[0,.043,0],index)
  if(typeof document!=='undefined'){
   const face=basic('#ffffff')
   face.map=texture(364,54,(c,w,h)=>{
    c.fillStyle='#152d46';c.fillRect(0,0,w,h)
    c.font='bold 44px sans-serif';c.fillStyle='#c9f1ff';c.fillText(option,7,44,w-14)
   })
   mesh(new T.PlaneGeometry(1.28,.186),face,[.783,0,.003],g)
  }
 }
 dial(2,-3.49,'d  '+(t.mask>1?mm(t.d):'—'),(t.d-.1)/.1)
 dial(3,-1.597,'a  '+(t.mask?mm(t.a):'—'),(t.a-.025)/.05)
 dial(4,.293,'L  '+(t.L?t.L+' m':'—'),t.L/3)
 dial(5,2.18,'y  '+(t.L?mm(t.y):'—'),at(t.y,1))

 const source=station('光源',0,-3.305)
 mount(source,t.lambda?-.537:null)
 if(t.lambda){
  // 沿轴分段装配灯筒、散热环与前端镜组，各段端面相接。
  let left=-.38
  for(const x of [-.344,-.26,-.176]){
   barrel(source,.537,(left+x-.019)/2,x-.019-left,ivory)
   barrel(source,.55,x,.038,navy)
   left=x+.019
  }
  barrel(source,.537,(left+.326)/2,.326-left,ivory)
  barrel(source,.55,.358,.064,blue)
  barrel(source,.519,.432,.084,brass)
  barrel(source,.485,.485,.022,signal)
  soft([.238,.15,.036],navy,[.10,0,.555],source,.014)
  box([.153,.05,.009],signal,[.10,0,.5775],source)
 }
 const plate=station('缝片',1,X)
 mount(plate,t.mask?-.6225:null)
 const scale=3.1
 const centers=t.mask>1?[-t.d*scale/2,t.d*scale/2]:t.mask?[0]:[]
 if(t.mask){
  const wall=(lo,hi)=>{
   box([.104,hi-lo,.756],navy,[0,(lo+hi)/2,0],plate).name='遮光区'
  }
  let edge=-.6225
  for(const y of centers){
   wall(edge,y-t.a*scale/2)
   edge=y+t.a*scale/2
   if(y>0&&t.mask>=3){
    const film=mat(t.mask===3?'#203660':'#b780ff',.56,.04,.25)
    box([.019,t.a*scale,.756],film,[0,y,0],plate).name='调制片'
   }
  }
  wall(edge,.6225)
  for(const side of [-1,1]){
   soft([.171,1.245,.147],steel,[0,0,side*.4515],plate,.031)
   for(const y of [-.495,.495])cyl(.042,.042,.015,brass,[0,y,side*.5325],plate).rotation.x=Math.PI/2
  }
  for(const y of centers)for(const side of [-1,1]){
   box([.057,t.a*scale,.008],t.mask>=3&&y>0?gold:signal,[0,y,side*.529],plate).name='缝位标记'
  }
 }
 const screen=station('接收屏',4,detector+.08),faceX=.082
 mount(screen,t.L?-.65:null)
 if(t.L){
  soft([2*faceX,1.3,1.36],navy,[0,0,0],screen,.046)
  const face=displayFace(k,'#0a1d30')
  if(typeof document!=='undefined'){
   face.color.set('#ffffff')
   face.map=texture(256,768,(g,w,h)=>{
    g.fillStyle='#06162b';g.fillRect(0,0,w,h)
    if(!t.measurable){
     if(t.lambda){
      g.fillStyle=color;g.beginPath();g.ellipse(w/2,h/2,101,327,0,0,Math.PI*2);g.fill()
     }
     return
    }
    g.fillStyle=color
    for(let j=0;j<h;j++){
     g.globalAlpha=Math.sqrt(t.sample(plane*(1-2*(j+.5)/h)).I)
     g.fillRect(0,j,w,1)
    }
   })
  }
  const edge=.68,clearance=.02
  const probe=group([0,.57*t.y/plane,edge],screen)
  probe.name='探针';probe.userData.slot=5
  soft([.211,.067,.073],gold,[0,0,.0365],probe,.021)
  // End stops stay clear even when the cursor is at ±24 mm. A sight
  // on the opposite edge marks the same height from behind the bench.
  for(const sign of [-1,1]){
   box([.176,.035,.073],steel,[0,.626*sign,.7165],screen).name='限位片'
   box([.176,.035,.073],steel,[0,.626*sign,-.7165],screen).name='限位片'
  }
  box([.153,.041,.049],gold,[0,0,-2*edge-.0245],probe).name='背侧游标'
  cap(probe,0,0,.083,.026,.02,brass).rotation.x=Math.PI/2
  for(const side of [-1,1]){
   const strip=mesh(new T.PlaneGeometry(1.219,1.14),face,[side*faceX,0,0],screen)
   strip.name=side<0?'入射面':'背面'
   strip.rotation.y=side*Math.PI/2
   // 只看外框上的夹子会有明显视差。两面标线贴屏延伸至光轴旁，留出光线会合点。
   const span=edge-clearance
   box([.002,.014,span],gold,[side*(faceX+.001),0,-span/2],probe).name=strip.name+'黄标'
  }
 }
 if(t.lambda){
  const start=source.position.x+.496
  const target=screen.position.x-faceX,stop=t.mask?X-.052:target
  const glow=basic(color,.15)
  glow.forceSinglePass=true
  const incident=rod([start,Y,Z],[stop,Y,Z],.47,glow)
  incident.name='入射光束'
  if(t.mask)incident.scale.z=.376/.47 // 光束略窄于两侧夹框之间的净空。
  const pulse=basic('#fff5cd')
  function ray(x0,y0,x1,y1,r,outgoing=false){
   const a=new T.Vector3(x0,Y+y0,Z),b=new T.Vector3(x1,Y+y1,Z)
   const line=rod(a,b,.012*r,signal)
   line.name=outgoing?'出射线':'入射线'
   if(outgoing){
    // Shear the two end rings onto the vertical aperture and detector
    // planes. A perpendicular cut leaves the sloped beam protruding.
    const geometry=line.geometry=line.geometry.clone(),v=geometry.attributes.position
    const slope=(y1-y0)/(x1-x0)
    for(let j=0;j<v.count;j++)v.setY(j,v.getY(j)-slope*v.getX(j))
    geometry.computeVertexNormals()
   }
   const bead=new T.SphereGeometry(.036*r,12,8)
   for(const offset of [0,.5]){
    const dot=mesh(bead,pulse,a)
    dot.name='光路位置'
    moves.push(time=>{
     const u=.055+.89*((offset+time*1.414/(x1-x0))%1)
     dot.position.lerpVectors(a,b,u)
     // 两条出射线在探针处会合，靠近终点时按线间距收小光点。
     if(outgoing&&t.L&&centers.length===2)dot.scale.setScalar(Math.min(1,Math.abs(y0)*(1-u)/.036))
    })
   }
  }
  for(const y of t.mask?centers:[0]){
   const film=y>0&&t.mask>=3
   ray(start,y,t.mask?X+(film?-.0095:.052):stop,y,1)
   if(film)rod([.0095,y,0],[.052,y,0],t.mask===3?.006:.012,signal,plate).name='调制片后光线'
  }
  for(const y of centers){
   // Keep a sub-pixel separation between coplanar end faces.
   const x0=X+.052+1e-7,x1=target-1e-7
   const factor=y>0&&t.mask===3?.5:1
   const fan=new T.BufferGeometry()
   fan.setAttribute('position',new T.Float32BufferAttribute([
    x0,Y+y,Z, x1,Y-.57,Z, x1,Y+.57,Z
   ],3))
   const light=basic(color,.116*factor)
   light.forceSinglePass=true
   mesh(fan,light).name='衍射范围'
   ray(x0,y,x1,t.L?.57*t.y/plane:y,factor,true)
  }
 }
 monitor(k,t,color,moves,navy,steel)
 function update(time){for(const f of moves)f(time)}
 update(0)
 return {root,update,duration:moves.length?Infinity:0}
}
