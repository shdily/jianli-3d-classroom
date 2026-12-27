// Four original catalogue sculptures. The stylized colour keys, scales and
// droplets are ornamental and are separate from the lesson models.
import * as T from 'three'

const {sin,cos,PI,sqrt}=Math,turn=2*PI
const vector=p=>new T.Vector3(...p)
const tint=c=>new T.Color(c)
const arc=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const clamp=x=>Math.max(0,Math.min(1,x))
const gloss=(color,metalness=.16,roughness=.227,clearcoat=.53)=>new T.MeshPhysicalMaterial({
 color,roughness,metalness,clearcoat,clearcoatRoughness:.153,specularIntensity:.89
})
function sphere(k,pos,r,m,parent){
 return k.mesh(new T.SphereGeometry(r,54,32),m,pos,parent)
}
function line(k,pts,r,material,parent,n=40,sides=12){
 const curve=new T.CatmullRomCurve3(pts.map(vector))
 return k.mesh(new T.TubeGeometry(curve,n,r,sides),material,[0,0,0],parent)
}
function rolled(k,r,t,m,y,g){
 const lip=k.mesh(new T.TorusGeometry(r,t,22,152),m,[0,y,0],g)
 lip.rotation.x=-PI/2
 return lip
}
function surface(k,rows,cols,sample,material,parent,closed=false){
 const points=[],colors=[],triangles=[]
 const nc=closed?cols:cols+1
 for(let i=0;i<=rows;i++)for(let j=0;j<nc;j++){
  const [p,c]=sample(i/rows,j/cols)
  points.push(...p)
  colors.push(c.r,c.g,c.b)
  if(i>0&&(j>0||closed)){
   const a=i*nc+j,b=i*nc+(j+nc-1)%nc
   triangles.push(a-nc,b-nc,b,a-nc,b,a)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(triangles);geo.computeVertexNormals()
 material.side=T.DoubleSide;material.vertexColors=true
 return k.mesh(geo,material,[0,0,0],parent)
}

// A studio reflection model for transparent pieces. The separate broad
// windows and narrow vertical glints preserve the outline over white.
function glass(color='#7dacbf',edge='#21678a',base=.075){
 return new T.ShaderMaterial({
  uniforms:{body:{value:tint(color)},rim:{value:tint(edge)},alpha:{value:base}},
  vertexShader:`
   varying vec3 N;
   void main(){
    N=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
  `,
  fragmentShader:`
   varying vec3 N;
   uniform vec3 body,rim;
   uniform float alpha;
   float panel(vec3 p,vec3 axis,vec2 size){
    vec3 ax=normalize(axis);
    vec3 h=normalize(cross(ax,vec3(0.,1.,0.)));
    vec2 xy=vec2(dot(p,h),dot(p,cross(h,ax)));
    return step(.0,dot(p,ax))*(1.-smoothstep(.76,1.1,max(abs(xy.x)/size.x,abs(xy.y)/size.y)));
   }
   void main(){
    vec3 n=normalize(N);
    if(n.z<0.)n=-n;
    vec3 r=reflect(vec3(0.,0.,-1.),n);
    float f=1.-clamp(n.z,0.,1.);
    float side=pow(f,1.61);
    float line=pow(max(0.,1.-abs(f-.635)*10.),2.);
    float key=panel(r,vec3(-.91,.48,.32),vec2(.168,.676));
    float fill=panel(r,vec3(.92,.34,-.41),vec2(.09,.75));
    float sliver=panel(r,vec3(.97,.28,-.62),vec2(.037,.65));
    float top=panel(r,vec3(-.15,.91,.284),vec2(.68,.174));
    float spec=pow(max(0.,dot(r,normalize(vec3(-.603,.69,.605)))),34.);
    float lum=clamp(key*.76+fill*.876+sliver+.72*top+line*.39+.52*spec,0.,1.);
    vec3 c=mix(body,rim,clamp(.22+side*.98-.17*n.y,0.,1.));
    c=mix(c,vec3(.957,.995,1.),lum);
    float a=clamp(alpha+.91*side+lum*.93+.012*(1.-n.y),0.,1.);
    if(!gl_FrontFacing)a*=.393;
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
   }
  `,
  transparent:true,depthWrite:false,side:T.DoubleSide
 })
}

// The leaf is a curled, veined surface with a gently serrated edge.
// Its midrib and every lateral vein use the same surface parameterization.
function leaflet(k,base,size,angles,light,g,dew){
 const plant=k.group(base,g)
 plant.rotation.set(...angles)
 const [len,spread]=size
 const center=t=>.117*len*sin(t*PI)*sin(3.92*t)
 const coords=(t,q)=>{
  const width=spread*Math.max(0,sin(t*PI))**.846*(1.08-.172*t)
  const x=center(t)+q*width*(1+.019*sin(t*turn*17)*q*q)
  const z=.116*len*sin(t*PI*1.35)+.117*len*t+
   Math.abs(q)**1.391*width*.263+.154*q*width*cos(t*PI*1.15)
  return [x,t*len,z]
 }
 const color1=tint(light?'#087634':'#034523')
 const color2=tint(light?'#b3e81b':'#77ce17')
 surface(k,92,38,(t,u)=>{
  const q=u*2-1,rib=sin((t-.176*Math.abs(q))*PI*13)
  const c=color1.clone().lerp(color2,clamp(.038+.579*t+.157*q+.063*Math.abs(q)+.044*rib))
  c.multiplyScalar(1+.041*cos(35*q+11*t)+.023*sin(163*t+57*u))
  return [coords(t,q),c]
 },gloss('#ffffff',.017,.386,.124),plant)
 const veins=new T.MeshStandardMaterial({color:light?'#b3d646':'#7fc530',metalness:.051,roughness:.45})
 line(k,arc(31,t=>coords(.008+.966*t,0)),.013*len,veins,plant)
 for(const sign of [-1,1])for(let i=0;i<7;i++){
  const start=.076+i*.107+.023*sign
  const rib=t=>coords(start+(.117+.093*(1-start))*t,.895*sign*t**1.243)
  line(k,arc(12,rib),len*.00389,veins,plant,20,6)
 }
 if(dew)for(const [t,q,r] of [[.583,-.263,.062],[.672,.057,.032],[.321,.394,.031]]){
  const p=coords(t,q)
  const drop=sphere(k,[p[0],p[1],p[2]+r*.465],r,dew,plant)
  drop.renderOrder=4
 }
 return plant
}

function sprig(k){
 const herb=k.group([-1.391,-.87,-.377])
 const green=gloss('#569f26',.09,.311,.181),dew=glass('#bdffea','#26745a',.08)
 line(k,[[0,0,0],[-.091,.533,0],[-.038,.931,0],[.049,1.263,.056]],.038,green,herb)
 leaflet(k,[-.048,.825,0],[1.436,.414],[.213,.146,.768],true,herb,dew)
 leaflet(k,[.039,1.175,.049],[1.094,.347],[-.149,-.124,-.419],false,herb,dew)
 leaflet(k,[-.069,.503,.031],[.897,.304],[.484,-.329,1.326],false,herb)
}

// Rounded ribbon sweeps. A common orthonormal frame controls the bevel,
// spacing and one continuous highlight along each rail.
function doubleHelix(k,g){
 const L=4.607,R=.679,twist=turn*1.555,start=-.17
 const colors=[['#023733','#00ad68','#b4ff41'],['#005370','#00abca','#93fdf3']]
 const basis=(t,j)=>{
  const a=twist*t+start+j*PI
  const radius=new T.Vector3(cos(a),0,-sin(a))
  const center=radius.clone().multiplyScalar(R)
  center.y=(t-.5)*L
  const tangent=new T.Vector3(-R*twist*sin(a),L,-R*twist*cos(a)).normalize()
  const cross=tangent.clone().cross(radius)
  return {radius,center,tangent,cross}
 }
 const pow=x=>Math.sign(x)*Math.abs(x)**.704
 const chrome=gloss('#d3f6d7',.46,.236)
 for(let j=0;j<2;j++){
  const [dark,mid,light]=colors[j].map(tint)
  const rail=gloss('#ffffff',.192,.205,.573)
  surface(k,296,32,(t,u)=>{
   const v=turn*u,C=cos(v),S=sin(v)
   const {radius,center,cross}=basis(t,j)
   center.addScaledVector(radius,.119*pow(C)).addScaledVector(cross,.171*pow(S))
   const c=dark.clone().lerp(mid,clamp(.51+.537*C+.091*sin(4*t+2*j)))
   c.lerp(light,clamp(.138+.122*S+.043*cos(9*t))**2)
   return [center.toArray(),c]
  },rail,g,true)
  for(const t of [0,1]){
   const {center,radius,tangent,cross}=basis(t,j)
   const cap=sphere(k,center,.119,gloss(j?'#05a7a4':'#049c7c'),g)
   cap.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(radius,cross,tangent))
   cap.scale.set(1,1.435,.639)
  }
  for(const sign of [-1,1]){
   const edge=arc(143,t=>{
    const {center,radius,cross}=basis(t,j)
    return center.addScaledVector(radius,.088).addScaledVector(cross,.125*sign).toArray()
   })
   line(k,edge,.008,chrome,g,210,8)
  }
 }
 const rods=['#ff3261','#ffb718','#6941d9','#19b7e5'].map(color=>gloss(color,.114,.231,.482))
 const join=gloss('#175659',.641,.229,.196),silver=gloss('#d3f2e8',.397,.209)
 const order=[2,0,3,2,1,0,0,3,1,2,3,0,2,1,0,3,2]
 for(const [i,code] of order.entries()){
  const t=(i+.322)/(order.length-.356)
  const {radius,center}=basis(t,0)
  const bar=k.group([0,center.y,0],g)
  bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),radius)
  for(const j of [-1,1]){
   const id=j<0?code:code^1
   k.cyl(.082,.082,R-.061,rods[id],[0,j*(R/2-.017),0],bar)
   k.cyl(.097,.097,.098,join,[0,.565*j,0],bar)
   k.cyl(.091,.091,.028,silver,[0,.511*j,0],bar)
   k.cyl(.087,.087,.018,silver,[0,.023*j,0],bar)
  }
  k.cyl(.068,.068,.039,join,[0,0,0],bar)
 }
}
export function biology(k){
 const molecule=k.group([.294,-.013,.081])
 molecule.rotation.set(.063,.12,-1.11)
 doubleHelix(k,molecule)
 sprig(k)
 const stem=gloss('#578f28',.06,.302,.214)
 line(k,[[-1.42,.101,-.394],[-1.391,.382,-.317],[-1.467,.684,.406]],.029,stem,k.root)
 blossom(k,k.root,[-1.467,.716,.525],.573,[-.214,.26,.181],0,7)
 const perch=k.group([.934,-1.367,-.144])
 leaflet(k,[0,0,0],[1.435,.41],[.139,-.14,-1.073],true,perch,glass('#dbfbff','#338873',.16))
 ladybird(k,[1.595,-.946,.306],.875)
 const dew=glass('#00c7be','#014e68',.386)
 for(const [x,y,z,r] of [[2.321,-.185,.119,.107],[2.053,-.05,.117,.047],[-2.141,.019,.072,.061]]){
  const bubble=sphere(k,[x,y,z],r,dew,k.root)
  bubble.renderOrder=5
 }
}

