import * as T from 'three'
import {systemPoint} from './foundations.js'
import {measure} from './lesson-trace.js'

const {PI,sin,cos,tan,atan2,hypot,min,max,round}=Math
const tau=PI*2,degree=PI/180,O=[0,0,0]
const teal='#00978a',gold='#ff9a26',lime='#67e5bc',orange='#f57822',jade='#20cbb3'
const ruby='#e64b46',navy='#193c51',brass='#ffce64',white='#f8fcf5',slate='#4c7382'
const clamp=(x,l,r)=>min(max(x,l),r)
const next=(x,l,h,d=1)=>x+d>h?l:x+d
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const point=(r,q,z=0)=>[r*cos(q),r*sin(q),z]
const mix=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t)
const add=(p,q)=>p.map((x,i)=>x+q[i])
const mul=(p,s)=>p.map(x=>s*x)
const on=(p,z)=>[p[0],p[1],z]
const name=(object,key,data={})=>{
 object.name=key;Object.assign(object.userData,data)
 return object
}
function satin(k,c,emission=.1,metalness=.32){
 const m=k.mat(c,1,metalness,.245)
 m.emissive.set(c);m.emissiveIntensity=emission
 return m
}
function ring(k,pos,r,h,m,g){
 const o=k.ring(r,h,m,pos,g)
 o.rotation.x=0
 return o
}
function axisDisc(k,pos,r,h,m,g){
 const o=k.cyl(r,r,h,m,pos,g)
 o.rotation.x=PI/2
 return o
}
function knob(k,pos,r,color,g){
 const p=k.group(pos,g)
 ring(k,O,r,.014,satin(k,navy),p)
 k.ball(r*.872,satin(k,color,.155),O,p)
 return p
}
function flat(k,points,m,g){
 const geo=new T.BufferGeometry(),idx=[]
 for(let j=2;j<points.length;j++)idx.push(0,j-1,j)
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setIndex(idx);geo.computeVertexNormals()
 return k.mesh(geo,m,undefined,g)
}
function lineSet(g,lines,color,opacity=1){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(lines.flat(2),3))
 const o=new T.LineSegments(geo,new T.LineBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1}))
 g.add(o)
 return o
}
function dotted(k,a,b,r,color,g,n=10){
 for(let i=0;i<n;i++)k.rod(mix(a,b,i/n),mix(a,b,(i+.57)/n),r,color,g)
}
// Engraved strokes form a single mesh per colour on both the scale and the plotter.
const key={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg',
 '-':'g',x:'hi',y:'jkl',A:'abcefg',B:'cdefg',C:'adef',O:'abcdef',P:'abefg',Q:'abcdefm'}
