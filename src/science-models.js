import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {earthMask} from './earth-mask.js'
import {gold,mint,ivory,peach} from './primitives.js'
import {round,equal} from './courses.js'
import {phases,daylight,bend} from './science.js'

const {PI,cos,sin,sqrt}=Math
const tau=2*PI, rad=d=>d*PI/180
const arc=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const shade='#0f3661',pale='#79fff5',yellow='#ffdf6e',slate='#121735'
const reading=x=>(equal(x)==='≈'?'≈ ':'')+round(x)
const xyz=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
function part(node,name,note){
 node.userData.assembly={name,note}
 return node
}
function dash(k,a,b,count=12,r=.01,c=ivory,parent,mark){
 const m=k.basic(c,.75)
 for(let i=0;i<count;i++){
  const line=k.rod(xyz(a,b,i/count),xyz(a,b,(i+.53)/count),r,m,parent)
  mark?.(line)
 }
}
function beacon(k,pos,color,parent,size=.085){
 const g=k.group(pos,parent)
 k.ball(size,k.basic(ivory),[0,0,0],g)
 k.glow([0,0,0],color,size*8,g)
 return g
}
function halo(k,subject,pos,color,rad=.42,parent=k.root){
 const s=k.ring(rad,.014,k.basic(color,.9),pos,parent)
 s.userData.helper=true
 s.rotation.x=0
 k.tick(t=>s.scale.setScalar(1+.095*sin(tau*2*t)))
 return k.label(subject,pos,color,parent)
}
// Repeated microstructures share a geometry and draw call. Disposing the
// scene's geometry releases the instance matrix buffer too.
function batch(k,geometry,material,placements,parent=k.root){
 const o=new T.InstancedMesh(geometry,material,placements.length)
 const item=new T.Object3D()
 placements.forEach(([pos,size=1,rot=[0,0,0]],i)=>{
  item.position.set(...pos)
  if(typeof size==='number')item.scale.setScalar(size)
  else item.scale.set(...size)
  item.rotation.set(...rot);item.updateMatrix()
  o.setMatrixAt(i,item.matrix)
 })
 geometry.addEventListener('dispose',()=>o.dispose())
 parent.add(o)
 return o
}
const specks=(k,placements,m,parent)=>batch(k,new T.SphereGeometry(1,8,6),m,placements,parent)
const luminous=(k,color,amount=.3,metal=.36)=>{
 const m=k.mat(color,1,metal,.23)
 m.emissive.set(color);m.emissiveIntensity=amount
 return m
}
// Fresnel falloff keeps the cells' interiors legible through several layers.
// "alpha" controls the wall opacity, not density or cell composition.
function shell(color,alpha,power=.86){
 return new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color(color)},alpha:{value:alpha},power:{value:power}},
  vertexShader:`varying vec3 N,V;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;V=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec3 N,V;
   uniform vec3 tint;uniform float alpha,power;
   void main(){
    vec3 n=normalize(N),v=normalize(V);
    float edge=pow(1.-abs(dot(n,v)),1.8);
    float spec=pow(max(0.,dot(n,normalize(v+vec3(-.54,.75,.22)))),65.);
    float strip=pow(max(0.,dot(n,normalize(v+vec3(.74,.58,-.6)))),120.);
    float shine=spec*.8+strip*.54;
    vec3 rgb=mix(tint*(.41+power*edge),vec3(.93,1.,1.),min(1.,shine+.24*edge));
    gl_FragColor=vec4(rgb,clamp(alpha*(.53+.33*power)+edge*power*.7+shine*.53,0.,1.));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:false,side:T.FrontSide
 })
}
const terrainNoise=`
 float hash(vec3 v){v=fract(v*vec3(.1031,.11369,.13787));v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);}
 float noise(vec3 p){
  vec3 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  vec2 q=mix(vec2(hash(i),hash(i+vec3(0,0,1))),vec2(hash(i+vec3(1,0,0)),hash(i+vec3(1,0,1))),u.x);
  vec2 r=mix(vec2(hash(i+vec3(0,1,0)),hash(i+vec3(0,1,1))),vec2(hash(i+vec3(1,1,0)),hash(i+vec3(1,1,1))),u.x);
  vec2 a=mix(q,r,u.y);return mix(a.x,a.y,u.z);
 }
 float fbm(vec3 p){return .52*noise(p)+.28*noise(2.11*p)+.14*noise(4.06*p)+.06*noise(8.13*p);}
 float lunar(vec3 n){
  float grain=fbm(n*7.+6.)+.18*noise(n*54.);
  float maria=smoothstep(.41,.59,grain);
  float crater=.0;
  for(int j=0;j<2;j++){
   vec2 uv=n.xy*(j==0?5.:16.)+2.2;
   vec2 f=fract(uv)-.5;
   float h=hash(vec3(floor(uv),2.));
   float d=length(f+.2*vec2(h-.5,fract(h*7.)-.5))-(.08+.23*h);
   crater+=step(.59,h)*(.3*exp(-1000.*d*d)-.19*(1.-smoothstep(-.03,.0,d)));
  }
  return clamp(.34+.48*maria+.43*(grain-.46)+crater,.23,1.);
 }
`
// Earth is a reference globe with a procedural cloud field, not a map.
// Sunlight is evaluated against the model normal so the terminator stays
// perpendicular to the arrows through every camera move.
function sphere(k,r,pos,sun,day,night,grid=false,geometry){
 const m=new T.ShaderMaterial({
  uniforms:{lightDir:{value:new T.Vector3(...sun)},day:{value:new T.Color(day)},night:{value:new T.Color(night)}},
  vertexShader:`varying vec3 localN,N,V;
   varying vec2 surface;
   void main(){surface=uv;vec4 mv=modelViewMatrix*vec4(position,1.);localN=normal;N=normalMatrix*normal;V=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:terrainNoise+`
   varying vec3 localN,N,V;
   varying vec2 surface;
   uniform sampler2D continents;
   uniform vec3 day,night,lightDir;
   void main(){
    vec3 n=normalize(localN);
    float sun=dot(n,lightDir),lit=smoothstep(-.007,.007,sun);
    float rim=1.-max(0.,dot(normalize(N),normalize(V)));
    vec3 rgb;
    `+(grid?`
     vec3 uv=n*vec3(4.,7.5,4.);
     float flow=fbm(uv*.85);
     float cloud=smoothstep(.54,.78,fbm(uv*2.+vec3(2.*flow,flow*2.5,flow)));
     float glow=exp(-12.*abs(sun));
     float land=texture2D(continents,surface+vec2(.5,0.)).r;
     vec3 water=mix(vec3(.006,.054,.43),day,smoothstep(.32,.94,flow)*.48);
     vec3 terrain=mix(vec3(.024,.27,.12),vec3(.57,.44,.19),smoothstep(.25,.75,flow));
     vec3 ground=mix(water,terrain,land);
     ground=mix(ground,vec3(.82,.94,1.),smoothstep(.9,.99,abs(n.y)));
     vec3 bright=mix(ground,vec3(.86,.95,1.),cloud*.69)*(.39+.61*max(sun,0.));
     rgb=mix(night*(.6+cloud+land*.34),bright,lit);
     rgb+=glow*vec3(.25,.084,.052)+pow(rim,2.1)*vec3(.07,.42,.91);
    `:`
     rgb=mix(night,day*(.45+.55*max(sun,0.)),lit)*lunar(n)+vec3(.07,.09,.14)*rim*rim;
    `)+`
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
   }`
 })
 if(grid){
  m.map=earthMask(k.root)
  m.uniforms.continents={value:m.map}
 }
 const body=k.mesh(geometry??new T.SphereGeometry(r,64,48),m,pos)
 if(geometry)body.scale.setScalar(r/geometry.parameters.radius)
 if(grid){
  const lines=k.basic('#73deff',.35)
  for(let i=-2;i<=2;i++){
   const a=i*PI/6
   k.ring((r+.005)*cos(a),.005,i?lines:k.basic(pale,.8),[0,(r+.005)*sin(a),0],body)
  }
  // Only the concentric meridians have the same translucent sort centre.
  const meridians=Array.from({length:6},(_,i)=>[[0,0,0],1,[0,i*PI/6,0]])
  batch(k,k.meridianGeometry??new T.TorusGeometry(r+.006,.005,10,112),lines,meridians,body)
  k.ball(r*1.016,shell('#1d90ff',.016,.88),[0,0,0],body)
 }
 return body
}
// At both lesson scales the innermost chord clears the surface and the
// outermost wire fits under the atmosphere, including between its vertices.
function lessonGlobe(k,r,pos,sun,day,night){
 const gridR=r*1.006,stroke=r*.0037
 const equator=new T.TorusGeometry(gridR,stroke,8,96)
 const circles=new Map([[r+.005,equator]])
 const grid={...k,meridianGeometry:equator,
  ring:(radius,t,m,[,y],parent)=>{
   const scale=gridR/Math.hypot(radius,y)
   if(!circles.has(radius))circles.set(radius,new T.TorusGeometry(radius*scale,stroke,8,96))
   const line=k.mesh(circles.get(radius),m,[0,y*scale,0],parent)
   line.rotation.x=-PI/2
   return line
  },
  ball:(radius,m,p,parent)=>k.mesh(new T.SphereGeometry(radius,48,32),m,p,parent)
 }
 return sphere(grid,r,pos,sun,day,night,true)
}
function earth(k,[hour],step){
 const center=[-.54,0,0],radius=1.58
 // The graticule and procedural cloud texture rotate as a single body.
 // The light and terminator belong to the stationary Sun frame. Transform
 // illumination into body coordinates to keep the same geographic marker.
 const y=hour/24*tau-PI
 const globe=k.group(center)
 const body=lessonGlobe(k,radius,center,[cos(y),0,sin(y)],'#35c6c8','#112043')
 body.rotation.y=y
 body.name='earth-surface'
 part(body,'地表与经纬网','经纬网随地球一起转动。沿着赤道找同一个地点，看它怎样从亮面转到暗面。')
 k.bind?.(body,0,(hour+1)%24)
 k.view([.32,.08,.0,.17][step],[.23,.18,1.09,.45][step],1.06)
 const border=k.ring(1.63,step===1?.018:.012,k.basic(yellow),[0,0,0],globe)
 border.rotation.set(0,PI/2,0)
 border.name='earth-terminator'
 part(border,'晨昏线','太阳光平行入射时，这条分界圈所在平面垂直于光线。')
 part(k.rod([0,-1.86,0],[0,1.84,0],.024,gold,globe),'自转轴','保持太阳照射方向不变，地球绕这根假想轴自西向东转动。')
 part(k.ball(.069,mint,[0,1.86,0],globe),'北极方向','这个小球标出地轴的北端。从北极上空向下看，地球逆时针自转。')
 // Put the moving arrow on a southern parallel, clear of the equatorial pin.
 const track=a=>[1.98*cos(a),-.59,-1.98*sin(a)]
 const start=-2.93,end=-1.06
 const trace=arc(32,t=>track(start+(end-start)*t))
 const eastward=node=>part(node,'自转方向','箭头和沿弧线移动的小点表示地球自西向东转。跟着这个方向找下一小时的位置。')
 eastward(k.tube(trace,.018,k.basic(yellow),globe))
 const turn=eastward(beacon(k,trace[0],gold,globe,.042))
 k.tick(t=>turn.position.set(...track(start+(end-start-.05)*t)))
 const tangent=new T.Vector3(-sin(end),0,-cos(end))
 const head=eastward(k.cyl(0,.098,.245,gold,trace.at(-1),globe))
 head.position.addScaledVector(tangent,.245/2)
 head.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tangent)
 const sunlight=node=>part(node,'太阳光','光线从同一侧平行射来，受光的一面是昼半球。')
 for(const j of [-1,0,1]){
  const a=[3.32,j*.88,0],b=[j?1:1.52,j*.88,0]
  sunlight(k.arrow(a,b,k.basic(yellow),.02))
  const pulse=sunlight(beacon(k,a,gold,k.root,.038))
  k.tick(t=>pulse.position.x=a[0]+(b[0]-a[0])*(t*2%1))
 }
 const pin=1.75,tip=1.94,dotR=.086
 const marker=[pin*cos(y),0,-pin*sin(y)]
 const observation=node=>part(node,'地面观测点','金色标记在赤道上，转到背面时还能看到空心圈。这里的当地太阳时为 '+hour+' 时，正值'+daylight(hour)+'。')
 const dot=observation(k.ball(dotR,k.basic('#ffb513'),[pin,0,0],body))
 dot.name='earth-marker'
 k.glow([0,0,0],gold,.8,dot)
 // Keep a hollow locator visible when the chosen meridian is on the far
 // side. The solid dot still disappears behind the globe.
 const locator=k.mesh(new T.CircleGeometry(dotR,40),new T.ShaderMaterial({
  vertexShader:`varying vec2 u;void main(){u=uv*2.-1.;vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);gl_Position=projectionMatrix*(origin+vec4(position,0.));}`,
  fragmentShader:`varying vec2 u;void main(){if(length(u)<.78) discard; gl_FragColor=vec4(1.,.8,.27,.85);}`,
  depthTest:false,depthWrite:false,transparent:true
 }),marker,globe)
 locator.renderOrder=3
 observation(locator)
 // At sunrise and sunset the pin seats on the terminator itself.
 const base=hour===6||hour===18?1.63+border.geometry.parameters.tube:radius*1.016
 const top=marker.map(x=>x*tip/pin)
 observation(k.rod(marker.map(x=>x*base/pin),top,.013,gold,globe))
 k.label(hour+' 时 · '+daylight(hour),top,yellow,globe)
 if(step===0||step===3)k.label('阳光',[2.7,.88,0])
 if(step===1)k.label('晨昏线',[0,1.08,1.18],yellow,globe)
 if(step===2)k.label('自西向东',trace[25],pale,globe)
 k.label('夜半球',[-1.27,.36,.86],pale,globe)
 if(step===0||step===1)k.label('昼半球',[1.08,.47,.98],ivory,globe)
}
function moon(k,[i],step){
 const sector=tau/8,a=(i-1)*sector,R=1.55,x=-1.28
 k.view([.25,0,.03,0][step],[.84,1.04,1.47,1.38][step],1.09)
 const pos=[x+R*cos(a),0,-R*sin(a)]
 const ringR=.396,stationR=.064
 const orbit=part(k.group([x,0,0]),'月球轨道','八个站位代表月球相对地球的不同方向。')
 orbit.rotation.x=-PI/2
 // Cut both ends of each sector by chord distance. The two sectors next
 // to the selected Moon need the wider clearance of its position ring.
 const trim=d=>2*Math.asin(d/(2*R))
 const small=trim(stationR+.035),large=trim(ringR+.056)
 const rail=k.basic('#70d8ff',.84)
 const spans=(span,starts)=>batch(k,new T.TorusGeometry(R,.015,8,14,span),rail,
  starts.map(b=>[[0,0,0],1,[0,0,b]]),orbit)
 spans(sector-2*small,Array.from({length:6},(_,n)=>a+(n+1)*sector+small))
 spans(sector-small-large,[a+large,a-sector+small])
 const ticks=[]
 for(let n=3;n<=61;n++){
  const b=a+n*tau/64,d=R+(n%8?.106:.16)
  ticks.push([[x+d*cos(b),0,-d*sin(b)],[n%8?.047:.122,.012,.013],[0,b,0]])
 }
 part(batch(k,new T.BoxGeometry(),k.basic('#67a2ff',.76),ticks),'轨道刻度','长刻线和当前位置圈把轨道分成八段。每向前走一段，地球到月球的方向就转过 45°。')
 part(k.ring(ringR,.012,k.basic(yellow),pos),'当前位置圈','圆圈标出月球在轨道上的第 '+i+' 个代表位置。对照小窗，此时看到的是'+phases[i-1]+'。')
 k.glow(pos,'#ffbb55',.81)
 const pickMaterial=k.basic(ivory,0)
 pickMaterial.visible=false
 for(let n=0;n<8;n++){
  const angle=n*tau/8
  if(n!==i-1){
   const station=part(k.ball(stationR,ivory,[x+R*cos(angle),0,-R*sin(angle)]),'月相站位','沿轨道点选不同的圆点，比较月球朝向地球的一面有多少被阳光照亮。')
   k.bind?.(station,0,n+1)
   // Expand the picking target without enlarging the orbit symbols.
   const hit=k.mesh(station.geometry,pickMaterial,[0,0,0],station)
   hit.scale.setScalar(.165/stationR)
  }
 }
 const earth=part(lessonGlobe(k,.51,[x,0,0],[1,0,0],'#3bced5','#0f2740'),'地球','侧边圆盘展示地球观察者看见的月相。')
 // Local +Z faces Earth at every station. The inset and the lunar surface
 // therefore sample the same terrain under the same world-space sunlight.
 const moonBody=sphere(k,.24,pos,[sin(a),0,-cos(a)],'#ffebb5','#483e44',false,earth.geometry)
 moonBody.rotation.y=a-PI/2
 part(moonBody,'月球','太阳始终照亮约半个月球，地球观察者看到其中的比例随站位改变。')
 k.bind?.(moonBody,0,i%8+1)
 k.label('地球',[x,0,0],pale)
 k.label('月球',pos,ivory)
 if(step===1||step===2){
  const from=xyz([x,0,0],pos,.38),to=xyz([x,0,0],pos,1-(ringR+.074)/R)
  part(k.arrow(from,to,k.basic(mint),.025),'地球观测方向','从地球沿着箭头看向月球。只有朝向地球的那一面会出现在月相小窗里。')
 }
 const sunlight=node=>part(node,'太阳光','平行箭头指示阳光照来的方向。月球绕地球转动时，朝向太阳的半球始终明亮。')
 for(const j of [-1,0,1]){
  const f=[1.19,0,j*1.2],b=[j?.57:.76,0,j*1.2]
  sunlight(k.arrow(f,b,gold,.019))
  const p=sunlight(beacon(k,f,gold,k.root,.03))
  k.tick(t=>p.position.x=f[0]+(b[0]-f[0])*(t*4%1))
 }
 k.label('阳光',[1,0,-1.2],yellow)
 // Sun in the Earth observer's local tangent frame. Display as a circular
 // orthographic inset, independent of the orbit camera perspective.
 const inset=k.mesh(new T.CircleGeometry(.948,112),new T.ShaderMaterial({
  uniforms:{sun:moonBody.material.uniforms.lightDir},
  // The inspection sheet scales each part uniformly into CSS pixels.
  // Keep the scale but discard rotation so waxing stays on the right.
  vertexShader:`varying vec2 u;
   void main(){
    u=uv*2.-1.;
    vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
    float scale=isOrthographic ? length(modelViewMatrix[0].xyz) : 1.;
    gl_Position=projectionMatrix*(origin+vec4(position*scale,0.));
   }`,
  fragmentShader:terrainNoise+`varying vec2 u;uniform vec3 sun;void main(){
   vec3 n=vec3(u,sqrt(max(0.,1.-dot(u,u))));
   float s=dot(sun,n);
   vec3 c=mix(vec3(.037,.052,.116),vec3(1.,.89,.72)*(.61+.39*max(s,0.)),smoothstep(-.005,.005,s))*lunar(n);
   gl_FragColor=vec4(mix(c,vec3(1.,.71,.24),smoothstep(.953,.972,dot(u,u))),1.);
   #include <colorspace_fragment>
  }`
 }),[2.37,0,0])
 part(inset,'月相小窗','从地球看，此时是'+phases[i-1]+'。亮的部分既朝向地球，又能被阳光照到。')
 inset.userData.assembly.faceCamera=true
 k.label('地球视角 · '+phases[i-1],[2.37,0,.76],yellow)
}

