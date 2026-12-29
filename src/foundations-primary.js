// Six small counting machines. Repeated parts share geometry and paint within
// a lesson. Each tick is reversible and depends only on the scrub position.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {cropShare,mixRatio} from './foundations.js'
import {measure} from './lesson-trace.js'
import {studyPart} from './study-part.js'
import {batchRigidParts} from './batches.js'
const {PI,sin,cos,min,max}=Math
const ink='#183a47',slate='#325764',rim='#8fbec0',mint='#3bc7b0',aqua='#02aaaf',pine='#08737b'
const orange='#f67334',papaya='#ffb435',ochre='#b7471d',cherry='#ed5655',lemon='#ffe568'
const milk='#fff6d9',white='#fffdf3',cloud='#ddece9',dark='#18323c'
const clamp=(a,l=0,h=1)=>min(h,max(l,a))
const ease=a=>{const t=clamp(a);return t*t*(3-2*t)}
const next=(x,low,high,d=1)=>x>=high?low:x+d
const named=(o,name)=>{o.name=name;return o}
const range=n=>Array.from({length:n},(_,i)=>i)
const center=(i,n,d)=>(i-(n-1)/2)*d
// Revolve one cross section per part. Repeated wheels and cells can then
// share a single mesh without filling the bores with overlapping cylinders.
function turned(profile,segments=20){
 return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments)
}
function toys(k){
 const models=new Map(),paints=new Map()
 const cached=(key,fn)=>{if(!models.has(key))models.set(key,fn());return models.get(key)}
 const paint=c=>{
  if(c.isMaterial)return c
  if(!paints.has(c))paints.set(c,k.mat(c,1,.075,.314))
  return paints.get(c)
 }
 const block=(x,y,z,b=.033)=>cached('b'+[x,y,z,b],()=>new RoundedBoxGeometry(x,y,z,1,min(b,.49*min(x,y,z))))
 const disk=(r,h,upright=false)=>cached('d'+[r,h,upright],()=>{
  const geom=new T.CylinderGeometry(r,r,h,32)
  return upright?geom:geom.rotateX(PI/2)
 })
 const sphere=r=>cached('s'+r,()=>new T.SphereGeometry(r,20,14))
 const tile=(size,c,v,p,b)=>k.mesh(block(...size,b),paint(c),v,p)
 const puck=(r,h,c,v,p)=>k.mesh(disk(r,h),paint(c),v,p)
 const bead=(r,c,v,p)=>k.mesh(sphere(r),paint(c),v,p)
 const copies=(geo,c,positions,p)=>{
  const o=new T.InstancedMesh(geo,paint(c),positions.length),mat=new T.Matrix4()
  for(const [i,v] of positions.entries())o.setMatrixAt(i,mat.makeTranslation(...v))
  p.add(o)
  return o
 }
 return {paint,block,disk,sphere,tile,puck,bead,copies}
}

