import * as T from 'three'
import {oceanMap} from './earth-mask.js'
import {gold,mint,ivory,peach} from './primitives.js'
import {round} from './courses.js'
import {calculations as calc} from './college.js'
import {measure,trace} from './lesson-trace.js'
import {studyPart} from './study-part.js'

const {PI,sin,cos,sqrt,min,max}=Math,tau=PI*2
const O=[0,0,0],up=new T.Vector3(0,1,0)
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const amber='#ffda85',ice='#92fff0',deep='#1c5264',red='#ffa495'
const plus=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k)
const sweep=t=>t*t*(3-2*t)
const cycle=(x,lo,hi,step=1)=>x+step>hi+1e-8?lo:+(x+step).toFixed(6)
const choose=(k,node,index,value)=>{k.bind(node,index,value);return node}
const part=(name,note)=>(...nodes)=>studyPart(nodes.length===1?nodes[0]:nodes,name,note)
function sheet(k,points,color,opacity,parent){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 const faces=[]
 for(let i=2;i<points.length;i++)faces.push(0,i-1,i)
 geo.setIndex(faces);geo.computeVertexNormals()
 return k.mesh(geo,k.basic(color,opacity),O,parent)
}
function segment(k,r,m,parent,mark){
 const line=k.rod(O,[0,1,0],r,m,parent)
 mark?.(line)
 const a=new T.Vector3(),d=new T.Vector3()
 return (start,end)=>{
  a.fromArray(start);d.fromArray(end).sub(a)
  const len=d.length()
  line.visible=len>1e-6
  line.position.copy(a).addScaledVector(d,.5);line.scale.y=len
  if(line.visible)line.quaternion.setFromUnitVectors(up,d.normalize())
 }
}
function spark(k,point,color,r=.075,parent){
 const g=k.group(point,parent)
 k.ball(r,k.basic(color),O,g);k.glow(O,color,8*r,g)
 return g
}
function rim(k,r,x,color,thick=.018,parent){
 const o=k.mesh(new T.TorusGeometry(r,thick,8,80),color,[x,0,0],parent)
 o.rotation.y=PI/2
 return o
}

// A single line batch handles the fine graduations. No per-frame geometry allocation.
function ruling(k,segments,color,opacity=.72,parent=k.root){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(segments.flat(2),3))
 const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}))
 parent.add(lines)
 return lines
}
function enamel(k,color,glow=.32,metal=.36){
 const m=k.mat(color,1,metal,.21)
 m.emissive.set(color);m.emissiveIntensity=glow
 return m
}
// Both sides of these unlit, untextured overlays have identical RGB and
// alpha, with no depth writes. Draw both in one pass at the original
// transparent sort position. Lit and shaded shells keep their own passes.
function flatTint(k,color,opacity){
 const ink=k.basic(color,opacity)
 ink.forceSinglePass=true
 return ink
}
function lens(k,geometry,color,alpha=.7,parent=k.root,meshDensity=[0,0]){
 const mat=new T.ShaderMaterial({
  uniforms:{tone:{value:new T.Color(color)},strength:{value:alpha},density:{value:new T.Vector2(...meshDensity)}},
  vertexShader:`varying vec3 n;varying vec3 eye;varying vec2 st;
  void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);eye=-p.xyz;st=uv;
   gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:`varying vec3 n;varying vec3 eye;varying vec2 st;
  uniform vec3 tone;uniform float strength;uniform vec2 density;
  void main(){
   vec3 normal=normalize(n);
   float edge=pow(1.-clamp(abs(dot(normal,normalize(eye))),0.,1.),2.1);
   vec2 a=st*density;
   vec2 marks=abs(fract(a-.5)-.5)/max(fwidth(a),vec2(.0001));
   vec2 grid=(1.-smoothstep(vec2(.03),vec2(.9),marks))*step(vec2(1.),density);
   float light=pow(max(0.,dot(normal,normalize(vec3(-.48,.68,.59)))),52.);
   float glint=pow(max(0.,dot(normal,normalize(vec3(.7,-.28,.5)))),128.);
   vec3 hue=mix(tone,vec3(.76,.96,1.),min(.84,.42*edge+.6*light+.7*glint));
   gl_FragColor=vec4(hue,strength*min(1.,.07+.93*edge+.32*light+.37*glint+.22*max(grid.x,grid.y)));
   #include <colorspace_fragment>
  }`,
  side:T.DoubleSide,transparent:true,depthWrite:false
 })
 mat.forceSinglePass=true
 return k.mesh(geometry,mat,O,parent)
}
// A single draw call for all drifting tracers in a medium. Colour and point
// size are attributes so the glow can follow physically meaningful paths.
function lights(k,entries,parent=k.root,mark){
 const geom=new T.BufferGeometry()
 const pts=new T.Float32BufferAttribute(entries.flatMap(e=>e[0]),3)
 geom.setAttribute('position',pts)
 geom.setAttribute('hue',new T.Float32BufferAttribute(entries.flatMap(e=>new T.Color(e[1]).toArray()),3))
 geom.setAttribute('diameter',new T.Float32BufferAttribute(entries.map(e=>e[2]),1))
 const mat=new T.ShaderMaterial({
  vertexShader:`attribute vec3 hue;attribute float diameter;varying vec3 vColor;
  void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
   // The inspection camera uses pixel coordinates and a distant near-to-far range.
   gl_PointSize=isOrthographic ? clamp(diameter,7.,18.) : clamp(diameter*14.7/(-p.z),1.,50.);
   vColor=hue;
  }`,
  fragmentShader:`varying vec3 vColor;void main(){
   float r=length(gl_PointCoord-.5)*2.;
   if(r>=1.)discard;
   float core=1.-smoothstep(.2,.39,r);
   gl_FragColor=vec4(mix(vColor,vec3(1.),.45*core),core+.42*pow(1.-r,2.));
   #include <colorspace_fragment>
  }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false
 })
 const dots=new T.Points(geom,mat)
 mark?.(dots)
 dots.frustumCulled=false;parent.add(dots)
 return pts
}
function ruler(k,x,r,color,parent=k.root,count=48){
 const ticks=[]
 for(let i=0;i<count;i++){
  const a=tau*i/count,p=d=>[x,d*sin(a),d*cos(a)]
  ticks.push([p(r),p(r+(i%4?.047:.118))])
 }
 return ruling(k,ticks,color,.85,parent)
}
function slate(k,width,depth,stride,height){
 const g=k.group([0,height,0]),edge=k.basic('#0cb99d',.92),ticks=[],grid=[]
 k.soft([width,.083,depth],k.mat('#1d323b',.98,.41,.36),[0,-.055,0],g,.035)
 for(const d of [-1,1]){
  k.rod([-width/2+.045,0,d*(depth/2-.045)],[width/2-.045,0,d*(depth/2-.045)],.01,edge,g)
  k.rod([d*(width/2-.045),0,-depth/2+.045],[d*(width/2-.045),0,depth/2-.045],.01,edge,g)
  for(let i=0;i*stride<depth/2-.08;i++)grid.push([[-width/2+.06,0,d*i*stride],[width/2-.06,0,d*i*stride]])
  for(let i=0;i*stride<width/2-.08;i++)grid.push([[d*i*stride,0,-depth/2+.06],[d*i*stride,0,depth/2-.06]])
  for(let i=-40;i<=40;i++){
   const x=i*(width-.22)/80
   ticks.push([[x,0,d*(depth/2-.05)],[x,0,d*(depth/2-(i%5?.088:.14))]])
  }
  for(const e of [-1,1]){
   const x=d*(width/2-.055),z=e*(depth/2-.055)
   k.rod([x-d*.24,0,z],[x,0,z],.016,k.basic(ice),g)
   k.rod([x,0,z-e*.24],[x,0,z],.016,k.basic(ice),g)
   k.glow([x,0,z],mint,.52,g)
  }
 }
 ruling(k,ticks,ice,.65,g);ruling(k,grid,'#72acae',.54,g)
 return g
}
function ellipse(k,[a,c],step){
 const {b,d}=calc.ellipse(a,c),scale=2.13/a
 const board=studyPart(slate(k,5.16,2*b*scale+.47,scale,-.035),'椭圆绘图板','方格沿长轴和短轴排列。俯视并对照方格，可以比较两条半轴的长度。')
 studyPart(board.children.filter(o=>o.isLineSegments),'绘图板方格与刻线','相邻两条方格线相距一个长度单位。改变长半轴时，格距和椭圆会一起缩放。')
 for(const side of [-1,1])k.box([4.87,.038,.091],'#24353a',[0,-.1155,side*(b*scale+.06)],board)
 const f1=[-c*scale,0,0],f2=[c*scale,0,0],top=[0,0,-b*scale]
 const point=t=>[a*cos(t)*scale,0,-b*sin(t)*scale]
 k.view([.25,.1,.03,0][step],[.81,1,1.22,1.4][step],1.1)
 const steel=k.mat('#7ebeff',1,.65,.18),brass=enamel(k,'#ff9726',.62,.41)
 const grid=flatTint(k,ivory,.54)
 const axes=part('长短轴与刻度','两轴相交于椭圆中心。焦点落在长轴上，短轴所在的直线垂直平分两焦点的连线。')
 const axisY=-.034
 axes(k.rod([-2.5,axisY,0],[2.5,axisY,0],.012,grid),k.rod([0,axisY,b*scale+.19],[0,axisY,-b*scale-.19],.012,grid))
 const ticks=axes(new T.InstancedMesh(new T.CylinderGeometry(.009,.009,.1,12),grid,2*a+1))
 const tickPose=new T.Matrix4().makeRotationX(PI/2)
 for(let i=-a;i<=a;i++)ticks.setMatrixAt(i+a,tickPose.setPosition(scale*i,axisY,0))
 k.root.add(ticks)
 const loop=new T.CatmullRomCurve3(Array.from({length:120},(_,i)=>new T.Vector3(...point(i*tau/120))),true)
 studyPart(choose(k,k.mesh(new T.TubeGeometry(loop,240,.033,8,true),brass),0,cycle(a,5,7)),
  '椭圆轨迹','笔尖沿这条闭合曲线移动。曲线上每一点到两焦点的距离之和都等于长轴长度 '+d+'。')
 const pins=part('两枚焦点针','两枚针固定在横坐标 −'+c+' 和 '+c+' 处，相距 '+(2*c)+'。点选焦点针改变半焦距 c。')
 const fixtures=part('针座压环与螺母','金色压环坐在针座的台阶上，底面的螺母固定针座。沿长轴移动两组针座，焦距随之改变。')
 const caps=part('焦点针帽','俯视两枚红色针帽，它们的中心分别标出左焦点和右焦点。')
 // Trim the spherical caps to leave a flat seat on each pin.
 const arc=Math.acos((.202-.275)/.11)
 const cap=new T.LatheGeometry([new T.Vector2(0,.202),...sample(16,t=>
  new T.Vector2(.11*sin(arc*(1-t)),.275+.11*cos(arc*(1-t))))],32)
 const collar=new T.TorusGeometry(.106,.011,8,32),paint=enamel(k,'#ff3972')
 for(const [n,f] of [[1,f1],[2,f2]]){
  const pin=pins(choose(k,k.group(f),1,cycle(c,1,4)))
  // Broad shoulder on the board and retaining nut underneath.
  const profile=[[0,-.0485],[.117,-.0485],[.117,-.032],[.095,-.032],[.095,-.009],[.06,-.009],[.06,.041],
   [.046,.055],[.046,.101],[.057,.103],[.057,.107],[.046,.109],[.046,.157],[.064,.17],[.064,.202],[0,.202]]
  k.mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32),steel,O,pin)
  fixtures(k.mesh(new T.CylinderGeometry(.079,.079,.024,6),steel,[0,-.1435,0],pin))
  caps(k.mesh(cap,paint,O,pin));k.glow([0,.275,0],'#ff2775',.79,pin)
  fixtures(k.mesh(collar,brass,[0,-.021,0],pin)).rotation.x=-PI/2
  k.label('F'+(n===1?'₁':'₂'),[0,.15,0],red,pin)
 }
 const pen=choose(k,k.group(),0,cycle(a,5,7))
 studyPart(pen,'描点笔','用笔尖 P 拉紧细线。笔尖到达短轴顶点时，左右两段线等长，都等于长半轴 a。')
 const threads=part('两条焦半径','笔尖把细线分成 PF₁ 和 PF₂ 两段。一段变长时，另一段就缩短同样的长度。')
 const left=segment(k,.023,k.basic(ice),k.root,threads),right=segment(k,.023,k.basic(amber),k.root,threads)
 // The grip moves while the point stays on the ellipse. The brass stem
 // runs inside a blind socket, with a shoulder stop at the lowest setting.
 const turned=(profile,finish,parent)=>k.mesh(new T.LatheGeometry(
  profile.map(([r,y])=>new T.Vector2(r,y)),64),finish,O,parent)
 turned([[0,.014],[.012,.014],[.057,.194],[.061,.2],[.053,.198],
  [.053,.301],[.05,.304],[0,.304]],brass,pen)
 const grip=k.group(O,pen),rubber=k.basic(ice)
 studyPart(grip,'滑动笔套与握环','握环嵌在笔套的四道凹槽里。笔套沿笔杆滑动时，笔尖的位置保持不变。')
 const barrel=[[0,.309],[.0545,.309],[.0545,.204],[.0585,.2],[.072,.2],[.076,.204]]
 const grooves=[.24,.285,.33,.375]
 for(const y of grooves)barrel.push([.076,y-.013],[.063,y-.013],[.063,y+.013],[.076,y+.013])
 barrel.push([.076,.699],[.072,.704],[.0545,.704],[.0545,.685],[0,.685])
 turned(barrel,steel,grip)
 // The rings touch the groove floors and leave 0.001 at either shoulder.
 const bands=new T.InstancedMesh(new T.TorusGeometry(.075,.012,8,64),rubber,grooves.length)
 const seat=new T.Matrix4().makeRotationX(-PI/2)
 grooves.forEach((y,i)=>bands.setMatrixAt(i,seat.setPosition(0,y,0)))
 grip.add(bands)
 turned([[0,.688],[.053,.688],[.053,.706],[.068,.704],[.075,.708],
  [.075,.76],[.068,.765],[0,.765]],gold,grip)
 spark(k,[0,.025,0],ivory,.046,pen)
 k.label(step>1?'P · 短轴顶点':step===1?'两段和 = '+d:'P',O,ice,pen)
 if(step>=2){
  studyPart([sheet(k,[O,f2,top],mint,.17),k.rod(O,top,.028,mint),k.rod(O,f2,.022,gold),
   k.rod([0,0,-.13],[.13,0,-.13],.011,ivory),k.rod([.13,0,-.13],[.13,0,0],.011,ivory)],
   '半轴直角三角形','短半轴 b 和半焦距 c 是两条直角边。斜边是长为 a 的焦半径，因此 b² = a² − c²。')
  k.label(step===3?'b '+(Number.isInteger(b)?'= ':'≈ ')+round(b):'b',mul(top,.5),ice)
 }
 k.tick(t=>{
  const p=point(step>=2?PI/2:.91+tau*t)
  pen.position.set(...p)
  // Two grooves keep the threads distinct at either major-axis vertex.
  left([f1[0],.078,0],[p[0],.078,p[2]])
  right([f2[0],.132,0],[p[0],.132,p[2]])
  if(step>=2)grip.position.y=.031*sin(PI*t)**2
 })
}

