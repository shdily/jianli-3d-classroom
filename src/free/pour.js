import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'
import {named,workshop} from '../instrument-parts.js'

// The rectangular vessels are 10 cm across. Only the depth or the height
// of the spillway changes. All water choices fit in the smallest vessel.
const cups=[
 {name:'标准杯',depth:5,height:10},
 {name:'宽底杯',depth:6,height:10},
 {name:'高杯',depth:5,height:12}
]
const amounts=[0,200,250,300,340,350,400,420,440,450,460,480,500]
// Each layer is a solid rectangular prism 4 cm deep, listed bottom up.
const pieces=[
 {name:'不挂',layers:[]},
 {name:'薄砖',layers:[[4,1.25]]},
 {name:'方砖',layers:[[4,2.5]]},
 {name:'台阶',layers:[[4,1.875],[2,1.25]]},
 {name:'厚砖',layers:[[4,3.125]]}
]
const capacity=({depth,height})=>10*depth*height
const ml=n=>n+' mL'
const ticks=[10,20,50]
const slots=[
 {name:'量杯',options:cups.map(c=>c.name+' · '+ml(capacity(c)))},
 {name:'起始水量',options:amounts.map(ml)},
 ...['左','右'].map(s=>({name:s+'边样块',options:pieces.map(o=>o.name)})),
 {name:'放入顺序',options:['一起放','先放左边','先放右边']},
 {name:'每小格',options:ticks.map(ml)}
]
const height=piece=>piece.layers.reduce((h,[,dy])=>h+dy,0)
function displaced(piece,wet=Infinity){
 let volume=0
 for(const [width,dy] of piece.layers){
  volume+=4*width*Math.max(0,Math.min(wet,dy))
  wet-=dy
 }
 return volume
}
function plan([v,a,left,right,order,scale]){
 const cup=cups[v],area=10*cup.depth,cap=capacity(cup),water=amounts[a]
 const both=left&&right&&order,objects=[pieces[left],pieces[right]]
 const volume=objects.reduce((s,p)=>s+displaced(p),0)
 const final=Math.min(cap,water+(water?volume:0))
 return {cup,area,cap,water,objects,volume,final,spill:Math.max(0,water+volume-cap),
  step:ticks[scale],first:both?order-1:-1}
}
function solve(values){
 const {area,cap,water,objects,volume,final,spill,step,first}=plan(values)
 const rise=final-water,h=Math.round(final/area*100)/100
 const readings=[['量杯读数',ml(final)],['刻度增加',ml(rise)],['接水杯',ml(spill)],['水面高度',water?h+' cm':'—']]
 const show=(headline,detail)=>({headline,detail,readings})
 if(!water)return show('量杯里没有水',volume?'样块下方留着空隙。先加水，让水面盖过样块，再试着量它占了多少空间。':'选一个起始水量，再挂上样块。接水杯用来收集从右侧流出的水。')
 const note=final%step?'最后的水线落在两条刻度之间，可以换成每小格 10 mL 再核对。':''
 if(!volume)return show('先记住水线的位置','每小格 '+ml(step)+'。'+(cap===water?'水面刚好到达溢水口。':'离溢水口还差 '+ml(cap-water)+'。')+note)
 const mid=first<0?'':(first?'右':'左')+'边先浸没时，量杯读到 '+ml(Math.min(cap,water+displaced(objects[first])))+'。'
 const why=spill?'刻度增加 '+ml(rise)+'，再加上接到的 '+ml(spill)+'，合起来才是排开的水量。':
  '从 '+ml(water)+' 读到 '+ml(final)+'，相差 '+ml(rise)+'。'+(final===cap?'正好到达溢水口。':'水都留在量杯里。')
 return show('完全浸没，排水 '+ml(volume),mid+why+note)
}
export const lab={
 title:'量杯与排水',
 intro:'把台阶形的样块慢慢放进水里。水线升了几格？如果量杯已经装满，去哪里找它排开的水？',
 rule:'黄标记下起始水位，蓝标跟着水面走。左尺读毫升，右尺读厘米，下方显示停稳后的结果。样块完全浸没时，刻度增加的毫升数加上接水杯里的毫升数，就等于样块的立方厘米数。1 mL 等于 1 cm³。',
 limit:'三种直壁量杯每升高 1 cm，标准杯和高杯多装 50 mL，宽底杯多装 60 mL。容量算到溢水口。样块不吸水、不溶解，细线排水和水花忽略不计。水面按平面画，模型高度读数最多保留两位小数。实际读水量要平视凹液面的最低处。',
 source:['香港教育局 · 小学数学 6M2 体积（二）','https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/ma/curr/EN_KS2_tc.pdf#page=46'],
 slots,
 presets:[
  {name:'量台阶',values:[0,3,3,0,0,0]},
  {name:'先后入水',values:[0,8,4,1,1,0]},
  {name:'满杯排水',values:[0,12,2,4,0,1]},
  {name:'换宽底杯',values:[1,3,3,1,0,0]},
  {name:'空台',values:[0,0,0,0,0,0]}
 ],
 solve,create
}

