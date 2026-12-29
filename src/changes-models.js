import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {batchRigidParts} from './batches.js'
import {studyPart} from './study-part.js'
import {heatBudget,phaseBudget,entities,instantaneousRates,elements,respirationCounts,plantBudget,lastCount,lightBudget,powerOfTen} from './changes.js'

const {PI,sin,cos,sqrt}=Math,turn=PI*2
const v=p=>new T.Vector3(...p),seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const line=(n,fn)=>seq(n+1,i=>fn(i/n))
const azure='#0875df',cyan='#02afc7',mint='#07aa85',leaf='#50b728',lime='#a8d534'
const gold='#ffb417',amber='#ff7419',red='#ee3954',grape='#8653de',violet='#c536bd'
const ice='#a6f5ff',pearl='#e3f2f4',navy='#1a3958',ink='#0e243f',steel='#627c94',silver='#b5cfda'
const bounded=(v,min,max)=>Math.max(min,Math.min(max,v))
const fit=(n,min,max)=>bounded(Math.round(n),min,max)
const plus=x=>x>0?'+'+x:String(x),fmt=x=>Number(x.toFixed(2))
function part(k,name,pos=[0,0,0],parent){
 const g=k.group(pos,parent);g.name=name;return g
}
// Batch in the owner's coordinates once. Picking and inspection still use
// the source nodes, and the whole owner can move without matrix uploads.
function fixedChildren(root){
 batchRigidParts({root},root)
}
function orb(k,g,p,size,color,quality=17){
 const o=k.mesh(new T.SphereGeometry(1,quality,Math.ceil(quality*.68)),color,p,g)
 if(typeof size==='number')o.scale.setScalar(size)
 else o.scale.set(...size)
 return o
}
function ring(k,g,p,radius,width,m,face=false){
 const r=k.mesh(new T.TorusGeometry(radius,width,9,68),m,p,g)
 if(!face)r.rotation.x=-PI/2
 return r
}
function ax(k,g,p,r,h,m,top=r,n=36){
 return k.mesh(new T.CylinderGeometry(top,r,h,n),m,p,g)
}
function tubeShape(points,r,detail){
 const path=new T.CatmullRomCurve3(points.map(v))
 return new T.TubeGeometry(path,detail,r,8)
}
function pipe(k,g,points,r,m,detail=32){
 return k.mesh(tubeShape(points,r,detail),m,[0,0,0],g)
}
function rack(k,g,p,width,depth,color){
 const [x,y,z]=p
 k.soft([width,.141,depth],navy,[x,y,z],g,.059)
 k.soft([width-.072,.064,depth-.057],silver,[x,y+.083,z],g,.031)
 k.soft([width-.257,.033,.036],color,[x,y+.012,z+depth*.486],g,.012)
 for(const a of [-1,1])for(const b of [-1,1]){
  ax(k,g,[x+.396*width*a,y-.086,z+.324*depth*b],.079,.073,ink)
 }
}
function cue(k,g,p,color,forms={}){
 const cursor=part(k,'刻度指针',p,g)
 forms.knob??=new T.CylinderGeometry(.128,.106,.086,26)
 forms.stud??=new T.SphereGeometry(1,17,12)
 forms.rim??=new T.TorusGeometry(.098,.013,9,68)
 k.mesh(forms.knob,navy,[0,0,.087],cursor).rotation.x=PI/2
 k.mesh(forms.stud,color,[0,0,.159],cursor).scale.set(.079,.079,.043)
 k.mesh(forms.rim,silver,[0,0,.129],cursor)
 return cursor
}
function beadBatch(k,g,name,coords,size,color,shape){
 if(!coords.length)return
 const batch=new T.InstancedMesh(shape??new T.SphereGeometry(1,11,7),k.mat(color,1,.16,.314),coords.length)
 const o=new T.Object3D()
 o.scale.set(...size)
 coords.forEach((p,i)=>{o.position.set(...p);o.updateMatrix();batch.setMatrixAt(i,o.matrix)})
 batch.name=name;g.add(batch);return batch
}
function turned(k,g,p,profile,m,n=48){
 return k.mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),m,p,g)
}
function waterGauge(k,station,x,y,r,h,fill){
 const base=part(k,'刻度筒',[x,y,0],station),bore=r-.026
 // The working scale ends below the rounded rim. Keep the water-facing
 // wall and the last graduation at the full five-kilogram height.
 const glass=k.mat('#50c5fa',.083,.19,.102)
 const wall=k.mesh(new T.CylinderGeometry(bore,bore,h,64,1,true),glass,[0,h/2,0],base)
 const shell=turned(k,base,[0,0,0],[
  [bore,h],[bore,h+.076],[r-.015,h+.094],[r+.012,h+.094],[r+.025,h+.08],
  [r+.022,h+.059],[r,h+.039],[r,.019],[r-.018,-.026],[r-.07,-.045],
  [r-.096,-.039],[0,-.039],[0,0],[bore,0]
 ].reverse(),glass,64)
 wall.renderOrder=shell.renderOrder=2
 const rim=new T.TorusGeometry(r+.01,.017,8,64)
 k.mesh(rim,steel,[0,h+.075,0],base).rotation.x=-PI/2
 k.mesh(rim,steel,[0,.021,0],base).rotation.x=-PI/2
 k.rod([-.68*r,.09,.744*r],[-.68*r,h+.025,.744*r],.013,k.basic('#ffffff',.81),base)
 const inkMat=k.mat(navy),graduations=[]
 for(const [first,angle] of [[1,.179],[2,.312]]){
  const marks=new T.InstancedMesh(new T.TorusGeometry(r+.005,.011,6,9,angle),inkMat,5)
  const pose=new T.Matrix4().makeRotationFromEuler(new T.Euler(PI/2,0,PI/2-.228-angle))
  for(let i=0;i<5;i++)marks.setMatrixAt(i,pose.setPosition(0,h*(first+2*i)/10,0))
  base.add(marks)
  graduations.push(marks)
 }
 // One surface for the water line, shared by the level control and the
 // open liquid cylinder. A small curved edge remains below the glass lip.
 const level=part(k,'液面',[0,fill,0],base),radius=bore-.002
 const liquid=k.mesh(new T.CylinderGeometry(radius,radius,fill,64,1,true),k.mat(cyan,.276,.09,.13),[0,fill/2,0],base)
 liquid.name='液柱';liquid.renderOrder=1
 const floor=k.mesh(new T.CircleGeometry(radius,64),liquid.material,[0,-fill/2+.001,0],liquid)
 floor.rotation.x=PI/2;floor.renderOrder=1
 const surface=k.mesh(new T.CircleGeometry(radius-.012,64),k.mat(cyan,.34,.19,.171),[0,0,0],level)
 surface.rotation.x=-PI/2;surface.renderOrder=1
 k.mesh(new T.TorusGeometry(radius-.015,.015,8,64),cyan,[0,0,0],level).rotation.x=-PI/2
 return {base,level,liquid,graduations}
}
function heatcap(k,[mass,Q],step){
 k.grounded=true
 const {capacity,rise,final}=heatBudget(mass,Q)
 const x=-.887,y=-1.148,h=2.431,r=.995
 const station=part(k,'水的热容')
 studyPart(station,'吸热实验台','左侧盛水，右侧显示末温。本题只统计水净吸收的热量，不把容器的吸热算进去。')
 rack(k,station,[-.144,-1.537,0],4.571,2.517,amber)
 ax(k,station,[x,-1.345,0],1.127,.154,steel)
 ax(k,station,[x,-1.2305,0],1.113,.075,navy)
 ring(k,station,[x,-1.237,0],1.111,.024,amber)
 const fill=h*mass/5
 const {base,level,liquid}=waterGauge(k,station,x,y,r,h,fill)
 studyPart(base,'盛水刻度筒','筒壁的刻线帮助比较水量。这里按水的质量标示液面高低，计算时用千克作单位。')
 studyPart(level,'水面标记','合拢后点选水面切换水的质量。保持净吸热量不变，水面越高，右侧的温升越小。')
 studyPart(liquid,'受热的水','每千克水升温 1 ℃ 约需吸热 4.2 kJ。把这个数乘水的千克数，就得到这份水的热容数值。')
 k.bind?.(level,0,mass===5?1:mass+1)
 // A common spine supports the five independent mass keys.
 k.box([.177,2.705,.097],steel,[-2.229,-.0695,-.265],station)
 k.soft([.307,.094,.531],navy,[-2.229,-1.375,-.058],station,.023)
 const idle=k.mat(silver,.452)
 for(let i=1;i<=5;i++){
  const g=part(k,'质量格',[-2.229,y+h*(i-.5)/5,0],station)
  studyPart(g,'质量格','左侧每个蓝格代表 1 kg 水。合拢后点选不同高度的格子，看水量和热容如何一起变化。')
  k.soft([.283,.437,.441],i<=mass?azure:idle,[0,0,0],g,.037)
  k.soft([.123,.053,.023],i===mass?gold:pearl,[0,0,.225],g,.012)
  k.bind?.(g,0,i)
 }
 const turns=line(123,t=>{
  const theta=turn*(2.871*t+.204),radius=.149+.653*t
  return [radius*cos(theta),.106,radius*sin(theta)]
 })
 const terminals=[turns[0],turns.at(-1)].map(([u,,w])=>[u,.019,w])
 const coil=pipe(k,base,[terminals[0],...turns,terminals[1]],.044,amber,157)
 coil.name='热量示意线'
 for(const [u,,w] of terminals){
  k.rod([u,-.018,w],[u,.025,w],.078,steel,coil)
  k.rod([u,.024,w],[u,.043,w],.063,navy,coil)
 }
 studyPart(coil,'加热盘管','橙色盘管标出热量传入水中的位置。题目直接给出净吸热量，不用从盘管圈数推算热量。')
 const pulses=[]
 const spot=new T.SphereGeometry(1,13,9)
 for(let i=0;i<Q/21;i++){
  const a=i*2.39996,r=.342+.358*(i%3)/2
  const dot=k.mesh(spot,i%2?gold:amber,[r*cos(a),.218,r*sin(a)],base)
  dot.scale.setScalar(.039)
  dot.name='热量标记';pulses.push(dot)
 }
 studyPart(pulses,'净吸热标记','每个浮动光点代表水净吸收的 21 kJ。数光点即可核对吸热量，光点的速度不表示升温快慢。')
 const diag=part(k,'温标',[1.315,0,0],station)
 studyPart(diag,'摄氏温标','最低的长刻线标出初温 20 ℃。相邻小格相差 2 ℃，相邻长刻线相差 10 ℃。')
 k.soft([1.034,3.055,.269],navy,[0,.1055,-.102],diag,.114)
 k.soft([1.094,.092,.432],steel,[0,-1.376,-.072],diag,.035)
 k.soft([.886,2.94,.067],pearl,[0,.093,.037],diag,.032)
 const temperature=t=>-1.041+(t-20)*.046
 // Bring the graduations forward to the dial to reduce parallax when tilted.
 k.soft([.33,2.534,.205],pearl,[.234,.109,.166],diag,.021)
 for(let j=0;j<=25;j++){
  const mark=k.box([j%5?.138:.279,.021,.037],j%5?steel:ink,[j%5?.297:.229,temperature(20+2*j),.282],diag)
  if(j%5===0)k.bind?.(mark,1,21*fit(2*j*mass/5,1,10))
 }
 const ty=temperature(final),tx=-.167,tz=.256
 // The bulb sits below the first graduation. Two rear clips leave the
 // whole red column visible, including the shortest rise of one degree.
 for(const height of [-1.196,1.357]){
  const thick=height<0?.159:.096
  k.rod([tx,height,.06],[tx,height,tz-thick+.01],.052,steel,diag)
 }
 turned(k,diag,[tx,0,tz],[
  [0,-1.355],[.08,-1.334],[.138,-1.276],[.159,-1.196],[.138,-1.116],
  [.096,-1.063],[.096,1.358],[.087,1.401],[.063,1.43],[0,1.45]
 ],k.mat('#4d9cc2',.23),32)
 orb(k,diag,[tx,-1.196,tz],.138,red,22)
 const column=ax(k,diag,[tx,(-1.148+ty)/2,tz],.068,ty+1.148,red)
 column.name='末温柱';column.userData.temperature=final
 const shine=k.rod([tx-.032,-1.093,tz+.058],[tx-.032,ty,tz+.058],.009,k.basic('#ffca9f'),diag)
 studyPart([column,shine],'末温柱','红柱顶端对应末温。用末温减去初温，才能得到水吸热后升高的温度。')
 k.box([.052,2.546,.082],steel,[.019,.11,.107],diag)
 const pointer=cue(k,diag,[.019,ty,.301],gold)
 pointer.scale.setScalar(.63)
 k.rod([0,0,-.257],[0,0,.059],.034,navy,pointer)
 const tip=k.mesh(new T.ConeGeometry(.05,.172,12),amber,[-.18,0,.116],pointer)
 tip.rotation.z=PI/2
 studyPart(pointer,'末温调节钮','合拢后上下拖动金色标记，观察净吸热量怎样改变。水越多，升高同样的温度所需热量就越多。')
 k.dragXY?.(pointer,(_,y)=>({1:21*fit((y+1.041)*mass/(.046*5),1,10)}))
 k.label(mass+' kg',[-.587,.036,.733],cyan,level)
 k.label('末温 '+(Math.abs(fmt(final)-final)>1e-8?'≈ ':'')+fmt(final)+' ℃',[.153,.005,.064],red,pointer)
 if(step===0)k.label('初温 20 ℃',[.273,-1.041,.151],navy,diag)
 if(step===1)k.label('热容 '+capacity+' kJ/℃',[-2.217,.096,.197],azure)
 if(step===2)k.label('温升 '+(Math.abs(fmt(rise)-rise)>1e-8?'≈ ':'')+fmt(rise)+' ℃',[.32,(-1.041+ty)/2,.187],amber,diag)
 if(step===3)k.label('净吸热 '+Q+' kJ',[x,-1.173,1.054],amber)
 k.view([-.293,.319,-.109,.194][step],[.209,.382,.132,.227][step],1.067)
 k.tick(t=>{
  pulses.forEach((o,i)=>{
   const u=(i/pulses.length+t*1.713)%1
   o.position.y=.211+(fill-.286)*u
   o.scale.setScalar(.039+.037*sin(PI*u))
  })
 })
}
function melting(k,[m,Q],step){
 k.grounded=true
 const {water,ice:frozen}=phaseBudget(m,Q)
 const cold=part(k,'冰的质量标记',[-1.526,-1.313,0]),warm=part(k,'水的质量标记',[1.526,-1.313,0])
 studyPart(cold,'剩冰计数架','从下往上数左架的冰块，每排最多三份。左架刚好清空时，最后一份冰已经熔化，水温仍约为 0 ℃。')
 studyPart(warm,'融水计数架','右架记录已经熔化的份数。把左右两架的份数相加，再乘每份的 0.5 kg，就能核对起始冰质量。')
 const waterMat=k.mat('#0786d3',1,.244,.122)
 const frost=k.mat('#86ddff',.828,.191,.147)
 const shelfMat=k.mat(silver,.587),core=k.mat('#337bc1',.471)
 const bubbles=new T.SphereGeometry(1,10,7),air=k.mat(pearl),glint=new T.SphereGeometry(1,14,10)
 const dropShape=new T.LatheGeometry([[0,-.284],[.074,-.284],[.121,-.264],[.191,-.194],[.209,-.106],[.192,-.017],[.101,.127],[.035,.231],[0,.291]].map(p=>new T.Vector2(...p)),32)
 const waters=[],shelves=[],supports=[]
 // The rear crossbars wrap around both uprights. Match the rod's actual
 // twelve flats, leaving a full collar outside the bore at either end.
 const postX=1.039,postZ=-.397,postR=.051,beamZ=-.336
 const back=beamZ-postZ,boss=.078
 const outline=new T.Shape()
 outline.moveTo(-1.094,-.086).lineTo(1.094,-.086)
 outline.absarc(1.094,-.063,.023,-PI/2,0)
 outline.absarc(postX,back,boss,0,PI/2)
 outline.absarc(-postX,back,boss,PI/2,PI)
 outline.absarc(-1.094,-.063,.023,PI,1.5*PI)
 outline.closePath()
 for(const s of [-1,1]){
  const hole=seq(12,j=>new T.Vector2(s*postX+postR*sin(turn*j/12),back-postR*cos(turn*j/12)))
  outline.holes.push(new T.Path(hole))
 }
 const beam=new T.ExtrudeGeometry(outline,{depth:.051,bevelEnabled:false,curveSegments:5})
 beam.translate(0,0,-.0255).rotateX(-PI/2)
 for(const [section,count,solid] of [[cold,2*frozen,true],[warm,2*water,false]]){
  const color=solid?azure:cyan
  rack(k,section,[0,-.133,0],2.314,1.47,color)
  for(const s of [-1,1]){
   k.rod([s*postX,-.018,postZ],[s*postX,2.838,postZ],postR,steel,section)
   orb(k,section,[s*postX,2.838,postZ],.069,color)
  }
  for(let i=0;i<=4;i++){
   const y=i*.693
   shelves.push(k.soft([2.129,.036,.678],i===0?navy:shelfMat,[0,y,0],section,.016))
   if(i)shelves.push(k.mesh(beam,steel,[0,y-.0435,beamZ],section))
  }
  // Keep the starting positions marked after their ice tokens have melted.
  if(solid){
   const marks=seq(2*m,j=>k.box([.399,.035,.019],gold,[(j%3-1)*.654,Math.floor(j/3)*.693,.343],section))
   studyPart(marks,'起始份数刻线','每条金线标出起初一份冰的位置。数一数上方已经空出的金线，恰好与右架水滴数相同。')
  }
  for(let j=0;j<count;j++){
   const home=part(k,solid?'冰块':'水滴',[(j%3-1)*.654,.342+Math.floor(j/3)*.693,0],section)
   if(solid){
    studyPart(home,'剩余冰块','一块代表 0.5 kg 冰。在熔点处，每多吸收 167 kJ，左架就少一块冰。')
    supports.push(k.box([.472,.0395,.459],silver,[0,-.30425,0],home))
    k.soft([.567,.569,.554],frost,[0,0,0],home,.073)
    k.soft([.421,.423,.406],core,[0,0,0],home,.068)
    const specks=new T.InstancedMesh(bubbles,air,3)
    for(let i=0;i<3;i++){
     const r=i===0?.039:.021
     specks.setMatrixAt(i,new T.Matrix4().makeScale(r,r,r).setPosition(.117*sin(i*2.46+j),.157*cos(i*2.23),.23))
    }
    home.add(specks)
    k.bind?.(home,1,Math.min(1002,Q+167))
   }else{
    studyPart(home,'融水水滴','一滴代表 0.5 kg 水，和左架的一块冰等重。图形的大小不能用来比较体积。')
    k.mesh(dropShape,waterMat,[0,0,0],home)
    const shine=k.mesh(glint,ice,[-.085,-.058,.179],home)
    shine.scale.set(.037,.069,.014);shine.rotation.set(0,-.44,-.218)
    const stem=k.rod([0,0,0],[0,1,0],.066,silver,home)
    stem.position.y=-.304;stem.scale.y=.04
    supports.push(stem)
    waters.push([home,home.position.y,stem])
    k.bind?.(home,1,Math.max(0,Q-167))
   }
  }
 }
 studyPart(shelves,'分层托板','两架的托板把标记分成横排。每排放满三份共 1.5 kg，先数满排，再加上未满一排的质量。')
 studyPart(supports,'标记托座','每个银色托座承托一份冰或水。每熔化 0.5 kg 冰，左边少一个托座，右边多一个，水滴起伏不改变质量。')
 const heatArrow=Q>0?k.arrow([-.348,.063,.341],[.347,.063,.341],amber,.038):null
 if(heatArrow)studyPart(heatArrow,'吸热熔化方向','沿橙色箭头看，左架的冰吸热后变成右架的水。冰水共存且接近平衡时，吸热用于熔化，温度保持在熔点附近。')
 const scale=[k.box([.116,1.212,.071],steel,[-1.061,.588,.361],cold)]
 for(let i=0;i<4;i++)scale.push(k.box([.104,.024,.014],navy,[-1.061,.311+.231*i,.399],cold))
 studyPart(scale,'起始质量标尺','左架竖尺从下往上依次为 3、4、5、6 kg。旋钮每上移一格，起始冰质量增加 1 kg，左架多两条金线。')
 const reference=cue(k,cold,[-1.061,.311+.231*(m-3),.38],gold)
 k.rod([0,0,.008],[0,0,.063],.04,navy,reference)
 studyPart(reference,'起始质量旋钮','合拢后点选旋钮切换起始冰质量。净吸热量不变时，比较水滴数和剩余冰块数。')
 k.bind?.(reference,0,m===6?3:m+1)
 k.label('剩冰 '+frozen+' kg',[0,2.788,.022],azure,cold)
 k.label('水 '+water+' kg',[0,2.788,.022],cyan,warm)
 k.label(['每份 0.5 kg','每份吸热 167 kJ','熔化 '+(water*2)+' 份','总质量 '+m+' kg'][step],[0,-1.362,.644],navy)
 k.view([-.248,.197,-.134,.082][step],[.187,.138,.229,.099][step],1.053)
 k.tick(t=>{
  reference.scale.setScalar(1+.091*sin(turn*t))
  if(heatArrow)heatArrow.position.x=.055*sin(turn*t)
  waters.forEach(([g,y,stem],j)=>{
   const lift=.021*sin(turn*t*2+.873*j)
   g.position.y=y+lift
   // The socket follows the marker, with its foot fixed to the shelf.
   stem.scale.y=.04+lift
   stem.position.y=-.284-stem.scale.y/2
  })
 })
}

