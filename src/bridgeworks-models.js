import * as T from 'three'
import {bridgeworksCalc as calc} from './bridgeworks.js'
import {studyGeometry} from './college-models.js'
import {round,equal} from './courses.js'

const {enamel,ruling,segment,sheet}=studyGeometry
const {PI,sin,cos,atan2,sqrt,min,max,abs,floor,hypot}=Math,tau=2*PI
const orange='#ff7819',jade='#00bda2',red='#ff3456',ink='#243239',steel='#526472',silver='#adc2bd',paper='#fff3c8'
const O=[0,0,0],mul=(p,q)=>p.map(x=>x*q),add=(a,b)=>a.map((x,i)=>x+b[i])
const along=(a,b,t)=>a.map((x,i)=>x*(1-t)+t*b[i])
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
const next=(x,a,b,h=1)=>x+h>b+1e-8?a:+(x+h).toFixed(6)
const fmt=x=>(equal(x)==='≈'?'≈ ':'')+round(x)
const bind=(k,node,i,v)=>{k.bind(node,i,v);return node}

function marker(k,pos,color,r=.085,parent){
 const g=k.group(pos,parent)
 k.ball(r,enamel(k,color,.24,.15),O,g)
 k.glow(O,color,r*4,g)
 return g
}
function rim(k,r,thick,col,pos,parent){
 const node=k.ring(r,thick,col,pos,parent)
 node.rotation.x=0
 return node
}
function board(k,x,y,w,h,z){
 const m=k.mat(ink,1,.45,.33)
 const shell=k.soft([w,h,.148],m,[x,y,z-.079],undefined,.071)
 for(const a of [-1,1])for(const b of [-1,1]){
  k.cyl(.041,.041,.019,silver,[x+a*(w/2-.14),y+b*(h/2-.14),z]).rotation.x=PI/2
 }
 return shell
}
function plinth(k,w,depth,y,x=0,z=0){
 const g=k.group([x,y,z])
 k.soft([w,.157,depth],k.mat(ink,1,.53,.28),[0,-.077,0],g)
 k.rod([.11-w/2,-.046,depth/2],[w/2-.11,-.046,depth/2],.014,orange,g)
 for(const d of [-1,1])for(const q of [-1,1])k.cyl(.105,.115,.083,steel,[d*(w/2-.26),-.175,q*(depth/2-.24)],g)
 return g
}
function arcSector(k,P,r,angle,col,z=.014){
 const arc=seq(44,t=>add(P,[r*cos(t*angle),r*sin(t*angle),z]))
 sheet(k,[add(P,[0,0,z]),...arc],col,.28)
 k.tube(arc,.019,enamel(k,col,.27))
}

function binomial(k,[p,j],step){
 const {prob,dist,mean}=calc.binomial(p,j)
 k.view([.21,.03,-.21,.03][step],[.15,.04,.18,.07][step],1.02)
 const shell=board(k,0,0,6.47,4.19,-.17)
 bind(k,shell,0,next(p,.25,.75,.125))
 const peg=(row,i)=>[(i-row/2)*.856,1.636-.384*row,.054]
 const guides=[],brass=enamel(k,orange,.11,.43)
 for(let row=0;row<6;row++)for(let i=0;i<=row;i++){
  const point=peg(row,i)
  for(let d=0;d<=1;d++)guides.push([point,peg(row+1,i+d)])
  const node=k.cyl(.055,.061,.29,brass,[point[0],point[1],-.026])
  node.rotation.x=PI/2
  bind(k,node,0,next(p,.25,.75,.125))
 }
 ruling(k,guides,silver,.49)
 const route=[]
 for(let row=0;row<=6;row++){
  const [x,y]=peg(row,Math.round(j*row/6))
  route.push([x,y,.174])
 }
 const rail=enamel(k,jade,.53)
 for(let i=0;i<6;i++)k.rod(route[i],route[i+1],.024,rail)
 const cursor=marker(k,route[0],paper,.086)
 const floor=-1.818,heights=dist.map(q=>q*2.96)
 for(let i=0;i<=6;i++){
  const x=peg(6,i)[0],h=heights[i]
  // The face is exactly proportional to P(X=i). The back panel, not an
  // artificial minimum column height, is the click target for rare events.
  const track=k.soft([.72,1.12,.09],k.mat('#405056'),[x,floor+.56,-.108])
  bind(k,track,1,i)
  const col=k.box([.58,h,.235],enamel(k,i===j?orange:jade,.23),[x,floor+h/2,.055])
  bind(k,col,1,i)
  k.rod([x-.336,floor,.18],[x+.336,floor,.18],.01,silver)
 }
 const landing=[peg(6,j)[0],floor+heights[j]+.086,.126]
 route.push(landing)
 k.label('向右 '+p,[0,1.64,.07],orange)
 k.label(step===3?'概率 '+round(100*prob)+'%':j+' 号槽',landing,orange)
 if(step===3){
  const x=(mean-3)*.856
  k.rod([x,floor,.205],[x,-.62,.205],.013,red)
  k.label('期望 '+mean,[x,-.61,.205],red)
 }else k.label('6 层',peg(5,0),jade)
 k.tick(t=>{
  const u=min(t*7,7),r=min(6,Math.floor(u))
  cursor.position.set(...along(route[r],route[r+1],u-r))
 })
}

