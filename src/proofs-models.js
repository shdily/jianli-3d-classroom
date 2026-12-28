import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {proofsCalc as calc,choose,taylorAt} from './proofs.js'
import {trace,measure} from './lesson-trace.js'
const {PI,sin,cos,sqrt,round,min,max,abs,hypot}=Math
const tau=2*PI,deg=PI/180,O=[0,0,0],up=new T.Vector3(0,1,0)
const ink='#133558',slate='#498197',steel='#9bbdcf',snow='#f0fcff',pale='#cbeaf3',blue='#2375ec',sky='#33c9f6',teal='#0cb7ae',lime='#9de659',orange='#ff8a27',gold='#ffd353',coral='#f15055',purple='#835bea',rose='#de56a4'
const shades=[blue,teal,purple,sky,orange,rose,lime,coral]
const fmt=(x,n=3)=>+x.toFixed(n)
const mix=(a,b,t)=>a+(b-a)*t
const clamp=(x,a,b)=>max(a,min(b,x))
const around=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const ease=(u,a=0,b=1)=>{const t=clamp((u-a)/(b-a),0,1);return t*t*(3-2*t)}
const polar=(r,a,z=0)=>[r*cos(a),r*sin(a),z]
const named=(o,name,metadata={})=>{o.name=name;Object.assign(o.userData,metadata);return o}
function enamel(k,color,glow=.065){
 const m=k.mat(color,1,.205,.246)
 m.emissive.set(color);m.emissiveIntensity=glow
 return m
}
function disc(k,r,h,c,p,g,n=44){
 const o=k.mesh(new T.CylinderGeometry(r,r,h,n),c,p,g)
 o.rotation.x=PI/2
 return o
}
const rim=(k,r,d,c,p,g)=>k.mesh(new T.TorusGeometry(r,d,8,84),c,p,g)
function arc(k,r,start,end,c,p=O,g,width=.026){
 const o=k.mesh(new T.TorusGeometry(r,width,8,max(8,Math.ceil(abs(end-start)*24)),abs(end-start)||.0001),c,p,g)
 o.rotation.z=min(start,end)
 o.visible=abs(end-start)>.00001
 return o
}
function plate(k,pts,d,c,g,z=0){
 const shape=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))
 const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:2})
 const body=k.mesh(geo,enamel(k,c),[0,0,z-d*.5],g)
 const edge=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:ink,transparent:true,opacity:.48}))
 body.add(edge)
 return body
}
function lattice(k,lines,c,opacity=1,g=k.root){
 if(!lines.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(lines.flat(2),3))
 const obj=new T.LineSegments(geo,new T.LineBasicMaterial({color:c,transparent:opacity!==1,opacity}))
 g.add(obj);return obj
}
function dash(k,a,b,c,g,n=10,r=.012){
 for(let j=0;j<n;j++){
  const p=t=>a.map((e,i)=>mix(e,b[i],(j+t)/n))
  k.rod(p(0),p(.6),r,c,g)
 }
}
function beam(k,r,c,g){
 const node=k.mesh(new T.CylinderGeometry(r,r,1,12),c,O,g)
 const vector=new T.Vector3()
 return (a,b)=>{
  const d=vector.fromArray(b).sub(node.position.fromArray(a)),l=d.length()
  node.visible=l>.00001
  node.scale.y=max(l,.000001)
  if(node.visible){
   node.position.addScaledVector(d,.5)
   node.quaternion.setFromUnitVectors(up,d.normalize())
  }
 }
}
function cap(k,x,y,z,c=orange,r=.112,g){
 const o=k.group([x,y,z],g)
 disc(k,r*1.09,r*.39,ink,[0,0,-.035],o,30)
 rim(k,r*.86,r*.105,snow,[0,0,.004],o)
 k.ball(r*.7,enamel(k,c,.162),[0,0,.01],o)
 return o
}
// Drag constraints are defined in world coordinates. A thin, invisible
// pick surface lies exactly in the same plane as the visible control.
function handle(k,key,x,y,z,project,c=orange){
 const g=named(cap(k,x,y,z,c,.129),key)
 const pad=disc(k,.19,.008,k.basic(blue,0),[0,0,0],g,28)
 pad.material.visible=false
 project.planeZ=z
 k.dragXY(g,project)
 return g
}
function selector(k,{key,index,value,lo,hi,step=1,x=-2.9,y=-1.76,z=.16,w=5.8,name='',c=orange}){
 const parts=Math.round((hi-lo)/step)
 k.rod([x,y,z-.082],[x+w,y,z-.082],.029,slate)
 const f=v=>x+w*(v-lo)/(hi-lo)
 for(let i=0;i<=parts;i++){
  const v=lo+step*i
  const o=disc(k,.066,.041,v===value?gold:steel,[f(v),y,z-.063],undefined,18)
  k.bind(o,index,v)
 }
 const marker=handle(k,key,f(value),y,z,xx=>({[index]:lo+(xx-x)*(hi-lo)/w}),c)
 if(name)k.label(name,[0,0,.08],c,marker)
 return marker
}
function tickRail(k,x,y,w,n,z=-.09){
 k.soft([w+.23,.32,.136],ink,[x+w/2,y,z],undefined,.046)
 const lines=[]
 for(let i=0;i<=n*5;i++){
  const u=x+w*i/(n*5),m=i%5===0
  lines.push([[u,y+.139,z+.071],[u,y+(m?-.085:.04),z+.071]])
  if(m)k.box([.027,.226,.014],i%10===0?gold:snow,[u,y+.026,z+.081])
 }
 lattice(k,lines,pale,.97)
}
function outline(k,points,c=ink,r=.016,g){
 points.forEach((p,i)=>{if(i)k.rod(points[i-1],p,r,c,g)})
}
function track(k,pts,c,r=.031,g){
 const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'centripetal')
 return k.mesh(new T.TubeGeometry(curve,max(20,pts.length*2),r,9,false),c,O,g)
}
function triangleMarker(k,x,y,r,z,c=ink){
 outline(k,[[x,y+r,z],[x+r,y+r,z],[x+r,y,z]],c,.013)
}
function collapse(o,alpha){
 o.visible=alpha>.0001
 o.scale.setScalar(max(.001,alpha))
}
// Lift completely clear of the fixed piece before turning in the XY plane.
// Once the outlines touch without overlapping, lower into the final plane.
function lifted(t,height){
 return {turn:ease(t,.16,.84),lift:height*(ease(t,0,.16)-ease(t,.84,1))}
}
function commonbase(k,[m,n],s){
 k.view(.14,.158,1.095)
 const {count,a,b,total,f}=calc.commonbase(m,n)
 const w=6.04,x=-w/2,tile=w/count
 const origin=[1.18,.16,-1.15],depth=.218
 for(const row of [0,1,2]){
  const y=origin[row]
  const denom=[m,n,count][row]
  const c=[blue,orange,ink][row]
  const line=k.group([x,y,0])
  line.userData.assembly={name:['第一条分数带','第二条分数带','公共刻度带'][row],note:'同样长的单位 1 等分为 '+denom+' 份，每格表示 1/'+denom+'。'}
  k.soft([w+.186,.883,.244],ink,[w/2,0,-.194],line,.07)
  k.soft([w+.08,.782,.118],slate,[w/2,0,-.038],line,.048)
  const body=k.group(O,line)
  for(let i=0;i<denom;i++){
   const width=w/denom
   const color=row<2?(i===0?c:pale):steel
   const node=k.soft([width-.015,.622,.18],color,[(i+.5)*width,0,.097],body,.018)
   if(row<2)k.bind(node,row,denom===[6,7][row]?[2,3][row]:denom+1)
  }
  if(row<2){
   if(!s)measure(k,[[0,0,.492],[w/denom,0,.492]],{parent:line})
   const grip=handle(k,'fraction-'+row,x+w/denom,y,.307,xx=>({[row]:w/max(.05,xx-x)}),c)
   k.label('1/'+denom,[0,0,.05],c,grip).pin=[0,row?1:-1]
   if(s>=1){
    // Keep the original boundaries visible when the common subdivision
    // grows in. One mesh per family keeps the fine ticks legible on phones.
    const stride=count/denom
    for(const major of [true,false]){
     const pieces=[]
     for(let j=1;j<count;j++)if((j%stride===0)===major)
      pieces.push(new T.BoxGeometry(major?.046:.024,major?.681:.44,.012).translate(j*tile,0,0))
     if(!pieces.length)continue
     const geometry=mergeGeometries(pieces,false)
     const ticks=named(k.mesh(geometry,k.basic(major?ink:'#39677d'),[0,0,.194],line),
      major?'original-ticks':'common-ticks',{row})
     if(s===1&&!major)k.tick(u=>{ticks.scale.y=.04+.96*ease(u)})
    }
    // A row already on the common scale has no new divisions to grow.
    if(s===1&&stride===1)measure(k,[[0,.351,.283],[w,.351,.283]],{parent:line,color:gold,radius:.052})
   }
  }
 }
 const parts=named(k.group(),'unit-total',{count,a,b,total})
 parts.userData.assembly={name:'合并后的分数条',note:'蓝色 '+a+' 格与橙色 '+b+' 格首尾相接，共占 '+total+'/'+count+'。'}
 for(let j=0;j<total;j++){
  const first=j<a,srcY=first?origin[0]:origin[1],dstX=x+(j+.5)*tile
  const node=k.soft([tile-.015,.625,depth],first?blue:orange,[dstX,origin[2],.31],parts,.022)
  node.visible=s>=2
  if(s===2)k.tick(u=>{
   // Align the orange row to the right of the blue one before moving down.
   const {turn,lift}=lifted(u,.328)
   const dx=first?0:a*tile*(1-ease(turn,0,.39))
   node.position.set(dstX-dx,mix(srcY,origin[2],ease(turn,.39,1)),.31+lift)
  })
 }
 tickRail(k,x,-1.738,w,count,-.185)
 if(s===3)measure(k,[[x,origin[2],.524],[x+total*tile,origin[2],.524]])
 k.label(s>=2?'合计 '+f:'每小格 1/'+count,[x+(s>=2?total:count*.7)*tile,origin[2],.35],teal)
}
function fracproduct(k,[x,y],s){
 k.view(-.31,.32,1.015)
 const pitch=.858,left=-2.145,bottom=-1.716
 k.soft([4.62,3.738,.252],ink,[0,0,-.194])
 for(let i=0;i<5;i++)for(let j=0;j<4;j++){
  const kept=i<x&&j<y,shade=i<x?teal:pale
  const cell=named(k.soft([pitch-.044,pitch-.044,.233],s>=2&&kept?blue:shade,[left+(i+.5)*pitch,bottom+(j+.5)*pitch,.03]),'cell-'+i+'-'+j,{kept})
  if(s>=1&&j<y)k.soft([pitch-.086,.086,.065],orange,[0,-.31,.132],cell,.023)
  if(kept&&s>=2){
   disc(k,.117,.024,gold,[0,.025,.126],cell,24)
   k.tick(u=>{cell.position.z=.03+.317*(s===2?ease(u,.09*(i+j),.5+.09*(i+j)):1)})
  }
  k.bind(cell,i<4?0:1,i<4?i+1:Math.min(3,j+1))
 }
 const a=left+x*pitch,b=bottom+y*pitch
 if(!s)measure(k,[[left,1.995,.328],[a,1.995,.328]])
 if(s===1)measure(k,[[-2.464,bottom,.328],[-2.464,b,.328]])
 if(s===3)measure(k,[[left,bottom,.65],[a,bottom,.65],[a,b,.65],[left,b,.65],[left,bottom,.65]])
 k.rod([left,1.995,.086],[a,1.995,.086],.047,teal)
 k.rod([-2.464,bottom,.086],[-2.464,b,.086],.047,orange)
 const width=handle(k,'selected-columns',a,1.995,.142,xx=>({0:(xx-left)/pitch}),teal)
 const height=handle(k,'selected-rows',-2.464,b,.142,(_,yy)=>({1:(yy-bottom)/pitch}))
 k.label(x+'/5',[0,0,.096],teal,width)
 k.label(y+'/4',[0,0,.096],orange,height)
 if(s>=2)k.label('重叠 '+x*y+' 格',[left+pitch*x/2,bottom+pitch*y/2,.509],blue)
}
function scissors(k,[a,b,h],s,id){
 const tri=a===0
 const off=tri?1.44:.5,unit=min(6.57/(a+b+off),3.22/h)
 // A rotating outer corner can temporarily exceed both rest-state heights.
 const rotationZoom=min(1.02,4.22/(hypot(a+b+off,h)*unit))
 const x0=(s<1?-b/2:-(a+b+off)/2)*unit,y0=-h*unit*.5
 const x=n=>x0+n*unit,y=n=>y0+n*unit
 k.view(.124,.163,s===1?rotationZoom:1.02)
 const vertices=[[x(0),y(0)],[x(b),y(0)],[x(off+a),y(h)]]
 if(!tri)vertices.push([x(off),y(h)])
 const base=named(plate(k,vertices,.20,blue),id+'-base',{vertices})
 base.userData.assembly={name:tri?'原三角形':'原梯形',note:'垂直高度是 '+h+' cm。取一块与它全等的拼片，拼成的面积将加倍。'}
 const pivot=[x((b+a+off)*.5),0,0]
 const second=k.group(pivot)
 const copy=named(plate(k,vertices.map(([xx,yy])=>[xx-pivot[0],yy]),.20,orange,second),id+'-copy',{pivot})
 copy.userData.assembly={name:'全等副本',note:'绕拼接边中点转 180° 后贴合。副本与原图等大，合并后的底长是 '+(a+b)+' cm。'}
 const settle=t=>{
  second.rotation.z=-PI*ease(t,0,.82)
  second.position.z=.428*(1-ease(t,.82,1))+.104*sin(PI*t)
 }
 // Rigid rotation is about the midpoint of the joining side. The lift
 // keeps the congruent copy clear of the original during the turn.
 if(s===0)second.visible=false
 else if(s===1)k.tick(u=>settle(ease(u,.04,.93)))
 else settle(1)
 for(const [xx,yy] of vertices)disc(k,.045,.034,pale,[xx,yy,.115])
 if(s>=1){
  rim(k,.145,.023,gold,[...pivot.slice(0,2),.203])
  disc(k,.088,.05,ink,[...pivot.slice(0,2),.203])
  k.label('旋转中心',[...pivot.slice(0,2),.23],purple)
 }
 const z=.188
 dash(k,[x(off),y(0),z],[x(off),y(h),z],snow,undefined,13,.018)
 triangleMarker(k,x(off),y(0),.119,z,ink)
 const d=tri?0:1
 const point=handle(k,'side-width',x(b),y(0),z,q=>({[d]:(q-x0)/unit}),orange)
 k.label('底 '+b+' cm',[0,0,.047],orange,point)
 const top=handle(k,'side-height',x(off),y(h),z,(_,q)=>({[d+1]:(q-y0)/unit}),teal)
 k.label('高 '+h+' cm',[0,0,.047],teal,top)
 if(!tri){
  const small=handle(k,'upper-base',x(a+off),y(h),z,q=>({0:(q-x0)/unit-off}),sky)
  k.label('上底 '+a+' cm',[0,0,.04],blue,small)
 }
 if(s>=2){
  const lineY=y0-.245
  k.rod([x(0),lineY,.055],[x(a+b),lineY,.055],.021,ink)
  for(const X of [x(0),x(a+b)])k.box([.04,.152,.044],ink,[X,lineY,.055])
  k.label('拼后 '+(a+b)*h+' cm²',[x((a+b)*.484),lineY,.12],blue)
 }
 if(s===0||s===2)measure(k,[[x(off),y(0),.384],[x(off),y(h),.384]])
 if(!tri&&s===0)for(const j of [0,1])measure(k,[[x(j*off),y(j*h),.384],[x(j?off+a:b),y(j*h),.384]],{color:orange})
 if(s===3)measure(k,[...vertices,vertices[0]].map(([x,y])=>[x,y,.384]))
}
const doubletriangle=(k,[b,h],s)=>scissors(k,[0,b,h],s,'doubletriangle')
const trapezoid=(k,values,s)=>scissors(k,values,s,'trapezoid')

