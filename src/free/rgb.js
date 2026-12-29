import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {named,workshop} from '../instrument-parts.js'

// Coordinates in cm, relative to the middle of the screen. The sources are
// 25 cm in front of it. The removable card is parallel to it at z = 5 cm.
const cm=.1,screenY=.4,screenZ=-1.375,W=60,H=34,R=10,D=25,cardZ=5,cardTop=-.6
const powers=[0,25,50,100],sides=[0,6,12,18],heights=[0,6,-6],widths=[0,3.2,6.4,12.8]
const probes=[[0,0],[-6,0],[6,0],[-3,0],[3,0],[0,6],[0,-6],[-18,0],[18,0]]
const colors=['红','绿','蓝'],accents=['#ff5f51','#36ee99','#539eff']
const position=([x,y])=>x?(x<0?'左':'右')+Math.abs(x):y?(y<0?'下':'上')+Math.abs(y):'幕心'
const label=p=>position(p)+(p[0]||p[1]?' cm':'')
const slots=[
 ...colors.map(c=>({name:c+'灯强度',options:powers.map(n=>n?n+'%':'关灯')})),
 {name:'红斑中心',options:sides.map(x=>label([-x,0]))},
 {name:'绿斑中心',options:heights.map(y=>label([0,y]))},
 {name:'蓝斑中心',options:sides.map(x=>label([x,0]))},
 {name:'遮光片',options:['不挡光',...widths.slice(1).map((n,i)=>['窄','中','宽'][i]+'片 · '+n+' cm')]},
 {name:'取样点',options:probes.map(label)}
]

// Intersect a line from a lamp to the screen with the plane of the card.
// Each shadow occupies a vertical strip clipped at the projected top edge.
function setup(values){
 const w=widths[values[6]],probe=probes[values[7]],f=cardZ/D
 const targets=[[-sides[values[3]],0],[0,heights[values[4]]],[sides[values[5]],0]]
 const lamps=targets.map(([u,v],i)=>{
  const x=(i-1)*24,y=-13
  return {x,y,u,v,power:powers[values[i]],shadowX:-x*f/(1-f),shadowTop:(cardTop-y*f)/(1-f)}
 })
 return {lamps,probe,w,half:w/(2*(1-f))}
}
const blocked=(lamp,x,y,half)=>half>0&&y<=lamp.shadowTop&&Math.abs(x-lamp.shadowX)<=half
const inside=(lamp,x,y)=>(x-lamp.u)**2+(y-lamp.v)**2<=R*R
function tint(rgb){
 const high=Math.max(...rgb),low=Math.min(...rgb)
 if(!high)return '无光'
 if(high===low)return high===100?'白色':'灰色'
 const key=rgb.reduce((mask,n,i)=>n===high?mask|(1<<i):mask,0)
 const name=['','红','绿','黄','蓝','品红','青'][key]
 return rgb.some(n=>n!==0&&n<high)?'偏'+name:name+'色'
}
function solve(values){
 const {lamps,probe,half}=setup(values),[x,y]=probe
 const arrive=[],miss=[],stop=[]
 const rgb=lamps.map((l,i)=>{
  if(!l.power)return 0
  const list=!inside(l,x,y)?miss:blocked(l,x,y,half)?stop:arrive
  list.push(colors[i])
  return list===arrive?l.power:0
 })
 const color=tint(rgb),place=label(probe)
 const readings=rgb.map((n,i)=>[colors[i]+'光到达',n+'%'])
 readings.push(['取样颜色',color])
 const show=(headline,detail)=>({headline,detail,readings})
 if(!lamps.some(l=>l.power))return show('三盏灯都关着','点亮一盏灯，再把小圆圈移进它的光斑。读数只表示圈心收到的光。')
 const why=[
  stop.length?stop.join('、')+'光被挡住了。':'',
  miss.length?miss.join('、')+'灯的光斑没有盖住这里。':'',
  arrive.length?arrive.join('、')+'光能到达这里。':''
 ].join('')
 if(!arrive.length)return show(place+' · 没有收到光',why+'试把取样点移到亮处。')
 const equal=rgb.every(n=>!n||n===Math.max(...rgb))
 const tip=arrive.length<2?'':equal?'到达的几路光在各自满档中所占的比例相同。':'对照三路读数，哪一路占自己满档的比例最大？'
 return show(place+' · '+color,why+tip)
}

