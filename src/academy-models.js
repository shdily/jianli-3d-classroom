import * as T from 'three'
import {academyCalc as calc} from './academy.js'
import {round,equal} from './courses.js'
import {studyGeometry} from './college-models.js'

const {ruling,enamel,sheet}=studyGeometry
const {sin,cos,PI,atan2,max,min,abs,hypot,sqrt}=Math,turn=2*PI
const orange='#ff7819',jade='#00bda2',coral='#ff3456',metal='#44515b',stone='#b8c2c1',ink='#212b31',brass='#cb7921'
const O=[0,0,0]
const times=(v,t)=>v.map(x=>x*t),add=(a,b)=>a.map((x,i)=>x+b[i])
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const next=(x,a,b,step=1)=>x+step>b?a:x+step
const fmt=n=>(equal(n)==='≈'?'≈ ':'')+round(n)
const point=(r,t,y=0)=>[r*cos(t),y,-r*sin(t)]
const bind=(k,node,i,v)=>k.bind?.(node,i,v)

function tip(k,pos,color,r=.095,parent){
 const g=k.group(pos,parent)
 k.ball(r,enamel(k,color,.21,.23),O,g)
 k.ring(r*1.12,.009,k.basic(ink),O,g).rotation.x=0
 k.glow(O,color,3.8*r,g)
 return g
}
function faceplate(k,x,y,step){
 const shell=k.mat(ink,1,.57,.4)
 k.soft([2*x+.18,2*y+.18,.102],shell,[0,0,-.102],undefined,.046)
 const lines=[]
 for(let j=-Math.floor(x/step);j<=Math.floor(x/step);j++)lines.push([[j*step,-y,-.041],[j*step,y,-.041]])
 for(let j=-Math.floor(y/step);j<=Math.floor(y/step);j++)lines.push([[-x,j*step,-.041],[x,j*step,-.041]])
 ruling(k,lines,stone,.35)
 for(const d of [-1,1])for(const e of [-1,1]){
  k.cyl(.036,.036,.016,stone,[x*d,y*e,-.022]).rotation.x=PI/2
  k.rod([x*d-.12*d,y*e,-.024],[x*d-.36*d,y*e,-.024],.012,k.basic(orange))
 }
 k.arrow([-x+.05,0,0],[x-.04,0,0],stone,.013)
 k.arrow([0,-y+.06,0],[0,y-.04,0],stone,.013)
}
function dock(k,w,d,y){
 const base=k.group([0,y,0])
 k.soft([w,.128,d],k.mat(ink,1,.48,.34),[0,-.069,0],base)
 for(const s of [-1,1])k.rod([-w/2+.08,0,s*(d/2-.052)],[w/2-.08,0,s*(d/2-.052)],.013,s<0?jade:orange,base)
 return base
}
function radialTicks(k,r,y,count,axis='y',parent=k.root){
 const ticks=[]
 for(let j=0;j<count;j++){
  const a=j*turn/count,p=d=>axis==='y'?point(d,a,y):[d*cos(a),d*sin(a),y]
  ticks.push([p(r),p(r+(j%5?.047:.12))])
 }
 ruling(k,ticks,metal,.95,parent)
}

