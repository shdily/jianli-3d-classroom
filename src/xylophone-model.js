import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {barTone} from './music.js'
import {studyPart as assembly} from './study-part.js'

const {PI,sin,cos,cosh}=Math
const width=.708,pitch=.847,half=.091,top=.035,head=.178
const centre=i=>(i-4.5)*pitch
const span=i=>barTone(i,1).length*12
const node=.275842477 // distance from centre / length for the first free-free bending mode
const footX=3.39,seat=-.295,lip=-.164

// Symmetric free-free beam. Both ends move together, opposite the middle.
// Normalise the mode at an end, then slow time and magnify displacement.
const beta=4.730040745
function bend(z){
 return .5*(cosh(beta*z)/cosh(beta/2)+cos(beta*z)/cos(beta/2))
}
// One continuous turned surface, even at changes of finish. The section
// runs from the base up the outside and back down any open bore.
function turned(profile,sides=32,shared){
 const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),sides)
 // These turned parts use vertex colours only. All eight pipe profiles
 // have the same topology and finish, but different positions and normals.
 g.deleteAttribute('uv')
 if(shared){
  g.setIndex(shared.index)
  g.setAttribute('color',shared.attributes.color)
  return g
 }
 // At a pole one triangle of the quad collapses onto the axis. Keep
 // the complete fan and all its original vertices and smooth normals.
 const index=g.index.array
 let write=0
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2]
  if(!profile[a%profile.length][0]&&!profile[b%profile.length][0])continue
  index[write++]=a;index[write++]=b;index[write++]=c
 }
 if(write<index.length)g.setIndex(new T.BufferAttribute(index.subarray(0,write),1))
 const colors=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
 const swatches=profile.map(([, ,tint])=>new T.Color(tint))
 for(let i=0;i<colors.count;i++){
  const c=swatches[i%profile.length]
  colors.setXYZ(i,c.r,c.g,c.b)
 }
 g.setAttribute('color',colors)
 return g
}

// Longitudinal grain on each face. A DataTexture also works in headless
// geometry checks and doesn't require a downloaded image or a canvas.
const stamp={
 C:'01110/10001/10000/10000/10000/10001/01110',
 D:'11110/10001/10001/10001/10001/10001/11110',
 E:'11111/10000/10000/11110/10000/10000/11111',
 F:'11111/10000/10000/11110/10000/10000/10000',
 G:'01110/10001/10000/10111/10001/10001/01110',
 A:'01110/10001/10001/11111/10001/10001/10001',
 B:'11110/10001/10001/11110/10001/10001/11110',
 5:'11111/10000/10000/11110/00001/00001/11110',
 6:'01110/10000/10000/11110/10001/10001/01110'
}
const endRows=32,texHeight=384,texWidth=128
function grainPattern(){
 const w=texWidth,h=texHeight,bytes=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i/w,y=(j-endRows)/(h-endRows),p=x+.018*sin(8*y+x*9)+.004*sin(14*x-28*y)
  // End grain occupies its own strip in the same wood texture.
  const g=j<endRows?177+21*cos(94*Math.hypot(x-.28,.35+j/w))+6*sin(i*19+j*63):
   208+14*sin(61*p)+9*sin(182*p+1.2)+6*cos(360*p)+4*sin(i*57+j*44)
  const k=(i+j*w)*4
  bytes[k]=g;bytes[k+1]=g;bytes[k+2]=g;bytes[k+3]=255
 }
 return bytes
}
// Reuse the unmarked wood within this build. Only the two small bands
// containing the stamp and registration dot depend on the bar.
function grain(note,length,pattern){
 const w=texWidth,h=texHeight,bytes=pattern.slice()
 const glyphs=[stamp[note[0]].split('/'),stamp[note[1]].split('/')]
 for(let j=endRows;j<h;j++){
  const b=((j-endRows)/(h-endRows)-.5)*length
  const row=Math.floor((b-.383*length)/.027+3.5),dy=b+.382*length
  if((row<0||row>=7)&&Math.abs(dy)>.075)continue
  for(let i=0;i<w;i++){
   const a=(i/w-.5)*width,col=Math.floor(a/.027+5.5)
   const engraved=col>=0&&col<11&&col!==5&&glyphs[col<5?0:1][row]?.[col%6]==='1'
   const dot=Math.hypot(a,dy)
   if(engraved||dot<.029||Math.abs(dot-.067)<.008){
    const k=(i+j*w)*4
    bytes[k]=bytes[k+1]=bytes[k+2]=32
   }
  }
 }
 const tex=new T.DataTexture(bytes,w,h)
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.anisotropy=4;tex.needsUpdate=true
 return tex
}

