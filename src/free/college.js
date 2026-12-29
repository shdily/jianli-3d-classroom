import * as T from 'three'
import {makeKit,texture} from '../primitives.js'
import {workshop} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const masses=[.5,.75,1,1.25],ends=[0,8,16,24],coupling=[0,2,6,12]
const loads=masses.map((m,i)=>i?'共 '+m+' kg':'空车 0.5 kg')
const springs=ks=>ks.map(k=>k?k+' N/m':'拆下')
const offset=.06,scale=8,rest=1.32,axle=-.44,track=.34,hub=.52,anchor=3.43
const tau=2*Math.PI

export const lab={
 title:'耦合振子实验台',
 intro:'只拨左车，右车何时振得最明显？换配重或拆掉中间弹簧，对照屏幕上两条位移曲线。',
 rule:'向右为正。中簧伸长 x₂−x₁，故左车受力 −k₁x₁+κ(x₂−x₁)，右车受力 −k₂x₂−κ(x₂−x₁)。令位移随 cos(ωt) 变化，得 (k₁+κ−m₁ω²)(k₂+κ−m₂ω²)=κ²。两根给出 ω²，固有频率 f=ω/(2π)。',
 limit:'两车从静止释放，每片配重 0.25 kg。忽略摩擦、阻尼和弹簧质量，弹簧满足胡克定律。0 Hz 表示该方向没有回复力。屏幕横向每小格 0.5 s，纵向每格 3 cm，亮点标出当前位移。',
 source:['麻省理工学院 8.03 · 耦合线性振子','https://web.mit.edu/8.03-esg/watkins/8.03/clo.pdf'],
 slots:[
  {name:'左车配重',options:loads},{name:'右车配重',options:loads},
  {name:'左端弹簧',options:springs(ends)},{name:'中间耦合簧',options:springs(coupling)},
  {name:'右端弹簧',options:springs(ends)},
  {name:'初始位移',options:['平衡静止','左车向右 6 cm','右车向左 6 cm','同向各右移 6 cm','相向各移 6 cm','低频振型','高频振型']}
 ],
 presets:[
  {name:'振幅交替',values:[1,1,1,1,1,1]},
  {name:'同相振动',values:[2,2,2,2,2,3]},
  {name:'反相振动',values:[2,2,2,2,2,4]},
  {name:'不等质量',values:[0,3,2,2,2,1]},
  {name:'拆掉中簧',values:[1,1,1,0,1,1]},
  {name:'质心不动',values:[1,2,0,2,0,2]}
 ],
 solve,create
}

// 将 q = √M x 代入运动方程，得到对称矩阵 [[a,−b],[−b,d]]。
// 对 q 的初值作正交投影，最后还原为两车各自的米制位移。
export function modes([i,j,l,c,r,start]){
 const m=masses[i],n=masses[j],k=ends[l],h=ends[r],g=coupling[c]
 const u=Math.sqrt(m),v=Math.sqrt(n)
 const a=(k+g)/m,b=g/(u*v),d=(h+g)/n
 const theta=g?Math.atan2(2*b,d-a)/2:0
 const p=g?Math.cos(theta):Number(a<=d),q=g?Math.sin(theta):Number(a>d)
 const high=(a+d+Math.hypot(a-d,2*b))/2
 // 由行列式求较小根，拆掉两端簧后质心模态严格为零。
 const low=high?(k*h+(k+h)*g)/(m*n*high):0
 const slow=Math.sqrt(low),fast=Math.sqrt(high)
 const shape=(x,y)=>[x/Math.max(Math.abs(x),Math.abs(y)),y/Math.max(Math.abs(x),Math.abs(y))]
 const sameShift=!k&&!h&&g
 const [x,y]=[[0,0],[1,0],[0,-1],[1,1],[1,-1],sameShift?[1,1]:shape(p/u,q/v),shape(q/u,-p/v)][start].map(z=>offset*z)
 const s=p*u*x+q*v*y,f=q*u*x-p*v*y
 const energy=(k*x*x+h*y*y+g*(x-y)**2)/2
 function at(t){
  const A=s*Math.cos(slow*t),B=f*Math.cos(fast*t)
  return [(p*A+q*B)/u,(q*A-p*B)/v]
 }
 return {slow,fast,at,x,y,energy,m,n,k,h,g,s,f}
}