export const lab={
 title:'三色光舞台',
 intro:'先在幕上找出七种颜色，再把三块光斑对齐，插上窄片。为什么一张片能投出三种颜色的影子？',
 rule:'每个圆斑的半径是 10 cm。照在同一处的光会叠加。小圆圈标出取样点，每路读数按这盏灯的满档算，照不到或被挡住就记 0%。灯在幕前 25 cm，遮光片在幕前 5 cm。正面看，左边是红灯，右边是蓝灯。从背面看幕，左右会互换。',
 limit:'三盏灯按屏幕的红、绿、蓝三路校准，光斑内强度均匀，忽略环境光、散射和半影。读数不代表人眼感到的亮度，也不能当作灯的瓦数。光线和移动的亮点用来指示方向。真实的灯要调节比例才能配出白光。',
 source:['旧金山探索博物馆 · 彩色影子','https://www.exploratorium.edu/snacks/colored-shadows'],
 slots,
 presets:[
  {name:'七色舞台',values:[3,3,3,1,1,1,0,0]},
  {name:'三灯合白',values:[3,3,3,0,0,0,0,0]},
  {name:'彩色影子',values:[3,3,3,0,0,0,1,2]},
  {name:'调一盏灯',values:[3,1,0,0,0,0,0,0]},
  {name:'空台',values:[0,0,0,0,0,0,0,0]}
 ],
 solve,create
}

// The texture and the readout use linear, independently calibrated RGB
// channels. Apply the display transfer function only after adding light.
function surface(basic,{lamps,half}){
 const dpi=12,width=W*dpi,height=H*dpi,pixels=new Uint8Array(width*height*4)
 const encode=n=>Math.round(255*(n<=.0031308?12.92*n:1.055*Math.pow(n,1/2.4)-.055))
 const levels=lamps.map(({power})=>encode(power/100)),dark=[13,23,41]
 for(let row=0;row<height;row++){
  const y=(row+.5)/dpi-H/2
  for(let col=0;col<width;col++){
   const x=(col+.5)/dpi-W/2,k=4*(row*width+col)
   for(let c=0;c<3;c++){
    const l=lamps[c]
    if(levels[c]&&inside(l,x,y)&&!blocked(l,x,y,half))pixels[k+c]=levels[c]
   }
   if(!(pixels[k]||pixels[k+1]||pixels[k+2])){
    const mark=Math.abs(x-Math.round(x/3)*3)<.08&&Math.abs(y-Math.round(y/3)*3)<.08
    for(let c=0;c<3;c++)pixels[k+c]=dark[c]+(mark?62:0)
   }
   pixels[k+3]=255
  }
 }
 const map=new T.DataTexture(pixels,width,height)
 map.colorSpace=T.SRGBColorSpace
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 const m=basic('#ffffff')
 m.map=map;m.toneMapped=false
 return m
}

// Bake each finish in the coordinate system of its parent, retaining
// the logical parts for picking. A light fan stays inside its own guide
// so the probe's raycast exclusion applies to its merged mesh as well.
function combine(parent,sources){
 if(sources.length<2)return
 const inv=parent.matrixWorld.clone().invert()
 const pieces=sources.map(o=>{
  const g=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  return g
 })
 const geometry=mergeGeometries(pieces)
 pieces.forEach(g=>g.dispose())
 if(!geometry)return
 const batch=new T.Mesh(geometry,sources[0].material)
 batch.userData.helper=true
 for(const o of sources){o.layers.set(1);o.userData.batchSource=true}
 batch.raycast=(ray,hits)=>{
  if(!ray.layers.isEnabled(1))for(const o of sources)o.raycast(ray,hits)
 }
 parent.add(batch)
}