function molecule(k,g,index,size,sphere,seat){
 const o=part(k,'单个实体',[0,0,0],g)
 o.scale.setScalar(size)
 const element=(p,r,c)=>{
  const ball=k.mesh(sphere,c,p,o)
  ball.scale.setScalar(r)
  // Mount the central atom, or both atoms of O₂, on the rotating support.
  if(!p[0]||index===2)k.rod([p[0],seat/size,0],[p[0],p[1]-r+.003,0],.03,silver,o)
  return ball
 }
 // Cut each open end against the actual faceted atom, including both
 // offset rods in a double bond. The weighted centre lies in the free gap.
 const bond=(a,b,r,c,offset=0)=>{
  const axis=b.position.clone().sub(a.position),gap=axis.length()-a.scale.x-b.scale.x
  const center=a.position.clone().lerp(b.position,a.scale.x/(a.scale.x+b.scale.x))
  center.y+=offset
  const sides=12,shape=new T.CylinderGeometry(r,r,gap,sides,1,true,PI/sides)
  const link=k.mesh(shape,c,center,o)
  link.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
  link.updateWorldMatrix(true,false)
  const pts=shape.attributes.position,ray=new T.Raycaster()
  for(const [end,atom] of [b,a].entries()){
   atom.updateWorldMatrix(true,false)
   ray.ray.direction.set(0,end?-1:1,0).transformDirection(link.matrixWorld)
   for(let j=0;j<=sides;j++){
    const i=end*(sides+1)+j
    ray.ray.origin.fromBufferAttribute(pts,i).setY(0).applyMatrix4(link.matrixWorld)
    const [hit]=ray.intersectObject(atom,false)
    pts.setY(i,link.worldToLocal(hit.point).y)
   }
  }
 }
 if(index===1)element([0,0,0],.572,grape)
 if(index===2){
  const [a,b]=[-1,1].map(s=>element([s*.493,0,0],.388,red))
  for(const y of [-.067,.067])bond(a,b,.04,steel,y)
 }
 if(index===3){
  const angle=104.5*PI/360
  const oxygen=element([0,.114,0],.422,red)
  for(const s of [-1,1]){
   const p=[s*.787*sin(angle),.114-.787*cos(angle),0]
   bond(oxygen,element(p,.262,pearl),.071,steel)
  }
 }
 if(index===4){
  const carbon=element([0,0,0],.356,ink)
  for(const s of [-1,1]){
   const oxygen=element([s*.78,0,0],.34,red)
   for(const y of [-.081,.081])bond(carbon,oxygen,.04,silver,y)
  }
 }
 return o
}
function mole(k,[n,i],step){
 k.grounded=true
 const panel=part(k,'实体观察台',[-.641,.581,0])
 const sphere=new T.SphereGeometry(1,28,20)
 const zoom=molecule(k,panel,i,1.18,sphere,-.752)
 const [entity,symbol,atoms]=entities[i-1]
 studyPart(zoom,'单个实体','放大的是一个'+entity+'（'+symbol+'），其中有 '+atoms+' 个原子。用这个数乘实体总数，得到全部原子数。')
 const stand=part(k,'实体托座',[0,-.836,0],panel)
 studyPart(stand,'实体托座','托座上只展示一个选定的实体。先看清计数对象，再到右侧计数塔读取它的物质的量。')
 ax(k,stand,[0,0,0],1.209,.127,navy,1.289,66)
 ring(k,stand,[0,.069,0],1.201,.038,cyan)
 const platter=ax(k,stand,[0,.07375,0],1.104,.0205,silver,1.104,66)
 for(const side of [-1,1]){
  const x=side*.687
  ax(k,stand,[x,-.622,-.694],.089,1.117,steel,.073,20)
  ax(k,stand,[x,-1.2165,-.694],.173,.072,navy,.142,24)
 }
 for(let j=0;j<4;j++){
  const sample=part(k,'实体选项 '+(j+1),[-2.205+1.194*j,-.996,.382])
  studyPart(sample,entities[j][0]+'选项',[
   '氦的计数对象是单个氦原子。选取 1 mol 氦原子时，实体数和原子数相等。',
   '一个氧分子含两个氧原子。选择 1 mol 氧分子，对应的氧原子就有 2 mol。',
   '一个水分子含两个氢原子和一个氧原子。合计原子数时，每个水分子要计三个原子。',
   '一个二氧化碳分子含一个碳原子和两个氧原子。与水分子相比，原子总数相同，元素组成不同。'
  ][j])
  ax(k,sample,[0,-.337,0],.532,.122,j+1===i?azure:steel)
  ax(k,sample,[0,-.45475,0],.462,.1135,navy,.486,32)
  ring(k,sample,[0,-.269,0],.479,.025,j+1===i?gold:pearl)
  molecule(k,sample,j+1,.465,sphere,-.322).position.y=.046
  k.bind?.(sample,1,j+1)
 }
 const tokens=part(k,'摩尔计数塔',[2.382,-1.419,-.24])
 studyPart(tokens,'摩尔计数塔','沿竖轴从下往上数实心圆牌。圆牌数不变时，切换指定实体不会改变实体总数。')
 ax(k,tokens,[0,0,0],.644,.177,navy)
 const shaft=ax(k,tokens,[0,1.431,0],.108,2.685,steel)
 const spot=new T.SphereGeometry(1,17,12)
 k.mesh(spot,amber,[0,2.869,0],tokens).scale.setScalar(.126)
 const discs=[]
 const half=.1365
 const token=new T.LatheGeometry([[.116,-half],[.474,-half],[.504,-.112],[.509,.107],
  [.481,half],[.116,half],[.116,-half]].map(p=>new T.Vector2(...p)),36)
 const trim=new T.TorusGeometry(.492,.021,8,36),stripe=new T.TorusGeometry(.502,.014,8,36)
 // The moving flanges clear the shaft even at their polygonal flats.
 // Each lower stop carries one token. The upper stop leaves axial play.
 const flangeHalf=.011,stopHalf=.012
 const washer=(bore,r,h)=>new T.LatheGeometry([
  [bore,-h],[r-.008,-h],[r,-h+.005],[r,h-.005],[r-.008,h],[bore,h],[bore,-h]
 ].map(p=>new T.Vector2(...p)),36)
 const collar=washer(.111,.166,flangeHalf)
 const stops=new T.InstancedMesh(washer(shaft.geometry.parameters.radiusTop,.151,stopHalf),shaft.material,2*n)
 const pose=new T.Matrix4()
 tokens.add(stops)
 const empty=new T.TorusGeometry(.496,.021,8,36),pale=k.mat(steel,.424)
 for(let j=0;j<6;j++){
  const g=part(k,j<n?'摩尔圆牌':'空刻度',[0,.293+j*.429,0],tokens)
  if(j<n){
   studyPart(g,'摩尔圆牌','每枚实心圆牌代表 1 mol 指定实体，恰有 6.02214076 × 10²³ 个这样的实体。')
   k.mesh(token,j%2?azure:cyan,[0,0,0],g)
   k.mesh(trim,silver,[0,.122,0],g).rotation.x=PI/2
   k.mesh(stripe,pearl,[0,-.091,0],g).rotation.x=PI/2
   for(const side of [-1,1]){
    k.mesh(collar,steel,[0,side*(half+flangeHalf),0],g)
    const y=g.position.y+side*(half+2*flangeHalf+stopHalf)+(side>0?.004:0)
    stops.setMatrixAt(2*j+(side>0?1:0),pose.makeTranslation(0,y,0))
   }
   k.mesh(spot,gold,[0,.004,.492],g).scale.set(.104,.087,.024)
   discs.push(g)
  }else{
   studyPart(g,'摩尔空刻度','空环是尚未选入的刻度。合拢后点选某个空环，下方直到这一层都会换成实心圆牌。')
   k.mesh(empty,pale,[0,0,0],g).rotation.x=PI/2
   k.rod([0,0,-.105],[0,0,-.485],.014,steel,g)
  }
  k.bind?.(g,0,j+1)
 }
 k.label(entities[i-1][1]+' · 一个实体',[0,.573,0],red,panel)
 k.label(n+' mol',[0,.314+.429*(n-1),.481],azure,tokens)
 if(step===0||step===3)k.label(step===0?'点选实体':'共 '+(entities[i-1][2]*n)+' mol 原子',[-2.012,-1.298,.948],navy)
 k.view([-.164,.29,-.229,.105][step],[.26,.326,.184,.256][step],1.071)
 k.tick(t=>{
  platter.rotation.y=zoom.rotation.y=.651*sin(t*turn)
  discs.forEach((o,j)=>o.rotation.y=.427*sin(turn*t-j*.417))
 })
}
function molarity(k,[n,V],step){
 k.grounded=true
 const area=part(k,'浓度观察台',[-.859,-1.318,0])
 studyPart(area,'浓度观察台','左侧表示整份溶液，右侧表示折算到每升的物质的量。比较时先看两边的单位。')
 rack(k,area,[.814,-.16,0],4.88,2.718,grape)
 const {base,level,liquid,graduations}=waterGauge(k,area,0,0,1.189,2.667,2.667*V/5)
 studyPart(base,'溶液刻度筒','左边的透明筒盛放配好的蔗糖溶液。计算浓度要读出蔗糖溶解后的总体积，不能直接代入所加水的体积。')
 studyPart(graduations,'筒壁体积刻线','从筒底向上读，第一条长线表示 1 L，相邻长线相差 1 L，短线标出半升。液面对准第几条长线，左侧就有几个蓝格。')
 studyPart(level,'溶液液面','将液面与左侧升刻度对齐，读出浓度公式中的分母。保持溶质总量时，液面越高，浓度越低。')
 studyPart(liquid,'均匀蔗糖溶液','蔗糖已均匀分散在水中。从不同位置取出相同体积的溶液，所含蔗糖的物质的量相同。')
 const dots=[],bead=new T.SphereGeometry(.131,20,14),band=new T.TorusGeometry(.147,.018,8,36)
 for(let i=0;i<n;i++){
  const z=part(k,'溶质计数珠',[0,.077,0],base)
  studyPart(z,'溶质计数珠','每颗紫珠代表 1 mmol 蔗糖。合拢后点选紫珠改变蔗糖总量，观察每升浓度的变化。')
  k.mesh(bead,grape,[0,0,0],z)
  k.mesh(band,violet,[0,0,0],z)
  dots.push(z)
  k.bind?.(z,0,n===6?1:n+1)
 }
 k.box([.118,2.712,.071],steel,[-1.326,1.311,-.1205],area)
 for(let i=1;i<=5;i++){
  const p=part(k,'升刻度',[-1.326,(i-.5)*2.667/5,0],area)
  studyPart(p,'升刻度','每个蓝格代表 1 L 溶液。合拢后点选不同高度的格子，保持紫珠数不变，比较稀释前后的读数。')
  k.soft([.171,.451,.17],i<=V?azure:silver,[0,0,0],p,.051)
  k.bind?.(p,1,i)
 }
 const measure=part(k,'每升浓度',[2.531,0,0],area)
 studyPart(measure,'浓度标尺','右侧相邻灰环的读数相差 1 mmol/L。用未经四舍五入的浓度乘以溶液升数，就能核对蔗糖的毫摩尔数。')
 const foot=ax(k,measure,[0,.034,0],.522,.158,navy)
 const seat=ax(k,measure,[0,.12,0],.331,.014,steel)
 studyPart([foot,seat],'浓度柱底座','右侧圆座的银色顶面与最低的灰环中心等高，标出浓度零点。从这里向上量紫柱高度，底座厚度不计入读数。')
 k.rod([0,.113,-.416],[0,2.636,-.416],.021,navy,measure)
 const h=n/V*.413,bar=ax(k,measure,[0,.127+h*.5,0],.312,h,grape)
 bar.userData.concentration=n/V
 const tick=new T.TorusGeometry(.397,.014,8,48)
 for(let j=0;j<=6;j++)k.mesh(tick,steel,[0,.127+.413*j,0],measure).rotation.x=PI/2
 const rim=turned(k,measure,[0,.127+h,0],[
  [.312,-.023],[.343,-.023],[.356,-.01],[.356,.01],[.343,.023],[.312,.023],[.312,-.023]
 ],gold,36)
 studyPart(bar,'每升浓度柱','用蔗糖的毫摩尔数除以溶液总升数，就得到紫柱所表示的浓度。保持蔗糖总量不变，溶液体积加倍，柱高就减半。')
 studyPart(rim,'浓度指示环','金环的中心与紫柱顶端等高。看它落在相邻灰环之间的什么位置，例如正好在中间就比下方灰环高 0.5 mmol/L。')
 k.label(V+' L 溶液',[-.641,.043,.789],azure,level)
 k.label(n+' mmol 蔗糖',[-.692,-.063,.806],grape,area)
 k.label((n%V&&100*n%V?'≈ ':'')+fmt(n/V)+' mmol/L',[0,.127+h,.346],grape,measure)
 k.view([-.296,.241,-.164,.113][step],[.215,.301,.143,.26][step],1.061)
 // Alternate near and far arcs. At one litre there is less vertical
 // travel, so keep the near markers lower to preserve the sight line.
 const lift=n===1?0:V===1?.37:.27
 k.tick(t=>dots.forEach((o,i)=>{
  const side=i%2?1:-1,count=side>0?Math.floor(n/2):Math.ceil(n/2)
  const a=(Math.floor(i/2)-(count-1)/2)*.76+.12*sin(t*turn+i*2.417)
  const u=.5+side*lift+(.46-lift)*sin(t*turn+i*2.557)
  o.position.set(.766*sin(a),.185+(level.position.y-.37)*u,-side*.766*cos(a))
  o.rotation.y=-side*a
 }))
}


