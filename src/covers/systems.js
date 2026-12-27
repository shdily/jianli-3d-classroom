// Self-contained gallery pieces. Decorative proportions, no bitmap assets.
import * as T from 'three'

const {PI,sin,cos,sqrt,abs,min,max,exp}=Math,tau=2*PI,deg=PI/180
const times=(n,fn)=>{for(let i=0;i<n;i++)fn(i)}
const enamel=(color,metalness=.31,roughness=.245,clearcoat=.46)=>new T.MeshPhysicalMaterial({
 color,metalness,roughness,clearcoat,clearcoatRoughness:.213,side:T.DoubleSide
})
const disk=(k,parent,r,d,m,x,y,z)=>{
 const o=k.cyl(r,r,d,m,[x,y,z],parent)
 o.rotation.x=PI/2;return o
}
const rim=(k,parent,r,w,m,z=0)=>k.mesh(new T.TorusGeometry(r,w,14,128),m,[0,0,z],parent)
const polar=(r,a,z)=>[r*cos(a),r*sin(a),z]
function screw(k,g,metal,ink,x,y,z,r){
 disk(k,g,r*1.11,.017,ink,x,y,z)
 disk(k,g,r,.04,metal,x,y,z+.017)
 k.mesh(new T.CylinderGeometry(.495*r,.495*r,.014,6),ink,[x,y,z+.038],g).rotation.x=PI/2
}

// Two wheels with a common pitch, radiused edges, counterbores and concentric
// polished races. Their pitch axes lie on the same oblique centreline.
function gear(k,parent,mat,teeth,x,y,rotation,paint,trim){
 const {chrome,ink,gilt,cyan,steel,ceramic}=mat
 const p=k.group([x,y,0],parent)
 p.rotation.z=rotation
 const radius=teeth*.0594,unit=.1188
 const outline=new T.Shape()
 const point=(i,portion,r)=>{
  const a=(i+portion)*tau/teeth
  const [u,v]=polar(r,a)
  if(i===0&&portion===-.5)outline.moveTo(u,v)
  else outline.lineTo(u,v)
 }
 times(teeth,i=>{
  for(const [a,d] of [[-.5,-1.16],[-.358,-1.16],[-.302,-.92],[-.237,-.01],[-.138,.79],[0,.831],
                     [.138,.79],[.237,-.01],[.302,-.92],[.358,-1.16]])point(i,a,radius+unit*d)
 })
 outline.closePath()
 const hole=(s,x,y)=>{
  const path=new T.Path()
  path.absarc(x,y,s,0,tau,true);outline.holes.push(path)
 }
 hole(radius*.253,0,0)
 const cutouts=teeth>14?6:5
 const aperture=radius*(teeth>14?.148:.114)
 const centre=radius*(teeth>14?.579:.561)
 times(cutouts,i=>{
  const a=i*tau/cutouts
  hole(aperture,centre*cos(a),centre*sin(a))
 })
 const depth=teeth>14?.328:.286
 const spec={depth,steps:1,bevelEnabled:true,bevelSegments:5,bevelSize:.019,bevelThickness:.035,curveSegments:26}
 k.mesh(new T.ExtrudeGeometry(outline,spec),paint,[0,0,-depth/2],p)
 const face=depth/2+.035
 for(const sign of [-1,1]){
  rim(k,p,radius*.35,.053,chrome,sign*(face+.013))
  rim(k,p,radius*.279,.026,steel,sign*(face+.035))
  rim(k,p,radius*(teeth>14?.794:.741),.009,trim,sign*face)
 }
 times(cutouts,i=>{
  const theta=i*tau/cutouts
  const q=k.group(polar(centre,theta,face),p)
  rim(k,q,aperture+.02,.014,trim,.001)
  const [u,v]=polar(centre,theta+PI/cutouts)
  if(teeth>14)screw(k,p,chrome,ink,u,v,face,.043)
  else disk(k,p,.023,.011,ink,u,v,face+.002)
 })
 disk(k,p,.274*radius,depth+.147,ink,0,0,0)
 disk(k,p,.231*radius,.077,chrome,0,0,face+.05)
 disk(k,p,.177*radius,.089,gilt,0,0,face+.076)
 rim(k,p,radius*.146,.012,ink,face+.126)
 disk(k,p,.117*radius,.09,steel,0,0,face+.107)
 disk(k,p,.079*radius,.037,chrome,0,0,face+.143)
 if(teeth>14){
  times(60,i=>{
   const a=i*tau/60,long=i%5===0
   const tick=k.box([long?.058:.03,long?.014:.008,.009],long?ceramic:cyan,polar(radius*.833,a,face),p)
   tick.rotation.z=a
  })
  const pointer=k.group([0,0,face+.004],p);pointer.rotation.z=PI/2
  k.box([.09,.026,.015],gilt,[.869*radius,0,0],pointer)
 }
}

