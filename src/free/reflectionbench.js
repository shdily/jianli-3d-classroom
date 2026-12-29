import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeKit,texture} from '../primitives.js'
import {named,rad,workshop} from '../instrument-parts.js'

const sources=[10,15,20,25,30,35,40,45,50,55,60],turns=[-10,-5,0,5,10]
const targets=[0,10,20,30,40,50,60,70,80],widths=[5,10,15]
const degree=n=>n+'°'
const signed=n=>(n>0?'+':'')+degree(n)
const direction=n=>(n<0?'左偏 ':n>0?'右偏 ':'')+degree(Math.abs(n))
const slots=[
 {name:'光源',options:['关','开']},
 {name:'光源方位',options:sources.map(n=>direction(-n))},
 {name:'镜面转角',options:turns.map(signed)},
 {name:'靶心方位',options:targets.map(direction)},
 {name:'靶面半角',options:widths.map(degree)}
]

// Bearings are clockwise from vertical. The reverse of the incident
// ray and the reflected ray are symmetric about the rotating normal.
function measure([light,i,j,k,l]){
 const source=-sources[i],turn=turns[j],target=targets[k],half=widths[l]
 const incidence=turn-source,bearing=turn+incidence,error=bearing-target
 return {light,source,turn,target,half,incidence,bearing,error,duration:light?6:0}
}
function solve(values){
 const {light,turn,target,half,incidence,bearing,error}=measure(values)
 const fields=['入射角','反射角','反射方位','偏离靶心']
 const results=light?[degree(incidence),degree(incidence),bearing?direction(bearing):'竖直向上',direction(error)]:[]
 const readings=fields.map((name,i)=>[name,results[i]??'—'])
 if(!light)return {readings,headline:'光源已关',detail:'先调好光源、镜面和靶子，再打开光源核对光路。'}
 const offset=Math.abs(error)
 const headline=!offset?'正中靶心':offset===half?'命中靶边':offset<half?'命中靶面':'没有命中'
 const normal=turn?direction(turn):'竖直向上'
 const pair=incidence?'入射光线与反射光线的夹角为 '+degree(2*incidence)+'。':'光沿法线入射，沿原路返回。'
 const detail='法线'+normal+'。'+pair+'靶面从 '+signed(target-half)+' 到 '+signed(target+half)+'，含两侧边界。'
 return {readings,headline,detail}
}

export const lab={
 title:'平面镜反射台',
 intro:'拖动滑块转动镜面，点外圈数字移动靶心。切到正面，沿内圈量角尺从虚线法线向两边读角，沿外圈看反射方位。两圈每小格都是 5°。白点在演示进度 40% 时到达镜面。',
 rule:'入射光线、法线和反射光线在同一平面内。入射角和反射角都从法线量起，两角相等。方位从竖直向上起算，向右为正。镜面从水平位置顺时针转 θ，法线也转 θ。固定光源时，镜面每转 1°，反射光线同向转 2°。',
 limit:'取理想平面镜，光源始终照准镜面中央。反射方位与靶心方位之差的绝对值不超过靶面半角就算命中。光源标记不挡光，光沿原路返回时可经过它继续到外圈。白点只演示传播方向，进度不代表实际传播时间。',
 source:['OpenStax《物理》16.1 反射定律','https://openstax.org/books/physics/pages/16-1-reflection'],
 slots,presets:[
  {name:'正中靶心',values:[1,4,2,3,0]},
  {name:'镜转光偏',values:[1,4,4,3,0]},
  {name:'刚好擦边',values:[1,4,3,3,1]},
  {name:'原路返回',values:[1,0,0,0,1]},
  {name:'空台',values:[0,0,0,0,0]}
 ],
 solve,create
}

const deck=-2.045,back=-.218,ox=-.136,oy=-1.5
const lampR=2.4,screenR=3.6,beamZ=.215
const polar=(r,a,z=beamZ)=>[r*Math.sin(a*rad),r*Math.cos(a*rad),z]
function control(node,slot,value){
 node.userData.slot=slot
 if(value!==undefined)node.userData.value=value
 return node
}