function dynamicbalance(k,[a,b],step){
 k.grounded=true
 const rates=instantaneousRates(a,b),streams=[]
 const counter=new T.LatheGeometry([[.052,-.073],[.396,-.073],[.415,-.052],[.397,.056],
  [.38,.073],[.052,.073],[.052,-.073]].map(p=>new T.Vector2(...p)),32)
 const stop=new T.LatheGeometry([[.051,-.011],[.068,-.011],[.068,.011],[.051,.011],[.051,-.011]].map(p=>new T.Vector2(...p)),36)
 const lineBand=new T.TorusGeometry(.408,.012,8,36),slot=new T.TorusGeometry(.397,.018,8,36)
 const faint=k.mat(silver,.55),light=new T.SphereGeometry(.089,16,12)
 for(const [s,count,name,color,index] of [[-1,a,'A',azure,0],[1,b,'B',red,1]]){
  const g=part(k,'浓度 '+name,[s*2.241,-1.551,0])
  studyPart(g,name+' 浓度架',index===0
   ?'左架表示当前体系中 A 的浓度。由它计算上方的正反应速率，A 和 B 共处同一个体系。'
   :'右架表示同一时刻 B 的浓度。由它计算下方的逆反应速率，两座架子并非两个反应容器。')
  const cap=index===0?6:12
  ax(k,g,[0,0,0],.621,.171,navy,.657)
  ax(k,g,[0,1.52925,0],.051,2.8875,steel)
  ring(k,g,[0,.089,0],.557,.026,color)
  for(let j=0;j<cap;j++){
   const disk=part(k,j<count?'浓度片 '+name:'空位 '+name,[0,.257+.235*j,0],g)
   if(j<count){
    studyPart(disk,name+' 浓度片',index===0
     ?'每片代表 1 mmol/L 的 A。正反应速率常数为 2 s⁻¹，所以每片对应上方两个光点。'
     :'每片代表 1 mmol/L 的 B。逆反应速率常数为 1 s⁻¹，所以每片对应下方一个光点。')
    k.mesh(counter,color,[0,0,0],disk)
    k.mesh(lineBand,pearl,[0,.042,0],disk).rotation.x=PI/2
   }else{
    studyPart(disk,name+' 浓度空位','空环不计入当前浓度。合拢后点选空环，可以把 '+name+' 的浓度调高到这一档。')
    k.mesh(slot,faint,[0,0,0],disk).rotation.x=PI/2
    k.rod([0,0,-.051],[0,0,-.387],.012,steel,disk)
   }
   k.mesh(stop,steel,[0,j<count?-.084:-.023,0],disk)
   k.bind?.(disk,index,j+1)
  }
  orb(k,g,[0,3.071,0],.111,color)
  const badge=part(k,'浓度指针 '+name,[s*.436,.257+.235*(count-1),.326],g)
  studyPart(badge,name+' 浓度指针','合拢后上下拖动金环，调节 '+name+' 的瞬时浓度。试着让上下两条弧线上的光点一样多。')
  orb(k,badge,[0,0,0],.102,color)
  ring(k,badge,[0,0,0],.135,.021,gold,true)
  k.rod([-s*.207,0,0],[-s*.094,0,0],.015,steel,badge)
  const project=(_,y)=>({[index]:fit((y-g.position.y-.257)/.235+1,1,cap)})
  project.planeZ=badge.position.z
  k.dragXY?.(badge,project)
  const n=s<0?rates.forward:rates.backward
  const path=new T.CatmullRomCurve3(line(48,t=>v([1.577*s*(1-2*t),-s*(.456+.455*sin(t*PI)),.093+.144*cos(t*PI)])))
  const lane=part(k,s<0?'正反应':'逆反应')
  studyPart(lane,s<0?'正反应方向':'逆反应方向',s<0
   ?'沿上方蓝色箭头从 A 读到 B。即使两侧浓度都保持不变，A 仍可以继续转化为 B。'
   :'沿下方红色箭头从 B 读回 A。逆反应和正反应可以同时发生，不能把两条弧线读成先后两步。')
  // The curved track terminates at the arrow stem, not beyond its point.
  const track=new T.CatmullRomCurve3(line(42,t=>path.getPoint(.878*t)))
  k.mesh(new T.TubeGeometry(track,42,.027,8),color,[0,0,0],lane)
  k.arrow(path.getPoint(.878),path.getPoint(1),color,.051,lane)
  const pulses=seq(n,()=>k.mesh(light,color,[0,0,0],lane))
  studyPart(pulses,s<0?'正反应速率点':'逆反应速率点','每个光点表示 1 mmol/(L·s) 的'+(s<0?'正':'逆')+'反应速率。比较光点数，不用光点移动的快慢估计速率。')
  streams.push([path,pulses])
  k.label(name+' · '+count+' mmol/L',[0,3.071,.032],color,g)
  if(step===1&&s===-1||step===2&&s===1)k.label((s<0?'正':'逆')+'向 '+n+' 格',[0,-s*.933,.179],color)
 }
 const net=part(k,'净变化')
 if(rates.net!==0){
  studyPart(net,'净变化箭头','正反应速率减去逆反应速率，得到 B 的净生成速率。箭头向右表示 B 增多，向左表示 B 减少。')
  const s=Math.sign(rates.net),w=.386+.049*Math.abs(rates.net)
  k.arrow([-w*s,0,.243],[w*s,0,.243],gold,.058,net)
 }else{
  studyPart(net,'动态平衡标志','等号表示两方向的速率相等且都不为零。本题达到平衡时，B 的浓度恰是 A 的两倍。')
  for(const y of [-.092,.092])k.soft([.86,.109,.164],mint,[0,y,.287],net,.041)
 }
 if(step===0||step===3)k.label(rates.net===0?'动态平衡':'净速率 '+plus(rates.net)+' 格',[0,.129,.366],mint,net)
 k.view([-.21,.13,-.099,.066][step],[.199,.09,.168,.114][step],1.134)
 k.tick(t=>streams.forEach(([path,pulses])=>pulses.forEach((o,i)=>{
  path.getPoint(.018+.852*((i/pulses.length+t*2)%1),o.position)
  // The luminous markers travel in front of the rail and its arrow stem.
  o.position.z+=.15
 })))
}