function normalcurve(k,[sigma,h],step){
 const {density,prob}=calc.normalcurve(sigma,h)
 k.view([.22,-.27,.03,.015][step],[.17,.19,.06,.02][step],1.045)
 const y=-1.38,X=x=>.698*x,P=(x,z=.15)=>[X(x),y+5.89*density(x),z]
 const base=plinth(k,6.3,1.34,y)
 bind(k,base,0,next(sigma,.75,1.5,.25))
 const lines=[]
 for(let j=-4;j<=4;j++)lines.push([[X(j),y+.006,-.41],[X(j),y+.006,.46]])
 ruling(k,lines,silver,.85)
 // A thin extruded graph with a separate central area. Its front face is
 // the density plot and the extrusion depth never enters the integral.
 const region=(a,b,central)=>{
  const outline=new T.Shape()
  outline.moveTo(X(a),y)
  for(const [x,h] of seq(104,t=>P(a+(b-a)*t)))outline.lineTo(x,h)
  outline.lineTo(X(b),y);outline.closePath()
  const geo=new T.ExtrudeGeometry(outline,{depth:.31,steps:1,bevelEnabled:false})
  const part=k.mesh(geo,k.mat(central?jade:'#429f9d',central?.65:.23,.22,.21),[0,0,-.154])
  bind(k,part,0,next(sigma,.75,1.5,.25))
 }
 region(-4.24,-h,false);region(-h,h,true);region(h,4.24,false)
 k.tube(seq(144,t=>P(8.48*t-4.24,.166)),.028,enamel(k,jade,.27))
 for(const d of [-1,1]){
  const top=P(h*d,.18),end=[X(h*d),y,.18]
  k.rod(end,top,.017,orange)
  const grip=marker(k,top,orange,.092)
  k.dragXY(grip,Object.assign(x=>({1:abs(x)/.698}),{planeZ:top[2]}))
  k.label((d<0?'−':'')+h,end,orange)
 }
 k.label(step<2?'σ = '+sigma:'概率 ≈ '+round(100*prob)+'%',P(0),jade)
 const sweep=segment(k,.016,red),tip=marker(k,O,red,.049)
 k.tick(t=>{
  const x=h*(2*t-1),vertex=P(x,.223)
  sweep([X(x),y,.223],vertex);tip.position.set(...vertex)
 })
}

function dihedral(k,[r,angle],step){
 const {a,span}=calc.dihedral(r,angle),s=.713,R=s*r,P=[-.34,-1.164,0]
 const at=(a,z=0,t=1)=>add(P,[R*t*cos(a),R*t*sin(a),z])
 k.view([.46,.015,-.36,.03][step],[.33,.02,.22,.06][step],1.055)
 const hinge=k.rod(add(P,[0,0,-1.6]),add(P,[0,0,1.6]),.062,steel)
 bind(k,hinge,0,next(r,2,4))
 const ribs=[]
 for(const [q,col] of [[0,jade],[a,orange]]){
  const face=sheet(k,[at(q,-1.42,0),at(q,-1.42),at(q,1.42),at(q,1.42,0)],col,.32)
  bind(k,face,0,next(r,2,4))
  for(const z of [-1.42,1.42])k.rod(at(q,z,0),at(q,z),.022,col)
  k.rod(at(q,-1.42),at(q,1.42),.034,enamel(k,col,.23))
  k.rod(P,at(q),.034,enamel(k,col,.23))
  for(let j=-3;j<=3;j++)if(j)ribs.push([at(q,j*.35,0),at(q,j*.35)])
  for(let j=1;j<r;j++)ribs.push([at(q,-1.42,j/r),at(q,1.42,j/r)])
 }
 ruling(k,ribs,steel,.51)
 for(let j=-3;j<=3;j++)k.rod(add(P,[0,0,j*.422-.153]),add(P,[0,0,j*.422+.153]),.067,j%2?silver:steel)
 arcSector(k,P,.56,a,red)
 const A=at(0),B=at(a),M=along(A,B,.5)
 k.rod(A,B,.019,red)
 if(step>=2)k.rod(P,M,.016,steel)
 const grip=marker(k,B,orange,.12)
 k.dragXY(grip,(x,y)=>({0:hypot(x-P[0],y-P[1])/s,1:atan2(max(0,y-P[1]),x-P[0])*180/PI}))
 bind(k,marker(k,A,jade),0,next(r,2,4))
 const tracer=marker(k,A,red,.054)
 k.label('A',A,jade);k.label('B · 拖动',B,orange)
 k.label('O · '+angle+'°',P,red)
 if(step>=2)k.label('AB '+fmt(span)+' cm',M,red)
 k.tick(t=>tracer.position.set(...along(A,B,t)))
}

