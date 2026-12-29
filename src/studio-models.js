import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {batchRigidParts} from './batches.js'
import {favorable,timeText} from './studio.js'
import {studyPart} from './study-part.js'

const {PI,cos,sin,hypot,min,max,floor,round,abs}=Math,tau=2*PI,O=[0,0,0]
const blue='#2379ee',sky='#60daf3',navy='#1a3553',slate='#477081',mint='#09bc9e',teal='#047e75'
const orange='#ff8120',gold='#ffb52b',brass='#ffca63',coral='#fa5043',cream='#ffefcd',snow='#f6fff9'
const ice='#d7f0f3',rose='#ff497b',leaf='#77bf4f'
const polar=(a,r,z=0)=>[sin(a)*r,cos(a)*r,z]
const add=(a,b)=>a.map((n,i)=>n+b[i])
const lerp=(a,b,u)=>a.map((n,i)=>n+(b[i]-n)*u)
const clamp=(x,l,r)=>max(l,min(r,x))
const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)}
const next=(n,l,h,s=1)=>n+s>h?l:n+s
const name=(o,key,data)=>{o.name=key;Object.assign(o.userData,data);return o}
const samples=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
function paint(k,c,shine=.09,metal=.245){
 const m=k.mat(c,1,metal,.239)
 m.emissive.set(c);m.emissiveIntensity=shine
 return m
}
function disk(k,r,h,m,p,g,n=48){
 const o=k.mesh(new T.CylinderGeometry(r,r,h,n),m,p,g)
 o.rotation.x=PI/2
 return o
}
const loop=(k,r,d,m,p,g,n=64)=>k.mesh(new T.TorusGeometry(r,d,8,n),m,p,g)
function cap(k,p,r,c,g){
 const ring=k.group(p,g)
 disk(k,r,.043,navy,O,ring,28)
 loop(k,r*.84,r*.117,brass,[0,0,.021],ring,32)
 disk(k,r*.67,.036,c,[0,0,.033],ring,28)
 return ring
}
// Keep the original nodes for picking and for the assembly sheet. The
// static subtrees only need the initial flush, never a per-frame upload.
function batchFixed(k,subtree){
 batchRigidParts({root:k.root},subtree)
}
function repeatAt(source,positions){
 for(const p of positions){
  const copy=source.clone()
  copy.position.fromArray(p)
  source.parent.add(copy)
 }
}
function raised(k,shape,h,b,m,pos,g){
 return k.mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:18}),m,pos,g)
}
// The engraved numerals use a single small mesh per colour, with no font downloads or canvas.
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const strokes={
 a:[-.289,.5,.289,.5],b:[.289,.5,.289,0],c:[.289,0,.289,-.5],d:[-.289,-.5,.289,-.5],
 e:[-.289,0,-.289,-.5],f:[-.289,.5,-.289,0],g:[-.289,0,.289,0],
 i:[0,-.285,0,.285],s:[.18,.55,-.18,-.55],j:[0,.22,0,.217],l:[0,-.219,0,-.222]
}
function numerals(k,items,c,g){
 const coords=[]
 for(const [text,x,y,z,h] of items){
  const word=String(text)
  for(let j=0;j<word.length;j++){
   const ch=word[j],code=segments[ch]||({'-':'g','+':'gi','/':'s',':':'jl'})[ch]||''
   const cx=x+h*.84*(j-(word.length-1)/2)
   for(const letter of code){
    const [x1,y1,x2,y2]=strokes[letter],mag=h*.078/hypot(x2-x1,y2-y1)
    const dx=(y2-y1)*mag,dy=(x1-x2)*mag
    const a=[cx+x1*h+dx+dy,y+y1*h+dy-dx,z],b=[cx+x1*h-dx+dy,y+y1*h-dy-dx,z]
    const u=[cx+x2*h-dx-dy,y+y2*h-dy+dx,z],v=[cx+x2*h+dx-dy,y+y2*h+dy+dx,z]
    coords.push(...a,...b,...u,...a,...u,...v)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 return k.mesh(geo,k.basic(c),O,g)
}
function badge(k,text,p,w,h,c,g){
 const o=k.group(p,g)
 k.soft([w,h,.094],navy,O,o,.044)
 k.soft([w-.067,h-.07,.029],c,[0,0,.057],o,.016)
 numerals(k,[[text,0,0,.078,h*.503]],snow,o)
 return o
}

// Two ten-frames keep the five-plus-five grouping visible even when one side is empty.
function split(k,[n],step){
 k.view(.046,.124,1.075)
 k.rearZ=-.4565
 const star=new T.Shape(samples(9,(_,i)=>new T.Vector2(...polar(i*PI/5,i%2?.126:.251))))
 star.closePath()
 const stars=[]
 // Share each mould across both trays. The bevel now fits inside the
 // circular lip even at a star tip, with a sliding stem below the token.
 const well=new T.CylinderGeometry(.287,.287,.038,30).rotateX(PI/2)
 const lip=new T.TorusGeometry(.283,.012,8,32)
 const tokenShape=(depth,b)=>new T.ExtrudeGeometry(star,{depth,bevelSize:b,bevelThickness:b,bevelSegments:2})
 const shell=tokenShape(.092,.014),inset=tokenShape(.017,.006)
 const hub=new T.CylinderGeometry(.036,.036,.025,16).rotateX(PI/2)
 const shaft=new T.CylinderGeometry(.037,.037,1,16).rotateX(PI/2)
 const joint=new T.SphereGeometry(.037,24,10,0,tau,0,PI/2).rotateX(PI/2)
 const rearRim=new T.TorusGeometry(.204,.023,8,28)
 const stamp=new T.Matrix4(),rearInk=k.basic(snow)
 for(const dir of [-1,1]){
  const count=dir<0?n:10-n,shade=dir<0?blue:orange,ink=dir<0?'#074c92':'#b94317'
  const tray=name(k.group([1.777*dir,-.13,0]),'ten-frame',{count,dir})
  studyPart(tray,'十格框','蓝框放蓝星，橙框放橙星。翻到背面，看白星落在哪个框里。每个框有两排，每排能放 5 颗星。')
  k.soft([3.376,2.739,.206],paint(k,ink),[0,0,-.3305],tray,.021)
  k.soft([3.333,2.67,.114],paint(k,shade),[0,0,-.1705],tray,.047)
  k.soft([3.202,2.468,.099],k.basic(dir<0?'#d9efff':'#ffefd3'),[0,-.009,-.064],tray,.049)
  const back=studyPart(k.group(O,tray),'框背支架','背面的白星标出正面放星星的位置，每排有五个圈。数数空圈，看看它们和另一块板上的白星是不是一样多。')
  trim(k,back,ink,[-1,1].flatMap(sign=>[
   [0,sign*1.123,-.4655,3.15,.121,.064],
   [sign*1.519,0,-.4655,.112,2.125,.064],
   [sign*1.519,sign*1.123,-.516,.246,.203,.037],
   [-sign*1.519,sign*1.123,-.516,.246,.203,.037]
  ]))
  // The rear circles share the front wells' physical centres. Leave
  // empty wells open and reuse the star relief, facing outwards.
  const rings=name(new T.InstancedMesh(rearRim,paint(k,dir<0?sky:brass,.55),10),'rear-wells')
  const marks=count?name(new T.InstancedMesh(inset,rearInk,count),'rear-stars'):null
  back.add(rings)
  if(marks){
   back.add(marks)
   k.bind(marks,0,n+dir)
   // Back and front overlap only in a straight-on view. Don't let a
   // hidden star catch a click through the board at an oblique angle.
   marks.raycast=(ray,hits)=>{
    if(ray.ray.direction.z>0)T.InstancedMesh.prototype.raycast.call(marks,ray,hits)
   }
  }
  const side=dir<0?'蓝框':'橙框'
  studyPart(badge(k,count,[0,1.292,.0325],.805,.607,ink,tray),side+'数字牌',
   count===0?side+'一颗星也没有，牌上就写 0。看看另一个框，10 颗星都到那里去了。':
   count>5?side+'上排有 5 颗，下排有 '+(count-5)+' 颗。两排合起来是 '+count+' 颗，和牌上的数一样。':
   side+'的星星都在上排。从第一颗数到最后一颗，看看是不是和牌上的 '+count+' 一样多。')
  for(const sign of [-1,1])cap(k,[1.389*sign,1.073,.007],.065,shade,tray)
  const polished=paint(k,shade,.22),recess=k.basic(dir<0?'#a8c8ea':'#f0cba3')
  const fill=k.basic(dir<0?sky:brass)
  for(let j=0;j<10;j++){
   const x=(j%5-2)*.608,y=.382-floor(j/5)*.899
   rings.setMatrixAt(j,stamp.makeTranslation(x,y,-.4565))
   const seat=name(k.mesh(well,recess,[x,y,.0045],tray),'star-seat')
   const rim=name(k.mesh(lip,snow,[x,y,.0355],tray),'seat-lip')
   studyPart(rim,'圆格白圈','沿着白圈看，每排有 5 个位置。上排放满了，就从 5 接着数下排的星星，空圈跳过去。')
   if(j<count)studyPart(seat,'放星的圆格','一颗星占一个圆格。用手指着有星的格子，一个一个数，再和框上方的数字对一对。')
   else studyPart(seat,'空圆格','每个框刚好能放 10 颗星。数一数这个框还空着几格，另一个框就有几颗星。')
   if(j>=count)continue
   const token=name(k.group([x,y,.063],tray),'star',{dir,index:j})
   token.raycast=ray=>ray.ray.direction.z<=0
   studyPart(token,dir<0?'蓝框的星星':'橙框的星星',dir<0?'点一颗蓝星，蓝框就少 1 颗，橙框多 1 颗。两个框合起来还是 10 颗。':'点一颗橙星，橙框就少 1 颗，蓝框多 1 颗。翻到背面，点橙框里的白星也能试。')
   // A rounded tip supports the rocking star. Its back plane stays
   // tangent to the tip under both rotations, even at full extension.
   k.mesh(shell,polished,[0,0,.051],token)
   const inside=k.mesh(inset,fill,[0,0,.163],token)
   inside.scale.set(.663,.663,1)
   k.mesh(hub,snow,[0,0,.1985],token)
   const stem=name(k.mesh(shaft,shade,[x,y,0],tray),'star-stem',{index:j})
   const tip=name(k.mesh(joint,ink,[x,y,0],tray),'star-joint',{index:j})
   studyPart([stem,tip],'托星杆','从侧面看，杆顶的小圆头托着星星。星星向前摇一下又退回原来的圆格，这颗星只数一次。')
   // Removing one from the left decreases n, removing one from the right increases it.
   k.bind(token,0,dir<0?n-1:n+1)
   stars.push({token,stem,tip,marks})
  }
  k.label((dir<0?'蓝框 ':'橙框 ')+count+' 颗',[0,-1.286,.119],shade,tray)
 }
 const move=t=>stars.forEach(({token:o,stem,tip,marks},j)=>{
  const active=step===0||step===3||(step===1?o.userData.dir<0:o.userData.dir>0)
  const slot=step===2?j-n:j,total=step===1?n:step===2?10-n:10
  const wave=active?Math.exp(-((t*(total+1)-slot-1)**2)*1.187):0
  o.position.z=.063+wave*.229
  o.rotation.y=.413*wave*sin(tau*t*2)
  o.rotation.z=.15*wave
  stem.scale.z=o.position.z-.0235
  stem.position.z=.0235+stem.scale.z/2
  tip.position.z=o.position.z
  const size=.52+.15*wave
  marks.setMatrixAt(o.userData.index,stamp.makeScale(-size,size,-1).setPosition(o.position.x,o.position.y,-.4395))
  marks.instanceMatrix.needsUpdate=true
 })
 move(0);k.tick(move)
}

// Repeat the trim inside its own selectable assembly. Box sizes are in local
// coordinates, with optional rotations about the local X and Z axes.
function trim(k,parent,c,blocks){
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),k.mat(c),blocks.length)
 const block=new T.Object3D()
 blocks.forEach(([x,y,z,w,h,d,ax=0,az=0],i)=>{
  block.position.set(x,y,z)
  block.rotation.set(ax,0,az)
  block.scale.set(w,h,d)
  block.updateMatrix()
  mesh.setMatrixAt(i,block.matrix)
 })
 parent.add(mesh)
 return mesh
}

// Both angles are measured clockwise from twelve. Reading the hour hand must
// account for the fraction of the hour already occupied by the selected minutes.
function clock(k,[h,m],step){
 k.grounded=true
 k.view(0,.022,1.023)
 const caseM=paint(k,teal,.081,.452),rim=paint(k,brass,.092,.521)
 const part=(o,name,note)=>{o.userData.assembly={name,note};return o}
 const body=part(k.group(),'钟壳与支脚','钟壳保护里面的机件，两只支脚让钟面稳稳地朝向我们。')
 const dial=part(k.group(),'钟面与数字','先找上方的 12，顺时针读数。相邻两个数字之间有五小格。')
 const marks=part(k.group(),'分钟刻度','一圈有 60 小格。每隔五小格就有一根更长的刻线。')
 const bells=part(k.group(),'双铃与铃锤','钟顶的两只金属铃受到小锤敲击时会振动发声。从侧面观察铃罩内侧的空腔。')
 const back=part(k.group(),'后盖与调时钮','从背面看，带凸棱的旋钮用来拨动指针，后盖保护里面的传动零件。')
 disk(k,1.836,.412,caseM,[0,0,-.232],body,124)
 disk(k,1.751,.046,navy,[0,0,-.003],body,124)
 disk(k,1.651,.029,k.basic('#fff9e8'),[0,0,.0345],dial,124)
 for(const [r,d,mat,z] of [[1.797,.037,mint,.01],[1.696,.045,rim,.064],[1.618,.014,teal,.062],[1.035,.008,'#cbded9',.0565]])loop(k,r,d,mat,[0,0,z],body,128)
 disk(k,1.661,.058,navy,[0,0,-.467],back,112)
 // Cut the ventilation slots through the removable cover. The dark inner
 // plate behind the openings stays continuous down to the edge of the rim.
 const cover=new T.Shape()
 cover.absarc(0,0,1.514,0,tau,false)
 for(let i=-3;i<=3;i++){
  const slot=new T.Path(),x=i*.177,y=-.628,s=.2035-.0095*i*i
  slot.absarc(x,y+s,.0395,PI,0,true)
  slot.absarc(x,y-s,.0395,0,PI,true)
  slot.closePath()
  cover.holes.push(slot)
 }
 k.mesh(new T.ExtrudeGeometry(cover,{depth:.036,bevelEnabled:false,curveSegments:12}),caseM,[0,0,-.532],back)
 loop(k,1.566,.027,rim,[0,0,-.522],back,112)
 const screw=cap(k,polar(.5*tau/6,1.392,-.553),.082,navy,back)
 screw.rotation.x=PI
 k.box([.065,.012,.006],brass,[0,0,.053],screw)
 repeatAt(screw,samples(4,(_,i)=>polar((i+1.5)*tau/6,1.392,-.553)))
 const flutes=[]
 const hubBase=new T.CylinderGeometry(.299,.299,.064,48)
 const knob=new T.CylinderGeometry(.218,.218,.137,48)
 for(const x of [-.472,.472]){
  k.mesh(hubBase,navy,[x,.243,-.564],back).rotation.x=PI/2
  k.mesh(knob,rim,[x,.243,-.6645],back).rotation.x=PI/2
  k.soft([.405,.095,.064],navy,[x,.243,-.765],back,.031)
  for(let j=0;j<24;j++){
   const a=j*tau/24
   flutes.push([x+.224*sin(a),.243+.224*cos(a),-.663,.023,.014,.117,0,-a])
  }
 }
 trim(k,back,brass,flutes)
 batchFixed(k,back)
 // Revolve both faces of each bell. The two small openings at the top
 // seat the mounting posts, while the rolled lip joins the inner wall.
 const dome=new T.LatheGeometry([
  [.058,.34],[.175,.323],[.304,.273],[.419,.178],[.478,.067],[.494,-.044],
  [.466,-.044],[.448,.064],[.392,.159],[.291,.249],[.17,.295],[.058,.31],[.058,.34]
 ].reverse().map(([x,y])=>new T.Vector2(x,y)),64)
 const lacquer=paint(k,orange)
 for(const side of [-1,1]){
  const leg=k.group([side*.969,-1.492,-.168],body);leg.rotation.z=side*.392
  k.cyl(.081,.117,.43,rim,[0,-.164,0],leg)
  // The struts splay outwards, but each shoe and its sole sit level.
  const shoe=k.group([.397*sin(leg.rotation.z),-.397*cos(leg.rotation.z),0],leg)
  shoe.rotation.z=-leg.rotation.z
  k.soft([.389,.118,.422],navy,O,shoe,.045)
  k.soft([.343,.039,.371],teal,[0,-.0785,0],shoe,.013)
  const bell=k.group([side*1.352,1.651,-.145],bells);bell.rotation.z=-side*.686
  k.cyl(.058,.058,.704,navy,[0,-.012,0],bell)
  k.mesh(dome,lacquer,O,bell)
  k.ring(.482,.032,rim,[0,-.076,0],bell)
  k.cyl(.113,.091,.091,caseM,[0,.3855,0],bell)
  k.rod([side*.132,2.011,-.19],[side*.813,2.011,-.19],.027,navy,bells)
  k.ball(.079,rim,[side*.813,2.011,-.19],bells)
 }
 k.tube([[-1.617,1.974,-.145],[-1.653,2.126,-.145],[-1.427,2.215,-.145],
  [0,2.253,-.145],[1.427,2.215,-.145],[1.653,2.126,-.145],[1.617,1.974,-.145]],.043,rim,bells)
 k.rod([0,1.82,-.19],[0,1.95,-.19],.038,navy,bells)
 k.soft([.291,.139,.201],rim,[0,2.011,-.192],bells,.042)
 const numbers=[],tips=[]
 const major=new RoundedBoxGeometry(.066,.169,.036,1,.011)
 for(let i=0;i<60;i++){
  const a=i*tau/60
  const tick=i%5?k.box([.026,.09,.022],slate,polar(a,1.528,.06),marks):
   k.mesh(major,navy,polar(a,1.4885,.067),marks)
  name(tick,'minute-tick',{i}).rotation.z=-a
  if(i%5===0){
   tips.push([...polar(a,1.535,.0875),.033,.035,.005,0,-a])
   // The inward corners of the two-digit labels at ten and eleven must
   // clear the raised circular line, including when viewed edge-on.
   const [x,y]=polar(a,i>=50?1.252:1.216)
   numbers.push([i/5||12,x,y,.051,i===0||i%15===0?.228:.205])
  }
 }
 trim(k,marks,brass,tips)
 batchFixed(k,marks)
 numerals(k,numbers,navy,dial)
 const hourAngle=(h%12+m/60)*tau/12,minuteAngle=m*tau/60
 for(const [minute,angle,r,width,color] of [[false,hourAngle,.917,.113,blue],[true,minuteAngle,1.459,.061,orange]]){
  const hand=name(k.group([0,0,minute?.224:.142]),minute?'minute-hand':'hour-hand',{angle})
  if(minute)part(hand,'分针','拖动橙色长针外侧的圆环，每次调整 5 分钟。分针走一圈，正常走时的时针走一大格。')
  else part(hand,'时针','拖动蓝色短针的圆环调小时。半点时，短针正好在两个小时数字的中间。')
  hand.rotation.z=-angle
  const shape=new T.Shape([[0,r],[-width,r*.748],[-width*.728,-.174],[0,-.299],[width*.728,-.174],[width,r*.748]].map(([x,y])=>new T.Vector2(x,y)))
  raised(k,shape,.022,.012,paint(k,color,.196),O,hand)
  k.rod([0,.236,.046],[0,r*.806-(minute?.108:.146),.046],.012,k.basic(snow),hand)
  const tip=loop(k,minute?.061:.093,.012,navy,[0,r*.806,.046],hand,32)
  // Keep the inner grip selectable when both hands line up at twelve.
  const grip=disk(k,.135,.012,k.basic(color,0),[0,r*.806,.312-hand.position.z],hand,32)
  grip.layers.set(1)
  const readHand=(x,y)=>{
   if(hypot(x,y)<.15)return minute?{1:m}:{0:h}
   const units=12*Math.atan2(x,y)/tau
   const count=(round(units-(minute?0:m/60))+24)%12
   return minute?{1:count*5}:{0:count||12}
  }
  readHand.planeZ=hand.position.z+tip.position.z
  k.dragXY(hand,readHand)
  k.tick(t=>{const scale=1+((step<2)===minute?.3:.04)*sin(PI*t);tip.scale.set(scale,scale,1)})
 }
 // The teaching clock holds the chosen reading. Each chapter illustrates
 // one minute on the separate seconds hand, including the preview wrap.
 const second=part(name(k.group([0,0,.32]),'second-hand'),'秒针','红色细针走一小格表示 1 秒，转一圈是 60 秒。这里加快演示，时针和分针保留你拨出的读数。')
 k.rod([0,-.278,0],[0,1.535,0],.014,k.basic(coral),second)
 disk(k,.063,.029,coral,[0,-.339,0],second,32)
 disk(k,.031,.006,rim,[0,-.339,.0175],second,24)
 k.tick(t=>{second.rotation.z=-tau*(step+t)})
 const hub=part(k.group(),'中心轴','三根针绕同一个中心转动。侧面看，三根针在不同高度，可以相互越过。')
 // The three collars terminate at the faces of the hands. Their different
 // heights also leave room for the raised grip rings when the hands align.
 for(const [a,b,r] of [[.049,.13,.112],[.176,.212,.099],[.258,.306,.076],[.334,.3465,.055]]){
  disk(k,r,b-a,navy,[0,0,(a+b)/2],hub,32)
 }
 cap(k,[0,0,.368],.147,teal,hub)
 const arcLength=step===2?m/60*tau/12:minuteAngle
 const start=step===2?(h%12)*tau/12:0,r=step===2?.992:1.604
 const guide=part(k.group(),'读数提示',step===2?'看蓝点从整点走过了多远。过去半小时，就走了半个大格。':'从 12 顺时针数到分针所指的刻线，数出经过的分钟。')
 if(arcLength>0&&step>0&&step<3)k.tube(samples(77,t=>polar(start+arcLength*t,r,step===2?.076:.136)),.012,k.basic(step===2?blue:orange),guide)
 const track=k.ball(.048,k.basic(step===2?blue:orange),O,guide)
 track.scale.z=.25
 k.tick(t=>track.position.fromArray(polar(start+arcLength*ease(t),r,step===2?.105:.166)))
 if(step===3){
  const readout=part(badge(k,timeText(h,m),[2.447,-1.21,-.078],1.456,.662,teal),'数字读数','冒号左边是小时，右边是分钟。')
  // Seat the arm on the exposed back of the case, clear of the removable
  // cover. Two equal spacers carry the display forward to its reading plane.
  name(k.soft([1.59,.168,.094],navy,[-.382,0,-.407],readout,.021),'readout-arm')
  name(disk(k,.031,.032,rim,[-1.122,0,-.47],readout,24),'readout-fastener')
  const spacer=name(disk(k,.055,.313,rim,[-.305,0,-.2035],readout,32),'readout-spacer')
  repeatAt(spacer,[[.305,0,-.2035]])
 }
 k.label(step<2?'分针 · '+m+' 分':'时针 · '+h+' 时',polar(step<2?minuteAngle:hourAngle,step<2?1.279:.784,.293),step<2?orange:blue)
 k.label(step===3?timeText(h,m):step===2?'一大格是一小时':'一大格是五分钟',[0,1.741,.04],teal)
}


// The wings share one local profile. A rigid half-turn about the vertical axis
// places the measuring points on their reflected locations.
function mirror(k,[a,b],step){
 if(step===3)k.frameTimes=[0,.3,.426,.55,.8]
 k.view(0,0,1.041)
 const profile=new T.Shape()
 profile.moveTo(.066,.184)
 profile.bezierCurveTo(.72,1.278,3.286,2.768,3.215,1.081)
 profile.bezierCurveTo(3.168,.283,2.89,.021,2.472,-.187)
 profile.bezierCurveTo(3.19,-.765,2.605,-1.678,1.746,-1.679)
 profile.bezierCurveTo(.938,-1.699,.329,-.872,.066,-.228)
 profile.closePath()
 const stains=[
  [[.276,.313],[1.033,1.31,2.738,2.138,2.945,1.327],[2.113,1.495,1.163,.581,.276,.313]],
  [[.433,.287],[1.367,.425,2.175,1.408,2.967,1.117],[2.883,.37,2.454,.234,.433,.287]],
  [[.285,-.284],[1.522,-.194,2.101,-.172,2.47,-.578],[2.528,-.996,1.195,-1.104,.285,-.284]],
  [[.286,-.36],[.937,-1.038,1.899,-1.213,2.233,-.973],[2.006,-1.774,.794,-1.383,.286,-.36]]
 ]
 const u=.549,Y=.11
 const moving=[]
 // Keep the paper and all its relief on the back side of the mathematical
 // hinge. The selected points themselves stay at z=0, so folding maps
 // x to -x without changing the distances used by the lesson.
 const sheet=new T.ExtrudeGeometry(profile,{depth:.019,bevelSize:.008,bevelThickness:.008,bevelSegments:2,curveSegments:18})
 const patternShapes=stains.map(([origin,...segments])=>{
  const shape=new T.Shape()
  shape.moveTo(...origin)
  for(const args of segments)shape.bezierCurveTo(...args)
  shape.closePath()
  return [new T.ExtrudeGeometry(shape,{depth:.009,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:18}),
   new T.ShapeGeometry(shape,18)]
 })
 const sockets=new T.CylinderGeometry(.127,.127,.019,32).rotateX(PI/2)
 const rims=new T.TorusGeometry(.114,.0105,8,32)
 for(const sign of [-1,1]){
  const index=sign<0?0:1,value=sign<0?a:b
  const wing=name(k.group(),'wing',{sign})
  wing.scale.x=sign
  const inks=new Map()
  function color(c){
   if(inks.has(c))return inks.get(c)
   const m=paint(k,c,.116)
   if(sign>0&&step===3){m.transparent=true;m.depthWrite=false;moving.push(m)}
   inks.set(c,m)
   return m
  }
  studyPart(name(k.mesh(sheet,color(navy),[0,0,-.105],wing),'wing-sheet'),
   sign<0?'左侧翅膀':'右侧翅膀',sign<0?'对折时左翅留在原地。可以用它的外边和花纹作参照，检查右翅有没有对齐。':'对折时右翅绕着中间的竖线翻到左边。看上下两段弯边能不能和左翅的边叠在一起。')
  const patterns=[],prints=[],spots=[],segments=[]
  for(const [i,[face,back]] of patternShapes.entries()){
   const ink=[orange,brass,mint,sky][i]
   const reverse=color(ink).clone()
   reverse.side=T.BackSide
   reverse.userData.detached={side:T.DoubleSide}
   if(reverse.transparent)moving.push(reverse)
   patterns.push(name(k.mesh(face,color(ink),[0,0,-.074],wing),'wing-pattern'))
   prints.push(name(k.mesh(back,reverse,[0,0,-.114],wing),'wing-print'))
  }
  // Each white disk rests on a single flat coloured inlay, away from
  // its bevel and from the lower paper exposed between adjacent inlays.
  for(const [x,y,r] of [[2.59,1.48,.103],[2.21,1.35,.078],[1.841,1.189,.061],[2.211,-.606,.098],[1.91,-.66,.071]]){
   spots.push(name(disk(k,r,.02,color(cream),[x,y,-.051],wing,24),'wing-freckle'))
  }
  studyPart(patterns,'翅面花纹','左右各有四块彩色花纹。找出同色的两块，看看它们的尖端和弯边分别朝哪边。')
  studyPart(prints,'翅背印纹','右翅翻到左边后，朝向你的是翅膀背面。顺着背面的彩色弯边，看看它和左翅的花纹能不能对齐。')
  for(const print of prints)print.userData.assembly.readFromBack=true
  studyPart(spots,'固定白斑','每只翅膀上方有三个白斑，下方有两个。对折时，左右同样大、同样高的白斑会一对一重合。')
  // Leave each socket's full diameter free of the measuring line.
  for(let j=0;j<=4;j++){
   const x0=j?j*u+.127:0,x1=j===4?4.32*u:(j+1)*u-.127
   segments.push(name(k.rod([x0,Y,-.066],[x1,Y,-.066],.012,color(cream),wing),'wing-measure'))
  }
  studyPart(segments,'斑点测距线','横线和中间的折痕成直角。两个粉红斑点都在这条线上，可以从折痕向两边数格。')
  for(let j=1;j<=4;j++){
   const pos=[j*u,Y,0]
   const seat=name(k.group(pos,wing),'socket',{sign,j})
   studyPart(seat,'等距定位槽','从折痕向外数，第一个圆槽离折痕一格。展开时点一个槽，就能把这边的斑点移过去。')
   k.mesh(sockets,color(teal),[0,0,-.0685],seat)
   k.mesh(rims,color(cream),[0,0,-.0485],seat)
   k.bind(seat,index,j)
  }
  const mark=name(k.group([value*u,Y,0],wing),'spot',{sign,value})
  studyPart(mark,sign<0?'左侧粉斑':'右侧粉斑',sign<0?'左斑中心离折痕 '+a+' 格。先在右翅同一行数出同样多的格子，那里就是它的对称位置。':'右斑中心离折痕 '+b+' 格。对折后它会落在左边，离折痕仍是 '+b+' 格。')
  disk(k,.171,.013,color(cream),[0,0,-.0315],mark,46)
  disk(k,.131,.01,color(rose),[0,0,-.02],mark,46)
  const center=disk(k,.055,.008,color(navy),[0,0,-.011],mark,28)
  if(step!==3)k.dragXY(mark,Object.assign(x=>({[index]:clamp(round(sign*x/u),1,4)}),{planeZ:center.position.z}))
  if(sign>0&&step===3){
   const outline=loop(k,.186,.024,k.basic(coral),[0,0,-.14],mark,48)
   studyPart(outline,'折后对照圈','红圈跟着右斑翻过来。等翅膀合好，检查圈心和左斑中心是不是落在同一个圆槽里。')
   k.tick(t=>{
    const f=ease((t-.058)/.736)
    wing.rotation.y=-PI*f
    outline.visible=f>.532
    moving.forEach(m=>m.opacity=1-.859*ease((f-.412)/.416))
   })
  }
  if(step!==3)k.label((sign<0?'左 ':'右 ')+value+' 格',[0,0,.182],sign<0?teal:coral,mark)
 }
 const antennae=[],body=[]
 for(const sign of [-1,1]){
  antennae.push(k.tube([[0,.745,-.24],[sign*.101,1.211,-.19],[sign*.386,1.518,-.175],[sign*.512,1.539,-.169]],.019,navy))
  antennae.push(k.ball(.076,paint(k,brass),[sign*.512,1.539,-.169]))
 }
 studyPart(antennae,'成对触角','两根触角分别向左、向右弯。想象沿中线对折，两端的金色小球应该落在同一个位置。')
 for(let i=0;i<7;i++){
  const radius=.102+.036*sin(i*PI/6)
  body.push(k.ball(radius,paint(k,i%2?teal:navy),[0,-.729+i*.212,-.235]))
 }
 body.push(k.ball(.18,navy,[0,.772,-.235]))
 studyPart(body,'蝴蝶身体','正面看，头和身体各节的中心都在折痕上。对折时，折痕上的点留在原地。')
 studyPart(k.rod([0,-1.838,0],[0,1.757,0],.014,k.basic(teal)),'中间折痕','沿这条竖线对折，只有两边的外形和所有图案都能重合，它才是整个图形的对称轴。')
 const bead=samples(16,t=>{
  const a=(t-.5)*2.29
  return new T.Vector2(.047*cos(a),.047*sin(a))
 })
 bead.push(new T.Vector2(.018,.041),new T.Vector2(.018,-.041),bead[0])
 const guide=name(k.mesh(new T.LatheGeometry(bead,24),k.basic(gold)),'fold-bead')
 studyPart(guide,'折痕指示球','中间的竖线穿过小球的圆孔。小球沿折痕向上滑，经过两条测距线相接的地方时，左右两边都从这里数起。')
 k.tick(t=>guide.position.set(0,-1.782+3.483*ease(t),0))
 k.label('折痕',[0,-1.647,0],teal)
 if(step===3)k.label(a===b?'折后重合':'相差 '+abs(a-b)+' 格',[-a*u,Y,.219],coral)
}

// Every complete layer has three equal pieces. Excess and deficit are integer
// counts of those pieces, so even a non-integral mean conserves the total.
export function distribution(values){
 const sum=values.reduce((a,b)=>a+b,0)
 const needs=[]
 for(const [i,v] of values.entries())for(let j=3*v;j<sum;j++)needs.push([i,j])
 const result=[]
 for(const [i,v] of values.entries())for(let j=3*v-1;j>=0;j--){
  const [dest,level]=j<sum?[i,j]:needs.shift()
  result.push({i,j,dest,level})
 }
 return result
}
function mean(k,v,step){
 k.grounded=true
 k.view(-.151,.156,1.029)
 const sum=v.reduce((a,b)=>a+b,0),unit=.389/3,base=-1.733
 const origin=(i,j)=>[(i-1)*1.825,base+(j+.5)*unit,0]
 const palette=[blue,orange,mint],colors=palette.map(c=>paint(k,c,.121))
 const platform=paint(k,navy),gilt=paint(k,brass,.123,.433)
 // Stack the deck and the three keys below the zero line. This leaves
 // the counting ball its full radius even at the start of each ascent.
 studyPart([
  k.soft([6.181,.211,1.708],platform,[0,base-.2085,0],undefined,.054),
  k.soft([6.026,.047,1.587],gilt,[0,base-.0795,0],undefined,.022)
 ],'共用底座','三座塔从同样高的地方往上搭。只要比较塔顶的位置，就知道哪座塔的层数多。')
 const cubes=new RoundedBoxGeometry(1.214,unit,1.067,1,.018)
 const edged=new RoundedBoxGeometry(1.214,unit-.017,1.067,1,.018)
 const bands=new RoundedBoxGeometry(1.219,.017,1.074,1,.008)
 const moving=[],kept=[],spare=[],dividers=[]
 for(const [i,n] of v.entries()){
  const plate=k.group([(i-1)*1.825,base,0])
  studyPart(plate,'原层数牌','把三块牌上的数字相加，就得到移平前的总层数。小片搬到别处时，牌上仍记着每座塔原来的层数。')
  studyPart(k.soft([1.407,.056,1.276],palette[i],[0,-.028,0],plate,.024),
   '塔底调节板','合拢后，点塔底的彩色板，给这座塔加一层，另外两座不变。加到 9 层再点一次，这座塔就回到 1 层。')
  badge(k,n,[0,-.158,.901],.406,.27,palette[i],plate)
  k.bind(plate,i,next(n,1,9))
  if(step<2)k.label(n+' 层',[0,n*unit*3,.253],palette[i],plate)
  else k.label('原 '+n+' 层',[0,-.013,.831],palette[i],plate)
 }
 for(const piece of distribution(v)){
  const {i,j,dest,level}=piece
  const g=name(k.group(origin(i,j)),'third',piece)
  const marked=j%3===2
  const slice=k.mesh(marked?edged:cubes,colors[i],marked?[0,-.0085,0]:O,g)
  if(i===dest)kept.push(slice)
  else spare.push(slice)
  if(marked)dividers.push(k.mesh(bands,platform,[0,unit*.5-.0085,0],g))
  if(step<2)k.bind(g,i,next(v[i],1,9))
  if(i!==dest){
   const from=origin(i,j),to=origin(dest,level)
   // A transfer across two bays must clear the original middle tower
   // as well as any thirds that a previous transfer has already placed.
   const obstacle=abs(i-dest)===2?base+(max(3*v[1],sum)+.5)*unit:from[1]
   moving.push({g,from,to,high:max(from[1],obstacle)+.065})
  }
 }
 studyPart(kept,'原位小片','这些小片留在原来的塔上。三片合成一层，所以平均高度也可以比整层多出一片或两片。')
 studyPart(spare,'补给矮塔的小片','高塔超出平均高度的部分要补给矮塔。跟着颜色找一找，搬走几片，别处就添了几片。')
 studyPart(dividers,'整层分界条','移平前从底下数，每三片上方有一道深色条。搬动时条也跟着原来的小片走。')
 const avg=name(k.group([0,base+sum*unit,0]),'mean',{sum,unit,base})
 studyPart(avg,'平均高度框','三座塔的总层数除以 3，就是水平框的高度。移平后，三座塔的顶面都和框一样高。')
 for(const z of [-.669,.669]){
  k.rod([-2.71,0,z],[2.71,0,z],.024,navy,avg)
  k.rod([-2.71,.006,z+.018],[2.71,.006,z+.018],.014,k.basic(brass),avg)
 }
 for(const x of [-2.71,2.71]){
  k.rod([x,0,-.669],[x,0,.669],.024,navy,avg)
  cap(k,[x,0,.681],.068,orange,avg)
 }
 avg.visible=step>=2
 if(step>=2)k.label('平均 '+(sum%3?sum+'/3':sum/3)+' 层',[2.69,0,.686],gold,avg)
 // The fixed graduations run outwards through the slot in the travelling
 // collar. The zero graduation comes out of the wider foot of the post.
 const scaleMarks=[]
 for(let i=0;i<=9;i++){
  const y=base+i*.389
  scaleMarks.push(k.rod([i?-2.878:-2.949,y,-.28],[-3.022,y,-.28],.012,slate))
 }
 const profile=[[.026,-.041],[.029,-.0445],[.045,-.0445],[.048,-.041],
  [.048,.041],[.045,.0445],[.029,.0445],[.026,.041],[.026,-.041]].map(p=>new T.Vector2(...p))
 const open=.65,face=new T.ShapeGeometry(new T.Shape(profile))
 const collar=mergeGeometries([
  new T.LatheGeometry(profile,64,open-PI/2,tau-2*open),
  face.clone().rotateY(open-PI),face.rotateX(PI).rotateY(PI-open)
 ])
 for(const sign of [-1,1]){
  const x=sign*2.861
  studyPart([k.cyl(.086,.108,.088,platform,[x,base-.012,-.28]),
   k.rod([x,base+.032,-.28],[x,base+9*.389+.065,-.28],.022,slate),
   k.cyl(.043,.043,.036,gilt,[x,base+9*.389+.083,-.28])],
   '标尺立杆','两根立杆分立在三座塔的两侧，左边的杆上有刻度。移平时它们托住水平框的两端，让三座塔都能对照同一个高度。')
  // End the link inside each wall, clear of the shaft and the bore.
  const link=k.rod([sign*2.82,0,-.28],[sign*2.719,0,-.28],.021,navy,avg)
  const sleeve=k.mesh(collar,gilt,[x,0,-.28],avg)
  if(sign>0)sleeve.rotation.y=PI
  studyPart([link,sleeve],
   '高度框定位套','看立杆上连着横框的金色套环。总共添一层，多出的三片正好每塔分一片，两个套环就一起升高三分之一层。')
 }
 studyPart(scaleMarks,'层高尺','左边最下面的短线和塔底对齐。相邻两条短线之间能放三片，正好是一层。数一数有几段，就能读出层数。')
 const track=k.ball(.049,paint(k,coral))
 studyPart(track,step<2?'数层小球':'等高检查球',step<2?'红球依次从三座塔的底部升到顶部。每次到顶时，对照底座上的层数读一读。':'红球沿水平框从左向右走。等小片搬完，看看三个塔顶能不能都碰到这个高度。')
 function animate(t){
  // distribution removes the topmost piece first and fills each gap
  // bottom up. Lift, traverse, then lower before starting the next pick.
  const progress=step<2?0:step===3?moving.length:clamp((t-.018)/.955,0,1)*moving.length
  for(const [index,{g,from,to,high}] of moving.entries()){
   const f=progress-index
   if(f<=0)g.position.fromArray(from)
   else if(f>=1)g.position.fromArray(to)
   else{
    const cross=ease((f-.25)/.47)
    g.position.set(from[0]+(to[0]-from[0])*cross,
     from[1]+(high-from[1])*ease(f/.25)+(to[1]-high)*ease((f-.72)/.28),.056*sin(PI*cross))
   }
  }
  if(step<2){
   const j=min(2,floor(3*t)),u=3*t-j
   track.position.set((j-1)*1.825,base+v[j]*.389*u,.705)
  }else track.position.set(5.42*(ease(t)-.5),base+unit*sum,.804)
 }
 animate(0);k.tick(animate)
}


// A continuous board hit target is projected live onto z=0 for clicks and drags.
function grid(k,[column,row],step){
 k.grounded=true
 k.view(0,.002,1.032)
 const dx=.824,dy=.693,X=x=>(x-4)*dx+.207,Y=y=>(y-3)*dy+.204
 const p=[X(column),Y(row),.297]
 const board=name(k.group(),'board',{dx,dy,x1:X(1),y1:Y(1)})
 studyPart(board,'定位底板','正对底板看，下边排着列号，左边排着行号。先找左下角的第一列第一行。')
 const deep=paint(k,navy),inner=paint(k,'#285874'),tealM=paint(k,mint)
 k.soft([6.766,4.202,.203],deep,[0,0,-.262],board,.05)
 k.soft([6.652,4.102,.107],k.basic('#cee9e9'),[0,0,-.107],board,.05)
 const corner=cap(k,[-3.223,-1.927,-.032],.05,slate,board)
 repeatAt(corner,[[-3.223,1.927,-.032],[3.223,-1.927,-.032],[3.223,1.927,-.032]])
 // Continuous key seats and rear reinforcement share the board assembly.
 trim(k,board,slate,[
  [X(4),Y(1)-.611,-.047,dx*7-.22,.329,.013],
  [X(1)-.699,Y(3),-.0465,.378,dy*5-.18,.014],
  ...[-1,1].flatMap(sign=>[
   [0,sign*1.846,-.3935,6.45,.123,.06],
   [sign*3.067,0,-.3935,.125,3.567,.06]
  ])
 ])
 trim(k,board,navy,[-1,1].flatMap(i=>[-1,1].map(j=>[i*3.067,j*1.846,-.4575,.285,.213,.068])))
 const area=name(k.group(undefined,board),'coordinate-field')
 studyPart(area,'站点网格','七列和五行合起来有 35 个位置。点击或拖到网格中的另一个位置，看看哪一个数变了。')
 k.soft([dx*7,dy*5,.031],deep,[X(4),Y(3),-.038],area,.013)
 const panel=new RoundedBoxGeometry(.762,.633,.045,1,.023)
 const halo=new T.TorusGeometry(.111,.016,8,24),locator=new T.CylinderGeometry(.052,.052,.03,16).rotateX(PI/2)
 const light=k.basic(ice),spot=k.basic(sky)
 const labels=[]
 for(let i=1;i<=7;i++){
  const tab=k.soft([.609,.366,.091],i===column?orange:deep,[X(i),Y(1)-.611,.005],board,.044)
  studyPart(tab,'列号键','下方的按键从左往右排。点选一个列号，探测器会在原来那一行换到选定的列。')
  labels.push([i,X(i),Y(1)-.611,.059,.195])
  k.bind(tab,0,i)
  for(let j=1;j<=5;j++){
   const cell=name(k.group([X(i),Y(j),0],area),'station',{i,j})
   studyPart(cell,'空间站格点','每个圆点都是一座空间站的位置。只说列号能找到一列，补上行号才能确定其中的一个点。')
   k.mesh(panel,i===column&&j===row?tealM:inner,O,cell)
   k.mesh(halo,light,[0,0,.0385],cell)
   k.mesh(locator,spot,[0,0,.0375],cell)
   if(i===1){
    const tab=k.soft([.417,.504,.089],j===row?teal:deep,[X(1)-.699,Y(j),.005],board,.036)
    studyPart(tab,'行号键','左边的按键从下往上排。点选一个行号，探测器会在原来那一列换到选定的行。')
    labels.push([j,X(1)-.699,Y(j),.059,.199])
    k.bind(tab,1,j)
   }
  }
 }
 batchFixed(k,board)
 studyPart(numerals(k,labels,snow,board),'行列编号','两边的编号都从 1 开始。写数对时，先写下方读出的列号，再写左边读出的行号。')
 if(step!==1)studyPart(name(k.rod([X(column),Y(1)-.351,.082],[X(column),Y(5)+.317,.082],.019,k.basic(brass),area),'column-guide'),
  '列定位线','沿金色竖线从下往上看，线上五个点都在第 '+column+' 列。它们的数对里，第一个数都是 '+column+'。')
 if(step>0)studyPart(name(k.rod([X(1)-.398,Y(row),.129],[X(7)+.351,Y(row),.129],.019,k.basic('#5dffbc'),area),'row-guide'),
  '行定位线','沿绿色横线从左往右看，线上七个点都在第 '+row+' 行。它们的数对里，第二个数都是 '+row+'。')
 const pod=name(k.group(p,area),'probe',{column,row})
 studyPart(pod,'探测器','探测器停在第 '+column+' 列第 '+row+' 行。横着移动只改变列号，竖着移动只改变行号。')
 const window=paint(k,'#093e6c',.133,.45)
 k.soft([.39,.297,.191],paint(k,snow),O,pod,.046)
 k.soft([.263,.191,.022],deep,[0,.004,-.1065],pod,.01)
 trim(k,pod,slate,[-1,0,1].map(i=>[0,.004+i*.046,-.123,.176,.019,.011]))
 k.soft([.292,.152,.047],window,[0,.019,.119],pod,.021)
 for(const sign of [-1,1]){
  k.rod([sign*.195,0,0],[sign*.245,0,0],.018,orange,pod)
  k.soft([.108,.241,.063],gold,[sign*.299,0,0],pod,.012)
  disk(k,.034,.011,spot,[.066*sign,.029,.148],pod,20)
  k.cyl(.043,.062,.071,navy,[sign*.091,-.184,0],pod)
  k.cyl(.04,.047,.013,slate,[sign*.091,-.226,0],pod)
 }
 trim(k,pod,orange,[-1,1].flatMap(side=>[-1,1].flatMap(face=>
  [-1,1].map(i=>[side*.299,i*.041,face*.0335,.073,.011,.004]))))
 k.rod([.036,.1485,0],[.036,.199,0],.013,snow,pod)
 k.ball(.037,coral,[.036,.236,0],pod)
 k.dragXY(area,(x,y)=>({0:clamp(round((x-X(1))/dx)+1,1,7),1:clamp(round((y-Y(1))/dy)+1,1,5)}))
 k.label('第 '+column+' 列',[X(column),Y(1)-.606,.066],orange)
 k.label('第 '+row+' 行',[X(1)-.705,Y(row),.066],teal)
 if(step>=2)k.label('('+column+', '+row+')',[0,.159,.12],mint,pod)
 const dot=name(k.ball(.05,k.basic(step===1?sky:gold)),'finder')
 studyPart(dot,'寻点小球',step===0?'小球从下方选中的列号向上走。跟着它找探测器，先确定数对里的第一个数。':
  step===1?'小球从左边选中的行号向右走。跟着它找探测器，再确定数对里的第二个数。':
  '小球先沿竖线找，再从左边沿横线找。两次都到达同一个站点，就找到了两条线的交点。')
 k.tick(t=>{
  pod.position.z=p[2]+.084*sin(PI*t)
  const u=step>=2?min(1,t*2):t
  if(step===0||step>=2&&t<.5)dot.position.set(p[0],Y(1)-.34+(p[1]-Y(1)+.34)*ease(u),.605)
  else dot.position.set(X(1)-.387+(p[0]-X(1)+.387)*ease(step===1?t:2*t-1),p[1],.605)
 })
}
function chance(k,[n],step){
 k.grounded=true
 k.view(0,.029,1.003)
 const side=.561,x=i=>-3.062+i*side,y=i=>-1.683+i*side
 const base=paint(k,navy),tile=paint(k,'#daf0ee'),orangeM=paint(k,orange)
 const pip=new T.CylinderGeometry(.109,.124,.037,16).rotateX(PI/2),pipPaint=k.mat(snow)
 const patterns=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
 // A common, slightly bevelled pip sits flush against the face. Reuse
 // the shape on the headings and on all six sides of every pair.
 function dots(value,r,parent,z){
  const pattern=patterns[value],m=new T.Matrix4().makeScale(r,r,r)
  const marks=name(new T.InstancedMesh(pip,pipPaint,value),'pips',{value})
  pattern.forEach((i,j)=>marks.setMatrixAt(j,m.setPosition((i%3-1)*.49*r,(1-floor(i/3))*.49*r,z+.0185*r)))
  parent.add(marks)
 }
 const frame=k.group([-.026,0,-.049])
 studyPart(frame,'双骰结果表','表内六列、六行组成 36 个结果格。两枚骰子均匀且相互独立，所以每格出现的概率都是 1/36。')
 name(k.soft([4.111,4.119,.213],base,[x(3),y(3),-.1655],frame,.076),'result-back')
 trim(k,frame,slate,[-1,1].flatMap(sign=>[
  [x(3),sign*1.865,-.303,3.862,.116,.062],
  [x(3)+sign*1.865,0,-.303,.114,3.614,.062]
 ]))
 const digits=[],lit=[],pairs=[]
 const geo=new RoundedBoxGeometry(.508,.508,.118,1,.039)
 const stem=new T.CylinderGeometry(.172,.19,1,20).rotateX(PI/2)
 for(let i=1;i<=6;i++){
  for(const horizontal of [true,false]){
   const g=k.group([x(horizontal?i:0),y(horizontal?0:i),0],frame)
   studyPart(g,horizontal?'蓝骰列标':'绿骰行标',horizontal?'下方六个蓝色点阵给出蓝骰的点数。选定一列后，这一列六格的第一个数都相同。':'左侧六个绿色点阵给出绿骰的点数。沿同一行看，绿骰点数不变，蓝骰点数依次增加。')
   k.mesh(geo,horizontal?blue:teal,O,g)
   dots(i,.29,g,.059)
  }
  for(let j=1;j<=6;j++){
   const active=i+j===n
   const o=name(k.group([x(i),y(j),0],frame),'outcome',{i,j,active})
   studyPart(o,active?'符合条件的格':'其余结果格',active?'橙色格的点数和都是 '+n+'。每格都代表一个有序数对，同一个和可以对应不同的有序数对。':'浅色格也属于可能出现的结果。算概率时，分母要把这些格和橙色格一起计入。')
   k.mesh(geo,active?orangeM:tile,O,o)
   k.bind(o,0,i+j)
   const text=[i+j,x(i),y(j),.067,.178]
   if(active){
    numerals(k,[[i+j,0,0,.066,.178]],navy,o)
    lit.push({key:o,stem:name(k.mesh(stem,base,O,o),'key-plunger')});pairs.push([i,j])
   }else digits.push(text)
  }
 }
 studyPart(numerals(k,digits,navy,frame),'其他点数和','每个数字是所在列的蓝骰点数加上所在行的绿骰点数。点选一个格子可以换成那个和。')
 const samples=[],paints=[paint(k,blue),paint(k,teal)]
 // The large dice illustrate one of the selected ordered pairs at a time.
 for(const [index,pair] of pairs.entries()){
  const choice=name(k.group(),'example',{pair})
  for(const [which,n] of pair.entries()){
   const die=k.group([1.606+which*1.156,.53,.048],choice)
   studyPart(die,which?'绿骰示例':'蓝骰示例',which?'绿骰正面是 '+n+' 点，对应表中从下往上第 '+n+' 行。示例轮流展示符合条件的数对，不统计投掷次数。':'蓝骰正面是 '+n+' 点，对应表中从左往右第 '+n+' 列。写有序数对时，把这个点数放在第一位。')
   die.rotation.set(-.232,which?-.314:.33,which?-.116:.107)
   k.soft([.883,.883,.883],paints[which],O,die,.101)
   const [top,used]=[[4,2],[1,4],[1,2],[1,5],[1,3],[3,2]][n-1]
   for(const [value,rot] of [[n,[0,0,0]],[7-n,[0,PI,0]],[top,[-PI/2,0,0]],[7-top,[PI/2,0,0]],[used,[0,-PI/2,0]],[7-used,[0,PI/2,0]]]){
    const face=k.group(O,die);face.rotation.set(...rot)
    dots(value,.512,face,.4415)
   }
  }
  samples.push(choice)
 }
 const count=favorable(n)
 const plaque=badge(k,step===3?count+'/36':n,[2.147,-.814,.054],2.102,.693,step===3?teal:navy)
 // Bolt the arm to the back of the right-hand rib. The two spacers
 // carry the readout and the uprights support the dice shelf above it.
 name(k.soft([2.769,.303,.092],base,[-.451,0,-.483],plaque,.01),'dice-arm')
 disk(k,.04,.024,brass,[-1.687,0,-.541],plaque,24)
 trim(k,plaque,slate,[-1,1].flatMap(sign=>[
  [sign*.782,0,-.242,.184,.213,.39],
  [sign*.782,.249,-.483,.141,.195,.064]
 ]))
 const shelfTop=.4305
 name(k.soft([2.096,.084,.708],base,[0,shelfTop-.042,-.18],plaque,.014),'dice-shelf')
 // All pairs use the same two poses. Cut each stand's upper flange
 // parallel to the underside of the die, between the four pip sites.
 for(const [i,die] of samples[0].children.entries()){
  const up=new T.Vector3(0,1,0).applyQuaternion(die.quaternion)
  const pt=new T.Vector3(i?.125:-.125,-.4415,-.125).applyQuaternion(die.quaternion)
   .add(die.position).sub(plaque.position)
  const h=pt.y-shelfTop
  const profile=[[0,0],[.095,0],[.095,.024],[.079,.04],[.045,.04],[.045,h-.048],
   [.068,h-.036],[.068,h],[0,h]].map(p=>new T.Vector2(...p))
  const seat=new T.LatheGeometry(profile,32),v=seat.attributes.position
  for(let j=0;j<v.count;j++)if(v.getY(j)>h/2){
   v.setY(j,v.getY(j)-(up.x*v.getX(j)+up.z*v.getZ(j))/up.y)
  }
  seat.computeVertexNormals()
  name(k.mesh(seat,brass,[pt.x,shelfTop,pt.z],plaque),'dice-stand')
 }
 studyPart(plaque,
  step===3?'概率分数牌':'目标点数和',step===3?'分子 '+count+' 是符合条件的有序数对个数，分母 36 是两枚骰子所有等可能结果的个数。':'牌上的 '+n+' 是要找的点数和。数一数全表有多少格得到这个和，就知道有几种符合条件的结果。')
 k.label('蓝骰 · 列',[x(3),y(0),.062],blue,frame)
 k.label('绿骰 · 行',[x(0),y(4),.062],mint,frame)
 k.label(step===3?'概率':step===2?count+' 种结果':'和为 '+n,[2.147,-.813,.229],orange)
 const turn=t=>{
  const j=min(count-1,floor(count*t))
  for(let i=0;i<count;i++){
   samples[i].visible=i===j
   const {key,stem}=lit[i]
   const rise=key.position.z=i===j?.084+.133*sin(PI*(count*t-j)):0
   stem.visible=rise>0
   stem.scale.z=rise
   stem.position.z=-.059-rise/2
  }
 }
 turn(0);k.tick(turn)
}


// Distances are measured on the horizontal map plane. The ruler has d+1 knots.
function scale(k,[d,f],step){
 k.grounded=true
 k.view(-.226,.502,.973)
 const u=.714,left=-u*d/2,right=u*d/2,height=1.188,z=-.242
 const dark=paint(k,navy),steel=paint(k,slate),roof=paint(k,teal),wall=paint(k,snow)
 const ground=-.5755,roadTop=ground+.028
 studyPart([
  k.soft([7.371,.269,3.817],dark,[0,-.814,0],undefined,.113),
  k.soft([7.258,.104,3.717],paint(k,'#8cc887'),[0,ground-.052,0],undefined,.02)
 ],'校园沙盘','把沙盘想成一张校园平面图。从上方看两幢楼的位置，只量它们之间的水平距离。')
 const road=k.group([0,roadTop,.861])
 k.soft([7.214,.028,.768],steel,[0,-.014,0],road,.01)
 trim(k,road,cream,samples(14,(_,i)=>[(i-7)*.473,.0045,0,.23,.009,.041]))
 studyPart(road,'校园道路','路中间的短线用来分车道。量图上距离时，要数标尺上相邻刻度之间的间隔。')
 for(let i=0;i<14;i++){
  const y=.411+.077*sin(i*2.8)
  const g=k.group([-3.255+.5*i,ground,-1.273-.152*cos(i*2.44)])
  studyPart(g,'后排行道树','树排在两幢楼的后方，能帮助辨认沙盘的前后方向。树间距只作示意，不能用来换算米数。')
  k.cyl(.039,.057,.235,'#9b6129',[0,.1175,0],g)
  k.cyl(.048,.191,.389,i%2?teal:leaf,[0,.296,0],g)
  k.cyl(.021,.142,.329,i%2?mint:'#a3d953',[0,y+.037,0],g)
 }
 // Only the trees repeat at this point. Buildings and moving objects keep
 // their own materials, control targets and transform hierarchies.
 batchFixed(k,k.root)
 for(const sign of [-1,1]){
  const x=sign*right,h=sign<0?1.096:1.359
  const g=name(k.group([x,ground,z]),'building',{sign})
  studyPart(g,sign<0?'左楼':'右楼',sign<0?'标尺的零刻度在左楼上方。点这幢楼可以缩短图上间隔，减到 1 厘米后再点会回到 8 厘米。':'标尺的末端在右楼上方。点这幢楼可以加长图上间隔，加到 8 厘米后再点会回到 1 厘米。')
  k.soft([.658,.059,.988],cream,[0,.0295,0],g,.021)
  k.soft([.574,h-.0415,.82],wall,[0,.059+(h-.0415)/2,0],g,.021)
  const windows=[],sills=[],panes=[]
  for(let i=0;i<(sign<0?3:4);i++){
   const y=h-.125-.222*i
   for(const side of [-1,1]){
    panes.push([.296*side,y,-.085,.018,.123,.484])
    for(const face of [-1,1]){
     windows.push([.125*side,y,.423*face,.161,.143,.026])
     sills.push([.125*side,y-.0815,.432*face,.195,.02,.044],
      [.125*side,y,.439*face,.012,.143,.006])
    }
    for(const dz of [-.08,.08])sills.push([.308*side,y,-.085+dz,.006,.123,.014])
   }
  }
  trim(k,g,teal,panes)
  trim(k,g,blue,windows)
  trim(k,g,cream,sills)
  k.soft([.194,.282,.03],navy,[0,.2,.425],g,.01)
  trim(k,g,sky,[-1,1].map(side=>[.045*side,.23,.444,.068,.145,.008]))
  k.soft([.315,.037,.145],brass,[0,.3595,.4825],g,.016)
  k.box([.253,.029,.11],cream,[0,.0145,.549],g)
  k.soft([.634,.099,.89],sign<0?orange:blue,[0,h+.067,0],g,.043)
  k.soft([.402,.043,.458],roof,[0,h+.138,.001],g,.019)
  const pedestal=k.cyl(.055,.076,.048,navy,[0,h+.1835,0],g)
  const pole=k.rod([0,h+.2075,0],[0,height-ground-.089,0],.018,dark,g)
  studyPart([pedestal,pole],'屋顶定位杆','两根杆把楼顶的位置标到同一高度。楼顶有高低，杆顶之间量出的仍是水平距离。')
  k.bind(g,0,sign<0?(d>1?d-1:8):next(d,1,8))
 }
 const ruler=name(k.group([0,height,z]),'map-ruler',{d,f,u})
 const marks=[],knots=[],intervals=[]
 for(let j=0;j<=d;j++){
  const x=left+j*u
  const pin=name(k.ball(j===0||j===d?.089:.052,j===0||j===d?coral:brass,[x,0,0],ruler),'mark',{j})
  knots.push(pin,k.rod([x,-.082,0],[x,.088,0],.017,navy,ruler))
  if(j<d)intervals.push(k.rod([x,0,0],[x+u,0,0],.033,j%2?teal:orange,ruler))
  marks.push([j,x,.194,0,.148])
  if(j>0)k.bind(pin,0,j)
 }
 studyPart(knots,'图尺刻度点','左右两个红点是测量的起点和终点。数刻度点时要算上零点，所以点数比间隔数多 1。')
 studyPart(intervals,'一厘米标尺段','每段表示图上 1 厘米。按现在的比例尺，每段代表实际 '+f+' 厘米，也就是 '+f/100+' 米。')
 batchFixed(k,ruler)
 studyPart(numerals(k,marks,navy,ruler),'图上厘米数','数字表示从左端零刻度起一共量了几厘米。右端读数就是两楼的图上距离。')
 const factor=badge(k,'1:'+f,[0,-.837,1.932],2.078,.39,teal)
 studyPart(factor,'比例尺牌','比例尺的两边要用同一种单位。点牌子换分母，再看图上同样长的一段代表多少米。')
 k.bind(factor,1,next(f,1000,5000,1000))
 const bus=k.group()
 studyPart(bus,'校园巴士','巴士沿道路行驶。车走过的路程和两幢楼之间的直线距离是两种不同的测量。')
 k.soft([.69,.145,.266],orange,[0,.101,0],bus,.032)
 k.soft([.585,.122,.266],snow,[0,.2345,0],bus,.017)
 const glass=[],lights=[]
 for(const side of [-1,1]){
  for(let i=-2;i<=2;i++)glass.push([.109*i,.231,.1385*side,.08,.081,.011])
  glass.push([.298*side,.231,0,.011,.081,.2])
  lights.push([.35,.114,.072*side,.01,.035,.038])
 }
 trim(k,bus,navy,glass)
 trim(k,bus,cream,lights)
 const wheels=[],radius=.066
 const tyre=new T.CylinderGeometry(radius,radius,.036,32)
 const wheelHub=new T.CylinderGeometry(.035,.035,.008,16)
 for(const dx of [-.211,.205])for(const side of [-1,1]){
  k.rod([dx,radius,.13*side],[dx,radius,.137*side],.016,dark,bus)
  const wheel=k.group([dx,radius,.155*side],bus)
  k.mesh(tyre,dark,O,wheel).rotation.x=PI/2
  k.mesh(wheelHub,cream,[0,0,.022*side],wheel).rotation.x=PI/2
  k.box([.012,.026,.004],teal,[0,.013,.028*side],wheel)
  wheels.push(wheel)
 }
 const tracer=k.ball(.066,paint(k,coral,.233))
 studyPart(tracer,'量距小球',step===1?'小球从零刻度走到第一条刻度，走过图上 1 厘米。把比例尺分母除以 100，就能读出这段代表几米。':'小球从左楼上方移到右楼上方。数出它经过的整段，再乘每段代表的实际米数。')
 k.label(step===1?'1 cm ↔ '+f/100+' m':d+' cm',[step===1?left+u*.5:0,height+.229,z],orange)
 k.label(step===3?d*f/100+' m':'1∶'+f,[0,-.791,1.928],teal)
 const advance=t=>{
  const q=ease(t),distance=6.28*q
  bus.position.set(-3.14+distance,roadTop,1.064)
  for(const wheel of wheels)wheel.rotation.z=-distance/radius
  // Move just in front of the ruler so the ball passes every pin without
  // clipping the scale or the two red end markers.
  tracer.position.set(left+q*u*(step===1?1:d),height+.033,z+.16)
 }
 advance(0);k.tick(advance)
}
function signed(k,[a,b],step){
 k.view(.012,.106,.985)
 k.grounded=true
 const u=.39,end=a+b,Y=-.381
 const rail=paint(k,navy),amber=paint(k,orange),cyan=paint(k,teal)
 const stand=[
  k.soft([7.759,.753,.5275],rail,[0,-.579,-.22375],undefined,.042),
  name(k.soft([7.602,.649,.058],k.basic('#f8f8e7'),[0,-.579,.069],undefined,.011),'axis-face')
 ]
 const halves=[],feet=[],ends=[]
 for(const sign of [-1,1]){
  halves.push(k.soft([3.675,.112,.321],sign<0?orange:teal,[sign*1.841,-1.0115,-.207],undefined,.046))
  feet.push(k.soft([.543,.182,.717],rail,[sign*2.727,-1.1585,-.207],undefined,.038))
  feet.push(k.soft([.467,.051,.639],slate,[sign*2.727,-1.275,-.207],undefined,.025))
  ends.push(k.soft([.148,.5225,.201],rail,[sign*3.727,.05875,-.115],undefined,.024))
  ends.push(name(k.soft([.164,.168,.223],slate,[sign*3.727,.404,-.115],undefined,.028),'rail-stop'))
  const plug=k.cyl(.052,.052,.025,amber,[sign*3.8215,.404,-.115])
  plug.rotation.z=PI/2
  ends.push(plug)
 }
 studyPart(feet,'数轴支脚','两只脚把刻度板平放在桌面上。沿板面数格子时，左边和右边的每一格都一样长。')
 studyPart(ends,'导杆支架','两端的支架把导杆固定在刻度板上方。游标滑到最左端或最右端时，仍然对着板上的刻度。')
 studyPart(name(k.rod([-3.645,.404,-.115],[3.645,.404,-.115],.035,slate),'slider-rod'),
  '水平导杆','导杆和数轴平行。顺着杆向右看，下面的读数依次增大，经过零点后就到了正数一侧。')
 stand.push(trim(k,k.root,slate,[-1,1].map(sign=>[0,-.579+sign*.196,-.524,7.283,.076,.073])))
 studyPart(stand,'数轴底座','底座托住刻度板。移动起点或终点时，板上的原点和单位长度保持不变。')
 studyPart(halves,'正负分区条','橙色条在零的左侧，表示负数一侧。绿色条在零的右侧，表示正数一侧。')
 // The arrow is a single raised strip. Both the triangular tip and
 // the ticks sit on the same flat face, meeting at the shaft edge.
 const axis=new T.Shape([[-3.701,-.021],[3.617,-.021],[3.617,-.067],[3.785,0],
  [3.617,.067],[3.617,.021],[-3.701,.021]].map(p=>new T.Vector2(...p)))
 studyPart(name(k.mesh(new T.ExtrudeGeometry(axis,{depth:.027,bevelEnabled:false}),navy,[0,Y,.098]),'positive-axis'),
  '数轴正方向','箭头指向较大的数。即使从负数出发，向右移动也会使读数增大。')
 const digits=[],ticks=[]
 for(let i=-9;i<=9;i++){
  const tick=name(k.box([i===0?.054:.03,.094,.027],i<0?amber:i===0?navy:cyan,[i*u,Y+.068,.1115]),'tick',{i})
  if(i===0)studyPart(tick,'原点','中间的粗刻线表示零。零既不是正数也不是负数，起点也可以选在零以外。')
  else ticks.push(tick)
  digits.push([i,i*u,Y-.278,.1,.158])
  if(abs(i)<=4)k.bind(tick,0,i)
 }
 studyPart(ticks,'单位刻度','相邻两条刻线相差 1。看移动了几格，要数起点和终点之间的间隔。')
 studyPart(numerals(k,digits,navy),'刻度读数','从左往右，刻度下的整数依次增大。读负数时要把前面的负号一起读出。')
 const start=name(k.group([a*u,.029,.185]),'start',{a})
 studyPart(start,'起点','绿色圆点标出出发的位置。拖动它改变起点，位移不变时终点会跟着平移。')
 cap(k,O,.114,teal,start)
 name(k.soft([.031,.313,.0385],teal,[0,-.184,-.04075],start,.006),'start-stem')
 k.dragXY(start,Object.assign(x=>({0:clamp(round(x/u),-4,4)}),{planeZ:start.position.z}))
 const dest=name(k.group([end*u,.931,.078]),'end',{end})
 studyPart(dest,'终点','红色圆点正下方的刻度等于起点加位移。拖动它，可以在起点不动时改变位移。')
 cap(k,O,.107,coral,dest)
 k.dragXY(dest,Object.assign(x=>({1:clamp(round(x/u)-a,-5,5)}),{planeZ:dest.position.z}))
 // The entire arrowhead stays outside the pulsing end marker, including
 // one-unit moves where it used to be almost completely buried.
 const arrow=b?studyPart(name(k.arrow([a*u,.931,.078],[end*u-Math.sign(b)*.107,.931,.078],coral,.036),'displacement',{b}),
  '位移箭头','红箭头向右表示正位移，向左表示负位移。箭头跨过的格数是位移的绝对值。'):null
 const guides=[]
 if(step>=1)for(const x of new Set([a,end]))for(let i=0;i<5;i++){
  guides.push(name(k.rod([x*u,.089+i*.145,-.263],[x*u,.166+i*.145,-.263],.009,slate),'alignment-dash'))
 }
 studyPart(guides,'位置对齐线',b?'沿竖虚线向下看，能把上方箭头的两端和数轴上的起点、终点一一对齐。':'起点和终点上下对齐，两条虚线重合。水平方向没有移动，位移为零。')
 const shuttle=name(k.group(),'cursor')
 studyPart(shuttle,'移动游标','游标的水平位置表示当前的数。移动时每跨一格，读数就随方向增加或减少 1。')
 k.soft([.296,.277,.209],amber,O,shuttle,.028)
 k.soft([.234,.127,.023],rail,[0,.034,.116],shuttle,.011)
 for(const sign of [-1,1])disk(k,.033,.023,k.basic(sky),[sign*.057,.049,.139],shuttle,18)
 studyPart(name(k.cyl(.072,.008,.092,navy,[0,-.1845,0],shuttle),'cursor-tip'),
  '游标指尖','从尖端竖直向下看。游标每落下一次，尖端就对准一个整数刻度，经过零点时也要数这一格。')
 const shuttleDepth=.25
 // The bored sleeve runs on the fixed rod. Only the face of the cursor
 // bobs at each graduation, leaving the sleeve aligned during reversals.
 const carriage=name(k.group([0,0,-.115-shuttleDepth],shuttle),'cursor-carriage')
 const sleeve=[[.04,-.122],[.059,-.122],[.068,-.11],[.068,.11],[.059,.122],[.04,.122],[.04,-.122]]
 const sleeveGeo=new T.LatheGeometry(sleeve.map(([r,y])=>new T.Vector2(r,y)),24).rotateZ(PI/2)
 name(k.mesh(sleeveGeo,amber,O,carriage),'cursor-sleeve')
 k.soft([.118,.121,.1925],rail,[0,0,.16425],carriage,.018)
 studyPart(carriage,'滑套与连杆','滑套沿导杆水平移动，连杆贴着游标背面。游标上下起伏时，读数仍然只看它向左或向右移动了几格。')
 k.dragXY(shuttle,Object.assign(x=>step>=2?{1:clamp(round(x/u)-a,-5,5)}:{0:clamp(round(x/u),-4,4)},{planeZ:shuttleDepth}))
 k.label('起点 '+a,[a*u,.071,start.position.z],teal)
 k.label(step<2?'位移 '+(b>0?'+':'')+b:'终点 '+end,[end*u,.949,.119],coral)
 const move=t=>{
  const q=step<2?0:step===3?1:ease(t)
  const lift=.073*sin(PI*abs(b)*q)**2
  shuttle.position.set(u*(a+b*q),.404+lift,shuttleDepth)
  carriage.position.y=-lift
  dest.scale.setScalar(1+.142*sin(PI*t))
  if(arrow){
   arrow.scale.x=(abs(b)*u-.107*dest.scale.x)/(abs(b)*u-.107)
   arrow.position.x=a*u*(1-arrow.scale.x)
  }
 }
 move(0);k.tick(move)
}
export const studioModels={split,clock,mirror,mean,grid,chance,scale,signed}