function phscale(k,[a,b],step){
 const colors=['#d92746','#ea5237','#ef8616','#e5ae13','#32b846','#00a19d','#0383db','#5957d9','#9360c4']
 const x=n=>(n-7)*.64
 // Leave a clear channel for the brass uprights between neighbouring keys.
 const dots=new T.SphereGeometry(.028,9,7),forms={}
 const swatches=colors.map(c=>k.mat(c,1,.183,.147))
 const border=new T.Shape()
 border.moveTo(-.344,-.354).lineTo(.344,-.354).lineTo(.344,.354).lineTo(-.344,.354).closePath()
 const opening=new T.Path()
 opening.moveTo(-.302,-.238).lineTo(-.302,.238).lineTo(.302,.238).lineTo(.302,-.238).closePath()
 border.holes.push(opening)
 const bezel=new T.ExtrudeGeometry(border,{depth:.17,bevelSize:.003,bevelThickness:.004,bevelSegments:1})
 for(const [i,n,y] of [[0,a,.841],[1,b,-.841]]){
  const lane=part(k,i===0?'甲标尺':'乙标尺',[0,y,0])
  studyPart(lane,i===0?'甲标尺':'乙标尺',i===0
   ?'上排读甲的 pH。数值取负后作为 10 的指数，就得到甲的氢离子活度。'
   :'下排读乙的 pH。计算甲与乙的氢离子活度之比时，乙的活度放在分母。')
  k.soft([6.143,.629,.583],navy,[0,0,-.172],lane,.119)
  k.soft([5.99,.496,.041],silver,[0,0,.14],lane,.014)
  for(const side of [-1,1]){
   k.soft([5.73,.058,.037],steel,[0,side*.155,-.482],lane,.015)
   k.soft([.085,.328,.055],silver,[2.927*side,0,-.491],lane,.022)
  }
  for(let j=3;j<=11;j++){
   const block=part(k,'pH '+j,[x(j),0,.2425],lane)
   studyPart(block,'pH 色块','合拢后点选色块设置 pH。向右移一格，氢离子活度变为原来的十分之一，颜色只帮助辨认刻度。')
   k.soft([.576,.434,.164],swatches[j-3],[0,0,0],block,.057)
   for(let s=0;s<j;s++){
    const col=s%4,row=Math.floor(s/4)
    studyPart(k.mesh(dots,pearl,[(col-1.5)*.116,(1-row)*.112,.087],block),
     '读数白点','每个色块上的白点数等于该格的 pH 值。白点越多，氢离子活度反而越小。')
   }
   block.userData.phValue=j
   k.bind?.(block,i,j)
  }
  const handle=part(k,'读数标记',[x(n),0,.042],lane)
  studyPart(handle,'选中刻度框','分别读出上下两个金框内的 pH。两个框上下对齐时，两份溶液的氢离子活度相同。')
  handle.userData.ph=n
  k.mesh(bezel,gold,[0,0,.1225],handle)
  const finger=cue(k,handle,[0,i===0?.372:-.372,.2525],colors[n-3],forms)
  studyPart(finger,'读数调节钮','合拢后左右拖动调节钮，固定另一排的读数，观察两份溶液的氢离子活度比怎样变化。')
  const project=u=>({[i]:fit(u/.64+7,3,11)})
  project.planeZ=handle.position.z+finger.position.z+.159
  k.dragXY?.(finger,project)
  k.label((i===0?'甲':'乙')+' · pH '+n,[0,i===0?.358:-.358,.326],colors[n-3],handle)
  fixedChildren(lane)
 }
 const l=Math.min(a,b),r=Math.max(a,b)
 const travel=part(k,'指数间隔')
 studyPart(travel,'指数间隔','数两处读数之间的间隔，每隔一格相差十倍。相差两格就是一百倍，不能把两个十倍相加。')
 // Cranked end brackets meet the flat undersides of the two rulers,
 // behind the movable frames and outside the path of the comparison light.
 const section=[[.169,.113],[.169,.173],[.222,.173],[.244,.162],
  [.477,-.083],[.477,-.062],[.5265,-.062],[.5265,-.226],[.477,-.226],
  [.477,-.178],[.229,.113]]
 const profile=new T.Shape(section.map(([y,z])=>new T.Vector2(-z,y)))
 const bracket=new T.ExtrudeGeometry(profile,{depth:.108,bevelEnabled:false})
 bracket.translate(0,0,-.054).rotateY(PI/2)
 for(let j=l;j<=r;j++){
  k.rod([x(j),-.169,.143],[x(j),.169,.143],.018,steel,travel)
  if(j<r)k.rod([x(j),0,.153],[x(j+1),0,.153],.023,amber,travel)
  if(j===l||j===r)for(const angle of [0,PI]){
   k.mesh(bracket,steel,[x(j),0,0],travel).rotation.z=angle
  }
 }
 fixedChildren(travel)
 const glow=k.mesh(forms.stud,gold,[x(a),0,.292],travel)
 glow.scale.setScalar(.094)
 studyPart(glow,'活度比较光点','从甲走到乙，向右说明甲的活度较大，向左说明甲的活度较小。两者相同时光点留在原位。')
 const tag=['每格相差 10 倍','a甲 = '+powerOfTen(-a),'相差 '+(r-l)+' 格','活度比 '+powerOfTen(b-a)][step]
 k.label(tag,[(x(a)+x(b))*.5,0,.205],gold)
 k.view([-.164,.142,-.079,.073][step],[.214,.117,.151,.099][step],1.111)
 k.tick(t=>{
  glow.position.x=x(a)+(x(b)-x(a))*(.5-.5*cos(t*turn))
  glow.scale.setScalar(.094+.016*sin(2*turn*t))
 })
}

