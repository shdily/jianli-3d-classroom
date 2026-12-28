import * as T from 'three'
import {measure} from './lesson-trace.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {hyperPoint,spinState,beatState,arithmeticValue} from './spectrum.js'
import {round} from './courses.js'

const {PI,sin,cos,tan,sqrt,log10,min,max,atan2,hypot}=Math
const tau=2*PI,D=PI/180,O=[0,0,0],up=new T.Vector3(0,1,0)
const blue='#2276e8',navy='#1d374b',gray='#487182',aqua='#2fdac4',teal='#048f88',coral='#f64b3d',gold='#ffb82f',amber='#ff7b1d',sky='#71ddfb',snow='#f4fff6',steel='#b7cfdd',cream='#fff1ce'
const add=(p,q)=>p.map((x,i)=>x+q[i])
const lerp=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t)
const polar=(r,q,z=0)=>[r*cos(q),r*sin(q),z]
const clamp=(x,a,b)=>min(b,max(a,x))
const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)}
const next=(x,l,r,s=1)=>round(x+s)>r?l:round(x+s)
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
const named=(o,key,data)=>{o.name=key;Object.assign(o.userData,data);return o}
function paint(k,c,gloss=.113,metal=.25){
 const m=k.mat(c,1,metal,.234)
 m.emissive.set(c);m.emissiveIntensity=gloss
 return m
}
function rim(k,r,d,c,p=O,g){
 return k.mesh(new T.TorusGeometry(r,d,9,100),c,p,g)
}
function disc(k,r,h,c,p,g,n=52){
 const o=k.mesh(new T.CylinderGeometry(r,r,h,n),c,p,g)
 o.rotation.x=PI/2;return o
}
function jewel(k,p,r,color,g){
 const o=k.group(p,g)
 disc(k,r,.064,navy,O,o,28)
 rim(k,r*.872,r*.114,paint(k,cream),[0,0,.032],o)
 k.ball(r*.714,paint(k,color,.18),[0,0,.057],o)
 return o
}
function panel(k,points,c,alpha,g){
 const geo=new T.BufferGeometry(),indices=[]
 for(let i=2;i<points.length;i++)indices.push(0,i-1,i)
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setIndex(indices);geo.computeVertexNormals()
 return k.mesh(geo,k.basic(c,alpha),O,g)
}
function engraving(k,items,color,g){
 const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const parts={a:[-.289,.5,.289,.5],b:[.289,.5,.289,0],c:[.289,0,.289,-.5],d:[-.289,-.5,.289,-.5],e:[-.289,0,-.289,-.5],f:[-.289,.5,-.289,0],g:[-.289,0,.289,0]}
 const data=[]
 for(const [text,x,y,z,size] of items){
  const label=String(text)
  for(let i=0;i<label.length;i++)for(const ch of digits[label[i]]||''){
   const [x1,y1,x2,y2]=parts[ch],cx=x+(i-(label.length-1)*.5)*size*.832
   const dx=(y2-y1)*size*.124,dy=(x1-x2)*size*.124
   const a=[cx+x1*size+dx+dy,y+y1*size+dy-dx,z],b=[cx+x1*size-dx+dy,y+y1*size-dy-dx,z]
   const c=[cx+x2*size-dx-dy,y+y2*size-dy+dx,z],d=[cx+x2*size+dx-dy,y+y2*size+dy+dx,z]
   data.push(...a,...b,...c,...a,...c,...d)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
 return k.mesh(geo,k.basic(color),O,g)
}
function segments(k,list,color,opacity=.92,g=k.root){
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(list.flat(2),3))
 const o=new T.LineSegments(geom,new T.LineBasicMaterial({color,opacity,transparent:opacity<1}))
 g.add(o);return o
}
// Reuse a cylinder and change only its transform when one or both end points move.
function beam(k,r,m,g){
 const o=k.mesh(new T.CylinderGeometry(r,r,1,14),m,O,g),v=new T.Vector3()
 o.move=(a,b)=>{
  v.fromArray(b).sub(o.position.fromArray(a))
  const length=v.length()
  o.visible=length>1e-8;o.scale.y=max(.000001,length)
  if(o.visible){
   o.position.addScaledVector(v,.5)
   o.quaternion.setFromUnitVectors(up,v.normalize())
  }
 }
 return o
}
function animate(k,fn){fn(0);k.tick(fn)}
function squarelaw(k,[a,b],step){
 k.view(.218,.247,.998)
 const u=3.318/(a+b),tiles=[]
 k.soft([3.646,3.646,.193],paint(k,navy),[0,0,-.248],undefined,.083)
 k.soft([3.531,3.531,.061],paint(k,steel),[0,0,-.131],undefined,.03)
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const width=i?b:a,height=j?b:a
  const p=[i?a*u/2:-b*u/2,j?a*u/2:-b*u/2,0]
  const g=named(k.group(p),'tile',{width,height,i,j,u})
  const m=paint(k,[[teal,blue],[blue,amber]][i][j])
  k.soft([u*width-.021,u*height-.021,.169],m,O,g,.033)
  const ruling=[]
  for(let x=1;x<width;x++)ruling.push([[(x-width/2)*u,-height*u/2+.019,.092],[(x-width/2)*u,height*u/2-.019,.092]])
  for(let y=1;y<height;y++)ruling.push([[-width*u/2+.019,(y-height/2)*u,.092],[width*u/2-.019,(y-height/2)*u,.092]])
  if(ruling.length)segments(k,ruling,snow,.49,g)
  const size=min(.392,u*min(height,width)*.667)
  k.soft([size*1.356,size,.04],navy,[0,0,.105],g,.017)
  engraving(k,[[width*height,0,0,.135,size*.573]],snow,g)
  k.bind(g,i,next(i?b:a,i?1:2,i?4:6))
  tiles.push({g,p,i,j})
 }
 for(const [x,width,color] of [[-b*u/2,a,teal],[a*u/2,b,amber]]){
  k.rod([x-width*u/2,-1.979,-.031],[x+width*u/2,-1.979,-.031],.021,color)
 }
 for(const x of [-1.659,(a-b)*u/2,1.659])k.rod([x,-2.031,0],[x,-1.897,0],.014,navy)
 k.label('a = '+a+' cm',[-b*u/2,-1.968,0],teal)
 k.label('b = '+b+' cm',[a*u/2,-1.968,0],amber)
 if(step===2)k.label('两块各 '+a*b+' cm²',[0,0,.21],blue)
 animate(k,t=>{
  const gap=[0,ease(t),1,1-ease(t)][step]
  for(const {g,p,i,j} of tiles)g.position.set(p[0]+(2*i-1)*.176*gap,p[1]+(2*j-1)*.176*gap,(i!==j?.126:.013)*gap+(step===2&&i!==j?.382*sin(PI*t):.052*sin(t*PI)))
 })
}
function inscribed(k,[a,q],step){
 k.view(0,0,1.054)
 const R=1.84,start=-PI/2-a*D/2,end=start+a*D,A=polar(R,start),B=polar(R,end),P=polar(R,PI/2+q*D)
 disc(k,R,.126,k.mat('#a8d8e5',.279,.27,.261),[0,0,-.122])
 rim(k,R,.047,paint(k,navy))
 rim(k,R-.061,.014,steel,[0,0,-.021])
 const marked=named(k.tube(seq(83,t=>polar(R,start+t*a*D,.014)),.064,paint(k,amber)),'arc',{a,A,B,P})
 k.bind(marked,0,next(a,40,180,20))
 for(const p of [A,B]){
  k.rod(O,p,.032,amber)
  k.rod(p,P,.032,paint(k,teal))
  k.bind(jewel(k,p,.089,gold),0,next(a,40,180,20))
 }
 const s=atan2(A[1]-P[1],A[0]-P[0])
 function wedge(center,from,span,r,c){
  const ps=seq(42,u=>add(center,polar(r,from+u*span,.026)))
  named(panel(k,[add(center,[0,0,.026]),...ps],c,.54),'wedge',{span})
  k.tube(ps,.018,c)
 }
 wedge(O,start,a*D,.407,amber);wedge(P,s,a*D/2,.561,teal)
 jewel(k,O,.08,navy)
 const pointer=jewel(k,P,.127,coral)
 k.dragXY(pointer,(x,y)=>({1:clamp(15*Math.round(atan2(-x,y)/D/15),-60,60)}))
 const glow=k.ball(.057,k.basic(cream))
 k.label('O · '+a+'°',[0,0,.112],amber)
 k.label('P · '+a/2+'°',P,coral)
 k.label('A',A,teal);k.label('B',B,teal)
 animate(k,t=>{
  glow.position.fromArray(polar(R,start+ease(t)*a*D,.088))
  pointer.scale.setScalar(1+(step===2?.187:.07)*sin(PI*t))
 })
}
function expo(k,[T,t],step){
 k.view(.019,.037,1.02)
 const X=x=>-2.948+x*.984,Y=x=>-1.435+3.012*2**((x-6)/T)
 k.soft([6.708,.317,1.072],paint(k,navy),[0,-1.631,0],undefined,.083)
 const scale=[],digits=[]
 for(let j=0;j<=6;j++){
  const h=Y(j)+1.435,g=named(k.group([X(j),-1.435,0]),'sample',{h,j})
  k.cyl(.174,.174,h,k.mat(j===t?amber:teal,.491,.163,.241),[0,h/2,0],g)
  k.cyl(.201,.202,.04,paint(k,j===t?gold:blue),[0,h,.002],g)
  k.ring(.179,.019,snow,[0,h+.018,.002],g)
  k.bind(g,1,j)
  digits.push([j,X(j),-1.642,.569,.159])
  scale.push([[X(j),-1.435,-.246],[X(j),1.691,-.246]])
 }
 for(let i=0;i<5;i++)scale.push([[X(0),-1.435+i*.753,-.25],[X(6),-1.435+i*.753,-.25]])
 segments(k,scale,'#8daeb6',.66);engraving(k,digits,snow)
 const point=x=>[X(x),Y(x),.246]
 const curve=named(k.tube(seq(99,i=>point(i*6)),.034,paint(k,teal)),'exponential')
 k.bind(curve,0,next(T,1,4))
 const peg=named(jewel(k,point(t),.122,coral),'reading',{t})
 k.dragXY(peg,Object.assign(x=>({1:clamp(Math.round((x-X(0))/.984),0,6)}),{planeZ:peg.position.z}))
 k.label('t = '+t+' h'+(t===0?' · 初始值 1':t===T?' · 翻倍':''),point(t),coral)
 if(t!==0)k.label('初始值 1',[X(0),Y(0),.135],teal)
 if(t!==T&&(step===1||t===0))k.label('翻倍',[X(T),Y(T),.189],amber)
 const p=k.ball(.059,k.basic(gold))
 animate(k,u=>p.position.fromArray(point(ease(u)*(step===1?T:step===3?t:6))))
}
function logscale(k,[a,b],step){
 k.view(.061,.101,1.071)
 const x0=-3.061,pitch=3.061,X=v=>pitch*log10(v)
 const dark=paint(k,navy),goldM=paint(k,gold)
 k.soft([6.816,2.083,.273],dark,[0,0,-.29],undefined,.092)
 for(const sign of [-1,1])k.rod([x0-.168,sign*1.067,-.174],[-x0+.168,sign*1.067,-.174],.027,goldM)
 const upper=named(k.group(),'slider')
 for(const sliding of [false,true]){
  const g=sliding?upper:k.group([x0,0,0]),sign=sliding?1:-1,N=sliding?10:100,width=X(N)
  k.soft([width+.184,.747,.149],sliding?goldM:k.basic(cream),[width/2,sign*.473,0],g,.054)
  const digits=[],ticks=[]
  for(let i=1;i<=N;i++){
   const x=X(i),major=i<11||i%10===0
   const mark=k.rod([x,sign*.12,.092],[x,sign*(major?.406:.26),.092],major?.014:.008,navy,g)
   if(major&&i!==70&&i!==90)digits.push([i,x,.594*sign,.094,i<9?.141:.091])
   if(i<=9&&i>=2)k.bind(mark,sliding?1:0,i)
  }
  for(let j=1;j<10;j++)for(let i=1;i<10;i++){
   const x=X(j+i*.1)
   ticks.push([[x,sign*.12,.092],[x,sign*(i===5?.291:.218),.092]])
  }
  segments(k,ticks,navy,.92,g);engraving(k,digits,navy,g)
 }
 const cursor=named(k.group(),'cursor')
 for(const [y1,y2] of [[-.972,-.733],[-.445,.445],[.733,.971]])k.rod([0,y1,.159],[0,y2,.159],.014,coral,cursor)
 const cursorDepth=.185
 for(const y of [-.961,.961])jewel(k,[0,y,cursorDepth],.105,coral,cursor)
 const pivot=jewel(k,[0,.917,.145],.096,teal,upper)
 k.dragXY(pivot,Object.assign(x=>({0:clamp(Math.round(10**((x-x0)/pitch)),2,9)}),{planeZ:pivot.position.z}))
 k.dragXY(cursor,Object.assign(x=>({1:clamp(Math.round(10**((x-x0-X(a))/pitch)),2,9)}),{planeZ:cursorDepth}))
 k.label('固定尺',[x0,-.632,.103],navy)
 k.label('滑尺起点',[0,.956,.192],teal,upper)
 if(step===3)k.label('积 '+a*b,[0,-.95,.166],coral,cursor)
 animate(k,u=>{
  upper.position.x=x0+X(a)*(step===0?0:step===1?ease(u):1)
  cursor.position.x=upper.position.x+X(b)*(step===0?ease(u):step===1?0:step===2?ease(u):1)
  cursor.visible=step!==1
  if(step===3)cursor.scale.y=1+.05*sin(PI*u)
 })
}