function create(values){
 const state=setup(values),{lamps,probe,w,half}=state
 const k=makeKit(),{root}=k
 root.scale.setScalar(.936)
 const {group,box,soft,cyl,sleeve,mat,basic,mesh,pack,text,bolt,chrome,steel,rubber,black,marine,white,gold}=workshop(k)
 const navy=mat('#203652',1,.33,.28),aqua=mat('#138981'),cream=basic('#ffdc81')
 const led=accents.map(c=>basic(c)),both=[-1,1]
 const slot=(node,i)=>{node.userData.slot=i;return node}
 const part=(name,p,i,parent=root)=>slot(named(group(p,parent),name),i)
 const point=(x,y,z=0)=>new T.Vector3(x*cm,screenY+y*cm,screenZ+z*cm)

 // Console, rubber feet, and eight independent pick targets.
 const base=group()
 soft([7.36,.475,3.96],navy,[0,-1.9675,0],base,.09)
 soft([7.22,.04,3.82],marine,[0,-1.71,0],base,.018)
 for(const side of both)for(const end of both){
  cyl('y',.204,.1,rubber,[side*3.19,-2.255,end*1.63],base)
  bolt([side*3.49,-1.684,end*1.68],base,.055,'y')
 }
 pack(base)
 const labels=lamps.map(l=>l.power+'%').concat(lamps.map(l=>position([l.u,l.v])),['无片','窄片','中片','宽片'][values[6]],position(probe))
 for(const [i,label] of labels.entries()){
  const key=part(slots[i].name,[(i-3.5)*.881,-1.962,1.98],i)
  soft([.835,.357,.044],black,[0,0,.022],key,.02)
  box([.675,.033,.006],i<6?led[i%3]:i===6?cream:white,[0,.121,.047],key)
  text(label,.721,.223,[0,-.031,.05],key)
 }

 // The translucent projection surface is readable from both sides.
 const frame=part('幕架',[0,screenY,screenZ],7)
 named(mesh(new T.PlaneGeometry(W*cm,H*cm),surface(basic,state),[0,0,0],frame),'幕面')
 for(const side of both){
  const x=side*3.11
  soft([.22,3.85,.21],aqua,[x,-.105,0],frame,.043)
  soft([.21,.06,.2],gold,[x,1.85,0],frame,.022)
  soft([.54,.06,.64],black,[x,-2.06,0],frame,.029)
  for(const face of both){
   for(let n=-5;n<=5;n++)box([n?.073:.13,.015,.006],n?steel:cream,[x,n*.3,face*.108],frame)
   for(const y of [-1.88,1.735])bolt([x,y,face*.111],frame,.048).rotation.y=face<0?Math.PI:0
  }
 }
 soft([6,.12,.15],navy,[0,1.76,0],frame,.025)
 soft([6,.185,.15],navy,[0,-1.7925,0],frame,.034)
 for(const face of both)for(let n=-9;n<=9;n++){
  box([.018,n%2?.066:.105,.006],n%2?steel:cream,[n*.3,-1.778,face*.078],frame)
  if(n%2===0)box([.019,.063,.006],cream,[n*.3,1.758,face*.078],frame)
 }
 const marker=part('取样圈',[probe[0]*cm,probe[1]*cm,0],7,frame)
 const probeArea=new T.Sphere(new T.Vector3(),.123)
 const worldArea=new T.Sphere()
 for(const side of both){
  mesh(new T.RingGeometry(.067,.123,64),basic('#101625'),[0,0,side*.002],marker)
  mesh(new T.RingGeometry(.082,.108,64),basic('#ffffff'),[0,0,side*.003],marker)
 }
 pack(frame)

 // The mask is a zero-thickness silhouette on an upright carrier.
 const card=part('遮光片夹座',[0,0,screenZ+cardZ*cm],6)
 const bottom=-1.505,span=widths.at(-1)*cm+.03
 soft([span+.104,.12,.274],black,[0,-1.63,0],card,.027)
 soft([span+.04,.065,.19],gold,[0,-1.5375,0],card,.017)
 // A pair of flared lips seats even the widest card along its entire
 // bottom edge. The V closes on the optical plane, below all incident rays.
 const lip=new T.Shape()
 lip.moveTo(0,0);lip.lineTo(.009,.059)
 lip.quadraticCurveTo(.011,.071,.025,.071)
 lip.lineTo(.041,.071);lip.quadraticCurveTo(.055,.071,.059,.057)
 lip.lineTo(.074,0);lip.closePath()
 const jaw=new T.ExtrudeGeometry(lip,{depth:span,curveSegments:6,bevelEnabled:false})
 jaw.translate(0,0,-span/2)
 for(const side of both)mesh(jaw,steel,[0,bottom,0],card).rotation.y=side*Math.PI/2
 if(w){
  const top=screenY+cardTop*cm
  const mask=named(mesh(new T.PlaneGeometry(w*cm,top-bottom),basic('#263a53'),[0,(top+bottom)/2,0],card),'挡光面')
  for(const s of both){
   box([w*cm,.029,.002],cream,[0,(top-bottom)/2-.0145,s*.001],mask)
   box([w*cm*.62,.018,.002],steel,[0,(top-bottom)/2-.089,s*.001],mask)
  }
 }

 // The fins use the same radial divisions as the barrel. All twelve
 // share the same annulus, including the contact face against the barrel.
 const finProfile=[[.26,-.009],[.283,-.009],[.283,.009],[.26,.009],[.26,-.009]]
 const fin=new T.LatheGeometry(finProfile.map(p=>new T.Vector2(...p)),48)
 const paths=[],fans=[]
 const core=new T.SphereGeometry(.041,16,12),edgeDot=new T.SphereGeometry(.022,16,12)
 for(const [i,l] of lamps.entries()){
  const start=point(l.x,l.y,D),aim=point(l.u,l.v),axis=start.clone().sub(aim).normalize()
  const yaw=Math.atan2(axis.x,axis.z),tilt=-Math.asin(axis.y)
  const mount=part(colors[i]+'灯座',[start.x,0,start.z],i+3)
  mount.rotation.y=yaw
  cyl('y',.476,.094,black,[0,-1.643,0],mount)
  cyl('y',.428,.046,steel,[0,-1.573,0],mount)
  const pivot=.235,py=start.y-pivot*Math.sin(tilt),pz=pivot*Math.cos(tilt)
  const barrelR=.26,armX=.361,armWidth=.085,pinLength=armX-armWidth/2-barrelR
  soft([.867,.084,.225],navy,[0,-1.508,pz],mount,.023)
  // The complete rounded head encloses the moving axle on both sides.
  // The base stays level as each lamp is aimed at a different height.
  const ear=new T.Shape()
  ear.moveTo(-.09,-1.466-py)
  ear.lineTo(.09,-1.466-py)
  ear.lineTo(.09,0)
  ear.absarc(0,0,.09,0,Math.PI,false)
  ear.closePath()
  const bore=new T.Path()
  bore.absarc(0,0,.053,0,2*Math.PI,true)
  ear.holes.push(bore)
  const fork=new T.ExtrudeGeometry(ear,{depth:armWidth,bevelEnabled:false,curveSegments:14})
  fork.translate(0,0,-armWidth/2)
  for(const s of both){
   const bearing=named(mesh(fork,marine,[s*armX,py,pz],mount),'灯架轴孔')
   bearing.rotation.y=Math.PI/2
   bearing.userData.assembly={name:bearing.name,note:'两边支臂的轴孔共用一条轴线，托住灯头并允许它改变俯仰角。'}
   named(cyl('x',.05,armWidth,chrome,[s*armX,py,pz],mount,.05,24),'灯架穿轴')
   // The pin seats against the barrel, between the colour band and cooling fins.
   named(cyl('x',.05,pinLength,chrome,[s*(barrelR+pinLength/2),py,pz],mount),'灯头转轴')
   cyl('x',.083,.056,gold,[s*.4315,py,pz],mount)
   cyl('x',.043,.011,black,[s*.465,py,pz],mount,.043,6)
  }
  pack(mount)
  // All lens centres are stationary. Yaw and tilt orient the back of
  // the barrel and the two pivots around the emitter, never into a ray.
  const lamp=part(colors[i]+'灯头',start.toArray(),i)
  lamp.rotation.set(tilt,yaw,0,'YXZ')
  named(cyl('z',barrelR,.356,navy,[0,0,.304],lamp),'灯筒')
  cyl('z',.293,.1,black,[0,0,.076],lamp,.26)
  sleeve('z',.203,.293,.026,chrome,[0,0,.013],lamp)
  const bulb=l.power?basic(new T.Color(accents[i]).multiplyScalar(l.power/100)):rubber
  cyl('z',.202,.026,bulb,[0,0,.013],lamp)
  named(sleeve('z',barrelR,.289,.047,led[i],[0,0,.158],lamp),'彩环')
  for(let n=0;n<4;n++)mesh(fin,steel,[0,0,.328+.041*n],lamp).rotation.x=Math.PI/2
  cyl('z',.26,.065,black,[0,0,.5145],lamp,.213)
  cyl('z',.178,.016,bulb,[0,0,.555],lamp)
  text(['R','G','B'][i],.198,.225,[0,0,.566],lamp,l.power?'#111e36':accents[i])
  pack(lamp)
  if(!l.power)continue

  // A fan of axial and peripheral rays. Any ray that meets the card ends
  // there. The moving dots shrink to stay on their own side of each plane.
  const guide=part(colors[i]+'光路',[0,0,0],i+3)
  // A guide ends at the probe. Let taps there reach the screen even as
  // the moving dots cross it, while keeping the rest of the guide selectable.
  guide.raycast=({ray})=>!ray.intersectsSphere(worldArea.copy(probeArea).applyMatrix4(marker.matrixWorld))
  const line=basic(accents[i],.12+.16*l.power/100)
  const bright=basic(accents[i],.52+.46*l.power/100)
  const fan=[]
  fans.push({guide,fan})
  for(let n=0;n<=8;n++){
   // The highlighted ray goes to the probe whenever the spot covers it.
   // Keep the peripheral guides away from tangency with the card rim.
   const angle=n*Math.PI/4,r=n?R*.82:0
   const [x,y]=!n&&inside(l,...probe)?probe:[l.u+r*Math.sin(angle),l.v+r*Math.cos(angle)]
   const stop=blocked(l,x,y,half)
   const end=point(x,y)
   if(stop)end.lerp(start,cardZ/D)
   const a=start.clone().lerp(end,.007),b=end.clone().lerp(start,.007)
   const ray=k.rod(a,b,n?.004:.008,n?line:bright,guide)
   if(n)fan.push(ray)
   if(n%2)continue
   const dot=named(mesh(n?edgeDot:core,led[i],[0,0,0],guide),'追光点')
   paths.push({dot,start,end,phase:n/10+i/9})
  }
 }
 root.updateMatrixWorld(true)
 const finishes=new Map()
 root.traverse(o=>{
  if(!o.isMesh||o.name==='追光点'||o.material.map||o.material.transparent||o.userData.assembly)return
  if(!finishes.has(o.material))finishes.set(o.material,[])
  finishes.get(o.material).push(o)
 })
 for(const parts of finishes.values())combine(root,parts)
 for(const {guide,fan} of fans)combine(guide,fan)
 function update(t){
  for(const {dot,start,end,phase} of paths){
   const p=(t/2+phase)%1
   dot.position.lerpVectors(start,end,p)
   const edge=w?Math.hypot(Math.max(0,Math.abs(dot.position.x)-w*cm/2),Math.max(0,dot.position.y-screenY-cardTop*cm),dot.position.z-card.position.z):Infinity
   const gap=Math.min((start.z-end.z)*Math.min(p,1-p),edge-.002,dot.position.z-screenZ-.003)
   dot.scale.setScalar(Math.max(0,Math.min(1,gap/(dot.geometry.parameters.radius*1.32))))
   dot.visible=gap>0
  }
 }
 update(0)
 return {root,update,duration:paths.length?Infinity:0}
}
