import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {scienceFx} from './science-models.js'
import {rootParts,earParts,ionNames,isoNames,pressureAt,diversityIndex} from './life.js'
import {round,equal} from './courses.js'
import {measure,trace} from './lesson-trace.js'
import {studyPart} from './study-part.js'

const {batch,specks,luminous,shell,beacon}=scienceFx
const {PI,cos,sin,sqrt}=Math,tau=2*PI
const arc=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(n?i/n:0))
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const from=a=>new T.Vector3(...a)
const mint='#05b892',gold='#ff9123',coral='#ed3e43',cyan='#037ccc',ink='#223d45',ivory='#fff0ce',lime='#93db22'
function part(node,name,note){
 node.userData.assembly={name,note}
 return node
}
function egg(k,pos,size,material,parent){
 const o=k.ball(1,material,pos,parent)
 o.scale.set(...size);return o
}
function hoop(k,pos,r,c=gold,parent=k.root){
 const hoop=k.ring(r,.029,luminous(k,c,.22),pos,parent)
 hoop.userData.helper=true
 hoop.rotation.x=0
 k.tick(t=>hoop.scale.setScalar(1+.047*sin(tau*2*t)))
 return hoop
}
function pulse(k,path,color,r=.056){
 const marker=beacon(k,path[0],color,k.root,r)
 marker.userData.helper=true
 const curve=new T.CatmullRomCurve3(path.map(from))
 k.tick(t=>curve.getPointAt(t,marker.position))
 return marker
}
function outline(k,points,c,r=.023,parent=k.root){
 const o=k.tube(points,r*1.45,ink,parent)
 const line=k.tube(points.map(([x,y,z])=>[x,y,z+r*.62]),r,k.basic(c),parent)
 return [o,line]
}
// Parametric, closed bean sections. At d=0 the two inner edges meet.
function stomata(k,[d],s){
 k.view([.16,-.14,.52,.05][s],[.34,.14,.43,.09][s],.99)
 const gap=.178*d
 // Fill the changing outline of both guard cells. There is only one pore,
 // including when the two inner walls touch at the closed setting.
 const cells=[],walls=[k.mat('#5dbb77',.79,.08,.39),k.mat('#69c489',.77,.08,.4)]
 const skin=part(k.group(),'周围的表皮细胞','顺着浅绿色表皮上的细线看，普通表皮细胞围在两枚保卫细胞外侧。调节开度时，要找两枚保卫细胞之间张开的孔隙。')
 const boundary=(col,u)=>col===0?(1.21+.081*d)*Math.max(0,1-u*u)**.58+.019:col===1?2+.12*sin(9*u):2.862
 // Keep a separate mesh for transparent sorting, but share each matching
 // extrusion and its reflected counterpart within this build.
 const halves=[],speck=new T.SphereGeometry(1,8,6)
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const line=(col,t,inset=0)=>{
   const u=2*(i+.008+.984*t)/5-1
   return new T.Vector2(side*(boundary(col,u)+inset),1.53*u)
  }
  for(const col of [0,1]){
    if(side<0){
     const points=[...arc(16,t=>line(col,t,.005)),...arc(16,t=>line(col+1,1-t,-.005))]
     const geo=new T.ExtrudeGeometry(new T.Shape(points),{depth:.482,bevelEnabled:false})
     geo.deleteAttribute('uv')
     halves.push(geo)
    }
    k.mesh(halves[2*i+col],walls[(i+col)%2],[0,0,-.497],skin).scale.x=-side
   const center=line(col,.5).lerp(line(col+1,.5),.5)
   cells.push([[center.x,center.y,-.211],[.118,.096,.079]])
  }
 }
 // Single shared seams on both faces. Neighbouring transparent cells
 // stop just short of each other instead of drawing coincident walls.
 const seam=k.mat('#31825d'),crossbars=[],surfaces=[]
 for(const side of [-1,1])for(const z of [-.011,-.501]){
  surfaces.push([[0,0,z],1,[0,side<0?PI:0,0]])
  for(let i=0;i<=5;i++){
   const u=2*i/5-1,x=boundary(0,u)
   crossbars.push([[side*(x+2.862)/2,1.53*u,z],[.009,2.862-x,.009],[0,0,PI/2]])
  }
 }
 batch(k,new T.CylinderGeometry(1,1,1,8),seam,crossbars,skin)
 for(let col=0;col<3;col++){
  const path=arc(64,t=>new T.Vector3(boundary(col,2*t-1),1.53*(2*t-1),0))
  batch(k,new T.TubeGeometry(new T.CatmullRomCurve3(path),80,.009,7),seam,surfaces,skin)
 }
 for(const y of [-1.718,1.718])for(let x=-3;x<=3;x++)k.soft([.811,.384,.482],walls[Math.abs(x)%2],[x*.816,y,-.256],skin,.01)
 part(batch(k,speck,k.mat('#497849',.72),cells,skin),'表皮细胞核','深绿色小点标出周围表皮细胞的细胞核。对照两枚保卫细胞，观察开度改变时哪些细胞核会随之移动。')
 const mat=shell('#19c04d',.72,1.22);mat.side=T.DoubleSide
 const chloroplast=luminous(k,'#3ca432'),core=luminous(k,'#b1e737',.18)
 const edge=arc(48,t=>[gap*(1-(t*2-1)**2)**.58,(t*2-1)*1.526,0])
 const innerWall=new T.TubeGeometry(new T.CatmullRomCurve3(edge.map(from)),edge.length*2,.021,10)
 const margins=[],nuclei=[],chloroplasts=[]
 k.tick(t=>mat.uniforms.power.value=1.16+.16*sin(tau*t))
 for(const side of [-1,1]){
  const pos=[],tri=[],n=42,m=26
  // Both poles and the closing meridian share their actual vertices.
  // This also gives the translucent shell a continuous lighting normal.
  const index=(i,j)=>i===0?0:i===n?1+(n-1)*m:1+(i-1)*m+j%m
  for(let i=0;i<=n;i++)for(let j=0;j<m;j++){
   const u=2*i/n-1,a=tau*j/m,w=(1-u*u)**.58
   const inner=gap*w,thickness=(1.21-.097*d)*w
   if(!j||i>0&&i<n)pos.push(side*(inner+thickness*.5*(1+cos(a))),1.53*u,.45*w*sin(a))
   if(i){
    const lo=index(i-1,j),nextLo=index(i-1,j+1),hi=index(i,j),nextHi=index(i,j+1)
    if(i>1)tri.push(lo,side<0?nextLo:nextHi,side<0?nextHi:nextLo)
    if(i<n)tri.push(lo,side<0?nextHi:hi,side<0?hi:nextHi)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(tri);geo.computeVertexNormals()
  const guard=k.mesh(geo,mat)
  const points=[],half=.605-.0485*d,center=gap+half
  guard.name='guard'
  guard.userData.assembly={name:(side===-1?'左':'右')+'侧保卫细胞',note:'两枚弯曲的保卫细胞围成气孔。拖动其中一侧，观察两侧形状怎样一起改变。开度档位只表示孔隙大小，不能直接读出蒸腾速率。'}
  if(!d||s<2)trace(k,t=>{
   const u=1.88*t-.94,w=(1-u*u)**.58
   return [side*(gap+(s===0?.605-.0485*d:.03))*w,1.53*u,.574]
  },{color:lime})
  k.dragXY?.(guard,x=>({0:clamp(Math.round((Math.abs(x)-.605)/.1295),0,4)}))
  for(let j=0;j<12;j++){
   const u=(j-5.5)/7.85,w=(1-u*u)**.58
   // Follow the tangent of the cell and its decreasing cross section.
   // Route the central chloroplasts over the nucleus, clear of its shell.
   const x=center+half*.36*cos(j*3.4)
   const tilt=Math.atan(side*1.16*x*u*(1-u*u)**(-.42)/1.53)
   const z=Math.abs(u)<.25?.241:.164*sin(j*2.3)
   points.push([[side*w*x,1.53*u,z*w],[.095*w,.11,.078*w],[0,0,tilt]])
  }
  if(d||side===1){
   const margin=k.mesh(innerWall,'#136b41',[0,0,0],guard)
   margin.scale.x=side
   margins.push(margin)
  }
  const nucleus=egg(k,[side*center,0,-.11],[.208,.28,.194],core,guard)
  nuclei.push(nucleus)
  chloroplasts.push(batch(k,speck,chloroplast,points,guard))
  k.dragXY?.(nucleus,x=>({0:clamp(Math.round((Math.abs(x)-.605)/.1295),0,4)}))
  const slot=gap+.605-.0485*d
  if(side===-1)k.label('保卫细胞',[side*slot,0,.364],lime)
 }
 studyPart(margins,'孔隙边缘','深绿色细线标出两侧内壁。调到第 0 档时两边合成一条线，气孔闭合。逐档调大，观察中段的通道怎样变宽。')
 studyPart(nuclei,'保卫细胞核','每枚保卫细胞中较大的黄绿色椭球代表细胞核。开度增大时两个核随细胞分开，核间距离还包含细胞本身的一部分宽度。')
 studyPart(chloroplasts,'保卫细胞叶绿体','两排小绿点表示保卫细胞内的叶绿体。调小开度，两排小点随细胞靠近，中间可供气体扩散的孔隙也随之变窄。')
 k.label(d?'孔隙 · 第 '+d+' 档':'已闭合',[0,0,.034],gold)
 if(d>0&&s>=2){
  for(const [dir,c] of [[1,cyan],[-1,gold]]){
   const a=[0,-dir*.57,-dir*1.18],b=[0,-dir*.57,dir*1.18]
   part(k.arrow(a,b,c,.039),dir===1?'水蒸气逸出':'二氧化碳进入',dir===1?
    '外界空气较干时，水蒸气可沿蓝色箭头向外扩散。其他条件相同，孔隙变窄会减少这条通道的失水，箭头长短不表示失水量。':
    '叶片净吸收二氧化碳时，橙色箭头指向叶片内部。开度调小，二氧化碳进入会受限，不能按箭头长度推算进入量。')
   pulse(k,[a,[0,-dir*.57,0],b],c)
   k.label(dir===1?'水蒸气逸出':'二氧化碳进入',b,c)
  }
 }
}
function root(k,[n],s){
 k.view([.3,-.29,.22,.18][s],[.12,.22,.14,.21][s],1)
 const colors=['#ffac35','#aa5dcb','#0ab79e','#5cba38']
 const sections=[[-1.99,-1.41],[-1.41,-.7],[-.7,.42],[.42,1.98]]
 const stem=k.group([-.13,0,0])
 // The sides follow two radial planes. Rectangular blocks intersect on
 // the inside of a ring but leave wide openings around its outside.
 const cell=new T.BoxGeometry(1,1,1,4,1,1),vertices=cell.attributes.position
 for(let i=0;i<vertices.count;i++){
  const a=vertices.getX(i)*(tau/14-.012),r=.542+.12*vertices.getZ(i)
  vertices.setX(i,r*sin(a));vertices.setZ(i,r*cos(a)-.542)
 }
 cell.computeVertexNormals()
 const notes=[
  '从根尖向上数，尖端像帽子一样的部分是第一区。它覆盖在分生区前面，幼根向前生长时能保护后面正在分裂的细胞。',
  '紧挨根冠的第二区有许多紧密排列的小细胞。这些细胞能分裂，使细胞数目增加。再往上看，细胞的长短也发生了变化。',
  '沿根的长轴比较第二区和第三区。第三区的细胞明显更长，许多细胞沿同一方向伸长，推动幼根伸长。',
  '从根尖数到第四区，能看到许多表皮细胞向外伸出根毛。合拢后沿根毛找到它们在表皮上的起点，这些突起扩大了吸收面积。'
 ]
 const boundaries=[],interior=[]
 for(const [j,[bottom,top]] of sections.entries()){
  const section=part(k.group([0,0,0],stem),rootParts[j],notes[j])
  const m=luminous(k,colors[j],n===j+1?.39:.12,.11)
  if(j===0){
   const path=arc(18,t=>new T.Vector2(.595*sin(t*PI/2),bottom+(top-bottom)*t))
   const cap=k.mesh(new T.LatheGeometry(path,48),m,[0,0,0],section)
   cap.material.side=T.DoubleSide
   // A cut face keeps the root cap closed when viewed on its own.
   k.mesh(new T.CircleGeometry(.595,48),m,[0,top-.001,0],section).rotation.x=-PI/2
   const cells=[]
   for(let i=1;i<5;i++){
    const u=i/5,r=.588*sin(u*PI/2)
    for(let w=0;w<12;w++)cells.push([[r*cos(w*tau/12),bottom+.58*u,r*sin(w*tau/12)],[.064,.045,.064]])
   }
   part(specks(k,cells,k.mat('#ffcc76'),section),'根冠表层细胞','浅黄色小颗粒表示根冠表面的细胞。转到背面看，它们也沿弧面排列，和根冠的其他细胞一起保护后面的分生区。')
  }else{
   const rows=[0,5,2,3][j],cells=[]
   for(let l=0;l<rows;l++)for(let i=0;i<14;i++){
    const a=tau*i/14,h=(top-bottom)/rows
    cells.push([[.542*sin(a),bottom+(l+.5)*h,.542*cos(a)],[1,h-.016,1],[0,a,0]])
   }
   batch(k,cell,m,cells,section)
   interior.push(k.cyl(.486,.486,top-bottom-.002,ink,[0,(top+bottom)/2,0],section))
   boundaries.push(k.ring(.586,.021,k.basic(ivory),[0,bottom,0],section))
  }
  if(j===3){
   const ends=[],bases=[],extensions=[]
   for(let row=0;row<3;row++){
    const hairs=[]
    const path=new T.CatmullRomCurve3(arc(8,t=>new T.Vector3(0,.112*sin(t*PI*1.74+row)*t+.148*t,t)))
    for(let i=0;i<10;i++){
     // The narrow end of each hair starts inside a single epidermal cell.
     const a=(Math.floor(i*1.4)+row*3)*tau/14,y=bottom+.52*(row+.5)+.128*sin(i*4.8)
     const length=.8+.32*(sin(13*(10*row+i))+1)
     const point=(r,h)=>[r*sin(a),y+h,r*cos(a)]
     hairs.push([point(.579,0),[1,1,length],[0,a,0]])
     bases.push([point(.597,0),[.054,.048,.054]])
     // The tube stretches along local z, including its sloping end rim.
     ends.push([point(.579+length,path.points.at(-1).y),[.028,.028,.028*length],[0,a,0]])
    }
    extensions.push(batch(k,new T.TubeGeometry(path,16,.024,8),m,hairs,section))
   }
   extensions.push(specks(k,[...bases,...ends],m,section))
   studyPart(extensions,'根毛','一根细毛是一个表皮细胞向外伸出的部分。许多根毛增大了吸收水和无机盐的表面积。合拢后点选根毛，观察选中了第几区。')
  }
  k.bind?.(section,0,j+1)
  k.label((j+1)+' '+rootParts[j],[j%2?.56:-.56,(bottom+top)/2,.33],n===j+1?gold:colors[j],stem)
  if(j+1===n){
   const highlight=luminous(k,'#ff7915',.27)
   // Leave the hair-bearing meridians clear over the entire vertical sweep.
   const ring=j===3?batch(k,new T.TorusGeometry(.682,.038,8,8,tau/14-.224),highlight,
    Array.from({length:14},(_,i)=>[[0,0,0],1,[-PI/2,0,PI/2+.112+i*tau/14]]),stem)
    :k.ring(.682,.038,highlight,[0,0,0],stem)
   ring.userData.helper=true
   k.tick(t=>ring.position.y=bottom+.06+(top-bottom-.12)*(.5-.5*cos(t*tau)))
  }
 }
 studyPart(boundaries,'分区标线','从尖端向上，每越过一道白色标线，区域编号就加一。三道标线方便在模型上区分四个区域，真实幼根的相邻区域是逐渐过渡的。')
 studyPart(interior,'幼根内部','深色圆柱表示表层细胞以内的部分，内部组织在这里省略。对照外层细胞的长短和根毛所在的位置，可以区分根尖的各个区域。')
}
function ear(k,[n],s){
 k.view([.16,-.14,.12,.015][s],[.26,.1,.17,.02][s],1.08)
 const stations=[[-2.54,.14,0],[-1.51,.185,0],[-.51,.58,0],[1.34,-.13,0],[2.76,-.716,0]]
 const tones=['#e8975a','#ee635b','#e2ac55','#02bba5','#e06624']
 const notes=['空气中的声波沿外耳道到达鼓膜。','气压变化使薄膜振动，振动传给听小骨。','锤骨、砧骨和镫骨依次传递振动。','螺旋形耳蜗内的毛细胞把机械刺激转换成电信号。','听神经把来自耳蜗的信息传向大脑。']
 const nodes=stations.map((pos,j)=>{
  const g=part(k.group(),earParts[j],notes[j])
  k.bind?.(g,0,j+1)
  return g
 })
 // Join the open canal to the oblique tympanic annulus, not a plane at
 // constant x. The longitudinal folds use the same surface as the wall.
 const tilt=.49,ct=cos(tilt),st=sin(tilt),rim=.492
 const canalPoint=(t,y,z)=>{
  const f=t*t*(3-2*t)
  return [-3.343+1.833*t+f*(rim*z*st-.012*ct),
   .14+.045*f+(.536-.044*t)*y,(.536*(1-f)+rim*ct*f)*z+f*.012*st]
 }
 const wall=shell('#d06646',.427,1.14)
 wall.side=T.DoubleSide
 const canalGeo=new T.CylinderGeometry(1,1,1,48,12,true)
 const skin=canalGeo.attributes.position
 for(let i=0;i<skin.count;i++)skin.setXYZ(i,...canalPoint(skin.getY(i)+.5,skin.getX(i),skin.getZ(i)))
 canalGeo.computeVertexNormals()
 k.mesh(canalGeo,wall,[0,0,0],nodes[0])
 k.ring(.536,.05,tones[0],[-3.343,.14,0],nodes[0]).rotation.set(0,PI/2,0)
 const canal=k.mat('#b75035',.42,.01,.47)
 for(let j=0;j<6;j++){
  const a=j*tau/6
  const line=arc(20,t=>{
   const phi=a+.038*sin(7*t+j)
   return canalPoint(t,cos(phi),sin(phi))
  })
  k.tube(line,.008,canal,nodes[0])
 }
 const membrane=k.group(stations[1],nodes[1])
 membrane.rotation.y=tilt
 const annulus=k.ring(rim,.023,ivory,[0,0,0],membrane)
 annulus.rotation.set(0,PI/2,0)
 part(annulus,'鼓膜边缘','浅色圆环标出鼓膜与外耳道相接的边缘。观察鼓膜振动时，模型中的边缘固定，中央来回移动。')
 // Scaling about the rim varies only the depth of this shallow cone.
 const drum=k.group([0,0,0],membrane),depth=.076
 const cone=new T.ConeGeometry(rim,depth,64,1,true).rotateZ(-PI/2).translate(depth/2,0,0)
 k.mesh(cone,k.mat(tones[1],.79),[0,0,0],drum)
 const spokes=new T.CylinderGeometry(.004,.007,Math.hypot(rim,depth),7)
 spokes.rotateZ(Math.atan2(depth,rim)).translate(depth/2-.003,rim/2,0)
 const radii=Array.from({length:16},(_,i)=>[[0,0,0],1,[tau*i/16,0,0]])
 batch(k,spokes,k.mat('#f4b573',1,.02,.51),radii,drum)
 const bones=k.group([0,0,0],nodes[2]),bone=k.mat('#eebf7b',1,.13,.26)
 const atDrum=d=>[stations[1][0]+ct*(depth+d),stations[1][1],-st*(depth+d)]
 // TubeGeometry samples by arc length. Narrow the open rings into their
 // seats and use the same curve parameter as the ridges on the spiral.
 function profile(tube,radius){
  const {position,normal,uv}=tube.geometry.attributes
  const {path,radialSegments,radius:r}=tube.geometry.parameters
  const p=new T.Vector3(),v=new T.Vector3()
  for(let i=0;i<position.count;i+=radialSegments+1){
   const delta=radius(path.getUtoTmapping(uv.getX(i)))-r
   for(let j=i;j<=i+radialSegments;j++){
    p.fromBufferAttribute(position,j).addScaledVector(v.fromBufferAttribute(normal,j),delta)
    position.setXYZ(j,p.x,p.y,p.z)
   }
  }
  tube.geometry.computeVertexNormals()
 }
 const handle=k.tube([atDrum(.061),[-1.345,.41,-.029],[-1.28,.53,0],[-1.17,.82,0]],.059,bone,bones)
 profile(handle,t=>.059-.022*Math.max(0,1-7*t))
 const tip=specks(k,[[atDrum(.051),[.055,.066,.062],[0,tilt,0]]],bone,bones)
 const malleusHead=k.ball(.162,bone,[-1.17,.82,0],bones)
 const knuckle=[-.42,.34,0]
 const incus=k.tube([[-1.076,.8,0],[-.825,.74,0],[-.67,.4,0],knuckle],.107,bone,bones)
 profile(incus,t=>.107-.058*Math.max(0,3*t-2))
 const incusBody=k.ball(.161,bone,[-.878,.71,0],bones)
 const neck=egg(k,[-1.265,.564,0],[.108,.188,.119],bone,bones)
 neck.rotation.z=-.295
 const limb=egg(k,[-.692,.439,0],[.143,.117,.109],bone,bones)
 limb.rotation.z=-.324
 studyPart([handle,tip,malleusHead,neck],'锤骨','锤骨的细柄连着鼓膜，圆头与砧骨相接。鼓膜振动时，锤骨把振动传给砧骨。')
 studyPart([incus,incusBody,limb],'砧骨','砧骨位于听小骨链的中间。沿着弯曲的骨突，从靠近锤骨的粗端找到连接镫骨的细端。')
 const stirrup=[specks(k,[[knuckle,.06]],bone,bones)]
 for(const v of [-1,1])stirrup.push(k.tube([knuckle,[-.283,.34+v*.119,v*.029],[-.151,.34+v*.137,v*.013],[-.07,.34+v*.131,0]],.039,bone,bones))
 // The stirrup's thin oval footplate seats inside the fixed window.
 const plate=k.cyl(.19,.19,.042,bone,[-.062,.34,0],bones)
 plate.rotation.z=-PI/2;plate.scale.z=.53
 studyPart([...stirrup,plate],'镫骨','镫骨的两条细腿连着一块椭圆形底板。砧骨带动镫骨时，底板在卵圆窗处来回运动。')
 const coil=arc(116,t=>{
  const r=1.052-.92*t,a=PI*.88-5*PI*t
  return [1.202+r*cos(a),-.048+r*sin(a),-.24+.72*t]
 })
 const cochlea=nodes[3]
 const socket=k.mesh(new T.TorusGeometry(.224,.026,8,40),k.mat('#94edbf'),[-.061,.34,0],cochlea)
 socket.rotation.y=PI/2;socket.scale.x=.61
 const lining=k.mat(tones[3])
 lining.side=T.DoubleSide
 const inlet=k.mesh(new T.CylinderGeometry(.224,.212,.119,40,1,true),lining,[-.0015,.34,0],cochlea)
 inlet.rotation.z=PI/2;inlet.scale.z=.61
 studyPart([socket,inlet],'卵圆窗','浅绿色椭圆环标出卵圆窗的位置。镫骨底板嵌在这里，振动时带动内耳液体运动。')
 const chamber=k.mesh(new T.SphereGeometry(1,24,12),tones[3],[.094,.34,-.012],cochlea)
 chamber.scale.set(.109,.235,.17)
 k.tube([[.079,.34,-.04],[.169,.33,-.14],coil[0]],.098,tones[3],cochlea)
 const spiral=k.tube(coil,.154,luminous(k,tones[3],.15,.18),cochlea)
 const front=t=>.144-.05*t**5
 profile(spiral,t=>front(t)+.01)
 const edge=coil.map(([x,y,z],i)=>[x,y,z+front(i/116)-.022*Math.max(0,1-Math.min(i,116-i)/3)])
 k.tube(edge,.024,'#94edbf',cochlea)
 batch(k,new T.SphereGeometry(1,16,10),spiral.material,[[coil[0],.165],[coil.at(-1),.112]],cochlea)
 const ridges=[]
 for(let i=1;i<114;i+=2){
  const [x,y,z]=coil[i]
  const p=from(coil[i+1]).sub(from(coil[i-1])).normalize()
  const v=new T.Vector3(-p.y,p.x,0).normalize()
  const r=front(i/116)
  ridges.push([[x+.61*r*v.x,y+.61*r*v.y,z+.85*r],[.014,.035,.026],[0,0,Math.atan2(v.y,v.x)-PI/2]])
 }
 specks(k,ridges,k.mat('#139579',1,.06,.323),cochlea)
 // Gather the nerve fibres behind the spiral rather than leaving their
 // proximal ends floating in space on a rear view.
 const bundle=[1.14,.15,-.37]
 k.tube([coil[93], [1.2,.15,.046],bundle],.082,tones[4],nodes[4])
 egg(k,bundle,[.109,.184,.119],tones[4],nodes[4])
 const nerve=[[1.14,.15,-.37],[1.97,-.07,-.52],[2.39,-.352,-.19],[3.31,-.799,0]]
 const tips=[]
 for(let j=-2;j<=2;j++){
  const strand=nerve.map(([x,y,z],i)=>[x,y+j*(i?.08:.068),z+j*.016])
  k.tube(strand,.029,luminous(k,tones[4]),nodes[4])
  tips.push([strand.at(-1),.033])
 }
 specks(k,tips,k.mat(tones[4]),nodes[4])
 for(let i=0;i<3;i++){
  const wave=k.ring(.27,.023,luminous(k,cyan),[-3,.14,0],nodes[0])
  wave.userData.helper=true
  wave.rotation.set(0,PI/2,0)
  k.tick(t=>{
   const u=((i+4*t)%3)/3,f=u*u*(3-2*u)
   wave.rotation.set(0,PI/2+tilt*f,0)
   wave.position.set(-3.32+1.714*u,.14+.045*f,0)
  })
 }
 k.tick(t=>{
  const v=.0207*sin(tau*6*t)
  drum.scale.x=1+v/depth
  bones.position.set(ct*v,0,-st*v)
 })
 if(s>=2)pulse(k,edge,mint,.069)
 if(s===3)pulse(k,nerve,gold)
 hoop(k,stations[n-1], [.63,.582,.555,1.276,.318][n-1])
 const picks=[...new Set([n-1,s,Math.min(4,s+1)])]
 if(picks.length===1)picks.push((s+1)%5)
 for(const j of picks)k.label((j+1)+' '+earParts[j],stations[j],j===n-1?gold:tones[j])
}
function elbow(k,[deg],s){
 const a=deg*PI/180,Y=-.73
 k.view([.18,.06,-.17,0][s],[.13,.08,.13,.04][s],1.07)
 const elbow=k.group([0,Y,0]),forearm=k.group([0,0,0],elbow)
 forearm.rotation.z=a
 forearm.name='forearm'
 part(forearm,'前臂骨','靠近肘部有弯钩的是尺骨，靠近腕部较宽的是桡骨。屈肘时，两根骨一起绕肘转动。')
 const bone=k.mat('#f0c68b',1,.08,.37),tendon=k.mat('#ffd49f',1,.13,.42)
 const humerus=part(k.group([0,0,0],elbow),'上臂骨','上臂保持不动。比较前臂转过的角度和两段骨之间的夹角。')
 k.rod([-2.58,0,0],[-.117,0,0],.147,bone,humerus)
 egg(k,[-2.56,0,0],[.239,.297,.233],bone,humerus)
 const joint=part(k.group([0,0,0],elbow),'肘关节','模型把肘看作铰链的转轴。以伸直为 0°，转过的角度和两段骨之间的夹角相加为 180°。')
 const cartilage=k.mat('#ffe9be',1,.04,.41),surfaces=[]
 // Keep the articular surfaces on the fixed hinge. The curved end of the
 // ulna and the rounded radial head sweep just outside them in separate planes.
 egg(k,[-.127,0,0],[.184,.157,.176],bone,humerus)
 part(k.rod([0,0,-.204],[0,0,.204],.159,ink,joint),'肘关节转轴','深色短轴标出模型里前臂转动的中心。拖动腕部时，短轴和上臂一起保持不动。')
 for(const z of [-.14,.14]){
  const surface=k.mesh(new T.CylinderGeometry(.189,.189,.119,32),cartilage,[0,0,z],joint)
  surface.rotation.x=PI/2
  surfaces.push(surface)
  const head=k.mesh(new T.SphereGeometry(1,20,12),bone,[0,0,z*1.39],humerus)
  head.scale.set(.166,.166,.051)
 }
 studyPart(surfaces,'肘关节面','两段浅色圆柱面简化表示上臂骨与尺骨、桡骨相接的关节面。屈伸时，两根前臂骨靠近肘部的一端沿这些面转动。')
 // Turn the hook into the shaft inside the wider proximal end. Both
 // tangents meet the next segment before its cut edge can show.
 const hinge=.257,ulnaZ=-.144,turn=.86
 const hook=arc(10,t=>new T.Vector3(hinge*sin(turn*t),-hinge*cos(turn*t),ulnaZ))
 const elbowEnd=hook.at(-1),shaftStart=new T.Vector3(.342,-.079,ulnaZ)
 const blend=new T.CubicBezierCurve3(elbowEnd,
  elbowEnd.clone().add(new T.Vector3(.076*cos(turn),.076*sin(turn),0)),
  new T.Vector3(.266,-.079,ulnaZ),shaftStart)
 k.tube([...hook,...blend.getPoints(7).slice(1)],.063,bone,forearm)
 k.rod([.305,-.079,ulnaZ],[2.27,-.062,-.135],.079,bone,forearm)
 k.rod([.279,.078,.142],[2.27,.076,.135],.078,bone,forearm)
 // Wider radius at the wrist and a broader ulna at the elbow.
 const ends=new T.SphereGeometry(1,16,10)
 batch(k,ends,bone,[
  [[0,-hinge,ulnaZ],[.071,.065,.079]],
  [[.305,-.079,ulnaZ],[.112,.098,.086]],
  [[.276,.078,.142],[.088,.109,.098]],
  [[.458,.134,.158],[.105,.084,.088]],
  [[2.26,-.062,-.135],[.138,.105,.091]],
  [[2.241,.076,.135],[.158,.149,.114]]
 ],forearm)
 const wrist=k.ball(.191,luminous(k,mint),[2.38,0,0],forearm)
 wrist.name='wrist'
 part(wrist,'腕部标记','绿球标出腕部位置。合拢后拖动它，观察腕部绕肘画出的弧线，肘到腕的距离保持不变。')
 const drag=(x,y)=>({0:clamp(Math.round(Math.atan2(Math.max(0,y-Y),x)*36/PI)*5,0,120)})
 k.dragXY?.(wrist,drag);k.dragXY?.(forearm,drag)
 // Re-use one meridian on the entire spindle, including the rear face.
 const meridian=arc(19,t=>new T.Vector3(.996*cos(.17+(PI-.34)*t),.996*sin(.17+(PI-.34)*t),0))
 const strand=new T.TubeGeometry(new T.CatmullRomCurve3(meridian),21,.015,5)
 const fibres=Array.from({length:12},(_,i)=>[[0,0,0],1,[tau*i/12,0,0]])
 const filament=k.basic('#ffddaf',.57)
 function muscle(start,end,r,c,type){
  const u=from(start),v=from(end)
  const assembly=part(k.group([0,0,0],elbow),type===1?'肱二头肌':'肱三头肌',type===1?'屈肌收缩，经肌腱牵拉前臂的桡骨。':'主动伸肘时，肱三头肌通过肌腱牵拉尺骨的鹰嘴。')
  const base=k.group(u.clone().lerp(v,.5),assembly)
  base.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),v.clone().sub(u).normalize())
  const body=egg(k,[0,0,0],[u.distanceTo(v)*.449,r,r*.74],luminous(k,c,.19,.13),base)
  batch(k,strand,filament,fibres,body)
  k.tick(t=>body.material.emissiveIntensity=(s===type?.16+.32*sin(tau*t)**2:.075))
  if(s===type)measure(k,[end,start].map(([x,y])=>[x,y,.55]),{parent:elbow})
  const sign=type===1?1:-1
  k.tube([[-2.551,.203*sign,.114*sign],start,u.clone().lerp(v,.21).toArray()],.052,tendon,assembly)
  const distal=k.rod(u.clone().lerp(v,.82),end,.054,tendon,assembly)
  return {base,distal}
 }
 const follow=p=>from(p).applyQuaternion(forearm.quaternion).toArray()
 const attachment=follow([.458,.161,.171]),bend=sin(a/2)
 const end=[-.66-.314*bend,.524+.166*bend,.18]
 const flexor=muscle([-2.407,.345,.179],end,.25+.115*bend,coral,1)
 const bendSeat=specks(k,[[end,.062]],tendon,flexor.base.parent)
 const pull=k.rod(end,attachment,.048,tendon,flexor.base.parent)
 studyPart([flexor.distal,bendSeat,pull],'肱二头肌腱','沿红色肌腹靠近肘部的一端，能看到肌腱跨过肘关节连到桡骨。肌肉收缩时，肌腱把拉力传给桡骨，帮助屈肘。')
 const exit=[-.46+.208*bend,-.47,-.157]
 const extensor=muscle([-2.412,-.361,-.169],exit,.282-.062*bend,cyan,2)
 const tail=[exit,[-.18,-.372,ulnaZ],[0,-.329,ulnaZ]]
 if(a)tail.push(...arc(Math.max(1,Math.ceil(a*10)),t=>[.329*sin(a*t),-.329*cos(a*t),ulnaZ]).slice(1))
 const wrapped=k.tube(tail,.042,tendon,extensor.base.parent)
 studyPart([extensor.distal,wrapped],'肱三头肌腱','这条肌腱绕过肘后方，连到尺骨弯钩状的鹰嘴。主动伸肘时，它把肱三头肌的拉力传给尺骨。')
 // Seat both open rims of the wrap. The broader insertion turns with the
 // olecranon while the bend at the muscle end stays on the upper arm.
 batch(k,ends,tendon,[
  [exit,.056],
  [follow([0,-hinge-.061,ulnaZ]),[.049,.061,.064],[0,0,a]]
 ],wrapped)
 const angles=part(k.group([0,0,0],elbow),'角度示意','橙色弧线表示从伸直位置转过的角度，最后一步的绿色弧线表示两段骨之间的夹角。')
 if(a>0){
  k.tube(arc(51,t=>[1.15*cos(a*t),1.15*sin(a*t),.31]),.019,luminous(k,gold),angles)
  for(let i=0;i<7;i++)k.rod([.196+i*.151,0,.303],[.277+i*.151,0,.303],.013,gold,angles)
 }
 if(s===3)k.tube(arc(51,t=>[.79*cos(a+(PI-a)*t),.79*sin(a+(PI-a)*t),.41]),.022,luminous(k,mint),angles)
 if(s===0)measure(k,[[-2.56,0,.57],[0,0,.57],[2.38*cos(a),2.38*sin(a),.57]],{parent:elbow})
 if(s===3)trace(k,t=>[.79*cos(a+(PI-a)*t),.79*sin(a+(PI-a)*t),.55],{parent:elbow,color:mint})
 k.label('肱二头肌',[0,.24,0],coral,flexor.base)
 k.label('肱三头肌',[0,-.24,0],cyan,extensor.base)
 k.label('腕部 · 可拖动',[0,0,0],mint,wrist)
 k.label('屈肘 '+deg+'°',[0,0,.25],gold,joint)
}

