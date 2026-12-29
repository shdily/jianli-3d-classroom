import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {proofsCalc as calc,choose,taylorAt} from './proofs.js'
import {trace,measure} from './lesson-trace.js'
import {studyPart} from './study-part.js'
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
// Seat the dome and trim on the face of the backing disc. Keep the same
// rear contact plane and the same foreground silhouette for the drag pad.
function mountedGrip(k,...args){
 const g=handle(k,...args),[seat,trim,dome]=g.children
 const radius=dome.geometry.parameters.radius,depth=seat.geometry.parameters.height
 const rear=dome.position.z-radius,front=rear+depth
 seat.position.z=rear+depth/2
 trim.position.z=front+trim.geometry.parameters.tube
 dome.scale.z=1-depth/(2*radius)
 dome.position.z+=depth/2
 return g
}
// Print only on the flat back of a board. The single-sided ink shares the
// board's study group, but never competes with its drag or click targets.
function reversePrint(parent,depth,rects){
 const material=new T.MeshBasicMaterial({polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 const print=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateY(PI),material,rects.length)
 const transform=new T.Matrix4(),scale=new T.Vector3(),color=new T.Color()
 rects.forEach(([x,y,w,h,tint,angle=0],i)=>{
  print.setMatrixAt(i,transform.makeRotationZ(angle).scale(scale.set(w,h,1)).setPosition(x,y,0))
  print.setColorAt(i,color.set(tint))
 })
 print.name='reverse-print'
 print.position.z=-depth/2
 print.raycast=()=>{}
 parent.add(print)
 return parent.position.z+print.position.z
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
  line.userData.assembly={name:['第一条分数带','第二条分数带','公共刻度带'][row],note:row<2?
   '整条平均分成 '+denom+' 份。取走最左端一份，浅色部分还剩 '+(denom-1)+' 份，占整条的 '+(denom-1)+'/'+denom+'。':
   '把单位 1 平均分成 '+count+' 格，每格表示 1/'+count+'。两条带子都可以用这种小格来量。'}
  const plate=k.soft([w+.186,.883,.244],ink,[w/2,0,-.233],line,.07)
  studyPart([plate,k.soft([w+.08,.782,.118],slate,[w/2,0,-.052],line,.048)],
   '等长单位槽','三条槽都代表同一个整体。翻到背面，对照色块和白色端点，看看同一段长度能分成多少格。')
  const print=[],endpointY=-.286
  if(row<2){
   const width=w/denom
   for(let j=0;j<denom;j++)print.push([x+(j+.5)*width,s?.177:.046,width-.041,s?.223:.49,j?slate:c])
   if(s)for(let j=0;j<count;j++)print.push([x+(j+.5)*tile,-.087,tile-.024,.222,j<count/denom?(row?'#ffbb63':'#64b3ff'):steel])
   print.push([x+width,endpointY,.076,.076,snow,PI/4])
  }else{
   for(let j=0;j<count;j++)print.push([x+(j+.5)*tile,.048,tile-.024,.49,s<2||j>=total?slate:j<a?blue:orange])
   if(s>=2)print.push([x+total*tile,endpointY,.076,.076,snow,PI/4])
  }
  k.rearZ=reversePrint(plate,.244,print)
  const body=k.group(O,line)
  for(let i=0;i<denom;i++){
   const width=w/denom
   const color=row<2?(i===0?c:pale):steel
   const node=k.soft([width-.015,.622,row===2?.192:.18],color,[(i+.5)*width,0,row===2?.103:.097],body,.018)
   if(row<2&&!i)studyPart(node,row?'橙色的一份':'蓝色的一份','取左端这一份，长是整条的 1/'+denom+'。换成公共刻度，正好占 '+count/denom+' 格。')
   if(row<2)k.bind(node,row,denom===[6,7][row]?[2,3][row]:denom+1)
  }
  if(row<2){
   if(!s)measure(k,[[0,0,.492],[w/denom,0,.492]],{parent:line})
   // A short tongue below the band keeps its movable stop out of the
   // path of the blue and orange tiles as they lift off the first rows.
   const grip=mountedGrip(k,'fraction-'+row,x+w/denom,y-.508,.307,xx=>({[row]:w/max(.05,xx-x)}),c)
   k.box([.076,.1,.2197],slate,[0,.1165,-.19015],grip)
   studyPart(grip,row?'第二条分数端点':'第一条分数端点','拖动端点改变等分的份数。整条带子不变，分得越多，每一份就越短。')
   const label=k.label('1/'+denom,[0,0,.05],c,grip)
   label.pin=[0,row?1:-1];label.rearY=y+endpointY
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
     const ticks=named(k.mesh(geometry,k.basic(major?ink:'#39677d'),[0,0,.193],line),
      major?'original-ticks':'common-ticks',{row})
     if(major)studyPart(ticks,'原来每份的分界','长刻线保留原来每一份的边界。通分时，在这些边界之间继续分小格。')
     else studyPart(ticks,'通分新增刻线','短刻线把原来的一份再等分，让两条带子能用相同大小的小格来计数。')
     if(s===1&&!major)k.tick(u=>{ticks.scale.y=.04+.96*ease(u)})
    }
    // A row already on the common scale has no new divisions to grow.
    if(s===1&&stride===1)measure(k,[[0,.351,.283],[w,.351,.283]],{parent:line,color:gold,radius:.052})
   }
  }
 }
 const parts=named(k.group(),'unit-total',{count,a,b,total})
 for(let j=0;j<total;j++){
  const first=j<a,srcY=first?origin[0]:origin[1],dstX=x+(j+.5)*tile
  const node=k.soft([tile-.015,.625,depth],first?blue:orange,[dstX,origin[2],.308],parts,.022)
  if(first)studyPart(node,'通分后的蓝格','蓝色的 1/'+m+' 换成 '+a+' 个 1/'+count+'。从公共刻度的左端开始排，占前 '+a+' 格。')
  else studyPart(node,'通分后的橙格','把橙色的 '+b+' 格接到蓝色的 '+a+' 格右边，共占 '+total+'/'+count+'。整条的格数仍是 '+count+'。')
  node.visible=s>=2
  if(s===2)k.tick(u=>{
   // Align the orange row to the right of the blue one before moving down.
   const {turn,lift}=lifted(u,.328)
   const dx=first?0:a*tile*(1-ease(turn,0,.39))
   node.position.set(dstX-dx,mix(srcY,origin[2],ease(turn,.39,1)),.308+lift)
  })
 }
 const rail=studyPart(k.soft([w+.23,.32,.136],ink,[0,-1.773,-.185],undefined,.046),'通分对照尺',
  '下方的尺子和分数带左右对齐。先找到色条的右端，再看下面的长刻度，读出合起来有多少格。')
 const marks=new T.InstancedMesh(new T.BoxGeometry(.027,.226,.014),k.mat('#ffffff'),count+1)
 const lines=[]
 for(let i=0;i<=count;i++){
  marks.setMatrixAt(i,new T.Matrix4().makeTranslation(x+i*tile,.026,.075))
  marks.setColorAt(i,new T.Color(i%2?snow:gold))
  if(i<count)for(let j=1;j<5;j++){
   const u=x+(i+j/5)*tile
   lines.push([[u,.139,.071],[u,.04,.071]])
  }
 }
 rail.add(marks)
 reversePrint(rail,.136,around(count+1,i=>[x+i*tile,0,.027,.196,i%2?snow:gold]))
 studyPart([marks,lattice(k,lines,pale,.97,rail)],'公共单位刻度','长刻度把整条分成 '+count+' 格，每格代表 1/'+count+'。短刻度只帮助对齐，通分时只数长刻度之间的格子。')
 if(s===3)measure(k,[[x,origin[2],.524],[x+total*tile,origin[2],.524]])
 k.label(s>=2?'合计 '+f:'每小格 1/'+count,[x+(s>=2?total:count*.7)*tile,origin[2],.35],teal)
}
// Tag only the objects drawn by this call. The drawing helpers keep their
// own scene parents, including any handles and their invisible pick pads.
function proofDrawing(k,name,note,draw){
 const start=k.root.children.length
 const result=draw()
 studyPart(k.root.children.slice(start),name,note)
 return result
}
function fracproduct(k,[x,y],s){
 k.view(-.31,.32,1.015)
 const pitch=.858,left=-2.145,bottom=-1.716
 const frame=studyPart(k.soft([4.62,3.738,.252],ink,[0,0,-.2125]),'整张纸的边框','沿外框看整张纸，五列四行合起来是一个整体。无论选了多少格，边框内始终有二十个同样大的格子。')
 const shaft=new T.CylinderGeometry(.125,.164,1,16).rotateX(PI/2)
 const back=[]
 for(let i=1;i<5;i++)back.push([[left+i*pitch,bottom,-.127],[left+i*pitch,-bottom,-.127]])
 for(let j=1;j<4;j++)back.push([[left,bottom+j*pitch,-.127],[-left,bottom+j*pitch,-.127]])
 studyPart(lattice(k,back,steel,.92,frame),'背面等分线','翻到背面看，四条竖线分出五列，三条横线分出四行。五列乘四行共二十格，每格占整张纸的 1/20。')
 for(let i=0;i<5;i++)for(let j=0;j<4;j++){
  const kept=i<x&&j<y,shade=i<x?teal:pale
  const cell=named(k.soft([pitch-.044,pitch-.044,.233],s>=2&&kept?blue:shade,[left+(i+.5)*pitch,bottom+(j+.5)*pitch,.03]),'cell-'+i+'-'+j,{kept})
  if(s>=2&&kept)studyPart(cell,'两次都选中的格子','每行留下 '+x+' 格，共有 '+y+' 行。把这些格子数出来，得到整张纸的 '+x*y+'/20。')
  else if(i<x)studyPart(cell,s>=2?'选列中余下的格子':'第一次选中的列',s>=2?'看蓝格上方的青色格子。它们在选中的列里，却在下面 '+y+' 行之外，所以这 '+x*(4-y)+' 格不计入乘积。':'先从左边取 '+x+' 列。每列都有四格，青色部分一共 '+x*4+' 格，占整张纸面积的 '+x+'/5。')
  else if(s&&j<y)studyPart(cell,'只选中行的格子','这些格子有橙线，但在左边 '+x+' 列之外。只满足行的条件，这 '+(5-x)*y+' 格不计入乘积。')
  else if(s)studyPart(cell,'两次都未选的格子','右上角的 '+(5-x)*(4-y)+' 格既不在所选的列里，也不在所选的行里。它们仍然属于整张纸。')
  else studyPart(cell,'未选中的列','右边浅色的 '+(5-x)+' 列在第一次选取的范围外。即便某一行被选中，这一行里的浅色格子也不计入乘积。')
  if(s>=1&&j<y)studyPart(k.soft([pitch-.128,.086,.045],orange,[0,-.306,.139],cell,.021),'选中行的标线','橙线沿着下面 '+y+' 行排开。要取第一次选中部分的 '+y+'/4，就看这些行和所选列重叠的地方。')
  if(kept&&s>=2){
   studyPart(disc(k,.117,.024,gold,[0,.025,.1285],cell,24),'重叠计数点',
    '每个蓝格中央有一个金色圆点。每行 '+x+' 个，共 '+y+' 行，数出 '+x*y+' 个点，就知道重叠部分占整张纸的 '+x*y+'/20。')
   const riser=studyPart(k.mesh(shaft,slate,O,cell),'格子升降柱',
    '从侧面看，支柱只顶起行和列都选中的格子。升高是为了方便数格，格子正面的面积仍是整张纸的 1/20。')
   riser.visible=false
   k.tick(u=>{
    const lift=.317*(s===2?ease(u,.09*(i+j),.5+.09*(i+j)):1)
    cell.position.z=.03+lift
    riser.visible=lift>1e-6
    riser.scale.z=max(lift,1e-6)
    riser.position.z=-.1165-lift*.5
   })
  }
  k.bind(cell,i<4?0:1,i<4?i+1:Math.min(3,j+1))
 }
 const a=left+x*pitch,b=bottom+y*pitch
 if(!s)measure(k,[[left,1.995,.328],[a,1.995,.328]])
 if(s===1)measure(k,[[-2.464,bottom,.328],[-2.464,b,.328]])
 if(s===3)measure(k,[[left,bottom,.65],[a,bottom,.65],[a,b,.65],[left,b,.65],[left,bottom,.65]])
 const columnBar=k.rod([left,1.995,.0147],[a,1.995,.0147],.047,teal)
 const rowBar=k.rod([-2.464,bottom,.0147],[-2.464,b,.0147],.047,orange)
 // Each division bridges the frame edge and the back tangent of its ruler.
 for(const columns of [true,false]){
  const gap=columns?1.995-1.869:2.464-2.31
  const size=columns?[.026,gap+.018]:[gap+.018,.026]
  const marks=new T.InstancedMesh(new T.BoxGeometry(...size,.1802),k.mat(slate),columns?6:5)
  for(let j=0;j<marks.count;j++){
   const x=columns?left+j*pitch:-2.31-size[0]/2,y=columns?1.869+size[1]/2:bottom+j*pitch
   marks.setMatrixAt(j,new T.Matrix4().makeTranslation(x,y,-.1224))
  }
  k.root.add(marks)
  studyPart(marks,columns?'五列分界刻度':'四行分界刻度',columns?
   '上方六道刻度对准五列的边界。每相邻两道刻度之间是一列，宽度是整张纸的五分之一。':
   '左侧五道刻度对准四行的边界。由下往上数，每跨一格就多取总高度的四分之一。')
 }
 const width=mountedGrip(k,'selected-columns',a,1.995,.142,xx=>({0:(xx-left)/pitch}),teal)
 const height=mountedGrip(k,'selected-rows',-2.464,b,.142,(_,yy)=>({1:(yy-bottom)/pitch}))
 studyPart(columnBar,'选列标尺','上方的青色横尺从左边量起，横跨 '+x+' 列。整张纸有五列，每列一样宽，所以选取的宽度占总宽度的 '+x+'/5。')
 studyPart(width,'选列端点','左右拖动上方端点，每多取一列，宽度增加整张纸的五分之一。若仍取下面 '+y+' 行，重叠部分就多 '+y+' 格。')
 studyPart(rowBar,'选行标尺','左边的橙色竖尺从下往上量，跨过 '+y+' 行。四行一样高，所以在选好的列中保留下方的 '+y+'/4。')
 studyPart(height,'选行端点','上下拖动左边端点，每多取一行，就多取已选部分的四分之一。若仍选左边 '+x+' 列，重叠部分就多 '+x+' 格。')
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
 // A centimetre scale on the reverse of both pieces makes the equal
 // lengths and the exchanged bases visible through the whole turn.
 for(const [piece,offset] of [[base,0],[copy,pivot[0]]]){
  const marks=[]
  for(let i=0;i<b;i++){
   const u=x(i+.5)-offset
   marks.push([[u,y(0)+.027,-.001],[u,y(0)+.086,-.001]])
  }
  for(let i=0;i<a;i++){
   const u=x(off+i+.5)-offset
   marks.push([[u,y(h)-.027,-.001],[u,y(h)-.086,-.001]])
  }
  lattice(k,marks,snow,1,piece)
 }
 const overlay=k.group(),anchors=[]
 const settle=t=>{
  second.rotation.z=-PI*ease(t,0,.82)
  second.position.z=.428*(1-ease(t,.82,1))+.104*sin(PI*t)
  overlay.position.z=second.position.z
  for(const o of anchors)k.controls.get(o).project.planeZ=overlay.position.z+o.position.z
 }
 // Rigid rotation is about the midpoint of the joining side. The lift
 // keeps the congruent copy clear of the original during the turn.
 if(s===0)second.visible=false
 else if(s===1){
  // Reserve the full sweep before the shadow plane is placed. Mid-turn
  // corners can descend past both horizontal edges of the resting pieces.
  const radius=max(...vertices.map(([px,py])=>hypot(px-pivot[0],py-pivot[1])))
  k.groundY=min(-2.22,-.012-radius)
  k.tick(u=>settle(ease(u,.04,.93)))
 }
 else settle(1)
 studyPart(vertices.map(([xx,yy])=>disc(k,.045,.034,pale,[xx,yy,.117],overlay)),tri?'三角形顶点':'梯形顶点',
  tri?'沿着三个点找到原来的三条边。选下边作底时，要从对面的顶点向底边作垂线。':'四个点标出原来梯形的四个角。上面两点和下面两点分别确定一条底。')
 if(s>=1){
  const pivotCap=disc(k,.169,.034,ink,[pivot[0],pivot[1],.117],overlay,32)
  studyPart([pivotCap,rim(k,.145,.023,gold,[pivot[0],pivot[1],.157],overlay),
   disc(k,.088,.05,ink,[pivot[0],pivot[1],.159],overlay,24),
   disc(k,.045,.014,pale,[pivot[0],pivot[1],.191],overlay,16)],
   '旋转中心',tri?'右斜边的中点保持不动。转过半圈，这条边的两个端点正好交换位置。':'右腰的中点保持不动。副本绕它转半圈，短底转到下面，长底转到上面。')
  k.label('旋转中心',[...pivot.slice(0,2),.23],purple,overlay)
 }
 const z=.2143
 studyDrawing(overlay,'垂直高度线',tri?'从顶点直落到底边，虚线长 '+h+' 厘米。拼成平行四边形时，高仍是这段长度。':'虚线从上底垂直到下底，两条平行底边之间的距离就是梯形的高。',()=>
  dash(k,[x(off),y(0),.118],[x(off),y(h)-.069,.118],snow,overlay,13,.018))
 studyDrawing(overlay,'垂足直角标记','这个小方角表示虚线与底边成直角。量高时尺子要顺着虚线放，不能沿斜边量。',()=>
  outline(k,[[x(off)+.018,y0+.119,.113],[x(off)+.119,y0+.119,.113],[x(off)+.119,y0,.113]],ink,.013,overlay))
 const d=tri?0:1
 const point=handle(k,'side-width',x(b),y(0),z,q=>({[d]:(q-x0)/unit}),orange)
 anchors.push(point)
 studyPart(point,tri?'底边端点':'下底端点',tri?'左右拖动底边的右端点。保持高不变，底边越长，三角形面积越大。':'左右拖动这个端点改变下底。拼好后，原来的下底旁边会接上一段与上底等长的边。')
 k.label('底 '+b+' cm',[0,0,.047],orange,point)
 const top=handle(k,'side-height',x(off),y(h),z,(_,q)=>({[d+1]:(q-y0)/unit}),teal)
 anchors.push(top)
 studyPart(top,'高度调节点',tri?'上下拖动顶点，改变它到底边的垂直距离。底边不动时，高加倍，面积也加倍。':'上下拖动这个点，上底随它一起升降。两底长度不变时，面积随高成比例变化。')
 k.label('高 '+h+' cm',[0,0,.047],teal,top)
 if(!tri){
  const small=handle(k,'upper-base',x(a+off),y(h),z,q=>({0:(q-x0)/unit-off}),sky)
  anchors.push(small)
  studyPart(small,'上底端点','左右拖动改变上底的长度。上底每增加一厘米，拼成的平行四边形的底也增加一厘米。')
  k.label('上底 '+a+' cm',[0,0,.04],blue,small)
 }
 overlay.add(...anchors)
 if(s>=2){
  const lineY=y0-.245
  const ruler=k.rod([x(0)+.02,lineY,.055],[x(a+b)-.02,lineY,.055],.021,ink)
  const ends=[x(0),x(a+b)].map(X=>k.box([.04,.152,.044],ink,[X,lineY,.055]))
  studyPart([ruler,...ends],'拼后底边标尺',tri?'两端短线对齐平行四边形的底边。底长仍是 '+b+' 厘米，底乘高得到的是两块三角形的总面积。':'这段底由下底和副本转过来的上底接成，全长 '+b+'＋'+a+'＝'+(a+b)+' 厘米。')
  k.label('拼后 '+(a+b)*h+' cm²',[x((a+b)*.484),lineY,.12],blue)
 }
 if(s===0||s===2)measure(k,[[x(off),y(0),.408],[x(off),y(h),.408]])
 if(!tri&&s===0)for(const j of [0,1])measure(k,[[x(j*off),y(j*h),.408],[x(j?off+a:b),y(j*h),.408]],{color:orange})
 if(s===3)measure(k,[...vertices,vertices[0]].map(([x,y])=>[x,y,.408]))
}
const doubletriangle=(k,[b,h],s)=>scissors(k,[0,b,h],s,'doubletriangle')
const trapezoid=(k,values,s)=>scissors(k,values,s,'trapezoid')

