import * as T from 'three'
import {round,equal} from './courses.js'
import {winds,circuitClosed,storage,echoTime,imageHeight,period,effort,stopDistance,sky,eclipseView,sight} from './atelier.js'
const {PI,sin,cos}=Math,tau=2*PI
const graphite='#233744',iron='#576f7f',silver='#bed3d8',brass='#dc7e22',ivory='#fff1ce',red='#ed5740',
 amber='#ffac20',jade='#12857e',turquoise='#17b4aa',aqua='#48e6d3',copper='#b65c37',cloud='#dadeca'
const range=n=>Array.from({length:n},(_,i)=>i)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const next=(x,min,max,step=1)=>x>=max?min:x+step
const name=(o,n)=>{o.name=n;return o}
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const disk=(k,r,h,m,p,g)=>{const o=k.cyl(r,r,h,m,p,g);o.rotation.x=PI/2;return o}
const ring=(k,r,w,m,p,g)=>{const o=k.ring(r,w,m,p,g);o.rotation.x=0;return o}
function signal(k,p,c,r=.064,g){
 const o=k.ball(r,k.basic(c),p,g);k.glow([0,0,0],c,r*6,o);return o
}
// Small engraved markings made of geometry so they follow camera rotation.
const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
function number(k,value,p,h,c,parent){
 const seg={a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]}
 const text=String(value),pts=[]
 for(const [i,d] of [...text].entries())for(const key of digits[+d]){
  const [a,b]=seg[key],dx=a?.123:.54,dy=a?.54:.123
  const x=.52*a+1.55*(i-(text.length-1)/2),y=b
  const l=[x-dx,y-dy,0],r=[x+dx,y-dy,0],u=[x-dx,y+dy,0],v=[x+dx,y+dy,0]
  pts.push(...l,...r,...u,...r,...v,...u)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 const o=k.mesh(geo,k.basic(c),p,parent);o.scale.setScalar(h/2)
 return o
}
function thermometer(k,[t],s){
 k.view(0,0,1.068)
 const y=-1.18,unit=.069
 for(const i of range(2)){
  const x=i?1.17:-1.17,value=i?t:12,c=i?red:turquoise
  const g=k.group([x,0,0]),level=y+unit*value
  k.soft([1.48,4.01,.23],graphite,[0,0,-.319],g,.11)
  k.soft([1.354,3.861,.082],ivory,[0,0,-.175],g,.07)
  for(const a of range(21)){
   const long=a%5===0,b=y+a*2*unit
   k.box([long?.319:.182,long?.036:.022,.046],graphite,[long?.007:.075,b,-.116],g)
   if(long)number(k,2*a,[-.373,b,-.092],.162,graphite,g)
  }
  k.cyl(.121,.121,3.16,k.mat('#9bcdd3',.145),[.329,.101,-.023],g)
  k.ball(.259,graphite,[.329,-1.526,-.025],g)
  k.ball(.207,c,[.329,-1.526,.069],g)
  const col=name(k.cyl(.083,.083,level+1.49,k.basic(c),[.329,(level-1.49)/2,.015],g),'liquid-'+i)
  const pointer=name(k.group([0,level,0],g),'pointer-'+i)
  k.arrow([-.113,0,0],[.204,0,0],c,.036,pointer)
  k.box([.401,.044,.057],c,[.368,0,.103],pointer)
  if(i){
   const drag=(_,v)=>({0:clamp(Math.round((v-y)/(2*unit))*2,0,40)||0})
   k.dragXY(pointer,drag);k.dragXY(col,drag)
   k.dragXY(k.box([1.196,.24,.123],k.basic(iron,0),[0,0,0],pointer),drag)
  }
  k.label((i?'第二次 ':'第一次 ')+value+' °C',[.337,0,.05],c,pointer)
 }
 const p=signal(k,[-1,0,0],amber,.067)
 if(s===1){
  k.tick(u=>p.position.set(-1.07,y+unit*(10+10*u),-.02))
 }else if(s===3){
  k.tick(u=>p.position.set(-.43+.86*u,y+unit*(12+u*(t-12)),.01))
 }else if(t===0){
  // Sweep across the zero line without simulating a temperature change.
  k.tick(u=>p.position.set(1.02+.48*u,y,.214))
 }else k.tick(u=>p.position.set(1.25,y+unit*t*u,.01))
}

