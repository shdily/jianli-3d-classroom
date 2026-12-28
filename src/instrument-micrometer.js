import * as T from 'three'
import {workshop,tau,view,val,param,preset,named} from './instrument-parts.js'
import {assemblies} from './instrument-assemblies.js'

const pitch=.5,subdivisions=50

// Unwrap the axial section along a single-start helix. Each flank has its
// own normals. The nut runs half a pitch out of phase with the spindle.
function thread(P,first,last,internal=false){
 const radius=internal?[.227,.165,.165,.227]:[.147,.217,.217,.147]
 const width=internal?[-.302,-.082,.082,.302]:[-.385,-.115,.115,.385]
 const steps=Math.ceil(40*(last-first)),positions=[],uv=[],indices=[]
 const edge=[0,1,1,2,2,3]
 for(let i=0;i<=steps;i++){
  const t=first+(last-first)*i/steps,angle=tau*t
  for(const j of edge){
   const r=radius[j]
   positions.push(P*(t+width[j]+(internal?.5:0)),-r*Math.sin(angle),r*Math.cos(angle))
   uv.push(i/steps,j/3)
  }
  if(i)for(let j=0;j<6;j+=2){
   const a=6*(i-1)+j,b=a+6
   if(internal)indices.push(a,a+1,b,b,a+1,b+1)
   else indices.push(a,b,a+1,b,b+1,a+1)
  }
 }
 // Close both exposed ends, including the faces along the section plane.
 const n=steps*6
 const ends=[0,1,3,0,3,5,n,n+3,n+1,n,n+5,n+3]
 indices.push(...(internal?ends.reverse():ends))
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 return geo
}