function speed(k,[v,seconds],step){
 k.grounded=true
 const {box,soft,rod,cyl,group,mat,label,view,tick}=k
 const length=5.35,L=-length/2,s=.9,baseY=-.67,radius=.164,lane=.459
 view([.43,.08,-.17,.31][step],[.35,.93,.27,.28][step],1.08)
 const track=node=>part(node,'直线跑道','小车沿跑道向同一方向匀速行驶。跑道的显示比例随总路程调整。')
 track(soft([6.88,.26,1.74],mat('#0c1c45',1,.59,.23),[0,-.8,0]))
 track(soft([6.91,.05,1.77],luminous(k,'#1079f6'),[0,-.96,0]))
 const stripes=[],edge=node=>part(node,'跑道边线','两条边线都平行于小车的运动方向。数经过的秒数时，要看横跨跑道的刻线。')
 for(const z of [-.78,.78]){
  edge(rod([-3.4,-.63,z],[3.4,-.63,z],.023,k.basic('#29edff')))
  stripes.push([[0,baseY+.0085,z],[6.73,.017,.074]])
  for(let x=-3.3;x<=3.3;x+=.274)stripes.push([[x,-.688,z*1.103],[.133,.053,.051],[0,0,0]])
 }
 edge(batch(k,new T.BoxGeometry(),k.basic('#6eabff'),stripes))
 // The transverse markings are flush inserts in the two running strips.
 // Leave each insert its own interval so no two upper faces overlap.
 const lanes=[],halfMark=.014,paint=[.028,.014,1.39]
 const roadY=baseY+paint[1],deck=baseY+paint[1]/2,stud=new T.SphereGeometry(.043,16,10)
 for(let j=0;j<=seconds+1;j++){
  const x=L+j*length/seconds
  const from=j?L+(j-1)*length/seconds+halfMark:-3.365,to=j>seconds?3.365:x-halfMark
  for(const z of [-lane,lane])lanes.push([[(from+to)/2,deck,z],[to-from,paint[1],.173]])
  if(j>seconds)break
  const mark=node=>part(node,'整秒位置刻线','从 0 秒开始，每隔 1 秒画一条刻线。'+(seconds+1)+' 条刻线之间有 '+seconds+' 段，每段长 '+v+' 米。')
  mark(box(paint,j===0||j===seconds?ivory:mint,[x,deck,0]))
  mark(k.mesh(stud,j===seconds?gold:mint,[x,-.61,.76]))
 }
 track(batch(k,new T.BoxGeometry(),mat('#233963',1,.46,.32),lanes))
 const car=part(group(),'车身','匀速行驶时，经过相同的时间，车身沿直线移动的距离相同。'),wheels=[]
 const axles=[-.345,.345],metal=mat('#97bacc',1,.77,.22)
 const sill=new T.Shape([[-.585,.207],[-.585,.132],[-.52,.074],[.52,.074],[.585,.132],[.585,.207]].map(p=>new T.Vector2(...p)))
 for(const x of axles){
  const hole=new T.Path()
  hole.absarc(x,radius,.03,0,tau,true)
  sill.holes.push(hole)
  cyl(.028,.028,.805,metal,[x,radius,0],car).rotation.x=PI/2
 }
 k.mesh(new T.ExtrudeGeometry(sill,{depth:.76,bevelEnabled:false}),mat('#131e36',1,.62,.18),[0,0,-.38],car)
 const frame=[]
 for(const sign of [-1,1]){
  frame.push([[0,.056,sign*.226],[.99,.036,.057]])
  frame.push([[sign*.345,.056,0],[.073,.036,.395]])
 }
 batch(k,new T.BoxGeometry(),mat('#365276',1,.72,.25),frame,car)
 soft([1.12,.203,.79],luminous(k,'#ff4249',.12,.46),[0,.3085,0],car,.076)
 soft([.17,.019,.66],k.basic(yellow),[.389,.411,0],car)
 soft([.62,.29,.61],mat('#0477b1',1,.6,.15),[-.07,.49,0],car,.114)
 soft([.56,.052,.6],luminous(k,'#ff4f24'),[-.07,.636,0],car)
 // Side pointers keep the reference at the car centre even when its
 // nose and tail cover different second marks.
 const pointer=new T.Shape([[-.053,.19],[.053,.19],[0,.034]].map(p=>new T.Vector2(...p)))
 const pointers=new T.ExtrudeGeometry(pointer,{depth:.204,bevelEnabled:false})
 const tyre=new T.LatheGeometry([[.104,-.0565],[.143,-.0565],[.158,-.048],[radius,-.034],
  [radius,.034],[.158,.048],[.143,.0565],[.104,.0565]].map(p=>new T.Vector2(...p)),64)
 const rim=new T.TorusGeometry(.104,.013,8,48),rimLight=k.basic(pale),spokeLight=k.basic(ivory)
 const spokeGeometry=new T.BoxGeometry()
 for(const z of [-1,1]){
  k.mesh(pointers,gold,[0,0,z<0?-.584:.38],car)
  for(const x of axles){
   const w=part(group([x,radius,z*lane],car),'车轮','转过的角度乘以轮半径，等于无滑动时车前进的距离。')
   k.mesh(tyre,slate,[0,0,0],w).rotation.x=PI/2
   cyl(.104,.104,.118,shade,[0,0,z*.0025],w).rotation.x=PI/2
   k.mesh(rim,rimLight,[0,0,z*.0615],w)
   const spokes=arc(6,t=>[[.06*cos(t*tau),.06*sin(t*tau),z*.066],[.068,.014,.009],[0,0,t*tau]]).slice(0,-1)
   batch(k,spokeGeometry,spokeLight,spokes,w)
   cyl(.034,.034,.022,metal,[0,0,z*.0725],w).rotation.x=PI/2
   wheels.push(w)
  }
  box([.029,.22,.02],shade,[-.07,.495,z*.306],car)
  beacon(k,[.53,.276,z*.242],pale,car,.065)
  box([.029,.069,.17],k.basic('#ff0a50'),[-.558,.25,z*.22],car)
 }
 const trace=part(rod([0,0,0],[1,0,0],.032,k.basic(yellow)),'已行路程','从起点量到车身中心所在的位置。小车每前进一秒，这条线就增加 '+v+' 米。')
 const range=step===0?1/seconds:1
 if(step===3){
  const check=part(beacon(k,[L,.53,-s],ivory),'路程核对点','小车停在终点时，亮点沿全程移动。用 '+v*seconds+' 米除以 '+seconds+' 秒，可以核对速度。')
  tick(t=>check.position.x=L+length*t)
 }
 tick(t=>{
  const f=step===3?1:t*range
  car.position.set(L+length*f,roadY,0)
  for(const w of wheels)w.rotation.z=-length*f/radius
  trace.position.set(L+length*f/2,-.6,.644)
  trace.visible=f>0;trace.scale.y=f>0?length*f:1
 })
 part(k.arrow([L,.53,-s],[L+length*range,.53,-s],gold,.032),step===0?'一秒的路程':'全程箭头',
  step===0?'从起点到下一条刻线，小车用 1 秒走了 '+v+' 米。箭头指向前进方向。':
   '从起点到终点的箭头跨过 '+seconds+' 个时间段。每段 '+v+' 米，全程共 '+v*seconds+' 米。')
 label(v+' m/s',[0,.68,0],yellow,car)
 label('0 m',[L,-.61,.68],ivory)
 label(step===0?v+' m':v*seconds+' m',[L+length*range,.53,-s],pale)
}

