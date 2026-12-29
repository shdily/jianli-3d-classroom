import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {wheel as sine} from './wheel.js'
import {measure,trace} from './lesson-trace.js'
import {studyPart} from './study-part.js'

const {PI,sin,cos,sqrt,atan2,abs,min,max,hypot,floor,round}=Math,tau=2*PI
const O=[0,0,0]
const orange='#ff9118',honey='#ffbd2d',jade='#02bfa5',teal='#048374',red='#fd5544'
const ink='#23383f',slate='#47616b',silver='#b2c9c9',cream='#fff4d6'
const arc=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
const next=(x,lo,hi,d=1)=>x+d>hi?lo:x+d
const clamp=(x,a,b)=>min(b,max(a,x))
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const plus=(p,q)=>p.map((a,j)=>a+q[j])
const lerp=(p,q,f)=>p.map((a,j)=>a+(q[j]-a)*f)
const scale=(p,s)=>p.map(x=>x*s)
function enamel(k,color,shine=.095,metal=.22){
 const m=k.mat(color,1,metal,.25)
 m.emissive.set(color);m.emissiveIntensity=shine
 return m
}
function batch(k,lines,color,opacity=.87,parent=k.root){
 if(!lines.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(lines.flat(2),3))
 const node=new T.LineSegments(geo,new T.LineBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1}))
 parent.add(node)
 return node
}
function panel(k,points,color,alpha=1,parent){
 const geo=new T.BufferGeometry(),indices=[]
 for(let i=2;i<points.length;i++)indices.push(0,i-1,i)
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setIndex(indices);geo.computeVertexNormals()
 return k.mesh(geo,k.basic(color,alpha),O,parent)
}
function button(k,pos,col,r=.094,parent){
 const g=k.group(pos,parent)
 k.ball(r,enamel(k,col,.22),O,g)
 k.ring(r*1.08,r*.09,k.basic(ink),O,g).rotation.x=0
 return g
}
// On a flat dial the grip sits on the front face rather than passing
// through the board. Its local origin remains the drag target.
function dialGrip(k,pos,col,r,parent){
 const g=k.group(pos,parent)
 k.cyl(r*.91,r,.048,enamel(k,col,.22),O,g).rotation.x=PI/2
 k.mesh(new T.TorusGeometry(r*.76,.007,6,32),k.basic(ink),[0,0,.024],g)
 return g
}
function rail(k,p,q,tint,g=k.root){
 const line=k.rod(p,q,.017,k.basic(tint),g)
 const vertical=abs(q[1]-p[1])>abs(q[0]-p[0])
 const stops=new T.InstancedMesh(line.geometry,k.mat(tint),2)
 const m=new T.Matrix4().makeRotationZ(vertical?PI/2:PI)
 m.scale(new T.Vector3(.015/.017,.144/line.geometry.parameters.height,.015/.017))
 stops.setMatrixAt(0,m.setPosition(...p));stops.setMatrixAt(1,m.setPosition(...q));g.add(stops)
 return line
}
// One batch of geometry for the engraved numerals. No external font or bitmap.
const digits={
 '0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg',
 '6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','-':'g','x':'hi','y':'jkl'
}
const strokes={
 a:[-.28,.5,.28,.5],b:[.28,.5,.28,0],c:[.28,0,.28,-.5],d:[-.28,-.5,.28,-.5],
 e:[-.28,0,-.28,-.5],f:[-.28,.5,-.28,0],g:[-.28,0,.28,0],
 h:[-.32,.37,.32,-.43],i:[-.32,-.43,.32,.37],j:[-.32,.44,0,0],k:[.32,.44,0,0],l:[0,0,-.23,-.52]
}
function marks(k,items,color,parent){
 const coords=[]
 for(const [text,x,y,z,h] of items){
  const words=String(text)
  for(let j=0;j<words.length;j++)for(const seg of digits[words[j]]||''){
   const [x1,y1,x2,y2]=strokes[seg],cx=x+h*.82*(j-(words.length-1)/2)
   const size=.062*h/hypot(y2-y1,x2-x1),dx=size*(y2-y1),dy=size*(x1-x2)
   const start=[cx+x1*h,y+y1*h,z],end=[cx+x2*h,y+y2*h,z]
   const corner=(v,s)=>[v[0]+dx*s,v[1]+dy*s,z]
   coords.push(...corner(start,1),...corner(end,1),...corner(end,-1),...corner(start,1),...corner(end,-1),...corner(start,-1))
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 return k.mesh(geo,k.basic(color),O,parent)
}

// Cylinder and cone use a single length scale. Gaps are for inspection only.
function solid(k,[r,h],step,cone=false){
 const pitch=cone?[.323,.41,.333,.201][step]:[.351,1.032,.168,.346][step]
 const s=min(1.763/r,3.197/h,3.36/(h*cos(pitch)+2*r*sin(pitch)))
 const R=r*s,H=h*s,half=H/2
 const brass=enamel(k,orange,.128,.43),line=enamel(k,teal,.07,.33)
 k.view([.337,.139,.311,.273][step],pitch,cone?1.126:1.035)
 const top=k.group([0,half,0]),base=k.group([0,-half,0])
 top.name='top-plane';base.name='base-plane'
 const lid=cone?base:top
 const area=(r===1?'':r*r)+'π'
 studyPart(lid,cone?'圆锥底面':'圆柱上底面','底面是半径为 '+r+' cm 的圆，面积是 '+area+' cm²。'+(cone?'计算圆锥体积时，把底面积乘高的结果再除以 3。':'沿高叠起同样大小的圆面，就形成圆柱。'))
 // One plane per exposed end. Its vertices coincide with the side's rim.
 const segments=cone?128:96
 const circle=new T.CircleGeometry(R,segments).rotateX(-PI/2)
 const rimGeo=tube=>new T.TorusGeometry(R,tube,8,segments).rotateX(-PI/2)
 const cap=(parent,y,material)=>{
  material.forceSinglePass=true
  return k.mesh(circle,material,[0,y,0],parent)
 }
 cap(lid,0,k.mat(honey,step===1?.81:.612,.14,.26))
 const border=k.mesh(rimGeo(.029),brass,O,lid)
 const radius=[k.rod(O,[-R,0,0],.029,brass,lid),k.ball(.047,ink,O,lid)]
 studyPart(button(k,[-R,0,0],orange,.067,lid),'半径调节钮','圆钮标出半径在圆周上的端点。合拢后点圆钮改变半径。高不变时，半径扩大到两倍，体积就扩大到四倍。')
 k.bind(lid,0,next(r,1,8))
 const ticks=[]
 for(let i=1;i<r;i++)for(const y of [-.03,.03])ticks.push([[-i*s,y,-.05],[-i*s,y,.05]])
 if(ticks.length)radius.push(batch(k,ticks,ink,.97,lid))
 studyPart(radius,'底面半径尺','从黑色圆心沿橙色线段量到圆周，半径是 '+r+' cm。直径经过圆心，长 '+2*r+' cm。')
 k.label('r = '+r+' cm',[-R*.704,.044,0],orange,lid)
 if(cone){
  studyPart(border,'底面圆周','这条圆周是底面与侧面相接的边界。绕它一圈的长度是 '+2*r+'π cm。')
  // Open cutaway avoids intercepting a click on the interior of the base.
  const start=16*tau/128,end=118*tau/128
  const geo=new T.CylinderGeometry(0,R,H,102,1,true,start,end-start)
  const side=k.mesh(geo,k.mat(jade,.54,.23,.2))
  const cutaway=k.mesh(new T.CylinderGeometry(0,R,H,26,1,true,end,tau+start-end),k.mat(jade,.214,.22,.25))
  studyPart([side,cutaway],'圆锥侧面','侧面从底面圆周收拢到锥顶。较透明的部分方便看清里面的高，圆锥仍是完整的。')
  k.bind(side,1,next(h,1,12))
  // The three markings meet at one apex. A constant-width height rod
  // breaches the side on slender cones. At the end of this taper its
  // centre is .044 from a generator, clear of both radii (.023 + .013).
  const slant=hypot(H,R),taper=.044*slant/R
  function pointedMark(length,width){
   const sides=12,geo=new T.CylinderGeometry(0,width,length,sides,2)
   const {position,normal}=geo.attributes,tilt=atan2(width,taper)
   // Slide the middle ring up to the taper and keep the lower shaft round.
   for(let j=0;j<=sides;j++){
    const x=sin(tau*j/sides),z=cos(tau*j/sides),joint=j+sides+1
    position.setXYZ(joint,width*x,length/2-taper,width*z)
    normal.setXYZ(j,x*cos(tilt),sin(tilt),z*cos(tilt))
    normal.setXYZ(joint,x*cos(tilt/2),sin(tilt/2),z*cos(tilt/2))
    normal.setXYZ(joint+sides+1,x,0,z)
   }
   return geo
  }
  const height=k.mesh(pointedMark(H,.023),k.basic('#c94530'))
  studyPart(k.ball(.062,red,O,top),'锥顶','圆锥侧面上的母线都经过这个点。改变高时，锥顶到底面的距离也会改变。')
  k.bind(top,1,next(h,1,12))
  const length=min(.178,H*.258,R*.41)
  studyPart([height,
   k.rod([0,-half+length,0],[length,-half+length,0],.012,ink),
   k.rod([length,-half,0],[length,-half+length,0],.012,ink)
  ],'圆锥高与直角标记','小方角标明高与底面垂直。从锥顶到底面圆心的距离是 '+h+' cm，计算体积时用这个长度。')
  const generator=pointedMark(slant,.013)
  studyPart([start,end].map(angle=>{
   const x=R*sin(angle),z=R*cos(angle),rod=k.mesh(generator,line,[x/2,0,z/2])
   rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-x,H,-z).normalize())
   return rod
  }),
   '圆锥母线','母线沿侧面从锥顶连到底面圆周。它斜着走，比从锥顶垂直到底面的高更长。')
  if(step>0){
   const rim=k.mesh(rimGeo(.019),k.basic(slate,.89),O,top)
   const dashed=[],count=max(3,round(H/.24))
   for(let j=0;j<8;j++)for(let i=0;i<count;i++){
    // Between the cardinal directions so no line goes through the radius grip.
    const a=(j+.5)*tau/8,p=t=>[R*cos(a),H*(t-.5),R*sin(a)]
    dashed.push([p(i/(count-.45)),p((i+.55)/(count-.45))])
   }
   studyPart(rim,'对照圆柱上底圈','这个圆环与圆锥底面一样大，圆心在锥顶。上下两圈的距离恰好是圆锥的高。')
   studyPart(batch(k,dashed,slate,.911),'同底等高的圆柱','每列虚线从底面连到上方圆环，高 '+h+' cm。它们勾出的圆柱与圆锥同底等高，体积是圆锥的三倍。')
   k.label('同底等高',[R,0,0],jade,top)
  }
  const slice=k.group()
  const rim=rimGeo(.017)
  k.mesh(rim,enamel(k,red,.15),O,slice)
  const {position,normal}=rim.attributes,rest=position.array.slice()
  position.setUsage(T.DynamicDrawUsage)
  studyPart(cap(slice,0,k.basic(red,.26)),'平行截面圆面','平行于底面切开，切口是一个圆面。切到圆锥高度的一半时，截面半径是底面半径的一半，面积是底面积的四分之一。')
  // Keep the section clear of the two end markers even on very flat cones.
  const low=max(.117,(length+.015)/H,.055/H),high=min(.903,1-.07/H,1-.04/R)
  studyPart(slice,'平行截面圆周','沿与底面平行的方向切开圆锥，截面是圆。截面越靠近锥顶，圆的半径越小。')
  k.tick(t=>{
   const u=low+(high-low)*(.5-.5*cos(tau*t))
   slice.position.y=H*(u-.5);slice.scale.setScalar(1-u)
   // Shrink the section radius, keeping a round stroke of constant thickness.
   const offset=rim.parameters.tube*u/(1-u)
   for(let i=0;i<rest.length;i++)position.array[i]=rest[i]+normal.array[i]*offset
   position.needsUpdate=true
   rim.boundingBox=rim.boundingSphere=null
  })
  k.label('h = '+h+' cm',[0,H*.174,0],red)
 }else{
  const parts=[],cuts=[],upperEdges=[]
  const sliceGeo=new T.CylinderGeometry(R,R,s,96,1,true)
  const layers=[k.mat('#00b39f',.727,.19,.27),k.mat('#28cabb',.652,.16,.25)]
  const seam=k.basic('#006f63',.813),upper=k.basic('#02796d',.65)
  seam.forceSinglePass=upper.forceSinglePass=true
  const edge=new T.TorusGeometry(R,.011,6,96).rotateX(-PI/2)
  // All of these parts use solid colours. Keep the lit normals and indices,
  // but don't retain or upload texture coordinates for untextured surfaces.
  for(const g of [circle,edge,sliceGeo])g.deleteAttribute('uv')
  lid.traverse(o=>{if(o.isMesh)o.geometry.deleteAttribute('uv')})
  const separates=h>1&&step>=2
  const cutMaterial=separates?layers.map(m=>m.clone()):[]
  for(let i=0;i<h;i++){
   const part=k.group()
   part.name='centimetre-layer'
   part.userData.assembly={name:'第'+(i+1)+'个圆柱薄层',note:'每层厚 1 cm，体积是 '+area+' cm³。从下往上叠到这一层，共高 '+(i+1)+' cm，体积是 '+((i+1)*r*r===1?'':(i+1)*r*r)+'π cm³。'}
   const disk=k.mesh(sliceGeo,layers[i%2],O,part)
   disk.userData.lengthPerUnit=s
   if(i>0)k.mesh(edge,seam,[0,-s/2,0],part)
   else studyPart(cap(part,-s/2,layers[0].clone()),'圆柱下底面','下底面与上底面平行，大小相同。两面重叠时能完全对齐，面积都是 '+area+' cm²。')
   if(separates){
    if(i>0)cuts.push(cap(part,-s/2,cutMaterial[i%2]))
    if(i<h-1){
     cuts.push(cap(part,s/2,cutMaterial[i%2]))
     upperEdges.push(k.mesh(edge,upper,[0,s/2,0],part))
    }
   }
   k.bind(part,1,next(h,1,12));parts.push(part)
  }
  studyPart([base,border],'上下底面圆周','两个圆环分别围住上、下底面，周长都是 '+2*r+'π cm。各层紧贴时，两圈之间的垂直距离是 '+h+' cm。')
  k.mesh(rimGeo(.026),line,O,base).geometry.deleteAttribute('uv')
  const x=R+.245,ruler=k.group()
  studyPart(ruler,'圆柱高度尺','每格表示 1 cm。'+(separates?'深色刻度段对齐每一层，浅色连接线表示间隙，不计入高度。':'')+'各层紧贴时，上下底面之间的垂直距离是 '+h+' cm。')
  let followLayers
  if(separates)followLayers=layerRuler(k,ruler,[x,0,0],parts,s,ink)
  else{
   rail(k,[x,-half,0],[x,half,0],ink,ruler)
   const divisions=[-half,half].map(y=>[[R+.026,y,0],[x,y,0]])
   for(let i=1;i<h;i++)divisions.push([[x-.066,-half+i*s,0],[x+.066,-half+i*s,0]])
   batch(k,divisions,ink,.95,ruler)
  }
  k.bind(ruler,1,next(h,1,12))
  if(step===1)k.label('S = '+r*r+'π cm²',[.416*R,.05,.377*R],teal,top)
  else k.label((step===2?'合拢高 ':'h = ')+h+' cm',[x,0,0],teal)
  if(step===2)k.label(h+' 层 · 每层 1 cm',[0,s*.46,R],orange,parts.at(-1))
  const spread=min(.735,.208*(h-1))
  if(step===0||h===1)measure(k,[[x,-half,.112],[x,half,.112]])
  if(step===1||step===0)trace(k,t=>[-R*cos(tau*t),.216,R*sin(tau*t)],{parent:top})
  k.tick(t=>{
   const gap=spread*(step===2?.382+.618*sin(PI*t):step===3?.382*(1-ease(t)):0)
   const spacing=gap/(h-1||1)
   // Fade the opposed surfaces before they meet, then draw neither.
   for(let i=0;i<cutMaterial.length;i++)cutMaterial[i].opacity=layers[i].opacity*ease(spacing/.02)
   for(const cut of cuts)cut.visible=spacing>1e-6
   for(const edge of upperEdges)edge.visible=spacing>.022
   for(let i=0;i<h;i++)parts[i].position.y=s*(i+.5-h/2)+gap*(i/(h-1||1)-.5)
   top.position.y=half+gap/2;base.position.y=-half-gap/2
   followLayers?.()
  })
 }
}