function lineplane(k,[d,h],step){
 const {angle,length}=calc.lineplane(d,h),s=.64,Q=[-2.04,-1.214,0]
 const A=add(Q,[d*s,0,0]),P=add(A,[0,h*s,0])
 k.view([.45,-.32,.14,.02][step],[.34,.21,.16,.05][step],1.035)
 const base=plinth(k,5.443,2.19,Q[1]-.032)
 bind(k,base,0,next(d,2,6))
 const grid=[]
 for(let j=0;j<=7;j++)grid.push([add(Q,[j*s,-.021,-.92]),add(Q,[j*s,-.021,.92])])
 for(let j=-2;j<=2;j++)grid.push([add(Q,[-.32,-.021,j*.41]),add(Q,[4.49,-.021,j*.41])])
 ruling(k,grid,silver,.66)
 sheet(k,[Q,A,P],jade,.134)
 k.rod(Q,A,.026,jade);k.rod(Q,P,.031,enamel(k,orange,.28))
 const dots=seq(19,t=>[along(A,P,t),along(A,P,min(1,t+.027))])
 ruling(k,dots,red,.95)
 arcSector(k,Q,.565,angle*PI/180,orange)
 const square=add(A,[-.142,.142,.02])
 k.rod(add(A,[-.142,0,.02]),square,.013,red);k.rod(square,add(A,[0,.142,.02]),.013,red)
 marker(k,Q,orange,.057);marker(k,A,jade,.059)
 const drone=k.group(P)
 k.soft([.49,.188,.359],enamel(k,jade,.16),O,drone)
 k.soft([.298,.083,.21],ink,[0,.122,0],drone)
 k.ball(.065,steel,[0,-.054,.17],drone)
 for(const i of [-1,1])for(const j of [-1,1]){
  const axis=[.41*i,.064,.384*j]
  k.rod(O,axis,.033,ink,drone);k.cyl(.049,.068,.14,steel,axis,drone)
  k.ring(.204,.018,ink,add(axis,[0,.066,0]),drone)
  k.rod(add(axis,[-.173,.066,0]),add(axis,[.173,.066,0]),.019,orange,drone)
 }
 k.dragXY(drone,(x,y)=>({0:(x-Q[0])/s,1:(y-Q[1])/s}))
 k.label(step===3?'θ '+fmt(angle)+'°':'O',Q,orange)
 k.label('A · '+d+' m',A,jade)
 k.label('P · 高 '+h+' m',P,red)
 const scanner=marker(k,Q,orange,.055)
 if(step===3)k.label('OP '+fmt(length)+' m',along(Q,P,.56),orange)
 k.tick(t=>scanner.position.set(...along(Q,P,t)))
}

// Optical-stage rails, clamps and micrometer stops share the same scale.
function opticalBed(k,width,y,stations){
 const base=plinth(k,width,1.282,y)
 for(const side of [-1,1]){
  const z=side*.336
  k.rod([.064-width/2,.051,z],[width/2-.064,.051,z],.047,silver,base)
 }
 const marks=[]
 for(let i=-Math.floor(width*5-1);i<=Math.floor(width*5-1);i++){
  marks.push([[i/10,.011,.617],[i/10,.011,i%5?.557:.468]])
 }
 ruling(k,marks,paper,.87,base)
 for(const x of stations){
  k.soft([.467,.164,.979],steel,[x,.115,0],base,.036)
  k.rod([x,.116,.446],[x,.116,.583],.069,orange,base)
  k.cyl(.125,.164,.154,ink,[x,.255,0],base)
 }
 return base
}
function flux(k,[B,angle],step){
 const {a,flux,peak}=calc.flux(B,angle)
 k.view([.41,-.37,.23,.034][step],[.33,.46,.23,.097][step],.921)
 const mount=plinth(k,4.88,2.97,-1.62)
 k.root.position.y=.164
 bind(k,mount,0,next(B,.1,.5,.1))
 const lines=k.group(),arrows=[],count=2+Math.round(B*10)
 for(const z of [-.943,.943])for(let j=0;j<count;j++){
  const x=-1.92+j*3.84/(count-1)
  k.arrow([x,-1.623,z],[x,1.55,z],enamel(k,jade,.17),.018,lines)
  arrows.push(k.ball(.044,enamel(k,jade,.37),[x,0,z],lines))
 }
 bind(k,lines,0,next(B,.1,.5,.1))
 const frame=k.group();frame.rotation.z=-a
 const corner=[[-1.186,0,-1.186],[1.186,0,-1.186],[1.186,0,1.186],[-1.186,0,1.186]]
 sheet(k,corner,orange,.183,frame)
 for(let i=0;i<4;i++){
  k.rod(corner[i],corner[(i+1)%4],.056,enamel(k,orange,.13,.53),frame)
  k.ball(.061,orange,corner[i],frame)
 }
 bind(k,frame,1,next(angle,0,180,30))
 k.rod([0,0,-1.437],[0,0,1.437],.029,steel)
 k.arrow(O,[0,1.64,0],red,.041,frame)
 const normal=[1.72*sin(a),1.72*cos(a),0]
 const grip=marker(k,normal,red,.094)
 k.dragXY(grip,(x,y)=>({1:atan2(max(0,x),y-k.root.position.y)*180/PI}))
 k.rod(O,[0,1.62,0],.015,jade)
 if(angle){
  const arc=seq(40,t=>[.59*sin(a*t),.59*cos(a*t),.033])
  sheet(k,[O,...arc],red,.22);k.tube(arc,.013,red)
 }
 k.label('法线 · '+angle+'°',normal,red)
 k.label('B = '+B+' T',[-1.92,1.55,-.943],jade)
 k.label(step>=2?'Φ '+fmt(flux)+' mWb':'最大 '+round(peak)+' mWb',corner[1],orange,frame)
 k.tick(t=>arrows.forEach(p=>p.position.y=-1.595+t*2.987))
}