// The two beam ends share one rim at the interface. At a mirror it folds
// upwards along the bisector. Only the last short section changes shape.
function opticalBeam(k,a,b,width,material,incoming,transmit,rim=width){
 const axis=new T.Vector3(...b).sub(new T.Vector3(...a)),length=axis.length()
 const geometry=new T.CylinderGeometry(width,width,length,12,2,true)
 const beam=k.mesh(geometry,material,xyz(a,b,.5))
 beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
 const inverse=beam.quaternion.clone().invert(),sign=incoming?1:-1
 const shoulder=width*Math.max(1,Math.abs(axis.x/axis.y),transmit?0:Math.abs(axis.y/axis.x))+.002
 const p=geometry.attributes.position,v=new T.Vector3()
 const seam=rim/width
 for(let j=0;j<p.count;j++){
  if(p.getY(j)===0)p.setY(j,sign*(length/2-shoulder))
  else if(p.getY(j)*sign>0){
   const x=p.getX(j)*seam
   v.set(transmit?-x:-sign*Math.max(0,x),transmit?0:Math.max(0,-x),p.getZ(j)*seam)
   v.applyQuaternion(inverse)
   p.setXYZ(j,v.x,sign*length/2+v.y,v.z)
  }
 }
 return beam
}

function optics(k,[angle],step,transmit=false){
 const {view,rod,arrow,label,mat,basic}=k
 k.grounded=true
 const i=rad(angle),r=transmit?rad(bend(angle)):i
 const y=transmit?0:-1.02,o=[0,y,0],height=transmit?1.81:2.55
 const markZ=-.116,scaleZ=-.17
 const rayLength=Math.min(height/cos(i),2.98/sin(i))
 const a=[-rayLength*sin(i),y+rayLength*cos(i),0]
 const b=transmit?[1.78*Math.tan(r),y-1.78,0]:[-a[0],a[1],0]
 view([-.25,.06,.08,0][step],[.28,.1,.14,.018][step],transmit?.95:1.08)
 if(transmit){
  part(k.box([6.05,1.91,1.74],shell('#008ffe',.32,.86),[0,-.955,0]),'水体','光从空气斜射入水，在界面处向法线偏折。')
  const bottom=node=>part(node,'水槽底座','底座托住水槽。沿着水中的折射光向下看，可以分清槽底和光线进入水中的位置。')
  const surface=node=>part(node,'水面边界','四条边围出空气和水的分界面。折射光从这个面上的入射点开始。')
  bottom(k.soft([6.24,.1,1.93],mat('#0a2351',1,.66,.18),[0,-1.96,0],k.root,.032))
  const lip=mat('#7dd3ff',.4,.1,.17)
  const X=3.056,Z=.901,post=.024,cap=.029
  for(const x of [-X,X])for(const z of [-Z,Z]){
   bottom(k.box([2*post,1.91-.026,2*post],lip,[x,-.968,z]))
   surface(k.box([2*cap,.052,2*cap],mint,[x,0,z]))
  }
  for(const z of [-Z,Z]){
   bottom(rod([post-X,-1.891,z],[X-post,-1.891,z],.019,basic('#0085ff')))
   surface(rod([cap-X,0,z],[X-cap,0,z],.017,mint))
  }
  for(const x of [-X,X])surface(rod([x,0,cap-Z],[x,0,Z-cap],.017,mint))
  if(step===2){
   const l=Math.min(1.78/cos(i),2.96/sin(i))
   const projected=d=>[d*sin(i),-d*cos(i),-.152]
   dash(k,projected(.07),projected(l),12,.01,gold,k.root,
    node=>part(node,'入射光延长线','虚线沿入射光的原方向延伸。比较两条线，水中实际的折射光更靠近法线。'))
  }
 }else{
  const mount=node=>part(node,'镜座与边框','镜座固定平面镜，边框沿着镜面延伸。读入射角和反射角时，都要从法线量起。')
  mount(k.soft([6.24,.19,1.72],shade,[0,y-.169,0],k.root,.025))
  part(k.box([6.07,.074,1.55],mat('#c0eefa',1,.76,.14),[0,y-.037,0]),'平面镜','镜面垂直于法线。入射光与反射光位于法线两侧。')
  for(const z of [-.802,.802])mount(rod([-3.085,y-.047,z],[3.085,y-.047,z],.027,gold))
  // Side retainers sit below the optical plane, even at grazing incidence.
  for(const x of [-3.06,3.06])mount(k.box([.05,.068,1.55],shade,[x,y-.04,0]))
  for(const x of [-2.74,2.74])for(const z of [-.6,.6]){
   mount(rod([x,y-.264,z],[x,y-.284,z],.109,slate))
   mount(rod([x,y-.284,z],[x,y-.303,z],.114,gold))
   mount(rod([x,y-.303,z],[x,y-.339,z],.109,slate))
  }
 }
 const plane=transmit?'水面':'镜面'
 // Keep the markings behind the moving bead. A dash straddles the start
 // of each angle arc on both halves of the protractor.
 const dashes=[]
 for(let j=0;j<(transmit?10:15);j++){
  const d=j*.19+.05
  dashes.push([[0,y+d,markZ],[.014,.1,.014]])
  if(transmit)dashes.push([[0,y-d,markZ],[.014,.1,.014]])
 }
 part(batch(k,new T.CylinderGeometry(1,1,1,12),basic(ivory,.75),dashes),
  '法线','过入射点作一条垂直于'+plane+'的直线。用它作为量角的起始方向。')
 const ticks=[],scale=node=>part(node,'角度刻度','从法线开始数，每小格是 5°。')
 for(const dir of transmit?[1,-1]:[1]){
  const f=t=>[1.43*sin(t),y+dir*1.43*cos(t),scaleZ]
  if(dir>0)scale(k.mesh(new T.TorusGeometry(1.43,.008,6,transmit?144:72,transmit?tau:PI),basic('#8cccff',.56),[0,y,scaleZ]))
  for(let j=-17;j<=17;j++)ticks.push([f(rad(5*j)),[.009,j%3?.06:.138,.014],[0,0,-dir*rad(5*j)]])
 }
 scale(batch(k,new T.BoxGeometry(),basic('#abe2ff',.95),ticks))
 const incoming=node=>part(node,'入射光','从光源到达界面。入射角从法线量起，本次为 '+angle+'°。')
 const outgoing=node=>part(node,transmit?'折射光':'反射光',transmit?'从空气进入水中，折射角约为 '+round(bend(angle))+'°。':'与法线的夹角等于入射角，为 '+angle+'°。')
 incoming(opticalBeam(k,a,o,.062,basic('#ffa11c',.164),true,transmit))
 outgoing(opticalBeam(k,o,b,.062,basic('#11fff6',.133),false,transmit))
 incoming(opticalBeam(k,a,o,.024,basic(yellow),true,transmit))
 outgoing(opticalBeam(k,o,b,.025,basic(pale,step<2?.68:1),false,transmit,.024))
 const outLength=Math.hypot(b[0],b[1]-y)
 incoming(arrow(xyz(o,a,1.3/rayLength),xyz(o,a,.95/rayLength),basic(yellow),.034))
 outgoing(arrow(xyz(o,b,.95/outLength),xyz(o,b,1.3/outLength),basic(pale),.034))
 if(step>=1)part(k.tube(arc(32,t=>[-.79*sin(t*i),y+.79*cos(t*i),markZ]),.023,gold),
  '入射角','从法线转向入射光，弧线标出的角是 '+angle+'°。入射光与'+plane+'的夹角则为 '+(90-angle)+'°。')
 if(step>=2)part(k.tube(arc(32,t=>[.79*sin(t*r),y+(transmit?-.79:.79)*cos(t*r),markZ]),.023,mint),
  transmit?'折射角':'反射角',transmit?'从水下的法线量到折射光，这段弧对应的角比入射角小。':'两段弧的半径相同、长度相等。入射光与反射光的夹角为 '+2*angle+'°。')
 if(step===0)for(const [a,b] of [[[0,y+.22,markZ],[.22,y+.22,markZ]],[[.22,y+.22,markZ],[.22,y,markZ]]])
  part(rod(a,b,.012,ivory),'直角标记','小方角标出法线与'+plane+'成 90°。改变入射光方向，这个直角仍然不变。')
 let lower
 function spot(pos,color,radius,moving=false){
  if(transmit)return beacon(k,pos,color,k.root,radius)
  const g=k.group(pos),m=basic(ivory)
  k.mesh(new T.SphereGeometry(radius,32,11,0,tau,0,PI/2),m,[0,0,0],g)
  if(moving)lower=k.mesh(new T.SphereGeometry(radius,32,11,0,tau,PI/2,PI/2),m,[0,0,0],g)
  k.glow([0,0,0],color,radius*8,g)
  return g
 }
 part(spot(o,yellow,.066),'入射点','入射光和'+plane+'相交在这里。法线通过这一点，量角时也以此为顶点。')
 const pt=part(spot(a,ivory,.085,true),'光路示踪点','亮点沿入射光到达'+plane+'后，再沿'+(transmit?'折射光进入水中':'反射光离开镜面')+'。移动快慢只为方便观察。')
 k.tick(t=>{
  const u=t*2%1,l=rayLength/(rayLength+outLength)
  pt.position.set(...(u<l?xyz(a,o,u/l):xyz(o,b,(u-l)/(1-l))))
  if(lower)lower.scale.y=Math.min(1,Math.max(0,pt.position.y-y)/.085)
 })
 label(step===0?'入射光':angle+'°',xyz(o,a,Math.max(.74,1.61/rayLength)),yellow)
 label(step<2?transmit?'折射光':'反射光':transmit?'≈ '+round(bend(angle))+'°':angle+'°',xyz(o,b,Math.max(.74,1.61/outLength)),pale)
 label('法线',[0,1.8,0],ivory)
 if(step===0)label(transmit?'水面':'平面镜',[-2.24,y,.73],ivory)
}