function spherecut(k,[R,d],step){
 const {r}=calc.spherecut(R,d),s=1.84/R,y=d*s,radius=r*s
 k.view([.46,.04,.41,.22][step],[.39,.17,.24,.89][step],step===3?.91:.99)
 k.root.position.y=-.17
 k.mesh(new T.SphereGeometry(R*s,82,56),k.mat('#00b69b',.106,.32,.22))
 const grid=[]
 for(let j=0;j<9;j++)for(let i=0;i<80;i++){
  const a=j*PI/9,p=t=>[R*s*cos(a)*cos(t),R*s*sin(t),R*s*sin(a)*cos(t)]
  grid.push([p(i*turn/80),p((i+1)*turn/80)])
 }
 ruling(k,grid,'#168777',.37)
 for(let i=-2;i<=2;i++){
  const a=i*PI/6
  const ring=k.ring(R*s*cos(a),.011,k.basic('#198778',.67),[0,R*s*sin(a),0])
  bind(k,ring,0,next(R,5,8))
 }
 const cut=k.cyl(radius,radius,.018,k.mat(orange,.5,.19,.3),[0,y,0])
 k.ring(radius,.032,enamel(k,orange),[0,y,0]);bind(k,cut,1,next(d,0,4))
 const q=2.09
 sheet(k,[[-q,y,-q],[q,y,-q],[q,y,q],[-q,y,q]],'#e38632',.069)
 for(const i of [-1,1]){
  k.rod([-q,y,i*q],[q,y,i*q],.009,brass)
  k.rod([i*q,y,-q],[i*q,y,q],.009,brass)
 }
 const P=[0,y,0],end=[radius,y,0]
 bind(k,tip(k,O,metal,.072),0,next(R,5,8))
 if(d){
  k.rod(O,P,.023,coral)
  k.rod(P,end,.032,enamel(k,orange))
  k.rod(O,end,.024,enamel(k,jade))
  const h=min(.15,y*.7)
  k.rod([h,y-h,0],[0,y-h,0],.011,ink);k.rod([h,y-h,0],[h,y,0],.011,ink)
  tip(k,P,coral,.065)
  k.label('d = '+d+' cm',times(P,.55),coral)
 }else k.rod(O,end,.033,enamel(k,orange))
 k.label('R = '+R+' cm',times(end,.63),jade)
 k.label('r '+fmt(r)+' cm',[-radius,y,0],orange)
 const bead=tip(k,end,orange,.064)
 k.tick(t=>bead.position.set(...point(radius,turn*t,y)))
}

function dotproduct(k,[b,t],step){
 const {projection,height,theta,dot}=calc.dotproduct(b,t)
 k.view([.16,.02,-.14,.02][step],[.11,.03,.14,.05][step],1.07)
 const s=.81,A=[3*s,-1.48,0],B=[projection*s,height*s-1.48,0],P=[0,-1.48,0],F=[projection*s,-1.48,0]
 k.soft([6.63,3.86,.095],k.mat('#26323a',1,.28,.42),[0,.096,-.107])
 const grid=[]
 for(let i=-4;i<=4;i++)grid.push([[i*s,-1.65,-.04],[i*s,1.94,-.04]])
 for(let i=0;i<=4;i++)grid.push([[-3.24,i*s-1.48,-.04],[3.24,i*s-1.48,-.04]])
 ruling(k,grid,stone,.47)
 k.rod([-3.18,-1.48,0],[3.18,-1.48,0],.011,stone)
 k.arrow(P,A,enamel(k,orange),.032)
 k.arrow(P,B,enamel(k,jade),.032)
 const handle=tip(k,B,jade,.125)
 k.dragXY?.(handle,(x,y)=>({0:hypot(x,y+1.48)/s,1:atan2(max(0,y+1.48),x)*180/PI}))
 const arc=seq(30,u=>[.51*cos(theta*u),.51*sin(theta*u)-1.48,0])
 sheet(k,[P,...arc],orange,.35)
 k.tube(arc,.012,k.basic('#ffbc5e'))
 const path=seq(12,u=>[[F[0],F[1]+u*height*s,0],[F[0],F[1]+min(1,u+.046)*height*s,0]])
 ruling(k,path,'#fff4dc',.94)
 if(projection)k.arrow([0,-1.59,.046],[projection*s,-1.59,.046],enamel(k,coral,.51),.025)
 const marker=tip(k,F,coral,.054)
 k.label('a',A,orange);k.label('b · 拖动',B,jade)
 k.label(step>1?'数量积 '+fmt(dot):'投影数 '+fmt(projection),F,coral)
 k.tick(u=>marker.position.y=F[1]+(1-u)*(B[1]-F[1]))
}