// Scale an irregular closed mesh by its own signed tetrahedral volume.
// One millilitre occupies one hundredth of the 100 mL vessel's volume.
function pebble(k,volume,x,y,group){
 const geo=new T.IcosahedronGeometry(1,2),p=geo.attributes.position
 for(const i of range(p.count)){
  const a=p.getX(i),b=p.getY(i),c=p.getZ(i),m=1+.053*sin(3*a+4*b-5*c)+.029*cos(8*a+c)
  p.setXYZ(i,.9*a*m,1.23*b*m,.848*c*m)
 }
 let vol=0
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 for(let i=0;i<p.count;i+=3)vol+=a.fromBufferAttribute(p,i).dot(b.fromBufferAttribute(p,i+1).cross(c.fromBufferAttribute(p,i+2)))/6
 const scale=Math.cbrt(volume/Math.abs(vol))
 geo.scale(scale,scale,scale);geo.computeBoundingBox();geo.computeVertexNormals()
 return name(k.mesh(geo,k.mat(copper,1,.08,.73),[x,y-geo.boundingBox.min.y,0],group),'pebble')
}
function displacement(k,[w,v],s){
 k.view([.164,-.193,.01,0][s],[.117,.224,.044,.044][s],1.062)
 const R=.731,unit=.03,y=-1.481
 for(const i of range(2)){
  const amount=i?w+v:w,x=i?1.466:-1.466,g=k.group([x,y,0])
  k.bind(g,i,i?next(v,10,25,5):next(w,40,60,10))
  k.cyl(.889,.973,.201,graphite,[0,-.153,0],g)
  k.cyl(.816,.856,.073,iron,[0,-.039,0],g)
  k.mesh(new T.CylinderGeometry(R+.015,R+.015,3.15,64,1,true),k.mat('#91cede',.139),[0,1.575,0],g)
  k.ring(R+.015,.048,iron,[0,3.15,0],g)
  name(k.cyl(R,R,amount*unit,k.mat('#17aca9',.39,.1,.29),[0,amount*unit/2,0],g),'level-'+i)
  k.ring(R,.028,jade,[0,amount*unit,0],g)
  if(i)pebble(k,v*PI*R**2*unit,0,0,g)
  // Keep the flat scale outside the curved wall, including its inner edge.
  k.soft([.789,3.192,.017],ivory,[-.672,1.501,R],g,.018)
  for(const j of range(21)){
   const y=j*unit*5,long=j%2===0
   k.box([long?.248:.117,.024,.043],graphite,[long?-.461:-.516,y,R+.044],g)
   if(j%4===0)number(k,j*5,[-.846,y,R+.05],.134,graphite,g)
  }
  const level=k.label((i?'放入后 ':'放入前 ')+amount+' mL',[.321,amount*unit,.72],aqua,g)
  // Leave the current graduation and its numeral readable as the view turns.
  level.reading=[-1.05,-.29].flatMap(x=>[-.12,.12].map(dy=>new T.Vector3(x,amount*unit+dy,R+.05)))
 }
 const line=name(k.group(),'rise-mark')
 for(const j of [w,w+v])k.rod([-.55,y+j*unit,.467],[.278,y+j*unit,.467],.021,iron,line)
 k.rod([0,y+w*unit,.467],[0,y+(w+v)*unit,.467],.029,brass,line)
 const bead=signal(k,[0,0,.467],amber,.083,line)
 k.tick(t=>bead.position.y=y+(w+v*t)*unit)
 k.label('相差 '+v+' mL',[0,y+(w+v/2)*unit,.467],amber)
}

function weathercock(k,[i],s){
 k.view([.19,-.39,.37,.0][s],[.57,.412,.46,.77][s],.99)
 const angle=(i-1)*PI/2
 const dir=(a,d,h)=>[sin(a)*d,h,-cos(a)*d]
 k.cyl(2.361,2.401,.202,graphite,[0,-.941,0])
 k.cyl(2.227,2.241,.062,iron,[0,-.817,0])
 k.ring(2.275,.023,brass,[0,-.814,0])
 k.ring(1.475,.022,cloud,[0,-.766,0])
 for(const j of range(16)){
  const b=j*tau/16
  if(j%4)k.rod(dir(b,1.571,-.761),dir(b,1.907,-.761),.027,cloud)
  else{
   const selected=j/4===i-1
   const g=k.group(dir(b,1.874,-.754))
   k.bind(g,0,j/4+1)
   k.cyl(.271,.29,.129,selected?brass:graphite,[0,0,0],g)
   number(k,j/4+1,[0,.072,0],.257,ivory,g).rotation.x=-PI/2
   k.label((j/4+1)+' '+winds[j/4],[0,.083,0],selected?amber:aqua,g)
  }
 }
 k.cyl(.261,.481,.436,jade,[0,-.55,0])
 k.cyl(.067,.109,1.72,graphite,[0,.39,0])
 k.ball(.151,brass,[0,1.329,0])
 const vane=name(k.group([0,1.138,0]),'vane')
 vane.rotation.y=-angle
 k.bind(vane,0,next(i,1,4))
 k.rod([0,0,1.465],[0,0,-1.169],.05,graphite,vane)
 const nose=name(k.cyl(0,.286,.664,amber,[0,0,-1.391],vane),'nose')
 nose.rotation.x=-PI/2
 k.soft([.088,.647,.69],red,[0,0,1.266],vane)
 k.soft([.103,.583,.11],ivory,[0,0,1.474],vane)
 for(const j of range(7)){
  const x=j%2?.388+(j%3)*.287:-.388-(j%3)*.287,particle=name(k.group([x,.04+.223*(j%4),0],vane),'wind-'+j)
  k.arrow([0,0,-.294],[0,0,.294],turquoise,.044,particle)
  k.tick(t=>particle.position.z=-2.121+4.242*((j/7+t*2)%1))
 }
}


