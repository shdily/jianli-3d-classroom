// Local geometry only. The quantitative encodings are in model coordinates.
// Decorative apparatus and the distances in the parallax schematic have
// independent display scales. Time is normalized separately for each scene.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {round} from './courses.js'
import {parsecs,transitDepth,systemMass,fluxRatio,geoSpeed,parcelTemperature,riverSlope,coastShift,runData,storage} from './cosmos.js'

const {PI,sin,cos,hypot,sqrt,acos}=Math,TAU=PI*2
const midnight='#19354b',slate='#35546d',cream='#fff4d2',mint='#2dd4bc',teal='#00897e',gold='#ffb522',red='#ff6546',ice='#83e3f2',azure='#1577dc',grape='#8650d7'
const named=(o,name)=>(o.name=name,o)
const cycle=(value,min,max,step=1)=>value>=max?min:value+step
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const lerp=(a,b,u)=>a+(b-a)*u
const tick=(k,f)=>{k.tick(f);f(0)}
const label=(k,text,p,c,dx,dy,parent)=>{const tag=k.label(text,p,c===azure?'#49a8ff':c===teal?mint:c,parent);tag.pin=[dx,dy];return tag}
const polar=(r,a,h=0)=>[r*cos(a),h,r*sin(a)]
function dash(k,a,b,n,color,r=.012,parent){
 const out=k.group(undefined,parent),at=t=>a.map((v,i)=>lerp(v,b[i],t))
 for(let i=0;i<n;i++)k.rod(at(i/n),at((i+.58)/n),r,color,out)
 return out
}
function dial(k,r,h,parent){
 const obj=k.group([0,h,0],parent)
 k.cyl(r-.06,r-.18,.14,midnight,[0,-.14,0],obj)
 k.cyl(r-.015,r-.03,.072,slate,[0,-.055,0],obj)
 k.cyl(r-.14,r-.14,.03,midnight,[0,-.015,0],obj)
 k.ring(r-.04,.019,gold,[0,-.02,0],obj)
 k.ring(r-.27,.009,'#5392b5',[0,0,0],obj)
 for(let i=0;i<48;i++){
  const a=i*TAU/48,long=i%4===0
  k.rod(polar(r-.105,a),polar(r-(long?.23:.17),a),long?.015:.009,long?gold:ice,obj)
 }
 return obj
}
function orb(k,r,a,b,pos,p){
 const obj=k.group(pos,p),geo=new T.SphereGeometry(r,64,40),point=geo.attributes.position
 const rgb=[],start=new T.Color(a),finish=new T.Color(b)
 for(let i=0;i<point.count;i++){
  const x=point.getX(i)/r,y=point.getY(i)/r,z=point.getZ(i)/r
  const v=clamp(.57+.24*sin(12*x+5*z+sin(13*y))+.19*sin(20*y+cos(7*z)*3)+.11*sin(60*z+cos(12*x)))
  const c=start.clone().lerp(finish,v)
  rgb.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 const mat=k.mat(0xffffff,1,.04,.74);mat.vertexColors=true;mat.emissive.set(a);mat.emissiveIntensity=.61
 k.mesh(geo,mat,[0,0,0],obj)
 k.ball(r*1.07,k.basic(a,.13),[0,0,0],obj)
 k.ball(r*1.17,k.basic(b,.055),[0,0,0],obj)
 for(let j=0;j<4;j++){
  const loop=k.ring(r*.28,.018*r,b,polar(r*.79,j*1.56),obj)
  loop.rotation.set(1.4,j*-.73,.2)
 }
 return obj
}
function sparkles(k,positions){
 for(const [x,y,z,r=.073] of positions){
  const star=k.group([x,y,z])
  k.mesh(new T.OctahedronGeometry(r),gold,[0,0,0],star).scale.y=1.9
  k.mesh(new T.OctahedronGeometry(r*.58),ice,[0,0,0],star).scale.x=2.25
 }
}

function parallax(k,[q],step){
 k.view(.21,.252,.938)
 const h=-.894,r=2.23,starY=.79+1.04*(200-q)/175
 dial(k,r+.51,h-.475)
 const sun=orb(k,.417,'#ff7a00','#ffe86d',[0,h,0])
 k.ring(r,.025,mint,[0,h,0])
 const target=named(orb(k,.28,'#299dec','#dfedff',[0,starY,0]),'target')
 k.bind(target,0,cycle(q,25,200,25))
 const earth=named(k.group(),'earth')
 k.ball(.193,azure,[0,0,0],earth)
 for(let i=0;i<7;i++){
  const a=1.9*i,el=.96*sin(i*.91),c=cos(el)
  k.mesh(new T.IcosahedronGeometry(.067,0),mint,[.147*cos(a)*c,.147*sin(el),.147*sin(a)*c],earth)
 }
 k.ring(.223,.012,cream,[0,0,0],earth).rotation.set(.8,.08,.25)
 for(const dir of [-1,1]){
  const p=[dir*r,h,0]
  k.ball(.092,dir<0?mint:gold,p)
  k.rod(p,[0,starY,0],step===1?.026:.017,dir<0?teal:gold)
  dash(k,p,[0,h,0],9,ice)
 }
 dash(k,[0,h,0],[0,starY,0],11,slate)
 const angle=Math.atan2(r,starY-h)
 k.tube(Array.from({length:16},(_,i)=>[.61*sin(angle*i/15),starY-.61*cos(angle*i/15),0]),step===1?.041:.023,red)
 sparkles(k,[[-2.44,1.04,-.91],[-1.65,1.56,-.7,.053],[1.88,1.24,-1.33],[2.73,.73,-.57,.048]])
 const beam=named(k.rod([0,0,0],[0,1,0],.012,k.basic(azure,.7)),'sightline')
 const dir=new T.Vector3(),axis=new T.Vector3(0,1,0)
 tick(k,u=>{
  earth.position.fromArray(polar(r,PI-PI*u,h))
  earth.rotation.y=TAU*u;target.rotation.y=1.5*u;sun.rotation.y=-u
  dir.subVectors(target.position,earth.position)
  beam.scale.y=dir.length()
  beam.position.copy(earth.position).lerp(target.position,.5)
  beam.quaternion.setFromUnitVectors(axis,dir.normalize())
 })
 label(k,step===3?'约 '+round(parsecs(q))+' pc':'近星',[0,.11,0],azure,76,-10,target)
 label(k,'1 AU',[r*.55,h,0],gold,69,28)
 label(k,step===1?'方向差 '+q*2+' mas':'半年轨迹',[-r,h,0],mint,-47,-54)
 if(step>0)label(k,'p = '+q+' mas',[.15,starY-.63,0],red,-76,-3)
}

// Intersection of an opaque disk of radius r with a uniform disk of radius 1.
// The branches at both contacts avoid division by zero or tiny square roots
// of negative values from floating point roundoff.
export function obscured(r,d){
 if(d>=1+r)return 0
 if(d<=1-r)return r*r
 const a=acos(clamp((d*d+1-r*r)/(2*d),-1,1))
 const b=acos(clamp((d*d+r*r-1)/(2*d*r),-1,1))
 return (a+b*r*r-.5*sqrt(Math.max(0,(1+r-d)*(d+1-r)*(d+r-1)*(d+1+r))))/PI
}
function transit(k,[ratio,offset],step){
 k.view(0,.015,.998)
 const x=-1.96,R=1.39,r=ratio/100,b=offset/100,depth=transitDepth(ratio)
 const star=k.group([x,0,0])
 const disk=(rad,thick,c,z,parent)=>{
  const shape=k.cyl(rad,rad,thick,c,[0,0,z],parent)
  shape.rotation.x=PI/2;return shape
 }
 const field=disk(R,.15,k.basic('#ffc046'),-.075,star)
 named(field,'star-disk')
 disk(R+.074,.2,red,-.145,star)
 disk(R+.156,.16,midnight,-.235,star)
 for(let i=0;i<48;i++){
  const a=TAU*i/48
  const slit=k.soft([.023,i%4===0?.13:.066,.036],i%4===0?gold:cream,[(R+.11)*sin(a),(R+.11)*cos(a),-.127],star,.009)
  slit.rotation.z=-a
 }
 // The path is one data coordinate across the sky and the graph, so the
 // corresponding cursor moves together with the foreground body.
 const point=u=>lerp(-1.32,1.32,u)
 const plot=u=>[.54+2.84*u,.72-33*obscured(r,hypot(point(u),b)),.074]
 const board=k.group([1.96,0,-.15])
 k.soft([3.52,2.78,.22],midnight,[0,0,0],board,.13)
 k.soft([3.34,2.53,.055],slate,[0,0,.11],board)
 for(let i=0;i<5;i++)k.rod([.48,.72-.33*i,.026],[3.45,.72-.33*i,.026],.011,i===0?cream:'#78acbe')
 for(let i=0;i<9;i++)k.rod([.54+.355*i,.84,.018],[.54+.355*i,-.78,.018],.008,'#7396aa')
 k.arrow([.48,-.96,.021],[3.52,-.96,.021],ice,.022)
 for(let i=0;i<3;i++)k.ball(.045,[red,gold,mint][i],[3.47-.143*i,1.115,.016])
 const graph=named(k.tube(Array.from({length:161},(_,i)=>plot(i/160)),step===3?.034:.024,mint),'curve')
 k.bind(graph,1,cycle(offset,0,60,20))
 const planet=named(k.ball(R*r,midnight,[0,0,0]),'planet')
 k.bind(planet,0,cycle(ratio,5,20,5))
 k.bind(field,1,cycle(offset,0,60,20))
 dash(k,[x-1.3*R,b*R,.023],[x+1.3*R,b*R,.023],23,slate)
 k.ball(.036,red,[x,0,.02])
 if(b>0)k.rod([x,0,.025],[x,b*R,.025],.019,red)
 if(step===2)k.rod([x,-R,.018],[x,0,.018],.013,slate)
 const cursor=named(k.ball(.073,gold,[0,0,0]),'cursor')
 const scan=k.rod([0,.88,.052],[0,-.87,.052],.012,k.basic('#ffcd36',.8))
 const readout=label(k,'',[0,.032,0],gold,21,-46,cursor)
 tick(k,u=>{
  planet.position.set(x+R*point(u),b*R,R*r+.022)
  cursor.position.fromArray(plot(u));scan.position.x=cursor.position.x
  readout.text='光度 '+round(100*(1-obscured(r,hypot(point(u),b))))+'%'
 })
 label(k,'半径比 '+ratio+'%',[0,R*r,0],azure,-45,-48,planet)
 label(k,step===3?'最大降幅 '+depth+'%':'时间 →',[1.97,-.98,.04],mint,8,40)
}

function binarystars(k,[a,t],step){
 k.view(.19,.525,.99)
 const R=.817*a,rA=R/3,rB=R*2/3
 dial(k,3.24,-.32)
 k.ring(rA,.025,red);k.ring(rB,.024,mint)
 const hub=k.cyl(.084,.12,.48,gold,[0,-.077,0])
 k.ball(.122,gold,[0,.135,0])
 k.ring(.221,.013,cream)
 k.bind(hub,1,cycle(t,1,4))
 const arm=named(k.group(),'arms')
 const A=named(orb(k,.416,'#fa551e','#ffdd56',[-rA,0,0],arm),'primary')
 const B=named(orb(k,.283,azure,'#b9ffff',[rB,0,0],arm),'companion')
 k.rod([-rA,0,0],[0,0,0],.024,gold,arm)
 k.rod([0,0,0],[rB,0,0],.024,ice,arm)
 k.bind(A,0,cycle(a,2,5));k.bind(B,1,cycle(t,1,4))
 if(step>0){
  k.rod([-rA,.74,0],[rB,.74,0],.018,gold,arm)
  for(const x of [-rA,rB]){
   k.rod([x,.59,0],[x,.91,0],.023,gold,arm)
   dash(k,[x,.54,0],[x,0,0],5,cream,.012,arm)
  }
 }
 // Each stage spans one nominal year, regardless of the chosen period.
 tick(k,u=>{arm.rotation.y=-.195+TAU*u/t;A.rotation.y=2*u;B.rotation.y=-2*u})
 label(k,'甲 · 2 份',[0,.25,0],red,-63,-33,A)
 label(k,'乙 · 1 份',[0,.22,0],ice,61,-35,B)
 label(k,'质心',[0,.085,0],gold,-4,51)
 if(step>0)label(k,step===3?'总质量约 '+round(systemMass(a,t))+' 倍太阳质量':'间距 '+a+' AU',[(rB-rA)/2,.76,0],gold,12,-42,arm)
}

function magnitude(k,[a,b],step){
 k.view(.16,.18,1.055)
 const ratio=fluxRatio(a,b),floor=-1.322,dy=2.43
 k.soft([5.83,.27,2.08],midnight,[0,floor-.21,0],undefined,.12)
 k.soft([5.55,.114,1.87],slate,[0,floor-.081,0])
 k.soft([1.6,.072,.108],gold,[0,floor-.15,1.03])
 for(let i=-2;i<=2;i++)k.ball(.034,i===0?gold:mint,[i*.24,floor-.15,1.096])
 for(const index of [0,1]){
  const dir=2*index-1,x=dir*1.95,m=index?b:a,c=index?ice:gold,tint=index?azure:red
  const sun=orb(k,.49,tint,c,[x,.67,-.04])
  k.bind(sun,index,index?cycle(b,3,5):cycle(a,0,2))
  k.cyl(.393,.503,.15,midnight,[x,floor+.064,0])
  k.cyl(.37,.37,.136,tint,[x,floor+.21,0])
  k.ring(.407,.026,c,[x,floor+.27,0])
  const lightCone=k.cyl(.074,.348,1.14,k.basic(c,.216/(index?sqrt(ratio):1)),[x,-.451,0])
  k.bind(lightCone,index,index?cycle(b,3,5):cycle(a,0,2))
  const h=dy/(index?ratio:1),at=dir*.548
  const post=k.soft([.695,dy+.18,.163],midnight,[at,floor+dy/2,-.29])
  k.bind(post,index,index?cycle(b,3,5):cycle(a,0,2))
  for(let j=0;j<=10;j++){
   const start=at+.21*dir
   k.rod([start,floor+j*dy/10,-.192],[start+dir*(j%5===0?.119:.063),floor+j*dy/10,-.192],.012,cream)
  }
  const pillar=named(k.cyl(.183,.183,h,tint,[at,floor+h/2,.05]),'column-'+index)
  k.bind(pillar,index,index?cycle(b,3,5):cycle(a,0,2))
  k.cyl(.18,.18,.01,c,[at,floor+h,.05])
  const packets=Array.from({length:4},()=>k.ball(.046,c,[x,0,.016]))
  tick(k,u=>{
   sun.rotation.y=u*2.4
   packets.forEach((photon,i)=>{
    const phase=(u+i/4)%1
    photon.visible=index===0||phase<1/ratio
    photon.position.set(x+.13*sin(i*1.9)*phase,.07-1.065*phase,.194*phase)
   })
  })
  label(k,(index?'乙 · ':'甲 · ')+m+' 等',[x,.88,0],c,dir*64,-36)
  if(step>=1||index)label(k,index?round(100/ratio)+'%':'100%',[at,floor+h,.05],c,-dir*12,step===2?44:-41)
 }
}


function geowind(k,[dp,lat],step){
 k.view(-.16,.69,1.03)
 const speed=geoSpeed(dp,lat),F=.151*dp,v=.175*speed,start=-v/2
 k.soft([6.6,.28,4.03],midnight,[0,-.59,0],undefined,.13)
 k.soft([6.35,.08,3.87],gold,[0,-.443,0])
 for(let j=0;j<24;j++){
  const c=new T.Color('#256dce').lerp(new T.Color('#eb8749'),j/23)
  k.box([6.2,.065,.15],c,[0,-.39,-1.725+.15*j])
 }
 for(let i=0;i<=dp;i++){
  const z=lerp(-1.74,1.74,i/dp)
  const line=named(k.rod([-3,-.33,z],[3,-.33,z],i===dp/2?.027:.015,k.basic(i===dp/2?cream:'#cbe6f5')),'isobar-'+i)
  k.bind(line,0,cycle(dp,2,10,2))
  for(const side of [-1,1])k.ball(.041,cream,[3*side,-.33,z])
 }
 const pivot=[start,.273,0]
 k.ball(.115,midnight,pivot)
 k.bind(named(k.arrow(pivot,[v/2,.273,0],mint,.068),'wind'),1,cycle(lat,30,60,15))
 for(const sign of [-1,1]){
  const arrow=named(k.arrow(pivot,[start,.273,sign*F],sign<0?gold:red,.053),sign<0?'gradient':'deflection')
  k.bind(arrow,0,cycle(dp,2,10,2))
 }
 const rows=[]
 for(let j=0;j<7;j++){
  const z=-1.42+j*.469
  const row=k.group([0,-.22,z]);rows.push(row)
  for(let i=0;i<3;i++){
   const dashX=i*1.74
   k.arrow([dashX-.185,0,0],[dashX+.185,0,0],k.basic(cream),.019,row)
  }
 }
 tick(k,u=>{rows.forEach((g,j)=>g.position.x=-2.61+(u*speed*.134+j*.39)%1.74)})
 label(k,'北 · '+(1000-dp/2)+' hPa',[2.72,-.33,-1.74],azure,22,-35)
 label(k,'南 · '+(1000+dp/2)+' hPa',[2.72,-.33,1.74],red,9,29)
 if(step<2)label(k,'气压梯度力',[start,.273,-F],gold,-70,-24)
 else label(k,'向东 '+round(speed)+' m/s',[v/2,.273,0],mint,76,-35)
 label(k,'地转偏向力',[start,.273,F],red,-75,29)
}

function pine(k,pos,h=.55){
 const tree=k.group(pos)
 k.rod([0,0,0],[0,.53*h,0],.069*h,'#894e31',tree)
 for(const [height,r,tint] of [[.49,.31,'#007967'],[.73,.249,'#14af80']])
  k.mesh(new T.ConeGeometry(r*h,h*.61,8),tint,[0,h*height,0],tree)
}
function dryparcel(k,[t,h],step){
 k.view(.23,.17,1.056)
 const floor=-1.565,x=.49,y=h=>floor+.35+.000903*h,temperature=parcelTemperature(t,h)
 k.soft([5.95,.24,1.94],midnight,[0,floor-.12,0],undefined,.12)
 k.soft([5.72,.078,1.76],'#8fc34a',[0,floor,0])
 for(const [cx,z,r,H] of [[-2.02,.18,.754,1.53],[-1.27,-.315,1.05,2.66],[-.725,.37,.586,1.24]]){
  const cone=(frac,c)=>k.mesh(new T.ConeGeometry(r*frac,H*frac,7),c,[cx,floor+H*(1-frac/2),z])
  cone(1,'#516d88')
  const top=cone(.258,'#eaf6ff');top.scale.set(1.025,1.004,1.025)
 }
 for(const [cx,z] of [[-2.4,.59],[-2.12,.747],[-1.625,.68],[-.195,.64],[1.19,-.412]])pine(k,[cx,floor+.023,z],.52+.07*sin(cx*17))
 const axis=-.11
 k.rod([axis,floor,-.24],[axis,y(3100),-.24],.027,slate)
 for(let i=0;i<7;i++){
  const a=k.rod([axis,y(i*500),-.24],[axis+(i%2?.108:.174),y(i*500),-.24],.025,i*500===h?red:midnight)
  if(i)k.bind(a,1,i*500)
 }
 const parcel=named(k.group(),'parcel')
 const surface=k.mat(red,.67,.04,.32)
 k.ball(.356,surface,[0,0,0],parcel)
 k.ring(.413,.027,gold,[0,0,0],parcel).rotation.x=-1.35
 for(let i=0;i<13;i++)k.ball(.027,i%2?cream:gold,polar(.207,i*2.35,sin(i)*.16),parcel)
 k.dragXY(parcel,(_,Y)=>({1:clamp(Math.round((Y-y(0))/.4515)*500,500,3000)}))
 const tempY=value=>floor+.27+(value+20)*.056
 k.soft([.86,3.23,.236],midnight,[2.078,.046,0])
 const meter=named(k.cyl(.108,.108,1,red,[1.978,0,.16]),'temperature')
 k.ball(.18,red,[1.978,tempY(-20),.16])
 k.bind(meter,0,cycle(t,12,30,6))
 for(let j=-20;j<=30;j+=2)k.rod([2.146,tempY(j),.146],[j%10?2.243:2.351,tempY(j),.146],.015,j===0?gold:cream)
 k.ring(.31,.014,teal,[x,y(h),.005])
 const tag=label(k,'',[0,.298,0],teal,19,-41,parcel)
 const reading=label(k,'',[0,.5,0],red,67,-12,meter)
 tick(k,u=>{
  const height=u*h,temp=parcelTemperature(t,height),Y=tempY(temp)
  parcel.position.set(x,y(height),0);parcel.rotation.y=.86*u;parcel.scale.setScalar(1+height/15500)
  surface.color.set(azure).lerp(new T.Color(red),clamp((temp+10)/34))
  meter.scale.y=Y-tempY(-20);meter.position.y=(Y+tempY(-20))/2
  tag.text=Math.round(height)+' m';reading.text=round(temp)+' °C'
 })
 label(k,step>1?'终点约 '+round(temperature)+' °C':'抬升 '+h+' m',[axis,y(h),-.24],gold,-85,-37)
}

// Joined strips share the same arc-length samples. The channel slants
// vertically by a fixed amount per unit projected centreline distance.
function strip(k,a,b,color,parent){
 const p=[],idx=[]
 a.forEach((v,i)=>{
  p.push(...v,...b[i])
  if(i){const j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1)}
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals()
 const m=color?.isMaterial?color:k.mat(color,1,.046,.688)
 m.side=T.DoubleSide
 return k.mesh(g,m,[0,0,0],parent)
}
function rivergrade(k,[drop,len],step){
 k.view(-.27,.442,1.023)
 const L=4.06+.024*len,H=.0092*drop,base=-.735,N=88
 const arc=[0],plan=Array.from({length:N+1},(_,i)=>[(i/N-.5)*L,.655*sin(4*PI*i/N)])
 for(let i=1;i<=N;i++)arc.push(arc[i-1]+hypot(plan[i][0]-plan[i-1][0],plan[i][1]-plan[i-1][1]))
 const level=i=>base+H*(1-arc[i]/arc[N])
 const at=(i,dy=0,dz=0)=>[plan[i][0],level(i)+dy,plan[i][1]+dz]
 const line=(dy,dz)=>plan.map((_,i)=>at(i,dy,dz))
 named(strip(k,line(0,-.213),line(0,.213),'#258ed8'),'river')
 for(const s of [-1,1]){
  const border=s*1.41
  const outer=plan.map(([x],i)=>[x,level(i)+.106,border])
  strip(k,line(0,s*.213),line(.106,s*.312),'#facb75')
  strip(k,line(.106,s*.312),outer,s===1?'#87bf57':'#60ab58')
  strip(k,outer,outer.map(([x])=>[x,-1.064,border]),'#c18450')
  for(const dy of [.128,.212])strip(k,outer.map(([x,y,z])=>[x,y-dy,z]),outer.map(([x,y,z])=>[x,y-dy-.027,z]),'#e6b461')
  for(const end of [0,N]){
   strip(k,[at(end),at(end,0,s*.213),at(end,.106,s*.312),outer[end]],[[plan[end][0],-1.064,0],[plan[end][0],-1.064,s*.213],[plan[end][0],-1.064,s*.312],[plan[end][0],-1.064,border]],'#be884d')
  }
 }
 k.soft([L+.086,.225,2.883],midnight,[0,-1.142,0])
 for(const i of [4,9,14,24,29,34,39,48,53,58,67,72,77,81]){
  const z=plan[i][1]>.1?-1.094:1.047
  pine(k,[plan[i][0],level(i)+.097,z],.32+.34*(1+cos(i*1.7))/2)
 }
 const markers=[]
 for(const i of [0,N]){
  const pos=at(i)
  const pole=k.group(pos)
  k.cyl(.073,.088,.729,cream,[0,.344,0],pole)
  k.ball(.115,i?teal:red,[0,.712,0],pole)
  k.soft([.367,.203,.044],i?teal:red,[i?-.21:.21,.568,0],pole)
  k.bind(pole,i?1:0,i?cycle(len,20,100,20):cycle(drop,40,200,40))
  label(k,(i?100:100+drop)+' m',[0,.73,0],i?teal:red,i?45:-51,-37,pole)
 }
 for(let j=0;j<7;j++)markers.push(k.ball(.059,j?cream:gold,[0,0,0]))
 if(step===1||step===2)dash(k,at(0,.26),at(N,.26),20,slate)
 tick(k,u=>{
  markers.forEach((m,j)=>{
   const d=arc[N]*((u+j/7)%1)
   let i=1
   while(arc[i]<d&&i<N)i++
   const f=(d-arc[i-1])/(arc[i]-arc[i-1])
   m.position.fromArray(at(i-1,.044).map((v,id)=>lerp(v,at(i,.044)[id],f)))
  })
 })
 label(k,step===3?'纵比降 '+round(riverSlope(drop,len))+'‰':'沿河 '+len+' km',at(54),azure,-36,55)
}

function tideline(k,[height,slope],step){
 k.view(-.28,.323,.912)
 const x0=-1.962,scale=.094,W=coastShift(height,slope)*scale,dydx=.0048*slope/scale,y0=-.298
 const xmax=3.1,xmin=-3.1,crest=Math.min(xmax,x0+(1.136-y0)/dydx)
 const y=x=>y0+(x-x0)*dydx
 const floor=y(xmin)-.142,Z=1.319

 // Build cutaway prisms with a straight beach and a horizontal water plane.
 function prism(x1,x2,b1,b2,t1,t2,material,name){
  const shape=new T.Shape()
  shape.moveTo(x1,b1);shape.lineTo(x2,b2);if(b2!==t2)shape.lineTo(x2,t2);shape.lineTo(x1,t1);shape.closePath()
  const mesh=k.mesh(new T.ExtrudeGeometry(shape,{depth:Z*2,bevelEnabled:false}),material,[0,0,-Z])
  return named(mesh,name)
 }
 prism(xmin,crest,floor,floor,y(xmin),y(crest),'#efbe71','beach')
 if(crest<xmax)k.box([xmax-crest,y(crest)-floor,2*Z],'#efbe71',[(xmax+crest)/2,(y(crest)+floor)/2,0])
 k.soft([xmax-xmin+.091,.16,Z*2+.116],midnight,[(xmax+xmin)/2,floor-.077,0])
 const sheet=prism(0,1,0,1,1,1,k.mat('#0086d5',.744,.02,.11),'tide')
 sheet.position.x=xmin;sheet.position.y=y(xmin);sheet.material.side=T.FrontSide
 const marker=named(k.rod([0,0,-Z],[0,0,Z],.041,cream),'shore')
 k.bind(marker,0,cycle(height,.5,2,.5))
 k.rod([x0,y0,-Z],[x0,y0,Z],.027,red)
 const end=x0+W,endY=y(end)
 k.rod([x0,y0,Z+.056],[x0,endY,Z+.056],.022,red)
 k.rod([x0,endY,Z+.056],[end,endY,Z+.056],.021,teal)
 k.rod([x0,y0,Z+.056],[end,endY,Z+.056],.022,gold)
 const b=k.group([xmax-.313,y(Math.min(crest,xmax-.313)),-.51])
 k.rod([0,-.1,0],[0,.839,0],.032,slate,b)
 for(let i=0;i<8;i++){
  const sector=new T.CylinderGeometry(.037,.488,.24,1,1,true,i*PI/4,PI/4)
  const mat=k.mat(i%2?cream:red);mat.side=T.DoubleSide
  k.mesh(sector,mat,[0,.728,0],b)
 }
 k.ball(.066,red,[0,.853,0],b);k.bind(b,1,cycle(slope,5,20,5))
 for(let j=0;j<5;j++){
  const pebble=k.mesh(new T.DodecahedronGeometry(.069+.018*(j%3)),j%2?gold:cream,[xmax-.25,y(Math.min(crest,xmax-.25))+.027,.254+j*.171])
  pebble.scale.y=.68
 }
 const ripples=Array.from({length:5},(_,i)=>k.rod([0,0,-.154],[0,0,.154],.017,ice))
 const reading=label(k,'',[0,0,.34],azure,4,-49,marker)
 tick(k,u=>{
  const x=x0+u*W,Y=y(x)
  sheet.scale.set(x-xmin,Y-y(xmin),1)
  marker.position.set(x,Y+.016,0)
  ripples.forEach((seg,j)=>seg.position.set(lerp(xmin,x,.16+((j*.27+.66*u)%1)*.7),Y+.017,-.946+.475*j))
  reading.text='上涨 '+round(u*height)+' m'
 })
 label(k,'原水边',[x0,y0,.8],red,-65,38)
 label(k,step>1?'水平 '+round(coastShift(height,slope))+' m':'坡度 '+slope+'%',[end,endY,Z],teal,67,-26)
}


function runlength(k,[w,n],step){
 k.view(.079,.227,1.086)
 const data=runData(w,n),pitch=Math.min(.648,6.612/data.length),gap=6.518/n
 const palette=[mint,'#fa6849']
 k.soft([7.16,.997,.341],midnight,[0,1,-.27],undefined,.119)
 k.soft([7.16,1.311,.385],slate,[0,-.95,-.295],undefined,.14)
 const scan=named(k.group(),'scanner')
 k.soft([.078,.88,.092],gold,[0,0,.362],scan)
 k.mesh(new T.ConeGeometry(.147,.19,6),gold,[0,.49,.362],scan).rotation.z=PI
 const x=i=>(i-(data.length-1)/2)*pitch
 for(const [i,p] of data.entries()){
  const pixel=named(k.soft([pitch*.927,.529,.396],palette[p],[x(i),1,.067],undefined,.031),'pixel-'+i)
  k.bind(pixel,0,cycle(w,1,6))
 }
 const pips=[[],[[0,0]],[[-1,1],[1,-1]],[[-1,1],[0,0],[1,-1]],[[-1,1],[-1,-1],[1,1],[1,-1]],[[-1,1],[-1,-1],[0,0],[1,1],[1,-1]],[[-1,1],[-1,0],[-1,-1],[1,1],[1,0],[1,-1]]][w]
 const groups=[]
 const dots=new T.SphereGeometry(.036,10,8)
 for(let j=0;j<n;j++){
  const cx=gap*(j-(n-1)/2),pos=x(j*w+(w-1)/2),c=palette[j%2]
  const pair=named(k.group([cx,-.93,0]),'pair-'+j)
  k.soft([.993,.922,.252],midnight,[0,0,0],pair)
  k.soft([.482,.603,.224],cream,[-.209,0,.134],pair)
  k.soft([.329,.603,.224],c,[.241,0,.134],pair)
  for(const [i,l] of pips)named(k.mesh(dots,midnight,[-.215+.119*i,.145*l,.236],pair),'pip-'+j)
  k.bind(pair,1,cycle(n,2,6))
  const line=k.tube([[pos,.675,.122],[pos,.326,.12],[cx,.033,.126],[cx,-.521,.126]],.024,c)
  const packet=k.ball(.077,gold,[0,0,0])
  groups.push({line,packet,pair})
 }
 tick(k,u=>{
  const active=Math.min(n-1,Math.floor(u*n))
  scan.position.set(x(Math.min(data.length-1,Math.floor(u*data.length))),1,0)
  groups.forEach(({pair,line,packet},i)=>{
   const progress=clamp(u*n-i)
   pair.position.z=active===i?.186:.008
   packet.visible=active===i
   packet.position.copy(line.geometry.parameters.path.getPointAt(progress))
  })
 })
 label(k,'原始 '+data.length+' B',[-2.234,1.212,.114],mint,-64,-31)
 label(k,'编码 '+2*n+' B',[2.313,-1.082,.298],red,62,38)
 if(step>=1)label(k,w+' 个一组',[groups[0].pair.position.x,-.896,.311],gold,1,52)
}

function voxels(k,[n,l,bits],step){
 k.view(.632,.388,1.02)
 const pitch=2.395/n,yStep=.404,x=-.51,low=-(l-1)*yStep/2
 const cells=new RoundedBoxGeometry(pitch*.943,.34,pitch*.943,2,.035)
 const groups=[]
 k.soft([2.931,.167,2.955],midnight,[x,low-.333,0],undefined,.107)
 k.soft([2.696,.068,2.721],teal,[x,low-.232,0])
 const colors=[azure,'#10b6c1',mint,gold,red,grape]
 for(let j=0;j<l;j++){
  const layer=named(k.group([x,low+yStep*j,0]),'slice-'+j)
  groups.push(layer)
  for(let row=0;row<n;row++)for(let col=0;col<n;col++){
   const a=(row-(n-1)/2),b=(col-(n-1)/2)
   const band=clamp(Math.floor(6.63-8.01*hypot(a/n-.145,b/n-.117,(j-(l-1)/2)/l*.83-.114)),0,5)
   const cell=named(k.mesh(cells,colors[band],[pitch*a,0,pitch*b],layer),'voxel-'+j)
   k.bind(cell,0,cycle(n,3,6))
  }
  const tab=k.soft([.295,.227,.29],j%2?gold:red,[1.218,.002,1.218],layer)
  k.bind(tab,1,cycle(l,2,6))
 }
 const panel=k.group([2.046,-.04,.085])
 panel.rotation.y=.61
 k.soft([1.154,2.478,.235],midnight,[0,0,0],panel)
 for(let j=0;j<16;j++){
  const bit=named(k.soft([.326,.169,.155],j<bits?(j<8?mint:gold):slate,[j<8?-.236:.236,.784-.225*(j%8),.129],panel,.036),'bit-'+j)
  k.bind(bit,2,24-bits)
 }
 k.soft([.816,.051,.052],cream,[0,1.024,.118],panel)
 k.soft([.816,.051,.052],cream,[0,-1.024,.118],panel)
 tick(k,u=>{
  const phase=sin(PI*u)**2
  groups.forEach((layer,j)=>{
   const s=j/(l-1)
   layer.position.y=low+yStep*j+phase*(step===0?(j===l-1?.564:0):.527*s)
   layer.position.x=x-phase*(step===0?(j===l-1?.456:0):s*.338)
  })
 })
 label(k,n+' × '+n+' 格',[0,.17,0],mint,-45,-48,groups[l-1])
 label(k,l+' 层',[x-1.112,low,1.009],gold,-47,-29)
 label(k,bits+' 位 / 格',[0,.626,.208],teal,65,-36,panel)
 if(step>1)label(k,storage(n,l,bits)+' B',[0,-.834,.2],red,32,44,panel)
}

export const cosmosModels={parallax,transit,binarystars,magnitude,geowind,dryparcel,rivergrade,tideline,runlength,voxels}
