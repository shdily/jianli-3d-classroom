import * as T from 'three'
import {workshop,tau,range,named} from './instrument-parts.js'
export {tau,range,named,rad,param,view,preset,val,choices} from './instrument-parts.js'
export const pi=Math.PI
export const at=(r,a,z=0,x=0,y=0)=>[x+r*Math.cos(a),y+r*Math.sin(a),z]
export function circle(r,x=0,y=0){
 const s=new T.Shape();s.absarc(x,y,r,0,tau,false)
 return s
}
export function hole(s,r,x=0,y=0){
 const p=new T.Path();p.absarc(x,y,r,0,tau,true)
 s.holes.push(p)
}
export const iconColor={blue:'#004ace',mint:'#007166',amber:'#a45005',red:'#ba291c'}
export function studio(k){
 const kit=workshop(k)
 const {mat,group,cyl,soft,box,ring,bolt,shape,text,steel,black,gold,white,chrome,face}=kit
 const slate=mat('#1b304c',1,.45,.26),cobalt=mat('#195dff',1,.29,.26),sky=mat('#5ecdf0',1,.35,.24)
 const lemon=mat('#ffc14a',1,.31,.24),orange=mat('#ff7827',1,.27,.23),turquoise=mat('#01c2ad',1,.31,.25)
 const opal=mat('#f4fbff',1,.33,.25),graphite=mat('#394d67',1,.54,.34)
 function foundation(width,depth,y,code,accent=cobalt){
  const g=group([0,y,0])
  soft([width-.12,.248,depth-.10],slate,[0,-.185,0],g,.082)
  soft([width-.08,.052,depth-.055],accent,[0,-.115,0],g,.025)
  soft([width,.092,depth],opal,[0,-.046,0],g,.044)
  for(const side of [-1,1])for(const edge of [-1,1]){
   const x=side*(width/2-.326),z=edge*(depth/2-.256)
   bolt([x,0,z],g,.063,'y')
   cyl('y',.132,.102,black,[x,-.348,z],g)
   ring('y',.127,.014,steel,[x,-.33,z],g)
  }
  for(let i=0;i<10;i++)box([.033,.09,.011],steel,[.5*width-.31-.087*i,-.222,depth/2-.048],g).rotation.z=-.36
  text(code,1.56,.129,[.991-width/2,-.223,depth/2-.046],g)
  return g
 }
 function bezel(r,p,g,accent=cobalt){
  const hub=group(p,g)
  cyl('z',r,.134,slate,[0,0,-.05],hub)
  ring('z',.92*r,.076*r,chrome,[0,0,.021],hub)
  cyl('z',.742*r,.046,steel,[0,0,.032],hub)
  ring('z',.652*r,.082*r,accent,[0,0,.059],hub)
  cyl('z',.497*r,.061,gold,[0,0,.079],hub,.436*r,6)
  cyl('z',.24*r,.013,black,[0,0,.11],hub,.24*r,6)
  return hub
 }
 function bar(a,b,w,d,m,g,round=.025){
  const h=Math.hypot(b[1]-a[1],b[0]-a[0])
  const beam=soft([h,w,d],m,[(a[0]+b[0])*.5,(a[1]+b[1])*.5,a[2]],g,round)
  beam.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0])
  return beam
 }
 function plate(s,depth,m,p,g,bevel=.02,n=24){
  const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:n})
  geo.translate(0,0,-depth/2)
  return k.mesh(geo,m,p,g)
 }
 function screen(lines,w,h,p,parent,turn=0){
  const g=group(p,parent)
  g.rotation.x=turn
  soft([w+.11,h+.11,.138],slate,[0,0,-.066],g,.054)
  soft([w+.036,h+.036,.069],steel,[0,0,-.025],g,.022)
  const readout=face(w,h,(ctx,W,H)=>{
   ctx.fillStyle='#09213c';ctx.fillRect(0,0,W,H);ctx.textBaseline='middle'
   const cell=(H*.91)/lines.length,cap=Math.min(cell*.6,W*.16)
   lines.forEach(([key,value,color],i)=>{
    const y=H*.05+cell*(.5+i)
    ctx.font='600 '+Math.round(cap*.78)+'px system-ui, sans-serif'
    ctx.fillStyle='#bad4f2';ctx.textAlign='left';ctx.fillText(key,W*.053,y,W*.374)
    ctx.font='700 '+Math.round(cap)+'px Menlo, monospace'
    ctx.fillStyle=color||'#54edd8';ctx.textAlign='right';ctx.fillText(value,W*.95,y,W*.51)
    if(i>0){ctx.fillStyle='#203b59';ctx.fillRect(W*.05,y-cell*.5,W*.9,2)}
   })
  },[0,0,.014],g,0,0,0,380)
  if(readout)(k.readouts??=[]).push(readout)
  return g
 }
 function support(x,y,z,top,w=.21,material=slate){
  const g=group([x,y,z])
  const R=w*1.3
  soft([w,top-y,w],material,[0,(top-y)*.5,0],g,.035)
  soft([w*2,.115,w*1.85],steel,[0,.061,0],g)
  cyl('y',R*.589,.095,chrome,[0,.16,0],g)
  for(const sign of [-1,1])bolt([sign*w*.783,.125,0],g,.033,'y')
  return g
 }
 return {...kit,slate,cobalt,sky,lemon,orange,turquoise,opal,graphite,bezel,foundation,bar,plate,screen,support}
}

// Involute flanks sampled between root and tip. The backlash and relieved
// root are graphical allowances, not a cutting profile or a tolerance spec.
export function gearOutline(teeth,module,inside=false,outer=0){
 const pitch=teeth*module/2,base=pitch*Math.cos(Math.PI/9),s=inside?-1:1
 const tip=pitch+s*.89*module,root=pitch-s*1.18*module
 const inv=r=>{const angle=Math.acos(Math.min(1,base/r));return Math.tan(angle)-angle}
 const half=r=>Math.PI/(2*teeth)*.956+s*(inv(pitch)-inv(r))
 const contour=inside?new T.Path():new T.Shape()
 let start=true
 for(let j=0;j<teeth;j++){
  const center=j*tau/teeth
  for(const sign of [-1,1])for(let i=0;i<=6;i++){
   const fraction=sign<0?i/6:1-i/6,r=root+fraction*(tip-root)
   const a=center+sign*half(r)
   const x=r*Math.cos(a),y=r*Math.sin(a)
   if(start)contour.moveTo(x,y)
   else contour.lineTo(x,y)
   start=false
  }
 }
 contour.closePath()
 if(!inside)return contour
 const body=circle(outer)
 body.holes.push(contour)
 return body
}