function projectile(k,[v,a],step){
 k.grounded=true
 const {vx,vy,peak,flight,range}=calc.projectile(v,a)
 const s=min(5.7/range,3/peak),R=range*s,H=peak*s,y=-max(.77,H/2)
 const path=u=>[R*(u-.5),y+H*4*u*(1-u),0]
 k.view([-.23,.16,-.25,.03][step],[.28,.15,.34,.13][step],1.08)
 const hoopR=.139,hoopTube=.009,guideY=.046,guideR=.012
 const floor=y-(hoopR+hoopTube+guideY+guideR)
 const pitch=choose(k,k.group([0,floor,0]),0,cycle(v,12,28,2)),line=flatTint(k,ice,.81),marks=[]
 studyPart(pitch,'水平测距场','起点和落点的高度相同。沿地面刻线比较水平距离，刻度会随射程一起缩放。')
 k.soft([R+.84,.139,1.83],k.mat('#1c3535',.99,.39,.33),[0,-.07,0],pitch)
 const edge=k.basic('#00f4ed')
 for(const z of [-.858,.858]){
  k.rod([-R/2-.34,0,z],[R/2+.34,0,z],.018,edge,pitch)
  k.box([R+.48,.04,.13],deep,[0,-.1595,z*.78],pitch)
 }
 for(let i=0;i<=16;i++){
  const x=R*(i/16-.5)
  marks.push([[x,.006,-.793],[x,.006,.793]])
 }
 for(let i=0;i<=80;i++){
  const x=R*(i/80-.5)
  marks.push([[x,.006,.793],[x,.006,i%5?.74:.675]])
 }
 ruling(k,marks,ice,.48,pitch)
 const post=new T.CylinderGeometry(.021,.021,.105,12)
 const foot=new T.CylinderGeometry(.033,.04,.028,12),matrix=new T.Matrix4()
 for(const x of [-R/2,R/2]){
  const col=x>0?'#fc518c':'#02e5f3'
  const mark=x<0?part('抛出位置','球从这里以 '+a+'° 仰角飞出。计算位移时，以刚抛出时的球心为起点。'):
   part('落地位置','球心再次回到抛出高度时到达这里。量出它和抛出点的水平距离，就是射程。')
  const paint=k.basic(col)
  mark(k.ring(.224,.016,paint,[x,.015,0],pitch),
   k.ring(.32,.009,paint,[x,.015,0],pitch),k.cyl(.21,.21,.017,flatTint(k,col,.36),[x,.01,0],pitch))
  k.glow([x,0,0],col,.93,pitch)
  for(const geometry of [post,foot]){
   const pair=new T.InstancedMesh(geometry,paint,2)
   for(let i=0;i<2;i++)pair.setMatrixAt(i,matrix.makeTranslation(x,geometry.parameters.height/2,i?.859:-.859))
   pitch.add(pair);mark(pair)
  }
 }
 k.ring(.495,.012,line,[0,.012,0],pitch)
 // TubeGeometry normally divides by arc length. Here the parameter must
 // be flight time, since horizontal speed, not total speed, is constant.
 const curve=new T.Curve(),segments=176,sides=8
 curve.getPointAt=(t,out=new T.Vector3())=>out.fromArray(path(t))
 curve.getTangentAt=(t,out=new T.Vector3())=>out.set(R,4*H*(1-2*t),0).normalize()
 const tube=r=>new T.TubeGeometry(curve,segments,r,sides)
 const fixed=k.mesh(tube(.016),flatTint(k,'#ffcc70',.86))
 studyPart(fixed,'抛物线轨迹','忽略空气阻力，球在水平方向做匀速运动，在竖直方向做匀变速运动，合成的轨迹是抛物线。')
 const track=k.mesh(tube(.033),enamel(k,'#ffae16',.54,.2))
 const {position:points,normal:normals}=track.geometry.attributes
 // Both tubes use identical moving frames. The reference tube provides
 // the untouched normals for restoring the old endpoint after a seek.
 const initial=fixed.geometry.attributes.normal.array,stride=(sides+1)*3
 points.setUsage(T.DynamicDrawUsage);normals.setUsage(T.DynamicDrawUsage)
 let last=0
 function cut(i,t){
  const [x,y]=path(t),dy=4*H*(1-2*t)
  const angle=Math.atan2(dy,R)-Math.atan2(4*H*(1-2*i/segments),R)
  const c=cos(angle),s=sin(angle)
  for(let j=i*(sides+1);j<(i+1)*(sides+1);j++){
   const u=initial[3*j],v=initial[3*j+1],w=initial[3*j+2]
   const nx=c*u-s*v,ny=s*u+c*v
   normals.setXYZ(j,nx,ny,w)
   points.setXYZ(j,x+.033*nx,y+.033*ny,.033*w)
  }
  points.addUpdateRange(i*stride,stride)
  normals.addUpdateRange(i*stride,stride)
 }
 studyPart(track,'已经飞过的弧线','这段弧线从起点延伸到球的当前位置。弧长记录路程，水平投影才对应水平位移。')
 const flashes=part('等时位置点','把飞行时间分成十六等份。相邻点之间的水平距离相等，靠近顶点时竖直间距变小。')
 // A point sprite at the centre of the opaque trail loses its core to
 // depth testing. Give all sixteen intervals solid, raised endpoints.
 const beads=[],dots=new T.InstancedMesh(new T.SphereGeometry(1,16,12),k.basic(ivory),17)
 for(let i=0;i<=16;i++){
  const p=path(i/16),r=i%4===0?.064:i%2?.046:.053
  beads.push([p,i%2?amber:ivory,i%2?10:15])
  dots.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(...p))
 }
 k.root.add(dots);flashes(dots)
 lights(k,beads,k.root,flashes)
 const ball=choose(k,k.group(),1,cycle(a,20,70,5))
 studyPart(ball,'飞行中的球','观察球心的运动。上升时竖直速度逐渐减小，到顶点时球仍有向前的水平速度。')
 k.mesh(new T.SphereGeometry(.141,44,32),enamel(k,'#ff9830',.25,.15),O,ball)
 const seam=k.mat(deep),hoops=new T.InstancedMesh(new T.TorusGeometry(hoopR,hoopTube,8,56),seam,3)
 for(let j=0;j<3;j++)hoops.setMatrixAt(j,matrix.makeRotationY(j*PI/3))
 ball.add(hoops)
 k.ring(.14,.01,seam,O,ball);k.glow(O,gold,1.03,ball)
 const shadow=part('球的地面投影','沿竖线找到球在地面上的投影。它匀速前进，上升和下降阶段各走完全程的一半。')
 const guide=shadow(k.group(O,pitch))
 k.rod([0,guideY,-.831],[0,guideY,.831],guideR,k.basic(ice),guide)
 k.ring(.18,guideR,k.basic(amber),[0,guideY,0],guide)
 const vertical=segment(k,.01,flatTint(k,'#00977e',.95),k.root,shadow)
 const apex=k.label(step===2?'滞空 ≈ '+round(flight)+' s':'最高点 ≈ '+round(peak)+' m',path(.5),ice)
 const landing=k.label('水平射程 ≈ '+round(range)+' m',path(1))
 if(step===3){apex.pin=[0,-36];landing.pin=[0,36]}
 studyPart(k.rod([0,y,0],path(.5),.012,flatTint(k,ice,.55)),'最大上升高度','从抛出时球心所在的水平面量到轨迹顶点。最高点正好在水平射程的中点上方。')
 if(step===0){
  const origin=path(0),dx=vx/v*1.36,dy=vy/v*1.36
  studyPart(k.arrow(origin,plus(origin,[dx,dy,0]),ivory,.025),'初速度','球沿斜箭头的方向飞出。把这个速度投影到水平和竖直方向，就得到两个初速度分量。')
  studyPart(k.arrow(origin,plus(origin,[dx,0,0]),mint,.021),'初速度水平分量','水平分量等于初速大小乘以仰角的余弦。球在飞行中始终保持这一分量。')
  studyPart(k.arrow(origin,plus(origin,[0,dy,0]),peach,.021),'初速度竖直分量','竖直分量等于初速大小乘以仰角的正弦。它决定球能上升多高、多久达到最高点。')
  const p=t=>plus(origin,[.55*cos(t*a*PI/180),.55*sin(t*a*PI/180),0])
  studyPart([k.tube(sample(24,p),.014,k.basic(gold)),sheet(k,[origin,...sample(24,p)],gold,.33)],
   '抛出仰角','从水平线向上量到初速度方向。初速大小不变时，增大仰角会增大竖直分量，减小水平分量。')
  k.label('仰角 '+a+'°',origin,red)
 }else if(step===1)studyPart(k.arrow(path(.5),plus(path(.5),[1,0,0]),mint,.026),
  '顶点速度','最高点处竖直速度为零，速度只剩水平分量。重力加速度依然竖直向下。')
 else if(step===3)studyPart(k.arrow(path(0),path(1),mint,.02),
  '水平射程','箭头连接抛出点和同高落点。把水平速度乘以滞空时间，就能求得射程。')
 k.tick(t=>{
  const p=path(t)
  ball.position.set(...p);guide.position.x=p[0]
  vertical([p[0],floor+guideY+guideR,0],[p[0],p[1]-hoopR-hoopTube,0])
  const index=Math.ceil(t*segments)
  // Several seeks may occur before the renderer consumes these ranges.
  // Retain pending restores, coalescing to one upload if rendering stalls.
  if(points.updateRanges.length>16){
   for(const attr of [points,normals]){
    attr.clearUpdateRanges();attr.addUpdateRange(0,attr.array.length)
   }
  }
  if(last!==index)cut(last,last/segments)
  cut(index,t)
  last=index
  points.needsUpdate=normals.needsUpdate=true
  track.geometry.setDrawRange(0,index*sides*6)
 })
}
function derivative(k,[a,h],step){
 const {py,slope}=calc.derivative(a,h)
 k.view([.24,.08,.18,0][step],[.18,.08,.13,.02][step],1.04)
 const at=(x,y,z=0)=>[x,y-1.36,z],point=x=>at(x,x*x)
 const grid=k.basic('#5895ff',.37),axis=k.basic(ice,.72)
 const gridlines=part('函数坐标网格','网格的横纵间距各为半个单位。对照网格，读出两点之间的水平距离和竖直变化量。')
 const board=part('坐标板与背撑','两面显示同一组坐标。翻到背面时，沿横轴箭头读出 x 增大的方向，再比较两点的高度。')
 board(k.soft([5.314,3.86,.075],k.mat('#192c34',1,.36,.36),[0,.01,-.166]))
 for(const side of [-1,1])board(k.box([.095,3.6,.042],deep,[2.47*side,.01,-.2245]))
 const ticks=[]
 for(let j=-25;j<=25;j++)ticks.push([at(j/10,0,-.082),at(j/10,j%5?.033:.083,-.082)])
 const axes=part('函数坐标轴','横轴记录自变量 x，每小格为 0.1。纵轴记录函数值，向上为正方向。')
 studyPart(ruling(k,ticks,ice,.87),'横轴十分刻度','短刻线之间相距 0.1，长刻线之间相距 0.5。比较 P 和 Q 的横坐标，可以读出增量 h。')
 const guides=new T.InstancedMesh(new T.CylinderGeometry(.004,.004,1,8),grid,19)
 for(let i=-5;i<=5;i++)guides.setMatrixAt(i+5,new T.Matrix4().makeScale(1,3.74,1).setPosition(...at(i/2,1.37,-.122)))
 for(let i=-1;i<=6;i++)guides.setMatrixAt(i+12,new T.Matrix4().makeRotationZ(PI/2).scale(new T.Vector3(1,5,1)).setPosition(...at(0,i/2,-.113)))
 gridlines(guides);k.root.add(guides)
 axes(k.arrow(at(-2.6,0,-.082),at(2.64,0,-.082),axis,.016),k.arrow(at(0,-.52,-.082),at(0,3.36,-.082),axis,.016))
 // Keep the secant visible even when the two curves are almost tangent.
 const curve=sample(100,t=>point(3.6*t-1.8)),lineZ=.055,deltaZ=.09
 const core=k.tube(curve,.04,enamel(k,'#01e9ff',.47)),halo=k.tube(curve,.09,flatTint(k,'#248cff',.119))
 core.position.z=halo.position.z=-.012
 halo.scale.z=.48
 studyPart([core,halo],
  '平方函数图像','抛物线上每一点都满足 y = x²。沿曲线从左向右，切线斜率从负值经过零变为正值。')
 const P=point(a),Q=studyPart(spark(k,point(a+h),ice,.073),'邻近点 Q','拖动 Q 调整横坐标增量 h。让 Q 沿曲线靠近 P，可以观察割线转向切线。')
 const line=segment(k,.019,k.basic(amber),k.root,step===3?
  part('过 P 的切线','增量趋于零时，割线斜率 2a + h 趋于 2a。切线在 P 点的斜率就是这个极限。'):
  part('两点割线','直线穿过 P 和 Q。用两点的纵坐标之差除以横坐标之差，得到区间上的平均变化率。'))
 const hold=studyPart(spark(k,P,ivory,.111),'基准点 P','拖动 P 改变横坐标 a。选定位置后，求导就是求抛物线在这一点的切线斜率。')
 // Leave the drag anchors on the mathematical plane. The markers slide
 // on separate shallow layers even as Q approaches P to within 0.001.
 for(const [node,z] of [[hold,.125],[Q,.178]]){
  node.children[0].scale.z=.17
  for(const child of node.children)child.position.z=z
 }
 k.dragXY(hold,x=>({0:x}))
 k.dragXY(Q,x=>({1:x-a}))
 const run=segment(k,.011,ivory,k.root,part('横坐标增量','从 P 水平量到 Q 所在的竖线，得到正增量 h。计算差商时，分母 h 必须非零。'))
 const rise=segment(k,.011,peach,k.root,part('函数值变化量','从 P 的高度竖直量到 Q，朝上取正、朝下取负。把这个变化量除以 h 得到割线斜率。'))
 if(step===0)trace(k,t=>at(a+h*t,(a+h*t)**2,.27))
 if(step===1)measure(k,[at(a,py,.27),at(a+h,py,.27),at(a+h,(a+h)**2,.27)])
 k.label('P('+a+', '+py+') · 拖动',P)
 k.label('y = x²',point(-1.72),ice)
 if(step<3)k.label('Q',O,ice,Q)
 else k.label('切线斜率 '+slope,at(a+(a>0?-.6:.6),py+(a>0?-.6:.6)*slope),amber)
 const end=(m,sign,reach=2.52)=>{
   const span=m*sign>0?(3.18-py)/(sign*m):m*sign<0?(-.49-py)/(sign*m):10
   const dx=sign*min(span,reach-sign*a)
   return at(a+dx,py+m*dx,lineZ)
 }
 if(step===3)measure(k,[-1,1].map(side=>plus(end(slope,side),[0,0,.19])))
 // Rear plotting surface, inside the two braces. Keep world x unchanged:
 // from behind the board the positive x arrow points to the viewer's left.
 k.rearZ=-.22
 const back=board(k.group()),marks=[]
 const tint=color=>{const m=k.basic(color);m.side=T.BackSide;return m}
 for(let i=-4;i<=4;i++)if(i)marks.push([at(i/2,-.49),at(i/2,3.2),.009,-.207,'#245668'])
 for(let i=-1;i<=6;i++)if(i)marks.push([at(-2.34,i/2),at(2.34,i/2),.009,-.207,'#245668'])
 for(let i=-23;i<=23;i++)if(i)marks.push([at(i/10,0),at(i/10,i%5?.046:.098),.011,-.208,ice])
 const axisMark=(a,b)=>marks.push([a,b,.019,-.209,'#72cfc9'])
 axisMark(at(-2.34,0),at(2.34,0));axisMark(at(0,-.49),at(0,3.2))
 for(const s of [-1,1]){
  axisMark(at(2.22,.064*s),at(2.34,0))
  axisMark(at(.064*s,3.08),at(0,3.2))
 }
 const increments=step===1||step===2
 const strokes=new T.InstancedMesh(new T.PlaneGeometry(),tint('#ffffff'),marks.length+(increments?3:1))
 const pose=new T.Matrix4()
 function stroke(i,start,finish,width,z){
  const dx=finish[0]-start[0],dy=finish[1]-start[1],s=width/(Math.hypot(dx,dy)||1)
  pose.set(dx,-dy*s,0,start[0]+dx/2,dy,dx*s,0,start[1]+dy/2,0,0,1,z,0,0,0,1)
  strokes.setMatrixAt(i,pose)
 }
 marks.forEach(([p,q,w,z,c],i)=>{stroke(i,p,q,w,z);strokes.setColorAt(i,new T.Color(c))})
 const index=marks.length
 strokes.setColorAt(index,new T.Color(amber))
 if(increments){
  strokes.setColorAt(index+1,new T.Color(ivory))
  strokes.setColorAt(index+2,new T.Color(peach))
 }
 strokes.instanceMatrix.setUsage(T.DynamicDrawUsage)
 back.add(strokes)
 const rearCurve=k.mesh(core.geometry,k.basic('#01e9ff'),[0,0,-.214],back)
 rearCurve.scale.z=.055
 const rearP=k.mesh(new T.CircleGeometry(.104,32),tint(ivory),[0,0,-.227],hold)
 const rearQ=k.mesh(new T.CircleGeometry(.07,32),tint(ice),[0,0,-.23],Q)
 // Pick the visible face without moving the original drag anchors.
 strokes.onBeforeRender=(_renderer,_scene,camera)=>{
  const rear=camera.position.z<-.204
  k.controls.get(hold).project.planeZ=rear?rearP.position.z:0
  k.controls.get(Q).project.planeZ=rear?rearQ.position.z:0
 }
 k.tick(t=>{
  const dh=step===3?0:step===2?h*(1-.99*sweep(t)):h
  const m=slope+dh
  line(end(m,-1),end(m,1))
  const q=point(a+dh),right=at(a+dh,py,deltaZ)
  Q.visible=step!==3;Q.position.set(...q)
  stroke(index,end(m,-1,2.34),end(m,1,2.34),.032,k.rearZ)
  if(increments){
   run(at(a,py,deltaZ),right);rise(right,at(a+dh,(a+dh)**2,deltaZ))
   stroke(index+1,P,right,.021,-.222)
   strokes.count=index+2
   if(Math.abs(right[1]-q[1])>1e-6){
    stroke(index+2,right,q,.021,-.224)
    strokes.count++
   }
  }
  else{run(O,O);rise(O,O)}
  strokes.instanceMatrix.needsUpdate=true
 })
}

