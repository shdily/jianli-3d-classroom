import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {workshop} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const parts=['空','点光源','平行光源','凸透镜 +10 cm','凸透镜 +15 cm','凹透镜 −10 cm','光屏']
const slots=Array.from({length:7},(_,i)=>({name:i*10+' cm',options:parts}))
const focal=[0,0,0,10,15,-10,0], isSource=p=>p===1||p===2
const aperture=1.8, screenRadius=2.5, eps=1e-9
const lampDepth=3.6
const lampRadius=p=>p===2?.59:.335
const cm=n=>Number(n.toFixed(2))+' cm'

// The axial beam is rotationally symmetric. Any ray is a multiple of this
// signed marginal ray. Keep it unscaled for image location, and track the
// admitted fraction separately so a later stop cannot shift an earlier image.
function trace(v,start){
 const parallel=v[start]===2
 let x=start*10, h=parallel?1.5:0, u=parallel?0:.055
 let fraction=1, last=null, distance=null, stop=null, lenses=0
 const path=[{x,h}]
 for(let i=start+1;i<=slots.length;i++){
  const p=v[i], f=focal[p]
  if(!f&&p!==6&&!isSource(p)&&i<slots.length)continue
  const end=i===slots.length?64:i*10-(isSource(p)?lampDepth:0)
  h+=u*(end-x)
  x=end
  path.push({x,h})
  if(!f){stop=p;break}
  if(Math.abs(h)>aperture)fraction=Math.min(fraction,aperture/Math.abs(h))
  // Paraxial thin lens followed by free propagation. A vanishing slope
  // represents an image at infinity, including between two lenses.
  u-=h/f
  last=x
  lenses++
  distance=Math.abs(u)<eps?Infinity:-h/u
 }
 const radius=Math.abs(h)*fraction
 const focus=Number.isFinite(distance)?last+distance:null
 return {start,parallel,path,lenses,stop,x,fraction,distance,focus,radius,
  sharp:stop===6&&radius<eps,clipped:stop===6&&radius>screenRadius+eps}
}
function beams(v){
 return slots.flatMap((_,i)=>isSource(v[i])?[trace(v,i)]:[])
}
function describe(b){
 if(!b.lenses)return b.parallel?'平行光直射':'点光源发散'
 if(b.distance===Infinity)return '出射光平行'
 if(Math.abs(b.distance)<eps)return '像在末镜处'
 return b.distance<0?'形成虚像':b.sharp?'光屏上成实像':b.focus>b.x+eps?'光束仍在会聚':'光束已会聚成实像'
}
function solve(v){
 const paths=beams(v)
 if(!paths.length)return {
  headline:'等待光源',detail:'在左侧装一盏灯，光线会沿导轨向右传播。可在灯与光屏之间加一枚或多枚透镜。',
  readings:[['光源','0 盏'],['透镜',v.filter(p=>focal[p]).length+' 枚'],['光屏',v.filter(p=>p===6).length+' 块']]
 }
 const b=paths.find(p=>p.stop===6)||paths.find(p=>p.lenses)||paths[0]
 const screen=b.stop===6
 const image=b.distance===Infinity?'无穷远':b.focus===null?'无':cm(b.focus)
 const notes=[]
 if(paths.length>1)notes.push('共 '+paths.length+' 盏灯，读数取 '+cm(b.start*10)+' 处的光源。')
 if(b.distance===Infinity)notes.push('同一物点发出的光经透镜后平行，无法在有限距离聚成一点。')
 else if(b.distance< -eps)notes.push('出射光的反向延长线相交，虚像不能投到光屏上。')
 else if(b.focus!==null){
  if(b.sharp)notes.push('光屏恰好接住会聚点。移动光屏，观察光斑怎样变大。')
  else if(Math.abs(b.distance)<eps)notes.push('光线在末镜中心相交，随后发散。')
  else if(b.focus>b.x+eps)notes.push('按末镜出射方向推算，光线将在末镜右侧 '+cm(b.distance)+' 处相交。')
  else notes.push('光线在 '+cm(b.focus)+' 处交叉，随后再次发散。')
 }else notes.push('试在光源右侧加一枚凸透镜，观察光束宽度的变化。')
 if(isSource(b.stop))notes.push('光线止于 '+cm(b.x+lampDepth)+' 处光源的背板。')
 if(b.fraction<1-eps)notes.push('镜框挡住了部分入射光。')
 if(b.clipped)notes.push('光斑超出屏面，所列直径为未裁切值。')
 return {
  headline:describe(b),detail:notes.join(''),
  readings:[['光路内透镜',b.lenses+' 枚'],['推算像位置',image],
   ['光屏位置',screen?cm(b.x):'无'],['屏面光斑直径',screen?cm(2*b.radius):'—']]
 }
}

