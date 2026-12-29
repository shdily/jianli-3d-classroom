import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {makeKit} from '../primitives.js'
import {named,range,workshop} from '../instrument-parts.js'

const slots=[
 {name:'列数',options:range(6,i=>i+1+' 列')},
 {name:'排数',options:range(5,i=>i+1+' 排')},
 {name:'层数',options:range(6,i=>i+' 层')},
 {name:'堆法',options:['铺满','缺角','缺边','凹坑','竖井','台阶']},
 {name:'棱长',options:range(3,i=>i+1+' 厘米')}
]
const presets=[
 {name:'逐层入库',values:[3,2,3,0,0]},
 {name:'少一角',values:[3,2,3,1,0]},
 {name:'中间竖井',values:[4,4,4,4,0]},
 {name:'五级台阶',values:[4,2,5,5,0]},
 {name:'空台',values:[0,0,0,0,0]}
]

// Coordinates are counted from the back left. A height map guarantees
// support under every block, including while assembling an incomplete layer.
function layout([column,row,levels,mode,size]){
 const cols=column+1,rows=row+1,edge=size+1
 const mx=Math.floor(cols/2),mz=Math.floor(rows/2)
 function height(x,z){
  if(!levels)return 0
  if(mode===5)return Math.min(x+1,levels)
  if(mode===4&&x===mx&&z===mz)return 0
  if(mode===3&&x===mx&&z===mz||
     mode===2&&x===mx&&z===row||
     mode===1&&x===column&&z===row)return levels-1
  return levels
 }
 const cells=[],totals=range(5,()=>0)
 let pairs=0
 for(let y=0;y<levels;y++)for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
  if(y>=height(x,z))continue
  // Count only the three neighbours already in place.
  if(y)pairs++
  if(z&&height(x,z-1)>y)pairs++
  if(x&&height(x-1,z)>y)pairs++
  totals[y]++
  cells.push([x,z,y])
 }
 const count=cells.length,faces=6*count-2*pairs
 return {cells,cols,rows,levels,mode,edge,totals,count,pairs,faces,volume:count*edge**3,area:faces*edge**2}
}

function solve(values){
 const {cols,rows,levels,mode,edge,totals,count,pairs,faces,volume,area}=layout(values)
 const readings=[['方块数',count+' 块'],['体积',volume+' cm³'],['外表面积',area+' cm²'],['贴合处',pairs+' 对']]
 const tally=totals.slice(0,levels).join(' + ')
 const headline=count?'堆好后有 '+count+' 块，外面有 '+faces+' 个小正方形':'台上没有方块'
 const detail=!levels?'拖动黄色手柄增加层数，观察第一排怎样铺好。':
  !count?'这组只有一列一排，留空后没有方块了。换成铺满，或多选几列再试。':
  (mode?(levels===1?'这一层有 '+count+' 块。':'从下往上数，'+tally+' = '+count+' 块。'):
   '每层 '+cols+' × '+rows+' = '+cols*rows+' 块，共 '+levels+' 层。')+
  '每块占 '+edge**3+' 立方厘米。贴住的 '+pairs+' 对面藏起了 '+2*pairs+' 个小正方形，外面每个小正方形有 '+edge**2+' 平方厘米。'
 return {readings,headline,detail,count,volume,area,pairs}
}
export const lab={
 title:'立方块仓库',
 intro:'点底座选列数、排数和棱长，拖动黄色手柄定层数，再点右侧的堆法。方块从后排开始，每排从左往右放。试试少放一块，外表面积会怎样变。',
 rule:'每层用一种颜色，右屏的同色横条填满表示这一层没有缺块。方块总数乘一块的体积，就是整堆的体积。每块原有六个面，每贴合一对就藏起两个面。剩下的面数乘一个面的面积，就是外表面积。底面和凹坑、竖井的内壁也算。',
 limit:'右屏显示已落稳的块数，实验读数按堆完计算。缺角、缺边、凹坑各少放顶层的右前角、前排中间、正中一块。竖井空出正中整柱。遇到双数取偏右、偏前的一格。台阶从左边一层起，每列升一层，达到所选层数后铺平。棱长以标注为准，圆角只为分清方块。',
 source:['剑桥大学 NRICH · Take Ten，取走单位立方块后怎样数外表面','https://nrich.maths.org/problems/take-ten'],
 slots,presets,solve,create
}