function sinerule(k,[d,A],step){
 k.view(.081,.903,.936)
 const cot=deg=>1/tan(D*deg),cotSum=cot(A)+cot(60)
 const W=min(5.27,3.29*cotSum)*(.79+.21*(d-30)/50),H=W/cotSum
 const a=[-W/2,.342,H/2],b=[W/2,.342,H/2],c=[a[0]+H*cot(A),.342,-H/2]
 const terrain=named(k.group(),'survey',{a,b,c,unit:W/d})
 const goldM=paint(k,gold),dark=paint(k,navy),grass=paint(k,'#79c96e',.07,.045)
 const bank=H/2+.104,depth=2*bank+.864
 k.soft([6.918,.242,depth],dark,[0,-.397,0],terrain,.091)
 k.soft([6.803,.169,depth-.087],steel,[0,-.261,0],terrain,.047)
 k.soft([6.663,.119,H+.085],k.mat('#19c2cf',.918,.17,.15),[0,-.104,0],terrain,.034)
 const ripples=[]
 for(let j=0;j<41;j++){
  const x=2.975*sin(2.316*j),z=.385*H*cos(4.618*j)
  ripples.push([[x,-.034,z],[x+.086+.175*sin(j)**2,-.034,z]])
 }
 segments(k,ripples,cream,.84,terrain)
 for(const side of [-1,1]){
  k.soft([6.684,.203,.719],cream,[0,-.085,side*bank],terrain,.061)
  k.soft([6.57,.069,.57],grass,[0,.024,side*(bank+.033)],terrain,.031)
  for(let i=0;i<7;i++){
   const x=(i%2?-1:1)*(2.893+.194*cos(i*1.3)),z=side*(bank-.18+.312*sin(i*2.09)),s=.056+.068*sin(i*5.1)**2
   k.mesh(new T.DodecahedronGeometry(s),i%2?steel:cream,[x,-.006,z],terrain)
  }
 }
 for(const [x,z,s] of [[-2.99,-bank,.69],[-2.643,-bank-.042,.43],[2.79,-bank,.54],[3.067,-bank+.103,.39],[-3.016,bank,.39]]){
  k.cyl(.037,.046,s*.63,'#a25c40',[x,.07+s*.24,z],terrain)
  for(let j=0;j<2;j++)k.mesh(new T.ConeGeometry((.341-.077*j)*s,s*.68,9),j?teal:'#116653',[x,s*(.616+.324*j),z],terrain)
 }
 const base=k.rod(a,b,.039,paint(k,blue),terrain)
 k.bind(base,0,next(d,30,80,10))
 const ac=k.rod(a,c,step>=2?.047:.028,paint(k,coral),terrain)
 k.rod(b,c,.029,dark,terrain)
 k.bind(ac,1,next(A,30,75,5))
 for(const [p,start,span,color] of [[a,0,A,coral],[b,120,60,blue],[c,180+A,120-A,gold]]){
  const target=p===c,g=k.group(p,terrain)
  const radius=min(.653,H*.316)
  const ps=seq(31,u=>[radius*cos((start+span*u)*D),0,-radius*sin((start+span*u)*D)])
  panel(k,[O,...ps],color,.52,g);k.tube(ps,.017,color,g)
  for(let i=0;i<3;i++)k.rod([0,-.025,0],[.153*cos(i*tau/3),-.28,.153*sin(i*tau/3)],.019,dark,g)
  k.cyl(.119,.12,.062,dark,[0,-.028,0],g)
  k.cyl(.105,.112,.063,goldM,[0,.028,0],g)
  if(target){
   k.cyl(.02,.026,.428,dark,[0,.234,0],g)
   k.soft([.308,.164,.04],coral,[.138,.378,0],g,.018)
   k.soft([.049,.163,.046],cream,[.058,.378,0],g,.011)
  }else{
   const q=(p===a?A:120)*D
   const sight=k.group([0,.117,0],g);sight.rotation.y=q
   k.soft([.269,.131,.14],goldM,O,sight,.022)
   k.rod([.128,0,0],[.213,0,0],.071,dark,sight)
   k.rod([.211,0,0],[.217,0,0],.052,aqua,sight)
   k.bind(g,p===a?1:0,p===a?next(A,30,75,5):next(d,30,80,10))
  }
 }
 k.label('A · '+A+'°',a,coral)
 k.label('B · 60°',b,blue)
 k.label(step===1?'C · '+(120-A)+'°':'目标 C',c,teal)
 if(step===3)k.label('AC · '+round(d*sin(60*D)/sin((120-A)*D))+' m',lerp(a,c,.5),coral)
 else k.label('AB · '+d+' m',lerp(a,b,.5),blue)
 const signal=k.ball(.073,k.basic('#fff7a9'))
 animate(k,t=>signal.position.fromArray(lerp(step===1?b:a,step===0?b:c,ease(t))))
}

