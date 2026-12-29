import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'
import {workshop} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const axes=[0,15,22.5,30,45,60,67.5,75,90,105,112.5,120,135,150,157.5,165]
const kinds=['空座','偏振片','1/4 波片','1/2 波片']
const lamps=['非偏振光','0° 线偏振光','45° 线偏振光','90° 线偏振光','圆偏振光']
const degree=Math.PI/180,h=Math.SQRT1_2
const percent=I=>I>0&&I<.0001?'<0.01%':Number((100*I).toFixed(2))+'%'
const axesText=axes.map(a=>a+'°')
export const lab={
 title:'偏振光实验',
 intro:'在交叉的偏振片之间放一片波片，怎样让光重新通过？点镜座换器材，点圆形旋钮调角度。',
 rule:'非偏振光通过第一片理想偏振片，光强减半。线偏振光与透振轴夹角为 θ 时，按马吕斯定律 I出=I入 cos²θ。波片将电场分解到快、慢轴上，慢轴分量相对延迟 1/4 或 1/2 个周期，两分量重新合成，光强不变。',
 limit:'理想单色光从左向右传播，忽略反射和波片吸收。由探测器朝光源看，竖直为 0°，逆时针量透振轴或快轴。屏幕逐段放大电场轨迹，黄点示意电场端点，散点代表非偏振光。百分数都以光源为基准，动画已减速，忽略传播相位。',
 source:['哈佛大学 David Morin《电磁波》§8.6 · 偏振、波片与马吕斯定律','https://davidmorin.physics.fas.harvard.edu/files/2023/11/waves_electromagnetic.pdf#page=19'],
 slots:[{name:'光源',options:lamps},...['一','二','三'].flatMap(n=>[
  {name:n+'号镜座',options:kinds},{name:n+'号轴角',options:axesText}
 ])],
 presets:[
  {name:'圆偏振检验',values:[0,1,0,2,4,1,8]},
  {name:'交叉消光',values:[0,1,0,0,4,1,8]},
  {name:'插入第三片',values:[0,1,0,1,4,1,8]},
  {name:'半波片转向',values:[1,3,2,0,0,1,4]},
  {name:'椭圆偏振',values:[1,2,3,0,0,0,0]},
  {name:'两片叠加',values:[1,2,4,2,4,1,8]}
 ],solve,create
}

// 独立记录光强和单位琼斯矢量 [Re Ey, Re Ez, Im Ey, Im Ez]，时间因子 exp(iωt)。
// 非偏振光使用两正交分量等强、互不相干的统计结果，不给它指定琼斯矢量。
function state(I,e){
 if(!I)return {I:0,e:null,type:'消光'}
 if(!e)return {I,e:null,type:'非偏振'}
 const [a,b,c,d]=e,Q=a*a+c*c-b*b-d*d,U=2*(a*b+c*d)
 const det=b*c-a*d,turn=det>0?'逆时针':'顺时针'
 if(Math.hypot(Q,U)<1e-10)return {I,e,type:'圆偏振',turn}
 const angle=Math.round((Math.atan2(U,Q)/(2*degree)+180)*10)%1800/10
 return Math.abs(det)<1e-10?{I,e,type:'线偏振',angle}:{I,e,type:'椭圆偏振',angle,turn}
}
function through(input,kind,angle){
 const {I,e}=input
 if(!kind||!I)return input
 const c=Math.cos(angle),s=Math.sin(angle)
 if(!e)return kind===1?state(I/2,[c,s,0,0]):input
 const [a,b,p,q]=e
 const u=a*c+b*s,v=p*c+q*s // 透振轴或快轴的实、虚部
 if(kind===1){
  const r=Math.hypot(u,v)
  if(r<1e-12)return state(0)
  return state(I*Math.min(1,r*r),[c*u/r,s*u/r,c*v/r,s*v/r])
 }
 const f=b*c-a*s,g=q*c-p*s
 // 慢轴复振幅乘 −i 或 −1，再从快慢轴转回实验室坐标。
 const [x,y]=kind===2?[g,-f]:[-f,-g]
 return state(I,[c*u-s*x,s*u+c*x,c*v-s*y,s*v+c*y])
}
export function trace(values){
 const input=[null,[1,0,0,0],[h,h,0,0],[0,1,0,0],[h,0,0,-h]][values[0]]
 const path=[state(1,input)]
 for(let i=1;i<7;i+=2)path.push(through(path.at(-1),values[i],axes[values[i+1]]*degree))
 return path
}

