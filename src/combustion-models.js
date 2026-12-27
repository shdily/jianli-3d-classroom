// Dynamic, idealised sectional teaching models. Coordinates measure the
// centres of the joints. Drawings are generated here, not from CAD meshes.
import * as T from 'three'
import {crankState,timingState} from './combustion.js'
import {ignition,pistonState} from './motor.js'
import {buildMotor,valveLift} from './motor-models.js'
import {fastenerKit} from './fasteners.js'
const {PI,sin,cos}=Math,TAU=2*PI
const v=a=>new T.Vector3(...a)
function finishes(k){
 const m=(color,t=.48)=>{const x=k.mat(color,1,t,.248);x.side=T.DoubleSide;return x}
 const steel=m('#d3e1ef',.71),navy=m('#183960'),edge=m('#6687aa',.64),ivory=m('#f2f9ff',.32)
 const blue=m('#165fe5',.31),gold=m('#ffac2e',.55),orange=m('#f85a17',.36),teal=m('#00a6aa',.33)
 const graphite=m('#253345',.64),copper=m('#aa591c',.36),cyan=k.basic('#23e0fa'),ink=k.basic('#11326f')
 const screw=fastenerKit(k,steel,navy)
 const disc=(g,x,y,z,r,h,m,n=48)=>{
  const o=k.mesh(new T.CylinderGeometry(r,r,h,n),m,[x,y,z],g);o.rotation.x=PI/2;return o
 }
 const tor=(g,p,r,t,mat)=>k.mesh(new T.TorusGeometry(r,t,10,64),mat,p,g)
 const radial=(g,x,y,z,r,n,size,mat)=>{
  const mesh=new T.InstancedMesh(new T.BoxGeometry(...size),mat,n)
  for(let j=0;j<n;j++){
   const a=TAU*j/n
   mesh.setMatrixAt(j,new T.Matrix4().makeRotationZ(-a).setPosition(x+r*sin(a),y+r*cos(a),z))
  }
  g.add(mesh);return mesh
 }
 const spindle=(g,y,r)=>{
  disc(g,0,y,.021,r,.138,gold)
  disc(g,0,y,.1,r*.824,.032,graphite)
  disc(g,0,y,.125,r*.673,.051,steel)
  disc(g,0,y,.157,r*.318,.016,navy,6)
  tor(g,[0,y,.154],r*.562,.009,ivory)
 }
 return {steel,navy,edge,ivory,blue,gold,orange,teal,graphite,copper,cyan,ink,screw,disc,tor,radial,spindle}
}
function crank(k,[r,L],step){
 const c=finishes(k),{navy,steel,blue,orange,gold,teal,graphite,ivory,copper,edge}=c
 const scale=.0141,R=r*scale,len=L*scale
 const rig=k.group([-.354,-len/2,0]),axis=R+.23
 // Fixed graduations and light alloy guide rails.
 const mount=k.group([0,0,-.301],rig)
 c.disc(mount,0,0,-.021,axis+.068,.138,navy)
 c.disc(mount,0,0,.055,axis+.037,.026,steel)
 c.tor(mount,[0,0,.073],axis-.005,.014,edge)
 c.radial(mount,0,0,.083,axis,60,[.011,.046,.012],graphite)
 c.radial(mount,0,0,.084,axis,12,[.025,.073,.016],blue)
 const fly=k.group([0,0,-.156],rig),slide=k.group([0,len,0],rig)
 c.disc(fly,0,0,0,axis-.056,.099,blue)
 c.tor(fly,[0,0,.05],axis-.094,.019,navy)
 for(let i=0;i<6;i++){
  const a=TAU*(i+.5)/6,x=R*.79*sin(a),y=R*.79*cos(a)
  c.disc(fly,x,y,.052,R*.228,.012,navy)
  c.tor(fly,[x,y,.063],R*.227,.009,steel)
  c.screw(fly,[(axis-.112)*sin(a),(axis-.112)*cos(a),.05],.032,[0,0,1],'轮毂')
 }
 const arm=k.group([0,0,.081],fly)
 k.soft([.196,R+.12,.092],orange,[0,R*.5,0],arm,.037)
 k.soft([.063,R*.58,.026],gold,[0,R/2,.051],arm,.012)
 c.disc(arm,0,0,.025,.133,.097,steel)
 c.disc(arm,0,0,.094,.087,.049,navy)
 c.disc(arm,0,0,.122,.043,.014,steel,6)
 // A rigid I-section connecting rod with independent big and small end bosses.
 const rod=k.group([0,0,.094],rig)
 k.soft([.184,len,.071],gold,[0,len*.5,0],rod,.019)
 for(const s of [-1,1])k.soft([.047,len-.155,.133],gold,[.083*s,len*.5,0],rod,.019)
 k.soft([.099,len-.431,.028],copper,[0,len*.51,.028],rod,.014)
 k.soft([.018,len-.522,.03],orange,[0,len*.51,.037],rod,.009)
 for(const [y,radius] of [[0,.188],[len,.134]])c.spindle(rod,y,radius)
 for(const q of [-1,1]){
  k.soft([.083,2*R+.578,.142],navy,[q*.432,len,-.06],rig,.02)
  k.soft([.031,2*R+.542,.038],steel,[q*.409,len,.02],rig,.012)
  for(const s of [-1,1]){
   const y=len+s*(R+.236)
   k.soft([.172,.144,.194],edge,[q*.454,y,-.079],rig,.024)
   c.screw(rig,[q*.45,y,.019],.046,[0,0,1],'导轨支座')
  }
 }
 k.soft([.749,.38,.272],ivory,[0,0,-.088],slide,.045)
 for(const side of [-1,1]){
  k.soft([.083,.381,.292],teal,[side*.329,0,-.069],slide,.025)
  k.soft([.036,.35,.029],steel,[side*.327,0,.084],slide,.01)
 }
 for(const y of [.123,.17])k.soft([.608,.023,.282],navy,[0,y,-.087],slide,.008)
 // A stationary ruler next to the slider, and a moving index level with the pin.
 const bar=1.033
 k.soft([.209,2*R+.126,.059],ivory,[bar,len,0],rig,.017)
 for(let j=0;j<=2*r;j+=5){
  const major=j%10===0,w=major?.166:.081
  k.box([w,.014,.026],major?navy:edge,[bar-.091+w/2,len+R-j*scale,.039],rig)
 }
 k.rod([.364,0,.085],[bar-.144,0,.085],.017,orange,slide)
 k.arrow([bar-.303,0,.086],[bar-.069,0,.086],orange,.024,slide)
 k.rod([bar+.23,len-R,0],[bar+.23,len+R,0],.013,teal,rig)
 for(const s of [-1,1])k.rod([bar+.151,len+R*s,0],[bar+.292,len+R*s,0],.014,teal,rig)
 k.label('行程 '+2*r+' mm',[bar+.231,len,.012],'#219993',rig)
 k.label('连杆 '+L+' mm',[0,len*.498,.132],'#e8ae22',rod)
 const gauge=k.label('曲柄 0°',[0,0,.123],'#f46d28',arm)
 const travel=k.label('下降 0 mm',[.35,0,.162],'#2bacde',slide)
 k.bind(slide,1,L===180?120:L+10)
 k.bind(fly,0,r===50?30:r+5)
 k.tick(t=>{
  const theta=(step+t)*PI/2,state=crankState(r,L,theta)
  fly.rotation.z=-theta
  slide.position.y=state.pin*scale
  rod.position.set(state.z*scale,state.y*scale,.094)
  rod.rotation.z=Math.asin(state.z/L)
  gauge.text='曲柄 '+Math.round(theta*180/PI)+'°'
  travel.text='下降 '+Number(state.descent.toFixed(2))+' mm'
 })
 k.view([-.27,-.124,.22,.018][step],[.131,.095,.168,.04][step],.982)
 return {rod,fly,slide,rig,scale}
}
function valves(k,[rpm,cylinder],step){
 const m=finishes(k),{steel,graphite,blue,orange,navy,ivory,edge,gold,teal}=m
 const g=k.group([0,-.04,0]),base=.439,bottom=-1.618
 // The camera faces the section between two inlet/outlet branches.
 k.mesh(new T.CylinderGeometry(.942,.942,base-bottom,70,1,true,PI/2,PI),navy,[0,(base+bottom)/2,0],g)
 for(const side of [-1,1]){
  const x=side*.986
  k.soft([.104,base-bottom+.05,.17],edge,[x,(base+bottom)/2,0],g,.022)
  k.soft([.021,base-bottom,.018],steel,[x-side*.029,(base+bottom)/2,.092],g,.009)
  for(let n=0;n<7;n++)k.soft([.257,.082,.481],n%2?steel:edge,[x+.091*side,-.023-n*.219,-.192],g,.022)
  k.soft([.423,.138,.451],navy,[side*1.047,.493,-.142],g,.022)
  k.soft([.241,.038,.096],steel,[side*.845,base,.042],g,.014)
 }
 const piston=k.group([0,-.175,0],g)
 k.cyl(.921,.916,.41,steel,[0,-.205,0],piston)
 for(let n=0;n<3;n++)k.ring(.921,.017,n===2?gold:graphite,[0,-.073-.051*n,0],piston)
 k.cyl(.744,.853,.027,ivory,[0,.009,0],piston)
 cIndex(k,m,piston)
 const gasMat=k.basic(['#159ee4','#4051f1','#ff871b','#cf755e'][step],.258)
 const gas=k.group([0,base,0],g)
 k.cyl(.917,.917,1,gasMat,[0,-.5,0],gas)
 const plug=k.group([0,.488,0],g)
 k.cyl(.123,.123,.456,steel,[0,.159,0],plug)
 k.mesh(new T.CylinderGeometry(.152,.152,.123,6),navy,[0,.347,0],plug)
 k.cyl(.061,.061,.088,ivory,[0,-.094,0],plug)
 k.cyl(.019,.019,.074,gold,[0,-.16,0],plug)
 for(let i=0;i<6;i++)k.ring(.097,.028,ivory,[0,.448+i*.064,0],plug)
 k.tube([[0,1.233,0],[.04,1.499,0],[0,1.726,-.239],[0,1.841,-.797]],.053,graphite,g)
 const light=k.glow([0,.226,.22],'#ff8619',.924,g)
 const acts=[]
 for(const s of [-1,1]){
  const x=s*.51,intake=s<0,color=intake?blue:orange
  const track=[[x,.507,0],[s*.715,.718,-.156],[s*1.114,.873,-.172],[s*1.571,1.089,-.264],[s*1.969,1.144,-.264]]
  const channel=k.tube(track,.173,color,g);channel.material=k.mat(intake?'#309aff':'#f36729',.37,.212,.2)
  for(let p of [1.681,1.933]){
   const end=k.cyl(.222,.221,.09,steel,[p*s,1.094+(p-1.66)*.146,-.264],g)
   end.rotation.z=1.73
  }
  const v=k.group([x,0,0],g)
  k.cyl(.034,.034,.891,steel,[0,.871,0],v)
  k.cyl(.121,.212,.075,color,[0,.448,0],v)
  k.cyl(.207,.203,.021,steel,[0,.404,0],v)
  k.cyl(.142,.142,.058,graphite,[0,1.237,0],v)
  k.cyl(.159,.149,.036,color,[0,1.274,0],v)
  const spring=k.tube(Array.from({length:91},(_,j)=>[.121*cos(TAU*j/15),j/90,.121*sin(TAU*j/15)]),.018,gold,g)
  spring.position.set(x,.764,0)
  k.cyl(.154,.154,.051,edge,[x,.742,0],g)
  const cam=k.group([x,1.585,0],g),shape=new T.Shape()
  for(let i=0;i<=100;i++){
   const a=TAU*i/100,rad=.269+valveLift(2*a,0)*1.357
   shape[i?'lineTo':'moveTo'](sin(a)*rad,-cos(a)*rad)
  }
  k.mesh(new T.ExtrudeGeometry(shape,{depth:.216,bevelEnabled:true,bevelSegments:3,bevelThickness:.01,bevelSize:.006}),color,[0,0,-.108],cam)
  m.disc(cam,0,0,0,.136,.293,graphite)
  m.disc(cam,0,0,.143,.089,.045,steel,8)
  m.disc(cam,0,0,.171,.051,.018,navy,6)
  m.disc(cam,0,-.21,.122,.032,.02,ivory)
  const points=[...track.slice().reverse(),[s*.432,.273,.147],[s*.613,-.064,.391],[s*.12,-.269,.36]]
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  const beads=Array.from({length:9},()=>k.ball(.044,intake?teal:orange,[0,0,0],g))
  const label=k.label(intake?'进气门':'排气门',[0,.446,.14],intake?'#279ae9':'#ec6f2d',v)
  const open=step===(intake?0:3)
  const phase=(intake?.5:3.5)*PI
  acts.push(a=>{
   cam.rotation.z=-(a-phase)/2
   const shift=1.357*valveLift(a,phase)
   v.position.y=-shift;spring.scale.y=.446-shift
   label.text=(intake?'进气门':'排气门')+(shift>.001?' · 开':' · 闭')
   for(const [i,b] of beads.entries()){
    b.visible=open&&shift>.009
    if(!b.visible)continue
    const f=((i/beads.length+a/PI*1.53)%1)
    path.getPointAt(intake?f:1-f,b.position)
    if(b.position.y<piston.position.y+.047)b.visible=false
   }
  })
  k.bind(cam,0,rpm>=4200?600:rpm+300)
 }
 k.label(cylinder+' 号缸 · '+phases(step),[0,-.258,.905],'#06b2b4',piston)
 k.label('凸轮轴 '+rpm/2+' r/min',[.526,1.677,.141],'#ef9c24',g)
 k.bind(piston,1,cylinder===4?1:cylinder+1)
 k.tick(t=>{
  const a=(step+t)*PI,{pin}=pistonState(a)
  piston.position.y=.126-.012-(1.474-pin)*1.394
  gas.scale.y=base-piston.position.y-.025
  for(const move of acts)move(a)
  light.visible=step===2
  light.material.opacity=Math.exp(-t*6)*.95
 })
 k.view([-.218,.126,-.132,.236][step],[.123,.084,.083,.161][step],1.118)
}
const phases=i=>['进气','压缩','做功','排气'][i]
function cIndex(k,m,p){
 m.disc(p,0,-.271,.889,.081,.081,m.graphite)
 m.disc(p,0,-.271,.934,.054,.029,m.gold)
}
function firing(k,[n,c],step){
 const state=timingState(n,c),order=state.order,current=order[step]
 const model=buildMotor(k,[n,c],step,true)
 model.setMode('flow')
 model.power.rear.visible=false
 model.center.position.set(0,.374,0)
 const seq=ignition.indexOf(c)*PI+TAU
 for(const [i,unit] of model.drive.cycles.entries()){
  const chosen=current===i+1
  unit.gas.visible=true
  const shade=chosen?'#fc8726':'#2c93b8'
  const x=unit.piston.position.x
  const post=k.group([x,1.012,0],model.center)
  k.ring(.402,.023,chosen?'#f76617':'#698aab',[0,-.285,0],post)
  const lens=k.ball(chosen?.114:.067,k.basic(shade),[0,0,.011],post)
  for(let s of [-1,1]){
   const rail=k.rod([x+s*.414,.688,0],[x+s*.414,-.377,0],.011,'#729abc',model.center)
   rail.material=k.mat('#7baace',.675)
  }
  if(chosen){
   k.label((i+1)+' 号缸做功',[0,.078,.09],'#fe6b20',post)
   k.glow([0,0,.038],'#ff8015',.815,post)
   k.tick(t=>lens.scale.setScalar(1+.24*Math.cos(PI*t)))
  }else k.label((i+1)+' 号',[0,.053,0],'#289bd2',post)
  k.bind(unit.piston,1,i+1)
 }
 k.tick(t=>model.driveAt(seq+PI*(step+Math.min(t,1-1e-9))))
 k.view([-.271,-.171,.16,.251][step],[.179,.135,.201,.191][step],1.18)
}
export const combustionModels={crank,valves,firing}