function arithmetic(k,[n,d],step){
 k.view(.173,.164,1.035)
 const {last}=arithmeticValue(n,d),height=last+2,unit=3.045/height,pitch=min(.976,5.88/n),base=-1.599
 const plate=k.soft([pitch*n+.45,.273,1.004],paint(k,navy),[0,base-.138,0],undefined,.059)
 k.bind(plate,1,next(d,1,3))
 const cube=new RoundedBoxGeometry(pitch*.891,unit*.943,.706,1,min(unit*.142,.037))
 const metal=[paint(k,blue),paint(k,gold)],groups=[]
 const marker=[]
 for(let i=0;i<n;i++){
  const x=(i-(n-1)/2)*pitch,length=2+i*d
  marker.push([i+1,x,base-.143,.509,.127])
  const pair=[]
  for(let layer=0;layer<(step===0?1:2);layer++){
   const count=layer?height-length:length
   const y=base+(layer?length*unit:0)
   const col=named(k.group([x,y,0]),'column',{i,layer,count,unit,base})
   for(let j=0;j<count;j++)k.mesh(cube,metal[layer],[0,unit*(j+.5),0],col)
   const labelY=count*unit/2,size=min(.157,count*unit*.421)
   k.soft([size*1.91,size*1.511,.032],navy,[0,labelY,.363],col,.014)
   engraving(k,[[count,0,labelY,.387,size]],snow,col)
   k.bind(col,layer?1:0,layer?next(d,1,3):next(n,3,9))
   pair.push({col,y})
  }
  groups.push(pair)
 }
 engraving(k,marker,cream)
 const left=groups[0][0].col,right=groups[n-1][0].col
 k.label('首项 2',[0,2*unit,.25],blue,left)
 k.label('末项 '+last,[0,last*unit,.25],teal,right)
 if(step>0)k.label(step===1?'倒序副本':'合计 '+height,[0,(height-2)*unit,.25],amber,groups[0][1].col)
 const high=named(k.group(),'scanner')
 k.rod([0,0,0],[0,3.044,0],.018,paint(k,coral),high)
 k.ball(.052,gold,[0,3.044,0],high)
 animate(k,t=>{
  const gap=step===1?.379:step===2?.379*(1-ease(t)):0
  const selected=min(n-1,Math.floor(n*t))
  for(const pair of groups)for(const {col,y} of pair){
   const {i,layer}=col.userData
   col.position.y=y+layer*gap
   col.position.z=i===selected?.072*sin(PI*(n*t-selected)):0
  }
  high.visible=step===3
  high.position.set((selected+.5-n*.5)*pitch+.474*pitch,base,.392)
 })
}

