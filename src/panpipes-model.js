import * as T from 'three'
import {pipeTone} from './music.js'

const pi=Math.PI,turn=2*pi
const origin=[0,0,0]
const part=(node,name,note)=>{
 node.userData.assembly={name,note}
 return node
}

// A pressure release at the mouth and a rigid stop at the foot give opposite
// displacement boundary conditions. s is distance from the stop divided by L.
export function pipeDisplacement(s,harmonic){
 return Math.sin(s*harmonic*pi/2)
}

function lathe(k,parent,points,material,half=false,grain=0){
 const geo=new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),half?32:64,half?pi/2:0,half?pi:turn)
 if(grain){
  const colors=[],uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++){
   const a=turn*uv.getX(i),v=uv.getY(i)
   const t=.84+.11*Math.cos(13*a+grain+.16*v)+.05*Math.sin(29*a+1.3*grain+v)
   colors.push(t,t**1.5,t**2)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 }
 return k.mesh(geo,material,origin,parent)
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
 const stop=.095
 k.view([-.17,.07,.015,.12][step],[.32,.18,.08,.21][step],1.02)
 for(let i=1;i<=8;i++){
  const voice=pipeTone(i,1),L=3.56*voice.length/reference
  const tube=part(k.group([xAt(i),mouth,0],pipes),'第 '+i+' 管 · '+voice.note,
   '管口到封底的有效长度约 '+(voice.length*100).toFixed(2)+' cm，基频约 '+voice.base.toFixed(2)+' Hz。')
  tube.name='pipe-'+i
  k.bind(tube,0,i)
  const selected=pipe===i
  const shell=lathe(k,tube,[[outer,-L],[outer,-.09],[outer,-.03]],i%2?amber:saffron,false,i)
  shell.name='sounding-length'
  lathe(k,tube,[[outer,-.03],[outer-.003,-.011],[outer-.014,0],[inner+.008,0],[inner,-.011],[inner,-.03]],selected?teal:ivory)
  lathe(k,tube,[[inner,-.03],[inner,-L]],dark)
  const basePlug=k.cyl(outer,outer-.006,stop,wood,[0,-L-stop/2,0],tube)
  basePlug.name='closed-foot'
  k.cyl(.16,.15,.017,brass,[0,-L-stop-.0085,0],tube)
  k.cyl(.108,.108,.012,navy,[0,-L-stop-.023,0],tube)
  for(const [y,h,m] of [[-.13,.056,selected?teal:wood],[-.2,.022,brass],[-L+.12,.104,selected?teal:navy],[-L+.042,.026,brass],[-L+.198,.021,brass]]){
   lathe(k,tube,[[outer,y-h/2],[outer+.008,y-h/2+.006],[outer+.008,y+h/2-.006],[outer,y+h/2]],m)
  }
  // The sliding collar identifies the active tube without blocking its bore.
  if(selected){
   const collar=k.ring(.284,.018,teal,[0,.068,0],tube)
   k.tick(u=>{collar.position.y=.078+.048*Math.sin(turn*3*u)})
  }
 }
 const frame=part(k.group(),'束带与横梁','前后两组横梁把音管固定在一起，管口敞开。')
 const middle=(xAt(1)+xAt(8))/2
 for(const y of [.99,.39]){
  for(const sign of [1,-1]){
   const z=sign*outer
   k.soft([4.55,.238,.097],navy,[middle,y,z+sign*.0485],frame,.025)
   for(const dy of [-.091,.091])k.box([4.46,.024,.011],brass,[middle,y+dy,z+sign*.1025],frame)
   for(let i=1;i<=8;i++){
    k.box([.086,.086,.012],i===pipe?teal:ivory,[xAt(i),y,z+sign*.103],frame).rotation.z=pi/4
    for(const dx of [-.154,.154]){
     k.box([.112,.015,.012],brass,[xAt(i)+dx,y,z+sign*.103],frame).rotation.z=Math.sign(dx)*.48
    }
   }
  }
  for(let i=0;i<=8;i++){
   const x=xAt(i)+spacing/2
   k.rod([x,y,-outer],[x,y,outer],.024,brass,frame)
   for(const sign of [-1,1]){
    k.rod([x,y,sign*.345],[x,y,sign*.361],.043,brass,frame)
    k.box([.042,.009,.004],navy,[x,y,sign*.363],frame).rotation.z=.64
   }
  }
 }
 // A separate longitudinal section has a wider bore for visibility. The
 // height keeps the same conversion from metres to scene units as the pipes.
 const L=3.56*length/reference,R=.37,r=.292
 const cut=part(k.group([2.17,-L/2,0]),'选中管的纵剖面','剖面横向放宽，便于观察空气。青色标记沿管轴往复，振幅放大、时间放慢。')
 k.bind(cut,0,pipe)
 lathe(k,cut,[[R,0],[R,L-.032],[R-.018,L],[r,L],[r,0],[R,0]],saffron,true,pipe)
 // The lip and two strips close the saw cut on either side.
 for(const side of [-1,1]){
  k.box([R-r,L-.032,.008],ivory,[side*(R+r)/2,(L-.032)/2,0],cut)
 }
 const plug=new T.CylinderGeometry(R,R,.1,36,1,false,pi/2,pi)
 k.mesh(plug,wood,[0,-.05,0],cut)
 k.box([2*R,.1,.01],navy,[0,-.05,0],cut)
 const sound=part(k.group(origin,cut),'空气位移与驻波','青色点沿轴向振动，金色线标出位移波节。右边曲线的横向偏移表示同一时刻的轴向位移。')
 const offsets=[]
 for(let j=0;j<=20;j++){
  const s=j/20,dy=pipeDisplacement(s,harmonic)
  // Diagram marks sit in front of the cut, clear of the solid end stop.
  const air=k.ball(.032,blue,[0,L*s,.11],sound)
  air.name='air-'+j
  offsets.push({air,s,dy})
 }
 const waveX=.879,amplitude=.334
 k.rod([waveX,0,0],[waveX,L,0],.009,ink,sound)
 // Nodes s=2j/n, odd harmonic n. The closed end is always a node.
 for(let j=0;j<=Math.floor(harmonic/2);j++){
  const y=2*j*L/harmonic
  k.rod([-.224,y,.055],[.224,y,.055],.013,brass,sound)
  k.ball(.044,brass,[waveX,y,0],sound)
 }
 const points=Array.from({length:61},(_,i)=>new T.Vector3(waveX,L*i/60,0))
 const geo=new T.BufferGeometry().setFromPoints(points)
 const profile=new T.Line(geo,new T.LineBasicMaterial({color:'#087876'}))
 profile.frustumCulled=false
 sound.add(profile)
 const outerMark=k.ball(.065,teal,[waveX,L,0],sound)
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