// A stylized section through a mitochondrion accompanies the counting board.
// The symbols on the left and right deliberately have no atom-to-atom paths.
function respiration(k,[n,i],step){
 const {glucose,oxygen,co2,water}=respirationCounts(n,i),colors=[navy,cyan,red]
 const organelle=part(k,'线粒体剖面示意',[0,.184,-.072])
 organelle.rotation.z=.683
 const points=[]
 for(let j=0;j<80;j++){
  const a=j*turn/80
  points.push([1.081*cos(a),.507*sin(a)+.18*cos(a)**2])
 }
 const shape=new T.Shape(points.map(p=>new T.Vector2(...p)))
 const shell=(scale,depth,z,color,bevel=.065)=>{
  const g=k.mesh(new T.ExtrudeGeometry(shape,{depth,bevelSize:.059,bevelThickness:bevel,bevelSegments:3}),color,[0,0,z],organelle)
  g.scale.set(scale,scale,1);return g
 }
 studyPart(shell(1,.474,-.336,amber),'线粒体外膜','沿剖面外缘辨认包围线粒体的外膜。线粒体参与真核细胞的有氧呼吸，糖酵解则发生在细胞质基质中。')
 const inner=shell(.907,.045,.215,red,.012)
 studyPart(shell(.836,.026,.284,'#ffba5a',.012),'线粒体基质','内膜包围的区域是线粒体基质。这里发生多步代谢反应，其中一些步骤会释放二氧化碳。')
 const membrane=points.map(([x,y])=>[x*.818,y*.818,.342])
 const rim=pipe(k,organelle,[...membrane,membrane[0]],.045,'#ca244b',91)
 studyPart([inner,rim],'线粒体内膜','呼吸链位于内膜上。氧在呼吸链末端接受电子并参与形成水，这一过程无法只靠总式中的原子数判断。')
 for(let j=0;j<7;j++){
  const x=(j-3)*.218,s=j%2?1:-1
  const y=.426*sqrt(1-(x/.886)**2),base=.15*(x/.886)**2
  // Both ends return to the curved rim, including the shorter outer folds.
  const join=u=>{
   const c=u/(1.081*.818)
   return [u,.818*(.18*c*c+s*.507*sqrt(1-c*c)),.342]
  }
  const fold=pipe(k,organelle,[join(x-.069),[x-.059,base+.128*y*s,.354],[x-.033,base-.256*y*s,.344],[x+.043,base-.273*y*s,.343],[x+.071,base+.327*y*s,.348],join(x+.069)],.037,'#c52850',24)
  studyPart(fold,'线粒体嵴','内膜向内折叠形成嵴，增加内膜的表面积。图中的褶皱数量与总式中的分子数没有对应关系。')
 }
 const boards=[],atom=new T.SphereGeometry(1,12,8)
 for(const [s,name,values] of [[-1,'反应物',[glucose,oxygen]],[1,'产物',[co2,water]]]){
  const board=part(k,name,[s*2.105,.032,0])
  studyPart(board,name+'计数板',s<0
   ?'左侧上格对应葡萄糖，下格对应氧气。先选定元素，再把两种反应物中这种元素的原子数相加。'
   :'右侧上格对应二氧化碳，下格对应水。将两格的原子数相加，与反应物一侧同种元素的总数比较。')
  for(const side of [-1,1])k.soft([.118,2.143,.069],silver,[side*.711,0,-.12],board,.019)
  for(const [j,num] of values.entries()){
   const substance=(s<0?['葡萄糖','氧气']:['二氧化碳','水'])[j]
   const y=j===0?.653:-.653
   k.soft([1.917,1.096,.171],j?steel:navy,[0,y,0],board,.084)
   const lift=k.box([1.617,.815,.01],steel,[0,y,0],board)
   const tray=k.soft([1.791,.971,.071],pearl,[0,y,.127],board,.035)
   studyPart([lift,tray],substance+'计数托盘','托盘带着'+substance+'的标记一起前移。每排最多放八颗珠，先数整排，再加上末排的颗数。')
   // Leave a shallow seat in the face of the tray for both
   // kinds of counter, with the full silhouette in front of the plate.
   const coords=seq(num,index=>[(index%8-3.5)*.21,y+.365-Math.floor(index/8)*.146,.2305])
   const group=part(k,name+'计数板',[0,0,0],board)
   const unit=elements[i-1]+'原子'
   studyPart(group,substance+'原子计数',num
    ?'每颗珠代表一个'+unit+'。按净总式的分子数和化学式下标，'+substance+'这一栏共计 '+num+' 个'+unit+'。'
    :'空环表示'+substance+'的分子中没有'+unit+'。这一栏计零，但这种物质仍在净总式中。')
   group.userData.atoms=num
   if(num===0)k.ring(.141,.021,steel,[0,y,.1815],group).rotation.x=0
   else beadBatch(k,group,'原子记号',coords,[.069,.069,.069],colors[i-1],atom)
   k.bind?.(group,0,n===4?1:n+1)
   boards.push({group,tray,lift})
   const label=k.label(substance+' · '+num+' 个'+unit,[0,y+(j?-.486:.486),.161],colors[i-1],board)
   if(label)label.pin=[0,j?28:-28]
  }
 }
 for(let j=1;j<=3;j++){
  const g=part(k,'元素 '+elements[j-1],[(j-2)*.577,-1.383,.022])
  studyPart(g,elements[j-1]+'元素选择键',[
   '合拢后选择碳。一个葡萄糖分子含六个碳原子，等于六个二氧化碳分子中碳原子的总数。',
   '合拢后选择氢。一个葡萄糖分子含十二个氢原子，净总式右侧六个水分子也含十二个氢原子。',
   '合拢后选择氧。两侧各有两种物质含氧，原子总数相等并不能说明某一个氧原子具体去了哪里。'
  ][j-1])
  ax(k,g,[0,-.274,0],.257,.078,i===j?gold:steel)
  ax(k,g,[0,-.192,0],.047,.086,navy,.041,16)
  orb(k,g,[0,.004,0],.159,colors[j-1])
  if(j===i){
   // The arch straddles the stem. Both straight ends land on the base.
   const arch=new T.CurvePath()
   const arc=line(24,t=>v([.214*cos(PI*t),.004+.214*sin(PI*t),0]))
   arch.add(new T.LineCurve3(v([.214,-.235,0]),arc[0]))
   arch.add(new T.CatmullRomCurve3(arc))
   arch.add(new T.LineCurve3(arc.at(-1),v([-.214,-.235,0])))
   studyPart(k.mesh(new T.TubeGeometry(arch,48,.023,8),gold,[0,0,0],g),
    '当前核对元素','金框标出正在核对的'+elements[i-1]+'元素。左右两侧的计数珠都采用框内小球的颜色。')
  }
  k.bind?.(g,1,j)
 }
 k.view([-.147,-.223,.211,.049][step],[.15,.213,.162,.115][step],1.101)
 k.tick(t=>{
  organelle.rotation.y=.213*sin(t*turn)
  boards.forEach(({group,tray,lift},j)=>{
   const dz=.054*(.5+.5*sin(turn*t+j*1.571))
   group.position.z=dz
   tray.position.z=.127+dz
   lift.position.z=.0855+(.006+dz)/2
   lift.scale.z=(.006+dz)/.01
  })
 })
}