// Extra cross sections let the wood bend without stretching its end faces.
function board(length,active){
 const r=.026,h=length/2
 const g=new T.BoxGeometry(width,half*2,length,12,6,active?80:12)
 const {position:p,normal:n,uv}=g.attributes
 const v=new T.Vector3(),q=new T.Vector3()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i)
  const end=n.getZ(i)!==0,side=n.getX(i)!==0,under=n.getY(i)<0
  // Redistribute the two outermost rows around each rounded edge.
  const wrap=(x,limit,segments)=>{
   const d=Math.abs(x)/limit*segments
   if(d>segments-.5)return x
   if(d>segments-1.5)return Math.sign(x)*(limit-r*.42)
   return x*(limit-r)/limit*segments/(segments-2)
  }
  v.set(wrap(v.x,width/2,6),wrap(v.y,half,3),wrap(v.z,h,active?40:6))
  q.x=T.MathUtils.clamp(v.x,r-width/2,width/2-r)
  q.y=T.MathUtils.clamp(v.y,r-half,half-r)
  q.z=T.MathUtils.clamp(v.z,r-h,h-r)
  v.sub(q)
  if(v.lengthSq()>1e-14){
   v.normalize();n.setXYZ(i,v.x,v.y,v.z)
   q.addScaledVector(v,r)
  }
  // Put a mesh section exactly at each resting point so interpolation
  // across the bending surface does not lift the wood off the cushion.
  if(active&&Math.abs(Math.abs(q.z)/length-node)<.006)q.z=Math.sign(q.z)*length*node
  p.setXYZ(i,q.x,q.y,q.z)
  // Only the playing face carries the note. Along the sides the grain
  // follows the length of the bar; the cut ends show curved growth rings.
  const u=side?.152+.112*q.y/half:.5+q.x/width
  const t=.5+q.z/length*(under?.56:1)
  uv.setXY(i,u,end?(2+(endRows-4)*(.5+q.y/(2*half)))/texHeight:
   (endRows+2+t*(texHeight-endRows-4))/texHeight)
 }
 return g
}

// Short display tubes keep the lower notes longer without claiming that
// the instrument's physical tuning follows the drawing's vertical scale.
function resonators(k,frame,metal,ocean,ink){
 const tray=new T.Shape()
 tray.moveTo(-3.5,-.306);tray.lineTo(3.5,-.306)
 tray.lineTo(3.5,.306);tray.lineTo(-3.5,.306);tray.closePath()
 const blue='#147882',brass='#ffbd59',inside='#123044',dark='#091928'
 const pipes=[]
 let finish
 for(let i=1;i<=8;i++){
  const hole=new T.Path()
  hole.absarc(centre(i),0,.208,0,2*PI,true)
  tray.holes.push(hole)
  const base=lip-.608*barTone(1,1).frequency/barTone(i,1).frequency
  // The ledge bears on the upper face of the pierced plate. A single
  // profile closes the far end and carries the lip into the inside wall.
  const pipe=k.mesh(turned([
   [0,base,inside],[.166,base,inside],[.19,base+.003,brass],[.202,base+.014,brass],
   [.202,base+.032,brass],[.202,base+.035,blue],[.202,seat-.006,blue],
   [.202,seat,blue],[.231,seat,blue],[.237,seat+.006,blue],[.237,seat+.022,blue],
   [.202,seat+.028,blue],[.202,lip-.032,blue],[.21,lip-.03,brass],
   [.222,lip-.02,brass],[.222,lip-.009,brass],[.211,lip,brass],
   [.19,lip,brass],[.18,lip-.01,brass],[.18,lip-.021,inside],
   [.18,base+.036,dark],[.167,base+.023,dark],[0,base+.023,dark]
  ],32,finish),metal,[centre(i),0,0],frame)
  finish=pipe.geometry
  pipe.name='wood-resonator-'+i
  pipes.push(pipe)
 }
 assembly(pipes,'共鸣管','管底封闭，管口对着音条中间。音条振动会带动管内空气振动。低音配长管，图中管长只示意音高的差别。')
 const plate=new T.ExtrudeGeometry(tray,{depth:.05,bevelEnabled:false,curveSegments:16})
 plate.deleteAttribute('uv')
 const rack=k.mesh(mergeVertices(plate,1e-8),ink,[0,seat-.05,0],frame)
 plate.dispose()
 rack.rotation.x=-PI/2
 rack.name='wood-rack'
 const mount=[rack]
 for(const s of [-1,1]){
  const height=seat-.05+.558
  mount.push(k.soft([.176,height,.538],ocean,[s*footX,-.558+height/2,0],frame,.016))
 }
 assembly(mount,'共鸣管托板','从下方看，管身穿过圆孔，管口下方较宽的一圈卡在托板上。这样每根管子都对准一根音条，又留出音条上下振动的空隙。')
}