// Closed sectors with vertical cut faces preserve one radius during rearrangement.
function sliceMesh(r,n,h){
 const d=PI/n,shape=new T.Shape()
 shape.moveTo(0,0);shape.lineTo(r*sin(-d),-r*cos(d))
 shape.absarc(0,0,r,-PI/2-d,-PI/2+d,false);shape.lineTo(0,0)
 const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:max(5,Math.ceil(108/n))})
 geo.translate(0,0,-h/2);geo.rotateX(-PI/2)
 return geo
}
function sliceEdge(R,n,h){
 const d=PI/n,lines=[]
 // Match the extrusion's angular subdivision, including on the underside.
 for(const y of [h/2+.002,-h/2-.002]){
  const curve=arc(2*max(5,Math.ceil(108/n)),t=>[R*sin((2*t-1)*d),y,R*cos((2*t-1)*d)])
  for(let i=1;i<curve.length;i++)lines.push([curve[i-1],curve[i]])
  lines.push([[0,y,0],curve[0]],[[0,y,0],curve.at(-1)])
 }
 const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines.flat(2),3))
 const line=new T.LineBasicMaterial({color:ink})
 return parent=>parent.add(new T.LineSegments(geo,line))
}
function fraction(k,[n,count],step){
 const R=1.758,d=PI/n,h=.316
 k.view([.033,.021,.125,.053][step],[.939,1.183,.827,1.069][step],.984)
 const rim=k.mesh(new T.TorusGeometry(2.103,.079,12,112),enamel(k,ink,.02,.46),[0,-h/2-.079,0])
 rim.rotation.x=-PI/2
 studyPart(rim,'分母调节外圈','外圈围住整个圆饼。合拢后点外圈改变等分数，分母越大，同一个圆饼的每一份就越小。')
 k.bind(rim,0,next(n,2,12))
 const tray=k.mesh(new T.CylinderGeometry(2.024,2.024,.2025,112),k.mat(slate,1,.441,.314),[0,-h/2-.10125,0])
 studyPart(tray,'等分圆托盘','把所有扇片拼回托盘，完整的圆表示 1。合拢后点托盘或外圈，可以改变等分的份数。')
 k.bind(tray,0,next(n,2,12))
 const geo=sliceMesh(R,n,h),selected=enamel(k,orange,.112),other=enamel(k,jade,.059)
 const slices=[],edge=sliceEdge(R,n,h),dots=[],rest=[],outlines=[]
 for(let i=0;i<n;i++){
  const g=k.group(),theta=PI-(2*i+1)*d
  g.name='fraction-piece'
  g.userData.assembly={name:'第 '+(i+1)+' 份',note:'圆心角占一周的 1/'+n+'，每份面积相等。'+(i<count?'这片计入分子。':'这片在未选部分。')}
  g.rotation.y=theta
  k.mesh(geo,i<count?selected:other,O,g)
  edge(g)
  const outline=g.children.at(-1)
  outlines.push(outline)
  const dot=k.cyl(.049,.053,.018,i<count?cream:ink,[0,h/2+.009,1.392],g)
  if(i<count)dots.push(dot)
  else rest.push(dot)
  k.bind(g,1,i+1);slices.push({g,theta,i,outline})
 }
 studyPart(outlines,'扇片分界线','每片都有两条半径和一段圆弧。合拢时相邻的直边重合，分出的 '+n+' 份面积相等。')
 studyPart(dots,'已取份数标记','每个浅色圆点对应一片橙色扇片。数出 '+count+' 个浅色圆点，就知道分子是 '+count+'。')
 if(rest.length)studyPart(rest,'剩余份数标记','深色圆点标出还没取走的 '+rest.length+' 份。把它们和已取的 '+count+' 份合起来，正好是 '+n+' 份。')
 // Fixed index at the top separates the first and last sectors.
 const tab=new T.Shape([new T.Vector2(-.086,2.103),new T.Vector2(.086,2.103),new T.Vector2(0,1.973)])
 const index=k.mesh(new T.ExtrudeGeometry(tab,{depth:.027,bevelEnabled:false}),orange,[0,-h/2,0])
 index.rotation.x=-PI/2
 studyPart(index,'数份起点','小三角对准第一份和最后一份之间的分界。从这里绕圆数一圈，每一份只数一次。')
 if(!step)trace(k,t=>[R*sin(tau*t),.284,-R*cos(tau*t)])
 k.label('取 '+count+' 份',[0,.18,1.103],orange,slices[count-1].g)
 k.label('共 '+n+' 份',[0,-.151,2.148],jade)
 const half=outlines[0].geometry.attributes.position.getY(0)
 k.tick(t=>{
  const opened=step===1?.199*sin(t*PI):0
  for(const {g,theta,i,outline} of slices){
   const lift=i<count?(step===2?.354+.118*sin(t*PI):step===3?.354*(1-ease(t)):0):0
   g.position.set(sin(theta)*opened,lift,cos(theta)*opened)
   // Compress just the lower edge as the wedge seats. The upper line
   // stays above its face and the lower line never sinks into the tray.
   outline.position.y=max(0,half-h/2-lift/2)/2
   outline.scale.y=1-outline.position.y/half
  }
 })
}
function circle(k,[r,n],step){
 if(step===1)k.frameTimes=[0,.725,1]
 const R=1.562,d=PI/n,h=.207,m=n/2,half=R*cos(d)/2,s=R*sin(d)
 const geo=sliceMesh(R,n,h),edge=sliceEdge(R,n,h)
 const materials=[enamel(k,jade,.097),enamel(k,orange,.145)]
 const parts=[],rays=[],arcs=[[],[]],middle=[]
 // The live view draws one outline per wedge. Separate its actual segments
 // once for inspection, sharing the two buffers across every moving pivot.
 let strokes
 function inspectOutline(g,row){
  edge(g)
  const outline=g.children.at(-1)
  outline.userData.helper=true
  if(!strokes){
   const p=outline.geometry.attributes.position,lines=[[],[]]
   for(let i=0;i<p.count;i+=2){
    const radial=!p.getX(i)&&!p.getZ(i)
    lines[radial?0:1].push(...p.array.subarray(3*i,3*i+6))
   }
   strokes=lines.map(a=>new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a,3)))
  }
  for(const [i,group] of [rays,arcs[row]].entries()){
   const line=new T.LineSegments(strokes[i],outline.material)
   line.layers.set(1);line.userData.batchSource=true
   g.add(line);group.push(line)
  }
 }
 k.view([.047,.073,.036,.054][step],[1.019,1.064,1.261,1.15][step],1.105)
 for(let row=0;row<2;row++)for(let j=0;j<m;j++){
  const g=k.group(),phi=PI*((j+.5)/m-.5),side=row?-1:1
  g.name='rearranged-sector'
  if(!row&&!j)studyPart(g,'左端扇片','金色半径标在这片青色扇片上。圆平均分成 '+n+' 片，每片占圆面积的 1/'+n+'。拼好后，这条半径留在最左边。')
  else if(row&&j===m-1)studyPart(g,'右端扇片','这片橙色扇片补齐拼图的右端。它露在外面的直边和左端的金色半径平行，长度也都是 '+r+' cm。')
  else middle.push(g)
  k.mesh(geo,materials[row],O,g)
  inspectOutline(g,row)
  k.bind(g,1,next(n,8,64,8));parts.push({g,phi,j,side})
 }
 studyPart(middle,'中间交错扇片','两端之间有 '+(m-1)+' 片青色扇片和 '+(m-1)+' 片橙色扇片。把尖端插进另一排的空隙，扇片紧贴，面积总和不变。')
 studyPart(rays,'半径分割线','每条直线都从圆心通向圆周。沿这些半径切开，每片的圆心角都是 360° ÷ '+n+'。拼接时，两片相邻的直边能完全重合。')
 const halfNote='这一排有 '+m+' 段弧，总长是半个圆周长，也就是 '+(r===1?'':r)+'π cm。'
 studyPart(arcs[0],'青色扇片的弧',halfNote+'重排后，沿着这些弧走，就能从拼图的一端走到另一端。')
 studyPart(arcs[1],'橙色扇片的弧',halfNote+'两排弧分别围成拼图的两条长边。分得越细，长边越接近直线。')
 const endPiece=parts[0].g,grip=.092
 const along=(length,y=h/2+.023)=>[-length*sin(d),y,length*cos(d)]
 const radiusLine=k.rod(along(0),along(R-grip),.023,enamel(k,honey,.261),endPiece)
 studyPart(radiusLine,'半径标线','金色线段从扇片尖端连到圆弧，长 '+r+' cm。重排时半径不变，分得越细，拼成的图形的宽就越接近这条线的长度。')
 const handle=k.group(along(R),endPiece)
 studyPart(handle,'半径调节钮','合拢后点金色圆钮改变半径 r。分得越细，拼出的图形越接近长为 πr、宽为 r 的长方形，圆面积就是 πr²。')
 // The knob centre marks the arc endpoint. Align a vertex with the rod end.
 k.cyl(grip,grip,.046,enamel(k,honey,.22),O,handle).rotation.y=-d
 k.mesh(new T.TorusGeometry(.064,.008,8,64).rotateX(-PI/2),ink,[0,.023+.008,0],handle)
 k.bind(handle,0,next(r,1,8))
 k.label('r = '+r+' cm',along(R*.602,h/2+.046),orange,endPiece)
 const mid=parts[m+floor(m/2)].g
 k.label(step===0?n+' 等份':'每排 '+m+' 份',[0,.118,R*.921],jade,mid)
 if(step>=2)k.label('一排弧长 '+r+'π cm',[0,.138,R],orange,parts[floor(m/2)].g)
 const cursorY=h/2+.193
 if(!step)trace(k,t=>[R*sin(tau*t),cursorY,R*cos(tau*t)])
 if(step>=2)trace(k,t=>{
  const j=min(m-1,floor(t*m)),a=(2*(t*m-j)-1)*d
  return [(2*j-m+.5)*s+R*sin(a),cursorY,R*cos(a)-half]
 })
 k.tick(t=>{
  // Consecutive sectors share one rim endpoint as their angles fan out.
  // A linear horizontal shift would drive one wedge through its neighbour.
  const u=step===0?0:step===1?ease(t/.725):1
  const v=step===0?0:step===1?ease((t-.725)/.275):1
  const turn=d*(1-u),radius=turn>1e-8?R*sin(d*u)/sin(turn):0
  for(const {g,j,side,phi} of parts){
   const a=phi*(1-u)
   const x=radius?radius*sin(a):(2*j-m+1)*s*u
   const z=radius*(cos(a)-cos((m-1)*turn))
   g.position.set(x-side*s*u/2,0,side*(z+.091*u*(1-v)-half*v))
   g.rotation.y=(side===1?0:PI)+side*a
  }
 })
}