const cm=.278,floor=-1.72,main=-1.3,catcher=2.24,catchFloor=-1.26
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const travel=4,delay=4.75,transit=.66
function motion({objects,water,volume,area,cap,first}){
 const duration=water&&volume?travel+(first<0?0:delay):0
 const stroke=Math.max(...objects.map(height))
 // Prescribe the immersion depth and solve for the free surface. Lower
 // the two bottoms at the same speed when both enter together.
 function frame(t){
  const phase=objects.map((_,i)=>clamp((t-(first<0||i===first?0:delay))/travel))
  const depth=objects.map((p,i)=>(first<0?stroke:height(p))*ease((phase[i]-.22)/.45))
  const total=water?water+objects.reduce((s,p,i)=>s+displaced(p,depth[i]),0):0
  const level=Math.min(total,cap)/area
  const bottom=phase.map((p,i)=>{
   if(!duration)return .2
   if(p<.22)return T.MathUtils.lerp(11.3,level,ease(p/.22))
   return T.MathUtils.lerp(level-depth[i],.2,ease((p-.67)/.33))
  })
  return {bottom,level,out:Math.max(0,total-cap)}
 }
 return {duration,frame}
}

function create(values){
 const state=plan(values),{cup,water,objects,step,cap,area,spill}=state
 const {frame,duration}=motion(state)
 const k=makeKit(),{root}=k
 root.scale.setScalar(.926)
 const {group,box,soft,mat,basic,cyl,mesh,bolt,pack,text,ring,steel,rubber,marine}=workshop(k)
 const both=[-1,1],navy=mat('#173557',1,.32,.32),teal=mat('#0d8190'),ink=basic('#11324d')
 const glass=mat('#9ad7ed',.068,.21,.16),edge=mat('#67cad3',.58,.24,.19)
 const amber=basic('#ffb52f'),aqua=basic('#00cbff'),cream=basic('#f6ffff')
 const colors=['#ff982a','#f05548']
 const mark=(o,i)=>{o.userData.slot=i;return o}
 const part=(name,p,i,parent=root)=>mark(named(group(p,parent),name),i)
 const W=10*cm,D=cup.depth*cm,H=cup.height*cm,lip=floor+H
 const base=group()
 soft([7.54,.492,3.16],navy,[0,-2.026,0],base,.09)
 soft([7.46,.06,3.08],marine,[0,-1.75,0],base,.025)
 for(const s of both)for(const t of both){
  cyl('y',.194,.104,rubber,[s*3.33,-2.324,t*1.22],base)
  bolt([s*3.52,-1.718,t*1.29],base,.051,'y')
 }
 // The raised collector and the main cup each have a solid, level floor.
 soft([2.22,.39,1.55],navy,[2.45,-1.525,0],base,.064)
 soft([2.14,.07,1.526],teal,[2.45,-1.295,0],base,.024)
 text('接水杯   mL',1.45,.245,[2.45,-1.52,.781],base)
 const captions=[cup.name,ml(water),...objects.map(p=>p.name),slots[4].options[values[4]],ml(step)+'/格']
 const active=[cream,aqua,...colors,cream,amber]
 for(const [i,label] of captions.entries()){
  const key=part(slots[i].name,[(i-2.5)*1.198,-2.012,1.58],i)
  soft([1.126,.404,.068],rubber,[0,0,.034],key,.03)
  soft([.88,.028,.012],active[i],[0,.136,.074],key,.005)
  text(label,.977,.244,[0,-.03,.075],key)
 }

 // Leave a real opening above the spillway. All other edges have a
 // retaining lip, so the only route out leads into the small cup.
 // Pack also the rounded trim and the matching transparent panels of
 // each stationary assembly. The glass still has separate front/back passes.
 function packFrame(parent){
  pack(parent)
  const sets=new Map()
  for(const node of parent.children){
   if(!node.isMesh||node.material.map||node.geometry.index&&!node.material.transparent)continue
   if(!sets.has(node.material))sets.set(node.material,[])
   sets.get(node.material).push(node)
  }
  for(const [paint,nodes] of sets){
   if(nodes.length<2)continue
   const parts=nodes.map(o=>{
    o.updateMatrix()
    return o.geometry.clone().applyMatrix4(o.matrix)
   })
   mesh(mergeGeometries(parts),paint,[0,0,0],parent)
   nodes.forEach(o=>o.removeFromParent())
   parts.forEach(g=>g.dispose())
  }
 }
 const gap=.237,wall=.038,collar=.069,offset=.05,ruleDepth=offset+collar+.029
 function vessel(x,y,width,depth,h,drain){
  const g=named(group([x,y,0]),drain?'量杯内腔':'接水内腔')
  const rim=h+.17,trim=.056,sideDepth=depth+2*wall
  for(const s of both){
   const z=s*(depth/2+wall/2)
   box([width,rim-2*trim,wall],glass,[0,rim/2,z],g)
   // The collars clear the wet corner on the diagonal. Their front
   // tangents are the mounting planes for the volume and height rules.
   for(const t of both){
    const u=t*(width/2+offset),v=s*(depth/2+offset)
    cyl('y',.046,rim-.18,edge,[u,rim/2,v],g)
    for(const end of [.045,rim-.045])cyl('y',collar,.09,teal,[u,end,v],g)
   }
   const cut=drain&&s>0,sideH=cut?h:rim-trim,u=s*(width/2+wall/2)
   box([wall,sideH-trim,sideDepth],glass,[u,(sideH+trim)/2,0],g)
   for(const end of [.028,rim-.028]){
    soft([width,trim,wall],teal,[0,end,z],g,.01)
    if(!cut||end===.028)soft([wall,trim,sideDepth],teal,[u,end,0],g,.01)
   }
   if(cut)for(const t of both){
    const d=sideDepth/2-gap,v=t*(gap+d/2)
    box([wall,.17-trim,d],glass,[u,h+(.17-trim)/2,v],g)
    soft([wall,trim,d],teal,[u,rim-.028,v],g,.01)
   }
  }
  packFrame(g)
 }
 vessel(main,floor,W,D,H,true)
 vessel(catcher,catchFloor,5*cm,4*cm,6*cm,false)
 const spout=part('导流槽',[main+W/2+wall,lip,0],0)
 const exit=2.054,length=exit-spout.position.x
 soft([length,.065,2*gap],steel,[length/2,-.0325,0],spout,.01)
 for(const s of both){
  box([length,.17,.035],edge,[length/2,.085,s*(gap+.0175)],spout)
  soft([length,.046,.054],teal,[length/2,.147,s*(gap+.0175)],spout,.014)
  // Carry the channel from the deck. The forward brace passes over
  // the catcher's rim, even with the lowest spillway.
  const u=1.04-spout.position.x,z=s*.18,foot=floor-lip
  cyl('y',.078,.11,teal,[u,foot+.055,z],spout,.061,18)
  cyl('y',.044,-foot-.222,steel,[u,(foot-.002)/2,z],spout,.044,16)
  k.rod([u,-.406,z],[u-.585,-.094,z],.029,steel,spout)
  k.rod([u,-.406,z],[u+.737,-.094,z],.029,steel,spout)
  box([1.447,.047,.089],navy,[u+.076,-.0885,z],spout)
 }
 packFrame(spout)
 // A vertical metric rule and a volumetric scale share a single zero.
 // Tick centres are tied to exact volumes, including the spillway mark.
 function ruler(name,index,x,y,z,sign,max,division,major,unit,w,tag){
  const g=part(name,[x,y,z],index)
  soft([w,max*unit+.222,.058],navy,[sign*w/2,max*unit/2+.111,0],g,.024)
  const bars=named(group(undefined,g),'刻线')
  const marks=[[],[]]
  for(let n=division;n<=max;n+=division){
   const big=n%major===0,len=w*(big?.32:.166)
   const tick=box([len,big?.023:.013,.007],big?cream:steel,[sign*len/2,n*unit,.033],bars)
   marks[+big].push(tick)
   if(big)text(String(n),w*.63,.195,[sign*w*.666,n*unit,.04],g)
  }
  // Retain the calibrated ticks on the picking layer. Each length
  // needs just one fixed instance buffer, independent of the scale.
  for(const ticks of marks){
   if(!ticks.length)continue
   const batch=new T.InstancedMesh(ticks[0].geometry,ticks[0].material,ticks.length)
   ticks.forEach((tick,i)=>{
    tick.layers.set(1)
    tick.updateMatrix()
    batch.setMatrixAt(i,tick.matrix)
   })
   batch.raycast=()=>{}
   g.add(named(batch,'刻线阵列'))
  }
  if(tag)text(tag,w*.78,.15,[sign*w*.585,max*unit+.147,.04],g,'#7de8fa')
  return g
 }
 const left=main-W/2,z=D/2+ruleDepth
 ruler('毫升尺',5,left,floor,z,-1,cap,step,100,cm/area,.617,'mL')
 ruler('高度尺',0,main+W/2,floor,z,1,cup.height,1,2,cm,.411,'cm')
 ruler('溢水尺',0,catcher+2.5*cm,catchFloor,2*cm+ruleDepth,1,120,10,20,cm/20,.536)
 const before=part('初始标记',[left,floor+water*cm/area,z+.05],1)
 before.visible=!!water
 for(let j=0;j<7;j++)box([.09,.022,.012],amber,[.06+j*.168,0,0],before)
 pack(before)
 const pointer=part('读数标记',[left,floor,z+.08],1)
 pointer.visible=!!water
 box([.57,.036,.016],aqua,[.118,0,0],pointer)
 cyl('z',.054,.025,aqua,[.391,0,.017],pointer)
 const overflow=part('接水标记',[catcher+2.5*cm,catchFloor,2*cm+ruleDepth+.053],0)
 box([.42,.031,.016],aqua,[-.092,0,0],overflow)

 // Gantry supported behind the vessel, with two independently driven drums.
 const beam=part('升降架',[main,2.48,0],4)
 const postX=1.633,footHeight=.211,armWidth=.214
 const postBase=floor-beam.position.y+footHeight,postTop=-armWidth/2
 const station=2.5*cm,caseHalf=.572/2,seat=.054,span=postX-armWidth/2
 // The rail terminates on both sides of each housing. The narrow end of
 // each ferrule seats entirely on the flat between the rounded edges.
 const ferrule=new T.BoxGeometry(seat,.214,.30),vertices=ferrule.attributes.position
 for(let j=0;j<vertices.count;j++)if(vertices.getX(j)<0){
  vertices.setY(j,Math.sign(vertices.getY(j))*.070)
  vertices.setZ(j,Math.sign(vertices.getZ(j))*.135)
 }
 ferrule.computeVertexNormals()
 const outer=station+caseHalf+seat
 // Identical left/right members share the same fixed picking parent.
 function pair(name,size,material,x,y,z,radius){
  const parts=new T.InstancedMesh(new RoundedBoxGeometry(...size,2,radius),material,2)
  both.forEach((side,i)=>parts.setMatrixAt(i,new T.Matrix4().makeTranslation(side*x,y,z)))
  beam.add(named(parts,name))
 }
 pair('立柱',[.148,postTop-postBase,.169],steel,postX,(postBase+postTop)/2,-1.176,.032)
 pair('柱脚',[.324,footHeight,.397],navy,postX,postBase-footHeight/2,-1.176,.042)
 pair('顶臂',[armWidth,armWidth,1.44],marine,postX,0,-.565,.038)
 pair('横梁外段',[span-outer,.202,.284],navy,(span+outer)/2,0,0,.051)
 named(soft([2*(station-caseHalf-seat),.202,.284],navy,[0,0,0],beam,.051),'横梁中段')
 for(const side of both){
  bolt([side*postX,.108,-1.176],beam,.062,'y')
  for(const sign of both){
   const end=mesh(ferrule,steel,[side*station+sign*(caseHalf+seat/2),0,0],beam)
   if(sign<0)end.rotation.y=Math.PI
  }
 }
 pack(beam)
 const bodies=objects.map((p,i)=>{
  const x=(i-.5)*5*cm,side=i?'右':'左',finish=mat(colors[i],1,.09,.36)
  const drum=part(side+'绕线轮',[x,0,0],2+i,beam)
  named(soft([2*caseHalf,.238,.375],teal,[0,0,0],drum,.047),'轮壳')
  cyl('z',.156,.062,steel,[0,0,.2185],drum)
  cyl('z',.132,.02,navy,[0,0,.26],drum)
  const dial=named(group([0,0,.27],drum),'卷线指针')
  box([.026,.103,.01],finish,[0,.055,.005],dial)
  ring('z',.109,.011,finish,[0,0,.01],dial)
  // A common axis drives the marker at the front and the return end
  // of the drum at the back. The housing itself stays still.
  cyl('z',.153,.031,steel,[0,0,-.203],drum,.153,28)
  cyl('z',.114,.018,navy,[0,0,-.4975],dial,.114,28)
  box([.027,.097,.006],finish,[0,.055,-.5095],dial)
  cyl('z',.043,.018,steel,[0,0,-.2455],drum,.043,6)
  if(!p.layers.length)return null
  const body=part(side+'样块',[main+x,0,0],i+2)
  const cord=named(cyl('y',.011,1,ink,[main+x,0,0],root,.011,10),side+'吊线')
  mark(cord,i+2)
  const eye=new T.LatheGeometry([[.012,-.026],[.044,-.026],[.063,0],[.012,0],[.012,-.026]]
   .map(([x,y])=>new T.Vector2(x,y)),20)
  mesh(eye,steel,[0,-.119,0],drum)
  pack(drum)
  let y=0
  for(const [w,h] of p.layers){
   const slab=named(box([w*cm,h*cm,4*cm],finish,[0,(y+h/2)*cm,0],body),'实体')
   const top=2*cm+.001
   for(const s of both)box([.039,.75*h*cm,.001],cream,[s*(w*cm*.5-.066),0,top],slab)
   if(!y)text(side,.34,.258,[0,0,top],slab,'#44291e')
   y+=h
  }
  return {body,cord,dial,tip:y*cm}
 })
 packFrame(base)

 // The liquid is rendered only at its boundary. Retract the surface on
 // either side of each solid while the waterline intersects that layer.
 function liquid(name,x,y,w,d,mainCup){
  const g=named(group([x,y,0]),name),walls=group(undefined,g)
  const sides=basic('#0579d9',.45),top=mat('#25d5fd',.52,.08,.21)
  // Each patch is a single flat sheet, with no back layer to sort.
  sides.forceSinglePass=top.forceSinglePass=true
  if(typeof document!=='undefined'){
   sides.map=texture(4,192,(ctx,W,H)=>{
    const grad=ctx.createLinearGradient(0,0,0,H)
    grad.addColorStop(0,'#ffffffce')
    grad.addColorStop(.08,'#f4ffff7d')
    grad.addColorStop(.8,'#75cdffc1')
    grad.addColorStop(1,'#3baafc')
    ctx.fillStyle=grad;ctx.fillRect(0,0,W,H)
   })
  }
  const surface=named(group(undefined,g),'水面')
  const shine=basic('#91faff')
  function patch(width,depth,u,z){
   const plane=mesh(new T.PlaneGeometry(width,depth),top,[u,0,z],surface)
   plane.rotation.x=-Math.PI/2
   plane.renderOrder=2
   return plane
  }
  const strips=[]
  for(const s of both){
   const rear=mesh(new T.PlaneGeometry(w,1),sides,[0,.5,s*d/2],walls)
   if(s<0)mark(rear,mainCup?1:0)
   mesh(new T.PlaneGeometry(d,1),sides,[s*w/2,.5,0],walls).rotation.y=Math.PI/2
   const line=box([w,.017,.012],shine,[0,0,s*(d/2-.006)],surface)
   line.renderOrder=3
   if(mainCup){
    patch(w,(d-4*cm)/2,0,s*(d+4*cm)/4)
    strips.push(both.map(()=>patch(1,4*cm,0,0)))
   }
  }
  if(!mainCup)patch(w,d,0,0)
  pack(surface)
  return (level,bottom)=>{
   g.visible=level>0
   walls.scale.y=surface.position.y=level*cm
   for(const [i,pair] of strips.entries()){
    let wet=level-bottom[i],width=0
    for(const [w,h] of objects[i].layers){
     if(wet>0&&wet<=h){width=w;break}
     wet-=h
    }
    pair.forEach((tile,j)=>{
     tile.scale.x=(5-width)*cm/2
     tile.position.x=((i-.5)*5+both[j]*(5+width)/4)*cm
    })
   }
  }
 }
 const fill=liquid('量杯水体',main,floor,W,D,true)
 const collect=liquid('溢出水体',catcher,catchFloor,5*cm,4*cm,false)

 // A 1 mL tracer leaves when the centre of its portion crosses the lip.
 // Give the collector the same transit delay, including for two bursts.
 const drops=[],blue=basic('#018cf8'),bead=new T.SphereGeometry(.046,12,8)
 const stream=spill?new T.InstancedMesh(bead,blue,spill):null
 if(stream){
  stream.instanceMatrix.setUsage(T.DynamicDrawUsage)
  stream.frustumCulled=false
  stream.raycast=()=>{}
  root.add(named(stream,'溢水滴阵列'))
 }
 for(let i=0;i<spill;i++){
  let lo=0,hi=duration
  for(let k=0;k<19;k++){
   const t=(lo+hi)/2
   if(frame(t).out<i+.5)lo=t
   else hi=t
  }
  const dot=named(mesh(bead,blue,[0,0,0]),'水滴')
  dot.layers.set(1)
  drops.push({dot,start:hi,z:((i%3)-1)*.094})
 }
 function update(t){
  const {level,bottom}=frame(t),caught=frame(t-transit).out
  fill(level,bottom)
  collect(caught/20)
  pointer.position.y=floor+level*cm
  overflow.visible=caught>0
  overflow.position.y=catchFloor+caught*cm/20
  bodies.forEach((part,i)=>{
   if(!part)return
   const {body,cord,dial,tip}=part
   body.position.y=floor+bottom[i]*cm
   const head=body.position.y+tip,anchor=beam.position.y-.119
   cord.position.y=(head+anchor)/2
   cord.scale.y=anchor-head
   dial.rotation.z=-(11.3-bottom[i])*cm/.109
  })
  if(!stream)return
  stream.count=0
  for(const {dot,start,z} of drops){
   const p=(t-start)/transit
   dot.visible=p>=0&&p<1
   if(!dot.visible)continue
   const q=clamp((p-.52)/.48)
   dot.position.set(T.MathUtils.lerp(spout.position.x,exit+.05,Math.min(1,p/.52))+.325*q,
    T.MathUtils.lerp(lip+.054,overflow.position.y+.046,q*q),z)
   dot.scale.setScalar(Math.min(1,p*28,(1-p)*28))
   dot.updateMatrix()
   stream.setMatrixAt(stream.count++,dot.matrix)
  }
  stream.visible=stream.count>0
  stream.instanceMatrix.needsUpdate=stream.visible
 }
 update(0)
 return {root,duration,update}
}
