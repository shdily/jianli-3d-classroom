import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {round} from './courses.js'
import {planets,planetType,poles,organs,route,elements,imageDistance} from './nature.js'
import {scienceFx} from './science-models.js'
import {measure} from './lesson-trace.js'
import {studyPart} from './study-part.js'
const {batch,specks,luminous,shell,sphere,beacon,terrainNoise}=scienceFx
const {PI,cos,sin}=Math,tau=2*PI
const mint='#60ffef',gold='#ffbd3d',blue='#2cbafa',white='#fff6dc',pink='#ff4d74',navy='#132957'
const arc=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
function part(node,name,note){
 node.userData.assembly={name,note}
 return node
}
function ellipse(k,pos,size,m,parent=k.root){
 const o=k.ball(1,m,pos,parent)
 o.scale.set(...size)
 return o
}
function select(k,pos,r,parent=k.root,color=gold){
 const mark=k.ring(r,.014,k.basic(color),pos,parent)
 mark.userData.helper=true
 mark.rotation.x=0
 k.tick(t=>mark.scale.setScalar(1+.056*sin(tau*2*t)))
}
function pathMarker(k,points,c,r=.056){
 const f=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
 const b=beacon(k,points[0],c,k.root,r)
 k.tick(t=>f.getPointAt(t,b.position))
 return b
}
function planet(k,i,pos,r,smallGlobe){
 if(i===3){
  // The same graticule appears at two scales. Fit both strokes inside
  // the atmosphere rather than drawing full-size rods on the small globe.
  // A straight chord between two inner vertices must clear the globe.
  // At 56 segments the narrowest radius is 1.002 r cos(π/56) > r.
  const segments=r<.5?56:80
  const equator=new T.TorusGeometry(r*1.006,r*.004,6,segments)
  const circles=new Map([[r+.005,equator]])
  // Keep even the outer edge of a meridian under the atmosphere's
  // flat triangle faces, including midway between latitude bands.
  const ball=(radius,m,center,body)=>k.mesh(new T.SphereGeometry(radius,40,24),m,center,body)
  const grid={...k,ball,meridianGeometry:equator,ring:(radius,t,m,center,body)=>{
   const ratio=r*1.006/Math.hypot(radius,center[1])
   if(!circles.has(radius))circles.set(radius,new T.TorusGeometry(radius*ratio,r*.004,6,segments))
   const line=k.mesh(circles.get(radius),m,[0,center[1]*ratio,0],body)
   line.rotation.x=-PI/2
   return line
  }}
  return sphere(grid,r,pos,[.48,.26,.837],'#04d6eb','#0c1750',true)
 }
 const colors=['#ff4405','#796b6c','#dc7e20','#02a5ee','#d74820','#ad4826','#d78741','#08bfcf','#1933cb']
 const highs=['#fff036','#e4c6a4','#ffdab2','#bceddf','#ffaf5d','#ffe9ca','#ffe9bb','#baffea','#1674ff']
 const material=new T.ShaderMaterial({
  uniforms:{low:{value:new T.Color(colors[i])},high:{value:new T.Color(highs[i])},planet:{value:i}},
  vertexShader:`varying vec3 N,V,q;
   void main(){vec4 mv=modelViewMatrix*vec4(position,1.);q=normal;N=normalMatrix*normal;V=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:terrainNoise+`varying vec3 N,V,q;uniform vec3 low,high;uniform int planet;
   void main(){
    vec3 n=normalize(q);float field=fbm(5.6*n);
    float v=planet==1?lunar(n):smoothstep(.25,.84,field);
    if(planet==4 && abs(n.y)>.93+.045*field)v=1.;
    if(planet==2||planet>=5){
     float twist=planet==2?.32:.084;
     float y=n.y+twist*(field-.5);
     v=.66*fbm(vec3(n.x,y*42.,n.z))+.28*sin(y*21.+field*3.)+.12*sin(y*53.);
     if(planet>=7)v=.44+.39*v;
    }
    float light=max(dot(normalize(N),normalize(vec3(-.54,.66,.56))),0.);
    float rim=pow(1.-clamp(dot(normalize(N),normalize(V)),0.,1.),2.4);
    vec3 col=mix(low,high,clamp(v,0.,1.))*(.23+.82*light)+high*.34*rim;
    if(planet==0)col=mix(low,high,field)+vec3(.28,.17,.01);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
 const shared=smallGlobe&&i!==6
 const o=k.mesh(shared?smallGlobe:new T.SphereGeometry(r,r<.5?32:56,r<.5?20:36),material,pos)
 if(shared)o.scale.setScalar(r)
 if(i===6){
  // Tilt the planet and its rings together. Each side of the broad
  // division has its own radial colour profile, visible on both faces.
  o.rotation.z=.31
  const bands=[]
  for(const [inner,outer,c] of [[1.18,1.35,'#a78678'],[1.36,1.61,'#ffc67e'],[1.67,1.81,'#e7b48b']]){
   const segments=r<.5?48:96
   const band=new T.RingGeometry(r*inner,r*outer,segments,6)
   const tint=new T.Color(c),colors=[]
   for(const value of [.56,.94,.77,1,.68,.93,.62]){
    for(let n=0;n<=segments;n++)colors.push(tint.r*value,tint.g*value,tint.b*value)
   }
   band.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   bands.push(band)
  }
  const material=k.basic(white,.88)
  material.vertexColors=true
  // These disjoint flat annuli expose only one face from any direction.
  material.forceSinglePass=true
  k.mesh(mergeGeometries(bands),material,[0,0,0],o).rotation.x=PI/2
  bands.forEach(b=>b.dispose())
 }
 return o
}
function solar(k,[i],step){
 k.view([.21,-.1,.07,0][step],[.25,.14,.34,.12][step],1.02)
 const sun=planet(k,0,[-3.35,-1.2,0],.35)
 part(sun,'太阳','八颗行星都绕太阳公转。这里把它们排成一列，便于比较顺序。')
 k.glow([0,0,0],'#ff6426',1.78,sun)
 k.label('太阳',[-3.35,-1.48,0],gold)
 // At full pulse the ring reaches 1.056 times its outer radius.
 const rail=j=>-2.58+.811*(j-1),rulerY=-1.636
 const scale=part(k.group(),'行星顺序尺','箭头从靠近太阳的一端指向较远的一端。格子等宽，不能从图中量出行星间距。')
 k.arrow([-2.95,rulerY,0],[3.57,rulerY,0],k.basic('#8ad9ff'),.016,scale)
 const smallGlobe=new T.SphereGeometry(1,32,20),ticks=[]
 const selected=k.rod([rail(i),rulerY-.05,0],[rail(i),rulerY+.05,0],.014,k.basic(gold),scale)
 for(let j=1;j<=8;j++){
  const x=rail(j)
  const o=planet(k,j,[x,-1.2,0],[0,.132,.17,.175,.146,.297,.19,.194,.19][j],smallGlobe)
  part(o,planets[j-1],'从太阳向外数，这是第 '+j+' 颗行星，属于'+planetType(j)+'。')
  k.bind?.(o,0,j)
  if(i!==j)ticks.push([[x,rulerY,0]])
  else{
   const marker=k.group([x,-1.2,0])
   marker.userData.helper=true
   if(i===6)marker.scale.x=1.2
   select(k,[0,0,0],.34,marker)
  }
 }
 batch(k,selected.geometry,k.basic(blue),ticks,scale)
 const chosen=planet(k,i,[0,.48,0],1.07)
 part(chosen,'放大图 · '+planets[i-1],'这颗行星也出现在下方的顺序尺上。放大图用于观察外观，尺寸另外缩放。')
 const base=k.ring(i===6?2.02:1.42,.012,k.basic(blue,.75),[0,-.68,0])
 base.userData.helper=true
 base.scale.y=.69
 k.tick(t=>{chosen.rotation.y=.22*sin(tau*t);base.material.opacity=.5+.24*cos(tau*t)})
 k.label('第 '+i+' 颗 · '+planets[i-1],[rail(i),-1.02,0],gold)
 k.label('放大观察 · '+planetType(i),[.48,1.22,.44],mint)
}
// Clip the long straight sides at the colour boundary. Rotating the same
// half-shell gives one continuous bar, without rounded ends at its centre.
function poleShell(){
 const whole=new RoundedBoxGeometry(2.391,.94,.91,2,.098)
 const p=whole.attributes.position,n=whole.attributes.normal
 const vertices=[],normals=[]
 for(let j=0;j<p.count;j+=3){
  if(Math.max(p.getX(j),p.getX(j+1),p.getX(j+2))<=0)continue
  for(let v=j;v<j+3;v++){
   vertices.push(Math.max(0,p.getX(v)),p.getY(v),p.getZ(v))
   normals.push(n.getX(v),n.getY(v),n.getZ(v))
  }
 }
 whole.dispose()
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 return g
}
function magnets(k,[a,b],step){
 k.grounded=true
 k.view([.18,-.12,0,.18][step],[.31,.13,.18,.4][step],1.09)
 const stand=part(k.group(),'磁棒支架','沿底板的蓝边看，两根磁棒排在同一条直线上。判断它们会推开还是吸引，要看中间相对的两端。')
 k.soft([6.82,.18,1.58],k.mat(navy,1,.55,.2),[0,-.63,0],stand)
 // Set a full face of each twelve-sided rail on the stand.
 const railY=-.54+.021*cos(PI/12)
 for(const z of [-.68,.68])k.rod([-3.32,railY,z],[3.32,railY,z],.021,k.basic(blue),stand).rotateY(PI/12)
 const repels=a===b
 const block=poleShell(),letters=[
  [[-.188,-.274],[-.188,.274],[-.11,.274],[.11,-.102],[.11,.274],[.188,.274],[.188,-.274],[.11,-.274],[-.11,.102],[-.11,-.274]],
  [[.188,.274],[-.188,.274],[-.188,-.039],[.11,-.039],[.11,-.196],[-.188,-.196],[-.188,-.274],[.188,-.274],[.188,.039],[-.11,.039],[-.11,.196],[.188,.196]]
 ].map(path=>new T.ExtrudeGeometry(new T.Shape(path.map(p=>new T.Vector2(...p))),{depth:.032,bevelEnabled:false}))
 const ink=k.basic(white),polesMat=['#ff2353','#0b72fd'].map(c=>luminous(k,c,.21,.37))
 const cradle=k.mat('#375c83',1,.51,.27),feet=[],screws=[],trays=[],poleMarks=[]
 for(const side of [-1,1]){
  const inner=side<0?a:b,x=side*1.89
  const g=k.group([x,0,0])
  part(g,(side<0?'左':'右')+'侧磁棒','靠近另一根磁棒的一端是 '+poles[inner-1]+' 极，远端是 '+poles[2-inner]+' 极。合拢后只点这根磁棒调头，看看两支箭头怎样变。')
  trays.push(k.soft([1.7,.07,.92],cradle,[x,-.505,0],stand,.025))
  for(const z of [-1,1]){
   trays.push(k.soft([1.72,.138,.093],cradle,[x,-.471,z*.5065],stand,.021))
   for(const s of [-1,1]){
    feet.push([[x+s*.702,-.758,z*.476]])
    screws.push([[x+s*.702,-.402+.009,z*.5065]])
   }
  }
  k.bind?.(g,side<0?0:1,3-inner)
  for(const dir of [-1,1]){
   const pole=dir===-side?inner:3-inner,c=pole===1?'#ff2353':'#0b72fd'
   k.mesh(block,polesMat[pole-1],[0,0,0],g).rotation.y=dir<0?PI:0
   // Reversible three-dimensional N/S stencil, readable from either face.
   for(const z of [-1,1]){
    const letter=k.mesh(letters[pole-1],ink,[dir*.598,0,z*.455],g)
    letter.rotation.y=z<0?PI:0
    poleMarks.push(letter)
   }
   poleMarks.push(k.box([.99,.012,.15],k.basic(c),[dir*.6,.476,0],g))
  }
  k.label(poles[inner-1]+' 极',[x-.99*side,.36,.42],inner===1?'#ff9a92':'#7bd6ff')
  const direction=side*(repels?1:-1)
  const from=[x-.61*direction,1.11,0],to=[x+.61*direction,1.11,0]
  part(k.arrow(from,to,k.basic(repels?gold:mint),.048),'磁力方向',repels?'中间两个字母相同，同名磁极互相排斥。看两支箭头，左棒受力向左，右棒受力向右。':'中间两个字母不同，异名磁极互相吸引。看两支箭头，左棒受力向右，右棒受力向左。')
  const dot=beacon(k,from,repels?gold:mint)
  dot.userData.helper=true
  k.tick(t=>dot.position.x=from[0]+(to[0]-from[0])*(t===1?1:t*2%1))
 }
 batch(k,new T.CylinderGeometry(.097,.089,.076,24),k.mat('#172238'),feet,stand)
 // The flats of the hex heads fit between the shoulders of the rounded lips.
 trays.push(batch(k,new T.CylinderGeometry(.029,.029,.018,6,1,false,PI/6),k.mat('#9ec1dc',1,.78,.26),screws,stand))
 studyPart(trays,'磁棒托槽','槽底托住磁棒，前后两边帮它摆正。给一根磁棒调头，两根磁棒仍然一样高，正对着的磁极却变了。')
 studyPart(poleMarks,'磁极标记','红条下的 N 表示北极，蓝条下的 S 表示南极。转到背面看看，同一端的字母没有变，每根磁棒只有两个磁极。')
 k.label(repels?'相互排斥':'相互吸引',[0,1.11,0],repels?gold:mint)
}

// A blade has a continuous rim and two surfaces. Its root fits inside a
// 72-degree sector, so the five copies meet the receptacle without crossing.
function petal(k,leaf,fade){
 const pos=[],colors=[],indices=[],rows=32,sides=40
 const base=new T.Color(leaf?'#05692c':'#fd9e23'),tip=new T.Color(leaf?'#72bd48':'#f5316f'),line=new T.Color(leaf?'#a6ec4b':'#ffc0d6')
 function blade(t,w,face){
  const s=sin(t*PI),z=leaf?.225+1.605*t:.305+2.355*t
  const width=Math.min((leaf?.42:1.1)*s**.64,.695*z)
  const y=leaf?-.79-.22*s-.27*t+.048*w*w*s:-.74+.86*t+.22*t*t+.227*w*w*s+.054*sin(12*w)*t*s
  const rib=(leaf?.034:.019)*Math.exp(-40*w*w)*(1-t)
  const thickness=(leaf?.024:.014)+rib
  return [w*width,y+face*thickness*s**.45,z]
 }
 function vertex(t,w,face){
  pos.push(...blade(t,w,face))
  const c=base.clone().lerp(tip,Math.min(1,1.86*t)).lerp(line,.139*(1+cos(w*PI*4))*t+.047)
  const spine=face<0?.16*Math.exp(-46*w*w):0
  c.multiplyScalar((face<0?.81:.9)+.105*cos(12*PI*w+.62*t)+spine)
  colors.push(...c.toArray())
 }
 vertex(0,0,0)
 for(let j=1;j<rows;j++)for(let r=0;r<sides;r++){
  const a=r*tau/sides
  vertex(j/rows,cos(a),sin(a))
  const current=(j-1)*sides+1+r,next=(j-1)*sides+1+(r+1)%sides
  if(j===1)indices.push(0,next,current)
  else indices.push(current-sides,next-sides,current,current,next-sides,next)
  if(j===rows-1)indices.push(current,next,(rows-1)*sides+1)
 }
 vertex(1,0,0)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 const mat=k.mat(0xffffff,fade?.232:1,.09,.32)
 mat.side=T.FrontSide;mat.vertexColors=true
 const o=k.mesh(geo,mat)
 const vein=k.mat(leaf?'#c0f327':'#ac2c39',.55,.124,.325)
 for(const j of leaf?[0]:[-1,0,1]){
  const path=arc(24,u=>{
   const t=.066+.871*u,w=j*.463*(.51+.49*sin(t*PI))
   return blade(t,w,Math.sqrt(1-w*w))
  })
  k.tube(path,leaf?.014:.008,vein,o).visible=!fade
 }
 return o
}

// Place each grain on the emitting anther lobe and then on the curved
// stigma. During transport the two small clusters fan out without crossing.
function carryPollen(k,moving,grain){
 const grains=Array.from({length:13},(_,j)=>{
  const s=j<7?1:-1,r=j?.054:0,a=(j-1)*tau/6
  const x=r*cos(a),z=s*.072+r*sin(a)
  const start=.69+.189*Math.sqrt(1-(x/.094)**2-((z-s*.072)/.081)**2)+.02
  const end=1.34+.132*Math.sqrt(1-(1.36*x/.248)**2-(1.36*z/.246)**2)+.021
  return {x,z,from:start-.87,to:end-1.49}
 })
 const pollen=batch(k,grain,k.basic(gold),grains.map(({x,z,from})=>[[x,from,z],.024]))
 part(pollen,'花粉','沿动画观察花粉离开花药、到达柱头。这里放大了花粉，便于追踪。')
 const curve=new T.CatmullRomCurve3([[-.79,.87,0],[-.8,1.44,.12],[-.39,1.73,.13],[0,1.49,0]].map(v=>new T.Vector3(...v)))
 const matrix=new T.Matrix4().makeScale(.024,.024,.024)
 pollen.boundingSphere=new T.Sphere(new T.Vector3(),.22)
 k.tick(t=>{
  const u=moving?t:0,spread=1+.36*u
  curve.getPointAt(u,pollen.position)
  grains.forEach(({x,z,from,to},j)=>pollen.setMatrixAt(j,matrix.setPosition(spread*x,from+(to-from)*u,spread*z)))
  pollen.instanceMatrix.needsUpdate=true
 })
 return pollen
}
function flower(k,[i],step){
 k.view([.355,-.22,.14,.41][step],i===1?.08:i===5?.18:[.678,.39,.36,.41][step],1.026)
 const green=luminous(k,'#169552',.09,.15)
 const base=part(k.group(),'花柄','从花下方看，细长的花柄托住整朵花。向上看，花柄顶端逐渐变宽，接到花托。')
 // The cup follows the bottom four latitude bands of the receptacle.
 // Match the same 32 meridians so the curved joint closes between vertices.
 const stalk=[[.092,-1.82],[.117,-1.82],[.117,-1.3],[.124,-1.236],[.153,-1.175],[.215,-1.124]]
 for(let j=4;j>=0;j--)stalk.push([.61*sin(j*PI/22),-.87-.24*cos(j*PI/22)])
 k.mesh(new T.LatheGeometry(stalk.map(v=>new T.Vector2(...v)),32),green,[0,0,0],base)
 k.mesh(new T.RingGeometry(.051,.092,32),'#98da55',[0,-1.82,0],base).rotation.x=PI/2
 k.mesh(new T.CircleGeometry(.051,32),'#e1ed9e',[0,-1.82,0],base).rotation.x=PI/2
 const receptacle=part(ellipse(k,[0,-.87,0],[.61,.24,.61],green,base),'花托','花柄顶端膨大的部分是花托。萼片、花瓣、雄蕊和雌蕊从外到内依次长在花托上。')
 const positions=[[1.25,-1.08,.36],[1.73,-.08,.31],[-.79,.69,0],[0,1.35,0],[0,-.52,0]]
 const sepal=petal(k,true,false),blade=petal(k,false,i===1||i===5)
 const antherMat=luminous(k,'#ec730b',.164),dustMat=k.mat('#ffca2c',1,.097,.383)
 // Reuse the two unit spheres at their original resolutions. Each
 // anther keeps its own transform and pick target for both lobes.
 const lobes=[-1,1].map(s=>[[s*.072,0,0],[.081,.189,.094]])
 const grain=new T.SphereGeometry(1,8,6)
 const dust=arc(54,t=>{
  // Leave the emitting tips clear for the travelling grains.
  const a=41*PI*t,h=.273*t-.169,r=Math.sqrt(1-(h/.189)**2)
  return [[Math.sign(cos(a))*.072+.082*r*cos(a),h,.093*r*sin(a)],.019]
 })
 if(i===1)sepal.material.emissive.set('#16420c')
 for(let j=0;j<5;j++){
  const a=j*tau/5-PI/2
  const leaf=j?sepal.clone():sepal,p=j?blade.clone():blade
  if(j)k.root.add(leaf,p)
  leaf.rotation.y=a+PI/5;p.rotation.y=a
  k.bind?.(leaf,0,1);k.bind?.(p,0,2)
  part(leaf,'萼片','绿色的萼片位于花瓣外侧，在花蕾期保护内部结构。')
  part(p,'花瓣','花瓣围绕雄蕊和雌蕊。许多虫媒花靠鲜艳的花瓣吸引传粉动物。')
  if(j===2){positions[0]=[1.5*sin(a+PI/5),-1.12,1.5*cos(a+PI/5)];positions[1]=[2*sin(a),-.03,2*cos(a)]}
  const tx=.79*sin(a),tz=.79*cos(a)
  part(k.tube([[.331*sin(a),-.71,.331*cos(a)],[.51*sin(a),-.36,.51*cos(a)],[.604*sin(a),-.08,.604*cos(a)],[tx,.63,tz]],.035,'#ffce93'),'花丝','花丝支撑花药，两者合起来构成雄蕊。')
  const anther=k.group([tx,.69,tz])
  part(anther,'花药','花药里形成花粉，成熟后可以释放花粉。')
  anther.rotation.y=a
  batch(k,receptacle.geometry,antherMat,lobes,anther)
  part(batch(k,grain,dustMat,dust,anther),'花药表面花粉','花药两侧的黄色小颗粒是留在花药上的花粉。合拢后，对照从花药顶端散出的那一小簇。')
  k.bind?.(anther,0,3)
 }
 const ov=ellipse(k,[0,-.46,0],[.334,.418,.334],shell('#73ff7c',i===5?.42:.96))
 part(ov,'子房','雌蕊基部膨大的部分包围着胚珠。合拢后选择第 5 项可透过子房看内部。')
 k.bind?.(ov,0,5)
 const seeds=part(k.group(),'胚珠','图中这四颗浅色小球表示子房里的胚珠，胚珠数目随植物种类而异。')
 // The ovules attach to a central ridge inside the translucent ovary.
 part(k.rod([0,-.868,0],[0,-.094,0],.026,'#71c942',seeds),'胎座','子房内着生胚珠的部位叫胎座。这朵花的胎座在子房中央，两侧各连着两枚胚珠。')
 for(const x of [-.115,.115])for(const y of [-.55,-.37]){
  part(k.rod([0,y-.033,0],[.58*x,y,-.017],.014,'#bfe772',seeds),'珠柄','每枚胚珠都由一条短柄连接到胎座。合拢后选子房，沿短柄可以找到对应的胚珠。')
  ellipse(k,[x,y,0],[.084,.084,.107],'#d8ffe7',seeds)
 }
 k.bind?.(seeds,0,5)
 part(k.cyl(.082,.116,1.387,green,[0,.587,0]),'花柱','花柱位于雌蕊中央，连接柱头和子房。')
 const stigma=ellipse(k,[0,1.34,0],[.248,.132,.246],luminous(k,'#e3ff36',.32))
 part(stigma,'柱头','柱头在雌蕊顶端，能接收花粉。花粉落到柱头上，传粉过程就完成了。')
 // Two staggered rows of papillae frame the pollen landing area.
 const papillose=Array.from({length:55},(_,n)=>{
  const a=n<25?n*tau/25:(n-24.5)*tau/30,r=n<25?.792:.93
  return [[r*cos(a),Math.sqrt(1-r*r),r*sin(a)],[.056,.132,.064]]
 })
 part(batch(k,grain,k.mat('#c9bc11'),papillose,stigma),'柱头乳突','柱头表面有许多细小的突起，帮助接住花粉。合拢后观察花粉落下，乳突始终留在柱头上。')
 k.bind?.(stigma,0,4)
 const pollen=carryPollen(k,step>=2||i===4,grain)
 select(k,positions[i-1],[0,.267,.32,.275,.285,.364][i])
 k.label(i+' · '+organs[i-1],positions[i-1],gold)
 const alt=i===4?3:4
 k.label(organs[alt-1],positions[alt-1],mint)
 if(step>=2)k.label('花粉',[0,.06,0],white,pollen)
}

// A continuous muscle wall joins the four chambers. The upper part is
// broad and the ventricular tip leans to the person's left (viewer right).
function wall(k,material,parent,profile){
 const geometry=new T.SphereGeometry(1,32,22)
 const p=geometry.attributes.position
 for(let j=0;j<p.count;j++)p.setXYZ(j,...profile(p.getX(j),p.getY(j),p.getZ(j)))
 geometry.computeVertexNormals()
 return k.mesh(geometry,material,[0,0,0],parent)
}
function chamber(k,g,j,src){
 const lower=j===1||j===4,side=j<2?-1:1
 const shape=(u,v,w)=>{
  const drop=lower?Math.max(0,-v):0
  const span=.502-.246*drop
  const x=span*u-.042*side+(.147-.29*side)*drop
  const y=v*(lower?(side>0?.641:.571):.428)
  return [x,y,.429*w*(1-.3*drop)]
 }
 const outer=wall(k,shell(src,.5,1.12),g,shape)
 // Leave a wider muscular rim on the left ventricle.
 const fraction=lower?(side>0?.69:.825):.847
 k.mesh(outer.geometry,shell(src,.26,.85),[0,0,0],g).scale.set(fraction,fraction,.78)
}
function heartBack(k,flow){
 const back=-.228
 const body=wall(k,k.mat('#aa3652',1,.04,.57),flow,(x,y,z)=>{
  const d=Math.max(0,-y),taper=1-.63*d
  return [.944*x*taper+.364*d*d,1.055*y-.099,.235*z+back]
 })
 part(body,'心肌','心肌收缩时把血液泵出心脏。合拢后比较两个心室，左心室要把血液送往全身，肌壁更厚。')
 // A recessed rear groove follows the ventricular partition.
 const line=arc(16,t=>{
  const y=.81-1.52*t,d=Math.max(0,-y)
  return [.364*d*d,1.055*y-.099,back-.235*Math.sqrt(1-y*y)]
 })
 k.tube(line,.026,'#762843',body)
}

// A complete white arrow collar follows the tube so the direction stays
// visible from the reverse side too. A shaft inside an opaque tube disappears.
function flowArrow(tube,pos,indices){
 const {tubularSegments,radialSegments:count}=tube.parameters
 const {position,normal}=tube.attributes
 const start=pos.length/3,p=new T.Vector3(),out=new T.Vector3()
 // Use the vessel's actual facets. Both rims meet complete tube rings.
 for(const [j,rise] of [0,.013,.013,.082,.056,.028,0].entries()){
  const row=(tubularSegments/2+j-3)*(count+1)
  for(let n=0;n<count;n++){
   p.fromBufferAttribute(position,row+n).addScaledVector(out.fromBufferAttribute(normal,row+n),rise)
   pos.push(...p.toArray())
   if(j){
    const x=start+j*count+n,y=start+j*count+(n+1)%count
    indices.push(x-count,x,y-count,x,y,y-count)
   }
  }
 }
}

// Each exchange bed branches off the incoming centreline and rejoins the
// outgoing one. Both faces use the same travel direction and colour order.
function exchange(k,g,lung,arrival,departure,point,src,dst){
 const tint=lung?'#e385fc':'#03cdcd'
 if(lung){
  const airways=[k.rod([0,.69,-.13],[0,.448,-.13],.077,'#f6acbd',g)]
  for(const s of [-1,1]){
   const l=ellipse(k,[s*.267,0,0],[.244,.532,.37],shell(tint,.53),g)
   l.rotation.z=.137*s
   part(l,'双肺','肺内的肺泡和周围的毛细血管交换气体。氧进入血液，二氧化碳进入肺泡。')
   airways.push(k.rod([0,.465,-.13],[s*.23,.07,-.13],.055,'#f6acbd',g))
  }
  studyPart(airways,'气管与支气管','气管向下分成左右两支，把吸入的空气送向双肺。沿这条通路流动的是空气。')
 }else{
  const cells=[]
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)cells.push([[x*.273,y*.278,0],[.135,.137,.154]])
  part(batch(k,new T.SphereGeometry(1,20,14),shell(tint,.58),cells,g),'组织细胞','组织细胞从血液中获得氧，产生的二氧化碳进入血液。流过组织的血液含氧量随之降低。')
 }
 const offset=(curve,u)=>curve.getPointAt(u).sub(new T.Vector3(...point)).toArray()
 const a=offset(arrival,1-.36/arrival.getLength()),b=offset(departure,.36/departure.getLength())
 const mat=k.basic(0xffffff);mat.vertexColors=true
 const color=new T.Color(src),end=new T.Color(dst),highlight=new T.Color('#ffdfed')
 const vessels=[],colors=[],steps=16,ring=8
 for(let j=0;j<=steps;j++){
  const c=color.clone().lerp(end,j/steps).lerp(highlight,.33)
  for(let r=0;r<=ring;r++)colors.push(c.r,c.g,c.b)
 }
 const gradient=new T.Float32BufferAttribute(colors,3)
 for(const face of [-1,1])for(const side of [-1,1])for(const n of [-1,0,1]){
  const r=lung?.255+.099*n:.235+.084*n,z=face*(lung?.245:.137)
  const points=[a,[side*r*.9,-.168,z*.82],[side*r,0,z],[side*r*.84,.159,z*.82],b]
  const centre=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  const vessel=new T.TubeGeometry(centre,steps,.017,ring)
  vessel.setAttribute('color',gradient)
  vessels.push(vessel)
 }
 k.mesh(mergeGeometries(vessels),mat,[0,0,0],g)
 vessels.forEach(geo=>geo.dispose())
}

function heart(k,[i],step){
 k.view([.14,-.19,.22,0][step],[.23,.1,.19,.055][step],1)
 const blueBlood='#126ef5',redBlood='#fb174b'
 const nodes=[[-.57,.56,.154],[-.57,-.56,.154],[-2.57,.04,0],[.57,.56,.154],[.57,-.56,.154],[2.57,.04,0]]
 const edges=[[],
  [[-.95,-.44,.225],[-1.54,-1.118,.17],[-2.29,-1.076,0]],
  [[-2.25,1.18,-.3],[-.1,1.47,-.34]],[],
  [[.95,-.44,.225],[1.54,-1.118,.17],[2.29,-1.076,0]],
  [[2.21,1.61,.34],[.15,1.94,.43]]]
 const paths=nodes.map((p,j)=>[p,...edges[j],nodes[(j+1)%6]])
 const curves=paths.map(path=>new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v))))
 const blood=[blueBlood,blueBlood,redBlood,redBlood,redBlood,blueBlood]
 const ticker=[]
 const notes=[
  '接收从身体各处经腔静脉回流的血液，再送入右心室。',
  '把含氧较少的血液泵入肺动脉，血液随后流到肺部。',
  '血液在肺部与肺泡中的气体交换，含氧量升高，随后流向左心房。',
  '接收由肺静脉送回的含氧较多的血液，再送入左心室。',
  '把含氧较多的血液泵入主动脉，送往身体各处。',
  '血液在这里向组织供氧，经静脉回流到右心房。'
 ]
 const flow=part(k.group(),'血液循环路径','蓝色标出含氧较少的血流，红色标出含氧较多的血流。白色箭头表示流向。')
 const passages=[
  ['右房室通路','含氧较少的血液从右心房流入右心室。图中的短线标出心脏内部的流向。'],
  ['肺动脉','从右心室出发，沿蓝色血管走到肺部。肺动脉把含氧较少的血液送到肺。'],
  ['肺静脉','在肺部获得氧后，血液沿红色的肺静脉流回左心房。'],
  ['左房室通路','肺静脉送来的血液从左心房流入左心室，接下来将被泵入主动脉。'],
  ['主动脉','左心室收缩，把含氧较多的血液泵入主动脉，再经各级动脉送到全身组织。'],
  ['腔静脉','血液在组织中释放氧后，经静脉汇入腔静脉，最后流回右心房。']
 ]
 const arrowPositions=[],arrowIndices=[]
 heartBack(k,flow)
 for(const [j,point] of nodes.entries()){
  const src=blood[j],f=curves[j]
  const active=i===j+1||[0,1,3,5][step]===j
  const tube=new T.TubeGeometry(f,2*Math.ceil(7.5*f.getLength()),.084,12)
  part(k.mesh(tube,luminous(k,src,active?.43:.14,.21),[0,0,0],flow),...passages[j])
  const marker=beacon(k,point,active?gold:mint,k.root,active?.157:.131)
  marker.userData.helper=true
  flowArrow(tube,arrowPositions,arrowIndices)
  ticker.push([f,marker,f.getLength()])
  const g=k.group([point[0],point[1],0])
  part(g,route[j],notes[j])
  if(j===2||j===5)exchange(k,g,j===2,curves[j-1],f,point,blood[j-1],src)
  else chamber(k,g,j,src)
  k.bind?.(g,0,j+1)
 }
 // The six fixed arrows are a single opaque part. The moving markers
 // and the individual circulation paths keep their own transforms.
 const arrows=new T.BufferGeometry()
 arrows.setAttribute('position',new T.Float32BufferAttribute(arrowPositions,3))
 arrows.setIndex(arrowIndices)
 part(k.mesh(arrows,k.basic(white),[0,0,0],flow),'血流方向箭头','白色箭头的尖端指向血流的下一站。合拢后顺着箭头走一圈，检查血液经过肺和全身组织的先后顺序。')
 k.tick(t=>{
  const u=(2*t+.27)%1
  for(const [curve,dot,length] of ticker){
   curve.getPointAt(u,dot.position)
   // Keep the white arrowhead readable as the moving light passes underneath.
   const distance=Math.abs(u-.5)*length
   dot.scale.setScalar(distance<.24?.85-.15*cos(PI*distance/.24):1)
  }
 })
 select(k,nodes[i-1],.593)
 const labels=new Set([i-1,i%6,...[ [0,1],[1,2,3],[3,4,5],[0,2,5] ][step]])
 for(const j of [...labels].slice(0,4))k.label((j+1)+' '+route[j],nodes[j],j===i-1?gold:mint)
}