// The rack shows one compartment for each ten and a separate units track.
// Empty slots remain visible even for zero units, so a carry can be replayed.
function place(k,[n],step){
 k.grounded=true
 const tens=floor(n/10),ones=n%10,pitch=.532,stride=.693
 const high=(tens+1)*stride,y0=high/2-stride/2
 k.view([.205,.046,.162,.063][step],[.253,.198,.125,.089][step],1.074)
 const frame=k.soft([6.308,high+.387,.234],k.mat(ink,1,.36,.334),[0,0,-.389],undefined,.101)
 studyPart(frame,'积木数调节件','合拢后点深色外框，改变积木数。每满 10 块就排成一整排。现在 '+n+' 块可以分成 '+tens+' 个十和 '+ones+' 个一。')
 k.bind(frame,0,next(n,10,49))
 const blocks=[],colorA=enamel(k,jade,.112),colorB=enamel(k,orange,.166)
 const shape=new RoundedBoxGeometry(.488,.499,.497,2,.059)
 const rack=k.mat('#37535a',1,.279,.366),buttonColor=enamel(k,silver,.023,.33)
 const shelfTop=-.499/2,front=.507
 const addTen=next(tens,1,4)*10+ones
 const racks=[],cards=[],singles=[],empty=[]
 for(let i=0;i<=tens;i++){
  const last=i===tens,count=last?ones:10,g=k.group([0,y0-stride*i,0])
  if(last)studyPart(g,'个位槽','数完 '+tens+' 个十，再看最下面带橙色线的槽。'+(ones?
   '槽里放剩下的 '+ones+' 块积木，所以 '+n+' 的个位写 '+ones+'。':
   '一块积木也没剩下，个位要写 0，不能空着。'))
  else studyPart(g,'第 '+(i+1)+' 排十位积木','从左往右数，这一排有 10 块青色积木，合起来是一个十。从上面数到这一排，一共是 '+(i+1)+' 个十。')
  const tint=last?orange:jade
  k.bind(g,0,last?next(n,10,49):addTen)
  const back=k.soft([5.522,.617,.072],rack,[.241,0,-.236],g,.03)
  const shelf=k.soft([5.513,.048,front+.2],slate,[.24,shelfTop-.024,(front-.2)/2],g,.012)
  shelf.name='unit-shelf'
  const rail=k.rod([-2.486,shelfTop-.024,front+.018],[2.904,shelfTop-.024,front+.018],.018,tint,g)
  if(!last)racks.push(back,shelf,rail)
  cards.push(k.soft([.517,.524,.294],enamel(k,tint,.082),[-2.79,0,-.125],g,.067),
   marks(k,[[last?ones:10,-2.79,0,.031,.222]],ink,g))
  for(let j=0;j<10;j++){
   const x=.193+(j-4.5)*pitch
   if(j<count){
    const piece=k.mesh(shape,last?colorB:colorA,[x,0,.057],g)
    piece.name='unit-block'
    blocks.push(piece)
    if(last)singles.push(piece)
   }else{
    const dot=k.cyl(.048,.048,.05,buttonColor,[x,0,-.175],g)
    dot.rotation.x=PI/2
    empty.push(dot)
   }
  }
 }
 studyPart(racks,'十位托架','每层青色线后面的托板正好放一整排。数一数有几层，就知道有几个十。这里有 '+tens+' 层，十位写 '+tens+'。')
 studyPart(cards,'每排计数牌','看每排左边的小牌。青色牌上的 10 表示这一排有 10 块，橙色牌上的 '+ones+' 表示还剩 '+ones+' 块。')
 if(ones)studyPart(singles,'个位积木','最后一排的橙色积木，每块表示一个一。先数 '+tens+' 个十，再数 '+ones+' 个一，合起来就是 '+n+'。')
 studyPart(empty,'空位圆点','最后一排的银色圆点标出空位，数积木时别把圆点算进去。这里空着 '+(10-ones)+' 个位置，再补 '+(10-ones)+' 块就能凑成一个十。')
 const abscissa=.198
 k.label(tens+' 个十',[abscissa,y0,.32],jade)
 k.label(ones+' 个一',[abscissa,y0-stride*tens,.32],orange)
 if(step===3)k.label(n+' 块',[-2.815,0,.025],teal)
 k.tick(t=>{
  const progress=t*blocks.length
  for(let i=0;i<blocks.length;i++){
   const z=step===0?max(0,1-abs(i-progress)):
    step===1?(i<10*tens?max(0,1-abs(floor(i/10)-t*tens)):0):
    step===2?max(0,1-abs(floor(i/10)-t*(tens+1))):
    max(0,1-abs((i<10*tens?0:1)-t*2))
   blocks[i].position.z=.057+z*.177
  }
 })
}

