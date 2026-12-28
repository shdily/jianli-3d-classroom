import * as T from 'three'
import {makeKit} from '../primitives.js'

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
 const ink=mat('#14283d',1,.38,.34),navy=mat('#285069',1,.36,.3)
 const steel=mat('#b7d2df',1,.65,.24),brass=mat('#f5b858',1,.5,.25)
 const ceramic=mat('#f3eedf',1,.08,.44), mint=mat('#2bbdb8'), violet=mat('#a482ea')
 const amber=basic('#ffab35'),warm=basic('#fff2b4'),ticks=basic('#d0e6ec')
 function barrel(r,w,m,x,y,z,parent,dir='x'){
  const o=cyl(r,r,w,m,[x,y,z],parent)
  if(dir==='x')o.rotation.z=-Math.PI/2
  if(dir==='z')o.rotation.x=Math.PI/2
  return o
 }
 function rim(r,t,m,x,parent){
  const o=ring(r,t,m,[x,0,0],parent)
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
   box(dx?[.014,.064,.005]:[.074,.014,.005],ticks,[x+dx*.038,-1.423+dy*.07,.634])
  }
 }
 soft([7.92,.34,1.26],ink,[0,-1.37,0],root,.04)
 soft([7.94,.08,1.28],navy,[0,-1.58,0],root,.02)
 for(const s of [-1,1]){
  for(const z of [-.36,.36]){
   barrel(.18,.12,ink,s*3.51,-1.68,z,root,'y')
   barrel(.173,.035,brass,s*3.51,-1.64,z,root,'y')
  }
  barrel(.048,7.64,steel,0,-1.131,s*.25,root)
  soft([.18,.21,.81],navy,[s*3.82,-1.095,0])
  barrel(.054,.02,brass,s*3.82,-.98,0,root,'y')
 }
 for(let i=0;i<=60;i++){
  const len=i%10===0?.129:i%5===0?.09:.052
  box([.015,len,.006],i%10===0?amber:ticks,[X(i),-1.209-len/2,.633])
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
   rim(radius+.022,.018,steel,.061*sign,head)
   rim(radius+.064,.022,accent,.065*sign,head)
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
  for(const s of [-1,1])barrel(.065,.065,brass,0,0,s*.739,head,'z')
 }
 function lamp(head,parallel){
  const r=lampRadius(parallel?2:1),depth=lampDepth*.114
  // The emitting face is the station plane. The lamp housing extends left.
  barrel(r,depth-.008,navy,-(depth+.008)/2,0,0,head).name='lamp-housing'
  barrel(r+.025,.062,brass,-.042,0,0,head)
  for(let j=0;j<5;j++)barrel(r+.018,.027,ink,-.157-.048*j,0,0,head)
  barrel(r-.04,.008,ink,-.004,0,0,head)
  barrel(parallel?1.5*R:.086,.008,amber,0,0,0,head)
  if(parallel)for(let j=1;j<=3;j++)rim(.15*j,.009,warm,.005,head)
  else{
   rim(.112,.018,steel,0,head)
   ball(.064,warm,[0,0,0],head)
  }
 }
 function screen(head){
  const r=screenRadius*R
  bezel(r,r+.083,.115,ink,head)
  for(const s of [-1,1]){
   rim(r+.043,.015,brass,s*.058,head)
   for(let j=0;j<24;j++){
    const a=Math.PI*j/12
    rod([s*.01,.78*Math.cos(a),.78*Math.sin(a)],
     [s*.01,.84*Math.cos(a),.84*Math.sin(a)],j%6?.006:.012,navy,head)
   }
   for(const rr of [.34,.68])rim(rr,.004,steel,s*.01,head)
  }
  barrel(r,.016,ceramic,0,0,0,head).name='screen'
 }
 const stations=slots.map((slot,i)=>{
  const p=v[i],g=group([X(i*10),0,0])
  g.userData.slot=i
  g.name='station-'+i
  soft([.55,.105,.77],p?navy:ink,[0,-1.03,0],g,.026)
  const postX=isSource(p)?-.105:0
  barrel(.147,.063,p?brass:steel,postX,-.946,0,g,'y')
  if(!p){
   barrel(.107,.014,ink,0,-.908,0,g,'y')
   for(const w of [true,false])box(w?[.127,.007,.02]:[.02,.007,.127],ticks,[0,-.898,0],g)
   return g
  }
  const head=group([0,Y,0],g)
  let bottom
  if(isSource(p)){lamp(head,p===2);bottom=lampRadius(p)}
  else if(focal[p]){lens(head,focal[p]);bottom=aperture*R+.103}
  else{screen(head);bottom=screenRadius*R+.083}
  const top=Y-bottom
  rod([postX,-.91,0],[postX,top,0],.053,steel,g)
  barrel(.095,.19,navy,postX,-.82,0,g,'y')
  barrel(.073,.073,brass,postX,top-.03,0,g,'y')
  barrel(.065,.14,brass,postX,-.818,.101,g,'z')
  barrel(.077,.051,ink,postX,-.818,.189,g,'z')
  return g
 })

 const paths=beams(v)
 const glow=basic('#ffb02e',.13),core=basic('#f38119'),highlight=basic('#fff4c6')
 const pulses=[]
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
    const dot=ball(.031,highlight,[0,0,0],rays)
    dot.name='pulse'
    pulses.push(t=>{
     const x=line[0].x+(t*1.48+length*j/count)%length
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
    barrel(Math.max(.035,size),.008,b.sharp?core:basic('#ff9d25',.62),s*.018,Y,0,screen).name='spot'
    if(b.sharp){
     barrel(.018,.009,warm,s*.023,Y,0,screen)
     rim(.092,.008,amber,s*.02,screen).position.y=Y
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
  }
 }
 paths.forEach(light)
 const update=t=>pulses.forEach(move=>move(t))
 update(0)
 return {root,update,duration:pulses.length?Infinity:0}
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