function argand(k,[factor,degrees],step){
 const {x,y,arg,theta}=calc.argand(factor,degrees)
 k.view([.16,-.07,.08,0][step],[.16,.06,.13,.02][step],1.03)
 faceplate(k,2.92,2.06,.666)
 const s=.666,A=[s,s,.04],B=[x*s,y*s,.04],mod=s*factor*sqrt(2)
 k.arrow(O,A,enamel(k,orange),.025)
 k.arrow(O,B,enamel(k,jade),.038)
 for(const radius of [s*sqrt(2),mod]){
  const ring=k.ring(radius,.009,k.basic('#e1ebe4',.49),[0,0,-.023])
  ring.rotation.x=0
 }
 const arc=t=>[mod*cos(PI/4+t*theta),mod*sin(PI/4+t*theta),.045]
 if(degrees)k.tube(seq(90,arc),.018,k.basic(coral))
 const cursor=tip(k,O,coral,.067)
 const end=tip(k,B,jade,.101)
 const readProduct=(x,y)=>{
  const a=(atan2(y,x)*180/PI-45+360)%360
  return {0:hypot(x,y)/(sqrt(2)*s),1:a>=337.5?0:a}
 }
 readProduct.planeZ=end.position.z
 k.dragXY?.(end,readProduct)
 k.label('1 + i',A,orange)
 k.label('方向 '+arg+'°',B,jade)
 k.tick(t=>{
  const u=min(1,3*t)
  const pos=t<1/3?times(A,1+(factor-1)*u):arc((3*t-1)/2)
  cursor.position.set(...pos)
 })
}

function centripetal(k,[radius,v],step){
 const {acc,period}=calc.centripetal(radius,v),r=1.07+.25*radius
 k.view([.28,-.32,.07,.22][step],[.64,.96,1.08,.81][step],[1.03,.94,.91,.99][step])
 const track=k.mesh(new T.RingGeometry(r-.265,r+.265,144),k.mat('#343e44',1,.32,.38))
 track.rotation.x=-PI/2
 bind(k,track,0,next(radius,2,5))
 k.ring(r-.265,.016,k.basic(orange));k.ring(r+.265,.017,metal)
 radialTicks(k,r+.31,0,100)
 const lanes=[]
 for(let i=0;i<72;i++)lanes.push([point(r,i*turn/72,.014),point(r,(i+.51)*turn/72,.014)])
 ruling(k,lanes,'#efeee4',.92)
 const arm=k.group(),train=k.group([r,.157,0],arm)
 k.rod(O,[r,0,0],.014,metal,arm)
 k.cyl(.186,.242,.092,metal,O);k.cyl(.111,.132,.104,orange,[0,.042,0])
 k.soft([.32,.146,.59],enamel(k,orange),O,train)
 k.soft([.282,.118,.31],metal,[0,.096,0],train)
 for(const d of [-1,1]){
  k.rod([d*.113,.031,-.26],[d*.113,.031,-.325],.022,k.basic('#fff3ac'),train)
  for(const z of [-.185,.185])k.cyl(.084,.084,.059,ink,[d*.164,-.067,z],train).rotation.z=PI/2
 }
 bind(k,train,1,next(v,2,6))
 const V=[0,.169,-.273*v],C=[-.27*sqrt(acc),.169,0]
 k.arrow([0,.169,0],V,enamel(k,jade,.21),.038,train)
 if(step>0)k.arrow([0,.169,0],C,enamel(k,coral,.23),.038,train)
 k.label(v+' m/s',V,jade,train)
 k.label(step===3?'周期 ≈ '+round(period)+' s':'r = '+radius+' m',O,orange)
 if(step>0)k.label('a '+fmt(acc)+' m/s²',C,coral,train)
 k.tick(t=>arm.rotation.y=turn*t)
}