function array(k,[a,b],step){
 k.grounded=true
 const d=min(.925,5.376/b,3.856/a),columns=step===3
 const width=b*d,height=a*d,pitch=[.921,1.051,1.09,1.239][step]
 k.view([.169,.058,.038,.014][step],pitch,.932)
 const plate=k.soft([width+.614,.171,height+.366],k.mat(ink,1,.393,.348),[-.158,-d*.451-.105,0],undefined,.073)
 studyPart(plate,'点阵底板','珠子在底板上排成整齐的长方形。一横排有 '+b+' 颗，一竖列有 '+a+' 颗。')
 k.bind(plate,0,next(a,2,7))
 const x=i=>(i-(b-1)/2)*d,z=i=>(i-(a-1)/2)*d
 const positions=[],geo=new T.SphereGeometry(.385*d,34,22).deleteAttribute('uv')
 const amber=enamel(k,orange,.11,.237),green=enamel(k,jade,.115,.247),pale=enamel(k,'#afcfcb',.019)
 const rowControls=k.group(),balls=k.group()
 studyPart(rowControls,'排数调节钮','每排左边都有一颗红钮。合拢后点红钮可以改变排数，每排的珠子一样多。')
 k.bind(rowControls,0,next(a,2,7));k.bind(balls,1,next(b,2,8))
 const shaft=k.mat(silver,1,.558,.214),knob=enamel(k,red,.113)
 const top=-d*.451-.0195,halfSpan=(columns?height:width)/2+.072
 const support=new T.BoxGeometry(.084,-top+.052,.084)
 const pair=mergeGeometries([-halfSpan,halfSpan].map(x=>support.clone().translate(x,(top+.052)/2,0)))
 const lanes=Array.from({length:columns?b:a},()=>[])
 for(let i=0;i<lanes.length;i++){
  const o=columns?[x(i),0,0]:[0,0,z(i)]
  const stands=k.mesh(pair,shaft,o)
  stands.rotation.y=columns?PI/2:0
  stands.name='bead-supports'
  const endpoint=t=>plus(o,columns?[0,0,t]:[t,0,0])
  const wire=k.rod(endpoint(-halfSpan+.042),endpoint(halfSpan-.042),.036*d,shaft)
  wire.name='bead-wire'
  lanes[i].push(stands,wire)
 }
 // Only the fixed controls repeat as a single part. The selectable bead
 // lanes retain their independent colours, links and scaling animation.
 const buttons=new T.InstancedMesh(new T.CylinderGeometry(.16*d,.16*d,.118,64),knob,a)
 const radius=columns?.037:.036*d
 const stems=new T.InstancedMesh(new T.CylinderGeometry(radius,radius,columns?-.15*d-top:.082,12),shaft,a)
 const buttonPose=new T.Matrix4().makeRotationZ(PI/2),stemPose=new T.Matrix4().makeRotationZ(columns?0:-PI/2)
 rowControls.add(buttons,stems)
 for(let j=0;j<a;j++){
  buttons.setMatrixAt(j,buttonPose.setPosition(-width/2-.255,0,z(j)))
  stems.setMatrixAt(j,stemPose.setPosition(-width/2-(columns?.255:.155),columns?(top-.15*d)/2:0,z(j)))
  for(let i=0;i<b;i++){
   const tint=step===0&&j?pale:(columns?i:j)%2?green:amber
   const bead=k.mesh(geo,tint,[x(i),0,z(j)],balls)
   bead.name='counting-bead'
   lanes[columns?i:j].push(bead)
   positions.push({bead,i,j})
  }
 }
 const ruler=[]
 for(const [j,nodes] of lanes.entries()){
  studyPart(nodes,'第 '+(j+1)+(columns?' 列计数珠':' 排计数珠'),columns?
   '每列有 '+a+' 颗，一共 '+b+' 列。换成按列数，总数还是 '+a*b+' 颗。':
   '这一排有 '+b+' 颗珠子。各排的颗数相同，数完 '+a+' 排，一共是 '+a*b+' 颗。')
  const s=d*.457
  if(columns)ruler.push([[x(j)-s,top+.003,-height/2],[x(j)-s,top+.003,height/2]])
  else ruler.push([[-width/2,top+.003,z(j)-s],[width/2,top+.003,z(j)-s]])
 }
 studyPart(batch(k,ruler,silver,.551),columns?'分列线':'分排线',columns?
  '每条竖线旁边是一列珠子。按列数时，先数出一列有几颗，再数有几列。':
  '每条横线旁边是一排珠子。沿线从左往右数，就不会把别排的珠子也数进来。')
 k.label(a+' 排',[-width/2-.25,0,0],red)
 k.label(columns?b+' 列':'每排 '+b+' 颗',[0,0,columns?height/2:-height/2],orange)
 if(step>1)k.label('共 '+a*b+' 颗',[width/2,0,0],jade)
 // Highlight by colour and scale while keeping the bead centres on their wires.
 k.tick(t=>{
  for(const {bead,i,j} of positions){
   const rank=step===0?i:columns?i:j
   const focus=step===0&&j>0?0:max(0,1-abs(rank-t*(step===0||columns?b:a)))
   bead.scale.setScalar(1+.142*focus)
  }
 })
}

