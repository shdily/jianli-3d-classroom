import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {makeKit} from '../primitives.js'
import {named,workshop} from '../instrument-parts.js'
import {batchRigidParts} from '../batches.js'

const denominators=[2,3,4,5,6],counts=[0,1,2,3,4,5,6],colors=['橙','蓝']
const slots=[
 ...colors.flatMap(color=>[
  {name:color+'条分母',options:denominators.map(d=>'每块 1/'+d)},
  {name:color+'条块数',options:counts.map(n=>n+' 块')}
 ]),
 {name:'摆法',options:['比长','拼合']}
]
const gcd=(a,b)=>b?gcd(b,a%b):a
// Reduce only the results. Keep the original pieces visible in the two
// input readings so that e.g. two quarters and one half stay distinct.
const raw=(n,d)=>n?n+'/'+d:'0'
function mixed(n,d){
 const whole=Math.floor(n/d),r=n%d,f=gcd(r,d)
 if(!r)return String(whole)
 return (whole?whole+'又':'')+r/f+'/'+d/f
}
function measure([a,n,b,m,join]){
 const p=denominators[a],q=denominators[b],cells=p*q/gcd(p,q)
 const orange=n*(cells/p),blue=m*(cells/q)
 const total=orange+blue,gap=Math.abs(orange-blue)
 const range=Math.max(1,Math.ceil((join?total:Math.max(orange,blue))/cells))
 return {p,q,n,m,join,cells,orange,blue,total,gap,range,duration:total?5:0}
}
function solve(values){
 const {p,q,n,m,join,cells,orange,blue,total,gap}=measure(values)
 const difference=mixed(gap,cells),sum=mixed(total,cells)
 const readings=[['橙条',raw(n,p)],['蓝条',raw(m,q)],['相差',difference],['合计',sum]]
 if(!total)return {readings,headline:'等你来取块',detail:'拖动橙色手柄，或点蓝色数字取块。选「比长」让左端对齐，选「拼合」把两条接起来。'}
 const headline=join?total===cells?'刚好拼成 1 整条':'拼起来是 '+sum:
  gap?(orange>blue?'橙条':'蓝条')+'多出 '+difference:'两条一样长'
 const detail='把 1 整条分成 '+cells+' 个相等的小格。橙条占 '+orange+' 格，蓝条占 '+blue+' 格。'+
  (join?'接起来共 '+total+' 格。'+(total>cells?'先数完整的条，再看剩下几格。':''):
   gap?'左端对齐，两个右端相差 '+gap+' 格。':'左端对齐后，右端也落在同一条线上。')
 return {readings,headline,detail}
}

export const lab={
 title:'分数拼条',
 intro:'点选每块的大小，拖动橙色手柄或点蓝色数字选块数。切到正面，等拼块放好。让两条从同一条零线出发比长，或把蓝条接到橙条右边。',
 rule:'从尺上的 0 到 1 是一个整体。把它平均分成几份，分母就是几。取了几份，分子就是几。两种拼块大小不同时，按同一把尺数小格。拼合就把格数相加，比长就用多的格数减去少的。',
 limit:'每组的两种拼块都用同样长的整体。换搭配时，尺会自动缩放到能装下结果。同屏比较要先找各自的 0 和 1。橙条、蓝条按取块数显示，取零块记作 0。相差和合计会约分，超过一整条时先写出整条数。',
 source:['Illustrative Mathematics 四年级第 2 单元，分数条与超过 1 的分数','https://illustrativemathematics.org/wp-content/uploads/2023/10/Grade4-2-Unit-teacher-guide.pdf#page=31'],
 slots,presets:[
  {name:'超过一整条',values:[2,3,1,2,1]},
  {name:'刚好拼成一条',values:[1,1,4,4,1]},
  {name:'两种一半',values:[0,1,2,2,0]},
  {name:'同样多块',values:[1,3,2,3,0]},
  {name:'空台',values:[0,0,0,0,0]}
 ],solve,create
}