// Each amber lamp remains the same object as it moves to a new socket.
function regroup(k,[a,b],step){
 k.grounded=true
 k.view([-.083,-.04,0,.076][step],.125,1.087)
 const {tile,puck,paint,copies,disk}=toys(k)
 const gap=10-a,left=b-gap,Y=.843,x=i=>center(i,10,.644)+(i<5?-.052:.052)
 const sockets=[],moving=[],lamps=[]
 const lens=new T.SphereGeometry(.219,32,14,0,2*PI,0,PI/2).rotateX(PI/2)
 const halo=turned([[.26,0],[.285,0],[.285,.55],[.28,.94],[.273,1],[.265,.94],[.26,.55],[.26,0]],48).rotateX(PI/2)
 const stands=k.group()
 studyPart(stands,'双排灯架','上下两排的灯座排得一样齐。数灯时先看上排，再看下排，每盏灯只数一次。')
 for(const side of [-1,1]){
  tile([.266,2.391,.25],slate,[side*2.672,-.29,-.51],stands,.049)
  tile([.165,.321,.06],mint,[side*2.672,0,-.355],stands,.027)
  studyPart(tile([.86,.207,.907],ink,[side*2.672,-1.589,-.28],stands,.079),
   '灯架底脚','两只底脚托住灯架。搬动橙灯时，灯架留在原处，可以用上下两排的位置对照着数。')
 }
 for(const row of [0,1]){
  const y=row?-Y:Y,c=row?orange:mint
  tile([6.953,1.285,.3365],ink,[0,y,-.21675],stands,.087)
  studyPart(tile([6.793,1.151,.245],milk,[0,y,.074],stands,.088),
   row?'下排十格板':'上排十格板',row?'从左向右数下排的橙灯。拿走几盏，就在板上留下几个新的空位。':'上排有十个灯位。青灯和空位加起来正好是十。')
  studyPart(tile([.056,.703,.021],row?ochre:pine,[0,y,.207],stands),'五格分界线','中间的短线把一排分成两个五格。看清五格再数另一边，就能很快知道一排还差几盏灯。')
  copies(disk(.049,.028),rim,[-1,1].flatMap(s=>[-1,1].map(t=>[s*3.275,y+t*.38,-.399])),stands)
  for(const side of [-1,1]){
   studyPart([-1,1].map(s=>tile([1.37,.059,.029],c,[side*1.679,y+s*.469,.211],stands,.013)),
    '五格色条','分界线左右各有一组色条。每组对着五个灯位，先找满五的那一组，再数另一组。')
   tile([4.64,.464,.046],slate,[0,y+side*.236,-.408],stands,.022)
  }
  // Paint the highlight into the curved lens so it cannot pierce the glass.
  const shade=lens.clone(),p=shade.attributes.position,colors=[]
  for(const j of range(p.count)){
   const d=Math.hypot((p.getX(j)+.076)/.052,(p.getY(j)-.106)/.036)
   colors.push(...new T.Color(c).lerp(new T.Color(white),ease(1.4-d)).toArray())
  }
  shade.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const light=k.mat(white,1,.075,.314)
  light.vertexColors=true;light.emissive.set(c);light.emissiveIntensity=.25
  for(const i of range(10)){
   const g=named(k.group([x(i),y,.207]),'port-'+row+'-'+i)
   if(row)studyPart(g,'下排灯座','这里原来放橙灯。移走几盏，就会多出几个空位。数留下的灯时，空位不用算进去。')
   else studyPart(g,'上排灯座','上排有十个位置。用青灯的盏数加上还空着的位置数，正好可以凑成十。')
   puck(.292,.0645,slate,[0,0,.02175],g)
   puck(.25,.012,dark,[0,0,.06],g)
   named(puck(.218,.012,rim,[0,0,.072],g),'socket')
   if(!row&&i>=a){
    const ring=k.mesh(halo,lemon,[0,0,.054],g)
    studyPart(ring,'待补空位圈','每个圈标出上排原来少的一盏灯。先数圈，再从下排拿出同样多的橙灯。')
    sockets.push(ring)
   }
   if(i>=5&&!row||i>=4&&row)k.bind(g,row,clamp(i+1,row?5:6,9))
   if(i>=(row?b:a))continue
   const g2=named(k.group([x(i),y,.301]),'lamp-'+row+'-'+i)
   g2.userData.row=row
   if(!row)studyPart(g2,'原有青灯','青灯表示第一个加数。把这一排先留在原位，看看再添几盏才能把十个灯座都填满。')
   else if(i>=left)studyPart(g2,'移到上排的橙灯','把这几盏橙灯移到上排，正好补满空位。它们原来已经算在下排里，总盏数没有变。')
   else studyPart(g2,'留在下排的橙灯','这些橙灯不用搬走。上排凑满十盏后，用十加上留下的盏数，就得到两排的总数。')
   const base=row?ochre:pine
   puck(.24,.092,base,[0,0,.03],g2)
   puck(.225,.04,row?papaya:mint,[0,0,.096],g2)
   const dome=k.mesh(shade,light,[0,0,.116],g2)
   dome.scale.z=.872
   lamps.push(g2)
   if(row&&i>=left)moving.push(g2)
   k.bind(g2,row,row?next(b,5,9):next(a,6,9))
  }
 }
 for(const c of [mint,orange]){
  const light=paint(c)
  light.emissive.set(c);light.emissiveIntensity=.25
 }
 k.label(step>=2?'上排凑成 10 盏':'青灯 '+a+' 盏',[x(2),Y+.256,.371],mint).pin=[-42,-41]
 k.label(step===0?'橙灯 '+b+' 盏':'留下 '+left+' 盏',[x(0),-Y-.252,.366],papaya).pin=[22,45]
 if(step<3)k.label(step===0?'还差 '+gap+' 盏':'移走 '+gap+' 盏',[0,.185,.152],lemon,step===0?sockets[gap-1]:moving[gap-1]).pin=step===0?[-14,-41]:[56,-15]
 const animate=u=>{
  const t=step<2?0:step===2?ease((u-.091)/.78):1
  // Keep the moving row in front of the last fixed lamp until the
  // leading replacement is almost directly above its own socket.
  const lift=step===1?ease(u*1.3)*.291:step===2?.291*(1-ease((t-.947)/.053))+.337*sin(t*PI):0
  for(const [j,l] of moving.entries()){
   l.position.set(x(left+j)*(1-t)+x(a+j)*t,Y*(2*t-1),.301+lift)
   // Keep the colour grouping visible while the selected lamps are held up.
   if(step===1)l.position.y+=.185*ease(u*1.3)
  }
  if(step===2)for(const l of moving)l.position.y+=.185*(1-t)
  for(const [i,o] of sockets.entries()){
   o.scale.z=step===0?.018+.021*sin(PI*clamp(u*1.33-i*.08)):.018
  }
  for(const [i,l] of lamps.entries()){
   const scale=step===3?1+.087*sin(PI*clamp(u*2.211-i*.067)):1
   l.scale.setScalar(scale)
   if(step===3)l.position.z=.285+.016*scale
  }
 }
 k.tick(animate);animate(0)
 // Keep each socket and travelling lamp as a separate picking target.
 batchRigidParts(k,k.root)
}