// Match each measured centimetre to one layer. Narrow neutral connectors
// span the inspection gaps but do not extend the coloured unit intervals.
function layerRuler(k,parent,[x,,z],layers,d,tint){
 const n=layers.length,stock=new T.CylinderGeometry(.017,.017,d,12)
 const bars=new T.InstancedMesh(stock,k.basic('#ffffff'),2*n-1)
 const ends=new T.InstancedMesh(stock,k.mat(tint),2*n)
 bars.name='layer-ruler';ends.name='layer-stops'
 parent.add(bars,ends)
 const unit=new T.Color(tint),gap=new T.Color(silver)
 for(let j=0;j<bars.count;j++)bars.setColorAt(j,j%2?gap:unit)
 const mark=new T.Matrix4().makeRotationZ(PI/2).scale(new T.Vector3(.01/.017,.214/d,.01/.017))
 const rod=new T.Matrix4()
 for(const batch of [bars,ends])batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return ()=>{
  for(let j=0;j<n;j++){
   const y=layers[j].position.y
   bars.setMatrixAt(j*2,rod.makeTranslation(x,y,z))
   ends.setMatrixAt(j*2,mark.setPosition(x,y-d/2,z))
   ends.setMatrixAt(j*2+1,mark.setPosition(x,y+d/2,z))
   if(j){
    const prev=layers[j-1].position.y
    bars.setMatrixAt(j*2-1,rod.makeScale(.4,(y-prev-d)/d,.4).setPosition(x,(prev+y)/2,z))
   }
  }
  for(const batch of [bars,ends]){
   batch.instanceMatrix.needsUpdate=true
   batch.boundingBox=batch.boundingSphere=null
  }
 }
}

// Keep a separate draw call per layer, independent of the number of cubes.
// Rounded edges are a visual seam. The lattice pitch equals the cube side on
// every axis, and only the designated inspection step adds vertical offsets.
function box(k,[a,b,c],step){
 const yaw=[.537,.34,.526,.559][step],pitch=[.419,.673,.387,.443][step]
 const width=a*cos(yaw)+b*sin(yaw),depth=a*sin(yaw)+b*cos(yaw)
 const vertical=c*cos(pitch)+depth*sin(pitch)
 const d=min(1.802,5.408/width,3.258/vertical,3.49/c,4.21/b)
 k.view(yaw,pitch,1.008)
 const geo=new RoundedBoxGeometry(d,d,d,1,d*.047),matrix=new T.Matrix4()
 const basic=k.mat('#ffffff',1,.184,.287)
 const colors=[jade,'#08887f',orange,'#fbbd4d','#7da299','#9abbb3'].map(c=>new T.Color(c))
 const layers=[],X=a*d/2,Y=c*d/2,Z=b*d/2
 for(let j=0;j<c;j++){
  const group=new T.InstancedMesh(geo,basic,a*b)
  group.name='voxel-layer';group.userData.pitch=d;group.frustumCulled=false
  group.userData.assembly={name:'第 '+(j+1)+' 层单位方块',note:'一层有 '+b+' 排，每排 '+a+' 个，共 '+a*b+' 个 1 cm³ 的小正方体。'}
  k.root.add(group)
  k.bind(group,2,next(c,1,7))
  let id=0
  for(let z=0;z<b;z++)for(let x=0;x<a;x++){
   matrix.makeTranslation(-X+d*(x+.5),0,-Z+d*(z+.5))
   group.setMatrixAt(id,matrix)
   const isFirst=x===0&&z===b-1&&j===c-1
   const parity=(x+z)%2
   const tint=step===0?(isFirst?2:parity):step===1?(j?4+parity:2+parity):(j%2)*2+parity
   group.setColorAt(id++,colors[tint])
  }
  layers.push(group)
 }
 const rulers=[],edges=[
  [[-X,-Y-.139,Z+.108],[X,-Y-.139,Z+.108],orange,'长 '+a+' cm',next(a,1,9)],
  [[X+.176,-Y-.139,-Z],[X+.176,-Y-.139,Z],teal,'宽 '+b+' cm',next(b,1,7)],
  [[X+.188,-Y,Z+.102],[X+.188,Y,Z+.102],red,'高 '+c+' cm',next(c,1,7)]
 ]
 let followLayers
 for(let i=0;i<edges.length;i++){
  const [p,q,tint,label,value]=edges[i],g=k.group()
  g.name='dimension-rail';rulers.push(g)
  if(i===2&&step===2&&c>1)followLayers=layerRuler(k,g,p,layers,d,tint)
  else{
   rail(k,p,q,tint,g)
   const count=[a,b,c][i],ticks=[]
   for(let j=1;j<count;j++){
    const m=lerp(p,q,j/count),v=i===2?[.052,0,0]:[0,.052,0]
    ticks.push([plus(m,v),plus(m,scale(v,-1))])
   }
   batch(k,ticks,tint,.96,g)
  }
  button(k,lerp(p,q,.5),tint,.089,g)
  k.label(label,lerp(p,q,.5),tint,g);k.bind(g,i,value)
 }
 if(step===0)k.label('1 cm³',[-X+.5*d,.5*d,Z-.5*d],orange,layers.at(-1))
 const spread=c===1?0:min(.433,d*.243*(c-1))
 if(step===0){
  const y=Y+.089
  measure(k,[[-X,y,Z],[-X+d,y,Z],[-X+d,y,Z-d],[-X,y,Z-d],[-X,y,Z]]).rotation.x=PI/2
 }else if(step!==2||c===1){
  const railPoint=(p,i)=>plus(p,i===2?[.145,0,.122]:i===1?[.189,0,0]:[0,.06,.183])
  for(const [i,[p,q]] of edges.entries())if(i<2||step!==1)measure(k,[railPoint(p,i),railPoint(q,i)],{radius:.056})
 }
 k.tick(t=>{
  const total=step===2?spread*(.37+.63*sin(t*PI)):0
  rulers[0].position.y=rulers[1].position.y=-total/2
  for(let j=0;j<c;j++)layers[j].position.y=-Y+d*(j+.5)+total*(j/(c-1||1)-.5)
  followLayers?.()
 })
}