// Grow the centreline only. Scaling the entire torus would flatten its
// cross-section and let the last sampling ring swallow the moving edge.
function sectionRim(k,parent,tube){
 const hoop=studyPart(rim(k,1,0,k.basic('#ffdb61'),tube,parent),'移动截面边缘',
  '金色圆环沿圆锥侧面移动。它与取样圆周对齐时，移动截面的半径恰好等于这一片圆盘的半径。')
 const g=hoop.geometry,{position,normal}=g.attributes
 const unit=position.array.map((v,i)=>v-tube*normal.array[i])
 position.setUsage(T.DynamicDrawUsage)
 g.boundingSphere=new T.Sphere(new T.Vector3(),1+tube)
 return r=>{
  for(let i=0;i<position.array.length;i+=3){
   position.array[i]=r*unit[i]+tube*normal.array[i]
   position.array[i+1]=r*unit[i+1]+tube*normal.array[i+1]
  }
  position.needsUpdate=true
  g.boundingSphere.radius=r+tube
  if(g.boundingBox)g.computeBoundingBox()
 }
}
function disks(k,[L,n],step){
 const {sum,exact}=calc.disks(L,n),W=.92*L,R=W/2,left=-R
 k.view([.38,.68,.43,.25][step],[.34,.28,.24,.21][step],L===2?1.4:L===3?1.19:1.04)
 const sweepGroup=k.group(),edge=k.basic(amber),axis=k.basic(ivory,.83)
 const A=[left,0,0],B=[R,0,0],C=[R,R,0]
 const spindle=k.arrow([left-.43,0,0],[R+.7,0,0],axis,.016)
 const cone=lens(k,new T.CylinderGeometry(R,0,W,96,1,true),'#01caff',step===3?.96:.7,k.root,[18,step===0?10:0])
 cone.rotation.z=-PI/2
 studyPart(cone,'圆锥侧面','直线段 y = x/2 绕横轴旋转一周，扫出圆锥侧面。离锥顶越远，截面半径越大。')
 const baseTube=step>1?.014:.029,sectionTube=.026
 studyPart(choose(k,rim(k,R,R,k.basic('#009477'),baseTube),0,cycle(L,2,4)),
  '底面圆周','区间的右端是 x = '+L+'。这条圆周的半径等于区间长度的一半，也是所有截面半径中的最大值。')
 studyPart(ruler(k,R,R+max(baseTube,sectionTube)+.006,'#036a6c'),'底面角度刻线','一周分成 48 小格，长刻线相隔 30°。沿圆周看一圈，底面半径保持不变。')
 choose(k,sweepGroup,0,cycle(L,2,4))
 studyPart(spindle,'旋转轴','圆盘垂直于横轴，沿轴方向的厚度为 Δx。轴上的箭头指向横坐标增大的方向。')
 studyPart(spark(k,A,amber,.078),'圆锥顶点','锥顶是横坐标的零点。这里的截面半径为零，沿横轴向右移动，半径逐渐增大。')
 if(step===0){
  sheet(k,[A,B,C],'#ff9b0c',.64,sweepGroup)
  k.rod(A,C,.036,enamel(k,'#ff8e10'),sweepGroup);k.rod(B,C,.024,ivory,sweepGroup)
  const lines=[]
  for(let j=1;j<12;j++)lines.push([[left+W*j/12,0,0],[left+W*j/12,R*j/12,0]])
  studyPart(ruling(k,lines,amber,.56,sweepGroup),'旋转三角形的截线','每条截线垂直于横轴，绕轴一周扫出一个圆面。截线越长，圆面的面积越大。')
  spark(k,C,amber,.061,sweepGroup)
  studyPart(sweepGroup,'旋转三角形','三角形内的竖线绕横轴旋转，分别扫出半径为 x/2 的圆面。整个三角形扫出实心圆锥。')
  k.label('y = x/2',C,amber,sweepGroup)
  k.label('旋转轴 x',[R+.67,0,0],ice)
  k.tick(t=>sweepGroup.rotation.x=tau*t)
 }else{
  studyPart(k.rod(A,C,.02,edge),'圆锥母线','沿母线读出截面半径 x/2。在每个小区间内，母线在右端对应的点离旋转轴最远。')
  const rims=part('右端取样圆周','圆周经过母线上的取样点。把这里的截面积乘以整个小区间的宽度，得到一片圆盘的体积。')
  const count=step===1?1:n,markers=[]
  for(let j=0;j<count;j++){
   const i=step===1?Math.ceil(n*.63):j+1,x=left+W*i/n,r=R*i/n
   const color=step===1?'#fb672f':new T.Color().setHSL(.74-.32*i/n,.98,.51)
   const sides=64,geometry=new T.CylinderGeometry(r,r,W/n,sides)
   if(j){
    // The preceding disk already owns the shared circular interface.
    // Keep the uncovered annulus on this disk's left, with the original
    // thickness and radius. This avoids pairs of coincident alpha faces.
    const bottom=geometry.groups.at(-1),pos=geometry.attributes.position
    const ids=Array.from(geometry.index.array.slice(0,bottom.start))
    const first=geometry.index.getX(bottom.start+2),inner=R*j/n
    for(let u=0;u<sides;u++){
     const a=tau*u/sides,c=first+u,next=first+(u+1)%sides,outer=first+sides+u
     pos.setXYZ(c,inner*sin(a),-W/(2*n),inner*cos(a))
     ids.push(outer+1,outer,c,outer+1,c,next)
    }
    geometry.setIndex(ids);bottom.count=6*sides
   }
   const skin=k.mat(color,step===1?.67:step===2?.33:.115,.1,.3)
   const disk=k.mesh(geometry,skin,[x-W/(2*n),0,0])
   disk.userData.assembly={name:'右端点截面圆盘',note:'用小区间右端点的函数值作半径，圆盘厚度为 '+L+'/'+n+'。各段体积相加得到上估计。'}
   disk.rotation.z=-PI/2
   choose(k,disk,1,cycle(n,4,30,2))
   // The base circle already marks the last right endpoint.
   if(i<n){
    const hoop=new T.TorusGeometry(r,min(.018,W/n*.12),6,64)
    const band=rims(k.mesh(hoop,flatTint(k,step===1?amber:color,step===3?.64:.93),[x,0,0]))
    band.rotation.y=PI/2
   }
   markers.push([[x,r,0],amber,12])
   if(step===1){
    studyPart(k.rod([x,0,0],[x,r,0],.024,edge),'截面半径','这条线段一端在轴上，另一端在母线上。用长度 x/2 求得截面积 πx²/4。')
    trace(k,t=>[x,r*cos(tau*t),r*sin(tau*t)])
    k.label('截面半径 x/2',[x,r,0])
   }
  }
  const samples=part('母线取样点','在每个小区间的右端读取母线高度。这个高度就是对应圆盘的半径。')
  const dots=samples(new T.InstancedMesh(new T.SphereGeometry(min(.043,W/n*.47),12,8),edge,count))
  const pose=new T.Matrix4()
  markers.forEach(([p],i)=>dots.setMatrixAt(i,pose.makeTranslation(...p)))
  k.root.add(dots)
  lights(k,markers,k.root,samples)
  k.label(step===1?'Δx = '+L+'/'+n:step===2?'上估计 ≈ '+round(sum):'体积 ≈ '+round(exact),[R,-.22,R],ice)
  k.label('L = '+L,[R+.37,0,0])
  if(step>1){
   const g=studyPart(k.group(),'移动截面','圆面沿横轴移动时，半径随横坐标连续增大。对截面积 πx²/4 积分就得到精确体积。')
   const marker=k.basic(amber,.32)
   marker.forceSinglePass=true
   const disk=k.mesh(new T.CircleGeometry(1,64),marker,O,g)
   disk.rotation.y=PI/2
   disk.renderOrder=1
   const resize=sectionRim(k,g,sectionTube)
   k.tick(t=>{
    const u=.2+.8*t,r=u*R
    g.position.x=left+W*u
    disk.scale.set(r,r,1)
    resize(r)
   })
  }
 }
}
// Narrow the tail where the arrows leave the same spherical origin. Even
// at 30 degrees the two shafts then clear each other from the first ring.
function crossArrow(k,end,color,r,parent){
 const g=k.group(O,parent),dir=new T.Vector3(...end)
 const length=dir.length(),neck=length-min(.32*length,6*r),start=sqrt(.094**2-.018**2)
 g.quaternion.setFromUnitVectors(up,dir.normalize())
 k.mesh(new T.CylinderGeometry(r,.018,neck-start,16),color,[0,(start+neck)/2,0],g)
 k.cyl(0,2.6*r,length-neck,color,[0,(neck+length)/2,0],g)
 return g
}
function cross(k,[degrees,b],step){
 const {x,y,angle,area}=calc.cross(degrees,b)
 // Right-handed frame: mathematical (x,y,z) is displayed as (x,z,-y).
 const A=[2,0,0],B=[x,0,-y],C=plus(A,B),Z=[0,area*.66,0]
 const g=k.group([-C[0]/2,step<2?-.04:-area*.33,y/2])
 const panel=studyPart(slate(k,4.55,2.86,.5,g.position.y-.151),'向量参考平面','从侧面看，底板与两条向量所在的平面平行。改变夹角时，a 和 b 仍在同一平面内，叉积方向与底板垂直。')
 studyPart(panel.children.filter(o=>o.isLineSegments),'方格与边缘刻线','俯视时可用边缘刻线比较水平位置。板内方格边长为 0.5，沿垂直于 a 的方向数出 b 两端相隔几格，乘 0.5 就得到高。')
 for(const side of [-1,1])k.box([4.23,.041,.115],deep,[0,-.117,1.24*side],panel)
 k.grounded=true
 k.view([.28,.07,.39,-.32][step],[.8,1.08,.51,.49][step],1.22)
 studyPart(choose(k,crossArrow(k,A,enamel(k,'#ff9824',.55),.047,g),0,cycle(degrees,30,150,5)),
  '底边向量 a','向量 a 沿 x 轴正向，长度固定为 2。以它作底边时，平行四边形的面积等于高的两倍。')
 studyPart(choose(k,crossArrow(k,B,enamel(k,'#23e8ff',.51),.047,g),1,cycle(b,1,2,.25)),
  '邻边向量 b','沿蓝色箭头观察 b 的终点。固定夹角时，增大 b 的长度会按相同比例增大垂直于底边的分量，平行四边形也随之增高。')
 k.glow(A,gold,.54,g);k.glow(B,mint,.56,g)
 const sector=part('两向量夹角','从正 z 轴看，光点从 a 向 b 逆时针走过 '+degrees+'°。固定两边长度，夹角为直角时面积最大。')
 const along=t=>[.48*cos(angle*t),.085,-.48*sin(angle*t)]
 const fan=k.mesh(new T.RingGeometry(.106,.48,40,1,0,angle),k.basic('#ff9e24',.45),[0,.085,0],g)
 fan.rotation.x=-PI/2
 studyPart(fan,'夹角扇面','从两向量的公共起点向外看，扇面的两条直边分别沿 a 和 b 的方向。')
 sector(k.tube(sample(32,along),.014,ivory,g))
 const seat=sqrt(.094**2-.051**2)
 studyPart([k.ball(.094,ivory,O,g),k.cyl(.051,.086,.1645-seat,deep,[0,-(.1645+seat)/2,0],g)],
  '向量公共起点','看支柱顶端的小球，a 和 b 都从这里出发。平移向量不改变它的长度和方向，所以把起点对齐后可以直接量夹角。')
 k.label('a',A,amber,g);k.label('b',B,ice,g)
 k.label(degrees+'°',[.51*cos(angle/2),0,-.51*sin(angle/2)],ivory,g)
 if(step>0){
  const areaPatch=part('平行四边形','观察随 b 倾斜的网格。底边长固定为 2，网格覆盖的面积等于高的两倍，也就是叉积的模。')
  studyPart([k.rod(A,C,.019,mint,g),k.rod(B,C,.019,gold,g)],'平移后的对边',
   '把 b 的起点移到 a 的箭头尖端，再把 a 平移到 b 的尖端。两条新边分别与原边平行且等长，补成平行四边形。')
  areaPatch(sheet(k,[O,A,C,B],'#04e9ff',.34,g))
  const net=[]
  for(let j=1;j<8;j++)net.push([mul(A,j/8),plus(mul(A,j/8),B)],[mul(B,j/8),plus(mul(B,j/8),A)])
  areaPatch(ruling(k,net,ice,.45,g))
  // The height must still be visible at 90°, when it projects onto b.
  const level=.231,foot=[x,level,0],head=plus(B,[0,level,0])
  const height=part('底边上的高','俯视红线，从 b 的终点向底边所在直线作垂线。高为 |b| sin θ，夹角为直角时，高恰好等于 b 的长度。')
  const square=part('垂足与直角标记','直角标记旁的垂足是高与底边所在直线的交点。夹角增至直角时，垂足移到公共起点，继续增大就移到底边的反向延长线上。')
  const dx=x<0?-.12:.12
  if(x<0)square(k.rod(foot,[step>=2?-.04:0,level,0],.012,k.basic(amber,.62),g))
  const line=height(k.rod(foot,head,.018,k.basic(red),g))
  if(degrees===90&&step>=2){
   line.scale.y=(y-.04)/y
   line.position.z-=.02
  }
  // Broken projection lines give the angle cursor room to pass underneath.
  const projection=[]
  for(const z of degrees===90?[-y]:[-y,0])for(let j=0;j<5;j++){
   const h=.044*j
   if(z===0&&Math.abs(x-.48)<.056&&j>=2&&j<=4)continue
   projection.push([[x,h,z],[x,h+.026,z]])
  }
  studyPart(ruling(k,projection,ivory,.92,g),'高度投影线','红线抬高显示，避免与蓝色向量重叠。沿白色虚线向下看，可以对准原平面上的位置。')
  square(k.rod(plus(foot,[0,0,-.12]),plus(foot,[dx,0,-.12]),.011,ivory,g),
   k.rod(plus(foot,[dx,0,-.12]),plus(foot,[dx,0,0]),.011,ivory,g))
  if(step===1)k.label('高 ≈ '+round(y),plus(foot,[0,0,-y*.58]),red,g)
 }
 if(step>=2){
  studyPart(crossArrow(k,Z,enamel(k,'#fa296a',.54),.05,g),'叉积向量','按右手定则，a × b 指向正 z 轴。箭长用独立比例尺表示面积，交换次序后方向反转。')
  k.glow(Z,red,.85,g)
  k.label(step===2?'a × b  ·  +z':'面积 ≈ '+round(area),Z,red,g)
 }
 const bead=sector(spark(k,O,amber,.045,g))
 k.tick(t=>{bead.position.set(...along(t));bead.position.y+=.014+.045})
}


