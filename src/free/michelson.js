import * as T from 'three'
import {makeKit} from '../primitives.js'
import {workshop,named,tau} from '../instrument-parts.js'

const wavelengths=[0,450,500,600,650],colors=['#50687c','#648bff','#20efc6','#ffaf32','#ff5443']
const travel=[0,62.5,75,112.5,125,150,162.5,225,250,300,325,450,500,600,750,900,1000,1200,1500]
const amplitudes=['遮挡','半振幅','全振幅']
const round=n=>Math.round(n*1000)/1000
const nm=n=>round(n)+' nm'
const pct=n=>n===null?'—':round(100*n)+'%'
const fringes=n=>n===null?'—':round(n)+' 条'
const slots=[
 {name:'光源 λ',options:['熄灭','蓝光 450 nm','青光 500 nm','橙光 600 nm','红光 650 nm']},
 {name:'动镜位移 d',options:travel.map(nm)},
 {name:'动臂回光',options:amplitudes},
 {name:'定臂回光',options:amplitudes}
]

// Net field amplitudes at the observation port, after both passes.
// https://wp.optics.arizona.edu/visualopticslab/wp-content/uploads/sites/52/2018/04/Section4Notes_2018.pdf#page=4
function intensity(a,b,cycles){
 return (a*a+b*b+2*a*b*Math.cos(tau*cycles))/4
}
export function trace([light,step,moving,fixed],progress=1){
 const lambda=wavelengths[light],d=travel[step]*T.MathUtils.clamp(progress,0,1)
 const a=moving/2,b=fixed/2,opd=2*d
 const N=lambda&&a&&b?opd/lambda:null
 const V=lambda&&(a||b)?2*a*b/(a*a+b*b):null
 const I=lambda?intensity(a,b,N??0):0
 return {lambda,d,a,b,opd,N,V,I}
}
function solve(values){
 const {lambda,d,a,b,opd,N,V,I}=trace(values)
 const readings=[['光程差',nm(opd)],['条纹移动',fringes(N)],['可见度',pct(V)],['中心光强',pct(I)]]
 const result=(headline,detail)=>({headline,detail,readings})
 if(!lambda)return result('光源已熄灭','选择波长并打开两臂。光程差由镜位计算，熄灯时没有可观测的条纹。')
 if(!a&&!b)return result('两臂都被遮挡','探测器收不到回光。先打开一臂，记录它单独贡献的光强。')
 if(!a||!b)return result('只有'+(a?'动臂':'定臂')+'回光','光屏亮度均匀，中心光强恒为 '+pct(I)+'。打开另一臂，观察亮度是否随镜位变化。')
 const peak=Number.isInteger(N),valley=Number.isInteger(N-.5)
 const headline=peak?'终点中心最亮':valley?I?'终点中心最暗，仍有余光':'终点中心完全相消':'终点中心介于明暗之间'
 const phase=N===.5?'π':N?round(2*N)+'π':'0'
 return result(headline,'动镜外移 '+nm(d)+'，往返光程差增加 '+nm(opd)+'，累积相位差为 '+phase+' rad。'+
  (a===b?'两束回光等强，暗纹处光强为零。':'两束回光振幅不等，暗纹处还剩 '+pct(intensity(a,b,.5))+'。'))
}
export const lab={
 title:'迈克耳孙干涉仪',
 intro:'拖动目标滑块，或点选光源、动镜和两臂的挡片。观察右侧光屏有几条亮纹移过中心，再试试让动镜只走半个波长。下方四项读数均为终点值。',
 rule:'从光屏中心同相的零位出发，动镜沿光轴外移 d。光往返一次，中心光程差增加 2d，条纹移动 N = 2d / λ 条，小数表示未满一条的进度。相位差 φ = 2πN。两臂回到观察端的相对振幅为 a、b，中心相对光强 I = (a² + b² + 2ab cos φ) / 4，以两臂全开同相为 100%。可见度 V = (最大光强 − 最小光强) / (最大光强 + 最小光强) = 2ab / (a² + b²)。',
 limit:'单色相干光在空气中传播，分光比 1∶1，已补偿固定相位差。回光设置指往返后的振幅。两束回光有微小夹角，形成直条纹，计算中心光程差时忽略角度修正。镜位移和条纹间距放大显示，光路只示意方向。右侧曲线横轴从零到目标位移，纵轴为中心光强 0% 至 100%。无光时仍按镜位给出几何光程差。读数最多保留三位小数。',
 source:['OpenStax《大学物理》第三卷 §3.5 · 迈克耳孙干涉仪','https://openstax.org/books/university-physics-volume-3/pages/3-5-the-michelson-interferometer'],
 slots,presets:[
  {name:'数四条亮纹',values:[2,16,2,2]},
  {name:'中心变暗',values:[2,4,2,2]},
  {name:'换成橙光',values:[3,16,2,2]},
  {name:'回光不等强',values:[2,4,1,2]},
  {name:'遮挡动臂',values:[2,16,0,2]}
 ],solve,create
}

