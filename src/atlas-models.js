import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {batchRigidParts} from './batches.js'
import {studyPart as part} from './study-part.js'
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
 k.grounded=true
 k.view([.35,0,-.21,0][s],[.37,1.55,.24,.035][s],s===0?.918:1.09)
 // Horizontal slices of an oblique cone. Cut the front half off in the
 // section view. Each profile edge is an actual intersection of two planes.
 const cut=s>=2
 const pt=(n,a)=>{
  const f=n/6
  return [.9*f+3*(1-f)*cos(a),-1.24+2.91*f,1.7*(1-f)*sin(a)]
 }
 const pts=n=>range(65).map(i=>pt(n,(cut?PI:0)+(cut?PI:tau)*i/64))
 const base=named(k.soft([6.58,.22,3.78],ink,[0,-1.35,0]),'terrain-base')
 part(base,'地形底座','底座托住山脚。读剖面时以山脚所在的水平面为海拔零米。')
 if(cut){base.scale.z=.51;base.position.z=-.876}
 const junction=cut?new T.SphereGeometry(.068,12,8):null
 const bands=['#288b85','#42b592','#9dc974','#e3cc79','#db9253','#fff2c5']
 for(const n of range(6)){
  const stripe=[],a=pts(n),b=pts(n+1)
  for(const i of range(64)){
   stripe.push(a[i],b[i],a[i+1])
   if(n<5)stripe.push(b[i],b[i+1],a[i+1])
  }
  part(facet(k,stripe,bands[n]),n*100+'～'+(n+1)*100+'米','这条色带表示高差一百米的山坡。俯视时比较东西两侧的宽度，较窄的一侧坡度更陡。')
  if(cut){
   const l=a[0],r=a[64],u=b[0],v=b[64]
   part(facet(k,n<5?[l,r,u,r,v,u]:[l,r,u],n%2===0?clay:'#c99261'),'东西向剖面','沿山顶所在的东西方向竖直剖开。比较两坡的水平跨度，注意模型放大了竖直高度。')
  }
  if(n){
   const active=n*100===h,c=active?led(k,amber,.64):ink
   const route=new T.CatmullRomCurve3((cut?a:a.slice(0,-1)).map(v=>new T.Vector3(...v)),!cut)
   const line=named(k.mesh(new T.TubeGeometry(route,64,active?.045:.026,8,!cut),c),'level-'+n)
   part(line,active?'选中等高线':'参照等高线',active?'整条线上海拔相同。点选另一条线，比较它离山顶还有多高。':'相邻等高线相差一百米。俯视时西坡线疏，东坡线密。')
   k.bind(line,0,100*n)
   if(cut){
    const span=k.rod(a[0],a[64],active?.04:.017,c)
    part(span,'水平截线','沿同一高度横穿剖面，连接两侧山坡上等高的两个点。')
    k.bind(span,0,n*100)
    for(const p of [a[0],a[64]]){
     const hit=k.mesh(junction,c,p)
     part(hit,'坡面交点','每条水平截线的两个端点，标出这条等高线与剖面相交的位置。')
     k.bind(hit,0,n*100)
    }
   }
  }
 }
 const peak=pt(6,0),datum=pt(h/100,0)[1]
 const marker=named(light(k,peak,.096,amber),'tracer')
 part(marker,'等高示踪点',cut?'沿选中高度横穿剖面，观察它到达两侧坡面时海拔是否改变。':'沿选中的等高线绕山移动，方向一直在变，海拔保持不变。')
 // A sphere centred on the curve is half buried in the slope. Move it
 // along the ellipse's outward normal in the same horizontal plane.
 if(!cut)marker.scale.y=.75
 k.tick(t=>{
  const angle=tau*t+PI/2
  const p=cut?lerp(pt(h/100,PI),pt(h/100,0),t):pt(h/100,angle)
  if(cut)p[2]=s===3?.226:.167
  else{
   const x=cos(angle)/3,z=sin(angle)/1.7,f=.145/Math.hypot(x,z)
   p[0]+=f*x;p[2]+=f*z
  }
  marker.position.fromArray(p)
 })
 if(s===3){
  const ruler=part(named(k.group([peak[0],datum,.095]),'height-scale'),'高差标尺','从选中高度竖直到山顶，长度表示六百米减去选中海拔所得的高差。')
  k.box([.047,peak[1]-datum,.024],led(k,amber),[0,(peak[1]-datum)/2,0],ruler)
  for(let i=h/100;i<=6;i++){
   const y=pt(i,0)[1]-datum
   part(k.box([.115,.02,.018],cream,[0,y,.021],ruler),'百米刻度','上下相邻两道刻度相差一百米。从选中的等高线数到山顶，要数刻度之间的间隔。')
   if(i<6){
    const z=(i===h/100?.04:.017)-ruler.position.z
    k.box([.035,.026,-.012-z],steel,[0,y,(z-.012)/2],ruler)
   }
  }
  k.label('高差 '+(600-h)+' m',[peak[0],(datum+peak[1])/2,.04],amber)
 }
 part(k.ball(.08,sand,peak),'山顶标志','山顶海拔六百米，位于最内圈等高线上方，可作比较两坡的共同终点。')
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
 const base=named(k.mesh(new T.SphereGeometry(R,72,48),'#165361'),'globe')
 part(base,'地球球面','用球面表示地表。在这个模型上，一组经纬度就能确定浮标的位置。')
 base.material.roughness=.51
 part(k.rod([0,-R,0],[0,R,0],.046,ink),'地轴','地轴穿过地心和南北两极，所有纬线所在的平面都与它垂直。')
 const cut=sqrt(.091**2-.072**2),seat=.12-cut
 const pole=new T.SphereGeometry(.091,64,12,0,tau,0,Math.acos(-cut/.091))
 for(const a of [-1,1]){
  const cap=k.group([0,a*R,0])
  if(a<0)cap.rotation.z=PI
  k.cyl(.072,.11,seat+.003,steel,[0,(seat-.003)/2,0],cap)
  k.mesh(pole,a>0?orange:fog,[0,.12,0],cap)
  part(cap,'南北极标记','上端指示北极，下端指示南极。每条经线都连接这两极。')
 }
 const parallels=new Map()
 for(const i of range(11)){
  const a=(i-5)*15,x=a*rad,active=a===lat
  const width=active?.031:a===0?.022:.009,key=Math.abs(a)+'/'+width
  if(!parallels.has(key))parallels.set(key,new T.TorusGeometry(R*cos(x),width,6,84).rotateX(-PI/2))
  const ring=named(k.mesh(parallels.get(key),active?k.basic(ice):a===0?sand:steel,[0,R*sin(x),0]),'parallel-'+a)
  if(!a)part(ring,'赤道','赤道是零度纬线，将地球分成南北两个半球，也是最长的纬线。')
  else part(ring,active?'浮标所在纬线':'纬线网',active?'浮标沿这条线向东或向西移动时，经度改变，纬度保持不变。':'模型每隔十五度绘一条纬线。离赤道越远，纬线圈越小。')
 }
 const arcs=new Map()
 for(const i of range(24)){
  const a=(i-12)*15,active=a===lon
  const width=active?.032:a===0?.022:.009
  if(!arcs.has(width))arcs.set(width,new T.TorusGeometry(R,width,6,48,PI).rotateZ(-PI/2).rotateY(-PI/2))
  const arc=named(k.mesh(arcs.get(width),active?k.basic(amber):a===0?sand:steel),'meridian-'+a)
  arc.rotation.y=a*rad
  if(!a)part(arc,'本初子午线','从这条零度经线起，向东量东经，向西量西经，各到一百八十度。')
  else part(arc,active?'浮标所在经线':'经线网',active?'沿这条经线向北或向南移动浮标，纬度改变，经度保持不变。':'模型每隔十五度绘一条经线。相邻经线间的地面距离越靠近两极越小。')
 }
 // Only the grid is rigid. Bake its instance matrices once, retaining
 // the named source nodes for picking and individual part inspection.
 batchRigidParts({root:k.root},k.root)
 const p=globePt(rm,lat,lon)
 const buoy=named(k.group(p),'buoy')
 part(buoy,'定位浮标','浮标标出经线和纬线的交点。拖动它，观察两项坐标怎样一起确定位置。')
 // A short radial socket keeps the cap above both crossing grid lines.
 buoy.lookAt(new T.Vector3(...p).multiplyScalar(2))
 disk(k,.092,.062,ink,[0,0,-.031],buoy)
 disk(k,.196,.034,steel,[0,0,.017],buoy)
 const cap=k.mesh(new T.SphereGeometry(.135,24,8,0,tau,0,PI/2).rotateX(PI/2),orange,[0,0,.034],buoy)
 cap.scale.z=.67
 const halo=k.mesh(new T.TorusGeometry(.169,.014,8,48),k.basic(cream),[0,0,.048],buoy)
 // Intersect the initial camera ray through the drag plane z=0 with the
 // visible sphere, then round both angles independently to the nearest grid.
 k.dragXY(buoy,(x,y)=>{
  const d=14.7,q=d*d+x*x+y*y
  const u=(d*d-sqrt(Math.max(0,d**4-(d*d-rm*rm)*q)))/q
  const a=Math.atan2(y*u,Math.hypot(x*u,d*(1-u))),b=Math.atan2(x*u,d*(1-u))
  const snap=(v,max)=>clamp(Math.round(v/rad/15)*15,-max,max)||0
  return {0:snap(a,60),1:snap(b,75)}
 })
 const beadR=.069,poleClearance=.179,follow=named(light(k,p,beadR,s===1?amber:ice),'grid-tracer')
 const trackR=R+.032+beadR+.003
 // Include the entire bead at the south pole, not just its centre.
 k.groundY=-(trackR+poleClearance+beadR+.012)
 part(follow,s===1?'经线示踪点':'纬线示踪点',s===1?'从南极沿浮标所在的经线移向北极，观察它依次经过的纬线。':'沿浮标所在的纬线从西向东移动，观察它依次经过的经线。')
 // Lift only along the local radius, so the tracer still projects to
 // the exact coordinate while passing over the socket and pole caps.
 const normal=buoy.position.clone().normalize()
 function trace(t){
  const pulse=1.025+.04*sin(tau*t*2)
  halo.scale.set(pulse,pulse,1)
  const u=follow.position.fromArray(s===1?globePt(1,-90+180*t,lon):globePt(1,lat,-90+180*t))
  const d=R*u.distanceTo(normal),toPole=R*sqrt(2*(1-Math.abs(u.y)))
  const pinLift=.15*(1-T.MathUtils.smoothstep(d,0,.53))
  const poleLift=poleClearance*(1-T.MathUtils.smoothstep(toPole,0,.36))
  u.multiplyScalar(trackR+pinLift+poleLift)
 }
 trace(0)
 k.tick(trace)
 k.label(latitude(lat),globePt(R,lat,lon>=0?-50:50),ice)
 k.label(longitude(lon),globePt(R,lat>=0?-27:27,lon),amber)
 k.label('浮标 · 可拖动',p,cream)
 if(s===0&&lat!==0)k.label('赤道',globePt(R,0,lon>=0?-65:65),sand)
}

