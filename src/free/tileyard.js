import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit} from '../primitives.js'
import {named,range,workshop} from '../instrument-parts.js'

const sizes=[1,2,3,5]
const slots=[
 {name:'户型',options:['空台','整铺','缺角','凹口','内院','回廊','十字','长条']},
 {name:'列数',options:range(6,i=>i+3+' 列')},
 {name:'排数',options:range(4,i=>i+3+' 排')},
 {name:'砖边长',options:sizes.map(n=>n+' 分米')},
 {name:'围法',options:['不围','只围外圈','内外都围']}
]
const presets=[
 {name:'方形花台',values:[1,2,2,1,2]},
 {name:'环形回廊',values:[5,2,2,1,2]},
 {name:'让出一角',values:[2,3,1,2,1]},
 {name:'门前凹口',values:[3,3,1,2,1]},
  {name:'长条花台',values:[7,5,0,1,1]},
 {name:'空台',values:[0,0,0,0,0]}
]

// Each tile contributes a clockwise outline in plan view. Shared edges
// cancel in opposite pairs. The remaining loops run opposite ways around
// the outside and around a courtyard, even for a concave outer boundary.
function layout([shape,col,row,size,mode]){
 const width=col+3,depth=row+3,side=sizes[size]
 const middle=Math.floor(width/2),centre=Math.floor(depth/2)
 function covers(x,z){
  switch(shape){
   case 1:return true
   case 2:return x!==width-1||z!==depth-1
   case 3:return x!==middle||z!==depth-1
   case 4:return x!==middle||z!==centre
   case 5:return x===0||x===width-1||z===0||z===depth-1
   case 6:return x===middle||z===centre
   case 7:return z===centre
   default:return false
  }
 }
 const tiles=[],edges=new Map()
 for(let z=0;z<depth;z++)for(let x=0;x<width;x++)if(covers(x,z)){
  tiles.push([x,z])
  const corners=[[x,z],[x+1,z],[x+1,z+1],[x,z+1]]
  for(let i=0;i<4;i++){
   const a=corners[i],b=corners[(i+1)%4]
   if(!edges.delete([b,a].join()))edges.set([a,b].join(),[a,b])
  }
 }
 const links=new Map([...edges.values()].map(edge=>[edge[0].join(),edge]))
 const outside=[],inside=[]
 while(links.size){
  const loop=[]
  let current=links.values().next().value,twiceArea=0
  while(current){
   loop.push(current)
   const [[x,z],[u,v]]=current
   twiceArea+=x*v-z*u
   links.delete(current[0].join())
   current=links.get(current[1].join())
  }
  const boundary=twiceArea>0?outside:inside
  boundary.push(...loop)
 }
 const count=tiles.length,area=count*side*side,outer=outside.length*side,inner=inside.length*side
 const length=mode===0?0:mode===1?outer:outer+inner
 return {width,depth,side,mode,tiles,outside,inside,count,area,outer,inner,length}
}

function solve(values){
 const {side,mode,count,area,outer,inner,length}=layout(values)
 const readings=[['地砖',count+' 块'],['铺面面积',area+' dm²'],['外圈长度',outer+' dm'],['内圈长度',inner+' dm'],['围栏用料',length+' dm']]
 const headline=count?'铺 '+count+' 块方砖，用 '+length+' 分米围栏':'先选一种花台户型'
 const detail=count?'每块砖有 '+side*side+' 平方分米，铺面共 '+area+' 平方分米。外圈有 '+outer/side+' 段，'+
  (inner?'内圈还有 '+inner/side+' 段。':'没有封闭的内圈。')+
  (mode===0?'这次只铺砖，不装围栏。':(mode===1?'只围外圈':'内外都围')+'，共用 '+length/side+' 段，每段 '+side+' 分米。'):
  '试试先把方格铺满，再换成回廊。留出中间的空地后，要多围哪一圈？'
 return {headline,detail,readings,count,area,outer,inner,length}
}