function circuit(k,[a,b],s){
 k.view([.232,-.303,.17,.024][s],[.64,.547,.426,.729][s],1.016)
 const on=circuitClosed(a,b),floor=-.4925,z=1.216,h=floor+.342,x=2.396
 k.soft([6.272,.248,3.669],graphite,[0,floor-.193,0])
 name(k.soft([6.107,.069,3.52],k.mat('#23685f',1,.05,.623),[0,floor-.0345,0]),'board')
 // Battery and its raised positive contact on the left.
 const cell=k.group([0,h,z])
 k.rod([-.968,0,0],[-.937,0,0],.331,iron,cell)
 k.rod([-.937,0,0],[-.523,0,0],.342,brass,cell)
 name(k.rod([-.523,0,0],[.513,0,0],.342,graphite,cell),'cell-case')
 k.rod([.513,0,0],[.968,0,0],.342,iron,cell)
 k.rod([-1.08,0,0],[-.968,0,0],.132,silver,cell)
 for(const sign of [-1,1]){
  const plus=k.group([sign*.737,.251,.242],cell);plus.rotation.x=-.75
  k.box([.211,.045,.037],ivory,[0,0,0],plus)
  if(sign===-1)k.box([.045,.211,.037],ivory,[0,0,0],plus)
 }
 k.label('电池',[0,h,z],aqua)
 // A bulb with separate insulated contacts, a wire filament, and glass.
 const lamp=k.group([0,h,-z])
 name(k.cyl(.527,.55,.032,iron,[0,-.326,0],lamp),'socket-foot')
 k.cyl(.411,.521,.456,graphite,[0,-.082,0],lamp)
 for(const sign of [-1,1]){
  name(k.rod([sign*.406,0,0],[sign*.587,0,0],.092,brass,lamp),'socket-contact-'+sign)
 }
 k.cyl(.311,.311,.213,iron,[0,.2525,0],lamp)
 for(const j of range(3))k.ring(.34,.029,brass,[0,.182+j*.07,0],lamp)
 // A single glass envelope joins the socket at the neck. A separate
 // sphere and cylinder leave two visible surfaces across the lead wires.
 const profile=[[.263,.359],[.264,.426],[.281,.474],[.336,.54]]
 for(let i=0;i<=32;i++){
  const angle=-.946+(PI/2+.946)*i/32
  profile.push([.659*cos(angle),1.108+.659*sin(angle)])
 }
 const glass=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48)
 glass.translate(0,-1.108,0)
 const globe=name(k.mesh(glass,k.mat(on?amber:'#c9dde0',on?.41:.253, .07,.14),[0,1.108,0],lamp),'bulb')
 if(on){globe.material.emissive.set(amber);globe.material.emissiveIntensity=.65}
 const coil=range(41).map(j=>[-.231+j*.462/40,1.019+.06*sin(tau*j/8),.042*cos(tau*j/8)])
 const leads=[[-.121,.359,0],[.121,.359,0]]
 for(const i of [0,1]){
  const joint=coil[i*40]
  name(k.rod(leads[i],joint,.019,iron,lamp),'lead-'+i)
  name(k.ball(.024,brass,joint,lamp),'weld-'+i)
 }
 const filament=name(k.tube(coil,.017,k.basic(on?ivory:graphite),lamp),'filament')
 if(on)k.glow([0,1.013,0],amber,1.83,lamp)
 k.label(on?'灯亮':'灯灭',[0,1.37,0],on?amber:silver,lamp)
 for(const [i,sign] of [-1,1].entries()){
  const state=i?b:a
  const sw=name(k.group([sign*x,h,0]),'switch-'+i)
  k.bind(sw,i,1-state)
  name(k.soft([.808,.030,1.416],iron,[0,-.327,0],sw,.009),'switch-foot-'+i)
  k.soft([.852,.148,1.481],ivory,[0,-.238,0],sw)
  for(const end of [-1,1])k.cyl(.139,.14,.21,brass,[0,-.061,.548*end],sw)
  const blade=name(k.group([0,.054,.548],sw),'blade-'+i)
  blade.rotation.x=state?0:.817
  k.soft([.231,.084,1.15],brass,[0,0,-.548],blade,.034)
  k.soft([.394,.191,.413],state?turquoise:red,[0,.119,-.713],blade)
  k.label((i?'右':'左')+(state?' · 闭合':' · 断开'),[0,.189,-.713],state?aqua:red,blade)
  for(const e of [-1,1]){
   const wire=sign===-1?red:graphite
   k.rod([0,0,e*.548],[0,0,e*z],.059,wire,sw)
   const end=e===1?(sign<0?-1.08:.968):sign*.587
   k.rod([sign*x,h,e*z],[end,h,e*z],.059,wire)
   k.ball(.06,wire,[0,0,e*z],sw)
  }
 }
 if(on){
  const track=new T.CurvePath()
  const intoWorld=p=>new T.Vector3(...p).add(lamp.position)
  const path=[[-1.08,h,z],[-x,h,z],[-x,h,.548],[-x,h+.054,.548],[-x,h+.054,-.548],[-x,h,-.548],[-x,h,-z],[-.587,h,-z],[-.406,h,-z]]
  const connect=points=>{
   for(let i=1;i<points.length;i++)track.add(new T.LineCurve3(points[i-1],points[i]))
  }
  // Follow the same centreline as the metal, including all five turns.
  connect([...path.map(p=>new T.Vector3(...p)),intoWorld(leads[0]),intoWorld(coil[0])])
  const curve=filament.geometry.parameters.path.clone()
  for(const p of curve.points)p.add(lamp.position)
  track.add(curve)
  const back=path.slice(1).reverse().map(([x,y,z])=>new T.Vector3(-x,y,z))
  connect([intoWorld(coil.at(-1)),intoWorld(leads[1]),...back,new T.Vector3(.968,h,z)])
  for(const j of range(8)){
   const dot=name(signal(k,path[0],amber,.076),'pulse')
   k.tick(t=>dot.position.copy(track.getPoint((j/8+t)%1)))
  }
 }else{
  for(const i of [0,1])if(!(i?b:a)){
   const cue=k.ring(.21,.026,red,[(i?x:-x),h+.065,-.548])
   k.tick(t=>cue.scale.setScalar(1+.183*sin(t*tau*2)))
  }
 }
}

