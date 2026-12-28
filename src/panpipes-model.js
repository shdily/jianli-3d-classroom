import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {pipeTone} from './music.js'
import {studyPart as part} from './study-part.js'

const pi=Math.PI,turn=2*pi
const origin=[0,0,0]

// A pressure release at the mouth and a rigid stop at the foot give opposite
// displacement boundary conditions. s is distance from the stop divided by L.
export function pipeDisplacement(s,harmonic){
 return Math.sin(s*harmonic*pi/2)
}

// Share the repeated rims, ferrules and plugs within this instrument. Only
// the grain and the lengths of the eight barrels are individual.
function turnings(k){
 const cache=new Map()
 return function lathe(parent,points,material,y=0,half=false,grain=0,extra=[]){
  const profiles=[points,...extra]
  const key=half+':'+profiles.map(p=>p.join(';')).join('|')
  if(!grain&&cache.has(key))return k.mesh(cache.get(key),material,[0,y,0],parent)
  // Keep each profile's original edge normals. Disjoint brass rings
  // share a draw, without introducing faces between the turnings.
  const strips=profiles.map(p=>new T.LatheGeometry(p.map(([r,h])=>new T.Vector2(r,h)),half?32:64,half?pi/2:0,half?pi:turn))
  const geo=strips.length===1?strips[0]:mergeGeometries(strips)
  if(grain){
   const colors=[],uv=geo.attributes.uv
   for(let i=0;i<uv.count;i++){
    const a=turn*uv.getX(i),v=uv.getY(i)
    const t=.84+.11*Math.cos(13*a+grain+.16*v)+.05*Math.sin(29*a+1.3*grain+v)
    colors.push(t,t**1.5,t**2)
   }
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  }else cache.set(key,geo)
  // These finishes use solid colours or the grain baked above.
  geo.deleteAttribute('uv')
  return k.mesh(geo,material,[0,y,0],parent)
 }
}

// The cut faces lie at z=0. The mating surfaces behind them are exposed
// when the rim, barrel and stopper are inspected separately. Use the same
// 32 half-turn facets as the walls, with a sharp normal at each shoulder.
function section(profiles,contacts,body){
 const faces=profiles.flatMap(points=>[-1,1].map(side=>new T.Shape(points.map(([x,h])=>new T.Vector2(side*x,h)))))
 const surfaces=contacts.map(pair=>new T.LatheGeometry(pair.map(([x,y])=>new T.Vector2(x,y)),32,pi/2,pi))
 const pieces=[new T.ShapeGeometry(faces),...surfaces].map(g=>g.deleteAttribute('uv'))
 if(body)pieces.unshift(body)
 return mergeGeometries(pieces)
}

// Concave seats match the vertices of the 64-sided barrel. Their flat
// backs bear against the inside of the two rails.
function saddle(radius,back){
 const arc=Array.from({length:17},(_,i)=>{
  const a=(i-8)*turn/64
  return new T.Vector2(radius*Math.sin(a),-radius*Math.cos(a))
 })
 const path=new T.Shape([...arc,new T.Vector2(arc[16].x,-back),new T.Vector2(arc[0].x,-back)])
 return new T.ExtrudeGeometry(path,{depth:.184,bevelEnabled:false}).translate(0,0,-.092).rotateX(-pi/2)
}

// Keep the rail's rounded edges, replacing just the two large flat faces
// with matching drilled plates. All four rails share the finished geometry.
function drilledRail(spacing,depth){
 const width=4.58,height=.238,fillet=.025,r=.0255,z=depth/2
 const rim=new RoundedBoxGeometry(width,height,depth,2,fillet).deleteAttribute('uv')
 const vertices=rim.attributes.position,edges=[]
 for(let i=0;i<vertices.count;i+=3){
  const plane=vertices.getZ(i)
  if(Math.abs(Math.abs(plane)-z)<1e-7&&vertices.getZ(i+1)===plane&&vertices.getZ(i+2)===plane)continue
  edges.push(i,i+1,i+2)
 }
 rim.setIndex(edges)
 const x=width/2-fillet,y=height/2-fillet
 const plate=new T.Shape([[-x,-y],[x,-y],[x,y],[-x,y]].map(p=>new T.Vector2(...p)))
 const bore=new T.LatheGeometry([new T.Vector2(r,z),new T.Vector2(r,-z)],16)
  .rotateX(pi/2).deleteAttribute('uv')
 const walls=[]
 for(let i=-4;i<=4;i++){
  const offset=i*spacing
  plate.holes.push(new T.Path(Array.from({length:16},(_,j)=>{
   const a=j*turn/16
   return new T.Vector2(offset+r*Math.sin(a),-r*Math.cos(a))
  })))
  walls.push(bore.clone().translate(offset,0,0))
 }
 const face=new T.ShapeGeometry(plate).translate(0,0,z).deleteAttribute('uv')
 return mergeGeometries([mergeVertices(rim),face,face.clone().rotateY(pi),...walls])
}

