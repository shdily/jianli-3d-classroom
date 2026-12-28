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
 explain:'从左端和右端到支点的距离相等，两边受到的重力分别让横梁向相反方向转动。空盘已经调平，同一地点的物体质量相等时两侧的作用抵消。先试 10 克的大砝码，再用 5 克的小砝码补足差额。横梁停稳且指针对准中线时，砝码总质量就是物体质量。',
 formula:'右盘质量 = 10 g × 大砝码枚数 + 5 g × 小砝码枚数　｜　平衡时左盘质量 = 右盘质量',
 limit:'忽略摩擦、空气浮力及空盘差异。横梁重心略低于支点，偏角只表示轻重方向，摆动是减幅示意，不用偏角或摆动时间反推质量。',
 challenge:{question:'左盘 75 克，右盘有六枚 10 克砝码，还要放入哪些砝码？',answer:'还差 15 克。加一枚 10 克和一枚 5 克，待指针停稳后恰好回到中线。'},
 sources:[['安柏瑞德航空大学 · 测量质量和重量','https://physicsx.erau.edu/Courses/CoursesF2022/PS161/Lectures/chapter_4.pdf#page=9'],['得克萨斯农工大学 · 等臂天平力臂图解','https://sibor.physics.tamu.edu/wp-content/uploads/sites/15/2022/01/chapter4draftHASversion3.pdf#page=5']],
 related:['lever','equation'],
 build(k,values){
  const [mass,n,small]=values,delta=weigh(values)[0].value
  const {group,soft,mat,basic,steel,chrome,black,gold,brass,red,cyl,ring,fluted,bolt,shape,text,pack}=workshop(k)
  const navy=mat('#103b56',1,.45,.28),enamel=mat('#076f6c',1,.27,.26),bronze=mat('#b96628',1,.7,.26)
  const ivory=mat('#fff5da',1,.14,.41),arm=2.025,H=1.192,D=2.095
  const columnZ=-.289,finish=mat('#ffffff',1,.744,.251)
  finish.vertexColors=true
  soft([5.853,.275,1.762],navy,[0,-1.726,.027],undefined,.134)
  soft([5.723,.083,1.643],gold,[0,-1.574,.027],undefined,.038)
  soft([5.622,.051,1.589],enamel,[0,-1.518,.027],undefined,.024)
  for(const side of [-1,1])for(const z of [-.538,.579]){
   cyl('y',.189,.16,navy,[side*2.322,-1.931,z])
   fluted('y',.184,.099,brass,[side*2.322,-1.966,z],undefined,24)
   cyl('y',.184,.04,black,[side*2.322,-2.03,z])
   bolt([side*2.573,-1.482,z],undefined,.044,'y')
  }
  for(const [r,h,y,m,r2] of [[.466,.1305,-1.42725,navy],[.448,.107,-1.3085,brass,.33],[.317,.082,-1.214,gold],[.231,1.956,-.195,enamel,.161],[.238,.102,.834,brass],[.212,.075,.9225,gold],[.189,.327,1.1235,navy],[.153,.268,1.421,brass,.043]]){
   cyl('y',r,h,m,[0,y,columnZ],undefined,r2)
  }
  for(const y of [-1.098,-1.005,.688,.762])ring('y',y<0?.229:.173,.018,gold,[0,y,columnZ])
  for(const side of [-1,1]){
   cyl('y',.092,.062,brass,[side*.614,-1.4615,columnZ],undefined,.074,24)
   k.rod([side*.614,-1.461,columnZ],[side*.13,-.661,columnZ],.046,gold)
  }
  // The fixed cross shaft carries the rotating sleeve. Its rear keeper is
  // outside the column and its front face stops before the pointer cap.
  named(cyl('z',.076,.814,steel,[0,H,-.141]),'balance-pivot')
  cyl('z',.137,.083,brass,[0,H,-.4805])
  ring('z',.106,.012,gold,[0,H,-.522])
  cyl('z',.089,.028,navy,[0,H,-.536],undefined,.089,8)
  // Stationary sector surrounds the pointer tip, with symmetrical scale marks.
  const sector=new T.Shape()
  const alpha=.319,R=1.584,r0=1.116
  sector.absarc(0,0,R,-Math.PI/2-alpha,-Math.PI/2+alpha,false)
  sector.absarc(0,0,r0,-Math.PI/2+alpha,-Math.PI/2-alpha,true);sector.closePath()
  shape(sector,.105,ivory,[0,H,.232],undefined,.021)
  const scale=(a,r,z)=>[r*Math.sin(a),H-r*Math.cos(a),z]
  for(const radius of [R,r0]){
   const pts=Array.from({length:35},(_,j)=>new T.Vector3(...scale((j-17)*alpha/17,radius,.295)))
   const path=new T.CatmullRomCurve3(pts)
   k.mesh(new T.TubeGeometry(path,42,.016,8,false),gold)
  }
  for(let i=-12;i<=12;i++){
   const a=i*.0245
   k.rod(scale(a,1.205,.315),scale(a,i%3?1.301:1.373,.315),i===0?.01:.005,i===0?red:navy)
  }
  text('0',.121,.123,[0,H-1.479,.318],undefined,'#b6321d')
  text('右重',.217,.111,[-.344,H-1.432,.318],undefined,'#16415b')
  text('左重',.217,.111,[.344,H-1.432,.318],undefined,'#16415b')
  k.rod([0,-.261,.189],[0,-.261,columnZ],.043,brass)
  const beam=named(group([0,H,0]),'balance-beam'),guides=[]
  const aperture=[[.281,-.104],[1.723,.017],[.281,.154]].map(([x,y])=>new T.Vector2(x,y))
  let ribs
  const endPin=turning([
   [0,-.19,gold],[.087,-.19,gold],[.095,-.182,brass],[.095,-.174,brass],
   [.065,-.174,steel],[.065,-.096,steel],[.108,-.096,navy],[.118,-.087,navy],
   [.118,.087,navy],[.108,.096,navy],[.065,.096,steel],[.065,.174,steel],
   [.095,.174,brass],[.095,.182,brass],[.087,.19,gold],[0,.19,gold]
  ]).rotateX(Math.PI/2)
  for(const side of [-1,1]){
   const s=new T.Shape()
   s.moveTo(0,-.227);s.quadraticCurveTo(.957,-.171,arm,-.051);s.lineTo(arm,.082)
   s.quadraticCurveTo(.927,.164,0,.253)
   s.lineTo(0,.096);s.absarc(0,0,.096,Math.PI/2,-Math.PI/2,true);s.closePath()
   const hole=new T.Path(aperture)
   hole.closePath()
   s.holes.push(hole)
   const brace=shape(s,.117,brass,[0,0,.004],beam,.013)
   if(side<0)brace.rotation.y=Math.PI
   ribs??=beamRibs(brace.geometry,aperture,arm)
   for(const rib of ribs)k.mesh(rib,gold,[0,0,.013],beam).rotation.y=brace.rotation.y
   named(k.mesh(endPin,finish,[side*arm,0,0],beam),'end-pin-'+side)
   bolt([side*arm,0,.196],beam,.048)
   bolt([side*arm,0,-.196],beam,.048).rotation.y=Math.PI
   k.rod([side*1.871,.086,0],[side*2.337,.086,0],.027,steel,beam)
   fluted('x',.102,.109,brass,[side*2.224,.086,0],beam,21,gold)
   // These markers compare the equal arms without disturbing either pan.
   guides.push(named(k.ball(.039,basic('#42deef'),[0,0,.475],beam),'arm-guide-'+side))
  }
  const boss=turning([[.082,-.076,steel],[.188,-.076,brass],[.207,-.058,navy],
   [.207,.248,navy],[.188,.2675,brass],[.082,.2675,steel],[.082,-.076,steel]],56)
  named(k.mesh(boss.rotateX(Math.PI/2),finish,[0,0,0],beam),'beam-hub')
  cyl('z',.153,.123,gold,[0,0,.329],beam)
  ring('z',.108,.015,bronze,[0,0,.394],beam)
  bolt([0,0,.398],beam,.081)
  const needle=new T.Shape()
  needle.moveTo(0,-1.415);needle.lineTo(.036,-.38);needle.lineTo(.051,-.143);needle.lineTo(-.051,-.143);needle.lineTo(-.036,-.38);needle.closePath()
  named(shape(needle,.028,red,[0,0,.351],beam,.006),'balance-pointer')
  k.rod([0,.197,.17],[0,.437,.17],.038,brass,beam)
  cyl('y',.098,.113,brass,[0,.408,.17],beam)
  ring('y',.098,.021,gold,[0,.418,.17],beam)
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
    cyl('y',r,height,enamel,[0,height/2,0],o)
    for(const y of [.084,.916])ring('y',r,.015,gold,[0,y*height,0],o)
    cyl('y',r*.866,.054,navy,[0,height+.021,0],o)
    cyl('y',r*.542,.061,steel,[0,height+.063,0],o)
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
  soft([1.475,.117,.497],navy,[0,-1.45,.565],undefined,.056)
  const spares=[]
  for(const i of [0,1]){
   const button=named(group([i?.323:-.323,-1.347,.568]),'spare-'+i)
   spares.push(button)
   cyl('y',.158,.098,i?chrome:gold,[0,0,0],button)
   ring('y',.163,.017,black,[0,-.04,0],button)
   text(i?'5 g':'10 g',.215,.133,[0,.053,0],button,'#0a2d43',-Math.PI/2)
   k.bind(button,i?2:1,i?1-small:Math.min(10,n+1))
  }
  text('MASS    /    5 g',1.102,.154,[0,-1.736,.925])
  k.label('左盘物体',[0,-D+.69,0],'#00594d',pans[0])
  k.label((10*n+5*small)+' g',[0,-D+.475,0],'#924517',pans[1])
  k.label('支点',[0,H,.448],'#16475c')
  k.label('备用砝码',[.02,-1.322,.608],'#19445c')
  pack(beam);pack()
  const weights=pans[1].children.filter(o=>o.name.startsWith('weight-')||o.name==='fine-weight')
  assemblies(k,['支架与分度盘','支架固定中央支点。先确认空载时指针在中线，再比较带载时的偏转方向。'],
   [beam,'横梁与指针','两端吊点与支点等距。左盘下沉时，横梁下方的红色指针向右偏。等摆动减弱后再判断轻重。'],
   [pans[0],'左盘与吊架','左盘承载待测物。吊架能在横梁端部转动，所以横梁倾斜时盘面仍保持水平。'],
   [pans[0].getObjectByName('balance-specimen'),'待测物体','保持左盘物体不变，给右盘加减砝码。两边平衡时，读右盘所有砝码的总质量。'],
   [pans[1],'右盘与吊架','右盘放已知质量的砝码。两侧力臂相同，砝码越重，越能使右端下沉。'],
   [[...spares,...weights],'标准砝码','金色大砝码每枚 10 g，银色小砝码每枚 5 g。先用大砝码试配，再用小砝码处理最后的差额。'])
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