const back=-.479
function monitor(parts,values,end,control){
 const {soft,mesh,box,cyl,sleeve,face,basic,ink,steel,marine,gold,shape,pack}=parts
 const panel=control(1,'观察仪',[2.695,0,0])
 soft([2.28,4.245,.415],marine,[0,0,back+.2075],panel,.086)
 soft([2.19,4.15,.064],ink,[0,0,-.032],panel,.032)
 const center=.987,r=.841
 cyl('z',.942,.058,steel,[0,center,.029],panel)
 sleeve('z',r,.921,.046,marine,[0,center,.081],panel)
 const pointer=new T.Shape([new T.Vector2(-.098,0),new T.Vector2(.098,0),new T.Vector2(0,-.133)])
 for(const side of [-1,1]){
  const flag=shape(pointer,.018,gold,[0,center+side*.942,.113],panel,0)
  if(side<0)flag.rotation.z=Math.PI
 }
 // A slight fixed tilt gives a linear transverse path difference.
 // A one-row linear intensity texture keeps the centre on one exact texel.
 // https://lakeslab.ep.wisc.edu/EMA611Michelson.html
 const size=513,data=new Uint8Array(4*size)
 const color=colors[values[0]],surface=basic(color)
 const map=surface.map=new T.DataTexture(data,size,1)
 map.magFilter=map.minFilter=T.LinearFilter
 surface.toneMapped=false
 named(mesh(new T.CircleGeometry(r,96),surface,[0,center,.103],panel),'干涉屏')
 const width=1.8,height=.672,bottom=-1.145,top=bottom+height
 const grid=basic('#294b65'),yellow=basic('#ffdc63')
 for(let i=0;i<=4;i++){
  box([.009,height,.004],grid,[width*(i/4-.5),(bottom+top)/2,.002],panel)
  box([width,.009,.004],grid,[0,bottom+i*height/4,.006],panel)
 }
 if(end.d){
  const path=new T.Curve()
  path.getPointAt=path.getPoint=(p,v=new T.Vector3())=>v.set(width*(p-.5),bottom+height*trace(values,p).I,.024)
  // Both the centreline and its normals are sampled in displacement.
  path.getTangentAt=path.getTangent
  named(mesh(new T.TubeGeometry(path,360,.014,6),basic(end.lambda?color:'#92adbe'),[0,0,0],panel),'中心光强曲线')
 }
 const cursor=named(box([.018,height+.124,.008],yellow,[0,(bottom+top)/2,.052],panel),'位移游标')
 const dot=named(mesh(new T.SphereGeometry(.055,16,10),yellow,[0,0,.111],panel),'中心光强点')
 const labels=face(2,2,()=>{},[0,-1.02,.01],panel,0,0,0,196)
 if(labels)labels.name='实时表计'
 pack(panel)
 let previous
 return t=>{
  if(t.d===previous)return
  previous=t.d
  for(let j=0;j<size;j++){
   const offset=2250*((j+.5)/size-.5) // optical path difference, nm
   const value=t.lambda?intensity(t.a,t.b,(t.opd-offset)/t.lambda):0
   const channel=Math.round(255*value)
   data[4*j]=data[4*j+1]=data[4*j+2]=channel
   data[4*j+3]=255
  }
  map.needsUpdate=true
  cursor.position.x=dot.position.x=width*((end.d?t.d/end.d:0)-.5)
  dot.position.y=bottom+height*t.I
  if(!labels)return
  const texture=labels.material.map,{width:w,height:h}=texture.image
  const ctx=texture.image.getContext('2d')
  ctx.clearRect(0,0,w,h)
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 45px sans-serif'
  ctx.fillStyle='#e9fbff';ctx.fillText('中心 '+pct(t.I),w/2,h*.098,w*.96)
  ctx.fillStyle='#ffda67';ctx.fillText('d  '+nm(t.d),w/2,h*.727,w*.96)
  ctx.fillStyle='#85eee9';ctx.fillText('N  '+fringes(t.N),w/2,h*.898,w*.96)
  texture.needsUpdate=true
 }
}