// The flat base makes the marker meet the surface at its measured point.
function sunlightMarker(radius,segments=24){
 const dome=new T.SphereGeometry(radius,segments,8,0,tau,0,PI/2)
 const base=new T.CircleGeometry(radius,segments).rotateX(PI/2)
 return mergeGeometries([dome,base])
}

// Day and night are computed in the orbital frame. The terrestrial axis
// stays parallel, while the illumination direction changes with the orbit.
function seasons(k,[idx],s){
 k.view([.35,(idx-1)*PI/2-.71,.53,.368][s],[.48,.444,.507,.55][s],.98)
 const R=2.7,r=.535,tilt=23.5*rad
 const orbital=a=>[-R*sin(a),0,-R*cos(a)]
 const axis=[sin(tilt),cos(tilt),0]
 // Leave space for the latitude wires and place the tracer on the cut ends.
 const stop=2*Math.asin((r+.072)/(2*R))
 const track=part(k.group(),'公转轨道','圆环近似表示地球绕太阳一年的路径。四个球是同一地球在四个节气的位置。')
 const arcShape=new T.TorusGeometry(R,.017,6,32,PI/2-2*stop).rotateX(-PI/2)
 for(const i of range(4))k.mesh(arcShape,steel,undefined,track).rotation.y=i*PI/2+stop
 const sun=light(k,[0,0,0],.645,amber)
 part(sun,'太阳光源','太阳照亮地球朝向它的一面。这里把太阳和地球放大，不能据此测量日地距离。')
 const solarRing=new T.TorusGeometry(.665,.009,6,60),solarEdge=k.basic(orange)
 for(const i of range(3)){
  const arc=k.mesh(solarRing,solarEdge,undefined,sun)
  part(arc,'太阳表面标线','三条橙线随太阳转动，便于分辨太阳自身的转动和地球绕太阳的公转。模型没有按实际周期计时。')
  arc.rotation.set(i*PI/3,.35*i,.7)
 }
 const cursor=named(light(k,orbital((idx-1)*PI/2+stop),.043,orange),'orbit-tracer')
 part(cursor,'公转示踪点','从所选节气沿轨道移向下一节气，帮助判断一年中四个位置的先后次序。')
 k.tick(t=>{
  cursor.position.fromArray(orbital((idx-1)*PI/2+stop+t*(PI/2-2*stop)))
  sun.rotation.y=t*tau
 })
 const wireR=r+.016,spotR=.069
 const spotShape=sunlightMarker(spotR)
 // A full parallel and one with a short gap for the subsolar marker.
 function circles(radius,tube){
  const trim=2*Math.asin((spotR+.021)/(2*radius))
  return [0,trim].map(gap=>new T.TorusGeometry(radius,tube,8,64,tau-2*gap).rotateZ(gap).rotateX(-PI/2))
 }
 const guide=circles(wireR,.011),tropic=circles(wireR*cos(tilt),.008)
 const capShape=new T.SphereGeometry(.063,16,10)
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
  part(k.mesh(geo,new T.MeshBasicMaterial({vertexColors:true}),[0,0,0],o),'地球昼夜面','亮面朝向太阳，暗面背向太阳。比较四个位置上北极附近受到的光照。')
  const pole=axis.map(v=>v*.77)
  part(k.rod(pole.map(v=>-v),axis.map(v=>v*(.77-.063)),.026,steel,o),'倾斜地轴','地轴相对轨道面的垂线倾斜约 23.5°，公转过程中指向近似不变。')
  part(named(k.mesh(capShape,orange,pole,o),'north'),'北极指向标','标出地轴的北端。夏至时北极一端倾向太阳，冬至时背向太阳。')
  const equator=k.group([0,0,0],o);equator.rotation.z=-tilt
  const parallel=(sign,shapes,color)=>{
   const cut=sign===Math.sign(sunLat[j])
   const wire=k.mesh(shapes[+cut],k.basic(color),[0,sign*wireR*sin(tilt),0],equator)
   if(cut)wire.rotation.y=a-PI/2
   return wire
  }
  part(parallel(0,guide,cream),'地球赤道','赤道平面垂直于地轴。春分和秋分时，太阳直射点都落在赤道上。')
  part(parallel(1,tropic,'#59d4c1'),'北回归线','这条纬线位于赤道以北约 23.5°。夏至时，太阳直射点到达这里。')
  part(parallel(-1,tropic,'#59d4c1'),'南回归线','这条纬线位于赤道以南约 23.5°。冬至时，太阳直射点到达这里。')
  const foot=toward.clone().multiplyScalar(r).toArray()
  const spot=named(k.mesh(spotShape,led(k,amber,.64),foot,o),'subsolar')
  spot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),toward)
  k.glow([0,0,0],amber,spotR*5,spot)
  part(spot,'太阳直射点','太阳光垂直照到地表的位置。比较它在四个节气分别落在哪条纬线上。')
  if(active){
   part(k.rod(toward.clone().multiplyScalar(r+spotR),toward.clone().multiplyScalar(R-.684),.022,k.basic(orange),o),'直射光线','这束光沿太阳和地心的连线照到地球，落点处的太阳在头顶正上方。')
   const halo=k.ring(.62,.029,led(k,amber),[0,-.49,0],o)
   part(halo,'节气定位环','圈出当前选中的公转位置。点选另一位置，追踪太阳直射纬度的变化。')
   k.tick(t=>halo.scale.setScalar(1+.055*sin(t*tau*2)))
  }
  k.label((j+1)+' · '+terms[j]+(active?'　'+latitude(sunLat[j]):''),[0,.25,0],active?amber:ice,o)
 }
}

function dialMark(h){
 // Bevel the ends of each stroke so neighbouring bars never overlap.
 const shape={0:'abcdef',1:'bc',2:'abdeg',6:'acdefg',8:'abcdefg'}
 const seg={a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]}
 const text=String(h),bars=[]
 for(const [i,d] of [...text].entries())for(const key of shape[d]){
  const [a,b]=seg[key],l=a?.048:.044,w=.011
  const x=.046*a+.13*(i-(text.length-1)/2),y=.1*b
  const ends=[[-l,0],[w-l,w],[l-w,w],[l,0],[l-w,-w],[w-l,-w]]
  bars.push(new T.Shape(ends.map(([u,v])=>new T.Vector2(x+(a?v:u),y+(a?u:v)))))
 }
 return plate(bars,.008)
}
function timezone(k,[h,z],s){
 k.view([-.19,.02,.16,0][s],.13,1.09)
 const result=local(h,z)
 const caseRing=turned([[1.484,.10],[1.59,.10],[1.59,.147],[1.561,.182],[1.507,.182],[1.484,.159],[1.484,.148]],64)
 const back=turned([[1.27,-.32],[1.27,-.345],[1.32,-.363],[1.439,-.363],[1.467,-.32]],72)
 const pin=new T.CylinderGeometry(.044,.044,.022,10).rotateX(PI/2)
 const track=(r,w)=>turned([[r+w,.148],[r+w,.156],[r-w,.156],[r-w,.148]],72)
 const pathR=.959,outer=track(pathR,.02),inner=track(.663,.011),grip=k.basic(ink,0)
 const marks=[0,6,12,18].map(dialMark)
 const screwMetal=k.mat(fog)
 // A flat hand clears the travelling bead. Its two circular ends
 // seat on the centre spindle and under the illuminated hour cap.
 const outline=new T.Shape()
 outline.absarc(0,1.29,.101,-2*PI/3,-PI/3,true)
 outline.lineTo(.13,.91);outline.lineTo(.045,.91)
 outline.absarc(0,0,.18,Math.acos(.25),PI-Math.acos(.25),true)
 outline.lineTo(-.045,.91);outline.lineTo(-.13,.91);outline.closePath()
 const handShape=plate(outline,.052,12)
 for(const j of range(2)){
  const hourValue=j?result.h:h,x=j?1.85:-1.85,g=k.group([x,0,0])
  const c=j?amber:ice
  const pt=(n,r,d=.178)=>[sin(n*tau/24)*r,cos(n*tau/24)*r,d]
  const shell=part(k.group(undefined,g),'钟壳与外框','左右两只钟采用相同大小的表盘，便于比较两个时区在同一时刻的指针位置。')
  disk(k,1.59,.42,ink,[0,0,-.11],shell)
  k.mesh(caseRing,steel,undefined,shell)
  k.mesh(back,steel,undefined,shell)
  const screws=new T.InstancedMesh(pin,screwMetal,6)
  for(let i=0;i<6;i++)screws.setMatrixAt(i,new T.Matrix4().setPosition(...pt(4*i,1.375,-.374)))
  shell.add(screws)
  disk(k,.309,.051,steel,[0,0,-.3455],shell)
  disk(k,.203,.08,teal,[0,0,-.411],shell)
  part(disk(k,1.484,.048,'#243f4d',[0,0,.124],g),j?'当地时间表盘':'UTC 基准表盘',j?'右盘给出基准时刻加上时区偏移后的当地时间，跨过零时还要核对日期。':'左盘采用协调世界时，一圈表示二十四小时。点选刻度可设定基准时刻。')
  const tracks=[k.mesh(outer,teal,undefined,g),k.mesh(inner,steel,undefined,g)]
  for(const track of tracks)track.userData.detached={side:T.DoubleSide}
  part(tracks,'读时内圈','两条同心圆围出时数标注区，沿同一半径向外可找到对应的整点刻度。')
  // Only the left face has individual hit targets.
  const fixed=j?new T.InstancedMesh(new T.BoxGeometry(),k.mat('#ffffff'),23):null
  if(fixed){
   g.add(fixed)
   part(fixed,'当地整点刻度','读右盘亮起的刻度。沿顺时针方向从二十三时再走一格，就到了次日零时。')
  }
  for(const i of range(24)){
   const active=hourValue===i,cardinal=i%6===0
   if(cardinal)part(k.mesh(marks[i/6],sand,pt(i,.809,.152),g),'四个整点数字','零、六、十二、十八时把表盘等分为四段，转过四分之一圈就是六小时。')
   const size=[active?.157:cardinal?.136:.078,cardinal?.356:.24,.06]
   if(fixed&&!active){
    const n=i<hourValue?i:i-1
    fixed.setMatrixAt(n,new T.Matrix4().makeRotationZ(-tau*i/24).scale(new T.Vector3(...size)).setPosition(...pt(i,1.286)))
    fixed.setColorAt(n,new T.Color(cardinal?sand:fog))
    continue
   }
   const tick=k.group(pt(i,1.286),g);tick.rotation.z=-tau*i/24
   part(tick,j?'当地整点刻度':'基准整点刻度',j?'读右盘亮起的刻度。沿顺时针方向从二十三时再走一格，就到了次日零时。':'左盘相邻刻度相差一小时。点选任一整点，两只钟会同时更新。')
   k.box(size,active?led(k,c,.5):cardinal?sand:fog,[0,0,0],tick)
   if(j===0){
    // The stage raycaster also sees layer 1. Keep the entire enlarged
    // touch target without submitting transparent faces to the camera.
    k.box([.28,.54,.12],grip,[0,0,0],tick).layers.set(1)
    k.bind(tick,0,i)
   }
  }
  if(!j)batchRigidParts({root:g},g)
  const hand=named(k.mesh(handShape,led(k,c,.29),[0,0,.341],g),'hand-'+j)
  hand.rotation.z=-hourValue*tau/24
  const tip=named(disk(k,.082,.038,k.basic(c),pt(hourValue,1.29,.386),g),'hour-'+j)
  part([hand,tip],j?'当地时间指针':'UTC 基准指针',j?'相对左盘指针，正时差顺时针推，负时差逆时针推。比较指针还要对照日期。':'指针标出两地换算的起点。只调整时区偏移时，这根指针保持不动。')
  part([disk(k,.214,.167,steel,[0,0,.2315],g),disk(k,.13,.057,k.basic(c),[0,0,.3955],g)],'指针转轴','表盘中心是指针转动的轴心。相邻整点对应的圆心角为十五度。')
  k.label((j?zone(z):'UTC')+'　'+hour(hourValue),[0,.65,.3],c,g)
  k.label(j?result.when+' · 当地时间':'基准日 · 点选刻度',[0,-.82,.3],c,g)
  const bead=named(light(k,[0,0,0],.054,c,g),'zone-bead-'+j)
  part(bead,j?'时差示踪点':'基准示踪点',j?'从基准时刻出发，按时差的正负方向移到当地时刻。时差为零时停在原处。':'从零时顺时针数到所选基准时刻，经过的每一格代表一小时。')
  const rise=j&&z?.028:0
  k.tick(t=>bead.position.fromArray(pt(j?h+t*z:h*t,pathR,.156+rise+.054)))
  if(rise){
   // A closed arc seats flat on the track and supports the bead to both ends.
   const a=PI/2-(h+Math.max(z,0))*tau/24,b=a+Math.abs(z)*tau/24
   const arc=new T.Shape()
   arc.absarc(0,0,pathR+.014,a,b,false)
   arc.absarc(0,0,pathR-.014,b,a,true)
   arc.closePath()
   part(k.mesh(plate(arc,rise,Math.abs(z)*2),led(k,orange),[0,0,.156+rise/2],g),'时差弧线','沿弧线数过的小时格数就是时差的绝对值。跨越零时的位置可提示日期变化。')
  }
 }
}