function share(k,[n,d],step){
 k.grounded=true
 k.view([-.201,-.123,-.053,.169][step],[.54,.666,.603,.59][step],1.033)
 const {tile,block,puck,copies}=toys(k),[q,r]=cropShare(n,d)
 const cols=Math.ceil(Math.sqrt(q)),rows=Math.ceil(q/cols),pitch=.454,w=pitch*d+1.026,spacing=1.467
 const scene=k.group([0,-.183,0]),vehicles=[],crates=[]
 scene.scale.setScalar(min(7.13/(cols*w),5.001/(rows*spacing+1.01),1.576))
 const crateSide=block(.162,.408,.455,.019)
 const wheelRadius=.176
 k.groundY=scene.position.y-wheelRadius*scene.scale.y-.012
 const axial=points=>turned(points).rotateX(PI/2)
 const tyre=axial([[.107,-.068],[.159,-.068],[wheelRadius,-.051],[wheelRadius,.051],[.159,.068],[.107,.068],[.107,-.068]])
 const sector=2*PI/tyre.parameters.segments,tread=2*wheelRadius*sin(sector/2)
 const rim=axial([[.044,-.07],[.082,-.07],[.089,-.076],[.107,-.076],[.107,.076],[.089,.076],[.082,.07],[.044,.07],[.044,-.07]])
 const axle=axial([[0,-.493],[.038,-.493],[.044,-.487],[.044,.487],[.038,.493],[0,.493]])
 const mount=new T.Shape()
 mount.moveTo(-.098,.06);mount.lineTo(-.077,-.027)
 mount.quadraticCurveTo(0,-.124,.077,-.027)
 mount.lineTo(.098,.06);mount.closePath()
 const bore=new T.Path()
 bore.absarc(0,0,.047,0,2*PI,true)
 mount.holes.push(bore)
 const bearing=new T.ExtrudeGeometry(mount,{depth:.414,bevelEnabled:false,curveSegments:8}).translate(0,0,-.207)
 const cargo=(p,i,x,loose=false)=>{
  const group=named(k.group([x,loose?.51:.513,0],p),'cargo-'+i)
  if(loose)studyPart(group,'剩余货箱','装满所有能装满的车以后，数一数留在台上的箱子。这个数就是除法里的余数。')
  else studyPart(group,'整车货箱','每辆车上的箱数都一样。用装满的车数乘每车的箱数，就能算出已经装车的货箱总数。')
  copies(crateSide,loose?papaya:orange,[[-.1225,0,0],[.1225,0,0]],group)
  tile([.083,.408,.455],loose?ochre:milk,[0,0,0],group,.009)
  tile([.361,.051,.017],ochre,[0,.119,.236],group)
  tile([.1,.078,.023],ink,[0,.103,.256],group)
  crates.push(group)
 }
 for(let i=0;i<q;i++){
  const row=Math.floor(i/cols),col=i%cols,items=min(cols,q-row*cols)
  const x=center(col,items,w),z=center(row,rows,spacing)-.453
  const truck=named(k.group([x,0,z],scene),'rover-'+i),deck=pitch*d,dx=.267
  studyPart(truck,'探测车','每辆装满的探测车代表一组。按每车能装的箱数分组，装满的车有几辆，商就是几。')
  k.bind(truck,1,next(d,2,5))
  const left=-deck/2-.033
  named(tile([deck+.607,.09,.598],ink,[0,.105,0],truck,.038),'chassis')
  tile([deck+.62,.139,.61],i===0?mint:aqua,[0,.2195,0],truck,.038)
  studyPart(named(tile([deck+.04,.02,.519],milk,[dx,.299,0],truck,.009),'load-bed'),
   '装货板','看车头后面的长板，货箱在这里排成一行。把每车箱数调大，板也跟着变长，就能多放几箱。')
  // A clear windshield and a pair of eyes distinguish the cab from the cargo.
  const cab=[tile([.522,.3415,.582],milk,[left,.45975,0],truck,.046),
   tile([.337,.216,.025],ink,[left-.026,.46,.3035],truck,.012),
   tile([.334,.169,.018],slate,[left,.478,-.3],truck,.008)]
  for(const sign of [-1,1])cab.push(puck(.038,.023,white,[left-.026+sign*.079,.469,.3275],truck))
  cab.push(tile([.376,.081,.437],pine,[left,.671,0],truck),
   tile([.114,.081,.092],cherry,[left-.07,.752,0],truck,.034))
  studyPart(cab,'驾驶室','找找车顶带红色小方块的驾驶室。每辆车只有一个驾驶室，数车头就能数出装满了几辆车。数货箱时要跳过车头。')
  const shafts=[-1,1].map(side=>[side*(deck/2+.061),0,0])
  const wheels=shafts.flatMap(([x])=>[[x,0,-.405],[x,0,.405]])
  const tyres=named(copies(tyre,dark,wheels,truck),'tyres')
  const rims=named(copies(rim,cloud,wheels,truck),'wheel-rims')
  vehicles.push({truck,x,wheels,tyres,rims})
  studyPart([named(copies(bearing,slate,shafts,truck),'axle-saddles'),
   named(copies(axle,pine,shafts,truck),'axles'),tyres,rims],
  '车轮与车轴','从车底看，一根车轴两头各有一个轮子。前后两根车轴托住同一辆车，车上的箱子合起来算一组。')
  for(const j of range(d))cargo(truck,i*d+j,dx+center(j,d,pitch))
 }
 const drop=named(k.group([0,0,(rows-1)*spacing/2+.858],scene),'remaining')
 studyPart(drop,'余货台','台上的格数正好等于一车能装的箱数。只要还有空格，剩下的货箱就不够再装满一辆。台上没有箱子时，余数是零。')
 k.bind(drop,0,next(n,8,24))
 named(copies(block(.18,.242,.509),ink,[-1,1].map(s=>[s*(d*pitch/2-.105),-.055,0]),drop),'stand-feet')
 tile([d*pitch+.187,.142,.719],slate,[0,.137,0],drop,.058)
 tile([d*pitch+.142,.08,.648],milk,[0,.248,0],drop,.035)
 for(const j of range(d)){
  const x=center(j,d,pitch)
  studyPart(tile([.407,.018,.455],j<r?papaya:rim,[x,.297,0],drop),
   '余货格','一格放一箱。数一数空格，就知道还差几箱能再装满一辆车。剩下的箱数加上空格数，正好是每车的箱数。')
  if(j<r)cargo(drop,q*d+j,x,true)
 }
 k.label(step===0?'每车 '+d+' 箱':'装满 '+q+' 辆',[-d*pitch*.5,.768,-.128],mint,vehicles[0].truck).pin=[-57,-36]
 k.label(r?'剩 '+r+' 箱':'正好装完',[d*pitch*.461,.316,.225],papaya,drop).pin=[66,19]
 const roll=new T.Matrix4(),standZ=drop.position.z
 const animate=u=>{
  for(const [i,g] of crates.entries()){
   const move=step===0?i<d:step===1?i>=d&&i<q*d:step===2?i>=q*d:false
   const phase=step===0?i/d:step===1?(i-d)/max((q-1)*d,1):step===2?(i-q*d)/max(r,1):i/n
   const t=ease((u-phase*.53)*2.427)
   g.position.y=(i<q*d?.513:.51)+(move?.379*(1-t):0)
  }
  // Count the loaded rovers with a short roll along their wheelbase.
  if(step===3||step===1&&q===1)for(const [i,{truck,x,wheels,tyres,rims}] of vehicles.entries()){
   const travel=-.095*sin(PI*clamp(3*u-i*2/q))
   // Pivot about the actual contacting tread vertex until its neighbour
   // reaches the floor. A circular approximation lifts a faceted tyre.
   const index=Math.round(-travel/tread),angle=Math.asin((-travel-index*tread)/wheelRadius)
   truck.position.x=x+travel
   truck.position.y=wheelRadius*(cos(angle)-1)
   roll.makeRotationZ(index*sector+angle)
   for(const [j,p] of wheels.entries()){
    roll.setPosition(...p)
    tyres.setMatrixAt(j,roll);rims.setMatrixAt(j,roll)
   }
   tyres.instanceMatrix.needsUpdate=rims.instanceMatrix.needsUpdate=true
  }
  drop.position.z=standZ+(step===2?.096*sin(PI*u):0)
 }
 k.tick(animate);animate(0)
}