// Each setup rebuilds the fixed bench. Preserve its original objects for
// picking and measure the transforms once, before creating the moving spot.
function packBench(root,labels){
 const finishes=new Map()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.material.map)return
  // Keep individually probed surfaces (the bore, shaft, mirror, etc.)
  // directly raycastable on layer zero as well as through the full scene.
  if(o.name&&!/^(方位刻|角刻|法线段)/.test(o.name))return
  for(let p=o;p;p=p.parent)if(p.userData.assembly)return
  if(!finishes.has(o.material))finishes.set(o.material,new Map())
  const shapes=finishes.get(o.material),g=o.geometry
  const key=g.type==='CylinderGeometry'?JSON.stringify(g.parameters):g.uuid
  if(!shapes.has(key))shapes.set(key,[])
  shapes.get(key).push(o)
 })
 function attach(batch,sources){
  for(const o of sources){o.layers.set(1);o.userData.batchSource=true}
  named(batch,'反射台固定件').userData.helper=true
  // A camera-only ray must identify the actual switch, not the batch.
  batch.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const o of sources)o.raycast(ray,hits)
  }
  root.add(batch)
 }
 // Keep all 53 original text planes as individual hit targets. Their
 // printed faces share an atlas at the same pixel density as the originals.
 if(labels?.length){
  const width=1536,gutter=12
  let x=gutter,y=gutter,row=0
  const cells=labels.map(label=>{
   const image=label.material.map.image,{width:w,height:h}=image
   if(x+w+gutter>width){x=gutter;y+=row+2*gutter;row=0}
   const cell={label,image,x,y,w,h}
   x+=w+2*gutter
   row=Math.max(h,row)
   return cell
  })
  const height=y+row+gutter,paint=labels[0].material.clone()
  paint.map=texture(width,height,ctx=>{
   for(const {image,x,y} of cells)ctx.drawImage?.(image,x,y)
  })
  paint.map.anisotropy=4
  const pieces=cells.map(({label,x,y,w,h})=>{
   const uv=label.geometry.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,(x+w*uv.getX(i))/width,1-(y+h*(1-uv.getY(i)))/height)
   label.material.map.dispose()
   label.material.dispose()
   label.material=paint
   return label.geometry.clone().applyMatrix4(label.matrixWorld)
  })
  attach(new T.Mesh(mergeGeometries(pieces),paint),labels)
  pieces.forEach(g=>g.dispose())
 }
 for(const [material,shapes] of finishes){
  const rest=[]
  for(const sources of shapes.values()){
   const geometry=sources[0].geometry
   if(sources.length<3||geometry.attributes.position.count<96){
    rest.push(...sources)
    continue
   }
   // Rounded keys and cylindrical stops have many vertices per copy.
   const batch=new T.InstancedMesh(geometry,material,sources.length)
   sources.forEach((o,i)=>batch.setMatrixAt(i,o.matrixWorld))
   attach(batch,sources)
  }
  if(rest.length<2)continue
  const pieces=rest.map(o=>{
   const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   return g
  })
  const merged=mergeGeometries(pieces)
  pieces.forEach(g=>g.dispose())
  if(merged)attach(new T.Mesh(merged,material),rest)
 }
}

function makeBackplate(k,frame,navy){
 const depth=.37,corner=.093,width=8.446,height=4.708,bore=.164
 const board=named(k.soft([width,height,depth],navy,[0,deck+height/2,back-depth/2],frame,corner),'背板')
 // Replace only the two flat faces. Keep the original rounded perimeter
 // and give the bore the same 96 facets and phase as its stationary bush.
 const x=width/2-corner,y=height/2-corner,cy=oy-board.position.y
 const face=new T.Shape([[-x,-y],[x,-y],[x,y],[-x,y]].map(v=>new T.Vector2(...v)))
 face.holes.push(new T.Path(Array.from({length:96},(_,j)=>{
  const a=j*Math.PI/48
  return new T.Vector2(ox+bore*Math.sin(a),cy-bore*Math.cos(a))
 })))
 const insert=new T.ExtrudeGeometry(face,{depth,bevelEnabled:false}).translate(0,0,-depth/2)
 const select=(geometry,keep)=>{
  const p=geometry.attributes.position,indices=[]
  for(let j=0;j<p.count;j+=3){
   const flat=p.getZ(j)===p.getZ(j+1)&&p.getZ(j)===p.getZ(j+2)
   if(keep(flat,p,j))indices.push(j,j+1,j+2)
  }
  return new T.BufferGeometry().copy(geometry).setIndex(indices)
 }
 const edge=select(board.geometry,(flat,p,j)=>!flat||Math.abs(p.getZ(j))<depth/2-1e-6)
 const core=select(insert,(flat,p,j)=>flat||Math.hypot(p.getX(j)-ox,p.getY(j)-cy)<bore+1e-6)
 board.geometry=mergeGeometries([edge,core])
 named(k.sleeve('z',.128,bore,depth,k.steel,[ox,oy,back-depth/2],frame),'镜轴衬套')
 named(k.sleeve('z',.32,.357,.026,k.steel,[ox,oy,back-depth-.013],frame,.366),'后轴座圈')
}