// Brass surrounds a real recess. The dark floor terminates below the face,
// leaving four bright slot walls visible when the frame is viewed obliquely.
function screwHead(){
 const shape=new T.Shape()
 shape.absarc(0,0,.043,0,turn,false)
 shape.holes.push(new T.Path([[-.021,-.0045],[.021,-.0045],[.021,.0045],[-.021,.0045]].map(p=>new T.Vector2(...p))))
 const g=new T.ExtrudeGeometry(shape,{depth:.016,bevelEnabled:false,curveSegments:12})
  .translate(0,0,-.008).deleteAttribute('uv')
 const {normal,position}=g.attributes
 for(let i=0;i<normal.count;i++){
  const x=position.getX(i),y=position.getY(i)
  if(Math.abs(normal.getZ(i))<.01&&Math.hypot(x,y)>.04)normal.setXYZ(i,x/.043,y/.043,0)
 }
 return mergeVertices(g)
}

function batchRails(frame,seat){
 const sets=new Map()
 for(const mesh of frame.children){
  const key=mesh.geometry.id+':'+mesh.material.id
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(mesh)
 }
 frame.clear()
 for(const pieces of sets.values()){
  const batch=new T.InstancedMesh(pieces[0].geometry,pieces[0].material,pieces.length)
  pieces.forEach((piece,i)=>{piece.updateMatrix();batch.setMatrixAt(i,piece.matrix)})
  if(batch.geometry===seat)part(batch,'弧形管托','从管口往下看，管托的弧面贴住音管，平面抵住横梁。管托夹在管外，管内的空气柱仍从封底延伸到开口。')
  frame.add(batch)
 }
}