// The track y=Hx²/81 has a nonzero initial slope. Parameterizing x by
// -9 cos(s) removes the zero-speed endpoint singularities in the time integral.
export function coasterTrack(H){
 const N=384,clock=[0],g=9.8
 for(let j=1;j<=N;j++){
  const u=(j-.5)*PI/N
  clock.push(clock[j-1]+PI/N*hypot(9,2*H*cos(u))/sqrt(2*g*H))
 }
 const duration=clock[N]
 return {duration,position:t=>{
  const time=t*duration
  let lo=0,hi=N
  while(hi-lo>1){const mid=(hi+lo)>>1;if(clock[mid]>time)hi=mid;else lo=mid}
  const s=(lo+(time-clock[lo])/(clock[hi]-clock[lo]))*PI/N
  const x=-9*cos(s)
  return [x,H*x*x/81]
 }}
}
function coaster(k,[H,h],step){
 const {speed,drop,checkX}=calc.coaster(H,h),s=.316,y0=-1.26
 const track=coasterTrack(H),point=(x,y,z=0)=>[x*s,y0+y*s,z]
 const path=(u,z=0)=>{const x=18*u-9;return point(x,H*x*x/81,z)}
 k.view([.21,-.32,.08,.02][step],[.25,.34,.18,.13][step],1.08)
 dock(k,6.2,1.3,y0-.27)
 for(const d of [-1,1]){
  const rail=k.tube(seq(108,t=>path(t,.214*d)),.043,enamel(k,d===1?jade:metal,.16))
  bind(k,rail,0,next(H,5,8))
 }
 const lattice=[]
 for(let j=0;j<=24;j++){
  const t=j/24,par=path(t)
  lattice.push([path(t,-.26),path(t,.26)])
  if(!(j%3)){
   const top=[par[0],par[1]-.04,0]
   k.rod([par[0],y0-.28,0],top,.042,metal)
   if(j<24)lattice.push([top,[path(t+3/24)[0],y0-.28,0]])
  }
 }
 ruling(k,lattice,metal)
 const gate=k.group(point(checkX,h))
 for(const z of [-.405,.405])k.rod([0,0,z],[0,.66,z],.024,orange,gate)
 k.rod([0,.66,-.405],[0,.66,.405],.031,orange,gate)
 bind(k,gate,1,next(h,0,4))
 const wagon=k.group()
 k.soft([.55,.224,.37],enamel(k,coral),[0,.208,0],wagon)
 k.soft([.39,.076,.33],ink,[0,.351,0],wagon)
 for(const z of [-.21,.21])for(const x of [-.173,.173])k.cyl(.075,.075,.069,metal,[x,.078,z],wagon).rotation.x=PI/2
 bind(k,wagon,0,next(H,5,8))
 const guide=[]
 for(let j=0;j<17;j++){
  const t=j/17
  guide.push([[checkX*s,y0+h*s+t*drop*s,0],[checkX*s,y0+h*s+(t+.027)*drop*s,0]])
 }
 ruling(k,guide,orange)
 k.label('起点 '+H+' m',path(0),coral)
 k.label(step===3?'速率 '+fmt(speed)+' m/s':'检查点 '+h+' m',[0,.66,0],orange,gate)
 k.label('谷底 0 m',path(.5),jade)
 k.tick(t=>{const [x,y]=track.position(t);wagon.position.set(...point(x,y));wagon.rotation.z=Math.atan(2*H*x/81)})
}

function standing(k,[L,n],step){
 const {shape,frequency,wavelength,nodes}=calc.standing(L,n),w=3.7+.75*L
 k.view([.15,.04,-.25,.08][step],[.22,.11,.23,.08][step],1.08)
 k.root.position.y=.24
 dock(k,w+.66,1.07,-1.47)
 const x=u=>w*(u-.5)
 for(const s of [-1,1]){
  const peg=k.group([w*s/2,0,0])
  k.soft([.248,1.56,.46],metal,[0,-.668,0],peg)
  k.cyl(.159,.159,.48,enamel(k,orange),O,peg).rotation.x=PI/2
  bind(k,peg,s===1?1:0,s===1?next(n,1,5):next(L,1,3,.5))
 }
 const envelope=[],trace=(u,a)=>[x(u),a*shape(L*u),0]
 for(const q of [-1,1])for(let i=0;i<128;i++)envelope.push([trace(i/128,q),trace((i+.59)/128,q)])
 ruling(k,envelope,'#738985',.95)
 k.rod([x(0),0,0],[x(1),0,0],.011,k.basic(metal,.5))
 const string=new T.CylinderGeometry(.034,.034,w,10,192,true);string.rotateZ(-PI/2)
 const pos=string.attributes.position,original=pos.array.slice(),normal=string.attributes.normal,rest=normal.array.slice()
 const cable=k.mesh(string,enamel(k,jade,.25));cable.frustumCulled=false
 bind(k,cable,1,next(n,1,5))
 for(let i=0;i<=n;i++)tip(k,[x(i/n),0,0],coral,.067)
 const points=Array.from({length:n},(_,j)=>tip(k,trace((j+.5)/n,1),orange,.056))
 k.label('波节 '+nodes+' 个',[x(0),0,0],coral)
 k.label(step===3?'f '+fmt(frequency)+' Hz':'λ '+fmt(wavelength)+' m',[0,1,0],jade)
 k.tick(t=>{
  const a=cos(2*turn*t)
  // Deformation is a vertical shear. Its inverse transpose keeps normals
  // perpendicular to the tangent without recalculating the entire mesh.
  for(let j=0;j<pos.count;j++){
   const u=original[3*j]/w+.5
   pos.setY(j,original[3*j+1]+a*shape(L*u))
   const ny=rest[3*j+1],nz=rest[3*j+2],nx=-a*PI*n/w*cos(PI*n*u)*ny,d=hypot(nx,ny,nz)
   normal.setXYZ(j,nx/d,ny/d,nz/d)
  }
  pos.needsUpdate=normal.needsUpdate=true
  points.forEach((bead,j)=>bead.position.set(...trace((j+.5)/n,a)))
 })
}


