import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {named,rad,tau,workshop} from '../instrument-parts.js'

const shapes=['未放置','实心圆柱','薄圆环','实心球','薄球壳'],factors=[0,1/2,1,2/5,2/3]
const radii=[8,10,12,15,18,20],masses=[.5,1,1.5,2,3,4],angles=[5,10,15,20,25,30]
const lengths=[1,1.2,1.5,1.8,2,2.4,3],gravity=9.8,slow=6
const slots=[
 {name:'滚动物体',options:shapes},
 {name:'半径',options:radii.map(x=>x+' cm')},
 {name:'质量',options:masses.map(x=>x+' kg')},
 {name:'倾角',options:angles.map(x=>x+'°')},
 {name:'坡长',options:lengths.map(x=>x+' m')}
]
const fmt=(x,digits=3)=>String(+x.toFixed(digits))
export function rolling([shape,r,m,angle,l]){
 const radius=radii[r]/100,mass=masses[m],theta=angles[angle]*rad,length=lengths[l]
 const k=factors[shape],inertia=k*mass*radius**2
 const acceleration=shape?gravity*Math.sin(theta)/(1+k):0
 const time=shape?Math.sqrt(2*length/acceleration):0
 const friction=k*mass*acceleration,minimum=k*Math.tan(theta)/(1+k)
 // Evaluate from the release state on each seek, including reverse scrubs.
 function sample(t){
  const seconds=Math.min(time,Math.max(0,t))
  const distance=acceleration*seconds**2/2,angle=distance/radius
  const speed=acceleration*seconds,omega=speed/radius
  const linear=mass*speed**2/2,rotational=inertia*omega**2/2
  return {seconds,distance,angle,speed,omega,linear,rotational}
 }
 return {shape,k,radius,mass,theta,length,inertia,acceleration,time,friction,minimum,sample}
}

function solve(values){
 const q=rolling(values),labels=['滚落时间','末速度','末角速度','转动动能']
 if(!q.shape)return {headline:'等待放置物体',detail:'点选物体旋钮，在起点放入圆柱、圆环、实心球或薄球壳。',
  readings:labels.map(name=>[name,'—'])}
 const {time,shape,inertia,acceleration,friction,minimum}=q
 const {angle,speed,omega,linear,rotational}=q.sample(time)
 const readings=[fmt(time)+' s',fmt(speed)+' m/s',fmt(omega)+' rad/s',fmt(rotational)+' J']
 const headline=shapes[shape]+' · I＝'+fmt(inertia,6)+' kg·m²'
 const detail='加速度 '+fmt(acceleration)+' m/s²，静摩擦力沿坡向上 '+fmt(friction)+' N，纯滚所需最小静摩擦因数约 '+fmt(minimum,4)+'。'+
  '到线时转过 '+fmt(angle)+' rad，平动动能 '+fmt(linear)+' J，总动能 '+fmt(linear+rotational)+' J。'
 return {headline,detail,readings:labels.map((name,i)=>[name,readings[i]])}
}