function lever(k,[a,b],step){
 k.grounded=true
 const {soft,cyl,rod,ball,label,view}=k
 view([.32,.13,-.13,0][step],[.24,.13,.17,.03][step],1.09)
 const stand=part(k.group(),'支架与底座','前后两侧的三角支架把支点固定在同一高度。')
 const beam=part(k.group(),'带刻度横杆','横杆的每大格代表 10 cm。竖直力的力臂沿水平方向从转轴量起。')
 const axle=part(k.group(),'支点转轴','水平杆可绕轴转动。左右两侧的力矩大小相同、方向相反时，横杆保持平衡。')
 const steel=k.mat('#94abc9',1,.74,.23),blue=k.mat('#1335a0',1,.63,.21)
 for(const side of [-1,1])soft([2.31,.0725,1.3],blue,[0,-1.55+side*.05375,0],stand,.027)
 soft([2.27,.035,1.32],k.basic('#00ceff'),[0,-1.55,0],stand,.014)
 soft([2.12,.083,1.2],gold,[0,-1.42,0],stand)
 const pucks=[],feet=[]
 const annulus=(outer,inner,depth)=>{
  const shape=new T.Shape(),hole=new T.Path()
  shape.absarc(0,0,outer,0,tau)
  hole.absarc(0,0,inner,0,tau,true)
  shape.holes.push(hole)
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:20})
 }
 const bearing=annulus(.204,.113,.226)
 for(const z of [-.41,.41]){
  // The A-frame ends in the outside of each bearing, clear of the shaft.
  k.mesh(bearing,blue,[0,.36,z-.113],stand)
  for(const x of [-.72,.72]){
   const start=[x,-1.34,z],end=[0,.36,z]
   rod(start,xyz(end,start,.19/Math.hypot(x,1.7)),.069,shade,stand)
   pucks.push([[x,-1.3545,z]])
   feet.push([[x,-1.661,z]])
  }
  rod([-.39,-.57,z],[.39,-.57,z],.034,gold,stand)
 }
 batch(k,new T.CylinderGeometry(.099,.119,.048,24),steel,pucks,stand)
 batch(k,new T.CylinderGeometry(.125,.113,.042,24),k.mat(slate),feet,stand)
 // Bore the beam around its shaft. Scale marks and retainers face both sides.
 const profile=new T.Shape([[-3.225,-.145],[3.225,-.145],[3.225,.145],[-3.225,.145]].map(p=>new T.Vector2(...p)))
 const bore=new T.Path();bore.absarc(0,0,.124,0,tau,true);profile.holes.push(bore)
 k.mesh(new T.ExtrudeGeometry(profile,{depth:.42,bevelEnabled:false,curveSegments:20}),k.mat('#164ea9',1,.65,.19),[0,.36,-.21],beam)
 k.mesh(annulus(.124,.112,.454),steel,[0,.36,-.227],beam)
 rod([-3.17,.52,0],[3.17,.52,0],.015,gold,beam)
 cyl(.11,.11,1.08,gold,[0,.36,0],axle).rotation.x=PI/2
 const marks=[],bolts=[],rim=new T.TorusGeometry(.199,.015,8,48),cyan=k.basic('#15d7ff')
 // Cut the datum stripe around the projecting bush on both faces. Its
 // inner edges follow the bore with .002 nominal radial clearance.
 const relief=.126,lo=.24,hi=.262
 const stripe=new T.ExtrudeGeometry([-1,1].map(sign=>{
  const edge=arc(12,t=>{
   const y=lo+(hi-lo)*t
   return new T.Vector2(sign*sqrt(relief**2-(y-.36)**2),y)
  })
  return new T.Shape([...edge,new T.Vector2(sign*3.13,hi),new T.Vector2(sign*3.13,lo)])
 }),{depth:.006,bevelEnabled:false})
 for(const side of [-1,1]){
  const z=side*.213
  k.mesh(stripe,cyan,[0,0,z-.003],beam)
  cyl(.2,.2,.044,shade,[0,.36,side*.562],axle).rotation.x=PI/2
  k.mesh(rim,cyan,[0,.36,side*.58],axle)
  rod([0,.36,side*.584],[0,.36,side*.602],.128,slate,axle)
  for(let i=0;i<6;i++){
   const angle=tau*i/6
   bolts.push([[.16*cos(angle),.36+.16*sin(angle),side*.59],1,[PI/2,0,0]])
  }
  for(let j=-5;j<=5;j++){
   const x=.58*j
   if(j)marks.push([[x,.382,z],[.03,.236,.006]])
   if(j<5)for(let t=1;t<5;t++){
    const p=x+.116*t,low=Math.abs(p)<.12?.432:.399
    marks.push([[p,(.49+low)/2,z],[.014,.49-low,.006]])
   }
  }
 }
 batch(k,new T.BoxGeometry(),k.basic(ivory),marks,beam)
 batch(k,new T.CylinderGeometry(.013,.013,.012,6),steel,bolts,axle)
 // The curved seat touches the inside of the hanging ring at y=.631.
 // A notch clears the longitudinal brass rail so both feet sit on the beam.
 const seat=new T.Shape()
 seat.moveTo(-.091,.505)
 seat.lineTo(-.091,.54)
 seat.absarc(0,.54,.091,PI,0,true)
 for(const [x,y] of [[.091,.505],[.019,.505],[.019,.54],[-.019,.54],[-.019,.505]])seat.lineTo(x,y)
 seat.closePath()
 const shoe=new T.ExtrudeGeometry(seat,{depth:.102,bevelEnabled:false})
 const link=new T.TorusGeometry(.064,.013,12,40),band=new T.TorusGeometry(.315,.013,8,56)
 for(const [x,force,color,l] of [[-.58*a,2,gold,a],[.58*b,2*a/b,mint,b]]){
  const c=luminous(k,x<0?'#ff9914':'#00cecb',.28,.68)
  const weight=part(k.group(),x<0?'左侧挂块':'右侧挂块',x<0?'向下的力固定为 2 N，力臂为 '+10*a+' cm。':'右侧力臂为 '+10*b+' cm，挂得越远，平衡所需的力越小。')
  const hanger=k.ring(.327,.026,c,[x,.33,0],weight)
  hanger.rotation.set(0,PI/2,0);hanger.name='挂环'
  k.mesh(shoe,steel,[x-.051,0,0],weight).rotation.y=PI/2
  k.mesh(link,steel,[x,-.022,0],weight)
  rod([x,-.094,0],[x,-.4115,0],.027,ivory,weight)
  for(const y of [-.118,-.394])cyl(.042,.042,.035,steel,[x,y,0],weight)
  cyl(.13,.22,.116,c,[x,-.4695,0],weight)
  cyl(.286,.305,.305,c,[x,-.745,0],weight)
  cyl(.305,.268,.026,c,[x,-.9755,0],weight)
  const trim=k.basic(x<0?yellow:pale)
  for(const y of [-.56,-.93]){
   cyl(.313,.313,.065,shade,[x,y,0],weight)
   k.mesh(band,trim,[x,y,0],weight).rotation.x=-PI/2
  }
  part(k.arrow([x,1.52,0],[x,.748,0],color,.047),'向下的力','两箭头只给出力的方向，不按力的大小作图。')
  if(step!==3||x>0)label(l*10+' cm',[x/2,.56,0],x<0?yellow:pale)
  label(x>0&&step<3?'F₂ = ?':(x>0?'F₂ '+reading(force):'F₁ = 2')+' N',[x,-.76,.32],x<0?yellow:pale)
  if(step!==1||x<0){
   const bead=beacon(k,[0,.76,.18],color)
   bead.userData.helper=true
   k.tick(t=>bead.position.x=x*(t*2%1))
  }
 }
 if(step===3)label('支点',[0,.36,.61],ivory)
 else{
  const pivot=ball(.077,k.basic(yellow),[0,.36,.701],axle)
  k.tick(t=>pivot.scale.setScalar(1+.2*sin(tau*2*t)))
 }
}
function buoyancy(k,[rho],step){
 const {box,soft,rod,basic,mat,label,view}=k
 k.grounded=true
 const d=rho/1000,H=1.75,low=-d*H,high=low+H,center=(low+high)/2
 view([.4,.47,.52,0][step],[.29,.045,.21,.014][step],.94)
 const base=node=>part(node,'水槽底座','方块底面与槽底之间留有水。方块自由漂浮，槽底没有直接支撑它。')
 // A flat ledge supports the four feet outside the water. The inset
 // light strip fills the gap between the plates instead of crossing them.
 const plate=new RoundedBoxGeometry(5.44,.06,2.64,2,.008)
 for(const [y,h] of [[-1.837,.044],[-1.929,.072]])base(k.mesh(plate,shade,[0,y,0])).scale.y=h/.06
 // A recessed water surface follows the block footprint down to its base.
 // The displaced region remains empty when the two solids are separated.
 const water=part(k.group(),'排水后的水体','水面凹口所空出的体积等于浸入水中的体积。静止时，排开水的重力等于方块所受浮力。')
 const fluid=shell('#0c89fa',.3,.7)
 // Build just the boundary of the displaced volume. Stacking a hollow
 // prism on a box would leave two coincident faces under the water line.
 const rectangle=(x,y,z)=>[[-x,y,-z],[-x,y,z],[x,y,z],[x,y,-z]]
 const floor=rectangle(2.64,-1.815,1.245),surface=rectangle(2.64,0,1.245)
 const rim=rectangle(1.301,0,.801),bed=rectangle(1.301,low,.801)
 const points=[],quad=(a,b,c,d)=>points.push(...a,...b,...c,...a,...c,...d)
 for(const [a,b] of [[floor,surface],[surface,rim],[rim,bed]])for(let i=0;i<4;i++){
  const j=(i+1)%4
  quad(a[i],a[j],b[j],b[i])
 }
 quad(...floor.reverse());quad(...bed)
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute(points,3));shape.computeVertexNormals()
 k.mesh(shape,fluid,[0,0,0],water)
 base(soft([5.41,.034,2.61],basic('#1cd2ff'),[0,-1.876,0],k.root,.009))
 part(box([2.6,-low,1.6],luminous(k,'#09d7ca',.14,.51),[0,low/2,0]),'方块浸入部分','水线下的部分占总体积的 '+rho/10+'%。长方体截面积相同，也可直接比较高度。')
 part(box([2.6,high,1.6],luminous(k,'#ff9c0b',.19,.47),[0,high/2,0]),'方块露出部分','水线以上的部分占总体积的 '+(100-rho/10)+'%。两种颜色标记同一物体的不同区域。')
 const frame=node=>part(node,'水槽边框','四根立柱和上沿标出水槽的范围。比较浸入深度时，要以槽内的水平水线为准。')
 const post=luminous(k,'#008dff',.42),socket=mat('#84a8d5',1,.75,.16)
 // Turned foot, post, waterline connector and corner cap meet at
 // flat faces. Leave the fluid's corner clear along the full post.
 const X=2.673,Z=1.272,cap=.047,joint=.032,feet=[],joints=[],posts=[]
 const foot=new T.LatheGeometry([[0,0],[.035,0],[.038,.004],[.038,.018],[.035,.022],
  [.035,.088],[.038,.092],[.038,.101],[.032,.1075],[0,.1075]].map(p=>new T.Vector2(...p)),32)
 for(const x of [-X,X]){
  for(const z of [-Z,Z]){
   feet.push([[x,-1.815,z]])
   joints.push([[x,0,z]])
   for(const [lo,hi] of [[-1.7075,-joint],[joint,.3975]]){
    posts.push([[x,(lo+hi)/2,z],[1,hi-lo,1]])
   }
   frame(soft([2*cap,.185,2*cap],socket,[x,.49,z],k.root,.015))
  }
  frame(rod([x,.51,cap-Z],[x,.51,Z-cap],.017,ivory))
 }
 frame(batch(k,foot,socket,feet))
 frame(batch(k,new T.CylinderGeometry(.029,.029,1,12),post,posts))
 frame(batch(k,new RoundedBoxGeometry(2*joint,2*joint,2*joint,2,.0025),socket,joints))
 for(const z of [-Z,Z]){
  // Keep the front rails translucent across the calibrated face.
  frame(rod([cap-X,.51,z],[X-cap,.51,z],.016,z>0?basic(ivory,.24):ivory))
  const datum=part(k.group(),'水面基准线','前后两条线标出静止的水面。方块位于水面以下的体积就是排开水的体积。')
  const end=X-joint,segments=z>0?[[-end,-1.66,.88],[-1.66,1.66,.15],[1.66,end,.88]]:[[-end,end,.88]]
  for(const [a,b,alpha] of segments)rod([a,0,z],[b,0,z],.021,basic(pale,alpha),datum)
 }
 // The water cavity leaves .001 at the front. Apply flush, flat marks
 // within that clearance instead of embedding cylindrical bars in both solids.
 const ticks=[]
 for(let i=1;i<20;i++){
  const y=low+H*i/20,level=i===rho/50,w=level?.32:i%2?.10:.19
  ticks.push([[-1.27+w/2,y,.80035],[w,level?.038:.019,.0007]])
 }
 part(batch(k,new T.BoxGeometry(),basic(shade),ticks),'方块高度刻度',
  '方块从底到顶共 20 格，每格占总体积的 5%。最长的刻线对准水面，从底面数到这里是 '+rho/50+' 格。')
 if(step===1||step===2){
  // Uniform cross-section means center of buoyancy and gravity lie
  // along a common vertical. Leave a channel between the two display
  // arrows for the expanding ripple and view the shafts obliquely.
  const g=[0,center-.97,.884],f=[0,low*.5+.97,1.151]
  part(k.arrow([0,center,g[2]],g,peach,.031),'方块的重力','重力竖直向下。方块密度均匀，重心在整个方块的几何中心。')
  part(k.arrow([0,low*.5,f[2]],f,mint,.031),'水的浮力','浮力竖直向上，通过浸入部分的几何中心。静止漂浮时，两支等长箭头表示力的大小相等。')
  label('重力',g,peach)
  label('浮力',f,pale)
 }else{
  label('露出 '+(100-rho/10)+'%',[.62,high*.51,.8],yellow)
  label('浸入 '+(rho/10)+'%',[-.8,low*.5,.8],pale)
 }
 const level=label('水面',[2.29,0,Z],ivory)
 level.reading=[-1.3,-.94].flatMap(x=>[low,high].map(y=>new T.Vector3(x,y,.8007)))
 // Round the corners outside the block instead of clipping through them.
 const loop=new T.CurvePath()
 const corners=[[1.23,.767],[-1.23,.767],[-1.23,-.767],[1.23,-.767]]
 const outline=corners.flatMap(([x,z],i)=>arc(6,t=>new T.Vector3(x+.18*cos((i+t)*PI/2),0,z+.18*sin((i+t)*PI/2))))
 for(let i=0;i<outline.length;i++)loop.add(new T.LineCurve3(outline[i],outline[(i+1)%outline.length]))
 const ripple=k.mesh(new T.TubeGeometry(loop,128,.013,6,true),basic(pale,.5),[0,.018,0])
 ripple.userData.helper=true
 k.tick(t=>{const f=t*2%1;ripple.scale.set(1+.14*f,1,1+.105*f);ripple.material.opacity=.73*(1-f)})
}
// In external wires positive test charges go from the left (+) terminal to
// the right (−) terminal. Deliberately do not depict individual electrons.
function circuit(k,params,step,type){
 const {soft,rod,mat,basic,label,view}=k
 const parallel=type==='parallel',series=type==='series',ohm=type==='ohm'
 const [a,b]=params,U=type==='ohm'?a:6,R=type==='ohm'?b:series?a+b:a*b/(a+b)
 const top=parallel?1.31:1,bottom=-1.24,X=2.42
 view([.35,-.14,.12,.02][step],[.22,.17,.09,.05][step],1.1)
 const core=luminous(k,'#1579fd',.72,.22),insulator=shell('#3ccbff',.15,.73)
 const metal=mat('#93bff2',1,.78,.2)
 const wires=part(k.group(),'导线与绝缘层',ohm?
  '半透明的绝缘层包住蓝色线芯，防止导线相碰时意外接通。本课忽略导线的电阻，光点只指示约定电流方向。':
  '导线连接电源和电阻。模型忽略导线电阻，光点只指示约定电流方向。')
 const contacts=part(k.group(),'接线柱',parallel?'支路接在同一对节点之间，支路两端电压相等。':ohm?
  '沿回路找到四角的接线柱。每根柱子接通相邻的两段导线，途中没有分支，稳定时流过各柱的电流相等。':
  '接线柱把相邻导线连接成连续的通路。')
 const supply=part(k.group(),'直流电源','正负极间的电压为 '+U+' V。外电路的约定电流从正极流向负极。')
 // Radial profiles leave a bore through each crimp. The front shoulder
 // grips the jacket, the narrow part admits just the bare conductor.
 const sleeve=profile=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24)
 const ferrule=sleeve([[.043,-.008],[.119,-.008],[.119,.037],[.108,.052],[.108,.072],
  [.116,.078],[.116,.112],[.107,.13],[.093,.13],[.093,.082],[.043,.082],[.043,-.008]])
 const sockets=[]
 const wire=(start,end)=>{
  const length=Math.hypot(start[0]-end[0],start[1]-end[1])
  const cut=(p,q)=>{
   const post=Math.abs(p[0])===X
   const seat=post?.134:0
   if(post)sockets.push([xyz(p,q,seat/length),1,[0,0,Math.atan2(p[0]-q[0],q[1]-p[1])]])
   return [xyz(p,q,(post?.155:0)/length),xyz(p,q,(seat+.081)/length)]
  }
  const [a,c]=cut(start,end),[b,d]=cut(end,start)
  const conductor=rod(a,b,.041,core,wires)
  if(ohm)part(conductor,'导电线芯','顺着蓝色线芯看，电源两极分别接到电阻两端。忽略导线电阻时，电源电压就等于这只电阻两端的电压。')
  rod(c,d,.09,insulator,wires)
 }
 const lugs=[]
 const L=[-1.0075,bottom,0],Rterm=[1.0075,bottom,0]
 const path=[L,[-X,bottom,0],[-X,top,0],[X,top,0],[X,bottom,0],Rterm]
 // Stop each conductor at the resistor end cap. A through-wire here would
 // visually short the two terminals when inspected in the exploded view.
 const half=series?.615:.825,pin=half+.212
 for(const i of [0,1,3,4]){
  if(parallel&&(i===1||i===3)){
   const node=[path[i][0],.06,0]
   wire(path[i],node);wire(node,path[i+1])
  }else wire(path[i],path[i+1])
 }
 for(const y of parallel?[top,.06]:[top]){
  const end=series?1.09+pin:pin
  wire([-X,y,0],[-end,y,0]);wire([end,y,0],[X,y,0])
  if(series)wire([-1.09+pin,y,0],[1.09-pin,y,0])
 }
 const anchors=path.slice(1,-1)
 if(parallel)anchors.push([-X,.06,0],[X,.06,0])
 batch(k,ferrule,metal,sockets,contacts)
 const rings=[],branchRings=[],faces=[],gasket=mat(shade)
 const recess=new T.TorusGeometry(.106,.015,7,32),faceDepth=.02,lugDepth=.02
 // Seat both features on the machined face. An odd-sided torus section
 // reaches slightly less than the nominal tube radius along the post.
 recess.computeBoundingBox()
 for(const [x,y] of anchors){
  rod([x,y,-.186],[x,y,.153],.169,metal,contacts)
  for(const side of [-1,1]){
   const face=side>0?.153:.186,seat=face+faceDepth
   faces.push([[x,y,side*(face+faceDepth/2)],1,[side*PI/2,0,0]])
   const pair=y===.06?branchRings:rings
   pair.push([[x,y,side*(seat+recess.boundingBox.max.z)]])
   lugs.push([[x,y,side*(seat+lugDepth/2)],[.131,.025,lugDepth],[0,0,x<0?.62:-.62]])
  }
 }
 batch(k,new T.CylinderGeometry(.133,.133,faceDepth,12),gasket,faces,contacts)
 batch(k,recess,basic(pale),rings,contacts)
 if(parallel)batch(k,recess,basic(yellow),branchRings,contacts)
 batch(k,new T.BoxGeometry(),metal,lugs,contacts)
 // Stylised direct current source with explicit polarity.
 const readout=node=>ohm?part(node,'电压显示窗','看电源正面的数字，后面的 V 表示伏特。保持电阻不变，调高这里显示的电压，回路中的电流就会增大。'):node
 const pole=node=>ohm?part(node,'电源正负极','红色端子上有正号，蓝色端子上有负号。合拢后沿箭头看，约定电流从正极流出，经过上方的电阻，再回到负极。'):node
 soft([1.43,.83,.76],mat('#183869',1,.52,.22),[0,bottom,0],supply)
 readout(soft([1.29,.58,.099],metal,[0,bottom,.38],supply))
 readout(soft([1.225,.51,.089],mat('#02102a',1,.42,.18),[0,bottom,.401],supply))
 for(const y of [-.36,.36])rod([-.64,bottom+y,.373],[.64,bottom+y,.373],.011,basic('#38c6fc'),supply)
 const back=mat('#0b234b',1,.46,.25)
 soft([1.309,.596,.031],back,[0,bottom,-.388],supply,.014)
 const ribs=Array.from({length:7},(_,j)=>[[(j-3)*.146,bottom,-.411]])
 batch(k,new RoundedBoxGeometry(.085,.492,.027,2,.012),metal,ribs,supply)
 const screws=[],slots=[]
 for(const x of [-.579,.579])for(const y of [-.211,.211]){
  screws.push([[x,bottom+y,-.409],1,[PI/2,0,0]])
  slots.push([[x,bottom+y,-.421],[.053,.012,.008],[0,0,x>0?.55:-.55]])
 }
 batch(k,new T.CylinderGeometry(.043,.043,.021,16),metal,screws,supply)
 batch(k,new T.BoxGeometry(),back,slots,supply)
 const ends=(x,y,span)=>[-1,1].map(s=>[[x+s*span,y,0],1,[0,0,-s*PI/2]])
 pole(batch(k,ferrule,metal,ends(0,bottom,Rterm[0]),supply))
 const polarity=[]
 for(const x of [-.86,.86]){
  pole(soft([.295,.78,.73],luminous(k,x<0?'#ff264b':'#006bcf',.33),[x,bottom,0],supply))
  for(const z of [-.379,.379]){
   polarity.push([[x,bottom,z],1,[0,0,-PI/2]])
   if(x<0)polarity.push([[x,bottom,z]])
  }
 }
 // Seven-segment readout is driven by the same voltage used for I = U/R.
 const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const line={a:[0,1,1],b:[.6,.5,0],c:[.6,-.5,0],d:[0,-1,1],e:[-.6,-.5,0],f:[-.6,.5,0],g:[0,0,1]}
 const display=[]
 for(const [idx,char] of [...String(U)].entries())for(const key of digits[+char]){
  const [x,y,across]=line[key]
  const offset=(idx-(String(U).length-1)/2)*.307-.132
  display.push([[offset+.15*x,bottom+.163*y,.45],across?[.172,.027,.012]:[.026,.143,.012]])
 }
 readout(batch(k,new T.BoxGeometry(),basic(pale),display,supply))
 pole(batch(k,new T.CylinderGeometry(.024,.024,.186,12),basic(ivory),polarity,supply))
 for(const sign of [-1,1])readout(rod([.309+.084*sign,bottom+.092,.454],[.309,bottom-.1,.454],.017,basic(pale),supply))
 label(U+' V',[0,bottom,.458],yellow)
 const collar=sleeve([[.142,0],[.202,0],[.202,.044],[.178,.071],[.142,.071],[.142,0]])
 const fin=sleeve([[.228,-.0155],[.284,-.0155],[.293,-.009],[.293,.009],
  [.284,.0155],[.228,.0155],[.228,-.0155]])
 const capShape=new T.CylinderGeometry(.292,.292,.135,12)
 const bandShape=new T.CylinderGeometry(.265,.265,.032,12)
 function resistor(x,y,value,index,hot){
  const c=index===2?'#08d6bb':'#ff8315'
  const body=luminous(k,c,hot?.62:.21,.56)
  const info=series?'串联电流相等，这只电阻分得 '+reading(U*value/R)+' V。':
   parallel?'支路电压为 '+U+' V，流过这只电阻的电流为 '+reading(U/value)+' A。':
   '温度不变时，用两端的电压 '+U+' V 除以阻值 '+value+' Ω，得到电流 '+reading(U/value)+' A。保持电压不变，阻值越大，电流越小。'
  const resistor=part(k.group(),['定值电阻','电阻R₁','电阻R₂'][index]+' '+value+' Ω',info)
  const n=half
  rod([x-n+.05,y,0],[x+n-.05,y,0],.238,body,resistor)
  const terminal=node=>ohm?part(node,'电阻接头','找到电阻左右两端的金属引脚。电流从一端流入，经过电阻再从另一端流出，稳定时两端的电流大小相同。'):node
  terminal(batch(k,ferrule,metal,ends(x,y,pin),resistor))
  terminal(batch(k,collar,gasket,ends(x,y,n+.085),resistor))
  terminal(batch(k,capShape,metal,ends(x,y,n+.0175),resistor))
  batch(k,bandShape,basic(index===2?pale:yellow),ends(x,y,n-.068),resistor)
  for(const dir of [-1,1]){
   terminal(rod([x+dir*(n+.085),y,0],[x+dir*pin,y,0],.14,metal,resistor))
  }
  // Fins rather than decorative color-code bands.
  const fins=arc(10,t=>[[x+(t-.5)*n*1.52,y,0],1,[0,0,PI/2]])
  const plates=batch(k,fin,body,fins,resistor)
  if(ohm)part(plates,'散热片','电阻外侧的一圈圈薄片增大了散热面积。本课假设电阻温度不变，调节电压时仍用原来的阻值计算电流。')
  k.tick(t=>body.emissiveIntensity=hot?.48+.19*sin(tau*t):.19)
  label((index?index===1?'R₁  ':'R₂  ':'R  ')+value+' Ω',[x,y,.282],index===2?pale:yellow)
 }
 if(parallel){
  resistor(0,top,a,1,step===1)
  resistor(0,.06,b,2,step===2)
 }else if(series){
  resistor(-1.09,top,a,1,step===3)
  resistor(1.09,top,b,2,step===1)
 }else resistor(0,top,b,0,step>=1)
 if(step>0){
  let qty=reading(U/R)+' A'
  if(series&&step===3)qty='U₁ '+reading(6*a/(a+b))+' V'
  if(parallel&&step<3)qty=(step===1?'I₁ ':'I₂ ')+reading(6/(step===1?a:b))+' A'
  label(qty,[X,parallel&&step===1?.93:-.51,0],ivory)
 }
 // Traverse each polyline by arclength so changes of direction are exact.
 const bead=new T.SphereGeometry(.076,14,10),lit=basic('#fff6ce'),dim=basic(mint,.83)
 function pulses(points,n,focus){
  let length=0
  const segments=points.slice(1).map((p,i)=>{
   const start=length
   length+=Math.hypot(p[0]-points[i][0],p[1]-points[i][1])
   return {a:points[i],b:p,start,end:length}
  })
  const spots=Array.from({length:n},(_,i)=>{
   const dot=k.mesh(bead,focus?lit:dim)
   dot.userData.helper=true
   if(i%2===0)k.glow([0,0,0],focus?'#52eaff':'#1773ff',.465,dot)
   return dot
  })
  k.tick(t=>spots.forEach((s,i)=>{
   const dist=((2*t+i/n)%1)*length
   const {a,b,start,end}=segments.find(p=>p.end>dist)||segments.at(-1)
   const u=(dist-start)/(end-start)
   s.position.set(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,0)
  }))
 }
 if(parallel){
  const left=[-X,.06,0],right=[X,.06,0]
  pulses([L,path[1],left],3,true);pulses([right,path[4],Rterm],3,true)
  pulses([left,path[2],path[3],right],8,step!==2)
  pulses([left,right],5,step!==1)
 }else pulses(path,14,true)
 for(const x of [-X,X])part(k.arrow([x,x<0?-.84:-.29,.211],[x,x<0?-.29:-.84,.211],gold,.04),'电流方向','正极一侧流出，负极一侧流入。光点运动速度不对应真实电流大小。')
}