// Real square metre cells. The rail centre-lines and corner posts lie on
// their outside boundaries, so one circuit measures exactly 2(a+b) units.
// A single batch of telescoping carriers joins the moving faces to the
// backing plate. The exposed height follows the scrub position in either direction.
function carriers(k,parent,count,width,depth,base,front){
 const geo=front?new T.BoxGeometry(width,depth,1):new T.BoxGeometry(width,1,depth)
 const batch=new T.InstancedMesh(geo,k.mat(slate),count)
 const matrix=new T.Matrix4()
 parent.add(batch)
 return (i,x,y,end)=>{
  const h=end-base,mid=base+h/2
  if(front)matrix.makeScale(1,1,h).setPosition(x,y,mid)
  else matrix.makeScale(1,h,1).setPosition(x,mid,y)
  batch.setMatrixAt(i,matrix)
  if(i===count-1){
   batch.instanceMatrix.needsUpdate=true
   batch.boundingBox=null
   batch.boundingSphere=null
  }
 }
}
function fence(k,[a,b],step){
 k.grounded=true
 k.view([.206,.092,.067,.23][step],[.756,.806,1.056,.869][step],1.025)
 const {tile,puck,copies,block}=toys(k),unit=min(6.1/a,4.185/b,1.32)
 const lawn=named(k.group([0,-.26,0]),'garden'),cells=[],posts=[]
 studyPart(lawn,'草地底板','围栏沿着长方形草地的四条边围成一圈。量周长看这一圈，求面积看圈内的草地。')
 lawn.scale.setScalar(unit)
 tile([a+.34,.25,b+.34],ink,[0,-.2085,0],lawn,.119)
 tile([a+.287,.165,b+.287],milk,[0,-.0015,0],lawn,.079)
 tile([a,.012,b],pine,[0,.087,0],lawn,.005)
 copies(block(a-.3,.064,.166),slate,[-1,1].map(s=>[0,-.3655,s*(b/2-.22)]),lawn)
 const lift=carriers(k,lawn,b,a-.204,.795,.093,false)
 // Small raised inlays share the tile's top plane.
 const petal=turned([[0,0],[.038,0],[.041,.01],[.037,.028],[.022,.038],[0,.042]],10)
 const centre=turned([[0,0],[.043,0],[.046,.018],[.042,.042],[.03,.054],[0,.06]],12)
 for(const i of range(a*b)){
  const row=Math.floor(i/a),col=i%a
  const cell=named(tile([.979,.114,.979],(row+col)%2?'#5acf8b':'#98d96e',[center(col,a,1),.157,center(row,b,1)],lawn,.045),'lawn-'+i)
  studyPart(cell,'草地方格','每格代表一平方米，有花和没花的格子一样大。数出每排有几格，再乘排数，就是草地面积。')
  cells.push(cell)
  if((2*row+col)%5===1){
   const color=(i%2)?milk:lemon
   copies(petal,color,range(5).map(j=>{
    const theta=2*PI*j/5
    return [.217+.089*cos(theta),.057,.206+.089*sin(theta)]
   }),cell)
   k.mesh(centre,orange,[.217,.057,.206],cell)
  }
 }
 const total=2*(a+b)
 function trace(distance){
  const s=distance%total
  const x=s<a?s:s<a+b?a:s<2*a+b?2*a+b-s:0
  const z=s<a?0:s<a+b?s-a:s<2*a+b?b:total-s
  return [x-a/2,z-b/2]
 }
 const rails=[named(k.group([0,0,0],lawn),'horizontal'),named(k.group([0,0,0],lawn),'vertical')]
 studyPart(rails[0],'横边围栏','前后两条横边一样长。数一条横边有几个一米长的间隔，再乘二，就是两条横边的总长。')
 studyPart(rails[1],'竖边围栏','左右两条竖边一样长。两条竖边和两条横边的长度加起来，就是围栏的周长，单位是米。')
 k.bind(rails[0],0,next(a,2,8));k.bind(rails[1],1,next(b,2,6))
 for(const j of range(total)){
  const [x,z]=trace(j),[x2,z2]=trace(j+1)
  const along=Number(z!==z2),corner=!(j&&j!==a&&j!==a+b&&j!==2*a+b)
  const level=corner?.71:.611,rail=rails[along]
  const g=named(k.group([x,.081,z],rail),'post-'+j)
  if(corner)studyPart(g,'转角立柱','四个角各有一根红顶立柱。沿着围栏走到这里就转弯，量相邻两边时共用同一根角柱。')
  else studyPart(g,'边上立柱','相邻两根立柱之间是一米。量一条边时要数柱子之间的间隔，两端的柱子都算上会多数一个。')
  // Offset the foot outwards so the full square can rise past the post.
  tile(along?[.066,.267,.147]:[.147,.267,.066],slate,
   along?[Math.sign(x)*.04,.1335,0]:[0,.1335,Math.sign(z)*.04],g,.011)
  const shaft=tile([.147,level-.301,.147],milk,[0,(level+.233)/2,0],g,.023)
  const cap=tile([.183,.068,.183],corner?cherry:ink,[0,level,0],g,.025)
  const segment=named(k.group([(x+x2)/2,0,(z+z2)/2],rail),'rail-'+j)
  if(along)segment.rotation.y=PI/2
  tile([.853,.094,.065],along?pine:ochre,[0,.43,0],segment,.011)
  tile([.853,.119,.088],along?aqua:papaya,[0,.571,0],segment,.014)
  posts.push({shaft,cap,level})
 }
 const token=named(k.group([0,.837,0],lawn),'walker')
 studyPart(token,'绕行标记','跟着标记沿四条边走一圈，回到出发点时停下。走过的总路程就是草地的周长。')
 const ring=turned([[.131,-.042],[.161,-.042],[.171,-.032],[.171,.032],[.161,.042],[.131,.042],[.131,-.042]],32)
 k.mesh(ring.rotateX(PI/2),ink,[0,0,0],token)
 puck(.131,.095,lemon,[0,0,0],token)
 const badge=turned([[0,0],[.064,0],[.06,.008],[.044,.015],[0,.019]])
 k.mesh(badge.rotateX(PI/2),cherry,[0,0,.0475],token)
 token.visible=step<2
 k.label('横边 '+a+' 米',[.096,.516,b/2],papaya,lawn).pin=[-34,32]
 k.label('竖边 '+b+' 米',[-a/2,.534,-.091],mint,lawn)
 if(step===1)k.label('一圈 '+total+' 米',[a/2,.622,-b/2],lemon,lawn)
 if(step>=2)k.label(a*b+' 个方格',[a/2-.316,.218,-.348],mint,lawn).pin=[75,-20]
 const animate=u=>{
  const [x,z]=trace(total*u)
  token.position.set(x,1.135+.043*sin(total*PI*u),z)
  if(step===1)for(const [i,{shaft,cap,level}] of posts.entries()){
   const rise=.076*sin(PI*clamp(total*u-i))
   shaft.scale.y=1+rise/(level-.301)
   shaft.position.y=(level+.233+rise)/2
   cap.position.y=level+rise
  }
  for(const [j,cell] of cells.entries()){
   const row=Math.floor(j/a)
   cell.position.y=.157+(step>=2?.115*sin(PI*clamp(u*(b+1)-row)):0)
   if(j%a===0)lift(row,0,cell.position.z,cell.position.y-.057)
  }
 }
 k.tick(animate);animate(0)
}