function watershed(k,[a,b],s){
 k.view([.211,-.207,.089,.02][s],[.336,.259,.318,.19][s],.97)
 const bottom=-1.29,w=3.46,d=2.29,unit=.024,capacity=100*unit
 k.soft([7.14,.251,2.854],graphite,[0,bottom-.152,0])
 k.soft([6.97,.094,2.715],iron,[0,bottom-.054,0])
 const glass=k.mat('#89d9df',.164)
 for(const sign of [-1,1]){
  k.box([w,capacity,.046],glass,[0,bottom+capacity*.5,sign*d/2])
  k.box([.046,capacity,d],glass,[sign*w/2,bottom+capacity*.5,0])
  k.box([w+.11,.065,.088],iron,[0,bottom+capacity,sign*d*.5])
  k.box([.088,.065,d+.098],iron,[sign*w*.5,bottom+capacity,0])
  for(const j of [-1,1])k.box([.078,capacity,.078],graphite,[sign*w/2,bottom+capacity/2,j*d/2])
 }
 for(const i of range(11))k.box([i===5?.591:.253,.023,.056],i===5?amber:iron,[1.237,bottom+.24*i,d/2+.042])
 const water=name(k.box([w,1,d],k.mat('#12b4ac',.75,.27,.26)),'water')
 const label=k.label('50 m³',[-1,bottom,1],aqua)
 k.tick(t=>{
  const q=50+t*(storage(a,b)-50)
  water.scale.y=q*unit;water.position.y=bottom+q*unit/2
  label.text='池中 '+round(q)+' m³';label.anchor.position.y=bottom+q*unit
 })
 for(const i of [0,1]){
  const sign=i?1:-1,c=i?brass:jade,h=i?-.962:.922,v=i?b:a
  const valve=name(k.group([sign*2.598,h,0]),'valve-'+i)
  k.bind(valve,i,next(v,10,40,10))
  k.rod([sign*1.729,h,0],[sign*3.472,h,0],.189,iron)
  k.cyl(.066,.066,.474,graphite,[0,.356,0],valve)
  k.ring(.336,.068,c,[0,.566,0],valve)
  for(const j of [0,1])k.box([.65,.079,.081],c,[0,.566,0],valve).rotation.y=j*PI/2
  k.ball(.267,c,[0,0,0],valve)
  k.label((i?'出水 ':'入水 ')+v+' m³',[0,.541,0],i?amber:aqua,valve)
  k.arrow([-.639,0,.268],[.639,0,.268],i?amber:turquoise,.055,valve)
  for(const j of range(v/10)){
   const dot=signal(k,[0,0,.268],ivory,.064,valve)
   k.tick(t=>dot.position.x=-.569+1.083*((t*2+j*10/v)%1))
  }
 }
 const stream=k.cyl(.042+.002*a,.066+.002*a,1,k.mat(turquoise,.74),[-1.619,0,0])
 k.rod([-1.743,.922,0],[-1.622,.922,0],.154,iron)
 k.tick(t=>{
  const height=bottom+unit*(50+t*(a-b))
  stream.scale.y=.925-height;stream.position.y=(height+.925)/2
 })
}