function cell(k,[opacity],step,plant){
 const {ball,mat,group,soft,view,tube}=k
 const alpha=1-opacity/100
 view(plant?[.39,-.28,-.10,-.21][step]:[.26,-.31,.22,.05][step],[.34,.19,plant?.09:.28,.05][step],plant?1:1.1)
 const egg=(pos,axes,m,parent)=>{
  const e=ball(1,m,pos,parent);e.scale.set(...axes);return e
 }
 const membrane=shell(plant?'#2ef99e':'#0feafa',alpha)
 const magenta=luminous(k,'#e060ff',.27,.16),golden=luminous(k,'#ffac35',.21,.24)
 const sparks=[],organelles=[]
 // Reserve space for each organelle in cell coordinates. Only the faint
 // texture particles move here, so compute their exclusions once per build.
 const reserve=(x,y,z,a,rx,ry,rz)=>organelles.push({x,y,z,c:cos(a),s:sin(a),rx,ry,rz})
 if(plant){
  // Cell wall and inner membrane enclose a large, fluid-filled vacuole.
  const wall=shell('#5eba26',alpha,1.07)
  const edge=soft([5.36,3.16,2.58],wall,[0,0,0],k.root,.56)
  edge.name='cell-wall'
  part(edge,'细胞壁','位于细胞膜外面，保护并支撑叶肉细胞。调高外层透明度后，可以看清内侧更薄的细胞膜。')
  k.bind?.(edge,0,opacity<95?95:50)
  k.tick(t=>wall.uniforms.power.value=.93+(step===0?.34*sin(tau*t)**2:0))
  part(soft([5.06,2.86,2.28],membrane,[0,0,0],k.root,.43),
   '细胞膜','叶肉细胞的细胞膜贴在细胞壁内侧。它能调控物质进出细胞。').name='cell-membrane'
  part(soft([4.94,2.74,2.16],shell('#00b968',.05,.45),[0,0,0],k.root,.4),
   '细胞质','细胞膜以内、细胞核以外的部分叫细胞质。可以在其中找到叶绿体和线粒体。').name='cytoplasm'
  // Short parallel fibrils emphasize the thickness of the plant wall.
  const strands=[],wallGreen=k.mat('#509b36',.374,.081,.39)
  for(const sign of [-1,1])for(let j=0;j<6;j++){
   const t=(j-2.5)/6
   strands.push([[.037*cos(j),sign*(1.507+.037*t),t*1.62],[4.12,.011,.016],[0,-.067*sin(j),0]])
   strands.push([[sign*(2.587+.044*t),.03*sin(j),t*1.51],[.014,1.968,.015],[.14*cos(j),0,0]])
   strands.push([[0,t*2.07,sign*1.216],[4.08,.012,.013],[0,0,.041*sin(j*2)]])
  }
  part(batch(k,new T.BoxGeometry(),wallGreen,strands),'细胞壁纤维','细线表示细胞壁中的纤维素微纤维。它们帮助细胞壁承受细胞吸水后产生的压力。')
  const vacuole=shell('#199feb',.46,1.16)
  part(soft([3.04,1.72,1.86],vacuole,[.27,0,0],k.root,.68),
   '中央大液泡','液泡里有细胞液。水分充足时，大液泡有助于维持细胞形态，细胞核常靠近细胞边缘。').name='vacuole'
  k.tick(t=>vacuole.uniforms.power.value=.83+(step===1?.35*sin(tau*t)**2:0))
  const grana=[],link=[]
  const leaf=shell('#51c020',.291,1.24)
  const sites=[[-1.48,1.02,.48,-.27],[.51,1.115,.26,.08],[1.8,1.02,.46,-.39],[2.17,-.14,-.24,1.52],[-1.34,-1.055,.37,-.31],[1.54,-1.10,.39,.14],[.15,-1.115,-.03,.08]]
  for(const [x,y,z,a] of sites){
   const chloroplast=group([x,y,z])
   chloroplast.name='chloroplast'
   part(chloroplast,'叶绿体','叶肉细胞中的绿色小体能吸收光能，是植物进行光合作用的主要场所。')
   reserve(x,y,z,a,.428,.2,.245)
   chloroplast.rotation.z=a
   egg([0,0,0],[.428,.2,.245],leaf,chloroplast)
   // Stylised thylakoid stacks are tucked into the chloroplast, never
   // scattered through the cytoplasm.
   // Seat each inter-stack lamella in the facing disc rims only.
   for(const u of [-.099,.099])link.push([[x+u*cos(a),y+u*sin(a),z],1,[0,0,a]])
   for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
    const tx=i*.198,ty=j*.043
    grana.push([[x+tx*cos(a)-ty*sin(a),y+tx*sin(a)+ty*cos(a),z],[.085,.021,.129],[0,0,a]])
   }
  }
  const disc=new T.LatheGeometry([[0,-.5],[.93,-.5],[1,0],[.93,.5],[0,.5]].map(p=>new T.Vector2(...p)),12)
  part(batch(k,disc,luminous(k,'#06a622',.13,.12),grana),
   '类囊体与基粒','类囊体像小扁囊，叠成一摞称为基粒。吸收光能的叶绿素分布在类囊体膜上。').name='thylakoids'
  // Each end follows the two sloping faces on either side of a disc's
  // widest ring. Split at both creases so the contact is flush throughout.
  const bridge=new T.BoxGeometry(1,.014,.083,1,2,2),v=bridge.attributes.position
  for(let i=0;i<v.count;i++){
   const reach=.085*(1-.07*Math.abs(v.getY(i))/.0105-Math.tan(PI/12)*Math.abs(v.getZ(i))/.129)
   v.setX(i,Math.sign(v.getX(i))*(.099-reach))
  }
  bridge.computeVertexNormals()
  part(batch(k,bridge,luminous(k,'#80f729',.22),link),
   '叶绿体基质片层','基粒之间有伸展开的类囊体膜相连。图中的细带标出这些连接的位置。')
  k.tick(t=>leaf.uniforms.power.value=1.08+(step===2?.4*sin(tau*t)**2:0))
  if(step===0){
   k.label('细胞壁',[-2.65,.71,.42],yellow)
   k.label('细胞膜',[2.51,-.45,.34],pale)
  }else if(step===1)halo(k,'中央大液泡',[.27,0,.96],pale,.73)
  else if(step===2){
   const [x,y,z]=sites[1]
   halo(k,'叶绿体',[x,y,z+.27],pale,.45).pin=[56,-20]
  }
  if(step!==0&&step!==1)k.label('液泡',[.21,-.24,.93],pale)
 }else{
  const e=egg([0,0,0],[2.44,1.68,1.53],membrane)
  e.name='cell-membrane'
  part(e,'细胞膜','动物细胞的外层是调控物质进出的细胞膜。对照叶肉细胞，它的膜外没有细胞壁。')
  k.bind?.(e,0,opacity>50?50:95)
  const film=egg([0,0,0],[2.37,1.61,1.46],shell('#7357ef',.145,.75))
  film.name='cytoplasm'
  part(film,'细胞质','细胞膜以内、细胞核以外的部分叫细胞质。其中有线粒体、内质网和高尔基体等细胞器。')
  // Folds around the nucleus and a curved stack of flattened Golgi sacs.
  const rough=[],caps=new Map(),buds=[]
  const closeFold=(fold,r)=>{
   const {parameters:{path,tubularSegments},normals,tangents,binormals}=fold.geometry
   if(!caps.has(fold.material))caps.set(fold.material,{ends:[],assembly:fold.userData.assembly,depth:fold.scale.z})
   // Match the actual ten-sided tube rims before flattening the whole sac.
   for(const i of [0,tubularSegments]){
    const sign=i?1:-1
    const axes=new T.Matrix4().makeBasis(normals[i],tangents[i].clone().multiplyScalar(sign),binormals[i].clone().multiplyScalar(-sign))
    caps.get(fold.material).ends.push([path.getPointAt(i/tubularSegments).toArray(),r,new T.Euler().setFromRotationMatrix(axes).toArray()])
   }
   // Reserve the swept section, including the flattened ends, before
   // distributing the moving cytoplasmic texture.
   for(const p of path.getPoints(32))reserve(p.x,p.y,p.z*fold.scale.z,0,r+.01,r+.01,r*fold.scale.z+.01)
  }
  for(const j of [-1,1])for(let i=0;i<4;i++){
   const y=j*(.74+.15*i)
   const strand=arc(18,t=>[-1+t*1.38,y+j*.154*sin(t*PI),-.155+.19*sin(t*PI+.28*i)])
   const fold=tube(strand,.05,magenta)
   fold.name='rough-er'
   part(fold,'粗面内质网','靠近细胞核的膜结构，表面附有核糖体。许多分泌蛋白在这里开始加工。')
   fold.scale.z=1.48
   closeFold(fold,.05)
   for(let t=1;t<18;t+=2){
    const path=fold.geometry.parameters.path
    const out=new T.Vector3(0,0,1).projectOnPlane(path.getTangent(t/18)).normalize()
    const p=path.getPoint(t/18).addScaledVector(out,.05).multiply(fold.scale)
    p.addScaledVector(out.divide(fold.scale).normalize(),.018)
    rough.push([p.toArray(),.024])
    reserve(p.x,p.y,p.z,0,.024,.024,.024)
   }
  }
  part(specks(k,rough,k.basic('#ffc3fa')),'附着的核糖体','核糖体负责合成蛋白质。这里画出的是附在粗面内质网上的核糖体。')
  for(let j=0;j<4;j++){
   const strand=arc(12,t=>[1.19+.19*sin(t*PI)+j*.159,-.40+t*.80,-.14+.31*t])
   const sac=tube(strand,.056,golden)
   sac.name='golgi-sac'
   part(sac,'高尔基体','这些弯曲的扁囊叠在一起。高尔基体进一步加工蛋白质，并将它们分送到不同地方。')
   sac.scale.z=1.62
   closeFold(sac,.056)
   for(const v of [strand[0],strand[12]]){
    const p=[v[0],v[1]*1.38,v[2]*1.62],r=.04+.008*j
    buds.push([p,r]);reserve(...p,0,r,r,r)
   }
  }
  part(specks(k,buds,luminous(k,'#ffd66a',.25,.14)),'高尔基体囊泡','扁囊边缘的小泡表示运输囊泡。它们可以把高尔基体加工过的物质送到细胞的其他部位。')
  const dome=new T.SphereGeometry(1,10,4,0,tau,0,PI/2)
  for(const [material,{ends,assembly,depth}] of caps){
   const tips=batch(k,dome,material,ends)
   tips.scale.z=depth;tips.userData.assembly=assembly
  }
  k.tick(t=>{
   e.material.uniforms.power.value=1.01+(step===0?.3*sin(tau*t)**2:0)
   film.material.uniforms.alpha.value=.14+.036*sin(tau*t)
  })
  if(step===0)k.label('细胞膜',[2.41,0,.22],pale)
  if(step!==2)k.label('细胞质',[.48,-.62,1],ivory)
 }
 const mito=shell('#ff6323',.572,1.16)
 const cristae=luminous(k,'#ffe352',.28,.08)
 const inner=shell('#ff8b31',.141,.48)
 const innerShape=new T.SphereGeometry(1,20,14)
 const folds=new T.TubeGeometry(new T.CatmullRomCurve3(arc(50,u=>
  new T.Vector3(.372*(2*u-1),.09*sin(u*PI*8),.084-.011*cos(u*tau)))),96,.022,8)
 k.tick(t=>mito.uniforms.power.value=1.2+(!plant&&step===2?.52*sin(tau*t)**2:0))
 const mPlaces=plant?[[-2,-.8,.12,.76],[2.08,.64,-.46,.85]]:[[.95,.79,.47,-.43],[-1.64,-.54,.28,-.55],[1.04,-.84,.27,.41],[-1.54,.67,.19,.41]]
 mPlaces.forEach(([x,y,z,a],i)=>{
  const g=group([x,y,z]);g.rotation.z=a
  g.name='mitochondrion'
  part(g,'线粒体','植物和动物细胞中都能找到线粒体。它是有氧呼吸的主要场所，为细胞活动提供能量。')
  if(plant)g.scale.setScalar(.72)
  reserve(x,y,z,a,.455*g.scale.x,.229*g.scale.y,.215*g.scale.z)
  egg([0,0,0],[.455,.229,.215],mito,g)
  part(k.mesh(folds,cristae,[0,0,0],g),
   '线粒体嵴','线粒体的内膜向内折叠形成嵴。褶皱增大了内膜面积，许多与有氧呼吸有关的酶分布在这里。')
  part(k.mesh(innerShape,inner,[0,0,0],g),'线粒体内膜','内膜位于线粒体外膜里面。黄色的嵴表示内膜向内折叠的部分。').scale.set(.405,.202,.191)
  if(!plant&&i===0&&step===2)halo(k,'线粒体',[0,0,.27],yellow,.52,g).pin=[78,-34]
 })
 if(!plant&&step!==2)k.label('线粒体',[.95,.79,.72],yellow)
 const np=plant?[-1.83,.06,.26]:[-.56,.03,.36],rn=plant?.462:.705
 const envelope=shell('#7e37ed',.473,1.13)
 const nucleus=part(ball(rn,envelope,np),'细胞核与核膜','细胞核含有细胞的大部分遗传物质。包围它的核膜把核内物质与细胞质分隔开。')
 nucleus.name='nuclear-envelope'
 reserve(...np,0,rn,rn,rn)
 k.tick(t=>envelope.uniforms.power.value=1.1+(step===3?.42*sin(tau*t)**2:0))
 const inside=group(np)
 part(ball(.312*rn,luminous(k,'#ff58c6',.32,.11),[rn*.12,.08*rn,.44*rn],inside),
  '核仁','细胞核里的小球表示核仁。核糖体的两个组成部分在这里分别组装，再运到细胞质中。').name='nucleolus'
 // Fit a pore rim on a single envelope facet. Its incircle leaves all
 // edges of the collar supported, even near the poles of the sphere.
 const pores=[],surface=nucleus.geometry,tri=new T.Triangle()
 const {widthSegments:cols,heightSegments:rows}=surface.parameters
 for(let i=0;i<48;i++){
  const row=Math.floor(rows*Math.acos((i+.5)/24-1)/PI)
  const j=row*(cols+1)+Math.floor(cols*2.4*i/tau)%cols
  tri.setFromAttributeAndIndices(surface.attributes.position,j,j+cols+1,j+cols+2)
  const l=tri.b.distanceTo(tri.c),m=tri.c.distanceTo(tri.a),n=tri.a.distanceTo(tri.b)
  const p=tri.a.clone().multiplyScalar(l).addScaledVector(tri.b,m).addScaledVector(tri.c,n).divideScalar(l+m+n)
  const axis=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),tri.getNormal(new T.Vector3()))
  pores.push([p.toArray(),Math.min(.032*rn,1.92*tri.getArea()/(l+m+n)),new T.Euler().setFromQuaternion(axis).toArray()])
 }
 const collar=new T.LatheGeometry([[1,0],[.92,.36],[.55,.36],[.48,0]].map(p=>new T.Vector2(...p)),10)
 part(batch(k,collar,k.basic('#ffdefb'),pores,inside),'核孔','核膜上的小环标记核孔的位置。许多蛋白质和 RNA 通过核孔进出细胞核。')
 for(let j=0;j<5;j++){
  // Parallel undulating strands behind the nucleolus. Separate the ends
  // and adjacent strands even at the smaller plant nucleus scale.
  part(tube(arc(38,t=>[rn*1.26*(t-.5),rn*((j-2)*.205+.08*sin(12*t)),rn*(-.17+.15*cos(t*tau+j*.5))]),.021,magenta,inside),
   '染色质','细胞核中的细丝表示染色质，主要由 DNA 和蛋白质组成。DNA 携带遗传信息。').name='chromatin'
 }
 if(step===3)halo(k,'细胞核',[0,0,rn],'#fde5ff',rn+.083,inside)
 else if(!plant||step>0){
  const label=k.label('细胞核',[0,0,rn],'#fde5ff',inside)
  if(!plant&&step===2)label.pin=[0,51]
 }
 // The small spheres depict the textured appearance of the cytoplasm,
 // not a count of any particular organelles.
 const fleck=luminous(k,plant?'#b1ff47':'#63eafe',.23,.08)
 for(let j=0;j<166;j++){
  const a=j*2.39996,b=sin(j*7.93),d=cos(j*4.131)
  const pos=plant?[(2.26+.076*b)*Math.sign(cos(a))*Math.sqrt(Math.abs(cos(a))),(1.23+.07*d)*Math.sign(sin(a))*Math.sqrt(Math.abs(sin(a))),.79*d]:[(1.84+.12*d)*cos(a),(1.21+.08*b)*sin(a),.65*d]
  const r=.012+.023*(j%11)/11
  if(organelles.some(({x,y,z,c,s,rx,ry,rz})=>{
   const dx=pos[0]-x,dy=pos[1]-y
   // Include the whole particle and its animated z excursion in the margin.
   return ((dx*c+dy*s)/rx)**2+((dy*c-dx*s)/ry)**2+((pos[2]-z)/rz)**2<=(1+(r+.015)/Math.min(rx,ry,rz))**2
  }))continue
  sparks.push([pos,r])
 }
 const particles=specks(k,sparks,fleck)
 particles.name='cytoplasm-granules'
 part(particles,'细胞质纹理','散布的小点表现细胞质的颗粒感。观察它们在细胞器周围的分布，不能据此推算细胞器的数量。')
 k.tick(t=>particles.position.z=.015*sin(4*PI*t))
}
function lungs(k,[p],step){
 const {view,mat,label,tube,basic}=k
 // A single kit-local sphere buffer, with separate transparent meshes so
 // each sac keeps its own depth sort, part selection and material.
 const ball=(r,m,pos)=>{
  const body=k.ball(1,m,pos)
  body.scale.setScalar(r)
  return body
 }
 view([-.24,.113,-.096,.025][step],[.163,.138,.062,.088][step],1.09)
 // Cutaway of one alveolus and its closely apposed capillary.
 const pink=shell('#f87983',.254,.85),lining=shell('#ffb778',.164,.63)
 const center=[-.326,0,0]
 const alveolus=node=>part(node,'肺泡壁','肺泡壁很薄，外侧紧贴着毛细血管。氧气和二氧化碳只需扩散很短的距离。')
 // Cut a real opening in each concentric surface. The duct and both
 // spherical rims use the same angular grid about their common axis.
 const origin=new T.Vector3(...center),axis=new T.Vector3(-2.973,1.697,-.382).sub(origin)
 const length=axis.length(),sac=k.group(center),sides=32
 sac.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
 const airway=node=>part(node,'肺泡管','肺泡管与肺泡相通。吸气时空气沿着气道进入肺泡，呼气时气体沿着气道排出。')
 const skin=(R,r,m)=>{
  const angle=Math.asin(r/R),start=R*cos(angle)
  const duct=k.mesh(new T.CylinderGeometry(r,r,length-start,sides,1,true),m,[0,(length+start)/2,0],sac)
  if(m===pink)airway(duct)
  else part(duct,'肺泡管内壁','沿着内壁观察管腔。管腔在肺泡入口处敞开，空气可以进出肺泡。')
  return k.mesh(new T.SphereGeometry(R,sides,22,0,tau,angle,PI-angle),m,[0,0,0],sac)
 }
 alveolus(skin(1.36,.306,pink))
 part(skin(1.29,.242,lining),'肺泡内表面','肺泡内表面有一层薄薄的液体。空气中的氧气先溶入液体，再穿过薄壁进入血液。')
 const inlet=airway(k.mesh(new T.RingGeometry(.242,.306,sides),mat('#ee9f91',.68),[0,length,0],sac))
 inlet.rotation.x=-PI/2
 const micro=[]
 for(let i=0;i<146;i++){
  const a=i*2.39996,h=(i+.5)/73-1,r=sqrt(1-h*h)
  const p=new T.Vector3(r*cos(a),h,r*sin(a))
  if(p.dot(axis)>.966)continue
  micro.push([p.multiplyScalar(1.32).add(origin).toArray(),.012+.012*(i%7)/7])
 }
 alveolus(specks(k,micro,k.basic('#ef8873',.63)))
 const pocket=shell('#ea8072',.261,.791)
 for(const a of [1.267,2.217,2.881,3.554,4.222,4.989]){
  const r=.39+.052*Math.abs(cos(a*2)),d=1.442+r
  part(ball(r,pocket,[center[0]+d*.88*cos(a),d*.88*sin(a),-d*sqrt(1-.88**2)]),
   '相邻肺泡','周围的小气囊表示相邻的肺泡。肺里有许多肺泡，合起来能提供很大的气体交换面积。')
 }
 const radius=1.814,limit=Math.asin(1.602/radius)
 const cap=t=>[center[0]+radius*cos(limit*t),radius*sin(limit*t),0]
 const vein=arc(48,u=>cap(2*u-1))
 const vessel=node=>part(node,'毛细血管壁','毛细血管紧沿着肺泡弯曲。气体往返于肺泡和血液之间时，既要穿过肺泡壁，也要穿过血管壁。')
 const lumen=new T.CatmullRomCurve3(vein.map(p=>new T.Vector3(...p)))
 const wall=new T.TubeGeometry(lumen,64,.451,20)
 vessel(k.mesh(wall,shell('#db2354',.35,1.03)))
 part(k.mesh(new T.TubeGeometry(lumen,64,.398,20),shell('#ff817a',.125,.55)),'毛细血管内腔','血液沿管腔流过肺泡。与流入肺部时相比，流出时血液中的氧气增多，二氧化碳减少。')
 const lip=new T.LatheGeometry([[.451,0],[.444,.013],[.425,.018],[.406,.013],[.398,0]].map(p=>new T.Vector2(...p)),20)
 const section=mat('#dc3957',.81)
 for(const j of [0,64]){
  const sign=j?1:-1
  const basis=new T.Matrix4().makeBasis(wall.binormals[j].clone().multiplyScalar(sign),wall.tangents[j].clone().multiplyScalar(sign),wall.normals[j])
  const rim=k.mesh(lip,section,vein[j?48:0])
  rim.quaternion.setFromRotationMatrix(basis)
  part(rim,'毛细血管切口','模型在两端切开血管。红色切缘表示管壁厚度，中央开口是血液流过的管腔。')
 }
 // Posterior branches of the capillary plexus follow the outer surface.
 const capillary=mat('#c43149',.278,.11,.351)
 const network=node=>part(node,'毛细血管网','细小的血管织成网，分布在肺泡外面。这样，血液能在肺泡表面的许多地方进行气体交换。')
 const cords=[]
 for(let i=0;i<8;i++){
  const a=(i-3.5)*.391
  const path=arc(36,t=>{
   const u=.11+t*2.57
   const b=a+.041*sin(t*tau*3+i)
   return [center[0]+1.402*cos(b)*cos(u),1.402*sin(b),-1.402*cos(b)*sin(u)]
  })
  cords.push(path);network(tube(path,.027,capillary))
 }
 for(let j=1;j<36;j+=4)network(tube(cords.map((row,i)=>row[j+i%2]),.018,capillary))
 network(tube(cords.map(row=>row.at(-1)),.018,capillary))
 const red=luminous(k,'#f22143',.31,.08)
 const profile=[[0,.044],[.064,.052],[.145,.079],[.192,.091],[.237,.074],[.266,.031],[.27,0]]
 const shape=[...profile,...profile.slice(0,-1).reverse().map(([x,y])=>[x,-y])].reverse()
 const cellShape=new T.LatheGeometry(shape.map(([x,y])=>new T.Vector2(x,y)),28)
 for(let i=0;i<7;i++){
  const g=part(k.group(),'红细胞','红细胞随血液沿毛细血管流动。进入血液的大部分氧气会与红细胞里的血红蛋白结合。')
  k.mesh(cellShape,red,[0,0,0],g)
  // Equal arc spacing and a margin at each open end keep the whole disc
  // inside the section. Rock about the moving local axis, not world X.
  const slide=t=>{
   const u=(2*((i+t)%7)/7-1)*(1-.122/limit)
   g.position.set(...cap(u));g.rotation.set(.31*cos(i*3.3),0,u*limit,'ZXY')
  }
  slide(0);k.tick(slide)
 }
 const paths=[
  {from:[-.23,.319,.298],to:[1.513,.319,.298],color:'#008e8c',key:'氧气'},
  {from:[1.513,-.319,.298],to:[-.23,-.319,.298],color:'#e47a09',key:'二氧化碳'}
 ]
 for(const [i,{from,to,color,key}] of paths.entries()){
  const focus=step===i+1
  const arrow=k.arrow(from,to,basic(color,step===0||focus||step===3?.96:.561),focus?.048:.037)
  const marker=beacon(k,xyz(from,to,p/100),color,k.root,focus?.117:.083)
  // Keep the symbolic overlays shallow in the front of the lumen.
  // Passing red cells stay behind the arrow, which stays behind the dot.
  arrow.scale.z=.14;arrow.position.z=from[2]*(1-arrow.scale.z)
  marker.position.z=.346;marker.scale.z=.10
  part(arrow,key+'净扩散方向',i?'流入肺部的血液中二氧化碳分压较高，二氧化碳从血液净扩散到肺泡内。':
   '肺泡内的氧气分压高于流入肺部的血液，氧气从肺泡净扩散到血液中。')
  part(marker,key+'示踪点','拖动亮点，沿箭头追踪'+key+'的净扩散方向。示踪进度表示沿图示路线走过的比例，不能用来比较两种气体的扩散速度。')
  const knob=k.ring(.141,.022,luminous(k,color,.165),[0,0,0],marker)
  knob.rotation.x=0
  for(const [node,z] of [[arrow,from[2]],[marker,marker.position.z]]){
   const project=x=>({0:Math.min(100,Math.max(0,5*Math.round(20*(x-from[0])/(to[0]-from[0]))))})
   project.planeZ=z
   k.dragXY?.(node,project)
  }
  k.tick(t=>{
   const pulse=1+.146*sin(tau*3*t)
   marker.scale.set(pulse,pulse,.10*pulse)
  })
  if(step>0)label(key,from,i?yellow:pale)
 }
 if(step===0)label('气体交换处',[1.033,0,0],ivory)
 label('肺泡',[-1.318,-.12,.852],'#ffcdb3')
 label('毛细血管',[1.18,1.131,.32],'#ffbeb3')
}
const oxygen='#f04638',hydrogen='#fff7dd',carbon='#293440'
function moleculeParts(k){
 const atoms=new Map(),shafts=new Map()
 const atomGeometry=size=>{
  if(!atoms.has(size))atoms.set(size,new T.SphereGeometry(size,40,28))
  return atoms.get(size)
 }
 const sleeve=(height,outer)=>new T.LatheGeometry([
  [1,-height],[1.02,-height],[outer,-height*.59],[outer,height*.59],
  [1.02,height],[1,height],[1,-height]
 ].map(p=>new T.Vector2(...p)),16)
 return {atomGeometry,shafts,collar:sleeve(.046,1.11),band:sleeve(.048,1.08),
  metal:k.mat('#afcdec',1,.64,.2),stripe:k.basic('#8cfbff'),rim:k.mat('#0e4167',1,.54,.18)}
}