function shadow(k,[h,a],s){
 k.grounded=true
 k.view([.19,-.32,.02,0][s],[.21,.22,.07,.095][s],1.085)
 const unit=.81,l=shadowLength(h,a),L=l*unit
 const x=-.51-.45*L,y=-1.24,H=h*unit
 const top=[x,y+H,0],tip=[x+L,y,0],sun=[x-.747*cos(rad*a),y+H+.747*sin(rad*a),0]
 const left=-3.37,right=3.37
 part(k.soft([right-left,.21,1.49],ink,[0,y-.16,0]),'测影台底座','底座托住测影面，测量杆高时从上方的水平面起算。')
 part(named(k.soft([right-left-.08,.055,1.39],'#6c958b',[0,y-.0275,0]),'shadow-table'),'水平测影台','把地面看成平面，沿着地面从杆脚量到影尖，就能读出影长。')
 const marks=[[],[]]
 for(let i=0;i<=10;i++){
  const xx=x+unit*i/2
  if(xx>right-.1)break
  for(const sign of [-1,1])marks[i%2].push(new T.BoxGeometry(.026,.008,i%2?.12:.24).translate(xx,y+.004,sign*.499))
 }
 part(k.mesh(mergeGeometries(marks[0]),k.basic(cream)),'整米刻度','最左边的长刻线对准杆脚，表示零米。相邻两条长刻线相距一米。')
 part(k.mesh(mergeGeometries(marks[1]),k.basic(sand)),'半米刻度','短刻线把一米平分成两段。从长刻线量到相邻的短刻线是半米。')
 const rod=named(k.cyl(.061,.061,H,led(k,teal),[x,y+H/2,0]),'rod')
 part(rod,'竖直标杆','点选标杆改变高度。保持太阳高度角不变，比较高杆和矮杆的影长。')
 k.bind(rod,0,h%3+1)
 const foot=part(k.group([x,y,0]),'杆脚底座','底座固定标杆。杆的中心线与地面相交的位置是量影长的起点。')
 const seat=new T.Shape()
 seat.absarc(0,0,.171,PI/2,PI*1.5,false)
 seat.lineTo(0,-.061);seat.absarc(0,0,.061,PI*1.5,PI/2,true);seat.closePath()
 const support=k.mesh(plate(seat,.069),steel,[0,.0345,0],foot)
 support.rotation.x=-PI/2
 for(const sign of [-1,1])part(k.cyl(.024,.024,.017,ink,[-.085,.0775,sign*.081],foot),'固定螺钉','两枚螺钉把杆脚底座固定在测影台上，使测量时杆脚始终对准零刻度。')
 const cap=sunlightMarker(.081)
 part(k.mesh(cap,led(k,amber),top),'杆顶标记','金色标记的底面与杆顶齐平。沿着经过杆顶的光线看下去，就能找到影尖。')
 const b=named(light(k,sun,.224,amber),'sun')
 part(b,'太阳位置标记','点选太阳改变阳光照来的角度。图中太阳只指示方向，实际距离要远得多。')
 k.bind(b,1,a===75?30:a+5)
 const rays=rim(k,.301,.014,led(k,orange),[0,0,0],b)
 part(rays,'太阳外圈','转动的短线帮助辨认太阳标记。读太阳高度角时要看经过杆顶的那条长光线。')
 for(const i of range(12)){
  const p=i*tau/12
  k.rod([.315*sin(p),.315*cos(p),0],[.41*sin(p),.41*cos(p),0],.021,orange,rays)
 }
 // Clip the illustrated beam to the symbols. At a steep angle its lower
 // edge would otherwise run inside the rod before reaching the shadow.
 const ca=cos(a*rad),sa=sin(a*rad),length=H/sa,rayR=.018
 const rayAt=d=>[x+d*ca,y+H-d*sa,0]
 const clearRod=(.061+rayR*sa+.003)/ca
 part(k.rod(rayAt(-.747+.426),rayAt(-.085),rayR,k.basic(orange)),'入射光线','沿着橙色短线找到来光方向。改变太阳的位置，观察光线与水平面的夹角。')
 part(k.rod(rayAt(clearRod),rayAt(length-.077),rayR,k.basic(orange)),'杆顶光线','这条光线沿直线经过杆顶，落在地面上，标出了影子能伸到多远。')
 // Match the inner edge to all 32 facets on the shaded side of
 // the rod. The full measured width still begins on the rod centre line.
 const band=new T.BoxGeometry(L,.004,.122,1,1,32),points=band.attributes.position
 for(let j=0;j<points.count;j++){
  const phi=PI*points.getZ(j)/.122
  if(points.getX(j)<0)points.setX(j,-L/2+.061*cos(phi))
  points.setZ(j,.061*sin(phi))
 }
 band.computeVertexNormals()
 part(named(k.mesh(band,k.basic(ink),[x+L/2,y+.002,0]),'shadow'),'杆影','标杆挡住阳光，在地上留下影子。杆高不变时，太阳越高，影子越短。')
 const end=part(named(k.group(tip),'tip'),'影尖','影尖是量影长的终点。改变角度，看它在地面上向杆脚靠近还是远离。')
 k.mesh(new T.CylinderGeometry(.061,.061,.004,16,1,false,0,PI),amber,[0,.002,0],end)
 k.mesh(sunlightMarker(.061,32),led(k,amber),[0,.004,0],end)
 for(const sign of [-1,1])part(k.box([.024,.008,.305],amber,[0,.004,sign*.221],end),'影尖对准线','把影尖的位置引向两侧刻度，沿着这条线就能读出影长。')
 const radius=Math.min(.485,L*.55),wire=Math.min(.017,radius*.092)
 const begin=Math.asin((wire+.009)/radius),finish=a*rad-Math.asin((wire+.053)/radius)
 const arc=new T.TorusGeometry(radius,wire,8,32,finish-begin).rotateZ(begin).rotateY(PI)
 part(k.mesh(arc,orange,tip),'太阳高度角','图中小弧线画在影尖处，表示太阳光线与水平地面的夹角，也就是太阳高度角。')
 if(s===2){
  const u=Math.min(.16,L*.37)
  part(facet(k,[[x+u,y,.069],[x+u,y+u,.069],[x,y+u,.069],[x+u,y,.069],[x,y+u,.069],[x,y,.069]],teal),'直角标记','小方角表示杆与地面垂直。杆、杆影和经过杆顶的光线围成直角三角形。')
 }
 const photon=named(light(k,sun,.048,amber),'sun-tracer')
 part(photon,'光路示踪点','光点沿阳光照来的方向，先经过杆顶再到达影尖。移动快慢只作演示。')
 function trace(t){
  rays.rotation.z=t*PI
  photon.position.fromArray(lerp(sun,tip,t))
  // Keep the analytic path, fading into the source, rod and tip where
  // their finite sizes occlude the moving light.
  const d=t*(length+.747)-.747
  const room=d<0?Math.min(.747+d-.414,-d-.081):Math.min(d*ca-.061,length-d-.065,(length-d)*sa-.004)
  photon.visible=room>.003
  photon.scale.setScalar(clamp((room-.002)/.048,0,1))
 }
 trace(0)
 k.tick(trace)
 k.label('太阳高度角 '+a+'°',sun,amber)
 k.label(h+' m',[x,y+H*.43,0],ice)
 k.label('影长 '+(a===45?'':'约 ')+round(l)+' m',[x+L*.5,y,.17],cream)
}