function echo(k,[d],s){
 k.view([.28,-.09,.163,.0][s],[.245,.172,.29,.116][s],1.021)
 const L=d*.029,source=-.79-L*.303,wall=source+L
 k.soft([7.218,.229,2.263],graphite,[0,-1.227,0])
 k.soft([7.131,.109,2.182],'#72a76a',[0,-1.079,0])
 const cliff=name(k.group([wall,0,0]),'wall')
 k.bind(cliff,0,next(d,34,170,34))
 for(const i of range(5)){
  const h=[1.417,2.307,2.709,2.381,1.811][i]
  k.soft([.785,h,.409],i%2?copper:'#a77751',[.393,h/2-1.02,(i-2)*.419],cliff)
  k.soft([.806,.129,.412],'#649658',[.394,h-1.003,(i-2)*.419],cliff)
 }
 const horn=name(k.group([source,.181,0]),'horn')
 k.cyl(.067,.119,1.183,iron,[-.459,-.606,0],horn)
 k.cyl(.311,.407,.086,graphite,[-.448,-1.145,0],horn)
 k.rod([-.89,0,0],[-.426,0,0],.221,jade,horn)
 k.cyl(.462,.167,.588,brass,[-.294,0,0],horn).rotation.z=-PI/2
 k.rod([-.019,0,0],[0,0,0],.375,graphite,horn)
 k.rod([source,-.764,0],[wall,-.764,0],.018,iron)
 for(const x of [source,wall])k.rod([x,-.648,0],[x,-.881,0],.024,iron)
 k.label(d+' m',[(source+wall)/2,-.764,0],ivory)
 k.label('岩壁 · 点击移动',[.142,1.338,.052],amber,cliff)
 k.label('往返 '+echoTime(d)+' s',[-.279,.334,.029],aqua,horn)
 const packet=name(k.group(),'packet')
 for(const j of range(3)){
  const ring=k.ring(.163+.103*j,.022,turquoise,[0,0,0],packet)
  ring.rotation.set(0,PI/2,0)
 }
 signal(k,[0,0,0],amber,.072,packet)
 k.tick(t=>{
  packet.position.set(source+L*(1-Math.abs(2*t-1)),.181,0)
  packet.scale.setScalar(.891+.091*cos(tau*4*t))
 })
}


function pinhole(k,[a,b],s){
 k.view([-.333,-.306,-.436,-.414][s],[.196,.136,.294,.108][s],1.012)
 // Use the same scale on all axes. The object and image are in parallel
 // planes; rays are drawn as single, unbroken straight segments.
 const unit=6.032/(a+b),hole=(a-b)*unit/2,H=8*unit,h=imageHeight(a,b)*unit
 const object=-3.016,screen=3.016
 k.soft([6.953,.217,1.126],graphite,[0,-1.416,0])
 for(const z of [-.471,.471])k.rod([-3.328,-1.271,z],[3.328,-1.271,z],.05,iron)
 for(const x of [object,hole,screen])k.soft([.392,.176,1.214],jade,[x,-1.188,0])
 const plate=new T.Shape()
 plate.moveTo(-.869,-1.143);plate.lineTo(.869,-1.143);plate.lineTo(.869,1.143);plate.lineTo(-.869,1.143);plate.closePath()
 const opening=new T.Path()
 opening.absarc(0,0,.071,0,tau,true);plate.holes.push(opening)
 const mask=name(k.mesh(new T.ExtrudeGeometry(plate,{depth:.054,bevelEnabled:false}),graphite,[hole-.027,0,0]),'aperture')
 mask.rotation.y=PI/2
 for(const side of [-1,1])ring(k,.088,.019,brass,[hole+.032*side,0,0]).rotation.y=PI/2
 const pane=name(k.group([screen,0,0]),'screen')
 k.bind(pane,1,next(b,10,40,10))
 k.box([.04,2.28,1.676],k.mat('#bce4e6',.391),[0,0,0],pane)
 for(const sign of [-1,1]){
  k.soft([.094,2.297,.082],jade,[0,0,sign*.842],pane)
  k.soft([.094,.082,1.773],jade,[0,sign*1.122,0],pane)
 }
 const g=name(k.group([object,0,0]),'object')
 k.bind(g,0,next(a,20,40,10))
 k.rod([0,-1.184,0],[0,-H/2,0],.035,iron,g)
 for(const [len,sign,parent] of [[H,1,g],[h,-1,pane]]){
  k.rod([0,-sign*len*.5,0],[0,sign*len*.168,0],len*.065,jade,parent)
  const head=k.cyl(0,len*.175,len*.332,brass,[0,sign*len*.334,0],parent)
  if(sign<0)head.rotation.z=PI
 }
 for(const j of [1,-1]){
  const from=[object,j*H/2,0],to=[screen,-j*h/2,0]
  const c=j===1?brass:turquoise
  name(k.rod(from,to,.021,k.basic(c)),'ray-'+j)
  const photon=signal(k,from,j===1?amber:aqua,.06)
  k.tick(t=>photon.position.fromArray(lerp(from,to,t)))
 }
 k.label('物高 8 cm',[object,H/2,0],amber)
 k.label('小孔',[hole,0,0],ivory)
 k.label('像高 '+(equal(h/unit)==='≈'?'约 ':'')+round(h/unit)+' cm',[screen,-h/2,0],aqua)
}

