import * as T from 'three'
import {round} from './courses.js'
import {latitude,longitude,terms,sunLat,zone,hour,local,shadowLength,arrivals,boundaries,driven,reactions,lift} from './atlas.js'

const {sin,cos,sqrt,PI}=Math,tau=PI*2,rad=PI/180
const ink='#263745',steel='#587184',fog='#bed4d6',sand='#eed9a7',cream='#fff6ca',teal='#118f8b',
 sea='#00b4ab',ice='#4ae5cf',amber='#ffab19',orange='#e67221',coral='#df5d42',clay='#b06541'
const range=n=>Array.from({length:n},(_,i)=>i)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const named=(o,name)=>{o.name=name;return o}
function led(k,col,power=.24){
 const m=k.mat(col,1,.19,.29)
 m.emissive.set(col);m.emissiveIntensity=power
 return m
}
function rim(k,r,t,m,pos,parent){
 const o=k.ring(r,t,m,pos,parent);o.rotation.x=0;return o
}
function disk(k,r,d,m,pos,parent){
 const o=k.cyl(r,r,d,m,pos,parent);o.rotation.x=PI/2;return o
}
function light(k,p,r,c,parent){
 const b=k.ball(r,led(k,c,.64),p,parent)
 k.glow([0,0,0],c,r*5,b)
 return b
}
function facet(k,points,c,parent){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.computeVertexNormals()
 const m=k.mat(c,1,.09,.59);m.side=T.DoubleSide
 return k.mesh(g,m,[0,0,0],parent)
}
function contour(k,[h],s){
 k.view([.35,0,-.21,0][s],[.37,1.55,.24,.035][s],s===0?.918:1.09)
 // Horizontal slices of an oblique cone. Cut the front half off in the
 // section view. Each profile edge is an actual intersection of two planes.
 const cut=s>=2
 const pt=(n,a)=>{
  const f=n/6
  return [.9*f+3*(1-f)*cos(a),-1.24+2.91*f,1.7*(1-f)*sin(a)]
 }
 const pts=n=>range(65).map(i=>pt(n,(cut?PI:0)+(cut?PI:tau)*i/64))
 const base=k.soft([6.58,.22,3.78],ink,[0,-1.36,0])
 if(cut){base.scale.z=.51;base.position.z=-.91}
 const bands=['#288b85','#42b592','#9dc974','#e3cc79','#db9253','#fff2c5']
 for(const n of range(6)){
  const stripe=[],a=pts(n),b=pts(n+1)
  for(const i of range(64)){
   stripe.push(a[i],b[i],a[i+1])
   if(n<5)stripe.push(b[i],b[i+1],a[i+1])
  }
  facet(k,stripe,bands[n])
  if(cut){
   const l=a[0],r=a[64],u=b[0],v=b[64]
   facet(k,n<5?[l,r,u,r,v,u]:[l,r,u],n%2===0?clay:'#c99261')
  }
  if(n){
   const active=n*100===h,c=active?led(k,amber,.64):ink
   const line=named(k.tube(a,active?.045:.026,c),'level-'+n)
   k.bind(line,0,100*n)
   if(cut){
    k.bind(k.rod(a[0],a[64],active?.04:.017,c),0,n*100)
    for(const p of [a[0],a[64]])k.bind(k.ball(.068,c,p),0,n*100)
   }
  }
 }
 const peak=pt(6,0),datum=pt(h/100,0)[1]
 const marker=named(light(k,peak,.096,amber),'tracer')
 k.tick(t=>marker.position.fromArray(cut?lerp(pt(h/100,PI),pt(h/100,0),t):pt(h/100,tau*t+PI/2)))
 if(s===3){
  k.rod([peak[0],datum,.04],[peak[0],peak[1],.04],.03,led(k,amber))
  k.label('高差 '+(600-h)+' m',[peak[0],(datum+peak[1])/2,.04],amber)
 }
 k.ball(.08,sand,peak)
 k.label('山顶 600 m',peak,sand)
 k.label(h+' m',pt(h/100,cut?PI:2.55),amber)
 if(s===1||s===2){
  k.label('西坡',pt(0,PI),ice);k.label('东坡',pt(0,0),ice)
 }
}