function rainfall(k,[h,a],s){
 k.grounded=true
 k.view([.32,.56,-.31,.16][s],[.16,.54,.27,.26][s],a===4&&s===1?.95:1.06)
 const d=1.29,w=a*d,y=-1.29,H=.043*h,wall=1.18
 const box=named(k.group([0,y,0]),'tray')
 part(box,'集雨盘框架','立柱和底边固定住透明盘壁。点选集雨盘让框架变宽，同一场雨中接到的水更多，水深保持不变。')
 k.bind(box,1,a%4+1)
 part(k.soft([w+.24,.195,d+.24],ink,[0,-.1625,0],box),'盘底托座','从侧面看，深色托座在盘底下面，托住整个集雨盘。量水深时如果从托座底下量起，读数就会偏大。')
 part(named(k.box([w+.152,.065,d+.152],steel,[0,-.0325,0],box),'tray-floor'),'水平盘底','盘底平整，雨水能均匀铺开。找出盘底接触水的那一面，从这里向上量到水面，得到积水的深度。')
 // Let one surface define the exact depth. Keep just the four vertical
 // faces of the water volume, removing coincident transparent end caps.
 const volume=new T.BoxGeometry(w,H,d),sides=volume.index.array
 volume.setIndex([...sides.slice(0,12),...sides.slice(24)]);volume.clearGroups()
 part(named(k.mesh(volume,k.mat('#159aa6',.8,.08,.22),[0,H/2,0],box),'water'),'积水层','每平方米积一毫米深的水就是一升。看一格上方的水层有几毫米深，这一格就接到几升水。把各格水量相加得到总水量。')
 const top=k.mesh(new T.PlaneGeometry(w,d),k.mat('#47d7cb',.9),[0,H,0],box)
 top.rotation.x=-PI/2
 part(named(top,'water-surface'),'水面','水面到盘底的高度表示这场雨的降雨量。图中放大了水深，要对照盘壁上的毫米刻度读数。')
 const pane=k.mat('#a5ede7',.122,.2,.13)
 // The liquid reaches the inner edge of the pane. Keep its shared
 // transparent interface on the water alone to avoid coplanar faces.
 function glass(size,pos,inside){
  const g=new T.BoxGeometry(...size),faces=Array.from(g.index.array)
  faces.splice(6*inside,6)
  g.setIndex(faces);g.clearGroups()
  return k.mesh(g,pane,pos,box)
 }
 for(const b of [-1,1]){
  part([glass([w,wall-.044,.023],[0,wall/2,b*(d/2+.0115)],b<0?4:5),glass([.023,wall-.044,d+.046],[b*(w/2+.0115),wall/2,0],b<0?0:1)],'透明盘壁','盘壁竖直，开口和盘底能盛水的部分面积相同。透过侧壁看水面，读出的水深就是这场雨的降雨量。')
  for(const j of [.011,wall-.011]){
   const rail=k.box([w+.144,.022,.072],steel,[0,j,b*(d/2+.036)],box)
   const end=k.box([.072,.022,d],steel,[b*(w/2+.036),j,0],box)
   if(j>wall/2)part([rail,end],'接雨口边框','从上方沿边框的内侧看，围出的长方形就是接雨的开口。计算接雨面积时，只算开口里的方格。')
  }
 }
 for(const i of range(a+1)){
  const x=-w/2+d*i
  for(const b of [-1,1])part(k.box([i===0||i===a?.067:.038,wall-.044,.044],ink,[x,wall/2,b*(d/2+.045)],box),'盘壁立柱','立柱从底框接到上边框。沿立柱向上看，就能找到每一格接雨口的分界。')
  part(k.rod([x,wall+.022,-d/2-.036],[x,wall+.022,d/2+.036],.022,steel,box),'面积分格线','相邻两根横杆之间的开口面积是一平方米。数一数横杆之间有几格，接雨面积就有几平方米。')
 }
 for(const n of range(5))part(k.box([.21,.025,.016],(n+1)*5===h?k.basic(amber):steel,[w/2-.139,(n+1)*.215,d/2+.031],box),'水深刻度','从盘底向上，每格表示五毫米。找出和水面齐平的亮色刻线，从盘底数到这条线就能读出降雨量。')
 const cloud=k.group([0,1.22,0])
 part(cloud,'雨云','保持接雨面积不变，点选雨云改变降雨量。降雨量加倍时，每格的积水深度都加倍，总水量也随之加倍。')
 k.bind(cloud,0,h===25?5:h+5)
 const c=k.mat('#a7c2cc',1,.08,.65)
 const puff=new T.SphereGeometry(1,18,12)
 for(const i of range(2*a+1)){
  const x=-w/2+i*d/2,r=i%2?.536:.36
  k.mesh(puff,c,[x,i%2?.12:0,-.10],cloud).scale.setScalar(r)
  k.mesh(puff,c,[x*.85,-.058,.264],cloud).scale.setScalar(r*.76)
 }
 const rain=k.group(),count=a*9+h/5
 part(rain,'下落雨滴','雨滴演示雨水落进盘里的过程。降雨量要量积水的深度，不能靠数图里的雨滴。')
 const drops=named(new T.InstancedMesh(new T.CylinderGeometry(.012,.031,.168,9),led(k,'#16a7bd'),count),'drops')
 drops.frustumCulled=false
 rain.add(drops)
 // Measure the underside of the actual cloud once per path. A single
 // release height can leave a drop in midair or inside a rounded lobe.
 cloud.updateWorldMatrix(true,true)
 const ray=new T.Raycaster()
 ray.ray.direction.set(0,1,0).transformDirection(k.root.matrixWorld)
 const paths=range(count).map(i=>{
  const x=-w/2+d*(i%a+.09+.82*((i*.618+.121)%1))
  const z=(((i*.374+.581)%1)-.5)*d*.68
  ray.ray.origin.set(x,0,z).applyMatrix4(k.root.matrixWorld)
  const [hit]=ray.intersectObject(cloud)
  return {m:new T.Matrix4().setPosition(x,0,z),start:k.root.worldToLocal(hit.point).y-.084}
 })
 k.tick(t=>{
  paths.forEach(({m,start},i)=>{
   m.elements[13]=start-(start-y-H-.084)*((t*2+i*.2618)%1)
   drops.setMatrixAt(i,m)
  })
  drops.instanceMatrix.needsUpdate=true
 })
 k.label(h+' mm',[w/2,y+H,d/2],amber)
 k.label(a+' m²',[0,y+wall,-d/2],cream)
 k.label('共 '+h*a+' L',[-w/2,y+H/2,d/2],ice)
}

function seismic(k,[d],s){
 k.grounded=true
 k.view([-.31,.15,.22,.03][s],[.24,.1,.14,.21][s],1.08)
 const {p,delta}=arrivals(d)
 const z=.8,y=.64,a=[-2.42,-.91,z],b=[2.32,y,z]
 // A section of one homogeneous solid. The two coloured tracks have
 // identical lengths and are translated vertically to keep them legible.
 part(named(k.soft([6.28,2.048,1.5],'#9e7055',[0,y-1.126,0],undefined,.041),'seismic-rock'),'均匀固体剖面','把地下看成均匀固体，两种波各自以恒定速度沿直线传播。')
 part(named(k.soft([6.4,.17,1.62],ink,[0,y-2.235,0]),'seismic-base'),'剖面底座','底座标出展示范围的下沿。这里只研究震源到台站的直达波，不计反射波。')
 part(named(k.soft([6.3,.102,1.5],'#6a9861',[0,y-.051,0]),'surface'),'地表','台站位于地表，震源在地下。计算用的距离是两者的直线距离。')
 const seams=[]
 for(const i of range(32)){
  const x=((i*.382)%1-.5)*5.86,h=((i*.717)%1)*1.81-1.32
  const r=.031+.027*(i%3)
  seams.push(new T.BoxGeometry(Math.hypot(r,.03),.023,.007).rotateZ(Math.atan2(-.03,r)).translate(x+r/2,h-.015,.7535))
 }
 const grain=part(k.group(),'岩体纹理','短纹提示波穿过地下岩体。这里忽略岩性差异对波速的影响。')
 for(const i of [0,1]){
  const geo=mergeGeometries(seams.filter((_,j)=>j%2===i))
  k.mesh(geo,i?clay:sand,undefined,grain)
  k.mesh(geo,i?clay:sand,undefined,grain).rotation.y=PI
 }
 const post=named(k.group([b[0],y,.312]),'station')
 part(post,'地震台站','台站记录两种波先后到达的时刻。点选台站改变路程，模型随之调整比例。')
 k.bind(post,0,d===72?12:d+12)
 part(named(k.soft([1.04,.145,.82],ink,[0,.0725,0],post),'station-foot'),'台站基座','基座贴在地表，标出台站所在的位置。震源到台站的直线距离决定两种波的传播用时。')
 named(k.soft([.811,.47,.63],fog,[0,.38,0],post),'station-body')
 const panel=[k.soft([.586,.278,.062],ink,[0,.38,.346],post)]
 const cut=sqrt(.063**2-.02**2)
 part([k.cyl(.16,.267,.149,steel,[0,.6895,0],post),
  k.cyl(.02,.044,.284,ink,[0,.906,0],post),
  k.mesh(new T.SphereGeometry(.063,64,12,0,tau,0,Math.acos(-cut/.063)),orange,[0,1.048+cut,0],post)],
  '台站天线','天线用于传送台站的观测数据。图中的两条波路径穿过岩体，到达地表的台站。')
 const rear=[]
 for(const sign of [-1,1]){
  rear.push(k.box([.053,.286,.019],steel,[sign*.28,.38,-.3245],post))
  panel.push(disk(k,.102,.016,steel,[sign*.134,.38,.385],post))
 }
 part(panel,'到时显示面板','面板上有两个灯座，左侧对应纵波，右侧对应横波。两灯亮起的时间间隔就是到时差。')
 rear.push(k.box([.46,.272,.026],ink,[0,.38,-.328],post))
 for(const i of range(4))rear.push(k.box([.313,.021,.011],steel,[0,.29+i*.06,-.3465],post))
 part(rear,'台站后盖','后盖上的平行格栅朝向台站背面。转到另一面可看到记录地震波到时的两盏灯。')
 k.label('台站 · '+d+' km',[0,.6,.24],sand,post)
 const seat=.839,source=k.mesh(new T.SphereGeometry(.055,24,8,0,tau,0,PI/2).rotateX(PI/2),led(k,orange,.64),[a[0],a[1],seat])
 k.glow([0,0,0],orange,.39,source)
 const terminal=([x,y])=>disk(k,.18,seat-.75,ink,[x,y,(seat+.75)/2])
 part([terminal(a),source],'震源','地下发出地震波的位置。两种波在同一时刻从这里出发，便于比较传播用时。')
 part(terminal(b),'台站接收点','上下两条示意线都终止在这个圆盘上，表示两种波到达同一座台站。')
 k.label(s===3?'到时差 '+delta+' s':'震源',a,amber)
 for(const i of range(2)){
  const c=i?amber:ice,name=i?'S':'P',time=i?arrivals(d).s:p
  // The relief carries the track, its coloured rail and the travelling
  // sphere in three tangent layers, clear of the expanding source rings.
  const railR=.029,trackR=.045,pulseR=.095
  const shifted=([x,y])=>[x,y+(i?-.107:.107),seat+trackR]
  const start=shifted(a),end=shifted(b)
  const track=k.rod(start,end,trackR,ink)
  const path=k.rod(start,end,railR,k.basic(c))
  path.position.z+=trackR+railR
  part([track,path],name+' 波路径',i?'下方的线表示横波传播路径。两条线只为看清先后而错开，路程相同。':'上方的线表示纵波的直达路径。用传播距离除以每秒六千米，得到它的用时。')
  const pulse=named(light(k,start,pulseR,c),'front-'+name)
  part(pulse,name+' 波前沿',i?'横波在模型中的速度为每秒四千米。纵波到站后，横波还要继续前进。':'纵波在模型中的速度是横波的 1.5 倍，因此先到台站。')
  const lamp=named(disk(k,.078,.046,k.basic(c),[i?.134:-.134,.38,.416],post),'lamp-'+name)
  part(lamp,name+' 波到达灯',i?'横波到达时右灯亮。用这次到达的时刻减去左灯亮起的时刻，就得到时差。':'纵波到达时左灯先亮。从此时开始计时，直到右灯亮起。')
  k.label(name+' 波 '+time+' s',lerp(start,end,i?.68:.31),c)
  k.tick(t=>{
   const u=Math.min(1,t*(i?1:1.5))
   pulse.position.fromArray(lerp(start,end,u))
   pulse.position.z=path.position.z+railR+pulseR
   lamp.material.color.set(u===1?c:'#61777a')
  })
 }
 for(const i of range(3)){
  const o=k.mesh(new T.TorusGeometry(.278,.016,6,48),k.basic(amber,.7),[a[0],a[1],z-.012])
  part(o,'震源波纹','扩散的圆环提示振动从震源向外传播。判断到时要看两条路径上的波前。')
  k.tick(t=>{
   const u=(i/3+t)%1
   o.scale.setScalar(.83+u*1.48)
   o.material.opacity=.85*(1-u)
  })
 }
}