function rimroll(k,[d,n],s){
 k.view(-.166,.21,1.048)
 const r=6.08/(tau*n+1.36),L=tau*r*n,start=-L*.5,y=-.615
 const wheel=named(k.group([start,y+r,0]),'measuring-wheel',{r,L})
 disc(k,r,.338,ink,O,wheel,80)
 disc(k,.903*r,.365,steel,O,wheel,80)
 disc(k,.81*r,.38,blue,O,wheel,80)
 rim(k,.731*r,.014,snow,[0,0,.2],wheel)
 for(let j=0;j<12;j++){
  const a=j*tau/12
  k.rod(polar(.25*r,a,.222),polar(.61*r,a,.222),.04*r,sky,wheel)
 }
 for(let j=0;j<36;j++){
  const a=j*tau/36
  k.rod(polar(.94*r,a,.173),polar(r*.991,a,.173),.009,j%3===0?gold:snow,wheel)
 }
 k.rod([0,-r,.224],[0,r,.224],.034,gold,wheel)
 cap(k,0,0,.258,gold,.148*r,wheel)
 const mark=named(k.ball(.115*r,enamel(k,orange),[0,-r,.276],wheel),'contact-point')
 k.bind(wheel,1,n===2?1:2)
 k.soft([L+.903,.31,.872],ink,[0,y-.186,0])
 for(let j=0;j<n;j++){
  const span=L/n,x=start+j*span
  tickRail(k,x,y-.511,span,d,.074)
  k.label((j+1)*d+'π cm',[x+span,y-.423,.393],j?purple:teal)
 }
 for(let j=0;j<=n;j++)disc(k,.062,.048,orange,[start+j*L/n,y,.42])
 const stripe=beam(k,.029,teal)
 if(!s)measure(k,[[0,r,.492],[0,-r,.492]],{parent:wheel})
 if(s===2||s===3&&n===1)measure(k,[[start,y,.547],[start+L/n,y,.547]])
 k.tick(t=>{
  const turns=s===0?0:s===1?ease(t):s===2?1:1+ease(t)*(n-1)
  const theta=turns*tau
  wheel.rotation.z=-theta;wheel.position.x=start+r*theta
  stripe([start,y,.371],[start+r*theta,y,.371])
 })
 k.label('轮缘标记',[0,0,.138],orange,mark)
 selector(k,{key:'diameter',value:d,index:0,lo:2,hi:5,y:1.584,x:-1.53,w:3.06,z:.06,c:blue,name:'直径 '+d+' cm'})
}
function polygonangles(k,[n],s){
 k.view(-.129,.14,1)
 const r=1.78,pts=around(n,i=>polar(r,PI/2+i*tau/n,.04))
 const center=-.5
 const h=k.group([center,.189,0])
 const m=n-2,anchor=pts[0]
 if(!s)for(const v of pts.slice(2,-1))measure(k,[anchor,v].map(([x,y])=>[x,y,.42]),{parent:h,radius:.061})
 if(s===3)measure(k,[...pts,anchor].map(([x,y])=>[x,y,.42]),{parent:h})
 const parts=[]
 for(let i=0;i<m;i++){
  const verts=[anchor,pts[i+1],pts[i+2]]
  const centroid=[0,1].map(a=>verts.reduce((sum,v)=>sum+v[a],0)/3)
  const part=named(k.group(O,h),'sector-'+i,{vertices:verts,centroid})
  plate(k,verts,.173,s===0?blue:shades[i%shades.length],part)
  pts.slice(i+1,i+3).forEach(([x,y])=>k.rod([0,r,.095],[x,y,.095],.015,pale,part))
  const [cx,cy]=centroid
  const spot=disc(k,.075,.034,s===0?sky:ink,[cx,cy,.119],part,24)
  k.bind(spot,0,n===10?4:n+1)
  parts.push(part)
 }
 for(let i=0;i<n;i++){
  const [x,y]=pts[i],p=k.group([x,y,.118],h)
  cap(k,0,0,.004,i===0?orange:teal,i===0?.124:.072,p)
  if(s>=2){
   const a=PI/2+tau*i/n+PI,b=(n-2)*PI/(2*n)
   arc(k,.236,a-b,a+b,gold,[0,0,.029],p,.028)
  }
 }
 if(s===1||s===2)k.tick(t=>parts.forEach((part,i)=>{
  const [cx,cy]=part.userData.centroid
  const amount=s===1?ease(t,.019*i,.77+.019*i):1-ease(t)
  part.position.set(.116*amount*cx,.096*amount*cy,.049*(i%2)*amount)
 }))
 k.label('同一顶点',[0,r,.2],orange,h)
 k.label((n-2)+' 个三角形',[-.4,-.68,.16],blue,h)
 if(s>=2)k.label('内角和 '+(n-2)*180+'°',[1.24,.79,.15],teal,h)
 selector(k,{key:'n-gon',index:0,value:n,lo:4,hi:10,y:-1.97,x:-1.98,w:3.96,z:.22,c:purple,name:n+' 边形'})
}
function squaregap(k,[a,b],s){
 k.view(.185,.206,1.017)
 const unit=min(.504,6.3/(a+b)),left=-a*unit/2,lower=-a*unit/2
 const midY=lower+(a-b)*unit,cornerX=left+(a-b)*unit
 const root=k.group()
 const base=named(k.soft([a*unit,(a-b)*unit,.218],blue,[0,mix(lower,midY,.5),0],root,.029),'gap-bottom')
 const cut=named(k.soft([b*unit,b*unit,.212],enamel(k,coral),[cornerX+b*unit/2,midY+b*unit/2,0],root,.029),'gap-square')
 const strip=named(k.soft([(a-b)*unit,b*unit,.22],teal,[left+(a-b)*unit/2,midY+b*unit/2,0],root,.029),'gap-strip')
 const source=strip.position.clone()
 const aCap=handle(k,'large-edge',left,lower,.16,xx=>({0:-2*xx/unit}),orange)
 const bCap=handle(k,'small-edge',cornerX,midY,.16,xx=>({1:a/2-xx/unit}),coral)
 k.label('a = '+a,[0,0,.076],blue,aCap)
 k.label('b = '+b,[0,0,.076],coral,bCap)
 const shiftX=-b*unit/2,shiftY=-mix(lower,midY,.5)
 k.tick(u=>{
  const {turn,lift}=lifted(u,.467)
  const t=s<2?0:s===2?turn:1
  root.position.set(t*shiftX,t*shiftY,0)
  cut.visible=s===0
  if(s===0){cut.position.z=.52*ease(u);cut.material.transparent=true;cut.material.opacity=1-.65*ease(u)}
  strip.rotation.z=-t*PI/2
  strip.position.set(mix(source.x,(a+b)*unit/2,t),mix(source.y,mix(lower,midY,.5),t),s===2?lift:s===1?.093*sin(u*PI):0)
  aCap.position.x=left+t*shiftX;aCap.position.y=lower+t*shiftY
  bCap.position.x=mix(cornerX,a*unit/2,t)+t*shiftX
  bCap.position.y=mix(midY,lower,t)+t*shiftY
 })
 if(s>=2){k.controls.delete(aCap);k.controls.delete(bCap);k.bind(base,0,a===7?4:a+1);k.bind(strip,1,b===3?1:b+1)}
 if(s>=3){
  const w=(a+b)*unit,h=(a-b)*unit
  measure(k,[[-w/2,-h/2,.389],[w/2,-h/2,.389],[w/2,h/2,.389]])
  k.rod([-w*.5,-h*.5-.176,.031],[w*.5,-h*.5-.176,.031],.018,ink)
  k.label('长 '+(a+b)+' cm',[w*.32,-h*.5-.176,.031],teal)
  k.label('宽 '+(a-b)+' cm',[-w*.5,0,.153],blue)
 }
}
function completequad(k,[a,b],s){
 k.view(-.186,.203,1.018)
 const {side,high,low}=calc.completequad(a,b)
 const unit=2.76/side,dx=high*unit,w=a*unit
 const left=-1.62,bottom=-.928
 const x=left+dx/2,y=bottom+dx/2
 k.soft([2.95,2.95,.13],slate,[left+1.38,bottom+1.38,-.113],undefined,.061)
 const square=named(k.soft([dx,dx,.188],blue,[x,y,.08]),'x-square',{high})
 const right=k.soft([w,dx,.185],teal,[left+dx+w/2,y,.08])
 const top=k.soft([dx,w,.185],teal,[x,bottom+dx+w/2,.08])
 const gap=named(k.soft([w,w,.188],enamel(k,orange),[left+dx+w/2,bottom+dx+w/2,.08]),'filled-corner',{a})
 k.bind(square,1,b===20?4:b+1);k.bind(gap,0,a===3?1:a+1)
 k.bind(top,0,a===3?1:a+1);k.bind(right,0,a===3?1:a+1)
 gap.visible=s>=2
 if(s===2)k.tick(u=>{gap.position.z=.08+.95*(1-ease(u))})
 if(s===0){
  top.position.y+=.088;right.position.x+=.104
  measure(k,[[left,top.position.y,.286],[left+dx,top.position.y,.286]])
  measure(k,[[right.position.x,bottom,.286],[right.position.x,bottom+dx,.286]])
 }
 if(s===1)k.tick(u=>{top.position.y=bottom+dx+w/2+.088*(1-ease(u));right.position.x=left+dx+w/2+.104*(1-ease(u))})
 k.label('x²',[0,0,.132],blue,square)
 k.label('ax',[0,0,.132],teal,top)
 k.label(s>=2?'a² = '+a*a:'缺角',[left+dx+w*.5,bottom+dx+w*.5,.227],orange)
 if(s===3){
  const factor=.466,x0=1.049,y0=-1.667
  const value=n=>x0+factor*n
  k.arrow([value(-9),y0,0],[value(5),y0,0],ink,.019)
  for(let j=-9;j<5;j++)k.box([.014,j===0?.248:.104,.03],ink,[value(j),y0,0])
  disc(k,.067,.06,purple,[value(-a),y0,.071])
  k.label('中心 −'+a,[value(-a),y0,.147],purple)
  for(const [root,color] of [[low,coral],[high,teal]]){
   measure(k,[[value(-a),y0,.323],[value(root),y0,.323]],{color})
   k.rod([value(-a),y0,.048],[value(root),y0,.048],.034,color)
   const point=handle(k,root===low?'negative-root':'positive-root',value(root),y0,.13,xx=>{
    const candidate=(xx-x0)/factor
    return {1:candidate*candidate+2*a*candidate}
   },color)
   k.label('x '+(fmt(root,2)===root?'= ':'≈ ')+fmt(root,2),[0,0,.079],color,point)
  }
 }else selector(k,{key:'right-side',value:b,lo:4,hi:20,index:1,name:'b = '+b,y:-1.647,x:-2.63,w:5.26})
}
function pointdistance(k,[x,y],s){
 k.view(.103,.164,1.04)
 const {dx,dy,dist}=calc.pointdistance(x,y)
 const unit=.745,X=t=>(t-1)*unit,Y=t=>(t-1)*unit
 const lines=[]
 for(let i=-3;i<=5;i++)lines.push([[X(i),Y(-1.42),-.081],[X(i),Y(3.42),-.081]])
 for(let i=-1;i<=3;i++)lines.push([[X(-3.36),Y(i),-.081],[X(5.36),Y(i),-.081]])
 k.soft([6.775,3.903,.14],pale,[0,0,-.178],undefined,.07)
 lattice(k,lines,slate,.88)
 k.arrow([X(-3.4),Y(0),.006],[X(5.4),Y(0),.006],ink,.024)
 k.arrow([X(0),Y(-1.4),.006],[X(0),Y(3.4),.006],ink,.024)
 const A=[X(-2),Y(-1),.104],B=[X(x),Y(y),.104],C=[X(x),Y(-1),.104]
 if(s!==1)measure(k,(s===0?[A,C,B]:s===2?[A,C,B,A]:[A,B]).map(([x,y])=>[x,y,.366]))
 if(s>=1)plate(k,[A,C,B],.032,sky,undefined,.049)
 const a=k.rod(A,C,.044,blue),b=k.rod(C,B,.044,teal)
 outline(k,[[C[0]-.18,C[1],.078],[C[0]-.18,C[1]+.18,.078],[C[0],C[1]+.18,.078]],ink,.015)
 if(s>0){
  const route=beam(k,.049,orange)
  k.tick(u=>route(A,A.map((v,i)=>mix(v,B[i],s===1?ease(u):1))))
  if(s>1)k.label('AB '+(Number.isInteger(dist)?'= ':'≈ ')+fmt(dist),[mix(A[0],B[0],.41),mix(A[1],B[1],.41),.202],orange)
 }
 cap(k,A[0],A[1],.165,blue)
 k.label('A (−2, −1)',A,blue)
 const marker=handle(k,'distance-point',B[0],B[1],.191,(xx,yy)=>({0:xx/unit+1,1:yy/unit+1}))
 k.label('B ('+x+', '+y+')',[0,0,.063],orange,marker)
 k.label('Δx = '+dx,[0,0,0],blue,a)
 k.label('Δy = '+dy,[0,0,0],teal,b)
}

