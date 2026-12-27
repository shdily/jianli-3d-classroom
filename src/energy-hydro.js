import * as T from 'three'
import {workshop,deck,barrier,town,trees,scaleBar,pal as C,PI,tau,X,Y,Z,elbow} from './energy-kit.js'

// A lamp is an equivalent, divisible aggregate load only on the power side.
// Actual lit counts are integer-valued. Every side of town samples coverage.
export function buildHydro(k,a){
 const w=workshop(k)
 const {box,soft,drum,rod,torus,ball,rim,taper,group,vane,pipe,pulse,route,bind,actions}=w
 const main=group(),station=group([.13,0,.091]),jacket=group([0,0,0],station)
 const upper=group([0,0,0],station),statorLid=group([0,0,0],upper)
 upper.name='alternator';statorLid.name='upper casing';jacket.name='runner casing'
 const tail=.31,upstream=tail+.096*a.head,spinning=a.flow>0
 const coverage=a.lit/a.loads,rate=a.flow*.226
 const cliff='#647898',river='#04aebf',air='#a2f8fc'
 deck(w,main,12.63,6.27)
 soft([0,.054,0],[12.396,.11,6.025],'#87c49b',main)
 // Water slabs have a dark lower edge and bright surface highlights. Only
 // reservoir level, flow indicators and delivered work represent variables.
 function water(x,z,dx,dz,y,downstream=false){
  const g=group([x,0,z],main)
  soft([0,(y+.107)/2,0],[dx,y-.107,dz],downstream?'#09aacc':'#078cb7',g)
  soft([0,y-.068,0],[dx+.018,.137,dz+.018],river,g)
  soft([0,y-.023,0],[dx+.031,.052,dz+.031],'#24d3d3',g)
  const glints=group([0,y+.012,0],g)
  for(let i=0;i<42;i++){
   const sx=.43*Math.sin(i*3.744),sz=.438*Math.cos(i*2.353)
   const len=Math.min(.087*dx,.113+.033*(i%6))
   box([sx*dx,0,sz*dz],[len,.009,.02],i%2?air:'#a0e9ef',glints,[0,.14*Math.sin(i),0],'light')
  }
  if(!downstream){
   for(let i=0;i<3;i++)box([0,y-.159-.053*i,dz/2+.002],[dx*.954,.016,.007],i%2?C.aqua:C.sky,g)
   // Striations and suspended bubbles mark the vertical water column.
   for(let i=0;i<18;i++){
    const sy=.19+.66*(y-.114)*((i*7)%19)/18
    const sx=.396*dx*Math.cos(21.254*i)
    torus([sx,sy,dz/2+.012],.016+.006*(i%3),.0045,air,g,Z,'light',10)
   }
   for(let i=0;i<6;i++){
    const y0=y*(.365+.554*Math.sin(i*7.23)**2)
    box([-dx/2-.004,y0,.396*dz*Math.cos(9.145*i)],[.009,.018,.291],'#79d8f3',g,undefined,'light')
   }
   k.bind(g,0,a.head===40?20:40)
  }
  actions.push(t=>{glints.position.z=spinning?.04*Math.sin(1.2*t):0})
 }
 water(-4.811,-.198,2.59,4.923,upstream)
 water(.825,2.169,5.16,1.53,tail,true)
 // Dam: crest bridge, slab and downstream buttresses. The scale is tied to
 // net head. It does not imply any specific real wall height or load rating.
 const dam=group([-3.493,0,-.191],main)
 soft([0,2.207,0],[.339,4.231,5.106],cliff,dam)
 for(let i=0;i<6;i++){
  const z=-2.495+.997*i
  // Tapered triangular buttresses support the crest in the miniature.
  const p=new T.Shape()
  p.moveTo(.119,.139);p.lineTo(.98,.139);p.lineTo(.304,4.344);p.lineTo(.119,4.344);p.closePath()
  const rib=new T.ExtrudeGeometry(p,{depth:.129,bevelEnabled:false})
  w.put(rib,'#b5c6d9',[0,0,z-.065],[1,1,1],[0,0,0],dam,'matte')
  box([.555,.195,z],[1.039,.196,.208],C.silver,dam)
  if(i!==5){
   for(let j=0;j<7;j++)box([.176,.502+.543*j,z+.499],[.036,.027,.933],'#829bb5',dam)
  }
 }
 soft([.008,4.347,0],[.755,.168,5.346],C.snow,dam)
 box([.008,4.437,0],[.57,.025,5.251],C.steel,dam)
 for(let j=0;j<12;j++)box([.008,4.453,-2.363+.423*j],[.026,.011,.215],C.snow,dam)
 for(const f of [-1,1]){
  barrier(w,dam,[f*.351,4.424,-2.628],[f*.351,4.424,2.628],.243)
  soft([.008,4.601,f*2.276],[.699,.312,.482],C.snow,dam)
  box([.008,4.624,f*2.277],[.713,.12,.499],C.blue,dam)
  box([.008,4.786,f*2.277],[.779,.062,.538],C.navy,dam)
 }
 const scale=group([-.155,0,2.602],dam)
 box([0,2.333,0],[.361,4.187,.105],C.navy,scale)
 for(let j=0;j<=40;j++){
  const h=tail+j*.096
  box([j%5===0?-.016:-.076,h,.064],[j%5===0?.274:.154,j%10===0?.044:.017,.018],j%10===0?C.amber:C.snow,scale)
 }
 // Each major tick has the corresponding numerical head in metres.
 const seven=[[0,.067,.069,.012],[.035,.034,.012,.062],[.035,-.034,.012,.062],[0,-.067,.069,.012],[-.035,-.034,.012,.062],[-.035,.034,.012,.062],[0,0,.069,.012]]
 const digits=[[0,1,2,3,4,5],[1,2],[0,1,6,4,3],[0,1,2,3,6],[5,6,1,2]]
 for(let i=1;i<=4;i++){
  for(const [x,d] of [[-.06,i],[.06,0]])for(const j of digits[d]){
   const [u,v,w,h]=seven[j]
   box([x+u,tail+i*.96-.151+v,.08],[w,h,.01],C.snow,scale,undefined,'light')
  }
 }
 bind([0,upstream,.119],[.462,.107,.117],C.orange,0,a.head===40?20:40,scale)
 box([-.489,upstream,.03],[.613,.039,.058],C.lemon,scale,undefined,'light')
 for(let i=0;i<2;i++)box([-.494,upstream-.072*i,.029],[.583,.014,.026],C.snow,scale)
 // Side hills, varied tree line and broad shafts. The outlet of the pressure
 // pipe is tangent to the volute and below the minimum free water surface.
 const rock=new T.DodecahedronGeometry(1)
 for(let i=0;i<15;i++){
  const x=-2.181+i*.558,y=.245+(i%4)*.089+.28*Math.abs(Math.sin(i*1.562))
  w.put(rock,i%2?'#77b48a':'#5c9789',[x,.131,-2.395],[.715,y,.616],[0,.436*i,.07],main,'matte')
  trees(w,main,x,.125+y*.76,-2.435+Math.sin(i*.93)*.229,.723+(i%4)*.164)
 }
 for(let i=0;i<11;i++){
  const x=(i<5?-2.32:3.454)+(i<5?i:i-5)*.423,z=(i<5?-1.61:2.384)+.197*Math.sin(i*2)
  trees(w,main,x,.126,z,.539+(i%3)*.204)
 }
 // Two banks retain the shallow tailrace and frame the water outlet.
 for(const s of [-1,1]){
  soft([.823,.226,2.173+s*.813],[5.289,.312,.104],cliff,main)
  soft([.823,.396,2.173+s*.813],[5.354,.068,.133],C.snow,main)
 }
 soft([-1.804,.243,2.175],[.189,.337,1.749],C.silver,main)
 soft([3.451,.23,2.175],[.135,.307,1.716],cliff,main)
 for(let i=0;i<6;i++){
  const x=-2.419+Math.sin(i*1.438)*.195,z=1.263+i*.281
  w.put(rock,i%2?C.rock:'#a6b8b6',[x,.213,z],[.367,.249,.275],[i*.188,i*.353,0],main,'matte')
 }
 // Pressure pipe and two upstream flanges. The cross-section narrows around
 // the distributor. In the runner view the foremost casing is removed.
 const intake=elbow([[-4.859,.965,1.001],[-3.753,.965,1.001],[-2.67,.965,1.001],
  [-2.194,.965,1.001],[-1.37,1.022,1.001],[.13,1.022,1.001]],.211)
 pipe(intake,.214,'#077bbd',main,78,20)
 pulse(intake,.222,air,8,rate,main)
 for(const x of [-3.014,-2.264,-1.226,-.532]){
  const y=x<-2?.965:1.022
  rim([x,y,1.001],.267,.065,C.steel,main,X,12,.026)
  torus([x+.041,y,1.001],.215,.023,C.amber,main,X)
  if(x<-.8)soft([x,.48,1.001],[.21,.701,.426],C.silver,main)
 }
 const scroll=t=>{
  const r=.91-.322*t
  return new T.Vector3(Math.sin(t*tau)*r,1.022,Math.cos(t*tau)*r)
 }
 function volute(start,stop,parent){
  const rows=54,n=20,verts=[],faces=[]
  for(let i=0;i<=rows;i++){
   const t=start+(stop-start)*i/rows
   const p=scroll(t),r=.213-.143*t
   for(let j=0;j<n;j++){
    const y=tau*j/n,dr=r*Math.cos(y)
    verts.push(p.x+dr*Math.sin(tau*t),p.y+r*Math.sin(y),p.z+dr*Math.cos(tau*t))
    if(i<rows){
     const a=n*i+j,b=n*i+(j+1)%n
     faces.push(a,b,a+n,b,b+n,a+n)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  w.put(geo,C.blue,[0,0,0],[1,1,1],[0,0,0],parent)
 }
 volute(0,1,station)
 const path=new T.CatmullRomCurve3(Array.from({length:89},(_,i)=>scroll(i/88)))
 // Incoming streams turn inward, then leave through the draft tube.
 for(let j=0;j<8;j++){
  const t=(j+.4)/8,p=scroll(t),p2=p.clone().multiplyScalar(.61);p2.y=1.028
  rod(p,p2,.087,C.blue,station)
  const radial=new T.CatmullRomCurve3([p,p2,new T.Vector3(.193*Math.sin(t*tau+.41),.966,.193*Math.cos(t*tau+.41)),
   new T.Vector3(0,.643,0)])
  pulse(radial,.055,C.aqua,2,rate*2,station,t)
 }
 if(spinning){
  const marker=group([0,0,0],station)
  for(let i=0;i<11;i++){
   const g=group([0,0,0],marker)
   torus([0,0,0],.222,.018,C.aqua,g,Z,'light',24)
   actions.push(t=>{
    const u=(t*rate*.77+i/11)%1
    g.position.copy(path.getPoint(u))
    g.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),path.getTangent(u))
    g.scale.setScalar(1-u*.638)
   })
  }
 }
 const wheel=group([0,1.041,0],station),upperRotor=group([0,0,0],wheel)
 wheel.name='runner';upperRotor.name='generator rotor'
 // Stationary guide vanes, rotating runner blades and the common shaft.
 for(let j=0;j<20;j++){
  const b=tau*j/20
  const x=Math.sin(b),z=Math.cos(b)
  box([.553*x,1.035,.553*z],[.046,.328,.162],C.teal,z>.23?jacket:station,[0,b+.69,0])
 }
 for(const y of [.824,1.247]){
  torus([0,y,0],.538,.049,C.silver,station,Y,'metal')
  for(let j=0;j<20;j++)drum([.54*Math.sin(tau*j/20),y+.049,.54*Math.cos(tau*j/20)],.023,.032,C.steel,station,Y,6,'metal')
 }
 drum([0,0,0],.136,.439,C.steel,wheel,Y,36)
 for(let i=0;i<13;i++){
  const b=tau*i/13
  vane([.098*Math.cos(b),-.011,-.098*Math.sin(b)],.371,.231,.246,i%3?C.orange:C.amber,wheel,b)
 }
 taper([0,-.228,0],.165,.056,.175,C.steel,wheel)
 drum([0,.259,0],.107,.704,C.silver,wheel,Y,30,'metal')
 drum([0,.966,0],.107,.743,C.silver,upperRotor,Y,30,'metal')
 rim([0,.463,0],.195,.11,C.navy,wheel,Y,10,.027)
 const draft=elbow([[0,.816,0],[0,.43,0],[0,.394,.458],[0,.357,1.694]],.305)
 pipe(draft,.248,C.teal,station,64,22)
 pulse(draft,.264,air,5,rate*1.3,station)
 rim([0,.425,.977],.31,.085,C.steel,station,Z,12,.026)
 w.put(new T.CylinderGeometry(.391,.246,.515,34,1,true),C.blue,[0,.366,1.626],[1,1,1],[PI/2,0,0],station)
 drum([0,.366,1.386],.249,.021,C.navy,station,Z)
 if(spinning){
  const thickness=.156+.041*a.flow
  const stream=elbow([[0,.333,1.455],[0,.333,1.868],[0,.22,2.285]],.095)
  pipe(stream,thickness,river,station,34)
  pulse(stream,thickness*1.03,air,3,rate*2.16,station)
 }
 torus([0,.366,1.88],.396,.042,C.silver,station,Z)
 // The ring of spray grows in the direction of the downstream reach.
 if(spinning){
  for(let j=0;j<18;j++){
   const g=group([0,0,0],main)
   ball([0,0,0],[.039,.035,.08],j%2?C.aqua:C.snow,g,'light')
   actions.push(t=>{
    const u=(j*.647+t*(.47+rate))%1
    g.position.set(.13+Math.sin(7.345*j)*(.205+.168*u)+u*u*.412,tail+.027+.098*Math.sin(u*PI),1.978+.77*u)
    g.scale.setScalar(.36+Math.sin(PI*u)*.86)
   })
  }
 }
 // Four legs bridge the water turbine. The upper machine is a vertical
 // generator with an independently visible rotor, stator and winding ends.
 for(const f of [-1,1])for(const h of [-1,1]){
  const x=1.062*f,z=.691*h
  soft([x,.207,z],[.313,.199,.349],C.steel,upper)
  box([x,.953,z],[.132,1.451,.175],C.navy,upper)
  for(const q of [-1,1])box([x+.083*q,.956,z],[.039,1.451,.216],C.silver,upper)
  rod([x,1.238,z],[x*.649,1.686,z*.939],.064,C.steel,upper)
  box([x,1.737,z],[.331,.135,.319],C.silver,upper)
 }
 // Annular floor leaves a clear hole for the common vertical shaft.
 function disc(y,inside,outside,c){
  w.put(new T.RingGeometry(inside,outside,72),c,[0,y,0],[1,1,1],[-PI/2,0,0],upper)
 }
 disc(1.755,.204,1.278,C.navy)
 disc(1.81,.204,1.278,C.silver)
 w.shell([0,1.782,0],1.278,.065,.069,C.steel,upper,Y,0,tau)
 rim([0,1.812,0],.284,.116,C.blue,upper,Y,12,.032)
 for(let i=0;i<24;i++){
  const b=i*tau/24
  drum([Math.sin(b)*1.182,1.831,Math.cos(b)*1.182],.037,.049,C.steel,upper,Y,6,'metal')
 }
 drum([0,1.328,0],.492,.832,C.navy,upperRotor,Y,48)
 for(let i=0;i<12;i++){
  const b=i*tau/12
  box([.471*Math.sin(b),1.32,.471*Math.cos(b)],[.207,.691,.142],i%2?C.red:C.blue,upperRotor,[0,b,0])
 }
 for(const y of [.928,1.725])rim([0,y,0],.537,.102,C.steel,upperRotor,Y,14,.034)
 drum([0,1.84,0],.137,.21,C.amber,upperRotor,Y,32)
 torus([0,2.826,0],.378,.025,C.amber,upper)
 for(let i=0;i<18;i++){
  const b=tau*i/18,x=Math.sin(b),z=Math.cos(b)
  const g=z>.25?statorLid:upper
  box([.788*x,2.355,.788*z],[.24,.736,.265],C.steel,g,[0,b,0])
  for(const f of [-1,1])rod([.673*x+f*.061*z,1.994,.673*z-f*.061*x],[.673*x+f*.061*z,2.753,.673*z-f*.061*x],.041,C.copper,g)
  for(const y of [1.995,2.751]){
   ball([.685*x,y,.685*z],[.116,.086,.119],C.orange,g,'metal')
   for(let j=0;j<3;j++)box([(.679+j*.053)*x,y+((y>2.3)?1:-1)*.06,(.679+j*.053)*z],[.179,.096,.039],C.copper,g,[0,b,0],'metal')
  }
  box([.926*x,2.355,.926*z],[.226,.825,.066],C.teal,g,[0,b,0])
  for(const f of [-1,1])box([.968*x+f*.062*z,2.358,.968*z-f*.062*x],[.029,.706,.045],C.sky,g,[0,b,0])
 }
 for(const y of [1.928,2.845])torus([0,y,0],.911,.065,C.navy,upper,Y,'metal')
 for(let i=0;i<6;i++){
  const b=tau*i/6
  rod([.188*Math.sin(b),2.884,.188*Math.cos(b)],[.91*Math.sin(b),2.844,.91*Math.cos(b)],.052,C.silver,upper)
 }
 rim([0,2.917,0],.246,.072,C.navy,upper,Y,12,.025)
 actions.push(t=>{wheel.rotation.y=spinning?1.73*t:0})
 // Rear service crane, hoist carriage parked away from the generating shaft.
 const crane=group([.14,.122,-1.51],main)
 for(const f of [-1,1]){
  const x=1.65*f
  soft([x,.163,0],[.463,.271,.582],C.steel,crane)
  box([x,1.763,0],[.114,3.194,.131],C.amber,crane)
  for(const h of [-1,1]){
   box([x,1.812,h*.093],[.173,3.205,.038],C.orange,crane)
   rod([x,.912,h*.093],[x,.187,h*.219],.041,C.steel,crane)
   rod([x,2.867,h*.093],[x*.739,3.41,h*.093],.045,C.amber,crane)
  }
 }
 box([0,3.42,0],[3.889,.167,.241],C.amber,crane)
 for(const y of [3.323,3.529])box([0,y,0],[3.932,.038,.322],C.orange,crane)
 for(let i=0;i<8;i++)box([-1.71+i*.463,3.422,.126],[.24,.093,.023],C.steel,crane)
 soft([1.051,3.224,0],[.518,.181,.271],C.navy,crane)
 for(const x of [.983,1.117])rod([x,3.198,0],[x,2.723,0],.013,C.steel,crane)
 drum([1.052,2.702,0],.096,.115,C.orange,crane,Z,14)
 torus([1.052,2.545,0],.074,.02,C.steel,crane,Z)
 // Power pulses on an abstract link show delivery to loads, not the motion
 // of electrons. A blue/amber meter measures demand coverage independently.
 soft([4.447,.297,-.198],[3.717,.417,4.363],cliff,main)
 soft([4.447,.521,-.198],[3.676,.126,4.323],C.mint,main)
 const city=group([4.421,.589,-.254],main)
 city.scale.setScalar(1.083)
 town(w,city,coverage,{index:3,value:a.loads===2000?3500:2000})
 scaleBar(w,group([4.435,.575,0],main),0,1.729,3.089,coverage,C.lemon,C.navy)
 route([[1.011,2.226,.052],[1.899,2.226,.052],[1.899,.813,.052],[3.101,.813,.052]],.064,C.navy,main,C.lemon,spinning?2+Math.round(coverage*12):0,.237)
 soft([2.021,.249,.051],[.799,.271,.774],C.steel,main)
 soft([2.021,.55,.051],[.605,.541,.473],C.teal,main)
 bind([2.021,.578,.304],[.483,.294,.079],a.delta>=0?C.lagoon:C.orange,3,a.loads===2000?3500:2000,main)
 box([2.021,.574,.349],[.227,.046,.018],C.snow,main)
 if(a.delta>=0)box([2.021,.574,.349],[.046,.229,.018],C.snow,main)
 for(let i=0;i<5;i++)torus([1.899,1.097+i*.136,.05],.124,.039,C.silver,main)
 const tags=[
  k.label('净水头 '+a.head+' m',[-3.698,upstream+.24,2.445],'#0e5094'),
  k.label('引水管',[-1.705,1.227,.974],'#004882'),
  k.label('水轮机',[.126,1.277,.627],'#12656d'),
  k.label('发电机',[.137,2.964,.034],'#9b460b'),
  k.label('尾水',[.425,.355,2.41],'#006984'),
  k.label('亮灯 '+a.lit+' 盏',[4.387,3.17,-.286],'#2355aa')
 ]
 return w.done(index=>{
  upper.visible=upperRotor.visible=index!==2
  jacket.visible=index!==2
  statorLid.visible=index!==3
  tags.forEach(({anchor},i)=>{anchor.visible=[[0,1,2,3,4,5],[0,1],[1,2,4],[3],[5]][index]?.includes(i)??false})
 })
}