const globePt=(r,a,b)=>[r*cos(a*rad)*sin(b*rad),r*sin(a*rad),r*cos(a*rad)*cos(b*rad)]
function graticule(k,[lat,lon],s){
 k.view(0,0,1.045)
 const R=1.87,rm=R+.057
 const base=k.ball(R-.012,'#165361',[0,0,0])
 base.material.roughness=.51
 k.rod([0,-2.02,0],[0,2.05,0],.046,ink)
 for(const a of [-1,1])k.ball(.091,a>0?orange:fog,[0,a*1.99,0])
 for(const i of range(11)){
  const a=(i-5)*15,x=a*rad,active=a===lat
  named(k.ring(R*cos(x),active?.031:a===0?.022:.009,active?k.basic(ice):a===0?sand:steel,[0,R*sin(x),0]),'parallel-'+a)
 }
 for(const i of range(24)){
  const a=(i-12)*15,active=a===lon
  named(k.tube(range(25).map(j=>globePt(R,-90+7.5*j,a)),active?.032:a===0?.022:.009,active?k.basic(amber):a===0?sand:steel),'meridian-'+a)
 }
 const p=globePt(rm,lat,lon)
 const buoy=named(k.group(p),'buoy')
 k.ball(.165,orange,[0,0,0],buoy)
 const halo=rim(k,.206,.023,k.basic(cream),[0,0,0],buoy)
 halo.lookAt(new T.Vector3(...p).multiplyScalar(2))
 // Intersect the initial camera ray through the drag plane z=0 with the
 // visible sphere, then round both angles independently to the nearest grid.
 k.dragXY(buoy,(x,y)=>{
  const d=14.7,q=d*d+x*x+y*y
  const u=(d*d-sqrt(Math.max(0,d**4-(d*d-rm*rm)*q)))/q
  const a=Math.atan2(y*u,Math.hypot(x*u,d*(1-u))),b=Math.atan2(x*u,d*(1-u))
  const snap=(v,max)=>clamp(Math.round(v/rad/15)*15,-max,max)||0
  return {0:snap(a,60),1:snap(b,75)}
 })
 const follow=light(k,p,.069,s===1?amber:ice)
 k.tick(t=>{
  halo.scale.setScalar(1.08+.1*sin(tau*t*2))
  follow.position.fromArray(s===1?globePt(R,-90+180*t,lon):globePt(R,lat,-90+180*t))
 })
 k.label(latitude(lat),globePt(R,lat,lon>=0?-50:50),ice)
 k.label(longitude(lon),globePt(R,lat>=0?-27:27,lon),amber)
 k.label('浮标 · 可拖动',p,cream)
 if(s===0&&lat!==0)k.label('赤道',globePt(R,0,lon>=0?-65:65),sand)
}