function binocube(k,[a,b],s){
 k.view(.626,.423,.88)
 const unit=2.947/(a+b),half=unit*(a+b)/2
 const groups=[[],[],[],[]],nodes=[]
 for(let code=0;code<8;code++){
  const bits=[code&1,(code>>1)&1,(code>>2)&1]
  const i=bits.reduce((u,v)=>u+v,0),c=[blue,teal,orange,rose][i]
  const dims=bits.map(bit=>(bit?b:a)*unit)
  const center=bits.map(bit=>(bit?a:-b)*unit/2)
  const block=named(k.group(center),'cuboid-'+code,{bits,dims,volume:dims.reduce((x,y)=>x*y,1)/unit**3})
  block.userData.assembly={name:'拼块 '+(code+1)+' · '+['a³','a²b','ab²','b³'][i],note:'沿三个方向的边长依次是 '+bits.map(bit=>bit?b:a).join('、')+'。这块的体积为 '+Math.round(block.userData.volume)+'。'}
  const body=k.soft(dims,enamel(k,c,.11),O,block,.044)
  const edges=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(...dims)),new T.LineBasicMaterial({color:ink,transparent:true,opacity:.39}))
  block.add(edges)
  k.bind(body,i%2,i%2?(b===3?1:b+1):(a===5?2:a+1))
  if(i===0||i===3)for(let j=0;j<4;j++){
   const x=dims[0]*(j%2===0?-.324:.324),y=dims[1]*(j<2?-.324:.324)
   disc(k,min(.045,dims[0]*.052),.022,i===0?sky:gold,[x,y,dims[2]/2],block,16)
  }
  groups[i].push(block);nodes.push({block,body,center,bits,i})
 }
 const label=(i,str)=>{
  const item=groups[i].at(-1)
  k.label(str,[0,0,item.userData.dims[2]*.5+.075],[blue,teal,orange,rose][i],item)
 }
 if(s===0){
  k.rod([-half,-half-.094,half],[a*unit-half,-half-.094,half],.036,sky)
  k.rod([a*unit-half,-half-.094,half],[half,-half-.094,half],.036,orange)
  k.label('a = '+a,[-b*unit*.5,-half-.094,half],blue)
  k.label('b = '+b,[a*unit*.5,-half-.094,half],orange)
 }else if(s===1){label(0,'a³ = '+a**3);label(3,'b³ = '+b**3)}
 else if(s===2){label(1,'3 块 a²b');label(2,'3 块 ab²')}
 else{label(0,'a³');label(1,'3a²b');label(2,'3ab²');label(3,'b³')}
 k.tick(u=>{
  const t=s===0?.46*ease(u):s===1?.46+.54*ease(u):s===2?1-.26*sin(PI*u)**2:1-ease(u,.055,.96)
  for(const {block,body,center,bits,i} of nodes){
   const shift=.394*t
   block.position.fromArray(center.map((x,j)=>x+shift*(2*bits[j]-1)))
   const fade=s===1?(i===1||i===2):s===2?(i===0||i===3):false
   const m=body.material
   m.transparent=fade;m.opacity=fade?.278:1;m.depthWrite=!fade
   if(fade)m.side=T.DoubleSide
  }
 })
}
function geosum(k,[q,n],s){
 k.view(.182,.172,1.06)
 const {sum,residue}=calc.geosum(q,n)
 const w=6.227/(1+q*sum),x0=-3.1135
 for(const row of [0,1]){
  const base=k.group([x0,row?-.279:.789,0])
  const length=w*(row?q*sum:sum)
  if(!s&&!row||s===3&&!row)measure(k,[[0,0,.266],[length,0,.266]],{parent:base})
  if(s===2)measure(k,[[row?0:w,0,.266],[row?length-w*residue:length,0,.266]],{parent:base})
  k.soft([length+.054,.733,.161],ink,[length/2,0,-.119],base,.021)
  let end=0
  const segments=[]
  for(let j=0;j<n;j++){
   const exponent=j+row,amount=q**exponent,span=w*amount
   const color=exponent===0?blue:exponent===n?orange:shades[(exponent+1)%shades.length]
   const bar=named(k.box([span,.623,.181],enamel(k,color),[end+.5*span,0,.019],base),'q-'+row+'-'+j,{amount,exponent})
   if(span>.015)k.box([min(.014,.075*span),.638,.026],ink,[end,0,.122],base)
   k.bind(bar,1,n===7?2:n+1)
   segments.push(bar);end+=span
  }
  if(row){
   base.visible=s>0
   k.tick(u=>{base.position.x=x0+w*(s===1?ease(u):1)})
  }
  if(s>=2){
   for(let j=0;j<n;j++){
    const seg=segments[j]
    if([0,n].includes(seg.userData.exponent))continue
    seg.material.transparent=true
    k.tick(u=>{seg.material.opacity=1-.74*(s===2?ease(u):1)})
   }
  }
 }
 if(s>=2)for(let i=0;i<n;i++){
  const x=x0+w*(1-q**(i+1))/(1-q)
  k.rod([x,.104,.098],[x,.383,.098],.009,slate)
 }
 tickRail(k,x0,-.988,6.227,10)
 k.label('首段 1',[x0+w*.38,.789,.164],blue)
 if(s>0)k.label('末段 '+(residue<.001?residue.toExponential(2):fmt(residue,5)),[x0+w*(sum+.5*residue),-.279,.166],orange)
 if(s>1)k.label('重合部分相消',[x0+w*(1+sum)*.5,.27,.16],purple)
 selector(k,{key:'ratio',index:0,value:q,lo:.25,hi:.75,step:.25,x:-1.59,w:3.18,y:-1.717,name:'q = '+q,c:teal})
}
function trigsum(k,[a,b],s){
 k.view(.094,.14,1.014)
 const r=1.766,u=a*deg,v=b*deg
 const [ux,uy]=polar(1,u)
 const A=polar(r,u,.117),B=polar(r,u+PI*.5,.117),end=polar(r,u+v,.201)
 const pivot=[ux*r*cos(v),uy*r*cos(v),.201]
 const h=k.group([-.633,-.575,0])
 if(s===0)for(const offset of [0,PI/2])trace(k,t=>polar(r,offset+u*t,.568),{parent:h})
 // Only the upper semicircle is needed for the allowed angles.
 arc(k,r,0,PI,slate,O,h,.022)
 for(let j=0;j<=36;j++){
  const ang=j*5*deg,mark=j%3===0
  k.rod(polar(r*(mark?1.012:1.033),ang),polar(r*1.068,ang),mark?.011:.006,mark?ink:steel,h)
 }
 k.arrow([-2.384,0,0],[2.37,0,0],ink,.018,h)
 k.arrow([0,-.55,0],[0,2.311,0],ink,.018,h)
 k.arrow([0,0,.12],A,blue,.034,h)
 k.arrow([0,0,.12],B,teal,.034,h)
 arc(k,.532,0,u,blue,[0,0,.11],h,.027)
 k.label('α = '+a+'°',polar(.722,u/2,.146),blue,h)
 if(s>=1){
  arc(k,.779,u,u+v,orange,[0,0,.158],h,.027)
  k.label('β = '+b+'°',polar(.877,u+v/2,.173),orange,h)
  k.rod([0,0,.201],pivot,.052,blue,h)
  k.rod(pivot,end,.052,teal,h)
  const tracer=beam(k,.034,orange,h)
  k.tick(t=>tracer([0,0,.273],polar(r,u+v*(s===1?ease(t):1),.273)))
  cap(k,pivot[0],pivot[1],.239,teal,.079,h)
  cap(k,end[0],end[1],.304,orange,.112,h)
  named(k.group(end,h),'angle-end',{pivot})
 }
 if(s>=2){
  const y1=-.362,y2=-.636
  dash(k,pivot,[pivot[0],y1,.208],blue,h,12)
  dash(k,end,[end[0],y2,.208],teal,h,12)
  k.arrow([0,y1,.214],[pivot[0],y1,.214],blue,.018,h)
  k.arrow([pivot[0],y2,.214],[end[0],y2,.214],teal,.018,h)
  measure(k,[[0,y1,.364],[pivot[0],y1,.364],[pivot[0],y2,.364],[end[0],y2,.364]],{parent:h})
  cap(k,end[0],0,.204,coral,.085,h)
  k.label('横坐标 '+fmt(cos(u+v),4),[end[0],0,.291],coral,h)
 }
 const o=handle(k,'rotate-alpha',-.633+A[0],-.575+A[1],.384,(x,y)=>({0:Math.atan2(y+.575,x+.633)/deg}),blue)
 if(s>0){
  const p=handle(k,'rotate-beta',-.633+end[0],-.575+end[1],.381,(x,y)=>({1:Math.atan2(y+.575,x+.633)/deg-a}))
 }
 k.label('v',[...B.slice(0,2),.19],teal,h)
}
function numerals(k,str,size,z,g,color=ink){
 const table=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const parts={a:[-.273,.5,.273,.5],b:[.273,.5,.273,0],c:[.273,0,.273,-.5],d:[-.273,-.5,.273,-.5],e:[-.273,0,-.273,-.5],f:[-.273,0,-.273,.5],g:[-.273,0,.273,0]}
 const coords=[],w=size*.123
 for(let i=0;i<str.length;i++)for(const d of table[str[i]]){
  const [a,b,c,e]=parts[d],dx=(i-(str.length-1)/2)*size*.821
  const x1=dx+min(a,c)*size-w/2,x2=dx+max(a,c)*size+w/2,y1=min(b,e)*size-w/2,y2=max(b,e)*size+w/2
  coords.push(x1,y1,z,x2,y1,z,x1,y2,z,x1,y2,z,x2,y1,z,x2,y2,z)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 k.mesh(geo,k.basic(color),O,g)
}
function pascalpath(k,[n,r],s){
 k.view(-.151,.149,.993)
 const pitch=min(.862,6.48/n),dy=min(.694,3.647/n),rad=dy*.38
 const pos=(row,col,z=0)=>[(col-row*.5)*pitch,(n*.5-row)*dy,z]
 const link=[],active=[]
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++)for(let right=0;right<=1;right++){
  const possible=j+right<=r&&j+right+n-i-1>=r
  const h=possible&&s>0?active:link
  h.push([pos(i,j),pos(i+1,j+right)])
 }
 lattice(k,link,slate,.72)
 active.forEach(([a,b])=>k.rod(a,b,.015,sky))
 const list=[]
 for(let i=0;i<=n;i++)for(let j=0;j<=i;j++){
  const point=pos(i,j,.079)
  const count=choose(i,j),goal=i===n&&j===r,feeder=i===n-1&&(j===r-1||j===r)
  const valid=j<=r&&j+n-i>=r
  const c=goal?orange:feeder?teal:valid?blue:steel
  const o=named(k.group(point),'pascal-'+i+'-'+j,{count,row:i,col:j})
  disc(k,rad,.115,ink,O,o,28)
  disc(k,rad*.896,.063,enamel(k,c),[0,0,.069],o,30)
  numerals(k,String(count),rad*.88,.107,o,goal||!valid?ink:snow)
  if(i===n&&j>=1&&j<=3)k.bind(o,1,j)
  else if(i>=4&&i!==n)k.bind(o,0,i)
  if(feeder&&s>0)k.label(count+' 条',[0,0,.155],teal,o)
  if(goal){
   rim(k,rad*1.146,.027,gold,O,o)
   k.label('系数 '+count,[0,0,.166],orange,o)
  }
  list.push({i,o})
 }
 if(s===0||s===3){
  const route=k.ball(.106,gold,pos(0,0,.287))
  k.tick(t=>{
   const column=i=>s===0?min(i,r):max(0,i-(n-r))
   const v=t*n,i=min(n-1,Math.floor(v)),a=column(i),b=column(i+1)
   route.position.fromArray(pos(v,mix(a,b,v-i),.287))
  })
 }
 if(s===1)for(const j of [r-1,r])measure(k,[pos(n-1,j,.298),pos(n,r,.298)],{radius:.054})
 if(s===2)k.tick(t=>list.forEach(({i,o})=>{const z=1+.125*max(0,1-abs(t*n-i));o.scale.setScalar(z)}))
 k.label('第 0 层',pos(0,0,.22),blue)
}
function focalparabola(k,[p,x],s){
 k.view(-.139,.116,1.011)
 const {height:y,distance:d}=calc.focalparabola(p,x)
 const xmax=4.13,ymax=max(p,xmax**2/(4*p)),scale=min(.799,3.67/(ymax+p))
 const mid=(ymax-p)/2
 const pos=(x,y,z=0)=>[x*scale,(y-mid)*scale,z]
 const F=pos(0,p,.16),P=pos(x,y,.16),H=pos(x,-p,.16)
 if(s<3){
  const above=([x,y])=>[x,y,.44]
  measure(k,[P,H].map(above),{color:teal})
  if(s>0)measure(k,[P,F].map(above),{color:orange})
 }
 const lines=[]
 for(let i=-4;i<=4;i++)lines.push([pos(i,-p,-.12),pos(i,ymax,-.12)])
 for(let i=-p;i<=ymax;i++)lines.push([pos(-xmax,i,-.12),pos(xmax,i,-.12)])
 lattice(k,lines,steel,.626)
 k.rod(pos(-xmax,0,-.04),pos(xmax,0,-.04),.011,slate)
 k.rod(pos(0,-p,-.04),pos(0,ymax,-.04),.011,slate)
 k.rod(pos(-xmax,-p,.115),pos(xmax,-p,.115),.045,purple)
 const points=around(97,i=>{const q=i/12-4;return pos(q,q*q/(4*p),.062)})
 track(k,points,blue,.036)
 const a=named(k.rod(F,P,.042,orange),'to-focus',{F,P})
 const b=named(k.rod(P,H,.042,teal),'to-line',{P,H})
 const focus=cap(k,F[0],F[1],.225,orange,.11)
 k.bind(focus,0,p===3?1:p+1)
 const marker=handle(k,'parabola-point',P[0],P[1],.254,x=>({1:x/scale}),blue)
 triangleMarker(k,H[0],H[1],.112,.218,ink)
 k.label('F (0, '+p+')',F,orange)
 k.label('y = −'+p,pos(-3.43,-p,.12),purple)
 k.label('P ('+x+', '+(y===fmt(y)?'':'≈')+fmt(y)+')',[0,0,.08],blue,marker)
 if(s>0)k.label('PF = PH '+(fmt(d)===d?'= ':'≈ ')+fmt(d),[0,0,.016],teal,b)
 if(s===3){
  const trail=cap(k,0,0,.223,sky,.078)
  k.tick(t=>{const xx=-4+8*t;trail.position.fromArray(pos(xx,xx*xx/(4*p),.29))})
 }
}