// Build a single self-lit, seven-segment numeral from its lit strokes. No
// texture or browser font is required for the decimal display.
function digits(k,text,h,c,p){
 const strokes={a:[0,1],b:[.5,.5],c:[.5,-.5],d:[0,-1],e:[-.5,-.5],f:[-.5,.5],g:[0,0]}
 const map=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
 const pts=[]
 let x0=-[...text].reduce((s,t)=>s+(t==='.'?.54:1.491),0)*.5
 const quad=(x,y,w,z)=>pts.push(x-w,y-z,0,x+w,y-z,0,x-w,y+z,0,x+w,y-z,0,x+w,y+z,0,x-w,y+z,0)
 for(const t of text){
  if(t==='.'){quad(x0+.268,-.932,.106,.106);x0+=.54;continue}
  for(const key of map[+t]){
   const [x,y]=strokes[key]
   quad(x0+.745+x,y,x?.083:.479,x?.447:.083)
  }
  x0+=1.491
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 const o=k.mesh(g,k.basic(c),[0,0,0],p);o.scale.setScalar(h/2)
 return o
}
function decimal(k,[a,b],step){
 k.view([.069,0,-.03,.052][step],.097,1.014)
 const {tile,puck,copies,disk,block}=toys(k),count=10*a+b,d=.372
 const printed=(text,height,color,parent)=>{
  const glyph=digits(k,text,height,color,parent)
  Object.assign(glyph.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  return glyph
 }
 const face=named(k.group([-1.006,0,0]),'hundred')
 studyPart(face,'百格板','把整块板看作 1，横着分十格，竖着也分十格。每一小格都占整块板的百分之一。')
 tile([4.326,4.287,.31],pine,[0,0,-.1905],face,.061)
 tile([4.181,4.153,.205],milk,[0,0,.067],face,.049)
 studyPart(tile([3.831,3.833,.099],slate,[0,0,.219],face,.041),
  '方格底衬','灰色底衬把方格之间的细缝衬出来。沿着细缝看，横着有十列，竖着有十行。')
 const lift=carriers(k,face,100,.277,.277,.2685,true)
 studyPart(face.children.at(-1),'方格托柱','每个小方格后面有一根托柱。托柱把要数的方格向前推，方格所在的行和列保持不变。')
 const panel=k.group([2.201,0,.001]),cells=[]
 studyPart(panel,'数位面板','上面的按键管整行，下面的按键管零散小格。把它们的数从上到下写在小数点后面。')
 tile([1.872,3.514,.258],ink,[0,0,-.207],panel,.055)
 tile([1.74,3.441,.193],mint,[0,0,.0185],panel,.052)
 tile([1.642,3.279,.12],milk,[0,0,.175],panel,.049)
 studyPart(tile([1.483,.891,.1485],dark,[0,.957,.30925],panel,.064),
  '小数显示窗','看黑色窗口里的小数。整行的数写在小数点后第一位，零散小格的数写在第二位。')
 // Each strap spans the .108 gap between the two flat side walls.
 for(const s of [-1,1]){
  studyPart([tile([.023,.356,.126],slate,[2.1745,s*.983,-.195],face,.007),
   tile([.062,.397,.152],mint,[2.217,s*.983,-.195],face,.014),
   tile([.023,.356,.126],slate,[2.2595,s*.983,-.195],face,.007)],
  '面板连接扣','两个连接扣把百格板和数位面板固定在一起。按键上每个数字都对应左边的一组方格。')
 }
 for(const [group,w,h,z] of [[face,3.89,3.84,-.3455],[panel,1.445,3.065,-.336]]){
  studyPart([tile([w,h,.052],group===face?slate:pine,[0,0,z-.026],group,.025),
   copies(disk(.043,.019),rim,[-1,1].flatMap(s=>[-1,1].map(t=>[s*(w/2-.095),t*(h/2-.095),z-.0615])),group)],
  '背盖与固定钉','背盖封住两块板的背面。四角的固定钉只用来装配，读小数时数正面的方格。')
 }
 const output=named(k.group([0,.957,.3835],panel),'decimal-value')
 output.userData.value=(count/100).toFixed(2)
 studyPart(output,'小数读数','小数点后第一位表示几个十分之一，第二位表示几个百分之一。没有整行时，第一位要写 0。')
 printed(output.userData.value,.456,'#bbfff1',output)
 for(const [row,value,c,bright] of [[0,a,pine,mint],[1,b,ochre,papaya]]){
  const yy=.011-.943*row
  const button=named(k.group([0,yy,.2935],panel),'button-'+row)
  if(row)studyPart(button,'百分位按键','这个数表示整行之外还要涂几格。从 0 调到 1，百格板就多涂一格，读数增加 0.01。')
  else studyPart(button,'十分位按键','这个数表示要涂满几行。每多一整行，就多十个小格，也就是多了一个十分之一。')
  k.bind(button,row,next(value,0,9))
  tile([1.323,.763,.117],row?'#ffd5b0':'#abe2d6',[0,0,0],button,.051)
  puck(.3,.071,c,[.259,0,.094],button)
  puck(.254,.0655,bright,[.259,0,.16225],button)
  tile([.262,.067,.017],dark,[.259,0,.2035],button)
  copies(block(.067,.0975,.017,.007),dark,[-1,1].map(s=>[.259,s*.08225,.2035]),button)
  studyPart(printed(String(value),.403,ink,k.group([-.332,0,.0585],button)),
   row?'零散格数':'整行数',row?'下键旁的数字记录整行以外又涂了几格。每一格是一个百分之一。':'上键旁的数字记录涂满了几行。每一行是十个小格，表示一个十分之一。')
 }
 for(const i of range(100)){
  const row=Math.floor(i/10),col=i%10
  const state=row<a?'row':i<count?'unit':'blank'
  const c=state==='row'?aqua:state==='unit'?orange:(row+col)%2?cloud:'#e8eeea'
  const tileGroup=named(k.group([center(col,10,d),-center(row,10,d),.311],face),'cell-'+i)
  tileGroup.userData.state=state
  if(state==='row')studyPart(tileGroup,'整行色块','每一整行有十个涂色小格。数一数有几个整行，就知道小数的十分位上写几。')
  else if(state==='unit')studyPart(tileGroup,'零散色块','这些小格还没有凑成一整行。一个小格表示 0.01，数出的格数写在百分位上。')
  else studyPart(tileGroup,'未涂色的格子','空白格也属于百格板。涂色格数加上空白格数总是 100，可以用来检查有没有数漏。')
  tile([.346,.346,.088],c,[0,0,.021],tileGroup,.04)
  if(state!=='blank')tile([.197,.027,.013],state==='row'?mint:papaya,[0,.092,.0715],tileGroup)
  // Tap a row to set its count. The partial row edits the units directly.
  if(row===a)k.bind(tileGroup,1,col<9?(col+1===b?col:col+1):9)
  else k.bind(tileGroup,0,row===a-1?row:min(row+1,9))
  cells.push(tileGroup)
 }
 const peg=turned([[0,0],[.036,0],[.036,.011],[.028,.025],[.018,.032],[0,.036]]).rotateX(PI/2)
 for(const i of [0,5,10]){
  for(const side of [-1,1])studyPart(k.mesh(peg,pine,[side*1.997,(i-5)*d,.1695],face),'半板定位点','两侧中间的小圆点正好对着第五行和第六行之间。上面五行共五十格，涂满就是 0.50。')
 }
 k.label('每行 10 格',[-1.567,1.66,.39],mint,face)
 k.label('整行 '+a,[.433,.032,.458],mint,panel)
 k.label('再添 '+b+' 格',[.433,-.884,.458],papaya,panel)
 const animate=u=>{
  for(const [i,o] of cells.entries()){
   const j=step===0?i%10:step===1?Math.floor(i/10):step===2?i%10:Math.floor(i/10)
   const active=step===0?i<10:step===1?i<10*a:step===2?i>=10*a&&i<count:i<count
   o.position.z=.311+(i<count?.052:0)+(active?.117*sin(PI*clamp(u*5-j*.434)):0)
   lift(i,o.position.x,o.position.y,o.position.z-.023)
  }
 }
 k.tick(animate);animate(0)
 // Reuse the face and inlay meshes without changing individual cell controls.
 batchRigidParts(k,k.root)
}


// The rigid piece translates one base length. Both extrusions use the same
// scene unit and exact polygon vertices, without a bevel changing the outline.
function area(k,[a,h,d],step){
 if(step===2)k.frameTimes=[0,.873,1]
 k.view([-.056,-.201,-.073,.057][step],[.049,.153,.092,.053][step],1.026)
 const {tile,bead,puck}=toys(k)
 const u=min(6.475/(a+3),3.266/h,.893),x0=-(a+3)*u/2,y0=-h*u/2
 const x=i=>x0+i*u,y=i=>y0+i*u
 function solid(points,name,c){
  const shape=new T.Shape(points.map(([i,j])=>new T.Vector2(x(i),y(j))))
  const geom=new T.ExtrudeGeometry(shape,{depth:.261,bevelEnabled:false})
  const mesh=named(k.mesh(geom,[k.mat(c,1,.074,.42),k.mat(c===orange?ochre:pine,1,.143,.31)],[0,0,-.13]),name)
  mesh.userData.vertices=points.map(([i,j])=>[x(i),y(j)])
  return mesh
 }
 const body=solid([[d,0],[a,0],[a+d,h],[d,h]],'trapezoid',aqua)
 const wedge=solid([[0,0],[d,0],[d,h]],'triangle',orange)
 studyPart(body,'留在原处的梯形','沿高切开平行四边形后，这一块留在原处。它的右边有一条斜边，正好能与移来的三角形贴合。')
 studyPart(wedge,'平移三角形','把左边切下的直角三角形向右平移一个底边长，补到右边。拼片没有变大或变小，面积也不变。')
 k.bind(body,1,next(h,2,5));k.bind(wedge,2,next(d,1,3))
 // The horizontal gauge follows the choice of the original or transformed base.
 const gauge=named(k.group(),'base-ruler'),vertical=named(k.group(),'height-ruler')
 studyPart(gauge,'底边标尺','相邻刻线之间表示一厘米。标尺跟着底边换位置，比较拼图前后的长度，看看它们是否相等。')
 studyPart(vertical,'高度标尺','从底边向上数到对边，每一格是一厘米。读出的高度就是拼成长方形后的宽。')
 k.bind(gauge,0,next(a,4,8));k.bind(vertical,1,next(h,2,5))
 tile([u*a+.12,.17,.12],ink,[x(a*.5),y0-.253,0],gauge,.018)
 tile([.16,u*h+.13,.123],ink,[x(d)-.278,y(h*.5),.206],vertical,.018)
 // Front and back graduations sit on their own flat faces.
 for(const i of range(a+1)){
  const length=i===0||i===a?.128:.075
  studyPart([-1,1].map(s=>tile([.029,length,.018],lemon,[x(i),y0-.189-length/2,s*.069],gauge,.006)),
   '底边刻度','底尺两端的长刻线对着底边的两个端点。数两条长线之间有几个间隔，就知道底边有几厘米。')
 }
 for(const j of range(h+1)){
  const length=j===0||j===h?.118:.071
  studyPart([-1,1].map(s=>tile([length,.031,.018],milk,[x(d)-.219-length/2,y(j),.206+s*.0705],vertical,.006)),
   '高度刻度','从下端的长刻线数到上端的长刻线。每个间隔是一厘米，量出的是两条平行边之间的垂直距离。')
 }
 const line=(a,b,c,r=.016,g)=>k.rod(a,b,r,c,g)
 // The altitude and right-angle marker are anchored to the *true* foot.
 // Keep all of the strip on the retained piece. Its left edge is the cut.
 const cut=[k.box([.045,h*u,.016],ink,[x(d)+.0225,0,.139])]
 const strip=(left,right,bottom,top,c)=>k.box([right-left,top-bottom,.012],c,[(left+right)/2,(bottom+top)/2,.137])
 studyPart(strip(x(d)+.045,x(a),y0,y0+.027,pine),'保留的底边段','从垂足到原来底边的右端，这一段不动。右边补上三角形的短底边后，底边总长和原来一样。')
 const side=.336*u
 studyPart([strip(x(d)+.045,x(d)+side,y0+side-.039,y0+side,milk),
  strip(x(d)+side-.039,x(d)+side,y0+.027,y0+side-.039,milk)],'垂足直角标记','小方角标出高和底边垂直。求平行四边形面积时，底要乘对应的高，不能乘旁边的斜边长。')
 for(const i of range(h*3))cut.push(k.box([.033,.64*u/3,.008],lemon,[x(d)+.0225,y((i+.32)/3),.151]))
 studyPart(cut,'沿高的剪切线','沿着这条线从上面的顶点剪到底边，能剪下一个直角三角形。拼好后，这条高就是长方形的左边。')
 // Faint dotted guides stay behind the moving triangle.
 if(step===1||step===2){
  const target=[]
  for(const j of range(h*3))target.push(line([x(a+d),y(j/3),-.16],[x(a+d),y((j+.5)/3),-.16],slate,.019))
  for(const j of range(d*3))target.push(line([x(a+j/3),y0,-.16],[x(a+(j+.5)/3),y0,-.16],slate,.019))
  studyPart(target,'拼片落位线','虚线提示三角形移到右边后两条直角边的位置。对齐后，原图右下方的空缺正好补满。')
 }
 if(step===3){
  const grid=[]
  for(let i=1;i<a;i++)grid.push(strip(x(d+i)-.009,x(d+i)+.009,y0+(d+i<=a?.027:0),y(h),milk))
  for(let j=1;j<h;j++)for(let i=0;i<a;i++){
   grid.push(strip(x(d+i)+(i?.009:.045),x(d+i+1)-(i+1<a?.009:0),y(j)-.009,y(j)+.009,milk))
  }
  studyPart(grid,'平方厘米网格','每个小正方形的面积是一平方厘米。每行格数乘行数，就是底乘高，也就是原来平行四边形的面积。')
 }
 const grip=named(k.group([x(d),y(h),.216]),'offset-handle')
 studyPart(grip,'错位手柄','左右拖动手柄，改变上下两条边错开的距离。只要底和高不变，重新拼出的长方形就一样大。')
 k.dragXY(grip,Object.assign(px=>({2:clamp(Math.round((px-x0)/u),1,3)}),{planeZ:grip.position.z}))
 puck(.164,.052,ink,[0,0,-.026],grip);puck(.118,.093,lemon,[0,0,.0465],grip)
 for(const i of [-1,0,1])tile([.014,.084,.021],ink,[i*.04,0,.1035],grip)
 const post=studyPart(k.group([x(d)+.09,y(h)-.075,.1475]),'手柄滑座','滑座固定在留下的梯形上。剪开后，它把手柄送到上边之外，给平移的三角形让路。')
 const slide=tile([.065,1,.033],slate,[0,0,0],post,.008)
 tile([.083,.062,.033],papaya,[0,-.031,0],post,.009)
 const marker=named(bead(.079,lemon,[x(d),y(h),.419]),'cut-marker')
 studyPart(marker,'剪切光点','光点沿高从上面的顶点走到底边，画出剪开的路线。剪下的三角形接下来会移到右边。')
 if(step===0)measure(k,[[x(0),y0,.412],[x(d),y0,.412],[x(d),y(h),.412]],{color:orange})
 if(step===3)measure(k,[[x(d),y0,.412],[x(d+a),y0,.412],[x(d+a),y(h),.412],[x(d),y(h),.412],[x(d),y0,.412]])
 marker.visible=step===1
 k.label('底 '+a+' cm',[x(a*.56),y0-.253,.077],papaya,gauge).pin=[-37,37]
 k.label('高 '+h+' cm',[x(d)-.278,.142,.21],mint,vertical)
 if(step<2)k.label('错开 '+d+' cm',[0,0,.117],lemon,grip)
 else k.label(step===2?'平移 '+a+' cm':a*h+' cm²',[x(d*.71),y(h*.293),.28],papaya,wedge)
 const animate=t=>{
  // Complete the cut before lifting. Keep the whole underside above the
  // hardware while translating, then seat it only after exact alignment.
  const s=step===3?1:step===2?ease((t-.12)/.753):0
  const clear=step===1?ease(t/.65):step===2?1-ease((s-.79)/.21):0
  vertical.position.x=-clear*d*u
  grip.position.y=y(h)+.212*clear
  const length=.075+.212*clear
  slide.scale.y=length;slide.position.y=length/2
  wedge.position.x=s*a*u
  wedge.position.z=-.13+(step===2?.37*ease(t/.12)*(1-ease((t-.873)/.127))+.085*sin(s*PI):0)
  gauge.position.x=s*d*u
  marker.position.y=y(h*(1-ease(t)))
 }
 k.tick(animate);animate(0)
 batchRigidParts(k,k.root)
}

function ratio(k,[n,r],step){
 k.grounded=true
 k.view([.123,.051,-.02,.081][step],[.818,.991,.833,.902][step],1.068)
 const {tile,disk,copies}=toys(k),[a,b]=mixRatio(n,r)
 const cols=a%4===0?4:3,rows=a/cols,pitch=.432,w=cols*pitch+.333,depth=rows*pitch+.293
 const packs=[],world=named(k.group([0,-.18,0]),'supply')
 world.scale.setScalar(min(6.989/((r+1)*w+.64),4.21/(depth+.802),1.389))
 // Each cradle has a real opening around the flat negative end. A single
 // raised cross avoids overlapping the two top faces of the old strokes.
 const socket=turned([[.167,0],[.191,0],[.191,.047],[.184,.054],[.167,.054],[.167,0]])
 const cap=turned([[0,0],[.165,0],[.165,.059],[.153,.071],[0,.071]])
 const button=turned([[0,0],[.078,0],[.078,.043],[.071,.05],[0,.05]],16)
 const negative=new T.CylinderGeometry(.149,.149,.03,20)
 const insulator=new T.CylinderGeometry(.146,.146,.036,20)
 const cross=new T.Shape()
 const arm=.049,bar=.012
 cross.moveTo(-arm,bar)
 for(const [x,y] of [[-bar,bar],[-bar,arm],[bar,arm],[bar,bar],[arm,bar],[arm,-bar],
  [bar,-bar],[bar,-arm],[-bar,-arm],[-bar,-bar],[-arm,-bar]])cross.lineTo(x,y)
 cross.closePath()
 const plus=new T.ExtrudeGeometry(cross,{depth:.009,bevelEnabled:false}).rotateX(-PI/2)
 // Match the raised minus to four complete facets of the battery wall.
 const body=disk(.163,.379,true),arc=2*PI/body.parameters.radialSegments
 const edgePoint=(j,radius)=>new T.Vector2(radius*sin(j*arc),-radius*cos(j*arc))
 const stripe=new T.Shape([...range(5).map(j=>edgePoint(j-2,.163)),...range(5).map(j=>edgePoint(2-j,.166))])
 const dash=new T.ExtrudeGeometry(stripe,{depth:.022,bevelEnabled:false}).rotateX(-PI/2).translate(0,-.011,0)
 // Extrude a sloped nameplate with a flat back against the tray wall.
 const tilt=-.416,half=.098,reach=.115,offset=half*Math.tan(tilt)
 const profile=new T.Shape([new T.Vector2(0,-half),new T.Vector2(-reach+offset,-half),
  new T.Vector2(-reach-offset,half),new T.Vector2(0,half)])
 const plateShape=new T.ExtrudeGeometry(profile,{depth:.761,bevelEnabled:false}).rotateY(PI/2).translate(-.3805,0,0)
 for(let i=0;i<r+1;i++){
  const side=i?1:-1,c=i?orange:aqua,light=i?papaya:mint,edge=i?ochre:pine
  const g=named(k.group([0,0,0],world),'pack-'+i)
  g.userData.team=side<0?'甲':'乙'
  if(i===0)studyPart(g,'甲队托盘','甲队只拿一盘，表示比的前一项是 1。算出每份有多少节，就知道甲队分到多少节。')
  else studyPart(g,'乙队托盘','乙队拿的盘数就是比的后一项。把乙队的盘数和甲队的一盘相加，就得到总份数。')
  k.bind(g,i?1:0,i?next(r,2,3):next(n,24,60,12))
  packs.push(g)
  tile([w-.093,.262,depth],edge,[0,-.1165,0],g,.028)
  tile([w-.166,.066,depth-.076],milk,[0,.0475,0],g,.026)
  const bed=named(tile([w-.27,.0755,depth-.181],slate,[0,.11825,0],g,.031),'cell-bed')
  const pts=range(a).map(j=>[center(j%cols,cols,pitch),center(Math.floor(j/cols),rows,pitch)])
  const at=y=>pts.map(([x,z])=>[x,y,z])
  const seats=named(copies(socket,ink,at(.156),g),'cell-sockets')
  studyPart([bed,seats],'电池定位板','圆座把电池排成整齐的几行，一座放一节。比较各盘的圆座数，只有每盘装得一样多，才能用盘数表示份数。')
  const bases=named(copies(negative,rim,at(.171),g),'negative-ends')
  const cells=named(copies(body,c,at(.3755),g),'batteries-'+i)
  cells.userData.count=a
  const minus=named(copies(dash,white,at(.262),g),'negative-marks')
  const batteries=[cells,
   named(copies(cap,light,at(.565),g),'cell-collars'),
   named(copies(insulator,milk,at(.654),g),'insulating-discs')]
  studyPart([bases,minus,
   named(copies(button,edge,at(.672),g),'positive-ends'),
   named(copies(plus,white,at(.722),g),'positive-marks')],
  '电池两极','顶端的加号标出正极，侧面靠近底端的减号标出负极。一对标记属于同一节电池，核对每份节数时只数加号就够了。')
  if(i===0)studyPart(batteries,'甲队电池','从上方看，每个加号对应一节电池。数一排有几节，再乘排数，就能核对甲队这一份。')
  else studyPart(batteries,'乙队电池','乙队每盘的电池数都和甲队那一盘相同。用每盘的节数乘乙队的盘数，就得到乙队的电池总数。')
  // The repeated equal trays are the "parts" of a ratio. Their contents are
  // shown individually rather than replaced with a generic battery icon.
  const plate=k.mesh(plateShape,edge,[0,-.114,depth/2],g)
  const tally=k.group([0,-.114,depth/2+reach],g)
  studyPart([plate,tally],'每份节数','盘前的数字表示这一盘有多少节电池。所有盘的数字都应该相同，加起来应当等于电池总数。')
  tally.rotation.x=tilt
  const lettering=digits(k,String(a),.166,white,tally).material
  lettering.polygonOffset=true;lettering.polygonOffsetFactor=-1;lettering.polygonOffsetUnits=-1
 }
 k.label('甲队 · '+(step===3?a+' 节':'1 份'),[-.131,.731,-depth*.377],mint,packs[0]).pin=[-23,-42]
 k.label('乙队 · '+(step===3?b+' 节':r+' 份'),[.131,.731,-depth*.377],papaya,packs[r]).pin=[21,-42]
 if(step===2)k.label('每份 '+a+' 节',[0,.252,depth*.464],lemon,packs[1]).pin=[22,54]
 const animate=t=>{
  for(const [i,p] of packs.entries()){
   const s=step===3?ease(t*1.4):0
   p.position.x=center(i,r+1,w)+(i?1:-1)*(.159+.121*s)
   p.position.z=step===0?.042*sin(PI*clamp(t*(r+1)-i)):
    step===1?.173*sin(PI*clamp(t*(r+2)-i)):i===0?.243*(step===2?ease(t*1.674):1-s):0
  }
 }
 k.tick(animate);animate(0)
}
export const primaryModels={regroup,share,fence,decimal,area,ratio}