// Day and night are computed in the orbital frame. The terrestrial axis
// stays parallel, while the illumination direction changes with the orbit.
function seasons(k,[idx],s){
 k.view([.35,(idx-1)*PI/2-.71,.53,.368][s],[.48,.444,.507,.55][s],.98)
 const R=2.7,r=.535,tilt=23.5*rad
 const orbital=a=>[-R*sin(a),0,-R*cos(a)]
 const axis=[sin(tilt),cos(tilt),0]
 k.ring(R,.017,steel,[0,0,0])
 const sun=light(k,[0,0,0],.645,amber)
 for(const i of range(3)){
  const arc=k.ring(.66,.009,k.basic(orange),[0,0,0],sun)
  arc.rotation.set(i*PI/3,.35*i,.7)
 }
 const cursor=light(k,[0,0,0],.071,orange)
 k.tick(t=>{
  cursor.position.fromArray(orbital((idx-1+t)*PI/2))
  sun.rotation.y=t*tau
 })
 for(const j of range(4)){
  const a=j*PI/2,p=orbital(a),active=idx===j+1
  const o=named(k.group(p),'orbit-'+(j+1))
  k.bind(o,0,j+1)
  const toward=new T.Vector3(...p).normalize().negate()
  const geo=new T.SphereGeometry(r,48,32),pts=geo.getAttribute('normal'),rgb=[]
  const dark=new T.Color('#133d50'),ocean=new T.Color('#17aeb7')
  for(let i=0;i<pts.count;i++){
   const d=new T.Vector3().fromBufferAttribute(pts,i).dot(toward)
   rgb.push(...dark.clone().lerp(ocean,clamp(.5+5.2*d,0,1)*(.8+.2*d)).toArray())
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  k.mesh(geo,new T.MeshBasicMaterial({vertexColors:true}),[0,0,0],o)
  const pole=axis.map(v=>v*.77)
  k.rod(pole.map(v=>-v),pole,.026,steel,o)
  named(k.ball(.063,orange,pole,o),'north')
  const equator=k.group([0,0,0],o);equator.rotation.z=-tilt
  k.ring(r,.016,k.basic(cream),[0,0,0],equator)
  for(const sign of [-1,1])k.ring(r*cos(tilt),.008,k.basic('#59d4c1'),[0,sign*r*sin(tilt),0],equator)
  const foot=toward.clone().multiplyScalar(r).toArray()
  named(light(k,foot,.069,amber,o),'subsolar')
  if(active){
   k.rod(foot,toward.clone().multiplyScalar(R-.66),.022,k.basic(orange),o)
   const halo=k.ring(.69,.034,led(k,amber),[0,-.17,0],o)
   k.tick(t=>halo.scale.setScalar(1+.055*sin(t*tau*2)))
  }
  k.label((j+1)+' · '+terms[j]+(active?'　'+latitude(sunLat[j]):''),[0,.25,0],active?amber:ice,o)
 }
}

function dialMark(k,h,point,parent){
 // Batch all seven-segment strokes of each marking in a single geometry.
 const shape={0:'abcdef',1:'bc',2:'abdeg',6:'acdefg',8:'abcdefg'}
 const seg={a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]}
 const text=String(h),points=[]
 for(const [i,d] of [...text].entries())for(const key of shape[d]){
  const [a,b]=seg[key],dx=a?.012:.053,dy=a?.056:.012
  const x=.051*a+.146*(i-(text.length-1)/2),y=.098*b
  const l=[x-dx,y-dy,0],r=[x+dx,y-dy,0],u=[x-dx,y+dy,0],v=[x+dx,y+dy,0]
  points.push(l,r,u,r,v,u)
 }
 const mark=facet(k,points,sand,parent)
 mark.position.fromArray(point)
}
function timezone(k,[h,z],s){
 k.view([-.19,.02,.16,0][s],.13,1.09)
 const result=local(h,z)
 for(const j of range(2)){
  const hourValue=j?result.h:h,x=j?1.85:-1.85,g=k.group([x,0,0])
  const c=j?amber:ice
  const pt=(n,r,d=.21)=>[sin(n*tau/24)*r,cos(n*tau/24)*r,d]
  disk(k,1.59,.42,ink,[0,0,-.11],g)
  rim(k,1.535,.068,steel,[0,0,.118],g)
  disk(k,1.46,.05,'#243f4d',[0,0,.123],g)
  rim(k,.96,.014,teal,[0,0,.165],g)
  rim(k,.69,.011,steel,[0,0,.17],g)
  for(const i of range(24)){
   const active=hourValue===i,cardinal=i%6===0
   const tick=k.group(pt(i,1.286),g);tick.rotation.z=-tau*i/24
   k.box([active?.157:cardinal?.136:.078,cardinal?.356:.24,.085],active?led(k,c,.5):cardinal?sand:fog,[0,0,0],tick)
   if(j===0){
    // Wider invisible hit area keeps each one-hour increment touchable.
    k.box([.28,.54,.12],k.basic(ink,0),[0,0,0],tick)
    k.bind(tick,0,i)
   }
   if(cardinal)dialMark(k,i,pt(i,.79,.227),g)
  }
  k.arrow([0,0,.32],pt(hourValue,1.185,.32),led(k,c,.29),.057,g)
  named(disk(k,.082,.056,k.basic(c),pt(hourValue,1.29,.308),g),'hour-'+j)
  disk(k,.214,.192,steel,[0,0,.324],g)
  disk(k,.13,.057,k.basic(c),[0,0,.435],g)
  k.label((j?zone(z):'UTC')+'　'+hour(hourValue),[0,.65,.3],c,g)
  k.label(j?result.when+' · 当地时间':'基准日 · 点选刻度',[0,-.82,.3],c,g)
  const bead=light(k,[0,0,0],.065,c,g)
  k.tick(t=>bead.position.fromArray(pt(j?h+t*z:h*t,.959,.199)))
  if(j&&z)k.tube(range(25).map(i=>pt(h+z*i/24,.959,.194)),.031,led(k,orange),g)
 }
}