function solve(values){
 const path=trace(values),out=path[3]
 const readings=path.slice(1).map((p,i)=>[['一号座后','二号座后','三号座后'][i],percent(p.I)])
 readings.push(['出射状态',out.type])
 const result=(headline,detail)=>({headline,detail,readings})
 if(!out.I){
  const i=path.findIndex(p=>!p.I)
  return result('第 '+i+' 座消光','入射的线偏振光与这片偏振片的透振轴正交。转动第 '+i+' 座或改变它之前的偏振态，观察右端读数。')
 }
 if(out.type==='非偏振')return result('各方向的平均光强相同','单独加波片不能使非偏振光变成偏振光。换上一片偏振片，转动透振轴，观察透过率。')
 const last=[3,2,1].find(i=>values[2*i-1])
 if(out.type==='圆偏振')return result('电场端点'+out.turn+'画圆','两个正交分量等幅，相位相差四分之一周期。再通过任意角度的偏振片，透过光强都是入射到该片光强的一半。')
 if(out.type==='椭圆偏振')return result('椭圆长轴在 '+out.angle+'°','电场端点沿椭圆'+out.turn+'运动。转动检偏器可找到光强的极值。短轴方向仍有电场分量，无法用单片线偏振片完全消光。')
 if(!last)return result('光直接到达探测器','放入偏振片做检偏器，转动它并记录读数。试比较线偏振光和圆偏振光的变化。')
 const prev=path[last-1],heading='出射振动方向 '+out.angle+'°'
 if(values[2*last-1]!==1)return result(heading,'末片改变两轴分量间的相位差，保留入射到波片的全部光强。对照前后两幅轨迹，检查振动方向。')
 if(prev.type==='线偏振'){
  const d=Math.abs(out.angle-prev.angle)
  return result(heading,'末片与入射振动方向夹角约 '+Math.min(d,180-d).toFixed(1)+'°，透过该片的光强占片前的 '+percent(out.I/prev.I)+'。各片的透过率相乘得到总透过率。')
 }
 return result(heading,prev.type+'光经过末片，沿透振轴的分量通过，占该片入射光强的 '+percent(out.I/prev.I)+'。试转动末片，检查这个比例是否改变。')
}

// 电场屏从探测器往回看，+y 向上，+z 向左。只在装配时绘制刻度和轨迹。
function monitor(k,path,moves,ink,steel){
 const {root,soft,mesh,basic,group,box}=k
 const panel=group([0,1.59,-1.03])
 panel.name='电场屏'
 for(const x of [-2.98,2.98]){
  soft([.61,.1,.49],ink,[x,-1.425,-1.03],root,.044)
  soft([.21,2.16,.22],steel,[x,-.295,-1.03],root).name='仪表支柱'
  box([.143,.198,.027],ink,[x,.686,-1.1535],root)
  box([.167,.19,.022],ink,[x,.88,-1.156],root)
 }
 soft([7.56,1.61,.23],ink,[0,0,0],panel,.1).name='表壳'
 soft([7.43,1.5,.049],steel,[0,0,.1395],panel,.024)
 for(const y of [-.493,.493])box([5.48,.063,.027],steel,[0,y,-.1285],panel)
 const teal='#5af3d6',gold=basic('#ffcd56'),field=basic('#ffeeb0')
 const w=1.83,r=.416
 const tip=new T.SphereGeometry(.046,16,12)
 for(const [i,{e,I,type,angle}] of path.entries()){
  const screen=group([(i-1.5)*w,0,.166],panel)
  screen.userData.slot=i?i*2-1:0
  const face=basic('#082437')
  if(typeof document!=='undefined'){
   face.map=texture(366,282,(ctx,width,height)=>{
    ctx.fillStyle='#082437'
    ctx.fillRect(0,0,width,height)
    ctx.translate(width/2,height/2)
    ctx.fillStyle='#33505d'
    if(i)ctx.fillRect(-width/2,-116,2,232)
    ctx.textAlign='center'
    ctx.font='bold 35px sans-serif'
    ctx.fillStyle=I?'#bde5ef':'#ff9576'
    ctx.fillText(['入射','一','二','三'][i]+' · '+(type==='线偏振'?angle+'° 线偏振':type),0,-102,width-18)
    ctx.fillStyle=I?teal:'#ff9576'
    ctx.font='bold 44px sans-serif'
    ctx.fillText(percent(I),0,132)
    ctx.strokeStyle='#326477'
    ctx.lineWidth=2
    ctx.beginPath()
    ctx.arc(0,0,84,0,Math.PI*2)
    ctx.moveTo(0,-87);ctx.lineTo(0,87)
    ctx.moveTo(-91,0);ctx.lineTo(91,0)
    ctx.stroke()
    if(!I)return
    if(!e){
     ctx.fillStyle=teal
     for(let j=0;j<95;j++){
      const d=80*Math.sqrt((j+.5)/95),a=j*2.4
      ctx.beginPath();ctx.arc(d*Math.cos(a),d*Math.sin(a),3,0,Math.PI*2);ctx.fill()
     }
     return
    }
    ctx.beginPath()
    for(let j=0;j<=96;j++){
     const a=j*Math.PI/48,c=r*200*Math.cos(a),s=r*200*Math.sin(a)
     ctx.lineTo(-e[1]*c+e[3]*s,-e[0]*c+e[2]*s)
    }
    ctx.lineWidth=6
    ctx.strokeStyle=teal
    ctx.stroke()
   })
   face.color.set('#ffffff')
  }
  mesh(new T.PlaneGeometry(w,1.41),face,[0,0,0],screen)
  if(!e)continue
  // Leave the tip tangent to the vector's front face, including at
  // the zero crossing. Its whole orbit stays inside the label margins.
  const dot=mesh(tip,gold,[0,0,.062],screen)
  dot.name='电场端点'+i
  const line=box([1,.018,.008],field,[0,0,.012],screen)
  moves.push(t=>{
   const c=r*Math.cos(2.6*t),s=r*Math.sin(2.6*t)
   const x=-e[1]*c+e[3]*s,y=e[0]*c-e[2]*s
   dot.position.set(x,y,.062)
   line.position.set(x/2,y/2,.012)
   line.rotation.z=Math.atan2(y,x)
   line.scale.x=Math.max(1e-6,Math.hypot(x,y))
  })
 }
}