function riemannpair(k,[L,n],s){
 k.view(.161,.212,1.023)
 const {dx,lower,upper}=calc.riemannpair(L,n)
 const w=2.867,h=2.73,base=-1.112
 for(let row=0;row<=1;row++){
  const g=k.group([row?.409:-3.261,base,0]),c=row?orange:teal
  k.soft([w+.32,.156,1.404],ink,[w*.5,-.082,-.079],g,.049)
  k.rod([0,0,.432],[w,0,.432],.033,c,g)
  const lines=[]
  for(let i=0;i<=n;i++)lines.push([[w*i/n,0,-.47],[w*i/n,h,-.47]])
  for(let j=1;j<=4;j++)lines.push([[0,j*h/4,-.47],[w,j*h/4,-.47]])
  lattice(k,lines,steel,.635,g)
  const step=w/n
  for(let i=0;i<n;i++){
   const y=h*((i+row)/n)**2
   if(y>0){
    const panel=named(k.box([step,y,.538],enamel(k,i%2?(row?gold:sky):c),[step*(i+.5),y*.5,-.059],g),'rectangle-'+row+'-'+i,{y,dx,height:((i+row)*dx)**2})
    k.bind(panel,1,n===16?2:n+2)
    if(s===0)k.tick(t=>{
     const u=.041+.959*ease(t,.41*i/n,.584+.41*i/n)
     panel.scale.y=u;panel.position.y=y*u*.5
    })
    k.rod([step*i,y,.214],[step*(i+1),y,.214],.011,ink,g)
   }
   const spot=cap(k,step*(i+row),y,.345,row?gold:teal,.039,g)
  }
  const graph=around(64,i=>[w*i/63,h*(i/63)**2,.282])
  track(k,graph,ink,.027,g)
  if(s>0){
   const q=cap(k,0,0,.411,c,.086,g)
   k.tick(t=>q.position.set(t*w,t*t*h,.411))
  }
  const v=row?upper:lower
  k.label((row?'上和 ':'下和 ')+(fmt(v)===v?'= ':'≈ ')+fmt(v),[w*.467,h*.748,.397],c,g)
  k.label('L = '+L,[w,0,.496],ink,g)
 }
 selector(k,{key:'partition',index:1,value:n,lo:2,hi:16,step:2,name:n+' 段',x:-2.235,w:4.47,z:.148,y:-1.736,c:purple})
}
function arearate(k,[x,h],s){
 k.view(-.119,.141,1.019)
 const {area,increment,rate,derivative}=calc.arearate(x,h)
 const u=1.78,v=.423,left=-3.08,floor=-1.58
 const pos=(x,y,z=.118)=>[left+x*u,floor+y*v,z]
 const grid=[]
 for(let j=0;j<8;j++)grid.push([pos(j*.5,0,-.099),pos(j*.5,8,-.099)])
 for(let j=0;j<=8;j++)grid.push([pos(0,j,-.099),pos(3.5,j,-.099)])
 lattice(k,grid,steel,.655)
 k.arrow(pos(-.15,0),pos(3.735,0),ink,.025)
 k.arrow(pos(0,-.22),pos(0,8.55),ink,.025)
 const A=pos(x,derivative,.147),B=pos(x+h,derivative+2*h,.147)
 if(s===0)measure(k,[pos(0,0,.438),pos(x,0,.438),pos(x,derivative,.438),pos(0,1,.438),pos(0,0,.438)])
 if(s===1)measure(k,[pos(x,0,.438),pos(x+h,0,.438),pos(x+h,derivative+2*h,.438),pos(x,derivative,.438),pos(x,0,.438)])
 if(s===3)measure(k,[pos(x,0,.438),pos(x,derivative,.438)])
 const blueArea=named(plate(k,[pos(0,0),pos(x,0),A,pos(0,1)],.148,blue),'area-zero-x',{area})
 const topRight=pos(x+h,rate)
 const middle=pos(x+h*.5,rate)
 const cut=s>=2?[topRight,middle,A]:[B,A]
 const block=named(plate(k,[pos(x,0),pos(x+h,0),...cut],.148,orange),'area-addition',{increment})
 if(s===0){block.material.transparent=true;block.material.opacity=.149}
 k.rod(pos(0,1,.147),pos(3.5,8,.147),.042,ink)
 k.rod(pos(x,0,.142),A,.022,snow)
 k.rod(pos(x+h,0,.142),B,.022,coral)
 const marker=handle(k,'upper-bound',A[0],A[1],.257,m=>({0:(m-left)/u}),teal)
 const endpoint=handle(k,'extra-width',left+(x+h)*u,floor,.251,m=>({1:(m-left)/u-x}),orange)
 k.label('x = '+x,[0,0,.093],teal,marker)
 k.label('h = '+h,[0,0,.093],orange,endpoint)
 k.label('A = '+fmt(area),pos(x/2,.49+ .29*x,.157),blue)
 if(s>=2){
  const H=pos(x,rate,.191),T=pos(x+h,rate,.191)
  k.rod(H,T,.033,teal)
  outline(k,[pos(x,0,.191),H,T,pos(x+h,0,.191)],teal,.019)
  k.label('平均高度 '+fmt(rate),T,teal)
  {
   // Rotate the upper triangle into the missing lower corner. Keep it
   // separate from the clipped orange plate so the displayed area is conserved.
   const piece=plate(k,[middle,T,B],.148,gold,undefined,0)
   const mover=k.group(pos(x+h*.5,rate,0))
   mover.attach(piece)
   k.tick(t=>{
    const {turn,lift}=lifted(t,.44)
    mover.rotation.z=(s===2?turn:1)*PI
    mover.position.z=s===2?lift:0
   })
  }
 }else k.label('ΔA = '+fmt(increment),pos(x+h/2,rate/2,.154),orange)
}
function cavsphere(k,[r,f],s){
 k.view(.112,.346,.992)
 const {rho,z,slice}=calc.cavsphere(r,f)
 const u=1.435/r,a=u*r,plane=-.738+z*u,base=-.738
 const outer=k.mat(blue,.127,.17,.263),inner=k.mat(orange,.194,.123,.346)
 for(const row of [0,1]){
  const x=row?1.854:-1.854
  k.cyl(a+.049,a+.082,.18,ink,[x,base-.119,0])
  k.ring(a,.022,teal,[x,base,0])
  if(!row){
   const geo=new T.SphereGeometry(a,78,32,0,tau,0,PI/2)
   k.mesh(geo,outer,[x,base,0])
   for(let i=0;i<8;i++){
    const angle=PI*i/8
    const arcNode=arc(k,a,0,PI,slate,[x,base,0],undefined,.008)
    arcNode.rotation.y=angle
   }
   const cross=named(k.cyl(max(1e-6,rho*u),max(1e-6,rho*u),.035,enamel(k,blue),[x,plane,0]),'hemisphere-slice',{radius:rho,slice})
   cross.visible=f<100
   if(f<100)k.ring(rho*u,.025,sky,[x,plane+.0178,0])
   k.rod([x,base,0],[x+rho*u,plane,0],.018,ink)
   k.rod([x,plane,.012],[x+rho*u,plane,.012],.025,gold)
   k.label(f===100?'截面为一点':'ρ '+(fmt(rho)===rho?'= ':'≈ ')+fmt(rho)+' cm',[x+rho*u,plane,.066],blue)
  }else{
   k.mesh(new T.CylinderGeometry(a,a,a,72,1,true),outer,[x,base+a/2,0])
   k.mesh(new T.CylinderGeometry(a,0,a,72,1,true),inner,[x,base+a/2,0])
   k.ring(a,.027,ink,[x,base+a,0])
   for(let i=0;i<10;i++){
    const X=x+a*cos(i*tau/10),Z=a*sin(i*tau/10)
    k.rod([X,base,Z],[X,base+a,Z],.007,slate)
    k.rod([x,base,0],[X,base+a,Z],.01,orange)
   }
   const mat=enamel(k,teal);mat.side=T.DoubleSide
   const cross=named(k.mesh(new T.RingGeometry(z*u,a,84),mat,[x,plane+.005,0]),'cylinder-slice',{innerRadius:z,slice})
   cross.rotation.x=-PI/2;cross.visible=f<100
   if(f>0)k.ring(z*u,.022,orange,[x,plane+.022,0])
   k.ring(a,.019,sky,[x,plane+.015,0])
   k.label(f===100?'截面积为零':'内半径 '+fmt(z)+' cm',[x+z*u,plane+.038,.03],orange)
  }
  k.rod([x,base,0],[x,base+a,0],.019,ink)
  if(s===1&&!row)measure(k,[[x,base,.114],[x+rho*u,plane,.114],[x,plane,.114]])
  if(s===2&&row)trace(k,t=>[x+a*cos(tau*t),plane+.106,a*sin(tau*t)])
  if(s===0||s===3){
   const cursor=k.ball(.076,gold,[x,plane,0])
   k.tick(t=>{const p=tau*t;cursor.position.set(x+(row?a:rho*u)*cos(p),plane+.056,(row?a:rho*u)*sin(p))})
  }
 }
 k.rod([0,base,0],[0,base+a,0],.034,slate)
 for(let j=0;j<=10;j++)k.rod([-.081,base+j*a/10,0],[.081,base+j*a/10,0],.011,ink)
 const control=handle(k,'section-height',0,plane,.091,(_,yy)=>({1:100*(yy-base)/a}))
 k.label('z = '+fmt(z)+' cm',[0,0,.072],orange,control)
 k.label('两边各 '+fmt(r*r-z*z)+'π cm²',[0,base-1.18,.156],teal)
}
function taylorcos(k,[x,d],s){
 k.view(.106,.175,1.002)
 const X=t=>t*1.505,Y=t=>t*1.336+.259
 const point=(x,y,z=.091)=>[X(x),Y(y),z]
 const lines=[]
 for(let j=-4;j<=4;j++)lines.push([point(j*.5,-1.12,-.093),point(j*.5,1.17,-.093)])
 for(let j=-2;j<=2;j++)lines.push([point(-2.13,j*.5,-.093),point(2.13,j*.5,-.093)])
 lattice(k,lines,steel,.86)
 k.arrow(point(-2.235,0),point(2.308,0),ink,.023)
 k.arrow(point(0,-1.19),point(0,1.357),ink,.023)
 for(const t of [-2,-1,1,2])k.rod(point(t,-.045),point(t,.045),.017,ink)
 const trace=(fn,c,z,r)=>track(k,around(131,i=>{const u=i/130*4-2;return point(u,fn(u),z)}),c,r)
 const {value,actual,error}=taylorAt(x,d)
 trace(cos,blue,.16,.041)
 if(s===0)k.rod(point(-1.4,1,.217),point(1.4,1,.217),.022,teal)
 if(s>0&&d>2)trace(t=>taylorAt(t,d-2).value,steel,.068,.014)
 trace(t=>taylorAt(t,d).value,orange,.206,.021)
 dash(k,point(x,0,.235),point(x,value,.235),slate,undefined,8,.01)
 k.rod(point(x,actual,.257),point(x,value,.257),.046,coral)
 const measured=handle(k,'cosine-sample',X(x),Y(actual),.325,xx=>({0:xx/1.505}),blue)
 k.label('cos x '+(x===0?'= ':'≈ ')+fmt(actual,4),[0,0,.104],blue,measured)
 if(s>=2)k.label('误差 '+(error===0?'0':error.toExponential(2)),point(x,value,.272),orange)
 else k.label('P'+d,point(-1.66,taylorAt(-1.66,d).value,.224),orange)
 const cursor=cap(k,0,0,.277,orange,.072)
 k.tick(t=>{
  const u=mix(-2,2,t)
  cursor.position.fromArray(point(u,taylorAt(u,d).value,.27))
 })
 selector(k,{key:'degree',value:d,index:1,lo:2,hi:8,step:2,name:d+' 次',y:-1.728,x:-1.67,w:3.34,c:purple})
}
export const proofsModels={
 commonbase,fracproduct,doubletriangle,trapezoid,rimroll,
 polygonangles,squaregap,completequad,pointdistance,
 binocube,geosum,trigsum,pascalpath,focalparabola,
 riemannpair,arearate,cavsphere,taylorcos
}