function shadow(k,[h,a],s){
 k.view([.19,-.32,.02,0][s],[.21,.22,.07,.095][s],1.085)
 const unit=.81,l=shadowLength(h,a),L=l*unit
 const x=-.51-.45*L,y=-1.24,H=h*unit
 const top=[x,y+H,0],tip=[x+L,y,0],sun=[x-.747*cos(rad*a),y+H+.747*sin(rad*a),0]
 const left=-3.37,right=3.37
 k.soft([right-left,.21,1.49],ink,[0,y-.126,0])
 k.soft([right-left-.08,.055,1.39],'#6c958b',[0,y-.034,0])
 for(let i=0;i<=10;i++){
  const xx=x+unit*i/2
  if(xx>right-.1)break
  k.box([.026,.019,i%2?.12:.24],k.basic(cream),[xx,y,.499],undefined)
 }
 k.bind(named(k.cyl(.061,.061,H,led(k,teal),[x,y+H/2,0]),'rod'),0,h%3+1)
 k.cyl(.173,.205,.089,steel,[x,y+.045,0])
 k.ball(.094,led(k,amber),top)
 const b=named(light(k,sun,.224,amber),'sun')
 k.bind(b,1,a===75?30:a+5)
 const rays=rim(k,.301,.014,led(k,orange),[0,0,0],b)
 for(const i of range(12)){
  const p=i*tau/12
  k.rod([.34*sin(p),.34*cos(p),0],[.41*sin(p),.41*cos(p),0],.021,orange,rays)
 }
 k.rod(sun,tip,.024,k.basic(orange))
 named(k.box([L,.023,.129],k.basic(ink),[x+L/2,y+.009,0]),'shadow')
 named(k.ball(.069,led(k,amber),tip),'tip')
 const radius=Math.min(.485,L*.73)
 k.tube(range(19).map(i=>[tip[0]-radius*cos(a*rad*i/18),y+radius*sin(a*rad*i/18),0]),.021,orange)
 if(s===2){
  facet(k,[[x+.16,y,0],[x+.16,y+.16,0],[x,y+.16,0],[x+.16,y,0],[x,y+.16,0],[x,y,0]],teal)
 }
 const photon=light(k,sun,.068,amber)
 k.tick(t=>{
  rays.rotation.z=t*PI
  photon.position.fromArray(lerp(sun,tip,t))
 })
 k.label('太阳高度角 '+a+'°',sun,amber)
 k.label(h+' m',[x,y+H*.43,0],ice)
 k.label('影长 '+(a===45?'':'约 ')+round(l)+' m',[x+L*.5,y,.17],cream)
}

function rainfall(k,[h,a],s){
 k.view([.32,.56,-.31,.16][s],[.16,.54,.27,.26][s],a===4&&s===1?.95:1.06)
 const d=1.29,w=a*d,y=-1.29,H=.043*h,wall=1.18
 const box=named(k.group([0,y,0]),'tray')
 k.bind(box,1,a%4+1)
 k.soft([w+.24,.195,d+.24],ink,[0,-.124,0],box)
 k.box([w,.065,d],steel,[0,-.0325,0],box)
 named(k.box([w,H,d],k.mat('#159aa6',.8,.08,.22),[0,H/2,0],box),'water')
 k.box([w,.023,d],k.mat('#47d7cb',.9),[0,H,0],box)
 const pane=k.mat('#a5ede7',.122,.2,.13)
 for(const b of [-1,1]){
  k.box([w,wall,.021],pane,[0,wall/2,b*d/2],box)
  k.box([.021,wall,d],pane,[b*w/2,wall/2,0],box)
  for(const j of [0,1]){
   k.box([w+.05,.044,.052],steel,[0,wall*j,b*d/2],box)
   k.box([.052,.044,d],steel,[b*w/2,wall*j,0],box)
  }
 }
 for(const i of range(a+1)){
  const x=-w/2+d*i
  for(const b of [-1,1])k.rod([x,0,b*d/2],[x,wall,b*d/2],i===0||i===a?.043:.021,ink,box)
  k.rod([x,wall,-d/2],[x,wall,d/2],.022,steel,box)
 }
 for(const n of range(5))k.box([.21,.025,.032],(n+1)*5===h?k.basic(amber):steel,[w/2-.112,(n+1)*.215,d/2+.025],box)
 const cloud=k.group([0,1.22,0])
 k.bind(cloud,0,h===25?5:h+5)
 const c=k.mat('#a7c2cc',1,.08,.65)
 for(const i of range(2*a+1)){
  const x=-w/2+i*d/2,r=i%2?.536:.36
  k.ball(r,c,[x,i%2?.12:0,-.10],cloud)
  k.ball(r*.76,c,[x*.85,-.058,.264],cloud)
 }
 const rain=k.group(),count=a*9+h/5
 const drops=range(count).map(i=>{
  const x=(((i*.618+.121)%1)-.5)*w,z=(((i*.374+.581)%1)-.5)*d
  const drop=k.cyl(.012,.031,.168,led(k,'#16a7bd'),[x,0,z],rain)
  return drop
 })
 k.tick(t=>drops.forEach((o,i)=>o.position.y=.96-(.87-y-H)*((t*2+i*.2618)%1)))
 k.label(h+' mm',[w/2,y+H,d/2],amber)
 k.label(a+' m²',[0,y+wall,-d/2],cream)
 k.label('共 '+h*a+' L',[-w/2,y+H/2,d/2],ice)
}