// Conform the two faces of a charge mark to the same unit sphere. The
// raised strokes stay on the surface when the globe is turned sideways.
function chargeStamp(positive){
 const strips=[new T.BoxGeometry(.86,.138,.036,8,1,1)]
 if(positive)for(const side of [-1,1]){
  strips.push(new T.BoxGeometry(.138,.36,.036,1,4,1).translate(0,side*.249,0))
 }
 for(const g of strips){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const r=1.009+p.getZ(i)
   p.setZ(i,Math.sqrt(r*r-p.getX(i)**2-p.getY(i)**2))
  }
  g.computeVertexNormals()
 }
 const both=[...strips,...strips.map(g=>g.clone().rotateY(PI))]
 const stamp=mergeGeometries(both)
 both.forEach(o=>o.dispose())
 return stamp
}
function shells(k,[z],step){
 k.view([.14,-.22,.16,.02][step],[.26,.21,.14,.03][step],1)
 const atom=k.group([-.27,.25,0])
 const nucleus=k.group([0,0,0],atom)
 nucleus.userData.assembly={name:'原子核',note:'看中心的正号和数字，核电荷数为 '+z+'。要使原子整体不带电，核外就要有 '+z+' 个带负电的电子。'}
 k.ball(.343,luminous(k,'#ff4368',.38),[0,0,0],nucleus)
 k.ball(.38,shell('#ff9552',.16),[0,0,0],nucleus)
 k.label('+'+z,[0,0,.35],gold,atom)
 const dots=[],signs=[],sign=chargeStamp(false),ink=k.basic(navy)
 const counter=new T.TorusGeometry(.171,.019,8,40),edge=k.basic('#143d55')
 for(const [j,count] of [Math.min(2,z),Math.max(0,z-2)].entries()){
  if(!count)continue
  const r=j?1.61:.844,clr=j?mint:gold,offset=j?PI/8:0
  // Leave the electron positions open instead of passing a tube through
  // each ball. Each layer still has its own single selectable outline.
  const gap=2*Math.asin(.101/(2*r)),stride=tau/count
  const spans=Array.from({length:count},(_,n)=>
   new T.TorusGeometry(r,.018,8,Math.ceil(100/count),stride-2*gap).rotateZ(n*stride+offset+gap))
  const ring=k.mesh(mergeGeometries(spans),k.basic(clr,step===j+1?1:.73),[0,0,0],atom)
  spans.forEach(g=>g.dispose())
  const layer={name:j?'第二电子层':'第一电子层',note:j?
   '内层排满 2 个后，外圈还有 '+count+' 个电子标记。观察它们依次点亮，两层合计 '+z+' 个。圆圈表示层次，不代表电子轨道。':
   '从离核最近的圈开始数，这一层有 '+count+' 个电子，最多容纳 2 个。逐个点亮只用于计数，圆圈不代表电子轨道。'}
  ring.userData.assembly=layer
  for(let n=0;n<count;n++){
   const a=stride*n+offset
   const pos=[r*cos(a),r*sin(a),0]
   const ball=k.ball(.104,luminous(k,clr,.47),pos,atom)
   ball.userData.assembly=layer
   const mark=k.mesh(sign,ink,[0,0,0],ball)
   mark.scale.setScalar(.104)
   signs.push(mark)
   const countRing=k.mesh(counter,edge,[pos[0],pos[1],.128],atom)
   countRing.userData.helper=true
   dots.push({ball,countRing})
   k.glow(pos,clr,.418,atom)
  }
  const labelAngle=j?offset+(Math.floor((PI-offset)/stride)+.5)*stride:PI/4
  k.label((j?'第二层 ':'第一层 ')+count+' 个',[r*cos(labelAngle),r*sin(labelAngle),0],clr,atom)
 }
 studyPart(signs,'电子负号','每颗小球上的减号表示电子带负电。转到背面看到的是同一批电子，数电子时只看一面，别把前后的标记算两次。')
 // Counting pulses leave all markers fixed. They are not orbiting particles.
 k.tick(t=>dots.forEach(({ball,countRing},j)=>{
  const phase=t*z-j
  countRing.visible=phase>=0&&phase<1
  countRing.scale.setScalar(1+.42*sin(PI*phase))
  ball.material.emissiveIntensity=.28+(countRing.visible?.84:0)
 }))
 const keyboard=part(k.group(),'元素选择键','从左到右依次对应原子序数 1 到 10，亮键表示当前元素。')
 const base=[k.soft([6.04,.125,.578],k.mat('#214580',1,.49,.26),[0,-2.0135,0],keyboard,.038)]
 const pads=[],periods=[[],[]],pipRows=[],lit=k.basic(white),dim=k.basic(mint)
 for(const side of [-1,1]){
  pads.push([[side*2.69,-2.11,0],[.371,.068,.472]])
  base.push(k.box([5.83,.018,.008],dim,[0,-2.014,side*.293],keyboard))
 }
 base.push(batch(k,new T.BoxGeometry(),k.mat('#101d42'),pads,keyboard))
 studyPart(base,'选键底座','两端的脚垫托住底板。合拢后沿蓝边从左往右看，十个键按原子序数从 1 排到 10。')
 for(let n=1;n<=10;n++){
  const x=(n-5.5)*.59
  const key=k.soft([.524,.25,.42],n===z?luminous(k,'#ff8c12'):navy,[x,-1.826,0],keyboard)
  periods[n<=2?0:1].push(key)
  k.bind?.(key,0,n)
  const pip=[]
  for(const side of [-1,1])for(let p=0;p<n;p++){
   const dx=(p-(n-1)/2)*Math.min(.07,.42/Math.max(1,n-1))
   pip.push([[dx,.002,side*.215],.017])
  }
  pipRows.push(specks(k,pip,n===z?lit:dim,key))
 }
 studyPart(periods[0],'第一周期键','左边两键依次选氢和氦。合拢后依次点选，第一层的电子从 1 个增加到 2 个，恰好排满。')
 studyPart(periods[1],'第二周期键','从锂到氖共八个键。合拢后从左到右依次点选，第一层始终有 2 个电子，第二层从 1 个增加到 8 个。')
 studyPart(pipRows,'原子序数点列','数一数亮键正面的一排小点，点数就是这个元素的原子序数。中性原子的核外电子总数与这个数相等。')
 k.label(elements[z-1],[(z-5.5)*.59,-1.826,0],gold)
}
function salt(k,[d,type],step){
 k.view([.44,.11,.38,.71][step],[.34,.08,.41,.51][step],1.06)
 const saltColor='#be6cff',chloride='#39ff91',center=type===1?saltColor:chloride,neighbor=type===1?chloride:saltColor
 const radius=type===1?.317:.555,r=type===1?.555:.317,spacing=1.47
 const plus=chargeStamp(true),minus=chargeStamp(false),light=k.basic(white),dark=k.basic(navy)
 const positive=[],negative=[]
 const sign=(ball,sodium,size)=>{
  const mark=k.mesh(sodium?plus:minus,sodium?light:dark,[0,0,0],ball)
  mark.scale.setScalar(size)
  if(sodium)positive.push(mark)
  else negative.push(mark)
 }
 const core=k.ball(radius,luminous(k,center,.23))
 core.userData.assembly={name:type===1?'中心钠离子':'中心氯离子',note:'以中央的'+(type===1?'紫色小球':'绿色大球')+'为起点，只数离它最近的异号离子。现在显示 '+d+' 个方向的 '+2*d+' 个近邻，合拢后可点球交换两种离子的位置。'}
 k.bind?.(core,1,3-type)
 sign(core,type===1,radius)
 k.ball(radius+.027,shell(center,.21),[0,0,0],core)
 k.label('中心 '+(type===1?'Na⁺':'Cl⁻'),[0,.57*radius,radius],center)
 const axes=[[1,0,0],[0,1,0],[0,0,1]],markers=[],dots=[]
 const neighborShape=new T.SphereGeometry(r,32,18)
 for(const [j,axis] of axes.entries()){
  if(j>=d)break
  const material=luminous(k,neighbor,.16)
  markers.push(material)
  for(const dir of [-1,1]){
   const at=distance=>axis.map(n=>n*distance*dir)
   const pos=at(spacing)
   // Stop in the open interval between both ionic surfaces. The dashes
   // indicate equal separations, not rods passing through the centres.
   for(let n=0;n<=10;n++)dots.push([at(radius+.075+(spacing-radius-r-.15)*n/10),.014])
   const sphere=k.mesh(neighborShape,material,pos)
   sign(sphere,type!==1,r)
   sphere.userData.assembly={name:['左右','上下','前后'][j]+'一对近邻',note:[
    '沿横排看，中心左右各有一个'+(type===1?'氯':'钠')+'离子。两球到中心一样远，关于中心对称。只看这一排，可以数到两个最近邻。',
    '从横排扩到平面，沿垂直于横排的方向又看到上下各一个近邻。它们与左右一对到中心等距，平面内合计四个。',
    '侧转模型，分清原来可能重叠的前后两个球。它们和左右、上下两对到中心一样远，所以三维中共有六个最近邻。'
   ][j]}
   measure(k,[at(radius+.15),at(spacing-r-.15)],{radius:.061})
   k.bind?.(sphere,1,3-type)
   if(dir===1&&j===0)k.label(type===1?'Cl⁻':'Na⁺',[spacing,.57*r,r],neighbor)
  }
 }
 studyPart(positive,'钠离子正号','紫色小球上的加号表示钠离子带一个单位的正电荷。'+(type===1?'这次钠离子在中心。':'这次 '+2*d+' 个最近邻都是钠离子。'))
 studyPart(negative,'氯离子负号','绿色大球上的减号表示氯离子带一个单位的负电荷。'+(type===2?'这次氯离子在中心。':'这次 '+2*d+' 个最近邻都是氯离子。'))
 part(specks(k,dots,k.basic(mint,.9)),'近邻等距虚线','沿每条虚线从中心向外看，各个最近邻到中心的距离相等。虚线只标位置，不表示共价键。')
 k.tick(t=>markers.forEach((m,j)=>m.emissiveIntensity=.21+.6*Math.max(0,cos((t-j/d)*tau))**5))
 k.label(2*d+' 个最近邻已显示',[-1.46,-.37,0],white)
}
function lens(k,[u],step){
 k.grounded=true
 k.view([.16,-.19,.11,.0][step],[.18,.21,.076,.016][step],1.04)
 const f=1,v=imageDistance(u)/10,d=u/10,h=.64,imageH=-h*v/d
 const lens=k.group()
 part(lens,'凸透镜和镜框','透镜光心在镜框中央，左右两个焦点到光心的距离相同。')
 // The two spherical caps meet a short cylindrical edge in the bore.
 // The illustrated rays still follow the ideal thin-lens construction.
 const aperture=1.46,sag=.148,R=(aperture**2+sag**2)/(2*sag)
 const face=arc(8,t=>new T.Vector2(aperture*t,.177-(R-Math.sqrt(R*R-(aperture*t)**2))))
 const glass=[...face.map(p=>new T.Vector2(p.x,-p.y)),...face.reverse()]
 k.mesh(new T.LatheGeometry(glass,64),shell('#55ccff',.29,1.32),[0,0,0],lens).rotation.z=-PI/2
 const outer=1.556,flat=.039,facets=64
 const edge=[[aperture,-.055],[1.54,-.055],[outer,-flat],[outer,flat],[1.54,.055],[aperture,.055],[aperture,-.055]]
 k.mesh(new T.LatheGeometry(edge.map(p=>new T.Vector2(...p)),facets),k.mat(navy,1,.61,.21),[0,0,0],lens).rotation.z=-PI/2
 // Half-round trim rests on each planar face of the frame.
 const bead=arc(4,t=>new T.Vector2(1.516+.017*cos(PI*t),.017*sin(PI*t)))
 const rim=new T.LatheGeometry([...bead,bead[0]],facets),rimMat=luminous(k,'#15bfff',.2)
 for(const side of [-1,1])k.mesh(rim,rimMat,[side*.055,0,0],lens).rotation.z=-side*PI/2
 const axis=part(k.group(),'主光轴与焦点','金色小球标出焦点，到光心的距离为 10 cm。更外侧的刻度标出两倍焦距。')
 k.rod([-3.49,0,0],[3.49,0,0],.013,k.basic('#b0cbff',.75),axis)
 const focus=new T.SphereGeometry(.052,16,12)
 for(const x of [-2,-1,1,2]){
  k.rod([x,-.093,0],[x,.093,0],.018,k.basic(white),axis)
  if(Math.abs(x)===1)k.mesh(focus,k.basic(gold),[x,0,0],axis)
 }
 const source=[-d,h,0],target=[v,imageH,0]
 const object=k.arrow([-d,0,0],source,gold,.043)
 part(object,'物体','箭头顶端发出的两条光线，经过凸透镜后在像的顶端相交。')
 k.dragXY?.(object,(x)=>({0:Math.max(15,Math.min(30,Math.round(-x*10)))}))
 part(k.arrow([v,0,0],target,mint,.043),'倒立的实像','像高与物高的比值取绝对值后，等于像距与物距的比值。比较原尺寸请先合拢。')
 const bench=part(k.group(),'带刻度的光具座','蓝色按钮可以改变物距，透镜固定在光具座中央。')
 k.soft([6.79,.14,.67],navy,[0,-1.77,0],bench,.014)
 const marks=[],keyMat=k.basic('#2c80ff'),steel=k.mat('#81a8c7',1,.75,.22)
 for(let cm=-30;cm<=30;cm++){
  const x=cm/10,len=cm%10===0?.104:cm%2===0?.068:.038
  for(const z of [-1,1])marks.push([[x,-1.718-len/2,z*.338],[cm%10===0?.024:.013,len,.006]])
  if(cm<=-15&&cm%2===0){
   const key=k.box([.17,.092,.55],keyMat,[x,-1.654,0],bench)
   k.bind?.(key,0,-cm)
  }
 }
 batch(k,new T.BoxGeometry(),k.basic(blue),marks,bench)
 const pointer=new T.Shape([[-.067,.096],[-.008,0],[.008,0],[.067,.096]].map(p=>new T.Vector2(...p)))
 const index=new T.ExtrudeGeometry(pointer,{depth:.024,bevelEnabled:false})
 for(const side of [-1,1]){
  k.soft([.31,.104,.705],steel,[side*3.19,-1.892,0],bench,.022)
  for(const [x,c] of [[-d,gold],[v,mint]]){
   k.mesh(index,c,[x,-1.7,side*.307-.012],bench)
  }
 }
 k.cyl(.096,.139,.052,steel,[0,-1.674,0],bench)
 k.cyl(.066,.066,.068,blue,[0,-1.614,0],bench)
 // Match the four lowest facets of the rim exactly, including their
 // chord breaks. The wider foot covers the whole top of the post.
 const saddle=new T.BoxGeometry(2,2,2,1,1,4),p=saddle.attributes.position
 const postTop=-1.58
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),angle=z*2*tau/facets
  if(p.getY(i)>0)p.setXYZ(i,flat*x,-outer*cos(angle)-postTop,outer*sin(angle))
  else p.setXYZ(i,.083*x,0,.108*z)
 }
 saddle.computeVertexNormals()
 k.mesh(saddle,steel,[0,postTop,0],bench)
 for(const [j,mid] of [[0,[0,h,0]],[1,[0,0,0]]]){
  const c=j?mint:'#ffb64d'
  const ray=part(k.group(),j?'通过光心的光线':'平行入射光线',j?'在薄透镜模型里，这条光线通过光心后沿原方向传播。':'平行主光轴入射的光线经过凸透镜后通过另一侧的焦点。')
  for(const [a,b] of [[source,mid],[mid,target]]){
   k.rod(a,b,.017,k.basic(c),ray)
   k.rod(a,b,.039,k.basic(c,.19),ray)
  }
  const dot=beacon(k,source,c,k.root,.058)
  dot.userData.helper=true
  k.tick(t=>{
   const x=(d+v)*t-d
   dot.position.set(x,x<0?h+(mid[1]-h)*(x+d)/d:mid[1]+(imageH-mid[1])*x/v,0)
  })
 }
 k.label('物距 '+u+' cm',source,gold)
 k.label('像距 '+(Math.abs(v*10-round(v*10))<1e-8?'':'≈ ')+round(v*10)+' cm',target,mint)
 k.label('焦点 F',[f,0,0],white)
}
function pressure(k,[force,area],step){
 k.view([.47,.03,.31,.13][step],[.34,.89,.25,.45][step],1.06)
 k.grounded=true
 const n=area/10,W=1.22,X=(n-4)*W/2
 const baseY=-.96,contact=-.8285,capY=-.3625
 const chrome=k.mat('#b7c6d7',1,.72,.16),feet=[],heads=[]
 const bench=part(k.group(),'承载底座','四块等面积的方格并排放在同一底座上。')
 k.soft([5.42,.228,2.17],k.mat(navy,1,.52,.18),[0,-1.074,0],bench)
 for(const side of [-1,1])k.box([5.24,.045,.006],k.basic('#1397fb'),[0,-1.109,side*1.088],bench)
 for(const x of [-1,1])for(const z of [-1,1]){
  feet.push([[2.39*x,-1.244,.808*z]])
  heads.push([[2.55*x,baseY+.009,.916*z]])
 }
 batch(k,new T.CylinderGeometry(.16,.137,.112,16),k.mat('#101c40'),feet,bench)
 batch(k,new T.CylinderGeometry(.064,.064,.018,6),chrome,heads,bench)
 const arrows=[]
 const loaded=luminous(k,'#03e2be',.25),lit=k.basic(mint),idle=k.basic('#2671f7')
 for(let j=1;j<=4;j++){
  const x=(j-2.5)*W
  const tile=k.box([W,contact-baseY,1.5],j<=n?loaded:navy,[x,(baseY+contact)/2,0])
  part(tile,'第'+j+'格 · '+(j<=n?'受力':'空置'),'每格面积为 10 cm²，计入亮起的方格就能得到当前受力面积。')
  k.bind?.(tile,1,j*10)
  const led=k.box([1.062,.068,.075],j<=n?lit:idle,[x,-.882,.7875])
  k.mesh(led.geometry,led.material,[0,0,-1.575],led)
  led.userData.assembly=tile.userData.assembly
  k.bind?.(led,1,j*10)
  if(j>n)continue
  const m=k.arrow([x,-.205,.87],[x,-.785,.87],lit,.026)
  part(m,'各格的压力方向','假设压力均匀分布，'+n+' 格共同分担 '+force+' N 的总压力。')
  arrows.push(m)
 }
 const width=n*W
 // Keep all loaded tiles contiguous. Only the thin line graphics separate them.
 const top=part(k.group(),'压板','压板覆盖 '+n+' 格，受力面积为 '+area+' cm²。压板越宽，分担同一压力的方格越多。')
 const plate=k.box([width,.38,1.5],shell('#09aeff',.68),[X,contact+.19,0],top)
 k.box([width,.086,1.5],luminous(k,'#155aad',.23),[X,-.4055,0],top)
 const strips=[],lineWidth=.025
 for(let j=0;j<=n;j++){
  // Only the interior lines straddle a boundary. Finish flush at both ends.
  const x=X-width/2+j*W+(j===0?1:j===n?-1:0)*lineWidth/2
  for(const side of [-1,1])strips.push([[x,(capY+contact)/2,side*.758],[lineWidth,capY-contact,.016]])
  // The middle division stops at the loading shoe on even-width plates.
  if(2*j===n){
   for(const side of [-1,1])strips.push([[x,capY+.008,side*.508],[lineWidth,.016,.516]])
  }else strips.push([[x,capY+.008,0],[lineWidth,.016,1.532]])
 }
 batch(k,new T.BoxGeometry(),k.basic(white),strips,top)
 k.cyl(.193,.247,.0425,chrome,[X,-.34125,0],top)
 k.rod([X,-.32,0],[X,-.24,0],.158,chrome,top)
 k.cyl(.188,.195,.055,k.mat('#3364a7',1,.65,.23),[X,-.2125,0],top)
 const tail=.47+.113*force
 const arrow=k.arrow([X,tail,0],[X,-.185,0],gold,.081)
 part(arrow,'总压力箭头','拖动箭头可以改变总压力，合拢后观察受力面积是否保持不变。')
 k.dragXY?.(arrow,(_,y)=>({0:Math.max(2,Math.min(10,Math.round((y-.47)/.113)))}))
 k.label('总压力 '+force+' N',[X,tail,0],gold)
 k.label('接触面 '+area+' cm²',[X,-.858,.773],mint)
 k.label('每格 10 cm²',[-1.83,-.86,.77],white)
 k.tick(t=>{
  plate.material.uniforms.power.value=.8+.21*sin(tau*t)
  for(const a of arrows)a.position.y=.056*cos(2*tau*t)
 })
}
export const natureModels={planets:solar,magnets,flower,heart,shells,salt,lens,pressure}