export const lab={
 title:'地砖与围边',
 intro:'选户型，拖动金色手柄改列数。看方砖从后往前逐排铺好，再沿砖边架起围栏。切到俯视，找找青绿色外圈和金黄色内圈。',
 rule:'一块方砖的面积等于边长乘边长。只数有砖的格子，乘一块砖的面积。两块砖贴在一起的边不用围。沿外面能走到的凹口仍算外圈，被地砖围在中间的空地才有内圈。',
 limit:'列和排按底板的格子数。缺角空出右前角，凹口空出前排中间，内院空出中央一格。回廊只铺最外一圈，十字只铺中排和中列，长条只铺中排。双数取偏右、偏前的中格。1 dm 是 1 分米，按标注算，忽略砖缝和接头损耗。读数按完工计算。',
 source:['剑桥大学 NRICH · Area and Perimeter，用方格比较面积和周长','https://nrich.maths.org/problems/area-and-perimeter'],
 slots,presets,solve,create
}

const deck=-.285,front=2.135,garden=-1.48,consoleX=2.534
const tileTime=.19,postTime=.36,railTime=.16

function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

function makeBase(p,paint,values){
 const {group,box,soft,cyl,bolt,text,steel,chrome,rubber,marine,pack}=p
 const {navy,ink,amber,trim,moss}=paint
 const stand=named(group(),'拼装台')
 // Stack the washer, head and head insert from the mounting face, including
 // when the fitting is turned onto the side of the bench.
 function fasten(...args){
  const fitting=bolt(...args)
  let offset=0
  for(const piece of fitting.children){
   const height=piece.geometry.parameters.height
   piece.position.z=offset+height/2
   offset+=height
  }
 }
 named(soft([8.06,.58,front*2],navy,[0,deck-.29,0],stand,.071),'底座')
 for(const dx of [-1,1])for(const dz of [-1,1]){
  const x=3.647*dx,z=dz*1.796
  cyl('y',.163,.057,steel,[x,deck-.6085,z],stand)
  cyl('y',.153,.082,rubber,[x,deck-.678,z],stand)
 }
 for(const side of [-1,1]){
  for(let i=-5;i<=5;i++)box([.018,.265,.072],marine,[4.039*side,deck-.3,.173*i],stand)
  for(const end of [-1,1]){
   const lug=group([side*4.03,deck-.294,end*1.77],stand)
   lug.rotation.y=side*Math.PI/2
   fasten([0,0,0],lug,.066)
  }
 }
 named(soft([4.972,.078,4.126],trim,[garden,deck+.039,0],stand,.037),'黄铜托边')
 named(soft([4.878,.05,4.026],moss,[garden,deck+.103,0],stand,.022),'花台底板')
 for(const dx of [-1,1])for(const dz of [-1,1])fasten([garden+dx*2.337,deck+.128,dz*1.914],stand,.041,'y')
 pack(stand)

 const key=(i,x,w)=>{
  const {name,options}=slots[i]
  const node=control(named(group([x,deck-.289,front]),name),i)
  soft([w,.424,.045],marine,[0,0,.0225],node,.021)
  soft([w-.054,.369,.019],ink,[0,0,.0545],node,.009)
  text(i===1?'列数':options[values[i]],w-.117,.235,[0,0,.069],node,i===1?'#ffda7b':'#effeff')
 }
 key(1,-3.599,.645)
 key(0,.846,.778)
 key(2,1.644,.749)
 key(3,2.481,.841)
 key(4,3.44,.995)
 const rail=control(named(group([0,deck-.142,front]),'列数调节'),1)
 const X=i=>-2.957+.615*i
 named(box([3.485,.056,.047],steel,[(X(0)+X(5))/2,0,.0235],rail),'列数导轨')
 for(const [i,option] of slots[1].options.entries()){
  const tick=control(named(group([X(i),-.29,.113],rail),'列数档'+i),1,i)
  soft([.555,.211,.113],i===values[1]?marine:ink,[0,0,-.0565],tick,.019)
  text(option,.451,.205,[0,0,.004],tick,i===values[1]?'#ffd567':'#deefff')
  box([.029,.08,.017],i===values[1]?amber:chrome,[0,.154,-.1045],tick)
 }
 const handle=control(named(group([X(values[1]),0,.137],rail),'slider-tileyard-columns'),1)
 handle.userData.slide=true
 soft([.401,.218,.18],amber,[0,0,0],handle,.035)
 for(const x of [-.071,0,.071]){
  box([.021,.131,.007],ink,[x,0,.0935],handle)
  box([.021,.007,.102],ink,[x,.1125,0],handle)
 }
 rail.updateWorldMatrix(true,false)
 return slots[1].options.map((_,i)=>new T.Vector3(X(i),0,.137).applyMatrix4(rail.matrixWorld))
}

