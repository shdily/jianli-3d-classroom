import * as T from 'three'
import {workshop,deck,pal,tau,PI,Y,Z} from './energy-kit.js'
import {panel,type} from './element-tools.js'
export {pal,PI,tau,X,Y,Z,elbow,trees,barrier,scaleBar,vec} from './energy-kit.js'

export const parameter=(label,min,max,step,value,unit='')=>({label,min,max,step,value,unit})
export const options=(label,list,value=0)=>({...parameter(label,0,list.length-1,1,value),options:list})
export const reading=(label,value,unit,digits=2)=>({label,value,unit,digits})
export const camera=(name,yaw,pitch,focus,height,note)=>({name,yaw,pitch,focus,height,note})
export const preset=(name,...values)=>({name,values})
export const rad=PI/180
export const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))

// Physical objects are batched inside their moving assemblies. Interactive items
// keep a distinct hierarchy even when most of the static details use one mesh.
export function terrain(k,width=11.2,depth=6.3){
 const w=workshop(k),floor=w.group()
 const {box,soft,rod,drum,ball,torus,group}=w
 if(width>0)deck(w,floor,width,depth)
 const labels=[]
 function tag(text,point,color,views,parent){
  const label=k.label(text,point,color,parent)
  labels.push([label.anchor,views])
  return label
 }
 function display(name,p,width,h,text,color=pal.aqua,parent,tilt=0,text2=''){
  const g=group(p,parent,[-tilt,0,0]);g.name=name
  soft([0,0,0],[width+.13,h+.125,.099],pal.steel,g)
  soft([0,0,.047],[width+.059,h+.053,.058],pal.navy,g)
  const readout=panel(k,name+' face',[0,0,.079],[width,h],[540,Math.round(540*h/width)],(ctx,w,v)=>{
   ctx.fillStyle=pal.ink;ctx.fillRect(0,0,w,v)
   type(ctx,text,w/2,text2?v*.327:v*.52,text2?v*.481:v*.75,color,750,'center',w*.95)
   if(text2)type(ctx,text2,w/2,v*.808,v*.267,pal.snow,570,'center',w*.95)
  },g)
  ;(k.readouts??=[]).push(readout)
  return g
 }
 function pulseDots(name,n,radius,color,parent,fn){
  if(!n)return
  const dot=new T.InstancedMesh(new T.SphereGeometry(1,9,6),k.basic(color),n)
  dot.name=name
  dot.frustumCulled=false
  dot.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(dot)
  const node=new T.Object3D()
  w.actions.push(t=>{
   for(let i=0;i<n;i++){
    node.scale.setScalar(radius)
    fn(node,i,t)
    node.updateMatrix();dot.setMatrixAt(i,node.matrix)
   }
   dot.instanceMatrix.needsUpdate=true
  })
  return dot
 }
 function scale(y0,y1,x,z,ticks,pointer,parent){
  const h=y1-y0,g=group([x,y0,z],parent)
  box([0,h/2,0],[.183,h+.122,.08],pal.ink,g)
  for(let j=0;j<=ticks;j++)box([j%5===0?0:-.026,h*j/ticks,.043],[j%5===0?.145:.085,.017,.01],pal.snow,g,undefined,'light')
  const marker=group([0,h*pointer,.069],g)
  box([0,0,0],[.282,.048,.033],pal.orange,marker,undefined,'light')
  return marker
 }
 function buoy(p,parent,color=pal.amber){
  const g=group(p,parent)
  drum([0,.04,0],.151,.1,pal.navy,g)
  drum([0,.1,0],.122,.099,color,g)
  torus([0,.091,0],.123,.012,pal.snow,g)
  drum([0,.278,0],.029,.352,pal.snow,g)
  ball([0,.457,0],.054,color,g,'light')
  return g
 }
 function cabin(p,parent,col=pal.blue){
  const g=group(p,parent)
  soft([0,.501,0],[1.18,1,.83],pal.snow,g)
  box([0,1.013,0],[1.287,.102,.928],col,g)
  for(let i=0;i<5;i++)box([-.46+.225*i,.679,.423],[.18,.348,.045],pal.navy,g)
  for(const dx of [-1,1])box([.599*dx,.679,0],[.035,.348,.593],pal.navy,g)
  box([-.16,.268,.427],[.299,.525,.069],pal.steel,g)
  rod([.44,1.03,.043],[.44,1.475,.043],.022,pal.steel,g)
  ball([.44,1.482,.043],.049,pal.red,g)
  return g
 }
 function finish(onView=()=>{}){
  return w.done(i=>{
   onView(i)
   for(const [anchor,indices] of labels)anchor.visible=!indices||indices.includes(i)
  })
 }
 return Object.assign(w,{floor,display,pulseDots,tag,scale,buoy,cabin,finish})
}

// Miniature hull centered at the waterline, pointed bow towards positive X.
export function vessel(w,p,parent,col=pal.orange){
 const {group,soft,box,ball,rod,drum,torus}=w
 const g=group(p,parent)
 const plan=new T.Shape()
 plan.moveTo(-1.134,-.397)
 plan.lineTo(.673,-.397)
 plan.quadraticCurveTo(1.126,-.352,1.299,0)
 plan.quadraticCurveTo(1.126,.352,.673,.397)
 plan.lineTo(-1.134,.397);plan.closePath()
 for(const [y,h,color] of [[-.189,.245,pal.navy],[.056,.132,col],[.188,.05,pal.snow]]){
  const geo=new T.ExtrudeGeometry(plan,{depth:h,bevelEnabled:false,curveSegments:7})
  geo.rotateX(-PI/2)
  w.put(geo,color,[0,y,0],[1,1,1],[0,0,0],g)
 }
 soft([-.41,.39,0],[.788,.315,.59],pal.snow,g)
 box([-.395,.6,0],[.722,.19,.594],pal.navy,g)
 soft([-.392,.714,0],[.854,.071,.669],col,g)
 for(let j=0;j<4;j++)box([-.694+j*.198,.591,0],[.03,.206,.632],pal.snow,g)
 for(const s of [-1,1]){
  for(let i=0;i<6;i++)rod([-.958+i*.347,.223,s*.327],[-.958+i*.347,.356,s*.327],.009,pal.steel,g)
  rod([-.98,.363,s*.327],[.789,.363,s*.327],.011,pal.snow,g)
  for(let i=0;i<3;i++)torus([-.809+i*.734,.063,s*.426],.078,.028,pal.ink,g,Z,undefined,20)
  drum([.674,.277,s*.157],.067,.143,pal.steel,g)
 }
 const antenna=group([-.434,.73,0],g)
 drum([0,.138,0],.024,.274,pal.steel,antenna)
 ball([0,.299,0],.044,pal.orange,antenna,'light')
 const radar=group([0,.196,0],antenna)
 soft([0,0,0],[.399,.058,.061],pal.snow,radar)
 w.actions.push(t=>{radar.rotation.y=t*2.185})
 return g
}