function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

const dockX=-1.82,panelX=2.59,floor=-1.49,bed=floor+.08
const hues=['#3478ee','#0dbda0','#ffc434','#fc7047','#9c73ee']
const screenHues=['#6bb5ff','#41edc6','#ffda53','#ff9270','#c19aff']
const blocksPerSecond=5

function makeDock(parts,paint,values){
 const {group,soft,cyl,box,text,marine,rubber,steel,pack}=parts
 const {navy,ink,gold}=paint
 const base=named(group(),'仓库底座')
 const key=(slot,x,z,width)=>{
  const {name,options}=slots[slot]
  const g=control(named(group([x,floor-.245,z],base),name),slot)
  soft([width,.394,.054],marine,[0,0,.027],g,.024)
  soft([width-.056,.334,.02],ink,[0,0,.064],g,.009)
  box([.042,.174,.012],slot===2?gold:steel,[-width/2+.109,0,.08],g)
  text(name+' '+options[values[slot]],width-.293,.268,[.051,0,.079],g,slot===2?'#ffdd68':'#e1f7ff')
 }
 for(const [name,x,w,d] of [['货台',dockX,4.98,4.02],['操作台',2.45,3.56,1.66]]){
  named(soft([w,.49,d],navy,[x,floor-.245,0],base,.067),name)
  for(const dx of [-1,1])for(const dz of [-1,1]){
   const foot=group([x+dx*(w/2-.315),floor-.49,dz*(d/2-.256)],base)
   cyl('y',.152,.033,steel,[0,-.0165,0],foot)
   cyl('y',.132,.074,rubber,[0,-.07,0],foot)
  }
 }
 // Bridge the two rounded bases below their common edge. Leave the
 // rubber feet, rather than the fasteners, as the lowest points.
 for(const side of [-1,1]){
  const joint=named(group([.67,floor-.49,side*.267],base),'台底连接件'+side)
  box([1.112,.048,.175],steel,[0,-.024,0],joint)
  for(const s of [-1,1])cyl('y',.052,.023,navy,[s*.414,-.0595,0],joint,.052,6)
  pack(joint)
 }
 for(const [j,slot] of [0,1,4].entries())key(slot,dockX+1.58*(j-1),2.01,1.507)
 key(2,1.586,.83,1.634)
 key(3,3.3,.83,1.634)
 named(soft([4.858,.064,3.913],marine,[dockX,floor+.032,0],base,.025),'货台包边')
 named(soft([4.72,.016,3.8],ink,[dockX,floor+.072,0],base,.007),'定位底板')
 for(const side of [-1,1])for(let i=0;i<9;i++){
  const lamp=box([.053,.006,.239],i%2?marine:gold,[dockX+side*2.299,bed+.003,(i-4)*.391],base)
  lamp.rotation.y=.224*side
 }
 pack(base)
}

// A single print is mapped to all six faces. Bevels and the printed
// perimeter distinguish neighbours without opening gaps between cells.
function facePrint(){
 const n=128,data=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=Math.abs((i+.5)/n-.5),y=Math.abs((j+.5)/n-.5)
  const d=Math.hypot(Math.max(0,x-.325),Math.max(0,y-.325))
  const pin=Math.hypot(x-.332,y-.332)
  const tint=d>.139?222:d>.11?188:d>.082?255:pin<.019?199:243
  const offset=(j*n+i)*4
  data[offset]=data[offset+1]=data[offset+2]=tint
  data[offset+3]=255
 }
 const map=new T.DataTexture(data,n,n)
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4
 map.needsUpdate=true
 return map
}