// The three top-mounted banks remain clear of the faceplate in plan view.
function makeKeys(p,paint,values){
 const {group,soft,text,marine}=p
 const {navy,ink,amber}=paint
 const buttons=named(group([consoleX,deck,1.253]),'尺寸选择台')
 soft([2.87,.064,1.604],marine,[0,.032,0],buttons,.029)
 for(const [j,slot] of [2,3,4].entries()){
  const {name,options}=slots[slot],z=(j-1)*.485
  const row=control(named(group([0,.064,z],buttons),name+'按键'),slot)
  text(['排数','分米','围法'][j],.516,.222,[-1.076,.005,0],row,'#effbff',-Math.PI/2)
  for(const [i,option] of options.entries()){
   const stride=2.16/options.length,active=values[slot]===i
   const tile=control(named(group([-.8+stride*(i+.5),0,0],row),name+'键'+i),slot,i)
   soft([stride-.033,.068,.43],navy,[0,.034,0],tile,.031)
   soft([stride-.068,.032,.386],active?amber:ink,[0,.084,0],tile,.015)
   text(slot===4?['不围','外圈','内外'][i]:option.split(' ')[0],stride-.098,.236,[0,.104,0],tile,active?'#17354d':'#edf9ff',-Math.PI/2)
  }
 }
}

function counter(p,paint,panel,x,name,unit,color){
 const {group,box,soft,text,basic}=p
 const meter=named(group([x,1.979,0],panel),name)
 soft([1.261,.858,.055],paint.ink,[0,0,.0275],meter,.024)
 text(name+'（'+unit+'）',1.102,.21,[0,.266,.06],meter,color)
 const lit=basic(color),dim=basic('#28455b')
 const masks=[63,6,91,79,102,109,125,7,127,111]
 const digits=range(2,i=>{
  const groupOfBars=named(group([i?.222:-.222,-.119,.055],meter),name+'数位'+i)
  return [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].map(([x,y])=>
   box(x?[.048,.141,.01]:[.185,.042,.01],dim,[x*.127,y*.196,.005],groupOfBars))
 })
 // One illuminated batch per readout. Only the segment colours change.
 const lights=named(new T.InstancedMesh(new T.BoxGeometry(),basic('#ffffff'),14),name+'数码段阵列')
 meter.add(lights)
 for(const [i,bar] of digits.flat().entries()){
  const {width,height,depth}=bar.geometry.parameters
  const pos=bar.position.clone().add(bar.parent.position)
  lights.setMatrixAt(i,new T.Matrix4().makeScale(width,height,depth).setPosition(pos))
  bar.visible=false
 }
 return n=>{
  if(meter.userData.count===n)return
  meter.userData.count=n
  const value=String(n).padStart(2,' ')
  for(const [i,bars] of digits.entries()){
   const mask=masks[value[i]]||0
   bars.forEach((bar,j)=>{
    bar.material=mask&(1<<j)?lit:dim
    lights.setColorAt(7*i+j,bar.material.color)
   })
  }
  lights.instanceColor.needsUpdate=true
 }
}

function makeConsole(p,paint,values){
 const {group,box,soft,chrome,marine,pack,text,cyl}=p
 const {ink,navy,amber}=paint
 const panel=control(named(group([consoleX,deck,0]),'户型面板'),0)
 named(soft([2.84,.102,.984],marine,[0,.051,-.165],panel,.046),'面板支座')
 named(soft([2.841,2.437,.39],navy,[0,1.3205,-.276],panel,.057),'面板背壳')
 named(soft([2.748,2.343,.081],marine,[0,1.32,-.0405],panel,.037),'面板前框')
 for(let j=-5;j<=5;j++)box([.098,.407,.009],ink,[j*.15,1.71,-.4755],panel)
 for(const x of [-1.235,1.235])for(const y of [.329,2.312])cyl('z',.053,.021,chrome,[x,y,-.4815],panel,.053,6)
 const paved=counter(p,paint,panel,-.66,'已铺','块','#ffd47c')
 const fenced=counter(p,paint,panel,.66,'已围','段','#67ffde')
 const bright=p.basic('#8fe4cd')
 // Stamp a small plan on each shape key using the same occupancy rules as
 // the actual tiles. The empty setting is an outline of the unused board.
 for(const [i,name] of slots[0].options.entries()){
  const key=control(named(group([i%2?.66:-.66,1.356-Math.floor(i/2)*.322,0],panel),'户型键'+i),0,i)
  const active=values[0]===i
  soft([1.269,.296,.071],active?amber:navy,[0,0,.0355],key,.032)
  text(name,.68,.235,[.121,0,.075],key,active?'#142e41':'#ecf9fa')
  const icon=group([-.409,0,.071],key)
  const tint=active?ink:bright
  if(i)for(const [x,z] of layout([i,0,0,0,0]).tiles)box([.057,.057,.006],tint,[(x-1)*.067,(1-z)*.067,.003],icon)
  else for(const s of [-1,1]){
   box([.192,.014,.006],tint,[0,s*.09,.003],icon)
   box([.014,.166,.006],tint,[s*.089,0,.003],icon)
  }
  pack(icon)
 }
 pack(panel)
 return (tiles,rails)=>{paved(tiles);fenced(rails)}
}