function plates(k,[m,v],s){
 k.grounded=true
 const along=m===3
 k.view(along?-.33:.18,[.51,.746,.46,.62][s],along?.873:.945)
 k.root.position.y=.34
 const base=-.82,depth=3.32,top=.27
 // Fixed section through a schematic crust. Only the marker motion is used
 // to measure displacement, so rock blocks never pass through one another.
 const edge=m===1?.18:.047,boundaryTop=m===1?.159:top
 part(named(k.soft([6.34,.39,depth+.08],'#b95631',[0,base-.195,0]),'rock-seat'),'岩块承托层','两侧岩块落在同一个承托面上。观察标记水平移动时，两侧岩块的高度保持不变。')
 part(k.soft([6.4,.132,depth+.14],ink,[0,base-.456,0]),'剖面底座','底座托住整个剖面。模型放大了地表标记的移动，实际位移要用速率和时间计算。')
 part(named(k.box([2*edge,boundaryTop-base,depth-.02],m===1?led(k,orange):ink,[0,(base+boundaryTop)/2,0]),'boundary'),boundaries[m-1]+'型边界',[
  '两支箭头都指向远离边界的一侧。沿垂直于边界的方向看，两个标记之间增加的距离等于两侧移动距离之和。',
  '两支箭头都指向边界。沿垂直于边界的方向看，两个标记之间缩短的距离等于两侧移动距离之和。',
  '两侧板块沿边界反向平移。比较标记的起点和终点，沿边界方向量出错动量，就能得到相对位移的大小。'
 ][m-1])
 const cut=sqrt(.105**2-.03**2)
 const globe=new T.SphereGeometry(.105,64,12,0,tau,0,Math.acos(-cut/.105))
 for(const i of range(2)){
  const sign=i?1:-1,c=i?amber:ice,x=sign*(1.54+edge/2)
  const g=named(k.group([x,0,0]),'rock-'+i)
  part(g,i?'右侧板块':'左侧板块',i?'以左侧标记为参照，观察右侧标记的位置变化。两侧的运动方向相反，所以相对速率等于两侧速率之和。':'点选岩块切换边界类型。把左侧标记当作参照，看右侧标记相对它是远离、靠近，还是沿边界错开。')
  k.bind(g,0,m%3+1)
  let floor=base
  for(const [h,col] of [[.34,'#724e45'],[.36,'#aa7254'],[.24,'#d99e68']]){
   k.soft([3.08-edge,h,depth],k.mat(col,1,.04,.7),[0,floor+h/2,0],g,.026)
   floor+=h
  }
  part(k.soft([3.08-edge,.15,depth],k.mat(i?'#956144':'#186661',1,.04,.7),[0,floor+.15/2,0],g,.026),'板块地表','两种颜色的顶面在边界两侧托住标记。从上方看标记沿地表移动的方向，分清运动是垂直于边界还是平行于边界。')
  const direction=along?[0,0,sign]:[sign*(m===2?-1:1),0,0]
  const at=(d,y)=>[x+d*direction[0],y,d*direction[2]]
  const len=.57+v*.085
  const shaft=named(k.arrow(at(-len,top+.25),at(len,top+.25),led(k,c,.43),.086),'arrow-'+i)
  part(shaft,'板块速度箭头','两支箭头在同一参照下指向相反。箭头旁的数字表示每侧每年移动多少厘米，把这个数乘十就得到单侧十年的位移大小。')
  k.bind(shaft,0,m%3+1)
  const mark=named(k.group(),'marker-'+i)
  part(mark,'地表位移标记','跟踪一侧标记的底脚从起点移到终点。两侧等速反向运动，所以每侧十年的位移大小是相对位移大小的一半。')
  part([k.cyl(.143,.143,.073,ink,[0,.0365,0],mark),k.cyl(.073,.092,.052,steel,[0,.099,0],mark)],'标记底脚','底脚贴着板块表面移动。沿箭头方向比较两个底脚在十年内各自走过的距离。')
  const stem=.486-cut-.125
  k.cyl(.03,.036,stem,ink,[0,.125+stem/2,0],mark)
  const lamp=part(k.mesh(globe,led(k,c,.64),[0,.486,0],mark),'位移示踪点','两根标杆顶端的亮点随底脚一起移动。把单侧速率调大，比较十年内两个亮点沿运动方向的相对位置变化。')
  k.glow([0,0,0],c,.525,lamp)
  const side=along?[-.49*sign,0,0]:[0,0,.55]
  k.tick(t=>mark.position.fromArray(at((t-.5)*.25*v,top).map((q,j)=>q+side[j])))
  k.label(v+' cm/年',at(len,top+.24),c)
 }
 k.label(boundaries[m-1]+'型边界',[0,.251,-1.42],cream)
 k.label('10 年 · '+20*v+' cm',[0,-.497,1.66],sand)
 if(m===1){
  const bubble=new T.SphereGeometry(.052,12,8),magma=led(k,amber)
  for(const i of range(8)){
   const p=k.mesh(bubble,magma,[0,0,(i-3.5)*.377])
   part(p,'岩浆上升示意','观察两侧标记分开时，边界处向上移动的亮点。在洋中脊等离散型边界，岩浆可沿裂隙上升，冷却后形成新的洋壳。')
   k.tick(t=>{
    const u=(i/8+t*2)%1
    p.position.y=boundaryTop+.24*u
    p.scale.setScalar(sin(PI*u))
   })
  }
 }else if(m===2){
  // Adjacent peaks share their saddle edge. Both flanks terminate at
  // the rock surface rather than hiding intersecting cones in the slabs.
  const faces=[[],[]],width=i=>.248+.028*(i%4)
  const section=i=>{
   const z=(i-4.5)*.355
   return [[-width(i),top,z],[0,top+(i===0||i===9?0:.102),z],[width(i),top,z]]
  }
  for(const i of range(9)){
   const [l,u,r]=section(i),[L,U,R]=section(i+1)
   const summit=[.039*(i%2?1:-1),top+.205+.113*(i%3),(i-4)*.355]
   faces[0].push(l,u,summit,l,summit,L,L,summit,U)
   faces[1].push(r,summit,u,r,R,summit,R,U,summit)
  }
  part([facet(k,faces[0],clay),facet(k,faces[1],sand)],'挤压隆起山脉','观察两支箭头相向的地方。大陆板块长期相互挤压，地壳可能隆起形成山脉。十年位移读数表示水平运动，不能用来推算山高。')
 }else{
  for(const i of range(8))part(k.box([.058,.026,.237],sand,[0,top+.013,(i-3.5)*.396]),'错动参照线','虚线沿转换型边界延伸。两侧标记沿虚线向相反方向滑过，比较错动量时要沿虚线方向量，不能直接量两点间的斜线。')
 }
}


// Revolve a radial section (radius, axial position) around the Z axis.
// The bore and both faces remain visible when the assembly is turned over.
function turned(section,segments=72){
 return new T.LatheGeometry(section.map(([r,z])=>new T.Vector2(r,z)),segments).rotateX(PI/2)
}
function bore(shape,x,y,r){
 const hole=new T.Path()
 hole.absarc(x,y,r,0,tau,true)
 shape.holes.push(hole)
}
function plate(shape,depth,curveSegments=16){
 return new T.ExtrudeGeometry(shape,{depth,steps:1,curveSegments,bevelEnabled:false}).translate(0,0,-depth/2)
}
function lens(k,p,r,depth,c,parent){
 const point=k.mesh(new T.SphereGeometry(r,20,10),led(k,c,.64),p,parent)
 point.scale.z=depth/r
 k.glow([0,0,0],c,r*5,point)
 return point
}

