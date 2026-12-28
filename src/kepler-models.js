import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {round} from './courses.js'
import {keplerCalc} from './kepler.js'
import {studyGeometry} from './college-models.js'
import {studyPart} from './study-part.js'

const {enamel,ruling,segment,sheet}=studyGeometry
const {PI,sin,cos,hypot}=Math,turn=PI*2
const amber='#ff8719',teal='#00d3ba',metal='#556665',cream='#fff3ce'
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
const O=[0,0,0]
const nextE=e=>e<.6?+(e+.1).toFixed(1):0
const nextN=n=>n<16?n+2:6

function lathe(profile,n){
 const geo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n)
 // The first or last row on the axis has coincident vertices. Keep its
 // normals and UV seam, but submit only the non-degenerate half of each quad.
 const start=profile[0][0]===0,end=profile.at(-1)[0]===0
 const src=geo.index.array,stride=(profile.length-1)*6
 const index=new src.constructor(src.length-n*3*(Number(start)+Number(end)))
 for(let j=0;j<n;j++){
  index.set(src.subarray(j*stride+(start?3:0),(j+1)*stride-(end?3:0)),j*index.length/n)
 }
 geo.setIndex(new T.BufferAttribute(index,1))
 return geo
}

function photosphere(k,r){
 const shell=new T.Mesh(new T.SphereGeometry(r,72,44),new T.ShaderMaterial({
  vertexShader:`varying vec3 unit;varying float edge;
   void main(){
    unit=normal;vec4 p=modelViewMatrix*vec4(position,1.);
    edge=dot(normalize(normalMatrix*normal),normalize(-p.xyz));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 unit;varying float edge;
   float hash(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.zyx+33.33);
    return fract((p.x+p.y)*p.z);
   }
   float noise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec3 x=vec3(1.,0.,0.),y=x.yxz,z=x.yzx;
    return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
               mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
   }
   void main(){
    float a=noise(unit*6.);
    float b=noise(unit*27.+a);
    float c=noise(unit*52.+b);
    float hot=.45*a+.33*b+.22*c;
    vec3 col=mix(vec3(.84,.041,.003),vec3(1.,.87,.18),smoothstep(.23,.72,hot));
    col=mix(col,vec3(1.,.95,.62),pow(1.-clamp(edge,0.,1.),2.));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 }))
 const loops=[]
 for(let j=0;j<6;j++){
  const angle=turn*j/6
  // Both feet are inside the photosphere. The loops turn with the surface.
  const pts=seq(16,t=>{
   const d=r*(.907+(.25+.052*cos(2*angle))*sin(t*PI)),a=angle+(.57+.13*sin(angle))*t
   const h=r*(.17*cos(3*angle)+.145*sin(t*PI+angle))
   return new T.Vector3(d*cos(a),h,d*sin(a))
  })
  loops.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.031*r,8))
 }
 k.mesh(mergeGeometries(loops),k.basic('#ffae3e',.79),O,shell)
 return shell
}
function star(k,r,F,g,shared){
 const hub=k.group(F,g)
 const shell=shared.star?.clone()??photosphere(k,r)
 shared.star??=shell
 hub.add(shell)
 k.glow(O,'#ff861a',r*5.6,hub)
 k.tick(t=>shell.rotation.y=.727*t)
 return hub
}

function traveller(k,r,far,g,shared){
 const planet=k.group(O,g),sphere=new T.SphereGeometry(r,56,36)
 const p=sphere.attributes.position,colors=new Float32Array(p.count*3),tone=new T.Color()
 const cold=new T.Color(far?'#003c47':'#963112'),hot=new T.Color(far?'#35ffdf':'#ffe4a9')
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/r,y=p.getY(i)/r,z=p.getZ(i)/r
  const oval=Math.exp(-10*(x-.25)**2-45*(y+.24)**2-5*(z-.93)**2)
  const band=y+.03*sin(7*z+3*x)+.026*sin(9*x)+.16*oval
  const s=.46+.29*cos(17*band)+.157*sin(32*band)+.089*sin(103*band)+.28*oval
  tone.copy(cold).lerp(hot,T.MathUtils.clamp(s,0,1)).toArray(colors,3*i)
 }
 sphere.setAttribute('color',new T.BufferAttribute(colors,3))
 const surface=k.mat('#ffffff',1,.113,.39);surface.vertexColors=true
 // Spin about the tilted local pole without making that pole precess.
 const equator=k.group(O,planet)
 equator.rotation.z=.31
 const body=k.mesh(sphere,surface,O,equator)
 const rim=k.ring(r*1.48,.078*r,k.basic(far?teal:amber),O,equator)
 const band=k.mesh(shared.band??=new T.RingGeometry(r*1.17,r*1.35,64),shared.veil??=k.basic(cream,.67),O,equator)
 // The annulus is planar. Only one side can face the camera at a time.
 band.material.forceSinglePass=true
 band.rotation.x=-PI/2
 studyPart([rim,band],'行星赤道环','球面纹理绕自转轴转动，环面与轴垂直。比较公转快慢时，看相同时间内环心沿轨道走过的弧长，不用球面纹理的转角。')
 k.glow(O,far?teal:amber,3.49*r,planet)
 k.tick(t=>body.rotation.y=turn*t)
 return planet
}

// Close the rail with a common analytic tangent on both sides of periapsis.
function rail(A,B,height,radius){
 const ellipse=new T.Curve()
 ellipse.getPoint=(u,out=new T.Vector3())=>out.set(A*cos(turn*u),height,-B*sin(turn*u))
 ellipse.getTangent=(u,out=new T.Vector3())=>out.set(-A*sin(turn*u),0,-B*cos(turn*u)).normalize()
 return new T.TubeGeometry(ellipse,384,radius,8,true)
}

function boundedArc(trace,r){
 const curve=new T.CatmullRomCurve3(trace.map(p=>new T.Vector3(...p)))
 const tube=new T.TubeGeometry(curve,160,r,8)
 const {tubularSegments:last,radialSegments:sides}=tube.parameters
 // The endpoint buttons detach in the parts view. Close both cuts using
 // exact copies of the rims, with flat normals independent of the tube wall.
 const first=tube.attributes.position.count
 for(const [name,attr] of Object.entries(tube.attributes)){
  const data=new Float32Array((first+2*sides)*attr.itemSize)
  data.set(attr.array)
  tube.setAttribute(name,new T.BufferAttribute(data,attr.itemSize))
 }
 const {position,normal,uv}=tube.attributes,wall=tube.index.array
 const index=new Uint16Array(wall.length+6*(sides-2))
 index.set(wall)
 let at=wall.length
 for(const end of [0,1]){
  const row=end*last,start=first+end*sides,axis=tube.tangents[row],sign=end?1:-1
  for(let j=0;j<sides;j++){
   position.copyAt(start+j,position,row*(sides+1)+j)
   normal.setXYZ(start+j,sign*axis.x,sign*axis.y,sign*axis.z)
   uv.setXY(start+j,.5+.5*cos(turn*j/sides),.5+.5*sin(turn*j/sides))
   if(j<2)continue
   index[at++]=start
   index[at++]=start+j-1+end
   index[at++]=start+j-end
  }
 }
 tube.setIndex(new T.BufferAttribute(index,1))
 return tube
}

function endButton(radius,arcR){
 // Flat seats span both the support pin below and the travelling shoe
 // above. Keep the upper face flush with the arc to avoid a step.
 const seat=.016
 const flank=seq(22,t=>[seat+(radius-seat)*sin(PI*t),-arcR*cos(PI*t)])
 return lathe([[0,-arcR],...flank,[0,arcR]],32)
}

// Eccentric anomaly gives an exact point on the ellipse. It is used only
// to tessellate the arc between two *time-derived* limits, never as a clock.
function fans(k,g,q,far,F,A,B,color){
 const lo=q.window(far,0).E,hi=q.window(far,1).E
 const count=384
 const points=[F,...seq(count,u=>[A*cos(lo+u*(hi-lo)),F[1],-B*sin(lo+u*(hi-lo))])]
 const waiting=sheet(k,points,color,.199,g),swept=sheet(k,points,color,.452,g)
 for(const face of [waiting,swept]){
  face.material.forceSinglePass=true
  face.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  // Keep the full-window bounds even when the first frame has zero area.
  face.geometry.computeBoundingSphere()
  k.bind(face,1,nextN(q.n))
 }
 function fill(mesh,from,to){
  const p=mesh.geometry.attributes.position
  for(let i=0;i<=count;i++){
   const E=i===count?to:from+(to-from)*i/count
   p.setX(i+1,A*cos(E));p.setZ(i+1,-B*sin(E))
  }
  p.needsUpdate=true
 }
 return {waiting,swept,update(E){
  fill(swept,lo,E)
  fill(waiting,E,hi)
 }}
}

function housing(k,H){
 const dial=new T.Group()
 // A lathed, bevelled metal instrument body with a recessed face.
 const profile=[[0,-.172],[H*.68,-.172],[H*.68+.012,-.202],[H*.74,-.202],[H*.74+.012,-.172],
  [H-.088,-.172],[H-.019,-.131],[H,-.1],[H,-.055],[H-.006,-.05],[H-.006,-.026],
  [H,-.021],[H,.014],[H-.024,.049],[H-.078,.064],[H-.121,.033],[0,.033]]
 k.mesh(lathe(profile,134),k.mat('#243436',1,.61,.31),O,dial)
 k.ring(H-.069,.017,enamel(k,'#dd9450',.051,.67),[0,.069,0],dial)
 k.ring(H-.002,.009,k.basic('#63c6ad'),[0,-.038,0],dial)
 k.cyl(H-.131,H-.131,.013,k.mat('#132929',1,.17,.51),[0,.034,0],dial)
 return dial
}

function graduations(k,q,A,B,track,deck,orbitR,point,g){
 // Orbit ticks are spaced in *time*. The longer gaps near periapsis
 // distinguish the trajectory from a standard uniformly marked ellipse.
 const marks=[],inset=[]
 for(let j=0;j<q.n*8;j++){
  const p=point(q.state(j/(8*q.n)),track),d=j%8===0?.126:.062
  const norm=new T.Vector3(p[0]/A**2,0,p[2]/B**2).normalize()
  marks.push([p,[p[0]+norm.x*d,p[1],p[2]+norm.z*d]])
  if(j%8===0)inset.push(p)
 }
 const ticks=ruling(k,marks,'#b5d4bc',.76,g)
 // Each major time graduation sits on a flared pin fixed to the metal dial.
 const lift=track-deck-orbitR+.002
 const pin=lathe([[0,.002],[.029,0],[.029,.007],[.015,.013],[.015,lift-.009],[.022,lift-.006],[.022,lift],[0,lift]],10)
 const dots=new T.InstancedMesh(pin,k.mat(cream),q.n)
 const matrix=new T.Matrix4()
 inset.forEach(([x,,z],i)=>dots.setMatrixAt(i,matrix.makeTranslation(x,deck,z)))
 g.add(dots)
 return {ticks,dots,inset}
}

function instrument(k,q,step,x,which,shared){
 const split=which!==null,s=split?.253:.527,A=q.a*s,B=q.b*s
 const deck=split?-.185:-.294,track=split?-.135:-.212,level=split?-.089:-.152
 const orbitR=split?.011:.017,arcR=split?.022:.031,starR=split?.157:.314,planetR=split?.094:.145
 const g=k.group([x,.102,0]),C=q.c*s,F=[C,level,0],point=(state,y=level)=>[s*state.x,y,-s*state.y]
 const rim=split?.259:.372,H=A+rim,D=B+rim
 const dial=shared.dial?.clone()??housing(k,H)
 shared.dial??=dial
 g.add(dial)
 dial.position.y=deck-.0405
 dial.scale.z=D/H
 studyPart(dial,'轨道仪底盘','底盘托住轨道和刻度。合拢后点底盘可改变每周期的等分数，等分越多，每段用时越短。')
 k.bind(dial,1,nextN(q.n))
 const scale=shared.scale
 const {ticks,dots,inset}=scale??(shared.scale=graduations(k,q,A,B,track,deck,orbitR,point,g))
 const divisions=scale?[ticks.clone(),dots.clone()]:[ticks,dots]
 if(scale)g.add(...divisions)
 studyPart(divisions,'等时刻度','相邻长刻线相隔一个周期的 1/n，再细分成八个相等时段。同样时间里走得越快，刻线越疏。')
 const path=k.mesh(shared.rail??=rail(A,B,track,orbitR),shared.brass??=k.basic('#d4b878'),O,g)
 studyPart(path,'行星轨道','半长轴固定。合拢后点轨道改变离心率，观察椭圆的短轴和焦点位置怎样变化。')
 k.bind(path,0,nextE(q.e))
 const centreY=.061,hub=star(k,starR,[C,centreY,0],g,shared)
 const base=split?.071:.099,seat=split?.042:.062,foot=deck-centreY,alloy=shared.alloy??=enamel(k,metal,.08,.66)
 const stand=shared.stand??=lathe([[0,foot+.003],[base-.012,foot+.003],[base,foot],[base,foot+.009],[base-.008,foot+.017],
  [seat,foot+.024],[seat,-starR+.001],[seat+.006,-starR+.01],[0,-starR+.01]],32)
 studyPart(k.mesh(stand,alloy,O,hub),'焦点定位座','恒星下方的支座标出引力中心，它与椭圆中心相距 ae。半长轴 a 固定时，增大离心率 e，支座就沿长轴向近点移动。')
 studyPart(hub,'焦点恒星','恒星位于轨道的一个焦点，是引力中心，也是扫过面积的共同顶点。圆轨道的两个焦点在圆心重合。')
 k.bind(hub,0,nextE(q.e))
 const axes=[],ink=k.basic('#7e9c97'),y=deck+.006,axis=(x,z,u,v)=>axes.push(k.rod([x,y,z],[u,y,v],.006,ink,g))
 const ring=C===0?base+.024:.064,h=A-.029
 // A time graduation can fall just off the minor axis on eccentric orbits.
 const v=inset.reduce((length,[x,,z])=>Math.abs(x)<.035?Math.min(length,Math.abs(z)-.029):length,B)
 if(split)axis(-h,0,C-base,0)
 else{
  axis(-h,0,-ring,0)
  if(C)axis(ring,0,C-base,0)
 }
 axis(split||C?C+base:ring,0,h,0)
 if(!split){
  axis(0,-v,0,-ring)
  axis(0,ring,0,v)
  studyPart(k.ring(ring,.011,metal,[0,deck+.011,0],g),'轨道中心环','看两条参考轴交会处的小环。环心是椭圆两条轴的中点。改变离心率时环心不动，只有离心率为零时恒星才位于环心。')
  k.label(q.e===0?'圆心':'恒星 · 焦点',[C,.037,0],amber,g)
 }
 studyPart(axes,'轨道参考轴',split?'两台仪器的水平轴都穿过轨道中心和恒星。比较星体到轴两端的距离，能看出两段的远近。':'两条互相垂直的轴在轨道中心相交。离心率越大，恒星沿水平轴偏离中心越远。')
 for(const far of [false,true]){
  if(split&&which!==far)continue
  const col=far?teal:amber,sample=t=>point(q.window(far,t))
  const trace=seq(128,sample)
  const edge=k.mesh(boundedArc(trace,arcR),enamel(k,col,.3,.22),O,g)
  k.bind(edge,1,nextN(q.n))
  const fan=fans(k,g,q,far,F,A,B,col)
  const region=[edge,fan.waiting,fan.swept]
  const dot=traveller(k,planetR,far,g,shared)
  const foot=level+arcR-centreY
  // Close the seat under the globe as well as the shoe on the arc.
  const stem=shared.stem??=lathe([[0,foot-.002],[.014,foot-.002],[.014,foot+.005],[.009,foot+.009],
   [.009,-planetR],[.016,-planetR+.004],[0,-planetR+.004]],16)
  studyPart(k.mesh(stem,enamel(k,col,.14,.61),O,dot),'行星定位杆','从侧面看，细杆把行星中心的位置投到着色弧线上。沿盘面量焦点到杆脚的距离，就能比较远近，杆高不计入星间距离。')
  studyPart(dot,'行星位置标记','两种颜色记录同一颗行星在两个不同时段的位置。比较标记经过相邻刻线的路程，可判断快慢。')
  k.bind(dot,1,nextN(q.n))
  const radius=segment(k,split?.011:.014,k.basic(col),g,line=>
   studyPart(line,'星体连线','这条线从恒星指向行星。引力沿连线作用，对焦点的力矩为零，因此连线的扫面速率恒定。'))
  const border=k.basic(col,.816),cap=shared.cream??=k.basic(cream)
  // Only the opaque posts and caps belonging to this interval are batched.
  // Each translucent radius keeps its own draw and sort position.
  const bottom=track+orbitR-.003,top=level-arcR+.003
  const posts=new T.InstancedMesh(shared.post??=new T.CylinderGeometry(.011,.011,top-bottom,12),alloy,2)
  const stops=new T.InstancedMesh(shared.stop??=endButton(split?.029:.044,arcR),cap,2)
  const matrix=new T.Matrix4(),limits=[posts,stops]
  for(const [i,end] of [trace[0],trace.at(-1)].entries()){
   limits.push(k.rod(F,end,.008,border,g))
   posts.setMatrixAt(i,matrix.makeTranslation(end[0],(bottom+top)/2,end[2]))
   stops.setMatrixAt(i,matrix.makeTranslation(...end))
  }
  g.add(posts,stops)
  studyPart(limits,'时段起止标记','弧线两端的圆帽和连到焦点的细线标出起止位置。增大等分数 n，每段用时 T/n 缩短，两端就沿轨道向这段的时间中点靠拢。')
  const tag=q.e===0?(far?'左段':'右段'):(far?'远点段':'近点段')
  const note=q.e===0?'圆轨道上速率处处相等。两段经过相同时间，弧长和扫过的面积都相等。':
   far?'行星在远点附近走得较慢，弧较短，但星体连线较长。等时扫过的面积与近点段相同。':
       '行星在近点附近走得较快，弧较长，但星体连线较短。加深的颜色表示已经扫过的部分。'
  studyPart(region,tag+'扫过区域',note)
  if(step===3){
   // Preserve the apsidal projection and velocity scale. The globe passes
   // under both the shaft and the wider cone as the selected interval runs.
   const shaft=.029,arrowY=centreY+planetR+2.6*shaft+.012
   const state=q.window(far,.5),centre=point(state,arrowY)
   const front=q.window(false,.5)
   const speedScale=1.194/hypot(front.vx,front.vy)
   const velocity=k.arrow(centre,[centre[0],centre[1],centre[2]-speedScale*state.vy],enamel(k,col),shaft,g)
   studyPart(velocity,'中点速度箭头','两支箭头表示各时段正中时刻的速度，都垂直于星体连线。此时距离与速率的乘积相等。')
   k.label(q.e===0?'速率相同':far?'远点 · 基准速率':'近点 · 约 '+round(q.speedRatio)+' 倍',centre,col,g)
  }else{
   const detail=step===2?' · 面积 ≈ '+round(q.swept):' · T/'+q.n
   k.label(tag+detail,point(q.window(far,.5),.032),col,g)
  }
  if(split){
   // Synchronized gauges sweep the same fraction of one full period.
   const radius=.251,x=far?.27:-.27
   const clock=k.group([x,deck+.067,.572],g)
   studyPart(clock,'同步计时盘','两根指针从相同刻度起步，走到下一条长刻线都代表经过了 T/n。短刻线在半程。比较扫过的面积时，先核对用时相同。')
   const casework=shared.clock??=lathe([[0,-.064],[.182,-.064],[.198,-.067],[.198,-.054],[.189,-.043],[.189,-.031],[radius-.013,-.021],
    [radius,-.013],[radius,.017],[0,.017]],64)
   k.mesh(casework,shared.finish??=k.mat('#2a3b42',1,.53,.24),O,clock)
   k.ring(radius,.021,metal,[0,.019,0],clock)
   const at=(u,r=radius)=>[r*sin(u*turn),.028,-r*cos(u*turn)]
   ruling(k,seq(2*q.n-1,(t,j)=>[at(j/(2*q.n),j%2?.206:.176),at(j/(2*q.n),.228)]),cream,.91,clock)
   const hand=k.group(O,clock)
   k.rod([0,.055,0],[0,.055,-.209],.015,col,hand)
   const boss=shared.boss??=lathe([[0,.017],[.032,.017],[.032,.035],[.026,.04],[.026,.07],[.019,.078],[0,.078]],24)
   const spindle=k.mesh(boss,k.basic(col),O,clock)
   const tip=k.ball(.012,cap,[0,.078,0],clock)
   studyPart([hand,spindle,tip],'计时指针与轴','两根指针分别绕盘心的短轴匀速转动。指针转过相同角度表示经过相同时间。此时两段弧长可以不同，扫过的面积却相等。')
   k.bind(clock,1,nextN(q.n))
   k.tick(t=>hand.rotation.y=-turn*t/q.n)
  }
  function setPhase(t){
   const state=q.window(far,t)
   dot.position.set(s*state.x,centreY,-s*state.y)
   radius(F,point(state))
   fan.update(state.E)
  }
  setPhase(0)
  k.tick(setPhase)
 }
}

export const keplerModels={
 kepler(k,[e,n],step){
  // Both instruments have the same dimensions and ephemeris in this kit.
  // Independent transforms and fan buffers remain local to each instrument.
  const q=keplerCalc(e,n),shared={}
  k.view([.252,.195,.024,.012][step],[.737,.957,1.45,1.322][step],[1.023,1.096,1.103,.827][step])
  if(step===1||step===2){
   instrument(k,q,step,-1.683,false,shared)
   instrument(k,q,step,1.683,true,shared)
  }else instrument(k,q,step,0,null,shared)
 }
}
