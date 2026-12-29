import * as T from 'three'
import {workshop,tau,view,val,param,choices,preset,named} from './instrument-parts.js'
import {assemblies} from './instrument-assemblies.js'

// One turned section per part. Colour changes along the section distinguish
// the brass edge and recessed bands without overlapping coaxial surfaces.
function turning(profile,segments=40){
 const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments)
 const colors=new Float32Array(geometry.attributes.position.count*3)
 for(let i=0;i<geometry.attributes.position.count;i++)profile[i%profile.length][2].color.toArray(colors,3*i)
 geometry.setAttribute('color',new T.BufferAttribute(colors,3))
 return geometry
}

// Cut shallow grooves into the solid rim itself, so the ridges and core
// share one surface instead of filling the wheel with overlapping boxes.
function knurled(profile,teeth,first,last){
 const geometry=turning(profile,teeth*4),p=geometry.attributes.position
 for(let j=0;j<4*teeth;j+=4)for(let i=first;i<=last;i++){
  const index=(j+2)*profile.length+i
  p.setX(index,p.getX(index)*.932)
  p.setZ(index,p.getZ(index)*.932)
 }
 geometry.computeVertexNormals()
 return geometry
}

// The lower edge follows the real facets on the cylindrical support.
// Rotate a pad by a quarter turn for each of the two end screws.
function radialPad(radius,sides,half,top,depth){
 const section=new T.Shape(),angle=tau/sides
 const steps=Math.floor(Math.asin(half/radius)/angle)
 const end=(radius*Math.cos(angle/2)-half*Math.sin((steps+.5)*angle))/Math.cos((steps+.5)*angle)
 section.moveTo(-half,top);section.lineTo(-half,end)
 for(let i=-steps;i<=steps;i++)section.lineTo(radius*Math.sin(i*angle),radius*Math.cos(i*angle))
 section.lineTo(half,end);section.lineTo(half,top);section.closePath()
 return new T.ExtrudeGeometry(section,{depth,bevelEnabled:false}).translate(0,0,-depth/2)
}

// The column narrows between two trim rings. Cut the lower end of each
// diagonal on the foot and the upper end on the actual tapered facets.
function diagonal(){
 const dx=-.404,dy=.7185,slope=(.201-.224)/.655,step=tau/40
 const geo=new T.CylinderGeometry(.041,.041,Math.hypot(dx,dy),16)
 geo.rotateZ(-Math.atan2(dx,dy)).translate(.614+dx/2,-1.4305+dy/2,0)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=Math.abs(p.getZ(i))
  let t=(-1.4305-y)/dy
  if(y>-1){
   const a=(.224+slope*(y+.987))*Math.cos(step/2)
   for(const normal of [step/2,step*1.5]){
    const travel=(a-x*Math.cos(normal)-z*Math.sin(normal))/(dx*Math.cos(normal)-dy*slope*Math.cos(step/2))
    t=Math.max(t,travel)
   }
  }
  p.setXY(i,x+dx*t,y+dy*t)
 }
 geo.computeVertexNormals()
 return geo
}

// The bevel changes the triangular opening, especially at its acute tip.
// Read the straight walls at the bevel shoulder rather than treating the
// outline on the front face as the size of the hole all the way through.
function beamRibs(web,outline,arm){
 const pos=web.attributes.position,shoulder=web.parameters.options.depth/2
 const [low,tip,high]=outline.map(corner=>{
  const point=new T.Vector2(),nearest=new T.Vector2()
  let best=Infinity
  for(let i=0;i<pos.count;i++){
   if(Math.abs(pos.getZ(i)-shoulder)>1e-6)continue
   point.fromBufferAttribute(pos,i)
   const d=point.distanceToSquared(corner)
   if(d<best){best=d;nearest.copy(point)}
  }
  return nearest
 })
 const slope=p=>(tip.y-p.y)/(tip.x-p.x)
 const top=slope(high),bottom=slope(low)
 return [.364,.71,1.133,1.512].map(x=>{
  const dx=.133,dy=2*(.123*(1-x/arm)+.009)
  const length=Math.hypot(dx,dy)
  const tube=new T.CylinderGeometry(.024,.024,length,12)
  const {position,normal}=tube.attributes
  tube.rotateZ(-Math.atan2(dx,dy)).translate(x+dx/2,0,0)
  // Cut each generator along the original axis. Seat both oblique ends
  // just inside the brass, keeping the full cross section at each joint.
  for(let i=0;i<position.count;i++){
   const u=position.getX(i),v=position.getY(i),sign=Math.sign(v)
   const m=sign>0?top:bottom
   const t=(tip.y+m*(u-tip.x)+sign*.001-v)/(dy-m*dx)
   position.setXY(i,u+t*dx,v+t*dy)
   if(Math.abs(normal.getX(i)*dx+normal.getY(i)*dy)>length/2){
    const ny=sign/Math.hypot(1,m)
    normal.setXYZ(i,-m*ny,ny,0)
   }
  }
  return tube
 })
}

