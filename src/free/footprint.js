import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'
import {named,rad,workshop} from '../instrument-parts.js'

const blocks=[null,[12,8,5],[16,10,5],[20,10,5],[20,12,8]]
const loads=[0,.4,.8,1.2,1.6,2,2.4],limits=[5,15,40,80],gravity=[10,5,1.6]
const slots=[
 {name:'方块尺寸',options:blocks.map(d=>d?d.join('×')+' cm':'未装方块')},
 {name:'朝下的面',options:['长×宽','长×高','宽×高']},
 {name:'接触方式',options:['整面','双条脚 · 各宽 1 cm','四小脚 · 各 1×1 cm','四大脚 · 各 2×2 cm']},
 {name:'附加质量',options:loads.map(n=>n+' kg')},
 {name:'基底压强限值',options:limits.map(n=>n+' kPa')},
 {name:'重力系数',options:gravity.map(n=>n+' N/kg')}
]
const fmt=n=>String(Math.round(n*1000)/1000)

// Dimensions in cm, mass in kg. One N per square centimetre is 10 kPa.
export function measure([b,o,c,w,l,g]){
 const load=loads[w],limit=limits[l],gravityFactor=gravity[g]
 const state={load,limit,gravity:gravityFactor,contact:c,duration:b?8:0}
 if(!b)return state
 const [L,W,H]=blocks[b]
 const [width,depth,height]=[[L,W,H],[L,H,W],[W,H,L]][o]
 const mass=L*W*H/1000,total=mass+load,force=total*gravityFactor
 const area=[width*depth,2*depth,4,16][c]
 const pressure=10*force/area,capacity=limit*area/10,margin=capacity-force
 return {...state,width,depth,height,mass,total,force,area,pressure,capacity,margin}
}
function solve(values){
 const {duration,contact,width,depth,mass,total,area,force,pressure,capacity,margin}=measure(values)
 const labels=['压力','接触面积','平均压强','承重余量']
 const data=duration?[fmt(force)+' N',area+' cm²',fmt(pressure)+' kPa',fmt(margin)+' N']:[]
 const readings=labels.map((name,i)=>[name,data[i]??'—'])
 if(!duration)return {headline:'等待放置方块',detail:'装上方块后，选择朝下的面。附加质量和支脚随方块一起安装。',readings}
 const headline=Math.abs(margin)<1e-9?'恰好达到限值':margin>0?'低于基底限值':'超过基底限值'
 const contacts=[1,2,4,4][contact]
 const detail='方块质量 '+fmt(mass)+' kg，总质量 '+fmt(total)+' kg。底面 '+width+'×'+depth+' cm，'+
  (contact?'每只支脚接触 '+fmt(area/contacts)+' cm²，分担 '+fmt(force/contacts)+' N。':'整个底面接触基底。')+
  '按限值可承受的总压力为 '+fmt(capacity)+' N。'+(margin< -1e-9?'超出 '+fmt(-margin)+' N。':'')
 return {headline,detail,readings}
}
export const lab={
 title:'压强与承重',
 intro:'点方块换尺寸，点底座选朝下的面和支脚，拖动前方手柄加砝码。左尺读压力，右表读压强。右下方格每格 1 cm²，亮区是实际接触面。进度到 40% 时方块落稳，末尾读表。',
 rule:'水平放稳后，压力 F 等于方块和砝码的总重力。平均压强 p＝F/S，S 只算实际接触面积。1 N/cm²＝10 kPa。承重余量等于基底压强限值乘接触面积所得的允许压力减去 F，负数表示超出限值。',
 limit:'方块尺寸按长、宽、高排列，密度 1 g/cm³，砝码居中，忽略支脚质量。条脚沿底面第二个尺寸铺满，各脚均分压力。基底水平且不变形，限值只作平均压强比较，不模拟局部应力和破坏。表盘自动换量程，红标为限值。演示进度不代表实际时间，读数最多保留三位小数。',
 source:['OpenStax《大学物理》第二版 11.3 压力、受力面积和压强','https://openstax.org/books/college-physics-2e/pages/11-3-pressure'],
 slots,presets:[
  {name:'平放',values:[3,0,0,2,0,0]},
  {name:'立放',values:[3,2,0,2,0,0]},
  {name:'双条承重',values:[2,1,1,3,1,0]},
  {name:'窄脚超限',values:[3,0,2,2,2,0]},
  {name:'换宽脚',values:[3,0,3,2,2,0]},
  {name:'空台',values:[0,0,0,0,0,0]}
 ],solve,measure,create
}
// Keep the pan, posts and load on a common centreline. The rear edge
// clears the force cursor even at zero, when its heel drops below the deck.
const cm=.146,footH=.16,deck=-1.34,base=-1.70,mid=-1.85,tableZ=.112
const gaugeX=2.285,gaugeY=1.235,plateZ=.175
function control(o,slot,value){
 o.userData.slot=slot
 if(value!==undefined)o.userData.value=value
 return o
}
function frame(k,p,v,d){
 const {group,box,soft,cyl,steel,rubber,marine,chrome,text,bolt,pack}=k
 const {navy,dark,ice,amber,cyan,blue}=p
 const stand=named(group(),'底架')
 named(soft([8.37,.77,2.68],navy,[0,base-.385,0],stand,.074),'底座')
 for(const s of [-1,1])for(const t of [-1,1]){
  cyl('y',.215,.037,steel,[s*3.735,base-.7885,t*1.021],stand)
  cyl('y',.192,.057,rubber,[s*3.735,base-.8355,t*1.021],stand)
 }
 for(const sign of [-1,1]){
  for(let n=-4;n<=4;n++)box([.013,.327,.063],dark,[sign*4.1915,base-.385,.151*n],stand)
  bolt([sign*4.005,base-.236,1.346],stand,.055)
  bolt([sign*4.005,base-.593,1.346],stand,.055)
 }
 // The plate rests on four weighing posts. Its upper face is the datum
 // for the block and every individual contact patch.
 for(const i of [-1,1])for(const j of [-1,1]){
  const x=mid+1.501*i,z=tableZ+.836*j
  cyl('y',.198,.043,dark,[x,base+.0215,z],stand)
  cyl('y',.145,.108,chrome,[x,base+.097,z],stand)
  cyl('y',.185,.037,marine,[x,base+.1695,z],stand)
 }
 const pan=control(named(group([mid,deck,tableZ]),'载物台'),4)
 soft([3.786,.102,2.27],steel,[0,-.121,0],pan,.031)
 named(box([3.709,.07,2.196],marine,[0,-.035,0],pan),'承重板')
 for(const i of [-1,1])for(const j of [-1,1])bolt([i*1.727,.006,j*.961],pan,.054,'y')
 for(let i=-10;i<=10;i++){
  const long=i%5===0
  box([.014,.008,long?.119:.069],long?amber:ice,[i*cm,.004,1.017],pan)
 }
 pack(pan)

 // Six labelled controls remain accessible even if the block is absent.
 const captions=[v[0]?blocks[v[0]].join('×'):'装方块',slots[1].options[v[1]],
  ['整面','双条脚','四小脚','四大脚'][v[2]],d.load+' kg',d.limit+' kPa',d.gravity+' N/kg']
 for(const [i,title] of captions.entries()){
  const tab=control(named(group([(i-2.5)*1.283,base-.168,1.34]),slots[i].name),i)
  soft([1.213,.267,.062],marine,[0,0,.031],tab,.028)
  soft([1.153,.214,.021],dark,[0,0,.0725],tab,.01)
  text(title,1.073,.188,[0,0,.087],tab,i===3?'#ffc349':i===4?'#ff9686':'#cff8ff')
 }
 const track=control(named(group([0,-2.145,1.34]),'砝码滑轨'),3)
 const X=i=>-3.524+i*.805
 box([5.34,.075,.054],steel,[-1.109,0,.027],track)
 const stops=loads.map((m,i)=>{
  const mark=control(named(group([X(i),-.193,0],track),'质量档'+i),3,i)
  soft([.699,.196,.038],i===v[3]?marine:dark,[0,0,.019],mark,.014)
  box([.027,.0575,.018],i===v[3]?amber:blue,[0,.12675,.009],mark)
  text(String(m),.545,.183,[0,0,.041],mark,i===v[3]?'#ffdb78':'#c8eeff')
  return new T.Vector3(X(i),track.position.y,1.503)
 })
 const handle=control(named(group(stops[v[3]].toArray()),'slider-footprint-load'),3)
 handle.userData.slide=true
 soft([.491,.208,.218],amber,[0,0,0],handle,.044)
 for(const i of [-1,0,1])box([.021,.138,.011],dark,[i*.087,0,.1145],handle)
 pack(handle)
 soft([1.87,.325,.047],dark,[2.73,-.107,.0235],track,.021)
 text('附加质量 / kg',1.68,.226,[2.73,-.107,.052],track,'#ffe1a0')
 for(const x of [1.725,3.794])cyl('z',.034,.017,cyan,[x,-.107,.0085],track)
 pack(track)
 pack(stand)
 return stops
}

