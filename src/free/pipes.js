import * as T from 'three'
import {makeKit} from '../primitives.js'
import {workshop,named,tau,batchFixed} from '../instrument-parts.js'

const lengths=[0,20,25,30,35,40,45,50]
const options=lengths.map(n=>n?n+' 厘米':'空')
const enamel=['#e04633','#f39b12','#039b87','#197cd8','#7852c6']
const feet=['两端开放','底端封闭']
const mouth=1.8,scale=.07,outer=.408,inner=.332,deck=-1.96

// The sixth setting controls the feet of all installed pipes. The seventh
// selects a single mouth (1–5) or turns off the air supply (0).
function measure(values){
 const closed=values[5],pipe=values[6],length=pipe?lengths[values[pipe-1]]:0
 const wavelength=(closed?4:2)*length
 const frequency=wavelength?34300/wavelength:0
 return {closed,pipe,length,wavelength,frequency}
}

function solve(values){
 const {closed,pipe,length,wavelength,frequency}=measure(values)
 const hasPipe=values.slice(0,5).some(Boolean)
 const readings=[
  ['吹奏位置',pipe?pipe+' 号管':'停吹'],['管内空气柱',length?length+' 厘米':'—'],
  ['波长',length?wavelength+' 厘米':'—'],['基频',frequency?frequency.toFixed(1)+' Hz':'—']
 ]
 if(!frequency){
  const headline=pipe?pipe+' 号位还没有管子':hasPipe?'已停吹':'先装一根管子'
  const detail=pipe?'点 '+pipe+' 号位的加号，试着装上一根 30 厘米的管子。':
   hasPipe?'点管口，看看哪一段空气来回移动得最远。':'点加号选管长，再点上方的管口吹奏。'
  return {frequency,readings,headline,detail}
 }
 const headline=pipe+' 号管 · '+feet[closed]
 const detail=closed?'沿管口往下看，青点移动的距离越来越小。到金色封底处，空气不能再上下移动。打开管底，音会变高还是变低？':
  '两端的青点朝相反方向移动，中间的金点不动。封住管底后，不动的位置会移到哪里？'
 return {frequency,readings,headline,detail}
}