function hyperbola(k,[a,c],step){
 k.view(.007,.006,1.032)
 const s=.429,oy=.38,unit=x=>x*s
 const xy=(x,y,z=.073)=>[unit(x),oy+unit(y),z]
 const left=xy(-c,0),right=xy(c,0),edges=[]
 for(let j=-7;j<=7;j++)edges.push([xy(j,-3.374,-.042),xy(j,3.374,-.042)])
 for(let j=-3;j<=3;j++)edges.push([xy(-7.38,j,-.042),xy(7.38,j,-.042)])
 segments(k,edges,'#8ea4af',.44)
 k.rod(xy(-7.52,0,0),xy(7.52,0,0),.015,gray)
 k.rod(xy(0,-3.33,0),xy(0,3.33,0),.015,gray)
 for(const dir of [-1,1]){
  k.tube(seq(95,u=>{const {x,y}=hyperPoint(a,c,6.26*u-3.13,dir);return xy(x,y,.017)}),.037,paint(k,(step===3)===(dir<0)?teal:blue))
  k.bind(jewel(k,xy(dir*a,0,.074),.085,gold),0,next(a,1,3))
 }
 const tones=[paint(k,coral),paint(k,blue)],strips=[],paths=[]
 const trackLength=5.76,railX=-2.905,railY=[-1.379,-1.718]
 k.soft([6.479,.803,.24],paint(k,navy),[0,-1.554,-.17],undefined,.075)
 for(const [i,p] of [left,right].entries()){
  const x=railX,y=railY[i]
  k.bind(jewel(k,p,.124,tones[i].color),1,next(c,4,6))
  k.label(i?'F₂':'F₁',p,tones[i].color)
  k.soft([trackLength,.172,.033],gray,[x+trackLength/2,y,-.022],undefined,.016)
  k.rod([x,y-.12,0],[x,y+.12,0],.014,cream)
  strips.push(named(beam(k,.063,tones[i]),'distance',{i}))
  paths.push(beam(k,.028,tones[i]))
 }
 const difference=beam(k,.016,paint(k,gold))
 if(step===1)for(const i of [0,1]){
  const len=unit(i?c-a:c+a)
  measure(k,[[railX,railY[i],.238],[railX+len,railY[i],.238]],{color:i?blue:coral})
 }
 const stopper=[k.rod([0,-1.847,.1],[0,-1.251,.1],.013,cream),k.rod([0,-1.847,.1],[0,-1.251,.1],.013,cream)]
 const marker=named(jewel(k,O,.127,aqua),'point',{s,oy})
 k.bind(marker,0,next(a,1,3))
 k.label('P',O,teal,marker)
 k.label('差的绝对值 '+2*a,[0,-1.935,.1],amber)
 animate(k,t=>{
  const h=[-.277*sin(PI*t),0,3.118*ease(t),3.118*cos(PI*t)][step]
  const {x,y}=hyperPoint(a,c,h,step===3?-1:1),p=xy(x,y)
  marker.position.fromArray(p)
  for(const [i,focus] of [left,right].entries()){
   const len=hypot(p[0]-focus[0],p[1]-focus[1]),v=railY[i]
   paths[i].move(focus,p);strips[i].move([railX,v,.04],[railX+len,v,.04])
   stopper[i].position.x=railX+len
  }
  difference.move([stopper[0].position.x,-1.55,.152],[stopper[1].position.x,-1.55,.152])
 })
}