function solve(values){
 const {slow,fast,energy,m,n,k,h,g,s,f,x,y}=modes(values)
 const hz=w=>(w/tau).toFixed(3)+' Hz'
 const readings=[['低阶固有频率',hz(slow)],['高阶固有频率',hz(fast)],['总机械能',(energy*1000).toFixed(2)+' mJ']]
 const result=(headline,detail)=>({headline,detail,readings})
 if(!k&&!h&&!g)return result('两车没有回复力','装上端簧使小车回到平衡位置，或只装中簧，观察两车的相对运动。')
 if(!x&&!y)return result('两车停在平衡位置','固有频率由质量和劲度系数决定。选一个初始位移，再比较两车的振幅。')
 if(!energy)return result('弹簧都处于原长','这个位移没有拉伸或压缩任何弹簧。两车初速度为零，会停在释放位置。')
 if(!g)return result('两车独立运动','中簧已拆下，左、右车固有频率分别为 '+hz(Math.sqrt(k/m))+' 和 '+hz(Math.sqrt(h/n))+'。一辆车的运动不会传给另一辆。')
 if(!k&&!h)return result('质心保持静止','中簧对两车的力大小相等、方向相反。两车绕各自的平均位置反相振动，振幅之比等于质量的反比。')
 if(Math.abs(f)<1e-12)return result('只激发了低频振型',m===n&&k===h?'两车同向、等幅运动，中簧长度不变。调高中簧劲度，低阶固有频率保持不变。':'两车同相运动，位移之比固定。改变配重后，重新按低频振型释放，比较两车振幅。')
 if(Math.abs(s)<1e-12)return result('只激发了高频振型',m===n&&k===h?'两车位移大小相等、方向相反。中簧形变量是单车位移的两倍，每辆车的等效劲度为端簧劲度加两倍中簧劲度。':'两车始终反相运动。中簧与端簧共同提供回复力，振动频率等于高阶固有频率。')
 if(m===n&&k===h){
  const beat=tau/(fast-slow)
  return result('两车的振幅交替增减','两个振型叠加，振幅包络每 '+beat.toFixed(2)+' s 重复一次。约在 '+(beat/2).toFixed(2)+' s 时，先拨动的车振幅包络首次降为零。')
 }
 return result('两个振型同时参与','两条曲线都叠加了两个固有频率。切换到低频或高频振型，保持配重和弹簧不变，观察单一频率的运动。')
}