function seismic(k,[d],s){
 k.view([-.31,.15,.22,.03][s],[.24,.1,.14,.21][s],1.08)
 const {p,delta}=arrivals(d)
 const z=.776,y=.64,a=[-2.42,-.91,z],b=[2.32,y,z]
 // A section of one homogeneous solid. The two coloured tracks have
 // identical lengths and are translated vertically to keep them legible.
 k.soft([6.28,2.15,1.5],'#9e7055',[0,y-1.075,0],undefined,.067)
 k.soft([6.4,.17,1.62],ink,[0,y-2.175,0])
 k.soft([6.3,.102,1.5],'#6a9861',[0,y-.051,0])
 for(const i of range(32)){
  const x=((i*.382)%1-.5)*5.86,h=((i*.717)%1)*1.81-1.32
  const r=.031+.027*(i%3)
  k.rod([x,h,.747],[x+r,h-.03,.747],.012,i%2?clay:sand)
 }
 const post=named(k.group([b[0],y,.42]),'station')
 k.bind(post,0,d===72?12:d+12)
 k.soft([1.04,.145,.82],ink,[0,.07,0],post)
 k.soft([.811,.47,.63],fog,[0,.358,0],post)
 k.soft([.586,.278,.062],ink,[0,.357,.329],post)
 k.cyl(.16,.267,.149,steel,[0,.663,0],post)
 k.cyl(.02,.044,.284,ink,[0,.856,0],post)
 k.ball(.063,orange,[0,1.016,0],post)
 k.label('台站 · '+d+' km',[0,.6,.24],sand,post)
 disk(k,.17,.078,ink,a)
 light(k,[a[0],a[1],z+.064],.093,orange)
 k.label(s===3?'到时差 '+delta+' s':'震源',a,amber)
 for(const i of range(2)){
  const c=i?amber:ice,name=i?'S':'P',time=i?arrivals(d).s:p
  const shifted=([x,y,z])=>[x,y+(i?-.107:.107),z+.037]
  const start=shifted(a),end=shifted(b)
  k.rod(start,end,.045,ink)
  k.rod(start,end,.029,k.basic(c)).position.z+=.035
  const pulse=named(light(k,start,.095,c),'front-'+name)
  const lamp=disk(k,.078,.046,k.basic(c),[i?.134:-.134,.358,.383],post)
  k.label(name+' 波 '+time+' s',lerp(start,end,i?.68:.31),c)
  k.tick(t=>{
   const u=Math.min(1,t*(i?1:1.5))
   pulse.position.fromArray(lerp(start,end,u))
   lamp.material.color.set(u===1?c:'#61777a')
  })
 }
 for(const i of range(3)){
  const o=rim(k,.278,.016,k.basic(amber,.7),[a[0],a[1],z+.025])
  k.tick(t=>{
   const u=(i/3+t)%1
   o.scale.setScalar(.83+u*1.48)
   o.material.opacity=.85*(1-u)
  })
 }
}

function plates(k,[m,v],s){
 const along=m===3
 k.view(along?-.33:.18,[.51,.746,.46,.62][s],along?.873:.945)
 k.root.position.y=.34
 const base=-.82,depth=3.32,top=.27
 // Fixed section through a schematic crust. Only the marker motion is used
 // to measure displacement, so rock blocks never pass through one another.
 k.soft([6.34,.39,depth+.08],'#b95631',[0,base-.22,0])
 k.soft([6.4,.132,depth+.14],ink,[0,base-.459,0])
 k.box([.24,1,depth-.02],m===1?led(k,orange):ink,[0,-.321,0])
 const edge=m===1?.18:.047
 for(const i of range(2)){
  const sign=i?1:-1,c=i?amber:ice,x=sign*(1.54+edge/2)
  const g=k.group([x,0,0])
  k.bind(g,0,m%3+1)
  for(const [h,y,col] of [[.343,-.65,'#724e45'],[.362,-.303,'#aa7254'],[.248,0,'#d99e68'],[.151,.196,i?'#956144':'#186661']]){
   k.soft([3.08-edge,h,depth],k.mat(col,1,.04,.7),[0,y,0],g,.031)
  }
  const direction=along?[0,0,sign]:[sign*(m===2?-1:1),0,0]
  const at=(d,y)=>[x+d*direction[0],y,d*direction[2]]
  const len=.57+v*.085
  const shaft=named(k.arrow(at(-len,top+.166),at(len,top+.166),led(k,c,.43),.086),'arrow-'+i)
  k.bind(shaft,0,m%3+1)
  const mark=named(k.group(),'marker-'+i)
  k.cyl(.143,.143,.073,ink,[0,.036,0],mark)
  k.cyl(.03,.036,.411,ink,[0,.249,0],mark)
  light(k,[0,.453,0],.105,c,mark)
  const side=along?[-.49*sign,0,0]:[0,0,.55]
  k.tick(t=>mark.position.fromArray(at((t-.5)*.25*v,top).map((q,j)=>q+side[j])))
  k.label(v+' cm/年',at(len,top+.24),c)
 }
 k.label(boundaries[m-1]+'型边界',[0,.251,-1.42],cream)
 k.label('10 年 · '+20*v+' cm',[0,-.497,1.66],sand)
 if(m===1){
  for(const i of range(8)){
   const p=k.ball(.052,led(k,amber),[0,0,(i-3.5)*.377])
   k.tick(t=>p.position.y=.22+.18*sin(PI*((i/8+t*2)%1)))
  }
 }else if(m===2){
  for(const i of range(9)){
   const r=.21+.029*(i%4)
   const peak=k.cyl(.052,r,.32+.122*(i%3),i%2?clay:sand,[0,.34,(i-4)*.361])
   peak.scale.x=1.38
  }
 }else{
  for(const i of range(8))k.box([.058,.026,.237],sand,[0,.268,(i-3.5)*.396])
 }
}