function leafBlade(k,g,base,tip,width,color,bend=0){
 const origin=v(base),direction=v(tip).sub(origin)
 const normal=new T.Vector3(-direction.y,direction.x,0).normalize()
 const point=(s,q)=>{
  const w=width*Math.max(0,sin(s*PI))**.859
  const pos=origin.clone().addScaledVector(direction,s).addScaledVector(normal,q*w+bend*sin(s*PI))
  pos.z+=.079*sin(PI*s)-Math.abs(q)**1.32*w*.357
  return pos.toArray()
 }
 const vertices=[],triangles=[],N=8
 for(let i=0;i<=14;i++)for(let j=0;j<=N;j++){
  vertices.push(...point(i/14,2*j/N-1))
  const a=i*(N+1)+j,b=a-N-1
  if(i*j){
   if(i>1)triangles.push(a-1,b-1,b)
   if(i<14)triangles.push(a-1,b,a)
  }
 }
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 shape.setIndex(triangles);shape.computeVertexNormals()
 const m=k.mat(color,1,.053,.37);m.side=T.DoubleSide
 studyPart(k.mesh(shape,m,[0,0,0],g),'受光叶片','叶片通过光合作用把一部分光能转化为有机物中的化学能。下方十格合起来表示固定的能量。')
 // The seven veins on a blade form a single stationary inspection part.
 const veins=[tubeShape(line(12,t=>point(.965*t,0)),.012,15)]
 for(const s of [.22,.43,.64])for(const side of [-1,1]){
  veins.push(tubeShape(line(5,t=>point(s+.154*t,side*.78*t)),.006,7))
 }
 for(const tube of veins)tube.deleteAttribute('uv')
 const network=k.mesh(mergeGeometries(veins),lime,[0,0,0],g)
 for(const tube of veins)tube.dispose()
 studyPart(network,'叶脉','沿叶片中央的主脉找两侧的分支。叶脉能向叶片输送水，也能把光合作用形成的糖运往其他部位。')
 return point
}
function lightSource(k,pos){
 const source=part(k,'太阳',pos)
 orb(k,source,[0,0,0],.281,gold,24)
 ring(k,source,[0,0,0],.341,.021,amber,true)
 for(let j=0;j<12;j++){
  const a=j*turn/12,r=j%2?.519:.608
  k.rod([.392*cos(a),.392*sin(a),0],[r*cos(a),r*sin(a),0],.028,gold,source)
 }
 fixedChildren(source)
 return source
}
function productivity(k,[G,P],step){
 const budget=plantBudget(G,P)
 const plant=part(k,'植物',[0,-.727,-.372])
 studyPart(plant,'植株样地','这株植物代表样地内的生产者。各项收支都按同一地块每平方米每天的能量比较。')
 ax(k,plant,[0,-.094,0],.884,.221,navy,1.068)
 ax(k,plant,[0,.038,0],1.031,.043,'#955c32',.983)
 ax(k,plant,[0,.081,0],.983,.043,leaf)
 const pedestal=turned(k,k.root,[0,-1.7555,plant.position.z],[
  [0,0],[.364,0],[.387,.032],[.387,.077],[.268,.129],[.215,.714],[.383,.775],[.383,.824],[0,.824]
 ],steel,36)
 studyPart(pedestal,'样地支座','支座把植株托在收支台后方。前排每格的高度随总固定量改变，植株样地的面积保持不变。')
 const stem=pipe(k,plant,[[0,.081,0],[-.069,.568,-.017],[.061,1.126,.011],[.014,1.927,.024]],.048,'#428121',29)
 studyPart(stem,
  '植株主茎','茎支撑叶片和花盘，连接各器官的输导组织。茎中活细胞的呼吸也计入植物呼吸。')
 const targets=[]
 for(const s of [-1,1])for(let i=0;i<3;i++){
  // Each petiole starts on the same curved centreline used for the stem.
  const node=stem.geometry.parameters.path.getPoint(.16+.278*i+.083*(s+1)/2)
  const base=[node.x+s*.127,node.y+.048,node.z+.043]
  const stalk=k.rod(node,base,.022,'#428121',plant)
  studyPart(stalk,'叶柄','叶柄一端连着主茎，另一端支撑叶片。叶片制成的糖可以经叶柄中的输导组织运往茎。')
  const point=leafBlade(k,plant,base,[s*(1.313-i*.214),node.y+.252+.21*i,.142],.252-i*.032,i===1?leaf:'#0b9f5b',s*.156)
  if(s<0)targets.push(v(point((11-i*2)/14,-.25)).add(plant.position))
 }
 const bloom=part(k,'花盘',[.014,1.94,.023],plant)
 studyPart(bloom,'花盘','花盘生长需要有机物。净生产可供植株生长和繁殖，不能把全部净生产都算作花盘的增长。')
 const disk=new T.SphereGeometry(1,17,12)
 const receptacle=k.mesh(disk,'#428121',[0,0,-.043],bloom)
 receptacle.scale.set(.198,.201,.086)
 studyPart(receptacle,'花托','花托位于花盘背面，连接茎顶和花盘。观察花盘摆动时，可以沿着花托找到支撑它的主茎。')
 const petal=new T.SphereGeometry(1,16,10),seed=new T.SphereGeometry(.024,9,7)
 for(let i=0;i<12;i++){
  const a=i*turn/12
  const o=k.mesh(petal,i%2?gold:amber,[.237*cos(a),.237*sin(a),0],bloom)
  o.scale.set(.171,.084,.071);o.rotation.z=a
  studyPart(o,'花瓣','花瓣围绕花盘排列。形成花瓣所需的有机物来自植物积累的净生产量。')
 }
 k.mesh(disk,'#734122',[0,0,.067],bloom).scale.set(.189,.191,.071)
 for(let i=0;i<15;i++){
  const a=i*2.399,r=.14*sqrt(i/15)
  k.mesh(seed,gold,[r*cos(a),r*sin(a),.067+.071*sqrt(1-(r/.189)**2)],bloom)
 }
 fixedChildren(bloom)
 const sun=lightSource(k,[-2.254,1.077,-.11])
 studyPart(sun,'太阳','太阳是光合作用的能量来源。题目给的是植物已经固定的能量，不能直接用全部入射光能代替。')
 const paths=[],packet=new T.SphereGeometry(1,14,10)
 for(let j=0;j<3;j++){
  const target=targets[j]
  const start=target.clone().sub(sun.position).setLength(.584).add(sun.position)
  start.z=.11
  const path=new T.LineCurve3(start,target)
  const ray=k.mesh(new T.TubeGeometry(path,24,.013,7),gold,[0,0,0])
  const pulse=k.mesh(packet,gold,[0,0,0])
  pulse.scale.setScalar(.059)
  studyPart(ray,'入射光路','沿金线从太阳找到三片受光叶片。每条光路在叶片表面结束。')
  studyPart(pulse,'入射光点','光点向叶片移动，表示能量传入的方向。固定下来的能量读下方十格的总量。')
  paths.push([path,pulse])
 }
 const rows=part(k,'初级生产力收支',[0,-1.516,.554])
 studyPart(rows,'生产力收支台','十格平分总初级生产力，每格占一成。改变总量后，先用新的总量除以十，再按格数计算。')
 rack(k,rows,[0,-.117,0],5.988,1.019,mint)
 const tokenScale=.199+.311*G/240
 const boundary=part(k,'收支分界',[(P/10-5)*.571,-.002,.357],rows)
 k.box([.033,tokenScale+.026,.025],pearl,[0,(tokenScale+.026)/2,0],boundary)
 k.box([.118,.038,.044],navy,[0,tokenScale+.045,0],boundary)
 studyPart(boundary,'收支分界标','白线左侧表示呼吸消耗，右侧表示净生产。只改变呼吸占比时，观察分界怎样在十格之间移动。')
 for(let i=0;i<10;i++){
  const cost=i<P/10
  const g=part(k,cost?'呼吸份额':'净生产份额',[(i-4.5)*.571,-.002,0],rows)
  if(cost)studyPart(g,'呼吸份额','橙色格表示植物自身呼吸消耗的份额。数出格数，乘每格代表的能量，就能求出呼吸消耗。')
  else studyPart(g,'净生产份额','绿色格表示总固定量扣除植物呼吸后的部分。它没有扣除动物和微生物的呼吸消耗。')
  g.userData.energy=G/10
  k.soft([.518,tokenScale,.654],cost?amber:mint,[0,tokenScale*.5,0],g,.049)
  k.soft([.41,.026,.373],cost?gold:lime,[0,tokenScale+.013,0],g,.013)
  k.bind?.(g,1,bounded((i+1)*10,10,80))
 }
 fixedChildren(rows)
 const output=part(k,'呼吸消耗示意',[1.627,.184,.033])
 studyPart(output,'呼吸消耗方向','植物呼吸释放有机物中的能量，一部分供生命活动利用，一部分以热散出。具体消耗量读橙色格。')
 for(let j=0;j<3;j++){
  const x=.261*j
  const tail=line(24,t=>[x+(t<.9?.062*sin(turn*t):0),-.218+t*.754,.067])
  pipe(k,output,tail,.026,amber,32)
  k.arrow([x,.536,.067],[x,.774,.067],amber,.026,output)
 }
 k.label('总固定 '+G+' kJ/(m²·d)',[-.781,.513,.047],leaf)
 k.label('呼吸 '+budget.respired+' kJ/(m²·d)',[1.886,.933,.121],amber)
 k.label('净生产 '+budget.net+' kJ/(m²·d)',[1.848,-1.209,.936],mint)
 k.view([-.198,.23,-.169,.12][step],[.209,.301,.12,.248][step],1.093)
 k.tick(t=>{
  sun.rotation.z=.156*sin(turn*t)
  paths.forEach(([p,o],j)=>{
   p.getPoint((j/3+t*2)%1,o.position)
   o.position.z+=.105
  })
  bloom.rotation.z=.09*sin(turn*t)
 })
}