const left=-3.8,span=7.1,deck=-2.097,top=1.183,bottom=-.207
const blueStart=.671,pieceGap=.024
const knobX=n=>.58+.525*n,knobY=-.946
function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}
function ease(t,start,end){
 const u=T.MathUtils.clamp((t-start)/(end-start),0,1)
 return u*u*(3-2*u)
}
// Keys in one row have coplanar legends. Print them on a single clear
// overlay, leaving the key bodies to resolve individual clicks.
function legends(parts,row,keys,w,h,z){
 const first=keys[0][0].position,last=keys.at(-1)[0].position,width=last.x-first.x+w
 const print=parts.face(width,h,(ctx,W,H)=>{
  ctx.font='700 '+Math.floor(.81*H)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle'
  for(const [key,label,color] of keys){
   ctx.fillStyle=color
   ctx.fillText(label,(key.position.x-first.x+w/2)*W/width,H*.53,w*W/width*.98)
  }
 },[(first.x+last.x)/2,first.y,first.z+z],row,0,0,0,420)
 if(print)print.raycast=()=>{}
}
function batchKeys(row){
 batchRigidParts({root:row},row)
 const sources=[]
 row.traverse(o=>{if(o.userData.batchSource)sources.push(o)})
 // The studio picks layer 1 directly. A single-layer ray should still
 // resolve the exact key and value rather than the combined draw.
 row.raycast=(ray,hits)=>{
  if(!ray.layers.isEnabled(1))for(const key of sources)key.raycast(ray,hits)
 }
}
function makeFrame(parts,paint,values){
 const {group,soft,box,cyl,mat,marine,steel,rubber,text,pack}=parts
 const {navy,ink,gold}=paint,frame=group()
 named(soft([8.764,.503,1.777],navy,[0,deck-.2515,0],frame,.068),'底座')
 for(const x of [-3.9,3.9])for(const z of [-.592,.592])cyl('y',.143,.086,rubber,[x,deck-.546,z],frame)
 named(soft([8.634,4.614,.286],marine,[0,deck+2.307,-.267],frame,.091),'背框')
 named(soft([8.472,4.457,.124],ink,[0,.21,-.062],frame,.061),'磁板')
 // The thin magnetic panel is restrained by two rear stays. Their feet
 // bear on the rear lip of the base rather than hanging off its edge.
 const brace=new T.Shape([[0,0],[.302,0],[.302,.085],[.057,.782],[0,.782]].map(a=>new T.Vector2(...a)))
 for(const side of [-1,1]){
  const x=side*3.642
  box([.424,.048,.404],steel,[x,deck+.024,-.612],frame)
  const stay=parts.shape(brace,.118,marine,[x,deck+.048,-.41],frame,0)
  stay.rotation.y=Math.PI/2
  named(stay,'背撑'+side)
  box([.118,3.396,.057],marine,[x,deck+2.528,-.4385],frame)
  for(const s of [-1,1]){
   cyl('y',.039,.024,navy,[x+.138*s,deck+.06,-.679],frame,.039,6)
   cyl('z',.04,.017,steel,[x,.467+1.498*s,-.4755],frame,.04,6)
  }
 }
 for(const x of [-4.079,4.079])for(const y of [-1.866,2.263]){
  cyl('z',.068,.023,steel,[x,y,.0115],frame)
  cyl('z',.032,.009,navy,[x,y,.0275],frame,.032,6)
 }
 for(const x of [-3.779,3.779])cyl('y',.073,.022,steel,[x,deck+.011,.553],frame,.073,6)
 const tones=['#ffbf6d','#ffbf6d','#92ddff','#92ddff','#ffed97'],row=group(),titles=[]
 for(const [i,{name,options}] of slots.entries()){
  const key=control(named(group([(i-2)*1.703,deck-.2515,.8885],row),name),i)
  soft([1.613,.391,.071],marine,[0,0,.0355],key,.03)
  soft([1.549,.342,.022],ink,[0,0,.082],key,.011)
  const label=i===4?options[values[i]]:colors[Math.floor(i/2)]+' '+(i%2?options[values[i]]:'1/'+denominators[values[i]])
  titles.push([key,label,tones[i]])
 }
 legends(parts,row,titles,1.32,.253,.096)
 batchKeys(row)
 const teal=mat('#295473')
 for(const [i,name] of slots[4].options.entries()){
  const g=control(named(group([-3.324+1.22*i,2.017,0]),name),4,i)
  const selected=i===values[4]
  soft([1.117,.509,.142],selected?gold:teal,[0,0,.071],g,.054)
  text(name,.896,.306,[0,0,.148],g,selected?'#112e49':'#e8f6ff')
 }
 pack(frame)
}