// Equal-module external spur gears. Sample each involute from the base
// circle to the addendum circle, with a short radial root below the base.
// The tooth angle at the pitch circle is exactly half the circular pitch.
const moduleSize=.105
function toothWheel(k,z,x,c,name){
 const rp=z*moduleSize/2,base=rp*cos(20*rad),tip=rp+moduleSize,root=rp-1.25*moduleSize
 const gear=named(k.group([x,0,0]),name)
 const inv=a=>Math.tan(a)-a
 const half=r=>PI/(2*z)+inv(20*rad)-inv(Math.acos(base/Math.max(base,r)))
 const points=[]
 const add=(r,a)=>points.push(new T.Vector2(r*cos(a),r*sin(a)))
 const flank=range(7).map(i=>base+(tip-base)*i/6)
 for(const j of range(z)){
  const angle=j*tau/z
  add(root,angle-half(base))
  for(const r of flank)add(r,angle-half(r))
  add(tip,angle)
  for(const r of flank.slice().reverse())add(r,angle+half(r))
  add(root,angle+half(base))
  add(root,angle+PI/z)
 }
 const outline=new T.Shape(points),hole=new T.Path()
 const inner=.618*rp
 hole.absarc(0,0,inner,0,tau,true);outline.holes.push(hole)
 const geometry=new T.ExtrudeGeometry(outline,{steps:1,depth:.403,bevelEnabled:false,curveSegments:42})
 named(k.mesh(geometry,k.mat(c,1,.46,.281),[0,0,-.202],gear),'teeth')
 for(const j of range(6)){
  const a=j*tau/6,g=k.group([0,0,0],gear)
  g.rotation.z=a
  k.soft([inner,.16+.023*rp,.24],c,[inner*.5,0,0],g)
  const bolt=[.733*rp*cos(a),.733*rp*sin(a),.207]
  disk(k,.057,.021,ink,bolt,gear)
  if(j)disk(k,.028,.025,fog,[bolt[0],bolt[1],.224],gear)
  else named(light(k,[bolt[0],bolt[1],.248],.082,cream,gear),'index')
 }
 for(const side of [-1,1])rim(k,.664*rp,.018,ink,[0,0,side*.201],gear)
 disk(k,.31,.58,ink,[0,0,0],gear)
 disk(k,.26,.621,c,[0,0,0],gear)
 disk(k,.17,.737,steel,[0,0,0],gear)
 disk(k,.109,.769,ink,[0,0,0],gear)
 return gear
}
function gears(k,[z,n],s){
 k.view([-.32,.06,0,.2][s],[.2,.1,.025,.16][s],z===36?.97:z===30?1.1:1.24)
 const left=18*moduleSize/2,right=z*moduleSize/2
 const a=toothWheel(k,18,-right,sea,'driver'),b=toothWheel(k,z,left,orange,'follower')
 k.bind(a,1,n===100?20:n+20)
 k.bind(b,0,z===36?18:z+6)
 k.tick(t=>{
  a.rotation.z=-tau*n/60*t
  b.rotation.z=PI+PI/z-a.rotation.z*18/z
 })
 if(s===1||s===2){
  rim(k,left,.012,k.basic(ice),[-right,0,.213])
  rim(k,right,.012,k.basic(amber),[left,0,.213])
 }
 k.label('18 齿 · '+n+' 转/分',[-right,.25,.34],ice)
 k.label(z+' 齿 · '+driven(z,n)+' 转/分',[left,.25,.34],amber)
}