function wave(k,[lambda,f],step){
 k.grounded=true
 const {v,period,phase}=calc.wave(lambda,f)
 // Bend a reusable cylinder. Material points stay at fixed x.
 const L=13.5,W=6.15,A=1.05,X=x=>W*(x/L-.5)
 k.view([.2,.02,-.19,.05][step],[.18,.07,.19,.06][step],1)
 const intervals=216
 const data=new T.CylinderGeometry(.036,.036,W,10,intervals,false)
 data.rotateZ(-PI/2)
 const pos=data.attributes.position,normal=data.attributes.normal
 const rest=pos.array.slice(),original=normal.array.slice()
 const knot=Uint16Array.from({length:pos.count},(_,i)=>Math.round((rest[3*i]/W+.5)*intervals))
 const height=new Float64Array(intervals+1),slope=height.slice(),stretch=height.slice(),change=height.slice()
 const rope=k.mesh(data,enamel(k,'#00bea2',.21,.3));rope.frustumCulled=false
 choose(k,rope,0,cycle(lambda,2,4,.5))
 studyPart(rope,'振动的绳','绳上各点在不同相位上下振动。把同一时刻各点的位置连起来，就能看到向右传播的正弦波形。')
 const ribbon=new T.BufferGeometry()
 const locations=new T.BufferAttribute(new Float32Array(18*intervals),3).setUsage(T.DynamicDrawUsage)
 ribbon.setAttribute('position',locations)
 const shade=new T.MeshBasicMaterial({color:'#05aa92',side:T.DoubleSide,opacity:.18,transparent:true,depthWrite:false})
 shade.forceSinglePass=true
 const strip=k.mesh(ribbon,shade);strip.frustumCulled=false
 data.boundingSphere=new T.Sphere(new T.Vector3(),Math.hypot(W/2,A+.12))
 ribbon.boundingSphere=data.boundingSphere.clone()
 studyPart(strip,'横向位移色带','色带从平衡位置延伸到瞬时波形。固定横坐标，看色带在横轴上下交替出现。')
 const nodes=lights(k,sample(54,t=>[[X(t*L),0,0],ice,9]),k.root,
  part('绳上各质点','相邻亮点的水平间隔固定为 0.25 m。追踪任一点，可以看到它只沿竖直方向振动。'))
 const axis=k.basic('#3a565c',.792)
 const origin=part('平衡位置线','绳上各质点的平衡位置排成这条水平线。相邻刻度相距一米，向右是 x 轴正向。')
 origin(k.arrow([X(0)-.14,0,-.08],[X(L)+.26,0,-.08],axis,.016))
 const graduations=new T.InstancedMesh(new T.CylinderGeometry(.009,.009,.108,8),axis,14)
 for(let i=0;i<=13;i++)graduations.setMatrixAt(i,new T.Matrix4().makeTranslation(X(i),0,-.08))
 origin(graduations);k.root.add(graduations)
 const px=6.6
 const marker=part('定点振动标记','小球在 x = 6.6 m 处沿竖线上下振动。它每完成一次振动，波形就向前传一个波长。')
 // Leave a clear layer on either side of the moving rope. The markers
 // still use the same x coordinates and the same instantaneous heights.
 const guide=k.basic('#cc6110',.91),postZ=.157,peakZ=-.118
 marker(k.rod([X(px),-1.465,postZ],[X(px),1.329,postZ],.01,guide),
  k.cyl(.035,.071,.09,deep,[X(px),-1.51,postZ]),k.cyl(.032,.026,.042,guide,[X(px),1.35,postZ]))
 // The vertical guide passes through a chamfered bore in the bead.
 const bead=choose(k,k.group(),1,cycle(f,1,4,.5))
 const radius=.112,half=Math.acos(.022/radius),land=radius*sin(half)-.004
 const profile=sample(22,t=>new T.Vector2(radius*cos((2*t-1)*half),radius*sin((2*t-1)*half)))
 const bottom=new T.Vector2(.013,-land)
 profile.unshift(bottom)
 profile.push(new T.Vector2(.013,land),bottom)
 k.mesh(new T.LatheGeometry(profile,32),k.basic('#ff7113'),O,bead)
 k.glow(O,'#ff7113',8*radius,bead)
 marker(bead)
 k.label('质点 x = '+px+' m',O,amber,bead)
 const peaks=choose(k,k.group(),0,cycle(lambda,2,4,.5)),gap=X(lambda)-X(0)
 studyPart(peaks,'相邻波峰间距','两颗标记跟随相邻波峰，它们的水平间距是一个波长，当前为 '+lambda+' m。')
 if(step){
  for(const i of [0,1]){
   spark(k,[i*gap,A,peakZ],'#008c77',.073,peaks)
   k.rod([i*gap,A+.073,peakZ],[i*gap,A+.32,peakZ],.014,'#047e76',peaks)
  }
  k.rod([0,A+.27,peakZ],[gap,A+.27,peakZ],.019,'#047e76',peaks)
  k.label(step===2?'T ≈ '+round(period)+' s':'λ = '+lambda+' m',[gap/2,A+.27,peakZ],ice,peaks)
 }
 const end=[X(L),-1.34,0]
 studyPart(k.arrow([X(L)-1.31,-1.34,0],end,'#08786b',.025),'波的传播方向','箭头指向波形移动的方向。波速等于波长乘以频率，方向与质点振动方向垂直。')
 const baseline=k.soft([W+.368,.112,.81],k.mat('#24353a',1,.42,.33),[0,-1.611,0])
 for(const side of [-1,1]){
  k.box([.26,.046,.66],deep,[side*(W/2-.08),-.079,0],baseline)
  k.box([.045,.022,.68],'#7ebeff',[side*(W/2+.09),.058,0],baseline)
 }
 choose(k,baseline,1,cycle(f,1,4,.5))
 const ticks=[]
 for(let i=0;i<=54;i++)ticks.push([[X(i/4),-1.548,.321],[X(i/4),-1.548,i%4?.226:-.255]])
 studyPart([baseline,ruling(k,ticks,ivory,.81)],'波长测量尺','长刻线之间相距一米，每小格为 0.25 m。用水平刻度比较相邻波峰的距离。')
 k.label(step===3?'波速 '+v+' m/s':'传播方向',end,ice)
 k.tick(t=>{
  const time=2*period*t
  const w=tau*L/(lambda*W)
  // All layers share the quarter-metre nodes. A mild vertical stretch
  // compensates for foreshortening on steep slopes without folding the tube.
  for(let i=0;i<=intervals;i++){
   const angle=phase(i*L/intervals,time)
   height[i]=A*sin(angle)
   slope[i]=A*w*cos(angle)
   stretch[i]=Math.sqrt(1+.16*slope[i]**2)
   change[i]=-.16*slope[i]*w*w*height[i]/stretch[i]
  }
  for(let i=0;i<pos.count;i++){
   const j=knot[i],y=rest[3*i+1],dy=slope[j]+change[j]*y
   pos.setY(i,y*stretch[j]+height[j])
   // The axial component is essential for the two end caps.
   const ny=original[3*i+1]/stretch[j],nz=original[3*i+2],nx=original[3*i]-dy*ny,l=Math.hypot(nx,ny,nz)
   normal.setXYZ(i,nx/l,ny/l,nz/l)
  }
  // At a zero crossing, meet at a single point. A regular quad would
  // double-draw a bow tie on one side of the crossing.
  for(let i=0;i<intervals;i++){
   const j=6*i,x=X(i*L/intervals),z=X((i+1)*L/intervals),a=height[i],b=height[i+1]
   const split=a*b<0,cross=split?x+(z-x)*a/(a-b):z
   locations.setXYZ(j,x,a,0);locations.setXYZ(j+1,x,0,0);locations.setXYZ(j+2,cross,0,0)
   locations.setXYZ(j+3,split?cross:x,split?0:a,0);locations.setXYZ(j+4,z,0,0);locations.setXYZ(j+5,z,b,0)
  }
  for(let i=0;i<=54;i++)nodes.setY(i,height[i*4])
  pos.needsUpdate=normal.needsUpdate=locations.needsUpdate=nodes.needsUpdate=true
  bead.position.set(X(px),A*sin(phase(px,time)),postZ)
  peaks.position.x=X(lambda*(.25+f*time))
 })
}