function makeControls(parts,paint,values){
 const {group,box,mesh,soft,text,steel,marine,pack}=parts
 const {face,ink,navy}=paint
 const stops=counts.map(i=>new T.Vector3(knobX(i),knobY,.219))
 const buttonFace=new T.CylinderGeometry(.193,.202,.091,48)
 for(const [index,color] of colors.entries()){
  const slot=2*index,y=index?-1.654:-1.049
  const row=named(group([0,y,0]),color+'条控制区')
  const sizes=[],quantities=[]
  soft([7.949,.547,.091],navy,[0,0,.0455],row,.043)
  const key=control(named(group([-3.503,0,.091],row),color+'条选块'),slot)
  soft([.763,.418,.054],face[index],[0,0,.027],key,.026)
  text(color+'条',.637,.248,[0,0,.057],key,'#112e49')
  for(const [i,d] of denominators.entries()){
   const button=control(named(group([-2.73+.557*i,0,.091],row),color+'分母'+d),slot,i)
   const selected=i===values[slot]
   soft([.497,.397,.075],selected?face[index]:ink,[0,0,.0375],button,.031)
   sizes.push([button,'1/'+d,selected?'#102941':'#f0fcff'])
  }
  legends(parts,row,sizes,.383,.235,.078)
  box([.027,.352,.009],marine,[-.117,0,.0955],row)
  const title=control(named(group([.151,0,.091],row),color+'块数键'),slot+1)
  box([.315,.381,.026],navy,[0,0,.013],title)
  text('块',.242,.213,[0,0,.03],title)
  if(!index){
   named(box([3.467,.063,.062],steel,[knobX(3),knobY-y,.122],row),'取块轨')
   const knob=control(named(group(stops[values[1]].toArray()),'橙条手柄'),1)
   knob.userData.slide=true
   soft([.374,.221,.132],face[0],[0,0,0],knob,.042)
   for(const dx of [-.059,0,.059])box([.022,.114,.009],ink,[dx,0,.0705],knob)
  }
  for(const i of counts){
   const g=control(named(group([knobX(i),index?0:-.118,.091],row),color+'数量'+i),slot+1,i)
   const selected=i===values[slot+1]
   if(index)mesh(buttonFace,selected?face[1]:ink,[0,0,.0455],g).rotation.x=Math.PI/2
   else soft([.386,.21,.04],selected?face[0]:ink,[0,0,.02],g,.018)
   quantities.push([g,String(i),selected?'#102941':'#e7f9ff'])
  }
  legends(parts,row,quantities,.316,index?.257:.22,index?.096:.043)
  pack(row)
  batchKeys(row)
 }
 return stops
}