function spinmoment(k,[rf,w],step){
 k.view(.227,.641,1.049)
 const m=paint(k,navy,.068,.58),silver=paint(k,steel,.087,.691),brass=paint(k,gold,.146,.617)
 const deck=paint(k,blue,.087,.42),radius=2.003
 const base=k.group()
 k.cyl(1.549,1.707,.238,m,[0,-1.076,0],base)
 k.ring(1.611,.039,brass,[0,-.978,0],base)
 k.cyl(.986,1.434,.25,silver,[0,-.836,0],base)
 k.cyl(2.379,2.273,.278,m,[0,-.593,0],base)
 k.ring(2.301,.041,paint(k,aqua),[0,-.655,0],base)
 k.ring(2.349,.031,brass,[0,-.444,0],base)
 for(let i=0;i<72;i++){
  const q=tau*i/72
  const point=r=>[r*cos(q),-.444,r*sin(q)]
  k.rod(point(i%6===0?2.159:2.237),point(2.321),i%6===0?.017:.01,i%6===0?gold:snow,base)
 }
 k.bind(base,1,next(w,1,4))
 const rotor=named(k.group(),'rotor',{radius})
 k.cyl(2.126,2.147,.158,deck,[0,-.362,0],rotor)
 k.cyl(2.067,2.101,.074,m,[0,-.257,0],rotor)
 for(const r of [.721,1.228,1.748,2.046])k.ring(r,r>2?.023:.011,steel,[0,-.217,0],rotor)
 for(let i=0;i<12;i++){
  const q=(i+.5)*tau/12,x=1.893*cos(q),z=1.893*sin(q)
  k.cyl(.046,.051,.041,silver,[x,-.196,z],rotor)
  k.soft([.061,.012,.015],navy,[x,-.172,z],rotor,.005).rotation.y=q
 }
 k.soft([4.121,.128,.516],silver,[0,-.185,0],rotor,.051)
 k.soft([4.081,.036,.267],navy,[0,-.121,0],rotor,.015)
 for(const z of [-.166,.166])k.rod([-2.04,-.08,z],[2.04,-.08,z],.046,brass,rotor)
 const centre=k.group([0,0,0],rotor)
 k.cyl(.308,.372,.257,silver,[0,-.063,0],centre)
 k.cyl(.261,.286,.088,m,[0,.094,0],centre)
 k.cyl(.14,.14,.147,brass,[0,.188,0],centre)
 k.ring(.146,.027,cream,[0,.247,0],centre)
 k.rod([0,.268,0],[0,1.379,0],.017,teal)
 k.cyl(0,.071,.192,teal,[0,1.475,0])
 k.bind(centre,1,next(w,1,4))
 const sliders=[]
 for(const sign of [-1,1]){
  const color=paint(k,sign<0?amber:coral,.139,.37)
  for(let j=3;j<=10;j++){
   const x=sign*j*radius/10
   k.rod([x,-.197,-.269],[x,-.197,j%5===0?-.48:-.37],.013,j%5===0?gold:steel,rotor)
  }
  const slide=named(k.group(O,rotor),'weight',{sign})
  k.soft([.444,.229,.619],silver,[0,.039,0],slide,.051)
  k.cyl(.269,.282,.389,color,[0,.309,0],slide)
  for(const y of [.158,.446])k.ring(.264,.021,brass,[0,y,0],slide)
  k.cyl(.207,.231,.047,m,[0,.512,0],slide)
  k.cyl(.103,.104,.053,silver,[0,.549,0],slide)
  k.soft([.151,.012,.037],navy,[0,.577,0],slide,.004)
  k.bind(slide,0,next(rf,.4,1,.1))
  sliders.push(slide)
 }
 k.soft([.096,.079,.91],gold,[0,-.146,1.465],rotor,.027)
 const rad=k.label('r = 1 m',[0,.607,0],coral,sliders[1])
 k.label('转轴',[0,1.536,0],teal)
 const rate=k.label('ω',[1.561,-.548,1.712],blue)
 animate(k,t=>{
  const u=[0,t*.5,.5+t*.5,1][step],state=spinState(rf,w,u)
  rotor.rotation.y=state.angle+(step===0?(t-1)*.5*w:step===3?.5*t*state.omega:0)
  for(const slider of sliders)slider.position.x=slider.userData.sign*state.r*radius
  rad.text='r '+round(state.r)+' m';rate.text='ω '+round(state.omega)+' rad/s'
 })
}

