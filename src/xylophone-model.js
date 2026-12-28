import * as T from 'three'
import {barTone} from './music.js'

const {PI,sin,cos,cosh}=Math
const width=.708,pitch=.847,half=.091,top=.035,head=.178
const centre=i=>(i-4.5)*pitch
const span=i=>barTone(i,1).length*12
const node=.275842 // distance from centre / length for the first free-free bending mode

// Symmetric free-free beam. Both ends move together, opposite the middle.
// Normalise the mode at an end, then slow time and magnify displacement.
const beta=4.730040745
function bend(z){
 return .5*(cosh(beta*z)/cosh(beta/2)+cos(beta*z)/cos(beta/2))
}
function assembly(o,name,note){
 o.userData.assembly={name,note}
 return o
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
function grain(note,length){
 const w=128,h=384,bytes=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i/w,y=j/h,p=x+.018*sin(8*y+x*9)+.004*sin(14*x-28*y)
  const a=(x-.5)*width,b=(y-.5)*length
  const col=Math.floor(a/.027+5.5),row=Math.floor((b-.383*length)/.027+3.5)
  const engraved=col>=0&&col<11&&col!==5&&stamp[note[col<5?0:1]].split('/')[row]?.[col%6]==='1'
  const dot=Math.hypot(a,b+.382*length)
  const g=engraved||dot<.029||Math.abs(dot-.067)<.008?32:208+14*sin(61*p)+9*sin(182*p+1.2)+6*cos(360*p)+4*sin(i*57+j*44)
  const k=(i+j*w)*4
  bytes[k]=g;bytes[k+1]=g;bytes[k+2]=g;bytes[k+3]=255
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
  p.setXYZ(i,q.x,q.y,q.z)
  uv.setXY(i,n.getY(i)>.5?.5+q.x/width:.05+.018*cos(q.x),.5+q.z/length)
 }
 return g
}

export function xylophone(k,[bar,force],step){
 const {group,mat,box,soft,rod,cyl,ball,ring}=k
 const tone=barTone(bar,force),x=centre(bar)
 k.view([-.23,.13,.045,-.14][step],[.87,.53,1.14,.77][step],[.99,1.02,.99,1.01][step])
 const ink=mat('#142d45',1,.46,.32),ocean=mat('#13727d',1,.54,.28)
 const gold=mat('#ffbd59',1,.72,.27),silver=mat('#cad7e1',1,.79,.23)
 const pad=mat('#23303a',1,.08,.78)
 const frame=assembly(group(),'琴架与脚垫','琴架托住音条。底部的四只脚垫把琴架与桌面分开。')
 const supports=assembly(group(),'两排软支点','每端向里约 22.4% 的位置是基频振动的波节。把支点放在这里，木条更容易振动。')
 const stops=assembly(group(),'音条限位销','限位销立在木条之间，保留两侧间隙，防止木条互相碰撞。')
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
   const a=group([u,-.23,middle+u*slope],stops)
   cyl(.036,.036,.285,silver,[0,.1425,0],a)
   cyl(.05,.05,.027,gold,[0,.2985,0],a)
   cyl(.023,.023,.008,ink,[0,.316,0],a)
  }
  for(let i=1;i<=8;i++){
   const a=group([centre(i),-.23,z(i)],supports)
   soft([.514,.084,.118],ocean,[0,.042,0],a,.015)
   const support=rod([-.24,.128,0],[.24,.128,0],.045,pad,a)
   support.name='wood-support'
  }
 }
 for(const side of [-1,1]){
  const u=side*3.28
  const dz=node*span(side<0?1:8)+.138
  soft([.325,.142,2*dz],ocean,[u,-.629,0],frame,.037)
  for(const s of [-1,1]){
   const z=s*(dz-.159)
   cyl(.136,.136,.031,gold,[u,-.7155,z],frame)
   cyl(.117,.135,.122,pad,[u,-.792,z],frame)
   cyl(.149,.149,.025,ink,[u,-.8655,z],frame)
  }
 }
 // Rear and underside bracing.
 for(const s of [-1,1]){
  rod([-3.117,-.634,s*.681],[3.117,-.634,s*.46],.042,ink,frame)
  for(const i of [1,8]){
   const u=centre(i),g=group([u,-.394,s*(node*span(i)+.188)],frame)
   g.rotation.x=s*PI/2
   cyl(.079,.079,.018,gold,[0,.009,0],g)
   k.mesh(new T.CylinderGeometry(.047,.047,.015,6),ink,[0,.0255,0],g)
  }
 }
 let active
 const palette=['#874429','#a0532c','#b86232','#9b4a26','#b76637','#ad522b','#cc7a43','#ae5428']
 for(let i=1;i<=8;i++){
  const {note,length}=barTone(i,force),L=span(i)
  const wood=mat(i===bar?'#ffb13a':palette[i-1],1,.075,.355)
  wood.map=grain(note,L)
  const g=assembly(group([centre(i),top,0]),'音条 '+i+' · '+note,
   '长约 '+(100*length).toFixed(1)+' 厘米。在材料、厚度相同的条件下，音条越短，基音越高。')
  const piece=k.mesh(board(L,i===bar),wood,[0,0,0],g)
  piece.name='wood-bar-'+i;k.bind(g,0,i)
  if(i===bar)active=piece
 }
 const hammer=assembly(group([x,top+half+head+.54,1.75]),'琴槌','槌头在木条中部敲一下就弹开，让木条继续振动。')
 const hammerHead=ball(head,mat('#14a59e',1,.13,.39),[0,-.54,-1.75],hammer)
 hammerHead.name='wood-mallet'
 const axis=new T.Vector3(0,.54,1.75).normalize()
 const point=d=>axis.clone().multiplyScalar(d).add(hammerHead.position)
 const collar=(a,b,r,m)=>rod(point(a),point(b),r,m,hammer)
 collar(.172,.26,.045,gold)
 collar(.26,1.39,.034,mat('#f6ca80',1,.11,.38))
 collar(1.39,1.444,.061,gold)
 collar(1.444,2.07,.064,ocean)
 collar(2.07,2.103,.064,gold)
 for(let i=0;i<7;i++){
  const grip=ring(.064,.006,ink,point(1.487+.088*i),hammer)
  grip.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis)
 }
 k.bind(hammer,0,bar)
 const g=active.geometry,p=g.attributes.position,rest=p.array.slice(),weights=[]
 for(let i=0;i<p.count;i++)weights.push(bend(p.getZ(i)/span(bar)))
 const n=g.attributes.normal,restNormal=n.array.slice()
 const slopes=weights.map((_,i)=>{
  const z=p.getZ(i)/span(bar)
  return (bend(z+.0001)-bend(z-.0001))/(.0002*span(bar))
 })
 const direction=new T.Vector3()
 k.tick(t=>{
  const u=t*4%1
  hammer.rotation.x=(.21+.096*force)*sin(PI*u)
  const amplitude=force*.027*Math.exp(-3.8*u)*(1-u)**2*sin(2*PI*2.45*tone.frequency/barTone(1,1).frequency*u)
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
