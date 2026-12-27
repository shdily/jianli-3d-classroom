import * as T from 'three'
import {wheelHeight} from './courses.js'
const PI=Math.PI,tau=2*PI
const reading=(value,precision)=>{
 const display=+value.toFixed(precision)
 return (Math.abs(display-value)<1e-9?'':'≈')+display
}
// Sweep the circular profile at equal increments of model time. The
// ordinary TubeGeometry resamples by arc length, which would make a timed
// draw range surge ahead or lag behind the cabin near the crests.
function timedCurve(k,point,slope,duration,radius,colour,trace=false){
 const rings=duration*8,sides=8,stride=3*sides
 const position=new T.BufferAttribute(new Float32Array((rings+1)*stride),3)
 const triangles=[]
 const profile=Array.from({length:sides},(_,i)=>[radius*Math.cos(i*tau/sides),radius*Math.sin(i*tau/sides)])
 function station(i,t){
  const [x,y,z]=point(t),angle=Math.atan(slope(t)),dx=-Math.sin(angle),dy=Math.cos(angle)
  for(let j=0;j<sides;j++){
   const [d,h]=profile[j]
   position.setXYZ(i*sides+j,x+d*dx,y+d*dy,z+h)
  }
 }
 for(let i=0;i<=rings;i++){
  station(i,duration*i/rings)
  if(!i)continue
  for(let j=0;j<sides;j++){
   const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides
   triangles.push(a,b,a+sides,b,b+sides,a+sides)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',position);geometry.setIndex(triangles)
 const mesh=k.mesh(geometry,k.basic(colour))
 mesh.name=trace?'sine-trace':'sine-reference'
 if(!trace)return mesh
 position.setUsage(T.DynamicDrawUsage)
 let previous=0
 const update=t=>{
  const end=Math.ceil(t*rings/duration)
  geometry.setDrawRange(0,end*sides*6)
  position.clearUpdateRanges()
  // Reset the former moving ring when moving either way through time.
  if(previous&&previous!==end){
   station(previous,duration*previous/rings)
   position.addUpdateRange(previous*stride,stride)
  }
  if(end){
   station(end,t)
   position.addUpdateRange(end*stride,stride)
  }
  position.needsUpdate=true
  previous=end
 }
 return {mesh,update}
}
const front=(obj)=>{obj.rotation.x=PI/2;return obj}
export function wheel(k,[a,T0],step){
 const {group,rod,ball,cyl,soft,mesh,label,glow,tick,mat,basic}=k
 const r=a*.225,x=-2.19,y=.16,z=.24
 const hub=group([x,y,z]),rim=group([0,0,0],hub)
 const white=mat('#ffdfb4',1,.43,.23),blue=mat('#076e73',1,.52,.24),carbon=mat('#342d27',1,.62,.24)
 const red=mat('#ff421b',1,.32,.24),cyan=mat('#08b4aa',1,.36,.22),orchid=mat('#fdae2f',1,.38,.19)
 const glass=mat('#0c3941',1,.69,.13),neon=basic('#47fff6'),purple=basic('#ffcf70'),coral=basic('#ff8252'),ice=basic('#d5f1ff')
 red.emissive.set('#c21e01');cyan.emissive.set('#004664');orchid.emissive.set('#9e3f00')
 const frontRing=(r,w,m,pos,group)=>mesh(new T.TorusGeometry(r,w,8,100),m,pos,group)
 for(const s of [-1,1]){
  const dz=s*.46
  for(const u of [-1,1]){
   const bottom=[x+u*.88,-1.94,z+dz],top=[x,y,z+dz*.9]
   rod(bottom,top,.085,blue)
   rod([bottom[0]+u*.062,bottom[1],bottom[2]+.04],[x+u*.05,y,z+dz*.9+.035],.017,neon)
   soft([.29,.25,.26],carbon,[bottom[0],-1.88,bottom[2]],undefined,.035)
   soft([.299,.04,.29],purple,[bottom[0],-1.80,bottom[2]],undefined,.014)
   rod([bottom[0],-1.9,bottom[2]],[x,-1.15,z+dz*.94],.034,white)
  }
  rod([x-.68,-1.41,z+dz*.96],[x+.68,-1.41,z+dz*.96],.052,white)
 }
 const deck=group([x,-2.05,z])
 for(const [r,h,yy,m] of [[1.63,.14,0,carbon],[1.57,.025,.077,neon],[1.53,.085,.123,blue],[1.4,.032,.17,carbon]]){
  const o=cyl(r,r+.029,h,m,[0,yy,0],deck);o.scale.z=.65
 }
 for(let j=0;j<11;j++){
  const a=(j-5)*.198
  const o=soft([.114,.039,.044],j%2?purple:neon,[1.62*Math.sin(a),.002,1.067*Math.cos(a)],deck,.012);o.rotation.y=a
 }
 const cabins=[],N=12
 for(let i=0;i<N;i++){
  const b=i*tau/N,px=r*Math.cos(b),py=r*Math.sin(b)
  for(const s of [-1,1]){
   const pos=[px,py,s*.16]
   rod([0,0,s*.135],pos,.015,i%3?white:cyan,rim)
   rod([px*.41,py*.41,s*.15],[r*.86*Math.cos(b+tau/N),r*.86*Math.sin(b+tau/N),s*.15],.009,purple,rim)
   rod(pos,[r*Math.cos(b+tau/N),r*Math.sin(b+tau/N),-s*.16],.012,blue,rim)
  }
  rod([px,py,-.22],[px,py,.2],.026,white,rim)
  const g=group([px,py,0],rim)
  cabins.push(g)
  if(i===0)g.name='observed-cabin'
  const m=i===0?red:[blue,orchid,cyan][i%3],unit=(.49+a*.08)*(i===0?1.19:1)
  g.scale.setScalar(unit)
  soft([.333,.294,.433],m,[0,0,.13],g,.069)
  soft([.297,.163,.463],i===0?mat('#7f2420'):glass,[0,.008,.134],g,.05)
  for(const s of [-1,1]){
   soft([.101,.07,.018],i===0?basic('#ffaf48'):basic(i%3===1?'#ffe4a9':'#6dfaf2'),[s*.069,.013,.372],g,.012)
   rod([s*.155,.11,.296],[s*.156,-.072,.298],.012,white,g)
  }
  soft([.34,.043,.432],i===0?coral:m,[0,.132,.13],g,.02)
  soft([.192,.017,.025],i===0?coral:neon,[0,-.101,.33],g,.006)
  if(i===0){
   frontRing(.265,.015,coral,[0,0,.385],g);glow([0,0,.14],'#ff540d',1,g)
   ball(.034,ice,[0,0,.388],g)
  }
 }
 for(const s of [-1,1]){
  frontRing(r,.048,s>0?blue:orchid,[0,0,s*.16],rim)
  frontRing(r+.015,.014,s>0?neon:purple,[0,0,s*.202],rim)
  frontRing(.84*r,.027,cyan,[0,0,s*.15],rim)
  frontRing(.79*r,.009,neon,[0,0,s*.156],rim)
 }
 const ledGeo=new T.SphereGeometry(.018,7,5)
 const leds=new T.InstancedMesh(ledGeo,ice,72);rim.add(leds)
 for(let i=0;i<72;i++){const th=i*tau/72;leds.setMatrixAt(i,new T.Matrix4().makeTranslation(r*.93*Math.cos(th),r*.93*Math.sin(th),.195))}
 rod([0,0,-.55],[0,0,.55],.155,blue,hub)
 for(const dz of [-.47,.47]){
  front(cyl(.233,.233,.12,carbon,[0,0,dz],hub));frontRing(.213,.018,neon,[0,0,dz+Math.sign(dz)*.062],hub)
 }
 front(cyl(.148,.148,.062,white,[0,0,.55],hub));frontRing(.11,.013,purple,[0,0,.585],hub)
 ball(.074,neon,[0,0,.577],hub);glow([0,0,.64],'#66daff',.54,hub)
 // The independent axis is real model time; the player speed only affects the demonstration.
 const start=.012,end=3.95,duration=90,scaleX=(end-start)/duration
 const point=t=>[start+scaleX*t,y+(wheelHeight(a,T0,t)-10)*.225,z]
 const line=basic('#7193bd',.68)

 for(let j=0;j<=9;j++)rod([start+j*10*scaleX,y-r-.15,z],[start+j*10*scaleX,y+r+.15,z],.005,line)
 for(const v of [y-r,y,y+r])rod([start,v,z],[end,v,z],.009,v===y?mat('#597395'):line)
 const path=Array.from({length:duration*8+1},(_,i)=>point(i/8))
 const positions=[],colors=[]
 for(let j=1;j<path.length;j++){
  const b=path[j],a=path[j-1]
  const vert=(p,t)=>{positions.push(p[0],t?p[1]:y,z-.02);colors.push(t?.12:.005,t?.95:.04,t?1:.36)}
  vert(a,true);vert(a,false);vert(b,false);vert(a,true);vert(b,false);vert(b,true)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 const slope=t=>a*.225*tau/T0*Math.cos(t*tau/T0)/scaleX
 const curve=timedCurve(k,point,slope,duration,.024,'#316da4')
 for(let j=0;j<=9;j++){
  const pos=point(10*j);ball(.034,ice,pos)
  if(j===0||j===9||j===6)glow(pos,'#32adff',.37)
 }
 const trace=timedCurve(k,point,slope,duration,.036,'#09b4b3',true),dot=group()
 dot.name='sine-live'
 ball(.079,basic('#dd461c'),[0,0,0],dot);frontRing(.114,.018,basic('#fa9b39'),[0,0,0],dot)
 const stops=[0,T0/4,T0*.75,T0,duration]
 const atTime=time=>{
  const t=Math.max(0,Math.min(duration,time))
  const n=t<=stops[1]?0:t<=stops[2]?1:t<=stops[3]?2:3
  return {seek:n+(t-stops[n])/(stops[n+1]-stops[n])}
 }
 const seekCurve=px=>atTime((px-start)/scaleX)
 seekCurve.planeZ=z
 for(const obj of [dot,curve,trace.mesh])k.dragXY(obj,seekCurve)
 let currentTime=stops[step]
 const seekCabin=(px,py)=>{
  if(Math.hypot(px-x,py-y)<r*.2)return
  const a=Math.atan2(py-y,px-x)
  const first=((a/tau)%1+1)%1*T0
  // On later turns, select the closest copy of the same angular position.
  // Retain the drag origin across chapter boundaries while the pointer is held.
  const turn=Math.max(0,Math.min(Math.floor((duration-first+1e-9)/T0),Math.round((currentTime-first)/T0)))
  currentTime=first+turn*T0
  return atTime(currentTime)
 }
 seekCabin.planeZ=z+.388*cabins[0].scale.x
 k.dragXY(cabins[0],seekCabin)
 const tether=rod([0,0,0],[1,0,0],.013,coral)
 tether.name='sine-link'
 const moving=label('观测舱',[0,0,.4],'#ffb58e',cabins[0]);moving.pin=[0,-58]
 const live=label('10 m',[0,0,0],'#80ffe8',dot);live.pin=[43,45]
 if(step===2)label(10+a+' m',point(T0/4),'#f6ffc0')
 if(step===0)label('轮心 10 m',[0,0,.6],'#ffe3ac',hub).pin=[-126,27]
 label('90 s',[end,y,z],'#cdf1ff').pin=[4,50]
 tick(u=>{
  const t=stops[step]+u*(stops[step+1]-stops[step])
  currentTime=t
  const b=t*tau/T0,f=point(t),cx=x+r*Math.cos(b)
  rim.rotation.z=b;cabins.forEach(g=>g.rotation.z=-b)
  dot.position.set(...f);live.text=reading(t,3)+' s · '+reading(wheelHeight(a,T0,t),2)+' m'
  const depth=.388*cabins[0].scale.x
  const v=new T.Vector3(f[0]-cx,0,-depth)
  tether.position.set((cx+f[0])*.5,f[1],z+depth*.5)
  tether.scale.y=v.length()
  tether.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
  trace.update(t)
 })
 k.view([.19,.06,.01,.08][step],[.12,.08,.035,.09][step],.963)
}