function digitalEarth(k,r){
 const map=oceanMap()
 const material=new T.ShaderMaterial({
  uniforms:{mask:{value:map}},
  vertexShader:`varying vec3 n,eye;varying vec2 st;
   void main(){
    st=uv;n=normalize(normalMatrix*normal);
    vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 n,eye;varying vec2 st; uniform sampler2D mask;
   void main(){
    vec3 N=normalize(n);
    float edge=pow(1.-max(0.,dot(N,normalize(eye))),2.1);
    vec3 sun=normalize(vec3(-.5,.55,.74));
    float light=clamp(.48+.52*dot(N,sun),.0,1.);
    float land=texture2D(mask,st).r;
    float coast=fwidth(land);
    vec2 grid=st*vec2(24.,12.);
    vec2 dd=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
    float line=max((1.-smoothstep(.0,.8,dd.x))*(1.-smoothstep(.08,.4,fwidth(grid.x))),
                   1.-smoothstep(.0,.8,dd.y));
    float equator=1.-smoothstep(.0,1.25,abs(st.y-.5)/max(fwidth(st.y),.0001));
    vec2 cell=(fract(grid*8.)-.5);
    float dots=mix(1.-smoothstep(.19,.37,length(cell)),.28,smoothstep(.24,.75,length(fwidth(grid*8.))));
    vec3 ink=mix(vec3(.003,.022,.16),vec3(.018,.14,.8),light*light);
    float glint=pow(max(0.,dot(N,normalize(sun+normalize(eye)))),54.);
    ink+=vec3(.09,.22,.32)*glint;
    vec3 terrain=mix(vec3(.02,.24,.56),vec3(.035,.89,.73),light);
    vec3 hue=mix(ink,terrain*(.68+.32*dots),land);
    hue+=vec3(.24,.72,1.)*(.24*line+.55*edge+.16*equator+.14*min(1.,coast)*light);
    gl_FragColor=vec4(hue,1.);
    #include <colorspace_fragment>
   }`
 })
 // Expose the texture for the shared scene disposer.
 material.map=map
 const planet=k.mesh(new T.SphereGeometry(r,112,72),material)
 planet.rotation.order='YXZ';planet.rotation.y=2.3
 const shell=1.035*r
 studyPart([planet,lens(k,new T.SphereGeometry(shell,80,56),'#17afff',.94)],
  '地球与经纬网','把地球看成球对称天体。经纬网帮助辨认方向，计算引力时用卫星到地心的距离。')
 k.glow(O,'#227bff',r*3.3)
 return shell
}
// The last cross-section moves with the satellite. Restore the old column
// before seeking in either direction, retaining one immutable index buffer.
function orbitTrail(k,R){
 const n=240,sides=8,thickness=.025
 const geo=new T.TorusGeometry(R,thickness,sides,n),index=[]
 for(let i=0;i<n;i++)for(let j=0;j<sides;j++){
  const a=j*(n+1)+i,b=a+n+1
  index.push(a,a+1,b,b,a+1,b+1)
 }
 geo.setIndex(index)
 const track=k.mesh(geo,k.basic('#ff891e'))
 track.rotation.x=-PI/2
 studyPart(track,'已飞过的轨道弧','这段弧从出发点延伸到卫星当前位置。走完一整圈的时间就是卫星的轨道周期。')
 const position=geo.attributes.position
 position.setUsage(T.DynamicDrawUsage)
 function column(i,t){
  const x=cos(tau*t),y=sin(tau*t)
  for(let j=0;j<=sides;j++){
   const angle=tau*j/sides,r=R+thickness*cos(angle)
   position.setXYZ(j*(n+1)+i,r*x,r*y,thickness*sin(angle))
  }
 }
 let end=0
 geo.setDrawRange(0,0)
 return t=>{
  const next=Math.ceil(t*n)
  if(end&&next!==end)column(end,end/n)
  if(next)column(next,t)
  position.needsUpdate=true
  geo.setDrawRange(0,next*sides*6)
  end=next
 }
}
function orbit(k,[r],step){
 const {speed,period}=calc.orbit(r),R=2.32,earth=R*6371/r
 k.view([.45,-.25,.14,.36][step],[1.04,1.12,1.02,1.12][step],.92)
 const shell=digitalEarth(k,earth)
 const ticks=[],markers=[]
 for(let j=0;j<120;j++){
  const a=tau*j/120,u=[cos(a),0,sin(a)]
  const tip=mul(u,R+(j%5?.096:.156))
  ticks.push([mul(u,R+.048),tip])
  if(j%5===0)markers.push([tip,j%30?amber:ivory,j%30?8:17])
 }
 const scale=part('轨道等分刻度','一周分成 120 个小格。匀速圆周运动中，卫星扫过相同格数所用的时间相等。')
 scale(ruling(k,ticks,'#26798d',.91));lights(k,markers,k.root,scale)
 studyPart(choose(k,k.ring(R,.019,k.basic('#ad580c')),0,cycle(r,8000,16000,1000)),
  '圆形轨道','圆心在地心。点选圆环调节轨道半径，按周长 2πr 除以速率 v 求出绕行周期。')
 const radial=k.group(),sat=choose(k,k.group([R,0,0],radial),0,cycle(r,8000,16000,1000))
 studyPart(sat,'卫星主体','模型放大了卫星的尺寸。跟踪舱体中心，能看到它与地心的距离在一圈内保持不变。')
 const panel=k.mat('#183ab5',1,.49,.24),silver=enamel(k,'#b5d7ff',.16,.63)
 const foil=enamel(k,'#ff8f21',.2,.61),rails=[]
 k.soft([.352,.31,.365],silver,O,sat,.042)
 k.soft([.39,.182,.389],foil,O,sat,.026)
 k.cyl(.15,.15,.082,deep,[0,.183,0],sat)
 k.cyl(.065,.124,.043,silver,[0,.243,0],sat)
 // Recessed mounting flange beneath the bus and a raised dish on its neck.
 const mount=[[.072,-.154],[.072,-.191],[.127,-.191],[.127,-.171],[.107,-.17],[.107,-.154]]
 k.mesh(new T.LatheGeometry(mount.map(v=>new T.Vector2(...v)),32),silver,O,sat)
 k.rod([0,-.154,0],[0,-.172,0],.071,deep,sat)
 const dishY=.33,feedY=.482
 const bowl=sample(9,u=>{
  const x=.158*u
  return new T.Vector2(x,dishY+x*x/(4*(feedY-dishY)))
 })
 const dish=k.mesh(new T.LatheGeometry([...bowl.slice().reverse(),...bowl.map(v=>new T.Vector2(v.x,v.y-.009))],32),foil,O,sat)
 const lip=k.mesh(new T.TorusGeometry(.158,.007,6,32),silver,[0,bowl.at(-1).y-.004,0],sat)
 lip.rotation.x=-PI/2
 studyPart([dish,lip,k.rod([0,.26,0],[0,.327,0],.04,foil,sat),
  k.rod([0,.325,0],[0,.469,0],.012,silver,sat),spark(k,[0,feedY,0],amber,.029,sat)],
  '卫星天线','反射面和馈源表示卫星的通信部件。本课只计算卫星绕地球的运动，不模拟天线指向控制。')
 const panels=part('太阳能帆板','舱体两侧的太阳能帆板用于供电。计算轨道时把整颗卫星视作质点，忽略帆板的尺寸。')
 // Keep the wings and their hinges below the orbit trace and velocity vector.
 const panelY=-.09,back=panelY-.019,braces=[]
 for(const d of [-1,1]){
  braces.push([[0,panelY,.17*d],[0,panelY,.318*d],.027])
  panels(k.rod([0,panelY,.215*d],[0,panelY,.272*d],.049,silver,sat),
   k.soft([.418,.035,.51],silver,[0,panelY,.556*d],sat,.012),
   k.box([.391,.014,.484],panel,[0,panelY+.021,.556*d],sat))
  for(let i=0;i<=8;i++){
   const z=d*(.314+i*.0605)
   rails.push([[-.194,panelY+.03,z],[.194,panelY+.03,z]])
  }
  for(let i=-2;i<=2;i++)rails.push([[.097*i,panelY+.03,d*.314],[.097*i,panelY+.03,d*.798]])
  for(const s of [-1,1]){
   braces.push([[s*.201,panelY+.019,.315*d],[s*.201,panelY+.019,.795*d],.008],
    [[0,back,.309*d],[s*.176,back,.576*d],.009])
   rails.push([[s*.176,back,.576*d],[0,back,.79*d]])
  }
  panels(k.ball(.025,k.basic(ice),[0,panelY,.82*d],sat))
 }
 const spars=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,12),foil,braces.length)
 const pose=new T.Object3D(),axis=new T.Vector3()
 for(const [i,[a,b,radius]] of braces.entries()){
  pose.position.fromArray(a)
  axis.fromArray(b).sub(pose.position)
  pose.position.addScaledVector(axis,.5)
  pose.scale.set(radius,axis.length(),radius)
  pose.quaternion.setFromUnitVectors(up,axis.normalize())
  pose.updateMatrix()
  spars.setMatrixAt(i,pose.matrix)
 }
 sat.add(spars)
 panels(spars,ruling(k,rails,'#77deff',.88,sat))
 const trail=orbitTrail(k,R)
 const distance=part('地心到卫星的半径','从地心量到卫星是 '+r+' km。减去地球半径 6371 km，才是卫星离地面的高度。')
 const radius=distance(k.rod(O,[R,0,0],.012,k.basic(ivory,.82),radial))
 // Keep the tangent shaft above both orbit tubes as it exits the bus.
 const velocityY=.1,velocityTip=[R,velocityY,-1.3],gravityTip=[max(R-.98,shell+.025),0,0]
 if(step===0){
  // View the radius through the shaded sphere as a dashed construction.
  const dashed=[]
  for(let i=0;i<18;i++)dashed.push([[earth*i/18,0,0],[earth*(i+.52)/18,0,0]])
  const helper=ruling(k,dashed,ivory,.84,radial);helper.material.depthTest=false;helper.renderOrder=3
  const pin=k.ball(.05,k.basic(amber),O,radial)
  pin.material.depthTest=false;pin.renderOrder=4
  distance(helper,pin)
 }else{
  radius.material.opacity=.35
  studyPart(k.arrow([R,velocityY,0],velocityTip,enamel(k,'#20ffc2'),.036,radial),
   '切向速度','速度方向沿轨道切线，始终垂直于半径。卫星绕行时速度的大小不变，方向不断改变。')
  studyPart(k.arrow([R,0,0],gravityTip,enamel(k,'#ff477a'),.038,radial),
   '地球引力方向','地球引力指向地心，为卫星提供向心加速度。箭头只表示方向，长度不表示力的大小。')
 }
 k.label(step===0?'地心':'地球',O,ice)
 k.label(step===0?'r = '+r+' km':step===3?'周期 ≈ '+round(period/60)+' min':'卫星',O,amber,sat)
 if(step===1)k.label('引力指向地心',gravityTip,red,radial)
 if(step===2)k.label('v ≈ '+round(speed)+' km/s',velocityTip,ice,radial)
 k.tick(t=>{
  radial.rotation.y=tau*t
  trail(t)
 })
}
function field(k,[q,r],step){
 const {sign,magnitude}=calc.field(q,r),R=r*.426,color=sign>0?'#ff407a':'#00d4ff',lead=sign>0?'#ff9b43':'#39ffca'
 k.view([.18,.39,-.21,.29][step],[.31,.38,.24,.18][step],1.073)
 const charge=choose(k,k.ball(.274,enamel(k,color,.38,.58)),0,-q)
 k.glow(O,color,2.03)
 // The sign faces the observer even when the student orbits behind the charge.
 const badge=k.mesh(new T.PlaneGeometry(.42,.42),new T.ShaderMaterial({
  uniforms:{positive:{value:sign}},
  vertexShader:`varying vec2 p;
   void main(){p=uv-.5;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xyz+=vec3(position.xy,.283);gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec2 p;uniform float positive;
   void main(){if(abs(p.y)>.063&&(positive<0.||abs(p.x)>.063))discard;gl_FragColor=vec4(1.);}`
 }))
 badge.renderOrder=2
 choose(k,badge,0,-q)
 studyPart([charge,badge],'场源电荷','中心球代表静止点电荷。点选它切换正负号，电场方向随之反转。电荷量的绝对值不变，同一位置的场强大小也不变。')
 k.label((q>0?'+':'')+q+' nC',O,sign>0?red:ice)
 const shell=part('等距球面','观察以场源为球心的透明球面。球面上各点到电荷的距离都是 '+r+' m，所以场强大小相同，方向则随位置改变。')
 shell(lens(k,new T.SphereGeometry(R,72,44),'#5889ff',step===1?.84:.41,k.root,[20,10]))
 const wire=k.basic('#8edcff',.81),guide=new T.TorusGeometry(R,.011,8,80)
 const circles=part('球面参考圆','两道圆环都以场源为圆心。沿任一圆环比较直径两端，两点到场源等距，场强大小相等，方向恰好相反。')
 for(const angles of [[-PI/2,0,0],[0,PI/2,0]])circles(k.mesh(guide,wire)).rotation.set(...angles)
 studyPart(k.mesh(guide,wire),'测点所在大圆','沿这个圆从橙色测点绕场源一周，每个位置的半径都相同，场强大小不变。')
 const rays=part('径向电场线','箭头给出正试探电荷的受力方向。正电荷的场线向外，负电荷的场线向内。')
 const probes=[],arrowMat=enamel(k,lead,.61,.24)
 // At 1 m the inward-pointing cones flank both measurement dots. Tilt
 // the whole lattice, preserving the angles between neighbouring rays.
 const tilt=new T.Euler(.37,0,.46,'ZXY')
 for(const [latitude,count] of [[0,10],[.78,6],[-.78,6],[PI/2,1],[-PI/2,1]]){
  for(let j=0;j<count;j++){
   const angle=tau*(j+.5)/count
   const u=[cos(latitude)*cos(angle),sin(latitude),cos(latitude)*sin(angle)]
   probes.push(new T.Vector3(...u).applyEuler(tilt).toArray())
  }
 }
 // Terminate each shaft at the base of its arrow. A rod that ran all
 // the way to the tip would continue through the narrow end of the cone.
 const stemStart=sign>0?.304:1.96,neck=sign>0?1.66:.638
 const stems=new T.InstancedMesh(new T.CylinderGeometry(.014,.014,Math.abs(neck-stemStart),24),flatTint(k,color,.83),probes.length)
 const profile=[[.014,0],[.025,0],[.025,.193],[.03,.204],[.065,.204],[.065,.21],[0,.3]]
 const tips=new T.InstancedMesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24),arrowMat,probes.length)
 const matrix=new T.Matrix4(),rot=new T.Quaternion()
 for(const [i,u] of probes.entries()){
  rot.setFromUnitVectors(up,new T.Vector3(...mul(u,sign)))
  matrix.makeRotationFromQuaternion(rot)
  stems.setMatrixAt(i,matrix.setPosition(...mul(u,(neck+stemStart)/2)))
  tips.setMatrixAt(i,matrix.setPosition(...mul(u,neck)))
 }
 k.root.add(stems,tips);rays(stems,tips)
 const P=[R,0,0]
 const radius=part('测距半径','金色线段从场源中心量到球面，长度表示距离 r。保持电荷量不变，距离加倍，场强大小就减至原来的四分之一。')
 const exposed=(r,w)=>sqrt(r*r-w*w)
 radius(k.rod([exposed(.274,.022),0,0],[R-exposed(.099,.022),0,0],.022,gold))
 studyPart(choose(k,spark(k,P,'#fe7007',.099),1,cycle(r,1,4)),
  '场强测量点','点选橙色小球改变测点到场源的距离。固定距离后，场强大小与电荷量的绝对值成正比，读数单位是 N/C。')
 k.label(step<2?'r = '+r+' m':'E ≈ '+round(magnitude)+' N/C',P,amber)
 if(step===1){
  const other=[0,0,-R]
  trace(k,t=>[R*cos(tau*t),R*sin(tau*t),0],{color:amber})
  studyPart(k.rod([0,0,-exposed(.274,.018)],[0,0,exposed(.063,.018)-R],.018,gold),
   '对照半径','从中心沿垂直于金色测距半径的方向量出同样的距离，找到浅黄色对照点。')
  studyPart(spark(k,other,amber,.063),'等距对照点','从场源分别看向浅黄色对照点和橙色测点。两条半径等长且相互垂直，所以两点的场强大小相等，方向相互垂直。')
  k.label('距中心同为 '+r+' m',other,ice)
 }else k.label(sign>0?'径向向外':'径向向内',[0,sign>0?1.9:1.26,0],ivory)
 const pulse=lights(k,probes.flatMap(()=>[[O,lead,21],[O,lead,10],[O,color,7]]),k.root,
  step===1?part('球面采样点','每条径线在球面上标出一个等距位置，可以逐个比较这些位置的场强方向。'):
   part('场向光标','亮点沿径线移动，帮助辨认场的方向。它们的运动不代表真实带电粒子的轨迹。'))
 k.tick(t=>{
  const distance=step===1?R:.33+1.54*(sign>0?t:1-t)
  for(let i=0;i<probes.length;i++){
   const [x,y,z]=probes[i]
   for(let j=0;j<3;j++){
    const d=step===1?R:max(.303,min(1.94,distance-sign*j*.073))
    pulse.setXYZ(i*3+j,d*x,d*y,d*z)
   }
  }
  pulse.needsUpdate=true
 })
}

