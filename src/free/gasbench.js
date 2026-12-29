import * as T from 'three'
import {makeKit,texture} from '../primitives.js'
import {named,rad,tau,workshop} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const amounts=[0,.05,.1,.15,.2],temperatures=[200,250,300,350,400]
const volumes=[0,2,2.5,3,3.5,4],modes=['等压','等温','等容'],factors=[.5,.75,1,1.25,1.5,1.75,2]
const slots=[
 {name:'物质的量',options:amounts.map(n=>n?n.toFixed(2)+' mol':'未充气')},
 {name:'初温',options:temperatures.map(T=>T+' K')},
 {name:'初始容积',options:volumes.map(v=>v?v+' L':'未装气缸')},
 {name:'过程',options:modes},
 {name:'变化倍率',options:factors.map(k=>k+' 倍')}
]
const R=8.314,fmt=x=>String(Math.round(x*1000)/1000)

// k is V/V₀ for the two moving-piston processes and T/T₀ with the piston locked.
// A kPa litre is one joule, so no conversion is needed in the work integral.
export function gasState([a,b,c,mode,e],fraction=1){
 const n=amounts[a],T0=temperatures[b],V0=volumes[c]
 if(!n||!V0)return null
 const k=1+(factors[e]-1)*Math.max(0,Math.min(1,fraction))
 const p0=n*R*T0/V0
 const V=mode===2?V0:V0*k,T=mode===1?T0:T0*k
 const p=mode===0?p0:mode===1?p0/k:p0*k
 const W=mode===0?p0*(V-V0):mode===1?n*R*T0*Math.log(k):0
 return {n,T0,V0,p0,mode,k,T,V,p,W}
}

const measures=['终态压强','终态体积','终态温度','气体做功']
function solve(values){
 const state=gasState(values)
 if(!state)return {headline:'等待装配',detail:'选择初始容积装上气缸，再选择物质的量充气。',
  readings:measures.map(label=>[label,'—'])}
 const {k,mode,p0,V0,T0,p,V,T,W}=state
 const change=k===1?'状态不变':mode===2?(k>1?'升温':'降温'):(k>1?'膨胀':'压缩')
 const units=[' kPa',' L',' K',' J']
 const detail='初态为 '+fmt(p0)+' kPa、'+V0+' L、'+T0+' K。'+
  (mode===2?'活塞锁定，温度变为初温的 '+k+' 倍。':'体积变为初始容积的 '+k+' 倍。')+
  (W>0?'气体对外做正功。':W<0?'外界对气体做正功。':'体积不变，气体不做体积功。')
 return {headline:modes[mode]+change,detail,readings:[p,V,T,W].map((v,i)=>[measures[i],fmt(v)+units[i]])}
}