// A square ceramic print with a glazed border and an eight-point rosette.
// Sharing one texture across the tiles keeps the scene usable without a DOM.
function glaze(){
 const n=128,bytes=new Uint8Array(4*n*n)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=Math.abs((i+.5)/n-.5),y=Math.abs((j+.5)/n-.5)
  const r=Math.hypot(x,y),edge=Math.max(x,y)
  const corner=Math.abs(.421-x)+Math.abs(.421-y)
  const star=Math.min(edge,(x+y)*Math.SQRT1_2)
  const color=r<.036?0xffcf69:star<.096?0x437c79:star<.121?0xdf9458:
   corner<.049?0x427676:edge>.461?0xe39455:edge>.44?0xffebba:edge>.426?0xbf6537:0xffd9a4
  const offset=4*(j*n+i)
  bytes[offset]=color>>16;bytes[offset+1]=(color>>8)&255
  bytes[offset+2]=color&255;bytes[offset+3]=255
 }
 const map=new T.DataTexture(bytes,n,n)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4;map.needsUpdate=true
 return map
}

// Square post with a plinth and a small step below the lantern. Keep
// the full width at each rail shoulder, including on a concave corner.
function postSection(profile,center){
 const points=profile.map(([y,width])=>new T.Vector2(width*Math.SQRT1_2,y-center))
 const turned=new T.LatheGeometry(points,4,Math.PI/4)
 const geometry=turned.toNonIndexed()
 geometry.computeVertexNormals()
 turned.dispose()
 return geometry
}