function makeStack(parts,paint,plan){
 const {group,mesh,mat,basic}=parts
 const {cols,rows,levels,cells,mode}=plan
 const pitch=Math.min(1.03,4.41/cols,3.63/rows,3.55/Math.max(levels,1))
 const position=([x,z,y])=>[dockX+(x-(cols-1)/2)*pitch,bed+(y+.5)*pitch,(z-(rows-1)/2)*pitch]
 const print=cells.length?facePrint():null,coats=[]
 const tile=mat('#426884',1,.22,.41),mark=basic('#86b6cb')
 const bays=control(named(group(),'方格底板'),0)
 // Each locating cross is a single surface with no seams or overlapping
 // centres. Hide it for the moving block as well as the landed block.
 const d=pitch*.1675,r=.014
 const outline=new T.Shape([[-r,-d],[r,-d],[r,-r],[d,-r],[d,r],[r,r],[r,d],[-r,d],
  [-r,r],[-d,r],[-d,-r],[-r,-r]].map(a=>new T.Vector2(...a)))
 const cross=new T.ExtrudeGeometry(outline,{depth:.002,bevelEnabled:false}).rotateX(-Math.PI/2)
 const pad=new RoundedBoxGeometry(pitch*.96,.024,pitch*.96,1,.011)
 const grid=Array.from({length:cols*rows},(_,i)=>{
  const x=i%cols,z=Math.floor(i/cols),p=position([x,z,0])
  const bay=control(named(group([p[0],bed,p[2]],bays),'货位'+(i+1)),1,z)
  mesh(pad,tile,[0,.012,0],bay)
  const gap=mode===4&&x===Math.floor(cols/2)&&z===Math.floor(rows/2)
  const guide=group([0,.024,0],bay)
  const color=gap?paint.gold:mark
  guide.rotation.y=gap?Math.PI/4:0
  mesh(cross,color,[0,0,0],guide)
  return guide
 })
 const stack=named(group([0,.024,0]),'入库队列')
 // Keep a shared solid and the same printed faces. Narrow packed bays
 // need fewer subdivisions across the small rounded edges.
 const cube=cells.length?new RoundedBoxGeometry(pitch,pitch,pitch,pitch<.8?1:2,.067*pitch):null
 const blocks=cells.map((cell,i)=>{
  const [x,z,y]=cell
  if(!coats[y]){
   const m=coats[y]=mat(hues[y],1,.09,.34)
   m.map=print
   m.emissive.set(hues[y]);m.emissiveIntensity=.105
  }
  const p=position(cell)
  const node=control(named(mesh(cube,coats[y],p,stack),'方块'+(i+1)),3)
  node.userData.cell=cell
  return {node,base:p[1],guide:y===0?grid[z*cols+x]:null}
 })
 return (placed,phase)=>{
  const u=Math.max(0,(phase-.15)/.85)
  for(const [i,{node,base,guide}] of blocks.entries()){
   const falling=i===placed&&u>0
   node.visible=i<placed||falling
   node.position.y=base+(falling?.57*(1-u*u):0)
   if(guide)guide.visible=i>=placed&&!falling
  }
 }
}

function makeMeter(parts,paint,panel,plan){
 const {group,box,soft,basic,text}=parts
 const meter=control(named(group([0,1.68,.018],panel),'已放'),2)
 soft([2.94,1.22,.058],paint.ink,[0,0,.029],meter,.026)
 text('已放',.66,.245,[-1,.4,.063],meter,'#bbd9f2')
 text('共 '+plan.count+' 块',1.14,.23,[-.79,-.4,.063],meter,'#fff2bf')
 const glow=basic('#b4ffef'),dim=basic('#27415a')
 const digits=range(3,i=>{
  const digit=named(group([-1.219+i*.413,.015,.058],meter),'计数位'+i)
  return [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].map(([x,y])=>
   box(x?[.05,.167,.012]:[.206,.046,.012],glow,[.139*x,.226*y,.006],digit))
 })
 const layers=plan.totals.map((total,i)=>{
  const band=control(named(group([.689,(i-2)*.231,.058],meter),'层条'+(i+1)),2,i+1)
  const color=basic(screenHues[i])
  band.userData.total=total
  text(String(i+1),.151,.225,[-.788,0,.006],band,screenHues[i])
  box([1.29,.132,.017],dim,[0,0,.0085],band)
  const fill=named(box([1,.122,.008],color,[0,0,.021],band),'已入库')
  return {band,fill,total}
 })
 const masks=[63,6,91,79,102,109,125,7,127,111]
 return count=>{
  if(meter.userData.count===count)return
  meter.userData.count=count
  const value=String(count).padStart(3,' ')
  for(const [i,bars] of digits.entries()){
   const mask=masks[value[i]]||0
   bars.forEach((bar,j)=>bar.material=mask&(1<<j)?glow:dim)
  }
  let rest=count
  for(const {band,fill,total} of layers){
   const n=band.userData.count=Math.min(rest,total)
   rest-=n
   fill.visible=n>0
   fill.scale.x=1.29*n/(plan.cols*plan.rows)
   fill.position.x=(fill.scale.x-1.29)/2
  }
 }
}