function makeControls(k,paints,state,values){
 const {group,soft,cyl,text,box,bolt,chrome,rubber,marine}=k
 const {navy,dark,amber,aqua,blue,paper,orange,red}=paints
 const {light,source,turn,target,half,error}=state
 const frame=named(group(),'机座')
 named(soft([8.57,.51,1.78],navy,[0,deck-.255,0],frame,.078),'底座')
 makeBackplate(k,frame,navy)
 for(const s of [-1,1])for(const t of [-1,1]){
  cyl('y',.132,.076,rubber,[s*3.897,deck-.548,t*.607],frame)
  bolt([s*(t<0?2.53:1.411),t<0?-1.872:2.507,back+.006],frame,.054)
 }
 const labels=[light?'光源开':'光源关','左偏 '+degree(-source),'镜转 '+signed(turn),'靶心 '+degree(target),'半角 '+degree(half)]
 for(const [j,label] of labels.entries()){
  const key=control(named(group([1.664*(j-2),deck-.255,.89]),slots[j].name),j)
  soft([1.58,.406,.07],marine,[0,0,.035],key,.03)
  soft([1.524,.353,.023],dark,[0,0,.0815],key,.011)
  box([.046,.192,.012],j<2?amber:j===2?paper:aqua,[-.653,0,.099],key)
  text(label,1.208,.247,[.051,0,.097],key)
 }
 function button(parent,x,y,w,h,i,j,str,accent,name){
  const key=control(named(group([x,y,.08],parent),name),i,j)
  soft([w,h,.054],values[i]===j?accent:blue,[0,0,.027],key,.027)
  soft([w-.055,h-.058,.026],navy,[0,0,.067],key,.013)
  text(str,w-.076,.214,[0,0,.083],key)
 }
 const sourcePanel=named(group([-2.805,1.914,back],frame),'光源面板')
 soft([2.527,1.111,.08],dark,[0,0,.04],sourcePanel,.04)
 text('光源左偏 / °',1.494,.231,[0,.367,.085],sourcePanel,'#ffca68')
 for(const [j,angle] of sources.entries()){
  const bottom=j>=6
  button(sourcePanel,(bottom?j-8:j-2.5)*.407,bottom?-.327:.044,.364,.322,1,j,String(angle),amber,'方位键'+j)
 }
 const hit=Math.abs(error)<=half
 const targetPanel=named(group([3.178,2.214,back],frame),'靶面板')
 soft([1.761,.687,.08],dark,[0,0,.04],targetPanel,.04)
 text('靶面半角',1.238,.213,[0,.174,.085],targetPanel,'#73ffe2')
 for(const [j,n] of widths.entries()){
  button(targetPanel,(j-1)*.543,-.126,.487,.323,4,j,degree(n),aqua,'半角键'+j)
 }
 const status=named(group([3.573,1.491,back],frame),'指示灯')
 soft([.99,.51,.08],dark,[0,0,.04],status,.04)
 cyl('z',.123,.033,chrome,[-.285,0,.0965],status)
 cyl('z',.097,.019,!light?blue:hit?aqua:red,[-.285,0,.1225],status)
 text(!light?'待机':hit?'命中':'偏离',.555,.235,[.132,0,.085],status)
 const slide=named(group([-3.568,0,back],frame),'调镜板')
 soft([1.162,3.042,.08],dark,[0,-.407,.04],slide,.04)
 const power=control(named(group([0,.764,.08],slide),'灯开关'),0,1-light)
 soft([1.006,.445,.079],marine,[0,0,.0395],power,.036)
 soft([.932,.372,.027],navy,[0,0,.0925],power,.013)
 cyl('z',.082,.013,light?amber:blue,[-.294,0,.1125],power)
 text(light?'关灯':'开灯',.551,.237,[.117,0,.112],power)
 text('镜面转角',1.024,.221,[0,.286,.085],slide)
 const stops=turns.map((n,i)=>new T.Vector3(-3.86,-.11-i*.398,.015))
 soft([.122,1.881,.065],marine,[-.292,-.906,.1125],slide,.031)
 for(const [j,point] of stops.entries()){
  const key=control(named(group([.164,point.y,.08],slide),'转角键'+j),2,j)
  box([.113,.023,.016],j===values[2]?amber:blue,[-.259,0,.008],key)
  text(signed(turns[j]),.53,.216,[.071,0,.006],key,j===values[2]?'#ffba4c':'#ecf8fa')
 }
 const grip=control(named(group(stops[values[2]].toArray()),'转镜手柄'),2)
 grip.userData.slide=true
 soft([.317,.283,.124],orange,[0,0,-.026],grip,.044)
 for(const dy of [-.049,0,.049])box([.186,.019,.009],amber,[0,dy,.0405],grip)
 return stops
}