// Clip each longitudinal edge to the actual atom triangles. A flat cut
// leaves the two off-centre rods of a double bond buried on one side.
function moleculeShaft(k,parts,group,p,q,r,from,to,radii){
 const axis=new T.Vector3(...q).sub(new T.Vector3(...p))
 const height=axis.length(),mid=xyz(p,q,.5)
 const turn=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
 const key=p+'|'+q
 if(!parts.shafts.has(key)){
  const geometry=new T.CylinderGeometry(r,r,height,16,1,true)
  const vertices=geometry.attributes.position
  const ray=new T.Raycaster(),origin=new T.Vector3(...mid)
  for(const [j,center] of [from,to].entries()){
   const side=j?1:-1
   const sphere=new T.Mesh(parts.atomGeometry(radii[j]),parts.metal)
   sphere.position.set(...center)
   sphere.updateMatrixWorld()
   ray.ray.direction.copy(axis).multiplyScalar(side)
   for(let i=0;i<vertices.count;i++){
    if(vertices.getY(i)*side<0)continue
    ray.ray.origin.fromBufferAttribute(vertices,i).setY(0).applyQuaternion(turn).add(origin)
    // Avoid the duplicated meridian of SphereGeometry at ±π.
    if(Math.abs(ray.ray.origin.z)<1e-9)ray.ray.origin.z=1e-9
    const [hit]=ray.intersectObject(sphere,false)
    vertices.setY(i,side*hit.distance)
   }
  }
  parts.shafts.set(key,geometry)
 }
 const rod=k.mesh(parts.shafts.get(key),parts.metal,mid,group)
 rod.userData.detached={side:T.DoubleSide}
 rod.name='键杆'
 rod.quaternion.copy(turn)
 return rod
}