function rolling(k,[R,v],step){
 k.view(.025,.047,1.018)
 const s=1.795,r=s*R,ground=-1.474,steelM=paint(k,steel,.104,.668),brass=paint(k,gold,.114,.596),dark=paint(k,navy),accent=paint(k,teal,.146)
 const road=k.group([0,ground,0])
 k.soft([7.177,.224,1.123],dark,[0,-.127,0],road,.047)
 k.soft([7.066,.043,1.067],gray,[0,-.0215,0],road,.018)
 for(let i=-17;i<=17;i++){
  const x=s*i*.11
  k.rod([x,.008,.477],[x,.008,i%5===0?.146:.289],.012,i%5===0?gold:steel,road)
  if(i%5===0)k.soft([.075,.112,.02],gold,[x,-.123,.566],road,.008)
 }
 k.bind(road,1,next(v,1,4))
 const dolly=named(k.group([0,ground+r,0]),'centre',{s,r,ground})
 const wheel=named(k.group(O,dolly),'wheel',{})
 // Build in units of R. The outside radius of the tire is exactly R.
 wheel.scale.setScalar(r)
 rim(k,.867,.133,dark,O,wheel)
 rim(k,.804,.074,brass,[0,0,.046],wheel)
 rim(k,.768,.035,steelM,[0,0,.112],wheel)
 disc(k,.732,.065,k.mat('#6adfd0',.17,.33,.208),O,wheel)
 for(let j=0;j<8;j++){
  const g=k.group(O,wheel);g.rotation.z=j*PI/4
  k.soft([.629,.109,.113],j===0?brass:accent,[.456,0,.056],g,.039)
  k.rod([.276,0,.117],[.701,0,.117],.013,cream,g)
  disc(k,.047,.053,steelM,[.663,0,.132],g,18)
 }
 for(let j=0;j<40;j++){
  const q=j*tau/40
  k.rod(polar(.884,q,.132),polar(.953,q+.022,.101),.012,j%5===0?gold:gray,wheel)
 }
 disc(k,.238,.277,steelM,O,wheel)
 disc(k,.19,.047,dark,[0,0,.146],wheel)
 disc(k,.097,.091,brass,[0,0,.194],wheel,6)
 jewel(k,[.855,0,.159],.073,coral,wheel)
 k.bind(wheel,0,next(R,.3,.8,.1))
 const V=.254*v,z=.407
 const vector=(x,y,dx,color)=>k.arrow([x,y,z],[x+dx,y,z],color,min(.039,V*.129),dolly)
 vector(0,0,V,paint(k,blue,.201))
 k.ball(.054,blue,[0,0,z],dolly)
 if(step===1){
  const q=PI/4,p=polar(r,q,z)
  k.rod([0,0,z],p,.017,navy,dolly)
  k.arrow(p,add(p,polar(V,q-PI/2)),paint(k,coral),min(.039,V*.129),dolly)
  k.ball(.054,coral,p,dolly)
  k.label('相对轮心 '+v+' m/s',p,coral,dolly)
 }
 if(step===2){
  vector(0,-r+.074,V,blue);vector(0,-r+.074,-V,coral)
  jewel(k,[0,-r,z],.069,gold,dolly)
  k.label('接触点 · 0 m/s',[0,-r,z],amber,dolly)
 }
 if(step===3){
  vector(0,r,2*V,teal)
  jewel(k,[0,r,z],.074,gold,dolly)
  k.label('最高点 · '+2*v+' m/s',[0,r,z],teal,dolly)
 }
 if(step===0)k.label('R = '+R+' m',[0,r,.188],teal,dolly)
 k.label('轮心 · '+v+' m/s',[0,0,z],blue,dolly)
 animate(k,t=>{
  dolly.position.x=(t-.5)*.5*v*s
  wheel.rotation.z=-t*.5*v/R
 })
}