// Molecule and mass representations use separate staging conventions.
function mixture(k,[n],s){
 k.grounded=true
 k.view([.29,.08,-.17,.04][s],[.28,.095,.23,.08][s],1.08)
 const board=part(k.group(),'分子计数板','上、下两排各有五格，每格的一对原子代表一个分子。调节氮分子数，板上的分子总数始终为十，分类要看物质有几种。')
 k.soft([6.63,3.11,.54],k.mat('#1c424a',1,.51,.21),[0,0,-.53],board,.174)
 k.soft([6.54,3.02,.09],k.mat('#00595f',1,.37,.19),[0,0,-.215],board)
 const trays=[],backing=[],indicators=[]
 const atom=new T.SphereGeometry(.245,24,16),bezel=new T.TorusGeometry(.56,.016,8,56)
 for(let i=0;i<10;i++){
  const x=(i%5-2)*1.246,y=i<5?.663:-.663
  trays.push([[x,y,-.16],[1.194,1.246,.13]])
  const g=k.group([x,y,.27])
  g.name=i<n?'N₂':'O₂'
  part(g,i<n?'氮分子':'氧分子',i<n?
   '一对蓝球表示一个氮分子，当前有 '+n+' 个。合拢后点选第几对小球，前几格就会用蓝球表示氮分子。':
   '一对红球表示一个氧分子。十格中扣除氮分子占的 '+n+' 格，余下的 '+(10-n)+' 格就是氧分子占的格数。')
  k.bind?.(g,0,i+1)
  const body=k.mat(i<n?'#007bff':'#f22539',1,.24,.214)
  for(const sign of [-1,1])k.mesh(atom,body,[sign*.245,0,0],g)
  const label=k.mesh(bezel,k.basic(i<n?'#2ba6fe':'#ff8c78'),[x,y,-.084],board)
  indicators.push(label)
  backing.push([[x,y,-.096],[.529,.019,.529],[PI/2,0,0]])
  k.tick(t=>{
   g.rotation.z=.753*cos(i*4.1)+.28*sin(t*tau+i)
   g.rotation.y=.3*sin(i*.3+t*tau)
   const f=Math.floor(t*11)===i
   label.material.opacity=f?1:.57;label.material.transparent=true
   body.emissive.set(i<n?'#1362bd':'#b31807').multiplyScalar(f?.68:.12)
  })
 }
 studyPart(indicators,'逐格提示环','从上排左端开始，跟着依次亮起的圆环数。每亮一格只记一个分子，分别数完蓝环和红环，两个数相加应当等于十。')
 studyPart([batch(k,new T.BoxGeometry(),k.mat('#143340'),trays,board),
  batch(k,new T.CylinderGeometry(1,1,1,40),k.mat('#12313c'),backing,board)],
 '分子计数格','每个方格中的圆托对应一对小球。把氮分子数调到零或十，十格仍然占满，但只剩一种分子，样本就是纯净物。')
 // Two load-bearing ribs on the back follow the rows of five recesses.
 for(const y of [-.663,.663])k.soft([6.14,.171,.118],'#00595f',[0,y,-.836],board,.038)
 k.label('氮分子 '+n+' 个',[-2.91,1.36,-.06],cyan)
 k.label('氧分子 '+(10-n)+' 个',[2.91,-1.36,-.06],coral)
}
function solute(k,[s,w],step){
 k.grounded=true
 k.view([-.27,.12,.14,.04][step],[.21,.18,.08,.13][step],1)
 const x=-1.61,y=0,R=1.67
 const group=k.group([x,y,0])
 const sectors=[[s,gold],[w,mint]]
 let start=PI/2
 for(const [j,[m,c]] of sectors.entries()){
  const A=tau*m/(s+w),shape=new T.Shape()
  shape.absarc(0,0,R,start,start+A,false)
  shape.absarc(0,0,.896,start+A,start,true)
  shape.closePath()
  const piece=k.mesh(new T.ExtrudeGeometry(shape,{depth:.296,curveSegments:76,bevelEnabled:false}),luminous(k,c,.12,.29),[0,0,-.148],group)
  piece.name=j?'solvent':'solute'
  piece.userData.massAngle=A
  piece.userData.assembly={name:j?'水的质量扇环':'蔗糖的质量扇环',note:'圆心角占整圈的比例等于 '+m+'/'+(s+w)+'。扇环表示质量占比，不表示溶液分层。'}
  const phase=start+A/2
  k.tick(t=>{
   const pulse=.017+(step===2&&j===0?.084*sin(PI*t):0)
   piece.position.set(pulse*cos(phase),pulse*sin(phase),-.148)
  })
  start+=A
 }
 // Keep both sets of graduation marks beyond the moving sector's full stroke.
 const scale=part(k.group([0,0,0],group),'百分刻度','圆周被分成 100 个小格，每小格表示总质量的 1%。')
 const track=new T.Shape(),hole=new T.Path()
 track.absarc(0,0,1.923,0,tau,false);hole.absarc(0,0,1.785,0,tau,true)
 track.holes.push(hole)
 k.mesh(new T.ExtrudeGeometry(track,{depth:.072,curveSegments:56,bevelEnabled:false}),ink,[0,0,-.036],scale)
 const ticks=[]
 for(let i=0;i<100;i++)for(const z of [-.04,.04]){
  const a=tau*i/100
  ticks.push([[1.854*cos(a),1.854*sin(a),z],[i%5?.049:.118,.021,.011],[0,0,a]])
 }
 batch(k,new T.BoxGeometry(),k.basic('#83bab2'),ticks,scale)
 // Bevel the edges of the five-gram blocks without leaving air gaps.
 const block=new T.BoxGeometry(1,1,1,1,3,1),points=block.attributes.position
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
  if(Math.abs(y)>.4)points.setXYZ(i,.975*x,y,.975*z)
  else points.setY(i,Math.sign(y)*.427)
 }
 block.computeVertexNormals()
 for(const [j,[mass,c]] of sectors.entries()){
  const baseX=1.04+j*1.39,baseY=-1.49,qty=mass/5,H=.152
  const column={name:(j?'水':'蔗糖')+'的质量柱',note:'每一块代表 5 g，共有 '+qty+' 块，总质量为 '+mass+' g。'}
  k.soft([1.16,.14,1],ink,[baseX,baseY-.07,0]).userData.assembly=column
  const blocks=arc(qty-1,t=>[[baseX,baseY+H*(t*(qty-1)+.5),0],[.966,H,.86]])
  batch(k,block,luminous(k,c,.11,.34),blocks).userData.assembly=column
  const handle=k.soft([1.044,.126,.94],k.mat('#293b45',1,.58,.2),[baseX,baseY+qty*H+.063,0])
  handle.userData.assembly=column
  k.rod([baseX-.31,baseY+qty*H+.064,.473],[baseX+.31,baseY+qty*H+.064,.473],.018,k.basic(c)).userData.assembly=column
  const project=(_,y)=>({[j]:j?clamp(Math.round((y-baseY-.063)/H/2)*10,40,100):clamp(Math.round((y-baseY-.063)/H)*5,5,30)})
  project.planeZ=.473
  k.dragXY?.(handle,project)
  k.label((j?'水 ':'蔗糖 ')+mass+' g',[baseX,baseY+qty*H+.108,0],c)
 }
 const percent=100*s/(s+w)
 if(step!==2)trace(k,t=>{
  const angle=PI/2+tau*(step===3?(s+t*w)/(s+w):t)
  return [1.714*cos(angle),1.714*sin(angle),.305]
 },{parent:group})
 k.label('蔗糖 '+(equal(percent)==='='?'':'≈ ')+round(percent)+'%',[x-1.24*sin(PI*s/(s+w)),1.24*cos(PI*s/(s+w)),.22],gold)
 k.label('共 '+(s+w)+' g',[x+.24,-1.21,.19],mint)
}
function isotopes(k,[n],step){
 k.view([.21,-.14,.06,.33][step],[.23,.25,.06,.17][step],1.04)
 const center=k.group([-1.81,.18,0]),N=n+8
 const particles=new T.SphereGeometry(.374,26,18)
 const nucleons=[luminous(k,coral,.19),luminous(k,cyan,.19)]
 for(let j=0;j<N;j++){
  const h=2*(j+.5)/N-1,w=sqrt(1-h*h),a=j*2.399963
  const proton=j%2===0&&j<16
  const p=[1.035*w*cos(a),1.035*h,1.035*w*sin(a)]
  // Oxygen-18 has the closest pair of centres (just over .752 apart).
  const particle=k.mesh(particles,nucleons[proton?0:1],p,center)
  particle.name=proton?'proton':'neutron'
  part(particle,proton?'质子':'中子',proton?'氧的原子核里始终有 8 个质子。':'该氧原子核含有 '+n+' 个中子。中子数变化，质量数随之变化。')
 }
 const focus=k.ring(1.455,.019,k.basic(step===0?coral:cyan),[0,0,0],center)
 focus.userData.helper=true
 focus.rotation.x=-.91
 k.tick(t=>center.rotation.y=(step+t)*PI/2)
 const positions=[],seats=[],rows=[[],[]],board=part(k.group(),'核内粒子计数板','上排八个凹槽放质子计数珠，下排十个凹槽放中子计数珠。计数板和左侧球团表示同一个原子核。')
 const counter=new T.SphereGeometry(.141,18,12)
 const counterMats=[luminous(k,coral,.28),luminous(k,cyan,.28),k.mat('#698389',.25)]
 // Each row shares a rail on the reverse. The lower half of each counter
 // rests in a shallow circular socket rather than floating above its tile.
 for(const [y,n] of [[.635,8],[-.391,10]]){
  k.soft([.319*n,.409,.126],'#335b64',[.637+.319*(n-1)/2,y,-.326],board,.05)
 }
 for(let j=0;j<10;j++){
  const x=.637+j*.319
  for(const line of [0,1]){
   const y=line===0?.635:-.391
   if(line===0&&j>=8)continue
   positions.push([[x,y,-.149],[.29,.352,.27]])
   seats.push([[x,y,-.013]])
   const shown=line?j<n:true
   const o=k.mesh(counter,counterMats[shown?line:2],[x,y,.083],board)
   rows[line].push(o)
   if(line&&j>=7)k.bind?.(o,0,j+1)
  }
 }
 studyPart(rows[0],'质子计数珠','上排八颗红珠对应氧原子核里的八个质子。换选另一种氧同位素，红珠的数目保持不变。')
 studyPart(rows[1],'中子计数珠','下排只数蓝珠，当前有 '+n+' 颗。合拢后点选下排最后三个位置，可以把中子数分别调到 8、9 或 10。')
 batch(k,new T.BoxGeometry(),k.mat(ink,1,.32,.39),positions,board)
 batch(k,new T.TorusGeometry(.115,.013,6,28),k.mat('#628e91'),seats,board)
 const menu=part(k.group(),'同位素选择键','从左到右依次为氧 16、氧 17、氧 18。')
 k.soft([3.065,.48,.124],ink,[1.991,-1.41,-.303],menu)
 const dots=[]
 for(let i=0;i<3;i++){
  const x=.975+i*1.016,button=k.soft([.934,.43,.536],i===n-8?cyan:ink,[x,-1.41,0],menu)
  k.bind?.(button,0,i+8)
  for(let j=0;j<=i;j++)dots.push([[x+(j-i/2)*.223,-1.41,.279],.063])
 }
 specks(k,dots,k.basic(ivory),menu)
 k.label(isoNames[n-8],[-1.77,1.52,0],gold)
 k.label('质子 8 个',[1.66,.645,.259],coral)
 k.label('中子 '+n+' 个',[.637+(n-1)*.16,-.391,.259],cyan)
}
function ions(k,[z],s){
 k.view([.21,0,-.15,.11][s],[.26,.15,.18,.24][s],1.037)
 const positive=[],negative=[]
 const charge=new T.SphereGeometry(.244,22,16)
 const signs=[[[1,-4],[1,-1],[4,-1],[4,1],[1,1],[1,4],[-1,4],[-1,1],[-4,1],[-4,-1],[-1,-1],[-1,-4]],
  [[-4,-1],[4,-1],[4,1],[-4,1]]].map(path=>{
  const shape=new T.Shape(path.map(([x,y])=>new T.Vector2(.028*x,.028*y)))
  return new T.ExtrudeGeometry(shape,{depth:.048,bevelSize:.004,bevelThickness:.004,bevelSegments:1})
 })
 const symbol=k.basic(ivory),ring=new T.TorusGeometry(.26,.009,8,48)
 for(const [row,num,c] of [[0,z,coral],[1,10,cyan]]){
  const y=row?-.275:.951
  const material=luminous(k,c,.23)
  for(let i=0;i<num;i++){
   const x=-3.03+.551*i
   const tile=k.group([x,y,0])
   tile.name=row?'electron':'proton'
   const paired=i<Math.min(z,10)
   if(paired)part(tile,row?'电子':'质子',row?'每个蓝球代表一个电子。沿配对线向上看，一个电子的负电荷恰好抵消一个质子的正电荷。':'每个红球代表一个质子。沿配对线向下看，一个质子的正电荷恰好抵消一个电子的负电荷。')
   else part(tile,row?'多出的负电荷':'多出的正电荷',row?'金环圈出电荷相抵后多出的 '+(10-z)+' 个电子。每个电子贡献一个单位的负电荷。':'金环圈出电荷相抵后多出的 '+(z-10)+' 个质子。每个质子贡献一个单位的正电荷。')
   k.mesh(charge,material,[0,0,0],tile)
   batch(k,signs[row],symbol,[[[0,0,.205]],[[0,0,-.205],1,[0,PI,0]]],tile)
   if(paired){
    if(!row)positive.push([[x,.339,-.084],[.082,1.04,.071]])
   }else{
    const r=k.mesh(ring,luminous(k,gold),[0,0,0],tile)
    negative.push(r)
   }
  }
 }
 part(batch(k,new T.BoxGeometry(),k.mat('#3e9088',.76),positive),'正负电荷配对线','连线把一个正电荷和一个负电荷配成一对，剩下的电荷决定净电荷。')
 const menu=part(k.group(),'粒子选择键','合拢后切换粒子，观察质子数怎样变化。')
 k.soft([5.197,.517,.115],'#335b64',[0,-1.477,-.264],menu)
 const dots=[[],[]]
 for(let i=0;i<5;i++){
  const x=(i-2)*1.037
  const tab=k.soft([.944,.451,.449],i===z-8?luminous(k,ink):k.mat('#65958e',1,.3,.16),[x,-1.477,0],menu)
  k.bind?.(tab,0,i+8)
  for(let j=0;j<=i;j++)dots[i===z-8?1:0].push([[x+(j-i/2)*.161,-1.479,.249],.047])
 }
 dots.forEach((row,i)=>specks(k,row,k.basic(i?gold:ivory),menu))
 // Keep both pulsing rims between the sphere and half the row pitch.
 k.tick(t=>negative.forEach(o=>{
  o.scale.setScalar(1+.012*sin(tau*t))
  o.material.emissiveIntensity=.46+.32*sin(tau*t)
 }))
 if(!negative.length){
  const light=beacon(k,[-3.03,.34,0],mint)
  light.userData.helper=true
  k.tick(t=>light.position.x=-3.03+4.96*t)
 }
 k.label('质子 × '+z,[-3.04,1.166,0],coral)
 k.label('电子 × 10',[-3.04,-.537,0],cyan)
 k.label(ionNames[z-8],[(z-10)*1.037,-1.45,.18],gold)
}