export const lab={
 title:'转动惯量滚落实验',
 intro:'点旋钮换物体、调半径、质量和坡长，拖前方手柄改变倾角。正面看物体从左向右滚动，对照坡尺和转角表。屏上两条动能条共用同一量程，满格为到线时的总动能。',
 rule:'绕质心轴的转动惯量 I＝κmR²。实心圆柱、薄圆环、实心球、薄球壳的 κ 依次为 1/2、1、2/5、2/3。纯滚时沿坡位移 s＝Rφ，速率 v＝Rω。静摩擦力提供力矩，大小为 κma，故 a＝g sinθ/(1＋κ)。从静止出发，s＝at²/2，v＝at。重力势能的减少量 mgs sinθ＝mv²/2＋Iω²/2。',
 limit:'g＝9.8 m/s²。假定斜面固定，静摩擦因数至少为 κ tanθ/(1＋κ)。忽略滚阻与空气阻力。薄球壳正面剖开展示，仍按完整薄壁计算。坡长取起止线间距离，每小格 0.1 m，长坡等比缩尺。慢放 6 倍，到线定格。百分比表示播放进度，转角取大小。',
 source:['OpenStax《大学物理》第一卷 §11.1 滚动运动','https://openstax.org/books/university-physics-volume-1/pages/11-1-rolling-motion'],
 slots,presets:[
  {name:'圆柱滚落',values:[1,3,3,3,4]},
  {name:'换成薄环',values:[2,3,3,3,4]},
  {name:'实心球长坡',values:[3,4,2,2,6]},
  {name:'薄球壳陡坡',values:[4,5,4,5,3]},
  {name:'小轮多转',values:[1,0,1,1,5]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const deck=-1.68,baseZ=.79,courseZ=.08,finishY=-1.105,centreX=-.72
const angleSlot=3,sliderName='slider-inertiabench-倾角'
function select(object,slot,value){
 object.userData.slot=slot
 if(value!==undefined)object.userData.value=value
 return object
}

// Consolidate stationary metalwork across the stands, panel and knobs.
// Leave the slide and guide available for direct contact probes. The
// moving wheel and pointer are attached separately from this fixed set.
function fixedParts(k){
 const buckets=new Map()
 k.root.updateMatrixWorld(true)
 function visit(o){
  if(o.name==='转角指针'||o.name==='倾角滑轨'||o.name==='测距导轨')return
  if(o.isMesh&&!o.material.transparent&&!o.material.map){
   if(!buckets.has(o.material))buckets.set(o.material,[])
   buckets.get(o.material).push(o)
  }
  o.children.forEach(visit)
 }
 visit(k.root)
 for(const [paint,nodes] of buckets){
  if(nodes.length<2)continue
  const parts=nodes.map(o=>{
   const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   o.layers.set(1);o.userData.batchSource=true
   return g
  })
  const batch=named(k.mesh(mergeGeometries(parts),paint),'滚落实验台固定件')
  batch.userData.helper=true
  batch.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const node of nodes)node.raycast(ray,hits)
  }
  parts.forEach(g=>g.dispose())
 }
}

function frame(p){
 const {group,soft,shape,box,cyl,steel,marine,chrome,dark,trim,black,rubber,bolt}=p
 const base=named(group(),'调平底座')
 const section=new T.Shape([[-baseZ,deck],[-1.15,-2.36],[1.36,-2.36],[1.36,deck]]
  .map(([u,v])=>new T.Vector2(u,v)))
 shape(section,8.16,dark,[0,0,0],base,0).rotation.y=Math.PI/2
 soft([8.21,.061,2.55],steel,[0,-2.3905,-.105],base,.025)
 soft([8.18,.088,2.514],marine,[0,-2.465,-.105],base,.04)
 for(const x of [-3.71,3.71])for(const z of [-1,.8]){
  cyl('y',.218,.066,chrome,[x,-2.542,z],base,.258)
  cyl('y',.221,.092,rubber,[x,-2.621,z],base)
 }
 for(const x of [-3.94,3.94])for(const z of [-1.18,.62])bolt([x,deck+.006,z],base,.052,'y')
 for(const sign of [-1,1]){
  const plate=group([sign*4.08,-2.028,-.221],base)
  plate.rotation.y=sign*Math.PI/2
  soft([2.111,.536,.032],marine,[0,0,.016],plate,.015)
  for(let i=-5;i<=5;i++)box([.061,.326,.009],black,[i*.129,0,.0365],plate)
  for(const x of [-.943,.943])bolt([x,0,.038],plate,.045)
 }
 for(let j=-13;j<=13;j++)box([.101,.324,.011],black,[j*.225,-2.021,-1.3655],base)
 for(const x of [-3.69,3.69])for(const y of [-1.81,-2.25]){
  const rear=group([x,y,-1.366],base)
  rear.rotation.y=Math.PI
  bolt([0,0,0],rear,.053)
 }
 box([7.752,.009,.023],trim,[0,deck+.0045,.727],base)
}

// The controls follow the sloping face of the plinth. Project the centres
// of the actual grip, not its angle marks, when changing camera or detent.
function controls(p,values){
 const {group,soft,box,cyl,text,steel,chrome,navy,ink,trim,warm,gold,light}=p
 const panel=named(group([0,-2.02,.97]),'调节面板')
 panel.rotation.x=-Math.atan2(.36,.68)
 soft([8.06,.72,.028],navy,[0,0,.014],panel,.013)
 for(const [slot,x,label] of [[0,-3.33,'物体'],[1,-1.99,'半径'],[2,1.99,'质量'],[4,3.33,'坡长']]){
  const i=values[slot],choices=slots[slot].options
  const control=select(named(group([x,0,.028],panel),slots[slot].name+'旋钮'),slot)
  const button=group([-.36,0,0],control)
  cyl('z',.276,.036,steel,[0,0,.018],button)
  cyl('z',.248,.05,ink,[0,0,.061],button)
  cyl('z',.197,.12,trim,[0,0,.146],button,.176)
  cyl('z',.141,.014,navy,[0,0,.213],button)
  const at=j=>(j/(choices.length-1)-.5)*1.42*Math.PI
  for(let j=0;j<choices.length;j++){
   const a=at(j)
   cyl('z',.014,.008,j===i?warm:chrome,[.223*Math.sin(a),.223*Math.cos(a),.09],button,.014,12)
  }
  const a=at(i)
  box([.043,.122,.013],warm,[.08*Math.sin(a),.08*Math.cos(a),.2265],button).rotation.z=-a
  soft([.697,.486,.029],ink,[.303,0,.0145],control,.012)
  text(label,.475,.182,[.303,.107,.033],control,'#aacbde')
  text(choices[i],.653,.213,[.303,-.095,.033],control,'#a0fff3')
 }
 const rail=select(named(group([0,.072,.028],panel),'倾角滑轨'),angleSlot)
 const xFor=i=>(i-2.5)*.409
 soft([2.48,.251,.037],ink,[0,0,.0185],rail,.017)
 // At either end the grip slides over a fixing. Seat both heads on the
 // backing in real holes, .004 below the front of the steel strip.
 const track=new T.Shape([[-1.22,-.055],[1.22,-.055],[1.22,.055],[-1.22,.055]]
  .map(([x,y])=>new T.Vector2(x,y)))
 for(const x of [-1.172,1.172]){
  const bore=new T.Path()
  bore.absarc(x,0,.041,0,tau,true)
  track.holes.push(bore)
  cyl('z',.039,.018,chrome,[x,0,.046],rail,.039,20)
 }
 p.shape(track,.022,steel,[0,0,.048],rail,0)
 for(const [i,a] of angles.entries()){
  const key=select(named(group([xFor(i),-.248,0],rail),'倾角'+a),angleSlot,i)
  soft([.386,.212,.022],i===values[angleSlot]?trim:ink,[0,0,.011],key,.011)
  text(a+'°',.325,.177,[0,0,.026],key,i===values[angleSlot]?'#fff181':'#cce6eb')
 }
 const handle=select(named(group([xFor(values[angleSlot]),0,.16],rail),sliderName),angleSlot)
 handle.userData.slide=true
 soft([.324,.23,.202],gold,[0,0,0],handle,.043)
 soft([.297,.228,.071],warm,[0,0,.1365],handle,.034)
 for(const x of [-.06,0,.06])box([.021,.111,.01],ink,[x,0,.177],handle)
 box([.064,.023,.009],light,[0,-.09,.1765],handle)
 rail.updateWorldMatrix(true,false)
 return angles.map((a,i)=>new T.Vector3(xFor(i),0,.16).applyMatrix4(rail.matrixWorld))
}

// Pins sit below the bed. Both supports stay vertical as the ramp tilts.
function supports(p,q,span){
 const {group,mesh,soft,cyl,bolt,steel,chrome,navy,trim,warm,ink}=p
 const stand=named(group(),'倾角支架')
 const sin=Math.sin(q.theta),cos=Math.cos(q.theta)
 // A flat land meets the clamped part. Both fork eyes and both fixed
 // bearings share one through-pin but only the fork turns with the rail.
 function lug(radius,half,land,width){
  const section=new T.Shape(),hole=new T.Path()
  const a=Math.acos(half/radius)
  section.moveTo(-half,land)
  section.absarc(0,0,radius,Math.PI-a,tau+a,false)
  section.lineTo(half,land)
  section.closePath()
  hole.absarc(0,0,.061,0,tau,true)
  section.holes.push(hole)
  return new T.ExtrudeGeometry(section,{depth:width,bevelEnabled:false,curveSegments:18}).translate(0,0,-width/2)
 }
 const fixed=lug(.106,.08,.106,.144),eye=lug(.09,.055,.114,.075)
 for(const side of [-1,1]){
  const x=centreX+side*span*cos/2-.354*sin
  const y=finishY+(side<0?span*sin:0)-.354*cos
  const mount=group([x,deck,courseZ],stand),height=y-deck
  soft([.644,.064,1.228],trim,[0,.032,0],mount,.027)
  for(const z of [-.467,.467])for(const dx of [-.228,.228])bolt([dx,.07,z],mount,.042,'y')
  const free=height-.17
  for(const z of [-.365,.365]){
   if(free>.23){
    const sleeve=free*.486
    cyl('y',.126,sleeve,navy,[0,.064+sleeve/2,z],mount)
    cyl('y',.139,.052,steel,[0,.09+sleeve,z],mount)
    cyl('y',.079,free-sleeve-.052,chrome,[0,.09+(free+sleeve)/2,z],mount)
   }else cyl('y',.098,free,steel,[0,.064+free/2,z],mount)
   named(mesh(fixed,trim,[0,height,z],mount),'支架轴承').rotation.z=Math.PI
  }
  named(cyl('z',.058,.874,steel,[0,height,0],mount,.058,32),'支架通轴')
  for(const z of [-.45,.45]){
   named(cyl('z',.073,.026,warm,[0,height,z],mount,.073,24),'通轴挡帽')
   cyl('z',.04,.016,ink,[0,height,z+Math.sign(z)*.021],mount,.04,6)
  }
  for(const z of [-.199,.199]){
   named(mesh(eye,steel,[0,height,z],mount),'滚道铰耳').rotation.z=-q.theta
  }
 }
}

// A transverse profile in track (z,y) coordinates, extruded along the slope.
function slidePart(p,profile,span,material,centre,parent){
 const section=new T.Shape(profile.map(([z,y])=>new T.Vector2(z-centre[2],y-centre[1])))
 const part=p.shape(section,span,material,centre,parent,0)
 part.rotation.y=-Math.PI/2
 return part
}

function incline(p,q,unit){
 const {group,soft,box,cyl,text,steel,black,chrome,navy,trim,light,warm}=p
 const span=q.length*unit,half=span/2,width=span+.61
 const rail=select(named(group([centreX,finishY+half*Math.sin(q.theta),courseZ]),'滚道'),4)
 rail.rotation.z=-q.theta
 supports(p,q,span)
 named(box([width,.056,1.1],trim,[0,-.028,0],rail),'接触面')
 soft([width,.184,1.128],navy,[0,-.148,0],rail,.027)
 for(const side of [-1,1]){
  if(side>0){
   const neck=named(box([width-.041,.009,.014],steel,[0,-.2445,.506],rail),'测距导轨')
   named(box([width-.041,.01,.03],steel,[0,-.0095,0],neck),'导轨压条')
  }
  else box([width-.041,.014,.03],steel,[0,-.247,-.506],rail)
  box([width-.022,.006,.039],chrome,[0,.003,side*.496],rail)
  for(const end of [-1,1]){
   const x=end*(half+.214)
   cyl('z',.045,.013,steel,[x,-.123,side*.5705],rail,.045,18)
   cyl('z',.025,.005,black,[x,-.123,side*.58],rail,.025,6)
  }
 }
 const count=Math.round(q.length*10)
 for(let i=0;i<=count;i++){
  const x=i*unit/10-half,major=i%5===0,last=i===count
  const ink=last?warm:!i?light:major?chrome:steel
  const len=major||last?.084:.048
  box([major||last?.029:.015,len,.008],ink,[x,-.014-len/2,.568],rail)
  box([.018,.004,.111],ink,[x,.002,.404],rail)
  if(!i||last){
   // End stripes stay clear of the full contact width of the cylinder.
   box([.032,.004,.111],ink,[x,.002,-.404],rail)
  }
  if(major&&!last&&count-i>=4||last){
   text(i/10+'',.282,.139,[x,-.157,.576],rail,last?'#ffdc78':'#c3fff5')
   text(i/10+'',.282,.139,[x,-.127,-.569],rail,'#d0f3fc',0,Math.PI)
  }
 }
 return rail
}

function roller(p,q,unit,rail){
 if(!q.shape)return ()=>{}
 const {group,mesh,cyl,sleeve,box,ring,steel,ink,warm,light,orange,navy,mint,chrome,shape,pack}=p
 const radius=q.radius*unit
 const runner=select(named(group([0,0,0],rail),'滚动位置'),1)
 const body=select(named(group([0,radius,0],runner),'滚动物体'),0)
 body.scale.setScalar(radius)
 const arrow=new T.Shape([[-.074,.088],[0,0],[.074,.088]].map(([x,y])=>new T.Vector2(x,y)))
 named(shape(arrow,.011,warm,[0,.002,.598],runner,0),'接触点指针')
 // Two inward lips ride on the T flange. The shoe clears the neck on both
 // sides and the underside of the flange, keeping the pointer on its guide.
 const shoe=named(slidePart(p,[
  [.483,-.249],[.489,-.249],[.489,-.261],
  [.523,-.261],[.523,-.249],[.53,-.249],
  [.53,-.254],[.584,-.254],[.584,-.268],[.483,-.268]
 ],.058,chrome,[0,-.26,.5375],runner),'测距滑靴')
 // The shoe is extruded along the track, so its local x spans the flange.
 for(const [lo,hi] of [[.483,.496],[.516,.53]]){
  named(box([hi-lo,.007,.058],chrome,[(lo+hi)/2-shoe.position.z,.0145,0],shoe),'滑靴压爪')
 }
 named(box([.014,.33,.0085],steel,[0,-.095,.58825],runner),'测距指针臂')
 let align
 if(q.shape<=2){
  const hoop=q.shape===2,depth=hoop?.79:1.08
  const drum=hoop?sleeve('z',.808,1,depth,mint,[0,0,0],body)
   :cyl('z',1,depth,orange,[0,0,0],body,1,96)
  named(drum,shapes[q.shape])
  // The unmarked tread is axisymmetric. Keep a generator at the exact
  // contact line while the hubs, index and sidewall markings rotate.
  drum.rotation.order='ZXY'
  align=angle=>{drum.rotation.z=angle}
  for(const sign of [-1,1]){
   const face=depth/2,side=group([0,0,sign*face],body)
   side.rotation.y=sign<0?Math.PI:0
   if(hoop){
    ring('z',.838,.017,steel,[0,0,.017],side)
    ring('z',.964,.013,chrome,[0,0,.013],side)
   }else{
    cyl('z',.85,.019,navy,[0,0,.0095],side,.85,96)
    cyl('z',.766,.009,orange,[0,0,.0235],side,.766,96)
    ring('z',.553,.017,ink,[0,0,.045],side)
    cyl('z',.244,.031,steel,[0,0,.0435],side)
    cyl('z',.153,.007,ink,[0,0,.0625],side)
    cyl('z',.083,.006,light,[0,0,.069],side)
    // Paint the two exposed stretches of the radius on the recessed face.
    for(const [lo,hi] of [[.271,.522],[.584,.75]]){
     box([.118,hi-lo,.013],warm,[0,(hi+lo)/2,.0345],side)
    }
   }
   const mark=new T.Shape()
   mark.absarc(0,0,hoop?.943:.979,1.32,1.82,false)
   mark.absarc(0,0,hoop?.863:.866,1.82,1.32,true)
   mark.closePath()
   const index=shape(mark,.01,warm,[0,0,.005],side,0)
   if(sign===1)named(index,'转动标记')
   for(let j=1;j<12;j++){
    const a=j*tau/12
    box([.028,.084,.012],hoop?ink:navy,[.902*Math.sin(a),.902*Math.cos(a),.006],side).rotation.z=-a
   }
  }
  pack(body)
 }else{
  // Paint along meridians rather than placing a raised band on the tread.
  // The shell's front cutaway stays entirely off the circle of contact.
  const hollow=q.shape===4,cut=hollow?.62:0
  const geo=new T.SphereGeometry(1,96,48,0,tau,cut,Math.PI-cut)
  const surface=hollow?mint:orange
  const bands=[surface,navy,warm,light]
  const triangles=bands.map(()=>[]),ids=geo.getIndex().array
  const sectors=[[0,20,0],[20,28,1],[28,66,0],[66,68,1],[68,76,2],[76,78,1],[78,96,0]]
  for(let row=0,start=0;row<48;row++){
   const step=(!hollow&&row===0)||row===47?3:6
   for(const [from,to,i] of sectors){
    const stripe=to===76&&row>=10&&row<15?3:i
    triangles[stripe].push(...ids.subarray(start+from*step,start+to*step))
   }
   start+=step*96
  }
  geo.setIndex(triangles.flat())
  let offset=0
  for(const [i,bucket] of triangles.entries()){
   geo.addGroup(offset,bucket.length,i)
   offset+=bucket.length
  }
  const shell=named(mesh(geo,bands,[0,0,0],body),shapes[q.shape])
  shell.rotation.x=Math.PI/2
  // The cut shell also needs a true equator. Resample one point on this
  // circle at the instantaneous tangent, without shifting any stripe edge.
  const equator=97*Math.round(48*(Math.PI/2-cut)/(Math.PI-cut))
  const {position,normal}=geo.attributes
  function station(j,a){
   const x=-Math.cos(a),z=Math.sin(a)
   position.setXYZ(equator+j,x,0,z)
   normal.setXYZ(equator+j,x,0,z)
  }
  for(let j=0;j<=96;j++)station(j,tau*j/96)
  for(const attr of [position,normal])attr.setUsage(T.DynamicDrawUsage)
  let previous=1
  align=angle=>{
   station(previous,tau*previous/96)
   const phi=(angle+Math.PI/2)%tau,s=phi*96/tau
   const [lo,hi]=sectors.find(([a,b])=>s>=a&&s<b)
   const j=Math.min(hi-1,Math.max(lo+1,Math.round(s)))
   if(s-lo>1e-8&&hi-s>1e-8)station(j,phi)
   previous=j
   for(const attr of [position,normal]){
    attr.clearUpdateRanges()
    attr.addUpdateRange(3*equator,3*97)
    attr.needsUpdate=true
   }
  }
  if(hollow){
   const inside=new T.SphereGeometry(.958,96,36,0,tau,cut,Math.PI-cut)
   const liner=navy.clone()
   liner.side=T.BackSide
   mesh(inside,liner,[0,0,0],body).rotation.x=Math.PI/2
   const lip=new T.LatheGeometry([1,.958].map(r=>new T.Vector2(r*Math.sin(cut),r*Math.cos(cut))),96)
   mesh(lip,chrome,[0,0,0],body).rotation.x=Math.PI/2
  }
 }
 return state=>{
  runner.position.x=(state.distance-q.length/2)*unit
  body.rotation.z=-state.angle
  align(state.angle)
 }
}

function instrument(p,q){
 const {group,soft,cyl,box,text,bolt,steel,chrome,ink,navy,light,warm,trim}=p
 const rack=named(group(),'仪表架')
 const dialX=3.35
 const stem=group([.145,deck,-1.013],rack)
 soft([.482,.083,.545],trim,[0,.0415,0],stem,.038)
 soft([.241,2.91,.225],steel,[0,1.538,0],stem,.037)
 box([.095,2.808,.012],navy,[0,1.545,.1185],stem)
 for(const x of [-.167,.167])bolt([x,.089,0],stem,.033,'y')
 const casing=group([dialX,deck,-1.003],rack)
 soft([1.455,.109,.615],trim,[0,.0545,0],casing,.042)
 soft([1.419,2.879,.45],navy,[0,1.5485,0],casing,.054)
 soft([1.345,2.765,.035],trim,[0,1.551,.2425],casing,.016)
 for(let j=-3;j<=3;j++)box([.069,1.22,.013],ink,[.133*j,1.842,-.2315],casing)
 const display=named(group([1.973,1.975,-.762]),'动能与运动读数')
 soft([4.239,1.334,.436],navy,[0,0,-.218],display,.069)
 soft([4.182,1.294,.051],steel,[0,0,.0255],display,.023)
 soft([4.105,1.23,.043],ink,[0,0,.0725],display,.021)
 for(const x of [-2.011,2.011])for(const y of [-.553,.553])bolt([x,y,.1],display,.031)
 for(let i=-8;i<=8;i++)box([.053,.507,.009],ink,[.112*i,-.062,-.4405],display)
 for(const x of [-1.843,1.843])for(const y of [-.499,.499]){
  const cap=group([x,y,-.442],display)
  cap.rotation.y=Math.PI
  bolt([0,0,0],cap,.051)
 }
 text('转动惯量  /  滚落计时',2.368,.23,[0,.389,-.44],display,'#a7d3eb',0,Math.PI)
 const gauge=select(named(group([dialX,.428,-.743]),'转角表'),1)
 cyl('z',.661,.054,steel,[0,0,.027],gauge,.683,84)
 cyl('z',.647,.046,navy,[0,0,.077],gauge,.626,84)
 named(cyl('z',.590,.01,ink,[0,0,.105],gauge,.59,84),'转角表盘')
 for(let j=0;j<36;j++){
  const a=j*tau/36,major=j%3===0
  const tick=box([major?.031:.018,major?.102:.055,.012],j===0?warm:major?light:steel,
   [.516*Math.sin(a),.516*Math.cos(a),.116],gauge)
  tick.rotation.z=-a
 }
 const needle=named(group([0,0,.14],gauge),'转角指针')
 named(cyl('z',.054,.02,steel,[0,0,.12],gauge,.019,28),'转角轴座')
 box([.045,.507,.02],warm,[0,.177,0],needle)
 cyl('z',.122,.039,chrome,[0,0,.0295],needle)
 cyl('z',.081,.014,navy,[0,0,.056],needle)
 cyl('z',.044,.011,warm,[0,0,.0685],needle)
 soft([1.202,.403,.035],ink,[0,-.965,.0175],gauge,.016)
 const limit=select(named(group([dialX,-1.14,-.743]),'纯滚条件'),angleSlot)
 soft([1.202,.682,.047],navy,[0,0,.0235],limit,.023)
 text('静摩擦因数下限',1.1,.168,[0,.143,.05],limit,'#b6dee7')
 text(q.shape?'≈ '+fmt(q.minimum,4):'—',.963,.247,[0,-.097,.05],limit,'#ffdd76')
 return meters(p,q,display,gauge,needle)
}

// Both bars use the same fixed zero and full-scale m g L sin(theta).
// Keep raw observations available even on a headless teaching bench.
function meters(p,q,display,gauge,needle){
 const total=q.mass*gravity*q.length*Math.sin(q.theta)
 const {face}=p
 const light='#7dffed',gold='#ffdc7b',white='#f1f9ff'
 function caption(c,str,x,y,col,size,max){
  c.fillStyle=col
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='bold '+size+'px Arial, sans-serif'
  c.fillText(str,x,y,max)
 }
 function draw(c,w,h,state){
  c.save()
  c.scale(w/864,h/244)
  c.fillStyle='#0c223e'
  c.fillRect(0,0,864,244)
  for(const [x,n,label,unit] of [[139,state.seconds,'t  ',' s'],[418,state.distance,'s  ',' m'],[723,state.angle,'φ  ',' rad']]){
   caption(c,q.shape?label+fmt(n)+unit:label+'—',x,35,white,46,265)
  }
  c.fillStyle='#366583'
  c.fillRect(18,72,828,3)
  for(const [name,y,value,color] of [['平动',119,state.linear,light],['转动',201,state.rotational,gold]]){
   caption(c,name,72,y,color,48,114)
   c.fillStyle='#21425b'
   c.fillRect(158,y-19,435,38)
   c.fillStyle=color
   c.fillRect(158,y-19,435*value/total,38)
   caption(c,q.shape?fmt(value)+' J':'—',723,y,color,48,236)
  }
  c.restore()
 }
 const screen=face(3.94,1.115,(c,w,h)=>draw(c,w,h,q.sample(0)),[0,0,.099],display)
 const dial=face(1.139,.322,()=>{},[0,-.965,.039],gauge)
 function paint(mesh,render){
  if(!mesh)return
  const map=mesh.material.map,canvas=map.image
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  render(canvas.getContext('2d'),canvas.width,canvas.height)
  map.needsUpdate=true
 }
 return state=>{
  display.userData.reading=state
  needle.rotation.z=-state.angle
  paint(screen,(c,w,h)=>draw(c,w,h,state))
  paint(dial,(c,w,h)=>{
   c.clearRect(0,0,w,h)
   caption(c,q.shape?fmt(state.angle/tau,2)+' 圈':'—',w*.5,h*.52,gold,h*.74,w*.956)
  })
 }
}

function create(values){
 const k=makeKit(),p=workshop(k),q=rolling(values)
 Object.assign(p,{
  navy:k.mat('#173651',1,.42,.32),dark:k.mat('#132840',1,.28,.37),
  trim:k.mat('#126e82',1,.27,.31),light:k.basic('#77fbea'),
  warm:k.basic('#ffdb62'),orange:k.mat('#ff7427',1,.22,.28)
 })
 frame(p)
 const stops=controls(p,values)
 const unit=Math.min(3,5.5/q.length),rail=incline(p,q,unit)
 const read=instrument(p,q)
 fixedParts(k)
 const position=roller(p,q,unit,rail)
 const duration=q.time*slow
 let previous
 function update(elapsed){
  const t=Math.min(duration,Math.max(0,elapsed))
  if(previous===t)return
  previous=t
  const state=q.sample(t===duration?q.time:t/slow)
  position(state)
  read(state)
 }
 update(0)
 return {root:k.root,duration,stops,update}
}