function controls(parts,values,end,control){
 const {box,soft,cyl,text,group,mat,basic,marine,steel,ink,pack}=parts
 const warm=mat('#e38d2d'),selected=basic('#ffda67')
 function panel(slot,x,y,w,label){
  const g=control(slot,slots[slot].name,[x,y,0])
  soft([w,1.11,.365],marine,[0,0,back+.1825],g,.069)
  soft([w-.08,1.016,.058],ink,[0,0,-.085],g,.029)
  text(label,w-.20,.267,[0,.226,-.052],g)
  return g
 }
 function key(parent,index,x){
  const g=control(parent.userData.slot,parent.name+index,[x,-.19,-.056],parent)
  g.userData.value=index
  return g
 }
 const light=panel(0,-3.002,-1.362,1.573,end.lambda?'λ  '+nm(end.lambda):'熄灭')
 for(let i=1;i<=4;i++){
  const button=key(light,i,(i-2.5)*.347)
  cyl('z',.154,.049,i===values[0]?selected:marine,[0,0,.0245],button,.154,28)
  cyl('z',.115,.061,basic(colors[i]),[0,0,.0795],button,.115,28)
 }
 for(const slot of [2,3]){
  const moving=slot===2
  const p=panel(slot,moving?.28:-3.002,1.359,moving?2.242:1.573,(moving?'动臂 ':'定臂 ')+amplitudes[values[slot]])
  for(let i=0;i<3;i++){
   const button=key(p,i,(i-1)*(moving?.637:.464))
   soft([moving?.549:.398,.365,.096],i===values[slot]?warm:marine,[0,0,.048],button,.043)
   text(['0','½','1'][i],.3,.287,[0,0,.10],button)
  }
 }
 // This slider sets the end point. The gold carriage in the beam path
 // starts at zero for every run, independently of the selected target.
 const drive=panel(1,.28,-1.362,2.242,'目标 '+nm(end.d))
 const track=group([0,-.215,-.056],drive)
 box([1.978,.078,.036],steel,[0,0,.018],track)
 for(let j=0;j<=6;j++)box([.019,.086,.012],selected,[1.732*(j/6-.5),.102,.006],track)
 // A raised grip clears the moving mirror in the overhead view. The shoe
 // stays on the rail and its index reads the graduations at the panel.
 const gripZ=.834,shoeZ=.04
 const stops=travel.map(d=>new T.Vector3(.28+1.732*(d/1500-.5),-1.577,gripZ))
 const handle=control(1,'目标滑块',stops[values[1]])
 handle.userData.slide=true
 box([.184,.174,.06],steel,[0,0,shoeZ-.03-gripZ],handle)
 box([.023,.038,.01],selected,[0,.068,shoeZ+.005-gripZ],handle)
 cyl('z',.047,gripZ-.114-shoeZ,steel,[0,0,(shoeZ-gripZ-.114)/2],handle,.047,16)
 named(soft([.216,.331,.228],warm,[0,0,0],handle,.039),'滑块握把')
 box([.035,.205,.012],selected,[0,0,.12],handle)
 pack(handle);pack(drive)
 return stops
}