function beats(k,[f,g],step){
 k.view(.056,.066,1.053)
 const dark=paint(k,navy),casing=paint(k,'#2a586a',.098,.53),goldM=paint(k,gold),silver=paint(k,steel,.097,.641)
 const rate=g-f,R=1.045,center=[-2.047,.024,0],x0=-.362,x1=3.258,axis=-.736
 const display=k.group()
 k.soft([7.258,3.322,.423],dark,[0,0,-.331],display,.147)
 k.soft([7.082,3.128,.114],casing,[0,0,-.078],display,.054)
 for(const x of [-3.429,3.429])for(const y of [-1.447,1.447]){
  disc(k,.054,.036,silver,[x,y,-.002])
  k.soft([.069,.017,.009],navy,[x,y,.018],undefined,.004).rotation.z=x*y*.219
 }
 const clock=k.group(center)
 disc(k,1.351,.101,dark,[0,0,.023],clock)
 rim(k,1.343,.045,silver,[0,0,.071],clock)
 rim(k,R,.017,gray,[0,0,.088],clock)
 const ticks=[]
 for(let i=0;i<60;i++){
  const q=i*tau/60
  if(i%5===0)k.rod(polar(1.123,q,.092),polar(1.275,q,.092),.014,goldM,clock)
  else ticks.push([polar(1.19,q,.092),polar(1.275,q,.092)])
 }
 segments(k,ticks,snow,.821,clock)
 // At every envelope peak the two cones align. Leave clearance for both
 // cone radii and seat the hands on the same spindle above the dial.
 const pointers=[],shaft=.06,arm=.042,firstZ=.2,gap=2*2.6*arm+.012
 const faceZ=.023+.101/2,capZ=firstZ+gap+arm
 disc(k,shaft,capZ-faceZ,silver,[0,0,(faceZ+capZ)/2],clock)
 for(let i=0;i<2;i++){
  const color=i?gold:aqua,z=firstZ+i*gap
  const hand=named(k.group([0,0,z],clock),'phasor',{index:i})
  k.arrow([shaft,0,0],[R,0,0],paint(k,color,.311),arm,hand)
  k.ball(.054,k.basic(color),[R,0,0],hand)
  k.bind(hand,i,i?next(g,224,228):next(f,220,223))
  pointers.push(hand)
 }
 jewel(k,[0,0,capZ+.032],.12,cream,clock)
 const graph=k.group()
 k.soft([3.996,2.682,.106],dark,[1.423,.067,.012],graph,.046)
 const coord=(t,v,z=.113)=>[x0+t*(x1-x0),axis+.796*v,z]
 const grid=[]
 for(let i=0;i<=8;i++)grid.push([coord(i/8,0),coord(i/8,2)])
 for(let i=0;i<=4;i++)grid.push([coord(0,i/2),coord(1,i/2)])
 segments(k,grid,steel,.418,graph)
 for(let j=0;j<=rate;j++){
  const t=j/rate
  k.rod(coord(t,-.109),coord(t,.012),.015,cream,graph)
  k.ball(.041,k.basic(gold),coord(t,2,.125),graph)
 }
 engraving(k,[[0,x0,-1.002,.101,.131],[1,x1,-1.002,.101,.131],[2,x0,.999,.101,.131]],cream,graph)
 // Include every peak and zero in the tube path, avoiding cubic overshoot.
 const curve=k.basic(aqua),lobes=seq(rate*32,t=>coord(t,beatState(f,g,t).envelope,.134))
 const path=new T.Curve()
 path.getPoint=(t,v=new T.Vector3())=>{
  const u=t*(lobes.length-1),i=min(Math.floor(u),lobes.length-2)
  return v.fromArray(lerp(lobes[i],lobes[i+1],u-i))
 }
 path.getPointAt=path.getPoint
 k.mesh(new T.TubeGeometry(path,lobes.length-1,.025,8),curve,O,graph)
 const sweep=beam(k,.016,paint(k,coral),graph)
 const sample=named(k.ball(.059,k.basic(cream),O,graph),'envelope',{x0,x1,axis})
 k.bind(clock,0,next(f,220,223))
 k.bind(graph,1,next(g,224,228))
 k.label('f₁ · '+f+' Hz',[-1.254,-.87,.11],teal,clock)
 k.label('f₂ · '+g+' Hz',[.723,1.094,.11],amber,clock)
 const meter=k.label('A',[.061,0,.16],teal,sample)
 k.label('1 s',coord(1,-.319),amber)
 animate(k,t=>{
  const {alpha,envelope}=beatState(f,g,t)
  pointers[0].rotation.z=-alpha;pointers[1].rotation.z=alpha
  sample.position.fromArray(coord(t,envelope,.219))
  sweep.move(coord(t,0,.184),coord(t,envelope,.184))
  meter.text=step<2?'振幅 '+round(envelope):'t '+round(t)+' s · 振幅 '+round(envelope)
 })
}

export const spectrumModels={squarelaw,inscribed,expo,logscale,sinerule,arithmetic,hyperbola,spinmoment,rolling,beats}