// The outer scale is fixed to the panel. Only the inner scale and its
// dashed normal turn with the mirror, whose reflecting face passes through O.
function makeScales(k,paints,table,state){
 const {group,shape,mesh,box,soft,cyl,text,bolt,basic,mat,marine,steel,chrome,gold}=k
 const {navy,dark,amber,aqua,blue,paper,orange}=paints
 const {light,source,turn,target,half,incidence}=state
 function band(inner,outer,from,to,material,z,parent){
  const arc=new T.RingGeometry(inner,outer,Math.max(6,Math.ceil(to-from)),1,(90-to)*rad,(to-from)*rad)
  return mesh(arc,material,[0,0,z],parent)
 }
 function rim(inner,outer,from,to,m,z,h,parent){
  const path=new T.Shape()
  const a=(90-to)*rad,b=(90-from)*rad
  path.absarc(0,0,outer,a,b,false)
  path.absarc(0,0,inner,b,a,true)
  path.closePath()
  return shape(path,h,m,[0,0,z+h/2],parent,0)
 }
 function mark(name,r,a,z,w,h,depth,m,parent){
  const o=box([w,h,depth],m,polar(r,a,z),parent)
  o.rotation.z=-a*rad
  return name?named(o,name):o
 }
 const fixed=named(group(undefined,table),'方位尺')
 rim(3.406,4.072,-16,96,dark,back,.051,fixed)
 rim(4.036,4.062,-15.75,95.75,blue,-.167,.003,fixed)
 named(rim(3.442,screenR,-15.5,95.5,blue,-.167,.004,fixed),'靶带滑轨')
 for(let a=-15;a<=95;a+=5){
  const major=a%10===0
  const tick=mark('方位刻'+a,major?3.706:3.683,a,-.159,.021,major?.144:.098,.016,major?paper:blue,fixed)
  if(!major)continue
  const label=text(String(a),.299,.18,polar(3.908,a,-.102),fixed)
  if(a>=0&&a<=80){
   const key=control(named(group(polar(3.908,a,-.167),fixed),'靶心键'+a),3,a/10)
   cyl('z',.116,.048,a===target?marine:navy,[0,0,.024],key)
   control(tick,3,a/10)
   if(label)control(label,3,a/10)
  }
 }
 const zone=control(named(group(undefined,fixed),'靶带'),4)
 // The adjustable band rides on the blue land, clear of the radial ticks.
 const shoe=named(rim(3.442,screenR,target-half,target+half,aqua,-.163,.023,zone),'靶面')
 shoe.userData.assembly={name:shoe.name,note:'靶面沿固定方位尺移动。两条浅色边线限定命中范围，深色中线标出靶心。'}
 for(const side of [-1,1]){
  mark(side<0?'靶左边':'靶右边',3.518,target+side*half,-.127,.032,.201,.026,paper,zone)
 }
 mark('靶心线',3.518,target,-.1265,.045,.178,.027,dark,zone)
 named(group(polar(screenR,target),zone),'靶心')

 const guide=control(named(group(undefined,table),'灯轨'),1)
 rim(2.616,2.954,-65,-5,dark,back,.066,guide)
 rim(2.675,2.72,-64,-6,blue,-.152,.002,guide)
 rim(2.851,2.896,-64,-6,blue,-.152,.002,guide)
 for(const [j,n] of sources.entries()){
  const key=control(named(group(polar(2.787,-n,-.152),guide),'灯轨位'+j),1,j)
  cyl('z',.073,.043,steel,[0,0,.0215],key)
  cyl('z',.032,.007,navy,[0,0,.0465],key)
 }
 // A shallow source marker behind the ray plane lets the reflected
 // light pass through its marked location at normal incidence.
 const lamp=control(named(group(polar(lampR,source,0),table),'光源头'),1)
 lamp.rotation.z=-source*rad
 named(soft([.298,.446,.044],marine,[0,.386,-.08],lamp,.021),'灯头滑座')
 named(soft([.305,.383,.184],orange,[0,.2905,.034],lamp,.043),'灯壳')
 soft([.341,.104,.188],navy,[0,.534,.036],lamp,.035)
 soft([.305,.063,.184],orange,[0,.6175,.034],lamp,.028)
 for(let j=0;j<3;j++)box([.186,.029,.012],gold,[0,.22+.066*j,.132],lamp)
 // Taper the ferrule into the flat land between the housing's fillets.
 named(cyl('y',.105,.052,steel,[0,.073,.034],lamp,.047),'灯头接环')
 named(cyl('y',.094,.047,light?amber:dark,[0,.0235,.034],lamp),'出光口')
 named(group(polar(lampR,source),table),'光源点')

 const rotor=control(named(group(undefined,table),'量角尺'),2)
 rotor.rotation.z=-turn*rad
 named(rim(1.581,2.208,-90,90,dark,back,.079,rotor),'角尺底')
 // Stop the inner trim short of the two yoke tabs.
 named(rim(1.604,1.63,-87,87,blue,-.139,.004,rotor),'角尺内缘')
 rim(2.152,2.185,-90,90,blue,-.139,.004,rotor)
 for(let a=-90;a<=90;a+=5){
  const major=a%15===0,isRay=light&&Math.abs(a)===incidence
  const tint=isRay?(a<0?amber:a>0?aqua:paper):major?paper:blue
  mark('角刻'+a,major?1.766:1.721,a,-.1285,major?.028:.019,major?.2:.11,.021,tint,rotor)
  if(major)text(String(Math.abs(a)),.226,.192,polar(2.008,a,-.104),rotor,'#f1fcff',0,0,turn*rad)
 }
 for(let j=0;j<10;j++){
  mark('法线段'+j,.136+.149*j,0,.098,.028,.087,.012,paper,rotor)
 }
 named(group([0,1.58,beamZ],rotor),'法线端')
 if(light&&incidence){
  band(.785,.846,-incidence,0,amber,.03,rotor)
  band(.91,.971,0,incidence,aqua,.03,rotor)
 }
 // A single yoke joins the central bearing to both ends of the protractor.
 // Its broad centre carries the mirror while narrow tips clear the ticks.
 const yoke=new T.Shape([[-1.652,-.062],[-.334,-.096],[-.205,-.306],[.205,-.306],
  [.334,-.096],[1.652,-.062],[1.652,.062],[.334,.096],[.205,.306],[-.205,.306],
  [-.334,.096],[-1.652,.062]].map(p=>new T.Vector2(...p)))
 const brace=named(shape(yoke,.046,marine,[0,0,-.116],rotor,0),'角尺联动架')
 brace.userData.assembly={name:brace.name,note:'联动架把镜托和内圈角尺固定在同一根轴上，转镜时法线和内尺一起转动。'}
 named(cyl('z',.263,.079,steel,[0,0,back+.0395],rotor),'前轴承')
 named(cyl('z',.125,.37,chrome,[0,0,back-.185],rotor,.125,96),'镜面转轴')
 const cap=named(group([0,0,back-.37],rotor),'后轴盖')
 cap.userData.assembly={name:cap.name,note:'背面的轴盖与镜轴同心。金色刻线和正面的镜面方向平行。'}
 cyl('z',.315,.046,marine,[0,0,-.023],cap,.315,40)
 cyl('z',.253,.046,steel,[0,0,-.069],cap,.253,40)
 box([.373,.031,.009],gold,[0,0,-.0965],cap)
 for(const side of [-1,1]){
  bolt([0,side*.155,-.098],cap,.037).rotation.y=Math.PI
  cyl('z',.025,.012,chrome,[side*1.614,.021,-.087],rotor,.025,16)
 }
 const mirror=named(group(undefined,rotor),'平面镜')
 named(cyl('z',.292,.163,marine,[0,0,-.0115],mirror),'镜轴座')
 named(soft([3.032,.17,.314],marine,[0,-.159,.227],mirror,.033),'镜托')
 named(box([2.992,.074,.355],chrome,[0,-.037,.2475],mirror),'镜面')
 box([2.949,.031,.007],basic('#a4edff'),[0,-.019,.4285],mirror)
 for(let j=-7;j<=7;j++)box([.021,.109,.009],steel,[j*.143,-.157,.3885],mirror).rotation.z=-.52
 for(const side of [-1,1]){
  bolt([side*1.346,-.158,.39],mirror,.052)
  soft([.164,.137,.058],mat('#173e5e'),[side*1.167,-.157,.413],mirror,.028)
 }
 named(group([0,0,beamZ],mirror),'入射点')
}