// Equal-module external spur gears. Split the involute at its exact pitch
// point, sampling by roll angle rather than radius near the base circle.
const moduleSize=.105,gearFace=.2015
function wheelProfile(z){
 const rp=z*moduleSize/2,base=rp*cos(20*rad),tip=rp+moduleSize,root=rp-1.25*moduleSize
 const inv=a=>Math.tan(a)-a
 const half=r=>PI/(2*z)+inv(20*rad)-inv(Math.acos(base/Math.max(base,r)))
 const points=[]
 const add=(r,a)=>points.push(new T.Vector2(r*cos(a),r*sin(a)))
 // Chord error grows as roll × (roll step)². Equal steps in roll^1.5
 // concentrate vertices toward the tip without missing the pitch point.
 const pitch=Math.tan(20*rad)**1.5,end=((tip/base)**2-1)**.75
 const count=23,split=Math.round(count*pitch/end)
 const flank=range(count+1).map(i=>{
  const u=i<split?pitch*i/split:pitch+(end-pitch)*(i-split)/(count-split)
  return i===split?rp:base*Math.hypot(1,u**(2/3))
 })
 const offsets=flank.map(half)
 const relief=Math.min(.013,.7*(base-root))
 for(const j of range(z)){
  const angle=j*tau/z
  const start=angle-offsets[0],finish=angle+offsets[0]
  add(root,start-relief/root)
  add(root+.293*relief,start-.293*relief/root)
  add(root+relief,start)
  for(let i=0;i<flank.length;i++)add(flank[i],angle-offsets[i])
  add(tip,angle)
  for(let i=flank.length-1;i>=0;i--)add(flank[i],angle+offsets[i])
  add(root+relief,finish)
  add(root+.293*relief,finish+.293*relief/root)
  add(root,finish+relief/root)
  add(root,angle+PI/z)
 }
 const outline=new T.Shape(points)
 const inner=.618*rp
 bore(outline,0,0,inner)
 const geometry=mergeVertices(plate(outline,2*gearFace,48).deleteAttribute('uv'),1e-6)
 // The flared ends of a spoke share the polygonal arcs of the hub and
 // rim. There is no solid bar extending through the shaft.
 const arc=(r,n)=>range(2*n+1).map(i=>new T.Vector2(r*cos((i-n)*tau/96),r*sin((i-n)*tau/96)))
 const rimArc=arc(inner,Math.ceil(Math.asin(.104/inner)*96/tau))
 const hubArc=arc(.31,6)
 const spoke=plate(new T.Shape([...rimArc,...hubArc.reverse()]),.24)
 // Round the exposed side only. Both edges sit flush against the rim.
 const r=.664*rp
 const mark=turned([[r+.016,0],[r+.016,.0065],[r+.0113,.0178],[r,.0225],[r-.0113,.0178],[r-.016,.0065],[r-.016,0]],96)
 return {rp,geometry,spoke,mark}
}
function toothWheel(k,{rp,geometry,spoke,mark},{washer,boltHead,socket,indicator,hub,boss,shaft,pin,seatMetal,headMetal},x,c,name){
 const gear=named(k.group([x,0,0]),name)
 const driver=name==='driver'
 const teeth=named(k.mesh(geometry,k.mat(c,1,.46,.281),[0,0,0],gear),'teeth')
 part(teeth,driver?'主动轮齿圈':'从动轮齿圈',driver?'左轮每转一圈有十八个齿经过啮合处。点选左轮改变输入转速。':'右轮的齿依次受到左轮推动。点选右轮改变齿数，比较它每分钟转过的圈数。')
 // Six rear fasteners and five front ones travel with this wheel alone.
 // The sixth front seat belongs to the counting marker.
 const seats=new T.InstancedMesh(washer,seatMetal,11),heads=new T.InstancedMesh(boltHead,headMetal,11)
 const pose=new T.Matrix4()
 for(const j of range(6)){
  const a=j*tau/6,g=k.group([0,0,0],gear)
  part(g,'轮辐','轮辐连接中心轮毂和外侧齿圈。同一个轮上的各部分一起转过相同的角度。')
  g.rotation.z=a
  k.mesh(spoke,c,[0,0,0],g)
  const bx=.762*rp*cos(a),by=.762*rp*sin(a)
  seats.setMatrixAt(j,pose.makeRotationY(PI).setPosition(bx,by,-.2105))
  heads.setMatrixAt(j,pose.setPosition(bx,by,-.2285))
  if(j){
   seats.setMatrixAt(5+j,pose.identity().setPosition(bx,by,.2105))
   heads.setMatrixAt(5+j,pose.setPosition(bx,by,.2285))
  }else{
   gear.add(seats,heads)
   part([seats,heads],'轮辐连接件','两面都能看到轮辐与齿圈的连接位置。比较传动比时，要数外缘的齿，不能数连接件。')
   const seat=k.mesh(socket,seatMetal,[bx,by,.2105],gear)
   const index=named(k.mesh(indicator,led(k,cream,.64),[bx,by,.2195+.0343*cos(PI/6)],gear),'index')
   k.glow([0,0,0],cream,.35,index)
   part([seat,index],driver?'主动轮计圈点':'从动轮计圈点',driver?'跟着左轮亮点看，亮点绕轴心一周就记一圈。再与右轮亮点比较转向。':'从同一侧观察，右轮亮点与左轮亮点转向相反。比较相同时间里两点各走几圈。')
  }
 }
 for(const side of [-1,1]){
  const band=k.mesh(mark,ink,[0,0,side*gearFace],gear)
  if(side<0)band.rotation.y=PI
  part(band,'齿圈内缘标线','标线沿齿圈内缘分布。观察时把它和外侧经过轮齿的节圆区分开。')
 }
 part([k.mesh(hub,ink,[0,0,0],gear),k.mesh(boss,c,[0,0,0],gear)],'轮毂','轮毂位于中央，将轴和轮辐连接起来，使同一齿轮的各部分同步转动。')
 part([k.mesh(shaft,steel,[0,0,0],gear),k.mesh(pin,ink,[0,0,0],gear)],'齿轮轴','两根平行轴确定齿轮的转动中心。右轮齿数改变时，模型也会调整轴间距。')
 return gear
}
function gears(k,[z,n],s){
 k.view([-.32,.06,0,.2][s],[.2,.1,.025,.16][s],z===36?.97:z===30?1.1:1.24)
 const left=18*moduleSize/2,right=z*moduleSize/2
 const seat=(r,segments)=>turned([[r,-.009],[.053,-.009],[.057,-.005],[.057,.005],[.049,.009],[r,.009],[r,-.009]],segments)
 const hardware={
  washer:seat(.028,12),
  boltHead:new T.CylinderGeometry(.042,.042,.018,6).rotateX(PI/2),
  // The socket and the lens share the same 24-sided ring 30° up from
  // the rear pole. Only the smaller spherical cap enters the aperture.
  socket:seat(.07*sin(PI/6),24),
  indicator:new T.SphereGeometry(.07,24,12).rotateX(PI/2).scale(1,1,.0343/.07),
  seatMetal:k.mat(ink),headMetal:k.mat(fog),
  hub:turned([[.255,-.281],[.285,-.281],[.31,-.256],[.31,.256],[.285,.281],[.255,.281],[.255,-.281]],96),
  boss:turned([[.17,-.313],[.234,-.313],[.255,-.292],[.255,.292],[.234,.313],[.17,.313],[.17,-.313]],96),
  shaft:turned([[.109,-.368],[.154,-.368],[.17,-.352],[.17,.352],[.154,.368],[.109,.368],[.109,-.368]],96),
  pin:new T.CylinderGeometry(.109,.109,.769,96).rotateX(PI/2)
 }
 const profile=wheelProfile(18)
 const a=toothWheel(k,profile,hardware,-right,sea,'driver')
 const b=toothWheel(k,z===18?profile:wheelProfile(z),hardware,left,orange,'follower')
 k.bind(a,1,n===100?20:n+20)
 k.bind(b,0,z===36?18:z+6)
 k.tick(t=>{
  a.rotation.z=-tau*n/60*t
  b.rotation.z=PI+PI/z-a.rotation.z*18/z
 })
 if(s===1||s===2){
  const pitch=(r,x,z,color)=>k.mesh(new T.TorusGeometry(r,.012,8,144),k.basic(color),[x,0,z])
  part([pitch(left,-right,.218,ice),pitch(right,left,.244,amber)],'啮合节圆','从正面看，两个节圆相切，可以看作沿彼此滚动而不打滑。齿距相同，齿数越多，节圆越大。')
 }
 k.label('18 齿 · '+n+' 转/分',[-right,.25,.34],ice)
 k.label(z+' 齿 · '+driven(z,n)+' 转/分',[left,.25,.34],amber)
}

function sheave(k,wheel,spin,R,ropeRadius){
 const body=new T.Shape(range(96).map(i=>new T.Vector2(.552*cos(i*tau/96),.552*sin(i*tau/96))))
 bore(body,0,0,.181)
 const bush=turned([[.076,-.1135],[.101,-.1135],[.101,.1135],[.076,.1135],[.076,-.1135]],24)
 const bushes=[]
 for(const i of range(6)){
  const x=.329*cos(i*tau/6),y=.329*sin(i*tau/6)
  bore(body,x,y,.101)
  bushes.push(bush.clone().translate(x,y,0))
 }
 k.mesh(mergeGeometries(bushes),ink,[0,0,0],spin)
 k.mesh(plate(body,.227,12),teal,[0,0,0],spin)
 // The hub shoulders stop .003 short of each hanger's inner face.
 const boss=turned([[.133,-.213],[.161,-.213],[.169,-.205],[.169,-.151],[.181,-.138],
  [.181,.138],[.169,.151],[.169,.205],[.161,.213],[.133,.213],[.133,-.213]],24)
 k.mesh(boss,steel,[0,0,0],spin)

 // Give the round rope a slightly larger circular seat, tangent at the
 // pitch radius minus the rope radius. The two flanks open out at 60°.
 const seat=.046,base=R-ropeRadius
 // Intersect neighbouring tangents. Inscribed chords would cut into the
 // rope on either side of the central point of contact.
 const tangent=seat/cos(PI/36)
 const flare=seat*sin(PI/3)+(.686-base-seat/2)/sqrt(3)
 // Seat the disc on flat lips. Its .552 edge clears the bore even when
 // the vertices of the disc pass the middle of the channel's facets.
 const cheek=[[.553,.1135],[.546,.1135],[.546,.122],[.566,.122],[.593,.142],
  [.67,.142],[.691,.122],[.691,.096],[.686,flare]]
 for(let i=6;i>0;i--){
  const a=(i-.5)*PI/18
  cheek.push([base+seat-tangent*cos(a),tangent*sin(a)])
 }
 const back=cheek.map(([r,z])=>[r,-z])
 const channel=turned([...back,[base,0],...cheek.reverse(),back[0]],96)
 // The groove is axisymmetric. Sample it in the rope's frame so every
 // contact edge matches its torus facet throughout the lift.
 part(k.mesh(channel,ink,[0,0,0],wheel),'绳槽挡边','从侧面看，两侧挡边之间有一道圆底槽。绳子贴着槽底绕过轮子下半圈，挡边限制绳子向两侧滑出。')
 const track=R*.75
 const trim=turned([[track-.017,0],[track+.017,0],[track+.017,.011],[track+.011,.017],
  [track-.011,.017],[track-.017,.011],[track-.017,0]],80)
 k.mesh(trim,fog,[0,0,.1135],spin)
 k.mesh(trim,fog,[0,0,-.1135],spin).rotation.x=PI
 const seatRing=k.mesh(new T.CylinderGeometry(.054,.058,.017,24).rotateX(PI/2),ink,[0,track,.139],spin)
 const cap=new T.SphereGeometry(.052,24,6,0,tau,0,PI/2).rotateX(PI/2)
 const point=k.mesh(cap,led(k,amber,.64),[0,track,.1475],spin)
 point.scale.z=.8
 k.glow([0,0,0],amber,.26,point)
 part([point,seatRing],'轮体转动标记','亮点随轮体绕轴转动。以轮心为参照，看到的是转动，以地面为参照还要加上升高。')
}

function hanger(k,wheel){
 const side=new T.Shape()
 const join=Math.acos(.075/.184)
 side.absarc(0,0,.184,-join,PI+join,false)
 side.lineTo(-.064,-.223);side.lineTo(-.083,-.702)
 side.lineTo(.083,-.702);side.lineTo(.064,-.223)
 bore(side,0,0,.132)
 const link=plate(side,.074,20)
 const shaft=[disk(k,.13,.58,steel,[0,0,0],wheel)]
 const head=new T.CylinderGeometry(.062,.062,.022,6).rotateX(PI/2)
 for(const sign of [-1,1]){
  const z=sign*.253
  const arm=k.mesh(link,steel,[0,0,z],wheel)
  const foot=k.soft([.242,.0595,.148],steel,[0,-.73175,z],wheel,.011)
  part([arm,foot],'吊架','两侧吊架上端套在轴上，底脚连着重物箱。轮轴上升多少，箱子就升高多少。')
  shaft.push(disk(k,.148,.034,ink,[0,0,sign*.307],wheel),k.mesh(head,fog,[0,0,sign*.335],wheel))
 }
 part(shaft,'滑轮轴','轴穿过轮心和两侧吊架，轴端的挡头限制它左右窜动。轮体绕轴转动，轴和重物一起上升。')
}