function flow(k,[ratio,m],step){
 const {volumeRate,velocity}=calc.flow(ratio,m)
 const R=ratio*.614,W=4.95
 k.grounded=true
 k.view([-.46,.18,.68,-.32][step],[.32,.18,.23,.25][step],1.052)
 const tube=choose(k,k.group(),0,cycle(ratio,.5,2,.25))
 const wall=.042,run=W-2*.195
 const pipe=new T.CylinderGeometry(1,1,run,88,1,true)
 const bore=lens(k,pipe,'#168a95',.64,tube,[16,15]),coat=lens(k,pipe,'#72d5df',.28,tube)
 bore.rotation.z=coat.rotation.z=PI/2
 bore.scale.set(R,1,R);coat.scale.set(R+wall,1,R+wall)
 studyPart(tube,'圆管内壁','圆管内半径是参考值的 '+ratio+' 倍。透明外层显示壁厚。管壁固定，紧贴管壁的液体相对管壁静止。')
 const base=part('水平管支架','两端支架把圆管托在同一高度。这样比较压差时，两端的重力势能差为零。')
 const pedestal=k.soft([5.478,.139,1.586],k.mat('#27333d',1,.56,.34),[0,-1.477,0])
 base(choose(k,pedestal,1,cycle(m,1,3)))
 // These fixed pairs share one part and differ only in their x offset.
 const paired=node=>{
  const pair=new T.InstancedMesh(node.geometry,node.material,2)
  node.updateMatrix()
  pair.setMatrixAt(0,node.matrix)
  node.position.x*=-1;node.updateMatrix()
  pair.setMatrixAt(1,node.matrix)
  node.removeFromParent();k.root.add(pair)
  return pair
 }
 // Two feet lift the pendant gauge clear of the bench.
 base(paired(k.soft([.7,.23,1.35],'#425460',[2.328,-1.6615,0])))
 // A curved saddle bears on the end sleeve, leaving the bore unobstructed.
 const seat=new T.Shape(),arc=.48
 seat.absarc(0,0,R+.122,-PI/2-arc,-PI/2+arc,false)
 seat.absarc(0,0,R+.077,-PI/2+arc,-PI/2-arc,true)
 seat.closePath()
 const saddle=new T.ExtrudeGeometry(seat,{steps:1,depth:.072,bevelEnabled:false,curveSegments:12})
 base(paired(k.cyl(.098,.2,1.358-R-.105,'#536471',[2.328,-(1.358+R+.105)/2,0])),
  paired(k.cyl(.258,.28,.066,'#829694',[2.328,-1.383,0])))
 for(const d of [-1,1]){
  const x=2.328*d
  const cradle=k.mesh(saddle,'#829694',[x-.036,0,0])
  cradle.rotation.y=PI/2
  base(cradle,k.rod([d*2.556,-1.448,.796],[d*1.749,-1.448,.796],.018,d===1?'#08c2aa':'#ff7623'))
 }
 // A local pressure-difference gauge is calibrated in multiples of Δp₀.
 const pressure=part('压差表与引压管','两根细管分别连到圆管两端。表针指示两端压强之差是基准压差的多少倍。')
 const dial=pressure(k.group([0,-1.37,.853]))
 k.soft([.316,.087,.069],'#536471',[0,-.087,-.062],dial,.013)
 k.cyl(.341,.341,.11,'#20333a',O,dial).rotation.x=PI/2
 k.ring(.342,.032,'#a6bdb6',[0,0,.068],dial).rotation.x=0
 const tickPoint=(v,d,z=.059)=>[d*cos((1.196-v*.348)*PI),d*sin((1.196-v*.348)*PI),z]
 const graduations=[]
 for(let j=0;j<=20;j++)graduations.push([tickPoint(1+j*.1,j%5?.251:.206),tickPoint(1+j*.1,.291)])
 ruling(k,graduations,ivory,.96,dial)
 k.rod([0,0,.09],tickPoint(m,.246,.09),.019,'#fa7417',dial);k.ball(.038,peach,[0,0,.09],dial)
 choose(k,dial,1,cycle(m,1,3))
 const chrome=k.mat('#8cb8e8',1,.73,.19),shell=k.mat('#11335e',1,.52,.27)
 const tap=h=>[2.348,-.8*(R+h),.6*(R+h)]
 const lead=k.tube([tap(.132),tap(.208),[2.263,-1.289,.862],[2.046,-1.37,.863],[1.49,-1.37,.854],[.383,-1.37,.854]],.019,'#74868b')
 const mirror=k.mesh(lead.geometry,lead.material)
 mirror.scale.x=-1
 pressure(lead,mirror,paired(k.rod(tap(.074),tap(.144),.044,chrome)),
  paired(k.rod([.331,-1.37,.854],[.414,-1.37,.854],.044,chrome)))
 // Matching cylindrical bores continue through the stepped inlet and outlet.
 const flange=new T.LatheGeometry([[0,.041],[0,-.195],[.078,-.195],[.078,-.016],[.091,-.005],
  [.091,.027],[.077,.041],[0,.041]].map(([h,x])=>new T.Vector2(R+h,x)),88)
 const bands=[[.015,.013,.041],[.078,.018,-.06],[.055,.018,-.199],[wall,.012,-.294]]
  .map(([offset,thickness,dx])=>[new T.TorusGeometry(R+offset,thickness,8,80),dx])
 const bolt=new T.CylinderGeometry(.014,.014,.013,6)
 const fastener=new T.Object3D()
 for(const side of [-1,1]){
  const x=side*W/2,color=side===-1?'#f1702d':'#00b099'
  const port=side<0?part('高压入口','液体从左端流入。管长和黏度不变时，提高入口压强而保持出口压强不变，会增大流量。'):
   part('低压出口','液体从右端流出。稳态下液体不可压缩，每秒流出的体积与入口处相同。')
  const collar=k.mesh(flange,shell,[x,0,0])
  collar.rotation.z=-side*PI/2;choose(k,collar,0,cycle(ratio,.5,2,.25))
  const finishes=[chrome,k.basic(color),chrome,flatTint(k,color,.85)]
  // Straddle the support with the two nearest long ticks at maximum bore.
  const marks=ruler(k,x+.043*side,R+.072,color)
  marks.rotation.x=PI/12
  port(collar,marks)
  for(const [i,[geometry,dx]] of bands.entries()){
   const band=k.mesh(geometry,finishes[i],[x+side*dx,0,0])
   band.rotation.y=PI/2
   port(band)
  }
  const screws=[]
  const bolts=new T.InstancedMesh(bolt,chrome,16)
  k.root.add(bolts);port(bolts)
  fastener.rotation.z=PI/2
  for(let j=0;j<16;j++){
   const angle=j*PI/8
   const y=(R+.048)*cos(angle),z=(R+.048)*sin(angle)
   fastener.position.set(x+.047*side,y,z)
   fastener.updateMatrix()
   bolts.setMatrixAt(j,fastener.matrix)
   screws.push([[x+.055*side,y,z],color,8])
  }
  lights(k,screws,k.root,port)
 }
 const runners=[],rails=[],tracers=[],colors=[]
 for(const [r,n,c] of [[0,1,'#ffb432'],[.45,6,'#ffe06e'],[.71,9,'#28ffdb'],[.9,12,'#5a9aff']]){
  const hue=new T.Color(c).toArray()
  // Centre each half-ring between the two edges of the profile plane.
  const front=Math.ceil(n/2)
  for(let i=0;i<n;i++){
   const angle=i<front?PI*(i+.5)/front:PI+PI*(i-front+.5)/(n-front)
   const y=R*r*cos(angle),z=R*r*sin(angle)
   rails.push([[-W/2,y,z],[W/2,y,z]])
   colors.push(...hue,...hue)
   for(let j=0;j<3;j++){
    runners.push({y,z,speed:1-r*r,offset:(i*.112+j/3)%1})
    const start=[0,y,z]
    for(let f=0;f<4;f++)tracers.push([start,c,(r?15:23)*(1-f*.199)])
   }
  }
 }
 const streams=ruling(k,rails,'#ffffff',.28)
 streams.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 streams.material.vertexColors=true
 studyPart(streams,'轴向流线','同一半径层的流线和粒子颜色相同。充分发展层流中，不同半径处的液体沿平行流线运动。')
 const motion=part('示踪粒子','同一段时间里，靠近管轴的标记走得更远。动画以中心流速为基准，不能靠粒子数读出流量。')
 const dots=lights(k,tracers,k.root,motion)
 const grains=new T.InstancedMesh(new T.SphereGeometry(min(.034,.08*R),9,6),enamel(k,'#00736c',.067,.24),runners.length)
 grains.frustumCulled=false;k.root.add(grains);motion(grains)
 const grainMatrix=new T.Matrix4()
 // Only the axial translation changes. Set every transverse coordinate
 // once, including all four trail points belonging to the same particle.
 runners.forEach(({y,z},i)=>grains.setMatrixAt(i,grainMatrix.makeTranslation(0,y,z)))
 grains.instanceMatrix.setUsage(T.DynamicDrawUsage)
 dots.setUsage(T.DynamicDrawUsage)
 if(step===1||step===3){
  const profile=u=>[.28+1.39*(1-u*u),u*R,0]
  const curve=sample(42,t=>new T.Vector2(R*t,.28+1.39*(1-t*t)))
  const profileSurface=lens(k,new T.LatheGeometry(curve,48),'#ff455a',.64,k.root,[12,5])
  profileSurface.rotation.z=-PI/2
  studyPart([profileSurface,k.tube(sample(50,t=>profile(2*t-1)),.022,k.basic('#ff947a')),
   rim(k,R,.28,flatTint(k,'#ff947a',.84),.012)],
   '流速分布面','沿管径剖开分布面得到抛物线。管轴处的流速最大，截面平均流速为最大值的一半。')
  const speeds=part('各层流速','箭头长度表示同一截面上各处流速的相对大小。观察从管轴向两侧逐渐变短的箭头。')
  // The centre arrow shares the axial streamline. Keep its tracer visible.
  const arrowColor=flatTint(k,'#ff967f',.62)
  for(let j=-3;j<=3;j++)speeds(k.arrow([.28,j/4*R,0],profile(j/4),arrowColor,.017))
 }else if(step===2){
  const cut=k.cyl(R,R,.019,k.mat(mint,.51),[.96,0,0]);cut.rotation.z=PI/2
  studyPart([cut,rim(k,R,.96,k.basic(ice),.025),k.rod([.96,0,0],[.96,R,0],.028,ivory)],
   '通流截面','从管轴量到管壁得到半径 R。把面积 πR² 乘以截面平均流速，就得到体积流量。')
 }
 studyPart(k.arrow([-.71,R+.31,0],[.71,R+.31,0],enamel(k,'#fd7b13'),.03),
  '流动方向','水平圆管两端的压差驱动液体从左向右流动，箭头只指示流向。')
 k.label('压差 × '+m,[0,-1.37,.86],amber)
 k.label('高压端',[-W/2,R,0],red)
 k.label('低压端',[W/2,R,0],ice)
 k.label(['半径 × '+ratio,'平均流速比 ≈ '+round(velocity),'R/R₀ = '+ratio,'流量比 ≈ '+round(volumeRate)][step],[.6,0,0],ice)
 k.tick(t=>{
  for(let i=0;i<runners.length;i++){
   const {speed,offset}=runners[i]
   const pos=W*((offset+1.42*speed*t)%1-.5)
   grains.instanceMatrix.array[i*16+12]=pos
   for(let j=0;j<4;j++)dots.setX(i*4+j,max(-W/2,pos-.044*speed*j))
  }
  dots.needsUpdate=true;grains.instanceMatrix.needsUpdate=true
 })
}

