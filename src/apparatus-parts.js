// Shared hand-built hardware for the classroom experiments. Units, scales,
// dials and signal paths are defined in the individual experiments.
import * as T from 'three'
import {workshop,range,tau,named} from './instrument-parts.js'
export {tau,rad,range,named,view,val,param,choices,preset,joinRod} from './instrument-parts.js'
export const g=9.8
export function apparatus(k){
 const kit=workshop(k)
 const {mat,basic,group,mesh,soft,box,cyl,ring,bolt,fluted,white,black,steel,silver,chrome,gold,marine,text,face,pack}=kit
 const deep=mat('#123758',1,.48,.26),navy=mat('#123453',1,.18,.32),graphite=mat('#34475a',1,.61,.32)
 const cream=mat('#f5f5ef',1,.21,.29),opal=basic('#f5fbff'),ice=basic('#9df2ff'),aqua=mat('#08adbc',1,.33,.28)
 const ink=basic('#18324b'),air=mat('#7fe6f7',.128,.27,.11)
 function deck(width,depth,top,name,trim=aqua,x=0,z=0){
  const base=named(group([x,top,z]),'machine-base')
  soft([width,.191,depth],deep,[0,-.176,0],base,.086)
  soft([width-.045,.044,depth-.045],trim,[0,-.083,0],base,.019)
  soft([width-.088,.104,depth-.087],cream,[0,-.052,0],base,.049)
  for(const side of [-1,1])for(const row of [-1,1]){
   const x=side*(.5*width-.237),z=row*(.5*depth-.237)
   cyl('y',.146,.124,black,[x,-.306,z],base)
   ring('y',.142,.009,silver,[x,-.289,z],base)
   bolt([x,0,z],base,.044,'y')
  }
  text(name,Math.min(width*.46,1.877),.117,[0,-.183,depth/2+.003],base)
  for(const side of [-1,1])for(let i=0;i<6;i++){
   const x=side*(width*.5-.302-i*.088)
   box([.037,.054,.019],i===0?trim:graphite,[x,-.186,depth/2-.009],base).rotation.z=-.238
  }
  pack(base)
  return base
 }
 function stand(x,z,bottom,height,r=.064,p){
  const post=group([x,bottom,z],p)
  cyl('y',r,height,chrome,[0,height*.5,0],post)
  for(const [rad,h,y,m] of [[3.2,.084,.04,deep],[2.58,.091,.112,steel],[1.79,.103,.191,graphite],[1.1,.046,height,gold]]){
   cyl('y',r*rad,h,m,[0,y,0],post)
  }
  ring('y',r*2.46,.011,gold,[0,.132,0],post)
  return post
 }
 function collar(p,parent,r=.103,m=deep){
  const v=group(p,parent)
  cyl('y',r,.202,m,[0,0,0],v)
  for(const sign of [-1,1])ring('y',r,.008,steel,[0,sign*.061,0],v)
  cyl('z',.041,.081,steel,[0,0,r+.012],v)
  fluted('z',.062,.055,gold,[0,0,r+.068],v,14,chrome)
  return v
 }
 function lcd(str,w,h,p,parent,color='#92ffec'){
  const q=group(p,parent)
  soft([w+.068,h+.071,.06],graphite,[0,0,-.04],q,.025)
  soft([w+.015,h+.015,.049],ink,[0,0,-.014],q,.024)
  text(str,w*.931,h*.813,[0,0,.016],q,color)
  return q
 }
 function button(label,p,index,value,w=.411,col=marine,parent){
  const b=named(group(p,parent),'select-'+index+'-'+value)
  soft([w+.034,.231,.091],graphite,[0,0,-.027],b,.026)
  soft([w,.193,.097],col,[0,0,.007],b,.031)
  text(label,w*.849,.139,[0,0,.059],b)
  k.bind(b,index,value);pack(b)
  return b
 }
 // A separate rear panel keeps the fixings and vents readable when the
 // instrument or a single assembly is turned over for inspection.
 function rearPanel(parent,point,w,h,code){
  const back=group(point,parent)
  back.rotation.y=Math.PI
  soft([w,h,.032],graphite,[0,0,0],back,.015)
  const margin=Math.min(w,h)*.087
  for(const sx of [-1,1])for(const sy of [-1,1]){
   bolt([sx*(w/2-margin),sy*(h/2-margin),.017],back,Math.min(.039,margin*.54))
  }
  for(let i=0;i<6;i++){
   const y=(.301-i*.079)*h
   box([w*.635,h*.029,.006],black,[0,y,.019],back)
   box([w*.64,h*.007,.015],steel,[0,y+h*.017,.022],back)
  }
  text(code,w*.726,h*.116,[0,-.307*h,.018],back)
  return back
 }
 function arc(points,r,m,parent){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(new T.TubeGeometry(path,Math.max(32,points.length*2),r,8,false),m,[0,0,0],parent)
 }
 function helix(p,r,h,turns,wire,m,parent){
  const n=turns*18
  const points=range(n+1,i=>[p[0]+r*Math.cos(tau*i/18),p[1]-h*i/n,p[2]+r*Math.sin(tau*i/18)])
  return arc(points,wire,m,parent)
 }
 function dial(k,r,angle,unit,max,p,parent,color=marine,count=20){
  const d=group(p,parent),span=1.35*Math.PI
  cyl('z',r,.173,deep,[0,0,0],d)
  cyl('z',r*.933,.046,steel,[0,0,.096],d)
  cyl('z',r*.858,.02,opal,[0,0,.122],d)
  ring('z',r*.904,.014,chrome,[0,0,.117],d)
  const a=i=>span*(i/count-.5)
  for(let i=0;i<=count;i++){
   const size=i%5===0?.146:.069
   const x=Math.sin(a(i)),y=Math.cos(a(i))
   box([r*.016,size*r,.007],ink,[(.8-.5*size)*r*x,(.8-.5*size)*r*y,.142],d).rotation.z=-a(i)
   if(i%5===0)text(Number((max*i/count).toFixed(3))+'',r*.352,r*.179,[r*.546*x,r*.546*y,.143],d,'#16314a')
  }
  text(unit,r*.493,r*.171,[0,-.41*r,.143],d,'#123353')
  const hand=named(group([0,0,.175],d),'dial-hand')
  hand.rotation.z=-span*(angle/max-.5)
  cyl('y',.025,r*.821,color,[0,.28*r,0],hand,.005)
  cyl('z',r*.089,.065,graphite,[0,0,0],hand)
  pack(d)
  return d
 }
 return {...kit,deep,navy,graphite,cream,opal,ice,aqua,ink,air,deck,stand,collar,lcd,button,rearPanel,arc,helix,dial}
}