// Three equal-sized habitat platforms convey trophic order, not energy ratios.
function ecosystem(k,[a,b],s){
 k.view([.15,-.21,.19,.03][s],[.23,.19,.27,.13][s],1.055)
 const colors=[lime,gold,mint],energy=[10000,100*a,a*b],levels=['生产者','初级消费者','次级消费者']
 const platforms=[]
 const silhouette=new T.SphereGeometry(1,20,14)
 const form=(p,r,c,parent)=>{const o=k.mesh(silhouette,c,p,parent);o.scale.set(...r);return o}
 const speck=new T.SphereGeometry(1,8,6),round=new T.SphereGeometry(1,32,22)
 const finish=k.mat('#ffffff'),plain=k.basic('#ffffff'),color=new T.Color()
 // Only rigid pieces with the same finish and parent share a draw call.
 const tinted=(shape,items,parent,material=finish)=>{
  const mesh=batch(k,shape,material,items,parent)
  items.forEach((item,i)=>mesh.setColorAt(i,color.set(item[3])))
  return mesh
 }
 const rim=k.mat('#305059',1,.58,.28),soil=k.mat('#745334',1,.1,.68)
 // Leave the footfalls clear. Short stones occupy the inner rings and
 // taller tufts sit around the edge, away from the moving animal bodies.
 const ground=[]
 for(const [r,count] of [[.276,11],[.44,17],[.602,23],[.81,25]])for(let i=0;i<count;i++){
  const angle=tau*i/count+r*7,x=r*cos(angle),z=r*sin(angle)
  ground.push(r<.7?[[x,.054,z],[.062,.04,.061],undefined,'#b69153']
   :[[x,.08,z],[.079,.119,.071],[0,angle,.36*cos(i*3)],'#74ad24'])
 }
 for(let j=0;j<3;j++){
  const x=(j-1)*2.43,y=-1.306+.692*j,g=k.group([x,y,0])
  platforms.push(g)
  g.name='level-'+j
  part(g,levels[j],['植物','食叶幼虫','食虫鸟'][j]+'所在的营养级获得 '+energy[j]+' kJ 能量。比较能量大小请读数，台座尺寸相同。')
  const cover=ground.filter(([[x,,z]])=>!j||Math.abs(z)>.41||(j===1?Math.abs(x)>.78:Math.abs(x+.136)>.31))
  studyPart([k.cyl(.943,.789,.269,rim,[0,-.158,0],g),
   k.cyl(.932,.946,.088,soil,[0,.001,0],g),
   k.ring(.945,.028,luminous(k,colors[j],.29),[0,-.039,0],g),
   tinted(speck,cover,g)],'营养级台座','从低到高依次放置植物、食叶幼虫和食虫鸟。台座高度标出食物链的顺序，各级的能量大小请比较千焦读数。')
  k.label(levels[j]+' '+energy[j]+' kJ',[0,0,.91],colors[j],g)
  if(j===0)continue
  const rate=j===1?a:b,fromX=x-1.725
  const start=[fromX,y-.135,.175],finish=[x-.772,y+.406,.175]
  const color=s===3||s===0||s===j?'#f26922':'#497975'
  part(k.arrow(start,finish,color,.053),j===1?'植物到幼虫':'幼虫到鸟',
   (j===1?'食叶幼虫取食植物':'食虫鸟捕食幼虫')+'，箭头从食物指向取食者。这一段按 '+rate+'% 传递，'+energy[j-1]+' kJ 中有 '+energy[j]+' kJ 进入下一级。')
  const flux=beacon(k,start,colors[j],k.root,.073)
  flux.userData.helper=true
  const begin=from(start),end=from(finish)
  k.tick(t=>{
   const u=clamp(2*t-j+1,0,1)
   flux.position.lerpVectors(begin,end,u)
   flux.visible=u>0&&u<1
  })
  // Four discrete efficiencies per transfer. Choose a notch or slide the pointer.
  const rail=k.group([x,y-.606,.478],k.root)
  part(rail,'第'+j+'段效率调节器','这一段的传递效率为 '+rate+'%，将上一级的能量乘以该比例得到本级能量。')
  k.soft([1.75,.289,.253],ink,[0,0,0],rail)
  for(const dx of [-.506,.506])k.rod([dx,.12,-.049],[dx,.367,-.131],.043,ink,rail)
  const marks=[]
  for(let i=1;i<=4;i++){
   const q=5*i,dx=.413*(i-2.5)
   const notch=k.soft([.357,.21,.133],q===rate?colors[j]:'#4b7471',[dx,0,.151],rail)
   k.bind?.(notch,j-1,q)
   for(let n=0;n<i;n++)marks.push([[dx+.068*(n-(i-1)/2),0,.221],.022,undefined,q===rate?ink:ivory])
  }
  tinted(speck,marks,rail,plain)
  const pointer=k.cyl(.081,0,.152,luminous(k,colors[j],.15),[(rate/5-2.5)*.413,.207,.117],rail)
  const project=u=>({[j-1]:5*clamp(Math.round((u-x)/.413+2.5),1,4)})
  project.planeZ=rail.position.z+pointer.position.z
  k.dragXY?.(pointer,project)
  if(s===j)k.label('本段 '+rate+'%',[fromX+.49,y+.142,.175],gold)
 }
 // Broad leaves with raised midribs.
 const stem=platforms[0],plant=k.group([0,.045,0],stem)
 const stemTip=[-.079,1.473,0]
 const axis=k.tube([[0,-.018,0],[.04,.713,0],stemTip],.042,'#33823d',plant)
 specks(k,[[stemTip,.049]],axis.material,plant)
 const rib=new T.CatmullRomCurve3(arc(12,t=>new T.Vector3(0,.407-.39*cos(PI*t),.086*sin(PI*t))))
 const ribShape=new T.TubeGeometry(rib,18,.013,7),vein=k.mat('#cef167')
 for(let i=0;i<7;i++){
  const ang=i%2?.556:-.626
  const stalk=k.group(axis.geometry.parameters.path.getPointAt((.234+.187*i)/1.473),plant)
  part(stalk,'植物叶片','沿浅色叶脉看叶片怎样连到茎上。植物通过光合作用把光能转化为有机物中的化学能，食叶幼虫取食叶片获得其中一部分。')
  stalk.rotation.set(0,.4*cos(i*2),ang*(1.89-.1*i))
  const leaf=form([0,.407,0],[.249-i*.009,.438,.082],i%2?'#28af56':'#75c32d',stalk)
  leaf.rotation.y=.184
  batch(k,ribShape,vein,[[[0,0,0],1,[0,.184,0]],[[0,0,0],1,[0,PI+.184,0]]],stalk)
 }
 k.tick(t=>plant.rotation.z=.045*sin(tau*t))
 // A leaf-feeding larva, followed by an insect-eating bird.
 const larva=platforms[1],feet=[]
 for(let j=0;j<7;j++){
  const x=(j-3)*.187,y=.376+.193*cos((j-3)*1.08)
  const seg=form([x,.384+(j===0?.147:y*.366),0],[.199,.221,.237],j===0?gold:j%2?'#77c42a':'#20ac60',larva)
  const rest=seg.position.y
  k.tick(t=>seg.position.y=rest+.058*sin(j*.868+tau*t))
  if(j===0){
   batch(k,round,k.mat(ink),[-1,1].map(z=>[[-.54,.237,z*.758],.164]),seg)
   const tips=[]
   for(const z of [-1,1]){
    const tip=[-.763,1.42,.709*z]
    k.tube([[-.353,.631,.464*z],[-.498,1.01,.653*z],tip],.074,ink,seg)
    tips.push([tip,.087])
   }
   specks(k,tips,k.mat(ink),seg)
  }
  if(j>0)for(const z of [-1,1]){
   const foot=[x-.033,.085,z*.23]
   const origin=from(foot),axis=new T.Vector3(0,1,0),direction=new T.Vector3()
   const leg=k.rod(foot,[x,rest-.068,z*.126],.039,'#743f22',larva)
   const length=leg.geometry.parameters.height
   k.tick(()=>{
    direction.set(x,seg.position.y-.068,z*.126).sub(origin)
    leg.position.copy(origin).addScaledVector(direction,.5)
    leg.scale.y=direction.length()/length
    leg.quaternion.setFromUnitVectors(axis,direction.normalize())
   })
   feet.push([foot,[.065,.04,.051]])
  }
 }
 batch(k,speck,k.mat('#743f22'),feet,larva).name='larva-feet'
 const bird=platforms[2],body=k.group([0,.757,0],bird)
 for(const z of [-1,1]){
  const heel=[-.073,.075,z*.165]
  k.rod([0,.501,z*.155],heel,.035,'#d27d31',bird)
  k.rod([-.291,.075,z*.165],[.026,.075,z*.165],.03,'#d27d31',bird).name='bird-foot'
  k.rod(heel,[-.252,.068,z*.258],.023,'#d27d31',bird)
 }
 const plumage=[[[0,0,0],[.528,.436,.366],[0,0,-.56],gold]],feathers=[]
 const head=k.group([-.312,.327,0],body)
 const face=[[[0,0,0],.336,undefined,'#007f8f']],glints=[]
 k.cyl(0,.134,.352,gold,[-.446,-.047,0],head).rotation.z=PI/2
 for(const q of [-1,1]){
  face.push([[-.134,.073,.276*q],.101,undefined,ivory],[[-.159,.069,.346*q],.065,undefined,ink])
  glints.push([[-.18,.099,.399*q],.017])
  plumage.push([[.112,.027,.285*q],[.457,.212,.103],[0,0,-.234],'#007c98'])
  feathers.push(...arc(2,t=>[[.173+.156*t,.095-.09*t,.359*q],[.186,.033,.042],[0,0,-.32]]))
 }
 for(let i=-1;i<=1;i++)plumage.push([[.568,-.158,.087*i],[.421,.063,.081],[0,0,.23+i*.103],i?'#166f7b':ink])
 tinted(round,face,head)
 batch(k,round,k.basic(ivory),glints,head)
 tinted(silhouette,plumage,body)
 batch(k,new T.SphereGeometry(1,14,8),k.mat(mint),feathers,body)
 k.tick(t=>head.rotation.z=.147*sin(tau*t))
}

