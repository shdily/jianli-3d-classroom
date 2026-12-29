import * as T from 'three'
import {systemPoint} from './foundations.js'
import {measure} from './lesson-trace.js'
import {studyPart} from './study-part.js'
import {batchRigidParts} from './batches.js'

const {PI,sin,cos,tan,atan2,hypot,min,max,round}=Math
const tau=PI*2,degree=PI/180,O=[0,0,0]
const teal='#00978a',gold='#ff9a26',lime='#67e5bc',orange='#f57822',jade='#20cbb3'
const ruby='#e64b46',navy='#193c51',brass='#ffce64',white='#f8fcf5',slate='#4c7382'
const clamp=(x,l,r)=>min(max(x,l),r)
const next=(x,l,h,d=1)=>x+d>h?l:x+d
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const point=(r,q,z=0)=>[r*cos(q),r*sin(q),z]
const mix=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t)
const add=(p,q)=>p.map((x,i)=>x+q[i])
const mul=(p,s)=>p.map(x=>s*x)
const on=(p,z)=>[p[0],p[1],z]
const name=(object,key,data={})=>{
 object.name=key;Object.assign(object.userData,data)
 return object
}
function satin(k,c,emission=.1,metalness=.32){
 const m=k.mat(c,1,metalness,.245)
 m.emissive.set(c);m.emissiveIntensity=emission
 return m
}
function ring(k,pos,r,h,m,g){
 const o=k.ring(r,h,m,pos,g)
 o.rotation.x=0
 return o
}
function axisDisc(k,pos,r,h,m,g){
 const o=k.cyl(r,r,h,m,pos,g)
 o.rotation.x=PI/2
 return o
}
function knob(k,pos,r,color,g){
 const p=k.group(pos,g)
 ring(k,O,r,.014,satin(k,navy),p)
 k.ball(r*.872,satin(k,color,.155),O,p)
 return p
}
function flat(k,points,m,g){
 const geo=new T.BufferGeometry(),idx=[]
 for(let j=2;j<points.length;j++)idx.push(0,j-1,j)
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setIndex(idx);geo.computeVertexNormals()
 return k.mesh(geo,m,undefined,g)
}
function lineSet(g,lines,color,opacity=1){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(lines.flat(2),3))
 const o=new T.LineSegments(geo,new T.LineBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1}))
 g.add(o)
 return o
}
function dotted(k,a,b,r,color,g,n=10){
 return Array.from({length:n},(_,i)=>k.rod(mix(a,b,i/n),mix(a,b,(i+.57)/n),r,color,g))
}
// Engraved strokes form a single mesh per colour on both the scale and the plotter.
const key={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg',
 '-':'g',x:'hi',y:'jkl',A:'abcefg',B:'cdefg',C:'adef',O:'abcdef',P:'abefg',Q:'abcdefm'}