const X=-1.53,Z=.22,arm=1.64,gate=.854
// Display units only. The enlarged carriage travel and screw lead share the
// same scale. Neither enters the optical path calculation.
const lead=.042,railX=.569,seatX=.1845,feedY=.097,feedZ=.2075
function assembly(group,name,note){
 group.userData.assembly={name,note}
 return named(group,name)
}
function race(parts,x,z,length,width,depth,bore,m,parent){
 const w=width/2,d=depth/2
 const body=new T.Shape([[-d,-w],[d,-w],[d,w],[-d,w]].map(p=>new T.Vector2(...p)))
 const cut=new T.Path()
 cut.absarc(0,feedY,bore,0,tau,true)
 body.holes.push(cut)
 const seat=parts.shape(body,length,m,[x,0,z],parent,0)
 seat.rotation.y=Math.PI/2
 return seat
}
function thread(parts,holder,nut){
 // Two inclined flanks meet at each crest. The inward facing follower
 // rides half a lead from the screw ridge, clear of the shaft itself.
 const turns=nut?3:26,count=turns*16,positions=[],indices=[]
 const root=nut?.0415:.023,crest=nut?.027:.037
 for(let j=0;j<=count;j++){
  const x=lead*(j/16-turns/2)
  const angle=tau*(x+(nut?0:railX-seatX))/lead+(nut?Math.PI:0)
  const c=Math.cos(angle),s=Math.sin(angle),r=j&&j<count?crest:root
  positions.push(x-.01,root*c,root*s,x,r*c,r*s,x+.01,root*c,root*s)
  if(j)for(let k=j*3-3;k<j*3-1;k++)indices.push(k,k+3,k+1,k+1,k+3,k+4)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex(nut?indices.reverse():indices)
 geometry.computeVertexNormals()
 return parts.mesh(geometry,parts.brass,[0,0,0],holder)
}
function drive(parts,rail,moving,dark){
 const {box,cyl,group,fluted,brass,steel,pack}=parts
 // Both stationary bushes follow the 40 facets of the bored supports.
 // The right flange seats against the handwheel. The opposite collar
 // leaves axial end play. Clear the rotating shaft even between facets.
 const bore=.056,journals=named(group([0,feedY,feedZ],rail),'丝杠支承轴套')
 const journalProfile=[[.026,.568],[bore,.568],[bore,.642],[.076,.642],[.076,.645],
  [.074,.647],[.026,.647],[.02425,.64525],[.02425,.56975],[.026,.568]]
 const bush=new T.LatheGeometry(journalProfile.map(p=>new T.Vector2(...p)),40)
 for(const side of [-1,1]){
  race(parts,side*.605,feedZ,.074,.37,.173,bore,dark,rail)
  parts.mesh(bush,brass,[0,0,0],journals).rotation.z=-side*Math.PI/2
  box([1.32,.064,.039],parts.marine,[0,side*.241,.1405],rail)
 }
 pack(journals)
 const shaft=assembly(group([0,feedY,feedZ],rail),'动镜微调丝杠','手轮带动丝杠转动，滑座沿光轴移动。螺距和行程按演示比例放大。')
 cyl('x',.024,1.296,steel,[-.001,0,0],shaft,.024,24)
 thread(parts,shaft,false)
 cyl('x',.051,.037,brass,[-.6675,0,0],shaft,.051,20)
 fluted('x',.071,.07,steel,[.682,0,0],shaft,16,brass)
 box([.005,.042,.009],dark,[.7195,.03,0],shaft)
 const scale=assembly(group([seatX-railX,-.505,0],rail),'动镜行程尺','大刻度每格对应动镜位移 250 nm，小刻度每格对应 125 nm。下方目标滑块指示终点。')
 box([1.052,.202,.157],dark,[.42,0,.0785],scale)
 for(let i=0;i<=12;i++){
  const h=i%2?.04:.078
  box([i%2?.009:.015,h,.008],i%2?steel:brass,[.07*i,-h/2,.161],scale)
 }
 const pointer=assembly(group([seatX,0,back+.19-Z],moving),'动镜位移指针','指针随滑座从零位前进。指示的是动镜位移，往返光程差的增量是它的两倍。')
 box([.042,.244,.024],parts.gold,[0,-.3175,0],pointer)
 parts.shape(new T.Shape([new T.Vector2(-.055,-.4395),new T.Vector2(0,-.505),new T.Vector2(.055,-.4395)]),
  .024,parts.gold,[0,0,0],pointer,0)
 pack(scale);pack(shaft);pack(rail)
 const nut=assembly(group([seatX,feedY,back+feedZ-Z],moving),'动镜传动螺母','内螺纹与丝杠配合，螺母跟随镜座平移，镜面保持垂直于光轴。')
 const profile=[[.04,-.078],[.058,-.078],[.058,.078],[.04,.078],[.04,-.078]]
 const liner=parts.mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40),brass,[0,0,0],nut)
 liner.rotation.z=-Math.PI/2
 thread(parts,nut,true)
 return shaft
}
function optics(parts,control,values){
 const {soft,group,box,cyl,mat,basic,shape,pack,steel,chrome,marine,ink,brass,white,gold}=parts
 const dark=mat('#122943'),orange=mat('#ed8b2a',1,.32,.3)
 const emitter=control(0,'激光器',[X-1.14,0,Z])
 const light=basic(colors[values[0]])
 soft([.51,.549,.369],marine,[-.622,0,-.5145],emitter,.043)
 soft([.595,.66,.66],white,[-.622,0,0],emitter,.073)
 soft([.387,.165,.034],dark,[-.622,0,.347],emitter,.016)
 box([.288,.068,.011],light,[-.622,0,.3695],emitter)
 const tube=(a,b,r,m)=>cyl('x',r,b-a,m,[(a+b)/2,0,0],emitter,r,36)
 tube(-1.038,-.9195,.316,dark)
 tube(-1.103,-1.038,.293,brass)
 for(let i=0;i<4;i++)tube(-.3245+.045*i,-.3245+.045*(i+1),i%2?.304:.321,i%2?steel:dark)
 tube(-.1445,-.0585,.254,brass)
 tube(-.0585,-.018,.204,marine)
 named(tube(-.018,0,.148,light),'出光面')
 pack(emitter)

 const optic=named(group([X,0,Z]),'分光器')
 soft([.83,.83,.401],marine,[0,0,-.4985],optic,.042)
 for(const x of [-.344,.344])for(const y of [-.344,.344])cyl('z',.039,.037,brass,[x,y,-.2795],optic,.039,16)
 // The reflecting plane x=y sends the +x ray up, and the returning
 // -x ray down. Two triangular prisms meet the sides of the coating.
 const edge=.298,gap=.029,glass=mat('#64cefa',.258,.26,.17)
 const prism=new T.Shape([[-edge,-edge],[edge-gap,-edge],[-edge,edge-gap]].map(([x,y])=>new T.Vector2(-x,y)))
 for(const angle of [0,Math.PI])shape(prism,2*edge,glass,[0,0,0],optic,0).rotation.z=angle
 const splitter=named(box([Math.SQRT2*(2*edge-gap),gap*Math.SQRT2,2*edge],basic('#95f3ff',.86),[0,0,0],optic),'分光膜')
 splitter.rotation.z=Math.PI/4
 pack(optic)

 const eye=named(group([X,-1.372,Z]),'探测器')
 cyl('y',.15,.046,ink,[0,-.023,0],eye,.15,32)
 const guard=[[.15,0],[.15,-.046],[.275,-.046],[.275,-.021],[.256,0],[.15,0]]
 parts.mesh(new T.LatheGeometry(guard.map(p=>new T.Vector2(...p)),32),dark,[0,0,0],eye)
 cyl('y',.326,.073,brass,[0,-.0825,0],eye)
 cyl('y',.353,.077,steel,[0,-.1575,0],eye)
 soft([.893,.453,.76],marine,[0,-.4225,0],eye,.071)
 soft([.698,.33,.319],dark,[0,-.4225,-.5395],eye,.036)
 soft([.65,.272,.046],ink,[0,-.4225,.403],eye,.021)
 parts.text('探测器',.562,.212,[0,-.4225,.43],eye)
 pack(eye)

 const fixed=control(3,'定镜',[X,arm,Z]),moving=control(1,'动镜',[X+arm,0,Z])
 const rail=control(1,'动镜导轨',[X+arm+railX,0,back])
 named(soft([1.425,.703,.121],steel,[0,0,.0605],rail,.042),'导轨台面')
 const shaft=drive(parts,rail,moving,dark)
 for(const mirror of [fixed,moving]){
  const isFixed=mirror===fixed,color=isFixed?marine:orange
  if(isFixed)mirror.rotation.z=Math.PI/2
  const seat=isFixed?box([.156,.391,.294],dark,[seatX,0,-.552],mirror):
   race(parts,seatX,back+feedZ-Z,.156,.391,.173,.058,dark,mirror)
  named(seat,mirror.name+'滑座')
  named(cyl('x',.381,.042,chrome,[.021,0,0],mirror),mirror.name+'反射面')
  cyl('x',.411,.056,gold,[.07,0,0],mirror)
  soft([.173,.86,.81],color,[.1845,0,0],mirror,.041)
  for(const y of [-.306,0,.306]){
   cyl('z',.064,.049,steel,[.1845,y,.4295],mirror,.064,20)
   cyl('z',.031,.008,ink,[.1845,y,.458],mirror,.031,6)
  }
  pack(mirror)
 }
 for(const slot of [2,3]){
  const name=slot===2?'动臂':'定臂'
  const filter=control(slot,name+'挡片',[X+(slot===2?gate:0),slot===3?gate:0,Z])
  if(slot===3)filter.rotation.z=Math.PI/2
  const frame=new T.Shape([[-.309,-.309],[.309,-.309],[.309,.309],[-.309,.309]].map(p=>new T.Vector2(...p)))
  const aperture=new T.Path()
  aperture.absarc(0,0,.188,0,tau,true)
  frame.holes.push(aperture)
  box([.186,.59,.39],marine,[0,0,-.504],filter)
  named(shape(frame,.16,slot===2?orange:marine,[0,0,0],filter,0),name+'通光孔').rotation.y=Math.PI/2
  if(values[slot]<2){
   named(cyl('x',.187,.045,values[slot]?mat('#808eb3',.56):dark,[0,0,0],filter),name+'滤片')
   // Use the same 40 angular divisions as the aperture. Retaining lips
   // meet the two faces of the insert without entering the beam.
   const profile=[[.171,-.024],[.188,-.024],[.188,.024],[.171,.024],[.171,-.024]]
   const ring=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40)
   const cell=assembly(group([0,0,0],filter),name+'滤片压圈','两侧压圈夹住滤片边缘，中间留出通光孔。回光振幅由滤片设置决定。')
   for(const side of [-1,1])parts.mesh(ring,brass,[side*.0465,0,0],cell).rotation.z=-Math.PI/2
   pack(cell)
  }
  const lamp=basic(['#ff6663','#ffd255','#70fddc'][values[slot]])
  for(const y of [-.229,.229])cyl('z',.055,.034,lamp,[0,y,.326],filter,.055,16)
  pack(filter)
 }
 return {moving,shaft}
}