// A pressure-limited load does not change the dimensions of the support
// areas. Keep these rectangles identical on the plate and the plan view.
function footprints({width:w,depth:d,contact}){
 if(!contact)return [[0,0,w,d]]
 if(contact===1)return [-1,1].map(s=>[s*(w/2-1.5),0,1,d])
 const side=contact===2?1:2,inset=side===1?1.5:1
 const patches=[]
 for(const x of [-1,1])for(const z of [-1,1]){
  patches.push([x*(w/2-inset),z*(d/2-inset),side,side])
 }
 return patches
}

function loadCell(k,p,v,d,patches){
 const {group,soft,box,cyl,mesh,text,shape,bolt,pack,marine,steel,chrome,brass,gold}=k
 const {navy,dark,blue,ice,cyan,amber,orange,ivory}=p
 const back=named(group(),'测力架')
 soft([4.407,4.139,.19],navy,[-1.905,.3695,-1.212],back,.073)
 soft([3.154,3.758,.031],dark,[mid,.435,-1.1015],back,.015)
 for(let j=0;j<=20;j++){
  box([3.032,.009,.008],j%5?blue:marine,[mid,deck+j*cm,-1.082],back)
 }
 for(let j=-10;j<=10;j++){
  box([.009,2.92,.008],j%5?blue:marine,[mid+j*cm,deck+10*cm,-1.074],back)
 }
 // Keep the washers on the flat backboard outside both ruler outlines.
 for(const x of [-3.871,.081])for(const y of [2.308,-1.54])bolt([x,y,-1.111],back,.036)
 // The height scale reads from the plate, including the feet if fitted.
 const ruler=control(named(group([.033,0,-1.117]),'高度尺'),1)
 soft([.414,3.642,.063],dark,[0,.404,.0315],ruler,.023)
 text('cm',.349,.199,[0,2.026,.071],ruler,'#bbdef1')
 for(let j=0;j<=24;j++){
  box([j%5?.073:.129,.017,.009],j%5?blue:ice,[-.13,deck+j*cm,.0675],ruler)
  if(!(j%5))text(String(j),.212,.173,[.066,deck+j*cm,.072],ruler)
 }
 pack(ruler)
 const force=control(named(group([-3.758,0,-1.117]),'压力尺'),5)
 soft([.606,3.719,.073],dark,[0,.389,.0365],force,.031)
 text('压力',.478,.226,[0,2.061,.082],force,'#ffcf63')
 text('N',.374,.208,[0,1.804,.082],force)
 const baseline=-1.263,step=.057
 // The reading cursor rides on a narrow guide outside the graduations.
 box([.029,3.052,.014],steel,[.25,baseline+25*step,.08],force)
 for(let j=0;j<=50;j++){
  const major=j%10===0
  box([major?.128:j%5?.049:.087,major?.023:.013,.01],major?ice:blue,
   [.097,baseline+step*j,.078],force)
  if(major)text(String(j),.24,.18,[-.119,baseline+step*j,.084],force)
 }
 pack(force)
 pack(back)
 if(!d.duration)return ()=>{}
 const triangle=new T.Shape([new T.Vector2(0,0),new T.Vector2(.157,.085),new T.Vector2(.157,-.085)])
 const pointer=named(shape(triangle,.025,amber,[.131,baseline,.105],force,0),'压力指针')
 box([.045,.071,.0055],marine,[.119,0,-.01525],pointer)
 const w=cm*d.width,h=cm*d.height,t=cm*d.depth
 const foot=d.contact?footH:0
 const load=named(group([mid,deck,tableZ]),'压载组件')
 if(foot)for(const [j,[x,z,dx,dz]] of patches.entries()){
  const shoe=control(named(box([dx*cm,foot,dz*cm],steel,[x*cm,foot/2,z*cm],load),'支脚'+j),2)
  box([dx*cm,.042,.006],cyan,[0,-.048,dz*cm/2+.003],shoe)
 }
 const body=control(named(box([w,h,t],orange,[0,foot+h/2,0],load),'方块'),0)
 // Printed face markings sit just clear of the flat load-bearing surfaces.
 const badge=control(named(group([0,-h*.208,t/2],body),'底面选择'),1)
 const bw=Math.min(w-.121,1.296)
 soft([bw,.235,.025],navy,[0,0,.0125],badge,.012)
 text('底 '+d.width+'×'+d.depth+' cm',bw-.055,.184,[0,0,.029],badge)
 for(let i=0;i<=d.width;i++){
  const major=i%5===0
  box([.013,major?.095:.053,.006],major?dark:brass,[(i-d.width/2)*cm,h/2-.065,t/2+.003],body)
 }
 for(const s of [-1,1]){
  box([.008,h*.87,.052],brass,[s*(w/2+.004),0,t*.32],body)
  box([.008,h*.87,.052],brass,[s*(w/2+.004),0,-t*.32],body)
 }
 // The rear face carries the same dimension reference. Keep the top
 // and bottom planes untouched so the footprint still measures exactly.
 soft([bw,.235,.025],navy,[0,0,-t-.0125],badge,.012)
 text('底 '+d.width+'×'+d.depth+' cm',bw-.055,.184,[0,0,-t-.029],badge,'#ecf8fa',0,Math.PI)
 const top=deck+foot+h+v[3]*.102
 const overhead=top<1.055
 const sign=control(named(group(overhead?[mid,1.986,-1.086]:[0,h*.295,t/2],overhead?undefined:body),'总重力显示'),5)
 const size=overhead?2.242:Math.min(w-.11,1.383)
 soft([size,overhead?.523:.297,.03],navy,[0,0,.015],sign,.015)
 text('总重力 '+fmt(d.force)+' N',size-.084,overhead?.305:.196,[0,0,.034],sign,'#ffe099')
 const down=named(group(overhead?[mid,1.678,-1.003]:[0,h*.087,t/2+.013],overhead?undefined:body),'重力方向')
 const length=overhead?1.532-top:h*.216
 const arrow=new T.Shape([[-.192,-.72],[-.063,-.72],[-.063,0],[.063,0],[.063,-.72],[.192,-.72],[0,-1]]
  .map(([x,y])=>new T.Vector2(x,y*length)))
 shape(arrow,.012,overhead?amber:ivory,[0,0,0],down,0)
 pack(body)
 const massSet=control(named(group([0,foot+h,0],load),'附加砝码'),3)
 if(v[3]){
  // One rolled-edge section per denomination. The raised band follows
  // the outer wall, and each next mass seats on the inset top boss.
  const turned=section=>new T.LatheGeometry(section.map(q=>new T.Vector2(...q)),48)
  // The silver lip and the brass edge share a continuous turned profile.
  // Keep the top boss separate so each mass still has its own bearing face.
  const profile=[[0,-.0455],[.318,-.0455],[.337,-.032],[.337,-.024],
   [.343,-.02],[.343,-.016],[.337,-.012],[.337,.033],[.324,.0455],[0,.0455]]
  const diskGeometry=turned(profile),tint=gold.clone(),colors=[]
  tint.vertexColors=true;tint.color.set(0xffffff)
  for(let i=0;i<diskGeometry.attributes.position.count;i++){
   const j=i%profile.length
   colors.push(...(j===4||j===5?chrome:gold).color.toArray())
  }
  diskGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const boss=new T.CylinderGeometry(.308,.308,.011,48)
  for(let j=0;j<v[3];j++){
   const disk=named(mesh(diskGeometry,tint,[0,j*.102+.0455,0],massSet),'砝码'+j)
   mesh(boss,brass,[0,.051,0],disk)
  }
 }
 if(v[3])text(fmt(d.load)+' kg',.518,.148,[0,v[3]*.102+.004,0],massSet,'#582b0a',-Math.PI/2)
 pack(massSet)
 const lift=Math.min(1.69,2.546-top)
 // During placement the apparatus lowers the whole rigid assembly.
 // The pointers sweep to their settled readings only after contact.
 return (landed,reading)=>{
  load.position.y=deck+lift*(1-landed)
  pointer.position.y=baseline+step*d.force*reading
  if(overhead){
   sign.visible=top+lift*(1-landed)<1.57
   down.visible=landed===1
   down.scale.y=Math.max(.001,reading)
  }
 }
}

