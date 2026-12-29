import * as T from 'three'
import {makeKit,texture} from '../primitives.js'
import {workshop,named,tau} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const lengths=[60,80,90,100,120],densities=[0,1,2,4,5,8],forces=[5,10,16,20,40,64]
const modes=[1,2,3,4,5,6],peaks=[.5,1,1.5,2,3],phases=[0,30,45,60,90,150,180,270]
const probes=[[1,12],[1,8],[1,6],[1,4],[1,3],[1,2],[2,3],[3,4],[5,6],[7,8],[11,12]]
const slots=[
 {name:'有效弦长',options:lengths.map(x=>x+' cm')},
 {name:'线密度',options:densities.map(x=>x?x+' g/m':'未装弦')},
 {name:'张力',options:forces.map(x=>x+' N')},
 {name:'振型',options:modes.map(n=>n+' 阶')},
 {name:'波腹振幅',options:peaks.map(A=>A+' mm')},
 {name:'测点位置',options:probes.map(([p,q])=>(p===1?'':p)+'L/'+q)},
 {name:'初相',options:phases.map(p=>p+'°')}
]

export const lab={
 title:'弦振动与驻波',
 intro:'点旋钮配弦，切到正面观察金色的弦和虚线包络。青圈跟踪一个测点，顶屏同步显示本周期用时、测点位移和全弦的能量分配。',
 rule:'线密度 μ 换成 kg/m，张力记作 F。弦上的行波速度 c＝√(F/μ)。两端固定，长 L 的弦正好容纳 n 个半波，所以 λ＝2L/n，f＝c/λ。以左端为原点、向上为正，第 n 阶的位移 y＝A sin(nπx/L) cos(2πft＋φ)，A 是波腹振幅，φ 是初相。对时间求导得到横向速度，对位置求导得到斜率。',
 limit:'均匀柔弦只激发一个简正模式，忽略阻尼、重力下垂和张力变化。测点不加载质量。动能与弹性势能分别由 ½μ(∂y/∂t)² 和 ½F(∂y/∂x)² 沿弦积分得到，均相对静止直弦计。为方便比较，位移相对弦长放大约 54 倍，各组均用 2.4 秒回放一个周期，请用屏中毫秒数计时。',
 source:['OpenStax《大学物理》第一卷 §16.6 · 驻波与共振','https://openstax.org/books/university-physics-volume-1/pages/16-6-standing-waves-and-resonance'],
 slots,presets:[
  {name:'三段驻波',values:[4,3,4,2,4,5,0]},
  {name:'基模',values:[3,3,4,0,4,5,0]},
  {name:'测点静止',values:[4,4,3,3,3,3,0]},
  {name:'直弦起振',values:[3,2,3,1,4,3,4]},
  {name:'能量均分',values:[4,3,2,4,3,2,2]},
  {name:'六段短弦',values:[0,5,1,5,3,0,0]}
 ],solve,create
}

const zero=x=>Math.abs(x)<1e-12?0:x
const fmt=(x,d=3)=>String(Number(x.toFixed(d))).replace('-','−')
const cycle=2.4

// All quantities below use SI units. The playback clock and vertical
// magnification are confined to the view, never used to infer velocities.
export function stringMode([l,d,j,m,a,p,h]){
 const L=lengths[l]/100,mu=densities[d]/1000,F=forces[j],n=modes[m],A=peaks[a]/1000
 if(!mu)return null
 const [num,den]=probes[p],x=L*num/den,phi=tau*phases[h]/360
 const c=Math.sqrt(F/mu),lambda=2*L/n,f=c/lambda,k=n*Math.PI/L,omega=tau*f
 const shape=zero(Math.sin(k*x)),gradient=zero(Math.cos(k*x))
 const amplitude=Math.abs(A*shape),energy=mu*L*(omega*A)**2/4
 function sample(t){
  const phase=omega*t+phi,cos=zero(Math.cos(phase)),sin=zero(Math.sin(phase))
  const y=A*shape*cos,v=-A*omega*shape*sin,slope=k*A*gradient*cos
  return {cos,y,v,slope,kinetic:energy*sin*sin,potential:energy*cos*cos,
   densityK:mu*v*v/2,densityU:F*slope*slope/2,power:-F*slope*v}
 }
 return {L,mu,F,n,A,x,phi,c,lambda,f,k,omega,amplitude,energy,sample}
}

