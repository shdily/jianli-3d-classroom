import * as T from 'three'
import {texture} from './primitives.js'

export const tau=Math.PI*2
export const palette={navy:'#112c48',slate:'#385e7e',ink:'#172a43',silver:'#cad7e4',steel:'#7798b3',white:'#f1f7ff',azure:'#1962dc',teal:'#00abac',orange:'#ff7e2f',brass:'#e8ad54',red:'#e84440'}
export const pos=(x=0,y=0,z=0)=>[x,y,z]
export function hardware(k){
 const {soft,box,rod,mesh,cyl,group,mat}=k
 const c=palette,metal=mat(c.silver,1,.82,.27),satin=mat(c.steel,1,.62,.31),coated=mat(c.white,1,.27,.22),carbon=mat(c.navy,1,.45,.35)
 const gold=mat(c.brass,1,.68,.23),alloy=mat('#54677c',1,.83,.25)
 const font=(h=30,bold=600)=>bold+' '+h+'px "Helvetica Neue", "PingFang SC", sans-serif'
 const face=(w,h,draw,point,parent,px=960)=>{
  const height=Math.max(4,Math.round(px*h/w))
  const map=texture(px,height,draw)
  return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1}),point,parent)
 }
 function print(str,w,h,point,color=c.navy,parent,bg='',px=512){
  return face(w,h,(g,a,b)=>{
   if(bg){g.fillStyle=bg;g.fillRect(0,0,a,b)}
   g.fillStyle=color;g.font=font(b*.75,650);g.textAlign='center';g.textBaseline='middle';g.fillText(str,a/2,b*.52,a*.96)
  },point,parent,px)
 }
 function bolt(point,parent,r=.065,front=false){
  const head=group(point,parent)
  const ring=cyl(r*1.24,r*1.24,r*.23,satin,[0,0,0],head)
  mesh(new T.CylinderGeometry(r,r,r*.65,6),metal,[0,r*.43,0],head)
  mesh(new T.CylinderGeometry(r*.48,r*.45,r*.04,6),carbon,[0,r*.765,0],head)
  if(front)head.rotation.x=Math.PI/2
  return head
 }
 function deck(w,d,y,code,accent=c.azure,parent){
  const base=group([0,y,0],parent)
  for(const side of [-1,1])for(const row of [-1,1]){
   const x=side*(w*.5-.34),z=row*(d*.5-.32)
   cyl(.167,.184,.14,carbon,[x,-.44,z],base)
   cyl(.181,.182,.046,satin,[x,-.405,z],base)
   bolt([x,.005,z],base,.073)
  }
  soft([w-.13,.292,d-.11],carbon,[0,-.23,0],base,.09)
  soft([w-.054,.035,d-.04],accent,[0,-.18,0],base,.018)
  soft([w,.17,d],coated,[0,-.085,0],base,.08)
  print(code,1.34,.143,[-w*.5+.93,-.278,d*.5-.05],c.white,base)
  for(let i=0;i<11;i++)box([.032,.098,.014],alloy,[w*.5-.4-i*.081,-.27,d*.5-.046],base).rotation.z=-.25
  return base
 }
 function knob(point,r,parent,angle=0,col=c.azure){
  const g=group(point,parent)
  g.rotation.x=Math.PI/2
  cyl(r*1.21,r*1.18,r*.28,satin,[0,0,0],g)
  cyl(r,r,r*.87,col,[0,r*.44,0],g)
  const grips=group([0,r*.44,0],g)
  grips.rotation.y=angle
  for(let j=0;j<16;j++){
   const a=j*tau/16
   rod([r*Math.sin(a),-r*.3,r*Math.cos(a)],[r*Math.sin(a),r*.36,r*Math.cos(a)],.048*r,metal,grips)
  }
  cyl(r*.87,r*.87,r*.15,metal,[0,r*.88,0],g)
  box([r*.14,r*.06,r*.58],carbon,[0,r*.545,-r*.5],grips)
  return g
 }
 function readout(value,unit,point,w,h,parent,col='#69f0df'){
  const g=group(point,parent)
  soft([w+.09,h+.09,.13],metal,[0,0,-.06],g,.04)
  soft([w+.05,h+.04,.096],carbon,[0,0,-.03],g,.026)
  face(w,h,(ctx,a,b)=>{
   ctx.fillStyle='#0b2135';ctx.fillRect(0,0,a,b)
   ctx.font=font(b*.68,550);ctx.fillStyle=col;ctx.textBaseline='middle';ctx.fillText(value+'',.066*a,.518*b,a*.64)
   ctx.font=font(.39*b,600);ctx.textAlign='right';ctx.fillStyle='#d6edff';ctx.fillText(unit,a*.955,.565*b,a*.277)
  },[0,0,.022],g,540)
  return g
 }
 function gauge(r,max,value,point,parent,title,div=30){
  const g=group(point,parent)
  for(const [rad,h,z,m] of [[1,.36,-.17,carbon],[1.014,.084,.013,satin],[.952,.066,.066,metal],[.894,.044,.101,coated]]){
   cyl(r*rad,r*rad,r*h,m,[0,0,z*r],g).rotation.x=Math.PI/2
  }
  const angle=v=>(v/max-.5)*Math.PI*1.5
  face(r*1.78,r*1.78,(a,w,h)=>{
   a.translate(w/2,h/2);a.lineWidth=6
   a.strokeStyle='#1177ca';a.beginPath();a.arc(0,0,.473*w,-Math.PI*1.25,.25*Math.PI);a.stroke()
   const t=div/6
   for(let i=0;i<=div;i++){
    const p=angle(i/div*max),x=Math.sin(p),y=-Math.cos(p),big=i%t===0
    a.lineWidth=big?8:4;a.strokeStyle='#163251'
    a.beginPath();a.moveTo(x*w*.445,y*w*.445);a.lineTo(x*w*(big?.362:.407),y*w*(big?.362:.407));a.stroke()
    if(big){
     a.font=font(w*.077);a.fillStyle='#244265';a.textAlign='center';a.textBaseline='middle'
     a.fillText(String(Math.round(i/div*max)),x*w*.291,y*w*.291)
    }
   }
   a.fillStyle=c.slate;a.font=font(w*.093);a.fillText(title,0,h*.245,w*.39)
  },[0,0,.126*r],g,512)
  const p=group([0,0,.15*r],g);p.rotation.z=-angle(value)
  mesh(new T.CylinderGeometry(.009*r,.035*r,.875*r,8),c.red,[0,.327*r,0],p)
  cyl(.074*r,.084*r,.076*r,carbon,[0,0,.18*r],g).rotation.x=Math.PI/2
  return g
 }
 return {metal,satin,coated,carbon,gold,alloy,font,face,print,bolt,deck,knob,readout,gauge}
}