const stroke={
 a:[-.299,.5,.299,.5],b:[.299,.5,.299,0],c:[.299,0,.299,-.5],d:[.299,-.5,-.299,-.5],
 e:[-.299,-.5,-.299,0],f:[-.299,0,-.299,.5],g:[-.299,0,.299,0],h:[-.36,.44,.36,-.44],
 i:[-.36,-.44,.36,.44],j:[-.37,.43,0,-.02],k:[.37,.43,0,-.02],l:[0,-.02,-.26,-.48],m:[.03,-.21,.48,-.68]
}
function engraving(k,items,color,parent){
 const data=[]
 for(const [text,x,y,z,h] of items){
  const chars=String(text)
  for(let j=0;j<chars.length;j++)for(const seg of key[chars[j]]||''){
   const [x1,y1,x2,y2]=stroke[seg]
   const mid=x+h*.87*(j-(chars.length-1)/2)
   const w=h*.063/hypot(y2-y1,x2-x1),u=w*(y2-y1),v=w*(x1-x2)
   const A=[mid+h*x1+u,y+h*y1+v,z],B=[mid+h*x1-u,y+h*y1-v,z]
   const C=[mid+h*x2-u,y+h*y2-v,z],D=[mid+h*x2+u,y+h*y2+v,z]
   data.push(...A,...B,...C,...A,...C,...D)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
 return k.mesh(geo,k.basic(color),undefined,parent)
}
function equation(k,[n,x],step){
 k.grounded=true
 if(step===1)k.frameTimes=[0,.395,.79]
 k.view(.164,.184,1.035)
 const brassM=satin(k,brass,.122,.61),copper=satin(k,orange,.089,.51),edge=satin(k,navy,.084,.49),blue=satin(k,teal)
 const trial=step===0||step===3,half=(n-3)/2
 const delta=trial?2*x+3-n:0,tipping=clamp(delta*.034,-.182,.182)
 const post=k.group([0,-1.697,0])
 studyPart(post,'天平底座与支柱','支柱托住横梁的中心。比较两边轻重时，先看支柱两侧的梁臂是不是一样长。')
 // Beam trunnion and a calibrated arc show only the sign of the imbalance.
 k.soft([2.28,.226,1.26],edge,O,post,.11)
 k.soft([1.977,.052,1.151],brassM,[0,.119,0],post,.03)
 for(const sign of [-1,1])for(const z of [-.37,.37])k.cyl(.14,.155,.152,copper,[sign*.851,-.146,z],post)
 k.cyl(.196,.426,.374,blue,[0,.319,0],post)
 k.cyl(.123,.182,1.71,edge,[0,1.3025,0],post)
 k.cyl(.124,.117,1.5425,brassM,[0,1.36125,-.071],post)
 for(const h of [.484,.539,2.1055,2.1575])k.cyl(.205,.205,.039,brassM,[0,h,0],post)
 const pivot=[0,.818,0],beam=name(k.group(pivot),'beam',{delta})
 studyPart(beam,'等臂横梁','两盘到转轴的距离相等。哪边下沉，哪边表示的数就大，横梁水平表示两边相等。')
 k.soft([3.725,.186,.22],edge,O,beam,.052)
 k.soft([3.586,.056,.025],brassM,[0,.025,.117],beam,.008)
 studyPart([k.rod([0,0,.08],[0,.768,.08],.027,copper,beam),
  k.cyl(0,.066,.158,copper,[0,.772,.08],beam)],'平衡指针','指针跟着横梁一起转。试填一个数，看指针是否对准中线，就能检验等式是否成立。')
 for(const [r,h,z,m] of [[.259,.315,.004,blue],[.208,.082,.184,brassM],[.145,.068,.231,edge],[.06,.045,.273,brassM]])axisDisc(k,[0,0,z],r,h,m,beam)
 axisDisc(k,[0,0,-.177],.167,.047,brassM,beam)
 const axleY=pivot[1]-post.position.y
 const bearing=axisDisc(k,[0,axleY,-.225],.081,.049,edge,post)
 // A rear web carries the fixed bearing while the beam hub swings clear
 // of the shelf. Match the web to the actual facets under the bearing.
 const shelf=new T.Shape()
 shelf.absarc(0,-.02,.098,PI,tau,false)
 shelf.lineTo(.098,.256)
 shelf.quadraticCurveTo(.098,.274,.08,.274)
 shelf.lineTo(-.08,.274)
 shelf.quadraticCurveTo(-.098,.274,-.098,.256)
 shelf.closePath()
 const ledge=new T.ExtrudeGeometry(shelf,{depth:.045,bevelSize:.005,bevelThickness:.005,bevelSegments:2,curveSegments:6})
 name(k.mesh(ledge,blue,[0,2.182,0],post),'bearing-shelf').rotation.x=-PI/2
 const web=new T.Shape()
 web.moveTo(-.078,2.232-axleY)
 const {radiusTop,radialSegments}=bearing.geometry.parameters
 for(let i=-10;i<=10;i++){
  const a=tau*i/radialSegments
  web.lineTo(radiusTop*sin(a),-radiusTop*cos(a))
 }
 web.lineTo(.078,2.232-axleY)
 web.closePath()
 name(k.mesh(new T.ExtrudeGeometry(web,{depth:.036,bevelEnabled:false}),brassM,[0,axleY,-.244],post),'bearing-web')
 const gauge=k.group(pivot)
 studyPart(gauge,'平衡刻度','中央刻线给出平衡位置。看指针偏向哪一侧可以比较大小，不能按偏转格数直接求差。')
 const arc=Array.from({length:49},(_,i)=>point(.941,PI/2-.49+.98*i/48,-.097))
 k.tube(arc,.052,edge,gauge)
 // The scale is fixed to the rear of the pivot, clear of the swinging pointer.
 for(const sign of [-1,1]){
  const [x,y]=point(.941,PI/2+sign*.443)
  name(k.rod([0,0,-.226],[x,y,-.226],.021,edge,gauge),'scale-stay')
  k.rod([x,y,-.226],[x,y,-.11],.024,brassM,gauge)
 }
 const fine=k.basic(slate),major=k.basic(gold)
 for(let j=-6;j<=6;j++){
  const q=PI/2+j*.061
  k.rod(point(j%3?.906:.851,q,-.032),point(.992,q,-.032),j===0?.021:.013,j===0?k.basic(teal):j%3?fine:major,gauge)
 }
 const trays=[],removed=[],surface=.0105
 const extraFinish=step===2?null:satin(k,step===1?ruby:gold)
 for(const sign of [-1,1]){
  const left=sign<0,center=[sign*1.784,0,0]
  const tray=name(k.group(center,beam),'pan',{sign})
  studyPart(tray,left?'左托盘':'右托盘',left?'左盘承载等号左边的量。把盒子表示的数与盘中另外的砝码数相加，得到左边的总数。':'右盘承载等号右边的量。解方程时，左边减去多少或分成几份，右边也要做同样的操作。')
  trays.push(tray)
  axisDisc(k,O,.104,.324,brassM,tray)
  // A fork straddles the beam. The pan, its sling and all its contents
  // counter-rotate together about the same pin even at maximum deflection.
  for(const side of [-1,1]){
   axisDisc(k,[0,0,side*.18],.07,.036,blue,tray)
   name(k.rod([0,-.073,side*.139],[0,-.197,side*.139],.022,brassM,tray),'pan-fork')
  }
  name(axisDisc(k,[0,-.197,0],.032,.328,copper,tray),'hanger-pin')
  name(k.cyl(.079,.123,.086,brassM,[0,-.218,0],tray),'sling-cap')
  const floor=name(k.group([0,-1.728,0],tray),'pan-frame')
  // Rigid uprights keep the wire shoulders above both the box lids and
  // the largest stacks. Straight lines to the pivot would cut the loads.
  for(const q of [PI/2,PI+PI/8,-PI/8]){
   const spoke=(r,y)=>[r*cos(q),y,-r*sin(q)]
   const anchor=spoke(.888,.012),elbow=spoke(.888,.962)
   name(k.rod(anchor,elbow,.017,brassM,floor),'sling-upright')
   name(k.rod(elbow,spoke(.096,1.489),.017,brassM,floor),'sling-shoulder')
   k.cyl(.032,.032,.073,copper,elbow,floor)
   k.cyl(.046,.052,.052,copper,anchor,floor)
  }
  k.cyl(.923,.799,.111,brassM,[0,-.054,0],floor)
  k.cyl(.814,.589,.143,edge,[0,-.171,0],floor)
  k.ring(.902,.031,brassM,O,floor)
  name(k.cyl(.845,.845,.017,slate,[0,surface-.0085,0],floor),'pan-liner')
  const set=k.group([0,surface,-.123],floor)
  if(left)studyPart(set,'未知数盒',step===2?'把两只等值的盒子平分成两组。取其中一组，只剩一只盒子，表示一个 x。':'每盒表示同样的未知量 x。两盒合起来表示 2x，试数时两盒要同时换成同一个数。')
  else studyPart(set,'单位砝码',step===2?'每个小砝码代表一个单位。右边也只取原来两组中的一组，数出这一组就得到 x。':'每个小砝码代表一个单位。前面的三个砝码移走后，留下的两摞一样多，分别对应左边的两只盒子。')
  const slots=step===2?[0]:[-1,1]
  function stack(g,number,m,index){
   for(let j=0;j<number;j++){
    const unit=name(k.group([0,.048+j*.115,0],g),'unit',{sign,index})
    k.cyl(.197,.214,.096,m,O,unit)
    k.cyl(.209,.197,.019,brassM,[0,.0575,0],unit)
    if(j===number-1)k.ring(.153,.011,edge,[0,.077,0],unit)
   }
  }
  for(const index of slots){
   const load=k.group([index*.336,0,0],set)
   if(!left){stack(load,half,copper,index);continue}
   name(load,'box',{count:trial?x:half})
   k.soft([.505,.6445,.508],blue,[0,.32225,0],load,.055)
   k.soft([.531,.118,.53],edge,[0,.7325,0],load,.025)
   k.soft([.54,.029,.538],brassM,[0,.659,0],load,.014)
   k.soft([.355,.433,.028],edge,[0,.377,.254],load,.031)
   engraving(k,[[trial?x:'x',0,.376,.272,.243]],white,load)
   if(trial)k.bind(load,1,index>0?next(x,1,9):x>1?x-1:9)
  }
  if(!left)k.bind(set,0,next(n,9,19,2))
  if(step!==2){
   const extras=name(k.group([0,surface,.466],floor),'extras',{sign})
   studyPart(extras,'两盘各三个砝码','左盘的三个砝码表示加上的 3，右盘也找出三个。两边同时减去相同的数量，等量关系保持不变。')
   stack(extras,3,extraFinish,2)
   if(!left)k.bind(extras,0,next(n,9,19,2))
   removed.push(extras)
  }
  const label=left?trial?'2 × '+x+' + 3':step===1?'2x':'x':String(step===1?n-3:step===2?half:n)
  if(step===2||trial&&delta===0)measure(k,[[0,0,.356],[sign*1.784,0,.356]],{parent:beam,color:left?lime:brass})
  k.label(label,[sign*.42,-1.142,.4],left?teal:gold,tray)
 }
 k.label(trial?delta===0?'平衡':delta>0?'左盘较重':'右盘较重':step===1?'同减 3':'各取一半',[0,1.777,.01],navy)
 function animate(t){
  const angle=tipping*(1+.184*Math.sin(3*PI*t)*Math.exp(-4*t))
  beam.rotation.z=angle
  trays.forEach(tray=>tray.rotation.z=-angle)
  if(step===1)for(const extra of removed){
   const u=ease(t/.79)
   extra.position.set(extra.userData.sign*1.293*u,surface+1.025*u+.299*sin(PI*u),.466+.357*sin(PI*u))
  }
 }
 animate(0);k.tick(animate)
 // Instance only the drawing. The named weights and tray joints retain
 // their original transforms for inspection and hit testing.
 batchRigidParts(k,k.root)
}
function triangle(k,[a,b],step){
 k.view(.068,.077,1.058)
 const A=a*degree,B=b*degree,runA=1/tan(A),runB=1/tan(B)
 const h=min(2.97,5.73/(runA+runB)),half=h*(runA+runB)/2
 const p=[-half,-h/2,0],q=[half,-h/2,0],r=[h*runA-half,h/2,0]
 const radius=min(.653,.741*half,.395*h)
 studyPart(name(flat(k,[p,q,r],k.basic('#b3dbdc',.48)),'triangle'),'三角形内部','三条边围出的区域确定了每个顶点的内侧。取内角时要选朝向这个区域的角。')
 const hubs=[p,q,r],colors=[orange,teal,ruby]
 for(let i=0;i<3;i++){
  const a=hubs[i],b=hubs[(i+1)%3]
  const edge=[k.rod(a,b,.044,satin(k,navy)),
   k.rod(on(a,-.093),on(b,-.093),.023,satin(k,slate)),
   k.rod(a,on(a,-.093),.037,navy)]
  if(i===0)studyPart(edge,'底边 AB','底边连接两个已知角的顶点。过 C 作平行线时，让新直线与这条底边方向相同。')
  else studyPart(edge,'两条斜边','斜边 AC 和 BC 分别截过底边与上方的平行线，各自确定一对相等的内错角。')
 }
 if(step>0){
  const l=max(half+.472,2.36)
  studyPart(name(k.rod([-l,h/2,0],[l,h/2,0],.022,satin(k,slate)),'parallel'),'过 C 的平行线','过顶点 C 作底边的平行线。把两个底角移到 C 旁边，就能沿这条直线拼成平角。')
  for(const y of [-h/2,h/2]){
   const cx=y<0?0:r[0]>.01?-.853:.853,z=y<0?.038:.019
   for(const dx of [-.048,.048]){
    const x=cx+dx
    studyPart([k.rod([x-.076,y-.107,z],[x+.015,y,z],.012,teal),
     k.rod([x-.076,y+.107,z],[x+.015,y,z],.012,teal)],'平行标记','上下两处相同的双箭头表示两条线平行，凭这个条件才能用内错角相等。')
   }
  }
 }
 const sectors=[]
 const starts=[0,PI-B,PI+A],spans=[A,B,PI-A-B]
 const seat=satin(k,brass),inlay=k.basic(white)
 // The annular plates land on the same ledge at A, B and C. The bore
 // fits the pin and opens out at the front to clear the rounded button.
 const ledge=new T.LatheGeometry([[.052,-.009],[.125,-.009],[.136,-.005],
  [.136,.009],[.064,.009],[.052,-.002],[.052,-.009]].map(p=>new T.Vector2(...p)),64)
 for(let i=0;i<3;i++){
  const $=name(k.group(on(hubs[i],.078)),'sector',{i,start:starts[i],span:spans[i],radius})
  studyPart($,['底角 A','底角 B','顶角 C'][i],[
   '底角 A 的角片转半圈移到 C 的左侧，开口大小不变。它和原来的角是一对内错角。',
   '底角 B 的角片转半圈移到 C 的右侧，和原来的角一样大。改变 B，观察它给顶角留下多少空间。',
   '顶角 C 的角片留在原处。把平角的 180° 减去两侧的底角度数，就得到这个角的度数。'
  ][i])
  // The three annular inserts share a hub when assembled. Trim the solid
  // rims, leaving the reference angles at their exact mathematical values.
  const start=starts[i],span=spans[i],hole=.101
  const face=new T.Shape()
  face.absarc(0,0,radius,start+.004,start+span-.004,false)
  face.absarc(0,0,hole,start+span-.004,start+.004,true)
  face.closePath()
  const solid=new T.ExtrudeGeometry(face,{depth:.026,bevelEnabled:false,curveSegments:24})
  const finish=satin(k,colors[i],.18,.12)
  k.mesh(solid,finish,[0,0,-.013],$)
  const trim=.019/radius
  const contour=(r,z)=>Array.from({length:24},(_,j)=>point(r,start+trim+(span-2*trim)*j/23,z))
  k.tube(contour(radius,0),.016,finish,$)
  for(const s of [1,-1]){
   const a=s>0?start:start+span
   const offset=point(.0095,a+s*PI/2,.01)
   k.rod(add(point(hole,a),offset),add(point(radius-.01,a),offset),.008,navy,$)
  }
  k.tube(contour(radius*.803,.014),.008,inlay,$)
  k.tube(contour(radius*.803,-.014),.008,inlay,$)
  if(i<2)k.bind($,i,next(i?b:a,i?35:30,80,5))
  sectors.push($)
  const cap=knob(k,on(hubs[i],.101),.079,colors[i])
  axisDisc(k,[0,0,-.132],.052,.213,seat,cap)
  axisDisc(k,[0,0,-.242],.083,.029,navy,cap)
  axisDisc(k,[0,0,-.261],.047,.014,seat,cap)
  name(k.mesh(ledge,seat,[0,0,-.045],cap),'sector-seat').rotation.x=PI/2
  if(i<2)studyPart(cap,'底角调节点','两个底端圆点分别调节 A 和 B。角片移走后，圆点仍标出原来两个底角的顶点。')
  else studyPart(cap,'拼角顶点 C','两个底角移到这里后，三个角共用同一顶点，相邻的边重合，最外侧两边方向相反。')
  if(i<2)k.bind(cap,i,next(i?b:a,i?35:30,80,5))
 }
 k.label('A · '+a+'°',on(p,.083),orange)
 k.label('B · '+b+'°',on(q,.083),teal)
 k.label('C'+(step===3?' · '+(180-a-b)+'°':''),on(r,.107),ruby)
 const tracer=k.ball(.054,satin(k,brass))
 studyPart(tracer,'描角光点',step===0?'光点沿三条边依次走过三个顶点。每次到达顶点，找出两条相邻边夹出的内角。':step===1?'光点沿过 C 的辅助直线移动，对照底边，观察这两条平行线的方向。':'光点沿拼好的三片角走过半圆，提示三片角合起来恰好是 180°。')
 function animate(t){
  const transfer=step<2?0:step===2?ease((t-.14)/.56):1
  const lift=step===2?ease(t/.14)*(1-ease((t-.70)/.14)):0
  for(let i=0;i<2;i++){
   const pos=mix(hubs[i],r,transfer)
   sectors[i].position.set(pos[0],pos[1],.078+(.199+.126*i)*lift)
   sectors[i].rotation.z=(i?-1:1)*PI*transfer
  }
  if(step===0){
   const frame=min(2,Math.floor(t*3))
   tracer.position.fromArray(on(mix(hubs[frame],hubs[(frame+1)%3],3*t-frame),.237))
  }else if(step===1)tracer.position.set((2*t-1)*max(half+.472,2.36),h/2,.237)
  else tracer.position.fromArray(add(r,point(radius,PI+PI*(step===2?clamp((t-.84)/.16,0,1):t),.164)))
  tracer.visible=step!==2||t>=.84
 }
 animate(0);k.tick(animate)
}


// One physical unit has the same length on both axes, including when the board is resized.
function plotter(k,bounds){
 const [x0,x1,y0,y1]=bounds
 const s=min(3.704/(y1-y0),6.303/(x1-x0))
 const w=(x1-x0)*s,h=(y1-y0)*s
 const X=x=>(x-(x1+x0)/2)*s,Y=y=>(y-(y1+y0)/2)*s
 const xy=(x,y,z=0)=>[X(x),Y(y),z]
 const back=name(k.group(),'plotter',{s,bounds,origin:xy(0,0)})
 studyPart(back,'坐标板','横轴与纵轴在同一板面上按相同单位长度绘制。图形缩放后，先找原点再数格。')
 const edge=satin(k,navy,.04,.51),rim=satin(k,brass,.089,.44)
 k.soft([w+.627,h+.58,.214],edge,[0,0,-.265],back,.095)
 k.soft([w+.523,h+.482,.039],rim,[0,0,-.146],back,.049)
 k.soft([w+.465,h+.426,.034],k.basic('#f3f9f8'),[0,0,-.12],back,.048)
 for(const i of [-1,1])for(const j of [-1,1]){
  const x=i*(w/2+.141),y=j*(h/2+.141)
  axisDisc(k,[x,y,-.098],.043,.023,edge,back)
  k.rod([x-.018,y-.02,-.081],[x+.018,y+.02,-.081],.007,rim,back)
 }
 const lines=[],labels=[],ticks=[],inc=s<.19?4:s<.29?2:1
 for(let i=Math.ceil(x0);i<=x1;i++){
  lines.push([xy(i,y0,-.097),xy(i,y1,-.097)])
  ticks.push([xy(i,0,-.075),[X(i),Y(0)-.053,-.075]])
  if(i%inc===0&&i!==0&&i<x1-.19)labels.push([i,X(i),Y(0)-.119,-.052,.105])
 }
 for(let j=Math.ceil(y0);j<=y1;j++){
  lines.push([xy(x0,j,-.097),xy(x1,j,-.097)])
  ticks.push([xy(0,j,-.075),[X(0)-.053,Y(j),-.075]])
  if(j%inc===0&&j!==0&&j<y1-.19)labels.push([j,X(0)-.128,Y(j),-.052,.105])
 }
 studyPart(lineSet(back,lines,'#a5c9ca'),'单位方格','每条网格线都对应一个整数坐标。两根轴的单位长度相同，横竖各走一格的距离相等。')
 const marks=lineSet(back,ticks,navy)
 for(const [a,b] of [[xy(x0,0,-.074),xy(x1,0,-.074)],[xy(0,y0,-.074),xy(0,y1,-.074)]]){
  studyPart(k.arrow(a,b,navy,.016,back),'坐标轴','两轴交点是原点。横轴向右为正，纵轴向上为正，读坐标时先读横轴再读纵轴。')
 }
 labels.push(['0',X(0)-.12,Y(0)-.12,-.044,.117],['x',w/2+.094,Y(0),-.044,.168],['y',X(0),h/2+.086,-.044,.151])
 studyPart([marks,engraving(k,labels,navy,back)],'坐标刻度','短线每隔一个单位画一条。数字可能隔几格才标一次，读数时要先看相邻数字相差多少。')
 const read=(x,y)=>[(x-X(0))/s,(y-Y(0))/s]
 return {xy,s,read,back}
}
function system(k,[sum,diff],step){
 k.grounded=true
 k.view(0,0,1.02)
 const [x,y]=systemPoint(sum,diff),{xy,read}=plotter(k,[-2,9,-1,8])
 const a=xy(max(-2,sum-8),min(8,sum+2))
 const b=xy(min(9,sum+1),max(-1,sum-9))
 const c=xy(max(-2,diff-1),max(-1,-2-diff))
 const d=xy(min(9,8+diff),min(8,9-diff))
 const steel=satin(k,slate),boss=satin(k,brass)
 const line=(p,q,m,key,drag)=>{
  const g=name(k.group(),key,{p,q})
  if(key==='sum')studyPart(g,'和固定的直线','直线上每个点的 x 与 y 相加都得到指定的和。向右走一格，就要向下走一格。')
  else studyPart(g,'差固定的直线','这条线上的点都给出相同的差 x − y。向右走一格再向上走一格，差保持不变。')
  // Independent guide rods cross in projection only. Each pair of pins
  // connects to its own retaining rail on the reverse of the plotter.
  const front=key==='sum'?.016:.109,rear=key==='sum'?-.399:-.452
  const paint=satin(k,m,.142)
  k.rod(on(p,front),on(q,front),.042,paint,g)
  k.rod(on(p,rear),on(q,rear),.022,steel,g)
  for(const tip of [p,q]){
   axisDisc(k,on(tip,(front+rear)/2),.035,front-rear+.048,steel,g)
   axisDisc(k,on(tip,rear-.024),.06,.024,paint,g)
   axisDisc(k,on(tip,front),.061,.069,boss,g)
   ring(k,on(tip,front+.032),.055,.014,paint,g)
  }
  k.dragXY(g,Object.assign((u,v)=>drag(...read(u,v)),{planeZ:front}))
  return {g,surface:front+.042}
 }
 const sumRail=line(a,b,teal,'sum',(u,v)=>({0:clamp(round(u+v),4,8)}))
 k.label('x + y = '+sum,on(mix(a,b,.108),sumRail.surface),teal)
 const p=xy(x,y,.181)
 if(step===0){
  k.label('和保持不变',on(mix(a,b,.79),sumRail.surface),navy)
 }else{
  const frontRail=line(c,d,orange,'difference',(u,v)=>({1:clamp(2*round((u-v)/2),-2,2)}))
  k.label('x − y = '+diff,on(mix(c,d,.918),frontRail.surface),orange)
  if(step>=2){
   const guide=end=>{
    // Start outside the pulsing halo at its largest radius.
    const length=hypot(end[0]-p[0],end[1]-p[1])
    const start=mix(p,end,.23/length)
    const count=max(1,round((length-.27)/.14)),stop=mix(end,p,.04/length)
    const parts=Array.from({length:count},(_,i)=>{
     const at=u=>on(mix(start,stop,u/(count-.43)),.17)
     return k.rod(at(i),at(i+.57),.012,navy)
    })
    // Span the top of the axis and the back of the brass cap.
    parts.push(axisDisc(k,on(end,.04975),.019,.2155,steel),
     axisDisc(k,on(end,.17),.04,.025,boss))
    return parts
   }
   studyPart(guide(xy(x,0)),'横坐标引线','沿竖直虚线把交点投到横轴上。上下移动不会改变横坐标，落点的读数就是 x。')
   if(step===3)studyPart(guide(xy(0,y)),'纵坐标引线','沿水平虚线把交点投到纵轴上。左右移动不会改变纵坐标，落点的读数就是 y。')
  }
  // A short boss carries the dial on the front rail without joining
  // the two independently adjustable rails at their crossing.
  const top=frontRail.surface,seat=p[2]-.011
  name(axisDisc(k,on(p,(top+seat)/2),.052,seat-top,steel,frontRail.g),'dial-seat')
  const cross=name(k.group(p),'intersection',{x,y})
  ring(k,O,.116,.012,satin(k,navy),cross)
  axisDisc(k,O,.104,.022,satin(k,ruby,.155),cross)
  axisDisc(k,[0,0,.014],.034,.006,boss,cross)
  studyPart(cross,'两直线交点','交点同时落在两条直线上。把它的两个坐标代回两个方程，可以分别核对和与差。')
  const readIntersection=(u,v)=>{
   const [cx,cy]=read(u,v)
   return {0:clamp(round(cx+cy),4,8),1:clamp(2*round((cx-cy)/2),-2,2)}
  }
  readIntersection.planeZ=cross.position.z
  k.dragXY(cross,readIntersection)
  k.label(step===3?'('+x+', '+y+')':step===2?'x = '+x:'交点',on(p,p[2]+.017),ruby)
 }
 const bead=k.ball(.063,satin(k,brass))
 studyPart(bead,'读数光点',[
  '跟着光点沿表示和的直线移动，看一个数每增加一格，另一个数怎样变化。',
  '光点沿表示差的直线移动。它经过另一条线时，两个坐标同时满足和与差的条件。',
  '光点沿竖直方向在交点与横轴之间往返，提示先读出交点的横坐标。',
  '光点沿水平方向从交点移向纵轴，读出 y，再和横坐标一起写成有序数对。'
 ][step])
 const halo=ring(k,on(p,.183),.196,.015,k.basic(ruby,.67))
 studyPart(halo,'交点提示圈','提示圈的圆心标出两条直线的公共点。读解时看圆心位置，圈的大小不代表解的范围。')
 halo.visible=step!==0
 function animate(t){
  const u=.5-.5*cos(t*tau)
  const [start,end]=step===1?[c,d]:step===2?[p,xy(x,0,.059)]:step===3?[p,xy(0,y,.059)]:[a,b]
  bead.position.fromArray(on(mix(start,end,u),.27))
  halo.scale.setScalar(.87+.198*u)
 }
 animate(0);k.tick(animate)
}
// A closed plate keeps its original front vertices for measurement. Offset
// the lower rim towards the incenter to bevel adjacent tiles without a seam
// shared by two coplanar walls.
function backing(k,front,depth,inset,material,parent){
 const [p,q,r]=front
 const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
 const weights=[length(q,r),length(r,p),length(p,q)],perimeter=weights.reduce((a,b)=>a+b)
 const centre=front.reduce((v,p,j)=>add(v,mul(p,weights[j]/perimeter)),O)
 const radius=Math.abs((q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]))/perimeter
 const inner=front.map(p=>mix(p,centre,inset/radius))
 const bottom=inner.map(p=>on(p,p[2]-depth))
 const geo=new T.BufferGeometry(),triangles=[5,4,3]
 for(let i=0;i<3;i++){
  const j=(i+1)%3
  triangles.push(i,i+3,j+3,i,j+3,j)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute([...front,...bottom].flat(),3))
 geo.setIndex(triangles)
 const side=geo.toNonIndexed()
 side.computeVertexNormals()
 k.mesh(side,material,O,parent)
 geo.dispose()
 return inner
}
function similar(k,[a,b,n],step){
 k.view(.067,.113,1.048)
 const unit=min(5.719/(a*(n+1)),3.211/(n*b))
 const A=a*unit,B=b*unit,offset=.853,span=A*(1+n)+offset
 const top=n*B/2,low=-top
 function vertex(anchor,i,j,z=0){return [anchor+A*i,low+B*j,z]}
 const rest=.012,thickness=.031
 let square
 const rim=satin(k,slate),border=satin(k,white),pin=satin(k,brass)
 function triangle(anchor,scale,small){
  const p=vertex(anchor,0,0),q=vertex(anchor,scale,0),r=vertex(anchor,0,scale)
  const points=[p,q,r]
  const holder=name(k.group(),small?'original':'enlarged',{points,unit})
  if(small)studyPart(holder,'原三角形','左边的直角三角形给出原来的两条直角边。用它作标准，比较右边对应的边长和面积。')
  else studyPart(holder,'相似三角形','右边两条直角边按同一个倍数变化。倍数是 1 时，左右两个三角形完全一样大。')
  // Recess the perimeter hardware below the tile bed. The tiles keep
  // their full mathematical footprint throughout the lift.
  const tiled=!small&&step>=2,z=tiled?rest-thickness:-.02
  const frame=tiled?z-.063:0
  const surface=points.map(v=>on(v,z))
  const face=flat(k,surface,k.basic(small?'#c2efdf':'#e6f3e9'),holder)
  backing(k,surface,z-frame+.094,.018,rim,holder)
  // The comparison board is gridded in units of the original side lengths.
  if(!small)k.bind(face,2,next(n,1,3))
  for(const [u,v,color,idx] of [[p,q,orange,0],[p,r,teal,1],[q,r,navy,2]]){
   const line=k.rod(on(u,frame),on(v,frame),.044,satin(k,color),holder)
   k.bind(line,idx,next([a,b,n][idx],[2,2,1][idx],[6,5,3][idx]))
   const back=k.rod(on(u,frame-.11),on(v,frame-.11),.036,slate,holder)
   studyPart([line,back],['对应底边','对应竖边','对应斜边'][idx],[
    '比较两个三角形的水平直角边。用右图底边长除以左图底边长，得到从左图到右图的放大倍数。',
    '两条竖直的直角边也是一对对应边。检查它们的长度比是否和两条底边的长度比相同。',
    '两个直角所对的边互相对应。两条直角边同时变为原来的几倍，斜边也变为原来的几倍。'
   ][idx])
   if(step>0&&!small)for(let i=1;i<n;i++)studyPart(knob(k,on(mix(u,v,i/n),frame),.056,color,holder),'对应边分点','分点把右图的每条边分成等长的小段，每段都和左图的对应边一样长。数段数就能读出倍数。')
  }
  for(const point of points){
   studyPart([axisDisc(k,on(point,frame-.049),.062,.202,pin,holder),
    axisDisc(k,on(point,frame-.158),.045,.016,navy,holder),
    ring(k,on(point,frame+.046),.062,.014,navy,holder)],'三角形顶点','先把左右两图的直角顶点配对，再沿对应边找出另外两对顶点。对应顶点处的角一样大。')
  }
  const size=min(.184,A*.302,B*.302),inset=tiled?.022:.045,u=size-.015,v=size+.015
  const path=new T.Shape([[inset,u],[u,u],[u,inset],[v,inset],[v,v],[inset,v]].map(a=>new T.Vector2(...a)))
  const mark=k.mesh(new T.ExtrudeGeometry(path,{depth:.01,bevelEnabled:false}),navy,on(p,tiled?rest:z),holder)
  studyPart(mark,'直角标记','两幅图的底边和竖边都垂直。计算每个三角形的面积时，可以把这两条边分别当作底和高。')
  if(!small)square=mark
  return points
 }
 const [p,q,r]=triangle(-span/2,1,true)
 const left=p[0]+A+offset
 const [P,Q,R]=triangle(left,n,false)
 const tiles=[],templates=[]
 if(step>=2){
  for(let i=0;i<n;i++)for(let j=0;i+j<n;j++){
   const l=vertex(left,i,j),rt=vertex(left,i+1,j),t=vertex(left,i,j+1),far=vertex(left,i+1,j+1)
   for(const reversed of [false,true]){
    if(reversed&&i+j+1===n)continue
    const slot=Number(reversed)
    let tile
    if(templates[slot]){
     tile=templates[slot].clone()
     tile.children[0].material=tile.children[0].material.clone()
     k.root.add(tile)
    }else{
     const tri=(reversed?[rt,far,t]:[l,rt,t]).map(v=>add(v,mul(l,-1)))
     tile=templates[slot]=name(k.group(),'tile',{reversed})
     if(reversed)studyPart(tile,'倒置拼片','倒置的小三角形转半圈就能和原三角形重合。数面积时也要把这些拼片算进去。')
     else studyPart(tile,'正向拼片','这些小三角形与左图大小和方向都相同。把右图所有方向的拼片数相加，就是面积的倍数。')
     flat(k,tri,k.basic(reversed?'#ffcb7e':'#70d8c9'),tile)
     const borderPoints=backing(k,tri,thickness,.011,rim,tile).map(v=>on(v,.008))
     for(let v=0;v<3;v++)k.rod(borderPoints[v],borderPoints[(v+1)%3],.008,border,tile)
    }
    tile.position.fromArray(on(l,rest))
    tiles.push(tile)
    k.bind(tile,2,next(n,1,3))
   }
  }
 }
 if(step<=1){
  k.label(a+' cm',on(mix(p,q,.51),.044),orange)
  k.label(a*n+' cm',on(mix(P,Q,.51),.044),orange)
  k.label(b+' cm',on(mix(p,r,.52),.044),teal)
  k.label(b*n+' cm',on(mix(P,R,.52),.044),teal)
 }else{
  k.label(a*b/2+' cm²',on(mix(mix(p,q,.39),r,.32),-.02),teal)
  // Both marks follow their supporting faces, even during a lift. The
  // area pointer is in the first cell, above its diagonal for n=2,3.
  tiles[0].children[0].add(square)
  square.position.set(0,0,0)
  k.label(a*b*n*n/2+' cm²',[n*A*.39*.68,n*B*.32,0],orange,tiles[n===1?0:1].children[0])
 }
 const probe=[p,P].map(()=>k.ball(.064,satin(k,ruby,.21)))
 studyPart(probe,'对应边光点','两个光点从对应顶点一起出发，到达另一对顶点时也同步。比较它们走过的路程，检查边长的倍数。')
 function animate(t){
  const f=.5-.5*cos(t*tau)
  for(const [i,tri] of [[0,[p,q,r]],[1,[P,Q,R]]]){
   const v=step===0?0:step===1?1:2
   probe[i].position.fromArray(on(mix(tri[v],tri[(v+1)%3],f),i&&step===3?.262:.132))
  }
  for(let i=0;i<tiles.length;i++){
   const selected=min(tiles.length-1,Math.floor(t*tiles.length))===i
   tiles[i].position.z=rest+(step===3&&selected?.127*sin(PI*(t*tiles.length-i))**2:0)
   tiles[i].children[0].material.color.set(selected&&step===3?'#ffc04a':tiles[i].userData.reversed?'#ffcb7e':'#70d8c9')
  }
 }
 animate(0);k.tick(animate)
}
function inverse(k,[area,x],step){
 k.grounded=true
 k.view(0,0,1.016)
 const both=step===3,y=area/x
 // At x=1 the upper left foot is level with y=area. Reserve .14 scene
 // units for the arrowhead (.096), the foot (.032) and a small gutter.
 const heightAtEdge=both?2*area:area+.75
 const margin=max(.39,.14*heightAtEdge/(3.704-(both?2:1)*.14))
 const limit=max(5,area)+margin
 const xmin=both?-limit:-.75,xmax=both?limit:max(7.19,limit)
 const {xy,s,read,back}=plotter(k,[xmin,xmax,both?-limit:-.75,limit])
 // Tie the visible corner fasteners to a pair of rear mounting rails.
 const halfW=(xmax-xmin)*s/2+.141,halfH=(limit-(both?-limit:-.75))*s/2+.141
 const metal=satin(k,slate,.07,.46),cap=satin(k,brass)
 for(const side of [-1,1]){
  const Y=side*halfH
  k.soft([2*halfW+.17,.146,.058],metal,[0,Y,-.4],back,.021)
  for(const X of [-halfW,halfW]){
   axisDisc(k,[X,Y,-.437],.051,.018,cap,back)
   k.rod([X-.023,Y,-.447],[X+.023,Y,-.447],.006,navy,back)
  }
 }
 const origin=xy(0,0),base=xy(x,0),p=xy(x,y),end=xy(0,y)
 const rectangle=name(flat(k,[origin,base,p,end],k.basic(jade,.325)),'rectangle',{x,y,s})
 studyPart(rectangle,'定面积矩形','以原点和动点作对角顶点，长方形面积是 x 与 y 的乘积。固定面积后，底变长，高就要缩短。')
 const dragX=(u,v)=>({1:clamp(round(read(u,v)[0]),1,5)})
 // Three feet sit on the axes. Only the free corner reaches the board.
 for(const v of [origin,base,p,end]){
  const foot=v===p?-.103:-.058,shoulder=-.024
  axisDisc(k,on(v,(foot+shoulder)/2),.032,shoulder-foot,metal,rectangle)
  const collar=axisDisc(k,on(v,.001),.041,.05,cap,rectangle)
  if(v===base)k.dragXY(collar,dragX)
 }
 const edge=(a,b,r,m)=>{
  const trim=.041/hypot(b[0]-a[0],b[1]-a[1])
  return k.rod(mix(a,b,trim),mix(b,a,trim),r,m)
 }
 const width=edge(origin,base,.024,satin(k,orange))
 const height=edge(base,p,.024,satin(k,teal))
 studyPart([width,edge(end,p,.018,teal)],'矩形的底','底边从原点伸到动点正下方，它的长度是正数 x。左右拖动底边，可以改变 x。')
 studyPart([height,edge(end,origin,.024,navy)],'矩形的高','高等于面积除以底，也就是 y。面积固定时，如果底变成两倍，高就缩短到一半。')
 k.bind(rectangle,0,next(area,2,12,2))
 k.bind(height,0,next(area,2,12,2))
 k.dragXY(width,dragX)
 if(step>=2){
  // A logarithmic sample distribution resolves both asymptotic ends of each branch.
  for(const sign of both?[1,-1]:[1]){
   const lower=area/limit,upper=sign===1?xmax:limit
   const curve=Array.from({length:116},(_,i)=>{
    const u=sign*lower*(upper/lower)**(i/115)
    return xy(u,area/u,.065)
   })
   const branch=name(k.tube(curve,.027,satin(k,sign===1?teal:orange)),'hyperbola',{curve,sign})
   for(const v of [curve[0],curve.at(-1)]){
    axisDisc(k,on(v,-.023),.022,.164,metal,branch)
    k.ball(.029,cap,v,branch)
   }
   if(sign>0)studyPart(branch,'第一象限曲线','第一象限里 x 和 y 都为正。保持乘积不变，曲线上的点越往右，离横轴就越近。')
   else studyPart(branch,'第三象限曲线','把第一象限点的两个坐标同时变号，乘积不变。第三象限这一支与第一象限那一支关于原点对称。')
   k.bind(branch,0,next(area,2,12,2))
  }
 }
 const marker=name(k.group(on(p,.074)),'point',{x,y})
 // Keep the drag plane and crown height. The rolled bezel bridges the rail
 // (top .092) and its two end stops (top .094).
 const radius=.113*.872,seat=.121,underside=.099
 const section=([r,z])=>new T.Vector2(r,z-marker.position.z)
 const profile=[[0,underside],[.104,underside]]
 for(let i=0;i<=12;i++){
  const angle=-PI/2+i*PI/8
  profile.push([.113+.014*cos(angle),seat+.014*sin(angle)])
 }
 profile.push([0,seat])
 k.mesh(new T.LatheGeometry(profile.map(section),112),satin(k,navy),O,marker).rotation.x=PI/2
 const dome=new T.SphereGeometry(radius,32,22,0,tau,0,PI/2).rotateX(PI/2)
 const rise=seat-marker.position.z
 k.mesh(dome.scale(1,1,(radius-rise)/radius),satin(k,ruby,.155),[0,0,rise],marker)
 // A decreasing curve always clears the two diagonal feet, which land on
 // the brass corner collar instead of passing a central post through the line.
 const foot=new T.Shape([[.031,.026],[.040,.026],[.079,.043],
  [.079,underside],[.062,underside],[.062,.044]].map(section))
 const support=new T.ExtrudeGeometry(foot,{depth:.012,bevelEnabled:false})
 support.translate(0,0,-.006).rotateX(PI/2)
 for(const angle of [PI/4,-3*PI/4])k.mesh(support,cap,O,marker).rotation.z=angle
 studyPart(marker,'矩形右上顶点','这个顶点的横坐标是底，纵坐标是高。左右拖动它，观察两个坐标的乘积是否保持不变。')
 k.dragXY(marker,Object.assign((u,v)=>dragX(u,v),{planeZ:marker.position.z}))
 k.label('x = '+x,on(base,.026),orange)
 k.label('y '+(Number.isInteger(y*100)?'=':'≈')+' '+Number(y.toFixed(2)),on(p,marker.position.z+radius),teal)
 if(both)k.label('第三象限',xy(-Math.sqrt(area),-Math.sqrt(area),.092),orange)
 const dot=k.ball(.051,satin(k,brass))
 studyPart(dot,'跟踪光点',step===0?'光点沿矩形的边走一圈，经过横轴上的底和竖直的高。求面积只需把这两条边的长度相乘。':step===1?'光点沿右边上下移动，标出底边到顶点的距离。把这个高度乘底，检查面积是否正确。':'光点沿第一象限的曲线往返。每到一处，把对应的横坐标和纵坐标相乘，结果都一样。')
 const other=both?k.ball(.051,satin(k,brass)):null
 if(other)studyPart(other,'对称光点','两个光点到原点的距离相等，方向相反。下方光点的横纵坐标都为负，不能直接当作矩形边长。')
 function animate(t){
  const f=.5-.5*cos(t*tau)
  if(step<=1){
   const pts=[origin,base,p,end,origin],i=min(3,Math.floor(t*4))
   dot.position.fromArray(on(step===1?mix(base,p,f):mix(pts[i],pts[i+1],4*t-i),.231))
  }else{
   const u=1+4*f
   dot.position.fromArray(xy(u,area/u,.231))
   if(other)other.position.fromArray(xy(-u,-area/u,.231))
  }
 }
 animate(0);k.tick(animate)
}


function tangent(k,[r,angle],step){
 k.view(.016,.018,1.041)
 const q=angle*degree,L=max(2.43,.631*r)
 const s=2.006/hypot(r,L),R=r*s
 const normal=point(1,q),unit=point(1,q+PI/2)
 const P=mul(normal,R),Q=add(P,mul(unit,2*s))
 const body=name(k.group(),'disk',{R,s,P,Q,unit})
 studyPart(body,'可调圆面','点圆面可以改变半径。比较切线与圆的关系时，要看圆周上的公共点有几个。')
 const edge=satin(k,navy),goldM=satin(k,brass,.131,.49)
 axisDisc(k,[0,0,-.149],R,.119,k.mat('#bcdfdf',.421,.09,.33),body)
 ring(k,[0,0,-.179],R,.031,edge,body)
 // Turned lip supports the raised circumference on the transparent dial.
 const profile=[[R-.021,-.099],[R+.017,-.099],[R+.017,-.054],
  [R+.012,-.037],[R-.014,-.037],[R-.021,-.099]]
 const lip=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),112)
 k.mesh(lip,edge,O,body).rotation.x=PI/2
 const boundary=name(ring(k,[0,0,0],R,.043,satin(k,teal),body),'circle')
 studyPart(boundary,'圆周','圆周上的每个点到圆心都相距一个半径。直线与这条边界只有一个公共点时，叫作圆的切线。')
 k.bind(body,0,next(r,2,5))
 const ticks=[]
 for(let i=0;i<72;i++){
  const a=i*5*degree
  const inner=i%6?.944:.861
  ticks.push([point(R*inner,a,-.086),point(R*.979,a,-.086)])
  if(i%18===0)studyPart([axisDisc(k,point(R*.814,a,-.149),.032,.147,goldM,body),
   axisDisc(k,point(R*.814,a,-.227),.046,.016,edge,body)],'四分圆标记','四个标记把一周分成四等份。切点转过相邻两个标记之间的角度，半径就转了 90°。')
 }
 // Decorative ticks must not intercept a drag on the adjacent contact pin.
 studyPart(lineSet(body,ticks,slate),'圆周角度刻度','沿圆周相邻短刻度间隔 5°。读刻度可以确定半径 OP 从起始方向转过的角度。').raycast=()=>{}
 const rightLine=point(R,0,-.081)
 studyPart(dotted(k,[0,0,-.081],rightLine,.009,slate,body,11),'零度方向','从圆心水平向右的虚线给出转角的起点。沿逆时针方向量到半径 OP，得到点 P 的位置角。')
 if(q>0)studyPart(k.tube(Array.from({length:57},(_,i)=>point(.36*R,q*i/56,-.076)),.014,goldM,body),'半径转角弧','弧线从零度方向扫到半径 OP。拖动 P 会改变这个角，半径与切线的夹角始终是直角。')
 // All construction rods lie in one plane, clear of the graduated rim.
 const railZ=.09,rail=p=>on(p,railZ)
 // Fit low domed buttons on the rods. Their pick origins are independent
 // of the visible crown, so the original drag plane remains unchanged.
 const button=(pos,seat,r,color,onRim=false)=>{
  const g=k.group(pos),rise=seat-pos[2],top=rise+.011
  if(onRim){
   // The ten-sided torus has a flat crest between 72° and 108°.
   const crest=.043*sin(2*PI/5),bottom=2*railZ-seat
   axisDisc(k,[0,0,(crest+bottom)/2-pos[2]],.026,bottom-crest,edge,g)
  }
  axisDisc(k,[0,0,rise+.0055],r,.011,edge,g)
  const cap=new T.SphereGeometry(r*.87,32,10,0,tau,0,PI/2).rotateX(PI/2)
  k.mesh(cap.scale(1,1,.024/(r*.87)),satin(k,color,.155),[0,0,top],g)
  return g
 }
 studyPart(name(k.rod(rail(O),rail(P),.039,satin(k,orange)),'OP'),'半径 OP','从圆心 O 连到圆周上的 P。过 P 作垂直于 OP 的直线，就得到圆在 P 处的切线。')
 for(let j=1;j<r;j++){
  const pos=on(mul(normal,j*s),.141)
  studyPart(k.rod(add(pos,mul(unit,-.047)),add(pos,mul(unit,.047)),.012,navy),'半径分度线','分度线把半径分成每段 1 cm 的小段。从圆心数到圆周，就能读出半径有多少厘米。')
 }
 const A=add(P,mul(unit,-L*s)),B=add(P,mul(unit,L*s))
 let other
 if(step>0){
  const line=name(k.rod(rail(A),rail(B),.033,edge),'tangent',{A,B})
  studyPart(line,'过 P 的切线','这条直线经过 P 并垂直于 OP。圆心到直线的距离恰好是半径，直线与圆只有一个公共点。')
  k.bind(line,1,next(angle,0,345,5))
  // The two arms have different diameters. Seat each end of the square
  // independently, leaving the comparison secant clear below the elbow.
  const mark=k.group(on(P,.129))
  mark.rotation.z=q
  k.box([.176,.032,.019],teal,[-.088,.16,.0095],mark)
  k.box([.032,.144,.019],teal,[-.16,.072,.0095],mark)
  k.box([.026,.032,.006],teal,[-.013,.16,-.003],mark)
  studyPart(mark,'切点直角标记','小方角标在 P 处。它标明半径 OP 与切线垂直，拖动切点后这两条线仍然垂直。')
  if(step<3){
   studyPart(name(flat(k,[O,P,Q].map(rail),k.basic(gold,.31)),'right-triangle'),'直角三角形 OPQ','OP 和 PQ 是两条直角边。用勾股定理可得 OQ²＝OP²＋PQ²，因而 OQ 比半径长。')
   studyPart(name(k.rod(rail(O),rail(Q),.023,satin(k,ruby)),'OQ'),'斜边 OQ','OQ 连接圆心与切线上另一个点。直角三角形的斜边长于直角边 OP，所以 Q 在圆外。')
   studyPart(button(rail(Q),.123,.088,ruby),'切线上一点 Q','从切点 P 沿切线走 2 cm 到达 Q。比较 OQ 和 OP 的长度，看看哪个点离圆心更远。')
   k.label('Q',on(Q,.158),ruby)
  }else{
   // The comparison line goes through P. Its other intersection S follows from |P+t·w|²=R².
   const alpha=.412,dir=add(mul(unit,cos(alpha)),mul(normal,-sin(alpha)))
   const S=add(P,mul(dir,2*R*sin(alpha))),F=mix(P,S,.5)
   const start=add(P,mul(dir,-.341)),end=add(S,mul(dir,.322))
   studyPart(name(k.rod(rail(start),rail(end),.025,satin(k,ruby)),'secant',{S,F,start,end}),'过 P 的割线','这条直线也经过 P，但与 OP 不垂直。它穿过圆内，又从另一点穿出，和圆有两个公共点。')
   studyPart(button(rail(S),.115,.081,ruby,true),'第二交点','沿割线从 P 向圆内走，再次到达圆周的位置就是第二交点。它到圆心的距离也等于半径。')
   const foot=dotted(k,rail(O),rail(F),.013,navy,undefined,11)
   foot.push(axisDisc(k,rail(F),.066,.081,goldM))
   studyPart(foot,'圆心到割线的垂线','从圆心向割线作垂线，垂足在两个交点的正中间。虚线段短于半径，说明这条直线穿过圆内。')
   k.label('第二交点',on(S,.15),ruby)
   other=[start,end]
  }
 }
 studyPart([axisDisc(k,[0,0,-.051],.097,.36,edge),axisDisc(k,[0,0,.136],.061,.023,goldM),
  axisDisc(k,[0,0,-.235],.125,.022,edge),axisDisc(k,[0,0,-.25],.062,.019,goldM)],'圆心 O','圆心是半径的起点。判断一条直线与圆的位置关系时，从这里量到直线的垂直距离。')
 const pin=name(button(on(P,.044),.129,.119,gold,true),'contact')
 studyPart(pin,'切点 P','拖动 P 可以换一个相切的位置。半径的末端和切线在这里相遇，P 始终留在圆周上。')
 const readContact=(x,y)=>{
  if(hypot(x,y)<1e-8)return {1:angle}
  const deg=(atan2(y,x)/degree+360)%360
  return {1:deg>=352.5?0:min(345,5*round(deg/5))}
 }
 readContact.planeZ=pin.position.z
 k.dragXY(pin,readContact)
 k.label('O',on(O,.1475),navy)
 k.label('P · '+angle+'°',on(P,.164),orange)
 const dot=k.ball(.047,satin(k,jade))
 studyPart(dot,'作图光点',[
  '光点沿半径从圆心到圆周往返。观察它的终点 P，下一步的切线就经过这里。',
  '光点沿切线经过 P，只有到 P 时才落在圆周上，其余位置都在圆外。',
  '光点顺着斜边 OQ 来回移动。比较它到达 Q 和到达圆周时离圆心的距离。',
  '光点沿割线移动，先后经过两个交点。两次经过圆周之间的那段路位于圆内。'
 ][step])
 function animate(t){
  const f=.5-.5*cos(t*tau)
  const [start,end]=step===0?[O,P]:step===1?[A,B]:step===2?[O,Q]:other
  dot.position.fromArray(on(mix(start,end,f),.221))
 }
 animate(0);k.tick(animate)
}
export const middleModels={equation,triangle,system,similar,inverse,tangent}