function pulley(k,[w,h],s){
 k.view([.34,-.18,.1,.0][s],[.09,.12,.046,.03][s],1.06)
 const R=.639,scale=.033,anchor=1.659,y=-.653,end=-.065
 const wheel=named(k.group([0,y,0]),'wheel')
 const spin=named(k.group([0,0,0],wheel),'spin')
 disk(k,R-.025,.227,teal,[0,0,0],spin)
 for(const z of [-.141,.141]){
  rim(k,R-.015,.046,ink,[0,0,z],spin)
  rim(k,R*.75,.022,fog,[0,0,z],spin)
  for(const i of range(6)){
   const a=i*tau/6
   disk(k,.101,.041,ink,[.329*cos(a),.329*sin(a),z],spin)
  }
 }
 light(k,[0,R*.746,.17],.058,amber,spin)
 disk(k,.16,.622,steel,[0,0,0],wheel)
 for(const z of [-.253,.253]){
  k.soft([.124,.872,.074],steel,[0,-.42,z],wheel)
  disk(k,.122,.046,ink,[0,0,z*1.285],wheel)
 }
 const weight=named(k.group([0,-1.016,0],wheel),'weight')
 k.bind(weight,0,w===120?40:w+20)
 k.soft([1.084,.509,.801],orange,[0,0,0],weight)
 for(const side of [-1,1])k.soft([.095,.541,.827],ink,[side*.332,0,0],weight)
 k.soft([1.292,.121,.8],ink,[-R,anchor+.103,0])
 for(const sign of [-1,1])k.cyl(.052,.052,.101,steel,[-R+sign*.443,anchor+.028,0])
 k.cyl(.124,.106,.174,orange,[-R,anchor,0])
 const rope=led(k,amber,.19)
 k.tube(range(33).map(i=>[-R*cos(i*PI/32),-R*sin(i*PI/32),0]),.043,rope,wheel)
 const l=named(k.cyl(.043,.043,1,rope,[-R,0,0]),'fixed-rope')
 const r=named(k.cyl(.043,.043,1,rope,[R,0,0]),'free-rope')
 const handle=named(k.group([R,end,0]),'handle')
 k.bind(handle,1,h===25?5:h+5)
 k.soft([.497,.122,.369],ink,[0,0,0],handle)
 k.cyl(.087,.087,.164,teal,[0,0,0],handle)
 k.arrow([.41,-.229,0],[.41,.353,0],sea,.047,handle)
 k.tick(t=>{
  // Constant rope length. A point on the left rim is momentarily at rest.
  const dy=t*h*scale,cy=y+dy,fy=end+2*dy
  wheel.position.y=cy;spin.rotation.z=dy/R
  handle.position.y=fy
  l.scale.y=anchor-cy;l.position.y=(cy+anchor)/2
  r.scale.y=fy-cy;r.position.y=(cy+fy)/2
 })
 k.label('物重 '+w+' N',[0,0,.42],amber,weight)
 k.label('拉力 '+w/2+' N',[.41,.22,0],ice,handle)
 if(s>=2){
  for(const [x,beg,dist,col] of [[-1.49,y,h,teal],[1.63,end,2*h,orange]]){
   k.rod([x,beg,0],[x,beg+dist*scale,0],.021,col)
   for(const bound of [beg,beg+dist*scale])k.rod([x-.105,bound,0],[x+.105,bound,0],.035,col)
   k.label('行程 '+dist+' cm',[x,beg+dist*scale/2,0],col)
  }
 }
}