function indicator(k,p,v,d){
 const {group,box,soft,cyl,mesh,shape,text,bolt,pack,steel,chrome,white,marine}=k
 const {dark,navy,cyan,amber,red,blue,ink}=p
 const column=named(group([gaugeX,0,plateZ]),'仪表箱')
 named(soft([3.658,4.139,.648],navy,[0,.3695,-.324],column,.081),'表箱外壳')
 cyl('z',1.025,.064,marine,[0,gaugeY,-.68],column,1.059)
 cyl('z',.91,.017,navy,[0,gaugeY,-.7205],column)
 box([2.932,1.186,.026],marine,[0,-.761,-.661],column)
 for(const s of [-1,1])for(const t of [-1,1])
  cyl('z',.044,.015,steel,[s*1.332,-.761+t*.455,-.6815],column,.044,6)
 for(const s of [-1,1])for(const t of [-1,1]){
  bolt([s*1.664,t<0?-1.51:2.254,.006],column,.053)
 }
 const meter=control(named(group([0,gaugeY,0],column),'压强表'),4)
 const range=[5,10,20,50,100,150].find(n=>n>=Math.max(d.pressure||0,d.limit)-1e-9)
 const radians=value=>(210-240*value/range)*rad
 const polar=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z]
 cyl('z',1.116,.101,dark,[0,0,.0505],meter)
 cyl('z',1.056,.061,white,[0,0,.1315],meter)
 const bezel=[[1.06,.101],[1.111,.101],[1.111,.143],[1.095,.165],[1.074,.17],[1.06,.158],[1.06,.101]]
 mesh(new T.LatheGeometry(bezel.map(q=>new T.Vector2(...q)),64),chrome,[0,0,0],meter).rotation.x=Math.PI/2
 for(let j=0;j<=25;j++){
  const n=range*j/25,a=radians(n),major=j%5===0
  const tick=box([major?.133:.067,major?.026:.015,.009],n>d.limit?red:ink,
   polar(major?.882:.915,a,.1665),meter)
  tick.rotation.z=a
  if(major)text(fmt(n),.342,.208,polar(.687,a,.177),meter,'#143044')
 }
 // Sit the limit marker on the outer margin of the dial. A short
 // raised tongue points over the ticks without entering the needle sweep.
 const mark=named(box([.078,.052,.0255],red,polar(1,radians(d.limit),.17475),meter),'限值红标')
 mark.rotation.z=radians(d.limit)
 box([.087,.052,.013],red,[-.0825,0,.00625],mark)
 const pointer=named(group([0,0,.197],meter),'压强表针')
 const hand=new T.Shape([new T.Vector2(-.135,-.049),new T.Vector2(-.135,.049),new T.Vector2(.867,0)])
 shape(hand,.016,p.orange,[0,0,0],pointer,0)
 cyl('z',.044,.027,steel,[0,0,.1755],meter)
 cyl('z',.11,.036,navy,[0,0,.223],meter)
 cyl('z',.058,.018,steel,[0,0,.25],meter)
 soft([.892,.277,.016],dark,[0,-.468,.17],meter,.007)
 text('kPa',.592,.214,[0,-.768,.173],meter,'#19374e')
 const digital=named(group([0,-.468,.182],meter),'压强终值')
 text(d.duration?fmt(d.pressure):'—',.839,.242,[0,0,0],digital,d.margin< -1e-9?'#ff9375':'#7cfad6')
 for(const side of [-1,1]){
  const left=side<0,slot=left?4:5,steps=left?limits:gravity,x=1.434*side
  text(left?'限值':'重力',.561,.225,[x,2.023,.01],column,left?'#ff997f':'#89efec')
  text(left?'kPa':'N/kg',.553,.193,[x,1.811,.01],column,'#a6c7dc')
  for(const [j,n] of steps.entries()){
   const key=control(named(group([x,1.505-j*.365,0],column),(left?'限值键':'重力键')+j),slot,j)
   soft([.571,.323,.097],v[slot]===j?(left?red:cyan):marine,[0,0,.0485],key,.029)
   soft([.498,.251,.025],dark,[0,0,.1095],key,.012)
   text(String(n),.451,.214,[0,0,.126],key)
  }
 }
 pack(meter)
 pack(column)
 meter.userData.range=range
 return reading=>{
  pointer.rotation.z=radians((d.pressure||0)*reading)
  digital.visible=reading===1||!d.duration
 }
}