function solve(values){
 const q=stringMode(values),labels=['固有频率','波长','测点振幅','全弦能量']
 if(!q)return {headline:'等待装弦',detail:'选择线密度以装上均匀弦，再调节张力和振型。',readings:labels.map(s=>[s,'—'])}
 const {c,f,n,x,lambda,amplitude,energy}=q
 const meter=[fmt(f,2)+' Hz',fmt(lambda*100,2)+' cm',fmt(amplitude*1000)+' mm',fmt(energy*1000)+' mJ']
 const t=q.sample(0)
 const headline=n+' 阶 · 测点初速度 '+fmt(t.v)+' m/s'+(t.power?' · 能量初始向'+(t.power>0?'右':'左')+'流动':'')
 const location=amplitude===0?'波节':Math.abs(amplitude-q.A)<1e-12?'波腹':'波节与波腹之间'
 const detail='波速 '+fmt(c,2)+' m/s，周期 '+fmt(1000/f)+' ms，共 '+(n+1)+' 个波节（含两端）。'+
  '测点距左端 '+fmt(x*100,2)+' cm，位于'+location+'。起始位移 '+fmt(t.y*1000)+' mm，斜率 '+fmt(t.slope,5)+'。'+
  '此处初始动能密度 '+fmt(t.densityK*1000)+' mJ/m，弹性势能密度 '+fmt(t.densityU*1000)+' mJ/m，向右的瞬时功率 '+fmt(t.power*1000)+' mW。开始时全弦动能占 '+fmt(t.kinetic/energy*100,1)+'%。'
 return {headline,detail,readings:labels.map((s,i)=>[s,meter[i]])}
}

const horizontal=5.2,vertical=280,axis=.49
const navy='#071d32',cyan='#55f5eb',amber='#ffbf4c',ice='#e2f5ff'

// A real tube with a single mutable vertex buffer. Keep both end sections
// flush against the jaws. Even the tightest bend has radius > 0.032.
function wire(q){
 const length=q.L*horizontal,peak=q.A*vertical,r=.028,steps=480,sides=16
 const geometry=new T.BufferGeometry()
 const buffer=()=>new T.BufferAttribute(new Float32Array(3*(steps+1)*sides),3).setUsage(T.DynamicDrawUsage)
 const positions=buffer(),normals=buffer(),indices=[]
 geometry.setAttribute('position',positions)
 geometry.setAttribute('normal',normals)
 const circle=Array.from({length:sides},(_,i)=>[Math.cos(tau*i/sides),Math.sin(tau*i/sides)])
 const path=Array.from({length:steps+1},(_,i)=>{
  const x=length*i/steps,w=q.n*Math.PI/length
  if(i<steps)for(let j=0;j<sides;j++){
   const a=i*sides+j,b=i*sides+(j+1)%sides
   indices.push(a,b,a+sides,b,b+sides,a+sides)
  }
  return [x-length/2,peak*zero(Math.sin(w*x)),peak*w*Math.cos(w*x),Math.min(1,x/.1,(length-x)/.1)]
 })
 geometry.setIndex(indices)
 geometry.boundingSphere=new T.Sphere(new T.Vector3(),Math.hypot(length/2,peak)+r)
 function deform(factor){
  let i=0
  for(const [x,y,s,weight] of path){
   const angle=weight*Math.atan(s*factor),dx=-Math.sin(angle),dy=Math.cos(angle)
   for(const [a,b] of circle){
    positions.setXYZ(i,x+r*a*dx,y*factor+r*a*dy,r*b)
    normals.setXYZ(i++,a*dx,a*dy,b)
   }
  }
  positions.needsUpdate=normals.needsUpdate=true
  geometry.boundingBox=null
 }
 return {geometry,deform}
}

