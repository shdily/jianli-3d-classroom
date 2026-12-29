import * as T from 'three'
import {makeKit,texture} from '../primitives.js'
import {batchRigidParts} from '../batches.js'

const masses=[.5,1,1.5,2]
const velocities=[0,.2,.4,.8,-.2,-.4,-.8]
const heads=['弹簧头','缓冲垫','粘扣头']
const speedOptions=velocities.map(v=>v?(v>0?'向右 ':'向左 ')+Math.abs(v)+' m/s':'静止')
const weights=masses.map((m,i)=>(i?'加 '+i+' 块':'空车')+' · '+m+' kg')
const gap=.4,scale=3.5,nose=.96,edge=2.88,radius=.215
const slow=2.5,hold=.46
const fmt=x=>String(Number(x.toFixed(3)))
const speed=x=>fmt(x)+' m/s'

// Use one exact contact event, independent of the frame rate. Both vehicles
// start with the same face-to-face gap, even with different bumper types.
export function collision([m1,m2,h1,h2,s1,s2]){
 const mass=[masses[m1],masses[m2]], total=mass[0]+mass[1]
 const u=[velocities[s1],velocities[s2]]
 const closing=u[0]-u[1], hit=closing>0, time=hit?gap/closing:null
 const pursuit=hit&&u[0]*u[1]>0
 const e=[1,.5,0][Math.max(h1,h2)]
 const p=mass[0]*u[0]+mass[1]*u[1], cm=p/total
 const v=hit?[cm-e*mass[1]*closing/total,cm+e*mass[0]*closing/total]:u.slice()
 for(let i=0;i<2;i++)if(Math.abs(v[i])<1e-12)v[i]=0
 const kinetic=([a,b])=>(mass[0]*a*a+mass[1]*b*b)/2
 const before=kinetic(u),after=kinetic(v)

 // Shift both starts together in a chase. Every faster speed option is
 // at least twice the target speed, leaving space after every impact.
 const offset=pursuit?-Math.sign(u[0])*1.15:0
 const start=[offset-nose-gap*scale/2,offset+nose+gap*scale/2]
 const contact=start.map((x,i)=>x+u[i]*scale*(time??0))
 const room=v.map((w,i)=>w?(edge-Math.sign(w)*contact[i])/(scale*Math.abs(w)):Infinity)
 const travel=v.some(Boolean)?Math.min(2,...room):0
 const impact=hit?time*slow:Infinity
 const duration=(hit?impact+hold:0)+travel*slow
 function at(t){
  t=Math.max(0,Math.min(t,duration))
  const pre=t<impact, dt=pre?t/slow:Math.max(0,t-impact-hold)/slow
  const velocity=pre?u:v
  const x=(pre?start:contact).map((pos,i)=>pos+velocity[i]*dt*scale)
  return {x,velocity,freeze:!pre&&t<impact+hold,center:(x[0]*mass[0]+x[1]*mass[1])/total}
 }
 return {mass,u,v,p,e,before,after,hit,pursuit,time,impact,duration,at}
}

function solve(values){
 const {mass,u,v,p,e,before,after,hit,pursuit,time}=collision(values)
 let headline,detail
 if(hit){
  const kind=pursuit?'同向追及':u.includes(0)?'撞上静止车':'迎面对撞'
  headline=kind+' · '+(e===1?'弹性碰撞':e===0?'粘在一起':'部分回弹')
  detail=fmt(time)+' s 时接触，恢复系数 e＝'+e+'。总动能'+(e===1?'保持 '+fmt(before)+' J。':'从 '+fmt(before)+' J 降至 '+fmt(after)+' J。')
  const impulse=mass[1]*(v[1]-u[1])
  detail+='蓝车和橙车受到的冲量分别为 −'+fmt(impulse)+' 和 +'+fmt(impulse)+' N·s。'
 }else{
  headline=!u.some(Boolean)?'两车静止':u[0]===u[1]?'同速同行':'间距增大'
  detail=(u[0]===u[1]?'两碰撞头始终相距 40 cm。':'两碰撞头每秒远离 '+fmt(u[1]-u[0])+' m。')+
   '两车不相撞，速度保持不变。总动能为 '+fmt(before)+' J。'
 }
 return {headline,detail,readings:[
  ['蓝车末速度',speed(v[0])],['橙车末速度',speed(v[1])],
  ['总动量',fmt(p)+' kg·m/s'],['动能减少',fmt(before-after)+' J']
 ]}
}