// One complete pedestrian ramp. The centre stripe is the measured curve.
// Railings and support posts remain at fixed world positions throughout.
function helix(k,[R,H],step){
 const {length,plan,point:coords}=calc.helix(R,H),s=min(2.46/(R+.72),2.7/(H+.85))
 const at=(t,extra=0,above=0)=>{
  const [x,y,z]=coords(turn*t)
  return [s*x*(R+extra)/R,s*(z+above-H/2),-s*y*(R+extra)/R]
 }
 k.view([.67,-.91,.54,.28][step],[.56,.24,.34,.64][step],step===3?.905:.94)
 k.root.position.y=.42
 const lane=0.54,baseY=-H*s/2-.35
 const deck=new T.PlaneGeometry(1,1,128,1),v=deck.attributes.position
 for(let i=0;i<129;i++){
  v.setXYZ(i,...at(i/128,-lane));v.setXYZ(i+129,...at(i/128,lane))
 }
 deck.computeVertexNormals()
 const mat=k.mat('#bcc7be',1,.45,.37);mat.side=T.DoubleSide
 bind(k,k.mesh(deck,mat),0,next(R,3,5))
 const foundation=k.cyl((R+.82)*s,(R+.82)*s,.132,k.mat('#293335',1,.47,.31),[0,baseY-.089,0])
 bind(k,foundation,0,next(R,3,5))
 k.ring((R+.71)*s,.013,orange,[0,baseY-.02,0])
 k.ring(s*R,.015,jade,[0,baseY-.016,0])
 k.tube(seq(156,u=>at(u,0,.018)),.021,coral)
 const ties=[]
 for(const side of [-1,1]){
  const e=side*lane
  k.tube(seq(150,u=>at(u,e,-.043)),.046,metal)
  const rail=k.tube(seq(150,u=>at(u,e,.61)),.026,enamel(k,side<0?jade:orange,.21))
  bind(k,rail,1,next(H,2,5))
  k.tube(seq(144,u=>at(u,e,.28)),.011,metal)
  for(let i=0;i<=36;i++)ties.push([at(i/36,e,0),at(i/36,e,.61)])
  for(let i=0;i<12;i++){
   const p=at(i/12,e,-.06)
   k.rod(p,[p[0],baseY,p[2]],.04,metal)
  }
 }
 ruling(k,ties,metal,.97)
 for(const t of [0,1]){
  const P=at(t),z=t?-.19:.19
  k.soft([lane*s*2,.088,.38],metal,[P[0],P[1]-.043,z],undefined,.013)
  k.rod([P[0]-.53*s,P[1],2*z],[P[0]+.53*s,P[1],2*z],.011,orange)
 }
 const x=(R+.92)*s
 k.rod([x,-s*H/2,0],[x,s*H/2,0],.016,coral)
 for(const y of [-s*H/2,s*H/2])k.rod([x-.087,y,0],[x+.087,y,0],.015,metal)
 k.rod([0,baseY+.004,0],[R*s,baseY+.004,0],.015,jade)
 const marker=tip(k,O,coral,.083)
 bind(k,marker,1,next(H,2,5))
 k.label('升高 '+H+' m',[x,0,0],coral)
 k.label('R = '+R+' m',[.47*R*s,baseY,0],jade)
 k.label(step===3?'弧长 ≈ '+round(length)+' m':'投影周长 ≈ '+round(plan)+' m',at(.56),orange)
 k.tick(t=>marker.position.set(...at(t,0,.106)))
}