function makeGarden(p,paint,data){
 const {group,soft,box,mat,basic,cyl,mesh,text}=p
 const {width,depth,mode,outside,inside,tiles}=data
 const pitch=Math.min(1.036,4.492/width,3.57/depth)
 const yard=named(group([garden,deck+.128,0]),'铺砖网格')
 yard.userData.pitch=pitch
 // Keep the named anchors for placement and timing. Render each component
 // of a repeated rigid assembly once, with the original materials and UVs.
 // Only height and visibility can change after an anchor is created.
 const batches=[]
 function repeat(name,anchors,build,shown=o=>o.visible){
  if(!anchors.length)return
  const pattern=new T.Group()
  build(pattern)
  const parts=control(named(group(undefined,yard),name+'阵列'),anchors[0].userData.slot)
  const layers=pattern.children.map(o=>{
   o.updateMatrix()
   const copies=new T.InstancedMesh(o.geometry,o.material,anchors.length)
   copies.instanceMatrix.setUsage(T.DynamicDrawUsage)
   parts.add(copies)
   return {copies,local:o.matrix}
  })
  const active=[],heights=[],matrix=new T.Matrix4()
  batches.push(()=>{
   let count=0,changed=false
   for(const node of anchors)if(shown(node)){
    const i=count++
    if(active[i]===node&&heights[i]===node.position.y)continue
    active[i]=node
    heights[i]=node.position.y
    node.updateMatrix()
    for(const {copies,local} of layers)copies.setMatrixAt(i,matrix.multiplyMatrices(node.matrix,local))
    changed=true
   }
   parts.visible=count>0
   for(const {copies} of layers){
    if(!changed&&copies.count===count)continue
    copies.count=count
    if(changed)copies.instanceMatrix.needsUpdate=true
    // A rewind or a newly falling part can also change raycast bounds.
    copies.boundingBox=copies.boundingSphere=null
   }
  })
 }
 const X=x=>(x-width/2)*pitch,Z=z=>(z-depth/2)*pitch
 const bed=mat('#387061',1,.04,.64),seed=basic('#80be96')
 const soil=.033,thick=.155*pitch,level=soil+thick+.004
 const beds=range(width*depth,i=>{
  const x=i%width,z=Math.floor(i/width)
  return control(named(group([X(x+.5),0,Z(z+.5)],yard),'格位'+i),0)
 })
 repeat('格位',beds,o=>mesh(new RoundedBoxGeometry(pitch*.962,soil,pitch*.962,1,.015),bed,[0,soil/2,0],o))
 repeat('空格点',beds,o=>cyl('y',pitch*.053,.003,seed,[0,soil+.0015,0],o,pitch*.053,16),
  pad=>!pad.userData.covered)
 for(let i=0;i<width;i++){
  const mark=control(named(group([X(i+.5),0,1.908],yard),'列标'+(i+1)),1)
  box([.028,.013,.091],paint.trim,[0,.0065,-.075],mark)
  text(String(i+1),.165,.135,[0,.011,.049],mark,'#f5ffed',-Math.PI/2)
 }
 for(let j=0;j<depth;j++){
  const mark=control(named(group([-2.364,0,Z(j+.5)],yard),'排标'+(j+1)),2)
  box([.058,.013,.027],paint.trim,[.087,.0065,0],mark)
  text(String(j+1),.105,.143,[-.004,.011,0],mark,'#f5ffed',-Math.PI/2)
 }
 const ceramic=mat('#c57140',1,.12,.36)
 const slabs=tiles.map(([x,z],i)=>{
  const tile=control(named(group([X(x+.5),soil,Z(z+.5)],yard),'地砖'+(i+1)),3)
  tile.userData.cell=[x,z]
  return tile
 })
 repeat('地砖',slabs,o=>{
  const glazeCoat=mat('#ffffff',1,.04,.43)
  glazeCoat.map=glaze()
  soft([pitch*.979,thick,pitch*.979],ceramic,[0,thick/2,0],o,.027*pitch)
  // Give the raised glaze a real edge. Its underside rests on the clay
  // and its top seats the post feet at the original finished elevation.
  mesh(new T.BoxGeometry(.924*pitch,.004,.924*pitch).translate(0,-.002,0),glazeCoat,[0,thick+.004,0],o)
 })

 const pillars=[],rails=[]
 let shaft,cap,pickets,foot
 if(mode&&outside.length){
  // The post centre sits over the grout joint, not the glazed face.
  // Give it a cross-shaped tenon. Its .016-wide webs fit the .021 joint
  // even at inside corners, and the common post transform seats it on
  // the base only when the post has finished descending.
  const a=.049,b=.008
  const cross=new T.Shape([[-b,-a],[b,-a],[b,-b],[a,-b],[a,b],[b,b],
   [b,a],[-b,a],[-b,b],[-a,b],[-a,-b],[-b,-b]].map(([x,z])=>new T.Vector2(x,z)))
  foot=new T.ExtrudeGeometry(cross,{depth:level/pitch,bevelEnabled:false}).rotateX(Math.PI/2)
  shaft=postSection([[0,0],[0,.103],[.022,.103],[.028,.096],[.035,.103],
   [.068,.103],[.075,.083],[.104,.083],[.111,.103],[.222,.103],[.222,0]],.111)
  cap=postSection([[.222,0],[.222,.103],[.236,.103],[.25,.083],[.257,.042],[.257,0]],.2395)
  // Join both horizontal rails with vertical pickets in the same batch.
  // The lower rail ends at .0655 and the upper rail starts at .1125.
  const shapes=[new T.BoxGeometry(.897,.087,.058)]
  for(const x of [-.316,0,.316])shapes.push(new T.BoxGeometry(.041,.047,.039).translate(x,-.067,0))
  pickets=mergeGeometries(shapes)
  for(const part of shapes)part.dispose()
 }
 // Each post belongs to the outgoing edge of a closed loop. The free
 // span is one tile minus two half-posts, including at re-entrant corners.
 function border(edges,inner){
  const tint=inner?paint.gold:paint.jade,lamp=inner?paint.amber:paint.mint
  const label=inner?'内圈':'外圈'
  const start=rails.length
  for(const [j,edge] of edges.entries()){
   const [[x,z],[u,v]]=edge
   const post=control(named(group([X(x),level,Z(z)],yard),label+'柱'+(j+1)),4)
   post.userData.corner=[x,z]
   post.scale.setScalar(pitch)
   pillars.push(post)
   const span=control(named(group([X((x+u)/2),level,Z((z+v)/2)],yard),label+'栏'+(j+1)),4)
   span.userData.edge=edge
   span.scale.setScalar(pitch)
   span.rotation.y=x===u?Math.PI/2:0
   rails.push(span)
  }
  repeat(label+'柱',pillars.slice(start),o=>{
   mesh(shaft,tint,[0,.111,0],o)
   mesh(cap,lamp,[0,.2395,0],o)
  })
  repeat(label+'柱脚',pillars.slice(start),o=>mesh(foot,tint,[0,0,0],o))
  repeat(label+'栏',rails.slice(start),o=>{
   mesh(pickets,tint,[0,.156,0],o)
   box([.897,.017,.058],lamp,[0,.208,0],o)
   box([.897,.029,.047],tint,[0,.051,0],o)
  })
 }
 if(mode)border(outside,false)
 if(mode===2)border(inside,true)
 const endTiles=slabs.length*tileTime
 const startRails=endTiles+(rails.length?postTime:0)
 const duration=startRails+rails.length*railTime
 // At exact step boundaries a division can leave a tiny positive residue.
 // Snap to the endpoint before toggling visibility or counting landed pieces.
 const clamp=n=>n<1e-9?0:n>1-1e-9?1:n
 function lower(node,y,u,h){
  node.visible=u>0
  node.position.y=y+h*(1-u*u)
 }
 function advance(t,show){
  const paved=T.MathUtils.clamp(t/tileTime,0,slabs.length)
  const placed=T.MathUtils.clamp((t-startRails)/railTime,0,rails.length)
  for(const [i,tile] of slabs.entries()){
   const fraction=clamp(paved-i)
   lower(tile,soil,fraction,.59)
   const [x,z]=tile.userData.cell
   beds[z*width+x].userData.covered=fraction>0
  }
  const postPhase=clamp((t-endTiles)/postTime)
  for(const post of pillars)lower(post,level,postPhase,.291)
  for(const [i,span] of rails.entries())lower(span,level,clamp(placed-i),.316)
  for(const sync of batches)sync()
  show(Math.floor(paved+1e-9),Math.floor(placed+1e-9))
 }
 return {duration,advance}
}