function pulley(k,[w,h],s){
 k.view([.34,-.18,.1,.0][s],[.09,.12,.046,.03][s],1.06)
 const R=.639,ropeRadius=.043,scale=.033,anchor=1.659,y=-.653,end=-.065
 const wheel=named(k.group([0,y,0]),'wheel')
 const spin=named(k.group([0,0,0],wheel),'spin')
 part(spin,'动滑轮轮体','绳子带动轮体绕轴旋转，轮心又和重物一起上升。观察轮心和轮缘运动的区别。')
 sheave(k,wheel,spin,R,ropeRadius)
 hanger(k,wheel)
 const weight=named(k.group([0,-1.016,0],wheel),'weight')
 part(weight,'重物箱','点选箱子改变物重。忽略滑轮重力，匀速提升时，两段绳的拉力之和等于物重。')
 k.bind(weight,0,w===120?40:w+20)
 k.soft([1.084,.509,.801],orange,[0,0,0],weight)
 for(const side of [-1,1])k.soft([.095,.541,.827],ink,[side*.332,0,0],weight)
 const support=k.soft([1.292,.121,.8],ink,[-R,anchor+.1605,0])
 const bolts=[]
 const screw=new T.CylinderGeometry(.06,.06,.043,6)
 for(const sign of [-1,1]){
  const x=-R+sign*.443
  bolts.push(k.cyl(.078,.078,.021,steel,[x,anchor+.0895,0]),
   k.mesh(screw,fog,[x,anchor+.0575,0]),k.mesh(screw,steel,[x,anchor+.2425,0]))
 }
 part([support,...bolts,k.cyl(.088,.144,.075,orange,[-R,anchor+.0625,0]),
  k.cyl(.088,.088,.025,steel,[-R,anchor+.0125,0])],'绳端固定座','左端绳头固定在支座上。轮心上升时，这一端的位置保持不变。')
 const rope=led(k,amber,.19)
 // The two open cylinders and the exact half torus share the same 32
 // cross-section vertices at each join, with vertical tangents.
 const arc=new T.TorusGeometry(R,ropeRadius,32,48,PI).rotateZ(PI)
 part(k.mesh(arc,rope,[0,0,0],wheel),'绕轮绳段','这段绳始终绕过半个轮周，弧长不变。比较绳长变化时，只需看两侧直绳。')
 const strand=new T.CylinderGeometry(ropeRadius,ropeRadius,1,32,1,true)
 const l=named(k.mesh(strand,rope,[-R,0,0]),'fixed-rope')
 const r=named(k.mesh(strand,rope,[R,0,0]),'free-rope')
 part(l,'固定端绳段','左侧绳段向上拉滑轮。上端固定，轮心升高多少，这段绳就缩短多少。')
 part(r,'自由端绳段','右侧绳段的拉力和左侧相等。左侧缩短多少，右侧就要加长多少。')
 const handle=named(k.group([R,end,0]),'handle')
 part(handle,'自由端拉柄','点选拉柄改变提升高度。拉柄既要跟上轮心，又要补足右侧增长的绳长。')
 k.bind(handle,1,h===25?5:h+5)
 k.soft([.497,.122,.369],ink,[0,.096,0],handle)
 k.cyl(.074,.105,.035,teal,[0,.0175,0],handle)
 k.cyl(.087,.087,.024,teal,[0,.169,0],handle)
 part(k.arrow([.41,-.229,0],[.41,.353,0],sea,.047,handle),'拉力箭头','沿箭头竖直向上拉。在这个理想模型里，匀速提升所需的力只有物重的一半。')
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
   const length=k.rod([x,beg,0],[x,beg+dist*scale,0],.021,col)
   const ends=[beg,beg+dist*scale].map(bound=>k.rod([x-.105,bound,0],[x+.105,bound,0],.035,col))
   part([length,...ends],x<0?'提升高度尺':'拉柄行程尺',x<0?'两条端线标出轮心的起止高度。轮心升高的距离就是重物上升的距离。':'两条端线标出拉柄的起止高度。拉柄的行程是重物提升高度的两倍。')
   k.label('行程 '+dist+' cm',[x,beg+dist*scale/2,0],col)
  }
 }
}


// Each half unit on the model is one metre along the simply supported span.
function bridge(k,[x,w],s){
 k.grounded=true
 k.view([-.18,.07,.0,.0][s],[.232,.132,.183,.236][s],1.02)
 const [L,R]=reactions(x,w),d=1.285
 part([k.soft([6.391,.164,d],ink,[0,.0,0]),named(k.soft([6.381,.047,d-.1],steel,[0,.1055,0]),'road')],'桥面板','水平桥面承受小车向下的载荷。这道题忽略桥梁自重，计算小车引起的支座反力。')
 const marks=new T.InstancedMesh(new T.BoxGeometry(.021,.008,.07),k.mat(sand),26)
 const pins=new T.InstancedMesh(new T.CylinderGeometry(.042,.042,.017,10).rotateX(PI/2),k.mat(ink),26)
 const braces=new T.InstancedMesh(new T.CylinderGeometry(.046,.046,Math.hypot(.5,.3565),10),k.mat(fog),24)
 k.root.add(marks,pins,braces)
 part(marks,'桥面距离刻度','从左支点起沿桥面每米设一道刻度。量到小车中心下方，得到载荷对左支点的力臂。')
 part([pins,braces],'桁架斜杆','斜杆在上下弦杆间构成三角形。把整座桥作为研究对象时，无需求各杆内力。')
 for(const sign of [-1,1]){
  const z=sign*d*.5
  const p=sign*3
  const chords=part(k.group(),'上下弦杆','沿桥长方向布置的弦杆与斜杆组成桁架，共同把桥面载荷传给两端支座。')
  k.box([6.307,.065,.083],sea,[0,-.48,z],chords)
  k.box([6.319,.083,.086],teal,[0,-.1235,z],chords)
  named(k.box([.285,.065,d-.083],sea,[p,-.48,0],chords),'bearing-beam-'+sign)
  for(const side of [-1,1])k.box([.094,.2825,.075],teal,[p,-.30625,side*d/2],chords)
  for(const j of range(13)){
   const a=-3+j*.5
   const index=j+(sign>0?13:0)
   marks.setMatrixAt(index,new T.Matrix4().setPosition(a,.133,sign*.523))
   pins.setMatrixAt(index,new T.Matrix4().setPosition(a,j%2?-.48:-.1235,z+sign*.05))
   if(j<12)braces.setMatrixAt(j+(sign>0?12:0),new T.Matrix4().makeRotationZ(Math.atan2(-.5,j%2?.3565:-.3565)).setPosition(a+.25,-.30175,z))
  }
  const pier=k.soft([.754,.6895,d+.032],steel,[p,-1.21225,0])
  const foot=k.soft([.955,.182,d+.188],ink,[p,-1.648,0])
  const cap=named(k.soft([.826,.107,d+.128],ink,[p,-.814,0]),'pier-cap-'+sign)
  part([pier,foot,cap],'桥墩与基础','桥墩托住支座，将桥梁传来的力传给地基。两座桥墩上方的支点相距十二米。')
  if(sign===1)part(named(disk(k,.124,d+.15,amber,[p,-.6365,0]),'roller-bearing'),'右端滚动支座','滚动支座允许桥端沿水平方向移动，在本题中只对桥提供竖直支反力。')
  else{
   const pin=named(k.group([p,-.5915,0]),'hinge-bearing')
   part(pin,'左端铰支座','铰支座允许桥端转动。以这里为力矩参考点，左支反力的力臂为零。')
   // Two cheeks rise from the saddle. The inverted middle lug seats
   // against the end beam and turns on the same pin, unlike the roller.
   const saddle=new T.Shape([[-.263,-.169],[.263,-.169],[.196,-.133],[-.196,-.133]].map(v=>new T.Vector2(...v)))
   k.mesh(plate(saddle,1.223),amber,undefined,pin)
   const pivot=-.027,r=.079,end=(d+.15)/2
   const lug=new T.Shape()
   lug.moveTo(-.134,-.106);lug.lineTo(.134,-.106)
   lug.absarc(0,0,.097,0,PI,false);lug.closePath()
   bore(lug,0,0,r)
   const ear=mergeVertices(plate(lug,.399,32).deleteAttribute('uv'))
   const leaves=new T.InstancedMesh(ear,k.mat('#ffffff'),3)
   for(const i of [-1,0,1]){
    leaves.setMatrixAt(i+1,new T.Matrix4().makeRotationZ(i?0:PI).setPosition(0,pivot,i*.412))
    leaves.setColorAt(i+1,new T.Color(i?amber:steel))
   }
   pin.add(leaves)
   // Match all 64 flats of the bore. Shoulders keep the pin captive
   // with .0035 of axial play beyond each outer cheek.
   const axle=turned([[.036,-end],[.087,-end],[.094,.008-end],[.094,-.615],[r,-.615],
    [r,.615],[.094,.615],[.094,end-.008],[.087,end],[.036,end],[.036,-end]],64).deleteAttribute('uv')
   k.mesh(axle,amber,[0,pivot,0],pin)
   for(const side of [-1,1])disk(k,.045,.021,ink,[0,pivot,side*(end+.0105)],pin)
  }
  const reaction=sign===1?R:L,base=[p,-1.61,.99]
  const arrow=named(k.arrow(base,[p,-1.014+reaction*.034,.99],led(k,sea,.33),.077),'reaction-'+(sign===1?'right':'left'))
  part(arrow,sign===1?'右支反力':'左支反力',sign===1?'右支反力对左支点的力臂为十二米。其力矩大小与载荷对左支点的力矩相等。':'左支座向上托住桥梁。竖直合力为零，用总载荷减去右支反力就得到左支反力。')
  k.label((sign===1?'右支力 ':'左支力 ')+reaction+' kN',[p,-.882,.91],ice)
 }
 const cart=named(k.group([(x-6)/2,.129,0]),'cart')
 part(cart,'载荷小车','拖动小车改变集中载荷的位置。小车停下后，比较两端支座读数如何随位置改变。')
 k.dragXY(cart,x=>({0:clamp(Math.round(6+x*2),2,10)}))
 named(k.soft([1.087,.118,.527],teal,[0,.236,0],cart),'chassis')
 named(k.soft([.862,.36,.721],orange,[0,.475,0],cart),'cargo')
 k.soft([.923,.082,.764],amber,[0,.696,0],cart)
 const tyre=turned([[.078,-.0785],[.129,-.0785],[.144,-.0635],[.144,.0635],[.129,.0785],[.078,.0785],[.078,-.0785]],32)
 const hub=new T.CylinderGeometry(.078,.078,.172,32).rotateX(PI/2)
 for(const sign of [-1,1]){
  named(disk(k,.033,.576,ink,[sign*.369,.144,0],cart),'axle')
  for(const side of [-1,1]){
   k.box([.082,.36,.032],ink,[sign*.221,.475,side*.3765],cart)
   const pos=[sign*.369,.144,side*.374]
   named(k.mesh(tyre,ink,pos,cart),'tyre')
   k.mesh(hub,fog,pos,cart)
  }
 }
 part(k.arrow([0,1.406+w*.008,0],[0,.777,0],led(k,orange),.079,cart),'集中载荷','把各车轮对桥的压力合成一个竖直向下的力。箭头指示方向，力的大小看千牛读数。')
 k.label(w+' kN · 拖动小车',[0,1.254,0],amber,cart)
 k.label('距左支点 '+x+' m',[(x-6)/2,-.223,.697],sand)
 const sweep=light(k,[-3,-.089,.79],.076,amber)
 part(sweep,s===1?'跨度示踪点':'力臂示踪点',s===1?'从左支点扫到右支点，标出两支座之间的跨度，也是右支反力对左支点的力臂。':'从左支点移动到载荷作用线，走过的水平距离就是载荷对左支点的力臂。')
 k.tick(t=>sweep.position.x=-3+(s===1?6:x/2)*t)
}