// One fixed row per finish. Positions are local to the original assembly.
function posts(parent,positions,layers){
 const transform=new T.Matrix4()
 for(const [top,base,h,y,material,open=false] of layers){
  const geometry=new T.CylinderGeometry(top,base,h,64,1,open)
  geometry.deleteAttribute('uv')
  const row=new T.InstancedMesh(geometry,material,positions.length)
  positions.forEach(([x,z],i)=>row.setMatrixAt(i,transform.makeTranslation(x,y,z)))
  parent.add(row)
 }
}

// Keep one continuous sweep with a ring exactly at each cushion face.
// A straight run inside a bore needs just one interval, unlike the turns
// around the pins. All curves have the same tangent at their shared ends.
class CordPath extends T.Curve{
 constructor(){super();this.intervals=[]}
 add(curve,count){
  const run={curve,count,start:this.intervals.length}
  for(let i=0;i<count;i++)this.intervals.push(run)
 }
 sample(t,method,out){
  const n=this.intervals.length,s=t*n
  const {curve,start,count}=this.intervals[Math.min(n-1,Math.floor(s))]
  return curve[method]((s-start)/count,out)
 }
 getPointAt(t,out){return this.sample(t,'getPoint',out)}
 getTangentAt(t,out){return this.sample(t,'getTangent',out)}
}

const padHalf=.24,cordRadius=.018
function lacing(k,supports,gold,ocean){
 const y=-.102,z=i=>node*span(i),path=new CordPath(),anchors=[]
 const middle=(z(1)+z(8))/2,slope=(z(8)-z(1))/(7*pitch)
 for(let j=0;j<=8;j++){
  const x=(j-4)*pitch,atPin=middle+slope*x-.095
  const from=j?centre(j)+padHalf:-3.5,to=j<8?centre(j+1)-padHalf:3.5
  if(j)path.add(new T.LineCurve3(new T.Vector3(centre(j)-padHalf,y,z(j)),new T.Vector3(from,y,z(j))),1)
  const knots=[[from,j?z(j):atPin],[x,atPin],[to,j<8?z(j+1):atPin]]
  for(let i=0;i<2;i++){
   const [a,c]=knots[i],[b,d]=knots[i+1],dx=(b-a)*.38
   path.add(new T.CubicBezierCurve3(new T.Vector3(a,y,c),new T.Vector3(a+dx,y,c),
    new T.Vector3(b-dx,y,d),new T.Vector3(b,y,d)),6)
  }
  if(j===0||j===8){
   const end=j===0?from:to
   for(const s of [-1,1])anchors.push([end,s*atPin])
  }
 }
 posts(supports,anchors,[[.055,.06,.128,-.166,ocean],[.054,.055,.041,y+.0205,gold]])
 const cordGeometry=new T.TubeGeometry(path,path.intervals.length,cordRadius,8,false)
 cordGeometry.deleteAttribute('uv')
 const twine=k.mat('#e9b967',1,.06,.74)
 for(const s of [-1,1]){
  const cord=k.mesh(cordGeometry,twine,[0,0,0],supports)
  cord.scale.z=s
  cord.name='wood-cord'
 }
 // Only the two cords and their end anchors are mounted at this stage.
 assembly(supports.children,'支承绳','沿金色细绳看，它绕开限位销，连起音条下的软支点。越往短音条那一头，两排支点越靠近，因为两个波节也离得更近。')
}