function emf(k,[length,speed],step){
 const {voltage,distance}=calc.emf(length,speed)
 k.view([-.31,.44,-.15,.13][step],[.23,.34,.18,.08][step],1.044)
 const s=4.21,y=s*length/2
 const panel=board(k,0,0,6.195,3.769,-.416)
 bind(k,panel,0,next(length,.2,.6,.1))
 const field=k.group()
 for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
  const x=.81*i,h=j*1.03
  k.arrow([x,h,-.357],[x,h,.258],k.basic(jade,.88),.016,field)
 }
 bind(k,field,1,next(speed,2,6))
 for(const sign of [-1,1]){
  const rail=k.rod([-2.832,y*sign,0],[2.832,y*sign,0],.052,k.mat(silver,1,.58,.23))
  bind(k,rail,0,next(length,.2,.6,.1))
  for(const x of [-2.832,2.832])k.rod([x,y*sign,-.42],[x,y*sign,.033],.097,steel)
 }
 const carriage=k.group(),col=enamel(k,orange,.21,.53)
 k.rod([0,-y,.055],[0,y,.055],.103,col,carriage)
 for(const sign of [-1,1]){
  k.soft([.256,.158,.236],sign>0?jade:red,[0,sign*y,.061],carriage)
  k.rod([-.058,y*sign,.195],[.058,y*sign,.195],.012,k.basic(paper),carriage)
  if(sign<0)k.rod([0,-y-.051,.195],[0,-y+.051,.195],.012,k.basic(paper),carriage)
 }
 bind(k,carriage,1,next(speed,2,6))
 k.arrow([-.314,.039,.23],[.376,.039,.23],k.basic(orange),.027,carriage)
 k.label('上端 −',[0,y,.137],jade,carriage)
 k.label('下端 +',[0,-y,.137],red,carriage)
 k.label(step===3?'ℰ = '+round(voltage)+' V':'v = '+speed+' m/s',[.375,.039,.23],orange,carriage)
 k.label('B 朝外',[-1.62,1.03,.259],jade)
 k.tick(t=>carriage.position.x=(t-.5)*s*distance)
}

function transformer(k,[primary,secondary],step){
 const {voltage}=calc.transformer(primary,secondary)
 k.view([.385,-.246,.159,.025][step],[.307,.277,.241,.066][step],.993)
 k.root.position.y=.123
 plinth(k,4.95,1.755,-1.724)
 const core=k.mat('#394852',1,.54,.29),lines=[]
 for(const d of [-1,1]){
  k.soft([3.63,.422,.676],core,[0,d*1.397,0])
  k.soft([.485,2.45,.675],core,[d*1.543,0,0])
  for(let j=-2;j<=2;j++){
   lines.push([[-1.734,d*1.397+.078*j,.339],[1.734,d*1.397+.078*j,.339]])
   lines.push([[d*1.543+.084*j,-1.129,.339],[d*1.543+.084*j,1.129,.339]])
  }
  k.soft([.72,.142,1.065],steel,[d*1.543,-1.653,0])
 }
 ruling(k,lines,silver,.36)
 for(const [d,n,color,i] of [[-1,primary,orange,0],[1,secondary,jade,1]]){
  const x=d*1.543,m=enamel(k,color,.147,.55)
  for(const h of [-1.068,1.068])k.cyl(.563,.563,.079,ink,[x,h,0])
  const helix=seq(n*31,t=>[x+d*.491*cos(tau*n*t),1.852*(t-.5),.491*sin(tau*n*t)])
  const coil=k.tube(helix,.057,m)
  bind(k,coil,i,next(n,4,12,2))
  for(const end of [helix[0],helix.at(-1)]){
   const pin=[2.71*d,end[1],0]
   k.rod(end,pin,.049,m);k.rod(pin,add(pin,[.121*d,0,0]),.077,steel)
  }
  k.label((i?'副线圈 ':'原线圈 ')+n+' 匝',[x,0,.5],color)
 }
 // Flux direction along a closed path changes with the sign of the AC flux.
 const arrows=[]
 for(const d of [-1,1]){
  const pivot=k.group([0,d*1.393,.372])
  const arrow=k.arrow([-.584*d,0,0],[.584*d,0,0],k.basic('#ffe897'),.028,pivot)
  arrows.push(arrow)
 }
 k.label(step<2?'输入 12 V':'输出 '+fmt(voltage)+' V',[step<2?-2.71:2.71,.926,0],step<2?orange:jade)
 k.tick(t=>{
  const value=cos(tau*t)
  for(const arrow of arrows){arrow.visible=abs(value)>.025;arrow.scale.x=value}
 })
}