function makePath(k,paints,table,state){
 const {group,mesh,shape,basic}=k
 const {amber,aqua,paper}=paints
 const {light,duration,source,incidence,bearing}=state
 if(!light)return ()=>{}
 const start=new T.Vector3(...polar(lampR,source)),end=new T.Vector3(...polar(screenR,bearing))
 const center=new T.Vector3(0,0,beamZ)
 named(group(end.toArray(),table),'落点')
 // The ray is drawn as a thin ribbon. At the origin both edges taper
 // to the reflecting surface, even for the most oblique setting.
 function ray(a,distance,inward){
  const line=named(group([0,0,beamZ],table),inward?'入射光':'反射光')
  line.rotation.z=-a*rad
  const color=inward?amber:aqua,glow=basic(color.color,.23)
  function strip(lo,hi){
   for(const [w,z,m] of [[.038,-.027,glow],[.016,0,color]]){
    const vertices=lo===0?[[0,0],[w,.48],[w,hi],[-w,hi],[-w,.48]]:
     [[-w,lo],[w,lo],[w,hi],[-w,hi]]
    const outline=new T.Shape(vertices.map(p=>new T.Vector2(...p)))
    shape(outline,.01,m,[0,0,z],line,0)
   }
  }
  // Leave the numbered divisions readable. On the return path at
  // normal incidence the two arrows share the very same centreline.
  if(!incidence&&!inward)strip(lampR,distance)
  else if(incidence%15===0){strip(0,1.86);strip(2.155,distance)}
  else strip(0,distance)
  const dy=inward?.209:-.209
  const arrow=new T.Shape([[0,0],[-.084,dy],[.084,dy]].map(p=>new T.Vector2(...p)))
  named(shape(arrow,.012,color,[0,inward?1.029:1.512,.026],line,0),inward?'入射箭头':'反射箭头')
 }
 ray(source,lampR,true)
 ray(bearing,screenR,false)
 // The marker is a face-on annotation in front of the silver edge.
 // Its anchor follows the exact piecewise-linear optical path.
 const spot=named(group(undefined,table),'光点')
 mesh(new T.CircleGeometry(.067,36),paper,[0,0,.233],spot)
 mesh(new T.RingGeometry(.067,.124,36),basic('#fffad8',.34),[0,0,.233],spot)
 return time=>{
  const d=T.MathUtils.clamp(time/duration,0,1)*(lampR+screenR)
  if(d<=lampR)spot.position.lerpVectors(start,center,d/lampR)
  else spot.position.lerpVectors(center,end,(d-lampR)/screenR)
 }
}

function create(values){
 const state=measure(values)
 const kit=makeKit(),{root}=kit,k=workshop(kit)
 const {mat,basic}=k
 const paints={
  navy:mat('#112e48',1,.24,.34),dark:mat('#091e31',1,.07,.54),blue:basic('#416884'),
  amber:basic('#ffb338'),orange:mat('#ef7622'),aqua:basic('#39ffcf'),red:basic('#ff666c'),paper:basic('#e3faff')
 }
 const stops=makeControls(k,paints,state,values)
 const table=named(k.group([ox,oy,0]),'光学台')
 makeScales(k,paints,table,state)
 packBench(root,kit.readouts)
 const update=makePath(k,paints,table,state)
 update(0)
 return {root,duration:state.duration,stops,update}
}
