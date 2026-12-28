import * as T from 'three'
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

function star(k,r,F,g){
 const hub=k.group(F,g)
 const shell=k.mesh(new T.SphereGeometry(r,72,44),new T.ShaderMaterial({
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
 }),O,hub)
 for(let j=0;j<6;j++){
  const angle=turn*j/6
  // Chromospheric arcs decorate the star, never the orbital trace.
  const pts=seq(16,t=>{
   const d=r*(.907+.294*sin(t*PI)),a=angle+.632*t
   return [d*cos(a),r*.195*sin(t*PI),d*sin(a)]
  })
  k.tube(pts,.031*r,k.basic('#ffae3e',.79),hub)
 }
 k.glow(O,'#ff861a',r*5.6,hub)
 k.tick(t=>shell.rotation.y=.727*t)
 return hub
}

function traveller(k,r,far,g){
 const planet=k.group(O,g),sphere=new T.SphereGeometry(r,56,36)
 const colors=[],p=sphere.attributes.position
 const cold=new T.Color(far?'#003c47':'#963112'),hot=new T.Color(far?'#35ffdf':'#ffe4a9')
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/r,y=p.getY(i)/r,z=p.getZ(i)/r
  const band=y+.03*sin(7*z+3*x)+.026*sin(9*x)
  const s=.46+.29*cos(17*band)+.157*sin(32*band)+.089*sin(103*band)
  colors.push(...cold.clone().lerp(hot,s).toArray())
 }
 sphere.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const surface=k.mat('#ffffff',1,.113,.39);surface.vertexColors=true
 const body=k.mesh(sphere,surface,O,planet)
 body.rotation.z=.31
 k.ring(r*1.48,.078*r,k.basic(far?teal:amber),O,planet)
 k.glow(O,far?teal:amber,3.49*r,planet)
 k.tick(t=>body.rotation.y=turn*t)
 return planet
}