// Four edge hinges share the bottom square. The sixth square inherits the
// rotation of the back panel and turns about its own outer edge, never the centre.
function net(k,[a,degrees],step){
 const s=step>=2?1.209+.741*ease((degrees-47)/43):1.217,r=s/2,body=k.group(),joints=[],faces=[]
 const colors=[jade,orange,'#008c89',red]
 const zoom=step<2?[1.036,.967][step]:.943
 k.view([.086,.375,.457,.51][step],[.849,.703,.576,.653][step],zoom)
 const makeFace=(parent,p,color,base=false)=>{
  const tile=k.group(p,parent)
  // The flat part of the edge meets the hinge tab on both sides.
  const face=k.soft([s-.06,.034,s-.06],enamel(k,color,.084,.173),O,tile,.006)
  face.name='cube-face';faces.push(face)
  tile.userData.assembly={name:base?'中心底面':'第 '+(faces.length-1)+' 片翻折面',note:'面板沿共用棱翻折，边长和面积保持不变。轴边留有示意间隙。'}
  k.bind(tile,base?0:1,base?next(a,1,8):next(degrees,0,90,5))
  const grid=[]
  for(const d of [-1,1]){
   const y=d*.021
   for(let j=1;j<a;j++){
    const u=s*(j/a-.5)
    grid.push([[-r+.039,y,u],[r-.039,y,u]],[[u,y,-r+.039],[u,y,r-.039]])
   }
   for(const side of [-1,1]){
    const x=(r-.039)*side
    grid.push([[x,y,-r+.044],[x,y,r-.044]],[[-r+.044,y,x],[r-.044,y,x]])
   }
  }
  batch(k,grid,ink,.426,tile)
  return tile
 }
 // Each leaf owns its knuckles. Only the middle knuckle rotates with the
 // folding face. A continuous pin passes through all three bored barrels.
 const stride=.296*s,width=stride-.008,pinEnd=stride+width/2+.007
 const profile=new T.Shape(),hole=new T.Path(),theta=Math.asin(.01/.028)
 profile.moveTo(.03,.01)
 profile.absarc(0,0,.028,theta,tau-theta,false)
 profile.lineTo(.03,-.01);profile.closePath()
 hole.absarc(0,0,.0125,0,tau,true);profile.holes.push(hole)
 const moving=new T.ExtrudeGeometry(profile,{depth:width,curveSegments:8,bevelEnabled:false})
 moving.translate(0,0,-width/2).rotateY(-PI/2)
 const ends=mergeGeometries([-stride,stride].map(x=>moving.clone().rotateY(PI).translate(x,0,0)))
 const hinge=(p,parent,lid=false)=>{
  const fixed=k.group(p,parent),g=k.group(O,fixed);joints.push(g)
  k.mesh(ends,ink,O,fixed).name='hinge-ends'
  k.mesh(moving,silver,O,g).name='hinge-centre'
  k.rod([-pinEnd,0,0],[pinEnd,0,0],.011,honey,fixed).name='hinge-pin'
  studyPart(fixed,lid?'顶面翻折轴':'底面翻折轴',
   lid?'第六个面连在侧面的另一条边上。侧面立起时，它也跟着移动，再绕这条边盖住顶部。':'底面四条边上各有一条翻折轴。把四个侧面沿轴转过直角，它们就都和底面垂直。')
  return g
 }
 const bottom=makeFace(body,O,colors[0],true)
 let cap
 for(let i=0;i<4;i++){
  const direction=k.group(O,body);direction.rotation.y=i*PI/2
  const wall=hinge([0,0,r],direction)
  makeFace(wall,[0,0,r],colors[1+i%2])
  if(i===2){
   const lid=hinge([0,0,s],wall,true)
   cap=makeFace(lid,[0,0,r],colors[3])
  }
 }
 k.label('棱长 '+a+' cm',[r,0,r],jade,bottom)
 const angle=k.label('0°',[0,0,0],red,cap)
 if(step===2)k.label('一个面 '+a*a+' cm²',O,orange,bottom)
 if(step!==1||!degrees){
  const q=r-.105
  // The two sides share the same outline, including when the cube is shut.
  for(const y of [-.073,.073]){
   const cursor=measure(k,[[-q,y,-q],[q,y,-q],[q,y,q],[-q,y,q],[-q,y,-q]],{parent:step===0?bottom:cap,radius:.044})
   // The cursor ring lies parallel to the leaf on both sides of the hinge.
   cursor.rotation.x=PI/2
  }
 }
 k.tick(t=>{
  const deg=degrees*(step===0?0:step===1?ease(t):1),phi=deg*PI/180
  angle.text=step===0?'第六面':step===3?'总面积 '+6*a*a+' cm²':'折角 '+round(deg*10)/10+'°'
  for(const q of joints)q.rotation.x=-phi
  const tip=s*sin(phi)+s*sin(2*phi)
  const front=r+s*cos(phi),back=-front-s*max(0,cos(2*phi))
  body.position.set(0,-tip/2,-(front+back)/2)
  for(let j=0;j<faces.length;j++){
   const active=step===0?max(0,1-abs(5*t-j)):step===2&&j===0?sin(PI*t):0
   faces[j].material.emissiveIntensity=.081+.277*active
  }
 })
}

function angle(k,[a],step){
 k.grounded=true
 if(step===1)k.frameTimes=[0,1]
 const radius=2.526,hub=.144,sweepRadius=1.711,y0=-1.137,base=k.group([0,y0,0]),v=a*PI/180
 const at=(phi,r,z=0)=>[r*cos(phi),r*sin(phi),z]
 const line=k.basic(ink)
 k.view([.178,.035,.007,.03][step],[.178,.045,.009,.022][step],1.202)
 const rim=new T.Shape()
 rim.moveTo(-radius,0);rim.absarc(0,0,radius,PI,0,true);rim.closePath()
 const geo=new T.ExtrudeGeometry(rim,{depth:.114,bevelThickness:.018,bevelSize:.018,bevelSegments:3,curveSegments:94})
 const plate=k.mesh(geo,k.mat('#b3ded6',.357,.211,.238),[0,0,-.191],base)
 const bezel=k.mesh(new T.RingGeometry(radius-.537,radius,148,1,0,PI),k.basic(ink),[0,0,-.056],base)
 k.bind(bezel,0,next(a,5,180,5))
 const arcEdge=k.mesh(new T.TorusGeometry(radius,.037,12,148,PI),slate,[0,0,-.019],base)
 studyPart([plate,arcEdge],'半圆量角器','量角器的中心要对准角的顶点。让角的一条边对准零刻度，再读另一条边的位置。')
 const ticks=[],numbers=[]
 for(let j=0;j<=180;j++){
  const phi=PI*j/180,length=j%5?.055:j%10?.094:.16
  ticks.push([at(phi,radius-.037,-.05),at(phi,radius-.037-length,-.05)])
  if(j%15===0){
   const [x,y]=at(phi,radius-.355)
   numbers.push([j,x,max(.124,y),-.049,.123])
  }
 }
 studyPart([bezel,batch(k,ticks,cream,.976,base),marks(k,numbers,cream,base)],
  '角度刻度带','从右边的 0° 沿弧线读到左边的 180°。每小格是 1°，相邻两个标出的数相差 15°。')
 const start=k.arrow([hub,0,.058],[2.875,0,.058],enamel(k,orange),.026,base)
 studyPart(start,'起始射线','这条射线指向右边的 0°。量角时从这里开始数，合拢后点它可以把角调到 90°。')
 k.bind(start,0,90)
 const ray=k.group(O,base);ray.name='moving-ray'
 // Keep the ray continuous and draggable across the numeral band, but
 // let the engraved digits show through this section of the shaft.
 const shaft=enamel(k,jade),arm=x=>[x,0,.204],from=1.94,to=2.42
 k.rod(arm(hub),arm(from),.028,shaft,ray)
 const window=new T.CylinderGeometry(.028,.028,to-from,12,1,true)
 k.mesh(window,k.basic(jade,.16),arm((from+to)/2),ray).rotation.z=-PI/2
 k.arrow(arm(to),arm(2.875),shaft,.028,ray)
 const handle=dialGrip(k,[2.55,0,.256],jade,.104,ray)
 studyPart(ray,'活动射线','拖动圆柄，让这条边绕顶点转。看它与刻度带相交的位置，就能读出角的大小。')
 const readAngle=(x,y)=>({0:atan2(max(0,y-y0),x)*180/PI})
 readAngle.planeZ=handle.position.z
 k.dragXY(ray,readAngle)
 const pivot=k.cyl(hub,hub,.305,ink,[0,0,.0935],base)
 const cap=k.cyl(.094,.094,.021,enamel(k,honey,.174,.53),[0,0,.2565],base)
 pivot.rotation.x=cap.rotation.x=PI/2
 studyPart([pivot,cap],'顶点转轴','转轴中心是两条射线共同的起点，也就是角的顶点。改变角度时，顶点保持不动。')
 const inner=hub+.001,segments=96
 const sectorGeo=new T.RingGeometry(inner,sweepRadius,segments,1,0,v)
 sectorGeo.boundingSphere=new T.Sphere(new T.Vector3(),sweepRadius)
 const sector=k.mesh(sectorGeo,k.basic(jade,.391),[0,0,-.041],base)
 sector.name='angle-sector'
 sector.userData.assembly={name:'两条射线的夹角',note:'沿弧从 0° 朝活动边读数。射线画得长或短不改变角的大小。'}
 const p=sectorGeo.attributes.position,mark=k.group(O,base)
 const marker=button(k,[sweepRadius,0,.312],honey,.058,mark)
 studyPart(marker,'弧上标记点',step===1?'活动边转开时，标记点停在两条边的正中方向，跟着角度读数一起移动。':'标记点沿弧线从起始边走到活动边，帮你看清这个角从哪里量到哪里。')
 const value=k.label(a+'°',[1.53,0,0],orange,mark)
 k.label('0° 起点',[2.85,0,0],orange,base)
 if(step===3){
  studyPart([
   k.rod([0,hub,-.015],[0,1.933,-.015],.011,line,base),
   k.rod([.267,0,-.015],[.267,.267,-.015],.011,line,base),
   k.rod([.267,.267,-.015],[0,.267,-.015],.011,line,base)
  ],'直角参照线','竖线和起始边成 90°。把活动边与这条线比较，就能判断角比直角小、相等还是大。')
  k.label('90°',[0,2.33,0],red,base)
 }
 k.tick(t=>{
  const f=step===1?ease(t):1,phi=f*v
  ray.rotation.z=phi;mark.rotation.z=phi/2
  const sweep=step===1?0:phi*(t-.5)
  marker.position.set(sweepRadius*cos(sweep),sweepRadius*sin(sweep),.312)
  value.text=round(a*f*10)/10+'°'
  for(let i=0;i<=segments;i++){
   const q=phi*i/segments,x=cos(q),y=sin(q)
   p.setXY(i,inner*x,inner*y)
   p.setXY(i+segments+1,sweepRadius*x,sweepRadius*y)
  }
  p.needsUpdate=true
  marker.visible=phi>0
 })
}