function create(values){
 const {closed,pipe,frequency}=measure(values)
 const k=makeKit(),{root}=k
 const {group,mesh,soft,cyl,ring,mat,basic,face,text,bolt,pack,rubber}=workshop(k)
 const navy=mat('#163354'),ink=mat('#0c2442'),cream=mat('#ffedc9'),teal=mat('#03857e')
 const trim=mat('#f6b952',1,.56,.28),wood=mat('#df9955',1,.12,.44)
 const rack=named(group(),'rack')
 const origin=[0,0,0]
 const circles=[],markers=[],fixedParts=[rack]
 let airRows
 root.position.set(-.18,.225,-.47)

 // Lathed profiles leave the bore open. A half turn exposes the rear wall
 // of the selected tube, seen through the longitudinal section at the front.
 function shell(points,material,parent,cut=false){
  const profile=points.map(([r,y])=>new T.Vector2(r,y))
  return mesh(new T.LatheGeometry(profile,cut?32:64,cut?tau/4:0,cut?tau/2:tau),material,origin,parent)
 }
 const side=[-1,1]
 // Continue the active cutaway through both collars. The top and bottom
 // air rows travel past these rims on each cycle. Finish the cut in brass
 // and keep the original front touch area on the pick-only layer.
 function collar(parent,active,sections){
  for(const [material,profile] of sections)shell(profile,material,parent,active)
  if(!active)return
  const contour=sections.flatMap(([,points],i)=>i?points.slice(1):points)
  for(const sign of side){
   const cut=new T.Shape(contour.map(([r,y])=>new T.Vector2(sign*r,y)))
   mesh(new T.ShapeGeometry(cut),trim,origin,parent)
  }
  const heights=contour.map(([,y])=>y)
  const lo=Math.min(...heights),hi=Math.max(...heights)
  const arc=new T.CylinderGeometry(outer,outer,hi-lo,32,1,true,-tau/4,tau/2)
  named(mesh(arc,cream,[0,(lo+hi)/2,0],parent),'collar-pick').layers.set(1)
 }
 soft([7.58,.38,1.94],navy,[0,deck-.23,0],rack,.084)
 soft([7.45,.04,1.81],wood,[0,deck-.02,0],rack,.02)
 face(7.38,1.74,(c,w,h)=>{
  const px=w/7.38
  for(const [i,id] of values.slice(0,5).entries()){
   if(!id)continue
   const x=w/2+px*(i-2)*1.28,d=lengths[id]/50,r=px*(.88-.29*d)
   const shade=c.createRadialGradient(x,h/2,0,x,h/2,r)
   shade.addColorStop(0,'rgba(54,24,12,'+(.39*d*d)+')')
   shade.addColorStop(1,'rgba(54,24,12,0)')
   c.fillStyle=shade
   c.fillRect(x-r,0,2*r,h)
  }
 },[0,deck+.002,0],rack,-tau/4)
 soft([6.64,.36,.25],navy,[0,1.02,-.665],rack,.045)
 for(const sign of side){
  soft([6.60,.025,.012],trim,[0,1.02+sign*.118,-.796],rack,.005)
  const x=sign*3.48
  soft([.32,3.165,.33],teal,[x,deck+.155+3.165/2,-.64],rack,.065)
  soft([.53,.155,.55],navy,[x,deck+.0775,-.64],rack,.04)
  soft([.39,.085,.39],trim,[x,1.4025,-.64],rack,.033)
  bolt([x,1.02,-.469],rack,.082)
  const joint=group([x,1.02,-.805],rack)
  joint.rotation.y=Math.PI
  cyl('z',.099,.021,trim,[0,0,.0105],joint,.099,24)
  cyl('z',.061,.023,ink,[0,0,.0325],joint,.061,6)
  for(const z of [-.62,.62])cyl('y',.154,.055,rubber,[x,deck-.4475,z],rack)
  for(const z of [.54,.78])bolt([x,deck,z],rack,.043,'y')
 }
 pack(rack)

 function vibrate(parent,L,cm){
  const air=named(group(origin,parent),'air')
  const aqua=basic('#43f7ed'),fixed=basic('#ffd048')
  // At equilibrium the rows are 2.5 cm apart. The closed end is the
  // immobile surface of the stop, so no sphere is placed through it.
  const n=cm/2.5
  // Each row uses the same triplet of markers and its own displacement.
  const bead=new T.SphereGeometry(.043,16,12)
  const triplet=group(origin,air)
  for(const x of [-.145,0,.145])mesh(bead,aqua,[x,0,0],triplet)
  pack(triplet)
  const rowGeometry=triplet.children[0].geometry
  air.remove(triplet)
  // Draw the travelling rows in one call, retaining individual hit
  // targets inside the section and the gold stationary row.
  airRows=named(new T.InstancedMesh(rowGeometry,basic('#ffffff'),n+1-closed),'空气柱标记')
  airRows.instanceMatrix.setUsage(T.DynamicDrawUsage)
  airRows.frustumCulled=false
  airRows.raycast=(ray,hits)=>{
   if(!ray.layers.isEnabled(1))for(const {target} of markers)target.raycast(ray,hits)
  }
  parent.add(airRows)
  for(let j=0;j<=n-closed;j++){
   const u=j/n,node=!closed&&j===n/2
   const row=named(group([0,-L*u,.05],air),'air-'+j)
   const target=mesh(rowGeometry,node?fixed:aqua,origin,row)
   target.layers.set(1)
   airRows.setColorAt(j,target.material.color)
   markers.push({target,row,y:-L*u,amplitude:node?0:.14*Math.cos(Math.PI*u/(closed?2:1))})
  }
 }
 // The saddle used to touch the beam along just one vertical line. The
 // socket follows the same nine meridians as the rear of the half-shell.
 const outline=new T.Shape()
 outline.moveTo(-.49*Math.sin(tau/16),-.54)
 for(let j=-4;j<=4;j++)outline.lineTo(.49*Math.sin(j*tau/64),-.49*Math.cos(j*tau/64))
 outline.lineTo(.49*Math.sin(tau/16),-.54)
 outline.closePath()
 const socket=new T.ExtrudeGeometry(outline,{depth:.226,bevelEnabled:false})
 socket.rotateX(Math.PI/2)
 // Seat each blank's post against the inner facets of the saddle.
 const tab=new T.Shape()
 const half=outer*Math.sin(tau/32)
 tab.moveTo(-half,-.26)
 for(let i=-2;i<=2;i++)tab.lineTo(outer*Math.sin(i*tau/64),-outer*Math.cos(i*tau/64))
 tab.lineTo(half,-.26);tab.closePath()
 const post=new T.ExtrudeGeometry(tab,{depth:.16,bevelEnabled:false})
 post.rotateX(Math.PI/2)
 // A raised tick wraps the same meridians as the pipe wall. The back
 // edge lies on the wall; the small thickness closes the two ends.
 function graduation(count){
  const geo=new T.BoxGeometry(count,.025,.004,count)
  const p=geo.attributes.position
  for(let j=0;j<p.count;j++){
   const a=(p.getX(j)+Math.round(3.25-count/2)+count/2)*tau/64
   const r=outer+.002+p.getZ(j)
   p.setXYZ(j,r*Math.sin(a),p.getY(j),r*Math.cos(a))
  }
  geo.computeVertexNormals()
  return geo
 }
 const ticks=[graduation(6),graduation(3)]
 const seat=-.64
 for(const [i,color] of enamel.entries()){
  const x=(i-2)*1.28,cm=lengths[values[i]],L=cm*scale
  const active=pipe===i+1,paint=mat(color,1,.28,.27)
  const slot=named(group([x,mouth,0]),'slot-'+i)
  slot.userData.slot=i
  // The rear saddle supports the pipe without crossing its interior.
  const saddle=named(shell([[outer,-.92],[.49,-.92],[.49,seat],[outer,seat],[outer,-.92]],navy,slot,true),'管托'+i)
  named(mesh(socket,teal,[0,-.667,0],slot),'管托接座'+i)
  cyl('z',.092,.022,trim,[0,-.78,-.801],slot,.092,24)
  cyl('z',.054,.027,ink,[0,-.78,-.8255],slot,.054,6)
  for(const s of side)soft([.082,.28,.022],trim,[s*.449,-.78,.011],slot,.01)
  // Explicitly retain the existing length selector on the badge. The
  // assembly origin is at the mouth and therefore selects the air supply.
  const tag=named(group([0,deck-mouth-.23,.97],slot),'管长铭牌'+i)
  tag.userData.slot=i
  soft([1.17,.32,.049],active?trim:ink,[0,0,.0245],tag,.024)
  cyl('z',.133,.02,paint,[-.40,0,.059],tag,.133,28)
  text(String(i+1),.20,.268,[-.40,0,.071],tag,i===1?'#502800':'#fff')
  text(cm?cm+' cm':'＋',.71,.25,[.15,0,.051],tag,active?'#24314b':'#f7fcff')
  pack(tag)
  if(!cm){
   named(mesh(post,navy,[0,-.70,0],slot),'空位按钮支座'+i)
   cyl('z',.294,.044,active?trim:cream,[0,-.78,-.238],slot)
   soft([.073,.33,.018],navy,[0,-.78,-.207],slot,.009)
   for(const s of side)soft([.128,.073,.018],navy,[s*.1005,-.78,-.207],slot,.009)
   pack(slot)
   fixedParts.push(...slot.children.filter(o=>o!==saddle))
   continue
  }
  const tube=named(group(origin,slot),'pipe-'+i)
  const high=-.19,low=-L+.135
  // The shoulder seats on the top of the saddle. Its underside is flat,
  // while the upper bevel runs back into the pipe without narrowing the bore.
  const wall=[[outer,low],[outer,seat],[.463,seat],[.469,seat+.008],
   [.469,seat+.035],[outer,seat+.066],[outer,high]]
  shell(wall,paint,tube,active)
  shell([[inner,high],[inner,low]],ink,tube,active)
  if(active){
   const section=[...wall,[inner,high],[inner,low]]
   for(const sign of side){
    const outline=new T.Shape(section.map(([r,y])=>new T.Vector2(sign*r,y)))
    mesh(new T.ShapeGeometry(outline),trim,origin,tube)
   }
   vibrate(tube,L,cm)
  }else{
   for(let d=5;d<cm;d+=5){
    mesh(ticks[d%10?1:0],cream,[0,-d*scale,0],tube)
   }
  }
  const top=named(group(origin,slot),'mouth-'+i)
  top.userData={slot:6,value:i+1}
  // Museum's raycaster also sees layer 1. Make the entire opening tappable
  // without rendering a false cap across the open end.
  const target=named(mesh(new T.CircleGeometry(inner,32),cream,origin,top),'opening')
  target.rotation.x=-Math.PI/2
  target.layers.set(1)
  collar(top,active,[
   [paint,[[outer,high],[.44,-.164]]],
   [cream,[[.44,-.164],[.451,-.159],[.451,-.144],[.442,-.139]]],
   [paint,[[.442,-.139],[.445,-.088]]],
   [trim,[[.445,-.088],[.458,-.083],[.458,-.064],[.445,-.059]]],
   [paint,[[.445,-.059],[.426,-.014],[.406,0],[.348,0],[inner,-.017]]],
   [ink,[[inner,-.017],[inner,high]]]
  ])
  if(active)for(let j=0;j<2;j++){
   const wave=named(ring('y',.44,.021,basic('#008c8b',.8),origin,top),'wave-'+j)
   circles.push(wave)
  }
  const foot=named(group([0,-L,0],slot),'foot-'+i)
  foot.userData={slot:5,value:1-closed}
  collar(foot,active,[
   [navy,[[inner,.135],[inner,.012],[inner+.015,0],[outer,0],[.431,.023],[.431,.07]]],
   [trim,[[.431,.07],[.444,.076],[.444,.09],[.431,.096]]],
   [navy,[[.431,.096],[.431,.115],[outer,.135]]]
  ])
  if(closed){
   named(cyl('y',.436,.103,trim,[0,-.0515,0],foot,.431),'stop')
   cyl('y',.325,.043,navy,[0,-.1245,0],foot,.365)
  }
  pack(foot)
  pack(top)
  pack(tube)
  pack(slot)
  // Keep the bearing faces on the individual slot and the cap inside
  // the foot. Only the fixed trim can span multiple selectable pipes.
  fixedParts.push(...slot.children.filter(o=>o!==saddle&&o!==tube&&o!==foot),
   ...foot.children.filter(o=>o.name!=='stop'),
   ...tube.children.filter(o=>o.material===cream||o.material===ink||o.material===trim))
 }
 batchFixed(root,fixedParts,'管架与管口装饰')
 function update(t){
  // One common time scale preserves frequency ratios, even between setups.
  const phase=frequency*t/400,wave=Math.cos(tau*phase)
  for(const [i,{row,y,amplitude}] of markers.entries()){
   row.position.y=y+wave*amplitude
   row.updateMatrix()
   airRows.setMatrixAt(i,row.matrix)
  }
  if(airRows)airRows.instanceMatrix.needsUpdate=true
  for(const [i,c] of circles.entries()){
   const u=(phase+i*.5)%1
   c.position.y=.218+.161*u
   c.scale.setScalar(.94+.42*u)
   c.material.opacity=.87*(1-u)
  }
 }
 update(0)
 return {root,update,duration:frequency?Infinity:0}
}