function instrument(k,q,step,x,which){
 const split=which!==null,s=split?.253:.527,A=q.a*s,B=q.b*s
 const g=k.group([x,.102,0]),F=[q.c*s,.037,0],point=(state,y=.032)=>[s*state.x,y,-s*state.y]
 const rim=split?.259:.372,H=A+rim,D=B+rim
 const dial=k.group([0,-.192,0],g)
 studyPart(dial,'轨道仪底盘','底盘托住轨道和刻度。合拢后点底盘可改变每周期的等分数，等分越多，每段用时越短。')
 dial.scale.z=D/H
 // A lathed, bevelled metal instrument body with a recessed face.
 const profile=[[0,-.172],[H-.088,-.172],[H-.019,-.131],[H,-.1],[H,.014],[H-.024,.049],[H-.078,.064],[H-.121,.033],[0,.033]]
 k.mesh(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),134),k.mat('#243436',1,.61,.31),O,dial)
 k.ring(H-.069,.017,enamel(k,'#dd9450',.051,.67),[0,.069,0],dial)
 k.ring(H-.011,.009,k.basic('#63c6ad'),[0,-.038,0],dial)
 k.cyl(H-.131,H-.131,.013,k.mat('#132929',1,.17,.51),[0,.034,0],dial)
 k.bind(dial,1,nextN(q.n))
 // Orbit ticks are spaced in *time*. The longer gaps near periapsis
 // distinguish the trajectory from a standard uniformly marked ellipse.
 const marks=[],inset=[]
 for(let j=0;j<q.n*8;j++){
  const p=point(q.state(j/(8*q.n)),-.056),d=j%8===0?.126:.062
  const norm=new T.Vector3(p[0]/A**2,0,p[2]/B**2).normalize()
  marks.push([p,[p[0]+norm.x*d,p[1],p[2]+norm.z*d]])
  if(j%8===0)inset.push(p)
 }
 const ticks=ruling(k,marks,'#b5d4bc',.76,g)
 const dots=inset.map(p=>k.cyl(.021,.021,.018,cream,[p[0],-.121,p[2]],g))
 studyPart([ticks,...dots],'等时刻度','相邻长刻线相隔一个周期的 1/n，再细分成八个相等时段。同样时间里走得越快，刻线越疏。')
 const path=k.tube(seq(204,u=>point(q.state(u),-.053)),split?.011:.017,k.basic('#d4b878'),g)
 studyPart(path,'行星轨道','半长轴固定。合拢后点轨道改变离心率，观察椭圆的短轴和焦点位置怎样变化。')
 k.bind(path,0,nextE(q.e))
 const hub=star(k,split?.157:.314,F,g)
 studyPart(hub,'焦点恒星','恒星位于轨道的一个焦点，是引力中心，也是扫过面积的共同顶点。圆轨道的两个焦点在圆心重合。')
 k.bind(hub,0,nextE(q.e))
 const axes=[k.rod([-A,-.094,0],[A,-.094,0],.006,k.basic('#7e9c97'),g)]
 if(!split){
  axes.push(k.rod([0,-.094,-B],[0,-.094,B],.006,k.basic('#7e9c97'),g))
  axes.push(k.ring(.064,.011,metal,[0,-.091,0],g))
  k.label(q.e===0?'圆心':'恒星 · 焦点',F,amber,g)
 }
 studyPart(axes,'轨道参考轴',split?'两台仪器的水平轴都穿过轨道中心和恒星。比较星体到轴两端的距离，能看出两段的远近。':'两条互相垂直的轴在轨道中心相交。离心率越大，恒星沿水平轴偏离中心越远。')
 for(const far of [false,true]){
  if(split&&which!==far)continue
  const col=far?teal:amber,sample=t=>point(q.window(far,t))
  const trace=seq(128,sample)
  const edge=k.tube(trace,split?.022:.031,enamel(k,col,.3,.22),g)
  const sector=sheet(k,[F,...trace],col,.199,g)
  k.bind(edge,1,nextN(q.n));k.bind(sector,1,nextN(q.n))
  const moving=sheet(k,[F,...trace],col,.452,g)
  const region=[edge,sector,moving]
  moving.position.y=.004
  const vertices=moving.geometry.attributes.position
  const dot=traveller(k,split?.094:.145,far,g)
  studyPart(dot,'行星位置标记','两种颜色记录同一颗行星在两个不同时段的位置。比较标记经过相邻刻线的路程，可判断快慢。')
  k.bind(dot,1,nextN(q.n))
  const radius=segment(k,split?.011:.014,k.basic(col),g,line=>
   studyPart(line,'星体连线','这条线从恒星指向行星。引力沿连线作用，对焦点的力矩为零，因此连线的扫面速率恒定。'))
  for(const end of [trace[0],trace.at(-1)]){
   region.push(k.rod(F,end,.008,k.basic(col,.816),g))
   region.push(k.ball(split?.029:.044,k.basic(cream),end,g))
  }
  const tag=q.e===0?(far?'左段':'右段'):(far?'远点段':'近点段')
  const note=q.e===0?'圆轨道上速率处处相等。两段经过相同时间，弧长和扫过的面积都相等。':
   far?'行星在远点附近走得较慢，弧较短，但星体连线较长。等时扫过的面积与近点段相同。':
       '行星在近点附近走得较快，弧较长，但星体连线较短。加深的颜色表示已经扫过的部分。'
  studyPart(region,tag+'扫过区域',note)
  if(step===3){
   const state=q.window(far,.5),centre=point(state,.128)
   const front=q.window(false,.5)
   const speedScale=1.194/hypot(front.vx,front.vy)
   const velocity=k.arrow(centre,[centre[0],centre[1],centre[2]-speedScale*state.vy],enamel(k,col),.029,g)
   studyPart(velocity,'中点速度箭头','两支箭头表示各时段正中时刻的速度，都垂直于星体连线。此时距离与速率的乘积相等。')
   k.label(q.e===0?'速率相同':far?'远点 · 基准速率':'近点 · 约 '+round(q.speedRatio)+' 倍',centre,col,g)
  }else{
   const detail=step===2?' · 面积 ≈ '+round(q.swept):' · T/'+q.n
   k.label(tag+detail,trace[64],col,g)
  }
  if(split){
   // Synchronized gauges sweep the same fraction of one full period.
   const radius=.251,x=far?.27:-.27
   const clock=k.group([x,.031,.572],g)
   studyPart(clock,'同步计时盘','两根指针从相同刻度起步，走过一格都代表经过了 T/n。比较扫过的面积时，先核对用时相同。')
   k.cyl(radius,radius,.034,k.mat('#2a3b42',1,.53,.24),O,clock)
   k.ring(radius,.021,metal,[0,.019,0],clock)
   const at=(u,r=radius)=>[r*sin(u*turn),.028,-r*cos(u*turn)]
   ruling(k,seq(q.n-1,(t,j)=>[at(j/q.n,.176),at(j/q.n,.232)]),cream,.91,clock)
   const hand=k.group(O,clock)
   k.rod([0,.046,0],[0,.046,-.209],.018,col,hand)
   k.ball(.033,k.basic(col),[0,.049,0],clock)
   k.bind(clock,1,nextN(q.n))
   k.tick(t=>hand.rotation.y=-turn*t/q.n)
  }
  k.tick(t=>{
   const state=q.window(far,t),P=point(state,.061)
   dot.position.set(...P);radius(F,P)
   for(let i=0;i<=128;i++){
    const point=q.window(far,t*i/128)
    vertices.setXYZ(i+1,s*point.x,.032,-s*point.y)
   }
   vertices.needsUpdate=true
  })
 }
}

export const keplerModels={
 kepler(k,[e,n],step){
  const q=keplerCalc(e,n)
  k.view([.252,.195,.024,.012][step],[.737,.957,1.45,1.322][step],[1.023,1.096,1.103,.827][step])
  if(step===1||step===2){
   instrument(k,q,step,-1.683,false)
   instrument(k,q,step,1.683,true)
  }else instrument(k,q,step,0,null)
 }
}