// Fit the open rim to the rendered sphere facets. The other tetrahedral
// directions differ by half-turns, so the same fitted parts serve all four.
function methaneSeat(collar,atom,side){
 collar.updateWorldMatrix(true,false)
 atom.updateWorldMatrix(true,false)
 const geo=collar.geometry,p=geo.attributes.position,n=geo.parameters.points.length
 const ray=new T.Raycaster()
 ray.ray.direction.set(0,side,0).transformDirection(collar.matrixWorld)
 for(let i=side<0?0:n-1;i<p.count;i+=n){
  ray.ray.origin.fromBufferAttribute(p,i).applyMatrix4(collar.matrixWorld).addScaledVector(ray.ray.direction,-.04)
  const [hit]=ray.intersectObject(atom,false)
  p.setY(i,collar.worldToLocal(hit.point).y)
 }
 geo.computeVertexNormals()
}
function methane(k,[pairIndex,yaw],step){
 const {pair,angle}=calc.methane(pairIndex)
 const g=k.group(),R=1.07,points=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(u=>mul(u,R))
 k.view([.23,.41,.12,-.17][step],[.26,.41,.21,.26][step],1.09)
 const section=(name,note)=>{
  const node=k.group(O,g)
  node.userData.assembly={name,note}
  return node
 }
 const selected=pair.map(i=>'H'+(i+1)).join('、')
 const rest=points.flatMap((_,i)=>pair.includes(i)?[]:['H'+(i+1)]).join('、')
 const carbon=section('中心碳原子','碳在四个氢原子围成的正四面体中心。观察任意两条 C—H 键时，角的顶点都在碳原子中心。')
 const bonds=[
  section('测角用C—H键','这两条单键分别指向 '+selected+'。两条单位方向向量的点积为 −1/3，夹角约为 109.47°。'),
  section('另两条 C—H 键','青色的键分别指向 '+rest+'。四条 C—H 键等长且等价，颜色只区分本次有没有选中它们。')
 ]
 const frame=section('正四面体的棱','六条细线连起四个氢的位置。每条棱都一样长，细线不表示氢原子之间有化学键。')
 const faces=section('正四面体辅助面','每个面都经过三个氢原子的中心。四个面是全等的等边三角形，碳到各面的距离相等。')
 const surface=new T.SphereGeometry(1,48,32)
 const sphere=(radius,pos,tone,edge,parent,name)=>{
  const atom=k.mesh(surface,enamel(k,tone,.11,.44),pos,parent)
  atom.name=name;atom.scale.setScalar(radius)
  const coat=lens(k,surface,edge,.97,parent)
  coat.position.set(...pos);coat.scale.setScalar(radius*1.018)
  return atom
 }
 const C=sphere(.465,O,'#14193b','#4f81ff',carbon,'atom-C')
 k.glow(O,'#158ead',1.29,carbon)
 choose(k,g,0,cycle(pairIndex,1,6))
 const metal=k.mat('#7386b9',1,.8,.16),length=R*sqrt(3)
 const sleeve=profile=>new T.LatheGeometry(profile.map(([u,r])=>new T.Vector2(r,u*length)),20)
 // Separate shoulders and inset bands end at common edges. No solid
 // cylinders run inside the exposed central shaft or through the atoms.
 const collars=[
  sleeve([[.24,.096],[.251,.11],[.309,.11]]),
  sleeve([[.309,.11],[.313,.115],[.324,.115],[.328,.11]]),
  sleeve([[.328,.11],[.337,.11],[.346,.084]]),
  sleeve([[.744,.084],[.752,.103]]),
  sleeve([[.752,.103],[.756,.109],[.766,.109],[.77,.103]]),
  sleeve([[.77,.103],[.837,.103],[.848,.092]])
 ]
 const frameInk=k.basic(ice,step===0?.67:.41)
 const shaftShape=new T.CylinderGeometry(.084,.084,.398*length,20,1,true)
 const first=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(...points[0]).normalize())
 for(let i=0;i<4;i++){
  const P=points[i],chosen=pair.includes(i),color=chosen?'#ffb227':'#6deaff'
  // Keep H1 to H4 in vertex order, including when the selected pair changes.
  const atoms=chosen
   ?section('选中氢 '+selected,'橙色标出当前测角用的两个顶点。沿两颗氢的中心分别连到碳中心，就得到夹角的两条边。')
   :section('其余氢 '+rest,'浅色氢和橙色氢属于同一种元素。切换键对编号，原来的浅色氢也能成为测角的端点。')
  const sticks=bonds[chosen?0:1]
  const H=sphere(.305,P,chosen?'#ff9b18':'#e7faff',color,atoms,'atom-H'+(i+1))
  if(chosen)k.glow(P,'#ff9614',1.56,atoms)
  const shaft=enamel(k,chosen?'#ff9932':'#1ad4f3',.41,.36)
  const stick=k.mesh(shaftShape,shaft,mul(P,.545),sticks)
  stick.quaternion.set(+(i===1),+(i===2),+(i===3),+(i===0)).multiply(first)
  stick.name='C—H'+(i+1)
  const band=k.basic(color)
  for(const [index,collar] of collars.entries()){
   const sleeve=k.mesh(collar,index===1||index===4?band:metal,O,sticks)
   sleeve.quaternion.copy(stick.quaternion)
   if(!i&&index===0)methaneSeat(sleeve,C,-1)
   if(!i&&index===5)methaneSeat(sleeve,H,1)
  }
  if(chosen){
   const sign=Math.sign(P[1])
   const hydrogen=k.label('H'+(i+1),step===3?plus(P,[0,.2*sign,0]):P,amber,g)
   if(step===3)hydrogen.pin=[0,-36*sign]
  }
  for(let j=i+1;j<4;j++){
   const start=new T.Vector3(...P),end=new T.Vector3(...points[j])
   const offset=end.clone().sub(start).setLength(sqrt(.305**2-.009**2))
   k.rod(start.add(offset),end.sub(offset),.009,frameInk,frame)
  }
  sheet(k,points.filter((_,j)=>j!==i),i%2?'#7453ff':'#00baff',step===0?.116:.062,faces)
 }
 if(step===1){
  const cube=new T.BoxGeometry(2*R,2*R,2*R)
  const edges=new T.LineSegments(new T.EdgesGeometry(cube),new T.LineBasicMaterial({color:amber,transparent:true,opacity:.78}))
  cube.dispose()
  section('外接立方体','把碳放在原点。从立方体八个顶点中，选出坐标符号乘积为正的四个顶点，就是四个氢的位置。').add(edges)
 }
 if(step>=2){
  const a=new T.Vector3(...points[pair[0]]).normalize(),b=new T.Vector3(...points[pair[1]]).normalize()
  const axis=new T.Vector3().crossVectors(a,b).normalize()
  const arc=(t,d=.89)=>a.clone().applyAxisAngle(axis,t*angle).multiplyScalar(d).toArray()
  const gauge=section('H—C—H 键角尺','扇形通过碳和选中的两颗氢。刻线每隔 10° 排一条，最后从 100° 量到约 109.47°。转动模型时，扇形的投影会变。')
  const inset=Math.asin(.088/.89)/angle
  k.tube(sample(48,t=>arc(inset+t*(1-2*inset))),.023,k.basic('#ff9970'),gauge)
  const film=k.mesh(new T.RingGeometry(.481,.89,48,1,0,angle),k.basic('#ff5967',.3),O,gauge)
  film.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(a,new T.Vector3().crossVectors(axis,a),axis))
  const marks=sample(10,t=>100*t*PI/180/angle).concat(1)
  studyPart(ruling(k,marks.map((t,i)=>[arc(t),arc(t,i%3&&t!==1?.95:1.01)]),ivory,.88,gauge),
   '键角刻线','从第一条选中键起，每隔 10° 读一格。第二条键越过 100° 刻线约 9.47°。')
  k.label('109.47°',arc(.5),red,g)
 }else k.label('碳 C',O,ice,g)
 // Keep opposite edges on either side of carbon during comparison.
 // The yaw control and the first three steps still allow a full turn.
 k.tick(t=>g.rotation.y=PI*yaw/180+(step===3?.2*sin(tau*t):tau*t))
}
function surface(k,[r],step){
 const {ratio}=calc.surface(r),scale=1.89/(r+3)*1.1
 const left=scale*3,right=scale*r,total=left+right+.4
 k.view([.27,.05,.21,.02][step],[.23,.14,.33,.12][step],1.08)
 const shell=new T.SphereGeometry(1.01,64,36)
 const cut=Math.asin(.021/1.049)
 const parallelShape=new T.TorusGeometry(1,.007,6,80)
 const meridianShape=new T.TorusGeometry(1.049,.005,6,48,PI-2*cut).rotateZ(cut-PI/2)
 // Each meridian ends on one flat of the ten-sided polar hub.
 const p=meridianShape.attributes.position,hubRadius=.021/cos(PI/10)
 for(let j=0;j<=6;j++)for(const end of [0,48])p.setX(49*j+end,.021)
 const pole=new T.CylinderGeometry(hubRadius,hubRadius,.015,10)
 for(const [side,R,x,c] of [[0,left,left-total,ice],[1,right,total-right,amber]]){
  const g=k.group([x,0,0])
  const tint=side?'#f17a19':'#019e97'
  const membrane=k.mat(tint,step===1?.52:.19,.28,.22)
  const skin=[k.ball(R,membrane,O,g),lens(k,shell,tint,.88,g)]
  skin[1].scale.setScalar(R)
  if(side)studyPart(skin,'模型细胞膜','球形模型的表面积为 4πr²。与参考球相比，膜面积变为原来的 ('+r+'/3)² 倍。')
  else studyPart(skin,'参考细胞膜','参考球的半径固定为 3 μm，表面积是 36π μm²。用它比较不同半径下的膜面积。')
  k.glow(O,tint,2.286*R,g)
  if(side)choose(k,g,0,cycle(r,3,12))
  const inner=k.mesh(skin[0].geometry,k.mat(side?'#ec8d36':'#24879a',step===2?.72:.14),O,g)
  inner.scale.setScalar(.97)
  if(side)studyPart(inner,'模型细胞内部','球体积随半径的三次方增长。模型半径加倍，体积变为八倍，每单位体积对应的膜面积减半。')
  else studyPart(inner,'参考细胞内部','参考球的体积为 36π μm³。每立方微米体积对应一平方微米的膜面积。')
  const grid=k.group(O,g)
  studyPart(grid,'球面比较网格','十条经线从一极连到另一极。两球转过的角度相同，半径越大，经线越长。')
  // Uniform in height and azimuth increment. The two wire families sit
  // outside the membrane on separate radii, meeting only at polar hubs.
  const n=Math.round(150*R*R),latitude=R*1.019,longitude=R*1.049
  const samples=part('膜面积采样点','两球按相同的面密度布点。半径加倍时，表面积变成四倍，球面上的亮点也大约增至四倍。')
  lights(k,Array.from({length:n},(_,i)=>{
   const y=1-2*(i+.5)/n,h=sqrt(max(0,1-y*y)),a=i*2.399963
   return [[latitude*h*cos(a),latitude*y,latitude*h*sin(a)],c,5]
  }),grid,samples)
  const ink=flatTint(k,side?'#a4550b':'#026e6e',.49)
  const parallels=new T.InstancedMesh(parallelShape,ink,5)
  const meridians=new T.InstancedMesh(meridianShape,ink,10)
  const matrix=new T.Matrix4(),arc=new T.Matrix4().makeScale(R,R,R)
  for(let i=-2;i<=2;i++){
   const a=i*PI/6,scale=latitude*cos(a)
   parallels.setMatrixAt(i+2,matrix.makeRotationX(-PI/2).scale(new T.Vector3(scale,scale,scale)).setPosition(0,latitude*sin(a),0))
  }
  for(let i=0;i<10;i++)meridians.setMatrixAt(i,matrix.makeRotationY(i*tau/10).multiply(arc))
  grid.add(parallels,meridians)
  studyPart(parallels,'纬圈','五条纬圈平行排列。中间一圈最大，越靠近两极，圆周越小。')
  for(const sign of [-1,1])k.mesh(pole,ink,[0,sign*longitude*cos(cut),0],grid).scale.setScalar(R)
  const units=side?r:3
  const ticks=ruling(k,Array.from({length:units},(_,i)=>[[scale*(i+1),-.042,0],[scale*(i+1),.042,0]]),c,.92,g)
  studyPart([k.rod([sqrt(.047**2-.023**2),0,0],[R,0,0],.023,c,g),k.ball(.047,c,O,g),ticks],
   side?'模型球半径':'参考球半径','从球心量到球面，每小格为 1 μm。参考半径是 3 μm，模型半径是 '+r+' μm，表面积与体积之比为 3/r。')
  k.label((side?'模型 ':'参考 ')+(side?r:3)+' μm',[0,R,0],c,g)
  if(step===3)k.label(side?'S/V ≈ '+round(ratio)+' μm⁻¹':'S/V = 1 μm⁻¹',[0,-R,0],c,g)
  k.tick(t=>{
   grid.rotation.y=PI*.5*t
   if(step===1)membrane.opacity=.47+.15*sin(t*tau)
   if(step===2)inner.material.opacity=.64+.15*sin(t*tau)
  })
 }
}
export const collegeModels={ellipse,projectile,derivative,disks,cross,wave,field,orbit,flow,methane,surface}


// Shared by the high-school and university model sets.
export const studyGeometry={ruling,enamel,lens,lights,ruler,slate,spark,sheet,segment}