// Mesh the actual side port instead of running a closed tube through
// both moving columns. The connector lands on a curved cylinder wall.
function portWall(radius,top,column=false){
 const bottom=column?-.5:.05,port=column?.14:.182,arc=Math.asin(port/radius)
 const verts=[],normals=[],idx=[],lip=[],rim=[]
 // The port uses the same 32 angular samples as the connecting tube.
 // Each pair of strips meets at one vertex at either side of the hole.
 const segments=column?64:48
 const vertex=(x,y,z,cap=0)=>{
  normals.push(cap?0:x/radius,cap,cap?0:z/radius)
  return verts.push(x,y,z)/3-1
 }
 const quad=(a,b,c,d)=>idx.push(a,b,c,c,b,d)
 for(let i=0;i<=segments;i++){
  const a=arc+(tau-2*arc)*i/segments
  rim.push([radius*cos(a),radius*sin(a)])
 }
 for(let i=1;i<16;i++){
  const z=-port*cos(i*PI/16)
  rim.push([sqrt(radius*radius-z*z),z])
 }
 // Store the lip first. It is the only part of the scaled liquid
 // column that needs an attribute upload during the stroke.
 for(let i=0;i<32;i++){
  const y=.246+port*sin(i*PI/16),z=-port*cos(i*PI/16)
  lip.push(y)
  vertex(sqrt(radius*radius-z*z),y,z)
 }
 const sides=rim.map(([x,z])=>[vertex(x,bottom,z),vertex(x,top,z)])
 for(let i=0;i<rim.length;i++){
  const [a,b]=sides[i],[c,d]=sides[(i+1)%rim.length]
  // Split the adjacent long edges at the lateral tips of the hole.
  if(i===0)idx.push(a,16,c,16,d,c,16,b,d)
  else if(i===segments-1)idx.push(a,b,0,a,0,c,b,d,0)
  else if(i<segments)quad(a,b,c,d)
  else{
   const j=i-segments
   quad(a,(32-j)%32,c,31-j)
   quad(j,b,j+1,d)
  }
 }
 // The end face of the tube wall bridges the outer rim and the bore.
 if(!column){
  const start=verts.length/3
  for(let i=0;i<32;i++){
   const z=-.14*cos(i*PI/16),y=.246+.14*sin(i*PI/16)
   vertex(sqrt(radius*radius-z*z),y,z)
   const next=(i+1)%32
   quad(i,next,start+i,start+next)
  }
 }
 if(column)for(const sign of [-1,1]){
  const y=sign>0?top:bottom,center=vertex(0,y,0,sign)
  const cap=rim.map(([x,z])=>vertex(x,y,z,sign))
  for(let i=0;i<cap.length;i++){
   const a=cap[i],b=cap[(i+1)%cap.length]
   if(sign>0)idx.push(center,b,a)
   else idx.push(center,a,b)
  }
 }
 const geo=new T.BufferGeometry()
 const position=new T.Float32BufferAttribute(verts,3)
 geo.parameters={radiusTop:radius,radiusBottom:radius,height:top-bottom}
 geo.setAttribute('position',position)
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geo.setIndex(idx)
 if(column){
  // The column scales with the stroke. Counter-scale only the lip so
  // its world-space position stays locked to the stationary side port.
  position.setUsage(T.DynamicDrawUsage)
  geo.setHeight=height=>{
   for(let i=0;i<lip.length;i++)position.setY(i,bottom+lip[i]/height)
   position.clearUpdateRanges()
   position.addUpdateRange(0,lip.length*3)
   position.needsUpdate=true
  }
 }
 return geo
}
function portTube(radii,r,span){
 const geo=new T.CylinderGeometry(r,r,1,32,1,true).rotateZ(-PI/2)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const sign=Math.sign(p.getX(i)),R=radii[sign>0?1:0]
  p.setX(i,sign*(span-sqrt(R*R-p.getZ(i)**2)))
 }
 return geo
}
function hydraulics(k,[ratio,force],s){
 k.grounded=true
 k.view([.234,-.22,.124,0][s],[.205,.25,.149,.182][s],1.03)
 const [output,travel]=lift(ratio,force),span=1.51,base=-1.409,stroke=.91
 const fluid=k.mat('#00adb0',.826,.053,.184),glass=k.mat('#9adbd9',.147,.18,.138)
 const deck=named(k.soft([5.561,.045,2.149],steel,[0,base-.0225,0]),'hydraulic-deck')
 part([k.soft([5.898,.228,2.277],ink,[0,base-.159,0]),deck],'液压台底座','底座固定两个缸体，作为观察两侧活塞相对缸体上下移动的参照。')
 const tube=[[ -span,base+.246,0],[span,base+.246,0]]
 const radii=[.436,.436*sqrt(ratio)],axis=[0,base+.246,0]
 part(named(k.mesh(portTube(radii,.14,span),fluid,axis),'pipe-water'),'管内液体','两缸内的液体通过这里连为一体。在理想密闭系统中，施加的压强增量传到各处。')
 const pipe=named(k.mesh(portTube(radii.map(r=>r+.012),.182,span),glass,axis),'pipe-wall')
 const joint=turned([[.182,-.052],[.199,-.052],[.211,-.04],[.211,.04],[.199,.052],[.182,.052],[.182,-.052]],32).rotateY(PI/2)
 const joints=[-1,1].map(sign=>k.mesh(joint,steel,[sign*.328,base+.246,0]))
 part([pipe,...joints],'连通管与接头','管道密封两缸之间的通路。忽略泄漏和管壁形变，流出小缸的液体全部进入大缸。')
 const bead=light(k,[0,0,0],.077,ice)
 part(bead,'液流示踪点','小活塞压下时，光点提示液体从小缸流向大缸。光点的速度不表示压强变化的传播速度。')
 k.tick(t=>bead.position.fromArray(lerp(...tube,t)))
 const liner=k.mat('#9adbd9',.062,.18,.138)
 liner.side=T.FrontSide
 for(const i of range(2)){
  const x=i?span:-span,r=radii[i],bore=r+.004
  const begin=i?-.232:.441,step=i?stroke/ratio:-stroke,col=i?orange:teal
  const shell=named(k.group([x,0,0]),'cylinder-'+i)
  part(shell,i?'输出缸筒':'输入缸筒',i?'点选右缸改变截面积倍数。在相同压强增量下，作用面积越大，输出力越大。':'小缸筒限定输入端的横截面积。点选左缸改变输入力，比较压强增量。')
  k.bind(shell,i?0:1,i?(ratio===5?2:ratio+1):(force===30?10:force+5))
  const headY=begin+Math.max(step,0)+.104
  const sleeve=named(k.mesh(portWall(r+.012,headY-base),glass,[0,base,0],shell),'sleeve-'+i)
  if(i)sleeve.rotation.y=PI
  const band=(profile,m,y,name)=>named(k.mesh(turned(profile,64).rotateX(-PI/2),m,[0,y,0],shell),name)
  const land=[[r+.006,0],[r+.063,0],[r+.075,.012],[r+.075,.042],[r+.063,.05]]
  band([...land,[r+.006,.05],land[0]],steel,base,'collar-'+i)
  // The guide clears the upper plate at full extension and keeps the ram centred.
  band([...land,[.213,.05],[.19,.073],[.19,.09],[.182,.098],[.138,.098],
   [.138,.044],[r+.006,.044],land[0]],steel,headY,'collar-'+i)
  // A straight bore above the side port shares all 64 seal facets.
  const length=headY-base-.5
  band([[bore,0],[r+.008,0],[r+.008,length],[bore,length],[bore,0]],liner,base+.5,'liner-'+i)
  const column=portWall(r,.5,true)
  column.setHeight(begin-base)
  const water=named(k.mesh(column,fluid,[0,0,0],shell),'water-'+i)
  if(i)water.rotation.y=PI
  part(water,i?'大缸液柱':'小缸液柱',i?'大缸增加的液体体积与小缸排出的相同。截面积越大，液柱升高得越少。':'液体近似不可压缩。小缸排出的液体体积等于小活塞面积乘下压距离。')
  const piston=named(k.group([0,begin,0],shell),'piston-'+i)
  part(piston,i?'大活塞':'小活塞',i?'大活塞受到液体向上的推力。忽略自重与摩擦，输出力等于压强增量乘大活塞面积。':'小活塞把向下的力传给液体。用输入力除以小活塞面积，得到压强增量。')
  // Cover even the liquid vertices midway between two piston facets.
  const face=r/cos(PI/64)+.0002
  for(const y of [.021,.109])named(k.cyl(face,face,.042,ink,[0,y,0],piston),'piston-plate')
  named(k.cyl(bore,bore,.046,col,[0,.065,0],piston),'seal')
  const rod=i?.639:1.096
  part(named(k.cyl(.133,.133,rod-.07,fog,[0,rod/2+.095,0],piston),'ram'),'活塞杆','刚性活塞杆连接活塞和台面。同一侧台面的行程与活塞的行程相等。')
  const platform=k.cyl(r+.13,r+.13,.14,ink,[0,rod+.13,0],piston)
  const pad=k.cyl(r+.077,r+.077,.048,col,[0,rod+.224,0],piston)
  platform.name='platform';pad.name='pad'
  part([platform,pad],i?'升降平台':'下压台面',i?'大活塞顶起平台。面积放大几倍，平台上升距离就是输入行程的几分之一。':'输入端下压十二厘米。计算输入功时，要把这一距离换算成米再乘输入力。')
  const button=rod+.276
  if(i)part(k.arrow([0,button,0],[0,button+.712,0],led(k,orange),.076,piston),'输出力箭头','向上箭头表示平台能施加的力。输出力虽增大，行程却缩短，理想情况下两端做功相等。')
  else part(k.arrow([-.86,button+.144,0],[-.86,button-.65,0],led(k,sea),.076,piston),'输入力箭头','向下箭头标出对小活塞施力的方向。大小看牛顿读数，箭头长度不随力的大小变化。')
  k.tick(t=>{
   const y=begin+step*t
   piston.position.y=y;water.position.y=(y+base)/2;water.scale.y=y-base
   column.setHeight(y-base)
  })
  k.label(i?'输出 '+output+' N':'输入 '+force+' N',[0,button+.07,0],i?amber:ice,piston)
  k.label(i?'上升 '+travel+' cm':'下压 12 cm',[x,base+.362,r],i?amber:ice)
 }
}

export const atlasModels={contour,graticule,seasons,timezone,shadow,rainfall,seismic,plates,gears,pulley,bridge,hydraulics}