function eclipse(k,[i],s){
 k.view([-.285,-.193,-.157,-.214][s],[.113,.214,.02,.093][s],1.005)
 const {sunX,sunR,moonX,moonR,earthX,earthR}=sky,H=.446
 const line=k.group([0,H,0])
 name(signal(k,[sunX,0,0],amber,sunR,line),'sun')
 name(k.ball(moonR,iron,[moonX,0,0],line),'moon')
 // Calculate eclipse regions on the actual sphere by angular overlap.
 const globe=new T.SphereGeometry(earthR,72,56)
 const normal=globe.getAttribute('normal'),colors=[]
 for(const j of range(normal.count)){
  const nx=normal.getX(j),x=earthX+nx*earthR,y=earthR*Math.sqrt(Math.max(0,1-nx*nx))
  const bs=Math.asin(sunR/Math.hypot(x-sunX,y)),bm=Math.asin(moonR/Math.hypot(x-moonX,y))
  const diff=Math.atan2(y,x-moonX)-Math.atan2(y,x-sunX)
  const color=(sunX-earthX)*nx<earthR?'#234252':diff+bs<bm?'#121e27':diff<bs+bm?'#177a83':'#15b5a9'
  colors.push(...new T.Color(color).toArray())
 }
 globe.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 name(k.mesh(globe,new T.MeshStandardMaterial({vertexColors:true,roughness:.61}),[earthX,0,0],line),'earth')
 for(const kind of [1,-1]){
  // n is the outward unit normal at the upper tangent point on the Moon.
  // kind=+1 bounds totality. kind=-1 bounds the penumbra.
  const nx=(kind*sunR-moonR)/(moonX-sunX),ny=Math.sqrt(1-nx*nx)
  const mx=moonX+moonR*nx,my=moonR*ny
  const sx=sunX+kind*sunR*nx,sy=kind*sunR*ny
  const dot=(mx-earthX)*ny-my*nx,delta=dot*dot-((mx-earthX)**2+my**2-earthR**2)
  const length=-dot-Math.sqrt(delta),ex=mx+length*ny,ey=my-length*nx
  const volume=k.mesh(new T.CylinderGeometry(ey,my,ex-mx,48,1,true),k.mat(kind>0?graphite:'#947240',kind>0?.306:.133),[(mx+ex)/2,0,0],line)
  volume.rotation.z=-PI/2
  for(const sign of [-1,1]){
   const begin=[sx,sign*sy,0],end=[ex,sign*ey,0]
   name(k.rod(begin,end,.013,k.basic(kind===1?iron:brass),line),'boundary-'+kind+'-'+sign)
   const marker=signal(k,begin,amber,.042,line)
   k.tick(t=>marker.position.fromArray(lerp(begin,end,t)))
  }
 }
 const {kind,bs,bm,delta}=eclipseView(i)
 for(const j of [1,2,3]){
  const view=eclipseView(j),p=[view.x,.8*view.y,.6*view.y]
  const dot=name(k.ball(i===j?.106:.085,i===j?red:ivory,p,line),'observer-'+j)
  k.bind(dot,0,j)
  if(i===j)ring(k,.157,.026,k.basic(amber),p,line)
 }
 // Insets compare angular radii and centre separation, not actual distances.
 const inset=k.group([0,-1.288,.04]),scale=1.882
 k.soft([2.591,1.202,.171],graphite,[0,0,-.124],inset)
 name(disk(k,scale*bs,.044,k.basic(amber),[-scale*delta/2,0,0],inset),'sun-image')
 name(disk(k,scale*bm,.044,k.basic('#19232c'),[scale*delta/2,0,.046],inset),'moon-image')
 ring(k,scale*bm,.009,iron,[scale*delta/2,0,.071],inset)
 k.label('太阳',[sunX,sunR,0],amber,line)
 k.label('月球',[moonX,moonR,0],silver,line)
 // Anchor on the bezel so the leader never starts between the two limbs.
 k.label(i+' 号站 · '+sight[kind],[1.186,0,-.038],ivory,inset).pin=[1,0]
 k.label('地球',[earthX,.642,0],aqua,line)
}

function pendulum(k,[l],s){
 k.view([.282,.116,-.173,.01][s],[.122,.032,.1,.019][s],1.074)
 const top=1.484,unit=.029
 k.soft([5.932,.214,1.37],graphite,[0,-1.817,0])
 k.soft([5.83,.193,.348],iron,[0,top,.002])
 for(const x of [-2.654,2.654]){
  k.rod([x,-1.762,0],[x,top,0],.074,iron)
  k.cyl(.284,.356,.187,jade,[x,-1.635,0])
 }
 for(const j of [0,1]){
  const x=j?1.33:-1.33,cm=j?l:25,L=unit*cm,c=j?brass:jade
  disk(k,.158,.461,c,[x,top,0])
  const arm=name(k.group([x,top,0]),'arm-'+j)
  k.rod([0,0,0],[0,-L,0],.022,iron,arm)
  const bob=name(k.ball(.206,c,[0,-L,0],arm),'bob-'+j)
  if(j)k.bind(arm,0,next(l,25,100,25))
  ring(k,.124,.02,k.basic(j?amber:aqua),[0,0,.155],bob)
  const path=range(21).map(n=>[x+L*sin((n-10)*PI/180),top-L*cos((n-10)*PI/180),0])
  k.tube(path,.021,c)
  k.label(cm+' cm · 约 '+round(period(cm))+' s',[0,0,0],j?amber:aqua,bob)
  k.tick(t=>arm.rotation.z=-(PI/18)*cos(tau*t*period(100)/period(cm)))
 }
}