export const lab={
 title:'自制管乐器',
 intro:'点管身或加号换管子，点上方的管口选一根吹奏，点管底一起开盖或封底。哪根管子的音最高？',
 rule:'吹过管口，管里的空气会来回振动。每秒振动的次数叫频率，频率越高，音越高。管底开闭情况相同时，管子越短，音越高。吹出最低音时，两端开放的管子里正好有半个波长，封住底端的管子里有四分之一个波长。同样长的管子，封底后基频减半。',
 limit:'只演示直管的最低共振频率。空气中声速取每秒 343 米，忽略管口修正。管径和空气的移动距离都放大了，剖面里的青点代表空气，动作放慢到实际速度的 1/400。上方的圆环标出吹奏位置。',
 source:['OpenStax《大学物理》17.4 管中空气的振动','https://openstax.org/books/university-physics-volume-1/pages/17-4-normal-modes-of-a-standing-sound-wave'],
 slots:[...enamel.map((_,i)=>({name:i+1+' 号管',options})),
  {name:'管底',options:feet},{name:'吹哪根',options:['停吹',...enamel.map((_,i)=>i+1+' 号管')]}],
 presets:[
  {name:'长短排排站',values:[7,6,5,3,1,1,3]},
  {name:'打开管底',values:[7,6,5,3,1,0,3]},
  {name:'长短差一倍',values:[5,0,1,0,5,0,1]},
  {name:'一样长',values:[3,3,3,3,3,1,2]},
  {name:'空架子',values:[0,0,0,0,0,0,0]}
 ],
 solve,create
}