function board(k,p,mat){
 const {graphite,ink,chrome,gilt,cyan,steel,ceramic}=mat
 const w=3.834,d=2.336
 k.soft([w+.067,.168,d+.067],ink,[0,-.132,0],p,.079)
 k.soft([w,.053,d],gilt,[0,-.051,0],p,.031)
 k.soft([w,.126,d],graphite,[0,.046,0],p,.064)
 k.soft([w-.153,.058,d-.158],enamel('#137b91',.28,.259),[0,.095,0],p,.034)
 k.soft([w-.254,.043,d-.267],enamel('#105466',.27,.401),[0,.12,0],p,.021)
 // Gull-wing contact leads with a visible heel, bend and gold foot.
 for(const sign of [-1,1]){
  for(const side of [0,1]){
   const pins=k.group([0,0,0],p)
   pins.rotation.y=side?PI/2:0
   const count=side?10:17
   const half=(side?w:d)/2
   times(count,i=>{
    const x=.204*(i-(count-1)/2)
    k.soft([.114,.048,.157],gilt,[x,.005,sign*(half+.043)],pins,.016)
    k.soft([.114,.145,.048],gilt,[x,-.041,sign*(half+.107)],pins,.014)
    k.soft([.114,.047,.153],gilt,[x,-.103,sign*(half+.159)],pins,.016)
   })
  }
  for(const side of [-1,1]){
   const corner=k.group([sign*1.63,.131,side*.862],p)
   k.cyl(.119,.119,.046,chrome,[0,.018,0],corner)
   k.cyl(.069,.069,.046,ink,[0,.019,0],corner)
   k.cyl(.026,.026,.056,gilt,[0,.02,0],corner)
  }
 }
 const chip=k.group([0,.14,-.024],p)
 k.soft([2.28,.11,1.09],ink,[0,.051,0],chip,.049)
 k.soft([2.163,.068,1.022],steel,[0,.103,0],chip,.033)
 k.soft([2.033,.045,.873],graphite,[0,.138,0],chip,.022)
 for(const sign of [-1,1]){
  times(15,i=>{
   const x=(i-7)*.142,z=.644+.089*(i%3)
   k.box([.086,.036,.143],chrome,[x,.054,.556*sign],chip)
   k.rod([x,.011,sign*.579],[x,.011,z*sign],.011,gilt,chip)
   const xx=x+.059*(i-7)/7
   k.rod([x,.011,sign*z],[xx,.011,sign*(z+.079)],.011,gilt,chip)
   k.rod([xx,.011,sign*(z+.079)],[xx,.011,sign*.96],.011,gilt,chip)
   k.cyl(.023,.023,.021,i%5?gilt:cyan,[xx,.018,.957*sign],chip)
  })
  times(5,i=>{
   const z=(i-2)*.177
   k.rod([1.138*sign,.152,z],[1.658*sign,.152,z],.011,gilt,p)
   const q=k.group([1.45*sign,.169,z],p)
   k.soft([.239,.073,.102],i%2?ceramic:ink,[0,.016,0],q,.023)
   for(const v of [-1,1])k.soft([.061,.072,.113],chrome,[.107*v,.016,0],q,.016)
  })
 }
 for(const x of [-1.38,-1.195,1.195,1.38]){
  k.soft([.119,.036,.192],ink,[x,.164,.807],p)
  k.soft([.07,.036,.12],cyan,[x,.199,.807],p)
 }
}

export function engineering(k){
 const mat={
  ink:enamel('#192e45',.59,.245),graphite:enamel('#123858',.37),
  gilt:enamel('#ffb53e',.594,.253),chrome:enamel('#e5eff9',.795,.221),
  cyan:enamel('#52f5f0',.167),steel:enamel('#63839e',.675,.32),ceramic:enamel('#e2f1ff',.12)
 }
 const boardRoot=k.group([0,-1.518,0])
 boardRoot.rotation.set(.196,-.407,-.007)
 board(k,boardRoot,mat)
 const wheels=k.group([-.032,.001,0])
 wheels.rotation.set(-.173,-.373,.011)
 const theta=.451,step=.0594*(18+12)
 const centres=[[-.686,.011],[-.686+cos(theta)*step,.011+sin(theta)*step]]
 // Rear bearing towers keep the pitch axes fixed to their common frame.
 for(const [x,y] of centres){
  const towerHeight=y+1.327
  const shaft=k.group([x,y-towerHeight,-.271],wheels)
  k.soft([.353,towerHeight,.231],mat.graphite,[0,towerHeight/2,0],shaft,.091)
  k.soft([.215,towerHeight-.152,.081],mat.steel,[0,towerHeight/2,.109],shaft,.043)
  for(const sign of [-1,1])k.rod([sign*.117,.061,.109],[sign*.117,towerHeight-.067,.109],.018,mat.chrome,shaft)
  k.soft([.499,.113,.421],mat.chrome,[0,.027,0],shaft,.045)
  k.soft([.397,.143,.325],mat.graphite,[0,.115,0],shaft,.046)
  k.soft([.403,.049,.333],mat.gilt,[0,.182,0],shaft,.017)
  for(const v of [.38,.469,.558])k.box([.123,.034,.027],mat.cyan,[0,v,.152],shaft)
  disk(k,wheels,.276,.189,mat.ink,x,y,-.28)
  k.rod([x,y,-.42],[x,y,.02],.173,mat.chrome,wheels)
 }
 const strut=k.group([centres[1][0],-1.177,-.301],wheels)
 k.rod([-.796,0,0],[0,1.294,0],.097,mat.graphite,strut)
 k.rod([-.781,0,.061],[0,1.296,.061],.033,mat.chrome,strut)
 k.soft([.391,.147,.43],mat.steel,[-.791,-.062,0],strut,.042)
 k.soft([.358,.094,.394],mat.gilt,[-.791,-.096,0],strut,.039)
 k.soft([.533,.074,.163],mat.graphite,[-.268,.451,0],strut,.033)
 gear(k,wheels,mat,18,...centres[0],theta,enamel('#155ade',.421,.267),mat.cyan)
 gear(k,wheels,mat,12,...centres[1],theta+PI+PI/12,enamel('#ff8213',.296,.228),mat.gilt)
 companion(k,boardRoot)
 circuit(k)
}