function planView(k,p,d,patches){
 const {group,box,soft,text,pack}=k
 const {blue,cyan,dark,ice,amber}=p
 const area=control(named(group([gaugeX,-.716,plateZ]),'接触图'),2)
 soft([3.186,1.423,.024],dark,[0,0,.012],area,.012)
 const pitch=.103
 const panels=[]
 for(const [j,[x,z,w,h]] of patches.entries()){
  const tile=named(box([w*pitch,h*pitch,.012],cyan,[x*pitch,-z*pitch,.03],area),'接触区'+j)
  panels.push(tile)
 }
 // Whole cm grid. Centre the grid on each footprint so odd lengths
 // still share an edge with their first and last complete cells.
 const W=d.width||20,D=d.depth||12
 const outline=control(named(group([0,0,.04],area),'底面轮廓'),1)
 for(const horizontal of [true,false]){
  const across=horizontal?W:D,count=horizontal?D:W
  for(let j=0;j<=count;j++){
   const edge=j===0||j===count,offset=(j-count/2)*pitch
   const tick=box([across*pitch,edge?.018:.008,.006],edge?ice:blue,
    horizontal?[0,offset,0]:[offset,0,.006],outline)
   if(!horizontal)tick.rotation.z=Math.PI/2
  }
 }
 pack(outline)
 const sweep=named(box([.023,D*pitch+.057,.009],amber,[0,0,.058],area),'接触扫描线')
 const summary=named(group([0,-.797,.018],area),'接触面积终值')
 text(d.duration?'接触面积  '+d.area+' cm²':'接触面',2.524,.199,[0,0,0],summary,'#7effed')
 return q=>{
  sweep.visible=q>0&&q<1
  sweep.position.x=W*pitch*(q-.5)
  summary.visible=q===1||!d.duration
  for(const [j,tile] of panels.entries()){
   const [x,,w]=patches[j]
   const start=x-w/2
   const filled=Math.max(0,Math.min(w,W*(q-.5)-start))
   tile.visible=filled>0
   tile.scale.x=filled?filled/w:1
   tile.position.x=(start+filled/2)*pitch
  }
 }
}