function rimroll(k,[d,n],s){
 k.grounded=true
 if(s===1||s===3)k.frameTimes=[0,1]
 k.view(-.166,.21,1.048)
 const r=6.08/(tau*n+1.36),L=tau*r*n,start=-L*.5,y=-.615
 const wheel=named(k.group([start,y+r,0]),'measuring-wheel',{r,L})
 studyPart(wheel,'测量轮','圆轮贴着地面滚动，轮缘与地面之间没有滑动。滚一圈向前走的距离等于圆周长。')
 // Each band shares its bore polygon with the next band's outer wall.
 // The tread keeps its 216 samples, independent of the hub's facet count.
 const loop=(radius,n)=>around(n,i=>new T.Vector2(radius*sin(tau*i/n),-radius*cos(tau*i/n)))
 function band(radius,n,bore,m,depth,color,parent,bevel=0){
  const profile=new T.Shape(loop(radius-bevel,n))
  profile.holes.push(new T.Path(loop(bore,m)))
  const face=new T.ShapeGeometry(profile).translate(0,0,depth/2)
  const outer=new T.CylinderGeometry(radius,radius,depth-2*bevel,n,1,true).rotateX(PI/2)
  const inner=new T.CylinderGeometry(bore,bore,depth,m,1,true).rotateX(PI/2)
  // Reverse the winding and normals only on the inside of the bore.
  const index=inner.index.array,normals=inner.attributes.normal.array
  for(let j=0;j<index.length;j+=3){
   const old=index[j];index[j]=index[j+1];index[j+1]=old
  }
  for(let j=0;j<normals.length;j++)normals[j]*=-1
  const surfaces=[inner,face,face.clone().rotateY(PI)]
  if(bevel){
   const shoulder=new T.CylinderGeometry(radius-bevel,radius,bevel,n,1,true)
    .rotateX(PI/2).translate(0,0,(depth-bevel)/2)
   surfaces.push(shoulder,shoulder.clone().rotateY(PI))
  }
  if(radius===r)k.mesh(outer,color,O,parent)
  else surfaces.push(outer)
  k.mesh(mergeGeometries(surfaces),color,O,parent)
  for(const g of surfaces)g.dispose()
 }
 band(r,216,.903*r,80,.338,ink,wheel)
 band(.903*r,80,.81*r,80,.365,steel,wheel)
 band(.81*r,80,.185*r,44,.38,blue,wheel)
 // The embossed ring and spokes share a level seat for the diameter.
 const relief=.011,face=.19+relief/2,lineBase=.19+relief,badgeBase=lineBase+.0085
 const border=new T.TorusGeometry(.731*r,.014,8,72).scale(1,1,relief/.028)
 for(const sign of [-1,1])k.mesh(border,snow,[0,0,sign*face],wheel)
 const faceBars=(indices,lo,hi,width,z,color)=>{
  const parts=[]
  for(const j of indices)for(const side of [-1,1]){
   parts.push(new T.BoxGeometry(r*(hi-lo),width*r,relief)
    .translate(r*(lo+hi)/2,0,side*z).rotateZ(j*tau/36))
  }
  const bars=k.mesh(mergeGeometries(parts),color,O,wheel)
  for(const g of parts)g.dispose()
  return bars
 }
 const divisions=around(12,j=>j*3)
 studyPart(faceBars(divisions,.25,.61,.079,face,sky),'轮面分度线','十二条放射线把一圈分成十二份。跟着其中一条转动，可以辨认半圈和整圈。')
 const treadFace=.169+relief/2
 studyPart([faceBars(divisions,.919,.989,.038,treadFace,gold),
  faceBars(around(36,j=>j).filter(j=>j%3),.94,.986,.023,treadFace,snow)],
 '轮缘刻度','一周有三十六小格，轮缘每滚过一小格，前进的距离就是圆周长的三十六分之一。')
 const diameter=studyPart(k.group(O,wheel),'直径线','这条线穿过轮心，两端都在轮缘上。长 '+d+' 厘米，是半径的两倍。')
 const hub=studyPart(k.group(O,wheel),'测量轮轮心','轮心随轮子向前平移，到地面的高度保持为半径，也就是 '+d/2+' 厘米。')
 band(.185*r,44,.145*r,44,.434,ink,hub,.011*r)
 band(.145*r,44,.089*r,24,.478,steel,hub,.012*r)
 disc(k,.089*r,.506,gold,O,hub,24)
 // Keep the labelled point at the exact tangent. Its teardrop extends
 // inwards, so no part of the marker passes through the running surface.
 const mark=named(k.group([0,-r,.276],wheel),'contact-point')
 studyPart(mark,'轮缘起始标记','出发时橙点的尖端贴地。跟着它转动，尖端再次碰到地面时恰好滚完一圈。')
 const pin=new T.Shape()
 pin.moveTo(0,0)
 pin.lineTo(.112*r*Math.SQRT1_2,(.151-.112*Math.SQRT1_2)*r)
 pin.absarc(0,.151*r,.112*r,-PI/4,5*PI/4,false)
 pin.closePath()
 const badge=new T.ExtrudeGeometry(pin,{depth:.237-badgeBase,bevelEnabled:false,curveSegments:14})
 // Fit the ends of each half-line to the actual facets of the shoulder
 // and tread. The two faces share one profile resting on the dial bars.
 const half=.021*r,shoulder=.185*r
 const inside=shoulder-half*Math.tan(PI/44),outside=r-half*Math.tan(PI/216)
 const endShape=new T.Shape([[-half,inside],[0,shoulder],[half,inside],[half,outside],[0,r],[-half,outside]]
  .map(([x,y])=>new T.Vector2(x,y)))
 const opposite=new T.Shape(endShape.getPoints().map(p=>p.negate()))
 const line=new T.ExtrudeGeometry([endShape,opposite],{depth:.0085,bevelEnabled:false})
 for(const sign of [-1,1]){
  k.mesh(badge,enamel(k,orange),[0,0,(sign>0?badgeBase:-.237)-mark.position.z],mark)
  k.mesh(line,gold,[0,0,sign*lineBase],diameter).rotation.y=sign>0?0:PI
 }
 k.bind(wheel,1,n===2?1:2)
 const road=studyPart(k.group(),'水平滚道','滚道顶面相邻短线之间的距离对应十二分之一圈。对照轮面分度，观察轮心向前走了多远。')
 const front=.436
 k.soft([L+.903,.31,2*front],ink,[0,y-.186,0],road,.022)
 named(k.box([L+.722,.031,.762],slate,[0,y-.0155,0],road),'rolling-surface')
 const railMarks=[]
 for(let i=0;i<=12*n;i++){
  const x=start+L*i/(12*n)
  for(const side of [-1,1])railMarks.push([[x,y+.001,side*.228],[x,y+.001,side*(i%3?.301:.362)]])
 }
 lattice(k,railMarks,snow,1,road)
 // One continuous ruler avoids coincident end blocks at the second turn.
 proofDrawing(k,'圆周展开尺','每段尺子对应一圈，分成 '+d+' 个大格，每大格是 π 厘米。读数从最左边开始累加。',()=>{
  const count=n*d,mid=y-.501
  k.soft([L+.23,.32,.136],ink,[0,mid,front-.068],undefined,.018)
  const minor=new T.InstancedMesh(new T.BoxGeometry(.012,.099,.008),k.mat(pale),4*count)
  const matrix=new T.Matrix4()
  for(let i=0,j=0;i<=5*count;i++){
   const x=start+L*i/(5*count)
   if(i%5)minor.setMatrixAt(j++,matrix.makeTranslation(x,mid+.0895,front+.004))
   else k.box([.027,.226,.014],i%10===0?gold:snow,[x,mid+.026,front+.007])
  }
  k.root.add(minor)
 })
 for(let j=0;j<n;j++){
  const span=L/n,x=start+j*span
  k.label((j+1)*d+'π cm',[x+span,y-.423,.467],j?purple:teal)
 }
 const stamp=new T.CylinderGeometry(.054,.054,.036,24).rotateX(PI/2)
 for(let j=0;j<=n;j++)studyPart(k.mesh(stamp,orange,[start+j*L/n,y-.145,front+.018]),'整圈落点','从左边起点开始，轮缘标记每滚一圈就到下一个圆点的正上方，相邻两点相距 '+d+'π 厘米。')
 const [stripe,pointer]=proofDrawing(k,'已滚过的距离','线段从起点延伸到轮心正下方。看随轮心平移的三角指针，每多滚一圈，线段就增加一个圆周长。',()=>{
  const tip=plate(k,[[0,-.075],[-.062,.047],[.062,.047]],.028,gold,undefined,front+.014)
  tip.position.y=y-.259
  return [beam(k,.024,teal),tip]
 })
 if(!s)measure(k,[[0,r,.557],[0,-r,.557]],{parent:wheel})
 if(s===2||s===3&&n===1)measure(k,[[start,y,.547],[start+L/n,y,.547]])
 function roll(t){
  const turns=s===0?0:s===1?ease(t):s===2?1:1+ease(t)*(n-1)
  const theta=turns*tau
  wheel.rotation.z=-theta;wheel.position.x=start+r*theta
  pointer.position.x=wheel.position.x
  stripe([start,y-.057,front+.024],[wheel.position.x,y-.057,front+.024])
 }
 roll(0);k.tick(roll)
 k.label('轮缘标记',[0,0,.138],orange,mark)
 proofDrawing(k,'直径调节尺','拖动标记选择轮子的直径。直径每增加一厘米，每滚一圈就多走 π 厘米。',()=>
  selector(k,{key:'diameter',value:d,index:0,lo:2,hi:5,y:1.584,x:-1.53,w:3.06,z:.06,c:blue,name:'直径 '+d+' cm'}))
}
function polygonangles(k,[n],s){
 k.view(-.129,.14,1)
 const r=1.78,pts=around(n,i=>polar(r,PI/2+i*tau/n,.04))
 const center=-.5
 const h=k.group([center,.189,0])
 const m=n-2,anchor=pts[0]
 if(!s)for(const v of pts.slice(2,-1))measure(k,[anchor,v].map(([x,y])=>[x,y,.42]),{parent:h,radius:.061})
 if(s===3)measure(k,[...pts,anchor].map(([x,y])=>[x,y,.42]),{parent:h})
 const parts=[],face=.173/2,frameZ=.191
 // Both faces of a counting stud sit on the plate and are selectable.
 const studFace=new T.LatheGeometry([[0,face],[.075,face],[.075,face+.015],
  [.062,face+.034],[0,face+.034]].map(p=>new T.Vector2(...p)),20).rotateX(PI/2)
 const studBack=studFace.clone().rotateX(PI)
 const stud=mergeGeometries([studFace,studBack])
 studFace.dispose();studBack.dispose()
 for(let i=0;i<m;i++){
  const verts=[anchor,pts[i+1],pts[i+2]]
  const centroid=[0,1].map(a=>verts.reduce((sum,v)=>sum+v[a],0)/3)
  const part=named(k.group(O,h),'sector-'+i,{vertices:verts,centroid})
  if(i===0||i===m-1)studyPart(part,'扇面两端的三角形','最外侧的两片各有两条边在多边形的外框上，另一条边是从公共顶点引出的对角线。')
  else studyPart(part,'扇面中间的三角形','中间的每一片都夹在两条对角线之间，第三条边是原多边形的一条边。')
  plate(k,verts,.173,s===0?blue:shades[i%shades.length],part)
  pts.slice(i+1,i+3).forEach(([x,y],j)=>{
   // Give each side of a shared diagonal its own half of the stripe.
   const length=hypot(x,y-r),nx=(j?-1:1)*(r-y)/length,ny=(j?-1:1)*x/length
   const along=t=>[x*t+.013*nx,r+(y-r)*t+.013*ny,face+.011]
   const line=k.rod(along(.17/length),along(1-.17/length),.011,pale,part)
   if(i+j===0||i+j===m)studyPart(line,'顶点相邻边','这两条边本来就在多边形的轮廓上。从同一顶点数对角线时，要先排除这两个邻点。')
   else studyPart(line,'扇面分割线','合拢后相邻两片共用一条对角线。从选定顶点共画出 '+(n-3)+' 条，把多边形分成 '+m+' 个三角形。')
  })
  const [cx,cy]=centroid
  const spot=k.mesh(stud,s===0?sky:ink,[cx,cy,0],part)
  studyPart(spot,'扇片计数点','每块三角形各有一个圆点，数圆点就能核对扇片数。点选圆点可以改变多边形的边数。')
  k.bind(spot,0,n===10?4:n+1)
  parts.push(part)
 }
 // Keep the original outline above both layers of moving triangles.
 const bead=new T.SphereGeometry(1,18,8,0,tau,0,PI/2).rotateX(PI/2)
 // Both ends meet the outline at a tangent. Close the end faces so they
 // also read as solid markers when the model is viewed from the side.
 let angleMark
 if(s>=2){
  const span=(n-2)*PI/n
  const tube=new T.TorusGeometry(.236,.028,8,Math.ceil(span*24),span)
  const end=side=>new T.CircleGeometry(.028,8).rotateX(side*PI/2).translate(.236,0,0)
  const pieces=[tube,end(1),end(-1).rotateZ(span)]
  angleMark=mergeGeometries(pieces)
  for(const g of pieces)g.dispose()
 }
 for(let i=0;i<n;i++){
  const [x,y]=pts[i],p=k.group([x,y,frameZ],h)
  const corner=k.group(O,p),radius=i===0?.124:.072
  const [tx,ty]=pts[(i+1)%n],len=hypot(tx-x,ty-y)
  const at=d=>[(tx-x)*d/len,(ty-y)*d/len,0]
  k.rod(at(.027),at(len-.027),.012,slate,corner)
  disc(k,radius*1.09,.028,ink,[0,0,.026],corner,24)
  disc(k,radius*.91,.009,snow,[0,0,.0445],corner,24)
  k.mesh(bead,enamel(k,i===0?orange:teal,.162),[0,0,.049],corner).scale.set(radius*.78,radius*.78,radius*.6)
  if(i===0)studyPart(corner,'扇面公共顶点','所有三角形都在这里相接。把这个顶点处分开的角合起来，正好是原来的一个内角。')
  else studyPart(corner,'其余顶点','从这些顶点中去掉紧邻公共顶点的两个，剩下的每个顶点都能接出一条扇面分割线。')
  if(s>=2){
   const a=PI/2+tau*i/n+PI,b=(n-2)*PI/(2*n)
   const marker=k.mesh(angleMark,gold,[0,0,.04],p)
   marker.rotation.z=a-b
   studyPart(marker,'原多边形内角','每段圆弧都夹在相邻两边之间。把所有扇片的角按顶点拼回，正好得到这 '+n+' 个内角。')
  }
 }
 // At full spread the outermost centroid approaches either adjacent edge.
 // Reserve space for its .075 stud, the .012 rail and the oblique view.
 const apothem=r*cos(PI/n),outerCenter=(2*apothem+r*cos(3*PI/n))/3
 const spread=min(.096,(apothem-.122)/outerCenter-1)
 if(s===1||s===2)k.tick(t=>parts.forEach((part,i)=>{
  const [cx,cy]=part.userData.centroid
  const amount=s===1?ease(t,.019*i,.77+.019*i):1-ease(t)
  // Stagger translations about the shared tip, then recenter as a unit.
  const all=s===1?ease(t,0,.77+.019*(m-1)):amount
  part.position.set(spread*amount*cx,spread*(amount*(cy-r)+r*all),.049*(i%2)*amount)
 }))
 k.label('同一顶点',[0,r,.2],orange,h)
 k.label((n-2)+' 个三角形',[-.4,-.68,.16],blue,h)
 if(s>=2)k.label('内角和 '+(n-2)*180+'°',[1.24,.79,.15],teal,h)
 proofDrawing(k,'边数调节尺','边数每增加一条，就多分出一个三角形，内角和也跟着增加 180°。',()=>
  selector(k,{key:'n-gon',index:0,value:n,lo:4,hi:10,y:-1.97,x:-1.98,w:3.96,z:.22,c:purple,name:n+' 边形'}))
}
function squaregap(k,[a,b],s){
 if(s>=2)k.frameTimes=[0,1]
 k.view(.185,.206,1.017)
 const unit=min(.504,6.3/(a+b)),left=-a*unit/2,lower=-a*unit/2
 const midY=lower+(a-b)*unit,cornerX=left+(a-b)*unit
 const root=k.group()
 const base=named(k.soft([a*unit,(a-b)*unit,.218],blue,[0,mix(lower,midY,.5),0],root,.029),'gap-bottom')
 const cut=named(k.soft([b*unit,b*unit,.212],enamel(k,coral),[cornerX+b*unit/2,midY+b*unit/2,0],root,.029),'gap-square')
 const strip=named(k.soft([(a-b)*unit,b*unit,.22],teal,[left+(a-b)*unit/2,midY+b*unit/2,0],root,.029),'gap-strip')
 studyPart(base,'底部长条','下方保留大正方形的整条底边，长 '+a+' 厘米。去掉上方 '+b+' 厘米后，高为 '+(a-b)+' 厘米。')
 studyPart(cut,'切去的小正方形','从右上角拿走边长 '+b+' 厘米的小正方形。大正方形的面积要减去 '+b*b+' 平方厘米。')
 studyPart(strip,'旋转拼片','左上角拼片原来宽 '+(a-b)+' 厘米、高 '+b+' 厘米。转过直角后，高和底部长条相同，正好接在右边。')
 const source=strip.position.clone()
 // Unit marks that start on the strip's right edge become part of
 // the lower edge of the long rectangle after the quarter turn.
 for(const [piece,length,depth] of [[base,a,.109],[strip,b,.11]]){
  const onStrip=piece===strip
  const ticks=new T.InstancedMesh(new T.BoxGeometry(onStrip?.061:.027,onStrip?.027:.061,.009),k.basic(snow),length*2)
  if(onStrip)studyPart(ticks,'转动边长标记',s===3?'看长方形下沿，青色拼片上的 '+b+' 个白记号接在蓝色长条的 '+a+' 个记号后面。两段合起来长 '+(a+b)+' 厘米。':'看青色拼片右边的 '+b+' 个白记号。顺时针转过直角，这一边从竖直变为水平，给长方形的底边接上 '+b+' 厘米。')
  else studyPart(ticks,'底边厘米标记','沿蓝色长条下边数白记号，每个记号对应一段长 1 厘米的边。只数一面就有 '+a+' 个，转动青色拼片不改变这段长度。')
  for(let j=0;j<length;j++){
   const u=(j+.5-length/2)*unit,v=(a-b)*unit/2-.071
   for(let side=0;side<2;side++)ticks.setMatrixAt(2*j+side,new T.Matrix4().makeTranslation(
    onStrip?v:u,onStrip?u:-v,(2*side-1)*(depth+.0045)))
  }
  piece.add(ticks)
  // After rotation the upper edge of the short strip is the right edge.
  // These paired marks count the same width on opposite sides of the join.
  const widthMarks=new T.InstancedMesh(new T.BoxGeometry(onStrip?.026:.062,onStrip?.062:.026,.009),k.basic(gold),2*(a-b))
  for(let j=0;j<a-b;j++){
   const u=(j+.5-(a-b)/2)*unit
   for(let side=0;side<2;side++)widthMarks.setMatrixAt(2*j+side,new T.Matrix4().makeTranslation(
    onStrip?u:left+.071,onStrip?b*unit/2-.071:u,(2*side-1)*(depth+.0045)))
  }
  piece.add(widthMarks)
  studyPart(widthMarks,'两块的等长边','每块拼片上都有 '+(a-b)+' 个金色记号，标出 a − b 的长度。转动青色拼片后，这两条边正好成为长方形的左右两边。')
 }
 const aCap=mountedGrip(k,'large-edge',left,lower,.1893,xx=>({0:-2*xx/unit}),orange)
 const bCap=mountedGrip(k,'small-edge',cornerX,midY,.1903,xx=>({1:a/2-xx/unit}),coral)
 const movingPlane=k.controls.get(bCap).project
 studyPart(aCap,'大正方形边长',s<2?'左右拖动左下角的橙色端点改变边长 a。底部长条长 '+a+' 厘米，原正方形的面积是 '+a*a+' 平方厘米。':'橙色端点标出原正方形的左下角。从这里沿蓝色长条量到右端仍是 '+a+' 厘米，这个长度决定了原面积 a²。')
 studyPart(bCap,'小正方形边长',s<2?'从红色端点向右量到外边，长 '+b+' 厘米。向左拖动端点会增大边长 b，切去的面积 b² 也随之增大。':'跟着红色端点看青色拼片的转动。拼好后，端点落在接缝下端，从这里到长方形右端正好是 '+b+' 厘米。')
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
  // Track the physical corner, not the chord joining its end positions.
  const angle=strip.rotation.z
  bCap.position.set(root.position.x+strip.position.x+unit*((a-b)*cos(angle)+b*sin(angle))/2,
   root.position.y+strip.position.y+unit*((a-b)*sin(angle)-b*cos(angle))/2,
   .0803+max(.11+strip.position.z,cut.visible?.106+cut.position.z:0))
  movingPlane.planeZ=bCap.position.z
 })
 if(s>=2){k.controls.delete(aCap);k.controls.delete(bCap);k.bind(base,0,a===7?4:a+1);k.bind(strip,1,b===3?1:b+1)}
 if(s>=3){
  const w=(a+b)*unit,h=(a-b)*unit
  measure(k,[[-w/2,-h/2,.389],[w/2,-h/2,.389],[w/2,h/2,.389]])
  studyPart(k.rod([-w*.5,-h*.5-.176,.031],[w*.5,-h*.5-.176,.031],.018,ink),'拼后总长线',
   '这条线跨过两块拼片，从左端到右端共 '+(a+b)+' 厘米。用总长 a＋b 乘共同的宽 a − b 就得到剩余面积。')
  studyPart(k.rod([-w*.5-.176,-h*.5,.031],[-w*.5-.176,h*.5,.031],.018,ink),'拼后宽度线',
   '这条竖线从底边量到顶边，宽是 '+a+' − '+b+' ＝ '+(a-b)+' 厘米。长乘宽得到 '+(a*a-b*b)+' 平方厘米。')
  k.label('长 '+(a+b)+' cm',[w*.32,-h*.5-.176,.031],teal)
  k.label('宽 '+(a-b)+' cm',[-w*.5-.176,0,.031],blue)
 }
}
function completequad(k,[a,b],s){
 k.view(-.186,.203,1.018)
 const {side,high,low}=calc.completequad(a,b)
 const unit=2.76/side,dx=high*unit,w=a*unit
 const left=-1.62,bottom=-.928
 const x=left+dx/2,y=bottom+dx/2
 const board=studyPart(k.soft([3.036,3.036,.13],slate,[left+1.38,bottom+1.38,-.113],undefined,.061),'配方拼图底板',
  '背面的色块标出拼接位置。沿一条边先量蓝色的 x，再数橙色的 '+a+' 个单位，总长就是 x＋a。')
 const square=named(k.soft([dx,dx,.188],blue,[x,y,.08]),'x-square',{high})
 const right=k.soft([w,dx,.188],teal,[left+dx+w/2,y,.08])
 const top=k.soft([dx,w,.188],teal,[x,bottom+dx+w/2,.08])
 const gap=named(k.soft([w,w,.188],enamel(k,orange),[left+dx+w/2,bottom+dx+w/2,.08]),'filled-corner',{a})
 // The four seats expose the exact missing square before it drops in.
 for(const [tile,width,height] of [[square,dx,dx],[top,dx,w],[right,w,dx],[gap,w,w]]){
  const seat=k.box([width-.052,height-.052,.034],tile===gap?steel:ink,
   [tile.position.x-board.position.x,tile.position.y-board.position.y,.082],board)
  if(tile===gap)studyPart(seat,'缺角位置','右上方的浅色托座标出缺口。沿两块长方形的短边各量 '+a+' 个单位，就能确定该补多大的正方形。')
  else studyPart(seat,'补角前三块的位置','深色托座对应一块正方形和两块全等的长方形。三块拼片的面积和是 x²＋2ax，也就是 '+b+'。')
 }
 // Matching lengths on the two axes mark x and the a unit intervals.
 // Keep the corner hollow until both sides of the equation gain a².
 const mid=-1.38+dx/2,end=1.38-w/2
 const print=[[mid,mid,dx-.042,dx-.042,blue],[mid,end,dx-.042,w-.042,teal],[end,mid,w-.042,dx-.042,teal]]
 if(s>=2)print.push([end,end,w-.042,w-.042,orange])
 else for(const side of [-1,1]){
  const edge=end+side*(w/2-.038)
  print.push([end,edge,w-.042,.034,orange],[edge,end,.034,w-.11,orange])
 }
 for(const edge of [-1.419,1.419]){
  print.push([mid,edge,dx-.042,.029,sky],[edge,mid,.029,dx-.042,sky])
  for(let j=0;j<a;j++){
   const mark=1.38-unit*(j+.5)
   print.push([mark,edge,unit-.042,.029,orange],[edge,mark,.029,unit-.042,orange])
  }
 }
 k.rearZ=reversePrint(board,.13,print)
 studyPart(square,'平方项拼片','左下角正方形边长为 x，面积为 x²。拼图用正根表示边长，负根要在数轴上找。')
 studyPart(top,'上方一次项拼片','这块长方形横向长 x，竖向宽 a，面积为 ax。它使拼图的总高度增加 '+a+' 个单位。')
 studyPart(right,'右侧一次项拼片','右侧拼片的面积也是 ax。它与上方拼片合起来，正好表示一次项 2ax。')
 studyPart(gap,'补角正方形','缺角的两边都是 '+a+'，补入的面积为 '+a*a+'。等式右边也要加上 '+a*a+'，才能保持两边相等。')
 k.bind(square,1,b===20?4:b+1);k.bind(gap,0,a===3?1:a+1)
 k.bind(top,0,a===3?1:a+1);k.bind(right,0,a===3?1:a+1)
 gap.visible=s>=2
 if(s===2)k.tick(u=>{gap.position.z=.08+.95*(1-ease(u))})
 if(s===0){
  top.position.y+=.088;right.position.x+=.104
  measure(k,[[left,top.position.y,.286],[left+dx,top.position.y,.286]])
  measure(k,[[right.position.x,bottom,.286],[right.position.x,bottom+dx,.286]])
 }
 if(s<2)k.tick(u=>{
  const offset=s===1?1-ease(u):1
  top.position.y=bottom+dx+w/2+.088*offset
  right.position.x=left+dx+w/2+.104*offset
  board.children[1].position.y=top.position.y-board.position.y
  board.children[2].position.x=right.position.x-board.position.x
 })
 k.label('x²',[0,0,.132],blue,square)
 k.label('ax',[0,0,.132],teal,top)
 if(s>=2)k.label('a² = '+a*a,[0,0,.147],orange,gap)
 else k.label('缺角',[left+dx+w*.5,bottom+dx+w*.5,.227],orange)
 if(s===3){
  const factor=.466,x0=1.049,y0=-1.667
  const value=n=>x0+factor*n
  proofDrawing(k,'两根所在数轴','长刻度是零点，向右数值增大，每相邻两条刻度相差一。两个根分别落在零点两侧。',()=>{
   k.arrow([value(-9),y0,0],[value(5),y0,0],ink,.019)
   for(let j=-9;j<5;j++)k.box([.014,j===0?.248:.104,.03],ink,[value(j),y0,-.034])
  })
  studyPart(disc(k,.067,.06,purple,[value(-a),y0,.117]),'两根的对称中心',
   '当 x＝−'+a+' 时，括号里的 x＋'+a+' 等于零。两个根离这个中心一样远，中心是它们的中点。')
  k.label('中心 −'+a,[value(-a),y0,.147],purple).rearZ=.087
  for(const [root,color] of [[low,coral],[high,teal]]){
   const cursor=measure(k,[[value(-a),y0,.358],[value(root),y0,.358]],{color})
   // Both readings start at the same centre. Grow the cursors only as their
   // travelling distance leaves room for the two outer rings.
   k.tick(t=>{
    const scale=min(1,t*factor*side/.124)
    cursor.visible=scale>1e-5;cursor.scale.setScalar(max(scale,1e-5))
   })
   studyPart(k.rod([value(-a),y0,.053],[value(root),y0,.053],.034,color),'开方得到的距离',
    '从中心向左、向右各量出 √'+(b+a*a)+' 个单位。两段长度都等于补好后的大正方形边长。')
   const point=mountedGrip(k,root===low?'negative-root':'positive-root',value(root),y0,.1673,xx=>{
    const candidate=(xx-x0)/factor
    return {1:candidate*candidate+2*a*candidate}
   },color)
   if(root===low)studyPart(point,'负根标记','从中心向左走，得到 x＝−'+a+' − √'+(b+a*a)+'。它满足方程，但不能用作拼片边长。')
   else studyPart(point,'正根标记','从中心向右走，得到 x＝−'+a+'＋√'+(b+a*a)+'。这个数也是左下角正方形的边长。')
   k.label('x '+(fmt(root,2)===root?'= ':'≈ ')+fmt(root,2),[0,0,.079],color,point).rearZ=.087
  }
 }else{
  const left=-2.63,y=-1.647,pitch=5.26/16
  studyPart(k.rod([left,y,.0097],[-left,y,.0097],.029,slate),'等式右边调节尺',
   '沿横尺向右移动，等式右边的 b 增大。只要 a 不变，补入的正方形面积就不变。')
  const marks=[]
  for(let j=0;j<=16;j++){
   const mark=disc(k,.066,.041,j+4===b?gold:steel,[left+j*pitch,y,.0592],undefined,18)
   marks.push(k.bind(mark,1,j+4))
  }
  studyPart(marks,'右边数值刻度','最左边表示 4，最右边表示 20。相邻刻度相差 1。合拢后点一个刻度，就能指定补角前的总面积。')
  const knob=mountedGrip(k,'right-side',left+(b-4)*pitch,y,.16,xx=>({1:4+(xx-left)/pitch}))
  studyPart(knob,'右边数值滑钮','现在 b ＝ '+b+'。左右拖动滑钮，观察补角后大正方形的面积怎样随 b 改变。')
  k.label('b = '+b,[0,0,.08],orange,knob).rearZ=.0797
 }
}
// Diagram pins sit on a flat seat. The ring and the hemispherical button
// both start at its front face, leaving the back clear for the diagram.
function diagramPin(k,x,y,z,color,r=.112,parent,key,project){
 const g=k.group([x,y,z],parent),face=-.035+.195*r
 disc(k,r*1.09,.39*r,ink,[0,0,-.035],g,32)
 k.mesh(new T.TorusGeometry(.86*r,.105*r,8,32),snow,[0,0,face+.105*r],g)
 const dome=new T.SphereGeometry(.7*r,24,10,0,tau,0,PI/2).rotateX(PI/2)
 k.mesh(dome,enamel(k,color,.162),[0,0,face],g)
 if(project){
  g.name=key
  const pad=disc(k,.19,.008,k.basic(blue,0),O,g,28)
  pad.material.visible=false
  project.planeZ=z
  k.dragXY(g,project)
 }
 return g
}
function pointdistance(k,[x,y],s){
 k.view(.103,.164,1.04)
 const {dx,dy,dist}=calc.pointdistance(x,y)
 const unit=.745,X=t=>(t-1)*unit,Y=t=>(t-1)*unit
 const lines=[]
 for(let i=-3;i<=5;i++)lines.push([[X(i),Y(-1.42),-.081],[X(i),Y(3.42),-.081]])
 for(let i=-1;i<=3;i++)lines.push([[X(-3.36),Y(i),-.081],[X(5.36),Y(i),-.081]])
 const board=k.soft([6.775,3.903,.14],pale,[0,0,-.152],undefined,.07)
 studyPart(board,
  '单位方格板','横向和竖向每格都长一个单位。两个方向的长度单位相同，才能直接用格数算斜边长。')
 const grid=studyPart(lattice(k,lines,slate,.88),'坐标格线','横向每跨过一格，横坐标就改变 1。竖向每跨过一格，纵坐标就改变 1。')
 // Press the two axes onto separate shallow levels below the proof tile.
 const horizontal=studyPart(k.arrow([X(-3.4),Y(0),0],[X(5.4),Y(0),0],ink,.024),'横坐标轴',
  '横轴箭头指向右方。沿竖直格线把两点投到横轴上，读出它们的横坐标。')
 const vertical=studyPart(k.arrow([X(0),Y(-1.4),0],[X(0),Y(3.4),0],ink,.024),'纵坐标轴',
  '纵轴箭头指向上方。沿水平格线把两点投到纵轴上，读出它们的纵坐标。')
 horizontal.scale.z=.08
 vertical.scale.z=.12
 horizontal.position.z=-.076
 vertical.position.z=-.062
 const A=[X(-2),Y(-1),.025],B=[X(x),Y(y),.025],C=[X(x),Y(-1),.025]
 if(s!==1)measure(k,(s===0?[A,C,B]:s===2?[A,C,B,A]:[A,B]).map(([x,y])=>[x,y,.447]))
 if(s>=1){
  const tile=studyPart(plate(k,[A,C,B],.032,sky,undefined,-.035),'辅助直角三角形',
   '两条直角边分别长 '+dx+' 格和 '+dy+' 格。由勾股定理，斜边 AB 的长度平方是 '+dx+'²＋'+dy+'²。')
  Object.assign(tile.material,{transparent:true,opacity:.44,depthWrite:false})
 }
 const a=k.rod(A,[C[0]-.044,C[1],C[2]],.044,blue)
 const b=k.rod([C[0],C[1]+.044,C[2]],B,.044,teal)
 studyPart(a,'横向路段','从 A 向右走到 B 所在的列，横坐标从 −2 变到 '+x+'，共走 '+dx+' 格。')
 studyPart(b,'竖向路段','从转角向上走到 B，纵坐标从 −1 变到 '+y+'，共走 '+dy+' 格。')
 const corner=studyPart(k.box([.088,.088,.088],ink,C),'转角直角标记','在这里从横向改走竖向。转角处的横坐标和 B 相同，纵坐标和 A 相同。')
 const rightAngle=proofDrawing(k,'垂直符号','两条短线和两段路围出一个小正方形，标出两段路的夹角是 90°。',()=>{
  k.box([.03,.121,.03],ink,[C[0]-.18,C[1]+.1045,C[2]])
  return k.box([.151,.03,.03],ink,[C[0]-.1195,C[1]+.18,C[2]])
 })
 // Flat back print in the same coordinate system. Positive x points to
 // the viewer's left from behind, and each tab represents a grid crossing.
 const back=named(new T.Group(),'distance-rear'),z=-.226
 k.rearZ=z
 const rearGrid=grid.clone()
 rearGrid.position.z=z+.003+.081
 back.add(rearGrid)
 const print=(source,geometry,color,x,y,depth=z,angle=0)=>{
  const mark=k.mesh(geometry,new T.MeshBasicMaterial({color,side:T.BackSide}),[x,y,depth],back)
  mark.rotation.z=angle
  mark.userData.assembly=source.userData.assembly
  return mark
 }
 const shape=pts=>new T.ShapeGeometry(new T.Shape(pts.map(p=>new T.Vector2(...p))))
 const axis=d=>shape([[0,-.015],[d-.146,-.015],[d-.146,-.064],[d,0],[d-.146,.064],[d-.146,.015],[0,.015]])
 print(horizontal,axis(8.8*unit),ink,X(-3.4),Y(0),z+.002)
 print(vertical,axis(4.8*unit),ink,X(0),Y(-1.4),z+.001,PI/2)
 const leg=(count,offset)=>{
  const path=[[0,.039]]
  for(let i=1;i<count;i++){
   const p=i*unit-offset
   path.push([p-.015,.039],[p-.015,.095],[p+.015,.095],[p+.015,.039])
  }
  path.push([count*unit-.044,.039])
  return shape([...path,...path.slice().reverse().map(([x,y])=>[x,-y])])
 }
 print(a,leg(dx,0),blue,A[0],A[1])
 print(b,leg(dy,.044),teal,C[0],C[1]+.044,z,PI/2)
 print(corner,new T.PlaneGeometry(.088,.088),ink,C[0],C[1])
 print(rightAngle,shape([[-.039,.165],[-.165,.165],[-.165,.039],[-.195,.039],[-.195,.195],[-.039,.195]]),ink,C[0],C[1])
 if(s>0){
  const route=studyPart(k.mesh(new T.CylinderGeometry(.049,.049,1,12),orange,O),
   '两点间的直线段','连接 A 和 B 的线段给出最短路程。它的长度是 √'+(dx*dx+dy*dy)+'，比沿格线走的 '+(dx+dy)+' 个单位短。')
  route.rotation.z=Math.atan2(-dx,dy)
  const rearRoute=print(route,new T.PlaneGeometry(.077,1),orange,0,0,z-.001,route.rotation.z)
  k.tick(u=>{
   const fraction=s===1?ease(u):1
   route.visible=fraction>0
   route.scale.y=max(1e-6,unit*dist*fraction)
   route.position.set(mix(A[0],B[0],fraction/2),mix(A[1],B[1],fraction/2),.118)
   rearRoute.visible=route.visible
   rearRoute.scale.y=route.scale.y
   rearRoute.position.set(route.position.x,route.position.y,z-.001)
  })
  if(s>1)k.label('AB '+(Number.isInteger(dist)?'= ':'≈ ')+fmt(dist),[mix(A[0],B[0],.41),mix(A[1],B[1],.41),.202],orange)
 }
 const surface=s?.167:.069
 const startPin=studyPart(diagramPin(k,A[0],A[1],surface+.035+.195*.112,blue),'固定起点','从原点向左两格，再向下一格就到 A。算两个坐标差时，都从这里开始数。')
 k.label('A (−2, −1)',A,blue)
 const marker=diagramPin(k,B[0],B[1],surface+.035+.195*.129,orange,.129,undefined,'distance-point',(xx,yy)=>({0:xx/unit+1,1:yy/unit+1}))
 studyPart(marker,'可移动终点','拖动 B 到另一个格点，比较横向和竖向各改变多少格，再看直线距离怎样变化。')
 const target=new T.CircleGeometry(.123,32)
 print(startPin,target,blue,A[0],A[1],z-.002)
 print(marker,target,orange,B[0],B[1],z-.002)
 k.root.add(back)
 k.label('B ('+x+', '+y+')',[0,0,.063],orange,marker)
 k.label('Δx = '+dx,[0,0,0],blue,a)
 k.label('Δy = '+dy,[0,0,0],teal,b)
}