// Traverse an alternating two-sublattice network. Only the first shell
// around the central site is highlighted, even for a shifted second sheet.
function carbon(k,[i],s){
 const diamond=i===1
 k.view(diamond?[.154,-.31,.16,-.097][s]:[.16,.53,-.25,.33][s],
  diamond?[.117,.072,.08,.289][s]:[.41,.32,.55,.372][s],diamond?1.015:.94)
 const motif=diamond?[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]]:[[1,0,0],[-.5,0,sqrt(3)/2],[-.5,0,-sqrt(3)/2]]
 const length=diamond?1.326:.894
 const vecs=motif.map(p=>from(p).setLength(length))
 const net=k.group()
 k.bind?.(net,0,3-i)
 const light=luminous(k,'#00b78b',.17,.36),core=luminous(k,gold,.21,.29)
 const atom=k.mat('#416271',1,.37,.27),metal=k.mat('#78969d',1,.57,.24)
 const outer=new T.SphereGeometry(diamond?.196:.191,20,14)
 const inner=new T.SphereGeometry(diamond?.286:.218,28,18)
 // A single continuous shaft with two tapered seats. Their positions
 // depend on the radii at the two ends, not on a fixed fraction of length.
 const shafts=new Map(),axis=new T.Vector3(0,1,0)
 function shaft(r,a,b){
  const key=[r,a,b].join()
  if(shafts.has(key))return shafts.get(key)
  const geo=new T.CylinderGeometry(r,r,length,12,7,true),p=geo.attributes.position
  const distances=[0,a-.038,a+.01,a+.042,length-b-.042,length-b-.01,length-b+.038,length]
  for(let i=0;i<p.count;i++){
   const j=Math.round((p.getY(i)/length+.5)*7)
   const factor=[1,1.49,1.28,1,1,1.28,1.49,1][j]
   p.setXYZ(i,p.getX(i)*factor,distances[j]-length/2,p.getZ(i)*factor)
  }
  geo.computeVertexNormals()
  shafts.set(key,geo)
  return geo
 }
 for(let layer=0;layer<(diamond?1:2);layer++){
  const points=[new T.Vector3(diamond?0:layer?-.447:.447,diamond?0:layer?-1.043:1.043,0)],depth=[0],links=[]
  for(let h=0;h<points.length;h++){
   if(depth[h]===(diamond?2:3))continue
   for(const d of vecs){
    const q=points[h].clone().addScaledVector(d,depth[h]%2?-1:1)
    let end=points.findIndex(p=>p.distanceToSquared(q)<1e-9)
    if(end===-1){
     end=points.length
     points.push(q);depth.push(depth[h]+1)
    }
    if(end>h)links.push([h,end])
   }
  }
  const radii=[],adjacentLayer=[]
  for(let j=0;j<points.length;j++){
   const selected=layer===0&&depth[j]<2
   const m=selected?(j===0?core:light):atom
   const ball=k.mesh(selected?inner:outer,m,points[j],net)
   radii.push(ball.geometry.parameters.radius)
   ball.name=selected?j?'near-carbon':'focus-carbon':'outer-carbon'
   if(layer)adjacentLayer.push(ball)
   else if(!selected)part(ball,'其余碳原子','外围只画出晶体的一小段，边缘的原子仍可与图外的碳原子相连。')
   else if(j)part(ball,'相邻碳原子',diamond?'四个直接相连的邻居位于正四面体的四个顶点。':'三个直接相连的邻居和中心碳原子位于同一层。')
   else part(ball,'中心碳原子','金色标明计数的起点，切换模型可比较与它直接相连的碳原子个数。')
   ball.userData.layer=layer
  }
  for(const [u,v] of links){
   const on=!layer&&u===0
   const bond=k.mesh(shaft(on?.069:.048,radii[u],radii[v]),on?core:metal,points[u].clone().lerp(points[v],.5),net)
   bond.quaternion.setFromUnitVectors(axis,points[v].clone().sub(points[u]).normalize())
   bond.name=on?'focus-bond':'bond'
   if(layer)adjacentLayer.push(bond)
   else part(bond,on?'中心碳的化学键':'其余化学键',diamond?'这些键沿不同的空间方向延伸，形成三维网络。':'图中的连线表示层内连接，相邻两层之间没有画这样的键。')
   if(on){
    // The cursor's outer torus extends 1.52 radii from its centre.
    const ends=[radii[u]+.17,length-radii[v]-.17].map(distance=>points[u].clone().lerp(points[v],distance/length).toArray())
    measure(k,ends,{color:mint,radius:.079})
   }
  }
  if(!layer){
   k.label('中心碳',[...points[0].toArray()],gold)
   k.label((diamond?'4 个邻居':'3 个层内邻居'),points[1],mint)
  }else{
   studyPart(adjacentLayer,'相邻碳层','这些碳原子在另一层连成六角网。合拢后转到侧面，找到金色中心碳所在的那一层，只数同层内与它直接相连的碳原子。')
   k.label('相邻碳层',points[2],'#84c3c5')
  }
 }
 k.tick(t=>core.emissiveIntensity=.22+.244*sin(PI*t)**2)
}