// Static key shells and scales have different dimensions but share finishes.
// Keep the picking layer intact so a key still selects its own slot/value.
function packControls(k){
 const groups=new Map()
 k.root.updateMatrixWorld(true)
 k.root.traverseVisible(o=>{
  if(!o.isMesh||o.name||o.isInstancedMesh||o.material.transparent||o.material.map)return
  if(!groups.has(o.material))groups.set(o.material,[])
  groups.get(o.material).push(o)
 })
 for(const [material,nodes] of groups){
  if(nodes.length<2)continue
  const geometries=nodes.map(o=>{
   const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
   if(!g.index)g.setIndex(range(g.attributes.position.count,i=>i))
   o.layers.set(1);o.userData.batchSource=true
   return g
  })
  const fixed=named(k.mesh(mergeGeometries(geometries),material),'拼装台固定件')
  fixed.userData.helper=true
  fixed.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const o of nodes)o.raycast(ray,hits)
  }
  for(const g of geometries)g.dispose()
 }
}

function create(values){
 const k=makeKit(),p=workshop(k),data=layout(values)
 const paint={
  navy:p.mat('#18374f',1,.34,.28),ink:p.basic('#0d2942'),trim:p.mat('#e5af67',1,.52,.29),
  moss:p.mat('#1b4e45',1,.11,.61),amber:p.basic('#ffc950'),mint:p.basic('#59ffd4'),
  gold:p.mat('#fba817',1,.34,.24),jade:p.mat('#00b09a',1,.17,.28)
 }
 const stops=makeBase(p,paint,values)
 makeKeys(p,paint,values)
 const show=makeConsole(p,paint,values)
 const {duration,advance}=makeGarden(p,paint,data)
 packControls(k)
 const update=t=>advance(T.MathUtils.clamp(t,0,duration),show)
 update(0)
 return {root:k.root,update,duration,stops}
}