export function xylophone(k,[bar,force],step){
 k.grounded=true
 const {group,mat,box,soft,rod,cyl}=k
 const tone=barTone(bar,force),x=centre(bar)
 k.view([-.23,.13,.045,-.14][step],[.87,.53,1.14,.77][step],[.99,1.02,.99,1.01][step])
 const ink=mat('#142d45',1,.46,.32),ocean=mat('#13727d',1,.54,.28)
 const gold=mat('#ffbd59',1,.72,.27)
 const metal=mat('#ffffff',1,.48,.31)
 metal.vertexColors=true
 const pad=mat('#23303a',1,.08,.78)
 const frame=assembly(group(),'琴架与脚垫','翻到底面看，四只脚垫把琴架和桌面隔开。琴架托住两排支点和共鸣管，让音条中间留有上下弯动的空间。')
 const supports=assembly(group(),'两排软支点','从侧面看，软垫托在音条的两个波节处。每个波节离最近一端约为全长的 22.4%，这里上下移动很小，支撑对振动的阻碍也小。')
 const stops=assembly(group(),'音条限位销','从上方看，限位销和相邻音条之间留有小缝。销能挡住向旁边滑的音条，让音条上下振动时不容易互相碰撞。')
 // Flat seat against the rail saddle, round shoulders and a narrow crown.
 // The cord axis passes through the centre of each padded section.
 const section=new T.Shape([
  [-.036,-.044],[.036,-.044],[.045,-.03],[.045,.004],[.041,.021],
  [.028,.035],[.012,.043],[0,.046],[-.012,.043],[-.028,.035],
  [-.041,.021],[-.045,.004],[-.045,-.03]
 ].map(([x,y])=>new T.Vector2(x,y)))
 const eye=new T.Path()
 eye.absarc(0,0,cordRadius+.0025,0,2*PI,true)
 section.holes.push(eye)
 const sleeve=new T.ExtrudeGeometry(section,{depth:2*padHalf,bevelEnabled:false,curveSegments:6})
 sleeve.deleteAttribute('uv')
 sleeve.translate(0,0,-padHalf).rotateY(PI/2)
 const cushion=mergeVertices(sleeve,1e-8)
 sleeve.dispose()
 const pins=new T.InstancedMesh(turned([
  [0,0,'#142d45'],[.058,0,'#142d45'],[.058,.023,'#142d45'],[.05,.032,'#ffbd59'],
  [.036,.032,'#cad7e1'],[.036,.285,'#cad7e1'],[.05,.285,'#ffbd59'],
  [.05,.305,'#ffbd59'],[.044,.312,'#ffbd59'],[.023,.312,'#ffbd59'],
  [.023,.32,'#142d45'],[0,.32,'#142d45']
 ],20),metal,18)
 pins.name='wood-pins'
 stops.add(pins)
 lacing(k,supports,gold,ocean)
 const bolt=new T.CylinderGeometry(.047,.047,.015,6)
 const saddle=new RoundedBoxGeometry(.514,.084,.118,2,.015)
 saddle.deleteAttribute('uv')
 const saddles=new T.InstancedMesh(mergeVertices(saddle,1e-8),ocean,16)
 saddle.dispose()
 supports.add(saddles)
 const transform=new T.Matrix4()
 let pin=0,seatIndex=0
 for(const side of [-1,1]){
  // A gently tapered pair of rails, with small individual saddles at the nodes.
  const z=i=>side*node*span(i),slope=(z(8)-z(1))/(7*pitch)
  const middle=(z(1)+z(8))/2
  const rail=group([0,-.394,middle],frame)
  rail.rotation.y=-Math.atan(slope)
  const len=7.14*Math.hypot(1,slope)
  soft([len,.328,.34],ink,[0,0,0],rail,.047)
  soft([len-.084,.052,.015],ocean,[0,-.016,.1775*side],rail,.007)
  box([len-.14,.013,.011],gold,[0,.063,.1755*side],rail)
  for(let j=0;j<=8;j++){
   const u=(j-4)*pitch
   pins.setMatrixAt(pin++,transform.makeTranslation(u,-.23,middle+u*slope))
  }
  for(const i of [1,8]){
   // Seat the washers on the teal rail strip, normal to the tapered rail.
   const u=centre(i)*Math.hypot(1,slope)
   const g=group([u,-.016,.185*side],frame)
   g.position.applyQuaternion(rail.quaternion).add(rail.position)
   g.quaternion.copy(rail.quaternion)
   g.rotateX(side*PI/2)
   cyl(.079,.079,.018,gold,[0,.009,0],g)
   k.mesh(bolt,ink,[0,.0255,0],g)
  }
  for(let i=1;i<=8;i++){
   const a=group([centre(i),-.23,z(i)],supports)
   saddles.setMatrixAt(seatIndex++,transform.makeTranslation(centre(i),-.23+.042,z(i)))
   const support=k.mesh(cushion,pad,[0,.128,0],a)
   support.name='wood-support'
  }
 }
 const feet=[]
 for(const side of [-1,1]){
  const u=side*footX
  const dz=node*span(side<0?1:8)+.138
  soft([.325,.142,2*dz],ocean,[u,-.629,0],frame,.037)
  for(const s of [-1,1])feet.push([u,s*(dz-.159)])
 }
 // The rubber meets wider solid disks at both ends (y=-.731 and -.853).
 posts(frame,feet,[[.136,.136,.031,-.7155,gold],[.117,.135,.122,-.792,pad,true],[.149,.149,.025,-.8655,ink]])
 // Rear and underside bracing.
 for(const s of [-1,1]){
  rod([.1625-footX,-.634,s*.681],[footX-.1625,-.634,s*.46],.042,ink,frame)
 }
 resonators(k,frame,metal,ocean,ink)
 let active
 const pattern=grainPattern()
 const palette=['#874429','#a0532c','#b86232','#9b4a26','#b76637','#ad522b','#cc7a43','#ae5428']
 for(let i=1;i<=8;i++){
  const {note,length}=barTone(i,force),L=span(i)
  const wood=mat(i===bar?'#ffb13a':palette[i-1],1,.075,.355)
  wood.map=grain(note,L,pattern)
  const g=assembly(group([centre(i),top,0]),'音条 '+i+' · '+note,
   '长约 '+(100*length).toFixed(1)+' 厘米。敲击后，两端一起向上时，中间向下弯。材料和厚度相同，音条越短，振动越快，基音越高。')
  const piece=k.mesh(board(L,i===bar),wood,[0,0,0],g)
  piece.name='wood-bar-'+i;k.bind(g,0,i)
  if(i===bar)active=piece
 }
 const hammer=assembly(group([x,top+half+head+.54,1.75]),'琴槌','顺着细柄找到末端的套环，它把圆槌头固定在柄上。合拢后调大敲击力度，手柄摆动的角度变大，槌头也抬得更高。')
 const axis=new T.Vector3(0,.54,1.75).normalize()
 // Close the spherical striking surface directly against the ferrule.
 // Include the exact bottom tangent among the sampled latitudes.
 const joint=.079,seatY=Math.sqrt(head*head-joint*joint),contact=-Math.asin(axis.y),end=Math.acos(joint/head)
 const cap=Array.from({length:23},(_,i)=>{
  const a=i<=10?T.MathUtils.lerp(-PI/2,contact,i/10):T.MathUtils.lerp(contact,end,(i-10)/12)
  return new T.Vector2(head*cos(a),head*sin(a))
 })
 const hammerHead=k.mesh(new T.LatheGeometry(cap,32),mat('#14a59e',1,.13,.39),[0,-.54,-1.75],hammer)
 hammerHead.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis)
 hammerHead.name='wood-mallet'
 // The two exposed ends also need to be closed when inspected apart.
 // The shoulder bears on the flat rim, leaving clearance in the blind bore.
 const socketProfile=[[joint,0],[.059,0],[.052,-.007],[.052,-.083],[.048,-.087],[0,-.087]]
 const socket=k.mesh(new T.LatheGeometry(socketProfile.map(([r,y])=>new T.Vector2(r,seatY+y)),32),
  hammerHead.material,hammerHead.position,hammer)
 socket.quaternion.copy(hammerHead.quaternion)
 socket.name='wood-mallet-socket'
 assembly([hammerHead,socket],'圆槌头','看槌头敲在音条中间，随即弹开，让音条继续振动。同一根音条敲得更用力，振动幅度更大，声音更响，音高不变。')
 // Let the flared ferrule meet the sphere along a circle. Integrating
 // the seven raised grip rings into the section removes overlapping caps.
 const brass='#ffbd59',timber='#f6ca80',dark='#142d45',jade='#13727d'
 const stem=mat('#ffffff',1,.19,.37)
 stem.vertexColors=true
 const contour=[
  [joint,seatY,dark],[.081,.17,dark],[.08,.182,brass],
  [.065,.203,brass],[.049,.216,brass],[.047,.235,dark],[.049,.242,brass],
  [.049,.257,brass],[.037,.263,brass],[.035,.269,timber],[.032,.68,timber],
  [.041,1.38,timber],[.052,1.389,brass],[.061,1.4,brass],[.061,1.44,brass],
  [.064,1.447,jade]
 ]
 for(let i=0;i<7;i++){
  const d=1.487+.088*i
  contour.push([.064,d-.012,jade],[.07,d-.004,dark],[.07,d+.004,dark],[.064,d+.012,jade])
 }
 contour.push([.064,2.066,jade],[.066,2.071,brass],[.066,2.092,brass],
  [.055,2.103,brass],[.038,2.103,dark],[0,2.103,dark])
 const handle=k.mesh(turned(contour),stem,hammerHead.position,hammer)
 handle.name='wood-handle'
 handle.quaternion.copy(hammerHead.quaternion)
 const tenon=k.mesh(turned([
  [0,seatY-.078,timber],[.043,seatY-.078,timber],[.048,seatY-.073,timber],
  [.048,seatY-.008,timber],[.052,seatY-.004,brass],[.057,seatY,dark],[joint,seatY,dark]
 ]),stem,hammerHead.position,hammer)
 tenon.name='wood-handle-tenon'
 tenon.quaternion.copy(hammerHead.quaternion)
 k.bind(hammer,0,bar)
 const g=active.geometry,p=g.attributes.position,rest=p.array.slice()
 const n=g.attributes.normal,restNormal=n.array.slice()
 const length=span(bar),baseFrequency=barTone(1,1).frequency
 const weights=new Float64Array(p.count),slopes=new Float64Array(p.count)
 const sections=new Map()
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i)/length
  if(!sections.has(z))sections.set(z,[bend(z),(bend(z+.0001)-bend(z-.0001))/(.0002*length)])
  const section=sections.get(z)
  weights[i]=section[0];slopes[i]=section[1]
 }
 const direction=new T.Vector3()
 k.tick(t=>{
  const u=t*4%1
  hammer.rotation.x=(.21+.096*force)*sin(PI*u)
  const amplitude=force*.027*Math.exp(-3.8*u)*(1-u)**2*sin(2*PI*2.45*tone.frequency/baseFrequency*u)
  for(let i=0;i<p.count;i++){
   p.setY(i,rest[i*3+1]+amplitude*weights[i])
   direction.fromArray(restNormal,i*3)
   direction.z-=direction.y*amplitude*slopes[i]
   direction.normalize();n.setXYZ(i,direction.x,direction.y,direction.z)
  }
  p.needsUpdate=n.needsUpdate=true
  g.boundingBox=g.boundingSphere=null
 })
 k.label('第 '+bar+' 条 · '+tone.note,[x,top+half,span(bar)*.4],'#ffe2ac')
 if(step===0||step===2){
  const other=bar<=4?8:1
  k.label(other===8?'最短的音条':'最长的音条',[centre(other),top+half,-span(other)*.38],'#a2f4ee')
 }else{
  k.label(['','敲在中间','','力度 '+force+' 档'][step],[0,0,0],'#a2f4ee',hammerHead)
 }
}