function beams(parts,values,end){
 if(!end.lambda)return ()=>{}
 const {group,mesh,basic}=parts
 const color=colors[values[0]],core=basic(color),halo=basic(color,.15)
 // Identical unlit front and back faces blend in either order.
 halo.forceSinglePass=true
 const outward=new T.Color('#f6ffff'),inward=new T.Color('#ffda66')
 const head=new T.Shape([[-.062,-.068],[.083,0],[-.062,.068]].map(p=>new T.Vector2(...p)))
 const arrow=new T.ExtrudeGeometry(head,{depth:.019,bevelEnabled:false}).translate(0,0,-.0095)
 const tube=new T.CylinderGeometry(1,1,1,20).rotateZ(-Math.PI/2)
 const moves=[],markers=[]
 function ray(name,angle,start,stop,returns=false,extend=false){
  const g=named(group([X,0,Z]),name)
  g.rotation.z=angle
  const beams=[mesh(tube,core,[0,0,0],g),mesh(tube,halo,[0,0,0],g)]
  beams[0].scale.set(1,.030,.030)
  beams[1].scale.set(1,.081,.081)
  const cos=Math.cos(angle),sin=Math.sin(angle)
  function pointer(side){
   // The inner wing clears the .081 halo along the entire stroke.
   const y=side*.163,matrix=new T.Matrix4().makeRotationZ(angle+(side===1?0:Math.PI))
   const index=markers.push(side===1?outward:inward)-1
   return x=>{
    batch.setMatrixAt(index,matrix.setPosition(x*cos-y*sin,x*sin+y*cos,0))
   }
  }
  const forward=pointer(1),backward=returns?pointer(-1):null
  moves.push((time,shift)=>{
   const right=stop+(extend?shift:0),length=right-start
   for(const beam of beams){
    beam.scale.x=length
    beam.position.x=start+length/2
   }
   const a=start===0?.401:start+.171,b=stop===0?-.401:right-.171
   const phase=(.33+time*1.05)%1
   forward(a+(b-a)*phase)
   if(returns)backward(b-(b-a)*phase)
  })
 }
 ray('入射光',0,-1.14,0)
 for(const [name,angle,amplitude] of [['动臂',0,end.a],['定臂',Math.PI/2,end.b]]){
  // Only a clear aperture receives a continuous ray. A blocking filter
  // terminates it at its entrance face, before the mirror.
  ray(name+'入光',angle,0,gate-(amplitude?0:.0225),!!amplitude)
  if(amplitude)ray(name+'镜前光',angle,gate,arm,true,!angle)
 }
 if(end.a||end.b)ray('合束光',-Math.PI/2,0,1.372)
 const batch=named(new T.InstancedMesh(arrow,basic('#ffffff'),markers.length),'光路方向箭头')
 const origin=group([X,0,Z])
 origin.add(batch)
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 markers.forEach((color,i)=>batch.setColorAt(i,color))
 return (time,shift)=>{
  for(const move of moves)move(time,shift)
  batch.instanceMatrix.needsUpdate=true
  batch.computeBoundingSphere()
 }
}