export const lab={
 title:'气体状态台',
 intro:'点气缸设初始容积，拖动前方手柄选倍率。等压、等温时改变体积，等容时改变绝对温度。活塞下沿对应标尺指针，每小格 0.25 L。p-V 图上白环是起点，黄点随过程移动，绿色面积表示正功，红色表示负功。',
 rule:'固定物质的量 n，理想气体满足 pV＝nRT。用绝对压强 kPa、体积 L 和温度 K，取 R＝8.314 J/(mol·K)。气体对外的功 W＝∫p dV，膨胀为正，压缩为负，1 kPa·L＝1 J。等压时 W＝p₀(V−V₀)，等温时 W＝nRT₀ ln(V/V₀)，等容时 W＝0。',
 limit:'假设过程足够缓慢，外压与热交换按路径调节，忽略摩擦、漏气和相变。表盘显示绝对压强，量程和图轴随搭配调整。比较功时要看坐标刻度。倍率随进度均匀改变，进度不代表实际用时。粒子只示意数量、疏密和热运动。读数最多保留三位小数。',
 source:['OpenStax《大学物理》第二卷 3.2 节 · 功、热与内能','https://openstax.org/books/university-physics-volume-2/pages/3-2-work-heat-and-internal-energy'],
 slots,presets:[
  {name:'等压膨胀',values:[2,2,3,0,4]},
  {name:'等压压缩',values:[2,2,3,0,0]},
  {name:'等温膨胀',values:[2,2,3,1,4]},
  {name:'锁定升温',values:[2,2,3,2,4]},
  {name:'体积加倍',values:[3,3,2,1,6]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const deck=-1.66,floor=-1.38,litre=.4,cx=-2.45,cz=-.16
const select=(node,slot,value)=>{
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

// The fixed legends share one texture at their original pixel density.
// Keep the changing four-field readout and the moving pointer independent.
function legends(p,root){
 const labels=[],width=1536,pad=8
 let x=pad,y=pad,row=0
 p.text=(str,w,h,position,parent,color)=>{
  if(typeof document==='undefined')return
  const u=Math.ceil(w*420),v=Math.ceil(h*420)
  if(x+u+pad>width){x=pad;y+=row+2*pad;row=0}
  labels.push({str,w,h,position,parent,color,x,y,u,v})
  x+=u+2*pad
  row=Math.max(row,v)
 }
 return ()=>{
  if(!labels.length)return
  const height=y+row+pad,positions=[],uv=[],indices=[]
  const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false})
  material.map=texture(width,height,c=>{
   c.textAlign='center';c.textBaseline='middle'
   for(const {str,color,x,y,u,v} of labels){
    c.font='700 '+Math.floor(.81*v)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
    c.fillStyle=color
    c.fillText(str,x+u/2,y+v*.53,u*.98)
   }
  })
  root.updateMatrixWorld(true)
  for(const {w,h,position,parent,x,y,u,v} of labels){
   const j=positions.length/3
   for(const dy of [0,1])for(const dx of [0,1]){
    const corner=new T.Vector3((dx-.5)*w,(dy-.5)*h,0).add(new T.Vector3(...position))
    positions.push(...corner.applyMatrix4(parent.matrixWorld).toArray())
    uv.push((x+dx*u)/width,1-(y+(1-dy)*v)/height)
   }
   indices.push(j,j+1,j+2,j+2,j+1,j+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  const print=named(p.mesh(g,material),'固定面板刻字')
  // For picking use the actual key, dial or rule behind the printed ink.
  print.raycast=()=>{}
 }
}

function chassis(p,paint,values){
 const {group,soft,cyl,steel,chrome,box,rubber,pack,text,bolt}=p
 const {navy,ink,rim,ice,amber,grid}=paint
 const base=named(group(),'底座')
 soft([8.12,.59,2.96],navy,[0,deck-.295,0],base,.088)
 for(const x of [-3.54,3.54])for(const z of [-1.13,1.13]){
  cyl('y',.187,.053,steel,[x,deck-.6165,z],base)
  cyl('y',.161,.078,rubber,[x,deck-.682,z],base,.187)
 }
 for(const side of [-1,1]){
  const rear=group([3.74*side,deck-.29,-1.486],base)
  rear.rotation.y=Math.PI
  bolt([0,0,0],rear,.058)
  const edge=group([4.06*side,deck-.29,0],base)
  edge.rotation.y=side*Math.PI/2
  for(let i=-6;i<=6;i++)box([.067,.242,.008],ink,[i*.151,0,.004],edge)
  for(const z of [-1.22,1.22])bolt([z,0,.006],edge,.058)
  for(const x of [-3.843,3.843])bolt([x,deck+.006,side*1.263],base,.043,'y')
 }
 soft([7.792,.481,.025],ink,[0,deck-.295,1.4925],base,.012)
 pack(base)
 const slide=select(named(group([0,deck-.19,1.505]),'倍率选择'),4)
 named(box([5.826,.065,.052],steel,[.88,0,.026],slide),'倍率滑轨')
 for(const x of [-2.145,3.822])cyl('z',.046,.016,chrome,[x,0,.008],slide)
 const stops=factors.map((k,i)=>{
  const x=-1.76+i*.88,active=values[4]===i
  const key=select(named(group([x,-.214,0],slide),'倍率档'+i),4,i)
  soft([.764,.203,.022],active?rim:navy,[0,0,.011],key,.011)
  text(k+'×',.63,.185,[0,0,.027],key,active?'#ffd263':'#c2e9f9')
  box([.028,.064,.016],active?amber:grid,[0,.136,.008],key)
  return new T.Vector3(x,0,.142).add(slide.position)
 })
 const grip=select(named(group(stops[values[4]].toArray()),'slider-gasbench-factor'),4)
 grip.userData.slide=true
 soft([.51,.252,.18],amber,[0,0,0],grip,.047)
 for(let i=-1;i<=1;i++)box([.023,.137,.012],ink,[i*.086,0,.096],grip)
 pack(grip)
 const mode=select(named(group([-3,deck-.295,1.505]),slots[4].name),4)
 soft([1.423,.389,.035],rim,[0,0,.0175],mode,.016)
 text((values[3]===2?'温度':'体积')+' × '+factors[values[4]],1.287,.253,[0,0,.04],mode,'#fff3c8')
 for(const x of [-3.796,3.792])cyl('z',.032,.01,ice,[x,deck-.408,1.51],base)
 return stops
}

// Independent rings keep the particle symbols apart even at minimum volume.
// Integrate the thermal speed scale √(T/T₀) analytically for repeatable seeks.
function particles(p,frame,initial){
 const {n,T0,V0}=initial,count=Math.round(240*n)
 const beads=new T.InstancedMesh(new T.SphereGeometry(.047,14,10),p.mat('#67edff',1,.09,.22),count)
 frame.add(select(named(beads,'气体粒子'),0))
 beads.frustumCulled=false
 const seeds=[]
 for(let layer=0;layer<3;layer++){
  const m=count/6*(layer+1)
  for(let i=0;i<m;i++){
   const j=seeds.length,r=.22+layer*.286
   seeds.push({r,theta:tau*(i/m+.17*layer),omega:(layer===1?-1:1)*.54/r,
    phase:tau*((j*.618)%1),vy:(.57+(j*17%11)*.047)/(litre*V0)})
  }
 }
 const move=new T.Matrix4(),cool=new T.Color('#49cdff'),warm=new T.Color('#ff9758')
 return (q,time)=>{
  const {V,T,k,mode}=q,s=Math.sqrt(k)
  const mean=2*(k+s+1)/(3*(s+1))
  const horizontal=time*Math.sqrt(T0/300)*(mode===1?1:mean)
  const vertical=time*Math.sqrt(T0/300)*(mode===2?mean:mode===0?2/(1+s):k===1?1:Math.log(k)/(k-1))
  beads.material.color.copy(cool).lerp(warm,(T-100)/700)
  for(const [i,{r,theta,omega,phase,vy}] of seeds.entries()){
   const a=theta+omega*horizontal
   const radius=r+.042*Math.sin(phase+3*horizontal)
   const u=Math.abs((phase+vertical*vy)%2-1)
   const h=.064+u*(litre*V-.128)
   move.makeTranslation(radius*Math.cos(a),h,radius*Math.sin(a))
   beads.setMatrixAt(i,move)
  }
  beads.instanceMatrix.needsUpdate=true
 }
}

function cylinder(p,paint,values,initial){
 const {group,cyl,soft,box,sleeve,mesh,ring,mat,basic,text,steel,chrome,rubber,pack,bolt}=p
 const {rim,ink,navy,amber,ice,grid,orange}=paint
 const holder=select(named(group([cx,floor,cz]),'气缸座'),2)
 cyl('y',1.19,.082,steel,[0,-.239,0],holder,1.158)
 cyl('y',1.158,.115,rim,[0,-.1405,0],holder,1.097)
 cyl('y',1.097,.06,navy,[0,-.053,0],holder)
 cyl('y',1.046,.023,chrome,[0,-.0115,0],holder)
 for(let i=0;i<16;i++){
  const a=tau*i/16
  cyl('y',.02,.006,steel,[1.068*Math.cos(a),-.02,1.068*Math.sin(a)],holder,.02,6)
 }
 pack(holder)
 if(!values[2])return ()=>{}
 const tank=select(named(group([cx,floor,cz]),'量气缸'),2)
 const shell=mat('#adeaff',.1,.12,.21)
 shell.side=T.FrontSide
 named(sleeve('y',.943,.99,3.572,shell,[0,1.786,0],tank),'玻璃筒')
 const shield=mat('#123449',1,.25,.54)
 shield.side=T.DoubleSide
 // The rear contrast shield spans only the back of the cylinder.
 mesh(new T.CylinderGeometry(1.013,1.013,3.572,64,1,true,.594*Math.PI,.812*Math.PI),shield,[0,1.786,0],tank)
 const flangeTop=3.742,clampHeight=.095,clampInner=.943,clampOuter=1.4045
 for(const s of [-1,1]){
  const x=s*1.31
  soft([.218,.252,.365],navy,[x,-.154,0],tank,.034)
  for(const z of [-.12,.12])bolt([x,-.022,z],tank,.022,'y')
  cyl('y',.084,.102,chrome,[x,.023,0],tank)
  cyl('y',.051,3.668,steel,[x,1.908,0],tank)
  // Extend the flat bearing face under the whole washer, up to the glass bore.
  soft([clampOuter-clampInner,clampHeight,.184],navy,[s*(clampOuter+clampInner)/2,flangeTop+clampHeight/2,0],tank,.016)
  cyl('y',.082,.04,chrome,[x,flangeTop+clampHeight+.02,0],tank,.073,6)
  const a=s*1.132
  cyl('y',.012,3.56,basic('#d5f9ff',.46),[1.003*Math.sin(a),1.786,1.003*Math.cos(a)],tank,.012,12)
 }
 sleeve('y',.942,1.094,.046,chrome,[0,3.595,0],tank)
 sleeve('y',.942,1.094,.096,rim,[0,3.666,0],tank)
 sleeve('y',.942,1.066,.028,steel,[0,3.728,0],tank)
 for(let j=0;j<12;j++){
  if(j===3||j===9)continue
  const a=tau*j/12
  const seat=flangeTop+(j%6===0?clampHeight:0)
  bolt([1.006*Math.cos(a),seat+.006,1.006*Math.sin(a)],tank,.036,'y')
 }
 pack(tank)
 const rule=select(named(group([1.201,0,1.142],tank),'容积标尺'),2)
 soft([.494,.181,.348],steel,[0,-.1895,0],rule,.029)
 soft([.482,3.669,.115],rim,[0,1.7355,0],rule,.029)
 box([.433,3.601,.014],ink,[0,1.7355,.0645],rule)
 for(let j=0;j<=32;j++){
  const size=j%4===0?.184:j%2===0?.129:.071
  box([size,j%4?.014:.022,.008],j%4?grid:ice,[-.206+size/2,j*.1,.0755],rule)
  if(!(j%4))text(String(j/4),.168,.202,[.096,j*.1,.078],rule,'#eafaff')
 }
 text('L',.221,.222,[0,3.423,.078],rule,'#7ae3f5')
 pack(rule)
 // A free piston avoids an external shaft exceeding the travel at 8 L.
 const plunger=select(named(group([0,0,0],tank),'活塞'),2)
 // Match the barrel's 96 flats so running clearance stays uniform around
 // the circumference, including halfway between two vertices.
 named(cyl('y',.935,.045,amber,[0,.0225,0],plunger,.937,96),'活塞下沿')
 named(cyl('y',.937,.047,rubber,[0,.0685,0],plunger,.937,96),'活塞下密封圈')
 cyl('y',.932,.108,orange,[0,.146,0],plunger)
 named(cyl('y',.937,.041,rubber,[0,.2205,0],plunger,.937,96),'活塞上密封圈')
 cyl('y',.928,.038,steel,[0,.26,0],plunger,.886)
 cyl('y',.695,.035,navy,[0,.2965,0],plunger,.654)
 ring('y',.585,.016,amber,[0,.33,0],plunger)
 cyl('y',.343,.032,chrome,[0,.33,0],plunger,.281)
 for(let i=0;i<8;i++){
  const a=tau*i/8
  bolt([.454*Math.sin(a),.32,.454*Math.cos(a)],plunger,.042,'y')
 }
 pack(plunger)
 const pointer=select(named(group([-.238,0,.098],rule),'容积指针'),2)
 const arrow=new T.Shape([[-.145,.083],[.184,0],[-.145,-.083]].map(([x,y])=>new T.Vector2(x,y)))
 p.shape(arrow,.03,amber,[0,0,0],pointer,0)
 named(box([.032,3.414,.034],steel,[-.327,1.624,.034],rule),'指针轨道')
 for(const y of [-.043,3.284])box([.07,.086,.031],steel,[-.276,y,.034],rule)
 named(box([.074,.103,.032],steel,[-.089,0,-.031],pointer),'标尺滑座')
 // The guide jaws straddle the rail and clear both fixed end stops.
 for(const s of [-1,1]){
  named(box([.012,.072,.034],chrome,[-.089+s*.023,0,-.064],pointer),s<0?'标尺滑靴左':'标尺滑靴右')
 }
 const gas=initial?particles(p,tank,initial):null
 return (q,t)=>{
  const h=litre*(q?.V??volumes[values[2]])
  pointer.position.y=plunger.position.y=h
  gas?.(q,t)
 }
}

// A strip is shared by all frames. The filled one closes onto p = 0 so
// compression and expansion occupy the same physical area in reverse.
function plotStrip(p,chart,name,color,z){
 const count=64,coords=new T.BufferAttribute(new Float32Array(6*(count+1)),3)
 const shape=new T.BufferGeometry(),indices=[]
 for(let i=0;i<count*2;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2)
 shape.setIndex(indices)
 shape.setAttribute('position',coords)
 const mesh=named(p.mesh(shape,p.basic(color),[0,0,z],chart),name)
 mesh.frustumCulled=false
 return {mesh,coords,count}
}

function diagram(p,paint,parent,initial,end,pMax){
 const {group,soft,box,cyl,ring,text,pack}=p
 const {ink,navy,grid,ice,amber}=paint
 const chart=select(named(group([-.858,1.055,0],parent),'p-V 图'),3)
 soft([2.686,2.099,.064],navy,[0,0,.032],chart,.032)
 soft([2.619,2.035,.021],ink,[0,0,.0745],chart,.01)
 const vMax=[4,6,8].find(v=>v>=Math.max(initial?.V??0,end?.V??0))
 const x0=-.815,y0=-.696,w=1.965,h=1.299
 const X=V=>x0+w*V/vMax,Y=P=>y0+h*P/pMax
 chart.userData.range=[vMax,pMax]
 for(let i=0;i<=4;i++){
  const y=Y(pMax*i/4),x=X(vMax*i/4)
  box([w+.042,i?.009:.018,.004],i?grid:ice,[x0+w/2,y,.093],chart)
  box([i?.009:.018,h+.042,.004],i?grid:ice,[x,y0+h/2,.098],chart)
  if(!(i%2)){
   text(String(pMax*i/4),.366,.169,[-1.057,y,.1],chart,'#d3edff')
   if(i)text(String(vMax*i/4),.199,.167,[x,-.86,.1],chart,'#d3edff')
  }
 }
 text('p / kPa',.813,.199,[-.813,.824,.1],chart,'#c2edfc')
 text('V / L',.492,.174,[.68,-.86,.1],chart,'#c2edfc')
 text(initial?modes[initial.mode]+'过程':'等待装配',1.169,.218,[.595,.824,.1],chart,'#82f7e7')
 pack(chart)
 if(!initial)return ()=>{}
 const start=named(ring('z',.063,.012,ice,[X(initial.V),Y(initial.p),.132],chart),'初态环')
 const dot=named(cyl('z',.047,.011,amber,[start.position.x,start.position.y,.157],chart),'状态点')
 const path=plotStrip(p,chart,'状态轨迹','#70ffee',.112)
 const area=plotStrip(p,chart,'体积功面积',end.W<0?'#96434b':'#126565',.089)
 const {count}=path
 return q=>{
  const {V,p,mode,V0,p0,W}=q
  dot.position.set(X(V),Y(p),.157)
  path.mesh.visible=q.k!==1
  area.mesh.visible=W!==0
  for(let i=0;i<=count;i++){
   const v=V0+(V-V0)*i/count
   const pressure=mode===1?p0*V0/v:p0+(p-p0)*i/count
   const x=X(v),y=Y(pressure)
   const slope=mode===1?-h*pressure*vMax/(w*pMax*v):0
   const b=.016/Math.hypot(1,slope)
   const dx=mode===2?.016:-slope*b,dy=mode===2?0:b
   path.coords.setXYZ(i*2,x-dx,y-dy,0)
   path.coords.setXYZ(i*2+1,x+dx,y+dy,0)
   area.coords.setXYZ(i*2,x,y0,0)
   area.coords.setXYZ(i*2+1,x,y,0)
  }
  path.coords.needsUpdate=area.coords.needsUpdate=true
  path.mesh.geometry.computeBoundingSphere()
  area.mesh.geometry.computeBoundingSphere()
 }
}

function manometer(p,paint,parent,pMax,initial){
 const {group,cyl,sleeve,ring,box,shape,text,pack,chrome,steel}=p
 const {ink,navy,amber,ice,grid}=paint
 const gauge=select(named(group([1.366,1.055,0],parent),'绝对压强表'),3)
 gauge.userData.fullScale=pMax
 cyl('z',.819,.094,navy,[0,0,.047],gauge,.857,96)
 sleeve('z',.764,.857,.093,steel,[0,0,.1405],gauge,.836)
 named(cyl('z',.762,.026,ink,[0,0,.107],gauge,.762,96),'压强表盘')
 named(ring('z',.777,.013,chrome,[0,0,.2],gauge,96),'表盘镶边')
 const angle=f=>(225-270*f)*rad
 for(let i=0;i<=40;i++){
  const a=angle(i/40),c=Math.cos(a),s=Math.sin(a)
  const major=!(i%10),length=major?.11:i%5?.08:.049,r=.723-length/2
  box([length,major?.024:.014,.008],major?ice:grid,[r*c,r*s,.124],gauge).rotation.z=a
  if(major)text(String(i*pMax/40),.292,.151,[.471*c,.471*s,.125],gauge,'#e7f9ff')
 }
 text('kPa',.431,.18,[0,-.555,.125],gauge,'#a7e8ff')
 pack(gauge)
 named(cyl('z',.072,.018,steel,[0,0,.129],gauge,.067,32),'表针轴座')
 named(cyl('z',.013,.0145,chrome,[0,0,.14525],gauge,.013,20),'表针轴')
 const needle=named(group([0,0,.146],gauge),'压强指针')
 const outline=[[.65,0],[0,.033],[-.163,.044],[-.163,-.044],[0,-.033]]
 const hand=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
 const hole=new T.Path()
 hole.absarc(0,0,.017,0,tau,true)
 hand.holes.push(hole)
 shape(hand,.012,amber,[0,0,0],needle,0)
 named(cyl('z',.078,.029,chrome,[0,0,.167],gauge,.078,32),'表针帽')
 cyl('z',.042,.016,navy,[0,0,.1895],gauge)
 needle.visible=!!initial
 return q=>{needle.rotation.z=angle((q?.p??0)/pMax)}
}

function readout(p,paint,parent){
 const {mesh,group,basic,soft}=p
 const panel=select(named(group([0,-.371,0],parent),'实时数显'),3)
 soft([4.488,.637,.058],paint.navy,[0,0,.029],panel,.028)
 const material=basic('#082032')
 let ctx
 if(typeof document!=='undefined'){
  material.color.set('#ffffff')
  material.map=texture(1040,134,c=>{ctx=c})
  material.map.generateMipmaps=false
  material.map.minFilter=T.LinearFilter
  material.toneMapped=false
 }
 mesh(new T.PlaneGeometry(4.414,.571),material,[0,0,.06],panel)
 const labels=['p / kPa','V / L','T / K','W / J']
 let previous=''
 return q=>{
  const fields=q?[q.p,q.V,q.T,q.W].map(fmt):labels.map(()=>'—')
  const key=fields.join()
  if(key===previous)return
  previous=key
  panel.userData.text=fields
  if(!ctx)return
  ctx.fillStyle='#071f31'
  ctx.fillRect(0,0,1040,134)
  ctx.textAlign='center'
  for(let i=0;i<4;i++){
   const x=260*i+130
   ctx.fillStyle='#42627b'
   if(i)ctx.fillRect(260*i,17,3,100)
   ctx.fillStyle='#bad8ed'
   ctx.font='bold 39px sans-serif'
   ctx.fillText(labels[i],x,47)
   ctx.fillStyle=i===3&&q?.W<0?'#ff9e93':i===0?'#ffce64':'#79ffeb'
   ctx.font='bold 56px sans-serif'
   ctx.fillText(fields[i],x,112,238)
  }
  material.map.needsUpdate=true
 }
}

function instruments(p,paint,values,initial,end){
 const {group,soft,box,bolt,text,steel,pack}=p
 const {rim,navy,ink,grid}=paint
 const board=named(group([1.575,0,.213]),'测量箱')
 named(soft([4.772,3.924,1.098],rim,[0,.302,-.549],board,.103),'测量箱壳')
 soft([4.646,3.797,.06],navy,[0,.302,-1.128],board,.029)
 const rear=group([0,.302,-1.158],board)
 rear.rotation.y=Math.PI
 for(const side of [-1,1]){
  for(let j=0;j<12;j++){
   box([1.51,.054,.014],ink,[side*1.039,.051+j*.114,.007],rear)
   box([.012,.052,.669],ink,[side*2.392,.47+j*.116,-.55],board)
  }
  for(const y of [-1.682,1.682])bolt([side*2.112,y,.006],rear,.052)
  bolt([side*1.38,-1.514,.006],board,.045)
  const foot=group([side*1.84,deck,.2075],board)
  // Reach the flat wall above the case fillet, below the row of keys.
  named(soft([.598,.161,.415],steel,[0,.0805,0],foot,.019),'支脚座')
  bolt([0,.167,.032],foot,.063,'y')
 }
 for(let i=-7;i<=7;i++)box([.59,.033,.016],grid,[0,-1.041+i*.063,.008],rear)
 pack(board)
 const pMax=[40,80,100,200,400,800].find(m=>m>=Math.max(initial?.p??0,end?.p??0)*1.04)
 const graph=diagram(p,paint,board,initial,end,pMax)
 const gauge=manometer(p,paint,board,pMax,initial)
 const screen=readout(p,paint,board)
 for(let i=0;i<4;i++){
  const slot=slots[i],key=select(named(group([(i-1.5)*1.123,-1.109,0],board),slot.name),i)
  soft([1.076,.653,.093],navy,[0,0,.0465],key,.045)
  soft([.987,.567,.083],ink,[0,0,.1345],key,.041)
  box([.591,.022,.01],i===3?paint.amber:grid,[0,.009,.181],key)
  text(['气量','初温','初容积','过程'][i],.789,.201,[0,.136,.18],key,'#b3d4e3')
  text(slot.options[values[i]],.884,.208,[0,-.135,.18],key,i===3?'#ffd061':'#f5fdff')
 }
 return q=>{graph(q);gauge(q);screen(q)}
}

function create(values){
 const initial=gasState(values,0),end=gasState(values),duration=initial?8:0
 const k=makeKit(),p=workshop(k),{mat,basic}=p
 const print=legends(p,k.root)
 const paint={
  rim:mat('#126b80',1,.33,.3),navy:mat('#163455',1,.28,.27),orange:mat('#ff7c32',1,.26,.26),
  ink:basic('#071e31'),grid:basic('#416887'),ice:basic('#d9f6ff'),amber:basic('#ffbf46')
 }
 const stops=chassis(p,paint,values)
 const piston=cylinder(p,paint,values,initial)
 const display=instruments(p,paint,values,initial,end)
 print()
 // Only stationary pieces can share a one-time transform upload. Leave
 // each switch's front plate on its own picking branch.
 const fixed=[]
 for(const parent of ['倍率选择','测量箱']){
  for(const key of k.root.getObjectByName(parent).children){
   if(!key.isGroup||key.userData.slot===undefined)continue
   for(const o of key.children.slice(1))if(o.geometry?.type==='BoxGeometry')fixed.push(o)
  }
 }
 batchRigidParts({root:k.root},{traverse:visit=>fixed.forEach(visit)})
 function update(seconds){
  const t=T.MathUtils.clamp(seconds,0,duration)
  const q=duration?gasState(values,t/duration):null
  piston(q,t)
  display(q)
 }
 update(0)
 return {root:k.root,update,duration,stops}
}
