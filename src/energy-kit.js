// Shared piece library for the campus dioramas. Batch rigid parts by shape,
// finish and parent. Independently rotating shafts keep their own batches.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const tau=Math.PI*2,PI=Math.PI,X='x',Y='y',Z='z'
export const pal={
 navy:'#173054',ink:'#1c2444',blue:'#1762cb',indigo:'#493ec5',sky:'#9bd8ff',teal:'#008f98',
 lagoon:'#06cbc5',aqua:'#77f8e4',silver:'#b0c7da',snow:'#ebf4ff',steel:'#4d6786',
 amber:'#ffb52e',lemon:'#ffeb82',orange:'#f36b22',red:'#e74224',copper:'#cd622c',
 leaf:'#3ab282',pine:'#107d78',mint:'#8dd59b',lime:'#c5e978',green:'#68c588',rock:'#718297'
}
export const vec=a=>a.isVector3?a.clone():new T.Vector3(...a)
const qrot=a=>a.isQuaternion?a.clone():new T.Quaternion().setFromEuler(new T.Euler(...a))
const up=new T.Vector3(0,1,0),forward=new T.Vector3(0,0,1)
export const axisY=axis=>axis===X?[0,0,-PI/2]:axis===Z?[PI/2,0,0]:[0,0,0]
const axisZ=axis=>axis===X?[0,PI/2,0]:axis===Y?[-PI/2,0,0]:[0,0,0]
export function elbow(points,bend=.14){
 const p=points.map(vec),path=new T.CurvePath()
 let prev=p[0]
 for(let i=1;i<p.length-1;i++){
  const a=p[i-1],b=p[i],c=p[i+1]
  const r=Math.min(bend,.47*b.distanceTo(a),.47*b.distanceTo(c))
  const start=b.clone().lerp(a,r/b.distanceTo(a)),end=b.clone().lerp(c,r/b.distanceTo(c))
  path.add(new T.LineCurve3(prev,start))
  path.add(new T.QuadraticBezierCurve3(start,b,end))
  prev=end
 }
 path.add(new T.LineCurve3(prev,p.at(-1)))
 return path
}
export function workshop(k){
 const shapes=new Map(),finishes=new Map(),buckets=new Map(),actions=[]
 const origin=[0,0,0],one=[1,1,1]
 const group=(pos=origin,parent=k.root,rot=origin)=>{
  const g=k.group(pos,parent);g.rotation.set(...rot);return g
 }
 const shape=(id,fn)=>{
  if(!shapes.has(id))shapes.set(id,fn())
  return shapes.get(id)
 }
 function finish(style='paint'){
  if(finishes.has(style))return finishes.get(style)
  const m=style==='light'?k.basic('#ffffff'):style==='metal'?k.mat('#ffffff',1,.58,.29):
    style==='matte'?k.mat('#ffffff',1,.04,.62):k.mat('#ffffff',1,.23,.32)
  m.side=T.DoubleSide
  finishes.set(style,m)
  return m
 }
 function put(g,c,p=origin,s=one,r=origin,parent=k.root,style='paint'){
  const mat=finish(style),id=[parent.id,mat.id,g.id].join('/')
  if(!buckets.has(id))buckets.set(id,{g,parent,mat,rows:[]})
  buckets.get(id).rows.push([new T.Matrix4().compose(vec(p),qrot(r),vec(s)),new T.Color(c)])
 }
 const box=(p,s,c,parent,r=origin,style)=>put(shape('box',()=>new T.BoxGeometry()),c,p,s,r,parent,style)
 const soft=(p,s,c,parent,r=origin,style)=>put(shape('soft',()=>new RoundedBoxGeometry(1,1,1,1,.052)),c,p,s,r,parent,style)
 const ball=(p,s,c,parent,style)=>put(shape('ball',()=>new T.SphereGeometry(1,12,8)),c,p,typeof s==='number'?[s,s,s]:s,origin,parent,style)
 function drum(p,r,h,c,parent,axis=Y,n=32,style){
  put(shape('drum'+n,()=>new T.CylinderGeometry(1,1,1,n)),c,p,[r,h,r],axisY(axis),parent,style)
 }
 function taper(p,rt,rb,h,c,parent,axis=Y,n=32,style){
  const scale=Math.max(rt,rb)
  put(shape('taper'+[rt/scale,rb/scale,n].join('_'),()=>new T.CylinderGeometry(rt/scale,rb/scale,1,n)),c,p,[scale,h,scale],axisY(axis),parent,style)
 }
 function rod(a,b,r,c,parent,n=10,style){
  const d=vec(b).sub(vec(a)),h=d.length()
  if(h<1e-7)return
  put(shape('drum'+n,()=>new T.CylinderGeometry(1,1,1,n)),c,vec(a).lerp(vec(b),.5),[r,h,r],
   new T.Quaternion().setFromUnitVectors(up,d.normalize()),parent,style)
 }
 function torus(p,r,t,c,parent,axis=Y,style,n=48){
  const ratio=+(t/r).toFixed(3)
  put(shape('tor'+ratio+'-'+n,()=>new T.TorusGeometry(1,ratio,7,n)),c,p,[r,r,r],axisZ(axis),parent,style)
 }
 function rim(p,r,h,c,parent,axis=Y,n=12,rad=.024,bore=0){
  if(bore)shell(p,r,h,r-bore,c,parent,axis,0,tau)
  else drum(p,r,h,c,parent,axis,40,'metal')
  const off=h/2+rad*.43
  for(let i=0;i<n;i++){
   const a=tau*i/n,u=Math.sin(a)*r*.86,v=Math.cos(a)*r*.86
   for(const f of [-off,off]){
    const d=axis===X?[f,u,v]:axis===Y?[u,f,v]:[u,v,f]
    drum(vec(p).add(vec(d)),rad,rad*.95,pal.snow,parent,axis,6,'metal')
   }
  }
 }
 // Open jacket with inner and outer skins, annular end faces and cut edges.
 function shell(p,r,h,t,c,parent,axis=Y,start=PI/2,span=PI,inside=pal.steel){
  const g=group(p,parent,axisY(axis))
  const skin=shape('skin'+[start,span],()=>new T.CylinderGeometry(1,1,1,48,1,true,start,span))
  put(skin,c,origin,[r,h,r],origin,g)
  put(skin,inside,origin,[r-t,h,r-t],origin,g,'metal')
  const ends=shape('ends'+[start,span,t/r],()=>new T.RingGeometry(1-t/r,1,48,1,start-PI/2,span))
  for(const sign of [-1,1])put(ends,pal.snow,[0,sign*h/2,0],[r,r,r],[-PI/2,0,0],g,'metal')
  if(span<tau)for(const a of [start,start+span]){
   const s=Math.sin(a),d=Math.cos(a)
   box([(r-t/2)*s,0,(r-t/2)*d],[t*.19,h,t],pal.snow,g,[0,a,0],'metal')
   for(let i=-3;i<=3;i++){
    const v=[(r-t/2)*s,h*i/8,(r-t/2)*d]
    ball(v,t*.29,pal.steel,g,'metal')
   }
  }
  return g
 }
 function pipe(curve,r,c,parent,n=72,sides=12,style){
  put(new T.TubeGeometry(curve,n,r,sides),c,origin,one,origin,parent,style)
  return curve
 }
 function pulse(path,r,c,count,speed,parent=k.root,offset=0){
  if(count<=0||speed<=0)return
  const geo=r>.2?shape('largePulse',()=>new T.TorusGeometry(1,.048,6,36)):shape('pulse',()=>new T.TorusGeometry(1,.22,5,14))
  const m=new T.InstancedMesh(geo,finish('light'),count)
  m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const pos=new T.Vector3(),next=new T.Vector3(),direction=new T.Vector3(),q=new T.Quaternion()
  const matrix=new T.Matrix4(),size=new T.Vector3(r,r,r*1.35)
  const n=Math.max(80,Math.ceil(path.getLength()*22))
  const points=path.getSpacedPoints(n)
  for(let i=0;i<count;i++)m.setColorAt(i,new T.Color(c))
  parent.add(m)
  actions.push(t=>{
   for(let i=0;i<count;i++){
    const f=((i/count+t*speed+offset)%1)*n,j=Math.floor(f)
    pos.copy(points[j]);next.copy(points[j+1])
    direction.subVectors(next,pos).normalize()
    pos.lerp(next,f-j)
    q.setFromUnitVectors(forward,direction)
    m.setMatrixAt(i,matrix.compose(pos,q,size))
   }
   m.instanceMatrix.needsUpdate=true
  })
 }
 function route(points,r,c,parent,color=pal.lemon,count=6,speed=.17,bend=.18){
  const path=elbow(points,bend)
  pipe(path,r,c,parent,Math.max(40,points.length*14))
  pulse(path,r*1.07,color,count,speed,parent)
  return path
 }
 // Twist the spanwise sections to make a cambered, tapered blade.
 // Axis of rotation is Y. Leading and trailing edges lie along Z.
 function vane(p,span,chord,thick,c,parent,a=0,hand=1,style='metal'){
  const geom=shape('blade'+hand,()=>{
   const v=[],idx=[],sections=7,profile=10
   for(let j=0;j<=sections;j++){
    const u=j/sections,twist=hand*(.78-.84*u)
    for(let i=0;i<profile;i++){
     const a=tau*i/profile,z=Math.cos(a)*(.55-.19*u),y=Math.sin(a)*.5+.42*(1-4*z*z)
     // Narrow the chord at the hub where the circumferential pitch is short.
     v.push(u,y*Math.cos(twist)-z*Math.sin(twist)*2.6,(.27+.73*u)*(z*Math.cos(twist)+.21*y*Math.sin(twist)+.16*hand*u*u))
     if(j===sections)continue
     const p=j*profile+i,q=j*profile+(i+1)%profile
     idx.push(p,p+profile,q,q,p+profile,q+profile)
    }
   }
   for(let i=1;i<profile-1;i++){
    const b=profile*sections
    idx.push(0,i,i+1,b,b+i+1,b+i)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals()
   return geo
  })
  put(geom,c,p,[span,thick,chord],[0,a,0],parent,style)
 }
 function bind(p,size,c,index,value,parent,rad=.035){
  const button=k.soft(size,c,p,parent,rad)
  k.bind(button,index,value)
  return button
 }
 function done(onView=()=>{}){
  for(const {g,parent,mat,rows} of buckets.values()){
   const batch=new T.InstancedMesh(g,mat,rows.length)
   rows.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)})
   parent.add(batch)
  }
  buckets.clear()
  const update=t=>{for(const fn of actions)fn(t)}
  update(0)
  onView(0)
  return {update,setView:onView}
 }
 return {k,group,box,soft,drum,rod,taper,rim,torus,shell,ball,vane,pipe,pulse,route,put,bind,actions,done}
}