// A tilted lock needs a saddle, not a flat washer. Slice the annulus at
// every facet of the 96-sided bearing, as well as both circular outlines.
// Then no triangle on the underside bridges two differently sloped faces.
function lockSeat(lock,axis,radius){
 const inner=.086,outer=.119,step=tau/96
 const slices=new Set()
 for(let i=-24;i<=24;i++){
  const s=Math.sin(i*step)
  for(const r of [inner,outer])slices.add(r*s)
  const z=radius*s-lock.position.z
  if(Math.abs(z)<outer)slices.add(z)
 }
 const rows=[...slices].sort((a,b)=>a-b)
 const tilt=lock.rotation.z,positions=[],uv=[],indices=[]
 const face=(a,b,c,side)=>side>0?indices.push(a,b,c):indices.push(a,c,b)
 for(const side of [-1,1])for(const [i,z] of rows.entries()){
  const worldZ=z+lock.position.z,a=step*Math.floor(Math.asin(worldZ/radius)/step)
  const roof=axis+radius*Math.cos(a)-(worldZ-radius*Math.sin(a))*Math.tan(a+step/2)
  const foot=x=>(roof-lock.position.y-x*Math.sin(tilt))/Math.cos(tilt)
  const edge=r=>side*Math.sqrt(Math.max(0,r*r-z*z))
  const l=edge(inner),r=edge(outer),top=.022
  const start=positions.length/3
  // Duplicate the four corners to keep the machined edges sharp.
  for(const [x,y] of [[l,foot(l)],[r,foot(r)],[r,top],[l,top]]){
   for(let j=0;j<2;j++){positions.push(x,y,z);uv.push(x,z)}
  }
  if(!i)continue
  for(let j=0;j<4;j++){
   if(j===3&&(z<=-inner||rows[i-1]>=inner))continue
   const b=start+2*j+1,c=start+(2*j+2)%8
   const endFace=j===0||j===2
   if(!endFace||i>1)face(b-8,c-8,b,side)
   if(!endFace||i<rows.length-1)face(b,c-8,c,side)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 return geometry
}

// Wrap graduations and printed numerals around the sleeve rather than
// projecting a flat mark beyond the clearance of the thimble.
function wrap(mark,radius,arc){
 if(!mark)return
 const {width,height}=mark.geometry.parameters
 mark.geometry.dispose()
 const g=mark.geometry=new T.PlaneGeometry(width,height,1,8)
 const p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const a=(arc+p.getY(i))/radius
  p.setXYZ(i,p.getX(i),radius*Math.sin(a),radius*Math.cos(a))
 }
 g.computeVertexNormals()
}
function reading([turns,div]){
 const whole=pitch*turns,fine=div*pitch/subdivisions
 return [val('测量间隙',whole+fine,'mm',2),val('固定套筒',whole,'mm',1),val('微分筒',fine,'mm',2)]
}
export const micrometer={
 id:'instrument-micrometer',name:'螺旋测微器',field:'精密测量',stage:'初中',
 question:'转动半圈，测微螺杆前进多少毫米？',
 params:[param('完整圈数',0,8,1,5,'圈'),param('余下刻度',0,49,1,17,'格')],
 views:[
  view('测量全景',.074,.152,[.176,-.157,0],4.931,'青色量块从前方滑入两测面之间，厚度恰好等于间隙。增加一圈，看看螺杆、微分筒与固定刻线之间的相对位置。'),
  view('测砧与螺杆',-.093,.033,[-1.776,.631,.011],1.673,'测砧端面固定，螺杆端面沿轴移动。青色量块沿前后方向进出，演示刚好夹住时的尺寸。'),
  view('刻度读数',0,0,[.996,.637,.18],1.931,'上排数字标整毫米，下排短线标半毫米。先找左侧露出的最后一条刻度，再看微分筒对准水平基准线的格数。'),
  view('螺纹传动',-.118,.145,[.794,.633,.024],2.266,'剖开套筒看螺纹。固定螺母引导螺杆，每转一圈前进一个螺距。试试从 49 格过渡到下一整圈。')
 ],
 measure:reading,
 presets:[preset('检查零位',0,0),preset('半圈',0,25),preset('进位前',5,49),preset('进位后',6,0)],
 explain:'从两端面刚好接触的零位算起。螺杆的螺距为 0.5 mm，微分筒每圈分成 50 格，每格对应 0.01 mm。转 5 圈再转 17 格时，固定套筒露出 2.5 mm，微分筒的 17 格再贡献 0.17 mm，总读数 2.67 mm。转满第 50 格，应把完整圈数加 1、余下刻度归零。',
 formula:'分度值 = 0.5 mm ÷ 50 = 0.01 mm　｜　读数 = 整圈数 × 0.5 mm + 余下格数 × 0.01 mm',
 limit:'采用单线螺纹、零误差为零的理想外径测微器，演示前 4.49 mm 行程。刻度与轴向位移比例一致，其他结构为放大示意。实际测量还涉及零点、测力、温度及读数不确定度。',
 challenge:{question:'固定套筒露出 3.5 mm，微分筒的第 8 格对准基准线，读多少？',answer:'8 格是 0.08 mm，加上露出的 3.5 mm，得到 3.58 mm。若漏读半毫米刻线，会少报 0.50 mm。'},
 sources:[['纽约市立学院 · Introductory Physics，The Micrometer Caliper','https://www.ccny.cuny.edu/sites/default/files/physics/upload/203.pdf#page=10'],['Mitutoyo · Micrometer Heads，0.5 mm pitch','https://www.mitutoyo.com/webfoo/wp-content/uploads/B_section.pdf#page=73']],
 related:['screw','decimal','helix'],
 build(k,values){
  const [turns,div]=values,gap=reading(values)[0].value,scale=.334
  const P=pitch*scale,advance=gap*scale,angle=tau*(turns+div/subdivisions)
  const {group,mesh,soft,box,mat,basic,steel,chrome,black,rubber,silver,gold,brass,cyl,sleeve:bore,ring,fluted,bolt,shape,text,pack}=workshop(k)
  const crimson=mat('#cc2544',1,.34,.226),darkred=mat('#8d1333',1,.39,.285),ink=basic('#13243b')
  const brushed=mat('#e3edf5',1,.51,.256),cyan=mat('#1ccdc5',1,.33,.22)
  const y=.639,anvil=-2.387,zero=-.073,head=zero+advance
  const frame=new T.Shape()
  frame.moveTo(-3.099,.807)
  frame.lineTo(-3.099,.234)
  frame.bezierCurveTo(-3.11,-1.304,-2.49,-1.81,-1.645,-1.81)
  frame.bezierCurveTo(-.77,-1.81,-.313,-1.209,-.313,.199)
  frame.lineTo(-.313,.341);frame.lineTo(-.734,.341);frame.lineTo(-.734,.243)
  frame.bezierCurveTo(-.734,-.608,-.971,-1.051,-1.655,-1.051)
  frame.bezierCurveTo(-2.407,-1.051,-2.642,-.58,-2.642,.273)
  frame.lineTo(-2.642,.807);frame.closePath()
  shape(frame,.409,crimson,[0,0,0],undefined,.057)
  // Heat-insulating grips are attached to both sides of the bow.
  const pad=new T.Shape()
  pad.moveTo(-2.787,-1.009);pad.bezierCurveTo(-2.614,-1.472,-2.173,-1.714,-1.633,-1.714)
  pad.bezierCurveTo(-1.159,-1.714,-.733,-1.461,-.591,-1.012)
  pad.lineTo(-.92,-.877);pad.bezierCurveTo(-1.278,-1.351,-2.125,-1.312,-2.434,-.877)
  pad.closePath()
  for(const sign of [-1,1]){
   shape(pad,.042,rubber,[0,0,.279*sign],undefined,.015)
   for(const x of [-2.481,-.931])bolt([x,-1.156,.319*sign],undefined,.074).rotation.y=sign<0?Math.PI:0
   for(let i=-4;i<=4;i++)box([.074,.032,.022],silver,[-1.675+i*.108,-1.571+.006*i*i,.324*sign])
   text('0.01 mm',.827,.179,[-1.677,-1.392,.325*sign],undefined,'#e0f5ff',0,sign<0?Math.PI:0)
  }
  // The frame seats under the right bearing. Its saddle and both stepped
  // bores leave the actual shaft passage open in the cutaway as well.
  const seat=new T.Shape()
  seat.moveTo(-.257,.279)
  seat.lineTo(.257,.279)
  const half=Math.asin(.257/.307)
  seat.absarc(0,y,.307,-Math.PI/2+half,-Math.PI/2-half,true)
  seat.closePath()
  shape(seat,.423,crimson,[-.527,0,0],undefined,0).rotation.y=Math.PI/2
  const bearingRadius=.314
  for(const [x,h,r] of [[-2.865,.586,.289],[-.536,.536,bearingRadius]]){
   if(x<anvil)cyl('x',r,h,darkred,[x,y,0])
   else bore('x',.23,r,h,darkred,[x,y,0])
   for(const sign of [-1,1])ring('x',r,.019,crimson,[x+sign*(h/2-.033),y,0])
  }
  bore('x',.162,.232,.099,steel,[-.7685,y,0])
  bore('x',.162,.249,.024,brass,[-.824,y,0])
  bore('x',.158,.231,.049,steel,[-2.556,y,0])
  cyl('x',.159,.234,steel,[anvil-.146,y,0])
  cyl('x',.157,.021,black,[anvil-.0185,y,0])
  cyl('x',.149,.008,chrome,[anvil-.004,y,0])
  // The moving spindle's left face translates exactly one pitch per turn.
  const spindle=named(group([anvil+advance,y,0]),'spindle')
  spindle.rotation.x=angle
  const exposed=zero-.65-anvil-advance
  cyl('x',.151,exposed-.027,chrome,[(exposed+.027)/2,0,0],spindle)
  cyl('x',.154,.018,black,[.018,0,0],spindle)
  cyl('x',.154,.009,chrome,[.0045,0,0],spindle)
  const sample=named(group([anvil+advance/2,y,0]),'gauge-block')
  if(advance>0){
   soft([advance,.647,.498],cyan,[0,0,0],sample,Math.min(.021,advance*.2))
   if(gap>=1.2)text(gap.toFixed(2),Math.min(advance*.841,.563),.144,[0,.069,.252],sample,'#082d4c')
   if(gap>=1.2)text('mm',Math.min(advance*.722,.341),.112,[0,-.088,.252],sample,'#113747')
  }else sample.visible=false
  // Body index, spindle lock and cylindrical fixed sleeve.
  bore('x',.229,.306,.1035,black,[-.21625,y,0])
  ring('x',.293,.018,gold,[-.164,y,0])
  const lock=group([-.568,.989,.015]);lock.rotation.z=-.328
  mesh(lockSeat(lock,y,bearingRadius),brass,[0,0,0],lock)
  cyl('y',.085,.187,steel,[0,0,0],lock)
  fluted('y',.131,.094,black,[0,.13,0],lock,27)
  const sleeve=named(group([zero,y,0]),'micrometer-sleeve')
  // Draw only the exposed sleeve and a short overlap inside the tapered rim.
  // At zero it must not emerge through the far end of the ratchet.
  bore('x',.227,.271,advance+.2905,brushed,[advance/2+.05375,0,0],sleeve)
  box([advance+.061,.009,.004],ink,[advance/2-.027,0,.273],sleeve)
  for(let i=0;i<=turns;i++){
   const low=i%2===1
   wrap(mesh(new T.PlaneGeometry(.009,low?.071:.097),ink,[i*P-.005,0,0],sleeve),.2724,low?-.046:.057)
   if(!low)wrap(text(i/2+'',i?.116:.064,.121,[i*P-(i?.064:.038),0,0],sleeve,'#0b1e33'),.273,.174)
  }
  // A tapered thimble with 50 actual divisions. Tick j starts at angular
  // coordinate -2πj/50 around +X, facing +Z when j is the selected index.
  const thimble=named(group([head,y,0]),'micrometer-thimble')
  thimble.rotation.x=angle
  bore('x',.281,.286,.398,brushed,[.199,0,0],thimble,.472)
  cyl('x',.472,.382,brushed,[.589,0,0],thimble,.472,96)
  ring('x',.471,.009,steel,[.724,0,0],thimble)
  for(let j=0;j<subdivisions;j++){
   const g=group([0,0,0],thimble)
   g.rotation.x=-tau*j/subdivisions
   const len=j%5?.156:.285,mid=.018+len/2,s=.186/.398
   const tick=box([len*Math.hypot(1,s),j%5?.007:.011,.007],ink,[mid,0,.289+mid*s],g)
   tick.rotation.y=-Math.atan(s)
   if(j%5===0){
    wrap(text(String(j),.163,.112,[.489,0,0],g,'#0e2536'),.4735,0)
    const target=cyl('z',.081,.014,basic('#121c21',0),[.489,0,.476],g,.081,12)
    k.bind(target,1,j)
   }
   if(j===div)named(g,'aligned-division')
  }
  const barrel=named(group([head,y,0]),'micrometer-knurl')
  barrel.rotation.x=angle
  fluted('x',.484,.625,black,[1.113,0,0],barrel,68)
  for(const start of [.806,1.411]){
   cyl('x',.479,.052,black,[start,0,0],barrel)
   ring('x',.478,.011,gold,[start,0,0],barrel)
  }
  cyl('x',.476,.111,silver,[1.486,0,0],barrel,.328)
  cyl('x',.241,.193,steel,[1.613,0,0],barrel)
  fluted('x',.284,.33,crimson,[1.857,0,0],barrel,33,darkred)
  cyl('x',.232,.056,chrome,[2.043,0,0],barrel)
  bolt([2.077,0,0],barrel,.102,'x')
  // Screw and nut appear only in the sectional view.
  const cut=named(group([head,y,0]),'micrometer-thread')
  cut.rotation.x=angle
  const start=-.65-advance,span=.781-start
  cyl('x',.149,span,steel,[start+span/2,0,0],cut)
  mesh(thread(P,(start+.085)/P,.712/P),gold,[0,0,0],cut)
  const nut=named(group([zero,y,0]),'fixed-nut')
  const section=new T.Shape()
  section.absarc(0,0,.271,-Math.PI/2,Math.PI/2,false)
  section.absarc(0,0,.225,Math.PI/2,-Math.PI/2,true)
  section.closePath()
  shape(section,.737,brass,[.3685,0,0],nut,0).rotation.y=Math.PI/2
  bore('x',.227,.271,.0915,brass,[-.04575,0,0],nut)
  const groove=thread(P,.25,.75,true)
  for(let i=0;i<3;i++)mesh(groove,brass,[P*i,0,0],nut)
  for(const end of [0,.737])ring('x',.271,.017,black,[end,0,0],nut)
  // A fixed marker pair over a single pitch makes the scale of the helix visible.
  for(const sign of [-1,1])box([.009,.126,.026],black,[.501+sign*P*.5,.397,0],nut)
  box([P,.008,.026],black,[.501,.433,0],nut)
  text('0.5 mm',.522,.139,[.501,.584,.018],nut,'#102e54')
  k.label('固定测砧',[anvil-.031,y,.166],'#7d1740')
  k.label('测微螺杆',[.053,0,.172],'#103c6c',spindle)
  k.label('完整圈 '+turns,[.038,.188,.163],'#263d62',sleeve)
  k.label('第 '+div+' 格',[head+.298,y-.257,.297],'#104a67')
  k.label('测力装置',[head+1.826,y,.31],'#8c2639')
  k.label('固定螺母',[.778,-.263,0],'#864012',nut)
  for(const g of [spindle,sleeve,thimble,barrel,sample,cut,nut])pack(g)
  pack()
  assemblies(k,['尺架与测砧','左端测砧给出固定基准。先合拢检查零位，再比较两测面之间的距离。'],
   [[spindle,cut],'测微螺杆','螺杆转过一圈便沿轴移动一个螺距。这里每圈走 0.5 mm，左端面决定测量间隙。'],
   [sample,'标准量块','量块的两个平行端面同时贴合测砧和螺杆。前后滑动不改变厚度，也不改变读数。'],
   [[sleeve,nut],'固定套筒与螺母','螺母约束轴向进给，套筒上排标整毫米，下排补半毫米。先读微分筒左边最后露出的刻线。'],
   [thimble,'微分筒','沿水平基准线找对齐的一格。每格是 0.5 ÷ 50 = 0.01 mm，满 50 格就进半毫米。'],
   [barrel,'转柄与测力装置','转柄带动微分筒。实测接近工件时用末端棘轮限制测力，减少用力过大导致的形变。'])
  let showBlock=true
  return {
   setView(j){
    showBlock=j<2
    sleeve.visible=thimble.visible=j!==3
    cut.visible=nut.visible=j===3
   },
   update(t){
    // The contact faces never cross. Only the reference block slides in and out.
    sample.position.z=showBlock?.386*(1+Math.cos(1.625*t)):0
   }
  }
 }
}