function twoslit(k,[nm,d],step){
 const {spacing,contrast}=calc.twoslit(nm,d)
 k.view([-.656,-.413,-.773,-.932][step],[.198,.138,.15,.056][step],.991)
 k.root.position.y=.122
 const color=nm<450?'#846bfa':nm<500?'#2c9efa':nm<550?'#01ebc4':nm<600?'#71ff62':nm<650?'#ff901d':'#ff3444'
 const slit=-1.313,screen=2.085,pitch=.87*d,half=.05,scale=.256
 const stand=opticalBed(k,5.921,-1.742,[-2.476,slit,screen])
 // A collimated source feeds both apertures. The slit halves are shown at a
 // much larger scale than the propagation distance or detector pitch.
 const collimator=k.group([-2.476,0,0])
 k.rod([0,-1.568,0],[0,-.59,0],.068,silver,collimator)
 k.cyl(.596,.644,.426,ink,O,collimator).rotation.z=PI/2
 for(const q of [-1,1])k.cyl(.633,.633,.057,q===1?steel:orange,[.208*q,0,0],collimator).rotation.z=PI/2
 k.cyl(.536,.536,.022,k.basic(color,.8),[.241,0,0],collimator).rotation.z=PI/2
 for(let j=-1;j<=1;j++)k.cyl(.401,.401,.032,silver,[-.298+.04*j,0,0],collimator).rotation.z=PI/2
 bind(k,collimator,0,next(nm,400,650,50))
 bind(k,stand,0,next(nm,400,650,50))
 const pieces=k.group([slit,0,0])
 for(const [lo,hi] of [[-1.315,-pitch-half],[-pitch+half,pitch-half],[pitch+half,1.166]]){
  k.soft([.112,hi-lo,1.49],ink,[0,(lo+hi)/2,0],pieces,.018)
 }
 k.rod([0,-1.58,0],[0,-1.206,0],.089,silver,pieces)
 for(const z of [-.755,.755]){
  k.rod([0,-1.297,z],[0,1.143,z],.041,steel,pieces)
  for(const q of [-1,1])k.rod([-.06,q*1.046,z],[.06,q*1.046,z],.061,orange,pieces)
 }
 bind(k,pieces,1,next(d,.2,.5,.1))
 const illumination=k.group()
 for(const q of [-1,1]){
  k.rod([-2.266,q*pitch,0],[slit,q*pitch,0],.019,k.basic(color),illumination)
  k.rod([slit,q*pitch,-.331],[slit,q*pitch,.331],.024,k.basic(color),pieces)
 }
 bind(k,illumination,0,next(nm,400,650,50))
 const receiver=k.soft([.166,3.415,2.174],ink,[screen+.093,-.039,0])
 bind(k,receiver,0,next(nm,400,650,50))
 // The detector strip spans ±6 mm. Radiance varies as cos² in the
 // small-angle approximation, with the same period as the worked solution.
 const geo=new T.PlaneGeometry(1.966,12*scale,1,420)
 const colors=[],pos=geo.attributes.position,lit=new T.Color(color),dark=new T.Color('#162124')
 for(let i=0;i<pos.count;i++){
  const intensity=contrast(pos.getY(i)/scale)
  colors.push(...dark.clone().lerp(lit,intensity).toArray())
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const detector=k.mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),[screen,0,0])
 detector.rotation.y=-PI/2;bind(k,detector,0,next(nm,400,650,50))
 const ticks=[]
 for(let j=-24;j<=24;j++)ticks.push([[screen-.04,j*scale/4,j%4?.969:.867],[screen-.04,j*scale/4,1.044]])
 for(const z of [-.993,.993])k.rod([screen+.01,-1.554,z],[screen+.01,1.554,z],.018,silver)
 // Exact interval according to the same small-angle pattern, at the edge of the readout.
 const x=screen-.046,S=spacing*scale
 k.rod([x,0,-.839],[x,S,-.839],.014,paper)
 for(const y of [0,S])k.rod([x,y,-.921],[x,y,-.743],.016,paper)
 ruling(k,ticks,paper,.96)
 const goal=[screen-.033,step?spacing*scale:0,0]
 const tracer=[]
 for(const q of [-1,1]){
  const src=[slit,q*pitch,0]
  k.rod(src,goal,.016,k.basic(color,.94))
  const cursor=marker(k,src,color,.046)
  tracer.push(t=>cursor.position.set(...along(src,goal,t)))
 }
 k.label('d = '+d+' mm',[slit,.648,.756],jade)
 k.label(step?'Δx ≈ '+round(spacing)+' mm':'中央亮纹',goal,orange)
 k.label(nm+' nm',[-2.476,.629,0],jade)
 k.tick(t=>tracer.forEach(f=>f(t)))
}