function molecule(k,parent,kind,step,count,parts,reactant=false){
 const O=[0,0,0],a=rad(104.5/2)
 const atom=(point,color,size,name,note)=>{
  const tint=color===oxygen?'#ff163d':color===carbon?'#172441':'#def7ff'
  const edge=color===oxygen?'#ff664e':color===carbon?'#87baff':'#6bdcff'
  const m=new T.ShaderMaterial({
   uniforms:{tint:{value:new T.Color(tint)},edge:{value:new T.Color(edge)},emphasis:{value:0}},
   vertexShader:`varying vec3 N,V;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;V=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
   fragmentShader:`varying vec3 N,V;
    uniform vec3 tint,edge;uniform float emphasis;
    void main(){
     vec3 n=normalize(N),v=normalize(V),R=reflect(-v,n);
     float rim=pow(max(0.,1.-dot(n,v)),2.);
     float key=max(0.,dot(n,normalize(vec3(-.42,.66,.61))));
     float soft=pow(max(0.,dot(R,normalize(vec3(-.47,.71,.19)))),11.);
     float spark=pow(max(0.,dot(R,normalize(vec3(-.47,.71,.19)))),122.);
     float strip=smoothstep(.955,.993,1.-abs(R.y-.16*R.x-.53))*smoothstep(.48,.81,R.x);
     float floorLight=smoothstep(.35,.93,-R.y)*.16;
     vec3 c=tint*(.21+.78*key)+edge*(rim*(.85+emphasis)+floorLight)+vec3(.25*soft+.86*spark+.55*strip);
     c+=vec3(.42,.72,1.)*pow(max(0.,dot(n,normalize(vec3(.44,.84,-.45)))),5.);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
    }`
  })
  // Keep element identity available to the structural regression tests.
  m.color=new T.Color(color)
  const sphere=part(k.mesh(parts.atomGeometry(size),m,point,parent),name,note)
  sphere.name='atom-'+(color===oxygen?'O':color===hydrogen?'H':'C')
  const index=point[0]<0?0:point[0]>0?2:1
  k.tick(t=>{m.uniforms.emphasis.value=step===2||step===0?.65*Math.max(0,cos(t*tau-index*tau/3))**6:.15})
  return sphere
 }
 // Crop the visible rods at the atom surfaces. Each pair of parallel
 // rods remains a single C=O or O=O bond when the model is taken apart.
 const bond=(from,to,radii,dual,name,note)=>{
  const group=part(k.group(O,parent),name,note)
  group.name=dual?'双键':'单键'
  const distance=Math.hypot(...to.map((x,i)=>x-from[i]))
  const {stripe,rim,collar,band}=parts
  for(const y of dual?[-.108,.108]:[0]){
   const r=dual?.056:.074
   const [start,end]=radii.map(R=>sqrt(R*R-y*y)/distance)
   const point=t=>{
    const [x,v,z]=xyz(from,to,t)
    return [x,v+y,z]
   }
   const p=point(start),q=point(1-end)
   const shaft=moleculeShaft(k,parts,group,p,q,r,from,to,radii)
   const cap=dual?.218:.19
   for(const t of [cap,.5,1-cap]){
    const sleeve=k.mesh(t===.5?band:collar,t===.5?stripe:rim,xyz(p,q,t),group)
    sleeve.scale.set(r,shaft.geometry.parameters.height,r)
    sleeve.quaternion.copy(shaft.quaternion)
    if(t===.5)part(sleeve,'键杆中线标记','浅蓝环标出每根键杆的中段。单键有一根杆，双键有两根平行杆。数原子时只数球。')
    else part(sleeve,'键端套环','一根杆的两端各有一个深蓝套环。顺着两端找相连的原子，套环本身不代表原子。')
   }
  }
 }
 function measure(degrees,r){
  const group=part(k.group(O,parent),kind==='water'?'水分子键角尺':'二氧化碳键角尺',
   kind==='water'?'以红色氧原子为顶点，沿两根单键分别看向两个氢原子。金色圆弧跨过的角就是气相水分子约 104.5° 的键角。':
    '以中间的碳原子为顶点，分别看向两端的氧原子。两条方向相反的射线围成平角，所以键角尺是一段半圆。')
  const angle=t=>rad(degrees*(t-.5))
  const path=(t,lift=0)=>[r*sin(angle(t)),r*cos(angle(t)),(kind==='water'?.155:.178)+lift]
  k.tube(arc(72,path),.013,k.basic(gold),group)
  const marks=Array.from({length:Math.ceil(degrees/5)+1},(_,i)=>Math.min(i*5,degrees))
  const ticks=marks.map(d=>[path(d/degrees,.021),[.011,d%30===0||d===degrees?.065:.032,.015],[0,0,-angle(d/degrees)]])
  part(batch(k,new T.BoxGeometry(),k.basic(yellow),ticks,group),'键角刻度',kind==='water'?
   '从左端起数刻线之间的间隔。前 20 格每格 5°，合计 100°。最后一格只有 4.5°，加起来是 104.5°。':
   '从一端沿半圆数到另一端。相邻刻线间隔 5°，一共 36 格，合计 180°。起点也有一条刻线，数格时要从零开始。').name='键角刻度'
  const pointer=part(beacon(k,path(0,.066),gold,group,.03),'测角光点',kind==='water'?
   '合拢后看亮点从左边的单键扫向右边。走到弧顶时只量了一半，走完全弧才量出两根单键之间的夹角。':
   '合拢后跟着亮点从左侧双键看向右侧双键。亮点走到弧顶时扫过 90°，到达右端时又扫过 90°。')
  k.tick(t=>pointer.position.set(...path(t,.066)))
 }
 if(kind==='water'){
  atom(O,oxygen,.5,reactant?'水中的氧原子':'中心氧原子',
   '每个水分子的红球是两根 O—H 键共用的顶点。'+count+' 个水分子中有 '+count+' 个氧原子。')
  for(const sign of [-1,1]){
   const q=[sign*1.23*sin(a),1.23*cos(a),0]
   bond(O,q,[.5,.317],false,'O—H 单键','每根棒连接一个氧和一个氢，表示共用一对电子。两根键在氧原子处形成折角，转动画面也不会把这个角拉直。')
   atom(q,hydrogen,.317,reactant?'水中的氢原子':'两端氢原子',
    '每个氧原子旁有两个浅色氢原子，它们各自与氧相连。'+count+' 个水分子里一共有 '+2*count+' 个氢原子。')
  }
  if(step===1)measure(104.5,.84)
 }else if(kind==='co2'){
  atom(O,carbon,.472,'中心碳原子','每个 CO₂ 的深灰色碳原子都在两个氧原子的中点。'+count+' 个分子共有 '+count+' 个碳原子。')
  for(const x of [-1.21,1.21]){
   const q=[x,0,0]
   bond(O,q,[.472,.417],true,'C＝O 双键','一对平行棒合起来表示一个碳氧双键，对应两对共用电子。一个 CO₂ 有两个这样的双键，分别伸向碳的两侧。')
   atom(q,oxygen,.417,'两端氧原子','两个红球在碳原子两侧，到碳的距离相等。CO₂ 的下标 2 表示每个分子有两个氧原子，这里共有 '+2*count+' 个。')
  }
  if(step===1)measure(180,.697)
 }else{
  const h=kind==='h2',u=h?.413:.54,r=h?.318:.414
  bond([-u,0,0],[u,0,0],[r,r],!h,h?'H—H 单键':'O＝O 双键',
   h?'下排每个氢分子里，两个氢原子由一根单键相连。':'下排每个氧分子里，两根平行棒表示连接两个氧原子的一个双键。')
  for(const x of [-u,u])atom([x,0,0],h?hydrogen:oxygen,r,h?'氢气中的氢原子':'氧气中的氧原子',
   '下排的 '+count+' 个'+(h?'氢':'氧')+'分子共有 '+2*count+' 个'+(h?'氢':'氧')+'原子。和上排水分子中同种原子的总数比一比。')
 }
}
function molecules(k,[n],step,isWater){
 if(step!==1)k.frameTimes=step===3?[0,.1,.25,.6,.75]:[0,.25,.75]
 const {group,label,tick,view}=k
 const parts=moleculeParts(k)
 const scale=(isWater?1.86:1.71)*(n>1?.48:1)
 const yaw=[.31,0,-.14,.19][step]
 view(yaw,[.24,.018,.26,.16][step],1.07)
 for(let j=0;j<n;j++){
  const x=n===1?0:(n===3&&j===2?0:j%2===0?-1.7:1.7)
  const y=(n>2?(j<2?.92:-.92):0)-(isWater?.284*scale:0)
  const g=group([x,y,0]);g.scale.setScalar(scale)
  molecule(k,g,isWater?'water':'co2',step,n,parts)
  tick(t=>{
   // Bias the swing towards the camera so the far atom stays visible.
   const s=sin(t*tau)
   g.rotation.y=step===1?0:s*((step===3?.47:.43)+.65*yaw*s)
   g.rotation.x=step===1?0:.19*sin(t*tau+j*.31)
  })
  // In the triangular arrangement, use the lower molecule so atom labels
  // leave all three arcs exposed even on narrow screens.
  const centeredAngle=step===1&&isWater&&(n===1||n===3)
  if(j===(centeredAngle&&n===3?2:0)){
   const a=rad(104.5/2)
   const hydrogenPos=[-1.23*sin(a)-(centeredAngle?.2:0),1.23*cos(a),.23]
   label(isWater?'氧 O':'碳 C',centeredAngle?[.4,-.08,.26]:[0,0,.47],isWater?'#ffa79c':ivory,g)
   label(isWater?'氢 H':'氧 O',isWater?hydrogenPos:[-1.21,0,.38],isWater?ivory:'#ffa79c',g)
   if(step===1&&isWater)label('约 104.5°',[0,.84,0],yellow,g).pin=[0,-36]
   else if(step===1)label('180°',[0,.69,0],yellow,g)
  }
  if(j===n-1&&step>=2)label(n+' 个 '+(isWater?'H₂O':'CO₂'),[0,-.42,0],pale,g)
 }
}
function conserve(k,[n],step){
 const {view,label,group}=k
 const parts=moleculeParts(k)
 const scale=Math.min(1,1/n*1.05)
 const yaw=[.18,.17,0,.03][step]
 view(yaw,[.18,.16,.05,.13][step],1.1)
 for(let j=0;j<n;j++){
  const x=(j-(n-1)/2)*6.38/n
  if(j)dash(k,[x-3.19/n,-1.5,0],[x-3.19/n,1.5,0],12,.008,ivory,
   part(group(),'反应组分界线','每组都从两个水分子开始。虚线方便逐组核对氢、氧原子的数量。'))
  for(const a of [-1.52,1.52]){
   const g=group([x+a*scale,.92-.22*scale,0])
   g.scale.setScalar(.89*scale)
   molecule(k,g,'water',0,2*n,parts,true)
   k.tick(t=>g.rotation.y=.4*sin(t*tau)*(step===0||step===2?1:.28))
  }
  const arrows=part(group([x,.06,0]),'水电解反应方向','从上排的水读到下排的氢气和氧气。箭头只说明总反应，亮点不代表原子的实际运动路线。')
  k.arrow([0,.255,0],[0,-.39,0],mint,.039,arrows)
  const p=part(beacon(k,[0,.23,.168],pale,arrows,.048),'电解方向光点',
   '亮点从水分子一排移向氢气和氧气一排，用来提示读图方向。判断守恒时要分别数两排的氢原子和氧原子。')
  k.tick(t=>p.position.y=.23-.54*(t*2%1))
  for(const a of [-1.95,0,1.95]){
   const g=group([x+a*scale,-1.03,0])
   g.scale.setScalar(scale)
   molecule(k,g,a===0?'o2':'h2',0,a===0?n:2*n,parts)
   k.tick(t=>{
    const s=sin(t*tau)
    g.rotation.y=s*((step===1||step===2?.32:.13)+.6*yaw*s)
   })
  }
 }
 label('反应前 · '+2*n+' H₂O',[-1.58,.89,0],ivory)
 label('反应后 · '+2*n+' H₂ + '+n+' O₂',[1.94,-1.05,0],pale)
 if(step===0||step===2)label('红色是氧原子',[(1-n)*3.19/n,-1.05,0],'#ffafa1')
 if(step===1||step===3)label('通电',[n===2?1.595:0,.05,0],yellow)
}
export const scienceModels={
 earth,moon,speed,reflection:optics,refraction:(k,v,s)=>optics(k,v,s,true),lever,buoyancy,
 ohm:(k,v,s)=>circuit(k,v,s,'ohm'),
 series:(k,v,s)=>circuit(k,v,s,'series'),
 parallel:(k,v,s)=>circuit(k,v,s,'parallel'),
 plant:(k,v,s)=>cell(k,v,s,true),animal:(k,v,s)=>cell(k,v,s,false),lungs,
 water:(k,v,s)=>molecules(k,v,s,true),co2:(k,v,s)=>molecules(k,v,s,false),conserve
}


// Shared procedural materials for the optional extension courses.
export const scienceFx={batch,specks,luminous,shell,sphere,beacon,terrainNoise}