// Hand-drawn silhouettes in longitude and latitude for this small relief globe.
// Coastlines, terrain and cloud decks are illustrative, not cartographic data.
const shores=[
 [-17,15,-15,24,-9,30,-6,36,2,36,10,37,11,34,19,31,26,32,32,31,34,27,37,21,39,16,43,12,50,11,51,8,47,4,43,1,42,-8,39,-12,40,-15,35,-20,35,-24,32,-28,30,-31,22,-34,18,-34,15,-28,13,-21,12,-16,13,-12,11,-6,9,-1,9,4,5,5,1,5,-6,5,-9,4,-13,8],
 [-9,37,-8,43,-2,44,-5,48,0,49,8,54,12,55,12,50,19,54,24,55,29,59,23,60,21,65,17,64,17,59,13,56,5,59,7,64,14,69,26,71,35,69,39,66,46,68,50,68,57,70,66,68,69,73,73,71,73,66,76,66,75,73,80,74,85,72,96,77,105,76,111,74,112,71,121,73,129,72,133,71,142,73,150,71,161,69,170,70,179,68,176,64,163,61,161,58,164,55,159,51,156,53,157,60,151,59,146,59,140,55,137,54,141,52,136,47,133,43,129,42,128,38,129,35,126,34,124,39,121,41,118,39,120,37,123,36,120,35,121,31,122,30,121,27,118,24,114,22,110,21,109,19,109,21,106,21,107,17,109,13,109,11,105,9,104,11,101,13,100,13,100,9,102,6,104,2,103,1,101,3,98,8,98,14,95,16,94,16,92,21,90,22,87,21,85,19,82,17,80,14,80,10,78,8,77,8,75,12,73,17,72,21,70,20,69,22,66,24,61,25,57,26,52,27,49,30,48,28,51,25,53,24,56,26,59,24,60,22,57,18,52,16,47,13,43,13,41,17,38,21,35,27,34,29,36,34,36,36,32,36,29,37,26,38,25,36,23,38,20,40,17,42,16,45,13,44,16,41,17,40,16,38,14,39,12,42,8,44,5,43,1,42,-2,39],
 [113,-22,115,-20,120,-18,124,-15,125,-13,128,-15,131,-12,135,-12,136,-14,139,-17,141,-17,143,-11,146,-18,151,-23,153,-27,152,-33,148,-37,146,-39,142,-38,139,-36,137,-35,135,-35,134,-32,129,-31,125,-33,121,-34,116,-35,114,-33],
 [48,-13,50,-15,49,-20,47,-25,44,-25,43,-22,44,-18],
 [78,9.4,80,10,81.8,7,81,5.9,79.8,6.2],
 [95,5,98,4,103,1,106,-5,104,-6,100,-2,97,2],
 [105,-6,110,-6,114,-7,115,-8,111,-8,108,-8],
 [109,1,114,4,116,7,119,6,118,2,117,-2,115,-4,112,-3,110,-2],
 [119,1,124,2,121,.3,124,-4,122,-5,120,-2,119,-4],
 [130,-1,133,-1,135,-3,138,-2,143,-4,150,-6,149,-9,146,-7,143,-8,139,-7,136,-4,132,-4],
 [130,33,131,34,135,35,138,37,140,41,141.5,41.5,141,37,139,35,137,34,133,34,131,31],
 [140,42,142,45.5,146,43,144,42,142,43,141,41.5],
 [120,22,121,25.6,122,25,121,22],
 [119,18,122,19,123,14,121,13,120,16],
 [122,11,125,10,126,8,125,5.8,123,7],
 [108,19.8,111,20,110,18],
 [143,46,144,50,142,54,141,51,142,47],
 [145,-40,148,-40,147,-43,145,-43],
 [169,-43,174,-40,173,-42,167,-46,166,-45],
 [173,-35,175,-37,178,-38,175,-41,173,-39],
 [-168,66,-156,71,-141,70,-128,70,-112,70,-100,73,-92,69,-81,70,-79,62,-91,57,-86,54,-80,51,-79,56,-74,62,-63,57,-58,52,-61,48,-66,46,-71,43,-74,40,-76,36,-81,31,-80,25,-83,25,-85,30,-94,29,-97,22,-94,18,-89,19,-87,21,-86,16,-82,9,-78,8,-80,7,-87,12,-93,15,-101,17,-107,23,-115,30,-118,34,-124,40,-124,50,-129,55,-137,58,-142,60,-151,60,-162,58,-155,63,-167,63],
 [-81,6,-77,10,-71,12,-66,10,-61,10,-53,6,-50,1,-43,-2,-35,-6,-39,-17,-42,-23,-48,-24,-51,-31,-58,-35,-63,-40,-66,-47,-65,-54,-70,-55,-74,-47,-73,-39,-70,-30,-70,-21,-76,-14,-81,-4],
 [-70,77,-59,81,-39,83,-22,82,-16,76,-27,68,-41,60,-48,62,-54,69],
 [-8,50,-4,58,0,55,2,51],[-10,51,-10,55,-7,55,-6,52]
].map(path=>{
 let x0=180,x1=-180,y0=90,y1=-90
 for(let j=0;j<path.length;j+=2){
  x0=min(x0,path[j]);x1=max(x1,path[j]);y0=min(y0,path[j+1]);y1=max(y1,path[j+1])
 }
 return {path,x0,x1,y0,y1}
})

const clamp=x=>min(1,max(0,x))
function coastline(x,y){
 let distance=9,land=false
 for(const {path,x0,x1,y0,y1} of shores){
  if(y<y0-3||y>y1+3||x<x0-3||x>x1+3)continue
  let inside=false
  for(let j=0,i=path.length-2;j<path.length;i=j,j+=2){
   const a=path[i],b=path[i+1],u=path[j],v=path[j+1],dx=u-a,dy=v-b
   if((b>y)!==(v>y)&&x<a+dx*(y-b)/dy)inside=!inside
   const f=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1))
   const ds=(x-a-dx*f)**2+(y-b-dy*f)**2
   if(ds<distance)distance=ds
  }
  if(inside)land=true
 }
 return (land?1:-1)*sqrt(distance)
}