function binocube(k,[a,b],s){
 k.frameTimes=[s===2||s===3?0:1]
 k.view(.626,.423,.88)
 const unit=2.947/(a+b),half=unit*(a+b)/2
 const groups=[[],[],[],[]],nodes=[],insideDots=[]
 const scaleParts=s===0?k.group():null
 for(let code=0;code<8;code++){
  const bits=[code&1,(code>>1)&1,(code>>2)&1]
  const i=bits.reduce((u,v)=>u+v,0),c=[blue,teal,orange,rose][i]
  const dims=bits.map(bit=>(bit?b:a)*unit)
  const center=bits.map(bit=>(bit?a:-b)*unit/2)
  const block=named(k.group(center),'cuboid-'+code,{bits,dims,volume:dims.reduce((x,y)=>x*y,1)/unit**3})
  block.userData.assembly={name:'拼块'+(code+1)+' · '+['a³','a²b','ab²','b³'][i],note:'沿三个方向的边长依次是 '+bits.map(bit=>bit?b:a).join('、')+'。这块的体积为 '+Math.round(block.userData.volume)+'。'}
  const body=k.soft(dims,enamel(k,c,.11),O,block,.044)
  // Border lines follow the flat of the rounded faces, rather than
  // hovering on the corners of an imaginary sharp-edged box.
  const borders=[],ticks=[]
  for(let axis=0;axis<3;axis++){
   const w=(axis+1)%3,h=(axis+2)%3
   const x=dims[w]/2-.055,y=dims[h]/2-.055
   const p=(u,v)=>{
    const a=[0,0,0]
    a[axis]=(bits[axis]?1:-1)*(dims[axis]/2+.001)
    a[w]=u;a[h]=v
    return a
   }
   for(const sign of [-1,1]){
    borders.push([p(-x,y*sign),p(x,y*sign)],[p(x*sign,-y),p(x*sign,y)])
   }
   for(let j=1;j<(bits[w]?b:a);j++){
    const u=j*unit-dims[w]/2
    ticks.push([p(u,-y),p(u,-y+.066)])
   }
  }
  lattice(k,borders,ink,.49,block)
  lattice(k,ticks,snow,.92,block)
  k.bind(body,i%2,i%2?(b===3?1:b+1):(a===5?2:a+1))
  if(i===0||i===3)for(let j=0;j<4;j++){
   const x=dims[0]*(j%2===0?-.324:.324),y=dims[1]*(j<2?-.324:.324)
   const radius=min(.045,dims[0]*.052)
   const dot=disc(k,radius,.022,i===0?sky:gold,[x,y,dims[2]/2+.011],block,16)
   if(!i){
    dot.visible=false
    insideDots.push(dot)
    disc(k,radius,.022,sky,[x,y,-dims[2]/2-.011],block,16)
   }
  }
  groups[i].push(block);nodes.push({block,body,center,bits,i})
 }
 const label=(i,str)=>{
  const item=groups[i].at(-1)
  k.label(str,[0,0,item.userData.dims[2]*.5+.075],[blue,teal,orange,rose][i],item)
 }
 if(s===0){
  const ruler=(lo,hi,c,name,note)=>{
   const g=studyPart(k.group(O,scaleParts),name,note)
   k.rod([lo,-half-.094,half],[hi,-half-.094,half],.036,c,g)
   const sleeve=new T.LatheGeometry([[.036,-.01],[.052,-.01],[.052,.01],[.036,.01],[.036,-.01]]
    .map(p=>new T.Vector2(...p)),12).rotateZ(PI/2)
   for(const x of [lo+.01,hi-.01])k.mesh(sleeve,snow,[x,-half-.094,half],g)
  }
  ruler(-half,a*unit-half,sky,'边长 a 段','从左端量到分界点长为 '+a+'。三个方向都取这段，就得到体积为 a³ 的拼块。')
  ruler(a*unit-half,half,orange,'边长 b 段','剩余一段长为 '+b+'，两段拼成总边长 a＋b。三个方向都取这段就得到 b³。')
  k.label('a = '+a,[-b*unit*.5,-half-.094,half],blue,scaleParts)
  k.label('b = '+b,[a*unit*.5,-half-.094,half],orange,scaleParts)
 }else if(s===1){label(0,'a³ = '+a**3);label(3,'b³ = '+b**3)}
 else if(s===2){label(1,'3 块 a²b');label(2,'3 块 ab²')}
 else{label(0,'a³');label(1,'3a²b');label(2,'3ab²');label(3,'b³')}
 k.tick(u=>{
  const t=s===0?.46*ease(u):s===1?.46+.54*ease(u):s===2?1-.26*sin(PI*u)**2:1-ease(u,.055,.96)
  const shift=.394*t
  // Keep the measured edge intact until the ruler leaves. Start the
  // horizontal separation on the next step from the same four pairs.
  const spread=s===0?0:s===1?.394*ease(u):shift
  if(scaleParts)scaleParts.position.set(0,-shift,shift)
  for(const dot of insideDots){
   const depth=min(.022,shift)
   dot.visible=depth>1e-5
   dot.scale.y=depth/.022
   dot.position.z=dot.parent.userData.dims[2]/2+depth/2
  }
  for(const {block,body,center,bits,i} of nodes){
   block.position.fromArray(center.map((x,j)=>x+(j?shift:spread)*(2*bits[j]-1)))
   const fade=s===1?(i===1||i===2):s===2?(i===0||i===3):false
   const m=body.material
   m.transparent=fade;m.opacity=fade?.278:1;m.depthWrite=!fade
   if(fade)m.side=T.DoubleSide
  }
 })
}
// Some drawing routines add several siblings and return only the control or
// animation callback. Tag that call's output without moving its pivot or parent.
function studyDrawing(parent,name,note,draw){
 const start=parent.children.length
 const result=draw()
 studyPart(parent.children.slice(start),name,note)
 return result
}
function geosum(k,[q,n],s){
 k.view(.182,.172,1.06)
 const {sum,residue}=calc.geosum(q,n)
 const w=6.227/(1+q*sum),x0=-3.1135
 const rear=-.2005,band=new T.PlaneGeometry(1,1)
 k.rearZ=rear
 let lower
 for(const row of [0,1]){
  const base=k.group([x0,row?-.279:.789,0])
  const length=w*(row?q*sum:sum)
  if(!s&&!row||s===3&&!row)measure(k,[[0,0,.266],[length,0,.266]],{parent:base})
  if(s===2)measure(k,[[row?0:w,0,.266],[row?length-w*residue:length,0,.266]],{parent:base})
  const tray=k.group(undefined,base)
  k.soft([length+.054,.733,.161],ink,[length/2,0,-.119],tray,.021)
  studyPart(k.soft([length-.156,.166,.047],slate,[length/2,0,-.223],tray,.021),
   '背面加固条','翻到背面可以看到加固条。下排平移时，它和底托、色条一起移动，各段长度保持不变。')
  studyPart([.172,length-.172].map(x=>disc(k,.046,.014,steel,[x,0,-.2535],tray,16)),
   '底托固定扣','两枚扣子固定在加固条两端。比较长度时应看正面色条的首尾，扣子之间的距离较短。')
  studyPart(tray,row?'缩放排底托':'原数列底托',
   row?'下排各项都缩为原来的 q 倍，整排长度也从 Sₙ 变成 qSₙ。':'把前 n 项从左到右首尾相接，色条的总长就表示部分和 Sₙ。')
  let end=0
  const segments=[]
  for(let j=0;j<n;j++){
   const exponent=j+row,amount=q**exponent,span=w*amount
   const color=exponent===0?blue:exponent===n?orange:shades[(exponent+1)%shades.length]
   const bar=named(k.box([span,.623,.148],enamel(k,color),[end+.5*span,0,.0355],base),'q-'+row+'-'+j,{amount,exponent})
   const term=[bar]
   term.push(k.box([min(.014,.075*span),.623,.026],ink,[end,0,.1225],base))
   if(exponent===0)studyPart(term,'首项 1','从长度 1 起步。两排错开一项后，下排没有与首项相消的色条。')
   else if(exponent===n)studyPart(term,'下排末项 qⁿ','原末项再乘一次 q 得到 qⁿ。它伸出上排右端，相减时要带负号。')
   else if(row)studyPart(term,'下排对应项','下排从 q 开始，向右移动一个首项的长度后，前 n−1 段分别对齐上排的后 n−1 段。')
   else studyPart(term,'上排后续项','从 q 到 qⁿ⁻¹，每一段都等于左邻段长乘公比。点选色条可以改变项数。')
   k.bind(bar,1,n===7?2:n+1)
   segments.push(bar);end+=span
  }
  if(row){
   base.visible=s>0
   const slide=u=>{base.position.x=x0+w*(s===1?ease(u):1)}
   slide(0);k.tick(slide)
   lower=base
  }
  if(s>=2){
   for(let j=0;j<n;j++){
    const seg=segments[j]
    if([0,n].includes(seg.userData.exponent))continue
    seg.material.transparent=true
    k.tick(u=>{seg.material.opacity=1-.74*(s===2?ease(u):1)})
   }
  }
  // The tray carries a scale on either side of its rear stiffener.
  // Keep terms with different cancellation timing in separate batches.
  const terms=new Map()
  for(const bar of segments){
   const {name}=bar.userData.assembly
   if(!terms.has(name))terms.set(name,[])
   terms.get(name).push(bar)
  }
  for(const bars of terms.values()){
   const first=bars[0],paint=new T.MeshBasicMaterial({side:T.BackSide,transparent:first.material.transparent})
   const strip=new T.InstancedMesh(band,paint,2*bars.length)
   const matrix=new T.Matrix4()
   bars.forEach((bar,j)=>{
    matrix.makeScale(bar.geometry.parameters.width,.209,1)
    for(let i=0;i<2;i++){
     strip.setMatrixAt(2*j+i,matrix.setPosition(bar.position.x,i?.207:-.207,rear))
     strip.setColorAt(2*j+i,bar.material.color)
    }
   })
   strip.userData.assembly=tray.userData.assembly
   strip.name='series-rear-'+row
   base.add(strip)
   if(paint.transparent)k.tick(()=>{paint.opacity=first.material.opacity})
  }
 }
 if(s>=2)for(let i=0;i<n;i++){
  const x=x0+w*(1-q**(i+1))/(1-q)
  const width=min(.009,.24*w*q**(i+1))
  studyPart(k.rod([x,.0325,.1225],[x,.4775,.1225],width,slate),'同幂对齐线','对齐线连接两排相同的分界位置，帮助找出上下等长、相减时抵消的各项。')
 }
 const mid=-.988,front=-.022
 studyPart(k.soft([6.457,.32,.136],ink,[0,mid,front-.068],undefined,.018),
  '长度对照尺','在同一幅图里比较色条的相对长度。项数或公比改变时，画面会自动缩放。')
 const ticks=new T.InstancedMesh(new T.BoxGeometry(1,1,.012),k.mat(snow),51)
 const matrix=new T.Matrix4()
 for(let i=0;i<=50;i++){
  const major=i%5===0
  matrix.makeScale(major?.027:.011,major?.226:.099,1).setPosition(x0+6.227*i/50,mid+(major?.026:.0895),front+.006)
  ticks.setMatrixAt(i,matrix)
  ticks.setColorAt(i,new T.Color(i%10===0?gold:major?snow:pale))
 }
 k.root.add(ticks)
 studyPart(ticks,'对照尺刻度','两道相邻长刻线之间有五个小格。读出首项占几格，再比较其他项与首项的长度比。')
 const rearTicks=ticks.clone()
 rearTicks.geometry=band
 rearTicks.material=new T.MeshBasicMaterial({side:T.BackSide})
 rearTicks.position.z=-.136-.006-.001
 k.root.add(rearTicks)
 k.label('首段 1',[x0+w*.38,.789,.164],blue)
 if(s>0)k.label('末段 '+(residue<.001?residue.toExponential(2):fmt(residue,5)),[w*(q*sum-.5*residue),0,.166],orange,lower)
 if(s>1)k.label('重合部分相消',[x0+w*(1+sum)*.5,.27,.16],purple)
 const y=-1.717,z=.16,seat=z-.035-.195*.129
 studyPart(k.soft([3.392,.184,.058],slate,[0,y,seat-.07],undefined,.018),
  '公比调节尺','拖动标记或点选刻度改变 q。首项仍表示 1，后续每段按同一比例缩短。')
 const stops=new T.InstancedMesh(new T.CircleGeometry(.052,24),new T.MeshBasicMaterial({side:T.BackSide}),3)
 for(const value of [.25,.5,.75]){
  const stop=disc(k,.066,.041,value===q?gold:steel,[(value-.5)*6.36,y,seat-.0205],undefined,24)
  studyPart(stop,'公比档位','三个档位从左到右依次取 0.25、0.5 和 0.75。点选一个档位，比较相邻两段的长度。')
  k.bind(stop,0,value)
  const i=4*value-1,r=value===q?1.24:.8
  stops.setMatrixAt(i,matrix.makeScale(r,r,1).setPosition(stop.position.x,y,seat-.1))
  stops.setColorAt(i,stop.material.color)
 }
 const knob=diagramPin(k,(q-.5)*6.36,y,z,teal,.129,undefined,'ratio',x=>({0:.5+x/6.36}))
 studyPart(knob,'公比滑钮','把滑钮移向右侧，公比增大，后一段相对于前一段就更长。')
 stops.userData.assembly=knob.userData.assembly
 k.root.add(stops)
 k.label('q = '+q,[0,0,.08],teal,knob).rearZ=seat-.1
}
function trigsum(k,[a,b],s){
 k.view(.094,.14,1.014)
 const r=1.766,u=a*deg,v=b*deg
 const [ux,uy]=polar(1,u)
 const A=polar(r,u),B=polar(r,u+PI*.5),end=polar(r,u+v,.201)
 const pivot=[ux*r*cos(v),uy*r*cos(v),.201]
 const h=k.group([-.633,-.575,0])
 if(s===0)for(const offset of [0,PI/2])trace(k,t=>polar(r,offset+u*t,.568),{parent:h})
 // Only the upper semicircle is needed for the allowed angles.
 studyPart(arc(k,r,0,PI,slate,O,h,.022),'单位圆上半弧','把半径取作 1。终点在圆弧上，横坐标就是终边方向角的余弦。')
 for(const major of [true,false]){
  const angles=around(37,j=>j).filter(j=>(j%3===0)===major)
  const start=r*(major?1.012:1.033),stop=r*1.068,d=major?.011:.006
  const ticks=new T.InstancedMesh(new T.CylinderGeometry(d,d,stop-start,10),k.mat(major?ink:steel),angles.length)
  angles.forEach((j,i)=>{
   const a=j*5*deg
   ticks.setMatrixAt(i,new T.Matrix4().makeRotationZ(a-PI/2).setPosition(...polar((start+stop)/2,a,.036)))
  })
  h.add(ticks)
  studyPart(ticks,'角度刻度','从水平正向逆时针读角，每个小格是 5°，相邻长刻度之间是 15°。')
 }
 // Flatten the arrow depth so the heads clear their neighbouring layers.
 const flatArrow=(p,q,color,radius,z)=>{
  const arrow=k.arrow(p,q,color,radius,h)
  arrow.scale.z=.4
  arrow.position.z=z
  return arrow
 }
 studyPart(flatArrow([-2.384,0,0],[2.37,0,0],ink,.018,-.102),'原横坐标轴','原横轴向右为正。合角终点向这条轴作垂线，就能读出合角的余弦。')
 studyPart(flatArrow([0,-.55,0],[0,2.311,0],ink,.018,-.054),'原纵坐标轴','原纵轴将平面分成左右两侧。终点在轴上时，合角余弦为 0。')
 const origin=k.box([.068,.068,.0272],ink,[0,0,.106],h)
 origin.rotation.z=u
 studyPart(origin,'基向量原点','两根单位向量从同一个点出发，转动坐标轴时这个点保持不动。')
 studyPart(flatArrow(polar(.034,u),A,blue,.034,.106),'单位向量 u','把水平单位向量逆时针转 α，得到 u＝(cos α，sin α)。')
 studyPart(flatArrow(polar(.034,u+PI/2),B,teal,.034,.106),'单位向量 v','把 u 再逆时针转 90°，得到 v＝(−sin α，cos α)，它的水平分量向左。')
 studyPart(arc(k,.532,0,u,blue,O,h,.027),'初始转角 α','从横轴正向转到 u 的方向，这段弧标出新坐标轴相对原坐标轴的转角。')
 k.label('α = '+a+'°',polar(.722,u/2,.146),blue,h)
 if(s>=1){
  studyPart(arc(k,.779,u,u+v,orange,O,h,.027),'追加转角 β','从 u 的方向再逆时针转 β，终边相对原横轴的方向角就变为 α＋β。')
  k.label('β = '+b+'°',polar(.877,u+v/2,.173),orange,h)
  // Stop the rods at adjacent faces of the right-angle joint.
  const at=(a,b)=>[pivot[0]-ux*a-uy*b,pivot[1]-uy*a+ux*b,pivot[2]]
  const half=.052
  studyPart(k.rod([0,0,.201],at(half,0),half,blue,h),'沿 u 的分量','从原点沿 u 走 cos β 个单位，得到第一段位移 u cos β。')
  studyPart(k.rod(at(0,half),end,half,teal,h),'沿 v 的分量','从直角转折点沿 v 走 sin β 个单位，第二段位移 v sin β 使终点向左偏移。')
  const tracer=studyDrawing(h,'合角终边','从原点指向两段位移合成的终点，转动完成时它与横轴正向成 α＋β 角。',()=>beam(k,.021,orange,h))
  const turn=t=>tracer([0,0,.278],polar(r,u+v*(s===1?ease(t):1),.278))
  turn(0);k.tick(turn)
  const joint=k.box([2*half,2*half,2*half],teal,pivot,h)
  joint.rotation.z=u
  studyPart(joint,'垂直分解点','终点沿 v 的方向投到 u 轴上的垂足，把两段互相垂直的分量接在一起。')
  studyDrawing(h,'分量直角标记','短线与两个分量围成小正方形。即使 α 和 β 改变，这两段位移也始终互相垂直。',()=>{
   k.box([.022,.101,.022],slate,at(.164,.1025),h).rotation.z=u
   k.box([.123,.022,.022],slate,at(.1135,.164),h).rotation.z=u
  })
  // Seat the draggable button on the annular collar.
  const front=.381-.035-.129*.195
  const collar=new T.LatheGeometry([[.066,-.017],[.154,-.017],[.154,0],[.066,0],[.066,-.017]]
   .map(([x,y])=>new T.Vector2(x,y)),36).rotateX(PI/2)
  studyPart(k.mesh(collar,orange,[end[0],end[1],front],h),'合成终点','沿新坐标轴依次走完两段就到达这个点。它到原点的距离始终为 1。')
  named(k.group(end,h),'angle-end',{pivot})
 }
 if(s>=2){
  const y1=-.362,y2=-.636
  // All three projections are fixed vertical dashes of the same gauge.
  const runs=[[pivot[0],pivot[1],y1,blue,12],[pivot[0],y1,y2,slate,3],[end[0],end[1],y2,teal,12]]
  const dots=new T.InstancedMesh(new T.CylinderGeometry(.012,.012,1,12),k.mat('#ffffff'),27)
  const matrix=new T.Matrix4()
  let next=0
  for(const [x,from,to,color,n] of runs){
   const step=(from-to)/n,paint=new T.Color(color)
   matrix.makeScale(-1,-.6*step,1)
   for(let j=0;j<n;j++){
    dots.setMatrixAt(next,matrix.setPosition(x,from-(j+.3)*step,.054))
    dots.setColorAt(next++,paint)
   }
  }
  h.add(dots)
  studyPart(dots,'投影辅助线','把转折点和合成终点竖直引到下方，读出两段位移各自的水平变化。')
  studyPart(k.arrow([0,y1,.214],[pivot[0],y1,.214],blue,.018,h),'向右投影','第一段位移的长度是 cos β，再乘 u 的横坐标，得到正项 cos α cos β。')
  studyPart(k.arrow([pivot[0],y2,.214],[end[0],y2,.214],teal,.018,h),'向左投影','第二段位移向左投影，水平位移为 −sin α sin β，和角公式的减号由此产生。')
  measure(k,[[0,y1,.364],[pivot[0],y1,.364],[pivot[0],y2,.364],[end[0],y2,.364]],{parent:h})
  studyPart(diagramPin(k,end[0],0,.424,coral,.085,h),'合角余弦读数点','两段水平位移带符号相加，得到 cos(α＋β)。点落在原点左侧时余弦为负。')
  k.label('横坐标 '+fmt(cos(u+v),4),[end[0],0,.505],coral,h)
 }
 const o=diagramPin(k,-.633+A[0],-.575+A[1],.384,blue,.129,undefined,'rotate-alpha',(x,y)=>({0:Math.atan2(y+.575,x+.633)/deg}))
 studyPart(o,'初始角调节点','拖动 u 的端点改变 α，观察与它垂直的 v 怎样一起旋转。')
 if(s>0){
  const p=diagramPin(k,-.633+end[0],-.575+end[1],.381,orange,.129,undefined,'rotate-beta',(x,y)=>({1:Math.atan2(y+.575,x+.633)/deg-a}))
  studyPart(p,'追加角调节点','拖动橙色终点调节 β，保持 α 不变，比较两段分量长度的变化。')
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
 const link=[],active=[[],[]]
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++)for(let right=0;right<=1;right++){
  const possible=j+right<=r&&j+right+n-i-1>=r
  const h=possible||!s?active[right]:link
  h.push([pos(i,j),pos(i+1,j+right)])
 }
 // Each branch terminates on the rear shoulder of a counter. Trim
 // adjacent branches short of the hub so they do not cross one another.
 const links=(pairs,radius,color)=>{
  const length=hypot(pitch/2,dy),inset=.042
  const rods=new T.InstancedMesh(new T.CylinderGeometry(radius,radius,length-2*inset,8),
   enamel(k,color),pairs.length)
  const m=new T.Matrix4()
  pairs.forEach(([[x,y],[u,v]],i)=>{
   m.makeRotationZ(Math.atan2(x-u,v-y))
   m.setPosition((x+u)/2,(y+v)/2,-.024-radius)
   rods.setMatrixAt(i,m)
  })
  k.root.add(rods)
  return rods
 }
 if(link.length)studyPart(links(link,.008,slate),'偏离目标的支路','走过这些支路后，向右下的次数已超过目标，或剩下的步数不足以到达目标列。')
 const branches=pairs=>links(pairs,s?.015:.008,s?sky:slate)
 studyPart(branches(active[0]),'向左下选 a','从当前结点向左下走一步，层号加一，列号不变。这一步在括号里取 a。')
 studyPart(branches(active[1]),'向右下选 b','向右下走一步，层号和列号各加一。路径走到第几列，就已经取了几次 b。')
 const base=new T.LatheGeometry([[0,-.103],[rad*.45,-.103],[rad*.45,-.0575],
  [rad,-.0575],[rad,.0575],[0,.0575]].map(p=>new T.Vector2(...p)),24).rotateX(PI/2)
 const face=new T.CylinderGeometry(rad*.86,rad*.896,.043,24).rotateX(PI/2)
 const colors=new Map()
 const list=[]
 for(let i=0;i<=n;i++)for(let j=0;j<=i;j++){
  const point=pos(i,j,.079)
  const count=choose(i,j),goal=i===n&&j===r,feeder=i===n-1&&(j===r-1||j===r)
  const valid=j<=r&&j+n-i>=r
  const c=goal?orange:feeder?teal:valid?blue:steel
  const o=named(k.group(point),'pascal-'+i+'-'+j,{count,row:i,col:j})
  if(goal)studyPart(o,'目标系数','在 '+n+' 个括号中选出 '+r+' 个取 b，共有 '+count+' 种选法，正是这个结点的路径总数。')
  else if(feeder&&j===r-1)studyPart(o,'末步选 b','到这里已选 '+j+' 次 b，最后一步向右下走到目标。这一支贡献 '+count+' 条路径。')
  else if(feeder)studyPart(o,'末步选 a','到这里已选够 '+r+' 次 b，最后一步只能取 a 向左下走，贡献 '+count+' 条路径。')
  else if(i===0)studyPart(o,'第零层起点','还没有做任何选择时，只有一种空的选法。这就是杨辉三角顶端的 1。')
  else if(!valid)studyPart(o,'目标外的系数','这些数也记录了到达各自结点的路径总数，但从这里不能继续走到指定终点。')
  else if(j===0||j===i)studyPart(o,'两侧边界系数','沿同一方向一直走才能到达边界，每个边界结点的路径数都为 1。')
  else studyPart(o,'中间路径数','每个数字都等于左上和右上两个数之和，分别对应最后一步选 b 和选 a。')
  k.mesh(base,ink,O,o)
  if(!colors.has(c))colors.set(c,enamel(k,c))
  k.mesh(face,colors.get(c),[0,0,.079],o)
  numerals(k,String(count),rad*.88,.1015,o,goal||!valid?ink:snow)
  if(i===n&&j>=1&&j<=3)k.bind(o,1,j)
  else if(i>=4&&i!==n)k.bind(o,0,i)
  if(feeder&&s>0)k.label(count+' 条',[0,0,.155],teal,o)
  if(goal){
   studyPart(k.mesh(new T.TorusGeometry(rad+.024,.024,8,24),gold,O,o),'目标结点外圈','金圈标出第 '+n+' 层第 '+r+' 列。到这里的每条路径都选了 '+r+' 次 b。')
   k.label('系数 '+count,[0,0,.166],orange,o)
  }
  list.push({i,o})
 }
 if(s===0||s===3){
  // An open cursor leaves even the two-digit counters readable.
  const route=k.mesh(new T.TorusGeometry(rad*.925,rad*.055,8,40),gold,pos(0,0,.218))
  studyPart(route,'选取顺序示例',s===0?'光圈先走完所有右下步，再走左下步。它演示的是先取 b 再取 a 的一种选法。':'光圈先走左下步，再走右下步。调整选取次序不改变 a、b 各自出现的次数。')
  k.tick(t=>{
   const column=i=>s===0?min(i,r):max(0,i-(n-r))
   const v=t*n,i=min(n-1,Math.floor(v)),a=column(i),b=column(i+1)
   route.position.fromArray(pos(v,mix(a,b,v-i),.218))
  })
 }
 if(s===1)for(const j of [r-1,r]){
  // Travel from rim to rim so the two incoming markers never merge.
  const from=pos(n-1,j,.271),to=pos(n,r,.271),trim=rad/hypot(pitch/2,dy)
  const at=t=>from.map((v,i)=>mix(v,to[i],t))
  measure(k,[at(trim),at(1-trim)],{radius:.043})
 }
 if(s===2)k.tick(t=>list.forEach(({i,o})=>{const z=1+.125*max(0,1-abs(t*n-i));o.scale.set(z,z,1)}))
 k.label('第 0 层',pos(0,0,.22),blue)
}
// Flush-mounted controls need a shallow lens, since a full sphere would
// protrude through the back of the disk into the parts supporting it.
function seatedStud(control){
 const [base,bezel,lens]=control.children
 const face=base.position.z+base.geometry.parameters.height/2
 const {radius}=lens.geometry.parameters
 const angle=Math.acos((face-lens.position.z)/radius)
 lens.geometry=new T.SphereGeometry(radius,32,16,0,tau,0,angle).rotateX(PI/2)
 bezel.position.z=face+bezel.geometry.parameters.tube
 return control
}
function focalparabola(k,[p,x],s){
 k.view(-.139,.116,1.011)
 const {height:y,distance:d}=calc.focalparabola(p,x)
 const xmax=4.13,ymax=max(p,xmax**2/(4*p)),scale=min(.799,3.67/(ymax+p))
 const mid=(ymax-p)/2
 const pos=(x,y,z=0)=>[x*scale,(y-mid)*scale,z]
 const F=pos(0,p,.197),P=pos(x,y,.197),H=pos(x,-p,.197)
 if(s<3){
  const above=([x,y])=>[x,y,.517]
  measure(k,[P,H].map(above),{color:teal})
  if(s>0)measure(k,[P,F].map(above),{color:orange})
 }
 const lines=[]
 for(let i=-4;i<=4;i++)lines.push([pos(i,-p,-.12),pos(i,ymax,-.12)])
 for(let i=-p;i<=ymax;i++)lines.push([pos(-xmax,i,-.12),pos(xmax,i,-.12)])
 studyPart(lattice(k,lines,steel,.626),'等距坐标网格','横纵两轴使用相同的单位长度，可按格数比较动点到焦点的水平差和竖直差。')
 studyPart(k.rod(pos(-xmax,0,-.04),pos(xmax,0,-.04),.011,slate),'顶点水平轴','顶点在原点，动点离这条水平轴的高度为 y，离下方准线还要再加 p。')
 studyPart(k.rod(pos(0,-p,-.04),pos(0,ymax,-.04),.011,slate),'抛物线对称轴','焦点和顶点都在纵轴上。把横坐标变为相反数，只会把动点换到轴的另一侧。')
 studyPart(k.rod(pos(-xmax,-p,.086),pos(xmax,-p,.086),.045,purple),'准线','水平直线 y＝−p 位于顶点下方，与焦点的距离为 2p。图中只画出其中一段。')
 const points=around(97,i=>{const q=i/12-4;return pos(q,q*q/(4*p),.062)})
 studyPart(track(k,points,blue,.036),'等距点轨迹','曲线上每一点到焦点与准线的距离相等。消去距离公式中的平方根，得到 x²＝4py。')
 const a=named(k.rod(F,P,.042,orange),'to-focus',{F,P})
 const b=named(k.rod(P,H,.042,teal),'to-line',{P,H})
 studyPart(a,'到焦点的线段','连接动点 P 和焦点 F，横纵坐标差分别为 x 和 y−p，所以 PF²＝x²＋(y−p)²。')
 studyPart(b,'到准线的线段','从 P 竖直落到 H 得到最短距离。两点横坐标相同，PH＝y−(−p)＝y＋p。')
 // Both studs seat on the front of the equal-length links. Offset the
 // centre of each control by the backing disk's own depth.
 const face=P[2]+a.geometry.parameters.radiusTop,seat=r=>face+.035+.39*r/2
 const focus=seatedStud(cap(k,F[0],F[1],seat(.11),orange,.11))
 studyPart(focus,'焦点 F','焦点位于 (0，p)。点选它改变 p，准线也会相应移动，顶点始终在两者正中。')
 k.bind(focus,0,p===3?1:p+1)
 const marker=seatedStud(handle(k,'parabola-point',P[0],P[1],seat(.129),x=>({1:x/scale}),blue))
 studyPart(marker,'抛物线上的点','拖动 P 改变横坐标 x，纵坐标随 x²/(4p) 改变。两段距离同步变化且保持相等。')
 studyDrawing(k.root,'垂足直角标记','PH 与准线在 H 处成直角。若斜着连到准线的其他点，所得线段会更长。',()=>{
  // Turn the square inward so that it fits even at x = ±4.
  const [hx,hy]=H,side=x>0?-1:1,end=hx+side*.157
  disc(k,.064,.018,ink,[hx,hy,face+.009])
  disc(k,.037,.013,snow,[hx,hy,face+.0245])
  const square=new T.Shape().moveTo(0,.144).lineTo(side*.144,.144)
   .lineTo(side*.144,-.013).lineTo(side*.17,-.013).lineTo(side*.17,.17).lineTo(0,.17).closePath()
  k.mesh(new T.ExtrudeGeometry(square,{depth:.026,bevelEnabled:false}),ink,[hx,hy,face])
  k.rod([end,hy,.086+.045],[end,hy,face],.013,ink)
 })
 k.label('F (0, '+p+')',F,orange)
 k.label('y = −'+p,pos(-3.43,-p,.12),purple)
 k.label('P ('+x+', '+(y===fmt(y)?'':'≈')+fmt(y)+')',[0,0,.08],blue,marker)
 if(s>0)k.label('PF = PH '+(fmt(d)===d?'= ':'≈ ')+fmt(d),[0,0,.016],teal,b)
 if(s===3){
  const trail=cap(k,...pos(-4,4/p,.468),sky,.078)
  studyPart(trail,'轨迹演示点','浅蓝色点从左向右扫过曲线，在顶点高度最低，经过互为相反数的横坐标时等高。')
  k.tick(t=>{const xx=-4+8*t;trail.position.fromArray(pos(xx,xx*xx/(4*p),.468))})
 }
}