function weigh([mass,large,small]){
 const right=10*large+5*small
 return [val('左减右',mass-right,'g',0),val('右盘砝码',right,'g',0),val('左盘物体',mass,'g',0)]
}
export const balance={
 id:'instrument-balance',name:'等臂天平',field:'力与平衡',stage:'小学',
 question:'往右盘添多少砝码，指针才会回到中央？',
 params:[param('左盘物体',10,100,5,65,'g'),param('10 克砝码',0,10,1,5,'枚'),choices('5 克砝码',['收起','放入'])],
 views:[
  view('称量全景',.19,.13,[0,-.04,.11],4.9,'两枚亮点从支点向吊点同步移动，比较两臂长度。点底座上的备用砝码加码，点右盘的砝码减码，观察指针偏向。'),
  view('指针归零',0,0,[0,-.027,.42],1.173,'等摆动减弱再观察。向右偏表示左盘重，向左偏表示右盘重，正中刻线表示平衡。'),
  view('配砝码',.44,.52,[1.958,-.78,.19],2.56,'金色圆柱每枚 10 克，小银片每枚 5 克。改变大小砝码的搭配，观察指针如何响应。'),
  view('支点与吊架',-.37,.32,[-.938,1.053,0],2.34,'横梁绕中央支点转动，挂架悬在梁端的独立关节上。注意秤盘面始终保持水平。')
 ],
 measure:weigh,
 presets:[preset('先放五枚',65,5,0),preset('还差五克',65,6,0),preset('正好平衡',65,6,1),preset('右边偏重',35,5,1)],
 explain:'两边的吊点离支点一样远。左盘重，左端下沉，指针向右偏。右盘重，指针就向左偏。看“左减右”的读数，正数表示右盘还差多少克，负数表示右盘多了多少克。先用每枚 10 克的大砝码，再用 5 克的小砝码补足。等指针停在中线，数出右盘砝码的总质量，就是左盘物体的质量。',
 formula:'右盘质量 = 10 g × 大砝码枚数 + 5 g × 小砝码枚数　｜　平衡时左盘质量 = 右盘质量',
 limit:'忽略摩擦、空气浮力及空盘差异。横梁重心略低于支点，偏角只表示轻重方向，摆动是减幅示意，不用偏角或摆动时间反推质量。',
 challenge:{question:'左盘 75 克，右盘有六枚 10 克砝码，还要放入哪些砝码？',answer:'还差 15 克。加一枚 10 克和一枚 5 克，待指针停稳后恰好回到中线。'},
 sources:[['安柏瑞德航空大学 · 测量质量和重量','https://physicsx.erau.edu/Courses/CoursesF2022/PS161/Lectures/chapter_4.pdf#page=9'],['得克萨斯农工大学 · 等臂天平力臂图解','https://sibor.physics.tamu.edu/wp-content/uploads/sites/15/2022/01/chapter4draftHASversion3.pdf#page=5']],
 related:['lever','equation'],
 build(k,values){
  const [mass,n,small]=values,delta=weigh(values)[0].value
  const {group,soft,mat,basic,steel,chrome,black,gold,brass,red,cyl,shape,text,pack}=workshop(k)
  const navy=mat('#103b56',1,.45,.28),enamel=mat('#076f6c',1,.27,.26),bronze=mat('#b96628',1,.7,.26)
  const ivory=mat('#fff5da',1,.14,.41),arm=2.025,H=1.192,D=2.095
  const columnZ=-.289,finish=mat('#ffffff',1,.744,.251)
  finish.vertexColors=true
  named(soft([5.853,.232,1.762],navy,[0,-1.7475,.027],undefined,.081),'balance-base')
  named(soft([5.723,.088,1.643],gold,[0,-1.5875,.027],undefined,.038),'base-trim')
  named(soft([5.622,.051,1.589],enamel,[0,-1.518,.027],undefined,.024),'base-deck')
  const foot=knurled([[0,-2.05,black],[.17,-2.05,black],[.184,-2.038,black],[.184,-2.01,black],
   [.194,-2.006,brass],[.194,-1.925,gold],[.181,-1.9165,brass],[.189,-1.909,navy],
   [.189,-1.8635,navy],[0,-1.8635,navy]],24,4,5)
  const bolts=turning([[0,0,navy],[.056,0,navy],[.056,.011,black],[.042,.011,steel],
   [.039,.033,chrome],[.022,.033,black],[.022,.036,black],[0,.036,black]],18)
  for(const side of [-1,1])for(const z of [-.538,.579]){
   k.mesh(foot,finish,[side*2.322,0,z])
   k.mesh(bolts,finish,[side*2.573,-1.4925,z])
  }
  const column=named(group([0,0,columnZ]),'balance-column')
  k.mesh(turning([[0,-1.4925,navy],[.466,-1.4925,navy],[.466,-1.362,navy],[.448,-1.362,brass],
   [.33,-1.255,brass],[.317,-1.255,gold],[.317,-1.173,gold],[.231,-1.173,enamel],
   [.229,-1.117,enamel],[.246,-1.11,gold],[.246,-1.086,gold],[.228,-1.08,enamel],
   [.225,-1.024,enamel],[.241,-1.016,gold],[.241,-.993,gold],[.224,-.987,enamel],
   [.201,-.332,enamel],[0,-.332,enamel]]),finish,[0,0,0],column)
  soft([.428,.142,.389],navy,[0,-.261,0],column,.018)
  k.mesh(turning([[0,-.19,enamel],[.19,-.19,enamel],[.166,.669,enamel],
   [.187,.676,gold],[.187,.699,gold],[.165,.707,enamel],[.163,.744,enamel],
   [.187,.75,gold],[.187,.774,gold],[.161,.783,brass],[.238,.783,brass],
   [.238,.885,brass],[.212,.885,gold],[.212,.96,gold],[0,.96,gold]]),finish,[0,0,0],column)
  const support=diagonal()
  for(const side of [-1,1]){
   cyl('y',.092,.062,brass,[side*.614,-1.4615,0],column,.074,24)
   k.mesh(support,gold,[0,0,0],column).rotation.y=side<0?Math.PI:0
  }
  // A real transverse bore through the column leaves the axle exposed
  // at both ends. The flat land on top carries the finial.
  const head=new T.Shape(),bore=new T.Path()
  head.moveTo(-.183,-.232);head.lineTo(.183,-.232);head.lineTo(.183,.081)
  head.lineTo(.111,.164);head.lineTo(-.111,.164);head.lineTo(-.183,.081);head.closePath()
  bore.absarc(0,0,.079,0,tau,true);head.holes.push(bore)
  named(shape(head,.3,navy,[0,H,0],column,0),'pivot-bearing')
  cyl('y',.109,.199,brass,[0,1.4555,0],column,.043)
  pack(column)
  // The fixed cross shaft carries the rotating sleeve. Its rear keeper is
  // outside the column and its front face stops before the pointer cap.
  const pivot=named(cyl('z',.076,.814,steel,[0,H,-.141]),'balance-pivot')
  const keeper=named(k.mesh(turning([[.076,-.55,navy],[.089,-.55,navy],[.089,-.522,navy],
   [.096,-.522,brass],[.1,-.532,gold],[.114,-.532,gold],[.118,-.522,brass],[.137,-.522,brass],
   [.137,-.439,brass],[.076,-.439,steel],[.076,-.55,steel]],48).rotateX(Math.PI/2),finish,[0,H,0]),'pivot-keeper')
  // Stationary sector surrounds the pointer tip, with symmetrical scale marks.
  const sector=new T.Shape()
  const alpha=.319,R=1.584,r0=1.116
  sector.absarc(0,0,R,-Math.PI/2-alpha,-Math.PI/2+alpha,false)
  sector.absarc(0,0,r0,-Math.PI/2+alpha,-Math.PI/2-alpha,true);sector.closePath()
  const dial=named(shape(sector,.105,ivory,[0,H,.232],undefined,.021),'balance-scale')
  const graduation=named(group(),'balance-graduations')
  const scale=(a,r,z)=>[r*Math.sin(a),H-r*Math.cos(a),z]
  for(const face of [-1,1]){
   const z=.232+face*.0795
   for(const radius of [R-.024,r0+.024]){
    // Bend an indexed strip so both rims and their backs share one draw.
    const strip=new T.BoxGeometry(2,.028,.012,40),p=strip.attributes.position
    for(let j=0;j<p.count;j++){
     const a=p.getX(j)*(alpha-.008),r=radius-p.getY(j)
     p.setXY(j,r*Math.sin(a),-r*Math.cos(a))
    }
    strip.computeVertexNormals()
    k.mesh(strip,gold,[0,H,z],graduation)
   }
   for(let i=-12;i<=12;i++){
    const a=i*.0245,length=i%3?.096:.168
    k.box([i===0?.02:.01,length,.012],i===0?red:navy,
     scale(a,1.205+length/2,z),graduation).rotation.z=a
   }
  }
  text('0',.121,.123,[0,H-1.479,.306],graduation,'#b6321d')
  text('右重',.217,.111,[-.344,H-1.432,.306],graduation,'#16415b')
  text('左重',.217,.111,[.344,H-1.432,.306],graduation,'#16415b')
  // Two spaced mounts hold the scale without obscuring its central mark.
  for(const side of [-1,1])cyl('z',.042,.253,brass,[side*.118,-.261,.032],graduation)
  pack(graduation)
  const beam=named(group([0,H,0]),'balance-beam'),guides=[]
  const aperture=[[.281,-.104],[1.723,.017],[.281,.154]].map(([x,y])=>new T.Vector2(x,y))
  let ribs
  const endPin=turning([
   [0,-.223,black],[.023,-.223,black],[.023,-.22,chrome],[.043,-.22,chrome],
   [.048,-.202,steel],[.06,-.202,black],[.06,-.19,black],[.087,-.19,gold],[.095,-.182,brass],[.095,-.174,brass],
   [.065,-.174,steel],[.065,-.096,steel],[.108,-.096,navy],[.118,-.087,navy],
   [.118,.087,navy],[.108,.096,navy],[.065,.096,steel],[.065,.174,steel],
   [.095,.174,brass],[.095,.182,brass],[.087,.19,gold],[.06,.19,black],[.06,.202,black],
   [.048,.202,steel],[.043,.22,chrome],[.023,.22,chrome],[.023,.223,black],[0,.223,black]
  ]).rotateX(Math.PI/2)
  const endPad=radialPad(.118,40,.044,.137,.092)
  const adjuster=knurled([[0,.137,steel],[.027,.137,steel],[.027,.159,steel],[.092,.159,brass],
   [.102,.167,gold],[.102,.262,gold],[.093,.27,brass],[.027,.27,steel],[.027,.312,steel],[0,.312,steel]],21,4,5)
  for(const side of [-1,1]){
   const s=new T.Shape()
   // Match the two mating arcs vertex for vertex with the journals.
   // Bevels on these edges would invade the bearing seats.
   const pinEdge=j=>[arm-.118*Math.sin(j*tau/40),-.118*Math.cos(j*tau/40)]
   s.moveTo(0,-.227);s.quadraticCurveTo(.957,-.171,...pinEdge(7))
   for(let j=8;j<=15;j++)s.lineTo(...pinEdge(j))
   s.quadraticCurveTo(.927,.164,0,.253)
   for(let j=0;j<=28;j++)s.lineTo(.207*Math.sin(j*tau/56),.207*Math.cos(j*tau/56))
   s.closePath()
   const hole=new T.Path(aperture)
   hole.closePath()
   s.holes.push(hole)
   const brace=shape(s,.117,brass,[0,0,.004],beam,0)
   if(side<0)brace.rotation.y=Math.PI
   ribs??=beamRibs(brace.geometry,aperture,arm)
   for(const rib of ribs)k.mesh(rib,gold,[0,0,.013],beam).rotation.y=brace.rotation.y
   named(k.mesh(endPin,finish,[side*arm,0,0],beam),'end-pin-'+side)
   for(const [geo,material] of [[endPad,steel],[adjuster,finish]])
    k.mesh(geo,material,[side*arm,0,0],beam).rotation.z=-side*Math.PI/2
   // These markers compare the equal arms without disturbing either pan.
   guides.push(named(k.ball(.039,basic('#42deef'),[0,0,.475],beam),'arm-guide-'+side))
  }
  const boss=turning([[.082,-.076,steel],[.188,-.076,brass],[.207,-.058,navy],
   [.207,.248,navy],[.188,.2675,brass],[.082,.2675,steel],[.082,-.076,steel]],56)
  const hub=named(k.mesh(boss.rotateX(Math.PI/2),finish,[0,0,0],beam),'beam-hub')
  const cap=named(k.mesh(turning([[0,.2675,gold],[.153,.2675,gold],[.153,.331,gold],[.124,.331,bronze],
   [.124,.389,bronze],[.114,.398,brass],[.101,.398,navy],[.101,.404,navy],[.081,.404,chrome],
   [.071,.423,chrome],[.039,.423,black],[0,.423,black]]).rotateX(Math.PI/2),finish,[0,0,0],beam),'pointer-cap')
  const needle=new T.Shape()
  needle.moveTo(0,-1.415);needle.lineTo(.036,-.38);needle.lineTo(.051,-.143);needle.lineTo(-.051,-.143);needle.lineTo(-.036,-.38);needle.closePath()
  const pointer=named(shape(needle,.028,red,[0,0,.351],beam,.006),'balance-pointer')
  k.mesh(radialPad(.207,56,.05,.224,.1),brass,[0,0,.17],beam)
  k.mesh(turning([[0,.224,brass],[.038,.224,brass],[.038,.3515,brass],[.098,.3515,brass],
   [.098,.397,brass],[.117,.408,gold],[.117,.428,gold],[.098,.439,brass],[.098,.4645,brass],[0,.4645,brass]],28),
  finish,[0,0,.17],beam)
  // Suspended pans keep a constant world orientation even as their pins move.
  const pans=[],seat=.107,stack=.199
  const bearing=turning([[.069,-.022,brass],[.103,-.022,chrome],[.11,-.015,chrome],
   [.11,.015,chrome],[.103,.022,chrome],[.069,.022,brass],[.069,-.022,brass]],32).rotateX(Math.PI/2)
  const eye=new T.TorusGeometry(.035,.009,8,28)
  // A raised foot under the dish leaves the central underside recessed.
  // The inner face at seat is shared by every load, including the thin chip.
  const dish=turning([
   [0,-.069,brass],[.321,-.069,brass],[.338,-.064,bronze],[.431,-.064,brass],
   [.45,-.0845,brass],[.541,-.0845,brass],[.564,-.076,brass],[.774,.061,brass],
   [.804,.075,gold],[.82,.096,gold],[.816,.114,gold],[.798,.13,gold],
   [.776,.13,gold],[.758,seat,gold],[.703,seat,gold],[.696,.118,bronze],
   [.684,.118,bronze],[.677,seat,gold],[0,seat,gold]
  ],72)
  const standard=n&&turning([
   [0,0,gold],[.148,0,gold],[.16,.009,gold],[.16,.017,gold],[.155,.021,bronze],
   [.155,.029,bronze],[.16,.033,gold],[.149,.118,gold],[.142,.123,gold],
   [.072,.123,brass],[.072,.157,brass],[.102,.157,gold],[.111,.165,gold],
   [.111,.19,gold],[.103,stack,gold],[0,stack,gold]
  ],32)
  let numberPlate
  for(const side of [-1,1]){
   const pan=named(group([side*arm,0,0],beam),side<0?'balance-left':'balance-right')
   pans.push(pan)
   // The two cheeks are outside the beam and inside the retaining caps.
   // Both eyes pivot about the pin axis, not a point below the pin.
   for(const face of [-1,1]){
    named(k.mesh(bearing,finish,[0,0,face*.145],pan),'hanger-bearing-'+side+'-'+face)
    k.rod([0,-.092,face*.145],[0,-.224,0],.019,chrome,pan)
   }
   k.rod([0,-.216,0],[0,-.273,0],.028,brass,pan)
   cyl('y',.088,.089,gold,[0,-.271,0],pan,.069,24)
   const eyes=new T.InstancedMesh(eye,gold,3),pose=new T.Matrix4()
   pan.add(eyes)
   for(let i=0;i<3;i++){
    const a=i*tau/3-Math.PI/2,dx=Math.cos(a),dz=Math.sin(a)
    eyes.setMatrixAt(i,pose.makeRotationY(-a).setPosition(.787*dx,-D+.162,.787*dz))
    k.rod([.046*dx,-.293,.046*dz],[.773*dx,-D+.194,.773*dz],.0135,chrome,pan)
   }
   named(k.mesh(dish,finish,[0,-D,0],pan),'balance-dish-'+side)
   if(side<0){
    const r=.329*Math.cbrt(mass/65),height=1.848*r
    const o=named(group([0,-D+seat,0],pan),'balance-specimen')
    const band=y=>[[r,y-.016,enamel],[r+.012,y-.009,gold],[r+.012,y+.009,gold],[r,y+.016,enamel]]
    k.mesh(turning([[0,0,enamel],[r,0,enamel],...band(.084*height),...band(.916*height),
     [r,height,enamel],[r*.866,height,navy],[r*.866,height+.048,navy],[r*.542,height+.048,steel],
     [r*.542,height+.0935,steel],[0,height+.0935,steel]],48),finish,[0,0,0],o)
    text(mass+' g',r*1.41,r*.54,[0,height*.51,r+.014],o)
    k.bind(o,0,mass===100?10:mass+5);pack(o)
   }else{
    for(let i=0;i<n;i++){
     const a=tau*(i%5)/5+.31,layer=i>=5?1:0
     const weight=named(group([.386*Math.cos(a),-D+seat+stack*layer,.386*Math.sin(a)],pan),'weight-'+i)
     k.mesh(standard,finish,[0,0,0],weight)
     // Keep inscriptions on exposed faces, out of the load-bearing joint.
     if(i===0)numberPlate=text('10',.129,.086,[0,stack+.001,0],weight,'#5d270e',-Math.PI/2)
     const sign=i?numberPlate?.clone():numberPlate
     if(sign){
      if(i){weight.add(sign);k.readouts.push(sign)}
      sign.position.set(0,i+5<n?.075:stack+.001,i+5<n?.162:0)
      sign.rotation.x=i+5<n?0:-Math.PI/2
     }
     k.bind(weight,1,n-1)
    }
    if(small){
     const chip=named(group([0,-D+seat+.042,0],pan),'fine-weight')
     const disc=turning([[0,-.042,chrome],[.126,-.042,chrome],[.135,-.033,chrome],
      [.135,.028,chrome],[.12,.042,steel],[0,.042,steel]])
     k.mesh(disc,finish,[0,0,0],chip)
     text('5',.116,.093,[0,.044,0],chip,'#143d49',-Math.PI/2)
     k.bind(chip,2,0)
    }
   }
   pack(pan)
  }
  // Tappable spare-weight buttons are outside the two load-bearing pans.
  named(soft([1.475,.101,.497],navy,[0,-1.442,.565],undefined,.046),'spare-tray')
  const spares=[]
  for(const i of [0,1]){
   const button=named(group([i?.323:-.323,-1.347,.568]),'spare-'+i)
   spares.push(button)
   const metal=i?chrome:gold
   k.mesh(turning([[0,-.0445,black],[.18,-.0445,black],[.18,-.028,black],[.171,-.02,black],
    [.158,-.02,metal],[.158,.042,metal],[.151,.049,metal],[0,.049,metal]],32),finish,[0,0,0],button)
   text(i?'5 g':'10 g',.215,.133,[0,.05,0],button,'#0a2d43',-Math.PI/2)
   k.bind(button,i?2:1,i?1-small:Math.min(10,n+1))
  }
  text('等臂天平',1.102,.154,[0,-1.736,.909])
  k.label('左盘物体',[0,-D+.69,0],'#00594d',pans[0])
  k.label((10*n+5*small)+' g',[0,-D+.475,0],'#924517',pans[1])
  k.label('支点',[0,H,.448],'#16475c')
  k.label('备用砝码',[.02,-1.322,.608],'#19445c')
  pack(beam);pack()
  const weights=pans[1].children.filter(o=>o.name.startsWith('weight-'))
  const chip=pans[1].getObjectByName('fine-weight')
  assemblies(k,['底座与调平脚','底座下的四只脚让天平站稳。称量前先放平天平，检查空盘时指针能不能停在中线。'],
   [column,'立柱与斜撑','立柱托住横梁中间的支点。两边的斜撑帮立柱站稳，横梁摆动时支点的位置保持不变。'],
   [[pivot,keeper,hub],'中央支点','横梁绕中间的轴转动。左右两个吊点离这根轴一样远，所以两盘放上同样重的物体就能平衡。'],
   [[dial,graduation],'分度盘与零线','从正面平视分度盘，找中间的红线。指针停在这里表示两盘平衡。两旁的短线帮助看偏向，不能当作克数来读。'],
   [beam,'等臂横梁','两枚亮点从中间同时出发，走过一样长的路到达两端吊点。左盘重，横梁左端下沉。右盘重，右端下沉。'],
   [[pointer,cap],'指针','看红针的尖端。向右偏，说明左盘重，要给右盘添砝码。向左偏，说明右盘重，要从右盘取下砝码。'],
   [pans,'吊架与悬丝','吊架能绕横梁两头的小轴转动。每只盘由三根悬丝拉住，横梁倾斜时，盘面仍保持水平。'],
   [pans[0].getObjectByName('balance-dish--1'),'左秤盘','左盘放要称的物体。称量时让物体留在盘里，观察左盘怎样随右盘加减砝码而升降。'],
   [pans[1].getObjectByName('balance-dish-1'),'右秤盘','右盘放已知质量的砝码。等指针停在中线时，把右盘里每一枚砝码的克数加起来。'],
   [pans[0].getObjectByName('balance-specimen'),'待测物体','先保持左盘物体不变，再调整右盘。平衡时，如果右盘有六枚大砝码和一枚小砝码，物体就重 65 克。'],
   [[spares[0],...weights],'十克砝码','金色大砝码每枚 10 克。先十克十克地试着加。只数右盘里的枚数，别把底座上的备用键算进去。'],
   [chip?[spares[1],chip]:spares[1],'五克砝码','银色小砝码重 5 克。要是右盘还差 5 克，点底座的银色键放入小砝码，再看指针能否回到中线。'])
  // Equivalent restoring load M·h/L = 500 g keeps the pointer in range.
  const equilibrium=Math.atan(delta/500)
  return {update(t){
   const tilt=equilibrium+Math.sign(delta)*Math.min(.028,.51*Math.abs(equilibrium))*Math.exp(-1.085*t)*Math.sin(5.3*t)
   beam.rotation.z=tilt
   for(const pan of pans)pan.rotation.z=-tilt
   const progress=.5-.5*Math.cos(t*1.8)
   guides.forEach((dot,i)=>dot.position.x=(i?1:-1)*(.18+(arm-.18)*progress))
  }}
 }
}