function pythagoras(k,[a,b],step){
 const s=min(6.035/(a+2*b),4.061/(2*a+b)),p=(x,y,z=0)=>[s*(x-a/2),s*(y-b/2),z]
 // Third square is the segment AB translated by (b,a), perpendicular to AB.
 // The actual bounding rectangle is (a+2b) by (2a+b), not (a+b)².
 const A=p(a,0),B=p(0,b),C=p(b,b+a),D=p(a+b,a),P=p(0,0)
 const f=a*a/(a*a+b*b),depth=.133
 // Keep the thinner projection legible even for the 1:8 and 8:1 triangles.
 const strip=s*min(a*a,b*b)/hypot(a,b),splitRadius=min(.014,.18*strip)
 k.view([.217,.087,-.085,.017][step],[.16,.113,.068,.01][step],1.034)
 const polygons=[
  [P,p(0,-a),p(a,-a),A],[P,B,p(-b,b),p(-b,0)],[A,B,C,D]
 ]
 const colours=[orange,jade,'#f7614b']
 const path=pts=>pts.map(([x,y])=>new T.Vector2(x,y))
 const make=(pts,c)=>{
  const geo=new T.ExtrudeGeometry(new T.Shape(path(pts)),{depth,bevelEnabled:false})
  return k.mesh(geo,enamel(k,c,.099,.169))
 }
 studyPart(make([P,A,B],cream),'直角三角形','两条直角边长分别为 '+a+' cm 和 '+b+' cm。与直角相对的那条边是斜边。')
 const tops=polygons.map((pts,i)=>{
  const plate=make(pts,colours[i])
  plate.name='outward-square';plate.userData.area=[a*a,b*b,a*a+b*b][i]
  plate.userData.assembly={name:['直角边a上的正方形','直角边b上的正方形','斜边上的正方形'][i],note:'面积为 '+plate.userData.area+' cm²。斜边正方形可分成两块，与两直角边上的正方形分别等积。'}
  if(i!==2)k.bind(plate,i,next(i?b:a,1,8))
  const lines=[],on=(u,v,z=.139)=>plus(lerp(lerp(pts[0],pts[1],u),lerp(pts[3],pts[2],u),v),[0,0,z])
  if(i<2)for(let j=1;j<(i?b:a);j++){
   const t=j/(i?b:a)
   for(const z of [.137,-.004])lines.push([on(t,0,z),on(t,1,z)],[on(0,t,z),on(1,t,z)])
  }
  batch(k,lines,ink,.469,plate)
  // Inset the border so all four corners stay on their own square.
  const width=i===2?min(.022,.18*strip):.022
  const corners=path(pts),border=new T.Shape(corners),inset=width/corners[0].distanceTo(corners[1])
  border.holes.push(new T.Path(path(pts.map(q=>lerp(q,on(.5,.5),2*inset)))))
  k.mesh(new T.ShapeGeometry(border),k.basic(ink),[0,0,.139],plate).name='square-border'
  const mid=on(.5,.5,.175)
  k.label(['a²','b²','c²'][i]+' = '+[a*a,b*b,a*a+b*b][i]+' cm²',mid,colours[i],plate)
  return plate
 })
 if(step>=2){
  const foot=lerp(A,B,f),other=lerp(D,C,f),plane=u=>plus(u,[0,0,.137])
  const one=panel(k,[A,foot,other,D].map(plane),orange,.82,tops[2])
  const two=panel(k,[foot,B,C,other].map(plane),jade,.82,tops[2])
  one.name='a-projection';two.name='b-projection'
  const back=o=>k.mesh(o.geometry,o.material,[0,0,-.141],tops[2])
  studyPart([one,back(one)],'与a²等积的矩形','这块长方形的面积为 '+a*a+' cm²，与直角边a上的正方形面积相等。')
  studyPart([two,back(two)],'与b²等积的矩形','这块长方形的面积为 '+b*b+' cm²，与直角边b上的正方形面积相等。两块合起来正好铺满斜边上的正方形。')
  const high=u=>plus(u,[0,0,.19]),low=u=>plus(u,[0,0,.14+splitRadius])
  const rear=u=>plus(u,[0,0,-.004-splitRadius])
  studyPart([
   k.rod(low(foot),low(other),splitRadius,ink,tops[2]),
   k.rod(high(P),high(foot),.013,slate),
   k.rod(low(foot),high(foot),min(.022,.3*strip),slate),
   k.rod(rear(foot),rear(other),splitRadius,ink,tops[2])
  ],'斜边高与分割线','从直角顶点向斜边作垂线，再把它延长。延长线把斜边上的正方形分成两个长方形。')
 }
 const d=min(a,b)*.226,h=depth+.014
 studyPart([k.rod(p(d,0,h),p(d,d,h),.014,ink),k.rod(p(0,d,h),p(d,d,h),.014,ink)],
  '直角标记','这个小方角标明两条直角边互相垂直。确认有直角后，才可以用勾股定理求边长。')
 const follow=pts=>measure(k,pts.map(([x,y])=>[x,y,.348]))
 if(step===0)follow([P,A,B,P])
 else if(step===1)for(const face of polygons.slice(0,2))follow([...face,face[0]])
 else if(step===2)follow([P,lerp(A,B,f),lerp(D,C,f)])
 else follow([A,B])
 k.tick(t=>{
  for(let j=0;j<3;j++){
   const w=step?step===1?(j<2?1:0):j===2?1:0:0
   tops[j].material.emissiveIntensity=.072+.227*w*sin(t*PI)
  }
 })
}

// The back is a registration print of the front plot. Keep world X and Y
// unchanged, including the direction arrows, without printing reversed type.
function graphBack(k,{board,lattice,scaleX,scaleY,curve,cursor,pts,guide,plotZ,lo,hi,point}){
 board.geometry.computeBoundingBox()
 const back=k.group(),base=board.position.z+board.geometry.boundingBox.min.z
 k.rearZ=base-.017
 back.name='graph-back'
 const attach=(node,source)=>{
  node.userData.assembly=source.userData.assembly
  return node
 }
 const lines=(src,depth,extra=[])=>{
  const p=src.geometry.attributes.position,z=p.getZ(0)
  const geometry=extra.length?new T.BufferGeometry().setAttribute('position',
   new T.Float32BufferAttribute([...p.array,...extra.flatMap(([x,y])=>[x,y,z])],3)):src.geometry
  const line=attach(new T.LineSegments(geometry,src.material),src)
  line.position.z=base-depth-z;back.add(line)
 }
 lines(lattice,.003)
 lines(scaleX,.006,[[-2.83,0],[3.015,0],[2.914,.052],[3.015,0],[2.914,-.052],[3.015,0]])
 lines(scaleY,.006,[[0,-1.87],[0,2.016],[.052,1.915],[0,2.016],[-.052,1.915],[0,2.016]])
 if(guide)lines(guide,.009)
 // Reuse the actual plotted tube or rod. Compress only its depth so that
 // its full width survives grazing views and its back clears the guides.
 const trace=attach(k.mesh(curve.geometry,k.basic('#ffc45d'),curve.position,back),curve)
 trace.name='rear-plot'
 trace.quaternion.copy(curve.quaternion)
 trace.scale.z=.05
 trace.position.z=base-.013-(plotZ-curve.position.z)*trace.scale.z
 // Sample at integer abscissas, leaving the key points for their own rings.
 const xs=[]
 for(let x=Math.ceil(lo);x<=hi;x++)if(!pts.some(([u])=>x===u))xs.push(x)
 if(xs.length){
  const samples=attach(new T.InstancedMesh(new T.RingGeometry(.025,.047,20),trace.material,xs.length),curve)
  const matrix=new T.Matrix4()
  xs.forEach((x,i)=>samples.setMatrixAt(i,matrix.makeTranslation(...point(x,k.rearZ))))
  back.add(samples)
 }
 const ring=new T.RingGeometry(.5,1,32)
 for(const [,,,handle] of pts){
  const {x,y}=handle.position
  const pin=attach(k.mesh(ring,handle.children[0].material,[x,y,k.rearZ],back),handle)
  pin.rotation.y=PI
  pin.scale.setScalar(.084)
 }
 const dot=attach(k.mesh(new T.CircleGeometry(1,24),cursor.material,[0,0,base-.021],back),cursor)
 dot.name='rear-cursor'
 k.tick(()=>{
  dot.position.x=cursor.position.x;dot.position.y=cursor.position.y
  dot.scale.setScalar(.051*cursor.scale.x)
 })
}