function diversity(k,[a,b],s){
 k.view([.14,-.11,.085,.02][s],[.137,.196,.085,.079][s],1.041)
 const counts=[a,b,4],tones=['#fb7224','#008eb9','#cb3b69'],names=['甲','乙','丙']
 const water=k.mat('#259fa6',.089,.1,.39),glass=k.mat('#2f9886',.46,.18,.23)
 const rock=k.mat('#3d6664',1,.32,.26),eye=k.mat('#142830',1,.16,.18)
 const bodyShape=new T.SphereGeometry(1,22,14),small=new T.SphereGeometry(1,12,8)
 const sclera=k.mat(ivory),posts=[],sides=[-1,1]
 const floor=-1.228+.113/2,level=1.511
 for(const x of sides)for(const z of sides)posts.push([[1.034*x,.1925,.419*z],[.033,2.732,.033]])
 const lip=sides.map(sign=>[[0,level-.022,sign*.446],[2.056,.016,.012]])
 const bubbles=arc(15,t=>[[.83*sin(91*t),.987*cos(27*t)+.398,-.372],.018+(.012*cos(64*t))])
 const gravel=Array.from({length:33},(_,i)=>{
  const row=Math.floor(i/11),x=(i%11-5)*.184
  return [[x+.005*sin(i*7),floor+.08,(row-1)*.211+.017*cos(i*5)],[.083,.08,.081]]
 })
 const postShape=new T.CylinderGeometry(1,1,1,10),railShape=new T.BoxGeometry()
 const speck=new T.SphereGeometry(1,8,6),air=k.mat('#7ce4cf',.46)
 // All three tanks have the same rooted plants. Only the fish and the
 // bubbles move, and each tank still owns its own selectable assembly.
 const plants=mergeGeometries([0,1,2].flatMap(i=>{
  const x0=.808-.166*i
  const path=arc(9,t=>new T.Vector3(x0-.124*t+.026*sin(7*t),floor-.029+t*(.405-.049*i),-.381))
  const tip=path.at(-1)
  return [new T.TubeGeometry(new T.CatmullRomCurve3(path),20,.032,10),
   new T.SphereGeometry(.037,10,6).translate(tip.x,tip.y,tip.z)]
 }))
 for(let j=0;j<3;j++){
  const x=2.319*(j-1),N=counts[j],tone=tones[j]
  const tank=k.group([x,0,0])
  part(tank,'观察水箱','三个水箱分别显示三个物种，便于比较各自的个体数量。')
  k.soft([2.121,level-floor,.915],water,[0,(floor+level)/2,0],tank,.048)
  for(const yy of [-1.228,1.613])k.soft([2.152,.113,.951],glass,[0,yy,0],tank)
  batch(k,postShape,glass,posts,tank)
  batch(k,railShape,glass,lip,tank)
  const bubble=batch(k,speck,air,bubbles,tank)
  part(bubble,'水中气泡','浅色气泡在鱼群后面上下浮动。三个水箱都有相同的气泡，统计个体时只数鱼。')
  k.tick(t=>bubble.position.y=.065*sin(tau*t))
  part(batch(k,speck,rock,gravel,tank),'缸底砾石','灰色砾石铺在缸底。调节鱼的数量时，三缸的砾石排列保持相同，便于对照鱼群的变化。').name='gravel'
  part(k.mesh(plants,'#58ad3c',[0,0,0],tank),'水草','绿色水草固定在水箱后方。这里抽样的对象是鱼，计算鱼类的多样性时不把水草算作第四种鱼。').name='aquatic-plant'
  const body=luminous(k,tone,.19,.18),trim=k.mat(j===1?'#2ad6bd':'#ffcb57',1,.13,.28)
  const h=[.167,.138,.221][j]
  const fins=[],pale=[],markings=[],lobes=[[[0,0,0],[.08,.062,.048]]]
  for(const sign of sides){
   lobes.push([[-.098,.061*sign,0],[.117,.062,.051],[0,0,-.511*sign]])
   pale.push([[.186,.037,.092*sign],.06])
   markings.push([[.206,.034,.134*sign],.038])
   markings.push([[.116,0,.107*sign],[.009,.41*h,.012],[0,0,-.12]])
   fins.push([[-.008,-.041,sign*.112],[.075,.032,.024],[0,.15*sign,.309]])
  }
  if(j===0)for(const u of [-.103,.073])pale.push([[u,0,0],[.04,u<0?.16:.173,.12]])
  if(j===1)fins.push([[-.056,.103,0],[.136,.062,.047],[0,0,-.202]])
  if(j===2)fins.push([[.018,.028,0],[.085,.122,.117]])
  for(let f=0;f<N;f++){
   const left=f%2===0,odd=N%2===1&&f===N-1
   const X=odd?0:left?-.476:.476,Y=.204+((Math.ceil(N/2)-1)/2-Math.floor(f/2))*.608
   const fish=k.group([X,Y,left?.065:-.065],tank)
   part(fish,names[j]+'种鱼','这个物种共有 '+N+' 尾，占样本总数的 '+N+'/'+(a+b+4)+'。')
   fish.name='fish-'+j
   fish.rotation.y=left?PI:0
   k.mesh(bodyShape,body,[.038,0,0],fish).scale.set(.288,h,.113)
   const tail=k.group([-.207,0,0],fish)
   batch(k,small,trim,lobes,tail)
   batch(k,small,sclera,pale,fish)
   batch(k,small,eye,markings,fish)
   batch(k,small,trim,fins,fish)
   k.tick(t=>{
    const p=t*tau+f*1.978+j
    fish.position.set(X+.046*sin(p),Y+.027*cos(p),.12*sin(p+j*.813))
    tail.rotation.y=.53*sin(3*p)
   })
  }
  k.label(names[j]+'种 '+N+' 尾',[0,1.606,.086],tone,tank)
  if(j===2)continue
  const menu=part(k.group([0,0,0],tank),names[j]+'种数量调节器','合拢后点击或拖动，改变这一物种的个体数。')
  const base=k.soft([2.148,.371,.81],ink,[0,-1.47,0],menu)
  const select=u=>({[j]:clamp(Math.round((u-x)/.284+4),1,7)})
  k.dragXY?.(base,select)
  for(let n=1;n<=7;n++){
   const notch=k.soft([.245,.23,.154],n<=N?tone:'#4a6f71',[(n-4)*.284,-1.474,.415],menu)
   k.bind?.(notch,j,n)
  }
  const cursor=k.cyl(0,.096,.174,luminous(k,tone),[(N-4)*.284,-1.748,.47],menu)
   k.soft([.139,.185,.16],ink,[cursor.position.x,-1.715,.354],menu,.019)
  k.dragXY?.(cursor,Object.assign(u=>select(u),{planeZ:cursor.position.z}))
 }
 const D=diversityIndex(a,b)
 k.label('1 / D '+equal(D)+' '+round(D),[2.329,-1.226,.471],gold)
}