// Each half unit on the model is one metre along the simply supported span.
function bridge(k,[x,w],s){
 k.view([-.18,.07,.0,.0][s],[.232,.132,.183,.236][s],1.02)
 const [L,R]=reactions(x,w),d=1.285
 k.soft([6.391,.164,d],ink,[0,.0,0])
 k.soft([6.381,.047,d-.1],steel,[0,.096,0])
 for(const sign of [-1,1]){
  const z=sign*d*.5
  k.box([6.307,.065,.083],sea,[0,-.48,z])
  k.box([6.319,.083,.086],teal,[0,-.096,z])
  for(const j of range(12)){
   const a=-3+j*.5
   k.rod([a,j%2?-.471:-.092,z],[a+.5,j%2?-.092:-.471,z],.046,fog)
   k.box([.021,.018,.134],sand,[a,.125,z*.726])
  }
  const p=sign*3
  k.soft([.754,.851,d+.032],steel,[p,-1.178,0])
  k.soft([.955,.182,d+.188],ink,[p,-1.648,0])
  k.soft([.826,.107,d+.128],ink,[p,-.811,0])
  if(sign===1)disk(k,.124,d+.15,amber,[p,-.638,0])
  else{
   const pin=k.cyl(.078,.265,.25,amber,[p,-.634,0])
   pin.scale.z=1.86
  }
  const reaction=sign===1?R:L,base=[p,-1.61,.898]
  named(k.arrow(base,[p,-1.014+reaction*.034,.898],led(k,sea,.33),.077),'reaction-'+(sign===1?'right':'left'))
  k.label((sign===1?'右支力 ':'左支力 ')+reaction+' kN',[p,-.882,.91],ice)
 }
 const cart=named(k.group([(x-6)/2,.118,0]),'cart')
 k.dragXY(cart,x=>({0:clamp(Math.round(6+x*2),2,10)}))
 k.soft([1.087,.137,.787],teal,[0,.216,0],cart)
 k.soft([.862,.393,.721],orange,[0,.464,0],cart)
 k.soft([.923,.082,.764],amber,[0,.675,0],cart)
 for(const sign of [-1,1]){
  k.soft([.082,.475,.782],ink,[sign*.221,.48,0],cart)
  for(const z of [-.374,.374]){
   disk(k,.144,.157,ink,[sign*.369,.144,z],cart)
   disk(k,.078,.172,fog,[sign*.369,.144,z],cart)
  }
 }
 k.arrow([0,1.406+w*.008,0],[0,.777,0],led(k,orange),.079,cart)
 k.label(w+' kN · 拖动小车',[0,1.254,0],amber,cart)
 k.label('距左支点 '+x+' m',[(x-6)/2,-.223,.697],sand)
 const sweep=light(k,[-3,-.089,.698],.076,amber)
 k.tick(t=>sweep.position.x=-3+(s===1?6:x/2)*t)
}

function hydraulics(k,[ratio,force],s){
 k.view([.234,-.22,.124,0][s],[.205,.25,.149,.182][s],1.03)
 const [output,travel]=lift(ratio,force),span=1.51,base=-1.409,stroke=.91
 const fluid=k.mat('#00adb0',.826,.053,.184),glass=k.mat('#9adbd9',.147,.18,.138)
 k.soft([5.898,.228,2.277],ink,[0,base-.145,0])
 k.soft([5.561,.045,2.057],steel,[0,base-.021,0])
 const tube=[[ -span,base+.246,0],[span,base+.246,0]]
 k.rod(...tube,.14,fluid);k.rod(...tube,.182,glass)
 for(const sign of [-1,1])k.rod([sign*.276,base+.246,0],[sign*.38,base+.246,0],.198,steel)
 const bead=light(k,[0,0,0],.077,ice)
 k.tick(t=>bead.position.fromArray(lerp(...tube,t)))
 for(const i of range(2)){
  const x=i?span:-span,r=.436*sqrt(i?ratio:1)
  const begin=i?-.232:.441,step=i?stroke/ratio:-stroke,col=i?orange:teal
  const shell=named(k.group([x,0,0]),'cylinder-'+i)
  k.bind(shell,i?0:1,i?(ratio===5?2:ratio+1):(force===30?10:force+5))
  const rimY=begin+Math.max(step,0)+.114
  const sleeve=new T.CylinderGeometry(r+.012,r+.012,rimY-base,48,1,true)
  k.mesh(sleeve,glass,[0,(rimY+base)/2,0],shell)
  for(const y of [base+.087,rimY])k.ring(r+.013,.052,steel,[0,y,0],shell)
  const water=named(k.cyl(r,r,1,fluid,[0,0,0],shell),'water-'+i)
  const piston=named(k.group([0,begin,0],shell),'piston-'+i)
  k.cyl(r,r,.13,ink,[0,.065,0],piston)
  k.cyl(r*.983,r*.983,.056,col,[0,.076,0],piston)
  const rod=i?.561:1.096
  k.cyl(.133,.133,rod,fog,[0,rod/2+.127,0],piston)
  k.cyl(r+.13,r+.13,.14,ink,[0,rod+.13,0],piston)
  k.cyl(r+.077,r+.077,.048,col,[0,rod+.219,0],piston)
  const button=rod+.276
  if(i)k.arrow([0,button,0],[0,button+.712,0],led(k,orange),.076,piston)
  else k.arrow([-.86,button+.144,0],[-.86,button-.65,0],led(k,sea),.076,piston)
  k.tick(t=>{
   const y=begin+step*t
   piston.position.y=y;water.position.y=(y+base)/2;water.scale.y=y-base
  })
  k.label(i?'输出 '+output+' N':'输入 '+force+' N',[0,button+.07,0],i?amber:ice,piston)
  k.label(i?'上升 '+travel+' cm':'下压 12 cm',[x,base+.362,r],i?amber:ice)
 }
}

export const atlasModels={contour,graticule,seasons,timezone,shadow,rainfall,seismic,plates,gears,pulley,bridge,hydraulics}