// Continuous periodic noise fields on a unit sphere. Terrain is raised
// independently of colour. The cloud shell stays above the highest ridges.
function wave(x,y,z,n){
 return .36*sin(n*(x+y*.47)+2.2*cos(z*n*.62))+.31*cos(n*(y*.81-z)+1.43*sin(x*n*.79))+
        .33*sin(n*(x*.723-z*.31+y)+2.37*sin(n*(z+x*.6)*.84))
}
const col=value=>new T.Color(value)
function globe(k,g,r){
 const mesh=new T.SphereGeometry(r,512,256),attr=mesh.attributes.position,uv=mesh.attributes.uv
 const ocean=col('#2525ca'),blue=col('#007ee9'),lagoon=col('#17eada'),green=col('#12c87f')
 const woods=col('#017b79'),dune=col('#ffad3c'),peak=col('#fff9d7'),snow=col('#e2fbff')
 const tint=new T.Color(),rgb=[]
 const gaussian=(x,y,cx,cy,w,h)=>exp(-((x-cx)**2/(w*w)+(y-cy)**2/(h*h)))
 for(let j=0;j<attr.count;j++){
  const lon=uv.getX(j)*360-180,lat=uv.getY(j)*180-90
  const x=cos(lat*deg)*sin((lon-89)*deg),y=sin(lat*deg),z=cos(lat*deg)*cos((lon-89)*deg)
  const n=wave(x,y,z,9),f=wave(x,y,z,48),b=wave(x,y,z,99)
  const edge=coastline(lon+1.04*f+.36*b,lat+.98*b+.24*f)
  let height=.001*n
  if(edge>0||lat<-69+n*6){
   const arid=clamp(1.61*gaussian(lon,lat,31,24,37,9)+1.37*gaussian(lon,lat,56,25,17,8)+
                  .95*gaussian(lon,lat,135,-25,9,11)+.99*gaussian(lon,lat,93,42,18,5)+.16*n)
   const mountain=gaussian(lon,lat,86,28.7+.019*(lon-86)**2,11.4,2.65)
   const snowline=max(clamp((abs(lat)-66+5*n+4*f)/7),clamp(1.49*mountain+.52*b-.43))
   height=.017+.007*(1+f)+.013*abs(n)+.006*b+.034*mountain
   tint.copy(woods).lerp(green,clamp(.76+.54*n+.47*f))
    .lerp(dune,arid).lerp(peak,snowline).lerp(snow,clamp((abs(lat)-67)/9))
  }else{
   tint.copy(ocean).lerp(blue,clamp(.43+.32*n+.098*f-.148*y))
    .lerp(lagoon,clamp((edge+2.77)/2.95)).lerp(snow,clamp((abs(lat)-79+4*f)/7))
  }
  rgb.push(tint.r,tint.g,tint.b)
  const R=r+height
  attr.setXYZ(j,R*x,R*y,R*z)
 }
 mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 mesh.computeVertexNormals()
 // Longitude increases east; the north vector and east vector keep their
 // outward cross product on the new sphere after reorientation.
 const finish=enamel('#ffffff',.074,.414,.192);finish.vertexColors=true
 k.mesh(mesh,finish,[0,0,0],g)
 const clouds=new T.SphereGeometry(r+.087,448,224)
 const pos=clouds.attributes.position,rgba=[]
 for(let j=0;j<pos.count;j++){
  const x=pos.getX(j)/r,y=pos.getY(j)/r,z=pos.getZ(j)/r
  const phase=wave(x,y,z,6)
  const a=wave(x,y*1.8+.192*phase,z,14)
  const b=wave(x+phase*.093,y*1.77,z,41)
  const c=wave(x,y,z,96)
  const amount=clamp((.78*a+.24*b+.143*c-.361+.061*abs(y))*3.1)
  rgba.push(.96,1,1,amount*.87)
 }
 clouds.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
 const vapour=new T.MeshStandardMaterial({vertexColors:true,roughness:.819,transparent:true,depthWrite:false})
 k.mesh(clouds,vapour,[0,0,0],g)
 const atmosphere=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying float rim; void main(){rim=1.-abs(normalize(normalMatrix*normal).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float rim;void main(){gl_FragColor=vec4(.13,.78,1.,.67*pow(max(0.,rim),2.33));\n#include <colorspace_fragment>\n}'
 })
 k.mesh(new T.SphereGeometry(r+.039,156,78),atmosphere,[0,0,0],g).renderOrder=4
}


function orbitingCraft(k,parent,position){
 const p=k.group(position,parent)
 p.rotation.set(-.17,.34,-.305)
 const white=enamel('#fffdf5',.24),steel=enamel('#8ea9c1',.717,.289),gold=enamel('#ffac26',.519,.24)
 const ink=enamel('#292158',.49),pv=enamel('#1750fa',.372,.26),signal=enamel('#5cfff3',.127,.214),violet=enamel('#7234de',.254)
 k.soft([.413,.476,.413],gold,[0,0,0],p,.059)
 for(const sign of [-1,1]){
  k.soft([.449,.077,.446],white,[0,sign*.208,0],p,.021)
  k.rod([.205*sign,0,0],[.468*sign,0,0],.046,ink,p)
  k.rod([.251*sign,0,0],[.321*sign,0,0],.079,gold,p)
  const wing=k.group([sign*.806,0,0],p)
  wing.rotation.x=sign*.134
  k.soft([.861,.491,.047],gold,[0,0,0],wing,.021)
  k.soft([.829,.457,.044],ink,[0,0,.017],wing,.014)
  times(4,a=>times(3,b=>{
   const at=[.2*(a-1.5),.146*(b-1),.041]
   k.soft([.183,.128,.018],a===1||a===3?pv:violet,at,wing,.009)
   for(const edge of [-1,1])k.box([.161,.004,.004],steel,[at[0],at[1]+edge*.033,.052],wing)
  }))
 }
 disk(k,p,.146,.08,ink,0,.02,.221)
 rim(k,p,.112,.023,steel,.267).position.y=.02
 disk(k,p,.098,.061,pv,0,.02,.256)
 disk(k,p,.054,.066,signal,0,.02,.264)
 k.cyl(.081,.088,.243,steel,[0,-.323,0],p)
 const dish=k.group([0,-.434,0],p)
 dish.rotation.z=PI*.765
 dish.rotation.x=-.52
 const curve=[]
 times(17,i=>{
  const f=i/16
  curve.push(new T.Vector2(f*.264,.109*f*f))
 })
 k.mesh(new T.LatheGeometry(curve,64),white,[0,0,0],dish)
 k.ring(.264,.014,steel,[0,.109,0],dish)
 times(3,j=>k.rod([.23*cos(tau*j/3),.084,.23*sin(tau*j/3)],[0,.26,0],.008,ink,dish))
 k.ball(.045,gold,[0,.257,0],dish)
 k.cyl(.02,.031,.181,ink,[0,.335,0],p)
 k.ball(.041,gold,[0,.428,0],p)
}

export function earth(k){
 const frame=k.group([-.087,0,0])
 const body=k.group([0,0,0],frame);body.rotation.set(.189,.017,.177,'ZXY')
 globe(k,body,1.453)
 const route=k.group([0,0,0],frame)
 route.rotation.set(.292,0,.383,'ZXY')
 const orbitalRadius=2.11
 const track=k.group([0,0,0],route)
 track.rotation.y=.186
 k.mesh(new T.TorusGeometry(orbitalRadius,.022,14,180,tau-.164),enamel('#ffac2d',.44),[0,0,0],track).rotation.x=PI/2
 const at=a=>[orbitalRadius*cos(a),0,orbitalRadius*sin(a)]
 k.ball(.081,enamel('#ffb32c',.31),at(PI-.331),route)
 const craft=new T.Vector3(...at(-.324)).applyEuler(route.rotation).toArray()
 orbitingCraft(k,frame,craft)
 aroundEarth(k,frame)
}


// The covers are small studio dioramas. Colours distinguish the parts at
// thumbnail scale. Orbits, stars and planets are decorative, with no common
// physical scale or timing implied.
function colours(){
 return {
  navy:enamel('#16284a',.39,.322),black:enamel('#0e2141',.142,.215),
  glass:enamel('#074b85',.471,.164,.82),steel:enamel('#7296b5',.572,.286),
  ivory:enamel('#fff5d8',.125,.287),white:enamel('#f3fcff',.226,.26),
  gold:enamel('#ffb015',.356,.245),honey:enamel('#ff790b',.218,.282),
  lemon:enamel('#ffe962',.132,.293),ice:enamel('#87fcff',.115,.227),
  water:enamel('#0fcdba',.16,.251),teal:enamel('#007e93',.299,.301),
  blue:enamel('#1354ee',.292,.232),violet:enamel('#7541eb',.281,.254),
  lilac:enamel('#b38afb',.144,.268),pink:enamel('#ff7077',.133,.251),
  coral:enamel('#f44944',.241,.253)
 }
}
function spark(k,p,pos,r,c,angle=0){
 const vertices=[]
 times(8,i=>{
  const t=i*PI/4,size=i%2?r*.309:r
  vertices.push(new T.Vector2(size*cos(t)*.81,size*sin(t)))
 })
 const bevel=.061*r
 const o=k.mesh(new T.ExtrudeGeometry(new T.Shape(vertices),{depth:r*.206,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3}),c,pos,p)
 o.rotation.set(.083,-.275,angle)
 return o
}

function circuit(k){
 const m=colours(),p=k.group([-.43,.14,-.46])
 // Raised traces and little test pads frame the gear without touching its face.
 const paths=[
  [[-1.574,-.75,0],[-1.983,-.38,0],[-1.983,.498,0],[-1.467,1.019,0],[-.814,1.019,0]],
  [[-1.72,-.148,.165],[-1.72,.41,.165],[-1.021,1.295,.165],[-.141,1.295,.165]],
  [[-1.975,.768,.239],[-1.599,1.277,.239],[-1.269,1.277,.239]]
 ]
 for(const [i,pts] of paths.entries()){
  const paint=[m.violet,m.teal,m.coral][i],pad=[m.lilac,m.water,m.gold][i]
  for(let j=1;j<pts.length;j++)k.rod(pts[j-1],pts[j],.035,paint,p)
  for(const [j,pos] of pts.entries()){
   const end=j===0||j===pts.length-1
   if(end){
    const g=k.group(pos,p)
    disk(k,g,.116,.089,paint,0,0,0)
    disk(k,g,.072,.044,pad,0,0,.054)
   }else k.ball(.035,paint,pos,p)
  }
 }
}

// A floating diagnostic robot and its recessed docking ring.
function companion(k,base){
 const m=colours()
 const port=k.group([1.625,.227,.146],base)
 k.cyl(.428,.488,.125,m.navy,[0,0,0],port)
 k.cyl(.363,.364,.063,m.violet,[0,.079,0],port)
 k.ring(.304,.032,m.ice,[0,.116,0],port)
 k.ring(.173,.024,m.water,[0,.116,0],port)
 const p=k.group([1.648,-.546,.828])
 p.rotation.set(-.058,-.344,.096)
 const body=k.group([0,-.293,0],p)
 k.soft([.629,.482,.577],m.violet,[0,0,0],body,.181)
 k.soft([.547,.342,.204],m.ivory,[0,.002,.223],body,.097)
 k.soft([.334,.139,.032],m.navy,[0,.006,.321],body,.014)
 for(const j of [-1,0,1])k.soft([.059,.071,.022],j?m.water:m.lemon,[.089*j,.008,.346],body,.011)
 k.cyl(.169,.223,.12,m.navy,[0,-.242,0],body)
 k.cyl(.147,.167,.041,m.ice,[0,-.313,0],body)
 k.soft([1.012,.714,.779],m.ivory,[0,.219,0],p,.289)
 k.soft([.904,.524,.261],m.violet,[0,.22,.262],p,.124)
 k.soft([.826,.447,.254],m.black,[0,.224,.294],p,.124)
 for(const side of [-1,1]){
  k.soft([.087,.176,.043],m.ice,[side*.166,.243,.426],p,.021)
  k.soft([.083,.034,.024],m.pink,[side*.274,.149,.43],p,.012)
  const ear=k.group([side*.478,.21,0],p);ear.rotation.y=side*PI/2
  disk(k,ear,.22,.128,m.violet,0,0,0)
  disk(k,ear,.163,.052,m.lilac,0,0,.071)
  disk(k,ear,.129,.073,m.navy,0,0,.086)
  disk(k,ear,.088,.068,m.gold,0,0,.107)
  const arm=k.group([side*.262,-.207,0],p)
  arm.rotation.z=side>0?.687:-1.965
  k.ball(.108,m.navy,[0,0,0],arm)
  k.soft([.215,.334,.236],m.white,[0,-.159,0],arm,.102)
  k.ball(.107,m.water,[0,-.301,.012],arm)
 }
 k.tube([[-.059,.204,.421],[0,.18,.421],[.059,.204,.421]],.012,m.ice,p)
 k.rod([0,.48,-.026],[0,.744,-.026],.028,m.navy,p)
 k.ball(.092,m.coral,[0,.754,-.026],p)
 k.ball(.033,m.white,[-.032,.785,.039],p)
 spark(k,p,[.808,.404,0],.121,m.gold,.083)
}


function aroundEarth(k,parent){
 const m=colours()
 const p=k.group([1.718,-.808,.502],parent)
 p.rotation.set(.161,-.153,-.558)
 const tube=(rt,rb,h,paint,y)=>k.cyl(rt,rb,h,paint,[0,y,0],p)
 const body=[0,.112,.183,.228,.241,.244,.228,.181,.096,0]
 const points=body.map((r,i)=>new T.Vector2(r,-.48+.117*i))
 k.mesh(new T.LatheGeometry(points,72),m.ivory,[0,0,0],p)
 const nose=[new T.Vector2(.205,.314),new T.Vector2(.176,.391),new T.Vector2(.115,.483),new T.Vector2(.033,.589),new T.Vector2(0,.601)]
 k.mesh(new T.LatheGeometry(nose,72),m.coral,[0,0,0],p)
 tube(.216,.223,.045,m.honey,.304)
 tube(.214,.175,.119,m.violet,-.251)
 tube(.194,.191,.043,m.gold,-.327)
 tube(.138,.177,.117,m.navy,-.402)
 tube(.177,.187,.052,m.steel,-.467)
 for(const side of [-1,1]){
  const fin=k.group([side*.224,-.189,.001],p)
  fin.rotation.z=side*.498
  k.soft([.193,.446,.145],side>0?m.coral:m.violet,[0,0,0],fin,.071)
 }
 disk(k,p,.157,.081,m.blue,0,.079,.225)
 disk(k,p,.127,.035,m.ice,0,.079,.269)
 disk(k,p,.099,.037,m.navy,0,.079,.287)
 k.ball(.037,m.white,[-.036,.123,.305],p)
 const plume=(r,y,h,paint,z)=>{
  const o=k.ball(r,paint,[0,y,z],p);o.scale.y=h/r
 }
 plume(.122,-.655,.26,m.honey,0)
 plume(.079,-.598,.191,m.lemon,.082)
 for(const [x,y,z,r,c,t] of [
  [-1.481,1.012,.039,.164,m.gold,.139],[-1.899,.692,.149,.079,m.violet,.309],
  [2.305,-.201,.021,.118,m.violet,.17],[.619,-1.457,.15,.094,m.water,.087]
 ])spark(k,parent,[x,y,z],r,c,t)
 k.ball(.085,m.coral,[-1.711,.322,.144],parent)
 k.ball(.075,m.violet,[1.899,.049,-.02],parent)
}

// A small six-axis-style pick-and-place rig. A stepper, a cable run and a
// roller conveyor replace the first cover's board and gear silhouette.
function joint(k,p,m,a,b,w,c){
 const [x,y,z]=a,[X,Y,Z]=b
 const d=Math.hypot(X-x,Y-y)
 const link=k.group([(x+X)/2,(y+Y)/2,(z+Z)/2],p)
 link.rotation.z=Math.atan2(Y-y,X-x)-PI/2
 k.soft([w,d+.079,.424],c,[0,0,0],link,.186)
 k.soft([w*.669,d-.102,.199],m.ivory,[0,0,.158],link,.096)
 k.soft([w*.442,d-.628,.038],m.navy,[0,0,.254],link,.019)
 k.soft([w*.263,d-.737,.039],c,[0,0,.273],link,.019)
 if(d>1.46){
  for(const j of [-1,0,1])k.soft([w*.319,.047,.018],m.ice,[0,j*.097,.296],link,.008)
 }
}
function drum(k,p,m,pos,r,c){
 const g=k.group(pos,p)
 const put=(f,d,t,z)=>disk(k,g,r*f,d,t,0,0,z)
 put(1,.683,c,.027)
 put(.879,.079,m.navy,.382)
 put(.774,.139,m.steel,.436)
 put(.664,.097,m.ivory,.499)
 put(.512,.119,c,.542)
 put(.312,.069,m.navy,.6)
 put(.193,.073,m.ice,.611)
 times(6,i=>{
  const [x,y]=polar(.764*r,tau*i/6)
  screw(k,g,m.steel,m.navy,x,y,.513,.029)
 })
}
function blocks(k,p,m,position,c){
 const cube=k.group(position,p)
 cube.rotation.y=-.176
 k.soft([.527,.511,.526],c,[0,0,0],cube,.083)
 k.soft([.382,.355,.044],m.ivory,[0,0,.248],cube,.022)
 k.soft([.26,.23,.019],c,[0,.002,.273],cube,.009)
 disk(k,cube,.078,.044,m.white,0,0,.297)
 k.cyl(.115,.115,.069,c,[0,.277,0],cube)
 return cube
}
function conveyor(k,p,m){
 const frame=k.group([.814,-1.243,.16],p)
 frame.rotation.y=-.163
 for(const side of [-1,1]){
  k.soft([3.207,.341,.194],m.navy,[0,0,side*.617],frame,.081)
  k.soft([3.034,.183,.096],m.blue,[0,.022,side*.688],frame,.041)
  times(11,i=>disk(k,frame,.048,.033,i%2?m.steel:m.ice,(i-5)*.27,.024,side*.739))
  for(const dir of [-1,1]){
   k.soft([.285,.576,.27],m.violet,[dir*1.284,-.295,side*.51],frame,.066)
   k.soft([.498,.115,.406],m.navy,[dir*1.284,-.571,side*.51],frame,.055)
   k.soft([.311,.058,.27],m.lilac,[dir*1.284,-.406,side*.554],frame,.028)
  }
 }
 times(13,i=>{
  const x=(i-6)*.244
  disk(k,frame,.118,1.105,i%2?m.violet:m.lilac,x,.127,0)
  disk(k,frame,.119,.158,m.steel,x,.127,.426)
  disk(k,frame,.119,.158,m.steel,x,.127,-.426)
 })
 blocks(k,frame,m,[-1.052,.491,.038],m.water)
 blocks(k,frame,m,[1.011,.491,.038],m.gold)
}

export function engineeringAlt(k){
 const m=colours(),rig=k.group()
 rig.rotation.set(.109,-.267,.019)
 const stand=k.group([-1.501,-1.641,-.017],rig)
 stand.rotation.y=.263
 k.soft([1.663,.351,1.433],m.navy,[0,0,0],stand,.166)
 k.soft([1.54,.134,1.34],m.violet,[0,.185,0],stand,.067)
 k.soft([1.063,.292,.138],m.teal,[0,.006,.701],stand,.063)
 for(const j of [-1,0,1])k.soft([.179,.106,.066],j<0?m.water:j?m.pink:m.lemon,[j*.221,0,.772],stand,.033)
 k.cyl(.54,.642,.23,m.steel,[0,.274,0],stand)
 k.cyl(.484,.535,.314,m.blue,[0,.418,0],stand)
 k.cyl(.493,.509,.077,m.ice,[0,.548,0],stand)
 k.soft([.824,.691,.756],m.gold,[0,.762,0],stand,.158)
 const a=[-1.503,-.822,0],b=[-1.901,.921,0],c=[.183,1.426,0],d=[.816,.832,0]
 const hose=[[-1.812,-.92,-.12],[-2.27,-.429,-.194],[-2.5,.534,-.173],[-2.334,1.409,-.164],
           [-1.293,1.722,-.168],[-.15,1.833,-.179],[.523,1.572,-.213],[.985,.829,-.152]]
 k.tube(hose,.082,m.navy,rig)
 k.tube(hose.map(([x,y,z])=>[x,y+.072,z+.061]),.039,m.water,rig)
 joint(k,rig,m,a,b,.639,m.gold)
 joint(k,rig,m,b,c,.592,m.blue)
 joint(k,rig,m,c,d,.435,m.gold)
 drum(k,rig,m,a,.483,m.blue)
 drum(k,rig,m,b,.453,m.violet)
 drum(k,rig,m,c,.401,m.honey)
 drum(k,rig,m,d,.282,m.violet)
 const hand=k.group([.816,.499,.063],rig)
 k.cyl(.196,.211,.382,m.steel,[0,.037,0],hand)
 k.soft([.823,.243,.409],m.navy,[0,-.151,0],hand,.098)
 k.soft([.411,.167,.074],m.teal,[0,-.137,.189],hand,.034)
 for(const i of [-1,1]){
  k.soft([.082,.079,.046],m.ice,[i*.083,-.139,.222],hand,.022)
  const finger=k.group([i*.356,-.296,0],hand)
  k.soft([.149,.455,.263],m.gold,[0,-.134,0],finger,.059)
  k.soft([.116,.269,.291],m.navy,[-i*.027,-.26,0],finger,.052)
  disk(k,finger,.093,.077,m.violet,0,.062,.139)
  disk(k,finger,.046,.063,m.white,0,.062,.171)
 }
 blocks(k,rig,m,[.816,-.071,.061],m.coral)
 conveyor(k,rig,m)
 spark(k,rig,[1.749,.686,-.014],.224,m.gold,-.145)
 spark(k,rig,[2.115,.974,-.077],.108,m.violet,.126)
 spark(k,rig,[-.588,.189,.159],.155,m.water,.156)
}


function gasGiant(k,p,m){
 const system=k.group([1.654,.787,-.422],p)
 system.rotation.set(.31,0,.372,'ZXY')
 const globe=new T.SphereGeometry(1.001,144,120)
 const pos=globe.attributes.position,colors=[]
 const bands=[[-1,'#f5625d'],[-.806,'#fb5a49'],[-.729,'#ffac3e'],[-.637,'#f25557'],
  [-.501,'#fd7950'],[-.419,'#ffc73e'],[-.354,'#ffe990'],[-.288,'#ff822e'],
  [-.14,'#fb4e47'],[-.076,'#ff8127'],[.069,'#ffb72e'],[.114,'#ffd46b'],
  [.229,'#ff7b29'],[.278,'#f85747'],[.419,'#ff9d2f'],[.537,'#ffbe40'],
  [.588,'#ffe4a2'],[.671,'#ffad34'],[.766,'#ff7141'],[.913,'#ff5756'],[1,'#fea982']]
 const tint=new T.Color()
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),h=clamp(.5+.499*y+.014*cos(5*x+4*y)*cos(2*z-5*y))*2-1
  let j=1
  while(j<bands.length-1&&h>bands[j][0])j++
  const t=(h-bands[j-1][0])/(bands[j][0]-bands[j-1][0])
  tint.set(bands[j-1][1]).lerp(col(bands[j][1]),clamp(1.42*t-.214))
  colors.push(tint.r,tint.g,tint.b)
 }
 globe.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const paint=enamel('#ffffff',.117,.382,.136)
 paint.vertexColors=true
 k.mesh(globe,paint,[0,0,0],system)
 for(const [ri,ro,c] of [[1.137,1.198,m.water],[1.216,1.476,m.violet],[1.493,1.561,m.lilac],[1.613,1.681,m.honey],[1.708,1.729,m.gold]]){
  const ring=k.mesh(new T.RingGeometry(ri,ro,160),c,[0,0,0],system)
  ring.rotation.x=-PI/2
  k.ring(ro,.013,c,[0,0,0],system)
 }
 const moon=k.group([1.418,.938,.092],system)
 k.ball(.239,m.violet,[0,0,0],moon)
 for(const [x,y,r] of [[-.067,.078,.079],[.112,.055,.044],[.033,-.093,.061]]){
  const crater=k.group([x,y,sqrt(.239*.239-x*x-y*y)],moon)
  crater.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...crater.position.toArray()).normalize())
  disk(k,crater,r,.024,m.lilac,0,0,-.007)
  rim(k,crater,r,.012,m.violet)
 }
}
function telescope(k,p,m){
 const mount=k.group([-1.314,-.243,.529],p)
 for(let i=0;i<3;i++){
  const t=tau*i/3+PI*.5
  const u=cos(t),v=sin(t),pt=(r,y)=>[u*r,y,v*r]
  k.rod(pt(.18,-.125),pt(.62,-1.177),.076,m.steel,mount)
  k.rod(pt(.18,-.125),pt(.463,-.803),.124,i===1?m.gold:m.blue,mount)
  k.rod(pt(.452,-.787),pt(.485,-.851),.133,m.gold,mount)
  k.rod(pt(.618,-1.17),pt(.655,-1.258),.128,m.navy,mount)
  k.rod(pt(.421,-.685),[0,-.736,0],.048,m.navy,mount)
 }
 k.cyl(.281,.407,.221,m.violet,[0,-.101,0],mount)
 k.cyl(.309,.309,.123,m.ice,[0,.043,0],mount)
 k.cyl(.302,.288,.286,m.navy,[0,.188,0],mount)
 k.soft([.731,.477,.644],m.gold,[0,.313,0],mount,.151)
 // Local z is the optical axis. The finder and its two saddles are parallel.
 const p1=k.group([0,.657,0],mount)
 p1.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(.884,.528,.563).normalize())
 const put=(r,h,c,z)=>disk(k,p1,r,h,c,0,0,z)
 put(.448,1.848,m.blue,0)
 put(.489,.343,m.violet,-.719)
 put(.482,.078,m.gold,-.473)
 put(.438,.331,m.white,-.989)
 put(.277,.228,m.navy,-1.187)
 put(.203,.347,m.steel,-1.414)
 put(.235,.156,m.violet,-1.62)
 put(.169,.081,m.navy,-1.723)
 put(.471,.864,m.ivory,.412)
 put(.505,.153,m.water,.754)
 put(.573,.272,m.gold,.935)
 put(.548,.071,m.honey,1.096)
 put(.473,.047,m.navy,1.136)
 put(.427,.039,m.water,1.159)
 put(.367,.045,m.glass,1.186)
 k.ball(.356,m.glass,[0,0,1.199],p1).scale.z=.284
 k.ball(.104,m.ice,[-.106,.156,1.285],p1).scale.set(.867,.467,.221)
 k.ball(.041,m.white,[.06,.191,1.282],p1)
 for(const x of [-.404,.259])k.rod([0,.379,x],[0,.661,x],.064,m.steel,p1)
 disk(k,p1,.108,.983,m.violet,0,.657,-.048)
 disk(k,p1,.131,.147,m.gold,0,.657,.426)
 disk(k,p1,.082,.045,m.ice,0,.657,.499)
 disk(k,p1,.127,.124,m.navy,0,.657,-.482)
 // Pivot and focus wheel face the viewer.
 const control=k.group([0,.378,.403],mount)
 for(const [r,h,c,z] of [[.26,.216,m.violet,0],[.184,.091,m.white,.148],[.108,.123,m.navy,.201],[.064,.058,m.water,.285]])disk(k,control,r,h,c,0,0,z)
}
function meadow(k,p,m){
 const stage=k.group([-.184,-1.596,.141],p)
 for(const [r,dy,c] of [[1.86,-.181,m.navy],[1.94,-.106,m.blue],[1.938,-.032,m.water],[1.874,.033,m.teal]]){
  const lip=k.cyl(r,r*.974,.109,c,[0,dy,0],stage)
  lip.scale.set(1.301,1,.653)
 }
 const hill=(x,y,z,size,c)=>k.ball(size,c,[x,y,z],stage).scale.set(1.3,.693,.736)
 hill(.891,.139,-.148,.588,m.water)
 hill(1.505,.188,.254,.392,m.teal)
 hill(1.798,.121,.198,.286,m.water)
 const cone=(top,bottom,h,c,pos,g)=>{
  const geo=new T.CylinderGeometry(top,bottom,h,8)
  geo.rotateY(.196)
  return k.mesh(geo,c,pos,g)
 }
 for(const [x,z,r,h] of [[.348,-.388,.603,.887],[.91,-.53,.761,1.266],[1.57,-.43,.572,.739]]){
  const group=k.group([x,.054,z],stage)
  cone(0,r,h,m.violet,[0,h/2,0],group)
  cone(.004,.395*r,.408*h,m.white,[0,h*.822,0],group)
 }
 for(const [x,z,v] of [[-.413,.216,.733],[.136,.437,1],[.518,.726,.813],[1.08,.829,.615],[1.734,.407,.759],[-1.951,-.181,.676]]){
  const plant=k.group([x,.08,z],stage);plant.scale.setScalar(v)
  k.cyl(.065,.069,.37,m.honey,[0,.117,0],plant)
  cone(.011,.229,.452,m.teal,[0,.437,0],plant)
  cone(.011,.204,.43,m.water,[0,.602,0],plant)
 }
 for(const [x,z,r,c] of [[-.149,1.132,.077,m.coral],[-.348,1.018,.101,m.gold],[.795,1.022,.081,m.gold],[1.247,.741,.065,m.lilac]]){
  k.ball(r,c,[x,.14,z],stage)
 }
}
export function earthAlt(k){
 const m=colours(),scene=k.group()
 gasGiant(k,scene,m)
 telescope(k,scene,m)
 meadow(k,scene,m)
 for(const [x,y,z,r,c,t] of [
  [-2.296,1.289,-.067,.183,m.gold,-.193],[-1.869,1.591,0,.079,m.water,.182],
  [1.796,-.503,.071,.14,m.coral,.201],[2.108,-.709,.091,.076,m.violet,-.216]
 ])spark(k,scene,[x,y,z],r,c,t)
}