function create(values){
 const end=trace(values),duration=end.d?6:0
 const k=makeKit(),{root}=k
 const parts=workshop(k)
 const {group,soft,mat,marine,ink,rubber}=parts
 const control=(slot,name,p,parent)=>{
  const g=named(group(p,parent),name)
  g.userData.slot=slot
  return g
 }
 const display=monitor(parts,values,end,control)
 const board=group(),navy=mat('#193954',1,.45,.3)
 named(soft([7.98,4.59,.282],navy,[0,0,-.72],board,.114),'底座')
 soft([7.90,4.51,.052],marine,[0,0,-.553],board,.026)
 named(soft([7.78,4.39,.048],ink,[0,0,-.503],board,.024),'光学台')
 for(const x of [-3.226,3.226])soft([.697,.137,1.466],rubber,[x,-2.3635,-.246],board,.056)
 const cover=assembly(group([2.695,0,-.861],board),'观察仪背盖','背盖固定在观察仪背面，保护显示组件。背面的散热筋与台面上的光路分开。')
 soft([2.236,4.058,.064],marine,[0,0,-.032],cover,.032)
 for(const x of [-.981,.981])for(const y of [-1.886,1.886]){
  parts.cyl('z',.056,.018,parts.steel,[x,y,-.073],cover,.056,16)
  parts.cyl('z',.026,.003,ink,[x,y,-.0835],cover,.026,6)
 }
 for(let j=-4;j<=4;j++)parts.box([.066,.91,.045],navy,[j*.183,-1.045,-.0865],cover)
 parts.pack(cover);parts.pack(board)
 const {moving:mirror,shaft}=optics(parts,control,values)
 const stops=controls(parts,values,end,control)
 const shine=beams(parts,values,end)
 function update(time){
  time=T.MathUtils.clamp(time,0,duration)
  const t=trace(values,duration?time/duration:1)
  const shift=.84*t.d/1500
  mirror.position.x=X+arm+shift
  shaft.rotation.x=-tau*shift/lead
  shine(time,shift)
  display(t)
 }
 update(0)
 return {root,update,duration,stops}
}