function graph(k,[a,b],step,quad){
 const d=.306,f=x=>quad?(x-a)**2+b:a*x+b
 // Keep the guides above the axis marks but below the plotted trace.
 const guideZ=.038,plotZ=.083,gripZ=plotZ+.026+.024
 const xy=(x,y,z=.022)=>[x*d,y*d,z],point=(x,z=plotZ)=>xy(x,f(x),z)
 k.view([.116,.038,.012,.008][step],[.133,.075,.021,.008][step],1.041)
 const board=k.soft([6.378,4.336,.147],k.mat(ink,1,.326,.38),[0,0,-.102],undefined,.071)
 const grid=[],ticksX=[],ticksY=[]
 const numbersX=[],numbersY=[]
 // Put the numbered scales on the margins, outside the moving traces.
 for(let i=-9;i<=9;i++){
  if(i)grid.push([xy(i,-6,-.024),xy(i,6,-.024)])
  if(i)ticksX.push([xy(i,-.146,.019),xy(i,.146,.019)])
  if(i%2===0)numbersX.push([i,d*i,-2.018,.017,.131])
 }
 for(let j=-6;j<=6;j++){
  if(j)grid.push([xy(-9,j,-.024),xy(9,j,-.024)])
  if(j)ticksY.push([xy(-.149,j,.019),xy(.149,j,.019)])
  if(j%2===0)numbersY.push([j,-2.962,d*j,.017,.131])
 }
 studyPart(board,'坐标方格板','方格板只显示图像的一部分。图线到达方格边界时，函数在边界外仍有对应的点。')
 const lattice=batch(k,grid,silver,.327),scaleX=batch(k,ticksX,cream,.91),scaleY=batch(k,ticksY,cream,.91)
 studyPart(lattice,'单位方格线','横竖每小格都表示一个单位。沿竖线向下读横坐标，沿横线向左读纵坐标。')
 const axis=k.basic(cream)
 studyPart([
  scaleX,marks(k,numbersX,cream),marks(k,[['x',3.004,-.16,.019,.223]],jade),
  k.arrow([-2.83,0,.005],[3.015,0,.005],axis,.011)
 ],'横轴与刻度','横轴上各点的纵坐标都是 0。向右每走一格，横坐标就增加 1。下沿的数字每隔两格标一次。')
 studyPart([
  scaleY,marks(k,numbersY,cream),marks(k,[['y',.156,1.923,.019,.214]],jade),
  k.rod([0,-1.87,.005],[0,-.011,.005],.011,axis),
  k.arrow([0,.011,.005],[0,2.016,.005],axis,.011)
 ],'纵轴与刻度','纵轴上各点的横坐标都是 0。向上每走一格，纵坐标就增加 1。左沿的数字每隔两格标一次。')
 const lo=quad?a-sqrt(6-b):max(-9,min((6-b)/a,(-6-b)/a))
 const hi=quad?a+sqrt(6-b):min(9,max((6-b)/a,(-6-b)/a))
 const paint=enamel(k,honey,.253,.177)
 let curve,guide
 if(quad){
  // The Bézier midpoint is the vertex. Both branches are sampled from the
  // exact quadratic, with flush end caps at the limits of the plot.
  const path=new T.QuadraticBezierCurve3(new T.Vector3(...point(lo)),
   new T.Vector3(...xy(a,2*b-6,plotZ)),new T.Vector3(...point(hi)))
  const tube=new T.TubeGeometry(path,128,.026,10,false)
  const indices=Array.from(tube.index.array)
  for(let j=1;j<9;j++){
   const end=128*11
   indices.push(0,j,j+1,end,end+j+1,end+j)
  }
  tube.setIndex(indices)
  curve=k.mesh(tube,paint)
 }else curve=k.rod(point(lo),point(hi),.026,paint)
 curve.name=quad?'parabola':'straight-line'
 const pts=[]
 const knob=(x,col,r)=>{
  const handle=dialGrip(k,point(x,gripZ),col,r)
  const ring=handle.children[1]
  ring.geometry.computeBoundingBox()
  ring.position.z-=ring.geometry.boundingBox.min.z
  pts.push([x,f(x),r,handle])
  return handle
 }
 const makeHandle=(x,col,project,name)=>{
  const handle=knob(x,col,.102)
  handle.name=name
  project.planeZ=handle.position.z
  k.dragXY(handle,project)
  return handle
 }
 if(quad){
  const vertex=makeHandle(a,jade,(x,y)=>({0:x/d,1:y/d}),'vertex')
  studyPart(curve,'抛物线','图上各点满足 y＝(x−h)²＋k。横坐标离 h 越远，点就越高。画板只显示曲线的一段。')
  studyPart(vertex,'顶点','当 x＝'+a+' 时，平方项为零，纵坐标最小，为 '+b+'。拖动顶点能平移整条曲线。')
  k.label('顶点 ('+a+', '+b+')',O,jade,vertex)
  const axis=Array.from({length:24},(_,i)=>[xy(a,-6+12*i/23.55),xy(a,-6+12*(i+.55)/23.55)])
  guide=studyPart(batch(k,axis,'#77fbce',.96),'抛物线对称轴','这条竖直虚线经过顶点。沿 x＝'+a+' 对折，抛物线的左右两半正好重合。')
  k.label('x = '+a,xy(a,5.172),jade)
  if(step===3){
   const left=point(a-1,guideZ),right=point(a+1,guideZ)
   studyPart(k.rod(left,right,.013,k.basic('#ff7254')),'等高连线','这条水平线连接两个纵坐标同为 '+(b+1)+' 的点。对称轴穿过它的中点。')
   for(const x of [a-1,a+1]){
    const side=x<a?'左':'右'
    studyPart(knob(x,red,.071),side+'侧对称点','从顶点向'+side+'走一格，再向上走一格，到达 ('+x+', '+f(x)+')。它和另一侧的点到对称轴的距离相等。')
    k.label('(' +x+', '+f(x)+')',point(x),red)
   }
  }
 }else{
  const A=makeHandle(0,jade,(x,y)=>({1:y/d}),'intercept')
  const B=makeHandle(1,red,(x,y)=>({0:round(y/d-b)===0?(a<0?-1:1):y/d-b}),'slope')
  studyPart(curve,'一次函数图像','直线上各点满足 y＝kx＋b。沿横轴正方向看，斜率为正时直线上升，为负时下降。')
  studyPart(A,'截距点','令 x＝0，得到 y＝'+b+'。点 A 是直线与纵轴的交点，拖动它可以改变截距 b。')
  studyPart(B,'斜率控制点','点 B 在 x＝1 处。用 B 的纵坐标减去 A 的纵坐标，就得到斜率 '+a+'。')
  k.label('A (0, '+b+')',O,jade,A);k.label('B (1, '+(a+b)+')',O,red,B)
  if(step===1||step===3){
   // A shared diagonal cut keeps the two legs flush for either slope sign.
   const r=.014,dy=a>0?r:-r,y=b*d,top=(a+b)*d
   const inner=[d-r,y+dy],outer=[d+r,y-dy]
   const leg=(points,color)=>{
    const shape=new T.Shape(points.map(([u,v])=>new T.Vector2(u,v)))
    return k.mesh(new T.ExtrudeGeometry(shape,{depth:.024,bevelEnabled:false}),k.basic(color),[0,0,guideZ-.012])
   }
   studyPart(leg([[0,y+dy],inner,outer,[0,y-dy]],jade),'横坐标变化量','从 A 点向右走一格，横坐标从 0 变成 1，变化量为 1。')
   studyPart(leg([inner,outer,[d+r,top],[d-r,top]],red),'纵坐标变化量','从拐点向'+(a>0?'上':'下')+'走 '+abs(a)+' 格到达 B 点。纵坐标从 '+b+' 变成 '+(a+b)+'，变化量为 '+a+'。')
   studyPart(panel(k,[point(0,.022),xy(1,b,.022),point(1,.022)],jade,.188),
    '斜率三角形','把纵坐标的变化量除以横坐标的变化量，就得到斜率 '+a+' ÷ 1 ＝ '+a+'。')
  }
 }
 const cursor=k.ball(.058,k.basic('#fff5a0'))
 studyPart(cursor,'图像描点','光点从左向右沿图像移动。停下来读出它的横坐标，再对照纵坐标检查函数值。')
 k.tick(t=>{
  const x=lo+t*(hi-lo),y=f(x)
  // Pass over the raised grips without losing the point at the vertex,
  // intercept or pair of equal-height points. Its XY coordinates stay exact.
  let gap=Infinity
  for(const [u,v,r] of pts)gap=min(gap,d*hypot(x-u,y-v)-r)
  const lift=1-ease((gap-.058)/.09),radius=.058-.022*lift
  cursor.scale.setScalar(radius/.058)
  cursor.position.set(x*d,y*d,plotZ+.026+.064*lift+radius)
 })
 graphBack(k,{board,lattice,scaleX,scaleY,curve,cursor,pts,guide,plotZ,lo,hi,point})
}

export const mathModels={
 sine,cylinder:solid,cone:(k,v,s)=>solid(k,v,s,true),circle,fraction,
 place,array,box,net,angle,pythagoras,
 line:(k,v,s)=>graph(k,v,s,false),parabola:(k,v,s)=>graph(k,v,s,true)
}