function tangentplane(k,[a,b],step){
 const {z,height,plane}=calc.tangentplane(a,b)
 const pos=(x,y,h)=>[1.35*x,.89*h-.94,-1.35*y]
 const S=(x,y)=>pos(x,y,height(x,y)),P=(x,y)=>pos(x,y,plane(x,y))
 k.view([.37,-.39,.47,.13][step],[.34,.3,.55,.14][step],step===2?.97:1.05)
 const geo=new T.PlaneGeometry(3,3,56,56),v=geo.attributes.position,colors=[]
 const base=new T.Color('#00787b'),up=new T.Color('#04e0ce')
 for(let j=0;j<v.count;j++){
  const x=v.getX(j),y=v.getY(j)
  v.setXYZ(j,...S(x,y))
  colors.push(...base.clone().lerp(up,height(x,y)/2.25).toArray())
 }
 geo.computeVertexNormals();geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const mat=k.mat('#ffffff',.53,.23,.26);mat.vertexColors=true;mat.forceSinglePass=true
 const bowl=k.mesh(geo,mat);bind(k,bowl,0,next(a,-1,1,.5))
 const grid=[]
 for(let j=-6;j<=6;j++)for(let i=0;i<32;i++){
  const u=-1.5+3*i/32
  grid.push([S(u,j/4),S(u+3/32,j/4)],[S(j/4,u),S(j/4,u+3/32)])
 }
 ruling(k,grid,'#156e6a',.5)
 const w=.767,origin=S(a,b)
 const corners=[P(a-w,b-w),P(a+w,b-w),P(a+w,b+w),P(a-w,b+w)]
 const patch=sheet(k,corners,orange,.41)
 bind(k,patch,1,next(b,-1,1,.5))
 for(let i=0;i<4;i++)k.rod(corners[i],corners[(i+1)%4],.016,brass)
 const x1=P(a+w,b),y1=P(a,b+w)
 k.rod(P(a-w,b),x1,.023,coral);k.rod(P(a,b-w),y1,.023,metal)
 bind(k,tip(k,origin,coral,.093),1,next(b,-1,1,.5))
 k.label('z = '+z,origin,coral)
 k.label('x 向斜率 '+a,x1,orange);k.label('y 向斜率 '+b,y1,metal)
 // The small vertical comparator is shared by surface and tangent plane.
 const high=tip(k,O,jade,.057),low=tip(k,O,orange,.057)
 const guide=k.group()
 k.cyl(.026,.026,.57,metal,[0,.31,0],guide)
 k.cyl(.066,.066,.127,brass,[0,.518,0],guide)
 k.cyl(.041,.041,.061,stone,[0,.614,0],guide)
 const ticks=[]
 for(let j=0;j<=6;j++)ticks.push([[-.027,.09+j*.056,0],[-(j%2?.068:.11),.09+j*.056,0]])
 ruling(k,ticks,ink,.84,guide)
 bind(k,guide,1,next(b,-1,1,.5))
 const contour=[]
 for(let j=1;j<=3;j++)for(let i=0;i<112;i++){
  const point=t=>S(.426*j*cos(t),.426*j*sin(t))
  contour.push([point(i*turn/112),point((i+1)*turn/112)])
 }
 ruling(k,contour,'#00645e',.79)
 const value=k.label('高度差 0',O,coral,guide)

 const gap=studyGeometry.segment(k,.014,coral)
 k.tick(t=>{
  const d=.62*cos(t*turn),x=a+(a>0?-1:1)*abs(d),y=b+(b>0?-1:1)*abs(d)
  high.position.set(...S(x,y));low.position.set(...P(x,y));gap(S(x,y),P(x,y))
  guide.position.copy(high.position)
  value.text='高度差 '+fmt(height(x,y)-plane(x,y))
 })
}