function screw(k,[p,n],s){
 k.view([.317,-.252,.085,.0][s],[.198,.313,.094,.011][s],1.014)
 const bottom=-1.457,unit=.109,lead=p*unit,h=3.034
 const identify=(o,name,note)=>{o.userData.assembly={name,note};return o}
 const shaft=identify(name(k.group([0,bottom,0]),'shaft'),'丝杆与螺纹','每转一圈，螺纹沿轴向前进一个导程。')
 // Drill the plate and the bushings independently. The thread envelope
 // reaches radius .241. The gliding guide rods have radius .087.
 function bored(outline,holes,h,y,parent){
  for(const [x,r] of holes){
   const hole=new T.Path()
   hole.absarc(x,0,r,0,tau,true)
   outline.holes.push(hole)
  }
  const geo=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false,curveSegments:24})
  geo.translate(0,0,-h/2);geo.rotateX(-PI/2)
  return k.mesh(geo,parent?jade:iron,[0,y,0],parent)
 }
 function plate(w,d,h,y,parent){
  const outline=new T.Shape(),a=w/2-.072,b=d/2-.072
  for(const [i,[x,z]] of [[a,b],[-a,b],[-a,-b],[a,-b]].entries())
   outline.absarc(x,z,.072,i*PI/2,(i+1)*PI/2)
  outline.closePath()
  return bored(outline,[[0,parent?.41:.255],[-1.236,.182],[1.236,.182]],h,y,parent)
 }
 function bushing(x,r,bore,h,m,parent){
  const points=[[bore,-h/2],[r,-h/2],[r,h/2-.012],[r-.012,h/2],[bore,h/2],[bore,-h/2]]
  return k.mesh(new T.LatheGeometry(points.map(([u,v])=>new T.Vector2(u,v)),56),m,[x,0,0],parent)
 }
 k.bind(shaft,0,next(p,2,4))
 k.soft([3.861,.289,1.899],graphite,[0,bottom-.169,0])
 k.soft([3.688,.071,1.71],iron,[0,bottom-.045,0])
 for(const x of [-1.236,1.236]){
  const rail=identify(k.group([x,bottom,0]),'导杆与限位座','两根导杆穿过滑台两侧的滑套，限制滑台跟着丝杆转动。')
  k.rod([0,0,0],[0,h,0],.087,silver,rail)
  for(const y of [.088,h-.149])bushing(0,.189,.088,.148,iron,rail).position.y=y
 }
 identify(plate(3.027,.643,.149,bottom+h-.032),'上横梁','观察中央的通孔，它为转动的丝杆留出空间。')
 k.cyl(.185,.185,h,graphite,[0,h/2,0],shaft)
 const turns=(h-.201)/lead,count=Math.ceil(turns*23)
 const points=range(count+1).map(i=>{
  const a=tau*i*turns/count
  return [.198*cos(a),.09+lead*a/tau,.198*sin(a)]
 })
 name(k.tube(points,.043,brass,shaft),'thread')
 const handle=identify(name(k.group([0,bottom+h,0]),'handle'),'手柄','手柄与丝杆同步转动。')
 k.bind(handle,1,next(n,1,5))
 k.cyl(.192,.192,.284,graphite,[0,.121,0],handle)
 k.soft([1.62,.132,.173],jade,[.006,.274,0],handle)
 signal(k,[.765,.291,0],amber,.098,handle)
 const bench=identify(name(k.group([0,bottom+.396,0]),'bench'),'升降滑台','中央螺母把旋转变成升降，模型省略内螺纹。两侧滑套沿导杆移动。')
 plate(2.932,.913,.234,0,bench)
 bushing(0,.41,.252,.316,brass,bench)
 for(const x of [-1.236,1.236])bushing(x,.182,.098,.401,graphite,bench)
 for(const i of range(n+1))k.box([.161,.027,.067],brass,[1.673,bottom+.396+i*lead,0])
 k.label(p+' mm / 圈',[0,1.307,0],amber)
 k.label('升高 '+p*n+' mm',[1.122,0,.379],aqua,bench)
 k.tick(t=>{
  shaft.rotation.y=handle.rotation.y=t*tau*n
  bench.position.y=bottom+.396+t*lead*n
 })
}