function makePanel(parts,paint,values,plan){
 const {group,box,cyl,soft,steel,marine,chrome,text,pack}=parts
 const {navy,ink,gold}=paint
 const panel=named(group([panelX,0,0]),'入库面板')
 // Both rear feet need a flat seat before the plinth starts rounding off.
 named(soft([3.165,.102,1.245],marine,[0,floor+.051,0],panel,.04),'面板支座')
 named(soft([3.204,3.837,.37],navy,[0,.5305,-.263],panel,.069),'面板背壳')
 named(soft([3.109,3.744,.096],marine,[0,.53,-.03],panel,.044),'面板前框')
 // Reinforcing rails, a louvred rear panel and two feet seated on the
 // existing plinth. None of these change the front control hit targets.
 const back=named(group([0,0,-.448],panel),'面板后支承')
 for(const side of [-1,1]){
  const x=side*1.308
  box([.109,3.582,.05],marine,[x,.403,-.025],back)
  box([.284,.127,.073],steel,[x,-1.3245,-.0865],back)
  for(const y of [-1.058,1.994])cyl('z',.037,.016,chrome,[x,y,-.058],back,.037,6)
 }
 box([1.593,.928,.029],ink,[0,1.38,-.0145],back)
 for(let j=-3;j<=3;j++)box([1.394,.036,.027],marine,[0,1.38+.112*j,-.0425],back)
 pack(back)
 const display=makeMeter(parts,paint,panel,plan)
 const rail=control(named(group([0,.597,.018],panel),'层数调节'),2)
 soft([2.943,.901,.056],navy,[0,-.077,.028],rail,.026)
 // Extrude the rail cross section along X. Its head retains the slide,
 // while the narrower web still sits on the original control plate.
 function profile(points,width,m,parent,centerZ=0){
  const section=new T.Shape(points.map(([y,z])=>new T.Vector2(centerZ-z,y)))
  const part=parts.shape(section,width,m,[0,0,centerZ],parent,0)
  part.rotation.y=Math.PI/2
  return part
 }
 named(profile([[-.021,.056],[.021,.056],[.021,.094],[.042,.094],
  [.042,.128],[-.042,.128],[-.042,.094],[-.021,.094]],2.691,steel,rail,.092),'层数导轨')
 for(const s of [-1,1]){
  box([.089,.084,.072],steel,[s*1.39,0,.092],rail)
  named(box([.067,.181,.025],chrome,[s*1.401,0,.1405],rail),'轨端挡块'+s)
 }
 const x=i=>(i-2.5)*.47
 for(const [i,option] of slots[2].options.entries()){
  const tick=control(named(group([x(i),-.34,.056],rail),'层数档'+i),2,i)
  soft([.426,.287,.039],i===values[2]?gold:ink,[0,0,.0195],tick,.016)
  text(option,.39,.22,[0,0,.044],tick,i===values[2]?'#112c42':'#d7edff')
 }
 const handle=control(named(group([x(values[2]),0,.225],rail),'层数手柄'),2)
 handle.userData.slide=true
 soft([.369,.348,.194],gold,[0,0,0],handle,.05)
 for(const dx of [-.075,0,.075])box([.024,.169,.009],ink,[dx,0,.1015],handle)
 // Both jaws land on the flat rear face of the handle. The upper jaw
 // carries its weight, the lower one has .005 running clearance.
 const shoe=named(group([handle.position.x,0,0],rail),'手柄滑座')
 const upper=named(profile([[.026,.068],[.093,.068],[.106,.092],[.106,.128],
  [.042,.128],[.042,.089],[.026,.089]],.226,chrome,shoe),'上滑爪')
 const lower=named(upper.clone(),'下滑爪')
 lower.rotation.set(0,Math.PI/2,Math.PI,'ZYX')
 lower.position.y=-.005
 shoe.add(lower)
 rail.updateWorldMatrix(true,false)
 const stops=slots[2].options.map((_,i)=>new T.Vector3(x(i),0,.225).applyMatrix4(rail.matrixWorld))
 for(const [i,name] of slots[3].options.entries()){
  const button=control(named(group([.972*(i%3-1),-.343-.582*Math.floor(i/3),.018],panel),name),3,i)
  const active=i===values[3]
  soft([.901,.503,.096],active?gold:navy,[0,0,.048],button,.045)
  text(name,.589,.272,[.062,0,.1],button,active?'#112c42':'#edf9ff')
  cyl('z',.045,.012,active?ink:chrome,[-.313,0,.102],button,.045,16)
 }
 pack(panel)
 return {stops,display}
}