function doubleint(k,[a,b],step){
 const {volume}=calc.doubleint(a,b),s=min(4.33/a,3.46/b,1.37)
 const v=3.14/(a+b),p=(x,y,z=x+y)=>[(x-a/2)*s,z*v-1.43,-(y-b/2)*s]
 k.view([.64,.14,.58,-.32][step],[.84,.26,.36,.39][step],[.79,1,.96,.91][step])
 k.root.position.y=.31
 const slab=k.soft([s*a+.15,.097,s*b+.15],k.mat(ink,1,.46,.32),[0,-1.49,0],undefined,.03)
 bind(k,slab,0,next(a,1,5))
 const X=p(0,0),Y=p(a,0),Z=p(a,b),W=p(0,b)
 const roof=sheet(k,[X,Y,Z,W],jade,step===2?.21:.56)
 bind(k,roof,1,next(b,1,4))
 sheet(k,[X,Y,p(a,0,0)],jade,.17)
 sheet(k,[Y,p(a,0,0),p(a,b,0),Z],jade,.19)
 sheet(k,[X,W,p(0,b,0)],jade,.16)
 sheet(k,[W,Z,p(a,b,0),p(0,b,0)],jade,.16)
 const vertices=[X,Y,Z,W]
 for(let i=0;i<4;i++){
  k.rod(vertices[i],vertices[(i+1)%4],.027,enamel(k,jade))
  const [x,y,z]=vertices[i]
  if(y>-1.43)k.rod(vertices[i],[x,-1.43,z],.016,metal)
 }
 const lattice=[]
 for(let i=0;i<=2*a;i++)lattice.push([p(i/2,0),p(i/2,b)])
 for(let j=0;j<=2*b;j++)lattice.push([p(0,j/2),p(a,j/2)])
 ruling(k,lattice,metal,.63)
 if(step===2){
  const m=[k.mat(orange,.51),k.mat('#34b098',.56)]
  for(let x=0;x<a;x++)for(let y=0;y<b;y++){
   const h=x+y+1
   k.box([s*.982,h*v,s*.982],m[(x+y)%2],p(x+.5,y+.5,h/2))
  }
 }
 const cursor=tip(k,O,orange,.066)
 const slice=k.group()
 k.rod(p(0,0,0),p(a,0,0),.021,orange,slice)
 const top=k.rod(p(0,0),p(a,0),.021,orange,slice)
 const left=studyGeometry.segment(k,.017,orange),right=studyGeometry.segment(k,.017,orange)
 k.tick(t=>{
  const y=t*b
  slice.position.z=-s*y;top.position.y=v*(a/2+y)-1.43
  left(p(0,y,0),p(0,y));right(p(a,y,0),p(a,y));cursor.position.set(...p(a,y))
 })
 k.label('a = '+a+' m',p(a/2,0,0),orange)
 k.label('b = '+b+' m',p(a,b/2,0),jade)
 k.label(step===3?'体积 '+volume+' m³':'高度 '+(a+b)+' m',Z,metal)
}

function eigen(k,[b,lambda],step){
 const {x,y,matches}=calc.eigen(b,lambda)
 const s=1.76/max(2,abs(x),abs(y),abs(lambda*b),lambda)
 const pos=(a,b,z=.04)=>[s*a,s*b,z]
 const V=pos(1,b),A=pos(x,y),L=pos(lambda,lambda*b,.094)
 k.view([.21,.02,.16,0][step],[.17,.07,.13,.016][step],1.06)
 faceplate(k,2.85,1.97,s)
 k.rod(pos(-1.87/max(1,abs(b))/s,-1.87*b/max(1,abs(b))/s),pos(1.87/max(1,abs(b))/s,1.87*b/max(1,abs(b))/s),.009,k.basic(orange,.52))
 k.arrow(O,A,enamel(k,jade,.28),.044)
 const handle=tip(k,V,orange,.083)
 k.rod(O,V,.029,enamel(k,orange,.51))
 k.dragXY?.(handle,Object.assign((u,v)=>({0:v/s}),{planeZ:handle.position.z}))
 if(lambda>0)k.arrow([0,0,.094],L,k.basic('#ff4672',.88),.017)
 const mark=k.group(L)
 k.mesh(new T.TorusGeometry(.109,.022,12,56),enamel(k,coral),O,mark)
 bind(k,mark,1,next(lambda,0,4))
 if(!matches)k.rod(A,L,.014,coral)
 k.label('v · 拖动',V,orange)
 k.label(matches?'Av 与 λv 重合':'Av',A,jade)
 if(!matches)k.label('λv',L,coral)
 const dot=tip(k,O,jade,.041)
 k.tick(t=>dot.position.set(...add(times(V,1-t),times(A,t))))
}