export function panpipes(k,[pipe,mode],step){
 const {length,harmonic,frequency}=pipeTone(pipe,mode)
 const {length:reference,base:lowest}=pipeTone(1,1)
 const amber=k.mat('#f1b568',1,.09,.46),saffron=k.mat('#f6c57a',1,.08,.42)
 amber.vertexColors=saffron.vertexColors=true
 const brass=k.mat('#ffbd54',1,.68,.24),wood=k.mat('#783914',1,.07,.62)
 const navy=k.mat('#163852',1,.33,.34),ivory=k.mat('#fff0bb',1,.24,.33)
 const teal=k.mat('#05b8ad',1,.32,.26),blue=k.basic('#39ede1')
 const dark=k.mat('#39201c',1,.04,.76),ink=k.basic('#225e88')
 const spacing=.555,x0=-3.04,mouth=1.77,xAt=i=>x0+(i-1)*spacing
 const pipes=k.group(),outer=.248,inner=.191
 const lathe=turnings(k)
 function barrel(parent,L,R,r,color,grain,active,half=false){
  const top=half?L:0,foot=top-L
  const lip=[[R,-.056],[R+.005,-.042],[R+.005,-.025],[R,-.012],[R-.014,0],
   [r+.013,0],[r+.004,-.006],[r,-.019],[r,-.056]]
  const rim=active?teal:ivory
  const shell=lathe(parent,[[R,foot],[R,top-.056]],color,0,half,grain)
  if(!half)shell.name='sounding-length'
  const band=(y,h)=>[[R,y-h/2],[R+.008,y-h/2+.006],[R+.008,y+h/2-.006],[R,y+h/2]]
  const neck=band(-.13,.056),cuff=band(.12,.104),trim=band(-.2,.022)
  const rings=[band(.042,.026),band(.198,.021)]
  const mouthpiece=lathe(parent,lip,rim,top,half,0,active?[neck]:[])
  if(!active)lathe(parent,neck,wood,top)
  const trimRing=lathe(parent,trim,brass,top,half)
  // The bore has a straight wall with radial normals. All eight full
  // bores use one unit mesh, scaled only along the pipe axis.
  lathe(parent,[[r,0],[r,-1]],dark,top-.056,half).scale.y=L-.056
  lathe(parent,[[R,-.06],[R,0]],color,foot,half,grain)
  // Only the inset stem of the plug reaches the acoustic stop. The outer
  // shoulder supports the wall below it, with a stepped brass shoe beneath.
  const plug=[[.65*R,-.095],[R-.013,-.095],[R,-.082],[R,-.06],[r,-.06],[r,0],[0,0]]
  const shoe=[[.44*R,-.112],[.59*R,-.112],[.65*R,-.101],[.65*R,-.095]]
  const heel=[[0,-.124],[.40*R,-.124],[.44*R,-.119],[.44*R,-.112]]
  const stopper=lathe(parent,plug,wood,foot,half)
  stopper.name='closed-foot'
  const footRings=lathe(parent,shoe,brass,foot,half,0,rings)
  const base=lathe(parent,heel,navy,foot,half,0,active?[]:[cuff])
  const lowerBand=active&&lathe(parent,cuff,teal,foot,half)
  if(half){
   const close=p=>[p.at(-1),p[0]]
   // Keep each cap in its turning's local coordinates. The mouth and
   // foot can now be framed separately without adding any draw calls.
   mouthpiece.geometry=section([lip,neck],[close(lip),close(neck)],mouthpiece.geometry)
   trimRing.geometry=section([trim],[close(trim)],trimRing.geometry)
   lowerBand.geometry=section([cuff],[close(cuff)],lowerBand.geometry)
   const wall=[[R,-.06],[R,top-.056],[r,top-.056],[r,-.06]]
   k.mesh(section([wall],[[wall[1],wall[2]],close(wall),[[r,0],wall[3]]]),ivory,origin,parent)
   // Close only the contacts with the brass shoe. The air column still
   // ends on the existing plug face at y=0 and the mouth stays open.
   const upperSeat=[0,-.095],lowerSeat=[0,-.112]
   base.geometry=section([[upperSeat,...plug],[...heel,lowerSeat]],
    [[upperSeat,plug[0]],[heel.at(-1),lowerSeat]],base.geometry)
   footRings.geometry=section([[lowerSeat,...shoe,upperSeat],...rings],
    [[lowerSeat,shoe[0]],[shoe.at(-1),upperSeat],...rings.map(close)],footRings.geometry)
   part([mouthpiece,trimRing],'剖面管口与护箍',
    '沿护箍找到剖面上端的开口。空气能从这里进出，开口处的位移振幅最大。换一种共振模式，开口仍是位移波腹。')
   part([footRings,lowerBand],'剖面底箍与铜托',
    '从侧面看，底箍贴在管壁外，铜托承住底塞。量空气柱长度时，从管内的塞面起算，底部的铜托不计入管长。')
   part([stopper,base],'剖面封底塞',
    '看剖面下端伸进管内的塞面。空气不能穿过塞面，这里的轴向位移始终为零。读有效管长时要从塞面量到开口。')
  }
 }
 k.view([-.17,.07,.015,.12][step],[.32,.18,.08,.21][step],1.02)
 for(let i=1;i<=8;i++){
  const voice=pipeTone(i,1),L=3.56*voice.length/reference
  const tube=part(k.group([xAt(i),mouth,0],pipes),'第'+i+'管 · '+voice.note,
   '管口到封底的有效长度约 '+(voice.length*100).toFixed(2)+' cm，基频约 '+voice.base.toFixed(2)+' Hz。比较相邻两管，空气柱越短，基频越高。')
  tube.name='pipe-'+i
  k.bind(tube,0,i)
  const selected=pipe===i
  barrel(tube,L,outer,inner,i%2?amber:saffron,i,selected)
  // The sliding collar identifies the active tube without blocking its bore.
  if(selected){
   const collar=k.ring(.284,.018,teal,[0,.078,0],tube)
   k.tick(u=>{collar.position.y=.078+.048*Math.sin(turn*3*u)})
  }
 }
 const frame=part(k.group(),'束带与横梁','前后两组横梁固定音管，让八个开口排在同一高度。沿横梁横向比较各管，封底位置越低，空气柱越长。')
 const middle=(xAt(1)+xAt(8))/2,back=outer+.016,seat=saddle(outer,back)
 const depth=.097,rail=drilledRail(spacing,depth),head=screwHead(),face=back+depth
 for(const y of [.99,.39]){
  for(const sign of [1,-1]){
   const z=sign*back
   k.mesh(rail,navy,[middle,y,z+sign*depth/2],frame)
   for(const dy of [-.081,.081])k.box([4.46,.024,.011],brass,[middle,y+dy,z+sign*.1025],frame)
   for(let i=1;i<=8;i++){
    k.mesh(seat,wood,[xAt(i),y,0],frame).rotation.y=sign===1?0:pi
    k.box([.086,.086,.012],i===pipe?teal:ivory,[xAt(i),y,z+sign*.103],frame).rotation.z=pi/4
    for(const dx of [-.154,.154]){
     k.box([.112,.015,.012],brass,[xAt(i)+dx,y,z+sign*.103],frame).rotation.z=Math.sign(dx)*.48
    }
   }
  }
  for(let i=0;i<=8;i++){
   const x=xAt(i)+spacing/2
   k.rod([x,y,-face],[x,y,face],.024,brass,frame)
   for(const sign of [-1,1]){
    k.mesh(head,brass,[x,y,sign*(face+.008)],frame).rotation.z=.64
    k.box([.042,.009,.012],navy,[x,y,sign*(face+.006)],frame).rotation.z=.64
   }
  }
 }
 batchRails(frame,seat)
 // A separate longitudinal section has a wider bore for visibility. The
 // height keeps the same conversion from metres to scene units as the pipes.
 const L=3.56*length/reference,R=.37,r=.292
 const cut=part(k.group([2.17,-L/2,0]),'选中管的纵剖面','点选音管，青环标出所选管口，右侧剖面随管长变化。剖面横向放宽，便于看清空气柱。青点的振幅放大，运动放慢。')
 k.bind(cut,0,pipe)
 barrel(cut,L,R,r,saffron,pipe,true,true)
 const sound=part(k.group(origin,cut),'空气位移与驻波','盯住一个青点，看它沿管轴往复振动。比较不同高度，靠近位移波节的青点振幅较小，波节的位置始终固定。')
 const offsets=[],marker=new T.SphereGeometry(.032,16,12)
 for(let j=0;j<=20;j++){
  const s=j/20,dy=pipeDisplacement(s,harmonic)
  // Diagram marks sit in front of the cut, clear of the solid end stop.
  const air=k.mesh(marker,blue,[0,L*s,.11],sound)
  air.name='air-'+j
  offsets.push({air,s,dy})
 }
 const waveX=.879,amplitude=.334
 const axis=k.rod([waveX,0,0],[waveX,L,0],.009,ink,sound)
 // Nodes s=2j/n, odd harmonic n. The closed end is always a node.
 const nodes=[]
 for(let j=0;j<=Math.floor(harmonic/2);j++){
  const y=2*j*L/harmonic
  nodes.push(k.rod([-.224,y,.055],[.224,y,.055],.013,brass,sound))
  nodes.push(k.ball(.044,brass,[waveX,y,0],sound))
 }
 part(nodes,'位移波节标记','金色横线和同高的圆点标出位移波节。依次选第 1、3、5 次谐波，除封底外，管内分别有 0、1、2 个波节。')
 const points=Array.from({length:61},(_,i)=>new T.Vector3(waveX,L*i/60,0))
 const geo=new T.BufferGeometry().setFromPoints(points)
 const profile=new T.Line(geo,new T.LineBasicMaterial({color:'#087876'}))
 profile.frustumCulled=false
 sound.add(profile)
 const outerMark=k.ball(.065,teal,[waveX,L,0],sound)
 part([axis,profile,outerMark],'空气位移曲线','在同一高度比较青点和右侧曲线。曲线偏离竖直线越远，空气此刻沿管轴的位移就越大。向左和向右表示相反的方向。')
 const move=u=>{
  const cos=Math.cos(turn*(1.5*frequency/lowest)*u)
  for(const {air,s,dy} of offsets)air.position.y=L*(s+.044*dy*cos/Math.sqrt(harmonic))
  const position=geo.attributes.position
  for(let i=0;i<position.count;i++)position.setX(i,waveX+amplitude*pipeDisplacement(i/60,harmonic)*cos)
  position.needsUpdate=true
  geo.boundingBox=geo.boundingSphere=null
  outerMark.position.x=position.getX(60)
 }
 move(0)
 k.tick(move)
 k.label('第 '+pipe+' 管 · '+(length*100).toFixed(1)+' cm',[xAt(pipe),mouth,.05],'#f6cc80',pipes)
 k.label(step===0?'开口':'位移波腹',[0,L,.06],'#70e6db',cut)
 k.label(step===0?'封底':'位移波节',[0,0,.06],'#ffca76',cut)
 if(step>=2)k.label('第 '+harmonic+' 谐波 · '+frequency.toFixed(1)+' Hz',[waveX,L*.52,0],'#bde8ff',cut)
}