function island(k,g,pos,w,l){
 const [x,y,z]=pos
 // The central layer fills the gap between turf and lower rim.
 k.soft([w,.215,l],'#a96a3e',[x,y+.005,z],g,.092)
 const turf=k.soft([w+.047,.151,l+.047],'#67b732',[x,y+.188,z],g,.074)
 k.soft([w+.091,.193,l+.091],cyan,[x,y-.199,z],g,.093)
 return turf
}
function tree(k,g,pos,size,palette,woodland){
 const plant=part(k,'树木',pos,g)
 plant.scale.setScalar(size)
 if(woodland)k.mesh(woodland.trunk,'#744029',[0,0,0],plant)
 else ax(k,plant,[0,.593,0],.139,1.186,'#744029',.074,15)
 const cluster=(pos,size,color,n)=>{
  if(woodland)k.mesh(woodland.crown,color,pos,plant).scale.set(...size)
  else orb(k,plant,pos,size,color,n)
 }
 for(let j=0;j<3;j++){
  const a=turn*j/3,x=.354*cos(a),z=.317*sin(a)
  k.rod([0,.592,0],[x,1.024,z],.043,'#934625',plant)
  cluster([x*.941,1.172,z],[.475,.504,.421],palette[j],15)
 }
 cluster([0,1.546,0],[.513,.527,.528],palette[2],17)
 return plant
}
function population(k,[natural,migration],step){
 k.grounded=true
 const total=lastCount(natural,migration)
 const nature=part(k,'观察区域',[0,-.537,.033])
 studyPart(nature,'种群统计边界','岛屿边缘标出统计范围。以期初的 40 只为起点，期末仍在同一区域内计数，才能比较数量变化。')
 studyPart(island(k,nature,[0,-.241,0],5.109,3.739),'鸟群栖息地','草地是期末鸟群所在的统计区域。数完每一排，再检查最后一排是否满十只。')
 const ground=-.241+.188+.151/2
 const trees=seq(5,i=>tree(k,nature,[-2.179+i*.437,ground,-1.681],.273+.132*(i%3),['#006e62','#00a16e',leaf]))
 studyPart(trees,'栖息地树木','树木和鸟生活在同一区域，但属于不同物种。统计题设鸟类的种群数量时只数这种鸟的个体。')
 const rocks=seq(7,i=>orb(k,nature,[1.063+.156*i,.051,-1.641],[.094,.051+(i%3)*.031,.165],i%2?steel:silver,13))
 studyPart(rocks,'岸边参照物','后排的石块标出固定岸线的位置。比较前后两次记录时，先用这些参照物核对观察范围。')
 // One model per bird, batched by body part to avoid hundreds of draws.
 const birds=part(k,'期末个体',[0,.189,.091],nature)
 studyPart(birds,'期末鸟群','每个白色身体对应期末的一只鸟。每满一排是十只，最后一排不足十只的部分要逐个数。')
 const coords=seq(total,j=>[(j%10-4.5)*.477,0,1.367-Math.floor(j/10)*.446])
 const offset=(x,y,z)=>coords.map(p=>[p[0]+x,y,p[2]+z])
 const bodySize=[.128,.113,.154]
 const body=beadBatch(k,birds,'身体',coords,bodySize,pearl,new T.SphereGeometry(1,12,8))
 const pupils=new T.InstancedMesh(new T.SphereGeometry(.018,6,4),k.mat(pearl),total*2)
 pupils.name='眼睛'
 const pose=new T.Matrix4()
 coords.forEach(([x,y,z],j)=>{
  pupils.setMatrixAt(2*j,pose.makeTranslation(x+.107,y+.149,z+.101))
  pupils.setMatrixAt(2*j+1,pose.makeTranslation(x+.146,y+.149,z+.014))
 })
 birds.add(pupils)
 const head=beadBatch(k,birds,'头部',offset(.068,.114,.033),[.093,.093,.086],ink)
 studyPart([head,pupils],'鸟头与眼睛','每只鸟有一个黑色头部和一双眼睛。用鸟头核对身体数时，每只鸟只计一次。')
 studyPart(beadBatch(k,birds,'喙',offset(.177,.107,.088),[.067,.026,.026],gold),
  '鸟喙与朝向','鸟喙朝向用于辨认外形。要判断迁入多还是迁出多，请看岛边的迁移标记。')
 const wings=[-1,1].map(s=>beadBatch(k,birds,'翅膀',offset(s*.106,.021,-.021),[.044,.086,.135],navy))
 studyPart(wings,'成对翅膀','一只鸟有一对翅膀。若按翅膀计数，要把总数除以二，才能与按身体统计的个体数比较。')
 // Stretch the shanks beneath the bobbing bodies. The paired feet never
 // leave the island, even on the seventh row at maximum population.
 const legs=k.group([0,ground,.091],nature)
 // Measure the underside at a leg axis on the shared, symmetric mesh.
 // The tapered tips meet that same face at both extremes of the bob.
 const sample=new T.Mesh(body.geometry,body.material)
 sample.scale.set(...bodySize);sample.updateMatrixWorld()
 const dx=.022,dz=.041
 const underside=new T.Raycaster(v([dx,-.2,-dz]),v([0,1,0])).intersectObject(sample,false)[0].point.y
 const shank=new T.LatheGeometry([[0,0],[.013,0],[.011,.8],[0,1]].map(p=>new T.Vector2(...p)),8)
 const joints=new T.InstancedMesh(shank,k.mat(amber),total*2)
 const feet=new T.InstancedMesh(new T.SphereGeometry(1,8,4),k.mat(gold),total*2)
 legs.add(joints);nature.add(feet)
 coords.forEach(([x,,z],j)=>{
  for(const side of [-1,1]){
   const i=2*j+(side+1)/2,px=x+dx*side,pz=z-dz*side
   joints.setMatrixAt(i,pose.makeTranslation(px,0,pz))
   feet.setMatrixAt(i,pose.makeScale(.035,.009,.023).setPosition(px+.012,ground+.009,pz+.097))
  }
 })
 studyPart([joints,feet],'鸟足','每只鸟的两只脚都落在样地上。观察时以白色身体为计数单位，避免把左右脚重复计数。')
 k.bind?.(legs,0,natural===15?-15:natural+1)
 k.bind?.(feet,0,natural===15?-15:natural+1)
 k.bind?.(birds,0,natural===15?-15:natural+1)
 const edge=part(k,'迁移方向')
 const start=migration>0?[3.476,-.03,.607]:[2.353,-.03,.607]
 const end=migration>0?[2.353,-.03,.607]:[3.476,-.03,.607]
 if(migration!==0){
  studyPart(edge,migration>0?'净迁入箭头':'净迁出箭头',migration>0
   ?'箭头指向岛内，说明迁入多于迁出。期末数量要加上两者的差额，不能把这个差额当作全部迁入数。'
   :'箭头指向岛外，说明迁出多于迁入。净迁移是负数，和自然变化相加时要保留负号。')
  k.arrow(start,end,amber,.063,edge)
  k.bind?.(edge,1,-migration)
 }else{
  studyPart(edge,'迁移相抵标记','圆环表示迁入数与迁出数相等，净迁移为零。仍可能有鸟迁入，也有同样多的鸟迁出。')
  k.ring(.179,.039,amber,[2.881,-.069,.617],edge)
 }
 for(const s of [-1,1]){
  const g=part(k,'自然变化标记',[-2.943,-.134,.793*s])
  studyPart(g,s<0?'自然变化加键':'自然变化减键',s<0
   ?'加号调高出生数减死亡数的差值。固定净迁移时，差值每增一只，期末数量也增一只。'
   :'减号调低自然净变化。差值小于零时，说明统计期内死亡数多于出生数。')
  ax(k,g,[0,0,0],.255,.089,s<0?azure:red)
  k.box([.288,.032,.05],pearl,[0,.0605,0],g)
  if(s===-1)for(const sign of [-1,1])k.box([.05,.032,.119],pearl,[0,.0605,sign*.0845],g)
  k.bind?.(g,0,bounded(natural-s,-15,15))
 }
 k.label('自然变化 '+plus(natural)+' 只',[-2.942,-.011,-.723],azure)
 k.label('净迁移 '+plus(migration)+' 只',[2.861,.036,.605],amber)
 const endLabel=k.label('期末 '+total+' 只',[.311,-.671,1.964],mint)
 if(endLabel)endLabel.pin=[0,29]
 k.view([-.124,.143,-.079,.008][step],[.823,.954,.748,1.214][step],.927)
 const advance=t=>{
  birds.position.y=.189+.028*sin(t*turn*2)
  legs.scale.y=birds.position.y-ground+underside
 }
 advance(0);k.tick(advance)
}