const stroke={
 a:[-.299,.5,.299,.5],b:[.299,.5,.299,0],c:[.299,0,.299,-.5],d:[.299,-.5,-.299,-.5],
 e:[-.299,-.5,-.299,0],f:[-.299,0,-.299,.5],g:[-.299,0,.299,0],h:[-.36,.44,.36,-.44],
 i:[-.36,-.44,.36,.44],j:[-.37,.43,0,-.02],k:[.37,.43,0,-.02],l:[0,-.02,-.26,-.48],m:[.03,-.21,.48,-.68]
}
function engraving(k,items,color,parent){
 const data=[]
 for(const [text,x,y,z,h] of items){
  const chars=String(text)
  for(let j=0;j<chars.length;j++)for(const seg of key[chars[j]]||''){
   const [x1,y1,x2,y2]=stroke[seg]
   const mid=x+h*.87*(j-(chars.length-1)/2)
   const w=h*.063/hypot(y2-y1,x2-x1),u=w*(y2-y1),v=w*(x1-x2)
   const A=[mid+h*x1+u,y+h*y1+v,z],B=[mid+h*x1-u,y+h*y1-v,z]
   const C=[mid+h*x2-u,y+h*y2-v,z],D=[mid+h*x2+u,y+h*y2+v,z]
   data.push(...A,...B,...C,...A,...C,...D)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
 return k.mesh(geo,k.basic(color),undefined,parent)
}
function equation(k,[n,x],step){
 k.view(.164,.184,1.035)
 const brassM=satin(k,brass,.122,.61),copper=satin(k,orange,.089,.51),edge=satin(k,navy,.084,.49),blue=satin(k,teal)
 const trial=step===0||step===3,half=(n-3)/2
 const delta=trial?2*x+3-n:0,tipping=clamp(delta*.034,-.182,.182)
 const post=k.group([0,-1.697,0])
 // Beam trunnion and a calibrated arc show only the sign of the imbalance.
 k.soft([2.28,.226,1.26],edge,O,post,.11)
 k.soft([1.977,.052,1.151],brassM,[0,.119,0],post,.03)
 for(const sign of [-1,1])for(const z of [-.37,.37])k.cyl(.14,.155,.152,copper,[sign*.851,-.146,z],post)
 k.cyl(.196,.426,.374,blue,[0,.319,0],post)
 k.cyl(.123,.182,1.923,edge,[0,1.409,0],post)
 k.cyl(.124,.117,1.734,brassM,[0,1.457,-.071],post)
 for(const h of [.484,.539,2.297,2.349])k.cyl(.205,.205,.039,brassM,[0,h,0],post)
 const pivot=[0,.818,0],beam=name(k.group(pivot),'beam',{delta})
 k.soft([3.725,.186,.22],edge,O,beam,.052)
 k.soft([3.586,.056,.025],brassM,[0,.025,.117],beam,.008)
 k.rod([0,0,.08],[0,.768,.08],.027,copper,beam)
 k.cyl(0,.066,.158,copper,[0,.772,.08],beam)
 for(const [r,h,z,m] of [[.259,.315,.004,blue],[.208,.082,.184,brassM],[.145,.068,.231,edge],[.06,.045,.273,brassM]])axisDisc(k,[0,0,z],r,h,m,beam)
 const gauge=k.group(pivot)
 const arc=Array.from({length:49},(_,i)=>point(.941,PI/2-.49+.98*i/48,-.097))
 k.tube(arc,.052,edge,gauge)
 for(let j=-6;j<=6;j++){
  const q=PI/2+j*.061
  k.rod(point(j%3?.906:.851,q,-.032),point(.992,q,-.032),j===0?.021:.013,k.basic(j===0?teal:j%3?slate:gold),gauge)
 }
 const trays=[],removed=[]
 for(const sign of [-1,1]){
  const left=sign<0,center=[sign*1.784,0,0]
  const tray=name(k.group(center,beam),'pan',{sign})
  tray.userData.assembly={name:left?'左盘及盒子':'右盘及单位砝码',note:left?'每盒表示同样的未知量 x。':'每个小砝码代表一个单位。两边同时减去相同的数量，等量关系保持不变。'}
  trays.push(tray)
  axisDisc(k,O,.104,.324,brassM,tray)
  axisDisc(k,[0,0,.172],.07,.036,blue,tray)
  const floor=k.group([0,-1.728,0],tray)
  for(const q of [PI/2,PI+PI/11,-PI/11]){
   const anchor=[.882*cos(q),0,-.882*sin(q)]
   k.rod([0,1.642,0],anchor,.017,brassM,floor)
   k.ball(.041,copper,anchor,floor)
  }
  k.cyl(.923,.799,.111,brassM,[0,-.054,0],floor)
  k.cyl(.814,.589,.143,edge,[0,-.171,0],floor)
  k.ring(.902,.031,brassM,O,floor)
  k.cyl(.845,.845,.017,slate,[0,.002,0],floor)
  const set=k.group([0,.028,-.123],floor)
  const slots=step===2?[0]:[-1,1]
  function stack(g,number,m,index){
   for(let j=0;j<number;j++){
    const unit=name(k.group([0,.057+j*.115,0],g),'unit',{sign,index})
    k.cyl(.197,.214,.096,m,O,unit)
    k.cyl(.209,.211,.019,brassM,[0,.051,0],unit)
    if(j===number-1)k.ring(.153,.011,edge,[0,.062,0],unit)
   }
  }
  for(const index of slots){
   const load=k.group([index*.336,0,0],set)
   if(!left){stack(load,half,copper,index);continue}
   name(load,'box',{count:trial?x:half})
   k.soft([.505,.76,.508],blue,[0,.385,0],load,.055)
   k.soft([.531,.118,.53],edge,[0,.73,0],load,.025)
   k.soft([.54,.029,.538],brassM,[0,.659,0],load,.014)
   k.soft([.355,.433,.028],edge,[0,.377,.254],load,.031)
   engraving(k,[[trial?x:'x',0,.376,.272,.243]],white,load)
   if(trial)k.bind(load,1,index>0?next(x,1,9):x>1?x-1:9)
  }
  if(!left)k.bind(set,0,next(n,9,19,2))
  if(step!==2){
   const extras=name(k.group([0,.028,.466],floor),'extras',{sign})
   stack(extras,3,satin(k,step===1?ruby:gold),2)
   if(!left)k.bind(extras,0,next(n,9,19,2))
   removed.push(extras)
  }
  const label=left?trial?'2 × '+x+' + 3':step===1?'2x':'x':String(step===1?n-3:step===2?half:n)
  if(step===2||trial&&delta===0)measure(k,[[0,0,.356],[sign*1.784,0,.356]],{parent:beam,color:left?lime:brass})
  k.label(label,[sign*.42,-1.142,.4],left?teal:gold,tray)
 }
 k.label(trial?delta===0?'平衡':delta>0?'左盘较重':'右盘较重':step===1?'同减 3':'各取一半',[0,1.777,.01],navy)
 function animate(t){
  const angle=tipping*(1+.184*Math.sin(3*PI*t)*Math.exp(-4*t))
  beam.rotation.z=angle
  trays.forEach(tray=>tray.rotation.z=-angle)
  if(step===1)for(const extra of removed){
   const u=ease(t/.79)
   extra.position.set(extra.userData.sign*1.293*u,.028+1.025*u+.299*sin(PI*u),.466+.357*sin(PI*u))
  }
 }
 animate(0);k.tick(animate)
}
function triangle(k,[a,b],step){
 k.view(.068,.077,1.058)
 const A=a*degree,B=b*degree,runA=1/tan(A),runB=1/tan(B)
 const h=min(2.97,5.73/(runA+runB)),half=h*(runA+runB)/2
 const p=[-half,-h/2,0],q=[half,-h/2,0],r=[h*runA-half,h/2,0]
 const radius=min(.653,.741*half,.395*h)
 name(flat(k,[p,q,r],k.basic('#b3dbdc',.48)),'triangle')
 const hubs=[p,q,r],colors=[orange,teal,ruby]
 for(let i=0;i<3;i++){
  const a=hubs[i],b=hubs[(i+1)%3]
  k.rod(a,b,.044,satin(k,navy))
  k.rod(on(a,-.093),on(b,-.093),.023,satin(k,slate))
  k.rod(a,on(a,-.093),.037,navy)
 }
 if(step>0){
  const l=max(half+.472,2.36)
  name(k.rod([-l,h/2,0],[l,h/2,0],.022,satin(k,slate)),'parallel')
  for(const y of [-h/2,h/2]){
   const cx=y<0?0:r[0]>.01?-.853:.853
   for(const dx of [-.048,.048]){
    const x=cx+dx
    k.rod([x-.076,y-.107,.038],[x+.015,y,.038],.012,teal)
    k.rod([x-.076,y+.107,.038],[x+.015,y,.038],.012,teal)
   }
  }
 }
 const sectors=[]
 const starts=[0,PI-B,PI+A],spans=[A,B,PI-A-B]
 for(let i=0;i<3;i++){
  const $=name(k.group(on(hubs[i],.058)),'sector',{i,start:starts[i],span:spans[i],radius})
  const pts=Array.from({length:46},(_,j)=>point(radius,starts[i]+spans[i]*j/45))
  flat(k,[O,...pts],k.basic(colors[i],.895),$)
  k.tube(pts,.02,satin(k,colors[i]),$)
  for(const end of [pts[0],pts.at(-1)])k.rod(O,end,.011,navy,$)
  const arc=Array.from({length:24},(_,j)=>point(radius*.803,starts[i]+spans[i]*j/23,.015))
  k.tube(arc,.008,k.basic(white),$)
  if(i<2)k.bind($,i,next(i?b:a,i?35:30,80,5))
  sectors.push($)
  const cap=knob(k,on(hubs[i],.101),.079,colors[i])
  if(i<2)k.bind(cap,i,next(i?b:a,i?35:30,80,5))
 }
 k.label('A · '+a+'°',on(p,.083),orange)
 k.label('B · '+b+'°',on(q,.083),teal)
 k.label('C'+(step===3?' · '+(180-a-b)+'°':''),on(r,.107),ruby)
 const tracer=k.ball(.054,satin(k,brass))
 function animate(t){
  const transfer=step<2?0:step===2?ease((t-.04)/.819):1
  for(let i=0;i<2;i++){
   const pos=mix(hubs[i],r,transfer)
   sectors[i].position.set(pos[0],pos[1],.058+.374*sin(PI*transfer))
   sectors[i].rotation.z=(i?-1:1)*PI*transfer
  }
  if(step===0){
   const frame=min(2,Math.floor(t*3))
   tracer.position.fromArray(on(mix(hubs[frame],hubs[(frame+1)%3],3*t-frame),.074))
  }else if(step===1)tracer.position.set((2*t-1)*max(half+.472,2.36),h/2,.067)
  else tracer.position.fromArray(add(r,point(radius,PI+PI*t,.099)))
  tracer.visible=step!==2||transfer===1
 }
 animate(0);k.tick(animate)
}


// One physical unit has the same length on both axes, including when the board is resized.
function plotter(k,bounds){
 const [x0,x1,y0,y1]=bounds
 const s=min(3.704/(y1-y0),6.303/(x1-x0))
 const w=(x1-x0)*s,h=(y1-y0)*s
 const X=x=>(x-(x1+x0)/2)*s,Y=y=>(y-(y1+y0)/2)*s
 const xy=(x,y,z=0)=>[X(x),Y(y),z]
 const back=name(k.group(),'plotter',{s,bounds,origin:xy(0,0)})
 const edge=satin(k,navy,.04,.51),rim=satin(k,brass,.089,.44)
 k.soft([w+.627,h+.58,.214],edge,[0,0,-.265],back,.095)
 k.soft([w+.523,h+.482,.039],rim,[0,0,-.146],back,.049)
 k.soft([w+.465,h+.426,.034],k.basic('#f3f9f8'),[0,0,-.12],back,.048)
 for(const i of [-1,1])for(const j of [-1,1]){
  const x=i*(w/2+.141),y=j*(h/2+.141)
  axisDisc(k,[x,y,-.098],.043,.023,edge,back)
  k.rod([x-.018,y-.02,-.081],[x+.018,y+.02,-.081],.007,rim,back)
 }
 const lines=[],labels=[],ticks=[],inc=s<.19?4:s<.29?2:1
 for(let i=Math.ceil(x0);i<=x1;i++){
  lines.push([xy(i,y0,-.097),xy(i,y1,-.097)])
  ticks.push([xy(i,0,-.075),[X(i),Y(0)-.053,-.075]])
  if(i%inc===0&&i!==0&&i<x1-.19)labels.push([i,X(i),Y(0)-.119,-.052,.105])
 }
 for(let j=Math.ceil(y0);j<=y1;j++){
  lines.push([xy(x0,j,-.097),xy(x1,j,-.097)])
  ticks.push([xy(0,j,-.075),[X(0)-.053,Y(j),-.075]])
  if(j%inc===0&&j!==0&&j<y1-.19)labels.push([j,X(0)-.128,Y(j),-.052,.105])
 }
 lineSet(back,lines,'#a5c9ca')
 lineSet(back,ticks,navy)
 for(const [a,b] of [[xy(x0,0,-.074),xy(x1,0,-.074)],[xy(0,y0,-.074),xy(0,y1,-.074)]])k.arrow(a,b,navy,.016,back)
 labels.push(['0',X(0)-.12,Y(0)-.12,-.044,.117],['x',w/2+.094,Y(0),-.044,.168],['y',X(0),h/2+.086,-.044,.151])
 engraving(k,labels,navy,back)
 const read=(x,y)=>[(x-X(0))/s,(y-Y(0))/s]
 return {xy,s,read,back}
}
function system(k,[sum,diff],step){
 k.view(0,0,1.02)
 const [x,y]=systemPoint(sum,diff),{xy,read}=plotter(k,[-2,9,-1,8])
 const a=xy(max(-2,sum-8),min(8,sum+2))
 const b=xy(min(9,sum+1),max(-1,sum-9))
 const c=xy(max(-2,diff-1),max(-1,-2-diff))
 const d=xy(min(9,8+diff),min(8,9-diff))
 const line=(p,q,m,key,drag)=>{
  const g=name(k.group(),key,{p,q})
  k.rod(p,q,.042,satin(k,m,.142),g)
  for(const tip of [p,q])ring(k,tip,.055,.014,satin(k,m),g)
  k.dragXY(g,(u,v)=>drag(...read(u,v)))
 }
 line(a,b,teal,'sum',(u,v)=>({0:clamp(round(u+v),4,8)}))
 k.label('x + y = '+sum,mix(a,b,.108),teal)
 const p=xy(x,y,.059)
 if(step===0){
  k.label('和保持不变',mix(a,b,.79),navy)
 }else{
  line(c,d,orange,'difference',(u,v)=>({1:clamp(2*round((u-v)/2),-2,2)}))
  k.label('x − y = '+diff,mix(c,d,.918),orange)
  if(step>=2){
   dotted(k,p,xy(x,0,.059),.012,navy)
   if(step===3)dotted(k,p,xy(0,y,.059),.012,navy)
  }
  const cross=name(knob(k,p,.119,ruby),'intersection',{x,y})
  const readIntersection=(u,v)=>{
   const [cx,cy]=read(u,v)
   return {0:clamp(round(cx+cy),4,8),1:clamp(2*round((cx-cy)/2),-2,2)}
  }
  readIntersection.planeZ=cross.position.z
  k.dragXY(cross,readIntersection)
  k.label(step===3?'('+x+', '+y+')':step===2?'x = '+x:'交点',p,ruby)
 }
 const bead=k.ball(.063,satin(k,brass))
 const halo=ring(k,p,.196,.015,k.basic(ruby,.67))
 halo.visible=step!==0
 function animate(t){
  const u=.5-.472*cos(t*tau)
  const [start,end]=step===1?[c,d]:step===2?[p,xy(x,0,.059)]:step===3?[p,xy(0,y,.059)]:[a,b]
  bead.position.fromArray(on(mix(start,end,u),.067))
  halo.scale.setScalar(.87+.198*u)
 }
 animate(0);k.tick(animate)
}
function similar(k,[a,b,n],step){
 k.view(.067,.113,1.048)
 const unit=min(5.719/(a*(n+1)),3.211/(n*b))
 const A=a*unit,B=b*unit,offset=.853,span=A*(1+n)+offset
 const top=n*B/2,low=-top
 function vertex(anchor,i,j,z=0){return [anchor+A*i,low+B*j,z]}
 function triangle(anchor,scale,small){
  const p=vertex(anchor,0,0),q=vertex(anchor,scale,0),r=vertex(anchor,0,scale)
  const points=[p,q,r]
  const holder=name(k.group(),small?'original':'enlarged',{points,unit})
  const face=flat(k,points,k.basic(small?'#c2efdf':'#e6f3e9'),holder)
  // The comparison board is gridded in units of the original side lengths.
  if(!small)k.bind(face,2,next(n,1,3))
  for(const [u,v,color,idx] of [[p,q,orange,0],[p,r,teal,1],[q,r,navy,2]]){
   const line=k.rod(u,v,.044,satin(k,color),holder)
   k.bind(line,idx,next([a,b,n][idx],[2,2,1][idx],[6,5,3][idx]))
   k.rod(on(u,-.11),on(v,-.11),.036,slate,holder)
   if(step>0&&!small)for(let i=1;i<n;i++)knob(k,mix(u,v,i/n),.056,color,holder)
  }
  for(const point of points){
   axisDisc(k,on(point,-.054),.062,.149,satin(k,brass),holder)
   ring(k,on(point,.02),.062,.014,satin(k,navy),holder)
  }
  const size=min(.184,A*.302,B*.302)
  k.rod(add(p,[0,size,.052]),add(p,[size,size,.052]),.015,navy,holder)
  k.rod(add(p,[size,0,.052]),add(p,[size,size,.052]),.015,navy,holder)
  return points
 }
 const [p,q,r]=triangle(-span/2,1,true)
 const left=p[0]+A+offset
 const [P,Q,R]=triangle(left,n,false)
 const tiles=[]
 if(step>=2){
  for(let i=0;i<n;i++)for(let j=0;i+j<n;j++){
   const l=vertex(left,i,j),rt=vertex(left,i+1,j),t=vertex(left,i,j+1),far=vertex(left,i+1,j+1)
   for(const reversed of [false,true]){
    if(reversed&&i+j+1===n)continue
    const tri=reversed?[rt,far,t]:[l,rt,t]
    const tile=name(k.group([0,0,.012]),'tile',{reversed})
    flat(k,tri,k.basic(reversed?'#ffcb7e':'#70d8c9'),tile)
    for(let v=0;v<3;v++)k.rod(tri[v],tri[(v+1)%3],.012,satin(k,white),tile)
    tiles.push(tile)
    k.bind(tile,2,next(n,1,3))
   }
  }
 }
 if(step<=1){
  k.label(a+' cm',mix(p,q,.51),orange)
  k.label(a*n+' cm',mix(P,Q,.51),orange)
  k.label(b+' cm',mix(p,r,.52),teal)
  k.label(b*n+' cm',mix(P,R,.52),teal)
 }else{
  k.label(a*b/2+' cm²',mix(mix(p,q,.39),r,.32),teal)
  k.label(a*b*n*n/2+' cm²',mix(mix(P,Q,.39),R,.32),orange)
 }
 const probe=[p,P].map(()=>k.ball(.064,satin(k,ruby,.21)))
 function animate(t){
  const f=.5-.5*cos(t*tau)
  for(const [i,tri] of [[0,[p,q,r]],[1,[P,Q,R]]]){
   const v=step===0?0:step===1?1:2
   probe[i].position.fromArray(on(mix(tri[v],tri[(v+1)%3],f),.085))
  }
  for(let i=0;i<tiles.length;i++){
   const selected=min(tiles.length-1,Math.floor(t*tiles.length))===i
   tiles[i].position.z=.012+(step===3&&selected?.127*sin(PI*(t*tiles.length-i)):0)
   tiles[i].children[0].material.color.set(selected&&step===3?'#ffc04a':tiles[i].userData.reversed?'#ffcb7e':'#70d8c9')
  }
 }
 animate(0);k.tick(animate)
}
function inverse(k,[area,x],step){
 k.view(0,0,1.016)
 const both=step===3,y=area/x,limit=max(5,area)+.39
 const xmin=both?-limit:-.75,xmax=both?limit:max(7.19,limit)
 const {xy,s,read}=plotter(k,[xmin,xmax,both?-limit:-.75,limit])
 const origin=xy(0,0),base=xy(x,0),p=xy(x,y),end=xy(0,y)
 const rectangle=name(flat(k,[origin,base,p,end],k.basic(jade,.325)),'rectangle',{x,y,s})
 const width=k.rod(origin,base,.03,satin(k,orange))
 const height=k.rod(base,p,.03,satin(k,teal))
 k.rod(end,p,.018,teal)
 k.rod(end,origin,.025,navy)
 k.bind(rectangle,0,next(area,2,12,2))
 k.bind(height,0,next(area,2,12,2))
 const dragX=(u,v)=>({1:clamp(round(read(u,v)[0]),1,5)})
 k.dragXY(width,dragX)
 if(step>=2){
  // A logarithmic sample distribution resolves both asymptotic ends of each branch.
  for(const sign of both?[1,-1]:[1]){
   const lower=area/limit,upper=sign===1?xmax:limit
   const curve=Array.from({length:116},(_,i)=>{
    const u=sign*lower*(upper/lower)**(i/115)
    return xy(u,area/u,.036)
   })
   const branch=name(k.tube(curve,.027,satin(k,sign===1?teal:orange)),'hyperbola',{curve,sign})
   k.bind(branch,0,next(area,2,12,2))
  }
 }
 const marker=name(knob(k,on(p,.074),.113,ruby),'point',{x,y})
 k.dragXY(marker,Object.assign((u,v)=>dragX(u,v),{planeZ:marker.position.z}))
 k.label('x = '+x,base,orange)
 k.label('y '+(Number.isInteger(y*100)?'=':'≈')+' '+Number(y.toFixed(2)),p,teal)
 if(both)k.label('第三象限',xy(-Math.sqrt(area),-Math.sqrt(area),.045),orange)
 const dot=k.ball(.051,satin(k,brass))
 const other=both?k.ball(.051,satin(k,brass)):null
 function animate(t){
  const f=.5-.5*cos(t*tau)
  if(step<=1){
   const pts=[origin,base,p,end,origin],i=min(3,Math.floor(t*4))
   dot.position.fromArray(on(step===1?mix(base,p,f):mix(pts[i],pts[i+1],4*t-i),.064))
  }else{
   const u=1+4*f
   dot.position.fromArray(xy(u,area/u,.078))
   if(other)other.position.fromArray(xy(-u,-area/u,.078))
  }
 }
 animate(0);k.tick(animate)
}


function tangent(k,[r,angle],step){
 k.view(.016,.018,1.041)
 const q=angle*degree,L=max(2.43,.631*r)
 const s=2.006/hypot(r,L),R=r*s
 const normal=point(1,q),unit=point(1,q+PI/2)
 const P=mul(normal,R),Q=add(P,mul(unit,2*s))
 const body=name(k.group(),'disk',{R,s,P,Q,unit})
 const edge=satin(k,navy),goldM=satin(k,brass,.131,.49)
 axisDisc(k,[0,0,-.149],R,.119,k.mat('#bcdfdf',.421,.09,.33),body)
 ring(k,[0,0,-.179],R,.031,edge,body)
 const boundary=name(ring(k,[0,0,0],R,.043,satin(k,teal),body),'circle')
 k.bind(body,0,next(r,2,5))
 const ticks=[]
 for(let i=0;i<72;i++){
  const a=i*5*degree
  const inner=i%6?.944:.861
  ticks.push([point(R*inner,a,-.046),point(R*.979,a,-.046)])
  if(i%18===0)axisDisc(k,point(R*.814,a,-.056),.033,.032,goldM,body)
 }
 // Decorative ticks must not intercept a drag on the adjacent contact pin.
 lineSet(body,ticks,slate).raycast=()=>{}
 const rightLine=point(R,0,-.055)
 dotted(k,[0,0,-.055],rightLine,.009,slate,body,11)
 if(q>0)k.tube(Array.from({length:57},(_,i)=>point(.36*R,q*i/56,-.019)),.014,goldM,body)
 name(k.rod(O,P,.039,satin(k,orange)),'OP')
 for(let j=1;j<r;j++){
  const pos=mul(normal,j*s)
  k.rod(add(pos,mul(unit,-.047)),add(pos,mul(unit,.047)),.012,navy)
 }
 const A=add(P,mul(unit,-L*s)),B=add(P,mul(unit,L*s))
 let other
 if(step>0){
  const line=name(k.rod(A,B,.033,edge),'tangent',{A,B})
  k.bind(line,1,next(angle,0,345,5))
  const u=mul(unit,.16),v=mul(normal,-.16)
  k.rod(add(P,u),add(add(P,u),v),.016,teal)
  k.rod(add(P,v),add(add(P,u),v),.016,teal)
  if(step<3){
   name(flat(k,[O,P,Q],k.basic(gold,.31)),'right-triangle')
   name(k.rod(O,Q,.023,satin(k,ruby)),'OQ')
   knob(k,Q,.088,ruby)
   k.label('Q',Q,ruby)
  }else{
   // The comparison line goes through P. Its other intersection S follows from |P+t·w|²=R².
   const alpha=.412,dir=add(mul(unit,cos(alpha)),mul(normal,-sin(alpha)))
   const S=add(P,mul(dir,2*R*sin(alpha))),F=mix(P,S,.5)
   const start=add(P,mul(dir,-.341)),end=add(S,mul(dir,.322))
   name(k.rod(start,end,.025,satin(k,ruby)),'secant',{S,F,start,end})
   knob(k,S,.081,ruby)
   dotted(k,O,F,.013,navy,undefined,11)
   k.label('第二交点',S,ruby)
   other=[start,end]
  }
 }
 axisDisc(k,O,.097,.148,edge)
 axisDisc(k,[0,0,.071],.061,.044,goldM)
 const pin=name(knob(k,on(P,.044),.119,gold),'contact')
 const readContact=(x,y)=>{
  if(hypot(x,y)<1e-8)return {1:angle}
  const deg=(atan2(y,x)/degree+360)%360
  return {1:deg>=352.5?0:min(345,5*round(deg/5))}
 }
 readContact.planeZ=pin.position.z
 k.dragXY(pin,readContact)
 k.label('O',O,navy)
 k.label('P · '+angle+'°',P,orange)
 const dot=k.ball(.047,satin(k,jade))
 function animate(t){
  const f=.5-.5*cos(t*tau)
  const [start,end]=step===0?[O,P]:step===1?[A,B]:step===2?[O,Q]:other
  dot.position.fromArray(on(mix(start,end,f),.068))
 }
 animate(0);k.tick(animate)
}
export const middleModels={equation,triangle,system,similar,inverse,tangent}