// A layered ceramic podium with machined corners. All top heights are Y=0.
export function deck(w,g,width=11.8,depth=5.6){
 const {soft,box,drum}=w
 soft([0,-.27,0],[width-.16,.42,depth-.16],pal.navy,g)
 soft([0,-.127,0],[width,.22,depth],pal.silver,g)
 soft([0,-.047,0],[width-.07,.11,depth-.07],'#d6e3f2',g)
 for(const side of [-1,1]){
  for(let i=0;i<5;i++)box([side*(width/2-.57-i*.135),-.284,depth/2-.077],[.072,.115,.017],i===0?pal.amber:pal.sky,g,[0,0,-.25],'light')
  for(const f of [-1,1]){
   const x=side*(width/2-.55),z=f*(depth/2-.46)
   drum([x,.011,z],.055,.028,pal.steel,g,Y,6,'metal')
   drum([x,-.498,z],.213,.052,pal.silver,g)
   drum([x,-.573,z],.178,.102,pal.ink,g)
  }
  box([0,-.488,side*(depth/2-.562)],[width-2.011,.029,.078],pal.steel,g)
 }
 for(let j=0;j<9;j++)box([-.744+j*.186,-.49,0],[.083,.036,1.182],pal.steel,g)
}
export function scaleBar(w,g,x,z,length,share,left,right){
 const {box,soft}=w
 soft([x,.035,z],[length+.18,.073,.258],pal.navy,g)
 if(share>0)box([x-length*(1-share)/2,.077,z],[length*share,.017,.15],left,g,undefined,'light')
 if(share<1)box([x+length*share/2,.077,z],[length*(1-share),.017,.15],right,g,undefined,'light')
 for(let j=1;j<10;j++)box([x+length*(j/10-.5),.09,z],[.013,.013,j===5?.17:.074],pal.navy,g)
}
export function barrier(w,g,a,b,h=.26){
 const {rod}=w,u=vec(a),v=vec(b),n=Math.ceil(u.distanceTo(v)/.54)
 const move=(p,y)=>vec(p).add(new T.Vector3(0,y,0))
 for(let i=0;i<=n;i++){
  const x=u.clone().lerp(v,i/n)
  rod(x,move(x,h),.014,pal.steel,g,8)
 }
 for(const y of [h*.48,h])rod(move(u,y),move(v,y),.016,pal.amber,g,8)
}
export function trees(w,g,x,y,z,scale=1){
 const {drum,taper}=w
 drum([x,y+scale*.24,z],scale*.043,scale*.47,pal.copper,g,Y,7)
 for(let i=0;i<3;i++)taper([x,y+scale*(.39+i*.195),z],0,scale*(.27-.045*i),scale*.49,[pal.pine,pal.leaf,pal.mint][i],g,Y,8,'matte')
}
export function town(w,g,coverage=1,target){
 // A compact, deterministic neighbourhood. Each facade samples the same
 // fraction, so no individual lit window is meant to represent one lamp.
 const {soft,box,drum,bind}=w
 const blocks=[
  [-.89,-.87,.62,.74,1.45,pal.steel],[-.13,-.93,.71,.62,2.35,pal.blue],[.71,-.91,.7,.7,1.9,pal.teal],
  [-.79,.08,.86,.68,1.06,pal.teal],[.13,-.04,.65,.76,1.58,pal.indigo],[.83,.1,.53,.6,1.22,pal.steel],
  [-.69,.96,.77,.55,.69,pal.blue],[.33,.93,.82,.6,.9,pal.teal]
 ]
 soft([0,.035,0],[2.81,.15,3.23],pal.steel,g)
 for(const [j,[x,z,b,d,h,c]] of blocks.entries()){
  soft([x,.135,z],[b+.1,.12,d+.1],pal.snow,g)
  if(target)bind([x,.18+h/2,z],[b,h,d],c,target.index,target.value,g)
  else soft([x,.18+h/2,z],[b,h,d],c,g)
  box([x,h+.195,z],[b+.034,.059,d+.034],pal.snow,g)
  box([x-.07,h+.247,z-.08],[b*.53,.093,d*.45],pal.silver,g)
  if(j%2)drum([x+.08,h+.278,z+.051],.071,.105,pal.steel,g,Y,14)
  if(j===1||j===2){
   drum([x,h+.45,z],.019,.41,pal.silver,g,Y,8)
   drum([x,h+.67,z],.033,.05,pal.orange,g,Y,8,'light')
  }
  const rows=Math.max(2,Math.floor((h-.08)/.21))
  for(let i=0;i<rows;i++){
   const yy=.28+i*(h-.15)/rows
   for(let p=0;p<3;p++){
    const lit=((i*29+j*17+p*11)%97+.5)/97<coverage
    const color=lit?pal.lemon:'#173d61'
    for(const f of [-1,1]){
     box([x+(p-1)*b*.274,yy,z+f*(d/2+.004)],[b*.195,.102,.018],color,g,undefined,'light')
     box([x+f*(b/2+.004),yy,z+(p-1)*d*.274],[.018,.102,d*.195],color,g,undefined,'light')
    }
   }
  }
 }
 for(let i=0;i<8;i++)box([i*.32-1.08,.116,.526],[.154,.009,.032],pal.snow,g)
 for(const f of [-1,1])for(let i=0;i<4;i++)trees(w,g,f*1.27,.117,-1.12+i*.75,.42+(i%2)*.11)
 for(let i=0;i<6;i++)trees(w,g,-1.1+i*.41,.117,1.41,.49-(i%3)*.08)
}