function create(values){
 const path=trace(values),moves=[]
 const k=makeKit(),{root,group,soft,box,mat,basic,cyl,mesh,rod}=k
 const {pack}=workshop(k)
 // 给默认斜视角下离镜头最近的右前脚留出画面边距。
 root.position.y=.04
 const ink=mat('#172e43',1,.31,.33),blue=mat('#285672',1,.38,.29)
 const steel=mat('#bfd6e0',1,.64,.23),brass=mat('#eca64b',1,.53,.24)
 const pearl=mat('#e4ebdf',1,.24,.35),mint=basic('#4fffe0'),orange=basic('#ff732a')
 const colors=['#a8bfcd','#22c9c8','#ffae32','#b991fc']
 const Y=-.065,Z=.38,steps=[-2.96,-1.48,0,1.48,2.96]
 const barrel=(radius,length,m,p,parent,axis='x')=>{
  const obj=cyl(radius,radius,length,m,p,parent)
  if(axis==='x')obj.rotation.z=-Math.PI/2
  if(axis==='z')obj.rotation.x=Math.PI/2
  return obj
 }
 const bezels=new Map()
 const rim=(r,t,m,x,parent)=>{
  // A quarter turn must be an actual vertex on the tube, otherwise
  // the rear tangent misses the machined face of the retaining ring.
  if(!bezels.has(r))bezels.set(r,new T.TorusGeometry(r,t,8,88))
  mesh(bezels.get(r),m,[x,0,0],parent).rotation.y=Math.PI/2
 }
 // Cut the bearing cheeks to the chords of the actual barrel. The outer
 // corners must stay inside the round pedestal and clear the bezel bevels.
 function bearing(radius,facets,width,reach){
  const outline=new T.Shape()
  for(let i=1;;i++){
   const angle=2*Math.PI*i/facets
   const z=radius*Math.sin(angle),rise=radius*(1-Math.cos(angle))
   if(z>=reach){
    const p=outline.currentPoint
    outline.lineTo(reach,p.y+(rise-p.y)*(reach-p.x)/(z-p.x))
    break
   }
   outline.lineTo(z,rise)
  }
  outline.lineTo(reach,0)
  const shape=new T.ExtrudeGeometry(outline,{depth:width,bevelEnabled:false})
  shape.translate(0,0,-width/2)
  const cheek=mergeVertices(shape)
  shape.dispose()
  return (parent,material)=>{
   for(const s of [-1,1])mesh(cheek,material,[0,-radius,0],parent).rotation.y=s*Math.PI/2
  }
 }
 const lampSeat=bearing(.434,64,.148,.106)
 const switchSeat=bearing(.434,64,.24,.058)
 const filterSeat=values.some((p,i)=>i%2&&p)&&bearing(.708,80,.108,.09)
 const profile=[[.54,-.092],[.677,-.092],[.708,-.06],[.708,.06],[.677,.092],[.54,.092],[.54,-.092]]
 const bezel=filterSeat&&new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),80)
 // 空心镜框保留完整通光孔。前后压圈与可旋转的透振轴或快轴共用中心。
 function filter(parent,kind,angle){
  const accent=basic(colors[kind])
  mesh(bezel,ink,[0,0,0],parent).rotation.z=-Math.PI/2
  const glass=mat(colors[kind],.31,.05,.17)
  mesh(new T.CircleGeometry(.54,80),glass,[0,0,0],parent).rotation.y=Math.PI/2
  const axis=group([0,0,0],parent)
  axis.rotation.x=angle
  axis.name='光轴标线'
  for(const sign of [-1,1]){
   rim(.668,.014,steel,sign*.106,parent)
   rim(.563,.016,accent,sign*.108,parent)
   rod([.011,sign*.115,0],[.011,sign*.539,0],.011,accent,axis)
   rod([-.011,sign*.115,0],[-.011,sign*.539,0],.011,accent,axis)
   for(let i=0;i<24;i++){
    const a=i*Math.PI/12,r=i%3?.617:.59
    const mid=(r+.645)/2
    box([.006,.645-r,i%3?.012:.022],i%3?steel:pearl,[sign*.095,mid*Math.cos(a),mid*Math.sin(a)],parent).rotation.x=a
   }
   // Opposed index tabs stay on the rotating axis, clear of the beam.
   for(const side of [-1,1]){
    box([.011,.065,.025],accent,[side*.112,sign*.6165,0],axis)
    box([.0145,.008,.025],accent,[side*.09925,sign*.584,0],axis)
   }
  }
  pack(axis)
 }
 function dial(parent,slot,kind,angle){
  // The dial backs onto the front of the base and bracket at z = 0.45.
  const knob=group([0,-1.12,.4855],parent)
  knob.name='旋钮'+slot/2
  knob.userData.slot=slot
  barrel(.235,.071,steel,[0,0,0],knob,'z')
  barrel(.208,.033,ink,[0,0,.052],knob,'z')
  const mark=group([0,0,.076],knob)
  mark.rotation.z=angle
  const color=basic(colors[kind])
  box([.038,.352,.015],color,[0,0,0],mark)
  barrel(.034,.007,color,[0,.167,.011],mark,'z')
 }
 function station(i){
  const slot=2*i-1,kind=values[slot],angle=axes[values[slot+1]]*degree
  const mount=group([steps[i],Y,Z])
  mount.userData.slot=slot
  mount.name='镜座'+i
  soft([1.04,.175,.9],blue,[0,-1.225,0],mount,.042).name='滑座'
  soft([.367,.1685,.3],ink,[0,-1.05325,.3],mount,.044).name='旋钮托架'
  soft([.24,.1295,.505],ink,[0,-1.07275,-.1025],mount,.032).name='镜杆托架'
  dial(mount,slot+1,kind,angle)
  for(const sign of [-1,1])cyl(.055,.055,.022,brass,[sign*.39,-1.1265,.263],mount)
  cyl(.126,.126,.071,steel,[0,-.9725,0],mount)
  if(kind){
   rod([0,-.937,0],[0,-.769,0],.063,steel,mount).name='镜杆'
   cyl(.112,.112,.061,brass,[0,-.7385,0],mount).name='压座'
   filterSeat(mount,brass)
   filter(mount,kind,angle)
  }else{
   cyl(.106,.106,.012,ink,[0,-.931,0],mount)
   box([.156,.008,.024],mint,[0,-.921,0],mount)
   for(const side of [-1,1])box([.024,.008,.066],mint,[0,-.921,side*.045],mount)
  }
  if(typeof document!=='undefined'){
   const face=basic('#ffffff')
   face.map=texture(310,52,(ctx,w,h)=>{
    ctx.fillStyle='#14293d'
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle=colors[kind]
    ctx.font='bold 44px sans-serif'
    ctx.textAlign='center'
    ctx.fillText(kind?['','P','λ/4','λ/2'][kind]+'   '+axesText[values[slot+1]]:'＋',w/2,42)
   })
   mesh(new T.PlaneGeometry(1.24,.19),face,[0,-1.678,1.002],mount)
  }
  pack(mount)
 }

 soft([7.8,.276,2.76],ink,[0,-1.743,0],root,.08)
 soft([7.88,.13,2.84],pearl,[0,-1.54,0],root,.06).name='台板'
 for(const sign of [-1,1]){
  for(const z of [-.87,.87])cyl(.205,.216,.119,ink,[sign*3.32,-1.9405,z])
  // Rails sit above the deck and below all five sleds without burying
  // their lower halves or changing the calibrated optical axis height.
  box([7.48,.0255,.085],blue,[0,-1.46225,Z+sign*.26]).name='轨托'+sign
  barrel(.036,7.54,steel,[0,-1.4135,Z+sign*.26],root).name='轨杆'+sign
 }
 for(const i of [1,2,3])station(i)

 // 左端准直光源与右端光电探头的端面分别位于光路起点和终点。
 const lamp=group([-3.414,Y,Z])
 lamp.name='光源'
 lamp.userData.slot=0
 const sensor=group([3.414,Y,Z])
 sensor.name='探测器'
 for(const g of [lamp,sensor]){
  soft([.85,.175,.91],ink,[0,-1.225,0],g)
  cyl(.176,.176,.16,brass,[0,-1.0575,0],g)
  const bottom=g===lamp?-.434:-.458
  rod([0,-.9775,0],[0,bottom-.073,0],.087,steel,g)
  cyl(.134,.134,.073,ink,[0,bottom-.0365,0],g).name='固定鞍座'
 }
 lampSeat(lamp,ink)
 let edge=-.41
 for(let i=0;i<4;i++){
  const center=-.38+.069*i
  barrel(.434,center-.019-edge,pearl,[(edge+center-.019)/2,0,0],lamp)
  barrel(.457,.038,blue,[center,0,0],lamp)
  edge=center+.019
 }
 barrel(.434,.224-edge,pearl,[(.224+edge)/2,0,0],lamp).name='准直筒'
 barrel(.382,.146,ink,[.297,0,0],lamp)
 // Separate the black mask from the emitter without moving the beam origin.
 barrel(.34,.076,brass,[.408,0,0],lamp)
 barrel(.29,.004,ink,[.448,0,0],lamp).name='光源遮光面'
 rim(.159,.019,orange,.469,lamp)
 barrel(.085,.004,orange,[.452,0,0],lamp).name='出光面'
 const saddle=group([.042,0,0],lamp)
 saddle.rotation.x=-Math.PI/2
 switchSeat(saddle,ink)
 soft([.286,.155,.037],ink,[.042,0,.4525],lamp,.018)
 box([.181,.044,.008],mint,[.042,0,.475],lamp)
 soft([.708,.916,.871],blue,[.086,0,0],sensor,.108).name='探测机壳'
 barrel(.368,.14,ink,[-.338,0,0],sensor)
 barrel(.31,.04,steel,[-.428,0,0],sensor)
 barrel(.273,.006,ink,[-.451,0,0],sensor)
 soft([.428,.689,.032],ink,[.086,0,.4515],sensor,.016)
 for(let j=-2;j<=2;j++)box([.384,.032,.014],ink,[.086,j*.084,-.4425],sensor)
 box([.17,.542,.007],blue,[.117,0,.471],sensor)
 if(path[3].I)box([.17,.542*path[3].I,.007],mint,[.117,.271*(path[3].I-1),.478],sensor).name='光强指示'
 for(let j=0;j<=8;j++)box([j%2?.044:.081,.014,.007],steel,[-.044,(j-4)*.06775,.471],sensor)
 pack(lamp);pack(sensor)
 // Repeated, stationary slides and brackets share a single submission
 // per mould and finish. Keep the separate dial and bearing pick faces.
 batchRigidParts({root},{traverse:visit=>root.traverse(o=>{
  if(o.isMesh&&o.geometry!==bezel&&o.name!=='压座'&&!o.parent.name.startsWith('旋钮'))visit(o)
 })})
 // 分段画光，透过率为零时不再创建后续光路。只在两端面之间移动光点。
 for(const [i,{I}] of path.entries()){
  if(!I)break
  const x=steps[i],end=steps[i+1],f=Math.sqrt(I)
  const rays=group([x,Y,Z])
  rays.name='光束'+i
  const a=[0,0,0],b=[end-x,0,0]
  rod(a,b,.016+.017*f,orange,rays)
  rod(a,b,.047+.036*f,basic('#ff7725',.23*f),rays)
  const spark=basic('#fff4a9')
  const bead=new T.SphereGeometry(.031+.018*f,12,8)
  for(const start of [0,.74]){
   const dot=mesh(bead,spark,[0,0,0],rays)
   moves.push(t=>{
    dot.position.x=.053+(start+t*1.15)%(end-x-.106)
   })
  }
 }
 monitor(k,path,moves,ink,steel)
 pack(root)
 function update(t){for(const move of moves)move(t)}
 update(0)
 return {root,update}
}