// Combine only fixed labels sharing the same parent. Each printed quad
// keeps its original location and picking area, including the back face.
function printScales(kit){
 const sheets=new Map()
 for(const label of kit.readouts??[]){
  if(!sheets.has(label.parent))sheets.set(label.parent,[])
  sheets.get(label.parent).push(label)
 }
 for(const [parent,labels] of sheets){
  if(labels.length<2||!labels[0].material.map.image.getContext('2d').drawImage)continue
  const pad=4,images=labels.map(o=>o.material.map.image)
  const width=Math.max(...images.map(o=>o.width))+2*pad
  const height=images.reduce((h,o)=>h+o.height+2*pad,0)
  const map=texture(width,height,ctx=>{
   let y=pad
   for(const [i,o] of labels.entries()){
    const image=images[i],uv=o.geometry.attributes.uv
    ctx.drawImage(image,pad,y)
    for(let j=0;j<uv.count;j++){
     uv.setXY(j,(pad+image.width*uv.getX(j))/width,1-(y+image.height*(1-uv.getY(j)))/height)
    }
    o.updateMatrix();o.geometry.applyMatrix4(o.matrix)
    y+=image.height+2*pad
   }
  })
  const material=labels[0].material.clone()
  material.map=map
  kit.mesh(mergeGeometries(labels.map(o=>o.geometry)),material,[0,0,0],parent)
  for(const o of labels){
   o.removeFromParent()
   o.geometry.dispose();o.material.map.dispose();o.material.dispose()
  }
 }
}
const smooth=t=>{const x=T.MathUtils.clamp(t,0,1);return x*x*(3-2*x)}
function create(values){
 const data=measure(values),kit=makeKit(),k=workshop(kit)
 const {mat,basic}=k
 const paint={
  navy:mat('#123450',1,.38,.28),dark:mat('#0b2137',1,.08,.49),
  blue:basic('#40657c'),ice:basic('#ceeaf4'),cyan:basic('#22e6c9'),
  ink:basic('#123044'),orange:mat('#fb7027',1,.24,.27),ivory:basic('#fff6d9'),
  red:basic('#ee4937'),amber:basic('#ffb32c')
 }
 const patches=data.duration?footprints(data):[]
 const stops=frame(k,paint,values,data)
 const move=loadCell(k,paint,values,data,patches)
 const read=indicator(k,paint,values,data)
 const scan=planView(k,paint,data,patches)
 printScales(kit)
 const {duration}=data
 function update(time){
  const t=duration?time/duration:0
  const reading=smooth((t-.4)/.55)
  move(smooth(t/.4),reading)
  read(reading)
  scan(smooth((t-.4)/.49))
 }
 update(0)
 return {root:kit.root,duration,update,stops,data}
}