// Keep the six-turn wire circular as the distance between the carts
// changes. A quarter-turn eases the pitch down to zero at either seat.
function coilWire(kit,link,material,r){
 const R=.142,n=12,steps=144,geometry=new T.BufferGeometry()
 const attr=()=>new T.BufferAttribute(new Float32Array((steps+1)*n*3),3).setUsage(T.DynamicDrawUsage)
 const position=attr(),normal=attr(),index=[]
 const arc=Array.from({length:n},(_,i)=>[Math.cos(tau*i/n),Math.sin(tau*i/n)])
 const path=Array.from({length:steps+1},(_,i)=>{
  const u=i/24,t=Math.min(u,6-u),h=(t<.25?2*t*t:t-.125)/5.75
  return [Math.cos(tau*u),Math.sin(tau*u),u<3?h:1-h,Math.min(1,4*t)/(5.75*tau*R)]
 })
 for(let i=0;i<steps;i++)for(let j=0;j<n;j++){
  const a=i*n+j,b=i*n+(j+1)%n
  index.push(a,a+n,b,b,a+n,b+n)
 }
 for(let j=1;j<n-1;j++){
  const end=steps*n
  index.push(0,j,j+1,end,end+j+1,end+j)
 }
 geometry.setIndex(index);geometry.setAttribute('position',position);geometry.setAttribute('normal',normal)
 geometry.boundingSphere=new T.Sphere(new T.Vector3(.675,0,0),Math.hypot(.675,R+r))
 kit.mesh(geometry,material,[0,0,0],link)
 return length=>{
  const h=length-2*r,s=link.scale.x
  let j=0
  for(const [c,d,f,p] of path){
   const t=h*p,u=1/Math.hypot(1,t)
   for(const [a,b] of arc){
    const x=b*u,y=c*a+d*t*x,z=d*a-c*t*x
    position.setXYZ(j,(r+h*f+r*x)/s,R*c+r*y,R*d+r*z)
    // The original control group carries the extension scale.
    normal.setXYZ(j++,s*x,y,z)
   }
  }
  position.needsUpdate=normal.needsUpdate=true
  geometry.boundingBox=null
 }
}