function doppler(k,[frequency,speed],step){
 const {c,high,low,front,back}=calc.doppler(frequency,speed)
 k.view([.258,.054,-.17,.012][step],[.19,.043,.097,.034][step],1.036)
 // Emission instants are one source period apart. Each wave expands about
 // the fixed location where it was emitted, even when the source moves.
 const scale=.456,T=1/frequency,dt=5*T,u=speed*scale,R=1.858
 const sourceX=time=>u*(time-dt/2)
 const source=k.group(),tone=enamel(k,orange,.26,.25)
 const bench=plinth(k,6.279,1.135,-1.539)
 k.rod([-2.795,.121,-.144],[2.795,.121,-.144],.043,silver,bench)
 k.ball(.132,tone,O,source);k.ring(.158,.022,ink,O,source).rotation.z=PI/2
 k.cyl(.061,.115,.129,steel,[.13,0,0],source).rotation.z=-PI/2
 bind(k,source,1,next(speed,0,136,34))
 if(speed)k.arrow([0,.24,0],[.27+speed/204,.24,0],orange,.024,source)
 const halo=k.group()
 const waves=[]
 for(let j=-7;j<=5;j++){
  const origin=sourceX(j*T),front=rim(k,1,.012,k.basic(jade,.85),[origin,0,0],halo)
  waves.push({node:front,emitted:j*T})
 }
 bind(k,halo,0,next(frequency,300,600,100))
 k.rod([-2.786,0,0],[2.786,0,0],.008,k.basic(steel,.61))
 for(const d of [-1,1]){
  const mic=k.group([d*2.626,0,0])
  k.soft([.278,.441,.236],steel,O,mic)
  for(let i=-2;i<=2;i++)k.rod([-.084,i*.064,.123],[.084,i*.064,.123],.016,ink,mic)
  k.rod([0,-.221,0],[0,-1.483,0],.041,silver,mic)
  k.cyl(.068,.075,.746,ink,[0,-1.096,0],mic)
  k.cyl(.084,.084,.066,orange,[0,-.749,0],mic)
  k.cyl(.199,.254,.116,steel,[0,-1.481,0],mic)
  const length=(d===1?front:back)*scale
  const marks=k.group([d*.282,-.769,.094])
  k.rod(O,[d*length,0,0],.018,d===1?red:jade,marks)
  for(const j of [0,d*length])k.rod([j,-.088,0],[j,.088,0],.019,steel,marks)
  bind(k,marks,0,next(frequency,300,600,100))
  k.ball(.047,enamel(k,d>0?red:jade,.31),[0,.255,0],mic)
  bind(k,mic,0,next(frequency,300,600,100))
  k.label((d>0?'前方 ':'后方 ')+fmt(d>0?high:low)+' Hz',[0,.26,0],d>0?red:jade,mic)
 }
 const cart=k.group([0,0,-.144],source)
 k.rod([0,-.106,0],[0,-1.349,0],.035,steel,cart)
 k.soft([.442,.159,.578],orange,[0,-1.344,0],cart)
 k.cyl(.129,.145,.112,ink,[0,-.206,0],cart)
 for(let i=0;i<8;i++){
  const a=i*PI/4
  k.rod([-.126,.093*cos(a),.093*sin(a)],[.061,.135*cos(a),.135*sin(a)],.012,steel,source)
 }
 k.label('声源 '+frequency+' Hz',[0,-.14,0],orange,source)
 k.tick(f=>{
  const time=f*dt
  source.position.x=sourceX(time)
  for(const {node,emitted} of waves){
   const r=scale*c*(time-emitted)
   node.visible=r>.055&&r<R
   if(node.visible){
    node.scale.setScalar(r)
    node.material.opacity=.93*min(1,(R-r)/.26)
   }
  }
 })
}

function gaswork(k,[pressure,change],step){
 const {work,end}=calc.gaswork(pressure,change),x=-1.711,y=-1.387,h=.731
 k.view([.33,-.14,.038,.012][step],[.246,.176,.104,.043][step],1.076)
 plinth(k,6.025,2.04,y-.085)
 k.cyl(.951,.96,.125,steel,[x,y-.058,0])
 const shell=k.mesh(new T.CylinderGeometry(.854,.854,2.761,72,1,true),k.mat('#74c6be',.143,.29,.18),[x,y+1.38,0])
 bind(k,shell,0,next(pressure,80,160,20))
 k.ring(.859,.042,steel,[x,y+2.76,0])
 for(const q of [-1,1])k.rod([x+q*.855,y,0],[x+q*.855,y+2.76,0],.036,steel)
 const ticks=[]
 for(let i=0;i<=14;i++)ticks.push([[x+.848,y+i*h/4,.037],[x+.848+(i%4?.087:.186),y+i*h/4,.037]])
 ruling(k,ticks,steel,.866)
 const piston=k.group()
 k.cyl(.829,.829,.13,k.mat(silver,1,.52,.31),[0,.064,0],piston)
 k.ring(.825,.025,orange,[0,.079,0],piston)
 k.cyl(.117,.133,.389,ink,[0,.31,0],piston)
 k.cyl(.375,.423,.096,steel,[0,.516,0],piston)
 bind(k,piston,1,next(change,.5,2.5,.5))
 const gas=k.cyl(.809,.809,1,k.mat('#00d0ad',.38,.21,.3),[x,y,0])
 bind(k,gas,1,next(change,.5,2.5,.5))
 // A five-position pressure dial is connected to the fixed lower chamber.
 const dial=k.group([-2.655,.967,.342])
 k.tube([[x-.812,y+.328,0],[-2.825,y+.328,0],[-2.825,.656,0],[-2.655,.656,.342]],.034,steel)
 k.cyl(.409,.409,.127,ink,O,dial).rotation.x=PI/2
 rim(k,.412,.036,silver,[0,0,.063],dial)
 const point=(p,r)=>[r*cos((220-(p-80)*3.25)*PI/180),r*sin((220-(p-80)*3.25)*PI/180),.078]
 const marks=[]
 for(let p=80;p<=160;p+=4)marks.push([point(p,p%20?.313:.268),point(p,.365)])
 ruling(k,marks,paper,.97,dial)
 k.rod([0,0,.078],point(pressure,.314),.016,enamel(k,orange),dial)
 k.ball(.046,orange,[0,0,.09],dial)
 bind(k,dial,0,next(pressure,80,160,20))
 for(let i=1;i<=3;i++)k.ring(.846,.009,k.basic(steel,.7),[x,y+i*h,0])
 const chart=board(k,1.442,.016,3.12,3.055,-.285)
 bind(k,chart,0,next(pressure,80,160,20))
 const xy=(V,p,z=-.206)=>[.11+.715*V,-1.176+.0142*p,z]
 const grid=[]
 for(let i=1;i<=7;i++)grid.push([xy(i/2,0),xy(i/2,170)])
 for(let p=20;p<=160;p+=20)grid.push([xy(0,p),xy(3.65,p)])
 ruling(k,grid,silver,.29)
 k.arrow(xy(0,0),xy(0,178),silver,.018)
 k.arrow(xy(0,0),xy(3.888,0),silver,.018)
 const area=k.box([1,.0142*pressure,.027],k.basic(jade,.56),xy(1,pressure/2,-.171))
 bind(k,area,1,next(change,.5,2.5,.5))
 k.rod(xy(1,pressure,-.13),xy(end,pressure,-.13),.021,orange)
 k.rod(xy(1,0,-.13),xy(1,pressure,-.13),.011,orange)
 const endpoint=marker(k,xy(end,pressure,-.1),orange,.083)
 k.dragXY(endpoint,(x,y)=>({0:(y+1.176)/.0142,1:(x-.11)/.715-1}))
 const cursor=marker(k,xy(1,pressure),paper,.062)
 k.label('p = '+pressure+' kPa',xy(0,pressure),jade)
 k.label('V₂ = '+end+' L',xy(end,0),orange)
 k.label(step===3?'W = '+work+' J':'ΔV = '+change+' L',xy(1+change/2,pressure/2),jade)
 k.tick(t=>{
  const V=1+t*change,height=h*V
  piston.position.set(x,y+height,0)
  gas.scale.y=height;gas.position.y=y+height/2
  area.scale.x=.715*t*change;area.position.x=xy(1+t*change/2,0)[0]
  area.visible=t>1e-5
  cursor.position.set(...xy(V,pressure,-.104))
 })
}