function riemannpair(k,[L,n],s){
 k.view(.161,.212,1.023)
 const {dx,lower,upper}=calc.riemannpair(L,n)
 const w=2.867,h=2.73,base=-1.112
 const stud=new T.CylinderGeometry(.0425,.0425,.035,16).rotateX(PI/2)
 const bezel=new T.TorusGeometry(.0335,.004,6,18)
 const tip=new T.SphereGeometry(.027,12,8)
 const studPaint=k.mat(ink),bezelPaint=k.mat(snow)
 const curve=new T.CatmullRomCurve3(around(64,i=>new T.Vector3(w*i/63,h*(i/63)**2,.282)))
 const graph=new T.TubeGeometry(curve,128,.027,9,false)
 // Section in (depth, height). Keep the rectangles on y=0 while leaving
 // room below the origin for the curve, sampling studs and moving cursor.
 const bed=new T.Shape().moveTo(-.781,-.107)
  .quadraticCurveTo(-.781,-.156,-.732,-.156).lineTo(.659,-.156)
  .quadraticCurveTo(.678,-.156,.678,-.137).lineTo(.678,-.042)
 const railZ=.655,railR=.033
 // The lower facets of the 12-sided baseline rod rest in this seat.
 for(let j=2;j<=5;j++){
  const a=tau*j/12
  bed.lineTo(railZ+railR*cos(a),-railR*sin(a))
 }
 bed.lineTo(.62,-.013).lineTo(.582,-.013)
  .quadraticCurveTo(.554,-.013,.554,-.041).lineTo(.554,-.098)
  .quadraticCurveTo(.554,-.111,.541,-.111).lineTo(.253,-.111)
  .quadraticCurveTo(.239,-.111,.239,-.097).lineTo(.239,-.015)
  .quadraticCurveTo(.239,0,.224,0).lineTo(-.732,0)
  .quadraticCurveTo(-.781,0,-.781,-.049).closePath()
 const deck=new T.ExtrudeGeometry(bed,{depth:w+.32,curveSegments:6,bevelEnabled:false})
 deck.translate(.079,.078,-(w+.32)/2).rotateY(-PI/2)
 for(let row=0;row<=1;row++){
  const g=k.group([row?.409:-3.261,base,0]),c=row?orange:teal
  const support=k.group(undefined,g)
  k.mesh(deck,ink,[w*.5,-.078,-.079],support)
  for(const x of [0,w])k.rod([x,0,-.495],[x,h,-.495],.028,slate,support)
  k.rod([0,h,-.495],[w,h,-.495],.028,slate,support)
  studyPart(support,'上下和对照底座','两幅图按同样的比例并排展示，比较的是矩形正面的面积，底座的厚度不参与计算。')
  const interval=k.group(undefined,g)
  k.rod([0,0,railZ],[w,0,railZ],railR,c,interval)
  lattice(k,around(n+1,i=>[[w*i/n,-.112,.679],[w*i/n,-.043,.679]]),snow,1,interval)
  studyPart(interval,'积分区间','两条基线都表示从 0 到 L 的区间。把它等分成 n 段，每块矩形宽度就是 L/n。')
  const lines=[]
  for(let i=0;i<=n;i++)lines.push([[w*i/n,0,-.47],[w*i/n,h,-.47]])
  for(let j=1;j<=4;j++)lines.push([[0,j*h/4,-.47],[w,j*h/4,-.47]])
  studyPart(lattice(k,lines,steel,.635,g),'等分网格','竖线对齐各个分点，横线按相同的高度间距排列。对照两图可以检查取样点的高度差。')
  const step=w/n,paint=enamel(k,row?gold:teal,.162)
  const coats=[enamel(k,c),enamel(k,row?gold:sky)]
  // Sampling points stay on the curve while the rectangles grow.
  // Batch only the fixed hardware on each side, keeping each panel pickable.
  const spot=k.group()
  const markers=[new T.InstancedMesh(stud,studPaint,n),new T.InstancedMesh(bezel,bezelPaint,n),new T.InstancedMesh(tip,paint,n)]
  const position=new T.Matrix4()
  spot.add(...markers)
  if(row)studyPart(spot,'右端采样点','依次选取 Δx、2Δx 直到 L 处的函数值，包含最右端的高度 L²。')
  else studyPart(spot,'左端采样点','从原点开始取样，最后一点在 L−Δx 处。内部采样点在右图中也各出现一次。')
  for(let i=0;i<n;i++){
   const y=h*((i+row)/n)**2
   if(y>0){
    const panel=named(k.box([step,y,.538],coats[i%2],[step*(i+.5),y*.5,-.059],g),'rectangle-'+row+'-'+i,{y,dx,height:((i+row)*dx)**2})
    k.bind(panel,1,n===16?2:n+2)
    if(s===0)k.tick(t=>{
     const u=.041+.959*ease(t,.41*i/n,.584+.41*i/n)
     panel.scale.y=u;panel.position.y=y*u*.5
    })
    // Fix the upper edge to the growing rectangle, not its final height.
    const stripe=min(.024,.36*y)
    const edge=k.box([step,stripe,.01],ink,[0,(y-stripe)/2,.274],panel)
    if(row)studyPart([panel,edge],'右端上和矩形','每段取右端的函数值作高。由于 x² 在区间上递增，矩形上边不低于相应曲线。')
    else studyPart([panel,edge],'左端下和矩形','每段取左端的函数值作高。矩形上边不高于相应曲线，第一段高度为零，面积也是零。')
   }
   if(i===0)g.add(spot)
   for(const marker of markers)marker.setMatrixAt(i,position.makeTranslation(step*(i+row),y,marker.geometry===stud?.327:.345))
  }
  studyPart(k.mesh(graph,ink,O,g),'被积函数曲线','两图的曲线都是 y＝x²。曲线下的面积 L³/3 夹在两组矩形面积和之间。')
  if(s>0){
   const q=cap(k,0,0,.462,c,.086,g)
   studyPart(q,'同步比较点','两点同步经过相同的横坐标，对照上、下两组矩形的顶边，检查曲线所在的位置。')
   k.tick(t=>q.position.set(t*w,t*t*h,.462))
  }
  const v=row?upper:lower
  k.label((row?'上和 ':'下和 ')+(fmt(v)===v?'= ':'≈ ')+fmt(v),[w*.467,h*.748,.397],c,g)
  k.label('L = '+L,[w,0,.496],ink,g)
 }
 studyDrawing(k.root,'等分段数调节尺','保持 L 不变时，段数 n 加倍，每个小区间的宽度减半，上下和之差 L³/n 也减半。',()=>
  selector(k,{key:'partition',index:1,value:n,lo:2,hi:16,step:2,name:n+' 段',x:-2.235,w:4.47,z:.148,y:-1.736,c:purple}))
}
function arearate(k,[x,h],s){
 k.view(-.119,.141,1.019)
 const {area,increment,rate,derivative}=calc.arearate(x,h)
 const u=1.78,v=.423,left=-3.08,floor=-1.58
 const pos=(x,y,z=.089)=>[left+x*u,floor+y*v,z]
 const grid=[]
 for(let j=0;j<8;j++)grid.push([pos(j*.5,0,-.322),pos(j*.5,8,-.322)])
 for(let j=0;j<=8;j++)grid.push([pos(0,j,-.322),pos(3.5,j,-.322)])
 studyPart(lattice(k,grid,steel,.655),'面积读数网格','相邻竖线横向相差 0.5，相邻横线高度相差 1。用两个方向各自的刻度计算梯形面积。')
 studyPart(k.arrow(pos(-.15,0),pos(3.735,0),ink,.014),'积分变量轴','沿横轴从 0 走到 x，得到原积分区间。再向右走 h，就到达新的上限 x＋h。')
 studyPart(k.arrow(pos(0,-.22,.117),pos(0,8.55,.117),ink,.014),'函数高度轴','纵坐标表示被积函数的高度。原点正上方高度为 1 的位置就是直线的截距点。')
 const A=pos(x,derivative,.213),B=pos(x+h,derivative+2*h,.213)
 if(s===0)measure(k,[pos(0,0,.556),pos(x,0,.556),pos(x,derivative,.556),pos(0,1,.556),pos(0,0,.556)])
 if(s===1)measure(k,[pos(x,0,.556),pos(x+h,0,.556),pos(x+h,derivative+2*h,.556),pos(x,derivative,.556),pos(x,0,.556)])
 if(s===3)measure(k,[pos(x,0,.556),pos(x,derivative,.556)])
 const blueArea=named(plate(k,[pos(0,0),pos(x,0),A,pos(0,1)],.148,blue),'area-zero-x',{area})
 studyPart(blueArea,'原面积','蓝色梯形的宽是 x，左右两端的高度分别为 1 和 2x＋1。原面积 A(x)＝x²＋x。')
 const topRight=pos(x+h,rate)
 const middle=pos(x+h*.5,rate)
 const cut=s>=2?[topRight,middle,A]:[B,A]
 const block=named(plate(k,[pos(x,0),pos(x+h,0),...cut],.148,orange),'area-addition',{increment})
 studyPart(block,s>=2?'增量面积主体':'增量面积',s>=2?
  '从新增梯形的右上角切下一小块，留下的橙色部分与转移后的三角形合成等面积矩形。':
  '上限从 x 增至 x＋h，新增梯形的宽为 h，两端高度之差为 2h，面积为 h(2x＋1＋h)。')
 if(s===0){block.material.transparent=true;block.material.opacity=.149}
 // Stack crossing rods on their tangent planes. Keep the sides of the
 // comparison frame narrower than the two heights visible behind them.
 studyPart(k.rod(pos(0,1,.164),pos(3.5,8,.164),.033,ink),'被积函数直线','直线 f(t)＝2t＋1 的斜率为 2，横坐标增加 h 时，高度增加 2h。')
 studyPart(k.rod(pos(x,0,A[2]),A,.016,snow),'左端高度','新增区间左端高为 f(x)。当 h 趋近零时，面积增量除以 h 的结果趋近这一高度。')
 studyPart(k.rod(pos(x+h,0,B[2]),B,.016,coral),'右端高度','在新上限处，直线的高度为 f(x＋h)，比新增区间的平均高度大 h。')
 const size=s<2?1:min(1,4*h),seat=.035+.129*.39/2
 const marker=seatedStud(handle(k,'upper-bound',A[0],A[1],(s<2?.229:.301)+size*seat,m=>({0:(m-left)/u}),teal))
 marker.scale.setScalar(size)
 marker.children[3].scale.setScalar(1/size) // keep the full drag target
 const endpoint=seatedStud(handle(k,'extra-width',left+(x+h)*u,floor,(s<2?.229:.283)+seat,m=>({1:(m-left)/u-x}),orange))
 studyPart(marker,'积分上限','拖动直线上的点改变 x，同时比较蓝色区域面积和直线在 x 处的高度。')
 studyPart(endpoint,'新增宽度','沿横轴拖动右端点调节 h。保持 x 不变，观察新增区间变窄时的平均高度。')
 k.label('x = '+x,[0,0,.093],teal,marker)
 k.label('h = '+h,[0,0,.093],orange,endpoint)
 k.label('A = '+fmt(area),pos(x/2,.49+ .29*x,.157),blue)
 if(s>=2){
  const H=pos(x,rate,.276),T=pos(x+h,rate,.276)
  studyDrawing(k.root,'等面积矩形边界','矩形宽仍为 h，高为新增面积除以 h，恰好等于直线在区间中点的高度。',()=>{
   k.rod(H,T,.025,teal)
   k.rod(pos(x,rate,.24),pos(x,0,.24),.011,teal)
   k.rod(pos(x,0,.267),pos(x+h,0,.267),.016,teal)
   k.rod(pos(x+h,0,.24),pos(x+h,rate,.24),.011,teal)
  })
  studyPart(disc(k,min(.042,h*.24),.014,ink,[middle[0],middle[1],.308],undefined,24),
   '斜边中点','移补三角形绕这个点转半圈。它的横坐标是 x＋h/2，高度正好等于新增区间的平均高度。')
  k.rod([0,0,-seat-.05/size],[0,0,-seat],.012/size,steel,marker)
  k.label('平均高度 '+fmt(rate),T,teal)
  {
   // Turn in the clear channel behind the area plates, in front of
   // the grid. The interval handles and height bars stay on the front.
   const piece=plate(k,[middle,T,B],.148,gold,undefined,0)
   studyPart(piece,'移补三角形','绕原梯形斜边的中点旋转半圈，把右上方多出的面积补到左上方的缺口。旋转前后面积相同。')
   const mover=k.group(pos(x+h*.5,rate,0))
   mover.attach(piece)
   k.tick(t=>{
    const {turn,lift}=lifted(t,.193)
    mover.rotation.z=(s===2?turn:1)*PI
    mover.position.z=s===2?-lift:0
   })
  }
 }else k.label('ΔA = '+fmt(increment),pos(x+h/2,rate/2,.154),orange)
}
function cavsphere(k,[r,f],s){
 k.grounded=true
 k.view(.112,.346,.992)
 const {rho,z,slice}=calc.cavsphere(r,f)
 const a=1.435,u=a/r,base=-.738,h=a*f/100,plane=base+h,dx=1.854
 const segments=160
 const outer=k.mat(blue,.127,.17,.263),inner=k.mat(orange,.194,.123,.346)
 // The coloured faces and both moving points occupy one horizontal plane.
 // At either limit share a single bead between coincident boundaries.
 const revolve=(points,n=segments)=>new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),n)
 const rims=new Map()
 const edge=(x,y,radius,color,width=.02,from=0,to=tau)=>{
  // Share equal profiles, never the complementary half-rims at the limits.
  const key=[radius,width,from,to].join('/')
  if(!rims.has(key)){
   const n=round(8*(to-from)/tau)
   rims.set(key,revolve(around(n+1,i=>{
    const b=mix(from,to,i/n)
    return [radius+width*cos(b),width*sin(b)]
   })))
  }
  return k.mesh(rims.get(key),color,[x,y,0])
 }
 const radial=(x,geometry,color,count,span=tau)=>{
  const array=new T.InstancedMesh(geometry,k.mat(color),count),m=new T.Matrix4()
  for(let i=0;i<count;i++)array.setMatrixAt(i,m.makeRotationY(i*span/count))
  array.position.set(x,base,0)
  k.root.add(array)
  return array
 }
 // Open bases expose the underside of a section. The cross rail holds
 // both centres and the height scale on one common datum.
 const cradle=studyPart(k.group(),'等高对照底座','两侧立体按同一高度放置，取层都从底面开始，底座本身不计入体积。')
 const foot=revolve([[a-.103,-.209],[a+.067,-.209],[a+.082,-.194],[a+.049,-.036],
  [a+.026,-.019],[a-.032,-.019],[a-.103,-.109],[a-.103,-.209]],80)
 const journal=new T.CylinderGeometry(.081,.108,.104,24)
 const cursorShape=new T.SphereGeometry(.062,16,10)
 k.box([2*(dx+a-.082),.064,.126],ink,[0,base-.132,0],cradle)
 k.cyl(.033,.133,.104,slate,[0,base-.052,0],cradle)
 // A coincident radius and axis each occupy half of the same sleeve.
 const halfRod=(x,y,angle,color,horizontal)=>{
  const shape=new T.CylinderGeometry(.022,.022,a,10,1,false,angle,PI)
  const rod=k.mesh(shape,color,[x,y,0])
  if(horizontal)rod.rotation.z=-PI/2
  return rod
 }
 for(const row of [0,1]){
  const x=row?dx:-dx
  k.mesh(foot,ink,[x,base,0],cradle)
  k.box([.126,.058,2*(a-.082)],ink,[x,base-.132,0],cradle)
  k.mesh(journal,steel,[x,base-.052,0],cradle)
  studyPart(edge(x,base,a,teal,.02,f?0:PI),'底面基准圆','两底面半径均为 R。高度 z 为零时，左右截面的面积都等于 πR²。')
  if(!row){
   // Include this exact latitude in the shell, instead of letting the disk
   // end on a chord between two unrelated rings of a sphere mesh.
   const profile=around(25,i=>[a*cos(i*PI/48),a*sin(i*PI/48)])
   profile[24]=[0,a]
   if(f>0&&f<100)profile[round(Math.asin(h/a)*48/PI)]=[rho*u,h]
   const geo=revolve(profile)
   studyPart(k.mesh(geo,outer,[x,base,0]),'半球外表面','球心位于底面中心，球面上的每一点到球心的距离都等于半径 R。')
   const meridian=new T.TorusGeometry(a,.008,5,48,PI)
   studyPart(radial(x,meridian,slate,8,PI),'半球经线','用经过竖轴的平面剖开半球，可见半圆弧。沿弧向上，水平截面的半径逐渐减小。')
   const mat=enamel(k,blue);mat.side=T.DoubleSide
   const cross=named(k.mesh(new T.CircleGeometry(rho*u,segments),mat,[x,plane,0]),'hemisphere-slice',{radius:rho,slice})
   studyPart(cross,'半球截面','高度为 z 的水平截面是半径为 ρ 的圆面。只计算面积 πρ²，图中薄片的厚度不计。')
   cross.rotation.x=-PI/2;cross.visible=f<100
   const outline=f===100?k.ball(.042,sky,[x,plane,0]):edge(x,plane,rho*u,sky,.02,0,f?tau:PI)
   studyPart(outline,'半球截面圆周','圆周是水平面与半球面的交线，抬高截面时它逐渐收缩，到顶端只剩一个点。')
   const radius=f===0?halfRod(x+a/2,base,0,ink,true):f===100?halfRod(x,base+a/2,0,ink,false):
    k.rod([x,base,0],[x+rho*u,plane,0],.018,ink)
   studyPart(radius,'球半径 R','从球心连到截面边缘，线段的长度始终是 R。它的水平和竖直分量分别为 ρ 和 z。')
   if(f<100)studyPart(f===0?halfRod(x+a/2,base,PI,gold,true):
    k.rod([x,plane,0],[x+rho*u,plane,0],.023,gold),'截面半径 ρ','水平半径满足 ρ²＋z²＝R²，据此把圆面面积写成 π(R²−z²)。')
   k.label(f===100?'截面为一点':'ρ '+(fmt(rho)===rho?'= ':'≈ ')+fmt(rho)+' cm',[x+rho*u,plane,.066],blue)
  }else{
   studyPart(k.mesh(new T.CylinderGeometry(a,a,a,segments,1,true),outer,[x,base+a/2,0]),'圆柱外壁','圆柱的高和半径都为 R。没挖空时，每个水平截面的面积都是 πR²。')
   studyPart(k.mesh(new T.CylinderGeometry(a,0,a,segments,1,true),inner,[x,base+a/2,0]),'圆锥空腔','圆锥尖端在底面中心，底圆与圆柱顶面重合。计算剩余体积时要扣除锥内空间。')
   studyPart(edge(x,base+a,a,ink,.02,f===100?PI:0),'顶面公共圆周','圆锥底圆与圆柱顶面边界重合。到达高度 R 时，外圆和内圆的面积恰好相抵。')
   const vertical=new T.CylinderGeometry(.007,.007,a,8).translate(a,a/2,0)
   const slope=new T.CylinderGeometry(.01,.01,a*Math.SQRT2,8).rotateZ(-PI/4).translate(a/2,a/2,0)
   studyPart(radial(x,vertical,slate,10),'圆柱母线','这些母线平行于竖轴，说明无论取多高的水平截面，外半径都保持为 R。')
   studyPart(radial(x,slope,orange,10),'圆锥母线','从锥尖连接到底圆周。由相似三角形可知，内半径与高度之比为 R/R＝1。')
   const mat=enamel(k,teal);mat.side=T.DoubleSide
   const face=f?new T.RingGeometry(h,a,segments):new T.CircleGeometry(a,segments)
   const cross=named(k.mesh(face,mat,[x,plane,0]),'cylinder-slice',{innerRadius:z,slice})
   studyPart(cross,'挖空后的截面','外圆面积减去内圆面积，剩下 π(R²−z²)，与同高的半球截面相等。')
   cross.rotation.x=-PI/2;cross.visible=f<100
   const bore=f?[edge(x,plane,h,orange,.02,f===100?PI/2:0,f===100?PI:tau),
    k.rod([x,plane,0],[x+h,plane,0],.014,orange)]:k.ball(.036,orange,[x,plane,0])
   studyPart(bore,'圆锥截面内缘','橙色半径随截面高度 z 同步增长，围出的面积 πz² 正是这一层要扣掉的部分。')
   studyPart(edge(x,plane,a,sky,.02,0,f===100?PI/2:f?tau:PI),'圆柱截面外缘','外缘半径始终等于 R。内缘逐渐逼近外缘，圆环面积随高度增加而减小。')
   k.label(f===100?'截面积为零':'内半径 '+fmt(z)+' cm',[x+z*u,plane+.038,.03],orange)
  }
  const axis=!row&&f===100?halfRod(x,base+a/2,PI,slate,false):k.rod([x,base,0],[x,base+a,0],.019,ink)
  studyPart(axis,'截面中心轴','两根竖轴都从底面中心出发，高度为 R。轴与水平截面相交处就是各自的圆心。')
  if(s===1&&!row)measure(k,[[x,base,0],[x+rho*u,plane,0],[x,plane,0]])
  if(s===2&&row)trace(k,t=>[x+a*cos(tau*t),plane,a*sin(tau*t)])
  if(s===0||s===3){
   const cursor=k.mesh(cursorShape,gold,[x+(row?a:rho*u),plane,0])
   studyPart(cursor,'截面边缘示踪点',f===100?'左侧截面缩成顶点，右侧内外圆重合。右点仍沿圆周移动，但圆环面积已为零。':'左点沿半球截面边缘移动，右点沿圆柱外缘移动。两点等高，运动半径可以不同。')
   k.tick(t=>{const p=tau*t;cursor.position.set(x+(row?a:rho*u)*cos(p),plane,(row?a:rho*u)*sin(p))})
  }
 }
 // The crossbars sit on a flat rail. Leave both ends visible past the
 // handle and land its pin on the selected division, even at zero.
 const front=.046,bar=.012
 studyPart(k.box([.068,a,2*front],slate,[0,base+a/2,0]),'截面高度尺','从两底面所在的平面量到顶部，整段高度为 R。两侧始终取相同的截面高度 z。')
 const ticks=new T.InstancedMesh(new T.BoxGeometry(.352,.024,bar),k.mat(ink),11)
 const shift=new T.Matrix4()
 for(let j=0;j<=10;j++)ticks.setMatrixAt(j,shift.makeTranslation(0,base+j*a/10,front+bar/2))
 k.root.add(ticks)
 studyPart(ticks,'高度等分刻度','从底到顶分成十格，每升高一格，截面相对高度就增加 10 个百分点。')
 const control=seatedStud(handle(k,'section-height',0,plane,.251,(_,yy)=>({1:100*(yy-base)/a})))
 const back=control.children[0]
 k.rod([0,0,front+bar-control.position.z],[0,0,back.position.z-back.geometry.parameters.height/2],.011,steel,control)
 studyPart(control,'截面高度','上下拖动标记，改变两侧截面的高度 z。对照圆面和圆环面积如何一起趋于零。')
 k.label('z = '+fmt(z)+' cm',[0,0,.072],orange,control)
 k.label('两边各 '+fmt(r*r-z*z)+'π cm²',[0,base-1.18,.156],teal)
}
function taylorcos(k,[x,d],s){
 k.view(.106,.175,1.002)
 const X=t=>t*1.505,Y=t=>t*1.336+.259
 const point=(x,y,z=-.026)=>[X(x),Y(y),z]
 const lines=[]
 for(let j=-4;j<=4;j++)lines.push([point(j*.5,-1.12,-.093),point(j*.5,1.17,-.093)])
 for(let j=-2;j<=2;j++)lines.push([point(-2.13,j*.5,-.093),point(2.13,j*.5,-.093)])
 studyPart(lattice(k,lines,steel,.86),'函数比较网格','沿同一条竖线比较两个函数值。网格横向每格为 0.5 弧度，纵向每格为 0.5。')
 studyPart(k.arrow(point(-2.235,0,-.066),point(2.308,0,-.066),ink,.02),'弧度横轴','展开点在横坐标 0 处。横坐标 x 用弧度表示，代入多项式之前不需要换成角度。')
 studyPart(k.arrow(point(0,-1.19),point(0,1.357),ink,.02),'函数值纵轴','余弦和各次近似多项式都在 x＝0 处取值 1，因此都经过纵轴上的同一点。')
 for(const t of [-2,-1,1,2])studyPart(k.rod(point(t,-.045,-.029),point(t,.045,-.029),.017,ink),'整弧度刻度','左右刻度对应 ±1 和 ±2 弧度。取互为相反数的横坐标，比较两侧对称的函数值。')
 // Sample by x, not arc length, so all three tubes have a complete
 // cross-section at every quarter-radian stop of the sampler.
 const trace=(fn,c,z,r)=>{
  const path=new T.Curve()
  path.getUtoTmapping=t=>t
  path.getPoint=(t,p=new T.Vector3())=>{
   const u=4*t-2
   return p.set(X(u),Y(fn(u)),z)
  }
  const line=k.mesh(new T.TubeGeometry(path,256,r,8,false),c)
  const tip=new T.SphereGeometry(r,12,8)
  for(const t of [0,1])k.mesh(tip,c,path.getPoint(t),line)
  return line
 }
 const {value,actual,error}=taylorAt(x,d)
 studyPart(trace(cos,blue,.153,.041),'余弦曲线','蓝线给出 cos x 的函数值。调节多项式次数时，作为比较基准的余弦曲线保持不变。')
 if(s===0)studyPart(k.rod(point(-1.4,1,.083),point(1.4,1,.083),.022,teal),'展开点切线','在 0 处余弦值为 1，导数为 0，因此过展开点的切线是水平直线 y＝1。')
 if(s>0&&d>2)studyPart(trace(t=>taylorAt(t,d-2).value,steel,.031,.014),'前一次近似曲线','浅色曲线是 '+(d-2)+' 次多项式。与当前曲线相比，它少了最高的 '+d+' 次项。')
 studyPart(trace(t=>taylorAt(t,d).value,orange,.223,.021),'余弦近似多项式','橙线表示在 0 处展开到 '+d+' 次的多项式。余弦在 0 处各奇数阶导数为零，所以只出现偶次幂。')
 studyDrawing(k.root,'多项式取值线','从横轴沿同一横坐标找到橙线。交点在横轴下方时，多项式的函数值为负。',()=>
  dash(k,point(x,0,.263),point(x,value,.263),slate,undefined,8,.01))
 const span=abs(Y(actual)-Y(value))
 const delta=k.rod(point(x,actual,.312),point(x,value,.312),min(.032,.0015+.32*span),coral)
 studyPart(delta,'实际误差线段','两条曲线在同一横坐标处的高度差取绝对值，得到实际误差。它与余项给出的上界要分开读。')
 const measured=seatedStud(handle(k,'cosine-sample',X(x),Y(actual),.416,xx=>({0:xx/1.505}),blue))
 studyPart(measured,'余弦采样点','沿蓝线拖动采样点，在指定的 x 处读取 cos x，并与同一位置的多项式值比较。')
 k.label('cos x '+(x===0?'= ':'≈ ')+fmt(actual,4),[0,0,.104],blue,measured)
 if(s>=2)k.label('误差 '+(error===0?'0':error.toExponential(2)),point(x,value,.359),orange)
 else k.label('P'+d,point(-1.66,taylorAt(-1.66,d).value,.224),orange)
 const cursor=cap(k,...point(-2,taylorAt(-2,d).value,.59),orange,.072)
 studyPart(cursor,'近似曲线示踪点','小点沿橙线从 −2 弧度扫到 2 弧度，帮助检查近似曲线在哪些位置偏离余弦曲线。')
 k.tick(t=>{
  const u=mix(-2,2,t)
  cursor.position.fromArray(point(u,taylorAt(u,d).value,.59))
 })
 const y=-1.728,step=3.34/6,slot=n=>(n-5)*step
 studyPart(k.rod([slot(2),y,.078],[slot(8),y,.078],.029,slate),'多项式次数调节尺','相邻两档的次数相差 2。余弦在 0 处的奇数阶导数都为零，每升一档只增加一个非零项。')
 for(const n of [2,4,6,8]){
  const stop=disc(k,n===d?.166:.066,.041,n===d?gold:steel,[slot(n),y,.1275],undefined,28)
  studyPart(k.bind(stop,1,n),'偶数次档位','四个位置从左到右依次取 2、4、6、8 次。点选档位后，观察橙线怎样靠近蓝线。')
 }
 const knob=seatedStud(handle(k,'degree',slot(d),y,.148+.035+.129*.39/2,xx=>({1:5+xx/step}),purple))
 studyPart(knob,'次数滑块','拖动滑块改变多项式的次数。固定观察点，比较每次多保留一项后实际误差的大小。')
 k.label(d+' 次',[0,0,.08],purple,knob)
}
export const proofsModels={
 commonbase,fracproduct,doubletriangle,trapezoid,rimroll,
 polygonangles,squaregap,completequad,pointdistance,
 binocube,geosum,trigsum,pascalpath,focalparabola,
 riemannpair,arearate,cavsphere,taylorcos
}