function boyle(k,[v],s){
 k.grounded=true
 k.view([.28,.098,-.14,.04][s],[.247,.202,.134,.097][s],1.038)
 const X=-1.779,base=-1.604,H=.477*v,R=1.076
 const vessel=k.group([X,base,0])
 part(vessel,'气缸与体积刻度','透明缸体的横截面积恒定，活塞下表面到缸底的距离与气体体积成正比。')
 const metal=k.mat('#35555c',1,.67,.22),brass=k.mat('#e89730',1,.62,.22)
 const plate=k.cyl(1.185,1.227,.157,metal,[0,-.0785,0],vessel)
 plate.name='cylinder-base'
 part(plate,'缸底','活塞的下表面和固定缸底之间是本课研究的气体。')
 k.ring(1.189,.018,brass,[0,-.025,0],vessel).userData.assembly=plate.userData.assembly
 const foot=k.mesh(new T.TorusGeometry(1.069,.046,8,48),metal,[0,-.162,0],vessel)
 foot.rotation.x=-PI/2;foot.userData.assembly=plate.userData.assembly
 const wall=shell('#17a3bb',.18,.94)
 wall.side=T.DoubleSide
 const height=3.045,guideX=R+.054,seatY=height-.054,sleeveH=.088,sleeveR=.049,flat=.042
 k.mesh(new T.CylinderGeometry(R,R,height,128,1,true),wall,[0,height/2,0],vessel)
 // Match the glass rim vertex for vertex. The rounded crown has a flat
 // underside for both guide sleeves, outside the full 6 L piston sweep.
 const lip=[new T.Vector2(R+.005,-.054),new T.Vector2(R+.103,-.054),new T.Vector2(R+.108,-.049),
  ...arc(8,t=>new T.Vector2(guideX+.054*cos(PI*t),.054*sin(PI*t)))]
 lip.push(lip[0])
 k.mesh(new T.LatheGeometry(lip,128),metal,[0,height,0],vessel)
 // Mill an outboard flat on each sleeve so the scale rail has two seats.
 const sleeve=new T.CylinderGeometry(.92,1,1,24),vertices=sleeve.attributes.position
 for(let i=0;i<vertices.count;i++)vertices.setX(i,Math.max(-flat/sleeveR,vertices.getX(i)))
 sleeve.computeVertexNormals()
 const collars=[]
 for(const sign of [-1,1]){
  const x=sign*guideX
  k.rod([x,sleeveH,0],[x,seatY-sleeveH,0],.037,metal,vessel)
  for(const y of [sleeveH/2,seatY-sleeveH/2])collars.push([[x,y,0],[sleeveR,sleeveH,sleeveR],[0,sign>0?PI:0,0]])
 }
 batch(k,sleeve,brass,collars,vessel)
 const setVolume=q=>({0:clamp(Math.round(q*2)*.5,1,6)})
 const piston=k.group([0,H,0],vessel)
 piston.name='piston'
 part(piston,'活塞与手柄','上下拖动活塞改变体积。每个位置对应一种等温平衡状态。')
 for(const y of [.025,.123])k.cyl(R-.022,R-.022,.05,metal,[0,y,0],piston)
 // Open waist between the two flanges. The pressure face stays at y=H.
 k.mesh(new T.CylinderGeometry(R-.051,R-.051,.048,64,1,true),metal,[0,.074,0],piston)
 k.ring(R-.027,.024,luminous(k,gold,.33),[0,.074,0],piston)
 k.cyl(.176,.237,.256,brass,[0,.26925,0],piston)
 k.cyl(.246,.329,.053,metal,[0,.167,0],piston)
 const grip=k.cyl(.572,.471,.133,luminous(k,gold,.111,.49),[0,.457,0],piston)
 k.ring(.458,.029,metal,[0,.543,0],piston)
 k.cyl(.408,.444,.037,brass,[0,.535,0],piston)
 k.cyl(.125,.149,.04,metal,[0,.56,0],piston)
 k.dragXY?.(piston,(_,y)=>setVolume((y-base-.074)/.477))
 k.dragXY?.(grip,(_,y)=>setVolume((y-base-.457)/.477))
 const railX=-guideX-flat-.024,railH=seatY-.022
 k.box([.048,railH,.052],brass,[railX,railH/2,0],vessel)
 const ruler=arc(12,t=>{
  const length=Math.round(12*t)%2?.124:.221
  return [[railX-.008-length/2,.477*6*t,.026+.047],[length,.022,.094]]
 })
 batch(k,new T.BoxGeometry(),metal,ruler,vessel)
 // A fixed set of illustrative rays reflects inside the cylinder. Pattern speed
 // stays independent of V. These are successive equilibrium states, not a
 // simulation of compression or a molecular velocity distribution.
 const particles=arc(47,t=>[[0,H*.5,0],.054])
 const gas=batch(k,new T.SphereGeometry(1,12,9),luminous(k,'#00bcba',.36,.21),particles,vessel)
 gas.name='gas'
 part(gas,'气体粒子示意','粒子标记的总数保持不变。动画只示意粒子运动，不模拟粒子间碰撞。')
 const object=new T.Object3D();object.scale.setScalar(.054)
 const reflect=(x,L)=>L-Math.abs(x%(2*L)-L)
 gas.frustumCulled=false
 k.tick(t=>{
  for(let i=0;i<particles.length;i++){
   const phi=i*2.4,u=(.5+.5*sin(i*33.14))*PI/2
   const h=H-.12,diameter=2*(R-.063)
   const r=reflect(i*5.758+6.132*t*cos(u),diameter)-diameter/2
   const y=reflect(i*3.768+6.132*t*sin(u),h)
   object.position.set(r*cos(phi),.06+y,r*sin(phi))
   object.updateMatrix()
   gas.setMatrixAt(i,object.matrix)
  }
  gas.instanceMatrix.needsUpdate=true
 })
 // The horizontal and vertical axes start at 0 L and 0 kPa respectively.
 const chart=(volume,p=pressureAt(volume))=>[.082+volume*.49,-1.387+.00955*p,0]
 const x0=.082,y0=-1.387
 const grid=[]
 for(let j=0;j<=6;j++){
  grid.push([[x0+j*.49,.045,-.115],[.012,2.865,.019]])
  grid.push([[1.552,y0+.4775*j,-.12],[2.94,.012,.019]])
 }
 const axes=part(k.group(),'压强与体积坐标系','横轴表示气体体积，纵轴表示绝对压强。两轴都从零开始。')
 batch(k,new T.BoxGeometry(),k.mat('#5a8887',.62),grid,axes)
 k.arrow([x0,y0,0],[3.42,y0,0],ink,.028,axes)
 k.arrow([x0,y0,0],[x0,1.836,0],ink,.028,axes)
 const curve=arc(96,t=>chart(1+5*t))
 const graph=part(k.group(),'等温线','在这条曲线上，压强与体积的乘积恒为 300 kPa·L。')
 const project=x=>setVolume((x-x0)/.49)
 for(const o of outline(k,curve,mint,.036,graph))k.dragXY?.(o,project)
 const markerShape=new T.SphereGeometry(.066,18,12)
 for(let j=1;j<=6;j++){
  const marker=k.mesh(markerShape,j===3?gold:'#07584a',chart(j),graph)
  k.bind?.(marker,0,j)
 }
 const [x,y]=chart(v)
 const target=k.ball(.109,luminous(k,coral,.27),[x,y,.055])
 part(target,'当前状态点','拖动红点，分别沿两条辅助线读取体积和压强。')
 target.name='plot'
 k.dragXY?.(target,Object.assign(x=>project(x),{planeZ:target.position.z}))
 hoop(k,[x,y,.051],.159,gold)
 k.rod([x,y,0],[x,y0,0],.019,coral).userData.assembly=target.userData.assembly
 k.rod([x,y,0],[x0,y,0],.019,coral).userData.assembly=target.userData.assembly
 k.label('活塞 · '+v+' L',[0,.476,0],gold,piston)
 k.label('p / kPa',[x0,1.832,0],mint)
 k.label('V / L',[3.417,y0,0],mint)
 const p=pressureAt(v)
 k.label('p '+equal(p)+' '+round(p)+' kPa',[x,y,.115],coral)
}

export const lifeModels={stomata,root,ear,elbow,mixture,solute,isotopes,ions,ecosystem,carbon,diversity,boyle}