// The terminal coils bear on the two flat seats. Grind their outer
// edges to the seat planes and close the exposed wire ends separately
// so that their flat normals do not change the round wire highlights.
function springGeometry(left,right){
 const segments=148,sides=12,r=.021,R=.117
 const verts=[],idx=[]
 const center=t=>left+r/2+(right-left-r)*t
 for(let i=0;i<=segments;i++){
  const t=i/segments,turn=8*Math.PI*t
  for(let j=0;j<sides;j++){
   const a=2*Math.PI*j/sides,d=R+r*Math.sin(a)
   const x=T.MathUtils.clamp(center(t)+r*Math.cos(a),left,right)
   verts.push(x,d*Math.cos(turn),d*Math.sin(turn))
   if(i===segments)continue
   const p=i*sides+j,q=i*sides+(j+1)%sides
   idx.push(p,q,p+sides,q,q+sides,p+sides)
  }
 }
 for(const end of [0,1]){
  const c=verts.length/3,start=3*end*segments*sides
  verts.push(center(end),R,0,...verts.slice(start,start+3*sides))
  for(let j=0;j<sides;j++){
   const p=c+1+j,q=c+1+(j+1)%sides
   if(end)idx.push(c,p,q)
   else idx.push(c,q,p)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geometry.setIndex(idx)
 geometry.computeVertexNormals()
 return geometry
}

function create(values){
 const k=makeKit(),{root,group,mat,basic,soft,box,cyl,ring,mesh,arrow}=k
 const motion=collision(values)
 const ink=mat('#142541',1,.32,.29),navy=mat('#254567',1,.34,.27)
 const steel=mat('#b7d5e9',1,.68,.24),silver=mat('#e3eff5',1,.48,.26)
 const rubber=mat('#172433',1,.03,.66),brass=mat('#ecae53',1,.52,.24)
 const yellow=basic('#ffc544'),ivory=basic('#ebf8ff')
 const paint=[mat('#0678e5',1,.25,.24),mat('#f56324',1,.23,.27)]
 const colors=['#1156b0','#c1450a']
 const solids=new Map()
 const disk=(r,w,m,pos,parent,axis='z')=>{
  const key=r+','+w
  if(!solids.has(key))solids.set(key,new T.CylinderGeometry(r,r,w,r<.08?16:r<radius?32:48))
  const o=mesh(solids.get(key),m,pos,parent)
  if(axis==='x')o.rotation.z=Math.PI/2
  if(axis==='z')o.rotation.x=Math.PI/2
  return o
 }
 function label(text,w,h,pos,color,parent=root){
  if(typeof document==='undefined')return
  const material=basic('#ffffff')
  material.map=texture(Math.round(128*w/h),128,(ctx,width)=>{
   ctx.fillStyle=color
   ctx.font='bold 104px Arial, sans-serif'
   ctx.textAlign='center'
   ctx.textBaseline='middle'
   ctx.fillText(text,width/2,68,width-4)
  })
  material.transparent=true
  material.depthWrite=false
  material.side=T.FrontSide
  mesh(new T.PlaneGeometry(w,h),material,pos,parent)
 }

 // The rail scale, the wheel angle and the centre-of-mass pointer all use
 // the same conversion between metres and scene units.
 soft([7.92,.51,1.42],ink,[0,-1.105,0],root,.072)
 soft([7.87,.10,1.36],navy,[0,-1.41,0],root,.03)
 for(const s of [-1,1]){
  soft([7.54,.11,.17],steel,[0,-.795,.5*s],root,.027).name='轮轨'+s
  soft([7.8,.085,.03],navy,[0,-1.28,.71*s],root,.009)
  soft([.16,.19,1.36],navy,[3.85*s,-.755,0],root,.036).name='端挡'+s
  for(const z of [-.48,.48]){
   disk(.066,.018,brass,[3.85*s,-.651,z],root,'y')
   disk(.142,.16,steel,[3.38*s,-1.54,z],root,'y')
   disk(.208,.054,brass,[3.38*s,-1.647,z],root,'y')
   disk(.218,.078,rubber,[3.38*s,-1.713,z],root,'y')
  }
 }
 const ticks=new T.InstancedMesh(new T.BoxGeometry(),basic('#ffffff'),101)
 ticks.name='轨道刻度'
 root.add(ticks)
 for(let j=-50;j<=50;j++){
  const x=j*scale/50, len=j%10===0?.148:j%5===0?.096:.058
  ticks.setMatrixAt(j+50,new T.Matrix4().makeScale(.015,len,.012).setPosition(x,-.90-len/2,.716))
  ticks.setColorAt(j+50,(j%10===0?yellow:ivory).color)
  if(j%10===0)label(String(100+2*j),.38,.174,[x,-1.14,.717],'#ecf6ff')
 }
 label('cm',.24,.155,[3.74,-1.14,.717],'#ecf6ff')
 // Leave the whole numeral band visible when the pointer crosses a label.
 box([7.28,.068,.048],steel,[0,-1.422,.704],root).name='质心导轨'
 const pointer=group([0,-1.408,.76])
 pointer.name='center-of-mass'
 cyl(0,.115,.163,yellow,[0,.069,0],pointer).scale.z=.25
 soft([.63,.276,.064],brass,[0,-.1505,0],pointer,.024).name='质心滑座'
 label('质心',.47,.223,[0,-.155,.035],'#132c4a',pointer)

 let coil,rib
 const pad=mat('#976ce7',1,.05,.43),hook=mat('#0cb79f')
 function bumper(i,parent){
  const type=values[2+i],g=group([0,-.18,0],parent)
  g.name='bumper-'+i
  g.userData.slot=2+i
  g.rotation.y=i*Math.PI
  const barrel=(r,x1,x2,m)=>disk(r,x2-x1,m,[(x1+x2)/2,0,0],g,'x')
  barrel(.152,.61,.657,navy)
  if(!type){
   barrel(.052,.657,.89,steel)
   coil??=springGeometry(.657,.89)
   mesh(coil,brass,[0,0,0],g).name='碰头弹簧'
   barrel(.18,.89,.929,ink)
   barrel(.16,.929,nose,silver)
  }else if(type===1){
   barrel(.14,.657,.91,ink)
   rib??=new T.LatheGeometry([[.14,-.023],[.163,-.023],[.17,-.016],[.17,.016],
    [.163,.023],[.14,.023],[.14,-.023]].map(p=>new T.Vector2(...p)),32).rotateZ(Math.PI/2)
   for(let j=0;j<4;j++)mesh(rib,pad,[.69+j*.062,0,0],g).name='缓冲环肋'
   barrel(.18,.91,nose,pad)
  }else{
   barrel(.085,.657,.815,steel)
   barrel(.178,.815,.878,ink)
   barrel(.192,.878,.932,hook)
   barrel(.188,.932,nose,rubber)
  }
 }
 function indicator(i,velocity,parent){
  const g=group([0,1.025,0],parent)
  g.name='velocity-'+i
  g.userData.slot=4+i
  const accent=basic(colors[i])
  if(velocity){
   // Keep direction legible at the smallest speeds. The labels give the
   // actual values even when the shafts reach the limits of the cart width.
   const length=Math.sign(velocity)*Math.min(1.54,.4+1.28*Math.abs(velocity))
   arrow([-length/2,0,0],[length/2,0,0],accent,.052,g)
  }else{
   ring(.11,.035,accent,[0,0,0],g).rotation.x=0
  }
  label(speed(velocity),1.51,.343,[0,.34,0],colors[i],g)
  return g
 }
 // Each axle runs through two bored seats under the lower frame.
 const support=new T.Shape().moveTo(-.071,0).absarc(0,0,.071,Math.PI,2*Math.PI,false)
  .lineTo(.071,.067).lineTo(-.071,.067).closePath()
 support.holes.push(new T.Path().absarc(0,0,.043,0,2*Math.PI,true))
 const bearing=new T.ExtrudeGeometry(support,{depth:.102,curveSegments:12,bevelEnabled:false})
 bearing.translate(0,0,-.051)
 function cart(i){
  const g=group(), wheels=[],side=paint[i]
  g.name='cart-'+i
  g.userData.slot=i
  soft([1.21,.101,.74],navy,[0,-.4075,0],g,.03).name='车底架'
  soft([1.22,.36,.836],side,[0,-.177,0],g,.022).name='车体'
  soft([1.17,.056,.788],steel,[0,.031,0],g,.021)
  soft([.88,.035,.63],navy,[0,.0765,0],g,.015)
  label(motion.mass[i]+' kg',.83,.258,[0,-.164,.421],'#ffffff',g)
  for(const x of [-.378,.378]){
   disk(.041,.867,steel,[x,-.525,0],g).name='轮轴'
   for(const s of [-1,1]){
    mesh(bearing,navy,[x,-.525,.288*s],g).name='轮轴座'
    const wheel=group([x,-.525,.5*s],g)
    wheel.name='wheel'
    // The rubber is rotationally symmetric. Keep its tessellation aligned
    // to the rail while the hub and its painted index rotate with travel.
    const tire=disk(radius,.133,rubber,[0,0,0],wheel)
    tire.name='滚轮外圈'
    wheels.push({wheel,tire})
    disk(.158,.027,steel,[0,0,.08*s],wheel)
    disk(.139,.026,navy,[0,0,.1065*s],wheel).name='轮毂面'
    disk(.052,.03,brass,[0,0,.1345*s],wheel)
    box([.024,.068,.013],ivory,[0,.095,.126*s],wheel).name='滚动标线'
   }
  }
  for(const s of [-1,1]){
   disk(.032,.014,silver,[s*.518,-.168,.425],g)
   disk(.046,.023,brass,[s*.501,.0705,0],g,'y')
  }
  for(let j=0;j<values[i];j++){
   const y=.094+j*.167
   soft([.85,.154,.61],brass,[0,y+.077,0],g,.028).name='weight'
   soft([.784,.013,.546],ink,[0,y+.1605,0],g,.006)
   for(const x of [-.32,.32])box([.05,.096,.012],navy,[x,y+.077,.311],g).name='配重标线'
  }
  bumper(i,g)
  const initial=indicator(i,motion.u[i],g)
  const final=indicator(i,motion.v[i],g)
  return (x,post)=>{
   g.position.x=x
   for(const {wheel,tire} of wheels){
    wheel.rotation.z=-x/radius
    tire.rotation.y=x/radius
   }
   initial.visible=!post
   final.visible=post
  }
 }
 const move=[cart(0),cart(1)]
 const contact=ring(.29,.026,yellow,[0,-.18,0])
 contact.rotation.set(0,Math.PI/2,0)
 function update(t){
  const {x,center,freeze}=motion.at(t)
  move.forEach((set,i)=>set(x[i],t>=motion.impact))
  pointer.position.x=center
  contact.visible=freeze
  contact.position.x=x[0]+nose
 }
 update(0)
 // Keep the original per-cart picking tree. Museum flushes after selecting
 // the visible side of a comparison, including a previously hidden cart.
 batchRigidParts(k,root)
 return {root,update,flush:k.flush,duration:motion.duration}
}

export const lab={
 title:'碰撞与动量',
 intro:'给两辆车加配重、换碰撞头，点速度箭头改变初速度。看哪辆车会反弹，哪辆车会继续前进。',
 rule:'正面向右为正，箭头指示方向。两碰撞头起初相距 40 cm，只有蓝车速度大于橙车速度才相撞。总动量 p＝m₁v₁＋m₂v₂ 保持不变，金色指针标出两车的质心。恢复系数 e 等于分离速率与接近速率之比。',
 limit:'一维水平轨道，忽略摩擦、轮子转动惯量和碰撞时长。模型约定两弹簧头取 e＝1，有缓冲垫取 0.5，有粘扣头优先取 0。读数为预测值。动画慢放，接触时短暂停帧，展示到首车接近轨端或末段满 2 s。',
 source:['麻省理工学院《经典力学》第 15 章 · 碰撞理论','https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/mit8_01scs22_chapter15.pdf#page=8'],
 slots:[
  {name:'蓝车配重',options:weights},{name:'橙车配重',options:weights},
  {name:'蓝车碰撞头',options:heads},{name:'橙车碰撞头',options:heads},
  {name:'蓝车初速度',options:speedOptions},{name:'橙车初速度',options:speedOptions}
 ],
 presets:[
  {name:'迎面对撞',values:[2,1,0,0,2,5]},
  {name:'速度交换',values:[1,1,0,0,2,0]},
  {name:'同向追及',values:[1,0,1,0,3,2]},
  {name:'粘在一起',values:[1,0,2,2,2,5]},
  {name:'越离越远',values:[0,1,0,1,4,2]}
 ],solve,create
}