function makeRuler(parts,paint,data,cell){
 const {group,box,soft,cyl,text,basic,pack}=parts
 const {cells,orange,blue,range,join,total,gap}=data
 const {navy,gold,ice}=paint
 const topRow=group()
 soft([2.369,.508,.059],navy,[-.221,2.017,.0295],topRow,.028)
 text('1 整条 = '+cells+' 格',2.153,.268,[-.221,2.017,.064],topRow,'#fff4ba')
 const equation=join?orange+' + '+blue+' = '+total:Math.max(orange,blue)+' − '+Math.min(orange,blue)+' = '+gap
 soft([2.806,.508,.059],navy,[2.452,2.017,.0295],topRow,.028)
 text(equation+' 格',2.582,.283,[2.452,2.017,.064],topRow)
 const scale=named(group(),'共同单位尺')
 const thin=basic('#21435e'),strong=basic('#efc050')
 const y=.488
 named(soft([span+.452,.486,.043],navy,[left+span/2,y,.0295],scale,.02),'尺身')
 // One fine cell is the same physical length under either row. Keep
 // the long integer marks visible even when the shared grid is dense.
 const grid=group([0,0,0],scale)
 const medal=new T.CylinderGeometry(.142,.142,.021,48)
 // A continuous magnetic bed supports the landed blocks even between
 // divisions. The two short end clips hold the raised ruler to the bed.
 // Allow a full row to land before it slides to zero. Only the bed and
 // runners extend into the staging area, never the graduated ruler.
 const halfBed=left+span+blueStart+(counts.at(-1)-1)*pieceGap+.055
 named(box([2*halfBed,2.163,.006],paint.ink,[0,y,.003],scale),'磁条衬板')
 const lanes=[[bottom,'蓝条滑道'],[top,'橙条滑道']]
 for(const [center,name] of lanes){
  named(box([2*halfBed,.074,.002],thin,[0,center,.007],scale),name)
 }
 for(const x of [left-.181,left+span+.181]){
  box([.059,.385,.002],parts.steel,[x,y,.007],scale)
  for(const s of [-1,1])cyl('z',.026,.012,parts.steel,[x,y+s*.161,.057],grid,.026,6)
 }
 for(let i=0;i<=range*cells;i++){
  const whole=i%cells===0,x=left+i*cell
  // The running strips are flush with the grid. Split the ink at the
  // strips so a resting magnet touches even in the widest open cell.
  for(const [lo,hi] of [[y-1.0815,bottom-.037],[bottom+.037,top-.037],[top+.037,y+1.0815]]){
   box([whole?.027:.009,hi-lo,.002],whole?strong:thin,[x,(lo+hi)/2,.007],grid)
  }
  named(box([whole?.041:.013,whole?.463:.381,.01],whole?gold:ice,[x,y,.056],scale),'尺格'+i)
  if(whole){
   named(parts.mesh(medal,gold,[x,y,.0715],scale),'整数'+i/cells).rotation.x=Math.PI/2
   text(String(i/cells),.229,.228,[x,y,.09],scale,'#092743')
  }
 }
 pack(grid)
 // The named ticks still define each exact cell. Their instance matrices
 // never change during the run, so collect them just once on the ruler.
 batchRigidParts({root:scale},scale)
 const result=control(named(group(),'结果标线'),4)
 if(total){
  const a=left+cell*(join?0:Math.min(orange,blue)),b=left+cell*(join?total:Math.max(orange,blue))
  const height=join?1.611:.81
  const support=join?0:.008
  if(b>a)named(box([b-a,.025,.018],gold,[(a+b)/2,height,.021],result),'标线')
  for(const x of new Set([a,b])){
   const end=b>a?.012:.03
   named(cyl('z',.032,end-support,parts.steel,[x,height,(support+end)/2],result,.032,16),'标线支点')
   named(cyl('z',.046,.018,gold,[x,height,.039],result),x===a?'左标':'右标')
  }
 }
 return result
}
function create(values){
 const data=measure(values),{p,q,n,m,join,cells,orange,range,duration}=data
 const k=makeKit(),{root}=k,parts=workshop(k)
 const {group,box,soft,mat,basic,face}=parts
 const unit=span/range,cell=unit/cells
 const paint={
  navy:mat('#153957'),ink:mat('#0b253e'),gold:basic('#ffdc67'),ice:basic('#eafffc'),
  body:[mat('#df6a19'),mat('#1e67bb')],face:[basic('#ffad45'),basic('#70caff')]
 }
 makeFrame(parts,paint,values)
 const stops=makeControls(parts,paint,values),result=makeRuler(parts,paint,data,cell)
 function strip(index,count,d,y){
  if(!count)return null
  const width=unit/d
  const row=control(named(group([left,y,0]),colors[index]+'条'),2*index+1)
  const pieces=[]
  const surface=new RoundedBoxGeometry(width-.046,.542,.027,1,.013)
  const w=Math.min(.316,width-.075)
  let print
  for(let j=0;j<count;j++){
   const piece=named(group([width*(j+.5),0,0],row),colors[index]+'块'+(j+1))
   named(box([width-.057,.478,.012],paint.navy,[0,0,.006],piece),'磁性底片')
   named(soft([width,.608,.166],paint.body[index],[0,0,.095],piece,.037),'块体')
   parts.mesh(surface,paint.face[index],[0,0,.1915],piece)
   box([w,.022,.008],paint.ink,[0,0,.209],piece)
   // The two digits share a print across all pieces of this row. The
   // dark fraction stroke remains a physical rib on each block.
   if(print)piece.add(print.clone())
   else print=face(w,.47,(ctx,W,H)=>{
    ctx.font='700 '+Math.floor(H*.39)+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif'
    ctx.fillStyle='#092743';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText('1',W/2,H*.255,W*.98)
    ctx.fillText(String(d),W/2,H*.775,W*.98)
   },[0,0,.215],piece,0,0,0,420)
   pieces.push(piece)
  }
  // The five layers use one draw each for the whole row. They share the
  // same translation per block, including on a rewind during the drop.
  const display=count>1?control(group(),2*index+1):null
  const layers=display?pieces[0].children.map((part,i)=>{
   const copies=new T.InstancedMesh(part.geometry,part.material,count)
   copies.instanceMatrix.setUsage(T.DynamicDrawUsage)
   display.add(copies)
   for(const piece of pieces){
    const src=piece.children[i]
    src.layers.set(1);src.userData.batchSource=true
   }
   part.updateMatrix()
   return {copies,local:part.matrix}
  }):[]
  const translation=new T.Matrix4()
  let landed=false
  return (x,position,z,t)=>{
   row.position.set(x,position,.008+z)
   if(display)display.position.copy(row.position)
   const settled=t>=.125+.015*(count-1)
   if(landed&&settled)return
   landed=settled
   for(const [j,piece] of pieces.entries()){
    const drop=1-ease(t,.015*j,.125+.015*j)
    piece.position.set(width*(j+.5)+pieceGap*j*drop,0,.43*drop)
    piece.updateMatrix()
    for(const {copies,local} of layers)copies.setMatrixAt(j,translation.multiplyMatrices(piece.matrix,local))
   }
   for(const {copies} of layers){
    copies.instanceMatrix.needsUpdate=true
    copies.boundingBox=copies.boundingSphere=null
   }
  }
 }
 const a=strip(0,n,p,top),b=strip(1,m,q,bottom)
 function update(seconds){
  const t=duration?T.MathUtils.clamp(seconds/duration,0,1):0
  result.visible=t===1
  a?.(left+.438*(1-ease(t,.21,.5)),top,0,t)
  if(b){
   if(join){
    // Lift clear of the raised ruler. Cross to the upper lane only
    // after the two bars are separated along x, then close the joint.
    const gap=.079*(1-ease(t,.874,1))
    const dx=T.MathUtils.lerp(blueStart,orange*cell+gap,ease(t,.5,.704))
    const y=T.MathUtils.lerp(bottom,top,ease(t,.71,.87))
    const z=.233*(ease(t,.57,.704)-ease(t,.874,1))
    b(left+dx,y,z,t)
   }else b(left+blueStart*(1-ease(t,.5,1)),bottom,0,t)
  }
 }
 update(0)
 return {root,duration,update,stops}
}