// Turn a revolved profile into lab glass. The optional flare opens a small
// pouring lip at one side of the cylindrical vessel.
function revolved(k,g,profile,material,level=0,flare=false){
 const geometry=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),192)
 if(flare){
  const xyz=geometry.attributes.position
  for(let i=0;i<xyz.count;i++){
   const x=xyz.getX(i),y=xyz.getY(i),z=xyz.getZ(i)
   const strength=clamp((y-1.197)/.293)**2
   const spout=Math.exp(-15*((x-.69)**2+(z-.146)**2))
   xyz.setXYZ(i,x+.154*spout*strength,y+.044*spout*strength,z+.015*spout*strength)
  }
  geometry.computeVertexNormals()
 }
 const o=k.mesh(geometry,material,[0,0,0],g)
 o.renderOrder=level
 return o
}
// The apparent bands are reflections and optical path length, not layers of
// different liquids. The shader needs no screen texture or external asset.
function liquid(palette,h,R){
 const [deep,body,light]=palette.map(tint)
 return new T.ShaderMaterial({
  uniforms:{deep:{value:deep},body:{value:body},light:{value:light},level:{value:h},radius:{value:R}},
  vertexShader:`
   varying vec3 N,P;
   void main(){
    N=normalize(normalMatrix*normal);
    P=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 N,P;
   uniform vec3 deep,body,light;
   uniform float level,radius;
   void main(){
    vec3 n=normalize(N);
    float x=P.x/radius;
    float y=P.y/level;
    float edge=1.-max(0.,n.z);
    float bottom=pow(1.-clamp(y,0.,1.),3.);
    float amp=.506+.225*sin(5.6*x+1.9*y)+.134*cos(6.*y-x*2.)-.133*edge;
    vec3 c=mix(deep,body,clamp(amp,0.,1.));
    c=mix(c,light,.63*bottom+.056*pow(max(0.,n.z),5.));
    c=mix(c,deep,.747*pow(edge,1.4));
    float caustic=exp(-pow(abs(y-.137-.018*cos(9.*x))*43.,2.));
    float rim=exp(-pow(abs(1.-y)*85.,2.));
    float floorGlint=exp(-pow(abs(y-.116-.014*cos(7.*x))*87.,2.));
    float strip=exp(-pow(abs(n.x-.426)*28.,2.));
    float reflectLine=exp(-pow(abs(n.x+.69)*39.,2.));
    c+=light*(caustic*.34+rim*.31+floorGlint*.275+strip*.177+reflectLine*.19);
    float low=exp(-pow(abs(y-.964)*59.,2.));
    c=mix(c,deep,.31*low);
    vec3 r=reflect(vec3(0.,0.,-1.),n);
    float panel=pow(max(0.,dot(r,normalize(vec3(-.93,.53,.28)))),12.);
    float gleam=pow(max(0.,dot(r,normalize(vec3(.96,.31,-.23)))),22.);
    c=mix(c,vec3(.95,1.,1.),panel*.18+gleam*.12);
    if(n.y>.82){
     float lum=clamp(.33+.32*sin(4.33*x+P.z*3.)+.267*y,0.,1.);
     c=mix(body,light,lum);
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
  side:T.DoubleSide
 })
}
function divider(k,g,y,r,length,color,angle){
 const path=arc(18,t=>{
  const a=angle+t*length/r
  return [r*sin(a),y,r*cos(a)]
 })
 const tick=line(k,path,.011,color,g,20,8)
 tick.renderOrder=7
}
function scale(k,g,levels,radiusAt,angle){
 const frost=new T.MeshPhysicalMaterial({color:'#eefcff',roughness:.201,metalness:.24,clearcoat:.636})
 for(const [i,y] of levels.entries()){
  const r=radiusAt(y)
  divider(k,g,y,r,i%5===0?.316:i%2===0?.184:.119,frost,angle)
 }
}
function glint(k,g,path,width,material){
 const o=line(k,path,width,material,g,32,10)
 o.renderOrder=8
 return o
}
function flask(k,g){
 const neck=.311
 const vessel=glass('#b5e9f7','#1b456a',.061)
 const rim=glass('#bcefff','#1e6587',.231)
 const bright=glass('#d8fbff','#357a92',.156)
 const profile=[
  [.002,.029],[.814,.018],[.981,.021],[1.066,.027],[1.134,.046],
  [1.17,.075],[1.194,.122],[1.201,.18],[1.196,.223],[1.184,.269],
  ...arc(32,t=>[1.182-.811*t,.274+1.738*t]),
  [.347,2.066],[.331,2.115],[.319,2.169],[.313,2.225],[neck,2.268],
  [neck,2.86],[.313,2.966],[.319,3.014],[.339,3.066],[.351,3.103],[.351,3.125]
 ]
 revolved(k,g,profile,vessel,4)
 const lip=rolled(k,.341,.045,rim,3.129,g)
 lip.renderOrder=6
 rolled(k,.342,.011,gloss('#b0dddf',.531,.141),3.161,g)
 const inner=rolled(k,.307,.009,bright,3.12,g)
 inner.renderOrder=7
 revolved(k,g,[[.821,.012],[1.076,.035],[1.143,.05],[1.175,.091],[1.179,.126],[1.147,.148],[1.096,.078],[.968,.062],[.821,.012]],rim,5)
 const hold=rolled(k,1.065,.031,bright,.074,g)
 hold.renderOrder=4
 const palette=['#003694','#00bfbc','#47ffcb']
 const h=1.314
 const radiusAt=y=>1.182-.811*(y-.274)/1.738
 const radius=radiusAt(h)-.031
 revolved(k,g,[
  [.002,.108],[.774,.107],[1.014,.107],[1.093,.123],[1.131,.148],
  [1.154,.193],[1.155,.225],[1.148,.276],[radius+.033,h-.069],
  [radius+.014,h-.027],[radius+.002,h+.011],[radius-.006,h+.027],
  [radius-.026,h+.009],[radius-.048,h+.002],[.002,h]
 ],liquid(palette,h,1.155))
 rolled(k,radius-.014,.009,gloss('#a3f9e4',.252,.123),h+.018,g)
 rolled(k,1.116,.009,gloss('#72e9eb',.19,.14),.136,g)
 const lines=arc(15,t=>.371+1.315*t)
 scale(k,g,lines,y=>radiusAt(y)+.009,.134)
 const gleam=k.basic('#ffffff',.79)
 glint(k,g,arc(12,t=>{
  const y=.309+1.651*t,r=radiusAt(y)+.014,a=-.64
  return [r*sin(a),y,r*cos(a)]
 }),.013,gleam)
 glint(k,g,arc(12,t=>[-.207,2.238+.745*t,.236]),.011,gleam)
 const collar=gloss('#8bcfdb',.58,.143)
 rolled(k,.314,.011,collar,2.904,g)
 rolled(k,.314,.006,collar,2.864,g)
 // A few highlights on the front glass pick out the liquid meniscus.
 const dew=glass('#e0fcff','#006d80',.14)
 for(const [y,u,r] of [[.39,-.54,.041],[.477,-.427,.024],[.856,-.154,.034],[.934,-.216,.021],[1.128,-.406,.039],[1.165,.798,.021],[.76,.77,.021],[.718,.829,.035]]){
  const R=radiusAt(y)-.018
  const o=sphere(k,[R*sin(u),y,R*cos(u)],r,dew,g)
  o.renderOrder=6
 }
}
function beaker(k,g){
 const side=glass('#b8e4f3','#18547b',.068),thick=glass('#adf3ff','#104465',.179)
 const r=.751
 const profile=[[.003,.017],[.561,.021],[.66,.027],[.7,.04],[.727,.067],[.743,.105],[r,.162],
  [r,1.18],[r,1.288],[r,1.317],[r,1.35],[r,1.38],[.754,1.412],[.766,1.448],
  [.79,1.483],[.808,1.508],[.808,1.526],[.801,1.535],[.792,1.541],
  [.778,1.54],[.767,1.532],[.761,1.518],[.732,1.479],[.716,1.441]]
 revolved(k,g,profile,side,2,true)
 revolved(k,g,[[.791,1.54],[.808,1.527],[.814,1.51],[.798,1.49],[.772,1.503],[.773,1.527],[.791,1.54]],thick,3,true)
 const h=.823,R=.709
 revolved(k,g,[[.002,.109],[.606,.105],[.676,.127],[.701,.153],[R,.197],[R,h+.036],[R-.009,h+.038],[R-.024,h+.008],[R-.045,h],[.002,h]],
  liquid(['#35157c','#b742f0','#ffa7f8'],h,R))
 rolled(k,R-.014,.009,gloss('#ffb3f5'),h+.021,g)
 rolled(k,.715,.026,thick,.08,g).renderOrder=3
 scale(k,g,arc(10,t=>.241+1.024*t),()=>r+.006,-.036)
 const shine=k.basic('#ffffff',.739)
 glint(k,g,arc(12,t=>[-.452,.207+t*1.086,.606]),.01,shine)
 const dew=glass('#fff4fc','#a040ea',.122)
 for(const [y,u,r] of [[.346,-.363,.034],[.51,.524,.028],[.442,.61,.019],[.643,-.313,.02]]){
  const o=sphere(k,[R*sin(u),y,R*cos(u)],r,dew,g)
  o.renderOrder=6
 }
}
function water(k,parent){
 // An illustrative molecule shares the isolated gas-phase water angle.
 const red=gloss('#df1c23',.206,.171,.69),white=gloss('#c6e2e9',.314,.174,.629)
 const chrome=gloss('#77a0ad',.71,.143,.55)
 const a=104.5*PI/360
 sphere(k,[0,0,0],.353,red,parent)
 for(const sign of [-1,1]){
  const p=[.767*sin(a)*sign,-.767*cos(a),0]
  k.rod([0,0,0],p,.071,chrome,parent)
  sphere(k,p,.212,white,parent)
 }
}
export function chemistry(k){
 const primary=k.group([-.57,-1.58,.179])
 flask(k,primary)
 const second=k.group([1.116,-1.569,-.557])
 beaker(k,second)
 const molecule=k.group([1.031,1.127,.09])
 molecule.rotation.set(.095,-.396,.443)
 water(k,molecule)
 const gems=k.group([-1.643,-1.517,.986])
 for(const [x,z,width,height,angle,hue] of [
  [-.121,-.11,.216,.862,.288,0],[.09,-.103,.165,.626,-.321,1],
  [-.269,.066,.14,.427,.903,2],[-.026,.173,.169,.556,-.123,2],[.247,.128,.115,.341,-.814,1]
 ])prism(k,gems,[x,0,z],width,height,angle,hue)
 bubbleTrail(k,k.root,[[-1.828,-.499,.211,.073,0],[-1.627,-.258,.063,.143,1],[-1.409,.029,.196,.062,2],
  [-1.317,.272,.167,.109,3],[-1.281,.56,.071,.046,0],[.213,.537,.056,.066,2],[.357,.81,.112,.034,1]])
}

// Smaller forms use the same rounded edge and reflected-light language as
// the helices and vessels. They remain legible at catalogue size.
function oval(k,g,p,size,material,angles=[0,0,0],quality=22){
 const obj=k.mesh(new T.SphereGeometry(1,quality,Math.ceil(quality*.667)),material,p,g)
 obj.scale.set(...size);obj.rotation.set(...angles)
 return obj
}
function blossom(k,parent,p,r,angles,key=0,n=7){
 const head=k.group(p,parent)
 head.rotation.set(...angles)
 head.scale.setScalar(r)
 const petals=[
  ['#93135a','#ff3269','#ff9fb1','#ffe565'],
  ['#d14d15','#ff9a12','#fff554','#fa4c2a'],
  ['#45158b','#933bee','#ff9cd7','#f6c7ff']
 ][key].map(tint)
 const gold=gloss('#ffb902',.071,.302,.217),cream=gloss('#ffed76',.053,.261,.213)
 const bud=gloss('#cc5c07',.02,.41,.07)
 const petal=gloss('#ffffff',.035,.312,.187)
 for(let j=0;j<n;j++){
  const l=k.group([0,0,0],head)
  l.rotation.z=turn*j/n+.048*sin(2.66*j)
  const phi=j*3.62
  const length=.953+.081*cos(phi)
  const width=.426*7/n
  surface(k,32,30,(t,v)=>{
   const q=2*v-1
   const w=(.119+width*(1-.25*t))*Math.max(0,sin(PI*t))**.584
   const x=w*q*(.608+.647*t)
   const y=length*t-.042*t**3*cos(q*3.4)
   const z=.065*sin(phi)*t+.091*cos(t*PI*1.68)+.144*t+.106*q*q*sin(PI*t)+.032*cos(6*q)*t
   const c=petals[0].clone().lerp(petals[1],clamp(1.38*t-.101*cos(5*q+.62*t)))
   c.lerp(petals[2],clamp((t-.59)*1.83+.117*sin(phi)+.184*q))
   c.lerp(petals[3],.86*sin(PI*clamp(t*2.31))**2)
   c.multiplyScalar(.982+.087*sin(q*24+t*5)*sin(PI*t))
   return [[x,y,z],c]
  },petal,l)
 }
 oval(k,head,[0,0,.163],[.272,.272,.123],bud)
 for(let i=0;i<39;i++){
  const a=i*2.399963,t=Math.sqrt((i+.5)/39)
  const pos=[.255*t*cos(a),.255*t*sin(a),.174+.119*sqrt(1-t*t)]
  oval(k,head,pos,[.043,.048,.05],i%5===0?cream:gold,[0,0,a],10)
 }
 return head
}
function ladybird(k,p,size){
 const insect=k.group(p)
 insect.scale.setScalar(size)
 insect.rotation.set(-.556,.196,-.865)
 const ink=gloss('#172345',.279,.214,.467),red=gloss('#fc2235',.172,.212,.573)
 const dark=gloss('#0c1b2f',.249,.171,.362),warm=gloss('#fff1cd',.217,.278,.27)
 oval(k,insect,[0,.016,-.023],[.286,.393,.145],ink)
 oval(k,insect,[0,.268,.009],[.232,.154,.132],ink)
 oval(k,insect,[0,.374,.016],[.157,.116,.12],dark)
 for(const s of [-1,1]){
  const beetle=k.group([0,-.058,.019],insect)
  beetle.rotation.z=-s*.025
  const point=(a,b,depth=1)=>[.292*cos(a)*s*depth,.348*sin(a)*cos(b)*depth,.226*sin(a)*sin(b)*depth]
  surface(k,26,44,(a,b)=>{
   const local=point(a*PI*.489,turn*b)
   const c=tint('#ce002c').lerp(tint('#ff491c'),clamp(.382+local[1]*1.218+local[2]*1.82))
   return [local,c]
  },red,beetle,true)
  for(const [a,b,r] of [[1.054,.963,.052],[.665,1.761,.048],[1.131,2.221,.056]]){
   const loc=point(a,b,1.013)
   const spot=oval(k,beetle,loc,[r,r,.018],ink,[0,0,0],16)
   const normal=vector([loc[0]/(.292**2),loc[1]/(.348**2),loc[2]/(.226**2)]).normalize()
   spot.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal)
  }
  for(let i=0;i<3;i++){
   const a=.205-.178*i
   line(k,[[s*.191,a,-.049],[s*.32,a+.076,-.097],[s*.365,a+.039,-.161]],.016,ink,insect,14,7)
  }
  line(k,[[s*.06,.401,.044],[s*.108,.492,.07],[s*.162,.529,.091]],.011,ink,insect,17,7)
  oval(k,insect,[s*.162,.529,.091],[.023,.023,.023],dark)
  oval(k,insect,[s*.124,.307,.091],[.052,.041,.014],warm)
 }
}
function bubbleTrail(k,parent,values){
 const palette=[['#09cae4','#004897'],['#ffbe19','#e95c04'],['#6be435','#1c9045'],['#ff69ac','#812cb3']]
 for(const [x,y,z,r,i] of values){
  const [mid,edge]=palette[i],bubble=k.group([x,y,z],parent)
  sphere(k,[0,0,0],r,glass(mid,edge,.318),bubble).renderOrder=5
  oval(k,bubble,[-.377*r,.476*r,.802*r],[.197*r,.109*r,.047*r],k.basic('#ffffff',.932),[0,.16,.487],12).renderOrder=7
 }
}
function prism(k,parent,p,r,h,tilt,hue){
 const group=k.group(p,parent)
 group.rotation.set(.055+.162*Math.abs(tilt),.289+tilt,-tilt*.06+tilt)
 const palette=[['#b30940','#f94256','#ffbb60','#fffbdc'],['#be4a03','#ff970e','#ffec52','#fffdd4'],['#c51650','#ff718d','#ffb7d4','#fffbc4']][hue].map(tint)
 const positions=[],colors=[]
 const vertex=(i,y,scale=1)=>[cos(i*turn/6+.24)*r*scale,y,sin(i*turn/6+.24)*r*scale]
 const face=(a,b,c,tints)=>{
  positions.push(...a,...b,...c)
  for(const m of tints)colors.push(m.r,m.g,m.b)
 }
 const rim=.728*h
 for(let j=0;j<6;j++){
  const t=.5+.5*cos(j*turn/6+.983)
  const low=palette[0].clone().lerp(palette[1],t*.604)
  const high=palette[1].clone().lerp(palette[2],t*.895+.09)
  const cap=palette[2].clone().lerp(palette[3],t*.773)
  const a=vertex(j,-.015,.931),b=vertex(j+1,-.015,.931),u=vertex(j,rim),w=vertex(j+1,rim)
  face(a,u,w,[low,high,high])
  face(a,w,b,[low,high,low])
  face(u,[0,h,0],w,[high.clone().lerp(cap,.21),cap,high])
  face(a,b,[0,-.015,0],[low,low,low])
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 const m=gloss('#ffffff',.03,.231,.611)
 m.vertexColors=true;m.side=T.DoubleSide
 k.mesh(geo,m,[0,0,0],group)
 const edge=k.basic('#fff7ce',.773)
 for(const i of [1,2]){
  const l=line(k,[vertex(i,.157*h,.946),vertex(i,rim),[0,h,0]],.005,edge,group,12,6)
  l.renderOrder=6
 }
}


// A different centrepiece for life science: a butterfly with two pairs of
// independently curved wings. Ornament, veins and edges follow one surface.
function wing(k,body,side,fore){
 const boundary=fore?
  [[.973,-.344],[1.507,-.249],[1.81,.092],[2.043,.663],[2.063,1.062],[1.947,1.226],[1.592,1.194],[1.179,.981],[.651,.728],[.279,.468]]:
  [[.239,-.718],[.386,-.972],[.727,-1.127],[1.048,-1.081],[1.366,-.816],[1.479,-.471],[1.435,-.231],[1.232,.044],[.836,.116]]
 const curve=new T.CatmullRomCurve3(boundary.map(([x,y])=>vector([x,y,0])))
 const coords=(r,q,offset=0)=>{
  const end=curve.getPoint(q),range=r*(1-(fore?.012:.022)*(1+cos(q*turn*(fore?10:11)))*r**5)
  const c=fore?.115:-.104
  const x=.036+range*(end.x-.036)
  const y=c+(end.y-c)*range-.064*sin(PI*r)*cos(PI*q*1.7)
  const z=(fore?.058:-.263)+(fore?.448+.359*q:.277+.11*q)*range**1.37+.031*sin(turn*q*8)*r**2+.074*sin(r*3.321)+offset
  return [side*x,y,z]
 }
 const colors=(fore?['#130d46','#0869df','#07d0eb','#9b36e8','#1c1346']:['#351653','#8632c2','#f34392','#ff784d','#221245']).map(tint)
 const speck=tint(fore?'#c8fdff':'#fff8c4')
 const veins=fore?[.04,.133,.223,.305,.388,.476,.563,.672,.776,.891,.989]:[.04,.132,.258,.39,.508,.637,.745,.856,.956]
 const shade=(r,q)=>{
  const f=clamp(.125+1.094*r+.052*sin(PI*3*q))
  let c=colors[0].clone().lerp(colors[1],clamp(2.1*f))
  c.lerp(colors[2],clamp((f-.469)*3.5))
  c.lerp(colors[3],clamp(.4+.576*sin(2.134+q*5.14)-.653*sin(PI*r)))
  if(fore)c.lerp(colors[3],clamp((r-.523)*1.58+.497*q))
  else c.lerp(colors[3],clamp((r-.424)*2.15))
  const fade=.847-r-.033*cos(14.677*q)-.044*cos(turn*8*q)
  c.lerp(colors[4],clamp(.461-25*fade))
  c.lerp(colors[4],clamp(.934-Math.min(q,1-q)*17))
  for(let i=1;i<veins.length;i++){
   const mid=(veins[i-1]+veins[i])/2
   const q0=(q-mid)/(.198*(veins[i]-veins[i-1]))
   const r0=(r-.908-.013*cos(mid*13))/.027
   if(q0*q0+r0*r0<1.4)c.lerp(speck,clamp(1.43-q0*q0-r0*r0))
  }
  const eye=(x,y,a,b,ink)=>{
   const dst=Math.hypot((r-x)/a,(q-y)/b)
   if(dst>1.13)return
   const t=tint(ink).lerp(colors[0],clamp((.836-dst)*24))
   if(dst<.478)t.lerp(speck,clamp((.432-dst)*10))
   c.lerp(t,clamp((1.086-dst)*9))
  }
  if(!fore){
   eye(.636,.247,.121,.081,'#ffc627')
   eye(.673,.446,.087,.058,'#ffb92e')
  }else eye(.717,.337,.062,.024,'#affeff')
  c.multiplyScalar(.973+.048*cos(turn*(32*q+.451*r))+.023*sin(194*r+81*q))
  return c
 }
 const wingMat=gloss('#ffffff',.086,.336,.101)
 surface(k,96,146,(r,q)=>[coords(r,q),shade(r,q)],wingMat,body)
 const outline=gloss('#23174c',.097,.338,.139)
 const segments=arc(116,t=>coords(1,t,.002))
 line(k,segments,.014,outline,body,164,7)
 for(const q of [0,1])line(k,arc(24,r=>coords(r,q)),.017,outline,body,31,7)
 for(const [i,q] of veins.entries()){
  const start=.241+.085*sin(q*PI),drift=q<.5?-.089:.078
  const path=arc(31,t=>{
   const r=(1-t)*start+.992*t
   return coords(r,q-drift*(1-t)**2,.006)
  })
  line(k,path,i%3===0?.013:.008,outline,body,37,7)
 }
 line(k,arc(42,q=>coords(.241+.085*sin(q*PI),.124+.765*q,.01)),.009,outline,body,58,7)
}
function butterfly(k,group){
 for(const side of [-1,1]){
  const hinge=k.group([0,0,0],group)
  hinge.userData.wingSide=side
  wing(k,hinge,side,false)
  wing(k,hinge,side,true)
 }
 const ink=gloss('#182446',.249,.272,.391),accent=gloss('#10a5c6',.347,.235,.37)
 const body=gloss('#303562',.157,.381,.135)
 for(let j=0;j<7;j++){
  const r=.107-.008*j
  oval(k,group,[0,-.141-.107*j,.119],[r,.119,r],j===3?accent:body)
 }
 oval(k,group,[0,.081,.133],[.146,.268,.16],ink)
 oval(k,group,[0,.341,.158],[.113,.112,.115],body)
 for(const s of [-1,1]){
  oval(k,group,[s*.082,.361,.212],[.047,.063,.047],ink)
  const path=[[s*.052,.396,.177],[s*.092,.563,.178],[s*.227,.719,.201],[s*.339,.778,.289]]
  line(k,path,.011,ink,group,24,7)
  oval(k,group,path.at(-1),[.019,.051,.019],ink,[0,0,-s*1.153])
  for(let i=0;i<3;i++){
   const y=.197-i*.139
   line(k,[[s*.091,y,.182],[s*.162,y+.04,.279],[s*.274,y+.109-i*.108,.222]],.008,ink,group,17,7)
  }
 }
}
export function biologyAlt(k){
 const animal=k.group([-.153,.171,.201])
 animal.rotation.set(-.051,.113,-.213)
 butterfly(k,animal)
 const shrub=k.group([.92,-1.491,-.056])
 const stalk=gloss('#499813',.103,.4,.173),dew=glass('#ceffed','#00825b',.121)
 line(k,[[0,0,0],[.303,.22,.057],[.552,.373,.11],[.872,.721,.099]],.031,stalk,shrub)
 leaflet(k,[.238,.142,.08],[.937,.255],[.215,-.315,-1.678],false,shrub,dew)
 leaflet(k,[.571,.392,.108],[1.044,.268],[-.291,.376,-1.162],true,shrub,dew)
 leaflet(k,[.58,.44,.102],[.937,.246],[.24,.11,-.457],false,shrub)
 blossom(k,shrub,[.891,.671,.551],.543,[-.167,-.244,.184],1,9)
 blossom(k,shrub,[.271,.334,.445],.394,[-.231,.316,-.321],0,7)
 bubbleTrail(k,k.root,[[-1.612,-.712,.241,.108,2],[-1.753,-.516,.187,.069,0],[-1.851,-.242,.196,.047,1]])
}

// Truncating every edge of an icosahedron at both thirds gives the 60
// vertices of the carbon cage. Each vertex belongs to two pentagon edges
// and one link shared by two hexagons. Colour is a lighting gradient.
function cage(k,g){
 const phi=(1+Math.sqrt(5))/2,vertices=[],sites=[],pairs=[]
 for(const a of [-1,1])for(const b of [-1,1])vertices.push(vector([0,a,b*phi]),vector([a,b*phi,0]),vector([b*phi,0,a]))
 const radius=1.299
 for(const [i,p] of vertices.entries())for(const [j,q] of vertices.entries()){
  if(i>=j||Math.abs(p.distanceTo(q)-2)>1e-7)continue
  sites.push(p.clone().lerp(q,1/3).setLength(radius),p.clone().lerp(q,2/3).setLength(radius))
  pairs.push([sites.length-2,sites.length-1])
 }
 const edge=sites[0].distanceTo(sites[1])
 const view=new T.Quaternion().setFromEuler(new T.Euler(.031,.263,.187))
 sites.forEach(p=>p.applyQuaternion(view))
 const chrome=gloss('#6d91b5',.702,.199,.471),pale=gloss('#90accc',.669,.241,.402)
 const balls=new T.InstancedMesh(new T.SphereGeometry(.139,25,18),gloss('#ffffff',.313,.231,.597),60)
 const m=new T.Matrix4()
 let edges=0
 for(const [i,a] of sites.entries()){
  const light=clamp(.376+.422*a.z/radius+.184*a.y/radius)
  const c=tint('#302064').lerp(tint('#055ab4'),clamp(.092+1.086*light))
  c.lerp(tint('#00d2d2'),clamp((light-.611)*2.292))
  balls.setMatrixAt(i,m.makeTranslation(a.x,a.y,a.z))
  balls.setColorAt(i,c)
  for(let j=i+1;j<sites.length;j++){
   const b=sites[j]
   if(Math.abs(a.distanceTo(b)-edge)>1e-6)continue
   edges++
   const both=i%2===0&&j===i+1
   if(!both){k.rod(a,b,.039,a.z>0?chrome:pale,g);continue}
   const tangent=a.clone().cross(b).setLength(.039)
   for(const sign of [-1,1]){
    const start=a.clone().addScaledVector(tangent,sign)
    const finish=b.clone().addScaledVector(tangent,sign)
    k.rod(start,finish,.022,chrome,g)
   }
  }
 }
 g.userData.cage={sites:sites.length,links:edges,doubles:pairs.length}
 g.add(balls)
}
function testTube(k,g,height,level,palette){
 const R=.247,inside=.223
 const glassBody=glass('#aadfee','#1d547f',.088),lip=glass('#b8edff','#154476',.22)
 const curve=arc(24,t=>[Math.max(.001,R*sin(t*PI/2)),R*(1-cos(t*PI/2))])
 const profile=[...curve,[R,height-.214],[R,height-.121],[R+.006,height-.061],[R+.022,height-.025],[R+.02,height]]
 revolved(k,g,profile,glassBody,4)
 rolled(k,R+.012,.022,lip,height,g).renderOrder=5
 const filling=arc(24,t=>[Math.max(.001,inside*sin(t*PI/2)),.041+inside*(1-cos(t*PI/2))])
 revolved(k,g,[...filling,[inside,level+.021],[inside-.011,level+.024],[inside-.026,level+.005],[inside-.037,level],[.001,level]],liquid(palette,level,inside))
 rolled(k,inside-.009,.008,gloss(palette[2]),level+.019,g)
 const shine=k.basic('#ffffff',.792)
 glint(k,g,arc(16,t=>[-.143,.231+t*(height-.375),.208]),.009,shine)
 scale(k,g,arc(6,t=>.654+t*.823),()=>R+.004,-.138)
 for(const [y,x,r] of [[.393,.053,.028],[.603,-.064,.043],[.78,-.004,.018],[1.105,.091,.032]]){
  if(y>level-.036)continue
  const z=Math.sqrt(inside**2-x*x)
  sphere(k,[x,y,z],r,glass('#effdf8',palette[0],.261),g).renderOrder=6
 }
}
function rack(k,g){
 const frame=gloss('#215286',.394,.242,.437),cloud=gloss('#c4e9f8',.372,.291,.439),metal=gloss('#729ab7',.71,.239,.362)
 const orange=gloss('#ff7c16',.19,.259,.346)
 const bays=[
  [2.318,1.33,['#bd2016','#ff9121','#ffec54']],
  [2.638,1.801,['#006e72','#53dd25','#d8ff5c']],
  [2.445,1.104,['#6d005a','#fa2a72','#ff9874']]
 ]
 k.soft([2.166,.181,.799],frame,[0,.075,0],g,.072)
 k.soft([2.086,.088,.731],cloud,[0,.17,0],g,.038)
 for(const s of [-1,1]){
  const post=k.group([s*.981,.629,-.102],g)
  k.cyl(.053,.053,.942,metal,[0,0,0],post)
  for(const y of [-.392,.373])k.cyl(.092,.092,.149,orange,[0,y,0],post)
  k.cyl(.066,.066,.109,frame,[0,.534,0],post)
 }
 const rail=new T.Shape()
 rail.moveTo(-.998,-.347);rail.lineTo(.998,-.347);rail.quadraticCurveTo(1.091,-.347,1.091,-.249)
 rail.lineTo(1.091,.249);rail.quadraticCurveTo(1.091,.347,.998,.347)
 rail.lineTo(-.998,.347);rail.quadraticCurveTo(-1.091,.347,-1.091,.249)
 rail.lineTo(-1.091,-.249);rail.quadraticCurveTo(-1.091,-.347,-.998,-.347)
 for(const [i,[height,level,palette]] of bays.entries()){
  const x=(i-1)*.621
  const opening=new T.Path()
  opening.absarc(x,0,.276,0,turn,true);rail.holes.push(opening)
  testTube(k,k.group([x,.21,0],g),height,level,palette)
  rolled(k,.275,.018,metal,1.103,k.group([x,0,0],g))
 }
 const bridge=k.mesh(new T.ExtrudeGeometry(rail,{depth:.098,curveSegments:32,bevelSize:.011,bevelThickness:.014,bevelSegments:2}),cloud,[0,.991,0],g)
 bridge.rotation.x=-PI/2
}
export function chemistryAlt(k){
 cage(k,k.group([-.972,.109,-.406]))
 const tubes=k.group([1.481,-1.505,.764])
 tubes.rotation.y=-.258
 rack(k,tubes)
 bubbleTrail(k,k.root,[[-2.236,1.214,.096,.12,3],[-1.996,1.443,.086,.071,0],[-1.765,1.57,.09,.045,2],
  [.355,1.329,.031,.104,1],[.526,1.507,.119,.067,3]])
}