function create(values){
 const motion=modes(values)
 const kit=makeKit(),{root,group,soft,box,cyl,rod,mat,basic,mesh}=kit
 const {pack}=workshop(kit)
 const enamel=mat('#e3e9df',1,.14,.34),ink=mat('#1a3447',1,.35,.32)
 const steel=mat('#a8c5d6',1,.59,.27),brass=mat('#efad53',1,.52,.26)
 const colors=['#0e96a3','#ef6836'],lights=['#5ef7ec','#ffb364']
 const part=(slot,name,pos)=>{
  const obj=group(pos)
  obj.name=name
  obj.userData.slot=slot
  return obj
 }

 // 导轨和两端支架。空槽的底座也能被点选。
 soft([7.68,.295,2.73],ink,[0,-1.2375,0],root,.12).name='振子台底座'
 soft([7.8,.2,2.81],enamel,[0,-.99,0],root,.09).name='导轨台面'
 for(const sign of [-1,1]){
  for(const z of [-.97,.97])cyl(.19,.21,.13,ink,[sign*3.35,-1.45,z])
  const frame=part(sign<0?2:4,'端簧座',[sign*3.59,-.89,track])
  soft([.49,.12,1.35],ink,[0,.06,0],frame)
  soft([.26,.655,.91],steel,[0,.4475,0],frame,.045)
  soft([.28,.15,.95],ink,[0,.85,0],frame)
  rod([-sign*.13,.45,0],[-sign*.16,.45,0],.19,brass,frame)
  for(const z of [-.28,.28])cyl(.048,.048,.036,brass,[0,.943,z],frame)
  pack(frame)
  box([6.69,.09,.15],ink,[0,-.845,track+sign*.32])
  box([6.69,.055,.11],steel,[0,-.7725,track+sign*.32]).name='滑轨面'
 }
 const middle=part(3,'中簧座',[0,-.89,track])
 soft([.64,.08,.37],ink,[0,.04,0],middle)
 for(const x of [-.16,.16])cyl(.06,.06,.025,brass,[x,.092,0],middle)

 const carts=colors.map((color,i)=>{
  const car=part(i,i?'右车':'左车',[0,axle,track])
  for(const sign of [-1,1]){
   soft([.75,.082,.24],ink,[0,-.264,sign*.32],car,.025).name='滑靴'
   rod([sign*.435,0,0],[sign*hub,0,0],.184,steel,car)
  }
  soft([.87,.46,1.04],color,[0,.007,0],car,.07)
  soft([.81,.06,.91],ink,[0,.267,0],car,.025)
  for(let j=0;j<values[i];j++){
   const y=.297+.113*j
   soft([.74,.095,.81],brass,[0,y+.0475,0],car,.027)
   box([.62,.018,.69],ink,[0,y+.104,0],car)
  }
  for(const z of [-.22,.22])cyl(.06,.06,.045,steel,[0,.3195+.113*values[i],z],car)
  soft([.59,.14,.03],ink,[0,.01,.535],car,.012).name='配重指示窗'
  const light=basic(lights[i])
  for(let j=0;j<=values[i];j++)box([.065,.083,.01],light,[(j-values[i]/2)*.118,.01,.555],car)
  // The stepped bracket sits on the flat part of the car face. The
  // stem bears on the pointer cap without cutting into the cone.
  cyl(.063,0,.14,color,[0,-.295,.73],car).name='位移指针'
  box([.07,.042,.245],color,[0,-.13,.6425],car).name='指针支臂'
  box([.07,.074,.07],steel,[0,-.188,.73],car).name='指针连杆'
  pack(car)
  return car
 })
 for(const sign of [-1,1]){
  const ruler=group([sign*rest,-.857,1.13])
  soft([2.12,.06,.39],ink,[0,-.003,0],ruler,.025).name='位移尺'
  for(let j=-12;j<=12;j++){
   const length=j===0?.33:j%3===0?.23:.12
   box([j===0?.036:.014,.008,length],j===0?brass:enamel,[j*scale/100,.031,-.165+length/2],ruler)
  }
  pack(ruler)
 }

 // A wire ends tangent to its circular seat. A short lug takes the flat
 // cut end on its Z face and bears on the seat with its full X face.
 let lug
 const links=[motion.k,motion.g,motion.h].map((k,i)=>{
  if(!k)return null
  const link=part(i+2,'弹簧'+i,[0,axle,track])
  // Even a fully compressed centre link (> .53) retains clearance
  // between the shallow first turn and its nearest neighbour.
  const stretch=coilWire(kit,link,i===1?brass:steel,.022+.004*values[i+2])
  if(!lug){
   const tab=new T.Shape()
   tab.moveTo(0,.052);tab.lineTo(.017,.052)
   tab.lineTo(.055,.102);tab.lineTo(.055,.155)
   tab.quadraticCurveTo(.055,.178,.032,.178)
   tab.lineTo(.015,.178);tab.lineTo(0,.169);tab.closePath()
   lug=new T.ExtrudeGeometry(tab,{depth:.032,bevelEnabled:false,curveSegments:6})
   lug.translate(0,0,-.032)
  }
  const clips=new T.InstancedMesh(lug,i===1?steel:brass,2)
  clips.name='簧端固定片'+i
  const turn=new T.Matrix4().makeRotationY(Math.PI)
  clips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  link.add(clips)
  return (from,to)=>{
   link.position.x=from
   link.scale.x=(to-from)/1.35
   stretch(to-from)
   // Only the wire extends. Keep both mounting faces rigid on every seek.
   clips.scale.x=1/link.scale.x
   clips.setMatrixAt(1,turn.setPosition(to-from,0,0))
   clips.instanceMatrix.needsUpdate=true
   clips.boundingBox=clips.boundingSphere=null
  }
 })

 const display=part(5,'位移记录屏',[0,.9,-1.04])
 for(const x of [-2.45,2.45]){
  soft([.27,.665,.22],ink,[x,-1.3875,0],display,.042).name='屏架立柱'
  soft([.576,.07,.464],steel,[x,-1.755,0],display,.026).name='屏架脚座'
  for(const d of [-1,1])cyl(.038,.038,.025,brass,[x+.206*d,-1.7075,0],display)
 }
 soft([6.22,2.11,.29],ink,[0,0,0],display,.13).name='记录屏后壳'
 soft([6.02,1.92,.051],steel,[0,0,.1705],display,.024)
 for(const x of [-2.94,2.94])for(const y of [-.886,.886])rod([x,y,-.145],[x,y,-.169],.054,steel,display)
 for(let j=-5;j<=5;j++)box([1.411,.036,.024],steel,[0,j*.129,-.157],display)
 pack(display)
 const face=basic('#0b2235')
 if(typeof document!=='undefined'){
  face.map=texture(1200,360,(ctx,w,h)=>{
   ctx.fillStyle='#0b2235'
   ctx.fillRect(0,0,w,h)
   ctx.lineWidth=2
   for(let x=150;x<=1150;x+=50){
    ctx.strokeStyle=x%100===50?'#315569':'#193a50'
    ctx.beginPath();ctx.moveTo(x,18);ctx.lineTo(x,342);ctx.stroke()
   }
   for(let y=20;y<=340;y+=20){
    ctx.strokeStyle=y===100||y===260?'#4a6c79':'#193a50'
    ctx.beginPath();ctx.moveTo(150,y);ctx.lineTo(1150,y);ctx.stroke()
   }
   ctx.font='bold 37px sans-serif'
   ctx.fillStyle=lights[0];ctx.fillText('左车',29,112)
   ctx.fillStyle=lights[1];ctx.fillText('右车',29,272)
  })
  face.color.set('#ffffff')
 }
 const panel=new T.BoxGeometry(5.88,1.8,.004).translate(0,0,-.002)
 const {normal,uv}=panel.attributes
 for(let i=0;i<uv.count;i++)if(normal.getZ(i)!==1)uv.setXY(i,.005,.995)
 mesh(panel,face,[0,0,.2],display).name='位移屏网格'
 const samples=320,span=10,gain=.1/.03,step=4.9/samples
 const traces=lights.map((color,i)=>{
  const material=basic(color),curve=new T.PlaneGeometry(4.9,.022,samples,1)
  const trace=mesh(curve,material,[.245,i?-.4:.4,.212],display)
  trace.frustumCulled=false
  const dot=kit.ball(.046,material,[0,0,.226],display)
  dot.scale.z=.014/.046
  const positions=curve.attributes.position.setUsage(T.DynamicDrawUsage)
  return {positions,trace,dot,data:new Float32Array(samples+1)}
 })
 let lastBegin=-1
 function plot(begin){
  if(begin===lastBegin)return
  lastBegin=begin
  for(let j=0;j<=samples;j++){
   const xy=motion.at(begin+span*j/samples)
   for(let i=0;i<2;i++)traces[i].data[j]=xy[i]*gain
  }
  for(const {positions,data} of traces){
   // 沿曲线法线展开，使最陡的波段也有相同的线宽。
   for(let j=0;j<=samples;j++){
    const l=Math.max(0,j-1),r=Math.min(samples,j+1)
    const dx=(r-l)*step,dy=data[r]-data[l],w=.014/Math.hypot(dx,dy)
    const x=j*step-2.45
    positions.setXY(j,x-dy*w,data[j]+dx*w)
    positions.setXY(j+samples+1,x+dy*w,data[j]-dx*w)
   }
   positions.needsUpdate=true
  }
 }
 function update(t){
  const [left,right]=motion.at(t)
  const x1=carts[0].position.x=-rest+left*scale,x2=carts[1].position.x=rest+right*scale
  links[0]?.(-anchor,x1-hub)
  links[1]?.(x1+hub,x2-hub)
  links[2]?.(x2+hub,anchor)
  // 显示前 10 秒的预测轨迹。光点到达右端后，窗口随时间滚动。
  const begin=Math.max(0,t-span)
  plot(begin)
  for(const [i,{trace,dot}] of traces.entries()){
   dot.position.x=.245+4.9*((t-begin)/span-.5)
   dot.position.y=trace.position.y+gain*(i?right:left)
  }
 }
 update(0)
 // Group equal rigid parts across both cars. Reuse the car transforms
 // after a seek, leaving the deforming wires and plots independent.
 batchRigidParts(kit,root)
 return {root,update,flush:kit.flush}
}