// A travelling transverse electric field. Build the tube once, then update
// each section in the plane perpendicular to the optical axis.
function electricTrace(k,a,b,size,axis,col){
 const n=144,sides=9,r=.023
 const tube=new T.CylinderGeometry(r,r,b-a,sides,n,true)
 tube.rotateZ(-PI/2)
 const position=tube.attributes.position,normal=tube.attributes.normal
 const origin=position.array.slice(),original=normal.array.slice()
 const mesh=k.mesh(tube,enamel(k,col,.28))
 mesh.frustumCulled=false
 const pulse=marker(k,O,col,.04)
 const wave=(x,t)=>size*sin(tau*(x/1.21-t*2))
 k.tick(t=>{
  const u=a+(b-a)*t,A=wave(u,t)
  pulse.position.set(u,A*axis[1],A*axis[2])
  for(let i=0;i<=n;i++){
   const x=b-i*(b-a)/n
   const E=wave(x,t),gradient=size*tau/1.21*cos(tau*(x/1.21-t*2))
   for(let j=0;j<=sides;j++){
    const p=(sides+1)*i+j,y=original[3*p+1],z=original[3*p+2]
    const q=-gradient*(axis[1]*y+axis[2]*z),d=hypot(q,y,z)
    position.setXYZ(p,x,origin[3*p+1]+E*axis[1],origin[3*p+2]+E*axis[2])
    normal.setXYZ(p,q/d,y/d,z/d)
   }
  }
  position.needsUpdate=normal.needsUpdate=true
 })
 return mesh
}
function polarizer(k,[input,angle],step){
 const {a,factor,output}=calc.polarizer(input,angle),size=.934*sqrt(input/20),axis=[0,cos(a),sin(a)]
 k.view([.558,-.727,.454,.348][step],[.237,.183,.193,.133][step],1.001)
 k.root.position.y=.194
 opticalBed(k,6.796,-1.712,[-3.078,0,3.078])
 k.rod([0,-1.64,0],[0,-1.206,0],.105,steel)
 k.rod([-3.13,0,0],[3.13,0,0],.014,steel)
 const disc=k.group()
 k.cyl(1.222,1.222,.071,k.mat('#56899a',.247,.49,.18),O,disc).rotation.z=PI/2
 const frame=rim(k,1.252,.045,ink,O,disc);frame.rotation.y=PI/2
 const collar=k.mesh(new T.CylinderGeometry(1.246,1.246,.232,112,1,true),k.mat(steel,1,.574,.23),O,disc)
 collar.rotation.z=PI/2
 for(const d of [-1,1]){
  const edge=rim(k,1.252,.056,ink,[.128*d,0,0],disc);edge.rotation.y=PI/2
  const line=rim(k,1.223,.016,silver,[.177*d,0,0],disc);line.rotation.y=PI/2
  const arc=(t,r)=>[d*.183,r*cos(t),r*sin(t)]
  if(angle)k.tube(seq(48,t=>arc(t*a,1.119)),.023,orange,disc)
  k.rod(arc(0,1.039),arc(0,1.175),.02,steel,disc)
  k.rod(arc(a,1.039),arc(a,1.175),.02,orange,disc)
 }
 const ticks=[]
 for(let i=0;i<72;i++){
  const phi=i*tau/72,p=r=>[.167,r*cos(phi),r*sin(phi)]
  ticks.push([p(1.271),p(i%3?1.331:1.403)])
 }
 ruling(k,ticks,steel,.96)
 k.rod(mul(axis,-1.225),mul(axis,1.225),.037,enamel(k,jade),disc)
 for(const d of [-1,1])marker(k,mul(axis,1.254*d),orange,.076,disc)
 bind(k,disc,1,next(angle,0,90,15))
 const incoming=electricTrace(k,-2.997,-.049,size,[0,1,0],orange)
 bind(k,incoming,0,next(input,4,20,4))
 if(factor>0)electricTrace(k,.049,2.997,size*factor,axis,jade)
 for(const d of [-1,1]){
  const p=[3.094*d,0,0],sensor=k.group(p)
  k.cyl(.996,.996,.102,k.mat('#315057',.53,.29,.3),O,sensor).rotation.z=PI/2
  rim(k,1.012,.048,ink,O,sensor).rotation.y=PI/2
  const level=d===-1?input:output
  const trace=seq(96,t=>[0,1.045*cos(tau*t),1.045*sin(tau*t)])
  if(level>.0001)k.tube(seq(72,t=>[0,1.051*cos(tau*t*level/20),1.051*sin(tau*t*level/20)]),.034,enamel(k,d===-1?orange:jade),sensor)
  ruling(k,trace.filter((_,j)=>j%8===0).map(p=>[p,mul(p,1.084)]),steel,.99,sensor)
  k.rod([0,-1.635,0],[0,-.918,0],.064,steel,sensor)
  bind(k,sensor,0,next(input,4,20,4))
  const A=d===-1?size:size*factor
  if(A>0){
   const v=d===-1?[0,1,0]:axis
   k.rod(add([-.072*d,0,0],mul(v,-A)),add([-.072*d,0,0],mul(v,A)),.043,k.basic(d===-1?orange:jade),sensor)
  }
 }
 k.label('入射 '+input+' W/m²',[-2.87,.914,0],orange)
 k.label('透振轴 '+angle+'°',mul(axis,1.243),jade)
 k.label('输出 '+fmt(output)+' W/m²',[2.963,.862,0],jade)
}