// Centimetres along the bench and across the beam have different display
// scales. Lenses, stops, screen markings and ray paths share the latter.
const X=x=>(x-30)*.114, Y=.48, R=.34
function create(v){
 const k=makeKit(), {root,group,mat,basic,box,soft,cyl,ball,rod,mesh,ring}=k
 const {pack}=workshop(k)
 const smallDrum=new T.CylinderGeometry(1,1,1,24)
 const ink=mat('#14283d',1,.38,.34),navy=mat('#285069',1,.36,.3)
 const steel=mat('#b7d2df',1,.65,.24),brass=mat('#f5b858',1,.5,.25)
 const ceramic=mat('#f3eedf',1,.08,.44), mint=mat('#2bbdb8'), violet=mat('#a482ea')
 const amber=basic('#ffab35'),warm=basic('#fff2b4'),ticks=basic('#d0e6ec')
 function barrel(r,w,m,x,y,z,parent,dir='x'){
  const o=r<.2?mesh(smallDrum,m,[x,y,z],parent):cyl(r,r,w,m,[x,y,z],parent)
  if(r<.2)o.scale.set(r,w,r)
  if(dir==='x')o.rotation.z=-Math.PI/2
  if(dir==='z')o.rotation.x=Math.PI/2
  return o
 }
 // The ten-sided wire section has two vertices on each axial crest.
 // Position the crest against the face, including the recessed emitter.
 function rim(r,t,m,face,parent,side=1){
  const o=ring(r,t,m,[face+side*t*Math.sin(.4*Math.PI),0,0],parent)
  o.rotation.set(0,Math.PI/2,0)
  return o
 }
 // A continuous hollow bezel leaves the whole clear aperture unobstructed.
 function bezel(inner,outer,w,m,parent){
  const outline=[[inner,-w/2],[outer-.018,-w/2],[outer,-w/2+.018],
   [outer,w/2-.018],[outer-.018,w/2],[inner,w/2],[inner,-w/2]]
  const o=mesh(new T.LatheGeometry(outline.map(p=>new T.Vector2(...p)),64),m,[0,0,0],parent)
  o.rotation.z=-Math.PI/2
 }

 // Engraved ruler. All marks use geometry so the scene is also DOM-free.
 function numeral(n,x){
  const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
  const coords={a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]}
  for(const id of segments[n]){
   const [dx,dy]=coords[id]
   box(dx?[.014,.064,.005]:[.074,.014,.005],ticks,[x+dx*.038,-1.437+dy*.07,.6325])
  }
 }
 soft([7.92,.34,1.26],ink,[0,-1.37,0],root,.02)
 soft([7.94,.08,1.28],navy,[0,-1.58,0],root,.02)
 for(const s of [-1,1]){
  for(const z of [-.36,.36]){
   barrel(.18,.085,ink,s*3.51,-1.6975,z,root,'y')
   barrel(.173,.035,brass,s*3.51,-1.6375,z,root,'y')
  }
  barrel(.048,7.46,steel,0,-1.131,s*.25,root).name='导轨'+s
  soft([.18,.21,.81],navy,[s*3.82,-1.095,0])
  barrel(.054,.02,brass,s*3.82,-.98,0,root,'y')
  for(const z of [-.25,.25]){
   barrel(.068,.019,steel,s*3.9195,-1.131,z,root)
   barrel(.035,.009,ink,s*3.9335,-1.131,z,root)
  }
 }
 for(let i=0;i<=60;i++){
  const len=i%10===0?.129:i%5===0?.09:.052
  box([.015,len,.006],i%10===0?amber:ticks,[X(i),-1.221-len/2,.633])
  if(i%10===0){
   if(i>0)numeral(i/10,X(i)-.056)
   numeral(0,X(i)+(i>0?.056:0))
  }
 }

 function lens(head,f){
  const accent=f>0?mint:violet
  const radius=aperture*R
  bezel(radius,radius+.103,.13,navy,head)
  for(const sign of [-1,1]){
   rim(radius+.022,.018,steel,.065*sign,head,sign)
   rim(radius+.064,.022,accent,.065*sign,head,sign)
  }
  // The two refracting surfaces meet the ring with a finite edge thickness.
  const profile=[]
  for(const sign of [-1,1])for(let j=0;j<=20;j++){
   const r=sign<0?j/20:1-j/20
   const thickness=f>0?.028+1.15/f*(1-r*r):.026+.09*r*r
   profile.push(new T.Vector2(r*radius,sign*thickness))
  }
  const glass=mat(f>0?'#6aeeff':'#bd9cff',.28,.08,.12)
  const pane=mesh(new T.LatheGeometry(profile,64),glass,[0,0,0],head)
  pane.rotation.z=-Math.PI/2
  pane.name='lens-'+f
  for(const s of [-1,1])barrel(.065,.065,brass,0,0,s*(radius+.103+.0325),head,'z')
 }
 function lamp(head,parallel){
  const r=lampRadius(parallel?2:1),depth=lampDepth*.114
  // The emitting face is the station plane. The lamp housing extends left.
  let edge=-depth
  for(let j=4;j>=0;j--){
   const x=-.157-.048*j
   const body=barrel(r,x-.0135-edge,navy,(edge+x-.0135)/2,0,0,head)
   if(j===4)body.name='lamp-housing'
   barrel(r+.018,.027,ink,x,0,0,head)
   edge=x+.0135
  }
  barrel(r,-.073-edge,navy,(edge-.073)/2,0,0,head)
  barrel(r+.025,.065,brass,-.0405,0,0,head)
  barrel(r-.04,.004,ink,-.006,0,0,head)
  barrel(parallel?1.5*R:.086,.004,amber,-.002,0,0,head).name='发光面'
  if(parallel)for(let j=1;j<=3;j++)rim(.15*j,.009,warm,0,head)
  else{
   rim(.112,.018,steel,-.004,head)
   mesh(new T.SphereGeometry(.064,32,11,0,2*Math.PI,0,Math.PI/2).rotateZ(-Math.PI/2),warm,[0,0,0],head)
  }
 }
 function screen(head){
  const r=screenRadius*R
  bezel(r,r+.083,.115,ink,head)
  for(const s of [-1,1]){
   rim(r+.043,.015,brass,s*.0575,head,s)
   for(let j=0;j<24;j++){
    const a=Math.PI*j/12
    box([.003,.06,j%6?.012:.024],navy,[s*.0095,.81*Math.cos(a),.81*Math.sin(a)],head).rotation.x=a
   }
   for(const rr of [.34,.68])rim(rr,.004,steel,s*.008,head,s)
  }
  barrel(r,.016,ceramic,0,0,0,head).name='screen'
 }
 // Keep the seat's centre tangent to the barrel. Two cheek pieces follow
 // its actual 64-sided section, including the flats between adjacent ribs.
 const cradles=new Map()
 function saddle(p,radius,x,top,parent){
  const neck=isSource(p)?.059:p===6?.075:.092
  if(!cradles.has(radius)){
   const step=2*Math.PI/64,n=Math.ceil(.108/(step*radius))
   const reach=radius*Math.sin(n*step)
   // Flare below the lamp fins so the entire 0.106-wide post bears on metal.
   const base=new T.BoxGeometry(.132,.073,2*reach,1,2,1)
   const pos=base.attributes.position
   for(let i=0;i<pos.count;i++)if(pos.getY(i)>=0)pos.setX(i,Math.sign(pos.getX(i))*neck/2)
   base.computeVertexNormals()
   const outline=new T.Shape()
   for(let j=1;j<=n;j++)outline.lineTo(radius*Math.sin(j*step),radius*(1-Math.cos(j*step)))
   outline.lineTo(reach,0)
   const shape=new T.ExtrudeGeometry(outline,{depth:neck,bevelEnabled:false})
   shape.translate(0,0,-neck/2)
   cradles.set(radius,{base,cheek:mergeVertices(shape)})
   shape.dispose()
  }
  const {base,cheek}=cradles.get(radius)
  mesh(base,brass,[x,top-.0365,0],parent).name='镜架鞍座'
  for(const s of [-1,1])mesh(cheek,brass,[x,top,0],parent).rotation.y=s*Math.PI/2
 }
 let empty
 const stations=slots.map((slot,i)=>{
  const p=v[i],g=!p&&empty?empty.clone():group()
  if(!g.parent)root.add(g)
  g.position.x=X(i*10)
  g.userData.slot=i
  g.name='station-'+i
  if(!p&&empty)return g
  soft([.55,.105,.77],p?navy:ink,[0,-1.0305,0],g,.026).name='导轨滑座'
  const postX=isSource(p)?-.105:0
  barrel(.147,.063,p?brass:steel,postX,-.9465,0,g,'y')
  for(const z of [-.293,.293]){
   barrel(.044,.014,steel,.175,-.971,z,g,'y')
   box([.052,.004,.012],ink,[.175,-.962,z],g)
  }
  if(!p){
   barrel(.107,.014,ink,0,-.908,0,g,'y')
   for(const w of [true,false])box(w?[.127,.007,.02]:[.02,.007,.127],ticks,[0,-.8975,0],g)
   empty=pack(g)
   return g
  }
  const head=group([0,Y,0],g)
  let bottom
  if(isSource(p)){lamp(head,p===2);bottom=lampRadius(p)}
  else if(focal[p]){lens(head,focal[p]);bottom=aperture*R+.103}
  else{screen(head);bottom=screenRadius*R+.083}
  const top=Y-bottom
  rod([postX,-.725,0],[postX,top-.073,0],.053,steel,g).name='升降杆'
  barrel(.095,.19,navy,postX,-.82,0,g,'y')
  saddle(p,bottom,postX,top,g)
  barrel(.065,.068,brass,postX,-.818,.129,g,'z')
  barrel(.077,.051,ink,postX,-.818,.1885,g,'z')
  barrel(.04,.014,steel,postX,-.818,-.102,g,'z')
  return g
 })

 const paths=beams(v)
 const glow=basic('#ffb02e',.13),core=basic('#f38119'),highlight=basic('#fff4c6')
 const pulses=[]
 const dotShape=new T.SphereGeometry(.031,12,8)
 function light(b){
  const rays=group()
  rays.name='rays-'+b.start
  // Draw the accepted bundle, omitting marginal rays blocked by a stop
  // or falling outside the visible area at the end of the bench.
  const window=isSource(b.stop)?(lampRadius(b.stop)-.035)/R:screenRadius
  const span=Math.min(b.fraction,window/Math.max(eps,Math.abs(b.path.at(-1).h)))
  const points=b.path.map(({x,h})=>new T.Vector3(X(x),h*span*R,0))
  for(let j=1;j<points.length;j++){
   const a=points[j-1],c=points[j]
   // Split the surface at every real focus, including intermediate images.
   function cone(x0,h0,x1,h1){
    const geo=new T.CylinderGeometry(Math.abs(h1),Math.abs(h0),x1-x0,32,1,true)
    mesh(geo,glow,[(x0+x1)/2,Y,0],rays).rotation.z=-Math.PI/2
   }
   if(a.y*c.y< -eps){
    const cross=a.x+(c.x-a.x)*a.y/(a.y-c.y)
    cone(a.x,a.y,cross,0)
    cone(cross,0,c.x,c.y)
    ball(.048,warm,[cross,Y,0],rays)
   }else cone(a.x,a.y,c.x,c.y)
  }
  for(const [dy,dz] of [[1,0],[-1,0],[0,1],[0,-1],[0,0]]){
   const line=points.map(p=>new T.Vector3(p.x,Y+p.y*dy,p.y*dz))
   for(let j=1;j<line.length;j++){
    const a=line[j-1],c=line[j]
    rod(a,c,dy?.013:.009,dy?core:amber,rays).name='ray'
   }
   const length=line.at(-1).x-line[0].x
   const count=Math.ceil(length/1.75)
   for(let j=0;j<count;j++){
    const dot=mesh(dotShape,highlight,[0,0,0],rays)
    dot.name='pulse'
    pulses.push(t=>{
     const travel=length-.16
     const x=line[0].x+.1+(t*1.48+travel*j/count)%travel
     const next=line.findIndex((p,i)=>i>0&&p.x>=x)
     const a=line[next-1],c=line[next]
     dot.position.lerpVectors(a,c,(x-a.x)/(c.x-a.x))
    })
   }
  }
  if(b.stop===6){
   const screen=stations[b.x/10]
   const size=Math.min(screenRadius,b.radius)*R
   for(const s of [-1,1]){
    barrel(Math.max(.035,size),.008,b.sharp?core:basic('#ff9d25',.62),s*.02,Y,0,screen).name='spot'
    if(b.sharp){
     barrel(.018,.009,warm,s*.0285,Y,0,screen)
     rim(.092,.008,amber,s*.008,screen,s).position.y=Y
    }
   }
  }
  if(b.distance< -eps){
   // A dashed construction line cannot transport a pulse or make a spot.
   const last=points.at(-2),left=Math.max(X(0),X(b.focus))
   for(const sign of [-1,1]){
    const at=x=>[x,Y+sign*last.y*(x-X(b.focus))/(last.x-X(b.focus)),0]
    for(let x=left;x<last.x;x+=.105)rod(at(x),at(Math.min(last.x,x+.06)),.01,violet,rays)
   }
   pack(rays)
  }
 }
 paths.forEach(light)
 stations.forEach((g,i)=>{if(v[i])pack(g)})
 pack(root)
 // Keep the named ray, pulse and station nodes as the picking and animation
 // sources. Identical geometry is drawn once across the entire bench.
 batchRigidParts(k,root)
 const update=t=>pulses.forEach(move=>move(t))
 update(0);k.flush()
 return {root,update,flush:k.flush,duration:pulses.length?Infinity:0}
}

export const lab={
 title:'光学导轨',
 intro:'在七个位置搭配光源、透镜和光屏。移走光屏，看看会聚后的光线往哪里走。',
 rule:'光从左向右传播，遇光屏或下一盏灯停止。薄透镜满足 1/u + 1/v = 1/f，凸透镜焦距为正，凹透镜为负。紫色虚线表示反向延长线。',
 limit:'近轴模型，点光源边缘光线斜率为 0.055，平行光束直径 3 cm。镜孔直径 3.6 cm，光屏直径 5 cm。只画通过镜孔且落在显示范围内的光束。横向尺寸放大，亮点只示方向，忽略衍射和像差。',
 source:['OpenStax《大学物理》第三卷 2.4 薄透镜','https://openstax.org/books/university-physics-volume-3/pages/2-4-thin-lenses'],
 slots,presets:[
  {name:'两倍焦距',values:[1,0,0,4,0,0,6]},
  {name:'焦点出射',values:[1,3,0,0,0,0,6]},
  {name:'凹镜虚像',values:[2,0,0,5,0,6,0]},
  {name:'双镜成像',values:[1,3,0,0,3,6,0]},
  {name:'空导轨',values:[0,0,0,0,0,0,0]}
 ],solve,create
}