function cyclotron(k,[sign,field],step){
 const {r,period}=calc.cyclotron(sign,field),R=1.59
 k.view([.35,.06,-.31,0][step],[.25,.08,.34,.015][step],1.05)
 const panel=k.cyl(2.12,2.16,.117,k.mat('#253639',1,.56,.35),[0,0,-.44])
 panel.rotation.x=PI/2;bind(k,panel,1,next(field,1,4))
 const vector=k.basic('#00ccad')
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  if(i*i+j*j>6||(i===0&&j===0))continue
  const x=i*.642,y=j*.642
  k.arrow([x,y,-.36],[x,y,.324],vector,.015)
 }
 const orbit=k.ring(R,.022,k.basic('#fdb038'))
 orbit.rotation.x=0
 radialTicks(k,R+.064,0,80,'z')
 tip(k,O,stone,.049)
 const g=k.group(),col=sign>0?coral:jade
 const particle=tip(k,[R,0,0],col,.139,g)
 bind(k,particle,0,-sign)
 k.rod(O,[R,0,0],.014,k.basic(stone),g)
 k.arrow([R,0,0],[R,-sign*.964,0],k.basic('#ffbf41'),.026,g)
 k.arrow([R,0,0],[.647,0,0],k.basic('#f75277'),.028,g)
 k.label(sign>0?'正电荷':'负电荷',[R,0,0],col,g)
 k.label(step===3?'周期 ≈ '+round(period*1e6)+' μs':'r '+fmt(r)+' m',O,orange)
 k.label('磁场 +z',[-1.284,.642,.324],jade)
 k.tick(t=>g.rotation.z=-sign*turn*t)
}

function inertia(k,[r,m],step){
 const {I,energy}=calc.inertia(r,m),R=1.14*r
 k.view([.38,.13,-.28,.11][step],[.55,.91,.49,.99][step],1.06)
 const g=k.group()
 const base=k.group([0,-.953,0])
 k.cyl(.768,.84,.158,metal,O,base)
 k.cyl(.573,.7,.127,stone,[0,.129,0],base)
 k.cyl(.368,.442,.139,ink,[0,.257,0],base)
 k.ring(.506,.019,k.basic(orange),[0,.19,0],base)
 k.ring(.319,.047,k.mat('#93abb3',1,.676,.194),[0,.342,0],base)
 for(let i=0;i<12;i++){
  const loc=point(.286,i*turn/12,.352)
  k.ball(.049,k.mat('#b8c7ce',1,.72,.25),loc,base)
 }
 bind(k,base,0,next(r,.5,2,.5))
 const graduations=[]
 for(const d of [-1,1])for(let i=1;i<=20;i++){
  const x=d*1.14*i/10
  graduations.push([[x,.066,-.073],[x,.066,i%5?-.013:.071]])
 }
 const bar=k.soft([4.746,.126,.201],metal,O,g,.036)
 ruling(k,graduations,stone,.96,g)
 bind(k,bar,0,next(r,.5,2,.5))
 k.cyl(.105,.14,1.77,ink,[0,-.04,0])
 k.cyl(.208,.208,.35,k.mat(stone,1,.7,.22))
 k.cyl(.12,.2,.09,orange,[0,.87,0])
 k.rod([-R,.078,0],[R,.078,0],.011,orange,g)
 k.ring(R,.013,k.basic(brass,.78));radialTicks(k,R+.09,0,60)
 for(const d of [-1,1]){
  const body=k.group([d*R,0,0],g)
  const module=k.group(O,body)
  k.cyl(.241,.263,.337,enamel(k,orange,.136,.51),O,module)
  for(const q of [-1,1])k.cyl(.266,.269,.044,ink,[0,q*.178,0],module)
  k.cyl(.211,.24,.047,stone,[0,.218,0],module)
  k.cyl(.064,.082,.054,metal,[0,.264,0],module)
  for(let i=0;i<m;i++){
   const y=(i-(m-1)/2)*.071
   k.ring(.26,.011,k.basic('#fff1b2'),[0,y,0],module)
  }
  bind(k,body,1,next(m,1,4))
  k.arrow([0,0,-d*.242],[0,0,-d*(.242+.42*R)],enamel(k,jade),.032,body)
 }
 k.label('每个 '+m+' kg',[-R,0,0],orange,g)
 k.label('r = '+r+' m',[R,0,0],brass,g)
 k.label(step===3?'K = '+energy+' J':'I = '+I+' kg·m²',[0,.84,0],jade)
 k.tick(t=>g.rotation.y=t*turn)
}
export const academyModels={spherecut,dotproduct,argand,centripetal,coaster,standing,helix,tangentplane,doubleint,eigen,cyclotron,inertia}