function grating(k,[nm,m],step){
 const {angle,theta}=calc.grating(nm,m),center=[-.998,0,0]
 const col=nm<450?'#9664fe':nm<500?'#378aff':nm<550?'#00ecc4':nm<600?'#87ff51':'#ff9a1e'
 k.view([.304,-.211,.117,.022][step],[.218,.226,.15,.037][step],1.046)
 const panel=board(k,0,0,6.463,4.281,-.237)
 bind(k,panel,0,next(nm,400,600,50))
 const from=(a,r=2.146)=>add(center,[r*cos(a),r*sin(a),.065])
 const graduations=[]
 for(let j=-65;j<=65;j++){
  const a=j*PI/180
  graduations.push([from(a,2.03),from(a,j%5?2.08:2.166)])
 }
 ruling(k,graduations,silver,.748)
 k.tube(seq(128,t=>from((t-.5)*130*PI/180,2.008)),.009,silver)
 const source=k.group([-2.443,0,.08])
 k.cyl(.216,.216,.799,steel,O,source).rotation.z=PI/2
 for(const x of [-.372,-.194,.34])k.cyl(.229,.229,.054,x<0?ink:orange,[x,0,0],source).rotation.z=PI/2
 bind(k,source,0,next(nm,400,600,50))
 k.rod([-2.04,0,.065],from(0,0),.043,k.basic(col))
 const gate=k.group(center)
 for(let j=-6;j<=6;j++)k.rod([0,j*.122,-.134],[0,j*.122,.235],.027,silver,gate)
 for(const y of [-.84,.84])k.soft([.191,.157,.472],orange,[0,y,0],gate)
 bind(k,gate,1,next(m,1,3))
 const movers=[]
 for(let j=-3;j<=3;j++){
  const a=calc.grating(nm,j).theta,chosen=abs(j)===m
  const ray=k.rod(from(a,0),from(a,2.017),chosen?.027:.015,k.basic(col,chosen?1:.473))
  const node=marker(k,from(a,2.022),chosen?orange:col,chosen?.075:.052)
  if(j){bind(k,ray,1,abs(j));bind(k,node,1,abs(j))}
  if(chosen){
   const pulse=marker(k,O,paper,.053)
   movers.push(t=>pulse.position.set(...from(a,t*1.976)))
  }
 }
 k.tube(seq(41,t=>from(theta*t,.769)),.014,orange)
 const locator=from(theta,2.217)
 k.label('第 '+m+' 级 · '+fmt(angle)+'°',locator,orange)
 k.label('零级',from(0,2.038),jade)
 k.label(nm+' nm',[-2.323,.25,0],orange)
 k.tick(t=>movers.forEach(f=>f(t)))
}

export const bridgeworksModels={binomial,normalcurve,dihedral,lineplane,flux,emf,transformer,twoslit,doppler,gaswork,polarizer,grating}