// Keep the original blocks, bays and controls as the picking layer. Their
// parents are fixed; only a falling block changes height. A backwards seek
// can also reveal a locating cross anywhere in a partially filled grid.
function warehouseCopies(root){
 root.updateMatrixWorld(true)
 const groups=new Map(),moves=[],digits=[]
 root.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.material.transparent||o.name&&!o.userData.cell)return
  const key=o.geometry.uuid+o.material.uuid
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(o)
 })
 for(const nodes of groups.values()){
  if(nodes.length<2)continue
  const first=nodes[0],number=first.parent.name.startsWith('计数位')
  const material=number?new T.MeshBasicMaterial():first.material
  const batch=new T.InstancedMesh(first.geometry,material,nodes.length)
  batch.name=number?'数码段阵列':first.userData.cell?'入库方块阵列':'仓库固定件阵列'
  batch.userData.helper=true
  batch.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const o of nodes)if(o.visible&&o.parent.visible)o.raycast(ray,hits)
  }
  for(const [i,o] of nodes.entries()){
   o.layers.set(1);o.userData.batchSource=true
   batch.setMatrixAt(i,o.matrixWorld)
  }
  root.add(batch)
  if(number)digits.push(()=>{
   nodes.forEach((o,i)=>batch.setColorAt(i,o.material.color))
   batch.instanceColor.needsUpdate=true
  })
  if(!first.userData.cell&&first.geometry.type!=='ExtrudeGeometry')continue
  if(!first.userData.cell)batch.name='定位标记阵列'
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const rows=nodes.map(o=>({o,m:o.matrixWorld.clone(),dy:o.matrixWorld.elements[13]-o.position.y}))
  const active=[],heights=[]
  moves.push(()=>{
   let n=0,changed=false
   for(const {o,m,dy} of rows)if(o.visible&&o.parent.visible){
    const i=n++
    if(active[i]===o&&heights[i]===o.position.y)continue
    active[i]=o;heights[i]=o.position.y
    m.elements[13]=dy+o.position.y
    batch.setMatrixAt(i,m);changed=true
   }
   if(!changed&&batch.count===n)return
   batch.count=n;batch.visible=n>0
   if(changed)batch.instanceMatrix.needsUpdate=true
   batch.boundingBox=batch.boundingSphere=null
  })
 }
 let shown=-1
 return count=>{
  for(const move of moves)move()
  if(shown!==count)for(const light of digits)light()
  shown=count
 }
}

function create(values){
 const k=makeKit(),parts=workshop(k),plan=layout(values)
 const paint={navy:k.mat('#17354f',1,.29,.32),ink:k.basic('#10263e'),gold:k.basic('#ffca3d')}
 makeDock(parts,paint,values)
 const stack=makeStack(parts,paint,plan)
 const {display,stops}=makePanel(parts,paint,values,plan)
 const sync=warehouseCopies(k.root)
 const duration=plan.count/blocksPerSecond
 function update(seconds){
  const t=T.MathUtils.clamp(seconds*blocksPerSecond,0,plan.count)
  const placed=Math.floor(t+1e-9)
  stack(placed,t-placed)
  display(placed)
  sync(placed)
 }
 update(0)
 return {root:k.root,stops,update,duration}
}