function canopy(k,[a,b],step){
 k.grounded=true
 const forest=part(k,'垂直分层林地',[-1.61,-1.427,0])
 studyPart(forest,'林地样方','以同一块林地为比较范围，依次看树冠上方、树冠和灌木之间以及近地面的光量。')
 studyPart(island(k,forest,[0,-.166,0],2.938,2.313),'林下样地','林下样地位于灌木层下方。到达草地的光量对应右侧最下方的蓝色亮点。')
 const ground=-.166+.188+.151/2
 const woodland={
  trunk:new T.LatheGeometry([[0,0],[.204,0],[.154,.072],[.128,.186],[.074,1.186],[0,1.186]].map(p=>new T.Vector2(...p)),15),
  crown:new T.SphereGeometry(1,15,10)
 }
 const high=part(k,'上层树冠',[0,ground,0],forest)
 const low=part(k,'下层灌木',[0,ground,0],forest)
 studyPart(high,'上层乔木','树冠先接收上方的光。合拢后点选乔木改变上层透光率，观察层间和林下的亮点怎样一起变化。')
 studyPart(low,'下层灌木','灌木接收到的是穿过树冠的光。只改下层透光率时，层间读数不变，林下读数才会改变。')
 for(const [x,z,r] of [[-.898,-.316,1.093],[.019,-.731,1.391],[.833,-.163,1.177]]){
  tree(k,high,[x,0,z],r,['#006d57','#059646','#36b528'],woodland)
 }
 for(let j=0;j<6;j++){
  const x=-1.177+j*.478,z=.517+.136*sin(j*2.142)
  tree(k,low,[x,0,z],.283+.206*(j%2),['#208932','#72a821','#a4da11'],woodland)
 }
 fixedChildren(high)
 fixedChildren(low)
 const turf=new T.SphereGeometry(1,12,5,0,turn,0,PI/2)
 const cover=seq(10,j=>{
  const o=k.mesh(turf,j%2?lime:mint,[-1.279+.267*j,ground,.951],forest)
  o.userData.detached={side:T.DoubleSide}
  o.scale.set(.083,.105,.098)
  return o
 })
 studyPart(cover,'林下地被','前排低矮的地被标出林下位置。这里读的是穿过上面两层的光量，没有再扣除地被截留的光。')
 k.bind?.(high,0,a===90?10:a+10)
 k.bind?.(low,1,b===90?10:b+10)
 const {middle,floor}=lightBudget(a,b)
 const shafts=[],pulse=new T.SphereGeometry(1,17,12)
 const bead=new T.SphereGeometry(1,6,8,0,PI),fastener=new T.CylinderGeometry(.049,.049,.019,12)
 const points=seq(100,i=>[(i%20-9.5)*.127,.284-Math.floor(i/20)*.141,.0965])
 // Two continuous rear rails hold the three equal-count panels. Keep the
 // front edges clear so the rightmost column remains visible at every step.
 const rails=k.group([1.633,.049,0])
 studyPart(rails,'百格光量板','三块板使用相同的基准。每排二十格，每板五排，亮点数表示相对冠层上方入射光还剩多少份。')
 for(const side of [-1,1])k.soft([.104,3.034,.084],steel,[1.107*side,0,-.1385],rails,.024)
 for(let j=0;j<3;j++){
  const y=1.24-1.191*j,n=[100,middle,floor][j]
  const name=['上方','层间','林下'][j],color=[gold,amber,azure][j]
  const tile=part(k,name,[1.633,y,0])
  studyPart(tile,name+'百格板',[
   '顶板的五排亮点合计一百份，表示照到林冠上方的全部入射光。',
   '中板记录到达灌木层的光。上层树冠的透光率改变时，中板和底板的亮点数都会改变。',
   '底板记录到达林下的光。橙色短线标出的格子在中板上仍亮着，光在灌木层被截去。'
  ][j])
  k.soft([2.769,.867,.193],navy,[0,0,0],tile,.072)
  k.box([1.946,.019,.012],color,[0,.349,.1025],tile)
  for(const side of [-1,1]){
   const head=k.mesh(fastener,silver,[1.107*side,0,-.19],tile)
   head.rotation.x=PI/2
   k.box([.055,.011,.004],ink,[1.107*side,0,-.2015],tile)
  }
  fixedChildren(tile)
  const lit=beadBatch(k,tile,'光量 '+name,points.slice(0,n),[.051,.051,.052],color,bead)
  studyPart(lit,name+'光量',[
   '把上方入射光定为一百份。每个金色亮点代表其中一份，也是另两块板上每个亮点的计量单位。',
   '穿过上层树冠的光到达灌木层。用中板亮点数除以上板亮点数，就能求出上层透光率。',
   '蓝色亮点表示最后到达林下的光。用它除以层间光量得到下层透光率，除以上方光量得到两层总透光率。'
  ][j])
  const dim=beadBatch(k,tile,'暗格 '+name,points.slice(n),[.031,.031,.026],steel,bead)
  for(const dots of [lit,dim])if(dots)dots.userData.detached={side:T.DoubleSide}
  if(dim)studyPart(dim,'未透光暗格','每个暗格表示上方入射光中未到达这一高度的一份。它可能被吸收，也可能被反射。')
  if(j===2){
   // Only mark positions that were lit on the middle panel. Keep the full
   // set of dim points so both boards still use the original 100-cell scale.
   const cuts=new T.InstancedMesh(new T.BoxGeometry(.077,.017,.009),k.basic(amber),middle-floor)
   for(let i=floor;i<middle;i++){
    const [x,y]=points[i]
    cuts.setMatrixAt(i-floor,new T.Matrix4().makeTranslation(x,y-.046,.101))
   }
   tile.add(studyPart(cuts,'灌木截光标记','林下暗格中的橙色短线只标出被灌木层截去的部分。短线数加蓝色亮点数，应等于层间亮点数。'))
  }
  if(j!==0)k.bind?.(tile,j-1,(j===1?a:b)===90?10:(j===1?a:b)+10)
  const label=k.label(name+' '+n+' 份',[1.361,.201,.104],color,tile)
  if(label)label.pin=[53,0]
  const guide=part(k,'光线 '+name,[.006,y+.076,.834])
  studyPart(guide,name+'下行光路','沿移动的光点从上向下读三块光量板。光点只指示传播方向，透过的份数要数板上的亮点。')
  k.rod([0,.338,-.118],[0,-.382,-.118],.024,k.mat(color,.316),guide)
  const q=k.mesh(pulse,color,[0,.196,0],guide)
  q.scale.set(.063,.097,.061)
  shafts.push(q)
 }
 for(let i=0;i<6;i++){
  const x=-2.648+.423*i
  studyPart(k.arrow([x+.062,1.837,-.062],[x,1.486,-.048],gold,.024),
   '林冠入射光','金色箭头标出光从林冠上方照入的方向。本课只比较向下透过的部分，忽略侧面照入的光。')
 }
 k.view([-.103,.139,-.143,.053][step],[.187,.24,.151,.108][step],1.039)
 k.tick(t=>shafts.forEach((o,i)=>{o.position.y=.321-.677*((t*2+i/3)%1)}))
}

export const changesModels={heatcap,melting,mole,molarity,dynamicbalance,phscale,respiration,productivity,population,canopy}