function winch(k,[r,w],s){
 k.view([-.733,-.62,-.83,-.553][s],[.149,.041,.117,.129][s],.95)
 const R=.309,L=R*r/10,H=.249
 k.soft([5.128,.186,2.279],graphite,[0,-1.764,0])
 for(const x of [-1.194,1.193]){
  k.soft([.236,1.984,.429],jade,[x,-.701,0])
  k.soft([.672,.169,1.23],iron,[x,-1.601,0])
  k.rod([x-.173,H,0],[x+.173,H,0],.242,iron)
 }
 const drum=name(k.group([0,H,0]),'drum')
 k.rod([-1.601,0,0],[1.47,0,0],.101,graphite,drum)
 k.rod([-.812,0,0],[.812,0,0],R-.029,iron,drum)
 for(const x of [-.844,.844])k.rod([x-.067,0,0],[x+.067,0,0],.399,brass,drum)
 for(const j of range(17)){
  const band=ring(k,R,.029,brass,[-.726+j*.061,0,0],drum)
  band.rotation.y=PI/2
 }
 const handle=name(k.group([-1.645,0,0],drum),'crank')
 k.bind(handle,0,next(r,20,50,10))
 k.soft([.174,.153,L+.117],brass,[0,0,L/2],handle)
 k.rod([.06,0,L],[-.592,0,L],.103,graphite,handle)
 k.rod([-.083,0,L],[-.521,0,L],.129,turquoise,handle)
 k.arrow([-.387,.039,L],[ -.387,.587,L],turquoise,.058,handle)
 const rope=name(k.cyl(.033,.033,1,copper,[.315,0,R]),'rope')
 const bucket=name(k.group([.315,-.596,R]),'bucket')
 k.bind(bucket,1,next(w,60,180,60))
 for(const sign of [-1,1])k.rod([0,0,0],[sign*.432,-.272,0],.028,iron,bucket)
 k.cyl(.435,.328,.586,brass,[0,-.568,0],bucket)
 k.cyl(.385,.398,.034,turquoise,[0,-.267,0],bucket)
 for(const h of [-.338,-.782])k.ring(h<-.5?.349:.436,.034,graphite,[0,h,0],bucket)
 k.label(r+' cm · '+effort(r/10,w)+' N',[-.376,0,L],aqua,handle)
 k.label('桶重 '+w+' N',[0,-.556,0],amber,bucket)
 k.label('卷筒半径 10 cm',[.842,H+.309,0],silver)
 k.tick(t=>{
  const angle=t*PI/2
  drum.rotation.x=-angle
  bucket.position.y=-.596+angle*R
  rope.scale.y=H-bucket.position.y
  rope.position.y=(H+bucket.position.y)/2
 })
}

function braking(k,[v,f],s){
 k.view([.327,-.262,.14,.019][s],[.38,.261,.417,.206][s],1.057)
 const d=stopDistance(v,f),origin=-2.703,unit=1.344,end=origin+d*unit
 const track=name(k.group(),'track')
 k.bind(track,1,next(f,2,5))
 k.soft([6.937,.271,2.217],graphite,[0,-.717,0],track)
 k.soft([6.736,.103,1.869],k.mat('#8e725d',1,.049,.778),[0,-.544,0],track)
 for(const i of range(41)){
  const x=origin+i*unit/10
  k.box([.021,.021,i%10?.128:.289],ivory,[x,-.483,.726],track)
  if(i%10===0)number(k,i/10,[x,-.747,1.112],.153,ivory,track)
 }
 for(const x of [origin,end])k.box([.044,.019,1.707],amber,[x,-.48,0],track)
 const block=name(k.group([origin,0,0]),'block')
 k.bind(block,0,next(v,2,4))
 k.soft([.817,.694,.826],jade,[0,-.136,0],block)
 for(const sign of [-1,1])k.soft([.097,.719,.854],graphite,[sign*.215,-.132,0],block)
 k.soft([.279,.056,.449],turquoise,[0,.253,0],block)
 const arrow=name(k.arrow([0,.894,0],[1,.894,0],turquoise,.074,block),'speed')
 const resist=name(k.arrow([0,.437,0],[-.616-.124*f,.437,0],brass,.062,block),'friction')
 const label=k.label('速度 '+v+' m/s',[0,.904,0],aqua,block)
 k.label('滑动摩擦力 '+f+' N',[-.589,.45,0],amber,resist)
 k.label('停距 '+(equal(d)==='≈'?'约 ':'')+round(d)+' m',[end,-.496,.884],ivory)
 k.tick(t=>{
  // Time is normalized by m·v/F; motion stops without reversing.
  block.position.x=origin+unit*d*(2*t-t*t)
  arrow.visible=resist.visible=t<1
  arrow.scale.x=.352*v*(1-t)
  label.text=t===1?'已停下':'速度 '+round(v*(1-t))+' m/s'
 })
}
export const atelierModels={thermometer,displacement,weathercock,circuit,watershed,echo,pinhole,eclipse,pendulum,screw,winch,braking}