function create(values){
 const q=stringMode(values),length=lengths[values[0]]*.052
 const kit=makeKit(),{root}=kit
 const {mat,basic,mesh,group,soft,box,cyl,chrome,silver,gold,brass,rubber,black,pack}=workshop(kit)
 const enamel=mat('#10516c',1,.43,.26),trim=mat('#158491',1,.45,.23)
 const dark=mat('#112d45',1,.35,.3),warm=basic(amber),aqua=basic(cyan)
 const sides=[-1,1],hues=[ice,amber,amber,amber,amber,cyan,cyan]
 function select(part,slot){
  part.userData.slot=slot
  return part
 }
 function display(name,parent,pos,w,h,draw){
  const material=basic(navy)
  if(typeof document!=='undefined'){
   material.color.set('#ffffff')
   material.toneMapped=false
   material.map=texture(Math.round(200*w),Math.round(200*h),draw)
  }
  return named(mesh(new T.PlaneGeometry(w,h),material,pos,parent),name)
 }
 function screw(x,y,z,g){
  cyl('z',.056,.022,chrome,[x,y,z+.011],g,.056,20)
  cyl('z',.028,.006,rubber,[x,y,z+.025],g,.028,6)
 }
 // The rails sit in front of the graticule. The reading edge of each
 // jaw, not the axis of its post, sets the vibrating length.
 const base=group()
 soft([7.84,1.28,2.3],enamel,[0,-1.59,0],base,.095)
 soft([7.63,1.14,.065],silver,[0,-1.59,1.1825],base,.029)
 soft([7.49,1.044,.052],dark,[0,-1.59,1.241],base,.023)
 named(soft([7.76,.4,.72],dark,[0,-.75,0],base,.038),'导轨')
 // The feet can slide along the bed but not across it. Leave a gap to
 // the printed scale at the front and to the graticule at the rear.
 for(const z of [-.226,.316])box([7.592,.025,.023],silver,[0,-.5375,z],base)
 soft([7.84,3.25,.53],enamel,[0,.675,-.655],base,.1)
 soft([7.66,2.788,.094],silver,[0,.852,-.343],base,.044)
 named(soft([7.52,2.68,.064],dark,[0,.83,-.264],base,.028),'背板')
 for(const s of sides){
  for(const t of sides){
   cyl('y',.252,.033,silver,[s*3.4,-2.2465,t*.789],base,.234,32)
   cyl('y',.242,.102,rubber,[s*3.4,-2.314,t*.789],base,.242,32)
   screw(s*3.67,.83+t*1.19,-.232,base)
   screw(s*3.638,-1.59+t*.413,1.267,base)
  }
  soft([.054,2.97,.32],trim,[s*3.947,.69,-.65],base,.026)
  soft([.054,1.06,2.08],trim,[s*3.947,-1.59,0],base,.026)
  for(let j=0;j<6;j++)box([.018,.46,.103],rubber,[s*3.983,-1.61,-.6+j*.24],base)
  for(let j=0;j<12;j++)box([.084,.35,.014],rubber,[s*(.34+j*.276),-1.59,-1.157],base)
  // Machined rear ribs and captive fasteners remain visible in orbit.
  soft([.29,2.94,.086],trim,[s*3.447,.694,-.963],base,.037)
  for(const y of [-.61,2.003]){
   cyl('z',.061,.03,chrome,[s*3.447,y,-1.021],base,.061,20)
   cyl('z',.032,.005,rubber,[s*3.447,y,-1.0385],base,.032,6)
  }
  // The two ribs support the rear of the dial enclosure as well.
  box([.136,.174,.015],trim,[s*3.447,-.863,-.9275],base)
  const rear=group([s*3.461,0,-1.15],base)
  rear.rotation.y=Math.PI
  for(const y of [-1.929,-1.251])screw(0,y,0,rear)
 }
 // The rounded panels are non-indexed. Supply the identity index so
 // pack can combine fixed pieces of the same finish without smoothing
 // bevels or losing the named bearing faces used for alignment.
 base.traverse(o=>{
  if(o.isMesh&&!o.name&&!o.geometry.index)o.geometry.setIndex(Array.from({length:o.geometry.attributes.position.count},(_,i)=>i))
 })
 pack(base)
 // The flared mouth leads to a short throat. The enlarged wire end
 // seats behind the shoulder, so tension cannot pull it out of the jaw.
 const shoulder=.0265,seat=.0475,headRadius=.047
 const profile=[[.047,0],[.082,0],[.091,.011],[.091,seat],[headRadius,seat],
  [headRadius,shoulder],[.029,shoulder],[.029,.014],[.047,0]]
 const colletShape=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),32)
 for(const s of sides){
  const jaw=select(named(group([s*length/2,axis,0]),s<0?'左弦枕':'张紧器'),s<0?0:2)
  const at=(x,y=0,z=0)=>[s*x,y,z]
  soft([.584,.122,.515],trim,at(.342,-.979,.045),jaw,.037)
  for(const x of [.121,.563]){
   cyl('y',.037,.018,chrome,at(x,-.909,.191),jaw,.037,16)
   cyl('y',.021,.009,rubber,at(x,-.8955,.191),jaw,.021,6)
  }
  // Bring the zero and full-length index marks from the jaw planes out
  // to the ruler without projecting any metal into the vibrating span.
  box([.119,.021,.0165],silver,at(.073,-.98,.31075),jaw)
  const color=s<0?aqua:warm
  box([.025,.028,.033],color,at(.0125,-.98,.3355),jaw)
  // Turn the reading edge down in front of the guide lip. The inner
  // side of this mark remains in the actual clamping plane.
  box([.025,.046,.02],color,at(.0125,-1.017,.342),jaw)
  soft([.363,.698,.378],silver,at(.342,-.569),jaw,.044)
  soft([.248,.61,.038],enamel,at(.342,-.55,.208),jaw,.016)
  for(const y of [-.742,-.346])screw(s*.342,y,.227,jaw)
  soft([.423,.44,.45],dark,at(.342,0),jaw,.05)
  // The string terminates in the bore, flush with the inner reading
  // face. The collet steps up to a brass shoulder at the spindle block.
  cyl('x',.14,.083,brass,at(.089),jaw,.14,32)
  const collet=named(mesh(colletShape,chrome,at(0),jaw),'夹弦套')
  collet.rotation.z=-s*Math.PI/2
  if(q){
   cyl('x',.028,shoulder,gold,at(shoulder/2),jaw,.028,16)
   cyl('x',headRadius,seat-shoulder,gold,at((seat+shoulder)/2),jaw,headRadius,32)
  }
  box([.033,.012,.004],rubber,at(.029,0,.093),jaw)
  cyl('x',.121,.091,chrome,at(.599),jaw)
  cyl('x',.177,.11,gold,at(.6995),jaw)
  cyl('x',.133,.027,black,at(.768),jaw)
  for(let j=0;j<16;j++){
   const a=tau*j/16
   box([.086,.012,.021],brass,at(.6995,.183*Math.cos(a),.183*Math.sin(a)),jaw).rotation.x=a
  }
  cyl('z',.155,.041,chrome,at(.342,0,.2455),jaw)
  cyl('z',.119,.019,enamel,at(.342,0,.2755),jaw)
  const theta=s<0?0:(values[2]/(forces.length-1)-.5)*Math.PI*1.35
  if(s>0)for(let j=0;j<forces.length;j++){
   const a=(j/(forces.length-1)-.5)*Math.PI*1.35
   box([.012,.022,.006],j===values[2]?warm:black,at(.342+.137*Math.sin(a),.137*Math.cos(a),.269),jaw).rotation.z=-a
  }
  box([.032,.09,.008],s<0?aqua:warm,at(.342+.053*s*Math.sin(theta),.053*Math.cos(theta),.289),jaw).rotation.z=-theta
  pack(jaw)
 }
 const controls=group(),white=basic(ice)
 const turned=(r,h,front=r)=>new T.CylinderGeometry(front,r,h,36).rotateX(Math.PI/2)
 const foot=turned(.31,.054),rim=turned(.278,.028),body=turned(.254,.17,.23)
 for(const [i,{name,options}] of slots.entries()){
  const knob=select(named(group([(i-3)*1.018,-1.455,1.267],controls),name+'旋钮'),i)
  const highlight=hues[i]===ice?white:hues[i]===cyan?aqua:warm
  mesh(foot,rubber,[0,0,.027],knob)
  mesh(rim,highlight,[0,0,.068],knob)
  mesh(body,chrome,[0,0,.167],knob)
  // Keep a physical picking face on every knob as well as its label.
  cyl('z',.204,.026,dark,[0,0,.265],knob,.204,36)
  for(const j of options.keys()){
   const a=(j/(options.length-1)-.5)*Math.PI*1.37,x=Math.sin(a),y=Math.cos(a)
   const active=values[i]===j
   box([.021,.047,.01],active?highlight:silver,[.341*x,.341*y,.005],knob).rotation.z=-a
   if(active)box([.037,.159,.01],highlight,[.095*x,.095*y,.283],knob).rotation.z=-a
  }
  const label=['弦长','线密度','张力','振型','振幅','测点','初相'][i]
  display(label,knob,[0,-.458,.003],.94,.245,(g,w,h)=>{
   g.fillStyle=navy;g.fillRect(0,0,w,h)
   g.fillStyle=hues[i];g.textAlign='center';g.font='bold 38px sans-serif'
   g.fillText(label,w/2,38)
  })
 }
 batchRigidParts(kit,controls)
 select(display('刻度尺',root,[0,-.75,.364],7.53,.34,(g,w,h)=>{
  g.fillStyle=navy;g.fillRect(0,0,w,h)
  g.font='bold 32px sans-serif';g.fillStyle=ice;g.textAlign='center'
  g.fillText('cm',w-55,49)
  const cm=lengths[values[0]]
  for(let j=0;j<=cm;j++){
   const x=w/2+(j-cm/2)*10.4
   const major=j%10===0
   g.fillRect(x-1,0,major?3:2,major?25:j%5===0?17:9)
   if(major)g.fillText(String(j),x,59)
  }
 }),0)
 // Keep the graticule independent of the moving mesh and its pick target.
 display('振幅包络',root,[0,axis,-.228],7.12,1.97,(g,w,h)=>{
  g.fillStyle=navy;g.fillRect(0,0,w,h)
  const left=w/2-length*100
  for(let j=0;j<=lengths[values[0]];j+=5){
   g.fillStyle=j%10?'#102f46':'#1e425b';g.fillRect(left+j*10.4,0,2,h)
  }
  for(let j=-3;j<=3;j++){
   g.fillStyle=j?'#1b415b':'#557790';g.fillRect(0,h/2+j*56-1,w,2)
  }
  if(!q)return
  for(let j=1;j<q.n;j++){
   const x=left+j*length*200/q.n
   g.fillStyle='#7b9aaf';g.fillRect(x-1,0,2,h)
   g.fillStyle=ice;g.beginPath();g.arc(x,h/2,8,0,tau);g.fill()
  }
  g.fillStyle='#1e7b85';g.fillRect(left+q.x*horizontal*200-1,0,3,h)
  g.setLineDash([12,9]);g.strokeStyle='#af9267';g.lineWidth=3.6
  for(const s of sides){
   g.beginPath()
   for(let i=0;i<=480;i++){
    const x=left+i*length*200/480
    const y=h/2-s*q.A*vertical*200*Math.sin(Math.PI*q.n*i/480)
    if(i)g.lineTo(x,y)
    else g.moveTo(x,y)
   }
   g.stroke()
  }
 })
 function readout(g,w,h,t,p){
  g.fillStyle=navy;g.fillRect(0,0,w,h)
  g.font='bold 43px sans-serif';g.textAlign='center'
  if(!q){g.fillStyle=ice;g.fillText('请选择线密度',w/2,63);return}
  const ratio=p.kinetic/q.energy,percent=Math.round(100*ratio)
  g.fillStyle=ice;g.fillText('t  '+fmt(1000*t,2)+' ms',w*.129,60)
  g.fillStyle=cyan;g.fillText('y  '+fmt(p.y*1000,2)+' mm',w*.389,60)
  g.fillText('动能 '+percent+'%',w*.66,60)
  g.fillRect(.545*w,77,.44*w*ratio,10)
  g.fillStyle=amber;g.fillText('势能 '+(100-percent)+'%',w*.877,60)
  g.fillRect(w*(.545+.44*ratio),77,.44*w*(1-ratio),10)
 }
 const screen=display('周期与能量',root,[0,1.811,-.228],7.12,.555,(g,w,h)=>readout(g,w,h,0,q?.sample(0)))
 if(!q)return {root,duration:0,update(){}}
 const {geometry,deform}=wire(q)
 const cord=mat('#ffc436',1,.22,.25)
 cord.emissive.set('#bb6e0a')
 select(named(mesh(geometry,cord,[0,axis,0]),'振弦'),1)
 const indicator=select(named(mesh(new T.TorusGeometry(.089,.021,12,64),aqua,
  [q.x*horizontal-length/2,axis,.071]),'测点光圈'),5)
 const canvas=screen.material.map?.image
 if(canvas){
  screen.material.map.generateMipmaps=false
  screen.material.map.minFilter=T.LinearFilter
 }
 let last
 function update(elapsed){
  if(last===elapsed)return
  const turns=elapsed/cycle,t=(turns-Math.floor(turns))/q.f
  const state=q.sample(t)
  deform(state.cos)
  indicator.position.y=axis+vertical*state.y
  if(canvas&&(last!==undefined||t!==0)){
   readout(canvas.getContext('2d'),canvas.width,canvas.height,t,state)
   screen.material.map.needsUpdate=true
  }
  last=elapsed
 }
 update(0)
 return {root,duration:Infinity,update}
}
